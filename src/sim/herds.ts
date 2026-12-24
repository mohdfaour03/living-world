// Animals. Oxen draw the plough and the cart, cows give milk (care.ts) and calves. They graze in summer and live in winter on hay that somebody
// has mown. They grow old, fall ill and die, are bought and sold, and in the end they are eaten. A farm's team belongs to the farm; every other
// animal belongs to a person, stands where that person lives, and goes with them or to their heirs. docs/herds.md says what is written by hand.
import { milking } from './care.ts';
import { fair, lots, sell } from './economy.ts';
import { free } from './hands.ts';
import type { Party, Realm } from './realm.ts';
import { clamp, clamp01, hash2 } from './rng.ts';
import type { Simulation } from './sim.ts';
import { borrow, grip } from './tools.ts';
import type { Building, Herd, Person } from './types.ts';

// Switches. keep: there are animals at all; the rest needs it. plough, carts: these want a team. milk: from cows. dung: manuring takes animals.
// hire: farms lend each other oxen for pay. murrain: a cattle plague, once in many years. `dig` stretches what is lost without a team.
export const HERDS = { keep: true, plough: true, carts: true, milk: true, dung: true, hire: true, murrain: true, dig: 1 };
const on = (k: 'plough' | 'carts' | 'milk' | 'dung' | 'hire' | 'murrain') => HERDS.keep && HERDS[k];

const YEAR = 48, SHIFT = 48; // days in a year, ticks of work in a day
const SPRING = 8, HAY = 12, AUTUMN = 32, WINTER = YEAR - AUTUMN + SPRING; // grass grows from late April to the end of October; 24 days here are 180 real ones
// What of a day's work on the land is lost with no animals at all. Digging takes about 50 days a hectare, ploughing 5 (search summary of a French study;
// another source has four times as much and not ten). Dug once, the two thirds that are sown take 33 days a hectare of the farm, against 7 for the 1.33
// ploughings it gets (Langdon 1982 on Cuxham). A farm here puts 8 people on 35 hectares: 57 days on each.
export const LOSS = (33 - 7) / 57;
/** A team of eight for the 35 hectares and eight people of a farm, so an ox a head. By Cuxham it would be 5, worked as the lord's were, or 14, kept as his tenants did. */
export const full = (b: Building) => Math.min(8, b.employees.length);
export const TEAM = 2; // animals before a cart, and as many a farm likes to have over for it (GUESS; Cuxham had 3 cart-horses)
const WEAK = 0.5; // an underfed ox works three days a week, half of what it could (Loudon, in Collins 2010)
/** Of a hundred, so many die of illness in a year, and so many are killed when they are past work (Biddick on Peterborough about 1300, at second hand). Calves 10, bullocks fewer. */
const ILL = { draught: 0.043, cows: 0.052, young: 0.07 }, OLD = { draught: 0.08, cows: 0.12, young: 0 };
const CALVES = 0.75, GROWN = 3; // calves a cow in a year (Biddick: 0.71 to 0.86), and years until they work (Claridge, for horses)
export const MEAT = { draught: 32, cows: 32, young: 12 }; // in meals of 4.5 real days' food: 160 kilos of an ox or a cow, 60 of a calf (GUESSES)
/** What an ox and a cow cost when the record begins: 11s 6d (Farmer, in Langdon) and about 9s (from memory), at 3d a craftsman's day. After that the price moves. */
const PRICE = { draught: 66, cows: 50 };
const HIRE = 1.25; // an ox cost 7s 2d a year to keep (Langdon), about a coin a working day here, and whoever lends one asks a quarter more (GUESS)
// Winter feed is counted in days of one grown animal: 57 kilos of hay (7.5 a real day, GUESS). Straw, a good part of it in truth, is left out.
const MOW = 1 / ((3 * 0.057 * SHIFT) / 6.25); // days of feed that ten minutes in the meadow bring in: three real days to mow, dry and cart a tonne (GUESS)
/** A grown animal wants 1.6 hectares of rough grass (Collins 2010). How much of a square kilometre is that (GUESSES): sea, shore, plain, wood, hill, mountain, river, beach. */
const ROUGH = 1.6, GRASS = [0, 0, 1, 0.25, 0.6, 0.15, 0.5, 0.2];
const DUNG = 2; // grown animals to a farmhand that make as much dung as an ordinary village had, which was enough for a quarter of its land (GUESS)
const PLAGUE = { kills: 0.62, days: 12, every: 200 }; // that of 1319 killed 62 cattle in a hundred (Slavin 2012); that it takes 12 days and comes once in 200 years are GUESSES

const KINDS = ['draught', 'cows', 'young'] as const;
export interface Keeper { b: Building | null; p: Person | null; h: Herd }
export const none = (): Herd => ({ draught: 0, cows: 0, sheep: 0, young: 0 });
const grown = (h: Herd) => h.draught + h.cows + h.young / 2;
const add = (to: Herd, h: Herd) => { for (const t of KINDS) to[t] += h[t]; };
export const bread = (sim: Simulation) => sim.world.byType.market[0]?.priceFood ?? sim.usualBread;
export const wages = (b: Building) => b.wage * b.employees.length;
export const richest = (sim: Simulation, ids: number[]) => ids.reduce<Person | null>((a, id) => { const p = sim.people[id]; return p.alive && sim.age(p) >= 16 && p.money > (a?.money ?? -1) ? p : a; }, null);
/** Whether a household has neither bread for so many days nor the price of it. */
export const lacks = (sim: Simulation, b: Building, days: number) => { const need = b.residents.length * 1.7 * days - b.food; return need > 0 && (richest(sim, b.residents)?.money ?? 0) < need * bread(sim); };

/** Everybody who has animals. What stands at a house is what belongs to those who live there. Every house and farm gets all the fields at once and keeps them: many shapes make the world slow. */
function keepers(sim: Simulation): Keeper[] {
  const B = sim.world.buildings, out: Keeper[] = [];
  for (const b of B) if (b.type === 'house' || b.type === 'farm') {
    if (!b.herd) Object.assign(b, { herd: none(), hay: 0, lean: 0, yoke: 0, milk: 0 }); else if (b.type === 'house') b.herd = none();
  }
  for (const b of sim.world.byType.farm) out.push({ b, p: null, h: b.herd! });
  for (const p of sim.living) if (p.alive && p.beasts) {
    if (!grown(p.beasts)) { p.beasts = undefined; continue; }
    const b = p.homeId >= 0 ? B[p.homeId] : null;
    if (b) add(b.herd!, p.beasts);
    out.push({ b, p, h: p.beasts });
  }
  return out;
}
/**
 * The herd of an old village: a team on every farm, and cows with whoever has most money: 11 for a hundred people (54 million gallons of milk for
 * 4.75 million people, Broadberry), a second one for the richest tenth. As many young ones as such cows raise. A new town has none.
 */
export function oldHerds(sim: Simulation, fresh: boolean) {
  if (!HERDS.keep) return;
  sim.beast = { ...PRICE, until: -1e6, gave: 0 };
  if (fresh) return;
  const lot = (i: number, k: number) => hash2(i + 1, k + sim.idx * 13), doy = sim.day % YEAR, left = doy < SPRING ? SPRING - doy : doy < AUTUMN ? 0 : SPRING + YEAR - doy;
  keepers(sim);
  for (const f of sim.world.byType.farm) f.herd!.draught = f.yoke = full(f) + Math.round(TEAM * lot(f.id, 61));
  const heads = sim.world.byType.house.flatMap((h) => richest(sim, h.residents) ?? []).sort((a, b) => b.money - a.money || a.id - b.id);
  let cows = Math.round(sim.living.length * 0.11);
  heads.forEach((p, i) => {
    const n = Math.min(cows, i < heads.length / 10 ? 2 : 1);
    if (n) p.beasts = { ...none(), cows: n, young: Math.floor(n * CALVES * 2.4 + lot(p.id, 67)) };
    cows -= n;
  });
  for (const { b, h } of keepers(sim)) if (b) b.hay = (b.hay ?? 0) + left * grown(h) * (0.9 + 0.4 * lot(b.id, 71));
}

/** How far the grass within an hour's walk goes round: nine square kilometres about the town, less what is under corn. A bigger herd leaves less for each. */
export function grass(sim: Simulation, head: number): number {
  const L = sim.realm?.region, at = L?.sites[sim.realm!.site[sim.idx]];
  if (!L || !at || !head) return 1;
  let ha = 0;
  for (let y = at.y - 1; y <= at.y + 1; y++) for (let x = at.x - 1; x <= at.x + 1; x++) ha += 100 * GRASS[L.tiles[y * L.w + x]];
  for (const f of sim.world.byType.farm) ha -= f.field ? (f.field.w * f.field.h * 2) / 3 : 0; // the third that lies fallow is grazed
  return clamp01(ha / (ROUGH * head));
}
/** One is killed. A household has the meat in its own larder, a farm in its barn, to be sold with the grain. */
function butcher(sim: Simulation, { b, p, h }: Keeper, t: (typeof KINDS)[number]) {
  if (h[t] < 1) return;
  h[t]--;
  const meat = MEAT[t] * (1 - 0.4 * (b?.lean ?? 0));
  sim.beast!.gave += meat;
  if (!p) b!.stockFood += meat; else if (b) b.food += meat; else p.pack += meat;
  if (p) sim.log(p, 'slaughtered', { s: t });
}
export function dailyHerds(sim: Simulation) {
  if (!HERDS.keep) return;
  if (!sim.beast) oldHerds(sim, false);
  const doy = sim.day % YEAR, grows = doy >= SPRING && doy < AUTUMN, homes = sim.world.byType.house;
  let k = 0;
  const lot = () => hash2(++k + sim.idx * 5003, sim.day + 977), some = (x: number) => Math.floor(x + lot());
  const K = keepers(sim), green = grass(sim, K.reduce((a, x) => a + grown(x.h), 0));
  if (on('murrain') && lot() < 1 / (PLAGUE.every * YEAR)) sicken(sim);
  const plague = sim.beast!.until > sim.day ? 1 - (1 - PLAGUE.kills) ** (1 / PLAGUE.days) : 0;
  for (const h of homes) if (h.hay && !grown(h.herd!)) h.hay = h.lean = 0; // what is left when the last cow has gone rots
  for (const b of new Set(K.map((x) => x.b))) if (b?.herd && grown(b.herd)) {
    const want = grown(b.herd), fed = grows ? green : Math.min(1, (b.hay ?? 0) / want);
    if (!grows) b.hay = Math.max(0, (b.hay ?? 0) - want);
    b.lean = clamp01((b.lean ?? 0) + (fed >= 0.9 ? -1 / 6 : (0.9 - fed) / 9)); // with nothing at all they last ten days here, eleven weeks (GUESS)
    // when the grass stops they reckon: seven tenths of full feed has to do until spring, and whatever that will not carry is killed (GUESS), calves first and cows last
    const mine = K.filter((x) => x.b === b), over = () => b.hay! < 0.7 * WINTER * mine.reduce((a, x) => a + grown(x.h), 0);
    if (doy === AUTUMN) for (const t of ['young', 'draught', 'cows'] as const) for (const x of mine) while (x.h[t] >= 1 && over()) butcher(sim, x, t);
  }
  for (const x of K) {
    const { b, p, h } = x, lean = b ? b.lean ?? 0 : grows ? 0 : 1;
    for (const t of KINDS) {
      const dead = Math.min(h[t], some(h[t] * ((ILL[t] * (1 + 20 * lean * lean)) / YEAR + plague + (lean > 0.95 ? 0.1 : 0)))); // how much hunger adds is a GUESS
      h[t] -= dead;
      if (dead && p) sim.log(p, 'beast_died', { s: t });
      for (let n = some((h[t] * OLD[t]) / YEAR); n > 0; n--) butcher(sim, x, t);
    }
    if (doy < 24) h.young += some(((h.cows * CALVES) / 24) * (1 - lean)); // that there is a bull about is taken for granted
    for (let n = Math.min(h.young, some(h.young / (GROWN * YEAR))); n > 0; n--) { h.young--; h[lot() < 0.5 ? 'cows' : 'draught']++; }
  }
  if (on('milk')) milking(sim, K);
  fair(sim, K, doy);
  // whoever starves, and has neither bread nor the price of it, or finds the shops empty, eats what nobody has bought
  const empty = !sim.world.byType.market.some((m) => m.stockFood >= 1);
  for (const x of K) if (x.p && x.b && (lacks(sim, x.b, 1) || (x.b.food < 1 && empty)) && x.b.residents.some((id) => sim.people[id].starving)) butcher(sim, x, x.h.young ? 'young' : x.h.draught ? 'draught' : 'cows');
  keepers(sim); // as it stands now, for whoever looks
  teams(sim);
  for (const p of sim.living) if (p.turn?.hay) p.turn = undefined; // yesterday's
  if (doy >= HAY && doy < AUTUMN) for (const b of homes) if (grown(b.herd!)) {
    let left = Math.ceil((WINTER * grown(b.herd!) - (b.hay ?? 0)) / MOW);
    const go = (p: Person) => { if (left > 0 && !p.turn && free(sim, p)) { p.turn = { b: b.id, n: Math.min(SHIFT, left), hay: true }; left -= SHIFT; } };
    for (const id of b.residents) go(sim.people[id]);
    // where all are too old or too young somebody without work does it for a day's pay, if they can spare a week's (GUESS)
    if ((richest(sim, b.residents)?.money ?? 0) > 54 * sim.wageLevel && b.residents.every((id) => sim.age(sim.people[id]) < 14 || sim.age(sim.people[id]) > 68)) for (const p of sim.living) if (p.jobId < 0) go(p);
  }
}

/** A merchant who has sold his load looks at the cattle before he goes home. What is dear there and cheap here he buys, drives home, and sells at the next fair. */
function haggle(R: Realm, p: Party) {
  const e = p.people[0], host = R.towns[p.to], home = R.towns[e.w], m = home.people[e.id];
  if (p.kind !== 'caravan' || p.back || !m.alive || !m.away || m.away === p.id || R.ruined[p.to] || !host.beast || !home.beast) return;
  for (const s of lots(host, keepers(host)).slice(0, 4)) {
    const sum = host.beast[s.t];
    if (m.money < 2 * sum || home.beast[s.t] * 0.8 < sum) continue; // a fifth for the drive (GUESS)
    sell(host, s, sum);
    m.money -= sum; (m.beasts ??= none())[s.t]++;
    home.log(m, 'beast_bought', { s: s.t, m: sum });
    if (host.beast.until > host.day) sicken(home);
  }
}
function sicken(sim: Simulation) {
  if (!on('murrain') || sim.beast!.until > sim.day - 5 * YEAR) return; // what lived through it does not take it again
  sim.beast!.until = sim.day + PLAGUE.days;
  sim.note('murrain');
}

/** Which animals pull where today. Whoever has oxen over lends them for a day's hire, once their own land is seen to (Halesowen, in Pretty 1990). */
function teams(sim: Simulation) {
  const F = sim.world.byType.farm;
  for (const f of F) f.yoke = f.herd!.draught;
  if (on('hire')) for (const f of F) for (const g of F) {
    const n = Math.min(full(f) - f.yoke!, g.yoke! - full(g)), fee = n * HIRE * sim.wageLevel;
    if (n > 0 && f.cash >= fee + wages(f)) { f.yoke! += n; g.yoke! -= n; f.cash -= fee; g.cash += fee; }
  }
}
/** How far a day's work on the land goes with the animals there are, against a full team. The rest is dug. */
export const teamed = (b: Building) => (!on('plough') || b.yoke === undefined ? 1 : 1 / (1 + HERDS.dig * LOSS * (1 - clamp01((b.yoke * (1 - WEAK * (b.lean ?? 0))) / Math.max(1, full(b))))));
/** In summer the farm's people make hay before anything else, until there is enough for the winter. */
export function mow(sim: Simulation, b: Building, out: number): boolean {
  const doy = sim.day % YEAR;
  if (!HERDS.keep || !b.herd || doy < HAY || doy >= AUTUMN || (b.hay ?? 0) >= WINTER * grown(b.herd)) return false;
  b.hay = (b.hay ?? 0) + MOW * out * Math.min(1, sim.weather);
  return true;
}
/** The same for a household, by one of its own on a day nobody employs them, or by somebody it pays. False when it is done. */
export function hayday(sim: Simulation, p: Person, b: Building): boolean {
  const t = p.turn!, pays = p.homeId === b.id ? null : richest(sim, b.residents), sum = pays ? Math.min(pays.money, (9 * sim.wageLevel) / SHIFT) : 0;
  if (t.b !== b.id || t.n <= 0) return false;
  b.hay = (b.hay ?? 0) + MOW * grip(borrow(sim, p, 1 / SHIFT)) * Math.min(1, sim.weather);
  if (pays) { pays.money -= sum; for (const k of ['money', 'earned', 'incomeYear'] as const) p[k] += sum; }
  return --t.n > 0;
}
/** How far the dung goes, 0 to 1, for those who know to plough it in. */
export function dung(sim: Simulation): number {
  if (!on('dung')) return 1;
  let head = 0, hands = 1;
  for (const f of sim.world.byType.farm) { head += f.herd ? grown(f.herd) : 0; hands += f.employees.length; }
  for (const p of sim.living) if (p.beasts) head += grown(p.beasts);
  return clamp01(head / (DUNG * hands));
}

/** The farm that can best spare two animals for a cart, if one has them. */
const teamAt = (sim: Simulation) => sim.world.byType.farm.reduce<Building | null>((a, f) => ((f.herd?.draught ?? 0) >= TEAM && (!a || f.herd!.draught - full(f) > a.herd!.draught - full(a)) ? f : a), null);
/** Carts there may be, but nothing to put before them. */
export const unhorsed = (sim: Simulation) => on('carts') && !teamAt(sim);
/** For an hour or a day in town. They are not at the plough meanwhile. */
export function drive(sim: Simulation, days: number) { const f = on('carts') ? teamAt(sim) : null; if (f) f.yoke = Math.max(0, (f.yoke ?? 0) - TEAM * days); }
/** A cart sets out, and a team with it. */
export function harness(R: Realm, p: Party) {
  const f = on('carts') && p.cart && !p.cart.team && !p.back ? teamAt(R.towns[p.from]) : null;
  if (!f) return;
  f.herd!.draught -= TEAM; f.yoke = Math.max(0, (f.yoke ?? 0) - TEAM);
  Object.assign(p.cart!, { team: TEAM, of: f.id });
}
/** Animals without a master go to the farm with the fewest, or where there is none to whoever is best off. */
function takeIn(sim: Simulation, h: Herd) {
  const f = sim.world.buildings.reduce<Building | null>((a, b) => (b.type === 'farm' && !b.closed && !b.gone && (b.herd?.draught ?? 0) < (a ? a.herd?.draught ?? 0 : Infinity) ? b : a), null), to = f ? null : richest(sim, sim.living.map((p) => p.id));
  if (f) add((f.herd ??= none()), h); else if (to) add((to.beasts ??= none()), h);
}
/** The end of a way. If the cart does not go on from here its team stays too, with the farm it came from if this is home. */
export function arrived(R: Realm, p: Party, cart: Party['cart']) {
  if (!HERDS.keep) return;
  if (cart?.team && !R.parties.some((q) => q.cart === cart)) {
    const T = R.towns[p.kind === 'settlers' ? R.towns.length - 1 : R.ruined[p.to] ? R.live().sort((a, b) => R.route(p.to, a).days - R.route(p.to, b).days)[0] : p.to], own = T.idx === p.to && p.back ? T.world.buildings[cart.of!] : null;
    if (own?.herd) own.herd.draught += cart.team; else takeIn(T, { ...none(), draught: cart.team });
  }
  if (p.people.length) haggle(R, p);
}
/** A farm that closes leaves its animals and their feed to another. The last one leaves them to whoever is best off. */
export function handOver(sim: Simulation, from: Building, to?: Building) {
  if (to) { add((to.herd ??= none()), from.herd!); to.hay = (to.hay ?? 0) + from.hay!; } else takeIn(sim, from.herd!);
  from.herd = none(); from.hay = from.yoke = 0;
}
/** Animals go to the heir. What nobody inherits a farm takes in. */
export function bequeath(sim: Simulation, p: Person, heir: Person | null) {
  if (heir) add((heir.beasts ??= none()), p.beasts!); else takeIn(sim, p.beasts!);
  p.beasts = undefined;
}
/** A town is given up: the farms' animals are shared out among those who leave, and go with them. */
export function shareOut(sim: Simulation, heads: Person[]) {
  let i = 0;
  for (const f of sim.world.byType.farm) if (f.herd && heads.length) for (const t of KINDS) for (; f.herd[t] > 0; f.herd[t]--) (heads[i++ % heads.length].beasts ??= none())[t]++;
}

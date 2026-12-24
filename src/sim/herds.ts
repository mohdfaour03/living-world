// Animals. Oxen draw the plough and the cart, cows give milk and calves. They graze in summer and live in winter on straw and on hay that
// somebody has mown. They grow old, fall ill and die, are bought and sold, and in the end they are eaten. A farm's team belongs to the
// farm; every other animal belongs to a person, stands where that person lives, and goes with them or to their heirs.
// Written down here: how much an animal eats, how often it calves and dies, how much less gets done without a team, how many animals a
// household or a farm would like, and that whoever starves eats what nobody will buy. Not written anywhere: who has animals and how many
// there are, what they cost, how much milk children get, how much ground goes unploughed, or how long a town takes to get over a murrain.
import { craves } from './care.ts';
import { free } from './hands.ts';
import type { Party, Realm } from './realm.ts';
import { clamp, clamp01, hash2 } from './rng.ts';
import type { Simulation } from './sim.ts';
import { borrow, grip } from './tools.ts';
import type { Building, Herd, Person } from './types.ts';

// Switches. keep: there are animals at all, and the rest needs it. plough, carts: fields and carts want a team. milk: cows give it. dung: manuring
// takes animals. hire: a farm short of a team pays another for its spare oxen. murrain: a cattle plague, once in many years. `dig` stretches what is lost without a team.
export const HERDS = { keep: true, plough: true, carts: true, milk: true, dung: true, hire: true, murrain: true, dig: 1 };
const on = (k: 'plough' | 'carts' | 'milk' | 'dung' | 'hire' | 'murrain') => HERDS.keep && HERDS[k];

const YEAR = 48, SHIFT = 48; // days in a year, ticks of work in a day
const SPRING = 8, AUTUMN = 32, WINTER = YEAR - AUTUMN + SPRING; // grass grows from late April to the end of October; 24 days here are 180 real ones
/**
 * What of a day's work on the land is lost with no animals at all. Digging takes about 50 days a hectare, a plough with two people and a
 * team 5 (search summary of a French study; another source has four times as much, not ten). Two thirds of the land are sown: dug once that is
 * 33 days a hectare, against 7 for the 1.33 ploughings it gets (Langdon 1982 on Cuxham). A farm here puts 8 people on 35 hectares, 57 days on each.
 */
const LOSS = (33 - 7) / 57;
/** A team of eight for the 35 hectares and eight people of a farm, so an ox a head. By Cuxham it would be 5 worked as the lord's were, or 14 kept as his tenants did. */
const full = (b: Building) => Math.min(8, b.employees.length);
const TEAM = 2; // animals before a cart, and as many a farm likes to have over for it (GUESS; Cuxham had 3 cart-horses)
/** An underfed ox works three days a week: half of what it could (Loudon, in Collins 2010). */
const WEAK = 0.5;
/** Of a hundred, so many die of illness in a year, and so many are killed when they are past work (Biddick on Peterborough about 1300, at second hand). Calves 10, bullocks fewer. */
const ILL = { draught: 0.043, cows: 0.052, young: 0.07 }, OLD = { draught: 0.08, cows: 0.12 };
const CALVES = 0.75, GROWN = 3; // calves a cow in a year (Biddick: 0.71 to 0.86), and years until they work (Claridge for horses)
/** In meals of 4.5 real days' food. A cow: 500 litres a year (Pretty has 550 to 685 for well-kept ones, Biddick some 420). An ox: 160 kilos of meat (GUESS), a calf 60 (GUESS). */
const MILK = 33, MEAT = { draught: 32, cows: 32, young: 12 };
const FLOW = [1.2, 1.7, 0.9, 0.2]; // most of it from April to September (GUESS)
/** What an ox and a cow cost when the record begins: 11s 6d (Farmer, in Langdon) and about 9s (from memory), at 3d a craftsman's day. From there on the price moves. */
const PRICE = { draught: 66, cows: 50 };
/** Keeping an ox cost 7s 2d a year (Langdon), about a coin for each working day here; whoever lends one asks a quarter more (GUESS). */
const HIRE = 1.25;
// Winter feed is counted in days of one grown animal: some 57 kilos of hay and straw (7.5 kilos a real day, GUESS). Straw makes up two thirds of it at most
// (York manors 1373: two thirds straw, by cost). A meal of grain leaves 9 kilos of straw, and half of that goes on roofs and floors (GUESSES).
const STRAW = (9 * 0.5) / 57, MOST = 2 / 3;
/** Days of feed that ten minutes in the meadow bring in: three real days to mow, dry and cart a tonne (GUESS). */
const MOW = 1 / ((3 * 0.057 * SHIFT) / 6.25);
/** A grown animal wants 1.6 hectares of rough grass (Collins 2010). What a square kilometre of each kind of land has of it, as a share (GUESSES): sea, shore, plain, wood, hill, mountain, river, beach. */
const ROUGH = 1.6, GRASS = [0, 0, 1, 0.25, 0.6, 0.15, 0.5, 0.2];
const DUNG = 2; // grown animals to a farmhand that make dung as an ordinary village had it, which was for a quarter of the land (GUESS)
/** The plague of 1319 killed 62 cattle in a hundred (Slavin 2012). That it takes 12 days and comes to a town once in 200 years are GUESSES. */
const PLAGUE = { kills: 0.62, days: 12, every: 200 };

export const none = (): Herd => ({ draught: 0, cows: 0, sheep: 0, young: 0 });
const grown = (h: Herd) => h.draught + h.cows + h.young / 2;
const add = (to: Herd, h: Herd) => { to.draught += h.draught; to.cows += h.cows; to.young += h.young; };
const bread = (sim: Simulation) => sim.world.byType.market[0]?.priceFood ?? sim.usualBread;
const richest = (sim: Simulation, h: Building) => h.residents.reduce<Person | null>((a, id) => (sim.age(sim.people[id]) >= 16 && sim.people[id].money > (a?.money ?? -1) ? sim.people[id] : a), null);
const wages = (b: Building) => b.wage * b.employees.length;

interface Keeper { b: Building | null; p: Person | null; h: Herd }
type Kind = 'draught' | 'cows';
/** Everybody who has animals. What stands at a house is what belongs to those who live there. */
function keepers(sim: Simulation): Keeper[] {
  const B = sim.world.buildings, out: Keeper[] = [];
  for (const b of B) if (b.type === 'house' && b.herd) b.herd = undefined;
  for (const b of sim.world.byType.farm) out.push({ b, p: null, h: (b.herd ??= none()) });
  for (const p of sim.living) if (p.alive && p.beasts) {
    if (!grown(p.beasts)) { p.beasts = undefined; continue; }
    const b = p.homeId >= 0 ? B[p.homeId] : null;
    if (b) add((b.herd ??= none()), p.beasts);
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
  sim.beast = { ...PRICE, until: -1e6 };
  if (fresh) return;
  const lot = (i: number, k: number) => hash2(i + 1, k + sim.idx * 13), doy = sim.day % YEAR;
  const left = doy < SPRING ? SPRING - doy : doy < AUTUMN ? 0 : SPRING + YEAR - doy;
  for (const f of sim.world.byType.farm) f.herd = { ...none(), draught: (f.yoke = full(f) + Math.round(TEAM * lot(f.id, 61))) };
  const homes = sim.world.byType.house.filter((h) => richest(sim, h)).sort((a, b) => richest(sim, b)!.money - richest(sim, a)!.money || a.id - b.id);
  let cows = Math.round(sim.living.length * 0.11);
  homes.forEach((h, i) => {
    const n = Math.min(cows, i < homes.length / 10 ? 2 : 1);
    if (n) richest(sim, h)!.beasts = { ...none(), cows: n, young: Math.floor(n * CALVES * 2.4 + lot(h.id, 67)) };
    cows -= n;
  });
  for (const { b, h } of keepers(sim)) if (b) b.hay = (b.hay ?? 0) + left * grown(h) * (0.9 + 0.4 * lot(b.id, 71));
}

/** How far the grass within an hour's walk goes round: the nine square kilometres about the town, less what is under corn. A bigger herd leaves less for each. */
export function grass(sim: Simulation, head: number): number {
  const L = sim.realm?.region;
  if (!L || !head) return 1;
  const at = L.sites[sim.realm!.site[sim.idx]];
  let ha = 0;
  for (let y = at.y - 1; y <= at.y + 1; y++) for (let x = at.x - 1; x <= at.x + 1; x++) ha += 100 * GRASS[L.tiles[y * L.w + x]];
  for (const f of sim.world.byType.farm) ha -= f.field ? (f.field.w * f.field.h * 2) / 3 : 0; // the third that lies fallow is grazed
  return clamp01(ha / (ROUGH * head));
}

/** One is killed. A household has the meat in its own larder, a farm in its barn, to be sold with the grain. */
function butcher(sim: Simulation, { b, p, h }: Keeper, t: Kind | 'young') {
  if (h[t] < 1) return;
  h[t]--;
  const meat = MEAT[t] * (1 - 0.4 * (b?.lean ?? 0));
  if (!p) b!.stockFood += meat;
  else if (b) b.food += meat;
  else p.pack += meat;
  if (p) sim.log(p, 'slaughtered', { s: t });
}

export function dailyHerds(sim: Simulation) {
  if (!HERDS.keep) return;
  if (!sim.beast) oldHerds(sim, false);
  const at = sim.beast!, day = sim.day, doy = day % YEAR, grows = doy >= SPRING && doy < AUTUMN;
  let k = 0;
  const lot = () => hash2(++k + sim.idx * 5003, day + 977), some = (x: number) => Math.floor(x + lot());
  const K = keepers(sim), yards = new Set(K.map((x) => x.b));
  if (on('murrain') && lot() < 1 / (PLAGUE.every * YEAR)) sicken(sim);
  const plague = at.until > day ? 1 - (1 - PLAGUE.kills) ** (1 / PLAGUE.days) : 0;
  const green = grass(sim, K.reduce((a, x) => a + grown(x.h), 0));
  for (const b of sim.world.byType.house) if (!b.herd && b.hay) b.hay = b.lean = undefined; // what is left when the last cow has gone rots
  for (const b of yards) if (b && b.herd && grown(b.herd)) {
    const want = grown(b.herd), fed = grows ? green : Math.min(1, (b.hay ?? 0) / want);
    if (!grows) b.hay = Math.max(0, (b.hay ?? 0) - want);
    b.lean = clamp01((b.lean ?? 0) + (fed >= 0.9 ? -1 / 6 : (0.9 - fed) / 9)); // with nothing at all they last ten days here, eleven weeks (GUESS)
    // what is still on the ground when winter comes is reckoned against the herd: seven tenths of full feed has to do, the rest is killed (GUESS), calves first and the milk last
    if (doy === AUTUMN) for (const t of ['young', 'draught', 'cows'] as const) for (const x of K) if (x.b === b) while (x.h[t] >= 1 && b.hay! < 0.7 * WINTER * K.reduce((a, y) => a + (y.b === b ? grown(y.h) : 0), 0)) butcher(sim, x, t);
  }
  for (const x of K) {
    const { b, p, h } = x, lean = b ? b.lean ?? 0 : grows ? 0 : 1;
    for (const t of ['draught', 'cows', 'young'] as const) {
      const dead = Math.min(h[t], some(h[t] * ((ILL[t] * (1 + 20 * lean * lean)) / YEAR + plague + (lean > 0.95 ? 0.1 : 0))));
      h[t] -= dead;
      if (dead && p) sim.log(p, 'beast_died', { s: t });
      if (t !== 'young') for (let n = some((h[t] * OLD[t]) / YEAR); n > 0; n--) butcher(sim, x, t);
    }
    if (doy < 24) h.young += some(((h.cows * CALVES) / 24) * (1 - lean)); // that there is a bull about is taken for granted
    for (let n = Math.min(h.young, some(h.young / (GROWN * YEAR))); n > 0; n--) { h.young--; h[lot() < 0.5 ? 'cows' : 'draught']++; }
  }
  if (on('milk')) milking(sim, K);
  fair(sim, K, doy);
  const empty = !sim.world.byType.market.some((m) => m.stockFood >= 1);
  // whoever starves, and has neither bread nor the price of it, eats what nobody has bought
  for (const x of K) if (x.p && x.b && (lacks(sim, x.b, 1) || (x.b.food < 1 && empty)) && x.b.residents.some((id) => sim.people[id].starving)) butcher(sim, x, x.h.young ? 'young' : x.h.draught ? 'draught' : 'cows');
  keepers(sim); // as it stands now, for whoever looks
  teams(sim);
  for (const p of sim.living) if (p.turn?.hay) p.turn = undefined; // yesterday's
  if (doy >= 12 && doy < AUTUMN) for (const b of sim.world.byType.house) if (b.herd) {
    let left = Math.ceil((WINTER * grown(b.herd) - (b.hay ?? 0)) / MOW);
    const go = (p: Person) => { if (left > 0 && !p.turn && free(sim, p)) { p.turn = { b: b.id, n: Math.min(SHIFT, left), hay: true }; left -= SHIFT; } };
    for (const id of b.residents) go(sim.people[id]);
    // where all are too old, too young or ill, somebody without work does it for a day's pay (hayday)
    if (left > 0 && (richest(sim, b)?.money ?? 0) > 5 * 9 * sim.wageLevel && !b.residents.some((id) => sim.people[id].turn || (sim.people[id].alive && sim.age(sim.people[id]) >= 14 && sim.age(sim.people[id]) <= 68 && !sim.people[id].sick)))
      for (const p of sim.living) if (left > 0 && p.jobId < 0 && p.homeId !== b.id) go(p);
  }
}

// ------------------------------------------------------------------ milk
/** The smallest in the house drink first. What is over goes to neighbours with small children who can pay for it, and the rest is made into butter and cheese. */
function milking(sim: Simulation, K: Keeper[]) {
  const homes = sim.world.byType.house, price = bread(sim), pails: { b: Building; p: Person; q: number }[] = [];
  for (const h of homes) if (h.milk) { h.food += h.milk; h.milk = 0; } // yesterday's
  for (const { b, p, h } of K) if (b && h.cows) {
    const q = ((h.cows * MILK) / YEAR) * FLOW[sim.season] * (1 - (b.lean ?? 0));
    if (!p) { b.stockFood += q; continue; }
    const own = clamp(craves(sim, b) - (b.milk ?? 0), 0, q);
    b.milk = (b.milk ?? 0) + own;
    pails.push({ b, p, q: q - own });
  }
  for (let i = 0; i < homes.length; i++) {
    const h = homes[(i + sim.day) % homes.length], pays = h.herd?.cows ? null : richest(sim, h);
    let want = pays ? Math.min(craves(sim, h), pays.money / (2 * price)) : 0; // no more than half of what they have
    for (const s of pails) if (want > 0 && s.q > 0 && s.b.food >= s.b.residents.length) {
      const n = Math.min(want, s.q);
      s.q -= n; want -= n; h.milk = (h.milk ?? 0) + n;
      pays!.money -= n * price; s.p.money += n * price;
    }
  }
  for (const s of pails) s.b.food += s.q;
}

// ------------------------------------------------------------------ buying and selling
interface Lot { k: Keeper; t: Kind }
/** What is for sale: bullocks a household has raised, cows beyond the two that a cottage had the right to graze (Shaw-Taylor), whatever a household without bread or roof has, and oxen a farm has no use for. */
function lots(sim: Simulation, K: Keeper[]): Lot[] {
  const out: Lot[] = [], put = (k: Keeper, t: Kind, n: number) => { for (; n >= 1; n--) out.push({ k, t }); };
  for (const k of K) {
    const { b, p, h } = k;
    put(k, 'draught', p ? h.draught : h.draught - full(b!) - TEAM - 1);
    put(k, 'cows', !p || !b || lacks(sim, b, 2) ? h.cows : Math.min(h.cows, b.herd!.cows - 2));
  }
  return out;
}
/** Whether a household has neither bread for so many days nor the price of it. */
const lacks = (sim: Simulation, b: Building, days: number) => (b.residents.length * 1.7 * days - b.food) * bread(sim) > (b.food < b.residents.length * 1.7 * days ? richest(sim, b)?.money ?? 0 : 0);
function sell(sim: Simulation, { k, t }: Lot, sum: number) {
  k.h[t]--;
  if (k.p) { k.p.money += sum; sim.log(k.p, 'beast_sold', { s: t, m: sum }); } else k.b!.cash += sum;
}
/**
 * Whoever has most to spend is served first. A farm pays no more for an ox than it saves in a year's wages, a household for a cow no more than two
 * years' milk (GUESSES). When buyers go home without one the price goes up, when sellers do it goes down, never below what the meat fetches.
 */
function fair(sim: Simulation, K: Keeper[], doy: number) {
  const at = sim.beast!, S = lots(sim, K), wants: { b: Building; p: Person | null; t: Kind; purse: number }[] = [], short = { draught: 0, cows: 0 };
  for (const f of sim.world.byType.farm) if (f.herd!.draught < full(f) + TEAM && f.cash >= at.draught + 3 * wages(f) && at.draught <= f.wage * 40 * LOSS) wants.push({ b: f, p: null, t: 'draught', purse: f.cash });
  if (doy < AUTUMN - 8) for (const h of sim.world.byType.house) if (h.residents.length && (h.herd?.cows ?? 0) < 2) { // later there is no hay to be made for it
    const p = richest(sim, h);
    if (p && p.money >= 2 * at.cows && at.cows <= 2 * MILK * bread(sim)) wants.push({ b: h, p, t: 'cows', purse: p.money });
  }
  for (const w of wants.sort((a, b) => b.purse - a.purse || a.b.id - b.b.id)) {
    const i = S.findIndex((s) => s.t === w.t && s.k.b !== w.b);
    if (i < 0) { short[w.t]++; continue; }
    const [s] = S.splice(i, 1), sum = at[s.t];
    sell(sim, s, sum);
    if (w.p) { w.p.money -= sum; (w.p.beasts ??= none()).cows++; sim.log(w.p, 'beast_bought', { s: s.t, m: sum }); } else { w.b.cash -= sum; w.b.herd!.draught++; }
  }
  for (const t of ['draught', 'cows'] as const) {
    const over = S.filter((s) => s.t === t).length;
    at[t] = Math.max(MEAT[t] * 0.65 * bread(sim), at[t] * (short[t] > over ? 1.01 : short[t] < over ? 0.99 : 1));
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
  if (!on('murrain') || !sim.beast || sim.beast.until > sim.day - 5 * YEAR) return; // what lived through it does not take it again
  sim.beast.until = sim.day + PLAGUE.days;
  sim.note('murrain');
}

// ------------------------------------------------------------------ at work
/** Which animals pull where today. Whoever has oxen over lends them for a day's hire, once their own land is seen to (Halesowen, in Pretty 1990). */
function teams(sim: Simulation) {
  const F = sim.world.byType.farm;
  for (const f of F) f.yoke = f.herd!.draught;
  if (on('hire')) for (const f of F) for (const g of F) {
    const n = Math.min(full(f) - f.yoke!, g.yoke! - full(g)), fee = n * HIRE * sim.wageLevel;
    if (n <= 0 || f === g || f.cash < fee + wages(f)) continue;
    f.yoke! += n; g.yoke! -= n; f.cash -= fee; g.cash += fee;
  }
}
/** How far a day's work on the land goes with the animals there are, against a full team. The rest is dug. */
export function teamed(b: Building): number {
  if (!on('plough') || b.yoke === undefined) return 1;
  return 1 / (1 + HERDS.dig * LOSS * (1 - clamp01((b.yoke * (1 - WEAK * (b.lean ?? 0))) / Math.max(1, full(b)))));
}
/** In summer the farm's people make hay before anything else, until there is enough for the winter. */
export function mow(sim: Simulation, b: Building, out: number): boolean {
  const doy = sim.day % YEAR;
  if (!HERDS.keep || !b.herd || doy < 12 || doy >= AUTUMN || (b.hay ?? 0) >= WINTER * grown(b.herd)) return false;
  b.hay = (b.hay ?? 0) + MOW * out * Math.min(1, sim.weather);
  return true;
}
/** The same by a household for its own, on a day nobody employs them. False when it is done. */
export function hayday(sim: Simulation, p: Person, b: Building): boolean {
  if (p.turn!.b !== b.id || p.turn!.n <= 0) return false;
  b.hay = (b.hay ?? 0) + MOW * grip(borrow(sim, p, 1 / SHIFT)) * Math.min(1, sim.weather);
  const pays = p.homeId === b.id ? null : richest(sim, b), sum = pays ? Math.min(pays.money, (9 * sim.wageLevel) / SHIFT) : 0;
  if (pays) { pays.money -= sum; for (const k of ['money', 'earned', 'incomeYear'] as const) p[k] += sum; }
  return --p.turn!.n > 0;
}
/** What today's corn left in straw, shared out by hands; and how far the dung goes, 0 to 1, for those who know to plough it in. */
export function straw(sim: Simulation): number {
  if (!HERDS.keep) return 1;
  const F = sim.world.byType.farm, hands = F.reduce((a, f) => a + f.employees.length, 0);
  let head = 0;
  for (const f of F) if (f.herd) {
    f.hay = Math.max(f.hay ?? 0, Math.min(MOST * WINTER * grown(f.herd), (f.hay ?? 0) + (STRAW * sim.reaped * f.employees.length) / Math.max(1, hands)));
    head += grown(f.herd);
  }
  for (const p of sim.living) if (p.beasts) head += grown(p.beasts);
  return on('dung') ? clamp01(head / (DUNG * Math.max(1, hands))) : 1;
}

// ------------------------------------------------------------------ on the road
/** The farm that can best spare two animals for a cart, if one has them. */
const teamAt = (sim: Simulation) => sim.world.byType.farm.reduce<Building | null>((a, f) => ((f.herd?.draught ?? 0) >= TEAM && (!a || f.herd!.draught - full(f) > a.herd!.draught - full(a)) ? f : a), null);
/** Carts there may be, but nothing to put before them. */
export const unhorsed = (sim: Simulation) => on('carts') && !teamAt(sim);
/** For an hour or a day in town: they are not at the plough meanwhile. */
export function drive(sim: Simulation, days: number) { const f = on('carts') ? teamAt(sim) : null; if (f) f.yoke = Math.max(0, (f.yoke ?? 0) - TEAM * days); }
/** A cart sets out, and a team with it. */
export function harness(R: Realm, p: Party) {
  const f = on('carts') && p.cart && !p.cart.team && !p.back ? teamAt(R.towns[p.from]) : null;
  if (!f) return;
  f.herd!.draught -= TEAM; f.yoke = Math.max(0, (f.yoke ?? 0) - TEAM);
  Object.assign(p.cart!, { team: TEAM, of: f.id });
}
/** The end of a way. If the cart does not go on from here its team stays too: with the farm it came from, or else with the one that has fewest. */
export function arrived(R: Realm, p: Party, cart: Party['cart']) {
  if (!HERDS.keep) return;
  if (cart?.team && !R.parties.some((q) => q.cart === cart)) {
    const to = p.kind === 'settlers' ? R.towns.length - 1 : R.ruined[p.to] ? R.live().sort((a, b) => R.route(p.to, a).days - R.route(p.to, b).days)[0] : p.to;
    const T = R.towns[to], own = p.back && to === p.to ? T.world.buildings[cart.of!] : null, F = T.world.byType.farm;
    const f = own && F.includes(own) ? own : F.reduce<Building | null>((a, x) => ((x.herd?.draught ?? 0) < (a?.herd?.draught ?? Infinity) ? x : a), null);
    if (f) (f.herd ??= none()).draught += cart.team;
  }
  if (p.people.length) haggle(R, p);
}

// ------------------------------------------------------------------ changing hands
/** A farm that closes leaves its animals and their feed to another. */
export function handOver(from: Building, to: Building) {
  if (from.herd) { add((to.herd ??= none()), from.herd); to.hay = (to.hay ?? 0) + (from.hay ?? 0); }
  from.herd = from.hay = from.yoke = undefined;
}
/** Animals go to the heir. What nobody inherits the town sells to the farm with the fewest, for what that can spare. */
export function bequeath(sim: Simulation, p: Person, heir: Person | null) {
  const h = p.beasts, f = sim.world.byType.farm.reduce<Building | null>((a, x) => ((x.herd?.draught ?? 0) < (a?.herd?.draught ?? Infinity) ? x : a), null);
  p.beasts = undefined;
  if (!h || (!heir && !f)) return;
  add(heir ? (heir.beasts ??= none()) : (f!.herd ??= none()), h);
  if (heir) return;
  const sum = clamp(f!.cash - 3 * wages(f!), 0, h.draught * sim.beast!.draught + h.cows * sim.beast!.cows);
  f!.cash -= sum; sim.treasury += sum;
}
/** A town is given up: the farms' animals are shared out among those who leave, and go with them. */
export function shareOut(sim: Simulation, heads: Person[]) {
  let i = 0;
  for (const f of sim.world.byType.farm) if (f.herd && heads.length) {
    for (const t of ['draught', 'cows', 'young'] as const) for (; f.herd[t] > 0; f.herd[t]--) (heads[i++ % heads.length].beasts ??= none())[t]++;
  }
}

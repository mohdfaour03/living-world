// From grain to bread. What a household carries home is grain. Somebody of the family grinds it at the quern, which is as hard as
// ploughing, or carries it to the mill, waits there and leaves a sixteenth of it. Without flour the grain is boiled: a pot of
// pottage fills people as well, but nobody would choose it every day. A mill belongs to whoever paid for it. A miller runs it, and
// sits at a bench of his own while nobody brings grain.
// Written down here: that people like bread better than pottage, that they take whichever costs them less, quern or mill, that somebody
// with money puts up a mill when it would pay better than lending, and that it stands still in calm, frost and low water. Not written
// anywhere: who grinds, how much of it is still done by hand, whether a town gets a mill and when, or what is done with the hours saved.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { clamp, hash2 } from './rng.ts';
import { hew } from './woods.ts';
import { WORKS, groundwork, price } from './works.ts';
import type { Site } from './world.ts';

// Switches. grind: what is eaten as bread has to be ground by somebody. stale: flour goes off. mill: mills are put up and people take their
// grain there. still: there are days when none can turn. wear: stones and gear wear out. The last three need `grind` and WORKS.build.
export const MILLS = { grind: true, stale: true, mill: true, still: true, wear: true };
const milled = () => MILLS.grind && MILLS.mill && WORKS.build && WORKS.shops;

const YEAR = 48, SHIFT = 48; // days in a year, and ticks of work in a day, which stands for sixty hours (woods.ts)
const MEALS = 1.7; // what one person eats in a day here (counted, hands.ts)
/** `flour` is counted in days of bread for an ordinary home, which here is three people: so many meals. It is a part of `food`, never more. */
export const BREAD = 5;
// Two kilos of flour go into what is one meal here, 160 a head and year: a GUESS between the 200 kilos Hora et al. (2025) reckon with and some
// 140 in Allen's basket of a decent living (from memory). At the quern a woman grinds three kilos an hour (Hora et al.: 3 to 5 in trials,
// 3 for beginners). So a home of five needs five hours in a week, where they counted seven to nine for seven people.
const KILOS = 2, QUERN = ((KILOS / 3) * SHIFT) / 60; // ticks of work a meal
/** The miller keeps a sixteenth of the grain (Winter 2026 for Devon, Langdon for the south). Of what a meal is worth two fifths is bread and the rest what goes with it (from memory of Allen's basket: a GUESS). */
export const TOLL = 0.4 / 16;
/** One pair of stones ground one to two and a half quarters of 218 kilos a day (Langdon): 1000 meals in a day here. */
const RATE = (1.55 * 218 * 6) / KILOS / SHIFT;
// One way there and back stands for six, as a day here stands for six (woods.ts), and nobody goes six times with a handful. So they bring home
// six loads: their own and those of up to five homes they are on good terms with, who go another time. A load is 28 kilos on a back.
const LOADS = 6, LOAD = 28 / KILOS;
const EASY = 0.5; // what an hour on the way or in the queue counts beside one of hard work: travel is valued at about half the wage (from memory)
const KEEPS = 5; // days, a month: whole meal turns rancid after some weeks and grain keeps for years. No figure of the time was found: a GUESS
const PLAIN = 0.05; // what a dinner of pottage takes off the day, a GUESS
// What a mill takes to build, all told. A windmill came to rather less than £10, 100 days of a craftsman (History Today; £7 13s 6d for one in
// Kent): half of it for work, a little more for stones, iron, timber and cloth (a GUESS). No price of a water mill was found: the same, and 14 days
// to dig a dam and a ditch, some 500 cubic metres of earth at five a man and day (my reckoning, a GUESS). Mills with wooden gears had stood
// in England for centuries by 1300, so whoever can frame a house here can build one.
export const KIND = { water: { days: 50, goods: 42 }, wind: { days: 36, goods: 42 } } as const;
const MARGIN = 1.25; // what a master asks above the wages, as in works.ts
/** The share of days on which it cannot turn, by season: low water in summer and autumn, and frost; calms. From what a mill ground in a day and in a year (Langdon) it ran on 70 to 95 days in a hundred. That wind is at the low end, water at the high one, and how it falls on the seasons are GUESSES. */
const STILL = { water: [0.02, 0.18, 0.12, 0.08], wind: [0.25, 0.35, 0.25, 0.2] };
/** A pair of stones cost some 220 coins (16s 8d a stone in Walsham in 1430) and lasted ten years of 375 quarters. Sails, cogs and wheel make up the rest of a yearly bill of six days of a craftsman: worn through in eleven years, used or not (a GUESS). */
const GEAR = { goods: 17, meals: (10 * 375 * 218) / KILOS, years: 11 };
/** What money brought in otherwise: a tenth a year about 1300 (Clark, Microbes and Markets, seen in a summary). */
const YIELD = 0.1;
const SHARE = 0.65; // of the price in the market goes to whoever sent the grain (sim.ts)
const pay = (sim: Simulation) => (9 * sim.wageLevel) / SHIFT; // coins for ten minutes of hard work
const breadAt = (sim: Simulation) => sim.world.byType.market[0]?.priceFood ?? sim.usualBread;
export const millOf = (sim: Simulation) => sim.world.byType.workshop.find((b) => b.craft === 'mill');
const still = (sim: Simulation, b: Building) => MILLS.still && hash2(sim.day + 1, 53 + sim.idx * 7) < STILL[b.power!][sim.season];
/** No wind, frost or low water today. For the drawing, which shows a mill it dressed by hand as well. */
export const becalmed = (sim: Simulation, b: Building) => !!b.power && still(sim, b);
/** Whether it is grinding now. Everybody in town can see that. */
export const turning = (sim: Simulation, b: Building) =>
  milled() && !b.closed && b.stones! > 0 && !still(sim, b) && b.employees.some((id) => sim.people[id].inside === b.id && sim.people[id].act.kind === 'work');

// ------------------ at home
/** So much of a meal is eaten at home. True when it was bread, and not grain boiled in a pot. */
export function bread(p: Person, home: Building, part: number): boolean {
  if (!MILLS.grind || home.flour === undefined) return true;
  const q = Math.min(part, home.flour * BREAD); home.flour = clamp(home.flour - q / BREAD, 0, Math.max(0, home.food) / BREAD); // others take from the pantry too: small children, helpers, whoever packs for a journey
  if (q < part / 2) p.fun = Math.max(0, p.fun - PLAIN);
  return q >= part / 2;
}
/** Whoever comes home puts what is in the bag into the pantry, and gives the neighbours what is theirs. */
export function unload(sim: Simulation, p: Person, home: Building) {
  if (!milled() || !p.pack) return;
  const theirs = p.act.kind === 'grind' ? p.act.sacks : undefined, own = theirs ?? [[home.id, p.pack]], all = own.reduce((a, x) => a + x[1], 0), ground = p.act.kind === 'grind' ? Math.min(p.pack, p.act.load ?? 0) : 0;
  for (const [id, q] of own) {
    const b = sim.world.buildings[id], h = b.residents.length ? b : home; // they have moved away, or died
    h.food += (p.pack * q) / all;
    h.flour = (h.flour ?? 0) + (ground * q) / all / BREAD;
    if (theirs) b.atMill = Math.max(0, (b.atMill ?? 0) - q);
  }
  p.pack = 0;
}
/**
 * Whoever is called away or leaves town with the neighbours' sacks on their back sets them down at their doors first, ground or not. Their own
 * share stays in the bag. Without this the grain went with them, and in another town nobody knew whose it was.
 */
export function handBack(sim: Simulation, p: Person) {
  const a = p.act;
  if (a.kind !== 'grind' || !a.sacks) return;
  const all = a.sacks.reduce((s, x) => s + x[1], 0), had = p.pack, ground = Math.min(had, a.load ?? 0);
  if (all > 0) for (const [id, q] of a.sacks) {
    const b = sim.world.buildings[id];
    b.atMill = Math.max(0, (b.atMill ?? 0) - q);
    if (id === p.homeId || !b.residents.length) continue;
    const part = (had * q) / all;
    b.food += part; b.flour = (b.flour ?? 0) + (ground * q) / all / BREAD; p.pack -= part;
  }
  a.sacks = undefined;
}
export interface Grist { at: Building; q: number; urge: number; sacks?: [number, number][] }
/** Grain in this pantry that somebody could take to the mill now: what is not yet ground, less a meal each for whoever has no bread meanwhile, and no more than they eat before it goes off. */
const spareGrain = (h: Building) => { const n = h.residents.length, have = Math.min((h.flour ?? 0) * BREAD, h.food); return Math.min(LOAD, KEEPS * n * MEALS - have, h.food - have - Math.max(0, n - have)); };
/** Nobody there is at it already, and what is ground will not last for so many days. */
const lacks = (sim: Simulation, h: Building, days: number) => h.flour !== undefined && !h.atMill && h.flour * BREAD < days * h.residents.length * MEALS && !h.residents.some((id) => sim.people[id].act.kind === 'grind');
/** Is it cheaper to take so many meals to the mill, so many ticks out of the way and after so many of waiting, than to grind them at home? */
const cheaper = (q: number, way: number, price: number, hour: number) => TOLL * price * q + (way + q / RATE) * hour * EASY < q * QUERN * hour;

/** Whether this person might see to the family's flour now, where, and how much of it. */
export function milling(sim: Simulation, p: Person, age: number, hour: number, home: Building | null): Grist | null {
  if (!MILLS.grind || !home || age < 10 || age > 75 || p.sick || p.hunger < 0.3 || hour < 6 || hour > 21 || !lacks(sim, home, 2)) return null;
  const day = home.residents.length * MEALS, have = Math.min(home.flour! * BREAD, home.food), own = spareGrain(home);
  const m = milled() && own > 1 ? millOf(sim) : undefined;
  if (m && turning(sim, m)) {
    const W = sim.world, at = p.y * W.w + p.x, f = W.fieldTo(m.id), there = f[at] / 12;
    const way = there + f[home.doorY * W.w + home.doorX] / 12 - W.fieldTo(home.id)[at] / 12; // from the market it is not much of a detour
    const sacks: [number, number][] = [[home.id, own]], most = age < 16 || age > 65 ? LOADS / 2 : LOADS;
    let q = own, queue = 0;
    for (const [id, l] of p.rels) {
      if (sacks.length >= most) break;
      const o = sim.people[id], h = o.homeId >= 0 && o.alive && l.aff > 0.3 ? W.buildings[o.homeId] : null;
      const more = h && !sacks.some((x) => x[0] === h.id) && lacks(sim, h, 2) ? spareGrain(h) : 0;
      if (h && more > 1) { sacks.push([h.id, more]); q += more; }
    }
    for (const id of m.occupants) if (waits(sim.people[id], m)) queue += sim.people[id].act.bring! - sim.people[id].act.due!;
    if (hour * 6 + there + (queue + q) / RATE < m.closeTick && cheaper(q, way + queue / RATE, breadAt(sim), pay(sim))) return { at: m, q, sacks, urge: 0.3 + 0.5 * (1 - have / (2 * day)) };
  }
  const grain = home.food - have; // at home whenever there is an hour for it, once less than a day's bread is left, and then for two
  return have >= day || grain < 1 ? null : { at: home, q: Math.min(grain, 2 * day - have), urge: 0.3 + 0.5 * (1 - have / day) };
}
/** They pick up the grain, or sit down to the quern. mind.ts sends them on their way. */
export function shoulder(sim: Simulation, p: Person, g: Grist) {
  p.act = { kind: 'grind', dest: g.at.id, arrived: false, start: sim.tick, until: Infinity, dur: 1, with: -1, bring: g.q, due: 0, cart: false, sacks: g.sacks }; // laid out as in woods.ts: many different forms make every look at an action slow
  for (const [id, q] of g.sacks ?? []) { const h = sim.world.buildings[id]; h.food -= q; h.atMill = (h.atMill ?? 0) + q; p.pack += q; }
}
/** Ten minutes of it. True when there is nothing left to wait for at the mill, and they should be going home. */
export function grist(sim: Simulation, p: Person, b: Building): boolean {
  const a = p.act;
  if (b.id !== p.homeId) return a.load !== undefined || !turning(sim, b);
  const age = sim.age(p), had = Math.min((b.flour ?? 0) * BREAD, b.food), d = Math.min(a.bring!, b.food - had, (age < 16 || age > 65 ? 0.5 : 1) / QUERN);
  b.flour = (had + d) / BREAD; a.bring! -= d;
  if (a.bring! < 1e-9 || b.food - had - d < 1e-9) a.until = sim.tick;
  return false;
}

// ------------------ at the mill
const waits = (q: Person, b: Building) => q.act.kind === 'grind' && q.act.arrived && q.act.dest === b.id && q.act.load === undefined;
/** Ten minutes of the miller's day. False when nobody has brought anything, or it will not turn, and he can get on with something else. */
export function millwork(sim: Simulation, b: Building): boolean {
  if (!milled() || !(b.stones! > 0) || still(sim, b)) return false;
  const full = RATE * Math.min(1, 4 * b.stones!); // worn smooth, they take longer over it
  let can = full;
  while (can > 1e-9) {
    let c: Person | null = null;
    for (const id of b.occupants) { const q = sim.people[id]; if (waits(q, b) && (!c || q.act.start < c.act.start || (q.act.start === c.act.start && id < c.id))) c = q; }
    if (!c) break;
    const a = c.act, d = Math.min(can, a.bring! - a.due!);
    a.due! += d; can -= d;
    if (a.bring! - a.due! > 1e-9) break;
    const toll = Math.min(c.pack, a.bring! * TOLL);
    c.pack -= toll; b.stockFood += toll;
    a.load = Math.min(c.pack, a.bring! - toll);
    sim.log(c, 'milled', { b: b.id, n: a.load });
  }
  if (MILLS.wear) b.stones = Math.max(0, b.stones! - (full - can) / GEAR.meals);
  return can < full;
}

// ------------------ each morning
export function dailyMills(sim: Simulation) {
  if (!MILLS.grind) return;
  const B = sim.world.buildings, homes = B.filter((h) => h.type === 'house' && h.residents.length), first = !homes.some((h) => h.flour !== undefined);
  for (const h of homes) {
    // on the first day every home has some by it; a new one starts with none
    h.flour = Math.min(h.flour ?? (first ? 2 * hash2(h.id + 1, 47) : 0), h.food / BREAD);
    h.atMill = 0; // whoever took it has not come home, and it is lost to them
    const over = (h.flour * BREAD - KEEPS * h.residents.length * MEALS) / KEEPS; // more than they will have eaten by the time it goes off
    if (MILLS.stale && over > 0) { h.food -= over; h.flour -= over / BREAD; }
  }
  if (!milled()) return;
  for (const b of B) if (b.craft === 'mill' && !b.closed && !b.gone) { if (!b.ruin) keep(sim, b); else if (b.employees.length) sim.closeDown(b); }
  for (const w of sim.world.byType.workshop) if (w.stockFood && w.craft !== 'mill') { sim.world.byType.market[0].stockFood += w.stockFood; w.stockFood = 0; } // the last toll of a mill that was given up (closeDown in sim.ts)
  if (sim.day % 12 === 7) invest(sim);
}
// What there is to see to at a mill. Its owner pays for the building (works.ts), for new stones and gear when the old are half gone, and the miller
// while it goes up. After that the miller lives on what comes in, a sixth of the till a day, like a craftsman on his own: what he makes at his bench,
// and out of the toll the pay for the hours he ground. The rest of the toll is the owner's rent, so it follows the custom.
function keep(sim: Simulation, b: Building) {
  const m = sim.world.byType.market[0], who = b.landlord >= 0 ? sim.people[b.landlord] : b.ownerId >= 0 ? sim.people[b.ownerId] : null, usual = wage(sim);
  b.slots = 1;
  if (b.work?.is === 'new' || b.stones === undefined) { // the last time is the day it opens: he starts with a week's keep, as every founder has something by him
    advance(sim, b);
    if (b.work?.is !== 'new') b.stones = 1;
    return;
  }
  b.wage = clamp(b.cash / 6 / Math.max(1, b.employees.length), 1, 1.25 * usual);
  if (m && b.stockFood) { // paid as whatever is sent to market is: out of what was taken over the counter yesterday, and with the same share
    const sum = Math.min(sim.farmFund, b.stockFood * m.priceFood * SHARE), his = Math.min(sum, (b.stockFood / TOLL / RATE) * pay(sim)), lord = b.landlord >= 0 ? who : null;
    sim.farmFund -= sum; b.cash += lord ? his : sum;
    if (lord) for (const k of ['money', 'earned', 'incomeYear'] as const) lord[k] += sum - his;
    m.stockFood += b.stockFood; b.stockFood = 0;
  }
  if (!MILLS.wear) return;
  b.stones = Math.max(0, b.stones - 1 / (GEAR.years * YEAR));
  const q = GEAR.goods / 2, sum = q * (m?.priceGoods ?? 0);
  if (b.stones > 0.5 || !m || !who || m.stockGoods < q || who.money < sum) return;
  who.money -= sum; m.cash += sum * 0.25; sim.craftFund += sum * 0.65; sim.treasury += sum * 0.1; // shared out as whatever is sold over the counter, see shopAt in mind.ts
  m.stockGoods -= q; b.stones += 0.5;
}
/** Wages to begin with, out of the owner's pocket: a week for everybody there. */
function advance(sim: Simulation, b: Building) {
  b.wage = wage(sim);
  if (b.landlord < 0) return;
  const o = sim.people[b.landlord], sum = Math.min(o.money, Math.max(0, 6 * b.wage * b.employees.length - b.cash));
  o.money -= sum; b.cash += sum;
}
const wage = (sim: Simulation) => { const W = sim.world.byType.workshop; let s = 0; for (const w of W) s += w.wage; return W.length ? s / W.length : 9 * sim.wageLevel; };
/** What one would cost, and what it would bring in a year at the price bread usually has, if those came for whom it is the cheaper way. */
export function prospect(sim: Simulation, power: 'water' | 'wind', f: Uint16Array): { cost: number; gain: number; meals: number } {
  const K = KIND[power], goods = sim.world.byType.market[0]?.priceGoods ?? 14, hour = pay(sim), usual = sim.usualBread;
  let meals = 0;
  for (const h of sim.world.byType.house) {
    const q = h.residents.length ? spareGrain(h) : 0; // what they would bring if they came today; neighbours take each other's along, so the way is shared
    if (q > 1 && cheaper(q, f[h.doorY * sim.world.w + h.doorX] / 12 / LOADS, usual, hour)) meals += h.residents.length * MEALS * YEAR;
  }
  if (MILLS.still) meals *= 1 - STILL[power].reduce((a, x) => a + x, 0) / 4;
  const upkeep = GEAR.goods * goods * (1 / GEAR.years + meals / GEAR.meals);
  return { cost: K.days * wage(sim) * MARGIN + K.goods * goods, gain: meals * (TOLL * usual * SHARE - hour / RATE) - upkeep, meals };
}
// Four times a year whoever has most money looks at it: they want something left over, a site, somebody to run it, and more than lending would bring.
// One mill is more than a town of this size can keep busy. If it stands empty its owner lets it again as soon as it promises to bring in anything at all.
function invest(sim: Simulation) {
  const W = sim.world, old = W.buildings.find((b) => b.craft === 'mill' && !b.ruin && !b.gone), look = (k: 'water' | 'wind', at: { doorX: number; doorY: number }) => prospect(sim, k, W.flood(at.doorX, at.doorY));
  if (old && !old.closed) return;
  let lord: Person | null = null, miller: Person | null = null;
  for (const p of sim.living) {
    const age = sim.age(p);
    if (p.away || p.jailUntil > sim.tick || age < 18) continue;
    if (age >= 20 && p.money > (lord?.money ?? 0)) lord = p;
    if (p.jobId < 0 && !p.sick && age < 60 && p.skill > (miller?.skill ?? -1)) miller = p;
  }
  if (!lord || !(miller ??= lord.owner ? null : lord)) return;
  if (old) {
    if (look(old.power!, old).gain <= 0) return;
    old.closed = false; old.strain = 0;
    if (old.work?.is !== 'new') W.byType.workshop.push(old); // a half-built one gets there when it is done (works.ts)
    W.byType.workshop.sort((x, y) => x.id - y.id);
    sim.businesses.push(old); sim.hire(miller, old);
    return advance(sim, old);
  }
  let best = YIELD, power: 'water' | 'wind' | null = null, site: Site | null = null;
  for (const k of ['water', 'wind'] as const) {
    const at = W.millSite(k === 'water'), { cost, gain } = at ? look(k, at) : { cost: 1, gain: 0 };
    if (lord.money > cost * 1.6 && gain / cost > best) { best = gain / cost; power = k; site = at; }
  }
  if (power && site) putUp(sim, lord, miller, power, site);
}
/** The lord of the mill has it built, and whoever is to run it helps to put it up. */
export function putUp(sim: Simulation, lord: Person, miller: Person, power: 'water' | 'wind', site: Site): Building {
  const b = sim.world.addMill(site, `${lord.last} Mill`), K = KIND[power];
  Object.assign(b, { craft: 'mill', power, landlord: lord.id, slots: 1, wage: wage(sim) });
  sim.businesses.push(b);
  if (miller.jobId >= 0) sim.leaveJob(miller, 'quit');
  sim.hire(miller, b);
  b.cash = 2 * price(sim, 1, 1.5); groundwork(sim, b); b.cash = 0; // framed, if anybody here can do that
  const w = b.work!, days = K.days - w.all, goods = K.goods - w.goods; // the rest of it is wheel or sails, gears and stones
  hew(sim, w);
  w.left += days; w.all += days; w.goods += goods;
  keep(sim, b);
  sim.milestone(lord, 'mill', { b: b.id }); sim.note('mill', { o: lord.id, b: b.id });
  return b;
}

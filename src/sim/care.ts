// Small children live on other people. Milk comes from a woman who is there, with a body of her own to feed; anything else has to
// be handed to them by somebody in the house. Nothing here asks whether a child has lost its mother: that has to come out of it.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { bread, richest, type Keeper } from './herds.ts';
import { clamp, hash2 } from './rng.ts';

/**
 * Switches and strengths, so that each part can be left out, halved or doubled when measuring. table: a household shares what there
 * is to eat. Before, whoever came first took a whole meal or none, and small children starved beside parents who had just eaten.
 * purse: what a child was given or left buys bread for the house. Before, nobody could spend it until the child was twelve.
 */
export const CARE = { milk: true, birth: true, table: true, purse: true, hand: 1, shared: 0.5, risk: 1 };

const HALF_YEAR = 24, LAST = 96; // days; a year has 48
/** When a woman's child is weaned, in days: between fifteen months and two years. */
export const weaning = (mother: Person) => 60 + hash2(mother.key, 72) * 36;
const canNurse = (sim: Simulation, w: Person, home: number) => w.alive && !w.away && w.homeId === home && w.jailUntil <= sim.tick && w.hunger > 0.03;

/** How much of what this child needs comes as milk, 0 to 1. All of it for half a year, then less and less until it is weaned. */
export function milk(sim: Simulation, c: Person, days: number): number {
  if (days >= LAST) return 0;
  for (const id of c.parents) {
    const m = sim.people[id];
    if (m.sex !== 'f' || m.children[m.children.length - 1] !== c.id || !canNurse(sim, m, c.homeId)) continue;
    const end = weaning(m);
    return days < HALF_YEAR ? 1 : days < end ? 1 - (0.6 * (days - HALF_YEAR)) / (end - HALF_YEAR) : 0;
  }
  // another woman in the house with a child at the breast can spare some
  if (c.homeId >= 0) for (const id of sim.world.buildings[c.homeId].residents) {
    const w = sim.people[id];
    if (w.nurse && canNurse(sim, w, c.homeId)) return CARE.shared;
  }
  return 0;
}

/** What nursing costs her: 675 kcal a day in the first half year and 460 after it, beside the 2400 she needs herself (FAO 2004). */
export function nursing(sim: Simulation, w: Person): number {
  const days = sim.day - w.lastBirth;
  if (!CARE.milk || days < 0 || days >= LAST || !w.children.length || days >= weaning(w)) return 0;
  const c = sim.people[w.children[w.children.length - 1]];
  return c.alive && c.homeId === w.homeId ? (days < HALF_YEAR ? 675 : 460) / 2400 : 0;
}

const MEAL = 0.55; // how much fuller a meal makes anybody
/** What a full meal is for a child under five, beside a grown-up's: a quarter at birth, half at four. */
const mouth = (age: number) => (age < 5 ? Math.min(0.55, 0.25 + 0.0625 * age) : 1);
/** And what is left of it to be eaten as bread, beside the milk. */
const small = (sim: Simulation, c: Person, age: number) => (1 - milk(sim, c, age * 48)) * mouth(age);

/**
 * How full everybody in this house could be if what there is went to the hungriest first, until all were equally full. Equal is the
 * least that can be said for a family: asked about it, it is parents who go short so that children eat (McIntyre et al. 2003).
 */
function level(sim: Simulation, home: Building): number {
  const M: [number, number][] = [];
  for (const id of home.residents) {
    const q = sim.people[id], age = sim.age(q);
    if (q.alive && !q.away && q.jailUntil <= sim.tick && (age >= 5 || small(sim, q, age) > 0)) M.push([q.hunger, mouth(age) / MEAL]);
  }
  M.sort((a, b) => a[0] - b[0]);
  let food = home.food, eat = 0;
  for (let i = 0; i < M.length; i++) {
    eat += M[i][1];
    const up = (i + 1 < M.length ? M[i + 1][0] : 1) - M[i][0];
    if (food <= eat * up) return M[i][0] + food / eat;
    food -= eat * up;
  }
  return 1;
}
/**
 * How much of a full meal there is for whoever sits down in this house: all of it while there is a meal for everybody, and their part
 * when there is not. Those who have had theirs find nothing more until the others are as full as they are.
 */
export function portion(sim: Simulation, p: Person, home: Building, milk = 0): number {
  if (!CARE.table) return home.food >= 1 ? 1 : 0;
  if (home.food >= home.residents.length) return 1;
  const part = Math.min(1, (level(sim, home) - p.hunger - MEAL * milk) / (MEAL * (1 - milk)));
  return part < 0.05 ? 0 : part; // crumbs
}
/** What the children of the house who are too young to buy anything lack today. Somebody who has just eaten at the inn takes it home to them. */
export function lacking(sim: Simulation, home: Building): number {
  let need = -home.food;
  if (CARE.table) for (const id of home.residents) {
    const q = sim.people[id], age = sim.age(q);
    if (age < 12 && q.alive && q.hunger < 0.6) need += age < 5 ? small(sim, q, age) : 1;
  }
  return Math.max(0, need);
}

/** The coins somebody can take to the market: their own, and those of the children at home. Fourteen was the age at which a guardian had to hand over what was a child's (from memory). */
const wards = (sim: Simulation, p: Person, home: Building | null) => (CARE.purse && home && sim.age(p) >= 14 ? home.residents.map((id) => sim.people[id]).filter((q) => q !== p && q.alive && !q.away && q.money > 0 && sim.age(q) < 14) : []);
export const purse = (sim: Simulation, p: Person, home: Building | null) => wards(sim, p, home).reduce((s, q) => s + q.money, p.money);
/** Their own go first. */
export function payFor(sim: Simulation, p: Person, home: Building | null, cost: number) {
  for (const q of cost > p.money ? [p, ...wards(sim, p, home)] : [p]) {
    const part = Math.min(q.money, cost);
    q.money -= part;
    cost -= part;
  }
}
/** What the children under five in this house eat in a day beside a mother's milk, in meals: 1.7 a day for a grown-up. */
export const craves = (sim: Simulation, home: Building) => home.residents.reduce((a, id) => (sim.people[id].alive && sim.age(sim.people[id]) < 5 ? a + 1.7 * small(sim, sim.people[id], sim.age(sim.people[id])) : a), 0);

/** Someone old enough to put food in a small child's hand: grown-ups, and brothers and sisters from about eight. */
/** The only one at home who could look after a child under five. */
export const needed = (sim: Simulation, p: Person) => { const at = sim.home(p)?.residents ?? []; return at.some((id) => sim.age(sim.people[id]) < 5) && !at.some((id) => id !== p.id && !sim.people[id].away && sim.age(sim.people[id]) >= 14); };
const minded = (sim: Simulation, c: Person, home: Building) => home.occupants.some((id) => id !== c.id && sim.age(sim.people[id]) >= 8);

/** A hungry child under five gets its milk, and its share of what is in the house if somebody is there to give it. */
export function feed(sim: Simulation, c: Person, home: Building | null, age: number) {
  if (c.hunger >= 0.6) return;
  let m = milk(sim, c, age * 48);
  let got = MEAL * m;
  let loaves = small(sim, c, age);
  if (home?.milk && loaves > 0 && minded(sim, c, home)) { // a cow's milk goes before bread: it does not keep, and it is only for them (herds.ts)
    const q = Math.min(home.milk, loaves), part = q / loaves;
    home.milk -= q; loaves -= q;
    got += MEAL * (1 - m) * part;
    m = 1 - (1 - m) * (1 - part);
  }
  if (home) {
    const part = !(loaves > 0) ? 0 : CARE.table ? portion(sim, c, home, m) : home.food >= loaves ? 1 : 0;
    if (part && minded(sim, c, home)) { home.food -= loaves * part; got += MEAL * (1 - m) * part; }
  } else for (const id of c.parents) { // no roof: out of a parent's bag
    const q = sim.people[id];
    if (loaves > 0 && q.alive && !q.away && q.homeId < 0 && q.pack >= loaves) { q.pack -= loaves; got += MEAL * (1 - m); break; }
  }
  c.hunger = Math.min(1, c.hunger + got);
}

/**
 * Milk also keeps infection off. Without any, children die 14.4 times as often in the first half year, and 1.8 to 2 times as often
 * from then to their second birthday (Sankar et al. 2015); with some, in between.
 */
export function unprotected(sim: Simulation, c: Person, days: number): number {
  if (!CARE.milk || days >= LAST) return 1;
  const m = milk(sim, c, days);
  return 1 + CARE.hand * (days < HALF_YEAR ? 14.4 ** (1 - m) - 1 : m > 0 ? 0 : 0.9);
}

/** Five mothers died for every thousand births in England between 1800 and 1850; the weak are in more danger, as everywhere here. */
export const childbed = (w: Person) => 0.005 * CARE.risk * (1 + (1 - w.health) * 3);

// ------------------------------------------------------------------ milk from cows (herds.ts)
/** What a cow gives in a year, in meals: 500 litres (Pretty 1990 has 550 to 685 for well-kept ones, Biddick some 420), most of it from April to September (GUESS). */
export const MILK = 33, FLOW = [1.2, 1.7, 0.9, 0.2];
/** The smallest in the house drink first. What is over goes to neighbours with small children who can pay for it, and the rest is made into butter and cheese. */
export function milking(sim: Simulation, K: Keeper[]) {
  const homes = sim.world.byType.house, price = bread(sim), pails: { b: Building; p: Person; q: number }[] = [];
  for (const h of homes) if (h.milk) { h.food += h.milk; h.milk = 0; } // yesterday's
  for (const { b, p, h } of K) if (b && h.cows) {
    const q = ((h.cows * MILK) / 48) * FLOW[sim.season] * (1 - (b.lean ?? 0));
    sim.beast!.gave += q;
    if (!p) { b.stockFood += q; continue; }
    const own = clamp(craves(sim, b) - (b.milk ?? 0), 0, q);
    b.milk = (b.milk ?? 0) + own;
    pails.push({ b, p, q: q - own });
  }
  homes.forEach((_h, i) => {
    const h = homes[(i + sim.day) % homes.length], pays = h.herd?.cows ? null : richest(sim, h.residents);
    let want = pays ? Math.min(craves(sim, h), pays.money / (2 * price)) : 0; // for no more than half of what they have (GUESS)
    for (const s of pails) if (want > 0 && s.q > 0 && s.b.food >= s.b.residents.length) {
      const n = Math.min(want, s.q);
      s.q -= n; want -= n; h.milk = (h.milk ?? 0) + n;
      pays!.money -= n * price; s.p.money += n * price;
    }
  });
  for (const s of pails) s.b.food += s.q;
}

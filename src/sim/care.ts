// Small children live on other people. Milk comes from a woman who is there, with a body of her own to feed; anything else has to
// be handed to them by somebody in the house. Nothing here asks whether a child has lost its mother: that has to come out of it.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { hash2 } from './rng.ts';

/**
 * Switches and strengths, so that each part can be left out, halved or doubled when measuring. table: a household shares what there
 * is to eat. Before, whoever came first took a whole meal or none, and small children starved beside parents who had just eaten.
 */
export const CARE = { milk: true, birth: true, table: true, hand: 1, shared: 0.5, risk: 1 };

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

/** What a child under five eats beside its milk: a quarter of a grown-up's meal at birth, half at four. */
const small = (sim: Simulation, c: Person, age: number) => (1 - milk(sim, c, age * 48)) * Math.min(0.55, 0.25 + 0.0625 * age);

/**
 * How much of a full meal there is today for whoever sits down in this house: all of it while there is enough for everybody there who
 * is hungry, and the same part for each when there is not. Equal shares are the least that can be said for a family: asked about
 * it, it is parents who go short so that children eat (McIntyre et al. 2003).
 */
export function portion(sim: Simulation, p: Person, home: Building): number {
  if (!CARE.table) return home.food >= 1 ? 1 : 0;
  if (home.food >= home.residents.length) return 1;
  let need = 0;
  for (const id of home.residents) {
    const q = sim.people[id];
    if (q !== p && (!q.alive || q.away || q.hunger >= 0.6)) continue;
    const age = sim.age(q);
    need += age < 5 ? small(sim, q, age) : 1;
  }
  const part = Math.min(1, home.food / need);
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

/** Someone old enough to put food in a small child's hand: grown-ups, and brothers and sisters from about eight. */
const minded = (sim: Simulation, c: Person, home: Building) => home.occupants.some((id) => id !== c.id && sim.age(sim.people[id]) >= 8);

/** A hungry child under five gets its milk, and its share of what is in the house if somebody is there to give it. */
export function feed(sim: Simulation, c: Person, home: Building | null, age: number) {
  if (c.hunger >= 0.6) return;
  const m = milk(sim, c, age * 48);
  let got = 0.55 * m;
  const loaves = small(sim, c, age);
  if (home) {
    const part = CARE.table ? portion(sim, c, home) : home.food >= loaves ? 1 : 0;
    if (loaves > 0 && part && minded(sim, c, home)) { home.food -= loaves * part; got += 0.55 * (1 - m) * part; }
  } else for (const id of c.parents) { // no roof: out of a parent's bag
    const q = sim.people[id];
    if (loaves > 0 && q.alive && !q.away && q.homeId < 0 && q.pack >= loaves) { q.pack -= loaves; got += 0.55 * (1 - m); break; }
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

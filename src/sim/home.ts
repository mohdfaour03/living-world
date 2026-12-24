// What a house does for the people in it. Until now nothing: a mossy hut and a sound house were the same to live in. A house keeps
// the winter off as far as it is tight, and those who live in squalor are the first to fall ill. Nobody here is told to want a warm
// house, and nothing counts deaths: who lives in the draughty ones, and what comes of it, has to come out of the rest.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { WORKS } from './works.ts';

/**
 * Switches and strengths, so that each part can be left out, halved or doubled when measuring.
 * warm: a draughty house makes winter more dangerous and a tight one less. crowd: an outbreak starts among those who brought it on.
 */
export const HOME = { warm: true, crowd: true, cold: 1, first: 1 };

/**
 * How much of the winter's extra danger lies between the tightest house and one no longer fit to live in. In the coldest quarter of
 * English homes winter deaths stood at 1.5 times the summer's low, in the warmest at 1.3 (Wilkinson et al. 2001, in Marmot Review
 * 2011): half as much again against a third. Later and larger studies found less than half of that gap or none, so half: a quarter of
 * the extra danger from quarter to quarter, and a third from one end of the scale to the other.
 */
const SPREAD = 1 / 3;
/** What a sound hut loses over a sound framed house: walls of new daub let 3.25 watts through where lath and plaster let 2.51 (Whitman et al. 2016). */
const DAUB = 0.1;
/** The homes of the first day, for which the numbers in chill() stand as written: wear from 0 to 0.6, and six in ten under thatch and daub. */
export const HOME_PAR = 0.3 + 0.6 * DAUB;

/**
 * How badly a house keeps the cold out: 0 for a sound frame or brick, 1 for one no longer fit to live in, or half built. That it goes
 * up evenly with wear is a guess, since nobody has measured what a house loses as it decays. Brick counts as a framed house does: its
 * walls hold heat better and its tiles worse than thatch, and nothing was found to say which weighs more.
 */
export const draught = (h: Building) => (h.work?.is === 'new' ? 1 : Math.min(1, (h.wear ?? 0) + (h.made === 0 ? DAUB : 0)));

/** What this person's house makes of the winter's extra danger: more than 1 in a draughty one, 1 in an ordinary one or in none at all. */
export function shelter(sim: Simulation, p: Person): number {
  if (!HOME.warm || !WORKS.wear || p.homeId < 0) return 1;
  return 1 + HOME.cold * SPREAD * (draught(sim.world.buildings[p.homeId]) - HOME_PAR);
}

/** Hungry, without a roof, weak, or more than six to a house. */
export const squalid = (sim: Simulation, p: Person) => p.starving || p.homeId < 0 || p.health < 0.6 || (sim.home(p)?.residents.length ?? 0) > 6;

/**
 * Who an outbreak begins with. squalor() has each of these people bring one on six times as often as anybody else, 0.8 + 4 against 0.8,
 * so they are six times as likely to be the first to have it. How many outbreaks there are, and how many fall ill at the start, does
 * not change. That a crowded home is worse for small children needs no rule: more people bring more home (docs/homes.md).
 */
export function firstIll(sim: Simulation): Person {
  if (!HOME.crowd) return sim.rng.pick(sim.living);
  const w = sim.living.map((p) => (squalid(sim, p) ? 0.8 + 4 * HOME.first : 0.8));
  let at = sim.rng.next() * w.reduce((a, x) => a + x, 0);
  return sim.living[w.findIndex((x) => (at -= x) < 0)] ?? sim.living[sim.living.length - 1];
}

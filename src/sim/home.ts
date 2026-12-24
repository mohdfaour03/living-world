// What a house does for the people in it. Until now nothing: a mossy hut and a sound house were the same to live in. A house keeps
// the winter off as far as it is tight, and a full one is where illness is likelier to begin. Nobody here is told to want a warm house:
// who lives in the draughty ones, and what comes of it, has to come out of the rest.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { WORKS } from './works.ts';

/**
 * Switches and strengths, so that each part can be left out, halved or doubled when measuring.
 * warm: a draughty house makes winter more dangerous and a tight one less. crowd: an outbreak is likelier to begin in a crowded home.
 */
export const HOME = { warm: true, crowd: true, cold: 1, near: 1 };

/**
 * How much of the winter's extra danger lies between the tightest house and one no longer fit to live in. In the coldest quarter of
 * English homes winter deaths stood at 1.5 times the summer's low, in the warmest at 1.3 (Wilkinson et al. 2001, in Marmot Review
 * 2011): 0.5 of extra danger against 0.3. Later and larger studies found half of that gap or less, so half is taken, 0.45 against 0.35.
 * That is a quarter of the extra danger between the outer quarters, and so a third from one end of the scale to the other.
 */
const SPREAD = 1 / 3;
/** What a sound hut loses over a sound framed house: walls of new daub let 3.25 watts through where lath and plaster let 2.51 (Whitman, Hacton Cruck). */
const DAUB = 0.1;
/** The homes of the first day, for which the numbers in chill() stand as written: wear from 0 to 0.3, and six in ten under thatch and daub. */
export const HOME_PAR = 0.15 + 0.6 * DAUB;

/**
 * How badly a house keeps the cold out: 0 for a sound frame or brick, 1 for one no longer fit to live in, or half built. That it goes
 * up evenly with wear is a guess, since nobody has measured what a house loses as it decays. Brick counts as a framed house does: its
 * walls hold heat better and its tiles worse than thatch, and nothing was found to say which weighs more.
 */
export const draught = (h: Building) => (h.work?.is === 'new' ? 1 : Math.min(1, (h.wear ?? 0) + (h.made === 0 ? DAUB : 0)));

/** What this person's house makes of the winter's extra danger: more than 1 in a draughty one, 1 in an ordinary one or in none at all. */
export function shelter(sim: Simulation, p: Person): number {
  if (!HOME.warm || !WORKS.wear || p.homeId < 0) return 1;
  const h = sim.world.buildings[p.homeId];
  // with no fire it is as cold inside as out, which is all the worst of walls can do (woods.ts)
  return 1 + HOME.cold * SPREAD * ((h.cold ? 1 : draught(h)) - HOME_PAR);
}

/** More than six to a house, which is where the older rules already say it gets too full. The studies draw the line at seven. */
export const crowded = (sim: Simulation, p: Person) => (sim.home(p)?.residents.length ?? 0) > 6;

/**
 * Whom an outbreak begins with. squalor() makes outbreaks likelier in a town with crowded homes, but those who fell ill first were
 * drawn from everybody alike, so the neighbours carried the risk. Here everyone has one ticket in the draw and people in crowded homes
 * half a ticket more. Small children in crowded homes have 1.96 times the odds of a severe chest infection (Jackson et al. 2013, two
 * studies, poverty not taken out, so more likely 1.5), and tuberculosis goes with crowding 1.3 to 5 times (Shannon et al. 2018). How
 * many outbreaks there are, and how many fall ill at the start, does not change. Inside the home nothing is added: many people
 * bring more home by themselves, and each of them is in no more danger from one ill person than in a small household.
 */
export function firstIll(sim: Simulation): Person {
  const L = sim.living;
  if (!HOME.crowd) return sim.rng.pick(L);
  const full = L.filter((p) => crowded(sim, p)), more = 0.5 * HOME.near;
  const x = sim.rng.next() * (L.length + more * full.length);
  return L[Math.floor(x)] ?? full[Math.min(full.length - 1, Math.floor((x - L.length) / more))];
}

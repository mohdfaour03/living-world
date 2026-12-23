// Culture: what each person holds to be right, how they have learned to live, and how both change.
//
// Nobody is handed an opinion from a list. Everyone carries a point in a space of values and a set
// of habits, and those points move: by talk with people they like, by what life does to them, and
// by copying whoever seems to be doing well. Copies are never perfect, so new mixtures keep turning up.
//
//  - talk only moves people who are already within hearing distance of each other (bounded confidence,
//    Deffuant et al. 2000), and quarrels push them apart;
//  - liking depends on shared values and values depend on whom one likes, so the network and what
//    flows on it shape each other (adaptive networks, Gross & Blasius 2008);
//  - people imitate the successful, and success means whatever they themselves are after.
import type { Simulation } from './sim.ts';
import type { Goal, Mods, Person, Traits } from './types.ts';
import { clamp, hash2, type RNG } from './rng.ts';

// ---------------------------------------------------------------- the connections between systems
/** Each link can be cut, to watch or to measure what disappears with it. */
export interface Links {
  talk: boolean;
  ties: boolean;
  life: boolean;
  vote: boolean;
  law: boolean;
  trade: boolean;
  feud: boolean;
  copy: boolean;
  /**
   * Rules of human nature put in by hand from the research, such as nerve peaking in the teens or patience growing with
   * years married. What they produce is not a discovery. Switch them off to see which patterns the town makes by itself.
   */
  given: boolean;
}
export const LINK_TEXT: Record<keyof Links, [string, string]> = {
  talk: ['Talk changes beliefs', 'Friends pull each other’s values closer; quarrels push them apart'],
  ties: ['Beliefs change friendships', 'People warm to those who think alike, and fall out with those who do not'],
  life: ['Life changes beliefs', 'Hunger, loss, eviction and luck teach people something, and can start a creed'],
  vote: ['Beliefs change politics', 'Values and creeds sway votes, laws and who may rule'],
  law: ['Laws change lives', 'Levies, grants, bans and banishment really happen'],
  trade: ['Feelings change trade', 'Merchants favour towns that think like theirs and avoid those they resent'],
  feud: ['Incidents change relations', 'Robberies, raids, brawls and lost jobs turn towns against each other'],
  copy: ['Success gets copied', 'People imitate the habits of whoever is doing well, imperfectly'],
  given: ['Rules of human nature', 'Age and temper follow curves taken from research. Switch this off to see which patterns the towns make without being told'],
};
export const allLinks = (): Links => ({ talk: true, ties: true, life: true, vote: true, law: true, trade: true, feud: true, copy: true, given: true });

// ---------------------------------------------------------------- values
export const SHARE = 0, RULE = 1, FORCE = 2, OWN = 3, UNSEEN = 4, TOIL = 5, KIN = 6, NEW = 7;
export const AXES = 8;
/** What the two ends of each axis sound like when someone says them aloud. */
export const SAYING: [string, string][] = [
  ['what you earn is yours alone', 'nobody should keep more than they need'],
  ['no one stands above another', 'every person in their place'],
  ['harm no one', 'the brave inherit the land'],
  ['every stranger is a guest', 'our own come first'],
  ['trust only what you can touch', 'the unseen speaks to those who listen'],
  ['life is for living', 'work is worship'],
  ['tread lightly and leave little behind', 'a full house is a blessed one'],
  ['the old ways are the right ways', 'ask, and keep asking'],
];
export const AXIS_NAME: [string, string][] = [
  ['Keep', 'Share'], ['Equals', 'Hierarchy'], ['Peace', 'Strength'], ['Open', 'Our own'],
  ['Earthly', 'Spiritual'], ['Ease', 'Toil'], ['Few', 'Family'], ['Tradition', 'Change'],
];

export function firstValues(r: RNG, t: Traits, tilt: number[]): number[] {
  const n = () => r.normal(0, 0.26);
  const c = (x: number) => (x - 0.5) * 0.9;
  return [
    c(t.agree) + n(), -c(t.open) * 0.5 + c(t.consc) * 0.4 + n(), -c(t.agree) * 0.8 + n(), -c(t.open) * 0.6 + c(t.neuro) * 0.4 + n(),
    c(t.neuro) * 0.4 + n(), c(t.consc) + n(), c(t.agree) * 0.4 + n(), c(t.open) + n(),
  ].map((v, i) => clamp(v + (tilt[i] ?? 0), -1, 1));
}
/** 1 = agree on everything, about 0.6 for two people picked at random, below that is distant. */
export function near(a: readonly number[], b: readonly number[]): number {
  let d = 0;
  for (let i = 0; i < AXES; i++) d += Math.abs(a[i] - b[i]);
  return 1 - d / AXES;
}
/** What someone's values amount to in practice, blended with the creed they follow. */
export function applyValues(m: Mods, p: Person, doctrine: number[] | null) {
  const at = (i: number) => (doctrine ? p.v[i] * 0.5 + doctrine[i] * 0.5 : p.v[i] * 0.7);
  m.productivity *= 1 + 0.12 * at(TOIL);
  m.fertility *= 1 + 0.4 * at(KIN);
  m.aggression *= Math.exp(0.45 * at(FORCE));
  m.learning *= 1 + 0.28 * at(NEW);
  m.sociability *= 1 - 0.14 * at(OWN) - 0.06 * at(TOIL);
}
/** How ready these values make someone to go to war. */
export const hawk = (v: readonly number[]) => v[FORCE] * 0.42 + v[RULE] * 0.1 + v[OWN] * 0.14;
/** The two or three convictions a doctrine is known for, strongest first. */
export function sayings(v: readonly number[]): string[] {
  return v
    .map((x, i) => ({ x, i }))
    .sort((a, b) => Math.abs(b.x) - Math.abs(a.x))
    .filter((e, k) => k < 2 || (k < 3 && Math.abs(e.x) > 0.55))
    .map((e) => SAYING[e.i][e.x > 0 ? 1 : 0]);
}

const TALKS = 200; // conversations in an ordinary adult year
const CHILDHOOD = 16 * TALKS; // growing up counts for as much evidence as sixteen adult years
/**
 * How far one more experience can still move someone. Nothing here knows their age: each new thing is weighed against all
 * that came before, as a learner by Bayes' rule would (Achen 1992). That views settle after the impressionable years
 * (Krosnick & Alwin 1989) has to follow from that, and so does it that those who meet few people settle later.
 */
export function soft(sim: Simulation, p: Person): number {
  p.lived ??= Math.max(0, sim.age(p) - 16) * TALKS;
  return (2 * CHILDHOOD) / (CHILDHOOD + p.lived);
}

export const NEWS = 40; // conversations after which half of what someone has to say has been heard before
/** Two people have talked. One subject came up; what happens depends on where they already stand. */
export function talk(sim: Simulation, a: Person, b: Person, warmth: number, bad: boolean) {
  if (!sim.links.talk) return;
  const r = sim.rng;
  const i = r.int(0, AXES);
  const gap = b.v[i] - a.v[i];
  const sa = soft(sim, a), sb = soft(sim, b);
  a.lived!++;
  b.lived!++;
  if (bad) {
    // an argument leaves both a little surer of themselves
    const push = ((gap >= 0 ? 1 : -1) * 0.018) / (1 + (a.rels.get(b.id)?.told ?? 0) / NEWS); // but not over the same old thing
    a.v[i] = clamp(a.v[i] - push, -1, 1);
    b.v[i] = clamp(b.v[i] + push, -1, 1);
    return;
  }
  if (Math.abs(gap) > 0.85) return; // too far apart on this to hear each other
  // The same view from the same mouth is not fresh evidence each time (the mistake DeMarzo, Vayanos & Zwiebel 2003 call
  // persuasion bias). It holds for everyone; husbands and wives simply reach the end of it soonest.
  const ra = sim.rel(a, b.id), rb = sim.rel(b, a.id);
  const told = (ra.told = (ra.told ?? 0) + 1);
  rb.told = told;
  const k = (0.005 + 0.014 * clamp(warmth, 0, 1)) / (1 + told / NEWS);
  const slip = () => r.normal(0, 0.016); // nobody passes an idea on exactly as they got it
  a.v[i] = clamp(a.v[i] + sa * (gap * k * (0.4 + a.t.open * 0.8) * (1 + clamp(b.rep, -0.8, 1)) + slip()), -1, 1);
  b.v[i] = clamp(b.v[i] - sb * (gap * k * (0.4 + b.t.open * 0.8) * (1 + clamp(a.rep, -0.8, 1)) + slip()), -1, 1);
}

/** What an experience tends to teach. The same event still teaches different people different things. */
const LESSON: Record<string, [number, number][]> = {
  hungry: [[SHARE, 0.12], [FORCE, 0.05], [OWN, 0.05]],
  evicted: [[SHARE, 0.16], [RULE, -0.1]],
  fired: [[SHARE, 0.06], [TOIL, -0.05]],
  undercut: [[OWN, 0.16], [NEW, -0.05]],
  bankrupt: [[SHARE, 0.1], [NEW, -0.06]],
  jailed: [[RULE, -0.14], [FORCE, 0.05]],
  robbed: [[RULE, 0.1], [FORCE, 0.09], [OWN, 0.09]],
  saw_theft: [[RULE, 0.04]],
  battle: [[FORCE, -0.05], [UNSEEN, 0.08], [OWN, 0.08]],
  loss: [[UNSEEN, 0.09], [KIN, 0.04]],
  child: [[KIN, 0.07], [UNSEEN, 0.03]],
  helped: [[SHARE, 0.08], [OWN, -0.03]],
  good_year: [[SHARE, -0.1], [TOIL, 0.08]],
  hired: [[TOIL, 0.05], [SHARE, -0.03]],
  married: [[KIN, 0.06], [NEW, -0.05]],
  deep: [[OWN, -0.01]],
  argue: [[OWN, 0.012]],
  fight: [[FORCE, 0.04], [OWN, 0.04]],
  struck: [[OWN, 0.18], [FORCE, 0.12]],
  raided: [[OWN, 0.16], [FORCE, 0.1], [SHARE, -0.08]],
  underpaid: [[SHARE, 0.03], [TOIL, -0.04]],
  hard_year: [[SHARE, 0.05]],
  left_behind: [[SHARE, 0.08], [RULE, -0.05]],
  bought_home: [[SHARE, -0.14], [RULE, 0.04]],
  protest_won: [[RULE, -0.07], [NEW, 0.07]],
  protest_ignored: [[RULE, -0.06], [FORCE, 0.08]],
  elected: [[RULE, 0.08]],
  burdened: [[RULE, -0.09], [SHARE, -0.03]],
  banished: [[RULE, -0.15], [OWN, 0.1], [UNSEEN, 0.06]],
  welcomed: [[OWN, -0.08]],
  festival: [[TOIL, -0.01]],
};
export function learn(sim: Simulation, p: Person, code: string, weight = 1) {
  if (!sim.links.life) return;
  const l = LESSON[code];
  if (!l) return;
  // the tenth hard winter teaches less than the first
  let seen = 0;
  for (const m of p.memories) if (m.c === code) seen++;
  weight *= soft(sim, p) / (1 + seen * 0.7);
  for (const [i, d] of l) p.v[i] = clamp(p.v[i] + d * weight * (1 - Math.abs(p.v[i]) * 0.6), -1, 1);
  // and something private: how this particular person reads this particular thing
  const i = Math.floor(hash2(p.key, 900 + code.length * 31 + code.charCodeAt(0)) * AXES);
  const s = hash2(p.key, code.charCodeAt(code.length - 1)) - 0.5;
  p.v[i] = clamp(p.v[i] + s * 0.3 * weight, -1, 1);
}

// ---------------------------------------------------------------- habits
export const THRIFT = 0, EFFORT = 1, COMPANY = 2, DARING = 3, NERVE = 4;
export const HABITS = 5;
export const HABIT_NAME: [string, string][] = [
  ['Spends freely', 'Saves hard'], ['Takes it easy', 'Works long'], ['Keeps to themselves', 'Always out'], ['Plays it safe', 'Takes chances'], ['Follows rules', 'Bends rules'],
];
export const firstHabits = (r: RNG): number[] => Array.from({ length: HABITS }, () => clamp(r.normal(0, 0.28), -1, 1));
export const inherit = (r: RNG, a: number[], b: number[], own: number[], keep: number, noise: number) =>
  own.map((o, i) => clamp(((a[i] + b[i]) / 2) * keep + o * (1 - keep) + r.normal(0, noise), -1, 1));

/** How well someone seems to be doing, seen by a person who wants a particular thing from life. */
function success(p: Person, goal: Goal | '', avg: number): number {
  const rich = Math.log((p.money + 20) / (avg + 20)) * 0.5;
  switch (goal) {
    case 'wealth': return rich * 2 + p.mood * 0.3;
    case 'standing': return p.rep * 2 + (p.owner ? 0.5 : 0) + rich * 0.4 + p.mood * 0.3;
    case 'family': return (p.married ? 0.6 : 0) + Math.min(3, p.children.length) * 0.2 + p.mood + rich * 0.3;
    case 'belonging': {
      let n = 0;
      for (const rl of p.rels.values()) if (rl.friend) n++;
      return Math.min(1.5, n * 0.15) + p.mood;
    }
    case 'craft': return p.skill + p.mood * 0.6 + rich * 0.3;
    default: return p.mood * 2 + rich * 0.2;
  }
}
/**
 * Once a year: look around, pick out whoever is doing best, and try to live a little more like them. It is their habits that
 * get copied, not their convictions: when beliefs were copied too, couples with the same neighbours grew into each other.
 */
export function emulate(sim: Simulation, p: Person, badYear: boolean) {
  const r = sim.rng;
  // trying something new is commonest when the old way has just failed
  const wander = badYear ? 0.12 : 0.05;
  if (sim.links.copy) {
    const avg = sim.history[sim.history.length - 1]?.wealth ?? 200;
    let best: Person | null = null;
    let bs = success(p, p.goal, avg) + 0.1;
    for (const [id, rl] of p.rels) {
      if (rl.fam < 0.3 || rl.aff < 0) continue;
      const o = sim.people[id];
      if (!o.alive || sim.day - o.birthDay < 18 * 48) continue;
      const s = success(o, p.goal, avg);
      if (s > bs) {
        bs = s;
        best = o;
      }
    }
    if (best) {
      const k = 0.18 + p.t.open * 0.2;
      for (let i = 0; i < HABITS; i++) p.h[i] += (best.h[i] - p.h[i]) * k;
      p.model = best.id;
    } else p.model = -1;
  }
  for (let i = 0; i < HABITS; i++) p.h[i] = clamp(p.h[i] + r.normal(0, wander), -1, 1);
  if (r.chance(0.02 + p.t.open * 0.05)) {
    const i = r.int(0, HABITS);
    p.h[i] = clamp(p.h[i] + r.normal(0, 0.5), -1, 1);
  }
  // character reasserts itself: people are bent by life and company, not remade by them
  // while they are young, what they have become is also what they will return to
  const age = sim.age(p);
  for (let i = 0; i < AXES; i++) {
    if (age < 26) p.root[i] += (p.v[i] - p.root[i]) * 0.3;
    p.v[i] += (p.root[i] - p.v[i]) * 0.2;
  }
  sim.refreshMods(p);
}

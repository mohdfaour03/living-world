// Inner life: what people remember, what they come to believe, and what they want from life.
//
// The design follows the generative-agents literature (Park et al. 2023): a memory stream scored
// by importance and recency, and periodic "reflection" that turns raw events into lasting beliefs.
// In that study reflection was the single component whose removal hurt believability most. Here it
// is done with rules instead of a language model: memories carry a feeling and a weight, and
// reflection adds them up into grudges, trust, faith in the town and a change of life goal.
import type { Simulation } from './sim.ts';
import { TICKS_PER_DAY, DAYS_PER_YEAR, type Goal, type Person } from './types.ts';
import { clamp } from './rng.ts';
import { emulate, learn } from './culture.ts';
import { awaken } from './creed.ts';

/** events the other person is blamed for, or credited with */
const BLAME = new Set(['argue', 'fight', 'breakup', 'fired', 'underpaid', 'saw_theft', 'evicted', 'raided']);
const CREDIT = new Set(['deep', 'helped', 'hired', 'married', 'hands']);
/** events that teach a lesson about life in this town as a whole */
const TOWN = new Set([
  'fired', 'underpaid', 'hungry', 'jailed', 'no_job', 'hard_year', 'left_behind', 'evicted', 'bankrupt',
  'hired', 'helped', 'gift', 'festival', 'good_year', 'goal_met', 'married', 'child', 'bought_home',
  'protest_won', 'protest_ignored', 'elected', 'burdened', 'undercut', 'welcomed',
]);

const FADE = -Math.log(0.985) / TICKS_PER_DAY;
export const GOALS: Goal[] = ['family', 'wealth', 'standing', 'craft', 'belonging', 'peace'];
export const GOAL_TEXT: Record<Goal, string> = {
  family: 'to raise a family',
  wealth: 'to become rich',
  standing: 'to be someone in this town',
  craft: 'to master their trade',
  belonging: 'to be surrounded by friends',
  peace: 'a quiet, untroubled life',
};

export function holds(p: Person, c: string, o = -1): boolean {
  for (const b of p.beliefs) if (b.c === c && b.o === o) return true;
  return false;
}
function drop(p: Person, c: string, o = -1) {
  const i = p.beliefs.findIndex((b) => b.c === c && b.o === o);
  if (i >= 0) p.beliefs.splice(i, 1);
}

/** Store an event that mattered. v is how it felt (-1 to 1), w how much it mattered (1 to 10). */
export function remember(sim: Simulation, p: Person, c: string, o: number, v: number, w: number) {
  if (!p.alive || sim.day - p.birthDay < 10 * DAYS_PER_YEAR) return;
  p.memories.push({ t: sim.tick, c, o, v, w });
  if (p.memories.length > 48) {
    // forget whatever now matters least: old and trivial goes first
    let worst = 0;
    let ws = Infinity;
    for (let i = 0; i < p.memories.length - 1; i++) {
      const m = p.memories[i];
      const s = Math.log(m.w) + m.t * FADE; // same order as weight times 0.985 per day of age, without the powers
      if (s < ws) {
        ws = s;
        worst = i;
      }
    }
    p.memories.splice(worst, 1);
  }
  learn(sim, p, c, Math.min(1, w / 5));
  p.unreflected += w;
  if (p.unreflected >= 14) reflect(sim, p);
}

/** How much a memory still weighs today. */
export function salience(sim: Simulation, m: { t: number; w: number }) {
  return m.w * Math.pow(0.985, (sim.tick - m.t) / TICKS_PER_DAY);
}

/** Step back and draw conclusions from what has happened lately. */
export function reflect(sim: Simulation, p: Person) {
  const r = sim.rng;
  const since = p.reflectedAt;
  p.unreflected = 0;
  p.reflectedAt = sim.tick;
  const about = new Map<number, number>();
  let town = 0;
  for (const m of p.memories) {
    const s = m.v * salience(sim, m);
    if (m.o >= 0 && m.o !== p.id && (BLAME.has(m.c) || CREDIT.has(m.c))) about.set(m.o, (about.get(m.o) ?? 0) + s);
    if (m.t > since && TOWN.has(m.c)) town += m.v * m.w;
  }

  // conclusions about particular people
  for (const b of p.beliefs.slice()) if (b.o >= 0 && !about.has(b.o)) about.set(b.o, 0);
  for (const [oid, s] of about) {
    const o = sim.people[oid];
    const grudge = holds(p, 'grudge', oid);
    const trust = holds(p, 'trust', oid);
    if (!o.alive) {
      if (grudge) drop(p, 'grudge', oid);
      if (trust) drop(p, 'trust', oid);
      continue;
    }
    if (s <= -5 && !grudge) {
      if (trust) drop(p, 'trust', oid);
      p.beliefs.push({ c: 'grudge', o: oid, t: sim.tick });
      const rl = sim.rel(p, oid);
      rl.aff = Math.min(rl.aff, -0.3);
      rl.friend = false;
      sim.milestone(p, 'grudge', { o: oid });
    } else if (grudge && s > -1.5 && r.chance(0.25 + p.t.agree * 0.5)) {
      drop(p, 'grudge', oid);
      sim.milestone(p, 'forgave', { o: oid });
    } else if (s >= 6 && !trust && !grudge) {
      p.beliefs.push({ c: 'trust', o: oid, t: sim.tick });
      sim.milestone(p, 'trust', { o: oid });
    } else if (trust && s < -1) {
      drop(p, 'trust', oid);
      sim.milestone(p, 'trust_lost', { o: oid });
    }
  }

  // a conclusion about the town: is life here fair to someone like me?
  // experience moves it; without fresh evidence it drifts back toward a guarded middle
  p.faith = clamp(p.faith + clamp(town * 0.01, -0.2, 0.15) + (0.58 - p.faith) * 0.05, 0, 1);
  const unfair = holds(p, 'unfair');
  const content = holds(p, 'content');
  if (p.faith < 0.3 && !unfair) {
    if (content) drop(p, 'content');
    p.beliefs.push({ c: 'unfair', o: -1, t: sim.tick });
    sim.milestone(p, 'unfair');
  } else if (unfair && p.faith > 0.45) {
    drop(p, 'unfair');
    sim.milestone(p, 'faith_back');
  }
  if (p.faith > 0.85 && !content && !holds(p, 'unfair')) {
    p.beliefs.push({ c: 'content', o: -1, t: sim.tick });
    sim.milestone(p, 'content');
  } else if (content && p.faith < 0.7) drop(p, 'content');

  reconsiderGoal(sim, p);
  awaken(sim, p);
}

// ---------------------------------------------------------------- life goals
function friendCount(p: Person) {
  let n = 0;
  for (const rl of p.rels.values()) if (rl.friend) n++;
  return n;
}
export function goalMet(sim: Simulation, p: Person, g: Goal): boolean {
  switch (g) {
    case 'family': return p.married && p.children.filter((id) => sim.people[id].alive).length >= 2;
    // rich means rich next to everyone else, so the bar rises as the town prospers
    case 'wealth': return p.money > Math.max(400, 3 * (sim.history[sim.history.length - 1]?.wealth ?? 200));
    case 'standing': return p.owner || sim.mayor === p.id || friendCount(p) >= 9;
    case 'craft': return p.skill >= 0.95;
    case 'belonging': return friendCount(p) >= 6;
    default: return false; // peace is lived, not finished
  }
}
export function chooseGoal(sim: Simulation, p: Person, not?: Goal): Goal {
  const t = p.t;
  const age = sim.age(p);
  const w: Record<Goal, number> = {
    family: 0.3 + t.agree + (age < 40 ? 0.4 : -0.2),
    wealth: 0.2 + t.consc * 0.8 + (1 - t.agree) * 0.5,
    standing: 0.1 + t.extra * 0.7 + (1 - t.agree) * 0.4,
    craft: 0.1 + t.consc * 0.5 + t.open * 0.6,
    belonging: 0.2 + t.extra + t.agree * 0.3,
    peace: 0.1 + (1 - t.extra) * 0.6 + (1 - t.neuro) * 0.3 + (age > 55 ? 0.6 : 0),
  };
  let total = 0;
  for (const g of GOALS) {
    if (g === not || goalMet(sim, p, g)) w[g] = 0;
    else w[g] = Math.max(0.01, w[g]) ** 2; // squared, so character really decides
    total += w[g];
  }
  let x = sim.rng.next() * total;
  for (const g of GOALS) {
    x -= w[g];
    if (x <= 0) return g;
  }
  return 'peace';
}
export function setGoal(sim: Simulation, p: Person, quiet = false) {
  p.goal = chooseGoal(sim, p, p.goal || undefined);
  p.goalSince = sim.tick;
  if (!quiet) sim.milestone(p, 'goal', { s: p.goal });
}
function reconsiderGoal(sim: Simulation, p: Person) {
  if (!p.goal) return;
  const g = p.goal;
  const years = (sim.tick - p.goalSince) / (DAYS_PER_YEAR * TICKS_PER_DAY);
  if (g === 'peace') {
    // the restless do not stay content with a quiet life for ever
    if (years > 5 && sim.rng.chance(0.01 + p.t.open * 0.03)) setGoal(sim, p);
  } else if (goalMet(sim, p, g)) {
    p.moodMod += 0.2;
    p.faith = Math.min(1, p.faith + 0.05);
    sim.milestone(p, 'goal_met', { s: g });
    // most people rest on what they have won; some immediately want the next thing
    if (sim.rng.chance(0.25 + p.t.open * 0.3)) setGoal(sim, p);
    else {
      p.goal = 'peace';
      p.goalSince = sim.tick;
    }
  } else if (years > 6 && sim.rng.chance(0.01 + p.t.open * 0.03)) {
    // years of trying and nothing to show for it
    p.moodMod -= 0.1;
    p.faith = Math.max(0, p.faith - 0.06);
    sim.milestone(p, 'goal_dropped', { s: g });
    setGoal(sim, p);
  }
}

/** Once a year: was it a good year, and how am I doing next to the people I know? */
export function yearEnd(sim: Simulation, p: Person) {
  const change = p.money - p.moneyLast;
  const before = p.moneyLast;
  p.moneyLast = p.money;
  if (p.starving || p.daysUnemployed > 20 || change < -40) remember(sim, p, 'hard_year', -1, -0.7, 3);
  else if (change > 30 && change > before * 0.1) remember(sim, p, 'good_year', -1, 0.6, 2);
  // relative deprivation: people judge their lot against those around them, not against an average
  let sum = 0;
  let n = 0;
  for (const [oid, rl] of p.rels) {
    const o = sim.people[oid];
    if (rl.fam < 0.3 || !o.alive || sim.day - o.birthDay < 18 * DAYS_PER_YEAR) continue;
    sum += o.money;
    n++;
  }
  if (n >= 4 && p.money < (sum / n) * 0.4) remember(sim, p, 'left_behind', -1, -0.8, 4);
  if (sim.age(p) >= 18) emulate(sim, p, p.starving || p.daysUnemployed > 20 || change < -40);
}

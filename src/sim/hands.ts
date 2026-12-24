// Whose hands put up a house when there is no money for a builder, what day they do it on, and what else a household's money
// has to do. A family builds on the days it is free, stays home from work when what is in the pantry would see it through, and
// asks the people it knows to lend a hand. They come or they do not, eat at its table, and both sides remember.
// Written down here: that people ask those they know and like, what makes somebody say yes, that help is owed back, and that
// money is kept for bread and for children who are still to marry. Not written anywhere: who gets how much help, that newcomers
// get less, how many days a family spends on its house, or how fast a village goes from huts to frames.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { clamp } from './rng.ts';
import { holds, remember } from './psyche.ts';
import { spread } from './polity.ts';
import { KINDS, WORKS, fit } from './works.ts';
import { borrow, grip } from './tools.ts';
import { hayday } from './herds.ts';

const SHIFT = 48; // ticks of work in a day, as in works.ts
/** What a neighbour gives at a time is one real day (Traill 1836: 16 men, one day; a half or a full day, Wilson 2023), and a day here stands for six. */
const TURN = SHIFT / 6;
/** "Seldom could we work half the week": what winter leaves of the working days (Mourt's Relation 1622, for one January). */
const FROST = 0.45;
const MEALS = 1.7; // what one person eats in a day here (counted)
const MEAL = 0.6; // what one helper eats and drinks for a turn: twice an ordinary real day's 1.7 / 6 (a guess)
const LOW = 2; // days of food below which nobody stays home from work (a guess)
const YEAR = 48;
const MEND = 0.3; // how much wear so many days' work as the house took would take off it, as in works.ts

/** Of an age and in a state to work on a house. */
const able = (sim: Simulation, p: Person) => fit(sim, p) && sim.age(p) >= 14 && sim.age(p) <= 68;
/** The day is their own: nobody employs them, or it is the day their place is shut. */
export function free(sim: Simulation, p: Person): boolean {
  const job = p.jobId >= 0 ? sim.world.buildings[p.jobId] : null;
  return able(sim, p) && (!job || sim.day % 6 === (job.restDay >= 0 ? job.restDay : p.id % 6));
}

// ---------------------------------------------------------------- the evening before
/** Who will be on the site tomorrow: the family as far as it can, and whoever they can get to come. */
export function muster(sim: Simulation, b: Building, us: Person[]) {
  const w = b.work!;
  const pace = sim.season === 3 ? FROST : 1;
  const stay = WORKS.stay && w.is === 'new' && b.residents.length > 0 && provided(sim, b, us, pace);
  let left = w.left;
  for (const q of us) {
    if (left <= 0) break;
    const job = q.jobId >= 0 ? sim.world.buildings[q.jobId] : null;
    // A house costs the same days of work whenever they are given, so what stands against giving them now is only that somebody has
    // to earn the bread meanwhile. The barn or the forge they mean to live by goes before the house (Johnson on Concord: the
    // houses had to wait until the land gave bread).
    if (q.turn || !(free(sim, q) || (stay && q.homeId === b.id && able(sim, q) && job?.work?.is !== 'new'))) continue;
    q.turn = { b: b.id, n: Math.round(SHIFT * pace) };
    w.crew.push(q.id);
    left -= pace;
  }
  if (WORKS.help && left > 0) call(sim, b, us, left);
  w.go = w.crew.length > 0 || !!w.help;
}

/** Would what they have feed them until the roof is on, with all of them at it? In winter, in a tent, they do not wait to be sure of that. */
function provided(sim: Simulation, b: Building, us: Person[], pace: number): boolean {
  const W = sim.world.byType, n = b.residents.length;
  let coins = 0, hands = 0, stock = 0;
  for (const q of us) if (q.homeId === b.id) { coins += q.money; if (able(sim, q)) hands++; }
  // coins buy no more than there is: their share of what the town has in its shops and barns
  for (const x of [...W.market, ...W.farm]) stock += x.stockFood;
  const meals = b.food + Math.min(coins / (W.market[0]?.priceFood ?? sim.usualBread), (stock * n) / Math.max(1, sim.living.length));
  return hands > 0 && meals / (n * MEALS) >= LOW + (sim.season === 3 ? 0 : b.work!.left / (hands * pace));
}

/**
 * They ask the people they know and get on with, those they like best first, as many as they can feed and have work for, on the
 * day the others have free. That somebody able seldom refuses is Traill's (a debt of honour, she calls it); that people
 * who do not give back are left out, and that known and reliable people are called first, is Wilson's (Ontario, 19th century).
 * The numbers are guesses that go through three points: 0.8 for a friend, 0.4 for somebody barely known, 0.15 for one who
 * dislikes them. A turn owed either way counts 0.2, so that two or three turns given make a newcomer as good as anybody.
 */
function call(sim: Simulation, b: Building, us: Person[], left: number) {
  const w = b.work!;
  const askers = us.filter((q) => sim.age(q) >= 16 && fit(sim, q));
  const table = b.residents.length ? b : askers.length ? sim.home(askers[0]) : null;
  if (!table) return;
  let seats = Math.floor((table.food - table.residents.length * MEALS) / MEAL); // tomorrow's bread for the household comes first
  const asked = new Set<number>();
  for (const a of askers) for (const [id, r] of [...a.rels].filter(([, l]) => l.fam >= 0.1 && l.aff >= 0).sort((x, y) => y[1].aff - x[1].aff || x[0] - y[0])) {
    if (left <= 0 || seats <= 0) return;
    const h = sim.people[id];
    // those without a job are asked for the day when most others come too, so nobody is asked more than once a week
    if (asked.has(id) || h.turn || h.homeId === table.id || us.includes(h) || !free(sim, h) || (h.jobId < 0 && sim.day % 6 !== 5)) continue;
    asked.add(id);
    let owes = 0;
    for (const q of askers) owes += h.rels.get(q.id)?.owe ?? 0;
    const close = sim.isKin(h, a) || holds(h, 'trust', a.id) ? 1 : 0; // among kin, and where there is trust, nobody counts the first turn
    const yes = holds(h, 'grudge', a.id) ? 0 : clamp(0.4 + 0.5 * (h.rels.get(a.id)?.aff ?? 0) + 0.2 * (owes + close), 0, 0.95);
    if (sim.rng.chance(yes)) {
      h.turn = { b: b.id, n: TURN, for: a.id };
      (w.help ??= []).push(id);
      seats--;
      left -= TURN / SHIFT;
      continue;
    }
    // Nobody can be made to come. But it is noticed, and whoever had help from them and stays away is talked about.
    r.aff = Math.max(-1, r.aff - (owes >= 0.9 ? 0.13 : 0.03));
    sim.log(h, 'stayed_away', { o: a.id });
    if (owes >= 0.9) spread(sim, 'shirker', h, -0.3, askers);
  }
}

// ---------------------------------------------------------------- on the site
/** Ten minutes' work on a house by somebody nobody pays for it, with what tools they can lay hands on. False when there is no more to do. */
export function stint(sim: Simulation, p: Person, b: Building): boolean {
  const t = p.turn;
  if (!t) return false;
  if (t.hay) return hayday(sim, p, b);
  const w = b.work;
  const over = t.b !== b.id || b.ruin || b.gone || (w ? !w.own || w.left <= 0 : t.for !== undefined || !((b.wear ?? 0) > 0));
  if (over && t.for === undefined) t.n = 0;
  if (over || t.n <= 0) return done(sim, p);
  const d = grip(borrow(sim, p, 1 / SHIFT)) / SHIFT;
  if (w) w.left = Math.max(0, w.left - d);
  else b.wear = Math.max(0, b.wear! - (MEND * d) / (KINDS[b.made ?? 1].days * WORKS.days));
  p.fun = Math.max(0, p.fun - 0.05 / SHIFT);
  return --t.n > 0 || done(sim, p);
}
/** A neighbour goes in to eat. One of the family has done their day, which nobody forgets until tomorrow (see decide in mind.ts). */
function done(sim: Simulation, p: Person): false {
  if (p.turn!.for !== undefined) endTurn(sim, p);
  return false;
}

/** The turn is done, or the day is over. A neighbour is given a meal, and it goes down on both sides what was given. */
export function endTurn(sim: Simulation, p: Person) {
  const t = p.turn!;
  p.turn = undefined; // not deleted: that would make every look at this person slow from then on
  const part = (TURN - t.n) / TURN;
  if (t.for === undefined || part <= 0) return;
  const a = sim.people[t.for];
  if (!a.alive || a.away) return;
  const r = sim.rel(a, p.id), back = sim.rel(p, a.id), table = sim.home(a);
  r.owe = (r.owe ?? 0) + part;
  back.owe = (back.owe ?? 0) - part;
  r.last = back.last = sim.day;
  if (table && table.food >= MEAL) {
    table.food -= MEAL;
    p.hunger = Math.min(1, p.hunger + 0.55 * MEAL);
    r.aff += 0.09 * Math.max(0, 1 - r.aff); // as much as a long talk does (a guess)
    remember(sim, a, 'hands', p.id, 0.6, 2);
    sim.log(p, 'lent', { o: a.id, b: t.b });
  } else {
    // served poor food, a family found that nobody came back (Wilson 2023, one story)
    back.aff = Math.max(-1, back.aff - 0.1);
    sim.log(p, 'lent_dry', { o: a.id, b: t.b });
  }
}

/** People who set out together are to each other what they were at home. Without this every household on the wagons was a stranger to the next. */
export function together(old: Simulation, group: Person[]) {
  if (!WORKS.help) return;
  for (const p of group) for (const q of group) {
    const was = p !== q && p.origin && q.origin ? old.people[p.origin.id].rels.get(q.origin.id) : undefined;
    if (was && !((p.rels.get(q.id)?.fam ?? 0) >= was.fam)) p.rels.set(q.id, { ...was });
  }
}

// ---------------------------------------------------------------- what the money is for
/**
 * What somebody can put into a better house. First comes a year's bread for themselves and their share of the children at home: people lived
 * from one harvest to the next. What is over is wanted for the children as well. A husbandman's daughter took £10 to £15 with
 * her when she married and a labourer's £1 to £5 (Bailey 2003, for 1660 to 1800; seen in a summary), when a labourer earned
 * some £10 to £15 a year. So each child still to be settled has a claim as good as the house has. That the claims are equal is a
 * guess. `more` counts a child who is being settled now.
 */
export function spare(sim: Simulation, p: Person, more = 0): number {
  const mate = p.married && p.partnerId >= 0 ? sim.people[p.partnerId] : null;
  let heads = 1, claims = 1 + more;
  for (const id of p.children) {
    const c = sim.people[id];
    if (!c.alive) continue;
    if (sim.age(c) < 16) heads += mate?.children.includes(id) ? 0.5 : 1;
    if (!c.everMarried && sim.age(c) < 30) claims++;
  }
  return Math.max(0, p.money - heads * MEALS * YEAR * sim.usualBread) / claims;
}

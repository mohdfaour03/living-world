// The towns choose by what people have learned. lore.ts is the head; this file is everything between a town and the heads in it:
// the deeds there are, the facts that say whether one can be begun now, the note of how somebody stood when they began, the
// reckoning of what came of it when they are done, and who sees it and is told of it.
// Two switches. watch: every head records what its owner did under the old rules and what came of it, and nothing else changes.
// choose: whoever has watched for LORE.from years chooses by their head, and decide() in mind.ts is no longer asked about them.
// Written down here, by hand: the list of deeds and the places each may be done at, eight needs and their weights, how long a stay
// is and how much is bought (today's, through begin() of mind.ts), and every line marked RULE. A table of deeds is still a table.
// Not written anywhere: what anybody does next, at which place, in which part of the day, or what they think it brings.
import type { Simulation } from './sim.ts';
import { DAYS_PER_YEAR, TICKS_PER_DAY, type Building, type Person } from './types.ts';
import * as lore from './lore.ts';
import { clamp, hash2 } from './rng.ts';
import { CARE, portion, purse } from './care.ts';
import { borrow } from './economy.ts';
import { siteOf } from './works.ts';
import { errand, setOut, type Errand } from './woods.ts';
import { BREAD, milling, shoulder, type Grist } from './mills.ts';
import { bagOf, begin, carryOn, decide, leanOn, nearest, owl, pickFriend, rising, runDown, wouldBuy } from './mind.ts';

/**
 * The switches of the head in the towns, all off as the world is played. gates: the old order for the hungry who cannot pay stays a
 * condition of borrowing, leaning on a friend, begging and taking. share: the part of the people who choose, picked by their key for
 * life, so that choosers and followers of the old rules can live in one town. from: years of watching before somebody chooses, a
 * GUESS. vary and tell stretch how often something new is tried and how often a way is told. catch stretches the chance of being
 * caught stealing (finish() in mind.ts), for a trial.
 */
export const LORE = { watch: false, choose: false, gates: true, share: 1, from: 3, vary: 1, tell: 1, catch: 1 };

/** For scripts: called whenever a way ends, with the town, the person, the way's number and what came of it. The outcome is one object that is used again, so copy what is to be kept. Does nothing unless a script sets it. */
export const TRACE: { ended?: (sim: Simulation, p: Person, way: number, out: lore.Outcome) => void } = {};

/**
 * Counted since the program began, for tests and scripts. old: times decide() was asked while a switch was on. slip: of those, for
 * somebody who chooses by the head and is five or older, which must stay 0. head: choices made by the head. idle: of those, the
 * times nothing they knew could be begun. kept, sent, gaol: times a promised turn, school or gaol took the choice away.
 */
export const TALLY = { old: 0, slip: 0, head: 0, idle: 0, kept: 0, sent: 0, gaol: 0 };

// ------------------------------------------------------------------ the numbers the head is handed
/** One deed for each kind of act there is. */
export const DEED = { eat: 0, eatOut: 1, sleep: 2, home: 3, company: 4, leisure: 5, play: 6, court: 7, work: 8, seek: 9, school: 10, clinic: 11, buy: 12, wood: 13, grind: 14, raise: 15, festival: 16, protest: 17, borrow: 18, lean: 19, beg: 20, take: 21 } as const;
/** Kinds of stuff, 0 to 15. 0 is nothing. A place at work is a thing held: what pays later (see `days`). */
export const STUFF = { none: 0, bread: 1, flour: 2, wood: 3, coin: 4, place: 5 } as const;
/** Roles, from 16: never one building or one person, because people move between towns and take their heads along. */
export const ROLE = { home: 16, job: 17, market: 18, tavern: 19, park: 20, square: 21, friend: 22, hall: 23, school: 24, clinic: 25, site: 26, mill: 27, elders: 28, buyer: 29, lender: 30, partner: 31 } as const;
/** The eight needs, in the order of the levels and weights. */
export const NEED = { hunger: 0, rest: 1, company: 2, fun: 3, health: 4, comfort: 5, care: 6, standing: 7 } as const;
export const NEEDS = 8;

export const DEED_NAME = ['eat', 'eat out', 'sleep', 'stay home', 'be with others', 'take their ease', 'play', 'court', 'work', 'look for work', 'go to school', 'go to the clinic', 'buy', 'fetch wood', 'grind', 'work on a house', 'go to the festival', 'protest', 'borrow', 'lean on a friend', 'beg', 'take'];
/** Names of kinds of stuff and of roles, by their number. */
export const KIND_NAME = ['nothing', 'bread', 'flour', 'firewood', 'coin', 'a place at work', '', '', '', '', '', '', '', '', '', '', 'home', 'their work', 'the market', 'the tavern', 'the park', 'the square', "a friend's house", 'the town hall', 'the school', 'the clinic', 'the house they said they would work on', 'the mill', "their parents' hearth", 'a hearth that pays', 'the lenders', 'their partner'];
export const NEED_NAME = ['hunger', 'rest', 'company', 'fun', 'health', 'comfort', 'those in their care', 'standing'];
/** Six parts of four hours. */
export const PART_NAME = ['in the small hours', 'at daybreak', 'in the morning', 'after midday', 'in the evening', 'late at night'];

/**
 * What each need weighs. The first six are the weights mood already gives them (updatePerson in mind.ts). GUESS: those in one's
 * care at half of what hunger and health weigh together, and standing as little as comfort, the lightest of the six.
 */
export const WEIGHTS = [0.2, 0.21, 0.2, 0.15, 0.12, 0.06, 0.16, 0.06];
/** At a person's own night rest weighs so many times more: the 1.1 against 0.26 that decide() had for it. */
const NIGHT = 1.1 / 0.26;
/** Whoever is in the building when a way is finished sees it with this chance: what workmates have now (arts.ts). */
const SEEN = 0.05;
/** The chance a day of trying something new, before the head multiplies it by how far the best known way falls short. From the brief: a GUESS. */
const NEW = 0.02;

/** RULE, four numbers: whether it is this person's own night. decide()'s two hours, moved by their body clock. */
const ownNight = (p: Person, age: number, hour: number) => { const late = clamp(owl(p, age), -2, 2.3); return hour >= 21.4 + late || hour < 5.5 + Math.max(0, late * 0.6); };

/** Health with the illness counted in: what it will still take off them by the rule of body() in sim.ts, so that being treated shows at once. */
const wellness = (sim: Simulation, q: Person, age: number) =>
  (q.sick ? Math.max(0, q.health - q.sick.sev * 0.035 * (age > 60 ? 1.6 : age < 5 ? 1.3 : 1) * Math.max(0, q.sick.days)) : q.health);
/**
 * How those in one's care are: their own children under sixteen who are in town, by hunger and health alike. 1 with nobody to care
 * for. GUESS: the mean of them all. It is felt, so it counts in how badly off somebody is. But a child eats by its own doing, so
 * nothing a carer does is credited with it here: what came of a way never names this need (see close()).
 */
function careOf(sim: Simulation, p: Person): number {
  let n = 0, s = 0;
  for (const id of p.children) {
    const c = sim.people[id];
    if (!c || !c.alive || c.away) continue;
    const age = sim.age(c);
    if (age < 16) { n++; s += (c.hunger + wellness(sim, c, age)) / 2; }
  }
  return n ? s / n : 1;
}
/** The eight levels of a person now, 0 to 1 and 1 fully met. Fills `to` and hands it back. */
export function levelsOf(sim: Simulation, p: Person, to: number[] = []): number[] {
  to[0] = p.hunger; to[1] = p.energy; to[2] = p.social; to[3] = p.fun;
  to[4] = wellness(sim, p, sim.age(p)); to[5] = p.comfort; to[6] = careOf(sim, p); to[7] = (p.rep + 1) / 2;
  return to;
}
/** The eight weights of a person now: rest weighs more at their own night. Fills `to` and hands it back. */
export function weightsOf(sim: Simulation, p: Person, to: number[] = []): number[] {
  for (let j = 0; j < NEEDS; j++) to[j] = WEIGHTS[j];
  if (ownNight(p, sim.age(p), sim.hour)) to[1] *= NIGHT;
  return to;
}
const weighed = (rest: number, to: number[]) => { for (let j = 0; j < NEEDS; j++) to[j] = WEIGHTS[j]; to[1] = rest; return to; };

// ------------------------------------------------------------------ what a town keeps beside its heads
/** How somebody stood when they began a way, and what has to be left out of what came of it. */
interface Note {
  deed: number; what: number; wth: number; part: number;
  tick: number; // when they began
  seen: number; // the last tick they were looked at; a gap means they were on the road, and the note is void
  lv: number[]; // the eight levels then
  add: number[]; // to be added back to each need: what the body ran down by itself, and what the morning's rules moved
  rest: number; // what rest weighed then
  pack: number; // the bread in their bag then
  bread: number; logs: number; flour: number; // what their own hands have put into a house, or taken out of it, since
  coins: number; // the coins their own hands have taken in or paid out since, and their pay
  job: boolean; // whether they had a place at work then
  eve: number[] | null; // health, comfort, care and standing on the last tick of the day
}
/** What days with a place at work have brought somebody, and days without, and how long their places have lasted. */
interface Days { day: number; job: boolean; sum: number; with: number; nWith: number; without: number; nWithout: number; got: number; kept: number; nKept: number }
interface Town {
  dice: lore.Dice; // the head's own dice here, so that watching draws nothing from the town's
  tick: number; // the last tick anybody here was looked at
  notes: (Note | undefined)[]; // by person
  since: (number | undefined)[]; // the day somebody's head was begun here; none for whoever brought theirs along
  days: (Days | undefined)[];
}
const TOWNS = new WeakMap<Simulation, Town>(); // kept outside the Simulation class, and saved with the town (persist.ts)
let LAST: Simulation | null = null, HERE: Town; // the town whose people are being gone through
function town(sim: Simulation): Town {
  if (sim === LAST) return HERE;
  let S = TOWNS.get(sim);
  if (!S) TOWNS.set(sim, (S = { dice: lore.dice(`${sim.seedText}/lore`), tick: -1, notes: [], since: [], days: [] }));
  LAST = sim;
  return (HERE = S);
}

const pairs = <T>(a: (T | undefined)[]): [number, T][] => { const out: [number, T][] = []; a.forEach((x, i) => { if (x !== undefined) out.push([i, x]); }); return out; };
/** What a saved world holds of a town's heads beside the heads themselves: the dice and the open notes. Nothing while no switch was ever on here. */
export function kept(sim: Simulation): object | undefined {
  const S = TOWNS.get(sim);
  return S && { dice: S.dice.state, tick: S.tick, notes: pairs(S.notes), since: pairs(S.since), days: pairs(S.days) };
}
/** And back from a saved world. */
export function restore(sim: Simulation, d?: { dice: number; tick: number; notes: [number, Note][]; since: [number, number][]; days: [number, Days][] }): void {
  if (!d) return;
  const S = town(sim);
  S.dice.state = d.dice; S.tick = d.tick; S.notes = []; S.since = []; S.days = [];
  for (const [i, n] of d.notes) S.notes[i] = n;
  for (const [i, n] of d.since) S.since[i] = n;
  for (const [i, n] of d.days) S.days[i] = n;
}

// ------------------------------------------------------------------ who chooses
/**
 * Whether this person chooses by their head now: five or older, in a world that is LORE.from years old, with a head that has
 * watched as long, and of the share that does. A head brought along from another town counts as having watched: somebody who
 * moves in the middle of their own three years chooses a little early.
 */
function chooses(S: Town, sim: Simulation, p: Person, age: number): boolean {
  const from = LORE.from * DAYS_PER_YEAR;
  return LORE.choose && age >= 5 && !!p.head && sim.day >= from && sim.day - (S.since[p.id] ?? -1e9) >= from && hash2(p.key, 9001) < LORE.share;
}
/** For scripts and the panel: does this person choose by the head now? */
export const chooser = (sim: Simulation, p: Person) => chooses(town(sim), sim, p, sim.age(p));
/** decide(), counted. Every call made while a switch is on comes through here. */
function old(S: Town, sim: Simulation, p: Person, age: number): void {
  TALLY.old++;
  if (age >= 5 && chooses(S, sim, p, age)) TALLY.slip++;
  decide(sim, p);
}

// ------------------------------------------------------------------ ten minutes of a life, with the note kept
let ME: Person | null = null; // whose ten minutes these are
let NEXT: Note | null = null; // the note of what ME is about to begin, while it is being begun
let HOME: Building | null = null, HEARTH: Building | null = null, F0 = 0, G0 = 0, L0 = 0, M0 = 0; // their pantry, the stack they carry wood to and their purse, as they were before they did anything
const NOW: number[] = [], THEIRS: number[] = [], W_THEN: number[] = [], W_NOW: number[] = [];
const OUT: lore.Outcome = { came: 1, ticks: 0, kinds: [], amounts: [] };

/**
 * What their own hands did to pantry, stack and purse since it was last looked at goes to the way they are at. Only that: what
 * others at home ate meanwhile is not theirs, and neither are the coins somebody begged off them or the rent that was taken, or a
 * way would seem to have cost what it never asked for.
 */
function pour(n: Note | null | undefined): void {
  const f = HOME ? HOME.food : 0, g = HOME ? HOME.flour ?? 0 : 0, l = HEARTH ? HEARTH.logs ?? 0 : 0, m = ME ? ME.money : 0;
  if (n) { n.bread += f - F0; n.flour += (g - G0) * BREAD; n.logs += l - L0; n.coins += m - M0; }
  F0 = f; G0 = g; L0 = l; M0 = m;
}

/** updatePerson of mind.ts while a switch is on: the same two steps, runDown and carryOn, and the note of what each of them moved. */
export function lived(sim: Simulation, p: Person): void {
  const S = town(sim), tick = sim.tick, tod = tick % TICKS_PER_DAY;
  if (S.tick !== tick) { S.tick = tick; if (tod === 0) forget(S, sim); }
  let n = S.notes[p.id];
  if (n && n.seen < tick - 1) n = S.notes[p.id] = undefined; // they were away meanwhile: what they had begun is void
  if (tod === 0) {
    if (n && n.eve) morning(sim, p, n);
    if (p.head) daily(S, sim, p, p.head);
  }
  // pay arrives at closing time, before anybody is looked at (payroll in sim.ts), while the work is still going on: it is the work's
  if (n) for (let i = p.journal.length - 1; i >= 0 && p.journal[i].t === tick; i--) if (p.journal[i].c === 'paid' || p.journal[i].c === 'underpaid') n.coins += p.journal[i].n ?? 0;
  const h0 = p.hunger, e0 = p.energy, c0 = p.social, f0 = p.fun;
  runDown(sim, p);
  if (n) { n.add[0] += h0 - p.hunger; n.add[1] += e0 - p.energy; n.add[2] += c0 - p.social; n.add[3] += f0 - p.fun; }
  ME = p; HOME = sim.home(p); HEARTH = p.act.kind === 'wood' ? sim.world.buildings[p.act.dest] : HOME;
  F0 = HOME ? HOME.food : 0; G0 = HOME ? HOME.flour ?? 0 : 0; L0 = HEARTH ? HEARTH.logs ?? 0 : 0; M0 = p.money;
  carryOn(sim, p);
  n = S.notes[p.id];
  if (n) {
    pour(n);
    n.seen = tick;
    if (tod === TICKS_PER_DAY - 1) { const lv = levelsOf(sim, p, NOW); n.eve = [lv[4], lv[5], lv[6], lv[7]]; }
  }
  ME = null;
}

/**
 * The first tick of a day: what the morning's rules moved since the last tick of the day before is no part of what a way brought.
 * For the needs that is what a night does to health, comfort and standing. Coins need no such care: profit shares, rent, tax,
 * welfare and interest are not moved by the person's own hands, so they are never counted (see pour()).
 */
function morning(sim: Simulation, p: Person, n: Note): void {
  const lv = levelsOf(sim, p, NOW), eve = n.eve!;
  for (let j = 4; j < NEEDS; j++) n.add[j] += eve[j - 4] - lv[j];
  n.eve = null;
}

/** Once a day for the town: the dead keep no head and no note. A way is gone when the last head that held it is. */
function forget(S: Town, sim: Simulation): void {
  for (const q of sim.people) if (!q.alive && (q.head || S.notes[q.id] || S.days[q.id])) { q.head = undefined; S.notes[q.id] = S.days[q.id] = S.since[q.id] = undefined; }
}

const PARTS = [0, 1, 2, 3, 4, 5];
/** What somebody may change in a way they know: the place, among those the deed can be done at, or the part of the day. */
const HOW: lore.Vary = {
  rate: 0, levels: NOW, weights: W_NOW,
  options: (w, slot) => (w < 0 ? null : slot === lore.SLOT.part ? PARTS : slot === lore.SLOT.with && DEEDS[lore.way(w).deed].at.length > 1 ? DEEDS[lore.way(w).deed].at : null),
};

/**
 * Once a day for each person. A place at work pays later, so no one act shows what it is worth: it is counted as a thing held, worth
 * what a day with it has brought more than a day without, times the days such a place has usually lasted them (their places that
 * ended, or else the one they have so far). Those without one hear it from those with one (hear() in lore.ts). And with a small
 * chance they change the place or the part of the day of a way they know.
 */
function daily(S: Town, sim: Simulation, p: Person, h: lore.Head): void {
  const day = sim.day, has = p.jobId >= 0;
  const D = (S.days[p.id] ??= { day: -9, job: has, sum: 0, with: 0, nWith: 0, without: 0, nWithout: 0, got: -1, kept: 0, nKept: 0 });
  if (D.day === day - 1) { if (D.job) { D.with += D.sum; D.nWith++; } else { D.without += D.sum; D.nWithout++; } }
  if (has && D.got < 0) D.got = day;
  else if (!has && D.got >= 0) { D.kept += day - D.got; D.nKept++; D.got = -1; }
  D.day = day; D.job = has; D.sum = 0;
  if (D.nWith && D.nWithout) lore.setWorth(h, STUFF.place, (D.with / D.nWith - D.without / D.nWithout) * (D.nKept ? D.kept / D.nKept : Math.max(1, day - D.got)));
  if (LORE.vary > 0 && chooses(S, sim, p, sim.age(p))) {
    HOW.rate = NEW * LORE.vary;
    levelsOf(sim, p, NOW); weightsOf(sim, p, W_NOW);
    lore.vary(h, S.dice, day, HOW);
  }
}

// ------------------------------------------------------------------ beginning and ending a way
/** How they stand now, before anything is begun. The way is written in when it is known. */
function note(sim: Simulation, p: Person, age: number, hour: number): Note {
  const lv = levelsOf(sim, p);
  return { deed: -1, what: 0, wth: 0, part: (hour / 4) | 0, tick: sim.tick, seen: sim.tick, lv, add: [0, 0, 0, 0, 0, 0, 0, 0], rest: WEIGHTS[1] * (ownNight(p, age, hour) ? NIGHT : 1), pack: p.pack, bread: 0, logs: 0, flour: 0, coins: 0, job: p.jobId >= 0, eve: null };
}
function file(S: Town, p: Person, n: Note, deed: number, where: number): void {
  n.deed = deed; n.what = DEEDS[deed].what; n.wth = where;
  S.notes[p.id] = n;
}

/** The head learns what came of a way, whoever is in the building may see it, and a script is told. `n` is the note of its beginning. */
function learnt(S: Town, sim: Simulation, p: Person, h: lore.Head, n: Note): void {
  const w = lore.intern(n.deed, n.what, n.wth, n.part), wt = weighed(n.rest, W_THEN), day = sim.day;
  lore.learn(h, day, w, OUT, n.lv, wt);
  const D = S.days[p.id];
  if (D) D.sum += lore.pays(h, OUT, n.lv, wt);
  if (p.inside >= 0) for (const id of sim.world.buildings[p.inside].occupants) {
    const q = sim.people[id];
    if (q !== p && q.head && S.dice.chance(SEEN)) lore.see(q.head, day, w, OUT, levelsOf(sim, q, THEIRS), weightsOf(sim, q, W_NOW), p.key);
  }
  TRACE.ended?.(sim, p, w, OUT);
}

/**
 * What came of the way this person was at, now that it is over: every need by how its level moved, with what the body ran down by
 * itself and what the morning's rules moved added back; and coin, bread, firewood and flour by what their own hands took in or
 * gave out, with their pay, which arrives at closing time while the work is still going on. It came to something when it brought
 * what the deed is done for.
 */
function close(S: Town, sim: Simulation, p: Person): void {
  const n = S.notes[p.id], h = p.head;
  if (!n) return;
  S.notes[p.id] = undefined;
  if (ME === p) pour(n);
  if (!h || n.deed < 0) return;
  const lv = levelsOf(sim, p, NOW), K = OUT.kinds, A = OUT.amounts, rose: number[] = [];
  K.length = A.length = 0;
  const put = (kind: number, d: number) => { if (d > 1e-9 || d < -1e-9) { K.push(kind); A.push(d); } };
  for (let j = 0; j < NEEDS; j++) if (j !== NEED.care) put(lore.need(j), (rose[j] = lv[j] - n.lv[j] + n.add[j])); // how the children fare is their own doing
  const coin = n.coins, bread = n.bread + p.pack - n.pack, place = n.deed === DEED.seek && !n.job && p.jobId >= 0 ? 1 : 0;
  put(STUFF.coin, coin); put(STUFF.bread, bread); put(STUFF.flour, n.flour); put(STUFF.place, place);
  if (n.deed !== DEED.wood || n.wth === ROLE.home) put(STUFF.wood, n.logs); // wood carried to another hearth is not theirs
  const d = n.deed;
  OUT.came = (d === DEED.eat || d === DEED.eatOut ? rose[0] > 1e-9 : d === DEED.buy ? bread > 1e-9 || rose[5] > 1e-9 : d === DEED.take ? bread > 1e-9 : d === DEED.wood ? n.logs > 1e-9
    : d === DEED.grind ? n.flour > 1e-9 : d === DEED.work || d === DEED.borrow || d === DEED.lean || d === DEED.beg ? coin > 1e-9 : d === DEED.seek ? place > 0 : d === DEED.clinic ? rose[4] > 1e-9 : true) ? 1 : 0;
  OUT.ticks = sim.tick - n.tick;
  learnt(S, sim, p, h, n);
}

/** Borrowing and leaning on a friend are done on the spot: a doing of its own that takes no time, with the coins it brought. */
function onTheSpot(S: Town, sim: Simulation, p: Person, h: lore.Head, n: Note, deed: number, where: number, coin: number): void {
  const was = S.notes[p.id];
  n.deed = deed; n.what = DEEDS[deed].what; n.wth = where;
  OUT.kinds.length = OUT.amounts.length = 0;
  if (coin > 1e-9) { OUT.kinds.push(STUFF.coin); OUT.amounts.push(coin); }
  OUT.came = coin > 1e-9 ? 1 : 0; OUT.ticks = 0;
  learnt(S, sim, p, h, n);
  S.notes[p.id] = was;
}

/**
 * A bite without leaving off work, and a bite of what was just bought (lunch and snack in mind.ts), are eating all the same. Where
 * it came out of the pantry or the bag it is a doing of its own on the spot, and no part of what the work or the errand brought:
 * or the bread that went into the lunch would be taken for something that went into earning the pay. A bite sent for from the
 * market stays with the work, as coins that went.
 */
export function bite(sim: Simulation, p: Person, lunch: (sim: Simulation, p: Person) => void): void {
  const S = town(sim), n = S.notes[p.id] ?? (ME === p ? NEXT : null), h = p.head;
  if (!n || !h || ME !== p) return lunch(sim, p);
  pour(n);
  const m = note(sim, p, sim.age(p), sim.hour), fun = p.fun;
  lunch(sim, p);
  pour(m);
  const bread = m.bread + p.pack - m.pack, ate = p.hunger - m.lv[0];
  n.coins += m.coins;
  if (!(bread < -1e-9)) { n.bread += m.bread; n.flour += m.flour; return; } // nothing eaten, or bought: it stays with the work
  m.deed = DEED.eat; m.what = STUFF.bread; m.wth = p.act.kind === 'raise' ? ROLE.site : p.act.kind === 'shop' ? ROLE.market : ROLE.job;
  const K = OUT.kinds, A = OUT.amounts;
  K.length = A.length = 0;
  K.push(lore.need(NEED.hunger), STUFF.bread); A.push(ate, bread);
  if (m.flour < -1e-9) { K.push(STUFF.flour); A.push(m.flour); }
  if (p.fun - fun < -1e-9) { K.push(lore.need(NEED.fun)); A.push(p.fun - fun); }
  OUT.came = ate > 1e-9 ? 1 : 0; OUT.ticks = 0;
  learnt(S, sim, p, h, m);
  n.add[NEED.hunger] -= ate; n.add[NEED.fun] -= p.fun - fun; n.pack += p.pack - m.pack;
}

/**
 * A child under five is fed inside decide() (feed in care.ts), before it is put to bed or left to play. That is eating, a doing of
 * its own on the spot, and no part of the sleep that follows: or small children would learn that sleeping stills hunger. Milk
 * alone is no way of the child's, and is only left out of what follows.
 */
function fedSmall(S: Town, sim: Simulation, p: Person, h: lore.Head, n: Note): void {
  const ate = p.hunger - n.lv[0];
  if (!(ate > 1e-9) || ME !== p) return;
  const m: Note = { ...n, lv: n.lv.slice(), add: n.add.slice(), bread: 0, logs: 0, flour: 0, coins: 0 };
  pour(m);
  const bread = m.bread + p.pack - n.pack;
  n.lv[0] = p.hunger; n.pack = p.pack;
  if (!(bread < -1e-9)) return;
  m.deed = DEED.eat; m.what = STUFF.bread; m.wth = ROLE.home;
  OUT.kinds.length = OUT.amounts.length = 0;
  OUT.kinds.push(lore.need(NEED.hunger), STUFF.bread); OUT.amounts.push(ate, bread);
  OUT.came = 1; OUT.ticks = 0;
  learnt(S, sim, p, h, m);
}

/** Somebody else's choice ended what this person was at: their partner asked them out. What they were at is over, and this is what they do now. */
function calledAway(S: Town, sim: Simulation, o: Person, where: number): void {
  close(S, sim, o);
  if (o.head) file(S, o, note(sim, o, sim.age(o), sim.hour), DEED.court, where);
}
/** What a building is to somebody, when a place is the third slot of a way. */
const roleOf = (p: Person, b: Building) => (b.type === 'tavern' ? ROLE.tavern : b.type === 'park' ? ROLE.park : b.type === 'plaza' ? ROLE.square : b.id === p.homeId ? ROLE.home : b.type === 'house' ? ROLE.friend : ROLE.home);
/** Which way it is that decide() has just begun for this person, read off the act. False for what is no deed: gaol, the road. */
function read(S: Town, sim: Simulation, p: Person, n: Note): boolean {
  const a = p.act, b = sim.world.buildings[a.dest];
  switch (a.kind) {
    case 'eat': file(S, p, n, b.type === 'tavern' ? DEED.eatOut : DEED.eat, b.type === 'tavern' ? ROLE.tavern : ROLE.home); break;
    case 'sleep': file(S, p, n, DEED.sleep, ROLE.home); break;
    case 'home': file(S, p, n, DEED.home, ROLE.home); break;
    case 'social': file(S, p, n, DEED.company, roleOf(p, b)); break;
    case 'visit': file(S, p, n, DEED.company, ROLE.friend); break;
    case 'leisure': file(S, p, n, DEED.leisure, roleOf(p, b)); break;
    case 'play': file(S, p, n, DEED.play, roleOf(p, b)); break;
    case 'date': file(S, p, n, DEED.court, roleOf(p, b)); break;
    case 'work': file(S, p, n, DEED.work, ROLE.job); break;
    case 'seekjob': file(S, p, n, DEED.seek, ROLE.hall); break;
    case 'school': file(S, p, n, DEED.school, ROLE.school); break;
    case 'clinic': file(S, p, n, DEED.clinic, ROLE.clinic); break;
    case 'shop': file(S, p, n, DEED.buy, ROLE.market); break;
    case 'wood': file(S, p, n, DEED.wood, a.dest === p.homeId ? ROLE.home : a.due ? ROLE.buyer : ROLE.elders); break;
    case 'grind': file(S, p, n, DEED.grind, a.dest === p.homeId ? ROLE.home : ROLE.mill); break;
    case 'raise': file(S, p, n, DEED.raise, ROLE.site); break;
    case 'festival': file(S, p, n, DEED.festival, ROLE.square); break;
    case 'protest': file(S, p, n, DEED.protest, ROLE.square); break;
    case 'beg': file(S, p, n, DEED.beg, ROLE.square); break;
    case 'steal': file(S, p, n, DEED.take, ROLE.market); break;
    default: return false;
  }
  return true;
}

/**
 * The two places in updatePerson where decide() was called: what somebody was at is over, and something has to be begun.
 * Whoever chooses by the head is never handed to decide(). Everybody else is, and their head notes what decide() began.
 */
export function onward(sim: Simulation, p: Person): void {
  const S = town(sim), tick = sim.tick, age = sim.age(p);
  if (p.jailUntil > tick) { // RULE: whoever is to sit in gaol goes there. What they were at is not over until they are out, so gaol is part of what came of it
    if (!chooses(S, sim, p, age)) return old(S, sim, p, age);
    TALLY.gaol++;
    look(S, sim, p, age);
    return begin(sim, p, 'jailed', C.hall ?? C.base, p.jailUntil - tick);
  }
  if (!p.head) { p.head = lore.born(p.key, NEEDS, DAYS_PER_YEAR); S.since[p.id] = sim.day; }
  const h = p.head;
  close(S, sim, p);
  if (chooses(S, sim, p, age)) return pick(S, sim, p, h, age);
  const n = note(sim, p, age, sim.hour), last = p.journal[p.journal.length - 1];
  NEXT = n;
  old(S, sim, p, age);
  NEXT = null;
  if (age < 5) fedSmall(S, sim, p, h, n);
  // inside decide() the hungry who cannot pay borrow, or are helped out by a friend, before anything is begun
  for (let i = p.journal.length - 1; i >= 0 && p.journal[i] !== last && p.journal[i].t === tick; i--) {
    const e = p.journal[i];
    if (e.c !== 'borrowed' && e.c !== 'helped_out') continue;
    onTheSpot(S, sim, p, h, n, e.c === 'borrowed' ? DEED.borrow : DEED.lean, e.c === 'borrowed' ? ROLE.lender : ROLE.friend, e.m ?? 0);
    n.coins -= e.m ?? 0; // their own hands took these coins, but for the borrowing and not for what follows
  }
  if (!read(S, sim, p, n)) return;
  if (p.act.kind === 'date') calledAway(S, sim, sim.people[p.act.with], n.wth);
}

// ------------------------------------------------------------------ the deeds
/** What is so for one person at this moment. Looked up once for a choice, the dearer things only when a deed asks for them. */
const C = {
  sim: null as unknown as Simulation, p: null as unknown as Person, dice: null as unknown as lore.Dice, age: 0, hour: 0, day: 0, night: false,
  home: null as Building | null, base: null as unknown as Building, plaza: null as unknown as Building, park: null as unknown as Building,
  hall: undefined as Building | undefined, market: null as Building | null, tavern: null as Building | null, job: null as Building | null,
  clinic: undefined as Building | null | undefined, wood: undefined as Errand | null | undefined, corn: undefined as Grist | null | undefined,
  friend: undefined as Person | null | undefined, fed: undefined as boolean | undefined, pinch: undefined as boolean | undefined,
  tried: 0, // 1: the lenders were asked at this choice, 2: friends were
};
function look(S: Town, sim: Simulation, p: Person, age: number): void {
  const W = sim.world, tick = sim.tick;
  C.sim = sim; C.p = p; C.dice = S.dice; C.age = age; C.hour = (tick % TICKS_PER_DAY) / 6; C.day = (tick / TICKS_PER_DAY) | 0; C.night = ownNight(p, age, C.hour);
  C.home = p.homeId >= 0 ? W.buildings[p.homeId] : null;
  C.plaza = W.byType.plaza[0]; C.base = C.home ?? W.byType.park[0] ?? C.plaza; C.hall = W.byType.townhall[0];
  C.market = nearest(sim, p, 'market', true); C.tavern = nearest(sim, p, 'tavern', true); C.park = nearest(sim, p, 'park') ?? C.plaza;
  C.job = p.jobId >= 0 ? W.buildings[p.jobId] : null;
  C.clinic = C.wood = C.corn = C.friend = C.fed = C.pinch = undefined; C.tried = 0;
}
/** For tests: the facts of this person now, so that one deed can be asked about and begun by itself. */
export function facts(sim: Simulation, p: Person): void { look(town(sim), sim, p, sim.age(p)); }
/** For tests: the dice of the heads of this town. */
export const diceOf = (sim: Simulation): lore.Dice => town(sim).dice;

/** FACT, from during() in mind.ts: below either of these whatever they are at ends at once, unless it is eating, buying, sleeping, begging or taking. */
const up = () => C.p.hunger >= 0.08 && C.p.energy >= 0.04;
/** FACT: there is something to eat at home, or in the bag of whoever has no home. */
const fed = () => (C.fed ??= C.home ? portion(C.sim, C.p, C.home) > 0 : bagOf(C.sim, C.p).pack >= 1);
/** FACT: the door is open now. The hours and the day of rest are the building's own (world.ts). */
const open = (b: Building | null | undefined): b is Building => !!b && C.hour >= b.open[0] && C.hour < b.open[1] && C.day % 6 !== b.restDay;
/** A place that is always open, by its role. */
const spot = (where: number): Building | undefined => (where === ROLE.home ? C.base : where === ROLE.park ? C.park : where === ROLE.square ? C.plaza : undefined);
const clinic = () => (C.clinic === undefined ? (C.clinic = nearest(C.sim, C.p, 'clinic')) : C.clinic);
/** FACT: a friend who is at home and awake. Which of them is thrown with the head's dice. */
const friend = () => (C.friend === undefined ? (C.friend = pickFriend(C.sim, C.p, C.dice)) : C.friend);
/** FACT: their partner is at leisure. The partner comes along as today, and is not asked. */
function mate(): Person | null {
  const o = C.p.partnerId >= 0 ? C.sim.people[C.p.partnerId] : null, k = o?.act.kind;
  return o && o.act.arrived && (k === 'home' || k === 'leisure' || k === 'social') ? o : null;
}
/** Whether, for whom and how they might go for wood now: the facts of errand() in woods.ts, without its urge. RULE: who goes and for whom is still written there. */
const wood = () => (C.wood === undefined ? (C.wood = errand(C.sim, C.p, C.age, C.hour)) : C.wood);
const hearth = (e: Errand) => (e.h.id === C.p.homeId ? ROLE.home : e.due > 0 ? ROLE.buyer : ROLE.elders);
/** Whether, where and how much they might grind now: the facts of milling() in mills.ts, without its urge. RULE: who goes and for whom is still written there. */
const corn = () => (C.corn === undefined ? (C.corn = milling(C.sim, C.p, C.age, C.hour, C.home)) : C.corn);
/**
 * RULE while LORE.gates is on, eleven numbers: the old order's own test of who is hungry and cannot pay (lines 714 to 721 of
 * decide() in mind.ts). Nothing to eat at home, no meal to be had at the inn or the market for their coins, and hungry enough.
 */
function pinched(): boolean {
  if (C.pinch !== undefined) return C.pinch;
  const { sim, p, age, hour, home, market, tavern } = C;
  const coins = market && p.money < market.priceFood * 4 ? purse(sim, p, home) : p.money;
  const inn = !!tavern && hour >= 6 && age >= 12 && tavern.stockFood >= 1 && p.money >= tavern.priceFood;
  const shop = !!market && hour >= 7 && hour < 19 && age >= 12 && market.stockFood >= 1 && coins >= market.priceFood;
  return (C.pinch = p.hunger < 0.45 && !fed() && !inn && !shop && ((CARE.purse && age < 12) || coins < (market ? market.priceFood * 2 : 3) || (p.hunger < 0.15 && !C.night)));
}

/** A deed: what it is done for, the places it may be done at, whether it can be begun now, and how. `begin` is false when it is done on the spot. */
export interface Deed { what: number; at: readonly number[]; can: (where: number) => boolean; begin: (where: number) => boolean }
const go = (...a: Parameters<typeof begin> extends [Simulation, Person, ...infer R] ? R : never): true => (begin(C.sim, C.p, ...a), true);
/**
 * One deed for each kind of act there is today. `can` holds facts, and the few rules that are marked. `begin` calls today's begin()
 * with today's place and today's length of stay, so every length here is a RULE that stayed. Call facts() or look() first.
 */
export const DEEDS: Deed[] = [
  { // eat, at home or from the bag. A bite at work is the same deed at another place, and nobody can set out for that one (see bite())
    what: STUFF.bread, at: [ROLE.home],
    can: (at) => at === ROLE.home && fed(),
    begin: () => go('eat', C.home ?? C.sim.world.buildings[C.p.inside], 3),
  },
  { // eat out. FACT: the kitchen serves from six
    what: STUFF.bread, at: [ROLE.tavern],
    can: () => !!C.tavern && C.hour >= 6 && C.tavern.stockFood >= 1 && C.p.money >= C.tavern.priceFood,
    begin: () => go('eat', C.tavern!, 4),
  },
  { // sleep. FACT, from during() in mind.ts: by day a body that is rested wakes at once, and so does one that is starving at any hour
    what: STUFF.none, at: [ROLE.home],
    can: () => { const tod = C.sim.tick % TICKS_PER_DAY; return C.p.hunger >= 0.05 && !(C.p.energy >= 1 && tod >= rising(C.sim, C.p) && tod < 126); },
    begin: () => go('sleep', C.base, 48),
  },
  { // stay home
    what: STUFF.none, at: [ROLE.home],
    can: () => up(),
    begin: () => go('home', C.base, 6 + C.sim.rng.int(0, 10)),
  },
  { // be with others. RULE: under fourteen it is play. RULE: the inn serves nobody under sixteen. FACT: a drink costs coins, three as decide() has it
    what: STUFF.none, at: [ROLE.tavern, ROLE.friend, ROLE.park, ROLE.square, ROLE.home],
    can: (at) => up() && C.age >= 14 && (at === ROLE.tavern ? open(C.tavern) && C.p.money >= 3 && C.age >= 16 : at === ROLE.friend ? !!friend() : !!spot(at)),
    begin: (at) => {
      const f = at === ROLE.friend ? friend()! : null;
      return f ? go('visit', C.sim.world.buildings[f.homeId], 6 + C.sim.rng.int(0, 8), f.id) : go('social', at === ROLE.tavern ? C.tavern! : spot(at)!, 8 + C.sim.rng.int(0, 10));
    },
  },
  { // leisure
    what: STUFF.none, at: [ROLE.home, ROLE.park, ROLE.square],
    can: (at) => up() && !!spot(at),
    begin: (at) => go('leisure', spot(at)!, 6 + C.sim.rng.int(0, 8)),
  },
  { // play. RULE: from fourteen it is being with others
    what: STUFF.none, at: [ROLE.home, ROLE.park, ROLE.square],
    can: (at) => up() && C.age < 14 && !!spot(at),
    begin: (at) => go('play', spot(at)!, 8 + C.sim.rng.int(0, 8)),
  },
  { // court. Both go, as today
    what: ROLE.partner, at: [ROLE.tavern, ROLE.park, ROLE.square],
    can: (at) => { const o = up() ? mate() : null; return !!o && (at === ROLE.tavern ? open(C.tavern) && C.p.money >= 3 && o.money >= 3 : !!spot(at)); },
    begin: (at) => {
      const { sim, p } = C, o = mate()!, dest = at === ROLE.tavern ? C.tavern! : spot(at)!, dur = 10 + sim.rng.int(0, 6);
      begin(sim, o, 'date', dest, dur, p.id);
      calledAway(town(sim), sim, o, at);
      return go('date', dest, dur, o.id);
    },
  },
  { // work. FACT: the place works today, and its door is open or will be when they get there (RULE: they may set out an hour and a quarter early). RULE: a turn they said they would do on their own house comes first
    what: STUFF.coin, at: [ROLE.job],
    can: () => { const { p, job, hour } = C; return !!job && up() && C.day % 6 !== (job.restDay >= 0 ? job.restDay : p.id % 6) && hour >= job.open[0] - 1.25 && hour < job.open[1] && !(p.turn && p.turn.for === undefined && p.turn.n > 0 && hour < 18.5); },
    begin: () => go('work', siteOf(C.sim, C.p, C.job!), 1),
  },
  { // look for work. RULE: nobody under sixteen is taken on
    what: STUFF.place, at: [ROLE.hall],
    can: () => !C.job && up() && C.age >= 16 && open(C.hall),
    begin: () => go('seekjob', C.hall!, 5),
  },
  { // school. RULE: children are sent, see pick(); nobody chooses it
    what: STUFF.none, at: [ROLE.school],
    can: () => false,
    begin: () => go('school', nearest(C.sim, C.p, 'school')!, 1),
  },
  { // clinic. FACT: there is something to treat, and it has not been treated yet
    what: STUFF.none, at: [ROLE.clinic],
    can: () => !!C.p.sick && !C.p.sick.treated && up() && open(clinic()),
    begin: () => go('clinic', clinic()!, 6),
  },
  { // buy. FACT: the shelf and the purse are such that something would be bought. RULE: how much is still shopAt's in mind.ts
    what: STUFF.bread, at: [ROLE.market],
    can: () => open(C.market) && wouldBuy(C.sim, C.p, C.market),
    begin: () => go('shop', C.market!, 3),
  },
  { // fetch wood
    what: STUFF.wood, at: [ROLE.home, ROLE.elders, ROLE.buyer],
    can: (at) => { const e = wood(); return !!e && hearth(e) === at; },
    begin: () => (setOut(C.sim, C.p, wood()!), true),
  },
  { // grind, at the quern or at the mill
    what: STUFF.flour, at: [ROLE.home, ROLE.mill],
    can: (at) => { const g = corn(); return !!g && (g.at.id === C.p.homeId ? ROLE.home : ROLE.mill) === at; },
    begin: () => { const g = corn()!; shoulder(C.sim, C.p, g); return go('grind', g.at, 1); },
  },
  { // work on a house. RULE: a promised turn is kept, see pick(); nobody chooses it
    what: STUFF.none, at: [ROLE.site],
    can: () => false,
    begin: () => go('raise', C.sim.world.buildings[C.p.turn!.b], 1),
  },
  { // festival. FACT: it is today, from three to ten
    what: STUFF.none, at: [ROLE.square],
    can: () => up() && C.sim.festivalDay === C.day && C.hour >= 15 && C.hour < 22,
    begin: () => go('festival', C.plaza, 18 + C.sim.rng.int(0, 12)),
  },
  { // protest. FACT: one is called for today, from nine to five, and they have said they would go (unrest in polity.ts)
    what: STUFF.none, at: [ROLE.square],
    can: () => up() && C.p.protestDay === C.day && !!C.sim.protest && C.hour >= 9 && C.hour < 17 && C.p.act.kind !== 'protest',
    begin: () => go('protest', C.plaza, 18 + C.sim.rng.int(0, 14)),
  },
  { // borrow, on the spot. RULE: the lenders have nobody under eighteen. RULE: 25 coins at a time. Whether they lend is theirs to say (economy.ts)
    what: STUFF.coin, at: [ROLE.lender],
    can: () => C.age >= 18 && !(C.tried & 1) && (!LORE.gates || (pinched() && C.p.money < 3)),
    begin: () => (borrow(C.sim, C.p, 25), false),
  },
  { // lean on a friend, on the spot. RULE: the price of three loaves. Who gives is still leanOn's in mind.ts
    what: STUFF.coin, at: [ROLE.friend],
    can: () => !(C.tried & 2) && (!LORE.gates || (pinched() && !DEEDS[DEED.borrow].can(ROLE.lender))),
    begin: () => (leanOn(C.sim, C.p, C.market ? C.market.priceFood * 3 : 5), false),
  },
  { // beg
    what: STUFF.coin, at: [ROLE.square],
    can: () => !!C.plaza && (!LORE.gates || pinched()),
    begin: () => go('beg', C.plaza, 10),
  },
  { // take. RULE: nobody under fourteen
    what: STUFF.bread, at: [ROLE.market],
    can: () => C.age >= 14 && !!C.market && C.market.stockFood >= 1 && (!LORE.gates || (pinched() && C.p.money < C.market.priceFood)),
    begin: () => go('steal', C.market!, 2),
  },
];
const able = (w: number) => { const y = lore.way(w); return DEEDS[y.deed].can(y.with); };

/** What somebody who chooses by their head does next. decide() is not asked. */
function pick(S: Town, sim: Simulation, p: Person, h: lore.Head, age: number): void {
  TALLY.head++;
  look(S, sim, p, age);
  let n = note(sim, p, age, C.hour);
  // RULE: a promised turn on a house is kept, while there is light and the body holds out
  if (p.turn && p.turn.n > 0 && C.hour >= 6.5 && C.hour < 18.5 && up()) {
    TALLY.kept++;
    DEEDS[DEED.raise].begin(ROLE.site);
    return file(S, p, n, DEED.raise, ROLE.site);
  }
  // RULE: children of school age are sent to school, on its days and in decide()'s hours
  if (age < 16 && C.day % 6 !== 5 && C.hour >= 7.25 && C.hour < 13 && up() && nearest(sim, p, 'school')) {
    TALLY.sent++;
    DEEDS[DEED.school].begin(ROLE.school);
    return file(S, p, n, DEED.school, ROLE.school);
  }
  for (let turn = 0; turn < 4; turn++) {
    const w = lore.choose(h, S.dice, C.day, n.part, n.lv, weighed(n.rest, W_THEN), able);
    if (w < 0) break;
    let { deed, with: at }: { deed: number; with: number } = lore.way(w);
    // RULE while LORE.gates is on: whoever would beg or take asks the lenders first, and then their friends
    if (LORE.gates && (deed === DEED.beg || deed === DEED.take)) {
      if (DEEDS[DEED.borrow].can(ROLE.lender)) { deed = DEED.borrow; at = ROLE.lender; }
      else if (!(C.tried & 2)) { deed = DEED.lean; at = ROLE.friend; }
    }
    NEXT = n;
    const purse = p.money, began = DEEDS[deed].begin(at);
    NEXT = null;
    if (began) return file(S, p, n, deed, at);
    // done on the spot: that was a doing of its own, and they choose again as they stand now
    C.tried |= deed === DEED.borrow ? 1 : 2;
    onTheSpot(S, sim, p, h, n, deed, at, p.money - purse);
    pour(null);
    C.pinch = undefined;
    n = note(sim, p, age, C.hour);
  }
  // RULE: when nothing they know can be begun now they stay where they live, as decide() has it when nothing scores
  TALLY.idle++;
  begin(sim, p, 'home', C.base, 6 + sim.rng.int(0, 10));
  file(S, p, n, DEED.home, ROLE.home);
}

// ------------------------------------------------------------------ telling
/** Two people are talking (interact in social.ts): each tells the other one way, the likelier to a child in their care. */
export function passOn(sim: Simulation, a: Person, b: Person): void {
  if (!a.head || !b.head || !(LORE.tell > 0)) return;
  const S = town(sim), day = sim.day;
  const t = lore.tell(a.head, S.dice, LORE.tell, sim.age(b) < 16 && b.parents.includes(a.id));
  if (t >= 0) lore.hear(b.head, day, a.head, t);
  const u = lore.tell(b.head, S.dice, LORE.tell, sim.age(a) < 16 && a.parents.includes(b.id));
  if (u >= 0) lore.hear(a.head, day, b.head, u);
}

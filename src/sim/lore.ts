// The head: one list in every person's head of things they know how to do (ways) and of what they believe comes of each.
// They learn it by doing, by seeing and by being told, and a way is gone from the world when the last head that held it dies.
// The towns, the bands of the invention experiment and later the camps run this one file. It imports nothing but the dice, knows
// nothing of the simulation and holds no hour, no age and no threshold of hunger or money: whatever it must know of the world the
// caller hands over as plain numbers.
//
// PUBLISHED ON THE FIRST MORNING (24 December 2026). The names, the argument shapes and the layout are what the towns, the band
// script and the panel and measuring script write against. A change to any of them goes under "Changes since publishing" in NAMES.md.
// What is there already: the table of ways (intern, way), dice, need, drive, born, a head's toJSON, read, at, atKind, holds and list.
// Every other body is still EMPTY: it does nothing and returns the neutral value its comment names. Search for EMPTY.
//
// The numbers a caller hands over
//   deed, kind of stuff, role   whole numbers from 0 that the caller gives out itself. The head compares them and never looks inside.
//                               A role is my home, my job, those in my care, anybody, the nearest place of a kind. In this round a
//                               slot never holds the id of one building or one person, because people move between towns.
//   need                        number j from 0, in the order of the caller's levels and weights. Where a kind is expected a need
//                               is written need(j), which is below 0.
//   way                         one number for five things, from intern().
//   who                         a person's key for life, a whole number from 0 to 2,147,483,647.
//   day, year                   the caller's count of days, and the days in its year. Days never run backwards for one head.
//   ticks                       the caller's smallest step of time; may be a fraction.
//   worth                       whatever is weighed is in one unit, that of drive(): a weight times a lack squared.
// Every function takes the head first, then the dice if it throws any, then the day if it needs one, then the rest.
import { RNG, hashSeed } from './rng.ts';

/** The dice of one town or one band: the seeded generator of rng.ts. Every function here that throws dice is handed them. */
export type Dice = RNG;

/** Levels or weights of the needs, one number a need, in the caller's own order. A level runs from 0 to 1, and 1 is fully met. */
export type Levels = ArrayLike<number>;

/**
 * Every number in the rules of the head that somebody set by hand. Each is a GUESS, and each is to be halved and doubled before a
 * result is believed. A script may change them before a run (HEAD.tries = 2); nothing here may be changed after a run to pass an
 * expectation. The two marked "strength" are the ones the brief asks for by name.
 */
export const HEAD = {
  /** GUESS. A choice looks at this many of the ways believed best that can be begun now. */
  look: 12,
  /** GUESS. And at this many more, drawn at random from the rest that can be begun now. */
  stray: 2,
  /** GUESS. The power of (1 - level) in drive(). With 2, the second half of a want weighs three times as much as the first. */
  power: 2,
  /** GUESS. The least by which one doing moves a belief. Otherwise it moves by 1 / (evidence + 1). */
  least: 0.05,
  /** GUESS. Years in which evidence loses half its weight. */
  half: 2,
  /** GUESS. A result further than this many roots of the spread from the belief marks the way as odd. */
  odd: 2,
  /** GUESS. What being told a way counts for, as a share of doing it once. */
  told: 0.3,
  /** GUESS. What seeing a way done counts for, as a share of doing it once. */
  seen: 0.5,
  /** GUESS. A way that is odd is this many times likelier to be the one that is told. */
  tellOdd: 3,
  /** GUESS. A telling is this many times likelier when the hearer is a child in the teller's care. */
  tellChild: 3,
  /** GUESS. A new way starts at this share of what its parent is believed to bring. */
  start: 0.5,
  /** GUESS. "Almost no evidence": the evidence a new way starts with. The brief gives no figure; 0.1 is this file's. */
  fresh: 0.1,
  /** GUESS. A made thing is kept when it serves a need better than what the person uses by at least this share. */
  better: 0.03,
  /** GUESS, taken from the old band so that the old search and the new keep things by one rule. A property counts as beyond
   *  anything they have seen when it passes the furthest seen by more than this share. */
  beyond: 0.05,
  /** GUESS, strength, 1 as published: how often people try something new. Multiplies the caller's rate in vary(). */
  tries: 1,
  /** GUESS, strength, 1 as published: how much a telling counts. Multiplies HEAD.told in hear() and raise(). */
  heed: 1,
};

/**
 * GUESS, and set by hand: a belief holds what came of a way in at most this many kinds. It is not in HEAD because the layout hangs
 * on it: outKind and outAmt hold OUT places for each way. Never change it while a head exists.
 */
export const OUT = 4;

/** In `from`: nobody. They found the way themselves, by doing it or by changing one they knew. */
export const NOBODY = -1;

/** The four slots of a way that vary() can change, as the numbers its `options` are asked with. Settings are not a slot. */
export const SLOT = { deed: 0, what: 1, with: 2, part: 3 } as const;

/**
 * A way: five things. The same five things are the same way, with the same number, for everybody in this process.
 * `with` is a reserved word: it reads well after a dot (way(w).with) and has to be renamed when taken apart ({ with: where }).
 */
export interface Way {
  /** Its number, as given by intern(). */
  readonly id: number;
  /** The deed. */
  readonly deed: number;
  /** What it is done to or asked for: a kind of stuff or a role. */
  readonly what: number;
  /** With what, or where, or with whom: a kind of stuff or a role. */
  readonly with: number;
  /** The part of the day it is begun in. The towns have six parts of four hours, 0 to 5. A caller without a clock gives 0 everywhere. */
  readonly part: number;
  /** A short list of settings, empty when the way has none. */
  readonly set: readonly number[];
}

/**
 * What came of one doing of a way. The caller fills it in. One object can be used again and again (set the length of both lists to
 * 0 and push): the head copies what it needs and keeps no hold of the object.
 */
export interface Outcome {
  /** 1 when it came to anything, 0 when the try failed: nothing was made, the shelf was empty after all, nobody gave. */
  came: number;
  /** Ticks it took, whether or not it came to anything. */
  ticks: number;
  /** The kinds that changed, each kind once: need(j) for a need, the caller's number for a kind of stuff. As many as there are;
   *  a kind that did not change may be left out or stand there with 0. */
  kinds: number[];
  /** How much each changed, in step with `kinds`. For a need: the rise of its level, with the body's own running down added back.
   *  For stuff: the units gained, with a minus for what went in. Not looked at when `came` is 0. */
  amounts: number[];
}

/** One line of list(): a way the person knows and what they believe of it. It has the shape of an Outcome, so pays() takes it. */
export interface Row extends Outcome {
  /** The way's number in this process. */
  way: number;
  /** Its five things, as in Way. */
  deed: number;
  what: number;
  with: number;
  part: number;
  set: readonly number[];
  /** The share of tries they believe come to anything, 0 to 1. */
  came: number;
  /** The ticks they believe it takes. */
  ticks: number;
  /** What they believe comes of it when it comes to anything: at most OUT kinds, written as in an Outcome. */
  kinds: number[];
  /** How much of each, in step with `kinds`. */
  amounts: number[];
  /** The weight of evidence behind the belief: 1 for each doing of their own, less for seeing and hearing, fading with the years. */
  evidence: number;
  /** How sure they are, 0 to 1: evidence / (evidence + 1). For showing only; nothing is decided by it. */
  sure: number;
  /** How much results varied: the mean square of the difference between what a doing was worth and what they believed. */
  spread: number;
  /** The day they last did it themselves, -1 if never. */
  last: number;
  /** How often they have done it themselves. */
  times: number;
  /** Whom they had it from: that person's key for life, or NOBODY. */
  from: number;
  /** Whether it once surprised them. */
  odd: boolean;
  /** What they believe one doing is worth to them, as pays() reckons it, without any throw of the dice. 0 while pays() is EMPTY. */
  pays: number;
}

/** How vary() is to try something new. Only `rate` and `options` are needed. */
export interface Vary {
  /** The caller's chance of a try at this call (the towns' 0.02 a day). The head multiplies it by HEAD.tries and, when levels are
   *  given, by how far the best known way falls short. */
  rate: number;
  /**
   * What a slot of a way may be changed to. Asked with the parent's number and SLOT.deed, SLOT.what, SLOT.with or SLOT.part; answers
   * the numbers that slot may take, or null or an empty list when that slot is not to be changed. Asked with way -1 when the head
   * knows no way at all: then a first way is drawn, every slot from its options. Without options for the deed no way is drawn;
   * another slot without options is 0. way(-1) is nothing, so look at the number before taking the parent apart.
   */
  options: (way: number, slot: number) => ArrayLike<number> | null;
  /** The properties of a kind of stuff, always the same count and order (the `props` of born()), or null for a role. Given: a thing
   *  is the likelier to be tried the more it is like what that deed has done something to for this person. Left out: no likeness. */
  props?: ((kind: number) => ArrayLike<number> | null) | null;
  /** The person's needs now, as for choose(). Given: the worse off they are and the less their known ways mend, the oftener they
   *  try, and the parent is the likelier the more it bears on what they lack. Left out: tries without regard to need. */
  levels?: Levels | null;
  /** The weights of the needs, in step with `levels`. Given and left out together with them. */
  weights?: Levels | null;
  /** Given, a setting of the parent may be the one thing changed: it moves up or down by this share of itself. Left out, never. */
  step?: number;
}

/**
 * A head as a saved world holds it: plain lists of numbers side by side, what toJSON() gives and read() takes back. It holds the
 * five things of every way and not the way's number, because numbers are given anew in every run.
 */
export interface Saved {
  /** The layout. This is layout 1. */
  v: 1;
  who: number;
  year: number;
  day: number;
  time: number;
  /** The five things of each known way, in the head's own order. `set` is left out when no known way has settings. */
  deed: number[];
  what: number[];
  with: number[];
  part: number[];
  set?: number[][];
  /** One number a way, as in Head. */
  ev: number[];
  share: number[];
  ticks: number[];
  spread: number[];
  last: number[];
  times: number[];
  from: number[];
  odd: number[];
  /** OUT numbers a way. */
  outKind: number[];
  outAmt: number[];
  /** One number a kind of stuff. */
  kind: number[];
  worth: number[];
  given: number[];
  lack: number[];
  worst: number[];
  wantDay: number[];
  /** The kinds keep() took. */
  things: number[];
  /** One number a need. The count of needs is the length of `relief`. */
  relief: number[];
  best: number[];
  tool: number[];
  /** One number a property. The count of properties is the length of `top`. */
  top: number[];
}

const TABLE: Way[] = []; // every way anybody in this process has had a number for; it only grows
const INDEX = new Map<string, number>();
const NO_SET: readonly number[] = Object.freeze([]);
const ROOM = 16; // places a new head has room for before its lists are doubled: not a rule of the world
type List = Int32Array | Float32Array | Uint8Array;
const cut = (a: List, n: number): number[] => Array.from(a.subarray(0, n));
const put = (to: List, from: number[] | undefined): void => {
  if (from) to.set(from.length > to.length ? from.slice(0, to.length) : from);
};

/**
 * One person's head. Lists of numbers side by side: place i of every list of a group is about the same way, the same kind of stuff,
 * the same need or the same property. 65 bytes a way, 21 a kind of stuff. Callers read these lists freely; only this file writes
 * them. Make a head with born() or read(), never with new.
 */
export class Head {
  /** Whose head this is: their key for life. What others have from them is put down under this number. */
  who: number;
  /** Days in the caller's year. */
  year: number;
  /** The last day the head was brought up to. Evidence is aged from here. -1 until the first call that takes a day. */
  day: number;
  /** What a tick of their time usually brings, in the unit of drive(). 0 at birth. */
  time: number;

  /** How many ways they know. Only the first nWays places of the lists down to outAmt count; the rest is room. */
  nWays: number;
  /** The number of each way they know, in the order they came to know them. */
  way: Int32Array;
  /** The weight of evidence: 1 for each doing of their own, HEAD.seen for a seeing, HEAD.told for a telling, halved in HEAD.half years. */
  ev: Float32Array;
  /** The share of tries that came to anything, 0 to 1. */
  share: Float32Array;
  /** The ticks it takes. */
  ticks: Float32Array;
  /** How much results varied: the mean square of the difference between what a doing was worth and what they believed. */
  spread: Float32Array;
  /** The day they last did it themselves, -1 if never. */
  last: Int32Array;
  /** How often they have done it themselves. */
  times: Float32Array;
  /** Whom they had it from: a key for life, or NOBODY. */
  from: Int32Array;
  /** 1 if it once surprised them. */
  odd: Uint8Array;
  /** What came of it, OUT places a way: way i has places i * OUT to i * OUT + OUT - 1. A kind is need(j) or a kind of stuff. */
  outKind: Int32Array;
  /** How much of that kind, in step with outKind: the rise of a need's level, or units of stuff with a minus for what went in.
   *  A place whose amount is 0 is empty. */
  outAmt: Float32Array;

  /** How many kinds of stuff they have had to do with. Only the first nKinds places of the next six lists count. Roles never
   *  come in here: a kind gets a place when it is in an outcome, or through keep(), setWorth(), hear() or raise(). */
  nKinds: number;
  /** The kind of stuff. */
  kind: Int32Array;
  /** What one unit of it is worth to this person, in the unit of drive(). */
  worth: Float32Array;
  /** 1 when the caller gave that worth with setWorth(); learn() then leaves it alone. */
  given: Uint8Array;
  /** For stage 4: the share of days on which they wanted it and could not get it, 0 to 1. */
  lack: Float32Array;
  /** For stage 4: the worst they have known for want of it: how badly off they were then, as drive() counts it. 0 if never. */
  worst: Float32Array;
  /** The last day that was counted for `lack`, so that a day counts once. -1 if none. */
  wantDay: Int32Array;

  /** How many kinds of stuff keep() has taken. Only the first nThings places of `things` count. */
  nThings: number;
  /** The kinds keep() took, in the order taken: what this person has by them or in use. The bands draw their things from here. */
  things: Int32Array;

  /** How many needs the caller has. The next three lists have exactly this length. */
  nNeeds: number;
  /** The relief they are used to: what a rise of 1 in the level of this need has usually been worth to them, in the unit of drive(). */
  relief: Float32Array;
  /** What the thing they use for this need does for it, in the caller's own measure (the `serves` of keep()). 0 with nothing in use. */
  best: Float32Array;
  /** The kind of stuff they use for this need, -1 with nothing in use. */
  tool: Int32Array;

  /** How many properties the caller's kinds of stuff have. `top` has exactly this length. 0 in the towns in this round. */
  nProps: number;
  /** The furthest they have seen of each property, over the things keep() took. */
  top: Float32Array;

  constructor(who: number, needs: number, year: number, props: number, ways = ROOM, kinds = ROOM, things = ROOM) {
    const w = Math.max(ways, ROOM), k = Math.max(kinds, ROOM), t = Math.max(things, ROOM);
    this.who = who;
    this.year = year;
    this.day = -1;
    this.time = 0;
    this.nWays = 0;
    this.way = new Int32Array(w);
    this.ev = new Float32Array(w);
    this.share = new Float32Array(w);
    this.ticks = new Float32Array(w);
    this.spread = new Float32Array(w);
    this.last = new Int32Array(w).fill(-1);
    this.times = new Float32Array(w);
    this.from = new Int32Array(w).fill(NOBODY);
    this.odd = new Uint8Array(w);
    this.outKind = new Int32Array(w * OUT);
    this.outAmt = new Float32Array(w * OUT);
    this.nKinds = 0;
    this.kind = new Int32Array(k);
    this.worth = new Float32Array(k);
    this.given = new Uint8Array(k);
    this.lack = new Float32Array(k);
    this.worst = new Float32Array(k);
    this.wantDay = new Int32Array(k).fill(-1);
    this.nThings = 0;
    this.things = new Int32Array(t);
    this.nNeeds = needs;
    this.relief = new Float32Array(needs);
    this.best = new Float32Array(needs);
    this.tool = new Int32Array(needs).fill(-1);
    this.nProps = props;
    this.top = new Float32Array(props);
  }

  /**
   * What a saved world holds of this head. JSON.stringify calls it by itself, so a person with a head is saved without further code.
   * Lists are cut to what counts, and every way is written as its five things. read() takes the result back.
   */
  toJSON(): Saved {
    const n = this.nWays, k = this.nKinds, deed: number[] = [], what: number[] = [], wth: number[] = [], part: number[] = [], set: number[][] = [];
    let any = false;
    for (let i = 0; i < n; i++) {
      const w = TABLE[this.way[i]];
      deed.push(w.deed);
      what.push(w.what);
      wth.push(w.with);
      part.push(w.part);
      set.push(w.set.slice());
      if (w.set.length) any = true;
    }
    const s: Saved = {
      v: 1, who: this.who, year: this.year, day: this.day, time: this.time, deed, what, with: wth, part,
      ev: cut(this.ev, n), share: cut(this.share, n), ticks: cut(this.ticks, n), spread: cut(this.spread, n),
      last: cut(this.last, n), times: cut(this.times, n), from: cut(this.from, n), odd: cut(this.odd, n),
      outKind: cut(this.outKind, n * OUT), outAmt: cut(this.outAmt, n * OUT),
      kind: cut(this.kind, k), worth: cut(this.worth, k), given: cut(this.given, k),
      lack: cut(this.lack, k), worst: cut(this.worst, k), wantDay: cut(this.wantDay, k),
      things: cut(this.things, this.nThings),
      relief: cut(this.relief, this.nNeeds), best: cut(this.best, this.nNeeds), tool: cut(this.tool, this.nNeeds),
      top: cut(this.top, this.nProps),
    };
    if (any) s.set = set;
    return s;
  }
}

/**
 * Dice for one town or one band. A word or a number gives the same dice every time, and the same dice give the same choices.
 * Their whole state is one number: read `state` to save them, and set `state` to go on from a saved world.
 */
export function dice(seed: number | string): Dice {
  return new RNG(typeof seed === 'string' ? hashSeed(seed) : seed);
}

/**
 * Writes need number j as a kind, for the lists of what came of a way: need(0) is -1, need(1) is -2. The same call turns it back:
 * need(need(j)) is j. Kinds of stuff and roles are 0 or more, so a kind below 0 is always a need.
 */
export const need = (j: number): number => -1 - j;

/**
 * The number of the way made of these five things: deed, what it is done to or asked for, with what or where or with whom, the part
 * of the day it is begun in, and an optional short list of settings. The same five things give the same number to everybody in this
 * process, and a new number the first time they are met. Numbers are given in the order of first use, so they differ from run to
 * run: nothing may hang on their size, and a saved head holds the five things. The table only grows, about 100 bytes a way.
 */
export function intern(deed: number, what: number, wth: number, part: number, set?: readonly number[] | null): number {
  const key = set && set.length ? `${deed},${what},${wth},${part},${set.join(',')}` : `${deed},${what},${wth},${part}`;
  let id = INDEX.get(key);
  if (id === undefined) {
    id = TABLE.length;
    TABLE.push(Object.freeze({ id, deed, what, with: wth, part, set: set && set.length ? Object.freeze(set.slice()) : NO_SET }));
    INDEX.set(key, id);
  }
  return id;
}

/** The five things behind a way's number. One shared, frozen record for each way: nothing is made anew, and it must not be changed.
 *  Only numbers that intern() gave in this process are ways. */
export function way(id: number): Way {
  return TABLE[id];
}

/**
 * A new head that knows nothing. `who` is the person's key for life, `needs` the count of the caller's needs, `year` the days in the
 * caller's year, `props` the count of properties of the caller's kinds of stuff (0 where kinds have none, as in the towns in this
 * round). Returns the head. Its lists grow by themselves.
 */
export function born(who: number, needs: number, year: number, props = 0): Head {
  return new Head(who, needs, year, props);
}

/**
 * Takes a head back from a saved world: hand it what toJSON() gave, after JSON has made plain lists of it. Returns a head that
 * chooses as the one that was written out. Ways get the numbers of this process. A head that is already a head is handed back as it
 * is, so a caller may run every person through read() after loading. A list that is missing counts as empty or as zeros (who is
 * then NOBODY and year 1), so a test can write a head by hand with only the lists it cares about. Anything but layout 1 is an error.
 */
export function read(saved: Partial<Saved> | Head): Head {
  if (saved instanceof Head) return saved;
  const s = saved;
  if (s.v !== 1) throw new Error(`lore.read: not a saved head of layout 1 (v is ${String(s.v)})`);
  const n = s.deed?.length ?? 0, k = s.kind?.length ?? 0, t = s.things?.length ?? 0;
  const h = new Head(s.who ?? NOBODY, s.relief?.length ?? 0, s.year ?? 1, s.top?.length ?? 0, n, k, t);
  h.day = s.day ?? -1;
  h.time = s.time ?? 0;
  h.nWays = n;
  h.nKinds = k;
  h.nThings = t;
  for (let i = 0; i < n; i++) h.way[i] = intern(s.deed![i], s.what?.[i] ?? 0, s.with?.[i] ?? 0, s.part?.[i] ?? 0, s.set?.[i]);
  put(h.ev, s.ev);
  put(h.share, s.share);
  put(h.ticks, s.ticks);
  put(h.spread, s.spread);
  put(h.last, s.last);
  put(h.times, s.times);
  put(h.from, s.from);
  put(h.odd, s.odd);
  put(h.outKind, s.outKind);
  put(h.outAmt, s.outAmt);
  put(h.kind, s.kind);
  put(h.worth, s.worth);
  put(h.given, s.given);
  put(h.lack, s.lack);
  put(h.worst, s.worst);
  put(h.wantDay, s.wantDay);
  put(h.things, s.things);
  put(h.relief, s.relief);
  put(h.best, s.best);
  put(h.tool, s.tool);
  put(h.top, s.top);
  return h;
}

/**
 * How badly off somebody is, as one number: the sum over the needs of weight times (1 - level) to the power HEAD.power (squared).
 * A level above 1 counts as 1. 0 is somebody who lacks nothing. It asks for no head: the caller passes levels and weights.
 */
export function drive(levels: Levels, weights: Levels): number {
  let d = 0;
  for (let j = 0; j < levels.length; j++) {
    const lack = levels[j] < 1 ? 1 - levels[j] : 0;
    d += weights[j] * (HEAD.power === 2 ? lack * lack : lack ** HEAD.power);
  }
  return d;
}

/**
 * What to do next. Looks only at ways the person knows whose part of the day is `part`, and of those at no more than HEAD.look +
 * HEAD.stray (12 + 2): the 12 believed best that can be begun now, and 2 more drawn at random from the rest that can be begun now.
 * `can(way)` is the caller's test of facts (the place is there and its door open, the shelf not empty, the coin there). It is asked
 * from the believed best downwards until 12 are found, and then for ways drawn from the rest until 2 are found: about 14 times a
 * choice where most things can be begun, and never more than once for a way. Left out, everything can be begun.
 * For each of the 14 it reckons
 *     share × (fall + stuff) − ticks × time + doubt
 * share: the share of tries believed to come to anything. fall: how far drive(levels, weights) would fall if the believed rises of
 * the needs came about. stuff: the believed units of each kind of stuff times what a unit is worth to this person, with a minus for
 * what goes in. time: what a tick of their time usually brings. doubt: a throw of the dice around 0 times the root of spread /
 * (evidence + 1). "Believed best" is the same sum without the doubt, which is what pays() gives.
 * Returns the number of the way with the largest sum, or -1 when they know no way that can be begun now.
 * Changes nothing in the head except that it is first brought up to `day`: evidence loses half its weight in HEAD.half years.
 */
export function choose(h: Head, dice: Dice, day: number, part: number, levels: Levels, weights: Levels, can?: (way: number) => boolean): number {
  return -1; // EMPTY
}

/**
 * The person has done a way themselves, and this came of it. A way that is not in the head yet is put there, as had from NOBODY:
 * this is how watching one's own life fills the head.
 * Counts one doing: evidence + 1, times + 1, last = day. Moves the belief towards what happened by the larger of 1 / (evidence + 1)
 * and HEAD.least: always the share of tries that come to anything (towards out.came) and the ticks, and, when it came to something,
 * the amounts of the kinds. Of the kinds in `out` the belief holds at most OUT, those that have weighed most in what this way
 * brought so far; the rest is not reckoned with.
 * What the doing was worth, pays(h, out, levels, weights), is set against what was believed. The spread moves towards the square of
 * the difference, and a difference of more than HEAD.odd roots of the spread marks the way as odd, for good.
 * It also moves what the person holds in general: what a unit of each kind of stuff in `out` is worth to them (a kind new to them
 * gets a place; a worth given with setWorth() is left alone), what a tick of their time usually brings, and the relief they are
 * used to for each need in `out`.
 * Where the way's second slot is a kind of stuff they have had to do with, the day counts for wanting it: a try that came to
 * nothing is a day on which they wanted it and could not get it, one that came to something a day on which they got it. The share
 * of days of want for that kind moves, once a day, and how badly off they were is kept if it is the worst they have known for it.
 * `levels` and `weights` are those of the moment the way was begun. Null where the caller has no needs: worth is then reckoned with
 * the relief they are used to.
 * Returns true when the result surprised them, that is when this doing marked the way as odd. False while EMPTY.
 */
export function learn(h: Head, day: number, way: number, out: Outcome, levels: Levels | null, weights: Levels | null): boolean {
  return false; // EMPTY
}

/**
 * The person sees somebody else finish a way, and what came of it. The arguments of learn(), and at the end `who`: the key for life
 * of the one who did it. As learn(), with four differences. It counts HEAD.seen (0.5) of a doing. It is not a doing of their own:
 * times and last stay as they are and no day of want is counted. A way new to them is put down as had from `who`. And it moves only
 * the belief about this way, not what stuff, time and relief are worth to the watcher. `levels` and `weights` are the watcher's
 * own, now, or null.
 * Returns true when it surprised them (the way is marked odd). False while EMPTY.
 */
export function see(h: Head, day: number, way: number, out: Outcome, levels: Levels | null, weights: Levels | null, who: number): boolean {
  return false; // EMPTY
}

/**
 * The person is told a way by somebody who knows it: the hearer's side of tell(). Takes the teller's belief about `way` (share,
 * ticks, kinds and amounts, spread) at the weight HEAD.told × HEAD.heed, which is 0.3 of a doing. A way new to the hearer is put
 * into the head with that evidence, as had from teller.who and never done (times 0, last -1). A way they know already is pooled by
 * weight, their own evidence against the 0.3, and the evidence grows by the 0.3. 'Tried, no good' is told like anything else.
 * For a kind of stuff in the told outcome that the hearer has never had to do with, the hearer takes over what the teller holds a
 * unit of it to be worth: this is how those without a place at work hear what one is worth.
 * Returns true when what was told lay more than HEAD.odd roots of the spread from what the hearer believed (the way is marked odd).
 * Returns false otherwise, and also when the teller does not know the way, in which case nothing happens. False while EMPTY.
 */
export function hear(h: Head, day: number, teller: Head, way: number): boolean {
  return false; // EMPTY
}

/**
 * Which way the person tells somebody they are talking with. With the chance `chance`, and HEAD.tellChild (3) times that but no
 * more than 1 when `child` says the hearer is a child in the teller's care, it draws one way they know: the likelier the oftener
 * they have done it themselves (times), and HEAD.tellOdd (3) times likelier if it is odd. A way they have never done is not told.
 * Returns the way's number, or -1 when nothing is told. Changes nothing in the head: hand the number to the hearer's hear().
 */
export function tell(h: Head, dice: Dice, chance: number, child: boolean): number {
  return -1; // EMPTY
}

/**
 * Tries something new: a way the person knows with one slot or one setting changed.
 * Whether: with the chance how.rate × HEAD.tries, and, when how.levels are given, times how far the best way they know falls short.
 * That is 1 - (the largest fall in drive() that the believed outcome of any known way would bring) / drive(), between 0 and 1, and
 * 0 for somebody who lacks nothing.
 * From what: a known way drawn as the parent, each as likely as another, and, with levels, the likelier the more its believed
 * outcome bears on what they lack. A head that knows no way draws a first way, every slot from how.options(-1, slot).
 * What changes: one slot among those for which how.options(parent, slot) gives anything, or, with how.step, one setting. With
 * how.props, a thing is the likelier to be put into a slot the more its properties are like what that deed has done something to
 * for this person before, and a deed the likelier the more it has done something to things like the one at hand.
 * The new way is put into the head with HEAD.start (half) of what the parent is believed to bring, in the same time and as often,
 * with the evidence HEAD.fresh, as had from NOBODY. It is never a way they know already: 'tried, no good' stays in the head.
 * Returns the number of the new way, or -1 when no try is made this time or nothing new can be made. -1 while EMPTY.
 * The towns let choose() find out what it brings; a band does it at once and hands the result to learn().
 */
export function vary(h: Head, dice: Dice, day: number, how: Vary): number {
  return -1; // EMPTY
}

/**
 * Whether a made thing is kept, and for what. `kind` is the caller's number for the thing, `props` its properties (as many as the
 * `props` of born(), or null where things have none), `serves` what it does for each need in the caller's own measure (one number a
 * need, 0 for nothing).
 * It is kept when it serves some need better than what the person uses for it by at least HEAD.better (3%), or when one of its
 * properties passes the furthest they have seen by more than HEAD.beyond. With `always` it is kept whatever it does: for what lies
 * about at birth and for what others show them.
 * A thing that is kept goes into `things` (once) and gets a place among the kinds of stuff; for every need it serves 3% better,
 * `best` and `tool` are set to it; and `top` rises to its properties. A thing that is not kept changes nothing. There is no limit
 * on how many odd things a head keeps.
 * Returns -1 when it is not kept. Otherwise the needs it was taken into use for, one bit a need (bit j for need j), which is 0 for
 * a thing kept only because it is odd. -1 while EMPTY.
 */
export function keep(h: Head, kind: number, props: ArrayLike<number> | null, serves: ArrayLike<number>, always = false): number {
  return -1; // EMPTY
}

/**
 * A child takes on what the two who bring it up know. Each way that either carer knows is taken with the chance `chance` (0.8 in
 * the experiment), one throw a way; `only`, when given, says which ways are taught at all (for a band that teaches only what is in
 * use). A way that is taken comes as a telling: the carer's belief at the weight HEAD.told × HEAD.heed, pooled by weight when both
 * know it, as had from the carer, never done by the child. The child also takes the carers' mean for every kind of stuff they have
 * had to do with (what a unit is worth, the share of days of want, the worst known), for what a tick of time brings and for the
 * relief they are used to. It does not take what they hold or use: `things`, `best`, `tool` and `top` come only through keep().
 * `b` is null for a child with one carer. Returns how many ways the child took. 0 while EMPTY.
 */
export function raise(child: Head, dice: Dice, day: number, a: Head, b: Head | null, chance: number, only?: (way: number) => boolean): number {
  return 0; // EMPTY
}

/**
 * For stage 4. How many days' use of a kind of stuff this person wants to have by them. 1, which is today's, for somebody who has
 * never wanted it in vain; more, the larger the share of days on which they wanted it and could not get it and the worse the worst
 * they have known for want of it. Both are learned in learn() and handed on in raise(). The reckoning itself is written with the
 * body, and whatever number it needs goes into HEAD as a GUESS. Nobody calls this in the first round. Returns 1 while EMPTY.
 */
export function keepBy(h: Head, kind: number): number {
  return 1; // EMPTY
}

/**
 * The caller's own account of what one unit of a thing held is worth to this person, in the unit of drive(): for what pays later
 * and cannot be learned from what one act brings at once. In the first round that is a place at work, worth what a day with it has
 * brought more than a day without, times the days such a place has usually lasted them. Sets the worth of that kind, giving it a
 * place if it has none, and marks it as given, so that learn() leaves it alone. The last call stands. Returns nothing. Does nothing
 * while EMPTY.
 */
export function setWorth(h: Head, kind: number, worth: number): void {
  // EMPTY
}

/**
 * What an outcome is worth to this person, as one number in the unit of drive():
 *     came × (fall + stuff) − ticks × time
 * It is the sum of choose() without the doubt, so it measures what a doing brought (an Outcome from the caller) and what a way is
 * believed to bring (a Row of list()) with one yardstick. With levels and weights, fall is how far drive() would fall from those
 * levels. Without them, each rise of a need counts at the relief the person is used to, which does not depend on the moment.
 * Changes nothing. Returns 0 while EMPTY.
 */
export function pays(h: Head, out: Outcome, levels?: Levels | null, weights?: Levels | null): number {
  return 0; // EMPTY
}

/**
 * Everything the person knows how to do and what they believe of each, for the panel and for measuring: one new Row a way, in the
 * order they came to know them. `pays` of each row is reckoned at the levels and weights given, or, without them, at the relief
 * they are used to. Changes nothing in the head, and the rows are the caller's to sort and keep.
 */
export function list(h: Head, levels?: Levels | null, weights?: Levels | null): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < h.nWays; i++) {
    const w = TABLE[h.way[i]], kinds: number[] = [], amounts: number[] = [], ev = h.ev[i];
    for (let s = i * OUT; s < (i + 1) * OUT; s++) {
      if (h.outAmt[s] !== 0) {
        kinds.push(h.outKind[s]);
        amounts.push(h.outAmt[s]);
      }
    }
    const r: Row = {
      way: w.id, deed: w.deed, what: w.what, with: w.with, part: w.part, set: w.set,
      came: h.share[i], ticks: h.ticks[i], kinds, amounts,
      evidence: ev, sure: ev / (ev + 1), spread: h.spread[i], last: h.last[i], times: h.times[i], from: h.from[i], odd: h.odd[i] !== 0, pays: 0,
    };
    r.pays = pays(h, r, levels, weights);
    rows.push(r);
  }
  return rows;
}

/** Where a way stands in this head: its place in the lists `way` to `outAmt`, or -1 when they do not know it. */
export function at(h: Head, way: number): number {
  for (let i = 0; i < h.nWays; i++) if (h.way[i] === way) return i;
  return -1;
}

/** Where a kind of stuff stands in this head: its place in the lists `kind` to `wantDay`, or -1 when they never had to do with it. */
export function atKind(h: Head, kind: number): number {
  for (let i = 0; i < h.nKinds; i++) if (h.kind[i] === kind) return i;
  return -1;
}

/** Whether keep() has taken this kind of stuff: whether the person has it by them or in use. */
export function holds(h: Head, kind: number): boolean {
  for (let i = 0; i < h.nThings; i++) if (h.things[i] === kind) return true;
  return false;
}

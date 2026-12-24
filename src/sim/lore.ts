// The head: one list in every person's head of things they know how to do (ways) and of what they believe comes of each.
// They learn it by doing, by seeing and by being told, and a way is gone from the world when the last head that held it dies.
// The towns, the bands of the invention experiment and later the camps run this one file. It imports nothing but the dice, knows
// nothing of the simulation and holds no hour, no age and no threshold of hunger or money: whatever it must know of the world the
// caller hands over as plain numbers.
//
// PUBLISHED ON THE FIRST MORNING (24 December 2026). The names, the argument shapes and the layout are what the towns, the band
// script and the panel and measuring script write against. A change to any of them goes under "Changes since publishing" in NAMES.md.
// Every body is written now. Added since publishing, and nothing taken away: HEAD.hold, and in a head the number spent and the
// lists asked and vain, which are saved, and part, next, parts, firsts, lasts, outAt and outN, which are found again on reading.
//
// What this file still imposes by hand. The form of every rule: that wants add up as weight times lack squared, that a belief moves
// by 1 / (evidence + 1), that a choice weighs 12 + 2 ways and a try calls as many to mind, that the largest of belief plus doubt
// wins, that doubt is a normal throw, that likeness is a cosine, that stuff is worth what the ways that use it up bring. The 17
// numbers of HEAD and OUT, every one a guess. And four things callers must know. A kind of stuff has a worth only once the person
// has used some up in a way the head saw, or the caller gave one. Nothing that pays later is learned from what an act brings at
// once. No way is ever forgotten, only weighed less. 'Odd' marks nearly every way that is done often, because a result two
// spreads off comes about one time in twenty and the mark is for good. And the head has no measure of enough: a loaf is worth the
// same whether one is by or a thousand, so the caller has to say when no more can be got, as the old rules of the towns still do.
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
  /** GUESS. And at this many more, drawn at random from the rest that can be begun now. A try at something new calls as many
   *  known ways to mind as the two together. */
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
  /** GUESS, for stage 4 and used by keepBy() alone: what keeping one more unit of a thing by costs, as a share of what the unit is
   *  worth to them. 0.01 is what a pantry loses in a day (dailyHousing in economy.ts); for wood, flour and coin it is a guess. */
  hold: 0.01,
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
  /** What they believe one doing is worth to them, as pays() reckons it, without any throw of the dice. */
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
   * At one try it is asked for all four slots of each of 14 known ways and once more for the slot drawn. The head copies the
   * answer at once, so one list may be filled again and again.
   */
  options: (way: number, slot: number) => ArrayLike<number> | null;
  /** The properties of a kind of stuff, always the same count and order (the `props` of born()), none below 0, or null for a role.
   *  Given: a thing is the likelier to be tried the more it is like what that deed has done something to for this person. Left
   *  out: no likeness. It is asked once at each try for every kind that stands in a way they know or among the options, so hand
   *  back a list that is kept, not one made anew. */
  props?: ((kind: number) => ArrayLike<number> | null) | null;
  /** The person's needs now, as for choose(). Given: the worse off they are and the less their known ways mend, the oftener they
   *  try, and a way comes to mind the sooner the more it would bring them now. Left out: tries without regard to need, and every
   *  way they know is as likely to come to mind as another. */
  levels?: Levels | null;
  /** The weights of the needs, in step with `levels`. Given and left out together with them. */
  weights?: Levels | null;
  /** Given, a setting of the parent may be the one thing changed: it is multiplied or divided by 1 + step. Left out, never. */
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
  /** Added since publishing. A saved head always has it; left out of one written by hand it counts as 0. */
  spent?: number;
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
  /** Added since publishing, one number a kind of stuff. A saved head always has them; left out they count as zeros. */
  asked?: number[];
  vain?: number[];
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
type List = Int32Array | Float32Array | Uint8Array | Float64Array;
const cut = (a: List, n: number): number[] => Array.from(a.subarray(0, n));
const put = (to: List, from: number[] | undefined): void => {
  if (from) to.set(from.length > to.length ? from.slice(0, to.length) : from);
};
/** The same list with room for n numbers. */
function wider<T extends List>(a: T, n: number): T {
  const b = new (a.constructor as unknown as new (n: number) => T)(n);
  b.set(a);
  return b;
}
// The four slots of every way side by side, so that a loop over a whole head reads numbers and not records.
let W_DEED = new Int32Array(256), W_WHAT = new Int32Array(256), W_WITH = new Int32Array(256), W_PART = new Int32Array(256);

/**
 * One person's head. Lists of numbers side by side: place i of every list of a group is about the same way, the same kind of stuff,
 * the same need or the same property. 90 bytes a way, 26 a kind of stuff. Callers read these lists freely; only this file writes
 * them. Make a head with born() or read(), never with new.
 */
export class Head {
  /** Whose head this is: their key for life. What others have from them is put down under this number. */
  who: number;
  /** Days in the caller's year. */
  year: number;
  /** The last day the head was brought up to. Evidence is aged from here. -1 until the first call that takes a day. */
  day: number;
  /** What a tick of their time usually brings, in the unit of drive(): what their own doings brought, over the ticks they took.
   *  0 at birth. It may fall below 0; in every sum a tick then costs nothing. */
  time: number;
  /** The ticks of their own doings that `time` rests on. Every doing adds its ticks and takes HEAD.least off what was there. */
  spent: number;

  /** How many ways they know. Only the first nWays places of the lists down to outN count; the rest is room. */
  nWays: number;
  /** The number of each way they know, in the order they came to know them. */
  way: Int32Array;
  /** The part of the day each of them is begun in: what way(w).part gives, kept here so that a choice need not look it up. */
  part: Int32Array;
  /** The place of the next way they know that is begun in the same part of the day, -1 at the last. With `parts`, `firsts` and
   *  `lasts` (one entry for each part of the day they know a way for) it lets a choice pass over every other way. Not saved. */
  next: Int32Array;
  parts: number[];
  firsts: number[];
  lasts: number[];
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
  /** How many of the OUT places of each way are taken. They stand first, so a choice reads no empty place. Not saved. */
  outN: Uint8Array;
  /** In step with outKind: where that kind of stuff stands among this head's kinds (its place in `kind` to `vain`), -1 for a need
   *  or an empty place. It saves a search in every choice. It is not saved: read() finds it again. */
  outAt: Int32Array;

  /** How many kinds of stuff they have had to do with. Only the first nKinds places of the next eight lists count. Roles never
   *  come in here: a kind gets a place when it is in an outcome, or through keep(), setWorth(), hear() or raise(). */
  nKinds: number;
  /** The kind of stuff. */
  kind: Int32Array;
  /** What one unit of it is worth to this person, in the unit of drive(): what the ways they know that use it up bring for a
   *  unit. 0 as long as they know no such way. */
  worth: Float32Array;
  /** 1 when the caller gave that worth with setWorth(); learn() then leaves it alone. */
  given: Uint8Array;
  /** For stage 4: the share of days on which they wanted it and could not get it, 0 to 1. */
  lack: Float32Array;
  /** For stage 4: the worst they have known for want of it: how badly off they were then, as drive() counts it. 0 if never. */
  worst: Float32Array;
  /** The last day that was counted for `lack`, so that a day counts once. -1 if none. */
  wantDay: Int32Array;
  /** The days counted for `lack`, 1 a day, fading like other evidence (half in HEAD.half years). */
  asked: Float32Array;
  /** 1 while the day counted last stands as a day of want. If they get the stuff later that day, the day is counted as got. */
  vain: Uint8Array;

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
    this.spent = 0;
    this.nWays = 0;
    this.way = new Int32Array(w);
    this.part = new Int32Array(w);
    this.next = new Int32Array(w).fill(-1);
    this.parts = [];
    this.firsts = [];
    this.lasts = [];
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
    this.outAt = new Int32Array(w * OUT).fill(-1);
    this.outN = new Uint8Array(w);
    this.nKinds = 0;
    this.kind = new Int32Array(k);
    this.worth = new Float32Array(k);
    this.given = new Uint8Array(k);
    this.lack = new Float32Array(k);
    this.worst = new Float32Array(k);
    this.wantDay = new Int32Array(k).fill(-1);
    this.asked = new Float32Array(k);
    this.vain = new Uint8Array(k);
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
      v: 1, who: this.who, year: this.year, day: this.day, time: this.time, spent: this.spent, deed, what, with: wth, part,
      ev: cut(this.ev, n), share: cut(this.share, n), ticks: cut(this.ticks, n), spread: cut(this.spread, n),
      last: cut(this.last, n), times: cut(this.times, n), from: cut(this.from, n), odd: cut(this.odd, n),
      outKind: cut(this.outKind, n * OUT), outAmt: cut(this.outAmt, n * OUT),
      kind: cut(this.kind, k), worth: cut(this.worth, k), given: cut(this.given, k),
      lack: cut(this.lack, k), worst: cut(this.worst, k), wantDay: cut(this.wantDay, k), asked: cut(this.asked, k), vain: cut(this.vain, k),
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
 * run: nothing may hang on their size, and a saved head holds the five things. The table only grows, about 120 bytes a way.
 */
export function intern(deed: number, what: number, wth: number, part: number, set?: readonly number[] | null): number {
  const key = set && set.length ? `${deed},${what},${wth},${part},${set.join(',')}` : `${deed},${what},${wth},${part}`;
  let id = INDEX.get(key);
  if (id === undefined) {
    id = TABLE.length;
    TABLE.push(Object.freeze({ id, deed, what, with: wth, part, set: set && set.length ? Object.freeze(set.slice()) : NO_SET }));
    INDEX.set(key, id);
    if (id === W_DEED.length) {
      W_DEED = wider(W_DEED, id * 2);
      W_WHAT = wider(W_WHAT, id * 2);
      W_WITH = wider(W_WITH, id * 2);
      W_PART = wider(W_PART, id * 2);
    }
    W_DEED[id] = deed;
    W_WHAT[id] = what;
    W_WITH[id] = wth;
    W_PART[id] = part;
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
 * then NOBODY and year 1; `from`, `last`, `tool` and `wantDay` then say nobody and never), so a test can write a head by hand with
 * only the lists it cares about: a kind of stuff that stands in an outcome and not in `kind` gets a place, with no worth.
 * Anything but layout 1 is an error.
 */
export function read(saved: Partial<Saved> | Head): Head {
  if (saved instanceof Head) return saved;
  const s = saved;
  if (s.v !== 1) throw new Error(`lore.read: not a saved head of layout 1 (v is ${String(s.v)})`);
  const n = s.deed?.length ?? 0, k = s.kind?.length ?? 0, t = s.things?.length ?? 0;
  const h = new Head(s.who ?? NOBODY, s.relief?.length ?? 0, s.year ?? 1, s.top?.length ?? 0, n, k, t);
  h.day = s.day ?? -1;
  h.time = s.time ?? 0;
  h.spent = s.spent ?? 0;
  h.nWays = n;
  h.nKinds = k;
  h.nThings = t;
  for (let i = 0; i < n; i++) {
    h.way[i] = intern(s.deed![i], s.what?.[i] ?? 0, s.with?.[i] ?? 0, s.part?.[i] ?? 0, s.set?.[i]);
    link(h, i, W_PART[h.way[i]]);
  }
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
  put(h.asked, s.asked);
  put(h.vain, s.vain);
  put(h.things, s.things);
  put(h.relief, s.relief);
  put(h.best, s.best);
  put(h.tool, s.tool);
  put(h.top, s.top);
  for (let e = 0; e < n * OUT; e++) h.outAt[e] = h.outAmt[e] !== 0 && h.outKind[e] >= 0 ? place(h, h.outKind[e]) : -1;
  for (let i = 0; i < n; i++) pack(h, i);
  return h;
}

// ---- Inside the head. Nothing below this line down to drive() is for callers.

/** Room for one more way: every list of the first group twice as long. */
function roomForWay(h: Head): void {
  const n = h.way.length * 2;
  h.way = wider(h.way, n);
  h.part = wider(h.part, n);
  h.next = wider(h.next, n);
  h.ev = wider(h.ev, n);
  h.share = wider(h.share, n);
  h.ticks = wider(h.ticks, n);
  h.spread = wider(h.spread, n);
  h.last = wider(h.last, n);
  h.times = wider(h.times, n);
  h.from = wider(h.from, n);
  h.odd = wider(h.odd, n);
  h.outKind = wider(h.outKind, n * OUT);
  h.outAmt = wider(h.outAmt, n * OUT);
  h.outAt = wider(h.outAt, n * OUT);
  h.outN = wider(h.outN, n);
}

/** Puts the way at place i at the end of the chain of the ways begun in its part of the day. */
function link(h: Head, i: number, part: number): void {
  h.part[i] = part;
  h.next[i] = -1;
  const q = h.parts.indexOf(part);
  if (q < 0) {
    h.parts.push(part);
    h.firsts.push(i);
    h.lasts.push(i);
  } else {
    h.next[h.lasts[q]] = i;
    h.lasts[q] = i;
  }
}

/** Gives a way a place in the head, with nothing believed of it yet. The caller has made sure they do not know it. */
function addWay(h: Head, way: number, from: number): number {
  const i = h.nWays;
  if (i === h.way.length) roomForWay(h);
  h.way[i] = way;
  link(h, i, W_PART[way]);
  h.ev[i] = h.share[i] = h.ticks[i] = h.spread[i] = h.times[i] = 0;
  h.last[i] = -1;
  h.from[i] = from;
  h.odd[i] = 0;
  for (let e = i * OUT, end = e + OUT; e < end; e++) {
    h.outKind[e] = 0;
    h.outAmt[e] = 0;
    h.outAt[e] = -1;
  }
  h.outN[i] = 0;
  h.nWays = i + 1;
  return i;
}

/** Brings the places of way i that are taken to the front, in their order, and counts them. */
function pack(h: Head, i: number): void {
  const base = i * OUT;
  let n = 0;
  for (let e = base; e < base + OUT; e++) {
    if (h.outAmt[e] === 0) continue;
    const to = base + n++;
    if (to === e) continue;
    h.outKind[to] = h.outKind[e];
    h.outAmt[to] = h.outAmt[e];
    h.outAt[to] = h.outAt[e];
    h.outAmt[e] = 0;
    h.outAt[e] = -1;
  }
  h.outN[i] = n;
}

/** The place of a kind of stuff among this head's kinds. A kind new to them gets one, with no worth and never wanted in vain. */
function place(h: Head, kind: number): number {
  const list = h.kind;
  let c = h.nKinds;
  for (let i = 0; i < c; i++) if (list[i] === kind) return i;
  if (c === list.length) {
    const n = c * 2;
    h.kind = wider(h.kind, n);
    h.worth = wider(h.worth, n);
    h.given = wider(h.given, n);
    h.lack = wider(h.lack, n);
    h.worst = wider(h.worst, n);
    h.wantDay = wider(h.wantDay, n);
    h.asked = wider(h.asked, n);
    h.vain = wider(h.vain, n);
  }
  h.kind[c] = kind;
  h.worth[c] = h.lack[c] = h.worst[c] = h.asked[c] = 0;
  h.given[c] = h.vain[c] = 0;
  h.wantDay[c] = -1;
  h.nKinds = c + 1;
  return c;
}

let F_H: Head | null = null, F_I = 0; // the place found last: learn() mostly follows choose() for the same way of the same head
/** Where a way stands in a head, -1 when they do not know it. */
function find(h: Head, way: number): number {
  if (h === F_H && F_I < h.nWays && h.way[F_I] === way) return F_I;
  const list = h.way;
  for (let i = 0, n = h.nWays; i < n; i++) {
    if (list[i] === way) {
      F_H = h;
      F_I = i;
      return i;
    }
  }
  return -1;
}

/** Brings a head up to a day: evidence loses half its weight in HEAD.half years, and what stuff is worth is reckoned anew. Days
 *  that run backwards change nothing. */
function age(h: Head, day: number): void {
  const from = h.day;
  h.day = day;
  if (from < 0) return;
  const f = Math.pow(0.5, (day - from) / (HEAD.half * h.year)), ev = h.ev, asked = h.asked;
  for (let i = 0, n = h.nWays; i < n; i++) ev[i] *= f;
  for (let c = 0, n = h.nKinds; c < n; c++) asked[c] *= f;
  settle(h);
}

let S_NUM = new Float64Array(32), S_DEN = new Float64Array(32); // for settle(): what the uses of each kind brought, and the units used
/**
 * What a unit of each kind of stuff is worth to this person, reckoned from what they believe of the ways that use it up: what the
 * rest of such a way brings, each need at the relief they are used to and other stuff at its worth, less its time, over the units
 * that go in. Ways count by their evidence, so it is what a unit has usually brought them. It is never less than nothing. A worth
 * the caller gave stays, and so does the worth of stuff that no way they know uses up. Each kind is reckoned with the worths as
 * they stood, so a change takes a day for each step from bread to coin to work.
 * It is reckoned from beliefs and not learned use by use, because a worth that is only mended by using the stuff can go wrong for
 * good: somebody who came to hold coin dearer than the bread it buys would never buy again, and so never find out.
 */
function settle(h: Head): void {
  const nK = h.nKinds, time = h.time > 0 ? h.time : 0;
  if (nK > S_NUM.length) {
    S_NUM = new Float64Array(nK * 2);
    S_DEN = new Float64Array(nK * 2);
  }
  let any = false;
  for (let i = 0, n = h.nWays; i < n; i++) {
    const from = i * OUT, to = from + h.outN[i];
    let uses = false, all = 0;
    for (let e = from; e < to; e++) {
      const k = h.outKind[e], a = h.outAmt[e];
      if (k >= 0) {
        all += h.worth[h.outAt[e]] * a;
        if (a < 0) uses = true;
      } else all += h.relief[-1 - k] * a;
    }
    const sh = h.share[i], ev = h.ev[i];
    if (!uses || !(sh > 0) || !(ev > 0)) continue;
    if (!any) {
      for (let c = 0; c < nK; c++) S_NUM[c] = S_DEN[c] = 0;
      any = true;
    }
    for (let e = from; e < to; e++) {
      const a = h.outAmt[e];
      if (h.outKind[e] < 0 || !(a < 0)) continue;
      const c = h.outAt[e];
      S_NUM[c] += ev * (sh * (all - h.worth[c] * a) - h.ticks[i] * time);
      S_DEN[c] -= ev * sh * a;
    }
  }
  if (!any) return;
  for (let c = 0; c < nK; c++) {
    if (!(S_DEN[c] > 0) || h.given[c] !== 0) continue;
    const w = S_NUM[c] / S_DEN[c];
    h.worth[c] = w > 0 ? w : 0;
  }
}

/** How far drive() falls when need j rises by `a` from where it stands. A level cannot pass 1 or drop below 0. */
function fall(levels: Levels, weights: Levels, j: number, a: number): number {
  const l0 = levels[j], l1 = l0 + a, k0 = l0 < 1 ? 1 - l0 : 0, k1 = l1 >= 1 ? 0 : l1 <= 0 ? 1 : 1 - l1;
  return weights[j] * (HEAD.power === 2 ? k0 * k0 - k1 * k1 : k0 ** HEAD.power - k1 ** HEAD.power);
}

/** What the way at place i is believed to bring when it comes to anything: the fall in drive() and the worth of the stuff. Without
 *  levels a rise of a need counts at the relief they are used to. Not yet times the share, and no time taken off. */
function brings(h: Head, i: number, levels: Levels | null, weights: Levels | null): number {
  let g = 0;
  for (let e = i * OUT, end = e + h.outN[i]; e < end; e++) {
    const a = h.outAmt[e], k = h.outKind[e];
    if (k >= 0) g += h.worth[h.outAt[e]] * a;
    else if (levels !== null) g += fall(levels, weights!, -1 - k, a);
    else g += h.relief[-1 - k] * a;
  }
  return g;
}

/** The same for an account from outside: n kinds and amounts in step. A kind of stuff they hold no worth for counts nothing. */
function brought(h: Head, kinds: ArrayLike<number>, amounts: ArrayLike<number>, n: number, levels: Levels | null, weights: Levels | null): number {
  let g = 0;
  for (let q = 0; q < n; q++) {
    const a = amounts[q];
    if (!a) continue;
    const k = kinds[q];
    if (k >= 0) {
      const c = atKind(h, k);
      if (c >= 0) g += h.worth[c] * a;
    } else if (-1 - k < h.nNeeds) g += levels !== null ? fall(levels, weights!, -1 - k, a) : h.relief[-1 - k] * a;
  }
  return g;
}

/** What a unit of a kind in a belief weighs, for deciding which four kinds a belief keeps. */
function weigh(h: Head, kind: number, amount: number, weights: Levels | null): number {
  if (kind >= 0) {
    const c = atKind(h, kind);
    return c < 0 ? 0 : Math.abs(amount) * h.worth[c];
  }
  const j = -1 - kind;
  return Math.abs(amount) * (h.relief[j] > 0 ? h.relief[j] : weights !== null ? weights[j] : 0);
}

let M_HIT = new Uint8Array(16); // which kinds of an account the belief holds already
/**
 * Moves the amounts believed of the way at place i towards an account by the rate ra. A kind the belief holds and the account does
 * not name moves towards 0. A kind new to the belief takes an empty place, or, where all OUT are taken, the place of the kind that
 * weighs least if it weighs more itself.
 */
function towards(h: Head, i: number, ra: number, kinds: ArrayLike<number>, amounts: ArrayLike<number>, n: number, weights: Levels | null): void {
  const base = i * OUT, end = base + OUT;
  if (n > M_HIT.length) M_HIT = new Uint8Array(n * 2);
  for (let q = 0; q < n; q++) M_HIT[q] = 0;
  for (let e = base; e < end; e++) {
    const a0 = h.outAmt[e];
    if (a0 === 0) continue;
    const k = h.outKind[e];
    let to = 0;
    for (let q = 0; q < n; q++) {
      if (kinds[q] === k && M_HIT[q] === 0) {
        to = amounts[q] || 0;
        M_HIT[q] = 1;
        break;
      }
    }
    h.outAmt[e] = a0 + ra * (to - a0);
  }
  for (let q = 0; q < n; q++) {
    if (M_HIT[q] !== 0) continue;
    const k = kinds[q], a = Math.fround(ra * (amounts[q] || 0));
    if (a === 0 || (k < 0 && -1 - k >= h.nNeeds)) continue;
    let at = -1;
    for (let e = base; e < end; e++) {
      if (h.outAmt[e] === 0) {
        at = e;
        break;
      }
    }
    if (at < 0) {
      let least = weigh(h, k, a, weights);
      for (let e = base; e < end; e++) {
        const v = weigh(h, h.outKind[e], h.outAmt[e], weights);
        if (v < least) {
          least = v;
          at = e;
        }
      }
      if (at < 0) continue;
    }
    h.outAt[at] = k >= 0 ? place(h, k) : -1;
    h.outKind[at] = k;
    h.outAmt[at] = a;
  }
  pack(h, i);
}

/**
 * Moves what is believed of the way at place i towards one account of it. `w` is what the account counts for as a share of a doing
 * of one's own, `came` the share of tries that came to anything in it (1 or 0 for one doing), `now` what the account is worth and
 * `was` what they believed, `more` the spread the account brings along (a teller's). Everything moves by the larger of
 * w / (evidence + w) and HEAD.least × w. The amounts move by the same rule on the evidence of the tries that came to anything
 * (evidence × share), because a try that came to nothing says nothing of them: so their mean is that of the tries that worked.
 * Returns true when the account lay more than HEAD.odd roots of the spread from what was believed. A way cannot surprise while
 * no more than one doing's worth of evidence is behind the belief, because one result says nothing of how much results vary.
 * Neither can a difference that is only the rounding of the lists: `size` is how large the sums were that `now` and `was` are
 * what is left of.
 */
function move(h: Head, i: number, w: number, came: number, ticks: number, kinds: ArrayLike<number>, amounts: ArrayLike<number>, n: number,
  now: number, was: number, size: number, more: number, weights: Levels | null): boolean {
  const ev = h.ev[i], sh = h.share[i], least = HEAD.least;
  let r = w / (ev + w);
  if (r < least * w) r = least * w;
  if (came > 0) {
    const wa = w * came;
    let ra = wa / (ev * sh + wa);
    if (ra < least * wa) ra = least * wa;
    towards(h, i, ra, kinds, amounts, n, weights);
  }
  h.share[i] = sh + r * (came - sh);
  h.ticks[i] += r * (ticks - h.ticks[i]);
  const gap = now - was, g2 = gap * gap, sp = h.spread[i];
  const odd = ev > 1 && g2 > HEAD.odd * HEAD.odd * sp && g2 > 1e-12 * size * size;
  h.spread[i] = sp + r * (g2 + more - sp);
  h.ev[i] = ev + w;
  if (odd) h.odd[i] = 1;
  return odd;
}

// A normal throw is drawn from 128 strips of equal area under the bell curve (the ziggurat of Marsaglia and Tsang 2000), which
// takes one throw of the dice and no logarithm 98 times in 100. The three lists are the strips: reckoned once, never changed.
const Z_K = new Float64Array(128), Z_W = new Float64Array(128), Z_F = new Float64Array(128), Z_R = 3.442619855899;
(() => {
  const m = 2147483648, v = 9.91256303526217e-3;
  let d = Z_R, t = d;
  const q = v / Math.exp(-0.5 * d * d);
  Z_K[0] = Math.floor((d / q) * m);
  Z_K[1] = 0;
  Z_W[0] = q / m;
  Z_W[127] = d / m;
  Z_F[0] = 1;
  Z_F[127] = Math.exp(-0.5 * d * d);
  for (let i = 126; i >= 1; i--) {
    d = Math.sqrt(-2 * Math.log(v / d + Math.exp(-0.5 * d * d)));
    Z_K[i + 1] = Math.floor((d / t) * m);
    t = d;
    Z_F[i] = Math.exp(-0.5 * d * d);
    Z_W[i] = d / m;
  }
})();

/** A normal throw around 0, as wide as 1: the doubt of choose() and of vary(). */
function throwOf(dice: Dice): number {
  for (;;) {
    const hz = (dice.next() * 4294967296) | 0, iz = hz & 127, x = hz * Z_W[iz];
    if ((hz < 0 ? -hz : hz) < Z_K[iz]) return x;
    if (iz === 0) {
      // beyond the last strip: the tail of the curve
      let a = 0, b = 0;
      do {
        a = -Math.log(1 - dice.next()) / Z_R;
        b = -Math.log(1 - dice.next());
      } while (b + b < a * a);
      return hz > 0 ? Z_R + a : -Z_R - a;
    }
    if (Z_F[iz] + dice.next() * (Z_F[iz - 1] - Z_F[iz]) < Math.exp(-0.5 * x * x)) return x;
  }
}

// ---- What callers use.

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

let C_AT = new Int32Array(64), C_V = new Float64Array(64); // the ways a choice weighs: their places, and what each is believed to bring
const FAR = 6; // a normal throw passes 6 once in a thousand million: not a rule of the world, only where reckoning stops
/**
 * What to do next. Looks only at ways the person knows whose part of the day is `part`, and of those at no more than HEAD.look +
 * HEAD.stray (12 + 2): the 12 believed best that can be begun now, and 2 more drawn at random from the rest that can be begun now.
 * `can(way)` is the caller's test of facts (the place is there and its door open, the shelf not empty, the coin there). It is asked
 * from the believed best downwards until 12 are found, and then for ways drawn from the rest until 2 are found: about 14 times a
 * choice where most things can be begun, and never more than once for a way. Left out, everything can be begun. Somebody who knows
 * no more than 14 ways for this part of the day looks at all of them.
 * For each of the 14 it reckons
 *     share × (fall + stuff) − ticks × time + doubt
 * share: the share of tries believed to come to anything. fall: how far drive(levels, weights) would fall if the believed rises of
 * the needs came about; a need cannot be met more than fully, so nobody eats for a hunger they do not have. stuff: the believed
 * units of each kind of stuff times what a unit is worth to this person, with a minus for what goes in. time: what a tick of their
 * time usually brings, so that the sum is what the way brings above what the same ticks bring them anyway (the rule of the best
 * rate of return: Charnov 1976). doubt: a throw of the dice around 0 (a normal throw, as wide as 1) times the root of spread /
 * (evidence + 1); a way that has never varied for them is not doubted, and no throw is made for a way that only a throw beyond
 * six could make the largest. "Believed best" is the same sum without the doubt, which is what pays() gives.
 * Returns the number of the way with the largest sum, or -1 when they know no way that can be begun now.
 * Changes nothing in the head except that it is first brought up to `day`: evidence loses half its weight in HEAD.half years, and
 * what stuff is worth is reckoned anew on the first call of a day.
 */
export function choose(h: Head, dice: Dice, day: number, part: number, levels: Levels, weights: Levels, can?: (way: number) => boolean): number {
  if (day > h.day) age(h, day);
  const n = h.nWays;
  if (n > C_AT.length) {
    C_AT = new Int32Array(n * 2);
    C_V = new Float64Array(n * 2);
  }
  const ways = h.way, next = h.next, share = h.share, ticks = h.ticks, outAmt = h.outAmt, outKind = h.outKind, outAt = h.outAt, outN = h.outN, worth = h.worth;
  const time = h.time > 0 ? h.time : 0, square = HEAD.power === 2, chain = h.parts.indexOf(part);
  let m = 0;
  for (let i = chain < 0 ? -1 : h.firsts[chain]; i >= 0; i = next[i]) {
    let g = 0;
    for (let e = i * OUT, end = e + outN[i]; e < end; e++) {
      const a = outAmt[e], k = outKind[e];
      if (k >= 0) {
        g += worth[outAt[e]] * a;
        continue;
      }
      const j = -1 - k, l0 = levels[j], l1 = l0 + a, k0 = l0 < 1 ? 1 - l0 : 0, k1 = l1 >= 1 ? 0 : l1 <= 0 ? 1 : 1 - l1;
      g += weights[j] * (square ? k0 * k0 - k1 * k1 : k0 ** HEAD.power - k1 ** HEAD.power);
    }
    const v = share[i] * g - ticks[i] * time;
    C_AT[m] = i;
    C_V[m++] = v === v ? v : -Infinity; // a belief that is no number is never the best
  }
  let top = 0; // how many are looked at: they stand first in C_AT
  const look = Math.floor(HEAD.look), stray = Math.floor(HEAD.stray);
  if (m <= look + stray) {
    for (let q = 0; q < m; q++) {
      if (can !== undefined && !can(ways[C_AT[q]])) continue;
      C_AT[top] = C_AT[q];
      C_V[top++] = C_V[q];
    }
  } else {
    // the believed best are brought to the front, the best first, in one pass: a way goes in when it beats the least of them
    for (let q = 0; q < m; q++) {
      const v = C_V[q];
      if (top === look && !(v > C_V[top - 1])) continue;
      const i = C_AT[q];
      let p = top < look ? top++ : top - 1;
      C_AT[q] = C_AT[p];
      C_V[q] = C_V[p];
      for (; p > 0 && C_V[p - 1] < v; p--) {
        C_AT[p] = C_AT[p - 1];
        C_V[p] = C_V[p - 1];
      }
      C_AT[p] = i;
      C_V[p] = v;
    }
    if (can !== undefined) {
      // asked from the best downwards: one that cannot be begun leaves, and the best of the rest moves up behind the others
      for (let p = 0; p < top; ) {
        if (can(ways[C_AT[p]])) {
          p++;
          continue;
        }
        let b = -1;
        for (let q = top; q < m; q++) if (b < 0 || C_V[q] > C_V[b]) b = q;
        for (let q = p + 1; q < top; q++) {
          C_AT[q - 1] = C_AT[q];
          C_V[q - 1] = C_V[q];
        }
        if (b < 0) top--;
        else {
          C_AT[top - 1] = C_AT[b];
          C_V[top - 1] = C_V[b];
          m--;
          C_AT[b] = C_AT[m];
          C_V[b] = C_V[m];
        }
      }
    }
    // and a few more, whatever is believed of them
    const end = top + stray;
    while (top < end && top < m) {
      const q = top + Math.floor(dice.next() * (m - top)), iq = C_AT[q], vq = C_V[q];
      if (can !== undefined && !can(ways[iq])) {
        m--;
        C_AT[q] = C_AT[m];
        C_V[q] = C_V[m];
        continue;
      }
      C_AT[q] = C_AT[top];
      C_V[q] = C_V[top];
      C_AT[top] = iq;
      C_V[top++] = vq;
    }
  }
  if (top === 0) return -1;
  const spread = h.spread, ev = h.ev;
  let best = -1, most = 0;
  for (let q = 0; q < top; q++) {
    const i = C_AT[q], sp = spread[i];
    let v = C_V[q];
    if (sp > 0) {
      // No throw for a way that could only win with a throw beyond FAR: that saves most throws and loses one choice in a thousand million.
      const short = most - v, wide = sp / (ev[i] + 1);
      if (best >= 0 && short > 0 && short * short >= FAR * FAR * wide) continue;
      v += throwOf(dice) * Math.sqrt(wide);
    }
    if (best < 0 || v > most) {
      best = i;
      most = v;
    }
  }
  F_H = h;
  F_I = best;
  return ways[best];
}

/**
 * The person has done a way themselves, and this came of it. A way that is not in the head yet is put there, as had from NOBODY:
 * this is how watching one's own life fills the head.
 * Counts one doing: evidence + 1, times + 1, last = day. Moves the belief towards what happened by the larger of 1 / (evidence + 1)
 * and HEAD.least: always the share of tries that come to anything (towards out.came) and the ticks, and, when it came to something,
 * the amounts of the kinds. The amounts are the mean of the tries that came to anything: they move by 1 / (evidence × share + 1),
 * since a try that came to nothing says nothing of them. Of the kinds in `out` the belief holds at most OUT, those that have
 * weighed most in what this way brought so far; the rest is not reckoned with.
 * What the doing was worth, pays(h, out, levels, weights), is set against what was believed, which is nothing for a way new to
 * them. The spread moves towards the square of the difference, and a difference of more than HEAD.odd roots of the spread marks the
 * way as odd, for good.
 * It also moves what the person holds in general. The relief they are used to for each need in `out` moves towards the fall in
 * drive() for a rise of 1: the first doing sets it and every later one moves it by HEAD.least. What a unit of a kind of stuff is
 * worth to them follows from that and from what they believe of the ways that use the stuff up: a unit is worth what the rest of
 * such a way brings, time taken off, for each unit that goes in, and never less than nothing. So bread is worth what eating it
 * relieves, and coin what is got for it. It is reckoned anew on the first call of every day, and at once when stuff goes in that
 * they held no worth for. A worth given with setWorth() is left alone, and stuff that only ever comes in has no worth. What a tick
 * of their time usually brings is what their doings brought over the ticks they took, the last ones counting most (each doing
 * takes HEAD.least off the weight of all before it); stuff whose worth the caller gave is left out there, because it pays later.
 * Where the way is believed to bring the kind of stuff in its second slot, the day counts for wanting it: a try that came to
 * nothing is a day on which they wanted it and could not get it, one that came to something a day on which they got it. The share
 * of days of want for that kind moves once a day, a day on which they got it after all counts as got, and how badly off they were
 * is kept if it is the worst they have known for want of it.
 * `levels` and `weights` are those of the moment the way was begun. Null where the caller has no needs: worth is then reckoned with
 * the relief they are used to, which nothing teaches without levels.
 * Returns true when the result surprised them, that is when this doing marked the way as odd.
 */
export function learn(h: Head, day: number, way: number, out: Outcome, levels: Levels | null, weights: Levels | null): boolean {
  if (day > h.day) age(h, day);
  let i = find(h, way);
  const fresh = i < 0;
  if (fresh) i = addWay(h, way, NOBODY);
  const lv = levels && weights ? levels : null, wt = lv !== null ? weights : null; // a caller without types may leave them out
  const kinds = out.kinds, amounts = out.amounts, n = kinds.length < amounts.length ? kinds.length : amounts.length;
  const time = h.time > 0 ? h.time : 0, came = out.came > 0 ? out.came : 0, least = HEAD.least;
  // what the doing brought, and how much of that is stuff whose worth is the caller's own account of what pays later
  let got = 0, later = 0;
  if (came > 0) {
    for (let q = 0; q < n; q++) {
      const a = amounts[q];
      if (!a) continue;
      const k = kinds[q];
      if (k >= 0) {
        const c = atKind(h, k);
        if (c < 0) continue;
        got += h.worth[c] * a;
        if (h.given[c] !== 0) later += h.worth[c] * a;
      } else if (-1 - k < h.nNeeds) got += lv !== null ? fall(lv, wt!, -1 - k, a) : h.relief[-1 - k] * a;
    }
    got *= came;
    later *= came;
  }
  const held = fresh ? 0 : h.share[i] * brings(h, i, lv, wt), now = got - out.ticks * time, was = held - h.ticks[i] * time;
  const odd = move(h, i, 1, came, out.ticks, kinds, amounts, n, now, was, Math.abs(got) + Math.abs(held) + (out.ticks + h.ticks[i]) * time, 0, wt);
  h.last[i] = day;
  h.times[i] += 1;
  if (came > 0) {
    let first = false; // stuff went in that they hold no worth for yet
    for (let q = 0; q < n; q++) {
      const a = amounts[q];
      if (!a) continue;
      const k = kinds[q];
      if (k >= 0) {
        const c = place(h, k);
        if (a < 0 && h.worth[c] === 0 && h.given[c] === 0) first = true;
      } else if (lv !== null && -1 - k < h.nNeeds) {
        const j = -1 - k, to = fall(lv, wt!, j, a) / a;
        h.relief[j] = h.relief[j] > 0 ? h.relief[j] + least * (to - h.relief[j]) : to;
      }
    }
    if (first) settle(h);
  }
  // what a tick of their time brings: this doing joins the ones before, which count a little less each time
  const kept = (1 - least) * h.spent, span = kept + (out.ticks > 0 ? out.ticks : 0);
  if (span > 0) h.time = (kept * h.time + got - later) / span;
  h.spent = span;
  // a day of wanting the stuff this way is for
  const what = W_WHAT[way];
  for (let e = i * OUT, end = e + OUT; what >= 0 && e < end; e++) {
    if (h.outKind[e] !== what || !(h.outAmt[e] > 0)) continue;
    const c = h.outAt[e];
    if (h.wantDay[c] !== day) {
      const r = 1 / (h.asked[c] + 1);
      h.lack[c] += r * ((came > 0 ? 0 : 1) - h.lack[c]);
      h.asked[c] += 1;
      h.wantDay[c] = day;
      h.vain[c] = came > 0 ? 0 : 1;
    } else if (came > 0 && h.vain[c] !== 0) {
      const l = h.lack[c] - 1 / h.asked[c]; // the day was counted as a day of want: take that back
      h.lack[c] = l > 0 ? l : 0;
      h.vain[c] = 0;
    }
    if (came <= 0 && lv !== null) {
      const d = drive(lv, wt!);
      if (d > h.worst[c]) h.worst[c] = d;
    }
    break;
  }
  F_H = h;
  F_I = i;
  return odd;
}

/**
 * The person sees somebody else finish a way, and what came of it. The arguments of learn(), and at the end `who`: the key for life
 * of the one who did it. As learn(), with four differences. It counts HEAD.seen (0.5) of a doing. It is not a doing of their own:
 * times and last stay as they are and no day of want is counted. A way new to them is put down as had from `who`. And it moves only
 * the belief about this way, not what stuff, time and relief are worth to the watcher. `levels` and `weights` are the watcher's
 * own, now, or null.
 * Returns true when it surprised them (the way is marked odd).
 */
export function see(h: Head, day: number, way: number, out: Outcome, levels: Levels | null, weights: Levels | null, who: number): boolean {
  const w = HEAD.seen;
  if (!(w > 0)) return false;
  if (day > h.day) age(h, day);
  let i = find(h, way);
  const fresh = i < 0;
  if (fresh) i = addWay(h, way, who);
  const lv = levels && weights ? levels : null, wt = lv !== null ? weights : null; // a caller without types may leave them out
  const n = out.kinds.length < out.amounts.length ? out.kinds.length : out.amounts.length;
  const time = h.time > 0 ? h.time : 0, came = out.came > 0 ? out.came : 0;
  const got = came > 0 ? came * brought(h, out.kinds, out.amounts, n, lv, wt) : 0, held = fresh ? 0 : h.share[i] * brings(h, i, lv, wt);
  return move(h, i, w, came, out.ticks, out.kinds, out.amounts, n, got - out.ticks * time, held - h.ticks[i] * time,
    Math.abs(got) + Math.abs(held) + (out.ticks + h.ticks[i]) * time, 0, wt);
}

const T_K = new Int32Array(OUT), T_A = new Float64Array(OUT); // what a teller believes comes of a way, as an account
/** The hearer's side of a telling, with both places known: `i` in the hearer's head, `t` in the teller's. */
function told(h: Head, i: number, fresh: boolean, teller: Head, t: number, w: number): boolean {
  let n = 0;
  for (let e = t * OUT, end = e + OUT; e < end; e++) {
    const a = teller.outAmt[e];
    if (a === 0) continue;
    const k = teller.outKind[e];
    if (k >= 0) {
      // stuff the hearer holds no worth for: they take the teller's word for what a unit is worth
      const c = place(h, k);
      if (h.worth[c] === 0 && h.given[c] === 0) {
        h.worth[c] = teller.worth[teller.outAt[e]];
        h.given[c] = teller.given[teller.outAt[e]];
      }
    } else if (-1 - k >= h.nNeeds) continue;
    T_K[n] = k;
    T_A[n++] = a;
  }
  const time = h.time > 0 ? h.time : 0, came = teller.share[t];
  const got = came * brought(h, T_K, T_A, n, null, null), held = fresh ? 0 : h.share[i] * brings(h, i, null, null);
  return move(h, i, w, came > 0 ? came : 0, teller.ticks[t], T_K, T_A, n, got - teller.ticks[t] * time, held - h.ticks[i] * time,
    Math.abs(got) + Math.abs(held) + (teller.ticks[t] + h.ticks[i]) * time, teller.spread[t], null);
}

/**
 * The person is told a way by somebody who knows it: the hearer's side of tell(). Takes the teller's belief about `way` (share,
 * ticks, kinds and amounts, spread) at the weight HEAD.told × HEAD.heed, which is 0.3 of a doing. A way new to the hearer is put
 * into the head with that evidence, as had from teller.who and never done (times 0, last -1). A way they know already is pooled by
 * weight, their own evidence against the 0.3, and the evidence grows by the 0.3. The amounts are pooled on the evidence of the
 * tries that came to anything, so somebody who only ever failed at it takes the teller's word for what it brings and keeps their
 * own count of how seldom. 'Tried, no good' is told like anything else.
 * For a kind of stuff in the told outcome that the hearer holds no worth for, the hearer takes over what the teller holds a unit
 * of it to be worth: this is how those without a place at work hear what one is worth.
 * What was told is set against what the hearer believed, both at the relief the hearer is used to, since no levels are at hand.
 * The spread moves towards the teller's spread plus the square of that difference.
 * Returns true when what was told lay more than HEAD.odd roots of the spread from what the hearer believed (the way is marked odd).
 * Returns false otherwise, and also when the teller does not know the way or talks to themselves, in which case nothing happens.
 */
export function hear(h: Head, day: number, teller: Head, way: number): boolean {
  const w = HEAD.told * HEAD.heed;
  if (!(w > 0) || teller === h) return false;
  const t = find(teller, way);
  if (t < 0) return false;
  if (day > h.day) age(h, day);
  let i = find(h, way);
  const fresh = i < 0;
  if (fresh) i = addWay(h, way, teller.who);
  return told(h, i, fresh, teller, t, w);
}

/**
 * Which way the person tells somebody they are talking with. With the chance `chance`, and HEAD.tellChild (3) times that but no
 * more than 1 when `child` says the hearer is a child in the teller's care, it draws one way they know: the likelier the oftener
 * they have done it themselves (times), and HEAD.tellOdd (3) times likelier if it is odd. A way they have never done is not told.
 * Returns the way's number, or -1 when nothing is told. Changes nothing in the head: hand the number to the hearer's hear().
 */
export function tell(h: Head, dice: Dice, chance: number, child: boolean): number {
  const p = child ? chance * HEAD.tellChild : chance;
  if (!(p > 0) || (p < 1 && dice.next() >= p)) return -1;
  const n = h.nWays, times = h.times, odd = h.odd, more = HEAD.tellOdd;
  let total = 0;
  for (let i = 0; i < n; i++) if (times[i] > 0) total += odd[i] !== 0 ? times[i] * more : times[i];
  if (!(total > 0)) return -1;
  let q = dice.next() * total, last = -1;
  for (let i = 0; i < n; i++) {
    if (!(times[i] > 0)) continue;
    last = i;
    q -= odd[i] !== 0 ? times[i] * more : times[i];
    if (q < 0) break;
  }
  return h.way[last];
}

// Scratch for vary(). Likeness is reckoned on lists that are used again at every call.
const K_LIMIT = 1 << 20; // kinds and deeds numbered below this are looked up in a list, the rest in a map or not at all
let U_I = new Int32Array(1024), U_V = new Float64Array(1024), U_AT = new Int32Array(256), U_N = 0; // the properties of the kinds met in this call
let K_AT = new Int32Array(256), K_ON = new Int32Array(256), K_NOW = 0;
const K_FAR = new Map<number, number>();
let SCALE = new Float64Array(16), CS = new Float64Array(16), CN = new Float64Array(16), D_A = new Float64Array(16), D_T = new Float64Array(16);
let D_S = new Float64Array(64), D_N = new Float64Array(64), D_ON = new Uint8Array(64);
let L_A = new Float64Array(64), L_T = new Float64Array(64), L_AON = new Int32Array(64), L_TON = new Int32Array(64), L_NOW = 0;
let V_W = new Float64Array(256), V_E = new Float64Array(256), V_O = new Int32Array(256); // every option called to mind in one try: how likely it is held to be, on how much evidence
let Y_PI = new Int32Array(16), Y_SLOT = new Int32Array(16), Y_AT = new Int32Array(16), Y_N = new Int32Array(16); // the ways called to mind
const SLOTS = new Int32Array(5);
/**
 * The number, for this call, of the list of properties of a kind: each property measured against the furthest this person has
 * seen and the whole brought to length 1. Only what is not 0 is kept (U_I which property, U_V how much), since most things have
 * only a few properties. -1 for a kind without properties, a role, or a thing with nothing they could compare.
 */
function unit(h: Head, props: (kind: number) => ArrayLike<number> | null, kind: number): number {
  if (kind < 0) return -1;
  if (kind < K_LIMIT) {
    if (kind >= K_AT.length) {
      K_AT = wider(K_AT, kind * 2 + 2);
      K_ON = wider(K_ON, kind * 2 + 2);
    }
    if (K_ON[kind] === K_NOW) return K_AT[kind];
  } else {
    const o = K_FAR.get(kind);
    if (o !== undefined) return o;
  }
  const v = props(kind), P = h.nProps;
  let u = -1;
  if (v) {
    if (U_N + 1 >= U_AT.length) U_AT = wider(U_AT, U_AT.length * 2);
    const from = U_AT[U_N];
    if (from + P > U_I.length) {
      U_I = wider(U_I, (from + P) * 2);
      U_V = wider(U_V, (from + P) * 2);
    }
    let to = from, s = 0;
    for (let p = 0; p < P; p++) {
      const x = (v[p] || 0) * SCALE[p];
      if (x === 0) continue;
      U_I[to] = p;
      U_V[to++] = x;
      s += x * x;
    }
    if (s > 0) {
      s = 1 / Math.sqrt(s);
      for (let q = from; q < to; q++) U_V[q] *= s;
      u = U_N++;
      U_AT[U_N] = to;
    }
  }
  if (kind < K_LIMIT) {
    K_ON[kind] = K_NOW;
    K_AT[kind] = u;
  } else K_FAR.set(kind, u);
  return u;
}

/** Lays the properties of list u out in full in `to`, or takes them out again. */
function lay(to: Float64Array, u: number, out: boolean): void {
  if (u < 0) return;
  for (let q = U_AT[u], end = U_AT[u + 1]; q < end; q++) to[U_I[q]] = out ? 0 : U_V[q];
}

/**
 * How alike a kind is to the kind that one slot of the way in hand holds, 0 to 1: the cosine of their properties. The same kind
 * is wholly alike, with or without properties. `tool` says which of the two slots is meant: each has its properties laid out in
 * full (D_A for what is worked on, D_T for what it is worked with) and a list in which the answers of this turn are kept.
 */
function near(h: Head, props: (kind: number) => ArrayLike<number> | null, tool: boolean, mine: number, mineU: number, kind: number): number {
  if (kind === mine) return 1;
  if (mineU < 0) return 0;
  const u = unit(h, props, kind);
  if (u < 0) return 0;
  if (u >= L_A.length) {
    L_A = wider(L_A, u * 2 + 2);
    L_T = wider(L_T, u * 2 + 2);
    L_AON = wider(L_AON, u * 2 + 2);
    L_TON = wider(L_TON, u * 2 + 2);
  }
  const on = tool ? L_TON : L_AON, tab = tool ? L_T : L_A, full = tool ? D_T : D_A;
  if (on[u] === L_NOW) return tab[u];
  let s = 0;
  for (let q = U_AT[u], end = U_AT[u + 1]; q < end; q++) s += full[U_I[q]] * U_V[q];
  if (!(s > 0)) s = 0;
  on[u] = L_NOW;
  tab[u] = s;
  return s;
}

/**
 * For the m options standing in V_O from `off`, fills V_W with how likely each is to come to anything when it is put into one slot
 * of the way P, as this person would reckon it from what they know: the share of tries that came to anything among the ways they
 * know of the same deed, each weighed by its evidence and by how alike its things are to those of the way the option would make.
 * An option nothing like anything they have tried is as likely as their tries in general (`b`), which counts as one doing.
 * V_E gets the evidence that share rests on.
 */
function likely(h: Head, props: (kind: number) => ArrayLike<number> | null, P: Way, slot: number, off: number, m: number, b: number): void {
  const nP = h.nProps, n = h.nWays, ways = h.way, ev = h.ev, share = h.share;
  L_NOW++;
  if (slot === SLOT.deed) {
    // another deed on the same things: every deed by what it did to things like these
    let far = 0;
    for (let j = 0; j < m; j++) if (V_O[off + j] > far) far = V_O[off + j];
    if (far >= K_LIMIT) {
      for (let j = 0; j < m; j++) {
        V_W[off + j] = b;
        V_E[off + j] = 0;
      }
      return;
    }
    if (far >= D_S.length) {
      D_S = new Float64Array(far * 2 + 2);
      D_N = new Float64Array(far * 2 + 2);
      D_ON = new Uint8Array(far * 2 + 2);
    }
    for (let j = 0; j < m; j++) {
      const d = V_O[off + j];
      if (d >= 0) {
        D_S[d] = D_N[d] = 0;
        D_ON[d] = 1;
      }
    }
    const aU = unit(h, props, P.what), tU = unit(h, props, P.with);
    lay(D_A, aU, false);
    lay(D_T, tU, false);
    for (let i = 0; i < n; i++) {
      const id = ways[i], d = W_DEED[id];
      if (d < 0 || d > far || D_ON[d] === 0) continue;
      let k = near(h, props, false, P.what, aU, W_WHAT[id]);
      if (!(k > 0)) continue;
      k *= near(h, props, true, P.with, tU, W_WITH[id]) * ev[i];
      D_N[d] += k;
      D_S[d] += k * share[i];
    }
    lay(D_A, aU, true);
    lay(D_T, tU, true);
    for (let j = 0; j < m; j++) {
      const d = V_O[off + j];
      V_W[off + j] = d >= 0 ? (b + D_S[d]) / (1 + D_N[d]) : b;
      V_E[off + j] = d >= 0 ? D_N[d] : 0;
    }
    for (let j = 0; j < m; j++) if (V_O[off + j] >= 0) D_ON[V_O[off + j]] = 0;
    return;
  }
  // another thing in one slot: what this deed did to things, where the thing in the other slot was like the one in hand
  const what = slot === SLOT.what, other = what ? P.with : P.what, oU = unit(h, props, other);
  lay(what ? D_T : D_A, oU, false);
  for (let p = 0; p < nP; p++) CS[p] = CN[p] = 0;
  for (let i = 0; i < n; i++) {
    const id = ways[i];
    if (W_DEED[id] !== P.deed) continue;
    const c = near(h, props, what, other, oU, what ? W_WITH[id] : W_WHAT[id]) * ev[i];
    if (!(c > 0)) continue;
    const u = unit(h, props, what ? W_WHAT[id] : W_WITH[id]);
    if (u < 0) continue;
    const cs = c * share[i];
    for (let q = U_AT[u], end = U_AT[u + 1]; q < end; q++) {
      CN[U_I[q]] += c * U_V[q];
      CS[U_I[q]] += cs * U_V[q];
    }
  }
  lay(what ? D_T : D_A, oU, true);
  for (let j = 0; j < m; j++) {
    const u = unit(h, props, V_O[off + j]);
    let s = 0, k = 0;
    if (u >= 0) {
      for (let q = U_AT[u], end = U_AT[u + 1]; q < end; q++) {
        s += U_V[q] * CS[U_I[q]];
        k += U_V[q] * CN[U_I[q]];
      }
    }
    if (!(s > 0)) s = 0;
    if (!(k > s)) k = s; // rounding may not make more of what worked than of what was tried
    V_W[off + j] = (b + s) / (1 + k);
    V_E[off + j] = k;
  }
}

/** The number a way has, or -1 when nobody in this process has had one for these five things. */
function known(deed: number, what: number, wth: number, part: number, set: readonly number[]): number {
  return INDEX.get(set.length ? `${deed},${what},${wth},${part},${set.join(',')}` : `${deed},${what},${wth},${part}`) ?? -1;
}

/**
 * Tries something new: a way the person knows with one slot or one setting changed.
 * Whether: with the chance how.rate × HEAD.tries, and, when how.levels are given, times how far the best way they know falls short.
 * That is 1 - (the largest fall in drive() that the believed outcome of any known way would bring, times its share) / drive(),
 * between 0 and 1, and 0 for somebody who lacks nothing.
 * From what: they call to mind as many ways they know as a choice weighs (HEAD.look + HEAD.stray, 14), each as likely as another,
 * and with levels the likelier the more they believe it would bring them now, fall and stuff. (What a way with little evidence
 * would bring is pooled with what their ways bring in general, which counts as one doing.) For each they think of one slot to
 * change, among those for which how.options(way, slot) gives anything, or, with how.step, of one setting. A head that knows no
 * way draws a first way, every slot from how.options(-1, slot).
 * What changes: of all the options so called to mind they take one, by the rule of choose(): belief plus doubt, and the largest
 * wins. The belief is the chance that the new way comes to anything, as they would reckon it from what they know: the share of
 * tries that came to anything among the ways they know of the same deed, each weighed by its evidence and by how alike its things
 * are. So with how.props a thing is the likelier to be tried the more its properties are like what that deed has done something
 * to for this person before and the less they are like what it did nothing to, and a deed the more it has done something to
 * things like those in hand. An option like nothing they have tried is as likely as their tries in general, which counts as one
 * doing. The doubt is a normal throw times the root of chance × (1 - chance) / (evidence + 1). Likeness is the cosine of the
 * properties, each measured against the furthest the person has seen (`top`), so a property nobody has kept anything of counts
 * nothing. Without how.props every option is as likely as another. A setting is multiplied or divided by 1 + how.step (and
 * written with six digits, so that up and then down is the same way again).
 * The new way is put into the head with HEAD.start (half) of what the way it came from is believed to bring, in the same time and
 * as often, with the evidence HEAD.fresh, as had from NOBODY. Its spread is that way's and the square of what lies between the two
 * beliefs. It is never a way they know already: 'tried, no good' stays in the head.
 * Returns the number of the new way, or -1 when no try is made this time or nothing new can be made of what came to mind.
 * The towns let choose() find out what it brings; a band does it at once and hands the result to learn().
 */
export function vary(h: Head, dice: Dice, day: number, how: Vary): number {
  const p = how.rate * HEAD.tries;
  if (!(p > 0) || (p < 1 && dice.next() >= p)) return -1;
  if (day > h.day) age(h, day);
  const n = h.nWays;
  if (n === 0) {
    const deeds = how.options(-1, SLOT.deed);
    if (!deeds || !deeds.length) return -1;
    const draw = (o: ArrayLike<number> | null): number => (o && o.length ? o[Math.floor(dice.next() * o.length)] : 0);
    const id = intern(draw(deeds), draw(how.options(-1, SLOT.what)), draw(how.options(-1, SLOT.with)), draw(how.options(-1, SLOT.part)));
    const i = addWay(h, id, NOBODY);
    h.ev[i] = HEAD.fresh;
    return id;
  }
  if (n > C_V.length) {
    C_AT = new Int32Array(n * 2);
    C_V = new Float64Array(n * 2);
  }
  const lv = how.levels && how.weights ? how.levels : null, wt = lv !== null ? how.weights! : null, ev = h.ev, share = h.share;
  let total = 0; // with levels: what each way would bring them now, summed. Without: 0, and every way is as likely as another
  if (lv !== null) {
    const d = drive(lv, wt!);
    if (!(d > 0)) return -1;
    let most = 0, sum = 0, all = 0;
    for (let i = 0; i < n; i++) {
      let f = 0, g = 0;
      for (let e = i * OUT, end = e + OUT; e < end; e++) {
        const a = h.outAmt[e];
        if (a === 0) continue;
        const k = h.outKind[e];
        if (k >= 0) g += h.worth[h.outAt[e]] * a;
        else f += fall(lv, wt!, -1 - k, a);
      }
      f *= share[i];
      if (f > most) most = f;
      g = f + share[i] * g;
      C_V[i] = g > 0 ? g : 0;
      sum += ev[i] * C_V[i];
      all += ev[i];
    }
    const short = most >= d ? 0 : 1 - most / d;
    if (!(short > 0) || (short < 1 && dice.next() >= short)) return -1;
    const g0 = all > 0 ? sum / all : 0;
    for (let i = 0; i < n; i++) total += C_V[i] = (g0 + ev[i] * C_V[i]) / (1 + ev[i]);
  }
  // the ways that come to mind, one slot of each, and every option for that slot
  const likeness = !!how.props && h.nProps > 0, rows = Math.max(1, Math.floor(HEAD.look) + Math.floor(HEAD.stray));
  let b = 1; // the share of all their tries that came to anything; 1 while nothing ever did, which leaves the weights in step
  if (likeness) {
    let all = 0, some = 0;
    for (let i = 0; i < n; i++) {
      all += ev[i];
      some += ev[i] * share[i];
    }
    if (some > 0) b = some / all;
    K_NOW++;
    U_N = U_AT[0] = 0;
    if (K_FAR.size) K_FAR.clear();
    if (h.nProps > SCALE.length) {
      SCALE = new Float64Array(h.nProps);
      CS = new Float64Array(h.nProps);
      CN = new Float64Array(h.nProps);
      D_A = new Float64Array(h.nProps);
      D_T = new Float64Array(h.nProps);
    }
    for (let q = 0; q < h.nProps; q++) SCALE[q] = h.top[q] > 0 ? 1 / h.top[q] : 0;
  }
  if (rows > Y_PI.length) {
    Y_PI = new Int32Array(rows);
    Y_SLOT = new Int32Array(rows);
    Y_AT = new Int32Array(rows);
    Y_N = new Int32Array(rows);
  }
  let used = 0;
  for (let a = 0; a < rows; a++) {
    let pi = n - 1;
    if (total > 0) {
      let q = dice.next() * total;
      for (let i = 0; i < n; i++) {
        q -= C_V[i];
        if (q < 0) {
          pi = i;
          break;
        }
      }
    } else pi = Math.floor(dice.next() * n);
    const parent = h.way[pi], P = TABLE[parent];
    let nSlots = 0;
    for (let s = 0; s < 4; s++) {
      const o = how.options(parent, s);
      if (o && o.length) SLOTS[nSlots++] = s;
    }
    if (how.step && P.set.length) SLOTS[nSlots++] = 4;
    Y_PI[a] = pi;
    Y_AT[a] = used;
    Y_N[a] = 0;
    if (nSlots === 0) continue;
    const slot = SLOTS[nSlots > 1 ? Math.floor(dice.next() * nSlots) : 0];
    const o = slot === 4 ? null : how.options(parent, slot), m = o ? o.length : 2;
    if (used + m > V_W.length) {
      V_W = wider(V_W, (used + m) * 2);
      V_E = wider(V_E, (used + m) * 2);
      V_O = wider(V_O, (used + m) * 2);
    }
    Y_SLOT[a] = slot;
    Y_N[a] = m;
    if (o !== null) for (let j = 0; j < m; j++) V_O[used + j] = o[j];
    else V_O[used] = V_O[used + 1] = Math.floor(dice.next() * P.set.length); // one setting, a step up or a step down
    if (likeness && o !== null && slot !== SLOT.part) likely(h, how.props!, P, slot, used, m, b);
    else {
      // another setting or another part of the day of the same way: as likely to come to anything as that way itself
      for (let j = 0; j < m; j++) {
        V_W[used + j] = (b + ev[pi] * share[pi]) / (1 + ev[pi]);
        V_E[used + j] = ev[pi];
      }
    }
    used += m;
  }
  // belief plus doubt for every option. Where nothing is known of likeness the throw alone decides, so each is as likely as another
  for (let k = 0; k < used; k++) {
    const c = V_W[k], sp = c * (1 - c);
    V_W[k] = !likeness ? dice.next() : sp > 0 ? c + throwOf(dice) * Math.sqrt(sp / (V_E[k] + 1)) : c + 1e-9 * dice.next();
  }
  // the largest wins, unless it is a way they know already: then the next largest
  let id = -1, pi = -1;
  while (id < 0) {
    let k = -1;
    for (let q = 0; q < used; q++) if (V_W[q] > -Infinity && (k < 0 || V_W[q] > V_W[k])) k = q;
    if (k < 0) return -1;
    V_W[k] = -Infinity;
    let a = rows - 1;
    while (Y_AT[a] > k || Y_N[a] === 0) a--;
    pi = Y_PI[a];
    const P = TABLE[h.way[pi]], slot = Y_SLOT[a], v = V_O[k];
    let was = -1;
    if (slot === 4) {
      // the first of the two places is a step up, the second a step down
      const set = P.set.slice(), f = 1 + how.step!;
      set[v] = Number((k === Y_AT[a] ? set[v] * f : set[v] / f).toPrecision(6));
      was = known(P.deed, P.what, P.with, P.part, set);
      if (was < 0) id = intern(P.deed, P.what, P.with, P.part, set);
    } else {
      const deed = slot === SLOT.deed ? v : P.deed, what = slot === SLOT.what ? v : P.what, wth = slot === SLOT.with ? v : P.with, part = slot === SLOT.part ? v : P.part;
      was = known(deed, what, wth, part, P.set);
      if (was < 0) id = intern(deed, what, wth, part, P.set);
    }
    if (was >= 0 && find(h, was) < 0) id = was;
  }
  // the new way: half of what the way it came from is believed to bring, in the same time and as often, on almost no evidence
  const i = addWay(h, id, NOBODY), from = pi * OUT, to = i * OUT;
  for (let q = 0; q < OUT; q++) {
    h.outKind[to + q] = h.outKind[from + q];
    h.outAmt[to + q] = HEAD.start * h.outAmt[from + q];
    h.outAt[to + q] = h.outAt[from + q];
  }
  pack(h, i);
  h.share[i] = h.share[pi];
  h.ticks[i] = h.ticks[pi];
  const gap = h.share[pi] * (brings(h, pi, lv, wt) - brings(h, i, lv, wt));
  h.spread[i] = h.spread[pi] + gap * gap;
  h.ev[i] = HEAD.fresh;
  return id;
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
 * a thing kept only because it is odd. No more than 31 needs can be told apart this way.
 */
export function keep(h: Head, kind: number, props: ArrayLike<number> | null, serves: ArrayLike<number>, always = false): number {
  const nN = h.nNeeds, nP = props ? Math.min(h.nProps, props.length) : 0;
  let use = 0, odd = always;
  for (let j = 0; j < nN; j++) if (serves[j] > h.best[j] * (1 + HEAD.better)) use |= 1 << j;
  for (let p = 0; p < nP && !odd; p++) if (props![p] > h.top[p] * (1 + HEAD.beyond)) odd = true;
  if (use === 0 && !odd) return -1;
  for (let j = 0; j < nN; j++) {
    if ((use & (1 << j)) !== 0) {
      h.best[j] = serves[j];
      h.tool[j] = kind;
    }
  }
  for (let p = 0; p < nP; p++) if (props![p] > h.top[p]) h.top[p] = props![p];
  if (!holds(h, kind)) {
    if (h.nThings === h.things.length) h.things = wider(h.things, h.nThings * 2);
    h.things[h.nThings++] = kind;
  }
  place(h, kind);
  return use;
}

let R_AT = new Int32Array(256); // for raise(): the place of each way in the second carer's head, plus 1
let R_ON = new Uint8Array(256); // and which ways the first carer knows
/**
 * A child takes on what the two who bring it up know. Each way that either carer knows is taken with the chance `chance` (0.8 in
 * the experiment), one throw a way; `only`, when given, says which ways are taught at all (for a band that teaches only what is in
 * use). A way that is taken comes as a telling: the carer's belief at the weight HEAD.told × HEAD.heed, pooled by weight when both
 * know it, as had from the carer, never done by the child. The child also takes the carers' mean for every kind of stuff they have
 * had to do with (what a unit is worth, the share of days of want, the worst known), for what a tick of time brings and for the
 * relief they are used to, each where the child holds nothing of its own yet and at the weight of a telling. It does not take what
 * they hold or use: `things`, `best`, `tool` and `top` come only through keep().
 * `b` is null for a child with one carer. Returns how many ways the child took.
 */
export function raise(child: Head, dice: Dice, day: number, a: Head, b: Head | null, chance: number, only?: (way: number) => boolean): number {
  if (day > child.day) age(child, day);
  const w = HEAD.told * HEAD.heed, bare = child.nWays === 0;
  let took = 0;
  if (w > 0 && a !== child && b !== child) {
    if (TABLE.length > R_AT.length) {
      R_AT = new Int32Array(TABLE.length * 2);
      R_ON = new Uint8Array(TABLE.length * 2);
    }
    if (b) for (let t = 0; t < b.nWays; t++) R_AT[b.way[t]] = t + 1;
    for (let t = 0; t < a.nWays; t++) {
      const id = a.way[t];
      R_ON[id] = 1;
      if (only !== undefined && !only(id)) continue;
      if (!(chance >= 1) && !(dice.next() < chance)) continue;
      let i = bare ? -1 : find(child, id);
      const fresh = i < 0;
      if (fresh) i = addWay(child, id, a.who);
      told(child, i, fresh, a, t, w);
      if (R_AT[id] !== 0) told(child, i, false, b!, R_AT[id] - 1, w);
      took++;
    }
    if (b) {
      for (let t = 0; t < b.nWays; t++) {
        const id = b.way[t];
        if (R_ON[id] !== 0) continue; // both know it: it had its throw
        if (only !== undefined && !only(id)) continue;
        if (!(chance >= 1) && !(dice.next() < chance)) continue;
        let i = bare ? -1 : find(child, id);
        const fresh = i < 0;
        if (fresh) i = addWay(child, id, b.who);
        told(child, i, fresh, b, t, w);
        took++;
      }
      for (let t = 0; t < b.nWays; t++) R_AT[b.way[t]] = 0;
    }
    for (let t = 0; t < a.nWays; t++) R_ON[a.way[t]] = 0;
  }
  // what the carers hold in general, as their mean
  const two = b !== null && b !== a;
  for (let turn = 0; turn < (two ? 2 : 1); turn++) {
    const x = turn === 0 ? a : b!, y = turn === 0 ? (two ? b! : null) : a;
    for (let c = 0; c < x.nKinds; c++) {
      const k = x.kind[c], o = y ? atKind(y, k) : -1;
      if (turn === 1 && o >= 0) continue; // done with the first carer
      const at = place(child, k), both = o >= 0;
      if (child.worth[at] === 0 && child.given[at] === 0) {
        child.worth[at] = both ? (x.worth[c] + y!.worth[o]) / 2 : x.worth[c];
        child.given[at] = x.given[c] !== 0 || (both && y!.given[o] !== 0) ? 1 : 0;
      }
      if (child.asked[at] === 0 && w > 0) {
        child.lack[at] = both ? (x.lack[c] + y!.lack[o]) / 2 : x.lack[c];
        child.worst[at] = both ? (x.worst[c] + y!.worst[o]) / 2 : x.worst[c];
        child.asked[at] = both ? 2 * w : w;
      }
    }
  }
  for (let j = 0; j < child.nNeeds; j++) {
    if (child.relief[j] > 0) continue;
    const ra = j < a.nNeeds ? a.relief[j] : 0, rb = two && j < b!.nNeeds ? b!.relief[j] : 0;
    child.relief[j] = ra > 0 && rb > 0 ? (ra + rb) / 2 : ra > 0 ? ra : rb;
  }
  if (child.spent === 0 && w > 0) {
    child.time = two ? (a.time + b!.time) / 2 : a.time;
    child.spent = w * (two ? (a.spent + b!.spent) / 2 : a.spent);
  }
  return took;
}

/**
 * For stage 4. How many days' use of a kind of stuff this person wants to have by them. 1, which is today's, for somebody who has
 * never wanted it in vain; more, the larger the share of days on which they wanted it and could not get it and the worse the worst
 * they have known for want of it. Both are learned in learn() and handed on in raise().
 * The reckoning: one more day's use is kept by while the chance of needing it times what going without costs is more than what
 * keeping it costs. The chance of needing the n-th day beyond today's is that supply fails n days running, which is the share of
 * days of want to the power n. Going without costs the worst they have known for want of it. Keeping a unit by costs HEAD.hold of
 * what a unit is worth to them. So it is 1 + ln(worst / (HEAD.hold × worth)) / ln(1 / share), and never more than a year's use.
 * It answers 1 for stuff they hold no worth for or never wanted in vain with their needs known, because then there is nothing to
 * reckon with. It takes a unit for a day's use, which stage 4 has to mend along with HEAD.hold. Nobody calls this in the first round.
 */
export function keepBy(h: Head, kind: number): number {
  const c = atKind(h, kind);
  if (c < 0) return 1;
  const q = h.lack[c], worth = h.worth[c], worst = h.worst[c];
  if (!(q > 0) || !(worth > 0) || !(worst > HEAD.hold * worth)) return 1;
  if (q >= 1) return h.year;
  const days = 1 + Math.log(worst / (HEAD.hold * worth)) / Math.log(1 / q);
  return days < h.year ? days : h.year;
}

/**
 * The caller's own account of what one unit of a thing held is worth to this person, in the unit of drive(): for what pays later
 * and cannot be learned from what one act brings at once. In the first round that is a place at work, worth what a day with it has
 * brought more than a day without, times the days such a place has usually lasted them. Sets the worth of that kind, giving it a
 * place if it has none, and marks it as given, so that learn() leaves it alone and leaves it out of what a tick of time brings.
 * The last call stands. Returns nothing.
 */
export function setWorth(h: Head, kind: number, worth: number): void {
  const c = place(h, kind);
  h.worth[c] = worth;
  h.given[c] = 1;
}

/**
 * What an outcome is worth to this person, as one number in the unit of drive():
 *     came × (fall + stuff) − ticks × time
 * It is the sum of choose() without the doubt, so it measures what a doing brought (an Outcome from the caller) and what a way is
 * believed to bring (a Row of list()) with one yardstick. With levels and weights, fall is how far drive() would fall from those
 * levels. Without them, each rise of a need counts at the relief the person is used to, which does not depend on the moment.
 * Changes nothing.
 */
export function pays(h: Head, out: Outcome, levels?: Levels | null, weights?: Levels | null): number {
  const lv = levels && weights ? levels : null, n = out.kinds.length < out.amounts.length ? out.kinds.length : out.amounts.length;
  return (out.came > 0 ? out.came * brought(h, out.kinds, out.amounts, n, lv, lv !== null ? weights! : null) : 0) - out.ticks * (h.time > 0 ? h.time : 0);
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

/** Where a way stands in this head: its place in the lists `way` to `outAt`, or -1 when they do not know it. */
export function at(h: Head, way: number): number {
  return find(h, way);
}

/** Where a kind of stuff stands in this head: its place in the lists `kind` to `vain`, or -1 when they never had to do with it. */
export function atKind(h: Head, kind: number): number {
  for (let i = 0; i < h.nKinds; i++) if (h.kind[i] === kind) return i;
  return -1;
}

/** Whether keep() has taken this kind of stuff: whether the person has it by them or in use. */
export function holds(h: Head, kind: number): boolean {
  for (let i = 0; i < h.nThings; i++) if (h.things[i] === kind) return true;
  return false;
}

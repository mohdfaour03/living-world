// The bands of the invention experiment, rebuilt on the head (src/sim/lore.ts). Bands with bare hands, apart from the world.
//   node scripts/bands.ts <kind> <out.json> [bands] [years] [name] [from] [key=value ...]      then      node scripts/bands.ts report out*.json
// One band, three ways of keeping what its people know and of picking what they try:
//   plain  the band of scripts/invent.ts (branch open-invention) as it was. The same name gives the same band as rounds three and
//          four did, so this is the yardstick, and it stands in for the head while the bodies of lore.ts are empty.
//   old    the old way of picking a deed and a thing, with everything a person knows kept in the head.
//   head   the head's own search: a way they know with one thing changed.
// What nature answers is src/sim/matter.ts in all three, unchanged, the known fault included. Nothing in the world reads this file.
// key=value sets any switch of How below (raised=0.4, n=200, tell=0), a strength of the head (tries=2, heed=0.5), or lore=<file> for
// another file with the head's names.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEEDS, LAND, NATURE, NEEDS, cost, make, type Need, type Thing } from '../src/sim/matter.ts';
import { RNG, hashSeed } from '../src/sim/rng.ts';
import type * as lore from '../src/sim/lore.ts';

export type Lore = typeof lore;
export interface How {
  /** Where a person's knowledge is kept and how they pick what to try: see the top of the file. */
  on: 'plain' | 'old' | 'head';
  /** People in the band. */
  n: number;
  /** Old search: a deed that has worked for you comes to mind sooner. */
  analogy: boolean;
  /** People tell each other what they have done, and not only let others see what they use (the old switch `show`). */
  tell: boolean;
  /** What is lacked shapes what is tried. */
  need: boolean;
  /** Head search: a thing is the likelier to be tried the more it is like what the deed has done something to before. */
  likeness: boolean;
  /** A hotter fire makes a harder pot; people like what is beautiful (the two additions of round two). */
  firing: boolean; looks: boolean;
  death: boolean;
  /** The chance with which a child takes each thing its two carers know; 0 for children who start with nothing. */
  raised: number;
  /** Children are taught only what the two use, and what goes into it. */
  useful: boolean;
  /** With the head: children are taught every way in the two heads, also what was tried in vain or only heard of. Without it, as
   *  in the old band, they are taught what the two have by them. */
  all: boolean;
  /** How often people tinker, against the guess of once in fifty days. */
  rate: number;
  /** Raw stuff this band's land lacks. */
  without: string[];
  /** With the head: only the old list of eleven properties can make a thing odd, in place of all of them. */
  mark: boolean;
}
// Round three's and four's `raised` is the base: firing, looks, need, analogy, showing, death, children raised at 0.8.
const BASE: How = { on: 'head', n: 50, analogy: true, tell: true, need: true, likeness: true, firing: true, looks: true, death: true, raised: 0.8, useful: false, all: false, rate: 1, without: [], mark: false };
export const KINDS: Record<string, Partial<How>> = {
  plain: { on: 'plain' }, old: { on: 'old' }, head: {},
  nolikeness: { likeness: false }, // tries are not guided by what a deed has done something to before
  notelling: { tell: false }, // nobody tells anybody anything; people still see what others use, and children are still raised
  noneed: { need: false }, // tries without regard to what is lacked
  teachall: { all: true }, // children take every way their carers know, what does not work included: the head's rule read plainly
};

// Everything below down to MARK is set by hand, and all of it is from scripts/invent.ts unless it says otherwise. None has a source.
const YEAR = 48; // days in a year, as in the towns
const GROWN = 14, OLDEST = 50, LAST = 60; // a band begins with people of 14 to 49; a child joins at 14; nobody passes 60
const DIES = (age: number) => (age > 40 ? 0.03 : 0.01); // GUESS: the chance of dying in a year
const CARER = 30; // GUESS: those who bring up a child are 30 or more, where there are any
const BESIDE = 0.1; // GUESS: the chance in a day of working beside somebody
const TOLD = 0.5; // GUESS: then, the chance that they tell something of all they know, and not just let what they use be seen
const TINKER = 0.02; // GUESS: the chance in a day of trying something
const OWN = 0.4, WHOLE = 0.5; // GUESS, old search: how often one works on what one uses for the need, and then on it and not on a part
const FAILED = 1; // GUESS, mine: the hours a try takes that gives nothing. The materials file says hours only for what succeeds.
/** How much of a thing's doing is enough. The whole of what need means in a band, where nobody is hungry or cold: a table. */
const ENOUGH: Record<Need, number> = { cut: 1, dig: 1, hold: 1, warm: 1, food: 1000, look: 1 };
/** Old band: the properties in which a thing can be beyond anything seen. */
const MARK = ['strong', 'edge', 'temp', 'fuel', 'reach', 'wall', 'air', 'hollow', 'point', 'coal', 'shine'] as const;

/** The steps to metal, whether or not anybody kept or wanted the result. */
const STEPS: [string, (x: Thing) => boolean][] = [['charcoal', (x) => !!x.coal && !x.temp], ['charcoal fire', (x) => !!x.coal && !!x.temp], ['1,100 degrees', (x) => x.temp >= 1100 && !!x.coal], ['1,250 degrees', (x) => x.temp >= 1250 && !!x.coal], ['copper', (x) => x.name.startsWith('metal from') && x.mohs === 3], ['iron', (x) => x.name.startsWith('metal from') && x.mohs === 4.5]];
const isCoal = (x: Thing) => !!x.coal && !!x.temp && !x.wall, isWall = (x: Thing) => !!x.wall && !x.temp;
const weighted = <T>(r: RNG, v: readonly T[], w: number[]): T => { let q = r.next() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < v.length; i++) if ((q -= w[i]) <= 0) return v[i]; return v[v.length - 1]; };
const rules = (h: How) => { NATURE.firing = h.firing; const needs = (Object.keys(NEEDS) as Need[]).filter((n) => h.looks || n !== 'look'), deeds = Object.keys(DEEDS).filter((d) => h.looks || d !== 'pierce'); return { needs, deeds, wild: Object.values(LAND).filter((t) => !h.without.includes(t.key)), crowd: 1 + h.n / 100 }; };
const tally = () => ({ tries: 0, nothing: 0, again: 0, dropped: 0, known: 0, people: 0, coal: 0, wall: 0, both: 0, ways: 0, undone: 0, nogood: 0 });
export interface Band { seed: string; first: [number, string, string, number][]; curve: number[][]; steps: Record<string, { made: number; year: number; kept: number }>; way: ReturnType<typeof tally> }

/** The band of scripts/invent.ts, line for line where the dice are thrown, so that a name gives the band it gave then. */
function plainBand(seed: string, h: How, years: number): Band {
  interface Mind { age: number; knows: Map<string, Thing>; top: Record<string, number>; wins: Record<string, number>; best: Record<Need, number>; with: Partial<Record<Need, Thing>> }
  const r = new RNG(hashSeed(seed)), { needs, deeds, wild, crowd } = rules(h), mark = MARK.filter((k) => h.looks || k !== 'shine');
  const worth = (m: Mind, n: Need, x: Thing) => (n === 'food' ? (x.kcal ? x.kcal / cost(x, m.best, crowd) : 0) : NEEDS[n](x));
  /** Takes a thing into use for whatever it does better than what one has. */
  const weigh = (m: Mind, x: Thing): Need[] => needs.filter((n) => { const v = worth(m, n, x); if (v <= m.best[n] * 1.03) return false; m.best[n] = v; m.with[n] = x; return true; });
  const keep = (m: Mind, x: Thing) => { m.knows.set(x.key, x); for (const k of mark) m.top[k] = Math.max(m.top[k] ?? 0, x[k]); if (!x.wild) { const d = x.key.slice(0, x.key.indexOf('(')); m.wins[d] = (m.wins[d] ?? 0) + 1; } };
  const born = (age: number) => { const m: Mind = { age, knows: new Map(), top: {}, wins: {}, best: { cut: 0, dig: 0, hold: 0, warm: 0, food: 0, look: 0 }, with: {} }; for (const t of wild) { keep(m, t); weigh(m, t); } return m; };
  const learn = (m: Mind, x: Thing) => { for (const p of [...x.from, ...x.used]) if (!m.knows.has(p.key)) return void learn(m, p); keep(m, x); weigh(m, x); };
  const behind = (x: Thing, s: Set<Thing>) => { if (!s.has(x)) { s.add(x); for (const p of [...x.from, ...x.used]) behind(p, s); } return s; };
  /** Somebody of 14, brought up by two of the others. */
  const child = (gone: Mind) => {
    const m = born(GROWN); if (!h.raised) return m;
    const could = all.filter((o) => o !== gone && o.age >= CARER), old = could.length ? could : all.filter((o) => o !== gone), taught = new Set<Thing>();
    for (let k = 0; k < 2; k++) { const o = r.pick(old); if (h.useful) for (const x of Object.values(o.with)) behind(x, taught); else for (const x of o.knows.values()) taught.add(x); }
    for (const x of [...taught].filter((x) => !x.wild).sort((p, q) => p.depth - q.depth)) if (r.chance(h.raised) && [...x.from, ...x.used].every((p) => m.knows.has(p.key))) { keep(m, x); weigh(m, x); }
    return m;
  };
  const all: Mind[] = Array.from({ length: h.n }, () => born(r.int(GROWN, OLDEST))), first = new Map<string, [number, string, string, number]>(), curve: number[][] = [], steps: Band['steps'] = {}, way = tally();
  for (let day = 0; day < years * YEAR; day++) {
    for (let i = 0; i < h.n; i++) {
      const m = all[i];
      if (h.death && day % YEAR === 0 && (++m.age > LAST || r.chance(DIES(m.age)))) { all[i] = child(m); continue; }
      if (r.chance(BESIDE)) { // works beside somebody (never the last of the band: a slip of the old script, kept so that the bands are the same)
        const o = all[r.int(0, h.n - 1)], u = h.tell && r.chance(TOLD) ? [...o.knows.values()] : Object.values(o.with), x = u.length ? r.pick(u) : null;
        if (x && !m.knows.has(x.key)) learn(m, x);
      }
      if (!r.chance(TINKER * h.rate)) continue;
      // tinkers with what one uses for whatever is missed most, or with whatever lies about
      const n = weighted(r, needs, needs.map((k) => (h.need ? 1 / (1 + m.best[k] / ENOUGH[k]) : 1)));
      const have = [...m.knows.values()];
      way.tries++; way.known += have.length;
      const cur = m.with[n], a = cur && r.chance(OWN) ? (r.chance(WHOLE) || !cur.from.length ? cur : r.pick(cur.from)) : r.pick(have);
      const x = make(h.analogy ? weighted(r, deeds, deeds.map((d) => 1 + (m.wins[d] ?? 0))) : r.pick(deeds), a, r.pick(have));
      if (!x) { way.nothing++; continue; }
      if (m.knows.has(x.key)) { way.again++; continue; }
      const at = STEPS.filter((q) => q[1](x)).map((q) => (steps[q[0]] ??= { made: 0, year: Math.floor(day / YEAR), kept: 0 })); for (const e of at) e.made++;
      const odd = mark.some((k) => x[k] > (m.top[k] ?? 0) * 1.05), use = weigh(m, x);
      if (!use.length && !odd) { way.dropped++; continue; }
      keep(m, x); for (const e of at) e.kept++;
      if (use.length && !first.has(x.name)) first.set(x.name, [Math.floor(day / YEAR), x.name, use.join('+'), x.depth]);
    }
    if (day % 480 === 0) for (const m of all) { let c = false, w = false; for (const x of m.knows.values()) { c ||= isCoal(x); w ||= isWall(x); } way.people++; way.coal += +c; way.wall += +w; way.both += +(c && w); }
    if ((day + 1) % 4800 === 0) curve.push(needs.map((k) => all.reduce((a, m) => a + m.best[k], 0) / h.n));
  }
  return { seed, first: [...first.values()], curve, steps, way };
}

// With the head, a thing is a kind of stuff and making it is a way: a deed, the thing worked on and the thing worked with. Kinds are
// numbered as they are first met in this process, and one recipe is one kind, as in the old band.
const THING: Thing[] = [], KIND = new Map<Thing, number>(), WAY: number[] = [], MADE = new Map<number, Thing | null>(), DEED = Object.keys(DEEDS);
const kindOf = (x: Thing): number => { let k = KIND.get(x); if (k === undefined) { k = THING.length; KIND.set(x, k); THING.push(x); WAY.push(-1); } return k; };
const first = Object.values(LAND)[0] as unknown as Record<string, unknown>;
const PROPS: Record<string, Float64Array[]> = {}; // the properties of each kind, kept, because the head asks for them at every try
/** What a thing is: every number the materials file gives it, but not how it was made. 23 for the old file. */
const ALL = Object.keys(first).filter((k) => typeof first[k] === 'number' && k !== 'hours' && k !== 'depth') as (keyof Thing)[];

/** Whether the head is there yet: every body the band needs does something. While lore.ts is as published, none does. */
export function built(L: Lore): boolean {
  const d = L.dice(1), a = L.born(0, 1, YEAR, 1), b = L.born(1, 1, YEAR, 1), w = L.intern(0, 0, 0, 0), out = { came: 1, ticks: 1, kinds: [0], amounts: [1] };
  if (L.keep(a, 0, [1], [1], true) < 0) return false;
  L.learn(a, 0, w, out, null, null);
  if (L.at(a, w) < 0 || L.tell(a, d, 1, false) !== w) return false;
  L.hear(b, 0, a, w);
  if (L.at(b, w) < 0 || L.raise(L.born(2, 1, YEAR, 1), d, 0, a, null, 1) !== 1) return false;
  for (let i = 0; i < 200; i++) if (L.vary(a, d, 0, { rate: 1 / L.HEAD.tries, options: (_w, slot) => (slot === L.SLOT.part ? null : [0, 1, 2]) }) >= 0) return true;
  return false;
}

/** The same band with every person's knowledge in a head. `old` keeps the old way of picking a deed and a thing; all else is one code. */
function headBand(L: Lore, seed: string, h: How, years: number): Band {
  interface Member { age: number; h: lore.Head }
  const dice = L.dice(seed), { needs, deeds, wild, crowd } = rules(h), J = needs.length, FOOD = needs.indexOf('food'), CUT = needs.indexOf('cut'), DIG = needs.indexOf('dig');
  const P = (h.mark ? [...MARK] : ALL).filter((k) => h.looks || k !== 'shine'), deedIds = Int32Array.from(deeds, (d) => DEED.indexOf(d)), ones = new Float64Array(J).fill(1);
  const props = (PROPS[P.join()] ??= []), propsOf = (k: number) => (props[k] ??= Float64Array.from(P, (p) => THING[k][p] as number));
  const serves = new Float64Array(J), kit = { cut: 0, dig: 0 }, levels = new Float64Array(J), was = new Float64Array(J), out: lore.Outcome = { came: 1, ticks: 0, kinds: [], amounts: [] };
  /** What a thing does for each need, in the materials file's own measure; food for an hour of work with this person's tools. */
  const servesOf = (hd: lore.Head, x: Thing) => { kit.cut = hd.best[CUT]; kit.dig = hd.best[DIG]; for (let j = 0; j < J; j++) serves[j] = j === FOOD ? (x.kcal ? x.kcal / cost(x, kit, crowd) : 0) : NEEDS[needs[j]](x); return serves; };
  /** How well each need is met, 0 to 1: what one's thing does against the table of what is enough. 1 less the old band's weight. */
  const levelsOf = (hd: lore.Head, into: Float64Array) => { for (let j = 0; j < J; j++) into[j] = hd.best[j] / (hd.best[j] + ENOUGH[needs[j]]); return into; };
  /** What a way makes, as nature answers: null for nothing. */
  const made = (w: number): Thing | null => { let x = MADE.get(w); if (x === undefined) { const q = L.way(w); x = make(DEED[q.deed], THING[q.what], THING[q.with]); MADE.set(w, x); if (x && WAY[kindOf(x)] < 0) WAY[kindOf(x)] = w; } return x; };
  const parts = (x: Thing) => [...x.from, ...x.used];
  /** What came of making a thing: one of it, less what went into it, and the rise of every need it was taken into use for. */
  const came = (hd: lore.Head, x: Thing, use: number) => {
    out.came = 1; out.ticks = x.hours; out.kinds.length = out.amounts.length = 0;
    out.kinds.push(kindOf(x)); out.amounts.push(1);
    for (const p of x.from) { out.kinds.push(kindOf(p)); out.amounts.push(-1); }
    levelsOf(hd, levels);
    for (let j = 0; j < J; j++) if ((use >> j) & 1) { out.kinds.push(L.need(j)); out.amounts.push(levels[j] - was[j]); }
    return out;
  };
  let who = 0, day = 0;
  const born = (age: number): Member => { const hd = L.born(who++, J, YEAR, P.length); for (const t of wild) L.keep(hd, kindOf(t), propsOf(kindOf(t)), servesOf(hd, t), true); return { age, h: hd }; };
  /** Makes a thing beside somebody who has it. It is kept whatever it does, and having made it once they can show it in turn. */
  const take = (m: Member, x: Thing) => { const k = kindOf(x); levelsOf(m.h, was); const use = L.keep(m.h, k, propsOf(k), servesOf(m.h, x), true); L.learn(m.h, day, WAY[k], came(m.h, x, Math.max(use, 0)), h.need ? was : null, h.need ? ones : null); };
  /** Works beside somebody. They tell one thing of all they have done, or one of the things they use is seen. */
  const beside = (m: Member, o: Member) => {
    if (o === m) return;
    const told = h.tell && dice.chance(TOLD);
    let w = -1;
    if (told) w = L.tell(o.h, dice, 1, false);
    else { let n = 0; for (let j = 0; j < J; j++) if (o.h.tool[j] >= 0) n++; if (n) { let q = dice.int(0, n); for (let j = 0; j < J; j++) if (o.h.tool[j] >= 0 && q-- === 0) w = WAY[o.h.tool[j]]; } }
    if (w < 0) return; // nothing to tell, or what is seen lies about anyway
    if (told) L.hear(m.h, day, o.h, w);
    let x = made(w);
    if (!x || !L.holds(o.h, kindOf(x)) || L.holds(m.h, kindOf(x))) return; // 'I tried this, it is no good', or they have it already
    // nobody is shown a thing before what it is made of: the first part of it they lack comes first, as in the old band
    for (let p; (p = parts(x).find((q) => !L.holds(m.h, kindOf(q)))); ) x = p;
    if (WAY[kindOf(x)] !== w) { w = WAY[kindOf(x)]; if (told) L.hear(m.h, day, o.h, w); }
    if (!told) L.see(m.h, day, w, came(m.h, x, 0), null, null, o.h.who);
    take(m, x);
  };
  const behind = (x: Thing, s: Set<Thing>) => { if (!s.has(x)) { s.add(x); for (const p of parts(x)) behind(p, s); } return s; };
  /** Somebody of 14, brought up by two of the others. The head says which of their ways the child takes; what those make is then made beside them. */
  const child = (gone: Member): Member => {
    const m = born(GROWN); if (!h.raised) return m;
    const could = all.filter((o) => o !== gone && o.age >= CARER), old = could.length ? could : all.filter((o) => o !== gone), a = dice.pick(old), b = dice.pick(old), used = new Set<Thing>();
    if (h.useful) for (const o of [a, b]) for (let j = 0; j < J; j++) if (o.h.tool[j] >= 0) behind(THING[o.h.tool[j]], used);
    // which ways are taught at all: what the two use and what goes into it, or what they have by them, or everything in their heads
    const taught = (w: number) => { const x = made(w); return !!x && (h.useful ? used.has(x) : L.holds(a.h, kindOf(x)) || L.holds(b.h, kindOf(x))); };
    L.raise(m.h, dice, day, a.h, b === a ? null : b.h, h.raised, h.useful || !h.all ? taught : undefined);
    const got: Thing[] = [];
    for (let i = 0; i < m.h.nWays; i++) { const x = made(m.h.way[i]); if (x && (L.holds(a.h, kindOf(x)) || L.holds(b.h, kindOf(x)))) got.push(x); }
    for (const x of got.sort((p, q) => p.depth - q.depth)) if (!L.holds(m.h, kindOf(x)) && parts(x).every((p) => L.holds(m.h, kindOf(p)))) take(m, x);
    return m;
  };
  const all: Member[] = Array.from({ length: h.n }, () => born(dice.int(GROWN, OLDEST))), first = new Map<string, [number, string, string, number]>(), curve: number[][] = [], steps: Band['steps'] = {}, way = tally();
  /** The old way of picking: the need missed most, what one uses for it or a part of that, a deed that has worked before, any thing as the tool. */
  const pick = (m: Member): number => {
    const hd = m.h, n = weighted(dice, needs, needs.map((k, j) => (h.need ? 1 / (1 + hd.best[j] / ENOUGH[k]) : 1))), j = needs.indexOf(n), any = () => THING[hd.things[dice.int(0, hd.nThings)]];
    const cur = hd.tool[j] >= 0 ? THING[hd.tool[j]] : null, a = cur && dice.chance(OWN) ? (dice.chance(WHOLE) || !cur.from.length ? cur : dice.pick(cur.from)) : any();
    const wins = new Array<number>(DEED.length).fill(0);
    if (h.analogy) for (let i = 0; i < hd.nThings; i++) { const w = WAY[hd.things[i]]; if (w >= 0) wins[L.way(w).deed]++; }
    const deed = h.analogy ? weighted(dice, deeds, deeds.map((d) => 1 + wins[DEED.indexOf(d)])) : dice.pick(deeds);
    return L.intern(DEED.indexOf(deed), kindOf(a), kindOf(any()), 0);
  };
  /** The head's way of picking. It is asked only on a day of tinkering, and then says itself whether anything is tried. */
  let cur = all[0].h;
  const vary: lore.Vary = { rate: 1 / L.HEAD.tries, options: (_w, slot) => (slot === L.SLOT.deed ? deedIds : slot === L.SLOT.part ? null : cur.things.subarray(0, cur.nThings)), props: h.likeness ? propsOf : null, levels: null, weights: null };
  /** One try: what nature answers, whether it is kept, and what the head is told came of it. 'Tried, no good' is told to it as well. */
  const attempt = (m: Member, w: number) => {
    const hd = m.h, x = made(w), nil = () => { out.came = 0; out.ticks = x ? x.hours : FAILED; out.kinds.length = out.amounts.length = 0; L.learn(hd, day, w, out, h.need ? levelsOf(hd, was) : null, h.need ? ones : null); };
    way.tries++; way.known += hd.nThings;
    if (!x) { way.nothing++; return nil(); }
    const k = kindOf(x);
    if (L.holds(hd, k)) { way.again++; return; }
    const at = STEPS.filter((q) => q[1](x)).map((q) => (steps[q[0]] ??= { made: 0, year: Math.floor(day / YEAR), kept: 0 })); for (const e of at) e.made++;
    levelsOf(hd, was);
    const use = L.keep(hd, k, propsOf(k), servesOf(hd, x));
    if (use < 0) { way.dropped++; return nil(); }
    for (const e of at) e.kept++;
    L.learn(hd, day, w, came(hd, x, use), h.need ? was : null, h.need ? ones : null);
    if (use > 0 && !first.has(x.name)) first.set(x.name, [Math.floor(day / YEAR), x.name, needs.filter((_, j) => (use >> j) & 1).join('+'), x.depth]);
  };
  const often = Math.min(1, TINKER * h.rate * (h.on === 'head' ? L.HEAD.tries : 1));
  for (day = 0; day < years * YEAR; day++) {
    for (let i = 0; i < h.n; i++) {
      const m = all[i];
      if (h.death && day % YEAR === 0 && (++m.age > LAST || dice.chance(DIES(m.age)))) { all[i] = child(m); continue; }
      if (dice.chance(BESIDE)) beside(m, all[dice.int(0, h.n)]);
      if (!dice.chance(often)) continue;
      if (h.on === 'old') attempt(m, pick(m));
      else { // the day's throw is made here, so the head is asked once in fifty days and not every day; it multiplies by its own strength
        cur = m.h; vary.levels = h.need ? levelsOf(m.h, levels) : null; vary.weights = h.need ? ones : null;
        const w = L.vary(m.h, dice, day, vary);
        if (w >= 0) attempt(m, w);
      }
    }
    if (day % 480 === 0) for (const m of all) {
      let c = false, w = false;
      for (let i = 0; i < m.h.nThings; i++) { const x = THING[m.h.things[i]]; c ||= isCoal(x); w ||= isWall(x); }
      way.people++; way.coal += +c; way.wall += +w; way.both += +(c && w); way.ways += m.h.nWays;
      for (let i = 0; i < m.h.nWays; i++) { if (!m.h.times[i]) way.undone++; const x = made(m.h.way[i]); if (!x || !L.holds(m.h, kindOf(x))) way.nogood++; }
    }
    if ((day + 1) % 4800 === 0) curve.push(needs.map((_, j) => all.reduce((a, m) => a + m.h.best[j], 0) / h.n));
  }
  return { seed, first: [...first.values()], curve, steps, way };
}

/** One band. With the bodies of lore.ts still empty, `old` is run as `plain` and says so in what it returns; `head` cannot be run. */
export function band(L: Lore | null, seed: string, how: Partial<How>, years: number): Band & { on: How['on'] } {
  const h = { ...BASE, ...how }, on = h.on !== 'plain' && L && built(L) ? h.on : h.on === 'head' ? null : 'plain';
  if (!on) throw new Error('the head has no bodies yet (src/sim/lore.ts is as published): only plain and old can be run, and old runs as plain');
  return { ...(on === 'plain' ? plainBand(seed, h, years) : headBand(L!, seed, { ...h, on }, years)), on };
}

/** The switches of a kind, as the report wants them beside its bands. */
export const switches = (kind: string): How => ({ ...BASE, ...KINDS[kind] });
export interface File { kind: string; years: number; on: string; how: How; guesses: Record<string, number> | null; bands: Band[] }
const LOOK: [string, RegExp][] = [['fire', /^(\w+ )*fire/], ['cooked food', /^cooked/], ['tool on handle', / on /], ['sewn clothes', /^sewn/], ['fired pot', /fired .*pot/], ['sown grain', /sown/], ['beads', /^beads/], ['metal', /metal/]];
/** What the files show, one line a kind. Files of one kind are bands of one run and are put together. Files of the old script are read too. */
export function report(files: File[]): string {
  const by = new Map<string, File>(), out: string[] = [];
  for (const f of files) {
    f.on ??= 'plain'; f.how ??= { ...BASE, on: 'plain', looks: !/plain|both|firing/.test(f.kind) }; f.guesses ??= null; const g = by.get(f.kind); if (!g) by.set(f.kind, { ...f, bands: [...f.bands] }); else { if (g.years !== f.years || g.on !== f.on) throw new Error(`${f.kind}: files of different runs`); g.bands.push(...f.bands); } }
  const F = [...by.values()], pad = (s: string | number, n = 15) => String(s).padStart(n), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1), name = (f: File) => f.kind.padEnd(22);
  const year = (b: Band, x: RegExp) => Math.min(...b.first.filter((f) => x.test(f[1])).map((f) => f[0])), late = (b: Band, y: number) => b.first.filter((f) => f[0] >= y / 2).length;
  // the range in which the true share lies 19 times in 20, from this many bands [Wilson 1927]
  const range = (k: number, n: number) => { const p = k / n, z = 1.96, m = (p + (z * z) / (2 * n)) / (1 + (z * z) / n), s = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n); return `${Math.round(100 * Math.max(0, m - s))} to ${Math.round(100 * Math.min(1, m + s))}`; };
  out.push('BANDS: ' + F.map((f) => `${f.kind} ${f.bands.length} of ${f.years} years${f.on === f.how.on ? '' : ` (RUN AS ${f.on.toUpperCase()}: the head had no bodies)`}`).join(', '));
  out.push('', 'PUT TO USE AT LEAST ONCE, % of bands', ' '.repeat(22) + LOOK.map((l) => pad(l[0])).join('') + '  useful things, first half, second half, deepest');
  for (const f of F) out.push(name(f) + LOOK.map(([, x]) => pad(Math.round(100 * mean(f.bands.map((b) => +Number.isFinite(year(b, x))))))).join('') + `  ${pad(mean(f.bands.map((b) => b.first.length - late(b, f.years))).toFixed(1), 24)} ${pad(mean(f.bands.map((b) => late(b, f.years))).toFixed(1), 12)} ${pad(mean(f.bands.map((b) => Math.max(0, ...b.first.map((q) => q[3])))).toFixed(1), 8)}`);
  out.push('', 'STEPS TO METAL, % of bands that ever made it (and % that kept it)', ' '.repeat(22) + STEPS.map((q) => pad(q[0], 16)).join(''));
  for (const f of F) out.push(name(f) + STEPS.map(([n]) => pad(`${Math.round(100 * mean(f.bands.map((b) => +!!b.steps[n])))} (${Math.round(100 * mean(f.bands.map((b) => +!!b.steps[n]?.kept)))})`, 16)).join(''));
  out.push('', 'TRIES, per band', ' '.repeat(22) + ['tries', 'nothing %', 'not kept %', 'had it %', 'kept %', 'things held', 'know coal %', 'know wall %', 'know both %', 'ways a head', 'never done %', 'no good %'].map((q) => pad(q, 13)).join(''));
  for (const f of F) { const t = (q: keyof Band['way']) => mean(f.bands.map((b) => b.way[q] ?? 0)), old = f.bands[0].way.dropped === undefined, pc = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) : '-'); out.push(name(f) + [t('tries').toFixed(0), pc(t('nothing'), t('tries')), old ? '-' : pc(t('dropped'), t('tries')), pc(t('again'), t('tries')), old ? '-' : pc(t('tries') - t('nothing') - t('dropped') - t('again'), t('tries')), (t('known') / t('tries')).toFixed(1), pc(t('coal'), t('people')), pc(t('wall'), t('people')), pc(t('both'), t('people')), f.on === 'plain' ? '-' : (t('ways') / t('people')).toFixed(0), f.on === 'plain' ? '-' : pc(t('undone'), t('ways')), f.on === 'plain' ? '-' : pc(t('nogood'), t('ways'))].map((q) => pad(q, 13)).join('')); }
  out.push('', 'METAL PUT TO USE: bands, % of bands (and the range for that share), middle year of the first, % of those where the first use was looks alone');
  for (const f of F) { const m = f.bands.map((b) => b.first.filter((q) => /metal/.test(q[1])).sort((p, q) => p[0] - q[0])[0]).filter(Boolean), y = m.map((q) => q[0]).sort((p, q) => p - q); out.push(name(f) + pad(`${m.length} of ${f.bands.length}`, 12) + pad(Math.round((100 * m.length) / f.bands.length), 6) + pad(`(${range(m.length, f.bands.length)})`, 12) + pad(y.length ? y[y.length >> 1] : '-', 8) + pad(m.length ? Math.round((100 * m.filter((q) => q[2] === 'look').length) / m.length) : '-', 8)); }
  if (F.some((f) => f.years >= 2000)) {
    out.push('', 'NEW USEFUL THINGS in each 1,000 years, mean of bands');
    for (const f of F) out.push(name(f) + Array.from({ length: f.years / 1000 }, (_, i) => pad(mean(f.bands.map((b) => b.first.filter((q) => Math.floor(q[0] / 1000) === i).length)).toFixed(1), 7)).join(''));
    out.push('', 'METAL IN USE by the end of each 1,000 years, % of bands');
    for (const f of F) out.push(name(f) + Array.from({ length: f.years / 1000 }, (_, i) => pad(Math.round(100 * mean(f.bands.map((b) => +b.first.some((q) => /metal/.test(q[1]) && q[0] < (i + 1) * 1000)))), 7)).join(''));
  }
  out.push('', 'AT THE END, mean of everybody (food in kcal for an hour of work)');
  for (const f of F) { const needs = (Object.keys(NEEDS) as Need[]).filter((n) => f.how.looks || n !== 'look'); out.push(name(f) + needs.map((n, i) => pad(`${n} ${mean(f.bands.map((b) => b.curve.at(-1)?.[i] ?? 0)).toFixed(n === 'food' ? 0 : 2)}`, 11)).join('')); }
  const orders = (f: File) => { const o = f.bands.map((b) => LOOK.map(([n, x]) => [year(b, x), n] as const).filter((q) => Number.isFinite(q[0])).sort((p, q) => p[0] - q[0]).map((q) => q[1]).join(' > ')), c = new Map<string, number>(); for (const s of o) c.set(s, (c.get(s) ?? 0) + 1); return `${c.size} different orders in ${o.length} bands, the commonest in ${Math.max(...c.values())}`; };
  out.push('', 'ORDER OF DISCOVERY'); for (const f of F) out.push(name(f) + orders(f));
  const g = F.find((f) => f.guesses); if (g) out.push('', 'THE GUESSED NUMBERS OF THE HEAD in these runs: ' + F.filter((f) => f.guesses).map((f) => `${f.kind}: tries ${f.guesses!.tries}, heed ${f.guesses!.heed}`).join('; '));
  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [kind, ...rest] = process.argv.slice(2), plainArgs = rest.filter((q) => !q.includes('=')), set = Object.fromEntries(rest.filter((q) => q.includes('=')).map((q) => [q.slice(0, q.indexOf('=')), q.slice(q.indexOf('=') + 1)]));
  if (kind === 'report') console.log(report(rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as File)));
  else if (!KINDS[kind] || !plainArgs[0]) { console.error(`node scripts/bands.ts <${Object.keys(KINDS).join(' | ')}> <out.json> [bands] [years] [name] [from] [key=value ...]`); process.exitCode = 2; } else {
    const bands = Number(plainArgs[1] ?? 40), years = Number(plainArgs[2] ?? 1000), from = Number(plainArgs[4] ?? 0), how: How = { ...BASE, ...KINDS[kind] }, sets: string[] = [];
    const L = how.on === 'plain' ? null : ((await import(pathToFileURL(resolve(set.lore ?? 'src/sim/lore.ts')).href)) as Lore), H = (L?.HEAD ?? {}) as Record<string, number>, own = how as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(set)) {
      if (k === 'lore') continue;
      if (k in H) H[k] = Number(v); // a strength of the head, set before the run
      else if (k in own) own[k] = typeof own[k] === 'boolean' ? v !== '0' && v !== 'false' : typeof own[k] === 'number' ? Number(v) : Array.isArray(own[k]) ? v.split(',') : v;
      else throw new Error(`no switch called ${k}`);
      sets.push(`${k}=${v}`);
    }
    const ready = !L || built(L), all = Array.from({ length: bands }, (_, i) => band(L, `${plainArgs[3] ?? 'band'}-${i + from}`, how, years)), on = all[0]?.on ?? how.on;
    if (!ready) console.error(`THE HEAD HAS NO BODIES YET (${set.lore ?? 'src/sim/lore.ts'} is as published): these bands ran as plain, the old band as it was.`);
    writeFileSync(plainArgs[0], JSON.stringify({ kind: [kind, ...sets].join(' '), years, on, how, guesses: on === 'plain' ? null : { ...H }, bands: all.map(({ on: _on, ...b }) => b) }));
  }
}

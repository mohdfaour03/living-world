// Sixth exam: sealed. Written on 23 December 2026 by an outside examiner who had read only types.ts, world.ts, exam5.ts and the
// question titles of exams 1-4, and who fixed every band below before running any world.
//   node scripts/exam6.ts run <out.json> <seed> [years,towns,people]
//   node scripts/exam6.ts mark <out.json...>
//   node scripts/exam6.ts count <out.json...>     sample sizes only, no effects and no marks
// Figures marked * are from memory of the literature. The rest were seen on 23 December 2026 in the paper itself (marked "text")
// or in search summaries of it (marked "summary").
//
// THE BANDS, AND WHY (pass; part). Too few cases prints NOT MEASURED, which is neither a pass nor a fail.
//  1 A friend's friend is a friend. Transitivity 0.26 in 75 Karnataka villages where chance gives about 1/15 (text); Hadza 0.16-0.17 for
//    campmates, 0.41 for gifts, under 0.01 at random (text). Kin and spouses are left out here, which lowers it, and a small dense town has a
//    high floor, so the yardstick is the clustering expected from the same numbers of friends dealt at random (configuration model).
//    Pass transitivity 0.12-0.55 and at least 1.6 times chance; part at least 0.08 and 1.25 times. Random friendship gives 1.0 times.
//    At least 2000 connected triples from 10 town years.
//  2 Death doubles its rate every so many years of adult age. Doubling time 6-10 years in the best data on foragers and horticulturalists,
//    7-8 in other human populations (text); pre-industrial Europe perhaps up to 10*. Fitted over ages 40-79, which takes out age make-up.
//    Pass 6-12 years; part 5-16. A flat risk gives infinity. At least 150 deaths, with 50 person-years in 6 of the 8 age groups.
//  3 Few births outside marriage, but not none. France 1.3% in 1750, Sweden 2.4%, England 3.3% rising to 5-6% by 1815; Austria 14.7% in
//    1891 (summary). A mother widowed or parted within the last 0.8 year counts as married. Pass 1-10%; part 0.4-20%. At least 250 births.
//  4 SHOULD NOT BE THERE: the old are not unhappier, though their health is worse. US well-being rises after 50; it is flat with age in
//    sub-Saharan Africa and falls in Latin America and the former Soviet bloc (summary). People of 65+ against 30-54, in sd of mood within
//    town and year, nothing else held constant. Pass -0.20 to +0.45; part -0.45 to +0.70. At least 60 different people on each side.
//  5 SHOULD NOT BE THERE: husband and wife do not grow alike. No increase in similarity over 20 years (Caspi et al. 1992), nor with length
//    of marriage in 1296 couples (Humbad et al. 2010) (summary). The same couples at the wedding and 6 years on; likeness in values is 1 less the
//    ratio of their squared distance to that of random men and women of the town that day. Pass a change of -0.12 to +0.10; part -0.22
//    to +0.20. At least 50 couples.
//  6 SHOULD NOT BE THERE: retirement. Men of 65+ in the labour force: 76.6% in 1850, 78% in 1880, 18% in 1990 (summary). Pass 50-92% at work
//    and at least 0.60 of the rate at 35-54; part 30-97%. At least 100 person-years and 25 different men of 65+.
//  7 Farmers' sons farm. They were about five times likelier to be farmers than other men's sons (Blau & Duncan 1967, summary of a citation);
//    in the 19th century farm entry was open in the US and closed in Britain (summary), so the band is wide. Mantel-Haenszel odds ratio within towns,
//    son at 22-35, father's last known trade. Pass 2-25; part 1.4-60. No inheritance gives 1. At least 100 sons, 25 of them of
//    farm fathers, 25 of others, 25 farming and 25 not.
//  8 Illness goes round the house. Household secondary attack 3-38% for influenza (text of abstract), 2-8% in a milder season, and living with
//    a case raises risk up to 4.5-fold (summary). Contacts are followed 7 days and matched with neighbours of the same age class in homes without a case.
//    Pass 3-40% and 1.8 to 20 times the neighbours' risk; part 1-60% and at least 1.3 times. At least 300 contacts, 20 falling ill.
//  9 Contentment is a half-fixed trait: its correlation with itself fades with the years. About 0.60, 0.50 and 0.35 over 2, 5 and 10 years
//    (Schimmack & Oishi 2005, summary); five-year means 0.51 across 17 years, and stability falls with the interval (Fujita & Diener 2005, text). A year's
//    average here is a better measure than one answer, so the band reaches higher. Pass 0.40-0.80 at 1 year, 0.15-0.55 at 8-10 and
//    a fall of at least 0.08; part 0.25-0.90, 0.05-0.70 and any fall. At least 300 pairs a year apart, and 60 people seen 8-10 years apart.
// 10 A creed is handed down when both parents hold it. 80% of those raised by two Protestants and 62% by two Catholics stay; of those from
//    mixed homes 48% follow the mother and 28% the father (text). A creed that fills the town would pass by chance, so what counts is the
//    gain over the creed's share of the town, as a part of the possible gain: about 0.5-0.6 in those figures*. Pass 0.30-0.95 and more
//    than in mixed homes; part at least 0.12. At least 60 children of one-creed homes and 25 of mixed ones, aged 20-23.
import { readFileSync, writeFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import { HELD_BACK, without } from '../src/sim/rules.ts';
import type { Person } from '../src/sim/types.ts';

interface Raw {
  seed: string;
  net: [number, number, number][]; // town years: connected triples, closed ones, closed ones expected by chance
  old: Record<string, [number, number]>; // five-year age group: person-years, deaths
  births: [number, number]; // all, outside marriage
  mood: [number, number, number, number, number][]; // town-year, person, year, mean mood, age
  couples: [number, number, number, number][]; // at the wedding: squared distance, expected; six years on: the same
  work: Record<'mid' | 'old', [number, number, number]>; // man-years, at work, different men
  sons: [number, number, number][]; // town, father on a farm, son on a farm
  home: [number, number, number, number]; // contacts, fell ill, neighbours, fell ill
  creed: [number, number, number][]; // one-creed home?, child holds the parent's creed, share of the town holding it
}
interface Info {
  key: number;
  seen: number;
  age: number; // when last seen
  partner: Person | null;
  lastMarried: number;
  farm: number; // last trade: 1 farm, 0 other, -1 none known
  ill: Map<string, number>; // illness: day it last began
  now: string;
  mood: [number, number];
  creedDone: boolean;
  son: [number, number, number] | null;
}
interface Pending { until: number; from: number; name: string; contacts: Person[]; others: Person[] }
const YEAR = 48;
const SETTLE = 2; // years left out while the world finds its feet
const APART = 6; // years from the wedding to the second look
const FOLLOW = 7; // days a contact is followed
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
function corr(x: number[], y: number[]) { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return b && c ? a / Math.sqrt(b * c) : 0; }
const here = (p: Person) => p.alive && p.gone === '';

function run(out: string, seed: string, years: number, towns: number, population: number) {
  without(...HELD_BACK); // the world that is marked is the one people play
  const R = new Realm({ seed, towns, population });
  type Town = (typeof R.towns)[number];
  const raw: Raw = { seed, net: [], old: {}, births: [0, 0], mood: [], couples: [], work: { mid: [0, 0, 0], old: [0, 0, 0] }, sons: [], home: [0, 0, 0, 0], creed: [] };
  const info = new Map<Person, Info>(), active = new Set<Person>();
  const counted = { mid: new Set<Person>(), old: new Set<Person>() };
  const weddings: { s: Town; a: Person; b: Person; day: number; d: [number, number] }[] = [];
  let pending: Pending[] = [];
  let nextKey = 0, townYear = 0, draw = 12345;
  // the examiner's own dice, so that looking does not disturb the world
  const pick = (n: number) => { draw = (draw * 1103515245 + 12345) % 2147483648; return Math.floor((draw / 2147483648) * n); };
  const add = (p: Person, day: number) => {
    const i: Info = { key: nextKey++, seen: day, age: 0, partner: null, lastMarried: -999, farm: -1, ill: new Map(), now: p.sick ? p.sick.name : '', mood: [0, 0], creedDone: false, son: null };
    info.set(p, i); active.add(p);
    return i;
  };
  const spouse = (s: Town, p: Person) => (p.married && p.partnerId >= 0 ? s.people[p.partnerId] ?? null : null);
  for (const s of R.towns) for (const p of s.living) if (here(p)) { const i = add(p, 0); i.age = s.age(p); i.partner = spouse(s, p); }
  /** Squared distance in values between two people, and what two random adults of either sex would show in the same town that day. */
  const distance = (s: Town, a: Person, b: Person): [number, number] | null => {
    const F = s.living.filter((p) => here(p) && s.age(p) >= 18 && p.sex === 'f'), M = s.living.filter((p) => here(p) && s.age(p) >= 18 && p.sex === 'm');
    if (F.length < 12 || M.length < 12) return null;
    let d = 0, e = 0;
    for (let k = 0; k < a.v.length; k++) {
      const f = F.map((p) => p.v[k]), m = M.map((p) => p.v[k]), mf = mean(f), mm = mean(m);
      const vf = mean(f.map((x) => (x - mf) ** 2)), vm = mean(m.map((x) => (x - mm) ** 2)), all = (vf + vm) / 2;
      if (!(all > 1e-9)) continue;
      d += (a.v[k] - b.v[k]) ** 2 / all; e += (vf + vm + (mf - mm) ** 2) / all;
    }
    return e > 0 ? [d, e] : null;
  };
  const kin = (p: Person, o: Person) => p.parents.includes(o.id) || o.parents.includes(p.id) || p.parents.some((q) => o.parents.includes(q)) || p.partnerId === o.id || o.partnerId === p.id;

  for (let day = 1; day <= years * YEAR; day++) {
    const settled = day > SETTLE * YEAR;
    for (let tick = 0; tick < 144; tick++) {
      R.step();
      if (tick % 24 === 0) for (const s of R.towns) {
        const fresh: Person[] = [];
        for (const p of s.living) {
          const i = info.get(p);
          if (!i || !here(p)) continue;
          const now = p.sick && p.sick.shed > 0 ? p.sick.name : '';
          if (now && now !== i.now) { fresh.push(p); }
          i.now = now;
        }
        if (fresh.length) {
          const homes = new Map<number, Person[]>();
          for (const p of s.living) if (here(p) && p.homeId >= 0 && !p.away && info.has(p)) { const h = homes.get(p.homeId); if (h) h.push(p); else homes.set(p.homeId, [p]); }
          const had = (q: Person, name: string) => { const i = info.get(q)!; return i.now === name || day - (i.ill.get(name) ?? -999) <= 10; };
          for (const p of fresh) {
            const name = info.get(p)!.now, H = homes.get(p.homeId);
            if (!settled || !H || H.length < 2 || !H.includes(p) || day + FOLLOW > years * YEAR) continue;
            const rest = H.filter((q) => q !== p);
            if (rest.some((q) => had(q, name))) continue; // the first case in the house only
            const contacts = rest.filter((q) => !q.sick), others: Person[] = [];
            if (!contacts.length) continue;
            const clean = [...homes.entries()].filter(([h, L]) => h !== p.homeId && !L.some((q) => had(q, name))).flatMap(([, L]) => L).filter((q) => !q.sick);
            for (const c of contacts) {
              const young = s.age(c) < 15, pool = clean.filter((q) => (s.age(q) < 15) === young);
              for (let k = 0; k < 4 && pool.length; k++) others.push(pool[pick(pool.length)]);
            }
            pending.push({ from: day, until: day + FOLLOW, name, contacts, others });
          }
          for (const p of fresh) { const i = info.get(p)!; i.ill.set(i.now, day + tick / 144); }
        }
      }
      // four looks spread evenly over the day, so that the hour cannot matter
      if (tick % 36 === 0 && day % 4 === 0 && settled) for (const s of R.towns) for (const p of s.living) { const i = info.get(p); if (i && here(p) && !p.away) { i.mood[0]++; i.mood[1] += p.mood; } }
    }
    if (pending.length) {
      const due = pending.filter((e) => day >= e.until);
      if (due.length) pending = pending.filter((e) => day < e.until);
      for (const e of due) {
        const fell = (q: Person) => { const d = info.get(q)?.ill.get(e.name); return d !== undefined && d >= e.from ? 1 : 0; };
        for (const q of e.contacts) { raw.home[0]++; raw.home[1] += fell(q); }
        for (const q of e.others) { raw.home[2]++; raw.home[3] += fell(q); }
      }
    }
    for (const s of R.towns) {
      const newborn: Person[] = [];
      for (const p of s.living) if (here(p) && !info.has(p)) {
        const mum = p.parents.map((k) => s.people[k]).find((q) => q && q.sex === 'f');
        const born = s.age(p) < 0.25 && !!mum && info.has(mum) && info.get(mum)!.seen < day;
        const i = add(p, day);
        if (born) newborn.push(p);
        else i.partner = spouse(s, p);
      }
      if (settled) {
        const mums = new Set<Person>(); // twins are one birth
        for (const p of newborn) mums.add(p.parents.map((k) => s.people[k]).find((q) => q && q.sex === 'f')!);
        for (const m of mums) { raw.births[0]++; if (!m.married && day - info.get(m)!.lastMarried > 0.8 * YEAR) raw.births[1]++; }
      }
      for (const p of s.living) {
        const i = info.get(p);
        if (!i || !here(p)) continue;
        const age = (i.age = s.age(p)), o = spouse(s, p);
        if (p.married) i.lastMarried = day;
        if (o && i.partner !== o && p.sex === 'f' && o.sex === 'm' && settled) {
          const j = info.get(o);
          if (j && i.seen < day && j.seen < day) { const d = distance(s, p, o); if (d) weddings.push({ s, a: p, b: o, day, d }); }
        }
        i.partner = o;
        if (!settled) continue;
        if (age >= 40 && age < 80) (raw.old[String(Math.floor(age / 5) * 5)] ??= [0, 0])[0] += 1 / YEAR;
        const g = p.sex === 'm' ? (age >= 65 ? 'old' : age >= 35 && age < 55 ? 'mid' : '') : '';
        if (g) {
          const w = raw.work[g];
          w[0] += 1 / YEAR;
          if (p.jobId >= 0 || p.owner) w[1] += 1 / YEAR;
          if (!counted[g].has(p)) { counted[g].add(p); w[2]++; }
        }
        if (p.jobId >= 0 && day % 4 === 0) { const b = s.world.buildings[p.jobId]; if (b) i.farm = b.type === 'farm' ? 1 : 0; }
      }
    }
    for (const w of weddings) if (day === w.day + APART * YEAR && here(w.a) && here(w.b) && w.a.married && w.a.partnerId === w.b.id && w.b.partnerId === w.a.id) {
      const d = distance(w.s, w.a, w.b);
      if (d) raw.couples.push([w.d[0], w.d[1], d[0], d[1]]);
    }
    for (const p of active) if (!here(p)) {
      active.delete(p);
      const a = info.get(p)!.age;
      if (settled && p.gone !== 'left' && a >= 40 && a < 80) (raw.old[String(Math.floor(a / 5) * 5)] ??= [0, 0])[1]++;
    }
    if (day % YEAR === 0 && settled) R.towns.forEach((s, town) => {
      townYear++;
      const A = s.living.filter((p) => here(p) && info.has(p) && s.age(p) >= 16);
      // friendships between adults who are neither kin nor spouses, named by either side
      const near = new Map<Person, Set<Person>>(A.map((p) => [p, new Set<Person>()]));
      for (const p of A) for (const [k, l] of p.rels) {
        const o = s.people[k];
        if (!l.friend || !o || o === p || !near.has(o) || kin(p, o)) continue;
        near.get(p)!.add(o); near.get(o)!.add(p);
      }
      let triples = 0, closed = 0, k1 = 0, k2 = 0;
      for (const L of near.values()) {
        const N = [...L], k = N.length;
        k1 += k; k2 += k * k; triples += (k * (k - 1)) / 2;
        for (let x = 0; x < k; x++) for (let y = x + 1; y < k; y++) if (near.get(N[x])!.has(N[y])) closed++;
      }
      if (triples > 0 && A.length >= 25) { const n = A.length; k1 /= n; k2 /= n; raw.net.push([triples, closed, triples * Math.min(1, (k2 - k1) ** 2 / (n * k1 ** 3))]); }
      const G = A.filter((p) => s.age(p) >= 18);
      for (const p of G) {
        const i = info.get(p)!, age = s.age(p);
        if (i.mood[0] >= 16) raw.mood.push([townYear, i.key, day / YEAR, Math.round(1e4 * (i.mood[1] / i.mood[0])) / 1e4, Math.round(10 * age) / 10]);
        const P = p.parents.map((k) => s.people[k]).filter((q) => q);
        if (p.sex === 'm' && age >= 22 && age < 36 && i.farm >= 0) {
          const f = P.find((q) => q.sex === 'm'), j = f && info.get(f);
          if (j && j.farm >= 0) i.son = [town, j.farm, i.farm]; // the latest look counts, once for each son
        }
        if (!i.creedDone && age >= 20 && age < 24 && P.length === 2) {
          i.creedDone = true;
          const [c, d] = [P[0].creed, P[1].creed];
          const share = (v: number) => { const O = G.filter((q) => q !== p && !P.includes(q)); return O.length ? O.filter((q) => q.creed === v).length / O.length : 0; };
          if (c >= 0 && c === d) raw.creed.push([1, p.creed === c ? 1 : 0, share(c)]);
          else for (const v of [c, d]) if (v >= 0) raw.creed.push([0, p.creed === v ? 1 : 0, share(v)]);
        }
      }
      for (const p of s.living) { const i = info.get(p); if (i) i.mood = [0, 0]; }
    });
  }
  for (const i of info.values()) if (i.son) raw.sons.push(i.son);
  writeFileSync(out, JSON.stringify(raw));
}
/** log rate = a + b * age, by maximum likelihood for Poisson counts. */
function gompertz(g: [number, number, number][]) {
  const D = g.reduce((a, e) => a + e[2], 0), Y = g.reduce((a, e) => a + e[1], 0);
  let a = Math.log(D / Y), b = 0;
  for (let k = 0; k < 200; k++) {
    let u = 0, v = 0, aa = 0, ab = 0, bb = 0;
    for (const [x, y, d] of g) { const t = x - 60, m = y * Math.exp(a + b * t); u += d - m; v += (d - m) * t; aa += m; ab += m * t; bb += m * t * t; }
    const det = aa * bb - ab * ab;
    if (!(det > 0)) return NaN;
    const da = (bb * u - ab * v) / det, db = (aa * v - ab * u) / det, f = Math.min(1, 0.05 / Math.max(1e-12, Math.abs(db)), 1 / Math.max(1e-12, Math.abs(da)));
    a += f * da; b += f * db;
    if (Math.abs(da) + Math.abs(db) < 1e-10) break;
  }
  return b;
}

type Mark = 'pass' | 'part' | 'fail';
const tally: Record<string, number> = { pass: 0, part: 0, fail: 0, none: 0 };
const say = (name: string, real: string, src: string, got: string, m: Mark) => { tally[m]++; console.log(`${m.toUpperCase().padEnd(4)} ${name}\n       real: ${real}\n       from: ${src}\n       here: ${got}`); };
const none = (name: string, why: string) => { tally.none++; console.log(`NOT MEASURED ${name}\n       ${why}`); };
const band = (v: number, a: [number, number], b: [number, number]): Mark => (v >= a[0] && v <= a[1] ? 'pass' : v >= b[0] && v <= b[1] ? 'part' : 'fail');
const within = (v: number, a: number, b: number) => v >= a && v <= b;

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'run') { const [y, t, n] = (rest[2] ?? '20,5,150').split(',').map(Number); run(rest[0], rest[1], y, t, n); }
else if (mode === 'mark' || mode === 'count') {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Raw);
  const sum = (f: (w: Raw) => number[] | undefined, n: number) => W.reduce((a, w) => { const e = f(w); return e ? a.map((v, k) => v + e[k]) : a; }, new Array<number>(n).fill(0));
  const net = W.flatMap((w) => w.net), T = sum((w) => w.net.reduce((a, e) => a.map((v, k) => v + e[k]), [0, 0, 0]), 3);
  const ages = [40, 45, 50, 55, 60, 65, 70, 75].map((a) => [a + 2.5, ...sum((w) => w.old[a], 2)] as [number, number, number]);
  const usable = ages.filter((e) => e[1] >= 50), deaths = usable.reduce((a, e) => a + e[2], 0);
  const births = sum((w) => w.births, 2), cp = W.flatMap((w) => w.couples);
  const mid = sum((w) => w.work.mid, 3), old = sum((w) => w.work.old, 3);
  const sons = W.flatMap((w, k) => w.sons.map((e) => [k * 100 + e[0], e[1], e[2]])), home = sum((w) => w.home, 4);
  const creed = W.flatMap((w) => w.creed), one = creed.filter((e) => e[0] === 1), mixed = creed.filter((e) => e[0] === 0);
  // mood as a score within town and year, so that no town's or year's luck counts
  const groups = new Map<number, number[][]>();
  W.forEach((w, k) => { for (const e of w.mood) { const g = k * 1e6 + e[0], row = [k * 1e6 + e[1], e[2], e[3], e[4]]; const L = groups.get(g); if (L) L.push(row); else groups.set(g, [row]); } });
  const Z: { id: number; year: number; z: number; age: number }[] = [];
  for (const g of groups.values()) {
    if (g.length < 15) continue;
    const m = mean(g.map((r) => r[2])), sd = Math.sqrt(mean(g.map((r) => (r[2] - m) ** 2)));
    if (sd > 0) for (const r of g) Z.push({ id: r[0], year: r[1], z: (r[2] - m) / sd, age: r[3] });
  }
  const aged = Z.filter((e) => e.age >= 65), middle = Z.filter((e) => e.age >= 30 && e.age < 55), heads = (a: { id: number }[]) => new Set(a.map((e) => e.id)).size;
  const byId = new Map<number, Map<number, number>>();
  for (const e of Z) { const m = byId.get(e.id); if (m) m.set(e.year, e.z); else byId.set(e.id, new Map([[e.year, e.z]])); }
  const lag = (from: number, to: number) => { const x: number[] = [], y: number[] = [], who = new Set<number>(); for (const [id, m] of byId) for (const [t, z] of m) for (let k = from; k <= to; k++) { const v = m.get(t + k); if (v !== undefined) { x.push(z); y.push(v); who.add(id); } } return { x, y, n: who.size }; };
  const near = lag(1, 1), far = lag(8, 10);
  const farmDads = sons.filter((e) => e[1]).length, farmSons = sons.filter((e) => e[2]).length;
  console.log(`${W.length} worlds: ${W.map((w) => w.seed).join(', ')}\n`);
  if (mode === 'count') {
    const r = (v: number) => Math.round(v);
    console.log(`Q1 ${net.length} town years (need 10), ${T[0]} triples (need 2000)`);
    console.log(`Q2 ${deaths} (need 150), ${usable.length} groups usable (need 6 of 8), exposure ${r(ages.reduce((a, e) => a + e[1], 0))}`);
    console.log(`Q3 ${births[0]} (need 250)`);
    console.log(`Q4 ${heads(aged)}, ${heads(middle)} (need 60 each)`);
    console.log(`Q5 ${cp.length} (need 50)`);
    console.log(`Q6 exposure ${r(old[0])} (need 100), ${old[2]} (need 25); ${r(mid[0])}`);
    console.log(`Q7 ${sons.length} (need 100); smallest margin ${Math.min(farmDads, sons.length - farmDads, farmSons, sons.length - farmSons)} (need 25)`);
    console.log(`Q8 ${home[0]} (need 300) and ${home[2]}; events pooled over both groups ${home[1] + home[3]} (need 20 in the first)`);
    console.log(`Q9 ${near.x.length} (need 300), ${far.n} (need 60)`);
    console.log(`Q10 ${one.length} (need 60), ${mixed.length} (need 25)`);
  } else {
    let name = 'The friends of a friend are friends';
    if (net.length < 10 || T[0] < 2000) none(name, `${net.length} town years (10 needed), ${T[0]} triples (2000 needed)`);
    else {
      const v = T[1] / T[0], x = T[1] / T[2];
      say(name, 'transitivity 0.26 in 75 Indian villages where chance gives about 0.07; Hadza 0.16-0.17 for campmates and 0.41 for gifts, under 0.01 at random', 'Banerjee, Chandrasekhar, Duflo & Jackson 2013, supplement, https://web.stanford.edu/~arungc/BCDJ.SM.pdf ; Apicella et al. 2012, https://escholarship.org/content/qt2jf1k700/qt2jf1k700.pdf', `transitivity ${v.toFixed(2)} among unrelated adults, ${x.toFixed(2)} times chance for the same numbers of friends (${net.length} town years)`, v >= 0.12 && v <= 0.55 && x >= 1.6 ? 'pass' : v >= 0.08 && x >= 1.25 ? 'part' : 'fail');
    }

    name = 'The risk of death doubles with every seven to ten years of age';
    if (usable.length < 6 || deaths < 150) none(name, `${deaths} deaths at 40-79 (150 needed), ${usable.length} age groups with 50 person-years (6 needed)`);
    else {
      const b = gompertz(usable), v = b > 0 ? Math.log(2) / b : Infinity;
      say(name, 'doubling time 6-10 years among foragers and horticulturalists, 7-8 in other populations', 'Gurven & Kaplan 2007, https://gurven.anth.ucsb.edu/sites/secure.lsit.ucsb.edu.anth.d7_gurven/files/sitefiles/papers/GurvenKaplan2007pdr.pdf', `doubling time ${v.toFixed(1)} years over ages 40-79; deaths per 100 a year by five-year group ${usable.map((e) => ((100 * e[2]) / e[1]).toFixed(1)).join(', ')} (${deaths} deaths)`, band(v, [6, 12], [5, 16]));
    }

    name = 'A few births outside marriage, not many and not none';
    if (births[0] < 250) none(name, `${births[0]} births, 250 needed`);
    else { const v = births[1] / births[0]; say(name, 'France 1.3% in 1750, Sweden 2.4%, England 3.3%, rising to 4-6% after 1800; Austria 14.7% in 1891', 'https://ehne.fr/en/encyclopedia/themes/gender-and-europe/demographic-transition-sexual-revolutions/unions-and-nonmarital-births ; https://hccda.ada.edu.au/Individual_Census_Tables/VIC/1891/census_01/tables/VIC-1891-census_01-03_139-1.html', `${(100 * v).toFixed(1)}% of ${births[0]} births`, band(v, [0.01, 0.1], [0.004, 0.2])); }

    name = 'The old are not unhappier (should NOT be there)';
    if (heads(aged) < 60 || heads(middle) < 60) none(name, `${heads(aged)} people of 65+ and ${heads(middle)} of 30-54, 60 of each needed`);
    else { const v = mean(aged.map((e) => e.z)) - mean(middle.map((e) => e.z)); say(name, 'well-being rises after 50 in the US and is flat with age in sub-Saharan Africa, though it falls in Latin America', 'Stone et al. 2010, https://pmc.ncbi.nlm.nih.gov/articles/PMC2890490 ; Steptoe, Deaton & Stone 2015, https://pmc.ncbi.nlm.nih.gov/articles/PMC4339610', `65+ stand ${v >= 0 ? '+' : ''}${v.toFixed(2)} sd of mood from those of 30-54 in the same town and year (${heads(aged)} and ${heads(middle)} people)`, band(v, [-0.2, 0.45], [-0.45, 0.7])); }

    name = 'Husband and wife do not grow alike (should NOT be there)';
    if (cp.length < 50) none(name, `${cp.length} couples seen at the wedding and ${APART} years on, 50 needed`);
    else {
      const like = (k: number) => 1 - cp.reduce((a, e) => a + e[k], 0) / cp.reduce((a, e) => a + e[k + 1], 0), a = like(0), b = like(2), v = b - a;
      say(name, 'no growth in likeness over 20 years, nor with length of marriage in 1296 couples; couples are alike because they chose so', 'Caspi, Herbener & Ozer 1992, https://scholars.duke.edu/publication/688387 ; Humbad et al. 2010, https://pmc.ncbi.nlm.nih.gov/articles/PMC2992433', `likeness in values ${a.toFixed(2)} at the wedding, ${b.toFixed(2)} ${APART} years on; change ${v >= 0 ? '+' : ''}${v.toFixed(2)} (${cp.length} couples)`, band(v, [-0.12, 0.1], [-0.22, 0.2]));
    }

    name = 'Old men do not retire (retirement should NOT be there)';
    if (old[0] < 100 || old[2] < 25 || mid[0] < 100) none(name, `${old[0].toFixed(0)} person-years of ${old[2]} men of 65+; 100 and 25 needed`);
    else { const a = old[1] / old[0], b = mid[1] / mid[0], m = band(a, [0.5, 0.92], [0.3, 0.97]); say(name, '76.6% of men of 65+ were in the labour force in 1850 and 78% in 1880, against 18% in 1990', 'Costa 1998 and Moen 1987 in https://eh.net/encyclopedia/economic-history-of-retirement-in-the-united-states/', `at work: men of 65+ ${(100 * a).toFixed(0)}%, of 35-54 ${(100 * b).toFixed(0)}% (${old[2]} old men)`, m === 'pass' && a < 0.6 * b ? 'part' : m); }

    name = "Farmers' sons farm";
    if (sons.length < 100 || Math.min(farmDads, sons.length - farmDads, farmSons, sons.length - farmSons) < 25) none(name, `${sons.length} sons (100 needed); of farm fathers ${farmDads}, farming ${farmSons} (25 needed on each side)`);
    else {
      const cells = new Map<number, number[]>();
      for (const [t, f, c] of sons) { const e = cells.get(t) ?? [0, 0, 0, 0]; e[(f ? 0 : 2) + (c ? 0 : 1)]++; cells.set(t, e); }
      let up = 0, down = 0;
      for (const e of cells.values()) { const n = e[0] + e[1] + e[2] + e[3]; up += (e[0] * e[3]) / n; down += (e[1] * e[2]) / n; }
      const v = down ? up / down : Infinity, pct = (d: number) => { const L = sons.filter((e) => e[1] === d); return ((100 * L.filter((e) => e[2]).length) / L.length).toFixed(0); };
      say(name, "farmers' sons about five times likelier than others to farm (Blau & Duncan 1967*); 19th-century farming open to outsiders in the US, much less so in Britain", 'Xie & Killewald 2013, https://pmc.ncbi.nlm.nih.gov/articles/PMC3747841 ; Long & Ferrie, https://www.nber.org/papers/w11253', `on a farm: ${pct(1)}% of farm hands' and farmers' sons, ${pct(0)}% of others; odds ratio within towns ${v.toFixed(2)} (${sons.length} sons)`, band(v, [2, 25], [1.4, 60]));
    }

    name = 'Illness goes round the house';
    if (home[0] < 300 || home[1] < 20) none(name, `${home[0]} contacts (300 needed), ${home[1]} of them falling ill (20 needed)`);
    else { const a = home[1] / home[0], b = home[3] / home[2], x = b ? a / b : Infinity; say(name, 'household secondary attack of influenza 3-38%; living with a case raises the risk by up to 350%', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3367058 ; Tsang et al. 2016, https://pmc.ncbi.nlm.nih.gov/articles/PMC4733423 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC9293304', `the same illness within ${FOLLOW} days: ${(100 * a).toFixed(1)}% of ${home[0]} living with a first case, ${(100 * b).toFixed(1)}% of neighbours of the same age class; ratio ${x.toFixed(2)}`, within(a, 0.03, 0.4) && within(x, 1.8, 20) ? 'pass' : within(a, 0.01, 0.6) && x >= 1.3 ? 'part' : 'fail'); }

    name = 'Contentment keeps to the person, less and less with the years';
    if (near.x.length < 300 || far.n < 60) none(name, `${near.x.length} pairs a year apart (300 needed), ${far.n} people seen 8-10 years apart (60 needed)`);
    else { const a = corr(near.x, near.y), b = corr(far.x, far.y); say(name, 'life satisfaction correlates with itself about 0.60, 0.50 and 0.35 over 2, 5 and 10 years; five-year means 0.51 across 17 years', 'Fujita & Diener 2005, https://scholarworks.iu.edu/iuswrrest/api/core/bitstreams/ff35a719-5f51-48ea-85b2-00e8121cc43e/content ; Schimmack & Oishi 2005 as cited in reviews*', `r ${a.toFixed(2)} a year apart, ${b.toFixed(2)} at 8-10 years (${far.n} people)`, within(a, 0.4, 0.8) && within(b, 0.15, 0.55) && a - b >= 0.08 ? 'pass' : within(a, 0.25, 0.9) && within(b, 0.05, 0.7) && a > b ? 'part' : 'fail'); }

    name = 'Two parents of one creed hand it down';
    if (one.length < 60 || mixed.length < 25) none(name, `${one.length} children of one-creed homes (60 needed), ${mixed.length} parent-child pairs in mixed homes (25 needed)`);
    else {
      const kept = (L: number[][]) => mean(L.map((e) => e[1])), gain = (L: number[][]) => { const e = mean(L.map((r) => r[2])); return e < 1 ? (kept(L) - e) / (1 - e) : 0; }, a = gain(one), b = gain(mixed);
      say(name, '80% of those raised by two Protestants and 62% by two Catholics keep the faith; of those from mixed homes 48% follow the mother, 28% the father', 'Pew 2016, https://www.pewresearch.org/religion/2016/10/26/one-in-five-u-s-adults-were-raised-in-interfaith-homes/', `kept by ${(100 * kept(one)).toFixed(0)}% of ${one.length} from one-creed homes, ${(100 * kept(mixed)).toFixed(0)}% per parent in mixed homes; gain over the town's share ${a.toFixed(2)} and ${b.toFixed(2)} of what was possible`, within(a, 0.3, 0.95) && a > b ? 'pass' : a >= 0.12 ? 'part' : 'fail');
    }

    console.log(`\n${tally.pass} pass, ${tally.part} part, ${tally.fail} fail, ${tally.none} not measured`);
  }
} else console.log('run <out.json> <seed> [years,towns,people] | mark <out.json...> | count <out.json...>');

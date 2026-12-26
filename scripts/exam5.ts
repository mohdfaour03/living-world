// Fifth exam: sealed. Written on 23 December 2026 by an outside examiner who had read only types.ts and exam3.ts,
// and who fixed every band below before seeing a single result (only sample counts were looked at, on one small world).
//   node scripts/exam5.ts run <out.json> <seed> [years,towns,people]
//   node scripts/exam5.ts mark <out.json...>
//   node scripts/exam5.ts count <out.json...>     sample sizes only, no effects and no marks
// Figures marked * are from memory of the literature; the others from abstracts and search summaries, not full texts.
//
// THE BANDS, AND WHY (pass; part). Too few cases prints NOT MEASURED, which is neither a pass nor a fail.
//  1 Friends of the same sex. Over 40% of all US confidant ties are cross-sex, kin and spouses included, so unrelated ties
//    are more segregated than that; 66% of adults say most of their close friends share their sex. Chance is 50%.
//    Pass 58-85% of ties between unrelated adults; part 54-92%. At least 200 ties, each counted from both ends and once a year.
//  2 Marital fertility by age. Without birth control the curve stays high and then drops: Henry's average is about 435, 407, 371, 298, 152, 22
//    per 1000 wives from 20-24 to 45-49*, so 35-39 stands at 0.69 of 20-24 and 45-49 at 0.05. Couples who stop early at a
//    target number give a much lower first ratio, a flat fertility gives 1. Pass 0.50-0.90 with 45-49 at most 0.25;
//    part 0.30-1.05. At least 60 wife-years in each group and 25 births at 20-24.
//  3 After an infant dies the next child comes sooner. Lactation stops, and parents replace. Reconstitutions put the
//    shortening at very roughly a quarter to a third where breastfeeding was long*, less where it was short, and some
//    doubt that it is large. Pass 0.50-0.92 of the usual interval; part 0.40-0.98. At least 20 intervals after a death.
//  4 Who falls ill. Acute infections are commonest in small children and fall with age (6.1 a year under one, 2.4 at 15-19;
//    lowest in the old), although it is the old who die of them. Pass: ages 1-9 fall ill 1.4 to 6 times as often as 25-59, and
//    60+ no more than 1.15 times as often as 25-59; part: children at least 1.15 times. At least 40 illnesses in each group.
//  5 Wealth is more unequal than income, everywhere it has been measured. Preindustrial income Gini about 0.45*, wealth
//    0.6-0.8. Pass: gap at least 0.10 with wealth Gini 0.50-0.92; part: gap at least 0.03. At least 20 town years.
//  6 Movers move again. The chance of leaving falls with time since arrival, among people of the same ages. Size disputed,
//    so the band is wide: pass 1.3 to 8 times the rate of the settled; part 1.05 to 15. At least 20 departures in each group.
//  7 SHOULD NOT BE THERE: parenthood does not make married people happier. Reviews find small gaps of either sign.
//    Pass within 0.15 sd; part within 0.30. At least 60 different people on each side, or noise alone would decide.
//  8 SHOULD NOT BE THERE: the outgoing do not marry the outgoing. Partner correlation in extraversion 0.08 (0.03-0.13), the
//    lowest of 22 traits. Pass -0.08 to 0.22 (two standard errors at 150 couples is 0.16); part -0.17 to 0.33. At least 150 couples.
//  9 Men drink harder. Men exceed women in heavy drinking in every country studied, by ratios of about 1.4 to 3 and more.
//    Pass 1.4-6; part 1.15-12. At least 25 heavy drinkers.
// 10 Protesters are not the poorest. Resources, not deprivation, separate those who protest; the rioters Rude traced were mostly in
//    work and often skilled. Mean wealth rank, where 0.50 is no difference: pass 0.42-0.70; part 0.34-0.80. At least 40 turnouts.
import { readFileSync, writeFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import { HELD_BACK, without } from '../src/sim/rules.ts';
import type { Building, Person } from '../src/sim/types.ts';

interface Raw {
  seed: string;
  ties: [number, number]; // between unrelated adults: all, same sex
  wives: Record<string, [number, number]>; // age group: wife-years, births
  gapsDead: number[]; // years to the next birth after an infant death
  gapsLived: number[];
  ill: Record<string, [number, number]>; // age group: person-years, new infections
  gini: [number, number, number][]; // households, wealth, income; one row per town and year
  leave: Record<'new' | 'settled', [number, number]>; // person-years, departures
  mood: [number, number, number, number, number, number][]; // town-year, person, mood, has a child at home age, age, wealth rank
  couples: [number, number][]; // extraversion of wife and husband at a wedding
  drink: Record<'f' | 'm', [number, number, number]>; // person-days, heavy person-days, different heavy drinkers
  protest: number[]; // wealth rank of each person turning out
}
interface Info {
  seen: number; // day first seen in this town
  start: boolean; // there when the world began
  born: boolean; // born in this town while watched
  bornDay: number;
  diedDay: number;
  partner: Person | null;
  wed: number;
  sick: string;
  protested: number;
  mood: [number, number];
  key: number;
}
const YEAR = 48;
const SETTLE = 2; // years left out while the world finds its feet
const FOLLOW = 4; // years a birth must be followed for the next one
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
function corr(x: number[], y: number[]) { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return b && c ? a / Math.sqrt(b * c) : 0; }
function gini(a: number[]) { const s = [...a].sort((x, y) => x - y), n = s.length, t = s.reduce((x, y) => x + y, 0); let k = 0; for (let i = 0; i < n; i++) k += (i + 1) * s[i]; return t > 0 ? (2 * k) / (n * t) - (n + 1) / n : 0; }
const here = (p: Person) => p.alive && p.gone === '';

function run(out: string, seed: string, years: number, towns: number, population: number) {
  without(...HELD_BACK); // the world that is marked is the one people play
  const R = new Realm({ seed, towns, population });
  const raw: Raw = {
    seed, ties: [0, 0], wives: {}, gapsDead: [], gapsLived: [], ill: {}, gini: [], leave: { new: [0, 0], settled: [0, 0] },
    mood: [], couples: [], drink: { f: [0, 0, 0], m: [0, 0, 0] }, protest: [],
  };
  const info = new Map<Person, Info>();
  const births = new Map<Person, { day: number; kids: Person[] }[]>();
  const heavy = new Set<Person>();
  let nextKey = 0, townYear = 0;
  const add = (p: Person, day: number, start: boolean, born: boolean) => {
    const i: Info = { seen: day, start, born, bornDay: day, diedDay: -1, partner: null, wed: -1, sick: p.sick ? p.sick.name : '', protested: -99, mood: [0, 0], key: nextKey++ };
    info.set(p, i);
    return i;
  };
  for (const s of R.towns) for (const p of s.living) if (here(p)) {
    const i = add(p, 0, true, false);
    if (p.married && p.partnerId >= 0) { i.partner = s.people[p.partnerId] ?? null; i.wed = 0; }
  }
  // cash in hand less debt, plus the till of any business owned; houses are left out, having no recorded price
  const wealthOf = (s: (typeof R.towns)[number]) => {
    const w = new Map<number, number>();
    for (const p of s.living) if (here(p)) w.set(p.id, p.money - p.debt);
    for (const k of ['farm', 'workshop', 'market', 'tavern'] as const) for (const b of (s.world.byType[k] ?? []) as Building[]) if (b.ownerId >= 0 && w.has(b.ownerId)) w.set(b.ownerId, w.get(b.ownerId)! + b.cash);
    return w;
  };
  const ranksOf = (s: (typeof R.towns)[number]) => {
    const w = wealthOf(s), A = s.living.filter((p) => here(p) && s.age(p) >= 18).sort((a, b) => w.get(a.id)! - w.get(b.id)!);
    return new Map(A.map((p, i) => [p, i / Math.max(1, A.length - 1)] as const));
  };
  for (let day = 1; day <= years * YEAR; day++) {
    const settled = day > SETTLE * YEAR;
    for (let tick = 0; tick < 144; tick++) {
      R.step();
      if (tick % 6 === 0 && settled) for (const s of R.towns) {
        let ranks: Map<Person, number> | null = null;
        for (const p of s.living) if (here(p) && p.act.kind === 'protest') {
          const i = info.get(p);
          if (!i) continue;
          if (day - i.protested > 6) { ranks ??= ranksOf(s); const r = ranks.get(p); if (r !== undefined) raw.protest.push(r); }
          i.protested = day; // one turnout, however many days it lasts
        }
      }
      if (tick % 24 === 0) for (const s of R.towns) for (const p of s.living) {
        const i = info.get(p);
        if (!i || !here(p)) continue;
        const now = p.sick ? p.sick.name : '';
        if (now && now !== i.sick && p.sick!.shed > 0 && settled) { const g = illAge(s.age(p)); if (g) (raw.ill[g] ??= [0, 0])[1]++; }
        i.sick = now;
      }
      // four looks spread evenly over the day, so that the hour cannot matter
      if (tick % 36 === 0 && day % 4 === 0 && settled) for (const s of R.towns) for (const p of s.living) { const i = info.get(p); if (i && here(p) && !p.away) { i.mood[0]++; i.mood[1] += p.mood; } }
    }
    for (const s of R.towns) {
      const newborn: Person[] = [];
      for (const p of s.living) if (here(p) && !info.has(p)) {
        const mum = p.parents.map((k) => s.people[k]).find((q) => q && q.sex === 'f');
        const born = s.age(p) < 0.25 && !!mum && info.has(mum) && info.get(mum)!.seen < day;
        const i = add(p, day, false, born);
        if (born) newborn.push(p);
        else if (p.married && p.partnerId >= 0) { i.partner = s.people[p.partnerId] ?? null; i.wed = day; }
      }
      for (const p of newborn) {
        const mum = p.parents.map((k) => s.people[k]).find((q) => q && q.sex === 'f')!;
        const list = births.get(mum) ?? [];
        births.set(mum, list);
        const last = list[list.length - 1];
        if (last && last.day === day) { last.kids.push(p); continue; } // twins are one birth
        list.push({ day, kids: [p] });
        const o = mum.partnerId >= 0 ? s.people[mum.partnerId] : null;
        if (settled && here(mum) && mum.married && o && o.sex === 'm') { const g = wifeAge(s.age(mum)); if (g) (raw.wives[g] ??= [0, 0])[1]++; }
      }
      for (const p of s.living) {
        const i = info.get(p);
        if (!i || !here(p)) continue;
        const age = s.age(p), o = p.partnerId >= 0 ? s.people[p.partnerId] : null;
        if (p.married && o) {
          if (i.partner !== o) {
            i.partner = o; i.wed = day;
            const j = info.get(o);
            if (p.sex === 'f' && o.sex === 'm' && j && i.seen < day && j.seen < day) raw.couples.push([p.t.extra, o.t.extra]);
          }
        } else { i.partner = null; i.wed = -1; }
        if (!settled) continue;
        if (p.sex === 'f' && p.married && o && o.sex === 'm' && here(o)) { const g = wifeAge(age); if (g) (raw.wives[g] ??= [0, 0])[0] += 1 / YEAR; }
        const g = illAge(age); if (g) (raw.ill[g] ??= [0, 0])[0] += 1 / YEAR;
        if (age >= 18) {
          const d = raw.drink[p.sex];
          d[0]++;
          if (p.drink > 0.5) { d[1]++; if (!heavy.has(p)) { heavy.add(p); d[2]++; } }
        }
        const r = stay(i, day, age); if (r) raw.leave[r][0] += 1 / YEAR;
      }
    }
    for (const [p, i] of info) {
      if (p.gone === 'dead' || (!p.alive && p.gone !== 'left')) { if (i.diedDay === -1) i.diedDay = day; }
      else if (p.gone === 'left' && i.diedDay === -1) {
        const s = R.towns.find((t) => t.people[p.id] === p);
        const r = settled && s ? stay(i, day, s.age(p)) : null;
        if (r) raw.leave[r][1]++;
        i.diedDay = -2; // gone, not dead
      }
    }
    if (day % YEAR === 0 && settled) for (const s of R.towns) {
      townYear++;
      const A = s.living.filter((p) => here(p) && s.age(p) >= 16);
      for (const p of A) for (const [k, l] of p.rels) {
        const o = s.people[k];
        if (!l.friend || !o || !here(o) || s.age(o) < 16 || p.partnerId === k || o.partnerId === p.id) continue;
        if (p.parents.includes(k) || p.children.includes(k) || o.parents.includes(p.id) || p.parents.some((q) => o.parents.includes(q))) continue;
        raw.ties[0]++; if (o.sex === p.sex) raw.ties[1]++;
      }
      const w = wealthOf(s), house = new Map<string, { m: number; y: number; old: Person }>();
      for (const p of s.living) if (here(p)) {
        const k = p.homeId >= 0 ? 'h' + p.homeId : 'p' + p.id, e = house.get(k);
        if (!e) house.set(k, { m: w.get(p.id)!, y: p.incomeLast, old: p });
        else { e.m += w.get(p.id)!; e.y += p.incomeLast; if (s.age(p) > s.age(e.old)) e.old = p; }
      }
      // newcomers have no full year of income to compare
      const H = [...house.values()].filter((e) => s.age(e.old) >= 18 && day - (info.get(e.old)?.seen ?? day) >= 1.9 * YEAR);
      if (H.length >= 15) raw.gini.push([H.length, gini(H.map((e) => Math.max(0, e.m))), gini(H.map((e) => Math.max(0, e.y)))]);
      const ranks = ranksOf(s);
      for (const p of A) {
        const i = info.get(p)!, age = s.age(p);
        if (i.mood[0] >= 16 && p.married && i.wed >= 0 && day - i.wed >= 2 * YEAR && age >= 23 && age < 50) {
          const minor = p.children.some((k) => { const c = s.people[k]; return c && here(c) && s.age(c) < 18; });
          if (minor || !p.children.length) raw.mood.push([townYear, i.key, i.mood[1] / i.mood[0], minor ? 1 : 0, age, ranks.get(p) ?? 0.5]);
        }
      }
      for (const p of s.living) { const i = info.get(p); if (i) i.mood = [0, 0]; }
    }
  }
  for (const list of births.values()) for (let k = 0; k + 1 < list.length; k++) {
    const a = list[k], b = list[k + 1];
    if (a.day > (years - FOLLOW) * YEAR || b.day - a.day > FOLLOW * YEAR) continue;
    const end = a.kids.map((c) => info.get(c)!.diedDay);
    if (end.some((d) => d === -2)) continue;
    const dead = end.every((d) => d >= 0 && d < b.day && d - a.day <= YEAR);
    if (!dead && end.some((d) => d >= 0 && d < b.day && d - a.day <= YEAR)) continue; // one twin of two
    (dead ? raw.gapsDead : raw.gapsLived).push((b.day - a.day) / YEAR);
  }
  writeFileSync(out, JSON.stringify(raw));
}
function wifeAge(a: number) { return a >= 20 && a < 25 ? '20' : a >= 35 && a < 40 ? '35' : a >= 45 && a < 50 ? '45' : ''; }
function illAge(a: number) { return a >= 1 && a < 10 ? 'child' : a >= 25 && a < 60 ? 'adult' : a >= 60 ? 'old' : ''; }
/** Ages 18 to 44 only: newly come (under two years here), or settled (born here, or five years and more). */
function stay(i: Info, day: number, age: number): 'new' | 'settled' | null {
  if (age < 18 || age >= 45) return null;
  const y = (day - i.seen) / YEAR;
  if (i.born || y >= 5) return 'settled';
  return !i.start && y < 2 ? 'new' : null;
}
/** Least squares by elimination; the columns are already centred. Returns the coefficients. */
function ols(X: number[][], y: number[]) {
  const k = X[0].length, M = Array.from({ length: k }, () => new Array<number>(k + 1).fill(0));
  for (let r = 0; r < X.length; r++) for (let a = 0; a < k; a++) { for (let b = 0; b < k; b++) M[a][b] += X[r][a] * X[r][b]; M[a][k] += X[r][a] * y[r]; }
  for (let a = 0; a < k; a++) {
    let q = a; for (let r = a + 1; r < k; r++) if (Math.abs(M[r][a]) > Math.abs(M[q][a])) q = r;
    [M[a], M[q]] = [M[q], M[a]];
    if (Math.abs(M[a][a]) < 1e-12) return null;
    for (let r = 0; r < k; r++) if (r !== a) { const f = M[r][a] / M[a][a]; for (let c = a; c <= k; c++) M[r][c] -= f * M[a][c]; }
  }
  return M.map((row, a) => row[k] / row[a]);
}

type Mark = 'pass' | 'part' | 'fail';
const tally: Record<string, number> = { pass: 0, part: 0, fail: 0, none: 0 };
const say = (name: string, real: string, src: string, got: string, m: Mark) => { tally[m]++; console.log(`${m.toUpperCase().padEnd(4)} ${name}\n       real: ${real}\n       from: ${src}\n       here: ${got}`); };
const none = (name: string, why: string) => { tally.none++; console.log(`NOT MEASURED ${name}\n       ${why}`); };
const band = (v: number, a: [number, number], b: [number, number]): Mark => (v >= a[0] && v <= a[1] ? 'pass' : v >= b[0] && v <= b[1] ? 'part' : 'fail');

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'run') { const [y, t, n] = (rest[2] ?? '20,5,150').split(',').map(Number); run(rest[0], rest[1], y, t, n); }
else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Raw);
  const two = (f: (w: Raw) => [number, number] | undefined) => W.reduce((a, w) => { const e = f(w) ?? [0, 0]; return [a[0] + e[0], a[1] + e[1]] as [number, number]; }, [0, 0] as [number, number]);
  const ties = two((w) => w.ties), w20 = two((w) => w.wives['20']), w35 = two((w) => w.wives['35']), w45 = two((w) => w.wives['45']);
  const gd = W.flatMap((w) => w.gapsDead), gl = W.flatMap((w) => w.gapsLived);
  const child = two((w) => w.ill.child), adult = two((w) => w.ill.adult), old = two((w) => w.ill.old);
  const G = W.flatMap((w) => w.gini), fresh = two((w) => w.leave.new), settled = two((w) => w.leave.settled);
  const mood = W.flatMap((w, k) => w.mood.map((e) => [k * 1e6 + e[0], k * 1e6 + e[1], e[2], e[3], e[4], e[5]]));
  const people = (v: number) => new Set(mood.filter((e) => e[3] === v).map((e) => e[1])).size;
  const cp = W.flatMap((w) => w.couples), pr = W.flatMap((w) => w.protest);
  const dr = (x: 'f' | 'm') => W.reduce((a, w) => a.map((v, k) => v + w.drink[x][k]), [0, 0, 0]), df = dr('f'), dm = dr('m');
  console.log(`${W.length} worlds: ${W.map((w) => w.seed).join(', ')}\n`);
  if (mode === 'count') {
    const r = (v: number) => Math.round(v);
    console.log(`Q1 ${ties[0]} (need 200)`);
    console.log(`Q2 exposure ${r(w20[0])}, ${r(w35[0])}, ${r(w45[0])} (need 60 each); events pooled over the three groups ${w20[1] + w35[1] + w45[1]}`);
    console.log(`Q3 ${gd.length} (need 20) against ${gl.length} (need 60)`);
    console.log(`Q4 exposure ${r(child[0])}, ${r(adult[0])}, ${r(old[0])}; events pooled over the three groups ${child[1] + adult[1] + old[1]} (need 40 in each)`);
    console.log(`Q5 ${G.length} (need 20)`);
    console.log(`Q6 exposure ${r(fresh[0])}, ${r(settled[0])}; events pooled over both groups ${fresh[1] + settled[1]} (need 20 in each)`);
    console.log(`Q7 ${people(0)}, ${people(1)} (need 60 each), ${mood.length} rows`);
    console.log(`Q8 ${cp.length} (need 150)`);
    console.log(`Q9 exposure ${r(df[0] / YEAR)}, ${r(dm[0] / YEAR)}; cases pooled over both groups ${df[2] + dm[2]} (need 25)`);
    console.log(`Q10 ${pr.length} (need 40)`);
  } else {
    let name = 'Friends are mostly of the same sex';
    if (ties[0] < 200) none(name, `${ties[0]} ties, 200 needed`);
    else { const v = ties[1] / ties[0]; say(name, 'over 40% of all confidant ties cross the sexes, kin and spouses included; 66% of adults say most close friends share their sex', 'McPherson, Smith-Lovin & Cook 2001, https://pdodds.w3.uvm.edu/files/papers/others/2001/mcpherson2001.pdf ; Pew 2023, https://www.pewresearch.org/short-reads/2023/10/12/what-does-friendship-look-like-in-america/', `${(100 * v).toFixed(0)}% of ${ties[0]} ties between unrelated adults`, band(v, [0.58, 0.85], [0.54, 0.92])); }

    name = 'Wives go on bearing into their late thirties, then stop';
    if (w20[0] < 60 || w35[0] < 60 || w45[0] < 60 || w20[1] < 25) none(name, `wife-years ${[w20, w35, w45].map((e) => e[0].toFixed(0)).join(', ')}, 60 needed in each; births at 20-24 ${w20[1]}, 25 needed`);
    else {
      const f = [w20, w35, w45].map((e) => e[1] / e[0]), a = f[1] / f[0], b = f[2] / f[0], m = band(a, [0.5, 0.9], [0.3, 1.05]);
      say(name, 'without birth control, marital fertility at 35-39 is about 0.7 of that at 20-24, and at 45-49 about 0.05 (Henry 1961*)', 'Henry on natural fertility, https://encyclopedia.com/social-sciences/encyclopedias-almanacs-transcripts-and-maps/natural-fertility ; https://www.arxiv.org/pdf/2312.08185', `births per 1000 wives: 20-24 ${(1000 * f[0]).toFixed(0)}, 35-39 ${(1000 * f[1]).toFixed(0)}, 45-49 ${(1000 * f[2]).toFixed(0)}; ratios ${a.toFixed(2)} and ${b.toFixed(2)}`, m === 'pass' && b > 0.25 ? 'part' : m);
    }

    name = 'After an infant dies, the next child comes sooner';
    if (gd.length < 20 || gl.length < 60) none(name, `${gd.length} intervals after a death (20 needed), ${gl.length} others (60 needed)`);
    else { const v = mean(gd) / mean(gl); say(name, 'a clear shortening of the next interval after an infant death in Stuart Oxfordshire; elsewhere mostly as large as the nursing it cuts short', 'https://cambridge.org/core/services/aop-cambridge-core/content/view/S0025727300033408 ; National Research Council, https://www.nap.edu/read/5842/chapter/3', `${mean(gd).toFixed(2)} years after a death (${gd.length}), ${mean(gl).toFixed(2)} otherwise (${gl.length}); ratio ${v.toFixed(2)}`, band(v, [0.5, 0.92], [0.4, 0.98])); }

    name = 'Small children catch everything, the old catch least';
    if (Math.min(child[1], adult[1], old[1]) < 40) none(name, `new infections ${child[1]}, ${adult[1]}, ${old[1]}; 40 needed in each group`);
    else {
      const f = [child, adult, old].map((e) => e[1] / e[0]), a = f[0] / f[1], b = f[2] / f[1];
      say(name, 'respiratory illness peaks at ages 1-2 and falls thereafter (Tecumseh: 6.1 a year under one, 2.4 at 15-19); lowest in the oldest (Australia 2008-09)', 'Monto & Sullivan 1993, https://pmc.ncbi.nlm.nih.gov/articles/PMC2271959 ; https://dx.doi.org/10.1017/S0950268813002471', `new infections per person-year: ages 1-9 ${f[0].toFixed(2)}, 25-59 ${f[1].toFixed(2)}, 60+ ${f[2].toFixed(2)}; against 25-59, ${a.toFixed(2)} and ${b.toFixed(2)}`, a >= 1.4 && a <= 6 && b <= 1.15 ? 'pass' : a >= 1.15 ? 'part' : 'fail');
    }

    name = 'Wealth is more unequal than income';
    if (G.length < 20) none(name, `${G.length} town years, 20 needed`);
    else {
      const n = G.reduce((a, e) => a + e[0], 0), gw = G.reduce((a, e) => a + e[0] * e[1], 0) / n, gy = G.reduce((a, e) => a + e[0] * e[2], 0) / n, d = gw - gy;
      say(name, 'wealth is more concentrated than income wherever both are measured; preindustrial wealth Gini 0.6-0.8, income about 0.45*', 'Alfani & Schifano 2021, https://www.oecd.org/en/publications/how-was-life-volume-ii_3d96efc5-en/full-report/component-10.html ; Milanovic, Lindert & Williamson 2011, https://stonecenter.gc.cuny.edu/files/2011/03/Milanovic-pre-industrial-inequality-2011.pdf', `households: wealth Gini ${gw.toFixed(2)}, income Gini ${gy.toFixed(2)}, gap ${d.toFixed(2)} (${G.length} town years)`, d >= 0.1 && gw >= 0.5 && gw <= 0.92 ? 'pass' : d >= 0.03 ? 'part' : 'fail');
    }

    name = 'Those who came lately are the likeliest to leave';
    if (fresh[1] < 20 || settled[1] < 20) none(name, `departures: ${fresh[1]} newcomers, ${settled[1]} settled; 20 needed in each`);
    else { const a = fresh[1] / fresh[0], b = settled[1] / settled[0], v = a / b; say(name, 'the chance of moving falls with length of residence, and is highest in the first years; its size is disputed', 'Haapanen & Tervo, https://jyx.jyu.fi/handle/123456789/48959 ; Morrison 1967, https://link.springer.com/article/10.2307/2060387 ; against: https://econpapers.repec.org/RePEc:sae:envira:v:9:y:1977:i:12:p:1357-1374', `leaving per 100 person-years at 18-44: under two years here ${(100 * a).toFixed(1)}, settled ${(100 * b).toFixed(1)}; ratio ${v.toFixed(2)} (${fresh[1]} and ${settled[1]} departures)`, band(v, [1.3, 8], [1.05, 15])); }

    name = 'Children do not make the married happier (should NOT be there)';
    if (people(0) < 60 || people(1) < 60) none(name, `${people(0)} childless and ${people(1)} parents, 60 of each needed`);
    else {
      const groups = new Map<number, number[][]>();
      for (const e of mood) { const row = [e[2], e[3], e[4] / 10, (e[4] / 10) ** 2, e[5]]; const g = groups.get(e[0]); if (g) g.push(row); else groups.set(e[0], [row]); }
      const X: number[][] = [], Y: number[] = [];
      for (const g of groups.values()) { const m = g[0].map((_, k) => mean(g.map((r) => r[k]))); for (const r of g) { Y.push(r[0] - m[0]); X.push(r.slice(1).map((v, k) => v - m[k + 1])); } }
      const c = ols(X, Y), sd = Math.sqrt(mean(Y.map((v) => v * v)));
      if (!c || !sd) none(name, 'the comparison could not be worked out');
      else { const d = c[0] / sd; say(name, 'no general gain: reviews find small gaps of either sign, more often against parents', 'Nelson, Kushlev & Lyubomirsky 2014, https://pubmed.ncbi.nlm.nih.gov/24491021/ ; Hansen 2012, https://oda.oslomet.no/oda-xmlui/bitstream/10642/2428/1/995951post.pdf', `parents ${d >= 0 ? '+' : ''}${d.toFixed(2)} sd of mood against the childless, both married two years or more, same town, year, age and wealth (${people(1)} and ${people(0)} people)`, band(d, [-0.15, 0.15], [-0.3, 0.3])); }
    }

    name = 'The outgoing do not marry the outgoing (should NOT be there)';
    if (cp.length < 150) none(name, `${cp.length} weddings, 150 needed`);
    else { const r = corr(cp.map((e) => e[0]), cp.map((e) => e[1])); say(name, 'partners correlate 0.08 in extraversion (0.03 to 0.13), the lowest of 22 traits', 'Horwitz et al. 2023, https://pmc.ncbi.nlm.nih.gov/articles/PMC10967253', `r ${r.toFixed(2)} over ${cp.length} weddings`, band(r, [-0.08, 0.22], [-0.17, 0.33])); }

    name = 'Men drink harder than women';
    if (df[2] + dm[2] < 25) none(name, `${df[2] + dm[2]} heavy drinkers, 25 needed`);
    else { const a = dm[1] / dm[0], b = df[1] / df[0], v = b ? a / b : Infinity; say(name, 'men exceed women in heavy drinking consistently across cultures; drinking frequency 1.4 times (Netherlands) to 3.2 times (Israel)', 'Wilsnack et al. 2009, https://pmc.ncbi.nlm.nih.gov/articles/PMC2844334 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC3889179', `in the grip of drink: men ${(100 * a).toFixed(1)}%, women ${(100 * b).toFixed(1)}%; ratio ${v.toFixed(2)} (${dm[2]} and ${df[2]} people)`, band(v, [1.4, 6], [1.15, 12])); }

    name = 'Protesters are not the poorest';
    if (pr.length < 40) none(name, `${pr.length} turnouts, 40 needed`);
    else { const v = mean(pr); say(name, 'protest grows with resources rather than with dissatisfaction; the rioters Rude traced were mostly in work and often skilled', 'Dalton, Van Sickle & Weldon 2010, https://sites.socsci.uci.edu/~rdalton/archive/BJPS2010.pdf ; on Rude, https://EN.wikipedia.com/wiki/George_Rud%C3%A9', `mean wealth rank ${v.toFixed(2)} among the town's adults, where 0.50 is no difference (${pr.length} turnouts)`, band(v, [0.42, 0.7], [0.34, 0.8])); }

    console.log(`\n${tally.pass} pass, ${tally.part} part, ${tally.fail} fail, ${tally.none} not measured`);
  }
}

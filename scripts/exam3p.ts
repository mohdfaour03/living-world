// Third exam: sealed. Pass marks written on the evening of 22 December 2026 before anything here had been measured,
// and not to be marked until the version it judges is finished, on worlds that version has never been run on.
//   node scripts/exam3.ts run <out.json> <seed> [years,towns,people]
//   node scripts/exam3.ts mark <out.json...>
// Figures marked * are from memory of the literature; the others from abstracts and search summaries.
import { readFileSync, writeFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import type { Person } from '../src/sim/types.ts';

interface Raw {
  seed: string;
  theft: [number, number][][]; // per town, per season: log price, offences per head
  widowed: Record<'f' | 'm', [number, number]>; // years at risk, remarriages
  named: [number, number]; // best friends named, named back
  moodMoney: [number, number][]; // per town and year: n, r
  lonely: Record<string, [number, number]>;
  purses: [number, number][]; // rank of each partner's money the day before a first marriage
  gaps: number[];
  off: [number, number, number]; // people, sum of difference, sum of squares, in points of mood
  stay: [number, number][]; // wealth rank among own age, ten years apart
}
const YEAR = 48; const RAT = 1;
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
function corr(x: number[], y: number[]) { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return b && c ? a / Math.sqrt(b * c) : 0; }

function run(out: string, seed: string, years: number, towns: number, population: number) {
  const R = new Realm({ seed, towns, population });
  const raw: Raw = { seed, theft: [], widowed: { f: [0, 0], m: [0, 0] }, named: [0, 0], moodMoney: [], lonely: {}, purses: [], gaps: [], off: [0, 0, 0], stay: [] };
  const crimes = new Map<Person, number>(), partner = new Map<Person, Person>(), lost = new Set<Person>(), wasWed = new Set<Person>();
  const purse = new Map<Person, number>(), work = new Map<Person, [number, number, number, number]>(), then = new Map<Person, Map<number, number>>();
  const season = new Map<object, { row: [number, number][]; p: number; n: number; c: number; heads: number }>();
  for (const s of R.towns) for (const p of s.living) if (p.everMarried) wasWed.add(p);
  for (let day = 1; day <= years * YEAR; day++) {
    for (let i = 0; i < 144; i++) {
      R.step();
      // mood in the early evening, on days with a shift and days without
      if (Math.abs(R.towns[0].hour - 19) < 0.01 && day > 3 * YEAR) for (const s of R.towns) for (const p of s.living) if (p.alive && !p.away && p.jobId >= 0 && s.age(p) < 65) {
        const jb = s.world.buildings[p.jobId], e = work.get(p) ?? [0, 0, 0, 0], k = s.day % 6 === (jb.restDay >= 0 ? jb.restDay : p.id % 6) ? 2 : 0;
        e[k]++; e[k + 1] += p.mood * 100; work.set(p, e);
      }
    }
    for (const s of R.towns) {
      const t = season.get(s) ?? { row: [], p: 0, n: 0, c: 0, heads: 0 };
      season.set(s, t);
      t.p += Math.log(s.world.byType.market[0].priceFood); t.n++;
      const ranks = new Map<Person, number>();
      const single = s.living.filter((p) => p.alive && s.age(p) >= 17);
      single.sort((a, b) => a.money - b.money).forEach((p, i) => ranks.set(p, i / Math.max(1, single.length - 1)));
      for (const p of s.living) {
        if (!p.alive) continue;
        const c0 = crimes.get(p); if (c0 !== undefined) t.c += Math.max(0, p.crimes - c0); crimes.set(p, p.crimes);
        t.heads++;
        const age = s.age(p), q = partner.get(p);
        if (q && !q.alive) { lost.add(p); partner.delete(p); }
        if (p.married && p.partnerId >= 0) {
          const o = s.people[p.partnerId];
          if (lost.has(p)) { if (age >= 20 && age < 60) raw.widowed[p.sex][1]++; lost.delete(p); }
          if (!wasWed.has(p) && !wasWed.has(o) && purse.has(p) && purse.has(o)) { raw.purses.push([purse.get(p)!, purse.get(o)!]); if (p.sex !== o.sex) raw.gaps.push(p.sex === 'm' ? age - s.age(o) : s.age(o) - age); wasWed.add(o); }
          wasWed.add(p); partner.set(p, o);
        } else if (lost.has(p) && age >= 20 && age < 60) raw.widowed[p.sex][0] += 1 / YEAR;
        if (ranks.has(p)) purse.set(p, ranks.get(p)!);
      }
      if (day % 12 === 0) { t.row.push([t.p / t.n, (1000 * t.c) / t.heads]); t.p = t.n = t.c = t.heads = 0; }
      if (day % YEAR === 0 && day > 2 * YEAR) {
        const A = s.living.filter((p) => p.alive && !p.away && s.age(p) >= 18);
        if (A.length >= 25) {
          const m = A.map((p) => p.mood), w = A.map((p) => ranks.get(p) ?? 0);
          raw.moodMoney.push([A.length, corr(w, m)]);
        }
        const five = new Map<number, number[]>();
        for (const p of A) five.set(p.id, [...p.rels].filter(([o, l]) => l.friend && s.people[o].alive).sort((a, b) => b[1].aff - a[1].aff).slice(0, 5).map(([o]) => o));
        for (const [id, l] of five) for (const o of l) if (five.has(o)) { raw.named[0]++; if (five.get(o)!.includes(id)) raw.named[1]++; }
        for (const p of A) {
          const peers = A.filter((x) => Math.abs(s.age(x) - s.age(p)) <= 6);
          if (peers.length < 8) continue;
          const r = peers.filter((x) => x.money < p.money).length / (peers.length - 1), y = day / YEAR;
          const h = then.get(p) ?? new Map<number, number>(); then.set(p, h.set(y, r));
          if (h.has(y - 10) && s.age(p) >= 30) raw.stay.push([h.get(y - 10)!, r]);
        }
      }
      if (day % 4 === 0 && day > 2 * YEAR) for (const p of s.living) if (p.alive && !p.away && s.age(p) >= 15) { const e = (raw.lonely[String(Math.floor(s.age(p) / 10) * 10)] ??= [0, 0]); e[0]++; if (p.social < 0.3) e[1]++; }
    }
  }
  for (const t of season.values()) raw.theft.push(t.row);
  for (const e of work.values()) if (e[0] >= 20 && e[2] >= 5) { const d = e[3] / e[2] - e[1] / e[0]; raw.off[0]++; raw.off[1] += d; raw.off[2] += d * d; }
  writeFileSync(out, JSON.stringify(raw));
}
type Mark = 'pass' | 'part' | 'fail';
const say = (name: string, real: string, got: string, m: Mark) => console.log(`${m.toUpperCase().padEnd(4)} ${name}\n       real: ${real}\n       here: ${got}`);
const band = (v: number, a: [number, number], b: [number, number]): Mark => (v >= a[0] && v <= a[1] ? 'pass' : v >= b[0] && v <= b[1] ? 'part' : 'fail');

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'run') { const [y, t, n] = (rest[2] ?? '20,5,150').split(',').map(Number); run(rest[0], rest[1], y, t, n); }
else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Raw);
  console.log(`${W.length} worlds: ${W.map((w) => w.seed).join(', ')}\n`);
  // offences against price inside each town, after taking out the town's own average; the first two years are settling in
  const x: number[] = [], y: number[] = [];
  for (const w of W) for (const t of w.theft) { const r = t.slice(8); if (r.length < 12) continue; const a = mean(r.map((e) => e[0])), b = mean(r.map((e) => e[1])); if (!b) continue; for (const e of r) { x.push(e[0] - a); y.push(e[1] / b - 1); } }
  const r = corr(x, y), sx = Math.sqrt(mean(x.map((v) => v * v))), sy = Math.sqrt(mean(y.map((v) => v * v))), up = (r * sy) * 100, t = r * Math.sqrt((x.length - 2) / (1 - r * r));
  say('Dear bread, more theft', 'one standard deviation dearer rye, 8% more property crime, about double that without correcting for cause (Mehlum, Miguel & Torvik 2006)', `${up.toFixed(0)}% per standard deviation (t ${t.toFixed(1)}, sd of log price ${sx.toFixed(2)}, ${x.length} town seasons)`, up >= 3 && up <= 35 && t > 2 ? 'pass' : up > 0 && t > 1 ? 'part' : 'fail');
  const wf = W.reduce((a, w) => [a[0] + w.widowed.f[0], a[1] + w.widowed.f[1]], [0, 0]), wm = W.reduce((a, w) => [a[0] + w.widowed.m[0], a[1] + w.widowed.m[1]], [0, 0]);
  const rr = wm[1] / wm[0] / (wf[1] / wf[0]);
  say('Widowers remarry, widows less so', 'widowers remarried more often and sooner in European villages', `per 100 widowed years: men ${((100 * wm[1]) / wm[0]).toFixed(1)}, women ${((100 * wf[1]) / wf[0]).toFixed(1)} (${wm[1]} and ${wf[1]} remarriages)`, rr >= 1.25 ? 'pass' : rr >= 1.05 ? 'part' : 'fail');
  const nm = W.reduce((a, w) => a + w.named[1], 0) / W.reduce((a, w) => a + w.named[0], 0);
  say('Half of friends would not name you back', 'about 45 to 53% of named friendships are mutual (Almaatouq et al. 2016)', `${(100 * nm).toFixed(0)}% of the best five named back`, band(nm, [0.35, 0.65], [0.25, 0.8]));
  const mm = W.flatMap((w) => w.moodMoney), mr = mm.reduce((a, e) => a + e[0] * e[1], 0) / mm.reduce((a, e) => a + e[0], 0);
  say('Money buys some happiness', 'r 0.28 in the poorest developing economies, 0.10 in the richest of them (Howell & Howell 2008)', `r ${mr.toFixed(2)}`, band(mr, [0.1, 0.4], [0.04, 0.55]));
  const L = new Map<number, [number, number]>(); for (const w of W) for (const [k, [n, c]] of Object.entries(w.lonely)) { const e = L.get(+k) ?? [0, 0]; e[0] += n; e[1] += c; L.set(+k, e); }
  const share = (a: number, b: number) => { let n = 0, c = 0; for (const [k, e] of L) if (k >= a && k < b) { n += e[0]; c += e[1]; } return c / n; };
  const lo = share(10, 30), mi = share(40, 60), hi = share(70, 200);
  say('Loneliness bookends adult life', 'higher in youth, lowest in midlife, higher again in old age (Graham et al. 2024)', [...L].sort((a, b) => a[0] - b[0]).map(([k, e]) => `${k}s ${((100 * e[1]) / e[0]).toFixed(0)}%`).join(', '), lo > mi * 1.1 && hi > mi * 1.1 ? 'pass' : lo > mi * 1.1 || hi > mi * 1.1 ? 'part' : 'fail');
  const pu = W.flatMap((w) => w.purses), pc = corr([...pu.map((e) => e[0]), ...pu.map((e) => e[1])], [...pu.map((e) => e[1]), ...pu.map((e) => e[0])]);
  say('Money marries money, a little', 'own wealth before marriage correlates 0.14 to 0.23 between partners (Fagereng, Guiso & Pistaferri)', `rank r ${pc.toFixed(2)} over ${pu.length} first marriages`, band(pc, [0.05, 0.4], [0.01, 0.55]));
  const g = W.flatMap((w) => w.gaps).sort((a, b) => a - b);
  say('Husbands are a little older', 'two to four years on average in most places and times*', `${mean(g).toFixed(1)} years, median ${g[g.length >> 1].toFixed(1)}`, band(mean(g), [1, 5], [0.3, 7]));
  const o = W.reduce((a, w) => [a[0] + w.off[0], a[1] + w.off[1], a[2] + w.off[2]], [0, 0, 0]), d = o[1] / o[0], se = Math.sqrt((o[2] / o[0] - d * d) / o[0]);
  say('A day off lifts the mood', 'better mood on days without work (weekend effect: Golder & Macy 2011; Stone et al. 2012*)', `${d.toFixed(1)} points of 100 better (t ${(d / se).toFixed(1)}, ${o[0]} workers)`, d > 0.5 && d < 12 && d / se > 2 ? 'pass' : d > 0 && d / se > 2 ? 'part' : 'fail');
  const st = W.flatMap((w) => w.stay), sr = corr(st.map((e) => e[0]), st.map((e) => e[1]));
  say('Places in the wealth ladder are sticky, not fixed', 'rank correlation over ten years about 0.5 to 0.7*', `r ${sr.toFixed(2)} over ${st.length} pairs`, band(sr, [0.35, 0.8], [0.2, 0.9]));
}

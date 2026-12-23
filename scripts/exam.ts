// An exam the simulation was not built to pass.
//   node scripts/exam.ts run <out.json> <seed> [years,towns,people]
//   node scripts/exam.ts open <out.json...>      the practice half: failures here may be fixed
//   node scripts/exam.ts sealed <out.json...>    the sealed half: opened only on finished versions and fresh worlds
//
// Why: patterns.ts has been looked at after every change, so passing it says less each time. Every question and pass mark
// below was written before the first run. Worlds are pooled, because one town has too few deaths to say anything.
// Figures marked * are from memory of the literature, the rest from abstracts or search summaries, not full papers.
import { readFileSync, writeFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import type { Person } from '../src/sim/types.ts';

type Count = Record<string, [number, number]>; // key -> [at risk, happened]
interface Raw {
  seed: string;
  deaths: Count; // age|state|wealth|friends -> season chunks
  towns: { price: number[]; pop: number[]; births: number[]; deaths: number[]; from: number }[];
  dist: number[][];
  crimeAge: Count;
  crimes: number[]; // offences per offender, everyone who ever lived
  couples: [number[], number[], number[], number[]][]; // values and traits of each
  friends: Record<string, [number, number]>;
  mood: Record<string, [number, number][]>; // event -> per window [sum, n], relative to their own year before
  splits: Count; // by years married
}
const YEAR = 48;
const WIN: [number, number][] = [[1, 12], [13, 48], [49, 96], [97, 144]];
const VIOLENT = /battle|war|feud|fight|execut|hang/i;

function run(out: string, seed: string, years: number, towns: number, population: number) {
  const R = new Realm({ seed, towns, population });
  const raw: Raw = { seed, deaths: {}, towns: [], dist: [], crimeAge: {}, crimes: [], couples: [], friends: {}, mood: { widowed: [], married: [], jobless: [] }, splits: {} };
  for (const k in raw.mood) raw.mood[k] = WIN.map(() => [0, 0]);
  const hit = (c: Count, k: string, n: number, x: number) => { const e = (c[k] ??= [0, 0]); e[0] += n; e[1] += x; };
  interface Track { mood: number[]; from: number; crimes: number; spouse: number; married: boolean; wed: number; widowed: number; jobless: number; worked: number; chunk: string }
  const tracks = new Map<Person, Track>();
  const done: { k: string; tr: Track; at: number; until: () => number }[] = [];
  const townMood: number[][] = [];
  const sofar: number[][] = [];
  for (let day = 1; day <= years * YEAR; day++) {
    const noon = new Map<Person, number>();
    for (let i = 0; i < 144; i++) {
      R.step();
      if (i === 50 || i === 110) for (const s of R.towns) for (const p of s.living) if (p.alive) noon.set(p, (noon.get(p) ?? 0) + p.mood / 2);
    }
    R.towns.forEach((s, w) => {
      const T = (raw.towns[w] ??= { price: [], pop: [], births: [], deaths: [], from: day });
      const L = s.living.filter((p) => p.alive);
      T.price.push(R.stats[w].price); T.pop.push(L.length);
      const was = (sofar[w] ??= [0, 0]);
      T.births.push(s.totals.births - was[0]); T.deaths.push(s.totals.deaths - was[1]);
      sofar[w] = [s.totals.births, s.totals.deaths];
      let sum = 0, n = 0;
      for (const p of L) if (noon.has(p)) { sum += noon.get(p)!; n++; }
      (townMood[w] ??= [])[day] = n ? sum / n : NaN;
      for (const p of L) {
        const age = s.age(p);
        if (age < 12) continue;
        let tr = tracks.get(p);
        if (!tr) tracks.set(p, (tr = { mood: [], from: day, crimes: p.crimes, spouse: p.partnerId, married: p.married, wed: p.married ? -1 : 0, widowed: 0, jobless: 0, worked: 0, chunk: '' }));
        tr.mood[day - tr.from] = noon.has(p) ? noon.get(p)! - townMood[w][day] : NaN;
        const band = String(Math.floor(age / 5) * 5);
        hit(raw.crimeAge, band, 1 / YEAR, p.crimes - tr.crimes);
        tr.crimes = p.crimes;
        if (tr.married && tr.wed > 0) hit(raw.splits, String(Math.floor((day - tr.wed) / YEAR)), 1 / YEAR, !p.married && s.people[tr.spouse]?.alive && !p.away ? 1 : 0);
        if (!tr.married && p.married) { tr.wed = day; done.push({ k: 'married', tr, at: day, until: () => Infinity }); }
        if (tr.married && !p.married && s.people[tr.spouse] && !s.people[tr.spouse].alive && s.people[tr.spouse].gone === 'dead') { tr.widowed = day; done.push({ k: 'widowed', tr, at: day, until: () => Infinity }); }
        tr.married = p.married; tr.spouse = p.partnerId;
        if (p.jobId >= 0) { tr.worked++; if (tr.jobless) tr.jobless = -day; }
        else if (age < 62 && age >= 18 && tr.worked >= YEAR && tr.jobless <= 0) {
          const start = day; tr.jobless = day; tr.worked = 0;
          const e = { end: Infinity };
          const me = tr;
          done.push({ k: 'jobless', tr, at: start, until: () => (me.jobless === start ? e.end : Math.min(e.end, Math.abs(me.jobless))) });
        }
      }
      // deaths by where people stood at the start of each season
      if (day % 12 === 0) {
        for (const [p, tr] of tracks) if (tr.chunk && s.people[p.id] === p) {
          if (p.alive || p.gone === 'dead') hit(raw.deaths, tr.chunk, 1, !p.alive && !VIOLENT.test(p.cause) ? 1 : 0);
          tr.chunk = '';
          if (!p.alive && p.gone !== 'dead') tracks.delete(p);
        }
        const A = L.filter((p) => s.age(p) >= 20);
        const third = (v: (p: Person) => number) => { const o = A.map((p) => [p, v(p)] as const).sort((a, b) => a[1] - b[1]); return new Map(o.map(([p], i) => [p, Math.floor((i * 3) / o.length)])); };
        const ties = (p: Person) => { let k = 0; for (const [o, rl] of p.rels) if (rl.aff >= 0.4 && s.people[o].alive) k++; return k; };
        const rich = third((p) => p.money), known = third(ties);
        for (const p of A) {
          const tr = tracks.get(p);
          if (!tr) continue;
          const st = p.married ? 'm' : tr.widowed ? (day - tr.widowed <= 24 ? 'w1' : 'w2') : 's';
          tr.chunk = [Math.floor(s.age(p) / 5) * 5, st, rich.get(p), known.get(p)].join('|');
        }
      }
    });
  }
  for (const e of done) {
    const at = e.at - e.tr.from;
    const base = e.tr.mood.slice(Math.max(0, at - YEAR), at - 6).filter((x) => Number.isFinite(x));
    if (base.length < 24) continue;
    const b = base.reduce((a, c) => a + c, 0) / base.length;
    WIN.forEach(([lo, hi], k) => { for (let d = lo; d <= hi; d++) { if (e.at + d >= e.until()) break; const m = e.tr.mood[at + d]; if (Number.isFinite(m)) { raw.mood[e.k][k][0] += m - b; raw.mood[e.k][k][1]++; } } });
  }
  R.towns.forEach((s, a) => {
    raw.dist[a] = R.towns.map((_, b) => (a === b || R.ruined[a] || R.ruined[b] ? 0 : R.route(a, b).days));
    for (const p of s.people) if (p.crimes) raw.crimes.push(p.crimes);
    for (const p of s.living) if (p.alive) {
      const age = s.age(p);
      if (age >= 15) { let k = 0; for (const [o, rl] of p.rels) if (rl.friend && s.people[o].alive) k++; const e = (raw.friends[String(Math.floor(age / 10) * 10)] ??= [0, 0]); e[0]++; e[1] += k; }
      if (p.married && p.sex === 'f') { const q = s.people[p.partnerId]; if (q?.sex === 'm') raw.couples.push([p.v.slice(), q.v.slice(), Object.values(p.t), Object.values(q.t)]); }
    }
  });
  writeFileSync(out, JSON.stringify(raw));
}

// ---------------------------------------------------------------- marking
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
function corr(x: number[], y: number[]) {
  const mx = mean(x), my = mean(y);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; }
  return b > 0 && c > 0 ? a / Math.sqrt(b * c) : NaN;
}
/** Slope through the origin after centring, with its t value. */
function slope(x: number[], y: number[]) {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
  const b = sxy / sxx;
  let e = 0;
  for (let i = 0; i < x.length; i++) e += (y[i] - my - b * (x[i] - mx)) ** 2;
  return { b, t: b / Math.sqrt(e / (x.length - 2) / sxx) };
}
type Mark = 'pass' | 'part' | 'fail';
const say = (name: string, real: string, got: string, m: Mark) => console.log(`${m.toUpperCase().padEnd(4)} ${name}\n       real: ${real}\n       here: ${got}`);
const band = (v: number, a: [number, number], b: [number, number]): Mark => (v >= a[0] && v <= a[1] ? 'pass' : v >= b[0] && v <= b[1] ? 'part' : 'fail');

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'run') {
  const [y, t, n] = (rest[2] ?? '24,5,160').split(',').map(Number);
  run(rest[0], rest[1], y, t, n);
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Raw);
  console.log(`${W.length} worlds: ${W.map((w) => w.seed).join(', ')}\n`);
  /** Mantel-Haenszel risk ratio by five-year age band: A against B among people of the same age. */
  const risk = (A: (k: string[]) => boolean, B: (k: string[]) => boolean, from: number) => {
    const by = new Map<string, number[]>();
    for (const w of W) for (const [key, [n, d]] of Object.entries(w.deaths)) {
      const k = key.split('|');
      if (Number(k[0]) < from) continue;
      const c = by.get(k[0]) ?? [0, 0, 0, 0];
      if (A(k)) { c[0] += n; c[1] += d; } else if (B(k)) { c[2] += n; c[3] += d; }
      by.set(k[0], c);
    }
    let p = 0, q = 0, v = 0, dead = 0;
    for (const [n1, d1, n0, d0] of by.values()) { const N = n1 + n0; if (!n1 || !n0) continue; p += (d1 * n0) / N; q += (d0 * n1) / N; v += ((d1 + d0) * n1 * n0 - d1 * d0 * N) / N ** 2; dead += d1; }
    const se = Math.sqrt(v / (p * q));
    return { rr: p / q, lo: (p / q) * Math.exp(-1.96 * se), hi: (p / q) * Math.exp(1.96 * se), dead };
  };
  const rr = (x: ReturnType<typeof risk>) => `${x.rr.toFixed(2)} times (95% range ${x.lo.toFixed(2)} to ${x.hi.toFixed(2)}, ${x.dead} deaths)`;
  const annual = (w: Raw) => w.towns.filter((t) => t.price.length >= YEAR * 6).map((t) => {
    const ys = Math.floor(t.price.length / YEAR) - 1;
    const gone = t.pop.findIndex((v) => v < 5), last = gone < 0 ? ys : Math.min(ys, Math.floor(gone / YEAR) - 1); // an abandoned town has no death rate
    const sum = (a: number[], y: number, lag = 0) => a.slice(y * YEAR + lag, (y + 1) * YEAR + lag).reduce((s, x) => s + x, 0);
    return Array.from({ length: Math.max(0, last) }, (_, y) => ({ p: Math.log(sum(t.price, y) / YEAR), b: Math.log((sum(t.births, y, 36) + 0.5) / (sum(t.pop, y) / YEAR)), d: Math.log((sum(t.deaths, y) + 0.5) / (sum(t.pop, y) / YEAR)) })).slice(1);
  });
  if (mode === 'open') {
    const w1 = risk((k) => k[1] === 'w1', (k) => k[1] === 'm', 40);
    say('Dying of a broken heart', 'risk 1.41 times that of the still married in the first half year (Moon et al. 2011)', rr(w1), band(w1.rr, [1.15, 1.9], [1.05, 2.5]));
    const lone = risk((k) => k[3] === '0', (k) => k[3] === '2', 40);
    say('Loneliness kills', 'about 1.3 to 1.5 times the risk with weak ties (Holt-Lunstad et al. 2010, 2015)', `fewest ties against most: ${rr(lone)}`, band(lone.rr, [1.2, 2], [1.1, 2.5]));
    const poor = risk((k) => k[2] === '0', (k) => k[2] === '2', 40);
    say('The poor die younger', 'about 1.5 times the risk (Stringhini et al. 2017*)', `poorest third against richest: ${rr(poor)}`, band(poor.rr, [1.25, 2.5], [1.1, 3.5]));
    const dp: number[] = [], db: number[] = [], dd: number[] = [];
    for (const w of W) for (const t of annual(w)) for (let i = 1; i < t.length; i++) { dp.push(t[i].p - t[i - 1].p); db.push(t[i].b - t[i - 1].b); dd.push(t[i].d - t[i - 1].d); }
    const B = slope(dp, db), D = slope(dp, dd);
    say('Dear bread, more graves, fewer cradles', 'deaths rise and births fall after dear grain in nine countries before industry (Galloway 1988)', `a doubling of the price changes deaths by ${(100 * (2 ** D.b - 1)).toFixed(0)}% (t ${D.t.toFixed(1)}) and births by ${(100 * (2 ** B.b - 1)).toFixed(0)}% (t ${B.t.toFixed(1)}); ${dp.length} town years`, D.t >= 2 && B.t <= -2 ? 'pass' : D.t >= 2 || B.t <= -2 ? 'part' : 'fail');
    const s = [0, 1, 2, 3].map((q) => mean(W.flatMap((w) => w.towns.flatMap((t) => { const out: number[] = []; for (let y = 1; y < Math.floor(t.price.length / YEAR); y++) { const yr = t.price.slice(y * YEAR, (y + 1) * YEAR).map(Math.log); out.push(mean(yr.slice(q * 12, q * 12 + 12)) - mean(yr)); } return out; }))));
    const gap = Math.exp(Math.max(...s) - Math.min(...s)) - 1;
    say('Bread is dear before the harvest', 'peak 15 to 33% above the trough, up to 50% in places (Gilbert et al. 2017)', `${(gap * 100).toFixed(0)}% between the dearest and cheapest season (spring to winter: ${s.map((x) => (100 * x).toFixed(0) + '%').join(', ')})`, band(gap, [0.15, 0.5], [0.08, 0.7]));
    const far: number[] = [], co: number[] = [], gp: number[] = [];
    for (const w of W) for (let a = 0; a < w.towns.length; a++) for (let b = a + 1; b < w.towns.length; b++) {
      const n = Math.min(w.towns[a].price.length, w.towns[b].price.length);
      if (!w.dist[a][b] || n < YEAR * 8) continue;
      const x = w.towns[a].price.slice(-n).map(Math.log), y = w.towns[b].price.slice(-n).map(Math.log);
      const dif = (v: number[]) => { const o: number[] = []; for (let i = 24; i < v.length; i += 6) o.push(v[i] - v[i - 24]); return o; };
      far.push(Math.log(w.dist[a][b])); co.push(corr(dif(x), dif(y))); gp.push(mean(x.map((v, i) => Math.abs(v - y[i]))));
    }
    const cd = corr(far, co), gd = corr(far, gp);
    say('Near towns share their fortunes', 'yields and prices move together nearby and less so far away (yields: arXiv 2001.03800)', `prices move together with r ${mean(co).toFixed(2)} on average; link with distance ${cd.toFixed(2)}; price gap with distance ${gd.toFixed(2)}; ${co.length} pairs`, cd < -0.3 && gd > 0.2 ? 'pass' : cd < -0.1 || gd > 0.2 ? 'part' : 'fail');
    const ca = new Map<number, [number, number]>();
    for (const w of W) for (const [k, [n, x]] of Object.entries(w.crimeAge)) { const e = ca.get(+k) ?? [0, 0]; e[0] += n; e[1] += x; ca.set(+k, e); }
    const cr = [...ca].filter(([, [n]]) => n > 200).sort((a, b) => a[0] - b[0]).map(([k, [n, x]]) => [k, (100 * x) / n]);
    const pk = cr.reduce((a, b) => (b[1] > a[1] ? b : a));
    say('Crime is a young person\'s habit', 'offending peaks in the late teens and falls away (NIJ)', `peak at ${pk[0]} to ${pk[0] + 4}; offences per 100 person years: ${cr.map(([k, v]) => `${k}: ${v.toFixed(1)}`).join(', ')}`, pk[0] >= 15 && pk[0] <= 20 ? 'pass' : pk[0] === 25 ? 'part' : 'fail');
  } else if (mode === 'sealed') {
    const C = W.flatMap((w) => w.couples);
    const both = (i: number, j: number, k: number) => corr([...C.map((c) => c[i][k]), ...C.map((c) => c[j][k])], [...C.map((c) => c[j][k]), ...C.map((c) => c[i][k])]);
    const v = mean(C[0][0].map((_, k) => both(0, 1, k))), t = mean(C[0][2].map((_, k) => both(2, 3, k)));
    say('Couples share views more than temperament', 'r 0.58 for political values, about 0.1 for personality (Horwitz et al. 2023)', `values ${v.toFixed(2)}, personality ${t.toFixed(2)}, ${C.length} couples`, v >= 0.3 && v <= 0.75 && t > -0.05 && t < 0.25 ? 'pass' : v > t + 0.1 ? 'part' : 'fail');
    const fr = new Map<number, [number, number]>();
    for (const w of W) for (const [k, [n, x]] of Object.entries(w.friends)) { const e = fr.get(+k) ?? [0, 0]; e[0] += n; e[1] += x; fr.set(+k, e); }
    const F = [...fr].filter(([, [n]]) => n >= 40).sort((a, b) => a[0] - b[0]).map(([k, [n, x]]) => [k, x / n]);
    const top = F.reduce((a, b) => (b[1] > a[1] ? b : a)), old = F.filter(([k]) => k >= 60).map((x) => x[1]);
    say('Friendships thin out with age', 'growth to about 30, then a steady decline (Wrzus et al. 2013)', F.map(([k, x]) => `${k}s: ${x.toFixed(1)}`).join(', '), top[0] <= 30 && mean(old) < top[1] * 0.9 ? 'pass' : mean(old) < top[1] * 0.9 ? 'part' : 'fail');
    const cs = W.flatMap((w) => w.crimes).sort((a, b) => b - a), n10 = Math.ceil(cs.length / 10);
    const share = cs.slice(0, n10).reduce((a, b) => a + b, 0) / cs.reduce((a, b) => a + b, 0);
    say('A few commit most of the crime', 'the busiest tenth of offenders commit about 40% (Martinez et al. 2017)', `${(100 * share).toFixed(0)}% by the busiest tenth of ${cs.length} offenders`, band(share, [0.3, 0.55], [0.22, 0.7]));
    const M = (k: string) => WIN.map((_, i) => { let s = 0, n = 0; for (const w of W) { s += w.mood[k][i][0]; n += w.mood[k][i][1]; } return n ? (100 * s) / n : NaN; });
    const wd = M('widowed'), jb = M('jobless'), mr = M('married');
    const show = (a: number[]) => `${a.map((x) => x.toFixed(1)).join(', ')} points (first quarter, rest of year one, year two, year three)`;
    say('Grief fades, slowly', 'a deep fall, then most of the way back over years (Lucas; Luhmann et al. 2012)', show(wd), wd[0] < -3 && wd[1] < wd[0] * 0.2 && wd[3] > wd[0] * 0.5 ? 'pass' : wd[0] < -1 && wd[3] > wd[0] ? 'part' : 'fail');
    say('Losing work leaves a mark', 'little adaptation while it lasts (Lucas et al. 2004; Clark et al. 2008)', show(jb), jb[0] < -1 && jb[1] < jb[0] * 0.5 ? 'pass' : jb[0] < -0.5 || jb[1] < -0.5 ? 'part' : 'fail');
    say('The honeymoon ends', 'a lift at marriage that is mostly gone within a few years (Lucas et al. 2003*)', show(mr), mr[0] > 0.5 && mr[3] < mr[0] * 0.6 ? 'pass' : mr[0] > 0 && mr[3] < mr[0] ? 'part' : 'fail');
    const q = [0, 1, 2, 3].map((s) => W.reduce((a, w) => a + w.towns.reduce((b, t) => b + t.deaths.reduce((c, x, i) => c + (Math.floor(((i + t.from) % YEAR) / 12) === s ? x : 0), 0), 0), 0));
    const wr = q[3] / ((q[0] + q[1] + q[2]) / 3);
    say('Winter takes the weak', 'about 10 to 30% more deaths in winter (common in cold climates*)', `${((wr - 1) * 100).toFixed(0)}% more than the rest of the year (${q.join(', ')})`, band(wr, [1.08, 1.4], [1.02, 1.8]));
    const ar: number[] = [], sk: number[] = [];
    for (const w of W) for (const t of annual(w)) { const x = t.map((y) => Math.exp(y.p)); if (x.length < 10) continue; ar.push(corr(x.slice(1), x.slice(0, -1))); const m = mean(x), s = Math.sqrt(mean(x.map((z) => (z - m) ** 2))); sk.push(mean(x.map((z) => ((z - m) / s) ** 3))); }
    say('Prices lurch upward and linger', 'yearly grain prices carry over and spike upward (Deaton & Laroque 1992*)', `carry-over ${mean(ar).toFixed(2)}, skew ${mean(sk).toFixed(2)} over ${ar.length} towns`, mean(ar) >= 0.3 && mean(sk) > 0.2 ? 'pass' : mean(ar) >= 0.3 || mean(sk) > 0.2 ? 'part' : 'fail');
    const sp = [[0, 3], [3, 7], [7, 15], [15, 40]].map(([a, b]) => { let n = 0, x = 0; for (const w of W) for (const [k, [m, y]] of Object.entries(w.splits)) if (+k >= a && +k < b) { n += m; x += y; } return n ? (100 * x) / n : NaN; });
    say('Marriages break early or not at all', 'the risk of parting peaks within the first years and falls after (Kulu 2014*)', `per 100 couple years: ${sp.map((x) => x.toFixed(2)).join(', ')} (years 0-2, 3-6, 7-14, 15+)`, Math.max(sp[0], sp[1]) > 1.3 * sp[2] && sp[2] >= sp[3] ? 'pass' : Math.max(sp[0], sp[1]) > sp[3] ? 'part' : 'fail');
  }
}

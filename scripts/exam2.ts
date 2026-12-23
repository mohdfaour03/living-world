// Second exam. Written after reading the rules but before measuring anything, with pass marks fixed first.
//   node scripts/exam2.ts run <out.json> <seed> [years,towns,people]
//   node scripts/exam2.ts mark <out.json...>
// Figures marked * are from memory of the literature; the others from abstracts and search summaries.
import { readFileSync, writeFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import type { Person } from '../src/sim/types.ts';

type Count = Record<string, [number, number]>;
interface Raw { seed: string; firms: Count; jobless: Count; drift: Count; homes: number[]; hours: Record<string, number>; adultSleep: [number, number]; kin: [number, number][]; age: Record<string, number[]>; spread: [number, number]; traits: [number[], number[]][] }
const YEAR = 48;
const hit = (c: Count, k: string | number, n: number, x: number) => { const e = (c[k] ??= [0, 0]); e[0] += n; e[1] += x; };
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const KEYS = ['open', 'consc', 'extra', 'agree', 'neuro'] as const;

function run(out: string, seed: string, years: number, towns: number, population: number) {
  const R = new Realm({ seed, towns, population });
  const raw: Raw = { seed, firms: {}, jobless: {}, drift: {}, homes: [], hours: {}, adultSleep: [0, 0], kin: [], age: {}, spread: [0, 0], traits: [] };
  const born = new Map<object, number>(), spell = new Map<Person, number>(), was = new Map<Person, number[]>(), ranks = new Map<Person, number[]>();
  const old = new Set<object>();
  for (const s of R.towns) for (const b of s.businesses) old.add(b);
  const people = () => R.towns.flatMap((s) => s.living.filter((p) => p.alive));
  const vary = () => mean(R.towns.map((s) => mean(KEYS.map((k) => sd(s.living.filter((p) => p.alive && s.age(p) >= 16 && s.age(p) < 40).map((p) => p.t[k]))))).filter(Number.isFinite));
  raw.spread[0] = vary();
  for (let day = 1; day <= years * YEAR; day++) {
    for (let i = 0; i < 144; i++) {
      R.step();
      if (day > (years - 1) * YEAR && i % 6 === 0) R.towns.forEach((s) => { for (const p of s.living) if (p.alive && !p.away) {
        const k = p.act.arrived ? p.act.kind : 'moving';
        raw.hours[k] = (raw.hours[k] ?? 0) + 1;
        if (s.age(p) >= 18 && i % 6 === 0) { raw.adultSleep[0]++; if (k === 'sleep') raw.adultSleep[1]++; }
      } });
    }
    for (const s of R.towns) {
      const now = new Set<object>(s.businesses);
      for (const b of s.businesses) if (!old.has(b) && b.ownerId >= 0) { if (!born.has(b)) born.set(b, day); hit(raw.firms, Math.floor((day - born.get(b)!) / YEAR), 1 / YEAR, 0); }
      for (const b of old) if (!now.has(b) && s.world.buildings.includes(b as never)) old.delete(b);
      for (const [b, d] of born) if (!now.has(b) && s.world.buildings.includes(b as never)) { hit(raw.firms, Math.floor((day - d) / YEAR), 0, 1); born.delete(b); }
      for (const p of s.living) {
        if (!p.alive) continue;
        const a = s.age(p);
        if (a < 18 || a >= 60) { spell.delete(p); continue; }
        if (p.jobId < 0) spell.set(p, (spell.get(p) ?? 0) + 1);
        const n = spell.get(p);
        if (n !== undefined) { hit(raw.jobless, n <= 6 ? 0 : n <= 12 ? 1 : n <= 24 ? 2 : n <= 48 ? 3 : 4, 1, p.jobId >= 0 ? 1 : 0); if (p.jobId >= 0) spell.delete(p); }
      }
      if (day % YEAR === 0) {
        const A = s.living.filter((p) => p.alive && s.age(p) >= 25);
        for (const p of s.living) if (p.alive && s.age(p) >= 14) {
          const v = was.get(p);
          if (v) hit(raw.drift, Math.floor(s.age(p) / 10) * 10, 1, Math.sqrt(mean(v.map((x, k) => (x - p.v[k]) ** 2))));
          was.set(p, p.v.slice());
        }
        // standing in wealth among people of about the same age
        for (const p of A) { const peers = A.filter((q) => Math.abs(s.age(q) - s.age(p)) <= 6); if (peers.length >= 8) { const r = peers.filter((q) => q.money < p.money).length / (peers.length - 1); ranks.set(p, [...(ranks.get(p) ?? []), r]); } }
        if (day === years * YEAR) {
          const all = A.map((p) => p.money).sort((x, y) => x - y), mid = all[all.length >> 1] || 1;
          for (const p of A) (raw.age[String(Math.floor(s.age(p) / 10) * 10)] ??= []).push(p.money / mid);
          for (const h of s.world.byType.house) if (h.residents.length) raw.homes.push(h.residents.length);
          for (const p of s.people) for (const id of p.children) {
            const c = s.people[id], rp = ranks.get(p), rc = ranks.get(c);
            if (rp && rc && rp.length >= 3 && rc.length >= 3) raw.kin.push([mean(rp), mean(rc)]);
            if (c && c.birthDay > 0) raw.traits.push([KEYS.map((k) => p.t[k]), KEYS.map((k) => c.t[k])]);
          }
        }
      }
    }
  }
  raw.spread[1] = vary();
  const heads = people().length * YEAR;
  for (const k in raw.hours) raw.hours[k] /= heads;
  writeFileSync(out, JSON.stringify(raw));
}
type Mark = 'pass' | 'part' | 'fail';
const say = (name: string, real: string, got: string, m: Mark) => console.log(`${m.toUpperCase().padEnd(4)} ${name}\n       real: ${real}\n       here: ${got}`);
const band = (v: number, a: [number, number], b: [number, number]): Mark => (v >= a[0] && v <= a[1] ? 'pass' : v >= b[0] && v <= b[1] ? 'part' : 'fail');
function line(x: number[], y: number[]) { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return { slope: a / b, r: a / Math.sqrt(b * c) }; }

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'run') { const [y, t, n] = (rest[2] ?? '20,5,150').split(',').map(Number); run(rest[0], rest[1], y, t, n); }
else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Raw);
  const pool = (k: 'firms' | 'jobless' | 'drift') => { const o = new Map<number, [number, number]>(); for (const w of W) for (const [a, [n, x]] of Object.entries(w[k])) { const e = o.get(+a) ?? [0, 0]; e[0] += n; e[1] += x; o.set(+a, e); } return [...o].sort((a, b) => a[0] - b[0]); };
  console.log(`${W.length} worlds: ${W.map((w) => w.seed).join(', ')}\n`);
  const F = pool('firms'); let s5 = 1; const hz = F.map(([a, [n, x]]) => { const h = n > 5 ? x / n : 0; if (a < 5) s5 *= Math.exp(-h); return [a, h] as const; });
  const e = mean(hz.filter(([a]) => a < 3).map((x) => x[1])), l = mean(hz.filter(([a]) => a >= 5 && a < 12).map((x) => x[1]));
  say('Half of new businesses are gone in five years', 'about 51% last five years, and the risk falls with age (SBA; BLS)', `${(100 * s5).toFixed(0)}% last five years; yearly risk ${(100 * e).toFixed(0)}% when young, ${(100 * l).toFixed(0)}% after five`, s5 >= 0.38 && s5 <= 0.65 && l < e ? 'pass' : s5 >= 0.25 && s5 <= 0.8 ? 'part' : 'fail');
  const J = pool('jobless').map(([, [n, x]]) => (100 * x) / n);
  say('The longer out of work, the harder to get back in', 'the chance of finding work falls as the spell drags on (Kroft et al. 2013)', `chance per day: ${J.map((x) => x.toFixed(1) + '%').join(', ')} (first week, second, to 24, to 48, longer)`, J[4] < J[0] * 0.6 && J[3] < J[1] ? 'pass' : J[4] < J[0] * 0.85 ? 'part' : 'fail');
  const D = pool('drift').filter(([, [n]]) => n > 60).map(([a, [n, x]]) => [a, x / n] as const);
  const young = mean(D.filter(([a]) => a < 20 || a === 20).map((x) => x[1])), mid = mean(D.filter(([a]) => a >= 40).map((x) => x[1]));
  say('Views settle after the impressionable years', 'openness to change peaks in late adolescence and early adulthood (Krosnick & Alwin 1989)', `yearly change by age: ${D.map(([a, x]) => `${a}s ${x.toFixed(3)}`).join(', ')}`, young > mid * 1.25 ? 'pass' : young > mid * 1.08 ? 'part' : 'fail');
  const H = W.flatMap((w) => w.homes);
  say('Four or five to a house', 'about 4.4 to 4.8 per household in England before industry (Laslett)', `${mean(H).toFixed(2)} on average; ${[1, 2, 3, 4, 5, 6, 7].map((k) => `${k}${k === 7 ? '+' : ''}: ${((100 * H.filter((x) => (k === 7 ? x >= 7 : x === k)).length) / H.length).toFixed(0)}%`).join(', ')}`, band(mean(H), [3.9, 5.3], [3.2, 6]));
  const hr = (k: string) => mean(W.map((w) => w.hours[k] ?? 0));
  const kinds = [...new Set(W.flatMap((w) => Object.keys(w.hours)))].sort((a, b) => hr(b) - hr(a));
  say('A human day', 'about 9 hours in bed and 2.6 in the economy averaged over everyone, more work where people are poor (Fajzel et al. 2023)', kinds.slice(0, 10).map((k) => `${k} ${hr(k).toFixed(1)}h`).join(', '), hr('sleep') >= 8 && hr('sleep') <= 10 && hr('work') >= 2 && hr('work') <= 5 ? 'pass' : hr('sleep') >= 7 && hr('sleep') <= 11 ? 'part' : 'fail');
  const K = W.flatMap((w) => w.kin), k = line(K.map((x) => x[0]), K.map((x) => x[1]));
  say('Fortunes run in families', 'strong passing on of wealth in farming societies (Borgerhoff Mulder et al. 2009), rank slope about 0.3 to 0.5*', `rank slope ${k.slope.toFixed(2)} over ${K.length} pairs`, band(k.slope, [0.2, 0.6], [0.1, 0.75]));
  const md = (a: number[]) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const G = [20, 30, 40, 50, 60, 70].map((a) => [a, md(W.flatMap((w) => w.age[a] ?? []))] as const), top = G.reduce((a, b) => (b[1] > a[1] ? b : a));
  say('Savings build through working life', 'typical wealth rises to about retirement and then levels or falls (life cycle*)', G.map(([a, x]) => `${a}s ${x.toFixed(2)}`).join(', '), top[0] >= 40 && top[0] <= 60 && G[1][1] < top[1] * 0.85 ? 'pass' : top[0] >= 40 ? 'part' : 'fail');
  const T = W.flatMap((w) => w.traits), pr = mean(KEYS.map((_, i) => line(T.map((x) => x[0][i]), T.map((x) => x[1][i])).r)), sp = mean(W.map((w) => w.spread[1] / w.spread[0]));
  say('Children take after their parents, loosely', 'personality r about 0.1 to 0.2 between parent and child*, with as much variety in each generation', `r ${pr.toFixed(2)}; variety among the young is ${(100 * sp).toFixed(0)}% of what it was at the start`, pr >= 0.07 && pr <= 0.27 && sp > 0.9 && sp < 1.12 ? 'pass' : pr <= 0.35 && sp > 0.8 ? 'part' : 'fail');
}

// How do ideas appear, spread and get lost? One line per town and year. Changes no rule and only reads the world.
//   node scripts/knowhow.mjs run out.json <seed> base 40,5,150      then      node scripts/knowhow.mjs report out*.json
import { readFileSync, writeFileSync } from 'node:fs';
import { ARTS, bits, knowHow } from '../src/sim/arts.ts';
import { Realm } from '../src/sim/realm.ts';
const [mode, ...rest] = process.argv.slice(2), YEAR = 48;
if (mode === 'run') {
  const [out, seed] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  const R = new Realm({ seed, towns, population }), rows = [], was = new Map();
  for (let y = 0; y < years; y++) {
    const now = new Map();
    for (let d = 0; d < YEAR; d++) {
      for (let k = 0; k < 144; k++) R.step();
      for (const s of R.towns) {
        const L = s.living.filter((p) => p.alive); if (!L.length) continue;
        const e = now.get(s) ?? { t: s.idx, y, days: 0, pop: 0, hungry: 0, found: 0, lost: 0, came: 0 }; now.set(s, e);
        e.days++; e.pop += L.length; e.hungry += L.filter((p) => p.starving).length;
        const w = was.get(s) ?? { known: s.known, inv: s.totals.inventions ?? 0, gone: s.totals.forgotten ?? 0 }, inv = s.totals.inventions ?? 0, gone = s.totals.forgotten ?? 0;
        const fresh = bits(s.known & ~w.known);
        e.found += inv - w.inv; e.lost += gone - w.gone; e.came += Math.max(0, fresh - (inv - w.inv));
        was.set(s, { known: s.known, inv, gone });
      }
    }
    for (const [s, e] of now) {
      const hands = ['farm', 'workshop'].flatMap((k) => s.world.byType[k].flatMap((b) => b.employees.map((id) => [s.people[id], k === 'farm'])));
      const old = s.living.filter((p) => p.alive && s.age(p) >= 18);
      rows.push({ ...e, known: bits(s.known), hands: hands.length, does: hands.reduce((a, [p, f]) => a + knowHow(p, f), 0), who: ARTS.map((_, i) => old.filter((p) => (p.arts >> i) & 1).length), adults: old.length });
    }
  }
  writeFileSync(out, JSON.stringify({ seed, rows }));
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), sum = (S, k) => S.reduce((a, e) => a + e[k], 0), N = (e) => e.pop / e.days;
  let z = 9; const rnd = () => ((z = (z * 48271) % 2147483647) / 2147483647), draws = Array.from({ length: 500 }, () => W.map(() => W[Math.floor(rnd() * W.length)]));
  const say = (n, f, d = 2) => { const g = (A) => f(A.flatMap((w) => w.rows)), v = draws.map(g).filter(Number.isFinite).sort((a, b) => a - b); console.log(`  ${n.padEnd(66)} ${g(W).toFixed(d)} (${v[Math.floor(v.length * 0.025)]?.toFixed(d)} to ${v[Math.floor(v.length * 0.975)]?.toFixed(d)})`); };
  const last = Math.max(...W.flatMap((w) => w.rows.map((e) => e.y)));
  console.log(`${W.length} worlds, ${last + 1} years, 95% range by redrawing whole worlds\n\nIDEAS, per town in ten years`);
  for (const [k, n] of [['found', 'new to the town, hit on there'], ['came', 'new to the town, brought by someone'], ['lost', 'forgotten']]) say(n, (S) => (10 * YEAR * sum(S, k)) / sum(S, 'days'));
  console.log('\nOVER TIME (a town knows at most 16; the start of a day\'s work is 1.00 for whoever knows the three common ones)');
  for (let y = 0; y <= last; y += Math.max(1, Math.round((last + 1) / 8))) { const at = (S) => S.filter((e) => e.y === y); say(`year ${y + 1}: known in a town`, (S) => sum(at(S), 'known') / at(S).length, 1); say(`year ${y + 1}: what a hand gets done in a day`, (S) => sum(at(S), 'does') / sum(at(S), 'hands') / 1.01); }
  console.log('\nWHO KNOWS MORE, and when are ideas found');
  const rate = (S, k) => sum(S, k) / sum(S, 'hands');
  for (const [a, b, n] of [[0, 80, 'under 80'], [80, 120, '80 to 120'], [120, 180, '120 to 180'], [180, 1e9, '180 and over']]) say(`known in towns of ${n}`, (S) => { const T = S.filter((e) => N(e) >= a && N(e) < b); return sum(T, 'known') / T.length; }, 1);
  const mean = (S) => sum(S, 'hungry') / sum(S, 'pop');
  say('ideas a hand in hungry years against others (1: need makes no difference)', (S) => { const m = mean(S), H = S.filter((e) => e.hungry / e.pop > m); return rate(H, 'found') / rate(S.filter((e) => !H.includes(e)), 'found'); });
  console.log('\nSHARE OF GROWN-UPS WHO KNOW IT, first year and last');
  ARTS.forEach((a, i) => { const at = (y) => { const T = W.flatMap((w) => w.rows).filter((e) => e.y === y); return Math.round((100 * T.reduce((q, e) => q + e.who[i], 0)) / sum(T, 'adults')); }; console.log(`  ${a.at.padEnd(9)} ${a.name.padEnd(42)} ${String(at(0)).padStart(3)}% ${String(at(last)).padStart(3)}%`); });
}

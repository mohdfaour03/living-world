// Who keeps small children alive? Births, and deaths under five by whether the mother lives; hunger; how long people live.
//   node scripts/cradle.mjs run <out.json> <seed> <variant> [years,towns,people]      node scripts/cradle.mjs report <out*.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { CARE } from '../src/sim/care.ts';
import { Realm } from '../src/sim/realm.ts';

const WAYS = { base: { milk: false, birth: false, table: false, purse: false }, milk: { birth: false, table: false, purse: false }, care: { table: false, purse: false }, table: { purse: false }, purse: {}, handhalf: { hand: 0.5, table: false, purse: false }, handdouble: { hand: 2, table: false, purse: false }, noshare: { shared: 0, table: false, purse: false } };
const YEAR = 48, BANDS = ['0 to 6 months', '6 to 24 months', '2 to 5 years'], band = (a) => (a < 0.5 ? 0 : a < 2 ? 1 : 2), [mode, ...rest] = process.argv.slice(2);
if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '20,5,150').split(',').map(Number);
  Object.assign(CARE, WAYS[variant]);
  const R = new Realm({ seed, towns, population }), two = () => BANDS.map(() => [0, 0]);
  const o = { seed, variant, years, births: 0, childbed: 0, kids: { both: two(), noMother: two(), noFather: two() }, life: Array.from({ length: 20 }, () => [0, 0]), first: [0, 0], fertile: Array.from({ length: 6 }, () => [0, 0]), days: [0, 0, 0], hungry: [0, 0, 0], starved: [0, 0], people: [] };
  const last = new Map(), known = new Set(), strange = new Set();
  for (const s of R.towns) for (const p of s.living) { known.add(p); strange.add(p); }
  for (let day = 1; day <= years * YEAR; day++) {
    for (let i = 0; i < 144; i++) R.step();
    for (const [p, l] of last) if (!p.alive) {
      last.delete(p); if (p.gone === 'left') continue;
      o.life[l.g][1]++; if (l.age < 1) o.first[1]++;
      if (l.kin) o.kids[l.kin][l.b][1]++;
      if (p.cause === 'childbirth') o.childbed++;
      if (p.cause === 'starvation') o.starved[l.age < 5 ? 0 : 1]++;
    }
    let n = 0;
    for (const s of R.towns) for (const p of s.living) {
      if (!p.alive) continue; n++;
      const age = s.age(p), b = band(age), z = age < 5 ? 0 : age < 16 ? 1 : 2;
      if (!known.has(p)) { known.add(p); if (age < 0.1 && !p.origin) { o.births++; const m = p.parents.map((id) => s.people[id]).find((q) => q.sex === 'f'); if (m) { const k = Math.floor((s.age(m) - 18) / 5); if (o.fertile[k]) o.fertile[k][1]++; } } else strange.add(p); }
      let kin = null;
      if (age < 5 && p.parents.length === 2 && !strange.has(p)) { const [x, y] = p.parents.map((id) => s.people[id]), m = x.sex === 'f' ? x : y, f = m === x ? y : x; kin = !m.alive && m.gone !== 'left' ? 'noMother' : !f.alive && f.gone !== 'left' ? 'noFather' : 'both'; o.kids[kin][b][0] += 1 / YEAR; }
      const g = Math.min(19, Math.floor(age / 5)); o.life[g][0] += 1 / YEAR; if (age < 1) o.first[0] += 1 / YEAR;
      if (p.sex === 'f' && age >= 18 && age < 48) o.fertile[Math.floor((age - 18) / 5)][0] += 1 / YEAR;
      o.days[z]++; if (p.starving) o.hungry[z]++;
      last.set(p, { age, b, g, kin });
    }
    if (day % YEAR === 0) o.people.push(n);
  }
  writeFileSync(out, JSON.stringify(o));
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), by = (v) => W.filter((w) => w.variant === v), sum = (A, f) => A.reduce((a, w) => a + f(w), 0), pad = (s, n = 11) => String(s).padStart(n);
  const rate = (A, k, bs) => sum(A, (w) => bs.reduce((a, b) => a + w.kids[k][b][1], 0)) / Math.max(1e-9, sum(A, (w) => bs.reduce((a, b) => a + w.kids[k][b][0], 0)));
  let z = 11; const rnd = () => ((z = (z * 48271) % 2147483647) / 2147483647), draw = (A) => A.map(() => A[Math.floor(rnd() * A.length)]);
  const range = (A, f, n = 2) => { const x = []; for (let k = 0; k < 2000; k++) x.push(f(draw(A))); x.sort((a, b) => a - b); return `${f(A).toFixed(n)} (${x[50].toFixed(n)} to ${x[1949].toFixed(n)})`; };
  const V = Object.keys(WAYS).filter((v) => by(v).length), all = [0, 1, 2];
  for (const [k, l] of [['noMother', 'the mother has died'], ['noFather', 'the father has died']]) { console.log(`\nDANGER WHEN ${l}, times that of children with both, and deaths / years behind it\n${''.padEnd(12)}${['under 5', ...BANDS].map((b) => pad(b, 30)).join('')}`); for (const v of V) { const A = by(v); console.log(v.padEnd(12) + [all, [0], [1], [2]].map((bs) => pad(`${range(A, (S) => rate(S, k, bs) / rate(S, 'both', bs), 1)} ${sum(A, (w) => bs.reduce((a, b) => a + w.kids[k][b][1], 0))}/${sum(A, (w) => bs.reduce((a, b) => a + w.kids[k][b][0], 0)).toFixed(0)}`, 30)).join('')); } }
  console.log(`\n${''.padEnd(12)}${['worlds', 'births', 'die <1 /1000', 'die <5 /1000', 'mothers/1000', 'kids/woman', 'life exp.', 'people, end', 'starve %', 'under 5 %', '5 to 15 %', 'grown %', 'starved/yr'].map((h) => pad(h, 13)).join('')}`);
  for (const v of V) {
    const A = by(v), q = (g) => { const y = sum(A, (w) => w.life[g][0]), m = y ? sum(A, (w) => w.life[g][1]) / y : 1; return Math.min(1, (5 * m) / (1 + 2.5 * m)); }; let l = 1, e = 0; for (let g = 0; g < 20; g++) { const d = l * q(g); e += 5 * (l - d / 2); l -= d; }
    const B = sum(A, (w) => w.births), h = (i) => ((100 * sum(A, (w) => w.hungry[i])) / sum(A, (w) => w.days[i])).toFixed(2), D = sum(A, (w) => w.days[0] + w.days[1] + w.days[2]);
    console.log(v.padEnd(12) + [A.length, B, ((1000 * sum(A, (w) => w.first[1])) / B).toFixed(0), (1000 * q(0)).toFixed(0), ((1000 * sum(A, (w) => w.childbed)) / B).toFixed(1), (5 * [0, 1, 2, 3, 4, 5].reduce((a, k) => a + sum(A, (w) => w.fertile[k][1]) / Math.max(1, sum(A, (w) => w.fertile[k][0])), 0)).toFixed(1), e.toFixed(1), (sum(A, (w) => w.people.at(-1)) / A.length).toFixed(0), ((100 * sum(A, (w) => w.hungry[0] + w.hungry[1] + w.hungry[2])) / D).toFixed(2), h(0), h(1), h(2), ((100 * YEAR * sum(A, (w) => w.starved[0] + w.starved[1])) / D).toFixed(2)].map((x) => pad(x, 13)).join(''));
  }
  const B = by('base'); if (B.length) { console.log('\nHUNGER against base, same worlds: change and 95% range'); for (const v of V) if (v !== 'base') { const P = B.map((b) => [b, W.find((w) => w.variant === v && w.seed === b.seed)]).filter((p) => p[1]), h = (S, i) => sum(S, (p) => p[i].hungry[0] + p[i].hungry[1] + p[i].hungry[2]) / sum(S, (p) => p[i].days[0] + p[i].days[1] + p[i].days[2]); console.log(v.padEnd(12) + range(P, (S) => 100 * (h(S, 1) / h(S, 0) - 1), 0) + ' %'); } }
}

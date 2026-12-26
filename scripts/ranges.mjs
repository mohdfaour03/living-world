// Are the 95% ranges of this project as wide as they say? Takes pairs of worlds that differ in nothing but their dice (houses.mjs, variants
// three and threedice). In every trial a coin decides for each pair which world is called old and which new, so that nothing can differ but by
// chance. Then the range is made as houses.mjs makes it, and counted when it leaves none out. An honest 95% range does so in 5 of 100 trials.
//   node scripts/ranges.mjs report <out*.json>
import { readFileSync } from 'node:fs';
const [, ...files] = process.argv.slice(2), W = files.map((f) => JSON.parse(readFileSync(f, 'utf8')));
const TRIALS = +(process.env.TRIALS || 1000), DRAWS = 1000;
const sum = (a) => a.reduce((x, y) => x + y, 0), years = (w) => w.towns.flatMap((t) => t.year.slice(1)), py = (y) => y.py, one = () => 1;
const cause = (c) => (y) => 1000 * sum(Object.entries(y.why ?? {}).filter(([k]) => k.endsWith(': ' + c)).map((x) => x[1]));
const causes = [...new Set(W.flatMap((w) => years(w).flatMap((y) => Object.keys(y.why ?? {}).map((k) => k.split(': ')[1]))))].sort();
// every line of the comparison in houses.mjs is one sum over another
const LINES = [['hungry', (y) => y.hungry * y.py, py], ['deaths', (y) => y.died, py], ...causes.map((c) => ['of ' + c, cause(c), py]), ['births', (y) => y.born, py], ['homeless', (y) => y.homeless * y.py, py],
  ['more than six to a house', (y) => (y.crowd ?? 0) * y.py, py], ['comfort', (y) => (y.comfort ?? 0) * y.py, py], ['worn-down bodies', (y) => (y.body ?? 0) * y.py, py], ['price of goods', (y) => y.goodsP, one], ['price of food', (y) => y.foodP, one],
  ['craft hands', (y) => y.shop + y.site, py], ['people, a world', py, null], ['people in a town', (y) => y.pop, one], ['houses, a world', (y) => y.houses, null]];
const boil = (w) => LINES.map(([, a, b]) => { const Y = years(w); return [sum(Y.map(a)), b ? sum(Y.map(b)) : 1]; });
const P = W.filter((w) => w.variant === 'threedice').map((o) => [o, W.find((w) => w.variant === 'three' && w.seed === o.seed)]).filter((p) => p[1]).map((p) => p.map(boil));
let q = 20261226; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647), pick = (n) => Math.floor(draw() * n);
const test = (n) => {
  const miss = LINES.map(() => 0), per = {};
  for (let t = 0; t < TRIALS; t++) {
    // n pairs out of all, none twice, each turned round or not by a coin
    const ids = P.map((_, i) => i); for (let i = 0; i < n; i++) { const j = i + pick(ids.length - i); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    const S = ids.slice(0, n).map((i) => (draw() < 0.5 ? P[i] : [P[i][1], P[i][0]]));
    const r = LINES.map(() => []);
    for (let k = 0; k < DRAWS; k++) {
      const d = Array.from({ length: n }, () => S[pick(n)]);
      for (let l = 0; l < LINES.length; l++) { let a = 0, b = 0, c = 0, e = 0; for (const [x, y] of d) { a += x[l][0]; b += x[l][1]; c += y[l][0]; e += y[l][1]; } const v = c / e - a / b; if (Number.isFinite(v)) r[l].push(v); }
    }
    let out = 0;
    r.forEach((v, l) => { v.sort((a, b) => a - b); if (v[Math.floor(v.length * 0.025)] > 0 || v[Math.floor(v.length * 0.975)] < 0) { miss[l]++; out++; } });
    per[out] = (per[out] ?? 0) + 1;
  }
  const pc = (x) => ((100 * x) / TRIALS).toFixed(1).padStart(5) + '%', atLeast = (m) => sum(Object.entries(per).filter(([k]) => +k >= m).map((x) => x[1]));
  console.log(`\n${n} pairs, ${TRIALS} trials: ranges that leave none out although nothing differs. All ${LINES.length} lines ${((100 * sum(miss)) / TRIALS / LINES.length).toFixed(1)}%`);
  LINES.forEach(([k], l) => console.log(`  ${k.padEnd(28)} ${pc(miss[l])}`));
  console.log(`  of ${LINES.length} lines, at least 1: ${pc(atLeast(1))}, 2: ${pc(atLeast(2))}, 3: ${pc(atLeast(3))}, 4: ${pc(atLeast(4))}, 6: ${pc(atLeast(6))}`);
};
for (const n of [40, 160]) if (P.length >= n) test(n);
if (P.length < 40) test(P.length);

// Two small towns, some years of watching and then of choosing by the head, beside the same world on the old rules.
// usage: node choose.mjs <root> <seed> <years> [from=3] [towns=2] [population=60] [gates=1] [share=1]
import { pathToFileURL } from 'node:url';
const [root, seed, years, from = 3, towns = 2, population = 60, gates = 1, share = 1] = process.argv.slice(2), imp = (f) => import(pathToFileURL(`${root}/src/sim/${f}.ts`).href);
const { Realm } = await imp('realm'), D = await imp('deeds'), lore = await imp('lore');
const { LORE, TALLY, TRACE, DEED_NAME, KIND_NAME, PART_NAME } = D;
function run(on) {
  LORE.watch = LORE.choose = on; LORE.from = +from; LORE.gates = !!+gates; LORE.share = +share;
  for (const k in TALLY) TALLY[k] = 0;
  const count = {}, hours = {}; let t0 = Date.now();
  TRACE.ended = (sim, p, w, out) => { if (!D.chooser(sim, p)) return; const y = lore.way(w), k = DEED_NAME[y.deed]; count[k] = (count[k] ?? 0) + 1; hours[k] = (hours[k] ?? 0) + out.ticks / 6; };
  const R = new Realm({ seed, towns: +towns, population: +population }), rows = [];
  for (let y = 0; y < years; y++) {
    const d0 = R.towns.map((t) => t.totals.deaths), th0 = R.towns.map((t) => t.totals.thefts); let starving = 0, n = 0, hungry = 0;
    for (let d = 0; d < 48; d++) { for (let i = 0; i < 144; i++) R.step(); for (const t of R.towns) for (const p of t.living) { n++; if (p.starving) starving++; if (p.hunger < 0.25) hungry++; } }
    rows.push(`  year ${y + 1}: people ${R.towns.map((t) => t.living.length).join('+')} deaths ${R.towns.map((t, i) => t.totals.deaths - d0[i]).join('+')} thefts ${R.towns.map((t, i) => t.totals.thefts - th0[i]).join('+')} starving ${(100 * starving / n).toFixed(2)}% hungry ${(100 * hungry / n).toFixed(1)}% ${Math.round((Date.now() - t0) / 100) / 10}s`); t0 = Date.now();
  }
  LORE.watch = LORE.choose = false; TRACE.ended = undefined;
  return { R, rows, count, hours, tally: { ...TALLY } };
}
const a = run(false); console.log('OLD RULES'); console.log(a.rows.join('\n'));
const b = run(true); console.log(`WATCH ${from} YEARS, THEN CHOOSE (gates ${gates}, share ${share})`); console.log(b.rows.join('\n'));
console.log('tally', JSON.stringify(b.tally));
const tot = Object.values(b.hours).reduce((x, y) => x + y, 0);
console.log('hours of choosers by deed (% of all, and times):', Object.entries(b.hours).sort((x, y) => y[1] - x[1]).map(([k, h]) => `${k} ${(100 * h / tot).toFixed(1)}% x${b.count[k]}`).join(', '));
const ends = (R) => R.towns.map((t) => t.living.length);
console.log('people at the end: old', ends(a.R).join('+'), 'head', ends(b.R).join('+'), 'ratio', ends(b.R).map((n, i) => (n / ends(a.R)[i]).toFixed(2)).join(' '));
// what one person knows
const t = b.R.towns[0], who = t.living.filter((p) => p.head && t.age(p) > 25)[3];
if (who) { console.log(`\n${who.first} ${who.last}, ${Math.floor(t.age(who))}, knows ${who.head.nWays} ways; the ten done most:`);
  for (const r of lore.list(who.head, D.levelsOf(t, who), D.weightsOf(t, who)).sort((x, y) => y.times - x.times).slice(0, 10))
    console.log(`  ${DEED_NAME[r.deed]} (${KIND_NAME[r.what]}, ${KIND_NAME[r.with]}) ${PART_NAME[r.part]}: ${r.kinds.map((k, j) => `${k < 0 ? D.NEED_NAME[lore.need(k)] : KIND_NAME[k]} ${r.amounts[j] > 0 ? '+' : ''}${r.amounts[j].toFixed(2)}`).join(', ')}; comes to something ${Math.round(100 * r.came)}%, ${Math.round(r.ticks)} ticks, done ${Math.round(r.times)}x, pays ${r.pays.toFixed(3)}`);
  console.log('  worth of a unit:', Array.from(who.head.kind.subarray(0, who.head.nKinds)).map((k, i) => `${KIND_NAME[k]} ${who.head.worth[i].toFixed(3)}`).join(', '), '| a tick of their time', who.head.time.toFixed(4)); }

// For each deed in the years of choosing: how much of people's time it takes, what a doing of it paid and what they believed it pays,
// by the head's own yardstick (lore.pays at the relief they are used to). Beside it: cold hearths and work done, old rules and choosing.
// usage: node ways.mjs <root> <seed> [years=8] [from=3]
import { pathToFileURL } from 'node:url';
const [root, seed, years = 8, from = 3] = process.argv.slice(2), imp = (f) => import(pathToFileURL(`${root}/src/sim/${f}.ts`).href);
const { Realm } = await imp('realm'), D = await imp('deeds'), lore = await imp('lore');
const { LORE, TRACE, DEED_NAME } = D;
function run(on) {
  LORE.watch = LORE.choose = on; LORE.from = +from;
  const by = DEED_NAME.map(() => ({ n: 0, ticks: 0, paid: 0, came: 0, m: 0, held: 0 })); let k = 0;
  TRACE.ended = (sim, p, w, out) => {
    if (!D.chooser(sim, p)) return;
    const y = lore.way(w), b = by[y.deed];
    b.n++; b.ticks += out.ticks; b.came += out.came; b.paid += lore.pays(p.head, out);
    if (k++ % 20 === 0) { const r = lore.list(p.head).find((x) => x.way === w); if (r) { b.m++; b.held += r.pays; } }
  };
  const R = new Realm({ seed, towns: 2, population: 60 }); let cold = 0, homes = 0, worked = 0, adults = 0;
  for (let d = 0; d < years * 48; d++) {
    for (let i = 0; i < 144; i++) { R.step(); if (d >= from * 48 && i === 66) for (const t of R.towns.slice(0, 2)) for (const p of t.living) { const a = t.age(p); if (a >= 16 && a < 65 && !p.away) { adults++; if (p.act.kind === 'work') worked++; } } }
    if (d >= from * 48) for (const t of R.towns.slice(0, 2)) for (const h of t.world.byType.house) if (h.residents.length) { homes++; if (h.cold) cold++; }
  }
  LORE.watch = LORE.choose = false; TRACE.ended = undefined;
  return { by, cold: cold / homes, atWork: worked / adults, people: R.towns.slice(0, 2).map((t) => t.living.length) };
}
const a = run(false), b = run(true), all = b.by.reduce((s, x) => s + x.ticks, 0);
console.log(`${seed}: years ${+from + 1} to ${years}. People at the end: old rules ${a.people.join('+')}, choosing ${b.people.join('+')}.`);
console.log(`Hearths cold on a day: old rules ${(100 * a.cold).toFixed(1)}%, choosing ${(100 * b.cold).toFixed(1)}%. Adults of 16 to 64 at work at eleven in the morning: old rules ${(100 * a.atWork).toFixed(1)}%, choosing ${(100 * b.atWork).toFixed(1)}%.`);
console.log('deed | % of choosers\' time | times | ticks a time | came to something | paid, a doing | believed, a doing | paid, an hour');
for (const [i, x] of b.by.map((x, i) => [i, x]).sort((p, q) => q[1].ticks - p[1].ticks)) if (x.n)
  console.log(`${DEED_NAME[i]} | ${(100 * x.ticks / all).toFixed(1)} | ${x.n} | ${(x.ticks / x.n).toFixed(1)} | ${(100 * x.came / x.n).toFixed(0)}% | ${(x.paid / x.n).toFixed(4)} | ${x.m ? (x.held / x.m).toFixed(4) : '-'} | ${x.ticks ? (6 * x.paid / x.ticks).toFixed(4) : '-'}`);

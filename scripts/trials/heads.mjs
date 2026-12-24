// What a few people know after so many days of watching (old rules), as the head has it. usage: node heads.mjs <root> <seed> <days> [choose from year]
import { pathToFileURL } from 'node:url';
const [root, seed, days, from = 99] = process.argv.slice(2), imp = (f) => import(pathToFileURL(`${root}/src/sim/${f}.ts`).href);
const { Realm } = await imp('realm'), D = await imp('deeds'), lore = await imp('lore');
const { LORE, DEED_NAME, KIND_NAME, PART_NAME, NEED_NAME } = D;
LORE.watch = LORE.choose = true; LORE.from = +from;
const R = new Realm({ seed, towns: 2, population: 60 });
for (let i = 0; i < days * 144; i++) R.step();
const t = R.towns[0], show = (who) => {
  const h = who.head, lv = D.levelsOf(t, who), wt = D.weightsOf(t, who);
  console.log(`\n${who.first} ${who.last}, ${Math.floor(t.age(who))}, ${who.jobId >= 0 ? 'works at ' + t.world.buildings[who.jobId].type : 'no place'}, knows ${h.nWays} ways. A tick of their time: ${h.time.toFixed(5)}. Levels now: ${lv.map((x) => x.toFixed(2)).join(' ')}`);
  console.log('  worth of a unit:', Array.from(h.kind.subarray(0, h.nKinds)).map((k, i) => `${KIND_NAME[k]} ${h.worth[i].toFixed(4)}${h.given[i] ? ' (given)' : ''}`).join(', '), '| relief:', Array.from(h.relief).map((x, j) => `${NEED_NAME[j]} ${x.toFixed(3)}`).join(', '));
  for (const r of lore.list(h, lv, wt).sort((x, y) => x.part - y.part || y.times - x.times).filter((r) => r.times >= 2))
    console.log(`  [${r.part}] ${DEED_NAME[r.deed]} @${KIND_NAME[r.with]}: ${r.kinds.map((k, j) => `${k < 0 ? NEED_NAME[lore.need(k)] : KIND_NAME[k]} ${r.amounts[j] > 0 ? '+' : ''}${r.amounts[j].toFixed(3)}`).join(', ')} | came ${Math.round(100 * r.came)}% ticks ${r.ticks.toFixed(1)} x${Math.round(r.times)} ev ${r.evidence.toFixed(1)} spread ${r.spread.toExponential(1)} pays-now ${r.pays.toFixed(4)}`);
};
const grown = t.living.filter((p) => p.head && t.age(p) > 20);
show(grown.find((p) => p.jobId >= 0 && t.world.buildings[p.jobId].type === 'farm') ?? grown[0]);
show(grown.find((p) => p.jobId < 0) ?? grown[1]);

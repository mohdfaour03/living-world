// Run one whole island and report which real-world patterns it reproduces, inside towns and between them.
// Usage: node scripts/patterns.ts [years] [towns] [people per town] [seed]
import { Realm } from '../src/sim/realm.ts';
import { analyse } from '../src/sim/patterns.ts';
import { analyseRealm } from '../src/sim/realmPatterns.ts';
import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../src/sim/types.ts';
const [years, towns, population] = [2, 3, 4].map((i, k) => Number(process.argv[i] ?? [30, 6, 170][k]));
const seed = process.argv[5] ?? 'alder';
const R = new Realm({ seed, towns, population });
for (let i = 0; i < years * DAYS_PER_YEAR * TICKS_PER_DAY; i++) R.step();
const live = R.live().filter((i) => R.stats[i].pop >= 60);
const t = R.totals;
console.log(`WORLD ${seed}: ${R.stats.reduce((s, x) => s + x.pop, 0)} people, ${R.live().length} towns, year ${years}; ${t.caravans} caravans, ${t.moved} moved, ${t.wars} wars, ${t.battles} battles, ${t.warDead} dead, ${t.founded} founded, ${t.ruined} abandoned, ${R.lord.filter((l) => l >= 0).length} subject towns, ${R.creeds.length} creeds; ${t.quarrels} quarrels, ${R.chronicle.filter((e) => e.c === 'settled').length} settled, ${R.chronicle.filter((e) => e.c === 'revenge').length} avenged, ${t.feudDead} killed in feuds`);
for (const p of analyseRealm(R)) console.log(`REALM|${p.name}|${p.verdict}|${p.measured}`);
for (const i of live) for (const p of analyse(R.towns[i])) console.log(`TOWN|${p.name}|${p.verdict}|${R.towns[i].townName}: ${p.measured}`);

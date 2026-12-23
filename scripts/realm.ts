// Run the whole island with no display. Usage: node scripts/realm.ts [years] [towns] [people per town] [seed] [report every n years]
import { Realm } from '../src/sim/realm.ts';
import { creedShares } from '../src/sim/creed.ts';
import { charterName, lawText } from '../src/sim/law.ts';
import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../src/sim/types.ts';
const [years, towns, pop] = [2, 3, 4].map((i, k) => Number(process.argv[i] ?? [20, 6, 170][k]));
const seed = process.argv[5] ?? 'alder';
const every = Number(process.argv[6] ?? 5);
const t0 = performance.now();
const R = new Realm({ seed, towns, population: pop });
console.log(`setup ${(performance.now() - t0).toFixed(0)}ms`);
R.site.forEach((s, i) => console.log(`${R.towns[i].townName}: ${R.region.sites[s].kind}, land ${R.region.sites[s].land.toFixed(2)} craft ${R.region.sites[s].craft.toFixed(2)}, days to others ${R.live().filter((j) => j !== i).map((j) => R.route(i, j).days.toFixed(1)).join(' ')}`));
const skip = new Set(['aid', 'quarrel', 'robbed', 'creed', 'schism', 'seized']);
let shown = 0;
const show = () => {
  for (const e of R.chronicle.slice(shown)) if (!skip.has(e.c)) console.log(`   Y${Math.floor(e.t / 144 / 48) + 1} ${e.c} ${R.towns[e.a].townName}${e.b !== undefined ? ' > ' + (e.c === 'settlers' ? 'site' : R.towns[e.b]?.townName) : ''} ${e.s ?? ''} ${e.n ?? ''}${e.m !== undefined ? '/' + e.m : ''}`);
  shown = R.chronicle.length;
};
for (let y = 1; y <= years; y++) {
  const t1 = performance.now();
  for (let i = 0; i < DAYS_PER_YEAR * TICKS_PER_DAY; i++) R.step();
  const ms = (performance.now() - t1) / (DAYS_PER_YEAR * TICKS_PER_DAY);
  if (y % every) continue;
  show();
  console.log(`== year ${y}: ${R.stats.reduce((s, x) => s + x.pop, 0)} people, ${ms.toFixed(2)} ms/tick`, JSON.stringify(R.totals));
  R.towns.forEach((t, i) => {
    if (R.ruined[i]) return console.log(`  ${t.townName} (ruined)`);
    const s = R.stats[i];
    const c = creedShares(t).slice(0, 2).map((x) => `${R.creeds[x.id].name} ${(x.share * 100).toFixed(0)}%`).join(', ');
    const h = t.history[t.history.length - 1];
    const starved = t.people.filter((p) => p.gone === 'dead' && p.cause === 'starvation').length;
    console.log(`  ${t.townName.padEnd(12)} pop ${s.pop} emp ${s.employed.toFixed(2)} wage ${s.wage.toFixed(1)} food$ ${s.price.toFixed(2)} goods$ ${s.goods.toFixed(1)} hungry ${(s.hungry * 100).toFixed(0)}% starved ${starved} mood ${h.mood.toFixed(2)} faith ${s.faith.toFixed(2)} gini ${h.gini.toFixed(2)} wealth ${h.wealth.toFixed(0)} treas ${t.treasury.toFixed(0)} power ${s.power.toFixed(0)} weary ${t.weary.toFixed(2)} vac ${s.vacant} exp/imp ${t.totals.exported.toFixed(0)}/${t.totals.imported.toFixed(0)}${R.lord[i] >= 0 ? ' subject of ' + R.towns[R.lord[i]].townName : ''} | ${c}`);
    console.log(`      ${charterName(t, t.charter)} (${t.charter.how}); ${t.totals.coups} coups; laws: ${t.laws.map((l) => lawText(t, l)).join(' / ') || 'none'}`);
  });
}
const nan = R.towns.some((t) => t.living.some((p) => !Number.isFinite(p.money + p.mood + p.faith + p.health)));
console.log('nan', nan, 'ties', [...R.ties].map(([k, t]) => `${k}:${t.v.toFixed(0)}/${t.trade.toFixed(0)}${t.allied ? 'A' : ''}`).join(' '));

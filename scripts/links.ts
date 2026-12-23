// Switch each connection off and see what the island turns into without it.
//   node scripts/links.ts run <out.jsonl> <seed,...> [cond,...] [years,towns,people]   (safe to run in several parts at once)
//   node scripts/links.ts report <file.jsonl> ...           compare the conditions
//
// Fixed before any result was seen:
//  * Every condition starts from the same worlds, so each is compared with the untouched version of itself.
//  * The world is chaotic: any change at all sends history down another path. "nudge" gives one person one extra coin,
//    and shows how large and how frequent differences are when nothing that matters was changed.
//  * A difference counts when |t| >= 4 across the paired worlds.
//  * DIRECT lists what a connection is written to do. Those are not discoveries; anything else that moves is.
//    Corrected after the first run: people also take on some of the values of whoever they model themselves on, so
//    "copy" acts on variety and regional directly. The first list missed that.
//  * Second, larger test (14 years, 5 towns): the small worlds never saw a war. Its one question, set beforehand:
//    does cutting feud, trade, life or vote change the number of wars?
//  * Third test, on the version with prices, news, feuds, bread protests and laws that shape values. Set beforehand:
//    (1) what each cut changes, as above; (2) whether cutting all eight differs from the eight separate cuts added up;
//    (3) the same for three pairs chosen because the research says they feed each other: talk+ties, life+law, feud+trade.
//    Switching things off is an intervention, which is what a causal claim needs; statistical synergy alone would not
//    license one (Riedl & Rosas 2026).
//    RESULT: the placebo itself passed the bar (inequality, t 4.8). The one untouched run per world was unusually equal by
//    luck, and every comparison leaned on it. So knock-on effects reported from the first three tests are not to be trusted.
//  * Fourth test, fresh worlds, rules set before running: six baselines per world (untouched, and five that differ by one
//    coin to one person), each cut compared with their average, and a bar of |t| >= 5 with 16 worlds, about what 230
//    comparisons call for (0.05 / 230). Each baseline is also held against the other five: if any of those passes the bar,
//    the bar is too low.
//    RESULT: no baseline passed. Corrected afterwards: creeds spread by conversation, so talk -> creeds is built in too.
//    copy -> sorting passes, but mostly because people differ more without copying (sorting / variety hardly moves).
//    What survives: talk and ties each keep friends alike when the other is off; only without both does it vanish.
import { appendFileSync, readFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import { allLinks, type Links } from '../src/sim/culture.ts';
import { measure, type Whole } from '../src/sim/measure.ts';

const [mode, ...rest] = process.argv.slice(2);
const [YEARS, TOWNS, PEOPLE] = mode === 'run' && rest[3] ? rest[3].split(',').map(Number) : [8, 3, 100];
type K = keyof Links;
const KEYS = Object.keys(allLinks()) as K[];
const OFF: Record<string, K[]> = { full: [], nudge: [], nudge2: [], nudge3: [], nudge4: [], nudge5: [], ...Object.fromEntries(KEYS.map((k) => [k, [k]])), 'talk+ties': ['talk', 'ties'], 'life+law': ['life', 'law'], 'feud+trade': ['feud', 'trade'], all: KEYS };
const BASE = ['full', 'nudge', 'nudge2', 'nudge3', 'nudge4', 'nudge5'];
const BAR = 5;
const DIRECT: Record<string, (keyof Whole)[]> = {
  talk: ['variety', 'regional', 'sorting', 'creeds'], ties: ['sorting'], life: ['creeds', 'variety', 'regional'], vote: ['laws', 'orders', 'changes'],
  law: ['exiled', 'gini'], trade: ['caravans', 'gap'], feud: ['quarrels', 'wars', 'revenge'], copy: ['ways', 'variety', 'regional'],
};
const direct = (c: string, k: keyof Whole) => OFF[c].some((x) => DIRECT[x].includes(k));
const RATES = new Set<keyof Whole>(['changes', 'wars', 'quarrels', 'exiled', 'caravans', 'revenge', 'protests']);

function one(seed: string, cond: string): Whole {
  const R = new Realm({ seed, towns: TOWNS, population: PEOPLE });
  for (const k of OFF[cond]) R.links[k] = false;
  const n = BASE.indexOf(cond);
  if (n > 0) R.towns[0].living[n - 1].money += 1;
  const seen: Whole[] = [];
  for (let d = 1; d <= YEARS * 48; d++) {
    for (let i = 0; i < 144; i++) R.step();
    if (d > (YEARS / 2) * 48 && d % 24 === 0) seen.push(measure(R));
  }
  const last = seen[seen.length - 1];
  return Object.fromEntries((Object.keys(last) as (keyof Whole)[]).map((k) => [k, RATES.has(k) ? last[k] : seen.reduce((s, x) => s + x[k], 0) / seen.length])) as unknown as Whole;
}
if (mode === 'run') {
  for (const seed of rest[1].split(',')) for (const cond of rest[2] ? rest[2].split(',') : Object.keys(OFF)) appendFileSync(rest[0], JSON.stringify({ seed, cond, size: [YEARS, TOWNS, PEOPLE], m: one(seed, cond) }) + '\n');
} else {
  const rows = rest.flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { seed: string; cond: string; size?: number[]; m: Whole }));
  const conds = Object.keys(OFF).filter((c) => rows.some((x) => x.cond === c));
  const [Y, N, P] = rows[0].size ?? [YEARS, TOWNS, PEOPLE];
  const at = new Map(rows.map((r) => [`${r.seed}/${r.cond}`, r.m]));
  const seeds = [...new Set(rows.map((r) => r.seed))].filter((s) => conds.every((c) => at.has(`${s}/${c}`)));
  const metrics = Object.keys(rows[0].m) as (keyof Whole)[];
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const T = (a: number[]) => {
    const m = mean(a);
    const sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
    return sd < 1e-12 ? (Math.abs(m) < 1e-12 ? 0 : Math.sign(m) * 99) : m / (sd / Math.sqrt(a.length));
  };
  const bases = BASE.filter((b) => conds.includes(b));
  // the baseline for a world is the average of its near-identical runs; a baseline is never compared with itself
  const base = (s: string, k: keyof Whole, but = '') => mean(bases.filter((b) => b !== but || bases.length === 1).map((b) => at.get(`${s}/${b}`)![k]));
  const diff = (c: string, k: keyof Whole) => seeds.map((s) => at.get(`${s}/${c}`)![k] - base(s, k, c));
  const f = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(3));
  console.log(`${seeds.length} worlds (${seeds.join(', ')}), ${N} towns of about ${P}, ${Y} years, second half measured.\n`);
  console.log('Untouched: ' + metrics.map((k) => `${k} ${f(mean(seeds.map((s) => base(s, k))))}`).join(', '));
  const slips = bases.flatMap((b) => metrics.map((k) => ({ b, k, t: T(diff(b, k)) }))).sort((x, y) => Math.abs(y.t) - Math.abs(x.t));
  console.log(`\nPLACEBO: ${bases.length} near-identical baselines, each against the rest, ${slips.length} comparisons.`);
  console.log(`  passing the bar of ${BAR}: ${slips.filter((x) => Math.abs(x.t) >= BAR).length}; largest: ${slips.slice(0, 4).map((x) => `${x.k} t ${x.t.toFixed(1)}`).join(', ')}`);
  for (const c of conds.filter((x) => !BASE.includes(x))) {
    console.log(`\nWITHOUT ${c}`);
    let n = 0;
    for (const k of metrics) {
      const d = diff(c, k), t = T(d);
      if (Math.abs(t) < BAR) continue;
      n++;
      console.log(`  ${direct(c, k) ? 'built in ' : 'knock-on '} ${k.padEnd(9)} ${f(mean(seeds.map((s) => base(s, k))))} -> ${f(mean(seeds.map((s) => at.get(`${s}/${c}`)![k])))}  t ${t.toFixed(1)}`);
    }
    const gone = metrics.filter((k) => seeds.every((s) => at.get(`${s}/${c}`)![k] === 0) && seeds.some((s) => base(s, k) !== 0));
    if (gone.length) console.log(`  vanished in every world: ${gone.map((k) => `${k} (was ${f(mean(seeds.map((s) => base(s, k))))}${direct(c, k) ? ', built in' : ''})`).join(', ')}`);
    if (!n) console.log('  nothing that stands out from chance');
    console.log('  largest others: ' + metrics.map((k) => [k, T(diff(c, k))] as const).filter((x) => Math.abs(x[1]) < BAR).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4).map(([k, t]) => `${k} t ${t.toFixed(1)}`).join(', '));
  }
  console.log('\nMORE THAN THE SUM: does cutting several together differ from adding up the separate cuts?');
  for (const pair of ['talk+ties', 'life+law', 'feud+trade', 'all']) {
    if (!conds.includes(pair) || !OFF[pair].every((k) => conds.includes(k))) continue;
    const out = metrics.map((k) => {
      const parts = OFF[pair].map((c) => diff(c, k));
      const P = diff(pair, k);
      return { k, t: T(P.map((v, i) => v - parts.reduce((x, d) => x + d[i], 0))), sum: parts.reduce((x, d) => x + mean(d), 0), got: mean(P) };
    }).sort((x, y) => Math.abs(y.t) - Math.abs(x.t));
    console.log(`  ${pair}:`);
    for (const o of out.slice(0, pair === 'all' ? 6 : 3)) console.log(`    ${o.k.padEnd(9)} added up ${f(o.sum)}, together ${f(o.got)}  t ${o.t.toFixed(1)}${Math.abs(o.t) >= BAR ? '  COUNTS' : ''}`);
  }
}

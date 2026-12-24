// Why did goods get dearer once things had to be built? Follows the hands and the coins of every trade, town by town and year by year.
//   node scripts/trades.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/trades.mjs report <out*.json>
import { readFileSync, writeFileSync } from 'node:fs';
const YEAR = 48;
const VARIANTS = {
  old: 'nothing has to be built', new: 'the rules as they are', noneed: 'houses ordered when few stand empty', noland: 'new towns come ready built', nolanes: 'no new lanes',
  two: 'the last two workshops and farms are never given up, as before', bench: 'a day on a site or on tools is charged at what it would bring at the bench', sound: 'nobody rebuilds a sound house',
  idle: 'builders who are done early go back to the bench', lure: 'dear goods draw founders as dear bread does', all4: 'two, bench, idle and lure together',
  hold: 'workshops keep what they cannot sell instead of selling it off for next to nothing', oldhold: 'the same with nothing to be built',
};
const [mode, ...rest] = process.argv.slice(2), sum = (a) => a.reduce((x, y) => x + y, 0);
if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '10,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { WORKS, TRY, FLOW } = await from('works'), { TOOLS } = await from('tools'), { Realm } = await from('realm');
  if (variant.startsWith('old')) for (const o of [WORKS, TOOLS]) for (const k in o) if (o[k] === true) o[k] = false;
  if (variant === 'noneed') WORKS.need = WORKS.lanes = WORKS.land = false;
  if (variant === 'noland') WORKS.land = false;
  if (variant === 'nolanes') WORKS.lanes = false;
  if (variant in TRY) TRY[variant] = true;
  if (variant === 'oldhold') TRY.hold = true;
  if (variant === 'all4') TRY.two = TRY.bench = TRY.idle = TRY.lure = true;
  const R = new Realm({ seed, towns, population }), rows = [], T = new Map();
  const meet = (s, i, y) => {
    const t = { name: i, founded: y, now: {}, died: s.totals.deaths, open: { farm: 0, workshop: 0 }, shut: { farm: 0, workshop: 0 } }, note = s.note.bind(s);
    s.note = (c, e) => { const k = e?.b === undefined ? '' : s.world.buildings[e.b].type; if (c === 'new_business' && k in t.open) t.open[k]++; if (c === 'closed' && k in t.shut) t.shut[k]++; note(c, e); };
    T.set(s, t); return t;
  };
  for (let y = 1; y <= years; y++) {
    for (let d = 0; d < YEAR; d++) {
      for (let k = 0; k < 144; k++) R.step();
      for (let i = 0; i < R.towns.length; i++) {
        const s = R.towns[i], t = T.get(s) ?? meet(s, i, y - 1), n = t.now, W = s.world.byType, add = (k, v) => { n[k] = (n[k] ?? 0) + v / YEAR; };
        if (R.ruined[i]) continue;
        add('days', 1);
        for (const p of s.living) if (p.alive && !p.away) { const a = s.age(p); add('pop', 1); if (p.starving) add('hungry', 1); if (a >= 16) { add('grown', 1); add('comfort', p.comfort); add('wear', p.wear); add('money', p.money); } if (a >= 16 && a < 65) { add('able', 1); if (p.jobId < 0) add('idle', 1); } }
        for (const type of ['farm', 'workshop']) { add(type + 's', W[type].length); for (const b of W[type]) { add(type + ' hands', b.employees.length); add(type + ' slots', b.slots); add(type + ' cash', b.cash); add(type + ' pay', b.wage * b.employees.length); } }
        for (const b of s.world.buildings) if (b.work?.is === 'new' && (b.type === 'farm' || b.type === 'workshop')) add(b.type + ' rising', b.employees.length);
        for (const b of s.businesses) if (b.type !== 'farm' && b.type !== 'workshop') add('other hands', b.employees.length);
        add('goods', W.market[0]?.priceGoods ?? 14); add('food', W.market[0]?.priceFood ?? 1.5); add('craft', s.craft); add('treasury', s.treasury);
      }
    }
    for (let i = 0; i < R.towns.length; i++) {
      const s = R.towns[i], t = T.get(s); if (!t || R.ruined[i]) continue;
      rows.push({ town: i, founded: t.founded, year: y, ...t.now, died: s.totals.deaths - t.died, ...Object.fromEntries(['farm', 'workshop'].flatMap((k) => [['open ' + k, t.open[k]], ['shut ' + k, t.shut[k]]])), ...(FLOW.get(s) ?? {}) });
      t.now = {}; t.died = s.totals.deaths; t.open = { farm: 0, workshop: 0 }; t.shut = { farm: 0, workshop: 0 }; FLOW.delete(s);
    }
  }
  writeFileSync(out, JSON.stringify({ seed, variant, years, founded: R.totals.founded, ruined: R.totals.ruined, caravans: R.totals.caravans, rows }));
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), old = W.filter((w) => w.variant === 'old'), names = Object.keys(VARIANTS).filter((v) => W.some((w) => w.variant === v));
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  const tot = (A, k) => sum(A.flatMap((w) => w.rows.map((r) => (typeof k === 'string' ? r[k] ?? 0 : k(r) || 0)))), per = (k, m = 'pop', x = 1) => (A) => (x * tot(A, k)) / tot(A, m);
  const M = [
    ['deaths per 1,000 people', per('died', 'pop', 1000)], ['hungry, %', per('hungry', 'pop', 100)], ['price of goods', per('goods', 'days')], ['price of food', per('food', 'days')], ['comfort', per('comfort', 'grown')], ['worn-down bodies', per('wear', 'grown')], ['coins per grown person', per('money', 'grown')],
    ['out of work, %', per('idle', 'able', 100)], ['craft hands per 100 able', per('workshop hands', 'able', 100)], ['  of them on a workshop site', per('workshop rising', 'able', 100)], ['farm hands per 100 able', per('farm hands', 'able', 100)], ['other hands per 100 able', per('other hands', 'able', 100)],
    ['workshops per 1,000 people', per('workshops', 'pop', 1000)], ['places in a workshop', per('workshop slots', 'workshops')], ['hands in a workshop', per('workshop hands', 'workshops')], ['cash in a workshop', per('workshop cash', 'workshops')], ['wage in a workshop', per('workshop pay', 'workshop hands')], ['wage on a farm', per('farm pay', 'farm hands')],
    ['workshops opened per 1,000 py', per('open workshop', 'pop', 1000)], ['workshops shut per 1,000 py', per('shut workshop', 'pop', 1000)], ['  broke', per('broke workshop', 'pop', 1000)], ['  nobody left', per('left workshop', 'pop', 1000)], ['farms opened per 1,000 py', per('open farm', 'pop', 1000)], ['farms shut per 1,000 py', per('shut farm', 'pop', 1000)],
    ['share of town-days in new towns, %', (A) => (100 * tot(A, (r) => (r.founded > 0 ? r.days : 0))) / tot(A, 'days')], ['craft of the place', per('craft', 'days')], ['treasury per person', per('treasury', 'pop')],
    ['DAYS A YEAR PER 100 PEOPLE at the bench', per('benchDays', 'pop', 100)], ['  on tools and carts', per('orderDays', 'pop', 100)], ['  on other people\'s buildings', per('siteDays', 'pop', 100)], ['  on their own walls (all trades)', per('ownDays', 'pop', 100)], ['  waiting at a site', per('waiting', 'pop', 100)],
    ['GOODS A YEAR PER 100 PEOPLE made', per('made', 'pop', 100)], ['  bought by people', per('bought', 'pop', 100)], ['  into buildings', per('siteGoods', 'pop', 100)], ['  into tools and carts', per('toolGoods', 'pop', 100)], ['  sold off to strangers', per('dumped', 'pop', 100)],
    ['MEALS A YEAR PER PERSON grown', per('crop', 'pop')], ['  days in the field', per('fieldDays', 'pop')], ['  meals from a day in the field', per('crop', 'fieldDays')], ['  farm days spent on making tools', per('makeshift', 'pop')], ['caravans per 1,000 people', (A) => (1000 * sum(A.map((w) => w.caravans))) / tot(A, 'pop')], ['towns founded in a world', (A) => sum(A.map((w) => w.founded)) / A.length], ['towns given up', (A) => sum(A.map((w) => w.ruined)) / A.length],
    ['COINS A YEAR PER WORKSHOP HAND from the market', per('market', 'workshop hands')], ['  from strangers', per('export', 'workshop hands')], ['  goods for buildings', per('toSites', 'workshop hands')], ['  builders\' days', per('crew', 'workshop hands')], ['  tools and carts', per('toolsSold', 'workshop hands')], ['  paid in wages', per('wages', 'workshop hands')], ['  paid for stuff for tools', per('stuff', 'workshop hands')], ['  on own walls', per('ownWalls', 'workshop hands')], ['  drawn by owners', per('drawn', 'workshop hands')],
    ['EARNED IN A DAY at the bench', (A) => (tot(A, 'market') + tot(A, 'export') + tot(A, 'toSites')) / tot(A, 'benchDays')], ['  on a site', per('crew', (r) => (r.siteDays ?? 0) + (r.waiting ?? 0))], ['  on tools', per('toolsSold', 'orderDays')],
    ...['hunger', 'mood', 'lonely', 'comfort', 'roof', 'debt', 'drink', 'all'].map((k) => [`${k === 'hunger' ? 'STRAIN from ' : '  from '}${k}`, per('S ' + k, 'S n')]),
  ];
  console.log(`${W.length} runs of ${W[0].years} years\n`); for (const v of names) console.log(`  ${v.padEnd(8)} ${VARIANTS[v]} (${W.filter((w) => w.variant === v).length})`);
  const f = (x) => (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(3));
  console.log(`\n${''.padEnd(48)}${names.map((v) => v.padStart(9)).join('')}`);
  for (const [name, m] of M) console.log(name.padEnd(48) + names.map((v) => f(m(W.filter((w) => w.variant === v))).padStart(9)).join(''));
  const pairs = (v) => old.map((o) => [o, W.find((w) => w.variant === v && w.seed === o.seed)]).filter((p) => p[1]), both = (a, v) => W.filter((w) => w.variant === a).map((o) => [o, W.find((w) => w.variant === v && w.seed === o.seed)]).filter((p) => p[1]);
  const change = (P, m) => { const r = []; for (let k = 0; k < 1000; k++) { const d = P.map(() => P[Math.floor(draw() * P.length)]); r.push(m(d.map((x) => x[1])) / m(d.map((x) => x[0])) - 1); } r.sort((a, b) => a - b); const c = (x) => (100 * x).toFixed(0) + '%'; return `${c(m(P.map((x) => x[1])) / m(P.map((x) => x[0])) - 1)} (${c(r[25])} to ${c(r[975])})`; };
  for (const [a, title] of [['old', 'AGAINST THE OLD RULES'], ['new', 'AGAINST THE NEW RULES'], ['oldhold', 'AGAINST THE OLD RULES WITH GOODS KEPT']]) { console.log(`\n${title}, change with its 95% range`); for (const v of names) if (v !== a && (a !== 'oldhold' || v === 'hold') && both(a, v).length) console.log(`  ${v.padEnd(8)} ${[0, 1, 2, 3, 4, 5, 8, 10].map((i) => `${M[i][0].trim()} ${change(both(a, v), M[i][1])}`).join('; ')}`); }
}

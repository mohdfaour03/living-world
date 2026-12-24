// Iron has to be dug or bought, and worked by a smith: how much is used, who gets it from where, and what does that do to a town?
//   node scripts/iron.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/iron.mjs report <out*.json>
// Variants are the rule's own switches. Numbers in brackets are the expectations in docs/iron.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48, SMITH = ['tools', 'nails', 'bloom', 'forge'];
const VARIANTS = { new: [], old: ['smiths', 'kinds', 'ore', 'nails', 'trade'], noore: ['ore'], notrade: ['trade'], nonails: ['nails'], nokinds: ['kinds'] };
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant = 'new'] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const { IRON, ironPrice, smithies, smelting, vein } = await import('../src/sim/iron.ts'), { Realm } = await import('../src/sim/realm.ts');
  for (const k of VARIANTS[variant]) IRON[k] = false;
  const on = IRON.smiths, R = new Realm({ seed, towns, population }), rows = [], was = new Map(), carried = new Set(), now = new Map();
  const s = { heads: 0, hungry: 0, hands: 0, cover: 0, bars: 0, blooms: 0, carried: 0, trips: 0, wood: 0, days: 0, start: 0 };
  const fresh = () => ({ heads: 0, days: 0, bars: 0, blooms: 0, away: 0, sets: 0, carved: 0, price: 0, smith: 0, hands: 0, cover: 0 });
  const lying = () => R.towns.reduce((a, T) => a + T.world.buildings.reduce((x, b) => x + (b.iron ?? 0), 0), 0);
  // at midnight, before the morning's handing over
  const count = () => { for (const T of R.towns) { if (!now.has(T)) now.set(T, fresh()); for (const b of T.world.buildings) for (const o of b.making ?? []) {
      const t = now.get(T), done = (was.get(o) ?? o.left) - o.left; // the hours that went into it yesterday
      if (SMITH.includes(o.is) && b.craft === 'smith') t.days += done;
      was.set(o, o.left);
      if (o.left > 0 || b.closed) continue;
      if (o.is === 'bars') t.bars += o.kg; else if (o.is === 'bloom') t.blooms += o.kg;
      if (o.is === 'tools') { const to = now.get(o.w === undefined ? T : R.towns[o.w]); to.sets++; if (o.wood) to.carved++; if (o.w !== undefined) to.away++; }
    } } };
  for (let d = 0; d < years * YEAR; d++) {
    if (d === 1) s.start = lying();
    for (let i = 0; i < 144; i++) { if (R.tick % 144 === 0) count(); R.step(); for (const p of R.parties) if (p.iron && !carried.has(p)) { carried.add(p); s.carried += p.iron; s.trips++; } }
    for (const T of R.towns) if (!now.has(T)) now.set(T, fresh());
    for (const [T, t] of now) {
      if (!T.living.length) continue;
      t.heads += T.living.length; s.heads += T.living.length;
      for (const p of T.living) if (p.starving) s.hungry++;
      for (const b of [...T.world.byType.farm, ...T.world.byType.workshop]) { t.hands += b.employees.length; t.cover += Math.min(b.tools ?? 0, b.employees.length); }
      if (on) { t.price += ironPrice(T); if (smithies(T).length) t.smith++; }
    }
    if (d % YEAR === YEAR - 1) for (const [T, t] of now) {
      if (t.heads) { const v = on && R.region.ore ? vein(R.region, R.site[T.idx]) : null; rows.push({ y: (d + 1) / YEAR, t: T.idx, pop: t.heads / YEAR, ore: v ? v.d : null, knows: on && smithies(T).some((b) => (smelting(T, b)?.days ?? 9) < 0.2), ...t }); }
      now.set(T, fresh());
    }
  }
  const sum = (f) => R.towns.reduce((a, T) => a + f(T), 0);
  writeFileSync(out, JSON.stringify({ seed, variant, years, s, rows, left: lying(), felled: sum((T) => T.world.taken[0] + T.world.taken[1]), caravans: R.totals.caravans, deaths: sum((T) => T.totals.deaths) }));
} else if (mode === 'report') {
  const runs = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), add = (L, f) => L.reduce((a, x) => a + f(x), 0);
  const line = (name, xs) => {
    const x = xs.filter(Number.isFinite), n = x.length, m = add(x, (v) => v) / n, e = 1.96 * Math.sqrt(add(x, (b) => (b - m) ** 2) / Math.max(1, n - 1) / n);
    console.log(`  ${name.padEnd(82)} ${m.toFixed(3)}${n > 1 ? ` (${(m - e).toFixed(3)} to ${(m + e).toFixed(3)})` : ''}`);
  };
  const share = (L, f) => (L.length ? L.filter(f).length / L.length : NaN), got = (r) => add(r.rows, (q) => q.bars + q.blooms);
  for (const v of Object.keys(VARIANTS)) {
    const G = runs.filter((r) => r.variant === v);
    if (!G.length) continue;
    console.log(`${v}: ${G.length} worlds of ${G[0].years} years, 95% range over worlds`);
    line('[1] kilos of new iron used, a head and year', G.map((r) => ((got(r) + r.s.start - r.left) * YEAR) / r.s.heads));
    line('[2] people for each smith with a full year of work', G.map((r) => r.s.heads / YEAR / (add(r.rows, (q) => q.days) / 40)));
    line('    of the smiths\' iron, the share smelted on the island', G.map((r) => add(r.rows, (q) => q.blooms) / got(r)));
    for (const [n, lo, hi] of [['up to 5 km', 0, 5], ['5 to 10 km', 5, 10], ['10 to 16 km', 10, 16]]) line(`[3] share of town-years with smelting, ore ${n} away`, G.map((r) => share(r.rows.filter((q) => q.ore !== null && q.ore > lo && q.ore <= hi), (q) => q.blooms > 0)));
    line('    of the towns that smelted in the first three years, how many do in the last three', G.map((r) => { const at = (a, b) => new Set(r.rows.filter((q) => q.y > a && q.y <= b && q.blooms > 0).map((q) => q.t)), A = at(0, 3), B = at(r.years - 3, r.years); return A.size ? [...A].filter((t) => B.has(t)).length / A.size : NaN; }));
    line('[4] price of a kilo where nobody smelts, against where somebody does', G.map((r) => { const p = (f) => { const L = r.rows.filter(f); return add(L, (q) => q.price) / add(L, () => YEAR); }; return p((q) => !q.blooms) / p((q) => q.blooms > 0); }));
    line('[5] kilos carried by merchants, for each kilo made or bought', G.map((r) => r.s.carried / got(r)));
    line('    share of journeys with iron among the load', G.map((r) => r.s.trips / r.caravans / 2));
    for (const [n, lo, hi] of [['under 30', 0, 30], ['30 to 60', 30, 60], ['over 60', 60, 1e9]]) { const L = (r) => r.rows.filter((q) => q.pop > lo && q.pop <= hi); line(`[6] share of days with a smith in towns of ${n}`, G.map((r) => add(L(r), (q) => q.smith) / (YEAR * L(r).length))); line('    tools for their hands', G.map((r) => add(L(r), (q) => q.cover) / add(L(r), (q) => q.hands))); }
    line('    sets carved without iron, of all sets', G.map((r) => add(r.rows, (q) => q.carved) / add(r.rows, (q) => q.sets)));
    line('    cubic metres of wood felled, a head and year', G.map((r) => (r.felled * YEAR) / r.s.heads));
    line('[7] deaths a thousand and year', G.map((r) => (1000 * YEAR * r.deaths) / r.s.heads));
    line('    share of days gone hungry', G.map((r) => r.s.hungry / r.s.heads));
    line('[8] journeys of merchants, a town and year', G.map((r) => r.caravans / r.rows.length));
  }
} else console.log('see the top of this file');

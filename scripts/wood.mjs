// Wood has to be felled, carried and burnt: what does that do to a town, and to the woods round it?
//   node scripts/wood.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/wood.mjs report <out*.json>
// Variants are the rule's own switches. Numbers in brackets are the expectations in docs/wood.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48;
const VARIANTS = {
  new: {}, old: { fire: false, sell: false, timber: false }, nosell: { sell: false }, notimber: { timber: false },
  needdouble: { need: 2 }, growhalf: { grow: 0.5 }, growdouble: { grow: 2 }, // Swedish fires, and the range of what a hectare gives
};
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant = 'new'] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const { WOODS } = await import('../src/sim/woods.ts'), { Realm } = await import('../src/sim/realm.ts'), { TILE } = await import('../src/sim/world.ts');
  Object.assign(WOODS, VARIANTS[variant]);
  const R = new Realm({ seed, towns, population }), S = R.towns.length, rows = [];
  const s = { heads: 0, homes: 0, winter: 0, cold: 0, poor: 0, poorCold: 0, rich: 0, richCold: 0, hours: 0, paidHours: 0, hungry: 0 };
  for (let d = 0; d < years * YEAR; d++) {
    for (let i = 0; i < 144; i++) {
      R.step();
      if (i % 6 === 0) for (const T of R.towns) for (const p of T.living) if (p.act.kind === 'wood') { s.hours++; if (p.act.due) s.paidHours++; }
    }
    for (const T of R.towns) {
      s.heads += T.living.length;
      for (const p of T.living) if (p.starving) s.hungry++;
      const H = T.world.buildings.filter((h) => h.type === 'house' && h.residents.length).map((h) => ({ cold: h.cold, money: h.residents.reduce((a, id) => a + T.people[id].money, 0) }));
      s.homes += H.length;
      if (T.season !== 3) continue;
      H.sort((a, b) => a.money - b.money);
      H.forEach((h, k) => {
        const poor = k < H.length / 5;
        s.winter++; s[poor ? 'poor' : 'rich']++;
        if (h.cold) { s.cold++; s[poor ? 'poorCold' : 'richCold']++; }
      });
    }
    if (d % YEAR === YEAR - 1) for (const T of R.towns) {
      const W = T.world;
      let bare = 0;
      for (const t of W.tiles) if (t === TILE.STUMPS || t === TILE.SAPLINGS) bare++;
      if (T.living.length) rows.push({ y: (d + 1) / YEAR, t: T.idx, old: T.idx < S, pop: T.living.length, far: W.far, bare });
    }
  }
  const sum = (f) => R.towns.reduce((a, T) => a + f(T), 0);
  writeFileSync(out, JSON.stringify({ seed, variant, years, s, rows, fire: sum((T) => T.world.taken[0]), built: sum((T) => T.world.taken[1]), deaths: sum((T) => T.totals.deaths) }));
} else if (mode === 'report') {
  const runs = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const line = (name, xs) => {
    const x = xs.filter(Number.isFinite), n = x.length, m = x.reduce((a, b) => a + b, 0) / n;
    const e = 1.96 * Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, n - 1) / n);
    console.log(`  ${name.padEnd(78)} ${m.toFixed(3)}${n > 1 ? ` (${(m - e).toFixed(3)} to ${(m + e).toFixed(3)})` : ''}`);
  };
  const avg = (x) => x.reduce((a, b) => a + b, 0) / x.length;
  for (const v of Object.keys(VARIANTS)) {
    const G = runs.filter((r) => r.variant === v);
    if (!G.length) continue;
    console.log(`${v}: ${G.length} worlds of ${G[0].years} years, 95% range over worlds`);
    line('[1] cubic metres felled for the fire, a head and year', G.map((r) => (r.fire * YEAR) / r.s.heads));
    line('[2] hours of the day spent on it, a home and year', G.map((r) => (r.s.hours * YEAR) / r.s.homes));
    line('    of these for pay', G.map((r) => r.s.paidHours / r.s.hours));
    line('[3] hectares of stumps and young growth a head, end of the run, old towns', G.map((r) => avg(r.rows.filter((q) => q.old && q.y === r.years).map((q) => q.bare / q.pop))));
    line('    hours to the trees at the end, against the first year', G.map((r) => avg(r.rows.filter((q) => q.old && q.y > r.years - 5).map((q) => q.far)) / avg(r.rows.filter((q) => q.old && q.y === 1).map((q) => q.far))));
    line('[4] hours to the trees, towns over 180 against towns under 100', G.map((r) => avg(r.rows.filter((q) => q.pop > 180).map((q) => q.far)) / avg(r.rows.filter((q) => q.pop < 100).map((q) => q.far))));
    line('[5] share of winter days a home has not enough to burn', G.map((r) => r.s.cold / r.s.winter));
    line('    poorest fifth of homes against the rest', G.map((r) => r.s.poorCold / r.s.poor / (r.s.richCold / r.s.rich)));
    line('[6] share of the trees that goes into buildings, tools and carts', G.map((r) => r.built / (r.built + r.fire)));
    line('[7] deaths a thousand and year', G.map((r) => (1000 * YEAR * r.deaths) / r.s.heads));
    line('[8] share of days gone hungry', G.map((r) => r.s.hungry / r.s.heads));
  }
} else console.log('see the top of this file');

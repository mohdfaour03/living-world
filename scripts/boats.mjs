// Who has boats, what goes by water, and does a boat pay for itself?
//   node scripts/boats.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/boats.mjs report <out*.json>
// Nothing in the project is changed: variants are the rules' own switches. Numbers in brackets are the expectations in docs/boats.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48;
const VARIANTS = { base: {}, none: { boats: false }, calm: { storms: false }, half: { work: 0.5 }, double: { work: 2 } };
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { BOATS, harbour, waterway } = await from('boats'), { boatPrice } = await from('tools'), { Realm } = await from('realm');
  Object.assign(BOATS, VARIANTS[variant]);
  const R = new Realm({ seed, towns, population }), T = [], pairs = new Map(), sail = { crossings: 0, days: 0, boatDays: 0, fees: 0, cost: 0, built: 0, settlers: 0, bySea: 0 };
  const start = Date.now(), site = (i) => R.site[i];
  // trips by land and by water between towns that water joins, and what the owner of the boat was paid
  const send = R.send.bind(R), trade = R.trade.bind(R);
  let last = null;
  R.send = (p, days) => {
    if (p.kind === 'settlers') { sail.settlers++; if (p.sea) sail.bySea++; }
    if (p.kind === 'caravan' && !p.back && R.towns[p.to] && waterway(R.region, site(p.from), site(p.to))) {
      const k = pairs.get(p.from * 100 + p.to) ?? { land: 0, sea: 0, landWorth: 0, seaWorth: 0 }, worth = p.food * R.stats[p.from].price + p.goods * R.stats[p.from].goods;
      k[p.sea ? 'sea' : 'land']++; k[p.sea ? 'seaWorth' : 'landWorth'] += worth;
      pairs.set(p.from * 100 + p.to, k);
    }
    if (p.sea) { sail.crossings++; sail.days += days; }
    return (last = send(p, days));
  };
  R.trade = (i) => {
    const s = R.towns[i], till = () => s.world.buildings.reduce((x, b) => x + b.cash, 0), was = till();
    last = null; trade(i);
    if (last?.sea) sail.fees += till() - was - (last.food * R.stats[i].price + last.goods * R.stats[i].goods) * 0.65;
  };
  const day = () => {
    R.towns.forEach((s, i) => {
      const t = (T[i] ??= { port: harbour(R.region, site(i)) >= 0, people: 0, hungry: 0, dead: 0, boats: [], gap: 0 });
      if (!t.heard) { t.heard = 1; const note = s.note.bind(s); s.note = (c, e) => { if (c === 'boat') sail.built++; note(c, e); }; }
      if (R.ruined[i]) return;
      for (const p of s.living) if (p.alive && !p.away) { t.people++; if (p.starving) t.hungry++; }
      t.dead = s.totals.deaths;
      const n = s.world.buildings.reduce((x, b) => x + Math.ceil(b.boats ?? 0), 0) + R.parties.filter((p) => p.boat && (p.back ? p.to : p.from) === i).length;
      sail.boatDays += n; sail.cost += (n * boatPrice(s) * 0.14) / YEAR; // a tenth rots, and 4% is what an owner reckons to lose
      if (R.day % YEAR === 0) t.boats.push(n);
    });
    // how far apart bread is, in towns that water joins
    const live = R.live(); let gap = 0, n = 0;
    for (const a of live) for (const b of live) if (a < b && waterway(R.region, site(a), site(b))) { n++; gap += Math.abs(Math.log(R.stats[a].price / R.stats[b].price)); }
    if (n) { sail.gap = (sail.gap ?? 0) + gap / n; sail.gapDays = (sail.gapDays ?? 0) + 1; }
  };
  for (let d = 0; d < years * YEAR; d++) { for (let k = 0; k < 144; k++) R.step(); day(); }
  const joined = T.map((_, i) => T.some((_u, j) => i !== j && waterway(R.region, site(i), site(j))));
  writeFileSync(out, JSON.stringify({ seed, variant, years, seconds: (Date.now() - start) / 1000, caravans: R.totals.caravans, wrecked: R.totals.wrecked, sail, joined, pairs: [...pairs], towns: T }));
} else {
  const ALL = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), sum = (a) => a.reduce((x, y) => x + y, 0), pc = (x) => (100 * x).toFixed(1) + '%', n1 = (x) => x.toFixed(1), n2 = (x) => x.toFixed(2);
  // worlds are the independent things, so every range comes from drawing whole worlds again
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  const range = (A, f, show = pc) => { const r = []; for (let k = 0; k < 1000; k++) { const v = f(A.map(() => A[Math.floor(draw() * A.length)])); if (Number.isFinite(v)) r.push(v); } r.sort((a, b) => a - b); const v = f(A); return Number.isFinite(v) ? `${show(v)}${A.length > 1 && r.length ? ` (${show(r[Math.floor(r.length * 0.025)])} to ${show(r[Math.floor(r.length * 0.975)])})` : ''}` : 'none'; };
  const S = (k) => (A) => sum(A.map((w) => w.sail[k] ?? 0)), per = (a, b) => (A) => a(A) / b(A), P = (k) => (A) => sum(A.flatMap((w) => w.pairs.map((p) => p[1][k])));
  const towns = (A, f) => A.flatMap((w) => w.towns.filter((t, i) => f(t, w.joined[i]))), years = (A) => S('boatDays')(A) / YEAR;
  for (const v of Object.keys(VARIANTS)) {
    const A = ALL.filter((w) => w.variant === v);
    if (!A.length) continue;
    console.log(`\n${v}: ${A.length} worlds`);
    console.log(`  (1) towns with a landing place ${range(A, (B) => towns(B, (t) => t.port).length / towns(B, () => true).length)}`);
    console.log(`  (2) towns joined by water that have a boat, after the fifth year ${range(A, (B) => { const y = towns(B, (_t, j) => j).flatMap((t) => t.boats.slice(5)); return y.filter((n) => n > 0).length / y.length; })}, boats in each ${range(A, (B) => { const y = towns(B, (_t, j) => j).flatMap((t) => t.boats.slice(5)); return sum(y) / y.length; }, n2)}`);
    console.log(`  (3) voyages for each boat and year ${range(A, (B) => S('crossings')(B) / 2 / years(B), n1)}`);
    console.log(`  (4) of the trade between towns joined by water, by worth, goes over water ${range(A, (B) => P('seaWorth')(B) / (P('seaWorth')(B) + P('landWorth')(B)))}, of the trips ${range(A, (B) => P('sea')(B) / (P('sea')(B) + P('land')(B)))}`);
    console.log(`  (5) what owners earn against what a boat costs them ${range(A, per(S('fees'), S('cost')), n2)}`);
    console.log(`  (6) lost at sea, of all boats in a year ${range(A, (B) => sum(B.map((w) => w.wrecked)) / years(B))}; days at sea for each boat and year ${range(A, (B) => S('days')(B) / years(B), n1)}`);
    console.log(`  (7) how far apart bread is in towns joined by water ${range(A, per(S('gap'), S('gapDays')))}`);
    console.log(`  (8) hungry ${range(A, (B) => sum(towns(B, () => true).map((t) => t.hungry)) / sum(towns(B, () => true).map((t) => t.people)), (x) => (100 * x).toFixed(2) + '%')}, deaths per 1,000 a year ${range(A, (B) => (1000 * YEAR * sum(towns(B, () => true).map((t) => t.dead))) / sum(towns(B, () => true).map((t) => t.people)), n1)}`);
    console.log(`  boats built ${range(A, (B) => S('built')(B) / B.length, n1)} a world, parties of settlers by water ${S('bySea')(A)} of ${S('settlers')(A)}, ${n1(sum(A.map((w) => w.seconds)) / A.length)} seconds a world`);
  }
}

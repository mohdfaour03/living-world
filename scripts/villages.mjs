// Do villages grow and shrink, and can you see it? Counts people, houses and empty houses in every town, every year.
//   node scripts/villages.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/villages.mjs report <out*.json>
// Nothing in the project is changed: variants are the rules' own switches. At the end of a run it tries how many more houses
// and farms the map would hold. Numbers in brackets are the expectations in docs/houses.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48;
const VARIANTS = { base: 'the rules as they are', old: 'nothing has to be built (works.ts, tools.ts and home.ts switched off)' };
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { WORKS } = await from('works'), { TOOLS } = await from('tools'), { HOME } = await from('home'), { CARE } = await from('care'), { Realm } = await from('realm');
  if (variant === 'old') for (const W of [WORKS, TOOLS, HOME]) for (const k in W) if (typeof W[k] === 'boolean') W[k] = false;
  if (variant === 'old') CARE.table = false;
  const R = new Realm({ seed, towns, population });
  const T = new Map(), parties = { ready: 0, unfed: 0, sent: 0 };
  // settlers who were ready to go, and those kept at home because there was not food enough to give them
  const outfit = R.outfit.bind(R), plant = R.plant.bind(R), settlers = new Map();
  R.outfit = (...a) => { const x = outfit(...a); if (!a[5]) { parties.ready++; if (!x) parties.unfed++; } return x; };
  R.plant = (p) => { const n = R.towns.length, k = p.group.length; plant(p); parties.sent++; settlers.set(R.towns[n], k); };
  const fresh = () => ({ short: 0, tried: 0, refused: 0, gained: 0, lost: 0 });
  const start = (s, i, year) => {
    const t = { name: i, founded: year, settlers: settlers.get(s) ?? 0, ruined: -1, pop: [], houses: [], empty: [], ruins: [], farms: [], shops: [], shut: [], born: [], died: [], came: [], left: [], short: [], tried: [], refused: [], gained: [], lost: [], stay: [], last: null, day: fresh(), seen: [], stood: new Set(s.world.byType.house) };
    // count the houses the town wants and cannot place. The answer passes through untouched
    const add = s.world.addHouse;
    s.world.addHouse = () => { const b = add(); t.day.tried++; if (!b) t.day.refused++; return b; };
    T.set(s, t);
    return t;
  };
  const look = (year) => {
    for (let i = 0; i < R.towns.length; i++) {
      const s = R.towns[i], t = T.get(s) ?? start(s, i, year);
      if (R.ruined[i] && t.ruined < 0) t.ruined = year;
      if (t.ruined >= 0) continue;
      const alive = s.living.filter((p) => p.alive && !p.away), H = s.world.byType.house, B = s.world.buildings, now = { born: s.totals.births, died: s.totals.deaths, came: s.totals.arrivals, left: s.totals.departures };
      t.pop.push(alive.length); t.houses.push(H.length); t.empty.push(H.filter((h) => !h.residents.length).length); t.ruins.push(B.filter((b) => b.type === 'house' && b.ruin && !b.work && !b.gone).length);
      t.farms.push(s.world.byType.farm.filter((b) => !b.closed).length); t.shops.push(s.world.byType.workshop.filter((b) => !b.closed).length);
      t.shut.push(B.filter((b) => b.closed && !b.gone).length); // one that shuts is taken off the lists by kind, so they cannot be asked
      for (const k in now) t[k].push(t.last ? now[k] - t.last[k] : 0);
      t.last = now;
      for (const k in t.day) t[k].push(t.day[k]);
      t.day = fresh();
      // of the grown people here ten years ago, how many still are, how many died and how many left
      t.seen.push(alive.filter((p) => s.age(p) >= 16));
      const old = t.seen.at(-11);
      if (old) { t.stay.push([old.length, old.filter((p) => p.alive).length, old.filter((p) => !p.alive && p.gone === 'left').length]); t.seen[t.seen.length - 11] = null; }
    }
  };
  look(0);
  for (let y = 1; y <= years; y++) {
    for (let d = 0; d < YEAR; d++) {
      for (let k = 0; k < 144; k++) R.step();
      for (let i = 0; i < R.towns.length; i++) {
        const s = R.towns[i], t = T.get(s) ?? start(s, i, y), H = s.world.byType.house;
        if (R.ruined[i]) continue;
        if (H.filter((h) => !h.residents.length).length < 3) t.day.short++;
        // houses fit to live in that were not there yesterday, and those that are no more
        const now = new Set(H);
        for (const h of H) if (!t.stood.has(h)) t.day.gained++;
        for (const h of t.stood) if (!now.has(h)) t.day.lost++;
        t.stood = now;
      }
    }
    look(y);
  }
  const end = R.towns.map((s) => {
    const t = T.get(s), W = s.world, was = W.tiles.slice(), room = (f) => { let n = 0; while (n < 400 && f()) n++; W.tiles.set(was); return n; };
    const { last, day, seen, stood, ...keep } = t;
    return { ...keep, roomHouses: room(() => W.addHouse()), roomFarms: room(() => W.addBusiness('farm', 'x')) };
  });
  writeFileSync(out, JSON.stringify({ seed, variant, years, moved: R.totals.moved, parties, towns: end }));
} else {
  const ALL = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / a.length, pc = (x) => (100 * x).toFixed(1) + '%', pc2 = (x) => (100 * x).toFixed(2) + '%', n1 = (x) => x.toFixed(1), n0 = (x) => x.toFixed(0), at = (a, q) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
  // worlds, not towns or years, are the independent things, so every range comes from drawing whole worlds again
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  const spread = (n, f, show) => { const r = []; for (let k = 0; k < 1000; k++) { const v = f(Array.from({ length: n }, () => Math.floor(draw() * n))); if (Number.isFinite(v)) r.push(v); } r.sort((a, b) => a - b); return n > 1 && r.length ? `(${show(at(r, 0.025))} to ${show(at(r, 0.975))})` : ''; };
  const range = (A, f, show = pc) => { const v = f(A); return Number.isFinite(v) ? `${show(v)} ${spread(A.length, (d) => f(d.map((i) => A[i])), show)}`.trim() : 'none'; };

  const towns = (A) => A.flatMap((w) => w.towns), later = (A, k) => towns(A).flatMap((t) => (t[k] ?? []).slice(1)), per = (a, b) => (A) => (later(A, a).length ? sum(later(A, a)) / sum(later(A, b)) : NaN); // older files do not have every count
  const windows = (A, k) => towns(A).flatMap((t) => { const r = []; for (let y = 0; y + k < t.pop.length; y += k) if (t.pop[y] >= 20) r.push([t.pop[y], t.pop[y + k] / t.pop[y] - 1]); return r; });
  // the usual change: the root of the mean square of the logarithm, which is how the figures for real villages were worked out
  const usual = (k) => (A) => { const v = windows(A, k).filter((x) => x[0] >= 100 && x[1] > -1).map((x) => Math.log(1 + x[1])); return v.length ? Math.sqrt(mean(v.map((x) => x * x))) : NaN; };
  const falling = (k) => (A) => { const v = windows(A, k).filter((x) => x[0] >= 100 && x[1] !== 0); return v.filter((x) => x[1] < 0).length / v.length; };
  // towns that have fallen at least a fifth below their fullest year: what became of the houses
  const fall = (A) => towns(A).flatMap((t) => { let top = 0; const r = [], lived = (y) => t.houses[y] - t.empty[y]; t.pop.forEach((p, y) => { if (p >= t.pop[top]) top = y; else if (p <= t.pop[top] * 0.8 && t.pop[top] >= 40) r.push([p / t.pop[top], t.houses[y] / t.houses[top], t.empty[y] / Math.max(1, t.houses[y]), lived(y) / lived(top)]); }); return r; });
  const fell = (i) => (A) => mean(fall(A).map((x) => x[i]));
  const stay = (i) => (A) => { const S = towns(A).flatMap((t) => t.stay), N = sum(S.map((x) => x[0])); return (i === 3 ? N - sum(S.map((x) => x[1] + x[2])) : sum(S.map((x) => x[i]))) / N; };
  const grew = (A) => Math.log(sum(towns(A).map((t) => (t.ruined < 0 ? t.pop.at(-1) : 0))) / sum(towns(A).map((t) => (t.founded === 0 ? t.pop[0] : 0)))) / A[0].years;
  const given = (A) => towns(A).filter((t) => t.ruined >= 0).length / sum(towns(A).map((t) => t.pop.length));
  const refused = (A) => later(A, 'refused').filter((n) => n > 0).length / later(A, 'refused').length;
  const newer = (A) => towns(A).filter((t) => t.founded > 0), founded = (A) => newer(A).length / A.length;
  // only towns founded long enough before the end to know
  const known = (A, k) => A.flatMap((w) => w.towns.filter((t) => t.founded > 0 && t.founded + k <= w.years)), alive = (t, k) => t.ruined < 0 || t.ruined - t.founded > k;
  const lasts = (k) => (A) => known(A, k).filter((t) => alive(t, k)).length / known(A, k).length;

  for (const v of Object.keys(VARIANTS)) {
    const W = ALL.filter((w) => w.variant === v), all = towns(W); if (!W.length) continue;
    console.log(`\n${v.toUpperCase()}: ${VARIANTS[v]}. ${W.length} worlds, ${all.length} towns, ${n0(sum(all.map((t) => sum(t.pop))))} person-years\n`);
    console.log('THE ISLAND');
    for (const y of [0, 10, 20, 30, 40].filter((y) => y <= W[0].years)) {
      const live = all.filter((t) => t.pop[y - t.founded] !== undefined), size = live.map((t) => t.pop[y - t.founded]), of = (k) => sum(live.map((t) => t[k]?.[y - t.founded] ?? 0)) / W.length;
      console.log(`  year ${String(y).padStart(2)}: ${n1(live.length / W.length)} towns, ${n0(sum(size) / W.length)} people, ${n0(of('houses'))} houses of which ${n0(of('empty'))} empty, ${n1(of('ruins'))} in ruins; town size ${at(size, 0.1)} / ${at(size, 0.5)} / ${at(size, 0.9)} (tenth, half, nine tenths)`);
    }
    console.log(`  growth of the whole island ${range(W, grew, pc2)} a year; (22) towns given up ${range(W, given, pc2)} of town-years, ${all.filter((t) => t.ruined >= 0).length} in all`);
    console.log('\nHOW MUCH A TOWN CHANGES');
    for (const k of [10, 20, 40].filter((k) => k <= W[0].years)) {
      const w = windows(W, k).map((x) => x[1]), share = (keep) => (A) => { const x = windows(A, k); return x.filter((y) => keep(y[1])).length / x.length; };
      if (w.length) console.log(`  over ${k} years: ${pc(at(w, 0.1))} / ${pc(at(w, 0.5))} / ${pc(at(w, 0.9))}; grew by over a tenth ${range(W, share((x) => x > 0.1))}, shrank by over a tenth ${range(W, share((x) => x < -0.1))}`);
    }
    console.log(`  (17) usual change in ten years, towns of 100 or more ${range(W, usual(10))}, of which falls ${range(W, falling(10))}`);
    const old = all.filter((t) => t.pop.length > 20);
    if (old.length) console.log(`  most people ever against fewest, towns of 20 years or more: ${n1(at(old.map((t) => Math.max(...t.pop) / Math.max(1, Math.min(...t.pop))), 0.5))} times in the middle town`);
    console.log('  yearly change by size at the start of ten years:');
    for (const [a, b] of [[20, 60], [60, 100], [100, 140], [140, 180], [180, 240], [240, 9999]]) { const f = (A) => { const x = windows(A, 10).filter((y) => y[0] >= a && y[0] < b); return x.length ? mean(x.map((y) => Math.log(Math.max(0.02, 1 + y[1])) / 10)) : NaN; }; const n = windows(W, 10).filter((x) => x[0] >= a && x[0] < b).length; if (n >= 10) console.log(`    ${a} to ${b === 9999 ? 'more' : b - 1}: ${range(W, f)} from ${n} cases`); }
    console.log('\nWHERE THE CHANGE COMES FROM, per 1,000 people a year');
    for (const k of ['born', 'died', 'came', 'left']) console.log(`  ${k.padEnd(5)} ${range(W, (A) => 1000 * per(k, 'pop')(A), n1)}`);
    console.log(`  of those who came, strangers from beyond the island ${range(W, (A) => 1 - sum(A.map((w) => w.moved)) / sum(towns(A).flatMap((t) => t.came)))}`);
    if (all.some((t) => t.stay.length)) console.log(`  (19) of grown people, ten years later: still there ${range(W, stay(1))}, moved away ${range(W, stay(2))}, dead ${range(W, stay(3))}`);
    console.log('\nCAN YOU SEE IT');
    const F = fall(W);
    if (F.length) console.log(`  ${F.length} town-years at least a fifth below the fullest year: people ${range(W, fell(0))} of the peak, lived-in houses ${range(W, fell(3))}, all houses ${range(W, fell(1))}; empty ${range(W, fell(2))}`);
    console.log(`  (18) houses gained in a year, of every 1,000 ${range(W, (A) => 1000 * per('gained', 'houses')(A), n1)}, lost ${range(W, (A) => 1000 * per('lost', 'houses')(A), n1)}; empty ${range(W, per('empty', 'houses'))}`);
    console.log(`  town-years with fewer houses than the year before: ${sum(all.map((t) => t.houses.filter((h, y) => y && h < t.houses[y - 1]).length))} of ${sum(all.map((t) => t.houses.length - 1))}`);
    console.log('\nNEW TOWNS');
    if (W[0].parties) { const P = (k) => sum(W.map((w) => w.parties[k])); console.log(`  (20) founded ${range(W, founded, n1)} a world. Parties of settlers ready to go ${P('ready')}, of which kept at home for want of food ${P('unfed')}`); }
    for (const k of [5, 10, 20]) { const K = known(W, k), on = K.filter((t) => alive(t, k)); if (K.length) console.log(`  (21) ${K.length} founded at least ${k} years before the end: still there ${range(W, lasts(k))}, with ${on.length ? `${[0.1, 0.5, 0.9].map((x) => at(on.map((t) => t.pop[k]), x)).join(' / ')} people (tenth, half, nine tenths)${on[0].settlers ? `, who set out as ${n0(mean(on.map((t) => t.settlers)))}` : ''}` : 'nobody'}`); }
    console.log('\nIS THE MAP TOO SMALL');
    const days = sum(all.map((t) => (t.pop.length - 1) * YEAR)), live = all.filter((t) => t.ruined < 0), three = (k) => [0.1, 0.5, 0.9].map((x) => at(live.map((t) => t[k]), x)).join(' / ');
    console.log(`  fewer than three empty houses on ${pc(sum(later(W, 'short')) / days)} of days. Years in which a town looked for a lot and found none ${range(W, refused)}`);
    console.log(`  room left at the end, houses ${three('roomHouses')}, farms ${three('roomFarms')} (tenth, half, nine tenths of towns)`);
    console.log(`  towns with no room for one more house ${pc(live.filter((t) => !t.roomHouses).length / live.length)}, for one more farm ${pc(live.filter((t) => !t.roomFarms).length / live.length)}`);
    for (const [a, b] of [[0, 60], [60, 120], [120, 180], [180, 240], [240, 9999]]) { const x = live.filter((t) => t.pop.at(-1) >= a && t.pop.at(-1) < b), m = (f) => n1(mean(x.map(f))); if (x.length) console.log(`    size at the end ${a} to ${b === 9999 ? 'more' : b - 1}: ${x.length} towns, room for ${m((t) => t.roomHouses)} houses and ${m((t) => t.roomFarms)} farms, ${m((t) => t.farms.at(-1))} farms and ${m((t) => t.shops.at(-1))} workshops working${x[0].ruins ? `, ${m((t) => t.shut.at(-1))} businesses shut` : ''}`); }
  }

  const P = ALL.filter((w) => w.variant === 'old').map((o) => [o, ALL.find((w) => w.variant === 'base' && w.seed === o.seed)]).filter((p) => p[1]);
  if (P.length) {
    console.log(`\nAGAINST THE OLD RULES, ${P.length} worlds begun alike: old, new, and the difference with its 95% range`);
    const LINES = [
      ['usual change in ten years, towns of 100 or more', usual(10)], ['   of which falls', falling(10)], ['empty houses', per('empty', 'houses')],
      ['houses gained a year, of every 1,000', (A) => 1000 * per('gained', 'houses')(A), n1], ['houses lost a year, of every 1,000', (A) => 1000 * per('lost', 'houses')(A), n1],
      ['shrunken towns: people, of the fullest year', fell(0)], ['   lived-in houses', fell(3)], ['   all houses', fell(1)], ['   of their houses empty', fell(2)],
      ['ten years later still there', stay(1)], ['   moved away', stay(2)], ['   dead', stay(3)],
      ['born a year, of every 1,000 people', (A) => 1000 * per('born', 'pop')(A), n1], ['   died', (A) => 1000 * per('died', 'pop')(A), n1], ['growth of the island a year', grew, pc2],
      ['new towns a world', founded, n1], ...[5, 10, 20].map((k) => [`   still there after ${k} years`, lasts(k)]), ['towns given up, of town-years', given, pc2], ['years with no lot to be found', refused],
      ['people at the end, a world', (A) => sum(towns(A).map((t) => (t.ruined < 0 ? t.pop.at(-1) : 0))) / A.length, n0],
    ];
    for (const [name, f, show = pc] of LINES) { const a = f(P.map((p) => p[0])), b = f(P.map((p) => p[1])), say = (x) => (Number.isFinite(x) ? show(x) : 'none'); console.log(`  ${name.padEnd(48)} ${say(a).padStart(7)} ${say(b).padStart(7)}   ${Number.isFinite(b - a) ? `${show(b - a)} ${spread(P.length, (d) => f(d.map((i) => P[i][1])) - f(d.map((i) => P[i][0])), show)}` : ''}`); }
  }
}

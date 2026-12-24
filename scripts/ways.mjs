// Trodden roads, bridges and mud: does what docs/ways.md expects come out?
//   node scripts/ways.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/ways.mjs report <out*.json>
// Nothing in the project is changed: variants are the rules' own switches. Numbers in brackets are the expectations in docs/ways.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48, DAY = 144, WIDE = 150; // tiles from one edge of the region to the other
const VARIANTS = { base: {}, drawn: { worn: false }, nomud: { mud: false }, nobridges: { bridges: false }, noroads: { roads: false } };
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant = 'base'] = rest, [years, towns, population] = (rest[3] ?? '80,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { RULES } = await from('rules'), { Realm } = await from('realm');
  Object.assign(RULES.WAYS, VARIANTS[variant]);
  const began = Date.now(), R = new Realm({ seed, towns, population }), G = R.region;
  const S = { heads: 0, hungry: 0, seasons: [], census: [], falls: [], left: [] }, gone = new Set();
  let stood = new Map(), routes = new Map();
  const use = (i) => (G.fords.find((f) => f.i === i)?.by ?? []).reduce((a, b) => a + b, 0), near = (a, b) => Math.abs((a % WIDE) - (b % WIDE)) <= 2 && Math.abs(Math.floor(a / WIDE) - Math.floor(b / WIDE)) <= 2;
  const live = () => R.live().map((w) => R.site[w]);
  /** All ways between these sites as tiles, without the towns themselves. */
  const tiles = (map, pairs) => { const T = new Set(); for (const [a, b] of pairs) for (const i of (map.get(a * 100 + b)?.path ?? []).slice(1, -1)) T.add(i); return T; };
  const pairs = (L) => L.flatMap((a) => L.filter((b) => b > a).map((b) => [a, b]));
  R.step(); // every look is just after midnight
  const look = () => {
    R.towns.forEach((T, w) => { if (!R.ruined[w]) for (const p of T.living) if (p.alive) { S.heads++; if (p.starving) S.hungry++; } });
    // a town given up: the track that led there and nowhere else, by the ways of the season before
    R.ruined.forEach((yes, w) => {
      if (!yes || gone.has(w)) return;
      gone.add(w);
      const L = live(), others = tiles(routes, pairs(L)), me = R.site[w];
      const only = [...tiles(routes, L.map((b) => (me < b ? [me, b] : [b, me])))].filter((i) => G.road[i] && !others.has(i));
      S.left.push({ day: R.day, site: me, tiles: only, then: null, again: false });
    });
    for (const x of S.left) {
      if (live().includes(x.site)) x.again = true; // somebody lives there again
      if (x.then === null && R.day - x.day >= 25 * YEAR) x.then = x.tiles.filter((i) => G.road[i]).length;
    }
    // a bridge that is gone, and the next one within two tiles, if anybody still crosses there
    const now = new Map((G.bridges ?? []).filter((b) => b.since !== undefined).map((b) => [b.i, b]));
    for (const i of stood.keys()) if (!now.has(i)) S.falls.push({ i, day: R.day, used: +use(i).toFixed(2), end: null, how: null });
    for (const f of S.falls) if (f.how === null) {
      if ([...now.keys()].some((i) => near(i, f.i))) { f.end = R.day; f.how = 'next'; }
      else if (!G.fords.some((x) => near(x.i, f.i) && use(x.i) >= 1)) { f.end = R.day; f.how = 'unused'; }
    }
    stood = now;
    if (R.day % 12 === 6) { // the middle of a season
      const L = live(), P = pairs(L), j = {};
      for (const [a, b] of P) j[`${a}-${b}`] = +G.route(a, b).days.toFixed(3);
      let any = 0, made = 0;
      for (const k of G.road) if (k) { any++; if (k === 3) made++; }
      const busy = G.fords.filter((f) => use(f.i) >= 10);
      S.seasons.push({ d: R.day, s: Math.floor((R.day % YEAR) / 12), j, any, made, own: P.reduce((s, [a, b]) => s + Math.max(0, G.route(a, b).path.length - 2), 0), used: tiles(G.routes, P).size, busy: busy.length, over: busy.filter((f) => now.has(f.i)).length, fords: G.fords.length, bridges: now.size });
      routes = new Map(G.routes);
    }
    if (R.day % YEAR === 0) S.census.push(R.towns.map((T, w) => [R.ruined[w] ? 0 : T.living.length, (G.paved ?? []).filter((p) => p.since !== undefined && p.by === R.site[w]).length]));
  };
  look();
  for (let d = 0; d < years * YEAR; d++) { for (let i = 0; i < DAY; i++) R.step(); look(); }
  const deaths = R.towns.reduce((a, T) => a + T.totals.deaths, 0), starved = R.towns.reduce((a, T) => a + T.people.filter((p) => p.gone === 'dead' && p.cause === 'starvation').length, 0);
  S.left = S.left.map(({ tiles: t, ...x }) => ({ ...x, tiles: t.length }));
  writeFileSync(out, JSON.stringify({ seed, variant, years, seconds: (Date.now() - began) / 1000, deaths, starved, day: R.day, totals: R.totals, ...S }));
} else if (mode === 'report') {
  const ALL = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const sum = (a) => a.reduce((x, y) => x + y, 0), avg = (a) => sum(a) / a.length, pc = (x) => (100 * x).toFixed(1) + '%', n2 = (x) => x.toFixed(2);
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  // whole worlds are drawn again, for only those are independent of one another
  const line = (name, W, f, show, lo, hi, note = '') => {
    const v = f(W), r = [];
    if (!Number.isFinite(v)) return console.log(`  ${name}: nothing to count${note && `. ${note}`}`);
    for (let k = 0; k < 1000 && W.length > 1; k++) { const x = f(W.map(() => W[Math.floor(draw() * W.length)])); if (Number.isFinite(x)) r.push(x); }
    r.sort((a, b) => a - b);
    const a = r[Math.floor(r.length * 0.025)] ?? v, b = r[Math.floor(r.length * 0.975)] ?? v;
    const said = lo === undefined ? '' : ` | expected ${lo > -Infinity ? show(lo) : 'anything'} to ${hi < Infinity ? show(hi) : 'anything'}: ${r.length < 100 ? 'one world, cannot say' : a >= lo && b <= hi ? 'yes' : b < lo || a > hi ? 'NO' : 'open'}`;
    console.log(`  ${name}: ${show(v)}${r.length ? ` (${show(a)} to ${show(b)})` : ''}${said}${note && `. ${note}`}`);
  };
  /** The mean journey between the same two places, in two sets of looks: only pairs that were lived in both times count. */
  const against = (A, B) => { let a = 0, b = 0; A.forEach((x, k) => { const y = B[k]; if (y) for (const p in x.j) if (y.j[p] !== undefined) { a += x.j[p]; b += y.j[p]; } }); return [a, b]; };
  const ratio = (L) => sum(L.map((x) => x[0])) / sum(L.map((x) => x[1]));
  const winter = (W) => ratio(W.map((w) => { const by = (s) => w.seasons.filter((x) => x.s === s), S = by(1), X = by(3); return against(X, S); })); // the same year
  /** Years until the next bridge, middle one, with those still waited for at the end counted as at least so long (Kaplan and Meier 1958). */
  const wait = (W) => {
    const F = W.flatMap((w) => w.falls.filter((f) => f.used >= 1).map((f) => ({ t: ((f.end ?? w.day) - f.day) / YEAR, up: f.how === 'next' }))).sort((a, b) => a.t - b.t || +b.up - +a.up);
    let left = 1;
    for (let k = 0; k < F.length; k++) if (F[k].up && (left *= 1 - 1 / (F.length - k)) <= 0.5) return F[k].t;
    return F.length ? Infinity : NaN;
  };
  /** Towns that came down by a fifth from their fullest year: their made road ten years on, against that in the fullest year. */
  const shrunk = (W, lived) => W.flatMap((w) => (w.census[w.census.length - 1] ?? []).flatMap((_t, k) => {
    const T = w.census.map((y) => y[k] ?? [0, 0]);
    let top = 0;
    for (let y = 1; y < T.length; y++) { if (T[y][0] > T[top][0]) top = y; else if (T[y][0] <= 0.8 * T[top][0]) return T[y + 10] && T[top][1] && (!lived || T[y + 10][0]) ? [T[y + 10][1] < T[top][1]] : []; }
    return [];
  }));
  const share = (L) => L.filter(Boolean).length / L.length, looks = (W) => W.flatMap((w) => w.seasons);
  for (const v of Object.keys(VARIANTS)) {
    const A = ALL.filter((w) => w.variant === v);
    if (!A.length) continue;
    const L = looks(A), F = A.flatMap((w) => w.falls);
    console.log(`\n${v}: ${A.length} worlds of ${A[0].years} years, ${n2(avg(L.map((x) => x.any)))} tiles with a road, ${n2(avg(L.map((x) => x.fords)))} crossings and ${n2(avg(L.map((x) => x.bridges)))} bridges on an ordinary day, ${F.length} bridges fell, ${sum(A.map((w) => w.left.length))} towns given up`);
    line('    days from town to town', A, (W) => avg(looks(W).flatMap((x) => Object.values(x.j))), n2);
    line('[1] a journey in winter against summer, the same year', A, winter, n2, ...(v === 'drawn' ? [] : [1.15, 1.4]));
    if (v === 'drawn') { line('    share of days gone hungry', A, (W) => sum(W.map((w) => w.hungry)) / sum(W.map((w) => w.heads)), pc); line('    deaths a thousand and year', A, (W) => (1000 * YEAR * sum(W.map((w) => w.deaths))) / sum(W.map((w) => w.heads)), n2); continue; }
    line('[2] made road, share of all road', A, (W) => sum(looks(W).map((x) => x.made)) / sum(looks(W).map((x) => x.any)), pc, 0.05, 0.25);
    line('    looks at which that share lies between 5 and 25%', A, (W) => share(looks(W).filter((x) => x.any).map((x) => x.made / x.any >= 0.05 && x.made / x.any <= 0.25)), pc, undefined, undefined, 'the page says at any time');
    for (const lived of [true, false]) line(`[3] shrunken towns with less made road ten years on${lived ? '' : ', with those given up since'}`, A, (W) => share(shrunk(W, lived)), pc, 2 / 3, 1, `${shrunk(A, lived).length} cases`);
    line('[4] crossings with ten parties a year that have a bridge', A, (W) => sum(looks(W).map((x) => x.over)) / sum(looks(W).map((x) => x.busy)), pc, 0.7, 0.95, `${n2(avg(L.map((x) => x.busy)))} such crossings on an ordinary day`);
    line('[5] years from a fall to the next bridge there, middle one', A, wait, n2, 0.5, 5, `${F.filter((f) => f.used >= 1).length} falls at a crossing in use: ${F.filter((f) => f.used >= 1 && f.how === 'next').length} built again, ${F.filter((f) => f.used >= 1 && f.how === 'unused').length} fell out of use first, the rest still waited for`);
    line('[6] of the track that led only to a deserted town, still seen after 25 years', A, (W) => { const X = W.flatMap((w) => w.left.filter((x) => x.then !== null && x.tiles && !x.again)); return sum(X.map((x) => x.then)) / sum(X.map((x) => x.tiles)); }, pc, 0, 1 / 3, `${A.flatMap((w) => w.left).filter((x) => x.then !== null && x.tiles && !x.again).length} towns, without those settled again and those on the way to others`);
    line('[7] tiles with a road against one road for every pair of towns', A, (W) => sum(looks(W).map((x) => x.any)) / sum(looks(W).map((x) => x.own)), n2, 0.4, 0.8);
    line('    the same, only what somebody takes now', A, (W) => sum(looks(W).map((x) => x.used)) / sum(looks(W).map((x) => x.own)), n2);
    line('    share of days gone hungry', A, (W) => sum(W.map((w) => w.hungry)) / sum(W.map((w) => w.heads)), pc);
    line('    deaths a thousand and year', A, (W) => (1000 * YEAR * sum(W.map((w) => w.deaths))) / sum(W.map((w) => w.heads)), n2);
    console.log(`  ${avg(A.map((w) => w.seconds)).toFixed(0)} seconds a world`);
  }
  // the same seeds with and without
  const twins = (v) => ALL.filter((w) => w.variant === 'base').map((w) => [w, ALL.find((x) => x.variant === v && x.seed === w.seed)]).filter((p) => p[1]);
  const more = (f) => (P) => f(P.map((p) => p[0])) / f(P.map((p) => p[1])) - 1;
  for (const v of ['drawn', 'nomud', 'nobridges', 'noroads']) if (twins(v).length) {
    const P = twins(v), all = v === 'drawn';
    console.log(`\nbase against ${v}, ${P.length} worlds of the same seeds`);
    line('[1] mean journey over a whole year, the same places', P, (Q) => ratio(Q.map(([a, b]) => against(a.seasons, b.seasons))), n2, ...(all ? [0.9, 1.1] : []));
    line('[8] days gone hungry, more or less', P, more((W) => sum(W.map((w) => w.hungry)) / sum(W.map((w) => w.heads))), pc, ...(all ? [-Infinity, 0.1] : []));
    line('[8] deaths, more or less', P, more((W) => sum(W.map((w) => w.deaths)) / sum(W.map((w) => w.heads))), pc, ...(all ? [-Infinity, 0.1] : []), all ? 'the page also wants none within the range' : '');
  }
} else console.log('see the top of this file');

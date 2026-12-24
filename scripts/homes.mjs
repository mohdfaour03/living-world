// What does a better house do for those who live in it? Winter deaths by age and by kind and state of home, illness by how full the
// home is, who an outbreak begins with, and what people die of altogether, against the same worlds without the rule.
//   node scripts/homes.mjs run <out.json> <seed> <variant> [years,towns,people]      node scripts/homes.mjs report <out*.json>
// Nothing in the project is changed: variants are the rule's own switches. Numbers in brackets are the expectations in docs/homes.md.
import { readFileSync, writeFileSync } from 'node:fs';

const WAYS = { old: { warm: false, crowd: false }, new: {}, nowarm: { warm: false }, nocrowd: { crowd: false }, coldhalf: { cold: 0.5 }, colddouble: { cold: 2 }, nearhalf: { near: 0.5 }, neardouble: { near: 2 } };
const YEAR = 48, AGES = ['under 5', '5 to 60', 'over 60'], STATE = ['tight', 'fair', 'poor', 'no roof'], KIND = ['daub and thatch', 'framed', 'brick', 'no roof'], FULL = ['1 to 3', '4 to 5', '6', '7 or more'];
const [mode, ...rest] = process.argv.slice(2), sum = (a) => a.reduce((x, y) => x + y, 0), grid = (...n) => (n.length ? Array.from({ length: n[0] }, () => grid(...n.slice(1))) : 0);
const ageOf = (a) => (a < 5 ? 0 : a <= 60 ? 1 : 2), full = (n) => (n < 4 ? 0 : n < 6 ? 1 : n < 7 ? 2 : 3);

if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '20,5,150').split(',').map(Number);
  if (!WAYS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { HOME, HOME_PAR, crowded, draught } = await from('home'), { Realm } = await from('realm'), { hash2 } = await from('rng');
  Object.assign(HOME, WAYS[variant]);
  const o = { seed, variant, years, winter: grid(3, 2, 4, 4), died: grid(3, 2, 4, 4), chill: grid(3, 4, 2), why: {}, py: 0, births: 0, hungry: 0, people: 0, par: HOME_PAR, first: [0, 0], cold: [], kinds: grid(3, 2), fullPy: grid(3, 4), ill: grid(3, 4), begin: [0, 0], crowd: [0, 0], outbreaks: 0, lot: [] };
  const home = (s, p) => { const h = s.home(p); if (!h) return [3, 3]; const d = draught(h); return [d < 0.2 ? 0 : d < 0.45 ? 1 : 2, h.made ?? 1]; };
  const hooked = new WeakSet();
  const hook = (s) => {
    if (hooked.has(s)) return; hooked.add(s);
    const die = s.die.bind(s), infect = s.infect.bind(s), start = s.startOutbreak.bind(s);
    let starting = false;
    s.startOutbreak = (h) => { o.outbreaks++; starting = true; start(h); starting = false; };
    s.infect = (p, n, v, by = -1) => { const g = ageOf(s.age(p)), h = s.home(p), low = crowded(s, p), r = infect(p, n, v, by); if (r) { if (h) o.ill[g][full(h.residents.length)]++; if (starting) { o.begin[0]++; if (low) o.begin[1]++; } } return r; };
    s.die = (p, c) => {
      if (p.alive) {
        const a = s.age(p), everyday = /^(old age|a fever|an accident|a sudden illness)$/.test(c), k = `${a < 5 ? 'small children' : a > 60 ? 'the old' : 'others'}: ${c === 'starvation' ? 'hunger' : c === 'childbirth' ? c : everyday ? 'the everyday risk' : /wounds|bandits|feud/.test(c) ? 'violence' : 'an epidemic'}`;
        o.why[k] = (o.why[k] ?? 0) + 1;
        if (everyday && !p.away) { const [t, m] = home(s, p); o.died[ageOf(a)][s.season === 3 ? 1 : 0][t][m]++; } // the only deaths a warm house can touch
      }
      return die(p, c);
    };
  };
  const R = new Realm({ seed, towns, population });
  for (const s of R.towns) for (const p of s.living) { o.first[0]++; o.first[1] += draught(s.home(p)); }
  for (let y = 0; y < years; y++) {
    const c = [0, 0];
    for (let d = 0; d < YEAR; d++) {
      R.towns.forEach(hook);
      for (let i = 0; i < 144; i++) R.step();
      for (const s of R.towns) for (const p of s.living) {
        if (!p.alive || p.away) continue;
        const a = s.age(p), g = ageOf(a), w = s.season === 3 ? 1 : 0, [t, m] = home(s, p), h = s.home(p);
        o.py += 1 / YEAR; o.winter[g][w][t][m] += 1 / YEAR;
        if (p.starving) o.hungry += 1 / YEAR;
        o.crowd[0]++; if (crowded(s, p)) o.crowd[1]++;
        if (h) { o.fullPy[g][full(h.residents.length)] += 1 / YEAR; c[0]++; c[1] += draught(h); o.kinds[m][0]++; o.kinds[m][1] += draught(h); }
        if (w) { o.chill[g][t][0]++; o.chill[g][t][1] += s.chill(p, a) - 1; }
      }
    }
    o.cold.push(c[1] / c[0]);
  }
  o.births = sum(R.towns.map((s) => s.totals.births)); o.people = sum(R.live().map((i) => R.towns[i].living.filter((p) => p.alive).length));
  // An experiment. In homes drawn by lot, one pair in four, a second family moves in, and then an outbreak starts. Poverty has no part in who is crowded.
  for (let k = 0; k < 6; k++) {
    const L = new Realm({ seed: `${seed}-lot${k}`, towns: 2, population: 150 }), T = L.towns.slice();
    for (let i = 0; i < 144; i++) L.step();
    const watch = T.map((s) => {
      const H = s.world.byType.house.filter((h) => h.residents.length >= 3 && h.residents.length <= 5), crowded = new Set(), got = new Set();
      for (let i = 0; i + 1 < H.length; i += 2) { const [a, b] = [H[i], H[i + 1]]; if (hash2(i + 7, k * 31 + s.idx) >= 0.25 || a.residents.length + b.residents.length < 7) continue; for (const id of b.residents.slice()) s.setHome(s.people[id], a); a.food += b.food; b.food = 0; crowded.add(a.id); }
      const who = s.living.filter((p) => p.alive && p.homeId >= 0 && (crowded.has(p.homeId) || s.home(p).residents.length < 7)).map((p) => [p, ageOf(s.age(p)), crowded.has(p.homeId) ? 1 : 0]), infect = s.infect.bind(s);
      s.infect = (p, n, v, by) => { const r = infect(p, n, v, by); if (r) got.add(p); return r; };
      s.startOutbreak();
      return () => { const c = grid(3, 2, 2); for (const [p, g, x] of who) { c[g][x][0]++; if (got.has(p)) c[g][x][1]++; } return c; };
    });
    for (let i = 0; i < 24 * 144; i++) L.step();
    o.lot.push(...watch.map((f) => f()));
  }
  writeFileSync(out, JSON.stringify(o));
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), by = (v) => W.filter((w) => w.variant === v), V = Object.keys(WAYS).filter((v) => by(v).length);
  let z = 11; const rnd = () => ((z = (z * 48271) % 2147483647) / 2147483647), draw = (A) => A.map(() => A[Math.floor(rnd() * A.length)]);
  const range = (A, f, n = 2, u = '') => { const x = []; for (let k = 0; k < 1000; k++) x.push(f(draw(A))); x.sort((a, b) => a - b); return `${f(A).toFixed(n)}${u} (${x[25].toFixed(n)} to ${x[974].toFixed(n)})`; };
  const add = (A, f) => sum(A.map(f)), all = [0, 1, 2, 3];
  /** Deaths a year of the everyday risk: ages g, winter or not, homes in state t (of kind m). */
  const rate = (A, g, w, t, m = all) => { const over = (k) => add(A, (o) => sum(g.map((i) => sum(t.map((j) => sum(m.map((l) => o[k][i][w][j][l]))))))); return over('died') / over('winter'); };
  const ratio = (A, g, t, m) => rate(A, g, 1, t, m) / rate(A, g, 0, t, m);
  for (const v of V) {
    const A = by(v), mean = (g, t) => add(A, (o) => o.chill[g][t][1]) / add(A, (o) => o.chill[g][t][0]);
    console.log(`\n${v}: ${A.length} worlds, ${add(A, (o) => o.py).toFixed(0)} person-years`);
    console.log(`  (1) draught of the homes of the first day ${range(A, (B) => add(B, (o) => o.first[1]) / add(B, (o) => o.first[0]))}, where the rule takes ${A[0].par}; in later years ${[0, 4, 9, 14, 19].filter((y) => y < A[0].cold.length).map((y) => `year ${y + 1}: ${(add(A, (o) => o.cold[y]) / A.length).toFixed(2)}`).join(', ')}`);
    const kind = (B, ms) => sum(ms.map((m) => add(B, (o) => o.kinds[m][1]))) / sum(ms.map((m) => add(B, (o) => o.kinds[m][0])));
    console.log(`  (4) draught by kind of home, over everybody and every day: ${KIND.slice(0, 3).map((k, m) => `${k} ${kind(A, [m]).toFixed(2)}`).join(', ')}; daub and thatch over the better kinds ${range(A, (B) => kind(B, [0]) - kind(B, [1, 2]))}`);
    console.log(`  WINTER'S EXTRA DANGER as the rule sets it, by age and state of home${''.padEnd(3)}(2) the poorest homes over the tight ones, for the old: +${(mean(2, 2) - mean(2, 0)).toFixed(3)}`);
    for (const g of [0, 1, 2]) console.log(`      ${AGES[g].padEnd(9)}${STATE.map((s, t) => `${s} ${mean(g, t).toFixed(3)}`).join('   ')}`);
    console.log('  WINTER DEATHS over those of the rest of the year, everyday risk only (times), and winter deaths / person-years behind it');
    for (const g of [0, 1, 2]) for (const [name, list, pick] of [['state', STATE, (i) => [[i], all]], ['kind', KIND, (i) => [all, [i]]]]) console.log(`      ${AGES[g].padEnd(9)}${name.padEnd(6)}${list.map((s, i) => { const [t, m] = pick(i), n = (k) => add(A, (o) => sum(t.map((j) => sum(m.map((l) => o[k][g][1][j][l]))))); return n('winter') < 1 ? '' : `${s} ${range(A, (B) => ratio(B, [g], t, m), 2)} ${n('died')}/${n('winter').toFixed(0)}`; }).filter(Boolean).join('   ')}`);
    console.log(`  (3) the old: winter over the rest in poor homes, against the same in tight ones ${range(A, (B) => ratio(B, [2], [2]) / ratio(B, [2], [0]))}`);
    console.log(`  ILLNESS, cases per 100 person-years by people in the home${''.padEnd(3)}small children living seven or more to a house ${range(A, (B) => (100 * add(B, (o) => o.fullPy[0][3])) / add(B, (o) => sum(o.fullPy[0])), 1, '%')}`);
    for (const g of [0, 1, 2]) console.log(`      ${AGES[g].padEnd(9)}${FULL.map((s, i) => `${s}: ${((100 * add(A, (o) => o.ill[g][i])) / Math.max(1e-9, add(A, (o) => o.fullPy[g][i]))).toFixed(1)} (${add(A, (o) => o.ill[g][i])})`).join('   ')}`);
    console.log(`  (6) small children seven or more to a house, against the others, times ${range(A, (B) => { const r = (is) => sum(is.map((i) => add(B, (o) => o.ill[0][i]))) / sum(is.map((i) => add(B, (o) => o.fullPy[0][i]))); return r([3]) / r([0, 1, 2]); })}`);
    console.log(`  (5) BY LOT: odds of falling ill in a home where a second family moved in, against the others${''.padEnd(3)}${add(A, (o) => o.lot.length)} outbreaks`);
    for (const g of [0, 1, 2]) console.log(`      ${AGES[g].padEnd(9)}${range(A, (B) => { const n = (x, i) => add(B, (o) => sum(o.lot.map((c) => c[g][x][i]))), odds = (x) => n(x, 1) / (n(x, 0) - n(x, 1)); return odds(1) / odds(0); })}`);
    console.log(`  OUTBREAKS ${add(A, (o) => o.outbreaks)}. Of the first to fall ill, living in a crowded home ${range(A, (B) => (100 * add(B, (o) => o.begin[1])) / add(B, (o) => o.begin[0]), 0, '%')}; of all people ${range(A, (B) => (100 * add(B, (o) => o.crowd[1])) / add(B, (o) => o.crowd[0]), 1, '%')}`);
  }
  const old = by('old'); if (old.length) console.log('\nAGAINST THE OLD RULES, same seeds: change in % and its 95% range');
  const per = (f) => (A) => (1000 * add(A, f)) / add(A, (o) => o.py), causes = [...new Set(W.flatMap((w) => Object.keys(w.why)))].sort(), cases = (gs) => (o) => sum(gs.map((g) => sum(o.ill[g])));
  const winter = (g, w) => (A) => 1000 * rate(A, [g], w, all);
  const LINES = [['(7) deaths per 1,000 a year', per((o) => sum(Object.values(o.why)))], ['(7) the old in winter, everyday risk', winter(2, 1)], ['    the old in the rest of the year', winter(2, 0)], ['    small children in winter', winter(0, 1)], ['    others in winter', winter(1, 1)],
    ['(7) cases of illness', per(cases([0, 1, 2]))], ['    cases among small children', (A) => (1000 * add(A, cases([0]))) / add(A, (o) => sum(o.fullPy[0]))], ['    outbreaks', per((o) => o.outbreaks)], ['(8) hungry', per((o) => o.hungry)], ['(8) people at the end', (A) => add(A, (o) => o.people) / A.length], ['    births', per((o) => o.births)], ...causes.map((k) => [`    ${k}`, per((o) => o.why[k] ?? 0)])];
  for (const v of V) if (v !== 'old' && old.length) {
    const P = old.map((x) => [x, W.find((w) => w.variant === v && w.seed === x.seed)]).filter((p) => p[1]); if (!P.length) continue;
    console.log(`  ${v} (${P.length} pairs)`);
    for (const [name, f] of LINES) { const a = f(P.map((p) => p[0])), b = f(P.map((p) => p[1])); console.log(`    ${name.padEnd(40)}${a.toFixed(1).padStart(8)} to ${b.toFixed(1).padEnd(8)}${a ? range(P, (S) => 100 * (f(S.map((p) => p[1])) / f(S.map((p) => p[0])) - 1), 1, ' %') : ''}`); }
  }
}

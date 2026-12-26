// How large do wars get, and why? Does what docs/wars.md expects come out?
//   node scripts/wars.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/wars.mjs report <out*.json>
// Nothing in the project is changed: variants are the switches of CALL in src/sim/call.ts. Iron, animals and mills are off, as in the world people play.
import { readFileSync, writeFileSync } from 'node:fs';

const ASK = { ask: true };
const VARIANTS = {
  base: {}, ask: ASK, alone: { ...ASK, mates: 0 }, mateshalf: { ...ASK, mates: 0.3 }, matesdouble: { ...ASK, mates: 1.2 }, nowound: { ...ASK, wound: 0 },
  woundhalf: { ...ASK, wound: 0.5 }, wounddouble: { ...ASK, wound: 2 }, easier: { ...ASK, line: 1.07 }, harder: { ...ASK, line: 1.47 },
};
const LINE = [0.95, 1.05, 1.15, 1.25, 1.35, 1.45, 1.55, 1.65, 1.75];
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant = 'base'] = rest, [years, towns, population] = (rest[3] ?? '20,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { RULES, HELD_BACK, without } = await from('rules'), { Realm } = await from('realm'), { CALL, answer } = await from('call'), { RNG } = await from('rng');
  without(...HELD_BACK); Object.assign(RULES.CALL, VARIANTS[variant]);
  const R = new Realm({ seed, towns, population }), marches = new Map(), S = { days: 0, hungry: 0 };
  const march = R.march.bind(R), send = R.send.bind(R);
  let now = null;
  R.march = (w, a, b) => { // who was fit to go, before anybody went
    const pool = R.towns[a].living.filter((p) => R.fit(R.towns[a], p));
    now = { fit: pool.length, wound: R.remembers(a, b), n: 0 };
    // how many would have come if everybody had been asked, for a row of lines, on dice of its own so that the world goes on as it would have
    if (variant === 'base') { const was = CALL.line; now.would = LINE.map((l) => { CALL.line = l; return answer(R.towns[a], pool, b, true, new RNG(w.id * 97 + R.day)).length; }); CALL.line = was; const m = CALL.mates; CALL.mates = 0; now.lone = LINE.map((l) => { CALL.line = l; return answer(R.towns[a], pool, b, true, new RNG(w.id * 97 + R.day)).length; }); CALL.mates = m; CALL.line = was; }
    if (!marches.has(w.id)) marches.set(w.id, []); marches.get(w.id).push(now);
    march(w, a, b); now = null;
  };
  R.send = (p, days) => { if (now && p.kind === 'army') now.n = p.people.filter((e) => e.w === p.from).length; return send(p, days); };
  for (let d = 0; d < years * 48; d++) {
    for (let t = 0; t < 144; t++) R.step();
    for (const s of R.towns) for (const p of s.living) if (p.alive) { S.days++; if (p.starving) S.hungry++; }
  }
  const died = R.towns.reduce((a, s) => a + s.totals.deaths, 0);
  writeFileSync(out, JSON.stringify({ seed, variant, years, died, ...S, wars: R.wars.map((w) => ({ why: w.why, start: w.start, end: w.end, dead: w.lostA + w.lostB, battles: w.battles.length, won: w.battles[0]?.won, marches: marches.get(w.id) ?? [] })) }));
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), sum = (a) => a.reduce((x, y) => x + y, 0), pc = (x) => (100 * x).toFixed(0) + '%', n1 = (x) => x.toFixed(1), n2 = (x) => x.toFixed(2);
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  const spread = (n, f, show) => { const r = []; for (let k = 0; k < 1000; k++) { const v = f(Array.from({ length: n }, () => Math.floor(draw() * n))); if (Number.isFinite(v)) r.push(v); } r.sort((a, b) => a - b); return r.length ? `(${show(r[Math.floor(r.length * 0.025)])} to ${show(r[Math.floor(r.length * 0.975)])})` : ''; };
  // a war is one that came to a battle. Those where nobody marched are counted apart, or a rule could pass by calling many wars nobody comes to
  const fought = (A) => A.flatMap((w) => w.wars.filter((x) => x.end >= 0 && x.battles)), dead = (A) => fought(A).map((x) => x.dead).sort((a, b) => b - a);
  const top = (d) => sum(d.slice(0, Math.max(1, Math.round(d.length / 5)))) / Math.max(1, sum(d)), at = (a, f) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
  const first = (A) => A.flatMap((w) => w.wars.map((x) => x.marches[0]).filter((m) => m && m.n && m.fit > 5).map((m) => m.n / m.fit)), later = (A) => A.flatMap((w) => w.wars.flatMap((x) => x.marches.slice(1)).filter((m) => m.n && m.fit > 5).map((m) => m.n / m.fit));
  const mean = (a) => sum(a) / a.length, small = (A) => { const f = first(A); return f.filter((x) => x < 0.2).length / f.length; };
  const LINES = [
    ['deadliest fifth of the wars, share of the lives', (A) => top(dead(A)), pc], ['wars that came to a battle, a world in 100 years', (A) => (100 * fought(A).length) / sum(A.map((w) => w.years)), n1],
    ['lives a war', (A) => mean(dead(A)), n1], ['first call: share of those fit who went, mean', (A) => mean(first(A)), pc], ['first call: calls where under a fifth went', small, pc], ['later calls: share who went, mean', (A) => mean(later(A)), pc],
    ['battles a war', (A) => mean(fought(A).map((x) => x.battles)), n2], ['wars of one battle', (A) => { const f = fought(A); return f.filter((x) => x.battles === 1).length / f.length; }, pc],
    ['dead in war, per 1,000 people a year', (A) => (1000 * sum(dead(A)) * 48) / sum(A.map((w) => w.days)), n2], ['all deaths, per 1,000 people a year', (A) => (1000 * 48 * sum(A.map((w) => w.died))) / sum(A.map((w) => w.days)), n1],
    ['hungry on a given day', (A) => sum(A.map((w) => w.hungry)) / sum(A.map((w) => w.days)), (x) => (100 * x).toFixed(2) + '%'],
  ];
  const base = W.filter((w) => w.variant === 'base');
  for (const v of Object.keys(VARIANTS)) {
    const A = W.filter((w) => w.variant === v); if (!A.length) continue;
    const d = dead(A), f = first(A), all = sum(A.map((w) => w.wars.length)), none = sum(A.map((w) => w.wars.filter((x) => x.end >= 0 && !x.battles).length));
    console.log(`\n${v.toUpperCase()} ${JSON.stringify(VARIANTS[v])}: ${A.length} worlds, ${all} wars called, ${none} without a battle, ${d.length} fought. Dead in them, a tenth / half / nine tenths / most: ${[0.1, 0.5, 0.9].map((x) => at(d, x)).join(' / ')} / ${d[0]}`);
    if (f.length) console.log(`  share who answered a first call, by tenths of calls: ${[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((x) => pc(at(f, x))).join(' ')}`);
    const M = A.flatMap((w) => w.wars.map((x) => x.marches[0]).filter((m) => m?.would && m.fit > 5));
    if (M.length) console.log(`  had everybody been asked at the same first calls, share who would have gone, mean and calls with under a fifth, by CALL.line: ${LINE.map((l, i) => `${l}: ${pc(mean(M.map((m) => m.would[i] / m.fit)))}, ${pc(M.filter((m) => m.would[i] / m.fit < 0.2).length / M.length)}`).join('; ')}`);
    if (M.length && M[0].lone) console.log(`  the same with friends worth nothing: ${LINE.map((l, i) => `${l}: ${pc(mean(M.map((m) => m.lone[i] / m.fit)))}, ${pc(M.filter((m) => m.lone[i] / m.fit < 0.2).length / M.length)}`).join('; ')}`);
    const P = v === 'base' ? [] : base.map((o) => [o, A.find((w) => w.seed === o.seed)]).filter((p) => p[1]);
    for (const [name, g, show] of LINES) {
      const x = g(A); let more = '';
      if (P.length > 1) { const [a, b] = [0, 1].map((k) => g(P.map((p) => p[k]))); more = `   against base ${b >= a ? '+' : ''}${show(b - a)} ${spread(P.length, (i) => g(i.map((j) => P[j][1])) - g(i.map((j) => P[j][0])), show)}`; }
      console.log(`  ${name.padEnd(50)} ${Number.isFinite(x) ? show(x) : 'none'} ${spread(A.length, (i) => g(i.map((j) => A[j])), show)}${more}`);
    }
  }
}

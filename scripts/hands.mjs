// Whose hands put up a house: does what docs/hands.md expects come out?
//   node scripts/hands.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/hands.mjs report <out*.json>
// Nothing in the project is changed: variants are the rules' own switches. Numbers in brackets are the expectations in docs/hands.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48, DAY = 144, SHIFT = 48;
const FIVE = { seen: false, stay: false, help: false, spare: false, stalls: false };
const VARIANTS = { base: {}, old: FIVE, nostay: { stay: false }, nohelp: { help: false }, nospare: { spare: false }, nostalls: { stalls: false } };
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant = 'base'] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { RULES } = await from('rules'), { Realm } = await from('realm');
  Object.assign(RULES.WORKS, VARIANTS[variant]);
  const began = Date.now(), R = new Realm({ seed, towns, population }), first = R.towns.length;
  const S = { heads: 0, hungry: 0, camps: [], gifts: [], turns: [], towns: [] }, open = new Map(), heard = new Set();
  let today = [];
  R.step(); // from here on every look is just after midnight, when the day's turns have been handed out
  const look = () => {
    // yesterday's work: a turn counts down while somebody is at it, and its owner may have let go of it since
    for (const x of today) x.camp[x.t.for === undefined ? 'own' : 'help'] += (x.n - x.t.n) / SHIFT;
    today = [];
    R.towns.forEach((T, w) => {
      const f = (S.towns[w] ??= { fresh: w >= first, day: R.day, settlers: T.living.length, starved: 0, market: null, frames: [] }), B = T.world.buildings;
      if (!heard.has(T)) {
        heard.add(T);
        const log = T.log.bind(T), home = (id) => (T.people[id].homeId >= 0 ? B[T.people[id].homeId].residents.slice() : [id]);
        T.log = (p, k, e) => { if (k === 'lent' || k === 'lent_dry') S.gifts.push([R.day, w, home(p.id), home(e.o)]); return log(p, k, e); };
      }
      if (R.ruined[w]) return;
      for (const p of T.living) if (p.alive) { S.heads++; if (p.starving) S.hungry++; }
      if (f.fresh && f.market === null && !B.some((b) => b.type === 'market' && b.stalls)) f.market = R.day - f.day;
      if (R.day % YEAR === 0) { const H = T.world.byType.house; f.frames.push(+(H.filter((h) => h.made >= 1).length / Math.max(1, H.length)).toFixed(4)); }
      for (const b of B) {
        const work = b.work;
        if (b.type !== 'house' || work?.is !== 'new' || !b.residents.length || open.has(work)) continue;
        // a family moves onto its plot
        const us = b.residents.map((id) => T.people[id]), hands = us.filter((q) => T.age(q) >= 14 && T.age(q) <= 68).length, like = new Set();
        for (const q of us) if (T.age(q) >= 16) for (const [id, r] of q.rels) if (r.fam >= 0.1 && r.aff > 0.25 && T.people[id].alive && !us.includes(T.people[id])) like.add(id);
        const came = Math.max(...us.map((q) => q.cameDay));
        open.set(work, { b, T, c: { w, fresh: w >= first, start: R.day, hands, like: like.size, new: came > 0 && R.day - came < 2 * YEAR, own: 0, help: 0, wage: 0, gave: 0, end: null } });
      }
      for (const [work, x] of open) if (x.T === T) {
        const { b, c } = x;
        if (b.work !== work) { // the roof is on, or they have given up
          open.delete(work);
          if (!b.work && !b.ruin && !b.gone) { c.end = R.day; if (work.own) S.camps.push(c); }
          continue;
        }
        for (const id of b.residents) {
          const q = T.people[id], job = q.jobId >= 0 ? B[q.jobId] : null;
          if (!job || q.away || T.day % 6 === (job.restDay >= 0 ? job.restDay : q.id % 6)) continue;
          c.wage++; if (q.turn && q.turn.for === undefined && q.turn.b === b.id) c.gave++;
        }
      }
      for (const p of T.living) if (p.turn) { const x = [...open.values()].find((y) => y.T === T && y.b.id === p.turn.b); if (x) today.push({ camp: x.c, t: p.turn, n: p.turn.n }); }
    });
  };
  look();
  for (let d = 0; d < years * YEAR; d++) { for (let i = 0; i < DAY; i++) R.step(); look(); }
  S.towns.forEach((f, w) => { f.starved = R.towns[w].people.filter((p) => p.gone === 'dead' && p.cause === 'starvation' && p.endDay - f.day <= YEAR).length; f.seen = R.day - f.day; });
  const deaths = R.towns.reduce((a, T) => a + T.totals.deaths, 0);
  writeFileSync(out, JSON.stringify({ seed, variant, years, seconds: (Date.now() - began) / 1000, deaths, day: R.day, ...S }));
} else if (mode === 'report') {
  const ALL = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const sum = (a) => a.reduce((x, y) => x + y, 0), avg = (a) => sum(a) / a.length, pc = (x) => (100 * x).toFixed(1) + '%', n2 = (x) => x.toFixed(2);
  const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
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
  const camps = (W, f = () => true) => W.flatMap((w) => w.camps.filter(f)), old = (c) => !c.fresh, fresh = (c) => c.fresh;
  const helped = (f) => (W) => { const C = camps(W, f), h = sum(C.map((c) => c.help)); return h / (h + sum(C.map((c) => c.own))); };
  /** Days until the roof is on, as a share of what families with as many hands take, for the third with most friends against the third with fewest. */
  const liked = (W) => {
    const by = [[], [], []]; // the thirds
    for (const n of [1, 2, 3]) {
      const C = camps(W, (c) => Math.min(3, Math.max(1, c.hands)) === n).sort((a, b) => a.like - b.like), usual = avg(C.map((c) => c.end - c.start));
      C.forEach((c, k) => by[Math.floor((3 * k) / C.length)].push((c.end - c.start) / usual));
    }
    return avg(by[2]) / avg(by[0]);
  };
  /** A turn is returned when somebody of the house that was helped later works for the house that helped. Each return counts once. */
  const tallied = new WeakMap(); // counted once a world: the ranges draw the same worlds a thousand times
  const tally = (w) => {
    let m = tallied.get(w);
    if (m) return m;
    let given = 0, back = 0;
    const used = new Set();
    w.gifts.forEach(([d, t, g, r], i) => {
      if (d + 4 * YEAR > w.day) return;
      given++;
      const k = w.gifts.findIndex(([e, u, h, s], j) => j > i && !used.has(j) && u === t && e <= d + 4 * YEAR && h.some((x) => r.includes(x)) && s.some((x) => g.includes(x)));
      if (k >= 0) { used.add(k); back++; }
    });
    tallied.set(w, (m = [given, back]));
    return m;
  };
  const returned = (W) => { let given = 0, back = 0; for (const w of W) { const [g, b] = tally(w); given += g; back += b; } return back / given; };
  /** Years from a third of the houses with frames to two thirds, for towns that began near a third and got there. */
  const climb = (F) => { const a = F.findIndex((x) => x >= 1 / 3), b = F.findIndex((x) => x >= 2 / 3); return a < 0 || F[0] > 0.45 ? null : { a, b, rate: (F[F.length - 1] - F[a]) / Math.max(1, F.length - 1 - a) }; };
  const villages = (W) => W.flatMap((w) => w.towns.filter((t) => !t.fresh).map((t) => climb(t.frames)).filter(Boolean));
  const founded = (W) => W.flatMap((w) => w.towns.filter((t) => t.fresh && t.seen >= YEAR));
  const starved = (W) => sum(founded(W).map((t) => t.starved)) / sum(founded(W).map((t) => t.settlers));
  for (const v of Object.keys(VARIANTS)) {
    const A = ALL.filter((w) => w.variant === v);
    if (!A.length) continue;
    console.log(`\n${v}: ${A.length} worlds of ${A[0].years} years, ${camps(A).length} houses put up by those who live in them, ${camps(A, fresh).length} of them in new towns, ${founded(A).length} new towns`);
    line('[1] of their working days a family in a tent gives to the house', A, (W) => sum(camps(W).map((c) => c.gave)) / sum(camps(W).map((c) => c.wage)), pc, 0.15, 0.5);
    line('[2] of the work on it done by neighbours, old towns', A, helped(old), pc, 0.1, 0.3);
    line('                                       new towns', A, helped(fresh), pc, 0.1, 0.3, 'the page expects this one to fail');
    line('[3] time to a roof, most friends against fewest, as many hands', A, liked, n2, -Infinity, 0.9);
    line("[4] neighbours' days a house, newcomers against others, old towns", A, (W) => avg(camps(W, (c) => old(c) && c.new).map((c) => c.help)) / avg(camps(W, (c) => old(c) && !c.new).map((c) => c.help)), n2, -Infinity, 2 / 3);
    line('[5] turns given back within four years', A, returned, pc, 0.2, 0.5, `${sum(A.map((w) => w.gifts.length))} turns given, those of the last four years are not judged`);
    const C = villages(A), done = C.filter((c) => c.b >= 0);
    line('[6] frames gained by a village in a year, share of its houses', A, (W) => avg(villages(W).map((c) => c.rate)), (x) => (100 * x).toFixed(2) + '%', 1 / 3 / 80, 1 / 3 / 30, `from a third to two thirds: ${done.length} of ${C.length} villages got there${done.length ? `, in ${median(done.map((c) => c.b - c.a))} years (middle one)` : ''}; the range is 80 and 30 years as a speed`);
    line('[7] settlers who starve in the first year', A, starved, pc);
    line('[8] new towns whose market stands within a year', A, (W) => { const F = founded(W); return F.filter((t) => t.market !== null && t.market <= YEAR).length / F.length; }, pc, 0.8, 1);
    line('    deaths a thousand and year', A, (W) => (1000 * YEAR * sum(W.map((w) => w.deaths))) / sum(W.map((w) => w.heads)), n2);
    line('    share of days gone hungry', A, (W) => sum(W.map((w) => w.hungry)) / sum(W.map((w) => w.heads)), pc);
    console.log(`  ${avg(A.map((w) => w.seconds)).toFixed(0)} seconds a world`);
  }
  // the same seeds with and without
  const pairs = (v) => ALL.filter((w) => w.variant === 'base').map((w) => [w, ALL.find((x) => x.variant === v && x.seed === w.seed)]).filter((p) => p[1]);
  const less = (f) => (P) => f(P.map((p) => p[0])) - f(P.map((p) => p[1]));
  for (const v of ['nostay', 'old']) if (pairs(v).length) {
    console.log(`\nbase less ${v}, ${pairs(v).length} worlds of the same seeds`);
    line('[7] settlers who starve in the first year', pairs(v), less(starved), pc, v === 'nostay' ? -0.02 : undefined, 0.02);
    line('    share of days gone hungry', pairs(v), less((W) => sum(W.map((w) => w.hungry)) / sum(W.map((w) => w.heads))), (x) => (100 * x).toFixed(2) + '%');
  }
} else console.log('see the top of this file');

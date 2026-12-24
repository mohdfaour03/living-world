// People choose by what they have learned: what does that do to a town, against the old scoring of what to do next?
//   node scripts/lore.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/lore.mjs report <out*.json>
//   node scripts/lore.mjs count [write]            the numbers of docs/by-hand.md, counted again from the code
//   node scripts/lore.mjs count mind.ts:661-840    how many numbers are typed on some lines, or in "lore.ts HEAD", "deeds.ts begin()"
// Variants are the switches of LORE in src/sim/deeds.ts and the two strengths of the head. Numbers in brackets are the expectations in docs/lore.md.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const YEAR = 48, HOUR = 6; // days in a year, ticks in an hour (types.ts)
const ON = { watch: true, choose: true };
const VARIANTS = {
  old: {}, // every switch off: the scoring in decide()
  watch: { lore: { watch: true } }, // heads fill, nobody chooses by them: has to equal old
  choose: { lore: ON }, // people choose by the head after three years of watching
  nogates: { lore: { ...ON, gates: false } }, // without the old order for the hungry who cannot pay
  half: { lore: { ...ON, share: 0.5 } }, // half the people of every town choose, half follow the old rules
  from1: { lore: { ...ON, from: 1.5 } }, from6: { lore: { ...ON, from: 6 } }, // watching for one and a half and for six years
  trieshalf: { lore: ON, head: { tries: 0.5 } }, triesdouble: { lore: ON, head: { tries: 2 } }, // how often people try something new
  heedhalf: { lore: ON, head: { heed: 0.5 } }, heeddouble: { lore: ON, head: { heed: 2 } }, // how much a telling counts
  oldcatch: { halve: 8 }, choosecatch: { lore: ON, halve: 8 }, // from year 8 a thief is caught half as often
};
const AFTER = 5; // years after the change in year 8 over which thefts are compared [5]
const LAST = 5; // the last years of a run, over which towns and people are compared [6] [7]
const [mode, ...rest] = process.argv.slice(2);

// A way is five things; its number differs from run to run, so everything is added up under the things themselves.
const keyOf = (w) => `${w.deed}/${w.what}/${w.with}/${w.part}`;
// What the towns call their deeds, things, places, needs and parts of the day (deeds.ts). Without them the report prints the numbers.
const wordsOf = (deeds) => ({ deed: deeds?.DEED_NAME, kind: deeds?.KIND_NAME, need: deeds?.NEED_NAME, part: deeds?.PART_NAME });

if (mode === 'run') {
  const [out, seed, variant = 'choose'] = rest, [years, towns, population] = (rest[3] ?? '20,5,150').split(',').map(Number);
  const V = VARIANTS[variant];
  if (!V) throw new Error(`no such variant: ${variant}`);
  const { Realm } = await import('../src/sim/realm.ts'), { analyse } = await import('../src/sim/patterns.ts');
  // The old rules can be measured on a tree that has no head yet. Every other variant needs both files.
  let deeds = null, lore = null;
  try { deeds = await import('../src/sim/deeds.ts'); lore = await import('../src/sim/lore.ts'); } catch (e) {
    if (variant !== 'old') throw new Error(`the variant ${variant} needs src/sim/deeds.ts and src/sim/lore.ts: ${e.message}`);
  }
  if (deeds) Object.assign(deeds.LORE, V.lore);
  if (lore) for (const k in V.head) lore.HEAD[k] *= V.head[k];
  // Where only a share of the people choose [3]: somebody is of that share once the towns have let them choose, and of the others when
  // they have been grown and in town for longer than anybody watches and still follow the old rules. Until then they are not counted.
  const chooses = deeds && deeds.LORE.share < 1 && typeof deeds.chooser === 'function' ? deeds.chooser : null;
  const since = new Map(), picked = new Set(), watching = (deeds?.LORE.from ?? 0) * YEAR;

  const ways = {}, groups = new Map(), mine = new Map(); // what ways brought: all adults; adults of one town and trade; each adult
  const tradeOf = (sim, p) => (p.jobId >= 0 ? sim.world.buildings[p.jobId].type : 'none');
  const add = (t, o, v) => { t.n++; t.came += o.came; t.ticks += o.ticks; t.pays += v; };
  const blank = () => ({ n: 0, came: 0, ticks: 0, pays: 0 });
  let day = 0;
  if (deeds) deeds.TRACE.ended = (sim, p, way, o) => {
    if (sim.age(p) < 16) return;
    const k = keyOf(lore.way(way)), v = p.head ? lore.pays(p.head, o) : 0; // without levels: at the relief they are used to, the same yardstick as a belief
    add((ways[k] ??= blank()), o, v);
    if (day < (years - LAST) * YEAR) return;
    const g = `${sim.idx}|${tradeOf(sim, p)}`;
    if (!groups.has(g)) groups.set(g, {});
    add((groups.get(g)[k] ??= blank()), o, v);
    if (!mine.has(p.key)) mine.set(p.key, {});
    add((mine.get(p.key)[k] ??= blank()), o, v);
  };

  const R = new Realm({ seed, towns, population }), rows = [], hours = {}, late = {};
  const s = { heads: 0, hungry: 0, adultHours: 0, chooserDays: 0, chooserHungry: 0, otherDays: 0, otherHungry: 0 };
  const sum = (f) => R.towns.reduce((a, T) => a + f(T), 0);
  const t0 = performance.now(); // the clock times the run and never enters the world
  for (day = 0; day < years * YEAR; day++) {
    if (V.halve && day === (V.halve - 1) * YEAR) deeds.LORE.catch = 0.5;
    for (let i = 0; i < 144; i++) {
      R.step();
      if (i % HOUR) continue;
      // once an hour: what every grown person is doing. This works under the old rules too, where no way ever ends.
      for (const T of R.towns) for (const p of T.living) {
        if (T.age(p) < 16) continue;
        s.adultHours++; hours[p.act.kind] = (hours[p.act.kind] ?? 0) + 1;
        if (day >= (years - LAST) * YEAR) { const l = (late[T.idx] ??= { adult: 0, work: 0 }); l.adult++; if (p.act.kind === 'work') l.work++; }
      }
    }
    for (const T of R.towns) {
      s.heads += T.living.length;
      for (const p of T.living) {
        if (p.starving) s.hungry++;
        if (!chooses || T.age(p) < 16) continue;
        const id = `${T.idx}:${p.key}`;
        if (!since.has(id)) since.set(id, day);
        if (chooses(T, p)) picked.add(id);
        if (picked.has(id)) { s.chooserDays++; if (p.starving) s.chooserHungry++; } else if (day - since.get(id) > watching) { s.otherDays++; if (p.starving) s.otherHungry++; }
      }
    }
    if (day % YEAR === YEAR - 1) rows.push({ y: (day + 1) / YEAR, heads: s.heads, hungry: s.hungry, deaths: sum((T) => T.totals.deaths), thefts: sum((T) => T.totals.thefts) });
  }
  const seconds = (performance.now() - t0) / 1000 / years;

  // which of the 14 pattern checks hold, town by town (towns under 60 people are too small to say)
  const checks = R.towns.filter((T) => T.living.length >= 60).map((T) => Object.fromEntries(analyse(T).map((p) => [p.id, p.verdict])));

  // What people believe at the end, and who holds as bad a way that pays others like them better than what they do [6].
  // "What they do" is the way they did most often over the last years for one deed and one thing, such as buying bread. Another way of
  // that deed and thing, at another place or in another part of the day, is "held as bad" when they know it and believe it pays less by
  // the hour. It "pays others like them better" when people of their town and trade, they themselves left out, got more from it by the
  // hour than this person got from their own way. Five doings at least on each side. A handful of doings differ by chance, so the count
  // is also made where the others got a quarter more, and twice as much (GUESSES; the plan names no margin). The last count sets any way
  // begun in the same part of the day beside what they did most in that part, which compares sleeping with buying.
  const believed = {}, wrong = { adults: 0, hold: 0, quarter: 0, twice: 0, loose: 0 };
  const rate = (t) => (t.pays / Math.max(1, t.ticks)) * HOUR;
  if (lore) for (const T of R.towns) for (const p of T.living) {
    if (T.age(p) < 16 || !p.head) continue;
    const list = lore.list(p.head), own = mine.get(p.key) ?? {}, group = groups.get(`${T.idx}|${tradeOf(T, p)}`) ?? {};
    for (const r of list) { const b = (believed[keyOf(r)] ??= { n: 0, pays: 0, ticks: 0, sure: 0 }); b.n++; b.pays += r.pays; b.ticks += r.ticks; b.sure += r.sure; }
    const misled = (like, by = 1) => {
      const usual = {};
      for (const r of list) { const o = own[keyOf(r)]; if (o && o.n >= 5 && (!usual[like(r)] || o.n > own[keyOf(usual[like(r)])].n)) usual[like(r)] = r; }
      return list.some((r) => {
        const u = usual[like(r)], k = keyOf(r), g = group[k], o = own[k];
        if (!u || u === r || !g || rate(r) >= rate(u)) return false;
        const others = { pays: g.pays - (o?.pays ?? 0), ticks: g.ticks - (o?.ticks ?? 0) };
        const theirs = rate(own[keyOf(u)]);
        return g.n - (o?.n ?? 0) >= 5 && rate(others) - theirs > (by - 1) * Math.abs(theirs);
      });
    };
    if (!list.some((r) => own[keyOf(r)]?.n >= 5)) continue;
    wrong.adults++;
    const same = (r) => `${r.deed}/${r.what}`;
    if (misled(same)) wrong.hold++;
    if (misled(same, 1.25)) wrong.quarter++;
    if (misled(same, 2)) wrong.twice++;
    if (misled((r) => r.part)) wrong.loose++;
  }
  writeFileSync(out, JSON.stringify({ seed, variant, years, towns: R.towns.length, s, rows, hours, late, seconds, checks, ways, believed, wrong, words: wordsOf(deeds), split: !!chooses }));
} else if (mode === 'report') {
  const runs = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const of = (v) => runs.filter((r) => r.variant === v), avg = (x) => x.reduce((a, b) => a + b, 0) / x.length;
  const line = (name, xs, d = 3) => {
    const x = xs.filter(Number.isFinite), n = x.length, m = avg(x);
    const e = 1.96 * Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, n - 1) / n);
    console.log(`  ${name.padEnd(78)} ${n ? m.toFixed(d) : 'no worlds'}${n > 1 ? ` (${(m - e).toFixed(d)} to ${(m + e).toFixed(d)})` : ''}`);
  };
  // One variant against another on the same worlds: both sums are taken over the worlds both have, and the 95% range comes from drawing
  // whole worlds again, 1,000 times, with dice of this script's own.
  let state = 20261224;
  const dice = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const against = (name, a, b, top, bottom = () => 1) => {
    const B = new Map(of(b).map((r) => [r.seed, r])), P = of(a).filter((r) => B.has(r.seed)).map((r) => [r, B.get(r.seed)]);
    const ratio = (Q) => (Q.reduce((x, q) => x + top(q[0]), 0) / Q.reduce((x, q) => x + bottom(q[0]), 0)) / (Q.reduce((x, q) => x + top(q[1]), 0) / Q.reduce((x, q) => x + bottom(q[1]), 0));
    if (!P.length) return;
    const draws = Array.from({ length: 1000 }, () => ratio(P.map(() => P[Math.floor(dice() * P.length)]))).filter(Number.isFinite).sort((x, y) => x - y);
    console.log(`  ${name.padEnd(78)} ${ratio(P).toFixed(2)} times${P.length > 1 ? ` (${draws[Math.floor(draws.length * 0.025)]?.toFixed(2)} to ${draws[Math.floor(draws.length * 0.975)]?.toFixed(2)})` : ''}, ${P.length} worlds`);
  };
  const span = (r, k, from, to) => (r.rows.find((q) => q.y === to)?.[k] ?? NaN) - (from ? r.rows.find((q) => q.y === from)?.[k] ?? NaN : 0);
  const sd = (x) => Math.sqrt(x.reduce((a, b) => a + (b - avg(x)) ** 2, 0) / Math.max(1, x.length - 1));
  const worked = (r) => Object.values(r.late).filter((l) => l.adult > 0).map((l) => (24 * l.work) / l.adult); // hours of work in a grown person's day, town by town
  const W = runs.find((r) => r.words?.deed)?.words ?? {};
  const word = (k) => { const [d, what, wth, part] = k.split('/').map(Number), n = (x) => (x < 0 ? (W.need?.[-1 - x] ?? `need ${-1 - x}`) : (W.kind?.[x] || `thing ${x}`)); return [W.deed?.[d] ?? `deed ${d}`, what ? n(what) : '', n(wth), W.part?.[part] ?? `part ${part}`].filter(Boolean).join(' · '); };
  const held = (G, id) => { const v = G.flatMap((r) => r.checks.map((c) => c[id])).filter((x) => x && x !== 'wait'); return v.length ? v.filter((x) => x === 'match').length / v.length : NaN; };
  const ids = [...new Set(runs.flatMap((r) => r.checks.flatMap((c) => Object.keys(c))))];

  for (const v of Object.keys(VARIANTS)) {
    const G = of(v);
    if (!G.length) continue;
    console.log(`${v}: ${G.length} worlds of ${G[0].years} years, 95% range over worlds`);
    line('[1] deaths a thousand people and year', G.map((r) => (1000 * YEAR * span(r, 'deaths', 0, r.years)) / r.s.heads), 2);
    line('[2] share of people starving on a day', G.map((r) => r.s.hungry / r.s.heads), 4);
    if (G.some((r) => r.split)) { line('[3] share of days gone hungry, grown people who choose', G.map((r) => r.s.chooserHungry / r.s.chooserDays), 4); line('    and those of the same towns who follow the old rules', G.map((r) => r.s.otherHungry / r.s.otherDays), 4); }
    line('[4] seconds for a simulated year', G.map((r) => r.seconds), 2);
    line('[5] thefts a thousand people and year', G.map((r) => (1000 * YEAR * span(r, 'thefts', 0, r.years)) / r.s.heads), 2);
    if (G.some((r) => r.wrong.adults)) { line('[6] share of adults who hold as bad a way that pays others like them better', G.map((r) => r.wrong.hold / r.wrong.adults)); line('    where it paid the others a quarter more at least', G.map((r) => r.wrong.quarter / r.wrong.adults)); line('    where it paid the others twice as much at least', G.map((r) => r.wrong.twice / r.wrong.adults)); line('    with any way of that part of the day set beside what they do', G.map((r) => r.wrong.loose / r.wrong.adults)); }
    line(`[7] hours of work in a grown person's day, last ${LAST} years`, G.map((r) => avg(worked(r))), 2);
    line('    spread of that between the towns of a world', G.map((r) => sd(worked(r))), 2);
    line('[8] hours begging in a grown person\'s day', G.map((r) => (24 * (r.hours.beg ?? 0)) / r.s.adultHours), 4);
    line('[9] pattern checks that hold in a town, of 14', G.map((r) => avg(r.checks.map((c) => Object.values(c).filter((x) => x === 'match').length))), 2);
    const all = G.reduce((a, r) => a + r.s.adultHours, 0), kinds = [...new Set(G.flatMap((r) => Object.keys(r.hours)))].sort((a, b) => G.reduce((x, r) => x + (r.hours[b] ?? 0) - (r.hours[a] ?? 0), 0));
    console.log(`  hours of a grown person's day by kind of doing: ${kinds.map((k) => `${k} ${((24 * G.reduce((x, r) => x + (r.hours[k] ?? 0), 0)) / all).toFixed(2)}`).join(', ')}`);
    // the ways that paid best by the hour, with what those who know them believe they pay; a way done fewer than 50 times says nothing
    const done = {}, think = {};
    for (const r of G) {
      for (const [k, t] of Object.entries(r.ways)) { const d = (done[k] ??= { n: 0, ticks: 0, pays: 0 }); d.n += t.n; d.ticks += t.ticks; d.pays += t.pays; }
      for (const [k, t] of Object.entries(r.believed)) { const d = (think[k] ??= { n: 0, ticks: 0, pays: 0 }); d.n += t.n; d.ticks += t.ticks; d.pays += t.pays; }
    }
    const best = Object.entries(done).filter(([, d]) => d.n >= 50 && d.ticks > 0).sort((a, b) => b[1].pays / b[1].ticks - a[1].pays / a[1].ticks).slice(0, 10);
    if (best.length) console.log('  the ten ways that paid best by the hour: what they paid, what people believe they pay, how often done, how many know them');
    for (const [k, d] of best) { const t = think[k]; console.log(`    ${word(k).padEnd(56)} ${((HOUR * d.pays) / d.ticks).toFixed(4).padStart(9)} ${(t ? (HOUR * t.pays) / Math.max(1, t.ticks) : NaN).toFixed(4).padStart(9)} ${String(d.n).padStart(8)} ${String(t?.n ?? 0).padStart(7)}`); }
    // [8] is begging among the three deeds that paid best by the hour, world by world? Only where the towns give their deeds names.
    const beg = W.deed?.indexOf('beg') ?? -1;
    if (beg >= 0 && G.some((r) => Object.keys(r.ways).length)) {
      line('[8] worlds in which begging is among the three best-paid deeds', G.map((r) => {
        const by = {};
        for (const [k, t] of Object.entries(r.ways)) { const d = (by[k.split('/')[0]] ??= { ticks: 0, pays: 0 }); d.ticks += t.ticks; d.pays += t.pays; }
        return Object.entries(by).filter(([, d]) => d.ticks > 0).sort((a, b) => b[1].pays / b[1].ticks - a[1].pays / a[1].ticks).slice(0, 3).some(([d]) => +d === beg) ? 1 : 0;
      }), 2);
    }
  }
  console.log('against the old rules, and against the same worlds left alone, on the worlds both have:');
  for (const v of Object.keys(VARIANTS)) {
    if (v === 'old' || !of(v).length) continue;
    against(`[1] deaths, ${v} against old (choosing: 0.85 to 1.3)`, v, 'old', (r) => span(r, 'deaths', 0, r.years), (r) => r.s.heads);
    against(`[2] share starving, ${v} against old (choosing: under 2)`, v, 'old', (r) => r.s.hungry, (r) => r.s.heads);
    against(`[4] seconds a year, ${v} against old (choosing: 0.9 to 1.3)`, v, 'old', (r) => r.seconds);
    against(`[7] spread of hours worked between towns, ${v} against old (choosing: 1.5 or more)`, v, 'old', (r) => sd(worked(r)));
    against(`[8] hours begging, ${v} against old (without the conditions: 5 or more)`, v, 'old', (r) => r.hours.beg ?? 0, (r) => r.s.adultHours);
    const lost = ids.filter((id) => held(of('old'), id) >= 0.5 && !(held(of(v), id) >= 0.5));
    console.log(`  [9] ${v}: checks that held in half the towns under the old rules and no longer do (choosing: 3 at most): ${lost.length ? lost.join(', ') : 'none'}; mood follows the clock in ${(100 * held(of(v), 'mood-clock')).toFixed(0)}% of towns`);
  }
  if (of('half').some((r) => r.split)) {
    const H = of('half'), tot = (k) => H.reduce((a, r) => a + r.s[k], 0), draw = () => { const D = H.map(() => H[Math.floor(dice() * H.length)]), t = (k) => D.reduce((a, r) => a + r.s[k], 0); return t('chooserHungry') / t('chooserDays') / (t('otherHungry') / t('otherDays')); };
    const draws = Array.from({ length: 1000 }, draw).filter(Number.isFinite).sort((x, y) => x - y);
    console.log(`  ${'[3] days gone hungry, those who choose against the others of their towns (0.7 to 1.5)'.padEnd(78)} ${tot('otherHungry') ? `${(tot('chooserHungry') / tot('chooserDays') / (tot('otherHungry') / tot('otherDays'))).toFixed(2)} times` : `${tot('chooserHungry')} days against none`}${H.length > 1 && draws.length ? ` (${draws[Math.floor(draws.length * 0.025)].toFixed(2)} to ${draws[Math.floor(draws.length * 0.975)].toFixed(2)})` : ''}, ${H.length} worlds`);
  }
  const after = (r) => span(r, 'thefts', VARIANTS.choosecatch.halve - 1, Math.min(r.years, VARIANTS.choosecatch.halve - 1 + AFTER)), lived = (r) => span(r, 'heads', VARIANTS.choosecatch.halve - 1, Math.min(r.years, VARIANTS.choosecatch.halve - 1 + AFTER));
  against(`[5] thefts in the ${AFTER} years after a thief is caught half as often, choosing (1.2 to 3)`, 'choosecatch', 'choose', after, lived);
  against(`[5] the same under the old rules (0.9 to 1.15)`, 'oldcatch', 'old', after, lived);
  const same = of('watch').filter((r) => of('old').some((o) => o.seed === r.seed && JSON.stringify(o.rows) === JSON.stringify(r.rows))).length;
  if (of('watch').length) console.log(`  watching only gave the same deaths, thefts and hungry days as the old rules, year by year, in ${same} of ${of('watch').length} worlds (has to be all)`);
} else if (mode === 'count') {
  // The page docs/by-hand.md names the lines each hand-written thing stands on. This counts the numbers typed on those lines.
  // A number is anything written in digits in the code, comments and quoted text left out, except 0 and 1 and except a whole number that
  // only picks a place in a list (in square brackets after a name). Lines are those of the commit the page was written against.
  const AT = '59f5e82', root = fileURLToPath(new URL('..', import.meta.url)), page = new URL('../docs/by-hand.md', import.meta.url);
  const texts = new Map(), also = process.env.LORE_ALSO; // another copy of the project, for a file of this round that is not in this tree yet
  const pathOf = (name) => (name.includes('/') ? [name] : [`src/sim/${name}`, `src/ui/${name}`, `src/${name}`, `scripts/${name}`]);
  const read = (name) => {
    if (texts.has(name)) return texts.get(name);
    let text = null;
    for (const p of pathOf(name)) {
      try { text = execFileSync('git', ['show', `${AT}:${p}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }); break; } catch { /* not in that commit: a file of this round, read as it stands */ }
      if (existsSync(root + p)) { text = readFileSync(root + p, 'utf8'); break; }
    }
    for (const p of also ? pathOf(name) : []) if (text === null && existsSync(`${also}/${p}`)) text = readFileSync(`${also}/${p}`, 'utf8');
    texts.set(name, text === null ? null : bare(text));
    return texts.get(name);
  };
  // the code of a file with comments and quoted text blanked out, line for line
  const bare = (text) => {
    let out = '', q = '';
    for (let i = 0; i < text.length; i++) {
      const c = text[i], d = text[i + 1];
      if (c === '\n') { out += c; if (q === '//' || q === "'" || q === '"') q = ''; continue; }
      if (q === '//') out += ' ';
      else if (q === '/*') { out += ' '; if (c === '*' && d === '/') { out += ' '; i++; q = ''; } }
      else if (q) { out += ' '; if (c === '\\') { out += ' '; i++; } else if (c === q) q = ''; }
      else if (c === '/' && (d === '/' || d === '*')) { q = c + d; out += '  '; i++; }
      else if (c === "'" || c === '"' || c === '`') { q = c; out += ' '; }
      else out += c;
    }
    return out.split('\n');
  };
  const numbersOn = (line) => {
    const found = [];
    for (const m of line.matchAll(/(?<![\w$.])(?:0x[0-9a-f]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?)(?![\w$])/gi)) {
      if (+m[0] === 0 || +m[0] === 1) continue;
      const before = line.slice(0, m.index).trimEnd(), behind = line.slice(m.index + m[0].length).trimStart();
      if (/[\w$)\]]\[$/.test(before) && behind.startsWith(']') && /^\d+$/.test(m[0])) continue; // a place in a list
      found.push(m[0]);
    }
    return found;
  };
  // where a name is declared in a file, to the end of that declaration: for files of this round, whose lines still move
  const named = (lines, name) => {
    const a = lines.findIndex((l) => new RegExp(`^\\s*(?:export\\s+)?(?:(?:const|let|function|class|interface|type)\\s+${name}\\b|(?:(?:private|public|static|async|get|set)\\s+)*${name}\\s*\\([^;]*\\{\\s*$)`).test(l));
    if (a < 0) return null;
    let depth = 0;
    for (let i = a; i < lines.length; i++) for (const c of lines[i]) {
      if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) { depth--; if (depth === 0 && c === '}') return [a + 1, i + 1]; }
      else if (c === ';' && depth === 0) return [a + 1, i + 1];
    }
    return [a + 1, lines.length];
  };
  // "mind.ts:686-694 and 700-783, decide(); sim.ts:909 payroll()" gives lines of two files. What stands in brackets is a remark.
  const spansOf = (where) => {
    const spans = [], miss = [];
    let file = null, lined = false, names = [];
    const close = () => {
      if (file && !lined) for (const n of names) {
        const lines = read(file), [name, prop] = n.split('.');
        let at = n === 'whole' ? [1, lines.length] : named(lines, name);
        if (at && prop) { const i = lines.slice(at[0] - 1, at[1]).findIndex((l) => new RegExp(`(?:^|[{,])\\s*${prop}\\s*:`).test(l)); at = i < 0 ? null : [at[0] + i, at[0] + i]; }
        if (at) spans.push([file, ...at]); else miss.push(`${file} ${n}`);
      }
      names = []; lined = false;
    };
    for (const m of where.replace(/\([^()]+\)/g, ' ').matchAll(/([\w/-]+\.(?:ts|mjs))\b:?|(?<![\w.#])(\d+)(?:\s*-\s*(\d+))?(?![\w.%])|([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)(\(\))?/g)) {
      if (m[1]) { close(); file = read(m[1]) ? m[1] : null; if (!file) miss.push(`no file ${m[1]}`); }
      else if (m[2] && file) { lined = true; spans.push([file, +m[2], +(m[3] ?? m[2])]); }
      else if (m[4] && file && (m[5] || m[4] === 'whole' || /^[A-Z][A-Z0-9_]+(?:\.\w+)?$/.test(m[4]))) names.push(m[4]);
    }
    close();
    return { spans, miss };
  };
  const tally = (spans) => {
    const seen = new Set(), all = [];
    for (const [file, a, b] of spans) for (let n = a; n <= b; n++) {
      if (seen.has(`${file}:${n}`)) continue;
      seen.add(`${file}:${n}`); all.push(...numbersOn(read(file)[n - 1] ?? ''));
    }
    return { all: all.length, dot: all.filter((x) => x.includes('.')).length, lines: seen.size };
  };
  const args = rest.filter((a) => a !== 'write');
  if (args.length) { // some lines, asked for by hand
    const { spans, miss } = spansOf(args.join(' ')), t = tally(spans);
    console.log(`${t.all} numbers on ${t.lines} lines, ${t.dot} of them with a decimal point${miss.length ? `; not found: ${miss.join(', ')}` : ''}`);
  } else {
    // A row is a line of a table whose first cell is a letter and a number. One in round brackets says the same as another row and is not counted.
    const text = readFileSync(page, 'utf8').split('\n'), rows = [], ids = new Set(), bad = [], later = [];
    let cols = null, part = '';
    const cells = (l) => l.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
    text.forEach((l, i) => {
      if (/^## /.test(l)) part = l.slice(3).replace(/\s*\(.*$/, '');
      if (!l.startsWith('|')) { cols = null; return; }
      const c = cells(l), m = /^(\()?([A-Z]\d+)\)?$/.exec(c[0] ?? '');
      if (!m) { if (c.includes('Where')) cols = { where: c.indexOf('Where'), numbers: c.indexOf('Numbers') }; return; }
      if (!cols) return;
      if (ids.has(m[2])) bad.push(`${m[2]} stands twice`);
      ids.add(m[2]);
      const { spans, miss } = spansOf(c[cols.where]), t = tally(spans);
      for (const x of miss) (x.startsWith('no file') ? later : bad).push(`${m[2]}: not found: ${x}`);
      if (cols.numbers >= 0 && c[cols.numbers] !== String(t.all) && !miss.some((x) => x.startsWith('no file'))) { bad.push(`${m[2]}: the page says ${c[cols.numbers] || 'nothing'}, the code has ${t.all}`); if (rest.includes('write')) { const raw = l.split(/(?<!\\)\|/); raw[cols.numbers + 1] = ` ${t.all} `; text[i] = raw.join('|'); } }
      rows.push({ id: m[2], counted: !m[1], part, spans, n: t.all });
    });
    const counted = rows.filter((r) => r.counted), total = tally(rows.flatMap((r) => r.spans)), parts = [...new Set(rows.map((r) => r.part))];
    for (const p of parts) { const R = rows.filter((r) => r.part === p); console.log(`${String(R.filter((r) => r.counted).length).padStart(4)} rows, ${String(tally(R.flatMap((r) => r.spans)).all).padStart(5)} numbers  ${p}${R.some((r) => !r.counted) ? ` (and ${R.filter((r) => !r.counted).length} rows in brackets, said by another row)` : ''}`); }
    console.log(`${String(counted.length).padStart(4)} rows, ${String(total.all).padStart(5)} numbers on ${total.lines} lines, ${total.dot} of them with a decimal point`);
    const top = text.findIndex((l) => /^\*\*[\d,]+ things/.test(l)), want = `**${counted.length} things are written by hand in this world, and ${total.all.toLocaleString('en')} numbers are typed on the lines that hold them.**`;
    if (top < 0) bad.push('the page has no line that begins with the count');
    else if (later.length && text[top].startsWith(`**${counted.length} things`)) { /* the numbers cannot be judged without every file */ }
    else if (!text[top].startsWith(want)) { bad.push(`the top of the page says "${text[top].slice(0, 60)}...", the count is ${counted.length} rows and ${total.all} numbers`); if (rest.includes('write')) text[top] = want + text[top].replace(/^\*\*.*?\*\*/, ''); }
    if (rest.includes('write')) { writeFileSync(page, text.join('\n')); console.log(`written, ${bad.length} places changed or wrong`); }
    for (const b of bad.slice(0, 40)) console.log(`  ${b}`);
    if (later.length) console.log(`  ${later.length} rows name a file that is not in this tree yet; their numbers are left as written: ${[...new Set(later.map((x) => x.split('no file ')[1]))].join(', ')}`);
    if (bad.length && !rest.includes('write')) process.exitCode = 1;
  }
} else console.log('see the top of this file');

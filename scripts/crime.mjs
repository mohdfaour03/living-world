// Who steals, why, and in how big a town? Watches a throwaway copy of the rules; the project is never changed.
//   node scripts/crime.mjs run <out.json> <seed> <base|staff> [years,towns,people]
//   node scripts/crime.mjs report <out*.json>
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// only marks what is happening: no random number is drawn and no decision is altered
const MARKS = [
  ['mind.ts', "&& p.money < market.priceFood) consider('steal', urge);", "&& p.money < market.priceFood) { (p as any).motive = 'hunger'; consider('steal', urge); }", 1],
  ['mind.ts', "consider('steal', 2);", "{ (p as any).motive = 'thrill'; consider('steal', 2); }", 1],
  ['mind.ts', 'p.crimes++;', "p.crimes++; (globalThis as any).crime(p, (p as any).motive, sim, b);", 1],
  ['realm.ts', 'p.crimes++;', "p.crimes++; (globalThis as any).crime(p, 'road');", 2],
  ['mind.ts', 'let eatOut = false;', '(p as any).dark = dark; (p as any).nerve = nerve; let eatOut = false;', 1],
  ['mind.ts', 'let bad = 0;', "(globalThis as any).tally(p, 'tries', 1); let bad = 0;", 1],
  ['mind.ts', 'if (r.chance(clamp((dark - 0.75) * 1.5 + 0.1 * Math.min(4, bad), 0, 0.8)))', "(globalThis as any).tally(p, 'odds', clamp((dark - 0.75) * 1.5 + 0.1 * Math.min(4, bad), 0, 0.8)); (globalThis as any).tally(p, 'badf', bad); if (r.chance(clamp((dark - 0.75) * 1.5 + 0.1 * Math.min(4, bad), 0, 0.8)))", 1],
  ['mind.ts', "sim.milestone(p, 'jailed', { b: b.id });", "(globalThis as any).tally(p, 'caught', 1); sim.milestone(p, 'jailed', { b: b.id });", 1],
  // coin that enters or leaves a town
  ['sim.ts', 'f.cash += q * exportFood;', "f.cash += q * exportFood; (globalThis as any).flow(this, 'riverfood', q * exportFood);", 1],
  ['sim.ts', 'w.cash += (w.stockGoods - keepG) * exportGoods;', "w.cash += (w.stockGoods - keepG) * exportGoods; (globalThis as any).flow(this, 'rivergoods', (w.stockGoods - keepG) * exportGoods);", 1],
  ['sim.ts', 'this.treasury -= q * importFood;', "this.treasury -= q * importFood; (globalThis as any).flow(this, 'imports', -q * importFood);", 1],
  ['realm.ts', 'sim.settle(c, house);', "(globalThis as any).flow(sim, 'movers', c.money); sim.settle(c, house);", 1],
  ['realm.ts', '      p.money = 0;', "      (globalThis as any).flow(sim, 'movers', -p.money); p.money = 0;", 1],
];
const EDITS = {
  base: [],
  // as it was up to version 20: nobody shops with less than the price of three loaves, unless hungry themselves
  threeloaves: [['mind.ts', ' || (home.food < 1 && p.money * 0.8 >= market!.priceFood)', '', 1]],
  // school, clinic and town hall are staffed in proportion to the town, with no minimum of two each
  staff: [
    ['sim.ts', 'b.slots = Math.max(2, Math.ceil((share * workingAge) / this.world.byType[b.type].length));', 'b.slots = Math.round((share * workingAge) / this.world.byType[b.type].length);', 1],
    ['sim.ts', 'const per = Math.max(2, Math.ceil((share * lean * A) / list.length));', 'const per = isPublic(list[0]) ? Math.round((share * lean * A) / list.length) : Math.max(2, Math.ceil((share * lean * A) / list.length));', 1],
    ['sim.ts', 'const fill = Math.max(1, Math.round(per * 0.88));', 'const fill = isPublic(b) ? Math.round(per * 0.88) : Math.max(1, Math.round(per * 0.88));', 1],
  ],
  // friends who steal make nobody likelier to steal for the thrill of it
  nofriends: [['mind.ts', 'sim.people[oid].crimes) bad++;', 'sim.people[oid].crimes) bad += 0;', 1]],
  // shops and taverns keep no more hands than the share of workers the rules give them when a town begins, and at least one
  trades: [['sim.ts', 'if (!isPublic(b)) continue;', "if (!isPublic(b)) { if (b.type === 'market' || b.type === 'tavern') b.slots = Math.min(b.slots, Math.max(1, Math.ceil((JOB_SHARE.find((j) => j[0] === b.type)![1] * workingAge) / this.world.byType[b.type].length))); continue; }", 1]],
};
EDITS.village = [...EDITS.staff, ...EDITS.trades]; // both: a small town keeps only the shops and offices it can support
const JOBS = ['farm', 'workshop', 'market', 'tavern', 'public'], KINDS = ['hunger', 'thrill', 'road'], BINS = [[0, 80], [80, 120], [120, 180], [180, 1e9]], YEAR = 48;
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '20,5,150').split(',').map(Number);
  const dir = mkdtempSync(join(tmpdir(), 'crime-'));
  cpSync(new URL('../src/sim', import.meta.url), join(dir, 'sim'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  for (const [f, a, b, n] of [...MARKS, ...EDITS[variant]]) {
    const p = join(dir, 'sim', f), s = readFileSync(p, 'utf8');
    if (s.split(a).length !== n + 1) throw new Error(`expected ${n} of "${a}" in ${f}`);
    writeFileSync(p, s.split(a).join(b));
  }
  const done = []; globalThis.crime = (p, kind, sim, b) => {
    // who was there, and how well did they know the thief? (0 a stranger, 1 as familiar as can be)
    const there = b ? b.occupants.filter((id) => id !== p.id).map((id) => sim.people[id].rels.get(p.id)?.fam ?? 0) : null;
    done.push([p, kind, there]);
  };
  const flows = new Map(); globalThis.flow = (sim, k, n) => { const f = flows.get(sim) ?? {}; flows.set(sim, f); f[k] = (f[k] ?? 0) + n; };
  const tallies = []; globalThis.tally = (p, k, n) => { tallies.push([p, k, n]); };
  const { Realm } = await import(pathToFileURL(join(dir, 'sim', 'realm.ts')).href);
  const R = new Realm({ seed, towns, population }), T = new Map(), first = new Set(R.towns), reaped = new Map(), peak = new Map(), fought = new Map();
  for (let day = 1; day <= years * YEAR; day++) {
    for (let k = 0; k < 144; k++) {
      R.step();
      for (const s of R.towns) { const c = reaped.get(s) ?? { last: 0, sum: 0 }; reaped.set(s, c); if (s.reaped !== c.last) { c.sum += s.reaped > c.last ? s.reaped - c.last : s.reaped; c.last = s.reaped; } }
    }
    const at = new Map();
    for (const s of R.towns) for (const p of s.living) if (p.alive) at.set(p, s);
    for (const s of R.towns) {
      const t = T.get(s) ?? []; T.set(s, t);
      const y = Math.floor((day - 1) / YEAR), pop = s.living.filter((p) => p.alive).length;
      if (!pop) continue;
      const F = s.world.byType.farm;
      const e = (t[y] ??= { y, days: 0, pop: 0, hungry: 0, youth: 0, hunger: 0, thrill: 0, road: 0, founded: !first.has(s), land: s.land, soil: 0, grown: 0, barn: 0, farms: 0, hands: 0, price: 0, coin: 0, dry: 0, seen: 0, there: 0, know: 0, alone: 0, empty: 0, work: 0, idle: 0, jobs: {}, pay: {}, peak: 0, calm: {}, hungryDays: {}, tries: 0, odds: 0, badf: 0, caught: 0, would: 0, fights: 0, money: 0, adults: 0, teens: 0, both: 0, young: 0, single: 0, flow: {}, hold: { people: 0, business: 0, council: 0, lenders: 0 }, t0: null, t1: 0 });
      for (const b of s.businesses) { const k = JOBS.includes(b.type) ? b.type : 'public'; e.jobs[k] = (e.jobs[k] ?? 0) + b.employees.length; e.pay[k] = (e.pay[k] ?? 0) + b.wage * b.employees.length; }
      // can someone without a job get one on a farm today? the same tests the rules use when hiring
      const top = Math.max(pop, peak.get(s) ?? 0); peak.set(s, top); e.peak += top;
      const starving = s.living.filter((p) => p.alive && p.starving).length / pop, D = starving >= 0.02 ? e.hungryDays : e.calm, inc = (k, n = 1) => (D[k] = (D[k] ?? 0) + n);
      inc('days'); inc('idle', s.living.filter((p) => p.alive && !p.sick && s.age(p) >= 16 && s.age(p) < 65 && p.jobId < 0).length); inc('price', s.world.byType.market[0]?.priceFood ?? 1.5);
      for (const f of F) {
        if (f.closed) continue;
        inc('farms');
        const n = f.employees.length;
        if (n < f.slots) inc(n && f.cash < f.wage * (n + 1) * 3 ? 'broke' : 'hiring'); else inc(f.slots >= 10 ? 'cap' : f.cash > f.slots * f.wage * 14 ? 'growing' : 'full');
      }
      for (const p of s.living) if (p.alive) { const a = s.age(p); if (a >= 16 && a < 65) { e.work++; if (p.jobId < 0) e.idle++; } }
      const c = reaped.get(s);
      e.grown += c.sum; c.sum = 0; e.soil += s.soil; e.barn += F.reduce((a, f) => a + f.stockFood, 0); e.farms += F.filter((f) => f.employees.length).length; e.hands += F.reduce((a, f) => a + f.employees.length, 0);
      e.price += s.world.byType.market[0]?.priceFood ?? 1.5; e.coin += s.treasury; if (s.famineDays > 0) e.dry++;
      e.days++; e.pop += pop;
      const hold = { people: s.living.reduce((a, p) => a + (p.alive ? p.money : 0), 0), business: s.businesses.reduce((a, b) => a + b.cash, 0) + s.farmFund + s.craftFund, council: s.treasury, lenders: s.bank };
      const f = flows.get(s) ?? {}; flows.delete(s); for (const k in f) e.flow[k] = (e.flow[k] ?? 0) + f[k];
      for (const k in hold) e.hold[k] += hold[k];
      e.t1 = Object.values(hold).reduce((a, x) => a + x, 0); e.t0 ??= e.t1;
      e.fights += s.totals.fights - (fought.get(s) ?? 0); fought.set(s, s.totals.fights);
      for (const p of s.living) if (p.alive) {
        const a = s.age(p);
        if (p.nerve > 0.05 && p.dark > 0.75) e.would++; // someone who would steal for the thrill, as the rules had it when they last decided anything
        if (a >= 16) { e.adults++; e.money += p.money; }
        if (a >= 12 && a < 18) { e.teens++; if (p.parents.length === 2 && p.parents.every((id) => s.people[id].alive && s.people[id].homeId === p.homeId)) e.both++; }
        if (a >= 18 && a < 35) { e.young++; if (!p.married) e.single++; }
      }
      for (const p of s.living) if (p.alive) { if (p.starving) e.hungry++; const a = s.age(p); if (a >= 12 && a < 27) e.youth++; }
    }
    for (const [p, k, n] of tallies.splice(0)) { const s = at.get(p); if (s) T.get(s).at(-1)[k] += n; }
    for (const [p, kind, there] of done.splice(0)) {
      const s = at.get(p); if (!s) continue;
      const e = T.get(s).at(-1); e[kind]++;
      if (there) { e.seen++; e.there += there.length; e.know += there.reduce((a, x) => a + x, 0); if (!there.length) e.empty++; else if (!there.some((x) => x >= 0.2)) e.alone++; }
    }
  }
  // the first two years are left out, as in the exam
  writeFileSync(out, JSON.stringify({ seed, variant, years, towns: [...T.values()].map((t) => t.filter((e) => e && e.y >= 2 && e.days === YEAR)) }));
  rmSync(dir, { recursive: true, force: true });
} else {
  const ALL = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), W = ALL.filter((w) => w.variant === 'base'), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  let z = 5; const rnd = () => ((z = (z * 48271) % 2147483647) / 2147483647);
  const range = (f, d = 2) => { const r = []; for (let k = 0; k < 2000; k++) r.push(f(W.map(() => W[Math.floor(rnd() * W.length)]))); r.sort((a, b) => a - b); return `${f(W).toFixed(d)} (${r[50].toFixed(d)} to ${r[1949].toFixed(d)})`; };
  // the exam's own sum: log of offences a year against log of size, one point per town with eight years or more
  const slope = (kinds) => (A) => {
    const P = A.flatMap((w) => w.towns).filter((t) => t.length >= 8).map((t) => [mean(t.map((e) => Math.log(e.pop / e.days))), Math.log((t.reduce((a, e) => a + kinds.reduce((b, k) => b + e[k], 0), 0) + 0.5) / t.length)]);
    const mx = mean(P.map((p) => p[0])), my = mean(P.map((p) => p[1]));
    return P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / P.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  };
  const inBin = (A, b) => A.flatMap((w) => w.towns.flat()).filter((e) => e.pop / e.days >= b[0] && e.pop / e.days < b[1]);
  const rate = (A, b, k, by = 'pop') => { const E = inBin(A, b); return (100 * E.reduce((a, e) => a + e[k], 0)) / (E.reduce((a, e) => a + e[by], 0) / YEAR); };
  const all = [0, 1e9], n = W.flatMap((w) => w.towns).filter((t) => t.length >= 8).length;
  console.log(`${W.length} worlds, ${n} towns with eight years or more\n\nOFFENCES per 100 people a year\n  town size      ${KINDS.map((k) => k.padStart(8)).join('')}     all   % starving  % aged 12-26  town years`);
  for (const b of [...BINS, all]) { const E = inBin(W, b), pop = E.reduce((a, e) => a + e.pop, 0); console.log(`  ${(b === all ? 'all' : b[1] > 1e6 ? '180 and over' : b[0] ? `${b[0]} to ${b[1]}` : 'under 80').padEnd(14)} ${KINDS.map((k) => rate(W, b, k).toFixed(1).padStart(8)).join('')} ${KINDS.reduce((a, k) => a + rate(W, b, k), 0).toFixed(1).padStart(7)} ${((100 * E.reduce((a, e) => a + e.hungry, 0)) / pop).toFixed(2).padStart(12)} ${((100 * E.reduce((a, e) => a + e.youth, 0)) / pop).toFixed(1).padStart(13)} ${String(E.length).padStart(11)}`); }
  console.log('\nPOWER with town size (1 means the same per head everywhere; the exam wants 1.03 to 1.45), with 95% range');
  for (const [name, ks] of [['all offences', KINDS], ['hunger only', ['hunger']], ['thrill only', ['thrill']], ['road only', ['road']], ['all but hunger', ['thrill', 'road']]]) console.log(`  ${name.padEnd(15)} ${range(slope(ks))}`);
  const small = BINS[0], big = BINS[3];
  console.log(`\nSMALL AGAINST BIG (under 80 over 180 and over), with 95% range`);
  for (const k of KINDS) console.log(`  ${k.padEnd(15)} ${range((A) => rate(A, small, k) / rate(A, big, k))}`);
  console.log(`  thrill per youth ${range((A) => rate(A, small, 'thrill', 'youth') / rate(A, big, 'thrill', 'youth'))}`);
  const E = W.flatMap((w) => w.towns.flat()), byH = [...E].sort((a, b) => b.hunger - a.hunger), tot = E.reduce((a, e) => a + e.hunger, 0);
  console.log(`\nThe worst 5% of town years hold ${((100 * byH.slice(0, Math.ceil(E.length * 0.05)).reduce((a, e) => a + e.hunger, 0)) / tot).toFixed(0)}% of hunger theft`);
  if (E[0].grown !== undefined) {
    const table = (title, cols, sets) => {
      console.log(`\n${title}\n  ${'town size'.padEnd(26)}${cols.map((c) => c[0].padStart(18)).join('')}`);
      for (const [name, S] of sets) if (S.length) console.log(`  ${name.padEnd(26)}${cols.map((c) => c[1](S).padStart(18)).join('')}`);
    };
    const sum = (S, k) => S.reduce((a, e) => a + e[k], 0), per = (k, d) => (S) => (sum(S, k) / sum(S, 'pop')).toFixed(d), day = (k, d) => (S) => (sum(S, k) / sum(S, 'days')).toFixed(d);
    // size three years earlier, so that a town made small by hunger is not counted as small
    const past = (b, pick) => W.flatMap((w) => w.towns).flatMap((t) => t.filter((e, i) => i >= 3 && t[i - 3].pop / t[i - 3].days >= b[0] && t[i - 3].pop / t[i - 3].days < b[1] && pick(e)));
    const name = (b) => (b[1] > 1e6 ? '180 and over' : b[0] ? `${b[0]} to ${b[1]}` : 'under 80');
    table('WHY ARE SMALL TOWNS HUNGRY? by size three years earlier', [
      ['% starving', (S) => ((100 * sum(S, 'hungry')) / sum(S, 'pop')).toFixed(2)], ['meals grown', per('grown', 2)], ['lean years %', (S) => ((100 * S.filter((e) => e.grown / e.pop < 1.8).length) / S.length).toFixed(0)],
      ['farms', day('farms', 1)], ['% on farms', (S) => ((100 * sum(S, 'hands')) / sum(S, 'pop')).toFixed(1)], ['land', (S) => mean(S.map((e) => e.land)).toFixed(2)], ['soil', day('soil', 2)], ['meals stored', per('barn', 1)], ['bread price', day('price', 2)], ['council coin', per('coin', 0)], ['town years', (S) => String(S.length)],
    ], [...BINS.map((b) => [`${name(b)}, first towns`, past(b, (e) => !e.founded)]), ...BINS.map((b) => [`${name(b)}, founded later`, past(b, (e) => e.founded)])]);
    table('IS THE THIEF KNOWN? thefts in the shop, by size in the same year', [
      ['people there', (S) => (sum(S, 'there') / sum(S, 'seen')).toFixed(1)], ['familiarity', (S) => (sum(S, 'know') / sum(S, 'there')).toFixed(3)], ['% nobody there', (S) => ((100 * sum(S, 'empty')) / sum(S, 'seen')).toFixed(1)], ['% only strangers', (S) => ((100 * sum(S, 'alone')) / sum(S, 'seen')).toFixed(1)], ['thefts', (S) => String(sum(S, 'seen'))],
    ], BINS.map((b) => [name(b), inBin(W, b)]));
    const share = (k) => (S) => ((100 * S.reduce((a, e) => a + (e.jobs[k] ?? 0), 0)) / sum(S, 'work')).toFixed(1);
    if (E[0].jobs) for (const v of Object.keys(EDITS)) {
      const V = ALL.filter((w) => w.variant === v); if (!V.length) continue;
      table(`WHERE PEOPLE OF 16 TO 64 WORK, %, ${v}, by size in the same year`, [...JOBS.map((k) => [k, share(k)]), ['no job', (S) => ((100 * sum(S, 'idle')) / sum(S, 'work')).toFixed(1)], ['meals grown', per('grown', 2)], ['% starving', (S) => ((100 * sum(S, 'hungry')) / sum(S, 'pop')).toFixed(2)], ['hunger theft', (S) => ((100 * sum(S, 'hunger')) / (sum(S, 'pop') / YEAR)).toFixed(1)], ['town years', (S) => String(S.length)]], BINS.map((b) => [name(b), inBin(V, b)]));
      if (v === 'base') continue;
      const P = W.map((b) => [b, V.find((w) => w.seed === b.seed)]).filter((p) => p[1]);
      const vs = (label, f, d = 2) => { const r = []; for (let k = 0; k < 2000; k++) { const Q = P.map(() => P[Math.floor(rnd() * P.length)]); r.push(f(Q.map((p) => p[1])) - f(Q.map((p) => p[0]))); } r.sort((a, b) => a - b); const x = f(P.map((p) => p[0])), y = f(P.map((p) => p[1])); console.log(`  ${label.padEnd(44)} ${x.toFixed(d)} -> ${y.toFixed(d)}, change ${(y - x).toFixed(d)} (${r[50].toFixed(d)} to ${r[1949].toFixed(d)})`); };
      const starve = (b) => (A) => { const S = inBin(A, b); return (100 * sum(S, 'hungry')) / sum(S, 'pop'); };
      console.log(`\nWHAT IF: ${v} against base, same seeds, 95% range`);
      vs('% starving, towns under 80', starve(BINS[0])); vs('% starving, towns of 180 and over', starve(BINS[3])); vs('% starving, all towns', starve([0, 1e9]));
      vs('hunger theft per 100 a year, under 80', (A) => rate(A, BINS[0], 'hunger'), 1); vs('hunger theft per 100 a year, 180 and over', (A) => rate(A, BINS[3], 'hunger'), 1);
      const few = (k, d) => (A) => { const S = inBin(A, BINS[0]); return k(S) / d(S); }, hands = (S) => S.reduce((a, e) => a + (e.jobs.farm ?? 0), 0);
      vs('% of 16 to 64 on farms, under 80', few((S) => 100 * hands(S), (S) => sum(S, 'work')), 1); vs('% of 16 to 64 with no job, under 80', few((S) => 100 * sum(S, 'idle'), (S) => sum(S, 'work')), 1);
      vs('meals grown a head a day, under 80', few((S) => sum(S, 'grown'), (S) => sum(S, 'pop')));
      if (E[0].hold) vs('coin per grown-up, under 80', few((S) => sum(S, 'money'), (S) => sum(S, 'adults')), 0);
      vs('thrill theft per 100 a year, all towns', (A) => rate(A, [0, 1e9], 'thrill'), 1); vs('power of thrill theft', slope(['thrill'])); vs('power of all offences', slope(KINDS)); vs('people on the island', (A) => A.reduce((a, w) => a + w.towns.flat().reduce((x, e) => x + e.pop / e.days, 0), 0) / A.length / (A[0].years - 2), 0);
    }
    if (E[0].hold) for (const v of Object.keys(EDITS)) {
      const V = ALL.filter((w) => w.variant === v); if (!V.length) continue;
      const fl = (k) => (S) => ((YEAR * S.reduce((a, e) => a + (e.flow[k] ?? 0), 0)) / sum(S, 'pop')).toFixed(1), ho = (k) => (S) => (S.reduce((a, e) => a + e.hold[k], 0) / sum(S, 'pop')).toFixed(0), net = (S) => (YEAR * S.reduce((a, e) => a + e.t1 - e.t0, 0)) / sum(S, 'pop');
      table(`WHERE COIN COMES FROM, ${v}, coin a head a year`, [['food down river', fl('riverfood')], ['goods down river', fl('rivergoods')], ['grain bought in', fl('imports')], ['people moving', fl('movers')], ['trade and other', (S) => (net(S) - ['riverfood', 'rivergoods', 'imports', 'movers'].reduce((a, k) => a + +fl(k)(S), 0)).toFixed(1)], ['change in all coin', (S) => net(S).toFixed(1)]], BINS.map((b) => [name(b), inBin(V, b)]));
      table(`WHO HOLDS IT, ${v}, coin a head`, ['people', 'business', 'council', 'lenders'].map((k) => [k, ho(k)]), BINS.map((b) => [name(b), inBin(V, b)]));
    }
    if (E[0].tries !== undefined) {
      const pct = (a, b, d = 1) => (S) => ((100 * sum(S, a)) / sum(S, b)).toFixed(d), q = (a, b, d, k = 1) => (S) => ((k * sum(S, a)) / sum(S, b)).toFixed(d), wage = (S) => S.reduce((a, e) => a + Object.values(e.pay).reduce((x, y) => x + y, 0), 0) / S.reduce((a, e) => a + Object.values(e.jobs).reduce((x, y) => x + y, 0), 0);
      table('WHAT COULD MAKE BIGGER TOWNS MORE CRIMINAL? reward and risk', [["loot, days' pay", (S) => ((5 * sum(S, 'price')) / sum(S, 'days') / wage(S)).toFixed(2)], ['coin per grown-up', q('money', 'adults', 0)], ['people in the shop', q('there', 'seen', 1)], ['% caught', pct('caught', 'seen')], ['fights per 100', q('fights', 'pop', 2, 100 * YEAR)]], BINS.map((b) => [name(b), inBin(W, b)]));
      table('company and make-up', [['% would steal', pct('would', 'pop', 2)], ['tempted, a year', q('tries', 'would', 2, YEAR)], ['odds %', pct('odds', 'tries')], ['friends who stole', q('badf', 'tries', 2)], ['% teens, both at home', pct('both', 'teens')], ['% single, 18 to 34', pct('single', 'young')]], BINS.map((b) => [name(b), inBin(W, b)]));
      // thrill thefts a head = share who would x times tempted x odds x carried out: how much does each change with town size?
      const tilt = (a, b) => (A) => {
        const P = A.flatMap((w) => w.towns).filter((t) => t.length >= 8).map((t) => [mean(t.map((e) => Math.log(e.pop / e.days))), Math.log((sum(t, a) + 0.5) / (sum(t, b) + 0.5))]), mx = mean(P.map((p) => p[0])), my = mean(P.map((p) => p[1]));
        return P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / P.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
      };
      console.log('\nTILT with town size (0 means the same in every size, 0.16 is what serious crime a head shows between modern US cities), with 95% range');
      for (const [l, a, b] of [['thrill theft a head', 'thrill', 'pop'], ['  share who would', 'would', 'pop'], ['  times tempted', 'tries', 'would'], ['  odds', 'odds', 'tries'], ['  carried out', 'thrill', 'odds'], ['friends who stole', 'badf', 'tries'], ['people in the shop', 'there', 'seen'], ['share caught', 'caught', 'seen'], ['coin per grown-up', 'money', 'adults'], ['fights a head', 'fights', 'pop']]) console.log(`  ${l.padEnd(22)} ${range(tilt(a, b))}`);
    }
    if (E[0].calm) {
      for (const [label, key] of [['HUNGRY DAYS (2% or more of the town starving)', 'hungryDays'], ['OTHER DAYS', 'calm']]) {
        const d = (S, k) => S.reduce((a, e) => a + (e[key][k] ?? 0), 0), of = (k) => (S) => ((100 * d(S, k)) / d(S, 'farms')).toFixed(1), a = (k, n) => (S) => (d(S, k) / d(S, 'days')).toFixed(n);
        table(`CAN THE IDLE GET FARM WORK? ${label}, % of farms`, [['full, too poor', of('full')], ['full, at the limit', of('cap')], ['full, adding a job', of('growing')], ['vacancy, no money', of('broke')], ['hiring', of('hiring')], ['farms', a('farms', 1)], ['idle and well', a('idle', 1)], ['bread price', a('price', 2)], ['days', (S) => String(d(S, 'days'))]], BINS.map((b) => [name(b), inBin(W, b)]));
      }
      const pay = (k) => (S) => (S.reduce((a, e) => a + (e.pay[k] ?? 0), 0) / S.reduce((a, e) => a + (e.jobs[k] ?? 0), 0)).toFixed(1);
      table('DAILY PAY OFFERED', JOBS.map((k) => [k, pay(k)]), BINS.map((b) => [name(b), inBin(W, b)]));
      const shrunk = (S, yes) => S.filter((e) => e.pop / e.peak < 0.8 === yes);
      table('DO SHOPS SHRINK WITH THEIR TOWN? % of people of 16 to 64', [['shop and tavern', (S) => (+share('market')(S) + +share('tavern')(S)).toFixed(1)], ['public', share('public')], ['farm', share('farm')], ['% starving', (S) => ((100 * sum(S, 'hungry')) / sum(S, 'pop')).toFixed(2)], ['town years', (S) => String(S.length)]], BINS.slice(0, 3).flatMap((b) => [[`${name(b)}, was larger`, shrunk(inBin(W, b), true)], [`${name(b)}, was not`, shrunk(inBin(W, b), false)]]));
    }
  }
}

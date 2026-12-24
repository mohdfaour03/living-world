// Oxen, cows and hay: does what docs/herds.md expects come out?
//   node scripts/herds.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/herds.mjs report <out*.json>
// Nothing in the project is changed: variants are the rules' own switches. Numbers in brackets are the expectations in docs/herds.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48, DAY = 144;
// all: every rule on. off: the whole set off, so there is no animal. dig05, dig2: what is lost without a team, halved and doubled. The rest leave one thing out.
const VARIANTS = { all: {}, off: null, dig05: { dig: 0.5 }, dig2: { dig: 2 }, noplough: { plough: false }, nocarts: { carts: false }, nomilk: { milk: false }, nodung: { dung: false }, nohire: { hire: false }, nomurrain: { murrain: false } };
// what a journal says when somebody eats: a meal each, or the part of one that is written beside it. A helper on a building site is given 0.6.
const ATE = new Map([['eat_home', 1], ['eat_pack', 1], ['eat_tavern', 1], ['snack', 1], ['lunch', 1], ['lunch_bought', 1], ['lent', 0.6]]);
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant = 'all'] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!Object.hasOwn(VARIANTS, variant)) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { RULES, without } = await from('rules'), { bread, teamed } = await from('herds'), { MILK, FLOW, craves } = await from('care'), { Realm } = await from('realm');
  if (VARIANTS[variant]) Object.assign(RULES.HERDS, VARIANTS[variant]); else without('HERDS');
  const began = Date.now(), H = RULES.HERDS, R = new Realm({ seed, towns, population });
  const S = { heads: 0, hungry: 0, bread: 0, eaten: 0, small: 0, milk: 0, farms: 0, none: 0, own0: 0, fresh: 0, fresh0: 0, looks: 0, teamed: 0, hands: 0, pull: 0, kids: [0, 0, 0], kidsMilk: [0, 0, 0], mids: 0, midWith: 0, midWithout: 0, first: null };
  const rows = [], murrains = [], heard = new Set(), now = new Map(), was = new Map(), ill = new Map(), born = new Map();
  let begun = false;
  const sum = (L, f) => L.reduce((a, x) => a + f(x), 0), middle = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const old = R.towns.filter((T) => T.beast); // the first day, before anything has moved: an ox against a loaf, and in coins
  if (old.length) S.first = [sum(old, (T) => T.beast.draught / bread(T)) / old.length, sum(old, (T) => T.beast.draught) / old.length];
  // every meal of somebody over five is written in their journal. The entry goes on as it was
  const listen = () => { for (const T of R.towns) if (!heard.has(T)) { heard.add(T); const log = T.log.bind(T); T.log = (p, k, e) => { const n = ATE.get(k); if (n) S.eaten += e?.n ?? n; return log(p, k, e); }; } };
  /** Just after midnight: the day's dying, calving, milking and market are over, and the farms know what will pull for them. */
  const look = () => {
    listen();
    const away = [], carts = new Set(), money = [[], []], sample = R.day % 4 === 0;
    for (const p of R.parties) if (p.cart?.team && !carts.has(p.cart)) { carts.add(p.cart); const w = p.back ? p.to : p.from; away[w] = (away[w] ?? 0) + p.cart.team; } // oxen on the road are still their town's
    R.towns.forEach((T, w) => {
      if (R.ruined[w] || !T.living.length) return;
      const t = now.get(T) ?? now.set(T, { pop: 0, oxen: 0, cows: 0, young: 0, homes: 0, cowHomes: 0, rel: 0, coin: 0 }).get(T);
      const B = T.world.buildings, price = bread(T), cowAt = new Set(), flow = H.keep && H.milk ? (MILK / YEAR) * FLOW[T.season] : 0, M = [];
      let heads = 0, oxen = away[w] ?? 0, cows = 0;
      for (const f of T.world.byType.farm) {
        const h = f.herd, k = born.get(f) ?? born.set(f, { since: begun ? R.day : -1e9, seen: R.day }).get(f);
        if (k.seen < R.day - 1) k.since = R.day; // taken on again after it was given up: it starts without an ox, as a new one does
        k.seen = R.day;
        if (!h) continue;
        oxen += h.draught; cows += h.cows; t.young += h.young; S.milk += flow * h.cows * (1 - (f.lean ?? 0));
        if (!f.employees.length) continue;
        const young = R.day - k.since < 2 * YEAR;
        S.farms++; if (young) S.fresh++;
        if (!f.yoke) { S.none++; if (young) S.fresh0++; } // nothing to pull, its own or hired
        if (!h.draught) S.own0++;
      }
      for (const p of T.living) if (p.alive) {
        heads++; if (p.starving) S.hungry++;
        const h = p.beasts;
        if (!h) continue;
        oxen += h.draught; cows += h.cows; t.young += h.young;
        // milk is not written down apart from meat, so it is reckoned as the rule does, from the cows that stand there after the market
        if (h.cows >= 1 && p.homeId >= 0) { cowAt.add(p.homeId); S.milk += flow * h.cows * (1 - (B[p.homeId].lean ?? 0)); }
      }
      S.heads += heads; S.bread += heads * price;
      t.pop += heads; t.oxen += oxen; t.cows += cows;
      if (T.beast) { t.rel += (heads * T.beast.draught) / price; t.coin += heads * T.beast.draught; }
      for (const h of T.world.byType.house) if (h.residents.length) {
        const want = craves(T, h), cow = cowAt.has(h.id); // what the under-fives of the house eat in a day beside the breast: nobody writes that down
        S.small += want; t.homes++; if (cow) t.cowHomes++;
        if (!sample) continue;
        const coins = sum(h.residents, (id) => T.people[id].money);
        money[cow ? 0 : 1].push(coins);
        if (want > 0) M.push([coins, h.milk > 0]);
      }
      M.sort((a, b) => a[0] - b[0]).forEach(([, got], k) => { const i = Math.floor((3 * k) / M.length); S.kids[i]++; if (got) S.kidsMilk[i]++; }); // thirds by money, within a town
      // a murrain: the oxen as they were the morning before, when it is over, at the fewest, and the day there are as many again
      const m = ill.get(T), sick = T.beast && T.beast.until > T.day;
      if (m) { m.low = Math.min(m.low, oxen); if (!sick) { m.after ??= oxen; if (oxen >= m.before) { m.back = R.day - m.day; ill.delete(T); } } }
      else if (sick) { const x = { t: w, day: R.day, before: was.get(T) ?? oxen, after: null, low: oxen, back: null }; murrains.push(x); ill.set(T, x); }
      was.set(T, oxen);
    });
    if (sample && money[0].length && money[1].length) { S.mids++; S.midWith += middle(money[0]); S.midWithout += middle(money[1]); }
    begun = true;
  };
  /** In working hours, at seven, ten and one: how far a day's work on the land goes with what pulls just now. Carts take oxen away in the course of a day. */
  const pull = () => { for (const T of R.towns) for (const f of T.world.byType.farm) {
    const n = f.employees.length, x = n && T.day % 6 !== f.restDay ? teamed(f) : 0;
    if (x) { S.looks++; S.teamed += x; S.hands += n; S.pull += n * x; }
  } };
  listen();
  // a world begins at six in the morning of day 0 and ends at that hour, so each of its years has 48 midnights
  for (let k = years * YEAR * DAY; k > 0; k--) {
    R.step();
    const tod = R.tick % DAY;
    if (tod === 42 || tod === 60 || tod === 78) pull();
    if (tod !== 1) continue;
    look();
    if (R.day % YEAR === 0) { for (const [T, t] of now) rows.push({ y: R.day / YEAR, t: T.idx, ...t, rel: Math.round(t.rel), coin: Math.round(t.coin) }); now.clear(); }
  }
  // everybody's hunger at the end, to the last bit, folded into one number: the same world without any of the above gives the same
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  let mark = 0;
  for (const T of R.towns) for (const p of T.people) { f[0] = p.hunger; mark = (Math.imul(mark, 31) + (u[0] ^ u[1])) >>> 0; }
  writeFileSync(out, JSON.stringify({ seed, variant, years, towns, population, mark, deaths: sum(R.towns, (T) => T.totals.deaths), gave: sum(R.towns, (T) => T.beast?.gave ?? 0), s: S, rows, murrains }));
  console.log(`${variant} ${seed}: ${((Date.now() - began) / 1000).toFixed(1)} seconds`);
} else if (mode === 'report') {
  const ALL = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), sum = (a) => a.reduce((x, y) => x + y, 0), avg = (a) => sum(a) / a.length;
  const pc = (x) => (100 * x).toFixed(1) + '%', pc2 = (x) => (100 * x).toFixed(2) + '%', n1 = (x) => x.toFixed(1), n2 = (x) => x.toFixed(2), more = (x) => (x < 0 ? '' : '+') + (100 * x).toFixed(1) + '%';
  let q = 7, empty = ''; const draw = () => (q = (q * 48271) % 2147483647) / 2147483647;
  // whole worlds are drawn again, for only those are independent of one another. Where there is nothing to count no number is made up
  const line = (name, W, f, show, page = '', why = empty) => {
    const v = f(W), r = [], beside = page && ` | page: ${page}`;
    if (!Number.isFinite(v)) return console.log(`  ${name}: not measured (${why})${beside}`);
    for (let k = 0; k < 1000 && W.length > 1; k++) { const x = f(W.map(() => W[Math.floor(draw() * W.length)])); if (Number.isFinite(x)) r.push(x); }
    r.sort((a, b) => a - b);
    console.log(`  ${name}: ${show(v)}${r.length ? ` (${show(r[Math.floor(r.length * 0.025)])} to ${show(r[Math.floor(r.length * 0.975)])})` : ''}${beside}`);
  };
  /** The mean over worlds of what each one gives. A world with nothing to count is left out. */
  const mean = (g) => (W) => avg(W.map(g).filter(Number.isFinite));
  const last = (w, k) => sum(w.rows.filter((r) => r.y === w.years).map((r) => r[k])), eaten = (w) => w.s.eaten + w.s.small;
  const bread = (w) => w.s.bread / w.s.heads, hungry = (w) => w.s.hungry / w.s.heads, deaths = (w) => (1000 * YEAR * w.deaths) / w.s.heads;
  /** With animals against without, in the same worlds: the mean of the one over the mean of the other. Pairs are drawn again together. */
  const less = (g) => (P) => avg(P.map((p) => g(p[0]))) / avg(P.map((p) => g(p[1]))) - 1;
  const struck = (W) => W.flatMap((w) => w.murrains.filter((m) => m.before > 0).map((m) => ({ ...m, end: w.years * YEAR }))), healed = (W) => struck(W).filter((m) => m.back !== null);
  for (const v of Object.keys(VARIANTS)) {
    const A = ALL.filter((w) => w.variant === v), off = (w) => ALL.find((x) => x.variant === 'off' && x.seed === w.seed && x.years === w.years);
    if (!A.length) continue;
    const P = v === 'off' ? [] : A.map((w) => [w, off(w)]).filter((p) => p[1]), no = v === 'off' ? 'this is the set switched off' : 'no world of the same seed with the set off';
    empty = v === 'off' ? 'no animals in these worlds' : 'nothing to count';
    console.log(`\n${v}: ${A.length} world${A.length > 1 ? 's' : ''} of ${A[0].years} years. The mean over worlds, and a 95% range from drawing worlds again${A.length > 1 ? '' : ' (one world: no range)'}`);
    line('[1] oxen for a hundred people, in the last year', A, mean((w) => (100 * last(w, 'oxen')) / last(w, 'pop')), n1, '12 to 30');
    line('    cows for a hundred people, in the last year', A, mean((w) => (100 * last(w, 'cows')) / last(w, 'pop')), n1, '11 on the first day');
    line('[2] homes with a cow, in the last year', A, mean((w) => last(w, 'cowHomes') / last(w, 'homes')), pc, '10 to 40%');
    line('    the old town with most less the one with fewest', A, mean((w) => { const x = w.rows.filter((r) => r.y === w.years && r.t < w.towns).map((r) => r.cowHomes / r.homes); return Math.max(...x) - Math.min(...x); }), pc, 'it drifts apart between towns');
    line('    money of the middle home with a cow, for one coin of the middle home without', A, mean((w) => w.s.midWith / w.s.midWithout), n2, 'at least 1.5');
    line('[3] milk, of all that is eaten', A, mean((w) => w.s.milk / eaten(w)), pc, '2 to 6%');
    line('    milk and meat together', A, mean((w) => w.gave / eaten(w)), pc, '5.6 and 5.9% in two small worlds');
    line('    homes with small children that have milk of a morning', A, mean((w) => sum(w.s.kidsMilk) / sum(w.s.kids)), pc, 'four in five');
    line('    the poorest third of them', A, mean((w) => w.s.kidsMilk[0] / w.s.kids[0]), pc, '0.78 in small worlds');
    line('    the richest third of them', A, mean((w) => w.s.kidsMilk[2] / w.s.kids[2]), pc, '0.90 in small worlds');
    line('[4] work on the land against full teams, hand for hand', A, mean((w) => w.s.pull / w.s.hands), pc, '85 to 97%');
    line('    the same, a farm and day', A, mean((w) => w.s.teamed / w.s.looks), pc);
    line('    farms with nothing to pull in the morning, their own or hired', A, mean((w) => w.s.none / w.s.farms), pc);
    line('    farms with no ox of their own at home', A, mean((w) => w.s.own0 / w.s.farms), pc, 'a tenth to a quarter in the six pairs');
    line('    farms in their first two years with nothing to pull', A, mean((w) => w.s.fresh0 / w.s.fresh), pc);
    line('    of the days with nothing to pull, those of farms in their first two years', A, mean((w) => w.s.fresh0 / w.s.none), pc, 'most of it');
    line('[5] loaves an ox costs, in the last year against the first day', A, mean((w) => last(w, 'rel') / last(w, 'pop') / w.s.first?.[0]), n2, '1 to 3 times');
    line('    coins an ox costs, the same', A, mean((w) => last(w, 'coin') / last(w, 'pop') / w.s.first?.[1]), n2, 'up to 3 times in small worlds');
    line('[6] bread dearer than in the same worlds without animals', P, less(bread), more, '0 to 20%', no);
    line('    coins a loaf', A, mean(bread), n2);
    line('[7] more days gone hungry than in the same worlds without animals', P, less(hungry), more, '0 to 50%', no);
    line('    days gone hungry, of all days', A, mean(hungry), pc2);
    line('[8] more deaths than in the same worlds without animals', P, less(deaths), more, 'a range with nought in it, that ends below +15%', no);
    line('    deaths a thousand and year', A, mean(deaths), n1);
    // those that never get their oxen back cannot be in a mean of years, so the second line counts them as back on the last day
    line(`[9] years until a town has its oxen back after a murrain (${healed(A).length} of ${struck(A).length} have)`, A, (W) => avg(healed(W).map((m) => m.back / YEAR)), n1, '8 to 20', struck(A).length ? 'none had them back by the end' : 'no murrain in these worlds');
    line('    at least so many, with those that have not', A, (W) => avg(struck(W).map((m) => (m.back ?? m.end - m.day) / YEAR)), n1, '', 'no murrain in these worlds');
    line('    of its oxen a town has left when it is over', A, (W) => avg(struck(W).filter((m) => m.after !== null).map((m) => m.after / m.before)), pc, '62 of a hundred die', 'no murrain in these worlds');
  }
} else console.log('see the top of this file');

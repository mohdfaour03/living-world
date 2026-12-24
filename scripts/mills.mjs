// Grain is ground before it is bread: who sits at the quern, which towns get a mill, does it pay, and does anybody go hungry for it?
//   node scripts/mills.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/mills.mjs report <out*.json>
// Nothing in the project is changed: variants are the rules' own switches. Numbers in brackets are the expectations in docs/mills.md.
// With BARE=1 the same world runs with nothing hooked on and nothing looked at: the `hunger` it writes has to be that of the measured world.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48, DAY = 144;
const EVERY = 7; // what people are doing is looked at on every seventh tick: 7 does not divide 144, so each time of day comes up as often as any other
const WEEK = (1.25 / 10) * 5 * (7 / 6); // ten minutes of work on the clock stand for an hour and a quarter, a day for six real ones: real hours a week in a home of five
// Copied from src/sim/mills.ts, which keeps them to itself: what the market pays of its price, the meals a pair of stones grinds in ten minutes, and the
// goods that new stones and gear take. If they change there they have to change here. They are used for the owner's return [6] and for nothing else.
const SHARE = 0.65, RATE = (1.55 * 218 * 6) / 2 / 48, PARTS = 17 / 2;
const VARIANTS = { all: [], off: null, nomill: ['mill'], nostill: ['still'], nostale: ['stale'], nowear: ['wear'] }; // off: the whole set, through without('MILLS')
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant = 'all'] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!(variant in VARIANTS)) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { RULES, without } = await from('rules'), { Realm } = await from('realm'), M = await from('mills');
  if (VARIANTS[variant]) for (const k of VARIANTS[variant]) RULES.MILLS[k] = false; else without('MILLS');
  const bare = !!process.env.BARE, began = Date.now(), R = new Realm({ seed, towns, population }), rows = [], mills = [], now = [], due = [], seen = new Map();
  const fresh = () => ({ days: 0, heads: 0, hungry: 0, bread: 0, price: 0, quern: 0, women: 0, way: 0, farm: 0, eat: 0, pot: 0, home: 0, milled: 0, mill: 0, open: 0, has: 0 });
  const at = (w) => (now[w] ??= fresh()); // a town's year so far
  // What is eaten out of a pantry, what of it was boiled for want of flour, and what comes back from the mill: the rules write all three into
  // people's journals. One hook on the method every town shares, so that a town founded later is heard as well.
  const P = Object.getPrototypeOf(R.towns[0]), log = P.log, closeDown = P.closeDown;
  if (!bare) P.log = function (p, c, e) {
    if (c === 'eat_home') { const t = at(this.idx); t.eat++; t.home += e?.n ?? 1; if (e?.s === 'pottage') t.pot++; }
    else if (c === 'lunch' || c === 'snack') at(this.idx).home += e?.n ?? 1; // a bite at work or at the stall comes out of the same pantry; nobody notes whether it was bread
    else if (c === 'milled') at(this.idx).milled += e.n;
    return log.call(this, p, c, e);
  };
  // a mill can be given up and let again in the same morning, which no look at midnight would see
  if (!bare) P.closeDown = function (b) { const k = seen.get(b); if (k && b.stones !== undefined && !b.ruin) k.empty++; return closeDown.call(this, b); };
  // At the quern, or on the way to the mill, in its queue and on the way back: counted as the builder's trial counted them. And at work on a farm,
  // which is where the page says to look first if people go hungry for it.
  const sample = () => { for (const T of R.towns) for (const p of T.living) {
    const a = p.act;
    if (a.kind === 'work' && a.arrived && p.alive && T.world.buildings[a.dest]?.type === 'farm') at(T.idx).farm++;
    if (a.kind !== 'grind' || !p.alive) continue;
    const t = at(T.idx);
    if (a.dest !== p.homeId || a.load !== undefined) t.way++; else if (a.arrived) { t.quern++; if (p.sex === 'f') t.women++; }
  } };
  // What the owner has of the toll is written nowhere an outsider can read, so it is RECKONED, as keep() in mills.ts shares it out: what lay at the mill at
  // midnight, less what the rats take overnight (sim.ts), sold at the morning's price, less the pay for the hours it took to grind. Whoever the owner is, lord
  // or miller. In a trial world this was what the lord was paid each morning, to the last digit. A mill given up that morning is paid nothing.
  // Not in it: the week of wages the owner advances when a mill opens or is let again, which the miller keeps if he gives up.
  const reckon = () => { for (const [T, b, k, m, toll, fund] of due.splice(0)) if (!b.closed && !b.ruin) {
    const q = toll * 0.997, sum = Math.min(fund, q * m.priceFood * SHARE);
    k.toll += toll; k.rent += sum - Math.min(sum, (q / M.TOLL / RATE) * ((9 * T.wageLevel) / 48));
  } };
  // at midnight, before the morning's reckoning
  const look = () => R.towns.forEach((T, w) => {
    if (R.ruined[w] || !T.living.length) return;
    const t = at(w), m = T.world.byType.market[0], b = T.world.buildings.find((x) => x.craft === 'mill' && !x.ruin && !x.gone);
    t.days++; t.bread += T.usualBread; t.price += m?.priceFood ?? T.usualBread; t.has = 0;
    for (const p of T.living) if (p.alive) { t.heads++; if (p.starving) t.hungry++; }
    if (!b) return;
    let k = seen.get(b);
    // what one would cost on the day it is begun, by the rules' own sum, which reads the town and changes nothing
    if (!k) { seen.set(b, (k = { t: w, power: b.power, begun: R.day, cost: M.prospect(T, b.power, T.world.flood(b.doorX, b.doorY)).cost, stood: null, days: 0, open: 0, empty: 0, toll: 0, rent: 0, parts: 0 })); mills.push(k); }
    if (b.stones === undefined) return; // still going up
    k.stood ??= R.day; k.days++; t.mill++; t.has = 1;
    if (!b.closed) { k.open++; t.open++; }
    if (b.stockFood && m && !b.closed) due.push([T, b, k, m, b.stockFood, T.farmFund]); // the day's toll lies at the mill until the morning
    if (b.stones > k.stones + 0.25) k.parts += PARTS * (m?.priceGoods ?? 0); // stones only wear down: a step up is new parts, paid for at the market
    k.stones = b.stones;
  });
  // a world begins at six in the morning: the looks are at midnight all the same, and the last six hours of the run are in no year
  for (let n = years * YEAR * DAY; n > 0; n--) {
    R.step();
    if (bare) continue;
    if (due.length) reckon();
    if (R.tick % EVERY === 0) sample();
    if (R.tick % DAY === 0) look();
    if (R.tick % (YEAR * DAY) === 0) now.forEach((t, w) => { if (t.days) rows.push({ y: R.day / YEAR, t: w, ...t }); now[w] = fresh(); });
  }
  let hunger = 0;
  for (const T of R.towns) for (const p of T.living) if (p.alive) hunger += p.hunger;
  const deaths = R.towns.reduce((a, T) => a + T.totals.deaths, 0);
  // no clock in the file: the same seed and variant have to give the same file
  writeFileSync(out, JSON.stringify({ seed, variant, years, bare, hunger, deaths, rows, mills }, (k, v) => (typeof v === 'number' && k !== 'hunger' ? +v.toFixed(3) : v)));
  console.log(`${variant} ${seed}: ${years} years, ${R.towns.length} towns, ${bare ? 'bare, nothing counted' : `${mills.length} mills begun`}, ${((Date.now() - began) / 1000).toFixed(1)} seconds`);
} else if (mode === 'report') {
  const READ = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))).filter((w) => !w.bare), same = (a, b) => a.variant === b.variant && a.seed === b.seed && a.years === b.years;
  const ALL = READ.filter((w, i) => READ.findIndex((x) => same(x, w)) === i); // a world given twice would count twice, and make every range too narrow
  if (ALL.length < READ.length) console.log(`${READ.length - ALL.length} files left out: the same seed, variant and years as another`);
  const sum = (L, f) => L.reduce((a, x) => a + f(x), 0), per = (L, f, g) => sum(L, f) / sum(L, g), share = (L, f) => L.filter(f).length / L.length;
  const pc = (x) => (100 * x).toFixed(1) + '%', more = (x) => (x > 0 ? '+' : '') + pc(x), n1 = (x) => x.toFixed(1), n2 = (x) => x.toFixed(2);
  const median = (a) => (a.sort((x, y) => x - y), a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : NaN);
  for (const w of ALL) {
    w.towns = Object.values(Object.groupBy(w.rows, (r) => r.t)); // each town's years, in order
    for (const L of w.towns) {
      let had = false;
      for (const r of L) { r.on = had && r.mill > 0; had ||= r.mill > 0; } // from the second year of a mill on: the years after the first in which one stood
      // hard times are a town's own dear years, so each town's years are ranked among themselves
      const S = L.filter((r) => r.eat).sort((a, b) => a.price / a.days - b.price / b.days), k = Math.max(1, Math.round(S.length / 5));
      L.dear = S.length > 1 ? S.slice(-k) : []; L.cheap = S.length > 1 ? S.slice(0, k) : [];
    }
  }
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  // Every figure is over all the worlds together. Whole worlds are drawn again for the range, for only those are independent of one another.
  const line = (name, W, f, show, note = '') => {
    const v = W.length ? f(W) : NaN, r = [];
    if (!Number.isFinite(v)) return console.log(`  ${name}: not measured, nothing to count in these worlds${note && ` | ${note}`}`);
    for (let k = 0; k < 1000 && W.length > 1; k++) { const x = f(W.map(() => W[Math.floor(draw() * W.length)])); if (Number.isFinite(x)) r.push(x); }
    r.sort((a, b) => a - b);
    console.log(`  ${name}: ${show(v)}${r.length ? ` (${show(r[Math.floor(r.length * 0.025)])} to ${show(r[Math.floor(r.length * 0.975)])})` : ''}${note && ` | ${note}`}`);
  };
  const rows = (W, f = () => true) => W.flatMap((w) => w.rows.filter(f)), towns = (W) => W.flatMap((w) => w.towns), stood = (W) => W.flatMap((w) => w.mills.filter((m) => m.stood !== null));
  const heads = (r) => r.heads, days = (r) => r.days, quern = (r) => 10 * EVERY * r.quern, flour = (r) => 10 * EVERY * (r.quern + r.way); // minutes on the clock
  // a town as it was over its first ten years, or over all of a shorter run, and whether a mill stood at the end of them
  const young = (W, f) => W.flatMap((w) => w.towns.filter((L) => L.length >= Math.min(10, w.years)).map((L) => { const S = L.slice(0, Math.min(10, w.years)); return { pop: per(S, heads, days), bread: per(S, (r) => r.bread, days), has: S.at(-1).has }; })).filter(f);
  const dear = (W) => towns(W).filter((L) => per(L, (r) => r.bread, days) > 3.3);
  const farm = (W) => per(rows(W), (r) => 10 * EVERY * r.farm, heads), hungry = (W) => per(rows(W), (r) => r.hungry, heads), deaths = (W) => (1000 * YEAR * sum(W, (w) => w.deaths)) / sum(rows(W), heads), price = (W) => per(rows(W), (r) => r.price, days);
  for (const v of Object.keys(VARIANTS)) {
    const A = ALL.filter((w) => w.variant === v), ten = Math.min(10, A[0]?.years);
    if (!A.length) continue;
    console.log(`\n${v}: ${A.length} worlds of ${A[0].years} years, ${towns(A).length} towns, ${stood(A).length} mills that stood, ${stood(A).filter((m) => m.power === 'water').length} of them by water`);
    line('[1] minutes of the day at the quern, a head, in towns and years without a mill', A, (W) => per(rows(W, (r) => !r.mill), quern, heads), n1, 'expected 7 to 12');
    line('    which stands for real hours a week in a home of five', A, (W) => WEEK * per(rows(W, (r) => !r.mill), quern, heads), n1, 'expected 5 to 9');
    line("    of the time at the quern, women's", A, (W) => per(rows(W), (r) => r.women, (r) => r.quern), pc);
    line(`[2] towns of more than 150 where bread usually costs less than 2.5: a mill stands after ${ten} years`, A, (W) => share(young(W, (t) => t.pop > 150 && t.bread < 2.5), (t) => t.has), pc, 'expected 70 to 100% after ten');
    line('    towns of fewer than 80', A, (W) => share(young(W, (t) => t.pop < 80), (t) => t.has), pc, 'expected at most 25%');
    line('    all towns', A, (W) => share(young(W, () => true), (t) => t.has), pc);
    line('[3] ground at the mill, of what is eaten out of the pantry, from the second year of a mill on', A, (W) => per(rows(W, (r) => r.on), (r) => r.milled, (r) => r.home), pc, 'expected 20 to 55%');
    line('[4] the same where bread usually costs more than 3.3, all the years of those towns', A, (W) => per(dear(W).flat(), (r) => r.milled, (r) => r.home), pc, 'expected under 20%');
    line('    of those towns, a mill ever stood in', A, (W) => share(dear(W), (L) => L.some((r) => r.mill > 0)), pc, 'expected under 50%');
    line('[5] minutes of the day for flour, a head, with the way and the queue, from the second year of a mill on', A, (W) => per(rows(W, (r) => r.on), flour, heads), n1, 'the expectation is the change further down');
    line('    of these on the way and in the queue', A, (W) => per(rows(W, (r) => r.on), (r) => r.way, (r) => r.quern + r.way), pc);
    line("[6] the owner's yearly return, of the cost, in the middle mill, RECKONED from the toll (see reckon in this file)", A, (W) => median(stood(W).filter((m) => m.days >= YEAR).map((m) => ((m.rent - m.parts) * YEAR) / m.days / m.cost)), pc, 'expected 3 to 15%, mills that stood a year or more');
    line(`    mills that stood empty at least once in ${A[0].years} years`, A, (W) => share(stood(W), (m) => m.empty > 0), pc, 'expected 20 to 60% in 40');
    line('[7] dinners and suppers at home that were pottage', A, (W) => per(rows(W), (r) => r.pot, (r) => r.eat), pc, 'expected 2 to 20%');
    line("    in a town's dearest fifth of years, against its cheapest", A, (W) => per(towns(W).flatMap((L) => L.dear), (r) => r.pot, (r) => r.eat) / per(towns(W).flatMap((L) => L.cheap), (r) => r.pot, (r) => r.eat), n2, 'expected 2 or more');
    line('[8] share of days gone hungry', A, hungry, pc, 'the expectation is the change further down');
    line('    deaths a thousand and year', A, deaths, n1);
    line('    price of bread', A, price, n2);
    line('    minutes of the day at work on a farm, a head', A, farm, n1);
  }
  // The same seeds with and without. For [5] each year of a town with a mill is set against the same town in the same year of the world without.
  const pairs = (v) => ALL.filter((w) => w.variant === 'all').map((a) => { const b = ALL.find((x) => same(x, { ...a, variant: v })); return b && { a, b, both: a.rows.filter((r) => r.on).map((r) => [r, b.rows.find((x) => x.t === r.t && x.y === r.y)]).filter((x) => x[1]) }; }).filter(Boolean);
  const change = (f) => (P) => f(P.map((p) => p.a)) / f(P.map((p) => p.b)) - 1, N = pairs('nomill'), O = pairs('off');
  console.log(`\nall against nomill, ${N.length} worlds of the same seeds: the change`);
  const both = (g) => (P) => { const L = P.flatMap((p) => p.both); return per(L, (x) => flour(x[0]), (x) => g(x[0])) / per(L, (x) => flour(x[1]), (x) => g(x[1])) - 1; };
  line('[5] time for flour a head, with the way and the queue, in towns with a mill', N, both(heads), more, 'expected -35 to -5%');
  line('    the same for each meal out of the pantry, for a hungry town grinds less', N, both((r) => r.home), more);
  line('    days gone hungry', N, change(hungry), more);
  console.log(`\nall against off, ${O.length} worlds of the same seeds: the change`);
  line('[8] days gone hungry', O, change(hungry), more, 'expected a range that includes none, upper end below +20%');
  line('    deaths', O, change(deaths), more, 'expected a range that includes none, upper end below +10%');
  line('    price of bread', O, change(price), more);
  line('    time at work on a farm, a head', O, change(farm), more);
} else console.log('see the top of this file');

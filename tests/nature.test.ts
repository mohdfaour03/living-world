// The page about nature: what must hold of it. The measured points are held within the ranges that docs/nature.md gives, and every
// number of the file has to stand on that page. Run with: node --test tests/nature.test.ts
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEEDS, HAND, INNER, LAND, LAW, NEEDS, PROPS, RAW, SET, STD, WORK, cost, lasts, left, make, spread, tried, wear, world, type Stuff, type Thing } from '../src/sim/nature.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const FILE = read('../src/sim/nature.ts'), PAGE = read('../docs/nature.md');
const SEEDS = ['rook', 'wren', 'kite', 'owl', 'jay', 'tern', 'lark', 'swift', 'crane', 'finch', 'heron', 'dove'];
beforeEach(() => { world(); spread(1); });

const M = (deed: string, a: Thing, t?: Thing, set?: number[]): Thing => { const x = make(deed, a, t, set); assert.ok(x, `${deed} on ${a.name} with ${t?.name ?? 'bare hands'} should come to something`); return x; };
const first = <T>(of: Thing[], f: (t: Thing) => T | null): T => { for (const t of of) { const x = f(t); if (x) return x; } throw new Error('none of these will do'); };
/** The keenness, of all that can be rubbed onto this blank, that does most of the work once the thing is finished. */
function best(blank: Thing, finish: (x: Thing) => Thing, work: (x: Thing) => number): Thing {
  let top: Thing | null = null;
  for (let k = 1; k <= 6.001; k += 0.1) {
    const e = [LAND.sandstone, LAND.granite, LAND['dark stone']].map((g) => make('rub', blank, g, [k])).find(Boolean);
    if (!e) continue;
    const x = finish(e);
    if (!top || work(x) > work(top)) top = x;
  }
  assert.ok(top, `an edge can be rubbed onto ${blank.name}`);
  return top;
}
/** Everything the measured points speak of, made by deeds from the raw stuffs of the world as it is now. */
function kit() {
  const L = LAND, stones = [L.granite, L['dark stone'], L.sandstone];
  const fire = M('rub', L.sticks, L.wood), coal = M('char', L.wood, fire), bag = M('shape', M('join', L.hide, L.sinew));
  const walled = M('enclose', M('heat', coal, fire), L.clay), hearth = M('blow', walled, bag, [1]);
  const sponge = M('heat', L['red stone'], hearth, [1, 0]);
  let bar = M('beat', sponge, L.granite);
  for (let i = 0; i < 4; i++) bar = M('beat', M('heat', bar, hearth), L.granite, [1]); // beaten five times in all, until hardly a flaw is left
  const haft = (x: Thing) => M('join', M('join', x, L.sinew, [1]), L.sticks), harden = (x: Thing) => M('soak', M('heat', x, hearth, [1, 8]), L.water);
  const cut = (x: Thing) => WORK.cut(x, L.wood), dig = (x: Thing) => WORK.dig(x, L.earth);
  const blade = M('beat', M('heat', M('beat', M('heat', bar, hearth), L.granite, [0.5]), hearth), L.granite, [0.5]); // beaten out to twice the breadth, for digging
  const steel = best(bar, (e) => haft(harden(e)), cut), iron = best(bar, haft, cut), stone = best(L['dark stone'], haft, cut), spade = best(blade, haft, dig);
  const flake = first(stones, (h) => make('strike', L.flint, h));
  const quern = M('join', M('pierce', M('shape', L.granite, L.flint, [0.01, 0.9]), flake, [0.2]), L.sticks);
  const beam = M('split', M('split', L.wood, steel, [0.15]), steel, [0.15]), wheel = M('join', M('pierce', M('cut', L.wood, steel, [0.05]), flake, [0.3]), beam);
  const raw = M('shape', L.clay), pot = M('heat', raw, fire), potWalled = M('heat', raw, M('enclose', fire, L.clay));
  return { fire, coal, bag, walled, hearth, sponge, bar, steel, iron, stone, spade, flake, quern, wheel, raw, pot, potWalled, haft };
}
/** What the laws give for each measured point, in the unit of the page. */
function points() {
  const L = LAND, k = kit(), day = LAW.day, OXEN = 800, WHEEL = 1500, HORSE = 750; // watts: a pair of oxen, a small wheel in a stream, one horse (sources on the page)
  const cutDay = (WORK.cut(k.steel, L.wood) * day) / 1000, digDays = 1e4 / WORK.dig(k.spade, L.earth) / day, ploughDays = 1e4 / WORK.dig(k.spade, L.earth, OXEN) / day;
  const quern = WORK.rub(k.quern, L['wild grain']), stones = WORK.rub(k.quern, L['wild grain'], WHEEL), back = WORK.carry(k.bag) + k.bag.kg, cart = WORK.carry(k.wheel, undefined, HORSE);
  const boiling = M('heat', M('pour', L.water, k.pot), k.fire), took = ((boiling.kg * (LAW.c * (1 - boiling.damp) + LAW.wet * boiling.damp) * (LAW.boils - LAW.air)) / 1000) / (boiling.made.fuel * k.fire.heat);
  return {
    'cut-day': cutDay, 'stone-steel': WORK.cut(k.steel, L.wood) / WORK.cut(k.stone, L.wood), 'dig-days': digDays, 'plough-days': ploughDays, 'dig-plough': digDays / ploughDays,
    quern, stones, 'stones-quern': stones / quern, back, cart, sponge: (k.sponge.kg / (k.sponge.hours / 2)) * day, 'wear-fifth': wear(k.iron, L.wood).dull / wear(k.steel, L.wood).dull, 'pot-share': took,
  };
}
/** A row of a table on the page, by what stands in its first cell. */
const rowOf = (key: string, text = PAGE) => { const line = text.split('\n').find((l) => l.startsWith(`| ${key} |`)); assert.ok(line, `the page has a row for ${key}`); return line.split('|').slice(1, -1).map((c) => c.trim()); };
const num = (s: string) => Number(s.replace(/,/g, ''));

test('the file has the shape of the old page of materials, with the kinds of work where that page had needs', () => {
  assert.deepEqual(Object.keys(DEEDS), ['strike', 'rub', 'cut', 'split', 'twist', 'weave', 'pierce', 'shape', 'join', 'enclose', 'blow', 'char', 'heat', 'mix', 'soak', 'beat', 'pour', 'dig', 'bury']);
  assert.deepEqual(Object.keys(WORK), ['cut', 'dig', 'rub', 'carry', 'heat']);
  assert.equal(NEEDS, WORK);
  const raw = Object.values(LAND);
  assert.ok(raw.length >= 25 && raw.length <= 35, `about 30 raw stuffs, not ${raw.length}`);
  for (const x of raw) {
    assert.ok(x.wild && x.depth === 0 && x.kg > 0 && x.hours >= 0 && x.from.length === 0 && x.where.length > 0, x.name);
    for (const w of x.where) assert.ok(['plain', 'forest', 'hill', 'mountain', 'river', 'shore'].includes(w), `${x.name} lies on ${w}`);
    // what a count takes for the properties of a thing: every number on it but hours and depth
    assert.deepEqual(Object.keys(x).filter((q) => typeof (x as never)[q] === 'number' && q !== 'hours' && q !== 'depth'), [...PROPS, 'kg']);
    for (const p of PROPS) assert.ok(Number.isFinite(x[p]), `${x.name}.${p}`);
  }
  for (const d of Object.keys(DEEDS)) assert.ok(SET[d].length >= 1 && SET[d].length <= 3, `${d} has one to three settings`);
  for (const [lo, hi, usual] of Object.values(SET).flat()) assert.ok(lo <= usual && usual <= hi);
  for (const w of Object.values(WORK)) for (const x of [...raw, HAND]) assert.ok(Number.isFinite(w(x)) && w(x) >= 0);
});

test('the file contains none of the words plough, kiln, loom, gear, axe or mill', () => {
  for (const w of ['plough', 'kiln', 'loom', 'gear', 'axe', 'mill']) assert.ok(!FILE.toLowerCase().includes(w), `"${w}" stands in the file`);
});

test('no deed and no law names a stuff', () => {
  const a = FILE.indexOf('// LAND:'), b = FILE.indexOf('// END OF LAND');
  assert.ok(a > 0 && b > a);
  const laws = FILE.slice(0, a) + FILE.slice(b);
  for (const name of [...Object.keys(LAND), ...RAW.map((r) => r[0])]) assert.ok(!new RegExp(`\\b${name}\\b`, 'i').test(laws), `"${name}" is named outside the list of raw stuffs`);
});

test('deeds and laws read properties only', () => {
  const k = kit(), read = new Set<string>(), watch: ProxyHandler<Thing> = { get: (x, q) => { if (typeof q === 'string') read.add(q); return (x as never)[q]; }, ownKeys: (x) => { for (const q of Object.keys(x)) read.add(q); return Reflect.ownKeys(x); } };
  const pool = [...Object.values(LAND), HAND, ...Object.values(k).filter((x): x is Thing => typeof x === 'object')];
  for (const d of Object.keys(DEEDS)) for (const a of pool) for (const t of pool) DEEDS[d](new Proxy(a, watch), new Proxy(t, watch));
  for (const w of Object.values(WORK)) for (const x of pool) w(new Proxy(x, watch));
  assert.deepEqual([...read].filter((q) => !(PROPS as string[]).includes(q) && q !== 'kg' && q !== 'name'), []);
  // the same stuff under another name gets the same answer from every deed
  const twin = { ...LAND.flint, name: 'thing', key: 'thing' }, strip = (r: ReturnType<(typeof DEEDS)[string]>) => r && { ...r, name: '' };
  for (const d of Object.keys(DEEDS)) for (const t of pool) { assert.deepEqual(strip(DEEDS[d](twin, t)), strip(DEEDS[d](LAND.flint, t)), d); if (!t.name.includes('flint')) assert.deepEqual(DEEDS[d](t, twin)?.s, DEEDS[d](t, LAND.flint)?.s, d); }
});

test('two things made the same way from the same stuff are the same kind', () => {
  const L = LAND, a = M('rub', L.sticks, L.wood), b = M('rub', L.sticks, L.wood);
  assert.equal(a, b);
  assert.equal(M('heat', L.meat, a), M('heat', L.meat, b));
  assert.equal(make('rub', L.bone, L.sandstone, [3]), make('rub', L.bone, L.sandstone, [3]));
  assert.notEqual(make('rub', L.bone, L.sandstone, [3]), make('rub', L.bone, L.sandstone, [2]));
  assert.equal(make('rub', L.bone, L.sandstone, [SET.rub[0][2]]), make('rub', L.bone, L.sandstone)); // the usual setting, named or not
  assert.equal(M('twist', L.sinew, L.flint), M('twist', L.sinew)); // the second thing plays no part in twisting
  assert.equal(M('twist', L.sinew).depth, 1);
  // a made thing knows what it is made of and with, and how deep the making went
  const x = M('join', M('join', L.flint, L.sinew), L.sticks);
  assert.equal(x.depth, 2);
  assert.deepEqual([x.from[0].name, x.used[0].name, x.wild], ['flint bound with sinew', 'sticks', false]);
  assert.equal(make('strike', L.grass, L.meat), null);
});

test('every thing has kilos, and a try costs stuff, fuel and hours whatever comes of it', () => {
  const L = LAND, k = kit();
  for (const x of Object.values(k)) if (typeof x === 'object') assert.ok(x.kg > 0 && x.hours >= 0 && Number.isFinite(cost(x)), x.name);
  assert.deepEqual(tried('strike', L.grass, L.meat), { came: false, hours: LAW.look, fuel: 0 });
  const cold = tried('heat', L.granite, k.fire, [1, 2]);
  assert.ok(!cold.came && cold.hours >= 2 && cold.fuel >= 2 * k.fire.burn, 'a stone held in the fire for two hours burns two hours of fuel and stays a stone');
  const good = tried('heat', L['red stone'], k.hearth, [1, 0]);
  assert.ok(good.came && good.fuel > 0 && good.hours > 0);
  // deeds use stuff up: less comes out than went in
  assert.ok(k.coal.kg < L.wood.kg && k.sponge.kg < L['red stone'].kg && k.bar.kg < k.sponge.kg && k.flake.kg < L.flint.kg);
  // and what was used up is in the cost: the fuel of a firing, the lost tries, the worn tool
  assert.ok(k.pot.made.fuel > 0 && k.pot.made.lost > 0 && cost(k.pot) > k.pot.hours + cost(k.raw));
  assert.ok(k.steel.made.worn > 0 || k.wheel.made.worn > 0);
  assert.ok(cost(L.wood, { cut: 110 }) < cost(L.wood) / 5, 'who has a good edge fetches timber in a fraction of the time');
  assert.equal(cost(L.wood, {}, 1.5), 1.5 * cost(L.wood));
});

test('the measured points lie within the ranges the page gives', () => {
  const p = points() as Record<string, number>;
  for (const key of Object.keys(p)) {
    const [, , , lo, hi] = rowOf(key);
    assert.ok(p[key] >= num(lo) && p[key] <= num(hi), `${key}: the laws give ${p[key].toPrecision(4)}, the page allows ${lo} to ${hi}`);
  }
});

test('in twelve worlds drawn from seeds the measured points stay within what the page allows for a drawn world', () => {
  for (const seed of SEEDS) {
    world(seed);
    const p = points() as Record<string, number>;
    for (const key of Object.keys(p)) {
      const [, , , , , lo, hi] = rowOf(key);
      assert.ok(p[key] >= num(lo) && p[key] <= num(hi), `${key} in world ${seed}: the laws give ${p[key].toPrecision(4)}, the page allows ${lo} to ${hi}`);
    }
  }
});

test('a world draws its own values inside the ranges from its seed', () => {
  const mid = Object.values(LAND).map((x) => ({ ...x }));
  for (const [i, r] of RAW.entries()) for (const [p, v] of Object.entries(r[5])) assert.ok(Math.abs(mid[i][p as keyof Stuff] - (typeof v === 'number' ? v : (v[0] + v[1]) / 2)) < 1e-9, `${r[0]}.${p} is the middle of its range`);
  world('rook');
  const a = Object.values(LAND).map((x) => ({ ...x })), inner = INNER.map((x) => ({ ...x }));
  let moved = 0;
  for (const [i, r] of RAW.entries()) {
    for (const [p, v] of Object.entries(r[5])) { const q = a[i][p as keyof Stuff]; if (typeof v === 'number') assert.equal(q, v); else { assert.ok(q >= v[0] && q <= v[1], `${r[0]}.${p}`); moved += +(q !== mid[i][p as keyof Stuff]); } }
    if (r[6]) for (const [p, v] of Object.entries(r[6])) { const q = inner[a[i].core - 1][p as keyof Stuff]; assert.ok(typeof v === 'number' ? q === v : q >= v[0] && q <= v[1], `within ${r[0]}: ${p}`); }
  }
  assert.ok(moved > 150);
  const made = M('rub', LAND.sticks, LAND.wood);
  world('wren');
  assert.notDeepEqual(Object.values(LAND).map((x) => x.tough), a.map((x) => x.tough));
  assert.notEqual(M('rub', LAND.sticks, LAND.wood), made); // nothing made in one world is handed out in another
  world('rook');
  assert.deepEqual(Object.values(LAND).map((x) => ({ ...x })), a);
});

test('ore in a hot fire of charred fuel gives a sponge that has to be beaten', () => {
  const L = LAND, k = kit(), ore = L['red stone'];
  assert.equal(make('heat', ore, k.fire), null); // an open fire of sticks is neither hot enough nor rich in carbon
  assert.equal(make('heat', ore, M('blow', M('enclose', k.fire, L.clay), k.bag, [1])), null); // hot enough is not enough
  assert.equal(make('heat', ore, M('heat', k.coal, k.fire)), null); // rich in carbon is not enough
  const s = k.sponge;
  assert.ok(s.flaw >= 0.3 && s.at >= ore.smelt && s.core === 0 && s.smelt === 0 && s.kg === ore.kg * ore.gives);
  const edge = (x: Thing) => WORK.cut(k.haft(M('rub', x, L.sandstone, [3])), L.wood);
  const once = M('beat', s, L.granite), twice = M('beat', M('heat', once, k.hearth), L.granite, [1]);
  assert.ok(once.flaw < s.flaw && twice.flaw < once.flaw && twice.kg < once.kg && k.bar.flaw < 0.01);
  assert.ok(edge(twice) > 1.03 * edge(once), 'each beating makes a better blade');
  assert.equal(make('beat', L['red stone'], L.granite)?.name, 'crushed red stone'); // the stone itself is brittle and only breaks
  // the metal drinks carbon at red heat in the same fire, and only then does the quench harden it
  assert.equal(make('rub', s, L.sandstone, [3])?.keen ?? 0, 0); // straight from the fire it is too hot to work, and cold it takes only a blunt edge
  assert.ok(M('rub', twice, L.sandstone, [6]).keen > 1.2 * M('rub', once, L.sandstone, [6]).keen);
  const hot = M('heat', twice, k.hearth, [1, 8]), plain = M('heat', twice, k.hearth);
  assert.ok(hot.carbon > 0 && hot.hard > twice.hard && plain.carbon === 0);
  assert.equal(make('soak', plain, L.water), null);
  const q = M('soak', hot, L.water);
  assert.ok(q.hard > hot.hard + 2 && q.tough < hot.tough && q.at === 0);
});

test('clay turns to pot in heat; an open fire loses more of them and burns more than a walled one; a pot boils, which frees more food than roasting', () => {
  const L = LAND, k = kit(), g = L['wild grain'];
  assert.ok(k.raw.plastic > 0 && k.raw.tight === 0 && k.pot.plastic === 0 && k.pot.hard > k.raw.hard + 2 && k.pot.tight >= LAW.holds && k.pot.inAir > 1000);
  assert.ok(k.pot.made.lost > 1.5 * k.potWalled.made.lost, 'an open fire cracks more of what is baked in it');
  assert.ok(k.pot.made.fuel > 1.5 * k.potWalled.made.fuel, 'and burns more for each one');
  assert.ok(k.potWalled.hard > k.pot.hard && k.potWalled.tight > k.pot.tight, 'the hotter the fire, the harder and tighter');
  assert.ok(cost(k.potWalled) < cost(k.pot));
  assert.equal(make('pour', L.water, k.raw), null); // unbaked it holds nothing
  const boiling = M('heat', M('pour', L.water, k.pot), k.fire), boiled = M('heat', g, boiling), roasted = M('heat', g, k.fire, [0.3, 0]);
  assert.equal(boiling.at, LAW.boils);
  assert.ok(boiled.kcal > 1.2 * roasted.kcal && roasted.kcal > 1.5 * g.kcal, `raw ${g.kcal}, roasted ${roasted.kcal}, boiled ${boiled.kcal}`);
  assert.ok(M('heat', g, k.fire).name.startsWith('fire of'), 'dry seed held in the fire burns');
  assert.equal(make('heat', M('pour', L.water, M('shape', L.softwood, k.steel)), k.fire), null); // a hollow that burns cannot stand on the fire
  const meal = M('rub', g, k.quern);
  assert.ok(meal.kcal > g.kcal && meal.kcal < roasted.kcal && meal.inAir < g.inAir);
  assert.ok(M('heat', meal, boiling).kcal > boiled.kcal * 0.99);
});

test('a buried seed grows, by the soil, the wet and how deep the ground was broken', () => {
  const L = LAND, k = kit(), g = L['wild grain'], dug = M('dig', L.earth, k.spade), grown = M('bury', g, dug);
  assert.ok(grown.kg > 2 * g.kg && grown.seed === g.seed && !grown.wild);
  assert.equal(make('bury', g, L.earth), null); // unbroken ground takes nothing
  assert.equal(make('bury', L.flint, dug), null); // nothing grows from what has no seed
  const by = (ground: Thing) => M('bury', g, ground).kg;
  assert.ok(by(M('dig', L.earth, k.spade, [0.3])) > 1.1 * grown.kg && by(M('dig', L.earth, k.spade, [0.03])) < 0.6 * grown.kg, 'deeper broken, more grows');
  assert.ok(by(M('bury', L.dung, dug)) > 1.02 * grown.kg, 'dung dug in makes the ground richer');
  assert.ok(by(M('pour', L.water, dug)) > grown.kg && by(M('dig', L.sand, k.spade)) < 0.3 * grown.kg, 'by the wet and the soil');
  assert.ok(M('bury', g, dug, [0.25]).kg < 0.6 * grown.kg, 'a seed buried too deep does badly');
  assert.ok(M('dig', L.earth, HAND).hours > 5 * dug.hours, 'bare hands break ground many times slower');
  assert.ok(M('dig', L.clay, k.spade).hours > 1.5 * dug.hours, 'heavy ground asks more');
});

test('a joined thing is as strong as its weakest part or join, and a pinned round thing rolls', () => {
  const L = LAND, k = kit(), head = M('rub', L['dark stone'], L['dark stone'], [1.7]);
  const bare = M('join', head, L.sticks), bound = M('join', M('join', head, L.sinew, [1]), L.sticks);
  assert.equal(bound.tough, Math.min(head.tough, L.sticks.tough, L.sinew.tough));
  assert.equal(bare.tough, LAW.fit * Math.min(head.tough, L.sticks.tough));
  assert.ok(WORK.cut(bound, L.wood) > 1.2 * WORK.cut(bare, L.wood) && WORK.cut(bound, L.wood) > WORK.cut(head, L.wood), 'a head that is bound on cuts better than one jammed on, and better than one held in the hand');
  // a finished tool is no better handle than the stick in it: joining again never makes anything stronger
  const again = make('join', head, bound);
  assert.ok(!again || again.tough <= bound.tough);
  assert.ok(lasts(bound) === Math.min(lasts(head), lasts(L.sticks), lasts(L.sinew)) && lasts(bound, true) === Math.min(lasts(L.sticks, true), lasts(L.sinew, true)));
  const disc = M('cut', L.wood, k.steel, [0.05]), holed = M('pierce', disc, k.flake, [0.3]);
  assert.equal(WORK.carry(disc), LAW.bare.carry); // a round thing by itself carries nothing
  assert.equal(WORK.carry(holed), LAW.bare.carry);
  assert.ok(k.wheel.pin > 0 && WORK.carry(k.wheel) > 2 * (WORK.carry(k.bag) + k.bag.kg), `on a pin it rolls: ${WORK.carry(k.wheel)} kilos`);
  assert.equal(M('join', disc, L.sticks).pin, 0); // without a hole there is nothing to pin: it is a lump on a stick
  const square = M('join', M('pierce', M('cut', M('split', L.wood, k.steel), k.steel, [0.05]), k.flake, [0.3]), L.sticks);
  assert.equal(square.pin, 0); // what is not round does not turn
});

test('wear goes by hardness and toughness, rot by years in the ground and in the air', () => {
  const L = LAND, k = kit();
  const soft = wear(k.iron, L.wood), hard = wear(k.steel, L.wood), stone = wear(k.stone, L.wood);
  assert.ok(soft.dull > 3 * hard.dull, 'the harder edge is worn dull more slowly');
  assert.ok(stone.chip > 2 * hard.chip && stone.dull < hard.dull * 1.5, 'the brittle edge chips, though it is as hard');
  assert.ok(wear(k.steel, L.granite).hours < wear(k.steel, L.wood).hours / 20, 'hard work wears faster');
  assert.equal(wear(k.steel, L.water).hours, Infinity);
  assert.ok(soft.hours > 0 && Number.isFinite(soft.hours));
  assert.ok(lasts(L.wood, true) < lasts(L.wood) && lasts(L.flint, true) > 1000);
  assert.equal(left(L.wood, lasts(L.wood, true) / 2, true), 0.5);
  assert.equal(left(L.wood, 1e6), 0);
  assert.ok(lasts(M('char', L.sticks, k.fire, [0.2]), true) > 1.2 * lasts(L.sticks, true), 'a charred stake lasts longer in the ground');
  assert.ok(lasts(M('rub', L['wild grain'], k.quern)) < lasts(L['wild grain']), 'meal goes off sooner than seed');
});

test('the one law of work: more power does more, a better thing does more, and no thing helps with a kind of work it has no property for', () => {
  const L = LAND, k = kit();
  assert.ok(WORK.dig(k.spade, L.earth, 800) > 5 * WORK.dig(k.spade, L.earth));
  assert.ok(WORK.cut(k.steel) > WORK.cut(k.iron) && WORK.cut(k.iron) > WORK.cut(k.stone) && WORK.cut(k.stone) > WORK.cut(HAND));
  assert.ok(WORK.dig(k.spade) > WORK.dig(M('rub', L.sticks, L.sandstone, [3])) && WORK.dig(M('rub', L.sticks, L.sandstone, [3])) >= WORK.dig(HAND));
  assert.ok(WORK.rub(k.quern) > 2 * WORK.rub(L.granite) && WORK.rub(L.granite) > WORK.rub(HAND));
  assert.ok(WORK.heat(k.hearth) > 5 * WORK.heat(k.walled) && WORK.heat(k.walled) > 2 * WORK.heat(k.fire) && WORK.heat(k.fire) > 0);
  // bare hands are the floor, and a thing that has nothing to do with a kind of work stays there
  for (const w of ['cut', 'dig', 'rub', 'carry', 'heat'] as const) { assert.equal(WORK[w](HAND), LAW.bare[w]); assert.equal(WORK[w](L.water), LAW.bare[w]); }
  assert.equal(WORK.cut(k.quern), LAW.bare.cut);
  assert.equal(WORK.rub(k.steel), LAW.bare.rub);
  assert.equal(WORK.heat(k.steel), 0);
  // the job that is not named is the one in STD
  assert.equal(WORK.cut(k.steel), WORK.cut(k.steel, STD.cut));
  assert.ok(WORK.cut(k.steel, L.softwood) > WORK.cut(k.steel, L.wood), 'what asks less is cut faster');
});

test('a count that knows nothing of settings can be given them as deeds of their own', () => {
  spread(3);
  const names = Object.keys(DEEDS);
  assert.ok(names.length > 50 && names.includes('rub/0=6') && names.includes('heat/1=12') && names.includes('rub'));
  assert.equal(make('rub/0=6', LAND.bone, LAND.sandstone), make('rub', LAND.bone, LAND.sandstone, [6]));
  assert.deepEqual(DEEDS['rub/0=6'](LAND.bone, LAND.sandstone), DEEDS.rub(LAND.bone, LAND.sandstone, [6]));
  spread(1);
  assert.equal(Object.keys(DEEDS).length, 19);
});

/**
 * The tables of numbers as they have to stand on the page, written from the file itself: the stuffs by groups of properties, the numbers
 * of the laws with what the file says of each, the settings, and the jobs. NATURE_TABLES=1 node tests/nature.test.ts prints them.
 */
function tables(): string[] {
  const show = (v?: number | [number, number]) => (v === undefined ? '' : typeof v === 'number' ? String(v) : `${v[0]} to ${v[1]}`);
  const table = (head: string[], rows: string[][]) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
  const GROUPS: (keyof Stuff)[][] = [['long', 'wide', 'thick'], ['hard', 'tough', 'stiff', 'dense', 'grain', 'cleave'], ['round', 'hole', 'hollow', 'tight', 'warm', 'plastic', 'shine'], ['heat', 'carbon', 'sinter', 'melt', 'smelt', 'bound', 'gives', 'thirst'], ['kcal', 'locked', 'seed', 'firm', 'soil', 'damp'], ['inGround', 'inAir']];
  for (const r of RAW) for (const p of [...Object.keys(r[5]), ...Object.keys(r[6] ?? {})]) assert.ok(GROUPS.flat().includes(p as keyof Stuff), `${r[0]}.${p} has a column on the page`);
  const out = GROUPS.map((cols, g) => {
    const rows: string[][] = [];
    for (const r of RAW) {
      if (g === 0 || cols.some((c) => r[5][c] !== undefined)) rows.push([r[0], ...(g === 0 ? [r[1].split(' ').join(', '), r[2], String(r[3]), show(r[4])] : []), ...cols.map((c) => show(r[5][c]))]);
      if (r[6] && cols.some((c) => r[6]![c] !== undefined)) rows.push([`within ${r[0]}`, ...(g === 0 ? ['', '', '', ''] : []), ...cols.map((c) => show(r[6]![c]))]);
    }
    return table(['Stuff', ...(g === 0 ? ['where', 'got by', 'hours', 'kilos'] : []), ...cols], rows);
  });
  const from = FILE.indexOf('export const LAW = {'), laws: string[][] = [];
  for (const line of FILE.slice(from, FILE.indexOf('\n};', from)).split('\n').slice(1)) {
    const m = line.match(/^  (\w+): (.+?), \/\/ (.*)$/);
    assert.ok(m, `a number of the laws with what it is: ${line}`);
    const v = LAW[m[1] as keyof typeof LAW], b = m[3].match(/^(.*?) \[(.*)\]$/);
    laws.push([`\`${m[1]}\``, typeof v === 'number' ? String(v) : Object.entries(v).map(([q, n]) => `${q} ${n}`).join(', '), b ? b[1] : m[3], b ? b[2] : 'a known value']);
  }
  assert.equal(laws.length, Object.keys(LAW).length);
  out.push(table(['Number', 'Value', 'What it is', 'Its range, and where it is from'], laws));
  out.push(table(['Deed and setting', 'What it sets', 'Least', 'Most', 'Usual'], Object.entries(SET).flatMap(([d, s]) => s.map(([lo, hi, usual, what], j) => [`${d} ${j + 1}`, what, String(lo), String(hi), String(usual)]))));
  out.push(table(['Job', 'The stuff it is measured on'], Object.entries(STD).map(([k, job]) => [`job: ${k}`, Object.entries(job).filter(([p, v]) => v !== 0 && !(p === 'cleave' && v === 1)).map(([p, v]) => `${p} ${v}`).join(', ') || 'nothing: a walk over open ground'])));
  return out;
}
if (process.env.NATURE_TABLES) console.log(tables().join('\n\n'));

test('every number of the file stands on the page', () => {
  // the tables are written from the file, so a number changed in the file and not on the page fails here
  for (const t of tables()) assert.ok(PAGE.includes(t), `the page has the table that begins: ${t.slice(0, 90)}`);
  // every number of the laws says where it is from: a range and a source, a known value, a measured point, or the word GUESS
  for (const [k, v] of Object.entries(LAW)) { const r = rowOf(`\`${k}\``); assert.equal(r[1], typeof v === 'number' ? String(v) : Object.entries(v).map(([q, n]) => `${q} ${n}`).join(', ')); assert.ok(r[3].length > 3, k); }
  // and the page says in plain words what is still written by hand
  for (const phrase of ['ore gives metal in a hot charcoal fire', 'a buried seed grows', 'a pinned round thing rolls', 'clay turns to pot in heat', 'cutting, digging, rubbing, carrying and heating', 'until somebody writes a law for it', 'GUESS']) assert.ok(PAGE.includes(phrase), `the page says: ${phrase}`);
});

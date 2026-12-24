// How far the old experiment's rules can ever go: the exact count, set against the figures that were worked out by hand before it
// was run (the plan of 24 December 2026). Where the count disagrees with a hand figure the test holds the count and names the
// figure that was wrong. Below that: the band rebuilt on the head. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as matter from '../src/sim/matter.ts';
import * as lore from '../src/sim/lore.ts';
import { count, tell, type Count, type Nature } from '../scripts/frontier.ts';
import { band, built, report, switches, type Lore } from '../scripts/bands.ts';

const OLD = matter as unknown as Nature, { LAND, NEEDS, make } = matter;
const two = (v: number) => Math.round(v * 100) / 100;
const at = (c: Count, need: string, depth: number) => two(c.best[need][depth].value);
// both counts are made once and looked at by several tests; the whole of it takes about two seconds
const mended = count(OLD), faulty = count(OLD, { fault: true, depth: 7 });

test('a thing is counted by its 23 properties, and the deeds look at nothing else but its name and whether it is wild', () => {
  assert.equal(mended.props.length, 23);
  assert.deepEqual(mended.reads, ['name', 'wild']);
});

test('two deeds from raw stuff give cutting 2.38, digging 1.11, warmth 0.60 and holding 0.70', () => {
  assert.deepEqual([at(mended, 'cut', 2), at(mended, 'dig', 2), at(mended, 'warm', 2), at(mended, 'hold', 2)], [2.38, 1.11, 0.6, 0.7]);
  assert.equal(mended.best.cut[2].name, 'ground granite on wood');
});

test('without the fault the count ends, and the best anywhere is cutting 2.73, digging 1.11, warmth 0.60 and holding 0.95', () => {
  assert.ok(mended.closed, 'the count did not end');
  const d = mended.depth;
  assert.deepEqual([at(mended, 'cut', d), at(mended, 'dig', d), at(mended, 'warm', d), at(mended, 'hold', d)], [2.73, 1.11, 0.6, 0.95]);
  assert.equal(d, 10);
  assert.equal(mended.things[d], 1329);
  // nothing ever digs or warms better than what two deeds give, which is what the plan staked its remedy on
  assert.equal(mended.best.dig[d].value, mended.best.dig[2].value);
  assert.equal(mended.best.warm[d].value, mended.best.warm[2].value);
});

test('bare iron cuts 2.47 and iron on a handle 2.73, by the count and by making them step by step', () => {
  assert.equal(at(mended, 'cut', 5), 2.47);
  assert.equal(mended.best.cut[5].name, 'metal from red stone');
  assert.equal(at(mended, 'cut', 6), 2.73);
  const sharp = make('strike', LAND.flint, LAND.granite)!, fire = make('rub', LAND.wood, LAND.wood)!, coal = make('smother', LAND.wood, fire)!;
  const blown = make('blow', make('rub', coal, LAND.wood)!, make('sew', LAND.hide, sharp)!)!, iron = make('heat', LAND['red stone'], blown)!, axe = make('haft', iron, LAND.wood)!;
  assert.deepEqual([iron.depth, two(NEEDS.cut(iron)), axe.depth, two(NEEDS.cut(axe))], [5, 2.47, 6, 2.73]);
  // the fault: the finished axe is taken for a handle, and a second head on it cuts 3.38
  const twice = make('haft', iron, axe)!;
  assert.deepEqual([twice.depth, two(NEEDS.cut(twice))], [7, 3.38]);
});

test('with the fault the count has no end: a second iron head cuts 3.38 at seven deeds, and the things multiply', () => {
  assert.ok(!faulty.closed);
  assert.equal(at(faulty, 'cut', 7), 3.38);
  assert.equal(faulty.best.cut[7].name, 'metal from red stone on metal from red stone on wood');
  assert.deepEqual(faulty.things, [12, 23, 58, 149, 395, 1016, 3260, 19909]);
  // the fault does nothing before a tool on a handle exists, so the first two steps are the same either way
  assert.deepEqual(faulty.things.slice(0, 3), mended.things.slice(0, 3));
});

test('23 different things after one step, and 58 after two: the hand figure of 72 counted names', () => {
  assert.equal(mended.things[1], 23);
  assert.equal(mended.things[2], 58); // WRONG BY HAND: 72
  // tried one by one, two steps give 72 different names; fourteen of them are a thing that has another name already
  const plain = count(OLD, { plain: true, depth: 2 });
  assert.equal(plain.names[2], 72);
  assert.equal(plain.things[2], 58);
  const a = make('heat', LAND['wild grain'], make('rub', LAND.wood, LAND.wood)!)!, b = make('heat', make('grind', LAND['wild grain'], LAND.granite)!, make('rub', LAND.wood, LAND.wood)!)!;
  assert.notEqual(a.name, b.name);
  assert.deepEqual(mended.props.map((k) => (a as never)[k]), mended.props.map((k) => (b as never)[k]));
});

test('the quick way of counting gives what trying every pair one by one gives', () => {
  // to six deeds here, which holds every best value, and to five with the fault, where one by one gets slow; the whole count
  // without the fault was set side by side once by hand (1,329 things both ways)
  for (const [fault, depth] of [[false, 6], [true, 5]] as const) {
    const quick = count(OLD, { fault, depth }), plain = count(OLD, { fault, depth, plain: true });
    assert.deepEqual(quick.things, plain.things);
    assert.deepEqual(quick.states, plain.states);
    assert.deepEqual([quick.pairs, quick.gives], [plain.pairs, plain.gives]);
    for (const n of quick.needs) assert.deepEqual(quick.bare[n], plain.bare[n], n);
  }
});

test('beyond two deeds there are six steps of more than 3%, none of them for digging or warmth', () => {
  const late = (n: string) => mended.steps[n].filter((s) => s.depth > 2).map((s) => `${s.depth} ${s.name}`);
  assert.deepEqual(late('cut'), ['5 metal from red stone', '6 metal from red stone on wood']);
  assert.deepEqual(late('hold'), ['3 fired clay pot', '4 hard-fired clay pot']);
  assert.deepEqual(late('look'), ['6 beads of metal from green stone']);
  assert.deepEqual(late('food'), ['4 cooked sown grain']);
  assert.deepEqual([late('dig'), late('warm')], [[], []]);
  // the plan expected 5 to 12, and said its sums were wrong from 20 on; taking every rung of 3% that exists, there are 9
  const rungs = mended.needs.reduce((a, n) => a + mended.over2[n].length, 0);
  assert.equal(rungs, 9);
  assert.deepEqual([mended.over2.dig, mended.over2.warm], [[], []]);
});

test('food for an hour of work with the best tools of each depth: 3,176 kcal after two deeds and 3,411 at the best', () => {
  // by hand: 3,174 and 3,384. The count finds a cheaper fire (wood rubbed on grass) and a cheaper stick to sow with.
  assert.deepEqual([Math.round(mended.best.food[0].value), Math.round(mended.best.food[2].value), Math.round(mended.best.food[mended.depth].value)], [367, 3176, 3411]);
  assert.equal(mended.best.food[mended.depth].name, 'cooked sown grain');
  // the recipe the count names costs what the file's own cost() says, with the best cutter and digger there are
  const best = mended.best.food[mended.depth], kit = { cut: mended.bare.cut[mended.depth], dig: mended.bare.dig[mended.depth] };
  const stick = make('sharpen', LAND.wood, make('sharpen', LAND.granite, make('strike', LAND.flint, LAND.granite)!)!)!, grain = make('heat', make('sow', LAND['wild grain'], stick)!, make('rub', LAND.wood, LAND.grass)!)!;
  assert.equal(grain.key, best.recipe);
  assert.ok(Math.abs(grain.kcal / matter.cost(grain, kit, 1.5) - best.value) < 1e-9);
});

test('the count knows no material and no deed by name: a made-up page about nature is counted the same way', () => {
  // two raw things and one deed that lays one on another, up to a height of 4; a second deed looks at how the thing was made
  type Lump = { key: string; name: string; from: Lump[]; used: Lump[]; hours: number; depth: number; height: number };
  const lump = (name: string, height: number): Lump => ({ key: name, name, from: [], used: [], hours: 1, depth: 0, height });
  const tiny: Nature = {
    LAND: { pebble: lump('pebble', 1), rock: lump('rock', 2) },
    DEEDS: { stack: (a: Lump, t: Lump) => (a.height + t.height <= 4 ? { s: { height: a.height + t.height } } : null), peek: (a: Lump) => (a.hours > 5 ? { s: {} } : null) },
    make: (deed, a: Lump, t: Lump) => { const c = tiny.DEEDS[deed](a, t) as { s: Partial<Lump> } | null; return c && { ...a, ...c.s, key: `${deed}(${a.key},${t.key})`, name: `${a.name}+${t.name}`, from: [a, t], used: [], depth: 1 + Math.max(a.depth, t.depth) }; },
    NEEDS: { tall: (x: Lump) => x.height },
  };
  for (const plain of [false, true]) {
    const c = count(tiny, { fault: true, plain });
    assert.ok(c.closed);
    assert.deepEqual(c.props, ['height']);
    assert.deepEqual(c.things, [2, 4]); // heights 1 and 2, then 3 and 4
    assert.deepEqual(c.bare.tall, [2, 4]);
  }
  // one deed read the hours, which is no property: the count says so, because then a count by properties may be wrong
  assert.deepEqual(count(tiny, { fault: true }).reads, ['hours']);
  assert.match(tell(count(tiny, { fault: true })), /NOT ONLY NAME AND WILD/);
  // without the fault a stack is no base for another stack: 1 on 1, 1 on 2, 2 on 1 and 2 on 2 are all there is
  assert.deepEqual(count(tiny).things, [2, 4]);
});

test('a finished tool, hollowed, can still be tied to a second handle: forbidding that too changes no best value', () => {
  const strict = count(OLD, { strict: true });
  assert.ok(strict.closed);
  assert.deepEqual([strict.depth, strict.things[strict.depth]], [9, 959]);
  for (const n of strict.needs) assert.equal(strict.best[n][strict.depth].value, mended.best[n][mended.depth].value, n);
  assert.deepEqual(strict.steps, mended.steps);
});

// The band. `plain` is the old band as it was, and these are figures of the old script itself for one band of 250 years:
// node scripts/invent.ts raised out.json 1 250 round3, on the branch open-invention at 732056e.
test('the plain band is the band of the old script: the same name gives the same band', () => {
  const b = band(null, 'round3-0', { on: 'plain' }, 250);
  assert.equal(b.on, 'plain');
  assert.equal(b.first.length, 10);
  assert.deepEqual(b.first.slice(0, 5), [[1, 'ground granite', 'cut+dig', 1], [1, 'fire of wood', 'warm', 1], [4, 'sharp flint', 'cut+dig', 1], [14, 'hollowed wood', 'hold', 2], [17, 'hollowed green stone', 'hold', 2]]);
  assert.deepEqual(b.first.at(-1), [211, 'sewn hide', 'warm', 2]);
  assert.deepEqual([b.way.tries, b.way.nothing, b.way.again, b.way.known, b.way.coal, b.way.wall], [12081, 11600, 45, 333709, 0, 1101]);
  assert.deepEqual(b.curve.map((c) => c.map((v) => +v.toFixed(6))), [[1.188571, 0.557143, 0.686, 0.392, 929.192952, 0.15], [1.188571, 0.557143, 0.7, 0.4, 946.366009, 0.5]]);
  assert.deepEqual(b.steps, { charcoal: { made: 1, year: 105, kept: 1 } });
});

test('while the head has no bodies the old band stands in for old, and head cannot be run', () => {
  const empty = { ...lore, keep: () => -1, learn: () => false, see: () => false, hear: () => false, tell: () => -1, vary: () => -1, raise: () => 0 } as Lore;
  assert.ok(!built(empty));
  const { on, ...stood } = band(empty, 'round3-0', { on: 'old' }, 40), { on: _plain, ...plain } = band(null, 'round3-0', { on: 'plain' }, 40);
  assert.equal(on, 'plain');
  assert.deepEqual(stood, plain);
  assert.throws(() => band(empty, 'round3-0', { on: 'head' }, 40), /no bodies/);
});

test('on the head, both searches run, the same name gives the same band twice, and another name another band', (t) => {
  if (!built(lore)) return t.skip('src/sim/lore.ts has empty bodies here');
  for (const on of ['old', 'head'] as const) {
    const a = band(lore, 'twice-1', { on }, 60), b = band(lore, 'twice-1', { on }, 60), c = band(lore, 'twice-2', { on }, 60);
    assert.equal(a.on, on);
    assert.deepEqual(a, b);
    assert.notDeepEqual(a.first, c.first);
    assert.ok(a.way.tries > 1000 && a.first.length >= 3, `${on}: ${a.way.tries} tries and ${a.first.length} useful things in 60 years`);
    // the head never tries a way it knows, so it never makes again what it has; the old search does now and then
    if (on === 'head') assert.equal(a.way.again, 0);
  }
});

test('children are taught what their carers have by them: taught every way, a head fills with what does not work', (t) => {
  if (!built(lore)) return t.skip('src/sim/lore.ts has empty bodies here');
  const ways = (b: ReturnType<typeof band>) => b.way.ways / b.way.people, held = band(lore, 'taught-1', {}, 200), all = band(lore, 'taught-1', { all: true }, 200);
  assert.ok(ways(held) < 150, `${ways(held).toFixed(0)} ways a head`);
  assert.ok(ways(all) > 3 * ways(held), `${ways(all).toFixed(0)} against ${ways(held).toFixed(0)} ways a head`);
  assert.ok(all.way.nogood / all.way.ways > 0.9);
});

test('the report puts the files of one kind together and reads a file of the old script', () => {
  const b = band(null, 'round3-0', { on: 'plain' }, 100), file = (kind: string) => ({ kind, years: 100, on: 'plain', how: switches('plain'), guesses: null, bands: [b] });
  const text = report([file('plain'), file('plain'), { kind: 'raised', years: 100, bands: [b] } as never]);
  assert.match(text, /BANDS: plain 2 of 100 years, raised 1 of 100 years/);
  assert.match(text, /PUT TO USE AT LEAST ONCE/);
});

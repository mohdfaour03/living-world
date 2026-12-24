// The head: one list of ways in every person's head, and what must hold of choosing, learning, telling and trying. Run with: npm test
// Nothing here starts a world. The head knows nothing of the simulation, so every test hands it plain numbers.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as lore from '../src/sim/lore.ts';

const guesses = { ...lore.HEAD };
afterEach(() => { Object.assign(lore.HEAD, guesses); });
const out = (came: number, ticks: number, kinds: number[] = [], amounts: number[] = []): lore.Outcome => ({ came, ticks, kinds, amounts });
const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const row = (h: lore.Head, w: number) => lore.list(h).find((r) => r.way === w)!;
let deeds = 1000; // every test takes deeds of its own, so that no test knows another's ways
const deed = () => deeds++;
// One need, half met, weighing 1,000: a rise of 0.001 is then worth 1 in the unit of drive (0.999, since the lack is squared).
const HALF = [0.5], HEAVY = [1000], N0 = lore.need(0);
const worth = (v: number) => out(1, 1, [N0], [0.001 * v]);

test('the file imports nothing but the dice, and uses neither chance of its own nor the clock', () => {
  const src = readFileSync(new URL('../src/sim/lore.ts', import.meta.url), 'utf8');
  const imports = src.split(/\r?\n/).filter((l) => /^\s*import\b/.test(l) || /\brequire\(/.test(l));
  assert.deepEqual(imports, ["import { RNG, hashSeed } from './rng.ts';"]);
  for (const word of ['Math.random', 'Date.now', 'new Date', 'performance.']) assert.ok(!src.includes(word), `${word} is in the file`);
});

test('every name of the first morning is there with its argument shape', () => {
  // the count of arguments before the first one with a default, as the published file had it
  const shapes: Record<string, number> = { intern: 5, born: 3, drive: 2, choose: 7, learn: 6, see: 7, hear: 4, tell: 4, vary: 4, keep: 4, raise: 7, keepBy: 2, read: 1, dice: 1, way: 1, need: 1, list: 3, pays: 4, setWorth: 3, at: 2, atKind: 2, holds: 2 };
  const all = lore as unknown as Record<string, unknown>;
  for (const [name, n] of Object.entries(shapes)) {
    assert.equal(typeof all[name], 'function', name);
    assert.equal((all[name] as (...a: unknown[]) => unknown).length, n, `${name} takes ${n}`);
  }
  for (const k of ['look', 'stray', 'power', 'least', 'half', 'odd', 'told', 'seen', 'tellOdd', 'tellChild', 'start', 'fresh', 'better', 'beyond', 'tries', 'heed']) assert.equal(typeof (lore.HEAD as Record<string, number>)[k], 'number', k);
  assert.deepEqual([lore.OUT, lore.NOBODY, lore.SLOT.deed, lore.SLOT.what, lore.SLOT.with, lore.SLOT.part], [4, -1, 0, 1, 2, 3]);
  assert.equal(typeof lore.Head.prototype.toJSON, 'function');
});

test('the same five things are the same way for everybody, and a need is written below 0', () => {
  const d = deed(), a = lore.intern(d, 3, 4, 2), b = lore.intern(d, 3, 4, 2), c = lore.intern(d, 3, 4, 2, [1.5]);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.deepEqual({ ...lore.way(c), set: [...lore.way(c).set] }, { id: c, deed: d, what: 3, with: 4, part: 2, set: [1.5] });
  assert.equal(lore.need(0), -1);
  assert.equal(lore.need(lore.need(5)), 5);
  assert.equal(lore.dice('a town').next(), lore.dice('a town').next());
  const x = lore.dice(7); x.next(); const y = lore.dice(1); y.state = x.state;
  assert.equal(x.next(), y.next());
});

test('how badly off somebody is: weight times lack squared, and more than enough counts as enough', () => {
  near(lore.drive([0.5, 1, 0], [0.2, 0.3, 0.1]), 0.2 * 0.25 + 0 + 0.1);
  assert.equal(lore.drive([1.4, 1], [5, 5]), 0);
  lore.HEAD.power = 1;
  near(lore.drive([0.5], [0.2]), 0.1);
});

test('doing a way: the belief is the mean of what came of it, and then moves by a twentieth', () => {
  const h = lore.born(1, 1, 48), w = lore.intern(deed(), 0, 0, 0);
  for (const v of [1, 2, 3]) lore.learn(h, 5, w, worth(v), HALF, HEAVY);
  const r = row(h, w);
  near(r.amounts[0], 0.002);
  assert.deepEqual([r.evidence, r.times, r.last, r.from, r.came, r.ticks, r.kinds[0]], [3, 3, 5, lore.NOBODY, 1, 1, N0]);
  near(r.sure, 0.75);
  for (let i = 0; i < 97; i++) lore.learn(h, 5, w, worth(2), HALF, HEAVY);
  const before = row(h, w).amounts[0];
  lore.learn(h, 5, w, worth(4), HALF, HEAVY); // evidence is 100: 1 / 101 is less than the least, 0.05
  near(row(h, w).amounts[0], before + 0.05 * (0.004 - before), 1e-5);
});

test('a try that came to nothing moves how often it works and how long it takes, and says nothing of what it brings', () => {
  const h = lore.born(1, 1, 48), w = lore.intern(deed(), 0, 0, 0);
  lore.learn(h, 0, w, out(0, 9), HALF, HEAVY);
  assert.deepEqual([row(h, w).came, row(h, w).kinds.length, row(h, w).ticks], [0, 0, 9]);
  lore.learn(h, 0, w, out(1, 3, [N0], [0.004]), HALF, HEAVY);
  lore.learn(h, 0, w, out(1, 3, [N0], [0.002]), HALF, HEAVY);
  const r = row(h, w);
  near(r.came, 2 / 3, 1e-6);
  near(r.amounts[0], 0.003, 1e-6); // the mean of the two tries that came to anything, not of all three
  near(r.ticks, 5, 1e-6);
});

test('evidence loses half its weight in two years', () => {
  const h = lore.born(1, 1, 48), w = lore.intern(deed(), 0, 0, 0);
  lore.learn(h, 10, w, worth(1), HALF, HEAVY);
  assert.equal(lore.choose(h, lore.dice(1), 10 + 96, 0, HALF, HEAVY), w);
  near(row(h, w).evidence, 0.5, 1e-6);
  lore.HEAD.half = 1;
  lore.choose(h, lore.dice(1), 10 + 96 + 48, 0, HALF, HEAVY);
  near(row(h, w).evidence, 0.25, 1e-6);
});

test('a result far from the belief marks the way as odd, for good', () => {
  const h = lore.born(1, 1, 48), w = lore.intern(deed(), 0, 0, 0), world = lore.dice('odd');
  let said = 0;
  for (let i = 0; i < 40; i++) if (lore.learn(h, 0, w, worth(5 + 0.1 * world.normal()), HALF, HEAVY)) said++;
  assert.ok(said <= 6, `${said} of 40 ordinary results surprised`);
  const was = row(h, w).odd;
  assert.equal(lore.learn(h, 0, w, worth(9), HALF, HEAVY), true);
  assert.equal(row(h, w).odd, true);
  for (let i = 0; i < 40; i++) lore.learn(h, 0, w, worth(5), HALF, HEAVY);
  assert.equal(row(h, w).odd, true);
  assert.equal(typeof was, 'boolean');
  // a way new to them cannot surprise: nothing was believed of it
  assert.equal(lore.learn(h, 0, lore.intern(deed(), 0, 0, 0), worth(50), HALF, HEAVY), false);
});

test('seeing counts half a doing and is not a doing of one\'s own', () => {
  const h = lore.born(1, 1, 48), w = lore.intern(deed(), 7, 0, 0);
  lore.learn(h, 0, lore.intern(deed(), 0, 0, 0), worth(2), HALF, HEAVY);
  const time = h.time;
  assert.equal(lore.see(h, 3, w, out(1, 4, [N0, 7], [0.003, 2]), HALF, HEAVY, 99), false);
  const r = row(h, w);
  assert.deepEqual([r.evidence, r.times, r.last, r.from, r.came, r.ticks], [0.5, 0, -1, 99, 1, 4]);
  near(r.amounts[0], 0.003);
  assert.equal(h.time, time); // what a tick of their own time brings is not moved by what others do
  assert.equal(h.worth[lore.atKind(h, 7)], 0);
  lore.see(h, 3, w, out(1, 4, [N0, 7], [0.005, 2]), HALF, HEAVY, 98);
  near(row(h, w).amounts[0], 0.004); // two seeings pool evenly
  assert.equal(row(h, w).from, 99);
});

test('being told counts 0.3 of a doing, and a way heard twice is pooled by weight', () => {
  const w = lore.intern(deed(), 0, 0, 0), a = lore.born(11, 1, 48), b = lore.born(12, 1, 48), h = lore.born(1, 1, 48);
  for (let i = 0; i < 10; i++) { lore.learn(a, 0, w, worth(1), HALF, HEAVY); lore.learn(b, 0, w, worth(3), HALF, HEAVY); }
  lore.hear(h, 2, a, w);
  let r = row(h, w);
  near(r.evidence, 0.3);
  near(r.amounts[0], 0.001);
  assert.deepEqual([r.times, r.last, r.from], [0, -1, 11]);
  lore.hear(h, 2, b, w);
  r = row(h, w);
  near(r.evidence, 0.6);
  near(r.amounts[0], 0.002);
  assert.equal(r.from, 11);
  // their own doings against a telling: three doings of 1, told 3
  const own = lore.born(2, 1, 48);
  for (let i = 0; i < 3; i++) lore.learn(own, 0, w, worth(1), HALF, HEAVY);
  lore.hear(own, 0, b, w);
  near(row(own, w).amounts[0], 0.001 + (0.3 / 3.3) * 0.002, 1e-5);
  near(row(own, w).evidence, 3.3);
  // nothing happens when the teller does not know the way, and a telling counts double when people heed twice as much
  assert.equal(lore.hear(h, 2, a, lore.intern(deed(), 0, 0, 0)), false);
  lore.HEAD.heed = 2;
  const keen = lore.born(3, 1, 48);
  lore.hear(keen, 0, a, w);
  near(row(keen, w).evidence, 0.6);
});

test('tried, no good is told like anything else, and stuff nobody has had is worth what the teller says', () => {
  const w = lore.intern(deed(), 0, 0, 0), job = lore.intern(deed(), 40, 0, 0), a = lore.born(11, 1, 48), h = lore.born(1, 1, 48);
  lore.learn(a, 0, w, out(0, 2), HALF, HEAVY);
  lore.setWorth(a, 40, 7);
  lore.learn(a, 0, job, out(1, 6, [40], [1]), HALF, HEAVY);
  lore.hear(h, 0, a, w);
  assert.deepEqual([row(h, w).came, row(h, w).kinds.length], [0, 0]);
  lore.hear(h, 0, a, job);
  near(h.worth[lore.atKind(h, 40)], 7);
  near(row(h, job).pays, 7, 1e-5);
});

test('telling: a way is told the oftener the more it is used, three times likelier if odd, three times likelier to a child in care', () => {
  const d = lore.dice('tell'), h = lore.born(1, 1, 48), x = lore.intern(deed(), 0, 0, 0), y = lore.intern(deed(), 0, 0, 0), never = lore.intern(deed(), 0, 0, 0);
  for (let i = 0; i < 10; i++) lore.learn(h, 0, x, worth(2), HALF, HEAVY);
  for (let i = 0; i < 30; i++) lore.learn(h, 0, y, worth(2), HALF, HEAVY);
  lore.see(h, 0, never, worth(2), HALF, HEAVY, 5);
  const count = (chance: number, child: boolean) => { const n = { x: 0, y: 0, none: 0, other: 0 }; for (let i = 0; i < 20000; i++) { const t = lore.tell(h, d, chance, child); if (t === x) n.x++; else if (t === y) n.y++; else if (t < 0) n.none++; else n.other++; } return n; };
  let n = count(1, false);
  assert.deepEqual([n.none, n.other], [0, 0]);
  near(n.x / 20000, 0.25, 0.05);
  n = count(0.2, false);
  near(n.none / 20000, 0.8, 0.02);
  n = count(0.2, true);
  near(n.none / 20000, 0.4, 0.04);
  assert.equal(lore.tell(h, d, 0.5, true) >= -1, true);
  h.odd[lore.at(h, x)] = 1; // only the head's own file may write its lists; a test may, to set a scene
  n = count(1, false);
  near(n.x / 20000, 0.5, 0.04);
  assert.equal(lore.tell(lore.born(2, 1, 48), d, 1, false), -1);
});

test('choosing weighs only what can be begun in this part of the day, and no more than fourteen ways', () => {
  const d = lore.dice('choose'), n = 40, dd = deed();
  // a head written by hand: 40 ways for part 1, each believed to bring a little more than the one before, and one way for part 2
  const made = lore.read({ v: 1, who: 1, year: 48, relief: [0], deed: [...Array(n).fill(dd), dd], what: [...Array(n).keys(), 0], with: Array(n + 1).fill(0), part: [...Array(n).fill(1), 2],
    share: Array(n + 1).fill(1), ticks: Array(n + 1).fill(1), outKind: Array.from({ length: (n + 1) * 4 }, (_, i) => (i % 4 === 0 ? N0 : 0)), outAmt: Array.from({ length: (n + 1) * 4 }, (_, i) => (i % 4 === 0 ? 0.0001 * (1 + i / 4) : 0)) });
  const id = (k: number) => lore.intern(dd, k, 0, 1);
  assert.equal(lore.choose(made, d, 0, 0, HALF, HEAVY), -1);
  assert.equal(lore.choose(made, d, 0, 2, HALF, HEAVY), lore.intern(dd, 0, 0, 2));
  assert.equal(lore.choose(made, d, 0, 1, HALF, HEAVY), id(39)); // nothing ever varied, so nothing is doubted: the believed best
  const asked: number[] = [];
  assert.equal(lore.choose(made, d, 0, 1, HALF, HEAVY, (w) => { asked.push(lore.way(w).what); return true; }), id(39));
  assert.equal(asked.length, 14);
  assert.deepEqual(asked.slice(0, 12), [39, 38, 37, 36, 35, 34, 33, 32, 31, 30, 29, 28]); // from the believed best downwards
  assert.ok(asked.slice(12).every((k) => k < 28) && new Set(asked).size === 14);
  // the three best cannot be begun: the next is taken, and each way is asked once
  const seen: number[] = [];
  assert.equal(lore.choose(made, d, 0, 1, HALF, HEAVY, (w) => { seen.push(w); return lore.way(w).what < 37; }), id(36));
  assert.equal(new Set(seen).size, seen.length);
  assert.equal(lore.choose(made, d, 0, 1, HALF, HEAVY, () => false), -1);
  // the two taken at random change from choice to choice
  const strays = new Set<number>();
  for (let i = 0; i < 60; i++) { let k = 0; lore.choose(made, d, 0, 1, HALF, HEAVY, (w) => { if (++k > 12) strays.add(lore.way(w).what); return true; }); }
  assert.ok(strays.size > 20, `${strays.size} different ways were looked at beyond the twelve`);
  lore.HEAD.look = 3; lore.HEAD.stray = 0;
  let k = 0;
  lore.choose(made, d, 0, 1, HALF, HEAVY, () => { k++; return true; });
  assert.equal(k, 3);
});

test('nobody eats for a hunger they do not have, and a long way has to bring more than a short one', () => {
  const d = lore.dice('sums'), dd = deed(), eat = lore.intern(dd, 0, 0, 0), rest = lore.intern(dd, 1, 0, 0);
  const h = lore.read({ v: 1, who: 1, year: 48, relief: [0, 0], deed: [dd, dd], what: [0, 1], with: [0, 0], part: [0, 0], share: [1, 1], ticks: [1, 1],
    outKind: [lore.need(0), 0, 0, 0, lore.need(1), 0, 0, 0], outAmt: [0.5, 0, 0, 0, 0.1, 0, 0, 0] });
  assert.equal(lore.choose(h, d, 0, 0, [0.2, 0.5], [1, 1]), eat);
  assert.equal(lore.choose(h, d, 0, 0, [1, 0.5], [1, 1]), rest);
  // a brings 1 in ten ticks and b 0.3 in one. Somebody whose tick usually brings 0.2 takes b, somebody whose time brings nothing takes a
  const a = lore.intern(dd, 2, 0, 1), b = lore.intern(dd, 3, 0, 1);
  const s = { v: 1 as const, who: 1, year: 48, relief: [0], deed: [dd, dd], what: [2, 3], with: [0, 0], part: [1, 1], share: [1, 1], ticks: [10, 1], outKind: [N0, 0, 0, 0, N0, 0, 0, 0], outAmt: [0.001, 0, 0, 0, 0.0003, 0, 0, 0] };
  assert.equal(lore.choose(lore.read({ ...s, time: 0 }), d, 0, 1, HALF, HEAVY), a);
  assert.equal(lore.choose(lore.read({ ...s, time: 0.2 }), d, 0, 1, HALF, HEAVY), b);
  near(lore.list(lore.read({ ...s, time: 0.2 }), HALF, HEAVY)[0].pays, 0.999 - 2, 1e-3);
});

test('what an outcome pays is one sum for a doing and for a belief', () => {
  const h = lore.born(1, 2, 48);
  lore.setWorth(h, 3, 2);
  near(lore.pays(h, out(1, 5, [3, lore.need(1)], [4, 0.5]), [1, 0.5], [9, 1]), 4 * 2 + 0.25);
  near(lore.pays(h, out(0, 5, [3], [4]), [1, 0.5], [9, 1]), 0);
  near(lore.pays(h, out(1, 5, [3, lore.need(1)], [4, 0.5])), 8); // no levels, and no relief learned yet: the need counts nothing
  const w = lore.intern(deed(), 3, 0, 0);
  lore.learn(h, 0, w, out(1, 5, [3, lore.need(1)], [4, 0.5]), [1, 0.5], [9, 1]);
  const r = lore.list(h, [1, 0.5], [9, 1])[0];
  near(r.pays, lore.pays(h, r, [1, 0.5], [9, 1]));
  assert.equal(lore.holds(h, 3), false);
  assert.ok(lore.atKind(h, 3) >= 0 && lore.at(h, w) === 0 && lore.at(h, w + 1) === -1);
});

test('what a unit of stuff is worth is learned where it goes in: bread from eating, coin from buying', () => {
  const BREAD = 0, COIN = 1, h = lore.born(1, 1, 48), eat = lore.intern(deed(), BREAD, 0, 0), buy = lore.intern(deed(), BREAD, 0, 0), work = lore.intern(deed(), COIN, 0, 0);
  lore.learn(h, 0, work, out(1, 48, [COIN], [5]), [0.5], [0.2]);
  lore.learn(h, 0, buy, out(1, 6, [BREAD, COIN], [3, -2.4]), [0.5], [0.2]);
  assert.deepEqual([h.worth[lore.atKind(h, BREAD)], h.worth[lore.atKind(h, COIN)], h.time], [0, 0, 0]); // nothing has been used up yet
  lore.learn(h, 0, eat, out(1, 3, [BREAD, N0], [-1, 0.3]), [0.5], [0.2]);
  const fall = 0.2 * (0.25 - 0.04);
  near(h.worth[lore.atKind(h, BREAD)], fall, 1e-6); // a loaf was worth the hunger it took away
  near(h.relief[0], fall / 0.3, 1e-6);
  lore.learn(h, 0, buy, out(1, 6, [BREAD, COIN], [3, -2.4]), [0.5], [0.2]);
  const time = (0.95 * 0.95 * 0.95 * 54) * 0 + h.time; // read below; the sum is checked through the coin
  assert.ok(time > 0);
  assert.ok(h.worth[lore.atKind(h, COIN)] > 0 && h.worth[lore.atKind(h, COIN)] < (3 * fall) / 2.4);
  // a worth the caller gave is left alone, and is left out of what a tick of time brings
  const g = lore.born(2, 1, 48), seek = lore.intern(deed(), 9, 0, 0);
  lore.setWorth(g, 9, 100);
  lore.learn(g, 0, seek, out(1, 6, [9], [1]), [0.5], [0.2]);
  assert.deepEqual([g.worth[lore.atKind(g, 9)], g.time, g.given[lore.atKind(g, 9)]], [100, 0, 1]);
  near(lore.list(g)[0].pays, 100);
});

test('an outcome may name more than four kinds: the belief keeps the four that weigh most', () => {
  const h = lore.born(1, 2, 48), w = lore.intern(deed(), 0, 0, 0);
  for (const k of [1, 2, 3, 4, 5]) lore.setWorth(h, k, k);
  lore.learn(h, 0, w, out(1, 1, [1, 2, 3, 4, 5], [1, 1, 1, 1, 1]), null, null);
  assert.deepEqual(row(h, w).kinds.slice().sort(), [2, 3, 4, 5]);
  assert.equal(lore.atKind(h, 1) >= 0, true);
});

test('with three ways worth 1, 2 and 3 and noise of 1, at least 40 of the last 50 of 200 choices are the best one, on 20 seeds', () => {
  // Each way is done once, as when somebody has watched their own life, and then 200 choices follow, 14 to a day.
  const run = (seed: string) => {
    const d = lore.dice(seed), world = lore.dice(`${seed}/world`), h = lore.born(1, 1, 48), dd = deed(), ways = [1, 2, 3].map((v) => lore.intern(dd, 0, v, 0));
    const doIt = (day: number, w: number) => lore.learn(h, day, w, worth(lore.way(w).with + world.normal()), HALF, HEAVY);
    for (const w of ways) doIt(0, w);
    let best = 0;
    for (let c = 0; c < 200; c++) { const day = 1 + Math.floor(c / 14), w = lore.choose(h, d, day, 0, HALF, HEAVY); if (c >= 150 && w === ways[2]) best++; doIt(day, w); }
    return best;
  };
  const got = Array.from({ length: 20 }, (_, i) => run(`three-${i}`));
  assert.ok(got.every((b) => b >= 40), `the best way in the last 50 choices, seed by seed: ${got.join(' ')}`);
  // The rule can leave a good way written off after a bad first result. How often, on 200 more seeds: said here so that nobody
  // takes the 20 for more than they are.
  const more = Array.from({ length: 200 }, (_, i) => run(`many-${i}`)).filter((b) => b >= 40).length;
  assert.ok(more >= 190, `${more} of 200 further seeds end with the best way in 40 of the last 50`);
});

test('a good way that fails twice at first stays untried for 100 choices in at least one run of five, and comes back after one telling', (t) => {
  // Somebody knows two ways well, worth 1 and 2. A third, worth 3 nine times in ten, fails them twice. They go on for 100 choices,
  // 14 to a day. Then a neighbour who has done it a hundred times tells them of it once, and they go on for 100 more.
  const run = (seed: string) => {
    const d = lore.dice(seed), world = lore.dice(`${seed}/world`), h = lore.born(1, 1, 48), dd = deed();
    const [a, b, c] = [1, 2, 3].map((v) => lore.intern(dd, 0, v, 0));
    const doIt = (who: lore.Head, day: number, w: number, came = 1) => lore.learn(who, day, w, came ? worth(lore.way(w).with + world.normal()) : out(0, 1), HALF, HEAVY);
    for (let i = 0; i < 30; i++) { doIt(h, 0, a); doIt(h, 0, b); }
    doIt(h, 0, c, 0); doIt(h, 0, c, 0);
    const hundred = (from: number) => { let first = -1; for (let i = 0; i < 100; i++) { const day = from + Math.floor(i / 14), w = lore.choose(h, d, day, 0, HALF, HEAVY); if (w === c && first < 0) first = i; doIt(h, day, w, w === c && world.next() >= 0.9 ? 0 : 1); } return first; };
    const untried = hundred(1) < 0;
    const neighbour = lore.born(2, 1, 48);
    for (let i = 0; i < 100; i++) doIt(neighbour, 8, c, world.next() >= 0.9 ? 0 : 1);
    lore.hear(h, 8, neighbour, c);
    return { untried, back: hundred(9), uses: row(h, c).times - 2 };
  };
  const five = Array.from({ length: 5 }, (_, i) => run(`twice-${i}`));
  assert.ok(five.some((r) => r.untried), 'in every run of five they tried it again within 100 choices');
  assert.ok(five.some((r) => r.untried && r.back >= 0), `none of the five came back: ${JSON.stringify(five)}`);
  // Five runs say little. On 200 more: how many stay untried, how many of those try it again within 100 choices of the one telling,
  // and how many of those then keep to it (do it at least 10 times). The bounds are loose on purpose and tuned to nothing.
  const many = Array.from({ length: 200 }, (_, i) => run(`twice-more-${i}`)), stuck = many.filter((r) => r.untried), back = stuck.filter((r) => r.back >= 0);
  t.diagnostic(`of 200 runs ${stuck.length} leave it untried for 100 choices; after one telling ${back.length} of those try it again within 100 choices, and ${back.filter((r) => r.uses >= 10).length} then do it 10 times or more`);
  assert.ok(stuck.length >= 100, `${stuck.length} of 200 runs stay untried`);
  assert.ok(back.length >= 0.75 * stuck.length, `${back.length} of ${stuck.length} come back`);
});

test('a house whose supply fails one day in twenty comes to keep at least twice the days of one whose supply never fails', () => {
  // Every morning somebody buys three loaves if the shelf has any, and the house eats three a day. Ten years.
  const BREAD = 0, COIN = 1, WT = [0.2];
  const house = (seed: string, fails: number) => {
    const world = lore.dice(seed), h = lore.born(1, 1, 48), buy = lore.intern(deed(), BREAD, 0, 1), eat = lore.intern(deed(), BREAD, 0, 2), work = lore.intern(deed(), COIN, 0, 3);
    let level = 0.6, pantry = 3;
    for (let day = 0; day < 480; day++) {
      lore.learn(h, day, work, out(1, 48, [COIN], [5]), [level], WT);
      const empty = world.next() < fails;
      lore.learn(h, day, buy, empty ? out(0, 6) : out(1, 6, [BREAD, COIN], [3, -2.4]), [level], WT);
      if (!empty) pantry += 3;
      for (let m = 0; m < 3; m++) {
        level = Math.max(0, level - 0.25);
        if (pantry < 1) continue;
        const rise = Math.min(1 - level, 0.25);
        lore.learn(h, day, eat, out(1, 3, [BREAD, N0], [-1, rise]), [level], WT);
        level += rise; pantry--;
      }
    }
    return h;
  };
  for (const seed of ['house-a', 'house-b', 'house-c', 'house-d', 'house-e']) {
    const never = house(seed, 0), fails = house(seed, 0.05);
    assert.equal(lore.keepBy(never, BREAD), 1);
    assert.ok(lore.keepBy(fails, BREAD) >= 2 * lore.keepBy(never, BREAD), `${seed}: ${lore.keepBy(fails, BREAD).toFixed(2)} days against ${lore.keepBy(never, BREAD)}`);
    near(fails.lack[lore.atKind(fails, BREAD)], 0.05, 0.6); // the share of days of want is about what the shelf did
    assert.ok(lore.keepBy(house(seed, 0.3), BREAD) > lore.keepBy(fails, BREAD)); // and worse supply, more kept by
  }
  assert.equal(lore.keepBy(lore.born(1, 1, 48), BREAD), 1);
});

test('a day of want counts once, and a day on which they got it after all counts as got', () => {
  const BREAD = 0, h = lore.born(1, 1, 48), buy = lore.intern(deed(), BREAD, 5, 0), c = () => lore.atKind(h, BREAD);
  const got = out(1, 6, [BREAD], [3]), none = out(0, 6);
  lore.learn(h, 0, buy, got, [0.5], [1]);
  assert.deepEqual([h.lack[c()], h.asked[c()], h.wantDay[c()]], [0, 1, 0]);
  lore.learn(h, 1, buy, none, [0.2], [1]);
  lore.learn(h, 1, buy, none, [0.1], [1]);
  near(h.lack[c()], 0.5, 1e-2);
  near(h.worst[c()], 0.81, 1e-6); // the worst they have known for want of it: how badly off they were at the second try
  assert.equal(h.vain[c()], 1);
  lore.learn(h, 1, buy, got, [0.1], [1]); // the shelf was filled again that afternoon
  near(h.lack[c()], 0, 1e-6);
  assert.deepEqual([h.vain[c()], h.wantDay[c()]], [0, 1]);
  // a way that was never believed to bring the stuff in its second slot counts no day: roles and stuff may share numbers
  const sleep = lore.intern(deed(), BREAD, 5, 0);
  lore.learn(h, 2, sleep, none, [0.1], [1]);
  assert.equal(h.wantDay[c()], 1);
});

test('a child raised at 0.8 by two carers holds 60 to 90% of the ways they know and do not use', () => {
  for (const seed of ['raise-0', 'raise-1', 'raise-2', 'raise-3', 'raise-4']) {
    const d = lore.dice(seed), dd = deed(), a = lore.born(1, 2, 48), b = lore.born(2, 2, 48), other = lore.born(3, 2, 48);
    const way = (k: number) => lore.intern(dd, k, 0, 0);
    // ways 0 to 59: both carers use 0 to 9; each uses ten more of their own; the rest they know and do not use: tried and no good
    // (20 to 39 the first, 30 to 49 the second), or only heard of (50 to 59, both)
    for (let k = 0; k < 60; k++) lore.learn(other, 0, way(k), worth(1), HALF, HEAVY);
    for (let k = 0; k < 10; k++) { lore.learn(a, 0, way(k), worth(2), HALF, HEAVY); lore.learn(b, 0, way(k), worth(4), HALF, HEAVY); }
    for (let k = 10; k < 15; k++) lore.learn(a, 0, way(k), worth(2), HALF, HEAVY);
    for (let k = 15; k < 20; k++) lore.learn(b, 0, way(k), worth(2), HALF, HEAVY);
    for (let k = 20; k < 40; k++) lore.learn(a, 0, way(k), out(0, 1), HALF, HEAVY);
    for (let k = 30; k < 50; k++) lore.learn(b, 0, way(k), out(0, 1), HALF, HEAVY);
    for (let k = 50; k < 60; k++) { lore.hear(a, 0, other, way(k)); lore.hear(b, 0, other, way(k)); }
    const unused = (k: number) => k >= 20, child = lore.born(9, 2, 48);
    const took = lore.raise(child, d, 5, a, b, 0.8);
    assert.equal(took, child.nWays);
    let held = 0;
    for (let k = 20; k < 60; k++) if (lore.at(child, way(k)) >= 0) held++;
    assert.ok(held / 40 >= 0.6 && held / 40 <= 0.9, `${seed}: the child holds ${held} of the 40 ways its carers know and do not use`);
    assert.ok(unused(25));
    // what it took came as a telling: never done by the child, had from a carer, pooled where both know it
    for (const r of lore.list(child)) { assert.equal(r.times, 0); assert.ok(r.from === 1 || r.from === 2); near(r.evidence, r.what < 10 || (r.what >= 30 && r.what < 40) || r.what >= 50 ? 0.6 : 0.3, 1e-5); }
    const both = lore.list(child).find((r) => r.what < 10);
    if (both) near(both.amounts[0], 0.003, 1e-5);
    // and the carers' mean of what they hold in general, but nothing of what they have by them
    near(child.relief[0], (a.relief[0] + b.relief[0]) / 2, 1e-6);
    near(child.time, (a.time + b.time) / 2, 1e-6);
    assert.equal(child.nThings, 0);
    // a band that teaches only what is in use
    const few = lore.born(10, 2, 48);
    lore.raise(few, d, 5, a, b, 0.8, (w) => lore.way(w).what < 20);
    assert.ok(lore.list(few).every((r) => r.what < 20) && few.nWays >= 8);
    // one carer
    const lone = lore.born(11, 2, 48);
    assert.equal(lore.raise(lone, d, 5, a, null, 1), a.nWays);
  }
});

test('a made thing is kept when it serves a need 3% better than what they use, or when it is beyond anything they have seen', () => {
  const h = lore.born(1, 2, 48, 3);
  assert.equal(lore.keep(h, 100, [1, 0, 2], [1, 0], true), 1); // what lies about is kept whatever it does, and taken into use for need 0
  assert.deepEqual([[...h.best], [...h.tool], [...h.top], lore.holds(h, 100), h.nThings], [[1, 0], [100, -1], [1, 0, 2], true, 1]);
  assert.equal(lore.keep(h, 101, [1, 0, 2], [1.02, 0]), -1); // 2% better is not enough
  assert.equal(lore.holds(h, 101), false);
  assert.equal(lore.keep(h, 102, [1, 0, 2], [1.04, 0.5]), 3); // better for both needs: bit 0 and bit 1
  assert.deepEqual([[...h.tool], h.nThings], [[102, 102], 2]);
  assert.equal(lore.keep(h, 103, [1.04, 0, 2], [0, 0]), -1); // 4% beyond the furthest seen is not odd enough
  assert.equal(lore.keep(h, 103, [1.06, 0, 2], [0, 0]), 0); // 6% is: kept for being odd, in use for nothing
  near(h.top[0], 1.06);
  assert.equal(lore.keep(h, 103, [1.06, 0, 2], [0, 0], true), 0);
  assert.equal(h.nThings, 3); // once
  assert.ok(lore.atKind(h, 103) >= 0);
});

test('something new is a known way with one slot changed, never a way they know, believed to bring half as much', () => {
  const d = lore.dice('vary'), dd = deed(), h = lore.born(1, 1, 48), parent = lore.intern(dd, 1, 1, 0);
  for (let i = 0; i < 5; i++) lore.learn(h, 0, parent, out(1, 7, [N0], [0.004]), HALF, HEAVY);
  const how: lore.Vary = { rate: 1, options: (w, slot) => (w < 0 ? null : slot === lore.SLOT.with ? [1, 2, 3] : slot === lore.SLOT.part ? [0, 1] : null) };
  const made = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const w = lore.vary(h, d, 1, how);
    if (w < 0) continue;
    const { deed: nd, what, with: where, part } = lore.way(w);
    assert.ok(!made.has(`${where},${part}`) && w !== parent);
    made.add(`${where},${part}`);
    assert.deepEqual([nd, what], [dd, 1]);
  }
  assert.deepEqual([...made].sort(), ['1,1', '2,0', '2,1', '3,0', '3,1']); // every way one or more single steps from what they knew, and then no more
  assert.equal(lore.vary(h, d, 1, how), -1);
  // the first step from the parent: half of what it brings, in the same time and as often, on almost no evidence
  const g = lore.born(2, 1, 48);
  for (let i = 0; i < 5; i++) lore.learn(g, 0, parent, out(1, 7, [N0], [0.004]), HALF, HEAVY);
  const r = row(g, lore.vary(g, d, 1, how));
  near(r.amounts[0], 0.002, 1e-5);
  near(r.evidence, 0.1, 1e-5);
  assert.deepEqual([r.came, r.ticks, r.times, r.last, r.from], [1, 7, 0, -1, lore.NOBODY]);
  assert.ok(r.spread > 0);
  // no try without a chance, and none for somebody who lacks nothing
  assert.equal(lore.vary(g, d, 1, { ...how, rate: 0 }), -1);
  assert.equal(lore.vary(g, d, 1, { ...how, levels: [1], weights: [1] }), -1);
  // somebody who knows nothing draws a first way, every slot from its options
  const blank = lore.born(3, 1, 48), first = lore.vary(blank, d, 0, { rate: 1, options: (w, slot) => (slot === lore.SLOT.deed ? [dd] : slot === lore.SLOT.what ? [8, 9] : null) });
  assert.deepEqual([lore.way(first).deed, lore.way(first).with, lore.way(first).part, blank.nWays], [dd, 0, 0, 1]);
  assert.ok([8, 9].includes(lore.way(first).what));
  assert.equal(lore.vary(lore.born(4, 1, 48), d, 0, { rate: 1, options: () => null }), -1);
});

test('people try the oftener the less their best way mends what they lack', () => {
  const d = lore.dice('short'), dd = deed(), how = (levels: number[]): lore.Vary => ({ rate: 1, levels, weights: [1], options: (w, slot) => (slot === lore.SLOT.with ? Array.from({ length: 5000 }, (_, i) => i) : null) });
  const tries = (rise: number) => { const h = lore.born(1, 1, 48); lore.learn(h, 0, lore.intern(dd, 0, 0, 0), out(1, 1, [N0], [rise]), [0.5], [1]); let n = 0; for (let i = 0; i < 400; i++) if (lore.vary(h, d, 0, how([0.5])) >= 0) n++; return n; };
  assert.equal(tries(0.5), 0); // their one way mends all of it
  const some = tries(0.1); // it mends 0.09 of 0.25, and what they tried since mends half as much
  near(some / 400, 1 - 0.09 / 0.25, 0.1);
  lore.HEAD.tries = 0.5;
  near(tries(0.1) / 400, 0.5 * (1 - 0.09 / 0.25), 0.2);
});

test('a thing is the likelier to be tried the more it is like what that deed has done something to', () => {
  // Twenty things: ten hard and ten soft. The deed has done something to three hard ones and nothing to three soft ones.
  const dd = deed(), props = (k: number) => (k < 10 ? [1, 0, 0.2] : k < 20 ? [0, 1, 0.2] : [0, 0, 1]), TOOL = 20;
  const hard = (like: boolean, seed: string) => {
    const d = lore.dice(seed); let n = 0;
    for (let i = 0; i < 300; i++) {
      const h = lore.born(1, 1, 48, 3);
      for (let k = 0; k <= 20; k++) lore.keep(h, k, props(k), [0], true);
      for (const k of [0, 1, 2]) lore.learn(h, 0, lore.intern(dd, k, TOOL, 0), out(1, 1, [100], [1]), null, null);
      for (const k of [10, 11, 12]) lore.learn(h, 0, lore.intern(dd, k, TOOL, 0), out(0, 1), null, null);
      const w = lore.vary(h, d, 0, { rate: 1, props: like ? props : null, options: (_w, slot) => (slot === lore.SLOT.what ? h.things.subarray(0, 20) : null) });
      assert.ok(w >= 0 && lore.at(h, w) === 6);
      if (lore.way(w).what < 10) n++;
    }
    return n / 300;
  };
  const blind = hard(false, 'like'), guided = hard(true, 'like');
  near(blind, 0.5, 0.2); // seven hard and seven soft things are untried
  assert.ok(guided > 0.9, `with likeness ${Math.round(100 * guided)} tries in 100 go to hard things, without ${Math.round(100 * blind)}`);
});

test('a setting moves a step up or down, and up and then down is the same way again', () => {
  const d = lore.dice('step'), dd = deed(), h = lore.born(1, 1, 48), w = lore.intern(dd, 0, 0, 0, [600, 2]);
  lore.learn(h, 0, w, worth(1), HALF, HEAVY);
  const how: lore.Vary = { rate: 1, step: 0.1, options: () => null }, sets = new Set<string>();
  for (let i = 0; i < 6; i++) { const x = lore.vary(h, d, 0, how); assert.ok(x >= 0); sets.add(lore.way(x).set.join(' ')); assert.equal(lore.way(x).set.length, 2); }
  assert.equal(sets.size, 6);
  for (const s of sets) { const [a, b] = s.split(' ').map(Number); assert.ok(Number.isInteger(Math.round((Math.log(a / 600) / Math.log(1.1)) * 1e4) / 1e4) && Number.isInteger(Math.round((Math.log(b / 2) / Math.log(1.1)) * 1e4) / 1e4), s); }
  const saved = JSON.parse(JSON.stringify(h));
  assert.deepEqual(saved.set[0], [600, 2]);
  assert.deepEqual(JSON.parse(JSON.stringify(lore.read(saved))), saved);
});

test('the same dice give the same choices twice, and a head written out and read back chooses as before', () => {
  const dd = deed(), ways = Array.from({ length: 30 }, (_, k) => lore.intern(dd, k % 5, k, k % 3));
  const WT = [0.2, 0.3, 0.5];
  const life = (cut: number) => {
    let d = lore.dice('again'), h = lore.born(1, 3, 48);
    const world = lore.dice('again/world'), lv = [0.5, 0.5, 0.5], picks: number[] = [];
    const doIt = (day: number, w: number) => { const k = lore.way(w).with; lore.learn(h, day, w, out(world.next() < 0.8 ? 1 : 0, 1 + (k % 4), [lore.need(k % 3), k % 5, 5 + (k % 2)], [0.1 * world.next(), 1, -0.5]), lv, WT); };
    for (const w of ways) doIt(0, w);
    for (let c = 0; c < 600; c++) {
      if (c === cut) {
        // the world is saved and loaded here: the head goes through JSON, the dice through their one number
        const text = JSON.stringify({ head: h, dice: d.state });
        const back = JSON.parse(text);
        h = lore.read(back.head);
        d = lore.dice(1); d.state = back.dice;
        assert.equal(JSON.stringify({ head: h, dice: d.state }), text);
      }
      const day = 1 + Math.floor(c / 9);
      for (let j = 0; j < 3; j++) lv[j] = 0.2 + 0.7 * world.next();
      const w = lore.choose(h, d, day, c % 3, lv, WT);
      picks.push(w);
      doIt(day, w);
      if (c % 50 === 49) picks.push(lore.vary(h, d, day, { rate: 1, levels: lv, weights: WT, options: (_w, slot) => (slot === lore.SLOT.with ? [100 + c, 101 + c] : null) }));
    }
    return picks.join(',');
  };
  const once = life(-1);
  assert.equal(life(-1), once);
  assert.equal(life(250), once);
  assert.ok(new Set(once.split(',')).size > 10);
});

test('a head written by hand reads, lists and chooses; a list left out counts as empty', () => {
  const dd = deed(), made = lore.read({ v: 1, who: 41, year: 48, deed: [dd], what: [3], with: [8], part: [2], ev: [9], share: [0.9], ticks: [3], times: [14], last: [299], outKind: [3, 4, 0, 0], outAmt: [3, -2.4, 0, 0] });
  const [r] = lore.list(made);
  assert.deepEqual([r.deed, r.what, r.with, r.part, r.evidence, r.sure, r.times, r.last, r.from, r.odd], [dd, 3, 8, 2, 9, 0.9, 14, 299, lore.NOBODY, false]);
  assert.deepEqual([r.kinds, r.amounts.map((x) => Math.round(x * 10) / 10)], [[3, 4], [3, -2.4]]);
  assert.ok(lore.atKind(made, 3) >= 0 && lore.atKind(made, 4) >= 0); // stuff in an outcome gets a place among the kinds
  assert.equal(lore.choose(made, lore.dice(1), 300, 2, [], []), r.way);
  assert.equal(lore.read(made), made);
  assert.throws(() => lore.read({ deed: [1] } as Partial<lore.Saved>), /layout 1/);
  assert.equal(lore.read({ v: 1 }).nWays, 0);
});

test('a million choices with learning among three ways take under 2 seconds', (t) => {
  const d = lore.dice('fast'), world = lore.dice('fast/world'), h = lore.born(1, 1, 48), dd = deed(), ways = [1, 2, 3].map((v) => lore.intern(dd, 0, v, 0)), o = worth(0);
  for (const w of ways) lore.learn(h, 0, w, worth(lore.way(w).with), HALF, HEAVY);
  const t0 = process.hrtime.bigint();
  for (let c = 0; c < 1_000_000; c++) { const day = (c / 14) | 0, w = lore.choose(h, d, day, 0, HALF, HEAVY); o.amounts[0] = 0.001 * (lore.way(w).with + world.normal()); lore.learn(h, day, w, o, HALF, HEAVY); }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  t.diagnostic(`a million choices with learning among three ways: ${Math.round(ms)} ms`);
  assert.ok(ms < 2000, `${Math.round(ms)} ms`);
});

test('a million choices with learning for a head of 120 ways: under 2 seconds is not met on the busy laptop', (t) => {
  // A head like a town person's: 8 needs, 5 kinds of stuff, 120 ways over 6 parts of the day, so every choice weighs 14 of 20.
  const run = () => {
    const d = lore.dice('speed'), world = lore.dice('speed/world'), h = lore.born(7, 8, 48), dd = deed();
    const WT = [0.2, 0.21, 0.2, 0.15, 0.12, 0.06, 0.1, 0.1], lv = new Float64Array(8).fill(0.6), outs: lore.Outcome[] = [], where = new Map<number, number>();
    for (let i = 0; i < 120; i++) {
      const w = lore.intern(dd + (i % 24), i % 5, (i * 7) % 9, i % 6), kinds = [lore.need(i % 8), i % 5], amounts = [0.05 + 0.3 * world.next(), i % 3 === 0 ? -1 : 1];
      if (i % 4 === 0) { kinds.push(lore.need((i + 3) % 8)); amounts.push(-0.05); }
      where.set(w, i);
      outs.push(out(1, 2 + (i % 20), kinds, amounts));
      for (let r = 0; r < 3; r++) lore.learn(h, 0, w, outs[i], lv, WT);
    }
    const at = new Int32Array(Math.max(...where.keys()) + 1); for (const [w, i] of where) at[w] = i;
    const t0 = process.hrtime.bigint(), c0 = process.cpuUsage();
    for (let c = 0; c < 1_000_000; c++) {
      const day = (c / 14) | 0;
      lv[c & 7] = 0.2 + 0.7 * world.next();
      const w = lore.choose(h, d, day, c % 6, lv, WT), o = outs[at[w]];
      o.came = world.next() < 0.9 ? 1 : 0;
      lore.learn(h, day, w, o, lv, WT);
    }
    const c1 = process.cpuUsage(c0);
    return [Number(process.hrtime.bigint() - t0) / 1e6, (c1.user + c1.system) / 1000];
  };
  deeds += 24;
  // a yardstick for how busy the laptop is: twenty million throws of the dice, which is all this loop does
  const yard = () => { const d = lore.dice(1); let s = 0; const t0 = process.hrtime.bigint(); for (let i = 0; i < 20_000_000; i++) s += d.next(); return Number(process.hrtime.bigint() - t0) / 1e6 + s * 0; };
  const before = yard(), times = [run(), run(), run()], busy = Math.max(before, yard()), best = Math.min(...times.map((x) => x[0]));
  t.diagnostic(`a million choices with learning: ${times.map((x) => `${Math.round(x[0])} ms by the clock (${Math.round(x[1])} ms of the processor)`).join(', ')}; twenty million throws of the dice: ${Math.round(busy)} ms`);
  // Measured while five builders shared the laptop: 2.1 to 2.6 seconds by the clock, with the yardstick between 208 and 541 ms.
  // The expectation was under 2. It is put down here as not met and not as passed; on a quiet laptop this test says so by itself.
  if (best >= 2000) return void t.todo(`${Math.round(best)} ms at best, with twenty million throws of the dice taking ${Math.round(busy)} ms`);
});

test('doubt is a normal throw, as wide as the root of spread over evidence + 1', () => {
  // Two ways. Nothing is doubted of the first. The second is believed to bring less by `gap`, and its doubt is exactly as wide as 1:
  // then it wins as often as a normal throw passes the gap.
  const d = lore.dice('bell'), dd = deed(), a = lore.intern(dd, 0, 0, 0), b = lore.intern(dd, 1, 0, 0);
  const share = (gap: number, n: number) => {
    const h = lore.read({ v: 1, who: 1, year: 48, relief: [0], deed: [dd, dd], what: [0, 1], with: [0, 0], part: [0, 0], share: [1, 1], ev: [0, 3], spread: [0, 4],
      outKind: [N0, 0, 0, 0, N0, 0, 0, 0], outAmt: [0.01, 0, 0, 0, 0.01, 0, 0, 0] });
    const fall = (x: number) => 1000 * (0.25 - (0.5 - x) ** 2), lv = [0.5];
    h.outAmt[4] = 0.5 - Math.sqrt(0.25 - (fall(0.01) - gap) / 1000); // the rise that is worth `gap` less
    let wins = 0;
    for (let i = 0; i < n; i++) if (lore.choose(h, d, 0, 0, lv, HEAVY) === b) wins++;
    return wins / n;
  };
  near(share(0, 100000), 0.5, 0.01);
  near(share(1, 100000), 0.1587, 0.03);
  near(share(2, 200000), 0.02275, 0.08);
  near(share(3, 400000), 0.00135, 0.25);
  near(share(-1, 100000), 0.8413, 0.01);
});

test('a known weakness: the mark odd comes to nearly every way that is done often', () => {
  // A result two spreads from the belief comes about one time in twenty, and the mark is for good. So of 100 ways done 200 times
  // each, with nothing out of the ordinary in any of them, nearly all end up marked. Whoever mends the rule will see this test fail.
  const world = lore.dice('often'), h = lore.born(1, 1, 48), dd = deed();
  for (let k = 0; k < 100; k++) for (let i = 0; i < 200; i++) lore.learn(h, 0, lore.intern(dd, k, 0, 0), worth(5 + world.normal()), HALF, HEAVY);
  const marked = lore.list(h).filter((r) => r.odd).length;
  assert.ok(marked >= 90, `${marked} of 100 ordinary ways are marked odd`);
});

// One person alone, for the two tests below. Hunger, rest and company run down by themselves. Bread has to be earned, bought and
// eaten. They live a set routine for 20 days, which their head watches, and then choose by the head for 96 days, of which the last
// 48 are counted. `town` gives them the facts a town gives: a job has hours, and the old rule still says when the pantry is full.
function alone(seed: string, town: boolean) {
  const DAY = 144, PART = 24, WT = [0.3, 0.3, 0.2], DOWN = [0.005, 0.007, 0.0024], BREAD = 1, COIN = 2, EAT = 0, SLEEP = 1, WORK = 2, BUY = 3, CHAT = 4, IDLE = 5, dd = deed();
  deeds += 6;
  const dice = lore.dice(seed), h = lore.born(1, 3, 48), lv = [0.8, 0.8, 0.8], o = out(1, 0), ticks = [0, 0, 0, 0, 0, 0];
  let tick = 0, pantry = 3, coin = 5, starving = 0, counted = 0;
  const part = () => Math.floor((tick % DAY) / PART);
  const can = (d: number) => (d === EAT ? pantry >= 1 : d === BUY ? coin >= 2.4 && (!town || pantry < 6) : d === WORK ? !town || (part() >= 2 && part() <= 3) : true);
  const act = (d: number, count: boolean) => {
    const w = lore.intern(dd + d, d === EAT || d === BUY ? BREAD : d === WORK ? COIN : 0, 0, part()), day = Math.floor(tick / DAY), then = lv.slice(), T = d === EAT ? 3 : d === SLEEP ? 48 : d === WORK ? 24 : 6;
    o.kinds.length = o.amounts.length = 0; o.ticks = T;
    for (let t = 0; t < T; t++) { for (let j = 0; j < 3; j++) if (!(j === 1 && d === SLEEP)) lv[j] = Math.max(0, lv[j] - DOWN[j]); if (count) { counted++; if (lv[0] <= 0) starving++; } }
    const rise = (j: number, by: number) => { const r = Math.min(1 - lv[j], by); lv[j] += r; o.kinds.push(lore.need(j)); o.amounts.push(r); };
    if (d === EAT) { pantry--; o.kinds.push(BREAD); o.amounts.push(-1); rise(0, 0.45); }
    if (d === SLEEP) rise(1, 0.8);
    if (d === WORK) { coin += 3; o.kinds.push(COIN); o.amounts.push(3); }
    if (d === BUY) { coin -= 2.4; pantry += 3; o.kinds.push(BREAD, COIN); o.amounts.push(3, -2.4); }
    if (d === CHAT) rise(2, 0.3);
    lore.learn(h, day, w, o, then, WT);
    tick += T;
    if (count) ticks[d] += T;
  };
  for (let day = 0; day < 20; day++) {
    act(SLEEP, false); if (can(EAT)) act(EAT, false); act(WORK, false); if (pantry < 3 && can(BUY)) act(BUY, false); act(CHAT, false); if (can(EAT)) act(EAT, false);
    while (tick % DAY !== 0) { const left = DAY - (tick % DAY); if (left > 30 && can(EAT) && lv[0] < 0.5) act(EAT, false); else if (left >= 6) act(left > 40 ? CHAT : IDLE, false); else tick += left; }
    // in the first six days every way is also done once in one more part of the day, so that the head knows it can be done then
    if (day < 6) { for (const d of [SLEEP, WORK, CHAT, IDLE, EAT, BUY]) { tick = day * DAY + day * PART; if (can(d)) act(d, false); } tick = (day + 1) * DAY; }
  }
  const start = tick;
  while (tick < start + 96 * DAY) {
    const w = lore.choose(h, dice, Math.floor(tick / DAY), part(), lv, WT, (x) => can(lore.way(x).deed - dd));
    if (w < 0) tick += 6; else act(lore.way(w).deed - dd, tick >= start + 48 * DAY);
  }
  return { starving: starving / counted, hours: ticks.map((x) => x / 6 / 48), pantry, coin };
}

test('somebody alone who chooses by the head earns, buys, eats and sleeps, where a job has hours and a pantry is full at some point', (t) => {
  for (let i = 0; i < 6; i++) {
    const r = alone(`alone-${i}`, true), [eat, sleep, work, buy] = r.hours;
    t.diagnostic(`run ${i}: hours a day eating ${eat.toFixed(1)}, asleep ${sleep.toFixed(1)}, at work ${work.toFixed(1)}, buying ${buy.toFixed(1)}; without food ${(100 * r.starving).toFixed(1)} ticks in 100`);
    assert.ok(r.starving < 0.02, `run ${i}: without food ${(100 * r.starving).toFixed(1)} ticks in 100`);
    assert.ok(sleep >= 5 && sleep <= 11, `run ${i}: asleep ${sleep.toFixed(1)} hours a day`);
    assert.ok(work > 1 && buy > 0 && eat >= 0.5, `run ${i}: at work ${work.toFixed(1)}, buying ${buy.toFixed(1)}, eating ${eat.toFixed(1)} hours a day`);
  }
});

test('a known weakness: stuff is worth the same however much is by, so where nothing sets a limit they hoard and give up sleep', (t) => {
  // The head has no measure of enough. In the towns the old rules still say how much is bought and when work is: that alone keeps
  // this from showing in the first round. Stage 4 is to take those rules away, and has to mend this first.
  const r = alone('alone-0', false);
  t.diagnostic(`with no limit: ${r.pantry} loaves in the pantry after 116 days, asleep ${r.hours[1].toFixed(1)} hours a day, at work ${r.hours[2].toFixed(1)}`);
  assert.ok(r.pantry > 300 && r.hours[1] < 1, `${r.pantry} loaves, asleep ${r.hours[1].toFixed(1)} hours a day`);
});

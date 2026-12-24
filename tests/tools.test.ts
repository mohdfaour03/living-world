// Tools and carts are made, bought and worn out, and what must hold in every world where they are. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { BACK, TOOLS, borrow, dailyTools, grip } from '../src/sim/tools.ts';

const gear = { ...TOOLS };
afterEach(() => { Object.assign(TOOLS, gear); });
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * 144; i++) R.step(); };
const morning = (R: Realm) => { while (R.tick % 144 !== 1) R.step(); };
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };
const places = (s: Simulation) => [...s.world.byType.farm, ...s.world.byType.workshop];
const sets = (s: Simulation) => sum(s.world.buildings, (b) => b.tools ?? 0);
const cover = (s: Simulation) => sum(places(s), (b) => Math.min(b.tools ?? 0, b.employees.length)) / sum(places(s), (b) => b.employees.length);
/** Every cart on the island, by how much life is left in it. */
const carts = (R: Realm) => sum(R.towns, (s) => sum(s.world.buildings, (b) => b.carts ?? 0)) + sum(R.parties, (p) => p.cart?.life ?? 0);

test('a world from before there were tools opens with a set in every hand', () => {
  TOOLS.tools = TOOLS.carts = false;
  const a = make('older', 2, 80);
  days(a, 5);
  assert.ok(a.towns.every((s) => s.world.buildings.every((b) => b.tools === undefined && b.making === undefined)));
  TOOLS.tools = TOOLS.carts = true;
  const b = loadRealm(saveRealm(a));
  days(b, 2);
  for (const s of b.towns) assert.ok(cover(s) > 0.85, `${cover(s)}`);
});

test('a town stripped of every tool gets back on its feet', () => {
  const R = make('bare', 1, 110), s = R.towns[0];
  days(R, 3); morning(R);
  for (const b of places(s)) b.tools = 0;
  days(R, 48);
  assert.ok(cover(s) > 0.8, `after a year tools for ${(100 * cover(s)).toFixed(0)}% of hands`);
});

test('with nobody in any workshop the farms make their own, slowly', () => {
  const R = make('alone', 1, 110), s = R.towns[0];
  days(R, 3); morning(R);
  for (const b of s.world.byType.workshop) { for (const id of b.employees.slice()) s.leaveJob(s.people[id], 'quit'); b.slots = 0; }
  (s as unknown as { tryHire(p: Person): boolean }).tryHire = () => false;
  for (const b of s.world.byType.farm) b.tools = 0;
  days(R, 12);
  assert.ok(s.world.byType.farm.some((b) => b.tools! > 0.5));
});

test('coins and tools only change hands: sets grow by what was finished and by nothing else', () => {
  const R = make('books', 1, 110), s = R.towns[0];
  days(R, 2);
  const coins = () => s.treasury + s.craftFund + sum(s.world.buildings, (b) => b.cash);
  for (let d = 0; d < 40; d++) {
    while (R.tick % 144) R.step();
    const done = sum(s.world.buildings, (b) => (b.closed ? 0 : (b.making ?? []).filter((o) => o.left <= 0 && o.is === 'tools').length)), c = coins(), n = sets(s);
    dailyTools(s);
    assert.ok(Math.abs(coins() - c) < 1e-6, `coins on day ${d}`);
    assert.ok(Math.abs(sets(s) - n - done) < 1e-9, `tools on day ${d}`);
    R.step();
  }
});

test('without a cart a merchant goes on foot, one is ordered, and no cart comes from nowhere', () => {
  let foot = 0, rode = 0, made = 0;
  // whether anybody hears of a better price is chance, so more than one world is asked
  for (const seed of ['rook', 'fen', 'gorse', 'elm']) {
  const R = make(seed, 2, 100), before = made;
  days(R, 2);
  for (const s of R.towns) {
    for (const b of s.world.buildings) if (b.carts) b.carts = 0;
    const note = s.note.bind(s);
    s.note = (c, e) => { if (c === 'cart') made++; note(c, e); };
  }
  for (let d = 0; d < 150 && !(foot && rode && made); d++) {
    days(R, 1);
    for (const p of R.parties) if (p.kind === 'caravan' && !p.back && R.tick - p.start < 144) {
      if (p.cart) rode++;
      else { foot++; assert.ok(p.food <= BACK.food && p.goods <= BACK.goods); }
    }
    assert.ok(carts(R) <= made - before + 1e-9, `${carts(R)} carts out of ${made - before} made`);
  }
  if (foot && rode && made) break;
  }
  assert.ok(foot && rode && made, JSON.stringify({ foot, rode, made }));
});

for (const end of ['the merchant dies', 'war breaks out'] as const) test(`a cart does not vanish on the road when ${end}`, () => {
  const R = make('wren', 2, 100), out = () => R.parties.find((q) => q.kind === 'caravan' && !q.back && q.cart);
  for (let i = 0; i < 90 * 144 && !out(); i++) R.step();
  const p = out(), all = carts(R);
  assert.ok(p, 'no caravan in ninety days');
  if (end === 'war breaks out') R.declare(p.from, p.to, 'a test');
  else { const e = p.people[0]; R.towns[e.w].die(R.towns[e.w].people[e.id], 'a test'); }
  while (R.tick <= p.end) R.step();
  assert.ok(carts(R) > all - 0.3 && carts(R) < all + 1.01, `${all} before, ${carts(R)} after`);
});

test('whoever builds for themselves uses the tools from their job or borrows a spare set, and is slow without', () => {
  const T = make('axe', 1, 90).towns[0];
  days(T.realm!, 1);
  const free = T.living.find((p) => p.jobId < 0 && T.age(p) > 20)!, hand = T.people[T.world.byType.farm[0].employees[0]];
  const at = T.world.buildings[hand.jobId];
  for (const b of places(T)) b.tools = b.employees.length;
  at.tools! += 1; // one lies spare here
  let was = at.tools!;
  assert.equal(borrow(T, free, 1), 1);
  assert.ok(at.tools! < was, 'a day of felling, and the axe is as good as new');
  was = at.tools!;
  assert.equal(borrow(T, hand, 1), 1);
  assert.ok(at.tools! < was);
  for (const b of places(T)) b.tools = b.employees.length;
  assert.equal(borrow(T, free, 1), 0, 'nobody has one to spare');
  at.tools = 0;
  assert.equal(borrow(T, hand, 1), 0);
  assert.ok(grip(0) < 0.5 && grip(1) === 1);
});

test('a founder putting up a barn buys tools, and has none until they come', () => {
  const T = make('barn', 1, 90).towns[0];
  days(T.realm!, 2);
  const p = T.living.find((q) => q.jobId < 0 && T.age(q) > 20 && T.age(q) < 60)!;
  p.money = 3000;
  const b = T.found('farm', p)!;
  assert.equal(b.work?.is, 'new');
  for (const x of places(T)) x.tools = x.employees.length + 1; // so that nothing lies idle that could be bought at once
  for (const x of T.world.buildings) if (x.closed) x.tools = 0;
  days(T.realm!, 1);
  assert.ok((b.tools ?? 0) < 1, 'tools the same day');
  const ordered = () => (b.tools ?? 0) > 0 || T.world.buildings.some((s) => s.making?.some((o) => o.for === b.id && o.is === 'tools'));
  assert.ok(ordered(), 'nobody ordered any');
  for (let i = 0; i < 24 && !(b.tools! > 0); i++) days(T.realm!, 1);
  assert.ok(b.tools! > 0, 'and none came in half a year');
});

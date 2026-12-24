// Iron is dug or bought, worked by a smith, worn off and used again. What must hold in every world where it is. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Building } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { remember, without } from '../src/sim/rules.ts';
import { dailyTools, takeUp } from '../src/sim/tools.ts';
import { IRON, ironPrice, nails, pack, smelting, smithies, unload, vein } from '../src/sim/iron.ts';

const back = remember();
afterEach(() => { back(); });
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * 144; i++) R.step(); };
const morning = (R: Realm) => { while (R.tick % 144 !== 1) R.step(); };
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };
const all = (R: Realm) => R.towns.flatMap((s) => s.world.buildings);
const places = (s: Simulation) => [...s.world.byType.farm, ...s.world.byType.workshop];
const coins = (R: Realm) => sum(R.towns, (s) => s.treasury + s.bank + s.farmFund + s.craftFund + sum(s.people, (p) => p.money) + sum(s.world.buildings, (b) => b.cash));
const NEW = ['bars', 'bloom'], SET = 4.5, CART = 20, LEFT = 0.7;

test('with the rule switched off there is no trace of it', () => {
  without('IRON');
  const R = make('plain', 2, 80);
  days(R, 8);
  assert.equal(R.region.ore, undefined);
  assert.equal(R.region.pits, undefined);
  assert.ok(all(R).every((b) => b.iron === undefined && b.old === undefined && b.kit === undefined && b.craft === undefined && (b.making ?? []).every((o) => o.iron === undefined && ['tools', 'cart', 'boat'].includes(o.is))));
});

test('no iron from nowhere, and none lost but what rubs off, burns off or is nailed to a house', () => {
  const R = make('elm', 3, 90);
  days(R, 2); morning(R);
  // bars, scrap, what is on the anvil and on the road, nails nobody has come for, and what a smith will get back out of the tools and carts in use
  const nailed = () => sum(all(R), (b) => (b.work?.nails === undefined ? 0 : b.work.iron ?? 0));
  const iron = () => nailed() + sum(R.parties, (p) => (p.iron ?? 0) + CART * LEFT * (p.cart?.life ?? 0))
    + sum(all(R), (b) => (b.iron ?? 0) + (b.old ?? 0) + SET * LEFT * (b.tools ?? 0) + CART * LEFT * (b.carts ?? 0) + sum(b.making ?? [], (o) => (NEW.includes(o.is) ? 0 : (o.kg ?? 0) - (o.iron ?? 0))));
  const seen = { come: 0, used: 0, road: 0 };
  for (let i = 0; i < 40 * 144; i++) {
    const night = R.tick % 144 === 0, done = night ? all(R).flatMap((b) => (b.closed ? [] : (b.making ?? []).filter((o) => o.left <= 0))) : [];
    const come = sum(done, (o) => (NEW.includes(o.is) ? o.kg! : 0)), out = sum(done, (o) => (NEW.includes(o.is) ? 0 : o.kg ?? 0));
    const was = iron(), hung = nailed();
    R.step();
    // a finished piece holds less than went into the fire, never more; nails go into the house that pays for them
    const more = iron() - was - come;
    assert.ok(more < 1e-6, `${more.toFixed(4)} kilos from nowhere, day ${R.day}`);
    assert.ok(more > -out - hung - 1e-6, `${(-more - out).toFixed(4)} kilos vanished ${night ? 'in the night' : ''}, day ${R.day}`);
    seen.come += come; seen.used += out; seen.road = Math.max(seen.road, sum(R.parties, (p) => p.iron ?? 0));
  }
  assert.ok(seen.come > 10 && seen.used > 10, JSON.stringify(seen));
});

test('an axe is no use behind the plough, nor a plough on a building site', () => {
  const R = make('kinds', 1, 90), s = R.towns[0];
  days(R, 2);
  const f = s.world.byType.farm.find((b) => b.employees.length > 2)!, p = s.people[f.employees[0]], n = f.employees.length;
  p.act.dest = f.id;
  f.kit = { axe: n, plough: 0, saw: 0 }; f.tools = 0.15 * n;
  assert.equal(takeUp(s, p, f), 0);
  f.kit = { axe: 0, plough: n, saw: 0 }; f.tools = 0.85 * n;
  assert.equal(takeUp(s, p, f), 1);
  assert.ok(f.kit.plough < n && f.kit.axe === 0 && f.old! > 0, 'use wears the plough and leaves old iron');
});

test('sets that came some other way are so many of each kind', () => {
  const R = make('kinds', 1, 90), s = R.towns[0];
  days(R, 2);
  const f = s.world.byType.farm.find((b) => b.employees.length > 2)!, p = s.people[f.employees[0]];
  p.act.dest = f.id;
  f.tools = f.employees.length / 2;
  assert.ok(Math.abs(takeUp(s, p, f) - 0.5) < 1e-9);
});

test('a village too small for a smith has none, and without a neighbour it works with wood', () => {
  const R = make('hamlet', 1, 24), s = R.towns[0];
  days(R, 2); morning(R);
  assert.equal(smithies(s).length, 0);
  for (const b of places(s)) { b.tools = 0; b.kit = undefined; }
  days(R, 14);
  const farms = s.world.byType.farm.filter((b) => b.employees.length > 1);
  assert.ok(farms.some((b) => b.kit!.plough > 0.1), 'they carve something');
  for (const b of farms) assert.ok(b.kit!.plough <= 0.3 * (b.employees.length + 2) + 1e-9 && b.kit!.axe === 0, `${JSON.stringify(b.kit)} for ${b.employees.length} hands without a smith`);
});

test('a town that has lost its smith lights a forge, and pays for it in goods', () => {
  const R = make('forge', 1, 130), s = R.towns[0];
  days(R, 3); morning(R);
  assert.ok(smithies(s).length > 0, 'an old town of 130 has one');
  for (const b of s.world.byType.workshop) { b.craft = undefined; b.making = []; b.cash += 400; }
  let goods = 0;
  for (let i = 0; i < 40 * 144 && !smithies(s).length; i++) { R.step(); for (const b of s.world.byType.workshop) for (const o of b.making!) if (o.is === 'forge') goods = Math.max(goods, 10 - o.goods); }
  assert.ok(smithies(s).length === 1 && goods > 9.99, `${smithies(s).length} smiths, ${goods} goods put into it`);
});

test('only a town with ore, trees and practice can smelt', () => {
  const seeds = ['rook', 'elm', 'wren', 'fen', 'gorse'], near: [Simulation, Building][] = [], far: [Simulation, Building][] = [];
  for (const seed of seeds) { const R = make(seed, 4, 80); for (const s of R.towns) (vein(R.region, R.site[s.idx]) ? near : far).push([s, s.world.byType.workshop[0]]); }
  assert.ok(near.length && far.length);
  for (const [s, b] of far) assert.equal(smelting(s, b, 8), null);
  for (const [s, b] of near) {
    const old = smelting(s, b, 8)!, green = smelting(s, b, 0)!;
    assert.ok(green.days > 14 * old.days && green.wood > 4 * old.wood && old.days < 0.075 * 1.8);
    s.world.piece = -1;
    assert.equal(smelting(s, b, 8), null);
  }
});

test('nails that do not come are replaced by pegs, which takes longer', () => {
  const R = make('nails', 1, 110), s = R.towns[0], b = s.world.byType.house[0];
  days(R, 1);
  const site = (iron: number) => { b.work = { is: 'again', to: 1, all: 20, left: 5, goods: 0, come: 0, by: -1, crew: [], done: 0, go: true, wait: 0, iron }; nails(s, b, 1); return b.work; };
  const pegs = site(9), none = site(0);
  assert.ok(pegs.left > 6 && pegs.iron === 0 && Math.abs(pegs.all - pegs.left - 15) < 1e-9, JSON.stringify(pegs));
  assert.equal(none.left, 5);
});

test('a merchant takes iron from the smith who has it to the smith who wants it, and is paid for it', () => {
  const R = make('trade', 2, 130);
  days(R, 2); morning(R);
  const [A, B] = R.towns, a = smithies(A)[0], b = smithies(B)[0], p = A.living.find((q) => A.age(q) > 25)!;
  assert.ok(a && b);
  p.money = 500; b.cash = 500; a.iron = 300; b.iron = 0; a.making = []; b.making = [];
  // dear there and cheap here
  for (const [s, g] of [[A, 10], [B, 30]] as const) s.world.byType.market[0].priceGoods = g;
  IRON.ore = false;
  const c = coins(R), kg = pack(R, 0, 1, p, 500);
  assert.ok(kg > 5 && Math.abs(a.iron - (300 - kg)) < 1e-9 && Math.abs(coins(R) - c) < 1e-6, `${kg} kilos`);
  const poor = p.money;
  unload(B, p, kg);
  assert.ok(Math.abs(b.iron - kg) < 1e-9 && p.money > poor + kg * ironPrice(A) && Math.abs(coins(R) - c) < 1e-6);
  for (const s of R.towns) s.world.byType.market[0].priceGoods = 14;
  assert.equal(pack(R, 0, 1, p, 500), 0, 'nobody carries it for nothing');
});

test('a smith keeps the books: no coin comes or goes while iron is bought and worked', () => {
  const R = make('books', 1, 130), s = R.towns[0];
  days(R, 2);
  const till = () => s.treasury + s.craftFund + sum(s.world.buildings, (b) => b.cash);
  for (let d = 0; d < 30; d++) {
    while (R.tick % 144) R.step();
    const c = till();
    dailyTools(s);
    assert.ok(Math.abs(till() - c) < 1e-6, `coins on day ${d}`);
    R.step();
  }
});

const print = (R: Realm) => JSON.stringify([R.tick, R.region.pits, R.parties.map((p) => p.iron), R.towns.map((s) => [s.living.length, s.treasury, s.living.map((p) => [p.id, p.money, p.hunger, p.blooms]), s.world.buildings.map((b) => [b.craft, b.iron, b.old, b.kit, b.tools, b.cash, b.stockGoods, b.making])])]);
test('a saved world carries on exactly', () => {
  const a = make('elm', 3, 90);
  days(a, 17);
  const b = loadRealm(saveRealm(a));
  assert.deepEqual(b.region.ore, a.region.ore);
  assert.equal(print(b), print(a));
  days(a, 8); days(b, 8);
  assert.equal(print(b), print(a));
});

test('a world from before there was iron opens with a smith in every town that can keep one', () => {
  without('IRON');
  const a = make('older', 2, 130);
  days(a, 5);
  const saved = saveRealm(a);
  back();
  const b = loadRealm(saved);
  days(b, 2);
  for (const s of b.towns) { assert.equal(smithies(s).length, 1); assert.ok(smithies(s)[0].iron! >= 0 && places(s).every((x) => x.iron !== undefined)); }
});

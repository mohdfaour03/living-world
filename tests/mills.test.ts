// From grain to bread: the quern at home, the mill, and what is eaten when there is no flour. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Building, Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { remember, without } from '../src/sim/rules.ts';
import { BREAD, KIND, MILLS, TOLL, bread, dailyMills, grist, millOf, milling, millwork, prospect, putUp, shoulder, turning, unload } from '../src/sim/mills.ts';

const DAY = 144, YEAR = 48, back = remember();
afterEach(back);
const make = (seed: string, towns = 1, population = 90) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} and not ${b}`);
const coins = (T: Simulation) => T.people.reduce((a, p) => a + p.money, 0) + T.world.buildings.reduce((a, b) => a + b.cash, 0) + T.farmFund + T.craftFund + T.treasury;
const grain = (T: Simulation) => T.people.reduce((a, p) => a + p.pack, 0) + T.world.buildings.reduce((a, b) => a + b.food + b.stockFood, 0);
const homes = (T: Simulation) => T.world.byType.house.filter((h) => h.residents.length);

/** A mill that stands, with new stones, on a day it can turn, and the miller at work in it. */
function mill(T: Simulation, power: 'water' | 'wind' = 'water'): [Building, Person, Person] {
  MILLS.still = false;
  const A = T.living.filter((p) => T.age(p) > 20 && T.age(p) < 60), lord = A.reduce((a, b) => (b.money > a.money ? b : a)), miller = A.find((p) => p.jobId < 0 && p !== lord) ?? A.find((p) => !p.owner && p !== lord)!;
  lord.money += 3000;
  const b = putUp(T, lord, miller, power, T.world.millSite(power === 'water')!);
  b.work = undefined;
  T.world.byType.workshop.push(b);
  dailyMills(T);
  miller.inside = b.id; miller.act = { ...miller.act, kind: 'work', dest: b.id, arrived: true };
  b.occupants.push(miller.id);
  return [b, lord, miller];
}
/** A home with a full pantry and not a spoon of flour, and one of the family at the door with nothing else to do. */
function hearth(T: Simulation, size = 3, not: Person[] = []): [Person, Building] {
  const h = homes(T).find((x) => x.residents.length >= size && x.residents.some((id) => { const p = T.people[id]; return T.age(p) > 20 && T.age(p) < 60 && !not.includes(p); }))!;
  const p = h.residents.map((id) => T.people[id]).find((q) => T.age(q) > 20 && T.age(q) < 60 && !not.includes(q))!;
  for (const x of homes(T)) { x.food = 40; x.flour = 0; x.atMill = 0; for (const id of x.residents) if (T.people[id].act.kind === 'grind') T.people[id].act = { ...T.people[id].act, kind: 'home' }; }
  p.sick = null; p.hunger = 0.9; p.pack = 0;
  p.x = h.doorX; p.y = h.doorY;
  return [p, h];
}
/** They walk there: nothing on the way matters here. */
function arrive(p: Person, b: Building) { p.act.arrived = true; p.inside = b.id; b.occupants.push(p.id); }

test('with every rule off, this one too, the world is the one from before anything had to be made', () => {
  without();
  const R = make('rook', 2, 60), h = createHash('sha1');
  for (let d = 0; d < YEAR; d++) { days(R, 1); if (d % 12 === 11) for (const T of R.towns) for (const p of T.living) h.update(`${p.key},${p.hunger},${p.money},${p.mood},${p.health},${p.homeId},${p.jobId};`); }
  assert.equal(h.digest('hex').slice(0, 16), 'c9f2b14f0a5db3c1'); // the record in works.test.ts
});

test('switched off, nobody has flour, grinds, or puts up a mill', () => {
  for (const k in MILLS) (MILLS as Record<string, boolean>)[k] = false;
  const R = make('rook', 1, 60);
  days(R, 20);
  const T = R.towns[0];
  assert.ok(T.world.buildings.every((b) => b.flour === undefined && b.craft === undefined));
  assert.ok(T.living.every((p) => p.act.kind !== 'grind' && !p.journal.some((e) => ['quern', 'to_mill'].includes(e.c) || e.s === 'pottage')));
});

test('without flour the pot is boiled: it fills as well, and is a little less of a pleasure', () => {
  const T = make('rook').towns[0], [p, h] = hearth(T);
  p.fun = 0.5;
  assert.equal(bread(p, h, 1), false);
  assert.ok(p.fun < 0.5 && p.fun > 0.4);
  h.flour = 1;
  assert.equal(bread(p, h, 1), true);
  near(h.flour, 1 - 1 / BREAD);
});

test('at the quern it takes about five minutes a meal, a child is half as fast, and nothing is added to the pantry', () => {
  const T = make('rook').towns[0], [p, h] = hearth(T);
  MILLS.mill = false;
  const g = milling(T, p, T.age(p), 10, h)!;
  assert.equal(g.at, h);
  assert.ok(g.urge > 0.7, 'there is not a spoon of flour in the house');
  shoulder(T, p, g); arrive(p, h);
  let n = 0;
  while (p.act.until > T.tick) { assert.equal(grist(T, p, h), false); assert.ok(++n < 40); }
  near(n, g.q * ((2 / 3) * 48) / 60, 1); // two kilos a meal at three an hour, and a day here stands for sixty hours of work
  near(h.flour! * BREAD, g.q);
  assert.equal(h.food, 40);
  assert.equal(milling(T, p, T.age(p), 10, h), null); // enough for two days
  h.flour = 0;
  const c = h.residents.map((id) => T.people[id]).find((q) => q !== p)!;
  c.birthDay = T.day - 12 * YEAR; c.hunger = 0.9; c.sick = null;
  shoulder(T, c, { at: h, q: 5, urge: 1 }); arrive(c, h);
  grist(T, c, h);
  near(h.flour! * BREAD, 0.5 / ((2 / 3) * 48 / 60));
});

test('flour a family will have eaten within a month keeps, and of what is over some goes off each day', () => {
  const T = make('rook').towns[0], [, h] = hearth(T), n = h.residents.length;
  MILLS.mill = false;
  h.flour = 1; dailyMills(T);
  assert.ok(h.food === 40 && h.flour === 1);
  h.food = 200; h.flour = 40; dailyMills(T);
  near(200 - h.food, (200 - 5 * 1.7 * n) / 5); near(h.flour! * BREAD, h.food);
  MILLS.stale = false;
  const was = h.food; dailyMills(T);
  assert.equal(h.food, was);
});

test('nobody sits down to it in the night, hungry, ill, very young, or while another of the family is at it', () => {
  const T = make('rook').towns[0], [p, h] = hearth(T), age = T.age(p);
  assert.ok(milling(T, p, age, 10, h));
  assert.equal(milling(T, p, age, 3, h), null);
  assert.equal(milling(T, p, 8, 10, h), null);
  assert.equal(milling(T, p, age, 10, null), null);
  p.hunger = 0.2;
  assert.equal(milling(T, p, age, 10, h), null);
  p.hunger = 0.9;
  const o = T.people[h.residents.find((id) => id !== p.id)!];
  o.act = { ...o.act, kind: 'grind' };
  assert.equal(milling(T, p, age, 10, h), null);
});

test('to the mill and back: a fortieth of the meals stays there, the rest comes home as flour, and none is lost', () => {
  const T = make('rook').towns[0], [m, , miller] = mill(T), [p, h] = hearth(T, 3, [miller]), was = grain(T);
  T.world.byType.market[0].priceFood = 1;
  const g = milling(T, p, T.age(p), 10, h)!;
  assert.equal(g.at, m);
  shoulder(T, p, g);
  near(p.pack, g.q); near(grain(T), was);
  assert.ok(h.food < 40 && h.atMill! > 0);
  arrive(p, m);
  assert.equal(grist(T, p, m), false); // not yet
  let n = 0;
  while (!grist(T, p, m)) { assert.equal(millwork(T, m), true); assert.ok(++n < 20); }
  assert.ok(n >= Math.floor(g.q / 22) && n <= Math.ceil(g.q / 20), `${n} times ten minutes for ${g.q} meals`);
  near(m.stockFood, g.q * TOLL);
  near(p.pack, g.q * (1 - TOLL));
  near(grain(T), was);
  unload(T, p, h);
  assert.equal(p.pack, 0); assert.equal(h.atMill, 0);
  near(h.flour! * BREAD, 14 * (1 - TOLL)); // one load of 28 kilos
  near(grain(T), was);
  assert.equal(millwork(T, m), false); // nobody left: he can get on with something else
});

test('they take the grain of those they get on with along, five homes at most, and each gets its own back', () => {
  const T = make('rook').towns[0], [m, , miller] = mill(T), [p, h] = hearth(T, 3, [miller]);
  T.world.byType.market[0].priceFood = 1;
  p.rels.clear();
  const others = homes(T).filter((x) => x !== h && x.residents.length > 1).slice(0, 8);
  for (const x of others) p.rels.set(x.residents[0], { aff: 0.8 } as never);
  const g = milling(T, p, T.age(p), 10, h)!;
  assert.equal(g.sacks!.length, 6);
  near(g.q, 6 * 14);
  assert.equal(milling(T, p, 12, 10, h)!.sacks!.length, 3); // a child carries half
  shoulder(T, p, g); arrive(p, m);
  assert.equal(milling(T, T.people[others[0].residents[0]], 30, 10, others[0]), null); // theirs is gone already
  while (!grist(T, p, m)) millwork(T, m);
  unload(T, p, h);
  for (const [id] of g.sacks!) { const x = T.world.buildings[id]; near(x.flour! * BREAD, 14 * (1 - TOLL)); near(x.food, 40 - 14 * TOLL); assert.equal(x.atMill, 0); }
});

test('where bread is dear the toll costs more than the grinding, and people keep to the quern', () => {
  const T = make('rook').towns[0], [m, , miller] = mill(T), [p, h] = hearth(T, 3, [miller]), M = T.world.byType.market[0];
  T.wageLevel = 1;
  M.priceFood = 1;
  assert.equal(milling(T, p, T.age(p), 10, h)!.at, m);
  M.priceFood = 6;
  assert.equal(milling(T, p, T.age(p), 10, h)!.at, h);
  const f = T.world.fieldTo(m.id);
  T.usualBread = 6;
  const dear = prospect(T, 'water', f);
  T.usualBread = 1;
  assert.ok(dear.meals === 0 && dear.gain < 0 && prospect(T, 'water', f).meals > 0);
});

test('when it does not turn they go home with their grain and grind it there', () => {
  const T = make('rook').towns[0], [m, , miller] = mill(T), [p, h] = hearth(T, 3, [miller]);
  T.world.byType.market[0].priceFood = 1;
  shoulder(T, p, milling(T, p, T.age(p), 10, h)!); arrive(p, m);
  miller.act = { ...miller.act, kind: 'home' };
  assert.equal(turning(T, m), false);
  assert.equal(grist(T, p, m), true);
  unload(T, p, h);
  assert.equal(h.food, 40); assert.equal(h.flour, 0);
  p.act = { ...p.act, kind: 'home' };
  assert.equal(milling(T, p, T.age(p), 10, h)!.at, h);
  // and in half the year it cannot, though the miller is there
  miller.act = { ...miller.act, kind: 'work' };
  MILLS.still = true;
  let n = 0;
  for (let d = 0; d < 480; d++) { T.tick += DAY; if (turning(T, m)) n++; }
  assert.ok(n > 480 * 0.8 && n < 480, `${n} of 480 days`);
});

test('stones wear with use and with time, the owner pays for new ones, and not a coin is lost or made', () => {
  const T = make('rook').towns[0], [m, lord] = mill(T), M = T.world.byType.market[0];
  assert.equal(m.stones, 1);
  dailyMills(T);
  near(m.stones!, 1 - 1 / (11 * YEAR));
  m.stones = 0.5; M.stockGoods = 50;
  const was = coins(T), had = lord.money;
  dailyMills(T);
  assert.ok(m.stones! > 0.99 && lord.money < had && M.stockGoods < 50);
  near(coins(T), was, 1e-6);
  m.stones = 0;
  assert.equal(turning(T, m), false);
});

test('the toll is sold: the miller has the pay for his hours, the owner the rest', () => {
  const T = make('rook').towns[0], [m, lord] = mill(T), M = T.world.byType.market[0];
  T.farmFund = 500; m.stockFood = 25; M.priceFood = 2;
  const was = coins(T), food = grain(T), had = lord.money, till = m.cash;
  dailyMills(T);
  const his = m.cash - till, rent = lord.money - had;
  near(his + rent, 25 * 2 * 0.65);
  assert.ok(his > 5 && his < rent, `${his} and ${rent}`); // a day's grinding, about his day's pay
  near(coins(T), was);
  assert.ok(m.stockFood === 0 && grain(T) <= food);
});

test('whoever puts one up pays for it, and it takes as long as a mill takes', () => {
  const T = make('rook').towns[0], A = T.living.filter((p) => T.age(p) > 20), lord = A[0], miller = A.find((p) => !p.owner && p !== lord)!;
  lord.money += 2000;
  const was = coins(T), b = putUp(T, lord, miller, 'wind', T.world.millSite(false)!);
  near(coins(T), was);
  assert.ok(b.craft === 'mill' && b.power === 'wind' && b.type === 'workshop' && b.landlord === lord.id && b.ownerId === miller.id);
  assert.ok(b.work!.all >= KIND.wind.days - 1 && b.work!.goods >= KIND.wind.goods - 1e-6, `${b.work!.all} days and ${b.work!.goods} goods`);
  assert.equal(millOf(T), undefined); // it does not stand yet
  assert.equal(turning(T, b), false);
});

test('somebody with money puts one up where it would pay, nobody where bread is dear, and people then take their grain there', () => {
  const R = make('wren', 1, 120), T = R.towns[0];
  days(R, 10);
  while (T.day % 12 !== 7) T.tick += DAY;
  for (const h of homes(T)) h.food += 30;
  T.living.find((p) => T.age(p) > 30)!.money += 5000;
  const count = () => T.world.buildings.filter((b) => b.craft === 'mill').length;
  T.world.byType.market[0].priceGoods = 12;
  T.usualBread = 6; dailyMills(T);
  assert.equal(count(), 0);
  T.usualBread = 2; dailyMills(T); dailyMills(T);
  assert.equal(count(), 1); // and not a second one
  const m = T.world.buildings.find((b) => b.craft === 'mill')!;
  let ground = false, d = 0;
  for (; d < 90 && !ground; d++) { if (!m.work) for (const h of homes(T)) h.food = Math.max(h.food, 25); days(R, 1); ground = T.living.some((p) => p.journal.some((e) => e.c === 'milled')); }
  assert.ok(ground, 'it is built, and somebody has had grain ground there');
  dailyMills(T);
  assert.ok(homes(T).every((h) => h.flour! >= 0 && h.flour! * BREAD <= h.food + 1e-6), 'each morning flour is no more than there is in the pantry');
});

test('an empty mill is let again when it promises to bring in something', () => {
  const T = make('rook').towns[0], [m, lord, miller] = mill(T);
  T.closeDown(m);
  assert.ok(m.closed && miller.jobId < 0 && !turning(T, m));
  while (T.day % 12 !== 7) T.tick += DAY;
  hearth(T);
  T.usualBread = 6; dailyMills(T);
  assert.ok(m.closed);
  hearth(T);
  T.usualBread = 1; dailyMills(T);
  assert.ok(!m.closed && m.employees.length === 1 && m.landlord === lord.id && m.cash > 0);
  assert.ok(T.businesses.includes(m) && T.world.byType.workshop.filter((b) => b === m).length === 1);
});

test('a town goes on with its grinding after it is saved, people at the mill included', () => {
  const a = make('wren', 1, 120), T = a.towns[0];
  days(a, 10);
  mill(T);
  for (const h of homes(T)) h.food += 20;
  T.world.byType.market[0].priceFood = 1; T.usualBread = 1;
  for (let i = 0; i < 3000 && !T.living.some((p) => p.act.kind === 'grind' && p.act.sacks); i++) a.step();
  assert.ok(T.living.some((p) => p.act.kind === 'grind' && p.act.sacks), 'somebody is on the way to it');
  const b = loadRealm(saveRealm(a));
  days(a, 12);
  days(b, 12);
  const look = (R: Realm) => R.towns.map((t) => [t.living.map((p) => [p.id, p.hunger, p.money, p.pack, p.act.kind, p.x]), t.world.buildings.map((x) => [x.food, x.flour, x.cash, x.stones, x.atMill ?? 0])]);
  assert.deepEqual(look(b), look(a));
});

test('a world saved before anybody ground anything opens, and has flour the next morning', () => {
  without('MILLS');
  const a = make('rook', 1, 80);
  days(a, 10);
  back();
  const b = loadRealm(saveRealm(a));
  days(b, 2);
  const T = b.towns[0];
  assert.ok(homes(T).every((h) => h.flour !== undefined) && homes(T).some((h) => h.flour! > 0));
});

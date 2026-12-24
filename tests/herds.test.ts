// Animals: they have to be fed, and there are never more of them than were born. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Realm, type Party } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Building, Herd, Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { cartAt, askCart } from '../src/sim/tools.ts';
import { craves, feed, milking } from '../src/sim/care.ts';
import { fair, heirOf } from '../src/sim/economy.ts';
import { remember, without } from '../src/sim/rules.ts';
import { HERDS, arrived, bequeath, dailyHerds, drive, dung, grass, handOver, harness, hayday, mow, none, oldHerds, shareOut, teamed, unhorsed, type Keeper } from '../src/sim/herds.ts';

const DAY = 144, YEAR = 48, back = remember();
afterEach(back);
const make = (seed: string, towns = 1, population = 90) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} and not ${b}`);
const farms = (T: Simulation) => T.world.byType.farm;
const heads = (h?: Herd) => (h ? h.draught + h.cows + h.young : 0);
const all = (T: Simulation) => farms(T).reduce((a, f) => a + heads(f.herd), 0) + T.living.reduce((a, p) => a + heads(p.beasts), 0);
const world = (R: Realm) => R.towns.reduce((a, T) => a + all(T), 0) + [...new Set(R.parties.flatMap((p) => p.cart ?? []))].reduce((a, c) => a + (c.team ?? 0), 0);
const coins = (T: Simulation) => T.people.reduce((a, p) => a + p.money, 0) + T.world.buildings.reduce((a, b) => a + b.cash, 0) + T.treasury;
const meals = (T: Simulation) => T.world.buildings.reduce((a, b) => a + (b.food ?? 0) + (b.stockFood ?? 0) + (b.milk ?? 0), 0) + T.living.reduce((a, p) => a + p.pack, 0);
/** The clock is put to this day of a year. */
const on = (T: Simulation, doy: number) => { while (T.day % YEAR !== doy) T.tick += DAY; };
/** Nobody has an animal any more. */
const clear = (T: Simulation) => { for (const f of farms(T)) { f.herd = none(); f.hay = 0; } for (const p of T.living) p.beasts = undefined; for (const h of T.world.byType.house) { h.herd = none(); h.hay = h.lean = h.milk = 0; } };
/** Two homes, each with somebody of between twenty and fifty in it. */
const homes = (T: Simulation) => T.world.byType.house.flatMap((h) => { const p = h.residents.map((id) => T.people[id]).find((q) => T.age(q) > 20 && T.age(q) < 50); return p ? [[h, p] as [Building, Person]] : []; });
const own = (h: Building, p: Person, x: Partial<Herd>): Keeper => { p.beasts = { ...none(), ...x }; h.herd = { ...p.beasts }; return { b: h, p, h: p.beasts }; };

test('with every rule off, this one too, the world is the one from before anything had to be made', () => {
  without();
  const R = make('rook', 2, 60), h = createHash('sha1');
  for (let d = 0; d < YEAR; d++) { days(R, 1); if (d % 12 === 11) for (const T of R.towns) for (const p of T.living) h.update(`${p.key},${p.hunger},${p.money},${p.mood},${p.health},${p.homeId},${p.jobId};`); }
  assert.equal(h.digest('hex').slice(0, 16), 'c9f2b14f0a5db3c1'); // the record in works.test.ts
});

test('switched off, there is no animal, no hay and no milk, and a farm works as it always did', () => {
  HERDS.keep = false;
  const R = make('rook', 1, 60);
  days(R, 16);
  const T = R.towns[0];
  assert.equal(all(T), 0);
  assert.ok(T.world.buildings.every((b) => !b.herd && b.hay === undefined && b.milk === undefined));
  assert.ok(farms(T).every((f) => teamed(f) === 1) && dung(T) === 1 && !unhorsed(T));
});

test('an old village has a team on every farm and its cows with those who have money; settlers bring nothing', () => {
  const R = make('fen', 1, 120), T = R.towns[0], cows = T.living.reduce((a, p) => a + (p.beasts?.cows ?? 0), 0);
  for (const f of farms(T)) assert.ok(f.herd!.draught >= Math.min(8, f.employees.length) && teamed(f) === 1);
  near(cows, T.living.length * 0.11, 1);
  const rich = (own: boolean) => { const M = T.world.byType.house.filter((h) => h.residents.length && !!h.herd?.cows === own).map((h) => Math.max(...h.residents.map((id) => T.people[id].money))); return M.reduce((a, b) => a + b, 0) / M.length; };
  assert.ok(rich(true) > rich(false));
  const N = R.addTown(R.region.sites.findIndex((_, k) => !R.site.includes(k)), 60, true);
  assert.equal(all(N), 0);
});

test('there are never more animals than there were, unless calves are born, wherever the carts go', () => {
  const R = make('rook', 3, 90);
  days(R, 24);
  let was = world(R), teams = 0;
  for (let d = 24; d < YEAR; d++) {
    days(R, 1);
    teams += R.parties.filter((p) => p.cart?.team).length;
    const now = world(R);
    assert.ok(now <= was, `day ${d}: ${now} after ${was}`);
    for (const T of R.towns) for (const x of [...farms(T).map((f) => f.herd), ...T.living.map((p) => p.beasts)]) if (x) assert.ok(x.draught >= 0 && x.cows >= 0 && x.young >= 0 && Number.isInteger(x.draught + x.cows + x.young));
    was = now;
  }
  assert.ok(teams > 0, 'some cart was on the road');
});

test('fewer animals, less ploughed: none at all leaves about two thirds of the work', () => {
  const R = make('rook'), T = R.towns[0], f = farms(T)[0], n = Math.min(8, f.employees.length);
  f.yoke = n; assert.equal(teamed(f), 1);
  f.yoke = n + 5; assert.equal(teamed(f), 1);
  f.yoke = n / 2; const half = teamed(f);
  f.yoke = 0; const none = teamed(f);
  assert.ok(none < half && half < 1);
  near(none, 57 / (57 + 26));
  f.yoke = n; f.lean = 1; near(teamed(f), half); // starved, they do half
  HERDS.plough = false; f.yoke = 0; assert.equal(teamed(f), 1);
});

test('oxen are lent for pay once the lender has ploughed, and nobody makes money of it', () => {
  const R = make('rook'), T = R.towns[0], [a, b] = farms(T);
  on(T, 26); clear(T);
  a.herd!.draught = 14; b.herd!.draught = 0; b.cash = 5000; a.cash = 100;
  for (const f of farms(T)) if (f !== a) f.herd!.draught = 0;
  const was = coins(T), before = a.cash;
  T.beast!.draught = 1e9; // nobody buys
  dailyHerds(T);
  assert.ok(b.yoke! > 0 && a.yoke! >= Math.min(8, a.employees.length));
  assert.ok(a.cash > before);
  near(coins(T), was);
});

test('a cow is bought by who has the money, at one price, and the money and the cow both change hands', () => {
  const R = make('rook'), T = R.towns[0];
  clear(T);
  const [[h1, seller], [h2, buyer]] = homes(T), K = [own(h1, seller, { cows: 3, draught: 1 })];
  for (const p of T.living) p.money = 10;
  for (const f of farms(T)) f.cash = 0;
  h1.food = 50; buyer.money = 1000;
  const was = coins(T), at = T.beast!.cows;
  fair(T, K, 10);
  assert.equal(buyer.beasts?.cows, 1); assert.equal(seller.beasts!.cows, 2);
  near(buyer.money, 1000 - at); near(seller.money, 10 + at); near(coins(T), was);
  assert.ok(T.beast!.draught < 66, 'nobody wanted the ox');
  assert.ok(!T.living.some((p) => p !== buyer && p !== seller && p.beasts), 'and nobody who could not pay has one');
  const F = farms(T)[0]; F.cash = 5000; F.herd!.draught = 0; h2.food = 50;
  const ox = T.beast!.draught;
  fair(T, K, 30);
  assert.equal(F.herd!.draught, 1); near(F.cash, 5000 - ox);
  assert.equal(seller.beasts!.draught, 0);
});

test('the smallest in the house drink first, then those next door who can pay, and children without either have bread', () => {
  const R = make('elm', 1, 150), T = R.towns[0];
  clear(T); on(T, 14);
  const small = T.world.byType.house.filter((h) => craves(T, h) > 0.5).slice(0, 3), [a, b, c] = small;
  assert.ok(c, 'three homes with small children');
  const grown = (h: Building) => h.residents.map((id) => T.people[id]).find((p) => T.age(p) >= 16)!;
  for (const h of T.world.byType.house) for (const id of h.residents) T.people[id].money = 0;
  for (const h of T.world.byType.house) h.food = 20;
  grown(b).money = 100;
  const was = coins(T), ate = meals(T), K = [own(a, grown(a), { cows: 6 })], q = (6 * 33) / YEAR * [1.2, 1.7, 0.9, 0.2][T.season];
  milking(T, K);
  near(a.milk!, Math.min(q, craves(T, a)));
  if (q > craves(T, a)) assert.ok(b.milk! > 0);
  assert.ok(!c.milk, 'no money, no milk');
  near(coins(T), was); near(meals(T), ate + q);
  const kid = a.residents.map((id) => T.people[id]).find((p) => T.age(p) < 5 && T.age(p) > 2)!;
  if (kid) { a.occupants = [...a.residents]; kid.hunger = 0; const m = a.milk!; feed(T, kid, a, T.age(kid)); assert.ok(kid.hunger > 0 && a.milk! < m); }
});

test('hay is made by somebody, on a farm in its working time and at home on a free day', () => {
  const R = make('rook'), T = R.towns[0], f = farms(T)[0];
  on(T, 15);
  f.hay = 0; f.herd = { ...none(), draught: 8 };
  assert.ok(mow(T, f, 1) && f.hay > 0);
  f.hay = 24 * 8; assert.ok(!mow(T, f, 1), 'enough');
  on(T, 33); f.hay = 0; assert.ok(!mow(T, f, 1), 'nothing grows');
  on(T, 15); clear(T);
  const [[h, p]] = homes(T);
  if (p.jobId >= 0) T.leaveJob(p, 'quit');
  p.sick = null; p.turn = undefined; own(h, p, { cows: 1 });
  dailyHerds(T);
  assert.ok(h.residents.some((id) => T.people[id].turn?.hay));
  const q = T.living.find((x) => x.turn?.hay)!, n = q.turn!.n; let i = 1;
  while (hayday(T, q, h)) i++;
  assert.equal(i, n); assert.ok(h.hay! > 8, `${h.hay} days`);
  const had = h.hay!; T.tick += DAY; dailyHerds(T);
  assert.ok(had > 24 * 0.99 || T.living.some((x) => x.turn?.hay), 'and with bare hands they are not done in a day');
});

test('where nobody can mow somebody is paid to, by the coin', () => {
  const R = make('rook'), T = R.towns[0], [[h, p]] = homes(T), q = T.living.find((x) => x.homeId !== h.id && T.age(x) > 20 && T.age(x) < 50)!;
  h.hay = 0; p.money = 500; q.turn = { b: h.id, n: 48, hay: true };
  const was = coins(T), had = q.money;
  while (hayday(T, q, h));
  near(q.money - had, 9 * T.wageLevel); near(coins(T), was);
});

test('without hay they get thin and die, and what the hay will not carry is killed in autumn and eaten', () => {
  const R = make('rook'), T = R.towns[0], [[h, p]] = homes(T);
  for (const x of T.living) x.money = 1000; // nobody has to sell
  on(T, 32); clear(T); own(h, p, { cows: 2, young: 2 }); h.hay = 24; // half of what they need
  const had = h.food;
  dailyHerds(T);
  assert.ok(p.beasts!.cows >= 1 && p.beasts!.young === 0, JSON.stringify(p.beasts));
  assert.ok(h.food > had + 11, 'and there is meat');
  T.tick += DAY; h.hay = 0; own(h, p, { cows: 9 });
  for (let d = 0; d < 14; d++) { dailyHerds(T); T.tick += DAY; if (d === 5) assert.ok(h.lean! > 0.5); }
  assert.ok((p.beasts?.cows ?? 0) < 7);
});

test('a herd too big for the grass gets thin in summer, and a bigger field leaves less', () => {
  const R = make('rook'), T = R.towns[0];
  assert.equal(grass(T, 1), 1);
  assert.ok(grass(T, 2000) < 0.5 && grass(T, 4000) < grass(T, 2000));
  const g = grass(T, 2000); farms(T)[0].field = undefined;
  assert.ok(grass(T, 2000) > g);
});

test('a family that starves with nothing to buy bread for eats its cow, and one that has bread does not', () => {
  for (const poor of [true, false]) {
    const R = make('rook'), T = R.towns[0], [[h, p]] = homes(T);
    on(T, 26); clear(T); own(h, p, { cows: 1 }); h.hay = 24; T.beast!.cows = 1e9;
    for (const x of T.living) x.money = poor ? 0 : 1000;
    h.food = poor ? 0 : 50; p.starving = true;
    dailyHerds(T);
    assert.equal(p.beasts?.cows ?? 0, poor ? 0 : 1);
    if (poor) assert.ok(h.food > 15);
  }
});

test('a cart takes two oxen from the farm that can spare them, brings them home, and without oxen there is no cart', () => {
  const R = make('rook', 2, 90), T = R.towns[0], [a, b] = farms(T);
  clear(T);
  a.herd!.draught = 12; b.herd!.draught = 3; a.yoke = 12; a.carts = 1;
  assert.ok(cartAt(T));
  const p = { kind: 'caravan', from: 0, to: 1, people: [], cart: { b: a.id, life: 1 }, back: false } as unknown as Party;
  harness(R, p);
  assert.equal(a.herd!.draught, 10); assert.equal(p.cart!.team, 2); assert.equal(a.yoke, 10);
  harness(R, p); assert.equal(a.herd!.draught, 10, 'only once');
  Object.assign(p, { from: 1, to: 0, back: true });
  arrived(R, p, p.cart);
  assert.equal(a.herd!.draught, 12);
  drive(T, 0.5); assert.equal(a.yoke, 9);
  for (const f of farms(T)) f.herd!.draught = 1;
  assert.ok(unhorsed(T) && !cartAt(T) && !askCart(T));
  HERDS.carts = false; assert.ok(!unhorsed(T) && cartAt(T));
});

test('animals go to the heir, with a farm to another farm, and with those who leave a town', () => {
  const R = make('rook'), T = R.towns[0], [a, b] = farms(T), n = () => all(T);
  clear(T);
  const [[h, p]] = homes(T); own(h, p, { cows: 2, young: 1 });
  const heir = heirOf(T, p) ?? T.living.find((x) => x !== p)!;
  bequeath(T, p, heir); assert.equal(heir.beasts!.cows, 2); assert.equal(n(), 3);
  heir.beasts = undefined; own(h, p, { cows: 2, young: 1 });
  bequeath(T, p, null); assert.equal(n(), 3); assert.ok(!p.beasts);
  a.herd = { ...none(), draught: 7 }; a.hay = 50; b.hay = 10;
  const was = n();
  handOver(T, a, b); assert.equal(n(), was); assert.equal(b.hay, 60); assert.equal(heads(a.herd), 0);
  const go = T.living.slice(0, 5); shareOut(T, go);
  assert.equal(go.reduce((s, x) => s + heads(x.beasts), 0), farms(T).length ? was : 0);
});

test('a murrain kills most of the cattle in some days and is told of', () => {
  const R = make('rook'), T = R.towns[0];
  on(T, 24); const was = all(T);
  T.beast!.until = T.day + 12;
  for (let d = 0; d < 12; d++) { dailyHerds(T); T.tick += DAY; }
  assert.ok(all(T) < was * 0.65 && all(T) > was * 0.15, `${all(T)} of ${was}`);
});

test('dung goes as far as the animals', () => {
  const R = make('rook'), T = R.towns[0], full = dung(T);
  clear(T); assert.equal(dung(T), 0); assert.ok(full > 0.5);
  HERDS.dung = false; assert.equal(dung(T), 1);
});

test('a saved world carries on exactly, and one from before there were animals gets an old village\'s', () => {
  const R = make('wren', 2, 70);
  days(R, 20);
  const old = JSON.parse(JSON.stringify(saveRealm(R))), L = loadRealm(JSON.parse(JSON.stringify(old)));
  days(R, 16); days(L, 16);
  const print = (X: Realm) => JSON.stringify(X.towns.map((T) => [T.beast, T.living.map((p) => [p.key, p.money, p.hunger, p.beasts]), farms(T).map((f) => [f.herd, f.hay, f.yoke, f.cash])]));
  assert.equal(print(L), print(R));
  const strip = (x: unknown): unknown => (Array.isArray(x) ? x.map(strip) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => !['beast', 'beasts', 'herd', 'hay', 'yoke', 'lean', 'milk'].includes(k)).map(([k, v]) => [k, strip(v)])) : x);
  const B = loadRealm(strip(old) as Parameters<typeof loadRealm>[0]);
  assert.ok(farms(B.towns[0]).every((f) => f.herd!.draught > 0));
  days(B, 2);
});

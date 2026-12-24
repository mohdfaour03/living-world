// Where the rules about wood, ways, boats, neighbours and the shared table meet. Each test marked `todo` shows a fault that is still
// there: it says what ought to hold, and fails. Whoever mends the fault takes the mark away. Run with: node --test tests/check.test.ts
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Realm, type Party } from '../src/sim/realm.ts';
import { isPublic, type Simulation } from '../src/sim/sim.ts';
import type { Building, Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { TILE } from '../src/sim/world.ts';
import { price } from '../src/sim/works.ts';
import { endTurn } from '../src/sim/hands.ts';
import { recall, stepWays, tread } from '../src/sim/ways.ts';
import { castOff, passage, waterway } from '../src/sim/boats.ts';
import { errand, fell, haul, setOut } from '../src/sim/woods.ts';
import { remember } from '../src/sim/rules.ts';

const DAY = 144, back = remember();
afterEach(back);
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };
const boats = (R: Realm) => sum(R.towns, (T) => sum(T.world.buildings, (b) => b.boats ?? 0)) + sum(R.parties, (p) => p.boat?.life ?? 0);
interface Inside { trade(i: number): void; arrive(p: Party): void; abandon(i: number): void; send(p: object, days: number): Party; uproot(T: Simulation, g: Person[], where: string): Person[]; admit(g: Person[], from: number, to: number): void }
const inside = (R: Realm) => R as unknown as Inside;
const arrive = (R: Realm, p: Party) => { R.parties = R.parties.filter((q) => q !== p); inside(R).arrive(p); };

/** In "rook" the towns 0, 2 and 3 have water. Town 3 has cheap bread, a boat, and somebody who knows that bread is dear in 0. */
function port() {
  const R = make('rook', 4, 100), T = R.towns[3];
  days(R, 6);
  while (R.tick % DAY !== 47) R.step();
  T.world.byType.farm[0].boats = 1;
  for (const f of T.world.byType.farm) f.stockFood = 700;
  for (const p of T.living) if (T.age(p) >= 19) p.money += 1000;
  R.refreshStats();
  R.parties = R.parties.filter((p) => p.from !== 3 && p.to !== 3);
  for (const [i, bread] of [[0, 3.2], [1, 1], [2, 1], [3, 1]]) { R.stats[i].price = bread; R.stats[i].goods = 10; }
  R.heard.set(3 * 64, { f: 3.2, g: 10, day: R.day });
  return { R, T };
}
function voyage(R: Realm): Party {
  const had = new Set(R.parties);
  for (let i = 0; i < 200; i++) {
    inside(R).trade(3);
    const p = R.parties.find((q) => !had.has(q));
    if (p) return p;
  }
  assert.fail('nobody set out');
}

// ---------------------------------------------------------------- what holds
test('through wars, ruin and new towns everybody is in one place, and nobody is left behind in a town that is given up', () => {
  const R = make('elm', 4, 60), own = R as unknown as { declare(a: number, b: number, why: string, day: number, stake: number): void; settle(): void };
  days(R, 6);
  const check = () => {
    const out = new Map<string, number>();
    const put = (w: number, id: number, by: number) => { assert.equal(out.get(`${w}/${id}`), undefined, `twice on the road, day ${R.day}`); out.set(`${w}/${id}`, by); };
    for (const p of R.parties) for (const e of p.people) put(e.w, e.id, p.id);
    for (const g of R.region.gangs) for (const id of g.ids) put(g.w, id, g.id);
    R.towns.forEach((T, w) => { for (const p of T.living) if (p.alive) { assert.equal(out.get(`${w}/${p.id}`) ?? 0, p.away, `day ${R.day}`); if (R.ruined[w]) assert.ok(p.away, 'alone in a town in ruins'); } });
  };
  for (let d = 0; d < 45; d++) {
    for (let i = 0; i < DAY; i++) { R.step(); if (i % 12 === 0) check(); }
    if (d === 4) own.declare(0, 1, 'a test', R.day, 1);
    if (d === 9) inside(R).abandon(2);
    if (d === 15) { for (const T of R.towns) { T.soil = 0.8; for (const f of T.world.byType.farm) f.stockFood = 12 * T.living.length; } R.refreshStats(); for (let k = 0; k < 200 && !R.parties.some((p) => p.kind === 'settlers'); k++) own.settle(); for (const T of R.towns) T.soil = 1; }
    if (d === 25) own.declare(3, 0, 'a test', R.day, 1);
  }
  assert.ok(R.totals.battles > 0 && R.totals.ruined > 0 && R.totals.founded > 0, JSON.stringify(R.totals));
});

// ---------------------------------------------------------------- wood
test('a cart that is out for wood is not in the yard as well', { todo: 'errand() asks cartAt(), and setOut() only wears the cart: it is never lent, so a dozen people take the same one on one morning' }, () => {
  const T = make('rook', 1, 100).towns[0], W = T.world;
  days(T.realm!, 1);
  while (T.season !== 1) T.tick += DAY;
  const yard = W.byType.farm[0];
  for (const b of W.buildings) if (b.carts !== undefined) b.carts = 0;
  yard.carts = 1;
  const heads = W.byType.house.filter((h) => h.residents.some((id) => T.age(T.people[id]) > 20 && T.age(T.people[id]) < 60)).slice(0, 12).map((h) => T.people[h.residents.find((id) => T.age(T.people[id]) > 20 && T.age(T.people[id]) < 60)!]);
  for (const p of heads) { const h = T.home(p)!; if (p.jobId >= 0) T.leaveJob(p, 'quit'); p.sick = null; p.money = 60; p.x = h.doorX; p.y = h.doorY; h.logs = 0; h.keep = 12; }
  T.median = 60;
  let out = 0;
  for (const p of heads) { const e = errand(T, p, T.age(p), 8); if (e) { setOut(T, p, e); if (e.cart) out++; } }
  assert.ok(out > 0, 'nobody wanted a cart, so this shows nothing');
  assert.equal(out, 1, `${out} people out with the one cart in town`);
});
test('where the last tree has been felled, timber is not cheaper than ever', { todo: 'nextPiece() sets W.far to 0 when no tree is left, and haul() then takes days off the job; fell() hands out wood nobody can have cut' }, () => {
  const T = make('rook', 1, 80).towns[0], W = T.world;
  days(T.realm!, 1);
  const usual = price(T, 1);
  for (let i = 0; i < W.tiles.length; i++) if (W.tiles[i] === TILE.FOREST || W.tiles[i] === TILE.STUMPS || W.tiles[i] === TILE.SAPLINGS) W.tiles[i] = TILE.GRASS;
  const had = W.taken[1];
  fell(T, 50);
  assert.equal(W.piece, -1);
  assert.ok(price(T, 1) >= usual && haul(T, 1, 12) >= 0, `a frame costs ${price(T, 1).toFixed(0)} with no tree in reach, and ${usual.toFixed(0)} with a wood`);
  assert.equal(W.taken[1], had, '50 cubic metres came from a land without trees');
});
test('a load of wood is not lost when whoever carries it is called to the road', { todo: 'sendAway() puts another errand in place of this one, with the load on it' }, () => {
  const R = make('saved', 1, 80), T = R.towns[0];
  days(R, 13);
  let p: Person | undefined;
  while (!p) { R.step(); p = T.living.find((q) => q.act.kind === 'wood' && q.act.load); }
  const load = p.act.load!, h = T.world.buildings[p.act.dest], had = h.logs ?? 0;
  T.sendAway(p, 999);
  T.bringHome(p);
  assert.ok((h.logs ?? 0) + (p.act.load ?? 0) >= had + load - 1e-9, `${load.toFixed(1)} days of fire are gone`);
});

// ---------------------------------------------------------------- the map in people's heads
test('a remembered way is the best way over the map as it is, so that a saved world carries on exactly', { todo: 'addHouse() and addBusiness() only raise W.version: maps drawn before stay in use, and a loaded world draws new ones' }, () => {
  const R = make('rook', 1, 100), W = R.towns[0].world;
  days(R, 2);
  for (let i = 0; i < 6; i++) { W.addHouse(); W.addBusiness('workshop', 'Test'); }
  for (let i = 0; i < 60; i++) R.step(); // time to think of some ways again
  const V = loadRealm(saveRealm(R)).towns[0].world;
  let known = 0, stale = 0;
  for (const [id, f] of (W as unknown as { fields: Map<number, Uint16Array> }).fields) { known++; const g = V.fieldTo(id); if (f.some((d, i) => d !== g[i])) stale++; }
  assert.ok(known > 5);
  assert.equal(stale, 0, `${stale} of ${known} remembered ways are not those a loaded world finds`);
});

// ---------------------------------------------------------------- newcomers, and small children
test('somebody who has just come to town is at home once', { todo: 'settle() puts them into the house with the errand they had at home still not done, and move() puts them in again; an older fault, but minded() in care.ts takes the ghost for a grown-up' }, () => {
  const R = make('elm', 2, 90), A = R.towns[0], B = R.towns[1];
  days(R, 2);
  while (R.tick % DAY !== 60) R.step();
  const v = B.vacantHouse() ?? B.world.byType.house[0];
  for (const id of v.residents.slice()) B.setHome(B.people[id], null);
  const p = A.living.find((q) => !q.away && A.age(q) > 18 && q.partnerId < 0 && !q.owner && q.id !== A.mayor)!;
  p.act = { kind: 'social', dest: A.world.byType.plaza[0].id, arrived: false, start: R.tick, until: Infinity, dur: 3, with: -1 }; // on their way to the square when the cart leaves
  const g = inside(R).uproot(A, [p], B.townName);
  inside(R).admit(g, 0, 1);
  days(R, 1);
  const twice = B.world.buildings.flatMap((b) => b.occupants.filter((id) => B.people[id].inside !== b.id || b.occupants.indexOf(id) !== b.occupants.lastIndexOf(id)));
  assert.deepEqual(twice, [], 'counted as at home while they are out');
});
/** Only these two could sail: everybody else is locked up. */
function onlyTwo(change: (T: Simulation, a: Person, b: Person) => void) {
  const { R, T } = port(), far = R.region.sites.map((_s, k) => k).find((k) => k !== R.site[3] && waterway(R.region, R.site[3], k))!;
  T.treasury = 5000;
  const [a, b] = T.living.filter((q) => q.alive && !q.away && !q.sick && !q.pregnant && !q.owner && q.id !== T.mayor && q.sex === 'f' && T.age(q) > 19 && T.age(q) < 40);
  for (const q of T.living) if (q !== a && q !== b) q.jailUntil = T.tick + 999;
  for (const q of [a, b]) { q.health = 1; q.nurse = 0; }
  assert.ok(passage(R, 3, far), 'nobody would sail in any case');
  change(T, a, b);
  return passage(R, 3, far);
}
test('no ship takes a mother from the child at her breast', { todo: 'crew() in boats.ts does not ask, as free() in ways.ts does; nor does trade() in realm.ts, which is older' }, () => {
  assert.equal(onlyTwo((_T, a) => { a.nurse = 0.28; }), null);
});
test('nobody is sent off who is the only one at home with a small child', { todo: 'neither crew() in boats.ts nor trade() in realm.ts nor free() in ways.ts asks who feeds the children meanwhile' }, () => {
  assert.equal(onlyTwo((T, a) => {
    const c = T.living.find((q) => T.age(q) < 5 && !q.parents.includes(a.id))!, h = T.home(a)!;
    for (const id of h.residents.slice()) if (id !== a.id) T.setHome(T.people[id], null);
    T.setHome(c, h);
  }), null);
});

// ---------------------------------------------------------------- neighbours
test('a neighbour who has done their day is fed and remembered, though whoever asked them has set out for the next town', { todo: 'endTurn() stops when the one who asked is away, with the rest of the family at the table' }, () => {
  const T = make('yard', 1, 90).towns[0];
  days(T.realm!, 1);
  const a = T.living.find((q) => q.married && T.home(q) && T.people[q.partnerId].homeId === q.homeId)!, p = T.living.find((q) => T.age(q) > 20 && q.homeId !== a.homeId)!, h = T.home(a)!;
  h.food = 20; p.hunger = 0.4;
  p.turn = { b: h.id, n: 0, for: a.id };
  T.sendAway(a, 999);
  endTurn(T, p);
  assert.ok(h.food < 20 && p.hunger > 0.4 && (T.rel(a, p.id).owe ?? 0) > 0, 'no meal, and nobody owes them anything');
});

// ---------------------------------------------------------------- ways
test('a bridge is not finished because those who were building it are called home', { todo: 'recall() ends the job through home(), which sets the bridge up whole and pays the whole sum' }, () => {
  const R = make('bridge', 3, 80), G = R.region;
  for (const s of R.towns) s.step = () => { s.tick++; };
  (R as unknown as { daily(): void }).daily = () => {};
  days(R, 1);
  G.bridges = []; G.season = 0;
  for (const s of R.towns) { s.treasury = 4000; for (const w of s.world.byType.workshop) w.stockGoods = 30; }
  for (const a of R.live()) for (const b of R.live()) if (a !== b) for (let n = 0; n < 12; n++) tread(R, { id: 0, kind: 'caravan', from: a, to: b, start: 0, end: 0, back: false, people: [{ w: a, id: 0 }], group: [], food: 0, goods: 0, coin: 0, war: -1, cart: { b: 0, life: 1 } });
  while (R.day < 12 || R.tick % DAY !== 48) R.step();
  if (!G.gangs.some((g) => g.fund !== undefined)) stepWays(R);
  const g = G.gangs.find((x) => x.fund !== undefined)!;
  assert.ok(g, 'nobody went to a river');
  recall(R, g.w);
  assert.equal(G.bridges!.find((b) => b.i === g.i)?.since, undefined, 'it stands, on the morning they set out');
});

// ---------------------------------------------------------------- boats
test('a boat whose people have all died on the way is still a boat', { todo: 'arrive() moors a boat only through homeward(), which it does not come to when nobody aboard is alive; a cart is left at a farm' }, () => {
  const { R, T } = port(), p = voyage(R), was = boats(R);
  assert.ok(p.boat && p.sea);
  for (const e of p.people) T.die(T.people[e.id], 'a test');
  arrive(R, p);
  assert.ok(Math.abs(boats(R) - was) < 1e-6, `${(was - boats(R)).toFixed(2)} of a boat is gone`);
});
test('movers who find the town in ruins do not lose their boat', { todo: 'arrive() lets them walk in at the first living town and forgets the boat' }, () => {
  const { R } = port(), was = boats(R);
  inside(R).abandon(3);
  const p = R.parties.find((q) => q.boat && q.kind === 'migrants')!;
  assert.ok(p);
  R.ruined[p.to] = R.ruined[1] = true; // so that they go on to a town with water
  arrive(R, p);
  assert.ok(Math.abs(boats(R) - was) < 1e-6, `${(was - boats(R)).toFixed(2)} of a boat is gone`);
});
test('nobody puts to sea in winter, those who leave a town for good either', { todo: 'castOff() does not ask for the season, and docs/boats.md says that nobody does' }, () => {
  const { R, T } = port();
  while (T.season !== 3) for (const s of R.towns) s.tick += DAY;
  inside(R).abandon(3);
  assert.ok(!R.parties.some((p) => p.kind === 'migrants' && p.sea), 'a family with children at sea in winter');
});
test('those who can go by water do, though the first to leave that morning go where no water leads', { todo: 'castOff() returns at the first party without a way over water, where it should go on to the next' }, () => {
  const { R, T } = port(), dry = 1, wet = 0;
  assert.ok(!waterway(R.region, R.site[3], R.site[dry]) && waterway(R.region, R.site[3], R.site[wet]));
  const go = (to: number): Party => { const q = T.living.find((x) => x.alive && !x.away && x.partnerId < 0 && T.age(x) > 20 && x.id !== T.mayor && !x.owner && !x.children.length)!; return inside(R).send({ kind: 'migrants', from: 3, to, people: [], group: inside(R).uproot(T, [q], 'elsewhere'), food: 0, goods: 0, coin: 0 }, 2); };
  go(dry);
  const p = go(wet);
  castOff(R, 3);
  assert.ok(p.sea && p.boat, 'the boat rots at an empty town');
});
test('nobody founds a workshop while they are on the road', { todo: 'maybeFound() in sim.ts draws from everybody alive and does not ask who is away; older, but more people are away now' }, () => {
  const T = make('rook', 1, 90).towns[0], own = T as unknown as { maybeFound(): void }, was = T.businesses.length;
  days(T.realm!, 1);
  T.links.given = false;
  for (const b of T.businesses) b.slots = b.employees.length;
  const out = T.living.filter((q) => T.age(q) >= 20 && T.age(q) <= 60 && !q.owner);
  for (const q of T.living) if (q.jobId >= 0 && !q.owner) T.leaveJob(q, 'quit');
  for (const b of T.businesses) b.slots = b.employees.length;
  for (const q of out) { q.money = 500; T.sendAway(q, 999); }
  for (let i = 0; i < 40; i++) own.maybeFound();
  const who = T.businesses.slice(was).map((b: Building) => T.people[b.ownerId]);
  assert.ok(!who.some((q) => q?.away), `${who.length} founded by people who are not there`);
});

// ---------------------------------------------------------------- two jobs
/** In a new town where everybody is given work on the day they arrive, one of them was just asking for some. */
function twoJobs() {
  const T = make('rook', 1, 90).towns[0], W = T.world, m = W.byType.market[0];
  days(T.realm!, 1);
  while (T.tick % DAY !== 60) T.realm!.step();
  const p = T.people[m.ownerId], b = W.byType.workshop[0];
  p.parents = []; p.partnerId = -1; p.rep = 0; p.daysUnemployed = 0;
  for (const x of T.businesses) x.slots = x.employees.length;
  b.slots++; b.cash = 5000;
  p.act = { kind: 'seekjob', dest: W.byType.townhall[0].id, arrived: true, start: T.tick, until: T.tick, dur: 1, with: -1 };
  T.realm!.step();
  return { T, p };
}
test('somebody who was given work while asking for some does not get a second job', { todo: "finish() in mind.ts calls tryHire() without looking whether they have work by now; older, seen when settlers arrive" }, () => {
  const { T, p } = twoJobs();
  assert.equal(T.world.buildings.filter((b) => b.employees.includes(p.id)).length, 1, 'on the lists of two places');
});
test('the market of a new town does not wait for a keeper who works elsewhere', { todo: 'site() in works.ts takes whoever is on the list for a pair of hands, and of two keepers sends only the first: the job counts as going on (go), nobody else is asked, and it stands still for ever' }, () => {
  const T = make('rook', 1, 90).towns[0], m = T.world.byType.market[0], b = T.world.byType.workshop[0], p = T.people[m.ownerId];
  days(T.realm!, 1);
  assert.ok(!isPublic(m));
  p.jobId = b.id; b.employees.push(p.id); // as the test above has it
  const other = m.employees.find((id) => id !== p.id && T.people[id].jobId === m.id)!;
  for (const id of m.employees.slice()) if (id !== p.id && id !== other) T.leaveJob(T.people[id], 'quit');
  m.employees = [p.id, other];
  m.work = { is: 'again', to: 0, all: 6, left: 6, goods: 0, come: 0, by: -1, crew: [], done: 0, go: false, wait: 0, hewn: true, bare: true };
  let going = 0;
  for (let d = 0; d < 5; d++) { m.slots = 2; days(T.realm!, 1); if (m.work?.go) going++; } // in this town a third is taken on after a week; in a small one never
  assert.ok(p.jobId === b.id && going === 5, 'nothing to see: he has left the shop');
  assert.ok(!m.work || m.work.left < 6, 'under way for five days with a keeper in the shop, and nothing done');
});

// Boats are ordered, built, sailed, lost and taken, and nothing about them comes from nowhere. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Realm, type Party } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Building, Person } from '../src/sim/types.ts';
import { LAND } from '../src/sim/region.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { TOOLS, askCart, boatPrice, dailyTools } from '../src/sim/tools.ts';
import { remember } from '../src/sim/rules.ts';
import { BOATS, dailyBoats, harbour, passage, waterway, wreck } from '../src/sim/boats.ts';

const back = remember();
afterEach(back);
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * 144; i++) R.step(); };
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };
const places = (T: Simulation) => [...T.world.byType.farm, ...T.world.byType.workshop];
/** Every coin on the island, and every boat by how much life is left in it. */
const coins = (R: Realm) => sum(R.towns, (T) => sum(T.people, (p) => p.money) + sum(T.world.buildings, (b) => b.cash) + T.treasury + T.bank + T.farmFund + T.craftFund) + sum(R.parties, (p) => p.coin + sum(p.group, (q) => q.money));
const boats = (R: Realm) => sum(R.towns, (T) => sum(T.world.buildings, (b) => b.boats ?? 0)) + sum(R.parties, (p) => p.boat?.life ?? 0);
const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} and ${b}`);
/** What these tests have to call and the world keeps to itself. */
interface Inside { trade(i: number): void; arrive(p: Party): void; settle(): void; abandon(i: number): void; march(w: unknown, a: number, b: number): void; ambush(...a: unknown[]): unknown }
const inside = (R: Realm) => R as unknown as Inside;

/** In "rook" the towns 0, 2 and 3 have water and 1 has none. Bread is cheap in 3 and dear in 0, and 3 knows it. */
function port(boat = 1, n = 6) {
  const R = make('rook', 4, 100);
  days(R, n);
  while (R.tick % 144 !== 47) R.step();
  const T = R.towns[3], owner = T.world.byType.farm[0];
  if (boat) owner.boats = boat;
  for (const f of T.world.byType.farm) f.stockFood = 700;
  for (const p of T.living) if (T.age(p) >= 19) p.money += 1000; // whoever goes can pay for more than fits on a cart
  R.refreshStats();
  R.parties = R.parties.filter((p) => p.from !== 3 && p.to !== 3);
  const gap = () => { for (const [i, price] of [[0, 3.2], [1, 1], [2, 1], [3, 1]]) { R.stats[i].price = price; R.stats[i].goods = 10; } R.heard.set(3 * 64, { f: 3.2, g: 10, day: R.day }); };
  gap();
  return { R, T, owner, gap };
}
/** A caravan leaves town 3. */
function away(w: ReturnType<typeof port>) {
  const had = new Set(w.R.parties);
  for (let i = 0; i < 200; i++) {
    inside(w.R).trade(3);
    const p = w.R.parties.find((q) => !had.has(q));
    if (p) return p;
  }
  assert.fail('nobody set out');
}
const land = (R: Realm, p: Party) => { R.parties = R.parties.filter((q) => q !== p); inside(R).arrive(p); return R.parties.find((q) => q.back && q.from === p.to && q.to === p.from); };
const crew = (R: Realm, p: Party) => p.people.map((e) => R.towns[e.w].people[e.id]);

test('a way over water keeps to the water, from one landing place to the other, and is as long in both directions', () => {
  let ways = 0, dry = 0;
  for (const seed of ['rook', 'elm', 'ash', 'fir']) {
    const { region: T, site } = make(seed, 4, 60);
    for (const a of site) for (const b of site) if (a !== b) {
      const r = waterway(T, a, b);
      if (harbour(T, a) < 0 || harbour(T, b) < 0) { assert.equal(r, null); dry++; }
      if (!r) continue;
      ways++;
      assert.equal(r.path[0], harbour(T, a));
      assert.equal(r.path[r.path.length - 1], harbour(T, b));
      for (const [k, i] of r.path.entries()) {
        assert.ok(T.tiles[i] <= LAND.SHALLOW || T.tiles[i] === LAND.RIVER, `a boat on tile ${i}, which is ${T.tiles[i]}`);
        if (k) assert.ok(Math.max(Math.abs((i % T.w) - (r.path[k - 1] % T.w)), Math.abs(((i / T.w) | 0) - ((r.path[k - 1] / T.w) | 0))) === 1, 'it jumped');
      }
      assert.ok(Math.abs(r.days - waterway(T, b, a)!.days) < 0.1);
    }
  }
  assert.ok(ways > 4 && dry > 4, `${ways} ways, ${dry} without water`);
});

test('nobody has a boat until one has been ordered, paid for and built, and the coins for it only change hands', () => {
  const R = make('rook', 2, 100), T = R.towns[0];
  days(R, 4);
  assert.equal(boats(R), 0);
  while (R.tick % 144) R.step();
  const stuff = () => T.treasury + T.craftFund + sum(T.world.buildings, (b) => b.cash), rich = places(T)[0];
  rich.cash += 2000;
  assert.ok(askCart(T, 'boat') && rich.asked === 2);
  assert.ok(!askCart(T, 'boat'), 'and another one the same day');
  const orders = () => T.world.buildings.flatMap((b) => (b.making ?? []).filter((o) => o.is === 'boat'));
  let n = 0, took = 0, paid = 0;
  for (; n < 60 && !boats(R); n++) {
    while (R.tick % 144) R.step();
    const was = stuff(), had = rich.cash, all = boats(R), ready = orders().filter((o) => o.left <= 0).length;
    dailyTools(T);
    close(stuff(), was, 'coins');
    assert.equal(boats(R) - all, ready, 'a boat that nobody finished');
    if (ready) paid = had - rich.cash;
    took = Math.max(took, sum(orders(), (o) => o.left));
    R.step();
  }
  assert.ok(boats(R) > 0.98 && rich.boats! > 0.98, 'no boat after sixty days');
  assert.ok(took > 10 && n > 3, `a boat in ${n} days, ${took} days of work`);
  assert.ok(paid > boatPrice(T) * 0.9, `it cost ${paid}`);
});

test('a merchant takes the boat when it is the cheaper way, with a paid hand, and both come home with it', () => {
  const w = port(), { R, T, owner } = w, was = coins(R), till = owner.cash, had = new Map(T.living.map((p) => [p.id, p.money]));
  const p = away(w), [m, hand] = crew(R, p);
  assert.ok(p.sea && p.boat && !p.cart, 'it went by road');
  close(coins(R), was, 'coins');
  assert.equal(p.people.length, 2);
  assert.ok(m.away === p.id && hand.away === p.id && hand.money > had.get(hand.id)! && m.money < had.get(m.id)!);
  assert.ok(owner.cash > till && owner.boats === 0 && p.boat.b === owner.id);
  assert.ok(p.food > 0 && p.food <= 1260);
  const home = land(R, p)!;
  assert.ok(home.sea && home.boat && home.sea.path[0] === harbour(R.region, R.site[0]));
  assert.ok(R.towns[0].depots.some((d) => d.id === m.id && d.kind === 'food'));
  land(R, home);
  assert.ok(owner.boats! > 0.9 && !m.away && !hand.away);
});

test('without a boat they go by road, and one is ordered once the trade they miss would have paid for it', () => {
  const w = port(0), { R, T } = w;
  for (const b of places(T)) b.cash += 600;
  places(T)[0].carts = 3; // carts enough, also while some are out for wood: it is a boat they lack, and a cart asked for would stand in the way here, where nobody deals with it
  const p = away(w);
  assert.ok(!p.sea && !p.boat);
  assert.ok(R.quays[3].worth > 0, 'nobody noticed');
  assert.equal(R.quays[1].worth, 0);
  let n = 0;
  for (; n < 200 && !places(T).some((b) => b.asked === 2); n++) {
    R.parties = [];
    for (const f of T.world.byType.farm) f.stockFood = 700;
    w.gap();
    inside(R).trade(3);
    if (n === 0) assert.ok(!places(T).some((b) => b.asked === 2), 'after a single voyage missed');
    dailyBoats(R);
    for (const s of R.towns) s.tick += 144;
  }
  assert.ok(n < 200, 'and nobody ever ordered one');
});

test('in winter nobody sails, and nobody ever sails to a town without water', () => {
  const w = port(), { R } = w;
  R.towns.forEach((T) => { T.tick += (36 - (T.day % 48)) * 144; }); // the first day of winter
  w.gap();
  assert.equal(R.towns[3].season, 3);
  for (let i = 0; i < 20; i++) { inside(R).trade(3); w.gap(); }
  assert.ok(R.parties.length && R.parties.every((p) => !p.sea));
  assert.equal(passage(R, 3, R.site[0]), null);
  assert.equal(waterway(R.region, R.site[3], R.site[1]), null);
});

test('nobody on the road can rob a boat', () => {
  const w = port(), p = away(w);
  let asked = 0;
  inside(w.R).ambush = () => { asked++; return null; };
  land(w.R, p);
  assert.equal(asked, 0);
});

test('a wreck takes the boat, the cargo and those aboard, and their savings go to their families', () => {
  const w = port(), { R } = w, p = away(w), aboard = crew(R, p), was = coins(R), dead = R.towns[3].totals.deaths;
  wreck(R, p);
  assert.ok(!R.parties.includes(p) && boats(R) === 0);
  assert.ok(aboard.every((q) => !q.alive && q.gone === 'dead' && q.cause.includes('wreck')));
  assert.equal(R.towns[3].totals.deaths, dead + 2);
  close(coins(R), was, 'coins');
  assert.equal(R.chronicle[R.chronicle.length - 1].c, 'wreck');
  days(R, 2);
});

test('a storm is one for all who are out at sea, and does not reach those in port or on a river', () => {
  const w = port(2), { R, owner } = w, a = away(w);
  const at = (p: Party) => R.region.tiles[p.sea!.path[Math.floor(((R.tick - p.start) / (p.end - p.start)) * (p.sea!.path.length - 1))]];
  R.rng.chance = () => true;
  const river = a.sea!.path.findIndex((i) => R.region.tiles[i] === LAND.RIVER);
  assert.ok(river >= 0 && at(a) === LAND.RIVER, 'this one starts on a river');
  dailyBoats(R);
  assert.ok(R.parties.includes(a), 'lost on the river');
  a.start -= Math.round((a.end - a.start) * 0.5); a.end = a.start + 2 * (R.tick - a.start);
  assert.ok(at(a) <= LAND.SHALLOW);
  BOATS.storms = false;
  dailyBoats(R);
  assert.ok(R.parties.includes(a));
  BOATS.storms = true;
  dailyBoats(R);
  assert.ok(!R.parties.includes(a) && owner.boats! > 0.9);
});

test('a boat brings the cargo in when its merchant has died, and stays where it is when nobody can sail it back', () => {
  const w = port(), { R } = w, p = away(w), [m] = crew(R, p), was = boats(R);
  R.towns[3].die(m, 'a test');
  const home = land(R, p);
  assert.ok(R.towns[0].depots.some((d) => d.kind === 'food' && d.stock > 10));
  assert.ok(home && !home.sea && !home.boat, 'one alone sailed it');
  close(boats(R), was, 'boats');
  assert.ok(sum(R.towns[0].world.buildings, (b) => b.boats ?? 0) > 0.9);
});

test('in a hostile port the boat is taken with its cargo, and the crew walk home', () => {
  const w = port(), { R } = w, p = away(w), was = boats(R);
  R.declare(3, 0, 'a test');
  const home = land(R, p);
  assert.ok(home && !home.sea && !home.boat && home.people.length === 2);
  close(boats(R), was, 'boats');
  assert.ok(sum(R.towns[0].world.buildings, (b) => b.boats ?? 0) > 0.9);
});

test('a town that is sacked can lose a boat, which the victors sail home', () => {
  const { R, T } = port(), S = R.towns[0], was = boats(R);
  const fit = S.living.filter((q) => q.alive && !q.away && S.age(q) >= 18 && S.age(q) < 48).slice(0, 20);
  const war = R.declare(0, 3, 'a test', R.day, 1)!;
  R.parties = [];
  war.end = -1; war.heat = 1;
  for (const q of T.living) q.health = 0.2; // nobody to stand in their way
  for (const q of fit) { q.away = 0; q.health = 1; }
  const p: Party = { id: 9999, kind: 'army', from: 0, to: 3, start: R.tick - 10, end: R.tick, back: false, people: fit.map((q) => ({ w: 0, id: q.id })), group: [], food: 0, goods: 0, coin: 0, war: war.id };
  const home = land(R, p);
  assert.ok(home?.boat && home.sea, 'they left it where it was');
  close(boats(R), was, 'boats');
  land(R, home);
  assert.ok(sum(S.world.buildings, (b) => b.boats ?? 0) > 0.9);
});

/** Town 3 sends out settlers to a place that is nearer by water. */
function expedition() {
  const w = port(), { R, T } = w;
  T.treasury = 4000; T.soil = 0.8;
  for (const f of T.world.byType.farm) f.stockFood = 2000;
  R.refreshStats();
  const road = R.region.route.bind(R.region), far = R.region.sites.map((_s, k) => k).find((k) => !R.site.includes(k) && waterway(R.region, R.site[3], k))!;
  assert.ok(far !== undefined, 'no empty site by the water');
  R.region.route = (a, b) => ({ ...road(a, b), days: b === far || a === far ? 3 : 9 });
  const was = coins(R);
  let p: Party | undefined;
  for (let i = 0; i < 400 && !p; i++) { inside(R).settle(); p = R.parties.find((q) => q.kind === 'settlers'); if (p && p.from !== 3) assert.fail(`town ${p.from} was quicker`); }
  assert.ok(p, 'nobody set out');
  return { ...w, p, was, far };
}
test('settlers go by water when that is quicker, and the crew bring the boat home', () => {
  const { R, owner, p, was, far } = expedition();
  assert.ok(p.sea && p.boat && p.to === far && p.people.length === 2);
  close(coins(R), was, 'coins');
  assert.ok(!p.group.some((q) => p.people.some((e) => e.id === q.id)), 'somebody both sails back and stays');
  R.parties = [];
  inside(R).arrive(p);
  const home = R.parties.find((q) => q.back);
  assert.equal(R.towns.length, 5);
  assert.ok(home?.sea && home.boat && home.kind === 'caravan' && home.to === 3 && home.people.length === 2);
  land(R, home);
  assert.ok(owner.boats! > 0.9);
  days(R, 2);
});
test('settlers who drown are dead in the books of the town they left, and their coin is not lost', () => {
  const { R, T, p, was } = expedition();
  wreck(R, p);
  close(coins(R), was, 'coins');
  for (const q of p.group) assert.ok(T.people[q.id].gone === 'dead' && T.people[q.id].cause.includes('wreck'));
  days(R, 2);
});

test('the last to leave a town take its boats with them, where the water leads to the same place', () => {
  const { R } = port(), was = boats(R), near = [0, 1, 2].sort((a, b) => R.route(3, a).days - R.route(3, b).days)[0];
  assert.ok(waterway(R.region, R.site[3], R.site[near]));
  inside(R).abandon(3);
  const p = R.parties.find((q) => q.boat)!;
  assert.ok(p && p.kind === 'migrants' && p.sea);
  close(boats(R), was, 'boats');
  land(R, p);
  assert.ok(sum(R.towns[near].world.buildings, (b) => b.boats ?? 0) > 0.9);
});

test('a boat goes with the place that owns it, and is sold when that closes', () => {
  const { R, T, owner } = port(), was = boats(R), head = owner.ownerId >= 0 ? T.people[owner.ownerId] : null;
  if (head) T.die(head, 'a test');
  close(boats(R), was, 'boats');
  if (!owner.closed) T.closeDown(owner);
  const buyer: Building = places(T)[0];
  buyer.cash += 3000;
  assert.ok(askCart(T, 'boat'));
  const all = coins(R);
  dailyTools(T);
  assert.ok(buyer.boats! > 0.9 && !owner.boats, 'it lay there and a new one was ordered');
  close(coins(R), all, 'coins');
});

test('boats rot, in port and at sea, and one is of no use in the end', () => {
  const { R, T, owner } = port(1);
  BOATS.storms = false;
  for (let d = 0; d < 480; d++) dailyBoats(R);
  assert.ok(owner.boats! < 1e-9, `${owner.boats}`);
  owner.boats = 0.04;
  assert.equal(passage(R, 3, R.site[0]), null);
  assert.ok(T);
});

test('a world saved with a boat at sea goes on exactly as it would have, and one from before boats opens', () => {
  const w = port(), p = away(w);
  assert.ok(p.sea);
  const A = w.R, B = loadRealm(saveRealm(A));
  days(A, 12); days(B, 12);
  const show = (R: Realm) => JSON.stringify([R.quays, R.parties.map((q) => [q.start, q.end, q.boat, q.sea?.days]), R.towns.map((T) => [T.living.map((q: Person) => [q.id, q.money, q.hunger]), T.world.buildings.map((b) => b.boats ?? 0)])]);
  assert.equal(show(A), show(B));
  const old = JSON.parse(saveRealm(A));
  delete old.quays;
  const C = loadRealm(JSON.stringify(old));
  assert.equal(C.quays.length, 4);
  days(C, 3);
});

test('with the switch off nobody has a boat and no voyage is weighed', () => {
  BOATS.boats = false;
  const w = port(), p = away(w);
  assert.ok(!p.sea && !p.boat);
  dailyBoats(w.R);
  assert.equal(w.owner.boats, 1); // it does not even rot
  assert.ok(w.R.quays.every((q) => q.worth === 0));
});

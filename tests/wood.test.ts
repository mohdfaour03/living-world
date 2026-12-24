// Where wood comes from: felled by somebody, carried by somebody, and burnt. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Building, Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { TILE, TILE_COST } from '../src/sim/world.ts';
import { HOME, shelter } from '../src/sim/home.ts';
import { WORKS, type Work } from '../src/sim/works.ts';
import { TOOLS } from '../src/sim/tools.ts';
import { CARE } from '../src/sim/care.ts';
import { WOODS, WOOD_PAR, burns, chop, dailyWoods, errand, fell, hew, setOut, survey } from '../src/sim/woods.ts';

const DAY = 144, YEAR = 48, RULES: Record<string, unknown>[] = [WOODS, HOME, WORKS, TOOLS, CARE], first = RULES.map((r) => ({ ...r }));
afterEach(() => RULES.forEach((r, i) => Object.assign(r, first[i])));
const make = (seed: string, towns = 1, population = 90) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const off = (r: Record<string, unknown>) => { for (const k in r) if (typeof r[k] === 'boolean') r[k] = false; };
const count = (T: Simulation, t: number) => T.world.tiles.filter((x) => x === t).length;
const coins = (T: Simulation) => T.people.reduce((a, p) => a + p.money, 0) + T.world.buildings.reduce((a, b) => a + b.cash, 0);
const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} and not ${b}`);

/** Somebody at home on a summer morning on their day off, with an empty stack; nobody else is out. */
function idler(T: Simulation, money = 0): [Person, Building] {
  while (T.season !== 1) T.tick += DAY;
  const p = T.living.find((q) => q.homeId >= 0 && T.age(q) > 20 && T.age(q) < 50)!, h = T.home(p)!;
  if (p.jobId >= 0) T.leaveJob(p, 'quit');
  for (const id of h.residents) T.people[id].money = money;
  p.sick = null;
  p.x = h.doorX; p.y = h.doorY;
  h.logs = 0; h.keep = 12;
  return [p, h];
}
/** The outing from the door to the door, and the ticks it took. */
function go(T: Simulation, p: Person, hour = 8): number {
  setOut(T, p, errand(T, p, T.age(p), hour)!);
  let n = 1;
  while (!chop(T, p)) { T.tick++; assert.ok(++n < 400, 'they never come home'); }
  return n;
}

test('with every rule off, this one too, the world is the one from before anything had to be made', () => {
  RULES.forEach(off);
  const R = make('rook', 2, 60), h = createHash('sha1');
  for (let d = 0; d < YEAR; d++) { days(R, 1); if (d % 12 === 11) for (const T of R.towns) for (const p of T.living) h.update(`${p.key},${p.hunger},${p.money},${p.mood},${p.health},${p.homeId},${p.jobId};`); }
  assert.equal(h.digest('hex').slice(0, 16), 'c9f2b14f0a5db3c1'); // the record in works.test.ts
});

test('switched off, no tree is felled and nobody has a stack or feels the lack of one', () => {
  off(WOODS);
  const R = make('rook', 1, 60);
  days(R, 20);
  const T = R.towns[0];
  assert.equal(count(T, TILE.STUMPS) + count(T, TILE.SAPLINGS) + T.world.felled.size, 0);
  assert.ok(T.world.buildings.every((b) => b.logs === undefined && !b.cold));
  assert.ok(T.living.every((p) => p.act.kind !== 'wood' && !p.journal.some((e) => e.c === 'wood')));
});

test('an old town has young growth round it and settlers find a wood nobody has touched', () => {
  const R = make('fen', 1, 120), T = R.towns[0], W = T.world, f = W.flood(W.cx, W.cy);
  const cut = count(T, TILE.STUMPS) + count(T, TILE.SAPLINGS);
  assert.ok(cut > 25 && cut < 90, `${cut} hectares`);
  for (const i of W.felled.keys()) assert.ok(f[i] <= f[W.piece], 'the nearest went first');
  const N = R.addTown(R.region.sites.findIndex((_, k) => !R.site.includes(k)), 60, true);
  assert.equal(N.world.felled.size, 0);
  assert.ok(N.world.piece >= 0);
});

test('a load comes off the trees and onto the stack, and the way there and back takes as long as it is', () => {
  const T = make('gorse').towns[0], W = T.world, [p, h] = idler(T);
  TOOLS.tools = false; // everybody has an axe
  const stood = W.standing, n = go(T, p);
  near(h.logs!, (6 * 0.028) / (3 / 48));
  near(stood - W.standing, (6 * 0.028) / 0.65);
  assert.equal(p.inside, h.id);
  const way = W.flood(W.piece % W.w, (W.piece / W.w) | 0)[h.doorY * W.w + h.doorX] / 12;
  assert.ok(Math.abs(n - (2 * way + 2)) <= 3, `${n} ticks for ${way.toFixed(1)} each way`);
});

test('bare hands take longer, and a grandchild carries half', () => {
  const T = make('gorse').towns[0], [p, h] = idler(T, 40);
  const with_ = go(T, p);
  for (const b of T.world.buildings) b.tools = 0;
  h.logs = 0;
  assert.ok(go(T, p) >= with_);
  p.birthDay = T.day - 12 * YEAR;
  h.logs = 0;
  go(T, p, 15);
  near(h.logs!, (3 * 0.028) / (3 / 48));
});

test('who has no work cuts for those who pay: not a coin comes from nowhere', () => {
  const R = make('hazel', 1, 120), T = R.towns[0];
  days(R, 1); // farms have their carts by then
  const [p, own] = idler(T);
  own.logs = own.keep;
  for (const b of T.world.buildings) b.logs = b.keep = 10;
  const h = T.world.buildings.find((b) => b.type === 'house' && b.residents.some((id) => T.age(T.people[id]) > 20) && b !== own)!;
  h.logs = 0;
  const rich = h.residents.map((id) => T.people[id]).sort((a, b) => T.age(b) - T.age(a))[0];
  for (const id of h.residents) T.people[id].money = 0;
  rich.money = 1000;
  for (const on of [true, false]) { // with a cart, which costs its owner's horses, and on the back
    h.logs = 0;
    p.money = on ? 50 : 0;
    const e = errand(T, p, T.age(p), 8)!, had = coins(T), he = p.money;
    assert.equal(e.h, h);
    assert.equal(!!e.cart, on);
    const till = e.cart?.cash, left = e.cart?.carts;
    go(T, p);
    near(coins(T), had);
    near(p.money - he, e.due - e.fee);
    assert.ok(e.due > e.fee && h.logs! > 0);
    if (e.cart) assert.ok(e.cart.cash > till! && e.cart.carts! < left!, 'the owner is paid and the cart wears');
  }
  WOODS.sell = false;
  h.logs = 0;
  assert.equal(errand(T, p, T.age(p), 8), null);
});

test('nobody sets out in the dark, ill, or for a stack that is high enough', () => {
  const T = make('gorse').towns[0], [p, h] = idler(T), can = (hour: number) => errand(T, p, T.age(p), hour) !== null;
  assert.ok(can(8));
  assert.ok(!can(3) && !can(22) && !can(20.8));
  h.logs = 12;
  assert.ok(!can(8));
  h.logs = 0;
  p.sick = { name: 'fever', sev: 0.5, days: 5, shed: 1 };
  assert.ok(!can(8));
});

test('a piece that is cut bare lies in stumps, then thickets, and is a wood again after twelve years', () => {
  const T = make('ivy').towns[0], W = T.world, i = W.piece, v = W.version, to = (y: number) => { T.tick += y * YEAR * DAY; dailyWoods(T); };
  while (T.day % 12) T.tick += DAY;
  fell(T, 250);
  assert.equal(W.tiles[i], TILE.STUMPS);
  assert.ok(W.version > v && W.piece !== i && W.standing > 0 && W.standing <= 200, 'what was missing came off the next piece');
  to(4);
  assert.equal(W.tiles[i], TILE.SAPLINGS);
  to(7);
  assert.equal(W.tiles[i], TILE.SAPLINGS);
  to(2);
  assert.equal(W.tiles[i], TILE.FOREST);
  to(60);
  assert.ok(!W.felled.has(i), 'and an old wood in the end');
  assert.ok(TILE_COST[TILE.STUMPS] === TILE_COST[TILE.FOREST] && TILE_COST[TILE.SAPLINGS] === TILE_COST[TILE.FOREST], 'or remembered ways would be wrong');
});

test('more is burnt in winter, in a draughty house and by a bigger family, but not twice as much by twice as many', () => {
  const T = make('ivy').towns[0], h = T.world.byType.house.find((x) => x.residents.length)!;
  h.made = 1; h.wear = 0;
  assert.ok(burns(h, 3) > 2 * burns(h, 1));
  const sound = burns(h, 3);
  h.wear = 1;
  assert.ok(burns(h, 3) > 1.4 * sound && burns(h, 1) < 1.3 * burns({ ...h, wear: 0 }, 1));
  near(burns({ ...h, residents: [1, 2, 3, 4] }, 3) / burns({ ...h, residents: [1] }, 3), 2);
  h.wear = 0.21; h.residents = [1, 2, 3, 4, 5];
  near([0, 1, 2, 3].reduce((a, s) => a + burns(h, s), 0) / 4, 1, 0.01); // an ordinary home, and a year of it is the measure
});

test('a home with nothing to burn is as cold as one no longer fit to live in, and is warm again the day after', () => {
  const T = make('juniper').towns[0], p = T.living.find((q) => q.homeId >= 0)!, h = T.home(p)!;
  h.made = 1; h.wear = 0; h.logs = 0;
  const warm = shelter(T, p);
  dailyWoods(T);
  assert.equal(h.cold, true);
  const cold = shelter(T, p);
  h.logs = 30;
  dailyWoods(T);
  assert.ok(!h.cold);
  assert.equal(shelter(T, p), warm);
  h.wear = 1;
  assert.equal(shelter(T, p), cold);
});

test('timber costs trees, and time by how far they stand from where an ordinary town has them', () => {
  const T = make('ivy').towns[0], W = T.world;
  const job = (): Work => ({ is: 'new', to: 1, all: 20, left: 20, goods: 12, come: 0, by: -1, crew: [], done: 0, go: false, wait: 0 });
  const at = (far: number) => { const w = job(); W.standing = 200; W.far = far; hew(T, w); hew(T, w); near(200 - W.standing, 39.6); assert.equal(w.left, w.all); return w.left; };
  near(at(WOOD_PAR), 20);
  near(at(WOOD_PAR + 1) - 20, 20 - at(WOOD_PAR - 1));
  assert.ok(at(WOOD_PAR + 1) > 22 && at(WOOD_PAR + 1) < 23.5);
  WOODS.timber = false;
  const w = job();
  W.standing = 200;
  hew(T, w);
  assert.ok(w.left === 20 && W.standing === 200);
});

test('the island sees the bare land, only where it had a wood', () => {
  const R = make('fen', 2, 120), T = R.towns[0], W = T.world, L = R.region;
  for (let i = 0; i < W.tiles.length; i++) if (W.tiles[i] === TILE.FOREST || W.tiles[i] === TILE.SAPLINGS) W.tiles[i] = TILE.STUMPS;
  survey(T);
  const s = L.sites[R.site[0]];
  let n = 0;
  L.cleared!.forEach((c, j) => { if (c) { n++; assert.ok(L.tiles[j] === 3 && c === 1 && Math.abs((j % L.w) - s.x) <= 6 && Math.abs(((j / L.w) | 0) - s.y) <= 5); } });
  assert.ok(n > 0);
});

test('a town goes on with its woods after it is saved, people out among the trees included', () => {
  const a = make('saved', 2, 80);
  days(a, 20);
  for (let i = 0; i < 2000 && !a.towns.some((T) => T.living.some((p) => p.act.kind === 'wood' && p.act.load)); i++) a.step();
  assert.ok(a.towns.some((T) => T.living.some((p) => p.act.kind === 'wood')), 'somebody is out');
  const b = loadRealm(saveRealm(a));
  days(a, 30);
  days(b, 30);
  assert.equal(saveRealm(b), saveRealm(a));
});

test('a world saved before anybody burnt wood opens, and has the woods of a town that always did', () => {
  off(WOODS);
  const a = make('saved', 1, 80);
  days(a, 3);
  const old = JSON.parse(saveRealm(a));
  for (const t of old.towns) for (const k of ['piece', 'standing', 'far', 'felled']) delete t.world[k];
  WOODS.fire = WOODS.sell = WOODS.timber = true;
  const T = loadRealm(JSON.stringify(old)).towns[0];
  assert.ok(T.world.felled.size > 10 && T.world.piece >= 0);
  assert.ok(T.world.byType.house.some((h) => h.logs! > 0));
});

test('when a house is laid out on the piece they are cutting, they go on to the next, and the house keeps its ground', () => {
  const T = make('rook', 1, 100).towns[0], W = T.world;
  days(T.realm!, 1);
  while (!T.living.some((p) => p.act.kind === 'wood' && !p.act.arrived && p.act.load === undefined)) T.realm!.step();
  const p = T.living.find((q) => q.act.kind === 'wood' && !q.act.arrived && q.act.load === undefined)!, built = W.piece, flood = W.flood.bind(W);
  let maps = 0;
  W.flood = (x, y) => { maps++; return flood(x, y); };
  W.tiles[built] = TILE.BUILDING;
  fell(T, W.standing + 1); // more than stood on it
  assert.equal(W.tiles[built], TILE.BUILDING, 'a house is not a clearing');
  assert.notEqual(W.piece, built);
  W.tiles[W.piece] = TILE.BUILDING; // and once more, while they are on the way
  for (let i = 0; i < 144 && p.act.kind === 'wood'; i++) T.realm!.step();
  assert.notEqual(p.act.kind, 'wood', 'they never got home');
  assert.ok(maps < 30, `${maps} maps drawn in a day`);
});

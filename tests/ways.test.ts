// Ways are trodden and grow over, rivers are bridged and bridges fall in, and what must hold in every world where that is so. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Realm, type Party } from '../src/sim/realm.ts';
import { LAND } from '../src/sim/region.ts';
import { WAYS, recall, tread } from '../src/sim/ways.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';

const on = { ...WAYS };
afterEach(() => { Object.assign(WAYS, on); });
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * 144; i++) R.step(); };
const until = (R: Realm, tod: number) => { do R.step(); while (R.tick % 144 !== tod); }; // tick of the day: 60 is ten in the morning
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };
const coins = (R: Realm) => sum(R.towns, (s) => s.treasury + s.craftFund + sum(s.world.buildings, (b) => b.cash) + sum(s.living, (p) => p.money)) + sum(R.region.gangs, (g) => g.fund ?? 0);
const pairs = (R: Realm) => R.live().flatMap((a) => R.live().filter((b) => b > a).map((b) => [a, b] as const));
const mean = (R: Realm) => sum(pairs(R), ([a, b]) => R.route(a, b).days) / pairs(R).length;
/** The same island with the clock running and nobody doing anything of their own accord: only what ways.ts does is left. */
function still(R: Realm): Realm {
  for (const s of R.towns) s.step = () => { s.tick++; };
  (R as unknown as { daily(): void }).daily = () => {};
  return R;
}
/** A party on the road, as send() in realm.ts would have it. */
const party = (from: number, to: number, kind: Party['kind'], heads: number, cart = false) =>
  ({ id: 0, kind, from, to, start: 0, end: 0, back: false, people: Array.from({ length: heads }, () => ({ w: from, id: 0 })), group: [], food: 0, goods: 0, coin: 0, war: -1, ...(cart && { cart: { b: 0, life: 1 } }) }) as Party;
/** So many cargoes a year each way on every road, for so many years. */
function traffic(R: Realm, years: number, each: number) {
  for (let y = 0; y < years; y++) for (let k = 0; k < 4; k++) {
    for (const [a, b] of pairs(R)) for (let n = 0; n < each / 4; n++) { tread(R, party(a, b, 'caravan', 1, true)); tread(R, { ...party(b, a, 'caravan', 1, true), back: true }); }
    days(R, 12);
  }
}

test('a hundred people wear a line through a wood, and leave a meadow nearly as it was', () => {
  const R = make('ground', 2, 60), G = R.region;
  G.worn!.fill(0);
  tread(R, party(0, 1, 'army', 100));
  const on = (t: number) => R.route(0, 1).path.filter((i) => G.tiles[i] === t).map((i) => G.worn![i]);
  for (const w of on(LAND.FOREST)) assert.ok(Math.abs(w - 0.5) < 1e-6, `wood ${w}`);
  for (const w of on(LAND.PLAIN)) assert.ok(w > 0.02 && w < 0.05, `meadow ${w}`);
});

test('what nobody uses grows over: a light path in a few years, a hard one in about twenty', () => {
  WAYS.roads = WAYS.bridges = false;
  const R = still(make('fade', 2, 60)), G = R.region;
  const [light, hard] = R.route(0, 1).path.slice(2);
  G.worn![light] = 0.2; G.worn![hard] = 1;
  days(R, 3 * 48);
  assert.ok(G.worn![light] < 0.1 && G.worn![hard] > 0.7, `after three years ${G.worn![light]} and ${G.worn![hard]}`);
  days(R, 9 * 48);
  assert.ok(G.worn![hard] > 0.2, `after twelve ${G.worn![hard]}`);
  days(R, 11 * 48);
  assert.ok(G.worn![hard] < 0.12, `after twenty-three ${G.worn![hard]}`);
  assert.ok(G.road.every((r) => r === 0), 'nothing is left on the map');
});

test('a road that is used stays, and the towns are joined by one from the first day', () => {
  WAYS.roads = false;
  const R = still(make('used', 3, 60)), G = R.region;
  const joined = () => pairs(R).every(([a, b]) => R.route(a, b).path.slice(1, -1).every((i) => G.road[i] >= 1 || G.tiles[i] === LAND.RIVER));
  assert.ok(joined());
  traffic(R, 12, 16);
  assert.ok(joined());
});

test('a world begins with about the journeys it had before', () => {
  for (const seed of ['moss', 'rook', 'elm']) {
    const R = make(seed, 4, 60);
    WAYS.worn = false;
    const old = make(seed, 4, 60);
    WAYS.worn = true;
    assert.ok(Math.abs(mean(R) / mean(old) - 1) < 0.2, `${seed}: ${mean(R).toFixed(2)} days against ${mean(old).toFixed(2)}`);
  }
});

test('winter is slow going, more so without bridges, and the made road does not care', () => {
  const R = still(make('mud', 3, 60)), G = R.region;
  days(R, 13);
  const dry = mean(R);
  days(R, 24);
  const mud = mean(R);
  assert.ok(mud > dry * 1.1 && mud < dry * 1.6, `${dry} then ${mud}`);
  const live = R.live().map((k) => R.site[k]);
  const before = R.route(0, 1).days;
  G.paved = R.route(0, 1).path.filter((i) => G.tiles[i] !== LAND.RIVER).map((i) => ({ i, at: 32, of: 32, wear: 0, since: 0, by: 0 }));
  G.connect(live);
  assert.ok(R.route(0, 1).days < before / 1.7, `${before} days in the mud, ${R.route(0, 1).days} on a made road`);
  G.paved = [];
  G.bridges = [];
  G.connect(live);
  assert.ok(mean(R) > mud, 'with every bridge gone');
});

test('the towns that use a crossing put a bridge there, and every coin and nail is accounted for', () => {
  WAYS.roads = false;
  const R = still(make('bridge', 3, 80)), G = R.region;
  days(R, 1);
  const used = G.fords.length;
  assert.ok(used > 0);
  G.bridges = [];
  for (const s of R.towns) { s.treasury = 4000; for (const w of s.world.byType.workshop) w.stockGoods = 1; for (const m of s.world.byType.market) m.stockGoods = 40; }
  const goods = () => sum(R.towns, (s) => sum([...s.world.byType.workshop, ...s.world.byType.market], (b) => b.stockGoods));
  const c = coins(R), nails = goods(), food = sum(R.towns, (s) => sum(s.world.byType.farm, (f) => f.stockFood));
  let most = 0;
  const jobs = new Set<number>();
  for (let q = 0; q < 8; q++) {
    for (const [a, b] of pairs(R)) for (let n = 0; n < 5; n++) tread(R, party(a, b, 'caravan', 1, true));
    for (let d = 0; d < 12; d++) {
      days(R, 1);
      most = Math.max(most, sum(G.gangs, (g) => g.ids.length));
      for (const g of G.gangs) jobs.add(g.id);
      assert.ok(Math.abs(coins(R) - c) < 1e-6, `coins on day ${R.day}`);
      for (const s of R.towns) for (const p of s.living) assert.equal(p.away > 0, G.gangs.some((g) => g.id === p.away && R.towns[g.w] === s && g.ids.includes(p.id)));
    }
  }
  const built = G.bridges.filter((b) => b.since !== undefined).length;
  assert.ok(built > 0 && most >= 4, `${built} bridges of ${used} crossings, ${most} people out at once`);
  assert.ok(Math.abs(nails - goods() - 6 * jobs.size) < 1e-6, `six goods for each of ${jobs.size}`);
  assert.ok(sum(R.towns, (s) => sum(s.world.byType.farm, (f) => f.stockFood)) < food, 'and they ate');
  assert.ok(R.chronicle.some((e) => e.c === 'bridge'));
});

test('a bridge nobody crosses is let go, and one that is used is mended', () => {
  WAYS.roads = false;
  const run = (each: number) => {
    const R = still(make('keep', 2, 80)), G = R.region;
    days(R, 1);
    G.bridges = G.fords.map((f) => ({ i: f.i, at: 10, of: 10, wear: 0, since: 0, by: 0 }));
    G.fords.length = Math.min(G.fords.length, 99);
    for (const s of R.towns) { s.treasury = 9000; for (const w of s.world.byType.workshop) w.stockGoods = 90; for (const f of s.world.byType.farm) f.stockFood = 9000; }
    traffic(R, 17, each);
    return G.bridges!.length;
  };
  assert.equal(run(0), 0);
  assert.ok(run(20) > 0);
});

test('one from each house goes out to the road for a day in spring, and is home by night', () => {
  const R = still(make('duty', 2, 100)), went = new Map<number, number>();
  days(R, 5);
  assert.ok(R.region.paved!.length > 0);
  for (let i = 0; i < 9 * 144; i++) {
    R.step();
    if (R.tick % 144 !== 60) { if (R.tick % 144 > 110) assert.equal(R.region.gangs.length, 0); continue; }
    for (const g of R.region.gangs) for (const id of g.ids) {
      const p = R.towns[g.w].people[id];
      assert.ok(R.towns[g.w].age(p) >= 16 && R.day >= 6 && R.day < 12);
      const h = g.w * 1000 + p.homeId;
      assert.equal(went.get(h), undefined, 'twice from one house');
      went.set(h, id);
    }
  }
  const houses = sum(R.towns, (s) => s.world.byType.house.filter((h) => h.residents.length).length);
  assert.ok(went.size > houses * 0.5 && went.size <= houses, `${went.size} of ${houses} houses`);
  assert.ok(R.towns.every((s) => s.living.every((p) => !p.away)));
});

test('a town keeps up as much made road as it has hands for, and none without', () => {
  const R = still(make('made', 2, 120)), G = R.region;
  traffic(R, 6, 24);
  const kept = G.paved!.filter((p) => p.since !== undefined).length;
  assert.ok(kept >= 4 && kept < 40, `${kept} tiles`);
  assert.ok(G.paved!.every((p) => p.since === undefined || G.road[p.i] === 3 || p.since > R.day - 12));
  for (const s of R.towns) for (const p of s.living) p.sick = { name: 'test', sev: 0, days: 1e6, shed: 0 };
  traffic(R, 4, 24);
  assert.equal(G.paved!.filter((p) => p.since !== undefined).length, 0);
  assert.ok(R.route(0, 1).path.slice(1, -1).every((i) => G.road[i] === 2 || G.tiles[i] === LAND.RIVER), 'a track again');
});

test('a saved world carries on exactly, with people out on the road and at a river', () => {
  const R = make('save', 3, 70);
  const same = (n: number) => {
    const S = loadRealm(saveRealm(R));
    days(R, n); days(S, n);
    assert.equal(saveRealm(S), saveRealm(R));
  };
  days(R, 7);
  until(R, 60);
  assert.ok(R.region.gangs.some((g) => g.ids.length && g.fund === undefined), 'nobody is on the road');
  same(3);
  R.region.bridges = [];
  while (R.day < 12) R.step();
  until(R, 47); // the water is low from today, and at eight they decide: just before that the towns have the coins and the timber for it.
  // On the workshops' shelves too: at eight the river traders take what a market has over, and leave a workshop two goods a hand
  for (const s of R.towns) { s.treasury += 4000; for (const b of [...s.world.byType.market, ...s.world.byType.workshop]) b.stockGoods += 20; }
  until(R, 60);
  assert.ok(R.region.gangs.some((g) => g.fund! > 0 && g.ids.length === 4), 'nobody is at a river');
  same(12);
  assert.ok(R.region.bridges.some((b) => b.since !== undefined));
});

test('a world saved before there were ways opens, and gets the ones it would have had', () => {
  WAYS.worn = false;
  const old = make('older', 2, 60);
  days(old, 3);
  assert.equal(old.region.worn, undefined);
  assert.ok(!saveRealm(old).includes('"ways"'));
  const text = saveRealm(old);
  WAYS.worn = true;
  const R = loadRealm(text);
  assert.ok(R.region.worn!.some((w) => w > 0.5));
  days(R, 2);
  assert.ok(R.region.paved!.length > 0);
});

test('a new town begins with the tracks its settlers made and no more, and whoever is out when a town is given up goes with the others', () => {
  const R = make('new', 2, 90), G = R.region;
  days(R, 7);
  until(R, 60);
  assert.ok(G.gangs.some((g) => g.w === 0));
  recall(R, 0);
  assert.ok(!G.gangs.some((g) => g.w === 0) && R.towns[0].living.every((p) => !p.away || R.parties.some((q) => q.id === p.away)));
  const site = G.sites.findIndex((_s, k) => !R.site.includes(k)), before = G.worn!.slice();
  const group = R.towns[0].living.filter((p) => p.alive && !p.away && !p.owner && p.partnerId < 0 && R.towns[0].age(p) > 18 && p.id !== R.towns[0].mayor).slice(0, 8);
  const own = R as unknown as { uproot(s: unknown, g: unknown[], w: string): Party['group']; send(p: unknown, d: number): Party; plant(p: Party): void };
  const p = own.send({ kind: 'settlers', from: 0, to: site, people: [], group: own.uproot(R.towns[0], group, 'the frontier'), food: 200, goods: 9, coin: 100 }, 1);
  const way = new Set(G.route(R.site[0], site).path);
  assert.ok(G.worn!.every((w, i) => way.has(i) ? w >= before[i] : w === before[i]));
  R.parties = R.parties.filter((q) => q !== p);
  own.plant(p);
  assert.equal(R.site[2], site);
  assert.ok(Number.isFinite(R.route(0, 2).days) && Number.isFinite(R.route(2, 1).days));
  assert.ok(R.route(1, 2).path.some((i) => G.road[i] === 0 && G.tiles[i] !== LAND.RIVER) || R.route(0, 2).path.some((i) => G.road[i] < 2 && G.tiles[i] !== LAND.RIVER), 'no made road leads to it');
});

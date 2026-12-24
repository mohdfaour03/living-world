// Whose hands put up a house, on what day, and what else the money is for. Run with: node --test tests/hands.test.ts
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Building, Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { WORKS, commission, dailyWorks, price, standing } from '../src/sim/works.ts';
import { free, muster, spare } from '../src/sim/hands.ts';

const DAY = 144, YEAR = 48, JOINTS = 1 << 10, KILN = 1 << 11;
const rule = { ...WORKS };
afterEach(() => { Object.assign(WORKS, rule); });
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };

test('with these five switches off the world is the one from before them', async () => {
  Object.assign(WORKS, { seen: false, stay: false, help: false, spare: false, stalls: false });
  // rules made in the same round by others, if this copy has them
  for (const file of ['woods', 'ways', 'boats']) try { for (const o of Object.values(await import(`../src/sim/${file}.ts`)) as Record<string, unknown>[]) if (o && typeof o === 'object') for (const k in o) if (typeof o[k] === 'boolean') o[k] = false; } catch { /* not here */ }
  const R = make('rook', 2, 60), h = createHash('sha1');
  for (let d = 0; d < YEAR; d++) { days(R, 1); if (d % 12 === 11) for (const T of R.towns) for (const p of T.living) h.update(`${p.key},${p.hunger},${p.money},${p.mood},${p.health},${p.homeId},${p.jobId};`); }
  assert.equal(h.digest('hex').slice(0, 16), '834cc3c88a89943a'); // taken from the code at dbbb0f2, the last version without hands.ts
});

// ---------------------------------------------------------------- one family on its plot
/** A town on the day nearly everybody has off, and a couple who sleep in a tent on their own plot with a hut to put up. */
function camp(seed = 'yard', weekday = 5, season = 0) {
  const T = make(seed, 1, 120).towns[0];
  T.tick = (YEAR + season * 12 + weekday) * DAY;
  const p = T.living.find((q) => q.married && T.age(q) > 22 && T.age(q) < 45 && T.people[q.partnerId].homeId === q.homeId)!;
  const us = [p, T.people[p.partnerId]], h = T.world.byType.house.find((x) => !x.residents.length)!;
  T.world.byType.house.splice(T.world.byType.house.indexOf(h), 1);
  Object.assign(h, { landlord: p.id, made: 0, work: { is: 'new', to: 0, all: 8, left: 8, goods: 2, come: 2, by: -1, crew: [], done: 0, go: false, wait: 0, own: true, home: true } });
  for (const q of us) T.setHome(q, h);
  h.food = 20;
  for (const q of T.living) if (T.age(q) >= 14) q.health = 1;
  return { T, h, us };
}
/** Everybody else who could come, and what the family is to them and they to the family. */
function ties(T: Simulation, us: Person[], aff: number, n = 12): Person[] {
  const them = T.living.filter((q) => !us.includes(q) && T.age(q) > 18 && T.age(q) < 60 && free(T, q) && !T.isKin(q, us[0]) && !T.isKin(q, us[1])).slice(0, n);
  assert.equal(them.length, n);
  for (const a of us) a.rels.clear();
  for (const q of them) { q.beliefs = []; T.bond(us[0], q, 0.3, 0.6); T.rel(q, us[0].id).aff = aff; }
  return them;
}
const came = (aff: number, change: (T: Simulation, us: Person[], them: Person[], h: Building) => void = () => {}) => sum(['ash', 'birch', 'cedar', 'elm', 'fir', 'hazel', 'larch', 'oak'], (seed) => {
  const { T, h, us } = camp(seed), them = ties(T, us, aff);
  h.food = 40;
  h.work!.left = h.work!.all = 40; // so that nobody is turned away for want of work
  change(T, us, them, h);
  muster(T, h, us);
  return h.work!.help?.length ?? 0;
}) / 96;

test('friends come, strangers are not asked, and whoever dislikes a family stays away more often', () => {
  const friends = came(0.8), lukewarm = came(0), cold = came(-0.5);
  assert.ok(friends > 0.65 && friends < 0.95, `${friends} of the friends`);
  assert.ok(friends > lukewarm + 0.2 && lukewarm > cold + 0.1, `friends ${friends}, others ${lukewarm}, those who dislike them ${cold}`);
  assert.equal(came(0.8, (_T, us) => us.forEach((q) => q.rels.clear())), 0, 'somebody came to people nobody knows');
});

test('help is owed back: those who had some come more readily, and those who have given enough do not', () => {
  const owed = came(0.2, (T, us, them) => them.forEach((q) => { T.rel(q, us[0].id).owe = 2; })), even = came(0.2), spent = came(0.2, (T, us, them) => them.forEach((q) => { T.rel(q, us[0].id).owe = -2; }));
  assert.ok(owed > even + 0.2 && even > spent + 0.2, `owing two turns ${owed}, even ${even}, two turns ahead ${spent}`);
});

test('nobody is asked whom the family could not feed', () => {
  assert.equal(came(0.8, (_T, _us, _them, h) => { h.food = 3; }), 0);
  assert.ok(came(0.8, (_T, _us, _them, h) => { h.food = 2 * 1.7 + 0.6 * 3; }) <= 3 / 12 + 1e-9, 'more than three came to bread for three');
});

test('to stay away is noticed, and more so when help was owed', () => {
  const { T, h, us } = camp('ash'), them = ties(T, us, -1), n = T.news.length;
  h.work!.left = h.work!.all = 40;
  h.food = 40;
  const owing = them.slice(0, 6), even = them.slice(6);
  for (const q of owing) T.rel(q, us[0].id).owe = 1; // 0.4 - 0.5 + 0.2: one chance in ten that they come
  muster(T, h, us);
  const lost = (q: Person) => 0.3 - us[0].rels.get(q.id)!.aff, away = (q: Person) => !h.work!.help?.includes(q.id);
  const told = new Set(T.news.slice(n).filter((x) => x.c === 'shirker').map((x) => x.who));
  assert.ok(owing.filter(away).length > 2 && even.every(away), 'who dislikes them came, and owes nothing');
  for (const q of owing.filter(away)) assert.ok(lost(q) > 0.13 - 1e-9 && told.has(q.id), 'a debt forgotten and nobody talks about it');
  for (const q of even) assert.ok(Math.abs(lost(q) - 0.03) < 1e-9 && !told.has(q.id));
});

/** One day lived through at the site, tick by tick. */
function live(T: Simulation, h: Building, each: () => void = () => {}) {
  while (T.hour < 23) { for (const p of T.living) if (p.act.until === Infinity && p.act.dest < 0) p.act.until = T.tick; T.step(); each(); }
}
test('building takes the time of those who do it, at the site; a helper is fed from the family’s bread and both remember it', () => {
  const { T, h, us } = camp('ash'), them = ties(T, us, 1);
  dailyWorks(T);
  const w = h.work!, helpers = (w.help ?? []).map((id) => T.people[id]);
  assert.ok(w.go && w.crew.length === 2 && helpers.length > 3, `${w.crew.length} of the family and ${helpers.length} others`);
  T.tick += 1; // the morning's own rules have run
  let ticks = 0, eaten = 0;
  const log = T.log.bind(T);
  T.log = (p, c, e) => { if (c === 'lent') eaten += 0.6; else if (p.homeId === h.id && ['eat_home', 'lunch', 'snack'].includes(c)) eaten++; return log(p, c, e); };
  let left = w.left;
  live(T, h, () => {
    const busy = T.living.filter((p) => p.act.kind === 'raise' && p.act.arrived && p.inside === h.id).length;
    if (w.left < left) { ticks++; assert.ok(left - w.left < (busy + helpers.length + 1) / 48 + 1e-9, 'more got done than there were hands'); }
    left = w.left;
  });
  assert.ok(ticks > 0 && w.left < w.all - 1, `only ${(w.all - w.left).toFixed(2)} days done`);
  assert.ok(w.left > w.all - 2 - helpers.length / 6 - 1e-9, `${(w.all - w.left).toFixed(2)} days of work by two people and ${helpers.length} helpers`);
  const gave = helpers.filter((q) => (q.rels.get(us[0].id)?.owe ?? 0) < 0 || (q.rels.get(us[1].id)?.owe ?? 0) < 0);
  assert.ok(gave.length > 0, 'nobody got there');
  for (const q of gave) assert.ok(us.some((a) => (a.rels.get(q.id)?.owe ?? 0) > 0), 'one of them has forgotten');
  assert.ok(eaten >= gave.length * 0.6 - 1e-9, 'they went home hungry');
});

test('a family in a tent stays home from work as long as its bread lasts, sooner in winter, and never from the barn it means to live by', () => {
  const stays = (food: number, season: number, change: (T: Simulation, us: Person[]) => void = () => {}) => {
    const { T, h, us } = camp('ash', 2, season);
    T.world.byType.market[0].stockFood = 0;
    for (const f of T.world.byType.farm) f.stockFood = 0; // nothing to be had for money
    for (const q of us) { if (q.jobId < 0) T.hire(q, T.world.byType.farm[0], true); q.rels.clear(); }
    h.food = food * 2 * 1.7;
    change(T, us);
    muster(T, h, us);
    return h.work!.crew.length;
  };
  assert.equal(stays(12, 0), 2, 'twelve days of bread, and they went to work');
  assert.equal(stays(4, 0), 0, 'four days of bread for a house that takes four: nothing over');
  assert.equal(stays(4, 3), 2, 'the same in winter, in a tent');
  assert.equal(stays(1, 3), 0, 'one day of bread, and nobody earns the next');
  assert.equal(stays(12, 0, (T) => { for (const p of T.living) if (p.jobId >= 0) T.world.buildings[p.jobId].work = { is: 'new', to: 0, all: 8, left: 8, goods: 2, come: 2, by: -1, crew: [], done: 0, go: false, wait: 0 }; }), 0, 'the barn goes first');
  WORKS.stay = false;
  assert.equal(stays(12, 0), 0);
});

// ---------------------------------------------------------------- what the money is for
test('bread and children come before a better house, and a sound house is worth something', () => {
  const { T } = camp('ash');
  T.usualBread = 1.5;
  const p = T.living.find((q) => T.age(q) > 40 && !q.children.length && !q.married)!;
  p.money = 1000;
  const alone = spare(T, p);
  assert.ok(Math.abs(alone - (1000 - 1.7 * YEAR * 1.5)) < 1e-6);
  const kids = T.living.filter((q) => T.age(q) < 12).slice(0, 3);
  p.children.push(...kids.map((q) => q.id));
  assert.ok(Math.abs(spare(T, p) - (1000 - 4 * 1.7 * YEAR * 1.5) / 4) < 1e-6);
  p.children.length = 0;

  for (const s of T.world.byType.workshop) for (const id of s.employees) T.people[id].arts = (T.people[id].arts | JOINTS) & ~KILN;
  const h = T.world.byType.house.find((x) => x.residents.length)!;
  T.setHome(p, h);
  const asks = (money: number, wear: number) => {
    Object.assign(h, { landlord: p.id, made: 0, wear, built: T.day, work: undefined });
    p.money = money;
    for (let i = 0; i < 6 && !h.work; i++) { T.tick += DAY; h.wear = wear; dailyWorks(T); }
    return h.work?.is === 'again' && h.work.to === 1;
  };
  const cost = price(T, 1), bread = 1.7 * YEAR * 1.5;
  assert.equal(asks(bread + cost * 0.9, 0.1), false, 'without the price of it');
  assert.equal(asks(bread + cost * 1.05, 0.1), false, 'a sound hut thrown away for nothing');
  assert.equal(asks(bread + cost * 1.05 + price(T, 0), 0.1), true, 'everything paid for and still they wait');
});

test('whoever builds to let builds the cheapest', () => {
  const { T } = camp('ash');
  for (const p of T.living) p.money = 5000;
  for (const s of T.world.byType.workshop) for (const id of s.employees) T.people[id].arts |= JOINTS;
  const n = T.world.buildings.length;
  commission(T);
  assert.equal(T.world.buildings[n].work!.to, 0);
  WORKS.spare = false;
  commission(T);
  assert.ok(T.world.buildings[n + 1].work!.to > 0);
});

// ---------------------------------------------------------------- a new town
const inOrder = (v: unknown): unknown => (Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, inOrder(x)])) : v);
const all = (R: Realm) => JSON.stringify(inOrder(JSON.parse(saveRealm(R))));
/** Everything there is to buy with and to eat, on the island. */
const coins = (R: Realm) => sum(R.towns, (T) => sum(T.people, (p) => p.money) + sum(T.world.buildings, (b) => b.cash) + T.treasury + T.bank + T.farmFund + T.craftFund) + sum(R.parties, (p) => p.coin + sum(p.group, (q) => q.money));

test('settlers know each other, trade off a cart until the market is up, and a world saved while they build carries on exactly', () => {
  const R = make('rook', 2, 130);
  days(R, 14);
  R.step();
  for (const T of R.towns) { T.soil = 0.8; for (const f of T.world.byType.farm) f.stockFood = (12 * T.living.length) / T.world.byType.farm.length; }
  for (let i = 0; i < 300 && !R.parties.some((p) => p.kind === 'settlers'); i++) (R as unknown as { settle(): void }).settle();
  for (const T of R.towns) T.soil = 1;
  while (R.towns.length < 3) R.step();
  const T = R.towns[2], m = T.world.byType.market[0];
  assert.ok(m.stalls && m.work && standing(m) && T.living.some((p) => [...p.rels].some(([id, r]) => r.fam > 0 && T.people[id].homeId !== p.homeId)));
  let seen = 0, helped = 0, up = -1;
  while (R.tick % DAY) R.step();
  for (let d = 0; d < 40; d++) {
    for (let i = 0; i < DAY; i++) { R.step(); if (R.tick % DAY === 60) { seen += T.living.filter((p) => p.act.kind === 'raise' && p.act.arrived).length; helped += T.living.filter((p) => p.turn?.for !== undefined).length; } }
    assert.ok(T.world.byType.market.includes(m), 'no market');
    if (up < 0 && !m.stalls) up = d;
    if (d === 4) {
      for (let i = 0; i < 60; i++) R.step(); // the middle of the working day
      assert.ok(T.living.some((p) => p.turn && p.turn.n > 0 && p.act.kind === 'raise'), 'nobody at work on a house');
      const b = loadRealm(saveRealm(R)), c = coins(R);
      assert.ok(Math.abs(coins(b) - c) < 1e-9);
      days(R, 3); days(b, 3);
      assert.equal(all(b), all(R), 'the loaded world went its own way');
    }
  }
  assert.ok(seen > 10 && up > 2, `${seen} seen at work on houses at ten in the morning, ${helped} neighbours, the market up on day ${up}`);
  assert.ok(m.made === 0 && !m.work, 'and still nothing stands on the market place');
});

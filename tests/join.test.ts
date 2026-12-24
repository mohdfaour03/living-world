// Building, tools, carts, care and settlers all at once: nothing may come from nowhere, and half-built places must not trip a day.
// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Realm, type Party } from '../src/sim/realm.ts';
import { isPublic, type Simulation } from '../src/sim/sim.ts';
import type { Building, Person } from '../src/sim/types.ts';
import type { Order } from '../src/sim/tools.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { dailyWorks, groundwork, standing, toil } from '../src/sim/works.ts';

const DAY = 144, YEAR = 48;
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const morning = (R: Realm) => { while (R.tick % DAY !== 1) R.step(); };
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };
const here = (T: Simulation) => T.living.filter((p) => p.alive && !p.away);
/** Rules that are nobody's business but the town's own, which these tests need to call or to listen to. */
interface InsideTown { wholesale(): void; bottle(p: Person): void }
interface InsideRealm { settle(): void; arrive(p: Party): void; uproot(T: Simulation, g: Person[], where: string): Person[]; admit(g: Person[], from: number, to: number): void }
const inTown = (T: Simulation) => T as unknown as InsideTown;
const inRealm = (R: Realm) => R as unknown as InsideRealm;

// ---------------------------------------------------------------- the books
const coins = (R: Realm) => sum(R.towns, (T) => sum(T.people, (p) => p.money) + sum(T.world.buildings, (b) => b.cash) + T.treasury + T.bank + T.farmFund + T.craftFund) + sum(R.parties, (p) => p.coin + sum(p.group, (q) => q.money)) + sum(R.region.gangs ?? [], (q) => q.fund ?? 0); // the last is what those at a river will be paid
/** Everything there is to eat: in barns, shops, cupboards and bags, and on the roads. What the dead had on them stays on them. */
const meals = (R: Realm) => sum(R.towns, (T) => sum(T.world.buildings, (b) => b.stockFood + b.food + (b.milk ?? 0)) + sum(T.people, (p) => (p.gone === 'left' ? 0 : p.pack)) + sum(T.depots, (d) => (d.kind === 'food' ? d.stock : 0))) + sum(R.parties, (p) => p.food + sum(p.group, (q) => q.pack));
/** Everything made and not used up: on shelves, on the roads and lying at building sites. */
const wares = (R: Realm) => sum(R.towns, (T) => sum(T.world.buildings, (b) => b.stockGoods + (b.work?.come ?? 0)) + sum(T.depots, (d) => (d.kind === 'goods' ? d.stock : 0))) + sum(R.parties, (p) => p.goods);

/** Sets of tools, carts and boats, by how much use is left in them. */
const gear = (R: Realm) => [sum(R.towns, (T) => sum(T.world.buildings, (b) => b.tools ?? 0)), sum(R.towns, (T) => sum(T.world.buildings, (b) => b.carts ?? 0)) + sum(R.parties, (p) => p.cart?.life ?? 0), sum(R.towns, (T) => sum(T.world.buildings, (b) => b.boats ?? 0)) + sum(R.parties, (p) => p.boat?.life ?? 0)];

const ATE = new Set(['eat_home', 'eat_pack', 'eat_tavern', 'snack', 'lunch', 'lunch_bought']); // one meal each, or the part of one it says
/**
 * Every step of a world, with the books closed after each. Coins, meals and goods may only move, but for what is listed here:
 * the harvest and the workbench make things, mouths, purses, sites and damp use them up, and strangers and the river bring and take.
 */
function ledger(R: Realm, tools = true) {
  const seen = { reaped: 0, eaten: 0, bought: 0, made: 0, built: 0, tools: 0, river: 0, strangers: 0, robbed: 0, moved: 0, bridges: 0, wrecks: 0 };
  // what one step took in and let out
  let c = 0, m = 0, g = 0, ate = 0, bought = 0, rounding = 0;
  const shut = new Set<Building>(), came = new Set<Party>(), heard = new Set<Simulation>(), put = new Map<Order, number>(); // the stuff each tool and cart on order called for
  const inside = inRealm(R);
  const around = (f: () => void) => { const a = [coins(R), meals(R), wares(R)]; f(); return [coins(R) - a[0], meals(R) - a[1], wares(R) - a[2]]; };
  /** A load that comes to a town in ruins is lost. An older rule, left as it is. */
  const arrive = inside.arrive.bind(R);
  inside.arrive = (p) => {
    came.add(p);
    const n = R.totals.robbed, d = around(() => arrive(p));
    if (R.totals.robbed === n || !R.ruined[p.to]) return;
    c += d[0]; m += d[1] - p.food; g += d[2] - p.goods; // what was on the road was off the books when they got there
    seen.robbed++;
  };
  /** Movers used to find three meals a head in the cupboard. */
  const admit = inside.admit.bind(R);
  inside.admit = (q, from, to) => { const own = sum(q, (p) => p.pack), d = around(() => admit(q, from, to)); seen.moved += d[1] - own; };
  const listen = () => {
    for (const T of R.towns) if (!heard.has(T)) {
      heard.add(T);
      const log = T.log.bind(T), note = T.note.bind(T), river = inTown(T).wholesale.bind(T);
      T.log = (p, k, e) => { if (ATE.has(k)) ate += e?.n ?? 1; else if (k === 'lent') ate += 0.6; else if (k === 'goods') bought++; else if (k === 'debt_cleared') rounding += 0.5; return log(p, k, e); };
      T.note = (k, e) => {
        if (k === 'arrival') { // from beyond the island, with their savings and five meals a head in the new cupboard
          const q = T.people.slice(-e!.n!);
          c += sum(q, (p) => p.money);
          if (q[0].homeId >= 0) m += q.length * 5;
          seen.strangers += q.length;
        }
        if (k === 'closed') shut.add(T.world.buildings[e!.b!]); // what lay there for tools and carts goes to the others in the trade
        note(k, e);
      };
      inTown(T).wholesale = () => {
        const out = T.totals.exported, into = T.totals.imported, crumbs = { food: 0, goods: 0 };
        const loads = T.depots, d = around(river);
        for (const x of loads) if (!T.depots.includes(x)) crumbs[x.kind] += x.stock; // the last fifth of a meal is swept out with the straw: an older rule
        const sold = T.totals.exported - out, relief = T.totals.imported - into, goods = -d[2] - crumbs.goods;
        assert.ok(Math.abs(d[1] - relief + sold + crumbs.food) < 1e-6 && goods > -1e-6, `the river: food ${d[1]}, sold ${sold}, bought ${relief}, goods ${d[2]}`);
        assert.ok(Math.abs(d[0] - (0.22 * sold - 3.2 * relief + 2.2 * goods)) < 1e-6, `the river paid ${d[0]} for ${sold} food and ${goods} goods`);
        c += d[0]; m += d[1]; g += d[2];
        seen.river += sold - d[2];
      };
    }
  };
  /** Goods put by for tools and carts that are not finished. */
  const held = () => sum(R.towns, (T) => sum(T.world.buildings, (b) => sum(b.making ?? [], (o) => { if (!put.has(o)) put.set(o, o.goods); return put.get(o)! - o.goods; })));
  const bench = () => R.towns.some((T) => T.world.byType.workshop.some((w) => w.employees.some((id) => { const a = T.people[id].act; return a.kind === 'work' && a.arrived && a.dest === w.id; })));

  /** Those on their way to a bench. Close to closing time they can come, do ten minutes and leave within one step. */
  const coming = () => R.towns.flatMap((T) => T.world.byType.workshop.flatMap((w) => w.employees.map((id) => T.people[id]).filter((p) => p.act.kind === 'work' && !p.act.arrived && p.act.dest === w.id)));

  return { seen, step() {
    listen();
    const night = R.tick % DAY === 0, when = `day ${R.day} at ${((R.tick % DAY) / 6).toFixed(1)}`;
    c = m = g = ate = bought = rounding = 0;
    shut.clear();
    const was = [coins(R), meals(R), wares(R)], put0 = held(), busy = bench(), due = coming(), reaped = night ? 0 : sum(R.towns, (T) => T.reaped), gave = sum(R.towns, (T) => T.beast?.gave ?? 0);
    const kit = gear(R), dealt = R.towns.every((T) => T.world.byType.farm.every((b) => b.tools !== undefined)); // the first morning everybody has what they work with
    const small = R.towns.flatMap((T) => T.living.filter((p) => p.alive && T.age(p) < 5).map((p) => ({ p, h: p.hunger })));
    const jobs = R.towns.flatMap((T) => T.world.buildings.filter((b) => b.work).map((b) => ({ b, w: b.work!, come: b.work!.come, in: Math.min(b.work!.come, b.work!.goods * (1 - b.work!.left / b.work!.all)) })));
    const ready = R.towns.flatMap((T) => T.world.buildings.flatMap((b) => (b.making ?? []).filter((o) => o.left <= 0).map((o) => ({ o, b }))));
    const abroad = [...R.parties], camps = new Set(R.region.gangs), spans = new Map((R.region.bridges ?? []).map((b) => [b.i, { ...b }]));
    let spoilt = 0;
    if (night) for (const [i, T] of R.towns.entries()) if (!R.ruined[i]) {
      spoilt += sum(T.world.byType.house, (h) => (h.residents.length ? 0.01 * h.food : h.food));
      spoilt += sum(T.businesses, (b) => b.stockFood * (0.003 + 0.011 * Math.max(0, ((b.wear ?? 0) - 0.55) / 0.45)));
    }
    R.step();
    for (const q of R.region.gangs ?? []) if (q.fund !== undefined && !camps.has(q)) { // timber for a bridge, and bread for those who build it (ways.ts)
      const b = spans.get(q.i), part = !b ? 1 : b.since === undefined ? 1 - b.at / b.of : b.wear * (0.3 + 0.5 * b.wear);
      g -= 6 * part; m -= (8 * R.region.reach(R.site[q.w], q.i) + 10 * part) * 1.7;
      seen.bridges++;
    }
    for (const p of abroad) if (p.sea && !came.has(p) && !R.parties.includes(p)) { m -= p.food; g -= p.goods; seen.wrecks++; } // lost at sea
    const now = [coins(R), meals(R), wares(R)];
    assert.ok(Math.abs(now[0] - was[0] - c) < rounding + 0.001, `${(now[0] - was[0] - c).toFixed(4)} coins from nowhere, ${when}`);

    // small children are given part of a meal and nobody writes it down
    const fed = small.filter((x) => x.p.hunger > x.h + 1e-9).length;
    const crop = (night ? 0 : sum(R.towns, (T) => T.reaped) - reaped) + sum(R.towns, (T) => T.beast?.gave ?? 0) - gave, food = now[1] - was[1] - m - crop + ate + spoilt;
    assert.ok(food < 1e-6 && food > -0.55 * fed - 1e-6, `${food.toFixed(4)} meals from nowhere and ${fed} children fed, ${when}`);

    const built = sum(jobs, (x) => (x.b.work === x.w ? 0 : !x.b.ruin && x.w.left <= 1e-6 ? x.come : x.in));
    const done = night ? sum(ready, (x) => (x.b.closed || shut.has(x.b) ? 0 : put.get(x.o)!)) : 0;
    const made = now[2] - was[2] - g + held() - put0 + bought + built + done;
    if (made > 1e-6) assert.ok(!night && (busy || bench() || due.some((p) => p.act.kind !== 'work')), `${made.toFixed(4)} goods, and nobody at a workbench, ${when}`);
    assert.ok(made > -1e-6, `${(-made).toFixed(4)} goods vanished, ${when}`);
    for (const [i, is] of (['tools', 'cart', 'boat'] as const).entries()) {
      const more = gear(R)[i] - kit[i] - (night ? ready.filter((x) => x.o.is === is).length : 0);
      assert.ok(!tools || !dealt || more < 1e-6, `${more.toFixed(4)} ${is} that nobody made, ${when}`);
    }
    seen.reaped += crop; seen.eaten += ate; seen.bought += bought; seen.made += made; seen.built += built; seen.tools += done;
  } };
}
type Ledger = ReturnType<typeof ledger>;
const watch = (B: Ledger, n: number) => { for (let i = 0; i < n * DAY; i++) B.step(); };

test('coins, food and goods only change hands for a whole season, with every rule at once', () => {
  const R = make('rook', 3, 80), B = ledger(R);
  watch(B, 24);
  const { moved, strangers, robbed, bridges, wrecks, ...must } = B.seen;
  assert.ok(Object.values(must).every((n) => n > 0) && R.totals.caravans > 0, `too little happened to test anything: ${JSON.stringify(B.seen)}, ${R.totals.caravans} caravans`);
});

// ---------------------------------------------------------------- places that are not there yet
for (const type of ['farm', 'workshop'] as const) test(`a ${type} that is still being built makes nothing, and its people are paid out of its own till`, () => {
  const R = make('barn', 1, 90), T = R.towns[0], B = ledger(R);
  days(R, 6); morning(R);
  const o = here(T).filter((p) => !p.owner && T.age(p) > 25 && T.age(p) < 50).sort((a, b) => b.money - a.money)[0];
  o.money = 3000;
  const b = T.found(type, o)!, list = () => T.world.byType[type].includes(b);
  assert.ok(b && b.work && !standing(b) && !list(), 'it was there the moment it was paid for');
  for (const p of here(T).filter((q) => !q.owner && q.jobId < 0 && T.age(q) > 18 && T.age(q) < 60).slice(0, 3)) T.hire(p, b);
  const till = b.cash;
  let paid = 0, n = 0;
  while (!standing(b) && n++ < 60 * DAY) {
    const had = b.cash;
    B.step(); // every coin and every meal is accounted for
    if (standing(b)) break;
    assert.ok(b.stockFood === 0 && b.stockGoods === 0 && b.consigned === 0, `something was made in half a ${type} on day ${T.day}: ${b.stockFood} food, ${b.stockGoods} goods`);
    assert.ok(!list(), `half a ${type} is on the list of those that work`);
    assert.ok(b.cash > -1e-6, `an overdrawn till: ${b.cash}`); // a till paid out to the last coin comes to nothing, give or take the last digit
    paid += Math.max(0, had - b.cash);
  }
  assert.ok(standing(b) && list(), `not finished after ${n / DAY} days`);
  assert.ok(n > 2 * DAY, `a ${type} up in ${(n / DAY).toFixed(1)} days`);
  assert.ok(paid > 0 && paid <= till + 1e-6, `paid out ${paid} of ${till}`);
  let made = 0; // the most that lay there on any of six evenings: in a bad week a new place can also fail and be cleared out
  for (let d = 0; d < 6; d++) { watch(B, 1); made = Math.max(made, type === 'farm' ? b.stockFood + b.consigned : b.stockGoods + b.consigned + b.tools!); }
  assert.ok(made > 0, 'finished, and still nothing is made there');
});

/** Nobody can be in, live in or work in what is not there, and every number has to be one. */
function impossible(T: Simulation): string[] {
  const bad: string[] = [], W = T.world;
  for (const p of here(T)) {
    for (const [k, v] of Object.entries(p)) if (typeof v === 'number' && Number.isNaN(v)) bad.push(`${p.first}: ${k} is ${v}`);
    if (p.jobId >= 0 && (W.buildings[p.jobId].ruin || W.buildings[p.jobId].gone)) bad.push(`${p.first} works in a ruin, ${W.buildings[p.jobId].name}`);
    if (p.homeId >= 0) { const h = W.buildings[p.homeId]; if (!standing(h) && !(h.work?.is === 'new')) bad.push(`${p.first} lives in ${h.name}, where nobody can`); }
  }
  for (const k of Object.keys(W.byType) as Building['type'][]) for (const b of W.byType[k]) if (!standing(b)) bad.push(`${b.name} is on the list and does not stand`);
  if (![T.treasury, T.bank, T.farmFund, T.craftFund, T.wageLevel, T.soil].every(Number.isFinite)) bad.push('the town\'s books are not numbers');
  return bad;
}
/** Everybody out, and off the lists. */
function vacate(T: Simulation, b: Building) {
  for (const id of b.employees.slice()) T.leaveJob(T.people[id], 'laid_off');
  for (const id of b.occupants.slice()) T.people[id].act.until = T.tick;
  const list = T.world.byType[b.type];
  if (list.includes(b)) list.splice(list.indexOf(b), 1);
  if (T.businesses.includes(b)) T.businesses.splice(T.businesses.indexOf(b), 1);
}
for (const state of ['in ruins', 'only pegged out'] as const) test(`a town whose hall, school, clinic and inn are ${state} still gets through its days`, () => {
  const R = make('hall', 2, 80), T = R.towns[0];
  days(R, 4); morning(R);
  const lost = T.world.buildings.filter((b) => isPublic(b) || b.type === 'tavern');
  assert.equal(lost.length, 4);
  for (const b of lost) {
    vacate(T, b);
    if (state === 'in ruins') { b.ruin = true; b.wear = 1; b.built = T.day; } else groundwork(T, b);
  }
  T.treasury = 0; // nothing to build them with
  T.nextElection = T.day + 2;
  T.startOutbreak();
  const [thief, sot] = here(T).filter((p) => T.age(p) > 25 && !p.owner);
  thief.jailUntil = T.tick + 3 * DAY; // in a town without a lock-up
  thief.act.until = T.tick;
  const B = ledger(R);
  for (let d = 0; d < 14; d++) { // past a week of councils, an election and a feast day
    T.treasury = Math.min(T.treasury, 100);
    watch(B, 1);
    assert.deepEqual(impossible(T).slice(0, 5), [], `day ${d + 1}`);
  }
  assert.ok(lost.every((b) => !standing(b)), 'one of them came back by itself');
  assert.ok(here(T).some((p) => p.jobId >= 0));
  Object.assign(sot, { drink: 0.8, drinker: true, money: 200 }); // without an inn: where the coins go is one of the last tests
  days(R, 2);
  assert.deepEqual(impossible(T).slice(0, 5), []);
});

// ---------------------------------------------------------------- new ground
/** A party of settlers sets out, as it does when the land at home is worn out and the barns are full enough to send them off with something. */
function expedition(seed: string) {
  const R = make(seed, 2, 130), B = ledger(R, false); // tools: see the last tests here
  days(R, 14); morning(R);
  for (const T of R.towns) { T.soil = 0.8; for (const f of T.world.byType.farm) f.stockFood = (12 * T.living.length) / T.world.byType.farm.length; }
  const away = () => R.parties.find((p) => p.kind === 'settlers');
  const before = [coins(R), meals(R), wares(R)];
  for (let i = 0; i < 300 && !away(); i++) inRealm(R).settle();
  const p = away();
  assert.ok(p, 'nobody set out');
  [coins(R), meals(R), wares(R)].forEach((x, i) => assert.ok(Math.abs(x - before[i]) < 1e-6, `${(x - before[i]).toFixed(4)} ${['coins', 'meals', 'goods'][i]} from nowhere when the settlers packed`));
  for (const T of R.towns) T.soil = 1;
  return { R, B, p: p! };
}

test('settlers bring what they carry, nothing waits for them, and a year later their town stands on its own work', () => {
  const { R, B, p } = expedition('rook'), n = p.group.length, load = { food: p.food, goods: p.goods, coin: p.coin + sum(p.group, (q) => q.money) };
  assert.ok(load.food > 0 && load.goods > 0 && load.coin > 0);
  const given = B.seen.moved;
  while (R.towns.length < 3) B.step(); // the books are kept on the road and on arrival
  const T = R.towns[2], W = T.world, day = T.day;
  assert.equal(here(T).length, n);
  assert.ok(Math.abs(B.seen.moved - given) < 1e-6, 'food was waiting for them');
  const has = [sum(T.people, (q) => q.money) + sum(W.buildings, (b) => b.cash) + T.treasury + T.bank + T.farmFund + T.craftFund, sum(W.buildings, (b) => b.stockFood + b.food + (b.milk ?? 0)) + sum(T.people, (q) => q.pack), sum(W.buildings, (b) => b.stockGoods + (b.work?.come ?? 0))];
  assert.ok(Math.abs(has[0] - load.coin) < 1e-6 && has[1] >= load.food - 1e-6 && has[1] < load.food + n * 5 && Math.abs(has[2] - load.goods) < 1e-6, `they carried ${JSON.stringify(load)} and have ${has}`);
  // the ground is pegged out and there is a market place, and that is all
  assert.deepEqual(W.buildings.filter((b) => standing(b) && !['market', 'park', 'plaza'].includes(b.type)).map((b) => b.name), []);
  assert.ok(W.buildings.some((b) => b.type === 'house' && b.work) && W.buildings.some((b) => b.type === 'farm' && b.work), 'nobody has begun a house or a barn');

  let slept = 0;
  for (let d = 0; d < YEAR; d++) {
    watch(B, 1);
    assert.deepEqual(impossible(T).slice(0, 5), [], `day ${d + 1}`);
    slept += here(T).filter((q) => q.homeId >= 0).length / Math.max(1, here(T).length) / YEAR;
  }
  assert.ok(!R.ruined[2], 'given up within the year');
  assert.ok(W.byType.house.length > 0 && W.byType.farm.length > 0, 'a year, and not one house and one barn');
  for (const b of W.buildings) if (standing(b) && !['market', 'park', 'plaza'].includes(b.type)) assert.ok(b.built! > day, `${b.name} stands, and nobody built it`);
  assert.ok(slept > 0.8, `on a usual night ${(100 * slept).toFixed(0)}% had a roof or a plot of their own`);
});

/** The same content, whatever order a field was first written in. */
const inOrder = (v: unknown): unknown => (Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, inOrder(x)])) : v);
const all = (R: Realm) => JSON.stringify(inOrder(JSON.parse(saveRealm(R))));

test('a world saved with settlers on the road, or at work on their first houses, carries on exactly', () => {
  const { R } = expedition('rook');
  R.step();
  const a = loadRealm(saveRealm(R)); // on the road
  while (R.towns.length < 3) R.step();
  days(R, 4);
  assert.ok(R.towns[2].world.buildings.some((b) => b.work && b.work.left < b.work.all), 'nothing under way');
  const b = loadRealm(saveRealm(R)); // half built
  days(R, 8); days(b, 8);
  while (a.tick < R.tick) a.step();
  assert.equal(all(a), all(R), 'the one saved on the road went its own way');
  assert.equal(all(b), all(R), 'the one saved while they built went its own way');
});

// ---------------------------------------------------------------- faults these tests found, and the rules now mended
test('a family that moves to another town brings its food with it', () => {
  const R = make('rook', 2, 80), [A, C] = R.towns;
  days(R, 3); morning(R);
  const g = [A.living.find((p) => p.alive && !p.away && p.partnerId < 0 && !p.owner && A.age(p) > 20 && A.age(p) < 60)!];
  const moved = inRealm(R).uproot(A, g, C.townName), had = meals(R) + moved[0].pack;
  inRealm(R).admit(moved, 0, 1);
  assert.ok(Math.abs(meals(R) - had) < 1e-6, `${(meals(R) - had).toFixed(2)} meals from nowhere`);
});

test('what robbers take from a cart is somewhere afterwards', () => {
  const R = make('rook', 2, 80);
  days(R, 3); morning(R);
  const lead = here(R.towns[0]).find((p) => !p.owner && R.towns[0].age(p) > 25)!;
  R.declare(0, 1, 'a test');
  const p = { id: 1, kind: 'caravan', from: 0, to: 1, start: R.tick, end: R.tick, back: false, people: [{ w: 0, id: lead.id }], group: [], food: 100, goods: 10, coin: 0, war: -1 } as Party;
  const was = [meals(R) + 100, wares(R) + 10];
  inRealm(R).arrive(p);
  assert.ok(Math.abs(meals(R) - was[0]) < 1e-6 && Math.abs(wares(R) - was[1]) < 1e-6, `${(was[0] - meals(R)).toFixed(1)} meals and ${(was[1] - wares(R)).toFixed(1)} goods are nowhere`);
});

test('settlers work with what they brought from home', () => {
  const { R } = expedition('rook');
  while (R.towns.length < 3) R.step();
  const T = R.towns[2];
  let was = gear(R), made = 0;
  while (!T.world.byType.farm.length) {
    was = gear(R);
    made = sum(R.towns, (x) => sum(x.world.buildings, (b) => (b.making ?? []).filter((o) => o.left <= 0).length));
    R.step();
  }
  const now = gear(R); // the same midnight
  assert.ok(now[0] - was[0] < made + 1e-6, `${(now[0] - was[0] - made).toFixed(1)} sets of tools from nowhere`);
  assert.ok(now[1] - was[1] < made + 1e-6, `${(now[1] - was[1] - made).toFixed(1)} carts from nowhere`);
});

test('what a drinker spends in a town without an inn goes to somebody', () => {
  const R = make('hall', 1, 80), T = R.towns[0];
  days(R, 1);
  vacate(T, T.world.byType.tavern[0]);
  const p = Object.assign(here(T)[0], { drink: 0.8, drinker: true, money: 200 }), was = coins(R);
  inTown(T).bottle(p);
  assert.ok(Math.abs(coins(R) - was) < 1e-6, `${(was - coins(R)).toFixed(2)} coins drunk, and nobody was paid`);
});

test('a town that had to stop halfway through its school builds one when it can pay again', () => {
  const T = make('hall', 1, 90).towns[0], b = T.world.byType.school[0];
  vacate(T, b);
  groundwork(T, b);
  const day = (money: number) => {
    T.treasury = money;
    T.tick += DAY;
    for (const p of T.living) p.birthDay++;
    for (const s of T.world.byType.workshop) s.stockGoods = Math.max(20, s.stockGoods);
    dailyWorks(T);
    if (b.work?.go) for (const _ of b.work.crew) toil(b, 1, 1);
  };
  for (let d = 0; d < 3; d++) day(20000);
  assert.ok(b.work!.left < b.work!.all, 'the work never began');
  for (let d = 0; d < 30; d++) day(0);
  for (let d = 0; d < 10 * YEAR; d++) day(20000);
  assert.ok(T.world.byType.school.length > 0, 'ten years with 20,000 coins in the chest, and no school');
});

test('children of a family without a roof stay with the parents who are there', () => {
  const R = make('wren', 2, 100);
  days(R, 26);
  const [A, T] = R.towns, at = new Map<number, Person>();
  for (const h of T.world.byType.house.slice()) if (!h.residents.length) { h.gone = true; T.world.byType.house.splice(T.world.byType.house.indexOf(h), 1); }
  const inside = R as unknown as { household(T: Simulation, p: Person): Person[] | null; emigrate(T: Simulation, g: Person[], to: number): void };
  let homes = 0;
  for (const p of A.living.slice()) {
    const g = homes < 5 && p.married && !p.owner && p.alive && !p.gone ? inside.household(A, p) : null;
    if (!g || g.length < 3 || !A.people[p.partnerId].alive) continue;
    homes++;
    for (const q of g) at.set(q.id, q);
    inside.emigrate(A, g, 1);
  }
  assert.ok(homes >= 3, `only ${homes} families to try it on`);
  let seen = 0;
  for (let d = 0; d < 20; d++) {
    days(R, 1);
    for (const old of at.values()) {
      const c = old.movedTo ? R.towns[old.movedTo.w].people[old.movedTo.id] : null;
      if (!c || !c.alive || c.away || T.age(c) >= 14) continue;
      const parents = c.parents.map((id) => T.people[id]).filter((q) => q.alive && !q.away && q.jailUntil <= T.tick);
      if (!parents.length) continue;
      seen++;
      assert.ok(parents.some((q) => q.homeId === c.homeId), `day ${d}: ${c.first} lives in ${c.homeId}, the parents in ${parents.map((q) => q.homeId)}`);
    }
  }
  assert.ok(seen > 50, 'no children to look at');
});

test('tools and carts settlers take along are missing at home, and nothing is added on the way', () => {
  const R = make('rook', 2, 130);
  days(R, 14); morning(R);
  for (const T of R.towns) { T.soil = 0.8; for (const f of T.world.byType.farm) f.stockFood = (12 * T.living.length) / T.world.byType.farm.length; }
  const all = () => { const g = gear(R); return [g[0] + sum(R.parties, (p) => p.tools ?? 0), g[1]]; };
  const was = all(), away = () => R.parties.find((p) => p.kind === 'settlers');
  for (let i = 0; i < 300 && !away(); i++) inRealm(R).settle();
  assert.ok(away() && away()!.tools! > 1, 'nobody set out, or with empty hands');
  assert.ok(Math.abs(all()[0] - was[0]) < 1e-6, `${(all()[0] - was[0]).toFixed(2)} sets of tools from nowhere`);
});

test('a world saved before buildings had an age gets one when it is opened', () => {
  const R = make('rook', 2, 90);
  days(R, 3);
  const old = JSON.parse(saveRealm(R));
  const strip = (x: unknown): void => { if (Array.isArray(x)) x.forEach(strip); else if (x && typeof x === 'object') { const o = x as Record<string, unknown>; if ('landlord' in o) for (const k of ['made', 'wear', 'built', 'work', 'ruin']) delete o[k]; Object.values(o).forEach(strip); } };
  strip(old);
  const N = loadRealm(JSON.stringify(old)), H = N.towns.flatMap((T) => T.world.byType.house);
  const mean = sum(H, (h) => h.wear ?? 0) / H.length;
  assert.ok(H.every((h) => h.made !== undefined && h.built !== undefined), 'houses without a kind or an age');
  assert.ok(mean > 0.08 && mean < 0.45, `mean wear ${mean.toFixed(2)}`);
  days(N, 3);
});

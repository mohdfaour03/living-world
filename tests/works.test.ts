// Things have to be built, and what must hold in every world where they are. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Building, Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { KINDS, WORKS, commission, dailyWorks, standing, toil } from '../src/sim/works.ts';
import { TOOLS } from '../src/sim/tools.ts';
import { stint } from '../src/sim/hands.ts';

const DAY = 144, YEAR = 48, JOINTS = 1 << 10, KILN = 1 << 11;
const rule = { ...WORKS }, gear = { ...TOOLS };
afterEach(() => { Object.assign(WORKS, rule); Object.assign(TOOLS, gear); });
const make = (seed: string, towns: number, population: number) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const jobs = (R: Realm) => R.towns.flatMap((T) => T.world.buildings.filter((b) => b.work));

// ---------------------------------------------------------------- the books
const sum = <T>(a: Iterable<T>, f: (x: T) => number) => { let s = 0; for (const x of a) s += f(x); return s; };
/** Every coin in a town: purses (the dead and the departed too), tills (shut ones too), the treasury, the lenders and what shops owe. */
const coins = (T: Simulation) => sum(T.people, (p) => p.money) + sum(T.world.buildings, (b) => b.cash) + T.treasury + T.bank + T.farmFund + T.craftFund;
/** And on the roads. */
const allCoins = (R: Realm) => sum(R.towns, coins) + sum(R.parties, (p) => p.coin + sum(p.group, (q) => q.money));
/** Everything made and not yet used up: on shelves, in depots and lying at building sites. */
const wares = (T: Simulation) => sum(T.world.buildings, (b) => b.stockGoods + (b.work?.come ?? 0)) + sum(T.depots, (d) => (d.kind === 'goods' ? d.stock : 0));
const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a)), `${what}: ${a.toFixed(4)} before, ${b.toFixed(4)} after`);

/** A morning at every site, with the books checked: what is carted in stays there until it is built in. */
function morning(T: Simulation, books = true) {
  for (const p of T.living) while (p.turn && stint(T, p, T.world.buildings[p.turn.b])); // what people said they would do yesterday on houses of their own
  T.tick += DAY;
  for (const p of T.living) p.birthDay++; // nobody grows old while we watch the houses
  if (!books) return dailyWorks(T);
  const c = coins(T), g = wares(T), was = T.world.buildings.filter((b) => b.work).map((b) => ({ b, w: b.work!, come: b.work!.come, in: Math.min(b.work!.come, b.work!.goods * (1 - b.work!.left / b.work!.all)) }));
  dailyWorks(T);
  close(c, coins(T), `coins on day ${T.day}`);
  // what is built in is used up; what still lay beside it is not
  const used = sum(was, (x) => (x.b.work === x.w ? 0 : !x.b.ruin && x.w.left <= 1e-6 ? x.come : x.in));
  close(g, wares(T) + used, `goods on day ${T.day}`);
}

// ---------------------------------------------------------------- one town, and nothing in it but building
type Kept = Building & { tools?: number; carts?: number };
/** A town where only the building goes on: shelves full, everybody in the trade there every day. */
function yard(seed: string) {
  const T = make(seed, 1, 90).towns[0];
  for (const h of T.world.byType.house) { h.wear = 0; h.built = T.day; h.landlord = -1; }
  T.treasury = 0; // the town itself has nothing to spare, so what happens is up to the owners we choose
  for (const s of T.world.byType.workshop as Kept[]) { s.tools = 99; s.carts = 99; for (const id of s.employees) T.people[id].arts |= JOINTS; }
  return T;
}
function work(T: Simulation, n: number, each: () => void = () => {}, books = true) {
  for (let i = 0; i < n; i++) {
    for (const s of T.world.byType.workshop) s.stockGoods = Math.max(s.stockGoods, 20);
    each();
    morning(T, books);
    for (const b of T.world.buildings) if (b.work?.go && !b.work.own) for (const _ of b.work.crew) toil(b, 1, 1);
  }
}
const rich = (T: Simulation, money = 20000): Person => { const p = T.living.filter((q) => T.age(q) > 25 && T.age(q) < 60).sort((a, b) => b.money - a.money)[0]; p.money = money; return p; };
const empty = (T: Simulation) => T.world.byType.house.find((h) => !h.residents.length)!;
const order = (is: 'new' | 'mend' | 'again', to: number, part = 1) => ({ is, to, all: KINDS[to].days * part, left: KINDS[to].days * part, goods: KINDS[to].goods * part, come: 0, by: -1, crew: [], done: 0, go: false, wait: 0 });
/** Somebody has a house put up where an empty one stood. */
function site(T: Simulation, owner: Person | null, to: number): Building {
  const h = empty(T), list = T.world.byType.house;
  list.splice(list.indexOf(h), 1);
  h.landlord = owner ? owner.id : -1;
  h.made = to;
  h.work = order('new', to);
  return h;
}

// ---------------------------------------------------------------- whole worlds
test('with the switches off the world is the one from before anything had to be built', async () => {
  for (const k in WORKS) if (typeof (WORKS as Record<string, unknown>)[k] === 'boolean') (WORKS as Record<string, unknown>)[k] = false;
  // other rules newer than this record, if this copy has them
  for (const [file, name] of [['care', 'CARE'], ['tools', 'TOOLS'], ['home', 'HOME']]) try { const o = (await import(`../src/sim/${file}.ts`))[name]; for (const k in o) if (typeof o[k] === 'boolean') o[k] = false; } catch { /* not here */ }
  const R = make('rook', 2, 60), h = createHash('sha1');
  for (let d = 0; d < YEAR; d++) { days(R, 1); if (d % 12 === 11) for (const T of R.towns) for (const p of T.living) h.update(`${p.key},${p.hunger},${p.money},${p.mood},${p.health},${p.homeId},${p.jobId};`); }
  // taken from the code as it was at 7d53498, the last version without works.ts. A deliberate change to an older rule needs a new one
  assert.equal(h.digest('hex').slice(0, 16), 'c9f2b14f0a5db3c1');
});

/** The same content, whatever order a field was first written in. */
const inOrder = (v: unknown): unknown => (Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, inOrder(x)])) : v);
const all = (R: Realm) => JSON.stringify(inOrder(JSON.parse(saveRealm(R))));

test('the same seed gives the same world, and one saved in the middle of a building job carries on exactly', () => {
  WORKS.life = 0.25; // houses wear four times as fast, so that there is something to see
  const a = make('rook', 2, 60), b = make('rook', 2, 60);
  let n = 0;
  while (!jobs(a).some((h) => h.work!.go && h.work!.left < h.work!.all) && n < 2 * YEAR) { days(a, 1); n++; }
  for (let i = 0; i < 60; i++) a.step(); // the middle of the working day
  const busy = jobs(a).filter((h) => h.work!.go);
  assert.ok(busy.length, 'nobody built anything in two years');
  const c = loadRealm(saveRealm(a));
  assert.deepEqual(jobs(c).map((h) => h.work), jobs(a).map((h) => h.work));
  assert.deepEqual(c.towns.map((T) => T.world.byType.house.map((h) => h.id)), a.towns.map((T) => T.world.byType.house.map((h) => h.id)), 'other houses are fit to live in');
  days(a, 25); days(c, 25);
  days(b, n + 25); for (let i = 0; i < 60; i++) b.step();
  assert.equal(all(a), all(b), 'the same seed went two ways');
  assert.equal(all(a), all(c), 'the loaded world went its own way');
});

const switches = Object.keys(rule).filter((k) => typeof (rule as Record<string, unknown>)[k] === 'boolean' && !['build', 'wear'].includes(k));
// once with houses alone, when every plank can be followed, and once with whatever else has to be made by then
for (const more of switches.length ? [false, true] : [false]) test(`three years with builders${more ? ' and every other rule' : ''}: nobody lives in a ruin or on a site, and no coin${more ? '' : ' or plank'} comes from nowhere`, () => {
  WORKS.life = 0.25;
  for (const k of switches) (WORKS as Record<string, unknown>)[k] = more;
  TOOLS.tools = TOOLS.carts = more;
  const R = make('heron', 2, 70), seen = { begun: 0, built: 0, raised: 0, rebuilt: 0, fell: 0 } as Record<string, number>, heard = new Set<Simulation>();
  let strangers = 0, small = 0;
  const listen = () => { for (const T of R.towns) if (!heard.has(T)) {
    heard.add(T);
    const note = T.note.bind(T), log = T.log.bind(T);
    T.note = (c, e) => { if (c in seen) seen[c]++; if (c === 'arrival') strangers += sum(T.people.slice(-e!.n!), (p) => p.money); note(c, e); };
    T.log = (p, c, e) => { if (c === 'debt_cleared') small += 0.5; return log(p, c, e); }; // the lenders round the last half coin of a debt, whoever that favours
  } };
  while (R.tick % DAY) R.step();
  for (let d = 0; d < 3 * YEAR; d++) {
    listen();
    const c = allCoins(R), g = sum(R.towns, wares), was = jobs(R).map((b) => ({ b, w: b.work!, by: b.work!.by, come: b.work!.come, in: Math.min(b.work!.come, b.work!.goods * (1 - b.work!.left / b.work!.all)) })), towns = R.towns.length;
    strangers = small = 0;
    R.step(); // midnight, when everything but the river trade is settled
    const when = `year ${Math.floor(d / YEAR) + 1}, day ${(d % YEAR) + 1}`;
    if (R.towns.length === towns) assert.ok(Math.abs(allCoins(R) - c - strangers) < small + 0.001, `coins, ${when}: ${(allCoins(R) - c - strangers).toFixed(3)} from nowhere`);
    if (!more) close(g, sum(R.towns, wares) + sum(was, (x) => (x.b.work === x.w ? 0 : !x.b.ruin && x.w.left <= 1e-6 ? x.come : x.in)), `goods, ${when}`);
    for (const T of R.towns) {
      const W = T.world, fit = new Set(W.byType.house);
      assert.deepEqual(W.buildings.filter((b) => b.type === 'house' && fit.has(b) !== standing(b)).map((b) => b.id), [], `the list of houses fit to live in is wrong, ${when}`);
      // a later rule may let a family camp on its own plot while it builds there, and nobody else anywhere
      const camp = (b: Building) => more && b.work?.is === 'new' && b.residents.includes(b.landlord);
      assert.deepEqual(W.buildings.filter((b) => !fit.has(b) && !camp(b) && b.residents.length).map((b) => b.name), [], `someone lives where nobody can, ${when}`);
      assert.deepEqual(T.living.filter((p) => p.alive && p.homeId >= 0 && !fit.has(W.buildings[p.homeId]) && !camp(W.buildings[p.homeId])).map((p) => p.first), [], `someone's home is not a house fit to live in, ${when}`);
      assert.deepEqual(W.buildings.filter((b) => (b.ruin || b.gone) && b.employees.length).map((b) => b.name), [], `someone works in a ruin, ${when}`);
      for (const b of W.buildings) if (b.work) {
        const w = b.work;
        assert.ok(w.left >= 0 && w.left <= w.all + 1e-9 && w.come >= 0 && w.come <= w.goods + 1e-6, `${b.name}: impossible job ${JSON.stringify(w)}, ${when}`);
        if (b.type !== 'house' || w.by < 0) continue;
        assert.equal(W.buildings[w.by].site, b.id, `${b.name}: its builders are bound to another site, ${when}`);
        const fresh = !was.some((x) => x.w === w && x.by === w.by);
        if (w.is !== 'mend' && w.to === 2 && fresh) assert.ok(W.buildings[w.by].employees.some((id) => T.people[id].arts & KILN), `${b.name}: brick, and nobody there can burn it, ${when}`);
      }
    }
    for (let i = 1; i < DAY; i++) R.step();
  }
  assert.ok(seen.begun && seen.built + seen.raised && seen.rebuilt && seen.fell, `too little happened to test anything: ${JSON.stringify(seen)}`);
});

// ---------------------------------------------------------------- one house at a time
for (const to of [0, 1, 2]) test(`with builders, goods and money a house gets finished: ${KINDS[to].name}`, () => {
  const T = yard('site'), o = rich(T);
  for (const s of T.world.byType.workshop) for (const id of s.employees) T.people[id].arts |= KILN;
  const h = site(T, o, to), purse = o.money;
  let n = 0;
  while (h.work && n < 60) { work(T, 1); n++; }
  assert.ok(!h.work, `not finished after ${n} days`);
  assert.ok(n >= KINDS[to].days / 4, `up in ${n} days, faster than four pairs of hands could`);
  assert.ok(T.world.byType.house.includes(h) && h.wear === 0 && h.made === to && h.landlord === o.id);
  assert.ok(o.money < purse, 'nobody paid for it');
  assert.ok(T.world.byType.workshop.every((s) => s.site !== h.id), 'the builders are still bound to it');
});

for (const k of [0, 1, 2]) test(`an empty house nobody keeps falls in and a kept one does not: ${KINDS[k].name}`, () => {
  const T = yard('wear'), o = rich(T);
  for (const s of T.world.byType.workshop) for (const id of s.employees) T.people[id].arts |= KILN;
  const left = empty(T), kept = T.world.byType.house.find((h) => h.residents.length)!;
  for (const h of T.world.byType.house) h.made = k;
  kept.landlord = o.id;
  let fell = 0, gone = 0;
  const end = Math.max(60, KINDS[k].bare * 2 + 2);
  work(T, end * YEAR, () => {
    if (left.ruin && !fell) fell = T.day / YEAR;
    if (left.gone && !gone) gone = T.day / YEAR;
    o.money = 20000;
    assert.ok(!kept.ruin, `the kept house fell in after ${T.day / YEAR} years`);
  });
  assert.ok(Math.abs(fell - KINDS[k].bare) < 1, `fell in after ${fell} years, not ${KINDS[k].bare}`);
  assert.ok(gone > fell, 'the ruin never went back to the ground');
});

test('brick appears only where somebody in the building trade knows the hotter kiln', () => {
  const T = yard('kiln');
  for (const p of T.people) p.arts &= ~KILN;
  const flush = () => { for (const p of T.living) p.money = Math.max(p.money, 9000); };
  for (const h of T.world.byType.house) { h.made = 1; h.wear = 0.5; h.landlord = h.residents[0] ?? -1; }
  const brick = () => T.world.buildings.filter((b) => b.type === 'house' && (b.made === 2 || b.work?.to === 2)).length;
  work(T, 8 * YEAR, flush);
  assert.equal(brick(), 0, 'brick, and nobody in town can burn it');
  const farmer = T.people[T.world.byType.farm[0].employees[0]];
  farmer.arts |= KILN;
  for (const h of T.world.byType.house) h.wear = 0.5;
  work(T, 4 * YEAR, flush);
  assert.equal(brick(), 0, 'brick, and only a farmer can burn it');
  T.people[T.world.byType.workshop[0].employees[1]].arts |= KILN;
  for (const h of T.world.byType.house) h.wear = 0.5;
  work(T, 4 * YEAR, flush);
  assert.ok(brick() > 0, 'no brick, though the builders can burn it and everybody can pay');
});

test('when an owner dies the money and the half-built house go to the heir, or to the town', () => {
  for (const heir of [true, false]) {
    const T = yard('heir'), o = T.living.find((p) => p.partnerId >= 0 && p.married && T.age(p) > 25)!, wife = T.people[o.partnerId];
    o.money = 9000;
    const h = site(T, o, 1);
    work(T, 2);
    assert.ok(h.work!.left < h.work!.all, 'the work never began');
    if (!heir) { wife.partnerId = o.partnerId = -1; wife.married = o.married = false; o.children = []; }
    const c = coins(T);
    T.die(o, 'a test');
    close(c, coins(T), 'coins when the owner died');
    assert.equal(h.landlord, heir ? wife.id : -1);
    T.treasury = 9000;
    work(T, 40);
    assert.ok(standing(h) && T.world.byType.house.includes(h), 'nobody finished it');
  }
});

// ---------------------------------------------------------------- faults that were really there
const taken = (T: Simulation, h: Building) => T.world.buildings[h.work!.by];

test('a workshop that closes takes its last day of pay with it', () => {
  const T = yard('till'), h = site(T, rich(T), 1);
  work(T, 1);
  const s = taken(T, h);
  (T as unknown as { closeDown(b: Building): void }).closeDown(s);
  work(T, 1);
  assert.equal(s.cash, 0, 'coins in the till of a shop that is shut');
});

test('a site is not left standing because the workshop that took it on has shrunk', () => {
  const T = yard('shrunk'), o = rich(T), h = site(T, o, 1);
  work(T, 1);
  const s = taken(T, h);
  for (const id of s.employees.slice(1)) T.leaveJob(T.people[id], 'quit');
  assert.ok(T.world.byType.workshop.some((x) => x !== s && x.employees.length > 2), 'nobody else to do it');
  work(T, 40, undefined, false);
  assert.ok(standing(h), 'not finished in 40 days, with other builders free');
  assert.equal(h.landlord, o.id, `the owner had ${o.money.toFixed(0)} coins and lost the house`);
});

test('whoever has a house built keeps it while the builders are busy elsewhere', () => {
  const T = yard('queue'), o = rich(T), h = site(T, o, 1);
  work(T, 30, () => { for (const s of T.world.byType.workshop) s.site = 0; }, false);
  assert.equal(h.landlord, o.id, `the owner has ${o.money.toFixed(0)} coins and lost the house before anybody lifted a hand`);
});

test('houses that call for a lost craft do not stop all other building', () => {
  const T = yard('lost'), H = [0, 1, 2].map(() => site(T, null, 2));
  for (const p of T.people) p.arts &= ~KILN;
  const n = T.world.buildings.length;
  work(T, 10 * YEAR, () => { T.treasury = 50000; commission(T); }, false);
  assert.ok(H.some((h) => !h.work) || T.world.buildings.length > n, 'ten years, a full treasury, and nothing finished or begun');
});

for (const [what, wear] of [['is given up', 0.5], ['falls in half mended', 0.996]] as const) test(`goods paid for and carted to a house that ${what} are not lost`, () => {
  const T = yard('given'), o = rich(T, 5000), h = T.world.byType.house.find((x) => x.residents.length)!;
  h.landlord = o.id; h.made = 1; h.wear = wear; h.work = order('again', 1);
  work(T, 1);
  assert.ok(h.work!.come > 0, 'nothing was carted in');
  o.money = 0;
  for (let i = 0; i < 40; i++) morning(T); // which checks the books
});

test('somebody with plenty of money and a thatched house of their own has it built better', () => {
  const T = yard('better'), o = rich(T), h = T.home(o)!;
  h.landlord = o.id; h.made = 0;
  work(T, 15 * YEAR, () => { o.money = 20000; }, false);
  assert.ok(h.made! > 0, '15 years, 20,000 coins, builders who can frame a house, and still thatch');
});

// ---------------------------------------------------------------- what keeping a town up costs
test('when the record begins nothing in use is overdue for repair', () => {
  for (const seed of ['rook', 'wren', 'lark']) for (const T of make(seed, 3, 90).towns) for (const b of T.world.buildings) {
    if (b.wear !== undefined && (b.type !== 'house' || b.residents.length)) assert.ok(b.wear <= 0.3 + 1e-9, `${b.name}: ${b.wear}`);
  }
});

test('nobody has an empty house mended, however rich', () => {
  const T = yard('nobody'), o = rich(T), h = empty(T);
  h.landlord = o.id; h.made = 0; h.wear = 0.4;
  work(T, 12 * YEAR, () => { o.money = 20000; assert.ok(!h.work, 'builders at a house nobody lives in'); });
  assert.ok(h.ruin || h.gone, 'still standing after twelve years');
});

test('a job with one day left gets one builder', () => {
  const T = yard('crew'), o = rich(T), h = site(T, o, 1);
  T.world.byType.workshop.forEach((s) => { assert.ok(s.employees.length >= 3); });
  work(T, 1);
  assert.ok(h.work!.crew.length > 1, 'a whole house, and one builder');
  h.work!.left = 0.9;
  h.work!.come = h.work!.goods;
  morning(T, false);
  assert.equal(h.work!.crew.length, 1);
});

test('no goods appear or vanish when the shelves are bare, or when the kiln is lost half way', () => {
  { // a hut goes on without nails
    const T = yard('bare'), h = site(T, rich(T), 0), shelves = [...T.world.byType.workshop, ...T.world.byType.market];
    for (const s of shelves) s.stockGoods = 0;
    shelves[0].stockGoods = 1;
    let bare = false;
    for (let i = 0; i < 40 && h.work; i++) { morning(T); bare ||= !!h.work?.bare; if (h.work?.go) for (const _ of h.work.crew) toil(h, 1, 1); }
    assert.ok(bare && !h.work, 'it should have gone up without nails');
  }
  { // brick, and nobody left who can burn it
    const T = yard('lost');
    for (const s of T.world.byType.workshop) for (const id of s.employees) T.people[id].arts |= KILN;
    const h = site(T, rich(T), 2);
    work(T, 2);
    for (const p of T.people) p.arts &= ~KILN;
    // everything not yet built in: on the shelves, and lying beside the site
    const loose = () => sum(T.world.buildings, (b) => b.stockGoods + (b.work ? b.work.come - Math.min(b.work.come, b.work.goods * (1 - b.work.left / b.work.all)) : 0));
    for (let i = 0; i < 60 && h.work!.to === 2; i++) { const was = loose(); morning(T, false); assert.ok(Math.abs(loose() - was) < 1e-6, `${(loose() - was).toFixed(2)} goods`); }
    assert.equal(h.work!.to, 1, 'it should go on in timber');
    work(T, 60);
    assert.ok(h.made === 1 && !h.work, 'and be finished');
  }
});

test('a family on its plot builds for itself when there is no builder to be had', () => {
  const T = yard('camp'), o = T.living.find((p) => p.married && T.age(p) > 20 && T.age(p) < 50)!;
  for (const s of T.world.byType.workshop) { for (const id of s.employees) T.people[id].sick = { name: 'x', sev: 0.1, until: 1e9 } as never; }
  const h = site(T, o, 0);
  h.work!.home = true;
  o.money = 9000;
  for (const id of T.world.buildings[o.homeId].residents.slice()) if (T.people[id] === o || T.people[id].id === o.partnerId || o.children.includes(id)) T.setHome(T.people[id], h);
  for (let i = 0; i < 60 && h.work; i++) morning(T, false);
  assert.ok(!h.work, 'still camping after sixty days');
});

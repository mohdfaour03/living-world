// What a house does for those who live in it, and what must hold in every world where it does. Run with: npm test
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Person } from '../src/sim/types.ts';
import { HOME, HOME_PAR, crowded, draught, firstIll, shelter } from '../src/sim/home.ts';
import { WORKS } from '../src/sim/works.ts';
import { TOOLS } from '../src/sim/tools.ts';
import { remember, without } from '../src/sim/rules.ts';
import { CARE, feed, lacking, portion, purse } from '../src/sim/care.ts';

const DAY = 144, YEAR = 48, back = remember();
afterEach(back);
const make = (seed: string, towns = 1, population = 90) => new Realm({ seed, towns, population });
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const off = (r: Record<string, unknown>) => { for (const k in r) if (typeof r[k] === 'boolean') r[k] = false; };
type Inside = Simulation & { chill(p: Person, age: number): number; squalor(): number };
/** The first day of a winter, and somebody of this age, well and with half the comfort there is to be had. */
function inWinter(T: Simulation, age: number): Person {
  while (T.season !== 3) T.tick += DAY;
  const p = T.living.find((q) => q.homeId >= 0)!;
  p.birthDay = T.day - age * YEAR;
  p.health = 1; p.comfort = 0.5; p.starving = false;
  return p;
}
const chill = (T: Simulation, p: Person) => (T as Inside).chill(p, T.age(p));

test('with every rule off, this one too, the world is the one from before anything had to be built', () => {
  without();
  const R = make('rook', 2, 60), h = createHash('sha1');
  for (let d = 0; d < YEAR; d++) { days(R, 1); if (d % 12 === 11) for (const T of R.towns) for (const p of T.living) h.update(`${p.key},${p.hunger},${p.money},${p.mood},${p.health},${p.homeId},${p.jobId};`); }
  assert.equal(h.digest('hex').slice(0, 16), 'c9f2b14f0a5db3c1'); // the record in works.test.ts
});

test('the homes of the first day are the measure: living in them makes nobody healthier or sicker', () => {
  let n = 0, s = 0;
  for (const seed of ['fen', 'gorse', 'hazel', 'ivy', 'juniper']) for (const T of make(seed, 5, 120).towns) for (const p of T.living) { n++; s += draught(T.home(p)!); }
  // if this fails, the way houses are handed out on the first day has changed, and HOME_PAR has to be worked out again from it
  assert.ok(Math.abs(s / n - HOME_PAR) < 0.03, `${(s / n).toFixed(3)} on the first day, ${HOME_PAR} in the rule`);
});

test('a house keeps out less of the cold the more it is worn, and a mended one keeps it out again', () => {
  const T = make('sorrel').towns[0], p = inWinter(T, 70), h = T.home(p)!;
  for (const made of [0, 1, 2]) {
    let was = 0;
    h.made = made;
    for (const wear of [0, 0.2, 0.4, 0.6, 0.8, 0.9]) { h.wear = wear; const c = chill(T, p); assert.ok(c > was, `kind ${made}, wear ${wear}`); was = c; }
    h.wear = 0;
    assert.ok(chill(T, p) < was);
  }
  h.made = 0; h.wear = 1;
  assert.equal(draught(h), 1);
  h.made = 1; h.wear = 0;
  assert.equal(draught(h), 0);
  h.work = { is: 'new', to: 1, all: 20, left: 5, goods: 12, come: 12, by: -1, crew: [], done: 0, go: false, wait: 0 };
  assert.equal(draught(h), 1, 'half a house keeps nothing out');
});

test('between the best home and the worst lie 0.1 to 0.2 for the old, less for the young, and nothing outside winter', () => {
  const T = make('sorrel').towns[0];
  const gap = (p: Person) => { const h = T.home(p)!; h.made = 1; h.wear = 1; const c = chill(T, p); h.wear = 0; return c - chill(T, p); };
  const old = gap(inWinter(T, 70)), young = gap(inWinter(T, 30));
  assert.ok(old > 0.1 && old < 0.2, `the old: ${old.toFixed(3)}`);
  assert.ok(young > 0 && young < old / 2, `at thirty: ${young.toFixed(3)}`);
  const p = inWinter(T, 30);
  p.health = 0.4;
  assert.ok(gap(p) > young * 2, 'the ill feel it more');
  p.health = 1;
  T.tick += 12 * DAY;
  assert.notEqual(T.season, 3);
  assert.equal(gap(p), 0);
});

test('without a roof, without wear or with the switch off, the cold is what it was', () => {
  const T = make('sorrel').towns[0], p = inWinter(T, 70), h = T.home(p)!;
  h.made = 1; h.wear = 0.9;
  const plain = 1 + 0.3 + 0.5 * 0.25;
  assert.ok(chill(T, p) > plain);
  HOME.warm = false;
  assert.equal(chill(T, p), plain);
  HOME.warm = true; WORKS.wear = false;
  assert.equal(chill(T, p), plain);
  WORKS.wear = true;
  T.setHome(p, null);
  assert.equal(shelter(T, p), 1);
  assert.equal(chill(T, p), 1 + (0.3 + 0.5 * 0.25 + 0.6));
});

/** Ten people share the first house, and nobody else lives more than six to one. */
function cram(T: Simulation): Person[] {
  const h = T.world.byType.house.find((x) => x.residents.length)!;
  for (const p of T.living.filter((q) => q.homeId !== h.id).slice(0, 10 - h.residents.length)) T.setHome(p, h);
  return h.residents.map((id) => T.people[id]);
}

test('an outbreak begins with people in a crowded home half as often again as with others', () => {
  const T = make('tansy').towns[0], full = cram(T);
  assert.deepEqual(T.living.filter((p) => crowded(T, p)).map((p) => p.id).sort(), full.map((p) => p.id).sort());
  const N = 40000, n = T.living.length, seen = new Map<number, number>();
  const share = () => { seen.clear(); for (let i = 0; i < N; i++) { const id = firstIll(T).id; seen.set(id, (seen.get(id) ?? 0) + 1); } return full.reduce((a, p) => a + (seen.get(p.id) ?? 0), 0) / N; };
  for (const [near, times] of [[1, 1.5], [2, 2], [0.5, 1.25], [0, 1]]) {
    HOME.near = near;
    const got = share(), want = (times * full.length) / (n + (times - 1) * full.length);
    assert.ok(Math.abs(got - want) < 0.01, `${times} times: ${got.toFixed(3)} and not ${want.toFixed(3)}`);
    assert.equal(seen.size, n, 'everybody can be the first');
  }
});

test('where no home is crowded, or with the switch off, the first to fall ill are drawn exactly as before', () => {
  const T = make('tansy').towns[0], draws = (f: () => Person) => { T.rng.state = 12345; const a = Array.from({ length: 200 }, () => f().id); return [...a, T.rng.state]; };
  assert.ok(!T.living.some((p) => crowded(T, p)));
  const before = draws(() => T.rng.pick(T.living));
  assert.deepEqual(draws(() => firstIll(T)), before);
  cram(T);
  assert.notDeepEqual(draws(() => firstIll(T)), before);
  HOME.crowd = false;
  assert.deepEqual(draws(() => firstIll(T)), before);
});

const hooked = readFileSync(new URL('../src/sim/sim.ts', import.meta.url), 'utf8').includes('firstIll(this)');
test('an outbreak nobody started by hand asks who is crowded', { skip: hooked ? false : 'startOutbreak() does not call firstIll() yet' }, () => {
  const T = make('tansy').towns[0], n = T.living.length, full = new Set(cram(T));
  HOME.near = 1000; // so strongly that chance cannot hide it
  let sick = 0, inside = 0;
  for (let k = 0; k < 20; k++) {
    for (const p of T.living) { p.caught = 0; p.sick = null; p.immuneUntil = -1; }
    T.outbreak = null;
    T.startOutbreak();
    for (const p of T.living) if (p.sick) { sick++; if (full.has(p)) inside++; }
  }
  assert.ok(sick >= 20 && inside / sick > 0.9, `${inside} of ${sick}, where chance alone gives ${(10 / n).toFixed(2)}`);
});

test('one table: what is in the house is shared by those who are hungry, and nobody takes a whole meal from a cupboard with less', () => {
  const R = make('linden'); days(R, 2);
  const T = R.towns[0], home = T.world.byType.house.find((h) => h.residents.length >= 3 && h.residents.every((i) => !T.people[i].away))!, P = home.residents.map((i) => T.people[i]), [a, b, c] = P;
  for (const p of P) { p.hunger = 0.9; p.birthDay = T.day - 30 * YEAR; }
  a.hunger = b.hunger = c.hunger = 0.2; c.birthDay = T.day - 4.9 * YEAR; // and 0.55 of a meal for the smallest
  home.food = 1.25;
  const share = portion(T, a, home);
  assert.ok(Math.abs(share - 1.25 / 2.55) < 1e-9, `${share}`);
  assert.ok(Math.abs(lacking(T, home)) < 1e-9, 'there is enough here for the child alone');
  home.food -= share; a.hunger += 0.55 * share;
  assert.equal(portion(T, a, home), 0, 'whoever has had their part does not get another');
  assert.ok(Math.abs(portion(T, b, home) - share) < 1e-9, 'and the others still find theirs');
  home.food = 0;
  assert.equal(portion(T, a, home), 0);
  assert.ok(lacking(T, home) > 0.5, 'and now there is not');
  home.food = 50;
  assert.equal(portion(T, a, home), 1);
  CARE.table = false; home.food = 0.9;
  assert.equal(portion(T, a, home), 0, 'the old rule: a whole meal or none');
});

test('with little in the house the small child is fed too', () => {
  const eaten = (table: boolean) => {
    CARE.table = table;
    const R = make('linden'); days(R, 2);
    const T = R.towns[0], home = T.world.byType.house.find((h) => h.residents.length >= 3)!, c = T.people[home.residents[0]];
    c.birthDay = T.day - 4 * YEAR; c.hunger = 0.1; home.food = 0.4; // less than the half meal it needs
    home.occupants = [...home.residents];
    feed(T, c, home, 4);
    return c.hunger - 0.1;
  };
  assert.equal(eaten(false), 0);
  assert.ok(eaten(true) > 0.02);
});

test('what a child was given buys bread for the house, and no coin is lost on the way', () => {
  const day = (on: boolean) => {
    CARE.purse = on;
    const R = make('linden'); days(R, 2);
    while (R.tick % DAY !== 48) R.step();
    const T = R.towns[0], home = T.world.byType.house.find((h) => h.residents.filter((id) => T.age(T.people[id]) >= 16).length >= 2 && h.residents.length >= 3)!;
    const P = home.residents.map((id) => T.people[id]), c = P.sort((a, b) => T.age(a) - T.age(b))[0];
    for (const p of P) { p.money = 0; p.pack = 0; p.jobId = -1; p.hunger = 0.4; }
    c.birthDay = T.day - 7 * YEAR; c.money = 40; home.food = 0; T.params.welfare = 0;
    for (const m of T.world.byType.market) m.stockFood = 500;
    assert.equal(purse(T, P[P.length - 1], home), on ? 40 : 0);
    let bought = 0;
    const log = T.log.bind(T);
    T.log = (p, k, e) => { if (k === 'bought' && P.includes(p)) bought += e!.m!; return log(p, k, e); };
    for (let i = 0; i < 60; i++) R.step();
    return { bought, left: c.money };
  };
  const now = day(true), before = day(false);
  assert.ok(now.bought > 0 && now.left < 40, `${now.bought} spent, ${now.left} left`);
  assert.ok(before.left >= 40, 'the old rule: it stays in the pocket');
});

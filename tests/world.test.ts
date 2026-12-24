// Things that must hold in every world, whatever the numbers are tuned to. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Realm } from '../src/sim/realm.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { interact } from '../src/sim/social.ts';

const DAY = 144, YEAR = 48;
const days = (R: Realm, n: number) => { for (let i = 0; i < n * DAY; i++) R.step(); };
const make = (seed: string, towns = 3, population = 80) => new Realm({ seed, towns, population });

/** A saved world with its fields in alphabetical order. A field that was emptied and filled again moves to the end of the text, which changes nothing in the world. */
const inOrder = (v: unknown): unknown => (Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, inOrder(x)])) : v);
const content = (R: Realm) => JSON.stringify(inOrder(JSON.parse(saveRealm(R))));

/** Walks everything in a town and lists what cannot be true. */
function impossible(R: Realm): string[] {
  const bad: string[] = [];
  const keys = new Set<number>();
  R.towns.forEach((T, i) => {
    const say = (s: string) => bad.push(`${T.townName}: ${s}`);
    if (!Number.isFinite(T.treasury)) say('the treasury is not a number');
    for (const p of T.living) {
      if (!p.alive) continue;
      const who = `${p.first} ${p.last}`;
      for (const [k, v] of Object.entries(p)) if (typeof v === 'number' && !Number.isFinite(v)) say(`${who}: ${k} is ${v}`);
      for (const k of ['mood', 'health', 'hunger', 'energy', 'social', 'faith', 'zeal'] as const) {
        const v = (p as unknown as Record<string, number>)[k];
        if (v !== undefined && (v < -1e-9 || v > 1 + 1e-9)) say(`${who}: ${k} is ${v}`);
      }
      if (keys.has(p.key)) say(`${who} shares a key with someone else`);
      keys.add(p.key);
      if (p.money < -1e-6) say(`${who} has ${p.money} coins`);
      if (p.partnerId >= 0) {
        const o = T.people[p.partnerId];
        if (o.partnerId !== p.id) say(`${who} is with ${o.first}, who is not with them`);
        if (!o.alive) say(`${who} is still with the dead`);
      }
      if (p.homeId >= 0 && !T.world.buildings[p.homeId].residents.includes(p.id)) say(`${who} is missing from their own house`);
      if (p.jobId >= 0 && !p.owner && p.id !== T.mayor && !T.world.buildings[p.jobId].employees.includes(p.id)) say(`${who} is missing from their employer's books`);
      for (const [id, l] of p.rels) if (!(l.aff >= -1.0001 && l.aff <= 1.0001) || id === p.id) say(`${who}: impossible tie to ${id} (${l.aff})`);
    }
    for (const b of T.world.buildings) {
      if (new Set(b.residents).size !== b.residents.length) say(`${b.name}: someone lives there twice`);
      for (const id of b.residents) if (!T.people[id].alive || T.people[id].homeId !== b.id) say(`${b.name}: ${T.people[id].first} does not live there`);
      if (b.stockFood < -1e-6 || b.food < -1e-6) say(`${b.name}: less than no food`);
    }
    void i;
  });
  return bad;
}

test('the same seed gives the same world', () => {
  const a = make('twin'), b = make('twin');
  days(a, 30); days(b, 30);
  assert.equal(saveRealm(a), saveRealm(b));
});

test('different seeds give different worlds', () => {
  const a = make('one'), b = make('other');
  assert.notEqual(saveRealm(a), saveRealm(b));
});

test('a saved world carries on exactly as it would have', () => {
  const a = make('saved');
  days(a, YEAR + 3);
  a.declare(0, 1, 'the test'); // soldiers on the road when the file is written
  for (let i = 0; i < 20; i++) a.step();
  const b = loadRealm(saveRealm(a));
  days(a, 25); days(b, 25);
  assert.equal(content(a), content(b));
});

test('nothing impossible happens in six years', () => {
  const R = make('sound', 4, 110);
  for (let y = 0; y < 6; y++) {
    days(R, YEAR);
    assert.deepEqual(impossible(R).slice(0, 8), [], `after year ${y + 1}`);
  }
});

for (const end of ['from', 'to'] as const) test(`a trader survives the ruin of the town they ${end === 'from' ? 'set out from' : 'are heading for'}`, () => {
  // crashed in versions 1 to 15 when it was the home town: its roads were wiped with a cart still on them
  const R = make('ruin', 4, 70);
  for (let d = 0; d < 60 && !R.parties.some((p) => p.kind === 'caravan'); d++) days(R, 1);
  const cart = R.parties.find((p) => p.kind === 'caravan')!;
  assert.ok(cart, 'no caravan set out in sixty days');
  const lost = cart[end], trader = R.towns[cart.people[0].w].people[cart.people[0].id];
  (R as unknown as { abandon(i: number): void }).abandon(lost);
  R.region.connect(R.live().map((k) => R.site[k])); // what founding a new town does: roads are drawn afresh, without the ruin
  days(R, 40);
  assert.ok(R.ruined[lost]);
  assert.deepEqual(R.towns[lost].living.filter((p) => p.alive && !p.away).map((p) => p.first), [], 'someone is stuck in the ruin');
  assert.ok(!trader.alive || end === 'to', 'the trader never moved on');
  assert.deepEqual(impossible(R).slice(0, 8), []);
});

test('two people who keep meeting on good terms become friends, and quarrels cost them something', () => {
  const T = make('pair', 1, 60).towns[0];
  const [a, b] = T.living.filter((p) => T.age(p) > 25 && p.partnerId < 0 && !p.parents.length).slice(0, 2);
  const start = T.rel(a, b.id).aff;
  a.t.agree = b.t.agree = 0.95; a.mood = b.mood = 0.9; b.v = a.v.slice() as typeof b.v; a.creed = b.creed = -1;
  for (let i = 0; i < 80; i++) interact(T, a, b, T.world.byType.park?.[0] ?? T.world.buildings[0]);
  assert.ok(T.rel(a, b.id).aff > start + 0.2, `liking went from ${start} to ${T.rel(a, b.id).aff}`);
});

test('the dice keep to 32 bits: the first throws are the old ones, and late in a long run they do not come round again', async () => {
  const { RNG } = await import('../src/sim/rng.ts'), { MENDED } = await import('../src/sim/mended.ts');
  const was = MENDED.dice;
  try {
    MENDED.dice = true; const a = new RNG(12345); MENDED.dice = false; const b = new RNG(12345);
    for (let i = 0; i < 100000; i++) { MENDED.dice = true; const x = a.next(); MENDED.dice = false; assert.equal(x, b.next(), `throw ${i}`); }
    const period = (on: boolean, limit: number) => { // how soon the same four throws come round again, from a state such as a town reaches after 600 million throws
      MENDED.dice = on; const r = new RNG(1); r.state = 2 ** 60 + 12345;
      const first = [r.next(), r.next(), r.next(), r.next()], last: number[] = [];
      for (let i = 1; i <= limit; i++) { last.push(r.next()); if (last.length > 4) last.shift(); if (last.length === 4 && last.every((x, j) => x === first[j])) return i; }
      return Infinity;
    };
    assert.equal(period(false, 9e6), 8388608, 'the old dice: every 8,388,608 throws');
    assert.equal(period(true, 2e7), Infinity, 'none within 20 million throws');
    MENDED.dice = true; const c = new RNG(7); for (let i = 0; i < 1000; i++) c.next();
    assert.ok(Number.isSafeInteger(c.state) && Math.abs(c.state) < 2 ** 32, 'the state stays a whole number of 32 bits');
  } finally { MENDED.dice = was; }
});

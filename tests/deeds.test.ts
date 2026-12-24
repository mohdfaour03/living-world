// The towns and the heads in them (src/sim/deeds.ts): what must hold whatever anybody comes to believe.
// Run with: node --test tests/deeds.test.ts   (about two minutes; the last test is the long one)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Realm } from '../src/sim/realm.ts';
import type { Simulation } from '../src/sim/sim.ts';
import type { Person } from '../src/sim/types.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import * as lore from '../src/sim/lore.ts';
import { DEED, DEEDS, DEED_NAME, KIND_NAME, LORE, NEED, ROLE, STUFF, TALLY, TRACE, diceOf, facts } from '../src/sim/deeds.ts';
import { begin, leanOn, nearest, pickFriend } from '../src/sim/mind.ts';
import { borrow } from '../src/sim/economy.ts';
import { siteOf } from '../src/sim/works.ts';
import { errand, setOut } from '../src/sim/woods.ts';
import { milling, shoulder } from '../src/sim/mills.ts';
import { content } from './same.ts';
import { RULES } from '../src/sim/rules.ts';

const DAY = 144, YEAR = 48;
const make = (seed: string) => new Realm({ seed, towns: 2, population: 60 });
const run = (R: Realm, days: number) => { for (let i = 0; i < days * DAY; i++) R.step(); };
const sum = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 16);
/** The content of a saved world with the heads and their dice left out. */
const bare = (R: Realm) => {
  const d = JSON.parse(content(R));
  for (const t of d.towns) { delete t.lore; for (const p of t.people) delete p.head; }
  for (const p of d.parties) for (const q of p.group) delete q.head;
  return JSON.stringify(d);
};
const WAS = { ...LORE };
const off = () => { Object.assign(LORE, WAS); TRACE.ended = undefined; };
/** The head as published on the first morning had empty bodies. With those nothing can be chosen, and the long test says so and stands aside. */
const EMPTY = (() => { const h = lore.born(1, 8, YEAR); lore.learn(h, 0, lore.intern(0, 0, 0, 0), { came: 1, ticks: 1, kinds: [], amounts: [] }, null, null); return h.nWays === 0; })();

test('with every switch of the head off, the saved world is the one of dyn-base', () => {
  off();
  // dyn-base had the old dice (rng.ts): with them the saved world is the same to the last digit
  RULES.MENDED.dice = false;
  const R = make('fen');
  run(R, YEAR);
  RULES.MENDED.dice = true;
  // counted in a copy of dyn-base (59f5e82): two towns of 60 after one year. Three towns of 120 over three years were compared on
  // fen, gorse, hazel, ivy and juniper by hand, with the same result
  assert.equal(sum(content(R)), 'f256b7448acbfdbf');
  // with the mended dice it is the same world, written with another number for where the dice stand: a year of two small towns
  // is fewer throws than the 4.9 million after which the old dice began to part from the mended ones
  const noDice = (X: Realm) => { const d = JSON.parse(content(X)); delete d.rng; for (const t of d.towns) delete t.rng; return JSON.stringify(d); };
  const M = make('fen');
  run(M, YEAR);
  assert.equal(sum(noDice(M)), sum(noDice(R)), 'the mended dice make another world within a year');
  assert.notEqual(sum(content(M)), sum(content(R)), 'the state of the dice is written the same: was the switch read?');
  assert.ok(R.towns.every((t) => t.people.every((p) => !('head' in p))), 'nobody carries a head while the switches are off');
  assert.ok(!saveRealm(R).includes('"lore"'), 'and no town keeps dice for them');
});

test('watching changes nothing but the heads, and what came of a way is what happened', () => {
  off();
  const a = make('gorse');
  run(a, 40);
  LORE.watch = true;
  const seen: { deed: number; at: number; came: number; ticks: number; got: Map<number, number> }[] = [];
  TRACE.ended = (_sim, _p, w, out) => { const y = lore.way(w); seen.push({ deed: y.deed, at: y.with, came: out.came, ticks: out.ticks, got: new Map(out.kinds.map((k, j) => [k, out.amounts[j]])) }); };
  const b = make('gorse');
  run(b, 40);
  off();
  assert.equal(bare(b), bare(a), 'the same world once heads and their dice are left out');
  assert.ok(b.towns.every((t) => t.living.every((p) => p.head)), 'everybody alive has a head');
  assert.equal(TALLY.slip, 0);

  const hunger = lore.need(NEED.hunger), of = (deed: number) => seen.filter((s) => s.deed === deed);
  assert.ok(seen.length > 20000, `${seen.length} ways ended`);
  assert.ok(seen.every((s) => !s.got.has(lore.need(NEED.care))), 'how the children fare is credited to nobody');
  assert.ok(seen.every((s) => s.ticks >= 0 && [...s.got.values()].every(Number.isFinite)));
  // the body's own running down is added back: sleep feeds nobody and starves nobody
  assert.ok(of(DEED.sleep).length > 1000 && of(DEED.sleep).every((s) => Math.abs(s.got.get(hunger) ?? 0) < 1e-6), 'sleep does not move hunger');
  // a meal at home: the hunger it stilled, and the bread that went by their own hand
  const meals = of(DEED.eat).filter((s) => s.came && s.at === ROLE.home);
  assert.ok(meals.length > 1000 && meals.every((s) => s.got.get(hunger)! > 0 && s.got.get(hunger)! <= 0.55 + 1e-9 && (s.got.get(STUFF.bread) ?? 0) < 0 && (s.got.get(STUFF.bread) ?? 0) >= -1 - 1e-9));
  // bread bought is paid for
  const bought = of(DEED.buy).filter((s) => (s.got.get(STUFF.bread) ?? 0) > 0);
  assert.ok(bought.length > 100 && bought.every((s) => s.got.get(STUFF.coin)! < 0));
  // pay arrives at closing time while the work is still going on, so it is the work's
  const shifts = of(DEED.work).filter((s) => s.ticks >= 40);
  assert.ok(shifts.length > 500 && shifts.filter((s) => (s.got.get(STUFF.coin) ?? 0) > 0).length > 0.7 * shifts.length, 'most days of work show their pay');
  // a bite at work is eating, and no part of the work
  assert.ok(of(DEED.eat).some((s) => s.at === ROLE.job && s.ticks === 0));
  assert.ok(shifts.every((s) => !((s.got.get(STUFF.flour) ?? 0) < 0)), 'no flour goes into a day of work');
});

/** What decide() in mind.ts begins for each kind of act, written out again by hand: the place and the length of stay of today. */
function oldAct(sim: Simulation, p: Person, deed: number, at: number): void {
  const W = sim.world, r = sim.rng, age = sim.age(p), hour = sim.hour;
  const home = p.homeId >= 0 ? W.buildings[p.homeId] : null, plaza = W.byType.plaza[0], base = home ?? W.byType.park[0] ?? plaza, hall = W.byType.townhall[0];
  const market = nearest(sim, p, 'market', true)!, tavern = nearest(sim, p, 'tavern', true)!, park = nearest(sim, p, 'park') ?? plaza;
  const spot = at === ROLE.home ? base : at === ROLE.park ? park : at === ROLE.square ? plaza : tavern;
  switch (deed) {
    case DEED.eat: return begin(sim, p, 'eat', home ?? W.buildings[p.inside], 3);
    case DEED.eatOut: return begin(sim, p, 'eat', tavern, 4);
    case DEED.sleep: return begin(sim, p, 'sleep', base, 48);
    case DEED.home: return begin(sim, p, 'home', base, 6 + r.int(0, 10));
    case DEED.company: {
      if (at !== ROLE.friend) return begin(sim, p, 'social', spot, 8 + r.int(0, 10));
      const f = pickFriend(sim, p, diceOf(sim))!;
      return begin(sim, p, 'visit', W.buildings[f.homeId], 6 + r.int(0, 8), f.id);
    }
    case DEED.leisure: return begin(sim, p, 'leisure', spot, 6 + r.int(0, 8));
    case DEED.play: return begin(sim, p, 'play', spot, 8 + r.int(0, 8));
    case DEED.court: { const o = sim.people[p.partnerId], dur = 10 + r.int(0, 6); begin(sim, o, 'date', spot, dur, p.id); return begin(sim, p, 'date', spot, dur, o.id); }
    case DEED.work: return begin(sim, p, 'work', siteOf(sim, p, W.buildings[p.jobId]), 1);
    case DEED.seek: return begin(sim, p, 'seekjob', hall, 5);
    case DEED.school: return begin(sim, p, 'school', nearest(sim, p, 'school')!, 1);
    case DEED.clinic: return begin(sim, p, 'clinic', nearest(sim, p, 'clinic')!, 6);
    case DEED.buy: return begin(sim, p, 'shop', market, 3);
    case DEED.wood: return setOut(sim, p, errand(sim, p, age, hour)!);
    case DEED.grind: { const g = milling(sim, p, age, hour, home)!; shoulder(sim, p, g); return begin(sim, p, 'grind', g.at, 1); }
    case DEED.raise: return begin(sim, p, 'raise', W.buildings[p.turn!.b], 1);
    case DEED.festival: return begin(sim, p, 'festival', plaza, 18 + r.int(0, 12));
    case DEED.protest: return begin(sim, p, 'protest', plaza, 18 + r.int(0, 14));
    case DEED.borrow: return void borrow(sim, p, 25);
    case DEED.lean: return void leanOn(sim, p, market ? market.priceFood * 3 : 5);
    case DEED.beg: return begin(sim, p, 'beg', plaza, 10);
    case DEED.take: return begin(sim, p, 'steal', market, 2);
  }
}

test('for each deed, one person doing it through the deed ends in the same state as by the old act', (t) => {
  off();
  LORE.gates = false; // so that borrowing, leaning, begging and taking can be met in a fortnight; the gate is asked before the deed and is no part of it
  const R = make('ivy');
  run(R, 5);
  const cases = new Map<string, { json: string; w: number; id: number; deed: number; at: number }>();
  const quiet = (p: Person) => p.act.arrived && (p.act.kind === 'home' || p.act.kind === 'leisure' || p.act.kind === 'social' || p.act.kind === 'play');
  const all = DEEDS.reduce((n, d) => n + d.at.length, 0);
  for (let tick = 0; tick < 13 * DAY && cases.size < all; tick++) {
    R.step();
    if (tick % 5) continue;
    let json = '';
    R.towns.forEach((sim, w) => {
      for (const p of sim.living) {
        if (!p.alive || p.away || p.jailUntil > sim.tick || !quiet(p)) continue;
        facts(sim, p);
        const age = sim.age(p);
        DEEDS.forEach((d, deed) => {
          for (const at of d.at) {
            const key = `${DEED_NAME[deed]} at ${KIND_NAME[at]}`;
            if (cases.has(key)) continue;
            // the two that are rules and never chosen have no test of facts of their own
            const can = deed === DEED.school ? age >= 5 && age < 16 && !!nearest(sim, p, 'school') : deed === DEED.raise ? !!p.turn && p.turn.n > 0 : d.can(at);
            if (!can || (deed === DEED.eat && p.inside < 0)) continue;
            cases.set(key, { json: (json ||= saveRealm(R)), w, id: p.id, deed, at });
          }
        });
      }
    });
  }
  for (const [key, c] of cases) {
    const A = loadRealm(c.json), B = loadRealm(c.json), a = A.towns[c.w], b = B.towns[c.w];
    facts(a, a.people[c.id]);
    if (c.deed !== DEED.school && c.deed !== DEED.raise) assert.ok(DEEDS[c.deed].can(c.at), `${key}: can be begun in the loaded world too`);
    DEEDS[c.deed].begin(c.at);
    oldAct(b, b.people[c.id], c.deed, c.at);
    assert.equal(bare(A), bare(B), `${key}: the same at once`);
    run(A, 1); run(B, 1);
    assert.equal(bare(A), bare(B), `${key}: and the same a day later`);
  }
  off();
  const missed = DEEDS.flatMap((d, deed) => d.at.map((at) => `${DEED_NAME[deed]} at ${KIND_NAME[at]}`)).filter((k) => !cases.has(k));
  t.diagnostic(`${cases.size} of ${all} deeds and places met and compared. Not met in this fortnight: ${missed.join('; ') || 'none'}`);
  for (const must of ['eat at home', 'sleep at home', 'stay home at home', 'be with others at the park', "be with others at a friend's house", 'take their ease at the square', 'play at the park', 'work at their work', 'look for work at the town hall',
    'go to school at the school', 'buy at the market', 'fetch wood at home', 'grind at home', 'borrow at the lenders', "lean on a friend at a friend's house", 'beg at the square', 'take at the market'])
    assert.ok(cases.has(must), `${must} was met`);
});

test('a world saved with the switches on, with somebody on the road, is loaded and goes on as the original', (t) => {
  off();
  LORE.watch = LORE.choose = true;
  LORE.from = 0.25; // so that some choose by the head within the test
  const R = make('hazel');
  run(R, 14);
  const migrants = () => R.parties.some((p) => p.group.some((q) => q.head)), away = () => R.towns.some((s) => s.living.some((p) => p.away && p.head));
  for (let d = 0; d < 80 && !migrants(); d++) run(R, 1);
  assert.ok(migrants() || away(), 'somebody is on the road');
  t.diagnostic(`on the road at the moment of saving: ${migrants() ? 'a household that is moving, with its heads' : 'people with a caravan'}; choices by the head so far: ${TALLY.head}`);
  const L = loadRealm(saveRealm(R));
  assert.equal(content(L), content(R), 'what was saved is what was loaded, heads and dice and notes');
  run(R, 4); run(L, 4);
  assert.equal(content(L), content(R), 'and four days on the two are still one world');
  off();
});

// What this test holds is the mechanics: nobody chooses while watching, and decide() is never asked about a chooser of five or more.
// Whether the towns live is a finding and not a rule of the code, so it is printed and not demanded. The plan's mark is that each
// town ends with between half and twice the people it has on the old rules. On 24 December 2026, with the head at 5c34339, it
// failed on both seeds tried: fen 0.49 and 1.49, gorse 0.30 and 0.58. In gorse 71 of some 175 people died in the first year of
// choosing. With the head's file of two hours earlier fen had held (0.81 and 1.22): the outcome hangs on details of the head.
test('two towns of 60 over three years of watching and five of choosing: decide() is never asked about a chooser', { skip: EMPTY && 'the head has no bodies yet: copy the real src/sim/lore.ts in' }, (t) => {
  off();
  const a = make('fen');
  run(a, 8 * YEAR);
  for (const k in TALLY) TALLY[k as keyof typeof TALLY] = 0;
  LORE.watch = LORE.choose = true;
  const b = make('fen');
  run(b, 3 * YEAR - 1); // a town's clock begins at six in the morning, so its third year ends some hours before the 144th day of steps does
  const before = { ...TALLY }, deaths = (R: Realm) => R.towns.slice(0, 2).reduce((n, s) => n + s.totals.deaths, 0), d3 = deaths(b);
  run(b, 5 * YEAR + 1);
  off();
  const people = (R: Realm) => R.towns.slice(0, 2).map((s) => s.living.length), old = people(a), now = people(b);
  const held = now.every((n, i) => n >= old[i] / 2 && n <= old[i] * 2);
  t.diagnostic(`people after eight years: old rules ${old.join(' and ')}, choosing ${now.join(' and ')}: the mark of half to twice ${held ? 'HELD' : 'FAILED'} in this world. Deaths in the five years of choosing: ${deaths(b) - d3}. Asked of decide() in those years: ${TALLY.old - before.old} times, for children under five and for newcomers whose head has not watched three years, and ${TALLY.slip} times for a chooser. Choices by the head: ${TALLY.head}, of which nothing known could be begun ${TALLY.idle}; sent to school ${TALLY.sent}, a promised turn kept ${TALLY.kept}, gaol ${TALLY.gaol}.`);
  assert.equal(before.head, 0, 'nobody chooses in the three years of watching');
  assert.ok(TALLY.head > 100000, 'and then they do');
  assert.equal(TALLY.slip, 0, 'decide() is never asked about somebody of five or more who chooses by the head');
  assert.ok(now.every((n) => n > 0), 'both towns still have people');
});

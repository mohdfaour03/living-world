// Who marches when everybody is asked (src/sim/call.ts, docs/wars.md).
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { CALL, answer } from '../src/sim/call.ts';
import { needed } from '../src/sim/care.ts';
import { Realm } from '../src/sim/realm.ts';
import { RNG } from '../src/sim/rng.ts';

const WAS = { ...CALL };
afterEach(() => { Object.assign(CALL, WAS); });
const R = new Realm({ seed: 'call', towns: 2, population: 160 }), T = R.towns[0];
const pool = T.living.filter((p) => p.alive && !p.away && T.age(p) >= 18 && T.age(p) < 48);
const go = (line: number) => { CALL.line = line; return answer(T, pool, 1, true, new RNG(5)).map((p) => p.id); };

test('nobody is asked unless the switch is on', () => assert.equal(WAS.ask, false));

test('the more has to speak for going, the fewer go, and only those who were asked', () => {
  const n = [0.6, 0.9, 1.2, 1.5, 3].map((l) => go(l));
  for (let i = 1; i < n.length; i++) assert.ok(n[i].every((id) => n[i - 1].includes(id)), 'somebody went only because the line was higher');
  assert.ok(n[0].length > n[2].length && n[4].length === 0, n.map((x) => x.length).join(' '));
  assert.ok(n[0].every((id) => pool.some((p) => p.id === id)));
});

test('friends who go draw others after them, and never keep anybody at home', () => {
  CALL.mates = 0; const alone = go(0.9);
  CALL.mates = 1.2; const drawn = go(0.9);
  assert.ok(alone.every((id) => drawn.includes(id)) && drawn.length > alone.length, `${alone.length} alone, ${drawn.length} with friends`);
});

test('a grudge against that town brings people out, one against another town does not', () => {
  const plain = go(1.2), was = pool.map((p) => p.old);
  for (const p of pool) p.old = [[7, 1]];
  assert.deepEqual(go(1.2), plain);
  for (const p of pool) p.old = [[1, 1]];
  assert.ok(go(1.2).length > plain.length);
  pool.forEach((p, i) => { p.old = was[i]; });
});

test('whoever is the only one at home with a small child stays, however much speaks for going', () => {
  const all = go(-9), kept = pool.filter((p) => needed(T, p));
  assert.equal(all.length, pool.length - kept.length);
  assert.ok(kept.every((p) => !all.includes(p.id)));
});

test('an army is as large as the number who came, and what a town puts into a war is counted from it', () => {
  CALL.ask = true; CALL.line = -9;
  const w = R.declare(0, 1, 'a test')!, army = R.parties.find((p) => p.kind === 'army' && p.war === w.id)!;
  assert.ok(army.people.length > 20 && w.heat === 1, `${army?.people.length} came, heat ${w.heat}`);
  CALL.line = 99;
  const S = new Realm({ seed: 'call', towns: 2, population: 60 }), v = S.declare(0, 1, 'a test')!;
  assert.ok(v.end >= 0 && !v.battles.length, 'a war went on though nobody came');
});

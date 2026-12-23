// Two fingers on a map zoom and pan it; one finger is left to the map itself. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { pinch } from '../src/ui/pinch.ts';

/** A map with zoom levels from 1 to 4, and a log of what reached its own one-finger handlers. */
const make = (leads = true) => {
  const el = Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 10, top: 20 }) });
  const m = { z: 1, x: 0, y: 0, about: [0, 0], stops: 0, through: [] as boolean[], own: [] as string[], fire: (_t: string, _id: number, _x: number, _y: number, _o?: object) => {} };
  pinch(el as unknown as HTMLElement, {
    zoom: (x, y, f) => {
      const end = f > 1 ? m.z >= 4 : m.z <= 1;
      m.z = Math.min(4, Math.max(1, m.z * f));
      m.about = [x, y];
      return end;
    },
    pan: (dx, dy) => { m.x += dx; m.y += dy; },
    through: (_x, _y, inward) => { m.through.push(inward); return leads; },
    stop: () => { m.stops++; },
  });
  for (const t of ['pointerdown', 'pointermove', 'pointerup']) el.addEventListener(t, () => m.own.push(t.slice(7)));
  m.fire = (t, id, x, y, o = {}) => el.dispatchEvent(Object.assign(new Event('pointer' + t), { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', isPrimary: id === 1, ...o }));
  return m;
};

test('one finger and the mouse are left to the map', () => {
  const m = make();
  for (const [id, o] of [[1, {}], [9, { pointerType: 'mouse', isPrimary: true }]] as const) for (const t of ['down', 'move', 'up']) m.fire(t, id, 50, 50, o);
  assert.deepEqual(m.own, ['down', 'move', 'up', 'down', 'move', 'up']);
  assert.deepEqual([m.z, m.x, m.y, m.stops], [1, 0, 0, 0]);
});

test('spreading two fingers zooms in about the point between them, and lifting them is not a tap', () => {
  const m = make();
  m.fire('down', 1, 100, 100); m.fire('down', 2, 200, 100);
  m.fire('move', 1, 50, 100); m.fire('move', 2, 250, 100);
  assert.ok(Math.abs(m.z - 2) < 1e-9);
  assert.deepEqual(m.about, [140, 80]);
  assert.ok(Math.abs(m.x) < 1e-9);
  m.fire('up', 2, 250, 100);
  m.fire('move', 1, 60, 105); // the finger left behind pans
  assert.deepEqual([m.x, m.y], [10, 5]);
  m.fire('up', 1, 60, 105);
  assert.equal(m.stops, 1);
  assert.deepEqual(m.own, ['down']);
  m.fire('down', 1, 70, 70); m.fire('up', 1, 70, 70); // the next tap is a tap again
  assert.deepEqual(m.own, ['down', 'down', 'up']);
});

test('the view changes once, only well past the last level', () => {
  for (const leads of [true, false]) {
    const m = make(leads);
    m.fire('down', 1, 100, 100); m.fire('down', 2, 400, 100);
    m.fire('move', 2, 320, 100);
    assert.deepEqual(m.through, []); // a little too far is not enough
    m.fire('move', 2, 200, 100); m.fire('move', 2, 150, 100);
    assert.deepEqual(m.through, leads ? [false] : [false, false]);
  }
});

test('zooming a long way between the levels never changes the view', () => {
  const m = make();
  m.fire('down', 1, 100, 100); m.fire('down', 2, 200, 100);
  for (const x of [250, 300, 400, 480]) m.fire('move', 2, x, 100); // in to 3.8
  for (const x of [400, 300, 220, 205]) m.fire('move', 2, x, 100); // and back out to 1.05
  assert.deepEqual(m.through, []);
  for (let i = 0; i < 40; i++) m.fire('move', 2, i % 2 ? 190 : 198, 100); // unsteady fingers at the last level
  assert.deepEqual(m.through, []);
});

test('a finger the browser never reported as lifted does not turn the next touch into a pinch', () => {
  const m = make();
  m.fire('down', 1, 100, 100); m.fire('down', 2, 200, 100);
  m.fire('down', 1, 50, 50); m.fire('move', 1, 60, 60); m.fire('up', 1, 60, 60);
  assert.deepEqual([m.z, m.stops], [1, 1]);
  assert.deepEqual(m.own, ['down', 'down', 'move', 'up']);
});

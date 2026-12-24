// The pictures and panels of wood, roads, boats and helping hands. Run with: npm test
// The states are put together by hand here: whether a world ever gets into them is for the rules that own them to show.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Realm, type Party } from '../src/sim/realm.ts';
import { LAND } from '../src/sim/region.ts';
import { saveRealm } from '../src/sim/persist.ts';
import type { Simulation } from '../src/sim/sim.ts';
import { TILE } from '../src/sim/world.ts';
import { remember, without } from '../src/sim/rules.ts';

const back = remember();
afterEach(back);

// a canvas that only remembers its pixels, for the painters
class Img { data; width; height; constructor(d: Uint8ClampedArray, w: number, h: number) { this.data = d; this.width = w; this.height = h; } }
class Canvas {
  buf = new Uint32Array(0); w = 0; h = 0;
  get width() { return this.w; } set width(v) { this.w = v; this.buf = new Uint32Array(v * this.h); }
  get height() { return this.h; } set height(v) { this.h = v; this.buf = new Uint32Array(this.w * v); }
  toDataURL() { return ''; }
  getContext() {
    return { putImageData: (im: Img, x: number, y: number) => {
      const from = new Uint32Array(im.data.buffer);
      for (let j = 0; j < im.height; j++) this.buf.set(from.subarray(j * im.width, (j + 1) * im.width), (y + j) * this.w + x);
    } };
  }
}
Object.assign(globalThis, { ImageData: Img, document: { createElement: () => new Canvas() } });
const { paintTown } = await import('../src/ui/paint.ts');
const { Land } = await import('../src/ui/land.ts');
const { helpers, fetching, lost, onStocks, place, stack } = await import('../src/ui/given.ts');
const { comers, handsAt, sights, tipHTML, townNowHTML } = await import('../src/ui/now.ts');
const { buildingHTML } = await import('../src/ui/inspector.ts');
const { overviewHTML, townHTML } = await import('../src/ui/realmPanels.ts');

const make = (towns = 1, population = 90) => new Realm({ seed: 'look', towns, population });
const pixels = (cv: unknown) => (cv as Canvas).buf.slice();
const differ = (a: Uint32Array, b: Uint32Array) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
/** Some of everything the four rules leave behind. */
function dress(R: Realm) {
  const G = R.region as any, s = R.towns[0], W = s.world;
  W.byType.house.forEach((h: any, k) => { h.logs = [0, 2, 9, 16, 25, 40][k % 6]; h.cold = h.logs === 0 || undefined; });
  W.byType.workshop.forEach((b: any, k) => { b.boats = 0.7; (b.making ??= []).push({ is: 'boat', for: b.id, left: 10 - k * 3, goods: 0 }); });
  let k = 0;
  for (let i = 0; i < W.tiles.length; i++) if (W.tiles[i] === TILE.FOREST && i % 3) W.tiles[i] = k++ % 2 ? 9 : 10;
  W.version++;
  G.worn = new Float32Array(G.tiles.length).fill(0.6);
  G.cleared = new Uint8Array(G.tiles.length);
  G.bridges = [];
  for (let i = 0; i < G.road.length; i++) {
    if (G.tiles[i] === LAND.FOREST) G.cleared[i] = i % 3;
    if (!G.road[i]) continue;
    G.road[i] = 1 + (i % 3);
    if (G.tiles[i] === LAND.RIVER) G.bridges.push({ i, at: i % 2 ? 10 : 4, of: 10 });
  }
}
function raise(s: Simulation) {
  const b = s.world.byType.house.find((h) => h.residents.length && !h.work)!, w = { is: 'new', to: 1, all: 20, left: 12, goods: 12, come: 9, by: -1, crew: [], done: 0, go: true, wait: 0, own: true } as any;
  b.work = w;
  const who = s.living.filter((p) => p.alive && !p.away && s.age(p) > 20 && p.homeId !== b.id).slice(0, 6);
  for (const p of who) {
    if (p.inside >= 0) { const o = s.world.buildings[p.inside].occupants; o.splice(o.indexOf(p.id), 1); }
    p.inside = b.id;
    b.occupants.push(p.id);
    p.act = { ...p.act, kind: 'raise' as any, dest: b.id, arrived: true };
  }
  w.help = who.map((p) => p.id);
  return { b, who };
}

test('a town mended patch by patch looks like one painted whole', () => {
  const R = make(), s = R.towns[0], L = paintTown(s, 1), before = pixels(L.cv);
  dress(R);
  L.refresh();
  while (!L.done) L.work(50, 0, 0);
  const after = pixels(L.cv);
  assert.ok(differ(before, after) > 5000, 'the stumps, stacks and boats are there to be seen');
  assert.equal(differ(after, pixels(paintTown(s, 1).cv)), 0);
});

test('so does the island, with its roads, bridges and woods', () => {
  const R = make(3, 60), L = new Land(R), before = pixels(L.picture(1));
  dress(R);
  R.step();
  const from = Date.now();
  const whole = pixels(new Land(R).picture(1));
  let now = pixels(L.picture(1));
  while (differ(now, whole) && Date.now() - from < 30000) now = pixels(L.picture(1)); // a few milliseconds of painting at each look, however busy the machine is
  assert.ok(differ(before, now) > 5000);
  assert.equal(differ(now, whole), 0);
});

test('looking at a world and reading about it changes nothing in it', () => {
  const R = make(2, 70), s = R.towns[0];
  for (let i = 0; i < 300; i++) R.step();
  dress(R);
  const { b } = raise(s), was = JSON.stringify(saveRealm(R));
  paintTown(s, 3);
  new Land(R).picture(3);
  for (const x of s.world.buildings) { tipHTML(s, x); buildingHTML(s, x); }
  townNowHTML(s); townHTML(R, 0); overviewHTML(R); handsAt(s, b); sights(s);
  assert.equal(JSON.stringify(saveRealm(R)), was);
});

test('a world that was looked at carries on exactly like one that was not', () => {
  const [A, B] = [make(2, 70), make(2, 70)], land = new Land(A);
  for (let i = 1; i <= 900; i++) {
    A.step(); B.step();
    if (i % 90) continue;
    const s = A.towns[i % 180 ? 1 : 0];
    paintTown(s, A.towns[0].season); land.picture(A.towns[0].season);
    for (const x of s.world.buildings) { tipHTML(s, x); buildingHTML(s, x); handsAt(s, x); }
    townNowHTML(s); townHTML(A, s.idx); overviewHTML(A); sights(s);
  }
  assert.equal(JSON.stringify(saveRealm(A)), JSON.stringify(saveRealm(B)));
});

test('who came to help is on the site, and named', () => {
  const R = make(), s = R.towns[0], { b, who } = raise(s);
  assert.deepEqual(handsAt(s, b), who.map((p) => p.id));
  assert.deepEqual(helpers(s, b), who.map((p) => p.id));
  assert.equal(comers(s, b, (id) => s.people[id].first), `${who.slice(0, 3).map((p) => p.first).join(', ')} and 3 more`);
  assert.ok(tipHTML(s, b).includes(who[0].last));
  assert.ok(buildingHTML(s, b).includes('6 neighbours lend a hand today'));
});

test('a house with nothing to burn is pointed out, and one with wood says for how long', () => {
  without('WOODS');
  const R = make(), s = R.towns[0], [a, b] = s.world.byType.house.filter((h) => h.residents.length && !h.work) as any[];
  assert.ok(!tipHTML(s, a).includes('firewood') && !sights(s).cold.length, 'nothing is said where nobody counts it');
  a.logs = 0; a.cold = true; b.logs = 7.4;
  assert.deepEqual(sights(s).cold, [a]);
  assert.ok(tipHTML(s, a).includes('nothing to burn'));
  assert.ok(tipHTML(s, b).includes('7 days of firewood'));
  assert.deepEqual([0, 1, 9, 16, 25, 40].map((n) => { a.logs = n; return stack(a); }), [0, 1, 2, 3, 4, 5]);
});

test('a road fades as the ground grows over, and a made one as it wears', () => {
  const G = make(2, 40).region as any, i = G.road.findIndex((k: number) => k);
  const at = (road: number, worn: number, wear = 0) => { G.road[i] = road; G.worn = new Float32Array(G.tiles.length).fill(worn); G.paved = [{ i, wear }]; return lost(G, i); };
  assert.equal(at(1, 0.5), 0);
  assert.ok(at(1, 0.22) > 0.9 && at(1, 0.35) > 0.4 && at(1, 0.35) < 0.6);
  assert.ok(at(2, 0.55) > at(2, 0.8) && at(2, 0.96) === 0);
  assert.ok(at(3, 0.9, 0) === 0 && at(3, 0.9, 1) > 0.7);
  delete G.worn;
  assert.equal(lost(G, i), 0);
});

test('a boat is where its voyage has got to, out and home, and builds up on the stocks', () => {
  const R = make(2, 40), G = R.region, s = G.sites[R.site[0]], y = s.y;
  const path = Array.from({ length: 11 }, (_, k) => y * G.w + s.x + (s.x > G.w / 2 ? -k : k)), sea = { path, cost: 1, days: 1 };
  const x = (from: number, to: number, f: number, p = path) => place(R, { from, to, start: R.tick - 1000 * f, end: R.tick + 1000 * (1 - f), sea: { ...sea, path: p } } as unknown as Party)[0];
  const [a, b] = [x(0, 1, 0), x(0, 1, 1)];
  assert.ok(Math.abs(Math.abs(b - a) - 10) < 1e-6);
  assert.ok(Math.abs(x(0, 1, 0.5) - (a + b) / 2) < 1e-6);
  // the way home may be kept as it was sailed out, or turned round
  const far = G.sites[R.site[1]], turned = Math.hypot(far.x - b, far.y - y) < Math.hypot(far.x - a, far.y - y);
  if (turned) for (const p of [path, [...path].reverse()]) assert.ok(Math.abs(x(1, 0, 0, p) - b) < 1e-6);
  const shop = (left: number, goods = 0) => onStocks({ making: [{ is: 'boat', for: 0, left, goods }] } as any);
  assert.deepEqual([shop(13, 7), shop(13), shop(9), shop(5), shop(1)], [-1, 0, 1, 2, 3]);
});

test('somebody out for wood has an axe on the way there and the wood on the way back', () => {
  const act = (a: object) => fetching({ act: { kind: 'wood', arrived: false, ...a } } as any);
  assert.deepEqual(act({}), { cutting: false, load: false, cart: false });
  assert.deepEqual(act({ arrived: true, cart: true }), { cutting: true, load: false, cart: true });
  assert.deepEqual(act({ load: 2 }), { cutting: false, load: true, cart: false });
  assert.equal(fetching({ act: { kind: 'work' } } as any), null);
});

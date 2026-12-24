// The pictures and panels of iron, mills and animals. Run with: npm test
// The states are put together by hand here: whether a world ever gets into them is for the rules that own them to show.
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Realm } from '../src/sim/realm.ts';
import { saveRealm } from '../src/sim/persist.ts';
import type { Simulation } from '../src/sim/sim.ts';
import { remember, without } from '../src/sim/rules.ts';

afterEach(remember());
beforeEach(() => without('IRON', 'MILLS', 'HERDS')); // the states are put together by hand, on a world that has none of its own

class Img { data; width; height; constructor(d: Uint8ClampedArray, w: number, h: number) { this.data = d; this.width = w; this.height = h; } }
const calls = { n: 0 };
class Canvas { // remembers its pixels for the painters, and takes any other drawing without doing it
  buf = new Uint32Array(0); w = 0; h = 0; style = {}; clientWidth = 600; clientHeight = 400;
  get width() { return this.w; } set width(v) { this.w = v; this.buf = new Uint32Array(v * this.h); }
  get height() { return this.h; } set height(v) { this.h = v; this.buf = new Uint32Array(this.w * v); }
  toDataURL() { return ''; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 600, height: 400 }; }
  getContext() {
    const put = (im: Img, x: number, y: number) => { const from = new Uint32Array(im.data.buffer); for (let j = 0; j < im.height; j++) this.buf.set(from.subarray(j * im.width, (j + 1) * im.width), (y + j) * this.w + x); };
    const some = { addColorStop() {} };
    return new Proxy({} as Record<string, unknown>, { get: (o, k) => (k === 'putImageData' ? put : k in o ? o[k as string] : k === 'measureText' ? () => ({ width: 10 }) : () => { calls.n++; return some; }), set: (o, k, v) => { o[k as string] = v; return true; } });
  }
}
Object.assign(globalThis, { ImageData: Img, document: { createElement: () => new Canvas() }, window: { devicePixelRatio: 1 }, devicePixelRatio: 1 });
const { paintTown } = await import('../src/ui/paint.ts');
const { Renderer } = await import('../src/ui/render.ts');
const { WorldMap } = await import('../src/ui/worldmap.ts');
const { heads, herd, raising, rick, turning } = await import('../src/ui/given.ts');
const { grazing, ploughing, posts } = await import('../src/ui/lively.ts');
const { buildingHTML } = await import('../src/ui/inspector.ts');
const { tipHTML } = await import('../src/ui/now.ts');
const { overviewHTML, partyLabel, townHTML } = await import('../src/ui/realmPanels.ts');

const make = (towns = 1) => new Realm({ seed: 'look', towns, population: 90 });
const pixels = (cv: unknown) => (cv as Canvas).buf.slice();
const differ = (a: Uint32Array, b: Uint32Array) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
/** A smith, a windmill, a water mill, animals at every second place, hay and flour, and in one place a pit. */
function dress(R: Realm) {
  for (const s of R.towns) {
    const W = s.world, [a, b, c] = W.byType.workshop as any[];
    Object.assign(a, { craft: 'smith', iron: 40, old: 6, kit: { axe: 6, plough: 0, saw: 0.4 } });
    if (b) Object.assign(b, { craft: 'mill', power: 'wind', stones: 0.4, landlord: s.living[0].id });
    if (c) Object.assign(c, { craft: 'mill', power: 'water' });
    W.byType.farm.forEach((f: any, k) => { f.herd = k % 2 ? { draught: 0, cows: 0, sheep: 0, young: 0 } : { draught: 2, cows: 3, sheep: 5, young: 1 }; f.hay = k % 2 ? 0 : 100; });
    W.byType.house.forEach((h: any, k) => { h.flour = k % 9; h.herd = { draught: 0, cows: k % 3 ? 0 : 1, sheep: k % 4 ? 0 : 2, young: 0 }; h.hay = k % 3 ? 0 : 20; });
    W.version++;
  }
  const G = R.region as any, home = G.sites[R.site[0]];
  G.ore = new Uint8Array(G.tiles.length).map((_, i) => (G.tiles[i] >= 4 && i % 9 === 0 ? 1 : 0));
  G.pits = [{ i: (home.y - 6) * G.w + home.x, by: R.site[0], since: 60 }];
}
const at = (s: Simulation, hour: number, day = s.day) => { while (s.day < day || s.hour < hour) s.step(); };
const smith = (s: Simulation) => s.world.buildings.find((b: any) => b.craft === 'smith')!;
const mill = (s: Simulation, power = 'wind') => s.world.buildings.find((b: any) => b.power === power)!;

test('a town that gets a smith, mills and animals patch by patch looks like one painted whole', () => {
  const R = make(), s = R.towns[0], L = paintTown(s, 1), before = pixels(L.cv);
  const mend = () => { L.refresh(); while (!L.done) L.work(50, 0, 0); return pixels(L.cv); };
  dress(R);
  const after = mend();
  assert.ok(differ(before, after) > 5000, 'mills, pens and haystacks are there to be seen');
  assert.equal(differ(after, pixels(paintTown(s, 1).cv)), 0);
  assert.equal(L.trades.size, s.world.byType.workshop.length > 2 ? 3 : s.world.byType.workshop.length, 'the fire, the sails and the wheel have a place');
  for (const b of s.world.buildings as any[]) if (b.hay) b.hay = b.hay / 2; // half the winter gone
  for (const b of s.world.byType.farm as any[]) b.herd = { draught: 0, cows: 0, sheep: 0, young: 0 }; // and then the animals
  const later = mend();
  assert.ok(differ(after, later) > 500, 'the stacks have shrunk');
  assert.equal(differ(later, pixels(paintTown(s, 1).cv)), 0);
});

test('without any of it a town is painted and moves as before', () => {
  const s = make().towns[0], L = paintTown(s, 1);
  assert.equal(L.pens.size + L.trades.size, 0);
  const now = posts(s, L.trades, L.pens, 3);
  assert.equal(now.at.size + now.teams.length + now.sacks.length + now.sparks.length, 0);
  assert.equal(heads(herd(s.world.byType.farm[0])), 0);
  assert.equal(rick(s.world.byType.farm[0]), 0);
  assert.doesNotMatch(townHTML(make(), 0), /Iron, mills/);
});

test('looking changes nothing, and a world that was looked at carries on the same', () => {
  const A = make(2), B = make(2);
  dress(A); dress(B);
  assert.equal(A.ties.size, 0, 'nobody has dealings yet');
  const r = new Renderer(new Canvas() as never), w = new WorldMap(new Canvas() as never);
  (r as any).setSim(A.towns[0]); w.setRealm(A);
  const seen = calls.n;
  for (let k = 0; k < 260; k++) {
    A.step(); B.step();
    if (k % 8) continue;
    const was = k % 40 ? '' : JSON.stringify(saveRealm(A));
    (r as any).cam.zoom = [8, 16, 48][(k / 8) % 3];
    r.draw(0.5, false); w.draw();
    if (was) assert.equal(JSON.stringify(saveRealm(A)), was);
  }
  assert.ok(calls.n > seen + 1000, 'it did draw');
  assert.equal(JSON.stringify(saveRealm(A)), JSON.stringify(saveRealm(B)));
});

test('a team ploughs in spring only where there are oxen, a plough and somebody to drive', () => {
  const R = make(), s = R.towns[0];
  dress(R);
  at(s, 10, 1);
  const f = s.world.byType.farm.find((b) => heads(herd(b)) && b.occupants.some((id) => s.people[id].act.kind === 'work')) as any;
  assert.ok(f, 'somebody is in the field at ten');
  const xs = Array.from({ length: 60 }, (_, k) => ploughing(s, f, k)!), F = f.field;
  for (const t of xs) assert.ok(t.x > F.x * 16 && t.x < (F.x + F.w) * 16 && t.y > F.y * 16 && t.y < (F.y + F.h) * 16, 'inside the field');
  assert.ok(new Set(xs.map((t) => t.y)).size > 2, 'one furrow after another');
  f.kit = { plough: 0 };
  assert.equal(ploughing(s, f, 1), null);
  delete f.kit;
  f.yoke = 0; // it has lent its oxen, or they are out with a cart
  assert.equal(ploughing(s, f, 1), null);
  delete f.yoke;
  f.herd.draught = 0;
  assert.equal(ploughing(s, f, 1), null);
  f.herd = { draught: 3, cows: 1, sheep: 0, young: 0 }; // few enough that each has room
  const pen = paintTown(s, 0).pens.get(f.id)!;
  assert.equal(grazing(s, f, pen, 5, 0).length - grazing(s, f, pen, 5, 2).length, 2, 'the two at the plough are not in the pen as well');
});

test('sails turn while the miller is at work and stand when the rule says so', () => {
  const R = make(), s = R.towns[0];
  dress(R);
  const m = mill(s) as any;
  at(s, 10, 1);
  assert.ok(m.employees.some((id: number) => s.people[id].inside === m.id && s.people[id].act.kind === 'work'), 'somebody is there at ten');
  assert.equal(turning(s, m), true);
  m.still = true;
  assert.equal(turning(s, m), false);
  assert.match(buildingHTML(s, m), /no wind to turn it/);
  delete m.still;
  m.stones = 0;
  assert.equal(turning(s, m), false);
  assert.match(buildingHTML(s, m), /stones are worn out/);
  m.stones = 1;
  for (const id of m.employees) s.people[id].act = { ...s.people[id].act, kind: 'idle' as any };
  assert.equal(turning(s, m), false, 'those who wait do not turn it');
});

test('making hay is not taken for building, and is seen by the stack', () => {
  const R = make(), s = R.towns[0];
  dress(R);
  const L = paintTown(s, 1), h = s.world.byType.house.find((b) => L.pens.get(b.id)?.hay)!, p = s.living.find((q) => q.alive && !q.away)! as any;
  p.act = { ...p.act, kind: 'raise', dest: h.id, arrived: true };
  assert.equal(raising(p), true);
  p.turn = { b: h.id, n: 9, hay: true };
  assert.equal(raising(p), false);
  s.tick += 14 * 144; // summer, for the eyes only
  assert.equal(posts(s, L.trades, L.pens, 1).at.get(p.id)?.kit, 'scythe');
});

test('the panels say what is there', () => {
  const R = make(2), s = R.towns[0];
  dress(R);
  assert.match(buildingHTML(s, smith(s)), /Smithy[^]*40 kg of bar iron[^]*6 kg of worn-out iron[^]*axes for 6 and saws for less than one/);
  assert.match(buildingHTML(s, mill(s)), /Windmill[^]*nothing ground[^]*more than half worn[^]*Belongs to /);
  s.log(s.living[3], 'milled', { b: mill(s).id, n: 24 });
  assert.match(buildingHTML(s, mill(s)), /flour for 24 meals in the last six days/);
  assert.match(buildingHTML(s, s.world.byType.farm[0]), /2 oxen, 3 cows, 5 sheep and 1 young one[^]*Hay[^]*16 days/);
  assert.match(buildingHTML(s, s.world.byType.house.find((h: any) => h.residents.length && h.flour > 1)!), /Flour/);
  assert.match(tipHTML(s, mill(s)), /windmill/);
  const town = townHTML(R, 0);
  assert.match(town, /Smith: /);
  assert.match(town, /Mill: /);
  assert.match(town, /oxen, \d+ cows/);
  assert.match(overviewHTML(R), /There is ore under \d+[^]*Ore is dug and smelted by [^]*since year 2/);
  const p = { kind: 'caravan', from: 0, to: 1, people: [{ w: 0, id: s.living[0].id }], group: [], food: 9, goods: 0, iron: 120, cart: { b: 0, life: 1, team: 2 } } as any;
  assert.match(partyLabel(R, p), /9 food and 120 kg of iron[^]*with 2 oxen/);
});

// Paints a town: the ground, the woods and the buildings, for one season. Nothing here moves and nothing
// here touches the simulation; render.ts lays people, light and weather over it.
import type { Simulation } from '../sim/sim.ts';
import type { Building } from '../sim/types.ts';
import { TILE } from '../sim/world.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, crown, ink, inks, patch, pine, speck, tone, wobbleX, wobbleY } from './pix.ts';
import { BANK, BARK, BEAM, COBBLE, DIRT, DOOR, FLOWER, FOAM, GRASS, LEAVES, LINE, MOSS, PINE, PINERIM, RIM, S, SNOW, SOIL, SPROUT, WALL, WATER, cartsAt, look, ruinAge, sight, stepOf } from './looks.ts';
import { picture, reach } from './houses.ts';
import { SAPLINGS, STUMPS, boatsIn, cold, heads, herd, logs, millOf, onStocks, rick, stack } from './given.ts';
import { fold, haystack, paddock, type Pen } from './beasts.ts';
import { leat, race, sack, type Trade } from './trades.ts';
import { jetty, moored, quay, stocks } from './boats.ts';
import { saplings, stump } from './woods.ts';
import { cart, type Spot } from './sites.ts';
import { bundles, camping, crowd, hearth, pitch, tent, type Camp } from './camp.ts';

export { S };
export { building } from './houses.ts';
export const MARGIN = 22; // tiles of country painted beyond the edge of the map

export interface Painting {
  cv: HTMLCanvasElement;
  windows: Map<number, [number, number, number, number][]>; // lit at night: x, y, w, h
  chimneys: Map<number, [number, number]>;
  spots: Map<number, Spot[]>; // where people work on a building site
  camps: Map<number, Camp>; // where people live who have no more than a plot yet
  lamps: [number, number][];
  water: [number, number][]; // tiles of open water, for glints
  trades: Map<number, Trade>; // where the fire, the anvil, the sails or the wheel of a workshop are
  pens: Map<number, Pen>; // where the animals of a place stand
}

const memo = new Map<string, Pix[]>();
/** A handful of different trees for the season, kinds side by side: broadleaf, then pines. */
function trees(season: number): Pix[] {
  const key = `t${season}`;
  const old = memo.get(key);
  if (old) return old;
  const out: Pix[] = [];
  for (let k = 0; k < 9; k++) {
    const s = new Pix(26, 32);
    const r = (n: number) => hash2(k * 17 + n, 90 + season);
    const big = k % 3 === 2 ? 0.76 : 1;
    s.rect(12, 21, 3, 9, BARK[1]);
    s.rect(12, 21, 1, 9, BARK[2]);
    s.rect(14, 21, 1, 9, BARK[0]);
    s.rect(11, 29, 5, 1, BARK[0]);
    if (season === 3) {
      const twig = (x: number, y: number, a: number, n: number, w: number) => {
        for (let i = 0; i < n; i++) {
          x += Math.cos(a);
          y += Math.sin(a);
          s.rect(Math.round(x), Math.round(y), w, 1, BARK[w > 1 ? 1 : 0]);
          s.set(Math.round(x), Math.round(y) - 1, SNOW[i % 3 ? 3 : 2]);
        }
        if (n > 3) for (const d of [-0.55, 0.5]) twig(x, y, a + d + (r(n + 9) - 0.5) * 0.3, Math.floor(n * 0.66), 1);
      };
      twig(13, 22, -1.57 + (r(1) - 0.5) * 0.3, 7, 2);
    } else {
      const set = LEAVES[season];
      const c = k === 1 && season === 0 ? 2 : k % 2;
      const pal = season === 2 ? k % 3 : c;
      const balls: [number, number, number][] = [[13, 13, 8.4 * big], [8 + r(1) * 2, 16, 5.8 * big], [18 - r(2) * 2, 16, 5.6 * big], [11 + r(3) * 4, 8 + r(4) * 2, 5.8 * big]];
      crown(s, balls, set[pal], RIM[season][pal], 200 + k);
    }
    out.push(s);
  }
  for (let k = 0; k < 4; k++) {
    const s = new Pix(22, 34);
    s.rect(10, 28, 3, 4, BARK[1]);
    s.rect(12, 28, 1, 4, BARK[0]);
    pine(s, 11, k % 2 ? 6 : 1, k % 2 ? 24 : 29, k % 2 ? 7 : 8.5, PINE, PINERIM, season === 3 ? SNOW : null, 300 + k);
    out.push(s);
  }
  memo.set(key, out);
  return out;
}
const shrub = (season: number, k: number): Pix => {
  const key = `b${season}`;
  let set = memo.get(key);
  if (!set) {
    set = [];
    for (let q = 0; q < 4; q++) {
      const s = new Pix(12, 10);
      const pal = season === 3 ? SNOW : LEAVES[season][q % 2];
      crown(s, [[6, 5.5, 4.2], [3.4, 6.4, 2.8], [8.6, 6.4, 2.8]], pal, season === 3 ? ink('#8fa7bb') : RIM[season][q % 2], 400 + q);
      if (season < 2 && q > 1) for (let f = 0; f < 4; f++) s.set(3 + f * 2, 4 + ((f * 3 + q) % 4), FLOWER[(q + f) % 5]);
      set.push(s);
    }
    memo.set(key, set);
  }
  return set[k & 3];
};

function pond(g: Pix, cx: number, cy: number, rx: number, ry: number, season: number, stone: boolean) {
  for (let y = -ry - 3; y <= ry + 3; y++) for (let x = -rx - 3; x <= rx + 3; x++) {
    const w = stone ? 0 : (wobbleX(cx + x, cy + y) + wobbleY(cx + x, cy + y)) * 0.12;
    const d = (x * x) / (rx * rx) + (y * y) / (ry * ry) + w;
    if (d < 1) g.set(cx + x, cy + y, d > 0.8 && y < 0 ? WATER[season][0] : tone(WATER[season], 0.75 - d * 0.35 + speck(x + cx, y + cy) * 0.15, cx + x, cy + y));
    else if (d < (stone ? 1.5 : 1.3)) g.set(cx + x, cy + y, stone ? COBBLE[season][y > 0 ? 1 : 3] : y > 0 ? DIRT[season][2] : BANK[1]);
  }
}

const CHUNK = 8; // tiles: a town is painted in pieces this big, so that no single frame has to wait for all of it. A piece of 8 takes some 4 ms, one of 12 took 9 and made every season turn with a stutter
const FAR = ink('#16212b');
const BAYERISH = (x: number, y: number) => (((x & 3) * 5 + (y & 3) * 11 + ((x ^ y) & 1) * 7) % 16) / 16 + 0.03;
const isRoad = (t: number) => t === TILE.ROAD || t === TILE.PLAZA || t === TILE.BRIDGE;
const KIND = [0, 1, 0, 3, 4, 0, 6, 1, 8, 0, 0]; // by tile: 0 grass, 1 water, 3 road, 4 field, 6 plaza, 8 park
const spotId = (x: number, y: number) => (y + 64) * 512 + x + 64;
const idle = (b: Building) => !!(b.closed || b.ruin || b.gone || b.work?.is === 'new'); // nobody works its field
interface Rect { x: number; y: number; w: number; h: number }
/** Is all of this ground still clear? */
const whole = (c: Rect, clear: (x: number, y: number) => boolean) => { for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) if (!clear(x, y)) return false; return true; };
/** What can be seen of a pen: where it is, whether anything stands in it, and the hay. */
const penSign = (b: Building, p?: Pen) => (p ? `${p.x},${p.y},${p.w},${p.h},${p.hay},${rick(b)},${p.fence ? Math.min(8, heads(herd(b))) >> 1 : ''}` : '');
const pitched = new WeakMap<Building, Camp>(); // a family stays where it put up its tent, whatever goes on around it
const folded = new WeakMap<Building, Pen>(); // and a pen where it was fenced

/**
 * Everything that stands still in a town, for one season, on one canvas. Any piece of it can be painted by itself and
 * comes out the same as when all of it is painted. So a change to one house costs one small patch, and a new season
 * is painted out of sight, a few pieces per frame, before it is shown.
 */
export class Layer implements Painting {
  cv: HTMLCanvasElement;
  windows = new Map<number, [number, number, number, number][]>();
  chimneys = new Map<number, [number, number]>();
  spots = new Map<number, Spot[]>();
  camps = new Map<number, Camp>();
  lamps: [number, number][] = [];
  water: [number, number][] = [];
  trades = new Map<number, Trade>();
  pens = new Map<number, Pen>();
  season: number;
  private sim: Simulation;
  private tw: number;
  private th: number;
  private T!: Uint8Array; // the tiles, carried on past the edge of the map
  private fallow!: Uint8Array;
  private tiles!: Uint8Array;
  private seen: string[] = []; // by building: what could be seen of it when it was last painted
  private bank: { y: number; edge: number[] } | null = null; // where boats can lie
  private penned: string[] = []; // by building: what could be seen of its pen
  private fleet: { x: number; y: number; ashore: boolean }[] = []; // and those that do, by the foot of their stern in art pixels
  private taken = new Set<number>(); // tiles under a camp or a boat, where no shrub or barrel can stand
  private paved = true;
  private counted = false; // somebody keeps count of the firewood here
  private todo: Rect[] = [];
  private worn: number;

  constructor(sim: Simulation, season: number, cv?: HTMLCanvasElement) {
    this.sim = sim;
    this.season = season;
    this.tw = sim.world.w + MARGIN * 2;
    this.th = sim.world.h + MARGIN * 2;
    this.worn = Math.max(0, Math.min(1, (0.95 - sim.soil) * 2.2)); // tired soil shows
    this.cv = cv ?? document.createElement('canvas');
    this.cv.width = this.tw * S;
    this.cv.height = this.th * S;
    this.survey();
    this.lights();
    this.fields();
    this.encamp();
    this.seen = sim.world.buildings.map((b) => this.sign(b));
    this.penned = sim.world.buildings.map((b) => penSign(b, this.pens.get(b.id)));
    for (let y = -MARGIN; y < sim.world.h + MARGIN; y += CHUNK) for (let x = -MARGIN; x < sim.world.w + MARGIN; x += CHUNK) this.todo.push({ x, y, w: CHUNK, h: CHUNK });
  }

  get done() { return !this.todo.length; }

  /** The lie of the land. Roads and rivers run on past the edge of the map, and the woods close in. */
  private survey() {
    const W = this.sim.world, { tw, th } = this, M = MARGIN;
    const T = (this.T = new Uint8Array(tw * th));
    this.tiles = W.tiles.slice();
    this.water = [];
    for (let y = -M; y < W.h + M; y++) for (let x = -M; x < W.w + M; x++) {
      const e = W.tiles[Math.max(0, Math.min(W.h - 1, y)) * W.w + Math.max(0, Math.min(W.w - 1, x))];
      let t: number = e;
      if (x < 0 || y < 0 || x >= W.w || y >= W.h) {
        const far = Math.max(-x, -y, x - W.w + 1, y - W.h + 1);
        t = e === TILE.ROAD || e === TILE.BRIDGE ? TILE.ROAD : e === TILE.WATER ? TILE.WATER : patch(x * 9, y * 9) + far * 0.02 > 0.62 || hash2(spotId(x, y), 3) < 0.04 + far * 0.012 ? TILE.FOREST : TILE.GRASS;
      } else if (t === TILE.WATER) this.water.push([x, y]);
      // the two high roads stop just short of the edge of the map; the country beyond has to be reached somehow
      if ((y === W.cy && (x < 2 || x > W.w - 3) && isRoad(W.tiles[y * W.w + (x < 2 ? 2 : W.w - 3)])) || (x === W.cx && (y < 2 || y > W.h - 3) && isRoad(W.tiles[(y < 2 ? 2 : W.h - 3) * W.w + x]))) t = TILE.ROAD;
      T[(y + M) * tw + x + M] = t;
    }
    this.bank = quay((x, y) => this.tile(x, y), W.w, W.h, W.cx, W.cy, TILE.WATER, (t) => t === TILE.GRASS || t === TILE.FOREST || t === STUMPS || t === SAPLINGS);
  }
  /** Lamps, and whether the square is paved. Neither is counted by the simulation; but on ground that was pegged out last week there is nobody yet to have made them. */
  private lights() {
    const W = this.sim.world, L: [number, number][] = [];
    const hall = W.buildings.find((b) => b.type === 'townhall');
    this.paved = !(hall?.work?.is === 'new' && hall.built === undefined);
    this.counted = W.byType.house.some((b) => logs(b) !== undefined);
    const up = W.buildings.filter((b) => !b.gone && !b.ruin && b.work?.is !== 'new' && b.type !== 'park' && b.type !== 'plaza');
    const busy = (x: number, y: number) => { let n = 0; for (const b of up) if (Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) < 10 && ++n > 3) return true; return false; };
    for (const b of W.buildings) {
      const X = b.x * S, Y = b.y * S, w = b.w * S, h = b.h * S;
      if (b.type === 'park' && busy(b.x + b.w / 2, b.y + b.h / 2)) L.push([X + 5, Y + h - 6], [X + w - 6, Y + 14]);
      else if (b.type === 'plaza' && this.paved) L.push([X + 7, Y + 14], [X + w - 7, Y + 14], [X + 7, Y + h - 6], [X + w - 7, Y + h - 6]);
    }
    // a lamp at the busier corners
    for (let y = 1; y < W.h - 1; y++) for (let x = 1; x < W.w - 1; x++) {
      if (this.tile(x, y) !== TILE.ROAD || this.tile(x, y - 1) !== TILE.ROAD || this.tile(x + 1, y) !== TILE.ROAD) continue;
      if (this.tile(x + 1, y - 1) !== TILE.GRASS || Math.hypot(x - W.cx, y - W.cy) > 26 || L.some(([a, c]) => Math.abs(a - x * S) + Math.abs(c - y * S) < 110) || !busy(x, y)) continue;
      L.push([(x + 1) * S + 2, y * S - 1]);
    }
    this.lamps = L;
  }
  /** Families living on a plot whose house is not up yet find a bit of grass near it for a tent and a fire. */
  private encamp() {
    const W = this.sim.world, who = W.buildings.filter(camping);
    this.camps = new Map();
    this.pens = new Map();
    this.taken.clear();
    this.harbour();
    for (const b of W.byType.workshop) if (millOf(b) === 'water' && !b.gone && b.work?.is !== 'new') { // no bush grows in the channel of a mill
      const [f, far] = race(b, this.way);
      for (let d = 1; f && d <= far; d++) this.taken.add(spotId(f < 0 ? b.x - d : b.x + b.w - 1 + d, b.y + b.h - 1));
    }
    const byre = W.buildings.filter((b) => (herd(b) || rick(b)) && !b.gone);
    if (!who.length && !byre.length) return;
    const used = new Set<number>(); // where a trestle, a heap or a cart is going to stand
    for (const b of W.buildings) {
      if (b.work && !b.gone) for (const [x, y] of [[b.x - 1, b.y + b.h - 1], [b.x + b.w - 1, b.y + b.h], [b.x + b.w - 2, b.y + b.h]]) used.add(spotId(x, y));
      for (const [x, y] of this.stands(b)) for (let k = 0; k < 2; k++) used.add(spotId((x >> 4) + k, (y - 4) >> 4));
      used.add(spotId(b.doorX, b.doorY));
    }
    const clear = (x: number, y: number) => this.tile(x, y) === TILE.GRASS && x > 0 && y > 0 && x < W.w - 1 && y < W.h - 1 && !used.has(spotId(x, y)) && !this.taken.has(spotId(x, y));
    const take = (b: Building, c: Camp) => {
      this.camps.set(b.id, c);
      pitched.set(b, c);
      for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) this.taken.add(spotId(x, y));
    };
    for (const b of who) { const c = pitched.get(b); if (c && whole(c, clear)) take(b, { ...c, many: crowd(b) }); }
    for (const b of who) if (!this.camps.has(b.id)) { const c = pitch(b, clear); if (c) take(b, c); }
    this.herds(byre, clear);
  }
  /** A farm fences a piece of grass for its animals and stacks its hay there. A family with a cow or a few sheep has them on the common by day, and by the house in winter. */
  private herds(byre: Building[], clear: (x: number, y: number) => boolean) {
    const W = this.sim.world, hold = (b: Building, p: Pen) => { this.pens.set(b.id, p); for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) this.taken.add(spotId(x, y)); };
    // seen whole: nothing right before it that stands up and would hide it
    const open = (x: number, y: number) => clear(x, y) && ![this.tile(x, y + 1), this.tile(x, y + 2)].some((t) => t === TILE.FOREST || t === TILE.BUILDING);
    const farms = byre.filter((b) => b.type !== 'house');
    for (const b of farms) { const p = folded.get(b); if (p && whole(p, clear)) hold(b, p); }
    for (const b of farms) if (!this.pens.has(b.id) && (heads(herd(b)) || rick(b) || (b.type === 'farm' && !b.closed && !b.ruin))) { // a farm without animals has an empty one
      const p = fold(b, clear, heads(herd(b)));
      if (p) { folded.set(b, p); hold(b, p); }
    }
    const common: [number, number][] = [];
    if (this.season < 3) for (const g of W.byType.park) for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) {
      if (Math.hypot(x + 0.5 - g.x - g.w / 2, (y + 0.5 - g.y - g.h / 2) * 1.3) > 1.7 && ![0, 1].some((d) => y + d < g.y + g.h && hash2(spotId(x, y + d), 6) < 0.16) && y < g.y + g.h - 1) common.push([x * S + 8, y * S + 13]);
    }
    for (const b of byre) if (b.type === 'house') {
      const n = heads(herd(b)), spots: [number, number][] = [], stack = rick(b);
      if (!n && !stack) continue;
      const near: [number, number, number][] = [];
      for (let y = b.y - 2; y < b.y + b.h + 3; y++) for (let x = b.x - 3; x < b.x + b.w + 3; x++) if (open(x, y) && open(x + 1, y)) near.push([Math.hypot(x + 1 - b.x - b.w / 2, (y + 0.5 - b.y - b.h) * 1.2), x, y]); // two tiles side by side: an animal is longer than one
      near.sort((p, q) => p[0] - q[0]);
      const pick = (): [number, number] | null => {
        const e = near.find(([, x, y]) => !this.taken.has(spotId(x, y)) && !this.taken.has(spotId(x + 1, y)));
        if (!e) return null;
        this.taken.add(spotId(e[1], e[2])).add(spotId(e[1] + 1, e[2]));
        return [e[1] * S + 16, e[2] * S + 13];
      };
      const hay = stack ? pick() : null;
      for (let k = 0, want = Math.min(3, Math.ceil(n / 2)); k < want; k++) { // two small ones to a place
        const i = common.length ? Math.floor(hash2(b.id * 7 + k, 197) * common.length) : -1, at = i >= 0 ? common.splice(i, 1)[0] : pick();
        if (at) spots.push(at);
      }
      this.pens.set(b.id, { x: b.x, y: b.y, w: 0, h: 0, fence: false, spots, hay });
    }
  }
  /** A town's boats lie by a jetty, or on the grass above it. In winter all of them are drawn up. */
  private harbour() {
    this.fleet = [];
    const q = this.bank, n = q ? Math.min(6, boatsIn(this.sim)) : 0;
    if (!q || !n) return;
    const afloat = ([[0, 1], [3, 4]] as const).map(([a, b]) => ({ x: Math.min(q.edge[a], q.edge[b]) * S + 7, y: (q.y + b) * S + 11, ashore: false }));
    const above = ([[5, 6], [7, 8], [0, 1], [3, 4]] as const).map(([a, b]) => ({ x: (Math.max(q.edge[a], q.edge[b]) + 1) * S + 10, y: (q.y + b) * S + 13, ashore: true }));
    this.fleet = [...(this.season === 3 ? [] : afloat), ...above].slice(0, n);
    for (const b of this.fleet) if (b.ashore) for (const dy of [0, 1, 2]) this.taken.add(spotId(b.x >> 4, (b.y >> 4) - dy));
  }
  /** Fields that nobody works. */
  private fields() {
    const W = this.sim.world;
    this.fallow = new Uint8Array(W.w * W.h);
    for (const b of W.buildings) if (b.field && idle(b)) for (let y = b.field.y; y < b.field.y + b.field.h; y++) for (let x = b.field.x; x < b.field.x + b.field.w; x++) this.fallow[y * W.w + x] = 1;
  }
  /** What can be seen of a building and of the things standing round it. */
  private sign(b: Building): string {
    const s = sight(b, this.sim.day), room = b.work ? this.room(b) : null, hull = onStocks(b);
    const flock = herd(b), yard = flock || rick(b) ? `|${Math.min(8, heads(flock))}h${rick(b)}` : '';
    return (cartsAt(b) || room || hull >= 0 ? `${s}|${this.stands(b)}|${hull}|${room?.left}${room?.right}${room?.front}${camping(b) ? (crowd(b) ? 'T' : 't') : ''}` : s) + yard;
  }
  private way = (x: number, y: number) => { const t = this.tile(x, y); return t === TILE.WATER || t === TILE.BRIDGE ? 'wet' : t === TILE.BUILDING || t === TILE.FIELD || t === TILE.PARK ? 'built' : ''; };
  private room(b: Building) {
    const low = b.y + b.h;
    const beside = (x: number) => { const t = this.tile(x, low - 1); return t !== TILE.WATER && t !== TILE.FOREST && this.tile(x, low) !== TILE.WATER; };
    const below = this.tile(b.x + b.w - 1, low);
    let front = true;
    for (let x = b.x; x < b.x + b.w; x++) if (this.tile(x, low) === TILE.BUILDING || this.tile(x, low + 1) === TILE.BUILDING) front = false;
    const end = stack(b) < 4 ? 0 : this.tile(b.x + b.w, low - 1) === TILE.GRASS ? 1 : this.tile(b.x - 1, low - 1) === TILE.GRASS ? -1 : 0;
    const river = millOf(b) === 'water' ? race(b, this.way) : undefined;
    return { left: beside(b.x - 1), right: below !== TILE.WATER && below !== TILE.FOREST, front, end, river } as const;
  }
  tile(x: number, y: number) {
    return this.T[Math.max(0, Math.min(this.th - 1, y + MARGIN)) * this.tw + Math.max(0, Math.min(this.tw - 1, x + MARGIN))];
  }

  /** Look round the town and put whatever has changed since on the list to be painted again. */
  refresh() {
    const { sim } = this, W = sim.world, B = W.buildings;
    const add = (x: number, y: number, w: number, h: number) => {
      const old = this.todo.find((r) => x >= r.x && y >= r.y && x + w <= r.x + r.w && y + h <= r.y + r.h);
      if (!old) this.todo.unshift({ x, y, w, h });
    };
    let moved = false;
    for (let i = 0; i < W.tiles.length; i++) if (W.tiles[i] !== this.tiles[i]) { moved = true; break; }
    const was = this.tiles, lamps = this.lamps, fallow = this.fallow, camps = this.camps, paved = this.paved, fleet = this.fleet.length, lay = this.bank, counted = this.counted, pens = this.pens, taken = new Set(this.taken);
    if (moved) this.survey();
    const again: Building[] = [];
    for (let i = 0; i < B.length; i++) {
      const now = this.sign(B[i]);
      if (now === this.seen[i]) continue;
      this.seen[i] = now;
      again.push(B[i]);
      for (const m of [this.windows, this.chimneys, this.spots, this.trades]) m.delete(i);
    }
    if (!moved && !again.length && fleet === (lay ? Math.min(6 - (this.season === 3 ? 2 : 0), boatsIn(sim)) : 0)) return;
    this.lights();
    this.fields();
    this.encamp();
    if (counted !== this.counted) for (let y = -MARGIN; y < W.h + MARGIN; y += 8) for (let x = -MARGIN; x < W.w + MARGIN; x += 8) add(x, y, 8, 8); // the first day that anybody counts firewood
    if (paved !== this.paved) for (const b of W.byType.plaza) add(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
    for (const q of new Set([lay, this.bank])) if (q && (fleet !== this.fleet.length || lay?.y !== this.bank?.y)) add(Math.min(...q.edge) - 2, q.y - 1, Math.max(...q.edge) - Math.min(...q.edge) + 6, q.edge.length + 2);
    const over = (c: Camp) => add(c.x - 1, c.y - 2, c.w + 2, c.h + 3);
    for (const [id, c] of camps) { const now = this.camps.get(id); if (!now || now.x !== c.x || now.y !== c.y || now.many !== c.many) over(c); }
    for (const [id, c] of this.camps) { const old = camps.get(id); if (!old || old.x !== c.x || old.y !== c.y || old.many !== c.many) over(c); }
    B.forEach((b, i) => {
      const now = penSign(b, this.pens.get(b.id));
      if (now === (this.penned[i] ?? '')) return;
      this.penned[i] = now;
      for (const p of [pens.get(b.id), this.pens.get(b.id)]) if (p) { if (p.w) add(p.x - 1, p.y - 2, p.w + 2, p.h + 3); if (p.hay) add((p.hay[0] >> 4) - 2, (p.hay[1] >> 4) - 2, 5, 4); }
    });
    for (const [a, z] of [[taken, this.taken], [this.taken, taken]]) for (const n of a) if (!z.has(n)) add((n & 511) - 65, (n >> 9) - 65, 3, 3); // a shrub gives way, or grows again
    if (moved) for (let i = 0; i < was.length; i++) if (was[i] !== W.tiles[i]) {
      // one row of changed tiles at a time
      const x = i % W.w, y = (i - x) / W.w;
      let n = 1;
      while (x + n < W.w && was[i + n] !== W.tiles[i + n]) n++;
      add(x - 2, y - 2, n + 4, 5);
      i += n - 1;
    }
    const key = (l: [number, number]) => l[0] * 8192 + l[1];
    const before = new Set(lamps.map(key)), after = new Set(this.lamps.map(key));
    for (const l of [...lamps, ...this.lamps]) if (before.has(key(l)) !== after.has(key(l))) add((l[0] >> 4) - 1, (l[1] >> 4) - 2, 3, 4);
    for (const b of again) {
      add(b.x - 2, b.y - 3, b.w + 4, b.h + 5);
      const f = b.field;
      if (f && fallow[f.y * W.w + f.x] !== this.fallow[f.y * W.w + f.x]) add(f.x - 1, f.y - 1, f.w + 2, f.h + 2);
    }
  }

  /** Paint what is waiting, nearest to (cx, cy) first, for so many milliseconds. True when nothing is left. */
  work(ms: number, cx: number, cy: number): boolean {
    const t0 = performance.now();
    while (this.todo.length) {
      let best = 0, bd = Infinity;
      this.todo.forEach((r, i) => {
        const d = Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy) + (r.w === CHUNK && r.h === CHUNK ? 8 : 0);
        if (d < bd) { bd = d; best = i; }
      });
      const r = this.todo[best];
      this.todo[best] = this.todo[this.todo.length - 1];
      this.todo.pop();
      this.piece(r);
      if (performance.now() - t0 > ms) break;
    }
    return !this.todo.length;
  }

  /** Paint one rectangle of tiles onto the canvas. */
  private piece(r: Rect) {
    const { sim, season, T, tw, th } = this, W = sim.world, M = MARGIN;
    const x0 = Math.max(-M, r.x), y0 = Math.max(-M, r.y), x1 = Math.min(W.w + M, r.x + r.w), y1 = Math.min(W.h + M, r.y + r.h);
    if (x1 <= x0 || y1 <= y0) return;
    const px = x0 * S, py = y0 * S, pw = (x1 - x0) * S, ph = (y1 - y0) * S;
    const g = new Pix(pw, ph, -px, -py);
    const hits = (x: number, y: number, w: number, h: number) => x < px + pw && y < py + ph && x + w > px && y + h > py;

    // --- ground: every pixel asks which tile it belongs to, after being nudged a little, so that edges look grown
    const E = 10, kw = pw + E * 2, kh = ph + E * 2; // a rim round the piece, since shores and kerbs look at their neighbours
    const K = new Uint8Array(kw * kh);
    const i0 = px + M * S - E, j0 = py + M * S - E; // pixels counted from the corner of the whole picture
    for (let j = 0; j < kh; j++) for (let i = 0; i < kw; i++) {
      const a = i + i0, c = j + j0;
      const wx = Math.round(wobbleX(a, c) * 4.5);
      const wy = Math.round(wobbleY(a, c) * 4.5);
      const t = KIND[T[Math.max(0, Math.min(th - 1, (c + wy) >> 4)) * tw + Math.max(0, Math.min(tw - 1, (a + wx) >> 4))]];
      K[j * kw + i] = t === 6 && !this.paved ? 3 : t;
    }
    // a trodden path from each door to the street
    for (const b of W.buildings) {
      if (b.type === 'park' || b.type === 'plaza' || b.type === 'market' || b.gone || (b.ruin && !b.work && ruinAge(b, sim.day) > 0)) continue;
      if (!hits((b.x - 2) * S - E, (b.y - 2) * S - E, (b.w + 4) * S + E * 2, (b.h + 4) * S + E * 2)) continue;
      let x = (b.x + b.w / 2 + M) * S;
      let y = (b.y + b.h + M) * S;
      const ex = (b.doorX + 0.5 + M) * S;
      const ey = (b.doorY + 0.5 + M) * S;
      for (let k = 0; k < 160; k++) {
        const below = y < (b.y + b.h + M) * S + 4 && Math.abs(x - ex) > 1 && ey < (b.y + b.h + M) * S;
        if (below) y += 1;
        else if (Math.abs(x - ex) > 1) x += Math.sign(ex - x);
        else if (Math.abs(y - ey) > 1) y += Math.sign(ey - y);
        else break;
        for (let q = -1; q <= 1; q++) for (let o = -1; o <= 1; o++) {
          const i = Math.floor(x + q + wobbleX(k, b.id * 5) * 0.8) - i0, j = Math.floor(y + o) - j0;
          if (i >= 0 && j >= 0 && i < kw && j < kh && K[j * kw + i] === 0) K[j * kw + i] = 3;
        }
      }
    }
    const G = GRASS[season];
    const D = DIRT[season];
    const Wt = WATER[season];
    const soil = SOIL[season];
    for (let q = 0; q < ph; q++) for (let p = 0; p < pw; p++) {
      const n = (q + E) * kw + p + E;
      const i = p + px + M * S, j = q + py + M * S;
      const k = K[n];
      const up = K[n - kw];
      const lf = K[n - 1];
      const s = speck(i, j);
      let c: number;
      if (k === 1) {
        const land = (d: number) => K[n - kw * d] !== 1 || K[n + kw * d] !== 1 || K[n - d] !== 1 || K[n + d] !== 1;
        if (up !== 1) c = BANK[0];
        else if (K[n - kw * 2] !== 1) c = BANK[1];
        else if (K[n - kw * 4] !== 1) c = Wt[0];
        else if (land(1)) c = season === 3 ? SNOW[1] : FOAM;
        else c = tone(Wt, (land(4) ? 0.72 : land(9) ? 0.5 : 0.28) + (patch(i * 2, j * 5) - 0.5) * 0.35 + (s > 0.97 ? 0.3 : 0), i, j);
      } else if (k === 3) {
        const edge = up !== 3 && up !== 6 ? -0.42 : lf !== 3 && lf !== 6 ? -0.2 : K[n + kw] !== 3 && K[n + kw] !== 6 ? 0.16 : 0;
        c = tone(D, 0.36 + patch(i * 2, j * 2) * 0.5 + (s > 0.94 ? 0.35 : s < 0.06 ? -0.3 : 0) + edge, i, j);
      } else if (k === 6) {
        const row = (j >> 2) & 1;
        const cx = (i + row * 3) % 6;
        c = (j & 3) === 0 || cx === 0 ? COBBLE[season][0] : tone(COBBLE[season], 0.42 + hash2(Math.floor((i + row * 3) / 6) * 91 + (j >> 2) * 7 + 9, 44) * 0.4 + ((j & 3) === 1 ? 0.2 : 0), i, j);
      } else if (k === 4) {
        const row = j & 7;
        const tx = (i + Math.round(wobbleX(i, j) * 4.5)) >> 4, ty = (j + Math.round(wobbleY(i, j) * 4.5)) >> 4;
        if (this.fallow[(ty - M) * W.w + tx - M]) {
          // nobody ploughs it: the ridges are still there, under thistles and coarse grass
          c = s < 0.1 ? soil[1] : s > 0.9 ? (season === 3 ? soil[0] : MOSS[s > 0.96 ? 2 : 0]) : tone(G, 0.05 + patch(i * 2, j * 2) * 0.6 + (row < 2 ? 0.25 : row > 5 ? -0.2 : 0), i, j);
          if (season === 1 && s > 0.985) c = FLOWER[3];
        } else {
          c = tone(soil, (row < 2 ? 0.9 : row > 5 ? 0.05 : 0.5) + (s - 0.5) * 0.4, i, j);
          if (up !== 4) c = soil[0];
          const thin = this.worn * 0.75;
          if (row < (season === 0 ? 3 : 5) && hash2((i >> 1) * 131 + (j >> 3) * 17 + 3, 45) > (season === 0 ? 0.45 : season === 3 ? 0.8 : 0.12) + thin * 0.8 && s > 0.2) c = SPROUT[season][row < 2 ? 1 : 0];
        }
      } else {
        const v = patch(i, j);
        let t = 0.1 + v * 0.75 + (k === 8 ? 0.14 : 0);
        if (s > 0.955) t += 0.32;
        else if (s < 0.05) t -= 0.32;
        if (up === 3 || up === 1 || up === 4) t += 0.2;
        c = tone(G, t, i, j);
        if (season < 2 && s > (k === 8 ? 0.985 : v > 0.56 ? 0.9935 : 0.999)) c = FLOWER[(i * 7 + j * 3) % 5];
        if (season === 2 && s > 0.988) c = SPROUT[2][s > 0.994 ? 1 : 0];
      }
      g.buf[q * pw + p] = c;
    }
    // where a house once stood the ground keeps its shape: a low bank with grass on it
    for (const b of W.buildings) if (b.gone && hits(b.x * S, b.y * S, b.w * S, b.h * S)) {
      const X = b.x * S + 2, Y = b.y * S + 6, w = b.w * S - 4, h = b.h * S - 8;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const e = Math.min(x, y, w - 1 - x, h - 1 - y) + wobbleX((X + x) * 3, (Y + y) * 3);
        const i = X + x - px + E, j = Y + y - py + E;
        if (e < 0 || e > 3 || i < 0 || j < 0 || i >= kw || j >= kh || K[j * kw + i] !== 0) continue;
        if (y < 4 || x < 4) g.set(X + x, Y + y, tone(G, 0.75 + patch(X + x, Y + y) * 0.25, X + x, Y + y));
        else g.shade(X + x, Y + y, 0.84);
      }
    }

    // --- bridges, fences, then everything that stands up, back to front
    for (let y = Math.max(0, y0 - 1); y < Math.min(W.h, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x < Math.min(W.w, x1 + 1); x++) {
      if (this.tile(x, y) !== TILE.BRIDGE) continue;
      const across = isRoad(this.tile(x - 1, y)) || isRoad(this.tile(x + 1, y));
      const X = x * S;
      const Y = y * S;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const p = across ? i : j;
        g.set(X + i, Y + j, p % 4 === 3 ? WALL.wood[0] : speck(X + (across ? i >> 2 : i), Y + (across ? j : j >> 2)) < 0.3 ? WALL.wood[2] : WALL.wood[1]);
      }
      if (across) {
        for (const [e, dy] of [[-1, 0], [1, 13]] as const) if (!isRoad(this.tile(x, y + e))) {
          g.rect(X, Y + dy, S, 1, WALL.wood[2]);
          g.rect(X, Y + dy + 1, S, 2, BEAM);
          g.rect(X + 2, Y + dy - 2, 2, 4, BEAM);
          g.rect(X + 11, Y + dy - 2, 2, 4, BEAM);
        }
      } else for (const [e, dx] of [[-1, 0], [1, 14]] as const) if (!isRoad(this.tile(x + e, y))) g.rect(X + dx, Y, 2, S, BEAM);
    }

    for (const b of W.buildings) if (millOf(b) === 'water' && !b.gone && b.work?.is !== 'new') {
      const [f, far] = race(b, this.way);
      if (hits((b.x - far - 1) * S, (b.y + b.h - 1) * S, (b.w + far * 2 + 2) * S, S * 2)) leat(g, b, season, f, far, (x) => isRoad(this.tile(Math.floor(x / S), b.y + b.h - 1)));
    }
    const things: { y: number; draw: () => void }[] = [];
    const post = ink('#6e5238');
    const rail = ink('#94714d');
    for (const b of W.buildings) {
      const f = b.field;
      if (!f || b.gone || !hits(f.x * S - 4, f.y * S - 14, f.w * S + 8, f.h * S + 24)) continue;
      const X = f.x * S;
      const Y = f.y * S;
      const w = f.w * S;
      const hh = f.h * S;
      const left = idle(b);
      const stands = (n: number) => !left || hash2(n + b.id * 99, 33) < 0.45; // a fence nobody mends loses its rails
      for (const y of [Y - 2, Y + hh]) things.push({ y: y + 4, draw: () => {
        for (let x = X; x < X + w; x++) if (Math.abs(x - X - w / 2) > 9 && stands((x - X) >> 3)) {
          const upright = (x - X) % 8 < 2;
          if (upright) g.rect(x, y - 3, 1, 6, post);
          else { g.set(x, y - 2, rail); g.set(x, y, rail); }
          g.shade(x + 1, y + 3, 0.8);
        }
      } });
      things.push({ y: Y, draw: () => { for (let y = Y; y < Y + hh; y++) for (const x of [X - 1, X + w]) if (stands((y - Y) >> 3)) { if ((y - Y) % 8 < 3) g.rect(x, y - 2, 1, 1, post); else g.set(x, y, rail); } } });
      // a scarecrow keeps watch
      const sx = X + Math.floor(w * (0.3 + hash2(b.id, 31) * 0.4));
      const sy = Y + Math.floor(hh * (0.35 + hash2(b.id, 32) * 0.3));
      if (season !== 3 && !left) things.push({ y: sy, draw: () => {
        g.rect(sx, sy - 9, 1, 10, post);
        g.rect(sx - 4, sy - 7, 9, 1, post);
        g.rect(sx - 2, sy - 7, 5, 4, ink('#7a4a3a'));
        g.rect(sx - 1, sy - 10, 3, 3, ink('#dcbf82'));
        g.rect(sx - 2, sy - 11, 5, 1, ink('#5a4028'));
      } });
    }
    const set = trees(season);
    for (let y = Math.max(-M, y0 - 2); y < Math.min(W.h + M, y1 + 2); y++) for (let x = Math.max(-M, x0 - 2); x < Math.min(W.w + M, x1 + 2); x++) {
      const t = this.tile(x, y);
      const cut = t === STUMPS || t === SAPLINGS;
      if (t !== TILE.FOREST && t !== TILE.PARK && t !== TILE.GRASS && !cut) continue;
      const n = spotId(x, y);
      if (this.taken.has(n)) continue;
      const X = x * S;
      const Y = y * S;
      if (cut || t === TILE.FOREST || (t === TILE.PARK && hash2(n, 6) < 0.16)) {
        const conifer = patch(x * 14, y * 14) > 0.53 ? 0.8 : 0.12;
        const k = hash2(n, 5) < conifer && t !== TILE.PARK ? 9 + Math.floor(hash2(n, 7) * 4) : Math.floor(hash2(n, 7) * 9);
        const fx = X + 8 + Math.floor((hash2(n, 8) - 0.5) * 9);
        const fy = Y + 13 + Math.floor((hash2(n, 9) - 0.5) * 7);
        if (t === STUMPS) { things.push({ y: fy, draw: () => stump(g, fx, fy, n, season) }); continue; }
        const young = t === SAPLINGS, s = young ? saplings(season)[k > 8 ? 4 + (k & 1) : k & 3] : set[k];
        things.push({ y: fy, draw: () => { if (young) g.shadeOval(fx + 2, fy, 4, 2, 0.75); else g.shadeOval(fx + 4, fy - 1, 9, 4, 0.7); g.blit(s, fx - (s.w >> 1), fy - s.h + (young ? 1 : 3)); } });
      } else if (t === TILE.GRASS) {
        const by = [this.tile(x - 1, y), this.tile(x + 1, y), this.tile(x, y - 1), this.tile(x, y + 1)];
        const home = by.includes(TILE.BUILDING);
        const wet = by.includes(TILE.WATER);
        const h = hash2(n, 10);
        if (home && h < (this.counted ? 0.27 : 0.34) && this.tile(x, y - 1) !== TILE.BUILDING) things.push({ y: Y + 10, draw: () => {
          const bx = X + 2 + Math.floor(hash2(n, 11) * 3);
          if (h < 0.2) { g.shadeOval(bx + 7, Y + 11, 6, 2, 0.75); g.blit(shrub(season, Math.floor(h * 40)), bx, Y + 3); }
          else if (h < 0.27) { // a barrel
            g.shadeOval(bx + 5, Y + 11, 4, 2, 0.75);
            g.rect(bx, Y + 3, 6, 8, WALL.wood[1]);
            g.rect(bx, Y + 3, 1, 8, WALL.wood[2]);
            g.rect(bx, Y + 5, 6, 1, LINE);
            g.rect(bx, Y + 9, 6, 1, LINE);
            g.rect(bx + 1, Y + 3, 4, 1, season === 3 ? SNOW[3] : WALL.wood[0]);
          } else for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) { // firewood
            g.rect(bx + k * 3 + r, Y + 9 - r * 2, 3, 2, BARK[1]);
            g.set(bx + k * 3 + r + 1, Y + 9 - r * 2, ink('#c79a63'));
          }
        } });
        else if (wet && h < 0.5) things.push({ y: Y + 9, draw: () => { // reeds and stones by the water
          if (h < 0.16) { g.rect(X + 4, Y + 8, 5, 3, WALL.stone[1]); g.rect(X + 5, Y + 7, 3, 1, WALL.stone[2]); g.rect(X + 4, Y + 11, 5, 1, WALL.stone[0]); }
          else for (let k = 0; k < 4; k++) { const rx = X + 3 + k * 2 + (k % 2); g.rect(rx, Y + 5 - (k % 3), 1, 6 + (k % 3), G[k % 2]); if (season < 3) g.rect(rx, Y + 4 - (k % 3), 1, 2, BARK[1]); }
        } });
        else if (h > 0.965) things.push({ y: Y + 10, draw: () => { g.shadeOval(X + 9, Y + 11, 6, 2, 0.8); g.blit(shrub(season, Math.floor(hash2(n, 12) * 4)), X + 2, Y + 3); } });
      }
    }
    for (const b of W.buildings) {
      if (b.gone || !hits((b.x - 2) * S, (b.y - 3) * S, (b.w + 4) * S, (b.h + 5) * S)) continue;
      const X = b.x * S;
      const Y = b.y * S;
      const w = b.w * S;
      const h = b.h * S;
      if (b.type === 'park') {
        pond(g, X + (w >> 1), Y + (h >> 1), 15, 9, season, false);
        for (const [x, y] of [[X + 10, Y + h - 12], [X + w - 26, Y + h - 12]]) things.push({ y: y + 6, draw: () => {
          g.shadeRect(x + 1, y + 5, 14, 2, 0.75);
          g.rect(x, y, 14, 2, WALL.wood[2]);
          g.rect(x, y + 3, 14, 2, WALL.wood[1]);
          g.rect(x + 1, y + 5, 1, 2, LINE);
          g.rect(x + 12, y + 5, 1, 2, LINE);
        } });
        continue;
      }
      if (b.type === 'plaza') {
        const cx = X + (w >> 1);
        const cy = Y + (h >> 1);
        if (!this.paved) things.push({ y: cy + 5, draw: () => { // no more than a well, dug in the middle of the green
          g.shadeOval(cx + 2, cy + 3, 9, 5, 0.75);
          pond(g, cx, cy, 5, 3, season, true);
          for (const a of [cx - 7, cx + 6]) { g.rect(a, cy - 10, 2, 12, WALL.wood[1]); g.rect(a, cy - 10, 1, 12, WALL.wood[2]); }
          g.rect(cx - 7, cy - 11, 15, 2, WALL.wood[2]);
          g.rect(cx, cy - 9, 1, 6, ink('#cbb58a'));
          g.rect(cx - 1, cy - 4, 3, 3, WALL.wood[1]);
        } });
        else things.push({ y: cy + 12, draw: () => {
          g.shadeOval(cx + 3, cy + 3, 15, 11, 0.75);
          pond(g, cx, cy, 11, 8, season, true);
          g.rect(cx - 2, cy - 10, 4, 11, WALL.stone[1]);
          g.rect(cx - 2, cy - 10, 1, 11, WALL.stone[2]);
          g.rect(cx - 4, cy - 11, 8, 2, WALL.stone[2]);
          if (season !== 3) for (const [q, r] of [[-5, -8], [5, -8], [-6, -5], [6, -5], [-6, -2], [6, -2]]) g.set(cx + q, cy + r, FOAM);
        } });
        continue;
      }
      // shadows lie to the lower right, of whatever has a roof on
      if (!(b.ruin && !b.work) && !(b.work?.is === 'new' && stepOf(b) < 6) && millOf(b) !== 'wind') {
        for (let j = 0; j < h - 2; j++) for (let i = 0; i < 7; i++) if (j > i) g.shade(X + w - 1 + i, Y + 2 + j, 0.68);
        g.shadeRect(X + 3, Y + h - 1, w + 1, 3, 0.68);
      }
      const p = picture(b, season, sim.day, this.room(b));
      if (p.windows.length) this.windows.set(b.id, p.windows);
      if (p.chimney) this.chimneys.set(b.id, p.chimney);
      if (p.spots.length) this.spots.set(b.id, p.spots);
      if (p.trade) this.trades.set(b.id, p.trade);
      if (p.trade?.hub && b.employees.length && !b.closed && !b.work) { const [sx, sy] = p.trade.post!; things.push({ y: Y + h + 1, draw: () => { for (let k = 0; k < 3; k++) sack(g, sx + 6 + k * 5, sy - 1 - (k & 1) * 2, k); } }); }
      const at = reach(b);
      things.push({ y: Y + h, draw: () => g.blit(p.pix, at.x, at.y) });
      const at2 = this.stands(b), hull = onStocks(b);
      at2.slice(0, cartsAt(b)).forEach(([x, y]) => things.push({ y, draw: () => cart(g, x, y, '', (b.id + x) & 1, false) }));
      if (hull >= 0 && at2.length > cartsAt(b)) { const [x, y] = at2[at2.length - 1]; things.push({ y, draw: () => stocks(g, y > b.y * S + h && x > b.x * S ? x + 6 : x - 2, y, hull) }); }
    }
    const q = this.bank;
    if (q && this.fleet.length && hits((Math.min(...q.edge) - 2) * S, (q.y - 1) * S, (Math.max(...q.edge) - Math.min(...q.edge) + 6) * S, (q.edge.length + 2) * S)) {
      jetty(g, (q.edge[2] + 1) * S - 3, (q.y + 2) * S + 7, 17, season);
      this.fleet.forEach((b, k) => things.push({ y: b.y, draw: () => moored(g, b.x, b.y, k, season, b.ashore) }));
    }
    for (const [id, c] of this.camps) if (hits(c.x * S - 8, c.y * S - 16, c.w * S + 16, c.h * S + 24)) {
      const [tx, ty] = c.tent, [fx, fy] = c.fire;
      things.push({ y: ty, draw: () => tent(g, tx, ty, c.many, id, season) });
      things.push({ y: fy - 2, draw: () => hearth(g, fx, fy) });
      things.push({ y: ty + 3, draw: () => bundles(g, tx + (c.w > 2 ? 2 : -13), ty + 5, c.many ? 3 : 2, id, season) });
    }
    for (const [id, p] of this.pens) {
      const b = W.buildings[id], n = rick(b), hay = p.hay;
      if (p.fence && hits(p.x * S - 8, p.y * S - 16, p.w * S + 16, p.h * S + 24)) things.push({ y: p.y * S - 99, draw: () => paddock(g, p, season, heads(herd(b))) });
      if (hay && n && hits(hay[0] - 24, hay[1] - 34, 48, 40)) things.push({ y: hay[1], draw: () => haystack(g, hay[0], hay[1], p.fence ? n : Math.min(3, n), season) });
    }
    for (const [x, y] of this.lamps) if (hits(x - 3, y - 19, 10, 22)) things.push({ y, draw: () => {
      g.shadeRect(x + 1, y, 5, 1, 0.7);
      g.rect(x, y - 13, 1, 14, LINE);
      g.rect(x - 1, y, 3, 1, LINE);
      g.rect(x - 1, y - 16, 3, 3, ink('#f0d791'));
      g.rect(x - 1, y - 17, 3, 1, LINE);
    } });
    things.sort((a, b) => a.y - b.y);
    for (const t of things) t.draw();

    // the far country fades away
    if (x0 < 10 - M || y0 < 10 - M || x1 > W.w + M - 10 || y1 > W.h + M - 10) for (let q = 0; q < ph; q++) for (let p = 0; p < pw; p++) {
      const i = p + px + M * S, j = q + py + M * S;
      const e = Math.min(i, j, tw * S - 1 - i, th * S - 1 - j) / S;
      if (e < 10 && (e / 10) * 1.15 < BAYERISH(i, j)) g.buf[q * pw + p] = FAR;
    }
    this.cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(g.buf.buffer as ArrayBuffer), pw, ph), px + M * S, py + M * S);
  }

  /** Where the carts of a workplace stand: in front of it or beside it, wherever there is room. A boat being made there takes one place more. */
  private stands(b: Building): [number, number][] {
    const n = cartsAt(b) + (onStocks(b) >= 0 ? 1 : 0);
    if (!n || (b.ruin && !b.work)) return [];
    const clear = (x: number, y: number) => { const t = this.tile(x, y); return t === TILE.GRASS || t === TILE.ROAD || t === TILE.PLAZA; };
    const X = b.x * S, Y = b.y * S, w = b.w * S, h = b.h * S, low = b.y + b.h;
    const out: [number, number][] = [];
    if (!b.work && clear(b.x + b.w - 1, low) && clear(b.x + b.w - 2, low)) out.push([X + w - 23, Y + h + 12]);
    if (clear(b.x + b.w, low - 1) && clear(b.x + b.w + 1, low - 1)) out.push([X + w + 3, Y + h - 4]);
    if (clear(b.x, low) && clear(b.x + 1, low)) out.push([X - 5, Y + h + 13]);
    if (clear(b.x - 1, low - 1) && clear(b.x - 2, low - 1)) out.push([X - 26, Y + h - 4]);
    return out.slice(0, n);
  }
}

/** The whole town at once. */
export function paintTown(sim: Simulation, season: number, old?: HTMLCanvasElement): Layer {
  const L = new Layer(sim, season, old);
  L.work(Infinity, 0, 0);
  return L;
}

const FLOOR = inks(['#5a4030', '#7a583e', '#94704e']);
const RUG = inks(['#8f3d3a', '#3f5f8a', '#4d7a55', '#8a6a35']);
/** The inside of a building with its roof lifted off. */
export function paintRoom(b: Building): HTMLCanvasElement {
  const w = b.w * S;
  const h = b.h * S;
  const g = new Pix(w, h);
  const stone = b.type === 'workshop' || b.type === 'townhall' || b.type === 'clinic';
  const wall = WALL[look(b).wall];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = stone ? ((y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 4) % 8 === 0) ? WALL.stone[0] : WALL.stone[1]) : y % 5 === 4 ? FLOOR[0] : speck(x >> 3, Math.floor(y / 5)) < 0.35 ? FLOOR[2] : FLOOR[1];
    if (b.type === 'farm') c = speck(x, y) < 0.5 ? ink('#a98544') : ink('#8f6d38');
    if (x < 3 || x >= w - 3 || y >= h - 3) c = x === 2 || x === w - 3 || y === h - 3 ? wall[0] : wall[2];
    else if (y < 8) c = y === 7 ? wall[0] : y < 2 ? wall[2] : wall[1];
    g.set(x, y, c);
  }
  g.shadeRect(3, 8, w - 6, 2, 0.75);
  const mid = w >> 1;
  g.rect(mid - 3, h - 3, 6, 3, DOOR[2]);
  const table = (x: number, y: number, a: number, d: number) => { g.shadeRect(x + 1, y + d, a, 2, 0.7); g.rect(x, y, a, d, WALL.wood[2]); g.rect(x, y + d - 1, a, 1, WALL.wood[0]); };
  const bed = (x: number, y: number, k: number) => { g.rect(x, y, 7, 11, WALL.wood[0]); g.rect(x + 1, y + 1, 5, 3, ink('#efe8d8')); g.rect(x + 1, y + 4, 5, 6, RUG[k % 4]); };
  const hearth = (x: number) => { g.rect(x, 2, 10, 8, WALL.stone[1]); g.rect(x + 2, 5, 6, 5, LINE); if (cold(b)) g.rect(x + 3, 9, 4, 1, WALL.stone[0]); else { g.rect(x + 3, 7, 4, 3, ink('#e8803a')); g.rect(x + 4, 6, 2, 3, ink('#f7cf5a')); } }; // a cold one has ash in it
  if (b.type === 'house') {
    const n = Math.max(1, Math.min(b.residents.length, Math.floor((w - 20) / 9)));
    for (let k = 0; k < n; k++) bed(5 + k * 9, 9, b.id + k);
    hearth(w - 14);
    g.rect(mid - 7, h - 15, 14, 8, RUG[b.id % 4]);
    g.rect(mid - 6, h - 14, 12, 1, ink('#e6d3a0'));
    if (h > 34) table(w - 16, h - 16, 10, 6);
  } else if (b.type === 'tavern') {
    g.rect(4, 12, w - 20, 4, WALL.wood[2]);
    g.rect(4, 15, w - 20, 3, WALL.wood[0]);
    for (let x = 6; x < w - 18; x += 5) g.rect(x, 3, 3, 4, inks(['#c98a3a', '#7fae4a', '#b05a48'])[(x * 3) % 3]);
    hearth(w - 14);
    for (let x = 6; x + 9 < w - 4; x += 14) table(x, h - 17, 9, 6);
  } else if (b.type === 'school') {
    g.rect(mid - 12, 1, 24, 6, ink('#27453a'));
    g.rect(mid - 9, 3, 10, 1, ink('#d9e4dc'));
    for (let y = 14; y < h - 8; y += 9) for (let x = 7; x + 9 < w - 4; x += 14) table(x, y, 9, 4);
  } else if (b.type === 'clinic') for (let x = 6; x + 7 < w - 4; x += 11) bed(x, 9, 1);
  else if (millOf(b)) { // the stones, the hopper over them, and sacks
    for (let y = -8; y <= 8; y++) for (let x = -11; x <= 11; x++) { const d = (x * x) / 121 + (y * y) / 64; if (d < 1) g.set(mid + x, 21 + y, d > 0.82 ? WALL.wood[1] : d < 0.05 ? LINE : WALL.stone[Math.abs(x * 2 + y) % 5 === 0 ? 0 : 2]); }
    g.rect(mid - 4, 10, 8, 5, WALL.wood[2]); g.rect(mid - 3, 15, 6, 2, WALL.wood[0]);
    for (let k = 0; k < 5; k++) sack(g, 5 + k * 6 + (k > 2 ? 8 : 0), h - 7 - (k & 1), k);
  } else if (b.type === 'workshop') {
    hearth(5);
    table(18, 10, Math.max(10, w - 26), 5);
    g.rect(mid - 4, h - 16, 8, 3, LINE);
    g.rect(mid - 2, h - 13, 4, 4, ink('#4b4e58'));
  } else if (b.type === 'townhall') {
    g.rect(mid - 5, 8, 10, h - 11, RUG[0]);
    table(mid - 13, 14, 26, 8);
  } else if (b.type === 'farm') for (let x = 6; x + 9 < w - 4; x += 12) { g.rect(x, 9, 9, 8, ink('#d1a63f')); g.rect(x, 9, 9, 2, ink('#eccb6a')); g.rect(x + 4, 9, 1, 8, ink('#a07c2c')); }
  return g.canvas();
}

// The land the towns stand on: an island with mountains, forests, rivers and a coast.
// Where a town sits decides what it is good at, which is what gives towns a reason to trade.
import { RNG, clamp01, hash2 } from './rng.ts';
import { WAYS, survey, type Ford, type Gang, type Made } from './ways.ts';
import { IRON, lode } from './iron.ts';

export const LAND = { DEEP: 0, SHALLOW: 1, PLAIN: 2, FOREST: 3, HILL: 4, MOUNTAIN: 5, RIVER: 6, BEACH: 7 } as const;
/** effort to cross a tile; 0 = impassable */
export const COST = [0, 0, 1, 1.7, 2.3, 6, 2.6, 1.2];
export const TRAVEL_PER_DAY = 24; // effort a party covers in a day
export const TRACK = 0.55; // effort on a worn track, against 1 on open ground of the same kind

export interface Site {
  x: number;
  y: number;
  land: number; // how well fields do here
  craft: number; // how good the ore, timber and clay are
  kind: string;
}
export interface Route {
  path: number[]; // tile indices, from -> to
  cost: number;
  days: number;
}

export class Region {
  w = 150;
  h = 96;
  tiles: Uint8Array;
  elev: Float32Array;
  road: Uint8Array; // 0 nothing to see, 1 a trodden path, 2 a track that carts use, 3 a made and kept road
  cleared?: Uint8Array; // woods.ts: 0 as it was, 1 felled, 2 growing back
  sites: Site[] = [];
  routes = new Map<number, Route>();
  // ways.ts. None of these is there while its switches are off.
  worn?: Float32Array; // 0..1 per tile: how far feet and wheels have worn the ground bare
  use?: Float32Array; // parties that cross the tile in a year, as the last years went
  fords: Ford[] = []; // where they cross a river, and which towns they come from
  bridges?: Made[];
  paved?: Made[]; // stretches of made road, one per tile
  gangs: Gang[] = []; // townsfolk out working on a road or a bridge
  season = 0; // the one the routes were last worked out for
  version = 0; // goes up when a road on the map looks different
  // iron.ts
  ore?: Uint8Array; // 1 where ore can be dug
  pits?: { i: number; by: number; since: number; last: number }[]; // where the town on site `by` digs and smelts, since when, and the day it last did

  constructor(rng: RNG, wanted: number) {
    const { w, h } = this;
    const n = w * h;
    this.tiles = new Uint8Array(n);
    this.elev = new Float32Array(n);
    this.road = new Uint8Array(n);
    const salt = rng.int(1, 1e6);
    const noise = (x: number, y: number, k: number) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const fx = x - ix;
      const fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const v = (a: number, b: number) => hash2(a + salt * 7 + k * 131, b + salt * 3 + k * 57);
      return (v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx) * (1 - sy) + (v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx) * sy;
    };
    const fbm = (x: number, y: number, k: number) =>
      noise(x / 30, y / 30, k) * 0.5 + noise(x / 15, y / 15, k + 1) * 0.27 + noise(x / 7, y / 7, k + 2) * 0.15 + noise(x / 3, y / 3, k + 3) * 0.08;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x - w / 2) / (w / 2);
        const dy = (y - h / 2) / (h / 2);
        const edge = Math.max(Math.abs(dx), Math.abs(dy)) * 0.6 + Math.hypot(dx, dy) * 0.4;
        this.elev[y * w + x] = fbm(x, y, 0) + 0.24 - Math.pow(edge, 3.2) * 0.62;
      }
    const sorted = Array.from(this.elev).sort((a, b) => a - b);
    const at = (q: number) => sorted[Math.floor(q * (n - 1))];
    const sea = at(0.33);
    const hill = at(0.8);
    const peak = at(0.925);
    for (let i = 0; i < n; i++) {
      const e = this.elev[i];
      const x = i % w;
      const y = (i / w) | 0;
      const wet = fbm(x + 400, y + 400, 9);
      this.tiles[i] =
        e < sea - 0.07 ? LAND.DEEP : e < sea ? LAND.SHALLOW : e > peak ? LAND.MOUNTAIN : e > hill ? LAND.HILL : e < sea + 0.012 ? LAND.BEACH : wet > 0.53 ? LAND.FOREST : LAND.PLAIN;
    }

    // rivers: spread inland from the sea always taking the lowest ground, then let water run back down
    // (the uneven ground is what makes them wander)
    const rough = (j: number, k: number) => hash2(j, salt + k) * 0.5 + hash2(((j % w) >> 1) + 999, (((j / w) | 0) >> 1) + salt + k) * 0.9;
    const down = this.flood((_i, j) => 0.03 + Math.max(0, this.elev[j] - sea + 0.08) * 1.6 + rough(j, 5) * 0.35, (i) => this.tiles[i] <= LAND.SHALLOW).prev;
    const springs: number[] = [];
    for (let t = 0; t < 4000 && springs.length < 7; t++) {
      const i = rng.int(0, n);
      if (this.tiles[i] !== LAND.MOUNTAIN && this.tiles[i] !== LAND.HILL) continue;
      if (springs.some((s) => Math.hypot((s % w) - (i % w), ((s / w) | 0) - ((i / w) | 0)) < 17)) continue;
      springs.push(i);
    }
    for (let s of springs) for (let g = 0; g < 400 && s >= 0 && this.tiles[s] > LAND.SHALLOW; g++) {
      if (this.tiles[s] === LAND.RIVER) break;
      this.tiles[s] = LAND.RIVER;
      s = down[s];
    }

    // sites: on the main body of land, near water, well apart
    const label = new Int32Array(n).fill(-1);
    let main = -1;
    let size = 0;
    for (let i = 0; i < n; i++) {
      if (label[i] >= 0 || !COST[this.tiles[i]]) continue;
      const q = [i];
      label[i] = i;
      for (let k = 0; k < q.length; k++) for (const j of this.near(q[k])) if (label[j] < 0 && COST[this.tiles[j]]) { label[j] = i; q.push(j); }
      if (q.length > size) { size = q.length; main = i; }
    }
    const share = (i: number, r: number, want: number[]) => {
      let c = 0;
      let k = 0;
      const x0 = i % w;
      const y0 = (i / w) | 0;
      for (let y = Math.max(0, y0 - r); y <= Math.min(h - 1, y0 + r); y++)
        for (let x = Math.max(0, x0 - r); x <= Math.min(w - 1, x0 + r); x++) {
          k++;
          if (want.includes(this.tiles[y * w + x])) c++;
        }
      return c / k;
    };
    const cands: { i: number; s: number }[] = [];
    for (let i = 0; i < n; i++) {
      const t = this.tiles[i];
      const x = i % w;
      const y = (i / w) | 0;
      if (label[i] !== main || (t !== LAND.PLAIN && t !== LAND.FOREST && t !== LAND.HILL) || x < 9 || y < 9 || x > w - 10 || y > h - 9) continue;
      if (rng.chance(0.6)) continue;
      cands.push({ i, s: Math.min(0.16, share(i, 3, [LAND.RIVER])) * 4 + Math.min(0.3, share(i, 4, [LAND.SHALLOW, LAND.BEACH])) + rng.next() * 0.55 - (t === LAND.HILL ? 0.12 : 0) });
    }
    cands.sort((a, b) => b.s - a.s);
    const picked: number[] = [];
    for (let gap = 27; gap >= 13 && picked.length < wanted; gap -= 2)
      for (const c of cands) {
        if (picked.length >= wanted) break;
        if (picked.every((p) => Math.hypot((p % w) - (c.i % w), ((p / w) | 0) - ((c.i / w) | 0)) >= gap)) picked.push(c.i);
      }
    const raw = picked.map((i) => ({
      i,
      food: share(i, 8, [LAND.PLAIN]) + share(i, 8, [LAND.RIVER]) * 2.5 + share(i, 8, [LAND.SHALLOW]) * 0.7,
      ore: share(i, 9, [LAND.HILL]) + share(i, 9, [LAND.MOUNTAIN]) * 1.4 + share(i, 9, [LAND.FOREST]) * 0.45,
      sea: share(i, 6, [LAND.SHALLOW, LAND.DEEP]),
      river: share(i, 4, [LAND.RIVER]),
      wood: share(i, 8, [LAND.FOREST]),
    }));
    const norm = (v: number, all: number[]) => {
      const lo = Math.min(...all);
      const hi = Math.max(...all);
      return hi > lo ? (v - lo) / (hi - lo) : 0.5;
    };
    const foods = raw.map((r) => r.food);
    const ores = raw.map((r) => r.ore);
    for (const r of raw) {
      const f = norm(r.food, foods);
      const o = norm(r.ore, ores);
      this.sites.push({
        x: r.i % w,
        y: (r.i / w) | 0,
        land: 0.42 + 0.48 * f,
        craft: 0.18 + 0.44 * o,
        kind: r.sea > 0.2 ? 'coastal town' : o > 0.6 && o > f ? 'hill town' : r.wood > 0.42 ? 'woodland town' : r.river > 0.02 ? 'river town' : 'market town',
      });
    }
    if (IRON.ore) this.ore = lode(this, salt);
  }

  near(i: number): number[] {
    const out: number[] = [];
    const x = i % this.w;
    if (x > 0) out.push(i - 1);
    if (x < this.w - 1) out.push(i + 1);
    if (i >= this.w) out.push(i - this.w);
    if (i + this.w < this.tiles.length) out.push(i + this.w);
    return out;
  }

  /** Cheapest paths outward from every tile that satisfies `from`. */
  flood(step: (i: number, j: number) => number, from: (i: number) => boolean) {
    const n = this.tiles.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const heap: [number, number][] = [];
    const push = (d: number, i: number) => {
      let c = heap.length;
      heap.push([d, i]);
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (heap[p][0] <= d) break;
        heap[c] = heap[p];
        c = p;
      }
      heap[c] = [d, i];
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[i] = heap[c];
          i = c;
        }
        heap[i] = last;
      }
      return top;
    };
    for (let i = 0; i < n; i++) if (from(i)) { dist[i] = 0; push(0, i); }
    while (heap.length) {
      const [d, i] = pop();
      if (d > dist[i]) continue;
      for (const j of this.near(i)) {
        const s = step(i, j);
        if (s <= 0) continue;
        if (d + s < dist[j]) {
          dist[j] = d + s;
          prev[j] = i;
          push(d + s, j);
        }
      }
    }
    return { dist, prev };
  }

  /** (Re)draw roads between inhabited sites and work out every route. Neighbours get a road; others travel along them. */
  connect(live: number[]) {
    if (WAYS.worn) return survey(this, live);
    const S = this.sites;
    const idx = (k: number) => S[k].y * this.w + S[k].x;
    this.road.fill(0);
    const cost = (_i: number, j: number) => COST[this.tiles[j]] * (this.road[j] ? TRACK : this.bump(j));
    for (const [a, b] of this.neighbours(live)) {
      const f = this.flood(cost, (i) => i === idx(a));
      for (const i of this.trace(f.prev, idx(a), idx(b))) this.road[i] = 1;
    }
    this.chart(live, cost);
  }
  /** Two towns are neighbours if no third lies between them. The nearest first. */
  neighbours(live: number[]): [number, number][] {
    const S = this.sites, pairs: [number, number][] = [];
    const gap = (a: number, b: number) => Math.hypot(S[a].x - S[b].x, S[a].y - S[b].y);
    for (const a of live) for (const b of live) if (a < b && !live.some((c) => c !== a && c !== b && Math.max(gap(a, c), gap(b, c)) < gap(a, b))) pairs.push([a, b]);
    return pairs.sort((p, q) => gap(...p) - gap(...q));
  }
  /** Uneven ground makes roads bend the way real ones do, instead of running along the grid. */
  bump(j: number) {
    return 0.62 + hash2(j, 17) * 0.36 + hash2(((j % this.w) / 3) | 0, (((j / this.w) | 0) / 3) | 0) * 0.62;
  }
  private trace(prev: Int32Array, from: number, to: number) {
    const path = [to];
    while (path[path.length - 1] !== from && prev[path[path.length - 1]] >= 0) path.push(prev[path[path.length - 1]]);
    return path.reverse();
  }
  /** The best way from every inhabited site to every other place. */
  chart(live: number[], cost: (i: number, j: number) => number) {
    const S = this.sites;
    const idx = (k: number) => S[k].y * this.w + S[k].x;
    this.routes.clear();
    for (const a of live) {
      const f = this.flood(cost, (i) => i === idx(a));
      for (let b = 0; b < S.length; b++) {
        if (a === b) continue;
        const c = f.dist[idx(b)];
        this.routes.set(a * 100 + b, { path: this.trace(f.prev, idx(a), idx(b)), cost: c, days: Math.max(0.5, c / TRAVEL_PER_DAY) });
      }
    }
  }
  route(a: number, b: number): Route {
    const known = this.routes.get(a * 100 + b);
    if (known) return known;
    // to or from a place whose roads have grown over: straight across country, and slow going
    const S = this.sites;
    const n = Math.max(1, Math.ceil(Math.hypot(S[b].x - S[a].x, S[b].y - S[a].y)));
    const path = Array.from({ length: n + 1 }, (_, k) => Math.round(S[a].y + ((S[b].y - S[a].y) * k) / n) * this.w + Math.round(S[a].x + ((S[b].x - S[a].x) * k) / n));
    return { path, cost: n * 1.6, days: Math.max(0.2, (n * 1.6) / TRAVEL_PER_DAY) };
  }
  /** Days from a site to a tile, along the road it lies on; never, if none leads there. */
  reach(site: number, i: number): number {
    let d = Infinity;
    for (let b = 0; b < this.sites.length; b++) {
      const r = b === site ? undefined : this.routes.get(site * 100 + b), k = r ? r.path.indexOf(i) : -1;
      if (k > 0) d = Math.min(d, (r!.days * k) / (r!.path.length - 1));
    }
    return d;
  }
  /** What ways.ts has to have back. The routes too: they are those of the last survey, and the ground has been trodden since. */
  saveWays() {
    if (!WAYS.worn || !this.worn) return undefined;
    const few = (a: ArrayLike<number>) => { const out: number[] = []; for (let i = 0; i < a.length; i++) if (a[i]) out.push(i, a[i]); return out; };
    const { fords, bridges, paved, gangs, season, routes } = this;
    return { worn: few(this.worn), use: few(this.use!), road: few(this.road), fords, bridges, paved, gangs, season, routes: [...routes] };
  }
  /** False when there was nothing to load: then ways are worn in between the towns there are, as when a world begins. */
  loadWays(d: any): boolean {
    this.worn = undefined;
    if (!WAYS.worn || !d) return false;
    const many = <T extends Float32Array | Uint8Array>(a: number[], to: T): T => { to.fill(0); for (let k = 0; k < a.length; k += 2) to[a[k]] = a[k + 1]; return to; };
    const n = this.tiles.length;
    Object.assign(this, d, { worn: many(d.worn, new Float32Array(n)), use: many(d.use, new Float32Array(n)), road: many(d.road, this.road), paved: d.paved, routes: new Map(d.routes) });
    return true;
  }
  /** Where a party is, in tiles, a fraction of the way along a route. */
  along(r: Route, f: number): [number, number] {
    const k = clamp01(f) * (r.path.length - 1);
    const i = Math.floor(k);
    const a = r.path[i];
    const b = r.path[Math.min(r.path.length - 1, i + 1)];
    const t = k - i;
    const x = (j: number) => j % this.w;
    const y = (j: number) => (j / this.w) | 0;
    return [x(a) + (x(b) - x(a)) * t + 0.5, y(a) + (y(b) - y(a)) * t + 0.5];
  }
}

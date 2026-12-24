import { MENDED } from './mended.ts';
import { RNG, hash2 } from './rng.ts';
import type { Building, BType, Rect } from './types.ts';
import { MARKET_NAMES, PARK_NAMES, SURNAMES, TAVERN_NAMES, WORKSHOP_KINDS } from './names.ts';
import { WORKS } from './works.ts';

export const TILE = {
  GRASS: 0,
  WATER: 1,
  FOREST: 2,
  ROAD: 3,
  FIELD: 4,
  BUILDING: 5,
  PLAZA: 6,
  BRIDGE: 7,
  PARK: 8,
  STUMPS: 9, // felled, and
  SAPLINGS: 10, // growing back: see woods.ts
} as const;

/** movement cost to enter a tile; 0 = impassable. A person gets 12 points per tick. */
export const TILE_COST = [4, 0, 6, 2, 4, 0, 2, 2, 3, 6, 6]; // stumps and thickets are as hard to get through as the wood was, so felling moves nobody's way

const HOURS: Record<BType, { open: [number, number]; rest: number }> = {
  house: { open: [0, 24], rest: -1 },
  farm: { open: [6, 15], rest: 5 },
  workshop: { open: [8, 17], rest: 5 },
  market: { open: [7, 19], rest: -1 },
  tavern: { open: [15, 24], rest: -1 },
  school: { open: [8, 14], rest: 5 },
  clinic: { open: [8, 17], rest: -1 },
  townhall: { open: [9, 17], rest: 5 },
  park: { open: [0, 24], rest: -1 },
  plaza: { open: [0, 24], rest: -1 },
};

export interface Site extends Rect { doorX: number; doorY: number }

export class World {
  w: number;
  h: number;
  tiles: Uint8Array;
  shade: Uint8Array; // per-tile random, for rendering texture only
  buildings: Building[] = [];
  byType: Record<BType, Building[]> = {
    house: [], farm: [], workshop: [], market: [], tavern: [], school: [], clinic: [], townhall: [], park: [], plaza: [],
  };
  cx: number;
  cy: number;
  private fields = new Map<number, Uint16Array>();
  /** bumped whenever the map changes, so a renderer knows to redraw it */
  version = 0;
  /** builds one more house on a free roadside lot, if any is left */
  addHouse: () => Building | null = () => null;
  /** no room was found for another house, the last time somebody looked */
  full = false;
  noField = false; // and for another farm
  /** after loading: lanes trodden since the town was laid out have lots along them too */
  relist: () => void = () => {};
  // the woods, kept by woods.ts
  /** the tile that is being cut, -1 for none, the cubic metres still standing on it, and the hours' walk to it from the middle of town */
  piece = -1;
  standing = 0;
  far = 0;
  /** cubic metres felled since the record began: for fires, and for everything that is built */
  taken: [number, number] = [0, 0];
  /** the day each tile was last cut, for those that have not grown back whole */
  felled = new Map<number, number>();
  /** walking distance to that piece, worked out when somebody first goes there */
  woodField: Uint16Array | null = null;
  /** founds a new farm (with a field) or workshop where there is room */
  addBusiness: (type: 'farm' | 'workshop', surname: string) => Building | null = () => null;
  /** where a mill could stand, and one put there (mills.ts) */
  millSite: (water: boolean) => Site | null = () => null;
  addMill: (at: Site, name: string) => Building = () => { throw new Error('no map yet'); };

  /** `bare`: streets and plots pegged out and a market place, as planted towns began, but no houses, farms or workshops. */
  constructor(rng: RNG, population: number, townName: string, bare = false) {
    const nHouses = Math.ceil((population / 3.0) * 1.22) + 4;
    const nFarms = Math.max(3, Math.round(population / 45));
    const nWorkshops = Math.max(2, Math.round(population / 60));
    const nMarkets = Math.max(1, Math.round(population / 140));
    const nTaverns = Math.max(1, Math.round(population / 170));
    const nParks = Math.max(1, Math.round(population / 250));
    const nSchools = Math.max(1, Math.round(population / 450));
    const nClinics = Math.max(1, Math.round(population / 450));
    const nTown = nHouses + nWorkshops + nMarkets + nTaverns + nParks * 2 + nSchools * 2 + nClinics + 1;

    const sx = 9;
    const sy = 6;
    const n = Math.ceil(Math.sqrt((nTown * 1.15) / 4.4));
    const nx = n + 1;
    const ny = n;
    const W = (this.w = Math.max(104, nx * sx + 58));
    const H = (this.h = Math.max(72, ny * sy + 46));
    const tiles = (this.tiles = new Uint8Array(W * H));
    this.shade = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) this.shade[i] = rng.int(0, 256);
    const cx = (this.cx = Math.floor(W / 2));
    const cy = (this.cy = Math.floor(H / 2));
    const at = (x: number, y: number) => y * W + x;

    // --- terrain: forest patches from value noise, a meandering river, a lake
    const G = 9;
    const gw = Math.ceil(W / G) + 2;
    const gh = Math.ceil(H / G) + 2;
    const lattice = new Float32Array(gw * gh);
    for (let i = 0; i < lattice.length; i++) lattice[i] = rng.next();
    const noise = (x: number, y: number) => {
      const fx = x / G;
      const fy = y / G;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      let tx = fx - ix;
      let ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx);
      ty = ty * ty * (3 - 2 * ty);
      const a = lattice[iy * gw + ix];
      const b = lattice[iy * gw + ix + 1];
      const c = lattice[(iy + 1) * gw + ix];
      const d = lattice[(iy + 1) * gw + ix + 1];
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    };
    const townRx = (nx * sx) / 2;
    const townRy = (ny * sy) / 2;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x - cx) / (townRx + 4);
        const dy = (y - cy) / (townRy + 4);
        const out = Math.sqrt(dx * dx + dy * dy);
        const v = noise(x, y);
        if (out > 1 && v > 0.6) tiles[at(x, y)] = TILE.FOREST;
        else if (rng.chance(out > 1 ? 0.035 : 0.012)) tiles[at(x, y)] = TILE.FOREST;
      }
    }
    const riverX0 = cx - townRx - 4;
    const ph1 = rng.range(0, 6.28);
    const ph2 = rng.range(0, 6.28);
    for (let y = 0; y < H; y++) {
      const rx = Math.round(riverX0 + 5 * Math.sin(y * 0.09 + ph1) + 2.5 * Math.sin(y * 0.23 + ph2));
      const wide = Math.sin(y * 0.31 + ph1) > 0.5 ? 3 : 2;
      for (let k = 0; k < wide; k++) if (rx + k >= 0 && rx + k < W) tiles[at(rx + k, y)] = TILE.WATER;
    }
    {
      const lx = Math.round(cx + townRx + 14 + rng.range(-3, 3));
      const ly = Math.round(rng.chance(0.5) ? cy - townRy - 9 : cy + townRy + 9);
      const lr = rng.range(4, 6.5);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const d = Math.hypot((x - lx) / 1.4, y - ly) + (noise(x * 3, y * 3) - 0.5) * 3;
          if (d < lr) tiles[at(x, y)] = TILE.WATER;
        }
    }

    // --- roads: two main roads to the map edge plus a street grid with gaps
    const road = (x1: number, y1: number, x2: number, y2: number) => {
      for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++)
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
          if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
          const i = at(x, y);
          tiles[i] = tiles[i] === TILE.WATER || tiles[i] === TILE.BRIDGE ? TILE.BRIDGE : TILE.ROAD;
        }
    };
    road(2, cy, W - 3, cy);
    road(cx, 2, cx, H - 3);
    const ix0 = Math.floor(nx / 2);
    const iy0 = Math.floor(ny / 2);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= nx; i++) xs.push(cx + (i - ix0) * sx);
    for (let j = 0; j <= ny; j++) ys.push(cy + (j - iy0) * sy);
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j < ny; j++) {
        const edge = i === 0 || i === nx;
        if (xs[i] !== cx && rng.chance(edge ? 0.4 : 0.07)) continue;
        road(xs[i], ys[j], xs[i], ys[j + 1]);
      }
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i < nx; i++) {
        const edge = j === 0 || j === ny;
        if (ys[j] !== cy && rng.chance(edge ? 0.4 : 0.07)) continue;
        road(xs[i], ys[j], xs[i + 1], ys[j]);
      }
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) tiles[at(x, y)] = TILE.PLAZA;
    // prune road pieces not connected to the centre
    {
      const seen = new Uint8Array(W * H);
      const q = [at(cx, cy)];
      seen[q[0]] = 1;
      const isRoad = (i: number) => tiles[i] === TILE.ROAD || tiles[i] === TILE.BRIDGE || tiles[i] === TILE.PLAZA;
      while (q.length) {
        const i = q.pop()!;
        for (const j of [i - 1, i + 1, i - W, i + W]) {
          if (j < 0 || j >= W * H || seen[j] || !isRoad(j)) continue;
          seen[j] = 1;
          q.push(j);
        }
      }
      for (let i = 0; i < W * H; i++) {
        if (seen[i]) continue;
        if (tiles[i] === TILE.ROAD) tiles[i] = TILE.GRASS;
        else if (tiles[i] === TILE.BRIDGE) tiles[i] = TILE.WATER;
      }
    }

    // --- lots
    const free = (t: number) => t === TILE.GRASS || t === TILE.FOREST || t === TILE.STUMPS || t === TILE.SAPLINGS;
    const fits = (r: Rect) => {
      if (r.x < 2 || r.y < 2 || r.x + r.w > W - 2 || r.y + r.h > H - 2) return false;
      for (let y = r.y - 1; y <= r.y + r.h; y++)
        for (let x = r.x - 1; x <= r.x + r.w; x++) {
          const t = tiles[at(x, y)];
          const inner = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
          if (inner ? !free(t) : t === TILE.BUILDING || t === TILE.FIELD || t === TILE.PARK) return false;
        }
      return true;
    };
    const mark = (r: Rect, t: number) => {
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) tiles[at(x, y)] = t;
    };
    const sideRect = (rx: number, ry: number, side: number, w: number, h: number): Rect => {
      if (side === 0) return { x: rx - (w >> 1), y: ry - h, w, h };
      if (side === 1) return { x: rx - (w >> 1), y: ry + 1, w, h };
      if (side === 2) return { x: rx - h, y: ry - (w >> 1), w: h, h: w };
      return { x: rx + 1, y: ry - (w >> 1), w: h, h: w };
    };
    const cands: { x: number; y: number; d: number }[] = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (tiles[at(x, y)] === TILE.ROAD)
          cands.push({ x, y, d: Math.hypot((x - cx) / 1.35, y - cy) + rng.range(0, 3) });
    cands.sort((a, b) => a.d - b.d);
    const inTown = (c: { x: number; y: number }) => Math.abs(c.x - cx) <= townRx + 1 && Math.abs(c.y - cy) <= townRy + 1;
    const townCands = cands.filter(inTown);

    const place = (type: BType, name: string, w: number, h: number, startFrac: number, tile: number = TILE.BUILDING, list = townCands) => {
      const start = Math.floor(list.length * startFrac);
      for (let k = 0; k < list.length; k++) {
        const c = list[(start + k) % list.length];
        const sides = rng.shuffle([0, 1, 2, 3]);
        for (const s of sides) {
          const r = sideRect(c.x, c.y, s, w, h);
          if (!fits(r)) continue;
          mark(r, tile);
          const inside = tile === TILE.PARK;
          return this.add(type, name, r, inside ? r.x + (r.w >> 1) : c.x, inside ? r.y + (r.h >> 1) : c.y);
        }
      }
      return null;
    };

    this.add('plaza', 'Market Square', { x: cx - 2, y: cy - 2, w: 5, h: 5 }, cx, cy);
    place('townhall', 'Town Hall', 4, 3, 0);
    const surn = rng.shuffle(SURNAMES.slice());
    const marketNames = rng.shuffle(MARKET_NAMES.slice());
    const tavernNames = rng.shuffle(TAVERN_NAMES.slice());
    const parkNames = rng.shuffle(PARK_NAMES.slice());
    for (let i = 0; i < nMarkets; i++) place('market', marketNames[i % marketNames.length], 4, 3, (i / nMarkets) * 0.5);
    for (let i = 0; i < nTaverns; i++) place('tavern', tavernNames[i % tavernNames.length], 3, 3, 0.03 + (i / nTaverns) * 0.5);
    for (let i = 0; i < nClinics; i++) place('clinic', `${townName} Clinic${i ? ' ' + (i + 1) : ''}`, 3, 3, 0.05 + i * 0.3);
    for (let i = 0; i < nSchools; i++) place('school', `${townName} School${i ? ' ' + (i + 1) : ''}`, 5, 3, 0.08 + i * 0.3);
    for (let i = 0; i < nParks; i++) place('park', parkNames[i % parkNames.length], 6, 4, 0.1 + (i / nParks) * 0.5, TILE.PARK);
    for (let i = 0; i < nWorkshops && !bare; i++)
      place('workshop', `${surn[i % surn.length]} ${WORKSHOP_KINDS[i % WORKSHOP_KINDS.length]}`, 3, 3, 0.2 + rng.range(0, 0.6));
    const sizes: [number, number][] = [[3, 2], [3, 2], [2, 2], [2, 2], [3, 3]];
    for (let i = 0; i < nHouses && !bare; i++) {
      const [w, h] = rng.pick(sizes);
      if (!place('house', `House ${i + 1}`, w, h, 0) && !place('house', `House ${i + 1}`, 2, 2, 0)) break;
    }

    // --- farms along the roads leading out of town
    const farmCands = cands.filter((c) => !inTown(c));
    /** A barn on this side of the road, and where its field would lie. */
    const holding = (x: number, y: number, s: number): [Rect, Rect] | null => {
      const r = sideRect(x, y, s, 3, 2);
      if (!fits(r)) return null;
      const opts: Rect[] =
        s < 2
          ? [
              { x: r.x + r.w + 1, y: s === 0 ? y - 5 : y + 1, w: 7, h: 5 },
              { x: r.x - 8, y: s === 0 ? y - 5 : y + 1, w: 7, h: 5 },
            ]
          : [
              { x: s === 2 ? x - 5 : x + 1, y: r.y + r.h + 1, w: 5, h: 7 },
              { x: s === 2 ? x - 5 : x + 1, y: r.y - 8, w: 5, h: 7 },
            ];
      const f = opts.find(fits);
      return f ? [r, f] : null;
    };
    const placeFarm = (name: string): Building | null => {
      for (const c of farmCands) {
        for (const s of rng.shuffle([0, 1, 2, 3])) {
          const h = holding(c.x, c.y, s);
          if (!h) continue;
          const [r, f] = h;
          mark(r, TILE.BUILDING);
          mark(f, TILE.FIELD);
          const b = this.add('farm', name, r, c.x, c.y);
          b.field = f;
          return b;
        }
      }
      return null;
    };
    for (let i = 0; i < nFarms && !bare; i++) if (!placeFarm(`${surn[(i + 11) % surn.length]} Farm`)) break;

    // Lots lie along roads, and the roads were drawn for the people the town began with. When every lot is taken a lane is
    // trodden a little further out, as near the middle as there is open ground for one and for what is to stand on it. So
    // what ends a town's growth on the ground is water, fields and the edge of the map.
    const known = new Set(cands.map((c) => at(c.x, c.y)));
    const byDistance = (a: { d: number }, b: { d: number }) => a.d - b.d;
    const enlist = (x: number, y: number) => {
      const c = { x, y, d: Math.hypot((x - cx) / 1.35, y - cy) + hash2(x + 1, y + 1) * 3 };
      known.add(at(x, y));
      cands.push(c);
      if (!inTown(c)) farmCands.push(c);
    };
    const lane = (room: (x: number, y: number, side: number) => boolean, long: number): boolean => {
      const open = (x: number, y: number) => x > 1 && y > 1 && x < W - 2 && y < H - 2 && free(tiles[at(x, y)]);
      for (const c of cands) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let n = 0;
        while (n < long && open(c.x + dx * (n + 1), c.y + dy * (n + 1))) n++;
        if (n < long) continue;
        const half = (long >> 1) + 1;
        if (!(dx ? [0, 1] : [2, 3]).some((s) => room(c.x + dx * half, c.y + dy * half, s))) continue;
        for (let k = 1; k <= long; k++) {
          tiles[at(c.x + dx * k, c.y + dy * k)] = TILE.ROAD;
          enlist(c.x + dx * k, c.y + dy * k);
        }
        cands.sort(byDistance);
        farmCands.sort(byDistance);
        this.reset();
        return true;
      }
      return false;
    };
    this.relist = () => {
      for (let i = 0; i < W * H; i++) if (tiles[i] === TILE.ROAD && !known.has(i)) enlist(i % W, (i / W) | 0);
      cands.sort(byDistance);
      farmCands.sort(byDistance);
    };
    this.addBusiness = (type, surname) => {
      const build = () =>
        type === 'farm'
          ? placeFarm(`${surname} Farm`)
          : place('workshop', `${surname} ${rng.pick(WORKSHOP_KINDS)}`, 3, 3, rng.range(0.1, 0.9), TILE.BUILDING, cands);
      const room = type === 'farm' ? (x: number, y: number, s: number) => !!holding(x, y, s) : (x: number, y: number, s: number) => fits(sideRect(x, y, s, 3, 3));
      const b = build() ?? (WORKS.lanes && lane(room, type === 'farm' ? 10 : 7) ? build() : null);
      if (b) MENDED.maps ? this.reset() : this.version++;
      if (type === 'farm') this.noField = !b;
      return b;
    };
    // A water mill stands by the stream, as near the middle of town as a road comes to it, and a windmill outside the streets, where the
    // wind gets at it. A pond is taken for a stream, which is wrong, but hardly a road goes past one.
    const wet = (r: Rect) => {
      for (let y = Math.max(0, r.y - 2); y < Math.min(H, r.y + r.h + 2); y++) for (let x = Math.max(0, r.x - 2); x < Math.min(W, r.x + r.w + 2); x++) if (tiles[at(x, y)] === TILE.WATER) return true;
      return false;
    };
    this.millSite = (water) => {
      for (const c of cands) for (let s = 0; s < 4; s++) {
        const r = sideRect(c.x, c.y, s, 3, 3);
        if ((water || !inTown(c)) && fits(r) && wet(r) === water) return { ...r, doorX: c.x, doorY: c.y };
      }
      return null;
    };
    this.addMill = (r, name) => {
      mark(r, TILE.BUILDING);
      this.version++;
      return this.add('workshop', name, { x: r.x, y: r.y, w: r.w, h: r.h }, r.doorX, r.doorY);
    };
    this.addHouse = () => {
      const [w, h] = rng.pick(sizes);
      const name = `House ${this.byType.house.length + 1}`;
      const build = () => place('house', name, w, h, 0, TILE.BUILDING, cands) ?? place('house', name, 2, 2, 0, TILE.BUILDING, cands);
      const b = build() ?? (WORKS.lanes && lane((x, y, s) => fits(sideRect(x, y, s, 3, 2)), 7) ? build() : null);
      this.full = !b;
      if (b) MENDED.maps ? this.reset() : this.version++; // cached paths that now hit the new walls are dropped lazily, see dropField
      return b;
    };
  }

  private add(type: BType, name: string, r: Rect, doorX: number, doorY: number): Building {
    const hrs = HOURS[type];
    const b: Building = {
      id: this.buildings.length,
      type,
      name,
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      doorX,
      doorY,
      occupants: [],
      residents: [],
      food: 0,
      employees: [],
      slots: 0,
      ownerId: -1,
      cash: 0,
      stockFood: 0,
      stockGoods: 0,
      priceFood: 1.5,
      priceGoods: 16,
      open: hrs.open,
      restDay: hrs.rest,
      closeTick: (hrs.open[1] * 6) % 144,
      wage: 12,
      unpaidDays: 0,
      soldToday: 0,
      consigned: 0,
      landlord: -1,
      arrears: 0,
      luck: 0,
    };
    this.buildings.push(b);
    this.byType[type].push(b);
    return b;
  }

  /** forget all cached routes and tell renderers the map changed (after loading a saved world) */
  reset() {
    this.fields.clear();
    this.woodField = null;
    this.version++;
  }
  dropField(id: number) {
    this.fields.delete(id);
  }

  /** Walking-cost distance from every tile to a building's door (lazy, cached). */
  fieldTo(id: number): Uint16Array {
    let f = this.fields.get(id);
    if (!f) this.fields.set(id, (f = this.flood(this.buildings[id].doorX, this.buildings[id].doorY)));
    return f;
  }
  /** Walking-cost distance from every tile to this one. */
  flood(x0: number, y0: number): Uint16Array {
    const { w, h, tiles } = this;
    const n = w * h;
    const f = new Uint16Array(n).fill(65535);
    const src = y0 * w + x0;
    f[src] = 0;
    const heap: number[] = [src]; // key = dist * n + index
    while (heap.length) {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1] < heap[c]) c++;
          if (heap[c] >= last) break;
          heap[i] = heap[c];
          i = c;
        }
        heap[i] = last;
      }
      const d = Math.floor(top / n);
      const i = top - d * n;
      if (d > f[i]) continue;
      const x = i % w;
      for (let k = 0; k < 4; k++) {
        let j: number;
        if (k === 0) { if (x === 0) continue; j = i - 1; }
        else if (k === 1) { if (x === w - 1) continue; j = i + 1; }
        else if (k === 2) { if (i < w) continue; j = i - w; }
        else { if (i >= n - w) continue; j = i + w; }
        const c = TILE_COST[tiles[j]];
        if (!c) continue;
        const nd = d + c;
        if (nd < f[j]) {
          f[j] = nd;
          let p = heap.length;
          const key = nd * n + j;
          heap.push(key);
          while (p > 0) {
            const parent = (p - 1) >> 1;
            if (heap[parent] <= key) break;
            heap[p] = heap[parent];
            p = parent;
          }
          heap[p] = key;
        }
      }
    }
    return f;
  }
}

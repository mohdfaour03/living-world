// The island as it lies: sea, ground, rivers, roads, bridges, fields and woods, one picture for each season. It is painted a
// few tiles at a time, and again wherever somebody has felled a wood, trodden a path or built at a bridge. Nothing here moves.
import type { Realm } from '../sim/realm.ts';
import { LAND } from '../sim/region.ts';
import { hash2 } from '../sim/rng.ts';
import { bridges, cleared, lost, ores, pits, roadsMade, type Bridge } from './given.ts';
import { Pix, ink, inks, patch, speck, tone, wobbleX, wobbleY } from './pix.ts';

export const S = 8; // art pixels per map tile
export const SEAWARD = 14; // tiles of sea painted beyond the edge of the region
export const SEA = '#1d4871';
const LANDS = [
  { plain: ['#5b964d', '#6aa454', '#7bb25d', '#92c069'], floor: ['#437f45', '#4c8a4a', '#58964f', '#67a356'], hill: ['#7c8f4c', '#8f9f57', '#a3b064', '#b9c276'], field: ['#8a6a44', '#a3b45c'], slash: ['#6d7a45', '#82874f', '#99965a', '#b3a76b'], tree: [['#24583a', '#3b7d42', '#67a552'], ['#2f6a3a', '#4d8c46', '#86b85c'], ['#17392f', '#24573c', '#3d7a4c']] },
  { plain: ['#4a8746', '#57954b', '#68a453', '#7eb05c'], floor: ['#356f3f', '#3e7a43', '#498648', '#56934e'], hill: ['#74873f', '#86964b', '#99a658', '#aeb768'], field: ['#7c7a3e', '#5f9a4a'], slash: ['#66753f', '#7b8449', '#929353', '#ab9f63'], tree: [['#17412e', '#2a663a', '#4b8c48'], ['#1f5135', '#37733c', '#639a4e'], ['#122f2a', '#1d4a38', '#336b45']] },
  { plain: ['#8a9146', '#9a9c4e', '#aba759', '#bdb468'], floor: ['#86703a', '#967b3f', '#a68746', '#b5944f'], hill: ['#8a7d48', '#9c8d53', '#ad9d60', '#beae71'], field: ['#d9b650', '#c39c40'], slash: ['#83733f', '#96844a', '#a99756', '#bba968'], tree: [['#7a2f26', '#b4532c', '#df8a3c'], ['#80591f', '#b98d31', '#e3c152'], ['#1a3b30', '#28573d', '#447c4e']] },
  { plain: ['#c2d2df', '#d5e1ea', '#e6eef4', '#f5f9fb'], floor: ['#afc3d0', '#bfd0db', '#cfdde6', '#dfe9ef'], hill: ['#aebecb', '#c3d0da', '#d7e1e8', '#ebf1f5'], field: ['#cfdae2', '#e9eff3'], slash: ['#bccad4', '#cfdae2', '#e0e8ee', '#eff4f7'], tree: [['#6f8794', '#93a9b2', '#e6eef4'], ['#7a909b', '#a3b6bd', '#f0f5f8'], ['#1d4037', '#3a6354', '#e6eef4']] },
].map((p) => ({ ...p, plain: inks(p.plain), floor: inks(p.floor), hill: inks(p.hill), field: inks(p.field), slash: inks(p.slash), tree: p.tree.map(inks), sand: inks(['#b9a06c', '#d3bd87', '#e6d5a2', '#f2e6bf']) }));
const SEAS = inks([SEA, '#235684', '#2c6793', '#3a7da3', '#5599b4', '#7ab8c4']);
const SURF = inks(['#dff0ef', '#9fd0d4']);
export const ROCK = inks(['#565a68', '#70747f', '#8c8f96', '#aaaba9', '#c3d0dc', '#f7fafc']);
const CUT = inks(['#5a3f2a', '#8d6338', '#dcb172']); // bark, and wood fresh from the axe
const PLANK = inks(['#4b3324', '#80603a', '#b3834d', '#dcb172']);
const STONE = inks(['#4d5058', '#7d7f84', '#a9a8a3', '#d2d0c6']);
/** Roads, in summer and under snow: the shaded side, the trodden earth, and the gravel of a made one. */
const ROADS = [inks(['#a07c55', '#cdae82', '#ead9b4', '#7d6044']), inks(['#a89d8e', '#c4b9a9', '#ddd6ca', '#8f8578'])];

const ORE = [inks(['#6d4a30', '#8a5a38', '#a56f44', '#b98a58']), inks(['#a08a80', '#b8a398', '#cdbcb2', '#dfd3cb'])];
const CHUNK = 12;
interface Rect { x: number; y: number; w: number; h: number }
interface Sheet { cv: HTMLCanvasElement; seen: Uint16Array; towns: string[]; todo: Rect[] }

export class Land {
  private realm: Realm;
  private kind: Uint8Array; // by pixel of the whole picture: which kind of land, its edges made uneven
  private far: Float32Array; // by tile: how far out at sea
  private sheets: (Sheet | undefined)[] = [];
  private shown = -1;
  private tick = -1;
  private at = 0;
  private spans = new Map<number, Bridge>();

  constructor(realm: Realm) {
    this.realm = realm;
    const G = realm.region, ew = G.w + SEAWARD * 2, eh = G.h + SEAWARD * 2, pw = ew * S, ph = eh * S;
    const wet = (x: number, y: number) => this.land(x - SEAWARD, y - SEAWARD) <= LAND.SHALLOW;
    let far = new Float32Array(ew * eh).fill(99);
    const queue: number[] = [];
    for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) if (!wet(x, y)) { far[y * ew + x] = 0; queue.push(y * ew + x); }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      const x = i % ew;
      for (const j of [x ? i - 1 : -1, x < ew - 1 ? i + 1 : -1, i - ew, i + ew]) if (j >= 0 && j < far.length && far[j] === 99) { far[j] = far[i] + 1; queue.push(j); }
    }
    for (let pass = 0; pass < 3; pass++) {
      const next = far.slice();
      for (let y = 1; y < eh - 1; y++) for (let x = 1; x < ew - 1; x++) {
        const i = y * ew + x;
        next[i] = (far[i] * 2 + far[i - 1] + far[i + 1] + far[i - ew] + far[i + ew]) / 6;
      }
      far = next;
    }
    this.far = far;
    this.kind = new Uint8Array(pw * ph);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const t = this.land(this.tx(x, y), this.ty(x, y));
      this.kind[y * pw + x] = t === LAND.RIVER ? LAND.PLAIN : t;
    }
  }
  private land(x: number, y: number) { const G = this.realm.region; return x < 0 || y < 0 || x >= G.w || y >= G.h ? LAND.DEEP : G.tiles[y * G.w + x]; }
  /** Which tile a pixel belongs to, once the edges between tiles are made uneven. */
  private tx(x: number, y: number) { return Math.floor((x + wobbleX(x, y) * 3.4) / S) - SEAWARD; }
  private ty(x: number, y: number) { return Math.floor((y + wobbleY(x, y) * 3.4) / S) - SEAWARD; }

  /** What people have made of a tile, in one number: its road and how far that has grown over, its bridge, its trees. */
  private look(i: number): number {
    const G = this.realm.region, b = this.spans.get(i), c = cleared(G);
    return G.road[i] + (G.road[i] ? Math.round(lost(G, i) * 5) * 4 + (roadsMade(G) ? 4096 : 0) : 0) + (c ? c[i] * 32 : 0) + (b ? 128 + Math.min(4, Math.floor((b.at / Math.max(1e-9, b.of)) * 4)) * 256 + (b.stone ? 2048 : 0) : 0) + (this.ore?.[i] ? 8192 : 0) + (this.dug.has(i) ? 16384 : 0);
  }
  private farms(k: number) { return this.realm.ruined[k] ? -1 : Math.min(16, 3 + this.realm.towns[k].world.byType.farm.filter((f) => !f.closed && !f.ruin && !f.gone).length * 2); }

  /** The picture for this season, brought up to date a few milliseconds at a time. */
  picture(season: number): HTMLCanvasElement {
    const R = this.realm, G = R.region, now = performance.now();
    let s = this.sheets[season];
    const first = this.shown < 0;
    if (!s) {
      const cv = document.createElement('canvas');
      cv.width = (G.w + SEAWARD * 2) * S;
      cv.height = (G.h + SEAWARD * 2) * S;
      s = this.sheets[season] = { cv, seen: new Uint16Array(G.tiles.length), towns: [], todo: [] };
      this.survey();
      for (let i = 0; i < s.seen.length; i++) s.seen[i] = this.look(i);
      s.towns = R.site.map((_, k) => `${this.farms(k)}`);
      for (let y = -SEAWARD; y < G.h + SEAWARD; y += CHUNK) for (let x = -SEAWARD; x < G.w + SEAWARD; x += CHUNK) s.todo.push({ x, y, w: CHUNK, h: CHUNK });
    } else if (R.tick !== this.tick && (now - this.at > 250 || this.shown !== season)) {
      this.tick = R.tick;
      this.at = now;
      this.survey();
      this.refresh(s);
    }
    this.work(s, season, first ? Infinity : 6);
    if (first || !s.todo.length || this.shown === season) this.shown = season;
    return this.sheets[this.shown]!.cv; // last season's, until the new one is all there
  }
  private ore: Uint8Array | undefined;
  private dug = new Set<number>(); // tiles with a pit on them, where no tree is left
  private survey() {
    this.spans.clear();
    this.ore = ores(this.realm.region);
    this.dug.clear();
    for (const p of pits(this.realm.region) ?? []) this.dug.add(p.i);
    for (const b of bridges(this.realm.region) ?? []) this.spans.set(b.i, b);
  }
  private refresh(s: Sheet) {
    const R = this.realm, G = R.region, n = G.tiles.length;
    for (let i = 0; i < n; i++) {
      if (this.look(i) === s.seen[i]) continue;
      const x = i % G.w, y = (i - x) / G.w;
      let k = 0;
      while (x + k < G.w && this.look(i + k) !== s.seen[i + k]) { s.seen[i + k] = this.look(i + k); k++; } // one row of them at a time
      s.todo.push({ x: x - 2, y: y - 2, w: k + 4, h: 5 });
    }
    R.site.forEach((k, t) => {
      const now = `${this.farms(t)}`;
      if (now === s.towns[t]) return;
      s.towns[t] = now;
      s.todo.push({ x: G.sites[k].x - 7, y: G.sites[k].y - 6, w: 15, h: 13 });
    });
  }
  private work(s: Sheet, season: number, ms: number) {
    const t0 = performance.now();
    while (s.todo.length) {
      this.piece(s, season, s.todo.pop()!);
      if (performance.now() - t0 > ms) break;
    }
  }

  /** Paints one rectangle of tiles. It comes out the same as when the whole island is painted. */
  private piece(s: Sheet, season: number, r: Rect) {
    const R = this.realm, G = R.region, ew = G.w + SEAWARD * 2, eh = G.h + SEAWARD * 2, PW = ew * S, PH = eh * S, { kind, far } = this;
    const x0 = Math.max(-SEAWARD, r.x), y0 = Math.max(-SEAWARD, r.y), x1 = Math.min(G.w + SEAWARD, r.x + r.w), y1 = Math.min(G.h + SEAWARD, r.y + r.h);
    if (x1 <= x0 || y1 <= y0) return;
    const px = (x0 + SEAWARD) * S, py = (y0 + SEAWARD) * S, pw = (x1 - x0) * S, ph = (y1 - y0) * S;
    const g = new Pix(pw, ph, -x0 * S, -y0 * S);
    const P = LANDS[season], wet = (t: number) => t <= LAND.SHALLOW, felled = cleared(G);
    const depth = (x: number, y: number) => { // smoothed between tiles
      const fx = Math.max(0, Math.min(ew - 1.001, x / S - 0.5)), fy = Math.max(0, Math.min(eh - 1.001, y / S - 0.5));
      const a = Math.floor(fx), b = Math.floor(fy), m = (p: number, q: number, t: number) => p + (q - p) * t;
      return m(m(far[b * ew + a], far[b * ew + a + 1], fx - a), m(far[(b + 1) * ew + a], far[(b + 1) * ew + a + 1], fx - a), fy - b);
    };
    for (let q = 0; q < ph; q++) for (let p = 0; p < pw; p++) {
      const x = p + px, y = q + py, n = y * PW + x, t = kind[n], sp = speck(x, y);
      if (wet(t)) {
        const dry = (d: number) => (y >= d && !wet(kind[n - PW * d])) || (y + d < PH && !wet(kind[n + PW * d])) || (x >= d && !wet(kind[n - d])) || (x + d < PW && !wet(kind[n + d]));
        g.buf[q * pw + p] = dry(1) ? SURF[0] : dry(3) && sp > 0.35 ? SURF[1] : tone(SEAS, 1 - Math.min(1, depth(x, y) / 9) + (patch(x * 2, y * 5) - 0.5) * 0.22 + (sp > 0.992 ? 0.2 : 0), x, y);
        continue;
      }
      const v = patch(x * 2, y * 2), cliff = y + 1 < PH && wet(kind[n + PW]);
      if (t === LAND.BEACH) g.buf[q * pw + p] = tone(P.sand, 0.4 + v * 0.5 + (sp - 0.5) * 0.3 - (cliff ? 0.5 : 0), x, y);
      else {
        // where the trees are gone the ground lies open, brown with chips and dead boughs, and greens over as they come back
        const cut = felled && t === LAND.FOREST ? felled[this.ty(x, y) * G.w + this.tx(x, y)] : 0;
        const ramp = t === LAND.HILL || t === LAND.MOUNTAIN ? P.hill : t === LAND.FOREST ? (cut === 1 ? P.slash : cut === 2 && speck(x >> 1, y >> 1) < 0.45 ? P.plain : P.floor) : P.plain;
        const red = !!this.ore?.[this.ty(x, y) * G.w + this.tx(x, y)] && speck(x >> 1, y * 3) < 0.34 + v * 0.3; // the ground is rusty where there is ore in it
        g.buf[q * pw + p] = tone(red ? ORE[season === 3 ? 1 : 0] : ramp, 0.12 + v * 0.76 + (sp > 0.95 ? 0.3 : sp < 0.05 ? -0.3 : 0), x, y);
      }
    }
    this.waters(g, season, x0, y0, x1, y1);
    this.roads(g, season, x0, y0, x1, y1);
    this.standing(g, season, x0, y0, x1, y1);
    s.cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(g.buf.buffer as ArrayBuffer), pw, ph), px, py);
  }

  /** The middle of a tile, a little off, so that a line through several of them is not ruled. */
  private mid(x: number, y: number): [number, number] {
    const i = y * this.realm.region.w + x;
    return [x * S + 4 + Math.round((hash2(i, 34) - 0.5) * 3), y * S + 4 + Math.round((hash2(i, 35) - 0.5) * 3)];
  }
  /** Rivers waver, one broad curve over the whole map, so that they bend without breaking. */
  private wave(x: number, y: number): [number, number] {
    const bend = 4.5;
    return [Math.round(x + Math.sin(y / 11 + 1) * bend + Math.sin(y / 4.3) * bend * 0.4), Math.round(y + Math.sin(x / 13) * bend + Math.sin(x / 5.1 + 2) * bend * 0.4)];
  }
  /** Follow a line from the middle of each of its tiles half way to the next. */
  private lines(b: number[], is: (i: number) => boolean, joins: (x: number, y: number) => boolean, dot: (x: number, y: number, i: number, dx: number, dy: number) => void) {
    const G = this.realm.region;
    for (let y = Math.max(0, b[1] - 2); y < Math.min(G.h, b[3] + 2); y++) for (let x = Math.max(0, b[0] - 2); x < Math.min(G.w, b[2] + 2); x++) {
      const i = y * G.w + x;
      if (!is(i)) continue;
      const [cx, cy] = this.mid(x, y);
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (joins(x + dx, y + dy)) {
        const [ex, ey] = this.mid(x + dx, y + dy);
        for (let k = 0; k <= 5; k++) dot(cx + ((ex - cx) * k) / 9, cy + ((ey - cy) * k) / 9, i, dx, dy);
      }
      dot(cx, cy, i, 0, 0);
    }
  }
  private water(season: number) { return season === 3 ? [ink('#a9c9de'), ink('#d4e4ee')] : [ink('#3c80a9'), ink('#6fb2cc')]; }
  private waters(g: Pix, season: number, ...b: number[]) {
    const G = this.realm.region, c = this.water(season);
    this.lines(b, (i) => G.tiles[i] === LAND.RIVER, (x, y) => this.land(x, y) === LAND.RIVER || this.land(x, y) <= LAND.SHALLOW, (u, v) => {
      const [x, y] = this.wave(u, v);
      g.shadeRect(x - 1, y - 2, 4, 1, 0.75);
      g.rect(x - 1, y - 1, 4, 3, c[0]);
      if (speck(x, y) > 0.7) g.set(x, y, c[1]);
    });
  }
  /** Roads run under the trees and peaks. A path is a thread of bare earth, a track two ruts with grass between them, a made road gravel between ditches. */
  private roads(g: Pix, season: number, ...b: number[]) {
    const G = this.realm.region, c = ROADS[season === 3 ? 1 : 0], river = this.water(season);
    const is = (i: number) => !!G.road[i], joins = (x: number, y: number) => x >= 0 && y >= 0 && x < G.w && y < G.h && !!G.road[y * G.w + x];
    if (!roadsMade(G)) return this.lines(b, is, joins, (u, v) => { const x = Math.round(u), y = Math.round(v); g.rect(x, y + 1, 2, 1, c[0]); g.rect(x, y, 2, 1, c[1]); });
    const set = (x: number, y: number, k: number, gone: number) => {
      const at = (y + g.oy) * g.w + x + g.ox;
      if (x + g.ox < 0 || x + g.ox >= g.w || y + g.oy < 0 || y + g.oy >= g.h || river.includes(g.buf[at])) return; // through a ford the bed is under water
      if (speck(x * 3 + 5, y * 3) >= gone) g.buf[at] = k; // grass comes through in patches, more of them every year
    };
    for (const pass of [0, 1]) this.lines(b, is, joins, (u, v, i, dx, dy) => {
      const x = Math.round(u), y = Math.round(v), n = G.road[i], gone = lost(G, i) * 0.9;
      if (n >= 3) {
        if (!pass) for (let k = -1; k <= 2; k++) { set(x + k, y - 1, c[3], gone); set(x + k, y + 2, c[3], gone); set(x - 1, y + k, c[3], gone); set(x + 2, y + k, c[3], gone); }
        else for (let k = 0; k < 4; k++) set(x + (k & 1), y + (k >> 1), c[speck(x + (k & 1), y + (k >> 1)) > 0.25 ? 2 : 1], gone);
      } else if (!pass) return;
      else if (n === 2) {
        const [ox, oy] = dx ? [0, 1] : dy ? [1, 0] : [1, 1]; // a rut on either side
        set(x - ox, y - oy, c[1], gone);
        set(x + ox, y + oy, c[0], gone);
        if (speck(x, y) < 0.3) set(x, y, c[1], gone);
      } else if (speck(x * 5, y * 7) > 0.22) set(x, y, c[speck(x, y) < 0.6 ? 0 : 1], gone);
    });
    for (const s of this.spans.values()) {
      const x = s.i % G.w, y = (s.i - x) / G.w;
      if (x < b[0] - 3 || y < b[1] - 3 || x > b[2] + 3 || y > b[3] + 3) continue;
      this.bridge(g, s, x, y, joins(x - 1, y) || joins(x + 1, y));
    }
  }
  /** A bridge, as far as it has got: piles in the water, then the deck from one bank to the other. Of stone it stands on arches. */
  private bridge(g: Pix, b: Bridge, tx: number, ty: number, across: boolean) {
    const [mx, my] = this.mid(tx, ty), [wx, wy] = this.wave(mx, my), part = Math.max(0, Math.min(1, b.at / Math.max(1e-9, b.of)));
    const [x, y] = across ? [wx, my] : [mx, wy], half = 6, to = part >= 1 ? half : -half + Math.floor(part * half * 2);
    const c = b.stone ? STONE : PLANK;
    const put = (a: number, s: number, k: number) => (across ? g.set(x + a, y + s, k) : g.set(x + s, y + a, k)); // a: along the road, s: across it
    if (across) for (let a = -half + 1; a < half; a++) g.shade(x + a, y + 4, 0.7);
    for (const a of [-3, 0, 3]) for (const s of b.stone ? [-1, 0, 1, 2, 3] : [-1, 3]) { put(a, s, c[a < to ? 0 : 1]); if (b.stone) put(a + 1, s, c[0]); } // piers, or piles driven into the bed
    for (let a = -half; a <= to; a++) {
      const plank = b.stone ? (a & 1 ? c[2] : c[3]) : a % 3 === 0 ? c[1] : c[2];
      for (let s = -1; s <= 2; s++) put(a, s, plank);
      put(a, -2, b.stone ? c[1] : a % 3 === 0 ? c[0] : c[3]); // the rails, or the parapets
      put(a, 3, b.stone ? c[a % 4 === 0 ? 1 : 0] : c[0]);
    }
    if (part < 1) for (const s of [-1, 1, 2]) put(-half - 2, s, c[3]); // what is still to be laid, in a heap on the bank
  }

  /** Ploughed strips around every town, then hills, peaks and trees from back to front. */
  private standing(g: Pix, season: number, ...b: number[]) {
    const R = this.realm, G = R.region, P = LANDS[season], felled = cleared(G);
    const wet = (t: number) => t <= LAND.SHALLOW;
    const homes = R.site.map((s) => G.sites[s]);
    const near = (x: number, y: number) => homes.some((s) => Math.abs(s.x - x) <= 3 && Math.abs(s.y - y) <= 2);
    homes.forEach((s, i) => {
      if (s.x < b[0] - 8 || s.y < b[1] - 8 || s.x > b[2] + 8 || s.y > b[3] + 8) return;
      for (let k = 0, n = this.farms(i); k < n; k++) {
        const a = hash2(i * 20 + k + 1, 36) * 6.28;
        const x = Math.round((s.x + Math.cos(a) * (3.4 + hash2(k + 1, 37) * 1.6)) * S);
        const y = Math.round((s.y + Math.sin(a) * (2.6 + hash2(k + 1, 38) * 1.2)) * S);
        if ([0, 9].some((dx) => [0, 6].some((dy) => { const t = this.land((x + dx) >> 3, (y + dy) >> 3); return wet(t) || t === LAND.MOUNTAIN || t === LAND.RIVER; }))) continue;
        for (let q = 0; q < 7; q++) g.rect(x, y + q, 10, 1, P.field[(q + k) % 2]);
        g.shadeRect(x, y + 7, 10, 1, 0.75);
      }
    });
    const spots: { y: number; draw: () => void }[] = [];
    for (let y = Math.max(0, b[1] - 1); y < Math.min(G.h, b[3] + 3); y++) for (let x = Math.max(0, b[0] - 3); x < Math.min(G.w, b[2] + 3); x++) {
      const i = y * G.w + x;
      const t = G.tiles[i];
      if (near(x, y) || G.road[i] || this.dug.has(i)) continue;
      const h = (k: number) => hash2(i, k);
      const X = x * S;
      const Y = y * S;
      if (t === LAND.FOREST) for (let k = 0; k < 2; k++) {
        const cx = X + 1 + Math.floor(h(41 + k) * 6);
        const cy = Y + 4 + k * 3 + Math.floor(h(43 + k) * 3);
        const pineish = patch(x * 12, y * 12) > 0.55;
        const c = P.tree[pineish ? 2 : h(45 + k) < 0.6 ? 0 : 1];
        const cut = felled ? felled[i] : 0;
        if (cut === 1) spots.push({ y: cy, draw: () => { // a stump where the tree stood, and now and then a trunk still lying
          g.shadeRect(cx + 1, cy + 1, 3, 1, 0.72);
          g.rect(cx, cy - 1, 3, 2, CUT[0]);
          g.rect(cx, cy - 2, 3, 1, season === 3 ? ROCK[5] : CUT[2]);
          if (k && h(47) < 0.3) { g.rect(cx - 5, cy - 4, 6, 1, CUT[1]); g.rect(cx - 5, cy - 3, 6, 1, CUT[0]); g.set(cx - 5, cy - 4, CUT[2]); }
        } });
        else if (cut === 2) spots.push({ y: cy, draw: () => { // a young tree, knee high or a little more
          g.shadeRect(cx, cy, 4, 1, 0.75);
          g.rect(cx, cy - 2, 3, 2, c[1]);
          g.set(cx + 1, cy - 3, c[2]);
          g.set(cx, cy - 2, c[2]);
          g.set(cx + 2, cy - 1, c[0]);
        } });
        else spots.push({ y: cy, draw: () => {
          g.shadeRect(cx - 1, cy, 6, 2, 0.72);
          if (pineish) for (let r = 0; r < 7; r++) { const w = r >> 1; g.rect(cx + 1 - w, cy - 6 + r, w * 2 + 1, 1, c[season === 3 && r % 3 === 0 ? 2 : 1]); g.set(cx + 1 + w, cy - 6 + r, c[0]); }
          else { g.rect(cx, cy - 5, 4, 6, c[1]); g.rect(cx - 1, cy - 4, 6, 4, c[1]); g.rect(cx, cy - 5, 3, 2, c[2]); g.rect(cx - 1, cy - 4, 2, 1, c[2]); g.rect(cx + 1, cy, 3, 1, c[0]); g.rect(cx + 4, cy - 3, 1, 3, c[0]); }
        } });
      } else if (t === LAND.MOUNTAIN && h(32) < 0.42) {
        const size = 7 + Math.floor(h(46) * 7);
        const cx = X + 4;
        const cy = Y + 8;
        spots.push({ y: cy, draw: () => {
          for (let r = 0; r <= size; r++) {
            const half = r * 0.85 + 0.5;
            const crest = Math.round(Math.sin(r * 1.1 + i) * 1.1);
            for (let q = Math.round(-half); q <= Math.round(half); q++) {
              const lit = q < crest;
              const snow = r < size * (season === 3 ? 0.8 : 0.32) + (hash2(q * 7 + r * 3 + 90, i) - 0.5) * 3;
              g.set(cx + q, cy - size + r, snow ? ROCK[lit ? 5 : 4] : tone(ROCK.slice(0, 4), (lit ? 0.8 : 0.28) + (hash2(q * 13 + r * 5 + 200, i) - 0.5) * 0.35, cx + q, cy + r));
            }
          }
          g.shadeRect(cx + 2, cy + 1, size, 1, 0.75);
        } });
      } else if (t === LAND.HILL && h(33) < 0.3) spots.push({ y: Y + 6, draw: () => {
        for (let r = 0; r < 4; r++) { const w = [3, 6, 8, 9][r]; g.rect(X + 4 - (w >> 1), Y + 2 + r, w, 1, P.hill[3 - (r >> 1)]); g.rect(X + 4 + (w >> 1) - 1, Y + 2 + r, 2, 1, P.hill[0]); }
      } });
      else if (t === LAND.PLAIN && h(33) < 0.035) spots.push({ y: Y + 5, draw: () => { const c = P.tree[0]; g.shadeRect(X + 2, Y + 5, 5, 1, 0.75); g.rect(X + 2, Y + 1, 4, 4, c[1]); g.rect(X + 2, Y + 1, 2, 2, c[2]); g.rect(X + 3, Y + 4, 3, 1, c[0]); } });
    }
    spots.sort((p, q) => p.y - q.y);
    for (const p of spots) p.draw();
  }
}

// The island seen from above, in the same pixel style as the towns. All drawn in code.
// Everything that moves on it is real: each cart, column and banner is a party of actual people.
import { TOOLS } from '../sim/tools.ts';
import type { Party, Realm } from '../sim/realm.ts';
import { LAND } from '../sim/region.ts';
import { hash2 } from '../sim/rng.ts';
import { SLOTS } from './render.ts';
import { Pix, ink, inks, patch, speck, tone, wobbleX, wobbleY } from './pix.ts';

const S = 8; // art pixels per map tile
const ZOOMS = [3, 4, 5, 6, 8, 12, 16, 24];
const LANDS = [
  { plain: ['#5b964d', '#6aa454', '#7bb25d', '#92c069'], floor: ['#437f45', '#4c8a4a', '#58964f', '#67a356'], hill: ['#7c8f4c', '#8f9f57', '#a3b064', '#b9c276'], field: ['#8a6a44', '#a3b45c'], tree: [['#24583a', '#3b7d42', '#67a552'], ['#2f6a3a', '#4d8c46', '#86b85c'], ['#17392f', '#24573c', '#3d7a4c']] },
  { plain: ['#4a8746', '#57954b', '#68a453', '#7eb05c'], floor: ['#356f3f', '#3e7a43', '#498648', '#56934e'], hill: ['#74873f', '#86964b', '#99a658', '#aeb768'], field: ['#7c7a3e', '#5f9a4a'], tree: [['#17412e', '#2a663a', '#4b8c48'], ['#1f5135', '#37733c', '#639a4e'], ['#122f2a', '#1d4a38', '#336b45']] },
  { plain: ['#8a9146', '#9a9c4e', '#aba759', '#bdb468'], floor: ['#86703a', '#967b3f', '#a68746', '#b5944f'], hill: ['#8a7d48', '#9c8d53', '#ad9d60', '#beae71'], field: ['#d9b650', '#c39c40'], tree: [['#7a2f26', '#b4532c', '#df8a3c'], ['#80591f', '#b98d31', '#e3c152'], ['#1a3b30', '#28573d', '#447c4e']] },
  { plain: ['#c2d2df', '#d5e1ea', '#e6eef4', '#f5f9fb'], floor: ['#afc3d0', '#bfd0db', '#cfdde6', '#dfe9ef'], hill: ['#aebecb', '#c3d0da', '#d7e1e8', '#ebf1f5'], field: ['#cfdae2', '#e9eff3'], tree: [['#6f8794', '#93a9b2', '#e6eef4'], ['#7a909b', '#a3b6bd', '#f0f5f8'], ['#1d4037', '#3a6354', '#e6eef4']] },
].map((p) => ({ ...p, plain: inks(p.plain), floor: inks(p.floor), hill: inks(p.hill), field: inks(p.field), tree: p.tree.map(inks), sand: inks(['#b9a06c', '#d3bd87', '#e6d5a2', '#f2e6bf']) }));
const SEA = '#1d4871';
const SEAWARD = 14; // tiles of sea painted beyond the edge of the region
const SEAS = inks([SEA, '#235684', '#2c6793', '#3a7da3', '#5599b4', '#7ab8c4']);
const SURF = inks(['#dff0ef', '#9fd0d4']);
const ROCK = inks(['#565a68', '#70747f', '#8c8f96', '#aaaba9', '#c3d0dc', '#f7fafc']);

/** Roofs by how a house is built: thatch, slate or thatch on a frame, tiles. Light, dark. */
const TOPS = [['#d3b25c', '#9c7a37'], ['#7c8ea6', '#56677f'], ['#c65c43', '#8e3d30']].map(inks);
const WALLS = inks(['#eadfc6', '#b9a98a', '#8f8a80', '#6a655e']);
const TIMBER = inks(['#dcb172', '#9b7044']);
const RUBBLE = [['#7d8a55', '#8e8778', '#5f5a50'], ['#6f8249', '#8e8778', '#5f5a50'], ['#8a8a4c', '#8e8778', '#5f5a50'], ['#e6eef4', '#a7a49c', '#6b675f']].map(inks);
/** A town as seen from far above: every second house, and every workplace, where it really stands and in the state it is in. */
interface Mini { cv: HTMLCanvasElement; key: string; at: number; lights: [number, number][]; low: number; wide: number }
const MW = 72, MH = 60; // art pixels, with the market square in the middle

export const townColor = (R: Realm, i: number) => (R.root(i) < SLOTS.length ? SLOTS[R.root(i)] : '#9c9c9c');

export class WorldMap {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  realm!: Realm;
  cam = { x: 75, y: 48, zoom: 6 };
  selected = -1; // town index
  private base: HTMLCanvasElement | null = null;
  private bases = new Map<string, HTMLCanvasElement>(); // the four seasons, kept until towns come or go
  private minis: (Mini | undefined)[] = [];
  private shade: HTMLCanvasElement | null = null;
  private baseKey = '';
  private shadeKey = '';
  private raw = 6;
  private dpr = 1;
  private cw = 0;
  private ch = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }
  setRealm(R: Realm) {
    this.realm = R;
    this.base = this.shade = null;
    this.baseKey = this.shadeKey = '';
    this.bases.clear();
    this.minis = [];
    this.selected = -1;
    this.resize();
    // open with the land filling the view
    let [x0, y0, x1, y1] = [R.region.w, R.region.h, 0, 0];
    for (let i = 0; i < R.region.tiles.length; i++) if (R.region.tiles[i] > LAND.SHALLOW) {
      const x = i % R.region.w;
      const y = Math.floor(i / R.region.w);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    this.cam.x = (x0 + x1 + 1) / 2;
    this.cam.y = (y0 + y1 + 1) / 2;
    const fit = Math.min(this.cw / (x1 - x0 + 5), this.ch / (y1 - y0 + 8)) * 1.08;
    this.cam.zoom = ZOOMS.reduce((b, z) => (z <= fit ? z : b));
    this.raw = this.cam.zoom;
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 10) return;
    this.dpr = window.devicePixelRatio || 1;
    this.cw = r.width;
    this.ch = r.height;
    this.canvas.width = Math.round(this.cw * this.dpr);
    this.canvas.height = Math.round(this.ch * this.dpr);
  }
  toTile(px: number, py: number) {
    return { x: (px - this.cw / 2) / this.cam.zoom + this.cam.x, y: (py - this.ch / 2) / this.cam.zoom + this.cam.y };
  }
  /** Returns true when the viewer keeps zooming in past the closest level. */
  zoomAt(px: number, py: number, f: number): boolean {
    const before = this.toTile(px, py);
    if (Math.abs(Math.log(this.raw / this.cam.zoom)) > 0.4) this.raw = this.cam.zoom;
    const past = f > 1 && this.cam.zoom === ZOOMS[ZOOMS.length - 1];
    this.raw = Math.max(2.6, Math.min(27, this.raw * f));
    this.cam.zoom = ZOOMS.reduce((b, z) => (Math.abs(Math.log(z / this.raw)) < Math.abs(Math.log(b / this.raw)) ? z : b));
    const after = this.toTile(px, py);
    this.cam.x += before.x - after.x;
    this.cam.y += before.y - after.y;
    return past;
  }
  where(p: Party): [number, number] {
    const R = this.realm;
    const f = (R.tick - p.start) / Math.max(1, p.end - p.start);
    if (p.kind === 'settlers') return R.region.along(R.region.route(R.site[p.from], p.to), f);
    // the way home retraces the way out
    return R.region.along(R.route(p.from, p.to), f);
  }
  pickTown(px: number, py: number): number {
    const t = this.toTile(px, py);
    let best = -1;
    let bd = Math.max(3.2, 18 / this.cam.zoom);
    this.realm.site.forEach((s, i) => {
      const k = this.realm.region.sites[s];
      const d = Math.hypot(k.x + 0.5 - t.x, k.y + 0.5 - t.y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  pickParty(px: number, py: number): Party | null {
    const t = this.toTile(px, py);
    let best: Party | null = null;
    let bd = Math.max(0.9, 9 / this.cam.zoom);
    for (const p of this.realm.parties) {
      const [x, y] = this.where(p);
      const d = Math.hypot(x - t.x, y - t.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ---------------------------------------------------------------- the painted land
  private paint(season: number) {
    const G = this.realm.region;
    const ew = G.w + SEAWARD * 2; // the picture runs on out to sea
    const eh = G.h + SEAWARD * 2;
    const pw = ew * S;
    const ph = eh * S;
    const g = new Pix(pw, ph, SEAWARD * S, SEAWARD * S);
    const P = LANDS[season];
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= G.w || y >= G.h ? LAND.DEEP : G.tiles[y * G.w + x]);
    const wet = (t: number) => t <= LAND.SHALLOW;
    // how far each stretch of sea is from land
    let far = new Float32Array(ew * eh).fill(99);
    const queue: number[] = [];
    for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) if (!wet(at(x - SEAWARD, y - SEAWARD))) { far[y * ew + x] = 0; queue.push(y * ew + x); }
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
    const depth = (px: number, py: number) => { // smoothed between tiles
      const fx = Math.max(0, Math.min(ew - 1.001, px / S - 0.5));
      const fy = Math.max(0, Math.min(eh - 1.001, py / S - 0.5));
      const x = Math.floor(fx);
      const y = Math.floor(fy);
      const m = (a: number, b: number, t: number) => a + (b - a) * t;
      return m(m(far[y * ew + x], far[y * ew + x + 1], fx - x), m(far[(y + 1) * ew + x], far[(y + 1) * ew + x + 1], fx - x), fy - y);
    };
    const kind = new Uint8Array(pw * ph);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const tx = Math.floor((x + wobbleX(x, y) * 3.4) / S);
      const ty = Math.floor((y + wobbleY(x, y) * 3.4) / S);
      const t = at(tx - SEAWARD, ty - SEAWARD);
      kind[y * pw + x] = t === LAND.RIVER ? LAND.PLAIN : t;
    }
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const n = y * pw + x;
      const t = kind[n];
      const s = speck(x, y);
      const dry = (d: number) => (y >= d && !wet(kind[n - pw * d])) || (y + d < ph && !wet(kind[n + pw * d])) || (x >= d && !wet(kind[n - d])) || (x + d < pw && !wet(kind[n + d]));
      if (wet(t)) {
        const d = depth(x, y);
        g.buf[n] = dry(1) ? SURF[0] : dry(3) && s > 0.35 ? SURF[1] : tone(SEAS, 1 - Math.min(1, d / 9) + (patch(x * 2, y * 5) - 0.5) * 0.22 + (s > 0.992 ? 0.2 : 0), x, y);
        continue;
      }
      const v = patch(x * 2, y * 2);
      const cliff = y + 1 < ph && wet(kind[n + pw]);
      if (t === LAND.BEACH) g.buf[n] = tone(P.sand, 0.4 + v * 0.5 + (s - 0.5) * 0.3 - (cliff ? 0.5 : 0), x, y);
      else {
        const ramp = t === LAND.HILL || t === LAND.MOUNTAIN ? P.hill : t === LAND.FOREST ? P.floor : P.plain;
        g.buf[n] = tone(ramp, 0.12 + v * 0.76 + (s > 0.95 ? 0.3 : s < 0.05 ? -0.3 : 0), x, y);
      }
    }
    // rivers widen a little on their way down; roads run under the trees and peaks
    const lines = (is: (i: number) => boolean, joins: (x: number, y: number) => boolean, dot: (x: number, y: number) => void, bend = 0) => {
      // one broad waver over the whole map, so a line bends without breaking
      const put = (x: number, y: number) => dot(Math.round(x + Math.sin(y / 11 + 1) * bend + Math.sin(y / 4.3) * bend * 0.4), Math.round(y + Math.sin(x / 13) * bend + Math.sin(x / 5.1 + 2) * bend * 0.4));
      for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (is(y * G.w + x)) {
        const cx = x * S + 4 + Math.round((hash2(y * G.w + x, 34) - 0.5) * 3);
        const cy = y * S + 4 + Math.round((hash2(y * G.w + x, 35) - 0.5) * 3);
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (joins(x + dx, y + dy)) {
          const j = (y + dy) * G.w + x + dx;
          const ex = (x + dx) * S + 4 + Math.round((hash2(j, 34) - 0.5) * 3);
          const ey = (y + dy) * S + 4 + Math.round((hash2(j, 35) - 0.5) * 3);
          for (let k = 0; k <= 5; k++) put(cx + ((ex - cx) * k) / 9, cy + ((ey - cy) * k) / 9);
        }
        put(cx, cy);
      }
    };
    const river = season === 3 ? [ink('#a9c9de'), ink('#d4e4ee')] : [ink('#3c80a9'), ink('#6fb2cc')];
    lines((i) => G.tiles[i] === LAND.RIVER, (x, y) => at(x, y) === LAND.RIVER || wet(at(x, y)), (x, y) => { g.shadeRect(x - 1, y - 2, 4, 1, 0.75); g.rect(x - 1, y - 1, 4, 3, river[0]); if (speck(x, y) > 0.7) g.set(x, y, river[1]); }, 4.5);
    const road = season === 3 ? [ink('#a89d8e'), ink('#c4b9a9')] : [ink('#a07c55'), ink('#cdae82')];
    lines((i) => !!G.road[i], (x, y) => x >= 0 && y >= 0 && x < G.w && y < G.h && !!G.road[y * G.w + x], (x, y) => { g.rect(x, y + 1, 2, 1, road[0]); g.rect(x, y, 2, 1, road[1]); });

    // ploughed strips around every town, then hills, peaks and trees from back to front
    const homes = this.realm.site.map((s, i) => ({ ...G.sites[s], gone: this.realm.ruined[i] }));
    const near = (x: number, y: number) => homes.some((s) => Math.abs(s.x - x) <= 3 && Math.abs(s.y - y) <= 2);
    homes.forEach((s, i) => {
      if (s.gone) return;
      const farms = this.realm.towns[i].world.byType.farm.filter((f) => !f.closed && !f.ruin && !f.gone).length;
      for (let k = 0; k < Math.min(16, 3 + farms * 2); k++) {
        const a = hash2(i * 20 + k + 1, 36) * 6.28;
        const x = Math.round((s.x + Math.cos(a) * (3.4 + hash2(k + 1, 37) * 1.6)) * S);
        const y = Math.round((s.y + Math.sin(a) * (2.6 + hash2(k + 1, 38) * 1.2)) * S);
        if ([0, 9].some((dx) => [0, 6].some((dy) => { const t = at((x + dx) >> 3, (y + dy) >> 3); return wet(t) || t === LAND.MOUNTAIN || t === LAND.RIVER; }))) continue;
        for (let q = 0; q < 7; q++) g.rect(x, y + q, 10, 1, P.field[(q + k) % 2]);
        g.shadeRect(x, y + 7, 10, 1, 0.75);
      }
    });
    const spots: { y: number; draw: () => void }[] = [];
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
      const i = y * G.w + x;
      const t = G.tiles[i];
      if (near(x, y) || G.road[i]) continue;
      const h = (k: number) => hash2(i, k);
      const X = x * S;
      const Y = y * S;
      if (t === LAND.FOREST) for (let k = 0; k < 2; k++) {
        const cx = X + 1 + Math.floor(h(41 + k) * 6);
        const cy = Y + 4 + k * 3 + Math.floor(h(43 + k) * 3);
        const pineish = patch(x * 12, y * 12) > 0.55;
        const c = P.tree[pineish ? 2 : h(45 + k) < 0.6 ? 0 : 1];
        spots.push({ y: cy, draw: () => {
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
    this.base = g.canvas();
  }
  /** A light wash of colour over the country each polity can reach. */
  private wash() {
    const R = this.realm;
    const G = R.region;
    const cv = this.shade ?? document.createElement('canvas');
    cv.width = G.w;
    cv.height = G.h;
    const g = cv.getContext('2d')!;
    g.clearRect(0, 0, G.w, G.h);
    const live = R.live();
    const own = new Int16Array(G.w * G.h).fill(-1);
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
      const i = y * G.w + x;
      if (G.tiles[i] <= LAND.SHALLOW) continue;
      let bd = 15;
      for (const k of live) {
        const s = G.sites[R.site[k]];
        const d = Math.hypot(s.x - x, s.y - y) + hash2(x >> 1, y >> 1) * 1.6;
        const reach = 7 + Math.sqrt(R.stats[k]?.pop ?? 100) * 0.5;
        if (d < reach && d < bd) { bd = d; own[i] = R.root(k); }
      }
    }
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
      const i = y * G.w + x;
      if (own[i] < 0) continue;
      const edge = G.near(i).some((j) => own[j] !== own[i] && G.tiles[j] > LAND.SHALLOW);
      g.globalAlpha = edge ? 0.6 : 0.13;
      g.fillStyle = own[i] < SLOTS.length ? SLOTS[own[i]] : '#9c9c9c';
      g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;
    this.shade = cv;
  }

  private mini(i: number, season: number): Mini {
    const R = this.realm, sim = R.towns[i], W = sim.world, lost = R.ruined[i];
    const old = this.minis[i], now = performance.now();
    if (old && now - old.at < 400) return old;
    const key = `${season}/${W.version}/${lost ? 1 : 0}/${W.buildings.length}`;
    if (old && old.key === key) { old.at = now; return old; }
    const g = new Pix(MW, MH, MW >> 1, (MH >> 1) + 2);
    const G = R.region, home = G.sites[R.site[i]];
    const lights: [number, number][] = [];
    let low = 4, wide = 6;
    const homes = W.buildings.filter((b) => !b.gone && (b.type === 'house' ? b.id % 2 === 0 : ['farm', 'workshop', 'tavern', 'school', 'clinic'].includes(b.type)));
    const spot = (b: (typeof homes)[number]): [number, number] => {
      const dx = b.x + b.w / 2 - W.cx - 0.5, dy = b.y + b.h / 2 - W.cy - 0.5, d = Math.hypot(dx, dy) || 1;
      let s = (d < 22 ? d : 22 + (d - 22) * 0.3) / d; // farms lie far out: drawn in a little
      const wet = () => G.tiles[Math.round(home.y + dy * s * 0.18) * G.w + Math.round(home.x + dx * s * 0.2)] <= LAND.SHALLOW;
      for (let n = 0; n < 14 && wet(); n++) s *= 0.86; // the coast is nearer here than in the town's own map
      return [Math.max(-MW / 2 + 3, Math.min(MW / 2 - 5, Math.round(dx * s * 1.05))), Math.max(-MH / 2 + 5, Math.min(MH / 2 - 6, Math.round(dy * s * 0.95)))];
    };
    for (const [b, x, y] of homes.map((b) => [b, ...spot(b)] as const).sort((p, q) => p[2] - q[2])) {
      const house = b.type === 'house', w = house && b.w < 3 ? 3 : 4, wear = b.wear ?? 0;
      low = Math.max(low, y + 3);
      wide = Math.max(wide, Math.abs(x) + 4);
      if (b.ruin && !b.work) { // stumps, going green
        const c = RUBBLE[season];
        g.rect(x - 1, y + 1, w, 2, c[0]);
        g.set(x - 1, y, c[1]); g.set(x - 1, y + 1, c[2]); g.set(x + w - 2, y + 1, c[1]); g.set(x + (b.id & 1), y + 2, c[2]);
        continue;
      }
      g.shadeRect(x, y + 3, w + 1, 1, 0.7);
      if (b.work?.is === 'new') { // bare timber
        g.rect(x - 1, y, 1, 3, TIMBER[0]); g.rect(x + w - 2, y, 1, 3, TIMBER[1]);
        g.rect(x - 1, y - 1, w, 1, TIMBER[0]); g.rect(x, y + 2, w - 2, 1, TIMBER[1]);
        continue;
      }
      const shell = lost || (house && !b.residents.length && wear > 0.8);
      g.rect(x - 1, y + 1, w, 2, WALLS[lost ? 3 : wear > 0.55 || (house && !b.residents.length) ? 1 : 0]);
      g.set(x + w - 2, y + 1, WALLS[lost ? 3 : 1]); g.set(x + w - 2, y + 2, WALLS[lost ? 3 : 1]);
      const top = b.type === 'farm' ? [ink('#a8483a'), ink('#712f2b')] : house ? TOPS[b.made ?? Math.floor(hash2(b.id, 4) * 3)] : TOPS[1];
      g.rect(x - 1, y - 2, w, 3, top[0]);
      g.rect(x - 1, y, w, 1, top[1]);
      g.rect(x + w - 2, y - 2, 1, 3, top[1]);
      if (season === 3) g.rect(x - 1, y - 2, w - 1, 1, ROCK[5]);
      if (wear > 0.55 || lost) { g.set(x + (b.id % 3) - 1, y - 1, RUBBLE[season][0]); g.set(x + ((b.id >> 1) % 3) - 1, y - 2, RUBBLE[season][0]); }
      if (shell) g.set(x + ((b.id >> 1) % 2), y, WALLS[3]);
      if (house && b.residents.length && !lost) lights.push([x, y + 1]);
    }
    const m: Mini = { cv: g.canvas(old?.cv), key, at: now, lights, low, wide };
    this.minis[i] = m;
    return m;
  }

  // ---------------------------------------------------------------- frame
  draw() {
    const R = this.realm;
    const G = R.region;
    const season = R.towns[0].season;
    const live = R.live();
    const key = `${season}/${R.site.length}/${live.length}`;
    if (key !== this.baseKey) {
      if (this.baseKey.slice(1) !== key.slice(1)) this.bases.clear();
      const old = this.bases.get(key);
      if (old) this.base = old;
      else { this.paint(season); this.bases.set(key, this.base!); }
      this.baseKey = key;
    }
    const sk = R.lord.join() + key + live.map((k) => Math.round((R.stats[k]?.pop ?? 0) / 40)).join();
    if (sk !== this.shadeKey) { this.wash(); this.shadeKey = sk; }
    const g = this.ctx;
    const z = this.cam.zoom;
    const u = z / S;
    const ox = Math.round(this.cw / 2 - this.cam.x * z);
    const oy = Math.round(this.ch / 2 - this.cam.y * z);
    const now = performance.now();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = SEA;
    g.fillRect(0, 0, this.cw, this.ch);
    g.imageSmoothingEnabled = !Number.isInteger(u * this.dpr);
    g.drawImage(this.base!, ox - SEAWARD * z, oy - SEAWARD * z, (G.w + SEAWARD * 2) * z, (G.h + SEAWARD * 2) * z);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.shade!, ox, oy, G.w * z, G.h * z);

    const hour = R.towns[0].hour;
    const dark = hour < 4.5 || hour >= 21.5 ? 1 : hour < 7 ? (7 - hour) / 2.5 : hour >= 18.5 ? (hour - 18.5) / 3 : 0;
    if (dark > 0) {
      g.fillStyle = `rgba(10,14,44,${0.42 * dark})`;
      g.fillRect(0, 0, this.cw, this.ch);
    }
    const spot = (i: number): [number, number] => [ox + (G.sites[R.site[i]].x + 0.5) * z, oy + (G.sites[R.site[i]].y + 0.5) * z];

    // wars and alliances, as lines between capitals
    const line = (a: number, b: number, c: string, dash: number[], w: number) => {
      const [x1, y1] = spot(a);
      const [x2, y2] = spot(b);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.setLineDash(dash);
      g.lineDashOffset = c.startsWith('rgba(235') ? -now / 40 : 0;
      g.beginPath();
      g.moveTo(x1, y1);
      g.quadraticCurveTo((x1 + x2) / 2 + (y2 - y1) * 0.12, (y1 + y2) / 2 - (x2 - x1) * 0.12, x2, y2);
      g.stroke();
      g.setLineDash([]);
    };
    for (const a of live) for (const b of live) if (a < b && R.tie(a, b).allied && (this.selected < 0 || this.selected === a || this.selected === b)) line(a, b, 'rgba(120,225,140,0.75)', [3, 5], 2);
    for (const w of R.wars) if (w.end < 0 && !R.ruined[w.a] && !R.ruined[w.b]) line(w.a, w.b, 'rgba(235,70,70,0.95)', [8, 6], 3);

    // towns: a miniature of each, so that a big one looks big, and one that is falling down looks it
    const k = Math.max(1, Math.round(z / 6 + 0.35));
    const minis = R.site.map((_s, i) => this.mini(i, season));
    R.site.forEach((_s, i) => {
      const [x0, y0] = spot(i);
      const x = Math.round(x0), y = Math.round(y0);
      const gone = R.ruined[i], m = minis[i];
      g.drawImage(m.cv, x - (MW >> 1) * k, y - ((MH >> 1) + 2) * k, MW * k, MH * k);
      if (dark > 0.4) {
        g.fillStyle = '#ffd97a';
        m.lights.forEach(([lx, ly], h) => { if (hash2(i * 50 + h, 5) < 0.6) g.fillRect(x + lx * k, y + ly * k, k, k); });
      }
      if (!gone) {
        // the hall, once there is one, and the banner
        if (R.towns[i].world.byType.townhall.length) {
          g.fillStyle = '#d8d2c4';
          g.fillRect(x - 2 * k, y - 3 * k, 5 * k, 5 * k);
          g.fillStyle = '#5d6aa6';
          g.fillRect(x - 2 * k - 1, y - 5 * k, 5 * k + 2, 2 * k);
        }
        g.fillStyle = '#3b2b22';
        g.fillRect(x, y - 12 * k, Math.max(1, k / 2), 7 * k);
        g.fillStyle = townColor(R, i);
        const wave = Math.round(Math.sin(now / 300 + i) * 0.6 * k);
        g.fillRect(x + Math.max(1, k / 2), y - 12 * k + wave, 5 * k, 3 * k);
      }
      if (this.selected === i) {
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2;
        g.setLineDash([5, 4]);
        g.beginPath();
        g.ellipse(x, y, (m.wide + 4) * k, (m.low + 5) * k, 0, 0, 6.3);
        g.stroke();
        g.setLineDash([]);
      }
    });

    // people on the roads
    const step = Math.floor(now / 220) % 2;
    const pk = Math.max(2, Math.round(z / 5));
    for (const p of R.parties) {
      const [tx, ty] = this.where(p);
      const X = Math.round(ox + tx * z);
      const Y = Math.round(oy + ty * z);
      const r = (ax: number, ay: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(X + ax * pk, Y + ay * pk, w * pk, h * pk); };
      if (p.kind === 'caravan' && TOOLS.carts && !p.cart) { // no cart to be had: a pack on the back
        r(-1, 1, 4, 1, 'rgba(0,0,0,0.35)');
        r(0, -3, 1, 1, '#e6b98f'); r(0, -2, 1, 2 + (step ? 1 : 0), '#5f7fa3'); r(-1, -2, 1, 2, p.food ? '#e3bd4b' : '#b48a5c');
        continue;
      }
      r(-4, 1, 9, 1, 'rgba(0,0,0,0.35)');
      if (p.kind === 'army') {
        const c = townColor(R, p.back ? p.to : p.from);
        const rows = Math.min(5, Math.ceil(p.people.length / 9));
        for (let s = 0; s < rows; s++) {
          r(-4 + s * 2, -2 + (s % 2) + (step && s % 2 ? 0 : 0), 1, 3, c);
          r(-4 + s * 2, -3 + (s % 2), 1, 1, '#e6b98f');
          r(-3 + s * 2, -5 + (s % 2), 0.5, 5, '#d9d9d9');
        }
        r(5, -8, 0.5, 9, '#3b2b22');
        r(5.5, -8, 4, 3, c);
      } else if (p.kind === 'migrants') {
        r(-2, -3, 1, 1, '#e6b98f'); r(-2, -2, 1, 2 + (step ? 1 : 0), '#7a6a9a');
        if (p.group.length > 1) { r(0, -3, 1, 1, '#c99468'); r(0, -2, 1, 3 - (step ? 1 : 0), '#9a6a5a'); }
        if (p.group.length > 2) { r(2, -1, 1, 1, '#e6b98f'); r(2, 0, 1, 1, '#5f8a6a'); }
      } else {
        // a cart; settlers have a white cover, aid a green one
        r(-4, -1, 5, 2, '#8a5a32');
        r(-4, -4, 5, 3, p.kind === 'settlers' ? '#f2efe6' : p.kind === 'aid' ? '#53c556' : p.food ? '#e3bd4b' : p.goods ? '#8b909b' : '#b48a5c');
        r(-3, 1, 1, 1, '#2f2118'); r(-0, 1, 1, 1, '#2f2118');
        r(1, 0, 2, 0.5, '#6b4a2b'); // the shafts, and whoever pulls
        r(3, -3, 1, 1, '#e6b98f'); r(3, -2, 1, 2, '#5f7fa3');
        r(step ? 3 : 2.5, 0, 0.5, 2, '#4a321c'); r(step ? 3 : 4, 0, 0.5, 2, '#4a321c');
      }
    }

    // crossed swords over a fresh battlefield
    for (let e = R.chronicle.length - 1; e >= 0 && e > R.chronicle.length - 40; e--) {
      const v = R.chronicle[e];
      if (v.c !== 'battle' || v.b === undefined || R.tick - v.t > 288) continue;
      const [x, y] = spot(v.b);
      const s = Math.max(2, Math.round(z / 4));
      const by = y - 17 * k - 8 * s + Math.round(Math.sin(now / 160) * 2);
      for (let q = 0; q < 7; q++) {
        g.fillStyle = '#10141c';
        g.fillRect(x - 4 * s + q * s - 1, by + q * s - 1, s + 2, s + 2);
        g.fillRect(x + 2 * s - q * s - 1, by + q * s - 1, s + 2, s + 2);
      }
      for (let q = 0; q < 7; q++) {
        g.fillStyle = q > 4 ? '#c98a3a' : '#f1f5f8';
        g.fillRect(x - 4 * s + q * s, by + q * s, s, s);
        g.fillRect(x + 2 * s - q * s, by + q * s, s, s);
      }
    }

    // names
    g.textAlign = 'center';
    R.site.forEach((_s, i) => {
      const [x, y] = spot(i);
      const ty = y + (minis[i].low + 2) * k + 14;
      const label = (s: string, font: string, dy: number, c: string) => {
        g.font = font;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(10,12,16,0.85)';
        g.strokeText(s, x, ty + dy);
        g.fillStyle = c;
        g.fillText(s, x, ty + dy);
      };
      label(R.towns[i].townName, '650 13px system-ui, sans-serif', 0, '#ffffff');
      label(R.ruined[i] ? 'abandoned' : `${R.stats[i]?.pop ?? 0} people${R.lord[i] >= 0 ? `, under ${R.towns[R.lord[i]].townName}` : ''}`, '11px system-ui, sans-serif', 13, '#dfe4ec');
    });
  }
}

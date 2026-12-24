// The island seen from above, in the same pixel style as the towns. All drawn in code.
// Everything that moves on it is real: each cart, column and banner is a party of actual people.
import { TOOLS } from '../sim/tools.ts';
import type { Party, Realm } from '../sim/realm.ts';
import { LAND } from '../sim/region.ts';
import { harbour } from '../sim/boats.ts';
import { hash2 } from '../sim/rng.ts';
import { SLOTS } from './render.ts';
import { Pix, ink, inks } from './pix.ts';
import { Land, ROCK, S, SEA, SEAWARD } from './land.ts';
import { sailing } from './boats.ts';
import { boatsIn, gangs, millOf, place, seaWay, teamOf, tieOf, turning } from './given.ts';
import { diggings, mark, tradesKey } from './diggings.ts';

const ZOOMS = [3, 4, 5, 6, 8, 12, 16, 24];
/** Roofs by how a house is built: thatch, slate or thatch on a frame, tiles. Light, dark. */
const TOPS = [['#d3b25c', '#9c7a37'], ['#7c8ea6', '#56677f'], ['#c65c43', '#8e3d30']].map(inks);
const WALLS = inks(['#eadfc6', '#b9a98a', '#8f8a80', '#6a655e']);
const TIMBER = inks(['#dcb172', '#9b7044']);
const RUBBLE = [['#7d8a55', '#8e8778', '#5f5a50'], ['#6f8249', '#8e8778', '#5f5a50'], ['#8a8a4c', '#8e8778', '#5f5a50'], ['#e6eef4', '#a7a49c', '#6b675f']].map(inks);
/** A town as seen from far above: every second house, and every workplace, where it really stands and in the state it is in. */
interface Mini { cv: HTMLCanvasElement; key: string; at: number; boats: number; lights: [number, number][]; low: number; wide: number; mills: [number, number, number][] }
const MW = 72, MH = 60; // art pixels, with the market square in the middle

export const townColor = (R: Realm, i: number) => (R.root(i) < SLOTS.length ? SLOTS[R.root(i)] : '#9c9c9c');

export class WorldMap {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  realm!: Realm;
  cam = { x: 75, y: 48, zoom: 6 };
  selected = -1; // town index
  private land!: Land;
  private minis: (Mini | undefined)[] = [];
  private shade: HTMLCanvasElement | null = null;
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
    this.land = new Land(R);
    this.shade = null;
    this.shadeKey = '';
    this.minis = [];
    this.ports.clear();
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
    return place(this.realm, p);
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

  private ports = new Map<number, [number, number][]>();
  /** Where a town's boats lie: the sea if it is close by, else the river, and a few tiles of it. None if there is no water near. */
  private port(site: number): [number, number][] {
    let p = this.ports.get(site);
    if (p) return p;
    const G = this.realm.region, s = G.sites[site], near: [number, number, number][] = [];
    for (let y = Math.max(0, s.y - 8); y <= Math.min(G.h - 1, s.y + 8); y++) for (let x = Math.max(0, s.x - 8); x <= Math.min(G.w - 1, s.x + 8); x++) {
      const t = G.tiles[y * G.w + x], d = Math.hypot(x - s.x, y - s.y);
      if (t <= LAND.SHALLOW) near.push([d, x, y]);
      else if (t === LAND.RIVER) near.push([d + 4, x, y]);
    }
    p = [];
    const quay = harbour(G, site); // where the rules say it is
    if (quay >= 0) for (const n of near) n[0] = Math.hypot(n[1] - (quay % G.w), n[2] - Math.floor(quay / G.w));
    for (const [, x, y] of near.sort((a, b) => a[0] - b[0])) if (p.length < 5 && p.every(([a, b]) => Math.abs(a - x) + Math.abs(b - y) > 1)) p.push([x, y]);
    this.ports.set(site, p);
    return p;
  }
  private mini(i: number, season: number): Mini {
    const R = this.realm, sim = R.towns[i], W = sim.world, lost = R.ruined[i];
    const old = this.minis[i], now = performance.now();
    if (old && now - old.at < 400) return old;
    const key = `${season}/${W.version}/${lost ? 1 : 0}/${W.buildings.length}/${lost ? '' : tradesKey(W.byType.workshop) + '/' + tradesKey(W.byType.farm)}`;
    if (old && old.key === key) { old.at = now; old.boats = lost ? 0 : boatsIn(sim); return old; }
    const g = new Pix(MW, MH, MW >> 1, (MH >> 1) + 2);
    const G = R.region, home = G.sites[R.site[i]];
    const lights: [number, number][] = [], mills: [number, number, number][] = [];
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
      if (!lost && !house && mark(g, b, x, y)) { mills.push([x + 1, y - 2, b.id]); continue; }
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
    const m: Mini = { cv: g.canvas(old?.cv), key, at: now, boats: lost ? 0 : boatsIn(sim), lights, low, wide, mills };
    this.minis[i] = m;
    return m;
  }

  // ---------------------------------------------------------------- frame
  draw() {
    const R = this.realm;
    const G = R.region;
    const season = R.towns[0].season;
    const live = R.live();
    const base = this.land.picture(season);
    const sk = R.lord.join() + `${R.site.length}/${live.length}/` + live.map((k) => Math.round((R.stats[k]?.pop ?? 0) / 40)).join();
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
    g.drawImage(base, ox - SEAWARD * z, oy - SEAWARD * z, (G.w + SEAWARD * 2) * z, (G.h + SEAWARD * 2) * z);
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
    for (const a of live) for (const b of live) if (a < b && tieOf(R, a, b).allied && (this.selected < 0 || this.selected === a || this.selected === b)) line(a, b, 'rgba(120,225,140,0.75)', [3, 5], 2);
    for (const w of R.wars) if (w.end < 0 && !R.ruined[w.a] && !R.ruined[w.b]) line(w.a, w.b, 'rgba(235,70,70,0.95)', [8, 6], 3);

    diggings(R, g, ox, oy, z, Math.max(1, Math.round(u)), season, dark);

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
      for (const [mx, my, id] of m.mills) { // the sails: upright, or aslant every other moment while they turn
        const b = R.towns[i].world.buildings[id], go = turning(R.towns[i], b), at = go && Math.floor(now / 260 + id) % 2, X = x + mx * k, Y = y + my * k;
        g.fillStyle = go ? '#f6f0e0' : '#a98f6c';
        for (let q = -4; q <= 4; q++) if (q) { if (at) { g.fillRect(X + Math.round(q * 0.75) * k, Y + Math.round(q * 0.75) * k, k, k); g.fillRect(X + Math.round(q * 0.75) * k, Y - Math.round(q * 0.75) * k, k, k); } else { g.fillRect(X + q * k, Y, k, k); g.fillRect(X, Y + q * k, k, k); } }
      }
      if (m.boats) this.port(R.site[i]).slice(0, m.boats).forEach(([bx, by], n) => { // drawn up or moored, sail down, and a jetty for the first of them
        const X = Math.round(ox + (bx + 0.5) * z), Y = Math.round(oy + (by + 0.5) * z), r = (a: number, b: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(X + a * k, Y + b * k, w * k, h * k); };
        if (!n) { const d = Math.hypot(x - X, y - Y) || 1; for (let q = -1; q < 5; q++) { g.fillStyle = q & 1 ? '#80603a' : '#b3834d'; g.fillRect(Math.round(X + ((x - X) / d) * q * k * 1.5), Math.round(Y + ((y - Y) / d) * q * k * 1.5) - 3 * k, 2 * k, 2 * k); } }
        r(-3, 2, 8, 1, 'rgba(8,20,40,0.35)');
        r(-3, 0, 7, 1, '#8f7257'); r(-2, 1, 5, 1, '#4a372c'); r(0, -4, 1, 4, '#4b3324'); r(-2, -2, 5, 1, '#d8ccae');
      });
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
      if (seaWay(p)) {
        const [ax] = place(R, p, 1.5), [cx] = place(R, p, -1.5), end = p.kind === 'army' || !!p.group.length;
        for (let q = 1; q < 9; q++) { // the wake opens out behind her and fades
          const [wx, wy] = place(R, p, q * 0.42), w = Math.ceil(q / 3) * pk * 0.5, X2 = ox + wx * z, Y2 = oy + wy * z + pk;
          g.fillStyle = `rgba(226,240,244,${(0.62 - q * 0.065).toFixed(2)})`;
          for (const s of [-1, 1]) g.fillRect(Math.round(X2 - pk / 2), Math.round(Y2 + s * w * 1.1), pk, Math.max(1, pk / 2));
        }
        const cv = sailing(p.id, cx < ax, end ? 'folk' : p.food ? 'food' : p.goods ? 'goods' : ''), k2 = Math.max(1, pk * 0.5), bob = Math.round(Math.sin(now / 420 + p.id) * 0.6 * k2);
        g.drawImage(cv, Math.round(X - 9.5 * k2), Math.round(Y - 16 * k2) + bob, 19 * k2, 19 * k2);
        continue;
      }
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
        const n = teamOf(p);
        if (n) { // the pole, a pair of oxen with one hidden behind the other, and the carter beside them
          r(1, 0, 2, 0.5, '#6b4a2b');
          for (let q = Math.min(2, Math.ceil(n / 2)) - 1; q >= 0; q--) for (const [dy, c, d] of n > 1 ? [[-1, '#c79a63', '#8a6238'], [0, '#7a4a30', '#51301f']] as const : [[0, '#7a4a30', '#51301f']] as const) {
            const a = 3 + q * 4.5;
            r(a, -2 + dy, 3, 1.5, c); r(a + 3, -2.5 + dy, 1, 1.5, c); r(a + 3.5, -3 + dy, 0.5, 0.5, '#efe3c8');
            if (!dy) { r(a + (step ? 0 : 0.5), -0.5, 0.5, 1.5, d); r(a + (step ? 2.5 : 2), -0.5, 0.5, 1.5, d); }
          }
          r(2, -1.5, 1, 1, '#e6b98f'); r(2, -0.5, 1, 2, '#5f7fa3'); r(2.5, -3.5, 0.5, 2.5, '#d9b06a');
          continue;
        }
        r(1, 0, 2, 0.5, '#6b4a2b'); // the shafts, and whoever pulls
        r(3, -3, 1, 1, '#e6b98f'); r(3, -2, 1, 2, '#5f7fa3');
        r(step ? 3 : 2.5, 0, 0.5, 2, '#4a321c'); r(step ? 3 : 4, 0, 0.5, 2, '#4a321c');
      }
    }

    // townsfolk mending a road, or camping by a river until the bridge is up
    for (const w of gangs(R.region, R.tick)) {
      const X = Math.round(ox + ((w.i % R.region.w) + 0.5) * z), Y = Math.round(oy + (Math.floor(w.i / R.region.w) + 0.5) * z), hit = Math.floor(now / 300);
      const r = (a: number, b: number, wd: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(X + a * pk), Math.round(Y + b * pk), Math.ceil(wd * pk), Math.ceil(h * pk)); };
      if (w.camp) for (let q = 0; q < 4; q++) r(-7 - q * 0.5, -3 + q, 1 + q, 1, q ? '#cbb88f' : '#e6d8b4');
      for (let q = 0; q < w.n; q++) {
        const a = -3 + q * 2, b = (q % 2) * 2 + 1, up = (hit + q) % 2;
        r(a, b, 1, 1, '#e6b98f'); r(a, b + 1, 1, 2, ['#7a6a9a', '#5f7fa3', '#9a6a5a', '#5f8a6a'][q]); r(a + 1, b + (up ? -0.5 : 1), 0.5, 1.5, '#8a5a32');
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

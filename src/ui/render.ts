// The town as you see it, frame by frame. paint.ts makes the still picture once a season and folk.ts the
// people; this lays them together with smoke, weather, dusk and lamplight. No image files anywhere.
import type { Simulation } from '../sim/sim.ts';
import { TILE } from '../sim/world.ts';
import type { Building, Person } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { MARGIN, S, paintRoom, paintTown, type Painting } from './paint.ts';
import { FEET, SH, SW, clothes, kitOf, sprite, type Pose } from './folk.ts';

export type ColorMode = 'look' | 'activity' | 'mood' | 'creed' | 'faith' | 'wealth' | 'health' | 'age' | 'trait';

// Categorical slots (dark-surface steps of the reference palette), assigned in fixed order.
export const SLOTS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
export const ACTIVITY_GROUPS: { name: string; color: string; kinds: string[] }[] = [
  { name: 'Working', color: SLOTS[0], kinds: ['work'] },
  { name: 'Eating, shopping', color: SLOTS[1], kinds: ['eat', 'shop'] },
  { name: 'At home, relaxing', color: SLOTS[2], kinds: ['home', 'leisure'] },
  { name: 'School, play', color: SLOTS[3], kinds: ['school', 'play'] },
  { name: 'Socialising', color: SLOTS[4], kinds: ['social', 'visit', 'date', 'festival'] },
  { name: 'Job hunt, clinic', color: SLOTS[5], kinds: ['seekjob', 'clinic'] },
  { name: 'Sleeping', color: SLOTS[6], kinds: ['sleep'] },
  { name: 'Protest, begging, theft, jail', color: SLOTS[7], kinds: ['protest', 'beg', 'steal', 'jailed'] },
];
const ACT_COLOR: Record<string, string> = {};
for (const g of ACTIVITY_GROUPS) for (const k of g.kinds) ACT_COLOR[k] = g.color;

const SEQ = ['#0e3d7e', '#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7', '#cce3fd']; // low -> high
const DIV = ['#eb6263', '#b0605f', '#6a6a6a', '#5c89bd', '#338ced']; // bad -> neutral grey -> good

function ramp(stops: string[], t: number): string {
  const v = Math.max(0, Math.min(0.9999, t)) * (stops.length - 1);
  const i = Math.floor(v);
  const f = v - i;
  const a = stops[i];
  const b = stops[i + 1];
  const c = (k: number) => {
    const x = parseInt(a.slice(k, k + 2), 16);
    const y = parseInt(b.slice(k, k + 2), 16);
    return Math.round(x + (y - x) * f);
  };
  return `rgb(${c(1)},${c(3)},${c(5)})`;
}

const ZOOMS = [4, 8, 16, 32, 48, 64]; // screen pixels per tile; whole multiples keep the pixels crisp
const ROOFS_OFF = 32; // from this zoom on, roofs lift off and you can see who is inside
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const BUBBLE = ['.XXXXXXX.', 'XXXXXXXXX', 'XX.X.X.XX', 'XXXXXXXXX', '.XXXXXXX.', '..XX.....', '..X......'];
const BANG = ['XX', 'XX', 'XX', 'XX', '..', 'XX', 'XX'];
const STAR = ['X..X..X', '.X.X.X.', '..XXX..', 'XXXXXXX', '..XXX..', '.X.X.X.', 'X..X..X'];

/** A soft round light, stepped so that it belongs with the pixels. */
function glowDisc(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 48;
  const g = cv.getContext('2d')!;
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
    const d = Math.hypot(x - 23.5, y - 23.5) / 24;
    if (d >= 1) continue;
    g.fillStyle = `rgba(255,190,96,${Math.round((1 - d) ** 1.4 * 7) / 7})`;
    g.fillRect(x, y, 1, 1);
  }
  return cv;
}

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  sim!: Simulation;
  cam = { x: 0, y: 0, zoom: 8 };
  selected: Person | null = null;
  selectedBuilding: Building | null = null;
  follow = false;
  mode: ColorMode = 'look';
  traitId = '';
  traitColor = SLOTS[0];
  private art: Painting | null = null;
  private artKey = '';
  private rooms = new Map<string, HTMLCanvasElement>();
  private facing = new Map<number, number>();
  private night = document.createElement('canvas');
  private glow = glowDisc();
  private rawZoom = 8;
  private dpr = 1;
  private cw = 0;
  private ch = 0;

  private fountain: { x: number; y: number } | null = null;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  setSim(sim: Simulation) {
    const square = sim.world.byType.plaza[0];
    this.fountain = square ? { x: square.x + square.w / 2, y: square.y + square.h / 2 } : null;
    this.sim = sim;
    this.art = null;
    this.artKey = '';
    this.rooms.clear();
    this.facing.clear();
    this.selected = null;
    this.selectedBuilding = null;
    this.resize();
    const W = sim.world;
    this.cam.x = W.cx + 0.5;
    this.cam.y = W.cy + 0.5;
    this.setZoom(16);
  }

  /** Snap to the nearest crisp zoom level. */
  setZoom(z: number) {
    let best = ZOOMS[0];
    for (const s of ZOOMS) if (Math.abs(Math.log(s / z)) < Math.abs(Math.log(best / z))) best = s;
    this.cam.zoom = best;
    this.rawZoom = best;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.cw = Math.max(50, r.width);
    this.ch = Math.max(50, r.height);
    this.canvas.width = Math.round(this.cw * this.dpr);
    this.canvas.height = Math.round(this.ch * this.dpr);
  }

  toTile(px: number, py: number) {
    return { x: (px - this.cw / 2) / this.cam.zoom + this.cam.x, y: (py - this.ch / 2) / this.cam.zoom + this.cam.y };
  }
  zoomAt(px: number, py: number, factor: number) {
    const before = this.toTile(px, py);
    if (Math.abs(Math.log(this.rawZoom / this.cam.zoom)) > 0.5) this.rawZoom = this.cam.zoom;
    this.rawZoom = Math.max(3, Math.min(80, this.rawZoom * factor));
    let best = ZOOMS[0];
    for (const s of ZOOMS) if (Math.abs(Math.log(s / this.rawZoom)) < Math.abs(Math.log(best / this.rawZoom))) best = s;
    this.cam.zoom = best;
    const after = this.toTile(px, py);
    this.cam.x += before.x - after.x;
    this.cam.y += before.y - after.y;
  }
  centerOn(x: number, y: number) {
    this.cam.x = x;
    this.cam.y = y;
  }

  /** Where someone is drawn, in tiles: where they are, but beside the fountain rather than in it. */
  private at(p: Person, alpha: number): [number, number] {
    const x = p.prx + (p.rx - p.prx) * alpha;
    const y = p.pry + (p.ry - p.pry) * alpha;
    const f = this.fountain;
    if (!f) return [x, y];
    const dx = (x - f.x) / 1.05, dy = (y - f.y) / 0.85;
    const d = Math.hypot(dx, dy);
    if (d >= 1) return [x, y];
    const a = d > 0.05 ? Math.atan2(dy, dx) : hash2(p.key, 9) * 6.283;
    return [f.x + Math.cos(a) * 1.05, f.y + Math.sin(a) * 0.85];
  }
  pickPerson(px: number, py: number, alpha: number): Person | null {
    const t = this.toTile(px, py);
    t.y += 0.25; // sprites stand above their feet
    const reach = Math.max(0.6, 12 / this.cam.zoom);
    let best: Person | null = null;
    let bd = reach * reach;
    for (const p of this.sim.living) {
      if (!p.alive || p.away || this.hidden(p)) continue;
      const [x, y] = this.at(p, alpha);
      const d = (x - t.x) * (x - t.x) + (y - t.y) * (y - t.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }
  pickBuilding(px: number, py: number): Building | null {
    const t = this.toTile(px, py);
    for (const b of this.sim.world.buildings) {
      const r = b.field && t.x >= b.field.x && t.x < b.field.x + b.field.w && t.y >= b.field.y && t.y < b.field.y + b.field.h;
      if (b.gone) continue;
      if (r || (t.x >= b.x && t.x < b.x + b.w && t.y >= b.y && t.y < b.y + b.h)) return b;
    }
    return null;
  }

  /** Under a roof that is on, and so out of sight. */
  private hidden(p: Person): boolean {
    if (p === this.selected || p.inside < 0) return false;
    const b = this.sim.world.buildings[p.inside];
    return this.cam.zoom < ROOFS_OFF && b.type !== 'park' && b.type !== 'plaza' && b.type !== 'market' && !((b.type === 'farm' || b.work) && p.act.kind === 'work');
  }

  colorOf(p: Person): string {
    switch (this.mode) {
      case 'look': return clothes(this.sim, p);
      case 'mood': return ramp(DIV, p.mood);
      case 'faith': return ramp(DIV, p.faith);
      case 'creed': return p.creed >= 0 ? this.sim.creeds[p.creed].color : '#8c8c8c';
      case 'health': return ramp(DIV, p.health * (p.sick ? 0.55 : 1));
      case 'wealth': return ramp(SEQ, Math.log10(1 + p.money) / 3.5);
      case 'age': return ramp(SEQ, this.sim.age(p) / 80);
      case 'trait': return p.custom.includes(this.traitId) ? this.traitColor : '#8c8c8c';
      default: return ACT_COLOR[p.act.kind] ?? '#9c9c9c';
    }
  }

  // ---------------------------------------------------------------- frame
  draw(alpha: number, showFx: boolean) {
    const sim = this.sim;
    const W = sim.world;
    const key = `${W.version}/${sim.season}`;
    if (!this.art || this.artKey !== key) {
      this.art = paintTown(sim, sim.season, this.art?.cv);
      this.artKey = key;
      this.rooms.clear();
    }
    const art = this.art;
    const g = this.ctx;
    const z = this.cam.zoom;
    const u = z / S; // screen pixels per art pixel
    if (this.follow && this.selected && this.selected.alive) {
      const p = this.selected;
      this.cam.x += (p.prx + (p.rx - p.prx) * alpha - this.cam.x) * 0.12;
      this.cam.y += (p.pry + (p.ry - p.pry) * alpha - this.cam.y) * 0.12;
    }
    const ox = Math.round(this.cw / 2 - this.cam.x * z);
    const oy = Math.round(this.ch / 2 - this.cam.y * z);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#16212b';
    g.fillRect(0, 0, this.cw, this.ch);
    g.imageSmoothingEnabled = u < 1;
    g.drawImage(art.cv, ox - MARGIN * z, oy - MARGIN * z, art.cv.width * u, art.cv.height * u);
    g.imageSmoothingEnabled = false;
    const now = performance.now();
    const hour = sim.hour;
    const box = (x: number, y: number, w: number, h: number, c: string) => {
      g.fillStyle = c;
      g.fillRect(ox + x * u, oy + y * u, w * u, h * u);
    };
    const seen = (x: number, y: number, r: number) => ox + (x + r) * u > 0 && oy + (y + r) * u > 0 && ox + (x - r) * u < this.cw && oy + (y - r) * u < this.ch;

    // light on the water
    if (u >= 1 && sim.season !== 3) {
      const phase = Math.floor(now / 500);
      for (const [x, y] of art.water) {
        const i = y * W.w + x;
        if (hash2(i, phase) > 0.28 || !seen(x * S, y * S, 16)) continue;
        box(x * S + 3 + Math.floor(hash2(i, phase + 1) * 8), y * S + 3 + Math.floor(hash2(i, phase + 2) * 9), 2 + Math.floor(hash2(i, phase + 3) * 3), 1, 'rgba(214,238,244,0.6)');
      }
    }

    // --- buildings: roofs off when close, boards over the windows of the empty ones
    const open = z >= ROOFS_OFF;
    const awake = new Set<number>();
    for (const b of W.buildings) for (const id of b.occupants) if (sim.people[id].act.kind !== 'sleep') { awake.add(b.id); break; }
    for (const b of W.buildings) {
      if (b.type === 'park' || b.type === 'plaza' || b.gone || b.ruin || b.work?.is === 'new' || !seen(b.x * S + 24, b.y * S + 24, 60)) continue;
      const empty = b.type === 'house' ? !b.residents.length : !!b.closed;
      if (open && b.type !== 'market' && (b.occupants.length || b === this.selectedBuilding)) {
        const rk = `${b.id}/${b.residents.length}`;
        let room = this.rooms.get(rk);
        if (!room) this.rooms.set(rk, (room = paintRoom(b)));
        g.drawImage(room, ox + b.x * z, oy + b.y * z - 6 * u, b.w * z, b.h * z + 6 * u);
      } else if (empty) for (const [x, y, w, h] of art.windows.get(b.id) ?? []) {
        box(x - 1, y, w + 2, 1, '#7d5f41');
        box(x - 1, y + h - 2, w + 2, 1, '#6a4e35');
      }
    }

    const pos = (p: Person): [number, number] => { const [x, y] = this.at(p, alpha); return [ox + x * z, oy + y * z]; };
    const sel = this.selected;

    // --- people, back to front
    const crowd: [number, number, Person][] = [];
    for (const p of sim.living) {
      if (!p.alive || p.away || this.hidden(p)) continue;
      const [fx, fy] = pos(p);
      if (fx > -30 && fy > -10 && fx < this.cw + 30 && fy < this.ch + 50) crowd.push([fy, fx, p]);
    }
    crowd.sort((a, b) => a[0] - b[0]);
    const beat = Math.floor(now / 160);
    for (const [fy, fx, p] of crowd) {
      const color = this.colorOf(p);
      if (u < 1) {
        const X = Math.round(fx);
        const Y = Math.round(fy);
        const d = z < 8 ? 1 : 2;
        g.fillStyle = 'rgba(24,16,20,0.75)';
        g.fillRect(X - d, Y - d * 3, d * 2 + 1, d * 3 + 1);
        g.fillStyle = color;
        g.fillRect(X - d + 1, Y - d * 2 + 1, d * 2 - 1, d * 2 - 1);
        g.fillStyle = '#e5b78c';
        g.fillRect(X - d + 1, Y - d * 3 + 1, d * 2 - 1, d);
        continue;
      }
      const dx = p.rx - p.prx;
      const dy = p.ry - p.pry;
      const walking = !p.act.arrived && Math.abs(dx) + Math.abs(dy) > 0.02;
      if (walking) this.facing.set(p.id, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0);
      const asleep = p.act.kind === 'sleep' && p.act.arrived;
      const dir = asleep ? 0 : walking ? this.facing.get(p.id)! : Math.floor(hash2(p.id + 1, sim.day * 7 + Math.floor(hour / 2)) * 4) % 4;
      const f = (beat + p.id) % 4;
      const pose: Pose = asleep ? 'lie' : walking && f % 2 ? (f === 1 ? 'step1' : 'step2') : 'stand';
      const cv = sprite(p, sim.age(p), color, dir, pose, asleep ? '' : kitOf(sim, p));
      const X = Math.round(fx / u) * u;
      const Y = Math.round(fy / u) * u;
      if (!asleep) {
        g.fillStyle = 'rgba(16,14,34,0.3)';
        g.fillRect(X - 4 * u, Y - u, 9 * u, 2 * u);
        g.fillRect(X - 3 * u, Y - 2 * u, 7 * u, 4 * u);
      }
      const idle = !walking && !asleep && (beat + p.id * 3) % 14 < 1 ? 1 : 0; // a small shift of weight now and then
      g.drawImage(cv, X - FEET[0] * u, Y - (FEET[1] - idle) * u, SW * u, SH * u);
    }

    // --- smoke from the hearths that are lit
    if (u >= 0.5) for (const [id, [x, y]] of art.chimneys) {
      const b = W.buildings[id];
      const lit = b.type === 'workshop' ? awake.has(id) && hour >= b.open[0] && hour < b.open[1] : awake.has(id) && (sim.season === 3 || hour < 9 || hour > 16);
      if (!lit || !seen(x, y, 40)) continue;
      const dark = b.type === 'workshop' ? '96,92,98' : '226,226,232';
      for (let k = 0; k < 5; k++) {
        const t = ((now / 2600 + k / 5 + hash2(id + 1, 60)) % 1);
        const r = 1 + Math.round(t * 3);
        box(Math.round(x + Math.sin(t * 5 + id) * 2 + t * 9) - (r >> 1), Math.round(y - t * 24) - r, r + 1, r + 1, `rgba(${dark},${((1 - t) * 0.5).toFixed(2)})`);
      }
    }

    // --- weather. For the eye only: how wet the days are follows how the year is going for the fields.
    const wet = hash2(sim.day + 1, 61 + sim.townName.length) < [0.3, 0.16, 0.32, 0.4][sim.season] * Math.max(0.3, Math.min(1.6, sim.weather));
    const from = 6 + hash2(sim.day + 1, 62) * 10;
    const falling = wet && hour >= from && hour < from + 7;
    if (falling) {
      const q = Math.max(1, Math.round(u));
      if (sim.season === 3) {
        g.fillStyle = 'rgba(250,252,255,0.85)';
        for (let k = 0; k < 170; k++) {
          const v = 0.02 + hash2(k + 1, 63) * 0.03;
          const y = (hash2(k + 1, 64) * this.ch + now * v) % this.ch;
          const x = (hash2(k + 1, 65) * this.cw + Math.sin(now / 1400 + k) * 14 + this.cw) % this.cw;
          g.fillRect(Math.round(x), Math.round(y), k % 3 ? q : q + 1, k % 3 ? q : q + 1);
        }
      } else {
        g.fillStyle = 'rgba(30,44,74,0.2)';
        g.fillRect(0, 0, this.cw, this.ch);
        g.fillStyle = 'rgba(190,212,234,0.5)';
        for (let k = 0; k < 220; k++) {
          const y = (hash2(k + 1, 64) * this.ch + now * (0.55 + hash2(k + 1, 63) * 0.25)) % this.ch;
          const x = (hash2(k + 1, 65) * this.cw - y * 0.18 + this.cw * 2) % this.cw;
          g.fillRect(Math.round(x), Math.round(y), 1, 9);
        }
      }
    }

    // --- dawn, dusk and night, with holes of light in it
    const near = (h: number, w: number) => Math.max(0, 1 - Math.abs(hour - h) / w);
    const warm = near(6.3, 1.4) * 0.14 + near(19.3, 1.6) * 0.22;
    if (warm > 0.01) {
      g.fillStyle = `rgba(255,128,58,${warm.toFixed(3)})`;
      g.fillRect(0, 0, this.cw, this.ch);
    }
    const dark = hour < 4.5 || hour >= 21.5 ? 1 : hour < 7 ? (7 - hour) / 2.5 : hour >= 18.5 ? (hour - 18.5) / 3 : 0;
    if (dark > 0) {
      const q = Math.max(2, Math.round(u * 2)); // one step of light, in screen pixels
      const nw = Math.ceil(this.cw / q);
      const nh = Math.ceil(this.ch / q);
      if (this.night.width !== nw || this.night.height !== nh) { this.night.width = nw; this.night.height = nh; }
      const n = this.night.getContext('2d')!;
      n.globalCompositeOperation = 'source-over';
      n.clearRect(0, 0, nw, nh);
      n.fillStyle = `rgba(13,17,56,${(0.66 * dark).toFixed(3)})`;
      n.fillRect(0, 0, nw, nh);
      n.globalCompositeOperation = 'destination-out';
      n.imageSmoothingEnabled = false;
      const lights: [number, number, number, number][] = [];
      for (const [x, y] of art.lamps) if (seen(x, y, 60)) lights.push([x, y - 12, 46, 0.95 + Math.sin(now / 240 + x) * 0.03]);
      for (const b of W.buildings) {
        const wins = art.windows.get(b.id);
        if (!wins || !awake.has(b.id) || !seen(b.x * S + 24, b.y * S + 24, 70)) continue;
        if (open && b.type !== 'market') lights.push([(b.x + b.w / 2) * S, (b.y + b.h / 2) * S, Math.max(b.w, b.h) * 13, 1]);
        else for (const [x, y, w, h] of wins) lights.push([x + w / 2, y + h / 2 + 2, 15, 0.9]);
      }
      for (const [x, y, r, a] of lights) {
        n.globalAlpha = a;
        n.drawImage(this.glow, (ox + (x - r) * u) / q, (oy + (y - r) * u) / q, (r * 2 * u) / q, (r * 2 * u) / q);
      }
      n.globalAlpha = 1;
      g.drawImage(this.night, 0, 0, nw * q, nh * q);
      g.globalCompositeOperation = 'lighter';
      for (const [x, y, r] of lights) {
        g.globalAlpha = 0.2 * dark;
        g.drawImage(this.glow, ox + (x - r * 0.8) * u, oy + (y - r * 0.8) * u, r * 1.6 * u, r * 1.6 * u);
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      for (const b of W.buildings) if (awake.has(b.id) && !(open && b.type !== 'market')) for (const [x, y, w, h] of art.windows.get(b.id) ?? []) if (seen(x, y, 10)) {
        box(x, y, w, h, `rgba(255,214,120,${(0.95 * dark).toFixed(2)})`);
        if (w > 3) box(x + 1, y, 1, h, `rgba(150,92,40,${(0.6 * dark).toFixed(2)})`);
      }
      for (const [x, y] of art.lamps) box(x - 1, y - 16, 3, 3, `rgba(255,240,190,${dark.toFixed(2)})`);
    }

    // --- marks: home and work of the selected person, or the selected building, and their ties
    const outline = (b: Building, color: string) => {
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.strokeRect(ox + b.x * z - 2, oy + b.y * z - 2, b.w * z + 4, b.h * z + 4);
      g.setLineDash([]);
    };
    if (sel && sel.alive) {
      if (sel.homeId >= 0) outline(W.buildings[sel.homeId], 'rgba(255,255,255,0.85)');
      if (sel.jobId >= 0) outline(W.buildings[sel.jobId], 'rgba(226,182,87,0.95)');
      const [sx, sy] = pos(sel);
      g.lineWidth = 1.4;
      for (const [oid, rl] of sel.rels) {
        const o = sim.people[oid];
        if (!o.alive) continue;
        const kin = sel.parents.includes(oid) || sel.children.includes(oid);
        let c = '';
        if (sel.partnerId === oid) c = 'rgba(238,127,172,0.9)';
        else if (kin) c = 'rgba(132,185,243,0.75)';
        else if (rl.friend) c = 'rgba(83,197,86,0.6)';
        else if (rl.rival) c = 'rgba(235,98,99,0.75)';
        if (!c) continue;
        const [x, y] = pos(o);
        g.strokeStyle = c;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(x, y);
        g.stroke();
      }
    }
    if (this.selectedBuilding) outline(this.selectedBuilding, 'rgba(255,255,255,0.95)');

    // little signs of life: talk, love, quarrels
    if (showFx && u >= 1) {
      const icon = (rows: string[], x: number, y: number, c: string) => {
        const k = Math.max(1, Math.floor(u));
        const w = rows[0].length;
        g.fillStyle = 'rgba(20,14,10,0.6)';
        g.fillRect(x - (w / 2) * k - k, y - k, (w + 2) * k, (rows.length + 2) * k);
        g.fillStyle = c;
        rows.forEach((row, ry) => {
          for (let rx = 0; rx < w; rx++) if (row[rx] === 'X') g.fillRect(x - (w / 2) * k + rx * k, y + ry * k, k, k);
        });
      };
      let talk = 0;
      for (const f of sim.fx) {
        const age = sim.tick - f.t;
        if (age > 8) continue;
        const plain = f.k !== 'love' && f.k !== 'argue' && f.k !== 'fight' && f.k !== 'baby';
        if (plain && (u < 2 || age > 3 || talk++ > 12)) continue; // ordinary talk is everywhere: hint at it
        const x = Math.round(ox + f.x * z);
        const y = Math.round(oy + f.y * z - 25 * u - age * u);
        if (f.k === 'love') icon(HEART, x, y, '#f47aa8');
        else if (f.k === 'argue') icon(BANG, x, y, '#f0605f');
        else if (f.k === 'fight') icon(STAR, x, y, '#f0605f');
        else if (f.k === 'baby') icon(STAR, x, y, '#fbd34b');
        else icon(BUBBLE, x, y, '#ffffff');
      }
    }

    // names of notable buildings, when close
    if (z >= 32) {
      g.font = '600 11px system-ui, sans-serif';
      g.textAlign = 'center';
      for (const b of W.buildings) {
        if (b.type === 'house' && b !== this.selectedBuilding) continue;
        const x = ox + (b.x + b.w / 2) * z;
        const y = oy + b.y * z - 14 * u;
        if (x < -80 || y < 0 || x > this.cw + 80 || y > this.ch + 10) continue;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(10,12,16,0.85)';
        g.strokeText(b.name, x, y);
        g.fillStyle = '#f2efe6';
        g.fillText(b.name, x, y);
      }
    }

    if (sel && sel.alive) {
      const [x, y] = pos(sel);
      const top = y - (u >= 1 ? 18 * u : 8);
      const bob = Math.round(Math.sin(now / 220) * 2);
      const k = Math.max(2, Math.floor(u));
      g.fillStyle = 'rgba(10,12,16,0.85)';
      for (let i = 0; i < 4; i++) g.fillRect(Math.round(x) - (4 - i) * k - 1, top - 5 * k + i * k + bob - 1, (4 - i) * 2 * k + 2, k + 2);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) g.fillRect(Math.round(x) - (4 - i) * k, top - 5 * k + i * k + bob, (4 - i) * 2 * k, k);
      g.font = '600 12px system-ui, sans-serif';
      g.textAlign = 'center';
      const label = `${sel.first} ${sel.last}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(10,12,16,0.85)';
      g.strokeText(label, x, top - 5 * k - 6);
      g.fillStyle = '#ffffff';
      g.fillText(label, x, top - 5 * k - 6);
    }
  }
}

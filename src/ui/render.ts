// The town as you see it, frame by frame. paint.ts makes the still picture once a season and folk.ts the
// people; this lays them together with smoke, weather, dusk and lamplight. No image files anywhere.
import { TOOLS } from '../sim/tools.ts';
import type { Simulation } from '../sim/sim.ts';
import { TILE } from '../sim/world.ts';
import { DAYS_PER_SEASON, type Building, type Person } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import type { Party } from '../sim/realm.ts';
import { Layer, MARGIN, S, paintRoom } from './paint.ts';
import { cart, cartEnd, type Load, type Spot } from './sites.ts';
import { clothes, feet, kitOf, sprite, type Pose } from './folk.ts';
import { Pix } from './pix.ts';
import { POT, flames } from './camp.ts';
import { begun, handsAt } from './now.ts';
import { cold, fetching, grinding, logs, millOf, raising, seaWay, smithy, teamOf, teamOut, turning } from './given.ts';
import { grazing, posts, type Post } from './lively.ts';
import { beast, ploughArt, team } from './beasts.ts';
import { sack, sails, wheel } from './trades.ts';

export type ColorMode = 'look' | 'activity' | 'mood' | 'creed' | 'faith' | 'wealth' | 'health' | 'age' | 'trait';

// Categorical slots (dark-surface steps of the reference palette), assigned in fixed order.
export const SLOTS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
export const ACTIVITY_GROUPS: { name: string; color: string; kinds: string[] }[] = [
  { name: 'Working', color: SLOTS[0], kinds: ['work', 'raise', 'wood', 'grind'] },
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
const HAMMER = ['.XXXXX.', 'XXXXXXX', '..XXXX.', '...X...', '...X...', '...X...', '...X...'];
const GLASS = ['XXXXX', '.XXX.', '..X..', '.X.X.', 'XXXXX'];
const STAR = ['X..X..X', '.X.X.X.', '..XXX..', 'XXXXXXX', '..XXX..', '.X.X.X.', 'X..X..X'];

const carts = new Map<string, HTMLCanvasElement>();
/** A cart on the move. dir as for people: 0 towards us, 1 away, 2 left, 3 right. */
function cartArt(load: Load, dir: number, spin: number): HTMLCanvasElement {
  const key = `${load}/${dir}/${spin}`;
  const old = carts.get(key);
  if (old) return old;
  let g = new Pix(26, 24);
  if (dir < 2) cartEnd(g, 5, 21, load, spin);
  else cart(g, 2, 21, load, spin, true);
  if (dir === 3) {
    const m = new Pix(26, 24);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) m.buf[y * 26 + 25 - x] = g.buf[y * 26 + x];
    g = m;
  }
  const cv = g.canvas();
  carts.set(key, cv);
  return cv;
}
/** Somebody to be drawn, and how. */
interface Figure { x: number; y: number; p: Person; from: Simulation; dir?: number; pose?: Pose; kit?: string; cart?: HTMLCanvasElement; team?: number }
/** Something else that stands among them: an animal, a plough, a sack. `c`: its colour where there is no room for more than a dot. */
interface Thing { cv: HTMLCanvasElement; ax: number; ay: number; c: string; big: boolean }
let sackArt: HTMLCanvasElement | null = null;
const SACK = () => { if (!sackArt) { const g = new Pix(8, 12); sack(g, 1, 9); sackArt = g.canvas(); } return sackArt; };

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
  private art: Layer | null = null;
  private next: Layer | null = null; // the coming season, being painted out of sight
  private spare: HTMLCanvasElement | undefined;
  private artTick = -1;
  private clock = 0; // seconds of work done with hammer and hoe; stands still while the world does
  private lastNow = 0;
  private movedAt = 0;
  private rooms = new Map<string, HTMLCanvasElement>();
  private pot: HTMLCanvasElement | null = null;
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
    this.spare ??= this.art?.cv;
    this.art = this.next = null;
    this.artTick = -1;
    this.rooms.clear();
    this.facing.clear();
    this.hands.clear();
    this.seats.clear();
    this.callAt = -1;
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
    const job = this.jobOf(p);
    if (job) return [job.x / S, job.y / S];
    const post = this.stir.at.get(p.id);
    if (post) return [post.x / S, post.y / S];
    const seat = this.seats.get(p.id);
    if (seat && p.inside >= 0) return [seat[0] / S, seat[1] / S];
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
  /** The building site someone is working on at this moment, if they are. */
  private siteOf(p: Person): Building | null {
    if (p.inside < 0) return null;
    const b = this.sim.world.buildings[p.inside];
    return this.hands.get(b.id)?.includes(p.id) ? b : null;
  }
  private hands = new Map<number, number[]>(); // by site: who is working on it at this moment
  private seats = new Map<number, [number, number, number]>(); // by person: a place by the fire of their camp
  private callAt = -1;
  private stir: ReturnType<typeof posts> = { at: new Map<number, Post>(), teams: [], sacks: [], sparks: [] };
  /** Who is to be seen at every site, worked out once for each step of the simulation. */
  private rollCall() {
    const sim = this.sim, camps = this.art!.camps;
    if (this.callAt === sim.tick) return;
    this.callAt = sim.tick;
    this.hands.clear();
    this.seats.clear();
    for (const b of sim.world.buildings) {
      const w = b.work;
      if (!w || !b.occupants.length) continue;
      const at = handsAt(sim, b);
      if (at.length) this.hands.set(b.id, at);
      const camp = camps.get(b.id);
      if (!camp) continue;
      let n = 0;
      for (const id of b.occupants) {
        if (at.includes(id) || sim.people[id].act.kind === 'sleep') continue;
        const [x, y, d] = camp.seats[n % camp.seats.length], more = Math.floor(n++ / camp.seats.length) * 4;
        this.seats.set(id, [x + Math.sign(x - camp.fire[0]) * more, y + more, d]);
      }
    }
  }
  /** Which of the jobs on the site is theirs today, and where they are with it, in art pixels. */
  private jobOf(p: Person): (Spot & { half: boolean; out: boolean }) | null {
    const b = this.siteOf(p);
    const all = b && this.art?.spots.get(b.id);
    if (!b || !all?.length) return null;
    const at = this.hands.get(b.id)!, i = at.indexOf(p.id), few = all.filter((s) => !s.many).length;
    const spots = at.length > few ? all : all.slice(0, few);
    const s = spots[(i + this.sim.day) % spots.length];
    const again = Math.floor(i / spots.length) * 6; // more hands than places: they stand a little apart
    const t = this.clock + hash2(p.key, 77) * 5;
    if (!s.to) return { ...s, x: s.x + again, half: (t * (s.job === 'saw' ? 1.6 : 1.15)) % 1 < 0.5, out: false };
    // to and fro between the heap and the ladder, loaded one way only
    const far = Math.hypot(s.to[0] - s.x, s.to[1] - s.y), way = ((t * 11) / Math.max(8, far)) % 2, f = way < 1 ? way : 2 - way;
    const dx = (s.to[0] - s.x) * (way < 1 ? 1 : -1);
    return { ...s, x: s.x + (s.to[0] - s.x) * f, y: s.y + (s.to[1] - s.y) * f + again, dir: dx < 0 ? 2 : 3, half: (t * 3) % 1 < 0.5, out: way < 1 };
  }
  /** Parties setting out from here or about to arrive, on the high road that leads towards the other town. The realm only says when they left and when they are due. */
  private travellers(alpha: number): Figure[] {
    const R = this.sim.realm;
    const out: Figure[] = [];
    if (!R) return out;
    const W = this.sim.world, me = this.sim.idx, now = R.tick + alpha;
    const PACE = 2.5; // tiles in ten minutes: under half of what somebody walks without a load
    const place = (i: number) => R.region.sites[i];
    const here = place(R.site[me]);
    for (const p of R.parties) {
      if (seaWay(p)) continue; // not by this road
      const leaving = p.from === me;
      if (!leaving && (p.to !== me || p.kind === 'settlers')) continue;
      const other = leaving ? (p.kind === 'settlers' ? place(p.to) : place(R.site[p.to])) : place(R.site[p.from]);
      if (!other) continue;
      const dx = other.x - here.x, dy = other.y - here.y;
      const side: [number, number] = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
      const far = (side[0] ? (side[0] > 0 ? W.w - W.cx : W.cx) : side[1] > 0 ? W.h - W.cy : W.cy) + MARGIN - 9; // out of sight in the haze
      const gone = leaving ? (now - p.start) * PACE : far - (p.end - now) * PACE;
      if (leaving ? gone > far || now > (p.start + p.end) / 2 : p.end - now > far / PACE || now < (p.start + p.end) / 2) continue;
      const dir = side[0] ? (side[0] > 0 === leaving ? 3 : 2) : side[1] > 0 === leaving ? 0 : 1;
      this.file(p, out, dir, (n) => {
        const d = Math.max(2.4, leaving ? gone - n : far - gone + n); // n: tiles behind the first of them
        return [W.cx + 0.5 + side[0] * d + (side[0] ? 0 : dir === 1 ? 0.3 : -0.3), W.cy + 0.55 + side[1] * d + (side[1] ? 0 : dir === 3 ? 0.25 : -0.1)];
      });
    }
    return out;
  }
  /** One party, in marching order. */
  private file(p: Party, out: Figure[], dir: number, at: (behind: number) => [number, number]) {
    const R = this.sim.realm!;
    const step = Math.floor(this.clock * 6);
    const spin = step & 1;
    const pose = (i: number): Pose => ((step + i) % 2 ? ((step + i) % 4 === 1 ? 'step1' : 'step2') : 'stand');
    const put = (q: Person, from: Simulation, n: number, kit: string, off = 0, load?: HTMLCanvasElement) => {
      const [x, y] = at(n);
      out.push({ x: x + (dir < 2 ? off : 0), y: y + (dir < 2 ? 0 : off), p: q, from, dir, pose: pose(out.length), kit, cart: load });
    };
    const who = p.people.map((e) => ({ q: R.towns[e.w].people[e.id], s: R.towns[e.w] })).filter((e) => e.q?.alive);
    if (p.kind === 'army') who.slice(0, 26).forEach((e, i) => put(e.q, e.s, (i >> 1) * 0.9, 'spear', i % 2 ? 0.45 : -0.25));
    else if (p.group.length) p.group.slice(0, 14).forEach((q, i) => put(q, R.towns[p.from], i * 0.9 + (p.kind === 'settlers' && i ? 1.4 : 0), i || p.kind !== 'settlers' ? 'pack' : 'shafts', (i % 2) * 0.35, !i && p.kind === 'settlers' ? cartArt('cover', dir, spin) : undefined));
    else if (who.length) {
      const bare = p.kind === 'caravan' && TOOLS.carts && !p.cart; // no cart to be had: what they trade goes on their back
      const n = teamOf(p);
      put(who[0].q, who[0].s, 0, bare ? 'pack' : n ? 'goad' : 'shafts', 0, bare ? undefined : cartArt(p.food ? 'food' : p.goods ? 'goods' : '', dir, spin));
      out[out.length - 1].team = n;
    }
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
  /** Whoever clicks on a house wants to see inside, unless it is being built: then the building is the thing to see. */
  private lookIn(b: Building): boolean {
    return b === this.selectedBuilding && (!b.work || b.work.is === 'mend');
  }
  private hidden(p: Person): boolean {
    if (p === this.selected || p.inside < 0 || this.stir.at.has(p.id)) return false;
    const b = this.sim.world.buildings[p.inside];
    if (b.type === 'park' || b.type === 'plaza' || b.type === 'market') return false;
    if (this.siteOf(p) || this.seats.has(p.id) || (b.type === 'farm' && b.field && p.act.kind === 'work')) return false; // out in the open
    return this.cam.zoom < ROOFS_OFF || (!!b.work && !this.lookIn(b)) || millOf(b) === 'wind';
  }

  /** How somebody at work holds themselves: a hoe in the field, a hammer on the scaffold, a plank on the way there. */
  private labour(p: Person, walking: boolean, dir: number, pose: Pose, kit: string): { dir: number; pose: Pose; kit: string } {
    const sim = this.sim;
    const same = { dir, pose, kit };
    if (walking) {
      const crew = sim.world.buildings[p.act.dest].work?.crew;
      const i = crew ? crew.indexOf(p.id) : -1;
      if (raising(p)) return { dir, pose, kit: hash2(p.key, sim.day + 79) < 0.35 ? 'plank' : 'tool' };
      return i < 0 ? same : { dir, pose, kit: i === 1 ? 'plank' : 'tool' };
    }
    const swing = this.clock + hash2(p.key, 77) * 5, wood = fetching(p);
    if (wood) return wood.cutting ? { dir: hash2(p.key, sim.tick >> 4) < 0.5 ? 2 : 3, pose: (swing * 1.1) % 1 < 0.5 ? 'up' : 'down', kit: 'axe' } : same;
    const job = this.jobOf(p);
    if (!job && raising(p)) return { dir: 1, pose: (swing * 1.2) % 1 < 0.5 ? 'up' : 'down', kit: 'hammer' }; // patching a wall or a roof
    if (job) {
      if (job.to) return { dir: job.dir, pose: job.half ? 'step1' : 'step2', kit: job.out ? job.load ?? 'plank' : '' };
      return { dir: job.dir, pose: job.half ? 'up' : 'down', kit: { dig: 'spade', hew: 'axe', saw: 'saw', nail: 'hammer', lay: 'hammer', haul: '', lift: 'pole' }[job.job] };
    }
    if (p.inside < 0) return same;
    if (grinding(p)) return p.inside === p.homeId ? { dir: 0, pose: (swing * 1.4) % 1 < 0.5 ? 'up' : 'down', kit: 'quern' } : same;
    const b = sim.world.buildings[p.inside], t = this.clock + hash2(p.key, 77) * 5, side = hash2(p.key, sim.day + 78) < 0.5 ? 2 : 3;
    if (b.type === 'farm' && b.field) {
      if (sim.season === 3) return same;
      const bare = b.tools !== undefined && b.employees.indexOf(p.id) >= Math.floor(b.tools + 1e-6); // no iron tool to be had for them
      // now and then they straighten their back
      const rest = (t * 0.11) % 1 < 0.14;
      return rest ? same : { dir: side, pose: (t * 0.8) % 1 < 0.5 ? 'up' : 'down', kit: bare ? 'stick' : sim.season === 2 ? 'scythe' : 'hoe' };
    }
    const trade = b.type === 'workshop' ? b.name.split(' ').pop() : '';
    if (millOf(b)) return same;
    if (smithy(b) || trade === 'Smithy' || trade === 'Coopers') return { dir: side, pose: t % 1 < 0.5 ? 'up' : 'down', kit: 'hammer' };
    if (trade === 'Carpentry') return { dir: 0, pose: (t * 1.6) % 1 < 0.5 ? 'up' : 'down', kit: 'saw' };
    return same;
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

  private artAt = 0;
  /** The painted town, kept up to date a few milliseconds at a time. */
  private scene(): Layer {
    const sim = this.sim, { x, y } = this.cam;
    if (!this.art) {
      this.art = new Layer(sim, sim.season, this.spare);
      this.spare = undefined;
      this.art.work(120, x, y); // what is in view first
    } else if (this.artTick !== sim.tick) this.art.refresh();
    this.artTick = sim.tick;
    // when frames come slowly, at full speed or on a small machine, more is painted in each, or the seasons would run ahead of the picture
    const now = performance.now(), more = Math.max(1, Math.min(8, (now - this.artAt) / 40));
    this.artAt = now;
    const ready = this.art.work((this.next ? 4 : 8) * more, x, y);
    if (!this.next && ready && this.art.season !== sim.season) {
      this.next = new Layer(sim, sim.season, this.spare);
      this.spare = undefined;
    }
    // the further the season has got on, the more is painted at a time: slowly it goes unseen, at full speed it keeps up
    const late = 1 + 3 * (sim.day % DAYS_PER_SEASON);
    if (this.next && ready && this.next.work(Math.min(60, 6 * more * late), x, y)) {
      this.next.refresh(); // whatever changed while it was being painted
      this.next.work(30, x, y);
      this.spare = this.art.cv;
      this.art = this.next;
      this.next = null;
    }
    return this.art;
  }

  // ---------------------------------------------------------------- frame
  draw(alpha: number, showFx: boolean) {
    const sim = this.sim;
    const W = sim.world;
    const now = performance.now();
    if (this.artTick !== sim.tick) this.movedAt = now;
    if (now - this.movedAt < 400) this.clock += Math.min(100, now - this.lastNow) / 1000;
    this.lastNow = now;
    const art = this.scene();
    this.rollCall();
    this.stir = posts(sim, art.trades, art.pens, this.clock);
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
      if (open && b.type !== 'market' && millOf(b) !== 'wind' && (this.lookIn(b) || (!b.work && b.occupants.some((id) => !(b.type === 'farm' && b.field && sim.people[id].act.kind === 'work'))))) {
        const rk = `${b.id}/${b.residents.length}/${b.made ?? ''}${cold(b) ? 'c' : ''}`;
        let room = this.rooms.get(rk);
        if (!room) this.rooms.set(rk, (room = paintRoom(b)));
        g.drawImage(room, ox + b.x * z, oy + b.y * z - 6 * u, b.w * z, b.h * z + 6 * u);
      } else if (empty) for (const [x, y, w, h] of art.windows.get(b.id) ?? []) {
        box(x - 1, y, w + 2, 1, '#7d5f41');
        box(x - 1, y + h - 2, w + 2, 1, '#6a4e35');
      }
    }

    // --- sails and wheels, and the coals of a forge
    for (const [id, t] of art.trades) {
      const b = W.buildings[id];
      if (t.fire && b.occupants.some((q) => sim.people[q].act.kind === 'work') && seen(t.fire[0], t.fire[1], 20) && !open) {
        const k = Math.floor(now / 170), [x, y] = t.fire;
        box(x - 3, y, 6, 1, '#e8602c'); box(x - 2 + (k % 3), y, 2, 1, '#ffd35c'); box(x - 2, y - 1, 4, 1, k % 2 ? '#f08a34' : '#c8452b'); box(x - 1 + (k % 2), y - 2, 2, 1, '#f08a34'); if (k % 3) box(x + (k % 2), y - 3, 1, 1, '#c8452b');
        box(x - 5, y + 1, 10, 3, 'rgba(255,120,40,0.18)');
      }
      if (!t.hub || !seen(t.hub[0], t.hub[1], 30)) continue;
      const going = turning(sim, b), q = Math.floor((going ? this.clock * 9 : 0) + hash2(id, 204) * 12), wind = millOf(b) === 'wind', cv = wind ? sails(q % 12, going) : wheel(q % 6, sim.season === 3 && !going);
      g.drawImage(cv, ox + (t.hub[0] - (cv.width >> 1)) * u, oy + (t.hub[1] - (cv.height >> 1)) * u, cv.width * u, cv.height * u);
      if (going && !wind) for (let k = 0; k < 7; k++) { const f = (this.clock * 1.6 + k / 7) % 1; box(Math.round(t.hub[0] - 12 + hash2(k, 205) * 24), Math.round(t.hub[1] + 11 - Math.sin(f * 3.1) * 5), 1, 1, 'rgba(226,242,246,0.85)'); }
    }

    const pos = (p: Person): [number, number] => { const [x, y] = this.at(p, alpha); return [ox + x * z, oy + y * z]; };
    const sel = this.selected;

    // --- people, back to front
    const crowd: [number, number, Figure | Thing][] = [];
    for (const p of sim.living) {
      if (!p.alive || p.away || this.hidden(p)) continue;
      const [fx, fy] = pos(p);
      if (fx > -30 && fy > -10 && fx < this.cw + 30 && fy < this.ch + 50) crowd.push([fy, fx, { x: 0, y: 0, p, from: sim }]);
    }
    for (const f of this.travellers(alpha)) crowd.push([oy + f.y * z, ox + f.x * z, f]);
    const stand = (x: number, y: number, cv: HTMLCanvasElement, ax: number, ay: number, c: string, big: boolean) => { if (seen(x, y, 40)) crowd.push([oy + y * u, ox + x * u, { cv, ax, ay, c, big }]); };
    for (const t of this.stir.teams) {
      const f = t.dir === 2 ? -1 : 1, stride = Math.floor(this.clock * 3);
      box(Math.min(t.x, t.from), t.y - 1, Math.abs(t.x - t.from), 2, 'rgba(58,38,24,0.55)'); // the furrow behind them
      stand(t.x, t.y, ploughArt(t.dir), t.dir === 2 ? 12 : 15, 14, '#80603a', false);
      team(t.n, t.dir).forEach(([dx, dy], k) => { const cv = beast('ox', t.coat * 3 + k, t.dir, (stride + k) % 2 ? 'step' : 'stand', true); stand(t.x + f * (t.n > 2 ? 48 : 23) + dx, t.y + 2 + dy, cv, cv.width >> 1, cv.height - 2, '#7a4a30', true); });
    }
    for (const [x, y] of this.stir.sacks) stand(x, y, SACK(), 1, 10, '#c2ae88', false);
    for (const [id, pen] of art.pens) {
      if (!seen(pen.x * S + pen.w * 8, pen.y * S + pen.h * 8, pen.fence ? 60 : 400)) continue;
      const away = this.stir.teams.find((t) => t.coat === id)?.n ?? 0; // those out with a merchant's cart the rules have taken off already
      for (const a of grazing(sim, W.buildings[id], pen, sim.tick + alpha, away)) stand(a.x, a.y, a.cv, a.cv.width >> 1, a.cv.height - 2, a.pale ? '#efe7d8' : '#7a4a30', !a.small);
    }
    crowd.sort((a, b) => a[0] - b[0]);
    const beat = Math.floor(now / 160);
    const parked = new Set<number>();
    for (const [fy, fx, f] of crowd) {
      if ('cv' in f) {
        if (u < 1) { const d = z < 8 ? 1 : f.big ? 2 : 1; g.fillStyle = 'rgba(24,16,20,0.75)'; g.fillRect(Math.round(fx) - d * 2, Math.round(fy) - d * 2, d * 4 + 1, d * 2 + 1); g.fillStyle = f.c; g.fillRect(Math.round(fx) - d * 2 + 1, Math.round(fy) - d * 2, d * 4 - 1, d + 1); continue; }
        const X = Math.round(fx / u) * u, Y = Math.round(fy / u) * u, w = f.cv.width;
        g.fillStyle = 'rgba(16,14,34,0.28)';
        g.fillRect(X - (f.ax - 3) * u, Y - u, (w - 5) * u, 2 * u);
        g.drawImage(f.cv, X - f.ax * u, Y - f.ay * u, w * u, f.cv.height * u);
        continue;
      }
      const p = f.p;
      const color = f.from === sim ? this.colorOf(p) : clothes(f.from, p);
      if (u < 1) {
        const X = Math.round(fx);
        const Y = Math.round(fy);
        const d = z < 8 ? 1 : 2;
        if (f.cart) {
          const q = f.dir === 2 ? d * 3 : f.dir === 3 ? -d * 3 : 0;
          g.fillStyle = '#4f3626';
          g.fillRect(X + q - d * 2, Y - d * 2, d * 4 + 1, d * 2 + 1);
          g.fillStyle = '#dcb172';
          g.fillRect(X + q - d * 2, Y - d * 3, d * 4 + 1, d);
        }
        g.fillStyle = 'rgba(24,16,20,0.75)';
        g.fillRect(X - d, Y - d * 3, d * 2 + 1, d * 3 + 1);
        g.fillStyle = color;
        g.fillRect(X - d + 1, Y - d * 2 + 1, d * 2 - 1, d * 2 - 1);
        g.fillStyle = '#e5b78c';
        g.fillRect(X - d + 1, Y - d * 3 + 1, d * 2 - 1, d);
        continue;
      }
      let { dir, pose, kit } = f;
      let still = false;
      if (pose === undefined) {
        const dx = p.rx - p.prx;
        const dy = p.ry - p.pry;
        const walking = !p.act.arrived && Math.abs(dx) + Math.abs(dy) > 0.02;
        if (walking) this.facing.set(p.id, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0);
        const asleep = p.act.kind === 'sleep' && p.act.arrived;
        dir = asleep ? 0 : walking ? this.facing.get(p.id)! : Math.floor(hash2(p.id + 1, sim.day * 7 + Math.floor(hour / 2)) * 4) % 4;
        const s = (beat + p.id) % 4;
        pose = asleep ? 'lie' : walking && s % 2 ? (s === 1 ? 'step1' : 'step2') : 'stand';
        kit = asleep ? '' : kitOf(sim, p);
        const post = this.stir.at.get(p.id);
        if (post) ({ dir, pose, kit } = post);
        else if (this.seats.has(p.id)) { dir = this.seats.get(p.id)![2]; pose = 'sit'; }
        else if (p.act.kind === 'work' || raising(p) || fetching(p) || (grinding(p) && !walking) || this.siteOf(p)) ({ dir, pose, kit } = this.labour(p, walking && !fetching(p), dir, pose, kit));
        const haul = fetching(p);
        const spot = haul?.cart && !walking ? Math.floor(p.ry) * 4096 + Math.floor(p.rx) : -1; // a cart counts for each who loads it, but one stands there for all who cut in the same place
        if (haul?.cart && !parked.has(spot)) { f.cart = cartArt(haul.load ? 'logs' : '', dir, walking ? beat & 1 : 0); f.team = teamOut(sim); if (f.team && walking) kit = 'goad'; if (spot >= 0) parked.add(spot); }
        still = pose === 'stand';
      }
      const cv = sprite(p, f.from.age(p), color, dir!, pose, kit!);
      const [ax, ay] = feet(cv);
      const X = Math.round(fx / u) * u;
      const Y = Math.round(fy / u) * u;
      const pull = () => { // the cart behind them
        const back = dir === 2 ? -6 : dir === 3 ? -20 : -13, low = dir === 0 ? -34 : dir === 1 ? -5 : -20;
        g.drawImage(f.cart!, X + back * u, Y + low * u, f.cart!.width * u, f.cart!.height * u);
      };
      if (pose !== 'lie') {
        g.fillStyle = 'rgba(16,14,34,0.3)';
        g.fillRect(X - 4 * u, Y - u, 9 * u, 2 * u);
        g.fillRect(X - 3 * u, Y - 2 * u, 7 * u, 4 * u);
      }
      if (f.cart && (dir !== 1 || f.team)) pull();
      if (f.cart && f.team) { // the oxen go where a man would pull, and he walks beside them
        const stride = Math.floor(now / 260);
        team(f.team, dir!).forEach(([dx, dy], k) => { const cv = beast('ox', p.key + k, dir!, (stride + k) % 2 ? 'step' : 'stand', true); g.drawImage(cv, X + (dx - (cv.width >> 1) + (dir === 2 ? -7 : dir === 3 ? 7 : 0)) * u, Y + (dy - cv.height + 2) * u, cv.width * u, cv.height * u); });
      }
      const side = f.cart && f.team ? (dir! < 2 ? [15, 0] : [0, 6]) : [0, 0];
      const idle = still && (beat + p.id * 3) % 14 < 1 ? 1 : 0; // a small shift of weight now and then
      g.drawImage(cv, X - (ax - side[0]) * u, Y - (ay - idle - side[1]) * u, cv.width * u, cv.height * u);
      if (f.cart && dir === 1 && !f.team) pull();
    }
    // what flies off the iron at every blow
    if (u >= 1) for (const [x, y, t] of this.stir.sparks) for (let k = 0; k < 9; k++) {
      const a = -0.3 - hash2(k + 1, 206) * 2.6, far = 3 + hash2(k + 1, 207) * 11;
      box(Math.round(x + Math.cos(a) * far * t), Math.round(y + Math.sin(a) * far * t + t * t * 9), 1, 1, t < 0.35 ? '#fff3c0' : t < 0.7 ? '#ffd35c' : '#f08a34');
    }

    // --- the fires of those who camp on their plot: flames while anybody is up, embers while they sleep
    const fires: [number, number, boolean][] = [];
    for (const [id, c] of art.camps) {
      const b = W.buildings[id];
      if (!b.occupants.length || !seen(c.fire[0], c.fire[1], 60)) continue;
      const up = awake.has(id);
      if (cold(b)) continue; // stones and ash
      fires.push([c.fire[0], c.fire[1], up]);
      if (u < 0.5) { box(c.fire[0] - 3, c.fire[1] - 3, 6, 5, up ? '#f08a34' : '#8a3a26'); continue; }
      if (up) flames(Math.floor(now / 150) + id, (x, y, k) => box(c.fire[0] + x, c.fire[1] + y, 1, 1, k));
      else for (const x of [-2, 0, 1]) box(c.fire[0] + x, c.fire[1] - 1, 1, 1, (Math.floor(now / 700) + x + id) % 3 ? '#c8452b' : '#f08a34');
      this.pot ??= POT.canvas();
      g.drawImage(this.pot, ox + (c.fire[0] - 7) * u, oy + (c.fire[1] - 16) * u, 15 * u, 18 * u);
      if (up) for (let k = 0; k < 4; k++) {
        const t = (now / 2400 + k / 4 + hash2(id + 1, 60)) % 1, r = 1 + Math.round(t * 2);
        box(Math.round(c.fire[0] + Math.sin(t * 5 + id) * 2 + t * 8) - (r >> 1), Math.round(c.fire[1] - 14 - t * 20) - r, r + 1, r + 1, `rgba(214,214,220,${((1 - t) * 0.45).toFixed(2)})`);
      }
    }

    // --- smoke from the hearths that are lit
    if (u >= 0.5) for (const [id, [x, y]] of art.chimneys) {
      const b = W.buildings[id];
      const shop = b.type === 'workshop', winter = sim.season === 3 && !shop;
      if (cold(b) || !seen(x, y, 40)) continue;
      // a fire for the pot morning and evening, in winter one that burns all day and is banked with ash for the night
      const banked = winter && !awake.has(id) && b.type === 'house' && b.residents.length > 0 && logs(b) !== undefined;
      const lit = shop ? awake.has(id) && hour >= b.open[0] && hour < b.open[1] : awake.has(id) && (winter || hour < 9 || hour > 16);
      if (!lit && !banked) continue;
      const n = banked ? 3 : winter ? 11 : 5, rise = banked ? 14 : winter ? 38 : 24, thick = banked ? 0.45 : winter ? 0.85 : 0.5;
      const dark = shop ? '96,92,98' : winter ? '132,134,148' : '226,226,232'; // against snow white smoke would not show
      for (let k = 0; k < n; k++) {
        const t = ((now / (winter ? 3400 : 2600) + k / n + hash2(id + 1, 60)) % 1);
        const r = 1 + Math.round(t * (winter && !banked ? 5 : 3));
        box(Math.round(x + Math.sin(t * 5 + id) * 2 + t * rise * 0.38) - (r >> 1), Math.round(y - t * rise) - r, r + 1, r + 1, `rgba(${dark},${((1 - t) * thick).toFixed(2)})`);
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
      for (const [x, y, up] of fires) lights.push([x, y - 3, up ? 42 + Math.sin(now / 130 + x) * 1.5 : 16, up ? 1 : 0.7]);
      for (const [id, t] of art.trades) if (t.fire && awake.has(id) && seen(t.fire[0], t.fire[1], 60)) lights.push([t.fire[0] + 3, t.fire[1] + 4, 34 + Math.sin(now / 110) * 2, 1]);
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

    // --- how far each building site has got: a bar over it, bright while somebody is at it today and grey while it stands still
    if (z >= 8) for (const b of W.buildings) {
      const w = b.work;
      if (!w || b.gone || (w.is === 'new' && !begun(b)) || !seen(b.x * S + 24, b.y * S + 24, 60)) continue; // a plot merely pegged out speaks for itself
      const k = Math.max(1, Math.floor(u)), wide = 18 * k, x = Math.round(ox + (b.x + b.w / 2) * z) - (wide >> 1), y = oy + b.y * z - 7 * k;
      const c = w.go ? '#f0c04f' : '#aeb6c2', rows = w.go ? HAMMER : GLASS;
      g.fillStyle = 'rgba(20,14,10,0.78)';
      g.fillRect(x - k, y - k, wide + 2 * k, 5 * k);
      g.fillRect(x - 10 * k, y - 3 * k, 9 * k, 9 * k);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(x, y, wide, 3 * k);
      g.fillStyle = c;
      g.fillRect(x, y, Math.max(k, Math.round(((1 - w.left / w.all) * wide) / k) * k), 3 * k);
      const lx = x - 9 * k + (rows === GLASS ? k : 0), ly = y - 2 * k + (rows === GLASS ? k : 0);
      rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === 'X') g.fillRect(lx + i * k, ly + j * k, k, k); });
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
        if ((b.type === 'house' && b !== this.selectedBuilding && !b.work && !b.ruin) || b.gone) continue;
        const x = ox + (b.x + b.w / 2) * z;
        const y = oy + b.y * z - (b.work ? 10 * u + 7 : 14 * u);
        if (x < -80 || y < 0 || x > this.cw + 80 || y > this.ch + 10) continue;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(10,12,16,0.85)';
        const name = b.ruin && !b.work ? `${b.name}, in ruins` : b.work ? `${b.name}, ${b.work.is === 'new' && !begun(b) ? 'pegged out' : `being ${{ new: 'built', mend: 'mended', again: 'built anew' }[b.work.is]}`}` : b.name;
        g.strokeText(name, x, y);
        g.fillStyle = '#f2efe6';
        g.fillText(name, x, y);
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

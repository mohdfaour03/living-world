// Two workshops that do not look like the others: a smithy, open to the street with its forge and anvil, and a mill, with
// sails on a post or a wheel in the water. What moves on them - sparks, sails, the wheel - is laid on by render.ts while
// somebody is at work there; here is the still picture, how a windmill goes up, and what is left of one that fell.
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, ink, inks, patch, speck, tone } from './pix.ts';
import { BEAM, DIRT, DOOR, EARTH, GLASS, GRASS, LINE, MOSS, NEW, ROOF, S, SNOW, WALL, WATER, ruinAge, shape, stepOf, wearOf } from './looks.ts';
import { bars } from './given.ts';
import type { Spot } from './sites.ts';

/** Where things happen at such a place, in art pixels. */
export interface Trade {
  fire?: [number, number]; // the middle of the coals
  anvil?: [number, number]; // its face, where the sparks fly
  hub?: [number, number]; // the axle of sails or wheel
  post?: [number, number]; // where whoever works there stands, at the anvil or at the door
  queue: [number, number][]; // and where people wait with their corn
}
const COAL = inks(['#1b1416', '#2f2527', '#4a3a38']);
const RUST = inks(['#3c3f49', '#6b6f7a', '#a7adb8', '#7d4f3a']);
const SACKS = inks(['#8d7a58', '#c2ae88', '#e0d2b0']);

/** A sack of corn or flour, tied at the neck. x, y: its lower left corner. */
export function sack(g: Pix, x: number, y: number, k = 0) {
  g.shade(x + 5, y + 1, 0.7); g.shade(x + 4, y + 1, 0.7);
  g.rect(x, y - 5, 5, 6, SACKS[1]); g.rect(x, y - 5, 1, 6, SACKS[2]); g.rect(x + 1, y - 6, 3, 1, SACKS[1]); g.rect(x + 4, y - 4, 1, 5, SACKS[0]); g.rect(x, y, 5, 1, SACKS[0]);
  g.rect(x + 1 + (k & 1), y - 8, 2, 2, SACKS[2]); g.rect(x + 1 + (k & 1), y - 7, 2, 1, LINE);
}

// ---------------------------------------------------------------- the smithy
/** The wall left of the door taken out: a brick hearth under a hood, the bellows beside it, and an anvil on its block out in the light. */
export function forge(g: Pix, b: Building, season: number, windows: [number, number, number, number][]): Trade {
  const s = shape(b), x0 = s.x0 + 2, x1 = s.dx - 3, w = x1 - x0, top = s.eave + 3;
  g.rect(x0 - 1, top - 1, w + 2, s.foot - top + 1, BEAM);
  g.rect(x0, top, w, s.foot - top, COAL[0]);
  for (let y = top; y < s.foot - 5; y++) for (let x = x0; x < x1; x++) if ((y - top) % 3 === 0 ? speck(x, y) < 0.35 : (x + y) % 7 === 0) g.set(x, y, COAL[1]); // soot on the back wall
  const h = x0 + 1; // the hearth, waist high, and the hood over it
  g.rect(h, s.foot - 4, 8, 4, WALL.brick[0]); g.rect(h, s.foot - 4, 8, 1, WALL.brick[2]); for (let k = 0; k < 8; k += 3) g.set(h + k, s.foot - 2, WALL.brick[1]);
  g.rect(h, top, 8, 2, WALL.brick[0]); g.rect(h + 1, top + 2, 6, 1, WALL.brick[1]);
  g.rect(h + 1, s.foot - 5, 6, 1, COAL[2]);
  if (w > 11) { g.rect(x1 - 4, s.foot - 6, 4, 3, DOOR[2]); g.rect(x1 - 4, s.foot - 5, 4, 1, LINE); g.rect(x1 - 3, s.foot - 3, 1, 3, BEAM); } // the bellows
  g.rect(x1 - 5, top + 1, 1, 4, RUST[1]); g.rect(x1 - 3, top + 1, 1, 3, RUST[2]); g.rect(x1 - 5, top + 5, 1, 1, RUST[0]); // tongs and a hammer on their hooks
  // out in front: the anvil on a piece of trunk, a tub to quench in, a heap of charcoal
  const ax = x0 + 8, ay = s.foot + 9;
  g.shadeOval(ax + 2, ay + 1, 7, 2, 0.7);
  g.rect(ax - 2, ay - 4, 6, 5, WALL.wood[1]); g.rect(ax - 2, ay - 4, 1, 5, WALL.wood[2]); g.rect(ax + 3, ay - 4, 1, 5, WALL.wood[0]);
  g.rect(ax - 1, ay - 6, 4, 2, RUST[0]); g.rect(ax - 3, ay - 8, 8, 2, RUST[1]); g.rect(ax - 3, ay - 8, 8, 1, RUST[2]); g.set(ax - 4, ay - 8, RUST[1]); g.set(ax - 5, ay - 8, RUST[0]);
  g.rect(ax - 13, ay - 5, 5, 6, WALL.wood[1]); g.rect(ax - 13, ay - 5, 1, 6, WALL.wood[2]); g.rect(ax - 13, ay - 3, 5, 1, RUST[0]); g.rect(ax - 12, ay - 5, 3, 1, season === 3 ? SNOW[1] : WATER[season][1]);
  for (let k = 0; k < 26; k++) { const a = Math.floor(hash2(k + 1, 211) * 9), r = Math.floor(hash2(k + 40, 211) * (4 - Math.abs(a - 4) * 0.8)); g.set(s.x0 - 3 + a, s.foot + 1 - r, COAL[k % 3]); }
  // bar iron against the wall on the other side of the door, more of it the longer the pile
  const n = bars(b), bx = s.dx + s.dw + 3;
  for (let k = 0; k < n * 2; k++) { const y = s.foot + 1 - k, len = 15 - (k & 1) * 2; g.rect(bx + (k & 1), y, len, 1, k % 3 === 2 ? RUST[3] : RUST[k & 1 ? 1 : 2]); g.set(bx + (k & 1) + len, y, RUST[0]); }
  if (n) g.shadeRect(bx + 1, s.foot + 2, 15, 1, 0.7);
  for (let k = windows.length - 1; k >= 0; k--) if (windows[k][0] < s.dx) windows.splice(k, 1);
  windows.push([x0 + 1, s.foot - 6, 8, 3]);
  return { fire: [h + 4, s.foot - 5], anvil: [ax, ay - 8], post: [ax + 9, ay + 1], queue: [] };
}

// ---------------------------------------------------------------- mills
/** Where the axle of the sails is. */
const hub = (b: Building): [number, number] => { const s = shape(b); return b.made === 2 ? [s.mid, s.foot - 41] : [s.mid, s.foot - 35]; };
const waiting = (b: Building): [number, number][] => { const s = shape(b); return Array.from({ length: 6 }, (_, k) => [s.mid + 13 + (k % 3) * 12 - (k > 2 ? 5 : 0), s.foot + 5 + (k > 2 ? 11 : 0)]); };
export const windPlaces = (b: Building): Trade => ({ hub: hub(b), post: [shape(b).mid + 5, shape(b).foot + 3], queue: waiting(b) });

/**
 * A windmill without its sails. Of timber it is a post mill: a boarded house on one great post, turned into the wind by the
 * beam at its tail. Of brick only the cap turns. `to`: how much of it stands, in eighths of the way up.
 */
export function windmill(g: Pix, b: Building, season: number, to = 8) {
  const s = shape(b), m = s.mid, base = s.foot - 2, winter = season === 3, wear = to < 8 ? 0 : wearOf(b), door = b.closed ? BEAM : DOOR[1];
  for (let j = -6; j <= 6; j++) for (let i = -21; i <= 21; i++) if ((i * i) / 441 + (j * j) / 36 < 1) g.set(m + i, base - 1 + j, tone(to < 3 ? DIRT[season] : GRASS[season], 0.75 - (i / 21) * 0.3 - (j / 6) * 0.35 + (speck(m + i, base + j) - 0.5) * 0.3, m + i, base + j)); // the mound it stands on
  const at = (x: number, y: number, k: number) => { if (wear > 1 && patch(x * 9 + b.id * 31, y * 11) < 0.22 + wear * 0.07) g.set(x, y, wear > 2 ? LINE : k === WALL.wood[2] ? WALL.wood[0] : MOSS[x & 1]); else g.set(x, y, k); };
  if (b.made === 2) {
    const tall = Math.round(Math.min(1, to / 6) * 36);
    for (let j = 0; j < tall; j++) { const w = 13 - j * 0.13; for (let i = Math.round(-w); i <= Math.round(w); i++) { const c = WALL.brick, y = base - j, x = m + i; at(x, y, j === tall - 1 && to < 6 ? c[2] : j % 3 === 0 || (x + (Math.floor(j / 3) % 2) * 3) % 6 === 0 ? c[0] : i < -w * 0.35 ? c[2] : i > w * 0.5 ? c[0] : c[1]); } }
    for (const [y, x] of [[12, -7], [24, 5]]) if (tall > y + 5) { g.rect(m + x, base - y - 4, 3, 4, GLASS[1]); g.set(m + x, base - y - 4, GLASS[2]); }
    if (to >= 7) for (let j = 0; j < 12; j++) { const w = 11 * Math.sqrt(1 - (j / 12) ** 2); for (let i = Math.round(-w); i <= Math.round(w); i++) at(m + i, base - 36 - j, winter && j > 5 ? SNOW[i < 0 ? 3 : 2] : j === 0 ? LINE : i < -3 ? WALL.wood[2] : i % 3 === 0 ? WALL.wood[0] : WALL.wood[1]); }
    if (tall > 9) { g.rect(m - 3, base - 9, 6, 1, BEAM); g.rect(m - 3, base - 8, 6, 9, door); g.rect(m - 3, base - 8, 1, 9, DOOR[2]); }
    return;
  }
  if (to < 1) return;
  // the trestle: four raking struts to a crosswise pair of beams, and the post up through them
  const wood = to < 8 ? NEW : WALL.wood;
  for (const f of [-1, 1]) for (let k = 0; k < 12; k++) for (const o of [0, 1]) { g.set(m + f * (13 - k) + o, base - 1 - k, wood[o ? 0 : 2]); if (k < 9) g.set(m + f * (7 - (k >> 1)) + o, base + 2 - k, wood[o ? 0 : 1]); }
  g.rect(m - 15, base - 1, 30, 2, wood[1]); g.rect(m - 15, base, 30, 1, wood[0]);
  const up = Math.min(1, to / 3) * 18;
  g.rect(m - 2, Math.round(base - up), 4, Math.round(up), wood[1]); g.rect(m - 2, Math.round(base - up), 1, Math.round(up), wood[2]); g.rect(m + 1, Math.round(base - up), 1, Math.round(up), wood[0]);
  if (to < 3) return;
  // the buck: framed first, boarded from below, a rounded roof over it
  const x0 = m - 11, x1 = m + 11, floor = base - 13, eave = base - 36, ridge = base - 45;
  const boards = to < 5 ? floor : to < 8 ? floor - Math.round(((to - 4) / 3) * (floor - eave)) : eave;
  g.shadeRect(x0 + 2, floor + 1, 20, 3, 0.7);
  if (to < 8) { for (const x of [x0, m - 4, m + 3, x1 - 2]) { g.rect(x, eave, 1, floor - eave, NEW[2]); g.rect(x + 1, eave, 1, floor - eave, NEW[0]); } for (const y of [floor - 1, floor - 12, eave]) { g.rect(x0, y, 22, 1, NEW[2]); g.rect(x0, y + 1, 22, 1, NEW[0]); } }
  for (let y = floor; y > boards; y--) for (let x = x0; x < x1; x++) at(x, y, (x - x0) % 4 === 3 ? WALL.wood[0] : (x - x0) % 4 === 0 || x < x0 + 4 ? WALL.wood[2] : WALL.wood[1]);
  for (let y = eave; y >= ridge; y--) { const t = (eave - y) / 9, w = Math.round(13 * Math.sqrt(1 - (t * 0.93) ** 2)); if (to >= 7) for (let i = -w; i < w; i++) at(m + i, y, i === -w || i === w - 1 || y === ridge ? LINE : winter && t > 0.35 ? SNOW[i < 2 ? 3 : 2] : (y + (i >> 2)) % 3 === 0 ? WALL.wood[0] : i < -2 ? NEW[0] : WALL.wood[1]); else if (to > 4) for (const i of [-w, w - 1]) g.set(m + i, y, NEW[1]); }
  if (to < 7) return;
  g.rect(x1 - 7, floor - 8, 5, 8, door); g.rect(x1 - 7, floor - 8, 1, 8, DOOR[2]); g.rect(x0 + 3, floor - 14, 3, 3, GLASS[1]); g.set(x0 + 3, floor - 14, GLASS[2]);
  // steps up to the door, and the tail beam they turn it by
  for (let k = 0; k < 13; k++) { g.set(x1 - 4 + k, floor + 1 + k, wood[0]); g.set(x1 - 1 + k, floor - 1 + k, wood[2]); if (k % 2 === 0) g.rect(x1 - 4 + k, floor + k, 4, 1, NEW[1]); }
  g.rect(m - 2, base - 36, 4, 3, RUST[0]);
}

const turned = new Map<string, HTMLCanvasElement>();
/** Four sails, `k` of 12 steps in a quarter turn. With cloth spread on them they are at work; bare lattice is a mill at rest. */
export function sails(k: number, cloth: boolean): HTMLCanvasElement {
  const key = `s${k}${cloth ? 'c' : ''}`;
  let cv = turned.get(key);
  if (cv) return cv;
  const g = new Pix(55, 55, 27, 27), a = -((k / 12) * Math.PI) / 2 + 0.3; // they turn against the clock, as English ones did
  for (let y = -27; y <= 27; y++) for (let x = -27; x <= 27; x++) for (let q = 0; q < 4; q++) {
    const c = Math.cos(a + (q * Math.PI) / 2), s = Math.sin(a + (q * Math.PI) / 2), u = x * c + y * s, v = -x * s + y * c;
    if (u < -0.6 || u > 26) continue;
    if (Math.abs(v) < 0.75) g.set(x, y, u > 7 ? WALL.wood[0] : BEAM);
    else if (u > 7 && v > 0 && v < 6.6) { if (cloth) g.set(x, y, v > 5.7 || u > 25 ? WALL.wood[1] : Math.floor(u) % 6 === 0 ? SACKS[1] : v < 2 ? SACKS[2] : ink('#f3ead2')); else if (Math.floor(u) % 4 === 0 || v > 5.6) g.set(x, y, WALL.wood[1]); }
  }
  g.rect(-2, -2, 4, 4, RUST[0]); g.set(-1, -1, RUST[2]);
  turned.set(key, (cv = g.canvas()));
  return cv;
}
/** An undershot wheel seen from its side, `k` of 6 steps from one paddle to the next; wet below, where the stream drives it. */
export function wheel(k: number, frozen: boolean): HTMLCanvasElement {
  const key = `w${k}${frozen ? 'i' : ''}`;
  let cv = turned.get(key);
  if (cv) return cv;
  const g = new Pix(31, 31, 15, 15), step = (Math.PI * 2) / 10, a = (k / 6) * step;
  for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) {
    const r = Math.hypot(x, y), t = ((Math.atan2(y, x) - a) % step + step * 2) % step, off = Math.min(t, step - t) * r;
    if (r > 14.6) continue;
    const wet = y > 7, c = r > 10.6 && r < 12.6 ? WALL.wood[wet ? 0 : x < 0 ? 2 : 1] : r > 9.5 && off < 1 ? (wet ? WALL.wood[0] : NEW[1]) : r < 10.7 && off < 0.75 ? WALL.wood[wet ? 0 : 1] : r < 2.4 ? RUST[0] : 0;
    if (c) g.set(x, y, frozen && y < 0 && r > 11.6 ? SNOW[3] : c);
  }
  turned.set(key, (cv = g.canvas()));
  return cv;
}

/** On which side of a water mill its wheel hangs, and how many tiles of channel bring the water to it: along the row of its front, with nothing built in the way. Failing that the side the river is on, and no channel. */
export function race(b: Building, is: (x: number, y: number) => 'wet' | 'built' | ''): [-1 | 0 | 1, number] {
  let side: -1 | 0 | 1 = 0;
  for (let d = 0, shut = [false, false]; d < 9; d++) for (const f of [-1, 1] as const) {
    const x = f < 0 ? b.x - 1 - d : b.x + b.w + d, k = f < 0 ? 0 : 1, here = is(x, b.y + b.h - 1);
    if (here === 'wet' && !shut[k]) return [f, d];
    if (here === 'built') shut[k] = true;
    if (!side) for (let y = b.y; y <= b.y + b.h; y++) if (is(x, y) === 'wet') side = f;
  }
  return [side, 0];
}
const wheelAt = (b: Building, f: number): [number, number] => { const s = shape(b); return [f < 0 ? s.x0 - 5 : s.x1 + 4, s.foot - 13]; };
/** The channel, between banks of stone. It goes under a road: `over` says where one crosses it. */
export function leat(g: Pix, b: Building, season: number, f: -1 | 0 | 1, far: number, over: (x: number) => boolean = () => false) {
  const s = shape(b), side = f || -1, [hx] = wheelAt(b, side), W = WATER[season];
  const from = side < 0 ? s.X - 4 - far * S : s.x1, to = side < 0 ? s.x0 - 1 : s.X + s.W + 4 + far * S;
  for (let x = from; x <= to; x++) if (!over(x)) for (let j = 0; j < 10; j++) {
    const y = s.foot - 7 + j, deep = Math.abs(x - hx) < 14 ? 0.15 : 0;
    g.set(x, y, j === 0 ? WALL.stone[0] : j === 9 ? WALL.stone[(x >> 2) & 1 ? 1 : 2] : season === 3 && speck(x, y) < 0.5 ? SNOW[1] : tone(W, 0.3 - deep + (j / 8) * 0.4 + (speck(x, y) > 0.9 ? 0.3 : 0), x, y));
  }
}
/** The wheel's place against the end wall on the river's side, standing in the channel. */
export function wheelPit(g: Pix, b: Building, season: number, f: -1 | 0 | 1, far: number, windows: [number, number, number, number][]): Trade {
  const s = shape(b), side = f || -1, [hx, hy] = wheelAt(b, side);
  leat(g, b, season, f, far);
  g.rect(Math.min(hx, side < 0 ? s.x0 : s.x1 - 1), hy - 1, 7, 3, WALL.wood[0]); // the axle, through the wall
  for (let k = windows.length - 1; k >= 0; k--) if (Math.abs(windows[k][0] + 2 - hx) < 15) windows.splice(k, 1);
  return { hub: [hx, hy], post: [s.mid + 4 * -side, s.foot + 3], queue: Array.from({ length: 5 }, (_, k) => [s.mid - side * (8 + (k % 3) * 11), s.foot + 5 + (k > 2 ? 10 : 0)]) };
}

// ---------------------------------------------------------------- a windmill that is not whole
/** Going up, eight pictures: the mound, the trestle, the post, the frame of the buck, boarded from below, its roof. */
export function raising(g: Pix, b: Building, season: number): Spot[] {
  const s = shape(b), k = stepOf(b), x = s.X + s.W - 15, y = s.foot + 10;
  windmill(g, b, season, k);
  if (k > 2 && k < 8) for (const a of [s.mid - 17, s.mid + 16]) { g.rect(a, s.foot - 40, 1, 42, WALL.wood[2]); g.rect(a - 2, s.foot - 21, 5, 1, NEW[1]); g.rect(a - 2, s.foot - 33, 5, 1, NEW[1]); }
  g.shadeRect(x + 1, y - 1, 15, 3, 0.72);
  for (let r = 0; r < 4 - (k >> 1); r++) { g.rect(x + r, y - r * 3 - 2, 15 - r * 2, 3, NEW[1]); g.rect(x + r, y - r * 3 - 2, 15 - r * 2, 1, NEW[2]); g.rect(x + r, y - r * 3, 15 - r * 2, 1, NEW[0]); }
  return spots(b, k > 2);
}
const spots = (b: Building, high: boolean): Spot[] => { const s = shape(b); return [
  { x: s.mid - 8, y: s.foot + 2, dir: 1, job: high ? 'nail' : 'dig' }, { x: s.mid + 12, y: s.foot + 3, dir: 2, job: 'hew' },
  { x: s.X + s.W - 18, y: s.foot + 10, dir: 2, job: 'haul', to: [s.mid - 14, s.foot + 6], load: 'plank' }, { x: s.mid + 2, y: s.foot + 4, dir: 1, job: 'nail' },
  { x: s.X + 3, y: s.foot + 6, dir: 3, job: 'saw', many: true }, { x: s.mid - 2, y: s.foot + 9, dir: 1, job: 'lift', many: true }]; };
/** Being mended: a ladder up to the buck, and new boards beside it. */
export function patching(g: Pix, b: Building): Spot[] {
  const s = shape(b);
  for (let k = 0; k < 34; k++) { const x = s.mid - 19 + (k >> 2), y = s.foot + 3 - k; g.set(x, y, WALL.wood[2]); g.set(x + 4, y, WALL.wood[0]); if (k % 3 === 1) g.rect(x + 1, y, 3, 1, NEW[1]); }
  for (let r = 0; r < 3; r++) { g.rect(s.X + s.W - 14 + r, s.foot + 9 - r * 2, 13 - r * 2, 2, NEW[1]); g.rect(s.X + s.W - 14 + r, s.foot + 9 - r * 2, 13 - r * 2, 1, NEW[2]); }
  return spots(b, true).slice(0, 4);
}
/** Blown down or rotted through: the trestle and a stump of the post, the sails in the grass. */
export function wreck(g: Pix, b: Building, season: number, day: number) {
  const s = shape(b), m = s.mid, base = s.foot - 2, t = ruinAge(b, day), c = b.made === 2 ? WALL.brick : WALL.wood;
  for (let j = -6; j <= 6; j++) for (let i = -21; i <= 21; i++) if ((i * i) / 441 + (j * j) / 36 < 1 && speck(m + i, base + j) > 0.1 + t * 0.2) g.set(m + i, base - 1 + j, patch((m + i) * 5, (base + j) * 7) > 0.55 - t * 0.12 ? tone(season === 3 ? SNOW : GRASS[season], 0.5, m + i, base + j) : EARTH[1]);
  if (b.made === 2) for (let i = -13; i <= 13; i++) { const h = Math.round([24, 13, 5][t] * (0.6 + patch(i * 11 + b.id * 17, 5) * 0.8) - Math.abs(i) * 0.3); for (let j = 0; j < h; j++) g.set(m + i, base - j, j === h - 1 ? (season === 3 ? SNOW[3] : MOSS[1]) : j % 3 === 0 || (i + 60 + (Math.floor(j / 3) % 2) * 3) % 6 === 0 ? c[0] : i < -4 ? c[2] : c[1]); }
  else {
    if (t < 2) for (const f of [-1, 1]) for (let k = 0; k < 11 - t * 5; k++) { g.set(m + f * (13 - k), base - 1 - k, c[2]); g.set(m + f * (13 - k) + 1, base - 1 - k, c[0]); }
    g.rect(m - 15, base - 1, 30 - t * 9, 2, c[1]); g.rect(m - 2, base - [17, 11, 4][t], 4, [17, 11, 4][t], c[1]); g.rect(m - 2, base - [17, 11, 4][t], 1, [17, 11, 4][t], c[2]);
    if (t === 0) for (let k = 0; k < 9; k++) { const a = m - 18 + Math.floor(hash2(k + b.id, 215) * 30), y = base + 3 - Math.floor(hash2(k + 9, 215) * 7); g.rect(a, y, 9, 1, c[2]); g.rect(a, y + 1, 9, 1, c[0]); }
  }
  if (t < 2) for (let u = 0; u < 21; u++) { g.set(m + 6 + u, base + 7 - (u >> 2), c[0]); if (u % 4 === 0) for (let v = 1; v < 6; v++) g.set(m + 6 + u, base + 7 - (u >> 2) - v, c[1]); } // a sail
}

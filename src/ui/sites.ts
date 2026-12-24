// A building while it is not whole: going up, being mended, worn, fallen in. The finished building is painted once by
// paint.ts; here parts of it are left out, and what a carpenter or a mason would have there instead is drawn: posts,
// braces, wattle, rafters, courses of stone, a scaffold. How far it has got is b.work, nothing else.
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, crown, ink, inks, patch, speck, tone, wobbleX } from './pix.ts';
import { BEAM, DIRT, EARTH, GRASS, LEAVES, LINE, MOSS, NEW, RIM, ROOF, SNOW, WALL, fabric, heaps, look, ruinAge, shape, stepOf, wallAt, type Look, type Shape } from './looks.ts';

export type Job = 'dig' | 'hew' | 'saw' | 'nail' | 'lay' | 'haul' | 'lift';
/** A place to stand and something to do there, in art pixels. Hauling goes to and fro between two places. */
export interface Spot { x: number; y: number; dir: 0 | 1 | 2 | 3; job: Job; to?: [number, number]; load?: 'plank' | 'bucket' | 'hod'; many?: boolean } // many: only when a crowd has come to help
/** The openings of a finished building, where a hole stays until the window is put in. */
type Hole = [number, number, number, number];

const POLE = inks(['#4d3823', '#80603a', '#a68353']);
const WATTLE = inks(['#5d4125', '#9c7743', '#c39c60']);
const CLAY = inks(['#6d4a2c', '#8c633b']);
export const LIME = inks(['#b9b1a0', '#dcd6c6', '#f4f0e4']);
const DARK = ink('#1d1517');

const post = (g: Pix, x: number, base: number, tall: number, c = NEW) => {
  if (tall < 1) return;
  g.rect(x, base - tall + 1, 1, tall, c[2]);
  g.rect(x + 1, base - tall + 1, 1, tall, c[0]);
  g.set(x + 1, base - tall + 1, c[1]);
};
const beam = (g: Pix, x: number, y: number, len: number, c = NEW) => {
  g.rect(x, y, len, 1, c[2]);
  g.rect(x, y + 1, len, 1, c[0]);
};
const line = (g: Pix, x0: number, y0: number, x1: number, y1: number, c: number) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let k = 0; k <= n; k++) g.set(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), c);
};

/** Darker, without the blue that shadows out of doors have. */
const dim = (c: number, f: number) => (0xff000000 | (((c >> 16) & 255) * f << 16) | (((c >> 8) & 255) * f << 8) | ((c & 255) * f)) >>> 0;

/** Is this pixel on the roof, and how far up it, from 0 at the eaves to 1 at the ridge? -1 when it is not. */
function onRoof(L: Look, s: Shape, x: number, y: number): number {
  if (L.front) {
    const d = Math.abs(x + 0.5 - (s.x0 + s.x1) / 2);
    if (x < s.x0 - 2 || x >= s.x1 + 2) return -1;
    const drop = Math.round((d / s.half) * s.rise);
    return y >= s.top + drop && y <= s.eave - s.rise + drop + 2 ? 1 - d / s.half : -1;
  }
  const inset = y < s.ridge ? Math.round((s.ridge - y) * 0.7) : 0;
  return y >= s.top && y <= s.eave + 1 && x >= s.x0 - 2 + inset && x < s.x1 + 2 - inset ? (s.eave + 1 - y) / (s.eave + 1 - s.top) : -1;
}

/** Trodden earth where the building will stand, or stood. */
function ground(g: Pix, s: Shape, season: number, dark: number) {
  for (let y = s.back - 3; y <= s.foot; y++) for (let x = s.x0 - 2; x < s.x1 + 2; x++) {
    const rim = Math.min(x - s.x0 + 2, s.x1 + 1 - x, y - s.back + 3, s.foot - y);
    if (rim < 3 && speck(x, y) > 0.35 + rim * 0.22) continue;
    g.set(x, y, tone(DIRT[season], dark + patch(x * 3, y * 3) * 0.35 + (speck(x, y) > 0.9 ? 0.25 : 0), x, y));
  }
}

/** Where the posts of one wall stand, leaving the doorway clear when it is the front one. */
function bays(s: Shape, front: boolean): number[] {
  const n = Math.max(3, Math.round((s.x1 - s.x0 - 2) / 8));
  const out: number[] = [];
  for (let i = 0; i <= n; i++) out.push(Math.round(s.x0 + (i * (s.x1 - s.x0 - 2)) / n));
  return front ? [...out.filter((x) => x + 2 < s.dx - 1 || x > s.dx + s.dw), s.dx - 2, s.dx + s.dw].sort((a, b) => a - b) : out;
}

/** The skeleton: two rows of posts with a plate along the top of each, tied together across the house. `to`: how far along it stands already. */
function frame(g: Pix, s: Shape, to: number, round: boolean) {
  const c = round ? POLE : NEW;
  const end = s.x0 + (s.x1 - s.x0) * to;
  const back = bays(s, false).filter((x) => x <= end), front = bays(s, true).filter((x) => x <= end);
  const far = [c[0], c[1], c[1]]; // the far side lies in shade
  for (const x of back) post(g, x, s.back, s.wallH, far);
  if (back.length > 1) beam(g, s.x0, s.top, back[back.length - 1] - s.x0 + 2, far);
  // sills on the ground and plates overhead, running away from us at either end
  for (const x of [s.x0, s.x1 - 2]) if (x <= end) for (let y = s.back; y < s.foot; y++) { g.set(x, y, c[0]); }
  back.forEach((x, i) => { if (i % 2 === 0 || i === back.length - 1) for (let y = s.top + 2; y <= s.eave; y++) { g.set(x, y, c[1]); g.set(x + 1, y, c[0]); } });
  if (!round) for (let x = s.x0; x < Math.min(end, s.x1); x++) if (x < s.dx - 1 || x > s.dx + s.dw) { g.set(x, s.foot - 1, c[1]); g.set(x, s.foot, c[0]); }
  for (const x of front) post(g, x, s.foot, s.wallH + 1, c);
  if (front.length > 1) beam(g, s.x0, s.eave, front[front.length - 1] - s.x0 + 2, c);
  if (round || front.length < 3) return;
  // braces from post to plate: what keeps a frame from racking
  for (const [x, d] of to >= 1 ? [[s.x0 + 2, 1], [s.x1 - 3, -1]] : [[s.x0 + 2, 1]]) for (let k = 0; k < 6; k++) { g.set(x + k * d, s.eave + 7 - k, c[2]); g.set(x + k * d, s.eave + 8 - k, c[0]); }
}

/** Walls laid course by course, seen from in front and a little above: the inside of the far one, the tops of the sides, the face of the near one. */
function masonry(g: Pix, s: Shape, kind: string, tall: (x: number, y: number) => number, holes: Hole[], top: number[]) {
  const c = WALL[kind];
  for (let x = s.x0; x < s.x1; x++) {
    const h = tall(x, s.back);
    for (let r = 0; r < h; r++) g.set(x, s.back - r, r >= h - 2 ? top[r === h - 1 ? 1 : 0] : dim(r % 3 === 2 || (x + r) % 5 === 0 ? c[0] : c[1], 0.8));
  }
  for (let y = s.back + 1; y < s.foot; y++) for (const [x, d] of [[s.x0, 1], [s.x1 - 1, -1]]) {
    const h = tall(x, y);
    if (h < 1) continue;
    g.set(x, y - h + 1, top[1]);
    g.set(x + d, y - h + 1, top[1]);
    g.set(x + d * 2, y - h + 1, top[0]);
  }
  for (let x = s.x0; x < s.x1; x++) {
    const door = x >= s.dx && x < s.dx + s.dw;
    const h = tall(x, s.foot);
    for (let r = 1; r < h; r++) {
      const y = s.foot - r;
      if (door && r <= 8) { if (h > s.wallH) g.set(x, y, DARK); continue; }
      const hole = holes.find(([a, b, w, k]) => x >= a && x < a + w && y >= b && y < b + k);
      g.set(x, y, hole ? DARK : door && r <= 10 && h > s.wallH ? NEW[r === 10 ? 2 : 0] : r >= h - 2 ? top[r === h - 1 ? 1 : 0] : wallAt(kind, x, y, s));
    }
  }
}

/** Ridge and rafters, and the laths the covering hangs on. Only where nothing covers them yet. */
function rafters(g: Pix, L: Look, s: Shape, laths: boolean, c: number[]) {
  for (let y = s.top; y <= s.eave + 1; y++) for (let x = s.x0 - 2; x < s.x1 + 2; x++) {
    const u = onRoof(L, s, x, y);
    if (u < 0) continue;
    g.shade(x, y, 0.8);
    if (L.front) {
      const d = Math.abs(x + 0.5 - (s.x0 + s.x1) / 2);
      const along = y - s.top - Math.round((d / s.half) * s.rise), left = x < (s.x0 + s.x1) / 2;
      if (along % 5 === 0) g.set(x, y, c[left ? 2 : 1]);
      else if (along % 5 === 1) g.set(x, y, c[0]);
      else if (laths && Math.floor(d) % 4 === 1) g.set(x, y, c[1]);
      if (d < 1) g.set(x, y, c[left ? 2 : 0]);
    } else {
      const lit = y > s.ridge;
      const k = (x - s.x0 + 2) % 5;
      if (k === 0) g.set(x, y, c[lit ? 2 : 1]);
      else if (k === 1) g.set(x, y, c[0]);
      else if (laths && (s.eave + 1 - y) % 4 === 1) g.set(x, y, c[lit ? 1 : 0]);
    }
  }
  if (!L.front) beam(g, s.x0 - 1, s.ridge, s.x1 - s.x0 + 2, c);
  else for (let k = 0; k < s.rise; k += 1) { // the gable end: a king post and a collar
    g.set(s.mid, s.eave - k, c[2]);
    g.set(s.mid + 1, s.eave - k, c[0]);
  }
}

/** Is this bit of roof covered yet? Thatch and tiles go on from the eaves up, one course after another from the left. */
function covered(L: Look, s: Shape, x: number, y: number, u: number, share: number): boolean {
  if (share >= 1) return true;
  if (share <= 0) return false;
  if (L.front) return u + (((y >> 1) * 5) % 3) * 0.02 < share;
  const rows = Math.ceil((s.eave + 2 - s.top) / 4), at = share * rows, row = (s.eave + 1 - y) >> 2;
  return row < Math.floor(at) || (row === Math.floor(at) && x + ((y & 3) >> 1) * 2 < s.x0 + (at % 1) * (s.x1 - s.x0));
}

function ladder(g: Pix, x: number, base: number, to: number) {
  for (let y = base; y >= to; y--) {
    const a = x + ((base - y) >> 3);
    g.set(a, y, POLE[2]);
    g.set(a + 4, y, POLE[0]);
    if ((base - y) % 3 === 1) g.rect(a + 1, y, 3, 1, POLE[1]);
  }
}

/** Poles lashed together with a run of boards to stand on, along the front. */
function scaffold(g: Pix, s: Shape, up: number) {
  const n = Math.max(2, Math.round((s.x1 - s.x0) / 15));
  const deck = s.eave + 3;
  for (let i = 0; i <= n; i++) {
    const x = Math.round(s.x0 - 2 + (i * (s.x1 - s.x0 + 2)) / n);
    g.rect(x, s.eave - up, 1, s.foot - s.eave + up + 3, POLE[2]);
    g.rect(x + 1, s.eave - up, 1, s.foot - s.eave + up + 3, POLE[0]);
    g.rect(x - 1, deck - 1, 4, 1, LINE); // the lashing
  }
  g.rect(s.x0 - 3, s.eave - up + 2, s.x1 - s.x0 + 6, 1, POLE[1]);
  g.rect(s.x0 - 3, deck, s.x1 - s.x0 + 6, 1, NEW[2]);
  g.rect(s.x0 - 3, deck + 1, s.x1 - s.x0 + 6, 1, NEW[0]);
  g.shadeRect(s.x0, deck + 2, s.x1 - s.x0, 1, 0.75);
}

type Heap = 'logs' | 'planks' | 'bricks' | 'stones' | 'straw' | 'tiles' | 'clay';
/** Stuff that has come and waits to be used. x, y: its lower left corner. */
function heap(g: Pix, x: number, y: number, kind: Heap, n: number, L: Look, season: number) {
  if (n < 1) return;
  const wide = 15;
  g.shadeRect(x + 1, y - 1, wide, 3, 0.72);
  if (kind === 'logs' || kind === 'planks') {
    const t = kind === 'logs' ? 3 : 2;
    for (let r = 0; r < n + 1; r++) {
      const a = x + r, w = wide - r * 2, b = y - r * t;
      const c = kind === 'logs' ? [WALL.wood[0], WALL.wood[1], WALL.wood[2]] : [NEW[0], NEW[1], NEW[2]];
      g.rect(a, b - t + 1, w, t, c[1]);
      g.rect(a, b - t + 1, w, 1, c[2]);
      if (t > 2) g.rect(a, b, w, 1, c[0]);
      g.rect(a + w - 2, b - t + 1, 2, t, NEW[2]); // the sawn end
      g.set(a + w - 1, b - t + 2, NEW[0]);
      if (kind === 'planks' && r % 2) g.rect(a + 3, b, w - 7, 1, c[0]);
    }
  } else if (kind === 'bricks' || kind === 'tiles') {
    const c = kind === 'bricks' ? WALL.brick : ROOF[L.roof];
    for (let k = 0; k < n; k++) {
      const a = x + k * 5, h = 7 - (k % 2) * 2;
      for (let j = 0; j < h; j++) for (let i = 0; i < 5; i++) g.set(a + i, y - j, j === h - 1 ? c[2] : kind === 'tiles' ? (i % 2 ? c[1] : c[0]) : j % 2 === 0 ? c[0] : (i + (j >> 1) * 2) % 4 === 0 ? c[0] : c[1]);
    }
  } else if (kind === 'straw') for (let k = 0; k < n + 1; k++) {
    const a = x + (k % 3) * 5 + (k > 2 ? 2 : 0), b = y - (k > 2 ? 5 : 0);
    g.rect(a, b - 5, 5, 6, ROOF.thatch[2]);
    g.rect(a, b - 5, 5, 1, ROOF.thatch[3]);
    g.rect(a + 4, b - 4, 1, 5, ROOF.thatch[1]);
    g.rect(a, b - 2, 5, 1, ROOF.thatch[0]);
  } else for (let k = 0; k < 4 + n * 3; k++) { // stones, or clay dug for the walls
    const a = x + 1 + ((k * 7) % 12), b = y - Math.floor((k / (4 + n * 3)) * (2 + n * 1.6));
    const c = kind === 'clay' ? [CLAY[0], CLAY[1], CLAY[1]] : [WALL.stone[0], WALL.stone[1], WALL.stone[2]];
    g.rect(a, b - 2, 3, 3, c[1]);
    g.rect(a, b - 2, 2, 1, c[2]);
    g.set(a + 2, b, c[0]);
  }
  if (season === 3) for (let i = 1; i < wide - 2; i++) if (speck(x + i, y) < 0.7) for (let j = 0; j < 12; j++) {
    const q = (y - 11 + j + g.oy) * g.w + x + i + g.ox;
    if (g.buf[q] && y - 11 + j < y - 1) { g.set(x + i, y - 11 + j, SNOW[3]); break; }
  }
}

/** A log up on two trestles, to be hewn or sawn. */
function trestle(g: Pix, x: number, y: number) {
  g.shadeRect(x, y - 1, 14, 2, 0.75);
  for (const a of [x + 2, x + 10]) { line(g, a, y, a + 1, y - 5, POLE[0]); line(g, a + 3, y, a + 1, y - 5, POLE[1]); }
  g.rect(x, y - 7, 14, 3, WALL.wood[1]);
  g.rect(x, y - 7, 14, 1, NEW[2]);
  g.rect(x, y - 5, 14, 1, WALL.wood[0]);
  g.rect(x + 12, y - 7, 2, 3, NEW[1]);
  for (let k = 0; k < 6; k++) g.set(x + 1 + ((k * 5) % 13), y + 1 - (k & 1), NEW[2]); // chips
}

/** Room for the trestle to the left and for the heaps to the right: false where there is water, or a tree. */
export interface Room { left: boolean; right: boolean; front?: boolean; end?: -1 | 0 | 1; river?: readonly [-1 | 0 | 1, number] } // river: on which side a mill's wheel hangs, and how far the water is. front: no other house right before it. end: on which side of it firewood can be stacked

/**
 * A building going up. Eight pictures: the plot pegged out, the footings, half a frame, the frame, the rafters,
 * the walls filled in, the roof half on, the last of it. Stone goes the same way with walls that rise in courses.
 */
export function rising(g: Pix, whole: Pix, holes: Hole[], flue: [number, number] | null, b: Building, season: number, room: Room): Spot[] {
  const s = shape(b), L = look(b), F = fabric(b), k = stepOf(b), n = heaps(b);
  const h = (i: number) => hash2(b.id * 7 + i, 93);
  const spots: Spot[] = [];
  const right = s.X + s.W - 15;
  ground(g, s, season, k < 2 ? 0.3 : 0.18);
  if (b.work!.wait > 8) for (let i = 0; i < s.W; i++) { // nobody has been here for a while
    const x = s.x0 + Math.floor(h(i) * (s.x1 - s.x0)), y = s.back + Math.floor(h(i + 99) * (s.foot - s.back));
    g.rect(x, y - 2, 1, 3, season === 3 ? SNOW[1] : MOSS[i % 3]);
  }
  if (k === 0) {
    // pegs and string, and a heap of earth from the first trench
    for (const [x, y] of [[s.x0, s.back], [s.x1 - 2, s.back], [s.x0, s.foot], [s.x1 - 2, s.foot]]) post(g, x, y, 6, NEW);
    for (const y of [s.back - 4, s.foot - 4]) for (let x = s.x0 + 2; x < s.x1 - 2; x++) g.set(x, y + (Math.abs(x - s.mid) < (s.x1 - s.x0) / 5 ? 1 : 0), LIME[2]);
    for (const x of [s.x0, s.x1 - 2]) for (let y = s.back - 3; y < s.foot - 4; y++) g.set(x, y, LIME[1]);
    for (let x = s.x0 + 2; x < s.x1 - 2; x++) for (let j = 0; j < 3; j++) g.set(x, s.back + 1 + j, x < s.x0 + (s.x1 - s.x0) * 0.6 ? EARTH[j === 0 ? 0 : 1] : DIRT[season][1]);
    g.shadeRect(s.x0 + 2, s.back + 1, Math.floor((s.x1 - s.x0) * 0.6), 2, 0.7);
    for (let j = 0; j < 5; j++) g.rect(s.x0 + 6 + j, s.back + 9 - j, 11 - j * 2, 1, EARTH[j === 0 ? 0 : j > 2 ? 2 : 1]);
  } else if (F === 'stone') {
    // corners first, then the stretch between them, as masons do
    const lead = (x: number) => Math.max(0, 5 - (Math.min(x - s.x0, s.x1 - 1 - x) >> 2));
    const tall = (x: number, y: number) => Math.min(s.wallH + 1, k === 1 ? 3 : k === 2 ? 4 + (y > s.back && y < s.foot ? 2 : lead(x)) : s.wallH + 1);
    masonry(g, s, L.wall === 'white' || L.wall === 'plaster' ? 'stone' : L.wall, tall, k > 2 ? holes : [], LIME.map((c, i) => (i ? c : WALL[L.wall === 'white' ? 'stone' : L.wall][2])));
  } else {
    if (F === 'frame') masonry(g, s, 'stone', () => 3, [], WALL.stone.slice(1));
    if (k === 1) {
      // the first posts, and the rest lying ready
      for (const x of [s.x0, s.x1 - 2]) { post(g, x, s.back, F === 'posts' ? s.wallH : 4, F === 'posts' ? POLE : NEW); post(g, x, s.foot, F === 'posts' ? s.wallH : 4, F === 'posts' ? POLE : NEW); }
      if (F === 'posts') for (const x of bays(s, true)) g.rect(x, s.foot - 1, 2, 2, DARK);
      for (let i = 0; i < 4; i++) { const y = s.back + 4 + i * 3; beam(g, s.x0 + 5 + (i % 2) * 3, y, Math.min(20, s.x1 - s.x0 - 13), F === 'posts' ? POLE : NEW); }
    } else frame(g, s, k === 2 ? 0.58 : 1, F === 'posts');
    if (k === 2) for (let i = 0; i < 3; i++) beam(g, s.mid + 4 + i, s.back + 5 + i * 4, Math.floor((s.x1 - s.x0) * 0.3), F === 'posts' ? POLE : NEW);
  }
  // walls filled in from the left: wattle first, then daub over it, or boards
  const fill = F === 'stone' ? (k >= 5 ? 1 : 0) : k >= 6 ? 1 : k === 5 ? 0.55 : 0;
  if (fill > 0) {
    const to = s.x0 + (s.x1 - s.x0) * fill;
    for (let y = s.eave - s.rise; y <= s.foot; y++) for (let x = s.x0; x < s.x1; x++) {
      if (onRoof(L, s, x, y) >= 0 || (!L.front && y < s.eave)) continue;
      const c = whole.buf[(y + g.oy) * g.w + x + g.ox];
      if (!c) continue;
      const open = holes.some(([a, q, w, t]) => x >= a && x < a + w && y >= q && y < q + t) || (x >= s.dx && x < s.dx + s.dw && y >= s.foot - 8 && y < s.foot);
      if (x < to) g.set(x, y, open && k < 7 ? DARK : c);
      else if (x < to + 9 && y > s.eave + 1 && !open) g.set(x, y, WATTLE[(x + (y >> 1) * 2) % 4 === 0 ? 0 : y % 2 ? 1 : 2]);
    }
  }
  const cover = [0, 0, 0, 0, 0, 0.12, 0.5, 0.86][k];
  if (k >= 4) {
    rafters(g, L, s, k >= 5, F === 'posts' ? POLE : NEW);
    for (let y = s.top; y <= s.eave + 2; y++) for (let x = s.x0 - 2; x < s.x1 + 2; x++) {
      const u = onRoof(L, s, x, y);
      const c = whole.buf[(y + g.oy) * g.w + x + g.ox];
      if (u >= 0 && c && covered(L, s, x, y, u, cover)) g.set(x, y, c);
    }
    if (flue && k >= 5) for (let y = flue[1] + (7 - k) * 2; y < flue[1] + 18; y++) for (let x = flue[0] - 4; x < flue[0] + 5; x++) { // the flue goes up through the rafters
      const c = whole.buf[(y + g.oy) * g.w + x + g.ox];
      if (c && (WALL.brick.includes(c) || (k === 7 && y < flue[1] + 3))) g.set(x, y, c);
    }
    // towers and signs come last, from the bottom up
    if (k >= 6) for (let y = s.Y - 34; y <= s.eave + 1; y++) for (let x = s.X - 4; x < s.X + s.W + 8; x++) {
      const c = whole.buf[(y + g.oy) * g.w + x + g.ox];
      if (c && onRoof(L, s, x, y) < 0 && (y < s.top || x >= s.x1) && y > s.top - (k === 7 ? 40 : 5) && !(flue && k < 7)) g.set(x, y, c);
    }
  }
  if (k >= 4 || (F === 'stone' && k >= 3)) {
    scaffold(g, s, 7);
    ladder(g, s.x0 + 3, s.foot + 4, s.eave - 2);
    spots.push({ x: s.x0 + 14, y: s.eave + 3, dir: 1, job: F === 'stone' && k < 5 ? 'lay' : 'nail' });
  } else if (k >= 2) {
    ladder(g, s.x0 + 5, s.foot + 1, s.eave - 1);
    spots.push({ x: s.mid - 6, y: s.foot + 3, dir: 1, job: F === 'stone' ? 'lay' : 'nail' });
  } else spots.push({ x: s.x0 + 12, y: s.back + 7, dir: 2, job: k ? (F === 'stone' ? 'lay' : 'dig') : 'dig' });
  // heaps in front, on the right; a trestle beside the plot, on the left
  const pile: Heap = F === 'stone' ? (k < 4 ? (L.wall === 'brick' ? 'bricks' : 'stones') : k === 4 ? 'planks' : 'tiles') : F === 'posts' ? (k < 4 ? 'logs' : 'straw') : k === 0 ? 'stones' : k < 3 ? 'logs' : k < 5 ? 'planks' : L.tex === 'straw' ? 'straw' : 'tiles';
  if (room.right) heap(g, right, s.foot + 10, pile, n, L, season);
  if (room.left && k > 0 && (F !== 'stone' || k > 2)) {
    trestle(g, s.X - 14, s.foot + 1);
    if (F === 'posts' || k < 3) spots.push({ x: s.X - 12, y: s.foot - 3, dir: 3, job: 'hew' });
    else spots.push({ x: s.X - 8, y: s.foot - 5, dir: 0, job: 'saw' });
  } else spots.push({ x: s.x1 - 10, y: s.foot - 5, dir: 3, job: k < 2 ? 'dig' : 'hew' });
  const load = F === 'stone' && k < 5 ? 'hod' : k === 5 && F !== 'stone' ? 'bucket' : 'plank';
  spots.push({ x: right - 3, y: s.foot + 10, dir: 2, job: 'haul', to: [s.x0 + 8, s.foot + 6], load });
  spots.push({ x: s.x1 - 9, y: k >= 4 ? s.eave + 3 : s.foot + 3, dir: 1, job: F === 'stone' && k < 5 ? 'lay' : 'nail' });
  crowd(spots, s, room, k >= 5 ? null : k === 0 ? 'dig' : F === 'stone' ? 'lay' : 'lift', load);
  return spots;
}

/**
 * More to do for when more hands come than a crew has. `within`: what they do inside the open frame, or null where a wall is up already and
 * they stand before it. The others fetch and hew. Where the next house stands right in front they keep to the plot itself.
 */
function crowd(spots: Spot[], s: Shape, room: Room, within: Job | null, load: Spot['load']) {
  const right = s.X + s.W - 15, far = room.front === false ? 0 : 1;
  const more: Spot[] = [
    within ? { x: s.x0 + 8, y: s.back + 12, dir: 1, job: within } : { x: s.x0 + 6, y: s.foot + 4, dir: 1, job: 'lay' },
    { x: s.mid + 2, y: s.foot + 4, dir: 1, job: within ?? 'nail' },
    { x: right + 2, y: s.foot + 5 + far * 9, dir: 2, job: 'haul', to: [s.x0 + 2, s.foot + 5 + far * 8], load },
    within ? { x: s.x1 - 7, y: s.back + 14, dir: 1, job: within } : { x: s.x1 - 3, y: s.foot + 4, dir: 1, job: 'lay' },
  ];
  if (room.left) more.push({ x: s.X - 7, y: s.foot - 4 + far * 13, dir: 3, job: 'hew' }, { x: s.X - 10, y: s.foot + 2 + far * 14, dir: 3, job: 'haul', to: [s.mid, s.foot + 4 + far * 11], load: 'bucket' });
  if (room.right) more.push({ x: s.X + s.W + 5, y: s.foot + 1, dir: 2, job: 'hew' });
  for (const m of more) spots.push({ ...m, many: true });
}

/**
 * Being mended, or built anew bay by bay with people still living in the other end. `done` is the building as it will be
 * and `was` as it is now, worn; the work moves from left to right.
 */
export function mending(g: Pix, was: Pix, done: Pix, b: Building, season: number, room: Room): Spot[] {
  const w = b.work!, s = shape(b), L = look(w.is === 'again' ? { ...b, made: w.to } : b), f = 1 - w.left / Math.max(1e-9, w.all);
  const again = w.is === 'again', at = s.x0 + Math.round((s.x1 - s.x0) * (stepOf(b) + 0.5) / 8);
  for (let i = 0; i < g.buf.length; i++) g.buf[i] = ((i % g.w) - g.ox < at ? done : was).buf[i] || was.buf[i];
  // where they are at it the roof is open
  const half = again ? 8 : 5;
  const bare = new Pix(g.w, g.h, g.ox, g.oy);
  for (let i = 0; i < g.buf.length; i++) bare.buf[i] = g.buf[i] ? DARK : 0;
  rafters(bare, L, s, true, NEW);
  for (let y = s.top + 1; y <= s.eave + (again ? s.wallH : 0); y++) for (let x = at - half; x <= at + half; x++) {
    if (x <= s.x0 || x >= s.x1 - 1 || y >= s.foot) continue;
    if (!again && Math.abs(x - at) > half - wobbleX(x * 5, y * 7) * 2.5 - 2) continue;
    if (onRoof(L, s, x, y) >= 0) g.set(x, y, bare.buf[(y + g.oy) * g.w + x + g.ox] || DARK);
    else if (again && y > s.eave + 1 && !(x >= s.dx - 1 && x <= s.dx + s.dw)) g.set(x, y, WATTLE[(x + (y >> 1) * 2) % 4 === 0 ? 0 : y % 2 ? 1 : 2]);
  }
  if (again || f > 0.02) scaffold(g, s, again ? 7 : 4);
  const up = Math.max(s.x0 + 2, Math.min(s.x1 - 9, at - 14));
  ladder(g, up, s.foot + 4, s.eave - 2);
  if (room.right) heap(g, s.X + s.W - 15, s.foot + 10, again && f < 0.5 ? 'planks' : L.tex === 'straw' ? 'straw' : L.tex === 'plank' ? 'planks' : 'tiles', heaps(b), L, season);
  const spots: Spot[] = [{ x: Math.max(s.x0 + 6, Math.min(s.x1 - 5, at)), y: s.eave + 3, dir: 1, job: 'nail' }];
  if (room.left && again) { trestle(g, s.X - 14, s.foot + 1); spots.push({ x: s.X - 8, y: s.foot - 5, dir: 0, job: 'saw' }); }
  spots.push({ x: s.X + s.W - 18, y: s.foot + 10, dir: 2, job: 'haul', to: [up + 3, s.foot + 6], load: L.tex === 'straw' || !again ? 'bucket' : 'plank' });
  spots.push({ x: Math.min(s.x1 - 4, at + 13), y: s.eave + 3, dir: 1, job: 'nail' });
  if (again) crowd(spots, s, room, null, 'plank');
  return spots;
}

/** Neglect, laid over a finished building: moss first, then gaps with the rafters showing, a sagging ridge, damp and cracks in the walls. */
export function age(g: Pix, b: Building, season: number, n: number) {
  if (!n) return;
  const s = shape(b), L = look(b), green = season === 3 ? SNOW : MOSS;
  const cut = [0, 0.31, 0.42, 0.47][n];
  for (let y = s.Y - 34; y < s.foot; y++) for (let x = s.x0 - 2; x < s.x1 + 2; x++) {
    const i = (y + g.oy) * g.w + x + g.ox;
    if (!g.buf[i]) continue;
    const v = patch(x * 9 + b.id * 31, y * 11 + b.id * 7);
    const u = onRoof(L, s, x, y);
    if (u < 0) { if (y > s.eave - s.rise && v < cut + 0.05) g.shade(x, y, 0.76); }
    else if (u < 0.04 || x < s.x0 - 1 || x > s.x1) continue; // the edge keeps its line
    else if (n === 3 && v < cut - 0.07) g.set(x, y, (x - s.X) % 5 === 0 ? WALL.wood[1] : (s.eave - y) % 4 === 1 ? WALL.wood[0] : LINE);
    else if (v < cut) g.set(x, y, tone(green, 0.3 + speck(x, y) * 0.6, x, y));
  }
  if (n >= 2) for (let k = 0; k < 2 + n; k++) { // daub or mortar has come away
    const x = s.x0 + 2 + Math.floor(hash2(b.id * 9 + k, 94) * (s.x1 - s.x0 - 8)), y = s.foot - 3 - Math.floor(hash2(b.id * 9 + k, 95) * 6);
    if (x + 4 > s.dx - 2 && x < s.dx + s.dw + 2) continue;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) if (g.buf[(y - j + g.oy) * g.w + x + i + g.ox]) g.set(x + i, y - j, fabric(b) === 'stone' ? WALL.stone[0] : WATTLE[(i + j) % 2]);
  }
  if (n >= 2) for (let x = s.x0; x < s.x1; x++) if (hash2(x + b.id * 50, 96) < 0.4 * (n - 1) && Math.abs(x - s.mid) > 5) g.rect(x, s.foot - 1 - (x & 1), 1, 2 + (x & 1), season === 3 ? SNOW[1] : MOSS[x % 3]); // weeds along the wall
  if (n === 3 && !L.front) { // the ridge sags between its supports
    const src = g.buf.slice();
    for (let x = s.x0 + 3; x < s.x1 - 3; x++) {
      const d = Math.round(Math.sin(((x - s.x0) / (s.x1 - s.x0)) * Math.PI * 2 - 1.2) + 1);
      if (d && !src[(s.top - 3 + g.oy) * g.w + x + g.ox]) for (let y = s.ridge + 6; y >= s.top - 1; y--) {
        const from = (y - d + g.oy) * g.w + x + g.ox;
        if (src[from + d * g.w] || src[from]) g.buf[from + d * g.w] = y - d < s.top ? 0 : src[from];
      }
    }
  }
}

/** What is left when nobody saw to it. Just fallen: one end still up, the rest of the roof lying between the walls. Later only stumps, and then a bush. `was`: how it looked before. */
export function ruin(g: Pix, was: Pix, b: Building, season: number, day: number) {
  const s = shape(b), L = look(b), F = fabric(b), t = ruinAge(b, day);
  const n = (k: number) => hash2(k + b.id * 77 + 1, 91);
  const green = season === 3 ? SNOW : t === 0 ? MOSS : [MOSS[1], GRASS[season][0], GRASS[season][1], GRASS[season][2]];
  const inner = (x: number, y: number) => Math.min(x - s.x0, s.x1 - 1 - x, y - s.back, s.foot - 1 - y);
  for (let y = s.back - 1; y < s.foot; y++) for (let x = s.x0; x < s.x1; x++) {
    const v = patch(x * 5 + b.id * 31, y * 7), rim = inner(x, y);
    if (rim < 2 + t && speck(x, y) < 0.35 + t * 0.15) continue; // the edges have gone back to grass
    if (v > 0.6 - t * 0.12) g.set(x, y, tone(green, v * 0.8 + speck(x, y) * 0.3, x, y));
    else g.set(x, y, EARTH[speck(x, y) < 0.3 ? 0 : 1]);
  }
  // the roof, lying where it fell and rotting down
  const c = ROOF[L.roof];
  if (t < 2) for (let k = 0; k < (t ? 5 : 9); k++) {
    const cx = s.x0 + 7 + Math.floor(n(k) * (s.x1 - s.x0 - 14)), cy = s.back + 4 + Math.floor(n(k + 9) * (s.foot - s.back - 9)), r = 3 + Math.floor(n(k + 30) * 4) - t;
    for (let y = -2; y <= 2; y++) for (let x = -r; x <= r; x++) if ((x * x) / (r * r) + (y * y) / 5 < 1 && speck(cx + x, cy + y) > 0.12 + t * 0.25) g.set(cx + x, cy + y, y < 0 ? c[2] : speck(cx + x * 3, cy + y) < 0.4 ? c[0] : c[1]);
  }
  for (let k = 0; k < [7, 4, 1][t]; k++) {
    const x = s.x0 + 3 + Math.floor(n(k + 40) * (s.x1 - s.x0 - 18)), y = s.back + 2 + Math.floor(n(k + 50) * (s.foot - s.back - 8)), d = n(k + 60) < 0.5 ? 1 : -1;
    for (let i = 0; i < 12; i++) { g.set(x + i, y + d * (i >> 2) + 2, WALL.wood[t ? 1 : 2]); g.set(x + i, y + d * (i >> 2) + 3, WALL.wood[0]); }
  }
  const left = [0.62, 0.36, 0.14][t]; // how much of the walls still stands
  if (F === 'stone') {
    const tall = (x: number, y: number) => Math.max(0, Math.round(s.wallH * (left + (patch(x * 13 + b.id * 17, y * 5) - 0.5) * 1.3 - (n((x >> 2) + y) < 0.2 ? 0.25 : 0))));
    const kind = L.wall === 'brick' ? 'brick' : 'stone';
    masonry(g, s, kind, tall, [], season === 3 ? SNOW.slice(2) : t ? [WALL[kind][1], MOSS[2]] : [WALL[kind][1], WALL[kind][2]]);
  } else {
    if (F === 'frame') masonry(g, s, 'stone', (x, y) => (n((x >> 2) * 3 + y) < 0.25 * t ? 0 : 3), [], season === 3 ? SNOW.slice(2) : [WALL.stone[1], t ? MOSS[1] : WALL.stone[2]]);
    const old = b.type === 'farm' && b.made !== 0 ? [WALL.red[0], WALL.red[1], WALL.red[1]] : [WALL.wood[0], WALL.wood[1], WALL.wood[2]];
    for (const [base, far] of [[s.back, 1], [s.foot, 0]]) for (const x of bays(s, !far)) {
      const tall = Math.round(s.wallH * (left + (n(x - s.X + base) - 0.45) * 0.9));
      if (tall > 1) post(g, x + (n(x + 5) < 0.3 ? 1 : 0), base, tall, far ? [old[0], old[0], old[1]] : old);
    }
  }
  // the stack stands longest
  const stack = b.type === 'workshop' ? [s.x0 + 4, 6, 17] : b.type === 'tavern' ? [s.x1 - 9, 5, 15] : b.type === 'house' && b.made !== 0 ? [hash2(b.id + 1, 15) < 0.5 ? s.x0 + 3 : s.x1 - 7, 4, 15] : b.type === 'townhall' ? [s.mid - 6, 12, 24] : null;
  if (stack) {
    const [x, w, h0] = stack, h = Math.round(h0 * [1, 0.7, 0.3][t]), base = s.back + 1, m = b.type === 'townhall' ? WALL.stone : WALL.brick;
    for (let i = 0; i < w; i++) {
      const h1 = h - Math.floor(hash2(x + i, 97) * 3) - (i > w / 2 ? 2 : 0);
      for (let j = 0; j < h1; j++) g.set(x + i, base - j, j % 3 === 0 || (i + (Math.floor(j / 3) % 2) * 2) % 4 === 0 ? m[0] : i === 0 ? m[2] : i === w - 1 ? m[0] : m[1]);
      g.set(x + i, base - h1, season === 3 ? SNOW[3] : LINE);
    }
  }
  if (t === 0) { // one end still hangs together, broken off where the rafters stick out
    const left0 = n(12) < 0.5, far = (s.x1 - s.x0) * (0.34 + n(13) * 0.14);
    const keep = new Pix(g.w, g.h, g.ox, g.oy);
    for (let y = s.Y - 34; y <= s.foot; y++) for (let x = s.X - 2; x < s.X + s.W + 8; x++) {
      const q = (y + g.oy) * g.w + x + g.ox;
      if (!was.buf[q]) continue;
      const d = (left0 ? x - s.x0 : s.x1 - 1 - x) - far + wobbleX(y * 5 + b.id * 11, x) * 3 + (s.foot - y) * 0.12, u = onRoof(L, s, x, y);
      if (d < 0) keep.buf[q] = was.buf[q];
      else if (d < 6 && u >= 0 && (x - s.x0 + 2) % 5 < 2) keep.buf[q] = WALL.wood[(x - s.x0 + 2) % 5 ? 0 : 2];
      else if (d < 1.5) keep.buf[q] = LINE;
    }
    g.blit(keep, -g.ox, -g.oy);
  }
  if (t === 2 || (t === 1 && n(8) < 0.5)) for (let k = 0; k < t; k++) { // something has taken root
    const bush = new Pix(14, 12);
    const pal = season === 3 ? SNOW : LEAVES[season][k];
    crown(bush, [[7, 6, 4.6], [4, 7.5, 3], [10, 7.5, 3]], pal, season === 3 ? ink('#8fa7bb') : RIM[season][k], 500 + b.id + k);
    g.blit(bush, s.x0 + 4 + Math.floor(n(70 + k) * (s.x1 - s.x0 - 20)), s.back + 2 + Math.floor(n(72 + k) * (s.foot - s.back - 12)));
  }
}

/** A cart with its shafts on the ground, or on its way with somebody between them. `spin` turns the wheel. */
export type Load = '' | 'food' | 'goods' | 'cover' | 'logs';
export function cart(g: Pix, x: number, y: number, load: Load, spin: number, moving: boolean) {
  const wood = WALL.wood, cy = y - 4, cx = x + 14;
  if (!moving) g.shadeRect(x + 5, y - 1, 18, 3, 0.7);
  // the bed
  g.rect(x + 6, y - 8, 16, 3, wood[1]);
  g.rect(x + 6, y - 8, 16, 1, wood[2]);
  g.rect(x + 6, y - 5, 16, 1, wood[0]);
  for (const a of [x + 6, x + 13, x + 21]) g.rect(a, y - 11, 1, 4, wood[0]);
  g.rect(x + 6, y - 11, 16, 1, wood[2]);
  if (load === 'food') for (let k = 0; k < 3; k++) { g.rect(x + 8 + k * 4, y - 12 - (k === 1 ? 1 : 0), 4, 5, LIME[1]); g.rect(x + 8 + k * 4, y - 12 - (k === 1 ? 1 : 0), 3, 1, LIME[2]); g.rect(x + 11 + k * 4, y - 11, 1, 4, LIME[0]); }
  else if (load === 'goods') { g.rect(x + 8, y - 14, 6, 6, NEW[1]); g.rect(x + 8, y - 14, 6, 1, NEW[2]); g.rect(x + 8, y - 11, 6, 1, NEW[0]); g.rect(x + 15, y - 13, 5, 5, WALL.wood[1]); g.rect(x + 15, y - 12, 5, 1, LINE); g.rect(x + 15, y - 9, 5, 1, LINE); }
  else if (load === 'cover') for (let k = 0; k < 16; k++) { const up = Math.round(Math.sin(((k + 0.5) / 16) * Math.PI) * 5) + 4; g.rect(x + 6 + k, y - 8 - up, 1, up, k % 5 === 4 ? LIME[0] : LIME[k < 9 ? 2 : 1]); }
  else if (load === 'logs') for (let k = 0; k < 7; k++) { const a = x + 7 + (k < 4 ? k * 4 - 1 : (k - 4) * 4 + 1), t = y - (k < 4 ? 12 : 15); g.rect(a, t, 3, 3, BEAM); g.rect(a, t, 2, 2, NEW[k % 3 ? 1 : 2]); }
  // the wheel
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    const d = Math.hypot(i, j);
    if (d > 4.4) continue;
    const spoke = spin % 2 ? Math.abs(i) === Math.abs(j) : i === 0 || j === 0;
    if (d > 3.2) g.set(cx + i, cy + j, j < 0 ? BEAM : LINE);
    else if (d < 1.2 || spoke) g.set(cx + i, cy + j, wood[2]);
  }
  // the shafts: resting on the ground, or in somebody's hands
  if (moving) { g.rect(x - 1, y - 7, 8, 1, wood[2]); g.rect(x - 1, y - 6, 8, 1, wood[0]); }
  else { line(g, x + 6, y - 6, x - 1, y, wood[2]); line(g, x + 6, y - 5, x, y, wood[0]); }
}

/** The same cart seen from behind or from in front, for roads that run up and down the map. */
export function cartEnd(g: Pix, x: number, y: number, load: Load, spin: number) {
  const wood = WALL.wood;
  for (const a of [x, x + 14]) { g.rect(a, y - 9, 2, 10, BEAM); g.rect(a, y - 7 + spin * 3, 2, 1, wood[2]); g.rect(a, y - 2 + spin, 2, 1, wood[1]); }
  // the bed, looked into from above: floor boards between two raves, and the tailboard
  g.rect(x + 2, y - 17, 12, 9, wood[0]);
  for (let k = 0; k < 4; k++) g.rect(x + 4 + k * 2, y - 16, 1, 8, wood[1]);
  for (const a of [x + 2, x + 13]) g.rect(a, y - 18, 1, 10, wood[2]);
  g.rect(x + 2, y - 18, 12, 1, wood[1]);
  if (load === 'food') { g.rect(x + 3, y - 20, 5, 7, LIME[1]); g.rect(x + 8, y - 19, 5, 6, LIME[1]); g.rect(x + 5, y - 15, 6, 6, LIME[2]); g.rect(x + 3, y - 20, 4, 1, LIME[2]); g.rect(x + 8, y - 19, 4, 1, LIME[2]); g.rect(x + 7, y - 19, 1, 5, LIME[0]); g.rect(x + 5, y - 10, 6, 1, LIME[0]); }
  else if (load === 'goods') { g.rect(x + 4, y - 20, 8, 11, NEW[1]); g.rect(x + 4, y - 20, 8, 4, NEW[2]); g.rect(x + 4, y - 16, 8, 1, NEW[0]); g.rect(x + 4, y - 12, 8, 1, NEW[0]); }
  else if (load === 'logs') for (let k = 0; k < 3; k++) { g.rect(x + 3 + k * 3 + (k & 1), y - 21, 3, 12, wood[k & 1]); g.rect(x + 3 + k * 3 + (k & 1), y - 21, 3, 1, NEW[2]); }
  g.rect(x + 2, y - 9, 12, 5, wood[1]);
  g.rect(x + 2, y - 9, 12, 1, wood[2]);
  g.rect(x + 2, y - 5, 12, 1, wood[0]);
  if (load === 'cover') for (let k = 0; k < 12; k++) { const up = Math.round(Math.sin(((k + 0.5) / 12) * Math.PI) * 5) + 6; g.rect(x + 2 + k, y - 9 - up, 1, up, LIME[k < 7 ? 2 : 1]); if (k > 3 && k < 8) g.rect(x + 2 + k, y - 15, 1, 5, LIME[0]); }
}

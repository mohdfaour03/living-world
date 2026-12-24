// Oxen, cows, sheep and their young: how they look from every side, the team in front of a plough or a cart, the pen they
// stand in and the hay they are given in winter. How many there are, and whose, is the simulation's business (herds.ts);
// where each of them stands and when it lifts its head is made up here, for the eye.
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, ink, inks, patch, speck, tone } from './pix.ts';
import { DIRT, FLOWER, GRASS, LINE, NEW, ROOF, S, SNOW, WALL } from './looks.ts';
import type { Herd } from './given.ts';

export type Beast = 'ox' | 'cow' | 'sheep' | 'calf' | 'lamb';
/** Side on and looking left; `graze` with the head down. b coat, d its shaded side, l its lit side, h horn, m muzzle, e eye, k hoof, u udder. */
const ART: Record<string, string[]> = {
  ox: [
    'h...h.................',
    '.hhhh....l.lllllll....',
    '.lbbb..lllbbbbbbbbll..',
    '.bebbbblbbbbbbbbbbbbb.',
    'mbbbbbbbbbbbbbbbbbbbbt',
    'mmbb.bbbbbbbbbbbbbbbbt',
    '.....dbbbbbbbbbbbbbbbt',
    '.....dbbbbbbbbbbbbbbd.',
    '......ddddddddddddbb..',
    '......bbdd.....ddbb...',
    '......bb.d.....d.bb...',
    '......bb.d.....d.bb...',
    '......kk.k.....k.kk...'],
  cow: [
    '.h.h..................',
    '.hhh......llllllll....',
    'lbbb..llllbbbbbbbbl...',
    'bebbbbbbbbbbbbbbbbbt..',
    'mbbbbbbbbbbbbbbbbbbt..',
    'mm...dbbbbbbbbbbbbbt..',
    '.....dbbbbbbbbbbbbbt..',
    '......dddddddduubb....',
    '......bbdd...dubb.....',
    '......bb.d...d.bb.....',
    '......kk.k...k.kk.....'],
  sheep: ['...llllll..', '..llbbbbbl.', 'fflbbbbbbbb', 'febbbbbbbbb', 'ff.bbbbbbbd', '...dbbbbdd.', '...f.f.f.f.', '...k.k.k.k.'],
  calf: ['b..........', 'bbb..lllll.', 'ebbblbbbbbt', 'mbbbbbbbbbt', 'm..dbbbbbd.', '...b.d.d.b.', '...b.d.d.b.', '...k.k.k.k.'],
  lamb: ['ff.lll.', 'febbbbb', 'f.dbbb.', '..f.f..', '..k.k..'],
  // head down in the grass, and lying down to chew
  oxgraze: [
    '.........l.lllllll....',
    '.......lllbbbbbbbbll..',
    '......lbbbbbbbbbbbbbb.',
    '....bbbbbbbbbbbbbbbbbt',
    'h..bbbbbbbbbbbbbbbbbbt',
    '.hbbbbbdbbbbbbbbbbbbbt',
    'hhbbbb.dbbbbbbbbbbbbd.',
    '.lbbb.ddddddddddddbb..',
    '.beb..bbdd.....ddbb...',
    'mbbb..bb.d.....d.bb...',
    'mmb...bb.d.....d.bb...',
    'mm....kk.k.....k.kk...'],
  cowgraze: [
    '..........llllllll....',
    '......llllbbbbbbbbl...',
    '....bbbbbbbbbbbbbbbt..',
    'h..bbbbbbbbbbbbbbbbt..',
    '.hbbbdbbbbbbbbbbbbbt..',
    'hbbbb.dbbbbbbbbbbbbt..',
    '.bbb..dddddddduubb....',
    'beb...bbdd...dubb.....',
    'mbb...bb.d...d.bb.....',
    'mm....kk.k...k.kk.....'],
  sheepgraze: ['....lllll..', '...lbbbbbl.', '..lbbbbbbbb', '.fbbbbbbbbb', 'ffbbbbbbbbd', 'fe.dbbbbdd.', 'ff.f.f.f.f.', '...k.k.k.k.'],
  oxlie: [
    'h...h.................',
    '.hhhh....llllllll.....',
    '.lbbb..lllbbbbbbbll...',
    '.bebbbblbbbbbbbbbbbb..',
    'mbbbbbbbbbbbbbbbbbbbt.',
    'mmbb.dbbbbbbbbbbbbbbt.',
    '....ddbbbbbbbdddbbbb..',
    '...kbbdddddddkbbbdd...'],
  // from in front, and from behind
  oxfront: ['h......h', 'hh....hh', '.hllllh.', '..bbbb..', '.bebbeb.', 'bbbbbbbb', 'bbmmmmbb', 'bdmkkmdb', 'bdbmmbdb', '.ddddddd', '.bb..bb.', '.bb..bb.', '.kk..kk.'],
  oxback: ['..h..h..', '..hhhh..', '.llllll.', 'lbbttbbb', 'bbbttbbb', 'bbbttbbb', 'bbbttbbb', 'bbbttbbb', 'dbbttbbd', '.dd..dd.', '.bb..bb.', '.bb..bb.', '.kk..kk.'],
};
const COATS = [['#6b3a24', '#93532f', '#b57247'], ['#3a2c29', '#574139', '#77594a'], ['#8a6640', '#b58a56', '#d8b27c'], ['#4a2a22', '#6d3c2c', '#8f573c']].map(inks);
const WOOL = inks(['#a99d86', '#ddd3bf', '#f6f0e2']), PIED = ink('#efe7d8'), HORN = ink('#e2d6b4'), MUZZLE = ink('#d9a58c'), HOOF = ink('#2c2220'), EYE = ink('#1d1517'), UDDER = ink('#dfa08c');
const FACES = inks(['#3b322f', '#cbbda4']);
const RIM = 0xe6201619; // the same dark line as round the people
const YOKE = [WALL.wood[0], NEW[1]];

const kept = new Map<string, HTMLCanvasElement>();
export type Stance = 'stand' | 'step' | 'graze' | 'lie';
/** One animal. `k` gives it the coat it keeps; dir as for people: 0 towards us, 1 away, 2 left, 3 right. Its feet are at (canvas.width / 2, height - 2). */
export function beast(what: Beast, k: number, dir: number, stance: Stance, yoked = false): HTMLCanvasElement {
  const coat = what === 'sheep' || what === 'lamb' ? k % 2 : k % 4, pied = what === 'cow' || what === 'calf' ? Math.floor(hash2(k + 3, 191) * 3) : 0;
  const key = `${what}${coat}${pied}/${dir}/${stance}${yoked ? 'y' : ''}`;
  let cv = kept.get(key);
  if (cv) return cv;
  const name = dir < 2 && (what === 'ox' || what === 'cow') ? (dir ? 'oxback' : 'oxfront') : stance === 'graze' || stance === 'lie' ? (ART[what + stance] ? what + stance : stance === 'lie' && what === 'cow' ? 'oxlie' : what) : what;
  const rows = ART[name], w = rows[0].length + 4, h = rows.length + 3, g = new Pix(w, h), c = what === 'sheep' || what === 'lamb' ? WOOL : COATS[coat], face = FACES[coat & 1];
  const step = stance === 'step' ? 1 : 0;
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) {
    const q = row[x];
    if (q === '.') continue;
    const leg = y > rows.length - 5 && y >= rows.length * 0.6 && !/lie/.test(name), white = pied > 0 && 'bld'.includes(q) && patch(x * 9 + k * 40, y * 13 + coat * 9) < (pied === 1 ? 0.42 : 0.55);
    const v = white ? PIED : q === 'b' ? (speck(x + k * 5, y) < 0.12 ? c[2] : c[1]) : q === 'l' ? c[2] : q === 'd' ? c[0] : q === 'h' ? HORN : q === 'm' ? MUZZLE : q === 'e' ? EYE : q === 'k' ? HOOF : q === 'u' ? UDDER : q === 'f' ? face : c[0];
    g.set(2 + x + (leg && step ? ((x >> 1) & 1 ? 1 : -1) : 0), 1 + y, v);
  } });
  if (yoked && name === 'ox') { g.rect(6, 2, 2, 3, YOKE[1]); g.rect(6, 5, 1, 3, YOKE[0]); }
  if (yoked && name === 'oxfront') { g.rect(1, 9, w - 2, 1, YOKE[1]); }
  if (yoked && name === 'oxback') { g.rect(1, 3, w - 2, 1, YOKE[1]); }
  const src = g.buf.slice(), at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) g.buf[y * w + x] = RIM;
  if (dir === 3) { const m = new Pix(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m.buf[y * w + w - 1 - x] = g.buf[y * w + x]; cv = m.canvas(); } else cv = g.canvas();
  kept.set(key, cv);
  return cv;
}

/** Up to four oxen as they go in front of something: two abreast, and the next two before them. Where each of them walks, from the leader's place at (0, 0). */
export function team(n: number, dir: number): [number, number][] {
  const f = dir === 3 ? -1 : 1, out: [number, number][] = [];
  for (let k = 0; k < Math.min(4, n); k++) out.push(dir < 2 ? [(k & 1 ? 5 : -5) * (n > 1 ? 1 : 0), (dir ? 1 : -1) * (k >> 1) * 13] : [f * ((k >> 1) * 25 + (k & 1 ? -3 : 0)), k & 1 ? -4 : 0]);
  return out.sort((a, b) => a[1] - b[1]);
}

// ---------------------------------------------------------------- the plough
const plough = new Map<number, HTMLCanvasElement>();
/** Beam, share and the two stilts the ploughman holds. dir 2 left, 3 right. The share is in the ground at (12, 13) from the left end, or as far from the right one. */
export function ploughArt(dir: number): HTMLCanvasElement {
  let cv = plough.get(dir);
  if (cv) return cv;
  const g = new Pix(28, 17), w = [WALL.wood[0], WALL.wood[1], NEW[1]], line = (x0: number, y0: number, x1: number, y1: number, c: number) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) g.set(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), c); };
  line(0, 6, 16, 8, w[2]); line(0, 7, 16, 9, w[0]); // the beam, up to the yoke
  line(12, 8, 11, 13, w[1]); // the coulter's place, and the share of iron
  line(9, 14, 16, 13, ink('#c3cad2')); line(10, 15, 17, 14, ink('#6f7680'));
  line(15, 13, 24, 3, w[1]); line(16, 13, 26, 4, w[2]); g.rect(24, 2, 3, 1, w[2]); // stilts
  for (let k = 0; k < 6; k++) g.set(16 + k, 15 - (k & 1), ink('#5f4630')); // the slice it turns over
  if (dir === 3) { const m = new Pix(28, 17); for (let y = 0; y < 17; y++) for (let x = 0; x < 28; x++) m.buf[y * 28 + 27 - x] = g.buf[y * 28 + x]; cv = m.canvas(); } else cv = g.canvas();
  plough.set(dir, cv);
  return cv;
}

// ---------------------------------------------------------------- the pen and the hay
/** Where the animals of one place are: the ground they have in tiles, places to stand on it, and the foot of the haystack. */
export interface Pen { x: number; y: number; w: number; h: number; fence: boolean; spots: [number, number][]; hay: [number, number] | null }

const POST = inks(['#4f3a26', '#6e5238', '#94714d']);
/** Hurdles round a piece of grass, trodden bare where animals stand and grown high where there are none. A gap is left for the gate, towards us. */
export function paddock(g: Pix, p: Pen, season: number, full: number) {
  const X = p.x * S, Y = p.y * S, W = p.w * S, H = p.h * S;
  for (let y = 3; y < H - 1; y++) for (let x = 2; x < W - 2; x++) {
    const rim = Math.min(x, y, W - 1 - x, H - 1 - y), v = patch((X + x) * 3, (Y + y) * 3), s = speck(X + x, Y + y);
    if (full && v > 0.66 - Math.min(0.3, full * 0.03) && rim > 4) g.set(X + x, Y + y, tone(DIRT[season], 0.25 + v * 0.5 + (s > 0.93 ? 0.25 : 0), X + x, Y + y));
    else if (!full && season < 3 && s > 0.7) { g.set(X + x, Y + y, GRASS[season][s > 0.9 ? 3 : 0]); if (s > 0.988) g.set(X + x, Y + y - 1, season === 2 ? ROOF.thatch[3] : FLOWER[(x + y) % 5]); }
  }
  const rail = (x: number, y: number) => { g.set(x, y, season === 3 && speck(x, y) < 0.5 ? SNOW[3] : POST[2]); g.set(x, y + 2, POST[1]); g.shade(x, y + 5, 0.82); };
  for (const y of [Y + 1, Y + H - 4]) for (let x = X + 1; x < X + W - 1; x++) {
    if (y > Y + 1 && Math.abs(x - X - W / 2) < 8) continue; // the gate
    if ((x - X - 1) % 9 === 0 || x === X + W - 2) { g.rect(x, y - 2, 2, 7, POST[1]); g.rect(x, y - 2, 1, 7, POST[2]); } else rail(x, y);
  }
  for (const x of [X + 1, X + W - 2]) for (let y = Y + 2; y < Y + H - 3; y++) if ((y - Y) % 9 < 2) { g.rect(x, y - 2, 1, 4, POST[1]); g.set(x, y - 2, POST[2]); } else g.set(x, y, POST[(y & 1) + 1]);
}

/** Hay round a pole, `n` from 1 to 5: cut down from the side as it is fed, until only the foot of it is left. x, y: the middle of its foot. */
export function haystack(g: Pix, x: number, y: number, n: number, season: number) {
  const half = [0, 6, 8, 10, 11, 12][n], tall = [0, 5, 10, 15, 20, 24][n], c = [ink('#7d6a2c'), ink('#a8923f'), ink('#c9b45a'), ink('#e2d283')];
  g.shadeOval(x + 4, y, half + 3, 4, 0.7);
  g.rect(x, y - 26, 1, 26, WALL.wood[1]); // the pole stands there all year and shows how much is gone
  for (let j = 0; j < tall; j++) {
    const t = j / tall, w = half * Math.sqrt(Math.max(0, 1 - t ** 1.7)) * (j < 3 ? 0.88 + j * 0.05 : 1);
    for (let i = Math.round(-w); i <= Math.round(w); i++) {
      const lit = 0.62 - (i / half) * 0.36 + t * 0.2 + (hash2((i + 40) * 7 + (j >> 1) * 131, 195) - 0.5) * 0.4;
      const cut = n < 5 && i > w * 0.45; // the side they take it from
      g.set(x + i, y - j, season === 3 && t > 0.72 && speck(x + i, y - j) < 0.85 ? SNOW[lit > 0.5 ? 3 : 2] : tone(c, cut ? lit - 0.12 : lit, x + i, y - j));
    }
  }
  for (let k = 0; k < 7; k++) g.set(x - half - 1 + Math.floor(hash2(k + n * 9, 196) * (half * 2 + 6)), y + 1 + (k & 1), c[2]);
  if (n < 5) { g.rect(x + half + 2, y - 11, 1, 12, WALL.wood[2]); for (const i of [0, 2]) g.rect(x + half + 1 + i, y - 14, 1, 3, LINE); } // the fork
}

const SIZES: [number, number][] = [[5, 3], [4, 3], [3, 3], [4, 2], [3, 2]];
/** A piece of clear grass near a farm, as large as there is, up to `far` tiles away. */
export function fold(b: Building, clear: (x: number, y: number) => boolean, want: number, far = 9): Pen | null {
  for (const [w, h] of SIZES.slice(want > 7 ? 0 : want > 3 ? 1 : 2)) {
    let best: [number, number] | null = null, bd = far * 1.2;
    for (let y = b.y - far - h; y <= b.y + b.h + far; y++) for (let x = b.x - far - w; x <= b.x + b.w + far; x++) {
      const gx = Math.max(0, b.x - x - w, x - b.x - b.w), gy = Math.max(0, b.y - y - h, y - b.y - b.h), d = gx + gy + (y + h > b.y + b.h ? 0.5 : 0);
      if (d >= bd) continue;
      let free = true;
      for (let j = 0; j < h && free; j++) for (let i = 0; i < w && free; i++) free = clear(x + i, y + j);
      if (free) { bd = d; best = [x, y]; }
    }
    if (best) return penned(best[0], best[1], w, h);
  }
  return null;
}
export function penned(x: number, y: number, w: number, h: number): Pen {
  const spots: [number, number][] = [], X = x * S, Y = y * S, nx = Math.floor((w * S - 34) / 24) + 1, ny = h > 2 ? 3 : 2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) spots.push([X + 15 + i * 24 + (j & 1) * 6, Y + h * S - 8 - j * 14]);
  return { x, y, w, h, fence: true, spots, hay: [X + w * S - 15, Y + 22] };
}

/** Which animals are to be drawn for a herd, the big ones first. There is room for so many places, two sheep to one. */
export function show(h: Herd, room: number): Beast[] {
  const out: Beast[] = [], small = h.cows + h.draught > 0 ? 'calf' : 'lamb';
  for (const [n, what] of [[h.draught, 'ox'], [h.cows, 'cow'], [h.young, small]] as const) for (let k = 0; k < n && out.length < room; k++) out.push(what);
  for (let k = 0, left = Math.max(2, (room - out.length) * 2); k < h.sheep && k < left; k++) out.push('sheep');
  return out;
}

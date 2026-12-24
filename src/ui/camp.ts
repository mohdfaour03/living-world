// How people live on a plot whose house is not up yet: a tent, a fire with a pot over it, and what they brought with them.
// Whether anybody camps there is the simulation's business (they are the residents of a building still going up); where
// the tent stands and who sits where round the fire is made up here, for the eye.
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, inks, speck } from './pix.ts';
import { LINE, NEW, S, SNOW, WALL } from './looks.ts';

export interface Camp {
  x: number; y: number; w: number; h: number; // the grass it takes up, in tiles
  tent: [number, number]; // the foot of the tent, in the middle of its opening; art pixels, like all that follow
  fire: [number, number];
  seats: [number, number, number][]; // x, y, and which way they face: 0 towards us, 1 away, 2 left, 3 right
  many: boolean; // a big family has a bigger tent
}

export const camping = (b: Building) => b.type === 'house' && b.work?.is === 'new' && b.residents.length > 0;
export const crowd = (b: Building) => b.residents.length > 4;

/** By shape of the ground there is: how wide and high in tiles, and where on it tent and fire go. */
const PITCHES: [number, number, [number, number], [number, number]][] = [
  [3, 2, [16, 27], [41, 23]],
  [2, 3, [16, 24], [16, 40]],
  [2, 2, [12, 20], [20, 28]],
];
const RING: [number, number, number][] = [[11, 2, 2], [-6, 10, 1], [6, 10, 1], [6, -6, 0], [-10, 1, 3], [-5, -7, 0], [14, 9, 2], [-13, 9, 3]];

/** The nearest clear ground to a plot, beside it or behind it. Null when it is hemmed in on every side. */
export function pitch(b: Building, clear: (x: number, y: number) => boolean): Camp | null {
  for (const [w, h, tent, fire] of PITCHES) {
    let best: [number, number] | null = null, bd = Infinity;
    for (let y = b.y - h - 1; y <= b.y + b.h; y++) for (let x = b.x - w - 2; x <= b.x + b.w + 2; x++) {
      let free = !(y + h === b.y && x < b.x + b.w && x + w > b.x); // not right behind the house, where nobody would see it
      for (let j = 0; j < h && free; j++) for (let i = 0; i < w && free; i++) free = clear(x + i, y + j);
      if (!free) continue;
      const gx = Math.max(0, b.x - x - w, x - b.x - b.w), gy = Math.max(0, b.y - y - h, y - b.y - b.h);
      const d = (gx + gy) * 4 + Math.abs(x + w / 2 - b.x - b.w / 2) + Math.abs(y + h - b.y - b.h) * 1.4; // level with the front if it can be
      if (d < bd) { bd = d; best = [x, y]; }
    }
    if (!best) continue;
    const X = best[0] * S, Y = best[1] * S, f: [number, number] = [X + fire[0], Y + fire[1]];
    return { x: best[0], y: best[1], w, h, tent: [X + tent[0], Y + tent[1]], fire: f, seats: RING.map(([a, c, d]) => [f[0] + a, f[1] + c, d]), many: crowd(b) };
  }
  return null;
}

const CLOTH = [['#a49b86', '#d3cbb6', '#f1ebd9'], ['#94794d', '#c0a16b', '#dec58f'], ['#868c81', '#aeb4a6', '#d3d7c9']].map(inks);
const POLE = inks(['#4d3823', '#80603a', '#a68353']);
const SACK = inks(['#7d6a49', '#a89068', '#cbb58a']);
const ASH = inks(['#3a3432', '#5b5450']);
const IRON = inks(['#23242a', '#4b4e58']);

/** Canvas over a ridge pole, its open end towards us. */
export function tent(g: Pix, x: number, y: number, many: boolean, id: number, season: number) {
  const half = many ? 16 : 12, tall = many ? 18 : 14, back = many ? 9 : 7;
  const c = CLOTH[Math.floor(hash2(id + 1, 121) * CLOTH.length)];
  g.shadeOval(x + 5, y, half + 3, 4, 0.72);
  for (const d of [-1, 1]) for (let k = 0; k < 5; k++) g.set(x + d * (half + k), y - 4 + k, k === 4 ? POLE[2] : c[0]); // guy ropes and pegs
  for (let i = -half; i <= half; i++) {
    const X = x + i, front = y - Math.round(tall * (1 - Math.abs(i) / (half + 1))), lit = i <= 0;
    for (let j = front - back; j <= front; j++) {
      const seam = (j - front + back) % 5 === 4;
      const white = season === 3 && j < front - back * 0.35 + (speck(X, j) - 0.5) * 3;
      g.set(X, j, white ? SNOW[lit ? 3 : 2] : j === front ? c[2] : seam ? c[0] : lit ? c[speck(X, j) < 0.25 ? 1 : 2] : c[speck(X, j) < 0.3 ? 0 : 1]);
    }
    g.set(X, front - back - 1, LINE);
    for (let j = front + 1; j <= y; j++) {
      const gap = (half * 0.55) * (1 - (y - j) / (tall * 0.86)); // the flaps are tied back
      g.set(X, j, Math.abs(i) < gap ? LINE : Math.abs(i) < gap + 1 ? c[2] : lit ? c[1] : c[0]);
    }
    if (Math.abs(i) === half) g.rect(X, front - back, 1, back + 1 + y - front, LINE);
  }
  g.rect(x, y - tall - back - 3, 1, 3, POLE[2]);
  g.rect(x, y - tall + 1, 1, tall, POLE[1]);
}

/** Everything they own, set down on the grass: a chest, sacks, a roll of bedding, a barrel. x, y: the lower left corner. */
export function bundles(g: Pix, x: number, y: number, n: number, id: number, season: number) {
  const top = season === 3 ? SNOW[3] : 0;
  for (let k = 0; k < n; k++) {
    const what = Math.floor(hash2(id * 5 + k, 122) * 4), a = x + k * 8 + (k & 1), b = y - (k & 1) * 2;
    g.shadeRect(a + 1, b, 8, 2, 0.74);
    if (what === 0) { // a chest with iron bands
      g.rect(a, b - 5, 8, 6, WALL.wood[1]); g.rect(a, b - 6, 8, 2, WALL.wood[2]); g.rect(a, b, 8, 1, WALL.wood[0]);
      for (const i of [1, 6]) g.rect(a + i, b - 6, 1, 7, IRON[1]);
      g.set(a + 4, b - 4, NEW[2]);
    } else if (what === 1) { // two sacks, tied at the neck
      for (const [i, j, h] of [[0, 0, 6], [4, -1, 5]]) { g.rect(a + i, b + j - h + 1, 4, h, SACK[1]); g.rect(a + i, b + j - h + 1, 1, h, SACK[2]); g.rect(a + i + 3, b + j - h + 2, 1, h - 1, SACK[0]); g.rect(a + i + 1, b + j - h - 1, 2, 2, SACK[2]); }
    } else if (what === 2) { // bedding, rolled and corded
      const r = [inks(['#6d3634', '#9a4f48', '#bf7565']), inks(['#35506f', '#4d709a', '#7d9cbf']), inks(['#446045', '#64875f', '#8fae82'])][Math.floor(hash2(id + k, 123) * 3)];
      g.rect(a, b - 4, 8, 5, r[1]); g.rect(a, b - 4, 8, 1, r[2]); g.rect(a, b, 8, 1, r[0]);
      for (const i of [2, 5]) g.rect(a + i, b - 4, 1, 5, SACK[2]);
    } else { // a barrel
      g.rect(a + 1, b - 7, 6, 8, WALL.wood[1]); g.rect(a + 1, b - 7, 1, 8, WALL.wood[2]); g.rect(a + 6, b - 7, 1, 8, WALL.wood[0]);
      for (const j of [-5, -1]) g.rect(a + 1, b + j, 6, 1, IRON[1]);
    }
    if (top) g.rect(a + 1, b - (what === 0 ? 7 : what === 1 ? 6 : what === 2 ? 5 : 8), 5, 1, top);
  }
}

/** A ring of stones with ash in it, and a pot hung over it from three poles. The flames are laid on by render.ts, while somebody is there to feed them. */
export function hearth(g: Pix, x: number, y: number) {
  for (let j = -3; j <= 3; j++) for (let i = -6; i <= 6; i++) {
    const d = (i * i) / 36 + (j * j) / 9;
    if (d <= 1) g.set(x + i, y + j, d > 0.55 ? WALL.stone[(i + j + 20) % 3] : ASH[speck(x + i, y + j) < 0.4 ? 1 : 0]);
  }
  g.rect(x - 3, y + 1, 7, 1, WALL.wood[0]);
}
/** The pot and its poles, in front of the flames. */
export const POT = (() => {
  const g = new Pix(15, 18);
  for (let k = 0; k <= 14; k++) { g.set(7 - Math.round(k * 0.45), 1 + k, POLE[2]); g.set(7 + Math.round(k * 0.45), 1 + k, POLE[0]); }
  g.rect(7, 0, 1, 2, POLE[1]);
  g.rect(7, 2, 1, 5, IRON[1]);
  g.rect(5, 7, 5, 4, IRON[0]);
  g.rect(5, 7, 5, 1, IRON[1]);
  g.set(5, 8, IRON[1]);
  g.rect(6, 11, 3, 1, IRON[0]);
  return g;
})();

const FLAME = [
  ['...y...', '..yy...', '..yyo..', '.oywyo.', '.oywwo.', 'roywyor', '.roooor'],
  ['....y..', '...yy..', '.y.yyo.', '.oyywo.', 'oyywwo.', 'roywyor', 'roooor.'],
  ['..y....', '..yy.y.', '.oyyy..', '.oywyo.', '.owwyoo', 'royywor', '.roooor'],
];
const GLOW: Record<string, string> = { y: '#ffd35c', w: '#fff3c0', o: '#f08a34', r: '#c8452b' };
/** One flicker of the fire: rows of coloured squares, from its foot up. */
export function flames(at: number, put: (x: number, y: number, c: string) => void) {
  const f = FLAME[at % FLAME.length];
  f.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] !== '.') put(i - 3, j - 6, GLOW[row[i]]); });
}

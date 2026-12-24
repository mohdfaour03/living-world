// Boats: under sail on the island map, moored or drawn up in a town, and on the stocks at the workshop that is making one.
// Whose they are and where they go is the simulation's business; which bank they lie at is made up here, for the eye.
import { hash2 } from '../sim/rng.ts';
import { Pix, inks } from './pix.ts';
import { BEAM, LINE, NEW, S, SNOW, WALL } from './looks.ts';

const TAR = inks(['#2c211d', '#4a372c', '#6d5341', '#8f7257']); // planks under tar, dark to light
const SAIL = [['#b9ab8c', '#ddd0b1', '#f3ead2'], ['#8d4a36', '#b5654a', '#cf8768'], ['#7f8a86', '#a9b4ad', '#d0d8d0']].map(inks);
const ROPE = inks(['#8d7a58', '#c9b78d']);

const sails = new Map<string, HTMLCanvasElement>();
/** A small open boat with one square sail, side on. `left`: which way she heads; `load`: what lies amidships. */
export function sailing(k: number, left: boolean, load: '' | 'food' | 'goods' | 'folk'): HTMLCanvasElement {
  const key = `${k % 3}/${left ? 1 : 0}/${load}`;
  let cv = sails.get(key);
  if (cv) return cv;
  const g = new Pix(19, 19), c = SAIL[k % 3];
  g.rect(9, 1, 1, 13, BEAM);
  g.rect(4, 2, 11, 1, TAR[2]);
  for (let y = 3; y < 11; y++) { const fat = y < 5 ? 0 : 1; for (let x = 4; x < 15 + fat; x++) g.set(x, y, x < 7 ? c[2] : x > 12 ? c[0] : (y & 3) === 3 ? c[1] : c[x < 10 ? 2 : 1]); }
  for (let j = 0; j < 4; j++) { const a = 1 + (j > 1 ? j - 1 : 0), w = 17 - (j > 1 ? (j - 1) * 2 : 0); g.rect(a, 13 + j, w, 1, TAR[j === 0 ? 3 : j === 3 ? 0 : 2 - (j >> 1)]); }
  g.set(18, 12, TAR[3]); g.set(18, 11, TAR[2]); g.set(0, 12, TAR[2]); // stem and stern
  if (load === 'folk') for (const x of [3, 6, 12]) { g.set(x, 11, inks(['#e6b98f'])[0]); g.set(x, 12, inks(['#5f7fa3'])[0]); }
  else if (load) { g.rect(11, 11, 5, 2, load === 'food' ? inks(['#e3bd4b'])[0] : inks(['#b48a5c'])[0]); g.rect(11, 12, 5, 1, load === 'food' ? inks(['#a5822c'])[0] : inks(['#80603a'])[0]); }
  g.set(3, 12, inks(['#5f7fa3'])[0]); g.set(3, 11, inks(['#e6b98f'])[0]); // whoever steers
  if (left) { const m = new Pix(19, 19); for (let y = 0; y < 19; y++) for (let x = 0; x < 19; x++) m.buf[y * 19 + 18 - x] = g.buf[y * 19 + x]; cv = m.canvas(); } else cv = g.canvas();
  sails.set(key, cv);
  return cv;
}

/** A boat from above and a little behind, lying up and down the stream with her bow away from us. x, y: the middle of her stern. */
export function moored(g: Pix, x: number, y: number, k: number, season: number, ashore: boolean) {
  const n = 31;
  if (ashore) g.shadeOval(x + 3, y - 14, 7, 16, 0.75);
  else for (let j = 2; j < n; j++) g.shade(x + 6, y - j, 0.75);
  for (let j = 0; j < n; j++) {
    const w = j < 2 ? 3 : j > n - 9 ? Math.max(0, Math.round(5 * Math.sqrt((n - 1 - j) / 9))) : 5; // half her width there
    for (let i = -w; i <= w; i++) {
      const rim = Math.abs(i) === w || j === 0;
      const inside = j < 3 ? TAR[1] : (j + 1) % 5 === 0 && Math.abs(i) < w ? NEW[1] : i < 0 ? TAR[0] : TAR[1]; // thwarts across the bottom boards
      g.set(x + i, y - j, rim ? (i < 0 ? TAR[3] : TAR[2]) : season === 3 && ashore && hash2(j * 9 + i + 40, k + 5) < 0.6 ? SNOW[2] : inside);
    }
  }
  for (let i = -2; i <= 2; i++) g.set(x + i, y + 1, TAR[0]); // the transom, towards us
  // the yard with its sail rolled round it, laid along the thwarts, and a pair of oars
  const c = SAIL[k % 3];
  g.rect(x - 1, y - 24, 2, 21, c[1]);
  g.rect(x - 1, y - 24, 1, 21, c[2]);
  for (let j = 0; j < 5; j++) g.rect(x - 1, y - 21 + j * 4, 2, 1, ROPE[0]);
  g.rect(x + 3, y - 16, 1, 12, WALL.wood[2]);
  if (ashore) for (const j of [5, 21]) { g.rect(x - 7, y - j, 2, 2, WALL.wood[1]); g.rect(x + 6, y - j, 2, 2, WALL.wood[0]); } // chocks
}

/** A few planks on piles, from the bank at x out over the water to the left. */
export function jetty(g: Pix, x: number, y: number, long: number, season: number) {
  g.shadeRect(x - long, y + 5, long, 3, 0.72);
  for (let i = -long; i < 5; i++) {
    const seam = (i + 60) % 4 === 0;
    for (let j = -2; j < 4; j++) g.set(x + i, y + j, season === 3 && j < 2 && hash2(i + 80, j + 9) < 0.7 ? SNOW[2] : seam ? WALL.wood[0] : j === -2 ? NEW[2] : hash2(i * 3 + 200, j + 7) < 0.3 ? WALL.wood[1] : WALL.wood[2]);
    g.set(x + i, y + 4, WALL.wood[0]);
  }
  for (const a of [-long, -long + 9]) for (const j of [-5, 3]) { g.rect(x + a, y + j, 2, 5, BEAM); g.rect(x + a, y + j, 2, 1, WALL.wood[2]); }
}

/** On the stocks: keel and stem, then ribs, then planked up from the keel, then tarred. x, y: the foot of the props at the left. */
export function stocks(g: Pix, x: number, y: number, step: number) {
  const L = 30;
  g.shadeRect(x + 2, y - 1, L, 3, 0.74);
  for (const a of [5, 14, 23]) { g.rect(x + a, y - 3, 3, 4, WALL.wood[0]); g.rect(x + a, y - 3, 3, 1, WALL.wood[2]); } // blocks under the keel
  const wood = step > 2 ? TAR.slice(1) : NEW;
  g.rect(x + 3, y - 4, L - 6, 1, wood[1]);
  const top = (i: number) => 8 + Math.round(((Math.abs(i - (L - 1) / 2) / (L / 2)) ** 2) * 5); // the sheer: higher at the ends
  const low = (i: number) => Math.round(((Math.abs(i - (L - 1) / 2) / (L / 2)) ** 4) * 6);
  for (const [i, d] of [[1, 1], [L - 2, -1]]) for (let j = low(i); j < top(i) + 2; j++) { g.set(x + i, y - 4 - j, wood[2]); g.set(x + i + d, y - 4 - j, wood[0]); }
  if (step > 0) for (let i = 4; i < L - 3; i += 4) for (let j = 0; j < top(i); j++) if (j >= low(i)) g.set(x + i, y - 4 - j, NEW[j & 1 ? 1 : 2]);
  const planks = step < 2 ? 0 : step === 2 ? 0.55 : 1;
  if (planks) for (let i = 2; i < L - 2; i++) for (let j = low(i); j < top(i) * planks; j++) g.set(x + i, y - 4 - j, j % 3 === 2 ? wood[0] : j > top(i) - 2 ? wood[2] : wood[1]);
  if (step < 3) for (const a of [9, 21]) for (let k = 0; k < 7; k++) g.set(x + a + (a > 12 ? k >> 1 : -(k >> 1)), y - 6 + k, WALL.wood[k & 1]); // shores that hold her upright
  g.set(x + 1, y - 18 + (step < 3 ? 1 : 0), LINE);
}

/** Where boats lie: a stretch of bank near the road over the river, on the side of the square. In tiles: the last tile of water in each row, going down the stream. */
export function quay(tile: (x: number, y: number) => number, w: number, h: number, cx: number, cy: number, water: number, land: (t: number) => boolean): { y: number; edge: number[] } | null {
  const edge = (y: number) => { for (let x = cx - 1; x > 1; x--) if (tile(x, y) === water) return tile(x - 1, y) === water && land(tile(x + 1, y)) && land(tile(x + 2, y)) ? x : -1; return -1; };
  const ROWS = 9;
  let best: { y: number; edge: number[] } | null = null, bd = Infinity;
  for (let y = 3; y < h - ROWS - 3; y++) {
    const d = Math.min(Math.abs(y - cy - 2), Math.abs(y + ROWS + 1 - cy));
    if (d >= bd || (y <= cy + 1 && y + ROWS >= cy)) continue; // clear of the bridge
    const e: number[] = [];
    for (let k = 0; k < ROWS; k++) { const x = edge(y + k); if (x < 0) break; e.push(x); }
    if (e.length === ROWS) { best = { y, edge: e }; bd = d; }
  }
  return best && w > 0 ? best : null;
}
export { S };

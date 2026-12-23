// A small pixel buffer to paint into, and the few brushes every picture here is made with.
import { hash2 } from '../sim/rng.ts';

/** '#rrggbb' to the byte order canvas image data uses. */
export const ink = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};
export const inks = (a: string[]) => a.map(ink);

const N = 128;
/** Smooth noise that repeats every 128 pixels, 0 to 1, with `cells` bumps across. */
function noise(cells: number, seed: number): Float32Array {
  const out = new Float32Array(N * N);
  const s = (t: number) => t * t * (3 - 2 * t);
  const v = (x: number, y: number) => hash2((y % cells) * cells + (x % cells) + 1, seed);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const fx = (x / N) * cells;
      const fy = (y / N) * cells;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const tx = s(fx - ix);
      const ty = s(fy - iy);
      const a = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * tx;
      const b = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * tx;
      out[y * N + x] = a + (b - a) * ty;
    }
  return out;
}
const at = (x: number, y: number) => ((y & 127) << 7) | (x & 127);
const coarse = noise(4, 71);
const mid = noise(11, 72);
const warpX = noise(16, 73);
const warpY = noise(16, 74);
const grain = new Float32Array(N * N).map((_, i) => hash2(i + 1, 75));
/** Large soft patches. Two scales that do not line up, so the repeat does not show. */
export const patch = (x: number, y: number) => coarse[at(x >> 2, y >> 2)] * 0.5 + mid[at(x >> 1, y >> 1)] * 0.3 + mid[at(y, x)] * 0.2;
export const speck = (x: number, y: number) => grain[at(x + (y >> 7) * 37, y + (x >> 7) * 53)];
/** Nudges a boundary by a few pixels, which is what makes edges look grown and not ruled. */
export const wobbleX = (x: number, y: number) => (warpX[at(x, y)] - 0.5) * 2;
export const wobbleY = (x: number, y: number) => (warpY[at(x, y)] - 0.5) * 2;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Pick from a ramp of tones, dithering between neighbours. */
export function tone(ramp: number[], v: number, x: number, y: number): number {
  const f = Math.max(0, Math.min(0.999, v)) * (ramp.length - 1);
  const i = Math.floor(f);
  return ramp[(f - i - 0.5) * 2.4 + 0.5 > BAYER[((y & 3) << 2) | (x & 3)] ? i + 1 : i]; // dither only near the change of tone
}

export class Pix {
  w: number;
  h: number;
  ox: number;
  oy: number;
  buf: Uint32Array;
  /** ox, oy: where (0, 0) lies inside the buffer. */
  constructor(w: number, h: number, ox = 0, oy = 0) {
    this.w = w;
    this.h = h;
    this.ox = ox;
    this.oy = oy;
    this.buf = new Uint32Array(w * h);
  }
  set(x: number, y: number, c: number) {
    x += this.ox;
    y += this.oy;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.buf[y * this.w + x] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: number) {
    const x0 = Math.max(0, x + this.ox);
    const x1 = Math.min(this.w, x + this.ox + w);
    const y1 = Math.min(this.h, y + this.oy + h);
    for (let j = Math.max(0, y + this.oy); j < y1; j++) if (x1 > x0) this.buf.fill(c, j * this.w + x0, j * this.w + x1);
  }
  /** Darken what is already there, leaning blue as shadows do. */
  shade(x: number, y: number, f: number) {
    x += this.ox;
    y += this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    const c = this.buf[i];
    if (!c) return;
    const r = (c & 255) * f;
    const g = ((c >> 8) & 255) * (f + 0.02);
    const b = Math.min(255, ((c >> 16) & 255) * (f + 0.1));
    this.buf[i] = (0xff000000 | (b << 16) | ((g & 255) << 8) | r) >>> 0;
  }
  shadeRect(x: number, y: number, w: number, h: number, f: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.shade(x + i, y + j, f);
  }
  shadeOval(cx: number, cy: number, rx: number, ry: number, f: number) {
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1) this.shade(cx + i, cy + j, f);
  }
  blit(s: Pix, x: number, y: number) {
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
      const c = s.buf[j * s.w + i];
      if (c) this.set(x + i, y + j, c);
    }
  }
  canvas(cv = document.createElement('canvas')): HTMLCanvasElement {
    cv.width = this.w;
    cv.height = this.h;
    cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(this.buf.buffer as ArrayBuffer), this.w, this.h), 0, 0);
    return cv;
  }
}

/** A leafy crown: overlapping balls of foliage, lit from the upper left, with a dark rim. */
export function crown(s: Pix, balls: [number, number, number][], ramp: number[], rim: number, seed: number) {
  const inside = (x: number, y: number) => balls.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    let best = -1;
    for (const [bx, by, r] of balls) {
      const dx = (x - bx) / r;
      const dy = (y - by) / r;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      best = Math.max(best, 0.52 - dx * 0.28 - dy * 0.42 - d * 0.16);
    }
    if (best < 0) continue;
    const edge = !inside(x, y + 1) || !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y - 1);
    const leaf = (hash2(x * 31 + y * 7 + 1, seed) - 0.5) * 0.3;
    s.set(x, y, edge && best < 0.62 ? rim : tone(ramp, best + leaf, x, y));
  }
}

export function pine(s: Pix, cx: number, top: number, height: number, half: number, ramp: number[], rim: number, snow: number[] | null, seed: number) {
  for (let j = 0; j < height; j++) {
    const t = j / height;
    const tier = (t * 3.2) % 1;
    const w = Math.max(0.5, half * (0.22 + t * 0.78) * (0.62 + tier * 0.38));
    for (let i = -Math.round(w); i <= Math.round(w); i++) {
      const edge = Math.abs(i) >= Math.round(w) || j === height - 1;
      const lit = 0.62 - (i / (w + 1)) * 0.42 - tier * 0.35 + (hash2(i * 13 + j * 57 + 400, seed) - 0.5) * 0.25;
      const white = snow && tier < 0.42 && i < w * 0.55;
      s.set(cx + i, top + j, white ? tone(snow, lit + 0.3, i + 64, j) : edge ? rim : tone(ramp, lit, i + 64, j));
    }
  }
}

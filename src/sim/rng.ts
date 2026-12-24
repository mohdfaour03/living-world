// Seeded random number generator (mulberry32). Same seed => same world, same lives.
// Until 24 December 2026 the state was never cut to 32 bits. It grew by 1.8 thousand million a throw, passed what a number holds
// exactly after 4,917,759 throws (a town's fifth year), and from then on lost its lowest bits one by one: from a town's 130th year or
// so throws were used twice, and after 600 million throws the same ones came round again every 8 million (docs/dice.md). The first
// 4.9 million throws are the same either way, so short worlds do not change. MENDED.dice off gives the old dice, for worlds that have
// to be had again to the last digit.
import { MENDED } from './mended.ts';
export class RNG {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  /** the generator's whole state, so a saved world can resume the exact same future */
  get state(): number {
    return this.s;
  }
  set state(v: number) {
    this.s = v;
  }
  next(): number {
    let t = MENDED.dice ? (this.s = (this.s + 0x6d2b79f5) | 0) : (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  /** integer in [a, b) */
  int(a: number, b: number): number {
    return a + Math.floor((b - a) * this.next());
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  normal(mean = 0, sd = 1): number {
    const u = Math.max(1e-9, this.next());
    const v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }
}

export function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** stable pseudo-random in [0,1) from two integers, no generator state used */
export function hash2(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

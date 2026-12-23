// The people, as sprites. Each one keeps the same face, hair and build for life; clothes follow what they can afford.
import type { Simulation } from '../sim/sim.ts';
import type { Person } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, ink } from './pix.ts';

export const SW = 16;
export const SH = 20;
export const FEET: [number, number] = [8, 18]; // where the sprite touches the ground

const SKIN = [['#f2d0ae', '#d3a17c'], ['#e5b78c', '#bd875f'], ['#c79065', '#9c6845'], ['#a06d48', '#774c31'], ['#7a5035', '#573522']];
const HAIR = ['#2a2023', '#4c3023', '#7a4d29', '#c79a49', '#9c4229', '#3a3f55'];
const POOR = ['#8a7358', '#7a6a5a', '#6f7358', '#8c6650', '#77707a'];
const PLAIN = ['#5f7fa3', '#7d9a5a', '#b06a4e', '#a98a48', '#6b8c8a', '#8a6b8f', '#b8875a'];
const FINE = ['#3f5fb0', '#a83f52', '#2f7f6a', '#7a479c', '#c28a2c', '#2f4f78'];

const darker = (hex: string, f: number) => {
  const m = hex.startsWith('#') ? [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)) : (hex.match(/\d+/g) ?? ['128', '128', '128']).map(Number);
  return (0xff000000 | (Math.min(255, Math.round(m[2] * (f + (f < 1 ? 0.06 : 0)))) << 16) | (Math.min(255, Math.round(m[1] * f)) << 8) | Math.min(255, Math.round(m[0] * f))) >>> 0;
};

/** What they would wear: rags to finery. */
export function clothes(sim: Simulation, p: Person): string {
  const rich = p.money / Math.max(20, sim.median);
  const set = rich < 0.3 ? POOR : rich > 4 ? FINE : PLAIN;
  return set[Math.floor(hash2(p.key, 13) * set.length)];
}

const cache = new Map<string, HTMLCanvasElement>();
export type Pose = 'stand' | 'step1' | 'step2' | 'lie';

/** dir: 0 towards us, 1 away, 2 left, 3 right. */
export function sprite(p: Person, years: number, top: string, dir: number, pose: Pose, kit: string): HTMLCanvasElement {
  const sk = Math.floor(hash2(p.key, 11) * 5);
  const old = years > 62;
  const hr = old ? 9 : Math.floor(hash2(p.key, 12) * 6);
  const size = years < 5 ? 0 : years < 14 ? 1 : 2;
  const style = Math.floor(hash2(p.key, 14) * 3);
  const beard = p.sex === 'm' && years > 24 && hash2(p.key, 15) < 0.4;
  const key = `${sk}/${hr}/${size}/${style}/${p.sex}/${beard ? 1 : 0}/${old ? 1 : 0}/${top}/${dir}/${pose}/${kit}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 4000) cache.clear();

  const s = new Pix(SW, SH);
  const skin = ink(SKIN[sk][0]);
  const skinD = ink(SKIN[sk][1]);
  const hair = ink(old ? '#cfd0d2' : HAIR[hr]);
  const hairD = darker(old ? '#cfd0d2' : HAIR[hr], 0.72);
  const c = darker(top, 1);
  const cD = darker(top, 0.7);
  const cL = darker(top, 1.18);
  const leg = ink('#4b3f3c');
  const boot = ink('#2c2220');
  const eye = ink('#231a1c');
  const skirt = p.sex === 'f' && size === 2;
  const legs = size === 2 ? 3 : size === 1 ? 2 : 1;
  const body = size === 2 ? 6 : size === 1 ? 4 : 3;
  const bw = size === 2 ? 6 : size === 1 ? 5 : 4;
  const hw = size === 0 ? 5 : 6;
  const hh = 5;
  const side = dir > 1;
  const f = dir === 3 ? 1 : -1;
  const walk = pose === 'step1' ? 1 : pose === 'step2' ? -1 : 0;
  const bob = walk ? 1 : 0;
  const g = 17; // ground row
  const by = g - legs - body + 1 - bob; // top of the body
  const bx = 8 - (bw >> 1);
  // legs
  if (side) {
    s.rect(7 + (walk ? walk * 2 : 0) - (walk ? 0 : 0), g - legs + 1, 2, legs, leg);
    if (walk) s.rect(7 - walk * 2, g - legs + 1, 2, legs, leg);
    s.rect(7 + walk * 2 + (f > 0 ? 0 : -1), g, 3, 1, boot);
    if (walk) s.rect(7 - walk * 2, g, 2, 1, boot);
  } else {
    s.rect(bx + 1, g - legs + 1 - (walk > 0 ? 1 : 0), 2, legs, leg);
    s.rect(bx + bw - 3, g - legs + 1 - (walk < 0 ? 1 : 0), 2, legs, leg);
    s.rect(bx + 1, g - (walk > 0 ? 1 : 0), 2, 1, boot);
    s.rect(bx + bw - 3, g - (walk < 0 ? 1 : 0), 2, 1, boot);
  }
  // body
  const w = side ? bw - 1 : bw;
  const x = side ? 8 - (w >> 1) : bx;
  s.rect(x, by, w, body, c);
  s.rect(x, by, 1, body, cL);
  s.rect(x + w - 1, by, 1, body, cD);
  s.rect(x, by + body - 1, w, 1, cD);
  if (skirt) {
    s.rect(x - 1, by + body - 2, w + 2, 3, c);
    s.rect(x - 1, by + body, w + 2, 1, cD);
    s.rect(x + w, by + body - 2, 1, 3, cD);
    if (kit === 'apron') s.rect(x + 1, by + 2, w - 2, body - 1, ink('#e9e0cc'));
  } else {
    if (size === 2) s.rect(x, by + body - 2, w, 1, ink('#3b2a22'));
    if (kit === 'apron') s.rect(x + 1, by + 2, w - 2, body - 1, ink('#a5835c'));
  }
  // arms
  if (size === 2) {
    const sw = walk;
    if (side) { s.rect(7 + sw, by + 1, 2, 4, cD); s.set(7 + sw, by + 5, skin); }
    else {
      s.rect(x - 1, by + 1 + (sw > 0 ? 1 : 0), 1, 3, cL);
      s.set(x - 1, by + 4 + (sw > 0 ? 1 : 0), skin);
      s.rect(x + w, by + 1 + (sw < 0 ? 1 : 0), 1, 3, cD);
      s.set(x + w, by + 4 + (sw < 0 ? 1 : 0), skinD);
    }
  }
  // head
  const hx = 8 - (hw >> 1);
  const hy = by - hh;
  s.rect(hx, hy, hw, hh, skin);
  s.rect(hx + (f > 0 && side ? 0 : hw - 1), hy + 1, 1, hh - 1, skinD);
  if (dir === 1) s.rect(hx, hy - 1, hw, hh, hair);
  else if (side) {
    s.rect(hx, hy - 1, hw, 2, hair);
    s.rect(f > 0 ? hx : hx + hw - 3, hy, 3, hh - 1, hair);
    s.set(f > 0 ? hx + hw - 2 : hx + 1, hy + 2, eye);
  } else {
    s.rect(hx, hy - 1, hw, 2, hair);
    s.set(hx, hy + 1, hair);
    s.set(hx + hw - 1, hy + 1, hairD);
    s.set(hx + 1, hy + 2, eye);
    s.set(hx + hw - 2, hy + 2, eye);
    if (beard) { s.rect(hx + 1, hy + 4, hw - 2, 1, hair); s.set(hx, hy + 3, hair); s.set(hx + hw - 1, hy + 3, hairD); }
  }
  s.rect(hx + 1, hy - 1, hw - 2, 1, hair);
  s.set(hx + hw - 1, hy - 1, hairD);
  if (p.sex === 'f' && size > 0) {
    const len = style === 0 ? 5 : 3;
    if (dir === 0) { s.rect(hx - 1, hy, 1, len, hair); s.rect(hx + hw, hy, 1, len, hairD); }
    else if (dir === 1) s.rect(hx, hy + hh - 1, hw, style === 0 ? 3 : 1, hairD);
    else s.rect(f > 0 ? hx - 1 : hx + hw, hy, 1, len + 1, hairD);
    if (style === 2) s.rect(7, hy - 3, 3, 2, hair);
  }
  if (kit === 'straw') {
    s.rect(hx - 1, hy, hw + 2, 1, ink('#c99f47'));
    s.rect(hx + 1, hy - 2, hw - 2, 2, ink('#e6c56c'));
    if (size === 2) { const tx = side ? 8 + f * 4 : x + w + 1; s.rect(tx, by - 2, 1, 12, ink('#7a5838')); s.rect(tx - 1, by - 3, 3, 1, ink('#aab0b8')); }
  } else if (kit === 'chain') { s.rect(x, by, w, 1, ink('#f0c94f')); s.set(8, by + 1, ink('#f0c94f')); s.rect(hx, hy - 3, hw, 2, ink('#5a2438')); }
  else if (kit === 'basket') { s.rect(x + w, by + 3, 3, 3, ink('#a97c43')); s.rect(x + w, by + 3, 3, 1, ink('#7fae4a')); }
  else if (kit === 'sign') { s.rect(x + w, by - 7, 1, 11, ink('#7a5838')); s.rect(x + w - 3, by - 10, 7, 4, ink('#efe6cf')); s.rect(x + w - 2, by - 9, 5, 1, ink('#c8473f')); }
  if (old && size === 2 && kit !== 'straw') { const tx = side ? 8 + f * 4 : x + w + 1; s.rect(tx, by + 3, 1, g - by - 2, ink('#6b4b2f')); }

  let out = s;
  if (pose === 'lie') { // turned on their side, for bed
    out = new Pix(SW, SH);
    for (let j = 0; j < 8; j++) for (let i = 0; i < SW; i++) { const v = s.buf[(hy - 1 + j) * SW + i]; if (v && j < 6) out.set(i, 8 + j, v); }
  }
  // a dark outline, so they stand out from any ground
  const line = 0xe6201619;
  const src = out.buf.slice();
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
    if (src[j * SW + i]) continue;
    if ((i > 0 && src[j * SW + i - 1]) || (i < SW - 1 && src[j * SW + i + 1]) || (j > 0 && src[(j - 1) * SW + i]) || (j < SH - 1 && src[(j + 1) * SW + i])) out.buf[j * SW + i] = line;
  }
  const cv = out.canvas();
  cache.set(key, cv);
  return cv;
}

/** What they carry or wear for what they are doing. */
export function kitOf(sim: Simulation, p: Person): string {
  if (p.id === sim.mayor) return 'chain';
  if (p.act.kind === 'protest') return 'sign';
  if (p.act.kind === 'shop') return 'basket';
  const job = p.jobId >= 0 ? sim.world.buildings[p.jobId]?.type : '';
  if (p.act.kind === 'harvest') return 'straw';
  if (p.act.kind === 'work') return job === 'farm' ? 'straw' : job === 'workshop' || job === 'tavern' || job === 'market' ? 'apron' : '';
  return '';
}

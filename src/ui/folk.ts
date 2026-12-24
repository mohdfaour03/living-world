// The people, as sprites. Each one keeps the same face, hair and build for life; clothes follow what they can afford.
import type { Simulation } from '../sim/sim.ts';
import type { Person } from '../sim/types.ts';
import { fetching, grinding } from './given.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, ink } from './pix.ts';

export const SW = 16;
export const SH = 20;
const REACH = 8; // extra room on every side for a raised tool or a load on the shoulder
/** Where a sprite touches the ground. Those with something in hand are larger; the feet stay in the same place in either. */
export const feet = (cv: { width: number; height: number }): [number, number] => (cv.width > SW ? [8 + REACH, 18 + REACH] : [8, 18]);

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

const HAFT = ink('#a07446');
const IRON = [ink('#6f7680'), ink('#c3cad2')];
const WOOD = [ink('#8d6338'), ink('#d3a566'), ink('#e8c78c')];
const stick = (s: Pix, x0: number, y0: number, x1: number, y1: number, c: number) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let k = 0; k <= n; k++) s.set(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), c);
};

const SACK = [ink('#8d7a58'), ink('#c2ae88'), ink('#e0d2b0')], CLOTH_ARM = ink('#6b5a48'), HAND = ink('#d3a17c');
const POLE = [ink('#d9b06a'), ink('#b98a48')]; // a fresh pole
/** Both arms and a tool, at the top or the bottom of the stroke. face: -1 left, 1 right, 0 towards us, 2 away. */
function stroke(s: Pix, tool: string, up: boolean, face: number, x: number, by: number, w: number, c: number, cD: number, skin: number) {
  if (tool === 'saw') { // two hands on the handle, to and fro across the log
    const d = up ? -2 : 2;
    s.rect(x - 1, by + 1, 1, 3, c);
    s.rect(x + w, by + 1, 1, 3, cD);
    s.rect(x + 1 + d, by + 4, 4, 1, skin);
    s.rect(x - 4 + d, by + 5, 14, 1, IRON[1]);
    for (let k = 0; k < 14; k += 2) s.set(x - 4 + d + k, by + 6, IRON[0]);
    s.rect(x + 1 + d, by + 5, 2, 1, HAFT);
    return;
  }
  if (tool === 'pole') { // pushing a wall upright from below, both arms up
    const d = up ? -2 : 0;
    s.rect(x - 1, by - 2 + d, 1, 4, c); s.set(x - 1, by - 3 + d, skin);
    s.rect(x + w, by - 2 + d, 1, 4, cD); s.set(x + w, by - 3 + d, skin);
    for (let k = 0; k < 13; k++) s.rect(x + (w >> 1) + (k >> 2), by - 4 + d - k, 2, 1, POLE[k & 3 ? 0 : 1]);
    return;
  }
  if (tool === 'quern') { // round and round with the upper stone, kneeling over it
    const d = up ? -2 : 2;
    s.rect(3, 15, 11, 2, ink('#868689')); s.rect(4, 14, 9, 1, ink('#a5a39e')); s.rect(3, 17, 11, 1, ink('#63646c')); s.rect(8 + d, 11, 1, 3, HAFT);
    stick(s, x, by + 2, 8 + d, 11, c); stick(s, x + w - 1, by + 2, 8 + d, 11, cD); s.set(8 + d, 10, skin);
    return;
  }
  if (tool === 'stick' && (face === 0 || face === 2)) face = 1;
  if (face === 0 || face === 2) { // hammering at something behind them, or in front of us
    const a = x + w; // the right arm does the work
    s.rect(x - 1, by + (face ? 0 : 1), 1, 3, c);
    s.set(x - 1, by + (face ? -1 : 4), skin);
    if (up) { s.rect(a, by - 2, 1, 4, cD); s.set(a, by - 3, skin); stick(s, a, by - 4, a + 1, by - 8, HAFT); s.rect(a - 1, by - 9, 4, 2, IRON[1]); s.rect(a - 1, by - 8, 4, 1, IRON[0]); }
    else { s.rect(a, by, 1, 2, cD); s.set(a, by - 1, skin); stick(s, a, by - 2, a - 2, by - 5, HAFT); s.rect(a - 4, by - 7, 2, 3, IRON[1]); s.set(a - 4, by - 5, IRON[0]); }
    return;
  }
  const f = face, hx = 8 + f * (up ? 3 : 4), hy = by + (up ? -1 : 4);
  stick(s, 8, by + 1, hx, hy, cD);
  stick(s, 8, by + 2, hx, hy + 1, cD);
  s.set(hx, hy, skin);
  s.set(hx - f, hy, skin);
  // the end of the tool: over the shoulder at the top, on the ground or on the work at the bottom
  const [ex, ey] = tool === 'hoe' || tool === 'spade' || tool === 'stick' ? (up ? [8 + f * 7, by - 5] : [8 + f * 9, 16]) : tool === 'scythe' ? (up ? [8 + f * 9, 14] : [8 + f * 5, 16]) : up ? [8 - f * 2, by - 8] : [8 + f * 8, by + 5];
  stick(s, hx - f * (tool === 'hoe' || tool === 'spade' ? 3 : 0), hy + (tool === 'hoe' || tool === 'spade' ? -2 : 0), ex, ey, HAFT);
  if (tool === 'stick') s.set(ex, ey, HAFT); // all there is, where no iron is to be had
  else if (tool === 'hoe') { s.rect(Math.min(ex, ex - f * 2), ey, 3, 1, IRON[1]); s.set(ex - f * 2, ey + 1, IRON[0]); }
  else if (tool === 'spade') { s.rect(ex - 1, ey - 1, 3, 3, IRON[1]); s.rect(ex - 1, ey + 1, 3, 1, IRON[0]); }
  else if (tool === 'scythe') { stick(s, ex, ey + 1, ex + f * (up ? 5 : -7), ey + (up ? 2 : 1), IRON[1]); }
  else if (tool === 'axe') { s.rect(ex - (f > 0 ? 0 : 2), ey, 3, 3, IRON[1]); s.rect(ex - (f > 0 ? 0 : 2), ey + 2, 3, 1, IRON[0]); }
  else { s.rect(ex - 1, ey - 1, 3, 2, IRON[1]); s.rect(ex - 1, ey, 3, 1, IRON[0]); }
}

/** What is on the shoulder or in the hand of someone who walks with it. */
function carry(s: Pix, load: string, face: number, by: number, x: number, w: number) {
  if (load === 'plank') { // across the shoulder, long enough to mind the corners
    const y = by - 1, a = face ? -3 : 2, n = face ? 22 : 12;
    s.rect(a, y, n, 2, WOOD[1]);
    s.rect(a, y, n, 1, WOOD[2]);
    s.rect(a, y + 1, n, 1, WOOD[0]);
  } else if (load === 'logs') { // firewood in a bundle, corded, on the shoulder
    const a = face ? 1 : x - 3, n = face ? 15 : w + 6;
    s.rect(a, by - 4, n, 5, ink('#5a3f2a'));
    s.rect(a, by - 4, n, 1, ink('#7a5838'));
    s.rect(a, by - 2, n, 1, ink('#3d2a1f'));
    for (const e of [a, a + n - 2]) for (const y of [by - 4, by - 1]) { s.rect(e, y, 2, 2, ink('#c79a63')); s.set(e, y, ink('#e8c78c')); }
    s.rect(a + 4, by - 4, 1, 5, ink('#c9b78d')); s.rect(a + n - 5, by - 4, 1, 5, ink('#c9b78d'));
  } else if (load === 'bucket') {
    const a = face ? 8 + face * 3 - 2 : x + w, y = by + 5;
    s.rect(a, y, 5, 5, WOOD[0]);
    s.rect(a, y, 5, 1, IRON[1]);
    s.rect(a + 1, y, 3, 1, ink('#8c633b'));
    s.rect(a, y + 3, 5, 1, IRON[0]);
    s.set(a + 2, y - 1, IRON[0]);
  } else if (load === 'hod') { // bricks on a board, up on the shoulder
    const a = face ? 8 - face * 2 - 3 : x + w - 3;
    s.rect(a, by - 4, 7, 3, ink('#935240'));
    s.rect(a, by - 4, 7, 1, ink('#b06d53'));
    s.rect(a + 2, by - 4, 1, 3, ink('#6c3a31'));
    s.rect(a - 1, by - 1, 9, 1, WOOD[1]);
    s.rect(a + 3, by, 1, 6, WOOD[0]);
  } else if (load === 'tool') { // an axe over the shoulder
    const f = face || 1;
    stick(s, 8 + f * 3, by + 3, 8 - f * 5, by - 4, HAFT);
    s.rect(8 - f * 5 - 1, by - 6, 3, 3, IRON[1]);
    s.rect(8 - f * 5 - 1, by - 4, 3, 1, IRON[0]);
  } else if (load === 'spear') {
    const a = x + w + 1;
    s.rect(a, by - 9, 1, 19, HAFT);
    s.rect(a, by - 11, 1, 3, IRON[1]);
  } else if (load === 'pack') { // everything they own, in a bundle
    const a = face ? 8 - face * 4 - 2 : x - 1;
    s.rect(a, by - 1, face ? 5 : w + 2, face ? 6 : 1, ink('#9a8460'));
    if (face) { s.rect(a, by - 1, 5, 1, ink('#c2ab80')); s.rect(a + 2, by - 1, 1, 6, ink('#6e5b3e')); }
  } else if (load === 'shafts' && face) stick(s, 8, by + 4, 8 - face * 3, by + 4, IRON[0]);
  else if (load === 'stilts') { // both hands on the plough
    for (const k of [1, 2]) { stick(s, 8, by + k, 8 + (face || 1) * 5, by + k + 1, CLOTH_ARM); s.set(8 + (face || 1) * 6, by + k + 1, HAND); }
  } else if (load === 'goad') { // a long stick to touch the oxen with
    const f = face || 1;
    stick(s, 8 + f * 2, by + 3, 8 + f * 10, by - 6, POLE[1]);
    s.set(8 + f * 3, by + 2, HAND);
  } else if (load === 'sack') { // corn to the mill, or flour home from it, across the shoulders
    const a = face ? 8 - face * 2 - 5 : x - 2, n = face ? 10 : w + 4;
    s.rect(a, by - 4, n, 5, SACK[1]);
    s.rect(a, by - 4, n, 1, SACK[2]);
    s.rect(a, by, n, 1, SACK[0]);
    s.rect(face > 0 ? a + n : a - 2, by - 3, 2, 2, SACK[2]);
  }
}

const cache = new Map<string, HTMLCanvasElement>();
/** up and down are the two halves of a stroke with whatever tool they hold. */
export type Pose = 'stand' | 'step1' | 'step2' | 'lie' | 'sit' | 'up' | 'down';
const LOADS = ['stilts', 'goad', 'sack', 'logs', 'plank', 'bucket', 'hod', 'tool', 'pack', 'shafts', 'spear'];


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

  const busy = pose === 'up' || pose === 'down';
  const pad = busy || LOADS.includes(kit) ? REACH : 0;
  const s = new Pix(SW + pad * 2, SH + pad * 2, pad, pad);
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
  const legs = pose === 'sit' ? 1 : size === 2 ? 3 : size === 1 ? 2 : 1;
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
  if (pose === 'sit') { // on the ground, feet out in front
    if (side) { s.rect(f > 0 ? 8 : 4, g, 5, 1, leg); s.rect(f > 0 ? 12 : 3, g - 1, 1, 2, boot); s.rect(7, g, 2, 1, leg); }
    else { s.rect(bx, g, bw, 1, leg); if (dir === 0) { s.rect(bx, g, 2, 1, boot); s.rect(bx + bw - 2, g, 2, 1, boot); } }
  } else if (side) {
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
  if (busy) stroke(s, kit, pose === 'up', side ? f : dir === 1 ? 2 : 0, x, by, w, c, cD, skin);
  else if (size === 2) {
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
  if (kit === 'straw' || kit === 'hoe' || kit === 'scythe' || kit === 'stick' || kit === 'stilts') {
    s.rect(hx - 1, hy, hw + 2, 1, ink('#c99f47'));
    s.rect(hx + 1, hy - 2, hw - 2, 2, ink('#e6c56c'));
    if (size === 2 && kit === 'straw') { const tx = side ? 8 + f * 4 : x + w + 1; s.rect(tx, by - 2, 1, 12, ink('#7a5838')); s.rect(tx - 1, by - 3, 3, 1, ink('#aab0b8')); }
  } else if (kit === 'chain') { s.rect(x, by, w, 1, ink('#f0c94f')); s.set(8, by + 1, ink('#f0c94f')); s.rect(hx, hy - 3, hw, 2, ink('#5a2438')); }
  else if (kit === 'basket') { s.rect(x + w, by + 3, 3, 3, ink('#a97c43')); s.rect(x + w, by + 3, 3, 1, ink('#7fae4a')); }
  else if (kit === 'sign') { s.rect(x + w, by - 7, 1, 11, ink('#7a5838')); s.rect(x + w - 3, by - 10, 7, 4, ink('#efe6cf')); s.rect(x + w - 2, by - 9, 5, 1, ink('#c8473f')); }
  if (busy && dir !== 1) stroke(s, kit, pose === 'up', side ? f : 0, x, by, w, c, cD, skin);
  else if (pad) carry(s, kit, side ? f : 0, by, x, w);
  if (old && size === 2 && !busy && kit !== 'straw') { const tx = side ? 8 + f * 4 : x + w + 1; s.rect(tx, by + 3, 1, g - by - 2, ink('#6b4b2f')); }

  let out = s;
  if (pose === 'lie') { // turned on their side, for bed
    out = new Pix(SW, SH);
    for (let j = 0; j < 8; j++) for (let i = 0; i < SW; i++) { const v = s.buf[(hy - 1 + j) * SW + i]; if (v && j < 6) out.set(i, 8 + j, v); }
  }
  // a dark outline, so they stand out from any ground
  const line = 0xe6201619;
  const src = out.buf.slice();
  const ow = out.w, oh = out.h;
  for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) {
    if (src[j * ow + i]) continue;
    if ((i > 0 && src[j * ow + i - 1]) || (i < ow - 1 && src[j * ow + i + 1]) || (j > 0 && src[(j - 1) * ow + i]) || (j < oh - 1 && src[(j + 1) * ow + i])) out.buf[j * ow + i] = line;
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
  const wood = fetching(p);
  if (wood) return wood.cart ? 'shafts' : wood.load ? 'logs' : 'tool'; // out with an axe, home with a bundle
  if (grinding(p)) return p.act.arrived || !p.pack ? '' : 'sack';
  const job = p.jobId >= 0 ? sim.world.buildings[p.jobId]?.type : '';
  if (p.act.kind === 'work') return job === 'farm' ? 'straw' : job === 'workshop' || job === 'tavern' || job === 'market' ? 'apron' : '';
  return '';
}

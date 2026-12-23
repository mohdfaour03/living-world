// Paints a town: the ground, the woods and the buildings, for one season. Nothing here moves and nothing
// here touches the simulation; render.ts lays people, light and weather over it.
import type { Simulation } from '../sim/sim.ts';
import type { Building } from '../sim/types.ts';
import { TILE } from '../sim/world.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, crown, ink, inks, patch, pine, speck, tone, wobbleX, wobbleY } from './pix.ts';

export const S = 16; // art pixels per tile
export const MARGIN = 22; // tiles of country painted beyond the edge of the map

export interface Painting {
  cv: HTMLCanvasElement;
  windows: Map<number, [number, number, number, number][]>; // lit at night: x, y, w, h
  chimneys: Map<number, [number, number]>;
  lamps: [number, number][];
  water: [number, number][]; // tiles of open water, for glints
}

// --- palette, by season: spring, summer, autumn, winter. Dark to light.
const GRASS = [
  ['#4c8548', '#5b964d', '#6fa856', '#87ba62'],
  ['#3d7643', '#4a8746', '#5d984c', '#76aa56'],
  ['#737b3e', '#858c45', '#99994f', '#b0a95c'],
  ['#b4c6d6', '#cbd9e4', '#e0e9f0', '#f2f7fa'],
].map(inks);
const DIRT = [['#8b6b4a', '#a3805a', '#b7946a', '#c9a97f'], ['#8b6b4a', '#a5825a', '#ba986c', '#cdae82'], ['#7f6144', '#987552', '#ad8961', '#bf9e76'], ['#9b9289', '#b2a89d', '#c6bdb2', '#dad4cb']].map(inks);
const WATER = [['#25527c', '#2e6893', '#3c80a9', '#5aa1c0'], ['#235079', '#2c6590', '#397ca6', '#559cbd'], ['#28506f', '#336583', '#437b96', '#6097ab'], ['#54809c', '#6f9ab3', '#93b8cb', '#bcd6e2']].map(inks);
const BANK = ['#5c4632', '#7a5f42'].map(ink);
const FOAM = ink('#bfe0e6');
const SOIL = [['#5f4630', '#735638', '#876744'], ['#6a5034', '#7e613f', '#92734c'], ['#8a6a3a', '#a17f46', '#b99553'], ['#b9c4cc', '#d2dbe1', '#e8eef2']].map(inks);
const SPROUT = [['#5c9a45', '#86bd5a'], ['#3f8040', '#64a24c'], ['#c9962f', '#efcd62'], ['#8f8064', '#a99a7c']].map(inks);
const COBBLE = [['#6f6a66', '#8c867e', '#a49d92', '#bbb4a6'], ['#6f6a66', '#8c867e', '#a49d92', '#bbb4a6'], ['#6b655f', '#878076', '#9e9789', '#b4ac9b'], ['#8f979f', '#aab3ba', '#c5cdd2', '#e2e8eb']].map(inks);
const SNOW = inks(['#a9bfd2', '#c9d8e4', '#e6eef4', '#fbfdfe']);

const LEAVES = [
  [['#2b6438', '#40803f', '#5d9d49', '#8fc05f'], ['#356e35', '#4f8c3f', '#74aa4c', '#a5c968'], ['#a14f74', '#c97798', '#e8a9bf', '#fbdbe4']],
  [['#1c4c33', '#2b663a', '#428345', '#6aa352'], ['#265634', '#38723a', '#548f45', '#7fae57'], ['#2a5a30', '#437a3a', '#639548', '#93b85e']],
  [['#7a2b25', '#a94629', '#d27433', '#efb054'], ['#7a5620', '#a57a2b', '#cfa43d', '#efd567'], ['#5b5a2a', '#7d7a35', '#a09a45', '#c5bb60']],
  [],
].map((s) => s.map(inks));
const RIM = [['#1d4730', '#244f2c', '#7c3a5a'], ['#133827', '#1a4029', '#1f4526'], ['#561d1e', '#5b3e18', '#41421f'], []].map((s) => s.map(ink));
const PINE = inks(['#17392f', '#1f4d3a', '#2d6645', '#4d8a5a']);
const PINERIM = ink('#102a26');
const BARK = inks(['#3d2a1f', '#5a3f2a', '#7a5838']);

const ROOF: Record<string, number[]> = Object.fromEntries(
  Object.entries({
    clay: ['#64282a', '#8c3b2f', '#b2563b', '#d58455'],
    slate: ['#333e57', '#475673', '#61738f', '#8a9ab0'],
    thatch: ['#6b5127', '#937334', '#bb9848', '#dbbf6c'],
    moss: ['#394c34', '#53683e', '#718547', '#98a665'],
    plum: ['#452a4a', '#623c5a', '#835571', '#a87a90'],
    barn: ['#4e2425', '#712f2b', '#944036', '#b8604b'],
    teal: ['#1f4a52', '#2f6870', '#478a8d', '#74b0ab'],
    royal: ['#2a3266', '#3d4888', '#5766a8', '#8291c6'],
  }).map(([k, v]) => [k, inks(v)]),
);
const WALL: Record<string, number[]> = Object.fromEntries(
  Object.entries({
    plaster: ['#a8967a', '#d9caa9', '#efe5cb'],
    white: ['#a3adb5', '#d6dcde', '#f1f4f2'],
    ochre: ['#a1773f', '#cda15a', '#e3c17f'],
    stone: ['#63646c', '#868689', '#a5a39e'],
    wood: ['#4f3626', '#735036', '#936d48'],
    brick: ['#6c3a31', '#935240', '#b06d53'],
    red: ['#5e2725', '#86382f', '#a64e3e'],
  }).map(([k, v]) => [k, inks(v)]),
);
const BEAM = ink('#4b3324');
const LINE = ink('#2a1d1c');
const GLASS = inks(['#2b3d55', '#3e5a78', '#86aec6']);
const DOOR = inks(['#3a2419', '#5e3b25', '#80553a']);
const SHUTTER = inks(['#3e6b5c', '#8a4238', '#3f5c86', '#7a6a3a']);
const FLOWER = inks(['#f3d95c', '#ef8fa8', '#ffffff', '#b895e8', '#ef6a55']);

const memo = new Map<string, Pix[]>();
/** A handful of different trees for the season, kinds side by side: broadleaf, then pines. */
function trees(season: number): Pix[] {
  const key = `t${season}`;
  const old = memo.get(key);
  if (old) return old;
  const out: Pix[] = [];
  for (let k = 0; k < 9; k++) {
    const s = new Pix(26, 32);
    const r = (n: number) => hash2(k * 17 + n, 90 + season);
    const big = k % 3 === 2 ? 0.76 : 1;
    s.rect(12, 21, 3, 9, BARK[1]);
    s.rect(12, 21, 1, 9, BARK[2]);
    s.rect(14, 21, 1, 9, BARK[0]);
    s.rect(11, 29, 5, 1, BARK[0]);
    if (season === 3) {
      const twig = (x: number, y: number, a: number, n: number, w: number) => {
        for (let i = 0; i < n; i++) {
          x += Math.cos(a);
          y += Math.sin(a);
          s.rect(Math.round(x), Math.round(y), w, 1, BARK[w > 1 ? 1 : 0]);
          s.set(Math.round(x), Math.round(y) - 1, SNOW[i % 3 ? 3 : 2]);
        }
        if (n > 3) for (const d of [-0.55, 0.5]) twig(x, y, a + d + (r(n + 9) - 0.5) * 0.3, Math.floor(n * 0.66), 1);
      };
      twig(13, 22, -1.57 + (r(1) - 0.5) * 0.3, 7, 2);
    } else {
      const set = LEAVES[season];
      const c = k === 1 && season === 0 ? 2 : k % 2;
      const pal = season === 2 ? k % 3 : c;
      const balls: [number, number, number][] = [[13, 13, 8.4 * big], [8 + r(1) * 2, 16, 5.8 * big], [18 - r(2) * 2, 16, 5.6 * big], [11 + r(3) * 4, 8 + r(4) * 2, 5.8 * big]];
      crown(s, balls, set[pal], RIM[season][pal], 200 + k);
    }
    out.push(s);
  }
  for (let k = 0; k < 4; k++) {
    const s = new Pix(22, 34);
    s.rect(10, 28, 3, 4, BARK[1]);
    s.rect(12, 28, 1, 4, BARK[0]);
    pine(s, 11, k % 2 ? 6 : 1, k % 2 ? 24 : 29, k % 2 ? 7 : 8.5, PINE, PINERIM, season === 3 ? SNOW : null, 300 + k);
    out.push(s);
  }
  memo.set(key, out);
  return out;
}
const shrub = (season: number, k: number): Pix => {
  const key = `b${season}`;
  let set = memo.get(key);
  if (!set) {
    set = [];
    for (let q = 0; q < 4; q++) {
      const s = new Pix(12, 10);
      const pal = season === 3 ? SNOW : LEAVES[season][q % 2];
      crown(s, [[6, 5.5, 4.2], [3.4, 6.4, 2.8], [8.6, 6.4, 2.8]], pal, season === 3 ? ink('#8fa7bb') : RIM[season][q % 2], 400 + q);
      if (season < 2 && q > 1) for (let f = 0; f < 4; f++) s.set(3 + f * 2, 4 + ((f * 3 + q) % 4), FLOWER[(q + f) % 5]);
      set.push(s);
    }
    memo.set(key, set);
  }
  return set[k & 3];
};

/** Which look a building has; the same building always gets the same one. */
function look(b: Building) {
  const h = (n: number) => hash2(b.id + 1, n);
  const pick = <T,>(a: T[], n: number) => a[Math.floor(h(n) * a.length)];
  switch (b.type) {
    case 'farm': return { roof: 'barn', wall: 'red', front: true, tex: 'plank' };
    case 'workshop': return { roof: 'slate', wall: pick(['stone', 'brick'], 5), front: false, tex: 'tile' };
    case 'tavern': return { roof: 'thatch', wall: 'plaster', front: false, tex: 'straw' };
    case 'townhall': return { roof: 'royal', wall: 'stone', front: false, tex: 'tile' };
    case 'school': return { roof: 'slate', wall: 'brick', front: false, tex: 'tile' };
    case 'clinic': return { roof: 'teal', wall: 'white', front: false, tex: 'tile' };
    default: {
      // where the world keeps track of how a house was built, its looks say so; otherwise they mean nothing
      if (b.made === 0) return { roof: pick(['thatch', 'thatch', 'moss'], 3), wall: pick(['ochre', 'wood', 'ochre'], 4), front: b.w <= 3 && h(6) < 0.4, tex: 'straw' };
      if (b.made === 1) return { roof: pick(['thatch', 'slate'], 3), wall: pick(['plaster', 'plaster', 'white'], 4), front: b.w <= 3 && h(6) < 0.4, tex: h(3) < 0.5 ? 'straw' : 'tile' };
      if (b.made === 2) return { roof: pick(['clay', 'clay', 'plum'], 3), wall: pick(['brick', 'brick', 'stone'], 4), front: b.w <= 3 && h(6) < 0.4, tex: 'tile' };
      const roof = pick(['clay', 'clay', 'slate', 'thatch', 'thatch', 'moss', 'plum'], 3);
      return { roof, wall: pick(['plaster', 'plaster', 'white', 'ochre', 'stone', 'brick', 'wood'], 4), front: b.w <= 3 && h(6) < 0.4, tex: roof === 'thatch' ? 'straw' : 'tile' };
    }
  }
}

const MOSS = inks(['#394c34', '#53683e', '#718547']);
const EARTH = inks(['#5f4630', '#735638', '#876744']);

/** What can be seen of a house's state from the street. The map is painted again only when this changes. */
export const shabby = (b: Building) => (b.ruin ? 4 : (b.wear ?? 0) > 0.8 ? 3 : (b.wear ?? 0) > 0.55 ? 2 : (b.wear ?? 0) > 0.3 ? 1 : 0);

/** Neglect, laid over a finished house: moss first, then gaps with the rafters showing, damp on the walls. */
function age(g: Pix, b: Building, season: number, under: Uint32Array) {
  const n = shabby(b);
  if (!n) return;
  const X = b.x * S, Y = b.y * S, w = b.w * S, foot = Y + b.h * S - 1, eave = foot - 11;
  const green = season === 3 ? SNOW : MOSS;
  const cut = [0, 0.31, 0.42, 0.47][n];
  for (let y = Y - 1; y < foot; y++) for (let x = X + 1; x < X + w - 1; x++) {
    if (under[(y + g.oy) * g.w + x + g.ox] === g.buf[(y + g.oy) * g.w + x + g.ox]) continue; // open air
    const v = patch(x * 9 + b.id * 31, y * 11 + b.id * 7);
    if (y >= eave) { if (v < cut + 0.05) g.shade(x, y, 0.76); }
    else if (n === 3 && v < cut - 0.07) g.set(x, y, (x - X) % 5 === 0 ? WALL.wood[1] : LINE);
    else if (v < cut) g.set(x, y, tone(green, 0.3 + speck(x, y) * 0.6, x, y));
  }
}

/** What is left when nobody saw to it: rotten posts and a mound, or stumps of wall and a chimney, going green. */
function ruin(g: Pix, b: Building, season: number) {
  const X = b.x * S, Y = b.y * S, w = b.w * S, h = b.h * S, foot = Y + h - 1;
  const n = (k: number) => hash2(k + b.id * 77 + 1, 91);
  const green = season === 3 ? SNOW : MOSS;
  for (let y = Y + 6; y < foot; y++) for (let x = X + 3; x < X + w - 3; x++) {
    const v = patch(x * 5 + b.id * 31, y * 7);
    const rim = Math.min(x - X - 3, X + w - 4 - x, y - Y - 6, foot - 1 - y);
    if (rim < 2 && speck(x, y) < 0.5) continue; // the edges have gone back to grass
    g.set(x, y, v > 0.46 ? tone(green, v + 0.1, x, y) : EARTH[speck(x, y) < 0.3 ? 0 : 1]);
  }
  const beams = (many: number) => {
    for (let k = 0; k < many; k++) {
      const x = X + 6 + Math.floor(n(k) * (w - 22)), y = Y + 9 + Math.floor(n(k + 9) * (h - 20)), d = n(k + 20) < 0.5 ? 1 : -1;
      for (let i = 0; i < 11; i++) { g.set(x + i, y + d * (i >> 2) + 3, WALL.wood[2]); g.set(x + i, y + d * (i >> 2) + 4, WALL.wood[0]); }
    }
  };
  if ((b.made ?? 1) === 0) { // posts in the ground leave only posts
    beams(4);
    for (const y of [Y + 9, foot]) for (let x = X + 3; x < X + w - 3; x += 7) {
      const tall = Math.floor(n(x - X + y) * 9) - 1;
      if (tall > 0) { g.rect(x, y - tall, 2, tall, WALL.wood[0]); g.set(x, y - tall, WALL.wood[2]); }
    }
    return;
  }
  const stone = b.made === 2 && look(b).wall === 'brick' ? WALL.brick : WALL.stone;
  const stump = (x: number, base: number, m: number) => {
    const tall = Math.max(1, Math.round(m * (0.25 + patch(x * 13 + b.id * 17, base * 3) * 1.1 - (n(x >> 2) < 0.25 ? 0.45 : 0))));
    for (let k = 0; k < tall; k++) g.set(x, base - k, k === tall - 1 ? stone[2] : k % 3 === 0 || (x + k) % 5 === 0 ? stone[0] : stone[1]);
    g.set(x, base - tall, season === 3 ? SNOW[3] : LINE);
  };
  const high = b.made === 2 ? 1 : 0.5;
  for (let x = X + 2; x < X + w - 2; x++) stump(x, Y + 7, 8 * high);
  g.rect(X + 5, Y - 3, 5, 11, WALL.brick[0]);
  g.rect(X + 5, Y - 3, 4, 11, WALL.brick[1]);
  g.rect(X + 5, Y - 3, 1, 11, WALL.brick[2]);
  beams(5);
  for (let x = X + 2; x < X + w - 2; x++) if (Math.abs(x - X - w / 2) > 3) stump(x, foot, 9 * high);
}

/** A house going up: posts and a floor, then a frame, then rafters, then a roof going on from one end. */
function rising(g: Pix, b: Building, season: number, out: Painting) {
  const X = b.x * S, Y = b.y * S, w = b.w * S, foot = Y + b.h * S - 1, eave = foot - 11;
  const step = Math.floor((1 - b.work!.left / b.work!.all) * 3.999);
  for (let y = Y + 5; y < foot; y++) for (let x = X + 2; x < X + w - 2; x++) g.set(x, y, tone(DIRT[season], 0.3 + speck(x, y) * 0.4, x, y));
  if (step === 3) {
    sound(g, b, season, { ...out, windows: new Map(), chimneys: new Map() });
    for (let x = X + (w >> 1); x < X + w; x++) for (let y = Y; y < eave; y++) g.set(x, y, (x - X) % 5 === 0 ? WALL.wood[2] : (x - X) % 5 === 1 ? WALL.wood[0] : LINE);
  } else {
    const tall = step === 0 ? 5 : 12;
    if (step === 2) for (let x = X + 2; x < X + w - 2; x += 5) { g.rect(x, Y - 1, 1, eave - Y + 2, WALL.wood[2]); g.rect(x + 1, Y - 1, 1, eave - Y + 2, WALL.wood[0]); }
    for (let x = X + 2; x < X + w - 1; x += 7) { g.rect(x, Y + 3 - (step ? 4 : 0), 2, step ? 9 : 5, BEAM); g.rect(x, foot - tall, 2, tall, BEAM); g.set(x, foot - tall, WALL.wood[2]); }
    if (step) for (const y of [Y - 1, eave - 1]) { g.rect(X + 2, y, w - 4, 1, WALL.wood[2]); g.rect(X + 2, y + 1, w - 4, 1, WALL.wood[0]); }
  }
  for (let k = 0; k < 3; k++) g.rect(X + w - 11, foot + 1 - k * 2, 10 - k * 2, 1, WALL.wood[k % 2 ? 1 : 2]); // planks waiting to be used
}

/** Poles and boards along the front while a house is mended or built anew. */
function scaffold(g: Pix, b: Building) {
  const X = b.x * S, Y = b.y * S, w = b.w * S, foot = Y + b.h * S;
  for (let x = X + 1; x < X + w; x += 10) g.rect(x, Y + 2, 1, foot - Y - 2, WALL.wood[2]);
  for (const y of [Y + 8, foot - 10]) { g.rect(X, y, w, 1, WALL.wood[2]); g.rect(X, y + 1, w, 1, WALL.wood[0]); }
}

export function building(g: Pix, b: Building, season: number, out: Painting) {
  if (b.work?.is === 'new') return rising(g, b, season, out);
  if (b.ruin) return ruin(g, b, season);
  const under = shabby(b) ? g.buf.slice() : null;
  sound(g, b, season, out);
  if (under) age(g, b, season, under);
  if (b.work) scaffold(g, b);
}

function sound(g: Pix, b: Building, season: number, out: Painting) {
  const X = b.x * S;
  const Y = b.y * S;
  const W = b.w * S;
  const H = b.h * S;
  const L = look(b);
  const roof = ROOF[L.roof];
  const wall = WALL[L.wall];
  const h = (n: number) => hash2(b.id + 1, n);
  const x0 = X + 2;
  const x1 = X + W - 2; // walls run x0..x1-1
  const wallH = b.type === 'house' ? 11 : 13;
  const foot = Y + H - 1;
  const eave = foot - wallH;
  const top = Y - (b.type === 'house' ? 2 : 5);
  const mid = (x0 + x1) >> 1;
  const winter = season === 3;

  // --- walls
  for (let y = eave - 1; y < foot; y++) for (let x = x0; x < x1; x++) {
    let c = wall[1];
    const r = foot - y;
    if (L.wall === 'brick') c = r % 3 === 0 || (x + (Math.floor(r / 3) % 2) * 3) % 6 === 0 ? wall[0] : speck(x, y) < 0.2 ? wall[2] : wall[1];
    else if (L.wall === 'stone') c = r % 4 === 0 || (x + (Math.floor(r / 4) % 2) * 4) % 7 === 0 ? wall[0] : speck(x >> 2, y >> 2) < 0.4 ? wall[2] : wall[1];
    else if (L.wall === 'wood' || L.wall === 'red') c = (x - x0) % 4 === 3 ? wall[0] : (x - x0) % 4 === 0 ? wall[2] : wall[1];
    else c = speck(x >> 1, y) < 0.12 ? wall[2] : wall[1];
    if (x >= x1 - 2) c = wall[0];
    g.set(x, y, c);
  }
  g.rect(x0, foot - 1, x1 - x0, 1, wall[0]);
  if (L.wall === 'plaster' || L.wall === 'ochre') {
    for (let x = x0; x < x1; x += Math.max(8, Math.floor((x1 - x0 - 1) / Math.max(2, b.w)))) g.rect(x, eave, 1, wallH, BEAM);
    g.rect(x1 - 1, eave, 1, wallH, BEAM);
    g.rect(x0, eave + 5, x1 - x0, 1, BEAM);
  }

  if (b.type === 'house' && b.made === 1) for (let x = x0; x < x1; x++) for (let k = 1; k < 4; k++) g.set(x, foot - k, k === 3 || (x + k * 3) % 6 === 0 ? WALL.stone[0] : WALL.stone[1]);

  // --- roof
  const paintRoof = (x: number, y: number, v: number, snowTo: number) => {
    let t = v;
    if (L.tex === 'tile') {
      const row = Math.floor((y - top) / 3);
      if ((y - top) % 3 === 2) t -= 0.24;
      else if ((x + (row % 2) * 2) % 4 === 0) t -= 0.13;
      if (hash2(((x + (row % 2) * 2) >> 2) * 37 + row * 101 + 5000, b.id + 7) < 0.09) t += 0.2;
    } else if (L.tex === 'straw') t += (hash2((x + 700) * 3 + (y >> 2) * 977, 8) - 0.5) * 0.34;
    else if ((x - x0) % 5 === 0) t -= 0.2;
    if (winter && y < snowTo + wobbleX(x * 3, b.id * 9) * 2.4) g.set(x, y, tone(SNOW, 0.45 + v * 0.5, x, y));
    else g.set(x, y, tone(roof, t, x, y));
  };
  if (L.front) {
    // gable towards the street: a triangle of wall, and a slope of roof to either side
    const half = (x1 - x0) / 2 + 2;
    const rise = Math.min(12, Math.round(half * 0.62));
    for (let x = x0 - 2; x < x1 + 2; x++) {
      const d = Math.abs(x + 0.5 - (x0 + x1) / 2);
      const drop = Math.round((d / half) * rise);
      const from = top + drop;
      const to = eave - rise + drop + 1;
      for (let y = to; y < eave; y++) if (x >= x0 && x < x1) g.set(x, y, L.wall === 'red' || L.wall === 'wood' ? ((x - x0) % 4 === 3 ? wall[0] : wall[1]) : y === to || y === to + 1 ? wall[0] : wall[1]);
      for (let y = from; y < to + 1; y++) paintRoof(x, y, (x < mid ? 0.74 : 0.36) + ((y - from) / Math.max(1, to - from)) * 0.08, from + (to - from) * 0.55);
      g.set(x, to + 1, LINE);
      g.set(x, from, winter ? SNOW[2] : roof[3]);
      if (x === x0 - 2 || x === x1 + 1) for (let y = from; y <= to; y++) g.set(x, y, LINE);
    }
    if (b.type === 'farm') {
      g.rect(mid - 3, eave - 4, 6, 6, DOOR[0]);
      g.rect(mid - 2, eave - 3, 4, 4, WALL.wood[2]);
    } else {
      g.rect(mid - 1, eave - 5, 3, 4, GLASS[1]);
      g.set(mid - 1, eave - 5, GLASS[2]);
      (out.windows.get(b.id) ?? out.windows.set(b.id, []).get(b.id)!).push([mid - 1, eave - 5, 3, 4]);
    }
  } else {
    const ridge = top + Math.round((eave - top) * 0.3);
    for (let y = top; y <= eave + 1; y++) {
      const inset = y < ridge ? Math.round((ridge - y) * 0.7) : 0;
      for (let x = x0 - 2 + inset; x < x1 + 2 - inset; x++) {
        const t = y < ridge ? 0.3 : 0.86 - ((y - ridge) / (eave - ridge)) * 0.4;
        const edge = x === x0 - 2 + inset || x === x1 + 1 - inset || y === top || y === eave + 1;
        if (edge) g.set(x, y, LINE);
        else paintRoof(x, y, t - (x > x1 - 2 ? 0.2 : 0), ridge + (eave - ridge) * 0.45);
      }
    }
    g.rect(x0 - 1, ridge, x1 - x0 + 2, 1, winter ? SNOW[3] : roof[3]);
  }
  // the eaves throw a shadow on the wall
  if (!L.front) g.shadeRect(x0, eave + 2, x1 - x0, 2, 0.68);
  else g.shadeRect(x0, eave, x1 - x0, 1, 0.8);

  // --- door and windows
  const dw = b.type === 'farm' ? 10 : b.type === 'townhall' || b.type === 'tavern' ? 7 : 5;
  const dh = 8;
  const dx = mid - (dw >> 1);
  g.rect(dx - 1, foot - dh - 1, dw + 2, dh + 1, BEAM);
  g.rect(dx, foot - dh, dw, dh, DOOR[1]);
  g.rect(dx, foot - dh, 1, dh, DOOR[2]);
  if (dw > 5) g.rect(mid, foot - dh, 1, dh, DOOR[0]);
  g.set(dx + dw - 2, foot - 4, ink('#e3bd4b'));
  g.rect(dx - 1, foot, dw + 2, 1, COBBLE[season][2]);
  const wins = out.windows.get(b.id) ?? out.windows.set(b.id, []).get(b.id)!;
  if (b.type !== 'farm') {
    const sh = SHUTTER[Math.floor(h(12) * 4)];
    for (let x = x0 + 4; x + 4 < x1 - 2; x += 9) {
      if (x + 5 > dx - 2 && x - 1 < dx + dw + 2) continue;
      const y = foot - 8;
      if (b.type === 'house' && b.made === 0) { // a hole in the wall with a board to close it
        g.rect(x, y, 3, 3, LINE);
        g.rect(x + 3, y - 1, 2, 5, WALL.wood[1]);
        wins.push([x, y, 3, 3]);
        continue;
      }
      g.rect(x - 1, y - 1, 6, 6, BEAM);
      g.rect(x, y, 4, 4, GLASS[1]);
      g.rect(x, y, 2, 1, GLASS[2]);
      g.rect(x, y + 3, 4, 1, GLASS[0]);
      if (b.type === 'house' && h(13) < 0.6) {
        g.rect(x - 2, y, 1, 4, sh);
        g.rect(x + 5, y, 1, 4, sh);
      }
      if (b.type === 'house' && season < 2 && h(14) < 0.45) for (let k = 0; k < 5; k++) g.set(x + k, y + 4, k % 2 ? FLOWER[(b.id + k) % 5] : LEAVES[season][0][2]);
      wins.push([x, y, 4, 4]);
    }
  }

  // --- what kind of place it is
  const flue = (x: number, y: number, w: number, n: number) => {
    g.rect(x, y, w, n, WALL.brick[1]);
    g.rect(x, y, 1, n, WALL.brick[2]);
    g.rect(x + w - 1, y, 1, n, WALL.brick[0]);
    g.rect(x - 1, y - 1, w + 2, 2, winter ? SNOW[3] : WALL.stone[1]);
    g.rect(x + 1, y - 1, w - 2, 1, LINE);
    out.chimneys.set(b.id, [x + (w >> 1), y - 2]);
  };
  if (b.type === 'house' && b.made === 0) {
    // no chimney: the smoke finds its way out through a hole by the ridge
    const x = h(15) < 0.5 ? x0 + 8 : x1 - 12;
    const y = L.front ? top + 6 : top + 3;
    g.rect(x, y, 4, 2, LINE);
    out.chimneys.set(b.id, [x + 2, y - 1]);
  } else if (b.type === 'house') flue(h(15) < 0.5 ? x0 + 3 : x1 - 7, top - 2, 4, 8);
  else if (b.type === 'workshop') flue(x0 + 4, top - 7, 6, 15);
  else if (b.type === 'tavern') {
    flue(x1 - 9, top - 3, 5, 10);
    g.rect(x1 - 1, eave + 3, 7, 1, LINE);
    g.rect(x1 + 1, eave + 4, 5, 5, ink('#e3bd4b'));
    g.rect(x1 + 2, eave + 5, 3, 3, ink('#8a4a26'));
  } else if (b.type === 'townhall') {
    // a clock tower rising from the ridge
    const tx = mid - 6;
    const ty = top - 15;
    g.rect(tx, ty + 6, 12, 18, WALL.stone[1]);
    g.rect(tx, ty + 6, 2, 18, WALL.stone[2]);
    g.rect(tx + 10, ty + 6, 2, 18, WALL.stone[0]);
    for (let k = 0; k < 8; k++) g.rect(tx - 1 + k, ty + 6 - k, 14 - k * 2, 1, winter && k > 2 ? SNOW[2] : ROOF.royal[k % 3 === 2 ? 1 : 2]);
    g.rect(mid - 3, ty + 9, 6, 6, ink('#f4efdf'));
    g.rect(mid - 1, ty + 10, 1, 3, LINE);
    g.rect(mid - 1, ty + 12, 3, 1, LINE);
    g.rect(mid, ty - 9, 1, 8, LINE);
    g.rect(mid + 1, ty - 9, 6, 4, ink('#d8463f'));
  } else if (b.type === 'school') {
    const ty = top - 7;
    g.rect(mid - 4, ty + 4, 8, 9, WALL.white[1]);
    g.rect(mid + 2, ty + 4, 2, 9, WALL.white[0]);
    for (let k = 0; k < 5; k++) g.rect(mid - 5 + k, ty + 4 - k, 10 - k * 2, 1, winter ? SNOW[2] : ROOF.slate[2]);
    g.rect(mid - 2, ty + 6, 4, 4, LINE);
    g.rect(mid - 1, ty + 7, 2, 2, ink('#e3bd4b'));
  } else if (b.type === 'clinic') {
    const cy = Math.round((top + eave) / 2) + 1;
    g.rect(mid - 5, cy - 5, 11, 11, ink('#f1f4f2'));
    g.rect(mid - 1, cy - 4, 3, 9, ink('#d8463f'));
    g.rect(mid - 4, cy - 1, 9, 3, ink('#d8463f'));
  } else if (b.type === 'farm') {
    // hay by the door
    g.rect(x0 - 1, foot - 5, 6, 5, ink('#d1a63f'));
    g.rect(x0 - 1, foot - 5, 6, 1, ink('#eccb6a'));
    g.rect(x0 + 1, foot - 5, 1, 5, ink('#a07c2c'));
  }
}

/** Not one building but a row of stalls under striped awnings. */
function market(g: Pix, b: Building, season: number, out: Painting) {
  const X = b.x * S;
  const Y = b.y * S;
  const cols = [inks(['#8f2f33', '#c8473f', '#efe3cc']), inks(['#2f4d80', '#4a74ad', '#efe3cc']), inks(['#3c6b3f', '#5d9450', '#efe3cc']), inks(['#8a5a1f', '#d39a37', '#efe3cc'])];
  const goods = inks(['#e0b04a', '#c8473f', '#7fae4a', '#b7784a', '#dfd3b8']);
  for (let y = 0; y < b.h * S; y++) for (let x = 0; x < b.w * S; x++) g.set(X + x, Y + y, tone(DIRT[season], 0.35 + patch(X + x, Y + y) * 0.5 + speck(x, y) * 0.2, x, y));
  const nx = b.w > 3 ? 2 : 1;
  const sw = Math.floor((b.w * S - 6) / nx);
  const rows = b.h >= 3 ? 2 : 1;
  const sh = Math.floor((b.h * S - 4) / rows);
  const wins: [number, number, number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < nx; c++) {
    const x = X + 3 + c * sw + 1;
    const y = Y + 2 + r * sh;
    const w = sw - 4;
    const pal = cols[(r * nx + c + b.id) % 4];
    g.shadeRect(x + 2, y + sh - 6, w, 6, 0.7);
    g.rect(x + 1, y + 4, 1, sh - 5, BEAM);
    g.rect(x + w - 2, y + 4, 1, sh - 5, BEAM);
    g.rect(x + 1, y + sh - 9, w - 2, 7, WALL.wood[1]);
    g.rect(x + 1, y + sh - 9, w - 2, 1, WALL.wood[2]);
    g.rect(x + 1, y + sh - 3, w - 2, 1, WALL.wood[0]);
    for (let k = 0; k < w - 5; k += 4) {
      const f = goods[Math.floor(hash2(b.id * 50 + r * 9 + c * 31 + k, 21) * 5)];
      g.rect(x + 3 + k, y + sh - 11, 3, 2, f);
      g.set(x + 3 + k, y + sh - 12, f);
    }
    const ah = Math.max(8, sh - 13);
    for (let j = 0; j < ah; j++) for (let i = 0; i < w; i++) {
      const stripe = Math.floor(i / 4) % 2;
      const snowy = season === 3 && j < ah * 0.5 + wobbleX(i * 5, b.id) * 2;
      g.set(x + i, y + j, snowy ? SNOW[j < 2 ? 3 : 2] : stripe ? pal[2] : pal[j > ah - 4 ? 0 : 1]);
    }
    for (let i = 0; i < w; i++) if (Math.floor(i / 4) % 2 === 0) g.set(x + i, y + ah, pal[0]);
    g.rect(x, y - 1, w, 1, LINE);
    wins.push([x + (w >> 1) - 1, y + ah + 1, 2, 2]);
  }
  out.windows.set(b.id, wins);
}

function pond(g: Pix, cx: number, cy: number, rx: number, ry: number, season: number, stone: boolean) {
  for (let y = -ry - 3; y <= ry + 3; y++) for (let x = -rx - 3; x <= rx + 3; x++) {
    const w = stone ? 0 : (wobbleX(cx + x, cy + y) + wobbleY(cx + x, cy + y)) * 0.12;
    const d = (x * x) / (rx * rx) + (y * y) / (ry * ry) + w;
    if (d < 1) g.set(cx + x, cy + y, d > 0.8 && y < 0 ? WATER[season][0] : tone(WATER[season], 0.75 - d * 0.35 + speck(x + cx, y + cy) * 0.15, cx + x, cy + y));
    else if (d < (stone ? 1.5 : 1.3)) g.set(cx + x, cy + y, stone ? COBBLE[season][y > 0 ? 1 : 3] : y > 0 ? DIRT[season][2] : BANK[1]);
  }
}

/** Everything that stands still, for one season. */
export function paintTown(sim: Simulation, season: number, old?: HTMLCanvasElement): Painting {
  const W = sim.world;
  const out: Painting = { cv: null!, windows: new Map(), chimneys: new Map(), lamps: [], water: [] };
  const M = MARGIN;
  const tw = W.w + M * 2;
  const th = W.h + M * 2;
  const g = new Pix(tw * S, th * S, M * S, M * S);
  const id = (x: number, y: number) => (y + 64) * 512 + x + 64;

  // the lie of the land, carried on past the edge of the map: roads and rivers run on, and the woods close in
  const T = new Uint8Array(tw * th);
  const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < W.w && y < W.h;
  for (let y = -M; y < W.h + M; y++) for (let x = -M; x < W.w + M; x++) {
    const e = W.tiles[Math.max(0, Math.min(W.h - 1, y)) * W.w + Math.max(0, Math.min(W.w - 1, x))];
    let t: number = e;
    if (!inMap(x, y)) {
      const far = Math.max(-x, -y, x - W.w + 1, y - W.h + 1);
      t = e === TILE.ROAD || e === TILE.BRIDGE ? TILE.ROAD : e === TILE.WATER ? TILE.WATER : patch(x * 9, y * 9) + far * 0.02 > 0.62 || hash2(id(x, y), 3) < 0.04 + far * 0.012 ? TILE.FOREST : TILE.GRASS;
    }
    T[(y + M) * tw + x + M] = t;
  }
  const tile = (x: number, y: number) => T[Math.max(0, Math.min(th - 1, y + M)) * tw + Math.max(0, Math.min(tw - 1, x + M))];
  const isRoad = (t: number) => t === TILE.ROAD || t === TILE.PLAZA || t === TILE.BRIDGE;

  // --- ground: every pixel asks which tile it belongs to, after being nudged a little, so that edges look grown
  const pw = tw * S;
  const ph = th * S;
  const K = new Uint8Array(pw * ph); // 0 grass, 1 water, 3 road, 4 field, 6 plaza, 8 park
  const kind = [0, 1, 0, 3, 4, 0, 6, 1, 8];
  for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
    const wx = Math.round(wobbleX(i, j) * 4.5);
    const wy = Math.round(wobbleY(i, j) * 4.5);
    K[j * pw + i] = kind[T[Math.max(0, Math.min(th - 1, (j + wy) >> 4)) * tw + Math.max(0, Math.min(tw - 1, (i + wx) >> 4))]];
  }
  // a trodden path from each door to the street
  for (const b of W.buildings) {
    if (b.type === 'park' || b.type === 'plaza' || b.type === 'market' || b.gone) continue;
    let x = (b.x + b.w / 2 + M) * S;
    let y = (b.y + b.h + M) * S;
    const ex = (b.doorX + 0.5 + M) * S;
    const ey = (b.doorY + 0.5 + M) * S;
    for (let k = 0; k < 160; k++) {
      const below = y < (b.y + b.h + M) * S + 4 && Math.abs(x - ex) > 1 && ey < (b.y + b.h + M) * S;
      if (below) y += 1;
      else if (Math.abs(x - ex) > 1) x += Math.sign(ex - x);
      else if (Math.abs(y - ey) > 1) y += Math.sign(ey - y);
      else break;
      for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) {
        const n = Math.floor(y + r) * pw + Math.floor(x + q + wobbleX(k, b.id * 5) * 0.8);
        if (K[n] === 0) K[n] = 3;
      }
    }
  }
  const worn = Math.max(0, Math.min(1, (0.95 - sim.soil) * 2.2)); // tired soil shows
  const G = GRASS[season];
  const D = DIRT[season];
  const Wt = WATER[season];
  for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
    const n = j * pw + i;
    const k = K[n];
    const up = j > 0 ? K[n - pw] : k;
    const lf = i > 0 ? K[n - 1] : k;
    const s = speck(i, j);
    let c: number;
    if (k === 1) {
      const land = (d: number) => (j >= d && K[n - pw * d] !== 1) || (j + d < ph && K[n + pw * d] !== 1) || (i >= d && K[n - d] !== 1) || (i + d < pw && K[n + d] !== 1);
      if (up !== 1) c = BANK[0];
      else if (j > 1 && K[n - pw * 2] !== 1) c = BANK[1];
      else if (j > 3 && K[n - pw * 4] !== 1) c = Wt[0];
      else if (land(1)) c = season === 3 ? SNOW[1] : FOAM;
      else c = tone(Wt, (land(4) ? 0.72 : land(9) ? 0.5 : 0.28) + (patch(i * 2, j * 5) - 0.5) * 0.35 + (s > 0.97 ? 0.3 : 0), i, j);
    } else if (k === 3) {
      const edge = up !== 3 && up !== 6 ? -0.42 : lf !== 3 && lf !== 6 ? -0.2 : j + 1 < ph && K[n + pw] !== 3 && K[n + pw] !== 6 ? 0.16 : 0;
      c = tone(D, 0.36 + patch(i * 2, j * 2) * 0.5 + (s > 0.94 ? 0.35 : s < 0.06 ? -0.3 : 0) + edge, i, j);
    } else if (k === 6) {
      const row = (j >> 2) & 1;
      const cx = (i + row * 3) % 6;
      c = (j & 3) === 0 || cx === 0 ? COBBLE[season][0] : tone(COBBLE[season], 0.42 + hash2(Math.floor((i + row * 3) / 6) * 91 + (j >> 2) * 7 + 9, 44) * 0.4 + ((j & 3) === 1 ? 0.2 : 0), i, j);
    } else if (k === 4) {
      const r = j & 7;
      const soil = SOIL[season];
      c = tone(soil, (r < 2 ? 0.9 : r > 5 ? 0.05 : 0.5) + (s - 0.5) * 0.4, i, j);
      if (up !== 4) c = soil[0];
      const thin = worn * 0.75;
      if (r < (season === 0 ? 3 : 5) && hash2((i >> 1) * 131 + (j >> 3) * 17 + 3, 45) > (season === 0 ? 0.45 : season === 3 ? 0.8 : 0.12) + thin * 0.8 && s > 0.2) c = SPROUT[season][r < 2 ? 1 : 0];
    } else {
      const v = patch(i, j);
      let t = 0.1 + v * 0.75 + (k === 8 ? 0.14 : 0);
      if (s > 0.955) t += 0.32;
      else if (s < 0.05) t -= 0.32;
      if (up === 3 || up === 1 || up === 4) t += 0.2;
      c = tone(G, t, i, j);
      if (season < 2 && s > (k === 8 ? 0.985 : v > 0.56 ? 0.9935 : 0.999)) c = FLOWER[(i * 7 + j * 3) % 5];
      if (season === 2 && s > 0.988) c = SPROUT[2][s > 0.994 ? 1 : 0];
    }
    g.buf[n] = c;
  }

  // --- bridges, fences, then everything that stands up, back to front
  for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
    const t = tile(x, y);
    if (t === TILE.WATER) out.water.push([x, y]);
    if (t !== TILE.BRIDGE) continue;
    const across = isRoad(tile(x - 1, y)) || isRoad(tile(x + 1, y));
    const X = x * S;
    const Y = y * S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const p = across ? i : j;
      g.set(X + i, Y + j, p % 4 === 3 ? WALL.wood[0] : speck(X + (across ? i >> 2 : i), Y + (across ? j : j >> 2)) < 0.3 ? WALL.wood[2] : WALL.wood[1]);
    }
    if (across) {
      for (const [e, dy] of [[-1, 0], [1, 13]] as const) if (!isRoad(tile(x, y + e))) {
        g.rect(X, Y + dy, S, 1, WALL.wood[2]);
        g.rect(X, Y + dy + 1, S, 2, BEAM);
        g.rect(X + 2, Y + dy - 2, 2, 4, BEAM);
        g.rect(X + 11, Y + dy - 2, 2, 4, BEAM);
      }
    } else for (const [e, dx] of [[-1, 0], [1, 14]] as const) if (!isRoad(tile(x + e, y))) g.rect(X + dx, Y, 2, S, BEAM);
  }

  const things: { y: number; draw: () => void }[] = [];
  const post = ink('#6e5238');
  const rail = ink('#94714d');
  for (const b of W.buildings) {
    if (!b.field) continue;
    const f = b.field;
    const X = f.x * S;
    const Y = f.y * S;
    const w = f.w * S;
    const hh = f.h * S;
    for (const y of [Y - 2, Y + hh]) things.push({ y: y + 4, draw: () => {
      for (let x = X; x < X + w; x++) if (Math.abs(x - X - w / 2) > 9) {
        const px = (x - X) % 8 < 2;
        if (px) g.rect(x, y - 3, 1, 6, post);
        else { g.set(x, y - 2, rail); g.set(x, y, rail); }
        g.shade(x + 1, y + 3, 0.8);
      }
    } });
    things.push({ y: Y, draw: () => { for (let y = Y; y < Y + hh; y++) for (const x of [X - 1, X + w]) if ((y - Y) % 8 < 3) g.rect(x, y - 2, 1, 1, post); else g.set(x, y, rail); } });
    // a scarecrow keeps watch
    const sx = X + Math.floor(w * (0.3 + hash2(b.id, 31) * 0.4));
    const sy = Y + Math.floor(hh * (0.35 + hash2(b.id, 32) * 0.3));
    if (season !== 3) things.push({ y: sy, draw: () => {
      g.rect(sx, sy - 9, 1, 10, post);
      g.rect(sx - 4, sy - 7, 9, 1, post);
      g.rect(sx - 2, sy - 7, 5, 4, ink('#7a4a3a'));
      g.rect(sx - 1, sy - 10, 3, 3, ink('#dcbf82'));
      g.rect(sx - 2, sy - 11, 5, 1, ink('#5a4028'));
    } });
  }
  const set = trees(season);
  for (let y = -M; y < W.h + M; y++) for (let x = -M; x < W.w + M; x++) {
    const t = tile(x, y);
    const n = id(x, y);
    const X = x * S;
    const Y = y * S;
    if (t === TILE.FOREST || (t === TILE.PARK && hash2(n, 6) < 0.16)) {
      const conifer = patch(x * 14, y * 14) > 0.53 ? 0.8 : 0.12;
      const k = hash2(n, 5) < conifer && t !== TILE.PARK ? 9 + Math.floor(hash2(n, 7) * 4) : Math.floor(hash2(n, 7) * 9);
      const s = set[k];
      const fx = X + 8 + Math.floor((hash2(n, 8) - 0.5) * 9);
      const fy = Y + 13 + Math.floor((hash2(n, 9) - 0.5) * 7);
      things.push({ y: fy, draw: () => { g.shadeOval(fx + 4, fy - 1, 9, 4, 0.7); g.blit(s, fx - (s.w >> 1), fy - s.h + 3); } });
    } else if (t === TILE.GRASS) {
      const by = [tile(x - 1, y), tile(x + 1, y), tile(x, y - 1), tile(x, y + 1)];
      const home = by.includes(TILE.BUILDING);
      const wet = by.includes(TILE.WATER);
      const h = hash2(n, 10);
      if (home && h < 0.34 && tile(x, y - 1) !== TILE.BUILDING) things.push({ y: Y + 10, draw: () => {
        const bx = X + 2 + Math.floor(hash2(n, 11) * 3);
        if (h < 0.2) { g.shadeOval(bx + 7, Y + 11, 6, 2, 0.75); g.blit(shrub(season, Math.floor(h * 40)), bx, Y + 3); }
        else if (h < 0.27) { // a barrel
          g.shadeOval(bx + 5, Y + 11, 4, 2, 0.75);
          g.rect(bx, Y + 3, 6, 8, WALL.wood[1]);
          g.rect(bx, Y + 3, 1, 8, WALL.wood[2]);
          g.rect(bx, Y + 5, 6, 1, LINE);
          g.rect(bx, Y + 9, 6, 1, LINE);
          g.rect(bx + 1, Y + 3, 4, 1, season === 3 ? SNOW[3] : WALL.wood[0]);
        } else for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) { // firewood
          g.rect(bx + k * 3 + r, Y + 9 - r * 2, 3, 2, BARK[1]);
          g.set(bx + k * 3 + r + 1, Y + 9 - r * 2, ink('#c79a63'));
        }
      } });
      else if (wet && h < 0.5) things.push({ y: Y + 9, draw: () => { // reeds and stones by the water
        if (h < 0.16) { g.rect(X + 4, Y + 8, 5, 3, WALL.stone[1]); g.rect(X + 5, Y + 7, 3, 1, WALL.stone[2]); g.rect(X + 4, Y + 11, 5, 1, WALL.stone[0]); }
        else for (let k = 0; k < 4; k++) { const rx = X + 3 + k * 2 + (k % 2); g.rect(rx, Y + 5 - (k % 3), 1, 6 + (k % 3), G[k % 2]); if (season < 3) g.rect(rx, Y + 4 - (k % 3), 1, 2, BARK[1]); }
      } });
      else if (h > 0.965) things.push({ y: Y + 10, draw: () => { g.shadeOval(X + 9, Y + 11, 6, 2, 0.8); g.blit(shrub(season, Math.floor(hash2(n, 12) * 4)), X + 2, Y + 3); } });
    }
  }
  for (const b of W.buildings) {
    if (b.gone) continue;
    const X = b.x * S;
    const Y = b.y * S;
    const w = b.w * S;
    const h = b.h * S;
    if (b.type === 'park') {
      pond(g, X + (w >> 1), Y + (h >> 1), 15, 9, season, false);
      for (const [x, y] of [[X + 10, Y + h - 12], [X + w - 26, Y + h - 12]]) things.push({ y: y + 6, draw: () => {
        g.shadeRect(x + 1, y + 5, 14, 2, 0.75);
        g.rect(x, y, 14, 2, WALL.wood[2]);
        g.rect(x, y + 3, 14, 2, WALL.wood[1]);
        g.rect(x + 1, y + 5, 1, 2, LINE);
        g.rect(x + 12, y + 5, 1, 2, LINE);
      } });
      out.lamps.push([X + 5, Y + h - 6], [X + w - 6, Y + 14]);
      continue;
    }
    if (b.type === 'plaza') {
      const cx = X + (w >> 1);
      const cy = Y + (h >> 1);
      things.push({ y: cy + 12, draw: () => {
        g.shadeOval(cx + 3, cy + 3, 15, 11, 0.75);
        pond(g, cx, cy, 11, 8, season, true);
        g.rect(cx - 2, cy - 10, 4, 11, WALL.stone[1]);
        g.rect(cx - 2, cy - 10, 1, 11, WALL.stone[2]);
        g.rect(cx - 4, cy - 11, 8, 2, WALL.stone[2]);
        if (season !== 3) for (const [q, r] of [[-5, -8], [5, -8], [-6, -5], [6, -5], [-6, -2], [6, -2]]) g.set(cx + q, cy + r, FOAM);
      } });
      out.lamps.push([X + 7, Y + 14], [X + w - 7, Y + 14], [X + 7, Y + h - 6], [X + w - 7, Y + h - 6]);
      continue;
    }
    // shadows lie to the lower right, of whatever has a roof on
    if (!b.ruin && b.work?.is !== 'new') for (let j = 0; j < h - 2; j++) for (let i = 0; i < 7; i++) if (j > i) g.shade(X + w - 1 + i, Y + 2 + j, 0.68);
    if (!b.ruin && b.work?.is !== 'new') g.shadeRect(X + 3, Y + h - 1, w + 1, 3, 0.68);
    things.push({ y: Y + h, draw: () => (b.type === 'market' ? market(g, b, season, out) : building(g, b, season, out)) });
  }
  // a lamp at the busier corners
  for (let y = 1; y < W.h - 1; y++) for (let x = 1; x < W.w - 1; x++) {
    if (tile(x, y) !== TILE.ROAD || tile(x, y - 1) !== TILE.ROAD || tile(x + 1, y) !== TILE.ROAD) continue;
    if (tile(x + 1, y - 1) !== TILE.GRASS || Math.hypot(x - W.cx, y - W.cy) > 26 || out.lamps.some(([a, c]) => Math.abs(a - x * S) + Math.abs(c - y * S) < 110)) continue;
    out.lamps.push([(x + 1) * S + 2, y * S - 1]);
  }
  for (const [x, y] of out.lamps) things.push({ y, draw: () => {
    g.shadeRect(x + 1, y, 5, 1, 0.7);
    g.rect(x, y - 13, 1, 14, LINE);
    g.rect(x - 1, y, 3, 1, LINE);
    g.rect(x - 1, y - 16, 3, 3, ink('#f0d791'));
    g.rect(x - 1, y - 17, 3, 1, LINE);
  } });
  things.sort((a, b) => a.y - b.y);
  for (const t of things) t.draw();

  // the far country fades away
  for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
    const e = Math.min(i, j, pw - 1 - i, ph - 1 - j) / S;
    if (e < 10 && (e / 10) * 1.15 < BAYERISH(i, j)) g.buf[j * pw + i] = FAR;
  }
  out.cv = g.canvas(old);
  return out;
}
const FAR = ink('#16212b');
const BAYERISH = (x: number, y: number) => (((x & 3) * 5 + (y & 3) * 11 + ((x ^ y) & 1) * 7) % 16) / 16 + 0.03;

const FLOOR = inks(['#5a4030', '#7a583e', '#94704e']);
const RUG = inks(['#8f3d3a', '#3f5f8a', '#4d7a55', '#8a6a35']);
/** The inside of a building with its roof lifted off. */
export function paintRoom(b: Building): HTMLCanvasElement {
  const w = b.w * S;
  const h = b.h * S;
  const g = new Pix(w, h);
  const stone = b.type === 'workshop' || b.type === 'townhall' || b.type === 'clinic';
  const wall = WALL[look(b).wall];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = stone ? ((y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 4) % 8 === 0) ? WALL.stone[0] : WALL.stone[1]) : y % 5 === 4 ? FLOOR[0] : speck(x >> 3, Math.floor(y / 5)) < 0.35 ? FLOOR[2] : FLOOR[1];
    if (b.type === 'farm') c = speck(x, y) < 0.5 ? ink('#a98544') : ink('#8f6d38');
    if (x < 3 || x >= w - 3 || y >= h - 3) c = x === 2 || x === w - 3 || y === h - 3 ? wall[0] : wall[2];
    else if (y < 8) c = y === 7 ? wall[0] : y < 2 ? wall[2] : wall[1];
    g.set(x, y, c);
  }
  g.shadeRect(3, 8, w - 6, 2, 0.75);
  const mid = w >> 1;
  g.rect(mid - 3, h - 3, 6, 3, DOOR[2]);
  const table = (x: number, y: number, a: number, d: number) => { g.shadeRect(x + 1, y + d, a, 2, 0.7); g.rect(x, y, a, d, WALL.wood[2]); g.rect(x, y + d - 1, a, 1, WALL.wood[0]); };
  const bed = (x: number, y: number, k: number) => { g.rect(x, y, 7, 11, WALL.wood[0]); g.rect(x + 1, y + 1, 5, 3, ink('#efe8d8')); g.rect(x + 1, y + 4, 5, 6, RUG[k % 4]); };
  const hearth = (x: number) => { g.rect(x, 2, 10, 8, WALL.stone[1]); g.rect(x + 2, 5, 6, 5, LINE); g.rect(x + 3, 7, 4, 3, ink('#e8803a')); g.rect(x + 4, 6, 2, 3, ink('#f7cf5a')); };
  if (b.type === 'house') {
    const n = Math.max(1, Math.min(b.residents.length, Math.floor((w - 20) / 9)));
    for (let k = 0; k < n; k++) bed(5 + k * 9, 9, b.id + k);
    hearth(w - 14);
    g.rect(mid - 7, h - 15, 14, 8, RUG[b.id % 4]);
    g.rect(mid - 6, h - 14, 12, 1, ink('#e6d3a0'));
    if (h > 34) table(w - 16, h - 16, 10, 6);
  } else if (b.type === 'tavern') {
    g.rect(4, 12, w - 20, 4, WALL.wood[2]);
    g.rect(4, 15, w - 20, 3, WALL.wood[0]);
    for (let x = 6; x < w - 18; x += 5) g.rect(x, 3, 3, 4, inks(['#c98a3a', '#7fae4a', '#b05a48'])[(x * 3) % 3]);
    hearth(w - 14);
    for (let x = 6; x + 9 < w - 4; x += 14) table(x, h - 17, 9, 6);
  } else if (b.type === 'school') {
    g.rect(mid - 12, 1, 24, 6, ink('#27453a'));
    g.rect(mid - 9, 3, 10, 1, ink('#d9e4dc'));
    for (let y = 14; y < h - 8; y += 9) for (let x = 7; x + 9 < w - 4; x += 14) table(x, y, 9, 4);
  } else if (b.type === 'clinic') for (let x = 6; x + 7 < w - 4; x += 11) bed(x, 9, 1);
  else if (b.type === 'workshop') {
    hearth(5);
    table(18, 10, Math.max(10, w - 26), 5);
    g.rect(mid - 4, h - 16, 8, 3, LINE);
    g.rect(mid - 2, h - 13, 4, 4, ink('#4b4e58'));
  } else if (b.type === 'townhall') {
    g.rect(mid - 5, 8, 10, h - 11, RUG[0]);
    table(mid - 13, 14, 26, 8);
  } else if (b.type === 'farm') for (let x = 6; x + 9 < w - 4; x += 12) { g.rect(x, 9, 9, 8, ink('#d1a63f')); g.rect(x, 9, 9, 2, ink('#eccb6a')); g.rect(x + 4, 9, 1, 8, ink('#a07c2c')); }
  return g.canvas();
}

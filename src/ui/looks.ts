// What things are painted with, and what each building looks like: colours by season, materials, and the measures of a building.
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { KINDS } from '../sim/works.ts';
import { ink, inks, speck } from './pix.ts';
import { bars, cartsOf, millOf, openAir, smithy, stack } from './given.ts';

export const S = 16; // art pixels per tile

// --- palette, by season: spring, summer, autumn, winter. Dark to light.
export const GRASS = [
  ['#4c8548', '#5b964d', '#6fa856', '#87ba62'],
  ['#3d7643', '#4a8746', '#5d984c', '#76aa56'],
  ['#737b3e', '#858c45', '#99994f', '#b0a95c'],
  ['#b4c6d6', '#cbd9e4', '#e0e9f0', '#f2f7fa'],
].map(inks);
export const DIRT = [['#8b6b4a', '#a3805a', '#b7946a', '#c9a97f'], ['#8b6b4a', '#a5825a', '#ba986c', '#cdae82'], ['#7f6144', '#987552', '#ad8961', '#bf9e76'], ['#9b9289', '#b2a89d', '#c6bdb2', '#dad4cb']].map(inks);
export const WATER = [['#25527c', '#2e6893', '#3c80a9', '#5aa1c0'], ['#235079', '#2c6590', '#397ca6', '#559cbd'], ['#28506f', '#336583', '#437b96', '#6097ab'], ['#54809c', '#6f9ab3', '#93b8cb', '#bcd6e2']].map(inks);
export const BANK = ['#5c4632', '#7a5f42'].map(ink);
export const FOAM = ink('#bfe0e6');
export const SOIL = [['#5f4630', '#735638', '#876744'], ['#6a5034', '#7e613f', '#92734c'], ['#8a6a3a', '#a17f46', '#b99553'], ['#b9c4cc', '#d2dbe1', '#e8eef2']].map(inks);
export const SPROUT = [['#5c9a45', '#86bd5a'], ['#3f8040', '#64a24c'], ['#c9962f', '#efcd62'], ['#8f8064', '#a99a7c']].map(inks);
export const COBBLE = [['#6f6a66', '#8c867e', '#a49d92', '#bbb4a6'], ['#6f6a66', '#8c867e', '#a49d92', '#bbb4a6'], ['#6b655f', '#878076', '#9e9789', '#b4ac9b'], ['#8f979f', '#aab3ba', '#c5cdd2', '#e2e8eb']].map(inks);
export const SNOW = inks(['#a9bfd2', '#c9d8e4', '#e6eef4', '#fbfdfe']);

export const LEAVES = [
  [['#2b6438', '#40803f', '#5d9d49', '#8fc05f'], ['#356e35', '#4f8c3f', '#74aa4c', '#a5c968'], ['#a14f74', '#c97798', '#e8a9bf', '#fbdbe4']],
  [['#1c4c33', '#2b663a', '#428345', '#6aa352'], ['#265634', '#38723a', '#548f45', '#7fae57'], ['#2a5a30', '#437a3a', '#639548', '#93b85e']],
  [['#7a2b25', '#a94629', '#d27433', '#efb054'], ['#7a5620', '#a57a2b', '#cfa43d', '#efd567'], ['#5b5a2a', '#7d7a35', '#a09a45', '#c5bb60']],
  [],
].map((s) => s.map(inks));
export const RIM = [['#1d4730', '#244f2c', '#7c3a5a'], ['#133827', '#1a4029', '#1f4526'], ['#561d1e', '#5b3e18', '#41421f'], []].map((s) => s.map(ink));
export const PINE = inks(['#17392f', '#1f4d3a', '#2d6645', '#4d8a5a']);
export const PINERIM = ink('#102a26');
export const BARK = inks(['#3d2a1f', '#5a3f2a', '#7a5838']);

export const ROOF: Record<string, number[]> = Object.fromEntries(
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
export const WALL: Record<string, number[]> = Object.fromEntries(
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
export const BEAM = ink('#4b3324');
export const LINE = ink('#2a1d1c');
export const GLASS = inks(['#2b3d55', '#3e5a78', '#86aec6']);
export const DOOR = inks(['#3a2419', '#5e3b25', '#80553a']);
export const SHUTTER = inks(['#3e6b5c', '#8a4238', '#3f5c86', '#7a6a3a']);
export const FLOWER = inks(['#f3d95c', '#ef8fa8', '#ffffff', '#b895e8', '#ef6a55']);
export const MOSS = inks(['#394c34', '#53683e', '#718547']);
export const EARTH = inks(['#5f4630', '#735638', '#876744']);
export const NEW = inks(['#74502f', '#b3834d', '#dcb172']); // timber just sawn: pale, and grey again within a few years

export interface Look { roof: string; wall: string; front: boolean; tex: string }
/** Which look a building has; the same building always gets the same one. */
export function look(b: Building): Look {
  const h = (n: number) => hash2(b.id + 1, n);
  const pick = <T,>(a: T[], n: number) => a[Math.floor(h(n) * a.length)];
  // where the world keeps track of how a building was put up, its looks say so; otherwise they mean nothing
  const made = b.made;
  switch (b.type) {
    case 'farm': return made === 0 ? { roof: 'thatch', wall: 'wood', front: true, tex: 'straw' } : made === 2 ? { roof: 'barn', wall: 'brick', front: true, tex: 'tile' } : { roof: 'barn', wall: 'red', front: true, tex: 'plank' };
    case 'workshop': return made === 0 ? { roof: 'thatch', wall: pick(['wood', 'ochre'], 5), front: false, tex: 'straw' } : made === 1 ? { roof: 'slate', wall: 'plaster', front: false, tex: 'tile' } : { roof: 'slate', wall: pick(['stone', 'brick'], 5), front: false, tex: 'tile' };
    case 'tavern': return made === 0 ? { roof: 'thatch', wall: 'ochre', front: false, tex: 'straw' } : made === 2 ? { roof: 'clay', wall: 'brick', front: false, tex: 'tile' } : { roof: 'thatch', wall: 'plaster', front: false, tex: 'straw' };
    case 'townhall': return { roof: 'royal', wall: made === 0 ? 'wood' : made === 1 ? 'plaster' : 'stone', front: false, tex: 'tile' };
    case 'school': return { roof: made === 0 ? 'thatch' : 'slate', wall: made === 0 ? 'wood' : made === 1 ? 'plaster' : 'brick', front: false, tex: made === 0 ? 'straw' : 'tile' };
    case 'clinic': return { roof: 'teal', wall: made === 0 ? 'ochre' : 'white', front: false, tex: 'tile' };
    default: {
      const front = b.w <= 3 && h(6) < 0.4;
      if (made === 0) return { roof: pick(['thatch', 'thatch', 'moss'], 3), wall: pick(['ochre', 'wood', 'ochre'], 4), front, tex: 'straw' };
      if (made === 1) return { roof: pick(['thatch', 'slate'], 3), wall: pick(['plaster', 'plaster', 'white'], 4), front, tex: h(3) < 0.5 ? 'straw' : 'tile' };
      if (made === 2) return { roof: pick(['clay', 'clay', 'plum'], 3), wall: pick(['brick', 'brick', 'stone'], 4), front, tex: 'tile' };
      const roof = pick(['clay', 'clay', 'slate', 'thatch', 'thatch', 'moss', 'plum'], 3);
      return { roof, wall: pick(['plaster', 'plaster', 'white', 'ochre', 'stone', 'brick', 'wood'], 4), front, tex: roof === 'thatch' ? 'straw' : 'tile' };
    }
  }
}

/** What holds it up: posts in the ground, a frame of squared timber, or walls laid stone by stone. That decides how it goes up and what is left of it. */
export type Fabric = 'posts' | 'frame' | 'stone';
export function fabric(b: Building): Fabric {
  if (b.made !== undefined) return b.made === 0 ? 'posts' : b.made === 1 ? 'frame' : 'stone';
  const w = look(b).wall;
  return w === 'stone' || w === 'brick' || (w === 'white' && b.type !== 'house') ? 'stone' : 'frame';
}

/** The measures of a building in art pixels. Walls run from x0 to x1 - 1; `back` is where the far wall meets the ground. */
export interface Shape { X: number; Y: number; W: number; H: number; x0: number; x1: number; mid: number; wallH: number; foot: number; eave: number; top: number; ridge: number; back: number; half: number; rise: number; dx: number; dw: number }
export function shape(b: Building): Shape {
  const X = b.x * S, Y = b.y * S, W = b.w * S, H = b.h * S;
  const x0 = X + 2, x1 = X + W - 2, mid = (x0 + x1) >> 1;
  const wallH = b.type === 'house' ? 11 : 13;
  const foot = Y + H - 1, eave = foot - wallH;
  const top = Y - (b.type === 'house' ? 2 : 5);
  const half = (x1 - x0) / 2 + 2;
  const dw = b.type === 'farm' ? 10 : b.type === 'townhall' || b.type === 'tavern' ? 7 : 5;
  return { X, Y, W, H, x0, x1, mid, wallH, foot, eave, top, ridge: top + Math.round((eave - top) * 0.3), back: top + wallH, half, rise: Math.min(12, Math.round(half * 0.62)), dw, dx: mid - (dw >> 1) };
}

/** One pixel of a wall: brick, stone, boards or plaster, counted up from the foot. */
export function wallAt(kind: string, x: number, y: number, s: Shape): number {
  const wall = WALL[kind], r = s.foot - y;
  if (kind === 'brick') return r % 3 === 0 || (x + (Math.floor(r / 3) % 2) * 3) % 6 === 0 ? wall[0] : speck(x, y) < 0.2 ? wall[2] : wall[1];
  if (kind === 'stone') return r % 4 === 0 || (x + (Math.floor(r / 4) % 2) * 4) % 7 === 0 ? wall[0] : speck(x >> 2, y >> 2) < 0.4 ? wall[2] : wall[1];
  if (kind === 'wood' || kind === 'red') return (x - s.x0) % 4 === 3 ? wall[0] : (x - s.x0) % 4 === 0 ? wall[2] : wall[1];
  return speck(x >> 1, y) < 0.12 ? wall[2] : wall[1];
}

export const wearOf = (b: Building) => ((b.wear ?? 0) > 0.8 ? 3 : (b.wear ?? 0) > 0.55 ? 2 : (b.wear ?? 0) > 0.3 ? 1 : 0);
export const STEPS = 8; // how many pictures there are of a building going up
export const stepOf = (b: Building) => (b.work ? Math.min(STEPS - 1, Math.floor((1 - b.work.left / Math.max(1e-9, b.work.all)) * STEPS)) : 0);
/** Heaps lying at a site, 0 to 3: what has come and is not used up yet. */
export function heaps(b: Building): number {
  const w = b.work;
  if (!w) return 0;
  const left = w.come - w.goods * (1 - w.left / Math.max(1e-9, w.all));
  return left <= w.goods * 0.02 ? 0 : Math.min(3, 1 + Math.floor((left / Math.max(1e-9, w.goods)) * 7));
}
/** How long it has lain in ruins: 0 just fallen, 1 going green, 2 nearly back to earth. */
export const ruinAge = (b: Building, day: number) => { const t = (day - (b.built ?? day)) / (KINDS[b.made ?? 1].bare * 48); return t < 0.2 ? 0 : t < 0.6 ? 1 : 2; };
/** Carts standing by a workplace. */
export const cartsAt = (b: Building) => Math.min(3, cartsOf(b));

/** Everything about a building that can be seen from the street, in a few letters. It is painted again only when this changes. */
export function sight(b: Building, day: number): string {
  if (b.gone) return 'gone';
  const w = b.work;
  const site = w ? `${w.is}${stepOf(b)}h${heaps(b)}${w.wait > 8 ? 'z' : ''}>${w.to}` : '';
  return `${b.made ?? ''}${b.closed ? 'c' : ''}w${wearOf(b)}${b.ruin ? `r${w ? 0 : ruinAge(b, day)}` : ''}${site}k${cartsAt(b)}${stack(b) ? `l${stack(b)}` : ''}${openAir(b) ? 'o' : ''}${smithy(b) ? `i${bars(b)}` : millOf(b)}`;
}

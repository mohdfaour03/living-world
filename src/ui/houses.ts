// Every building as a small picture of its own: whole, going up, being mended, worn or in ruins. A picture is painted
// once and kept until what can be seen of the building changes, so a town is quick to paint again.
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { Pix, ink, inks, patch, speck, tone, wobbleX } from './pix.ts';
import { BEAM, COBBLE, DIRT, DOOR, GRASS, FLOWER, GLASS, LEAVES, LINE, MOSS, NEW, ROOF, S, SHUTTER, SNOW, WALL, look, ruinAge, shape, sight, stepOf, wallAt, wearOf } from './looks.ts';
import { millOf, openAir, smithy, stack } from './given.ts';
import { firewood } from './woods.ts';
import { LIME, age, cart, mending, rising, ruin, type Room, type Spot } from './sites.ts';
import { forge, patching, raising, wheelPit, windPlaces, windmill, wreck, type Trade } from './trades.ts';

interface Openings { windows: [number, number, number, number][]; chimney: [number, number] | null }
export interface Sprite extends Openings { pix: Pix; spots: Spot[]; trade?: Trade }

/** Room round the footprint for a tower above, a sign and heaps to the side, and a ladder in front. */
const PAD = { l: 24, r: 24, t: 36, b: 18 };
export const reach = (b: Building) => ({ x: b.x * S - PAD.l, y: b.y * S - PAD.t, w: b.w * S + PAD.l + PAD.r, h: b.h * S + PAD.t + PAD.b });
const blank = (b: Building) => new Pix(b.w * S + PAD.l + PAD.r, b.h * S + PAD.t + PAD.b, PAD.l - b.x * S, PAD.t - b.y * S);

const kept = new Map<string, Sprite>();
/** The picture of a building as it is today. `room`: whether there is space beside it for a trestle and for heaps. */
export function picture(b: Building, season: number, day: number, room: Room): Sprite {
  const key = `${b.type}${b.id}@${b.x},${b.y},${b.w},${b.h}/${season}/${room.left ? 1 : 0}${room.right ? 1 : 0}${b.work ? (room.front === false ? 'n' : 'f') : ''}${stack(b) > 3 ? room.end ?? 1 : ''}${room.river ?? ''}/${sight(b, day)}`;
  const old = kept.get(key);
  if (old) return old;
  if (kept.size > 900) kept.clear();
  const out: Sprite = { pix: blank(b), windows: [], chimney: null, spots: [] };
  const g = out.pix;
  const w = b.work, mill = millOf(b);
  // what makes a smithy or a water mill of it, laid over the plain workshop
  const fit = (to: Pix, windows: Openings['windows']) => { if (smithy(b)) return forge(to, b, season, windows); if (mill) return wheelPit(to, b, season, room.river?.[0] ?? 0, room.river?.[1] ?? 0, windows); };
  if (b.type === 'market') market(g, b, season, day, out);
  else if (mill === 'wind') {
    if (w?.is === 'new') out.spots = raising(g, b, season);
    else if (b.ruin && !w) wreck(g, b, season, day);
    else {
      windmill(g, b, season);
      out.trade = windPlaces(b);
      if (w) out.spots = patching(g, b);
    }
  } else if (w?.is === 'new') {
    const whole = blank(b), then: Openings = { windows: [], chimney: null };
    sound(whole, b, season, then);
    fit(whole, then.windows);
    out.spots = rising(g, whole, then.windows, b.made === 0 ? null : then.chimney, b, season, room);
  } else if (b.ruin && !w) {
    const was = blank(b);
    sound(was, b, season, { windows: [], chimney: null });
    age(was, b, season, 3);
    ruin(g, was, b, season, day);
  }
  else if (w) {
    const was = blank(b), done = blank(b);
    sound(was, b, season, out);
    age(was, b, season, Math.max(1, wearOf(b)));
    sound(done, w.is === 'again' ? { ...b, made: w.to } : b, season, { windows: [], chimney: null });
    out.trade = fit(was, out.windows);
    fit(done, []);
    out.spots = mending(g, was, done, b, season, room);
  } else {
    sound(g, b, season, out);
    age(g, b, season, wearOf(b));
    out.trade = fit(g, out.windows);
  }
  if (b.type === 'house' && !(b.ruin && !w) && w?.is !== 'new') firewood(g, shape(b), stack(b), b.id, season, room.end ?? 1);
  kept.set(key, out);
  return out;
}

/** For looking at one building on its own, away from any town. */
export function building(g: Pix, b: Building, season: number, _out?: unknown, day = 0, room: Room = { left: true, right: true }): Sprite {
  const s = picture(b, season, day, room);
  g.blit(s.pix, b.x * S - PAD.l, b.y * S - PAD.t);
  return s;
}

/** The whole building, as it stands on the day it is finished. */
function sound(g: Pix, b: Building, season: number, out: Openings) {
  const { x0, x1, mid, wallH, foot, eave, top, ridge, half, rise, dx, dw } = shape(b);
  const s = shape(b);
  const L = look(b);
  const roof = ROOF[L.roof];
  const wall = WALL[L.wall];
  const h = (n: number) => hash2(b.id + 1, n);
  const winter = season === 3;

  // --- walls
  for (let y = eave - 1; y < foot; y++) for (let x = x0; x < x1; x++) g.set(x, y, x >= x1 - 2 ? wall[0] : wallAt(L.wall, x, y, s));
  g.rect(x0, foot - 1, x1 - x0, 1, wall[0]);
  if (L.wall === 'plaster' || L.wall === 'ochre') {
    for (let x = x0; x < x1; x += Math.max(8, Math.floor((x1 - x0 - 1) / Math.max(2, b.w)))) g.rect(x, eave, 1, wallH, BEAM);
    g.rect(x1 - 1, eave, 1, wallH, BEAM);
    g.rect(x0, eave + 5, x1 - x0, 1, BEAM);
  }

  if (b.made === 1) for (let x = x0; x < x1; x++) for (let k = 1; k < 4; k++) g.set(x, foot - k, k === 3 || (x + k * 3) % 6 === 0 ? WALL.stone[0] : WALL.stone[1]);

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
      out.windows.push([mid - 1, eave - 5, 3, 4]);
    }
  } else {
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
  const dh = 8;
  g.rect(dx - 1, foot - dh - 1, dw + 2, dh + 1, BEAM);
  g.rect(dx, foot - dh, dw, dh, DOOR[1]);
  g.rect(dx, foot - dh, 1, dh, DOOR[2]);
  if (dw > 5) g.rect(mid, foot - dh, 1, dh, DOOR[0]);
  g.set(dx + dw - 2, foot - 4, ink('#e3bd4b'));
  g.rect(dx - 1, foot, dw + 2, 1, COBBLE[season][2]);
  const wins = out.windows;
  if (b.type !== 'farm') {
    const sh = SHUTTER[Math.floor(h(12) * 4)];
    for (let x = x0 + 4; x + 4 < x1 - 2; x += 9) {
      if (x + 5 > dx - 2 && x - 1 < dx + dw + 2) continue;
      const y = foot - 8;
      if (b.made === 0) { // a hole in the wall with a board to close it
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
    out.chimney = [x + (w >> 1), y - 2];
  };
  if (b.type === 'house' && b.made === 0) {
    // no chimney: the smoke finds its way out through a hole by the ridge
    const x = h(15) < 0.5 ? x0 + 8 : x1 - 12;
    const y = L.front ? top + 6 : top + 3;
    g.rect(x, y, 4, 2, LINE);
    out.chimney = [x + 2, y - 1];
  } else if (b.type === 'house') flue(h(15) < 0.5 ? x0 + 3 : x1 - 7, top - 2, 4, 8);
  else if (b.type === 'workshop') { if (!millOf(b)) flue(x0 + 4, top - 7, 6, 15); }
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

/** Not one building but a row of stalls under striped awnings, each put up, worn and lost by itself. */
function market(g: Pix, b: Building, season: number, day: number, out: Openings) {
  const X = b.x * S, Y = b.y * S;
  const cols = [inks(['#8f2f33', '#c8473f', '#efe3cc']), inks(['#2f4d80', '#4a74ad', '#efe3cc']), inks(['#3c6b3f', '#5d9450', '#efe3cc']), inks(['#8a5a1f', '#d39a37', '#efe3cc'])];
  const goods = inks(['#e0b04a', '#c8473f', '#7fae4a', '#b7784a', '#dfd3b8']);
  const fallen = b.ruin && !b.work, t = fallen ? ruinAge(b, day) : 0, n = wearOf(b);
  const grown = fallen ? [0.5, 0.36, 0.26][t] : 1.1;
  for (let y = 0; y < b.h * S; y++) for (let x = 0; x < b.w * S; x++) {
    const v = patch((X + x) * 3 + b.id * 31, (Y + y) * 3);
    if (fallen && Math.min(x, y, b.w * S - 1 - x, b.h * S - 1 - y) < 3 + t * 2 && speck(x, y) < 0.6) continue;
    g.set(X + x, Y + y, v > grown ? tone(season === 3 ? SNOW : t ? GRASS[season] : MOSS, v * 0.8, x, y) : tone(DIRT[season], 0.35 + patch(X + x, Y + y) * 0.5 + speck(x, y) * 0.2, x, y));
  }
  const nx = b.w > 3 ? 2 : 1, rows = b.h >= 3 ? 2 : 1;
  const sw = Math.floor((b.w * S - 6) / nx), sh = Math.floor((b.h * S - 4) / rows);
  const bare = openAir(b), up = b.work?.is === 'new' || bare ? ((stepOf(b) + (bare ? 0 : 0.5)) / 8) * nx * rows : 99; // stalls finished so far
  for (let r = 0; r < rows; r++) for (let c = 0; c < nx; c++) {
    const x = X + 4 + c * sw, y = Y + 2 + r * sh, w = sw - 4, k = r * nx + c;
    const h = (q: number) => hash2(b.id * 50 + k * 9 + q, 21);
    const share = up - k; // of this one stall
    const wood = up < 99 ? NEW : WALL.wood;
    if (share <= 0 && bare) { // until then a cart, and wares on a sheet
      if (k === nx * rows - 1) { cart(g, x + Math.max(-2, (w - 26) >> 1), y + sh - 2, 'goods', 1, false); continue; }
      g.rect(x + 2, y + sh - 11, w - 2, 7, LIME[1]);
      g.rect(x + 2, y + sh - 11, w - 2, 1, LIME[2]);
      g.shadeRect(x + 3, y + sh - 4, w - 3, 1, 0.75);
      for (let i = 0; i < w - 7; i += 5) { g.rect(x + 4 + i, y + sh - 10 + (i % 2) * 2, 4, 3, goods[(i + k + b.id) % 5]); g.rect(x + 4 + i, y + sh - 8 + (i % 2) * 2, 4, 1, WALL.wood[0]); }
      continue;
    }
    if (share <= 0) { for (const a of [x + 1, x + w - 2]) g.rect(a, y + sh - 6, 1, 4, NEW[2]); continue; }
    if (fallen) { // posts at odd heights, a broken counter, a rag of awning
      for (const a of [x + 1, x + w - 2]) { const tall = Math.round((sh - 5) * Math.max(0, h(a - x) * 1.1 - t * 0.35)); g.rect(a, y + sh - 1 - tall, 2, tall, WALL.wood[0]); g.rect(a, y + sh - 1 - tall, 1, tall, WALL.wood[1]); }
      if (t < 2) { g.rect(x + 3, y + sh - 7, Math.floor(w * (0.7 - t * 0.3)), 2, WALL.wood[1]); g.rect(x + 3, y + sh - 5, Math.floor(w * (0.7 - t * 0.3)), 1, WALL.wood[0]); }
      if (t === 0) for (let j = 0; j < 7; j++) for (let i = 0; i < w * 0.6; i++) if (patch(i * 9 + k * 40, j * 11) > 0.42) g.set(x + 2 + i, y + sh - 14 + j + (i >> 3), Math.floor(i / 4) % 2 ? cols[(k + b.id) % 4][2] : cols[(k + b.id) % 4][0]);
      continue;
    }
    const pal = cols[(k + b.id) % 4];
    g.shadeRect(x + 2, y + sh - 6, w, 6, 0.7);
    g.rect(x + 1, y + 4, 1, sh - 5, wood === NEW ? NEW[1] : BEAM);
    g.rect(x + w - 2, y + 4, 1, sh - 5, wood === NEW ? NEW[0] : BEAM);
    if (share < 0.4) { g.rect(x + 1, y + 4, w - 2, 1, NEW[2]); continue; }
    g.rect(x + 1, y + sh - 9, w - 2, 7, wood[1]);
    g.rect(x + 1, y + sh - 9, w - 2, 1, wood[2]);
    g.rect(x + 1, y + sh - 3, w - 2, 1, wood[0]);
    if (share < 1) { g.rect(x + 1, y + 4, w - 2, 1, NEW[2]); for (let i = 3; i < w - 2; i += 5) g.rect(x + i, y + 1, 1, sh - 13, NEW[1]); continue; }
    if (!b.closed) for (let q = 0; q < w - 5; q += 4) {
      const f = goods[Math.floor(hash2(b.id * 50 + r * 9 + c * 31 + q, 21) * 5)];
      g.rect(x + 3 + q, y + sh - 11, 3, 2, f);
      g.set(x + 3 + q, y + sh - 12, f);
    }
    const ah = Math.max(8, sh - 13);
    for (let j = 0; j < ah; j++) for (let i = 0; i < w; i++) {
      if (n > 1 && patch((x + i) * 9, (y + j) * 9 + b.id) < 0.3 + n * 0.04) { if (i % 7 === 0) g.set(x + i, y + j, BEAM); continue; } // holes in the cloth
      const stripe = Math.floor(i / 4) % 2;
      const snowy = season === 3 && j < ah * 0.5 + wobbleX(i * 5, b.id) * 2;
      g.set(x + i, y + j, snowy ? SNOW[j < 2 ? 3 : 2] : stripe ? pal[2] : pal[j > ah - 4 ? 0 : 1]);
      if (n && patch((x + i) * 7, (y + j) * 7) < 0.36) g.shade(x + i, y + j, 0.82);
    }
    for (let i = 0; i < w; i++) if (Math.floor(i / 4) % 2 === 0) g.set(x + i, y + ah, pal[0]);
    g.rect(x, y - 1, w, 1, LINE);
    out.windows.push([x + (w >> 1) - 1, y + ah + 1, 2, 2]);
  }
}

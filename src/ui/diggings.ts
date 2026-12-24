// Where a town digs its ore and smelts it, as the island map shows it: a pit with its spoil heap, a clay furnace as high as
// a man, and mounds of wood under turf that smoulder into charcoal. And the workshops of a town that can be told apart from
// so far away: a smithy by its fire, a mill by its sails or its wheel.
import type { Realm } from '../sim/realm.ts';
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { LAND } from '../sim/region.ts';
import { heads, herd, millOf, pits, smithy, type Pit } from './given.ts';
import { Pix, inks } from './pix.ts';

const EARTH = [['#4a3425', '#7d5a3a', '#a27a4d', '#5b2f1f'], ['#4a3425', '#806039', '#a9854f', '#5b2f1f'], ['#46301f', '#77532f', '#9a7040', '#5b2f1f'], ['#5a4a40', '#a8a39c', '#e6eef4', '#6b4333']].map(inks);
const CLAY = inks(['#6e4a36', '#a06f4c', '#c99468']), CHAR = inks(['#17141a', '#2c262b', '#463d40']), PALE = inks(['#ded1b0', '#6b4a2b', '#f1ece0']);
export const DW = 30, DH = 22; // art pixels, with the pit's tile in the middle
const sheet = new Map<string, HTMLCanvasElement>();
/** Pit, furnace and two clamps. `cold`: nobody works there any more, the furnace has fallen in and grass is on the heaps. */
function dig(season: number, cold: boolean, kind: number): HTMLCanvasElement {
  const key = `${season}${cold ? 'c' : ''}${kind}`, old = sheet.get(key);
  if (old) return old;
  const g = new Pix(DW, DH, 15, 13), E = EARTH[season], f = kind ? -1 : 1;
  const oval = (x: number, y: number, a: number, b: number, c: number) => { for (let j = -b; j <= b; j++) for (let i = -a; i <= a; i++) if ((i * i) / (a * a + 0.5) + (j * j) / (b * b + 0.5) <= 1) g.set(x + i, y + j, c); };
  oval(0, 1, 13, 6, E[1]); // trodden bare all round
  oval(f * -5, 0, 6, 3, E[2]); oval(f * -5, 0, 5, 2, E[0]); oval(f * -5, 1, 4, 1, E[3]); // the hole, red at the bottom
  for (let j = 0; j < 4; j++) g.rect(f * -5 - 1 + (j & 1), -2 + j, 2, 1, PALE[1]); // a ladder down
  oval(f * -9, -5, 3, 1, E[2]); oval(f * -9, -6, 2, 1, cold ? E[1] : E[3]); // the spoil
  const x = f * 4;
  if (cold) { g.rect(x - 1, -2, 4, 2, CLAY[0]); g.set(x, -3, CLAY[1]); }
  else { g.shadeRect(x - 1, 0, 6, 1, 0.7); g.rect(x - 1, -4, 4, 4, CLAY[1]); g.rect(x, -7, 2, 3, CLAY[1]); g.rect(x - 1, -4, 1, 4, CLAY[2]); g.rect(x + 2, -4, 1, 4, CLAY[0]); g.rect(x + 1, -7, 1, 3, CLAY[0]); g.rect(x, -8, 2, 1, CHAR[0]); g.rect(x, -1, 2, 1, CHAR[0]); }
  for (const [a, b] of [[f * 9, 1], [f * 4, 5]]) { g.shadeRect(a - 2, b + 1, 7, 1, 0.7); oval(a, b - 1, 3, 1, CHAR[cold ? 2 : 1]); g.rect(a - 1, b - 3, 3, 1, CHAR[cold ? 2 : 1]); g.set(a - 1, b - 3, CHAR[2]); if (!cold) g.set(a, b - 3, CHAR[0]); }
  for (let j = 0; j < 3; j++) g.rect(f * -2 + (j & 1), 5 - j, 5, 1, PALE[j === 2 ? 0 : 1]); // cordwood for the next one
  const cv = g.canvas();
  sheet.set(key, cv);
  return cv;
}
const seats = new WeakMap<Pit, [number, number]>();
/** Where to draw a pit, in island tiles. A town is drawn several tiles wide here, so one that is dug right beside it is moved out to its edge, on dry land. */
function seat(R: Realm, p: Pit): [number, number] {
  const old = seats.get(p);
  if (old) return old;
  const G = R.region, s = G.sites[p.by], x = p.i % G.w, y = Math.floor(p.i / G.w);
  let at: [number, number] = [x, y];
  const dry = (a: number, b: number) => [-2, -1, 0, 1, 2].every((d) => { const t = a + d < 0 || b < 0 || a + d >= G.w || b >= G.h ? LAND.DEEP : G.tiles[b * G.w + a + d]; return t > LAND.SHALLOW && t !== LAND.RIVER; });
  if (s && Math.hypot(x - s.x, y - s.y) < 6) {
    const to = Math.atan2(y - s.y, x - s.x);
    let found = false;
    for (let far = 7; far < 10 && !found; far++) for (let k = 0; k < 12 && !found; k++) { // that way if it can be, or else a little further round
      const a = to + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * 0.52, u = Math.round(s.x + Math.cos(a) * far), v = Math.round(s.y + Math.sin(a) * far * 0.85);
      if (dry(u, v)) { at = [u, v]; found = true; }
    }
  }
  seats.set(p, at);
  return at;
}
/** Every place where ore is dug: the picture, then what glows and smokes on it while the town that works it stands.
 * It smokes for 12 days after the last bloom and has fallen in after 48 idle ones: both a GUESS, only for the eye. */
export function diggings(R: Realm, g: CanvasRenderingContext2D, ox: number, oy: number, z: number, k: number, season: number, dark: number) {
  const G = R.region, now = performance.now();
  for (const p of pits(G) ?? []) {
    const [px, py] = seat(R, p), X = Math.round(ox + (px + 0.5) * z), Y = Math.round(oy + (py + 0.5) * z), t = R.site.indexOf(p.by), idle = p.last === undefined ? 0 : R.day - p.last, cold = t < 0 || !!R.ruined[t] || idle > 48, kind = Math.floor(hash2(p.i, 220) * 2), f = kind ? -1 : 1;
    if (X < -40 * k || Y < -40 * k || X > g.canvas.width + 40 * k || Y > g.canvas.height + 40 * k) continue;
    g.drawImage(dig(season, cold, kind), X - 15 * k, Y - 13 * k, DW * k, DH * k);
    if (cold || idle > 12) continue; // a bloom takes them some days, and only a finished one is noted
    const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(X + x * k), Math.round(Y + y * k), w * k, h * k); };
    box(f * 4, -1, 2, 1, Math.floor(now / 190) % 3 ? '#ffb347' : '#ff7a2c');
    if (dark > 0.3) box(f * 4 - 2, -2, 6, 3, 'rgba(255,140,50,0.3)');
    for (const [x, y, n] of [[f * 4, -9, 4], [f * 9, -3, 3], [f * 4, 1, 3]]) for (let q = 0; q < n; q++) { // thick and white from the clamps, thin and grey from the furnace
      const life = (now / 2600 + q / n + hash2(p.i + x, 221)) % 1, w = 1 + Math.round(life * 2);
      box(x + life * 5 + Math.sin(life * 5 + q), y - life * 9, w, w, y === -9 ? `rgba(120,112,110,${(0.55 * (1 - life)).toFixed(2)})` : `rgba(236,234,230,${(0.6 * (1 - life)).toFixed(2)})`);
    }
  }
}

/** The part of a town's key on the map that says which trades and animals it has. */
export const tradesKey = (bs: Building[]) => bs.map((b) => (b.gone ? '' : smithy(b) ? 's' : millOf(b) ? millOf(b)[1] : herd(b) ? Math.min(6, heads(herd(b))) >> 1 : '')).join('');
const SAIL = inks(['#6b4a2b', '#4a3222', '#f1ece0', '#3b80aa', '#efe7d8', '#7a4a30', '#ffb347']);
/** What marks a workshop or a farm from afar, on top of its small house at (x, y). A windmill is drawn whole and says so by returning true. */
export function mark(g: Pix, b: Building, x: number, y: number): boolean {
  const mill = millOf(b), h = herd(b), n = heads(h);
  if (mill === 'wind') { g.shadeRect(x - 1, y + 3, 5, 1, 0.7); g.rect(x, y - 3, 3, 6, SAIL[0]); g.rect(x + 2, y - 3, 1, 6, SAIL[1]); g.rect(x, y - 4, 2, 1, SAIL[1]); return true; }
  if (mill === 'water') { g.rect(x - 4, y + 1, 3, 2, SAIL[3]); g.rect(x - 3, y - 1, 2, 4, SAIL[0]); g.set(x - 4, y, SAIL[1]); g.set(x - 4, y + 1, SAIL[1]); }
  if (smithy(b)) { g.set(x, y + 2, SAIL[6]); g.set(x + 1, y + 2, SAIL[6]); g.rect(x, y - 4, 1, 2, SAIL[1]); }
  if (b.type === 'farm' && n) for (let k = 0; k < Math.min(4, Math.ceil(n / 3)); k++) { const big = k < Math.ceil(((h!.draught + h!.cows) / n) * 3); g.rect(x + 4 + (k & 1) * 3, y - 1 + (k >> 1) * 2, 2, 1, SAIL[big ? 5 : 4]); }
  return false;
}

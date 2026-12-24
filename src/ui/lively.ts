// What moves in a town besides people going about: a plough team in the field, a smith and his striker at the anvil, a mill
// at work and those who wait there, and the animals. Whether any of it happens is the simulation's business; here it is
// only given a place and a pace. The pace is that of the world: it all stands still when the world does.
import type { Simulation } from '../sim/sim.ts';
import type { Building } from '../sim/types.ts';
import { hash2 } from '../sim/rng.ts';
import { beast, show, type Beast, type Pen, type Stance } from './beasts.ts';
import { grinding, haying, herd, kitOfPlace, turning, yoked } from './given.ts';
import { S } from './looks.ts';
import type { Pose } from './folk.ts';
import type { Trade } from './trades.ts';

/** Where somebody is at such work, in art pixels, and how they hold themselves. */
export interface Post { x: number; y: number; dir: number; pose: Pose; kit: string }
export interface Team { x: number; y: number; dir: 2 | 3; n: number; coat: number; from: number }
const step = (t: number): Pose => (Math.floor(t * 4) % 2 ? 'stand' : Math.floor(t * 2) % 2 ? 'step1' : 'step2');

/** The working people of a farm who are out in its field now. */
const afield = (sim: Simulation, b: Building) => b.occupants.filter((id) => sim.people[id]?.act.kind === 'work');
/** Oxen in front of a plough: to and fro along the ridges in spring, one furrow after another. Null where there is nothing to pull it, no plough, or nobody to drive.
 * The rules do not say which day a field is ploughed: that it is spring, and two or four oxen by the width of the field, is a GUESS. */
export function ploughing(sim: Simulation, b: Building, clock: number): Team | null {
  const f = b.field, ox = yoked(b), kit = kitOfPlace(b);
  if (!f || sim.season || ox < 1 || b.closed || b.ruin || (kit && kit.plough < 0.05) || !afield(sim, b).length) return null;
  const n = Math.min(ox, f.w > 6 ? 4 : 2), ahead = n > 2 ? 60 : 38, run = f.w * S - ahead - 18;
  const t = clock * 7 + hash2(b.id, 200) * 900, lap = Math.floor(t / (run + 10)), at = Math.min(run, t - lap * (run + 10)), left = lap % 2 === 0;
  const y = f.y * S + 18 + (lap % Math.floor((f.h * S - 24) / 8)) * 8; // a ridge is eight pixels wide
  const from = left ? (f.x + f.w) * S - 16 : f.x * S + 16;
  return { x: left ? from - at : from + at, y, dir: left ? 2 : 3, n, coat: b.id, from };
}

/** Everybody who has such a place now, by id. `trades`: where the fire, the anvil and the doors are. */
export function posts(sim: Simulation, trades: Map<number, Trade>, pens: Map<number, Pen>, clock: number): { at: Map<number, Post>; teams: Team[]; sacks: [number, number][]; sparks: [number, number, number][] } {
  const at = new Map<number, Post>(), teams: Team[] = [], sacks: [number, number][] = [], sparks: [number, number, number][] = [];
  if (sim.season === 0) for (const b of sim.world.byType.farm) {
    const t = ploughing(sim, b, clock);
    if (!t) continue;
    const [man, boy] = afield(sim, b), f = t.dir === 2 ? -1 : 1, pose = step(clock);
    teams.push(t);
    at.set(man, { x: t.x - f * 15, y: t.y + 2, dir: t.dir, pose, kit: 'stilts' });
    if (boy !== undefined) at.set(boy, { x: t.x + f * (t.n > 2 ? 30 : 13), y: t.y + 10, dir: t.dir, pose, kit: 'goad' });
  }
  // Hay is made in the meadows outside the town, which this map does not show: they are seen where it is brought to, by the stack.
  if (sim.season === 1 || sim.season === 2) for (const p of sim.living) if (haying(p) && p.act.arrived) {
    const pen = pens.get(p.act.dest), spot = pen?.hay ?? pen?.spots[0], s = (clock * 0.7 + hash2(p.id, 208)) % 1;
    if (spot) at.set(p.id, { x: spot[0] - 17 + (p.id % 3) * 4, y: spot[1] + 3 + (p.id % 2) * 5, dir: 3, pose: s < 0.5 ? 'up' : 'down', kit: 'scythe' });
  }
  for (const [id, t] of trades) {
    const b = sim.world.buildings[id], here = b.occupants.filter((q) => sim.people[q]?.act.kind === 'work');
    if (t.anvil && t.post) here.slice(0, 2).forEach((q, k) => { // the smith, and the striker across from him: blow by turns
      const s = (clock * 1.1 + k * 0.5) % 1, down = s >= 0.5;
      at.set(q, { x: t.anvil![0] + (k ? -10 : 11), y: t.anvil![1] + 6, dir: k ? 3 : 2, pose: down ? 'down' : 'up', kit: 'hammer' });
      if (down && s < 0.85) sparks.push([t.anvil![0], t.anvil![1], (s - 0.5) / 0.35]);
    });
    if (!t.hub) continue;
    if (here.length && t.post && turning(sim, b)) { const s = (clock * 0.22 + hash2(id, 201)) % 1, f = s < 0.5 ? s * 2 : 2 - s * 2; at.set(here[0], { x: t.post[0] + Math.round(f * 16), y: t.post[1], dir: s < 0.5 ? 3 : 2, pose: step(clock), kit: s < 0.5 ? '' : 'sack' }); }
    b.occupants.filter((q) => sim.people[q] && grinding(sim.people[q])).slice(0, t.queue.length).forEach((q, k) => {
      const [x, y] = t.queue[k];
      at.set(q, { x, y, dir: k % 3 === 1 ? 0 : 2, pose: k % 3 === 2 ? 'sit' : 'stand', kit: '' });
      sacks.push([x + 5, y]);
    });
  }
  return { at, teams, sacks, sparks };
}

/** One beast of a pen on this frame: its picture and where its feet are. */
export interface Grazer { cv: HTMLCanvasElement; x: number; y: number; small: boolean; pale: boolean }
/** The animals of one place, wandering a little and cropping the grass. `out`: draught animals that are at the plough or on the road. */
export function grazing(sim: Simulation, b: Building, pen: Pen, time: number, out: number): Grazer[] {
  const h = herd(b), all: Grazer[] = [];
  if (!h || !pen.spots.length) return all;
  const night = sim.hour < 5.5 || sim.hour > 20.5, cold = sim.season === 3;
  if ((night && (cold || !pen.fence)) || (cold && (sim.hour < 8 || sim.hour > 16))) return all; // under the roof; the hours are a GUESS
  const list = show({ ...h, draught: Math.max(0, h.draught - out) }, pen.fence ? pen.spots.length : pen.spots.length * 2);
  let place = 0;
  list.forEach((what: Beast, k) => {
    const small = what === 'sheep' || what === 'lamb' || what === 'calf', seed = b.id * 97 + k * 13 + 1;
    const [sx, sy] = pen.spots[Math.floor(place) % pen.spots.length], side = small ? (place % 1 ? 6 : -6) : 0;
    place += small && (what !== 'calf' || !pen.fence) ? 0.5 : 1;
    // a few steps now and then, and head down in between
    const t = time / 36 + hash2(seed, 198), n = Math.floor(t), f = Math.min(1, (t - n) / 0.22), off = (q: number, r: number) => (hash2(seed + (q & 1023) * 7919, r) - 0.5) * (r === 199 ? 12 : 6);
    const x0 = off(n - 1, 199), x1 = off(n, 199), y0 = off(n - 1, 202), y1 = off(n, 202), mood = hash2(seed + n * 31, 203), moving = f < 1;
    const stance: Stance = moving ? (Math.floor(time * 1.5 + k) % 2 ? 'step' : 'stand') : night ? 'lie' : cold || mood < 0.62 ? 'graze' : mood < 0.85 || small ? 'stand' : 'lie';
    all.push({ cv: beast(what, b.id * 3 + k, x1 < x0 ? 2 : 3, stance), x: Math.round(sx + side + x0 + (x1 - x0) * f), y: Math.round(sy + (small ? (place % 1 ? 2 : -1) : 0) + y0 + (y1 - y0) * f), small, pale: what === 'sheep' || what === 'lamb' });
  });
  return all;
}

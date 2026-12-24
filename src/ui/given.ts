// What the rules for wood, roads, boats and helping hands leave behind for the eye, read in one place. Any of it may be
// missing, in a world that runs without the rule or was saved before it: then nothing is known, and it looks as it used to.
import type { Party, Realm } from '../sim/realm.ts';
import type { Region, Route } from '../sim/region.ts';
import type { Simulation } from '../sim/sim.ts';
import type { Building, Person } from '../sim/types.ts';

// ------------------------------------------------------------------ wood
/** Two more kinds of ground in a town: trees felled, and trees growing back. */
export const STUMPS = 9, SAPLINGS = 10;
type Hearth = Building & { logs?: number; cold?: boolean };
/** Days of firewood stacked at a house, or undefined where nobody counts them. */
export const logs = (b: Building) => (b as Hearth).logs;
/** Nothing to burn today. */
export const cold = (b: Building) => !!(b as Hearth).cold;
/** How big the stack looks, 0 to 5. A winter has twelve days: from 4 on it would last through one. */
export const stack = (b: Building) => { const n = logs(b) ?? 0; return n < 0.5 ? 0 : n < 4 ? 1 : n < 8 ? 2 : n < 12 ? 3 : n < 20 ? 4 : 5; };

// ------------------------------------------------------------------ roads
export interface Bridge { i: number; at: number; of: number; stone?: boolean }
type Ways = Region & { cleared?: Uint8Array; worn?: Float32Array; bridges?: Bridge[] };
/** Whether roads here are trodden, made and lost, or simply there. */
export const roadsMade = (G: Region) => (G as Ways).worn !== undefined || (G as Ways).bridges !== undefined;
export const bridges = (G: Region) => (G as Ways).bridges;
/** Woods on the island: 0 as they were, 1 felled, 2 growing back. */
export const cleared = (G: Region) => (G as Ways).cleared;
/** How far a road has gone back to grass, 0 not at all to 1. */
export const lost = (G: Region, i: number) => Math.max(0, Math.min(1, (G as Ways).worn?.[i] ?? 0));

// ------------------------------------------------------------------ boats
export const boatsOf = (b: Building) => Math.max(0, Math.floor(((b as Building & { boats?: number }).boats ?? 0) + 0.999)); // half worn out is still a boat, as with carts
export const boatsKnown = (sim: Simulation) => sim.world.buildings.some((b) => (b as Building & { boats?: number }).boats !== undefined);
export const boatsIn = (sim: Simulation) => { let n = 0; for (const b of sim.world.buildings) if (!b.gone) n += boatsOf(b); return n; };
const most = new WeakMap<object, number>();
/** How far the boat being made here has got: -1 there is none, 0 the keel, 1 her ribs, 2 half planked, 3 nearly done. */
export function onStocks(b: Building): number {
  const o = b.making?.find((x) => (x.is as string) === 'boat');
  if (!o) return -1;
  const all = Math.max(o.left, (o as { all?: number }).all ?? 0, most.get(o) ?? 0); // the most work that was ever left to do is all there was
  most.set(o, all);
  return o.left >= all ? 0 : Math.min(3, 1 + Math.floor((1 - o.left / all) * 3));
}
/** The way a party takes over water, if it does. */
export const seaWay = (p: Party) => (p as Party & { sea?: Route }).sea;
/** Where a party is, in island tiles, and which way it is heading. */
export function place(R: Realm, p: Party, back = 0): [number, number] {
  const f = (R.tick - p.start) / Math.max(1, p.end - p.start), G = R.region, sea = seaWay(p);
  if (!sea) return G.along(p.kind === 'settlers' ? G.route(R.site[p.from], p.to) : R.route(p.from, p.to), f); // the way home retraces the way out
  const s = G.sites[R.site[p.from]], n = sea.path.length, far = (i: number) => Math.hypot((sea.path[i] % G.w) - s.x, Math.floor(sea.path[i] / G.w) - s.y);
  const g = Math.max(0, Math.min(1, f)) * (n - 1) - back; // `back`: so many tiles behind the boat, for its wake
  return G.along(sea, (far(0) <= far(n - 1) ? g : n - 1 - g) / Math.max(1, n - 1));
}

// ------------------------------------------------------------------ helping hands
/** At work on a house of their own, or on a neighbour's. */
export const raising = (p: Person) => (p.act.kind as string) === 'raise';
/** Who came to help today: people of this town, by id. */
export const helpers = (sim: Simulation, b: Building) => ((b.work as { help?: number[] } | undefined)?.help ?? []).filter((id) => sim.people[id]);

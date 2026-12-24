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
/** Firewood stacked at a house, in days of an ordinary home's fire over the year, or undefined where nobody counts it. */
export const logs = (b: Building) => (b as Hearth).logs;
/** Nothing to burn today. */
export const cold = (b: Building) => !!(b as Hearth).cold;
/** Somebody out for wood: on the way there, cutting, or on the way home with it, on their back or with a cart. */
export function fetching(p: Person): { cutting: boolean; load: boolean; cart: boolean } | null {
  const a = p.act as Person['act'] & { load?: number; cart?: boolean };
  return (a.kind as string) === 'wood' ? { cutting: a.arrived && a.load === undefined, load: (a.load ?? 0) > 0, cart: !!a.cart } : null;
}
/** As much as they like to have by them there; failing that what an ordinary home burns in the twelve days of a winter, at one and a half times what it takes over the year (woods.ts). */
export const wanted = (b: Building) => Math.max(1, (b as Building & { keep?: number }).keep || 18);
/**
 * How big the stack looks, 0 to 5, a cubic metre to a step: low by the door, along the wall, on both sides, and a lean-to beside the house.
 * A day's fire is 3 tonnes a year / 48, at 0.65 tonnes a cubic metre (woods.ts), and seven tenths of a stack are wood (a GUESS): 0.14 cubic metres.
 */
export const stack = (b: Building) => { const n = logs(b) ?? 0; return n < 0.5 ? 0 : Math.min(5, 1 + Math.floor(n / 7.3)); };

// ------------------------------------------------------------------ roads
export interface Bridge { i: number; at: number; of: number; stone?: boolean }
interface Gang { ids: number[]; i: number; start: number; till: number; fund?: number }
type Ways = Region & { cleared?: Uint8Array; worn?: Float32Array; bridges?: Bridge[]; paved?: { i: number; wear: number }[]; gangs?: Gang[] };
/** Whether roads here are trodden, made and lost, or simply there. */
export const roadsMade = (G: Region) => (G as Ways).worn !== undefined || (G as Ways).bridges !== undefined;
export const bridges = (G: Region) => (G as Ways).bridges;
/** Woods on the island: 0 as they were, 1 felled, 2 growing back. */
export const cleared = (G: Region) => (G as Ways).cleared;
const PATH = 0.2, BARE = 0.5; // how bare the ground is where a line begins to show, and from where it is a track (ways.ts)
/** How much grass is still or again in a road, 0 none to 1: `worn` says how bare the ground is, and a made road has a wear of its own. */
export function lost(G: Region, i: number): number {
  const { worn, paved } = G as Ways, k = G.road[i];
  if (!worn || !k) return 0;
  const n = k === 1 ? (BARE - worn[i]) / (BARE - PATH) : k === 2 ? (0.7 * (0.95 - worn[i])) / (0.95 - BARE) : 0.8 * (paved?.find((p) => p.i === i)?.wear ?? 0);
  return Math.max(0, Math.min(1, n));
}
/** Townsfolk out mending a road, or camping at a river to build a bridge. The time they take includes the way there and back. */
export const gangs = (G: Region, tick: number) => ((G as Ways).gangs ?? []).map((g) => ({ i: g.i, n: Math.min(4, g.ids.length), camp: g.fund !== undefined, f: (tick - g.start) / Math.max(1, g.till - g.start) })).filter((g) => g.f > 0.15 && g.f < 0.85);

// ------------------------------------------------------------------ boats
/** Carts and boats are kept as the life left in them: two of them half worn out are 1.0. One that is worn is still one that stands there. */
const whole = (life = 0) => Math.max(0, Math.ceil(life - 0.001));
export const cartsOf = (b: Building) => whole(b.carts);
export const boatsOf = (b: Building) => whole((b as Building & { boats?: number }).boats);
export const boatsKnown = (sim: Simulation) => sim.world.buildings.some((b) => (b as Building & { boats?: number }).boats !== undefined);
export const boatsIn = (sim: Simulation) => { let n = 0; for (const b of sim.world.buildings) if (!b.gone) n += boatsOf(b); return n; };
const HULL = 13; // days of work in a boat, as in tools.ts. If that changes, only the steps of this picture are a little off
/** How far the boat being made here has got: -1 there is none or its timber has not come, 0 the keel, 1 her ribs, 2 half planked, 3 nearly done. */
export function onStocks(b: Building): number {
  const o = b.making?.find((x) => (x.is as string) === 'boat' && x.goods <= 0);
  return o ? Math.max(0, Math.min(3, Math.floor((1 - o.left / HULL) * 4))) : -1;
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
/** A market place where nothing has been put up yet: they trade off a cart and a sheet on the ground. */
export const openAir = (b: Building) => !!(b as Building & { stalls?: boolean }).stalls;
/** At work on a house of their own, or on a neighbour's. */
export const raising = (p: Person) => (p.act.kind as string) === 'raise';
/** Who came to help today: people of this town, by id. */
export const helpers = (sim: Simulation, b: Building) => ((b.work as { help?: number[] } | undefined)?.help ?? []).filter((id) => sim.people[id]);

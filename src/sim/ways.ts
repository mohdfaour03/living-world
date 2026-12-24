// Roads that are made. Nobody draws a road here. Feet and wheels wear the ground bare along the way a party takes, bare ground
// is easier going, so the next party comes the same way; what nobody uses grows over. A river has to be forded until the towns
// that lose by it pay for a bridge, and a stretch of made road is there because a town turned out to make it.
// Written down here: how fast ground wears and heals, what mud and high water cost, that every household owes the road a day a
// year, and that a bridge goes up when it saves its price in ten years. Not written anywhere: where the roads run, which of them
// come together, how many there are, which rivers are bridged, or how much made road a town can keep.
import { COST, LAND, TRACK, TRAVEL_PER_DAY, type Region } from './region.ts';
import type { Party, Realm } from './realm.ts';
import { FOOD_PAR, GOODS_PAR, isPublic, type Simulation } from './sim.ts';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, TICKS_PER_DAY, type Building, type Person } from './types.ts';
import { clamp01, hash2 } from './rng.ts';
import { borrow, grip } from './tools.ts';

/**
 * Switches. With `worn` off the world is the one it was before this file, byte for byte, and the others do nothing.
 * worn: ways are trodden and grow over. bridges: rivers are forded until somebody bridges them. roads: a town turns out to make
 * and mend the road. mud: soft ground is heavy going in winter where no road was made.
 */
export const WAYS = { worn: true, bridges: true, roads: true, mud: true };

/**
 * People walking by until half the plants are gone, by kind of ground (the order of LAND). Forest floor 75 to 200, tougher kinds
 * 400 to 800 (Cole, Montana). Grass still had 72% left after 1,600, so 2,000 is a GUESS beyond his figures, and so are sand and the river bank.
 */
const HALF = [0, 0, 2000, 100, 800, 800, 2000, 200];
const CART = 10; // a horse and a loaded cart wear the ground like so many people on foot (a GUESS)
const REAL = 6; // a day here stands for about six real ones, so a trader's journey stands for six
/** Years until half the wear is gone: 1 for a light path (a GUESS). For ground worn hard it is set so that the line fades from sight in 20 (10 to 45, closed campsites and old log trails). */
const LIGHT = 1, HARD = 24;
const PATH = 0.2, BARE = 0.5; // from where a line can be seen, and from where it is a track. Names for the map: the going depends on the wear itself
/** Winter carriage cost 35% more than summer's on roads nobody had improved (Bogart 2004). On open ground a horse moved a third of the load in mud (Baker, at second hand): twice as bad as dry, a GUESS. */
const MUD = { track: 1.35, open: 2 };
const KEPT = 0.7; // effort on a made road against a track. Carriage cost half on 18th-century turnpikes; a village road was worse made (a GUESS)
/** Fording costs what it did before, and in winter and spring the water is up: closed one day in eight, for two days (a GUESS; the evidence says 5 to 30% of winter days). */
const HIGH = 6; // a quarter of a day
const MILE = 2.5; // tiles to a mile: a cart did 17 miles a day in 1283, and does 24 / 0.55 = 44 tiles here
const ROAD = { days: 80 / MILE, mend: (5 / MILE) * 3, lasts: 3 }; // a mile takes 500 real days to make and 30 a year to keep, and is a rutted track again in 3 years (all GUESSES)
const HEART = 0.5; // how much of a day owed to the road gets done: people came late, or sent a boy (a GUESS)
/** A timber bridge for carts: about half a framed house (a GUESS, no account was found). Without care it rots in 15 years (a GUESS). */
const BRIDGE = { days: 10, goods: 6, lasts: 15 };
const FLOOD = 1 / 53; // chance in a year that a flood takes it: Chester's fell in 1227, 1279, 1346 and by 1387
const CREW = 4; // to lift the beams (a GUESS)
const DUE = 0.3; // how worn a thing is when it is seen to, as in works.ts (a GUESS)
const YEARS = 10; // what a thing saves in ten years is what it is worth: money lent on land brought about a tenth a year (from memory, a GUESS)
const CARTER = 2; // a carter with two horses cost 6d a day around 1280, a craftsman 3d
const MEALS = 1.7; // a day
const TRIPS = 15; // cargoes a town sends out in a year: 10 to 21 were counted in seven small worlds. Only for how a world begins

/** Something made on one tile: a bridge, or a stretch of road. */
export interface Made {
  i: number;
  at: number; // days of work done, and to do
  of: number;
  wear: number; // 0 sound, 1 gone
  since?: number; // the day it was finished
  by: number; // the site of the town that made it
  stone?: boolean; // never yet: by these prices timber is always the better bargain, and nobody here gives a bridge for their soul
}
export interface Ford { i: number; by: number[] } // crossings in a year, by the site they came from
/** People of one town out at work: for the day on the road, or camping at a river, in which case they were hired for a sum. */
export interface Gang { id: number; w: number; ids: number[]; i: number; start: number; till: number; work: number; fund?: number }

// ---------------------------------------------------------------- the ground
/** So many people walk this way. `trips` is how many parties that is to the towns, who count what passes. */
function walk(G: Region, path: number[], passes: number, trips: number, site: number) {
  for (const i of path) {
    const t = G.tiles[i];
    if (!COST[t]) continue; // straight across country, in region.route, may be straight across a bay
    G.worn![i] = 1 - (1 - G.worn![i]) * 2 ** (-passes / HALF[t]);
    G.use![i] += trips;
    if (t !== LAND.RIVER || !trips) continue;
    let f = G.fords.find((x) => x.i === i);
    if (!f) G.fords.push((f = { i, by: G.sites.map(() => 0) }));
    f.by[site] += trips;
  }
}
/** Every party that sets out treads the way it takes. */
export function tread(R: Realm, p: Party) {
  if (!WAYS.worn || (p as { sea?: unknown }).sea) return;
  const G = R.region;
  const way = p.kind === 'settlers' ? G.route(R.site[p.from], p.to) : R.route(p.from, p.to);
  const feet = p.people.length + p.group.length + (p.cart || p.kind === 'aid' ? CART : 0);
  walk(G, way.path, feet * (p.kind === 'caravan' ? REAL : 1), 1, R.site[p.back ? p.to : p.from]);
}
/** Plants come back, quickly on a light path and slowly on hard ground. */
function regrow(G: Region, years: number) {
  const W = G.worn!;
  for (let i = 0; i < W.length; i++) if (W[i]) {
    W[i] *= 2 ** (-years / (LIGHT + (HARD - LIGHT) * W[i] ** 2));
    if (W[i] < 0.01) W[i] = 0;
  }
}
/** Work the routes out afresh over the ground as it is now. */
export function survey(G: Region, live: number[]) {
  if (!G.worn) wearIn(G, live);
  const high = G.season === 3 || G.season === 0, cost = new Float64Array(G.tiles.length);
  for (let i = 0; i < cost.length; i++) {
    const t = G.tiles[i], w = G.worn![i], c = COST[t];
    const mud = WAYS.mud && G.season === 3 && (t === LAND.PLAIN || t === LAND.FOREST);
    if (c) cost[i] = t === LAND.RIVER && WAYS.bridges ? c + (high ? HIGH : 0) : c * (G.bump(i) * (mud ? MUD.open : 1) * (1 - w) + TRACK * (mud ? MUD.track : 1) * w);
  }
  for (const p of G.paved ?? []) if (p.since !== undefined) cost[p.i] += (COST[G.tiles[p.i]] * TRACK * KEPT - cost[p.i]) * (1 - p.wear);
  for (const b of G.bridges!) if (b.since !== undefined) cost[b.i] = TRACK;
  G.chart(live, (_i, j) => cost[j]);
  const made = new Set((G.paved ?? []).filter((p) => p.since !== undefined).map((p) => p.i));
  for (let i = 0; i < cost.length; i++) {
    const k = made.has(i) ? 3 : G.worn![i] >= BARE ? 2 : G.worn![i] >= PATH ? 1 : 0;
    if (G.road[i] !== k) { G.road[i] = k; G.version++; }
  }
}
/**
 * How a world begins: as if its towns had always been there. On untouched ground each sends out as many cargoes as towns here do,
 * more of them the nearer a town is (one over the days of the journey), and they tread it by the rules above for 18 years, the
 * routes being worked out again every three. Bridges stand where the rule below would have had them, of every age.
 */
function wearIn(G: Region, live: number[]) {
  G.worn = new Float32Array(G.tiles.length);
  G.use = new Float32Array(G.tiles.length);
  G.bridges = [];
  G.paved = undefined;
  G.gangs = [];
  G.season = 0;
  for (let round = 0; round < 6; round++) {
    survey(G, live);
    G.use.fill(0);
    G.fords = [];
    for (let y = 0; y < 3; y++) {
      for (const a of live) {
        const to = live.filter((b) => b !== a).map((b) => G.route(a, b));
        const all = to.reduce((s, r) => s + 1 / r.days, 0);
        for (const r of to) walk(G, r.path, (2 * TRIPS * REAL * (1 + CART)) / r.days / all, y ? 0 : (2 * TRIPS) / r.days / all, a);
      }
      regrow(G, 1);
    }
    if (!WAYS.bridges) continue;
    G.bridges = G.fords.flatMap((f) => {
      const by = live.reduce((x, y) => (reach(G, y, f.i) < reach(G, x, f.i) ? y : x));
      return worth(f.by.reduce((s, n) => s + n, 0), 9) * YEARS < bid(reach(G, by, f.i), 1, 9, GOODS_PAR, FOOD_PAR).cost ? [] : [{ i: f.i, at: BRIDGE.days, of: BRIDGE.days, wear: DUE * hash2(f.i, 71), since: 0, by }];
    });
  }
}

// ---------------------------------------------------------------- hands
/** Days from a town to a tile, along the road it lies on. */
function reach(G: Region, site: number, i: number): number {
  let d = Infinity;
  for (let b = 0; b < G.sites.length; b++) {
    const r = b === site ? undefined : G.routes.get(site * 100 + b), k = r ? r.path.indexOf(i) : -1;
    if (k >= 0) d = Math.min(d, (r!.days * k) / Math.max(1, r!.path.length - 1));
  }
  return d;
}
const busy = (sim: Simulation) => new Set(sim.world.buildings.flatMap((b) => b.work?.crew ?? []));
const able = (sim: Simulation, p: Person) =>
  p.alive && !p.away && !p.sick && !p.pregnant && !p.nurse && !p.starving && p.jailUntil <= sim.tick && p.id !== sim.mayor && sim.age(p) >= 16 && sim.age(p) < 60;
const wages = (sim: Simulation) => { const W = sim.world.byType.workshop; return W.length ? W.reduce((s, w) => s + w.wage, 0) / W.length : 9 * sim.wageLevel; };
function send(R: Realm, g: Omit<Gang, 'id' | 'start'>, note: string) {
  const sim = R.towns[g.w], id = R.seq++;
  R.region.gangs.push({ ...g, id, start: R.tick });
  for (const k of g.ids) { sim.sendAway(sim.people[k], id); sim.log(sim.people[k], note); }
}
/** Their work is done, and they walk in at the gate. */
function home(R: Realm, g: Gang) {
  const G = R.region, sim = R.towns[g.w], ticks = R.tick - g.start;
  G.gangs = G.gangs.filter((x) => x !== g);
  const back = g.ids.map((id) => sim.people[id]).filter((p) => p.alive);
  for (const p of back) {
    const { hunger, energy } = p;
    sim.bringHome(p);
    // at a river they ate what was bought for them and slept there; a day on the road is a day's work like any other (rates as in mind.ts)
    p.hunger = g.fund === undefined ? Math.max(0, hunger - ticks * 0.0072 * p.mods.appetite) : hunger;
    if (g.fund === undefined) { p.energy = Math.max(0, energy - ticks * 0.0098); continue; }
    const each = g.fund / back.length;
    p.money += each;
    p.earned += each;
    p.incomeYear += each;
  }
  if (g.fund === undefined) return void lay(R, g.w, back.length ? g.work : 0);
  if (!back.length) sim.treasury += g.fund;
  const b = G.bridges!.find((x) => x.i === g.i);
  if (!b || !back.length) return;
  b.at = b.of;
  b.wear = 0;
  if (b.since !== undefined) return;
  b.since = R.day;
  const by = G.fords.find((f) => f.i === g.i)?.by ?? [], other = R.live().filter((k) => k !== g.w && by[R.site[k]] > 0).sort((x, y) => by[R.site[y]] - by[R.site[x]])[0];
  R.event('bridge', g.w, { b: other });
  G.connect(R.live().map((k) => R.site[k]));
}
/** A town is being given up: whoever is out at work comes back first, to go with the others. */
export function recall(R: Realm, w: number) {
  for (const g of R.region.gangs.filter((x) => x.w === w)) home(R, g);
}

// ---------------------------------------------------------------- the road
/**
 * What the road out of town needs most, as far as half way to the next town: a made stretch that is worn, or else one half done,
 * or else the most used piece of track. Nobody chose to begin at the gate; that is where the ways come together.
 */
function next(R: Realm, w: number): Made | null {
  const G = R.region, a = R.site[w];
  let best: { rank: number; use: number; s: number; i: number; p?: Made } | null = null;
  for (const b of R.live()) if (b !== w) {
    const path = G.route(a, R.site[b]).path;
    for (let s = 1; s <= path.length / 2; s++) {
      const i = path[s], p = G.paved!.find((x) => x.i === i), use = G.use![i];
      if (G.tiles[i] === LAND.RIVER || !COST[G.tiles[i]] || (p ? p.since !== undefined && p.wear < DUE : G.worn![i] < BARE)) continue;
      const rank = !p ? 0 : p.since === undefined ? 1 : 2;
      if (!best || rank > best.rank || (rank === best.rank && (use > best.use || (use === best.use && s < best.s)))) best = { rank, use, s, i, p };
    }
  }
  if (!best) return null;
  if (!best.p) G.paved!.push((best.p = { i: best.i, at: 0, of: ROAD.days, wear: 0, by: a }));
  return best.p;
}
/** So many days of work go into it. */
function lay(R: Realm, w: number, days: number) {
  while (days > 1e-9) {
    const p = next(R, w);
    if (!p) return;
    const fresh = p.since === undefined, all = fresh ? p.of - p.at : p.wear * ROAD.mend, d = Math.min(days, all);
    days -= d;
    if (!fresh) p.wear = d === all ? 0 : p.wear - d / ROAD.mend;
    else if ((p.at += d) >= p.of - 1e-9) { p.at = p.of; p.since = R.day; }
  }
}
/** What a town's days would keep up is what it has when the record begins. */
function firstRoads(R: Realm) {
  R.region.paved = [];
  for (const w of R.live()) for (let n = Math.floor((homes(R.towns[w]).length * HEART) / (ROAD.mend / ROAD.lasts)); n > 0; n--) {
    const p = next(R, w);
    if (p) Object.assign(p, { at: p.of, since: 0, wear: DUE * hash2(p.i, 73) });
  }
  R.region.connect(R.live().map((k) => R.site[k]));
}
const homes = (sim: Simulation) => sim.world.byType.house.filter((h) => h.residents.length);
/**
 * Every household owes the road one day a year (four real days by the law of 1555, six from 1562; before that custom, which was
 * looser). It sends whoever can best be spared, unpaid, at the end of spring when the seed is in, a sixth of the houses each day.
 */
function duty(R: Realm, w: number) {
  const sim = R.towns[w], at = next(R, w), on = busy(sim);
  if (!at) return;
  const ids = homes(sim).filter((h) => (h.id + sim.day) % 6 === 0).flatMap((h) => h.residents.map((id) => sim.people[id]).filter((p) => able(sim, p) && !on.has(p.id)).sort((a, b) => +(a.jobId >= 0) - +(b.jobId >= 0) || a.id - b.id).slice(0, 1).map((p) => p.id));
  if (!ids.length) return;
  const work = ids.reduce((s, id) => s + grip(borrow(sim, sim.people[id], HEART)), 0) * HEART;
  send(R, { w, ids, i: at.i, till: R.tick + 60, work }, 'road_duty'); // from eight to six
}

// ---------------------------------------------------------------- bridges
/** A year of these crossings with a bridge instead of a ford, high water and low, at what a cart costs on the road. */
const worth = (trips: number, wage: number) => (trips * (COST[LAND.RIVER] + HIGH / 2 - TRACK) * CARTER * wage) / TRAVEL_PER_DAY;
/** What it takes to do so much of a bridge this far from home: they camp there until it is done. */
function bid(dist: number, part: number, wage: number, goods: number, food: number) {
  const stay = 2 * dist + (BRIDGE.days * part) / CREW, eat = CREW * MEALS * stay;
  return { stay, eat, goods: BRIDGE.goods * part, cost: CREW * stay * wage + BRIDGE.goods * part * goods + eat * food };
}
const spare = (sim: Simulation) => sim.treasury - 150 - sim.businesses.reduce((s, b) => s + (isPublic(b) ? b.wage * b.employees.length * 6 : 0), 0); // as in works.ts
const stock = (from: Building[], key: 'stockFood' | 'stockGoods') => from.reduce((s, b) => s + b[key], 0);
/** Bought where it is made. What it came to. */
function take(from: Building[], key: 'stockFood' | 'stockGoods', want: number, each: number): number {
  const all = stock(from, key);
  for (const b of from) { const q = (want * b[key]) / all; b[key] -= q; b.cash += q * each; }
  return want * each;
}
/** Is this crossing worth a bridge, or its bridge worth mending, to the towns that use it? Then those that can pay do, each by its use, and the nearest sends the hands. */
function build(R: Realm, f: Ford) {
  const G = R.region, old = G.bridges!.find((b) => b.i === f.i);
  if ((old?.since !== undefined && old.wear < DUE) || G.gangs.some((g) => g.i === f.i && g.fund !== undefined)) return;
  const users = R.live().filter((k) => f.by[R.site[k]] > 0);
  const far = new Map(users.map((k) => [k, reach(G, R.site[k], f.i)])), w = users.sort((a, b) => far.get(a)! - far.get(b)!)[0];
  if (w === undefined || far.get(w) === Infinity) return;
  const sim = R.towns[w], W = sim.world.byType, m = W.market[0], pay = wages(sim), nails = m?.priceGoods ?? GOODS_PAR, bread = m?.priceFood ?? FOOD_PAR;
  const part = !old ? 1 : old.since === undefined ? 1 - old.at / old.of : old.wear * (0.3 + 0.5 * old.wear); // mending, as in works.ts
  const p = bid(far.get(w)!, part, pay, nails, bread);
  let who = users.filter((k) => k === w || !R.warBetween(k, w)), all = 0;
  const owes = (k: number) => (p.cost * f.by[R.site[k]]) / all;
  for (;;) {
    all = who.reduce((s, k) => s + f.by[R.site[k]], 0);
    if (worth(all, pay) * YEARS < p.cost) return; // also when nobody is left
    const can = who.filter((k) => spare(R.towns[k]) >= owes(k));
    if (can.length === who.length) break;
    who = can;
  }
  // a carpenter, and the fittest of those without work
  const on = busy(sim), free = sim.living.filter((q) => able(sim, q) && !on.has(q.id));
  const master = free.filter((q) => q.jobId >= 0 && sim.world.buildings[q.jobId].type === 'workshop').sort((a, b) => b.skill - a.skill)[0];
  const crew = master ? [master, ...free.filter((q) => q !== master).sort((a, b) => +(a.jobId >= 0) - +(b.jobId >= 0) || b.health - a.health).slice(0, CREW - 1)] : [];
  if (crew.length < CREW || stock(W.workshop, 'stockGoods') < p.goods || stock(W.farm, 'stockFood') < p.eat) return;
  for (const k of who) R.towns[k].treasury -= owes(k);
  const fund = p.cost - take(W.workshop, 'stockGoods', p.goods, nails) - take(W.farm, 'stockFood', p.eat, bread);
  const toil = (BRIDGE.days * part) / CREW, got = crew.reduce((s, q) => s + grip(borrow(sim, q, toil)), 0);
  if (!old) G.bridges!.push({ i: f.i, at: 0, of: BRIDGE.days, wear: 0, by: R.site[w] });
  const stay = 2 * far.get(w)! + (BRIDGE.days * part) / got;
  send(R, { w, ids: crew.map((q) => q.id), i: f.i, till: R.tick + Math.max(1, Math.round(stay * TICKS_PER_DAY)), work: (BRIDGE.days * part) / stay, fund }, 'bridge_work');
}

// ---------------------------------------------------------------- the calendar
/** A new season: what was not used has grown over a little, what was made has worn, and the water is up or down. */
function turn(R: Realm, season: number) {
  const G = R.region, q = DAYS_PER_SEASON / DAYS_PER_YEAR;
  G.season = season;
  regrow(G, q);
  for (let i = 0; i < G.use!.length; i++) G.use![i] *= 1 - q;
  for (const f of G.fords) f.by = f.by.map((n) => (n < 0.1 ? 0 : n * (1 - q)));
  G.fords = G.fords.filter((f) => f.by.some((n) => n));
  for (const p of G.paved ?? []) if (p.since !== undefined) p.wear += q / ROAD.lasts;
  if (G.paved) G.paved = G.paved.filter((p) => p.wear < 1);
  G.bridges = G.bridges!.filter((b) => {
    if (b.since === undefined) return true;
    b.wear += q / BRIDGE.lasts;
    const flood = (season === 3 || season === 0) && R.rng.chance(FLOOD / 2);
    if (b.wear < 1 && !flood) return true;
    R.event('bridge_gone', Math.max(0, R.site.indexOf(b.by)), { s: flood ? 'flood' : 'rot' });
    return false;
  });
  G.connect(R.live().map((k) => R.site[k]));
  if (WAYS.bridges && (season === 1 || season === 2)) for (const f of G.fords) build(R, f); // while the water is low
}
/** Called at every tick, after everything else. */
export function stepWays(R: Realm) {
  if (!WAYS.worn) return;
  const G = R.region;
  for (const g of G.gangs) if (g.till <= R.tick) home(R, g);
  if (R.tick % TICKS_PER_DAY !== 48) return;
  if (WAYS.roads && !G.paved) firstRoads(R);
  for (const g of G.gangs) if (g.fund !== undefined) {
    const b = G.bridges!.find((x) => x.i === g.i);
    if (b && b.since === undefined) b.at = Math.min(b.of, b.at + g.work);
  }
  const day = R.day % DAYS_PER_YEAR, season = Math.floor(day / DAYS_PER_SEASON);
  if (season !== G.season) turn(R, season);
  if (WAYS.roads && day >= 6 && day < 12) for (const w of R.live()) duty(R, w);
}

// ---------------------------------------------------------------- saving
const few = (a: ArrayLike<number>) => { const out: number[] = []; for (let i = 0; i < a.length; i++) if (a[i]) out.push(i, a[i]); return out; };
const many = (a: number[], to: Float32Array | Uint8Array) => { to.fill(0); for (let k = 0; k < a.length; k += 2) to[a[k]] = a[k + 1]; return to; };
/** The routes are saved as well: they are those of the last survey, and the ground has been trodden since. */
export const saveWays = (G: Region) => (WAYS.worn && G.worn ? { worn: few(G.worn), use: few(G.use!), road: few(G.road), fords: G.fords, bridges: G.bridges, paved: G.paved, gangs: G.gangs, season: G.season, routes: [...G.routes] } : undefined);
/** False when there was nothing to load: then the ways are worn in between the towns there are, as when a world begins. */
export function loadWays(G: Region, d: any): boolean {
  G.worn = undefined;
  if (!WAYS.worn || !d) return false;
  G.worn = many(d.worn, new Float32Array(G.tiles.length)) as Float32Array;
  G.use = many(d.use, new Float32Array(G.tiles.length)) as Float32Array;
  many(d.road, G.road);
  Object.assign(G, { fords: d.fords, bridges: d.bridges, paved: d.paved, gangs: d.gangs, season: d.season, routes: new Map(d.routes) });
  return true;
}

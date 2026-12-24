// Where wood comes from. Every home keeps a fire, and somebody has to fell the trees for it, bring them in and do it again
// next week. Posts and frames, tools and carts come out of the same woods. The nearest trees go first, the ground lies in stumps, grows
// back over years, and the walk gets longer or shorter by it.
// Written down here: how much a home burns, that somebody of the family goes when the stack gets low, that whoever has money may
// pay somebody with time to go instead, and that they take a cart when that comes cheaper. Not written anywhere: how far a town's
// wood is, how bare the land round it gets, how much of people's time it takes, who buys and who carries, and who sits in the cold.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { HOME_PAR, draught } from './home.ts';
import { LAND } from './region.ts';
import { enterBuilding, leaveBuilding } from './mind.ts';
import { borrow, cartAt, grip } from './tools.ts';
import { drive } from './herds.ts';
import { hash2 } from './rng.ts';
import { TILE, TILE_COST, type World } from './world.ts';
import { rust } from './iron.ts';
import { WORKS, type Work } from './works.ts';

// Switches. fire: homes burn wood and people fetch it. sell: whoever has no work fetches it for those who pay. timber: buildings, tools and
// carts take trees, and time by how far those are. All of it needs WORKS.build. `need` and `grow` stretch what is burnt and what grows.
export const WOODS = { fire: true, sell: true, timber: true, need: 1, grow: 1 };
const on = (k: 'fire' | 'sell' | 'timber') => WOODS[k] && WORKS.build, any = () => on('fire') || on('timber');

const YEAR = 48, SHIFT = 48; // days in a year, and ticks of work in a day
// What an ordinary home of five burns in a day, in tonnes: 3 a year. England could supply about 1 cubic metre a head in 1550 (Warde,
// Energy Consumption in England and Wales, 2.3), at 0.65 tonnes a cubic metre. That is what there was to be had, not what was
// measured; Swedish homes burnt two to four times as much. All stacks are counted in days of this fire.
const DAY = 3 / YEAR, DENSE = 0.65;
/** Fire goes with the home more than with the head: Nepal gives powers of 0.03 to 0.7 (Baland et al.), Sweden about 1. A half is a GUESS. */
const heads = (n: number) => Math.sqrt(n / 5);
/** Two fifths of it cooks, all the year (GUESS); the rest warms, shared out over the seasons by how cold an English one is (from memory). */
const COOK = 0.4, WARM = [0.65, 0.12, 0.53, 1.1];
/** What a home burns in a day of this season. That one no longer fit to live in takes twice the wood to warm is a GUESS. */
export const burns = (h: Building, season: number) => WOODS.need * heads(h.residents.length) * (COOK + WARM[season] * (1 + draught(h) - HOME_PAR));

// What a tile of wood on the town's map stands for: one hectare. Two things on that map say so: people cross a tile of road in the
// time 110 metres take on foot, and 35 tiles of field feed 45 people, who needed about a hectare each. Old forest holds some 200
// cubic metres on it (from memory, 100 to 350), and what grows back adds 3.3 a year (Warde; 2.25 to 7 in others).
const OLD = 200, GROWS = 3.3;
const SPROUT = 3, POLES = 12; // years until stumps are a thicket (GUESS), and until it is worth cutting again: coppice was cut every 7 to 30
const BLOCK = 10; // an island tile is a kilometre across, for a party covers 24 in a day: ten by ten tiles of a town's map

const CUT = 54; // ticks to cut, split and tie up a tonne: 1.1 tonnes in a day of ten hours (Warde, p. 85)
/** One way there and back stands for six, as a day here stands for six, so it brings home six loads: 28 kilos on a back, half a tonne on a cart (both GUESSES). */
const BACK = (6 * 0.028) / DAY, CART = (6 * 0.5) / DAY;
const YOKE = 4.5; // ticks to load and unload a cart (GUESS)
const HORSES = 2; // what cart and horses cost a day, in days of a craftsman's pay. GUESS: about 1400 some 8d without the man, who had 4d (from memory)
const LIGHT = [[6, 19], [5, 21], [7, 18], [8, 16.5]]; // sunrise and sunset in the middle of each season in England, rounded (from memory)
const AHEAD = 12; // days of fire people like to have by them: a season (GUESS)

/** Cubic metres of standing trees in one "good" built into a hut, a frame or a brick house: 8, 40 and 60 a house, for brick mostly to fire it (all GUESSES). */
export const TREES = [4, 3.3, 2.2];
// The hours' walk to the trees that the days in KINDS of works.ts stand for: that of an ordinary town on its first day, counted over 15
// towns. Dyer's prices are from villages that had been felling for centuries, and that is how a town here begins (oldWoods).
export const WOOD_PAR = 1;

/** What stands on this tile. */
const stock = (W: World, i: number, day: number) => { const cut = W.felled.get(i); return cut === undefined ? OLD : Math.min(OLD, (GROWS * WOODS.grow * (day - cut)) / YEAR); };

/** The trees of a town, nearest to the middle of it first, and how far every tile is. */
function trees(W: World) {
  const f = W.flood(W.cx, W.cy);
  return { f, near: [...W.tiles.keys()].filter((i) => W.tiles[i] === TILE.FOREST && f[i] < 65535).sort((a, b) => f[a] - f[b] || a - b) };
}
/** The next piece to be cut is the nearest that is worth it, and everybody goes there: a common wood was cut piece by piece. */
function nextPiece(sim: Simulation) {
  const W = sim.world, { f, near } = trees(W);
  W.piece = near[0] ?? -1; W.woodField = null;
  W.standing = near.length ? W.standing + stock(W, near[0], sim.day) : 0;
  W.far = near.length ? f[near[0]] / 72 : Math.max(W.far, WOOD_PAR); // twelve points a tick, six ticks an hour
}
/** Another piece, if a house or a field was laid out on this one, or if there was none and trees have grown back. */
function look(sim: Simulation): World {
  const W = sim.world;
  if (W.tiles[W.piece] !== TILE.FOREST) { W.standing = 0; nextPiece(sim); }
  return W;
}
const toWood = (W: World) => (W.woodField ??= W.flood(W.piece % W.w, (W.piece / W.w) | 0));
/** So much wood is felled, for the fire or for something that is made. */
export function fell(sim: Simulation, m3: number, fire = false) {
  const W = look(sim);
  if (W.piece < 0) return;
  W.taken[fire ? 0 : 1] += m3;
  W.standing -= m3;
  while (W.piece >= 0 && W.standing <= 0) {
    W.tiles[W.piece] = TILE.STUMPS; W.felled.set(W.piece, sim.day); W.version++;
    nextPiece(sim);
  }
}
/** What was made in a workshop took this much of a tree. The walk for so little is lost in the rounding. */
export const whittle = (sim: Simulation, m3: number) => { if (on('timber')) fell(sim, m3); };
// The timber for a building is felled and hauled before anything else: more days of work where the trees are further than usual, fewer
// where they are near. A tonne is two loads on a cart, four times the way, and a cubic metre of green oak is a tonne.
export function hew(sim: Simulation, w: Work) {
  if (!on('timber') || w.hewn || w.left < w.all) return; // what was begun as something better has its timber already
  w.hewn = true;
  const more = haul(sim, w.to, w.goods);
  fell(sim, w.goods * TREES[w.to]); w.left = Math.max(0, w.left + more); w.all += more;
}
/** Those extra days, for so many goods built into this kind of house. Whoever asks for a price is told of them (works.ts). */
export const haul = (sim: Simulation, to: number, goods: number) => (on('timber') ? (goods * TREES[to] * 4 * (sim.world.far - WOOD_PAR)) / 60 : 0); // sixty hours to a day here

// The land as it is when the record begins. An old town has been cutting all along, so round it lies as much young growth of every
// age as keeps it in wood, and every home has something of a stack. Settlers come to a wood nobody has touched.
export function oldWoods(sim: Simulation, fresh: boolean) {
  const W = sim.world;
  if (!any()) return;
  if (!fresh) {
    let use = 0;
    for (const h of W.buildings) if (h.type === 'house' && h.residents.length) {
      use += (heads(h.residents.length) * DAY * YEAR) / DENSE;
      if (on('fire')) h.logs = AHEAD * burns(h, sim.season) * (0.3 + 0.7 * hash2(h.id + 1, 41));
    }
    // nine tenths of the wood that was cut went into the fire (Warde), and each hectare gives what grows on it
    for (const i of trees(W).near.slice(0, Math.round(use / 0.9 / GROWS))) W.felled.set(i, sim.day - Math.floor(hash2(i, 43) * POLES * YEAR));
    regrow(sim);
  }
  nextPiece(sim);
}
function regrow(sim: Simulation) {
  const W = sim.world;
  for (const [i, cut] of W.felled) {
    const t = W.tiles[i], years = (sim.day - cut) / YEAR;
    if (t !== TILE.FOREST && t !== TILE.STUMPS && t !== TILE.SAPLINGS) { W.felled.delete(i); continue; } // a house or a field by now
    const to = years < SPROUT ? TILE.STUMPS : years < POLES ? TILE.SAPLINGS : TILE.FOREST;
    if (to !== t) { W.tiles[i] = to; W.version++; }
    if (stock(W, i, sim.day) >= OLD) W.felled.delete(i);
  }
}
/** What the island's map shows of it: a square kilometre counts as felled, or as growing back, when most of the wood on it is. */
export function survey(sim: Simulation) {
  const L = sim.realm?.region, W = sim.world;
  if (!L || !any()) return;
  const at = L.sites[sim.realm!.site[sim.idx]];
  const cleared = (L.cleared ??= new Uint8Array(L.tiles.length)), n = new Map<number, number[]>();
  W.tiles.forEach((t, i) => {
    const x = at.x + Math.round(((i % W.w) - W.cx) / BLOCK), y = at.y + Math.round((((i / W.w) | 0) - W.cy) / BLOCK), j = y * L.w + x;
    if ((t !== TILE.FOREST && t < TILE.STUMPS) || x < 0 || y < 0 || x >= L.w || y >= L.h || L.tiles[j] !== LAND.FOREST) return;
    if (!n.has(j)) n.set(j, [0, 0, 0]); n.get(j)![t === TILE.FOREST ? 0 : t - TILE.STUMPS + 1]++;
  });
  for (const [j, [old, cut, young]] of n) cleared[j] = cut + young <= old ? 0 : cut >= young ? 1 : 2;
}

/** Each morning: what every home burns, and what has grown. */
export function dailyWoods(sim: Simulation) {
  if (!any()) return;
  const W = look(sim);
  if (on('fire')) for (const h of W.buildings) if (h.type === 'house' && h.residents.length) {
    const want = burns(h, sim.season), had = h.logs ?? 0;
    h.keep = AHEAD * Math.max(want, burns(h, (sim.season + 1) % 4)); // before the cold comes they reckon by that
    h.logs = Math.max(0, had - want); h.cold = had < want || undefined;
  }
  if (sim.day % 12 === 0) { regrow(sim); survey(sim); }
}

// ------------------------------------------------------------------ fetching it
export interface Errand { h: Building; urge: number; cart: Building | null; load: number; cut: number; haul: number; fee: number; due: number }
const wealth = (sim: Simulation, h: Building) => h.residents.reduce<Person | null>((a, id) => (sim.age(sim.people[id]) >= 16 && sim.people[id].money > (a?.money ?? -1) ? sim.people[id] : a), null);
/** How far the stack falls short of what they like to have by them, 0 to 1. Whoever moved in today has not thought about it yet. */
const short = (h: Building) => (h.keep ? 1 - (h.logs ?? 0) / h.keep : 0);

/** Whether this person might go for wood now, for whom, and how. */
export function errand(sim: Simulation, p: Person, age: number, hour: number): Errand | null {
  const W = sim.world, B = W.buildings, light = LIGHT[sim.season];
  if (!on('fire') || W.piece < 0 || age < 10 || age > 75 || p.sick || hour < light[0] || hour > light[1]) return null;
  // Paying costs about twice what one's own time is worth, so with twice the middle adult's savings the coins weigh less than the hours (GUESS).
  const enough = 2 * sim.median, rich = (h: Building) => wealth(sim, h)?.money ?? 0;
  const out = (h: Building) => sim.living.some((q) => q.act.kind === 'wood' && q.act.dest === h.id);
  let h: Building | null = null, urge = 0, pays: Person | null = null;
  const own = p.homeId >= 0 ? B[p.homeId] : null, s = own ? short(own) : 0;
  // those who can pay wait for somebody to bring it until they are nearly out
  if (own && s > 0 && (s > 0.75 || !on('sell') || rich(own) <= enough) && !out(own)) { h = own; urge = 0.3 + 0.7 * s + (own.cold ? 0.3 : 0); }
  else if (age >= 16) {
    for (const q of p.parents.map((id) => sim.people[id])) // old people are looked after by their children
      if (!h && q.alive && q.homeId >= 0 && q.homeId !== p.homeId && short(B[q.homeId]) > 0.5 && sim.age(q) > 60 && !out(B[q.homeId])) { h = B[q.homeId]; urge = 0.7; }
    if (!h && on('sell') && p.jobId < 0 && age < 65) {
      let most = 0.25;
      for (const b of B) if (b.type === 'house' && b.residents.length && b !== own) {
        const lack = short(b);
        // once they are nearly out even the poor find a few coins for a bundle: a load on the back comes to two or three
        if (lack > most && rich(b) > (lack > 0.75 ? 4 * sim.wageLevel : enough) && !out(b)) { most = lack; h = b; }
      }
      if (h) { pays = wealth(sim, h); urge = 0.4 + 0.3 * most; }
    }
  }
  if (!h || look(sim).piece < 0) return null;
  // back before dark, and before the day's work or lessons begin
  const job = p.jobId >= 0 ? B[p.jobId] : null, day = sim.day;
  const from = job ? (day % 6 === (job.restDay >= 0 ? job.restDay : p.id % 6) ? 99 : job.open[0]) : age < 16 && day % 6 !== 5 ? 8 : 99;
  const time = ((hour < from && from < 99 ? from : light[1]) - hour) * 6;
  const f = toWood(W), way = (f[p.y * W.w + p.x] + f[h.doorY * W.w + h.doorX]) / 12;
  // On the back or on a cart: whichever costs less for a day's fire, their own time counted at what the town pays for it.
  const pay = 9 * sim.wageLevel, value = pay / SHIFT, load = BACK * (age < 16 || age > 65 ? 0.5 : 1), cut = CUT * load * DAY / 6;
  const haul = way + YOKE, chop = CUT * 0.5, fee = (HORSES * pay * haul) / 60, yard = age >= 16 && age <= 65 && p.money >= fee ? cartAt(sim) : null;
  const dear = (chop + haul) * value + fee;
  if (yard && chop + haul <= time && !(pays && dear > pays.money) && dear / CART < ((cut + way) * value) / load)
    return { h, urge, cart: yard, load: CART, cut: chop, haul, fee, due: pays ? dear : 0 };
  return cut + way <= time ? { h, urge, cart: null, load, cut, haul: way, fee: 0, due: pays ? (cut + way) * value : 0 } : null;
}

/** Off they go. The horses are paid for now, and what the axe wears is taken off it. */
export function setOut(sim: Simulation, p: Person, e: Errand) {
  p.money -= e.fee;
  if (e.cart) Object.assign(e.cart, { cash: e.cart.cash + e.fee, carts: Math.max(0, e.cart.carts! - e.haul / 60 / 96) }); // 96 days on the road wear one out, as in tools.ts
  if (e.cart) rust(e.cart, e.haul / 60 / 96, 'cart');
  if (e.cart) drive(sim, e.haul / 60);
  const dur = Math.max(1, Math.round(e.cut / grip(borrow(sim, p, e.cut / SHIFT))) + (e.cart ? Math.round(YOKE) : 0));
  leaveBuilding(sim, p);
  p.act = { kind: 'wood', dest: e.h.id, arrived: false, start: sim.tick, until: Infinity, dur, with: -1, bring: e.load, due: e.due, cart: !!e.cart, ...(e.cart && { yard: e.cart.id }) };
}

/** One step along a map of distances, at the pace everybody walks. True once they are there, or cut off by water, as in mind.ts. */
function walk(W: World, p: Person, f: Uint16Array, stale: () => void): boolean {
  let at = p.y * W.w + p.x, there = false;
  for (p.movePts += 12; ; ) {
    let to = -1, d = f[at];
    const x = at % W.w;
    for (const j of [x > 0 ? at - 1 : -1, x < W.w - 1 ? at + 1 : -1, at - W.w, at + W.w]) if (j >= 0 && j < f.length && f[j] < d) { d = f[j]; to = j; }
    if (to < 0) { there = true; break; }
    const cost = TILE_COST[W.tiles[to]];
    if (!cost) stale(); // something was built across the way
    if (!cost || p.movePts < cost) break;
    p.movePts -= cost; at = to;
  }
  if (there) p.movePts = 0;
  p.x = at % W.w; p.y = (at / W.w) | 0; p.rx = p.x + 0.5; p.ry = p.y + 0.5;
  return there;
}

/** Ten minutes of it: out to the trees, felling, and home with the load. True when the wood is on the stack. */
export function chop(sim: Simulation, p: Person): boolean {
  const W = sim.world, a = p.act, h = W.buildings[a.dest];
  if (a.load === undefined) {
    if (!a.arrived) {
      if (look(sim).piece < 0) { a.load = a.due = 0; return false; } // the last tree is gone
      if (!walk(W, p, toWood(W), () => (W.woodField = null))) return false;
      a.arrived = true; a.until = sim.tick + a.dur;
      p.rx = p.x + 0.2 + 0.6 * hash2(p.id, a.start); p.ry = p.y + 0.2 + 0.6 * hash2(p.id, a.start + 1);
    }
    if (sim.tick < a.until) return false;
    fell(sim, (a.bring! * DAY) / DENSE, true);
    a.load = a.bring;
    return (a.arrived = false);
  }
  if (!walk(W, p, W.fieldTo(h.id), () => W.dropField(h.id))) return false;
  enterBuilding(sim, p, h);
  unload(sim, p);
  p.act = { kind: 'home', dest: h.id, arrived: true, start: sim.tick, until: sim.tick, dur: 1, with: -1 };
  return true;
}
/** The wood goes on the stack, and whoever ordered it pays. Also when they are called away with the load on their back. */
export function unload(sim: Simulation, p: Person) {
  const a = p.act, h = sim.world.buildings[a.dest];
  h.logs = (h.logs ?? 0) + a.load!;
  const pays = a.due ? wealth(sim, h) : null, sum = pays ? Math.min(a.due!, pays.money) : 0;
  if (pays) {
    pays.money -= sum;
    for (const k of ['money', 'earned', 'incomeYear'] as const) p[k] += sum;
    sim.log(pays, 'wood_bought', { o: p.id, m: sum });
  }
  sim.log(p, pays ? 'wood_sold' : 'wood', { b: h.id, m: sum });
}

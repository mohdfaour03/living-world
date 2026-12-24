// Boats. A town by the sea, or on a river big enough to carry one, can trade over water once somebody has had a boat built. It is
// ordered and made like a cart (tools.ts), belongs to the farm or workshop that paid for it, rots, and can go down with everybody aboard.
// Written down here: where a boat floats and how fast it goes, how many it takes to sail one, that they are laid up in winter, how
// owner and merchant share what a voyage earns above the road, and that one is ordered when that share would have paid for it.
// Not written anywhere: which towns have boats and how many, what goes by water and where to, or what that does to prices.
import type { Party, Realm } from './realm.ts';
import { LAND, TRAVEL_PER_DAY, type Region, type Route } from './region.ts';
import type { Simulation } from './sim.ts';
import { DAYS_PER_YEAR, TICKS_PER_DAY, type Building, type Person } from './types.ts';
import { remember } from './psyche.ts';
import { needed } from './care.ts';
import { TOOLS, askCart, boatPrice, cartAt, leaveCart, lend } from './tools.ts';

/** Switches, as in works.ts. Without `boats` nobody has one; without `storms` none is lost. `work` stretches what it takes to build one. */
export const BOATS = { boats: true, storms: true, work: 1 };
/** Boats are made by those who make carts, and a merchant weighs one against the other. */
export const afloat = () => BOATS.boats && TOOLS.carts;

/** Tiles from a town to its landing place at most, some three kilometres: an hour with a cart. A GUESS. */
const REACH = 3;
/** Tiles a river has run before it carries a boat. 25 km of river drain about 140 square km (Hack 1957, from memory). That this is water enough is a GUESS. */
const RIVER = 25;
/**
 * Tiles in a day, against some 44 for a cart on a road. Under sail 75 km on a fair day where a cart makes 30: 4 to 5 knots for nine hours.
 * On a river, rowed and towed, no faster than the cart: 1.5 knots loaded is 20 km (Ottar, Viking Ship Museum). Both are GUESSES.
 */
const SPEED = { sea: 110, river: 44 };
/** Days at the shore for each crossing: to load, to unload, and to wait for wind and tide. Colliers made some 20 miles a day with all that in it. A GUESS. */
const PORT = 0.5;
/** Three cartloads, a cart being about a ton. */
const LOAD = { food: 1260, goods: 78 };
/** What is not worth setting out with, as on the road. */
const LEAST = { food: 15, goods: 1.5 };
/** Those aboard, the merchant among them. Small craft carried about 3 tons a man, but nobody handles one alone. A GUESS. */
const CREW = 2;
/**
 * Years until a boat is used up. They lasted 20 to 32 years (Skuldelev 3 and its copy Roar Ege), with 6% of the price a year for tar, rope and planks
 * (a GUESS). Nobody here tars a boat, so the work that takes is counted as wear: 25 years at 10% are two and a half boats.
 */
const LASTS = 10;
/** What an owner reckons to lose to the sea in a year. Coal ships lost 5 to 7.7% of their value, sailing nearly all year (1803-15); less is a GUESS. */
const RISK = 0.04;
/** The owner's part of what a voyage earns above the road: boat and gear took a third to a half of a catch. A GUESS. */
const SHARE = 1 / 3;
const MARGIN = 1.25; // what any workshop asks above cost (tools.ts)
/**
 * One storm hits every boat that is out that day: 17 from Shetland were lost in one of 1832. A tenth of a percent a day at sea is what
 * insurers asked in summer (Sunderland 1840), and three times that in December. That a storm takes one boat in five is a GUESS.
 */
const STORM = 0.005, TAKES = 0.2, WINTER = 3;

// ------------------------------------------------------------------ the water
interface Chart { deep: Uint8Array; port: number[]; way: Map<number, Route | null> }
const charts = new WeakMap<Region, Chart>(); // worked out from the land alone, so there is nothing to save

/** What floats a boat: 0 nothing, 1 the sea, 2 a river that has come far enough. */
function depths(T: Region): Uint8Array {
  const deep = new Uint8Array(T.tiles.length), up = new Int32Array(T.tiles.length), run = new Int32Array(T.tiles.length), q: number[] = [];
  const river = (i: number) => T.tiles[i] === LAND.RIVER;
  for (let i = 0; i < deep.length; i++) {
    if (T.tiles[i] <= LAND.SHALLOW) deep[i] = 1;
    else if (river(i) && T.near(i).some((j) => T.tiles[j] <= LAND.SHALLOW)) up[i] = q.push(i) && 1;
  }
  // up from every mouth to the springs, and down again with the longest way the water has come
  for (let k = 0; k < q.length; k++) for (const j of T.near(q[k])) if (river(j) && !up[j]) { up[j] = up[q[k]] + 1; q.push(j); }
  for (const i of q.reverse()) {
    if (++run[i] >= RIVER) deep[i] = 2;
    const down = T.near(i).find((j) => river(j) && up[j] === up[i] - 1);
    if (down !== undefined) run[down] = Math.max(run[down], run[i]);
  }
  return deep;
}
function chart(T: Region): Chart {
  let c = charts.get(T);
  if (c) return c;
  const deep = depths(T);
  const port = T.sites.map((s) => {
    let best = -1, near = REACH + 1e-9;
    for (let y = Math.max(0, s.y - REACH); y <= Math.min(T.h - 1, s.y + REACH); y++) for (let x = Math.max(0, s.x - REACH); x <= Math.min(T.w - 1, s.x + REACH); x++) {
      const d = Math.hypot(x - s.x, y - s.y);
      if (deep[y * T.w + x] && d < near) { near = d; best = y * T.w + x; }
    }
    return best;
  });
  charts.set(T, (c = { deep, port, way: new Map() }));
  return c;
}
/** The tile where a town's boats lie, or -1 if it has no water near enough. */
export const harbour = (T: Region, site: number) => chart(T).port[site];

/** The quickest way over water from one town's landing place to another's, or null if there is none. */
export function waterway(T: Region, a: number, b: number): Route | null {
  const c = chart(T);
  if (!c.way.has(a * 100 + b)) search(T, c, a);
  return c.way.get(a * 100 + b)!;
}
const STEP = 2 * SPEED.sea; // costs are whole numbers, in this part of a day: 2 for a tile of sea, 3 across its corner
const COST = [0, 2, Math.round(STEP / SPEED.river)];
function search(T: Region, c: Chart, a: number) {
  const dist = new Int32Array(T.tiles.length).fill(1e9), prev = new Int32Array(T.tiles.length).fill(-1), shelf: number[][] = [];
  if (c.port[a] >= 0) { dist[c.port[a]] = 0; shelf[0] = [c.port[a]]; }
  for (let d = 0; d < shelf.length; d++) for (const i of shelf[d] ?? []) {
    if (dist[i] < d) continue;
    const x = i % T.w, y = (i / T.w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const j = i + dy * T.w + dx;
      if (j === i || x + dx < 0 || x + dx >= T.w || y + dy < 0 || y + dy >= T.h || !c.deep[j]) continue;
      if (dx && dy && !(c.deep[i + dx] && c.deep[i + dy * T.w])) continue; // not across the corner of a field
      const e = d + (dx && dy ? Math.round(COST[c.deep[j]] * 1.4) : COST[c.deep[j]]);
      if (e >= dist[j]) continue;
      dist[j] = e;
      prev[j] = i;
      (shelf[e] ??= []).push(j);
    }
  }
  for (let b = 0; b < T.sites.length; b++) {
    const end = c.port[b];
    if (a === b || end < 0 || dist[end] >= 1e9) { c.way.set(a * 100 + b, null); continue; }
    const path = [end];
    while (prev[path[path.length - 1]] >= 0) path.push(prev[path[path.length - 1]]);
    const days = PORT + dist[end] / STEP;
    c.way.set(a * 100 + b, { path: path.reverse(), cost: days * TRAVEL_PER_DAY, days });
  }
}

// ------------------------------------------------------------------ what it costs and who goes
/** What a boat costs its owner in a year, whether it sails or not. */
const upkeep = (sim: Simulation) => boatPrice(sim) * (1 / LASTS + RISK);
const pay = (R: Realm, i: number, way: Route) => R.stats[i].wage * 2 * way.days; // there and back, like any other work
const hire = (sim: Simulation, way: Route) => (upkeep(sim) / DAYS_PER_YEAR) * 2 * way.days * MARGIN;

/** Hands for a voyage: kin of whoever leads it, then those without work, then the curious. */
function crew(sim: Simulation, n: number, lead: Person | null): Person[] | null {
  const want = (p: Person) => (lead && sim.isKin(lead, p) ? 2 : 0) + (p.jobId < 0 ? 1 : 0) + p.t.open;
  const fit = sim.living.filter((p) => p.alive && p !== lead && !p.away && !p.sick && !p.pregnant && !p.nurse && !needed(sim, p) && !p.owner && p.id !== sim.mayor && p.jailUntil <= sim.tick && p.health > 0.5 && sim.age(p) >= 16 && sim.age(p) < 60);
  return fit.length < n ? null : fit.sort((a, b) => want(b) - want(a) || a.id - b.id).slice(0, n);
}
export interface Passage { way: Route; owner: Building; lead: Person | null; crew: Person[]; pay: number; fee: number }
/** The crew and the owner get their money, and the boat leaves the shore. Whoever hired them pays `fare`. */
export const fare = (b: Passage) => b.crew.length * b.pay + b.fee;
export function sail(R: Realm, i: number, by: Passage): Pick<Party, 'people' | 'boat' | 'sea'> {
  for (const p of by.crew) { p.money += by.pay; p.earned += by.pay; p.incomeYear += by.pay; }
  by.owner.cash += by.fee;
  R.totals.voyages++;
  return { people: [...(by.lead ? [by.lead] : []), ...by.crew].map((p) => ({ w: i, id: p.id })), boat: { b: by.owner.id, life: lend(by.owner, 'boat') }, sea: by.way };
}
/** Passage for settlers to an empty site, if there is a boat, a crew to bring it home again and the coin to pay them. */
export function passage(R: Realm, i: number, site: number): Passage | null {
  const sim = R.towns[i];
  const owner = afloat() && sim.season !== 3 ? cartAt(sim, 'boat') : null;
  const way = owner && waterway(R.region, R.site[i], site);
  const hands = way && crew(sim, CREW, null);
  if (!hands) return null;
  const by = { way, owner: owner!, lead: null, crew: hands, pay: pay(R, i, way), fee: hire(sim, way) };
  return fare(by) < sim.treasury * 0.4 ? by : null;
}

// ------------------------------------------------------------------ trade
/** Something one town has and another might pay for: prices as in Realm.trade, and how much of it could be sold there. */
export interface Offer { j: number; kind: 'food' | 'goods'; way: Route; here: number; there: number; spare: number; depth: number; coming: number; ease: number }
export interface Venture extends Offer { q: number; haul: number; gain: number }
/** The best that can be made of it by water. The crew and the boat cost the same full or empty, so what pays is a full load. */
export function venture(R: Realm, i: number, o: Offer, purse = Infinity): Venture {
  const haul = ((CREW - 1) * pay(R, i, o.way)) / o.ease + hire(R.towns[i], o.way); // to a port where they are not liked a hand asks for more
  const most = Math.min(o.spare, LOAD[o.kind], (purse - haul) / (o.here * 0.65));
  const land = o.here + haul / (0.65 * most);
  const q = most > 0 ? Math.min(most, o.depth * (1 / land - 1 / o.there) - o.coming) : 0;
  return { ...o, q, haul, gain: q < LEAST[o.kind] ? -Infinity : (o.there - o.here) * 0.65 * q - haul };
}
/**
 * The merchant takes the water when it leaves more than the road would, if there is a boat and somebody to sail it with. Owner and
 * merchant share the difference. When only the boat is missing, or the only one is in its last year, the town remembers what another
 * would have earned.
 */
export function embark(R: Realm, i: number, m: Person, v: Venture, road: number): { q: number; by: Passage } | null {
  const sim = R.towns[i], w = venture(R, i, v, m.money * 0.75), more = w.gain - Math.max(0, road);
  if (!(more > 3)) return null; // as little as nobody would harness a cart for either
  const owner = cartAt(sim, 'boat'), hands = crew(sim, CREW - 1, m), Q = R.quays[i];
  const each = pay(R, i, v.way) / v.ease, fee = hire(sim, v.way) + more * SHARE;
  if (!hands) return null;
  if ((!owner || owner.boats! < 1 / LASTS) && R.day >= Q.till) {
    Q.worth += fee;
    Q.till = R.day + 2 * v.way.days; // a boat they do not have cannot be in two places either
  }
  if (!owner) return null;
  return { q: w.q, by: { way: v.way, owner, lead: m, crew: hands, pay: each, fee: Math.min(fee, m.money - w.q * v.here * 0.65 - hands.length * each) } };
}

// ------------------------------------------------------------------ day by day
/** Once a day: boats rot, towns weigh whether another one would pay for itself, and a storm may take those that are out. */
export function dailyBoats(R: Realm) {
  if (!afloat()) return;
  const rot = 1 / (LASTS * DAYS_PER_YEAR);
  for (const p of R.parties) if (p.boat) p.boat.life = Math.max(0, p.boat.life - rot);
  for (const i of R.live()) {
    const sim = R.towns[i], Q = R.quays[i];
    for (const b of sim.world.buildings) if (b.boats) b.boats = Math.max(0, b.boats - Math.ceil(b.boats) * rot);
    Q.worth *= 1 - 1 / DAYS_PER_YEAR; // what the last year or so has shown
    if (Q.worth >= upkeep(sim) * MARGIN && askCart(sim, 'boat')) Q.worth = 0; // with a boat on its way none of that will be missed again
  }
  if (!BOATS.storms) return;
  const out = R.parties.filter((p) => p.sea && chart(R.region).deep[p.sea.path[Math.floor(Math.min(1, (R.tick - p.start) / (p.end - p.start)) * (p.sea.path.length - 1))]] === 1);
  if (!out.length || !R.rng.chance(STORM * (R.towns[0].season === 3 ? WINTER : 1))) return;
  for (const p of out) if (R.rng.chance(TAKES)) wreck(R, p);
}
/** Boat, cargo and everybody aboard. The coin settlers had with them goes to the town they left, since no mint makes new. */
export function wreck(R: Realm, p: Party) {
  const cause = 'drowning, in a wreck at sea', home = R.towns[p.back ? p.to : p.from];
  R.parties = R.parties.filter((q) => q !== p);
  R.totals.wrecked++;
  R.event('wreck', p.from, { ...(p.kind !== 'settlers' && { b: p.to }), n: p.people.length + p.group.length, s: p.food > p.goods ? 'food' : p.goods ? 'goods' : '' });
  for (const e of p.people) if (R.towns[e.w].people[e.id].alive) R.towns[e.w].die(R.towns[e.w].people[e.id], cause);
  for (const q of p.group) {
    const was = home.people[q.id]; // they had been written off as moved away
    Object.assign(was, { gone: 'dead', cause, endDay: R.day });
    home.totals.deaths++;
    home.treasury += q.money;
    for (const id of [...was.parents, ...was.children]) if (home.people[id].alive) remember(home, home.people[id], 'loss', was.id, -1, 8);
  }
  home.treasury += p.coin;
}
/** A boat comes ashore with its owner, or with whoever has fewest if it belongs to nobody there. */
export function moor(sim: Simulation, boat: { b: number; life: number }) {
  const b = sim.world.buildings[boat.b];
  if (b) b.boats = (b.boats ?? 0) + boat.life;
  else leaveCart(sim, boat.life, 'boat');
}
/** The last to leave a town that is given up go in its boats, where the water leads to the same place, and keep them there. */
export function castOff(R: Realm, i: number) {
  if (R.towns[i].season === 3) return;
  for (const p of R.parties) {
    if (p.kind !== 'migrants' || p.from !== i || p.start !== R.tick || p.boat) continue;
    const b = R.towns[i].world.buildings.find((x) => (x.boats ?? 0) > 0.05), way = b && waterway(R.region, R.site[i], R.site[p.to]);
    if (!b) return;
    if (!way) continue;
    Object.assign(p, { boat: { b: -1, life: lend(b, 'boat') }, sea: way, end: p.start + Math.round(way.days * TICKS_PER_DAY) });
  }
}
/** Whether those who are left can bring the boat home, and by which way. */
export const back = (R: Realm, p: Party) => (p.boat && p.people.length >= CREW ? waterway(R.region, R.site[p.to], R.site[p.from]) : null);

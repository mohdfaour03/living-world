// Roads that are made. Nobody draws a road here. Feet and wheels wear the ground bare along the way a party takes, bare ground
// is easier going, so the next party comes the same way; what nobody uses grows over. A river has to be forded until the towns
// that lose by it pay for a bridge, and a stretch of made road is there because a town turned out to make it.
// Written down here: how fast ground wears and heals, what mud and high water cost, that every household owes the road a day a
// year, and that a bridge goes up when it saves its price in ten years. Not written anywhere: where the roads run, which of them
// come together, how many there are, which rivers are bridged, or how much made road a town can keep.
import { COST, LAND, TRACK, TRAVEL_PER_DAY, type Region } from './region.ts';
import type { Party, Realm } from './realm.ts';
import { FOOD_PAR, GOODS_PAR, SALES_TAX, isPublic, type Simulation } from './sim.ts';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, TICKS_PER_DAY, type Building, type Person } from './types.ts';
import { hash2 } from './rng.ts';
import { borrow, grip } from './tools.ts';
import { TREES, whittle } from './woods.ts';
import { needed } from './care.ts';

/** Switches. With `worn` off the world is the one it was before this file, byte for byte, and the others do nothing. mud: soft ground is heavy going in winter where no road was made. */
export const WAYS = { worn: true, bridges: true, roads: true, mud: true };
/** People walking by until half the plants are gone, by kind of ground (the order of LAND). Forest floor 75 to 200, tougher kinds 400 to 800 (Cole,
 * Montana). Grass had 72% left after 1,600, so 2,000 is a GUESS beyond his figures, and so are sand and the river bank. */
const HALF = [0, 0, 2000, 100, 800, 800, 2000, 200];
const CART = 10; // a horse and a loaded cart wear the ground like so many people on foot (a GUESS)
const REAL = 6; // a day here stands for about six real ones, so a trader's journey stands for six
/** Years until half the wear is gone: 1 on a light path (a GUESS). On hard ground so many that the line fades from sight in 20 (10 to 45: closed campsites, old log trails). */
const LIGHT = 1, HARD = 24;
export const PATH = 0.2, BARE = 0.5; // from where a line can be seen, and from where it is a track. Names for the map: the going depends on the wear itself
/** Winter carriage cost 35% more than summer's on roads nobody had improved (Bogart 2004). On open ground a horse moved a third of the load in mud (Baker, at second hand): twice as bad as dry, a GUESS. */
const MUD = { track: 1.35, open: 2 };
const KEPT = 0.7; // effort on a made road against a track. Carriage cost half on 18th-century turnpikes; a village road was worse made (a GUESS)
const HIGH = 6; // what a ford costs more in winter and spring, a quarter of a day: closed one day in eight, for two days (a GUESS; it was 5 to 30% of winter days)
const MILE = 2.5; // tiles to a mile: a cart did 17 miles a day in 1283, and does 24 / 0.55 = 44 tiles here
const ROAD = { days: 80 / MILE, mend: (5 / MILE) * 3, lasts: 3 }; // a mile takes 500 real days to make and 30 a year to keep, and is a rutted track again in 3 years (all GUESSES)
const HEART = 0.5; // how much of a day owed to the road gets done: people came late, or sent a boy (a GUESS)
const BRIDGE = { days: 10, goods: 6, lasts: 15 }; // of timber, for carts: half a framed house, rotten in 15 years without care (GUESSES, no account was found)
const FLOOD = 1 / 53; // chance in a year that a flood takes it: Chester's fell in 1227, 1279, 1346 and by 1387
const CREW = 4, DUE = 0.3; // hands to lift the beams, and how worn a thing is when it is seen to, as in works.ts (GUESSES)
const YEARS = 10; // a thing is worth what it saves in ten years: money lent on land brought about a tenth a year (from memory, a GUESS)
const CARTER = 2, MEALS = 1.7; // wages in a day of a cart on the road: with two horses it cost 6d around 1280, a craftsman 3d. Meals a day
const TRIPS = 15; // cargoes a town sends out in a year: 10 to 21 were counted in seven small worlds. Only for how a world begins

/** Something made on one tile, a bridge or a stretch of road: `at` of its `of` days of work done, worn from 0, sound, to 1, gone, finished on day `since` by the
 * town on site `by`. Never `stone` yet: by these prices timber is always the better bargain, and nobody here gives a bridge for their soul. */
export interface Made { i: number; at: number; of: number; wear: number; since?: number; by: number; stone?: boolean }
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
    if (!G.fords.some((f) => f.i === i)) G.fords.push({ i, by: G.sites.map(() => 0) });
    G.fords.find((f) => f.i === i)!.by[site] += trips;
  }
}
/** Every party that sets out treads the way it takes. */
export function tread(R: Realm, p: Party) {
  if (!WAYS.worn || (p as { sea?: unknown }).sea) return;
  const way = (p.way = p.kind === 'settlers' ? R.region.route(R.site[p.from], p.to) : R.route(p.from, p.to));
  const feet = p.people.length + p.group.length + (p.cart || p.kind === 'aid' ? CART : 0);
  walk(R.region, way.path, feet * (p.kind === 'caravan' ? REAL : 1), 1, R.site[p.back ? p.to : p.from]);
}
/** Plants come back, quickly on a light path and slowly on hard ground. */
function regrow(W: Float32Array, years: number) {
  for (let i = 0; i < W.length; i++) if (W[i]) W[i] = W[i] < 0.01 ? 0 : W[i] * 2 ** (-years / (LIGHT + (HARD - LIGHT) * W[i] ** 2));
}
/** Work the routes out afresh over the ground as it is now. */
export function survey(G: Region, live: number[]) {
  if (!G.worn) wearIn(G, live);
  const high = G.season === 3 || G.season === 0, cost = new Float64Array(G.tiles.length);
  for (let i = 0; i < cost.length; i++) {
    const t = G.tiles[i], w = G.worn![i], mud = WAYS.mud && G.season === 3 && (t === LAND.PLAIN || t === LAND.FOREST);
    if (t === LAND.RIVER && WAYS.bridges) cost[i] = COST[t] + (high ? HIGH : 0);
    else cost[i] = COST[t] * (G.bump(i) * (mud ? MUD.open : 1) * (1 - w) + TRACK * (mud ? MUD.track : 1) * w);
  }
  const done = (m: Made) => m.since !== undefined, paved = (G.paved ?? []).filter(done), made = new Set(paved.map((p) => p.i));
  for (const p of paved) cost[p.i] += (COST[G.tiles[p.i]] * TRACK * KEPT - cost[p.i]) * (1 - p.wear);
  for (const b of G.bridges!.filter(done)) cost[b.i] = TRACK;
  G.chart(live, (_i, j) => cost[j]);
  for (let i = 0; i < cost.length; i++) {
    const k = made.has(i) ? 3 : G.worn![i] >= BARE ? 2 : G.worn![i] >= PATH ? 1 : 0;
    if (G.road[i] !== k) { G.road[i] = k; G.version++; }
  }
}
/**
 * How a world begins: as if its towns had always been there. On untouched ground each sends out as many cargoes as towns here do,
 * more the nearer a town is (one over the days there), and they tread it by the rules above for 18 years, with new routes every
 * three. For the first nine they go no further than their neighbours, or every pair of towns would wear a road of its own: that
 * long roads grew out of short ones is my reading. Bridges stand where the rule below would have had them, of every age.
 */
function wearIn(G: Region, live: number[]) {
  const n = G.tiles.length, sound = { at: BRIDGE.days, of: BRIDGE.days, since: 0 }, close = new Set(G.neighbours(live).flatMap(([a, b]) => [a * 100 + b, b * 100 + a]));
  Object.assign(G, { worn: new Float32Array(n), use: new Float32Array(n), bridges: [], paved: undefined, gangs: [], season: 0 });
  for (let round = 0; round < 6; round++) {
    survey(G, live);
    G.use!.fill(0); G.fords = [];
    for (let y = 0; y < 3; y++, regrow(G.worn!, 1)) for (const a of live) {
      const to = live.filter((b) => b !== a && (round > 2 || close.has(a * 100 + b))).map((b) => G.route(a, b)), all = to.reduce((s, r) => s + 1 / r.days, 0);
      for (const r of to) { const trips = (2 * TRIPS) / r.days / all; walk(G, r.path, trips * REAL * (1 + CART), y ? 0 : trips, a); }
    }
    if (WAYS.bridges) G.bridges = G.fords.flatMap((f) => {
      const by = live.reduce((x, y) => (G.reach(y, f.i) < G.reach(x, f.i) ? y : x)), sum = f.by.reduce((s, k) => s + k, 0);
      return worth(sum, 9) < bid(G.reach(by, f.i), 1, 9, GOODS_PAR, FOOD_PAR).cost ? [] : [{ ...sound, i: f.i, wear: DUE * hash2(f.i, 71), by }];
    });
  }
}
// ---------------------------------------------------------------- hands
/** Those who could go: grown, well, not nursing, not in the lock-up, and not on a building site today. */
function free(sim: Simulation): (p: Person) => boolean {
  const on = new Set(sim.world.buildings.flatMap((b) => b.work?.crew ?? []));
  return (p) => p.alive && !p.away && !p.sick && !p.pregnant && !p.nurse && !needed(sim, p) && !p.starving && p.jailUntil <= sim.tick && p.id !== sim.mayor && !on.has(p.id) && !p.turn && sim.age(p) >= 16 && sim.age(p) < 60;
}
function send(R: Realm, who: Person[], g: Omit<Gang, 'id' | 'ids' | 'start'>) {
  const sim = R.towns[g.w], id = R.seq++;
  R.region.gangs.push({ ...g, id, ids: who.map((p) => p.id), start: R.tick });
  for (const p of who) { sim.sendAway(p, id); sim.log(p, g.fund === undefined ? 'road_duty' : 'bridge_work'); }
}
/** Their work is done, and they walk in at the gate. */
function home(R: Realm, g: Gang) {
  const G = R.region, sim = R.towns[g.w], ticks = R.tick - g.start, camp = g.fund !== undefined;
  G.gangs = G.gangs.filter((x) => x !== g);
  const back = g.ids.map((id) => sim.people[id]).filter((p) => p.alive), part = camp && R.tick < g.till ? ticks / (g.till - g.start) : 1, each = ((g.fund ?? 0) * part) / back.length; // called home early: paid for the days they were there
  for (const p of back) {
    const { hunger, energy } = p; // at a river they slept, and ate what was bought for them; a day on the road is a day's work like any other (rates as in mind.ts)
    sim.bringHome(p);
    p.hunger = camp ? hunger : Math.max(0, hunger - ticks * 0.0072 * p.mods.appetite);
    p.energy = camp ? energy : Math.max(0, energy - ticks * 0.0098);
    if (camp) { p.money += each; p.earned += each; p.incomeYear += each; }
  }
  sim.treasury += (g.fund ?? 0) * (back.length ? 1 - part : 1);
  if (back.length && !camp) lay(R, g.w, g.work);
  const b = camp && back.length ? G.bridges!.find((x) => x.i === g.i) : undefined, by = G.fords.find((f) => f.i === g.i)?.by ?? [], fresh = b && b.since === undefined;
  if (b && part === 1) Object.assign(b, { at: b.of, wear: 0, since: b.since ?? R.day });
  if (!fresh || part < 1) return;
  R.event('bridge', g.w, { b: R.live().filter((k) => k !== g.w && by[R.site[k]] > 0).sort((x, y) => by[R.site[y]] - by[R.site[x]])[0] });
  G.connect(R.live().map((k) => R.site[k]));
}
/** A town is given up: whoever is out at work comes back first, to go with the others. */
export const recall = (R: Realm, w: number) => { for (const g of R.region.gangs) if (g.w === w) home(R, g); };
// ---------------------------------------------------------------- the road
/** What the road out of town needs most, up to half way to the next one: a made stretch that is worn, or else one half done, or else the most used piece of track. */
function next(R: Realm, w: number): Made | null {
  const G = R.region, a = R.site[w];
  let best: { key: number[]; i: number; p?: Made } | null = null;
  for (const b of R.live()) if (b !== w) {
    const path = G.route(a, R.site[b]).path;
    for (let s = 1; s <= path.length / 2; s++) {
      const i = path[s], p = G.paved!.find((x) => x.i === i);
      if (G.tiles[i] === LAND.RIVER || !COST[G.tiles[i]] || (p ? p.since !== undefined && p.wear < DUE : G.worn![i] < BARE)) continue;
      const key = [!p ? 0 : p.since === undefined ? 1 : 2, G.use![i], -s], k = best ? key.findIndex((x, j) => x !== best!.key[j]) : 0;
      if (!best || (k >= 0 && key[k] > best.key[k])) best = { key, i, p };
    }
  }
  if (best && !best.p) G.paved!.push((best.p = { i: best.i, at: 0, of: ROAD.days, wear: 0, by: a }));
  return best?.p ?? null;
}
/** So many days of work go into it. */
function lay(R: Realm, w: number, days: number) {
  for (let p = next(R, w); p && days > 1e-9; p = days > 1e-9 ? next(R, w) : null) {
    const d = Math.min(days, p.since === undefined ? p.of - p.at : p.wear * ROAD.mend);
    days -= d;
    if (p.since !== undefined) p.wear = Math.max(0, p.wear - d / ROAD.mend);
    else if ((p.at += d) > p.of - 1e-9) p.since = R.day;
  }
}
/** One from each house, or from each whose turn it is: somebody without work if there is one. */
const sent = (sim: Simulation, turn = (_h: Building) => true) => {
  const can = free(sim);
  return sim.world.byType.house.filter(turn).flatMap((h) => h.residents.map((id) => sim.people[id]).filter(can).sort((a, b) => +(a.jobId >= 0) - +(b.jobId >= 0)).slice(0, 1));
};
/** What a town's days can keep up is what it has when the record begins. */
function firstRoads(R: Realm) {
  R.region.paved = [];
  for (const w of R.live()) for (let n = Math.floor((sent(R.towns[w]).length * HEART) / (ROAD.mend / ROAD.lasts)), p; n > 0 && (p = next(R, w)); n--) Object.assign(p, { at: p.of, since: 0, wear: DUE * hash2(p.i, 73) });
  R.region.connect(R.live().map((k) => R.site[k]));
}
/** Every household owes the road one day a year, unpaid (four real days by the law of 1555, six from 1562, before that a looser custom): a sixth of them each day at the end of spring, when the seed is in. */
function duty(R: Realm, w: number) {
  const sim = R.towns[w], at = next(R, w), who = at ? sent(sim, (h) => (h.id + sim.day) % 6 === 0) : [];
  if (who.length) send(R, who, { w, i: at!.i, till: R.tick + 60, work: who.reduce((s, p) => s + grip(borrow(sim, p, HEART)), 0) * HEART }); // from eight to six
}
// ---------------------------------------------------------------- bridges
/** What ten years of these crossings cost more by a ford than over a bridge, high water and low, at what a cart costs on the road. */
const worth = (trips: number, wage: number) => (YEARS * trips * (COST[LAND.RIVER] + HIGH / 2 - TRACK) * CARTER * wage) / TRAVEL_PER_DAY;
/** What it takes to do so much of a bridge this far from home, where they camp until it is done. */
function bid(dist: number, part: number, wage: number, nails: number, bread: number) {
  const days = 2 * CREW * dist + BRIDGE.days * part, goods = BRIDGE.goods * part, eat = days * MEALS, pay = days * wage;
  return { goods, eat, pay, cost: pay + goods * nails + eat * bread };
}
const spare = (sim: Simulation) => sim.treasury - 150 - sim.businesses.reduce((s, b) => s + (isPublic(b) ? b.wage * b.employees.length * 6 : 0), 0); // as in works.ts
type Stuff = 'stockFood' | 'stockGoods';
const stock = (from: Building[], key: Stuff) => from.reduce((s, b) => s + b[key], 0);
/** From each by what it has, and paid for there. */
const take = (from: Building[], key: Stuff, want: number, each: number, all = stock(from, key)) => { if (all) for (const b of from) { const q = (want * b[key]) / all; b[key] -= q; b.cash += q * each; } };
/** Is this crossing worth a bridge, or its bridge worth mending, to the towns that use it? Then those that can pay do, each by its use, and the nearest sends the hands. */
function build(R: Realm, f: Ford) {
  const G = R.region, old = G.bridges!.find((b) => b.i === f.i), uses = (k: number) => f.by[R.site[k]];
  if ((old?.since !== undefined && old.wear < DUE) || G.gangs.some((g) => g.i === f.i && g.fund !== undefined)) return;
  const users = R.live().filter(uses).map((k) => ({ k, d: G.reach(R.site[k], f.i) })).sort((a, b) => a.d - b.d);
  if (!users.length || users[0].d === Infinity) return;
  const { k: w, d } = users[0], sim = R.towns[w], { workshop, farm, market } = sim.world.byType, nails = market[0]?.priceGoods ?? GOODS_PAR, bread = market[0]?.priceFood ?? FOOD_PAR;
  const pay = workshop.reduce((s, b) => s + b.wage, 0) / Math.max(1, workshop.length);
  const part = !old ? 1 : old.since === undefined ? 1 - old.at / old.of : old.wear * (0.3 + 0.5 * old.wear), work = BRIDGE.days * part, p = bid(d, part, pay, nails, bread); // mending as in works.ts
  let who = users.map((u) => u.k).filter((k) => !R.warBetween(k, w)), all = 0;
  const owes = (k: number) => (p.cost * uses(k)) / all;
  for (let n = -1; n !== who.length; who = who.filter((k) => spare(R.towns[k]) >= owes(k))) { n = who.length; all = who.reduce((s, k) => s + uses(k), 0); }
  if (!who.length || worth(all, pay) < p.cost) return;
  // a carpenter, and the fittest of those without work
  const can = sim.living.filter(free(sim)), master = can.filter((q) => workshop.some((b) => b.id === q.jobId)).sort((a, b) => b.skill - a.skill)[0];
  const crew = [master, ...can.filter((q) => q !== master).sort((a, b) => +(a.jobId >= 0) - +(b.jobId >= 0) || b.health - a.health).slice(0, CREW - 1)];
  if (!master || crew.length < CREW || stock(workshop, 'stockGoods') + stock(market, 'stockGoods') < p.goods || stock(farm, 'stockFood') < p.eat) return;
  for (const k of who) R.towns[k].treasury -= owes(k);
  const own = Math.min(p.goods, stock(workshop, 'stockGoods')), sum = (p.goods - own) * nails;
  take(farm, 'stockFood', p.eat, bread);
  take(workshop, 'stockGoods', own, nails);
  whittle(sim, p.goods * TREES[1]); // as much tree to a good as in a framed house
  take(market, 'stockGoods', p.goods - own, nails / 4); sim.craftFund += sum * (0.75 - SALES_TAX); sim.treasury += sum * SALES_TAX; // shared out as any sale over that counter is
  if (!old) G.bridges!.push({ i: f.i, at: 0, of: BRIDGE.days, wear: 0, by: R.site[w] });
  const stay = 2 * d + work / crew.reduce((s, q) => s + grip(borrow(sim, q, work / CREW)), 0);
  send(R, crew, { w, i: f.i, till: R.tick + Math.max(1, Math.round(stay * TICKS_PER_DAY)), work: work / stay, fund: p.pay });
}
// ---------------------------------------------------------------- the calendar
/** A new season: what was not used has grown over a little, what was made has worn, and the water is up or down. */
function turn(R: Realm, season: number) {
  const G = R.region, high = season === 3 || season === 0;
  G.season = season;
  regrow(G.worn!, 1 / 4);
  G.use = G.use!.map((n) => (n * 3) / 4); // so that it stands at what passes in a year
  G.fords = G.fords.map(({ i, by }) => ({ i, by: by.map((n) => (n < 0.1 ? 0 : (n * 3) / 4)) })).filter((f) => f.by.some((n) => n));
  const holds = (m: Made, lasts: number) => m.since === undefined || (m.wear += 1 / 4 / lasts) < 1;
  G.paved = G.paved?.filter((p) => holds(p, ROAD.lasts));
  G.bridges = G.bridges!.filter((b) => {
    const flood = high && b.since !== undefined && R.rng.chance(FLOOD / 2), stands = holds(b, BRIDGE.lasts) && !flood;
    if (!stands) R.event('bridge_gone', Math.max(0, R.site.indexOf(b.by)), { s: flood ? 'flood' : 'rot' });
    return stands;
  });
  G.connect(R.live().map((k) => R.site[k]));
  if (WAYS.bridges && !high) for (const f of G.fords) build(R, f); // while the water is low
}
/** Called at every tick, after everything else. */
export function stepWays(R: Realm) {
  if (!WAYS.worn) return;
  const G = R.region, day = R.day % DAYS_PER_YEAR, season = Math.floor(day / DAYS_PER_SEASON);
  for (const g of G.gangs) if (g.till <= R.tick) home(R, g);
  if (R.tick % TICKS_PER_DAY !== 48) return;
  if (WAYS.roads && !G.paved) firstRoads(R);
  for (const g of G.gangs) if (g.fund !== undefined) for (const b of G.bridges!) if (b.i === g.i && b.since === undefined) b.at = Math.min(b.of, b.at + g.work);
  if (season !== G.season) turn(R, season);
  if (WAYS.roads && day >= 6 && day < 12) for (const w of R.live()) duty(R, w);
}

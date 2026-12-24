// What people hold in their hands, and what they carry things on. Farms and workshops keep tools, workshops make them in
// hours that would otherwise go into other goods, and they wear out with use. A cart is made the same way, belongs to a farm
// or a workshop, is hired by whoever has something to sell in the next town, and wears out on the road.
// Written down here: how much work is in a set of tools or a cart, how long they last, that a place replaces what it has
// worn out when it can pay, and that a merchant with more to sell than one back can carry asks for a cart.
// Not written anywhere: how well equipped a town is, how many carts it has, or what a shortage of either does to it.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { bits, knowHow } from './arts.ts';
import { hash2 } from './rng.ts';
import { SALES_TAX } from './sim.ts';
import { BOATS } from './boats.ts';
import { IRON, bar, barter, dailyIron, ironIn, ironPrice, oldForge, rust, smithFor, smithing, wrought } from './iron.ts';
import { whittle } from './woods.ts';
import { unhorsed } from './herds.ts';

/** Switches, as in works.ts. With both off the world is the one it was before this file. `life` stretches how long things last. */
export const TOOLS = { tools: true, carts: true, life: 1 };

const SHIFT = 48; // ticks of work in a day, as in works.ts
const MARGIN = 1.25; // a workshop asks the same for its hours here as for building (works.ts)
const EDGE = 13; // hardened edges on tools, in arts.ts
const TIED = 1 << 6 | 1 << 8 | 1 << 14 | 1 << 15; // know-how that is worth nothing without the thing itself: plough, foot wheel, pedal loom, gears

/**
 * A set of tools for one worker: days of a craftsman's work in it, and goods for iron, steel and timber. At Cuxham in 1316-17
 * ploughs cost 326d without the shoeing. Eight servants worked there, and the hired reaping, weeding and threshing comes to about
 * three more, so 30d a head: 13d of it for smiths and hauling, 17d for steel, wheels and wood. A craftsman had 3d a day, and a
 * year here has 40 working days for some 250: 0.7 days of work, and stuff worth 0.9 days of pay.
 */
const SET = { days: 0.7, goods: 0.6 };
/**
 * Working days a set lasts. On the land a year, which is what makes the line above a yearly cost. In a workshop three: a GUESS,
 * between a carpenter's few irons (axe 5d, auger 3d, a week's pay for the lot) and an armourer's shop (£13 16s 11d in 1514).
 */
const LASTS = { farm: 40, workshop: 120 };
/**
 * What gets done with bare hands and makeshifts. Felling with a stone axe took 3.6 times as long as with a steel one (Saraydar &
 * Shimada 1971). That half of a day's work turns on the tool is a GUESS: 1 / (0.5 + 0.5 * 3.6).
 */
const BARE = 0.43;
/** Hard steel wears about a fifth as fast as soft iron (wear goes with hardness, Archard 1953). That half of what wears out is the edge is a GUESS. */
const HARD = 0.65;
const HOME = 1 / 3; // GUESS: how fast a farmhand without a forge makes what a craftsman makes
const PARTS = 1.5; // days it takes to make one good's worth of parts by hand: what a craftsman needs in a town with ordinary ore and timber

/**
 * A cart: 4 days of work, and 2 goods for boards, nails and iron. About a fifth of a labourer's year. An iron-bound cart was
 * 4s around 1350, a tenth of a year's pay (Dyer), and later ones were dearer, so this is a GUESS within a wide range.
 */
const CART = { days: 4, goods: 2 };
/**
 * A boat for three cartloads: 13 days of work and 7 goods for oak, rivets, rope and sail. No price of a small boat before 1700 was found.
 * A 60-ton river trow of the 1790s cost about 3 days of a craftsman a ton, the copies of a Viking coaster 50. Seven a ton is a GUESS between
 * them, near the low end because the copies were built by volunteers with split planks.
 */
export const HULL = { days: 13, goods: 7 };
/** Days on the road that use one up. Upkeep of two carts or more was 125d a year at Cuxham, an eighth of a labourer's year for each: about two years of steady use. */
const ROAD = 96;
/** What one person carries, against the 420 food or 26 goods that go on a cart: 18 kilos over 30 km in a day (Rodrigue). That a meal weighs 0.45 kilos is a GUESS. */
export const BACK = { food: 40, goods: 2.5 };

export interface Order {
  is: 'tools' | 'cart' | 'boat' | 'bars' | 'bloom' | 'nails' | 'forge'; // the last four are the smith's (iron.ts)
  for: number; // the farm or workshop it is meant for, by id
  left: number; // days of work still to do
  goods: number; // iron, boards and nails still to come; nobody can start without them
  // iron.ts
  iron?: number; // kilos of bar iron still to come
  kg?: number; // all told, or how much of it there will be
  w?: number; // the town it is for, when that is not the smith's own
  way?: number; // the days on the road for it, which are paid for too
  wood?: boolean; // made without any iron
}

export const wage = (sim: Simulation) => { const W = sim.world.byType.workshop; let s = 0; for (const w of W) s += w.wage; return W.length ? s / W.length : 9 * sim.wageLevel; };
const price = (sim: Simulation, k: ReturnType<typeof takes>) => k.days * wage(sim) * MARGIN + k.goods * (sim.world.byType.market[0]?.priceGoods ?? 14) + (k.iron && k.iron * ironPrice(sim));
export const setPrice = (sim: Simulation) => price(sim, takes('tools'));
export const cartPrice = (sim: Simulation) => price(sim, takes('cart'));
const KIND = { tools: SET, cart: CART, boat: HULL };
/** Cubic metres of tree in each (GUESSES). A boat of 14 metres took ten large oaks (Roar Ege); one of three tons about five of a cubic metre. */
const TREE = { tools: 0.1, cart: 1, boat: 5 };
type Thing = keyof typeof KIND;
/** The work and the goods in one of them, and the iron where that is counted by itself. How much is in a boat is the weakest number here, so a switch can stretch it. */
const takes = (is: Thing) => {
  const k = KIND[is], x = is === 'boat' ? BOATS.work : 1, { iron, less } = ironIn(is);
  return { days: k.days * x, goods: (k.goods - less) * x, iron: iron * x };
};
const begin = (is: Thing, b: Building, way = 0): Order => { const { days, goods, iron } = takes(is); return { is, for: b.id, left: days + way, goods, ...(iron && { iron, kg: iron }) }; };
export const boatPrice = (sim: Simulation) => price(sim, takes('boat'));
/** Where a workplace keeps the carts and the boats it owns, and what they cost. */
const YARD = { cart: 'carts', boat: 'boats' } as const;
type Craft = keyof typeof YARD;
const costOf = { cart: cartPrice, boat: boatPrice };
/** A cart on bare wheels, or a boat held by wooden nails, lasts so much of the time (GUESS). */
const BARE_WHEELS = 0.6;

// ------------------------------------------------------------------ axes, ploughs and the bench
// Who fells and builds needs an axe, who works the land a plough, and one is no use for the other. Building.tools stays what the rest of the world
// reads: how many whole sets all of it comes to.
const kinds = () => IRON.kinds && TOOLS.tools;
type Tool = 'axe' | 'plough' | 'saw';
/** What each is worth of a set: axe and auger 8d in 1457, a day and a half of a craftsman; the whole ten (Dyer; SET above). `plough` is all that works the land, `saw` all else at a bench. */
const WORTH = { axe: 0.15, plough: 0.85, saw: 0.85 };
/** Days of steady use. What works the land costs a set a year, as at Cuxham; three years for the others are the GUESS in LASTS. */
const LIFE = { axe: 120, plough: 34, saw: 120 };
/** A hardwood ard does 0.6 of the work on light soil and 0.25 on heavy (GUESSES of the researcher, after Crossley 1981): a cover of 0.3 in `grip`. */
const WOOD = 0.3;
const main = (b: Building): Tool => (b.type === 'farm' ? 'plough' : 'saw');
const value = (k: Record<Tool, number>) => k.axe * WORTH.axe + (k.plough + k.saw) * WORTH.saw;
const total = (b: Building) => { b.tools = value(b.kit!); };
/** How many hands each kind here is enough for. A number of sets that came some other way, in settlers' packs or an old save, is so many of each. */
export function kit(b: Building) {
  const n = b.tools ?? 0, k = b.kit;
  if (!k || Math.abs(value(k) - n) > 1e-6) b.kit = { axe: n, plough: 0, saw: 0, [main(b)]: n };
  return b.kit!;
}
/** What this person has in hand at work: an axe on a building site, else what the place is for. */
function using(sim: Simulation, p: Person, job: Building): Tool {
  const w = p.act.dest === job.id && !job.work ? undefined : sim.world.buildings[p.act.dest]?.work;
  return w?.go && w.crew.includes(p.id) ? 'axe' : main(job);
}
function rub(b: Building, k: Tool, days: number, hard: number) {
  const K = kit(b), n = Math.min(K[k], days / (LIFE[k] * TOOLS.life * hard));
  if (!n) return;
  K[k] -= n;
  total(b);
  rust(b, n * WORTH[k]);
}
/** Sets that are missing for so many hands. */
const lack = (b: Building, hands: number) => { const K = kit(b); return WORTH.axe * Math.max(0, hands - K.axe) + WORTH.saw * Math.max(0, hands - K[main(b)]); };
/** One set's worth of work comes to `b`, in whatever is shortest at the place it was made for. */
function fill(b: Building, n: number, like = b) {
  const up = like.employees.length + 1, all = lack(like, up), a = all ? (WORTH.axe * Math.max(0, up - kit(like).axe)) / all : WORTH.axe, K = kit(b);
  K.axe += (n * a) / WORTH.axe;
  K[main(like)] += (n * (1 - a)) / WORTH.saw;
  total(b);
}
/** What they can carve for themselves without a smith: enough to scratch the ground or shave a board, but no axe, and three of them are no plough. */
function carve(b: Building) {
  const K = kit(b), k = main(b), had = K[k];
  K[k] = Math.max(had, Math.min(had + WOOD, WOOD * b.employees.length));
  total(b);
  rust(b, (had - K[k]) * WORTH[k]); // worn out it leaves nothing for the smith, so that is taken off beforehand
}
const bare = (b: Building) => kit(b)[main(b)] <= WOOD * (b.employees.length - 1);
/** What `s` could let `b` have of the kinds it is short of, in sets; and handing over `n` of it. */
function each(s: Building, b: Building, f: (k: Tool, q: number) => void) {
  for (const k of ['axe', main(b)] as Tool[]) f(k, Math.min(Math.max(0, kit(s)[k] - (s.closed || (k !== 'axe' && k !== main(s)) ? 0 : s.employees.length + 1)), Math.max(0, b.employees.length + 1 - kit(b)[k])));
}
function over(s: Building, b: Building) { let n = 0; each(s, b, (k, q) => { n += q * WORTH[k]; }); return n; }
function pass(s: Building, b: Building, n: number) {
  const part = n / over(s, b), had = b.tools ?? 0;
  b.keen = ((b.keen ?? 0) * had + (s.keen ?? 0) * n) / (had + n);
  each(s, b, (k, q) => { kit(s)[k] -= q * part; kit(b)[k] += q * part; });
  total(s); total(b);
}

// ------------------------------------------------------------------ at work
/** How far the tools at this workplace go round, 0 to 1. Called for each tick somebody works, and wears them by as much. */
export function takeUp(sim: Simulation, p: Person, job: Building): number {
  if (!TOOLS.tools) return 1;
  if (job.tools === undefined) return job.work?.go ? borrow(sim, p, 1 / SHIFT) : 1; // innkeepers and shopkeepers at their own walls
  const k = kinds() ? using(sim, p, job) : undefined;
  const cover = Math.min(1, (k ? kit(job)[k] : job.tools) / Math.max(1, job.employees.length));
  wearOut(job, cover / SHIFT, k);
  return cover;
}
/** Takes off what so many days of use wear away. */
function wearOut(b: Building, days: number, k?: Tool) {
  if (k) return rub(b, k, days, 1 + HARD * (b.keen ?? 0));
  b.tools = Math.max(0, b.tools! - days / (LASTS[b.type as 'farm' | 'workshop'] * TOOLS.life * (1 + HARD * (b.keen ?? 0))));
}
/**
 * Whoever builds for themselves works with the tools from their job, or with a set that is lying spare somewhere in town, and with
 * bare hands if there is none. Which it is, 0 to 1. That neighbours lend for nothing is a guess. What they need of a set is the axe.
 */
export function borrow(sim: Simulation, p: Person, days: number): number {
  if (!TOOLS.tools) return 1;
  const k = kinds() ? 'axe' : undefined, has = (b: Building) => (k ? kit(b)[k] : b.tools ?? 0);
  let from = p.jobId >= 0 ? sim.world.buildings[p.jobId] : null;
  let cover = from?.tools ? Math.min(1, has(from) / Math.max(1, from.employees.length)) : 0;
  if (!cover) for (const type of ['farm', 'workshop'] as const) for (const b of sim.world.byType[type]) {
    const spare = Math.min(1, has(b) - b.employees.length);
    if (spare > cover) { cover = spare; from = b; }
  }
  if (cover) wearOut(from!, cover * days, k);
  return cover;
}
export const grip = (cover: number) => BARE + (1 - BARE) * cover;
/** What someone's know-how adds. Knowing about a better plough is no use to a farm that has none. */
export const skilled = (p: Person, farm: boolean, cover: number) => knowHow(p, farm) - 0.05 * (1 - cover) * bits(p.arts & TIED & (farm ? 0xff : 0xff00));

/** Somebody at the bench puts the hour into what has been ordered, if there is anything they can get on with. */
export function craft(b: Building, out: number): boolean {
  const o = b.making?.find((x) => x.left > 0 && x.goods <= 0 && !x.iron);
  if (!o) return false;
  o.left = Math.max(0, o.left - out / SHIFT);
  return true;
}
/** The same on a farm, where nobody has a forge or the practice. */
export const makeshift = (b: Building, out: number) => craft(b, out * HOME);

// ------------------------------------------------------------------ each morning
const add = (b: Building, n: number, keen: number, like = b) => {
  const had = b.tools ?? 0;
  b.keen = had + n > 0 ? ((b.keen ?? 0) * had + keen * n) / (had + n) : 0;
  if (kinds()) fill(b, n, like);
  else b.tools = had + n;
};
/** Hands left at the bench once the building crew has gone to its site. */
const bench = (sim: Simulation, s: Building) => s.employees.length - (s.site !== undefined ? sim.world.buildings[s.site].work?.crew.length ?? 0 : 0);

/** The workshop that would be done soonest, of all of them or of the smiths. */
export function maker(sim: Simulation, craft?: 'smith'): Building | null {
  let best: Building | null = null;
  let soon = Infinity;
  for (const s of sim.world.byType.workshop) {
    const n = bench(sim, s);
    if (n < 1 || (craft ? s.craft !== craft : s.craft === 'mill')) continue;
    let t = 1;
    for (const o of s.making ?? []) t += o.left;
    if (t / n < soon) { soon = t / n; best = s; }
  }
  return best;
}

/** When the record begins, or an older world is opened, everybody at work has what they work with, and most farms a cart. */
function first(sim: Simulation, places: Building[], going: Building[]) {
  const B = sim.world.buildings;
  const fresh = (k: 'tools' | 'carts') => !B.some((b) => b[k] !== undefined);
  const tools = TOOLS.tools && fresh('tools');
  const carts = TOOLS.carts && fresh('carts');
  const iron = smithing() && !B.some((b) => b.iron !== undefined);
  for (const b of [...places, ...going]) {
    if (TOOLS.tools) b.tools ??= 0; // somebody setting up on their own has to buy
    if (TOOLS.tools) b.keen ??= 0;
    if (TOOLS.carts) b.carts ??= 0;
    if (TOOLS.carts) b.asked ??= 0;
    if (smithing()) { b.iron ??= 0; b.old ??= 0; }
    b.making ??= [];
  }
  if (!tools && !carts && !iron) return;
  const lead = sim.people[0];
  const old = lead?.cameDay >= 0 && sim.day - lead.cameDay <= 2 && lead.origin && sim.realm ? sim.realm.towns[lead.origin.w] : null;
  if (old) return bring(old, places, tools, carts);
  if (iron) oldForge(sim);
  for (const b of places) {
    if (tools) b.tools = b.employees.length + hash2(b.id + 5, 31 + sim.idx);
    if (carts && b.type === 'farm') b.carts = 0.2 + 0.8 * hash2(b.id + 5, 37 + sim.idx); // of every age
  }
}
/** Settlers bring what they worked with at home, and one cart to put it on. The town they left has that much less. */
function bring(old: Simulation, places: Building[], tools: boolean, carts: boolean) {
  const from = [...old.world.byType.farm, ...old.world.byType.workshop];
  if (tools) for (const b of places) for (let i = 0; i < b.employees.length; i++) {
    const s = from.reduce((x, y) => ((y.tools ?? 0) - y.employees.length > (x.tools ?? 0) - x.employees.length ? y : x));
    const n = Math.min(1, s.tools ?? 0);
    if (n <= 0) break;
    s.tools! -= n;
    add(b, n, s.keen ?? 0);
  }
  const s = carts ? cartAt(old) : null;
  if (s && places.length) places[0].carts = lend(s);
}

/** Iron, boards and nails: off the shop's own shelf, or bought at the market, where other towns' goods are sold as well. */
function supply(sim: Simulation, s: Building, o: Order) {
  const own = Math.min(o.goods, s.stockGoods);
  s.stockGoods -= own;
  o.goods -= own;
  for (const m of sim.world.byType.market) {
    const q = Math.min(o.goods, m.stockGoods, s.cash / m.priceGoods);
    if (q <= 0) continue;
    const sum = q * m.priceGoods;
    s.cash -= sum; // shared out as whatever is sold over the counter, see shopAt in mind.ts
    m.cash += sum * 0.25;
    sim.craftFund += sum * 0.65;
    sim.treasury += sum * SALES_TAX;
    m.stockGoods -= q;
    o.goods -= q;
  }
  if (o.goods < 1e-9) o.goods = 0;
}

/** What goods were put by for it when all of them had come. */
const goodsIn = (o: Order) => (!(o.is in KIND) ? barter(o) : o.is === 'tools' && o.wood ? 0 : takes(o.is as Thing).goods);

/** A finished piece goes to whoever wanted it, against payment. If they cannot pay after all it stays with the maker, to use or to sell. */
function handOver(sim: Simulation, s: Building, o: Order) {
  if (wrought(sim, s, o) || !(o.is in KIND)) return;
  o.is = o.is as Thing;
  whittle(sim, TREE[o.is]);
  const to = (o.w === undefined ? sim : sim.realm!.towns[o.w]).world.buildings[o.for];
  const sum = o.is === 'tools' ? setPrice(sim) + (o.way ?? 0) * wage(sim) * MARGIN : costOf[o.is](sim);
  let at = s;
  if (to !== s && !to.closed && to.cash >= sum) {
    to.cash -= sum;
    s.cash += sum;
    at = to;
  }
  if (o.is !== 'tools') {
    at[YARD[o.is]] = (at[YARD[o.is]] ?? 0) + (o.wood ? BARE_WHEELS : 1);
    if (o.wood && o.is === 'cart') rust(at, -BARE_WHEELS, 'cart'); // bare wheels leave no old iron, as with what is carved
    sim.note(o.is, { b: at.id });
  } else if (o.wood) carve(at);
  else add(at, 1, s.type === 'workshop' && s.employees.some((id) => (sim.people[id].arts >> EDGE) & 1) ? 1 : 0, to);
}

export function dailyTools(sim: Simulation) {
  if (!TOOLS.tools && !TOOLS.carts) return;
  const B = sim.world.buildings;
  const W = sim.world.byType;
  const places = [...W.farm, ...W.workshop];
  // a farm or workshop its founder is still putting up: they need something to do it with
  const going = B.filter((b) => b.work?.is === 'new' && (b.type === 'farm' || b.type === 'workshop') && !b.closed && !b.ruin && !b.gone);
  first(sim, places, going);
  const coming = new Map<number, number>();
  for (const s of B) {
    if (!s.making?.length) continue;
    if (s.closed) {
      // half-made things are nobody's, and the stuff put by for them goes to the others in the trade
      for (const o of s.making) {
        if (s.type === 'workshop' && W.workshop.length) W.workshop[0].stockGoods += goodsIn(o) - o.goods;
        if (o.iron !== undefined) s.iron = (s.iron ?? 0) + o.kg! - o.iron;
      }
      s.making.length = 0;
      continue;
    }
    const done = s.making.filter((o) => o.left <= 0);
    if (done.length) s.making = s.making.filter((o) => o.left > 0);
    for (const o of done) handOver(sim, s, o);
    for (const o of s.making) { if (o.goods > 0) supply(sim, s, o); bar(sim, s, o); }
    for (const o of s.making) if (o.is === 'tools' && o.w === undefined) coming.set(o.for, (coming.get(o.for) ?? 0) + 1);
  }
  // what is being made for this town elsewhere
  if (smithing() && sim.realm) for (const T of sim.realm.towns) if (T !== sim) for (const s of T.world.byType.workshop) for (const o of s.making ?? []) if (o.w === sim.idx) coming.set(o.for, (coming.get(o.for) ?? 0) + 1);
  if (TOOLS.tools) for (const b of [...places, ...going]) equip(sim, b, coming.get(b.id) ?? 0);
  for (const b of places) if (b.asked) {
    const is = b.asked === 2 ? 'boat' : 'cart';
    b.asked = 0;
    order(sim, b, is);
  }
  dailyIron(sim);
}

/** Every place likes to have a set for each of its people and one to spare, so that nobody waits while the next is being made. One still going up buys no spare. */
function equip(sim: Simulation, b: Building, coming: number) {
  const hands = b.employees.length;
  const going = b.work?.is === 'new';
  // a founder buys as soon as what they have is half gone, everybody else when a whole set is missing from the shelf
  let want = going ? Math.round(hands - (b.tools ?? 0) - coming) : Math.floor((kinds() ? lack(b, hands + 1) : hands + 1 - (b.tools ?? 0)) - coming);
  if (!hands || want < 1) return;
  const smith = smithing() ? smithFor(sim) : null, from = smith?.at ?? sim;
  const each = setPrice(from) + (smith?.way ?? 0) * wage(from) * MARGIN;
  // what a workshop has over, or a place that closed down left behind
  for (const s of sim.world.buildings) {
    if (want < 1) return;
    if (s === b || !s.tools || !(s.closed || s.type === 'workshop')) continue;
    const n = Math.min(want, kinds() ? over(s, b) : s.closed ? s.tools : s.tools - s.employees.length - 1, b.cash / each);
    if (n < 0.1) continue;
    b.cash -= n * each;
    if (s.closed) sim.treasury += n * each; // its owner has gone, and the town sees to what is left
    else s.cash += n * each;
    if (kinds()) pass(s, b, n);
    else { s.tools -= n; add(b, n, s.keen ?? 0); }
    want = Math.floor(want - n);
  }
  if (b.type === 'workshop' && !going && (!smithing() || b.craft === 'smith')) {
    // its own first: without them everything else goes slowly
    for (; want > 0; want--) b.making!.unshift(begin('tools', b));
    return;
  }
  const s = smithing() ? smith && smith.s : maker(sim);
  let purse = b.cash - coming * each;
  if (s) for (; want > 0 && purse >= each; want--, purse -= each) s.making!.push({ ...begin('tools', b, smith?.way), ...(smith?.way && { w: sim.idx, way: smith.way }) });
  // nobody to make them, or nothing to pay with: they make do with what they can knock together themselves
  if (want > 0 && !going && !coming && !b.making!.length && (smithing() ? bare(b) : (b.tools ?? 0) <= hands - 1) && (!s || b.cash < each)) {
    const { days, goods } = takes('tools');
    b.making!.push({ is: 'tools', for: b.id, left: days + goods * PARTS, goods: 0, ...(smithing() && { wood: true }) });
  }
}

// ------------------------------------------------------------------ carts and boats
/** The best cart or boat standing in town today, by the place that owns it. */
export function cartAt(sim: Simulation, is: Craft = 'cart'): Building | null {
  const k = YARD[is];
  if (is === 'cart' && unhorsed(sim)) return null;
  let best: Building | null = null, most = 0.05;
  const out = (b: Building) => (is === 'cart' ? sim.living.filter((p) => p.act.kind === 'wood' && p.act.yard === b.id).length : 0); // gone for wood
  for (const type of ['farm', 'workshop'] as const) for (const b of sim.world.byType[type]) if (b[k]) { const n = Math.min(1, b[k]! - out(b)); if (n > most) { most = n; best = b; } }
  return best;
}
/** One cart leaves the yard, or one boat the shore. The number is how much life is left in it. */
export function lend(b: Building, is: Craft = 'cart'): number {
  const k = YARD[is];
  const n = Math.min(1, b[k] ?? 0);
  b[k] = (b[k] ?? 0) - n;
  return n;
}
/** What the road takes out of it, there and back, and what its owner asks for that. */
export const roadWear = (days: number) => (2 * days) / (ROAD * TOOLS.life);
export const hire = (sim: Simulation, days: number) => roadWear(days) * cartPrice(sim) * MARGIN;

/** A merchant had more to sell than one back can carry and found no cart, or lost by having no boat (boats.ts), and asks whoever could best afford to have one made. */
export function askCart(sim: Simulation, is: Craft = 'cart'): boolean {
  if (is === 'cart' && unhorsed(sim)) return false; // it is not a cart they are short of
  const need = costOf[is](sim);
  let best: Building | null = null;
  for (const type of ['farm', 'workshop'] as const) for (const b of sim.world.byType[type]) {
    if (b.asked || b.making?.some((o) => o.is === is)) return false; // one is on its way
    if (b.cash >= need + b.employees.length * b.wage * 3 && b.cash > (best?.cash ?? 0)) best = b;
  }
  if (best) best.asked = is === 'boat' ? 2 : 1;
  return !!best;
}
function order(sim: Simulation, b: Building, is: Craft) {
  const each = costOf[is](sim), k = YARD[is];
  for (const s of sim.world.buildings) {
    if (!s.closed || !s[k]) continue;
    const n = Math.min(1, s[k]!);
    if (b.cash < n * each) continue;
    b.cash -= n * each;
    sim.treasury += n * each;
    b[k] = (b[k] ?? 0) + lend(s, is);
    return;
  }
  const s = b.type === 'workshop' && bench(sim, b) > 0 ? b : maker(sim);
  if (!s) return;
  s.making!.push(begin(is, b));
}
/** A cart whose driver will not be coming home stays where it is, at whichever farm has least to drive. A boat likewise. */
export function leaveCart(sim: Simulation, life: number, is: Craft = 'cart') {
  const F = sim.world.byType.farm, k = YARD[is];
  if (!F.length || life <= 0) return;
  const f = F.reduce((x, y) => ((y[k] ?? 0) < (x[k] ?? 0) ? y : x));
  f[k] = (f[k] ?? 0) + life;
}

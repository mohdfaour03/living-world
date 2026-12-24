// Things that have to be made. A building does not appear because somebody paid: hands put it up day by day, out of what
// workshops made, as well as those hands know how. After that it wears, and stands only as long as somebody sees to it.
// What people do here is written down as rules: an owner mends when they can pay, a builder builds the best they know, a
// family without a roof looks for an empty house, then for kin with room, then for a plot. What is not written anywhere is
// how good a town's houses are, how many stand empty, how big the town gets, or when the better kinds arrive.
import { isPublic, type Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { hash2 } from './rng.ts';
import { TILE } from './world.ts';
import { remember } from './psyche.ts';
import { borrow, grip } from './tools.ts';
import { ironPrice, nails, nailsIn } from './iron.ts';
import { endTurn, free, muster, spare } from './hands.ts';
import { haul, hew } from './woods.ts';

/**
 * Switches. With all of them off the world is the one it was before this file, byte for byte.
 * build: houses are put up by hands. wear: they age, are mended, and fall in. need: houses go up because somebody needs
 * one, and those who cannot pay a builder build for themselves. lanes: a lane is trodden further out when the lots run out.
 * land: settlers arrive at pegged-out ground and not at a finished town. shops: farms, workshops and public buildings are
 * built, wear and are mended as houses are. reuse: what is sound in the old building goes into the one put up in its place.
 * The next five are explained in hands.ts. seen: whoever works on a house for nothing is there while they do it, and it takes them that
 * time. stay: a family without a roof stays home from work to build while its food lasts. help: neighbours come if they are asked and
 * willing. spare: money is wanted for bread and for the children before it goes into a better house, and whoever builds to let
 * builds the cheapest. stalls: nothing stands on the market place of a new town until it is put up.
 */
export const WORKS = { build: true, wear: true, need: true, lanes: true, land: true, shops: true, reuse: true, seen: true, stay: true, help: true, spare: true, stalls: true, life: 1, days: 1 };

const YEAR = 48;
const JOINTS = 10, KILN = 11; // what framing a house and burning brick call for, in arts.ts
/**
 * By kind of building: days of work and goods to put up a house of it, years from sound to unfit if nobody lifts a hand,
 * and years until the frame itself is done for and only building anew will help.
 * Cost. A new three-bay house came to £3 or £4 with the timber, and £3 was close to a carpenter's earnings for a year in
 * about 1400 (Dyer 1986): here 40 working days, which is what kind 1 costs in wages and goods together. The cheapest
 * cottages, at 10 to 30 shillings, were a sixth to a half of that: kind 0. No figure was found for brick: a guess.
 * Life. A cheap house of posts set in the ground lasted some ten years unrepaired and about 25 on average (Moser et al.
 * 2003; rebuilt ones 15 to 35, Mytum & Meek 2020). On stone footings about 70, or a century and more (Dyer 1986). Thatch
 * is good for anything from 8 to 30 years, and the walls do not outlive it. Brick is a guess: nothing was found but that
 * some stand for centuries, and that empty houses of stone and mud brick are gone in 50 to 70 years.
 */
export const KINDS = [
  { name: 'posts in the ground, daub and thatch', days: 8, goods: 2, bare: 10, frame: 25 },
  { name: 'a timber frame on stone footings', days: 20, goods: 12, bare: 20, frame: 100 },
  { name: 'brick under tiles', days: 35, goods: 27, bare: 35, frame: 300 },
];
const kind = (b: Building) => KINDS[b.made ?? 1];
/** The goods in one, less the nails and hinges where iron is counted by itself (iron.ts). */
const goodsIn = (to: number) => KINDS[to].goods - nailsIn(to).less;
/** Everything but a house costs by the ground it covers, against an ordinary house of three tiles by two. */
const bulk = (b: Building) => (b.type === 'house' ? 1 : (b.w * b.h) / 6);
const MARGIN = 1.25; // what a master asks above the wages, for tools, carting and risk (a guess)
const CREW = 3;
export const PEGGED = 2.6; // days to do without one good's worth of nails and hinges. At a bench one takes 1.3 days (counted, 9 towns in 4 years); out here twice that (a guess)
/** Repairs came in two sizes: a few shillings on a £3 house for a worn roof, and two thirds of its price or more for one left to itself (Dyer 1986). */
const bill = (wear: number) => wear * (0.3 + 0.5 * wear);
/**
 * How much of the timber and iron in a sound building can go into the next one. Two old houses were put up again for about £2 each
 * where new timber would have made it £3 (Dyer 1986). A third of the price is three quarters of what the stuff for a framed
 * house costs here. One case, and the reckoning is mine: a guess.
 */
const SAVED = 0.75;
const DUE = 0.3; // how worn a building is when whoever keeps it sees to it (a guess)
/** How many days the frame of this one will last. */
const span = (b: Building) => kind(b).frame * WORKS.life * (0.7 + 0.6 * hash2(b.id + 3, 17)) * YEAR;

export interface Work {
  is: 'new' | 'mend' | 'again';
  to: number; // which kind it will be
  all: number; // days of work, all told
  left: number;
  goods: number; // timber, nails, laths, tiles: all told, and what has come
  come: number;
  by: number; // the workshop that took it on, -1 while nobody has
  crew: number[];
  done: number; // days worked since the last reckoning, by people who have to be paid for it
  go: boolean; // paid for and supplied, so there is something to do today
  wait: number; // days it has stood still
  bare?: boolean; // it goes on without any more goods, pegged and lashed
  own?: boolean; // a family is doing it with its own hands, on the days nobody employs them
  home?: boolean; // whoever ordered it means to live in it
  who?: number; // the tenant paying for it, when the owner does not
  help?: number[]; // neighbours who said they would come today
  hewn?: boolean; // its timber has been felled
  iron?: number; // kilos of nails and hinges it still wants (iron.ts), and the smith they lie ready at
  nails?: number;
}

/** What can be seen from the street. The map is painted again only when this changes. */
export function sight(b: Building): string {
  const w = b.work;
  const wear = b.wear ?? 0;
  return b.gone ? 'gone' : b.ruin && !w ? 'ruin' : w && w.is === 'new' ? `new${Math.floor((1 - w.left / w.all) * 3.999)}` : `${wear > 0.8 ? 3 : wear > 0.55 ? 2 : wear > 0.3 ? 1 : 0}${w ? 'w' : ''}/${b.made ?? ''}`;
}

/** Fit to be used, which is what the town's lists of houses, farms and the rest mean. */
const lists = (sim: Simulation, b: Building, on: boolean) => {
  const list = sim.world.byType[b.type];
  const i = list.indexOf(b);
  if (on && i < 0) { list.push(b); list.sort((x, y) => x.id - y.id); }
  if (!on && i >= 0) list.splice(i, 1);
};
export const standing = (b: Building) => !b.closed && !b.ruin && !b.gone && b.work?.is !== 'new';
const rising = (b: Building) => b.work?.is === 'new';
const begun = (b: Building) => b.work!.come > 0 || b.work!.left < b.work!.all;
const ages = (b: Building) => b.type === 'house' || (WORKS.shops && b.type !== 'park' && b.type !== 'plaza');

/**
 * The town as it is when the record begins: buildings of every age, the better houses belonging to those who own more. It has
 * been kept by the rules below all along, so what is in use is nowhere further gone than that, and frames are of any age
 * short of their last. Otherwise half the town would want a builder on the first morning. Empty houses nobody has kept.
 */
export function oldHouses(sim: Simulation, fresh: boolean) {
  if (!WORKS.wear) return;
  const rich = sim.people.map((p) => p.money).sort((a, b) => a - b)[Math.floor(sim.people.length * 0.7)] ?? 0;
  const salt = sim.townName.length * 131 + sim.townName.charCodeAt(0);
  for (const h of sim.world.buildings) {
    if (!ages(h) || rising(h) || h.stalls) continue;
    const own = h.landlord >= 0 ? sim.people[h.landlord] : null;
    // barns, where the records say how they were built, were as well framed as houses (Dyer 1986)
    h.made = h.type !== 'house' ? (fresh ? 0 : 1) : !fresh && own && own.homeId === h.id && own.money >= rich ? 1 : 0;
    h.wear = fresh ? 0 : hash2(h.id + 1, salt) * (h.type !== 'house' || h.residents.length ? DUE : 1);
    h.built = sim.day - (fresh ? 0 : Math.floor(hash2(h.id + 1, salt + 1) * span(h)));
  }
}

// ---------------------------------------------------------------- who pays
/** What the town must keep in its chest: something for a bad week, and the wages of those it employs. */
function kept(sim: Simulation) {
  let s = 150;
  if (WORKS.need) for (const b of sim.businesses) if (isPublic(b)) s += b.wage * b.employees.length * 6;
  return s;
}
const mine = (b: Building) => b.type !== 'house' && b.ownerId >= 0 && b.craft !== 'mill'; // a business somebody runs, who pays out of its till and then out of their own pocket
const townPays = (b: Building) => (b.type === 'house' ? b.work?.who === undefined && b.landlord < 0 : isPublic(b) || b.ownerId < 0);
const payer = (sim: Simulation, b: Building): Person | null => {
  const id = b.type === 'house' ? b.work?.who ?? b.landlord : b.craft === 'mill' && b.landlord >= 0 ? b.landlord : b.ownerId; // whose mill it is pays for it (mills.ts)
  return id >= 0 ? sim.people[id] : null;
};
/** What whoever pays for this building could put into it, over what they cannot do without: for a business, a week's wages and its owner's keep. */
export function purse(sim: Simulation, b: Building): number {
  const p = payer(sim, b);
  if (!p || isPublic(b)) return Math.max(0, sim.treasury - kept(sim));
  if (!mine(b)) return p.money;
  return rising(b) ? b.cash : Math.max(0, b.cash - b.employees.length * b.wage * 6) + Math.max(0, p.money - 100);
}
/** Coins leave the payer; what comes back is what there was to be had, and goes to whoever is owed. */
export function pay(sim: Simulation, b: Building, sum: number): number {
  const p = payer(sim, b);
  let got: number;
  if (!p || isPublic(b)) {
    got = Math.min(sum, Math.max(0, sim.treasury));
    sim.treasury -= got;
  } else if (mine(b)) {
    got = Math.min(sum, Math.max(0, b.cash));
    b.cash -= got;
    const rest = rising(b) ? 0 : Math.min(sum - got, p.money);
    p.money -= rest;
    got += rest;
  } else {
    got = Math.min(sum, p.money);
    p.money -= got;
  }
  return got;
}
const wage = (sim: Simulation) => { const W = sim.world.byType.workshop; let s = 0; for (const w of W) s += w.wage; return W.length ? s / W.length : 9 * sim.wageLevel; };
const goodsPrice = (sim: Simulation) => sim.world.byType.market[0]?.priceGoods ?? 14;
export const price = (sim: Simulation, to: number, part = 1) => part * (Math.max(0, KINDS[to].days * WORKS.days + haul(sim, to, KINDS[to].goods)) * wage(sim) * MARGIN + goodsIn(to) * goodsPrice(sim) + (nailsIn(to).iron && nailsIn(to).iron * ironPrice(sim)));

/** Timber, nails and tiles: from the shelves of the workshop on the job, then the others', then what is on sale in the market. */
function supply(sim: Simulation, b: Building, want: number, first: Building | null) {
  const w = b.work!, W = sim.world, each = goodsPrice(sim);
  for (const s of first ? [first, ...W.byType.workshop.filter((x) => x !== first)] : W.byType.workshop) {
    const q = Math.min(want, s.stockGoods, purse(sim, b) / each);
    if (!(q > 1e-9)) continue;
    s.stockGoods -= q;
    const paid = pay(sim, b, q * each); // on its own line: a workshop mending itself pays out of the till it pays into
    s.cash += paid;
    w.come += q;
    want -= q;
  }
  if (WORKS.need) for (const m of W.byType.market) {
    const q = Math.min(want, m.stockGoods, purse(sim, b) / each);
    if (!(q > 1e-9)) continue;
    m.stockGoods -= q;
    const paid = pay(sim, b, q * each); // shared out as any sale over that counter is
    m.cash += paid * 0.25;
    sim.craftFund += paid * 0.65;
    sim.treasury += paid * 0.1;
    w.come += q;
    want -= q;
  }
}

// ---------------------------------------------------------------- starting something
/** The best kind of building anybody in the trade here knows how to put up. */
function best(sim: Simulation): number {
  let known = 0;
  for (const w of sim.world.byType.workshop) for (const id of w.employees) known |= sim.people[id].arts;
  return (known >> KILN) & 1 ? 2 : (known >> JOINTS) & 1 ? 1 : 0;
}
/** What a job calls for. New brick has to be burnt; mending what stands is for anybody who can handle timber and mortar. */
const craftFor = (is: Work['is'], to: number) => (to === 0 ? -1 : to === 2 && is !== 'mend' ? KILN : JOINTS);
const start = (b: Building, is: Work['is'], to: number, part = 1, rotten = false): Work => {
  const days = Math.max(0.5, KINDS[to].days * WORKS.days * part * bulk(b));
  const old = WORKS.reuse && is === 'again' && !rotten ? goodsIn(b.made ?? 1) * (1 - (b.wear ?? 0)) * SAVED : 0; // never more than was in it
  return (b.work = { is, to, all: days, left: days, goods: Math.max(0, goodsIn(to) * part - old) * bulk(b), come: 0, by: -1, crew: [], done: 0, go: false, wait: 0 });
};
/** The best that can be paid for with something to spare. */
const within = (sim: Simulation, money: number, size = 1) => {
  let to = 0;
  for (let k = 1, top = best(sim); k <= top; k++) if (money >= price(sim, k, size) * 1.6) to = k;
  return to;
};
/** A ruin nobody else has a claim to, or else a free plot. */
function plot(sim: Simulation, id: number): Building | null {
  const h = sim.world.buildings.find((b) => b.type === 'house' && b.ruin && !b.gone && !b.work && (b.landlord < 0 || b.landlord === id)) ?? sim.world.addHouse();
  if (!h) return null;
  lists(sim, h, false);
  h.ruin = undefined;
  h.food = h.arrears = 0;
  return h;
}

/** Housing is short. Somebody with savings has one put up to let, or the town does. */
export function commission(sim: Simulation) {
  let coming = 0;
  for (const b of sim.world.buildings) if (b.type === 'house' && rising(b)) coming++;
  if (coming >= 3 && !WORKS.need) return;
  let who: Person | null = null;
  for (let i = 0; i < 24; i++) {
    const c = sim.rng.pick(sim.living);
    if (!c.alive || c.away || sim.age(c) < 20 || c.money < price(sim, 0) * 1.6) continue;
    // savings already promised to one house do not build a second
    if (WORKS.need && sim.world.buildings.some((b) => b.type === 'house' && rising(b) && b.landlord === c.id)) continue;
    if (!who || c.money > who.money) who = c;
  }
  if (!who && (sim.treasury - kept(sim) < price(sim, 0) || (WORKS.need && sim.world.buildings.some((b) => rising(b) && townPays(b) && (b.type === 'house' || begun(b)))))) return;
  const h = plot(sim, who ? who.id : -1);
  if (!h) return;
  h.landlord = who ? who.id : -1;
  h.made = WORKS.spare ? 0 : within(sim, purse(sim, h)); // the rent is the same for either
  start(h, 'new', h.made);
  sim.note('begun', { b: h.id, o: who?.id });
}

/** A farm, workshop or public building is to stand here. Until it does it makes nothing and is on nobody's list. */
export function groundwork(sim: Simulation, b: Building) {
  lists(sim, b, false);
  b.ruin = undefined;
  b.made = isPublic(b) || b.ownerId < 0 ? 0 : within(sim, b.cash, bulk(b));
  start(b, 'new', b.made);
}

/** Nothing stands on the market place yet. They trade there all the same, off carts and under sacking, and lose what the rain gets at. */
export function openAir(sim: Simulation, b: Building) {
  b.stalls = true;
  b.made = 0;
  b.wear = 1;
  b.built = sim.day;
  start(b, 'again', 0, 1, true);
}

// ---------------------------------------------------------------- hands
export const fit = (sim: Simulation, p: Person) => p.alive && !p.away && !p.sick && p.jailUntil <= sim.tick;
/** Able to put in a day at home: nobody employs them, or it is the one day in six they have off. */
export function idle(sim: Simulation, p: Person): boolean {
  const age = sim.age(p);
  return fit(sim, p) && age >= 14 && age <= 68 && !(p.jobId >= 0 && (sim.day + p.id) % 6);
}
/** Those who keep house together: a couple and their children, or one parent and theirs. */
function family(sim: Simulation, p: Person): Person[] {
  const g = [p];
  if (p.partnerId >= 0 && p.married && sim.people[p.partnerId].homeId === p.homeId) g.push(sim.people[p.partnerId]);
  for (const a of g.slice()) for (const id of a.children) {
    const k = sim.people[id];
    if (k.alive && k.homeId === p.homeId && k.partnerId < 0 && !g.includes(k)) g.push(k);
  }
  return g;
}

/** A builder's hour on the site. */
export function toil(b: Building, out: number, shift: number) {
  const w = b.work;
  if (!w || !w.go) return;
  const d = Math.min(w.left, out / shift);
  w.left -= d;
  w.done += d;
}
/** Whether an hour's work at `b` went into the building itself, and not into what is made there. */
export function labour(p: Person, b: Building, out: number): boolean {
  const w = b.work;
  if (w?.go && w.left > 0 && w.crew.includes(p.id)) {
    const d = Math.min(w.left, out / 48);
    w.left -= d;
    if (p.jobId !== b.id) w.done += d; // those who work here have their wages already
    return true;
  }
  // Nothing is made in a house, in half a barn, or in somebody else's shop. Whoever only came to build goes back to the bench.
  const idle = b.type === 'house' || rising(b) || (WORKS.shops && p.jobId !== b.id);
  if (idle && WORKS.build && p.jobId !== b.id) p.act.until = 0;
  return idle;
}

/** Where someone in the building trade goes to work today: the shop, or the site their shop has taken on. */
export function siteOf(sim: Simulation, p: Person, job: Building): Building {
  if (job.site === undefined) return job;
  const b = sim.world.buildings[job.site];
  return b.work?.go && b.work.left > 0 && b.work.crew.includes(p.id) ? b : job;
}

function moveIn(sim: Simulation, g: Person[], h: Building) {
  for (const q of g) {
    if (q.homeId === h.id) continue;
    sim.setHome(q, h);
    h.food += q.pack;
    q.pack = 0;
    if (sim.age(q) >= 16) sim.milestone(q, 'moved', { b: h.id });
  }
}

// ---------------------------------------------------------------- the end of a job, good or bad
/** The master sends in the bill for what his people have done since the last one. */
function reckon(sim: Simulation, b: Building) {
  const w = b.work!;
  if (w.done > 0 && w.by >= 0) {
    const paid = pay(sim, b, w.done * wage(sim) * MARGIN);
    sim.world.buildings[w.by].cash += paid;
  }
  w.done = 0;
}
/** The workshop goes back to its bench. */
function release(sim: Simulation, b: Building) {
  const w = b.work!;
  reckon(sim, b);
  const shop = w.by >= 0 ? sim.world.buildings[w.by] : null;
  if (shop && shop.site === b.id) shop.site = undefined;
  w.by = -1;
  w.go = false;
  w.crew.length = 0;
}
/** A business is closing: what it is owed for is paid, and what was being done to its own walls stops. */
export function downTools(sim: Simulation, b: Building) {
  if (b.site !== undefined) {
    const at = sim.world.buildings[b.site];
    if (at.work?.by === b.id) release(sim, at);
    b.site = undefined;
  }
  if (b.work) drop(sim, b);
}
/** What was carted in and not yet built in. */
const loose = (w: Work) => Math.max(0, w.come - w.goods * (1 - w.left / w.all));
/** It goes back to the trade, as when a shop is sold up. */
function cartBack(sim: Simulation, b: Building, q = loose(b.work!)) {
  const to = sim.world.byType.workshop[0] ?? sim.world.byType.market[0];
  if (to) to.stockGoods += q;
  b.work!.come -= q;
}
/** Work stops for good. Half a repair is worth something; half a building is a heap that rots, or a bare plot if nobody had begun. */
function drop(sim: Simulation, b: Building) {
  const w = b.work!;
  const bare = !begun(b);
  release(sim, b);
  cartBack(sim, b);
  b.work = undefined;
  if (w.is !== 'new') b.wear = (b.wear ?? 0) * (w.left / w.all);
  else if (!bare) { b.ruin = true; b.wear = 1; b.built = sim.day; }
  else clear(sim, b);
}
/** Nothing is left to see: the plot, and the field if there was one, is grass again and anybody's. */
function clear(sim: Simulation, b: Building) {
  const W = sim.world;
  b.gone = true;
  for (const r of b.field ? [b, b.field] : [b]) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) W.tiles[y * W.w + x] = TILE.GRASS;
  b.field = undefined;
  W.full = W.noField = false;
  W.reset();
}

function finish(sim: Simulation, b: Building) {
  const w = b.work!;
  release(sim, b);
  if (w.is !== 'mend') {
    b.made = w.to;
    b.built = sim.day;
  }
  b.wear = 0;
  b.work = undefined;
  if (b.stalls) { delete b.stalls; return sim.note('opened', { b: b.id }); }
  const o = b.type === 'house' ? (b.landlord >= 0 ? b.landlord : undefined) : b.ownerId >= 0 ? b.ownerId : undefined;
  if (w.is === 'again') sim.note('rebuilt', { b: b.id, o });
  if (w.is !== 'new') return;
  lists(sim, b, true);
  if (b.type !== 'house') {
    if (!sim.businesses.includes(b)) sim.businesses.push(b);
    sim.note('opened', { b: b.id, o });
    return;
  }
  const p = o !== undefined ? sim.people[o] : null;
  if (w.home && p && p.alive) {
    if (p.homeId !== b.id && !p.away && sim.home(p)?.landlord !== p.id) moveIn(sim, family(sim, p), b);
    sim.milestone(p, w.own ? 'raised_house' : 'built_home', { b: b.id });
    sim.note('raised', { b: b.id, o });
    return;
  }
  if (p) sim.milestone(p, 'built_house', { b: b.id });
  sim.note('built', { b: b.id, o });
}

// ---------------------------------------------------------------- a morning at a site
/** Yesterday's work is paid for, stuff is carted in, and a crew is found. */
function site(sim: Simulation, b: Building) {
  const w = b.work!;
  const W = sim.world;
  // the family that began it is dead or gone: from here on it is a house like any other the town might finish
  if (rising(b) && b.type === 'house' && b.landlord < 0 && !b.residents.length) w.own = w.home = undefined;
  if (w.who !== undefined && !(sim.people[w.who].alive && sim.people[w.who].homeId === b.id)) w.who = undefined;
  reckon(sim, b);
  if (w.left <= 1e-6) return finish(sim, b);
  if (WORKS.need && rising(b) && !begun(b) && townPays(b)) {
    // the town puts up one thing at a time, and begins when the chest can bear it; a pegged-out plot loses nothing by waiting
    const size = bulk(b);
    if (purse(sim, b) < price(sim, 0, size) * 1.2 || W.buildings.some((x) => x !== b && rising(x) && townPays(x) && begun(x))) return;
    const to = within(sim, purse(sim, b), size);
    if (to !== w.to) return void start(b, 'new', to);
  }
  hew(sim, w); // trees come before nails
  nails(sim, b, w.goods / goodsIn(w.to));
  const far = 1 - w.left / w.all;
  // enough for a third of the job ahead of the work
  const want = w.bare ? 0 : Math.min(w.goods, w.goods * (far + 0.34)) - w.come;
  const stuff = () => !!w.bare || w.come >= Math.min(w.goods, w.goods * (far + 0.1)) - 1e-6;
  // Posts and thatch can go up without a nail, pegged and lashed, which takes longer. So a hut never waits for a shop, and the
  // first workshop does not have to wait for a workshop.
  const makeDo = () => {
    if (!WORKS.need || w.to > 0 || stuff()) return;
    cartBack(sim, b); // the odd plank is of no use by itself
    const more = (w.goods - w.come) * PEGGED;
    w.left += more;
    w.all += more;
    w.goods = w.come && w.come / (1 - w.left / w.all); // so that what has come still counts as built in, all of it
    w.bare = true;
  };
  w.crew.length = 0;
  delete w.help;
  let queue = false; // there are builders who could do it, and they are all at work somewhere else

  if (w.own) {
    // Straw, clay and poles cost only time, and a family has that on the days nobody employs them. Neighbours carried and
    // walled for one another (custumal of Sturminster Newton, in Dyer 1986).
    if (want > 0) supply(sim, b, want, null);
    makeDo();
    w.go = false;
    const p = payer(sim, b);
    const hands = new Set(b.residents.map((id) => sim.people[id]));
    if (p && w.is === 'new') for (const q of family(sim, p)) hands.add(q);
    if (WORKS.seen) { if (stuff()) muster(sim, b, [...hands]); }
    else if (stuff()) for (const q of hands) if (w.left > 0 && idle(sim, q)) {
      w.go = true;
      w.left = Math.max(0, w.left - grip(borrow(sim, q, 1)));
      q.fun = Math.max(0, q.fun - 0.05);
    }
  } else {
    let shop = w.by >= 0 ? W.buildings[w.by] : null;
    const need = craftFor(w.is, w.to);
    const knows = (id: number) => need < 0 || ((sim.people[id].arts >> need) & 1) === 1;
    // a shop that has shrunk to its master, or lost the one who knew how, gives the job back
    if (shop && (shop.closed || shop.site !== b.id || shop.employees.length < 2 || !shop.employees.some(knows))) { release(sim, b); shop = null; }
    // those who work here put their own hands to it, all of them while there is nothing else to do
    const busy = b.site !== undefined ? W.buildings[b.site].work?.crew : undefined;
    const ours = b.type === 'house' || isPublic(b) ? [] : b.employees.filter((id) => sim.people[id].jobId === b.id && fit(sim, sim.people[id]) && !busy?.includes(id));
    if (!shop && (!ours.some(knows) || (w.to > 0 && purse(sim, b) > price(sim, w.to, bulk(b)) * (w.left / w.all) * 1.6))) {
      let most = 1;
      for (const s of W.byType.workshop) {
        if (s === b || s.site !== undefined || s.employees.length < 2 || !s.employees.some(knows)) continue;
        if (s.employees.length > most) { most = s.employees.length; shop = s; }
      }
      if (shop) { shop.site = b.id; w.by = shop.id; }
    }
    const can = ours.some(knows) || !!shop;
    queue = !can && W.byType.workshop.some((s) => s !== b && s.employees.length > 1 && s.employees.some(knows));
    if (can && want > 0) supply(sim, b, want, shop);
    if (can) makeDo();
    // no more of them than there is work for: a hand gets through about a day's work in a day
    if (shop) for (const id of shop.employees) if (w.crew.length < Math.min(CREW, shop.employees.length - 1, Math.ceil(w.left)) && fit(sim, sim.people[id])) w.crew.push(id);
    if (purse(sim, b) < w.crew.length * wage(sim) * MARGIN) w.crew.length = 0;
    if (can) w.crew.push(...ours.slice(0, w.is === 'new' ? ours.length : Math.min(CREW, Math.max(1, ours.length - 1))));
    w.go = w.crew.length > 0 && stuff();
    // no builder today, or nothing left to pay one with: a family camping on its plot does not sit and wait
    if (!w.go && w.to === 0 && w.home && rising(b) && b.residents.length) { release(sim, b); w.own = true; }
    if (!can && w.wait === 12 && w.to > best(sim)) { // nobody left who knows how: it will have to be something plainer
      const lie = loose(w);
      const plain = start(b, w.is, w.is === 'mend' ? w.to : best(sim), w.is === 'mend' ? w.goods / (goodsIn(w.to) * bulk(b)) : 1);
      Object.assign(plain, { left: plain.all * (1 - far), come: plain.goods * far + lie, wait: 13, home: w.home, who: w.who });
      cartBack(sim, b, Math.max(0, plain.come - plain.goods)); // a plainer one needs less
      return;
    }
  }
  if (!queue) w.wait = w.go ? 0 : w.wait + 1; // waiting one's turn is not giving up
  // whoever lives on the plot goes on trying, and what the town began for itself waits until it can go on
  if (w.wait <= YEAR / 2 || b.stalls || (w.is === 'new' && (b.residents.length || (b.type !== 'house' && townPays(b))))) return;
  if (w.is === 'new' && mine(b)) return sim.closeDown(b);
  if (w.is === 'new' && b.landlord >= 0) { release(sim, b); b.landlord = -1; w.home = false; w.wait = 0; } // half a house, and nobody's: perhaps the town will finish it
  else drop(sim, b);
}

// ---------------------------------------------------------------- wear
/** Too far gone to use. */
function fall(sim: Simulation, h: Building) {
  if (h.work) { release(sim, h); cartBack(sim, h); }
  h.work = undefined;
  const ids = h.residents.slice();
  lists(sim, h, false);
  const to = sim.vacantHouse();
  for (const id of ids) {
    const p = sim.people[id];
    // what was in the pantry goes with them
    if (to) to.food += h.food / ids.length;
    else p.pack += h.food / ids.length;
    sim.setHome(p, to);
    if (sim.age(p) >= 16) { p.moodMod -= 0.25; remember(sim, p, 'lost_home', -1, -0.8, 6); }
  }
  h.ruin = true;
  h.wear = 1;
  h.food = h.arrears = 0;
  h.built = sim.day; // from now on: how long it has lain in ruins
  sim.note('fell', { b: h.id, n: ids.length });
}

export function dailyWorks(sim: Simulation) {
  if (!WORKS.build && !WORKS.wear) return;
  const W = sim.world;
  const day = sim.day;
  for (const p of sim.living) if (p.turn) endTurn(sim, p); // yesterday's, if the night came first
  for (const h of W.buildings) {
    if (h.gone || !ages(h)) continue;
    const was = sight(h);
    if (h.landlord >= 0 && !sim.people[h.landlord].alive) h.landlord = -1;
    if (WORKS.wear) {
      if (h.ruin && !h.work) {
        // posts and thatch go back to the ground in a few years; brick takes a lifetime
        if (day - (h.built ?? 0) > kind(h).bare * YEAR) clear(sim, h);
      } else if (!rising(h)) (h.type === 'house' ? upkeep : repairs)(sim, h, day);
    }
    if (h.work) site(sim, h);
    if (rising(h)) for (const id of h.residents) { // camping on the plot, under whatever is up so far
      const p = sim.people[id];
      p.comfort = Math.max(0, p.comfort - 0.05);
      if (sim.season === 3) p.health -= 0.01;
    }
    if (sight(h) !== was) W.version++;
  }
}

const decay = (sim: Simulation, b: Building) => {
  if (!b.work?.go) b.wear = Math.min(1, (b.wear ?? 0) + 1 / (kind(b).bare * WORKS.life * YEAR)); // builders prop up what they are working on
  return sim.day - (b.built ?? 0) > span(b); // the frame itself is rotten
};

/** What pulling a house down throws away: what it would fetch as it stands, less the timber that goes into the next. */
const lost = (sim: Simulation, h: Building, rotten: boolean) =>
  rotten ? 0 : price(sim, h.made ?? 0, 1 - bill(h.wear ?? 0)) - (WORKS.reuse ? goodsIn(h.made ?? 1) * (1 - (h.wear ?? 0)) * SAVED * goodsPrice(sim) : 0);

function upkeep(sim: Simulation, h: Building, day: number) {
  const K = kind(h), made = h.made ?? 0;
  const spent = decay(sim, h);
  if (h.wear! >= 1) return fall(sim, h);
  if (h.work) return;
  // Somebody with money to spare who lives in a house of their own wants a better one, however sound the old one is. Whoever
  // only lets it out gets the same rent for either, and waits until it has to be seen to anyway.
  if (WORKS.need && h.landlord >= 0 && h.residents.includes(h.landlord) && !((day + h.id) % 6)) {
    // what they can spare has to cover the new one, and what the old one would still have fetched
    if (WORKS.spare) for (let k = best(sim), can = spare(sim, sim.people[h.landlord]); k > made; k--) if (can > price(sim, k) + lost(sim, h, spent)) return void start(h, 'again', k, 1, spent);
    if (!WORKS.spare) for (let k = best(sim), money = purse(sim, h); k > made; k--) if (money > price(sim, k) * 2) return void start(h, 'again', k, 1, spent);
  }
  if (h.wear! < DUE) return;
  // Thatch and daub anybody can see to: straw, clay and wattle cost nothing but the time of whoever lives there and is free
  // today. On a framed house that keeps the rain out and no more; the timbers want a carpenter.
  if (h.residents.length && !spent && (made === 0 || (WORKS.need && made === 1 && h.wear! > 0.45))) {
    const low = made ? 0.45 : 0.1;
    let off = h.wear!;
    for (const id of h.residents) {
      const p = sim.people[id];
      if (WORKS.seen) { // a day of it, and on no more than there is to do
        if (off <= (made ? 0.45 : DUE) || p.turn || !free(sim, p)) continue;
        p.turn = { b: h.id, n: 48 };
        off -= 0.3 / (K.days * WORKS.days);
        continue;
      }
      if (h.wear! < low || !idle(sim, p)) continue;
      h.wear = Math.max(0, h.wear! - 0.3 / (K.days * WORKS.days));
      p.fun = Math.max(0, p.fun - 0.05);
    }
    if (!made) return;
  }
  // An empty house earns nothing and shelters nobody, so nobody sends for a builder, whoever owns it. That is all that sets it
  // apart: no record says that empty houses decay faster, only that they are found in a worse state.
  if ((day + h.id) % 6 || !h.residents.length) return;
  // The rest takes a builder, and so somebody who can pay one. With money to spare they would rather have it better than it was.
  const money = purse(sim, h);
  const top = best(sim);
  if (!WORKS.spare) for (let k = top; k > made; k--) if (h.wear! > 0.45 && money > price(sim, k) * 2) return void start(h, 'again', k, 1, spent);
  // The one of the household who could best pay. Repairs were the tenant's duty as far back as manors kept records (Dyer 1986).
  let tenant: Person | null = null;
  if (WORKS.need) for (const id of h.residents) if (id !== h.landlord && sim.age(sim.people[id]) >= 16 && (!tenant || sim.people[id].money > tenant.money)) tenant = sim.people[id];
  if (spent) {
    if (h.wear! < 0.6) return;
    for (let k = Math.min(top, made); k >= 0; k--) if (money > price(sim, k) * 1.2) return void start(h, 'again', k, 1, true);
    // nobody to pay a builder: those who live in it take it down and put it up again themselves, as plainly as may be
    if (!WORKS.need || !h.residents.length) return;
    Object.assign(start(h, 'again', 0, 1, true), { own: true, who: tenant?.id });
    return;
  }
  const cost = price(sim, made, bill(h.wear!));
  if (money > cost * 1.5) start(h, 'mend', made, bill(h.wear!));
  else if (tenant && tenant.money > cost * 2) start(h, 'mend', made, bill(h.wear!)).who = tenant.id;
}

/**
 * A place of work. Whoever works there sees to it in working hours, so a leaking barn costs a day's threshing and a few
 * nails, and only what none of them can do costs a builder. One that is in use is never given up for its roof: it goes on
 * working badly until somebody can pay. A closed one has nobody.
 */
function repairs(sim: Simulation, b: Building, day: number) {
  const made = b.made ?? 0;
  const spent = decay(sim, b);
  if (b.closed) { if (b.wear! >= 1) fall(sim, b); return; }
  if (b.work || b.wear! < DUE || (day + b.id) % 6) return;
  const size = bulk(b), money = purse(sim, b), top = best(sim);
  const need = craftFor('mend', made);
  const able = !isPublic(b) && b.employees.length > 0;
  const ours = able && (made === 0 || b.employees.some((id) => (sim.people[id].arts >> need) & 1));
  for (let k = top; k > made; k--) if (b.wear! > 0.45 && money > price(sim, k, size) * 2) return void start(b, 'again', k, 1, spent);
  if (spent) {
    if (b.wear! < 0.6) return;
    for (let k = Math.min(top, made); k >= 0; k--) if (money > price(sim, k, size) * 1.2) return void start(b, 'again', k, 1, true);
    if (able) start(b, 'again', 0, 1, true);
    return;
  }
  const part = bill(b.wear!);
  if (money > (ours ? goodsIn(made) * goodsPrice(sim) * size * part * 1.2 : price(sim, made, size * part) * 1.5)) start(b, 'mend', made, part);
}

// ---------------------------------------------------------------- who needs a house
/** Could the town find a place for one more family: an empty house, or ground to build on? */
export const roomIn = (sim: Simulation) => !!sim.vacantHouse() || (WORKS.need && !sim.world.full);

/** A family begins a house of its own: with a builder if they can pay one, else with their own hands. `stuff` is what they have by them already. */
export function ownHouse(sim: Simulation, p: Person, g: Person[], camp: boolean, stuff = 0): boolean {
  const h = plot(sim, p.id);
  if (!h) return false;
  h.landlord = p.id;
  h.made = within(sim, p.money);
  if (WORKS.spare) for (const can = spare(sim, p); h.made && can < price(sim, h.made);) h.made--;
  const w = start(h, 'new', h.made);
  w.home = true;
  w.own = p.money < price(sim, h.made) * 1.6;
  w.come = Math.min(w.goods, stuff);
  if (camp) moveIn(sim, g, h);
  sim.note('begun', { b: h.id, o: p.id });
  return true;
}

/**
 * Every day: who has no roof, or shares one with too many. They take an empty house, or go to kin with room, or find a
 * plot. Others put up houses to let when they can count on tenants. The town grows as far as there are people who want to
 * live in it and ground to put them on, and nothing is built that nobody asked for.
 */
export function roofs(sim: Simulation) {
  const W = sim.world, day = sim.day;
  let spare = 0;
  for (const h of W.byType.house) if (!h.residents.length) spare++;
  const own = new Set<number>(); // those who have a house under way
  for (const b of W.buildings) if (b.type === 'house' && rising(b)) { if (b.work!.home) own.add(b.landlord); else if (b.landlord >= 0 || begun(b)) spare++; }
  let seek = 0;
  for (const p of sim.living) {
    if (!p.alive || p.away || sim.age(p) < 18) continue;
    const o = p.partnerId >= 0 && p.married ? sim.people[p.partnerId] : null;
    const both = o && o.homeId === p.homeId && !o.away ? o : null;
    if (both && both.id < p.id) continue; // counted with the other
    if (own.has(p.id) || (o && own.has(o.id))) continue;
    const h = sim.home(p);
    // a couple crowded in with others: more than six under one roof, some of them neither theirs nor children of theirs
    if (h && !(both && h.residents.length > 6 && h.landlord !== p.id && h.landlord !== both.id)) continue;
    if (!h && p.jailUntil > sim.tick) continue;
    const g = family(sim, p);
    if (h && g.length === h.residents.length) continue;
    seek++;
    if (h && (day + p.id) % 6) continue; // whoever has a roof looks round once a week
    const lead = both && both.money > p.money ? both : p;
    if (h) {
      const v = sim.vacantHouse();
      if (v && lead.money > 60 * sim.wageLevel) { moveIn(sim, g, v); continue; } // three weeks' rent in hand
    } else {
      const k = kin(sim, g);
      if (k) {
        for (const q of g) { sim.setHome(q, sim.home(k)); if (sim.age(q) >= 16) sim.milestone(q, 'moved_in', { o: k.id }); }
        continue;
      }
    }
    ownHouse(sim, lead, g, !h);
  }
  // Some houses always stand empty between one household and the next; about one in twenty is a guess, and the old rule of
  // three came to the same in a town of sixty houses. Whoever builds to let looks for more tenants than there are houses.
  if (seek + 0.05 * W.byType.house.length > spare) commission(sim);
}

/** A parent, grown child, brother or sister who has room for them all. */
function kin(sim: Simulation, g: Person[]): Person | null {
  for (const p of g) {
    if (sim.age(p) < 18) continue;
    for (const id of [...p.parents, ...p.children, ...p.parents.flatMap((q) => sim.people[q].children)]) {
      const k = sim.people[id];
      if (!k.alive || k.away || k.homeId < 0 || g.includes(k) || sim.age(k) < 18 || (p.rels.get(id)?.aff ?? 0) < 0) continue;
      if (sim.world.buildings[k.homeId].residents.length + g.length <= 7) return k;
    }
  }
  return null;
}

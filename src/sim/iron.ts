// Where iron comes from and who works it. Ore lies in some places and not in others. Whoever has it near and knows how can smelt it
// with a great deal of charcoal, everybody else buys bars. A smith makes axes, ploughs, tyres and nails of them, the iron rubs off in use,
// and what is left of a worn piece goes back into the fire.
// Written down here: how much iron and work is in each thing, that a smith keeps half a year's iron by him and gets it the cheapest way
// he can, that a workshop lights a forge when that pays, and that a village without one waits for the smith of the next. Not written
// anywhere: which towns smelt, which have a smith, what iron costs, who carries it where, or what a shortage does.
import { hash2 } from './rng.ts';
import type { Realm } from './realm.ts';
import { COST, LAND, type Region } from './region.ts';
import type { Simulation } from './sim.ts';
import { TOOLS, maker, wage, type Order } from './tools.ts';
import type { Building, Person } from './types.ts';
import { WOODS, whittle } from './woods.ts';
import { WORKS, pay, purse } from './works.ts';

// Switches. smiths: tools, carts and boats take iron, and a smith; without it nothing else here happens, but for kinds: axes, ploughs and bench tools
// are counted apart. ore: some of the iron is dug and smelted here. nails: buildings take iron too. trade: merchants carry it.
export const IRON = { smiths: true, kinds: true, ore: true, nails: true, trade: true };
export const smithing = () => IRON.smiths && TOOLS.tools, kinds = () => IRON.kinds && TOOLS.tools;
const nailing = () => IRON.nails && smithing() && WORKS.build;

const YEAR = 48, MARGIN = 1.25; // a workshop asks the same for its hours here as in tools.ts
/**
 * Kilos of iron in a finished piece, all GUESSES. For each hand on a farm half of a plough's share and coulter (3 and 3), a spade's edge, a
 * sickle and a felling axe seldom used; at a bench axe, auger, saw, chisels and hammers. A cart with bound wheels had 30 at most at Dyer's
 * price of 48d. Rivets for a boat of three tons. Nails, hinges and a latch by kind of house: 500 nails of 15 grams (Langeais, 992) for a framed one.
 */
const IN = { tools: 4.5, cart: 20, boat: 40 }, NAILS = [2, 8, 30];
const SCALE = 0.15; // burnt off in the forge each time (GUESS, 0.1 to 0.3)
const LOST = 0.3; // rubbed off or lost before a piece is given up (GUESS). On a farm that is 1.4 kg a hand and year; 100 g a hectare ploughed (Karlsson) comes to about 1.2
const fire = (kg: number) => kg / (1 - SCALE);
/** New iron a year for each set that wears out: what goes into the fire less the old one, 2.1 kilos. */
const NEW = fire(IN.tools) - IN.tools * (1 - LOST);
/** Kilos of bar iron that cost as much as one good: a bloom of Tudeley, 20d in 1330. So much less of "goods" is in a piece whose iron is counted by itself. */
const GOOD = 15;
/** What there is of iron in it, and the goods that iron used to stand for. The price of tools came from yearly accounts, so there it is only what was used up. */
export const ironIn = (is: 'tools' | 'cart' | 'boat') => (smithing() ? { iron: fire(IN[is]), less: (is === 'tools' ? NEW : fire(IN[is])) / GOOD } : { iron: 0, less: 0 });
export const nailsIn = (to: number) => (nailing() ? { iron: fire(NAILS[to]), less: fire(NAILS[to]) / GOOD } : { iron: 0, less: 0 });

/**
 * Traders from beyond the island take cloth and pots for their iron: 11 kilos for a good. At the works a kilo cost 0.45 days of a craftsman,
 * so 17 for a good; half as much again for the way here is a GUESS between a port (1.15 to 1.3) and a pedlar inland (1.6).
 */
const RIVER = 11;
const BLOOM = 15; // kilos, a day's work of one hearth blown by hand (King on Tudeley, 1330 to 1354)
const DAYS = 0.075; // days of a craftsman's pay in a kilo, ore, charcoal and hammering included: 20d a bloom at Tudeley, with 3d a day and 6 days in one
const GREEN = 30; // a crew that has never done it takes about 30 times as long (Crew 1991, from a summary). That each bloom halves the rest is a GUESS
const COAL = 0.2; // cubic metres of wood for a kilo: 20 of charcoal at 7 of wood each. Beginners burnt five times as much (Crew)
const HEARTH = 0.05; // and for a kilo worked at the forge: a quarter of that (GUESS)
const FAR = 16; // no ore was carted further than ten miles (Alsted)
/** A forge: hearth, bellows, anvil and hammers. An anvil was 20s and bellows 30s about 1500, a hundred days of a craftsman, here 17. The split is a GUESS. */
const FORGE = { days: 4, goods: 10 };
const PAYS = 10; // years in which it has to earn that back, as with a bridge (ways.ts)
const ROUND = 3; // sets a smith makes on one round through the villages, so that each pays a third of the way (GUESS)
const NAILING = 0.02; // days for a kilo of nails: 500 of them in a real day (GUESS)
const PEGS = 2.6; // days to do without a good's worth of them, as in works.ts
/** A hardwood ard does 0.6 of the work on light soil and 0.25 on heavy (GUESSES of the researcher, after Crossley 1981): a cover of 0.3 in tools.ts. */
export const WOOD = 0.3;

// ------------------------------------------------------------------ axes, ploughs and the bench
export type Tool = 'axe' | 'plough' | 'saw';
/** What each is worth of a set: axe and auger 8d in 1457, a day and a half of a craftsman; the whole ten (Dyer; tools.ts). `plough` is all that works the land, `saw` all else at a bench. */
const WORTH = { axe: 0.15, plough: 0.85, saw: 0.85 };
/** Days of steady use. What works the land costs a set a year, as at Cuxham; three years for the others are the GUESS in tools.ts. */
const LIFE = { axe: 120, plough: 34, saw: 120 };
const main = (b: Building): Tool => (b.type === 'farm' ? 'plough' : 'saw');
const total = (b: Building) => (b.tools = (b.kit!.axe * WORTH.axe) + (b.kit!.plough + b.kit!.saw) * WORTH.saw);
/** How many hands each kind here is enough for. A number of sets that came some other way, in settlers' packs or an old save, is so many of each. */
export function kit(b: Building) {
  const n = b.tools ?? 0, k = b.kit;
  if (!k || Math.abs(k.axe * WORTH.axe + (k.plough + k.saw) * WORTH.saw - n) > 1e-6) b.kit = { axe: n, plough: 0, saw: 0, [main(b)]: n };
  return b.kit!;
}
/** What this person has in hand at work: an axe on a building site, else what the place is for. */
export function using(sim: Simulation, p: Person, job: Building): Tool {
  const w = sim.world.buildings[p.act.dest]?.work;
  return w?.go && w.crew.includes(p.id) ? 'axe' : main(job);
}
export function rub(b: Building, k: Tool, days: number, hard: number) {
  const K = kit(b), n = Math.min(K[k], days / (LIFE[k] * TOOLS.life * hard));
  K[k] -= n;
  total(b);
  rust(b, n * WORTH[k] * IN.tools);
}
/** So much iron is worn out here. What has not rubbed off is good for the smith. */
export const rust = (b: Building, kg: number) => { if (smithing()) b.old = (b.old ?? 0) + kg * (1 - LOST); };
/** A cart's wheels, for so much of its life. */
export const tyres = (b: Building, life: number) => rust(b, life * IN.cart);
/** Sets that are missing for so many hands. */
export const lack = (b: Building, hands: number) => { const K = kit(b); return WORTH.axe * Math.max(0, hands - K.axe) + WORTH.saw * Math.max(0, hands - K[main(b)]); };
/** One set's worth of work comes to `b`, in whatever is shortest at the place it was made for. */
export function fill(b: Building, n: number, like = b) {
  const up = like.employees.length + 1, all = lack(like, up), a = all ? (WORTH.axe * Math.max(0, up - kit(like).axe)) / all : WORTH.axe, K = kit(b);
  K.axe += (n * a) / WORTH.axe;
  K[main(like)] += (n * (1 - a)) / WORTH.saw;
  total(b);
}
/** What they can carve for themselves without a smith: enough to scratch the ground or shave a board, but no axe, and three of them are no plough. */
export function carve(b: Building) {
  const K = kit(b), k = main(b);
  K[k] = Math.max(K[k], Math.min(K[k] + WOOD, WOOD * b.employees.length));
  total(b);
}
export const bare = (b: Building) => kit(b)[main(b)] <= WOOD * (b.employees.length - 1);
/** What `s` could let `b` have of the kinds it is short of, in sets; and handing over `n` of it. */
function each(s: Building, b: Building, f: (k: Tool, q: number) => void) {
  for (const k of ['axe', main(b)] as Tool[]) f(k, Math.min(Math.max(0, kit(s)[k] - (s.closed || (k !== 'axe' && k !== main(s)) ? 0 : s.employees.length + 1)), Math.max(0, b.employees.length + 1 - kit(b)[k])));
}
export function over(s: Building, b: Building) { let n = 0; each(s, b, (k, q) => { n += q * WORTH[k]; }); return n; }
export function pass(s: Building, b: Building, n: number) {
  const part = n / over(s, b), had = b.tools ?? 0;
  b.keen = ((b.keen ?? 0) * had + (s.keen ?? 0) * n) / (had + n);
  each(s, b, (k, q) => { kit(s)[k] -= q * part; kit(b)[k] += q * part; });
  total(s); total(b);
}

// ------------------------------------------------------------------ ore
/**
 * Ironstone in some hills, bog ore beside some rivers. Whether a stretch of 8 by 8 kilometres has any is one draw for all of it, because ore goes with the
 * rock. How many is set so that a quarter of the places for a town have some within an hour's walk (GUESS, 0.1 to 0.5: works lay in clusters on the orefields).
 */
export function lode(T: Region, salt: number): Uint8Array {
  return T.tiles.map((t, i) => {
    const cell = (k: number) => hash2(((i % T.w) >> 3) + salt, ((i / T.w) >> 3) + k);
    const hill = (t === LAND.HILL || t === LAND.MOUNTAIN) && cell(71) < 0.15, bog = (t === LAND.PLAIN || t === LAND.FOREST) && T.near(i).some((j) => T.tiles[j] === LAND.RIVER) && cell(72) < 0.15;
    return (hill || bog) && hash2(i, salt + 73) < 0.5 ? 1 : 0;
  });
}
const veins = new WeakMap<Region, Map<number, { i: number; d: number } | null>>();
/** The ore nearest to a site, and how far it is, counted in kilometres of open ground. */
export function vein(T: Region, site: number): { i: number; d: number } | null {
  let V = veins.get(T);
  if (!V) veins.set(T, (V = new Map()));
  if (V.has(site)) return V.get(site)!;
  const at = T.sites[site].y * T.w + T.sites[site].x, f = T.flood((_i, j) => COST[T.tiles[j]], (i) => i === at);
  let best = -1;
  T.ore?.forEach((o, i) => { if (o && f.dist[i] <= FAR && (best < 0 || f.dist[i] < f.dist[best])) best = i; });
  V.set(site, best < 0 ? null : { i: best, d: f.dist[best] });
  return V.get(site)!;
}
/** What a kilo would cost this workshop if it smelted for itself, in days and in wood, by how often anybody there has done it. */
export function smelting(sim: Simulation, s: Building, blooms = s.employees.reduce((n, id) => Math.max(n, sim.people[id].blooms ?? 0), 0)) {
  if (!IRON.ore || !sim.realm?.region.ore || (WOODS.timber && WORKS.build && sim.world.piece < 0)) return null; // no trees, no charcoal
  const at = vein(sim.realm.region, sim.realm.site[sim.idx]);
  // an hour there and an hour back out of a day of ten, for every 5 kilometres
  return at && { i: at.i, days: DAYS * (1 + at.d / 25) * (1 + GREEN / 2 ** blooms), wood: COAL * (1 + 4 / 2 ** blooms) };
}

// ------------------------------------------------------------------ smiths
export const smithies = (sim: Simulation) => sim.world.byType.workshop.filter((s) => s.craft === 'smith');
const river = (sim: Simulation) => (sim.world.byType.market[0]?.priceGoods ?? 14) / RIVER;
/** What a kilo of bar iron costs in town: the cheapest way to get another. */
export const ironPrice = (sim: Simulation) => smithies(sim).reduce((n, s) => Math.min(n, (smelting(sim, s)?.days ?? Infinity) * wage(sim) * MARGIN), river(sim));
/** Sets that wear out in a town in a year. */
const yearly = (sim: Simulation) => { let n = 0; for (const f of sim.world.byType.farm) n += f.employees.length; for (const w of sim.world.byType.workshop) n += w.employees.length / 3; return n; };
/** Would one more forge here earn its price in ten years, with the work shared among so many? What it earns is the margin on the smith's hours. */
const worthIt = (sim: Simulation, n: number) => (yearly(sim) * 0.7 * wage(sim) * (MARGIN - 1) * PAYS) / n >= forgePrice(sim);
const forgePrice = (sim: Simulation) => FORGE.goods * (sim.world.byType.market[0]?.priceGoods ?? 14) + FORGE.days * wage(sim) * MARGIN;
/** The smith who would be done soonest. With none in town the one from the nearest village that has one comes round, if it is no more than two days. */
export function smithFor(sim: Simulation): { s: Building; at: Simulation; way: number } | null {
  const s = maker(sim, 'smith'), R = sim.realm;
  if (s) return { s, at: sim, way: 0 };
  let best: { s: Building; at: Simulation; way: number } | null = null, near = 2;
  if (R) for (const j of R.live()) {
    const d = j === sim.idx || R.warBetween(sim.idx, j) ? Infinity : R.route(sim.idx, j).days, there = d <= near && maker(R.towns[j], 'smith');
    if (there) { near = d; best = { s: there, at: R.towns[j], way: (2 * d) / ROUND }; }
  }
  return best;
}
const wants = (o: Order) => (o.is === 'bars' || o.is === 'bloom' ? 0 : o.iron ?? 0), brings = (o: Order) => (o.is === 'bars' || o.is === 'bloom' ? o.kg! : 0);
const sum = (s: Building, f: (o: Order) => number) => (s.making ?? []).reduce((n, o) => n + f(o), 0);
/** How much a smith would like to have by him, for what is ordered and for half a year besides, and how much of it is missing. */
function missing(sim: Simulation, s: Building) {
  const like = sum(s, wants) + (yearly(sim) * NEW) / 2 / smithies(sim).length;
  return { like, short: like - (s.iron ?? 0) - sum(s, brings) };
}

/** An old village has had a smith for as long as it could keep one, with iron on the floor; and if ore was the cheaper way, people who know how to smelt it. */
export function oldForge(sim: Simulation) {
  const W = sim.world.byType.workshop.filter((w) => !w.craft && w.employees.length);
  if (!W.length || !worthIt(sim, 1)) return;
  const s = W.reduce((a, b) => (b.employees.length > a.employees.length ? b : a)), m = smelting(sim, s, 8);
  s.craft = 'smith';
  s.iron = missing(sim, s).like * (0.3 + 0.7 * hash2(s.id + 1, 47 + sim.idx));
  if (!m || m.days * wage(sim) * MARGIN >= river(sim)) return;
  for (const id of s.employees) sim.people[id].blooms = 8;
  pit(sim, m.i);
}
function pit(sim: Simulation, i: number) {
  const T = sim.realm!.region, by = sim.realm!.site[sim.idx], P = (T.pits ??= []), p = P.find((q) => q.i === i && q.by === by);
  if (p) { p.last = sim.day; return; }
  P.push({ i, by, since: sim.day, last: sim.day });
  if (sim.day > 2) sim.note('pit');
}

/** Each morning, once the tools are seen to: who lights a forge, and where the smiths get their iron. */
export function dailyIron(sim: Simulation) {
  if (!smithing()) return;
  const F = smithies(sim), W = sim.world.byType.workshop, cost = forgePrice(sim);
  // a forge is lit where there is none, or where people wait more than a season for the smith
  if (F.every((s) => sum(s, (o) => o.left) > 12 * s.employees.length) && !W.some((s) => s.making?.some((o) => o.is === 'forge')) && worthIt(sim, F.length + 1)) {
    const rich = W.filter((s) => !s.craft && s.cash >= cost + s.employees.length * s.wage * 3).sort((a, b) => b.cash - a.cash)[0];
    if (rich) (rich.making ??= []).push({ is: 'forge', for: rich.id, left: FORGE.days, goods: FORGE.goods });
  }
  for (const s of F) {
    const price = ironPrice(sim);
    s.iron ??= 0;
    // old iron from everybody in town, and what lies about in a place that has closed down; nobody but the town is left to be paid for that
    for (const b of sim.world.buildings) {
      const old = b.old ?? 0, lies = old + (b.closed ? b.iron ?? 0 : 0), q = b === s ? lies : Math.min(lies, Math.max(0, s.cash) / price);
      if (q < 0.5) continue;
      if (b !== s) { s.cash -= q * price; if (b.closed) sim.treasury += q * price; else b.cash += q * price; }
      b.old = Math.max(0, old - q);
      if (q > old) b.iron = Math.max(0, b.iron! - (q - old));
      s.iron += q;
    }
    const { like, short } = missing(sim, s), m = smelting(sim, s);
    if (short < like / 2 || short < 1) continue; // half of it is still there, and a merchant may come by with some
    if (m && m.days * wage(sim) * MARGIN <= river(sim)) for (let n = Math.min(6, Math.ceil(short / BLOOM)); n > 0; n--) s.making!.push({ is: 'bloom', for: s.id, left: BLOOM * m.days, goods: 0, kg: BLOOM });
    else if (sim.season !== 3 && !sim.famineDays && !s.making!.some((o) => o.is === 'bars')) s.making!.push({ is: 'bars', for: s.id, left: 1e-6, goods: short / RIVER, kg: short }); // no boats in winter
  }
  const P = sim.realm?.region.pits;
  if (P?.length) sim.realm!.region.pits = P.filter((p) => p.by !== sim.realm!.site[sim.idx] || sim.day - p.last < 2 * YEAR); // grown over
}
/** The goods a smith gives for such an order: to the traders on the river, or for a forge. */
export const barter = (o: Order) => (o.is === 'bars' ? o.kg! / RIVER : o.is === 'forge' ? FORGE.goods : 0);
/** Iron for what is ordered: off the smith's own floor, or bought from him by whoever makes carts. With no smith in town the wheels stay bare. */
export function bar(sim: Simulation, s: Building, o: Order) {
  if (!o.iron) return;
  const F = s.craft === 'smith' ? [s] : smithies(sim), price = ironPrice(sim);
  if (!F.length) o.iron = 0, o.wood = true;
  for (const f of F) {
    const q = Math.min(o.iron, f.iron ?? 0, f === s ? Infinity : Math.max(0, s.cash) / price);
    if (!(q > 0)) continue;
    if (f !== s) { s.cash -= q * price; f.cash += q * price; }
    f.iron! -= q;
    o.iron = o.iron - q < 1e-9 ? 0 : o.iron - q;
  }
}
/** What is finished that no customer comes for: bars, blooms, nails and the forge itself. True if it was one of those. */
export function wrought(sim: Simulation, s: Building, o: Order): boolean {
  if (o.is === 'bars') s.iron = (s.iron ?? 0) + o.kg!;
  else if (o.is === 'bloom') {
    const m = smelting(sim, s);
    s.iron = (s.iron ?? 0) + BLOOM;
    if (m) { whittle(sim, BLOOM * m.wood); pit(sim, m.i); }
    for (const id of s.employees) sim.people[id].blooms = (sim.people[id].blooms ?? 0) + 1; // so whoever worked beside them can do it too
  } else if (o.is === 'nails') {
    const w = sim.world.buildings[o.for].work;
    if (w?.iron) w.nails = s.id; // they lie at the forge until somebody comes to pay for them
    else s.iron! += o.kg! * (1 - SCALE);
  } else if (o.is === 'forge') { s.craft = 'smith'; s.iron ??= 0; sim.note('forge', { b: s.id }); }
  else { if (o.kg) whittle(sim, o.kg * HEARTH); return false; }
  return true;
}

/**
 * Nails, hinges and a latch for a building. They are ordered when the work begins and wanted for the doors, laths and boards at the end of it. If they
 * have not come by then, or cannot be paid for, wooden pegs and withies have to do, and that takes longer.
 */
export function nails(sim: Simulation, b: Building, part: number) {
  const w = b.work!;
  if (!nailing()) return;
  if (w.iron === undefined) {
    w.iron = nailsIn(w.to).iron * part;
    const s = maker(sim, 'smith');
    if (s && w.iron > 0) s.making!.push({ is: 'nails', for: b.id, left: w.iron * NAILING, goods: 0, iron: w.iron, kg: w.iron });
  }
  const s = w.nails === undefined ? null : sim.world.buildings[w.nails];
  if (s && w.iron) {
    const cost = w.iron * (ironPrice(sim) + NAILING * wage(sim) * MARGIN);
    if (purse(sim, b) >= cost) { s.cash += pay(sim, b, cost); w.iron = 0; }
    else s.iron = (s.iron ?? 0) + w.iron * (1 - SCALE), w.nails = undefined;
  }
  if (!w.iron || w.left > 0.3 * w.all) return;
  const more = (w.iron / GOOD) * PEGS;
  w.left += more; w.all += more; w.iron = 0;
}

// ------------------------------------------------------------------ iron on the road
/**
 * Nobody harnesses a cart for iron alone: a town uses a few back-loads a year, and the traders on the river sell it everywhere. But whoever goes
 * anyway, or comes home with an empty cart, takes some along if it fetches a tenth more there (GUESS). It costs the merchant nothing to carry.
 */
export function pack(R: Realm, from: number, to: number, p: Person, room: number): number {
  const A = R.towns[from], B = R.towns[to], T = IRON.trade && smithing() ? smithies(B) : [];
  if (!T.length) return 0;
  const here = ironPrice(A), there = ironPrice(B);
  let want = Math.min(room, T.reduce((n, s) => n + Math.max(0, Math.min(missing(B, s).short, s.cash / there)), 0) - R.parties.reduce((n, q) => n + (q.to === to ? q.iron ?? 0 : 0), 0)), kg = 0;
  if (there >= here * 1.1) for (const s of smithies(A)) {
    const q = Math.min(want, (s.iron ?? 0) - sum(s, wants), (p.money * 0.5) / here);
    if (q < 1) continue;
    s.iron! -= q; s.cash += q * here; p.money -= q * here; p.earned -= q * here; p.incomeYear -= q * here;
    want -= q; kg += q;
  }
  return kg;
}
/** The smiths there buy it, for what it costs in their town. With nobody to sell it, or to, it is left lying where there is a hearth or a barn. */
export function unload(sim: Simulation, p: Person | null, kg: number) {
  const F = smithies(sim), at = F[0] ?? sim.world.byType.workshop[0] ?? sim.world.byType.farm[0], price = ironPrice(sim);
  if (!kg || !at) return;
  const paid = p && F.length ? Math.min(kg * price, Math.max(0, at.cash)) : 0;
  at.iron = (at.iron ?? 0) + kg;
  at.cash -= paid;
  if (p) for (const k of ['money', 'earned', 'incomeYear'] as const) p[k] += paid;
}

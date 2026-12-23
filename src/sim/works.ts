// Things that have to be made. A house does not appear because somebody paid: hands put it up day by day, out of what
// workshops made, as well as those hands know how. After that it wears, and stands only as long as somebody sees to it.
// What people do here is written down as rules: an owner mends when they can pay, a builder builds the best they know.
// What is not written anywhere is how good a town's houses are, how many stand empty, or when the better kinds arrive.
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { hash2 } from './rng.ts';
import { TILE } from './world.ts';
import { remember } from './psyche.ts';

/** Switches. With all of them off the world is the one it was before this file, byte for byte. */
export const WORKS = { build: true, wear: true, life: 1, days: 1 };

const YEAR = 48;
const JOINTS = 10, KILN = 11; // what framing a house and burning brick call for, in arts.ts
/**
 * By kind of house: days of work and goods to put one up, years from sound to unfit if nobody lifts a hand, and years
 * until the frame itself is done for and only building anew will help. A framed house of three bays cost a tenant about
 * £3 in the 1400s (Dyer 1986), some 180 days of a labourer's pay, or seven tenths of a working year, which here has 40 days.
 */
export const KINDS = [
  { name: 'posts in the ground, daub and thatch', days: 8, goods: 2, bare: 10, frame: 25 },
  { name: 'a timber frame on stone footings', days: 15, goods: 9, bare: 20, frame: 150 },
  { name: 'brick under tiles', days: 26, goods: 20, bare: 35, frame: 300 },
];
const kind = (b: Building) => KINDS[b.made ?? 1];
const MARGIN = 1.25; // what a master asks above the wages, for tools, carting and risk
const CREW = 3;

export interface Work {
  is: 'new' | 'mend' | 'again';
  to: number; // which kind it will be
  all: number; // days of work, all told
  left: number;
  goods: number; // timber, nails, laths, tiles: all told, and what has come
  come: number;
  by: number; // the workshop that took it on, -1 while nobody has
  crew: number[];
  done: number; // days worked since the last reckoning
  go: boolean; // paid for and supplied, so there is something to do today
  wait: number; // days it has stood still
}

/** What can be seen from the street. The map is painted again only when this changes. */
export function sight(b: Building): string {
  const w = b.work;
  const wear = b.wear ?? 0;
  return b.gone ? 'gone' : b.ruin && !w ? 'ruin' : w && w.is === 'new' ? `new${Math.floor((1 - w.left / w.all) * 3.999)}` : `${wear > 0.8 ? 3 : wear > 0.55 ? 2 : wear > 0.3 ? 1 : 0}${w ? 'w' : ''}/${b.made ?? ''}`;
}

/** Fit to live in, which is what the town's list of houses means. */
const lists = (sim: Simulation, b: Building, on: boolean) => {
  const list = sim.world.byType.house;
  const i = list.indexOf(b);
  if (on && i < 0) { list.push(b); list.sort((x, y) => x.id - y.id); }
  if (!on && i >= 0) list.splice(i, 1);
};
export const standing = (b: Building) => !b.closed && !b.ruin && !b.gone && b.work?.is !== 'new';

/** The town as it is when the record begins: houses of every age, the better ones belonging to those who own more. */
export function oldHouses(sim: Simulation, fresh: boolean) {
  if (!WORKS.wear) return;
  const rich = sim.people.map((p) => p.money).sort((a, b) => a - b)[Math.floor(sim.people.length * 0.7)] ?? 0;
  const salt = sim.townName.length * 131 + sim.townName.charCodeAt(0);
  for (const h of sim.world.byType.house) {
    const own = h.landlord >= 0 ? sim.people[h.landlord] : null;
    h.made = !fresh && own && own.homeId === h.id && own.money >= rich ? 1 : 0;
    h.wear = fresh ? 0 : hash2(h.id + 1, salt) * 0.6;
    h.built = sim.day - (fresh ? 0 : Math.floor(hash2(h.id + 1, salt + 1) * kind(h).frame * 0.9 * YEAR));
  }
}

const purse = (sim: Simulation, b: Building) => (b.landlord >= 0 ? sim.people[b.landlord].money : Math.max(0, sim.treasury - 150));
const spend = (sim: Simulation, b: Building, sum: number) => {
  if (b.landlord >= 0) sim.people[b.landlord].money -= sum;
  else sim.treasury -= sum;
};
const wage = (sim: Simulation) => { const W = sim.world.byType.workshop; let s = 0; for (const w of W) s += w.wage; return W.length ? s / W.length : 9 * sim.wageLevel; };
const goodsPrice = (sim: Simulation) => sim.world.byType.market[0]?.priceGoods ?? 14;
export const price = (sim: Simulation, to: number, part = 1) => part * (KINDS[to].days * WORKS.days * wage(sim) * MARGIN + KINDS[to].goods * goodsPrice(sim));

/** The best kind of house anybody in the building trade here knows how to put up. */
function best(sim: Simulation): number {
  let known = 0;
  for (const w of sim.world.byType.workshop) for (const id of w.employees) known |= sim.people[id].arts;
  return (known >> KILN) & 1 ? 2 : (known >> JOINTS) & 1 ? 1 : 0;
}
const start = (b: Building, is: Work['is'], to: number, part = 1) => {
  const days = Math.max(0.5, KINDS[to].days * WORKS.days * part);
  b.work = { is, to, all: days, left: days, goods: KINDS[to].goods * part, come: 0, by: -1, crew: [], done: 0, go: false, wait: 0 };
};

/** Housing is short. Somebody with savings has one put up to let, or the town does: on a ruin if there is one, else on a free plot. */
export function commission(sim: Simulation) {
  let coming = 0;
  for (const b of sim.world.buildings) if (b.work?.is === 'new') coming++;
  if (coming >= 3) return;
  const top = best(sim);
  let who: Person | null = null;
  for (let i = 0; i < 24; i++) {
    const c = sim.rng.pick(sim.living);
    if (!c.alive || c.away || sim.age(c) < 20 || c.money < price(sim, 0) * 1.6) continue;
    if (!who || c.money > who.money) who = c;
  }
  if (!who && sim.treasury - 150 < price(sim, 0)) return;
  const plot = sim.world.buildings.find((b) => b.ruin && !b.gone && !b.work && (b.landlord < 0 || b.landlord === who?.id));
  const h = plot ?? sim.world.addHouse();
  if (!h) return;
  lists(sim, h, false);
  h.landlord = who ? who.id : -1;
  let to = 0;
  for (let k = 1; k <= top; k++) if (purse(sim, h) >= price(sim, k) * 1.6) to = k;
  start(h, 'new', to);
  h.made = to;
  h.ruin = undefined;
  sim.note('begun', { b: h.id, o: who?.id });
}

/** A builder's hour on the site. */
export function toil(b: Building, out: number, shift: number) {
  const w = b.work;
  if (!w || !w.go) return;
  const d = Math.min(w.left, out / shift);
  w.left -= d;
  w.done += d;
}

/** Where someone in the building trade goes to work today: the shop, or the site their shop has taken on. */
export function siteOf(sim: Simulation, p: Person, job: Building): Building {
  if (job.site === undefined) return job;
  const b = sim.world.buildings[job.site];
  return b.work?.go && b.work.crew.includes(p.id) ? b : job;
}

function finish(sim: Simulation, b: Building) {
  const w = b.work!;
  if (w.by >= 0) sim.world.buildings[w.by].site = undefined;
  if (w.is !== 'mend') {
    b.made = w.to;
    b.built = sim.day;
  }
  b.wear = 0;
  b.work = undefined;
  if (w.is === 'new') {
    lists(sim, b, true);
    if (b.landlord >= 0) sim.milestone(sim.people[b.landlord], 'built_house', { b: b.id });
    sim.note('built', { b: b.id, o: b.landlord >= 0 ? b.landlord : undefined });
  } else if (w.is === 'again') sim.note('rebuilt', { b: b.id, o: b.landlord >= 0 ? b.landlord : undefined });
}

/** One morning at a site: yesterday's work is paid for, stuff is carted in, and a crew is found. */
function site(sim: Simulation, b: Building) {
  const w = b.work!;
  const W = sim.world;
  let shop = w.by >= 0 ? W.buildings[w.by] : null;
  if (w.done > 0 && shop) {
    const due = Math.min(w.done * wage(sim) * MARGIN, b.landlord >= 0 ? sim.people[b.landlord].money : Math.max(0, sim.treasury));
    spend(sim, b, due);
    shop.cash += due;
  }
  w.done = 0;
  if (w.left <= 1e-6) return finish(sim, b);
  if (shop && (shop.closed || shop.site !== b.id)) { shop.site = undefined; shop = null; w.by = -1; }
  if (!shop) {
    // whoever has hands to spare and knows how
    const need = w.to === 2 ? KILN : w.to === 1 ? JOINTS : -1;
    let most = 1;
    for (const s of W.byType.workshop) {
      if (s.site !== undefined || s.employees.length < 2) continue;
      if (need >= 0 && !s.employees.some((id) => (sim.people[id].arts >> need) & 1)) continue;
      if (s.employees.length > most) { most = s.employees.length; shop = s; }
    }
    if (shop) { shop.site = b.id; w.by = shop.id; }
  }
  // a third of the way ahead of the work, out of what the workshops have on their shelves
  const far = 1 - w.left / w.all;
  let want = Math.min(w.goods, w.goods * (far + 0.34)) - w.come;
  const each = goodsPrice(sim);
  for (const s of shop ? [shop, ...W.byType.workshop.filter((x) => x !== shop)] : []) {
    const q = Math.min(want, s.stockGoods, purse(sim, b) / each);
    if (q <= 0) continue;
    s.stockGoods -= q;
    s.cash += q * each;
    spend(sim, b, q * each);
    w.come += q;
    want -= q;
  }
  w.crew.length = 0;
  if (shop) for (const id of shop.employees) {
    const p = sim.people[id];
    if (w.crew.length < Math.min(CREW, shop.employees.length - 1) && !p.away && !p.sick) w.crew.push(id);
  }
  w.go = !!shop && w.crew.length > 0 && w.come >= Math.min(w.goods, w.goods * (far + 0.1)) - 1e-6 && purse(sim, b) >= w.crew.length * wage(sim) * MARGIN;
  w.wait = w.go ? 0 : w.wait + 1;
  if (w.wait > YEAR / 2) {
    if (shop) shop.site = undefined;
    if (w.is !== 'new') b.work = undefined; // it will have to do as it is
    else { b.landlord = -1; w.by = -1; w.wait = 0; } // half a house, and nobody's
  }
}

/** Too far gone to live in. */
function fall(sim: Simulation, h: Building) {
  if (h.work?.by !== undefined && h.work.by >= 0) sim.world.buildings[h.work.by].site = undefined;
  h.work = undefined;
  const ids = h.residents.slice();
  lists(sim, h, false);
  const to = sim.vacantHouse();
  for (const id of ids) {
    const p = sim.people[id];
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
  for (const h of W.buildings) {
    if (h.type !== 'house' || h.gone) continue;
    const was = sight(h);
    if (h.landlord >= 0 && !sim.people[h.landlord].alive) h.landlord = -1;
    if (WORKS.wear) {
      if (h.ruin && !h.work) {
        // posts and thatch go back to the ground in a few years; brick takes a lifetime
        if (day - (h.built ?? 0) > kind(h).bare * YEAR) {
          h.gone = true;
          for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) W.tiles[y * W.w + x] = TILE.GRASS;
          W.reset();
        }
      } else if (h.work?.is !== 'new') upkeep(sim, h, day);
    }
    if (h.work) site(sim, h);
    if (sight(h) !== was) W.version++;
  }
}

function upkeep(sim: Simulation, h: Building, day: number) {
  const K = kind(h);
  h.wear = (h.wear ?? 0) + 1 / (K.bare * WORKS.life * YEAR);
  const spent = day - (h.built ?? 0) > K.frame * WORKS.life * (0.7 + 0.6 * hash2(h.id + 3, 17)) * YEAR; // the frame itself is rotten
  if (h.wear >= 1) return fall(sim, h);
  if (h.work) return;
  if (h.wear < 0.3) return;
  // Thatch and daub anybody can see to: straw, clay and wattle cost nothing but the time of whoever lives there and is free today.
  if (h.residents.length && !spent && h.made === 0) {
    for (const id of h.residents) {
      const p = sim.people[id], age = sim.age(p);
      if (h.wear < 0.1 || !p.alive || p.away || p.sick || age < 14 || age > 68 || (p.jobId >= 0 && (day + p.id) % 6)) continue;
      h.wear = Math.max(0, h.wear - 0.3 / (K.days * WORKS.days));
      p.fun = Math.max(0, p.fun - 0.05);
    }
    return;
  }
  if ((day + h.id) % 6 || !(h.residents.length || h.landlord >= 0)) return;
  // The rest takes a builder, and so somebody who can pay one. With money to spare they would rather have it better than it was.
  const money = purse(sim, h);
  const top = best(sim);
  for (let k = top; k > (h.made ?? 0); k--) if (h.wear > 0.45 && money > price(sim, k) * 2) return start(h, 'again', k);
  if (spent) {
    if (h.wear > 0.6) for (let k = Math.min(top, h.made ?? 0); k >= 0; k--) if (money > price(sim, k) * 1.2) return start(h, 'again', k);
    return;
  }
  if (money > price(sim, h.made ?? 0, h.wear * 0.5) * 1.5) start(h, 'mend', h.made ?? 0, h.wear * 0.5);
}

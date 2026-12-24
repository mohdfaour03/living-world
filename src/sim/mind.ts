import type { Simulation } from './sim.ts';
import { TILE_COST } from './world.ts';
import { DAYS_PER_YEAR, TICKS_PER_DAY, type ActKind, type BType, type Building, type Person } from './types.ts';
import { MENDED } from './mended.ts';
import { CARE, feed, lacking, payFor, portion, purse } from './care.ts';
import { clamp, hash2 } from './rng.ts';
import { SALES_TAX } from './sim.ts';
import { maybeInteract } from './social.ts';
import { holds, remember } from './psyche.ts';
import { borrow } from './economy.ts';
import { WORKS, labour, siteOf } from './works.ts';
import { craft, grip, makeshift, skilled, takeUp } from './tools.ts';
import { stint } from './hands.ts';
import { spread } from './polity.ts';
import { FORCE, SHARE } from './culture.ts';
import { chop, errand, setOut } from './woods.ts';
import { bread, grist, milling, millwork, shoulder, unload } from './mills.ts';
import { mow, teamed } from './herds.ts';
import { LORE, bite, lived, onward } from './deeds.ts';

// ------------------------------------------------------------------ being somewhere
function placeInside(p: Person, b: Building) {
  const r = b.type === 'farm' && b.field && p.act.kind === 'work' ? b.field : b;
  p.rx = r.x + 0.35 + hash2(p.id, b.id * 7 + 1) * (r.w - 0.7);
  p.ry = r.y + 0.35 + hash2(p.id, b.id * 13 + 5) * (r.h - 0.7);
}

export function enterBuilding(sim: Simulation, p: Person, b: Building) {
  p.inside = b.id;
  b.occupants.push(p.id);
  p.x = b.doorX;
  p.y = b.doorY;
  placeInside(p, b);
  if (p.pack && b.id === p.homeId) unload(sim, p, b);
}

export function leaveBuilding(sim: Simulation, p: Person) {
  if (p.inside < 0) return;
  const b = sim.world.buildings[p.inside];
  const i = b.occupants.indexOf(p.id);
  if (i >= 0) {
    b.occupants[i] = b.occupants[b.occupants.length - 1];
    b.occupants.pop();
  }
  p.inside = -1;
  p.x = b.doorX;
  p.y = b.doorY;
  p.rx = p.x + 0.5;
  p.ry = p.y + 0.5;
}

/** Closest building of a kind; with `stocked`, an empty-shelved one counts as very far away. */
export function nearest(sim: Simulation, p: Person, type: BType, stocked = false): Building | null {
  let best: Building | null = null;
  let bd = 1e9;
  for (const b of sim.world.byType[type]) {
    let d = Math.abs(b.doorX - p.x) + Math.abs(b.doorY - p.y);
    if (stocked && b.stockFood < 3) d += 10000;
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

// ------------------------------------------------------------------ the per-tick update
/**
 * How pleasant an activity is in itself. Time-diary studies (Kahneman et al. 2004) find company and
 * leisure at the top of the day and work, commuting and chores at the bottom.
 */
const PLEASURE: Partial<Record<ActKind, number>> = {
  date: 0.16, social: 0.13, festival: 0.14, visit: 0.12, play: 0.12, leisure: 0.09, eat: 0.05, home: 0.05,
  shop: -0.01, school: -0.03, work: -0.05, seekjob: -0.08, clinic: -0.08, beg: -0.15, steal: -0.1, jailed: -0.2, raise: -0.05, wood: -0.03, grind: -0.05,
};

/** Hours by which someone's body clock runs late (or early). Latest around nineteen, earlier with every decade after (Roenneberg et al. 2004; Fischer et al. 2017). */
export function owl(p: Person, age: number): number {
  const own = (hash2(p.key, 5000) + hash2(p.key, 7000) - 1) * 1.9;
  const stage = age < 19 ? -0.6 + Math.max(0, age - 8) * 0.17 : Math.max(-0.9, 1.27 - (age - 19) * 0.045);
  return own + stage;
}

export const rising = (sim: Simulation, p: Person) => Math.round(clamp(35 + owl(p, sim.age(p)) * 4.5, 26, 47));

/** Good company is worth less to someone who can barely keep their eyes open. Drudgery is drudgery either way. */
const joy = (k: number, energy: number) => (k > 0 ? k * (0.3 + 0.9 * Math.min(1, energy * 1.3)) : k);

export function updatePerson(sim: Simulation, p: Person) {
  if (p.away) return; // on the road: the realm looks after them until they are home
  p.prx = p.rx;
  p.pry = p.ry;
  if (LORE.watch || LORE.choose) return lived(sim, p); // the same two steps, with a note of what the body used up and what their hands did (deeds.ts)
  runDown(sim, p);
  carryOn(sim, p);
}

/** What ten minutes take out of a body, whatever it is doing. */
export function runDown(sim: Simulation, p: Person) {
  const a = p.act;
  const asleep = a.kind === 'sleep' && a.arrived;
  p.hunger -= (asleep ? 0.0045 : 0.0072) * p.mods.appetite * (1 + (p.nurse ?? 0));
  if (p.hunger < 0) p.hunger = 0;
  if (!asleep) {
    p.energy -= 0.0098;
    if (p.energy < 0) p.energy = 0;
    // the wish for company is strongest around the time people leave childhood, and some feel its lack more than others
    const yrs = sim.age(p);
    p.social -= (0.0024 + p.t.extra * 0.0014 + p.t.neuro * 0.0014) * (sim.links.given ? 1 + 0.45 * Math.exp(-(((yrs - 18) / 7) ** 2)) : 1.1);
    if (p.social < 0) p.social = 0;
    p.fun -= 0.004;
    if (p.fun < 0) p.fun = 0;
  }
}

/** Whoever chooses by what they have learned goes on from deeds.ts, everybody else from decide(). */
const next = (sim: Simulation, p: Person) => (LORE.watch || LORE.choose ? onward(sim, p) : decide(sim, p));

/** Their mood, ten minutes of what they are at, and when that is over, what next. */
export function carryOn(sim: Simulation, p: Person) {
  const a = p.act;
  if ((sim.tick + p.id) % 6 === 0) {
    const bad = p.moodMod < 0 ? p.moodMod * (0.7 + p.t.neuro * 0.6) : p.moodMod;
    // Best on waking, worst towards midnight (Bu, Bone & Fancourt 2025): partly the body clock, mostly the day's tiredness
    const clock = (sim.hour >= 6 ? 0.055 - ((sim.hour - 6) / 18) * 0.11 : -0.055);
    // being out of work hurts beyond the lost pay, and people do not get used to it (Lucas et al. 2004)
    const years = sim.age(p);
    const idle = p.jobId < 0 && years >= 18 && years < 62 && p.daysUnemployed > 1 ? 0.1 : 0;
    const target =
      clock - 0.02 + 0.2 * p.hunger + 0.21 * p.energy + 0.2 * p.social + 0.15 * p.fun + 0.12 * p.health + 0.06 * p.comfort +
      0.14 * (0.5 - p.t.neuro) + 0.07 * (p.t.extra - 0.5) + // some people are simply sunnier than others (Steel, Schmidt & Shultz 2008)
      0.03 + 0.06 * Math.min(1, p.money / 60) + bad - p.ache - idle - (p.drinker ? 0.05 : 0) + (a.arrived ? joy(PLEASURE[a.kind] ?? 0, p.energy) : -0.03);
    p.mood = clamp(p.mood + (target - p.mood) * (a.arrived && a.kind === 'sleep' ? 0.1 : 0.22), 0, 1);
  }
  if (a.kind === 'wood') return void (chop(sim, p) && next(sim, p));
  if (!a.arrived) {
    move(sim, p);
    if (!a.arrived) return;
  }
  during(sim, p);
  if (sim.tick >= a.until) {
    finish(sim, p);
    next(sim, p);
  }
}

function move(sim: Simulation, p: Person) {
  const W = sim.world;
  const w = W.w;
  const dest = W.buildings[p.act.dest];
  const f = W.fieldTo(dest.id);
  let idx = p.y * w + p.x;
  let pts = p.movePts + 12;
  let arrived = false;
  for (;;) {
    const d = f[idx];
    if (d === 0) {
      arrived = true;
      break;
    }
    let best = -1;
    let bd = d;
    const x = idx % w;
    if (x > 0 && f[idx - 1] < bd) { bd = f[idx - 1]; best = idx - 1; }
    if (x < w - 1 && f[idx + 1] < bd) { bd = f[idx + 1]; best = idx + 1; }
    if (idx >= w && f[idx - w] < bd) { bd = f[idx - w]; best = idx - w; }
    if (idx + w < f.length && f[idx + w] < bd) { bd = f[idx + w]; best = idx + w; }
    if (best < 0) {
      arrived = true; // no path (cut off by water): take the ferry, i.e. just get there
      break;
    }
    const cost = TILE_COST[W.tiles[best]];
    if (!cost) {
      W.dropField(dest.id); // something was built across the remembered route: recompute next tick
      break;
    }
    if (pts < cost) break;
    pts -= cost;
    idx = best;
  }
  if (arrived) {
    p.movePts = 0;
    enterBuilding(sim, p, dest);
    p.act.arrived = true;
    p.act.until = sim.tick + p.act.dur;
    onArrive(sim, p, dest);
  } else {
    p.movePts = pts;
    p.x = idx % w;
    p.y = (idx / w) | 0;
    p.rx = p.x + 0.5;
    p.ry = p.y + 0.5;
  }
}

export function begin(sim: Simulation, p: Person, kind: ActKind, dest: Building, dur: number, withId = -1) {
  const a = p.act;
  a.kind = kind;
  a.dest = dest.id;
  a.dur = dur;
  a.with = withId;
  a.start = sim.tick;
  if (p.inside === dest.id) {
    a.arrived = true;
    a.until = sim.tick + dur;
    placeInside(p, dest);
    onArrive(sim, p, dest);
  } else {
    leaveBuilding(sim, p);
    a.arrived = false;
    a.until = Infinity;
  }
}

const DUSK = 19 * 6; // nobody builds in the dark
const shiftEnd = (sim: Simulation, b: Building) => sim.tick - (sim.tick % TICKS_PER_DAY) + b.open[1] * 6;

// ------------------------------------------------------------------ arriving
function onArrive(sim: Simulation, p: Person, b: Building) {
  const a = p.act;
  switch (a.kind) {
    case 'sleep':
      a.until = sim.tick + clamp(Math.ceil((1 - p.energy) / 0.021), 12, 66);
      {
        // rested or not, most people stay in bed until it is getting light; larks rise before owls
        const wake = a.until % TICKS_PER_DAY;
        const dawn = rising(sim, p);
        // sleep has two masters, tiredness and the clock (Borbely 1982): being rested at eleven at night does not get you up
        if (wake < dawn) a.until += dawn - wake;
        else if (wake > 126) a.until += TICKS_PER_DAY - wake + dawn;
      }
      sim.log(p, 'sleep', { b: b.id });
      break;
    case 'work':
      a.until = shiftEnd(sim, p.jobId >= 0 ? sim.world.buildings[p.jobId] : b);
      sim.log(p, 'work', { b: b.id });
      break;
    case 'school':
      a.until = shiftEnd(sim, b);
      sim.log(p, 'school', { b: b.id });
      break;
    case 'eat':
      eatHere(sim, p, b);
      break;
    case 'shop':
      shopAt(sim, p, b);
      break;
    case 'social':
      if (b.type === 'tavern') {
        if (p.hunger < 0.6 && b.stockFood >= 1 && p.money >= b.priceFood + 8) eatHere(sim, p, b);
        if (p.money >= 2) {
          p.money -= 2;
          b.cash += 2;
          p.fun = Math.min(1, p.fun + 0.15);
          sim.log(p, 'drink', { b: b.id });
        } else sim.log(p, 'hangout', { b: b.id });
      } else sim.log(p, 'hangout', { b: b.id });
      break;
    case 'visit':
      sim.log(p, 'visit', { o: a.with, b: b.id });
      break;
    case 'date':
      sim.log(p, 'date', { o: a.with, b: b.id });
      break;
    case 'raise':
      a.until = Math.min(sim.tick + (p.turn?.n ?? 0), sim.tick - (sim.tick % TICKS_PER_DAY) + DUSK);
      sim.log(p, p.turn?.hay ? 'hay' : 'raise', { b: b.id });
      break;
    case 'grind':
      a.until = a.bring ? Infinity : sim.tick; // until it is ground, or home again with it
      sim.log(p, !a.bring ? 'flour' : b.id === p.homeId ? 'quern' : 'to_mill', { b: b.id });
      break;
    case 'leisure':
    case 'play':
    case 'seekjob':
    case 'clinic':
    case 'beg':
      sim.log(p, a.kind, { b: b.id });
      break;
    case 'protest':
      if (sim.protest && p.protestDay === sim.protest.day) {
        sim.protest.attended++;
        p.protestDay += 0.5; // the half marks "was there", so each person is counted once
      }
      sim.log(p, 'protest', { b: b.id });
      sim.emit(p, 'argue');
      break;
    case 'festival':
      sim.log(p, a.kind, { b: b.id });
      if (a.kind === 'festival') remember(sim, p, 'festival', -1, 0.4, 1);
      break;
  }
}

/** Whose bag they eat from. A family without a roof shares what it carries: a child eats from its parents' bags, man and wife from each other's. */
export function bagOf(sim: Simulation, p: Person): Person {
  if (WORKS.need && p.homeId < 0 && p.pack < 1) for (const id of sim.age(p) < 16 ? p.parents : p.married ? [p.partnerId] : []) {
    const q = sim.people[id];
    if (q && q.alive && !q.away && q.homeId < 0 && q.pack >= 1) return q;
  }
  return p;
}

/** What there is to eat at home and for how many. Without a roof that is the bags of man and wife, for them and their children. */
export function larder(sim: Simulation, p: Person, home: Building | null): { food: number; size: number } {
  if (home) return { food: home.food + (home.atMill ?? 0), size: home.residents.length };
  let food = p.pack, size = 1;
  if (WORKS.need) {
    const mate = p.married && p.partnerId >= 0 ? sim.people[p.partnerId] : null;
    if (mate && mate.alive && !mate.away && mate.homeId < 0) { food += mate.pack; size++; }
    for (const id of p.children) if (sim.people[id].alive && sim.people[id].homeId < 0 && sim.age(sim.people[id]) < 16) size++;
  }
  return { food, size };
}

/** Somebody who has just eaten away from home buys what the children there are short of. Of the price the seller keeps this part. */
function forTheChildren(sim: Simulation, p: Person, b: Building, keeps: number) {
  const home = CARE.table && sim.age(p) >= 16 ? sim.home(p) : null, price = b.priceFood;
  const q = home ? Math.min(lacking(sim, home), b.stockFood, p.money / price) : 0;
  if (q < 0.05) return; // crumbs
  b.stockFood -= q;
  p.money -= q * price;
  b.cash += q * price * keeps;
  sim.farmFund += q * price * (0.9 - keeps);
  sim.treasury += q * price * SALES_TAX;
  home!.food += q;
  sim.log(p, 'took_home', { b: b.id, m: q * price });
}

function eatHere(sim: Simulation, p: Person, b: Building) {
  if (b.type === 'tavern') {
    const price = b.priceFood;
    if (b.stockFood >= 1 && p.money >= price) {
      b.stockFood -= 1;
      p.money -= price;
      b.cash += price * 0.6;
      sim.farmFund += price * 0.3;
      sim.treasury += price * SALES_TAX;
      b.soldToday++;
      p.hunger = Math.min(1, p.hunger + 0.6);
      p.fun = Math.min(1, p.fun + 0.05);
      sim.log(p, 'eat_tavern', { b: b.id, m: price });
      forTheChildren(sim, p, b, 0.6);
      return;
    }
  } else if (b.id === p.homeId) {
    const part = portion(sim, p, b);
    if (part) {
      b.food -= part;
      p.hunger = Math.min(1, p.hunger + 0.55 * part);
      sim.log(p, 'eat_home', !bread(p, b, part) ? { n: part, s: 'pottage' } : part < 1 ? { n: part } : undefined);
      return;
    }
  }
  const bag = bagOf(sim, p);
  if (bag.pack >= 1) {
    bag.pack -= 1;
    p.hunger = Math.min(1, p.hunger + 0.55);
    sim.log(p, 'eat_pack');
    return;
  }
  sim.log(p, 'no_food');
  p.act.until = sim.tick;
}

/** How many loaves they take from this shelf: up to five meals a head at home, no more than lie there, and what four fifths of the purse buys. */
const loaves = (sim: Simulation, p: Person, b: Building, home: Building | null, have: number, size: number) =>
  Math.max(0, Math.min(Math.ceil(size * 5 - have), Math.floor(b.stockFood), Math.floor((purse(sim, p, home) * 0.8) / b.priceFood)));
/** Whether they take something for the house as well, with so many coins in hand. */
const fancies = (sim: Simulation, p: Person, b: Building, size: number, money: number) =>
  b.stockGoods >= 1 && sim.age(p) >= 16 && ((p.comfort < 0.65 && money - b.priceGoods > 25 + size * 6) || (p.comfort < 0.95 && money > 250 + b.priceGoods));
/** Whether a walk to this shelf would bring anything home, by the amounts shopAt buys. deeds.ts asks before anybody sets out. */
export function wouldBuy(sim: Simulation, p: Person, b: Building): boolean {
  const home = sim.home(p), { food: have, size } = larder(sim, p, home);
  return loaves(sim, p, b, home, have, size) > 0 || fancies(sim, p, b, size, p.money);
}

/** Somebody hungry eats of what they have just bought before it is put away. */
function snack(sim: Simulation, p: Person) {
  const home = sim.home(p);
  const part = home ? portion(sim, p, home) : 1;
  if (home) { home.food -= part; bread(p, home, part); }
  else p.pack -= 1;
  p.hunger = Math.min(1, p.hunger + 0.55 * part);
  sim.log(p, 'snack', part < 1 ? { n: part } : undefined);
}

function shopAt(sim: Simulation, p: Person, b: Building) {
  const home = sim.home(p);
  const { food: have, size } = larder(sim, p, home);
  const price = b.priceFood;
  const q = loaves(sim, p, b, home, have, size);
  if (q > 0) {
    const cost = q * price;
    payFor(sim, p, home, cost);
    b.cash += cost * 0.25;
    sim.farmFund += cost * 0.65;
    sim.treasury += cost * SALES_TAX;
    b.stockFood -= q;
    b.soldToday += q;
    if (home) home.food += q;
    else p.pack += q;
    sim.log(p, 'bought', { n: q, m: cost, b: b.id });
    if (p.hunger < 0.4) (LORE.watch || LORE.choose ? bite(sim, p, snack) : snack(sim, p));
  }
  const gp = b.priceGoods;
  if (fancies(sim, p, b, size, p.money)) {
    p.money -= gp;
    b.cash += gp * 0.25;
    sim.craftFund += gp * 0.65;
    sim.treasury += gp * SALES_TAX;
    b.stockGoods -= 1;
    p.comfort = Math.min(1, p.comfort + 0.3);
    p.fun = Math.min(1, p.fun + 0.1);
    sim.log(p, 'goods', { m: gp, b: b.id });
  } else if (q === 0 && p.act.kind === 'shop') sim.log(p, 'shop_fail', { b: b.id });
}

/** A bite without leaving off work: out of the pantry or the bag, or sent for from the market. */
function lunch(sim: Simulation, p: Person) {
  const home = sim.home(p), part = home ? portion(sim, p, home) : 0;
  if (home && part) {
    home.food -= part;
    bread(p, home, part);
    p.hunger += 0.55 * part;
    sim.log(p, 'lunch', part < 1 ? { n: part } : undefined);
  } else if (p.pack >= 1) {
    p.pack -= 1;
    p.hunger += 0.55;
    sim.log(p, 'lunch');
  } else {
    // nothing packed: send out for something from the market
    const m = nearest(sim, p, 'market', true);
    if (m && m.stockFood >= 1 && p.money >= m.priceFood) {
      m.stockFood -= 1;
      p.money -= m.priceFood;
      m.cash += m.priceFood * 0.25;
      sim.farmFund += m.priceFood * 0.65;
      sim.treasury += m.priceFood * SALES_TAX;
      p.hunger += 0.55;
      sim.log(p, 'lunch_bought', { m: m.priceFood });
      forTheChildren(sim, p, m, 0.25);
    }
  }
}

// ------------------------------------------------------------------ while doing
function during(sim: Simulation, p: Person) {
  const a = p.act;
  const b = sim.world.buildings[a.dest];
  switch (a.kind) {
    case 'sleep':
      p.energy += p.homeId >= 0 ? 0.021 : 0.015;
      if (p.energy >= 1) {
        p.energy = 1;
        const tod = sim.tick % TICKS_PER_DAY;
        if (tod >= rising(sim, p) && tod < 126) a.until = sim.tick;
      }
      if (p.hunger < 0.05) a.until = sim.tick;
      return;
    case 'jailed':
      if (p.hunger < 0.5) p.hunger = 0.5;
      if (p.energy < 0.5) p.energy = 0.5;
      return;
    case 'work': {
      if (WORKS.seen && sim.tick > a.until) break; // the door was shut before they got there
      p.workTicks++;
      const cover = takeUp(sim, p, p.jobId >= 0 ? sim.world.buildings[p.jobId] : b); // builders on a site use the tools of their shop
      const out = (0.6 + p.skill * 0.8) * p.mods.productivity * (1 + p.h[1] * 0.14) * (p.sick ? 0.5 : 1) * (0.7 + p.energy * 0.3) * (p.drinker ? 1 - 0.3 * p.drink : 1) * grip(cover);
      // land and tools are finite: past a certain crew size each extra hand adds less
      const run = Math.exp(b.luck + (b.knack ?? 0));
      if (labour(p, b, out)) {
        // the hour went into the building itself
      } else if (b.craft === 'mill' && millwork(sim, b)) {
        // or into other people's grain
      } else if (b.type === 'farm' && makeshift(b, out)) {
        // no workshop to be had, or no coin for one: the day goes into tools of their own
      } else if (b.type === 'farm') {
        const crop = mow(sim, b, out) ? 0 : 0.42 * out * skilled(p, true, cover) * run * sim.seasonMult * Math.min(1, 8 / b.employees.length) * teamed(b);
        b.stockFood += crop;
        sim.reaped += crop;
      }
      else if (b.type === 'workshop') {
        const made = 0.045 * out * skilled(p, false, cover) * run * sim.craft * Math.min(1, 9 / b.employees.length);
        if (!craft(b, out)) b.stockGoods += made; // what has been ordered comes first
      }
      if (p.skill < 1) p.skill += 0.00004 * p.mods.learning * (p.goal === 'craft' ? 1.6 : 1) * (0.7 + p.edu * 0.6);
      if (p.hunger < 0.3) (LORE.watch || LORE.choose ? bite(sim, p, lunch) : lunch(sim, p));
      p.fun = Math.max(0, p.fun - p.h[1] * 0.0014); // long hours are paid for somewhere
      maybeInteract(sim, p, b, 0.015);
      break;
    }
    case 'raise':
      if (!stint(sim, p, b)) a.until = sim.tick;
      if (p.hunger < 0.3) (LORE.watch || LORE.choose ? bite(sim, p, lunch) : lunch(sim, p));
      maybeInteract(sim, p, b, 0.015); // as among people at work
      break;
    case 'grind':
      if (grist(sim, p, b)) { // home with it, ground or not; whoever has lost their home meanwhile keeps the bag
        const back = sim.home(p);
        if (!back) { a.until = sim.tick; return; }
        a.bring = 0;
        a.load ??= 0;
        return begin(sim, p, 'grind', back, 1);
      }
      maybeInteract(sim, p, b, b.id === p.homeId ? 0.015 : 0.05); // people wait there in company
      break;
    case 'school':
      if (p.edu < 1) {
        // a child learns faster in a schooled household
        let home = 0.5;
        if (p.parents.length) {
          home = 0;
          for (const id of p.parents) home += sim.people[id].edu;
          home /= p.parents.length;
        }
        p.edu += 0.00016 * (1 - 0.35 * Math.min(1, p.early)) * p.mods.learning * (0.6 + p.t.open * 0.8) * (0.55 + home * 0.9);
      }
      if (p.hunger < 0.45) p.hunger = 0.45; // school meal
      maybeInteract(sim, p, b, 0.03);
      break;
    case 'social':
    case 'date':
    case 'visit':
    case 'play':
      p.fun = Math.min(1, p.fun + 0.006);
      maybeInteract(sim, p, b, 0.11);
      break;
    case 'festival':
      p.fun = Math.min(1, p.fun + 0.012);
      maybeInteract(sim, p, b, 0.14);
      break;
    case 'protest':
      maybeInteract(sim, p, b, 0.1);
      break;
    case 'leisure':
      p.fun = Math.min(1, p.fun + 0.02);
      maybeInteract(sim, p, b, 0.03);
      break;
    case 'home':
      p.fun = Math.min(1, p.fun + 0.004);
      maybeInteract(sim, p, b, 0.02);
      break;
    case 'shop':
    case 'eat':
      maybeInteract(sim, p, b, 0.035);
      break;
    case 'beg':
    case 'steal':
      return;
  }
  if (p.sick && b.occupants.length > 1 && sim.rng.next() < 0.0125 * (sim.season === 3 ? 1.5 : 0.85) * sim.params.contagion * p.sick.shed) {
    const o = sim.people[b.occupants[(sim.rng.next() * b.occupants.length) | 0]];
    if (o !== p) sim.infect(o, p.sick.name, p.sick.sev, p.id);
  }
  if (p.hunger < 0.08 && a.kind !== 'eat' && a.kind !== 'shop') a.until = sim.tick;
  else if (p.energy < 0.04) a.until = sim.tick;
}

/** Before charity or crime there are friends. It works while they have something to spare, and wears on them a little. */
export function leanOn(sim: Simulation, p: Person, need: number): boolean {
  for (const [id, rl] of p.rels) {
    if (rl.aff < 0.45) continue;
    const o = sim.people[id];
    if (!o.alive || o.away || o.homeId === p.homeId || o.money < 30 + need) continue;
    const back = o.rels.get(p.id);
    if (!back || !sim.rng.chance(clamp(back.aff * (0.5 + o.t.agree), 0, 0.9))) continue;
    o.money -= need;
    p.money += need;
    back.aff -= 0.03;
    sim.log(o, 'gave', { o: p.id, m: need });
    sim.log(p, 'helped_out', { o: o.id, m: need });
    return true;
  }
  return false;
}

// ------------------------------------------------------------------ finishing
function finish(sim: Simulation, p: Person) {
  const a = p.act;
  const b = sim.world.buildings[a.dest];
  const r = sim.rng;
  switch (a.kind) {
    case 'sleep':
      sim.log(p, 'wake');
      break;
    case 'grind': // what went with it is done with
      p.act = { kind: 'home', dest: a.dest, arrived: true, start: a.start, until: a.until, dur: 1, with: -1 };
      break;
    case 'work':
      if (b.type === 'market') shopAt(sim, p, b); // shop staff fill their own baskets at closing
      break;
    case 'seekjob':
      if ((!MENDED.job || p.jobId < 0) && !sim.tryHire(p)) {
        sim.log(p, 'no_job');
        remember(sim, p, 'no_job', -1, -0.5, 1.5);
      }
      break;
    case 'clinic':
      if (p.sick && b.employees.length) {
        const fee = Math.min(4, p.money);
        p.money -= fee;
        sim.treasury += fee;
        p.sick.days = Math.ceil(p.sick.days * 0.5);
        p.sick.sev *= 0.6;
        p.sick.treated = true;
        sim.log(p, 'treated', { b: b.id });
      }
      break;
    case 'steal': {
      sim.totals.thefts++;
      p.crimes++;
      const witnesses = b.occupants.length - 1;
      if (r.chance(LORE.catch * clamp(0.2 + witnesses * 0.04, 0.2, 0.6))) {
        const fine = Math.min(p.money, 8);
        p.money -= fine;
        sim.treasury += fine;
        p.jailUntil = sim.tick + TICKS_PER_DAY * 2;
        p.moodMod -= 0.2;
        sim.milestone(p, 'jailed', { b: b.id });
        remember(sim, p, 'jailed', -1, -0.8, 6);
        sim.note('theft', { o: p.id, b: b.id });
        spread(sim, 'thief', p, -0.8, b.occupants.map((id) => sim.people[id]));
        for (const oid of b.occupants) if (oid !== p.id) {
          const rl = sim.rel(sim.people[oid], p.id);
          rl.aff = Math.max(-1, rl.aff - 0.25);
          remember(sim, sim.people[oid], 'saw_theft', p.id, -0.6, 3);
        }
      } else if (b.stockFood >= 1) {
        const q = Math.min(5, Math.floor(b.stockFood));
        b.stockFood -= q;
        const home = sim.home(p);
        if (home) home.food += q;
        else p.pack += q;
        if (p.crimes === 1) sim.milestone(p, 'stole', { n: q, b: b.id });
        else sim.log(p, 'stole', { n: q, b: b.id });
      }
      break;
    }
    case 'beg': {
      let got = 0;
      let donor = -1;
      // those who trust them come through first
      for (const oid of p.rels.keys()) {
        const o = sim.people[oid];
        if (!o.alive || o.money < 20 || !holds(o, 'trust', p.id)) continue;
        got = 6 + r.int(0, 6);
        donor = o.id;
        o.money -= got;
        p.money += got;
        p.hunger = Math.min(1, p.hunger + 0.35);
        sim.log(o, 'gave', { o: p.id, m: got });
        break;
      }
      for (let i = 0; i < 6 && !got; i++) {
        const o = r.pick(sim.living);
        if (!o.alive || o.id === p.id || o.money < 25 || sim.age(o) < 16) continue;
        if (r.next() < o.t.agree * 0.5 + 0.05 + o.v[SHARE] * 0.3) {
          got = 2 + r.int(0, 4);
          donor = o.id;
          o.money -= got;
          p.money += got;
          p.hunger = Math.min(1, p.hunger + 0.35);
          sim.log(o, 'gave', { o: p.id, m: got });
          const rl = sim.rel(p, o.id);
          rl.aff = Math.min(1, rl.aff + 0.15);
          rl.fam = Math.min(1, rl.fam + 0.1);
        }
      }
      if (got) {
        spread(sim, 'generous', sim.people[donor], 0.6, [p]);
        sim.log(p, 'alms', { o: donor, m: got });
        remember(sim, p, 'helped', donor, 1, 5);
      } else sim.log(p, 'beg_fail');
      break;
    }
  }
}

/** A friend who is at home and awake, any of them as likely as another. The dice are the town's, or those of the heads (deeds.ts). */
export function pickFriend(sim: Simulation, p: Person, dice: { next(): number } = sim.rng): Person | null {
  let pick: Person | null = null;
  let seen = 0;
  for (const [oid, rl] of p.rels) {
    if (!rl.friend) continue;
    const o = sim.people[oid];
    if (!o.alive || o.homeId < 0 || o.inside !== o.homeId || o.act.kind === 'sleep') continue;
    if (dice.next() < 1 / ++seen) pick = o;
  }
  return pick;
}

// ------------------------------------------------------------------ choosing what to do next
export function decide(sim: Simulation, p: Person) {
  const r = sim.rng;
  const W = sim.world;
  const tick = sim.tick;
  const hour = (tick % TICKS_PER_DAY) / 6;
  const day = (tick / TICKS_PER_DAY) | 0;
  const age = (day - p.birthDay) / DAYS_PER_YEAR;
  const home = p.homeId >= 0 ? W.buildings[p.homeId] : null;
  const plaza = W.byType.plaza[0];
  const base = home ?? W.byType.park[0] ?? plaza;
  const hall = W.byType.townhall[0];
  if (p.jailUntil > tick) return begin(sim, p, 'jailed', hall ?? base, p.jailUntil - tick);
  const late = clamp(owl(p, age), -2, 2.3);
  const night = hour >= 21.4 + late || hour < 5.5 + Math.max(0, late * 0.6);

  if (age < 5) {
    if (CARE.milk) feed(sim, p, home, age);
    else if (p.hunger < 0.6 && home && home.food >= 0.5) {
      home.food -= 0.5;
      p.hunger = Math.min(1, p.hunger + 0.55);
    }
    if (night || p.energy < 0.3) return begin(sim, p, 'sleep', base, 40);
    return begin(sim, p, 'home', base, 12 + r.int(0, 12));
  }

  let best: ActKind = 'home';
  let score = 0.22;
  const consider = (k: ActKind, s: number) => {
    s += r.next() * 0.1;
    if (s > score) {
      score = s;
      best = k;
    }
  };

  const job = p.jobId >= 0 ? W.buildings[p.jobId] : null;
  // places that never close still give each worker one day off in six
  // whoever has said they will build today does that first, and goes to work after it only if there is enough left of the day
  const onShift = !!job && (!p.turn || p.turn.for !== undefined || (p.turn.n <= 0 ? hour < job.open[1] - 3 : hour >= 18.5)) && day % 6 !== (job.restDay >= 0 ? job.restDay : p.id % 6) && hour >= job.open[0] - 1.25 && hour < job.open[1] - 1;
  consider('sleep', (1 - p.energy) * (night ? 1.1 : hour > 12 && hour < 16 ? 0.4 : 0.26) + (night && !onShift && p.energy < 0.85 ? 0.7 : 0) + (p.energy < (night ? 0.12 : 0.05) ? 1 : 0));

  // food
  const market = nearest(sim, p, 'market', true);
  const tavern = nearest(sim, p, 'tavern', true);
  const marketOpen = !!market && hour >= 7 && hour < 19;
  const tavernOpen = !!tavern && hour >= 15;
  const kitchenOpen = !!tavern && hour >= 6; // meals are served all day, the evening crowd comes later
  const pantry = home ? 0 : bagOf(sim, p).pack;
  const coins = () => (market && p.money < market.priceFood * 4 ? purse(sim, p, home) : p.money); // for bread to take home
  // the nerve for it comes in the teens and leaves as judgement catches up with appetite (Steinberg 2008)
  const nerve = !sim.links.given ? 0 : age < 25 ? 0.3 * clamp((age - 11) / 5, 0, 1) * clamp((27 - age) / 8, 0, 1) : -clamp((age - 30) * 0.008, 0, 0.3);
  const dark = ((1 - p.t.agree) * 0.6 + (1 - p.t.consc) * 0.4 + (holds(p, 'unfair') ? 0.2 : 0) + p.h[4] * 0.2 + p.v[FORCE] * 0.08 + nerve) * sim.params.aggression * p.mods.aggression;
  let eatOut = false;
  if (p.hunger < 0.72) {
    const urge = (1 - p.hunger) * 1.35 + (p.hunger < 0.25 ? 0.9 : 0);
    if (home ? portion(sim, p, home) : pantry >= 1) consider('eat', urge);
    else if (kitchenOpen && age >= 12 && tavern!.stockFood >= 1 && p.money >= tavern!.priceFood) {
      eatOut = true;
      consider('eat', urge);
    } else if (marketOpen && age >= 12 && market!.stockFood >= 1 && coins() >= market!.priceFood) consider('shop', urge);
    else if (p.hunger < 0.45 && ((CARE.purse && age < 12) || coins() < (market ? market.priceFood * 2 : 3) || (p.hunger < 0.15 && !night))) {
      // no food and no way to buy any: the kind-hearted beg, the hard-hearted steal.
      // Someone with coins and a closed market just waits for morning instead.
      // first resort is credit, if the lenders will still have them
      if (age >= 18 && p.money < 3 && borrow(sim, p, 25)) score = Math.max(score, 0.3);
      else if (leanOn(sim, p, market ? market.priceFood * 3 : 5)) score = Math.max(score, 0.3);
      else if (age >= 14 && dark > 0.7 && p.hunger < 0.2 && market && market.stockFood >= 1 && p.money < market.priceFood) consider('steal', urge);
      else consider('beg', urge);
    }
  }
  // People stock up when they have the price of a few loaves. An empty pantry is reason enough with the price of one, hungry or not:
  // it is parents who go short so that children eat (McIntyre et al. 2003), and the smallest cannot go to the shop themselves.
  const { food, size } = larder(sim, p, home);
  if (age >= 14 && marketOpen && (home || size > 1) && market!.stockFood >= 2 && food < size * 2 && (coins() >= market!.priceFood * 3 || (food < 1 && coins() * 0.8 >= market!.priceFood))) {
    consider('shop', 0.75 + (food < 1 ? 0.35 : 0));
  } else if (age >= 16 && marketOpen && market!.stockGoods >= 1 && p.comfort < 0.4 && p.money > market!.priceGoods + 30) {
    consider('shop', 0.5);
  }

  // and some steal for the thrill of it, mostly in company that already does (Glaeser, Sacerdote & Scheinkman 1996)
  if (nerve > 0.05 && dark > 0.75 && marketOpen && !onShift && market!.stockFood >= 2 && r.chance(0.008)) {
    let bad = 0;
    for (const [oid, rl] of p.rels) if (rl.friend && sim.people[oid].alive && sim.people[oid].crimes) bad++;
    if (r.chance(clamp((dark - 0.75) * 1.5 + 0.1 * Math.min(4, bad), 0, 0.8))) consider('steal', 2);
  }

  if (p.turn && p.turn.n > 0 && hour >= 6.5 && hour < 18.5) consider('raise', 1.25); // as good as a day at work, and hunger still comes first
  if (onShift) {
    const drive = p.goal === 'wealth' ? 0.15 : p.goal === 'craft' ? 0.1 : 0;
    consider('work', 1.05 + p.t.consc * 0.3 + p.h[1] * 0.12 + drive - (p.sick ? p.sick.sev * 0.9 : 0) - (holds(p, 'unfair') ? 0.25 : 0));
  }
  const school = age < 16 ? nearest(sim, p, 'school') : null;
  if (school && day % 6 !== 5 && hour >= 7.25 && hour < 13) consider('school', 1.2);

  const wood = errand(sim, p, age, hour);
  if (wood) consider('wood', wood.urge);
  const corn = milling(sim, p, age, hour, home);
  if (corn) consider('grind', corn.urge);
  const evening = hour >= 17 && hour < 22;
  consider(
    age < 14 ? 'play' : 'social',
    (1 - p.social) * (0.45 + p.t.extra * 0.9) * sim.params.sociability * p.mods.sociability * (age > 63 && sim.links.given ? Math.max(0.3, 1 - (age - 63) * 0.045) : 1) + (evening ? 0.12 : 0) - (night ? 0.4 : 0) + p.h[2] * 0.1 +
      (p.goal === 'belonging' ? 0.15 : p.goal === 'family' && p.partnerId < 0 ? 0.12 : 0),
  );
  consider('leisure', (1 - p.fun) * 0.75 - (night ? 0.3 : 0) + (p.goal === 'peace' ? 0.15 : 0));

  if (!job && age >= 16 && age < (p.money < 40 && p.health > 0.6 ? 74 : 65) && hall && hour >= 9 && hour < 16 && day % 6 !== 5 && r.chance(0.4)) {
    consider('seekjob', 0.5 + p.t.consc * 0.35 + Math.min(0.3, p.daysUnemployed * 0.01));
  }
  const clinic = p.sick && !p.sick.treated && p.sick.sev > 0.3 ? nearest(sim, p, 'clinic') : null;
  if (clinic && hour >= 8 && hour < 16.5) consider('clinic', 0.6 + p.sick!.sev);

  let partner: Person | null = null;
  if (p.partnerId >= 0 && age >= 16 && hour >= 16 && hour < 21 && r.chance(0.3)) {
    const o = sim.people[p.partnerId];
    const k = o.act.kind;
    if (o.act.arrived && (k === 'home' || k === 'leisure' || k === 'social') && (o.homeId !== p.homeId || r.chance(0.3))) {
      partner = o;
      consider('date', 0.55 + sim.rel(p, o.id).rom * 0.3);
    }
  }
  if (sim.festivalDay === day && hour >= 15 && hour < 22) consider('festival', 0.75 + p.t.extra * 0.5);
  if (p.protestDay === day && sim.protest && hour >= 9 && hour < 17 && p.act.kind !== 'protest') consider('protest', 1.35 + (1 - p.faith) * 0.4);

  const park = nearest(sim, p, 'park') ?? plaza;
  switch (best as ActKind) {
    case 'sleep':
      return begin(sim, p, 'sleep', base, 48);
    case 'eat':
      if (eatOut) return begin(sim, p, 'eat', tavern!, 4);
      return begin(sim, p, 'eat', home ?? W.buildings[p.inside], 3);
    case 'shop':
      return begin(sim, p, 'shop', market!, 3);
    case 'wood':
      return setOut(sim, p, wood!);
    case 'grind':
      shoulder(sim, p, corn!);
      return begin(sim, p, 'grind', corn!.at, 1);
    case 'work':
      return begin(sim, p, 'work', siteOf(sim, p, job!), 1);
    case 'raise':
      return begin(sim, p, 'raise', W.buildings[p.turn!.b], 1);
    case 'school':
      return begin(sim, p, 'school', school!, 1);
    case 'social': {
      const roll = r.next();
      if (tavernOpen && p.money >= 3 && age >= 16 && roll < (p.goal === 'wealth' ? 0.2 : 0.5) + p.drink * 0.45) return begin(sim, p, 'social', tavern!, 8 + r.int(0, 10));
      if (roll < 0.72 && !night) {
        const friend = pickFriend(sim, p);
        if (friend) return begin(sim, p, 'visit', W.buildings[friend.homeId], 6 + r.int(0, 8), friend.id);
      }
      return begin(sim, p, 'social', night ? base : r.chance(0.6) ? park : plaza, 8 + r.int(0, 10));
    }
    case 'play':
      return begin(sim, p, 'play', night || hour > 19 ? base : r.chance(0.7) ? park : plaza, 8 + r.int(0, 8));
    case 'leisure':
      return begin(sim, p, 'leisure', night || r.chance(0.45) ? base : r.chance(0.6) ? park : plaza, 6 + r.int(0, 8));
    case 'seekjob':
      return begin(sim, p, 'seekjob', hall!, 5);
    case 'clinic':
      return begin(sim, p, 'clinic', clinic!, 6);
    case 'date': {
      const o = partner!;
      const dest = tavernOpen && p.money >= 3 && o.money >= 3 && r.chance(0.4) ? tavern! : r.chance(0.6) ? park : plaza;
      const dur = 10 + r.int(0, 6);
      begin(sim, o, 'date', dest, dur, p.id);
      return begin(sim, p, 'date', dest, dur, o.id);
    }
    case 'steal':
      return begin(sim, p, 'steal', market!, 2);
    case 'beg':
      return begin(sim, p, 'beg', plaza, 10);
    case 'festival':
      return begin(sim, p, 'festival', plaza, 18 + r.int(0, 12));
    case 'protest':
      return begin(sim, p, 'protest', plaza, 18 + r.int(0, 14));
    default:
      return begin(sim, p, 'home', base, 6 + r.int(0, 10));
  }
}

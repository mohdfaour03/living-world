// Property, credit and inheritance: the parts of the economy that let fortunes diverge.
//
// The pattern checks showed a town far more equal than any real society (savings Gini near 0.3
// against roughly 0.8) with no link between parents' and children's fortunes. The mechanisms
// added here are the ones the literature credits for real inequality: returns that scale with
// what you already own (rent, profit, interest; Bouchaud & Mezard 2000), debt that compounds
// against those who have nothing (Delli Gatti et al. 2010), and advantage handed down through
// property, family firms and thrift.
import { MILK } from './care.ts';
import { HERDS, LOSS, MEAT, TEAM, bread, full, lacks, none, richest, wages, type Keeper } from './herds.ts';
import type { Simulation } from './sim.ts';
import type { Building, Person } from './types.ts';
import { remember } from './psyche.ts';
import { spread } from './polity.ts';
import { under } from './law.ts';
import { WORKS, price as costOf } from './works.ts';

export const RENT = 3; // a tenant's daily rent to a private landlord
export const TOWN_RENT = 2; // rent on a house the town owns
export const PROPERTY_TAX = 1; // per house per day, paid by whoever owns it
export const HOUSE_PRICE = 260;
export const BUILD_COST = 300;
const INTEREST = 0.004; // per day on debt: about 21% a year
const SAVINGS_FLOOR = 200; // deposits above this earn a share of the lenders' profit

function richestAdult(sim: Simulation, h: Building): Person | null {
  let best: Person | null = null;
  for (const id of h.residents) {
    const p = sim.people[id];
    if (sim.age(p) >= 16 && (!best || p.money > best.money)) best = p;
  }
  return best;
}

/** Who owns what when the record begins: most households own their home, a small gentry owns the rest. */
export function initProperty(sim: Simulation) {
  const r = sim.rng;
  const adults = sim.people.filter((p) => sim.age(p) >= 18).sort((a, b) => b.money - a.money);
  const gentry = adults.slice(0, Math.max(3, Math.round(adults.length * 0.05)));
  for (const g of gentry) g.money += 200 + r.int(0, 400);
  for (const h of sim.world.byType.house) {
    if (!h.residents.length) continue;
    const head = richestAdult(sim, h);
    if (head && (gentry.includes(head) || r.chance(0.55))) h.landlord = head.id;
    else h.landlord = r.pick(gentry).id;
  }
  sim.bank = sim.people.length * 20;
}

/** Daily: pantries spoil, tenants pay rent, owners pay tax, and those too far behind are put out. */
export function dailyHousing(sim: Simulation) {
  for (const p of sim.living) p.houses = 0;
  for (const h of sim.world.byType.house) if (h.landlord >= 0) sim.people[h.landlord].houses++;
  for (const h of sim.world.byType.house) {
    if (h.landlord >= 0 && !sim.people[h.landlord].alive) h.landlord = -1;
    if (!h.residents.length) {
      h.food = 0;
      h.arrears = 0;
      continue;
    }
    h.food *= 0.99;
    const lord = h.landlord >= 0 ? sim.people[h.landlord] : null;
    if (lord && lord.homeId === h.id) {
      if (lord.money >= PROPERTY_TAX) {
        lord.money -= PROPERTY_TAX;
        sim.treasury += PROPERTY_TAX;
      }
      continue;
    }
    let payer: Person | null = null;
    for (const id of h.residents) {
      const p = sim.people[id];
      if (!payer || p.money > payer.money) payer = p;
    }
    const rent = (lord ? RENT : TOWN_RENT) * sim.wageLevel;
    if (payer && payer.money >= rent) {
      payer.money -= rent;
      if (lord) {
        const net = rent - PROPERTY_TAX;
        lord.money += net;
        lord.earned += net;
        lord.incomeYear += net;
        sim.treasury += PROPERTY_TAX;
      } else sim.treasury += rent;
      if (h.arrears > 0) h.arrears--;
    } else if (lord && ++h.arrears > 12) evict(sim, h, lord);
  }
}

function evict(sim: Simulation, h: Building, lord: Person) {
  const ids = h.residents.slice();
  // the town keeps a few plain houses; failing that, the street
  let dest: Building | null = null;
  for (const v of sim.world.byType.house) {
    if (!v.residents.length && v.landlord < 0) {
      dest = v;
      break;
    }
  }
  for (const id of ids) {
    const p = sim.people[id];
    sim.setHome(p, dest);
    if (sim.age(p) >= 16) {
      p.moodMod -= 0.3;
      sim.milestone(p, 'evicted', { o: lord.id, b: h.id });
      remember(sim, p, 'evicted', lord.id, -1, 7);
    }
  }
  h.arrears = 0;
  spread(sim, 'evictor', lord, -0.7, ids.map((id) => sim.people[id]));
  sim.totals.evictions++;
  sim.note('eviction', { o: ids[0], x: lord.id, b: h.id });
}

/**
 * What a house changes hands for: what it would cost to put up another like it, less what mending this one would cost. While
 * houses came out of nowhere one price did for all; now nobody gives twice the price of a new hut for an old one.
 */
export function worth(sim: Simulation, h: Building): number {
  if (!WORKS.build || !WORKS.wear) return HOUSE_PRICE * sim.wageLevel;
  const wear = h.wear ?? 0;
  return costOf(sim, h.made ?? 1) * (1 - wear * (0.3 + 0.5 * wear)); // the bill for repairs, as in works.ts
}

/** Called now and then for each adult: buy the roof over your head once you can afford it. */
export function maybeBuyHome(sim: Simulation, p: Person) {
  const h = sim.home(p);
  if (!h || h.landlord === p.id) return;
  const price = worth(sim, h);
  if (p.money < price * 1.5) return;
  const lord = h.landlord >= 0 ? sim.people[h.landlord] : null;
  if (lord && lord.homeId === h.id) return; // lives with the owner: family home
  if (under(sim, p, 'noown')) return;
  p.money -= price;
  if (lord) lord.money += price;
  else sim.treasury += price;
  h.landlord = p.id;
  h.arrears = 0;
  sim.milestone(p, 'bought_home', { b: h.id });
  remember(sim, p, 'bought_home', -1, 0.9, 5);
}

/** A homeless adult with a little money takes any empty house going, and brings their children, and whoever they are married to. */
export function rehouse(sim: Simulation, p: Person) {
  const o = WORKS.need && p.married && p.partnerId >= 0 ? sim.people[p.partnerId] : null;
  const mate = o && o.alive && !o.away ? o : null;
  // husband and wife do not take a house each: if one of them has a roof the other goes there
  const v = mate && mate.homeId >= 0 ? sim.home(mate) : Math.max(p.money, mate ? mate.money : 0) > 20 ? sim.vacantHouse() : null;
  if (!v) return;
  for (const id of mate ? [...p.children, ...mate.children] : p.children) {
    const k = sim.people[id];
    if (k.alive && k.homeId < 0 && sim.age(k) < 18) sim.setHome(k, v);
  }
  if (mate && mate.homeId < 0) {
    sim.setHome(mate, v);
    sim.milestone(mate, 'moved', { b: v.id });
  }
  sim.setHome(p, v);
  sim.milestone(p, 'moved', { b: v.id });
}

/** Housing is short: someone with capital builds to let, or failing that the town does. */
export function buildHouse(sim: Simulation) {
  let investor: Person | null = null;
  for (let i = 0; i < 24; i++) {
    const c = sim.rng.pick(sim.living);
    if (!c.alive || sim.age(c) < 20 || c.money < BUILD_COST * 1.6) continue;
    if (!investor || c.money > investor.money) investor = c;
  }
  if (!investor && sim.treasury <= 150) return;
  const h = sim.world.addHouse();
  if (!h) return;
  if (investor) {
    investor.money -= BUILD_COST;
    sim.treasury += 60; // the permit; the rest pays for timber, stone and hands
    if (sim.realm) sim.craftFund += BUILD_COST - 60;
    h.landlord = investor.id;
    sim.milestone(investor, 'built_house', { b: h.id });
    sim.note('built', { b: h.id, o: investor.id });
  } else {
    sim.treasury -= 100;
    if (sim.realm) sim.craftFund += 100;
    sim.note('built', { b: h.id });
  }
}

/** Spouse first, then the eldest grown child. */
export function heirOf(sim: Simulation, p: Person): Person | null {
  const sp = p.partnerId >= 0 ? sim.people[p.partnerId] : null;
  if (sp && sp.alive && p.married) return sp;
  let best: Person | null = null;
  for (const id of p.children) {
    const c = sim.people[id];
    if (c.alive && sim.age(c) >= 16 && (!best || c.birthDay < best.birthDay)) best = c;
  }
  return best;
}

export function passOnProperty(sim: Simulation, p: Person, heir: Person | null) {
  let n = 0;
  for (const h of WORKS.build ? sim.world.buildings : sim.world.byType.house) {
    if (h.landlord !== p.id || h.gone) continue;
    h.landlord = heir ? heir.id : -1;
    n++;
  }
  if (heir && n) sim.milestone(heir, 'inherit_property', { o: p.id, n });
}

// ---------------------------------------------------------------- credit
const creditLimit = (p: Person) => (p.jobId >= 0 ? 120 : 40);

/** Borrow from the town's lenders, if they will have you. */
export function borrow(sim: Simulation, p: Person, amount: number): boolean {
  if (sim.day < p.noCredit || p.debt + amount > creditLimit(p) || sim.bank < amount) return false;
  sim.bank -= amount;
  p.money += amount;
  p.debt += amount;
  sim.log(p, 'borrowed', { m: amount });
  return true;
}

export function repay(sim: Simulation, p: Person, amount: number) {
  const pay = Math.min(p.debt, amount, p.money);
  if (pay <= 0) return;
  p.money -= pay;
  p.debt -= pay;
  sim.bank += pay;
  if (p.debt < 0.5) {
    sim.bank += p.debt;
    p.debt = 0;
    sim.log(p, 'debt_cleared');
  }
}

/** Daily: interest mounts; the comfortable pay it down; the hopeless are written off and marked. */
export function dailyDebt(sim: Simulation, p: Person) {
  if (p.debt <= 0) return;
  p.debt *= 1 + INTEREST;
  if (p.money > 150) repay(sim, p, p.money - 150);
  if (p.debt > creditLimit(p) * 2.2 || p.daysUnemployed > 60) {
    p.debt = 0;
    p.noCredit = sim.day + 3 * 48;
    p.moodMod -= 0.2;
    sim.totals.defaults++;
    sim.milestone(p, 'bankrupt');
    const hh = sim.home(p);
    spread(sim, 'bankrupt', p, -0.3, hh ? hh.residents.map((id) => sim.people[id]) : []);
    remember(sim, p, 'bankrupt', -1, -0.8, 6);
  }
}

/** Weekly: what the lenders have made beyond their working capital goes to those with savings on deposit. */
export function payDepositInterest(sim: Simulation) {
  const target = sim.living.length * 20;
  if (sim.bank <= target) return;
  let base = 0;
  for (const p of sim.living) if (p.alive && p.money > SAVINGS_FLOOR) base += p.money - SAVINGS_FLOOR;
  if (base <= 0) return;
  const pool = (sim.bank - target) * 0.3;
  sim.bank -= pool;
  for (const p of sim.living) {
    if (!p.alive || p.money <= SAVINGS_FLOOR) continue;
    const share = (pool * (p.money - SAVINGS_FLOOR)) / base;
    p.money += share;
    p.earned += share;
    p.incomeYear += share;
  }
}

/** The better-off live better. How much of a surplus someone spends is a matter of character. */
export function lifestyle(sim: Simulation, p: Person) {
  if (p.money <= 150) return;
  const thrift = (p.goal === 'wealth' ? 0.25 : 1) * (1.3 - p.t.consc) * Math.exp(-p.h[0] * 0.8);
  const spend = (p.money - 150) * 0.012 * thrift;
  p.money -= spend;
  // one person's luxury is another's living: it pays the makers, the growers and the council
  if (sim.realm) {
    sim.craftFund += spend * 0.6;
    sim.farmFund += spend * 0.3;
    sim.treasury += spend * 0.1;
  }
  if (spend > 0.5) {
    p.comfort = Math.min(1, p.comfort + 0.05);
    p.fun = Math.min(1, p.fun + 0.03);
  }
}

// ---------------------------------------------------------------- the cattle market: the rule is in herds.ts
export interface Lot { k: Keeper; t: 'draught' | 'cows' }
/** For sale: bullocks a household has raised, cows beyond the two a cottage had the right to graze (Shaw-Taylor), every cow of those without bread or a roof, and oxen a farm has no use for. */
export function lots(sim: Simulation, K: Keeper[]): Lot[] {
  const out: Lot[] = [], put = (k: Keeper, t: Lot['t'], n: number) => { for (; n >= 1; n--) out.push({ k, t }); };
  for (const k of K) {
    put(k, 'draught', k.p ? k.h.draught : k.h.draught - full(k.b!) - TEAM - 1);
    const n = !k.p || !k.b || lacks(sim, k.b, 2) ? k.h.cows : Math.min(k.h.cows, k.b.herd!.cows - 2);
    put(k, 'cows', n);
    if (k.p && k.b && n > 0) k.b.herd!.cows -= n; // so that two in one house do not both sell the same surplus
  }
  return out;
}
export function sell(sim: Simulation, { k, t }: Lot, sum: number) {
  k.h[t]--;
  if (k.p) { k.p.money += sum; sim.log(k.p, 'beast_sold', { s: t, m: sum }); } else k.b!.cash += sum;
}
/**
 * Whoever has most to spend is served first. A farm pays no more for an ox than it saves in a year's wages, a household for a cow no more than two
 * years' milk (GUESSES). When buyers go home without one the price goes up, when sellers do it goes down, never below what the meat fetches.
 */
export function fair(sim: Simulation, K: Keeper[], doy: number) {
  const at = sim.beast!, S = lots(sim, K), wants: { b: Building; p: Person | null; t: Lot['t']; purse: number }[] = [], short = { draught: 0, cows: 0 };
  for (const f of sim.world.byType.farm) if (f.herd!.draught < full(f) + TEAM && f.cash >= at.draught + 3 * wages(f) && at.draught <= f.wage * 40 * LOSS * HERDS.dig) wants.push({ b: f, p: null, t: 'draught', purse: f.cash });
  if (doy < 24) for (const h of sim.world.byType.house) if ((h.herd?.cows ?? 0) < 2) { // later there is no hay to be made for it
    const p = richest(sim, h.residents);
    if (p && p.money >= 2 * at.cows && at.cows <= 2 * MILK * bread(sim)) wants.push({ b: h, p, t: 'cows', purse: p.money });
  }
  for (const w of wants.sort((a, b) => b.purse - a.purse || a.b.id - b.b.id)) {
    const i = S.findIndex((s) => s.t === w.t && s.k.b !== w.b), sum = at[w.t];
    if (i < 0) { short[w.t]++; continue; }
    sell(sim, S.splice(i, 1)[0], sum);
    if (w.p) { w.p.money -= sum; (w.p.beasts ??= none()).cows++; sim.log(w.p, 'beast_bought', { s: w.t, m: sum }); } else { w.b.cash -= sum; w.b.herd!.draught++; }
  }
  for (const t of ['draught', 'cows'] as const) {
    const over = S.filter((s) => s.t === t).length;
    at[t] = Math.max(MEAT[t] * 0.65 * bread(sim), at[t] * (short[t] > over ? 1.01 : short[t] < over ? 0.99 : 1)); // a hundredth a day is a GUESS
  }
}

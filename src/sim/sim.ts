import { RNG, clamp, clamp01, hash2, hashSeed } from './rng.ts';
import { World } from './world.ts';
import { FEMALE, ILLNESSES, MALE, SURNAMES, TOWN_NAMES } from './names.ts';
import {
  DAYS_PER_SEASON,
  DAYS_PER_YEAR,
  MOD_KEYS,
  TICKS_PER_DAY,
  type Building,
  type BType,
  type Charter,
  type Creed,
  type Depot,
  type Entry,
  type Fx,
  type Law,
  type Mods,
  type News,
  type Params,
  type Person,
  type Rel,
  type Sample,
  type TraitDef,
  type Traits,
} from './types.ts';
import { enterBuilding, leaveBuilding, updatePerson } from './mind.ts';
import { holds, remember, setGoal, yearEnd } from './psyche.ts';
import { firstArts, pickUp, practise, tillage } from './arts.ts';
import { WORKS, commission, dailyWorks, downTools, groundwork, oldHouses, openAir, roofs } from './works.ts';
import { spare } from './hands.ts';
import { dailyTools } from './tools.ts';
import { dailyWoods, oldWoods, unload } from './woods.ts';
import { MENDED } from './mended.ts';
import { dailyMills, handBack } from './mills.ts';
import { bequeath, dailyHerds, handOver, oldHerds } from './herds.ts';
import { CARE, childbed, nursing as nurses, unprotected, weaning } from './care.ts';
import { crowded, firstIll, shelter } from './home.ts';
import { friendsOf, govern, spread, unrest, clearNames } from './polity.ts';
import { creedShares, dailyCreed } from './creed.ts';
import { AXES, allLinks, applyValues, firstHabits, firstValues, inherit, type Links } from './culture.ts';
import { applyLaws, assembly, firstCharter, plots, seat, under } from './law.ts';
import type { Realm } from './realm.ts';
import { buildHouse, dailyDebt, dailyHousing, heirOf, initProperty, lifestyle, maybeBuyHome, passOnProperty, payDepositInterest, rehouse, repay } from './economy.ts';

export interface SimOptions {
  seed: string;
  population: number;
  name?: string;
  land?: number; // how well fields do here (1 = ordinary)
  craft?: number; // how good the local ore, timber and clay are
  empty?: boolean; // build the place but leave it for settlers to fill
  tick?: number; // start the clock here rather than on day 0
  tilt?: number[]; // what the first families of this place had in common
}

/** Prices when a town holds just the stock a prudent town would. */
export const FOOD_PAR = 1.5;
export const GOODS_PAR = 14;
const EXPORT_FOOD = 0.9;
const IMPORT_FOOD = 2.5;
const EXPORT_GOODS = 7;
export const SALES_TAX = 0.1;
const SLOT_CAP: Partial<Record<BType, number>> = { farm: 10, workshop: 11, market: 9, tavern: 8 };
const WEAR_PAR = 0.25; // an ordinary amount of wear, at which the life table is as written
const ripen = (t: Traits, years: number, young: number) => {
  t.neuro = clamp(t.neuro - 0.003 * years, 0.02, 0.98);
  t.consc = clamp(t.consc + 0.003 * young, 0.02, 0.98);
  t.agree = clamp(t.agree + 0.001 * years, 0.02, 0.98);
};
const SEASON_YIELD = [0.9, 1.15, 1.35, 0.6];
const BASE_WAGE: Partial<Record<BType, number>> = {
  farm: 11, workshop: 13, market: 12, tavern: 11, school: 14, clinic: 17, townhall: 14,
};
const JOB_SHARE: [BType, number][] = [
  ['farm', 0.25], ['workshop', 0.22], ['market', 0.1], ['tavern', 0.08], ['school', 0.03], ['clinic', 0.025], ['townhall', 0.03],
];
const PUBLIC: Partial<Record<BType, boolean>> = { school: true, clinic: true, townhall: true };
export const isPublic = (b: Building) => PUBLIC[b.type] === true;

export class Simulation {
  seedText: string;
  rng: RNG;
  world: World;
  townName: string;
  people: Person[] = []; // index === id; the dead and departed stay for the record
  living: Person[] = [];
  businesses: Building[] = [];
  tick = 36; // 06:00, day 0
  treasury = 0;
  // place in the wider world
  realm: Realm | null = null;
  idx = 0;
  land = 1;
  weather = 1; // how this year's growing season is going here; the realm decides
  craft = 1;
  depots: Depot[] = [];
  creeds: Creed[] = []; // shared between towns when there is a realm
  wageLevel = 1; // local pay against the usual; rents and house prices follow it
  soil = 1; // how much life is left in the fields: worn down by heavy cropping, slow to come back
  reaped = 0; // food grown today
  beast?: { draught: number; cows: number; until: number; gave: number }; // what an ox and a cow cost here, the day a cattle plague ends, and all the milk and meat so far, in meals (herds.ts)
  known = 0; // every better way of working that somebody here knows
  weary = 0; // 0..1: how tired of war the town is
  // what the town holds and how it is run
  links: Links = allLinks(); // shared between towns when there is a realm
  tilt: number[] = [];
  meanValues: number[] = new Array(AXES).fill(0); // refreshed weekly
  laws: Law[] = [];
  charter: Charter = firstCharter();
  lastRuler = -1;
  median = 100; // savings of the middle adult, refreshed weekly: "rich" and "poor" are measured against it
  params: Params = {
    taxRate: 0.15, welfare: 3, fertility: 1, mortality: 1, sociability: 1, aggression: 1, contagion: 1, harvest: 1, migration: 1,
  };
  traits: TraitDef[] = [];
  chronicle: Entry[] = [];
  history: Sample[] = [];
  fx: Fx[] = [];
  seasonMult = 1;
  farmFund = 0;
  bank = 0; // the town lenders' capital
  // public life
  news: News[] = [];
  newsSeq = 1;
  mayor = -1;
  platform = 0.5; // what the mayor stands for: 0 = hands off, 1 = tax and help
  nextElection = 20;
  selfRule = true; // the council sets tax and welfare itself; turn off to rule by hand
  usualBread = 1.5;
  protest: { day: number; size: number; attended: number; cause: string } | null = null;
  protestCooldown = 0;
  craftFund = 0;
  famineDays = 0;
  festivalDay = -1;
  outbreak: { name: string; start: number; cases: number; deaths: number } | null = null;
  birthsToday = 0;
  deathsToday = 0;
  totals = { inventions: 0, forgotten: 0, births: 0, deaths: 0, marriages: 0, divorces: 0, thefts: 0, fights: 0, arrivals: 0, departures: 0, exported: 0, imported: 0, evictions: 0, defaults: 0, protests: 0, laws: 0, regimes: 0, coups: 0, levied: 0, granted: 0, closed: 0, rumours: 0 };
  sampleStride = 1;
  population0 = 0; // the population asked for at creation, needed to rebuild the same map
  /** Raw material for the pattern checks in patterns.ts. Recording only: nothing here feeds back into behaviour. */
  obs = {
    exposure: new Float64Array(10), // person-years lived, by decade of age
    deaths: new Int32Array(10), // deaths by decade of age
    marriageAges: [] as number[], // age at first marriage
    birthAges: [] as number[], // mother's age at each birth
    ties: [] as { day: number; common: number }[], // each new friendship, with mutual friends at the time
    moodByHour: new Float64Array(24),
    moodHours: new Int32Array(24),
    cases: [] as { id: number; by: number }[], // who infected whom in the current outbreak
    lastOutbreak: [] as { id: number; by: number }[],
  };

  constructor(opts: SimOptions) {
    this.seedText = opts.seed;
    this.population0 = opts.population;
    this.rng = new RNG(hashSeed(opts.seed));
    const own = this.rng.pick(TOWN_NAMES);
    this.townName = opts.name ?? own;
    this.land = opts.land ?? 1;
    this.craft = opts.craft ?? 1;
    this.tilt = opts.tilt ?? [];
    if (opts.tick !== undefined) {
      this.tick = opts.tick;
      this.nextElection = this.day + 20;
    }
    const bare = !!opts.empty && WORKS.land; // settlers come to pegged-out ground, not to a town somebody left ready for them
    this.world = new World(this.rng, opts.population, this.townName, bare);
    // the plots for an inn, a school and the rest are in the plan; the town builds on them as it can afford to
    if (bare && WORKS.shops) for (const b of this.world.buildings) if (b.type === 'tavern' || isPublic(b)) groundwork(this, b); else if (b.type === 'market' && WORKS.stalls) openAir(this, b);
    this.businesses = this.world.buildings.filter((b) => BASE_WAGE[b.type] !== undefined && b.work?.is !== 'new');
    if (!opts.empty) this.populate(opts.population);
    this.staff(opts);
    this.seedAcquaintances();
    for (const p of this.people) if (this.age(p) >= 16) setGoal(this, p, true);
    initProperty(this);
    const pop = this.people.length;
    const markets = this.world.byType.market;
    for (const m of markets) {
      m.stockFood = (pop * 2.5) / markets.length;
      m.stockGoods = (pop * 0.25) / markets.length;
    }
    for (const t of this.world.byType.tavern) t.stockFood = 40;
    for (const f of this.world.byType.farm) f.stockFood = 30;
    this.treasury = opts.empty ? 300 : pop * 18;
    if (bare) { // whatever there is, they bring
      this.treasury = 0;
      for (const b of this.businesses) b.cash = b.stockFood = b.stockGoods = 0;
    }
    oldHouses(this, !!opts.empty); // once every chest is filled, so that who could pay for repairs can be asked
    oldWoods(this, !!opts.empty);
    this.living = this.people.slice();
    oldHerds(this, !!opts.empty);
    this.seasonMult = SEASON_YIELD[this.season];
    if (!opts.empty) this.note('founded', { n: pop });
    this.sample();
  }

  // ---------------------------------------------------------------- time
  get day() {
    return Math.floor(this.tick / TICKS_PER_DAY);
  }
  get hour() {
    return (this.tick % TICKS_PER_DAY) / 6;
  }
  get season() {
    return Math.floor((this.day % DAYS_PER_YEAR) / DAYS_PER_SEASON);
  }
  get year() {
    return Math.floor(this.day / DAYS_PER_YEAR) + 1;
  }
  age(p: Person) {
    return ((p.alive ? this.day : p.endDay) - p.birthDay) / DAYS_PER_YEAR;
  }

  step() {
    const tod = this.tick % TICKS_PER_DAY;
    if (tod === 0) this.newDay();
    if (tod === 36) this.wholesale();
    if (tod % 6 === 0 && this.living.length) {
      // mood of those who are up and about: the real-world figure comes from what people post, so sleepers are not in it
      let m = 0;
      let n = 0;
      for (const p of this.living) {
        if (p.act.kind === 'sleep' && p.act.arrived) continue;
        m += p.mood;
        n++;
      }
      // an hour only counts when enough of the town is up for its average to mean something
      if (n >= Math.max(5, this.living.length * 0.08)) {
        this.obs.moodByHour[tod / 6] += m / n;
        this.obs.moodHours[tod / 6]++;
      }
    }
    for (const b of this.businesses) if (tod === b.closeTick) this.payroll(b);
    const L = this.living;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      if (p.alive) updatePerson(this, p);
    }
    this.tick++;
  }

  // ---------------------------------------------------------------- records
  log(p: Person, c: string, extra?: Partial<Entry>) {
    const e: Entry = extra ? { t: this.tick, c, ...extra } : { t: this.tick, c };
    p.journal.push(e);
    if (p.journal.length > 180) p.journal.splice(0, 40);
    return e;
  }
  milestone(p: Person, c: string, extra?: Partial<Entry>) {
    p.life.push(this.log(p, c, extra));
  }
  note(c: string, extra?: Partial<Entry>) {
    this.chronicle.push(extra ? { t: this.tick, c, ...extra } : { t: this.tick, c });
    if (this.chronicle.length > 600) this.chronicle.splice(0, 100);
  }
  emit(p: Person, k: string) {
    this.fx.push({ t: this.tick, x: p.rx, y: p.ry, k });
    if (this.fx.length > 120) this.fx.splice(0, 60);
  }

  // ---------------------------------------------------------------- people
  rel(a: Person, otherId: number): Rel {
    let r = a.rels.get(otherId);
    if (!r) {
      r = { aff: 0, fam: 0, rom: 0, friend: false, rival: false, last: this.day };
      a.rels.set(otherId, r);
    }
    return r;
  }
  bond(a: Person, b: Person, aff: number, fam = 1) {
    const ra = this.rel(a, b.id);
    const rb = this.rel(b, a.id);
    ra.aff = rb.aff = aff;
    ra.fam = rb.fam = fam;
    if (aff >= 0.5 && !this.isKin(a, b)) ra.friend = rb.friend = true;
  }
  isKin(a: Person, b: Person) {
    if (a.parents.includes(b.id) || b.parents.includes(a.id)) return true;
    for (const pid of a.parents) if (b.parents.includes(pid)) return true;
    for (const pid of a.parents) if (this.people[pid].parents.includes(b.id)) return true;
    for (const pid of b.parents) if (this.people[pid].parents.includes(a.id)) return true;
    return false;
  }
  home(p: Person): Building | null {
    return p.homeId >= 0 ? this.world.buildings[p.homeId] : null;
  }

  refreshMods(p: Person) {
    const m = p.mods;
    for (const k of MOD_KEYS) m[k] = 1;
    for (const id of p.custom) {
      const def = this.traits.find((t) => t.id === id);
      if (!def) continue;
      for (const k of MOD_KEYS) {
        const v = def.effects[k];
        if (v !== undefined) m[k] *= v;
      }
    }
    applyValues(m, p, p.creed >= 0 ? this.creeds[p.creed].v : null);
  }

  newPerson(ageYears: number, sex?: 'f' | 'm', last?: string, mother?: Person, father?: Person): Person {
    const r = this.rng;
    const s = sex ?? (r.chance(0.5) ? 'f' : 'm');
    const trait = (k: keyof Traits) => {
      // a child leans toward its parents' average but each generation is as varied as the last: averaging two parents
      // without putting the lost spread back makes everybody alike within a few generations
      const lean = mother ? ((mother.t[k] + (father ?? mother).t[k]) / 2 - 0.5) * 0.4 : 0;
      return clamp(0.5 + lean + r.normal(0, mother ? 0.182 : 0.19), 0.02, 0.98);
    };
    const t: Traits = { open: trait('open'), consc: trait('consc'), extra: trait('extra'), agree: trait('agree'), neuro: trait('neuro') };
    ripen(t, Math.max(0, ageYears - 16), Math.max(0, Math.min(ageYears, 50) - 16));
    const mods = {} as Mods;
    for (const k of MOD_KEYS) mods[k] = 1;
    const adult = ageYears >= 16;
    let v = firstValues(r, t, mother ? [] : this.tilt);
    let h = firstHabits(r);
    if (mother) {
      const f = father ?? mother;
      v = inherit(r, mother.v, f.v, v, 0.6, 0.06);
      h = inherit(r, mother.h, f.h, h, 0.5, 0.06);
    }
    const p: Person = {
      id: this.people.length,
      key: this.idx * 1000003 + this.people.length + 1,
      drinker: false,
      first: r.pick(s === 'f' ? FEMALE : MALE),
      last: last ?? r.pick(SURNAMES),
      sex: s,
      orient: r.chance(0.06) ? 'g' : 's',
      birthDay: this.day - Math.floor(ageYears * DAYS_PER_YEAR),
      alive: true,
      gone: '',
      endDay: -1,
      cause: '',
      t,
      v,
      root: v.slice(),
      h,
      model: -1,
      custom: [],
      mods,
      hunger: r.range(0.6, 1),
      energy: r.range(0.7, 1),
      social: r.range(0.5, 1),
      fun: r.range(0.5, 1),
      comfort: r.range(0.3, 0.8),
      health: ageYears > 60 ? r.range(0.6, 0.95) : r.range(0.85, 1),
      wear: 0.15,
      close: 3,
      mood: 0.65,
      ache: 0,
      early: 0,
      arts: adult ? firstArts(this) : 0,
      drink: adult ? clamp(r.normal(0.02, 0.13), 0, 0.9) : 0,
      moodMod: 0,
      away: 0,
      sick: null,
      immuneUntil: -1,
      starving: false,
      money: adult ? Math.min(500, 20 + Math.exp(r.normal(3.9, 0.7))) : 0,
      pack: 0,
      homeId: -1,
      jobId: -1,
      owner: false,
      skill: adult ? r.range(0.2, 0.8) : 0.1,
      edu: ageYears < 5 ? 0 : adult ? clamp(r.normal(0.5, 0.2), 0.05, 1) : ((ageYears - 5) / 11) * 0.6,
      workTicks: 0,
      daysUnemployed: 0,
      lastPay: 0,
      earned: 0,
      incomeYear: 0,
      incomeLast: 0,
      everMarried: false,
      partnerId: -1,
      married: false,
      since: 0,
      pregnant: 0,
      lastBirth: -999,
      nurse: 0,
      desiredKids: clamp(Math.round(r.normal(3.1, 1.2) + (t.agree - 0.5)), 0, 6),
      parents: [],
      children: [],
      rels: new Map(),
      x: 0,
      y: 0,
      rx: 0,
      ry: 0,
      prx: 0,
      pry: 0,
      inside: -1,
      movePts: 0,
      act: { kind: 'home', dest: -1, arrived: true, start: this.tick, until: this.tick + r.int(1, 12), dur: 6, with: -1 },
      jailUntil: 0,
      crimes: 0,
      memories: [],
      beliefs: [],
      goal: '',
      goalSince: this.tick,
      unreflected: 0,
      reflectedAt: this.tick,
      faith: clamp(r.normal(0.6, 0.12), 0.2, 0.95),
      moneyLast: 0,
      debt: 0,
      houses: 0,
      noCredit: -1,
      rep: 0,
      known: [],
      creed: -1,
      zeal: 0,
      pull: 0,
      pullTo: -1,
      origin: null,
      movedTo: null,
      cameDay: -1,
      trips: 0,
      wars: 0,
      protestDay: -1,
      journal: [],
      life: [],
      turn: undefined, // named here so that everybody has the same shape, which keeps looking things up fast
      blooms: undefined, beasts: undefined, lived: undefined, caught: undefined,
    };
    p.moneyLast = p.money;
    if (mother) {
      p.parents.push(mother.id);
      mother.children.push(p.id);
    }
    if (father) {
      p.parents.push(father.id);
      father.children.push(p.id);
    }
    // inherited introduced traits
    for (const def of this.traits) {
      const m = mother?.custom.includes(def.id) ? 1 : 0;
      const f = father?.custom.includes(def.id) ? 1 : 0;
      if (m + f > 0 && r.chance(1 - Math.pow(1 - def.heritability, m + f))) p.custom.push(def.id);
    }
    this.refreshMods(p);
    this.people.push(p);
    return p;
  }

  setHome(p: Person, house: Building | null) {
    const old = this.home(p);
    if (old) {
      const i = old.residents.indexOf(p.id);
      if (i >= 0) old.residents.splice(i, 1);
    }
    p.homeId = house ? house.id : -1;
    if (house) {
      if (house.residents.length === 0) {
        house.name = `${p.last} home`;
        // three meals in the cupboard of every empty house were nobody's; after the first day people bring their own
        if (house.food < 3 && !(WORKS.land && this.living.length)) house.food = 3;
      }
      house.residents.push(p.id);
    }
  }
  /** The soundest house nobody lives in. */
  vacantHouse(): Building | null {
    let best: Building | null = null;
    for (const h of this.world.byType.house) if (h.residents.length === 0 && (!best || (h.wear ?? 0) < (best.wear ?? 0))) best = h;
    return best;
  }
  settle(p: Person, house: Building | null) {
    this.setHome(p, house);
    const where = house ?? this.world.byType.park[0] ?? this.world.byType.plaza[0];
    p.x = where.doorX;
    p.y = where.doorY;
    if (!MENDED.once || (p.act.arrived && p.act.kind === 'home')) p.act.dest = where.id;
    else p.act = { kind: 'home', dest: where.id, arrived: true, start: this.tick, until: this.tick, dur: 1, with: -1 };
    enterBuilding(this, p, where);
    p.prx = p.rx;
    p.pry = p.ry;
  }
  wed(a: Person, b: Person, since: number) {
    a.partnerId = b.id;
    b.partnerId = a.id;
    a.married = b.married = true;
    a.everMarried = b.everMarried = true;
    a.since = b.since = since;
    this.bond(a, b, this.rng.range(0.55, 0.95));
    this.rel(a, b.id).rom = this.rel(b, a.id).rom = this.rng.range(0.6, 1);
  }
  private family(parents: Person[], kids: Person[]) {
    for (const k of kids) for (const par of parents) this.bond(k, par, this.rng.range(0.6, 0.9));
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) this.bond(kids[i], kids[j], this.rng.range(0.3, 0.7));
  }

  /** Build one household of newcomers or founders. */
  /** Business is over: hands are laid off, what is left goes to the owner, and the building stands empty. */
  closeDown(b: Building) {
    downTools(this, b);
    const owner = b.ownerId >= 0 ? this.people[b.ownerId] : null;
    for (const id of b.employees.slice()) {
      const e = this.people[id];
      if (e === owner) continue;
      e.moodMod -= 0.15;
      this.leaveJob(e, 'laid_off');
      remember(this, e, 'fired', -1, -0.7, 5);
    }
    if (owner) {
      owner.moodMod -= 0.2;
      this.leaveJob(owner, 'shut');
      if (owner.alive) {
        owner.money += Math.max(0, b.cash);
        remember(this, owner, 'bankrupt', -1, -0.7, 6);
      }
    }
    if (!owner?.alive) this.treasury += Math.max(0, b.cash); // nobody to claim it
    b.cash = 0;
    const list = this.world.byType[b.type];
    if (list.includes(b)) list.splice(list.indexOf(b), 1); // a half-built one was never on it
    if (this.businesses.includes(b)) this.businesses.splice(this.businesses.indexOf(b), 1);
    // whatever is in the barn or the back room is sold off to the others in the trade
    if (list.length) {
      list[0].stockFood += b.stockFood;
      list[0].stockGoods += b.stockGoods;
      list[0].consigned += b.consigned; // along with what the shops still owe for
    }
    if (b.herd) handOver(this, b, list[0]);
    b.stockFood = b.stockGoods = b.consigned = 0;
    b.closed = true;
    this.totals.closed = (this.totals.closed ?? 0) + 1;
    this.note('closed', { b: b.id, o: owner?.id });
  }
  /** Take on an empty farm or workshop, if there is one; if it has fallen in, only the plot is of any use. */
  private reopen(type: 'farm' | 'workshop', surname: string): Building | null {
    const b = this.world.buildings.find((x) => x.closed && !x.gone && x.type === type);
    if (!b) return null;
    b.closed = false;
    b.name = type === 'farm' ? `${surname} Farm` : b.name.replace(/^\S+/, surname);
    b.luck = b.strain = b.unpaidDays = 0;
    const list = this.world.byType[type];
    list.push(b);
    list.sort((x, y) => x.id - y.id);
    return b;
  }

  private household(kind: number, house: Building | null): Person[] {
    const r = this.rng;
    const last = r.pick(SURNAMES);
    const out: Person[] = [];
    if (kind < 0.68) {
      const a1 = r.range(20, 58);
      const f = this.newPerson(a1, 'f', last);
      const m = this.newPerson(clamp(a1 + r.normal(1.5, 3.5), 18, 66), 'm', r.chance(0.7) ? last : undefined);
      this.wed(f, m, this.day - r.int(10, 300));
      const maxKid = Math.min(a1 - 19, 19);
      const nk = maxKid > 0 ? r.int(0, a1 < 26 ? 2 : 4) : 0;
      const kids: Person[] = [];
      for (let i = 0; i < nk; i++) kids.push(this.newPerson(r.range(0, maxKid), undefined, m.last, f, m));
      this.family([f, m], kids);
      f.lastBirth = this.day - r.int(20, 200);
      out.push(f, m, ...kids);
    } else if (kind < 0.78) {
      out.push(this.newPerson(r.range(18, 60), undefined, last));
    } else if (kind < 0.86) {
      const a1 = r.range(24, 50);
      const par = this.newPerson(a1, undefined, last);
      const kids: Person[] = [];
      for (let i = 0, nk = r.int(1, 3); i < nk; i++) {
        const k = this.newPerson(r.range(0, Math.min(a1 - 19, 17)), undefined, last);
        k.parents.push(par.id);
        par.children.push(k.id);
        kids.push(k);
      }
      this.family([par], kids);
      out.push(par, ...kids);
    } else {
      const a1 = r.range(62, 80);
      const e1 = this.newPerson(a1, undefined, last);
      out.push(e1);
      if (r.chance(0.55)) {
        const e2 = this.newPerson(clamp(a1 + r.normal(0, 4), 60, 84), e1.sex === 'f' ? 'm' : 'f', last);
        this.wed(e1, e2, this.day - r.int(300, 1500));
        out.push(e2);
      }
    }
    for (const p of out) this.settle(p, house);
    if (house) house.food = (WORKS.land ? house.food : 0) + out.length * 5; // beside what was left in the cupboard
    return out;
  }

  private populate(n: number) {
    const houses = this.world.byType.house;
    const usable = Math.floor(houses.length * 0.9);
    let hi = 0;
    while (this.people.length < n && hi < usable) this.household(this.rng.next(), houses[hi++]);
    for (const p of this.people) {
      this.milestone(p, 'founder');
      this.known |= p.arts;
    }
  }

  private staff(opts: SimOptions) {
    const r = this.rng;
    const pool = r.shuffle(this.people.filter((p) => this.age(p) >= 18 && this.age(p) < 64));
    const A = pool.length;
    for (const [type, share] of JOB_SHARE) {
      const list = this.world.byType[type];
      if (!list.length) continue;
      // a town that has fed itself for generations starts with enough hands on the land it has
      const lean = opts.land !== undefined ? (type === 'farm' ? 1.35 : type === 'workshop' ? 0.78 : 1) : 1;
      const pub = isPublic(list[0]);
      const need = (share * lean * A) / list.length;
      const per = pub ? Math.round(need) : Math.max(2, Math.ceil(need));
      for (const b of list) {
        b.slots = per;
        b.wage = BASE_WAGE[type]!;
        if (!isPublic(b)) b.cash = per * b.wage * 10;
        const fill = Math.max(pub ? 0 : 1, Math.round(per * 0.88));
        for (let i = 0; i < fill && pool.length; i++) {
          const p = pool.pop()!;
          if (type === 'school' || type === 'clinic') p.edu = Math.max(p.edu, r.range(0.6, 0.95));
          this.hire(p, b, true);
        }
      }
    }
  }

  private seedAcquaintances() {
    const r = this.rng;
    const adults = this.people.filter((p) => this.age(p) >= 16);
    for (const p of adults) {
      for (let i = 0, k = r.int(1, 4); i < k; i++) {
        const o = r.pick(adults);
        if (o.id === p.id || p.rels.has(o.id)) continue;
        this.bond(p, o, r.range(0.15, 0.65), r.range(0.3, 0.7));
      }
    }
    for (const b of this.businesses) {
      for (let i = 0; i < b.employees.length; i++)
        for (let j = i + 1; j < b.employees.length; j++) {
          const a = this.people[b.employees[i]];
          const c = this.people[b.employees[j]];
          if (!a.rels.has(c.id)) this.bond(a, c, r.range(-0.1, 0.5), 0.5);
        }
    }
  }

  // ---------------------------------------------------------------- economy
  hire(p: Person, b: Building, quiet = false) {
    p.jobId = b.id;
    p.daysUnemployed = 0;
    p.workTicks = 0;
    b.employees.push(p.id);
    const ownerGone = b.ownerId < 0 || !this.people[b.ownerId].alive;
    if (!isPublic(b) && ownerGone) {
      b.ownerId = p.id;
      p.owner = true;
      if (!quiet) this.milestone(p, 'owner', { b: b.id });
    } else if (!quiet) this.milestone(p, 'hired', { b: b.id });
    if (!quiet) remember(this, p, 'hired', b.ownerId !== p.id ? b.ownerId : -1, 0.7, 4);
  }
  leaveJob(p: Person, code: string, heir: Person | null = null) {
    if (p.jobId < 0) return;
    const b = this.world.buildings[p.jobId];
    const i = b.employees.indexOf(p.id);
    if (i >= 0) b.employees.splice(i, 1);
    p.jobId = -1;
    p.workTicks = 0;
    if (p.alive) this.milestone(p, code, { b: b.id });
    if (p.alive && code === 'fired') {
      remember(this, p, 'fired', b.ownerId !== p.id ? b.ownerId : -1, -1, 7);
      this.realm?.undercut(this, p, b);
      if (b.ownerId >= 0 && b.ownerId !== p.id) spread(this, 'sacked', this.people[b.ownerId], -0.3, [p]);
    }
    if (p.owner) {
      p.owner = false;
      b.ownerId = -1;
      // a family firm stays in the family if there is anyone to take it
      const next = heir && heir.alive && !heir.owner && this.age(heir) < 75 ? heir : null;
      if (next) {
        if (next.jobId >= 0 && next.jobId !== b.id) this.leaveJob(next, 'quit');
        if (next.jobId !== b.id) {
          next.jobId = b.id;
          next.workTicks = 0;
          b.employees.push(next.id);
        }
        next.daysUnemployed = 0;
        next.owner = true;
        b.ownerId = next.id;
        this.milestone(next, 'inherited_business', { b: b.id, o: p.id });
        return;
      }
      let best: Person | null = null;
      for (const id of b.employees) {
        const e = this.people[id];
        if (!best || e.skill > best.skill) best = e;
      }
      if (best) {
        b.ownerId = best.id;
        best.owner = true;
        this.milestone(best, 'owner', { b: b.id });
      }
    }
  }
  tryHire(p: Person): boolean {
    // family first: a parent or spouse who owns a business finds room
    for (const id of p.partnerId >= 0 ? [...p.parents, p.partnerId] : p.parents) {
      const k = this.people[id];
      if (!k.alive || !k.owner || k.jobId < 0) continue;
      const fb = this.world.buildings[k.jobId];
      if (fb.employees.length >= (SLOT_CAP[fb.type] ?? 8) + 1) continue;
      if (fb.slots <= fb.employees.length) fb.slots = fb.employees.length + 1;
      this.hire(p, fb);
      return true;
    }
    // a long time idle counts against people, whatever the reason for it (Kroft, Lange & Notowidigdo 2013)
    if (this.links.given && p.daysUnemployed > 8 && this.rng.chance(Math.min(0.6, (p.daysUnemployed - 8) * 0.015))) return false;
    let best: Building | null = null;
    let bs = 0;
    for (const b of this.businesses) {
      if (b.employees.length >= b.slots) continue;
      if ((b.type === 'clinic' || b.type === 'school') && p.edu < 0.5) continue;
      if (p.rep < -0.3 && this.rng.chance(0.6)) continue; // a bad name closes doors
      if (b.employees.length > 0) {
        if (isPublic(b) ? this.treasury < b.wage * 12 : b.cash < b.wage * (b.employees.length + 1) * 3) continue;
      }
      const s = b.wage * (0.7 + this.rng.next() * 0.6);
      if (s > bs) {
        bs = s;
        best = b;
      }
    }
    if (!best) return false;
    this.hire(p, best);
    return true;
  }

  /**
   * Morning deliveries. Shops take goods on consignment: nothing is paid up front, and the makers'
   * share of each sale collects in a fund that is paid out the next morning. A shop therefore can
   * never be too broke to stock its shelves, which is what kills naive market simulations.
   */
  private wholesale() {
    const pop = this.living.length;
    const W = this.world.byType;
    const markets = W.market;
    if (!markets.length) return;
    const foodDepots = this.depots.filter((d) => d.kind === 'food');
    const goodsDepots = this.depots.filter((d) => d.kind === 'goods');
    const settle = (makers: Building[], traders: Depot[], fund: number): number => {
      let total = 0;
      for (const m of makers) total += m.consigned;
      for (const d of traders) total += d.consigned;
      if (total <= 0) return fund;
      for (const m of makers) {
        m.cash += (fund * m.consigned) / total;
        m.consigned = 0;
      }
      for (const d of traders) {
        this.realm?.payMerchant(d, (fund * d.consigned) / total);
        d.consigned = 0;
      }
      return 0;
    };
    this.farmFund = settle(W.farm, foodDepots, this.farmFund);
    this.craftFund = settle(W.workshop, goodsDepots, this.craftFund);
    this.depots = this.depots.filter((d) => d.stock > 0.2);
    // with neighbours to sell to, strangers passing on the river matter less and pay worse
    const exportFood = this.realm ? 0.22 : EXPORT_FOOD;
    const importFood = this.realm ? 3.2 : IMPORT_FOOD;
    const exportGoods = this.realm ? 2.2 : EXPORT_GOODS;

    // food: fill the shops first, keep a granary, sell any glut to the river traders
    const buyers = [...markets, ...W.tavern];
    const needs = buyers.map((m) => Math.max(0, (m.type === 'market' ? (pop * 3) / markets.length : 40) - m.stockFood));
    let need = 0;
    for (const n of needs) need += n;
    let avail = 0;
    for (const f of W.farm) avail += f.stockFood;
    for (const d of foodDepots) avail += d.stock;
    if (need > 0 && avail > 0) {
      const frac = Math.min(1, need / avail);
      const fill = Math.min(1, avail / need);
      for (const d of foodDepots) {
        d.consigned += d.stock * frac;
        d.stock -= d.stock * frac;
      }
      for (const f of W.farm) {
        f.consigned += f.stockFood * frac;
        f.stockFood -= f.stockFood * frac;
      }
      for (let i = 0; i < buyers.length; i++) buyers[i].stockFood += needs[i] * fill;
    }
    // a town with neighbours keeps fuller granaries: there is always someone who will want it later
    const keep = (pop * (this.realm ? 9 : 4)) / Math.max(1, W.farm.length);
    for (const f of W.farm) {
      if (f.stockFood > keep) {
        const q = f.stockFood - keep;
        f.stockFood = keep;
        f.cash += q * exportFood;
        this.totals.exported += q;
      }
    }
    // relief grain bought by the town council when shelves are nearly bare. A famine closes the road.
    if (this.famineDays <= 0) {
      for (const m of markets) {
        if (m.stockFood >= (pop * 0.5) / markets.length) continue;
        const q = Math.min((pop * 0.9) / markets.length - m.stockFood, this.treasury / importFood);
        if (q <= 0) continue;
        m.stockFood += q;
        this.treasury -= q * importFood;
        this.totals.imported += q;
      }
    }

    // goods, the same way
    let gneed = 0;
    const gneeds = markets.map((m) => Math.max(0, (pop * 0.3) / markets.length - m.stockGoods));
    for (const n of gneeds) gneed += n;
    let gavail = 0;
    for (const w of W.workshop) gavail += w.stockGoods;
    for (const d of goodsDepots) gavail += d.stock;
    if (gneed > 0 && gavail > 0) {
      const frac = Math.min(1, gneed / gavail);
      const fill = Math.min(1, gavail / gneed);
      for (const d of goodsDepots) {
        d.consigned += d.stock * frac;
        d.stock -= d.stock * frac;
      }
      for (const w of W.workshop) {
        w.consigned += w.stockGoods * frac;
        w.stockGoods -= w.stockGoods * frac;
      }
      for (let i = 0; i < markets.length; i++) markets[i].stockGoods += gneeds[i] * fill;
    }
    for (const w of W.workshop) {
      const keepG = w.slots * (this.realm ? 2 : 3);
      if (w.stockGoods > keepG) {
        w.cash += (w.stockGoods - keepG) * exportGoods;
        w.stockGoods = keepG;
      }
    }
  }

  /** When work is scarce and every business is full, someone with savings starts a new one. */
  private maybeFound() {
    const r = this.rng;
    let seekers = 0;
    let working = 0;
    for (const p of this.living) {
      const a = this.age(p);
      if (!p.alive || a < 16 || a >= 65) continue;
      working++;
      if (p.jobId < 0) seekers++;
    }
    // most who strike out on their own are pushed by a slack town; a few go because they want to
    const pushed = seekers / Math.max(1, working) >= 0.14 && this.businesses.every((b) => b.employees.length >= b.slots);
    // and dear bread is an invitation to anyone who thinks they can grow it
    const lure = Math.max(0, Math.log((this.world.byType.market[0]?.priceFood ?? 1.5) / this.usualBread));
    if (!pushed && !r.chance(0.012 + 0.08 * lure)) return;
    let founder: Person | null = null;
    for (let i = 0; i < 30; i++) {
      const c = r.pick(this.living);
      const a = this.age(c);
      const driven = c.goal === 'wealth' || c.goal === 'standing';
      if (!c.alive || (MENDED.away && c.away) || c.owner || a < 20 || a > 60 || c.money < (driven ? 80 : 130)) continue;
      // ambition counts for as much as money when it comes to who takes the leap
      const nerve = (q: Person) => q.money * (q.goal === 'wealth' || q.goal === 'standing' ? 2 : 1) * Math.exp(q.h[3]);
      if (!founder || nerve(c) > nerve(founder)) founder = c;
    }
    if (!founder) return;
    // people go into the trade that pays here: good soil makes farmers, good ore makes smiths
    const m0 = this.world.byType.market[0];
    const farmPay = (m0?.priceFood ?? 1.5) * 0.42 * this.land;
    const shopPay = (m0?.priceGoods ?? 14) * 0.045 * this.craft;
    const first: 'farm' | 'workshop' = r.chance(farmPay ** 2 / (farmPay ** 2 + shopPay ** 2)) ? 'farm' : 'workshop';
    const other = first === 'farm' ? 'workshop' : 'farm';
    this.found(first, founder, other);
  }
  /** Someone puts their savings into a farm or a workshop, and sees whether they can run one. With `shops` on they have to build it first. */
  found(first: 'farm' | 'workshop', founder: Person, other = first): Building | null {
    const r = this.rng;
    const before = this.world.buildings.length;
    const b = this.reopen(first, founder.last) ?? this.world.addBusiness(first, founder.last) ?? (other === first ? null : this.reopen(other, founder.last) ?? this.world.addBusiness(other, founder.last));
    if (!b) return null;
    b.knack = r.normal(-0.08, 0.35); // nobody knows until they try, and trading finds out (Jovanovic 1982)
    const stake = Math.min(founder.money * 0.7, 400);
    founder.money -= stake;
    const loan = clamp(this.treasury * 0.1, 0, 120); // the town helps a new trade onto its feet
    this.treasury -= loan;
    b.cash = stake + loan;
    b.slots = 4;
    b.wage = BASE_WAGE[b.type]!;
    this.businesses.push(b);
    if (founder.jobId >= 0) this.leaveJob(founder, 'quit');
    this.hire(founder, b, true);
    if (WORKS.shops && (b.ruin || b.id >= before)) groundwork(this, b);
    this.milestone(founder, 'founded', { b: b.id });
    spread(this, 'founder', founder, 0.5, friendsOf(this, founder));
    this.note('new_business', { o: founder.id, b: b.id });
    return b;
  }

  private payroll(b: Building) {
    if (!b.employees.length) return;
    const shift = (b.open[1] - b.open[0]) * 6;
    const pub = isPublic(b);
    let due = 0;
    const owed: number[] = [];
    for (const id of b.employees) {
      const e = this.people[id];
      const w = b.wage * (0.55 + 0.9 * e.skill) * (e.owner ? 1.25 : 1) * (1 + e.h[1] * 0.1) * Math.min(1, e.workTicks / (shift * 0.8));
      owed.push(w);
      due += w;
    }
    if (due <= 0) return; // rest day, nobody worked
    const fund = Math.max(0, pub ? this.treasury : b.cash);
    const ratio = Math.min(1, fund / due);
    for (let i = 0; i < b.employees.length; i++) {
      const e = this.people[b.employees[i]];
      e.workTicks = 0;
      if (owed[i] <= 0) continue;
      const gross = owed[i] * ratio;
      const tax = under(this, e, 'free') ? 0 : gross * this.params.taxRate;
      e.money += gross - tax;
      e.earned += gross - tax;
      e.incomeYear += gross - tax;
      e.lastPay = gross - tax;
      this.treasury += tax;
      if (pub) this.treasury -= gross;
      else b.cash -= gross;
      if (e.debt > 0) repay(this, e, (gross - tax) * 0.25);
      if (ratio < 0.6) {
        e.moodMod -= 0.03;
        this.log(e, 'underpaid', { n: gross - tax, b: b.id });
        remember(this, e, 'underpaid', b.ownerId !== e.id ? b.ownerId : -1, -0.5, 2);
      } else this.log(e, 'paid', { n: gross - tax });
    }
    if (ratio < 0.85) {
      b.unpaidDays++;
      if (b.unpaidDays >= 3 && b.employees.length > 1) {
        let worst: Person | null = null;
        for (const id of b.employees) {
          const e = this.people[id];
          if (!e.owner && (!worst || e.skill < worst.skill)) worst = e;
        }
        if (worst) {
          worst.moodMod -= 0.2;
          this.leaveJob(worst, 'fired');
        }
        b.unpaidDays = 0;
      }
    } else b.unpaidDays = 0;
    if (ratio < 0.85) b.strain = (b.strain ?? 0) + 1;
  }

  // ---------------------------------------------------------------- daily cycle
  private newDay() {
    const day = this.day;
    const r = this.rng;
    this.sample();
    this.birthsToday = 0;
    this.deathsToday = 0;
    this.living = this.living.filter((p) => p.alive);
    const pop = this.living.length;
    if (this.famineDays > 0 && --this.famineDays === 0) this.note('famine_end');
    this.seasonMult = SEASON_YIELD[this.season] * this.params.harvest * this.land * this.soil * this.weather * (this.famineDays > 0 ? 0.15 : 1);

    dailyHousing(this);
    if (day % 6 === 0) payDepositInterest(this);

    // businesses: prices follow stock, owners take profit, wages follow the till
    const markets = this.world.byType.market;
    let food = 0;
    let goods = 0;
    for (const m of markets) {
      food += m.stockFood;
      goods += m.stockGoods;
    }
    for (const f of this.world.byType.farm) food += f.stockFood;
    for (const w of this.world.byType.workshop) goods += w.stockGoods;
    for (const d of this.depots) {
      if (d.kind === 'food') food += d.stock;
      else goods += d.stock;
    }
    const open = !!this.realm;
    const fr = food / (pop * (open ? 9 : 5)); // town supply against what a prudent town keeps
    const gr = goods / (pop * (open ? 0.55 : 0.4));
    // The price a given scarcity can bear. Demand for grain gives way slowly: elasticity 0.5 to 1 in the estimates
    // used by Ejrnaes & Persson 2005, so a tenth less food puts the price up by a tenth or more.
    const fp = FOOD_PAR * Math.max(0.05, fr) ** -1.1;
    const gp = GOODS_PAR * Math.max(0.05, gr) ** -0.8;
    let ref = 1.5;
    for (const m of markets) {
      m.priceFood = clamp(m.priceFood * (fp / m.priceFood) ** 0.09, open ? 0.7 : 1.1, 4.5);
      m.priceGoods = clamp(m.priceGoods * (gp / m.priceGoods) ** 0.07, open ? 6 : 9, 45);
      ref = m.priceFood;
    }
    this.usualBread += (ref - this.usualBread) / 60; // what people have come to think bread should cost
    const employedShare = this.history[this.history.length - 1]?.employed ?? 0.9;
    const tight = employedShare > 0.92;
    const slack = employedShare < 0.84;
    let publicBill = 0;
    let pay = 0;
    let hands = 0;
    for (const b of this.businesses) {
      // rats, damp and mould take about an eighth of a barn in a year, and half of it under a roof that is falling in (a guess)
      b.stockFood *= 0.997 - 0.011 * Math.max(0, ((b.type === 'house' ? 0 : b.wear ?? 0) - 0.55) / 0.45);
      b.soldToday = 0;
      pay += b.wage * b.employees.length;
      hands += b.employees.length;
      if (b.type === 'tavern') b.priceFood = ref * 1.6 + 0.5;
      if (isPublic(b)) {
        publicBill += b.employees.length * b.wage;
        continue;
      }
      const owner = b.ownerId >= 0 ? this.people[b.ownerId] : null;
      b.luck = b.luck * 0.97 + r.normal(0, 0.05); // good and bad runs come and go
      const reserve = b.slots * b.wage * 7;
      if (owner && owner.alive && b.cash > reserve && b.work?.is !== 'new') {
        const d = (b.cash - reserve) * 0.2;
        b.cash -= d;
        owner.money += d;
        owner.earned += d;
        owner.incomeYear += d;
      }
      // wages follow the labour market: scarce hands bid pay up, idle hands let it slip,
      // and a business that cannot meet its bill cuts whatever the market says
      const runway = b.cash / (b.employees.length * b.wage + 1);
      if (runway < 4) b.wage = Math.max(4, b.wage * 0.97);
      else if (tight && runway > 5) b.wage = Math.min(30, b.wage * 1.004);
      else if (slack) b.wage = Math.max(4, b.wage * 0.997);
      // a full, flush business takes on another hand; a struggling one shrinks back
      const cap = SLOT_CAP[b.type] ?? 8;
      if (b.employees.length >= b.slots && b.slots < cap && b.cash > b.slots * b.wage * 14) b.slots++;
    }
    if (this.realm && hands) this.wageLevel += (clamp(pay / hands / 9, 0.5, 3) - this.wageLevel) * 0.05;
    // an owner who cannot make the wages, or makes a pittance while others pay well, gives up in the end
    for (const b of this.businesses.slice()) {
      if (b.work?.is === 'new') { // nothing to earn yet, so nothing to judge it by; but somebody has to be building it
        if (!b.employees.length) this.closeDown(b);
        continue;
      }
      // the last two farms and workshops are never given up: too much else takes them for granted
      if ((b.type !== 'farm' && b.type !== 'workshop') || this.world.byType[b.type].length <= 2) continue;
      // a place with an empty till that pays less than others in its trade is living on borrowed time
      const trade = this.world.byType[b.type];
      const usual = trade.reduce((s, x) => s + x.wage, 0) / trade.length;
      const sound = Math.min(1, b.cash / (b.slots * b.wage * 7)) * (b.wage / usual);
      b.strain = sound < 0.6 ? (b.strain ?? 0) + (0.6 - sound) * 2 : Math.max(0, (b.strain ?? 0) - 0.4);
      if (!b.employees.length ? r.chance(0.08) : b.strain > 8 && r.chance(0.06)) this.closeDown(b);
    }
    let workingAge = 0;
    for (const p of this.living) {
      const d = day - p.birthDay;
      if (d >= 16 * DAYS_PER_YEAR && d < 65 * DAYS_PER_YEAR) workingAge++;
    }
    for (const b of this.businesses) {
      // Shops, taverns and public services need hands in proportion to the people they serve. One more there serves nobody new, while
      // one more on a farm grows food. So a village keeps a single teacher or shopkeeper where a town keeps several.
      if (b.type === 'farm' || b.type === 'workshop') continue;
      const need = (JOB_SHARE.find((j) => j[0] === b.type)![1] * workingAge) / this.world.byType[b.type].length;
      if (!isPublic(b)) {
        b.slots = Math.min(b.slots, Math.max(1, Math.ceil(need))); // whoever is there stays until they leave
        continue;
      }
      b.slots = Math.round(need);
      if (this.treasury < publicBill * 5) b.wage = Math.max(6, b.wage * 0.97);
      else if (this.treasury > pop * 25) b.wage = Math.min(24, b.wage * 1.01);
    }

    // people
    let sick = 0;
    for (const p of this.living) {
      if (!p.alive) continue;
      this.dailyPerson(p, day);
      if (p.alive && p.sick) sick++;
    }

    // town
    clearNames(this);
    practise(this);
    tillage(this);
    if (this.outbreak && sick === 0) {
      this.note('outbreak_end', { s: this.outbreak.name, n: this.outbreak.cases, x: this.outbreak.deaths });
      if (this.obs.cases.length >= 20) this.obs.lastOutbreak = this.obs.cases;
      this.outbreak = null;
    } else if (!this.outbreak && r.chance((this.season === 3 ? 0.024 : 0.004) * this.params.contagion * this.squalor())) {
      this.startOutbreak();
    }
    let vacant = 0;
    for (const h of this.world.byType.house) if (!h.residents.length) vacant++;
    // strangers from beyond the known world; far fewer once there are neighbouring towns to come from
    if ((WORKS.need || vacant > 2) && r.chance((this.realm ? 0.012 : 0.1) * this.params.migration)) this.arrive();
    if (WORKS.build && WORKS.need) roofs(this);
    else if (vacant < 3) (WORKS.build ? commission : buildHouse)(this);
    dailyWorks(this);
    // in a place too small to have a town hall people ask each other for work
    if (WORKS.land && !this.world.byType.townhall.length) for (const p of this.living) {
      const a = this.age(p);
      if (p.alive && !p.away && !p.sick && p.jobId < 0 && a >= 16 && a < 65 && p.jailUntil <= this.tick) this.tryHire(p);
    }
    dailyTools(this);
    dailyWoods(this);
    dailyMills(this);
    dailyHerds(this);
    if (day % DAYS_PER_SEASON === DAYS_PER_SEASON - 1) this.holdFestival();
    if (day % 3 === 0) this.maybeFound();
    if (day >= this.nextElection) seat(this);
    else if (day % 6 === 0 && this.mayor >= 0 && !this.people[this.mayor].alive) {
      this.lastRuler = this.mayor;
      this.mayor = -1;
      seat(this);
    }
    dailyCreed(this);
    if (day % 6 === 2) applyLaws(this);
    if (day % 6 === 4) plots(this);
    this.weary *= 0.997;
    if (day % DAYS_PER_SEASON === 0) govern(this);
    if (day % DAYS_PER_SEASON === 6) assembly(this);
    unrest(this);
    // what the council does not need goes up the road as the province's tithe
    const surplus = this.treasury - pop * 20;
    if (surplus > 0) {
      this.treasury -= surplus * 0.15;
      // in a world of its own the surplus is spent at home, on roads and walls and wells
      if (this.realm) {
        this.craftFund += surplus * 0.1;
        this.farmFund += surplus * 0.05;
      }
    }
  }

  /** Below 1 when bread costs more than people are used to, a little above when it is cheap. */
  private dearth(): number {
    if (!this.links.given) return 1;
    const now = this.world.byType.market[0]?.priceFood ?? this.usualBread;
    return clamp((this.usualBread / now) ** 0.9, 0.35, 1.15);
  }

  /**
   * Drink. Loss and trouble push people towards it, so do friends who drink (Rosenquist et al. 2010), and temperament
   * decides who is at risk. Below a certain point the habit fades by itself; above it, it feeds itself, which is why the
   * same blow leaves one person as they were and changes another for years. Some climb out again.
   */
  private bottle(p: Person) {
    const r = this.rng;
    const d = p.drink;
    if (p.money < 2) {
      p.drink = d * 0.98;
    } else {
      let peers = 0;
      if (p.t.agree + p.t.extra > 0.6) for (const [id, l] of p.rels) if (l.aff > 0.5 && this.people[id].drinker && this.people[id].alive) peers++;
      // men take trouble to the bottle more often, in every culture asked (Wilsnack et al. 2009)
      const at = (0.35 + p.t.neuro * 0.8 + (1 - p.t.consc) * 0.8) * (!this.links.given ? 1 : p.sex === 'm' ? 1.12 : 0.88);
      const up = at * (0.009 * Math.max(0, p.ache * 1.5 - p.moodMod - 0.04) + 0.0009 * Math.min(3, peers)) + (d > 0.4 ? 0.017 : 0.004) * d * (1 - d * 0.6);
      p.drink = clamp01(d + up - 0.0085 * d);
      if (p.drinker) {
        const spent = Math.min(p.money, 1.4 * p.drink);
        const inn = this.world.byType.tavern[0];
        if (inn) { // a new town has none yet, and then nobody is paid
          p.money -= spent;
          inn.cash += spent;
        }
        const mate = p.partnerId >= 0 ? p.rels.get(p.partnerId) : undefined;
        const theirs = p.partnerId >= 0 ? this.people[p.partnerId].rels.get(p.id) : undefined;
        if (mate) mate.aff -= 0.002;
        if (theirs) theirs.aff -= 0.006 * p.drink;
      }
    }
    if (!p.drinker && p.drink > 0.5) {
      p.drinker = true;
      this.milestone(p, 'drinking');
    } else if (p.drinker && r.chance((0.0016 + p.t.consc * 0.0022) * (p.creed >= 0 ? 1.4 : 1))) {
      p.drink = 0.12;
      p.drinker = false;
      this.milestone(p, 'sober');
    } else if (p.drinker && p.drink < 0.3) {
      p.drinker = false;
      this.milestone(p, 'sober');
    }
  }

  /** Cold falls hardest on the very old, the very young, the ailing, and whoever cannot keep a warm house. */
  private chill(p: Person, age: number): number {
    if (this.season !== 3 || !this.links.given) return 1;
    const frail = (age > 60 ? 0.3 : age < 5 ? 0.25 : 0.05) + (1 - p.health) * 0.4 + (1 - p.comfort) * 0.25 + (p.homeId < 0 ? 0.6 : 0);
    return 1 + frail * shelter(this, p);
  }

  /** Sickness finds the hungry, the homeless and the crowded first. */
  private squalor(): number {
    let bad = 0;
    for (const p of this.living) if (p.starving || p.homeId < 0 || p.health < 0.6 || crowded(this, p)) bad++;
    return 0.8 + (bad / Math.max(1, this.living.length)) * 4;
  }

  /**
   * One person's day, in the order it is lived. The order matters twice over: each step may use what the one before it
   * changed, and all of them draw from the same stream of chance.
   */
  private dailyPerson(p: Person, day: number) {
    const ageDays = day - p.birthDay;
    const age = ageDays / DAYS_PER_YEAR;
    this.obs.exposure[Math.min(9, Math.floor(age / 10))] += 1 / DAYS_PER_YEAR;
    this.growUp(p, day, age, ageDays);
    if (!this.body(p, day, age, ageDays)) return;
    this.settleDown(p, day, age, ageDays);
    this.support(p, day, age, ageDays);
    this.childbearing(p, day, age, ageDays);
    if (!p.alive) return;
    if (p.partnerId >= 0 && p.id < p.partnerId) this.coupleDaily(p, this.people[p.partnerId], day);
    this.oldWars(p, day, age, ageDays);
    this.leaveNest(p, day, age, ageDays);
    this.lodge(p, day, age, ageDays);
    this.betterPay(p, day, age, ageDays);
    this.handOn(p, day, age, ageDays);
    if (this.giveUp(p, day, age, ageDays)) return;
    if ((p.id + day) % 8 === 0) this.tendRels(p, day);
  }

  /** Birthdays, and how character ripens. */
  private growUp(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    if (day % DAYS_PER_YEAR === 0) {
      p.incomeLast = p.incomeYear;
      p.incomeYear = 0;
      if (age >= 16) {
        // character ripens: calmer all through adult life, more dependable up to midlife, and each in their own way
        // (Bleidorn et al. 2022, a meta-analysis of long-running studies)
        ripen(p.t, 1, age < 50 ? 1 : 0);
        for (const k of ['open', 'consc', 'extra', 'agree', 'neuro'] as const) p.t[k] = clamp(p.t[k] + r.normal(0, age < 30 ? 0.025 : 0.014), 0.02, 0.98);
        yearEnd(this, p);
      }
    }
    if (ageDays === 5 * DAYS_PER_YEAR) this.milestone(p, 'school_start');
    else if (ageDays === 16 * DAYS_PER_YEAR) {
      this.milestone(p, 'adult');
      p.skill = 0.1 + p.edu * 0.35; // schooling is the head start
      p.root = p.v.slice(); // what they come of age believing stays with them, though it is still setting for a while
      setGoal(this, p);
    }
    else if (age >= 58 && p.jobId >= 0 && !p.owner) {
      // Nobody stops at a set age: three men in four over 65 were still at work in 1850 (Costa 1998). People stop when the
      // body will not do it any more, or when they have enough put by not to need it.
      const worn = 1 + 4 * Math.max(0, 0.8 - p.health) + 3 * Math.max(0, p.wear - 0.4);
      if (this.rng.chance((0.035 * worn * (p.money > this.median * 3 ? 2 : 1) * (age > 72 ? 2.5 : 1)) / DAYS_PER_YEAR)) this.leaveJob(p, 'retired');
    }

  }

  /** Hunger, illness, wear and death. False when they did not live through it. */
  private body(p: Person, day: number, age: number, ageDays: number): boolean {
    const r = this.rng;
    // body
    if (age < 12 && p.hunger < 0.25) p.early += 1 / DAYS_PER_YEAR; // a hungry childhood stays in the body
    if (p.hunger <= 0.03) {
      p.health -= 0.06;
      p.moodMod -= 0.05;
      if (!p.starving) {
        p.starving = true;
        this.milestone(p, 'starving');
        remember(this, p, 'hungry', -1, -1, 5);
      }
    } else {
      if (p.starving && p.hunger > 0.3) p.starving = false;
      if (!p.sick) p.health = Math.min(1, p.health + 0.02);
    }
    if (p.sick) {
      p.sick.days--;
      p.health -= p.sick.sev * 0.035 * (age > 60 ? 1.6 : age < 5 ? 1.3 : 1);
      if (p.sick.days <= 0 && p.health > 0) {
        this.milestone(p, 'recovered', { s: p.sick.name });
        p.immuneUntil = day + 60;
        p.sick = null;
      }
    }
    if (p.homeId < 0 && this.season === 3) p.health -= 0.01;
    if (p.health <= 0) {
      this.die(p, p.starving ? 'starvation' : p.sick ? p.sick.name : 'ill health');
      return false;
    }
    // Strain wears a body down whatever its source, and people to lean on take some of the weight (allostatic load,
    // McEwen 1998; stress buffering, Cohen & Wills 1985). Who is widowed, poor or alone is never asked.
    const strain = (0.9 * Math.max(0, 0.6 - p.hunger) + 1.3 * Math.max(0, 0.3 * p.ache - p.moodMod) + 0.5 * Math.max(0, 0.5 - p.social) + 0.3 * (1 - p.comfort) +
      (p.homeId < 0 ? 0.3 : 0) + (p.debt > 40 ? 0.15 : 0) + (p.drink > 0.5 ? 0.35 * p.drink : 0)) * (1.5 - 0.09 * (this.links.given ? Math.min(10, p.close) : 4));
    p.wear = clamp01(p.wear + (strain - p.wear) / (strain > p.wear ? 25 : 70));
    // the first year is the most dangerous until old age, the next few less so
    const small = (age < 1 ? 0.045 : age < 5 ? 0.009 : 0) * (age < 2 ? unprotected(this, p, ageDays) : 1);
    const hazard = ((small + 0.0001 * Math.exp(0.085 * age)) / DAYS_PER_YEAR) * (this.params.mortality / p.mods.longevity) * (1 + (1 - p.health) * 3) * Math.exp(2 * (p.wear - WEAR_PAR) + 0.6 * Math.min(1, p.early)) * this.chill(p, age);
    if (r.next() < hazard) {
      this.die(p, age > 62 ? 'old age' : age < 5 ? 'a fever' : r.chance(0.5) ? 'an accident' : 'a sudden illness');
      return false;
    }

    return true;
  }

  /** What fades overnight, what is learnt at home, and seeing to a roof. */
  private settleDown(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    p.moodMod *= 0.93;
    p.ache *= 0.987; // half gone in a little over a year
    if (age >= 16) this.bottle(p);
    if (age >= 10 && age < 18 && p.parents.length) {
      const elder = this.people[r.pick(p.parents)];
      if (elder.alive && elder.homeId === p.homeId) pickUp(this, p, elder, 0.012); // what they see done at home
    }
    p.rep *= 0.997; // the town forgets, slowly
    p.comfort = Math.max(0, p.comfort - 0.04);
    lifestyle(this, p);
    dailyDebt(this, p);
    if (age >= 20 && (p.id + day) % 12 === 0) maybeBuyHome(this, p);
    if (p.homeId < 0 && age >= 18 && (p.money > 20 || WORKS.need)) rehouse(this, p);

  }

  /** Relief from the town, and from grown children. */
  private support(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    // work status and welfare
    if (age >= 16 && p.jobId < 0) {
      if (age < 65) p.daysUnemployed++;
      const amt = this.params.welfare * (age >= 65 ? 1.5 : 1);
      if (amt > 0 && this.treasury >= amt) {
        this.treasury -= amt;
        p.money += amt;
        p.incomeYear += amt;
      }
    }

    if (age < 16 && this.params.welfare > 0) {
      const h = this.home(p);
      const amt = this.params.welfare * 0.3;
      if (h && this.treasury >= amt) {
        for (const id of h.residents) {
          const g = this.people[id];
          if (g.id !== p.id && day - g.birthDay >= 16 * DAYS_PER_YEAR) {
            g.money += amt;
            this.treasury -= amt;
            break;
          }
        }
      }
    }

    // the old go to their children before they go hungry
    if (age >= 58 && p.money < 12 && p.hunger < 0.6) {
      for (const id of p.children) {
        const c = this.people[id];
        if (!c.alive || c.away || c.money < 50 || this.age(c) < 18) continue;
        const q = Math.min(20, c.money * 0.15);
        c.money -= q;
        p.money += q;
        this.log(p, 'kept', { o: c.id, m: q });
        break;
      }
    }

  }

  /** Expecting, and hoping to be. */
  private childbearing(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    if (p.sex === 'f') p.nurse = nurses(this, p);
    // children
    if (p.pregnant > 0) {
      if (--p.pregnant === 0) this.birth(p);
    } else if (p.sex === 'f' && p.partnerId >= 0 && age >= 18 && age < 40 + hash2(p.key, 71) * 8 && day - p.lastBirth > 8) {
      const m = this.people[p.partnerId];
      // courting couples take chances too: many brides were expecting, and a few never got their wedding
      if (m.sex === 'm' && (m.homeId === p.homeId || !p.married) && (this.home(p)?.residents.length ?? 9) < 9) {
        let kids = 0;
        for (const id of p.children) if (this.people[id].alive) kids++;
        // a hungry body conceives less, and couples wait out years when bread is dear (Galloway 1988)
        // a child at the breast holds the next one off until it is weaned, in the second year or so; if it dies, nothing does
        const last = p.children.length ? this.people[p.children[p.children.length - 1]] : null;
        const nursing = last?.alive && day - p.lastBirth < weaning(p) ? 0.12 : 1;
        const ease = nursing * clamp((p.money + m.money) / 60, 0.4, 1) * clamp(0.3 + p.hunger, 0.3, 1) * this.dearth();
        if (kids < p.desiredKids && r.next() < (p.married ? 0.045 : 0.012) * this.params.fertility * p.mods.fertility * m.mods.fertility * ease) {
          p.pregnant = 36;
          this.log(p, 'pregnant', { o: m.id });
          this.log(m, 'expecting', { o: p.id });
        }
      }
    }

  }

  /** The wars they remember, and hear about. */
  private oldWars(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    // War is remembered by people, not by towns: those who lived through it, and those they tell. It thins out by half in
    // the telling and goes with the witnesses (communicative memory; distrust after Spain's civil war outlived them)
    if (ageDays === 12 * DAYS_PER_YEAR && p.parents.length) {
      const heard = new Map<number, number>();
      for (const id of p.parents) for (const [w, v] of this.people[id].alive ? this.people[id].old ?? [] : []) heard.set(w, (heard.get(w) ?? 0) + (v * 0.6) / p.parents.length);
      for (const [w, v] of heard) if (v > 0.05) {
        const e = (p.old ??= []).find((x) => x[0] === w);
        if (e) e[1] = Math.max(e[1], v);
        else p.old.push([w, v]);
      }
    }
    if (p.old && (p.id + day) % DAYS_PER_YEAR === 0) {
      for (const e of p.old) e[1] *= 0.965;
      p.old = p.old.filter((e) => e[1] > 0.05);
      if (!p.old.length) delete p.old;
    }

  }

  /** Children without a home, and children leaving one. */
  private leaveNest(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    // however it came about, no child is left to keep house alone for long
    if (age < 16) {
      const h = this.home(p);
      if (h ? !h.residents.some((id) => this.age(this.people[id]) >= 18) : !this.kept(p)) this.findGuardian(p, h);
    }

    // leaving the nest
    // for most that means service: some years under the roof of whoever they work for, between childhood and marriage
    // (life-cycle servants, Laslett 1977, who put it at up to two in five of the young)
    if (age >= 15 && age < 26 && p.partnerId < 0 && p.jobId >= 0 && r.chance(0.008)) {
      const boss = this.world.buildings[p.jobId].ownerId;
      const h = this.home(p);
      const to = boss >= 0 && boss !== p.id && !p.parents.includes(boss) ? this.home(this.people[boss]) : null;
      if (to && h && h !== to && h.residents.length > 3 && to.residents.length < 7 && (p.rels.get(boss)?.aff ?? 0.1) >= 0) {
        this.setHome(p, to);
        this.milestone(p, 'service', { o: boss });
      }
    }
    if (age >= 23 && !p.married && p.jobId >= 0 && p.money > 150 && r.chance(0.002)) {
      const h = this.home(p);
      if (h && h.residents.some((id) => p.parents.includes(id))) {
        const v = this.vacantHouse();
        if (v) {
          const fee = Math.min(30, p.money);
          p.money -= fee;
          this.treasury += fee;
          this.setHome(p, v);
          this.milestone(p, 'moved', { b: v.id });
        }
      }
    }

  }

  /** Finding company to live with. */
  private lodge(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    // Few live alone where a house is dear to keep. The old go to family, the young and unmarried lodge with kin,
    // with whoever they work for, or with a friend (servants and lodgers in the old household lists, Laslett 1972).
    if (age >= 17 && p.partnerId < 0 && (p.id + day) % 6 === 0 && r.chance(age >= 62 || age < 32 || p.money < 50 ? 0.35 : 0.15)) {
      const h = this.home(p);
      if (!h || (h.residents.length === 1 && h.landlord !== p.id)) {
        const boss = p.jobId >= 0 ? this.world.buildings[p.jobId].ownerId : -1;
        const friends = [...p.rels].filter(([, l]) => l.aff > 0.45).sort((x, y) => y[1].aff - x[1].aff).slice(0, 5).map(([id]) => id);
        for (const id of [...p.children, ...p.parents, ...p.parents.flatMap((q) => this.people[q].children), ...(boss >= 0 ? [boss] : []), ...friends]) {
          const k = this.people[id];
          if (id === p.id || !k.alive || k.away || k.homeId < 0 || k.homeId === p.homeId || this.age(k) < 18) continue;
          if (this.world.buildings[k.homeId].residents.length > 5 || (p.rels.get(id)?.aff ?? 0) < 0) continue;
          this.setHome(p, this.world.buildings[k.homeId]);
          this.milestone(p, 'moved_in', { o: id });
          break;
        }
        // nobody to turn to yet: a bed in the house of someone who has room and can use the rent
        const now = this.home(p);
        if (age < 40 && (!now || now.residents.length === 1)) for (let i = 0; i < 4; i++) {
          const k = r.pick(this.living);
          if (!k.alive || k === p || k.away || k.homeId < 0 || this.age(k) < 30 || (p.rels.get(k.id)?.aff ?? 0) < 0 || (k.rels.get(p.id)?.aff ?? 0) < 0) continue;
          const kh = this.world.buildings[k.homeId];
          if (kh === now || kh.residents.length > 4) continue;
          this.setHome(p, kh);
          this.milestone(p, 'lodger', { o: k.id });
          break;
        }
      }
    }

  }

  /** Changing employer. */
  private betterPay(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    // people move to better pay when they hear of it, which is what drains a badly run place of its hands
    if (p.jobId >= 0 && !p.owner && age < 62 && (p.id * 5 + day) % 8 === 0) {
      const now = this.world.buildings[p.jobId];
      const to = this.businesses.find((b) => b.employees.length < b.slots && b.wage > now.wage * 1.2 && !isPublic(b) && b.cash > b.wage * (b.employees.length + 1) * 3);
      if (to && r.chance(0.4)) {
        this.leaveJob(p, 'quit');
        this.hire(p, to);
      }
    }

  }

  /** Giving to the next generation while alive. */
  private handOn(p: Person, day: number, age: number, ageDays: number): void {
    const r = this.rng;
    // past their working years, people with plenty start handing it on
    if (age >= 63 && p.money > 150 && (p.id + day) % 24 === 0) {
      const heirs = p.children.map((id) => this.people[id]).filter((c) => c.alive && !c.away && this.age(c) >= 18 && (p.rels.get(c.id)?.aff ?? 0.3) > 0);
      const sum = heirs.length ? Math.floor(p.money * 0.06) : 0;
      for (const c of heirs) {
        p.money -= sum / heirs.length;
        c.money += sum / heirs.length;
        this.log(c, 'from_parent', { o: p.id, m: sum / heirs.length });
      }
    }

  }

  /** Leaving for good. True when they went. */
  private giveUp(p: Person, day: number, age: number, ageDays: number): boolean {
    const r = this.rng;
    // giving up on the town
    // out of work and miserable, or simply convinced this town will never be fair to them
    const fedUp = (p.daysUnemployed > 40 && p.mood < 0.4 && r.chance(0.02 * this.params.migration)) || (p.faith < 0.15 && r.chance(0.004 * this.params.migration));
    if (age >= 18 && age < 60 && p.partnerId < 0 && fedUp) {
      const minors = p.children.some((id) => this.people[id].alive && this.age(this.people[id]) < 18);
      if (!minors && !p.away && p.jailUntil < this.tick) {
        if (this.realm) this.realm.leaveFor(this, p);
        else this.depart(p);
        return true;
      }
    }
    return false;
  }

  private coupleDaily(a: Person, b: Person, day: number) {
    const r = this.rng;
    const ra = this.rel(a, b.id);
    const rb = this.rel(b, a.id);
    if (!a.married) {
      if (ra.aff < 0.05 || rb.aff < 0.05 || r.chance(0.004)) return this.breakup(a, b, 'breakup');
      const due = a.pregnant > 0 || b.pregnant > 0; // a child on the way settles the matter for most
      if ((day - a.since >= 12 && ra.aff > 0.5 && rb.aff > 0.5 && r.chance(0.08 * this.dearth())) || (due && ra.aff > 0.2 && rb.aff > 0.2 && r.chance(0.1))) this.marry(a, b);
    } else {
      // people who watched their parents part give up on a marriage sooner (Amato & DeBoer 2001: about twice the odds)
      // while years, a house and small children put into it hold two people together through bad spells (Rusbult 1980)
      const small = a.children.some((id) => b.children.includes(id) && this.people[id].alive && this.age(this.people[id]) < 6);
      const give = (a.broken ? 0.06 : 0) + (b.broken ? 0.06 : 0) - (this.links.given ? Math.min(0.4, ((day - a.since) / DAYS_PER_YEAR) * 0.028) : 0.12) - (small ? 0.08 : 0);
      if (!((ra.aff < give - 0.15 && rb.aff < 0.15 + give) || (rb.aff < give - 0.15 && ra.aff < 0.15 + give))) return;
      this.breakup(a, b, 'divorced');
    }
  }

  startDating(a: Person, b: Person) {
    a.partnerId = b.id;
    b.partnerId = a.id;
    a.married = b.married = false;
    a.since = b.since = this.day;
    a.moodMod += 0.2;
    b.moodMod += 0.2;
    this.milestone(a, 'dating', { o: b.id });
    this.milestone(b, 'dating', { o: a.id });
    this.emit(a, 'love');
  }

  private marry(a: Person, b: Person) {
    for (const p of [a, b]) {
      if (!p.everMarried) this.obs.marriageAges.push(this.age(p));
      p.everMarried = true;
    }
    a.married = b.married = true;
    a.since = b.since = this.day;
    a.moodMod += 0.3;
    b.moodMod += 0.3;
    this.totals.marriages++;
    this.milestone(a, 'married', { o: b.id });
    this.milestone(b, 'married', { o: a.id });
    remember(this, a, 'married', b.id, 1, 8);
    remember(this, b, 'married', a.id, 1, 8);
    this.note('wedding', { o: a.id, x: b.id });
    // share a roof
    const head = (p: Person) => {
      const h = this.home(p);
      return !!h && h.residents.every((id) => id === p.id || this.people[id].parents.includes(p.id));
    };
    const ha = this.home(a);
    const hb = this.home(b);
    // parents set a couple up with what they can spare
    for (const c of [a, b]) for (const id of c.parents) {
      const g = this.people[id];
      if (!g.alive || g.away || g.money < 100) continue;
      const sum = Math.floor(WORKS.spare ? spare(this, g, 1) : g.money * 0.12);
      if (WORKS.spare && sum < 1) continue;
      g.money -= sum;
      c.money += sum;
      this.log(c, 'from_parent', { o: id, m: sum });
    }
    let target: Building | null = null;
    // one child often stays on in a house the family owns, spouse and all
    const stay = [a, b].find((c) => {
      const h = this.home(c);
      return h && h.landlord >= 0 && c.parents.includes(h.landlord) && h.residents.includes(h.landlord) && h.residents.length <= 5 && (c.rels.get(h.landlord)?.aff ?? 0) > 0.2;
    });
    if (stay && this.rng.chance(0.6)) target = this.home(stay);
    else if (head(a)) target = ha;
    else if (head(b)) target = hb;
    else target = this.vacantHouse() ?? (ha && hb ? (ha.residents.length <= hb.residents.length ? ha : hb) : ha ?? hb);
    if (!target) return;
    for (const p of [a, b]) if (p.homeId !== target.id) this.moveWithKids(p, target);
  }

  private moveWithKids(p: Person, target: Building) {
    const from = p.homeId;
    for (const id of p.children) {
      const k = this.people[id];
      if (k.alive && k.homeId === from && from >= 0 && this.age(k) < 18) this.setHome(k, target);
    }
    this.setHome(p, target);
    this.milestone(p, 'moved', { b: target.id });
  }

  breakup(a: Person, b: Person, code: string) {
    const wasMarried = a.married;
    for (const [p, o] of [[a, b], [b, a]] as const) {
      p.partnerId = -1;
      p.married = false;
      p.moodMod -= 0.25;
      const rl = this.rel(p, o.id);
      rl.rom = 0;
      rl.aff = Math.max(-1, rl.aff - 0.2);
      this.milestone(p, code, { o: o.id });
      remember(this, p, 'breakup', o.id, -0.9, wasMarried ? 7 : 4);
    }
    if (wasMarried) {
      this.totals.divorces++;
      this.note('divorce', { o: a.id, x: b.id });
      for (const id of a.children) if (b.children.includes(id) && this.people[id].alive && this.age(this.people[id]) < 16) this.people[id].broken = true;
      if (a.homeId === b.homeId && a.homeId >= 0) {
        const mover = this.rng.chance(0.5) ? a : b;
        let dest = this.vacantHouse();
        if (!dest) for (const pid of mover.parents) if (this.people[pid].alive && this.people[pid].homeId >= 0) dest = this.home(this.people[pid]);
        if (dest) {
          this.setHome(mover, dest);
          this.milestone(mover, 'moved', { b: dest.id });
        }
      }
    }
  }

  /**
   * Some children are named for someone in the family. Most get a name their parents have heard around them, which on its
   * own is enough to make fashions: a few names everywhere, most of them rare, and nobody deciding it (Hahn & Bentley 2003).
   */
  private christen(baby: Person, parents: Person[]): Person | null {
    const r = this.rng;
    const taken = new Set(parents.flatMap((q) => q.children.map((id) => this.people[id])).filter((c) => c !== baby && c.alive).map((c) => c.first));
    const roll = r.next();
    if (roll < 0.28) {
      const kin = parents.flatMap((q) => [q, ...q.parents.map((id) => this.people[id])]).filter((k) => k.sex === baby.sex && !taken.has(k.first));
      if (kin.length) {
        const k = r.pick(kin);
        baby.first = k.first;
        return k;
      }
    } else if (roll < 0.94) {
      for (let i = 0; i < 6; i++) {
        const o = r.pick(this.living);
        if (o === baby || !o.alive || o.sex !== baby.sex || taken.has(o.first)) continue;
        baby.first = o.first;
        break;
      }
    }
    return null;
  }

  private birth(mother: Person) {
    const father = mother.partnerId >= 0 ? this.people[mother.partnerId] : undefined;
    const last = father && mother.id % 2 === 0 ? father.last : mother.last;
    const baby = this.newPerson(0, undefined, last, mother, father);
    baby.hunger = baby.energy = baby.social = baby.fun = 1;
    baby.health = 1;
    this.settle(baby, this.home(mother));
    mother.lastBirth = this.day;
    this.obs.birthAges.push(this.age(mother));
    const parents = father ? [mother, father] : [mother];
    const after = this.christen(baby, parents);
    for (const par of parents) {
      par.moodMod += 0.25;
      this.milestone(par, 'child', { o: baby.id });
      remember(this, par, 'child', baby.id, 1, 8);
      this.bond(baby, par, 0.8);
      for (const sid of par.children) {
        const s = this.people[sid];
        if (s.id !== baby.id && s.alive && !s.rels.has(baby.id)) this.bond(baby, s, 0.5);
      }
    }
    this.milestone(baby, 'born', { o: mother.id, x: father ? father.id : undefined });
    if (after) this.milestone(baby, 'named_for', { o: after.id });
    this.living.push(baby);
    this.birthsToday++;
    this.totals.births++;
    this.note('birth', { o: baby.id, x: mother.id });
    this.emit(mother, 'baby');
    if (CARE.birth && this.rng.chance(childbed(mother) * this.params.mortality)) this.die(mother, 'childbirth');
  }

  unplug(p: Person, heir: Person | null = null) {
    p.turn = undefined;
    p.alive = false;
    p.endDay = this.day;
    leaveBuilding(this, p);
    this.leaveJob(p, 'left_job', heir);
    this.setHome(p, null);
    passOnProperty(this, p, heir);
    if (p.debt > 0) {
      // the lenders are paid out of the estate before anyone else
      const pay = Math.min(p.debt, p.money);
      p.money -= pay;
      this.bank += pay;
      p.debt = 0;
    }
  }

  die(p: Person, cause: string) {
    const age = Math.floor(this.age(p));
    const home = this.home(p);
    const partner = p.partnerId >= 0 ? this.people[p.partnerId] : null;
    this.milestone(p, 'died', { s: cause, n: age });
    this.obs.deaths[Math.min(9, Math.floor(age / 10))]++;
    this.unplug(p, heirOf(this, p));
    p.gone = 'dead';
    p.cause = cause;
    this.deathsToday++;
    this.totals.deaths++;
    if (this.outbreak && p.sick) this.outbreak.deaths++;
    this.note('death', { o: p.id, s: cause, n: age });
    if (partner) {
      partner.partnerId = -1;
      partner.married = false;
      partner.moodMod -= 0.35;
      partner.ache = Math.min(0.3, partner.ache + 0.12 * clamp(0.4 + (partner.rels.get(p.id)?.aff ?? 0.5), 0.2, 1.3));
      this.milestone(partner, 'widowed', { o: p.id });
      remember(this, partner, 'loss', p.id, -1, 9);
    }
    const kids = p.children.map((id) => this.people[id]).filter((k) => k.alive);
    if (p.beasts) bequeath(this, p, heirOf(this, p) ?? kids[0] ?? null);
    for (const k of kids) {
      k.moodMod -= 0.3;
      this.milestone(k, 'parent_died', { o: p.id });
      remember(this, k, 'loss', p.id, -1, 7);
    }
    for (const pid of p.parents) {
      const par = this.people[pid];
      if (par.alive) {
        par.moodMod -= 0.4;
        par.ache = Math.min(0.3, par.ache + 0.12);
        this.milestone(par, 'child_died', { o: p.id });
        remember(this, par, 'loss', p.id, -1, 10);
      }
    }
    for (const [oid, rl] of p.rels) {
      if (!rl.friend) continue;
      const o = this.people[oid];
      if (o.alive) {
        o.moodMod -= 0.12;
        this.log(o, 'friend_died', { o: p.id });
        remember(this, o, 'loss', p.id, -0.8, 4);
      }
    }
    // the council's share of large estates depends on who governs
    if (p.money > 1000) {
      const due = (p.money - 1000) * this.platform * 0.5;
      p.money -= due;
      this.treasury += due;
    }
    // inheritance
    const heirs = partner && partner.alive ? [partner] : kids;
    if (heirs.length && p.money > 0) {
      const share = p.money / heirs.length;
      for (const h of heirs) {
        h.money += share;
        if (share >= 20) this.milestone(h, 'inherit', { o: p.id, n: share });
      }
    } else this.treasury += p.money;
    p.money = 0;
    // children left without a living parent at home need a guardian
    for (const k of kids) {
      if (this.age(k) >= 16) continue;
      const cared = k.parents.some((pid) => this.people[pid].alive && this.people[pid].homeId === k.homeId && k.homeId >= 0);
      if (!cared && !this.kept(k)) this.findGuardian(k, home);
    }
  }

  /** A family that has lost its roof, or has yet to find one, is still a family: nobody takes a child from a parent who is there. */
  private kept(child: Person): boolean {
    return WORKS.need && child.parents.some((id) => {
      const q = this.people[id];
      return q.alive && !q.away && q.homeId === child.homeId && q.jailUntil <= this.tick;
    });
  }

  private findGuardian(child: Person, oldHome: Building | null) {
    // an adult still living in the same house will do
    if (oldHome && oldHome.residents.some((id) => id !== child.id && this.age(this.people[id]) >= 18)) {
      if (child.homeId !== oldHome.id) this.setHome(child, oldHome);
      return;
    }
    let guardian: Person | null = null;
    for (const pid of child.parents) {
      const par = this.people[pid];
      if (par.alive && par.homeId >= 0) guardian = par;
      for (const gid of par.parents) if (this.people[gid].alive && this.people[gid].homeId >= 0) guardian = guardian ?? this.people[gid];
      for (const sid of par.children) {
        const s = this.people[sid];
        if (s.alive && s.id !== child.id && this.age(s) >= 18 && s.homeId >= 0) guardian = guardian ?? s;
      }
    }
    if (!guardian) {
      let best = -1;
      for (let i = 0; i < 14; i++) {
        const c = this.rng.pick(this.living);
        if (!c.alive || c.homeId < 0 || this.age(c) < 22 || this.age(c) > 60) continue;
        const score = c.t.agree + (c.married ? 0.3 : 0) - this.home(c)!.residents.length * 0.1;
        if (score > best) {
          best = score;
          guardian = c;
        }
      }
    }
    if (!guardian) return;
    this.setHome(child, this.home(guardian));
    this.bond(child, guardian, Math.max(0.4, this.rel(child, guardian.id).aff));
    this.milestone(child, 'adopted', { o: guardian.id });
    this.milestone(guardian, 'guardian', { o: child.id });
  }

  depart(p: Person) {
    this.milestone(p, 'left');
    this.unplug(p);
    p.gone = 'left';
    p.cause = 'left town';
    this.totals.departures++;
    this.note('departure', { o: p.id });
  }

  private arrive() {
    const v = this.vacantHouse();
    if (!v && (!WORKS.need || this.world.full)) return; // no house to be had, and no ground to put one on
    const k = this.rng.next();
    const group = this.household(k < 0.4 ? 0.3 : k < 0.9 ? 0.6 : 0.8, v);
    for (const p of group) {
      this.milestone(p, 'arrived');
      this.living.push(p);
      if (this.age(p) >= 16) setGoal(this, p, true);
    }
    this.totals.arrivals += group.length;
    this.note('arrival', { o: group[0].id, n: group.length });
  }

  private tendRels(p: Person, day: number) {
    // Time and care are finite, and each person has their own share of them. Faces change, the shape of the circle does
    // not (Saramaki et al. 2014): when someone new moves closer, somebody else slips, the lukewarm ones first.
    let load = 0;
    p.close = 0;
    for (const [oid, rl] of p.rels) if (rl.aff > 0.25 && this.people[oid].alive) {
      load += rl.aff - 0.25;
      if (rl.aff > 0.6) p.close++;
    }
    // The circle grows into the twenties and narrows after: with less time ahead people let acquaintances go and keep
    // the few who matter (socioemotional selectivity, Carstensen; English & Carstensen 2014)
    const age = this.age(p);
    const old = this.links.given ? clamp((age - 28) / 50, 0, 1) : 0.3;
    const over = clamp(load / ((3.6 + p.t.extra * 3.4) * (1.2 - 0.4 * old)) - 1, 0, 1);
    for (const [oid, rl] of p.rels) {
      const o = this.people[oid];
      const kin = p.partnerId === oid || p.parents.includes(oid) || o.parents.includes(p.id);
      // Of nineteen neighbours one farmer had help from, thirteen were paid back some other way: a tool lent, a load carted (Wilson 2023).
      // Half of what is owed is settled like that in two years (the two years are a guess).
      if (rl.owe) rl.owe *= 0.944;
      if (!o.alive) {
        if (!kin) p.rels.delete(oid);
        continue;
      }
      const gap = day - rl.last;
      // closeness needs upkeep, and nobody has time for everyone: this is what limits how many
      // close friends a person can keep, rather than any fixed cap
      if (!kin && rl.aff > 0) rl.aff *= 0.97 - over * 0.22 * (1.25 - rl.aff) - (rl.aff < 0.45 ? 0.03 * old : 0);
      // ill feeling that nobody feeds goes stale, sooner than warmth does (fading affect: Walker, Skowronski & Thompson 2003)
      if (rl.aff < 0 && !holds(p, 'grudge', oid)) rl.aff *= 0.98;
      if (gap > 14 && !kin) {
        rl.aff *= 0.95;
        rl.rom *= 0.85;
        if (rl.friend && rl.aff < 0.25) {
          rl.friend = false;
          this.log(p, 'drifted', { o: oid });
        }
        if (rl.rival && rl.aff > -0.2) rl.rival = false;
        if (gap > 60 && Math.abs(rl.aff) < 0.08) p.rels.delete(oid);
      }
    }
  }

  // ---------------------------------------------------------------- health
  infect(p: Person, name: string, sev: number, by = -1): boolean {
    if (!p.alive || p.sick || p.immuneUntil > this.day) return false;
    // every illness survived leaves some protection against the next, so it is the young who catch everything
    p.caught ??= this.age(p) * 0.09;
    if (this.rng.next() > 1 / (1 + p.caught * 0.6)) return false;
    p.caught++;
    if (this.rng.next() > 1 / p.mods.immunity) return false;
    // people differ enormously in how much they pass an illness on (Lloyd-Smith et al. 2005)
    p.sick = { name, sev: clamp(sev * this.rng.range(0.6, 1.4), 0.1, 1), days: this.rng.int(5, 12), shed: Math.exp(this.rng.normal(-0.6, 1.1)) };
    this.milestone(p, 'sick', { s: name });
    this.obs.cases.push({ id: p.id, by });
    if (this.outbreak) this.outbreak.cases++;
    return true;
  }

  /** An illness carried in from another town. */
  catchFrom(p: Person, name: string, sev: number, town: string) {
    if (p.sick || p.immuneUntil > this.day) return;
    if (!this.outbreak) {
      this.outbreak = { name, start: this.day, cases: 0, deaths: 0 };
      this.obs.cases = [];
      this.note('outbreak_from', { s: name + '|' + town });
    }
    this.infect(p, name, sev);
  }
  // ---------------------------------------------------------------- journeys
  /** Called away, or leaving for good: what they carry for others is set down first, wood for a hearth and the neighbours' sacks from the mill. */
  setDown(p: Person) {
    if (p.act.kind === 'wood' && p.act.load) unload(this, p);
    if (p.act.kind === 'grind') handBack(this, p);
  }
  sendAway(p: Person, party: number) {
    this.setDown(p);
    leaveBuilding(this, p);
    p.away = party;
    p.act = { kind: 'away', dest: p.act.dest, arrived: false, start: this.tick, until: Infinity, dur: 0, with: -1 };
  }
  bringHome(p: Person) {
    p.away = 0;
    const where = this.home(p) ?? this.world.byType.park[0] ?? this.world.byType.plaza[0];
    p.x = where.doorX;
    p.y = where.doorY;
    p.act = { kind: 'home', dest: where.id, arrived: true, start: this.tick, until: this.tick + 6, dur: 6, with: -1 };
    p.hunger = Math.max(p.hunger, 0.5);
    enterBuilding(this, p, where);
    p.prx = p.rx;
    p.pry = p.ry;
  }

  // ---------------------------------------------------------------- the observer's hand
  startOutbreak(byHand = false) {
    const name = this.rng.pick(ILLNESSES);
    const sev = this.rng.range(0.3, byHand ? 0.9 : 0.7);
    this.outbreak = { name, start: this.day, cases: 0, deaths: 0 };
    this.obs.cases = [];
    const n = Math.max(2, Math.round(this.living.length * (byHand ? 0.04 : 0.012)));
    for (let i = 0; i < n * 3 && this.outbreak.cases < n; i++) this.infect(byHand ? this.rng.pick(this.living) : firstIll(this), name, sev);
    this.note('outbreak', { s: name, n: byHand ? 1 : 0 });
  }
  holdFestival() {
    this.festivalDay = this.day;
    this.note('festival', { n: this.season });
  }
  windfall(amount: number) {
    for (const p of this.living) if (p.alive && this.age(p) >= 16) p.money += amount;
    this.note('windfall', { n: amount });
  }
  famine(days: number) {
    this.famineDays = days;
    this.seasonMult = SEASON_YIELD[this.season] * this.params.harvest * this.land * 0.15;
    this.note('famine', { n: days });
  }
  introduceTrait(def: Omit<TraitDef, 'id' | 'introducedDay'>, share: number): TraitDef {
    const t: TraitDef = { ...def, id: `t${this.traits.length + 1}`, introducedDay: this.day };
    this.traits.push(t);
    let n = 0;
    for (const p of this.living) {
      if (p.alive && this.rng.chance(share)) {
        p.custom.push(t.id);
        this.refreshMods(p);
        this.milestone(p, 'trait', { s: t.name });
        n++;
      }
    }
    this.note('trait', { s: t.name, n });
    return t;
  }
  toggleTrait(p: Person, id: string) {
    const i = p.custom.indexOf(id);
    if (i >= 0) p.custom.splice(i, 1);
    else {
      p.custom.push(id);
      const def = this.traits.find((t) => t.id === id);
      if (def) this.milestone(p, 'trait', { s: def.name });
    }
    this.refreshMods(p);
  }
  gift(p: Person, amount: number) {
    p.money += amount;
    p.moodMod += 0.15;
    this.milestone(p, 'gift', { n: amount });
    remember(this, p, 'gift', -1, 0.9, 5);
  }
  sicken(p: Person) {
    const immune = p.immuneUntil;
    p.immuneUntil = -1;
    const name = this.outbreak?.name ?? this.rng.pick(ILLNESSES);
    if (!this.infect(p, name, 0.6)) p.immuneUntil = immune;
  }
  heal(p: Person) {
    if (p.sick) {
      this.milestone(p, 'recovered', { s: p.sick.name });
      p.sick = null;
    }
    p.health = 1;
    p.hunger = Math.max(p.hunger, 0.8);
    p.starving = false;
  }

  // ---------------------------------------------------------------- statistics
  private sample() {
    const L = this.living.filter((p) => p.alive);
    const n = L.length || 1;
    let mood = 0, wealth = 0, sick = 0, emp = 0, work = 0, adults = 0, married = 0, friends = 0, faith = 0;
    const money: number[] = [];
    const tr: Record<string, number> = {};
    for (const t of this.traits) tr[t.id] = 0;
    for (const p of L) {
      const age = this.age(p);
      mood += p.mood;
      if (p.sick) sick++;
      if (age >= 16) {
        adults++;
        faith += p.faith;
        wealth += p.money;
        money.push(p.money);
        if (p.married) married++;
        if (age < 65) {
          work++;
          if (p.jobId >= 0) emp++;
        }
      }
      for (const rl of p.rels.values()) if (rl.friend) friends++;
      for (const id of p.custom) tr[id] = (tr[id] ?? 0) + 1;
    }
    for (const k in tr) tr[k] /= n;
    money.sort((a, b) => a - b);
    let cum = 0, weighted = 0;
    for (let i = 0; i < money.length; i++) {
      cum += money[i];
      weighted += (i + 1) * money[i];
    }
    const gini = cum > 0 ? (2 * weighted) / (money.length * cum) - (money.length + 1) / money.length : 0;
    let price = 0;
    const markets = this.world.byType.market;
    for (const m of markets) price += m.priceFood;
    const last = this.history[this.history.length - 1];
    const s: Sample = {
      day: this.day,
      pop: L.length,
      mood: mood / n,
      employed: work ? emp / work : 0,
      wealth: adults ? wealth / adults : 0,
      gini: clamp01(gini),
      foodPrice: markets.length ? price / markets.length : 0,
      sick,
      births: this.birthsToday,
      deaths: this.deathsToday,
      married: adults ? married / adults : 0,
      friendships: friends / 2 / n,
      faith: adults ? faith / adults : 0.6,
      creed: creedShares(this)[0]?.share ?? 0,
      traits: tr,
      houses: this.world.byType.house.length,
      empty: 0,
      sites: 0,
      ruins: 0,
    };
    for (const h of this.world.byType.house) if (!h.residents.length) s.empty!++;
    for (const b of this.world.buildings) if (b.work?.is === 'new') s.sites!++; else if (b.ruin && !b.gone) s.ruins!++;
    if (last && this.day % this.sampleStride !== 0) {
      // between kept samples, fold counts into the pending one
      last.births += s.births;
      last.deaths += s.deaths;
      return;
    }
    this.history.push(s);
    if (this.history.length > 1600) {
      const kept: Sample[] = [];
      for (let i = 0; i < this.history.length; i += 2) {
        const a = this.history[i];
        const b = this.history[i + 1];
        if (b) {
          a.births += b.births;
          a.deaths += b.deaths;
        }
        kept.push(a);
      }
      this.history = kept;
      this.sampleStride *= 2;
    }
  }
}

// The wider world: several towns, each simulated person by person, on one island.
//
// Nothing here is a stand-in for people. A caravan is a named merchant risking their own savings;
// migrants are a real household that sells up and goes; an army is made of particular men and women
// who leave their jobs, and the ones who do not come back are mourned by the families they had.
import { pickUp } from './arts.ts';
import { RNG, clamp, clamp01, hashSeed } from './rng.ts';
import { Region, TRAVEL_PER_DAY, type Route } from './region.ts';
import { FOOD_PAR, GOODS_PAR, Simulation } from './sim.ts';
import { TOWN_NAMES } from './names.ts';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, TICKS_PER_DAY, type Building, type Creed, type Depot, type Elsewhere, type Person, type TraitDef } from './types.ts';
import { remember, setGoal } from './psyche.ts';
import { creedShares, witness } from './creed.ts';
import { AXES, FORCE, OWN, RULE, SHARE, allLinks, hawk as warlike, near, type Links } from './culture.ts';
import { chooseCharter, install, seat, under } from './law.ts';
import { spread, townMedian } from './polity.ts';
import { worth } from './economy.ts';
import { KINDS, WORKS, ownHouse, roomIn } from './works.ts';
import { together } from './hands.ts';
import { needed } from './care.ts';
import { MENDED } from './mended.ts';
import { CALL, answer } from './call.ts';
import { BACK, TOOLS, askCart, cartAt, hire, leaveCart, lend, roadWear } from './tools.ts';
import { recall, stepWays, tread } from './ways.ts';
import { nailsIn, pack, rust, unload } from './iron.ts';
import { arrived, harness, shareOut } from './herds.ts';
import { afloat, back, castOff, dailyBoats, embark, fare, moor, passage, sail, venture, waterway, type Venture } from './boats.ts';

export interface Party {
  id: number;
  kind: 'caravan' | 'aid' | 'migrants' | 'settlers' | 'army';
  from: number; // town index
  to: number; // town index, or a site index for settlers
  start: number; // tick
  end: number;
  back: boolean; // on the way home
  people: Elsewhere[]; // townsfolk travelling, who will return
  group: Person[]; // people moving for good
  news?: { f: number; g: number; day: number }; // prices where they set out from, as they were that day
  food: number;
  goods: number;
  coin: number;
  war: number;
  cart?: { b: number; life: number; team?: number; of?: number }; // whose cart it is, and what will be left of it when it is home again; the animals before it, and whose they are
  tools?: number; // sets of tools that settlers have with them, and the share of them with hardened edges
  keen?: number;
  boat?: { b: number; life: number }; // whose boat they are in, by its owner's place (-1 for nobody's in particular), and what is left of it
  sea?: Route; // the way they take over water; they are on no road then
  way?: Route; // the way over land they set out on, while ways change (ways.ts)
  iron?: number; // kilos of bar iron they carry (iron.ts)
}
export interface Tie {
  v: number; // -100 (hatred) .. 100 (friendship)
  trade: number; // recent value of goods exchanged, fading
  allied: boolean;
  truce: number; // day until which neither will attack
  sore: number; // grievances piling up since they last fell out in the open
  kin: number; // how many people in one town came from the other
}
export interface War {
  id: number;
  a: number; // the town that marched first
  b: number;
  start: number;
  end: number; // day, or -1 while it lasts
  why: string;
  score: number; // positive when a is winning
  battles: { day: number; at: number; attacker: number; won: boolean; fell: number; slain: number }[];
  lostA: number;
  lostB: number;
  outcome: string;
  last: number; // day of the last move
  heat?: number; // 0..1: how much of itself each side is putting into it, from a raid to everyone who can stand
}
export interface RealmEvent {
  t: number;
  c: string;
  a: number;
  b?: number;
  n?: number;
  m?: number;
  s?: string;
  p?: Elsewhere;
  q?: Elsewhere; // whoever it was done to
}
export interface Stats {
  pop: number; able: number; wage: number; vac: number; employed: number; price: number; goods: number; sick: number;
  faith: number; hungry: number; vacant: number; power: number; food: number; hawk: number;
}
export interface RealmOptions {
  seed: string;
  towns: number;
  population: number; // per town
}

/** What someone holds against a town because of a war, 0 to 1. */
export const oldWound = (p: Person, town: number) => p.old?.find((e) => e[0] === town)?.[1] ?? 0;

export class Realm {
  seedText: string;
  opts: RealmOptions;
  rng: RNG;
  region: Region;
  towns: Simulation[] = [];
  site: number[] = []; // site of each town
  lord: number[] = []; // overlord town, or -1
  ruined: boolean[] = [];
  creeds: Creed[] = [];
  traits: TraitDef[] = [];
  links: Links = allLinks();
  parties: Party[] = [];
  ties = new Map<number, Tie>();
  heard = new Map<number, { f: number; g: number; day: number }>(); // town * 64 + other: the last news of prices there
  wars: War[] = [];
  chronicle: RealmEvent[] = [];
  stats: Stats[] = [];
  /** Weather over the island: a few broad waves whose heights are drawn afresh each spring, so neighbours share a good or bad year. */
  sky = { waves: [] as { x: number; y: number; at: number }[], h: [] as number[] };
  helped: number[] = []; // day before which no more relief is sent to a town
  quays: { worth: number; till: number }[] = []; // per town: what one more boat would have earned its owner in the last year, and until when that boat would be out
  seq = 1;
  /** Recording for the realm-level pattern checks. Feeds nothing back. */
  obs = { moves: [] as { a: number; b: number; day: number; age: number }[], trade: [] as { a: number; b: number; v: number }[], popDays: [] as number[], ageDays: new Float64Array(8) };
  totals = { caravans: 0, robbed: 0, moved: 0, wars: 0, battles: 0, warDead: 0, founded: 0, ruined: 0, exiled: 0, quarrels: 0, feudDead: 0, settled: 0, revenge: 0, voyages: 0, wrecked: 0 };

  constructor(o: RealmOptions) {
    this.seedText = o.seed;
    this.opts = o;
    this.rng = new RNG(hashSeed(o.seed + '/realm'));
    this.region = new Region(new RNG(hashSeed(o.seed + '/land')), Math.min(10, o.towns + 3));
    const n = Math.min(o.towns, this.region.sites.length);
    for (let i = 0; i < n; i++) {
      const pop = Math.round(o.population * this.rng.range(0.75, 1.3));
      this.addTown(i, pop, false);
    }
    this.region.connect(this.site);
    for (let i = 0; i < 7; i++) {
      const a = this.rng.next() * Math.PI * 2, k = (Math.PI * 2) / this.rng.range(0.8, 2.2);
      this.sky.waves.push({ x: Math.cos(a) * k, y: Math.sin(a) * k, at: this.rng.next() * Math.PI * 2 });
      this.sky.h.push(0);
    }
    this.refreshStats();
    this.event('begins', 0, { n: this.towns.reduce((s, t) => s + t.living.length, 0), m: n });
  }

  // ---------------------------------------------------------------- basics
  get tick() {
    return this.towns[0].tick;
  }
  get day() {
    return Math.floor(this.tick / TICKS_PER_DAY);
  }
  addTown(site: number, population: number, empty: boolean): Simulation {
    const i = this.towns.length;
    const names = new RNG(hashSeed(this.seedText + '/names')).shuffle(TOWN_NAMES.slice());
    const s = this.region.sites[site];
    const sim = new Simulation({
      seed: `${this.seedText}/${i}`, population, name: names[i % names.length], land: s.land, craft: s.craft, empty,
      tilt: Array.from({ length: AXES }, () => this.rng.normal(0, 0.12)), tick: empty ? this.tick : undefined,
    });
    sim.realm = this;
    sim.idx = i;
    for (const q of sim.people) q.key = sim.idx * 1000003 + q.id + 1;
    // a town with a past has something in its barns; without this every world opened with the same famine
    if (!empty) for (const f of sim.world.byType.farm) f.stockFood = (sim.living.length * 9) / sim.world.byType.farm.length;
    sim.creeds = this.creeds;
    sim.traits = this.traits;
    sim.links = this.links;
    if (!empty) {
      // each town starts with the order its own first people would have picked
      const adults = sim.living.filter((p) => sim.age(p) >= 18);
      sim.median = townMedian(sim);
      sim.meanValues = meanOf(adults);
      sim.charter = { ...chooseCharter(sim, adults), since: 0, how: 'custom' };
      seat(sim);
    }
    this.towns.push(sim);
    this.site.push(site);
    this.lord.push(-1);
    this.ruined.push(false);
    this.helped.push(0);
    this.quays.push({ worth: 0, till: 0 });
    this.obs.popDays.push(0);
    return sim;
  }
  tie(a: number, b: number): Tie {
    const k = Math.min(a, b) * 100 + Math.max(a, b);
    let t = this.ties.get(k);
    if (!t) this.ties.set(k, (t = { v: 0, trade: 0, allied: false, truce: 0, sore: 0, kin: 0 }));
    return t;
  }
  root(i: number): number {
    return this.lord[i] >= 0 ? this.lord[i] : i;
  }
  /** The towns that answer to the same capital as i. */
  polity(i: number): number[] {
    const r = this.root(i);
    return this.live().filter((k) => this.root(k) === r);
  }
  live(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.towns.length; i++) if (!this.ruined[i]) out.push(i);
    return out;
  }
  route(a: number, b: number) {
    return this.region.route(this.site[a], this.site[b]);
  }
  warBetween(a: number, b: number): War | null {
    const ra = this.root(a);
    const rb = this.root(b);
    if (ra === rb) return null;
    return this.wars.find((w) => w.end < 0 && ((this.root(w.a) === ra && this.root(w.b) === rb) || (this.root(w.a) === rb && this.root(w.b) === ra))) ?? null;
  }
  atWar(i: number): boolean {
    const r = this.root(i);
    return this.wars.some((w) => w.end < 0 && (this.root(w.a) === r || this.root(w.b) === r));
  }
  person(e: Elsewhere): Person {
    let p = this.towns[e.w].people[e.id];
    while (p.movedTo) p = this.towns[p.movedTo.w].people[p.movedTo.id];
    return p;
  }
  event(c: string, a: number, extra: Partial<RealmEvent> = {}) {
    this.chronicle.push({ t: this.tick, c, a, ...extra });
    if (this.chronicle.length > 900) this.chronicle.splice(0, 150);
  }
  onCreed(sim: Simulation, c: Creed) {
    this.event(c.parent >= 0 ? 'schism' : 'creed', sim.idx, { s: c.name + '|' + c.cause, p: { w: sim.idx, id: c.founder }, n: c.id });
  }

  // ---------------------------------------------------------------- the clock
  step() {
    for (let i = 0; i < this.towns.length; i++) {
      if (this.ruined[i]) this.towns[i].tick++;
      else this.towns[i].step();
    }
    const t = this.tick;
    let due = false;
    for (const p of this.parties) if (p.end <= t) due = true;
    if (due) {
      const now = this.parties.filter((p) => p.end <= t);
      this.parties = this.parties.filter((p) => p.end > t);
      for (const p of now) { const cart = p.cart; this.arrive(p); arrived(this, p, cart); }
    }
    if (t % TICKS_PER_DAY === 48) this.daily();
    stepWays(this);
  }

  refreshStats() {
    this.stats = this.towns.map((sim) => {
      let able = 0, faith = 0, adults = 0, sick = 0, hungry = 0, work = 0, emp = 0, power = 0, hawk = 0, pop = 0;
      for (const p of sim.living) {
        if (!p.alive) continue;
        pop++;
        if (p.sick) sick++;
        if (p.starving) hungry++;
        const a = sim.age(p);
        if (a < 16) continue;
        adults++;
        faith += p.faith;
        if (this.links.vote) hawk += warlike(p.v);
        if (a < 65) {
          work++;
          if (p.jobId >= 0) emp++;
        }
        if (a >= 18 && a < 50 && !p.sick && p.health > 0.5) {
          able++;
          power += 0.5 + p.health * 0.5;
        }
      }
      let wage = 0, jobs = 0, vac = 0, vacant = 0, food = 0;
      for (const b of sim.businesses) {
        wage += b.wage * b.employees.length;
        jobs += b.employees.length;
        vac += Math.max(0, b.slots - b.employees.length);
        food += b.stockFood;
      }
      for (const h of sim.world.byType.house) if (!h.residents.length) vacant++;
      const m = sim.world.byType.market[0];
      return {
        pop, able, wage: jobs ? wage / jobs : 8, vac, employed: work ? emp / work : 1, price: m?.priceFood ?? 1.5, goods: m?.priceGoods ?? 12,
        sick: sick / Math.max(1, pop), faith: adults ? faith / adults : 0.5, hungry: hungry / Math.max(1, pop), vacant, power, food, hawk: hawk / Math.max(1, adults),
      };
    });
  }

  private daily() {
    this.refreshStats();
    const day = this.day;
    const live = this.live();
    for (const i of live) {
      const s = this.towns[i];
      this.obs.popDays[i] += this.stats[i].pop;
      for (const p of s.living) if (p.alive) this.obs.ageDays[Math.min(7, Math.floor(s.age(p) / 10))]++;
      if (day >= 6) this.trade(i);
      if (day >= 12) this.wander(i);
      if (this.stats[i].pop < 12 && live.length > 1) this.abandon(i);
    }
    dailyBoats(this);
    this.forage();
    this.neighbours(day);
    if (day % 6 === 0) for (const i of this.live()) this.council(i, day);
    for (const w of this.wars) if (w.end < 0) this.press(w, day);
    if (day % DAYS_PER_SEASON === 0) {
      this.tribute();
      this.settle();
    }
    if (day % DAYS_PER_YEAR === 0) this.turnSky();
    // a bad year does not stop at the town wall
    if (day > DAYS_PER_YEAR && this.rng.chance(1 / (13 * DAYS_PER_YEAR))) {
      const len = this.rng.int(14, 26);
      for (const i of this.live()) this.towns[i].famine(Math.round(len * this.rng.range(0.6, 1.2)));
      this.event('drought', live[0], { n: len });
    }
  }

  /** A new growing year. Yields swing by about a quarter from year to year, together over a valley and less so across the island. */
  private turnSky() {
    const r = this.rng;
    const S = this.sky;
    for (let i = 0; i < S.h.length; i++) S.h[i] = S.h[i] * 0.45 + r.normal(0, 0.235 * Math.sqrt(2 / S.h.length)); // wet and dry years come in runs
    for (const i of this.live()) {
      const p = this.region.sites[this.site[i]];
      // a bad year leaves less seed and thinner animals for the next one
      let a = r.normal(0, 0.05) + 0.12 * Math.log(this.towns[i].weather);
      S.waves.forEach((w, k) => (a += S.h[k] * Math.cos((w.x * p.x + w.y * p.y) / this.region.w + w.at)));
      const s = this.towns[i];
      s.weather = clamp(Math.exp(a - 0.03), 0.4, 1.7);
      if (s.weather < 0.72) this.event('lean', i, { n: Math.round((1 - s.weather) * 100) });
      else if (s.weather > 1.4) this.event('bumper', i, { n: Math.round((s.weather - 1) * 100) });
    }
  }

  // ---------------------------------------------------------------- travel
  private send(p: Omit<Party, 'id' | 'start' | 'end' | 'back' | 'war'> & Partial<Party>, days: number): Party {
    const start = this.tick;
    const pace = p.sea ? 1 : p.kind === 'army' ? 1.15 : p.kind === 'migrants' || p.kind === 'settlers' ? 1.25 : 1;
    const party: Party = { back: false, war: -1, ...p, id: this.seq++, start, end: start + Math.max(20, Math.round(days * pace * TICKS_PER_DAY)) };
    for (const e of party.people) this.towns[e.w].sendAway(this.towns[e.w].people[e.id], party.id);
    if (this.stats[p.from]) party.news = { f: this.stats[p.from].price, g: this.stats[p.from].goods, day: this.day };
    this.parties.push(party);
    harness(this, party);
    tread(this, party);
    return party;
  }
  private homeward(p: Party, extra: Partial<Party> = {}) {
    p.people = p.people.filter((e) => this.towns[e.w].people[e.id].alive);
    const sea = back(this, p);
    if (!p.people.length && p.cart) leaveCart(this.towns[p.to], p.cart.life);
    if (p.boat && !sea) moor(this.towns[p.to], { b: -1, life: p.boat.life });
    if (!p.people.length && !extra.coin && !extra.food) return;
    this.send({ kind: p.kind, from: p.to, to: p.from, people: p.people, group: [], food: 0, goods: 0, coin: 0, war: p.war, ...(p.cart && { cart: p.cart }), ...(sea && { boat: p.boat, sea }), ...extra, back: true }, sea ? sea.days : this.route(p.from, p.to).days);
  }
  /** Travellers and locals swap talk and, sometimes, whatever they are coughing with. */
  private mingle(host: Simulation, guest: Person, home: Simulation, n: number) {
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const o = r.pick(host.living);
      if (!o.alive || o.away || host.age(o) < 16) continue;
      witness(host, guest, o, 0.35 + guest.t.extra * 0.3, true);
      if (host !== home) {
        // travellers come home with more than goods
        pickUp(home, guest, o, 0.03);
        pickUp(host, o, guest, 0.02);
        // how the meeting goes depends on the two of them, and people judge a town by whoever turns up from it
        const t = this.tie(host.idx, home.idx);
        const bad = 0.13 + (0.66 - near(guest.v, o.v)) * 0.7 + Math.max(0, o.v[OWN]) * 0.12 - t.v * 0.0012 + (0.5 - o.mood) * 0.15 + 0.3 * Math.max(oldWound(o, home.idx), oldWound(guest, host.idx));
        if (r.chance(clamp(bad, 0.02, 0.8))) {
          const blows = guest.t.agree + o.t.agree < 0.7 && r.chance(0.4);
          this.incident(home.idx, host.idx, blows ? 5 : 1.1, blows ? 'a brawl between their people' : 'insults traded in the market', { w: home.idx, id: guest.id });
        } else {
          if (this.links.feud) t.v = Math.min(100, t.v + 0.22);
          // one decent meeting with one of them takes a little off it (Pettigrew & Tropp 2006)
          for (const [x, k] of [[o, home.idx], [guest, host.idx]] as const) for (const e of x.old ?? []) if (e[0] === k) e[1] *= 0.94;
        }
      }
      if (guest.sick && r.chance(0.12 * guest.sick.shed * host.params.contagion)) host.catchFrom(o, guest.sick.name, guest.sick.sev, home.townName);
      else if (o.sick && !guest.sick && r.chance(0.12 * o.sick.shed * host.params.contagion)) home.infect(guest, o.sick.name, o.sick.sev);
    }
  }

  // ---------------------------------------------------------------- trade
  /** What a merchant in i believes things cost in j: the last news, trusted less the older it is. */
  private believed(i: number, j: number): { f: number; g: number } {
    const S = this.stats[i], T = this.stats[j];
    if (this.rng.chance(1 / (8 + this.route(i, j).days * 6))) this.heard.set(i * 64 + j, { f: T.price, g: T.goods, day: this.day }); // pedlars talk too
    const h = this.heard.get(i * 64 + j);
    if (!h) return { f: S.price, g: S.goods };
    const w = Math.exp(-(this.day - h.day) / 40);
    return { f: S.price + (h.f - S.price) * w, g: S.goods + (h.g - S.goods) * w };
  }
  private trade(i: number) {
    const sim = this.towns[i];
    const S = this.stats[i];
    const r = this.rng;
    const out = this.parties.filter((p) => p.kind === 'caravan' && (p.back ? p.to : p.from) === i).length;
    if (out >= 1 + Math.floor(S.pop / 40) || sim.famineDays > 0) return;
    const stock = { food: 0, goods: 0 };
    for (const f of sim.world.byType.farm) stock.food += f.stockFood;
    for (const w of sim.world.byType.workshop) stock.goods += w.stockGoods;
    const spare = { food: stock.food - S.pop * 0.8, goods: stock.goods - S.pop * 0.03 };
    const cart = TOOLS.carts ? cartAt(sim) : null;
    const load = !TOOLS.carts || cart ? { food: 420, goods: 26 } : BACK; // what goes on a cart, or on one back
    let best: { j: number; kind: 'food' | 'goods'; gain: number; q: number; buy: number; carry: number } | null = null;
    let wet: Venture | null = null; // the best that could be done by water
    const water = afloat() && sim.season !== 3; // boats are laid up in winter
    for (const j of this.live()) {
      if (j === i || this.warBetween(i, j) || (this.links.trade && this.tie(i, j).v < -45)) continue;
      const T = this.stats[j];
      // people would sooner deal with those they understand
      const ease = this.links.trade ? 1 + clamp((near(sim.meanValues, this.towns[j].meanValues) - 0.86) * 1.5, -0.35, 0.2) + clamp(this.tie(i, j).v * 0.003, -0.2, 0.2) : 1;
      const days = this.route(i, j).days;
      const news = this.believed(i, j);
      const way = water ? waterway(this.region, this.site[i], this.site[j]) : null;
      for (const kind of ['food', 'goods'] as const) {
        const here = kind === 'food' ? S.price : S.goods;
        const there = kind === 'food' ? news.f : news.g;
        // Moving things costs a share of their worth that grows with the road, less than in proportion (Buyst, Dercon &
        // Van Campenhout 2000). Grain is bulky for its price. Distrust makes every step of it dearer.
        const carry = (kind === 'food' ? 0.05 + 0.08 * days ** 0.8 : 0.03 + 0.03 * days ** 0.8) / ease;
        const land = here * (1 + carry);
        if (there < land * 1.03 && !(way && there > here)) continue;
        // send only as much as would bring the price there down to what it costs to land it; merchants know of their
        // own neighbours' carts on that road, not of those from elsewhere
        let coming = 0;
        for (const p of this.parties) if (!p.back && p.to === j && p.from === i) coming += p[kind];
        const depth = kind === 'food' ? T.pop * 9 * FOOD_PAR : T.pop * 0.55 * GOODS_PAR;
        if (way) {
          const v = venture(this, i, { j, kind, way, here, there, spare: spare[kind] * 0.6, depth, coming, ease });
          if (v.gain > (wet?.gain ?? 3)) wet = v;
          if (there < land * 1.03) continue;
        }
        const room = depth * (1 / land - 1 / there) - coming;
        const q = Math.min(spare[kind] * 0.6, room, load[kind]);
        if (q < (kind === 'food' ? 20 : 2)) continue;
        const gain = (there - land) * 0.65 * q + r.range(-3, 3);
        if (gain > 3 && (!best || gain > best.gain)) best = { j, kind, gain, q, buy: here * 0.65, carry };
      }
    }
    if (!best && !wet) return;
    let merchant: Person | null = null;
    let ms = -1;
    for (let k = 0; k < 40; k++) {
      const p = r.pick(sim.living);
      const age = sim.age(p);
      if (!p.alive || p.away || p.sick || p.pregnant || (MENDED.nurse && (p.nurse || needed(sim, p))) || age < 19 || age > 66 || p.jailUntil > sim.tick || p.money < 60 || p.id === sim.mayor || under(sim, p, 'notrade')) continue;
      const s = Math.log(p.money) * 0.3 + p.t.open * 0.5 + p.h[3] * 0.5 + (p.goal === 'wealth' ? 0.7 : 0) + (p.trips ? 0.8 : 0) + (p.jobId < 0 ? 0.3 : 0) + r.next() * 0.4;
      if (s > ms) {
        ms = s;
        merchant = p;
      }
    }
    if (!merchant) return;
    if (best && TOOLS.carts && !cart && best.q >= load[best.kind]) askCart(sim);
    let q = best ? Math.min(best.q, (merchant.money * 0.75) / (best.buy * (1 + best.carry))) : 0;
    if (!best || q < (best.kind === 'food' ? 15 : 1.5)) q = 0;
    const ship = wet && embark(this, i, merchant, wet, best && q ? (best.gain * q) / best.q : 0);
    if (ship) { q = ship.q; best = { ...wet!, buy: wet!.here * 0.65, carry: 0 }; }
    if (!best || !q) return;
    const makers = best.kind === 'food' ? sim.world.byType.farm : sim.world.byType.workshop;
    for (const b of makers) {
      const share = best.kind === 'food' ? b.stockFood / stock.food : b.stockGoods / stock.goods;
      if (best.kind === 'food') b.stockFood -= q * share;
      else b.stockGoods -= q * share;
      b.cash += q * share * best.buy;
    }
    // carters, fodder and tolls are paid at home, and end up in the farms' tills; those who work a boat are paid themselves
    const haul = ship ? fare(ship.by) : q * best.buy * best.carry;
    const days = this.route(i, best.j).days;
    const fee = cart ? Math.min(haul, hire(sim, days)) : 0; // out of which whoever owns the cart is paid for the wear
    if (!ship) {
      if (cart) cart.cash += fee;
      for (const f of sim.world.byType.farm) f.cash += (haul - fee) / sim.world.byType.farm.length;
      if (!sim.world.byType.farm.length) sim.treasury += haul - fee;
    }
    const cost = q * best.buy + haul;
    merchant.money -= cost;
    merchant.earned -= cost;
    merchant.incomeYear -= cost;
    merchant.trips++;
    if (merchant.trips === 1) sim.milestone(merchant, 'merchant', { s: this.towns[best.j].townName });
    else sim.log(merchant, ship ? 'sailed' : TOOLS.carts && !cart ? 'on_foot' : 'caravan', { s: this.towns[best.j].townName });
    this.totals.caravans++;
    const cargo = { food: best.kind === 'food' ? q : 0, goods: best.kind === 'goods' ? q : 0, ...this.packIron(i, best.j, merchant, !!(ship || cart), ship ? 0 : q / load[best.kind]) };
    if (cart && !ship) rust(cart, roadWear(days), 'cart');
    if (ship) {
      for (const p of ship.by.crew) sim.log(p, 'crewed', { o: merchant.id, s: this.towns[best.j].townName });
      this.send({ kind: 'caravan', from: i, to: best.j, group: [], ...cargo, coin: 0, ...sail(this, i, ship.by) }, ship.by.way.days);
    } else this.send({ kind: 'caravan', from: i, to: best.j, people: [{ w: i, id: merchant.id }], group: [], ...cargo, coin: 0, ...(cart && { cart: { b: cart.id, life: Math.max(0, lend(cart) - roadWear(days)) } }) }, days);
  }
  /** Kilos of iron a party has room for beside so much of a load: half a tonne on a cart or in a boat, 18 on a back. */
  private packIron(from: number, to: number, lead: Person, wheels: boolean, full = 0): { iron?: number } {
    const iron = pack(this, from, to, lead, (wheels ? 500 : 18) * Math.max(0, 1 - full));
    return iron ? { iron } : {};
  }
  payMerchant(d: Depot, amount: number) {
    if (amount <= 0) return;
    const p = this.person(d);
    if (!p.alive) {
      this.towns[d.w].treasury += amount;
      return;
    }
    p.money += amount;
    p.earned += amount;
    p.incomeYear += amount;
  }

  // ---------------------------------------------------------------- arrivals
  private arrive(p: Party) {
    const r = this.rng;
    if (p.kind === 'settlers') return this.plant(p);
    const host = this.towns[p.to];
    if (p.news) this.heard.set(p.to * 64 + p.from, p.news);
    if (p.back) {
      if (p.cart && !this.ruined[p.to]) { const b = host.world.buildings[p.cart.b]; b.carts = (b.carts ?? 0) + p.cart.life; }
      if (p.boat) moor(host, p.boat);
      for (const e of p.people) {
        const s = this.towns[e.w];
        const q = s.people[e.id];
        if (!q.alive) continue;
        s.bringHome(q);
        if (q.sick) for (let k = 0; k < 3; k++) {
          const o = r.pick(s.living);
          if (o.alive && !o.away && r.chance(0.2 * q.sick.shed)) s.catchFrom(o, q.sick.name, q.sick.sev, this.towns[p.from].townName);
        }
        if (p.kind === 'army') s.milestone(q, 'war_home');
      }
      if (this.ruined[p.to]) {
        // home is gone: whoever comes back to an empty town goes on to the nearest one that is not
        const near = this.live().sort((a, b) => this.route(p.to, a).days - this.route(p.to, b).days)[0];
        if (p.cart) leaveCart(this.towns[near], p.cart.life);
        const left = p.people.filter((e) => e.w === p.to).map((e) => host.people[e.id]).filter((q) => q.alive && !q.away);
        if (left.length) this.emigrate(host, left, near);
        if (p.boat) castOff(this, p.to);
        return;
      }
      host.treasury += p.coin;
      if (p.iron) unload(host, p.people.length ? this.person(p.people[0]) : null, p.iron);
      const m = host.world.byType.market;
      if (p.food && m.length) for (const b of m) b.stockFood += p.food / m.length;
      return;
    }
    if (p.kind === 'migrants') {
      if (p.boat && !this.ruined[p.to]) moor(host, p.boat); // it stays where they do
      if (this.ruined[p.to]) {
        const to = this.live()[0];
        if (p.boat && waterway(this.region, this.site[p.to], this.site[to])) moor(this.towns[to], { b: -1, life: p.boat.life });
        return this.admit(p.group, p.from, to);
      }
      return this.admit(p.group, p.from, p.to);
    }
    if (p.kind === 'army') return this.battle(p);
    // traders and aid
    const lead = (p.sea && p.people.map((e) => this.towns[e.w].people[e.id]).find((q) => q.alive)) || (p.people.length ? this.towns[p.people[0].w].people[p.people[0].id] : null); // a crew brings the cargo in without its merchant
    const days = this.route(p.from, p.to).days;
    if (p.kind === 'caravan' && lead && lead.alive) {
      const home = this.towns[p.people[0].w];
      const seized = !!this.warBetween(p.from, p.to);
      const thief = seized || this.ruined[p.to] || p.sea ? null : this.ambush(p.from, p.to, days);
      if (seized || thief || this.ruined[p.to]) {
        this.totals.robbed++;
        home.milestone(lead, seized ? 'seized' : 'robbed', { s: host.townName });
        remember(home, lead, 'robbed', -1, -0.9, 6);
        this.event(seized ? 'seized' : 'robbed', p.from, { b: p.to, p: p.people[0], n: Math.round(p.food || p.goods), s: p.food ? 'food' : 'goods' });
        if (seized) this.incident(p.to, p.from, 6, 'a seized cargo', p.people[0]);
        if (seized && p.cart && !this.ruined[p.to]) { leaveCart(host, p.cart.life); p.cart = undefined; } // cart and all
        if (seized && p.boat) { moor(host, { b: -1, life: p.boat.life }); p.boat = undefined; } // or the boat; they walk home
        if (p.iron && !this.ruined[p.to]) thief ? unload(thief.s, thief.p, p.iron) : unload(host, null, p.iron);
        if (thief) this.loot(thief.s, thief.p, home, p.food * this.stats[p.to].price + p.goods * this.stats[p.to].goods, p.food, p.goods);
        const store = WORKS.land && seized ? host.world.byType.market[0] : null;
        if (store) { store.stockFood += p.food; store.stockGoods += p.goods; }
        if (!p.sea && r.chance(0.08)) home.die(lead, 'bandits on the road');
        return this.homeward(p);
      }
      const v = p.food * this.stats[p.to].price + p.goods * this.stats[p.to].goods;
      if (p.food) host.depots.push({ w: p.people[0].w, id: p.people[0].id, kind: 'food', stock: p.food, consigned: 0 });
      if (p.goods) host.depots.push({ w: p.people[0].w, id: p.people[0].id, kind: 'goods', stock: p.goods, consigned: 0 });
      const tie = this.tie(p.from, p.to);
      tie.trade += v;
      tie.v = Math.min(100, tie.v + 0.5);
      this.obs.trade.push({ a: p.from, b: p.to, v });
      if (this.obs.trade.length > 6000) this.obs.trade.splice(0, 1500);
      this.mingle(host, lead, home, 7);
      if (p.iron) unload(host, lead, p.iron);
      return this.homeward(p, this.packIron(p.to, p.from, lead, !!(p.cart || p.boat)));
    }
    if (p.boat && !this.ruined[p.to]) moor(host, { b: -1, life: p.boat.life });
    if (p.cart && !this.ruined[p.to]) leaveCart(host, p.cart.life); // whoever drove it died on the way
    if (p.iron && !this.ruined[p.to]) unload(host, null, p.iron);
    if (p.kind === 'aid' && !this.ruined[p.to]) {
      const m = host.world.byType.market;
      for (const b of m) b.stockFood += p.food / m.length;
      this.tie(p.from, p.to).v = Math.min(100, this.tie(p.from, p.to).v + 16);
      host.note('aid', { s: this.towns[p.from].townName, n: Math.round(p.food) });
      for (const q of host.living) if (q.starving || q.hunger < 0.3) q.faith = Math.min(1, q.faith + 0.02);
    }
  }

  // ---------------------------------------------------------------- moving house
  household(sim: Simulation, p: Person): Person[] | null {
    const g = [p];
    if (p.partnerId >= 0 && p.married) {
      const s = sim.people[p.partnerId];
      if (s.homeId === p.homeId) g.push(s);
    }
    for (const a of g.slice()) for (const id of a.children) {
      const k = sim.people[id];
      if (k.alive && sim.age(k) < 18 && k.homeId === p.homeId && !g.includes(k)) g.push(k);
    }
    return g.some((q) => !q.alive || q.away || q.jailUntil > sim.tick || q.id === sim.mayor) ? null : g;
  }
  /** How good life looks in town j to someone living in town i. */
  private appeal(i: number, j: number, p: Person): number {
    const s = this.towns[j];
    const S = this.stats[j];
    const jobs = Math.min(1, S.vac / 6) * 0.35 + (S.employed - 0.85) * 1.2;
    const living = Math.log((S.wage * 8) / (S.price * 14 + S.goods * 0.6 + 10)) * 0.55;
    const danger = (this.atWar(j) ? 0.35 : 0) + S.sick * 1.6 + S.hungry * 2.5 + (s.famineDays > 0 ? 0.3 : 0);
    const kin = i === j ? 0 : this.tie(i, j).v * 0.002;
    const same = p.creed >= 0 && creedShares(s)[0]?.id === p.creed ? 0.12 : 0;
    return jobs + living + S.faith * 0.4 + s.params.welfare * (p.jobId < 0 ? 0.03 : 0.005) - danger + kin + same;
  }
  /** Whoever moves to a town needs an empty house there, or ground to put one on. */
  private hasRoom(j: number) {
    return WORKS.need ? roomIn(this.towns[j]) : this.stats[j].vacant >= 1;
  }
  bestMove(sim: Simulation, p: Person): { to: number; gain: number } | null {
    const i = sim.idx;
    const here = this.appeal(i, i, p);
    let best: { to: number; gain: number } | null = null;
    for (const j of this.live()) {
      if (j === i || !this.hasRoom(j) || this.warBetween(i, j)) continue;
      const gain = this.appeal(i, j, p) - here - this.route(i, j).days * 0.16;
      if (!best || gain > best.gain) best = { to: j, gain };
    }
    return best;
  }
  private wander(i: number) {
    const sim = this.towns[i];
    const r = this.rng;
    const looks = Math.max(1, Math.round((this.stats[i].pop / 28) * sim.params.migration));
    for (let k = 0; k < looks; k++) {
      const p = r.pick(sim.living);
      const age = sim.age(p);
      if (!p.alive || p.away || age < 18 || age > 72) continue;
      const g = this.household(sim, p);
      if (!g) continue;
      const m = this.bestMove(sim, p);
      if (!m) continue;
      // what holds a person: a house, a business, friends, years; what loosens them: youth, bad luck, curiosity
      let ties = 0;
      for (const rl of p.rels.values()) if (rl.friend) ties++;
      const home = sim.home(p);
      const hold = 0.28 + Math.min(0.35, ties * 0.04) + (p.owner ? 0.6 : 0) + (home && home.landlord === p.id ? 0.25 : 0) + Math.max(0, age - 24) * 0.013 + (g.length - 1) * 0.05 +
        // nobody packs up again while the last move is still being paid for
        (p.cameDay > 0 ? 0.9 * Math.exp(-(this.day - p.cameDay) / 60) : 0);
      const push = (p.jobId < 0 && age < 62 ? 0.3 : 0) + (home ? 0 : 0.4) + (0.5 - p.faith) * 0.5 + (p.t.open - 0.5) * 0.4 + (p.goal === 'wealth' ? 0.08 : p.goal === 'peace' ? -0.08 : 0);
      if (m.gain + push + r.normal(0, 0.14) > hold) this.emigrate(sim, g, m.to);
    }
  }
  /** Someone has had enough of this town. */
  leaveFor(sim: Simulation, p: Person) {
    const g = this.household(sim, p);
    const m = g ? this.bestMove(sim, p) : null;
    if (g && m) this.emigrate(sim, g, m.to);
  }
  private uproot(sim: Simulation, g: Person[], where: string): Person[] {
    const out: Person[] = [];
    for (const p of g) {
      if (p.partnerId >= 0 && !g.includes(sim.people[p.partnerId])) sim.breakup(p, sim.people[p.partnerId], p.married ? 'divorced' : 'breakup');
      const heir = p.children.map((id) => sim.people[id]).find((c) => c.alive && !g.includes(c) && sim.age(c) >= 18) ?? null;
      sim.setDown(p);
      const h = sim.home(p);
      if (WORKS.land && h) { // whoever leaves takes their share of what is in the house
        const share = h.food / h.residents.length;
        h.food -= share;
        p.pack += share;
      }
      if (!heir) for (const h of sim.world.byType.house) if (h.landlord === p.id) {
        const pay = Math.min(worth(sim, h) * 0.8, sim.treasury * 0.25);
        sim.treasury -= pay;
        p.money += pay;
      }
      sim.milestone(p, 'moved_away', { s: where });
      sim.unplug(p, heir);
      p.gone = 'left';
      p.cause = `moved to ${where}`;
      sim.totals.departures++;
      const c: Person = {
        ...p, alive: true, gone: '', cause: '', endDay: -1, act: { ...p.act }, t: { ...p.t }, v: p.v.slice(), root: p.root.slice(), h: p.h.slice(), model: -1, houses: 0, mods: { ...p.mods }, custom: p.custom.slice(), ...(p.old && { old: p.old.map((e) => [...e] as [number, number]) }), parents: p.parents.slice(), children: p.children.slice(),
        sick: p.sick ? { ...p.sick } : null, rels: new Map(), known: [], origin: { w: sim.idx, id: p.id },
        life: p.life.map((e) => (e.w === undefined ? { ...e, w: sim.idx } : e)),
        journal: p.journal.slice(-40).map((e) => (e.w === undefined ? { ...e, w: sim.idx } : e)),
        memories: p.memories.map((m) => ({ ...m, who: m.who ?? (m.o >= 0 ? `${sim.people[m.o].first} ${sim.people[m.o].last}` : undefined) })),
        beliefs: p.beliefs.map((b) => ({ ...b })),
      };
      p.money = 0;
      if (WORKS.land) p.pack = 0;
      p.beasts = undefined; // they are driven along
      out.push(c);
    }
    return out;
  }
  private emigrate(sim: Simulation, g: Person[], to: number, flight = false) {
    const lead = g[0];
    const n = g.length;
    for (const p of g) {
      this.obs.moves.push({ a: sim.idx, b: to, day: this.day, age: sim.age(p) });
      if (this.obs.moves.length > 8000) this.obs.moves.splice(0, 2000);
    }
    this.totals.moved += n;
    const group = this.uproot(sim, g, this.towns[to].townName);
    sim.note('departure_to', { o: lead.id, n, s: this.towns[to].townName });
    this.send({ kind: 'migrants', from: sim.idx, to, people: [], group, food: 0, goods: 0, coin: 0 }, this.route(sim.idx, to).days);
    if (flight) this.event('flight', sim.idx, { b: to, n });
  }
  private admit(group: Person[], from: number, to: number) {
    const sim = this.towns[to];
    const map = new Map<number, number>();
    for (const c of group) {
      const old = c.id;
      map.set(old, sim.people.length);
      c.id = sim.people.length;
      sim.people.push(c);
      this.towns[from].people[old].movedTo = { w: to, id: c.id };
    }
    const house = sim.vacantHouse();
    for (const c of group) {
      const known = (id: number) => map.get(id) ?? -1;
      c.partnerId = c.partnerId >= 0 ? known(c.partnerId) : -1;
      if (c.partnerId < 0) c.married = false;
      c.parents = c.parents.map(known).filter((x) => x >= 0);
      c.children = c.children.map(known).filter((x) => x >= 0);
      for (const m of c.memories) if (m.o >= 0) m.o = known(m.o);
      c.beliefs = c.beliefs.filter((b) => b.o < 0 && b.c !== 'unfair');
      c.faith = 0.35 + c.faith * 0.4;
      c.rep *= 0.2;
      c.homeId = c.jobId = c.inside = -1;
      c.owner = false;
      c.protestDay = -1;
      c.jailUntil = 0;
      c.daysUnemployed = 0;
      c.cameDay = sim.day;
      sim.settle(c, house);
      sim.living.push(c);
      sim.milestone(c, 'came_from', { s: this.towns[from].townName });
      sim.totals.arrivals++;
    }
    for (const a of group) for (const b of group) if (a.id < b.id) {
      const rl = 0.7;
      sim.bond(a, b, a.partnerId === b.id ? 0.75 : rl);
      if (a.partnerId === b.id) sim.rel(a, b.id).rom = sim.rel(b, a.id).rom = 0.7;
    }
    if (house && !WORKS.land) house.food = Math.max(house.food, group.length * 3);
    else if (house) for (const c of group) { house.food += c.pack; c.pack = 0; } // what they brought, and nothing else
    for (const c of group) {
      this.mingle(sim, c, sim, 2);
      const age = sim.age(c);
      if (age >= 16 && !c.goal) setGoal(sim, c, true);
      if (age >= 18 && age < 65 && this.rng.chance(0.7)) sim.tryHire(c);
    }
    sim.note('arrival_from', { o: group[0].id, n: group.length, s: this.towns[from].townName });
    // they bring their opinion of the place they left, and form one of the place that took them in
    for (const c of group) {
      if (sim.age(c) < 16) continue;
      const sour = c.memories.some((m) => m.c === 'banished' || (m.v < -0.6 && ['evicted', 'jailed', 'fired', 'hungry'].includes(m.c) && this.tick - m.t < 60 * TICKS_PER_DAY));
      if (sour) this.incident(from, to, 1.5, 'the stories its exiles tell', { w: to, id: c.id });
      else if (this.links.feud) this.tie(from, to).v = Math.min(100, this.tie(from, to).v + 0.4);
      if (sim.meanValues[OWN] < 0.05) remember(sim, c, 'welcomed', -1, 0.5, 2);
    }
  }

  // ---------------------------------------------------------------- new towns and dead ones
  private settle() {
    const r = this.rng;
    const free = this.region.sites.map((_s, k) => k).filter((k) => !this.site.includes(k));
    if (!free.length || this.parties.some((p) => p.kind === 'settlers')) return;
    if (WORKS.land && this.towns[0].season === 3) return; // nobody breaks new ground in winter
    for (const i of this.live()) {
      const S = this.stats[i];
      // People set out when there is too little land for them at home: no room for another field or another house, a soil that
      // is worn out, or no work. That a town had passed 230 people used to be reason enough, which held towns near that size.
      const T = this.towns[i];
      const crowd = WORKS.land ? (T.world.noField ? 0.05 : 0) + (T.world.full ? 0.05 : 0) + (T.soil < 0.86 ? 0.05 : 0) + (S.employed < 0.85 ? 0.03 : 0)
        : (S.pop > 230 ? 0.05 : 0) + (S.vacant < 2 && S.pop > 150 ? 0.05 : 0) + (S.employed < 0.85 ? 0.03 : 0);
      if (!crowd || this.atWar(i) || !r.chance(crowd)) continue;
      const most = WORKS.land ? Math.min(34, S.pop / 4) : 34; // no more than the place they leave can spare
      const sim = this.towns[i];
      const at = free.map((k) => {
        const d = this.region.route(this.site[i], k).days, by = passage(this, i, k);
        return by && by.way.days < d ? { k, d: by.way.days, by } : { k, d, by: null };
      }).sort((a, b) => a.d - b.d)[0];
      const stay = at.by?.crew ?? []; // they only bring the boat home again
      if (!Number.isFinite(at.d) || at.d > 5) continue;
      const picked: Person[] = [];
      const pool = r.shuffle(sim.living.filter((p) => p.alive && !p.away && !p.owner && !stay.includes(p) && sim.age(p) >= 19 && sim.age(p) < 46)).sort((a, b) => b.t.open - a.t.open);
      const groups: Person[][] = [];
      for (const p of pool) {
        if (picked.length >= most) break;
        if (picked.includes(p)) continue;
        const g = this.household(sim, p);
        if (!g || g.some((x) => picked.includes(x) || stay.includes(x))) continue;
        groups.push(g);
        picked.push(...g);
      }
      if (picked.length < 20) continue;
      // nobody takes children into the wild on an empty cart: if the barns or their purses cannot fill it they stay
      if (WORKS.land && !this.outfit(sim, picked, groups.length, at.d, Math.min(1200, sim.treasury * 0.4), false)) continue;
      const kit = WORKS.land ? this.packTools(sim, picked, at.by ? 0 : at.d) : {};
      if (at.by) sim.treasury -= fare(at.by); // the town sees them over
      const ship = at.by ? sail(this, i, at.by) : { people: [] };
      const group = groups.flatMap((g) => this.uproot(sim, g, 'the frontier'));
      this.event('settlers', i, { n: group.length, p: { w: i, id: group[0].id } });
      sim.note('settlers', { o: group[0].id, n: group.length });
      const grant = Math.min(1200, sim.treasury * 0.4);
      sim.treasury -= grant;
      this.send({ kind: 'settlers', from: i, to: at.k, group, ...ship, ...kit, ...((WORKS.land && this.outfit(sim, group, groups.length, at.d, grant, true)) || { food: 200, goods: 0, coin: grant }) }, at.d);
      return;
    }
  }
  /**
   * What settlers load on their carts, bought at home out of what the town gave them and then out of their own purses. The
   * rest of the coin goes along. Null when there is not food enough to be had for it. Nothing changes hands unless `buy`.
   */
  private outfit(sim: Simulation, group: Person[], homes: number, days: number, grant: number, buy: boolean): { food: number; goods: number; coin: number } | null {
    const S = this.stats[sim.idx];
    const W = sim.world.byType;
    const own = group.reduce((s, p) => s + p.money, 0) * 0.5; // the other half they will need when they get there
    let left = grant + own;
    const load = (from: Building[], key: 'stockFood' | 'stockGoods', want: number, part: number, each: number) => {
      let got = 0;
      for (const b of from) {
        const q = Math.min(want - got, b[key] * part, left / each);
        if (!(q > 0)) continue;
        left -= q * each;
        got += q;
        if (!buy) continue;
        b[key] -= q;
        b.cash += q * each;
      }
      return got;
    };
    // Everybody eats about 1.7 meals a day here. Enough for the road, and for eight days more: two or three to raise a barn
    // with four pairs of hands, and the rest until the field behind it has fed them all once round (a guess).
    const need = group.length * 1.7 * (days + 8);
    const food = load([...W.farm, ...W.market], 'stockFood', need, 0.4, S.price * 0.65);
    // nails, hinges and a pot for each hearth, and something for the first barn
    const goods = load([...W.workshop, ...W.market], 'stockGoods', homes * KINDS[0].goods + 4, 1, S.goods * 0.65);
    if (!buy) return food < need * 0.8 ? null : { food, goods, coin: left };
    const paid = Math.max(0, own - left);
    if (own > 0) for (const p of group) p.money -= (p.money * 0.5 * paid) / own;
    return { food, goods, coin: Math.max(0, left - own) };
  }
  /** Whoever worked on a farm or at a bench takes the tools they worked with, and one cart goes to carry the lot. The town has that much less. */
  private packTools(sim: Simulation, group: Person[], days: number): Partial<Party> {
    const kit: Partial<Party> = {};
    if (TOOLS.tools) {
      let n = 0, keen = 0;
      const gone = new Map<Building, number>();
      for (const p of group) {
        const b = p.jobId >= 0 ? sim.world.buildings[p.jobId] : null;
        if (!b?.tools) continue;
        const each = Math.min(1, b.tools / b.employees.length);
        gone.set(b, (gone.get(b) ?? 0) + each);
        n += each;
        keen += each * (b.keen ?? 0);
      }
      for (const [b, q] of gone) b.tools = Math.max(0, b.tools! - q);
      kit.tools = n;
      kit.keen = n > 0 ? keen / n : 0;
    }
    const at = TOOLS.carts ? cartAt(sim) : null;
    if (at) kit.cart = { b: -1, life: Math.max(0, lend(at) - roadWear(days) / 2) }; // one way
    return kit;
  }
  /** What they brought goes to the places they are putting up, as far as there are hands for it. From here on they have to make their own. */
  private unpackTools(p: Party, places: Building[]) {
    let left = p.tools ?? 0;
    for (const b of places) {
      if (TOOLS.tools) {
        b.tools = Math.min(left, b.employees.length);
        b.keen = p.keen ?? 0;
        left -= b.tools;
      }
      if (TOOLS.carts) b.carts = b === places[0] ? p.cart?.life ?? 0 : 0;
    }
    if (TOOLS.tools && places.length) places[0].tools! += left;
  }
  private plant(p: Party) {
    const sim = this.addTown(p.to, 110, true);
    this.region.connect(this.live().map((k) => this.site[k]));
    sim.treasury += p.coin + (WORKS.land ? 0 : 500);
    if (!WORKS.land) for (const m of sim.world.byType.market) m.stockFood += p.food;
    let kit = p.goods;
    // each household keeps to itself on arrival
    const left = new Set(p.group);
    const from = p.from;
    this.refreshStats();
    const first = `${p.group[0].first} ${p.group[0].last}`;
    while (left.size) {
      const lead = left.values().next().value!;
      const g = [...left].filter((q) => q === lead || q.id === lead.partnerId || lead.id === q.partnerId || q.parents.includes(lead.id) || (lead.partnerId >= 0 && q.parents.includes(lead.partnerId)) || lead.parents.includes(q.id));
      for (const q of g) left.delete(q);
      this.admit(g, from, sim.idx);
      if (!WORKS.land) continue;
      // They take their share of what was carried, choose a plot and camp on it while they build.
      const head = g.reduce((a, b) => (sim.age(b) >= 18 && (sim.age(a) < 18 || b.money > a.money) ? b : a));
      const nails = Math.min(kit, KINDS[0].goods - nailsIn(0).less);
      if (ownHouse(sim, head, g, true, nails)) kit -= nails;
      const share = (p.food * g.length) / p.group.length;
      const h = sim.home(head);
      if (h) h.food += share;
      else head.pack += share;
    }
    together(this.towns[from], p.group);
    const places: Building[] = [];
    if (WORKS.land) {
      for (const m of sim.world.byType.market) m.stockGoods += kit / sim.world.byType.market.length;
      // Before anything else they need a field; four pairs of hands on one feed about 25 people through a winter. And a forge.
      const nerve = (q: Person) => q.money * (q.goal === 'wealth' || q.goal === 'standing' ? 2 : 1) * Math.exp(q.h[3]);
      const bold = sim.living.filter((q) => sim.age(q) >= 20 && sim.age(q) < 60).sort((a, b) => nerve(b) - nerve(a));
      const farms = Math.max(1, Math.round(p.group.length / 25));
      bold.slice(0, farms + 1).forEach((q, k) => {
        const b = sim.found(k < farms ? 'farm' : 'workshop', q);
        if (b) places.push(b);
      });
    }
    for (const q of sim.living) if (sim.age(q) >= 18 && q.jobId < 0) sim.tryHire(q);
    this.unpackTools(p, places);
    for (const q of sim.living) sim.known |= q.arts; // what they set out knowing is no news to them
    // a new place, and nobody to say how it must be run
    const adults = sim.living.filter((q) => sim.age(q) >= 18);
    sim.median = townMedian(sim);
    sim.meanValues = meanOf(adults);
    install(sim, chooseCharter(sim, adults, 16), 'custom', null, null);
    sim.note('founded', { n: sim.living.length });
    this.tie(from, sim.idx).v = 45;
    this.totals.founded++;
    this.event('founded', sim.idx, { b: from, n: sim.living.length, s: first });
    this.refreshStats();
    if (p.boat) this.homeward({ ...p, to: sim.idx, cart: undefined }, { kind: 'caravan' });
  }
  private abandon(i: number) {
    recall(this, i);
    const sim = this.towns[i];
    const near = this.live().filter((k) => k !== i).sort((a, b) => this.route(i, a).days - this.route(i, b).days)[0];
    if (WORKS.land) {
      // what is in the chest, the tills and the lenders' box is shared out among those who leave
      const heads = sim.living.filter((p) => p.alive && !p.away && sim.age(p) >= 18);
      if (heads.length) {
        let pot = sim.treasury + sim.bank + sim.farmFund + sim.craftFund;
        sim.treasury = sim.bank = sim.farmFund = sim.craftFund = 0;
        for (const b of sim.businesses) { pot += b.cash; b.cash = 0; }
        for (const p of heads) p.money += pot / heads.length;
      }
      shareOut(sim, heads);
    }
    for (const p of sim.living.slice()) {
      if (!p.alive || p.away || sim.age(p) < 18) continue;
      if (p.id === sim.mayor) sim.mayor = -1;
      const g = this.household(sim, p);
      if (g) this.emigrate(sim, g, near);
    }
    const rest = sim.living.filter((p) => p.alive && !p.away);
    if (rest.length) this.emigrate(sim, rest, near);
    castOff(this, i);
    this.region.pits = this.region.pits?.filter((q) => q.by !== this.site[i]);
    this.ruined[i] = true;
    this.region.connect(this.live().map((k) => this.site[k])); // nobody keeps up the road any more
    for (let k = 0; k < this.lord.length; k++) if (this.lord[k] === i) this.lord[k] = -1;
    this.lord[i] = -1;
    for (const w of this.wars) if (w.end < 0 && (w.a === i || w.b === i)) this.endWar(w, 'one side is gone');
    this.totals.ruined++;
    this.event('ruined', i);
  }

  // ---------------------------------------------------------------- relations
  private neighbours(day: number) {
    const r = this.rng;
    const live = this.live();
    const top = live.map((i) => creedShares(this.towns[i])[0]);
    for (let x = 0; x < live.length; x++)
      for (let y = x + 1; y < live.length; y++) {
        const a = live[x];
        const b = live[y];
        const t = this.tie(a, b);
        t.trade *= 0.985;
        const ca = top[x];
        const cb = top[y];
        // what holds two towns together or apart when nothing in particular is happening
        const faith = this.links.trade && ca && cb && ca.share > 0.2 && cb.share > 0.2 ? (ca.id === cb.id ? 14 : -10) * Math.min(ca.share, cb.share) * 2 : 0;
        const minds = this.links.trade ? clamp((near(this.towns[a].meanValues, this.towns[b].meanValues) - 0.86) * 130, -14, 10) : 0;
        if (day % 6 === 0) t.kin = this.cousins(a, b);
        const base = Math.min(20, t.trade / 160) + faith + minds + Math.min(12, t.kin * 0.35);
        t.v += (base - t.v) * 0.004;
        t.sore *= 0.985;
        const days = this.route(a, b).days;
        if (days > 3.5 || this.warBetween(a, b)) continue;
        // help for the starving, if the neighbour is kind and has it to give
        for (const [g, n] of [[a, b], [b, a]] as const) {
          const G = this.stats[g];
          const mayor = this.towns[g].mayor >= 0 ? this.towns[g].people[this.towns[g].mayor] : null;
          if (this.stats[n].hungry < 0.06 || !mayor || t.v < 0 || mayor.t.agree < 0.45 || this.towns[g].treasury < G.pop * 6 || G.food < G.pop * 3) continue;
          if (!r.chance(0.12) || day < (this.helped[n] ?? 0)) continue;
          this.helped[n] = day + 14;
          const q = Math.min(220, G.food * 0.3);
          let left = q;
          for (const f of [...this.towns[g].world.byType.farm, ...this.towns[g].world.byType.market]) {
            const take = Math.min(left, f.stockFood * 0.5);
            f.stockFood -= take;
            f.cash += take * 0.6;
            left -= take;
          }
          this.towns[g].treasury -= (q - left) * 0.6;
          this.send({ kind: 'aid', from: g, to: n, people: [], group: [], food: q - left, goods: 0, coin: 0 }, days);
          this.event('aid', g, { b: n, n: Math.round(q - left) });
        }
        if (this.root(a) === a && this.root(b) === b) {
          if (!t.allied && t.v > 42 && r.chance(0.01)) {
            t.allied = true;
            t.v = Math.min(100, t.v + 8);
            this.event('alliance', a, { b });
          } else if (t.allied && t.v < 14) {
            t.allied = false;
            this.event('alliance_ends', a, { b });
          }
        }
      }
  }
  /** People in either town who came from the other, or left family there. */
  private cousins(a: number, b: number): number {
    let n = 0;
    for (const [x, y] of [[a, b], [b, a]]) for (const p of this.towns[x].living) if (p.alive && p.origin && p.origin.w === y) n++;
    return n;
  }
  /** Something happened between people of two towns. One quarrel is a story; enough of them are a feud. */
  incident(by: number, to: number, d: number, what: string, who?: Elsewhere) {
    if (!this.links.feud || by === to) return;
    const t = this.tie(by, to);
    t.v = Math.max(-100, t.v - d);
    t.sore += d;
    if (t.sore > 11) {
      t.sore = 0;
      this.totals.quarrels++;
      this.event('quarrel', by, { b: to, s: what, p: who });
      this.reckon(by, to, what, who);
    }
  }
  /**
   * A wrong between towns has to be answered. Either the offenders pay for it and it ends there, or someone from the
   * wronged side takes it out on one of theirs, which is a fresh wrong going the other way. Nothing here starts a war:
   * it only decides whether a grievance dies or breeds.
   */
  private reckon(by: number, to: number, what: string, who?: Elsewhere) {
    const r = this.rng;
    const off = this.towns[by], hurt = this.towns[to];
    if (this.ruined[by] || this.ruined[to] || this.warBetween(by, to)) return;
    const t = this.tie(by, to);
    const V = this.links.vote ? 1 : 0; // what each town thinks right decides which way it goes
    const settle = 0.5 + t.v / 200 + V * (off.meanValues[SHARE] * 0.3 - off.meanValues[OWN] * 0.5 - hurt.meanValues[FORCE] * 0.8);
    const price = Math.min(150, off.treasury * 0.15);
    if (price > 30 && r.chance(clamp(settle, 0.08, 0.92))) {
      off.treasury -= price;
      hurt.treasury += price;
      t.v = Math.min(100, t.v + 9);
      this.totals.settled++;
      this.event('settled', by, { b: to, n: Math.round(price), s: what });
      return;
    }
    // whoever is readiest for it goes, and finds the one they blame, or anyone will do
    let avenger: Person | null = null;
    let ms = 0.62;
    for (let k = 0; k < 40; k++) {
      const p = r.pick(hurt.living);
      if (!this.fit(hurt, p)) continue;
      const s = (1 - p.t.agree) * 0.5 + p.h[4] * 0.3 + V * p.v[FORCE] * 0.4 + V * p.v[OWN] * 0.2 + (p.memories.some((m) => m.c === 'raided' || m.c === 'robbed' || m.c === 'struck') ? 0.4 : 0) + r.next() * 0.25;
      if (s > ms) {
        ms = s;
        avenger = p;
      }
    }
    if (!avenger) return;
    const named = who && who.w === by ? off.people[who.id] : null;
    const mark = named && named.alive && !named.away ? named : r.pick(off.living.filter((p) => p.alive && !p.away && off.age(p) >= 16));
    if (!mark) return;
    const fatal = r.chance(0.12);
    this.totals.revenge++;
    this.event('revenge', to, { b: by, p: { w: to, id: avenger.id }, q: { w: by, id: mark.id }, n: fatal ? 1 : 0 });
    hurt.milestone(avenger, 'avenged', { s: off.townName });
    if (fatal) {
      off.die(mark, 'a blood feud');
      this.totals.feudDead++;
    } else {
      mark.health = Math.max(0.1, mark.health - r.range(0.1, 0.35));
      off.milestone(mark, 'struck', { s: hurt.townName });
      remember(off, mark, 'struck', -1, -1, 7);
    }
    t.v = Math.max(-100, t.v - (fatal ? 14 : 7));
    t.sore += fatal ? 9 : 6;
  }
  /** How far someone is from simply taking what they need. */
  private desperate(s: Simulation, p: Person): number {
    const need = p.starving ? 0.45 : p.hunger < 0.2 ? 0.25 : p.money < 8 && p.jobId < 0 ? 0.2 : 0;
    return need + (1 - p.t.agree) * 0.35 + (1 - p.t.consc) * 0.2 + p.h[4] * 0.25 + (s.links.vote ? p.v[FORCE] * 0.15 : 0) + (p.crimes ? 0.12 : 0);
  }
  /** Is there someone along this road who would rob a cart, and do they get the chance? */
  private ambush(a: number, b: number, days: number): { s: Simulation; p: Person } | null {
    let n = 0;
    let pick: { s: Simulation; p: Person } | null = null;
    for (const k of [a, b]) {
      const s = this.towns[k];
      for (const p of s.living) {
        const age = s.age(p);
        if (!p.alive || p.away || p.sick || age < 16 || age > 55 || p.jailUntil > s.tick || this.desperate(s, p) < 0.66) continue;
        if (this.rng.next() < 1 / ++n) pick = { s, p };
      }
    }
    return pick && this.rng.chance(1 - Math.exp(-n * 0.008 * days)) ? pick : null;
  }
  private loot(s: Simulation, p: Person, victim: Simulation, worth: number, food: number, goods: number) {
    const h = s.home(p);
    const eat = h ? Math.min(18, food * 0.2) : 0;
    if (h) h.food += eat;
    let cash = 0;
    if (WORKS.land) {
      // the rest is sold at home, like any other load
      if (food > eat) s.depots.push({ w: s.idx, id: p.id, kind: 'food', stock: food - eat, consigned: 0 });
      if (goods) s.depots.push({ w: s.idx, id: p.id, kind: 'goods', stock: goods, consigned: 0 });
    } else p.money += cash = Math.min(140, worth * 0.3);
    p.crimes++;
    s.milestone(p, 'bandit', { s: victim.townName, ...(cash && { m: cash }) });
    const known = this.rng.chance(0.4);
    this.incident(s.idx, victim.idx, known ? 7 : 2.5, 'robbery on the road', { w: s.idx, id: p.id });
    if (!known) return;
    p.jailUntil = s.tick + TICKS_PER_DAY * 4;
    spread(s, 'bandit', p, -0.9, s.living.filter((q) => q.alive && !q.away && s.isKin(p, q) || q.jobId === p.jobId && q.jobId >= 0).slice(0, 14));
    s.note('bandit_caught', { o: p.id, s: victim.townName });
    remember(s, p, 'jailed', -1, -0.8, 6);
  }
  /** The hungry do not stay home and starve while the next valley has grain. */
  private forage() {
    const r = this.rng;
    for (const i of this.live()) {
      if (this.stats[i].hungry < 0.01) continue;
      const s = this.towns[i];
      const j = this.live().filter((k) => k !== i && this.stats[k].food > this.stats[k].pop * 2 && this.route(i, k).days < 3.2).sort((x, y) => this.route(i, x).days - this.route(i, y).days)[0];
      if (j === undefined) continue;
      const host = this.towns[j];
      if (!host.world.byType.farm.length) continue;
      for (const p of s.living.slice()) {
        if (!p.alive || p.away || !p.starving || p.sick || s.age(p) < 16 || s.age(p) > 60 || p.jailUntil > s.tick || this.desperate(s, p) < 0.72 || !r.chance(0.08)) continue;
        const f = r.pick(host.world.byType.farm);
        const q = Math.min(f.stockFood, r.range(6, 16));
        if (q < 3) continue;
        f.stockFood -= q;
        const h = s.home(p);
        if (h) h.food += q;
        else p.pack += q;
        p.crimes++;
        const caught = r.chance(0.35);
        s.milestone(p, caught ? 'raid_seen' : 'raid', { s: host.townName, n: Math.round(q) });
        const owner = f.ownerId >= 0 ? host.people[f.ownerId] : null;
        if (owner && owner.alive) remember(host, owner, 'raided', -1, -0.6, 4);
        this.incident(i, j, caught ? 5 : 1.5, 'raids on the farms', { w: i, id: p.id });
      }
    }
  }
  /** Someone lost their job while the shops were full of another town's goods. They can work out why. */
  undercut(sim: Simulation, p: Person, b: { type: string }) {
    const kind = b.type === 'farm' ? 'food' : b.type === 'workshop' ? 'goods' : '';
    if (!kind) return;
    let from = -1;
    let most = kind === 'food' ? 20 : 2;
    for (const d of sim.depots) if (d.kind === kind && d.stock + d.consigned > most) {
      most = d.stock + d.consigned;
      from = d.w;
    }
    if (from < 0) return;
    remember(sim, p, 'undercut', -1, -0.7, 4);
    this.incident(from, sim.idx, 2.2, kind === 'food' ? 'cheap grain that put farmhands out of work' : 'cheap goods that put workshops out of business', { w: sim.idx, id: p.id });
  }
  /** Driven out by law. They go wherever will have them, and they do not forget. */
  expel(sim: Simulation, p: Person) {
    const g = this.household(sim, p);
    if (!g) return;
    let to = -1;
    let bs = -Infinity;
    for (const j of this.live()) {
      if (j === sim.idx || !this.hasRoom(j) || this.warBetween(sim.idx, j)) continue;
      const s = near(p.v, this.towns[j].meanValues) * 3 - this.route(sim.idx, j).days * 0.2 + (creedShares(this.towns[j]).find((c) => c.id === p.creed)?.share ?? 0);
      if (s > bs) {
        bs = s;
        to = j;
      }
    }
    if (to < 0) return;
    this.totals.exiled += g.length;
    for (const q of g) if (sim.age(q) >= 16) {
      sim.milestone(q, 'banished', { s: sim.townName });
      remember(sim, q, 'banished', -1, -1, 9);
    }
    this.event('exile', sim.idx, { b: to, n: g.length, p: { w: sim.idx, id: p.id } });
    this.emigrate(sim, g, to);
  }
  strength(i: number): number {
    let s = 0;
    for (const k of this.polity(i)) s += this.stats[k].power * (k === this.root(i) ? 1 : 0.5) * (1 - this.towns[k].weary * 0.4);
    return s;
  }
  private ambition(i: number): number {
    const s = this.towns[i];
    const m = s.mayor >= 0 ? s.people[s.mayor] : null;
    if (!m) return 0.2;
    return (1 - m.t.agree) * 0.7 + (m.goal === 'standing' || m.goal === 'wealth' ? 0.2 : 0) + m.t.neuro * 0.15;
  }
  /** How much the grown people of i, on average, still hold a war against j. */
  remembers(i: number, j: number): number {
    const sim = this.towns[i];
    let n = 0;
    let v = 0;
    for (const p of sim.living) if (p.alive && sim.age(p) >= 16) {
      n++;
      v += oldWound(p, j);
    }
    return n ? v / n : 0;
  }
  private council(i: number, day: number) {
    const r = this.rng;
    const sim = this.towns[i];
    if (sim.mayor < 0) return;
    const S = this.stats[i];
    if (this.lord[i] >= 0) {
      // a subject town weighs breaking free
      const L = this.lord[i];
      const t = this.tie(i, L);
      const odds = S.power / Math.max(1, this.stats[L].power);
      const will = (0.55 - S.faith) * 1.3 - t.v * 0.006 + (odds - 0.7) * 0.6 + this.ambition(i) * 0.3 + (this.atWar(L) ? 0.2 : 0) - sim.weary * 0.8;
      if (will > 0.45 && day > t.truce && r.chance(0.12)) {
        this.lord[i] = -1;
        t.v = Math.min(t.v, -30);
        this.event('revolt', i, { b: L });
        sim.note('revolt', { s: this.towns[L].townName });
        if (this.towns[L].weary < 0.5 && r.chance(0.35 + this.ambition(L) * 0.6)) this.declare(L, i, 'to bring back a rebel town', day, 0.35);
        else {
          t.truce = day + 3 * DAYS_PER_YEAR;
          this.event('freed', i, { b: L });
        }
      }
      return;
    }
    if (this.atWar(i) || this.parties.some((p) => p.kind === 'army' && (p.from === i || p.to === i))) return;
    if (!r.chance(0.3)) return;
    const mine = this.strength(i);
    let best: { j: number; m: number; why: string } | null = null;
    for (const j of this.live()) {
      if (this.root(j) === i) continue;
      const rj = this.root(j);
      const t = this.tie(i, j);
      const d = this.route(i, j).days;
      if (d > 3.8 || t.allied || day < t.truce || day < this.tie(i, rj).truce) continue;
      let theirs = this.strength(j);
      for (const k of this.live()) if (k !== i && this.root(k) === k && k !== rj && this.tie(k, rj).allied) theirs += this.stats[k].power * 0.5;
      const ratio = mine / Math.max(4, theirs);
      if (ratio < 0.85) continue;
      const parts: [string, number][] = [
        ['old grievances', clamp(-t.v / 70, -0.6, 1) * 0.5],
        ['what was done to them in the last war', this.remembers(i, j) * 0.5],
        ['hunger at home', Math.min(0.5, S.hungry * 3 + Math.max(0, S.price - this.stats[j].price) * 0.08)],
        // where one person decides, that person's ambition is the whole of the matter
        ['the ambition of its ruler', this.ambition(i) * (sim.charter.voice === 'one' || sim.charter.pick === 'might' ? 0.6 : 0.38)],
        ['the temper of its people', clamp(S.hawk * 1.6, -0.4, 0.4)],
        ['trouble at home', Math.max(0, 0.5 - S.faith) * 0.7],
      ];
      const motive = parts.reduce((s, p) => s + p[1], 0) + Math.min(0.35, (ratio - 1) * 0.25) - sim.weary * 0.9 - Math.min(0.3, t.trade / 6000) - d * 0.05;
      const why = parts.sort((p, q) => q[1] - p[1])[0][0];
      if (!best || motive > best.m) best = { j, m: motive, why };
    }
    if (best && best.m > 0.46 + r.next() * 0.45) this.declare(i, best.j, best.why, day, best.m - 0.46);
  }

  // ---------------------------------------------------------------- war
  /** `stake` is how far the wish for war outran what it takes to start one. Most begin as a raid. */
  declare(a: number, b: number, why: string, day = this.day, stake = 0.2): War | null {
    if (this.warBetween(a, b) || this.root(a) === this.root(b)) return null;
    const w: War = { id: this.wars.length, a, b, start: day, end: -1, why, score: 0, battles: [], lostA: 0, lostB: 0, outcome: '', last: day, heat: clamp(0.12 + stake * 0.5, 0.08, 0.7) };
    this.wars.push(w);
    this.totals.wars++;
    this.tie(a, b).v = Math.min(this.tie(a, b).v, -45);
    this.event('war', a, { b, s: why });
    this.towns[a].note('war', { s: this.towns[b].townName });
    this.towns[b].note('war', { s: this.towns[a].townName });
    this.march(w, a, b);
    for (const k of this.live()) {
      if (this.root(k) !== k || k === this.root(a) || k === this.root(b)) continue;
      const t = this.tie(k, this.root(b));
      if (!t.allied) continue;
      if (this.towns[k].weary < 0.5 && !this.atWar(k) && this.rng.chance(0.65)) this.declare(k, a, `its alliance with ${this.towns[b].townName}`, day, stake * 0.5);
      else {
        t.allied = false;
        t.v -= 25;
        this.event('betrayal', k, { b });
      }
    }
    return w;
  }
  private fit(sim: Simulation, p: Person) {
    const a = sim.age(p);
    return p.alive && !p.away && a >= 18 && a < 48 && p.health > 0.55 && !p.sick && !p.pregnant && p.id !== sim.mayor && p.jailUntil < sim.tick && sim.day - p.lastBirth > 60;
  }
  private muster(i: number, share: number): Person[] {
    const sim = this.towns[i];
    const pool = sim.living.filter((p) => this.fit(sim, p));
    const will = (p: Person) =>
      (1 - p.t.agree) * 0.5 + (p.goal === 'standing' ? 0.4 : p.goal === 'peace' ? -0.4 : 0) + (p.jobId < 0 ? 0.35 : 0) + p.faith * 0.4 + (this.links.vote ? warlike(p.v) : 0) + (under(sim, p, 'serve') ? 1.5 : 0) + this.rng.next() * 0.6;
    return pool.map((p) => ({ p, w: will(p) })).sort((x, y) => y.w - x.w).slice(0, Math.round(pool.length * share)).map((x) => x.p);
  }
  private march(w: War, a: number, b: number) {
    const heat = w.heat ?? 0.7;
    const people: Elsewhere[] = [];
    let came = 0;
    for (const k of this.polity(a)) {
      if (k !== a && (this.tie(k, a).v < -10 || this.rng.chance(0.3))) continue; // reluctant subjects find excuses
      const pool = CALL.ask ? this.towns[k].living.filter((p) => this.fit(this.towns[k], p)) : [];
      const go = CALL.ask ? answer(this.towns[k], pool, b, k === a, this.rng) : this.muster(k, (k === a ? 0.62 : 0.35) * heat);
      if (k === a) came = go.length / Math.max(1, pool.length);
      for (const p of go) {
        people.push({ w: k, id: p.id });
        this.towns[k].milestone(p, 'marched', { s: this.towns[b].townName });
      }
    }
    w.last = this.day;
    if (people.length < 3) return this.endWar(w, 'nobody would march');
    if (CALL.ask) w.heat = clamp(came / 0.62, 0.08, 1); // counted from who came, against the most a town could send under the old rule
    this.towns[a].note('army_out', { n: people.length, s: this.towns[b].townName });
    this.send({ kind: 'army', from: a, to: b, people, group: [], food: 0, goods: 0, coin: 0, war: w.id }, this.route(a, b).days);
  }
  private battle(p: Party) {
    const r = this.rng;
    const w = this.wars[p.war];
    const host = this.towns[p.to];
    const field = p.people.map((e) => ({ s: this.towns[e.w], p: this.towns[e.w].people[e.id] })).filter((x) => x.p.alive);
    p.people = p.people.filter((e) => this.towns[e.w].people[e.id].alive);
    if (w.end >= 0 || this.ruined[p.to] || this.root(p.from) === this.root(p.to) || !field.length) return this.homeward(p);
    const heat = w.heat ?? 0.7;
    // a raid is met by whoever is at hand; only a host on the road gives a town time to call everyone out
    const all = this.muster(p.to, 0.62);
    const guard = all.slice(0, Math.max(2, Math.round(Math.min(all.length, field.length * r.range(0.5, 1.3) + all.length * heat * 0.6)))).map((q) => ({ s: host, p: q }));
    const force = (side: typeof field) => side.reduce((s, x) => s + (0.45 + x.p.health * 0.35 + x.p.mood * 0.3 + Math.min(0.25, x.p.wars * 0.08)), 0);
    const fa = force(field) * r.range(0.8, 1.2);
    const fb = Math.max(2, force(guard)) * 1.2 * r.range(0.8, 1.2);
    const won = fa > fb;
    const close = Math.min(fa, fb) / Math.max(fa, fb); // near-even fights are the bloody ones
    // raiders run when it goes badly; those who came to finish it do not
    const grim = 0.5 + heat;
    const lossWin = (0.03 + 0.08 * close) * r.range(0.6, 1.4) * grim;
    const lossLose = (0.1 + 0.12 * close) * r.range(0.7, 1.4) * grim;
    const fall = (side: typeof field, rate: number) => {
      let dead = 0;
      for (const x of side) {
        x.p.wars++;
        if (r.chance(rate)) {
          x.s.die(x.p, `wounds from the battle of ${host.townName}`);
          dead++;
          continue;
        }
        x.p.health = Math.max(0.15, x.p.health - r.range(0, 0.45) * (rate * 4));
        x.p.moodMod -= 0.1;
        x.s.milestone(x.p, 'fought', { s: host.townName });
        remember(x.s, x.p, 'battle', -1, -0.7, 7);
      }
      return dead;
    };
    const fell = fall(field, won ? lossWin : lossLose);
    const slain = fall(guard, won ? lossLose : lossWin);
    const mineIsA = this.root(p.from) === this.root(w.a);
    if (mineIsA) { w.lostA += fell; w.lostB += slain; } else { w.lostB += fell; w.lostA += slain; }
    w.score += (mineIsA ? 1 : -1) * (won ? 1 : -1);
    w.last = this.day;
    w.battles.push({ day: this.day, at: p.to, attacker: p.from, won, fell, slain });
    this.totals.battles++;
    this.totals.warDead += fell + slain;
    this.event('battle', p.from, { b: p.to, n: fell, m: slain, s: won ? 'won' : 'lost' });
    host.note('battle', { s: this.towns[p.from].townName, n: slain, m: fell, x: won ? 1 : 0 });
    this.towns[p.from].note('battle_away', { s: host.townName, n: fell, m: slain, x: won ? 1 : 0 });
    const toll = (sim: Simulation, dead: number, victory: boolean, foe: number) => {
      const fallen = new Set<number>();
      if (dead) for (const q of sim.people) if (!q.alive && q.endDay === this.day && q.cause.startsWith('wounds')) fallen.add(q.id);
      for (const q of sim.living) if (sim.age(q) >= 8) {
        const near = [...q.parents, ...q.children, q.partnerId].some((id) => fallen.has(id));
        const more = 0.06 + Math.min(0.3, dead * 0.05) + (near ? 0.6 : 0) + (sim === host ? 0.12 : 0);
        const e = (q.old ??= []).find((x) => x[0] === foe);
        if (e) e[1] = Math.min(1, e[1] + more);
        else q.old.push([foe, Math.min(1, more)]);
      }
      sim.weary = Math.min(1, sim.weary + (0.12 + (victory ? 0 : 0.12)) * Math.min(1, heat * 1.4) + (dead / Math.max(1, sim.living.length)) * 3);
      for (const q of sim.living) q.faith = clamp01(q.faith + (victory ? 0.02 : -0.04));
      const m = sim.mayor >= 0 ? sim.people[sim.mayor] : null;
      if (m) m.rep = clamp(m.rep + (victory ? 0.2 : -0.25), -1, 1);
    };
    toll(this.towns[p.from], fell, won, p.to);
    toll(host, slain, !won, p.from);
    const over = this.aftermath(w, p, won, won ? slain : fell);
    if (!won) {
      if (over) this.endWar(w, `${host.townName} drove them off, and that was the end of it`);
      return this.homeward(p);
    }
    // the town is at their mercy
    const reach = Math.min(1, 0.25 + heat); // a few raiders cannot carry off much, nor hold a town
    const coin = host.treasury * 0.4 * reach;
    host.treasury -= coin;
    let food = 0;
    for (const m of host.world.byType.market) {
      food += m.stockFood * 0.4 * reach;
      m.stockFood *= 1 - 0.4 * reach;
    }
    const lead = this.root(p.from);
    const grip = this.ambition(lead) * 0.7 + (this.strength(lead) / Math.max(3, this.stats[p.to].power) - 1) * 0.22 + (w.why.includes('rebel') ? 0.4 : 0) - (1 - heat) * 0.5;
    if (grip > 0.35 + r.next() * 0.55) {
      const was = this.lord[p.to];
      if (was >= 0) this.tie(lead, was).v = Math.max(-100, this.tie(lead, was).v - 35); // taking another lord's town
      for (let k = 0; k < this.lord.length; k++) if (this.lord[k] === p.to) this.lord[k] = lead;
      this.lord[p.to] = lead;
      this.tie(lead, p.to).truce = this.day + 5 * DAYS_PER_YEAR;
      this.event('conquest', lead, { b: p.to });
      host.note('conquest', { s: this.towns[lead].townName });
      // a ruler who believes in rule sets the new subjects in order
      const boss = this.towns[lead].mayor >= 0 ? this.towns[lead].people[this.towns[lead].mayor] : null;
      if (boss && boss.v[RULE] > 0.05) install(host, { ...this.towns[lead].charter }, 'imposed', null, null);
      for (const q of host.living) q.faith = clamp01(q.faith - 0.05);
      if (was < 0 || !this.live().some((k) => this.root(k) === was)) this.endWar(w, `${host.townName} submitted to ${this.towns[lead].townName}`);
      else if (Math.abs(w.score) >= 2) this.endWar(w, `${this.towns[was].townName} gave up ${host.townName}`);
    } else if (over) this.endWar(w, `${this.towns[p.from].townName} took plunder and went home`);
    // what floats is plunder too, for those whose home has water
    const prize = afloat() && host.season !== 3 && reach > 0.6 && waterway(this.region, this.site[p.to], this.site[p.from]) ? cartAt(host, 'boat') : null;
    if (prize) p.boat = { b: -1, life: lend(prize, 'boat') };
    this.homeward(p, { coin, food });
  }
  /**
   * After a fight each side asks whether to let it lie. The dead call for more dead, so a war that has grown is likelier to
   * grow again, and most never start growing. How large a war ends up is nowhere decided in advance. True: they let it lie.
   */
  private aftermath(w: War, p: Party, won: boolean, lost: number): boolean {
    const loser = won ? p.to : p.from, victor = won ? p.from : p.to;
    const s = this.towns[loser];
    const bitter = Math.min(1, (lost / Math.max(1, s.living.length)) * 12 + this.remembers(loser, victor) * 0.6);
    const heat = w.heat ?? 0.7;
    const again = clamp(0.25 + bitter * 0.7 + heat * 0.35 + this.ambition(loser) * 0.15 - s.weary * 0.45, 0.05, 0.92);
    if (!this.rng.chance(again)) return true;
    if (!CALL.ask) w.heat = Math.min(1, heat * this.rng.range(1.3, 2.4)); // with everybody asked, those who come next time decide it
    return false;
  }
  /** Keep a war moving, or let it burn out. */
  private press(w: War, day: number) {
    if (this.root(w.a) === this.root(w.b)) return this.endWar(w, 'the two sides now answer to one lord');
    if (this.parties.some((p) => p.war === w.id)) return;
    const idle = day - w.last;
    const [sa, sb] = [this.towns[w.a], this.towns[w.b]];
    if (idle > 40 || (sa.weary > 0.8 && sb.weary > 0.8) || w.battles.length >= 14) {
      const s = w.score;
      return this.endWar(w, s > 0 ? `${sa.townName} had the better of it` : s < 0 ? `${sb.townName} held out` : 'neither side could go on');
    }
    if (idle < 5 || !this.rng.chance(0.15)) return;
    // whoever feels stronger and less tired moves next
    const drive = (x: number, y: number) => this.strength(x) / Math.max(3, this.strength(y)) + this.ambition(x) * 0.5 - this.towns[x].weary * 1.4;
    const da = drive(w.a, w.b);
    const db = drive(w.b, w.a);
    if (Math.max(da, db) < 0.75) return;
    if (da >= db) this.march(w, this.root(w.a), w.b);
    else this.march(w, this.root(w.b), w.a);
  }
  /** The observer's own meddling. */
  makePeace(a: number, b: number): boolean {
    const w = this.warBetween(a, b);
    if (w) this.endWar(w, 'both sides woke one morning and could not remember why');
    return !!w;
  }
  befriend(a: number, b: number) {
    this.makePeace(a, b);
    const t = this.tie(a, b);
    t.v = 80;
    t.allied = this.root(a) !== this.root(b);
    this.event('alliance', a, { b });
  }
  private endWar(w: War, outcome: string) {
    if (w.end >= 0) return;
    w.end = this.day;
    w.outcome = outcome;
    const t = this.tie(w.a, w.b);
    t.truce = Math.max(t.truce, this.day + this.rng.int(4, 9) * DAYS_PER_YEAR);
    t.v = Math.min(t.v, -30);
    this.event('peace', w.a, { b: w.b, s: outcome, n: w.lostA + w.lostB });
    for (const i of [w.a, w.b]) if (!this.ruined[i]) this.towns[i].note('peace', { s: this.towns[i === w.a ? w.b : w.a].townName });
  }
  private tribute() {
    for (const i of this.live()) {
      const L = this.lord[i];
      if (L < 0) continue;
      const pay = Math.max(0, this.towns[i].treasury * 0.12);
      this.towns[i].treasury -= pay;
      this.towns[L].treasury += pay;
      this.tie(i, L).v -= 0.8;
    }
  }
}
function meanOf(list: Person[]): number[] {
  const m = new Array<number>(AXES).fill(0);
  for (const p of list) for (let i = 0; i < AXES; i++) m[i] += p.v[i] / list.length;
  return m;
}
export { TRAVEL_PER_DAY };

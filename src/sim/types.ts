import type { Work } from './works.ts';
import type { Order } from './tools.ts';
import type { Head } from './lore.ts';

export const TICKS_PER_HOUR = 6; // one tick = 10 simulated minutes
export const TICKS_PER_DAY = 144;
export const DAYS_PER_WEEK = 6;
export const DAYS_PER_SEASON = 12;
export const DAYS_PER_YEAR = 48;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;

export type BType =
  | 'house'
  | 'farm'
  | 'workshop'
  | 'market'
  | 'tavern'
  | 'school'
  | 'clinic'
  | 'townhall'
  | 'park'
  | 'plaza';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Building extends Rect {
  id: number;
  type: BType;
  name: string;
  doorX: number;
  doorY: number;
  occupants: number[]; // ids of people inside right now
  // households
  residents: number[];
  food: number; // pantry
  // businesses
  employees: number[];
  slots: number;
  ownerId: number;
  cash: number;
  stockFood: number;
  stockGoods: number;
  priceFood: number;
  priceGoods: number;
  open: [number, number]; // opening hours
  restDay: number; // day of week closed, -1 = never
  closeTick: number; // time of day payroll runs
  wage: number; // per day
  unpaidDays: number;
  soldToday: number;
  consigned: number; // units handed to shops since the last payout
  landlord: number; // who owns a house: a person, or -1 for the town
  arrears: number; // days of unpaid rent
  luck: number; // a business's run of good or bad fortune (log scale)
  knack?: number; // how good whoever runs it turns out to be at running it (log scale)
  strain?: number; // days of not making the wage bill, slowly forgiven
  closed?: boolean; // shut for good, though someone else may take the place on
  made?: number; // how a house is built: 0 posts in the ground, daub and thatch; 1 a frame on stone footings; 2 brick under tiles
  wear?: number; // a house's state: 0 sound, 1 no longer fit to live in
  ruin?: boolean; // fallen in; nobody can live here until it is built anew
  gone?: boolean; // nothing left to see: the plot is grass again
  built?: number; // the day it was finished, or fell in
  work?: Work; // what is being built or mended here
  site?: number; // the building this workshop has taken on, by id
  field?: Rect;
  // tools.ts
  tools?: number; // usable sets of tools kept at a workplace: 1 is enough for one worker
  keen?: number; // the share of them with hardened edges
  carts?: number; // usable carts kept here: 1 is a new one, 0.4 one with four tenths of its days left
  making?: Order[]; // tools and carts being made here, the first one being worked on now
  asked?: number; // 1 when a merchant wanted a cart yesterday and there was none, 2 when it was a boat
  boats?: number; // boats owned here and lying at the shore, counted like the carts (boats.ts)
  stalls?: boolean; // a new town's market place before anything stands on it: they trade off the tail of a cart
  // woods.ts
  logs?: number; // firewood on the stack, in days of an ordinary home's fire
  cold?: boolean; // not enough of it to burn today
  keep?: number; // as many days of it as those who live there like to have by them
  craft?: 'smith' | 'mill'; // a workshop with a forge, or one that grinds
  // iron.ts
  iron?: number; // kilos of bar iron lying here
  old?: number; // and of worn-out iron, waiting for the smith
  kit?: { axe: number; plough: number; saw: number }; // what the sets in `tools` are made up of: how many hands each kind is enough for
  // mills.ts
  flour?: number; // days of flour at a home, for an ordinary one of three people: the part of `food` that has been ground
  power?: 'wind' | 'water'; // what turns the mill; it belongs to `landlord`, and `ownerId` is the miller
  stones?: number; // what is left of its stones and gear: 1 new, 0 worn out
  atMill?: number; // meals of this home's grain that somebody has taken to the mill
  // herds.ts
  herd?: Herd; // the animals that stand here: a farm's own, or what those who live in the house own between them. All noughts where there are none
  hay?: number; // winter feed in store, in days of one grown animal
  lean?: number; // how thin the animals here are, 0 to 1
  yoke?: number; // oxen that pull for this farm today, with those it has hired and without those it has lent
  milk?: number; // today's milk for the small children of the house, in meals
}

export interface Traits {
  open: number; // curiosity
  consc: number; // diligence
  extra: number; // sociability
  agree: number; // kindness
  neuro: number; // volatility
}

export const MOD_KEYS = [
  'productivity',
  'sociability',
  'charm',
  'aggression',
  'fertility',
  'longevity',
  'immunity',
  'appetite',
  'learning',
] as const;
export type ModKey = (typeof MOD_KEYS)[number];
export type Mods = Record<ModKey, number>;

/** A characteristic introduced into the population by the observer. */
export interface TraitDef {
  id: string;
  name: string;
  color: string;
  heritability: number; // chance a child inherits it from a carrier parent
  effects: Partial<Mods>; // multipliers
  introducedDay: number;
}

export interface Rel {
  aff: number; // -1 (hates) .. 1 (loves)
  fam: number; // familiarity 0..1
  rom: number; // romantic interest 0..1
  friend: boolean;
  rival: boolean;
  last: number; // last day they interacted
  told?: number; // how many times these two have talked something over
  owe?: number; // turns of help on a house owed to them, less what they owe back (hands.ts)
}

export type ActKind =
  | 'home'
  | 'sleep'
  | 'eat'
  | 'work'
  | 'school'
  | 'shop'
  | 'social'
  | 'leisure'
  | 'play'
  | 'visit'
  | 'date'
  | 'seekjob'
  | 'clinic'
  | 'steal'
  | 'beg'
  | 'festival'
  | 'protest'
  | 'jailed'
  | 'away'
  | 'raise' // working on a house, for oneself or for a neighbour
  | 'wood' // fetching firewood
  | 'grind'; // at the quern at home, or at the mill, or on the way there and back

export interface Action {
  kind: ActKind;
  dest: number; // building id
  arrived: boolean;
  start: number;
  until: number;
  dur: number;
  with: number; // companion person id or -1
  // fetching wood (woods.ts), to the house `dest`: on the way out until there is a load, cutting while `arrived`, then home with it
  bring?: number; // days of fire they mean to bring
  load?: number; // and what they have on them now
  due?: number; // what they are paid for it, if it is for others
  cart?: boolean; // they have a cart with them
  yard?: number; // whose it is
  // grinding (mills.ts): `bring` is the grain they have to grind or took along, `due` how much of it the mill has done, `load` the flour they take home, all in meals
  sacks?: [number, number][]; // and whose it is: homes, and how much of each
}

/** Compact event record. Turned into prose only when someone looks at it. */
export interface Entry {
  t: number; // tick
  c: string; // code
  o?: number; // other person
  x?: number; // third person
  w?: number; // town these ids belong to, when it is not the town being read
  b?: number; // building
  n?: number; // number
  m?: number; // money
  s?: string; // string
}

export type Goal = 'family' | 'wealth' | 'standing' | 'craft' | 'belonging' | 'peace';
/** Something that mattered: how it felt (v, -1 to 1) and how much (w, 1 to 10). */
export interface Memory {
  t: number;
  c: string;
  o: number; // person it concerns, or -1
  who?: string; // their name, kept when they were left behind in another town
  v: number;
  w: number;
}
/** A lasting conclusion: a grudge or trust toward a person, or a view of the town (o = -1). */
export interface Belief {
  c: string;
  o: number;
  t: number;
}

/** Something people are talking about: a deed, who did it, and whether it flatters them. */
export interface News {
  id: number;
  day: number;
  c: string;
  who: number;
  v: number; // -1 (shameful) .. 1 (admirable)
  heard: number; // how many people know
  told: boolean; // already recorded in the chronicle as common knowledge
  of?: number; // a false story: the true one it grew out of
  by?: number; // whoever told it knowing better, or -1 for an honest muddle
  cleared?: boolean; // the truth came out
}

/** A creed's custom of giving: how much its followers hand over each week, and to whom. */
export interface Tithe {
  to: string;
  n: number;
}
/** A belief system: who began it, where, why, and what it teaches (a point in the space of values). */
export interface Creed {
  id: number;
  name: string;
  color: string;
  v: number[];
  tithe: Tithe | null;
  cause: string; // the memory that started it
  day: number;
  parent: number; // the creed it broke from, or -1
  town: number;
  founder: number;
  founderName: string;
}
export type LawVerb = 'pay' | 'get' | 'free' | 'novote' | 'nooffice' | 'noown' | 'notrade' | 'serve' | 'banish';
/** One rule a town has made for itself: a group, what is done to it, and how much. */
export interface Law {
  who: string;
  does: LawVerb;
  n: number;
  day: number;
  by: number; // who proposed it
  byName: string;
  from: number; // the town it was copied from, or -1
}
/** How a town is ruled: whose voice counts, how the ruler is found, and for how long (0 = life). */
export interface Charter {
  voice: string;
  pick: 'vote' | 'heir' | 'might' | 'lot';
  term: number;
  since: number;
  how: string;
}
/** A person's place in another town: where they came from, or where they went. */
export interface Elsewhere {
  w: number; // town index
  id: number;
}
/** Goods from another town waiting to be sold here on a merchant's account. */
export interface Depot {
  w: number; // the merchant's town
  id: number; // the merchant
  kind: 'food' | 'goods';
  stock: number;
  consigned: number;
}

/** Work on a house that nobody is paid for: which building, how many ticks are still to do, and whom it is a favour to. hands.ts */
export interface Turn {
  b: number;
  n: number;
  for?: number;
  hay?: boolean; // or hay for the animals of the house b: herds.ts
}

/** Animals by kind. Sheep are not kept yet. */
export interface Herd {
  draught: number;
  cows: number;
  sheep: number;
  young: number;
}

export interface Sickness {
  name: string;
  sev: number;
  days: number;
  shed: number; // how infectious this person is with it; varies a great deal between people
  treated?: boolean;
}

export interface Person {
  id: number;
  first: string;
  last: string;
  sex: 'f' | 'm';
  orient: 's' | 'g';
  birthDay: number;
  alive: boolean;
  gone: '' | 'dead' | 'left';
  endDay: number;
  cause: string;
  t: Traits;
  v: number[]; // what they hold to be right: see culture.ts
  root: number[]; // the values they grew up with, which they keep drifting back toward
  h: number[]; // how they have learned to live
  model: number; // whoever they last tried to be more like, or -1
  custom: string[]; // ids of introduced traits carried
  mods: Mods;
  // needs: 1 = fully satisfied
  hunger: number;
  energy: number;
  social: number;
  fun: number;
  comfort: number;
  health: number;
  wear: number; // 0..1: what hard living has done to the body, slow to build and slower to mend
  close: number; // how many living people they could lean on, counted every eight days
  mood: number;
  drink: number; // how far drink has hold of them, 0 to 1; past the middle it feeds itself
  lived?: number; // conversations taken part in since growing up: what a new one is weighed against
  drinker?: boolean;
  key: number; // theirs for life, wherever they live; anything fixed about them by chance hangs on this and not on `id`, which changes with the town
  old?: [number, number][]; // towns they hold a war against, and how much: lived through, or learnt at home
  broken?: boolean; // grew up in a home that came apart
  arts: number; // which better ways of working they know, one bit each (arts.ts)
  early: number; // years of going hungry before the age of twelve
  ache: number; // the slow part of grief: fades over years, not weeks
  moodMod: number;
  away: number; // id of the caravan or army they are travelling with, 0 = in town
  sick: Sickness | null;
  immuneUntil: number;
  caught?: number; // illnesses had so far: each leaves some protection behind
  starving: boolean;
  // economy
  money: number;
  pack: number; // food carried (used by the homeless)
  homeId: number;
  jobId: number;
  owner: boolean;
  skill: number;
  edu: number;
  workTicks: number;
  daysUnemployed: number;
  lastPay: number;
  earned: number; // lifetime
  incomeYear: number; // income so far this year
  incomeLast: number; // income over the last full year
  everMarried: boolean;
  // family
  partnerId: number;
  married: boolean;
  since: number;
  pregnant: number; // days left, 0 = not
  lastBirth: number;
  nurse?: number; // what a child at the breast costs her, as a share of her own needs
  desiredKids: number;
  parents: number[];
  children: number[];
  rels: Map<number, Rel>;
  // body in the world
  x: number;
  y: number;
  rx: number; // render position (tile units)
  ry: number;
  prx: number;
  pry: number;
  inside: number;
  movePts: number;
  act: Action;
  jailUntil: number;
  crimes: number;
  // memory
  // inner life
  memories: Memory[];
  beliefs: Belief[];
  goal: Goal | '';
  goalSince: number;
  unreflected: number; // weight of what has happened since they last took stock
  reflectedAt: number;
  faith: number; // 0..1: belief that life in this town is fair to them
  moneyLast: number; // savings a year ago
  debt: number;
  houses: number; // houses they own, counted each morning
  rep: number; // -1..1: standing in the town, built from what people have heard
  known: number[]; // ids of news items they have heard
  creed: number; // index into the shared list of creeds, or -1
  zeal: number; // 0..1: how firmly they hold it
  pull: number; // how far another creed has won them over
  pullTo: number;
  origin: Elsewhere | null; // where they lived before moving here
  movedTo: Elsewhere | null; // where they went
  cameDay: number; // day they came to this town, if they were not always here
  trips: number; // trading journeys made
  wars: number; // campaigns they have marched in
  protestDay: number; // the day they resolved to join a protest, or -1
  noCredit: number; // day until which lenders will not touch them
  journal: Entry[]; // everything recent
  life: Entry[]; // milestones, kept forever
  turn?: Turn; // what they have said they will do today on a house
  blooms?: number; // how often they have helped to smelt iron (iron.ts)
  beasts?: Herd; // the animals they own, which stand where they live (herds.ts)
  head?: Head; // what they know how to do and what they believe comes of it (lore.ts). Nobody has one while the switches of deeds.ts are off
}

export interface Params {
  taxRate: number;
  welfare: number;
  fertility: number;
  mortality: number;
  sociability: number;
  aggression: number;
  contagion: number;
  harvest: number;
  migration: number;
}

export interface Sample {
  day: number;
  pop: number;
  mood: number;
  employed: number;
  wealth: number;
  gini: number;
  foodPrice: number;
  sick: number;
  births: number;
  deaths: number;
  married: number;
  friendships: number;
  faith: number;
  creed: number; // share of adults following the largest creed
  traits: Record<string, number>;
  houses?: number; // fit to live in; older records have none of these four
  empty?: number;
  sites?: number; // of every kind, going up
  ruins?: number;
}

export interface Fx {
  t: number;
  x: number;
  y: number;
  k: string;
}

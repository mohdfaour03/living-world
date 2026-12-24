// Saving and loading a whole world: every town on the island, the people on its roads, and the
// ties between towns.
//
// A saved world records every person, building and running total, plus the state of the random
// generator, so a loaded town continues exactly as the original would have. The map's static
// parts (terrain, the list of buildable lots) are rebuilt from the seed and then overwritten
// with what was saved.
import type { Simulation } from './sim.ts';
import { Realm } from './realm.ts';
import type { Building, Person, Rel } from './types.ts';
import { oldHerds } from './herds.ts';
import { oldWoods, survey } from './woods.ts';
import { oldHouses, standing } from './works.ts';
import { kept, restore } from './deeds.ts';
import { read } from './lore.ts';

const FORMAT = 7;
const JOURNAL = 60; // entries of each living person's daily journal worth keeping
const INF = '__infinity__';

function packTown(sim: Simulation) {
  return {
    seed: sim.seedText,
    population: sim.population0,
    rng: sim.rng.state,
    townName: sim.townName,
    tick: sim.tick,
    treasury: sim.treasury,
    bank: sim.bank,
    farmFund: sim.farmFund,
    craftFund: sim.craftFund,
    params: sim.params,
    land: sim.land,
    craft: sim.craft,
    depots: sim.depots,
    weary: sim.weary,
    known: sim.known,
    soil: sim.soil,
    reaped: sim.reaped,
    beast: sim.beast,
    usualBread: sim.usualBread,
    tilt: sim.tilt,
    meanValues: sim.meanValues,
    laws: sim.laws,
    charter: sim.charter,
    lastRuler: sim.lastRuler,
    median: sim.median,
    wageLevel: sim.wageLevel,
    chronicle: sim.chronicle,
    history: sim.history,
    seasonMult: sim.seasonMult,
    weather: sim.weather,
    famineDays: sim.famineDays,
    festivalDay: sim.festivalDay,
    outbreak: sim.outbreak,
    birthsToday: sim.birthsToday,
    deathsToday: sim.deathsToday,
    totals: sim.totals,
    sampleStride: sim.sampleStride,
    news: sim.news,
    newsSeq: sim.newsSeq,
    mayor: sim.mayor,
    platform: sim.platform,
    nextElection: sim.nextElection,
    selfRule: sim.selfRule,
    protest: sim.protest,
    protestCooldown: sim.protestCooldown,
    obs: {
      ...sim.obs,
      exposure: Array.from(sim.obs.exposure),
      deaths: Array.from(sim.obs.deaths),
      moodByHour: Array.from(sim.obs.moodByHour),
      moodHours: Array.from(sim.obs.moodHours),
    },
    world: { tiles: Array.from(sim.world.tiles), buildings: sim.world.buildings, full: sim.world.full, noField: sim.world.noField, piece: sim.world.piece, standing: sim.world.standing, far: sim.world.far, taken: sim.world.taken, felled: [...sim.world.felled] },
    // the hour-by-hour journals of the dead are dropped to keep files small; their life stories stay
    people: sim.people.map((p) => ({ ...p, rels: [...p.rels], journal: p.alive ? p.journal.slice(-JOURNAL) : [] })),
    living: sim.living.map((p) => p.id),
    businesses: sim.businesses.map((b) => b.id),
    lore: kept(sim), // the dice of the heads here and the notes of what people are at; left out while no switch of deeds.ts was ever on
  };
}

export function saveRealm(R: Realm): string {
  const data = {
    format: FORMAT,
    opts: R.opts,
    rng: R.rng.state,
    site: R.site,
    lord: R.lord,
    ruined: R.ruined,
    creeds: R.creeds,
    traits: R.traits,
    links: R.links,
    parties: R.parties.map((p) => ({ ...p, group: p.group.map((q) => ({ ...q, rels: [] })) })),
    ties: [...R.ties],
    heard: [...R.heard],
    sky: R.sky,
    wars: R.wars,
    chronicle: R.chronicle,
    stats: R.stats,
    helped: R.helped,
    quays: R.quays,
    seq: R.seq,
    obs: { ...R.obs, ageDays: Array.from(R.obs.ageDays) },
    totals: R.totals,
    towns: R.towns.map(packTown),
    ways: R.region.saveWays(),
    pits: R.region.pits,
  };
  return JSON.stringify(data, (_k, v) => (v === Infinity ? INF : v));
}

/** What newPerson writes last and leaves empty goes to the same place again, so that a loaded world is as fast as before and is saved in the same order. */
const inPlace = <T extends object>(x: T): T => { const { turn, blooms, beasts, lived, caught, ...p } = x as T & Partial<Person>; return { ...p, turn, blooms, beasts, lived, caught } as unknown as T; };
/** What people have been given since older worlds were saved. */
const sinceThen = <T extends { key?: number; id: number; birthDay: number; wear?: number; close?: number; ache?: number; early?: number; drink?: number; arts?: number; nurse?: number; head?: Person['head'] }>(p: T) => inPlace({ ...p, key: p.key ?? Math.abs(p.birthDay) * 7919 + p.id + 1, wear: p.wear ?? 0.15, close: p.close ?? 3, ache: p.ache ?? 0, early: p.early ?? 0, drink: p.drink ?? 0, arts: p.arts ?? 0x0707, nurse: p.nurse ?? 0, ...(p.head && { head: read(p.head) }) }); // a head comes back as plain lists and is made a head again, for people in town and on the road alike

export function loadRealm(json: string): Realm {
  let d: any;
  try {
    d = JSON.parse(json, (_k, v) => (v === INF ? Infinity : v));
  } catch {
    throw new Error('That file is not a saved world.');
  }
  if (!d || (d.format !== FORMAT && d.format !== 6)) throw new Error('That file is not a saved world, or it was saved by a different version.');
  const R = new Realm(d.opts);
  // towns founded since the beginning are laid out again on their sites, then everything is filled in
  for (let i = R.towns.length; i < d.towns.length; i++) R.addTown(d.site[i], 110, true);
  R.rng.state = d.rng;
  R.site = d.site;
  R.lord = d.lord;
  R.ruined = d.ruined;
  R.creeds.length = 0;
  R.creeds.push(...d.creeds);
  R.traits.length = 0;
  R.traits.push(...d.traits);
  Object.assign(R.links, d.links); // older saves simply lack the newer switches: // every town shares this one object
  R.parties = d.parties.map((p: any) => ({ ...p, group: p.group.map((q: any) => ({ ...sinceThen(q), rels: new Map() })) }));
  R.ties = new Map(d.ties);
  R.heard = new Map(d.heard);
  if (d.sky) R.sky = d.sky;
  R.wars = d.wars;
  R.chronicle = d.chronicle;
  R.stats = d.stats;
  R.helped = d.helped;
  R.quays = d.quays ?? R.quays; // saved before there were boats
  R.seq = d.seq;
  R.obs = { ...d.obs, ageDays: Float64Array.from(d.obs.ageDays) };
  R.totals = { ...R.totals, ...d.totals }; // counters added since it was saved start at nought
  d.towns.forEach((t: any, i: number) => unpackTown(R.towns[i], t));
  if (!R.region.loadWays(d.ways)) R.region.connect(R.live().map((k) => R.site[k]));
  R.region.pits = d.pits;
  for (const t of R.towns) survey(t);
  return R;
}

function unpackTown(sim: Simulation, d: any) {
  const w = sim.world;
  w.tiles.set(d.world.tiles);
  w.buildings.length = 0;
  for (const k of Object.keys(w.byType) as (keyof typeof w.byType)[]) w.byType[k].length = 0;
  for (const b of d.world.buildings as Building[]) {
    w.buildings.push(b);
    if (standing(b)) w.byType[b.type].push(b);
  }
  w.full = d.world.full ?? false;
  w.noField = d.world.noField ?? false;
  w.relist();
  w.reset();
  sim.people = (d.people as (Omit<Person, 'rels'> & { rels: [number, Rel][] })[]).map((p) => ({ ...sinceThen(p), rels: new Map(p.rels) }));
  sim.living = (d.living as number[]).map((id) => sim.people[id]);
  sim.businesses = (d.businesses as number[]).map((id) => w.buildings[id]);
  sim.rng.state = d.rng;
  sim.townName = d.townName;
  sim.tick = d.tick;
  sim.treasury = d.treasury;
  sim.bank = d.bank;
  sim.farmFund = d.farmFund;
  sim.craftFund = d.craftFund;
  sim.params = d.params;
  sim.land = d.land;
  sim.craft = d.craft;
  sim.depots = d.depots;
  sim.weary = d.weary;
  sim.known = d.known ?? 0x0707;
  sim.soil = d.soil ?? 1;
  sim.reaped = d.reaped ?? 0;
  sim.usualBread = d.usualBread;
  sim.tilt = d.tilt;
  sim.meanValues = d.meanValues;
  sim.laws = d.laws;
  sim.charter = d.charter;
  sim.lastRuler = d.lastRuler;
  sim.median = d.median;
  sim.wageLevel = d.wageLevel;
  sim.chronicle = d.chronicle;
  sim.history = d.history;
  sim.seasonMult = d.seasonMult;
  sim.weather = d.weather ?? 1;
  sim.famineDays = d.famineDays;
  sim.festivalDay = d.festivalDay;
  sim.outbreak = d.outbreak;
  sim.birthsToday = d.birthsToday;
  sim.deathsToday = d.deathsToday;
  sim.totals = d.totals;
  sim.sampleStride = d.sampleStride;
  sim.news = d.news;
  sim.newsSeq = d.newsSeq;
  sim.mayor = d.mayor;
  sim.platform = d.platform;
  sim.nextElection = d.nextElection;
  sim.selfRule = d.selfRule;
  sim.protest = d.protest;
  sim.protestCooldown = d.protestCooldown;
  sim.obs = {
    ...d.obs,
    exposure: Float64Array.from(d.obs.exposure),
    deaths: Int32Array.from(d.obs.deaths),
    moodByHour: Float64Array.from(d.obs.moodByHour),
    moodHours: Int32Array.from(d.obs.moodHours),
  };
  sim.fx = [];
  // saved before buildings had an age: they get one, as when a world begins, or every roof in the place would give way at once
  if (!w.buildings.some((b) => b.made !== undefined)) oldHouses(sim, false);
  w.felled = new Map(d.world.felled);
  if (d.world.felled) Object.assign(w, { piece: d.world.piece, standing: d.world.standing, far: d.world.far, taken: d.world.taken });
  else oldWoods(sim, false); // and before anybody felled a tree: the woods of a town that always had
  sim.beast = d.beast;
  restore(sim, d.lore);
  if (!sim.beast) oldHerds(sim, false); // and before there were animals: the herd of an old village
}

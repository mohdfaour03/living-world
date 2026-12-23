// Creeds: shared beliefs about how to live, grown out of what happens to people.
//
// A creed begins when someone who has been through too much draws a conclusion from it, and has friends
// who have been through the same. What it teaches is that person's own values, sharpened by whatever
// brought them to it. After that it lives in its followers: it drifts as they do, it splits when a
// circle inside it has moved too far away, and it keeps a custom of giving that can also change.
//
// Behaviour that costs something is a "complex contagion": it takes several exposures from people you
// trust, so it moves through tight circles rather than leaping along chance meetings (Centola 2010).
// And people listen most to those already like them (Axelrod 1997).
// Creeds are held in one list shared by every town, so a belief can travel with merchants and migrants.
import type { Simulation } from './sim.ts';
import { DAYS_PER_YEAR, TICKS_PER_DAY, type Creed, type Person, type Tithe } from './types.ts';
import { clamp, hash2 } from './rng.ts';
import { friendsOf } from './polity.ts';
import { AXES, OWN, SHARE, UNSEEN, near, sayings } from './culture.ts';
import { salience } from './psyche.ts';
import { inGroup } from './law.ts';

const NOUN = ['Ember', 'Still Water', 'Long Road', 'First Light', 'Open Hand', 'Quiet Hour', 'Deep Root', 'Turning Wheel', 'Bright Harvest', 'Unbroken Circle', 'Silver Tide', 'Hollow Hill',
  'Narrow Gate', 'Second Dawn', 'Empty Bowl', 'Standing Stone', 'Shared Loaf', 'Last Harvest', 'Kindled Lamp', 'Winter Seed', 'Honest Scale', 'Sleeping River', 'Far Shore', 'Woven Thread'];
const FORM = ['Way of the', 'Order of the', 'Children of the', 'Keepers of the'];
const COLORS = ['#e76624', '#9887ef', '#00a888', '#d28e05', '#e24d8b', '#338ced', '#0aac23', '#eb6263'];

export const creedOf = (sim: Simulation, p: Person): Creed | null => (p.creed >= 0 ? sim.creeds[p.creed] ?? null : null);
export const teachings = (c: Creed): string[] => sayings(c.v);
export const TITHE_TO: Record<string, string> = { poor: 'the poor, whoever they are', kindred: 'their own poor', elders: 'the old', founder: 'the one who leads them', parents: 'families with small children' };
export const titheText = (t: Tithe | null) => (t && t.n > 0 ? `followers give ${t.n}c a week to ${TITHE_TO[t.to]}` : '');

export function follow(sim: Simulation, p: Person, id: number, by: number, zeal = 0.35) {
  const old = p.creed;
  p.creed = id;
  p.zeal = zeal;
  p.pull = 0;
  p.pullTo = -1;
  sim.refreshMods(p);
  if (id >= 0) sim.milestone(p, old >= 0 ? 'creed_switch' : 'creed_join', { s: sim.creeds[id].name, o: by >= 0 ? by : undefined });
}

/** Two adults have talked warmly. Belief may rub off, a little at a time. */
export function witness(sim: Simulation, a: Person, b: Person, warmth: number, foreign = false) {
  if (!sim.links.talk || (a.creed < 0 && b.creed < 0)) return;
  if (a.creed === b.creed) {
    a.zeal += (0.9 - a.zeal) * 0.012;
    b.zeal += (0.9 - b.zeal) * 0.012;
    // the faithful keep each other to the teaching
    const c = sim.creeds[a.creed];
    const i = sim.rng.int(0, AXES);
    a.v[i] += (c.v[i] - a.v[i]) * 0.022 * a.zeal;
    b.v[i] += (c.v[i] - b.v[i]) * 0.022 * b.zeal;
    return;
  }
  for (const [s, t] of [[a, b], [b, a]] as const) {
    if (s.creed < 0 || sim.rng.next() > s.zeal * 0.5) continue;
    if (t.pullTo !== s.creed) {
      if (t.pull > 0.15) {
        t.pull -= 0.08; // rival voices cancel out
        continue;
      }
      t.pullTo = s.creed;
      t.pull = 0;
    }
    const need = 1 - t.faith; // the let-down listen harder
    const fits = clamp(1 + (near(t.v, sim.creeds[s.creed].v) - 0.62) * 4, 0.1, 1.8); // and it has to ring true
    t.pull += (0.05 + 0.1 * clamp(warmth, 0, 1)) * (0.5 + t.t.open * 0.6) * (0.7 + need * 0.8) * fits;
    // everyone has their own resistance, and some will never be persuaded: that is what leaves room
    // for minorities and unbelievers instead of whole towns thinking alike
    const firm = 0.3 + hash2(t.key, 8100) ** 2 * 6 + (t.creed >= 0 ? t.zeal * 1.1 : 0) + (1 - t.t.open) * 0.3;
    if (t.pull > firm) follow(sim, t, s.creed, foreign ? -1 : s.id);
  }
}

export function makeCreed(sim: Simulation, founder: Person, v: number[], tithe: Tithe | null, parent: number, cause: string): Creed {
  const r = sim.rng;
  // each creed gets its own image, so two are never told apart only by "Order" or "Way"
  const free = NOUN.filter((n) => !sim.creeds.some((c) => c.name.endsWith(n)));
  let name = `${r.pick(FORM)} ${free.length ? r.pick(free) : r.pick(NOUN)}`;
  if (!free.length) for (let k = 0; k < 40 && sim.creeds.some((c) => c.name === name); k++) name = `${r.pick(FORM)} ${r.pick(NOUN).split(' ')[0]} ${r.pick(NOUN).split(' ').pop()}`;
  const c: Creed = {
    id: sim.creeds.length, name, color: COLORS[sim.creeds.length % COLORS.length], v, tithe, cause, day: sim.day, parent,
    town: sim.idx, founder: founder.id, founderName: `${founder.first} ${founder.last}`,
  };
  sim.creeds.push(c);
  follow(sim, founder, c.id, -1, 1);
  founder.life.pop(); // founding says it better than joining
  sim.milestone(founder, 'creed_found', { s: name });
  return c;
}

// ---------------------------------------------------------------- where creeds come from
const SORROWS = new Set(['loss', 'hungry', 'evicted', 'bankrupt', 'battle', 'robbed', 'jailed', 'fired', 'undercut', 'protest_ignored', 'hard_year', 'left_behind', 'burdened', 'banished', 'raided']);
export function burden(sim: Simulation, p: Person): { load: number; worst: string } {
  let load = 0;
  let worst = 'hard_year';
  let ws = 0;
  for (const m of p.memories) {
    if (m.v >= 0 || !SORROWS.has(m.c)) continue;
    const s = -m.v * salience(sim, m);
    load += s;
    if (s > ws) {
      ws = s;
      worst = m.c;
    }
  }
  return { load, worst };
}
/** Called when someone takes stock of their life. Mostly they just carry on. */
export function awaken(sim: Simulation, p: Person) {
  if (!sim.links.life || p.away || p.zeal > 0.55 || sim.day < 24) return;
  const age = sim.age(p);
  if (age < 20 || age > 72 || p.t.open + p.t.extra * 0.7 < 0.95) return;
  const { load, worst } = burden(sim, p);
  if (load < 14) return;
  // a thought like this only becomes a creed among people who have been through something themselves
  const circle = friendsOf(sim, p).filter((f) => sim.age(f) >= 16 && !f.away);
  const ears = circle.filter((f) => f.zeal < 0.6 && burden(sim, f).load > 4);
  if (ears.length < 2) return;
  // and only if nobody here is already saying it
  const v = p.v.slice();
  const mean = sim.meanValues;
  // what sets them apart from the town is what they preach, and hardship sharpens it
  for (let i = 0; i < AXES; i++) v[i] = clamp(v[i] * 1.35 + (v[i] - (mean[i] ?? 0)) * 0.7, -1, 1);
  v[UNSEEN] = clamp(v[UNSEEN] + 0.2, -1, 1);
  for (const s of creedShares(sim)) if (s.share > 0.02 && near(sim.creeds[s.id].v, v) > 0.74) return;
  if (sim.creeds.some((c) => c.town === sim.idx && sim.day - c.day < DAYS_PER_YEAR * 3)) return; // the last one is still the talk of the town
  const r = sim.rng;
  const give = v[SHARE] + r.normal(0, 0.35);
  const tithe: Tithe | null = give < 0 ? (p.t.agree < 0.35 && p.goal === 'wealth' ? { to: 'founder', n: 2 } : null) : { to: v[OWN] > 0.1 ? 'kindred' : r.pick(['poor', 'elders', 'parents']), n: 1 + Math.round(give * 4) };
  const c = makeCreed(sim, p, v, tithe, -1, worst);
  p.memories.push({ t: sim.tick, c: 'vision', o: -1, v: 1, w: 9 });
  for (const f of circle) if (near(f.v, v) + (ears.includes(f) ? 0.12 : 0) + p.t.extra * 0.15 > 0.72) follow(sim, f, c.id, p.id, 0.5);
  sim.note('creed_new', { o: p.id, s: `${c.name}|${worst}` });
  sim.realm?.onCreed(sim, c);
}
/** A circle inside a creed that has drifted out of hearing of it. */
function schism(sim: Simulation, id: number, flock: Person[]) {
  const old = sim.creeds[id];
  let lead: Person | null = null;
  let ls = 0.27;
  for (const p of flock) {
    if (p.away || p.zeal < 0.45 || sim.age(p) < 22 || p.id === old.founder) continue;
    const gap = 1 - near(p.v, old.v);
    const s = gap + p.t.extra * 0.06 + p.rep * 0.05;
    if (s > ls) {
      ls = s;
      lead = p;
    }
  }
  if (!lead) return;
  const p = lead;
  const with_ = friendsOf(sim, p).filter((f) => f.creed === id && !f.away && near(f.v, p.v) > near(f.v, old.v));
  if (with_.length < 4) return;
  const v = p.v.map((x, i) => clamp(x * 1.2 + (x - old.v[i]) * 0.4, -1, 1));
  const r = sim.rng;
  let tithe: Tithe | null = old.tithe ? { ...old.tithe, n: clamp(Math.round(old.tithe.n * r.range(0.4, 1.8)), 0, 8) } : r.chance(0.4) ? { to: 'kindred', n: 1 } : null;
  if (tithe && r.chance(0.3)) tithe.to = r.pick(Object.keys(TITHE_TO));
  if (tithe && !tithe.n) tithe = null;
  const c = makeCreed(sim, p, v, tithe, id, 'schism');
  for (const f of with_) follow(sim, f, c.id, p.id, f.zeal * 0.9);
  sim.note('schism', { o: p.id, s: `${c.name}|${old.name}`, n: with_.length });
  sim.realm?.onCreed(sim, c);
}

/** Once a day per town: belief fades without company, children take after their parents, creeds drift and split. */
export function dailyCreed(sim: Simulation) {
  const r = sim.rng;
  const flock = new Map<number, Person[]>();
  const week = sim.day % 6 === 3;
  const mean = new Array<number>(AXES).fill(0);
  let adults = 0;
  for (const p of sim.living) {
    if (!p.alive) continue;
    if (p.pull > 0) p.pull *= 0.972;
    if (week && sim.age(p) >= 16) {
      adults++;
      for (let i = 0; i < AXES; i++) mean[i] += p.v[i];
    }
    if (p.creed < 0) {
      // children take up what their parents hold, usually
      if (sim.day - p.birthDay === 12 * DAYS_PER_YEAR) {
        const held = p.parents.map((id) => sim.people[id].creed).filter((c) => c >= 0);
        if (held.length && r.chance(0.4 + held.length * 0.2)) follow(sim, p, r.pick(held), p.parents[0], 0.3);
      }
      continue;
    }
    if (!flock.has(p.creed)) flock.set(p.creed, []);
    flock.get(p.creed)!.push(p);
    // it holds longer when it still sounds like something they would say themselves, and when life is hard
    p.zeal *= 0.9945 + clamp((near(p.v, sim.creeds[p.creed].v) - 0.6) * 0.008, -0.004, 0.002);
    if (p.zeal < 0.12) {
      const name = sim.creeds[p.creed].name;
      p.creed = -1;
      p.zeal = 0;
      sim.refreshMods(p);
      sim.milestone(p, 'creed_leave', { s: name });
    }
  }
  if (!week) return;
  if (adults) sim.meanValues = mean.map((x) => x / adults);
  if (sim.living.length < 40) return;
  for (const [id, list] of flock) {
    const c = sim.creeds[id];
    // a teaching becomes what its people make of it
    let w = 0;
    const m = new Array<number>(AXES).fill(0);
    for (const p of list) {
      w += p.zeal;
      for (let i = 0; i < AXES; i++) m[i] += p.v[i] * p.zeal;
    }
    const k = 0.006 * Math.min(1, list.length / 60);
    for (let i = 0; i < AXES; i++) c.v[i] = clamp(c.v[i] + (m[i] / Math.max(0.01, w) - c.v[i]) * k, -1, 1);
    tithes(sim, c, list);
    if (list.length >= 30 && sim.day - c.day > DAYS_PER_YEAR) schism(sim, id, list);
  }
}

/** The custom of giving. Being on the receiving end of one is persuasive. */
function tithes(sim: Simulation, c: Creed, list: Person[]) {
  if (!c.tithe) return;
  let pot = 0;
  for (const p of list) {
    if (p.away || sim.age(p) < 16 || p.money < 40 || sim.rng.next() > 0.3 + p.zeal) continue;
    const n = Math.min(c.tithe.n, p.money * 0.05);
    p.money -= n;
    pot += n;
  }
  if (pot <= 0) return;
  const to = c.tithe.to;
  let who: Person[];
  if (to === 'founder') {
    const f = c.town === sim.idx ? sim.people[c.founder] : null;
    who = f && f.alive ? [f] : list.slice().sort((a, b) => b.zeal - a.zeal).slice(0, 1);
  } else who = sim.living.filter((p) => p.alive && !p.away && sim.age(p) >= 16 && (to === 'kindred' ? p.creed === c.id && inGroup(sim, p, 'poor') : inGroup(sim, p, to)));
  if (!who.length) who = list;
  const each = pot / who.length;
  for (const p of who) {
    p.money += each;
    if (to === 'founder' || each < 0.5) continue;
    p.faith = Math.min(1, p.faith + 0.003);
    if (p.creed === c.id) p.zeal = Math.min(1, p.zeal + 0.01);
    else if (sim.links.talk) {
      if (p.pullTo === c.id) p.pull += 0.06;
      else if (p.pull < 0.1) {
        p.pullTo = c.id;
        p.pull = 0.06;
      }
    }
  }
}

/** Share of a town's adults holding each creed, largest first. */
export function creedShares(sim: Simulation): { id: number; n: number; share: number }[] {
  const m = new Map<number, number>();
  let adults = 0;
  const cut = sim.tick / TICKS_PER_DAY - 16 * DAYS_PER_YEAR;
  for (const p of sim.living) {
    if (!p.alive || p.birthDay > cut) continue;
    adults++;
    if (p.creed >= 0) m.set(p.creed, (m.get(p.creed) ?? 0) + 1);
  }
  return [...m].map(([id, n]) => ({ id, n, share: n / Math.max(1, adults) })).sort((a, b) => b.n - a.n);
}

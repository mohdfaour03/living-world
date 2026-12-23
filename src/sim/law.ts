// Laws and forms of government, made by the people who live under them.
//
// There is no list of laws here, only a small grammar: a group of people, something done to them,
// and how much. Proposals are blind variations: a random sentence, a tweak to a law that exists, or
// a neighbour's law half-remembered. What decides is interest: each person with a voice asks what it
// does to them, to the people they are fond of, and to what they think is right.
//
// Government is built the same way, from three parts: whose voice counts, how the ruler is found, and
// for how long. Rule by assembly, by the rich, by a creed's faithful, by one family or by whoever has
// the most fighters are all points in that space, and a town can move between them by vote, by
// seizure or by uprising. Nothing says which must come next.
import type { Simulation } from './sim.ts';
import { DAYS_PER_YEAR, type Charter, type Law, type LawVerb, type Person } from './types.ts';
import { clamp } from './rng.ts';
import { AXES, FORCE, KIN, NEW, OWN, RULE, SHARE, TOIL, UNSEEN, near } from './culture.ts';
import { election, friendsOf, leaning, townMedian } from './polity.ts';
import { remember } from './psyche.ts';
import { creedShares } from './creed.ts';

// ---------------------------------------------------------------- who
const GROUPS = ['all', 'poor', 'rich', 'landlords', 'tenants', 'owners', 'jobless', 'elders', 'young', 'parents', 'strangers', 'merchants', 'shamed'];
const STRANGER_YEARS = 6;

export function inGroup(sim: Simulation, p: Person, who: string): boolean {
  switch (who) {
    case 'all': return true;
    case 'poor': return p.money < sim.median * 0.4;
    case 'rich': return p.money > sim.median * 3 && p.money > 150;
    case 'landlords': return p.houses > (sim.home(p)?.landlord === p.id ? 1 : 0);
    case 'tenants': { const h = sim.home(p); return !!h && h.landlord !== p.id; }
    case 'owners': return p.owner;
    case 'jobless': return p.jobId < 0 && sim.age(p) < 65;
    case 'elders': return sim.age(p) >= 55;
    case 'young': return sim.age(p) < 28;
    case 'parents': return p.children.some((id) => { const k = sim.people[id]; return k.alive && sim.age(k) < 16; });
    case 'strangers': return !!p.origin && sim.day - p.cameDay < STRANGER_YEARS * DAYS_PER_YEAR;
    case 'merchants': return p.trips > 0;
    case 'shamed': return p.rep < -0.15;
  }
  if (who.startsWith('creed:')) return p.creed === Number(who.slice(6));
  if (who.startsWith('not:')) return p.creed !== Number(who.slice(4));
  return false;
}
export function groupName(sim: Simulation, who: string): string {
  if (who.startsWith('creed:')) return `followers of the ${sim.creeds[Number(who.slice(6))]?.name ?? 'old creed'}`;
  if (who.startsWith('not:')) return `anyone outside the ${sim.creeds[Number(who.slice(4))]?.name ?? 'old creed'}`;
  return ({ all: 'every adult', poor: 'the poor', rich: 'the rich', landlords: 'landlords', tenants: 'tenants', owners: 'business owners', jobless: 'those without work', elders: 'the old', young: 'the young', parents: 'parents of small children', strangers: 'newcomers', merchants: 'travelling merchants', shamed: 'those of bad name' } as Record<string, string>)[who] ?? who;
}

// ---------------------------------------------------------------- what
interface Verb { good: number; w: number; sig: [number, number][]; n?: [number, number]; say: (g: string, n: number) => string }
const VERBS: Record<LawVerb, Verb> = {
  pay: { good: -1, w: 0.4, sig: [], n: [1, 16], say: (g, n) => `${g} must pay ${n}c a week` },
  get: { good: 1, w: 0.4, sig: [], n: [1, 12], say: (g, n) => `${g} receive${single(g)} ${n}c a week` },
  free: { good: 1, w: 0.3, sig: [], say: (g) => `${g} pay${single(g)} no income tax` },
  novote: { good: -1, w: 0.4, sig: [[RULE, 0.25]], say: (g) => `${g} may not vote` },
  nooffice: { good: -1, w: 0.25, sig: [[RULE, 0.15]], say: (g) => `${g} may not rule` },
  noown: { good: -1, w: 0.35, sig: [[OWN, 0.15], [RULE, 0.05]], say: (g) => `${g} may not buy a house` },
  notrade: { good: -1, w: 0.3, sig: [[OWN, 0.15], [NEW, -0.1]], say: (g) => `${g} may not trade with other towns` },
  serve: { good: -1, w: 0.35, sig: [[FORCE, 0.3], [RULE, 0.15]], say: (g) => `${g} ${single(g) ? 'is' : 'are'} called up first in war` },
  banish: { good: -1, w: 0.9, sig: [[OWN, 0.25], [FORCE, 0.2], [SHARE, -0.1]], say: (g) => `${g} ${single(g) ? 'is' : 'are'} to be driven out` },
};
const WEALTHY = new Set(['rich', 'landlords', 'owners', 'merchants']);
const NEEDY = new Set(['poor', 'jobless', 'tenants', 'elders', 'parents', 'strangers', 'young']);
const ALL_VERBS = Object.keys(VERBS) as LawVerb[];
const single = (g: string) => (/^(every|anyone)/.test(g) ? 's' : '');
const HARSH = new Set<LawVerb>(['novote', 'nooffice', 'noown', 'notrade', 'serve', 'banish']);
export function lawText(sim: Simulation, l: Law): string {
  const s = VERBS[l.does].say(groupName(sim, l.who), l.n);
  return s[0].toUpperCase() + s.slice(1);
}
const same = (a: Law, b: Law) => a.who === b.who && a.does === b.does;

/** Does any law of this kind apply to this person? */
export function under(sim: Simulation, p: Person, does: LawVerb): boolean {
  if (!sim.links.law) return false;
  for (const l of sim.laws) if (l.does === does && inGroup(sim, p, l.who)) return true;
  return false;
}

// ---------------------------------------------------------------- how a person weighs it
/** How much someone cares what happens to a group: their own skin first, then the people they know in it. */
function sympathy(sim: Simulation, p: Person, who: string): number {
  if (who === 'all') return 0.35;
  if (inGroup(sim, p, who)) return 1;
  let s = 0;
  let n = 0;
  for (const [id, rl] of p.rels) {
    if (rl.fam < 0.2 || Math.abs(rl.aff) < 0.1) continue;
    const o = sim.people[id];
    if (!o.alive || !inGroup(sim, o, who)) continue;
    s += rl.aff;
    n++;
  }
  let out = n ? (s / n) * Math.min(1, n / 3) : 0;
  if (!sim.links.vote) return out;
  if (who === 'poor' || who === 'jobless') out += p.v[SHARE] * 0.35;
  else if (who === 'rich' || who === 'landlords' || who === 'owners') out -= p.v[SHARE] * 0.35;
  else if (who === 'strangers' || who === 'merchants') out -= p.v[OWN] * 0.5;
  else if (who === 'shamed') out -= 0.12 - p.v[SHARE] * 0.1 + p.v[RULE] * 0.1;
  else if (who.startsWith('creed:')) out -= p.zeal * 0.35 + p.v[OWN] * 0.25;
  else if (who.startsWith('not:')) out -= p.creed === Number(who.slice(4)) ? p.zeal * 0.7 : 0;
  return clamp(out, -1, 1);
}
/** Would this person rather live with the law than without it? */
export function utility(sim: Simulation, p: Person, l: Law): number {
  const V = VERBS[l.does];
  const size = l.n ? 0.4 + l.n / 12 : 1;
  let u = V.good * V.w * size * sympathy(sim, p, l.who);
  if (sim.links.vote) for (const [i, k] of V.sig) u += p.v[i] * k;
  // giving to those who have and giving to those who have not are different acts
  if (sim.links.vote && !V.sig.length) u += V.good * p.v[SHARE] * 0.3 * (WEALTHY.has(l.who) ? -1 : NEEDY.has(l.who) ? 1 : 0);
  const thin = clamp(1.4 - sim.treasury / (sim.living.length * 14), 0, 1); // how empty the town chest looks
  if (l.does === 'pay') u += 0.04 + thin * 0.14;
  if (l.does === 'get' || l.does === 'free') {
    let k = 0;
    for (const q of sim.living) if (q.alive && sim.day - q.birthDay >= 16 * DAYS_PER_YEAR && inGroup(sim, q, l.who)) k++;
    const cost = l.does === 'get' ? (k * l.n * 8) / (sim.treasury + 200) : (k / Math.max(1, sim.living.length)) * 1.2;
    u -= clamp(cost, 0, 2) * 0.2 + thin * 0.3;
  }
  return u - 0.12; // most people need a reason to change anything
}

// ---------------------------------------------------------------- government
const VOICES = ['all', 'all', 'one', 'owners', 'rich', 'landlords', 'elders', 'parents'];
const PICKS: Charter['pick'][] = ['vote', 'heir', 'might', 'lot'];
export const firstCharter = (): Charter => ({ voice: 'all', pick: 'vote', term: 4, since: 0, how: 'custom' });

export function charterName(sim: Simulation, c: Charter): string {
  const by = { vote: 'elected ruler', heir: 'ruling family', might: 'strongman', lot: 'ruler drawn by lot' }[c.pick];
  if (c.voice === 'one') return c.pick === 'heir' ? 'Rule by one family' : c.pick === 'might' ? 'Rule by the strongest' : c.pick === 'vote' ? 'Rule by one elected' : 'Rule by one drawn by lot';
  if (c.voice === 'all') return c.pick === 'vote' ? 'Town assembly' : `Assembly under a ${by}`;
  if (c.voice.startsWith('creed:')) return `Rule by the ${sim.creeds[Number(c.voice.slice(6))]?.name ?? 'faithful'}`;
  const g = groupName(sim, c.voice).replace(/^the /, '');
  return c.pick === 'vote' ? `Council of ${g}` : `Council of ${g} under a ${by}`;
}
export function charterText(sim: Simulation, c: Charter): string {
  const voice = c.voice === 'one' ? 'The ruler alone decides' : `Laws are decided by ${groupName(sim, c.voice)}`;
  const pick = { vote: 'the ruler is elected', heir: 'power passes from parent to child', might: 'whoever has the most fighters rules', lot: 'the ruler is drawn by lot' }[c.pick];
  return `${voice}; ${pick}, ${c.term ? `every ${c.term} years` : 'for life'}.`;
}
export function rulerTitle(sim: Simulation): string {
  const c = sim.charter;
  return c.voice.startsWith('creed:') ? 'High keeper' : c.pick === 'vote' ? 'Mayor' : c.pick === 'heir' ? 'Hereditary ruler' : c.pick === 'might' ? 'Strongman' : 'Steward';
}
export function hasVoice(sim: Simulation, p: Person): boolean {
  if (!p.alive || sim.age(p) < 18 || p.jailUntil > sim.tick) return false;
  const c = sim.charter;
  if (c.voice === 'one' ? p.id !== sim.mayor : !inGroup(sim, p, c.voice)) return false;
  return p.id === sim.mayor || !under(sim, p, 'novote');
}
function fit(sim: Simulation, p: Person, c: Charter): number {
  const v = sim.links.vote ? p.v : ZERO;
  const narrow = c.voice === 'all' ? 0 : c.voice === 'one' ? 1 : 0.6;
  const mine = c.voice === 'one' ? p.id === sim.mayor : inGroup(sim, p, c.voice);
  let u = (mine ? 0.22 : 0) + v[RULE] * (narrow - 0.3) * 0.9;
  if (c.voice !== 'one' && c.voice !== 'all' && !mine) u += sympathy(sim, p, c.voice) * 0.3;
  if (c.voice.startsWith('creed:')) u += v[UNSEEN] * 0.35 + (p.creed === Number(c.voice.slice(6)) ? p.zeal * 0.4 : -p.zeal * 0.2);
  if (c.voice === 'rich' || c.voice === 'owners' || c.voice === 'landlords') u += v[TOIL] * 0.1 - v[SHARE] * 0.3;
  if (c.pick === 'vote') u += 0.12 - v[RULE] * 0.15;
  else if (c.pick === 'heir') u += v[RULE] * 0.2 + v[KIN] * 0.15 - v[NEW] * 0.15 + (p.id === sim.mayor && p.children.length ? 0.35 : 0);
  else if (c.pick === 'might') u += v[FORCE] * 0.35 - 0.08;
  else u += v[SHARE] * 0.12 - v[RULE] * 0.1 - 0.02;
  if (!c.term) u += p.id === sim.mayor ? 0.3 : v[RULE] * 0.12 - 0.08;
  return u;
}
const ZERO = new Array<number>(AXES).fill(0);
const creedsHere = (sim: Simulation) => creedShares(sim).filter((c) => c.share > 0.08).slice(0, 3).map((c) => c.id);

function draftCharter(sim: Simulation): Charter {
  const r = sim.rng;
  const c: Charter = { ...sim.charter };
  if (r.chance(0.3)) {
    // something seen working down the road
    const o = neighbourTown(sim);
    if (o && !o.charter.voice.startsWith('creed:')) return { ...o.charter };
  }
  const k = r.int(0, 4);
  if (k !== 1) {
    const here = creedsHere(sim);
    c.voice = here.length && r.chance(0.3) ? `creed:${r.pick(here)}` : r.pick(VOICES);
  }
  if (k !== 0) c.pick = r.pick(PICKS);
  if (k >= 2) c.term = r.chance(0.35) ? 0 : r.int(2, 9);
  return c;
}
const alike = (a: Charter, b: Charter) => a.voice === b.voice && a.pick === b.pick && a.term === b.term;

/** Put a new order in place. */
export function install(sim: Simulation, c: Charter, how: string, ruler: Person | null, by: Person | null) {
  const before = sim.charter;
  sim.charter = { ...c, since: sim.day, how };
  sim.totals.regimes++;
  sim.note('regime', { s: charterName(sim, sim.charter), o: by ? by.id : undefined });
  sim.realm?.event('regime', sim.idx, { s: charterName(sim, sim.charter), n: how === 'seized' ? 1 : how === 'risen' ? 2 : how === 'imposed' ? 3 : 0, p: by ? { w: sim.idx, id: by.id } : undefined });
  if (ruler) enthrone(sim, ruler);
  else if (before.pick !== c.pick || sim.mayor < 0 || c.voice.startsWith('creed:')) seat(sim);
  else sim.nextElection = c.term ? sim.day + c.term * DAYS_PER_YEAR : Number.MAX_SAFE_INTEGER;
}
export function enthrone(sim: Simulation, p: Person) {
  const again = sim.mayor === p.id;
  sim.mayor = p.id;
  sim.platform = leaning(p, townMedian(sim));
  sim.nextElection = sim.charter.term ? sim.day + sim.charter.term * DAYS_PER_YEAR : Number.MAX_SAFE_INTEGER;
  if (!again) {
    sim.milestone(p, 'took_power', { s: charterName(sim, sim.charter) });
    remember(sim, p, 'elected', -1, 1, 7);
  }
  const hall = sim.world.byType.townhall[0];
  if (hall && !p.owner && p.jobId !== hall.id) {
    if (p.jobId >= 0) sim.leaveJob(p, 'quit');
    sim.hire(p, hall, true);
  }
}
function eligible(sim: Simulation, p: Person) {
  const a = sim.age(p);
  return p.alive && !p.away && a >= 20 && a <= 74 && p.jailUntil < sim.tick && !under(sim, p, 'nooffice') && (!sim.charter.voice.startsWith('creed:') || inGroup(sim, p, sim.charter.voice));
}
/** Those who would stand behind someone with more than words. */
export function band(sim: Simulation, p: Person): Person[] {
  const out: Person[] = [];
  for (const [id, rl] of p.rels) {
    const o = sim.people[id];
    if (!o.alive || o.away || sim.age(o) < 17 || sim.age(o) > 55) continue;
    const pull = rl.aff + (p.creed >= 0 && o.creed === p.creed ? (o.zeal + p.zeal) * 0.4 : 0) + p.rep * 0.3 + (sim.links.vote ? o.v[FORCE] * 0.3 : 0) + (0.5 - o.faith) * 0.6;
    if (pull > 0.55) out.push(o);
  }
  return out;
}
/** Fill the empty chair in whatever way this town fills it. */
export function seat(sim: Simulation) {
  const c = sim.charter;
  const old = sim.mayor >= 0 ? sim.people[sim.mayor] : sim.lastRuler >= 0 ? sim.people[sim.lastRuler] : null;
  if (c.pick === 'vote') return election(sim);
  const pool = sim.living.filter((p) => eligible(sim, p));
  if (!pool.length) {
    // the last of the faithful are gone, and their order with them
    if (sim.living.length && sim.charter.voice !== 'all') install(sim, { ...firstCharter(), voice: 'all' }, 'voted', null, null);
    return;
  }
  let next: Person | null = null;
  if (c.pick === 'heir') {
    if (old) {
      if (old.alive && pool.includes(old)) next = old;
      else {
        const kin = [...old.children, ...old.parents.flatMap((id) => sim.people[id].children)].map((id) => sim.people[id]).filter((k) => k.id !== old.id && pool.includes(k));
        next = kin[0] ?? (old.partnerId >= 0 && pool.includes(sim.people[old.partnerId]) ? sim.people[old.partnerId] : null);
      }
    }
  } else if (c.pick === 'lot') {
    const drawn = c.voice === 'all' || c.voice === 'one' ? pool : pool.filter((p) => inGroup(sim, p, c.voice));
    next = sim.rng.pick(drawn.length ? drawn : pool);
  }
  // no heir, or a town where strength decides
  next ??= pool.map((p) => ({ p, s: band(sim, p).length + p.rep * 4 + (p.v[FORCE] + p.t.extra) * 2 })).sort((a, b) => b.s - a.s)[0].p;
  enthrone(sim, next);
  sim.note('new_ruler', { o: next.id, s: rulerTitle(sim) });
}

// ---------------------------------------------------------------- making law
function neighbourTown(sim: Simulation): Simulation | null {
  const R = sim.realm;
  if (!R) return null;
  let best: Simulation | null = null;
  let bs = -9;
  for (const j of R.live()) {
    if (j === sim.idx) continue;
    const S = R.stats[j];
    if (!S) continue;
    // people look to places that are doing well and that they do not hate
    const s = S.faith + S.employed - S.hungry * 4 + R.tie(sim.idx, j).v * 0.004 - R.route(sim.idx, j).days * 0.08 + sim.rng.next() * 0.8;
    if (s > bs) {
      bs = s;
      best = R.towns[j];
    }
  }
  return best;
}
function randomGroup(sim: Simulation): string {
  const r = sim.rng;
  if (r.chance(0.25)) {
    const here = creedsHere(sim);
    if (here.length) return (r.chance(0.6) ? 'creed:' : 'not:') + r.pick(here);
  }
  return r.pick(GROUPS);
}
/** One possible law. Blind: nothing here knows whether it is a good idea. */
export function draft(sim: Simulation): Law {
  const r = sim.rng;
  const amount = (does: LawVerb) => { const n = VERBS[does].n; return n ? r.int(n[0], n[1] + 1) : 0; };
  let l: Law | null = null;
  let from = -1;
  const roll = r.next();
  if (roll < 0.25 && sim.laws.length) l = { ...r.pick(sim.laws) };
  else if (roll < 0.5) {
    const o = neighbourTown(sim);
    if (o && o.laws.length) {
      l = { ...r.pick(o.laws) };
      from = o.idx;
    }
  }
  if (l) {
    // half-remembered, or deliberately bent
    const k = r.next();
    if (k < 0.2) l.who = randomGroup(sim);
    else if (k < 0.3) l.does = r.pick(ALL_VERBS);
    if (VERBS[l.does].n) l.n = clamp(Math.round((l.n || amount(l.does)) * r.range(0.6, 1.6)), 1, 16);
    else l.n = 0;
  } else {
    const does = r.pick(ALL_VERBS);
    l = { who: randomGroup(sim), does, n: amount(does), day: 0, by: -1, byName: '', from: -1 };
  }
  l.from = from;
  return l;
}
function lawful(sim: Simulation, l: Law): boolean {
  if (l.who === 'all' && (HARSH.has(l.does) || l.does === 'free')) return false;
  let k = 0;
  let n = 0;
  for (const p of sim.living) {
    if (!p.alive || sim.age(p) < 16) continue;
    n++;
    if (inGroup(sim, p, l.who)) k++;
  }
  if (!k) return false;
  if (l.who.startsWith('creed:') && k < n * 0.05) return false;
  if (l.who.startsWith('not:') && k > n * 0.8) return false; // too few of the faithful to be "us"
  return l.does !== 'banish' || (k / n < 0.3 && n > 60); // nobody can throw out half a town
}
export function enact(sim: Simulation, l: Law, by: Person, yes: number, of: number) {
  const i = sim.laws.findIndex((x) => same(x, l));
  const law: Law = { ...l, day: sim.day, by: by.id, byName: `${by.first} ${by.last}` };
  if (i >= 0) sim.laws[i] = law;
  else sim.laws.push(law);
  sim.totals.laws++;
  sim.note('law', { o: by.id, s: lawText(sim, law), n: yes, m: of });
  sim.milestone(by, 'law_made', { s: lawText(sim, law) });
  if (l.does === 'banish') sim.realm?.event('law', sim.idx, { s: lawText(sim, law), p: { w: sim.idx, id: by.id } });
}
function repeal(sim: Simulation, l: Law) {
  sim.laws = sim.laws.filter((x) => x !== l);
  sim.note('law_gone', { s: lawText(sim, l) });
}

/** Four times a year those with a voice meet. A few of them bring something. */
export function assembly(sim: Simulation) {
  const r = sim.rng;
  if (!sim.selfRule) return;
  sim.laws = sim.laws.filter((l) => sim.living.some((p) => p.alive && inGroup(sim, p, l.who)) || !/:/.test(l.who));
  const voters = sim.living.filter((p) => hasVoice(sim, p));
  if (!voters.length) return;
  const speakers = voters
    .map((p) => ({ p, s: p.t.extra + p.rep + (p.goal === 'standing' ? 0.5 : 0) + (p.faith < 0.4 ? 0.3 : 0) + (p.id === sim.mayor ? 0.8 : 0) + r.next() * 1.2 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);
  for (const { p } of speakers) {
    let best: Law | null = null;
    let bu = 0.1;
    for (let k = 0; k < 6; k++) {
      const l = draft(sim);
      if (!lawful(sim, l) || sim.laws.some((x) => same(x, l) && x.n === l.n)) continue;
      const u = utility(sim, p, l);
      if (u > bu) {
        bu = u;
        best = l;
      }
    }
    if (!best) continue;
    let yes = 0;
    for (const v of voters) if (utility(sim, v, best) > 0) yes++;
    if (yes > voters.length / 2) {
      enact(sim, best, p, yes, voters.length);
      break;
    }
    if (yes > voters.length * 0.3) sim.log(p, 'law_lost', { s: lawText(sim, best) });
  }
  // old laws come up for a second look, and have to earn their place again
  for (const l of sim.laws.length > 8 ? sim.laws.slice(0, 3) : r.shuffle(sim.laws.slice()).slice(0, 1)) {
    let keep = 0;
    for (const v of voters) if (utility(sim, v, l) > -0.2) keep++; // and habit is on their side
    if (keep < voters.length / 2) repeal(sim, l);
  }
  // now and then the talk is about the rules themselves; the angrier the town, the more often
  const S = sim.history[sim.history.length - 1]?.faith ?? 0.6;
  if (r.chance(0.12 + clamp(0.6 - S, 0, 0.4))) {
    const c = draftCharter(sim);
    if (alike(c, sim.charter)) return;
    let yes = 0;
    for (const v of voters) if (fit(sim, v, c) - fit(sim, v, sim.charter) + (0.55 - v.faith) * 0.5 - 0.14 > 0) yes++;
    if (yes > voters.length * 0.6) install(sim, c, 'voted', null, speakers[0].p);
  }
}

/** The order a set of people would choose if they had to start again. */
export function chooseCharter(sim: Simulation, crowd: Person[], tries = 10): Charter {
  let best = sim.charter;
  let bu = -Infinity;
  for (let k = 0; k < tries; k++) {
    const c = k ? draftCharter(sim) : { ...sim.charter };
    let u = 0;
    for (const p of crowd) u += fit(sim, p, c);
    if (u > bu) {
      bu = u;
      best = c;
    }
  }
  return best;
}
/** What an angry square asks for. */
export function demand(sim: Simulation, crowd: Person[]): Law | null {
  let best: Law | null = null;
  let bu = 0.02;
  for (let k = 0; k < 14; k++) {
    const l = draft(sim);
    if (!lawful(sim, l)) continue;
    let u = 0;
    for (const p of crowd) u += utility(sim, p, l);
    u /= crowd.length;
    if (u > bu) {
      bu = u;
      best = l;
    }
  }
  return best;
}
/** The crowd has thrown the ruler out. */
export function uprising(sim: Simulation, crowd: Person[]) {
  sim.lastRuler = -1;
  sim.mayor = -1;
  const c = chooseCharter(sim, crowd, 14);
  const lead = crowd.slice().sort((a, b) => b.rep + b.t.extra - a.rep - a.t.extra)[0];
  if (alike(c, sim.charter)) return seat(sim);
  install(sim, c, 'risen', null, lead ?? null);
}

/** Weekly: is there someone with enough friends and nerve to simply take the town? */
export function plots(sim: Simulation) {
  if (!sim.selfRule || sim.day < DAYS_PER_YEAR || sim.day - sim.charter.since < DAYS_PER_YEAR * 2) return;
  const ruler = sim.mayor >= 0 ? sim.people[sim.mayor] : null;
  let loyal = 0;
  let adults = 0;
  for (const p of sim.living) {
    if (!p.alive || sim.age(p) < 18) continue;
    adults++;
    if (p.faith > 0.5 && !p.away) loyal++;
  }
  if (adults < 40) return;
  let who: Person | null = null;
  let men: Person[] = [];
  for (const p of sim.living) {
    if (!eligible(sim, p) || p.id === sim.mayor || p.faith > 0.6) continue;
    if (p.protestDay < 0 && p.faith > 0.5) continue;
    const drive = (1 - p.t.agree) * 0.6 + (p.goal === 'standing' ? 0.45 : 0) + (sim.links.vote ? p.v[FORCE] * 0.4 : 0) + p.h[3] * 0.25 + (0.5 - p.faith) * 0.8;
    if (drive < 0.75) continue;
    const b = band(sim, p);
    if (b.length > men.length) {
      men = b;
      who = p;
    }
  }
  if (!who) return;
  // loyal townsfolk stand in the way, and more of them when the ruler is well thought of
  const guard = adults * 0.03 + loyal * (0.1 + clamp(ruler?.rep ?? 0, -0.5, 0.5) * 0.05) * (1 - sim.weary * 0.4);
  if (men.length < guard) return;
  const p = who;
  const old = ruler;
  // whatever order suits the one who took it
  sim.mayor = p.id;
  let best = sim.charter;
  let bu = -Infinity;
  for (let k = 0; k < 12; k++) {
    const c = draftCharter(sim);
    const u = fit(sim, p, c);
    if (u > bu) {
      bu = u;
      best = c;
    }
  }
  sim.mayor = old ? old.id : -1;
  install(sim, best, 'seized', p, p);
  sim.totals.coups++;
  sim.note('coup', { o: p.id, x: old ? old.id : undefined, n: men.length });
  sim.milestone(p, 'seized_power', { n: men.length });
  if (old && old.alive) {
    sim.milestone(old, 'ousted');
    const rl = sim.rel(old, p.id);
    rl.aff = Math.min(rl.aff, -0.6);
  }
  const mean = (v: number[]) => near(v, p.v);
  for (const q of sim.living) if (q.alive && q.id !== p.id) q.faith = clamp(q.faith + (men.includes(q) ? 0.12 : (mean(q.v) - 0.68) * 0.4), 0, 1);
}

// ---------------------------------------------------------------- living under it
/** Weekly: levies, grants and banishments, and what people make of being singled out. */
export function applyLaws(sim: Simulation) {
  sim.median = townMedian(sim);
  if (!sim.links.law || !sim.laws.length) return;
  const out: Person[] = [];
  for (const l of sim.laws) {
    const V = VERBS[l.does];
    for (const p of sim.living) {
      if (!p.alive || p.away || sim.age(p) < 16 || !inGroup(sim, p, l.who)) continue;
      if (l.does === 'pay') {
        const amt = Math.min(l.n, Math.max(0, p.money - 12));
        p.money -= amt;
        p.incomeYear -= amt;
        sim.treasury += amt;
        sim.totals.levied += amt;
        if (amt > p.lastPay * 0.8 && l.who !== 'all') remember(sim, p, 'burdened', -1, -0.4, 1.2);
      } else if (l.does === 'get') {
        if (sim.treasury < l.n + sim.living.length * 3) continue;
        sim.treasury -= l.n;
        p.money += l.n;
        p.incomeYear += l.n;
        sim.totals.granted += l.n;
      } else if (l.does === 'banish' && sim.age(p) >= 18 && p.id !== sim.mayor && sim.rng.chance(0.3)) out.push(p);
      // A law also says what the town thinks is right. Those who trust the town come round to it, those who do not dig in
      // (Lane, Nosenzo & Sonderegger 2023 for the first; Parisi & von Wangenheim 2006 for the second).
      if (l.who !== 'all') p.faith = clamp(p.faith + V.good * V.w * 0.006, 0, 1);
    }
  }
  if (sim.links.life) for (const l of sim.laws) {
    const V = VERBS[l.does];
    const sig: [number, number][] = V.sig.length ? V.sig : [[SHARE, V.good * (WEALTHY.has(l.who) ? -0.2 : NEEDY.has(l.who) ? 0.2 : 0)]];
    for (const p of sim.living) {
      if (!p.alive || p.away || sim.age(p) < 14) continue;
      const k = p.faith > 0.5 ? (p.faith - 0.5) * 0.05 : p.faith < 0.3 ? (p.faith - 0.3) * 0.05 : 0;
      if (k) for (const [i, s] of sig) p.v[i] = clamp(p.v[i] + s * k * (1 - Math.abs(p.v[i])), -1, 1);
    }
  }
  for (const p of out) if (p.alive && sim.realm) sim.realm.expel(sim, p);
}
export { friendsOf };

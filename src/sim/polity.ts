// Public life: what the town says about people, who it elects, and when it takes to the square.
//
// Three mechanisms from the modelling literature, joined up:
//  - reputation carried by word of mouth, which is what lets cooperation and shunning work among
//    people who have never dealt with each other directly (Nowak & Sigmund 1998);
//  - collective action by thresholds: each person joins once enough of the people they know have,
//    so tiny differences decide whether a protest fizzles or fills the square (Granovetter 1978);
//  - grievance as hardship multiplied by lost faith in the town's fairness (Epstein 2002).
import type { Simulation } from './sim.ts';
import { DAYS_PER_YEAR, type News, type Person } from './types.ts';
import { clamp } from './rng.ts';
import { holds, remember } from './psyche.ts';
import { FORCE, RULE, SHARE, near } from './culture.ts';
import { demand, enact, hasVoice, inGroup, seat, under, uprising } from './law.ts';

// ---------------------------------------------------------------- news and reputation
function know(p: Person, id: number) {
  p.known.push(id);
  if (p.known.length > 10) p.known.shift();
}
export function findNews(sim: Simulation, id: number): News | null {
  const first = sim.news[0];
  if (!first) return null;
  return sim.news[id - first.id] ?? null;
}
function learn(sim: Simulation, p: Person, n: News, trust: number) {
  if (p.id === n.who || p.known.includes(n.id)) return false;
  know(p, n.id);
  n.heard++;
  const rl = sim.rel(p, n.who);
  rl.aff = clamp(rl.aff + n.v * 0.12 * trust, -1, 1);
  const subject = sim.people[n.who];
  // a story the whole town has heard moves someone's standing by about half its weight
  subject.rep = clamp(subject.rep + (n.v * 0.5) / Math.max(50, sim.living.length), -1, 1);
  // only a scandal that has reached much of the town makes the chronicle
  if (!n.told && n.v <= -0.6 && n.heard >= Math.max(30, sim.living.length * 0.4)) {
    n.told = true;
    sim.note('word_spread', { o: n.who, s: n.c, n: n.heard });
  }
  return true;
}
/** Something worth talking about has happened. Those who saw it know; the rest hear in time, or never. */
export function spread(sim: Simulation, c: string, who: Person, v: number, witnesses: Person[]) {
  const n: News = { id: sim.newsSeq++, day: sim.day, c, who: who.id, v, heard: 0, told: false };
  sim.news.push(n);
  if (sim.news.length > 240) sim.news.shift();
  for (const w of witnesses) if (w.alive && sim.day - w.birthDay >= 12 * DAYS_PER_YEAR) learn(sim, w, n, 1);
}
/** Stories change in the telling. Now and then the wrong name gets attached; now and then somebody means it to. */
function garble(sim: Simulation, a: Person, b: Person, n: News): News {
  const r = sim.rng;
  if (n.v > -0.3 || n.of !== undefined) return n;
  let other: Person | undefined;
  let by = -1;
  if (r.chance(0.02 * (1.6 - a.t.agree))) {
    const foe = a.beliefs.find((x) => x.c === 'grudge' && x.o >= 0 && x.o !== b.id && x.o !== n.who && sim.people[x.o].alive);
    if (foe && r.chance(0.5 - a.v[RULE] * 0.3)) {
      other = sim.people[foe.o];
      by = a.id;
    }
  }
  if (!other && r.chance(0.006)) {
    // an honest muddle lands on someone who could be mistaken for them: a relative, a housemate, a workmate
    const s = sim.people[n.who];
    const near = sim.living.filter((q) => q.alive && !q.away && q !== s && q !== b && q !== a && sim.age(q) >= 14 && (q.last === s.last || (s.homeId >= 0 && q.homeId === s.homeId) || (s.jobId >= 0 && q.jobId === s.jobId)));
    if (near.length) other = r.pick(near);
  }
  if (!other || (n.c === 'thief' && other.crimes)) return n; // some mud is true
  const f: News = { id: sim.newsSeq++, day: sim.day, c: n.c, who: other.id, v: n.v, heard: 0, told: false, of: n.id, by };
  sim.news.push(f);
  if (sim.news.length > 240) sim.news.shift();
  sim.totals.rumours = (sim.totals.rumours ?? 0) + 1;
  if (by >= 0) {
    know(a, f.id);
    sim.log(a, 'lied', { o: other.id, s: n.c, x: b.id });
  }
  return f;
}

/** Once a day: some false stories come apart. A name is cleared, but some of the mud sticks. */
export function clearNames(sim: Simulation) {
  for (const n of sim.news) {
    if (n.of === undefined || n.cleared || n.heard < 5 || sim.day - n.day < 5 || !sim.rng.chance(0.05)) continue;
    n.cleared = true;
    const s = sim.people[n.who];
    if (!s.alive) continue;
    for (const p of sim.living) {
      if (!p.alive || p === s || !p.known.includes(n.id)) continue;
      const rl = p.rels.get(s.id);
      if (rl) rl.aff = clamp(rl.aff - n.v * 0.07, -1, 1);
    }
    s.rep = clamp(s.rep - (n.v * 0.3 * n.heard) / Math.max(50, sim.living.length), -1, 1);
    const liar = n.by !== undefined && n.by >= 0 ? sim.people[n.by] : null;
    sim.milestone(s, 'cleared', { s: n.c, n: n.heard, ...(liar ? { x: liar.id } : {}) });
    if (liar && liar.alive) {
      remember(sim, s, 'slandered', liar.id, -1, 8);
      liar.rep = clamp(liar.rep - 0.12, -1, 1);
      sim.milestone(liar, 'found_out', { o: s.id });
    }
    if (n.heard >= 12) sim.note('cleared', { o: s.id, s: n.c, n: n.heard, ...(liar ? { x: liar.id } : {}) });
  }
}

/** In conversation, a passes on the freshest thing they know that b has not heard. */
export function tell(sim: Simulation, a: Person, b: Person, trust: number): News | null {
  for (let i = a.known.length - 1; i >= 0; i--) {
    const n = findNews(sim, a.known[i]);
    if (!n || n.id !== a.known[i]) {
      a.known.splice(i, 1); // too old to matter any more
      continue;
    }
    if (n.who === b.id || b.known.includes(n.id) || n.cleared) continue;
    // whoever knows what really happened is not taken in, and good news is the first to be left out
    // (negative stories survive retelling best: Bebbington et al. 2017)
    if (n.of !== undefined && b.known.includes(n.of)) continue;
    if (n.v > 0 && sim.rng.chance(0.3)) continue;
    const said = garble(sim, a, b, n);
    if (learn(sim, b, said, trust)) return said;
  }
  return null;
}
export function friendsOf(sim: Simulation, p: Person): Person[] {
  const out: Person[] = [];
  for (const [oid, rl] of p.rels) if (rl.friend && sim.people[oid].alive) out.push(sim.people[oid]);
  return out;
}

// ---------------------------------------------------------------- politics
function adultsOf(sim: Simulation): Person[] {
  return sim.living.filter((p) => p.alive && sim.day - p.birthDay >= 18 * DAYS_PER_YEAR);
}
function medianMoney(adults: Person[]) {
  const a = adults.map((p) => p.money).sort((x, y) => x - y);
  return a.length ? a[a.length >> 1] : 100;
}
/** 0 = leave people to fend for themselves, 1 = tax the comfortable and help the poor. */
export function leaning(p: Person, median: number, beliefs = true): number {
  return clamp(
    0.5 + (beliefs ? p.v[SHARE] * 0.35 : 0) + (0.6 - p.faith) * 0.8 + clamp((median - p.money) / (median * 4 + 1), -0.3, 0.2) + (p.t.agree - 0.5) * 0.2 - (p.owner ? 0.15 : 0),
    0,
    1,
  );
}
export function townMedian(sim: Simulation) {
  return medianMoney(adultsOf(sim));
}
export const platformName = (w: number) => (w > 0.58 ? 'reformer' : w < 0.42 ? 'steward' : 'moderate');

export function election(sim: Simulation) {
  const adults = adultsOf(sim);
  sim.nextElection = sim.charter.term ? sim.day + sim.charter.term * DAYS_PER_YEAR : Number.MAX_SAFE_INTEGER;
  if (adults.length < 10) return;
  const median = medianMoney(adults);
  const standing = (p: Person) => {
    let friends = 0;
    for (const rl of p.rels.values()) if (rl.friend) friends++;
    return p.rep * 2 + friends * 0.06 + (p.goal === 'standing' ? 0.6 : 0) + p.t.extra * 0.3 + (p.id === sim.mayor ? 0.3 : 0);
  };
  // whoever is in office is thanked for good times and blamed for bad ones, whether or not it was their doing
  // (economic voting; food and oil shocks do the same to real incumbents)
  const now = sim.world.byType.market[0]?.priceFood ?? 1.5;
  const times = clamp(Math.log(sim.usualBread / now) * 0.9 + ((sim.history[sim.history.length - 1]?.employed ?? 0.9) - 0.88) * 1.5, -0.6, 0.3);
  // someone in office nearly always stands again, and being known to everybody is worth something in itself
  const again0 = sim.mayor >= 0 && sim.rng.chance(0.88);
  const candidates = adults
    .filter((p) => {
      const a = sim.age(p);
      return a >= 25 && a <= 72 && p.jailUntil < sim.tick && !p.away && !under(sim, p, 'nooffice') && (!sim.charter.voice.startsWith('creed:') || inGroup(sim, p, sim.charter.voice));
    })
    .map((p) => ({ p, s: standing(p) + (p.id === sim.mayor ? (again0 ? 9 : -9) : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map((c) => ({ p: c.p, want: leaning(c.p, median, sim.links.vote), votes: 0 }));
  if (candidates.length < 2) return;
  // where only the ruler has a say in law, everyone still has a say in who that is
  const voters = sim.charter.voice === 'one' ? adults.filter((p) => !under(sim, p, 'novote')) : adults.filter((p) => hasVoice(sim, p));
  for (const v of voters.length ? voters : adults) {
    const w = leaning(v, median, sim.links.vote);
    let best = candidates[0];
    let bu = -Infinity;
    for (const c of candidates) {
      const u = c.p === v ? 9 : -Math.abs(w - c.want) * 1.6 + (v.rels.get(c.p.id)?.aff ?? 0) + c.p.rep * 0.6 + (c.p.id === sim.mayor ? 0.25 + times + clamp((v.money - v.moneyLast) / 300, -0.2, 0.2) : 0) + sim.rng.next() * 0.3 +
        (sim.links.vote ? (near(v.v, c.p.v) - 0.65) * 1.8 + (v.creed >= 0 ? (c.p.creed === v.creed ? v.zeal * 0.4 : -v.zeal * 0.2) : 0) : 0);
      if (u > bu) {
        bu = u;
        best = c;
      }
    }
    best.votes++;
  }
  candidates.sort((a, b) => b.votes - a.votes);
  const win = candidates[0];
  const again = sim.mayor === win.p.id;
  sim.mayor = win.p.id;
  sim.platform = win.want;
  sim.milestone(win.p, again ? 'reelected' : 'elected', { n: win.votes });
  remember(sim, win.p, 'elected', -1, 1, 7);
  win.p.rep = clamp(win.p.rep + 0.1, -1, 1);
  // the office comes with a desk at the town hall, unless they have a business of their own to run
  const hall = sim.world.byType.townhall[0];
  if (hall && !win.p.owner && win.p.jobId !== hall.id) {
    if (win.p.jobId >= 0) sim.leaveJob(win.p, 'quit');
    sim.hire(win.p, hall, true);
  }
  for (const c of candidates.slice(1)) sim.milestone(c.p, 'lost_election', { o: win.p.id, n: c.votes });
  sim.note('election', { o: win.p.id, x: candidates[1].p.id, n: win.votes, m: candidates[1].votes, s: platformName(win.want) });
}

/** Each season the mayor nudges tax and welfare toward what they stand for. */
export function govern(sim: Simulation) {
  const mayor = sim.mayor >= 0 ? sim.people[sim.mayor] : null;
  if (!mayor || !mayor.alive) {
    if (sim.mayor >= 0) sim.lastRuler = sim.mayor;
    sim.mayor = -1;
    seat(sim);
    return;
  }
  if (!sim.selfRule) return;
  const tax = 0.06 + sim.platform * 0.28;
  const welfare = sim.platform * 7;
  const before = { tax: sim.params.taxRate, welfare: sim.params.welfare };
  sim.params.taxRate = Math.round((sim.params.taxRate + (tax - sim.params.taxRate) * 0.25) * 100) / 100;
  sim.params.welfare = Math.round((sim.params.welfare + (welfare - sim.params.welfare) * 0.25) * 2) / 2;
  if (sim.params.taxRate !== before.tax || sim.params.welfare !== before.welfare) {
    sim.note('policy', { o: mayor.id, n: Math.round(sim.params.taxRate * 100), m: sim.params.welfare });
  }
}

// ---------------------------------------------------------------- unrest
function grievance(sim: Simulation, p: Person): number {
  const h = sim.home(p);
  const hard = p.starving || !h ? 1 : p.debt > 40 || p.daysUnemployed > 20 || (h.arrears > 4 && h.landlord !== p.id) || holds(p, 'unfair') ? 0.8 : 0.4;
  // Dearer bread than people are used to brings them out, the poor first. It is the rise that does it, not the wobble (Bellemare 2015).
  const dear = clamp(Math.log((sim.world.byType.market[0]?.priceFood ?? 1.5) / sim.usualBread) - 0.1, 0, 0.8) * (p.money < sim.median ? 0.6 : 0.2);
  // those who will not be ruled, and those ready to use their fists, are the first out of the door
  const temper = sim.links.vote ? 1 - p.v[RULE] * 0.18 + p.v[FORCE] * 0.1 : 1;
  return ((1 - p.faith) * hard + dear * (1.2 - p.faith)) * temper;
}
function causeOf(sim: Simulation, crowd: Person[]): string {
  const c = { rent: 0, hunger: 0, work: 0, debt: 0 };
  const dear = (sim.world.byType.market[0]?.priceFood ?? 1.5) > sim.usualBread * 1.3;
  for (const p of crowd) {
    const h = sim.home(p);
    if (!h || h.arrears > 4) c.rent++;
    if (p.starving || (dear && p.money < sim.median)) c.hunger++;
    if (p.daysUnemployed > 20) c.work++;
    if (p.debt > 40) c.debt++;
  }
  const top = (Object.keys(c) as (keyof typeof c)[]).sort((a, b) => c[b] - c[a])[0];
  return c[top] >= crowd.length * 0.25 ? top : 'fairness';
}

/** Daily: settle yesterday's protest, then see whether today's anger is enough to start another. */
export function unrest(sim: Simulation) {
  const day = sim.day;
  const adults = adultsOf(sim);
  const pr = sim.protest;
  if (pr && pr.day < day) {
    // how did it go?
    const share = pr.attended / Math.max(1, adults.length);
    const won = share >= 0.06 && sim.selfRule;
    const crowd = adults.filter((p) => Math.floor(p.protestDay) === pr.day);
    if (won) {
      // the council gives way on whatever the crowd most wants, which may be nothing to do with welfare
      const ask = demand(sim, crowd);
      if (ask) enact(sim, ask, crowd.slice().sort((a, b) => b.rep + b.t.extra - a.rep - a.t.extra)[0], pr.attended, adults.length);
      sim.params.welfare = Math.min(10, sim.params.welfare + 0.5);
      sim.params.taxRate = Math.min(0.45, Math.round((sim.params.taxRate + 0.01) * 100) / 100);
      sim.platform = Math.min(1, sim.platform + 0.06);
    }
    for (const p of adults) {
      if (Math.floor(p.protestDay) !== pr.day) continue; // everyone who resolved to go, whether or not they made it
      if (won) {
        p.faith = Math.min(1, p.faith + 0.07);
        remember(sim, p, 'protest_won', -1, 0.7, 4);
      } else {
        p.faith = Math.max(0, p.faith - 0.03);
        remember(sim, p, 'protest_ignored', -1, -0.5, 3);
      }
    }
    const mayor = sim.mayor >= 0 ? sim.people[sim.mayor] : null;
    if (mayor) mayor.rep = clamp(mayor.rep - share * 0.8, -1, 1);
    sim.note(won ? 'concession' : 'protest_ignored', { n: pr.attended, m: sim.params.welfare });
    if (share >= 0.18 && mayor && mayor.alive && sim.selfRule) {
      sim.milestone(mayor, 'ousted');
      sim.note('mayor_falls', { o: mayor.id });
      uprising(sim, crowd);
    }
    sim.protest = null;
    sim.protestCooldown = day + 24;
  }
  if (sim.protest || day < sim.protestCooldown || adults.length < 30) return;

  const G = new Map<number, number>();
  const marked = new Set<number>();
  for (const p of adults) {
    if (p.id === sim.mayor) continue; // nobody marches against themselves
    const g = grievance(sim, p);
    G.set(p.id, g);
    if (g > 0.62 && p.jailUntil < sim.tick && sim.rng.chance(0.15)) marked.add(p.id); // the ones who will stand up first
  }
  if (!marked.size) return;
  for (let round = 0; round < 3; round++) {
    for (const p of adults) {
      const g = G.get(p.id)!;
      if (marked.has(p.id) || !(g >= 0.3)) continue;
      let known = 0;
      let out = 0;
      for (const [oid, rl] of p.rels) {
        if (rl.fam < 0.25 || !G.has(oid)) continue;
        known++;
        if (marked.has(oid)) out++;
      }
      if (known >= 3 && out / known >= (1 - g) * 0.45) marked.add(p.id);
    }
  }
  if (marked.size < Math.max(10, adults.length * 0.05)) return; // not enough to be worth the risk
  const crowd = adults.filter((p) => marked.has(p.id));
  for (const p of crowd) p.protestDay = day;
  sim.protest = { day, size: crowd.length, attended: 0, cause: causeOf(sim, crowd) };
  sim.totals.protests++;
  sim.note('protest', { n: crowd.length, s: sim.protest.cause });
}

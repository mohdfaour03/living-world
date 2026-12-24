import type { Simulation } from './sim.ts';
import type { Building, Person, Rel } from './types.ts';
import { clamp, hash2 } from './rng.ts';
import { holds, remember } from './psyche.ts';
import { spread, tell } from './polity.ts';
import { witness } from './creed.ts';
import { NEWS, OWN, near, talk } from './culture.ts';
import { LORE, passOn } from './deeds.ts';

/**
 * a brings b together with one of their own friends. Who gets introduced has nothing to do with whether they think alike:
 * that is the version in which closure mixes people up (Abebe et al. 2022) instead of sorting them further (Asikainen et al. 2020).
 */
function introduce(sim: Simulation, a: Person, b: Person): boolean {
  let pick: Person | null = null;
  let seen = 0;
  for (const [id, rl] of a.rels) {
    if (!rl.friend || id === b.id) continue;
    const c = sim.people[id];
    if (!c.alive || c.away || Math.abs(sim.age(c) - sim.age(b)) > 25) continue;
    const k = b.rels.get(id);
    if (k && (k.friend || k.aff < 0 || k.aff > 0.45)) continue;
    if (sim.rng.next() < 1 / ++seen) pick = c;
  }
  if (!pick) return false;
  // a friend's friend starts with some credit
  for (const [x, y] of [[b, pick], [pick, b]] as const) {
    const rl = sim.rel(x, y.id);
    rl.fam = Math.min(1, rl.fam + 0.12);
    rl.aff = Math.min(0.48, rl.aff + 0.1);
  }
  return true;
}
/** How well two people naturally get on, independent of history. Stable for a pair. */
export function chemistry(a: Person, b: Person): number {
  return (hash2(Math.min(a.id, b.id), Math.max(a.id, b.id)) - 0.5) * 0.5;
}

export function compatibility(a: Person, b: Person): number {
  return (
    1 -
    (Math.abs(a.t.open - b.t.open) + Math.abs(a.t.extra - b.t.extra) + Math.abs(a.t.agree - b.t.agree) + Math.abs(a.t.consc - b.t.consc)) / 4
  );
}

/**
 * Liking is not mutual by nature. How far `a` could ever warm to `b` is partly a matter of taste, and taste runs one way
 * at a time, which is why about half of the people we call friends would not name us back (Almaatouq et al. 2016).
 */
const taste = (a: Person, b: Person) => 0.7 + 0.9 * hash2(a.key, b.key + 17);

function canCourt(sim: Simulation, a: Person, b: Person, ageA: number, ageB: number): boolean {
  if (ageA < 18 || ageB < 18) return false;
  if (!((a.partnerId < 0 || a.partnerId === b.id) && (b.partnerId < 0 || b.partnerId === a.id))) return false;
  if (Math.abs(ageA - ageB) > 9 + (Math.min(ageA, ageB) - 18) * 0.3) return false;
  const match = a.sex !== b.sex ? a.orient === 's' && b.orient === 's' : a.orient === 'g' && b.orient === 'g';
  if (!match) return false;
  return !sim.isKin(a, b);
}

export function maybeInteract(sim: Simulation, p: Person, b: Building, rate: number) {
  const n = b.occupants.length;
  if (n < 2) return;
  const r = sim.rng;
  if (r.next() > rate * (0.5 + p.t.extra) * sim.params.sociability * p.mods.sociability) return;
  // people drift toward those they already like: look at a few faces, pick the most welcome one
  let o: Person | null = null;
  let best = -9;
  for (let i = 0; i < 3; i++) {
    const c = sim.people[b.occupants[(r.next() * n) | 0]];
    if (c === p || !c.act.arrived || c.act.kind === 'sleep' || c.act.kind === 'jailed') continue;
    const rl = p.rels.get(c.id);
    // someone they hold a grudge against is someone they steer around
    // left to choose, people drift to their own sex, from the playground on (McPherson, Smith-Lovin & Cook 2001)
    const own = sim.links.given && c.sex === p.sex ? 0.12 : 0;
    const s = own + (rl ? rl.aff + rl.rom * 1.5 + 0.15 : 0) + r.next() * 0.35 - (rl && rl.aff < 0 && holds(p, 'grudge', c.id) ? 1 : 0);
    if (s > best) {
      best = s;
      o = c;
    }
  }
  // Nobody better about than someone they cannot stand: mostly people keep their distance. More quarrels are dodged than had
  // (2,177 against 1,355 in the National Study of Daily Experiences, Witzel & Stawski 2021).
  if (o && o.id !== p.partnerId && (p.rels.get(o.id)?.aff ?? 0) < -0.2 && r.next() < 0.62) return;
  if (o) interact(sim, p, o, b);
}

/** Sharp words, or worse. Says which. */
function quarrel(sim: Simulation, a: Person, b: Person, ra: Rel, rb: Rel, place: Building, adults: boolean, violent: boolean, grudge: boolean): 'argue' | 'fight' {
  const r = sim.rng;
  if (adults && violent) {
    a.health -= r.range(0.03, 0.12);
    b.health -= r.range(0.03, 0.12);
    ra.aff -= 0.3;
    rb.aff -= 0.3;
    a.moodMod -= 0.1;
    b.moodMod -= 0.1;
    sim.totals.fights++;
    remember(sim, a, 'fight', b.id, -1, 6);
    remember(sim, b, 'fight', a.id, -1, 6);
    const saw = place.occupants.map((id) => sim.people[id]);
    spread(sim, 'brawler', a, -0.4, saw);
    spread(sim, 'brawler', b, -0.4, saw);
    sim.emit(a, 'fight');
    sim.note('brawl', { o: a.id, x: b.id, b: place.id });
    return 'fight';
  }
  // about two quarrels in three are made up the same day (65% in the same study), and then they leave little behind
  const mended = !grudge && r.next() < 0.35 + (a.t.agree + b.t.agree) * 0.3;
  const d = (0.05 + r.next() * 0.1) * (mended ? 0.35 : 1);
  ra.aff -= d * (1.4 - a.t.agree * 0.8);
  rb.aff -= d * (1.4 - b.t.agree * 0.8);
  a.moodMod -= 0.02;
  b.moodMod -= 0.02;
  if (!mended) {
    remember(sim, a, 'argue', b.id, -0.4, 1.5);
    remember(sim, b, 'argue', a.id, -0.4, 1.5);
  }
  if (adults) talk(sim, a, b, 0, true);
  sim.emit(a, 'argue');
  return 'argue';
}

/** What two people are to each other changes when their liking crosses a line. */
function standing(sim: Simulation, a: Person, b: Person, ra: Rel, rb: Rel, courting: boolean) {
  if (!ra.friend && ra.aff >= 0.5 && rb.aff >= 0.5) {
    let common = 0;
    for (const [cid, rc] of a.rels) if (rc.friend && b.rels.get(cid)?.friend) common++;
    sim.obs.ties.push({ day: sim.day, common });
    if (sim.obs.ties.length > 4000) sim.obs.ties.splice(0, 1000);
    ra.friend = rb.friend = true;
    ra.rival = rb.rival = false;
    sim.milestone(a, 'friend', { o: b.id });
    sim.milestone(b, 'friend', { o: a.id });
  } else if (ra.friend && (ra.aff < 0.2 || rb.aff < 0.2)) {
    ra.friend = rb.friend = false;
    sim.milestone(a, 'fellout', { o: b.id });
    sim.milestone(b, 'fellout', { o: a.id });
  }
  if (!ra.rival && ra.aff <= -0.4 && rb.aff <= -0.3) {
    ra.rival = rb.rival = true;
    sim.milestone(a, 'rival', { o: b.id });
    sim.milestone(b, 'rival', { o: a.id });
  }
  if (courting && a.partnerId < 0 && b.partnerId < 0 && ra.rom > 0.35 && rb.rom > 0.35 && ra.aff > 0.2 && rb.aff > 0.2) {
    sim.startDating(a, b);
  }
}

export function interact(sim: Simulation, a: Person, b: Person, place: Building) {
  const r = sim.rng;
  const ra = sim.rel(a, b.id);
  const rb = sim.rel(b, a.id);
  ra.last = rb.last = sim.day;
  const ageA = sim.age(a);
  const ageB = sim.age(b);
  const adults = ageA >= 16 && ageB >= 16;
  const first = ra.fam < 0.05 && rb.fam < 0.05;
  const partners = a.partnerId === b.id;
  const blood = !partners && sim.isKin(a, b);
  const compat = compatibility(a, b);
  const chem = chemistry(a, b);
  const aff = (ra.aff + rb.aff) / 2;
  const aggr = sim.params.aggression * (a.mods.aggression + b.mods.aggression) * 0.5;
  // how much two people think alike, against how much strangers usually do
  let like = sim.links.ties && adults ? near(a.v, b.v) - 0.66 : 0;
  // a difference they have been over many times is one they have learnt to live with; it is the new ones that sting
  if (like < 0) like /= 1 + (ra.told ?? 0) / NEWS;
  const divide = sim.links.ties && a.creed >= 0 && b.creed >= 0 && a.creed !== b.creed ? (a.zeal + b.zeal) * (0.04 + Math.max(0, a.v[OWN] + b.v[OWN]) * 0.05) : 0;
  let pBad =
    0.17 -
    like * 0.55 +
    divide -
    (compat - 0.75) * 0.5 -
    chem * 0.5 -
    (a.t.agree + b.t.agree - 1) * 0.2 -
    ((a.mood + b.mood) * 0.5 - 0.55) * 0.3 +
    (a.t.neuro + b.t.neuro - 1) * 0.08 -
    aff * 0.12;
  if ((a.drinker || b.drinker) && sim.hour >= 17) pBad = Math.max(0, pBad) * 1.5 + 0.05; // and it is not a calming drink
  pBad = clamp(pBad * aggr, 0.01, 0.75);
  const grudgeA = holds(a, 'grudge', b.id);
  const grudgeB = holds(b, 'grudge', a.id);
  if (grudgeA || grudgeB) pBad = Math.min(0.9, pBad + 0.4); // old wounds reopen easily
  else if (a.goal === 'peace' || b.goal === 'peace') pBad *= 0.7;

  // company fills the need for company by how much it means: an hour with someone close does what a dozen nods cannot
  a.social = Math.min(1, a.social + 0.06 + 0.13 * Math.max(0, ra.aff));
  b.social = Math.min(1, b.social + 0.06 + 0.13 * Math.max(0, rb.aff));
  ra.fam = Math.min(1, ra.fam + 0.06);
  rb.fam = Math.min(1, rb.fam + 0.06);

  const roll = r.next();
  let code = 'chat';
  let third: number | undefined;
  if (roll < pBad) {
    code = quarrel(sim, a, b, ra, rb, place, adults, roll < pBad * 0.03 * aggr && aff < -0.15 && (a.t.agree < 0.35 || b.t.agree < 0.35), grudgeA || grudgeB);
  } else {
    const warmth = Math.max(0.2, 0.6 + compat * 0.5 + chem + like * 1.1);
    let gain = 0.05;
    if (first) {
      code = 'met';
      gain = 0.04;
      // a name arrives before the person does
      ra.aff += b.rep * 0.08;
      rb.aff += a.rep * 0.08;
    } else if (blood) {
      code = 'family';
      gain = 0.03;
    } else if (adults && canCourt(sim, a, b, ageA, ageB) && r.next() < (a.goal === 'family' || b.goal === 'family' ? 0.75 : 0.5)) {
      code = 'flirt';
      gain = 0.04;
      // men lean towards somewhat younger women and women towards somewhat older men, in all 37 cultures Buss (1989) asked
      const gap = a.sex === b.sex ? 3 : a.sex === 'm' ? ageA - ageB : ageB - ageA;
      const att = Math.max(0.05, (0.85 + chem * 2 + like * 1.2 - divide) * Math.exp(-(((gap - (sim.links.given ? 4 : 0)) / 6) ** 2)) *
        // a man was expected to be able to keep a household before he started one, which takes some years (Hajnal 1965)
        (a.sex === b.sex || !sim.links.given ? 1 : clamp(((a.sex === 'm' ? ageA : ageB) - 16) / 5, 0.35, 1)));
      ra.rom = Math.min(1, ra.rom + r.range(0.1, 0.22) * att * b.mods.charm);
      rb.rom = Math.min(1, rb.rom + r.range(0.1, 0.22) * att * a.mods.charm);
    } else if (aff > 0.3 && r.next() < 0.14 && introduce(sim, a, b)) {
      code = 'chat';
    } else if (aff > 0.35 && r.next() < 0.3) {
      code = 'deep';
      gain = 0.09;
      remember(sim, a, 'deep', b.id, 0.5, 1.5);
      remember(sim, b, 'deep', a.id, 0.5, 1.5);
      // views of the town rub off, but only between people who already see it similarly
      if (adults && Math.abs(a.faith - b.faith) < 0.3) {
        const fa = a.faith;
        a.faith += (b.faith - fa) * 0.12 * a.t.open;
        b.faith += (fa - b.faith) * 0.12 * b.t.open;
      }
    } else if (adults && r.next() < 0.18) {
      // a passes on an opinion about someone they both might know
      let pick = -1;
      let seen = 0;
      for (const [cid, rc] of a.rels) {
        if (cid === b.id || Math.abs(rc.aff) < 0.3 || !sim.people[cid].alive) continue;
        if (r.next() < 1 / ++seen) pick = cid;
        if (seen > 6) break;
      }
      if (pick >= 0) {
        code = 'gossip';
        third = pick;
        const opinion = a.rels.get(pick)!.aff;
        const heard = sim.rel(b, pick);
        heard.aff = clamp(heard.aff + opinion * 0.15 * Math.max(0, rb.aff + 0.3), -1, 1);
        heard.fam = Math.min(1, heard.fam + 0.02);
      }
    }
    // the closer two people already are, the less one more chat adds
    ra.aff += gain * warmth * b.mods.charm * (partners || blood ? 1 - Math.max(0, ra.aff) * 0.8 : 1 - Math.max(0, ra.aff) / taste(a, b));
    rb.aff += gain * warmth * a.mods.charm * (partners || blood ? 1 - Math.max(0, rb.aff) * 0.8 : 1 - Math.max(0, rb.aff) / taste(b, a));
    if (adults && !first) {
      witness(sim, a, b, (ra.aff + rb.aff) / 2);
      talk(sim, a, b, (ra.aff + rb.aff) / 2, false);
    }
    // and whatever is going round gets passed on
    if (adults && !first && (code === 'gossip' || r.next() < 0.4)) {
      const n = tell(sim, a, b, Math.max(0.2, rb.aff + 0.5));
      if (n) sim.log(b, 'heard_news', { o: a.id, x: n.who, s: n.c });
    }
    // and each tells the other one thing they know how to do (deeds.ts); children are told too
    if (LORE.watch || LORE.choose) passOn(sim, a, b);
    if (code === 'flirt') sim.emit(a, 'love');
    else if (r.next() < 0.5) sim.emit(a, 'chat');
  }
  // a grudge keeps warmth out; trust keeps a friendship from souring (a marriage has to earn its own keep)
  ra.aff = clamp(ra.aff, !grudgeA && !partners && holds(a, 'trust', b.id) ? 0.3 : -1, grudgeA ? -0.25 : 1);
  rb.aff = clamp(rb.aff, !grudgeB && !partners && holds(b, 'trust', a.id) ? 0.3 : -1, grudgeB ? -0.25 : 1);
  const extra = third === undefined ? { b: place.id } : { b: place.id, x: third };
  sim.log(a, code, { o: b.id, ...extra });
  sim.log(b, code === 'gossip' ? 'heard' : code, { o: a.id, ...extra });

  if (!blood && !partners) standing(sim, a, b, ra, rb, code === 'flirt');
}

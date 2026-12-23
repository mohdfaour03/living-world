// Numbers for things that belong to the whole and not to any one person.
import type { Realm } from './realm.ts';
import { AXES, HABITS, near } from './culture.ts';
import { creedShares } from './creed.ts';
import { RNG, hashSeed } from './rng.ts';

export interface Whole {
  sorting: number; // how much more alike friends are than two people picked at random in the same town
  regional: number; // share of all disagreement on the island that lies between towns rather than inside them
  variety: number; // how widely people inside a town differ
  creeds: number; // creeds with at least 3% of some town
  orders: number; // different ways of being ruled in use at once
  laws: number; // laws in force per town
  changes: number; // changes of government per town and decade
  wars: number; // per decade
  quarrels: number; // open quarrels per decade
  exiled: number; // people driven out by law per decade
  caravans: number; // per decade
  revenge: number; // blood taken for blood, per decade
  protests: number; // per town and decade
  gap: number; // how far apart towns' food prices are, on average
  ways: number; // how widely habits differ inside a town
  gini: number;
  mood: number;
  faith: number;
  pop: number;
}
export function measure(R: Realm): Whole {
  const r = new RNG(hashSeed('measure')); // its own dice, so that looking changes nothing
  const live = R.live().filter((i) => R.stats[i].pop >= 40);
  const decades = Math.max(0.1, R.day / 480);
  let friends = 0, nf = 0, pairs = 0, np = 0, within = 0, n = 0, laws = 0, gini = 0, mood = 0, faith = 0, regimes = 0, ways = 0;
  const means: { m: number[]; n: number }[] = [];
  const all = new Array<number>(AXES).fill(0);
  const creeds = new Set<number>();
  const orders = new Set<string>();
  for (const i of live) {
    const s = R.towns[i];
    const A = s.living.filter((p) => p.alive && s.age(p) >= 18);
    const m = new Array<number>(AXES).fill(0);
    for (const p of A) for (let k = 0; k < AXES; k++) m[k] += p.v[k] / A.length;
    for (const p of A) {
      for (let k = 0; k < AXES; k++) within += (p.v[k] - m[k]) ** 2;
      for (const [id, rl] of p.rels) if (rl.friend && s.people[id].alive && !s.isKin(p, s.people[id]) && s.age(s.people[id]) >= 18) {
        friends += near(p.v, s.people[id].v);
        nf++;
      }
      const o = r.pick(A);
      if (o !== p) {
        pairs += near(p.v, o.v);
        np++;
      }
    }
    for (let k = 0; k < AXES; k++) all[k] += m[k] * A.length;
    means.push({ m, n: A.length });
    for (let k = 0; k < HABITS; k++) {
      const h = A.reduce((x, p) => x + p.h[k], 0) / A.length;
      for (const p of A) ways += (p.h[k] - h) ** 2;
    }
    n += A.length;
    for (const c of creedShares(s)) if (c.share >= 0.03) creeds.add(c.id);
    orders.add(`${s.charter.voice.split(':')[0]}/${s.charter.pick}`);
    laws += s.laws.length / live.length;
    regimes += s.totals.regimes / live.length;
    const h = s.history[s.history.length - 1];
    gini += h.gini / live.length;
    mood += h.mood / live.length;
    faith += h.faith / live.length;
  }
  let gap = 0, pairsOf = 0, protests = 0;
  for (const i of live) {
    protests += R.towns[i].totals.protests / live.length;
    for (const j of live) if (j > i) {
      gap += Math.abs(Math.log(R.stats[i].price / R.stats[j].price));
      pairsOf++;
    }
  }
  let between = 0;
  for (const t of means) for (let k = 0; k < AXES; k++) between += t.n * (t.m[k] - all[k] / n) ** 2;
  return {
    sorting: nf ? friends / nf - pairs / np : 0, regional: between / Math.max(1e-9, between + within), variety: Math.sqrt(within / Math.max(1, n * AXES)),
    creeds: creeds.size, orders: orders.size, laws, changes: regimes / decades, wars: R.totals.wars / decades, quarrels: R.totals.quarrels / decades, exiled: R.totals.exiled / decades,
    caravans: R.totals.caravans / decades, revenge: R.totals.revenge / decades, protests: protests / decades, gap: gap / Math.max(1, pairsOf), ways: Math.sqrt(ways / Math.max(1, n * HABITS)), gini, mood, faith, pop: R.stats.reduce((s, x) => s + x.pop, 0),
  };
}

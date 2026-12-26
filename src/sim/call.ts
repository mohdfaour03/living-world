// Who marches when a town calls for a war (docs/wars.md). Until now a hidden number, set low when a war began and multiplied by dice after
// each battle, fixed what share of those fit to fight went, and nobody could refuse. Here everybody who is asked decides, and the army is
// whoever came. How much of itself a town puts into a war is then counted from that, and nothing says beforehand that a war starts small.
import { hawk as warlike } from './culture.ts';
import { needed } from './care.ts';
import { under } from './law.ts';
import type { RNG } from './rng.ts';
import type { Simulation } from './sim.ts';
import type { Person } from './types.ts';

export const CALL = {
  ask: false, // everybody who is fit to fight is asked, and may stay at home
  mates: 0.6, // what it is worth that all of one's friends and kin who could go are going. A guess
  wound: 1, // what it is worth to hold as much against that town as anybody can. A guess
  line: 1.27, // how much has to speak for going. Set from 40 worlds so that as many go to a first battle, on average, as under the old rule (15%)
};

/**
 * Those who go. Each weighs the same things that used to rank people for the army, and three more: what they themselves hold against that
 * town, how tired of war theirs is, and how many of the people close to them are going. Whoever is needed by a small child stays.
 * The call goes round until nobody else changes their mind. `own` is false in a town that is only the subject of the one that calls.
 */
export function answer(sim: Simulation, pool: Person[], foe: number, own: boolean, rng: RNG): Person[] {
  const asked = pool.map((p) => ({
    p,
    bound: under(sim, p, 'serve'),
    pull: (1 - p.t.agree) * 0.5 + (p.goal === 'standing' ? 0.4 : p.goal === 'peace' ? -0.4 : 0) + (p.jobId < 0 ? 0.35 : 0) + (own ? p.faith * 0.4 : 0) + (sim.links.vote ? warlike(p.v) : 0)
      + (p.old?.find((e) => e[0] === foe)?.[1] ?? 0) * CALL.wound - sim.weary * 0.9 + rng.next() * 0.6,
  })).filter((x) => x.bound || !needed(sim, x.p));
  const could = new Set(asked.map((x) => x.p.id)), going = new Set<number>();
  const close = new Map(asked.map(({ p }) => {
    const ids = new Set([p.partnerId, ...p.parents, ...p.children, ...[...p.rels].filter(([, l]) => l.aff > 0.45).map(([id]) => id)]);
    return [p.id, [...ids].filter((id) => could.has(id))] as const;
  }));
  for (let more = true; more; ) {
    const now = asked.filter(({ p, bound, pull }) => {
      if (going.has(p.id)) return false;
      const c = close.get(p.id)!, share = c.length ? c.filter((id) => going.has(id)).length / c.length : 0;
      return bound || pull + share * CALL.mates > CALL.line;
    });
    for (const x of now) going.add(x.p.id);
    more = now.length > 0;
  }
  return asked.filter((x) => going.has(x.p.id)).map((x) => x.p);
}

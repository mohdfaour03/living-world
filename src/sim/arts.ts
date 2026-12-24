// Know-how. A better way of doing things lives in people's heads and nowhere else: somebody hits on it, whoever works
// beside them may pick it up, it travels with movers and merchants, and when the last person who knew it dies it is gone.
// No rule says big or well-connected towns should know more (Kline & Boyd 2010; Henrich 2004); that has to come out of it.
import type { Simulation } from './sim.ts';
import type { Person } from './types.ts';
import { dung as mucked } from './herds.ts';

export interface Art { name: string; at: 'farm' | 'workshop'; needs: number }
export const ARTS: Art[] = [
  { name: 'resting a field every third year', at: 'farm', needs: -1 },
  { name: 'manuring before the first ploughing', at: 'farm', needs: -1 },
  { name: 'keeping the best ears for seed', at: 'farm', needs: -1 },
  { name: 'clover after wheat', at: 'farm', needs: 0 },
  { name: 'ditches that drain the low fields', at: 'farm', needs: 1 },
  { name: 'crossing two kinds of grain', at: 'farm', needs: 2 },
  { name: 'a plough that turns the soil over', at: 'farm', needs: 4 },
  { name: 'sowing in rows', at: 'farm', needs: 3 },
  { name: 'a wheel driven by the foot', at: 'workshop', needs: -1 },
  { name: 'dyes that do not wash out', at: 'workshop', needs: -1 },
  { name: 'joints that need no nails', at: 'workshop', needs: -1 },
  { name: 'a kiln that burns hotter', at: 'workshop', needs: 8 },
  { name: 'glazing', at: 'workshop', needs: 11 },
  { name: 'hardened edges on tools', at: 'workshop', needs: 11 },
  { name: 'a loom with pedals', at: 'workshop', needs: 9 },
  { name: 'gears cut from oak', at: 'workshop', needs: 10 },
];
const COMMON = 0b0000011100000111; // what everybody's grandparents already did
export const bits = (m: number) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const FARM = 0x00ff;
const SHOP = 0xff00;
/** How much further the same day's work goes in these hands. */
export const knowHow = (p: Person, farm: boolean) => 0.86 + 0.05 * bits(p.arts & (farm ? FARM : SHOP));
export const firstArts = (sim: Simulation) => { let m = 0; for (let i = 0; i < ARTS.length; i++) if ((COMMON >> i) & 1 && sim.rng.chance(0.9)) m |= 1 << i; return m; };

/** `p` watches `from` at work, or is told about it, and may get the knack of one thing. */
export function pickUp(sim: Simulation, p: Person, from: Person, chance: number): number {
  const fresh = from.arts & ~p.arts;
  if (!fresh || !sim.rng.chance(chance * p.mods.learning * (0.6 + p.t.open * 0.8))) return -1;
  const can: number[] = [];
  for (let i = 0; i < ARTS.length; i++) if ((fresh >> i) & 1 && (ARTS[i].needs < 0 || (p.arts >> ARTS[i].needs) & 1)) can.push(i);
  if (!can.length) return -1;
  const k = sim.rng.pick(can);
  p.arts |= 1 << k;
  return k;
}

/**
 * Every harvest takes something out of the ground. A town of ordinary size leaves its fields about as it found them; a
 * crowded one eats into them, bread gets dear, people leave or die, and the land recovers over a decade or so. Those who
 * rest a field, spread manure or sow clover can live on the same land for longer (Postan's worn-out soils, and the
 * doubts about them: it depends on what people do).
 */
export function tillage(sim: Simulation) {
  let care = 0;
  let hands = 0;
  const dung = mucked(sim); // knowing about manure is no use without animals
  for (const b of sim.world.byType.farm) for (const id of b.employees) {
    care += bits(sim.people[id].arts & 0b1001) + ((sim.people[id].arts >> 1) & 1) * dung;
    hands++;
  }
  const wear = 0.16 * (sim.reaped / 170) * (1.25 - 0.12 * (hands ? care / hands : 0));
  sim.reaped = 0;
  const was = sim.soil;
  sim.soil = Math.max(0.55, was + 0.0022 * (1.15 - was - wear));
  if (was >= 0.86 && sim.soil < 0.86) {
    sim.note('worn_soil');
    sim.realm?.event('worn_soil', sim.idx);
  }
}

export function practise(sim: Simulation) {
  const r = sim.rng;
  for (const type of ['farm', 'workshop'] as const) for (const b of sim.world.byType[type]) {
    if (b.closed || !b.employees.length) continue;
    // everything the crew knows between them is what a new idea can be put together from
    let pool = 0;
    for (const id of b.employees) pool |= sim.people[id].arts;
    const mine = type === 'farm' ? FARM : SHOP;
    for (const id of b.employees) {
      const p = sim.people[id];
      if (!p.alive || p.away) continue;
      if (b.employees.length > 1) {
        const m = sim.people[r.pick(b.employees)];
        if (m !== p && m.alive) pickUp(sim, p, m, 0.05);
      }
      if (r.chance(0.00003 * (0.3 + p.skill) * (0.4 + p.t.open) * (0.5 + p.edu) * (1 + 0.25 * bits(pool & mine)))) {
        const can: number[] = [];
        for (let i = 0; i < ARTS.length; i++) if (ARTS[i].at === type && !((p.arts >> i) & 1) && (ARTS[i].needs < 0 || (p.arts >> ARTS[i].needs) & 1)) can.push(i);
        if (!can.length) continue;
        const k = r.pick(can);
        p.arts |= 1 << k;
        if (!((sim.known >> k) & 1)) {
          sim.known |= 1 << k;
          sim.totals.inventions = (sim.totals.inventions ?? 0) + 1;
          sim.milestone(p, 'invented', { s: ARTS[k].name });
          sim.note('invented', { o: p.id, s: ARTS[k].name });
          sim.realm?.event('invented', sim.idx, { p: { w: sim.idx, id: p.id }, s: ARTS[k].name });
          p.rep = Math.min(1, p.rep + 0.15);
          p.moodMod += 0.12;
        }
      }
    }
  }
  if (sim.day % 12 !== 5) return;
  let all = 0;
  for (const p of sim.living) if (p.alive && sim.age(p) >= 14) all |= p.arts;
  for (let i = 0; i < ARTS.length; i++) {
    const was = (sim.known >> i) & 1;
    const is = (all >> i) & 1;
    if (was && !is) {
      sim.totals.forgotten = (sim.totals.forgotten ?? 0) + 1;
      sim.note('forgotten', { s: ARTS[i].name });
      sim.realm?.event('forgotten', sim.idx, { s: ARTS[i].name });
    } else if (!was && is) {
      const who = sim.living.find((p) => p.alive && (p.arts >> i) & 1)!;
      sim.note('brought', { o: who.id, s: ARTS[i].name });
      sim.realm?.event('brought', sim.idx, { p: { w: sim.idx, id: who.id }, s: ARTS[i].name });
    }
  }
  sim.known = all;
}

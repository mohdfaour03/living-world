// Fourth exam: sealed. Pass marks written on the night of 22 December 2026 before anything here had been measured,
// and not to be marked until the version it judges is finished, on worlds that version has never been run on.
//   node scripts/exam4.ts run <out.json> <seed> [years,towns,people]
//   node scripts/exam4.ts mark <out.json...>
// Amended at half past midnight on 23 December, still unopened, after an outside review of the questions; every change makes it
// harder to pass: the war mark now lies above what a thin-tailed (exponential) spread gives by itself (about 51%), a married
// couple no longer counts as each other's friend, a birth season must be more than chance (chi-square, 5%), and marriage and
// crime are compared year of age by year of age instead of in five-year bands.
// Figures marked * are from memory of the literature; the others from abstracts and search summaries.
import { readFileSync, writeFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import { HELD_BACK, without } from '../src/sim/rules.ts';
import type { Person } from '../src/sim/types.ts';

type Two = [number, number]; // years at risk, events
interface Raw {
  seed: string;
  wars: number[]; // dead in each finished war
  split: { near: Two; far: Two }; // married years and break-ups, with and without a friend who split up in the last two years
  orphan: { both: Two; noMother: Two; noFather: Two }; // years lived and deaths under five
  siblings: [number, number][]; // wealth rank among own age
  moods: [number, number][]; // friends' moods, each less the town's average that day
  size: [number, number][][]; // per town, per year: log people, offences
  growth: [number, number][]; // log people, yearly growth
  births: number[]; // by season
  wedlock: Record<string, Two>; // 'm18' and 'u18': married or not, by five-year age, men and women together
}
const YEAR = 48;
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
function corr(x: number[], y: number[]) { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return a / Math.sqrt(b * c); }

function run(out: string, seed: string, years: number, towns: number, population: number) {
  without(...HELD_BACK); // the world that is marked is the one people play
  const R = new Realm({ seed, towns, population });
  const raw: Raw = { seed, wars: [], split: { near: [0, 0], far: [0, 0] }, orphan: { both: [0, 0], noMother: [0, 0], noFather: [0, 0] }, siblings: [], moods: [], size: [], growth: [], births: [0, 0, 0, 0], wedlock: {} };
  const splitDay = new Map<Person, number>(), wed = new Map<Person, Person>(), crimes = new Map<Person, number>(), sized = new Map<object, { row: [number, number][]; pop: number; days: number; c: number }>();
  const seen = new Set<Person>(), small = new Map<Person, Two>();
  for (const s of R.towns) for (const p of s.living) seen.add(p);
  const strange = new Set<Person>(); // came from elsewhere, not born
  for (let day = 1; day <= years * YEAR; day++) {
    for (let i = 0; i < 144; i++) R.step();
    for (const s of R.towns) {
      const z = sized.get(s) ?? { row: [], pop: 0, days: 0, c: 0 }; sized.set(s, z);
      for (const p of small.keys()) if (!p.alive) { if (p.gone !== 'left') small.get(p)![1]++; else small.delete(p); if (small.has(p) && small.get(p)![1]) { const e = small.get(p)!; const k = e[0] === 2 ? 'noMother' : e[0] === 1 ? 'noFather' : 'both'; raw.orphan[k][1]++; small.delete(p); } }
      for (const p of s.living) {
        if (!p.alive) continue;
        const age = s.age(p);
        if (!seen.has(p)) { seen.add(p); if (age < 0.1 && !p.origin) { if (day > YEAR) raw.births[s.season]++; } else strange.add(p); }
        z.pop++;
        const c0 = crimes.get(p), did = c0 === undefined ? 0 : Math.max(0, p.crimes - c0); crimes.set(p, p.crimes); z.c += did;
        if (age >= 18 && age < 38) { const e = (raw.wedlock[(p.married ? 'm' : 'u') + Math.floor(age - 18)] ??= [0, 0]); e[0] += 1 / YEAR; e[1] += did; }
        // children under five: who is still alive to look after them
        if (age < 5 && p.parents.length === 2 && !strange.has(p)) {
          const [a, b] = p.parents.map((id) => s.people[id]), m = a.sex === 'f' ? a : b, f = m === a ? b : a;
          const st = !m.alive && m.gone !== 'left' ? 2 : !f.alive && f.gone !== 'left' ? 1 : 0;
          raw.orphan[st === 2 ? 'noMother' : st === 1 ? 'noFather' : 'both'][0] += 1 / YEAR;
          small.set(p, [st, 0]);
        } else small.delete(p);
        const w = wed.get(p);
        if (w && !p.married && w.alive && !w.married && p.id < w.id && s.people[w.id] === w) { splitDay.set(p, day); splitDay.set(w, day); }
        if (p.married && p.partnerId >= 0 && p.id < p.partnerId && day > 2 * YEAR) {
          const o = s.people[p.partnerId]; let near = false;
          for (const q of [p, o]) for (const [id, l] of q.rels) if (l.friend && id !== p.id && id !== o.id && day - (splitDay.get(s.people[id]) ?? -999) <= 2 * YEAR) near = true;
          const k = near ? 'near' : 'far'; raw.split[k][0] += 1 / YEAR; coupleKey.set(p, k);
        }
      }
      for (const [p, k] of coupleKey) if (s.people[p.id] === p && splitDay.get(p) === day) { raw.split[k][1]++; coupleKey.delete(p); }
      for (const p of s.living) if (p.alive) { if (p.married && p.partnerId >= 0) wed.set(p, s.people[p.partnerId]); else wed.delete(p); }
      z.days++;
      if (day % YEAR === 0) {
        const pop = z.pop / z.days, last = z.row[z.row.length - 1];
        if (day > 2 * YEAR && last) raw.growth.push([last[0], Math.log(pop) - last[0]]);
        z.row.push([Math.log(pop), z.c]); z.pop = z.days = z.c = 0;
        if (day > 2 * YEAR) {
          const A = s.living.filter((p) => p.alive && !p.away && s.age(p) >= 18); const m = mean(A.map((p) => p.mood));
          for (const p of A) for (const [id, l] of p.rels) { const o = s.people[id]; if (l.friend && p.id < id && o.alive && !o.away && s.age(o) >= 18 && o.homeId !== p.homeId) raw.moods.push([p.mood - m, o.mood - m]); }
        }
      }
    }
  }
  for (const w of R.wars) if (w.end >= 0) raw.wars.push(w.lostA + w.lostB);
  for (const s of R.towns) {
    const A = s.living.filter((p) => p.alive && s.age(p) >= 20), rank = new Map<Person, number>();
    for (const p of A) { const peers = A.filter((x) => Math.abs(s.age(x) - s.age(p)) <= 6); if (peers.length >= 8) rank.set(p, peers.filter((x) => x.money < p.money).length / (peers.length - 1)); }
    for (const p of A) for (const o of A) if (p.id < o.id && p.homeId !== o.homeId && p.parents.length && p.parents.some((x) => o.parents.includes(x)) && rank.has(p) && rank.has(o)) raw.siblings.push([rank.get(p)!, rank.get(o)!]);
  }
  for (const z of sized.values()) raw.size.push(z.row.slice(2));
  writeFileSync(out, JSON.stringify(raw));
}
const coupleKey = new Map<Person, 'near' | 'far'>();
type Mark = 'pass' | 'part' | 'fail';
const say = (name: string, real: string, got: string, m: Mark) => console.log(`${m.toUpperCase().padEnd(4)} ${name}\n       real: ${real}\n       here: ${got}`);
const band = (v: number, a: [number, number], b: [number, number]): Mark => (v >= a[0] && v <= a[1] ? 'pass' : v >= b[0] && v <= b[1] ? 'part' : 'fail');
const both = (x: [number, number][]) => corr([...x.map((e) => e[0]), ...x.map((e) => e[1])], [...x.map((e) => e[1]), ...x.map((e) => e[0])]);

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'run') { const [y, t, n] = (rest[2] ?? '20,5,150').split(',').map(Number); run(rest[0], rest[1], y, t, n); }
else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Raw);
  const sum = (f: (w: Raw) => Two) => W.reduce((a, w) => [a[0] + f(w)[0], a[1] + f(w)[1]] as Two, [0, 0] as Two), rate = (e: Two) => e[1] / e[0];
  console.log(`${W.length} worlds: ${W.map((w) => w.seed).join(', ')}\n`);
  const dead = W.flatMap((w) => w.wars).sort((a, b) => b - a), top = dead.slice(0, Math.max(1, Math.round(dead.length / 5))).reduce((a, x) => a + x, 0) / Math.max(1, dead.reduce((a, x) => a + x, 0));
  say('Most wars are small, a few are terrible', 'war sizes are heavy-tailed: exponent about 1.5 to 1.7 (Richardson; Clauset 2018)', `the deadliest fifth of ${dead.length} wars took ${(100 * top).toFixed(0)}% of the lives; median ${dead[dead.length >> 1]}, worst ${dead[0]}`, dead.length < 15 ? 'fail' : band(top, [0.6, 0.95], [0.52, 1]));
  const n = sum((w) => w.split.near), f = sum((w) => w.split.far), sr = rate(n) / rate(f);
  say('Divorce runs through friendships', '75% more likely after a friend has divorced (McDermott, Fowler & Christakis 2013)', `${sr.toFixed(2)} times (${n[1]} and ${f[1]} break-ups)`, band(sr, [1.25, 2.6], [1.08, 4]));
  const b = sum((w) => w.orphan.both), m = sum((w) => w.orphan.noMother), d = sum((w) => w.orphan.noFather), mr = rate(m) / rate(b), fr = rate(d) / rate(b);
  say('A small child without a mother is in danger, without a father less so', 'mother: raised risk in every early population studied; father: no clear effect in half of them (Sear & Mace 2008)', `without mother ${mr.toFixed(2)} times (${m[1]} deaths in ${m[0].toFixed(0)} years), without father ${fr.toFixed(2)} (${d[1]} in ${d[0].toFixed(0)})`, mr >= 1.4 && mr <= 8 && fr < mr ? 'pass' : mr > 1.1 ? 'part' : 'fail');
  const si = W.flatMap((w) => w.siblings), sc = both(si);
  say('Brothers and sisters end up alike, partly', 'sibling correlation about 0.25 in Danish earnings, higher in the United States (Björklund & Jäntti)', `wealth rank r ${sc.toFixed(2)} over ${si.length} pairs`, band(sc, [0.12, 0.5], [0.05, 0.65]));
  const mo = W.flatMap((w) => w.moods), mc = both(mo);
  say('Happy people have happy friends', 'happiness clusters among friends, weakly (Fowler & Christakis 2008*)', `r ${mc.toFixed(2)} over ${mo.length} pairs`, band(mc, [0.05, 0.35], [0.02, 0.5]));
  // offences against size, pooled over years per town
  const T = W.flatMap((w) => w.size).filter((t) => t.length >= 8).map((t) => [mean(t.map((e) => e[0])), Math.log((t.reduce((a, e) => a + e[1], 0) + 0.5) / t.length)] as [number, number]);
  const X = T.map((e) => e[0]), Y = T.map((e) => e[1]), mx = mean(X), my = mean(Y), be = X.reduce((a, v, i) => a + (v - mx) * (Y[i] - my), 0) / X.reduce((a, v) => a + (v - mx) ** 2, 0);
  say('Bigger towns, more crime per head', 'serious crime grows with city size to the power 1.16 (Bettencourt et al. 2007*)', `power ${be.toFixed(2)} over ${T.length} towns`, band(be, [1.03, 1.45], [0.9, 1.8]));
  const G = W.flatMap((w) => w.growth), gr = corr(G.map((e) => e[0]), G.map((e) => e[1]));
  say('Growth does not depend on size', "roughly unrelated (Gibrat's law for cities, Eeckhout 2004*)", `r ${gr.toFixed(2)} over ${G.length} town years`, band(Math.abs(gr), [0, 0.18], [0, 0.32]));
  const B = [0, 1, 2, 3].map((k) => W.reduce((a, w) => a + w.births[k], 0)), sw = (Math.max(...B) - Math.min(...B)) / mean(B), chi = B.reduce((a, v) => a + (v - mean(B)) ** 2 / mean(B), 0);
  say('Births have a season', 'swings of roughly 10 to 50% between seasons in farming societies*', `${(100 * sw).toFixed(0)}% between fullest and emptiest (${B.join(', ')}; chi-square ${chi.toFixed(1)}, chance gives 7.8 or less)`, chi < 7.8 ? 'fail' : band(sw, [0.1, 0.6], [0.06, 0.9]));
  let ex = 0, ob = 0; for (let k = 0; k < 20; k++) { const u = sum((w) => w.wedlock['u' + k] ?? [0, 0]), v = sum((w) => w.wedlock['m' + k] ?? [0, 0]); if (u[0] < 3 || v[0] < 3) continue; ex += v[0] * rate(u); ob += v[1]; }
  say('Marriage calms people down', 'about 35% less crime when married (Sampson, Laub & Wimer 2006*)', `${(ob / ex).toFixed(2)} times the offences of unmarried people of the same age (${ob} offences)`, band(ob / ex, [0.4, 0.88], [0.25, 0.97]));
}

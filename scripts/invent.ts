// Can people invent things nobody listed? Bands with bare hands, apart from the world.
//   node scripts/invent.ts <kind> [bands] [years] [out.json]      then      node scripts/invent.ts report out*.json
import { readFileSync, writeFileSync } from 'node:fs';
import { DEEDS, LAND, NATURE, NEEDS, cost, make, type Need, type Thing } from '../src/sim/matter.ts';
import { RNG, hashSeed } from '../src/sim/rng.ts';

interface How { n: number; analogy: boolean; show: boolean; need: boolean; firing: boolean; looks: boolean; death: boolean; raised: number; useful: boolean; rate: number; without: string[] }
const BASE: How = { n: 50, analogy: true, show: true, need: true, firing: true, looks: true, death: true, raised: 0, useful: false, rate: 1, without: [] };
const KINDS: Record<string, Partial<How>> = {
  blind: { analogy: false, show: false }, // any act on anything, and only what is in use is seen by others
  analogy: { show: false }, // an act that has worked for you comes to mind sooner
  show: { analogy: false }, // people also show each other what is merely odd
  both: { firing: false, looks: false }, // the best of the first round
  firing: { looks: false }, // a hotter fire makes a better pot
  looks: { firing: false }, // people like what is beautiful
  full: {}, noneed: { need: false }, few: { n: 25 }, many: { n: 200 }, noclay: { without: ['clay'] }, slow: { rate: 0.5 }, fast: { rate: 2 },
  raised: { raised: 0.8 }, // children learn from the two who bring them up, each thing with this chance
  raisedhalf: { raised: 0.4 }, raiseduse: { raised: 0.8, useful: true }, // only what those two use, and what goes into it
  raisedfew: { raised: 0.8, n: 25 }, raisedmany: { raised: 0.8, n: 200 }, raisedplain: { raised: 0.8, firing: false, looks: false },
  undying: { death: false }, tireless: { rate: 50 }, // not for realism: is it forgetting, or too few tries?
};
let needs = Object.keys(NEEDS) as Need[], deeds = Object.keys(DEEDS); const ENOUGH: Record<Need, number> = { cut: 1, dig: 1, hold: 1, warm: 1, food: 1000, look: 1 };
let MARK: (keyof Thing & ('strong' | 'edge' | 'temp' | 'fuel' | 'reach' | 'wall' | 'air' | 'hollow' | 'point' | 'coal' | 'shine'))[] = ['strong', 'edge', 'temp', 'fuel', 'reach', 'wall', 'air', 'hollow', 'point', 'coal', 'shine'];
const weighted = <T>(r: RNG, v: readonly T[], w: number[]): T => { let q = r.next() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < v.length; i++) if ((q -= w[i]) <= 0) return v[i]; return v[v.length - 1]; };
interface Mind { age: number; knows: Map<string, Thing>; top: Record<string, number>; wins: Record<string, number>; best: Record<Need, number>; with: Partial<Record<Need, Thing>> }

/** The steps to metal, whether or not anybody kept or wanted the result. */
const STEPS: [string, (x: Thing) => boolean][] = [['charcoal', (x) => !!x.coal && !x.temp], ['charcoal fire', (x) => !!x.coal && !!x.temp], ['1,100 degrees', (x) => x.temp >= 1100 && !!x.coal], ['1,250 degrees', (x) => x.temp >= 1250 && !!x.coal], ['copper', (x) => x.name.startsWith('metal from') && x.mohs === 3], ['iron', (x) => x.name.startsWith('metal from') && x.mohs === 4.5]];
function band(seed: string, h: How, years: number) {
  const r = new RNG(hashSeed(seed)), wild = Object.values(LAND).filter((t) => !h.without.includes(t.key)), crowd = 1 + h.n / 100;
  const worth = (m: Mind, n: Need, x: Thing) => (n === 'food' ? (x.kcal ? x.kcal / cost(x, m.best, crowd) : 0) : NEEDS[n](x));
  /** Takes a thing into use for whatever it does better than what one has. */
  const weigh = (m: Mind, x: Thing): Need[] => needs.filter((n) => { const v = worth(m, n, x); if (v <= m.best[n] * 1.03) return false; m.best[n] = v; m.with[n] = x; return true; });
  const keep = (m: Mind, x: Thing) => { m.knows.set(x.key, x); for (const k of MARK) m.top[k] = Math.max(m.top[k] ?? 0, x[k]); if (!x.wild) { const d = x.key.slice(0, x.key.indexOf('(')); m.wins[d] = (m.wins[d] ?? 0) + 1; } };
  const born = (age: number) => { const m: Mind = { age, knows: new Map(), top: {}, wins: {}, best: { cut: 0, dig: 0, hold: 0, warm: 0, food: 0, look: 0 }, with: {} }; for (const t of wild) { keep(m, t); weigh(m, t); } return m; };
  const learn = (m: Mind, x: Thing) => { for (const p of [...x.from, ...x.used]) if (!m.knows.has(p.key)) return void learn(m, p); keep(m, x); weigh(m, x); };
  const behind = (x: Thing, s: Set<Thing>) => { if (!s.has(x)) { s.add(x); for (const p of [...x.from, ...x.used]) behind(p, s); } return s; };
  /** Somebody of 14, brought up by two of the others. */
  const child = (gone: Mind) => {
    const m = born(14); if (!h.raised) return m;
    const could = all.filter((o) => o !== gone && o.age >= 30), old = could.length ? could : all.filter((o) => o !== gone), taught = new Set<Thing>();
    for (let k = 0; k < 2; k++) { const o = r.pick(old); if (h.useful) for (const x of Object.values(o.with)) behind(x, taught); else for (const x of o.knows.values()) taught.add(x); }
    for (const x of [...taught].filter((x) => !x.wild).sort((p, q) => p.depth - q.depth)) if (r.chance(h.raised) && [...x.from, ...x.used].every((p) => m.knows.has(p.key))) { keep(m, x); weigh(m, x); }
    return m;
  };
  const all: Mind[] = Array.from({ length: h.n }, () => born(r.int(14, 50))), first = new Map<string, [number, string, string, number]>(), curve: number[][] = [], steps: Record<string, { made: number; year: number; kept: number }> = {}, way = { tries: 0, nothing: 0, again: 0, known: 0, people: 0, coal: 0, wall: 0, both: 0, hoped: 0 };
  const isCoal = (x: Thing) => !!x.coal && !!x.temp && !x.wall, isWall = (x: Thing) => !!x.wall && !x.temp;
  for (let day = 0; day < years * 48; day++) {
    for (let i = 0; i < h.n; i++) {
      const m = all[i];
      if (h.death && day % 48 === 0 && (++m.age > 60 || r.chance(m.age > 40 ? 0.03 : 0.01))) { all[i] = child(m); continue; }
      if (r.chance(0.1)) { // works beside somebody
        const o = all[r.int(0, h.n - 1)], u = h.show && r.chance(0.5) ? [...o.knows.values()] : Object.values(o.with), x = u.length ? r.pick(u) : null;
        if (x && !m.knows.has(x.key)) learn(m, x);
      }
      if (!r.chance(0.02 * h.rate)) continue;
      // tinkers with what one uses for whatever is missed most, or with whatever lies about
      const n = weighted(r, needs, needs.map((k) => (h.need ? 1 / (1 + m.best[k] / ENOUGH[k]) : 1)));
      const have = [...m.knows.values()], c = have.filter(isCoal).length, w = have.filter(isWall).length, W = deeds.map((d) => (h.analogy ? 1 + (m.wins[d] ?? 0) : 1));
      way.tries++; way.known += have.length; way.hoped += (((m.with[n] ? 0.6 : 1) * c) / have.length) * (w / have.length) * (W[deeds.indexOf('wall')] / W.reduce((p, q) => p + q, 0));
      const cur = m.with[n], a = cur && r.chance(0.4) ? (r.chance(0.5) || !cur.from.length ? cur : r.pick(cur.from)) : r.pick(have);
      const x = make(h.analogy ? weighted(r, deeds, deeds.map((d) => 1 + (m.wins[d] ?? 0))) : r.pick(deeds), a, r.pick(have));
      if (!x) { way.nothing++; continue; }
      if (m.knows.has(x.key)) { way.again++; continue; }
      const at = STEPS.filter((q) => q[1](x)).map((q) => (steps[q[0]] ??= { made: 0, year: Math.floor(day / 48), kept: 0 })); for (const e of at) e.made++;
      const odd = MARK.some((k) => x[k] > (m.top[k] ?? 0) * 1.05), use = weigh(m, x);
      if (!use.length && !odd) continue;
      keep(m, x); for (const e of at) e.kept++;
      if (use.length && !first.has(x.name)) first.set(x.name, [Math.floor(day / 48), x.name, use.join('+'), x.depth]);
    }
    if (day % 480 === 0) for (const m of all) { let c = false, w = false; for (const x of m.knows.values()) { c ||= isCoal(x); w ||= isWall(x); } way.people++; way.coal += +c; way.wall += +w; way.both += +(c && w); }
    if ((day + 1) % 4800 === 0) curve.push(needs.map((k) => all.reduce((a, m) => a + m.best[k], 0) / h.n));
  }
  return { seed, first: [...first.values()], curve, steps, way };
}

const [kind, ...rest] = process.argv.slice(2);
if (kind !== 'report') {
  const bands = Number(rest[1] ?? 40), years = Number(rest[2] ?? 1000), h = { ...BASE, ...KINDS[kind] };
  NATURE.firing = h.firing; if (!h.looks) { needs = needs.filter((n) => n !== 'look'); deeds = deeds.filter((d) => d !== 'pierce'); MARK = MARK.filter((k) => k !== 'shine'); }
  writeFileSync(rest[0], JSON.stringify({ kind, years, bands: Array.from({ length: bands }, (_, i) => band(`${rest[3] ?? 'band'}-${i}`, h, years)) }));
} else {
  type Band = ReturnType<typeof band>;
  const F = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')) as { kind: string; years: number; bands: Band[] }), order = Object.keys(KINDS); F.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  const LOOK: [string, RegExp][] = [['fire', /^(\w+ )*fire/], ['cooked food', /^cooked/], ['tool on handle', / on /], ['sewn clothes', /^sewn/], ['fired pot', /fired .*pot/], ['sown grain', /sown/], ['beads', /^beads/], ['metal', /metal/]];
  const year = (b: Band, x: RegExp) => Math.min(...b.first.filter((f) => x.test(f[1])).map((f) => f[0])), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const late = (b: Band, y: number) => b.first.filter((f) => f[0] >= y / 2).length;
  console.log('PUT TO USE AT LEAST ONCE, % of bands\n' + ' '.repeat(10) + LOOK.map((l) => l[0].padStart(15)).join('') + '  useful things, first half, second half, deepest');
  for (const { kind: k, years: y, bands: B } of F) console.log(k.padEnd(10) + LOOK.map(([, x]) => `${Math.round(100 * mean(B.map((b) => +Number.isFinite(year(b, x)))))}`.padStart(15)).join('') + `  ${mean(B.map((b) => b.first.length - late(b, y))).toFixed(1).padStart(24)} ${mean(B.map((b) => late(b, y))).toFixed(1).padStart(12)} ${mean(B.map((b) => Math.max(...b.first.map((f) => f[3])))).toFixed(1).padStart(8)}`);
  console.log('\nSTEPS TO METAL, % of bands that ever made it (and % that kept it)\n' + ' '.repeat(10) + STEPS.map((q) => q[0].padStart(16)).join(''));
  for (const { kind: k, bands: B } of F) console.log(k.padEnd(10) + STEPS.map(([n]) => `${Math.round(100 * mean(B.map((b) => +!!b.steps[n])))} (${Math.round(100 * mean(B.map((b) => +!!b.steps[n]?.kept)))})`.padStart(16)).join(''));
  console.log('\nTHE WAY TO A WALLED CHARCOAL FIRE, per band\n' + ' '.repeat(10) + ['tries', 'nothing %', 'known %', 'things known', 'know coal %', 'know wall %', 'know both %', 'hits hoped'].map((q) => q.padStart(14)).join(''));
  for (const { kind: k, bands: B } of F) { if (!B[0].way) continue; const t = (q: keyof Band['way']) => mean(B.map((b) => b.way[q])), pc = (a: number, b: number) => ((100 * a) / b).toFixed(1); console.log(k.padEnd(10) + [t('tries').toFixed(0), pc(t('nothing'), t('tries')), pc(t('again'), t('tries')), (t('known') / t('tries')).toFixed(1), pc(t('coal'), t('people')), pc(t('wall'), t('people')), pc(t('both'), t('people')), t('hoped').toFixed(3)].map((q) => q.padStart(14)).join('')); }
  console.log('\nMETAL PUT TO USE: % of bands, middle year of the first, % of those where the first use was looks alone');
  for (const { kind: k, bands: B } of F) { const m = B.map((b) => b.first.filter((f) => /metal/.test(f[1])).sort((p, q) => p[0] - q[0])[0]).filter(Boolean), y = m.map((f) => f[0]).sort((p, q) => p - q); console.log(k.padEnd(10) + `${Math.round((100 * m.length) / B.length)}`.padStart(6) + `${y.length ? y[y.length >> 1] : '-'}`.padStart(8) + `${m.length ? Math.round((100 * m.filter((f) => f[2] === 'look').length) / m.length) : '-'}`.padStart(8)); }
  if (F[0].years >= 2000) { console.log('\nNEW USEFUL THINGS in each 1,000 years, mean of bands'); for (const { kind: k, years: y, bands: B } of F) console.log(k.padEnd(12) + Array.from({ length: y / 1000 }, (_, i) => mean(B.map((b) => b.first.filter((f) => Math.floor(f[0] / 1000) === i).length)).toFixed(1).padStart(7)).join('')); console.log('\nMETAL IN USE by the end of each 1,000 years, % of bands'); for (const { kind: k, years: y, bands: B } of F) console.log(k.padEnd(12) + Array.from({ length: y / 1000 }, (_, i) => Math.round(100 * mean(B.map((b) => +b.first.some((f) => /metal/.test(f[1]) && f[0] < (i + 1) * 1000)))).toString().padStart(7)).join('')); }
  console.log('\nAT THE END, mean of everybody (food in kcal for an hour of work)\n' + ' '.repeat(10) + needs.map((n) => n.padStart(9)).join(''));
  for (const { kind: k, bands: B } of F) console.log(k.padEnd(10) + needs.map((n, i) => mean(B.map((b) => b.curve.at(-1)![i] ?? 0)).toFixed(n === 'food' ? 0 : 2).padStart(9)).join(''));
  const both = F.find((f) => f.kind === 'full'); if (both) { const o = both.bands.map((b) => LOOK.map(([n, x]) => [year(b, x), n] as const).filter((q) => Number.isFinite(q[0])).sort((p, q) => p[0] - q[0]).map((q) => q[1]).join(' > ')), c = new Map<string, number>(); for (const s of o) c.set(s, (c.get(s) ?? 0) + 1); console.log(`\nORDER OF DISCOVERY in "full": ${c.size} different orders in ${o.length} bands, the commonest in ${Math.max(...c.values())}`); console.log('\nEVERY 100 YEARS, "full", food: ' + both.bands[0].curve.map((_, i) => mean(both.bands.map((b) => b.curve[i][4])).toFixed(0)).join(' ')); }
}

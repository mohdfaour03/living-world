// Pattern checks: does this town show regularities that real societies show?
//
// Method, following the validation literature (Grimm et al. 2005, 2020; Windrum et al. 2007;
// Larooij & Tornberg 2025): test several patterns at once, at more than one level, with the
// pass bands fixed here in advance, and report misses as plainly as matches. Each check also
// says whether the pattern is EMERGENT (nothing in the rules asks for it) or BUILT IN (a rule
// encodes it directly, so matching it only shows the rule works).
//
// The reference figures were re-checked against the papers themselves (see the notes on each
// check). Where that check changed a figure, the pass band was changed with it and says so.
//
// Nothing in this file changes the simulation, and it never touches the simulation's random
// generator, so looking at the patterns cannot alter what happens in the town.
import type { Simulation } from './sim.ts';
import type { Person } from './types.ts';
import { RNG } from './rng.ts';

export type Verdict = 'match' | 'partial' | 'miss' | 'wait';
export interface Pattern {
  id: string;
  domain: 'Wealth' | 'Social ties' | 'Life course' | 'Health' | 'Daily life';
  name: string;
  real: string; // what real societies show
  source: string;
  measured: string; // what this town shows
  verdict: Verdict;
  origin: 'emergent' | 'built in' | 'mixed';
  value: number; // headline number, NaN while waiting
}

// ---------------------------------------------------------------- small statistics
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
function sd(a: number[]) {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / Math.max(1, a.length - 1));
}
function median(a: number[]) {
  if (!a.length) return NaN;
  const s = a.slice().sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/** Gini with the small-sample correction n/(n-1) (Deltas 2003). */
export function gini(values: number[]) {
  const a = values.filter((v) => v >= 0).sort((x, y) => x - y);
  const n = a.length;
  if (n < 2) return NaN;
  let cum = 0;
  let weighted = 0;
  for (let i = 0; i < n; i++) {
    cum += a[i];
    weighted += (i + 1) * a[i];
  }
  if (cum <= 0) return 0;
  const g = (2 * weighted) / (n * cum) - (n + 1) / n;
  return Math.min(1, (g * n) / (n - 1));
}
function ranks(a: number[]) {
  const idx = a.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]);
  const r = new Array<number>(a.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
}
function pearson(x: number[], y: number[]) {
  const mx = mean(x);
  const my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) * (x[i] - mx);
    syy += (y[i] - my) * (y[i] - my);
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN;
}
const f2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : 'n/a');
const f1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : 'n/a');
const pc = (v: number) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : 'n/a');

// ---------------------------------------------------------------- the friendship graph
interface Graph {
  people: Person[];
  adj: Set<number>[];
  edges: [number, number][];
}
function friendGraph(sim: Simulation): Graph {
  const people = sim.living.filter((p) => p.alive && sim.age(p) >= 12);
  const index = new Map<number, number>();
  people.forEach((p, i) => index.set(p.id, i));
  const adj: Set<number>[] = people.map(() => new Set());
  const edges: [number, number][] = [];
  people.forEach((p, i) => {
    for (const [oid, rl] of p.rels) {
      if (!rl.friend) continue;
      const j = index.get(oid);
      if (j === undefined || j <= i) continue;
      if (!sim.people[oid].rels.get(p.id)?.friend) continue;
      adj[i].add(j);
      adj[j].add(i);
      edges.push([i, j]);
    }
  });
  return { people, adj, edges };
}
/** Share of connected triples that close into triangles. */
function transitivity(adj: Set<number>[]) {
  let closed = 0;
  let triples = 0;
  for (let i = 0; i < adj.length; i++) {
    const nb = [...adj[i]];
    const k = nb.length;
    if (k < 2) continue;
    triples += (k * (k - 1)) / 2;
    for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) if (adj[nb[a]].has(nb[b])) closed++;
  }
  return triples ? closed / triples : 0;
}
/** A random graph in which every person keeps exactly their number of friends (Maslov & Sneppen 2002). */
function rewired(g: Graph, rng: RNG): Set<number>[] {
  const adj = g.adj.map((s) => new Set(s));
  const edges = g.edges.map((e) => [e[0], e[1]] as [number, number]);
  const m = edges.length;
  for (let t = 0; t < m * 10; t++) {
    const e1 = edges[rng.int(0, m)];
    const e2 = edges[rng.int(0, m)];
    const [a, b] = e1;
    let [c, d] = e2;
    if (rng.chance(0.5)) [c, d] = [d, c];
    if (a === c || a === d || b === c || b === d) continue;
    if (adj[a].has(d) || adj[c].has(b)) continue;
    adj[a].delete(b); adj[b].delete(a); adj[c].delete(d); adj[d].delete(c);
    adj[a].add(d); adj[d].add(a); adj[c].add(b); adj[b].add(c);
    e1[1] = d;
    e2[0] = c;
    e2[1] = b;
  }
  return adj;
}
function bfs(adj: Set<number>[], start: number): Int32Array {
  const dist = new Int32Array(adj.length).fill(-1);
  dist[start] = 0;
  const q = [start];
  for (let h = 0; h < q.length; h++) {
    const u = q[h];
    for (const v of adj[u]) if (dist[v] < 0) {
      dist[v] = dist[u] + 1;
      q.push(v);
    }
  }
  return dist;
}

// ---------------------------------------------------------------- the checks
export function analyse(sim: Simulation): Pattern[] {
  const rng = new RNG(20260101); // private generator: never the simulation's own
  const out: Pattern[] = [];
  const L = sim.living.filter((p) => p.alive);
  const adults = L.filter((p) => sim.age(p) >= 18);
  const years = sim.day / 48;
  const wait = (p: Omit<Pattern, 'verdict' | 'value' | 'measured'>, why: string) => out.push({ ...p, measured: why, verdict: 'wait', value: NaN });

  // --- Wealth 1: savings are spread more unequally than income
  {
    const base = {
      id: 'wealth-vs-income', domain: 'Wealth' as const, name: 'Savings are more unequal than income',
      real: 'Wealth is far more concentrated than income in every country measured.',
      source: 'Davies et al. 2011; Saez & Zucman 2016', origin: 'emergent' as const,
    };
    if (years < 2) wait(base, 'Needs two full years of incomes.');
    else {
      const gw = gini(adults.map((p) => p.money));
      const gi = gini(adults.map((p) => p.incomeLast));
      out.push({ ...base, measured: `Gini of savings ${f2(gw)}, of yearly income ${f2(gi)}.`, value: gw - gi, verdict: gw > gi + 0.05 ? 'match' : gw > gi ? 'partial' : 'miss' });
    }
  }
  // --- Wealth 2: how concentrated savings are
  {
    const gw = gini(adults.map((p) => p.money));
    out.push({
      id: 'wealth-gini', domain: 'Wealth', name: 'A few hold most of the wealth',
      // Band revised after checking the source: within-country wealth Ginis run from about 0.55 to 0.80
      // (median about 0.7), with the top tenth typically holding about half. Read from the 2007 draft.
      real: 'Within countries the wealth Gini runs from about 0.55 to 0.80 (median near 0.7); the richest tenth typically hold about half.',
      source: 'Davies et al. 2011 (figures from the 2007 draft)', origin: 'emergent',
      measured: `Gini of savings ${f2(gw)}. The richest tenth hold ${pc(topShare(adults.map((p) => p.money), 0.1))}.`,
      value: gw, verdict: gw >= 0.55 && gw <= 0.85 ? 'match' : gw >= 0.45 && gw <= 0.92 ? 'partial' : 'miss',
    });
  }
  // --- Wealth 3: children's earnings track their parents'
  {
    const base = {
      id: 'mobility', domain: 'Wealth' as const, name: "Children's fortunes track their parents'",
      real: 'Parent and child income ranks are correlated: a slope of about 0.34 in the United States.',
      source: 'Chetty et al. 2014; Charles & Hurst 2003', origin: 'emergent' as const,
    };
    // Earnings per year actually on record. Dividing by a whole working life, as this check first did,
    // understated everyone who was already grown when the record began, and scrambled the parents' ranks.
    const seen = (p: Person) => {
      const from = Math.max(p.birthDay + 16 * 48, Math.floor((p.life[0]?.t ?? 0) / 144));
      const to = Math.min(p.alive ? sim.day : p.endDay, p.birthDay + 65 * 48);
      return (to - from) / 48;
    };
    const rate = (p: Person) => p.earned / Math.max(1, seen(p));
    const xs: number[] = [];
    const ys: number[] = [];
    for (const c of sim.people) {
      if (c.gone === 'left' || sim.age(c) < 24 || !c.parents.length || c.life[0]?.c !== 'born') continue;
      if (seen(c) < 4 || !c.parents.some((id) => seen(sim.people[id]) >= 4)) continue; // too little on record to judge
      xs.push(mean(c.parents.filter((id) => seen(sim.people[id]) >= 4).map((id) => rate(sim.people[id]))));
      ys.push(rate(c));
    }
    if (xs.length < 30) wait(base, `Needs 30 grown children born in the town; ${xs.length} so far.`);
    else {
      const r = pearson(ranks(xs), ranks(ys));
      out.push({ ...base, measured: `Rank correlation of lifetime earnings, parent to child: ${f2(r)} (${xs.length} pairs).`, value: r, verdict: r >= 0.15 && r <= 0.6 ? 'match' : r >= 0.05 ? 'partial' : 'miss' });
    }
  }

  // --- the friendship network
  const g = friendGraph(sim);
  const n = g.people.length;
  const m = g.edges.length;
  const kbar = n ? (2 * m) / n : 0;
  const enough = m >= 60;
  {
    const base = {
      id: 'clustering', domain: 'Social ties' as const, name: 'Friends of friends are friends',
      real: 'Social networks are far more clustered than chance: two of your friends are likely friends too.',
      source: 'Watts & Strogatz 1998; Newman & Park 2003', origin: 'mixed' as const,
    };
    if (!enough) wait(base, `Needs at least 60 friendships; ${m} so far.`);
    else {
      const c = transitivity(g.adj);
      const nulls: number[] = [];
      for (let i = 0; i < 8; i++) nulls.push(transitivity(rewired(g, rng)));
      const c0 = mean(nulls);
      const z = (c - c0) / Math.max(1e-4, sd(nulls));
      out.push({
        ...base, value: c / Math.max(1e-4, c0),
        measured: `Clustering ${f2(c)} against ${f2(c0)} in shuffled networks with the same friend counts (${f1(c / Math.max(1e-4, c0))} times chance, z = ${f1(z)}).`,
        verdict: c >= 2.5 * c0 && z > 3 ? 'match' : c >= 1.4 * c0 && z > 2 ? 'partial' : 'miss',
      });
    }
  }
  {
    const base = {
      id: 'small-world', domain: 'Social ties' as const, name: 'Everyone is a few handshakes apart',
      real: 'Despite the clustering, chains between any two people stay about as short as in a random network.',
      source: 'Watts & Strogatz 1998', origin: 'emergent' as const,
    };
    if (!enough) wait(base, `Needs at least 60 friendships; ${m} so far.`);
    else {
      // giant component, then average distance from a sample of its members
      let best: Int32Array | null = null;
      let bestSize = 0;
      const seen = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (seen[i]) continue;
        const d = bfs(g.adj, i);
        let size = 0;
        for (let j = 0; j < n; j++) if (d[j] >= 0) { seen[j] = 1; size++; }
        if (size > bestSize) { bestSize = size; best = d; }
      }
      const members: number[] = [];
      for (let j = 0; j < n; j++) if (best![j] >= 0) members.push(j);
      let sum = 0;
      let cnt = 0;
      for (let s = 0; s < Math.min(40, members.length); s++) {
        const d = bfs(g.adj, members[rng.int(0, members.length)]);
        for (const j of members) if (d[j] > 0) { sum += d[j]; cnt++; }
      }
      const len = cnt ? sum / cnt : NaN;
      const random = kbar > 1 ? Math.log(bestSize) / Math.log(kbar) : NaN;
      const share = bestSize / n;
      out.push({
        ...base, value: len / random,
        measured: `Average chain ${f1(len)} steps against ${f1(random)} expected by chance; ${pc(share)} of people are in one connected web.`,
        verdict: share >= 0.75 && len <= random * 1.6 ? 'match' : share >= 0.5 && len <= random * 2.2 ? 'partial' : 'miss',
      });
    }
  }
  {
    const base = {
      id: 'assortativity', domain: 'Social ties' as const, name: 'The well-connected befriend the well-connected',
      real: 'In social networks, unlike most others, popular people tend to be linked to other popular people.',
      source: 'Newman & Park 2003', origin: 'emergent' as const,
    };
    if (!enough) wait(base, `Needs at least 60 friendships; ${m} so far.`);
    else {
      const x: number[] = [];
      const y: number[] = [];
      for (const [a, b] of g.edges) {
        x.push(g.adj[a].size, g.adj[b].size);
        y.push(g.adj[b].size, g.adj[a].size);
      }
      const r = pearson(x, y);
      out.push({ ...base, value: r, measured: `Correlation between friends' numbers of friends: ${f2(r)}.`, verdict: r > 0.05 ? 'match' : r > -0.05 ? 'partial' : 'miss' });
    }
  }
  {
    const base = {
      id: 'homophily', domain: 'Social ties' as const, name: 'Birds of a feather',
      real: 'People befriend those like themselves, strongly so by age.',
      source: 'McPherson, Smith-Lovin & Cook 2001', origin: 'mixed' as const,
    };
    if (!enough) wait(base, `Needs at least 60 friendships; ${m} so far.`);
    else {
      const zFor = (attr: number[]) => {
        const gap = (a: number[]) => {
          let s = 0;
          for (const [i, j] of g.edges) s += Math.abs(a[i] - a[j]);
          return s / m;
        };
        const obs = gap(attr);
        const nulls: number[] = [];
        for (let t = 0; t < 120; t++) nulls.push(gap(rng.shuffle(attr.slice())));
        return { obs, null: mean(nulls), z: (obs - mean(nulls)) / Math.max(1e-6, sd(nulls)) };
      };
      const age = zFor(g.people.map((p) => sim.age(p)));
      const wealth = zFor(g.people.map((p) => Math.log10(1 + p.money)));
      out.push({
        ...base, value: age.z,
        measured: `Friends are ${f1(age.obs)} years apart on average against ${f1(age.null)} by chance (z = ${f1(age.z)}). By wealth, z = ${f1(wealth.z)}.`,
        verdict: age.z < -3 ? 'match' : age.z < -1.5 ? 'partial' : 'miss',
      });
    }
  }
  {
    const base = {
      id: 'closure', domain: 'Social ties' as const, name: 'New friends come through mutual friends',
      real: 'The chance two people form a tie rises with the number of acquaintances they already share.',
      source: 'Kossinets & Watts 2006', origin: 'mixed' as const,
    };
    const recent = sim.obs.ties.slice(-600);
    if (recent.length < 60 || !enough) wait(base, `Needs 60 new friendships on record; ${recent.length} so far.`);
    else {
      const obs = recent.filter((t) => t.common > 0).length / recent.length;
      let hit = 0;
      let tries = 0;
      for (let t = 0; t < 4000; t++) {
        const i = rng.int(0, n);
        const j = rng.int(0, n);
        if (i === j || g.adj[i].has(j)) continue;
        tries++;
        for (const k of g.adj[i]) if (g.adj[j].has(k)) { hit++; break; }
      }
      const chance = tries ? hit / tries : NaN;
      const ratio = obs / Math.max(0.002, chance);
      out.push({
        ...base, value: ratio,
        measured: `${pc(obs)} of new friendships were between people who already shared a friend, against ${pc(chance)} of random pairs (${f1(ratio)} times chance).`,
        verdict: ratio >= 2 ? 'match' : ratio >= 1.3 ? 'partial' : 'miss',
      });
    }
  }
  {
    // circles of closeness
    const close: number[] = [];
    const good: number[] = [];
    for (const p of adults) {
      let c = 0;
      let k = 0;
      for (const [oid, rl] of p.rels) {
        if (!sim.people[oid].alive) continue;
        if (rl.aff >= 0.7) c++;
        if (rl.aff >= 0.4) k++;
      }
      close.push(c);
      good.push(k);
    }
    const c = mean(close);
    const k = mean(good);
    const okC = c >= 3 && c <= 8;
    const okK = k >= 9 && k <= 25;
    out.push({
      id: 'circles', domain: 'Social ties', name: 'Circles of closeness',
      real: 'Social circles come in layers of about 3 to 5, then 9 to 15, then 30 to 45, each roughly three times the last.',
      source: 'Zhou et al. 2005; Hill & Dunbar 2003; Saramäki et al. 2014', origin: 'mixed', // each person's budget of closeness is set by hand
      measured: `Adults average ${f1(c)} very close ties and ${f1(k)} warm ones.`,
      value: c, verdict: okC && okK ? 'match' : okC || okK ? 'partial' : 'miss',
    });
  }

  // --- life course
  {
    const base = {
      id: 'gompertz', domain: 'Life course' as const, name: 'Risk of death doubles every 8 years or so',
      real: 'After about age 40 the yearly risk of dying rises exponentially, with a doubling time consistently around 8 years across populations.',
      source: 'Jones, as reported in Kirkwood 2015', origin: 'built in' as const,
    };
    const xs: number[] = [];
    const ys: number[] = [];
    for (let b = 4; b < 10; b++) {
      if (sim.obs.deaths[b] >= 3 && sim.obs.exposure[b] > 5) {
        xs.push(b * 10 + 5);
        ys.push(Math.log(sim.obs.deaths[b] / sim.obs.exposure[b]));
      }
    }
    if (xs.length < 3) wait(base, 'Needs deaths on record in three age bands above 40.');
    else {
      const mx = mean(xs);
      const my = mean(ys);
      let num = 0, den = 0;
      for (let i = 0; i < xs.length; i++) {
        num += (xs[i] - mx) * (ys[i] - my);
        den += (xs[i] - mx) * (xs[i] - mx);
      }
      const dbl = Math.log(2) / (num / den);
      out.push({ ...base, value: dbl, measured: `Risk doubles every ${f1(dbl)} years of age (from ${[...sim.obs.deaths].reduce((a, b) => a + b, 0)} deaths).`, verdict: dbl >= 6 && dbl <= 11 ? 'match' : dbl >= 4 && dbl <= 15 ? 'partial' : 'miss' });
    }
  }
  {
    const base = {
      id: 'marriage-age', domain: 'Life course' as const, name: 'First marriages bunch in early adulthood',
      real: 'Ages at first marriage form one peak in the twenties with a long tail of later marriages.',
      source: 'Coale & McNeil 1972', origin: 'mixed' as const,
    };
    const a = sim.obs.marriageAges;
    if (a.length < 25) wait(base, `Needs 25 first marriages on record; ${a.length} so far.`);
    else {
      const med = median(a);
      const mu = mean(a);
      out.push({ ...base, value: med, measured: `Median age ${f1(med)}, mean ${f1(mu)} (${a.length} first marriages).`, verdict: med >= 20 && med <= 32 && mu >= med ? 'match' : med >= 18 && med <= 38 ? 'partial' : 'miss' });
    }
  }
  {
    const base = {
      id: 'fertility-age', domain: 'Life course' as const, name: 'Childbearing follows a single hump',
      real: "Births by mother's age rise to one peak in the twenties or early thirties, then fall away.",
      source: 'Schmertmann 2003', origin: 'mixed' as const,
    };
    const a = sim.obs.birthAges;
    if (a.length < 40) wait(base, `Needs 40 births on record; ${a.length} so far.`);
    else {
      const bins = new Array<number>(6).fill(0); // 15-19 ... 40-44
      for (const v of a) bins[Math.max(0, Math.min(5, Math.floor((v - 15) / 5)))]++;
      const peak = bins.indexOf(Math.max(...bins));
      let turns = 0;
      // a change of direction only counts if it is larger than counting noise on bands this small
      const real = (a: number, b: number) => (Math.abs(a - b) > Math.sqrt(a + b) ? Math.sign(b - a) : 0);
      let dir = 0;
      for (let i = 1; i < 6; i++) {
        const d = real(bins[i - 1], bins[i]);
        if (d && dir && d !== dir) turns++;
        if (d) dir = d;
      }
      out.push({ ...base, value: mean(a), measured: `Mean age at birth ${f1(mean(a))}; most births at ${15 + peak * 5} to ${19 + peak * 5}; counts by five-year band ${bins.join(', ')}.`, verdict: peak >= 1 && peak <= 3 && turns <= 1 ? 'match' : peak >= 1 && peak <= 4 ? 'partial' : 'miss' });
    }
  }

  // --- health
  {
    const base = {
      // Revised after checking the source: the paper does not endorse a 20/80 rule for these diseases
      // ("no general rule emerges"). What it measures is the dispersion k of cases caused per case;
      // k below 1 means a few cases cause most spread. So the check now uses k.
      id: 'superspreading', domain: 'Health' as const, name: 'A few people cause most infections',
      real: 'Cases caused per case are very uneven. The dispersion k is about 0.16 for SARS (90% range 0.11 to 0.64); below 1 means a few people drive an outbreak.',
      source: 'Lloyd-Smith et al. 2005', origin: 'mixed' as const,
    };
    const cases = sim.obs.lastOutbreak.length >= 30 ? sim.obs.lastOutbreak : sim.obs.cases;
    if (cases.length < 30) wait(base, `Needs an outbreak of 30 or more cases; largest on record ${cases.length}.`);
    else {
      const caused = new Map<number, number>();
      for (const c of cases) caused.set(c.id, 0);
      let passed = 0;
      for (const c of cases) if (c.by >= 0 && caused.has(c.by)) {
        caused.set(c.by, caused.get(c.by)! + 1);
        passed++;
      }
      const counts = [...caused.values()].sort((x, y) => y - x);
      let top = 0;
      for (let i = 0; i < Math.ceil(counts.length * 0.2); i++) top += counts[i];
      const share = passed ? top / passed : NaN;
      const mu = mean(counts);
      const variance = sd(counts) ** 2;
      const k = variance > mu ? (mu * mu) / (variance - mu) : Infinity; // method of moments
      out.push({
        ...base, value: Number.isFinite(k) ? k : 99,
        measured: `Dispersion k = ${Number.isFinite(k) ? f2(k) : 'none (even spread)'}; the most infectious fifth caused ${pc(share)} of ${passed} infections in an outbreak of ${cases.length}.`,
        verdict: k < 1 ? 'match' : k < 4 ? 'partial' : 'miss',
      });
    }
  }

  // --- daily life
  {
    const base = {
      id: 'mood-clock', domain: 'Daily life' as const, name: 'Mood follows the clock',
      // Benchmark replaced in December 2026. It used to be the mood of Twitter posts (Golder & Macy 2011: peaks in the morning
      // and again near midnight). A later study asked 49,218 people directly and found no late peak. Read as a press summary
      // only: it gives the direction, not the hourly sizes.
      real: 'People feel best when they wake up and worst around midnight.',
      source: 'Bu, Bone & Fancourt 2025', origin: 'mixed' as const,
    };
    if (sim.obs.moodHours[12] < 10) wait(base, 'Needs ten days of hourly mood.');
    else {
      const most = Math.max(...sim.obs.moodHours);
      const seenAt = (h: number) => sim.obs.moodHours[h] >= most * 0.4; // skip hours when nearly everyone sleeps
      const prof = [...sim.obs.moodByHour].map((v, h) => (seenAt(h) ? v / sim.obs.moodHours[h] : NaN));
      const known = prof.filter(Number.isFinite);
      const peak = prof.indexOf(Math.max(...known));
      const low = prof.indexOf(Math.min(...known));
      const swing = Math.max(...known) - Math.min(...known);
      const avg = (a: number, b: number) => mean(prof.slice(a, b).filter(Number.isFinite));
      const morning = peak >= 5 && peak <= 11 && swing > 0.01;
      const falls = avg(21, 24) < avg(6, 10) && (low >= 21 || low <= 4);
      out.push({
        ...base, value: peak,
        measured: `Mood peaks around ${peak}:00 and is lowest around ${low}:00 (a swing of ${Math.round(swing * 100)} points). From early morning to late evening it changes by ${Math.round((avg(21, 24) - avg(6, 10)) * 100)}.`,
        verdict: morning && falls ? 'match' : morning || falls ? 'partial' : 'miss',
      });
    }
  }
  return out;
}

function topShare(values: number[], frac: number) {
  const a = values.slice().sort((x, y) => y - x);
  const total = a.reduce((s, v) => s + v, 0);
  if (total <= 0) return NaN;
  let top = 0;
  for (let i = 0; i < Math.ceil(a.length * frac); i++) top += a[i];
  return top / total;
}

export function summarise(patterns: Pattern[]) {
  const c = { match: 0, partial: 0, miss: 0, wait: 0 };
  for (const p of patterns) c[p.verdict]++;
  return c;
}

// Pattern checks for the island as a whole: how people and goods move between towns.
// Same rules as patterns.ts: bands fixed in advance, misses reported as plainly as matches.
// The regularities below are standard textbook ones, stated from general knowledge of the literature;
// unlike the town-level figures, they have not been re-read in the original papers.
import type { Realm } from './realm.ts';
import type { Pattern } from './patterns.ts';

const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
function corr(x: number[], y: number[]) {
  const mx = mean(x), my = mean(y);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < x.length; i++) {
    a += (x[i] - mx) * (y[i] - my);
    b += (x[i] - mx) ** 2;
    c += (y[i] - my) ** 2;
  }
  return b > 0 && c > 0 ? a / Math.sqrt(b * c) : NaN;
}
type P = Omit<Pattern, 'domain'> & { domain: string };

export function analyseRealm(R: Realm): P[] {
  const out: P[] = [];
  const n = R.towns.length;
  const pairs: { a: number; b: number; d: number; mass: number; moved: number; trade: number; v: number }[] = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (R.ruined[a] || R.ruined[b]) continue;
    const together = Math.min(R.obs.popDays[a] / Math.max(1, R.stats[a].pop), R.obs.popDays[b] / Math.max(1, R.stats[b].pop));
    if (together < 48 * 3) continue; // both must have stood side by side for a few years
    const pa = R.obs.popDays[a], pb = R.obs.popDays[b];
    pairs.push({ a, b, d: R.route(a, b).days, mass: (pa * pb) / 1e9, moved: 0, trade: 0, v: R.tie(a, b).v });
  }
  const find = (a: number, b: number) => pairs.find((p) => p.a === Math.min(a, b) && p.b === Math.max(a, b));
  for (const m of R.obs.moves) { const p = find(m.a, m.b); if (p) p.moved++; }
  for (const t of R.obs.trade) { const p = find(t.a, t.b); if (p) p.trade += t.v; }
  const wait = (p: Omit<P, 'verdict' | 'value' | 'measured'>, why: string) => out.push({ ...p, measured: why, verdict: 'wait', value: NaN });
  {
    const base = {
      id: 'migration-distance', domain: 'Movement', name: 'Most people who move do not go far',
      real: 'Migration falls off with distance: near towns exchange far more people than far ones of the same size.',
      source: 'Ravenstein 1885; Zipf 1946', origin: 'mixed' as const,
    };
    if (R.obs.moves.length < 80 || pairs.length < 6) wait(base, `Needs 80 moves between towns; ${R.obs.moves.length} so far.`);
    else {
      const r = corr(pairs.map((p) => Math.log(p.d)), pairs.map((p) => Math.log((p.moved + 0.5) / p.mass)));
      out.push({ ...base, value: r, measured: `Correlation of distance with moves, allowing for town size: ${r.toFixed(2)} over ${pairs.length} pairs of towns.`, verdict: r < -0.4 ? 'match' : r < -0.15 ? 'partial' : 'miss' });
    }
  }
  {
    const base = {
      id: 'migration-age', domain: 'Movement', name: 'Movers are mostly young adults',
      real: 'The chance of moving peaks in the late teens to early thirties and falls steadily after.',
      source: 'Rogers & Castro 1981', origin: 'mixed' as const,
    };
    const adults = R.obs.moves.filter((m) => m.age >= 18);
    if (adults.length < 60) wait(base, `Needs 60 adult moves; ${adults.length} so far.`);
    else {
      const young = adults.filter((m) => m.age < 40 && m.age >= 20).length / R.obs.ageDays.slice(2, 4).reduce((a, b) => a + b, 0);
      const old = adults.filter((m) => m.age >= 40).length / R.obs.ageDays.slice(4).reduce((a, b) => a + b, 0);
      const k = young / Math.max(1e-9, old);
      out.push({ ...base, value: k, measured: `People aged 20 to 39 were ${k.toFixed(1)} times as likely to move as those over 40 (${adults.length} adult moves).`, verdict: k >= 1.8 ? 'match' : k >= 1.2 ? 'partial' : 'miss' });
    }
  }
  {
    const base = {
      id: 'trade-gravity', domain: 'Trade', name: 'Trade follows gravity',
      real: 'Trade between two places grows with their size and shrinks with the distance between them.',
      source: 'Tinbergen 1962', origin: 'mixed' as const,
    };
    if (R.obs.trade.length < 150 || pairs.length < 6) wait(base, `Needs 150 caravans delivered; ${R.obs.trade.length} so far.`);
    else {
      const r = corr(pairs.map((p) => Math.log(p.mass / p.d ** 2)), pairs.map((p) => Math.log(p.trade + 20)));
      out.push({ ...base, value: r, measured: `Correlation of trade with size over distance squared: ${r.toFixed(2)} over ${pairs.length} pairs.`, verdict: r > 0.5 ? 'match' : r > 0.2 ? 'partial' : 'miss' });
    }
  }
  {
    const base = {
      id: 'one-price', domain: 'Trade', name: 'Trade pulls prices together',
      real: 'Prices differ less between places that trade a lot and lie close together.',
      source: 'The law of one price; Engel & Rogers 1996', origin: 'emergent' as const,
    };
    if (pairs.length < 8 || R.obs.trade.length < 150) wait(base, 'Needs more pairs of long-standing towns and more caravans.');
    else {
      const gap = (p: (typeof pairs)[number]) => {
        const A = R.towns[p.a].history.slice(-240), B = new Map(R.towns[p.b].history.slice(-240).map((h) => [h.day, h.foodPrice]));
        return mean(A.filter((h) => B.has(h.day)).map((h) => Math.abs(Math.log(h.foodPrice / B.get(h.day)!))));
      };
      const g = pairs.map(gap);
      const r = corr(pairs.map((p) => Math.log(p.d)), g);
      out.push({ ...base, value: r, measured: `Correlation of distance with the gap in food prices: ${r.toFixed(2)}; the average gap is ${(100 * (Math.exp(mean(g)) - 1)).toFixed(0)}%.`, verdict: r > 0.3 ? 'match' : r > 0.05 ? 'partial' : 'miss' });
    }
  }
  return out;
}

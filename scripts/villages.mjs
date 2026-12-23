// Do villages grow and shrink, and can you see it? Counts people, houses and empty houses in every town, every year.
//   node scripts/villages.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/villages.mjs report <out*.json>
// Nothing in the project is changed. At the end of a run it tries how many more houses and farms the map would hold.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48;
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (variant !== 'base') throw new Error(`no such variant: ${variant}`);
  const { Realm } = await import(new URL('../src/sim/realm.ts', import.meta.url).href);
  const R = new Realm({ seed, towns, population });
  const T = new Map();
  const start = (s, i, year) => {
    const t = { name: i, founded: year, ruined: -1, pop: [], houses: [], empty: [], farms: [], shops: [], shut: [], born: [], died: [], came: [], left: [], short: [], tried: [], refused: [], stay: [], last: null, day: { short: 0, tried: 0, refused: 0 }, seen: [] };
    // count the houses the town wants and cannot place. The answer passes through untouched
    const add = s.world.addHouse;
    s.world.addHouse = () => { const b = add(); t.day.tried++; if (!b) t.day.refused++; return b; };
    T.set(s, t);
    return t;
  };
  const look = (year) => {
    for (let i = 0; i < R.towns.length; i++) {
      const s = R.towns[i], t = T.get(s) ?? start(s, i, year);
      if (R.ruined[i] && t.ruined < 0) t.ruined = year;
      if (t.ruined >= 0) continue;
      const alive = s.living.filter((p) => p.alive && !p.away), H = s.world.byType.house, now = { born: s.totals.births, died: s.totals.deaths, came: s.totals.arrivals, left: s.totals.departures };
      t.pop.push(alive.length); t.houses.push(H.length); t.empty.push(H.filter((h) => !h.residents.length).length);
      t.farms.push(s.world.byType.farm.filter((b) => !b.closed).length); t.shops.push(s.world.byType.workshop.filter((b) => !b.closed).length);
      t.shut.push(s.businesses.filter((b) => b.closed).length + s.world.byType.farm.concat(s.world.byType.workshop).filter((b) => b.closed && !s.businesses.includes(b)).length);
      for (const k in now) t[k].push(t.last ? now[k] - t.last[k] : 0);
      t.last = now;
      for (const k in t.day) { t[k].push(t.day[k]); t.day[k] = 0; }
      // of the grown people here ten years ago, how many still are, how many died and how many left
      t.seen.push(alive.filter((p) => s.age(p) >= 16));
      const old = t.seen.at(-11);
      if (old) { t.stay.push([old.length, old.filter((p) => p.alive).length, old.filter((p) => !p.alive && p.gone === 'left').length]); t.seen[t.seen.length - 11] = null; }
    }
  };
  look(0);
  for (let y = 1; y <= years; y++) {
    for (let d = 0; d < YEAR; d++) {
      for (let k = 0; k < 144; k++) R.step();
      for (const s of R.towns) { const t = T.get(s); if (t && s.world.byType.house.filter((h) => !h.residents.length).length < 3) t.day.short++; }
    }
    look(y);
  }
  const end = R.towns.map((s) => {
    const t = T.get(s), W = s.world, was = W.tiles.slice(), room = (f) => { let n = 0; while (n < 400 && f()) n++; W.tiles.set(was); return n; };
    const { last, day, seen, ...keep } = t;
    return { ...keep, roomHouses: room(() => W.addHouse()), roomFarms: room(() => W.addBusiness('farm', 'x')) };
  });
  writeFileSync(out, JSON.stringify({ seed, variant, years, moved: R.totals.moved, towns: end }));
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), all = W.flatMap((w) => w.towns);
  const sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / a.length, pc = (x) => (100 * x).toFixed(1) + '%', at = (a, q) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
  // worlds, not towns or years, are the independent things, so every range comes from drawing whole worlds again
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  const range = (f, show = pc) => { const r = []; for (let k = 0; k < 1000; k++) { const v = f(W.map(() => W[Math.floor(draw() * W.length)])); if (Number.isFinite(v)) r.push(v); } r.sort((a, b) => a - b); return `${show(f(W))} (${show(at(r, 0.025))} to ${show(at(r, 0.975))})`; };
  const n1 = (x) => x.toFixed(1), n0 = (x) => x.toFixed(0), towns = (A) => A.flatMap((w) => w.towns);
  console.log(`${W.length} worlds, ${all.length} towns, ${n0(sum(all.map((t) => sum(t.pop))))} person-years\n`);
  console.log('THE ISLAND');
  for (const y of [0, 10, 20, 30, 40].filter((y) => y <= W[0].years)) {
    const live = all.filter((t) => t.pop[y - t.founded] !== undefined), size = live.map((t) => t.pop[y - t.founded]);
    console.log(`  year ${String(y).padStart(2)}: ${n1(live.length / W.length)} towns, ${n0(sum(size) / W.length)} people, ${n0(sum(live.map((t) => t.houses[y - t.founded])) / W.length)} houses of which ${n0(sum(live.map((t) => t.empty[y - t.founded])) / W.length)} empty; town size ${at(size, 0.1)} / ${at(size, 0.5)} / ${at(size, 0.9)} (tenth, half, nine tenths)`);
  }
  console.log(`  founded after the start ${n1(all.filter((t) => t.founded > 0).length / W.length)} a world, abandoned ${n1(all.filter((t) => t.ruined >= 0).length / W.length)}`);
  const windows = (A, k) => towns(A).flatMap((t) => { const r = []; for (let y = 0; y + k < t.pop.length; y += k) if (t.pop[y] >= 20) r.push([t.pop[y], t.pop[y + k] / t.pop[y] - 1]); return r; });
  console.log('\nHOW MUCH A TOWN CHANGES');
  for (const k of [10, 20, 40].filter((k) => k <= W[0].years)) {
    const w = windows(W, k).map((x) => x[1]);
    if (w.length) console.log(`  over ${k} years: ${pc(at(w, 0.1))} / ${pc(at(w, 0.5))} / ${pc(at(w, 0.9))}; grew by over a tenth ${range((A) => { const v = windows(A, k); return v.filter((x) => x[1] > 0.1).length / v.length; })}, shrank by over a tenth ${range((A) => { const v = windows(A, k); return v.filter((x) => x[1] < -0.1).length / v.length; })}`);
  }
  const old = all.filter((t) => t.pop.length > 20);
  if (old.length) console.log(`  most people ever against fewest, towns of 20 years or more: ${n1(at(old.map((t) => Math.max(...t.pop) / Math.max(1, Math.min(...t.pop))), 0.5))} times in the middle town`);
  console.log('  yearly change by size at the start of ten years:');
  for (const [a, b] of [[20, 60], [60, 100], [100, 140], [140, 180], [180, 240], [240, 9999]]) { const f = (A) => { const v = windows(A, 10).filter((x) => x[0] >= a && x[0] < b); return v.length ? mean(v.map((x) => Math.log(Math.max(0.02, 1 + x[1])) / 10)) : NaN; }; const n = windows(W, 10).filter((x) => x[0] >= a && x[0] < b).length; if (n >= 10) console.log(`    ${a} to ${b === 9999 ? 'more' : b - 1}: ${range(f)} from ${n} cases`); }
  console.log('\nWHERE THE CHANGE COMES FROM, per 1,000 people a year');
  const py = (A) => sum(towns(A).flatMap((t) => t.pop.slice(1)));
  for (const k of ['born', 'died', 'came', 'left']) console.log(`  ${k.padEnd(5)} ${range((A) => (1000 * sum(towns(A).flatMap((t) => t[k].slice(1)))) / py(A), n1)}`);
  console.log(`  of those who came, strangers from beyond the island ${range((A) => 1 - sum(A.map((w) => w.moved)) / sum(towns(A).flatMap((t) => t.came)))}`);
  const S = all.flatMap((t) => t.stay), N = sum(S.map((x) => x[0]));
  if (N) console.log(`  of grown people, ten years later: still there ${pc(sum(S.map((x) => x[1])) / N)}, moved away ${pc(sum(S.map((x) => x[2])) / N)}, dead ${pc(1 - sum(S.map((x) => x[1] + x[2])) / N)}`);
  console.log('\nCAN YOU SEE IT');
  // towns that have fallen at least a fifth below their fullest year: what became of the houses
  const fall = (A) => towns(A).flatMap((t) => { let top = 0; const r = []; t.pop.forEach((p, y) => { if (p >= t.pop[top]) top = y; else if (p <= t.pop[top] * 0.8 && t.pop[top] >= 40) r.push([p / t.pop[top], t.houses[y] / t.houses[top], t.empty[y] / t.houses[y]]); }); return r; });
  const F = fall(W);
  if (F.length) console.log(`  ${F.length} town-years at least a fifth below the fullest year: people ${pc(mean(F.map((x) => x[0])))} of the peak, houses ${range((A) => mean(fall(A).map((x) => x[1])))}, empty ${range((A) => mean(fall(A).map((x) => x[2])))}`);
  console.log(`  houses pulled down or fallen: ${sum(all.map((t) => t.houses.filter((h, y) => y && h < t.houses[y - 1]).length))} town-years with fewer houses than the year before, of ${sum(all.map((t) => t.houses.length - 1))}`);
  console.log('\nIS THE MAP TOO SMALL');
  const days = sum(all.flatMap((t) => t.pop.slice(1))) && sum(all.map((t) => (t.pop.length - 1) * YEAR));
  console.log(`  fewer than three empty houses on ${pc(sum(all.flatMap((t) => t.short)) / days)} of days. A new house was tried ${sum(all.flatMap((t) => t.tried))} times and found no lot ${range((A) => sum(towns(A).flatMap((t) => t.refused)) / Math.max(1, sum(towns(A).flatMap((t) => t.tried))))}`);
  const live = all.filter((t) => t.ruined < 0);
  console.log(`  room left at the end, houses ${at(live.map((t) => t.roomHouses), 0.1)} / ${at(live.map((t) => t.roomHouses), 0.5)} / ${at(live.map((t) => t.roomHouses), 0.9)}, farms ${at(live.map((t) => t.roomFarms), 0.1)} / ${at(live.map((t) => t.roomFarms), 0.5)} / ${at(live.map((t) => t.roomFarms), 0.9)} (tenth, half, nine tenths of towns)`);
  console.log(`  towns with no room for one more house ${pc(live.filter((t) => !t.roomHouses).length / live.length)}, for one more farm ${pc(live.filter((t) => !t.roomFarms).length / live.length)}`);
  for (const [a, b] of [[0, 60], [60, 120], [120, 180], [180, 240], [240, 9999]]) { const v = live.filter((t) => t.pop.at(-1) >= a && t.pop.at(-1) < b); if (v.length) console.log(`    size at the end ${a} to ${b === 9999 ? 'more' : b - 1}: ${v.length} towns, room for ${n1(mean(v.map((t) => t.roomHouses)))} houses and ${n1(mean(v.map((t) => t.roomFarms)))} farms, ${n1(mean(v.map((t) => t.farms.at(-1))))} farms and ${n1(mean(v.map((t) => t.shops.at(-1))))} workshops working, ${n1(mean(v.map((t) => t.shut.at(-1))))} shut`); }
}

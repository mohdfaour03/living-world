// Are seeing, telling and trying wired? After three years of watching and one of choosing: where the ways in people's heads came from.
import { pathToFileURL } from 'node:url';
const root = process.argv[2], imp = (f) => import(pathToFileURL(`${root}/src/sim/${f}.ts`).href);
const { Realm } = await imp('realm'), D = await imp('deeds'), lore = await imp('lore');
D.LORE.watch = D.LORE.choose = true;
const R = new Realm({ seed: 'fen', towns: 2, population: 60 });
const tell = (when) => { let heads = 0, ways = 0, had = 0, never = 0, odd = 0; const lists = new Map();
  for (const t of R.towns) for (const p of t.living) if (p.head) { heads++; const rows = lore.list(p.head); ways += rows.length;
    for (const r of rows) { if (r.from !== lore.NOBODY) had++; if (r.times === 0) never++; if (r.odd) odd++; }
    if (p.jobId >= 0) { const k = t.idx + '/' + t.world.buildings[p.jobId].type; (lists.get(k) ?? lists.set(k, []).get(k)).push(rows.map((r) => `${r.deed},${r.with},${r.part}`).sort().join(' ')); } }
  let same = 0, pairs = 0; for (const L of lists.values()) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { pairs++; if (L[i] === L[j]) same++; }
  console.log(`${when}: ${heads} heads, ${(ways / heads).toFixed(0)} ways a head; had from somebody else ${(100 * had / ways).toFixed(0)}%, never done themselves ${(100 * never / ways).toFixed(0)}%, once surprised them ${(100 * odd / ways).toFixed(0)}%. Pairs of the same trade in the same town with the same list of ways: ${same} of ${pairs}.`); };
for (let i = 0; i < 3 * 48 * 144 - 144; i++) R.step(); tell('after three years of watching');
for (let i = 0; i < 48 * 144; i++) R.step(); tell('after one year of choosing');

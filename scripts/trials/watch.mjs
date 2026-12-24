// Does watching leave the world alone? The same world twice, switches off and watch on, compared by content once heads and their dice are left out.
// usage: node watch.mjs <root of a copy> <seed> <days> [towns] [population]
import { createHash } from 'node:crypto'; import { pathToFileURL } from 'node:url';
const [root, seed, days, towns = 2, population = 60] = process.argv.slice(2), from = (f) => import(pathToFileURL(`${root}/src/sim/${f}.ts`).href);
const { Realm } = await from('realm'), { saveRealm } = await from('persist'), { LORE, TALLY, TRACE } = await from('deeds');
const inOrder = (v) => (Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, inOrder(x)])) : v);
const bare = (R) => { const d = JSON.parse(saveRealm(R)); for (const t of d.towns) { delete t.lore; for (const p of t.people) delete p.head; } for (const p of d.parties) for (const q of p.group) delete q.head; return JSON.stringify(inOrder(d)); };
const run = (watch) => { LORE.watch = watch; const t = Date.now(), R = new Realm({ seed, towns: +towns, population: +population }); for (let i = 0; i < days * 144; i++) R.step(); LORE.watch = false; return { R, s: (Date.now() - t) / 1000 }; };
let ended = 0; const byDeed = {}; TRACE.ended = (sim, p, w, out) => { ended++; };
const a = run(false), b = run(true), A = bare(a.R), B = bare(b.R);
const heads = b.R.towns.reduce((n, t) => n + t.living.filter((p) => p.head).length, 0), living = b.R.towns.reduce((n, t) => n + t.living.length, 0);
console.log(seed, days, 'days:', A === B ? 'SAME' : 'DIFFERENT', createHash('sha1').update(A).digest('hex').slice(0, 12), createHash('sha1').update(B).digest('hex').slice(0, 12), `off ${a.s}s watch ${b.s}s`, `heads ${heads}/${living}`, `ways ended ${ended}`, JSON.stringify(TALLY));
if (A !== B) { let i = 0; while (A[i] === B[i]) i++; console.log('first difference at', i, '\n off  :', A.slice(Math.max(0, i - 200), i + 120), '\n watch:', B.slice(Math.max(0, i - 200), i + 120)); }

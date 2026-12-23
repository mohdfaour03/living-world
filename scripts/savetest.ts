// Checks that a saved and reloaded world carries on exactly as the original does.
import { Realm } from '../src/sim/realm.ts';
import { loadRealm, saveRealm } from '../src/sim/persist.ts';
import { TICKS_PER_DAY } from '../src/sim/types.ts';
const seed = process.argv[2] ?? 'savetest';
const a = new Realm({ seed, towns: 4, population: 110 });
const run = (R: Realm, days: number) => { for (let i = 0; i < days * TICKS_PER_DAY; i++) R.step(); };
run(a, 48 * Number(process.argv[3] ?? 2) + 3);
for (let i = 0; i < 77; i++) a.step();
a.declare(0, 1, 'the save test'); // make sure soldiers are on the road when the file is written
for (let i = 0; i < 20; i++) a.step();
const file = saveRealm(a);
const b = loadRealm(file);
console.log(`saved at day ${a.day}: ${(file.length / 1e6).toFixed(1)} MB, ${a.towns.length} towns, parties on the road: ${a.parties.map((p) => p.kind).join(', ')}`);
console.log(`businesses closed so far: ${a.towns.reduce((s, t) => s + (t.totals.closed ?? 0), 0)}`);
console.log('identical straight after loading:', saveRealm(b) === file);
run(a, 40);
run(b, 40);
const sa = saveRealm(a);
const sb = saveRealm(b);
console.log(`after forty more days original and reloaded are identical:`, sa === sb);
if (sa !== sb) {
  let i = 0;
  while (sa[i] === sb[i]) i++;
  console.log('first difference near:', sa.slice(Math.max(0, i - 200), i + 80), '\n  vs\n', sb.slice(Math.max(0, i - 60), i + 80));
  process.exit(1);
}

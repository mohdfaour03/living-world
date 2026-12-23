// Fights many separate wars from one saved world, moving only the armies and not the towns' daily life.
import { pathToFileURL } from 'node:url';
const [, , code, seed, years, count] = process.argv;
const u = (f) => pathToFileURL(code + f).href;
const { Realm } = await import(u('/src/sim/realm.ts')); const { saveRealm, loadRealm } = await import(u('/src/sim/persist.ts'));
const R0 = new Realm({ seed, towns: 5, population: 150 }); for (let i = 0; i < years * 48 * 144; i++) R0.step();
R0.parties = []; const J = saveRealm(R0), out = [], t0 = Date.now();
let R = null, lost = 99;
for (let n = 0; n < count && Date.now() - t0 < 60000; n++) {
  if (lost > 40) { R = loadRealm(J); lost = 0; R.rng.state = (R.rng.state + n * 7919 + 1) >>> 0; } for (const w of R.wars) if (w.end < 0) w.end = 0; R.lord.fill(-1); R.parties = [];
  for (const s of R.towns) { s.weary = 0; for (const q of s.living) { q.old = []; q.away = 0; q.health = Math.max(q.health, 0.8); } }
  const L = R.live(), a = L[n % L.length], b = L[(n + 1 + Math.floor(n / L.length) % (L.length - 1)) % L.length];
  for (const t of R.ties.values()) t.allied = false;
  const stake = Math.abs(R.rng.next() - R.rng.next()) * 0.5, w = R.declare(a, b, 'test', R.day, stake); if (!w) continue;
  let day = R.day;
  for (let k = 0; k < 600 && w.end < 0; k++) {
    const p = R.parties.find((x) => x.kind === 'army' && x.war === w.id && !x.back);
    if (p) { R.parties = R.parties.filter((x) => x !== p); R.battle(p); R.parties = []; for (const s of R.towns) for (const q of s.living) q.away = 0; }
    else R.press(w, ++day);
  }
  lost += w.lostA + w.lostB;
  out.push([w.lostA + w.lostB, w.battles.length, w.outcome.slice(0, 40)]);
}
const d = out.map((o) => o[0]).sort((x, y) => y - x), sum = d.reduce((x, y) => x + y, 0), top = d.slice(0, Math.round(d.length / 5)).reduce((x, y) => x + y, 0);
console.log(`${seed}: ${d.length} wars, top fifth ${(100 * top / sum).toFixed(0)}%, mean ${(sum / d.length).toFixed(1)}, zero ${d.filter((x) => !x).length}, median ${d[d.length >> 1]}, sizes ${d.filter((_, i) => i % Math.ceil(d.length / 24) === 0).join(' ')}; battles max ${Math.max(...out.map((o) => o[1]))}; one battle ${out.filter((o) => o[1] === 1).length}`);

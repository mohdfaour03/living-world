// One small island: likeness of couples at the wedding and N years on, and (if instrumented) what moved them.
import { pathToFileURL } from 'node:url';
const [, , code, seed, secs] = process.argv; const u = (f) => pathToFileURL(code + f).href;
const { Realm } = await import(u('/src/sim/realm.ts')); const C = await import(u('/src/sim/culture.ts'));
const R = new Realm({ seed, towns: 2, population: 170 }), YEAR = 48, seen = new Map(), rows = [], t0 = Date.now(); let cy = 0, day = 0;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const dist = (s, a, b) => { const F = s.living.filter((p) => s.age(p) >= 18 && p.sex === 'f'), M = s.living.filter((p) => s.age(p) >= 18 && p.sex === 'm'); let d = 0, e = 0; for (let k = 0; k < 8; k++) { const f = F.map((p) => p.v[k]), m = M.map((p) => p.v[k]), mf = mean(f), mm = mean(m), vf = mean(f.map((x) => (x - mf) ** 2)), vm = mean(m.map((x) => (x - mm) ** 2)), all = (vf + vm) / 2; d += (a.v[k] - b.v[k]) ** 2 / all; e += (vf + vm + (mf - mm) ** 2) / all; } return [d, e]; };
let splits = 0; const hook = () => { for (const s of R.towns) if (!s.hooked) { s.hooked = 1; const f = s.breakup; s.breakup = function (a, b, w) { if (a.married) splits++; return f.call(this, a, b, w); }; } }; hook();
while (Date.now() - t0 < secs * 1000 && day < 20 * YEAR) {
  for (let i = 0; i < 144; i++) R.step(); day++; hook();
  for (const s of R.towns) for (const p of s.living) if (p.married && p.sex === 'f' && p.partnerId >= 0) {
    const o = s.people[p.partnerId]; if (o.sex !== 'm') continue; cy += 1 / YEAR;
    const k = p.key + '-' + o.key, e = seen.get(k); if (!e) seen.set(k, { day, d: day > 2 ? dist(s, p, o) : null }); else if (e.d && day === e.day + 4 * YEAR) rows.push([...e.d, ...dist(s, p, o)]);
  }
}
const like = (k) => 1 - rows.reduce((a, r) => a + r[k], 0) / rows.reduce((a, r) => a + r[k + 1], 0);
console.log(`${seed}: ${(day / YEAR).toFixed(1)} years, ${rows.length} couples, wedding ${like(0).toFixed(2)}, 4 years on ${like(2).toFixed(2)}, change ${(like(2) - like(0)).toFixed(2)}, break-ups ${(100 * splits / cy).toFixed(2)} per 100 (${splits} in ${cy.toFixed(0)})`);
if (C.ACC) console.log('  squared distance per couple-year: ' + Object.entries(C.ACC).sort((a, b) => a[1] - b[1]).map(([k, v]) => `${k} ${(v / cy).toFixed(3)}`).join(', '));

// Why do people go hungry? Measures it, and asks "what if" by switching one thing off in a throwaway copy of the rules.
//   node scripts/famine.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/famine.mjs report <out*.json>
// The project itself is never changed. Variants are for finding causes; they are not proposals.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const EDITS = {
  base: [],
  nodrought: [['realm.ts', 'for (const i of this.live()) this.towns[i].famine(', 'for (const i of [] as number[]) this.towns[i].famine(']],
  barns: [['sim.ts', 'const keep = (pop * (this.realm ? 9 : 4)) / Math.max(1, W.farm.length);', 'const keep = Infinity;']],
  roads: [['realm.ts', ' || sim.famineDays > 0) return;', ') return;'], ['sim.ts', 'if (this.famineDays <= 0) {\n      for (const m of markets) {', 'if (true) {\n      for (const m of markets) {']],
  // someone with the price of one loaf can buy one loaf
  loaf: [['mind.ts', 'Math.floor((p.money * 0.8) / price)));', 'Math.max(p.money >= price ? 1 : 0, Math.floor((p.money * 0.8) / price))));']],
  // someone who shares a home and can pay for bread takes it home, and does not eat at the tavern instead
  bread: [['mind.ts', 'else if (kitchenOpen && age >= 12 && tavern!.stockFood >= 1 && p.money >= tavern!.priceFood) {', 'else if (kitchenOpen && age >= 12 && tavern!.stockFood >= 1 && p.money >= tavern!.priceFood && !(home && home.residents.length > 1 && marketOpen && market!.stockFood >= 1 && p.money * 0.8 >= market!.priceFood)) {']],
  // an empty pantry is reason enough to shop, for anyone who can pay for one loaf rather than three
  notice: [['mind.ts', 'home.food < home.residents.length * 2 && p.money >= market!.priceFood * 3) {', 'home.food < home.residents.length * 2 && (p.money >= market!.priceFood * 3 || (home.food < 1 && p.money * 0.8 >= market!.priceFood))) {']],
  family: [['mind.ts', 'else if (kitchenOpen && age >= 12 && tavern!.stockFood >= 1 && p.money >= tavern!.priceFood) {', 'else if (kitchenOpen && age >= 12 && tavern!.stockFood >= 1 && p.money >= tavern!.priceFood && !(home && home.residents.length > 1 && marketOpen && market!.stockFood >= 1 && p.money * 0.8 >= market!.priceFood)) {'], ['mind.ts', 'home.food < home.residents.length * 2 && p.money >= market!.priceFood * 3) {', 'home.food < home.residents.length * 2 && (p.money >= market!.priceFood * 3 || (home.food < 1 && p.money * 0.8 >= market!.priceFood))) {']],
};
const WHY = {
  bare: 'no food for sale anywhere', unsent: 'barns have food, the shop is bare', tavern: 'only the tavern has food', pantry: 'there is food at home', eating: 'past the worst, eating again',
  loaf: 'has the price of a loaf, shop will not sell one', able: 'has the money, has not bought', orphan: 'a child with no grown-up at home',
  family: 'a grown-up at home could stock the pantry', thin: 'a grown-up at home could buy a little', broke: 'nobody at home can buy a loaf',
};
const WHEN = ['drought', 'after', 'war', 'lean', 'soil', 'other'], YEAR = 48;
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '20,5,150').split(',').map(Number);
  const dir = mkdtempSync(join(tmpdir(), 'famine-'));
  cpSync(new URL('../src/sim', import.meta.url), join(dir, 'sim'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  for (const [f, a, b] of EDITS[variant]) {
    const p = join(dir, 'sim', f), s = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
    if (s.split(a).length !== 2) throw new Error(`${variant}: expected exactly one match in ${f}`);
    writeFileSync(p, s.replace(a, () => b));
  }
  const { Realm } = await import(pathToFileURL(join(dir, 'sim', 'realm.ts')).href);
  const R = new Realm({ seed, towns, population });
  const zero = () => ({ days: 0, starving: 0, dead: 0 });
  const o = { seed, variant, years, py: 0, dead: 0, when: Object.fromEntries(WHEN.map((w) => [w, zero()])), small: zero(), who: { bare: 0, poor: 0, shut: 0, child: 0 }, why: { dry: {}, calm: {} }, kids: {}, state: {}, homes: { small: { dry: {}, calm: {} }, other: { dry: {}, calm: {} } }, pay: { small: [0, 0], other: [0, 0] }, reach: {}, grown: 0, exported: 0, imported: 0, droughts: [] };
  const T = new Map(), gone = new Set();
  const barn = (s) => s.businesses.reduce((a, b) => a + b.stockFood, 0);
  // look at noon, when the shops have had their delivery and are open
  while (R.towns[0].tick % 144 !== 72) R.step();
  for (let day = 1; day <= years * YEAR; day++) {
    for (let k = 0; k < 144; k++) {
      R.step();
      for (const s of R.towns) {
        const t = T.get(s) ?? { last: 0, grown: [], out: [], sold: s.totals.exported, bought: s.totals.imported, today: 0, since: 999, open: null }; T.set(s, t);
        if (s.reaped !== t.last) { t.today += s.reaped > t.last ? s.reaped - t.last : s.reaped; t.last = s.reaped; }
      }
    }
    for (let i = 0; i < R.towns.length; i++) {
      const s = R.towns[i], t = T.get(s), pop = s.living.filter((p) => p.alive).length;
      const sold = s.totals.exported - t.sold; t.sold += sold; o.exported += sold;
      const bought = s.totals.imported - t.bought; t.bought += bought; o.imported += bought;
      o.grown += t.today; t.grown.push(t.today); t.out.push(sold); t.today = 0;
      if (!pop) continue;
      const dry = s.famineDays > 0, food = barn(s), m = s.world.byType.market[0];
      if (dry && !t.open) {
        const sum = (a) => a.slice(-YEAR).reduce((x, y) => x + y, 0);
        t.open = { pop, barnDays: food / pop, soldYear: sum(t.out) / pop, normal: sum(t.grown) / Math.min(YEAR, t.grown.length) / pop, days: 0, grown: 0, worst: 0, treasury: s.treasury / pop };
      }
      if (t.open && !dry) { o.droughts.push(t.open); t.open = null; t.since = 0; }
      if (!dry) t.since++;
      const war = R.wars.some((w) => w.end < 0 && (w.a === i || w.b === i));
      const w = o.when[dry ? 'drought' : t.since <= 24 ? 'after' : war ? 'war' : s.weather < 0.8 ? 'lean' : s.soil < 0.86 ? 'soil' : 'other'];
      let hungry = 0, dead = 0;
      for (const p of s.living) if (p.alive && p.starving) {
        hungry++;
        const shop = m && m.stockFood >= 1;
        if (!shop) o.who.bare++; else if (p.money < m.priceFood) o.who.poor++; else o.who.shut++;
        if (s.age(p) < 16) o.who.child++;
        const age = s.age(p), home = s.home(p), price = m ? m.priceFood : 1.5;
        const grown = home ? home.residents.map((id) => s.people[id]).filter((q) => q.alive && !q.away && q !== p && s.age(q) >= 16) : [];
        const best = Math.max(0, ...grown.map((q) => q.money));
        const farms = s.world.byType.farm.reduce((a, b) => a + b.stockFood, 0), inn = s.world.byType.tavern.reduce((a, b) => a + b.stockFood, 0);
        const y = !shop ? (farms >= pop * 0.5 ? 'unsent' : inn >= 1 ? 'tavern' : 'bare') : (home ? home.food : p.pack) >= 1 ? 'pantry' : p.hunger > 0.03 ? 'eating'
          : age >= 12 && p.money >= price ? (p.money * 0.8 < price ? 'loaf' : 'able') : age < 16 && !grown.length ? 'orphan' : best >= price * 3 ? 'family' : best >= price ? 'thin' : 'broke';
        const g = o.why[dry || t.since <= 24 ? 'dry' : 'calm']; g[y] = (g[y] ?? 0) + 1;
        if (age < 16) o.kids[y] = (o.kids[y] ?? 0) + 1;
        // what the hands at home are doing. Able: 14 to 64, well, not in jail, not away. Room on a farm: fewer than 10 hands
        const size = pop < 80 ? 'small' : 'other', all = home ? home.residents.map((id) => s.people[id]).filter((q) => q.alive && !q.away) : [p];
        const able = all.filter((q) => s.age(q) >= 14 && s.age(q) < 65 && !q.sick && !(q.jailUntil > s.tick)), jobless = able.filter((q) => q.jobId < 0);
        const room = s.world.byType.farm.some((f) => !f.closed && f.employees.length > 0 && f.employees.length < 10);
        const h = p.hunger > 0.03 ? 'mending' : !shop ? 'bare' : (home ? home.food : p.pack) >= 1 || best >= price || (age >= 12 && p.money >= price) ? 'could' : !able.length ? 'nohands' : !jobless.length ? 'working' : room ? 'idleroom' : 'idlefull';
        const H = o.homes[size][dry || t.since <= 24 ? 'dry' : 'calm']; H[h] = (H[h] ?? 0) + 1;
        // food within reach and still empty: how, and how old
        if (h === 'could') { const c = `${(home ? home.food : p.pack) >= 1 ? 'pantry' : best * 0.8 >= price || (age >= 12 && p.money * 0.8 >= price) ? 'buy' : 'short'} ${age < 5 ? 'under 5' : age < 12 ? '5 to 11' : '12 and over'}`; o.reach[c] = (o.reach[c] ?? 0) + 1; }
        if (h === 'working') { const P = o.pay[size]; P[0] += able.reduce((a, q) => { const b = s.world.buildings[q.jobId]; return a + b.wage * (0.55 + 0.9 * q.skill); }, 0) / price / all.length; P[1]++; }
        for (const [k, v] of [['sick', p.sick], ['jailed', p.jailUntil > s.tick], ['homeless', !home], ['under 5', age < 5], ['5 to 11', age >= 5 && age < 12], ['12 to 15', age >= 12 && age < 16], ['65 and over', age >= 65]]) if (v) o.state[k] = (o.state[k] ?? 0) + 1;
      }
      for (const p of s.living) if (!p.alive && p.starving && !gone.has(p) && p.gone !== 'left') { gone.add(p); dead++; }
      if (t.open) { t.open.days++; t.open.grown += t.grown.at(-1) / pop; t.open.worst = Math.max(t.open.worst, hungry / pop); }
      for (const z of pop < 80 ? [w, o.small] : [w]) { z.days += pop; z.starving += hungry; z.dead += dead; }
      o.py += pop / YEAR; o.dead += dead;
    }
  }
  writeFileSync(out, JSON.stringify(o));
  rmSync(dir, { recursive: true, force: true });
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const add = (A, f) => A.reduce((a, w) => a + f(w), 0), pc = (x) => (100 * x).toFixed(1) + '%', mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const hunger = (A) => add(A, (w) => add(WHEN, (k) => w.when[k].starving)) / add(A, (w) => w.py * YEAR), death = (A) => (100 * add(A, (w) => w.dead)) / add(A, (w) => w.py);
  const by = (v) => W.filter((w) => w.variant === v), B = by('base'), all = add(B, (w) => add(WHEN, (k) => w.when[k].starving));
  console.log(`${B.length} worlds, ${add(B, (w) => w.py).toFixed(0)} person-years. Starving on a given day: ${pc(hunger(B))}. Starved to death: ${death(B).toFixed(2)} per 100 a year.\n\nWHEN (share of time, share of all hunger, share starving at such times, deaths)`);
  for (const k of WHEN) { const d = add(B, (w) => w.when[k].days), s = add(B, (w) => w.when[k].starving); console.log(`  ${k.padEnd(8)} ${pc(d / add(B, (w) => w.py * YEAR)).padStart(6)} ${pc(s / all).padStart(6)} ${pc(s / Math.max(1, d)).padStart(6)} ${add(B, (w) => w.when[k].dead)}`); }
  console.log(`  towns under 80: ${pc(add(B, (w) => w.small.starving) / Math.max(1, add(B, (w) => w.small.days)))} starving`);
  console.log(`\nWHO is starving: shop bare ${pc(add(B, (w) => w.who.bare) / all)}, food there but cannot pay ${pc(add(B, (w) => w.who.poor) / all)}, food there and could pay ${pc(add(B, (w) => w.who.shut) / all)}; under 16: ${pc(add(B, (w) => w.who.child) / all)}`);
  if (B[0].why) {
    const n = (f) => add(B, f), dry = n((w) => add(Object.values(w.why.dry), (x) => x)), calm = n((w) => add(Object.values(w.why.calm), (x) => x)), kids = n((w) => add(Object.values(w.kids), (x) => x));
    console.log('\nWHY, first reason that applies (in and after droughts, at other times, children under 16 at any time)');
    for (const k in WHY) console.log(`  ${pc(n((w) => w.why.dry[k] ?? 0) / dry).padStart(6)} ${pc(n((w) => w.why.calm[k] ?? 0) / calm).padStart(6)} ${pc(n((w) => w.kids[k] ?? 0) / kids).padStart(6)}  ${WHY[k]}`);
    console.log('  of all the hungry: ' + ['under 5', '5 to 11', '12 to 15', '65 and over', 'sick', 'jailed', 'homeless'].map((k) => `${k} ${pc(n((w) => w.state[k] ?? 0) / all)}`).join(', '));
  }
  if (B[0].homes) {
    const HOMES = { mending: 'had already eaten, still weak', bare: 'nothing in the shop', could: 'food at home, or someone there could buy it', nohands: 'cannot pay, nobody at home fit to work', working: 'cannot pay, everyone fit to work has a job', idleroom: 'cannot pay, a jobless hand and a farm with room', idlefull: 'cannot pay, a jobless hand but no farm with room' };
    const cols = [['small', 'calm'], ['small', 'dry'], ['other', 'calm'], ['other', 'dry']], tot = (A, [a, b]) => add(A, (w) => add(Object.values(w.homes[a][b]), (x) => x)), part = (k, c) => (A) => add(A, (w) => w.homes[c[0]][c[1]][k] ?? 0) / tot(A, c);
    let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
    const range = (f) => { const r = []; for (let k = 0; k < 2000; k++) r.push(f(B.map(() => B[Math.floor(draw() * B.length)]))); r.sort((a, b) => a - b); return `${pc(f(B))} (${pc(r[50])} to ${pc(r[1949])})`; };
    console.log('\nTHE HANDS AT HOME, first that applies. Towns under 80: ordinary times, droughts and after. Larger towns: the same');
    for (const k in HOMES) console.log(`  ${cols.map((c) => pc(part(k, c)(B)).padStart(6)).join(' ')}  ${HOMES[k]}`);
    console.log(`  ${cols.map((c) => String(tot(B, c)).padStart(6)).join(' ')}  hungry people counted, once a day`);
    for (const k of ['idleroom', 'working']) console.log(`  small towns, ordinary times, "${HOMES[k]}": ${range(part(k, cols[0]))}`);
    for (const z of ['small', 'other']) console.log(`  where all have jobs, a full day's pay buys ${(add(B, (w) => w.pay[z][0]) / Math.max(1, add(B, (w) => w.pay[z][1]))).toFixed(2)} meals for each person at home (${z === 'small' ? 'towns under 80' : 'larger towns'}); a grown-up needs about 1.65`);
  }
  if (B[0].reach) {
    const n = (k) => add(B, (w) => w.reach[k] ?? 0), t = add(B, (w) => add(Object.values(w.reach), (x) => x));
    console.log('\nFOOD WITHIN REACH AND STILL EMPTY, share of them: under 5, 5 to 11, 12 and over');
    for (const [k, l] of [['pantry', 'there is a meal at home'], ['buy', 'someone at home could buy at least one loaf'], ['short', 'someone has the price of a loaf, but may spend only 80% of a purse']]) console.log(`  ${['under 5', '5 to 11', '12 and over'].map((a) => pc(n(`${k} ${a}`) / t).padStart(6)).join(' ')}  ${l}`);
  }
  if (B[0].homes) {
    const CALM = ['war', 'lean', 'soil', 'other'], K = ['mending', 'bare', 'could', 'nohands', 'working', 'idleroom', 'idlefull'];
    console.log('\nORDINARY TIMES, hungry per 1000 people a day: ' + ['ate since', 'shop bare', 'in reach', 'no hands', 'all work', 'jobless', 'no room', 'all'].map((x) => x.padStart(10)).join(''));
    for (const v of Object.keys(EDITS)) { const A = by(v); if (!A.length || !A[0].homes) continue; const d = add(A, (w) => add(CALM, (k) => w.when[k].days)), r = K.map((k) => (1000 * add(A, (w) => (w.homes.small.calm[k] ?? 0) + (w.homes.other.calm[k] ?? 0))) / d); console.log(`  ${v.padEnd(44)}` + [...r, r.reduce((a, b) => a + b, 0)].map((x) => x.toFixed(2).padStart(10)).join('')); }
  }
  const g = add(B, (w) => w.grown);
  console.log(`\nFOOD: of every 100 meals grown, ${((100 * add(B, (w) => w.exported)) / g).toFixed(1)} are sold down the river; councils buy back ${((100 * add(B, (w) => w.imported)) / g).toFixed(1)}`);
  const D = B.flatMap((w) => w.droughts);
  if (D.length) console.log(`\nDROUGHTS: ${D.length} town droughts, ${mean(D.map((d) => d.days)).toFixed(1)} days. Meals per head in store at the start ${mean(D.map((d) => d.barnDays)).toFixed(1)}; sold off in the year before ${mean(D.map((d) => d.soldYear)).toFixed(1)}; harvest lost ${mean(D.map((d) => d.normal * d.days - d.grown)).toFixed(1)}; usually grown a day ${mean(D.map((d) => d.normal)).toFixed(2)}; worst day ${pc(mean(D.map((d) => d.worst)))} starving; council coin per head ${mean(D.map((d) => d.treasury)).toFixed(1)}`);
  console.log('\nWHAT IF (same seeds, 95% range from redrawing the worlds)');
  let z = 11; const rnd = () => ((z = (z * 48271) % 2147483647) / 2147483647);
  for (const v of Object.keys(EDITS)) {
    const P = B.map((b) => [b, W.find((w) => w.variant === v && w.seed === b.seed)]).filter((p) => p[1]); if (!P.length) continue;
    const V = P.map((p) => p[1]), r = [];
    for (let k = 0; k < 4000; k++) { const S = P.map(() => P[Math.floor(rnd() * P.length)]); r.push(hunger(S.map((p) => p[1])) / hunger(S.map((p) => p[0])) - 1); }
    r.sort((a, b) => a - b);
    const CALM = ['war', 'lean', 'soil', 'other'], calm = (A) => add(A, (w) => add(CALM, (k) => w.when[k].starving)) / add(A, (w) => add(CALM, (k) => w.when[k].days)), little = (A) => add(A, (w) => w.small.starving) / Math.max(1, add(A, (w) => w.small.days));
    const span = (f) => { const x = []; for (let k = 0; k < 4000; k++) { const S = P.map(() => P[Math.floor(rnd() * P.length)]); x.push(f(S.map((p) => p[1])) / f(S.map((p) => p[0])) - 1); } x.sort((a, b) => a - b); return `${pc(f(P.map((p) => p[0])))} to ${pc(f(V))}, change ${pc(f(V) / f(P.map((p) => p[0])) - 1)} (${pc(x[100])} to ${pc(x[3899])})`; };
    const dr = add(V, (w) => w.when.drought.starving + w.when.after.starving) / Math.max(1, add(V, (w) => w.when.drought.days + w.when.after.days));
    console.log(`  ${v.padEnd(10)} starving ${pc(hunger(V)).padStart(5)}  change ${pc(hunger(V) / hunger(B) - 1).padStart(7)} (${pc(r[100])} to ${pc(r[3899])})  deaths ${death(V).toFixed(2)}  in and after droughts ${pc(dr)}  people ${(add(V, (w) => w.py) / V.length / V[0].years).toFixed(0)}`);
    if (v !== 'base') console.log(`             ordinary times ${span(calm)}; towns under 80 ${span(little)}`);
  }
}

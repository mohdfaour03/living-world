// Things have to be built: what does that do to a town? Counts houses, builders, costs and what becomes of people, every town, every year.
//   node scripts/houses.mjs run <out.json> <seed> <variant> [years,towns,people]
//   node scripts/houses.mjs report <out*.json>
// Nothing in the project is changed: variants are the rule's own switches. Numbers in brackets are the expectations in docs/houses.md.
import { readFileSync, writeFileSync } from 'node:fs';

const YEAR = 48, KILN = 11;
const VARIANTS = {
  old: 'nothing has to be built (every switch off)',
  new: 'the rule as it is',
  alone: 'houses only: whatever else has to be made is switched off',
  noshops: 'farms, workshops and public buildings appear at once, as before', notools: 'nobody needs tools or carts', noneed: 'houses are ordered when few stand empty, as before',
  lifehalf: 'everything wears out twice as fast', lifedouble: 'and half as fast',
  dayshalf: 'building takes half the work', daysdouble: 'and twice the work',
};
const OFF = { noshops: ['shops'], notools: ['tools', 'carts'], noneed: ['need', 'lanes', 'land'] };
const set = (W, v) => { // the switches of both rules, works.ts and tools.ts
  for (const k of OFF[v] ?? []) if (k in W) W[k] = false;
  for (const k in W) if (typeof W[k] === 'boolean' && (v === 'old' || (v === 'alone' && k !== 'build' && k !== 'wear'))) W[k] = false;
  if (v.startsWith('life')) W.life = v === 'lifehalf' ? 0.5 : 2;
  if (v.startsWith('days') && 'days' in W) W.days = v === 'dayshalf' ? 0.5 : 2;
};
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'run') {
  const [out, seed, variant] = rest, [years, towns, population] = (rest[3] ?? '40,5,150').split(',').map(Number);
  if (!VARIANTS[variant]) throw new Error(`no such variant: ${variant}`);
  const from = (f) => import(new URL(`../src/sim/${f}.ts`, import.meta.url).href);
  const { WORKS, KINDS, price } = await from('works'), { TOOLS } = await from('tools'), { Realm } = await from('realm'), { RENT } = await from('economy');
  set(WORKS, variant);
  set(TOOLS, variant);
  const R = new Realm({ seed, towns, population }), T = new Map(), jobs = new Map(), done = [];
  const sum = (a) => a.reduce((x, y) => x + y, 0), goodsPrice = (s) => s.world.byType.market[0]?.priceGoods ?? 14;
  const fresh = () => ({ days: 0, homeless: 0, hungry: 0, goodsP: 0, foodP: 0, comfort: 0, body: 0, crowd: 0, cover: 0, why: {}, shop: 0, site: 0, own: 0, rent: 0, worth: 0, mend: 0, again: 0, new: 0, town: 0, other: 0, otherFell: 0, tried: 0, refused: 0, fell: {}, old: 0, lost: [0, 0, 0], begun: 0, built: 0, rebuilt: 0 });
  const start = (s, i, year) => {
    const t = { name: i, founded: year, ruined: -1, year: [], now: fresh(), last: null, age: new Map(), wear: new Map() };
    const add = s.world.addHouse, note = s.note.bind(s), die = s.die.bind(s);
    s.die = (p, c) => { // of what, and how old
      const a = s.age(p), k = `${a < 5 ? 'small children' : a > 62 ? 'the old' : 'others'}: ${c === 'starvation' ? 'hunger' : c === 'childbirth' ? c : /old age|a fever|an accident|a sudden illness/.test(c) ? 'the everyday risk' : /wounds|bandits|feud/.test(c) ? 'violence' : 'an epidemic'}`;
      if (p.alive) t.now.why[k] = (t.now.why[k] ?? 0) + 1;
      return die(p, c);
    };
    s.world.addHouse = () => { const b = add(); t.now.tried++; if (!b) t.now.refused++; return b; };
    s.note = (c, e) => {
      const kind = e?.b === undefined ? '' : s.world.buildings[e.b].type;
      if (c === 'raised') t.now.built++; // by a family for itself
      else if ((c === 'begun' || c === 'built' || c === 'rebuilt') && kind === 'house') t.now[c]++;
      if (c === 'fell' && kind !== 'house') t.now.otherFell++;
      else if (c === 'fell') {
        // why nobody stopped it, first reason that applies
        const h = s.world.buildings[e.b], own = h.landlord >= 0 ? s.people[h.landlord] : null, k = h.made ?? 1;
        const why = !e.n ? (own ? 'empty, someone\'s' : 'empty, the town\'s') : jobs.has(h) ? 'waiting for builders' : !own ? 'lived in, the town\'s' : own.money < price(s, k, 0.5) ? 'lived in, owner too poor' : 'lived in, owner could pay';
        t.now.fell[why] = (t.now.fell[why] ?? 0) + 1;
        t.now.lost[k]++;
        if ((s.day - (t.age.get(h) ?? 0)) / YEAR > KINDS[k].frame * WORKS.life * 0.7) t.now.old++;
      }
      note(c, e);
    };
    T.set(s, t);
    return t;
  };
  const look = (year) => {
    for (let i = 0; i < R.towns.length; i++) {
      const s = R.towns[i], t = T.get(s) ?? start(s, i, year);
      if (R.ruined[i] && t.ruined < 0) t.ruined = year;
      if (t.ruined >= 0) continue;
      const alive = s.living.filter((p) => p.alive && !p.away), H = s.world.byType.house, B = s.world.buildings, kinds = [0, 0, 0], ten = { own: [0, 0], let: [0, 0] };
      for (const h of H) {
        if (h.made === undefined) continue;
        kinds[h.made]++;
        // whose house is better built: only houses put up since the record began, for the first ones were handed out by rule
        if (h.built > 0 && h.landlord >= 0 && h.residents.length) { const w = ten[s.people[h.landlord].homeId === h.id ? 'own' : 'let']; w[0]++; if (h.made > 0) w[1]++; }
      }
      const { days, homeless, hungry, goodsP, foodP, comfort, body, crowd, cover, ...n } = t.now, now = { died: s.totals.deaths, born: s.totals.births, came: s.totals.arrivals, left: s.totals.departures };
      t.year.push({
        pop: alive.length, houses: H.length, empty: H.filter((h) => !h.residents.length).length, kinds, ten, wear: sum(H.map((h) => h.wear ?? 0)) / Math.max(1, H.length),
        ruins: B.filter((b) => b.type === 'house' && b.ruin && !b.work && !b.gone).length, sites: B.filter((b) => b.type === 'house' && b.work?.is === 'new').length, gone: B.filter((b) => b.type === 'house' && b.gone).length,
        kiln: (s.known >> KILN) & 1, income: sum(alive.map((p) => Math.max(0, p.incomeLast))), homeless: homeless / Math.max(1, days), hungry: hungry / Math.max(1, days), goodsP: goodsP / YEAR, foodP: foodP / YEAR, cover: cover / YEAR, comfort: comfort / Math.max(1, days), body: body / Math.max(1, days), crowd: crowd / Math.max(1, days), py: days / YEAR,
        ...n, ...Object.fromEntries(Object.entries(now).map(([k, v]) => [k, t.last ? v - t.last[k] : 0])),
      });
      t.last = now; t.now = fresh();
    }
  };
  look(0);
  while (R.tick % 144) R.step();
  for (let y = 1; y <= years; y++) {
    for (let d = 0; d < YEAR; d++) {
      const was = new Map();
      for (const s of R.towns) for (const b of s.world.buildings) {
        if (b.work) was.set(b, { w: b.work, done: b.work.done, come: b.work.come, lord: b.landlord });
        if (b.type === 'house') { T.get(s)?.age.set(b, b.built); T.get(s)?.wear.set(b, b.wear); }
      }
      R.step(); // midnight: yesterday's work is paid for, goods are carted in, crews are found
      for (let i = 0; i < R.towns.length; i++) {
        const s = R.towns[i], t = T.get(s) ?? start(s, i, y), n = t.now, gp = goodsPrice(s);
        if (R.ruined[i]) continue;
        const day = (price(s, 0) - KINDS[0].goods * gp) / (KINDS[0].days * WORKS.days); // what a day of a builder's work is charged at
        for (const b of s.world.buildings) {
          const x = was.get(b), w = b.work;
          if (x) {
            const cost = (x.w.by >= 0 ? x.done * day : 0) + Math.max(0, (w === x.w ? w.come : x.w.come) - x.come) * gp;
            if (b.type !== 'house') { n.other += cost; continue; } // farms, workshops and the rest, where they have to be built too
            n[x.w.is] += cost;
            if (x.lord < 0) n.town += cost;
            const j = jobs.get(b);
            if (j && w === x.w) { if (w.by >= 0 && j.taken < 0) j.taken = j.days; if (!w.go) j.idle++; j.days++; if (x.lord >= 0 && b.landlord < 0 && s.people[x.lord].alive) j.lost = 1; }
          }
          if (x && w !== x.w) { const j = jobs.get(b); jobs.delete(b); if (j?.is === 'again' && x.w.left <= 1e-6) n.lost[j.was]++; if (j) done.push([j.is, j.to, j.days, j.idle, j.taken, x.w.left <= 1e-6 ? 'done' : b.ruin ? 'fell' : 'dropped', j.lost]); }
          if (w && w !== x?.w && b.type !== 'house') n.other += w.come * gp;
          else if (w && w !== x?.w) {
            n[w.is] += w.come * gp; // the first load comes the morning it is ordered
            if (b.landlord < 0) n.town += w.come * gp;
            jobs.set(b, { is: w.is, to: w.to, was: b.made ?? 1, days: 1, idle: w.go ? 0 : 1, taken: w.by >= 0 ? 0 : -1, lost: 0 });
          }
          // thatch and daub seen to by those who live there: the wear that went without a builder
          if (b.type === 'house' && b.made === 0 && !b.ruin && !x) { const up = (t.wear.get(b) ?? 0) + 1 / (KINDS[0].bare * WORKS.life * YEAR) - b.wear; if (up > 1e-6) n.own += (up * KINDS[0].days * WORKS.days) / 0.3; }
        }
        for (const h of s.world.byType.house) if (h.residents.length) n.rent += RENT * s.wageLevel;
        for (const h of s.world.byType.house) if (h.made !== undefined) n.worth += price(s, h.made) / YEAR; // what it would cost to put them all up today
      }
      for (let k = 1; k < 144; k++) {
        R.step();
        if (k !== 60 && k !== 72 && k !== 84 && k !== 96) continue; // ten, twelve, two and four o'clock
        for (const s of R.towns) { const t = T.get(s); if (t) for (const w of s.world.byType.workshop) for (const id of w.employees) { const a = s.people[id].act; if (a.kind === 'work' && a.arrived) t.now[a.dest === w.id ? 'shop' : 'site']++; } }
      }
      for (let i = 0; i < R.towns.length; i++) {
        const s = R.towns[i], n = T.get(s)?.now;
        if (!n || R.ruined[i]) continue;
        for (const p of s.living) if (p.alive && !p.away) { n.days++; if (p.homeId < 0) n.homeless++; if (p.starving) n.hungry++; n.comfort += p.comfort; n.body += p.wear; if (p.homeId >= 0 && s.world.buildings[p.homeId].residents.length > 6) n.crowd++; }
        n.goodsP += goodsPrice(s); n.foodP += s.world.byType.market[0]?.priceFood ?? 0;
        let hands = 0, held = 0; for (const b of [...s.world.byType.farm, ...s.world.byType.workshop]) { hands += b.employees.length; held += Math.min(b.employees.length, b.tools ?? b.employees.length); }
        n.cover += hands ? held / hands : 1;
      }
    }
    look(y);
  }
  writeFileSync(out, JSON.stringify({ seed, variant, years, jobs: done, open: jobs.size, towns: [...T.values()].map(({ now, last, age, wear, ...t }) => t) }));
} else {
  const W = rest.map((f) => JSON.parse(readFileSync(f, 'utf8'))), by = (v) => W.filter((w) => w.variant === v);
  const sum = (a) => a.reduce((x, y) => x + y, 0), pc = (x) => (100 * x).toFixed(1) + '%', n1 = (x) => x.toFixed(1), n2 = (x) => x.toFixed(2), n0 = (x) => x.toFixed(0);
  const at = (a, q) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
  // worlds, not towns or years, are the independent things, so every range comes from drawing whole worlds again
  let q = 7; const draw = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  const spread = (n, f, show) => { const r = []; for (let k = 0; k < 1000; k++) { const v = f(Array.from({ length: n }, () => Math.floor(draw() * n))); if (Number.isFinite(v)) r.push(v); } r.sort((a, b) => a - b); return r.length ? `(${show(r[Math.floor(r.length * 0.025)])} to ${show(r[Math.floor(r.length * 0.975)])})` : ''; };
  const range = (A, f, show = pc) => { const v = f(A); return Number.isFinite(v) ? `${show(v)} ${spread(A.length, (d) => f(d.map((i) => A[i])), show)}` : 'none'; };
  // a town-year: what stood at the end of it and what happened in it
  const years = (A) => A.flatMap((w) => w.towns.flatMap((t) => t.year.slice(1))), tot = (A, k) => sum(years(A).map((y) => (typeof k === 'string' ? y[k] : k(y)))), per = (k, m) => (A) => tot(A, k) / tot(A, m);
  const last = (A) => A.flatMap((w) => w.towns.filter((t) => t.ruined < 0).map((t) => t.year.at(-1)));
  const finished = (A, is) => A.flatMap((w) => w.jobs.filter((j) => is.includes(j[0]) && j[5] === 'done'));
  const hunger = (A) => tot(A, (y) => y.hungry * y.py) / tot(A, 'py'), homeless = (A) => tot(A, (y) => y.homeless * y.py) / tot(A, 'py');
  // towns at least a fifth below their fullest year: people, houses and empty houses against that year, and houses lost a year since
  const shrunk = (A) => A.flatMap((w) => w.towns.flatMap((t) => { let top = 0; const r = []; t.year.forEach((y, i) => { const m = t.year[top]; if (y.pop >= m.pop) top = i; else if (y.pop <= m.pop * 0.8 && m.pop >= 40) r.push([y.pop / m.pop, y.houses / m.houses, y.empty / Math.max(1, y.houses), -Math.log(Math.max(0.02, y.houses / m.houses)) / (i - top)]); }); return r; }));
  // years from the hotter kiln being known in a town to a share of its houses being brick; towns that never got there count as "more than"
  const brick = (A, share) => A.flatMap((w) => w.towns.flatMap((t) => { const a = t.year.findIndex((y) => y.kiln); if (a < 1) return []; const b = t.year.findIndex((y, i) => i >= a && y.kinds[2] >= share * y.houses); return [b < 0 ? [t.year.length - 1 - a, false] : [b - a, true]]; }));
  const KIND = ['posts and thatch', 'timber frame', 'brick'];

  for (const v of Object.keys(VARIANTS)) {
    const A = by(v); if (!A.length) continue;
    console.log(`\n${v.toUpperCase()}: ${VARIANTS[v]}. ${A.length} worlds, ${n0(tot(A, 'py'))} person-years`);
    for (const y of [0, 10, 20, 30, 40, 60, 80].filter((y) => y <= A[0].years)) {
      const L = A.flatMap((w) => w.towns.map((t) => t.year[y - t.founded]).filter(Boolean)), S = (k) => sum(L.map(k)) / A.length, H = S((x) => x.houses);
      console.log(`  year ${String(y).padStart(2)}: ${n0(S((x) => x.pop))} people, ${n0(H)} houses (${KIND.map((k, i) => `${k} ${pc(S((x) => x.kinds[i]) / H)}`).join(', ')}), wear ${n2(S((x) => x.wear * x.houses) / H)}, empty ${pc(S((x) => x.empty) / H)}, ruins ${n1(S((x) => x.ruins))}, sites ${n1(S((x) => x.sites))}, plots gone back to grass ${n1(S((x) => x.gone))}; town size ${at(L.map((x) => x.pop), 0.1)} / ${at(L.map((x) => x.pop), 0.5)} / ${at(L.map((x) => x.pop), 0.9)}`);
    }
    const F = shrunk(A);
    if (F.length) console.log(`  (4) towns a fifth or more below their fullest year, ${F.length} town-years: people ${pc(sum(F.map((x) => x[0])) / F.length)} of the peak, houses ${range(A, (B) => { const f = shrunk(B); return sum(f.map((x) => x[1])) / f.length; })}\n  (5) their houses lost a year ${range(A, (B) => { const f = shrunk(B); return sum(f.map((x) => x[3])) / f.length; }, (x) => (100 * x).toFixed(2) + '%')}\n  (6) their houses that stand empty ${range(A, (B) => { const f = shrunk(B); return sum(f.map((x) => x[2])) / f.length; })}`);
    if (v === 'old') continue;
    console.log(`  (1) share of craft work that goes into building ${range(A, (B) => tot(B, 'site') / (tot(B, 'site') + tot(B, 'shop')))}`);
    console.log(`      days a year each household spends on its own thatch and daub ${range(A, (B) => tot(B, 'own') / tot(B, (y) => y.houses - y.empty), n2)}`);
    console.log(`  (3) mending and building anew, against what the lived-in houses would fetch in rent ${range(A, per((y) => y.mend + y.again, 'rent'))}; mending alone ${range(A, per('mend', 'rent'))}`);
    console.log(`  (2) the same a year against what it costs to put the houses up ${range(A, per((y) => y.mend + y.again, 'worth'), (x) => (100 * x).toFixed(2) + '%')}; against everybody's income ${range(A, per((y) => y.mend + y.again, 'income'))}; paid by the town ${range(A, per('town', (y) => y.mend + y.again + y.new))}; spent on other buildings, against that on houses ${range(A, per('other', (y) => y.mend + y.again + y.new))}, of which ${tot(A, 'otherFell')} fell in`);
    for (const [is, name] of [[['new'], '(7) a new house'], [['again'], '    a house built anew'], [['mend'], '    a repair']]) { const j = finished(A, is); if (j.length) console.log(`  ${name}, days from the order to the end: ${[0.1, 0.5, 0.9].map((x) => n0(at(j.map((x) => x[2]), x))).join(' / ')} (tenth, half, nine tenths) of ${j.length}; standing still ${range(A, (B) => { const f = finished(B, is); return sum(f.map((x) => x[3])) / sum(f.map((x) => x[2])); })} of the time; done within a year ${pc(j.filter((x) => x[2] <= YEAR).length / j.length)}`); }
    const J = A.flatMap((w) => w.jobs), end = (o) => J.filter((j) => j[5] === o).length;
    console.log(`      jobs done ${end('done')}, given up ${end('dropped')}, fell in under the builders ${end('fell')}, still open at the end ${sum(A.map((w) => w.open))}; sites whose living owner lost them to the town ${J.filter((j) => j[6]).length}`);
    const why = {}; for (const y of years(A)) for (const k in y.fell) why[k] = (why[k] ?? 0) + y.fell[k]; const all = sum(Object.values(why));
    console.log(`      houses that fell in, per 1,000 houses a year ${range(A, (B) => (1000 * tot(B, (y) => sum(Object.values(y.fell)))) / tot(B, 'houses'), n1)}; built anew ${range(A, (B) => (1000 * tot(B, 'rebuilt')) / tot(B, 'houses'), n1)}; new ones ${range(A, (B) => (1000 * tot(B, 'built')) / tot(B, 'houses'), n1)}`);
    console.log(`  (8) of every 100 houses standing, fell in or were replaced in a year: ${KIND.map((k, i) => `${k} ${range(A, (B) => (100 * tot(B, (y) => y.lost[i])) / tot(B, (y) => y.kinds[i]), n2)}`).join(', ')}\n  (9) nobody lived there ${range(A, (B) => tot(B, (y) => (y.fell['empty, someone\'s'] ?? 0) + (y.fell['empty, the town\'s'] ?? 0)) / tot(B, (y) => sum(Object.values(y.fell))))} of those that fell. Why: ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pc(n / all)}`).join(', ')}; with a frame past its years ${all ? pc(tot(A, 'old') / all) : 'none'}`);
    const T = (B, k) => { const L = last(B).map((y) => y.ten[k]); return sum(L.map((x) => x[1])) / sum(L.map((x) => x[0])); };
    console.log(`  (10) houses built since the start that are more than posts and thatch: lived in by their owner ${range(A, (B) => T(B, 'own'))}, let ${range(A, (B) => T(B, 'let'))}; the first over the second ${range(A, (B) => T(B, 'own') / T(B, 'let'), n2)}`);
    for (const s of [0.25, 0.5]) { const b = brick(A, s), yes = b.filter((x) => x[1]).map((x) => x[0]); if (b.length) console.log(`  (11) ${b.length} towns learnt the hotter kiln. Until ${pc(s)} of houses were brick: ${yes.length} got there, after ${yes.length ? [0.1, 0.5, 0.9].map((x) => n0(at(yes, x))).join(' / ') : '-'} years; ${b.length - yes.length} had not, watched for ${b.length - yes.length ? n0(at(b.filter((x) => !x[1]).map((x) => x[0]), 0.5)) : '-'} years`); }
  }

  const old = by('old');
  if (old.length) console.log('\nAGAINST THE OLD RULES, same seeds, change with its 95% range');
  const LINES = [
    ['(12) hungry on a given day', hunger], ['     homeless on a given day', homeless], ['     deaths per person-year', per('died', 'py')], ['     births per person-year', per('born', 'py')], ['     people', (A) => tot(A, 'py') / A.length],
    ['     town size', (A) => tot(A, 'pop') / years(A).length], ['     houses', (A) => tot(A, 'houses') / A.length], ['     price of goods', (A) => tot(A, 'goodsP') / years(A).length], ['     price of food', (A) => tot(A, 'foodP') / years(A).length, n2], ['     hands with tools', (A) => tot(A, 'cover') / years(A).length, pc],
    ['     comfort, 0 to 1', (A) => tot(A, (y) => y.comfort * y.py) / tot(A, 'py'), n2], ['     worn-down bodies, 0 to 1', (A) => tot(A, (y) => y.body * y.py) / tot(A, 'py'), (x) => x.toFixed(3)], ['     living more than six to a house', (A) => tot(A, (y) => y.crowd * y.py) / tot(A, 'py'), pc],
    ...[...new Set(W.flatMap((w) => w.towns.flatMap((t) => t.year.flatMap((y) => Object.keys(y.why ?? {})))))].sort().map((k) => [`     deaths per 1,000, ${k}`, (A) => (1000 * tot(A, (y) => y.why?.[k] ?? 0)) / tot(A, 'py'), n1]), ['     craft hands at work', per((y) => y.shop + y.site, 'py')],
  ];
  for (const v of Object.keys(VARIANTS)) {
    const P = old.map((o) => [o, W.find((w) => w.variant === v && w.seed === o.seed)]).filter((p) => p[1]); if (v === 'old' || !P.length) continue;
    console.log(`  ${v} (${P.length} pairs)`);
    for (const [name, f, as] of LINES) { const a = f(P.map((p) => p[0])), b = f(P.map((p) => p[1])), small = name.includes('given day') || name.includes('per person'); const show = as ?? (small ? (x) => (100 * x).toFixed(2) + '%' : n1); console.log(`    ${name.padEnd(30)} ${show(a)} to ${show(b)}, change ${a ? pc(b / a - 1) : 'none'} ${spread(P.length, (d) => f(d.map((i) => P[i][1])) / f(d.map((i) => P[i][0])) - 1, pc)}`); }
  }
}

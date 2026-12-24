// How far can anybody ever get on a page about nature? Everything its deeds allow, breadth first by depth, each thing counted once.
//   node scripts/frontier.ts [nature file] [fault | nofault] [strict] [plain] [md] [depth=N] [things=N] [crowd=1.5] [skip=a,b] [json=out.json]
// The file must have the shape of src/sim/matter.ts: LAND (the raw things), DEEDS (what hands can do: functions of the thing worked
// on and the thing worked with), make(deed, a, t) and NEEDS (what a thing does: functions of the thing). Where it also has
// cost(x, kit, crowd, seen), food is reckoned as the bands reckoned it: NEEDS.food for an hour of work with the best tools of that depth.
// Nothing here knows a material or a deed by name, so the same count can be run on the page that replaces the old one.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export type Thing = Record<string, any>;
export interface Nature {
  LAND: Record<string, Thing>;
  DEEDS: Record<string, (a: any, t: any) => unknown>;
  make: (deed: string, a: any, t: any) => Thing | null;
  NEEDS: Record<string, (x: any) => number>;
  cost?: (x: any, kit: any, crowd: number, seen?: Map<string, number>) => number;
}
export interface How {
  /** Leave the known fault of the old file in: a joined thing may be the second part of another joining, so heads get tied onto heads. */
  fault: boolean;
  /** Without the fault, also let no joined thing be the first part of another joining (a finished tool, hollowed, tied to a second handle). */
  strict: boolean;
  /** Try every deed on every pair, one by one. Slow, and the yardstick for the quick way. */
  plain: boolean;
  /** Stop after this depth, or once there are more different things than `things`. */
  depth: number;
  things: number;
  /** How many share the wild, as cost() wants it: 1 + people / 100, so 1.5 for a band of 50 [scripts/invent.ts]. */
  crowd: number;
  /** Numbers on a thing that say how it was made and not what it is. */
  skip: string[];
}
export interface Best { value: number; name: string; recipe: string }
export interface Step { depth: number; was: number; value: number; name: string }
export interface Count {
  fault: boolean; plain: boolean; crowd: number;
  /** Nothing new came at the last depth tried: this is everything the file allows. */
  closed: boolean;
  /** The deepest depth at which something new came. */
  depth: number;
  props: string[]; needs: string[];
  /** Different things, by their properties, that can be had at this depth or less. Place 0 is the raw things. */
  things: number[];
  /** The same counted apart by wild or made (and, without the fault, by a head tied on): what the search itself tells apart. */
  states: number[];
  /** Different names met. One thing made in two ways bears two names, so this counts no things. Exact to two deeds with `plain`. */
  names: number[];
  /** Of all deeds on all pairs of different things, how many give anything at all. */
  pairs: number; gives: number;
  /** For each need, the best at each depth. Food is for an hour of work where the file has cost(). */
  best: Record<string, Best[]>;
  /** NEEDS as the file gives them, without hours: the best at each depth. */
  bare: Record<string, number[]>;
  /** Where the best of a depth is more than 3% above the best of the depth before. */
  steps: Record<string, Step[]>;
  /** The most times anybody could take something better into use, each more than 3% above the last: from nothing, and from the best of two deeds. */
  ladder: Record<string, number[]>; over2: Record<string, number[]>;
  /** Different things that serve some need more than 3% better than the best that two deeds give. */
  beyond2: number;
  /** What the deeds looked at besides the properties. Anything but the name and wild means the count by properties is not exact. */
  reads: string[];
  seconds: number;
}

const BETTER = 1.03; // a thing is taken into use when it does more than 3% better: the bands' own rule [weigh() in scripts/invent.ts]
const HOUR = 'food'; // the one need the bands reckoned for an hour of work, as NEEDS.food over cost() [worth() in scripts/invent.ts]
const LABEL = new Set(['name', 'key']); // a deed reads these to name what it makes; the check on a second member shows any other use

interface Node { id: number; x: Thing; depth: number; tied: boolean; kind: string; a: Thing | null; t: Thing | null }
interface Group { rep: Node; members: Node[] }
interface Pair { a: Group; t: Group; made: number; gave: number }
interface Deed { name: string; fn: (a: Thing, t: Thing) => unknown; sigA: string[]; sigT: string[]; A: Map<string, Group>; T: Map<string, Group>; listA: Group[]; listT: Group[]; grouped: number; live: Pair[] }
interface Made { deed: string; x: Thing; to: number; a: number; t: Group; rep: number; wa: number; wt: number; own: number }

export function count(nature: Nature, how: Partial<How> = {}): Count {
  const o: How = { fault: false, strict: false, plain: false, depth: 99, things: Infinity, crowd: 1.5, skip: ['hours', 'depth'], ...how };
  const { LAND, DEEDS, make, NEEDS } = nature, needs = Object.keys(NEEDS), raw = Object.values(LAND), began = Date.now();
  const props = Object.keys(raw[0]).filter((k) => typeof raw[0][k] === 'number' && !o.skip.includes(k));
  const nodes: Node[] = [], byKey = new Map<string, Node>(), kinds = new Map<string, number>(), named = new Map<string, number>(), made: Made[] = [], reads = new Set<string>();

  // A thing is its properties. Wild or made is kept apart for the search, because a deed may ask for it (only wild grain can be sown).
  // Without the fault, so is whether a head is tied on somewhere in it.
  const add = (x: Thing, tied: boolean): Node => {
    let kind = '';
    for (const k of props) kind += x[k] + ',';
    const key = kind + (x.wild ? 'w' : '') + (tied && !o.fault ? 't' : '');
    let n = byKey.get(key);
    if (!n) {
      n = { id: nodes.length, x, depth: x.depth, tied, kind, a: null, t: null };
      nodes.push(n);
      byKey.set(key, n);
      if (!kinds.has(kind)) kinds.set(kind, x.depth);
    }
    if (!named.has(x.name)) named.set(x.name, x.depth);
    return n;
  };
  for (const x of raw) add(x, false);

  /** One deed on one thing with one tool. What comes out is the file's own: make() says what it is and how deep. */
  const produce = (deed: string, a: Node, t: Node, tg: Group | null): boolean => {
    const x = make(deed, a.x, t.x);
    if (!x) return false; // the file's own limit on how deep a recipe may be
    const twice = x.from.filter((p: Thing) => p === t.x).length, joined = twice > (t === a ? 1 : 0);
    if (!o.fault && joined && (t.tied || (o.strict && a.tied))) return false; // the fault: a finished tool is not a handle
    const to = add(x, joined || a.tied);
    if (tg) made.push({ deed, x, to: to.id, a: a.id, t: tg, rep: t.id, wa: 0, wt: 0, own: 0 });
    return true;
  };

  // The quick way. A deed looks at a few properties of the tool and a few of the thing. Two tools that are alike in everything the
  // deed looks at get the same answer, so one of them is asked. What a deed looks at is not assumed: every asking is watched, and a
  // deed that looks at something new has its groups made afresh.
  let sinkA = new Set<string>(), sinkT = new Set<string>();
  const watch = (into: () => Set<string>): ProxyHandler<Thing> => ({ get: (x, k) => { if (typeof k === 'string') into().add(k); return x[k as string]; }, ownKeys: (x) => { for (const k of Object.keys(x)) into().add(k); return Reflect.ownKeys(x); } });
  const watchA = watch(() => sinkA), watchT = watch(() => sinkT);
  const sign = (n: Node, sig: string[], tool: boolean) => { let s = tool && n.tied && !o.fault ? 't' : ''; for (const k of sig) { const v = n.x[k]; s += (typeof v === 'object' && v !== null ? `#${n.id}` : String(v)) + ','; } return s; };
  const into = (map: Map<string, Group>, list: Group[], n: Node, sig: string[], tool: boolean) => { const s = sign(n, sig, tool), g = map.get(s); if (g) g.members.push(n); else { const q = { rep: n, members: [n] }; map.set(s, q); list.push(q); } };
  const same = (p: unknown, q: unknown): boolean => { if (!p || !q) return !p === !q; const a = p as Thing, b = q as Thing, sa = a.s ?? {}, sb = b.s ?? {}; return a.hours === b.hours && a.by === b.by && Object.keys(sa).length === Object.keys(sb).length && Object.keys(sa).every((k) => sa[k] === sb[k]); };
  const deeds: Deed[] = Object.keys(DEEDS).map((name) => ({ name, fn: DEEDS[name], sigA: [], sigT: [], A: new Map(), T: new Map(), listA: [], listT: [], grouped: 0, live: [] }));
  const quick = (D: Deed, n0: number) => {
    for (;;) {
      const a0 = D.listA.length, t0 = D.listT.length;
      for (let i = D.grouped; i < n0; i++) { into(D.A, D.listA, nodes[i], D.sigA, false); into(D.T, D.listT, nodes[i], D.sigT, true); }
      D.grouped = n0;
      let grew = false;
      ask: for (let i = 0; i < D.listA.length; i++) {
        for (let j = i >= a0 ? 0 : t0; j < D.listT.length; j++) {
          const ga = D.listA[i], gt = D.listT[j];
          sinkA = new Set(); sinkT = new Set();
          const c = D.fn((ga.rep.a ??= new Proxy(ga.rep.x, watchA)), (gt.rep.t ??= new Proxy(gt.rep.x, watchT)));
          for (const k of sinkA) if (!props.includes(k)) reads.add(k);
          for (const k of sinkT) if (!props.includes(k)) reads.add(k);
          for (const k of sinkA) if (!LABEL.has(k) && !D.sigA.includes(k)) { D.sigA.push(k); grew = true; }
          for (const k of sinkT) if (!LABEL.has(k) && !D.sigT.includes(k)) { D.sigT.push(k); grew = true; }
          if (grew) break ask;
          // the check: another member of each group must get the same answer
          const la = ga.members[ga.members.length - 1], lt = gt.members[gt.members.length - 1];
          if ((la !== ga.rep || lt !== gt.rep) && !same(c, D.fn(la.x, lt.x))) throw new Error(`${D.name} gives ${la.x.name} with ${lt.x.name} another answer than ${ga.rep.x.name} with ${gt.rep.x.name}: it looks at more than it reads`);
          if (c) D.live.push({ a: ga, t: gt, made: 0, gave: 0 });
        }
      }
      if (!grew) break;
      D.A = new Map(); D.T = new Map(); D.listA = []; D.listT = []; D.live = []; D.grouped = 0;
    }
    for (const p of D.live) {
      for (let i = p.made; i < p.a.members.length; i++) if (produce(D.name, p.a.members[i], p.t.rep, p.t)) p.gave++;
      p.made = p.a.members.length;
    }
  };

  const things = [kinds.size], states = [nodes.length], names = [named.size];
  let closed = false, pairs = 0, gives = 0;
  for (let d = 1; d <= o.depth && kinds.size <= o.things; d++) {
    const n0 = nodes.length;
    if (o.plain) {
      for (let i = 0; i < n0; i++) for (let j = 0; j < n0; j++) {
        const a = nodes[i], t = nodes[j];
        if (Math.max(a.depth, t.depth) === d - 1) for (const D of deeds) { pairs++; if (D.fn(a.x, t.x) && produce(D.name, a, t, null)) gives++; }
      }
    } else for (const D of deeds) quick(D, n0);
    if (nodes.length === n0) { closed = true; break; }
    things.push(kinds.size); states.push(nodes.length); names.push(named.size);
  }
  const deep = things.length - 1;
  // every deed on every pair of those that were tried: with groups, each making stands for all the tools that do the same
  if (!o.plain) { pairs = deeds.length * deeds[0].grouped ** 2; for (const D of deeds) for (const p of D.live) gives += p.gave * p.t.members.length; }

  // What each thing does, as the file says it. The best of a depth is the best among everything of that depth or less.
  const bare: Record<string, number[]> = {}, best: Record<string, Best[]> = {}, value: Record<string, Float64Array> = {};
  for (const n of needs) {
    const v = (value[n] = Float64Array.from(nodes, (q) => NEEDS[n](q.x)));
    bare[n] = []; best[n] = [];
    for (let d = 0; d <= deep; d++) { let top = -1; for (const q of nodes) if (q.depth <= d && v[q.id] > 0 && (top < 0 || v[q.id] > v[top])) top = q.id; best[n].push(top < 0 ? { value: 0, name: '', recipe: '' } : { value: v[top], name: nodes[top].x.name, recipe: nodes[top].x.key }); bare[n].push(top < 0 ? 0 : v[top]); }
  }

  // Food for an hour of work. A thing costs the hours in it and in its parts; the same thing can be made in dearer and cheaper ways, and
  // only the cheapest counts. The file's own cost() is asked what a thing costs when its two parts cost this or that, so its law of work
  // is used and not a copy of it. Then, depth by depth: the cheapest way to each thing among recipes of that depth or less.
  const cost = nature.cost;
  if (cost && !o.plain && needs.includes(HOUR)) {
    const food = value[HOUR], groups = [...new Set(made.map((m) => m.t))], low = new Map<Group, number>(), at = (m: Made) => (m.rep === m.a && m.t.members.length > 1 ? make(m.deed, nodes[m.a].x, m.t.members[1].x) ?? m.x : m.x);
    const ask = (x: Thing, kit: Thing, a: Thing, ca: number, t: Thing, ct: number) => cost(x, kit, o.crowd, a === t ? new Map([[a.key, ca]]) : new Map([[a.key, ca], [t.key, ct]]));
    const parts = (m: Made): [Thing, Thing, Thing] => { const x = at(m); return [x, nodes[m.a].x, x === m.x ? nodes[m.rep].x : m.t.members[1].x]; };
    const none = Object.fromEntries(needs.map((n) => [n, 0]));
    for (const m of made) { const [x, a, t] = parts(m), zero = ask(x, none, a, 0, t, 0); m.wa = ask(x, none, a, 1, t, 0) - zero; m.wt = a === t ? 0 : ask(x, none, a, 0, t, 1) - zero; }
    best[HOUR] = [];
    let last: { C: Float64Array[]; from: Int32Array[]; tool: Int32Array[]; kit: Thing } | null = null;
    for (let d = 0; d <= deep; d++) {
      const kit = Object.fromEntries(needs.map((n) => [n, bare[n][d]]));
      for (const m of made) { const [x, a, t] = parts(m); m.own = ask(x, kit, a, 0, t, 0); }
      const C = [Float64Array.from(nodes, (q) => (q.depth === 0 ? cost(q.x, kit, o.crowd) : Infinity))], from = [new Int32Array(nodes.length).fill(-1)], tool = [new Int32Array(nodes.length).fill(-1)];
      for (let j = 1; j <= d; j++) {
        const was = C[j - 1], now = Float64Array.from(was), f = new Int32Array(nodes.length).fill(-1), u = new Int32Array(nodes.length).fill(-1), who = new Map<Group, number>();
        for (const g of groups) { let b = -1; for (const q of g.members) if (b < 0 || was[q.id] < was[b]) b = q.id; low.set(g, was[b]); who.set(g, b); }
        made.forEach((m, i) => { const c = m.own + m.wa * was[m.a] + (m.wt ? m.wt * low.get(m.t)! : 0); if (c < now[m.to]) { now[m.to] = c; f[m.to] = i; u[m.to] = who.get(m.t)!; } });
        C.push(now); from.push(f); tool.push(u);
      }
      let top = -1;
      for (const q of nodes) if (food[q.id] > 0 && C[d][q.id] < Infinity && (top < 0 || food[q.id] / C[d][q.id] > food[top] / C[d][top])) top = q.id;
      // the recipe itself, built again from its cheapest parts, and what the file's cost() says of it: the two must agree
      const build = (n: number, j: number): Thing => (j === 0 || from[j][n] < 0 ? (j === 0 ? nodes[n].x : build(n, j - 1)) : make(made[from[j][n]].deed, build(made[from[j][n]].a, j - 1), build(tool[j][n], j - 1))!);
      const x = build(top, d), c = cost(x, kit, o.crowd);
      if (Math.abs(c - C[d][top]) > 1e-9 * c || x.depth > d) throw new Error(`the cheapest ${x.name} at depth ${d} costs ${C[d][top]} by the count and ${c} by the file`);
      best[HOUR].push({ value: food[top] / c, name: x.name, recipe: x.key });
      last = { C, from, tool, kit };
    }
    if (last) value[HOUR] = Float64Array.from(nodes, (q) => (food[q.id] > 0 ? food[q.id] / last!.C[deep][q.id] : 0));
  }

  const steps: Record<string, Step[]> = {}, ladder: Record<string, number[]> = {}, over2: Record<string, number[]> = {}, two = Math.min(2, deep);
  const climb = (v: number[], from: number) => { const r: number[] = []; let cur = from; for (const q of v) if (q > cur * BETTER) { r.push(q); cur = q; } return r; };
  for (const n of needs) {
    steps[n] = [];
    for (let d = 1; d <= deep; d++) if (best[n][d].value > best[n][d - 1].value * BETTER) steps[n].push({ depth: d, was: best[n][d - 1].value, value: best[n][d].value, name: best[n][d].name });
    const v = [...new Set(value[n])].filter((q) => q > 0).sort((p, q) => p - q);
    ladder[n] = climb(v, 0);
    over2[n] = climb(v, best[n][two].value);
  }
  const far = new Set<string>();
  for (const q of nodes) if (needs.some((n) => value[n][q.id] > best[n][two].value * BETTER)) far.add(q.kind);
  return { fault: o.fault, plain: o.plain, crowd: o.crowd, closed, depth: deep, props, needs, things, states, names, pairs, gives, best, bare, steps, ladder, over2, beyond2: far.size, reads: [...reads].sort(), seconds: (Date.now() - began) / 1000 };
}

const fix = (v: number) => (v >= 100 ? Math.round(v).toLocaleString('en') : v.toFixed(2));
/** The count as plain lines, or with `md` the table by need and depth as a table for a page. */
export function tell(c: Count, md = false): string {
  const out: string[] = [], row = (cells: string[]) => (md ? `| ${cells.join(' | ')} |` : cells.map((q, i) => (i ? q.padStart(11) : q.padEnd(7))).join(''));
  out.push(`${c.fault ? 'WITH THE FAULT (a head may be tied onto a finished tool)' : 'WITHOUT THE FAULT (a joined thing is not a handle for another head)'}${c.plain ? ', every pair tried one by one' : ''}`);
  out.push(`a thing is counted by its ${c.props.length} properties: ${c.props.join(', ')}`);
  if (c.reads.length) out.push(`besides those the deeds looked at: ${c.reads.join(', ')}${c.reads.some((k) => !LABEL.has(k) && k !== 'wild') ? '   <- NOT ONLY NAME AND WILD: the count by properties is not exact' : ''}`);
  out.push('', row(['depth', 'things', 'new', ...c.needs.map((n) => (n === HOUR && c.best[n] !== undefined && c.best[n][0].value !== c.bare[n][0] ? `${n}/hour` : n))]));
  if (md) out.push(row(['---', ...c.needs.map(() => '---'), '---', '---']));
  for (let d = 0; d <= c.depth; d++) out.push(row([String(d), c.things[d].toLocaleString('en'), String(c.things[d] - (d ? c.things[d - 1] : 0)), ...c.needs.map((n) => fix(c.best[n][d].value))]));
  out.push('', c.closed ? `closed: nothing new at depth ${c.depth + 1}. ${c.things[c.depth].toLocaleString('en')} different things is everything this file allows.` : `NOT closed: stopped at depth ${c.depth} with ${c.things[c.depth].toLocaleString('en')} different things, and more beyond.`);
  out.push(`of ${c.pairs.toLocaleString('en')} ways to put a deed to two of ${c.closed ? 'them' : 'those of the depth before'}, ${c.gives.toLocaleString('en')} give anything: ${(100 - (100 * c.gives) / c.pairs).toFixed(1)}% come to nothing`);
  out.push(`counted apart by wild or made${c.fault ? '' : ' and by a head tied on'}: ${c.states.join(', ')}`);
  if (c.plain) out.push(`different names met: ${c.names.join(', ')} (one thing made in two ways bears two names; exact to two deeds, too few beyond)`);
  out.push('', 'STEPS: where the best of a depth is more than 3% above the best of the depth before');
  for (const n of c.needs) out.push(`  ${n.padEnd(5)} ${c.steps[n].map((s) => `depth ${s.depth}: ${fix(s.was)} -> ${fix(s.value)} (${s.name})`).join('; ') || 'none'}`);
  const late = c.needs.map((n) => c.steps[n].filter((s) => s.depth > 2).length);
  out.push(`  beyond two deeds: ${late.reduce((a, b) => a + b, 0)} such steps (${c.needs.map((n, i) => `${n} ${late[i]}`).join(', ')})`);
  out.push('', 'LADDERS: the most times anybody could take something better into use, each more than 3% above the last');
  for (const n of c.needs) out.push(`  ${n.padEnd(5)} ${c.ladder[n].length} from nothing: ${c.ladder[n].map(fix).join(' ')}${c.over2[n].length ? `   | above the best of two deeds: ${c.over2[n].map(fix).join(' ')}` : '   | none above the best of two deeds'}`);
  out.push(`  above the best of two deeds: ${c.needs.reduce((a, n) => a + c.over2[n].length, 0)} rungs in all, on ${c.beyond2} different things`);
  out.push('', 'THE BEST OF THE LAST DEPTH, and how it is made');
  for (const n of c.needs) { const b = c.best[n][c.depth]; out.push(`  ${n.padEnd(5)} ${fix(b.value).padStart(6)}  ${b.name}  =  ${b.recipe}`); }
  out.push(`(${c.seconds.toFixed(1)} seconds)`);
  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), flag = (f: string) => args.includes(f), val = (k: string) => args.find((q) => q.startsWith(`${k}=`))?.slice(k.length + 1);
  const file = args.find((q) => /\.[cm]?[jt]s$/.test(q)) ?? 'src/sim/matter.ts', nature = (await import(pathToFileURL(resolve(file)).href)) as Nature;
  const how: Partial<How> = { plain: flag('plain'), strict: flag('strict'), crowd: Number(val('crowd') ?? 1.5) };
  if (val('depth')) how.depth = Number(val('depth'));
  if (val('skip')) how.skip = val('skip')!.split(',');
  console.log(`THE COUNT ON ${file}: everything its deeds allow, breadth first, a band of ${Math.round((how.crowd! - 1) * 100)} sharing the wild\n`);
  // Both ways unless one is asked for. Without the fault to the end. With it the count has no end, so it stops once it has passed
  // 12,000 things (which is after seven deeds on the old file), unless told otherwise.
  const mended = { ...how, fault: false, things: Number(val('things') ?? Infinity) }, faulty = { ...how, fault: true, things: Number(val('things') ?? 12000) };
  const runs = flag('fault') ? [faulty] : flag('nofault') ? [mended] : [mended, faulty];
  const all = runs.map((h) => count(nature, h));
  for (const c of all) console.log(tell(c, flag('md')) + '\n');
  if (val('json')) writeFileSync(val('json')!, JSON.stringify(all));
}

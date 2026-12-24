// What a home, a town and the island have of wood, carts, boats and roads, in words and numbers for the panels.
// Each part says nothing where the simulation keeps no count of the thing.
import type { Realm } from '../sim/realm.ts';
import { LAND } from '../sim/region.ts';
import type { Simulation } from '../sim/sim.ts';
import type { Building } from '../sim/types.ts';
import { TILE } from '../sim/world.ts';
import { draught } from '../sim/home.ts';
import { burns } from '../sim/woods.ts';
import { isPublic } from '../sim/sim.ts';
import { esc } from '../sim/text.ts';
import { SAPLINGS, STUMPS, boatsKnown, boatsOf, bridges, cartsOf, cleared, cold, logs, lost, onStocks, roadsMade, wanted } from './given.ts';

const some = (n: number, one: string, many = `${one}s`) => `${n || 'no'} ${n === 1 ? one : many}`;
const days = (n: number) => (n < 1 ? 'less than a day' : some(Math.floor(n), 'day'));
const bad = (s: string) => `<span class="bad">${s}</span>`;
const bar = (label: string, v: number, say: string) => `<div class="bar say"><span>${label}</span><div class="track"><div style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></div></div><em>${say}</em></div>`;
const at = (sim: Simulation, b: Building) => `<a data-w="${sim.idx}" data-b="${b.id}">${esc(b.name)}</a>`;

/** The wood by the wall of one home, and how well its walls keep the winter out. */
export function warmthHTML(sim: Simulation, b: Building): string {
  const n = logs(b);
  if (n === undefined) return '';
  const tight = 1 - draught(b), rate = Math.max(0.2, burns(b, sim.season)); // what this very home burns in a day of this season
  let h = `<h3>Wood and warmth</h3><div class="bars">${bar('Firewood', n / wanted(b), n < 0.05 ? 'none' : `${days(n / rate)}' worth`.replace("day' worth", "day's worth"))}${b.work?.is === 'new' ? '' : bar('Keeps cold out', tight, tight > 0.85 ? 'well' : tight > 0.55 ? 'fairly' : 'badly')}</div>`;
  if (cold(b) && b.residents.length) h += `<div class="facts">${bad('Nothing to burn today:')} the hearth is cold.</div>`;
  else if (b.residents.length) h += `<div class="facts dim">${n >= wanted(b) ? 'As much as they like to have by them.' : `They like to have ${days(wanted(b) / rate)}' worth by them.`}</div>`;
  return h;
}

/** Whose hearths burn, and what is left of the trees round a town. */
export function woodHTML(sim: Simulation): string {
  const W = sim.world, homes = W.byType.house.filter((b) => b.residents.length && logs(b) !== undefined);
  let h = '';
  if (homes.length) {
    const n = homes.map((b) => logs(b)!).sort((a, b) => a - b), none = homes.filter(cold).length;
    h += `<div class="facts">The middle home has <b>${days(n[n.length >> 1])}</b> of firewood${none ? ` · ${bad(`${some(none, 'home')} without a fire today`)}` : ''}</div>`;
  }
  const t = [0, 0, 0];
  for (const k of W.tiles) if (k === TILE.FOREST) t[0]++; else if (k === SAPLINGS) t[1]++; else if (k === STUMPS) t[2]++;
  if (t[1] + t[2] || homes.length) h += trees('Woods round the town', t);
  return h && `<h3>Wood</h3>${h}`;
}
function trees(what: string, t: number[]): string {
  const all = Math.max(1, t[0] + t[1] + t[2]), pct = t.map((n) => Math.round((n / all) * 100));
  return `<div class="trees" title="${what}"><i style="width:${(t[0] / all) * 100}%"></i><i style="width:${(t[1] / all) * 100}%"></i><i style="width:${(t[2] / all) * 100}%"></i></div><div class="facts trees-key"><span><i></i>${pct[0]}% standing</span><span><i></i>${pct[1]}% growing back</span><span><i></i>${pct[2]}% felled</span></div>`;
}

const THING: Record<string, string> = { tools: 'a set of tools', cart: 'a cart', boat: 'a boat', nails: 'nails', bloom: 'a bloom of iron', bars: 'bar iron from the traders', forge: 'a forge' };
/** What lies on the benches of a workshop, the first of it being worked on now. */
export function benchHTML(sim: Simulation, b: Building): string {
  const list = b.making ?? [];
  if (!list.length || b.gone) return '';
  const row = (o: (typeof list)[number]) => { const far = o.w !== undefined && o.w !== sim.idx ? sim.realm?.towns[o.w]?.townName : undefined, who = o.w === undefined || o.w === sim.idx ? sim.world.buildings[o.for] : null; return `${THING[o.is] ?? o.is}${far ? ` for somebody in ${esc(far)}` : who && who !== b ? ` for ${at(sim, who)}` : ''}, ${o.goods > 0 ? 'waiting for timber and iron' : `${some(Math.max(1, Math.ceil(o.left)), 'day')} of work to go`}`; };
  return `<div class="facts">Being made here: ${list.slice(0, 4).map(row).join('; ')}${list.length > 4 ? ` and ${list.length - 4} more` : ''}.</div>`;
}

/** Tools, carts and boats of a town, and who has them. */
export function gearHTML(sim: Simulation): string {
  let have = 0, want = 0, making = 0, kept = false, carts = 0, boats = 0;
  const own: { b: Building; c: number; s: number }[] = [], stocks: Building[] = [];
  for (const b of sim.world.buildings) {
    if (b.gone) continue;
    if (onStocks(b) >= 0) stocks.push(b);
    const c = cartsOf(b), s = boatsOf(b);
    carts += c;
    boats += s;
    if (c || s) own.push({ b, c, s });
    if (b.closed || b.tools === undefined) continue;
    making += b.making?.length ?? 0;
    kept = true;
    want += b.employees.length;
    have += Math.min(b.employees.length, Math.floor(b.tools + 1e-6));
  }
  const sea = boatsKnown(sim) || stocks.length > 0;
  if (!kept && !sea) return '';
  let h = `<h3>${sea ? 'Tools, carts and boats' : 'Tools and carts'}</h3><div class="facts">Tools for <b class="${have < want ? 'bad' : ''}">${have} of ${want}</b> hands · <b>${carts || 'no'}</b> cart${carts === 1 ? '' : 's'}${sea ? ` · <b>${boats || 'no'}</b> boat${boats === 1 ? '' : 's'}` : ''}${making ? ` · ${some(making, 'thing')} on order from the workshops` : ''}</div>`;
  for (const b of stocks.slice(0, 3)) h += `<div class="facts">A boat is on the stocks at ${at(sim, b)}: ${['the keel is laid', 'her ribs are up', 'she is half planked', 'nearly done'][onStocks(b)]}.</div>`;
  if (own.length) {
    h += '<div class="ties owners">';
    for (const { b, c, s } of own.sort((x, y) => y.s - x.s || y.c - x.c).slice(0, 6)) {
      const p = b.type === 'house' ? sim.people[b.landlord] : isPublic(b) ? null : sim.people[b.ownerId];
      h += `<div class="tie"><span class="who">${at(sim, b)}${p ? ` <span class="dim">${esc(p.first)} ${esc(p.last)}</span>` : ''}</span><span class="what wide">${[s ? some(s, 'boat') : '', c ? some(c, 'cart') : ''].filter(Boolean).join(', ')}</span></div>`;
    }
    h += '</div>';
    if (own.length > 6) h += `<div class="facts dim">and ${own.length - 6} more</div>`;
  }
  return h;
}

/** What it is like to travel from one town to another. */
export function roadText(R: Realm, a: number, b: number): string {
  const G = R.region, path = R.route(a, b).path, n = [0, 0, 0, 0], over = new Set(path);
  let grass = 0;
  for (const i of path) { n[Math.min(3, G.road[i])]++; if (G.road[i]) grass += lost(G, i); }
  const some = path.length - n[0], main = n[3] >= n[2] && n[3] >= n[1] ? 3 : n[2] >= n[1] ? 2 : 1;
  const span = (bridges(G) ?? []).filter((x) => over.has(x.i)), done = span.filter((x) => x.at >= x.of), stone = done.filter((x) => x.stone).length;
  const fords = path.filter((i) => G.tiles[i] === LAND.RIVER && !done.some((x) => x.i === i)).length;
  const say = [some < path.length * 0.4 ? bad('no road most of the way') : ['', 'a footpath', 'a cart track', 'a made road'][main] + (n[0] > path.length * 0.1 ? ', with gaps' : main > 1 && n[1] > path.length * 0.15 ? ', in places no more than a path' : '')];
  if (some && grass / some > 0.55) say.push(bad(main === 3 ? 'in bad repair' : 'hard to make out'));
  if (done.length) say.push(`${done.length} bridge${done.length === 1 ? '' : 's'}${stone ? (stone === done.length ? ' of stone' : `, ${stone} of stone`) : ''}`);
  if (fords && bridges(G)) say.push(`${fords} ford${fords === 1 ? '' : 's'}`);
  if (span.length > done.length) say.push('a bridge half built');
  return say.join(', ');
}
/** The roads out of a town, the nearest neighbour first. */
export function roadsHTML(R: Realm, i: number): string {
  if (!roadsMade(R.region)) return '';
  const to = R.live().filter((k) => k !== i).sort((a, b) => R.route(i, a).days - R.route(i, b).days).slice(0, 5);
  if (!to.length) return '';
  return `<h3>Roads out of town</h3><div class="roads">${to.map((k) => `<div><a data-town="${k}">${esc(R.towns[k].townName)}</a><span>${R.route(i, k).days.toFixed(1)} days</span><small>${roadText(R, i, k)}</small></div>`).join('')}</div>`;
}

/** What people have done to the island. */
export function landHTML(R: Realm): string {
  const G = R.region, cut = cleared(G), t = [0, 0, 0], n = [0, 0, 0, 0];
  let h = '';
  if (cut) {
    for (let i = 0; i < cut.length; i++) if (G.tiles[i] === LAND.FOREST) t[cut[i] === 1 ? 2 : cut[i] === 2 ? 1 : 0]++;
    h += trees('Woods of the island', t);
  }
  if (roadsMade(G)) {
    for (const k of G.road) n[Math.min(3, k)]++;
    const all = bridges(G) ?? [], done = all.filter((b) => b.at >= b.of).length;
    const of = (k: number) => `${Math.round((k / Math.max(1, n[1] + n[2] + n[3])) * 100)}%`;
    const kinds = [n[2] && `${of(n[2])} cart track`, n[1] && `${of(n[1])} footpath`, n[3] && `${of(n[3])} made and kept`].filter(Boolean);
    h += `<div class="facts">Roads: ${kinds.join(', ') || 'none'} · ${some(done, 'bridge')}${all.length > done ? `, ${all.length - done} being built` : ''}</div><div class="facts">On the map a dotted line is a footpath, two ruts are a cart track, and a pale band between ditches is a made road.</div>`;
  }
  return h && `<h3>Woods and roads</h3>${h}`;
}

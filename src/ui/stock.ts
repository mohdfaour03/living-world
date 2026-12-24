// Iron, mills and animals in words and numbers: at one workplace or home, for a whole town, and for the island.
// Each part says nothing where the simulation keeps no count of the thing.
import type { Realm } from '../sim/realm.ts';
import type { Simulation } from '../sim/sim.ts';
import { DAYS_PER_YEAR, type Building } from '../sim/types.ts';
import { esc } from '../sim/text.ts';
import { flour, grinding, heads, herd, hay, iron, kitOfPlace, kept, millOf, ores, pits, smithy, turning, type Herd } from './given.ts';

const some = (n: number, one: string, many = `${one}s`) => `${n || 'no'} ${n === 1 ? one : many}`;
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] ?? '');
const daysOf = (n: number) => (n < 1 ? 'less than a day' : some(Math.floor(n), 'day'));
const bad = (s: string) => `<span class="bad">${s}</span>`;
const kilos = (n: number) => (n < 1 ? 'no bar iron' : `${n < 10 ? n.toFixed(1).replace('.0', '') : Math.round(n)} kg of bar iron`);
const bar = (label: string, v: number, say: string) => `<div class="bar say"><span>${label}</span><div class="track"><div style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></div></div><em>${say}</em></div>`;
const link = (sim: Simulation, b: Building) => `<a data-w="${sim.idx}" data-b="${b.id}">${esc(b.name)}</a>`;
const NAMES: Record<string, [string, string]> = { axe: ['axe', 'axes'], plough: ['plough', 'ploughs'], saw: ['saw', 'saws'], scythe: ['scythe', 'scythes'], hoe: ['hoe', 'hoes'], hammer: ['hammer', 'hammers'], spade: ['spade', 'spades'] };

/** What a workshop is when it is more than a workshop. */
export const tradeName = (b: Building) => (smithy(b) ? 'Smithy' : millOf(b) === 'wind' ? 'Windmill' : millOf(b) === 'water' ? 'Water mill' : '');
/** How a windmill is built: not like a house. */
export const millText = (b: Building) => (millOf(b) !== 'wind' ? '' : b.made === 2 ? 'A tower of brick. Only the cap with the sails is turned into the wind.' : 'All of timber, standing on one great post on which the whole mill is turned into the wind.');
/** Animals by kind, the ones that are there. */
export const herdText = (h: Herd) => list([h.draught && some(h.draught, 'ox', 'oxen'), h.cows && some(h.cows, 'cow'), h.sheep && some(h.sheep, 'sheep', 'sheep'), h.young && some(h.young, 'young one')].filter((x): x is string => !!x)) || 'no animals';
/** Iron tools by kind. They are kept as the life left in them, so two half worn ones count as one: a worn one still counts as one here. */
const kitText = (b: Building) => {
  const k = kitOfPlace(b);
  return k ? list(Object.entries(k).filter(([, n]) => typeof n === 'number' && n > 0.05).map(([is, n]) => some(Math.ceil(n - 0.001), ...(NAMES[is] ?? [is, is])))) : '';
};
/** Why a mill does not go round just now, or nothing if it does. */
function stands(sim: Simulation, b: Building): string {
  if (turning(sim, b)) return '';
  if ((b as Building & { still?: boolean }).still) return millOf(b) === 'wind' ? 'no wind to turn it' : sim.season === 3 ? 'the stream is frozen' : 'too little water';
  return b.work ? 'being mended' : !b.employees.length ? 'no miller' : sim.hour < b.open[0] || sim.hour >= b.open[1] ? 'closed for the night' : 'nobody at the stones';
}

/** For the panel of a building: iron and tools, animals and hay, flour, and the mill's business. */
export function stockHTML(sim: Simulation, b: Building): string {
  const facts: string[] = [];
  let bars = '';
  if (iron(b) !== undefined) facts.push(kilos(iron(b)!));
  const kit = kitText(b);
  if (kitOfPlace(b)) facts.push(kit ? `tools of iron: ${kit}` : bad('no tool of iron'));
  if (millOf(b)) {
    const why = stands(sim, b), m = b as Building & { ground?: number; toll?: number }, wait = b.occupants.filter((id) => sim.people[id] && grinding(sim.people[id])).length;
    facts.push(why ? `standing still: ${why}` : 'turning');
    if (m.ground !== undefined) facts.push(`has ground flour for ${Math.round(m.ground)} days of one person`);
    if (m.toll !== undefined) facts.push(`the miller keeps ${Math.round(m.toll * 100)}% of the corn`);
    if (wait) facts.push(`${some(wait, 'person', 'people')} waiting with corn`);
  }
  const h = herd(b);
  if (h && (heads(h) || b.type !== 'house')) facts.push(heads(h) ? herdText(h) : 'no animals');
  if (hay(b) !== undefined && (heads(h) || hay(b)! > 0.3)) bars += bar('Hay', hay(b)! / 12, hay(b)! < 0.3 ? 'none' : daysOf(hay(b)!)); // twelve days is a winter
  if (b.type === 'house' && b.residents.length && flour(b) !== undefined) bars += bar('Flour', flour(b)! / 10, flour(b)! < 0.3 ? 'none' : daysOf(flour(b)!));
  const out = `${facts.length ? `<div class="facts">${facts.join(' · ')}</div>` : ''}${bars ? `<div class="bars">${bars}</div>` : ''}`;
  if (!out) return '';
  const hungry = h && heads(h) && sim.season === 3 && (hay(b) ?? 1) < 0.3 ? `<div class="facts">${bad('Nothing left to feed the animals.')}</div>` : '';
  return `<h3>${b.type === 'house' ? 'Animals and flour' : smithy(b) ? 'Iron' : millOf(b) ? 'The mill' : h ? 'Animals and tools' : 'Iron and tools'}</h3>${out}${hungry}`;
}

/** Lines for the label at the pointer. */
export function stockTip(sim: Simulation, b: Building): string[] {
  const h = herd(b), out: string[] = [];
  if (tradeName(b)) out.push(tradeName(b).toLowerCase() + (millOf(b) ? (stands(sim, b) ? `, ${stands(sim, b)}` : ', at work') : ''));
  if (heads(h)) out.push(herdText(h!));
  return out;
}

/** For the panel of a town: whether there is a smith and a mill, and how many animals it keeps. */
export function townStockHTML(sim: Simulation): string {
  const here = sim.world.buildings.filter((b) => !b.gone && !b.ruin && b.work?.is !== 'new'), say: string[] = [];
  if (kept(sim, 'iron') || here.some(smithy)) {
    const smiths = here.filter(smithy), all = here.reduce((n, b) => n + (iron(b) ?? 0), 0);
    say.push(smiths.length ? `Smith: ${list(smiths.map((b) => link(sim, b) + (b.employees.length ? '' : ' (nobody works there)')))}` : bad('No smith: iron tools have to come from another town'));
    say.push(kilos(all) + ' in the town');
  }
  if (kept(sim, 'flour') || here.some((b) => millOf(b))) {
    const mills = here.filter((b) => millOf(b));
    say.push(mills.length ? `Mill: ${list(mills.map((b) => `${link(sim, b)} (${millOf(b)}${stands(sim, b) ? `, ${stands(sim, b)}` : ', turning'})`))}` : 'No mill: everybody grinds at home by hand');
  }
  if (kept(sim, 'herd')) {
    const t: Herd = { draught: 0, cows: 0, sheep: 0, young: 0 };
    let farm = 0, home = 0;
    for (const b of here) { const h = herd(b); if (!h || !heads(h)) continue; if (b.type === 'house') home++; else farm++; for (const k of ['draught', 'cows', 'sheep', 'young'] as const) t[k] += h[k]; }
    const farms = here.filter((b) => b.type === 'farm' && hay(b) !== undefined).map((b) => hay(b)!).sort((a, b) => a - b);
    say.push(heads(t) ? `${herdText(t)}, at ${list([farm && some(farm, 'farm'), home && some(home, 'home')].filter((x): x is string => !!x))}` : bad('No animals left'));
    if (farms.length && heads(t)) say.push(`the middle farm has hay for ${daysOf(farms[farms.length >> 1])}`);
  }
  return say.length ? `<h3>Iron, mills and animals</h3>${say.map((s) => `<div class="facts">${s[0] === '<' ? s : s[0].toUpperCase() + s.slice(1)}.</div>`).join('')}` : '';
}

/** For the panel of the island: where ore can be dug, and who digs. */
export function oreHTML(R: Realm): string {
  const o = ores(R.region), P = pits(R.region);
  if (!o && !P) return '';
  let n = 0;
  if (o) for (const k of o) if (k) n++;
  const digs = (P ?? []).map((p) => { const t = R.site.indexOf(p.by); return t < 0 ? '' : `${R.ruined[t] ? `${esc(R.towns[t].townName)} (abandoned)` : `<a data-town="${t}">${esc(R.towns[t].townName)}</a>`}, since year ${Math.floor(p.since / DAYS_PER_YEAR) + 1}`; }).filter(Boolean);
  return `<h3>Iron</h3><div class="facts">${n ? `There is ore under ${n} of the island's ${R.region.tiles.length} squares, where the ground looks rusty.` : 'There is no ore on this island.'}</div><div class="facts">${digs.length ? `Ore is dug and smelted by ${list(digs)}.` : 'Nobody digs for it yet.'}</div>`;
}

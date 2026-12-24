// What is going on with a town's buildings today: what goes up, who is at it, what is falling down, and how the houses are
// built. For the panel beside the map, the rows under it, and the label at the pointer.
import type { Simulation } from '../sim/sim.ts';
import { DAYS_PER_YEAR, type Building, type Person } from '../sim/types.ts';
import { KINDS, WORKS, idle } from '../sim/works.ts';
import { activity, esc } from '../sim/text.ts';
import { building } from './houses.ts';
import { camping } from './camp.ts';
import { look } from './looks.ts';
import { cold, helpers, logs, raising } from './given.ts';
import { Pix, ink } from './pix.ts';
import { gearHTML, woodHTML } from './yard.ts';
import { stockTip, townStockHTML } from './stock.ts';
import { roofsHTML } from './inspector.ts';

export type Sight = 'up' | 'mend' | 'camp' | 'plot' | 'cold' | 'worn' | 'ruin';
export const SIGHTS: { k: Sight; name: string; how: string }[] = [
  { k: 'up', name: 'Being built', how: 'bare posts, rafters, a scaffold, and a bar that fills up' },
  { k: 'mend', name: 'Being mended', how: 'a scaffold and a ladder against a house' },
  { k: 'camp', name: 'Camping', how: 'a tent and a fire: a family whose house is not up yet' },
  { k: 'plot', name: 'Pegged out', how: 'four pegs and a string, and nobody building yet' },
  { k: 'cold', name: 'Without a fire', how: 'a home with nothing to burn: no wood by the wall, no smoke' },
  { k: 'worn', name: 'Letting in rain', how: 'moss and holes in the roof' },
  { k: 'ruin', name: 'In ruins', how: 'stumps of wall and a heap of old roof' },
];

const rising = (b: Building) => b.work?.is === 'new';
export const begun = (b: Building) => !!b.work && (b.work.go || b.work.left < b.work.all);
const share = (b: Building) => (b.work ? 1 - b.work.left / Math.max(1e-9, b.work.all) : 1);
const pct = (b: Building) => `${Math.floor(share(b) * 100)}%`;

/** Every building worth a look, by what there is to see. */
export function sights(sim: Simulation): Record<Sight, Building[]> {
  const out: Record<Sight, Building[]> = { up: [], mend: [], camp: [], plot: [], cold: [], worn: [], ruin: [] };
  for (const b of sim.world.buildings) {
    if (b.gone) continue;
    if (camping(b)) out.camp.push(b);
    if (cold(b) && b.residents.length) out.cold.push(b);
    if (rising(b)) out[begun(b) ? 'up' : 'plot'].push(b);
    else if (b.work) out.mend.push(b);
    else if (b.ruin) out.ruin.push(b);
    else if ((b.wear ?? 0) > 0.55) out.worn.push(b);
  }
  return out;
}

/**
 * Who is working on a building at this moment. Builders are where the simulation sends them. For a family building for
 * itself, and the neighbours who come to help, it says so too where that rule is on ('raise'). Where it is not, it counts a
 * day's work for everyone over 14 whom nobody employs today (idle() in works.ts), and does not say at what hour: here it is
 * whenever they are about the place in daylight and doing nothing else.
 */
export function handsAt(sim: Simulation, b: Building): number[] {
  const w = b.work;
  if (!w) return [];
  const come = b.occupants.filter((id) => raising(sim.people[id]));
  if (!w.own) return [...b.occupants.filter((id) => w.crew.includes(id) && sim.people[id].act.kind === 'work'), ...come];
  if (come.length || 'help' in w) return come;
  if (!w.go || sim.hour < 6.5 || sim.hour > 19.5) return [];
  return b.occupants.filter((id) => {
    const p = sim.people[id];
    return idle(sim, p) && (p.act.kind === 'home' || p.act.kind === 'leisure');
  });
}
/** What somebody is doing, in words that agree with the picture. */
export function doing(sim: Simulation, p: Person): string {
  const b = p.inside >= 0 ? sim.world.buildings[p.inside] : null, to = sim.world.buildings[p.act.dest];
  if (raising(p) && b !== to && to) return `Going to ${p.homeId === to.id ? 'build at' : 'help build'} ${to.name}`;
  if (raising(p) && b?.work && p.homeId !== b.id) return `Helping to build ${b.name}`;
  if (!b?.work || !handsAt(sim, b).includes(p.id)) return activity(sim, p);
  const at = ` at ${b.name}`;
  return b.work.own ? `Building the family's house${at}` : b.work.is === 'mend' ? `Mending${at}` : `Building${at}`;
}

/** Who is at it, or what it is waiting for. */
export function whose(sim: Simulation, b: Building, count = true): string {
  const w = b.work!;
  const shop = w.by >= 0 ? sim.world.buildings[w.by] : null;
  const n = w.crew.length;
  const more = helpers(sim, b).length, also = more && count ? `, with ${more} neighbour${more === 1 ? '' : 's'} helping` : '';
  if (w.own) return w.go || more ? `the family is building it themselves${also}` : !w.bare && w.come < Math.min(w.goods, w.goods * (share(b) + 0.1)) - 1e-6 ? 'the family has nothing to build with today' : 'the family builds on the days it has free';
  if (w.go) return (shop ? `${esc(shop.name)}, ${n} at work` : `${n} of its own people at work`) + also;
  if (w.left < 1e-6) return 'done, handed over tomorrow';
  if (shop) return `${esc(shop.name)}, ${idleFor(b)}`;
  if (n) return `its own people, ${idleFor(b)}`;
  if (rising(b) && !begun(b) && (b.type === 'house' ? b.landlord : b.ownerId) < 0) return 'the town builds one thing at a time, as it can pay'; // works.ts: a fifth more than the price in hand, and nothing else of the town's begun
  return 'waiting for a builder';
}
/** The names of those who came to help today. `name`: how to write one. */
export function comers(sim: Simulation, b: Building, name: (id: number) => string, most = 4): string {
  const who = helpers(sim, b), n = who.length > most ? most - 1 : who.length; // "and 1 more" takes as much room as the name
  if (!who.length) return '';
  const said = who.slice(0, n).map(name);
  return who.length > n ? `${said.join(', ')} and ${who.length - n} more` : said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}` : said[0];
}
/** Why a site that has been taken on stands still today. */
export function idleFor(b: Building): string {
  const w = b.work!;
  return !w.crew.length ? 'nobody to spare today' : w.come < Math.min(w.goods, w.goods * (share(b) + 0.1)) - 1e-6 ? 'waiting for timber and nails' : 'out of money';
}

export const days = (n: number) => (n < 1 ? 'less than a day' : `${Math.floor(n)} day${n < 2 ? '' : 's'}`);
const years = (n: number) => (n < 1 ? 'less than a year' : n < 2 ? 'a year' : `${Math.floor(n)} years`);
const SHORT = ['posts, daub and thatch', 'timber frame on stone', 'brick and tiles'];
const state = (b: Building) => { const w = b.wear ?? 0; return w > 0.8 ? 'about to fall in' : w > 0.55 ? 'lets in the rain' : w > 0.3 ? 'needs mending' : w > 0.1 ? 'in good repair' : 'as good as new'; };
const bad = (s: string) => `<span class="bad">${s}</span>`;

/** The label at the pointer. */
export function tipHTML(sim: Simulation, b: Building): string {
  const lines: string[] = [];
  const w = b.work;
  if (w) {
    lines.push(rising(b) && !begun(b) ? 'pegged out, nothing built yet' : `being ${{ new: 'built', mend: 'mended', again: 'built anew' }[w.is]}, ${pct(b)} done`, whose(sim, b, false));
    if (helpers(sim, b).length) lines.push(`helping today: ${comers(sim, b, (id) => esc(`${sim.people[id].first} ${sim.people[id].last}`))}`);
    if (camping(b)) lines.push(`${b.residents.length} ${b.residents.length === 1 ? 'person camps' : 'people camp'} beside it`);
  } else if (b.ruin) lines.push(bad(b.built !== undefined ? `in ruins for ${years((sim.day - b.built) / DAYS_PER_YEAR)}` : 'in ruins'));
  else {
    if (b.type === 'house' && b.made !== undefined) lines.push(SHORT[b.made]);
    if (b.wear !== undefined && (b.type === 'house' || b.wear > 0.55)) lines.push(b.wear > 0.55 ? bad(state(b)) : state(b));
    if (b.closed) lines.push('closed');
    lines.push(...stockTip(sim, b));
    if (b.type === 'house' && b.residents.length && logs(b) !== undefined) lines.push(cold(b) ? bad('nothing to burn today') : `${days(logs(b)!)} of firewood`);
    if (b.type === 'house') lines.push(b.residents.length ? `${b.residents.length} live${b.residents.length === 1 ? 's' : ''} here` : 'empty');
    else if (b.occupants.length) lines.push(`${b.occupants.length} inside`);
  }
  return `<b>${esc(b.name)}</b>${lines.map((l) => `<br><span class="dim">${l}</span>`).join('')}`;
}

// ---------------------------------------------------------------- little pictures
const INKS: Record<string, string> = { p: '#dcb172', P: '#9b7044', d: '#a3805a', l: '#f4f0e4', t: '#bb9848', T: '#937334', w: '#d9caa9', k: '#2a1d1c', s: '#868689', S: '#63646c', m: '#718547', M: '#53683e', c: '#f1ebd9', C: '#c0b59c', y: '#ffd35c', o: '#f08a34', b: '#3e5a78' };
const ART: Record<Sight, string[]> = {
  up: ['.....pp.....', '...pp..pp...', '.pp......pp.', 'pppppppppppP', 'p..p....p..P', 'p..p....p..P', 'p..pPPPPp..P', 'p..p....p..P', 'dddddddddddd'],
  mend: ['...ttttt..p.', '..tttttk.p.p', '.ttttTkk.ppp', 'TTTTTkkkp.p.', '.wwwwwwwppp.', '.wwwwwwp.pw.', '.wwkkwwpppw.', '.wwkkwp.pww.', 'ddddddpddddd'],
  camp: ['....c.......', '...ccC......', '...ccCC.....', '..cckCCC....', '..ckkkCC..y.', '.cckkkkCC.yo', '.ckkkkkCCoyo', 'cckkkkkkCSSS', 'mmmmmmmmmmmm'],
  plot: ['............', '............', 'plllllllllp.', 'pddddddddlp.', '.ldddddddl..', '.lddMMdddlp.', 'plllllllllp.', 'p.........p.', 'mmmmmmmmmmmm'],
  cold: ['....llllll..', '..llllllllll', '.llllllllll.', 'sslllllllsss', '.wwwwwwwwww.', '.wbbwwwwbbw.', '.wbbwkkwbbw.', '.wwwwkkwwww.', 'llllllllllll'],
  worn: ['...tttttt...', '..tmmttttt..', '.tmmmtkkttt.', 'TTmTTkkkTTTT', '.wwwwwwwwww.', '.wwkwwwkwww.', '.wwwwkkwwCw.', '.wCwwkkwCCw.', 'mmmmmmmmmmmm'],
  ruin: ['............', '............', '..........s.', 's.........S.', 'S..t......Ss', 'Ss..tT.P..SS', 'SS.TtmTtP.Ss', 'sSmTTtmTmmSS', 'mmmmmmmmmmmm'],
};
const urls = new Map<string, string>();
/** What to look out for, in a few pixels. */
export function icon(k: Sight): string {
  let u = urls.get(k);
  if (!u) {
    const g = new Pix(12, 9);
    ART[k].forEach((row, y) => { for (let x = 0; x < 12; x++) if (INKS[row[x]]) g.set(x, y, ink(INKS[row[x]])); });
    urls.set(k, (u = g.canvas().toDataURL()));
  }
  return u;
}
/** One and the same house in each of the three ways of building. */
function kindPicture(made: number): string {
  const key = `made${made}`;
  let u = urls.get(key);
  if (!u) {
    const like = (id: number, m: number) => ({ id, type: 'house', x: 0, y: 0, w: 3, h: 2, made: m, wear: 0, residents: [], occupants: [] }) as unknown as Building;
    let id = 0;
    while ([0, 1, 2].some((m) => look(like(id, m)).front) || look(like(id, 1)).roof !== 'slate') id++; // the long side towards us, and a roof that shows the difference
    const g = new Pix(54, 42, 3, 7);
    building(g, like(id, made), 1);
    urls.set(key, (u = g.canvas().toDataURL()));
  }
  return u;
}

// ---------------------------------------------------------------- the panel of a town in which nothing is picked out
const row = (sim: Simulation, b: Building, k: Sight) =>
  `<div class="siterow" data-b="${b.id}"><img alt="" src="${icon(k)}"><div><b>${esc(b.name)}</b><em>${pct(b)}</em><div class="track${b.work!.go ? '' : ' still'}"><div style="width:${pct(b)}"></div></div><small>${whose(sim, b)}</small></div></div>`;
const more = (n: number, most: number) => (n > most ? `<div class="facts dim">and ${n - most} more</div>` : '');

export function townNowHTML(sim: Simulation): string {
  const s = sights(sim);
  let h = `<div class="insp-head"><h2>${esc(sim.townName)}</h2><div class="sub">Pick a person to read their thoughts and follow their life hour by hour, or a building to see who is in it and what state it is in.</div></div>`;
  h += `<h3>Its roofs</h3>${roofsHTML(sim, false)}`;
  const n = [0, 1, 2].map((k) => sim.world.byType.house.filter((b) => b.made === k).length);
  if (n[0] + n[1] + n[2]) {
    h += '<div class="kinds">';
    for (const k of [0, 1, 2]) h += `<div class="${n[k] ? '' : 'none'}"><img alt="" src="${kindPicture(k)}"><b>${n[k] || 'none'}</b><span>${SHORT[k]}</span><small>good for ${Math.round(KINDS[k].frame * WORKS.life)} years</small></div>`;
    h += '</div>';
  }
  const going = [...s.up.sort((a, b) => share(b) - share(a)).map((b) => row(sim, b, 'up')), ...s.mend.map((b) => row(sim, b, 'mend'))];
  h += '<h3>Being built or mended</h3>';
  h += going.length ? going.slice(0, 8).join('') + more(going.length, 8) : '<div class="facts dim">Nothing is being built or mended.</div>';
  if (s.plot.length) h += `<div class="facts">Pegged out and waiting: ${s.plot.slice(0, 6).map((b) => `<a data-b="${b.id}">${esc(b.name)}</a>`).join(', ')}${s.plot.length > 6 ? ` and ${s.plot.length - 6} more` : ''}.</div>`;
  if (s.camp.length) h += `<div class="facts">${s.camp.reduce((q, b) => q + b.residents.length, 0)} people live in tents beside ${s.camp.length === 1 ? 'the house' : `the ${s.camp.length} houses`} they are waiting for.</div>`;
  const falling = [...s.worn].sort((a, b) => b.wear! - a.wear!);
  if (falling.length || s.ruin.length) {
    h += '<h3>Falling down</h3>';
    for (const b of falling.slice(0, 5)) h += `<div class="siterow" data-b="${b.id}"><img alt="" src="${icon('worn')}"><div><b>${esc(b.name)}</b><small>${b.wear! > 0.8 ? bad(state(b)) : state(b)}${b.type === 'house' ? (b.residents.length ? `, and ${b.residents.length} live${b.residents.length === 1 ? 's' : ''} in it` : ', and nobody lives there') : ''}</small></div></div>`;
    h += more(falling.length, 5);
    if (s.ruin.length) h += `<div class="facts">In ruins: ${s.ruin.slice(0, 6).map((b) => `<a data-b="${b.id}">${esc(b.name)}</a>`).join(', ')}${s.ruin.length > 6 ? ` and ${s.ruin.length - 6} more` : ''}.</div>`;
  }
  h += woodHTML(sim) + gearHTML(sim) + townStockHTML(sim);
  return h;
}

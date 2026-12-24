// Side panels for the island view: the state of the world, one town, or one party on the road.
import { ARTS } from '../sim/arts.ts';
import type { Party, Realm } from '../sim/realm.ts';
import { creedShares, teachings, titheText } from '../sim/creed.ts';
import { charterName, charterText, lawText, rulerTitle } from '../sim/law.ts';
import { roofs, roofsHTML, valuesHTML } from './inspector.ts';
import type { Simulation } from '../sim/sim.ts';
import { platformName } from '../sim/polity.ts';
import { CREED_CAUSE, esc, fmtDay } from '../sim/text.ts';
import { townLink, warName } from '../sim/annals.ts';
import { townColor } from './worldmap.ts';
import { seaWay, teamOf, tieOf } from './given.ts';
import { gearHTML, landHTML, roadsHTML, woodHTML } from './yard.ts';
import { oreHTML, townStockHTML } from './stock.ts';

const dot = (c: string) => `<i class="dot" style="background:${c}"></i>`;
const plink = (R: Realm, w: number, id: number) => {
  const p = R.towns[w].people[id];
  return `<a data-w="${w}" data-p="${id}">${esc(p.first)} ${esc(p.last)}</a>`;
};
const feeling = (v: number) => (v > 45 ? 'close friends' : v > 15 ? 'friendly' : v > -15 ? 'cool' : v > -40 ? 'hostile' : 'bitter enemies');

export function creedList(R: Realm): string {
  const n = new Map<number, number>();
  const where = new Map<number, Set<number>>();
  let adults = 0;
  for (const i of R.live()) {
    for (const s of creedShares(R.towns[i])) {
      n.set(s.id, (n.get(s.id) ?? 0) + s.n);
      if (!where.has(s.id)) where.set(s.id, new Set());
      if (s.share > 0.03) where.get(s.id)!.add(i);
    }
    for (const p of R.towns[i].living) if (p.alive && R.towns[i].age(p) >= 16) adults++;
  }
  const rows = [...n].sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (!rows.length) return '<p class="dim">Nobody follows any creed yet.</p>';
  return rows
    .map(([id, k]) => {
      const c = R.creeds[id];
      return `<div class="creed">${dot(c.color)}<div><b>${esc(c.name)}</b> <span class="dim">${k} follower${k === 1 ? '' : 's'}, ${Math.round((k / Math.max(1, adults)) * 100)}% of adults</span><small>${teachings(c).join('; ')}.${c.tithe ? ` Its ${titheText(c.tithe)}.` : ''} Begun by ${plink(R, c.town, c.founder)} in ${esc(R.towns[c.town].townName)}, ${esc(fmtDay(c.day))}${c.parent < 0 ? `, ${CREED_CAUSE[c.cause] ?? ''}` : ''}${c.parent >= 0 ? `, breaking from the ${esc(R.creeds[c.parent].name)}` : ''}.</small></div></div>`;
    })
    .join('');
}

export function overviewHTML(R: Realm): string {
  const live = R.live();
  const pop = live.reduce((s, i) => s + R.stats[i].pop, 0);
  let h = `<div class="insp-head"><h2>The island</h2><div class="sub">${pop} people in ${live.length} towns. Click a town to read about it, double-click to walk its streets.</div></div>`;
  h += '<table class="towns"><thead><tr><th>Town</th><th>People</th><th>Bread</th><th>Mood</th><th title="Share of people starving">Hungry</th></tr></thead><tbody>';
  for (const i of live.slice().sort((a, b) => R.stats[b].pop - R.stats[a].pop)) {
    const s = R.stats[i];
    const m = R.towns[i].history[R.towns[i].history.length - 1]?.mood;
    h += `<tr data-town="${i}"><td>${dot(townColor(R, i))}${esc(R.towns[i].townName)}${R.lord[i] >= 0 ? `<small>under ${esc(R.towns[R.lord[i]].townName)}</small>` : ''}</td><td>${s.pop}</td><td>${s.price.toFixed(2)}c</td><td>${m === undefined ? '–' : Math.round(m * 100)}</td><td class="${s.hungry > 0.05 ? 'bad' : ''}">${Math.round(s.hungry * 100)}%</td></tr>`;
  }
  h += '</tbody></table>';
  const wars = R.wars.filter((w) => w.end < 0);
  h += `<h3>Wars</h3>`;
  h += wars.length
    ? wars.map((w) => `<div class="facts"><b class="bad">${esc(warName(R, w))}</b>, since ${esc(fmtDay(w.start))}, over ${esc(w.why)}. ${w.battles.length} battle${w.battles.length === 1 ? '' : 's'}, ${w.lostA + w.lostB} dead.</div>`).join('')
    : '<div class="facts dim">The island is at peace.</div>';
  const past = R.wars.filter((w) => w.end >= 0).slice(-4).reverse();
  if (past.length) h += `<div class="facts dim">Past: ${past.map((w) => `${esc(warName(R, w))} (${esc(w.outcome)})`).join('; ')}.</div>`;
  h += landHTML(R) + oreHTML(R);
  h += `<h3>Creeds</h3>${creedList(R)}`;
  const t = R.totals;
  h += `<h3>Since the record began</h3><div class="facts">${t.caravans} caravans sent, ${t.robbed} robbed · ${t.moved} people moved between towns · ${t.wars} wars, ${t.warDead} killed in them · ${t.quarrels} quarrels between towns, ${t.settled} paid off, ${t.revenge} avenged${t.feudDead ? ` with ${t.feudDead} killed` : ''} · ${t.exiled} driven out by law · ${t.founded} town${t.founded === 1 ? '' : 's'} founded, ${t.ruined} abandoned</div>`;
  return h;
}

/** How a town is run, and what it has decided. */
export function orderHTML(t: Simulation, link: (id: number) => string): string {
  const m = t.mayor >= 0 ? t.people[t.mayor] : null;
  const how = { custom: 'as long as anyone remembers', voted: 'chosen by vote', seized: 'taken by force', risen: 'won by an uprising', imposed: 'forced on them by conquerors' }[t.charter.how] ?? '';
  let h = `<div class="facts"><b>${esc(charterName(t, t.charter))}</b>${how ? `, ${how}${t.charter.since ? ` in year ${Math.floor(t.charter.since / 48) + 1}` : ''}` : ''}. ${esc(charterText(t, t.charter))}</div>`;
  if (m) h += `<div class="facts">${rulerTitle(t)} ${link(m.id)}, a ${platformName(t.platform)}. Income tax ${Math.round(t.params.taxRate * 100)}%, welfare ${t.params.welfare}c a day.</div>`;
  h += t.laws.length
    ? `<ul class="laws">${t.laws.slice().reverse().map((l) => `<li>${esc(lawText(t, l))}<small>brought by ${t.people[l.by] ? link(l.by) : esc(l.byName)}, ${esc(fmtDay(l.day))}${l.from >= 0 && t.realm ? `, borrowed from ${esc(t.realm.towns[l.from].townName)}` : ''}</small></li>`).join('')}</ul>`
    : '<div class="facts dim">No laws of its own yet.</div>';
  return h;
}

export function townHTML(R: Realm, i: number): string {
  const t = R.towns[i];
  const site = R.region.sites[R.site[i]];
  let h = `<div class="insp-head"><h2>${dot(townColor(R, i))}${esc(t.townName)}</h2><div class="sub">A ${site.kind}${R.lord[i] >= 0 ? `, ruled from ${townLink(R, R.lord[i])}` : R.polity(i).length > 1 ? `, ruling ${R.polity(i).filter((k) => k !== i).map((k) => townLink(R, k)).join(', ')}` : ''}</div></div>`;
  if (R.ruined[i]) {
    const n = roofs(t);
    return h + `<div class="facts">Abandoned. Nobody lives here any more. ${n.homes ? `${n.homes} house${n.homes === 1 ? ' still stands' : 's still stand'}, empty` : 'Not one house still stands'}${n.ruins ? `, and ${n.ruins} building${n.ruins === 1 ? ' has' : 's have'} fallen in` : ''}.</div>`;
  }
  const s = R.stats[i];
  const last = t.history[t.history.length - 1];
  const good = (v: number) => (v > 0.66 ? 'rich' : v > 0.33 ? 'fair' : 'poor'); // against the best and worst on the island
  h += `<div class="actions" style="margin-top:10px"><button class="primary-sm" data-act="enter:${i}">Walk its streets</button></div>`;
  h += `<div class="grid4"><div><b>${s.pop}</b><span>people</span></div><div><b>${Math.round(last.mood * 100)}</b><span>mood</span></div><div><b>${Math.round(s.faith * 100)}</b><span>faith in town</span></div><div><b>${Math.round(s.employed * 100)}%</b><span>in work</span></div>`;
  h += `<div><b>${s.price.toFixed(2)}c</b><span>bread</span></div><div><b>${s.goods.toFixed(1)}c</b><span>goods</span></div><div><b>${Math.round(last.wealth)}c</b><span>avg savings</span></div><div><b>${Math.round(t.treasury)}c</b><span>treasury</span></div></div>`;
  h += `<div class="facts">Soil is ${good((site.land - 0.42) / 0.48)}${t.soil < 0.86 ? ', and <span class="bad">worn out by hard use</span>' : t.soil < 0.94 ? ', and getting tired' : t.soil > 1.03 ? ', and well rested' : ''}; ore, clay and timber are ${good((site.craft - 0.18) / 0.44)}. ${t.weather < 0.72 ? '<span class="bad">This is a bad year for the crops.</span>' : t.weather < 0.9 ? 'This is a thin year for the crops.' : t.weather > 1.3 ? 'This is a bumper year for the crops.' : 'This is an ordinary year for the crops.'}</div>`;
  h += `<h3>Its roofs</h3>${roofsHTML(t)}${woodHTML(t)}${gearHTML(t)}${townStockHTML(t)}${roadsHTML(R, i)}`;
  const arts = ARTS.filter((_, k) => (t.known >> k) & 1);
  h += `<h3>What they know how to do</h3><div class="facts">${arts.length ? arts.map((a) => esc(a.name)).join(' · ') : 'Only the old ways.'}</div>`;
  if (t.outbreak) h += `<div class="facts bad">${esc(t.outbreak.name)} is going round: ${t.outbreak.cases} cases so far.</div>`;
  if (s.hungry > 0.04) h += `<div class="facts bad">${Math.round(s.hungry * 100)}% of the town is going hungry.</div>`;
  if (t.weary > 0.25) h += '<div class="facts">The town is tired of war.</div>';
  h += `<h3>How it is ruled</h3>${orderHTML(t, (id) => plink(R, i, id))}`;
  const cs = creedShares(t).slice(0, 4).filter((c) => c.share > 0.01);
  h += '<h3>What they believe</h3>';
  h += cs.length ? cs.map((c) => `<div class="share">${dot(R.creeds[c.id].color)}<span>${esc(R.creeds[c.id].name)}</span><div class="track"><div style="width:${Math.round(c.share * 100)}%;background:${R.creeds[c.id].color}"></div></div><em>${Math.round(c.share * 100)}%</em></div>`).join('') : '<div class="facts dim">No creed has taken hold.</div>';
  h += `<div class="mem-head">The average adult</div>${valuesHTML(t.meanValues)}`;
  h += '<h3>Neighbours</h3><div class="ties">';
  const sore: string[] = [];
  for (const j of R.live().filter((k) => k !== i).sort((a, b) => R.route(i, a).days - R.route(i, b).days)) {
    const tie = tieOf(R, i, j);
    const war = R.warBetween(i, j);
    const w = Math.round(Math.abs(tie.v) / 2);
    const old = R.remembers(i, j);
    if (old > 0.08) sore.push(`${townLink(R, j)} (${old > 0.4 ? 'bitterly' : old > 0.2 ? 'still' : 'faintly'})`);
    h += `<div class="tie"><span class="who">${townLink(R, j)}</span><span class="what">${war ? '<span class="bad">at war</span>' : tie.allied ? 'allies' : feeling(tie.v)}</span><div class="aff" title="${tie.v.toFixed(0)} on a scale of -100 to 100; ${R.route(i, j).days.toFixed(1)} days away"><div class="${tie.v < 0 ? 'neg' : 'pos'}" style="width:${w}%"></div></div></div>`;
  }
  h += '</div>';
  if (sore.length) h += `<div class="facts">Holds old wars against ${sore.join(', ')}.</div>`;
  const heard = R.live().filter((k) => k !== i && R.heard.has(i * 64 + k)).map((k) => ({ k, n: R.heard.get(i * 64 + k)! })).sort((x, y) => y.n.day - x.n.day);
  if (heard.length) h += `<div class="mem-head">Last word on bread prices elsewhere</div><div class="facts">${heard.map((x) => `${esc(R.towns[x.k].townName)} ${x.n.f.toFixed(2)}c (${R.day - x.n.day === 0 ? 'today' : `${R.day - x.n.day}d old`})`).join(' · ')}</div>`;
  return h;
}

export function partyLabel(R: Realm, p: Party): string {
  const to = p.kind === 'settlers' ? 'an empty valley' : R.towns[p.to]?.townName ?? 'the frontier';
  const from = R.towns[p.from].townName;
  const bars = (p as Party & { iron?: number }).iron, load = p.food ? `${Math.round(p.food)} food` : p.goods ? `${Math.round(p.goods)} goods` : '';
  const cargo = bars ? `${load ? `${load} and ` : ''}${Math.round(bars)} kg of iron` : load;
  const lead = p.people[0] ? R.towns[p.people[0].w].people[p.people[0].id] : p.group[0];
  const name = lead ? `${esc(lead.first)} ${esc(lead.last)}` : '';
  const n = teamOf(p), by = seaWay(p) ? ' by boat' : n ? ` with ${n === 1 ? 'an ox' : `${n} oxen`}` : '';
  switch (p.kind) {
    case 'caravan': return p.back ? `<b>${name}</b>, trader<br><span class="dim">going home to ${esc(to)}${by}</span>` : `<b>${name}</b>, trader<br><span class="dim">${cargo}, ${esc(from)} to ${esc(to)}${by}</span>`;
    case 'aid': return `<b>Relief from ${esc(from)}</b><br><span class="dim">${cargo} for ${esc(to)}${by}</span>`;
    case 'migrants': return `<b>${name}${p.group.length > 1 ? ` and family (${p.group.length})` : ''}</b><br><span class="dim">leaving ${esc(from)} for ${esc(to)}${by}</span>`;
    case 'settlers': return `<b>${p.group.length} settlers</b><br><span class="dim">from ${esc(from)}, led by ${name}${by}</span>`;
    default: return `<b>Army of ${esc(p.back ? to : from)}</b><br><span class="dim">${p.people.length} soldiers, ${p.back ? 'marching home' : `marching on ${esc(to)}`}</span>`;
  }
}

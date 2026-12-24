// The close-up view: everything known about one person or one building.
import { KINDS } from '../sim/works.ts';
import { clothes, kitOf, sprite } from './folk.ts';
import { ARTS } from '../sim/arts.ts';
import { isPublic, type Simulation } from '../sim/sim.ts';
import { DAYS_PER_YEAR, MOD_KEYS, TICKS_PER_DAY, type Building, type Entry, type Person } from '../sim/types.ts';
import { coins, describe, esc, fmtDay, fmtTime, memoryText, occupation, thought } from '../sim/text.ts';
import { owl } from '../sim/mind.ts';
import { GOAL_TEXT } from '../sim/psyche.ts';
import { findNews, leaning, townMedian } from '../sim/polity.ts';
import { newsPhrase } from '../sim/text.ts';
import { teachings, titheText } from '../sim/creed.ts';
import { AXIS_NAME, HABIT_NAME, soft } from '../sim/culture.ts';
import { rulerTitle } from '../sim/law.ts';
import { comers, doing, idleFor } from './now.ts';
import { boatsOf, cartsOf, helpers, millOf } from './given.ts';
import { millText, stockHTML, tradeName } from './stock.ts';
import { benchHTML, warmthHTML } from './yard.ts';
import * as lore from '../sim/lore.ts';

/**
 * What the towns call the deeds, things, places, needs and parts of the day of a way (deeds.ts). A head holds only numbers.
 * main.ts hands the words over when the page loads, and a test hands over its own. Where a word is missing the number is shown.
 */
export interface Words {
  deed: readonly string[];
  kind: readonly string[];
  need: readonly string[];
  part: readonly string[];
  chooser?: (sim: Simulation, p: Person) => boolean;
}
export const WORDS: Words = { deed: [], kind: [], need: [], part: [] };
/** Takes the words out of what deeds.ts exports: DEED_NAME, KIND_NAME, NEED_NAME, PART_NAME and chooser. */
export function wordsFrom(file: unknown): void {
  const d = (file ?? {}) as Record<string, unknown>, list = (x: unknown) => (Array.isArray(x) ? (x as string[]) : []);
  Object.assign(WORDS, { deed: list(d.DEED_NAME), kind: list(d.KIND_NAME), need: list(d.NEED_NAME), part: list(d.PART_NAME), chooser: typeof d.chooser === 'function' ? d.chooser : undefined });
}
const SHOWN = 12; // ways listed for one person: those they have done most often themselves
const signed = (x: number, digits: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(digits).replace(/\.?0+$/, '');

/**
 * What this person knows how to do, what they think comes of each, how sure they are and whom they had it from: their head, read
 * out and never changed. Empty for somebody without a head, which is everybody while the switches of the head are off.
 */
export function headHTML(sim: Simulation, p: Person, words: Words = WORDS): string {
  const head = (p as { head?: lore.Head }).head;
  if (!head) return '';
  const rows = lore.list(head).sort((a, b) => b.times - a.times || b.evidence - a.evidence);
  let h = `<h3>What they know how to do <span class="dim">(${rows.length} ${rows.length === 1 ? 'way' : 'ways'})</span></h3>`;
  if (words.chooser) h += `<div class="facts">${words.chooser(sim, p) ? 'Chooses what to do next by this list.' : 'Follows the old rules for what to do next, and learns from what comes of it.'}</div>`;
  if (!rows.length) return h + '<div class="facts dim">Knows no way of doing anything yet.</div>';
  const kind = (k: number) => esc(words.kind[k] || `thing ${k}`);
  h += '<div class="beliefs">';
  for (const r of rows.slice(0, SHOWN)) {
    const what = [words.deed[r.deed] || `deed ${r.deed}`, r.what > 0 || !words.kind[r.what] ? kind(r.what) : '', kind(r.with), words.part[r.part] || `part ${r.part} of the day`].filter(Boolean);
    // a need is shown as on the bars above, in points of a hundred; stuff in its own units, with a minus for what goes in
    // What would show as nought is left out.
    const needs = r.kinds.map((k, j) => (k < 0 && Math.abs(r.amounts[j]) >= 0.0005 ? `${esc(words.need[lore.need(k)] || `need ${lore.need(k)}`)} ${signed(100 * r.amounts[j], 1)}` : '')).filter(Boolean);
    const stuff = r.kinds.map((k, j) => (k >= 0 && Math.abs(r.amounts[j]) >= 0.005 ? `${kind(k)} ${signed(r.amounts[j], 2)}` : '')).filter(Boolean);
    const brings = [needs.length ? `for their needs ${needs.join(', ')}` : '', stuff.length ? `in things ${stuff.join(', ')}` : ''].filter(Boolean).join('; ');
    const minutes = Math.round(r.ticks * (1440 / TICKS_PER_DAY));
    const whom = sim.people.find((q) => q.key === r.from);
    const from = r.from === lore.NOBODY ? 'found it themselves' : whom ? `had it from ${plink(sim, whom.id)}` : 'had it from somebody who never lived in this town';
    h += `<div><b>${what.map((w, i) => (i ? w : esc(w))).join(' · ')}</b>. Thinks it brings ${brings || 'nothing they can name'}, comes to something ${Math.round(100 * r.came)} times in 100 and takes ${minutes >= 90 ? `${(minutes / 60).toFixed(1)} hours` : `${minutes} minutes`}. `;
    h += `Sure of it ${Math.round(100 * r.sure)} in 100. ${r.times ? `Done ${r.times} ${r.times === 1 ? 'time' : 'times'}` : 'Never done it'}, ${from}${r.odd ? ', and it once surprised them' : ''}.</div>`;
  }
  h += '</div>';
  if (rows.length > SHOWN) h += `<div class="facts dim">And ${rows.length - SHOWN} more that they have done less often.</div>`;
  return h;
}

/** One row per value: which way someone leans, and how far. */
export function valuesHTML(v: number[]): string {
  return `<div class="vals">${v
    .map((x, i) => {
      const w = Math.round(Math.min(1, Math.abs(x)) ** 0.7 * 50); // stretched, since most people are not far from the middle
      return `<div class="val" title="${AXIS_NAME[i][x < 0 ? 0 : 1]}: ${Math.round(Math.abs(x) * 100)}"><span class="${x < -0.12 ? 'lean' : ''}">${AXIS_NAME[i][0]}</span><div class="track"><div style="width:${w}%;left:${x < 0 ? 50 - w : 50}%"></div></div><span class="${x > 0.12 ? 'lean' : ''}">${AXIS_NAME[i][1]}</span></div>`;
    })
    .join('')}</div>`;
}
const bar = (label: string, v: number, cls = '') =>
  `<div class="bar ${cls}"><span>${label}</span><div class="track"><div style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></div></div><em>${Math.round(v * 100)}</em></div>`;

export function plink(sim: Simulation, id: number): string {
  const p = sim.people[id];
  if (!p) return 'unknown';
  const mark = p.gone === 'dead' ? ' <span class="dim">†</span>' : p.gone === 'left' ? ' <span class="dim">(left)</span>' : '';
  return `<a data-p="${id}">${esc(p.first)} ${esc(p.last)}</a>${mark}`;
}
const blink = (b: Building) => `<a data-b="${b.id}">${esc(b.name)}</a>`;

function relation(sim: Simulation, p: Person, o: Person): string {
  if (p.partnerId === o.id) return p.married ? 'Spouse' : 'Partner';
  if (p.parents.includes(o.id)) return o.sex === 'f' ? 'Mother' : 'Father';
  if (p.children.includes(o.id)) return o.sex === 'f' ? 'Daughter' : 'Son';
  if (p.parents.some((id) => o.parents.includes(id))) return o.sex === 'f' ? 'Sister' : 'Brother';
  const r = p.rels.get(o.id);
  if (r?.friend) return 'Friend';
  if (r?.rival) return 'Rival';
  if (r && r.rom > 0.25 && p.partnerId < 0) return 'Sweet on';
  if (p.jobId >= 0 && p.jobId === o.jobId) return 'Colleague';
  if (p.homeId >= 0 && p.homeId === o.homeId) return 'Housemate';
  return 'Acquaintance';
}

function journalHTML(sim: Simulation, p: Person, entries: Entry[], withTime: boolean): string {
  let out = '';
  let lastDay = -1;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    const day = Math.floor(e.t / TICKS_PER_DAY);
    if (withTime) {
      if (day !== lastDay) {
        out += `<div class="day-head">${esc(fmtDay(day))}</div>`;
        lastDay = day;
      }
      out += `<div class="entry"><time>${fmtTime(e.t)}</time><span>${describe(sim, e, p)}</span></div>`;
    } else {
      const age = Math.floor((day - p.birthDay) / DAYS_PER_YEAR);
      out += `<div class="entry"><time title="${esc(fmtDay(day))}">age ${Math.max(0, age)}</time><span>${describe(sim, e, p)}</span></div>`;
    }
  }
  return out;
}

export function personHTML(sim: Simulation, p: Person, following: boolean): string {
  const age = Math.floor(sim.age(p));
  const home = sim.home(p);
  const sexWord = age < 16 ? (p.sex === 'f' ? 'girl' : 'boy') : p.sex === 'f' ? 'woman' : 'man';
  const face = sprite(p, sim.age(p), clothes(sim, p), 0, 'stand', kitOf(sim, p)).toDataURL();
  let h = `<div class="insp-head"><img class="face" alt="" src="${face}"><h2>${esc(p.first)} ${esc(p.last)}${p.gone === 'dead' ? ' †' : ''}</h2>`;
  h += `<div class="sub">${age} · ${sexWord} · ${sim.mayor === p.id ? `<b>${esc(occupation(sim, p))}</b>` : esc(occupation(sim, p))}</div>`;
  if (!p.alive) {
    h += `<div class="sub">${p.gone === 'dead' ? `Died of ${esc(p.cause)}` : esc(p.cause[0].toUpperCase() + p.cause.slice(1))} on ${esc(fmtDay(p.endDay))}</div>`;
    if (p.movedTo && sim.realm) h += `<div class="actions" style="margin-top:8px"><button data-w="${p.movedTo.w}" data-p="${p.movedTo.id}">Follow them to ${esc(sim.realm.towns[p.movedTo.w].townName)}</button></div>`;
    h += '</div>';
  } else {
    let tenure = '<span class="bad">Homeless</span>';
    if (home) {
      const lord = home.landlord >= 0 ? sim.people[home.landlord] : null;
      tenure = `Lives at ${blink(home)}` + (lord && lord.id === p.id ? ', which they own' : lord && lord.homeId === home.id ? '' : lord ? `, rented from ${plink(sim, lord.id)}` : ', rented from the town');
    }
    h += `<div class="sub">${tenure}</div></div>`;
    h += `<div class="now"><div class="doing">${esc(doing(sim, p))}</div><blockquote>${esc(thought(sim, p))}</blockquote></div>`;
    h += `<div class="actions"><button data-act="follow" class="${following ? 'on' : ''}">${following ? 'Following' : 'Follow'}</button>`;
    h += `<button data-act="gift">Gift 100c</button><button data-act="sicken">Make ill</button><button data-act="heal">Heal</button></div>`;
    h += '<h3>State</h3><div class="bars">';
    h += bar('Mood', p.mood, 'mood') + bar('Fed', p.hunger) + bar('Rested', p.energy) + bar('Company', p.social) + bar('Fun', p.fun) + bar('Comfort', p.comfort) + bar('Health', p.health) + bar('Wear', p.wear);
    h += '</div>';
    const facts: string[] = [`<b>${coins(p.money)}</b> in savings`];
    if (p.lastPay >= 1 && p.jobId >= 0) facts.push(`last paid ${coins(p.lastPay)}`);
    if (p.debt >= 1) facts.push(`<span class="bad">owes ${coins(p.debt)}</span>`);
    let owned = 0;
    for (const hh of sim.world.byType.house) if (hh.landlord === p.id) owned++;
    if (owned > 1 || (owned === 1 && home?.landlord !== p.id)) facts.push(`owns ${owned} house${owned > 1 ? 's' : ''}`);
    if (p.trips) facts.push(`${p.trips} trading journey${p.trips > 1 ? 's' : ''}`);
    if (p.wars) facts.push(`fought in ${p.wars} battle${p.wars > 1 ? 's' : ''}`);
    if (p.origin && sim.realm) facts.push(`came from <a data-town="${p.origin.w}">${esc(sim.realm.towns[p.origin.w].townName)}</a>`);
    if (p.sick) facts.push(`<span class="bad">ill with ${esc(p.sick.name)}</span>`);
    if (p.pregnant > 0) facts.push('expecting a child');
    if (p.starving) facts.push('<span class="bad">starving</span>');
    if (p.jailUntil > sim.tick) facts.push('<span class="bad">in the lock-up</span>');
    const late = owl(p, age);
    if (age >= 12 && Math.abs(late) > 1) facts.push(late > 0 ? 'night owl' : 'early riser');
    if (age >= 16 && p.lived !== undefined) { const k = soft(sim, p); if (k > 1.5) facts.push('still making up their mind about life'); else if (k < 0.75) facts.push('set in their ways'); }
    const knows = headHTML(sim, p);
    const arts = ARTS.filter((_, k) => (p.arts >> k) & 1);
    if (arts.length && !knows) facts.push(`knows ${arts.length > 3 ? `${arts.length} better ways of working, among them ` : ''}${arts.slice(-3).map((a) => a.name).join(', ')}`);
    const sore = (p.old ?? []).filter((e) => e[1] > 0.15 && sim.realm?.towns[e[0]]);
    if (sore.length) facts.push(`holds the war against ${sore.map((e) => esc(sim.realm!.towns[e[0]].townName)).join(' and ')}`);
    if (p.broken) facts.push('grew up with parents who had parted');
    if (p.drinker) facts.push('<span class="bad">drinks too much</span>');
    if (p.early > 0.12) facts.push('went hungry as a child');
    if (p.crimes) facts.push(`${p.crimes} theft${p.crimes > 1 ? 's' : ''}`);
    if (p.jobId < 0 && age >= 16 && age < 65 && p.daysUnemployed > 0) facts.push(`out of work ${p.daysUnemployed} ${p.daysUnemployed === 1 ? 'day' : 'days'}`);
    h += `<div class="facts">${facts.join(' · ')}</div>${knows}`;
  }

  h += '<h3>Character</h3><div class="bars">';
  h += bar('Curious', p.t.open) + bar('Diligent', p.t.consc) + bar('Outgoing', p.t.extra) + bar('Kind', p.t.agree) + bar('Volatile', p.t.neuro) + bar('Skill', p.skill) + bar('Schooling', p.edu);
  h += '</div>';
  if (sim.traits.length) {
    h += '<div class="chips">';
    for (const t of sim.traits) {
      const has = p.custom.includes(t.id);
      h += `<button class="chip ${has ? 'on' : ''}" data-act="trait:${t.id}" title="${has ? 'Remove' : 'Give'} this trait"><i style="background:${t.color}"></i>${esc(t.name)}</button>`;
    }
    h += '</div>';
    const active = MOD_KEYS.filter((k) => Math.abs(p.mods[k] - 1) > 0.01).map((k) => `${k} ×${p.mods[k].toFixed(2)}`);
    if (active.length) h += `<div class="facts">${active.join(' · ')}</div>`;
  }

  // inner life: what they want, what they have concluded, what stays with them
  if (age >= 10) {
    h += '<h3>Mind</h3>';
    if (p.goal) {
      const yrs = Math.floor((sim.tick - p.goalSince) / (DAYS_PER_YEAR * TICKS_PER_DAY));
      h += `<div class="facts">Wants <b>${esc(GOAL_TEXT[p.goal])}</b>${yrs >= 1 ? ` <span class="dim">(for ${yrs} year${yrs > 1 ? 's' : ''} now)</span>` : ''}</div>`;
    }
    h += `<div class="bars" style="margin-top:8px">${bar('Faith in town', p.faith)}${bar('Standing', (p.rep + 1) / 2)}</div>`;
    if (age >= 18) {
      const w = leaning(p, townMedian(sim));
      h += `<div class="facts">${w > 0.58 ? 'Wants the council to tax more and help the poor' : w < 0.42 ? 'Wants low taxes and people left to manage for themselves' : 'Middle of the road on tax and welfare'}</div>`;
    }
    const heard: string[] = [];
    for (let i = p.known.length - 1; i >= 0 && heard.length < 3; i--) {
      const n = findNews(sim, p.known[i]);
      if (n && n.id === p.known[i]) heard.push(`${plink(sim, n.who)} ${newsPhrase(n.c)}${n.of !== undefined ? ' <span class="dim">(not true)</span>' : ''}`);
    }
    if (p.creed >= 0) {
      const c = sim.creeds[p.creed];
      h += `<div class="facts"><i class="dot" style="background:${c.color}"></i>Follows the <b>${esc(c.name)}</b>, ${p.zeal > 0.7 ? 'with fire' : p.zeal > 0.35 ? 'firmly' : 'loosely'}: ${teachings(c).join('; ')}${c.tithe ? `. Its ${titheText(c.tithe)}` : ''}</div>`;
    } else if (p.pull > 0.15 && p.pullTo >= 0) h += `<div class="facts dim">Has been listening to the ${esc(sim.creeds[p.pullTo].name)}</div>`;
    if (heard.length) h += `<div class="mem-head">Has heard that</div><div class="beliefs">${heard.map((l) => `<div>${l}</div>`).join('')}</div>`;
    if (age >= 14) h += `<div class="mem-head">What they hold to be right</div>${valuesHTML(p.v)}`;
    const ways = p.h.map((x, i) => ({ x, s: HABIT_NAME[i][x > 0 ? 1 : 0] })).filter((e) => Math.abs(e.x) > 0.25).sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
    if (age >= 18 && (ways.length || p.model >= 0)) h += `<div class="facts">${ways.map((e) => e.s).join(' · ')}${p.model >= 0 ? `${ways.length ? '. ' : ''}Lately modelling themselves on ${plink(sim, p.model)}` : ''}</div>`;
    const lines: string[] = [];
    for (const b of p.beliefs) {
      if (b.c === 'grudge') lines.push(`Holds a grudge against ${plink(sim, b.o)}`);
      else if (b.c === 'trust') lines.push(`Trusts ${plink(sim, b.o)} completely`);
      else if (b.c === 'unfair') lines.push('<span class="bad">Believes this town will never be fair to them</span>');
      else if (b.c === 'content') lines.push('Believes life here is good');
    }
    if (lines.length) h += `<div class="beliefs">${lines.map((l) => `<div>${l}</div>`).join('')}</div>`;
    // for display, weigh importance over recency so the big events of a life are not buried under last week's chats
    const lasting = (m: { t: number; w: number }) => m.w * m.w * Math.pow(0.996, (sim.tick - m.t) / TICKS_PER_DAY);
    const mem = p.memories.slice().sort((a, b) => lasting(b) - lasting(a)).slice(0, 6);
    if (mem.length) {
      h += '<div class="mem-head">What stays with them</div><div class="log">';
      for (const m of mem) {
        const days = Math.floor((sim.tick - m.t) / TICKS_PER_DAY);
        const ago = days < 1 ? 'today' : days < 48 ? `${days}d ago` : `${Math.floor(days / 48)}y ago`;
        h += `<div class="entry"><time>${ago}</time><span class="${m.v < 0 ? 'mem-bad' : 'mem-good'}">${memoryText(sim, m)}</span></div>`;
      }
      h += '</div>';
    }
  }

  // family and ties
  const ties: { o: Person; label: string; aff: number; rank: number }[] = [];
  const seen = new Set<number>();
  const add = (id: number, rank: number) => {
    if (id < 0 || seen.has(id) || id === p.id) return;
    seen.add(id);
    const o = sim.people[id];
    ties.push({ o, label: relation(sim, p, o), aff: p.rels.get(id)?.aff ?? 0, rank });
  };
  add(p.partnerId, 0);
  for (const id of p.parents) add(id, 1);
  for (const id of p.children) add(id, 2);
  for (const pid of p.parents) for (const sid of sim.people[pid].children) add(sid, 3);
  const others = [...p.rels.entries()].filter(([id]) => !seen.has(id) && sim.people[id].alive).sort((a, b) => Math.abs(b[1].aff) - Math.abs(a[1].aff));
  for (const [id] of others.slice(0, 10)) add(id, 4);
  if (ties.length) {
    h += `<h3>People in their life <span class="dim">(${p.rels.size} known)</span></h3><div class="ties">`;
    for (const t of ties.sort((a, b) => a.rank - b.rank || b.aff - a.aff)) {
      const w = Math.round(Math.abs(t.aff) * 50);
      h += `<div class="tie"><span class="who">${plink(sim, t.o.id)}</span><span class="what">${t.label}</span>`;
      h += `<div class="aff" title="how they feel about them: ${t.aff.toFixed(2)}"><div class="${t.aff < 0 ? 'neg' : 'pos'}" style="width:${w}%"></div></div></div>`;
    }
    h += '</div>';
  }

  h += `<h3>Life story</h3><div class="log">${journalHTML(sim, p, p.life, false)}</div>`;
  h += `<h3>Recent days, hour by hour</h3><div class="log">${journalHTML(sim, p, p.journal.slice(-70), true)}</div>`;
  return h;
}

const TYPE_LABEL: Record<string, string> = {
  house: 'Home', farm: 'Farm', workshop: 'Workshop', market: 'Market', tavern: 'Tavern', school: 'School', clinic: 'Clinic',
  townhall: 'Town hall', park: 'Park', plaza: 'Town square',
};

/** Fields other parts of the simulation may or may not fill in. */
const years = (n: number) => (n < 1 ? 'less than a year' : n < 2 ? 'a year' : `${Math.floor(n)} years`);
const MADE = [
  'Posts set straight into the ground, walls of daub, a roof of thatch. Quick and cheap to put up, and the damp gets at the posts.',
  'A timber frame standing on a footing of stones, out of the wet, with daub between the posts.',
  'Brick walls under a tiled roof: slow and dear to build, and it outlasts whoever builds it.',
];

/** What is going on at a site, or why nothing is. */
function siteHTML(sim: Simulation, b: Building): string {
  const w = b.work!;
  const part = 1 - w.left / w.all;
  const step = w.is === 'mend' ? '' : part < 1 / 8 ? 'Marking out the ground.' : part < 2 / 8 ? 'Laying the footings.' : part < 4 / 8 ? 'Raising the walls and the frame.' : part < 5 / 8 ? 'Setting the rafters.' : part < 6 / 8 ? 'Filling in the walls.' : part < 7 / 8 ? 'Covering the roof.' : 'Nearly there.';
  let h = `<h3>${w.is === 'new' ? 'Being built' : w.is === 'again' ? 'Being built anew' : 'Being mended'}</h3>`;
  h += bar('Work done', part) + (w.bare ? '' : bar('Delivered', w.goods > 0 ? w.come / w.goods : 1));
  const left = Math.ceil(w.left);
  h += `<div class="facts">${w.left < 1e-6 ? 'The last of the work is done. It is handed over tomorrow morning.' : `${step ? step + ' ' : ''}About ${left} day${left === 1 ? '' : 's'} of work to go, for one pair of hands.`}`;
  if (w.bare) h += ' No nails or hinges are to be had, so it is pegged and lashed together, which takes longer.';
  if (w.is === 'again') h += ` It will be ${KINDS[w.to]?.name ?? 'better than it was'}.`;
  h += '</div>';
  const shop = w.by >= 0 ? sim.world.buildings[w.by] : null;
  const crew = w.crew.filter((id) => sim.people[id]);
  const still = `${w.wait > 1 ? `, for ${w.wait} days now` : ''}.</div>`;
  if (w.own) h += `<div class="facts">The family is building it with its own hands, on the days nobody employs them.${w.go ? '' : ` <span class="bad">Nobody could today</span>${still}`}${w.go ? '</div>' : ''}`;
  else if (!shop && !crew.length) h += '<div class="facts"><span class="bad">No builders yet.</span> Every workshop that knows how has its hands full, or there is none.</div>';
  else {
    h += `<div class="facts">${shop ? `${blink(shop)} has taken it on` : 'Those who work here are doing it themselves'}${crew.length ? `. At work: ${crew.map((id) => plink(sim, id)).join(', ')}` : ''}.</div>`;
    if (!w.go) h += `<div class="facts"><span class="bad">Nothing is happening today:</span> ${idleFor(b)}${still}`;
  }
  const come = helpers(sim, b).length;
  if (come) h += `<div class="facts"><b>${come === 1 ? 'A neighbour lends' : `${come} neighbours lend`} a hand today:</b> ${comers(sim, b, (id) => plink(sim, id), 12)}. They are not paid for it.</div>`;
  return h;
}

/** The town's roofs, counted now. */
export function roofs(sim: Simulation) {
  const n = { homes: 0, empty: 0, sites: 0, mending: 0, ruins: 0, poor: 0, kinds: [0, 0, 0] };
  for (const b of sim.world.buildings) {
    if (b.gone || b.type === 'park' || b.type === 'plaza') continue;
    if (b.work?.is === 'new') n.sites++;
    else if (b.ruin) n.ruins++;
    else {
      if (b.work) n.mending++;
      else if ((b.wear ?? 0) > 0.55) n.poor++;
      if (b.type !== 'house') continue;
      n.homes++;
      if (!b.residents.length) n.empty++;
      if (b.made !== undefined && b.made < 3) n.kinds[b.made]++;
    }
  }
  return n;
}
/** `kinds`: say how the houses are built, where no picture says it. */
export function roofsHTML(sim: Simulation, kinds = true): string {
  const n = roofs(sim);
  let h = `<div class="grid4"><div><b>${n.homes}</b><span>houses</span></div><div><b>${n.empty}</b><span>empty</span></div><div><b>${n.sites}</b><span>going up</span></div><div><b>${n.ruins}</b><span>in ruins</span></div></div>`;
  const say: string[] = [];
  if (kinds && n.kinds[0] + n.kinds[1] + n.kinds[2]) say.push([`${n.kinds[0]} of thatch and daub`, `${n.kinds[1]} framed on stone`, `${n.kinds[2]} of brick`].filter((_, k) => n.kinds[k]).join(', '));
  if (n.poor) say.push(`<span class="bad">${n.poor} let${n.poor === 1 ? 's' : ''} in the rain</span>`);
  if (n.mending) say.push(`${n.mending} being mended`);
  return h + (say.length ? `<div class="facts">${say.join(' · ')}</div>` : '');
}

export function buildingHTML(sim: Simulation, b: Building): string {
  const fit = b;
  const up = !b.gone && !(b.ruin && !b.work) && b.work?.is !== 'new'; // it can be lived or worked in
  let h = `<div class="insp-head"><h2>${esc(b.name)}</h2><div class="sub">${tradeName(b) || TYPE_LABEL[b.type]}`;
  if (b.gone) h += ' · gone';
  else if (b.work?.is === 'new') h += ' · being built';
  else if (b.ruin && !b.work) h += ' · in ruins';
  else if (b.closed) h += ' · closed';
  else if (b.type === 'house' && !b.residents.length) h += ' · empty';
  else if (b.slots) h += ` · open ${b.open[0]}:00–${b.open[1]}:00`;
  h += '</div></div>';
  if (b.type !== 'park' && b.type !== 'plaza') {
    const age = b.built !== undefined ? Math.max(0, sim.day - b.built) / DAYS_PER_YEAR : -1;
    if (b.gone) h += '<div class="facts">Nothing is left of it. The plot is grass again.</div>';
    else if (b.ruin && !b.work) h += `<div class="facts"><span class="bad">It has fallen in${age >= 0 ? `, ${years(age)} ago` : ''}.</span> Nobody can use it until it is built anew${b.made !== undefined ? ', and what is left goes back to the ground a little every year' : ''}.</div>`;
    else {
      const what = b.work?.is === 'new' ? b.work.to : b.made;
      if (what !== undefined && MADE[what]) h += `<div class="facts">${millText(b) || MADE[what]}</div>`;
      if (up && (b.wear !== undefined || age >= 0)) {
        const w = b.wear ?? 0;
        const state = w > 0.8 ? '<span class="bad">About to fall in.</span>' : w > 0.55 ? '<span class="bad">The roof lets in the rain.</span>' : w > 0.3 ? 'In need of mending.' : w > 0.1 ? 'In good repair.' : 'As good as new.';
        h += `<div class="facts">${age >= 0 ? `Put up ${years(age)} ago. ` : ''}${b.wear !== undefined ? state : ''}</div>`;
      }
    }
    if (b.work) h += siteHTML(sim, b);
  }
  const facts: string[] = [];
  if (b.type === 'house' && !b.gone) {
    if (up) facts.push(`pantry holds <b>${b.food.toFixed(0)}</b> meals`);
    facts.push(b.landlord >= 0 ? `owned by ${plink(sim, b.landlord)}` : 'owned by the town');
    if (b.arrears > 0) facts.push(`<span class="bad">${b.arrears} days behind on rent</span>`);
  }
  if (b.slots && up) {
    facts.push(`${b.employees.length} of ${b.slots} posts filled`);
    facts.push(`daily wage about <b>${coins(b.wage)}</b>`);
    facts.push(isPublic(b) ? `paid from the town treasury (${coins(sim.treasury)})` : `<b>${coins(b.cash)}</b> in the till`);
  }
  if (up && b.slots && fit.tools !== undefined) {
    const n = Math.floor(fit.tools + 1e-6), hands = b.employees.length;
    facts.push(n >= hands ? `tools for everyone${n > hands ? `, and ${n - hands} to spare` : ''}` : `<span class="bad">tools for ${n || 'none'} of ${hands} hands</span>`);
  }
  if (up && fit.carts !== undefined) facts.push(cartsOf(b) ? `${cartsOf(b)} cart${cartsOf(b) === 1 ? '' : 's'}` : 'no cart');
  if (up && boatsOf(b)) facts.push(`${boatsOf(b)} boat${boatsOf(b) === 1 ? '' : 's'}`);
  if (b.site !== undefined && sim.world.buildings[b.site]) facts.push(`its hands are building at ${blink(sim.world.buildings[b.site])}`);
  if (b.type === 'farm' && up) facts.push(`${b.stockFood.toFixed(0)} food in the granary`);
  if (b.type === 'workshop' && up && !millOf(b)) facts.push(`${b.stockGoods.toFixed(0)} goods finished`);
  if (b.type === 'market' && up) {
    facts.push(`${b.stockFood.toFixed(0)} food at <b>${b.priceFood.toFixed(2)}c</b>`);
    facts.push(`${b.stockGoods.toFixed(0)} goods at <b>${b.priceGoods.toFixed(1)}c</b>`);
  }
  if (b.type === 'tavern' && up) facts.push(`${b.stockFood.toFixed(0)} meals in the kitchen at <b>${b.priceFood.toFixed(2)}c</b>`);
  if (facts.length) h += `<div class="facts">${facts.join(' · ')}</div>`;
  h += benchHTML(sim, b);
  if (up) h += stockHTML(sim, b);
  if (b.type === 'house' && !b.gone && !(b.ruin && !b.work)) h += warmthHTML(sim, b);
  const list = (title: string, ids: number[], note?: (p: Person) => string) => {
    if (!ids.length) return '';
    let s = `<h3>${title} <span class="dim">(${ids.length})</span></h3><div class="ties">`;
    for (const id of ids.slice(0, 60)) {
      const p = sim.people[id];
      s += `<div class="tie"><span class="who">${plink(sim, id)}</span><span class="what wide">${note ? esc(note(p)) : ''}</span></div>`;
    }
    return s + '</div>';
  };
  if (millOf(b) && !b.gone && b.landlord >= 0) h += `<div class="facts">Belongs to ${plink(sim, b.landlord)}${b.ownerId >= 0 && b.ownerId !== b.landlord ? `, and ${plink(sim, b.ownerId)} runs it` : ''}.</div>`;
  else if (b.type !== 'house' && !b.gone && b.slots) h += `<div class="facts">Owned by ${b.ownerId >= 0 ? plink(sim, b.ownerId) : isPublic(b) ? 'the town' : 'nobody at present'}.</div>`;
  if (b.type === 'townhall') h += `<h3>The town's roofs</h3>${roofsHTML(sim)}`;
  h += list(b.work?.is === 'new' ? 'Camping here until it is up' : 'Lives here', b.residents, (p) => `${Math.floor(sim.age(p))} · ${occupation(sim, p)}`);
  h += list('Works here', b.employees, (p) => `${p.owner ? 'owner · ' : ''}skill ${Math.round(p.skill * 100)}`);
  h += list(b.work?.go ? 'Here right now' : 'Inside right now', b.occupants, (p) => doing(sim, p).split(' at ')[0]);
  return h;
}

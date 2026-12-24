// The history of the island in prose.
import type { Realm, RealmEvent, War } from './realm.ts';
import { CREED_CAUSE, esc } from './text.ts';

export const townLink = (R: Realm, i: number) => (R.towns[i] ? `<a data-town="${i}">${esc(R.towns[i].townName)}</a>` : 'an empty valley');
function whoLink(R: Realm, e: RealmEvent) {
  if (!e.p) return 'someone';
  const p = R.towns[e.p.w].people[e.p.id];
  return `<a data-w="${e.p.w}" data-p="${e.p.id}">${esc(p.first)} ${esc(p.last)}</a>`;
}
export const EVENT_KIND: Record<string, 'war' | 'ties' | 'land' | 'belief' | 'road' | 'rule' | 'craft'> = {
  war: 'war', battle: 'war', conquest: 'war', peace: 'war', revolt: 'war', freed: 'war', betrayal: 'war',
  quarrel: 'ties', settled: 'ties', revenge: 'ties', alliance: 'ties', alliance_ends: 'ties', aid: 'ties',
  begins: 'land', lean: 'land', bumper: 'land', worn_soil: 'land', settlers: 'land', founded: 'land', ruined: 'land', drought: 'land', flight: 'land', hand: 'land',
  invented: 'craft', forgotten: 'craft', brought: 'craft',
  bridge: 'road', bridge_gone: 'road', creed: 'belief', schism: 'belief', robbed: 'road', seized: 'road', wreck: 'road', regime: 'rule', law: 'rule', exile: 'rule',
};
export function realmText(R: Realm, e: RealmEvent): string {
  const a = townLink(R, e.a);
  const b = e.b !== undefined ? townLink(R, e.b) : '';
  const s = esc(e.s ?? '');
  switch (e.c) {
    case 'begins': return `The record begins: ${e.n} people in ${e.m} towns.`;
    case 'quarrel': return `${a} and ${b} fell out over ${s}.${e.p ? ` The latest to be named was ${whoLink(R, e)}.` : ''}`;
    case 'settled': return `${a} paid ${b} ${e.n}c to settle their quarrel over ${s}.`;
    case 'revenge': { const v = e.q ? R.towns[e.q.w].people[e.q.id] : null; return `${whoLink(R, e)} of ${a} went to ${b} for revenge and ${e.n ? 'killed' : 'beat'} ${v ? `<a data-w="${e.q!.w}" data-p="${v.id}">${esc(v.first)} ${esc(v.last)}</a>` : 'someone'}.`; }
    case 'alliance': return `${a} and ${b} swore an alliance.`;
    case 'alliance_ends': return `The alliance between ${a} and ${b} lapsed.`;
    case 'betrayal': return `${a} refused to come to the aid of its ally ${b}.`;
    case 'aid': return `${a} sent ${e.n} food to hungry ${b}.`;
    case 'war': return `${a} went to war against ${b}, driven by ${s}.`;
    case 'battle': return e.s === 'won' ? `${a} stormed ${b}: ${e.n} attackers and ${e.m} defenders dead.` : `${b} threw back ${a}: ${e.n} attackers and ${e.m} defenders dead.`;
    case 'conquest': return `${b} fell under the rule of ${a}.`;
    case 'peace': return `Peace between ${a} and ${b}: ${s}. The war cost ${e.n} lives.`;
    case 'revolt': return `${a} rose against ${b} and declared itself free.`;
    case 'freed': return `${b} let ${a} go without a fight.`;
    case 'settlers': return `${whoLink(R, e)} led ${e.n} people out of ${a} to found a new town.`;
    case 'founded': return `${a} was founded by ${e.n} settlers from ${b}, led by ${s}.`;
    case 'ruined': return `${a} was abandoned. Its houses stand empty.`;
    case 'lean': return `A poor growing year around ${a}: the fields are giving ${e.n}% less than usual.`;
    case 'bumper': return `A bumper year around ${a}: the fields are giving ${e.n}% more than usual.`;
    case 'worn_soil': return `The fields around ${a} are giving out. Too much has been asked of them for too long.`;
    case 'invented': return `In ${a}, ${whoLink(R, e)} worked out ${s}. Nobody there had done it before.`;
    case 'brought': return `${whoLink(R, e)} brought ${s} to ${a}.`;
    case 'forgotten': return `The last person in ${a} who knew the way of ${s} is gone, and the knowledge with them.`;
    case 'drought': return `Drought across the island. The harvest failed for ${e.n} days.`;
    case 'flight': return `${e.n} people fled ${a} for ${b}.`;
    case 'creed': { const [n, why] = s.split('|'); return `In ${a}, ${whoLink(R, e)} began the ${n} ${CREED_CAUSE[why] ?? ''}.`; }
    case 'schism': return `In ${a}, ${whoLink(R, e)} broke away to found the ${s.split('|')[0]}.`;
    case 'regime': return e.n === 1 ? `${whoLink(R, e)} seized ${a}. It now has ${s[0].toLowerCase() + s.slice(1)}.` : e.n === 2 ? `The people of ${a} rose up and chose a new order: ${s[0].toLowerCase() + s.slice(1)}.` : e.n === 3 ? `Its conquerors gave ${a} a new order: ${s[0].toLowerCase() + s.slice(1)}.` : `${a} settled on a new order: ${s[0].toLowerCase() + s.slice(1)}.`;
    case 'law': return `${a} made a law: ${s}.`;
    case 'exile': return `${whoLink(R, e)}${e.n && e.n > 1 ? ' and family were' : ' was'} driven out of ${a} by law and went to ${b}.`;
    case 'robbed': return `Bandits took ${e.n} ${s} from ${whoLink(R, e)} on the road from ${a} to ${b}.`;
    case 'seized': return `${b} seized a cargo of ${e.n} ${s} belonging to ${whoLink(R, e)} of ${a}.`;
    case 'bridge': return `${a} finished a bridge${b ? ` on the way to ${b}` : ''}.`;
    case 'bridge_gone': return s === 'flood' ? `High water carried off a bridge that ${a} had built.` : `A bridge that ${a} had built fell in. Nobody had looked after it.`;
    case 'wreck': return `A boat from ${a}${b && ` to ${b}`} went down${s && ` with its load of ${s}`}. ${e.n === 1 ? 'The one person' : e.n === 2 ? 'Both' : `All ${e.n}`} aboard drowned.`;
    case 'hand': return `An unseen hand ${s}.`;
    default: return esc(e.c);
  }
}
export const warName = (R: Realm, w: War) => `${R.towns[w.a].townName} against ${R.towns[w.b].townName}`;

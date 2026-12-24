// Turns the simulation's compact records into prose. Nothing here changes the world.
import type { Simulation } from './sim.ts';
import { DAYS_PER_SEASON, DAYS_PER_YEAR, SEASONS, TICKS_PER_DAY, type Entry, type Person } from './types.ts';
import { hash2 } from './rng.ts';
import { GOAL_TEXT, holds } from './psyche.ts';
import { rulerTitle } from './law.ts';
import type { Goal, Memory } from './types.ts';

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function fmtTime(tick: number): string {
  const tod = tick % TICKS_PER_DAY;
  const h = Math.floor(tod / 6);
  const m = (tod % 6) * 10;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
export function fmtDay(day: number): string {
  const y = Math.floor(day / DAYS_PER_YEAR) + 1;
  const d = day % DAYS_PER_YEAR;
  return `${SEASONS[Math.floor(d / DAYS_PER_SEASON)]} ${(d % DAYS_PER_SEASON) + 1}, Year ${y}`;
}
export const fmtDate = (tick: number) => fmtDay(Math.floor(tick / TICKS_PER_DAY));
export const coins = (n: number | undefined) => `${Math.round(n ?? 0)}c`;

/** How a piece of news is put when it is passed on: "...that Ada Reed <phrase>". */
export function newsPhrase(c: string): string {
  switch (c) {
    case 'thief': return 'was caught stealing';
    case 'brawler': return 'got into a brawl';
    case 'generous': return 'gave to someone with nothing';
    case 'evictor': return 'put a household out on the street';
    case 'bankrupt': return 'went bankrupt';
    case 'founder': return 'started a business';
    case 'sacked': return 'sacked a worker';
    case 'shirker': return 'would not lend a hand to neighbours who had helped them build';
    case 'bandit': return 'robbed a merchant on the road';
    default: return 'did something people are talking about';
  }
}
export const CREED_CAUSE: Record<string, string> = {
  loss: 'out of grief', hungry: 'after going hungry', evicted: 'after losing their home', bankrupt: 'after losing everything', battle: 'after what they saw in battle', robbed: 'after being robbed on the road',
  jailed: 'after time in the lock-up', fired: 'after losing their work', undercut: 'after losing their work to another town’s goods', protest_ignored: 'after the council turned them away', hard_year: 'after hard years',
  left_behind: 'after watching everyone else get ahead', burdened: 'after years of paying for others', banished: 'after being driven from their home', raided: 'after raids on their farm', schism: 'by breaking away',
};
const CAUSE: Record<string, string> = { rent: 'rents and evictions', hunger: 'hunger', work: 'the lack of work', debt: 'debt', fairness: 'how the town is run' };

/** Returns HTML. Names become links carrying data-p / data-b for the UI to pick up. */
export function describe(here: Simulation, e: Entry, self?: Person): string {
  // an entry written in another town names people and places of that town
  const sim = e.w !== undefined && here.realm ? here.realm.towns[e.w] : here;
  const P = (id: number | undefined) => {
    if (id === undefined || id < 0 || !sim.people[id]) return 'someone';
    const p = sim.people[id];
    return `<a data-w="${sim.idx}" data-p="${id}">${esc(p.first)} ${esc(p.last)}</a>`;
  };
  const B = (id: number | undefined) => {
    if (id === undefined || id < 0) return 'somewhere';
    const b = sim.world.buildings[id];
    if (self && sim === here && b.id === self.homeId) return 'home';
    return `<a data-w="${sim.idx}" data-b="${id}">${esc(b.name)}</a>`;
  };
  const o = P(e.o);
  const x = P(e.x);
  const b = B(e.b);
  const s = esc(e.s ?? '');
  switch (e.c) {
    // --- daily journal
    case 'sleep': return `Went to sleep at ${b}.`;
    case 'wake': return 'Woke up.';
    case 'work': return `Started work at ${b}.`;
    case 'raise': return `Worked on the house at ${b}.`;
    case 'lent': return `Lent ${o} a hand with their house, and ate at their table.`;
    case 'lent_dry': return `Lent ${o} a hand with their house and was given nothing to eat.`;
    case 'stayed_away': return `Was asked to lend ${o} a hand with their house, and did not go.`;
    case 'school': return `Went to lessons at ${b}.`;
    case 'eat_home': return e.s ? (e.n! < 1 ? 'Shared what little pottage there was.' : 'Ate pottage at home. There was no flour.') : e.n ? 'Shared what little there was at home.' : 'Ate a meal at home.';
    case 'quern': return 'Sat down to the quern.';
    case 'to_mill': return `Took grain to ${b}.`;
    case 'milled': return `Had ${Math.round(e.n ?? 0)} meals of grain ground at ${b}.`;
    case 'flour': return 'Brought the flour home.';
    case 'eat_tavern': return `Ate at ${b} for ${coins(e.m)}.`;
    case 'eat_pack': return 'Ate from their own bag.';
    case 'took_home': return `Took food home from ${b} for the children, for ${coins(e.m)}.`;
    case 'lunch': return e.n ? 'Ate what little there was to pack for work.' : 'Ate a packed lunch at work.';
    case 'lunch_bought': return `Sent out for lunch (${coins(e.m)}).`;
    case 'snack': return 'Ate some of it on the spot.';
    case 'no_food': return 'Looked for something to eat and found nothing.';
    case 'bought': return `Bought ${e.n} food at ${b} for ${coins(e.m)}.`;
    case 'wood': return `Brought in firewood for ${b}.`;
    case 'hay': return `Made hay for the animals at ${b}.`;
    case 'beast_bought': return `Bought ${beast(s)} for ${coins(e.m)}.`;
    case 'beast_sold': return `Sold ${beast(s)} for ${coins(e.m)}.`;
    case 'beast_died': return `Lost ${beast(s)}: it fell ill and died.`;
    case 'slaughtered': return `Killed ${beast(s)} for the meat.`;
    case 'wood_sold': return `Cut firewood for ${b} and was paid ${coins(e.m)}.`;
    case 'wood_bought': return `Paid ${o} ${coins(e.m)} for firewood.`;
    case 'goods': return `Bought something nice at ${b} for ${coins(e.m)}.`;
    case 'shop_fail': return `Left ${b} empty-handed.`;
    case 'drink': return `Had a drink at ${b}.`;
    case 'hangout': return `Spent time at ${b}.`;
    case 'leisure': return `Relaxed at ${b}.`;
    case 'play': return `Played at ${b}.`;
    case 'visit': return `Visited ${o}.`;
    case 'date': return `Went out with ${o} to ${b}.`;
    case 'festival': return `Joined the festival at ${b}.`;
    case 'seekjob': return `Went to ${b} to look for work.`;
    case 'no_job': return 'Found no openings.';
    case 'clinic': return `Went to ${b} feeling unwell.`;
    case 'treated': return `Was treated at ${b}.`;
    case 'paid': return `Was paid ${coins(e.n)}.`;
    case 'underpaid': return `Was only paid ${coins(e.n)}; ${b} is short of money.`;
    case 'helped_out': return `Went to ${o} for help and came away with something for food.`;
    case 'beg': return `Begged at ${b}.`;
    case 'alms': return `${o} gave them ${coins(e.m)} and a crust of bread.`;
    case 'beg_fail': return 'Nobody gave anything.';
    case 'gave': return `Gave ${coins(e.m)} to ${o}, who was begging.`;
    case 'stole': return `Stole ${e.n} food from ${b}.`;
    case 'met': return `Met ${o} for the first time, at ${b}.`;
    case 'chat': return `Chatted with ${o} at ${b}.`;
    case 'family': return `Spent time with ${o}.`;
    case 'deep': return `Had a long, good talk with ${o}.`;
    case 'flirt': return `Flirted with ${o} at ${b}.`;
    case 'argue': return `Argued with ${o} at ${b}.`;
    case 'fight': return `Came to blows with ${o} at ${b}.`;
    case 'gossip': return `Told ${o} what they think of ${x}.`;
    case 'heard': return `Heard ${o}'s opinion of ${x}.`;
    case 'drifted': return `Drifted apart from ${o}.`;
    case 'friend_died': return `Mourned their friend ${o}.`;
    case 'pregnant': return 'Is expecting a child.';
    case 'expecting': return `${o} is expecting their child.`;
    // --- milestones
    case 'founder': return `Was living in ${esc(sim.townName)} when the record began.`;
    case 'born': return e.x !== undefined ? `Born to ${o} and ${x}.` : `Born to ${o}.`;
    case 'arrived': return `Arrived in ${esc(sim.townName)} to start a new life.`;
    case 'school_start': return 'Started school.';
    case 'adult': return 'Came of age.';
    case 'hired': return `Got a job at ${b}.`;
    case 'owner': return `Took charge of ${b}.`;
    case 'founded': return `Founded ${b} with their savings.`;
    case 'fired': return `Was let go from ${b}.`;
    case 'drinking': return 'Was drinking too much, and others had begun to notice.';
    case 'invented': return self ? `Worked out something new: ${e.s}.` : `${o} worked out a new way of working: ${s}.`;
    case 'named_for': return `Was named after ${o}.`;
    case 'sober': return 'Put the drink down.';
    case 'laid_off': return `Lost their job when ${b} closed down.`;
    case 'shut': return `Had to give up ${b}.`;
    case 'service': return `Went to live in the house of ${o}, whom they work for.`;
    case 'lodger': return `Took a bed in the house of ${o}.`;
    case 'moved_in': return `Moved in with ${o}.`;
    case 'quit': return `Left their job at ${b}.`;
    case 'retired': return `Retired from ${b}.`;
    case 'left_job': return `Left ${b}.`;
    case 'friend': return `Became friends with ${o}.`;
    case 'fellout': return `Fell out with ${o}.`;
    case 'rival': return `Came to despise ${o}.`;
    case 'dating': return `Started seeing ${o}.`;
    case 'breakup': return `Broke up with ${o}.`;
    case 'married': return `Married ${o}.`;
    case 'divorced': return `Divorced ${o}.`;
    case 'widowed': return `Lost their partner ${o}.`;
    case 'child': return `Welcomed a child, ${o}.`;
    case 'parent_died': return `Lost their parent ${o}.`;
    case 'child_died': return `Lost their child ${o}.`;
    case 'adopted': return `Was taken in by ${o}.`;
    case 'guardian': return `Took in ${o}.`;
    case 'moved': return `Moved to ${b}.`;
    case 'inherit': return `Inherited ${coins(e.n)} from ${o}.`;
    case 'sick': return `Fell ill with ${s}.`;
    case 'recovered': return `Recovered from ${s}.`;
    case 'starving': return 'Went hungry for days.';
    case 'jailed': return `Was caught stealing at ${b} and locked up.`;
    case 'trait': return `Gained the trait "${s}".`;
    case 'gift': return `Received ${coins(e.n)} from an unseen hand.`;
    // --- the wider world
    case 'merchant': return `Put their savings into a cargo and set out for ${s} for the first time.`;
    case 'caravan': return `Set out for ${s} with a cargo.`;
    case 'on_foot': return `Set out for ${s} with a load on their back. There was no cart to be had.`;
    case 'road_duty': return 'Went out with the neighbours to mend the road, the one day a year that every house owes.';
    case 'bridge_work': return 'Left with a crew to work on a bridge, for a share of the price.';
    case 'sailed': return `Set sail for ${s} with a cargo.`;
    case 'crewed': return `Sailed to ${s} as a paid hand for ${o}.`;
    case 'robbed': return `Was robbed of a whole cargo on the road to ${s}.`;
    case 'seized': return `Had a cargo seized in ${s} because of the war.`;
    case 'marched': return `Marched to war against ${s}.`;
    case 'fought': return `Fought in the battle of ${s}.`;
    case 'war_home': return 'Came home from the war.';
    case 'moved_away': return `Packed up and left for ${s}.`;
    case 'came_from': return `Arrived in ${esc(sim.townName)} from ${s}.`;
    case 'creed_join': return e.o !== undefined ? `Joined the ${s}, won over by ${o}.` : `Joined the ${s}.`;
    case 'creed_switch': return `Turned to the ${s}, leaving their old creed behind.`;
    case 'creed_leave': return `Lost their faith in the ${s}.`;
    case 'creed_found': return `Had a vision and founded the ${s}.`;
    case 'creed_new': { const [n, why] = s.split('|'); return `${o} began the ${n} ${CREED_CAUSE[why] ?? 'after a hard time'}.`; }
    case 'schism': { const [n, old] = s.split('|'); return `${o} led ${e.n ?? 'a few'} others out of the ${old} and founded the ${n}.`; }
    case 'took_power': return `Came to rule the town. (${s})`;
    case 'seized_power': return `Seized power with ${e.n} followers.`;
    case 'new_ruler': return `${o} took office as ${s.toLowerCase()}.`;
    case 'regime': return `The town has a new order: ${s}.`;
    case 'coup': return `${o} seized power with ${e.n} followers${e.x !== undefined ? `, driving out ${x}` : ''}.`;
    case 'law': return `New law, brought by ${o} (${e.n} of ${e.m} for): ${s}.`;
    case 'law_made': return `Brought a law that was passed: ${s}.`;
    case 'law_lost': return `Argued for a law and lost: ${s}.`;
    case 'law_gone': return `Law struck down: ${s}.`;
    case 'avenged': return `Went to ${s} and took revenge for a wrong done to their town.`;
    case 'struck': return `Was attacked by someone from ${s}, over a quarrel between the towns.`;
    case 'banished': return `Was driven out of ${s} by law.`;
    case 'bandit': return `Robbed a merchant of ${s} on the road and got away with ${e.m === undefined ? 'the load' : coins(e.m)}.`;
    case 'bandit_caught': return `${o} was caught after robbing a merchant of ${s}.`;
    case 'raid': return `Slipped over to ${s} by night and came back with ${e.n} food.`;
    case 'raid_seen': return `Stole ${e.n} food from a farm in ${s}, and was seen.`;
    case 'departure_to': return e.n && e.n > 1 ? `${o} and family (${e.n}) left for ${s}.` : `${o} left for ${s}.`;
    case 'arrival_from': return e.n && e.n > 1 ? `${o} arrived from ${s} with a household of ${e.n}.` : `${o} arrived from ${s}.`;
    case 'settlers': return `${o} led ${e.n} people out to found a new town.`;
    case 'outbreak_from': return `Travellers brought ${esc((e.s ?? '').split('|')[0])} from ${esc((e.s ?? '').split('|')[1] ?? 'elsewhere')}.`;
    case 'aid': return `${s} sent ${e.n} food to help the hungry.`;
    case 'war': return `The town is at war with ${s}.`;
    case 'army_out': return `${e.n} soldiers marched out against ${s}.`;
    case 'battle': return e.x ? `The army of ${s} took the town. ${e.n} of its defenders and ${e.m} attackers fell.` : `The town threw back the army of ${s}. ${e.n} defenders and ${e.m} attackers fell.`;
    case 'battle_away': return e.x ? `Word came of victory at ${s}. ${e.n} will not be coming home.` : `Word came of defeat at ${s}. ${e.n} will not be coming home.`;
    case 'conquest': return `The town now answers to ${s}.`;
    case 'revolt': return `The town declared itself free of ${s}.`;
    case 'peace': return `The war with ${s} is over.`;
    case 'evicted': return `Was put out of ${b} by ${o} for unpaid rent.`;
    case 'bought_home': return 'Bought the house they live in.';
    case 'built_house': return `Paid for a new house to let: ${b}.`;
    case 'raised_house': return 'Finished building a house with their own hands.';
    case 'built_home': return 'Moved into a new house, built to order.';
    case 'inherited_business': return `Took over ${b} from ${o}.`;
    case 'inherit_property': return `Inherited ${e.n === 1 ? 'a house' : `${e.n} houses`} from ${o}.`;
    case 'bankrupt': return 'Could not pay their debts and was declared bankrupt.';
    case 'from_parent': return `Was given ${coins(e.m)} by ${o}.`;
    case 'kept': return `Was helped out by ${o} with ${coins(e.m)}.`;
    case 'borrowed': return `Borrowed ${coins(e.m)} from the lenders.`;
    case 'debt_cleared': return 'Paid off the last of their debt.';
    case 'eviction': return `${o} and household were put out of ${b} by ${x}.`;
    case 'protest': return `Joined the protest at ${b}.`;
    case 'heard_news': return `Heard from ${o} that ${x} ${newsPhrase(e.s ?? '')}.`;
    case 'elected': return `Was elected to lead the town with ${e.n} votes.`;
    case 'reelected': return `Was elected again with ${e.n} votes.`;
    case 'lost_election': return `Stood for election and lost to ${o}.`;
    case 'ousted': return 'Was driven from office by the crowd.';
    case 'election': return `${o}, a ${s}, was elected to lead the town by ${e.n} votes to ${e.m} for ${x}.`;
    case 'policy': return `${o}'s council set income tax at ${e.n}% and welfare at ${e.m}c a day.`;
    case 'concession': return `${e.n} protesters filled Market Square and the council gave ground: welfare is now ${e.m}c a day.`;
    case 'protest_ignored': return `${e.n} protesters gathered in Market Square, too few to move the council.`;
    case 'mayor_falls': return `${o} was driven from office.`;
    case 'word_spread': return `Word has gone round that ${o} ${newsPhrase(e.s ?? '')}: ${e.n} people have heard.`;
    case 'lied': return `Told ${x} that ${o} ${newsPhrase(e.s ?? '')}, knowing it was not so.`;
    case 'found_out': return `Was found out spreading a lie about ${o}.`;
    case 'cleared': return self
      ? `The truth came out: they ${/^was /.test(newsPhrase(e.s ?? '')) ? newsPhrase(e.s ?? '').replace(/^was /, 'were never ') : `never ${newsPhrase(e.s ?? '')}`}.${e.x !== undefined ? ` ${x} had made it up.` : ' It was a mix-up.'}`
      : `${o}'s name was cleared. ${e.n} people had believed they ${newsPhrase(e.s ?? '').replace(/^was /, 'were ')}${e.x !== undefined ? `, a story ${x} made up` : ''}.`;
    case 'grudge': return `Decided they would not forgive ${o}.`;
    case 'forgave': return `Let go of their grudge against ${o}.`;
    case 'trust': return `Came to trust ${o} completely.`;
    case 'trust_lost': return `Stopped trusting ${o}.`;
    case 'unfair': return 'Came to believe this town will never be fair to them.';
    case 'faith_back': return 'Began to believe in the town again.';
    case 'content': return 'Decided that life here is good.';
    case 'goal': return `Now wants ${GOAL_TEXT[e.s as Goal] ?? s}.`;
    case 'goal_met': return `Got what they wanted: ${GOAL_TEXT[e.s as Goal] ?? s}.`;
    case 'goal_dropped': return `Gave up on the dream of ${(GOAL_TEXT[e.s as Goal] ?? s).replace(/^to /, '')}.`;
    case 'died': return `Died of ${s}, aged ${e.n}.`;
    case 'left': return `Left ${esc(sim.townName)} for good.`;
    // --- town chronicle
    case 'birth': return `${o} was born to ${x}.`;
    case 'death': return `${o} died of ${s}, aged ${e.n}.`;
    case 'wedding': return `${o} and ${x} were married.`;
    case 'divorce': return `${o} and ${x} divorced.`;
    case 'arrival': return e.n && e.n > 1 ? `${o} arrived with a household of ${e.n}.` : `${o} arrived in town.`;
    case 'departure': return `${o} gave up on the town and left.`;
    case 'theft': return `${o} was caught stealing at ${b}.`;
    case 'brawl': return `${o} and ${x} came to blows at ${b}.`;
    case 'built': return e.o !== undefined ? `${o} had a new house built to let: ${b}.` : `The town built a new house: ${b}.`;
    case 'begun': return e.o !== undefined ? `Work began on a house for ${o}.` : 'The town had work begin on a new house.';
    case 'rebuilt': return e.o !== undefined ? `${o} had ${b} built anew.` : `The town had ${b} built anew.`;
    case 'fell': return e.n ? `${b} is past living in. ${e.n === 1 ? 'The one person' : `The ${e.n} people`} inside had to get out.` : `${b}, long empty, fell in.`;
    case 'raised': return `${o} moved into a house of their own: ${b}.`;
    case 'opened': return `${b} is up and open.`;
    case 'closed': return `${b} closed down.`;
    case 'cart': return `A new cart was finished for ${b}.`;
    case 'boat': return `A new boat was launched for ${b}.`;
    case 'forge': return `A forge was lit at ${b}. From now on there is a smith in town.`;
    case 'pit': return 'People went out to dig ore and smelt iron from it.';
    case 'mill': return self ? `Had a mill put up: ${b}.` : `${o} is having a mill put up: ${b}.`;
    case 'new_business': return `${o} founded ${b}.`;
    case 'outbreak': return e.n ? `An unseen hand loosed ${s} on the town.` : `Cases of ${s} have appeared.`;
    case 'brought': return `${o} brought a new way of working to town: ${s}.`;
    case 'murrain': return 'A murrain is among the cattle.';
    case 'worn_soil': return 'The fields are giving out. They have been worked too hard for too long.';
    case 'forgotten': return `Nobody left in town knows the way of ${s}.`;
    case 'outbreak_end': return `The ${s} has passed: ${e.n} fell ill.`;
    case 'windfall': return `Every adult woke to find ${coins(e.n)} they could not explain.`;
    case 'famine': return `Blight struck the fields and the river road closed. Hard days ahead (${e.n} days).`;
    case 'famine_end': return 'The blight has lifted and the traders are back.';
    default: return esc(e.c);
  }
}
// note: 'founded' is used both for a person founding a business (has b) and the town record (has n)
export function describeChronicle(sim: Simulation, e: Entry): string {
  if (e.c === 'founded') return `The record of ${esc(sim.townName)} begins with ${e.n} souls.`;
  if (e.c === 'trait') return `The trait "${esc(e.s ?? '')}" appeared in ${e.n} people.`;
  if (e.c === 'protest') return `${e.n} people resolved to protest in Market Square over ${CAUSE[e.s ?? ''] ?? 'how the town is run'}.`;
  if (e.c === 'festival') return `The ${SEASONS[e.n ?? 0].toLowerCase()} festival fills Market Square.`;
  return describe(sim, e);
}

/** A memory in a few words, as the person would put it. Returns HTML. */
export function memoryText(sim: Simulation, m: Memory): string {
  const who = m.o < 0 && m.who ? esc(m.who) : m.o >= 0 && sim.people[m.o] ? `<a data-p="${m.o}">${esc(sim.people[m.o].first)} ${esc(sim.people[m.o].last)}</a>` : 'someone';
  switch (m.c) {
    case 'argue': return `A quarrel with ${who}`;
    case 'fight': return `Coming to blows with ${who}`;
    case 'deep': return `A long talk with ${who}`;
    case 'helped': return `${who} helping when they had nothing`;
    case 'hands': return `${who} lending a hand with the house`;
    case 'hired': return 'Being given a job';
    case 'fired': return m.o >= 0 ? `Being let go by ${who}` : 'Being let go';
    case 'underpaid': return 'Wages that came up short';
    case 'saw_theft': return `Seeing ${who} steal`;
    case 'breakup': return `The end of things with ${who}`;
    case 'married': return `Marrying ${who}`;
    case 'child': return `The birth of ${who}`;
    case 'loss': return `Losing ${who}`;
    case 'slandered': return `The lie ${who} told about them`;
    case 'hungry': return 'Going hungry';
    case 'battle': return 'What they saw in battle';
    case 'robbed': return 'Losing a cargo on the road';
    case 'protest_won': return 'The day the council gave way';
    case 'protest_ignored': return 'A protest that changed nothing';
    case 'elected': return 'Coming to power';
    case 'vision': return 'The day it all became clear';
    case 'undercut': return 'Losing work to another town’s goods';
    case 'burdened': return 'Being singled out to pay';
    case 'banished': return 'Being driven from their home town';
    case 'welcomed': return 'Being made welcome in a new town';
    case 'raided': return 'Thieves on their land at night';
    case 'struck': return 'Being beaten by strangers over a quarrel between towns';
    case 'evicted': return `Being put out of their home by ${who}`;
    case 'lost_home': return 'Their house falling to pieces around them';
    case 'bankrupt': return 'Going bankrupt';
    case 'bought_home': return 'Buying their own home';
    case 'jailed': return 'Being locked up';
    case 'no_job': return 'Finding no work';
    case 'festival': return 'A festival night';
    case 'gift': return 'Money from nowhere';
    case 'good_year': return 'A good year';
    case 'hard_year': return 'A hard year';
    case 'left_behind': return 'Falling behind everyone they know';
    default: return esc(m.c);
  }
}

const beast = (s: string) => (s === 'cows' ? 'a cow' : s === 'draught' ? 'an ox' : 'a calf');

const ACT_LABEL: Record<string, [string, string]> = {
  home: ['At home', 'Heading home'],
  sleep: ['Sleeping', 'Heading to bed'],
  eat: ['Eating', 'Going to eat'],
  work: ['Working', 'Walking to work'],
  raise: ['Working on a house', 'Going to work on a house'],
  school: ['At school', 'Walking to school'],
  shop: ['Shopping', 'Going to the market'],
  social: ['Socialising', 'Going out'],
  leisure: ['Relaxing', 'Off to relax'],
  play: ['Playing', 'Running off to play'],
  visit: ['Visiting a friend', 'Going to visit a friend'],
  date: ['On a date', 'Going to meet their partner'],
  seekjob: ['Looking for work', 'Going to look for work'],
  clinic: ['Seeing the doctor', 'Going to the clinic'],
  steal: ['Stealing food', 'Sneaking toward the market'],
  beg: ['Begging', 'Going to beg'],
  festival: ['At the festival', 'Heading to the festival'],
  protest: ['Protesting', 'Marching to the square'],
  jailed: ['Locked up', 'Being taken to the lock-up'],
  wood: ['Felling trees', 'Fetching wood'],
  grind: ['Grinding grain', 'Going to grind grain'],
};

export function activity(sim: Simulation, p: Person): string {
  if (!p.alive) return p.gone === 'left' ? 'Left town' : 'Deceased';
  const a = p.act;
  const b = sim.world.buildings[a.dest];
  const l = ACT_LABEL[a.kind] ?? ['Idle', 'Walking'];
  if (p.away) {
    const j = sim.realm?.parties.find((q) => q.id === p.away), g = sim.realm?.region.gangs.find((q) => q.id === p.away);
    if (g) return g.fund === undefined ? 'Mending the road out of town' : 'Away working on a bridge';
    if (!j || !sim.realm) return 'On the road';
    const to = sim.realm.towns[j.to]?.townName ?? 'the frontier';
    return j.kind === 'army' ? (j.back ? 'Marching home from war' : `Marching on ${to}`) : j.back ? (j.sea ? 'Sailing home' : 'Coming home from a trading journey') : `${j.sea ? 'Sailing' : 'Taking a cargo'} to ${to}`;
  }
  if (!b) return l[0];
  const where = b.id === p.homeId ? 'home' : b.name;
  if (a.kind === 'raise' && p.turn?.hay) return a.arrived ? 'Making hay' : 'Going to make hay';
  if (a.kind === 'wood') return a.arrived ? l[0] : a.load ? `Bringing wood to ${where}` : 'Going out for wood';
  if (a.kind === 'grind' && b.id !== p.homeId) return a.arrived ? `Waiting at ${where} for the flour` : `Taking grain to ${where}`;
  if (a.kind === 'grind' && !a.arrived && a.load) return 'Carrying flour home';
  if (!a.arrived) return `${l[1]} (${where})`;
  if (a.kind === 'home') return 'At home';
  return `${l[0]} at ${where}`;
}

/** A short inner voice, derived from what the person is doing and how they are. */
export function thought(sim: Simulation, p: Person): string {
  if (!p.alive) return '';
  const pick = (arr: string[]) => arr[Math.floor(hash2(p.id, p.act.start) * arr.length)];
  const name = (id: number) => sim.people[id]?.first ?? 'someone';
  const a = p.act;
  const age = sim.age(p);
  if (age < 3) return pick(['...', 'Warm. Sleepy.', 'Hungry!', 'Where did the face go?']);
  if (p.starving) return pick(['I cannot remember my last proper meal.', 'Just a crust. Anything.', 'My hands are shaking.']);
  if (p.sick && p.sick.sev > 0.4) return pick([`This ${p.sick.name} is flattening me.`, 'Everything aches.', 'I should be in bed.']);
  if (p.drinker && (p.id + sim.day) % 3 === 0) return pick(['One more and then home.', 'I can stop whenever I like.', 'It takes the edge off.', 'Nobody needs to know how many.']);
  if (p.moodMod < -0.25) return pick(['It all feels heavy lately.', 'I keep going over it in my head.', 'I just need to get through today.']);
  const partner = p.partnerId >= 0 ? name(p.partnerId) : '';
  // now and then a standing belief surfaces instead of the task at hand
  const drift = hash2(p.id + 7, a.start);
  if (drift < 0.16) {
    const grudge = p.beliefs.find((b) => b.c === 'grudge');
    if (grudge) return pick([`I have not forgotten what ${name(grudge.o)} did.`, `If ${name(grudge.o)} thinks I will let it go, they are wrong.`]);
    if (holds(p, 'unfair')) return pick(['Work hard, and for what? Some people here have it all.', 'This town looks after its own. I am not one of them.', 'Nothing here was ever going to be fair.']);
  } else if (drift < 0.3 && p.goal) {
    const g: Record<Goal, string[]> = {
      family: p.partnerId < 0 ? ['I do not want to grow old alone.', 'Somewhere in this town is the person for me.'] : ['A house full of children. That is all I want.'],
      wealth: ['Every coin saved is a step closer.', 'One day I will not have to count coins.'],
      standing: ['People will know my name here.', 'I want to matter in this town.'],
      craft: ['I can do this better than I did yesterday.', 'There is always more to learn about the work.'],
      belonging: ['A person is nothing without friends.', 'I should see more of people.'],
      peace: ['I want nothing more than a quiet day.', 'Let the others chase things.'],
    };
    return pick(g[p.goal]);
  }
  if (p.away) {
    if (sim.realm?.region.gangs.some((q) => q.id === p.away)) return pick(['Another load of stone, and then another.', 'The carts will have it rutted again by winter.', 'My own work is waiting at home.']);
    const j = sim.realm?.parties.find((q) => q.id === p.away);
    if (j?.sea) return pick(['If the price holds, this pays for the winter.', 'That bank of cloud was not there an hour ago.', 'Nothing but water, and the wind for company.']);
    return j?.kind === 'army' ? pick(['Keep walking. Do not think.', 'I promised I would come back.', 'Everyone sings louder than they need to.']) : pick(['If the price holds, this pays for the winter.', 'Every bend in the road looks like a place for thieves.', 'New faces, new prices.']);
  }
  switch (a.kind) {
    case 'sleep': return a.arrived ? 'zzz' : pick(['Bed. Finally.', 'I can barely keep my eyes open.']);
    case 'eat': return p.hunger < 0.3 ? pick(['Starving. Food, now.', 'I could eat a horse.']) : pick(['Time for a bite.', 'Something warm would be good.']);
    case 'work':
      if (p.owner) return pick(['The books will not balance themselves.', 'If the takings hold, I can raise wages.', 'My name is over the door. It has to go well.']);
      return p.t.consc > 0.6
        ? pick(['A job worth doing is worth doing properly.', 'Head down, get it done.', 'I am getting better at this.'])
        : pick(['Is it closing time yet?', 'Another day, another few coins.', 'My mind is anywhere but here.']);
    case 'raise': return p.turn?.hay ? pick(['Dry by evening, if the weather holds.', 'She will want all of this by spring.']) : p.turn?.for !== undefined ? pick([`${name(p.turn.for)} would do the same for me.`, 'Many hands. It will be up by evening.']) : pick(['A roof before the frost.', 'Another row of thatch.', 'Straw, clay, water. Again.']);
    case 'school': return pick(['When is the break?', 'I think I actually understand this.', 'I hope nobody asks me the answer.']);
    case 'shop': return p.money < 15 ? pick(['Prices again. I have to count every coin.', 'What can I afford today?']) : pick(['The pantry is running low.', 'Bread, and maybe something nice.']);
    case 'social': return p.t.extra > 0.6 ? pick(['Who is about tonight?', 'I need people around me.', 'There is always a story going round.']) : pick(['A quiet corner will do.', 'I should show my face, I suppose.']);
    case 'wood': return a.load ? pick(['This should see us through a few days.', 'Heavier with every step.']) : pick(['It is further every year.', 'We will want more than this before the frost.']);
    case 'grind': return a.dest === p.homeId ? pick(!a.load ? ['Round and round. My arm is falling off.', 'Bread does not make itself.'] : ['Still warm from the stones.', 'I hope the miller took no more than his due.']) : pick(['Always somebody in front of me.', 'You hear everything there is to hear at the mill.']);
    case 'visit': return `I wonder how ${name(a.with)} is doing.`;
    case 'date': return pick([`Time with ${name(a.with)}. Good.`, `I hope ${name(a.with)} is in a good mood.`, `I like who I am around ${name(a.with)}.`]);
    case 'leisure': return pick(['A little time for myself.', 'Nothing to do and nowhere to be.', 'The light is nice at this hour.']);
    case 'play': return pick(['Tag! You are it!', 'Race you to the trees!', 'Five more minutes!']);
    case 'seekjob': return p.daysUnemployed > 20 ? pick(['Somebody must need a pair of hands.', 'How long can I go on like this?']) : pick(['Maybe today there is an opening.', 'I will take any honest work.']);
    case 'clinic': return 'I hope the doctor can do something.';
    case 'steal': return pick(['Nobody will miss a few loaves.', 'I have no choice. I have no choice.', 'Do not look at me.']);
    case 'beg': return pick(['I never thought it would come to this.', 'A coin, a crust, anything.', 'Please.']);
    case 'festival': return pick(['Music, lights, everyone I know!', 'This is the best night of the season.', 'One more dance.']);
    case 'protest': return pick(['Enough is enough.', 'They will hear us today.', 'We are many. Let them see it.']);
    case 'jailed': return pick(['Four walls and time to think.', 'I was hungry. That is all it was.']);
    default:
      if (p.pregnant > 0) return 'Not long now. I wonder who they will be.';
      if (partner && hash2(p.id, a.start) < 0.3) return `I should do something nice for ${partner}.`;
      if (p.jobId < 0 && age >= 16 && age < 65) return pick(['I need to find work.', 'The savings will not last.']);
      if (p.social < 0.3) return 'It has been too quiet lately.';
      if (age > 65) return pick(['The town has changed since I was young.', 'My knees say rain.', 'I have earned a sit-down.']);
      return pick(['A quiet moment at home.', 'Things to do, but not just yet.', 'What shall I make of today?']);
  }
}

export function occupation(sim: Simulation, p: Person): string {
  const age = sim.age(p);
  if (sim.mayor === p.id && p.alive) return `${rulerTitle(sim)} of ${sim.townName}`;
  if (p.jobId >= 0) {
    const b = sim.world.buildings[p.jobId];
    const role: Record<string, string> = {
      farm: 'Farmhand', workshop: 'Craftworker', market: 'Shopkeeper', tavern: 'Tavern hand', school: 'Teacher', clinic: 'Healer', townhall: 'Clerk',
    };
    return `${p.owner ? 'Owner' : role[b.type] ?? 'Worker'} at ${b.name}`;
  }
  if (age < 5) return 'Small child';
  if (age < 16) return 'Pupil';
  if (age >= 65) return 'Retired';
  return 'Out of work';
}

// The panel that shows what a person knows how to do, and the count at the top of the list of what is imposed by hand. Run with: npm test
// The heads are written by hand here. Whether a world ever fills one like them is for the towns' own tests to show.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Realm } from '../src/sim/realm.ts';
import * as lore from '../src/sim/lore.ts';
import { ARTS } from '../src/sim/arts.ts';
import type { Person } from '../src/sim/types.ts';

// the face in the panel is drawn on a canvas, which only a browser has
Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, toDataURL: () => '', getContext: () => ({ putImageData() {} }) }) }, ImageData: class { data; width; height; constructor(d: Uint8ClampedArray, w: number, h: number) { this.data = d; this.width = w; this.height = h; } } });
const { headHTML, personHTML, wordsFrom, WORDS } = await import('../src/ui/inspector.ts');
type Words = Parameters<typeof headHTML>[2] & object;

const town = new Realm({ seed: 'panel', towns: 1, population: 60 }).towns[0];
const grown = town.living.filter((p) => town.age(p) >= 20);
/** The newest idea of the old list that this person knows: the old line of the panel always names it. */
const idea = (p: Person) => ARTS.filter((_, k) => (p.arts >> k) & 1).at(-1)!.name;
const give = (p: Person, head: lore.Head | undefined) => ((p as Person & { head?: lore.Head }).head = head);
// the towns' words for the numbers in a way, as deeds.ts gives them: only the few this test uses
const words: Words = { deed: [], kind: [], need: [], part: [] };
Object.assign(words.deed, { 12: 'buy', 20: 'beg' });
Object.assign(words.kind, { 0: 'nothing', 1: 'bread', 4: 'coin', 18: 'the market', 21: 'the square' });
Object.assign(words.need, { 0: 'hunger', 3: 'fun' });
Object.assign(words.part, { 2: 'in the morning', 4: 'in the evening' });
/** Somebody who has bought bread at the market 14 mornings, as a neighbour told them to. */
const buyer = (p: Person, from: number) => lore.read({
  v: 1, who: p.key, year: 48, deed: [12], what: [1], with: [18], part: [2], ev: [9], share: [0.9], ticks: [3], times: [14], last: [299], from: [from],
  outKind: [1, 4, lore.need(3), 0], outAmt: [3, -2.4, 0.02, 0],
});

test('a person without a head has no such panel, and the line about better ways of working stays', () => {
  const p = grown.find((q) => q.arts)!;
  assert.equal(headHTML(town, p, words), '');
  const h = personHTML(town, p, false);
  assert.ok(!h.includes('What they know how to do'));
  assert.ok(h.includes('knows ') && h.includes(idea(p)), 'the old line names what they know');
});

test('the panel reads out a head made by hand: what, what comes of it, how sure, and from whom', () => {
  const [p, o] = grown;
  give(p, buyer(p, o.key));
  const h = headHTML(town, p, words);
  assert.ok(h.includes('What they know how to do <span class="dim">(1 way)</span>'), h);
  assert.ok(h.includes('<b>buy · bread · the market · in the morning</b>'), h);
  assert.ok(h.includes('for their needs fun +2; in things bread +3, coin −2.4'), h);
  assert.ok(h.includes('comes to something 90 times in 100 and takes 30 minutes'), h);
  assert.ok(h.includes('Sure of it 90 in 100'), h);
  assert.ok(h.includes(`Done 14 times, had it from <a data-p="${o.id}">`), h);
  give(p, undefined);
});

test('in the whole panel of a person the head takes the place of the line about better ways of working', () => {
  const p = grown.find((q) => q.arts)!;
  const before = personHTML(town, p, false);
  give(p, buyer(p, lore.NOBODY));
  Object.assign(WORDS, words);
  const h = personHTML(town, p, false);
  assert.ok(h.includes('What they know how to do'), 'the panel is there');
  assert.ok(h.includes('found it themselves'));
  assert.ok(before.includes(idea(p)) && !h.includes(idea(p)), 'the old line is gone');
  assert.ok(h.indexOf('What they know how to do') < h.indexOf('<h3>Character</h3>'), 'it stands with the facts about them');
  give(p, undefined);
  wordsFrom(undefined);
});

test('two people of one trade show different lists when their heads differ', () => {
  const [a, b] = grown.filter((p) => p.jobId >= 0 && town.world.buildings[p.jobId].type === 'farm');
  assert.ok(a && b && a.jobId >= 0, 'two farm hands of one town');
  give(a, buyer(a, lore.NOBODY));
  give(b, lore.read({ v: 1, who: b.key, year: 48, deed: [12, 20], what: [1, 4], with: [18, 21], part: [2, 4], ev: [2, 0.3], share: [0.5, 1], ticks: [4, 12], times: [3, 0], last: [100, -1], from: [lore.NOBODY, a.key], odd: [0, 1], outKind: [1, 4, 0, 0, 4, lore.need(0), 0, 0], outAmt: [3, -2.9, 0, 0, 5, 0.3, 0, 0] }));
  const ha = headHTML(town, a, words), hb = headHTML(town, b, words);
  assert.notEqual(ha, hb);
  assert.ok(hb.includes('(2 ways)'));
  assert.ok(hb.indexOf('buy ·') < hb.indexOf('beg ·'), 'what they have done most stands first');
  assert.ok(hb.includes(`Never done it, had it from <a data-p="${a.id}">`) && hb.includes('and it once surprised them'), hb);
  assert.ok(hb.includes('for their needs hunger +30; in things coin +5'), hb);
  assert.ok(hb.includes('takes 2.0 hours'), hb);
  // what would show as nought is left out
  give(a, lore.read({ v: 1, who: a.key, year: 48, deed: [12], what: [1], with: [18], part: [2], ev: [1], share: [1], ticks: [3], times: [1], outKind: [1, 4, lore.need(3), lore.need(0)], outAmt: [1, 0.001, 0.0002, 0.2] }));
  assert.ok(headHTML(town, a, words).includes('for their needs hunger +20; in things bread +1,'), headHTML(town, a, words));
  give(a, undefined); give(b, undefined);
});

test('where the towns give no words the numbers are shown, and an empty head says so', () => {
  const p = grown[0];
  give(p, buyer(p, 123456789));
  const h = headHTML(town, p, { deed: [], kind: [], need: [], part: [] });
  assert.ok(h.includes('<b>deed 12 · thing 1 · thing 18 · part 2 of the day</b>'), h);
  assert.ok(h.includes('need 3 +2') && h.includes('had it from somebody who never lived in this town'), h);
  give(p, lore.born(p.key, 8, 48));
  assert.ok(headHTML(town, p, words).includes('Knows no way of doing anything yet.'));
  assert.ok(headHTML(town, p, { ...words, chooser: () => true }).includes('Chooses what to do next by this list.'));
  assert.ok(headHTML(town, p, { ...words, chooser: () => false }).includes('Follows the old rules'));
  give(p, undefined);
});

test('wordsFrom takes the names that deeds.ts exports, and nothing from a tree without that file', () => {
  wordsFrom({ DEED_NAME: ['eat'], KIND_NAME: ['nothing'], NEED_NAME: ['hunger'], PART_NAME: ['in the small hours'], chooser: () => true });
  assert.deepEqual([WORDS.deed[0], WORDS.kind[0], WORDS.need[0], WORDS.part[0], typeof WORDS.chooser], ['eat', 'nothing', 'hunger', 'in the small hours', 'function']);
  wordsFrom(undefined);
  assert.deepEqual([WORDS.deed.length, WORDS.chooser], [0, undefined]);
});

test('the list of what is imposed by hand has its count at the top, and a row for each of the 44 gifts of the first morning', () => {
  const page = readFileSync(new URL('../docs/by-hand.md', import.meta.url), 'utf8').split(/\r?\n/);
  // a row is a line of a table that has a column Where, with a letter and a number in its first cell
  let table = false;
  const rows = page.filter((l) => { if (!l.startsWith('|')) table = false; else if (l.includes('| Where |')) table = true; return table && /^\| \(?[A-Z]\d+\)? \|/.test(l); });
  const ids = rows.map((l) => /^\| (\(?)([A-Z]\d+)\)? \|/.exec(l)!);
  const counted = ids.filter((m) => !m[1]).map((m) => m[2]), all = ids.map((m) => m[2]);
  assert.equal(new Set(all).size, all.length, 'no number stands twice');
  const top = /^\*\*([\d,]+) things are written by hand in this world, and ([\d,]+) numbers/.exec(page[2]);
  assert.ok(top, 'the third line of the page is the count');
  assert.equal(Number(top[1].replace(/,/g, '')), counted.length, 'the count is the number of rows that are not in brackets');
  for (let i = 1; i <= 44; i++) assert.ok(all.includes(`G${i}`), `G${i}`);
  for (const part of ['Part one.', 'Part two.', 'Part three.', 'Part four.', 'Part five.']) assert.ok(page.some((l) => l.startsWith(`## ${part}`)), part);
  // every row says where it stands and how many numbers are typed there
  for (const l of rows) assert.match(l, /\| \d+ \|/, l.slice(0, 40));
});

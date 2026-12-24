# The head: the names of src/sim/lore.ts as published on the first morning

Every person carries one list of things they know how to do, called ways, and of what they believe comes of each. This page fixes the names, the argument shapes and the layout of that list, so that the towns, the band script and the panel can be written against it while the bodies are still being built.

The file is `src/sim/lore.ts` on branch `dyn-head`, commit `9bbe6e2`, in the copy `w/dyn-head`. The other copies share its repository, so this command, run in the root of your own copy, puts the published file there:

```
git show 9bbe6e2:src/sim/lore.ts > src/sim/lore.ts
```

The file stays ignored in your copy, so you do not commit it. It imports only `./rng.ts`, and `npx tsc --noEmit` is clean with it.

## Read this first

Import the whole file under one name.

```ts
import * as lore from './lore.ts';
```

Three of its names exist elsewhere in the project with another meaning. `culture.ts` exports a `learn`, `herds.ts` a `drive` and `polity.ts` a `tell`. `ways.ts` is about roads and has nothing to do with these ways. `Person` already has a field `h`, so the examples below keep the head in `p.head`.

Every function takes the head first, then the dice if it throws any, then the day if it needs one, then the rest. Several arguments in a row are plain numbers, so the compiler does not notice a day and a way that have changed places.

The head knows nothing of the simulation. The caller hands over plain numbers:

- A deed, a kind of stuff and a role are whole numbers from 0 that the caller gives out itself. The head compares them and never looks inside. A role is my home, my job, those in my care, anybody, or the nearest place of a kind. In this round a slot never holds the id of one building or one person.
- A need is a number j from 0, in the order of the caller's levels and weights. Where a kind is expected, write a need as `lore.need(j)`, which is below 0.
- A way is one number for five things, from `intern`. Numbers are given in the order of first use and differ from run to run. Nothing may depend on their size, and a saved head holds the five things.
- `who` is a person's key for life, a whole number from 0 to 2,147,483,647. In the towns that is `p.key`.
- `day` is the caller's count of days and `year` the days in its year, which is 48 in the towns and in the old band. Days never run backwards for one head.
- Ticks are the caller's smallest step of time and may be a fraction.
- A level runs from 0 to 1, and 1 is fully met. Everything that is weighed is in the unit of `drive`, a weight times a lack squared.

These work today: `intern`, `way`, `dice`, `need`, `drive`, `born`, a head's `toJSON`, `read`, `at`, `atKind`, `holds` and `list`. A head can be made, written by hand, saved, read back and listed now. Every other body is empty. It changes nothing and returns the neutral value named below, so code written against it compiles and runs before the head is built. Each empty body carries the word EMPTY.

## The fourteen names the plan fixes

- `intern(deed: number, what: number, wth: number, part: number, set?: readonly number[] | null): number`
  Gives the number of the way made of these five things. The same five things give the same number to everybody in this process. It works today.
- `born(who: number, needs: number, year: number, props = 0): Head`
  Makes a head that knows nothing, from the person's key for life, the count of needs, the days in a year and the count of properties of a kind of stuff. It works today.
- `drive(levels: Levels, weights: Levels): number`
  Returns how badly off somebody is, the sum over the needs of weight times (1 - level) squared. It takes no head and works today.
- `choose(h: Head, dice: Dice, day: number, part: number, levels: Levels, weights: Levels, can?: (way: number) => boolean): number`
  Returns the number of the way to begin now, or -1 when the person knows none that can be begun in this part of the day. It reckons at most 14 known ways and asks `can(way)` for the facts. It is empty today and returns -1.
- `learn(h: Head, day: number, way: number, out: Outcome, levels: Levels | null, weights: Levels | null): boolean`
  Records that the person did a way and what came of it, and puts the way into the head if it is new. It returns true when the result surprised them. It is empty today and returns false.
- `see(h: Head, day: number, way: number, out: Outcome, levels: Levels | null, weights: Levels | null, who: number): boolean`
  Records that the person saw somebody else finish a way. It takes the arguments of `learn` and then the doer's key, and counts as half a doing. It is empty today and returns false.
- `hear(h: Head, day: number, teller: Head, way: number): boolean`
  Records that the teller told the person this way, and pools the teller's belief at 0.3 of a doing. It returns true when what was told surprised the hearer. It is empty today and returns false.
- `tell(h: Head, dice: Dice, chance: number, child: boolean): number`
  Returns the number of the one way the person tells, or -1 when they tell nothing. The chance is three times as large when `child` says the hearer is a child in the teller's care. It is empty today and returns -1.
- `vary(h: Head, dice: Dice, day: number, how: Vary): number`
  Tries something new, which is a known way with one slot or one setting changed, puts it into the head and returns its number. It returns -1 when no try is made or nothing new can be made. It is empty today and returns -1.
- `keep(h: Head, kind: number, props: ArrayLike<number> | null, serves: ArrayLike<number>, always = false): number`
  Decides whether a made thing is kept. It returns -1 when it is not, and otherwise one bit for each need the thing was taken into use for, which is 0 for a thing kept only because it is odd. It is empty today and returns -1.
- `raise(child: Head, dice: Dice, day: number, a: Head, b: Head | null, chance: number, only?: (way: number) => boolean): number`
  Lets a child take each way its carers know with the given chance and returns how many it took. `b` is null for one carer, and `only` says which ways are taught at all. It is empty today and returns 0.
- `keepBy(h: Head, kind: number): number`
  Returns how many days' use of a kind of stuff the person wants to have by them. It belongs to stage 4 and nobody calls it in this round. It is empty today and returns 1.
- `read(saved: Partial<Saved> | Head): Head`
  Takes a head back from a saved world. It accepts what JSON made of a head, a head that is already a head, and an object written by hand with only some of the lists. It works today.
- `HEAD`
  The object with the 16 guessed numbers of the rules, each marked GUESS. `HEAD.tries` and `HEAD.heed` are the two strengths to halve and double, and a script may set them before a run.

## Names added because a caller needs them

- `dice(seed: number | string): Dice`
  Makes the dice of one town or one band, the same dice for the same word or number. Their whole state is the one number `state`, which a saved world keeps and sets again. It works today.
- `way(id: number): Way`
  Returns the five things behind a way's number as one shared, frozen record with the fields `id`, `deed`, `what`, `with`, `part` and `set`. It works today.
- `need(j: number): number`
  Writes need j as a kind for the lists of what came of a way, so `need(0)` is -1. The same call turns it back, and a kind below 0 is always a need. It works today.
- `list(h: Head, levels?: Levels | null, weights?: Levels | null): Row[]`
  Returns one new `Row` for each way the person knows, with what they believe of it, how sure they are and whom they had it from. This is the call for the panel and for measuring, and it works today.
- `pays(h: Head, out: Outcome, levels?: Levels | null, weights?: Levels | null): number`
  Returns what an outcome is worth to this person as one number, which is the sum of `choose` without the dice. It takes a real `Outcome` or a `Row`, so one yardstick measures what a doing brought and what a way is believed to bring. It is empty today and returns 0.
- `setWorth(h: Head, kind: number, worth: number): void`
  Sets what one unit of a thing held is worth to this person by the caller's own account, for what pays later, such as a place at work. `learn` leaves such a worth alone. It is empty today.
- `at(h: Head, way: number): number`
  Returns the place of a way in the lists of this head, or -1 when the person does not know it. It works today.
- `atKind(h: Head, kind: number): number`
  Returns the place of a kind of stuff in the lists of this head, or -1 when the person never had to do with it. It works today.
- `holds(h: Head, kind: number): boolean`
  Says whether `keep` has taken this kind of stuff, which means the person has it by them or in use. It works today.
- `head.toJSON(): Saved`
  Gives what a saved world holds of a head. `JSON.stringify` calls it by itself, so a person with a head is saved without further code. It works today.

## Types and constants

- `Head`
  The class of one person's head, with the lists in the table below. Make one with `born` or `read`, never with `new`.
- `Way`
  The record of five things that `way` returns. `with` is a reserved word, so write `way(w).with` after a dot and rename it when you take the record apart, as in `{ with: where }`.
- `Outcome`
  What came of one doing, filled in by the caller: `came` is 1 or 0, `ticks` is the time it took, and `kinds` and `amounts` are two lists in step. One object can be used again and again.
- `Row`
  One line of `list`. It has the shape of an `Outcome` with the believed values, and adds `way`, `deed`, `what`, `with`, `part`, `set`, `evidence`, `sure`, `spread`, `last`, `times`, `from`, `odd` and `pays`.
- `Vary`
  How `vary` is to try something new. `rate` and `options(way, slot)` are needed, and `props`, `levels`, `weights` and `step` are optional.
- `Saved`
  A head as a saved world holds it, in plain lists of numbers. It carries `v: 1` and the five things of every way in place of the way's number.
- `Dice` and `Levels`
  `Dice` is the `RNG` of `rng.ts`. `Levels` is any list of numbers with one number a need, used for levels and for weights.
- `OUT`
  The number 4. A belief holds what came of a way in at most four kinds, and the lists `outKind` and `outAmt` have four places a way.
- `NOBODY`
  The number -1 in `from`. The person found the way themselves.
- `SLOT`
  The numbers `deed: 0`, `what: 1`, `with: 2` and `part: 3`, with which `vary` asks for the options of a slot.

## The lists in a head

A head is lists of numbers side by side. Place i of every list in a group is about the same way, the same kind of stuff, the same need or the same property. Only the first places count, as many as the count says, and the rest is room. Callers read the lists freely and only `lore.ts` writes them.

| Group | Count | Lists |
| --- | --- | --- |
| One place a way | `h.nWays` | `way`, `ev`, `share`, `ticks`, `spread`, `last`, `times`, `from`, `odd` |
| Four places a way | `h.nWays` | `outKind`, `outAmt`. Way i has places `i * OUT` to `i * OUT + 3`, and a place whose amount is 0 is empty |
| One place a kind of stuff | `h.nKinds` | `kind`, `worth`, `given`, `lack`, `worst`, `wantDay` |
| What `keep` took | `h.nThings` | `things` |
| One place a need | `h.nNeeds` | `relief`, `best`, `tool` |
| One place a property | `h.nProps` | `top` |
| Single numbers | | `who`, `year`, `day`, `time` |

`ev` is the weight of evidence, `share` the share of tries that came to anything, `spread` how much results varied, `last` the day of the last doing of their own, `times` how often they did it, `from` whom they had it from and `odd` whether it once surprised them. `worth` is what a unit of a kind is worth to the person and `given` marks a worth that `setWorth` set. `lack` and `worst` are for stage 4. `relief` is the relief they are used to for a need, `best` and `tool` are what they use for it, and `top` is the furthest they have seen of a property. `time` is what a tick of their time usually brings. A way takes 65 bytes and a kind of stuff 21.

A saved head has the same lists cut to what counts, under the same names. In place of `way` it has `deed`, `what`, `with`, `part` and, when a known way has settings, `set`. Run every loaded person through `read`.

## The numbers set by hand

All 16 numbers in `HEAD` are guesses.

| Name | Value | What it sets |
| --- | --- | --- |
| `look` | 12 | How many of the ways believed best a choice looks at |
| `stray` | 2 | How many more it draws at random |
| `power` | 2 | The power of (1 - level) in `drive` |
| `least` | 0.05 | The least by which one doing moves a belief |
| `half` | 2 | The years in which evidence loses half its weight |
| `odd` | 2 | The roots of the spread beyond which a result marks a way as odd |
| `told` | 0.3 | What being told counts for, as a share of a doing |
| `seen` | 0.5 | What seeing counts for, as a share of a doing |
| `tellOdd` | 3 | How many times likelier an odd way is told |
| `tellChild` | 3 | How many times likelier a telling is to a child in one's care |
| `start` | 0.5 | The share of its parent's belief that a new way starts with |
| `fresh` | 0.1 | The evidence a new way starts with |
| `better` | 0.03 | By what share a made thing must serve a need better to be kept |
| `beyond` | 0.05 | By what share a property must pass the furthest seen to count as odd |
| `tries` | 1 | Strength. How often people try something new |
| `heed` | 1 | Strength. How much a telling counts |

`OUT`, which is 4, is a seventeenth number set by hand. It stands outside `HEAD` because the layout depends on it, and nobody may change it while a head exists. The head's brief does not name `power`, `fresh` or `beyond`. `power` is the square in the plan's formula, `fresh` is a figure for "almost no evidence", and `beyond` is the 5% of the old band. The rules hold further hand-set numbers inside their formulas: the 1 in 1 / (evidence + 1) and in spread / (evidence + 1), a doing that counts 1, and a day of want that counts once. `keepBy` has no number yet, and whatever its reckoning needs goes into `HEAD` as a guess.

## Worked examples

The compiler has checked all three against the published file, in `tmp-names/examples.ts`. Names in capitals and helpers such as `partOf`, `levelsOf` and `kindOf` are the caller's own.

### A town person finishing an act

```ts
const dice = lore.dice(`${sim.seedText}/lore`);          // one for the town; save dice.state, set it again after loading
const OUT: lore.Outcome = { came: 1, ticks: 0, kinds: [], amounts: [] };   // one scratch object, used again and again

// She has just bought bread. When she began, the town noted her levels (before) and the tick (began).
const h = (p.head ??= lore.born(p.key, 8, DAYS_PER_YEAR));                           // 8 needs, 48 days a year, no properties
const w = lore.intern(DEED.buy, STUFF.bread, ROLE.nearestMarket, partOf(began));     // the same number for everybody
OUT.came = 1; OUT.ticks = sim.tick - began; OUT.kinds.length = OUT.amounts.length = 0;
OUT.kinds.push(STUFF.bread, STUFF.coin, lore.need(NEED.fun));
OUT.amounts.push(3, -2.4, 0.02);                         // stuff in units with a minus for what went in, a need as the rise of its level
lore.learn(h, sim.day, w, OUT, before, WEIGHTS);         // true if it surprised her
for (const q of others) if (q.head && dice.chance(0.05)) lore.see(q.head, sim.day, w, OUT, levelsOf(sim, q), weightsOf(sim, q), p.key);
LORE.hook?.(p, w, OUT);

// What next, for somebody who chooses by the head.
const next = lore.choose(h, dice, sim.day, partOf(sim.tick), levelsOf(sim, p), weightsOf(sim, p), (x) => canBegin(sim, p, lore.way(x)));
if (next >= 0) { const { deed, what, with: where } = lore.way(next); DEEDS[deed].begin(sim, p, what, where); }

// Elsewhere: talk, something new once a day, a place at work, loading.
const t = lore.tell(a.head, dice, LORE.tell, inCareOf(a, b)); if (t >= 0) lore.hear(b.head, sim.day, a.head, t);
lore.vary(h, dice, sim.day, { rate: LORE.vary, levels: levelsOf(sim, p), weights: weightsOf(sim, p),
  options: (x, slot) => (x < 0 ? null : slot === lore.SLOT.with ? placesFor(lore.way(x).deed) : slot === lore.SLOT.part ? SIX_PARTS : null) });
lore.setWorth(h, STUFF.place, worthOfAPlace);
if (p.head) p.head = lore.read(p.head);                  // after loading; JSON.stringify writes a head by itself
```

### A band member trying a deed on two things

```ts
// At birth: what lies about is kept whatever it does.
const h = lore.born(id, 6, 48, MARK.length);             // 6 needs, 48 days a year, as many properties as the script counts
for (const t of wild) lore.keep(h, kindOf(t), propsOf(kindOf(t)), servesOf(h, t), true);

// One member, one day: a deed on two things. With the switch old: const w = lore.intern(deed, kindOf(a), kindOf(t), 0).
const w = lore.vary(h, dice, day, {
  rate: 0.02 * how.rate,
  options: (_parent, slot) => (slot === lore.SLOT.deed ? ALL_DEEDS : slot === lore.SLOT.part ? null : h.things.subarray(0, h.nThings)),
  props: how.likeness ? propsOf : null,                                              // switch: likeness off
  levels: how.need ? needsOf(h) : null, weights: how.need ? WEIGHTS6 : null,         // switch: need off
});
if (w >= 0) {
  const { deed, what, with: tool } = lore.way(w);
  const x = make(DEED_NAMES[deed], THINGS[what], THINGS[tool]);                      // what nature answers
  const use = x ? lore.keep(h, kindOf(x), propsOf(kindOf(x)), servesOf(h, x)) : -1;   // -1 not kept, else one bit a need
  OUT.came = use >= 0 ? 1 : 0; OUT.ticks = x ? x.hours : 1; OUT.kinds.length = OUT.amounts.length = 0;
  if (x && use >= 0) { OUT.kinds.push(kindOf(x), what); OUT.amounts.push(1, -1); }
  lore.learn(h, day, w, OUT, null, null);                                             // 'tried, no good' stays in the head too
}

// Showing, working beside somebody, bringing up a child.
const t = lore.tell(o, dice, 1, false); if (t >= 0) lore.hear(h, day, o, t);
lore.see(h, day, w, OUT, null, null, o.who);
lore.raise(child, dice, day, carerA, carerB, 0.8, how.useful ? inUse : undefined);
const has = lore.holds(h, 0), knows = lore.at(h, w) >= 0;   // does this member have thing 0 by them; do they know way w
```

`h.best[j]` and `h.tool[j]` are what the member uses for need j, `h.top` is the furthest they have seen of each property, and `h.things` is what they have by them. The old search needs exactly these.

### The panel listing a head

```ts
const rows = lore.list(p.head, levelsOf(sim, p), weightsOf(sim, p)).sort((a, b) => b.times - a.times);
for (const r of rows) {
  const brings = r.kinds.map((k, j) => `${k < 0 ? NEED_NAME[lore.need(k)] : STUFF_NAME[k]} ${r.amounts[j] > 0 ? '+' : ''}${r.amounts[j].toFixed(2)}`).join(', ');
  const whom = r.from === lore.NOBODY ? 'found it themselves' : `had it from ${nameOf(r.from)}`;
  line(`${DEED_NAME[r.deed]} ${NAME[r.what]}, ${NAME[r.with]}, ${PART_NAME[r.part]}: ${brings}. Comes to something ${Math.round(100 * r.came)} times in 100, takes ${Math.round(r.ticks)} ticks. Sure: ${Math.round(100 * r.sure)} in 100. They ${whom}${r.odd ? ', and it once surprised them' : ''}.`);
}

// A head made by hand for a test, before learn() is there. A list left out counts as empty or as zeros.
const made = lore.read({ v: 1, who: 41, year: 48, deed: [DEED.buy], what: [STUFF.bread], with: [ROLE.nearestMarket], part: [2],
  ev: [9], share: [0.9], ticks: [3], times: [14], last: [299], outKind: [STUFF.bread, STUFF.coin, 0, 0], outAmt: [3, -2.4, 0, 0] });

// Measuring: one yardstick for what a doing brought and for what a way is believed to bring.
LORE.hook = (q, w, out) => { if (q.head) tally(lore.way(w), lore.pays(q.head, out), out.ticks); };
for (const r of lore.list(made)) believed(lore.way(r.way), r.pays, r.ticks);
lore.HEAD.tries *= 2;                                    // a strength doubled, before the run
```

Way numbers differ from run to run. A script that adds up results over several runs counts by the five things of a way and not by its number.

## Readings taken where the briefs left a choice

Each of these is a decision made while publishing. Whoever builds the bodies may find one wrong, and then the change goes under the last heading.

- The sum of choosing is share × (fall + stuff) − ticks × time + doubt. The share multiplies the stuff as well as the fall, and the time is lost whether or not the try comes to anything.
- A try that came to nothing moves only the share and the ticks. Its amounts are not looked at, so stuff lost in a failed try is not counted.
- An outcome may name more than four kinds. The belief keeps the four that have weighed most.
- Telling draws a way by how often the teller has done it. A way the teller has only heard of is not told on.
- "Three times likelier to a child in one's care" is put on the chance that a telling happens, which the caller passes.
- The parent of a new way is drawn evenly among the known ways, and by need when levels are given. The brief does not say how.
- `vary` multiplies the caller's rate by how far the best known way falls short, when levels are given. That is the rule of the town's brief, and it now holds for a band with the switch for need on as well.
- A day of want is counted through `learn`, for a way whose second slot is a kind of stuff the person has had to do with. A deed that cannot even be begun because the shelf is known to be empty leaves no trace, and stage 4 will need a call for that.
- A made thing that a band member does not keep is reported with `came` 0 in the example. That is a suggestion to the band script and no rule of the head.
- A way takes 65 bytes and not the brief's 40, because the four kinds of an outcome take 8 bytes each. A kind needs four bytes, since the experiment may number more than 32,767 things.
- The plan fixes 14 names and the file exports 10 more functions and methods, with their types and three constants. Each is listed above with the caller that needs it.

## Changes since publishing

### 24 December: the bodies are written (branch `dyn-head`)

Every body is written and tested. No published name and no argument shape has changed. Fetch the file again with

```
git show dyn-head:src/sim/lore.ts > src/sim/lore.ts
```

Added, and nothing taken away:

- `HEAD.hold`, 0.01, a guess that only `keepBy` uses. `HEAD` now has 17 numbers.
- In a head, saved with it: the number `spent` and the lists `asked` and `vain`, one place a kind of stuff. A head written by hand may leave them out.
- In a head, not saved and found again by `read`: the lists `part`, `next`, `outAt` and `outN` and the short lists `parts`, `firsts` and `lasts`. They only make choosing faster. A way now takes 90 bytes and a kind of stuff 26.

Three numbers stand in the file outside `HEAD` because they are about reckoning and not about people: no throw is made for a way that only a throw beyond 6 could make the largest, a difference below a millionth of the sums is rounding and no surprise, and a setting is written with six digits.

#### What every caller has to know

- A kind of stuff has a worth only once the person knows a way that uses some of it up. A unit is worth what the rest of such a way brings, time taken off, for each unit that goes in: a loaf the hunger that eating takes away, a coin what is got for it. Stuff that only ever comes in is worth nothing to the head, and nobody who chooses by the head will fetch it. In the towns that is wood and flour if the house burns and bakes them by a daily rule. Give such stuff a worth with `setWorth`, or hand `learn` a way whose outcome shows it going in.
- That worth is reckoned from beliefs on the first call of every day, and not learned use by use. Learned use by use it could go wrong for good: of six lone people one came to hold coin dearer than the bread it buys, never bought again and starved with 539 coins. So a change takes a day for each step from bread to coin to work.
- The head has no measure of enough. A loaf is worth the same whether one is by or a thousand. Where nothing sets a limit, somebody who chooses by the head hoards and gives up sleep for it: a lone person with no limits ended 116 days with 1,300 loaves and worked 17 hours a day. With a job that has hours and a pantry that counts as full at six loaves, six of six slept 8 hours and were never without food. In the first round the old rules still say how much is bought and when work is, and that alone keeps this from showing. Stage 4 takes those rules away and has to mend this first.
- A worth given with `setWorth` is left out of what a tick of the person's time brings, because it pays later.
- A belief holds four kinds. The towns hand over up to seven needs and five kinds of stuff for one act, and the belief keeps the four that weigh most. A kind whose worth is still unknown weighs nothing and comes in only later.
- `odd` marks nearly every way that is done often. A result two spreads from the belief comes about one time in twenty, and the mark is for good. So the mark tells little, and telling by it changes little. This follows from the rule as the brief gives it. It is reported and not changed.
- A list left out of a head written by hand counts as zeros, except that `from`, `last`, `tool` and `wantDay` then say nobody and never.

#### Readings taken while building

- The amounts of a belief are the mean of the tries that came to anything. They move by 1 / (evidence × share + 1), because a try that came to nothing says nothing of them. Otherwise a way that failed at first would be believed to bring too little for good.
- What a tick of time brings is what the person's own doings brought, over the ticks they took, with each doing taking a twentieth off the weight of all before it. The sum of choosing sets it against every way, so a way has to bring more than the same ticks bring anyway.
- A way new to somebody was believed to bring nothing. So its first result sets the spread to the square of what it was worth, and a new way that came out near the usual is hardly doubted.
- A way cannot surprise while no more than one doing's worth of evidence is behind it, since one result says nothing of how much results vary.
- Doubt is a normal throw. A way that never varied is not doubted.
- Somebody who knows no more than 14 ways for a part of the day weighs all of them.
- A seeing or a telling moves a belief by at least its share of the least: 0.05 × 0.5 and 0.05 × 0.3.
- `hear` sets what was told against what the hearer believed at the relief the hearer is used to, since it is handed no levels. The hearer takes the teller's worth for stuff the hearer holds no worth for, also where the hearer has met the stuff and never used it.
- A day of want is counted only for a way that is believed to bring the stuff in its second slot, so roles and kinds of stuff may share numbers. A day on which they got it after all counts as got.
- `raise` makes one throw for each way that either carer knows. The child takes the carers' mean of what stuff, time and relief are worth where it holds nothing of its own.
- `keepBy` is 1 + ln(worst / (HEAD.hold × worth)) / ln(1 / share of days of want), and never more than a year. It takes a unit for a day's use. Stage 4 has to mend that and `HEAD.hold`.

#### Trying something new, which is not as published

`vary` calls 14 known ways to mind, as many as a choice weighs, and for each one slot to change. Of all the options for those slots it takes the one with the largest belief plus doubt, by the rule of `choose`. The belief is the chance that the new way comes to anything: the share of tries that came to anything among the known ways of the same deed, each weighed by its evidence and by how alike its things are. So things like what the deed did nothing to are tried less, and not only things like what it did something to more. An option like nothing they have tried counts as their tries in general.

The ways that come to mind are drawn evenly, and with levels by what they would bring now. One way and one slot drawn evenly gave almost the same share of failed tries as a blind search, 95.6 against 96.2 in a hundred in two small bands, because most ways that come to mind have nothing promising next to them.

- With `props` left out every option is as likely as another.
- A setting is multiplied or divided by 1 + step, so that up and then down is the same way again.
- `options` is asked for all four slots of each of the 14 ways and once more for the slot drawn. `props` is asked once for every kind in the head's ways and among the options.
- A try costs about half a millisecond in a head of 2,600 ways and 30 things with 23 properties, on the laptop while it was busy. A band of 50 over 6,000 years makes about 290,000 tries, so allow two to three minutes a band where heads grow that large.
- A million choices with learning take 0.5 to 0.9 seconds among three ways. For a head of 120 ways, 20 to a part of the day, they took 2.1 to 2.6 seconds while five builders shared the laptop. The brief asked for under 2.

#### For the band script

- Say that a try came to something only when the thing was kept, as the script does now. In six small bands the head then found 24 useful things a band against 20 for a blind search, and 93 tries in 100 made nothing against 97. Where every made thing counted, it found 12 against 19, because it went after the same things made with other tools. Six bands of 30 over 300 years on a script of the head's own are too few to claim either. The band script's runs decide.
- Hand `learn` the levels and weights and put the rise of a need into the outcome when a thing is taken into use, as the script does now. Without that nothing has worth in a band and need cannot steer `vary`.
- Evidence fades by half in two years. A band in which nobody does a way twice is guided by what was done or told in the last few years. What worked a generation ago weighs almost nothing.

The finished file is commit `6b49f41` on `dyn-head`. Its tests are `tests/lore.test.ts`: 35 tests, 34 pass and one is put down as not met, which is the time for a head of 120 ways.

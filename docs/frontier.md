# How far the old experiment could go, and whether a better search changes it (24 December 2026)

The old experiment ([invention.md](invention.md)) ended with progress fading, and with two suspects: how people search, and how many steps
the rules hold at all. The second was never measured. It is now. **The rules end ten deeds deep, with 1,329 different things. Nothing in them
digs or warms better than what two deeds from raw stuff give. Beyond two deeds there are six steps of more than 3%, in all six needs together.**
The bands of round four stood at that limit for digging and warmth, and at the best that stone allows for cutting. For holding, food and
looks a tenth or more was left that most bands never found. So both suspects are guilty: the ceiling is low, and the search did not reach it.

The second half of this page is the band rebuilt on the head, and what is expected of it, written before it was run.

## The count
`scripts/frontier.ts` takes everything the materials file allows: every deed on every pair of things, then every deed on what that gave,
and so on, depth by depth, until nothing new comes. A thing is counted by its 23 properties and not by how it was made, so two recipes that
give the same thing are one. It runs in two seconds: `node scripts/frontier.ts`. The tests in `tests/frontier.test.ts` hold the figures below.

The materials file is unchanged, the known fault included. The fault is that a finished tool counts as a handle, so a head can be tied
onto a tool that has a head already. The count is made both ways. "Without the fault" means: a thing that has a head tied on somewhere in it
is no handle for another head.

### Without the fault
| Deeds deep | Different things | New | Cutting | Digging | Holding | Warmth | Food, kcal for an hour of work | Looks |
|---|---|---|---|---|---|---|---|---|
| 0 | 12 | 12 | 0 | 0 | 0 | 0 | 367 | 0.15 |
| 1 | 23 | 11 | 1.19 | 0.56 | 0 | 0.40 | 992 | 0.15 |
| 2 | 58 | 35 | 2.38 | 1.11 | 0.70 | 0.60 | 3,176 | 0.50 |
| 3 | 136 | 78 | 2.38 | 1.11 | 0.77 | 0.60 | 3,197 | 0.50 |
| 4 | 275 | 139 | 2.38 | 1.11 | 0.95 | 0.60 | 3,386 | 0.50 |
| 5 | 456 | 181 | 2.47 | 1.11 | 0.95 | 0.60 | 3,398 | 0.50 |
| 6 | 714 | 258 | 2.73 | 1.11 | 0.95 | 0.60 | 3,411 | 1.00 |
| 7 | 937 | 223 | 2.73 | 1.11 | 0.95 | 0.60 | 3,411 | 1.00 |
| 8 | 1,165 | 228 | 2.73 | 1.11 | 0.95 | 0.60 | 3,411 | 1.00 |
| 9 | 1,285 | 120 | 2.73 | 1.11 | 0.95 | 0.60 | 3,411 | 1.00 |
| 10 | 1,329 | 44 | 2.73 | 1.11 | 0.95 | 0.60 | 3,411 | 1.00 |

Each number is the best among everything of that depth or less. Nothing new comes at depth 11, so 1,329 things is all there is. Of the
25 million ways to put one of the 14 deeds to two of them, 98.5% come to nothing. What first appears seven to ten deeds deep is known
things worked once more, such as a fired pot ground to an edge, hollowed and tied to a handle. None of it serves any need better.

Food is reckoned as the bands reckoned it: the energy in the food over the hours in it and in everything it took, by the cheapest way
there is to make it, with the best cutter and digger of that depth, for a band of 50.

**Every step of more than 3%**, the best of one depth against the best of the depth before:

| Need | Steps | Beyond two deeds |
|---|---|---|
| Cutting | ground granite 1.19 (1 deed), on a wooden handle 2.38 (2), iron 2.47 (5), iron on a handle 2.73 (6) | 2 |
| Digging | ground granite 0.56 (1), on a handle 1.11 (2) | 0 |
| Holding | hollowed granite or wood 0.70 (2), a fired pot 0.77 (3), a pot from a fire of 1,200 degrees 0.95 (4) | 2 |
| Warmth | a fire 0.40 (1), sewn hide 0.60 (2) | 0 |
| Food | ground grain 992 (1), cooked grain 3,176 (2), cooked grain from a sown field 3,386 (4) | 1 |
| Looks | beads of green stone 0.50 (2), copper beads 1.00 (6) | 1 |

That is 6 steps beyond two deeds. Counted another way, as the most times anybody could take something better into use, each more than 3%
above the last, there are 9 rungs above the best of two deeds: iron and iron on a handle, pots from four hotter fires (0.72, 0.77, 0.80,
0.95), one for food, and two for looks (0.60, 1.00). Those 9 rungs stand on 145 different things, because a pot with beads on it holds as
well as a pot.

### With the fault
| Deeds deep | Different things | Cutting | Digging | Food |
|---|---|---|---|---|
| 5 | 1,016 | 2.47 | 1.11 | 3,398 |
| 6 | 3,260 | 2.73 | 1.11 | 3,411 |
| 7 | 19,909 | 3.38 | 1.30 | 3,745 |
| 8 | 176,913 | 3.74 | 1.39 | 3,923 |

With the fault the count has no end that can be reached: the things multiply about ninefold with each deed. The fault pays nothing before
somebody has iron on a handle, and the best of every need is the same either way down to six deeds. Then each further iron head halves
what is left to a strength of 1: 2.73, 3.38, 3.74, 3.92, 4.02 and so on towards 4.11. `make()` refuses a recipe whose two parts are
together more than 24 deep, which stops this at fifteen heads, twenty deeds deep, cutting 4.11. Holding, warmth and looks gain nothing from it.

The fault has a second face that the count above leaves in. A finished tool on a short handle can be hollowed, and is then small enough
to be tied to a second handle as if it were a head. That ends by itself after two handles. Forbidding it too (`strict`) leaves 959 things
in place of 1,329, ends one deed sooner, and changes no best value, no step and no rung.

### The figures worked out by hand before the count
| Figure | By hand | Counted | |
|---|---|---|---|
| Two deeds: cutting, digging, warmth, holding | 2.38, 1.11, 0.60, 0.70 | 2.38, 1.11, 0.60, 0.70 | right |
| The best anywhere without the fault | 2.73, 1.11, 0.60, 0.95 | 2.73, 1.11, 0.60, 0.95 | right |
| Bare iron cuts | 2.47 | 2.47 | right |
| With the fault, a second iron head on an iron tool cuts | 3.38 | 3.38 | right |
| Different things after one step | 23 | 23 | right |
| Different things after two steps | 72 | 58 | **wrong** |
| Nothing better for digging or warmth than two deeds give | none | none | right |
| Steps of 3% or more beyond two deeds | 5 to 12 | 6, or 9 rungs | right |
| Food after two deeds, and at the best | 3,174 and 3,384 | 3,176 and 3,411 | a little low |
| Things beyond two deeds that better a need by 3% | at most 8 | 145 things on 9 rungs | **wrong** as a count of things |

- **72 was a count of names.** Two steps give 1,182 recipes with 72 different names, and that is what was counted. Fourteen of the 72 are a
  thing that has another name already: grain that was ground and then cooked has the same 23 properties as grain that was only cooked.
- **Food.** The count finds a cheaper fire than the one reckoned by hand, wood rubbed on grass, and a cheaper stick to sow with.
- **"At most 8 things"** holds for steps, not for things.

The plan said that 20 steps or more, or anything better for digging or warmth, would mean its sums were wrong and the deeper page about
nature was not the remedy. Neither is the case.

### Were the bands of round four at the best the rules allow?
Round four's `raised` was run again here with the old script, all 100 bands of 6,000 years. It gives the page's figures to the last digit
(metal in use in 27 bands; 17.5, 1.9, 1.3, 1.1, 0.9 and 0.6 new useful things in each 1,000 years), and with them the four needs the page
did not print. These are means of everybody in year 6,000, the young included.

| Need | Round four, year 6,000 | The best the rules allow | |
|---|---|---|---|
| Cutting | 2.38 | 2.73 | At the best that stone allows: without smelting the count ends at 2.38 as well. The rest is iron, which 7 bands of 100 ever made. |
| Digging | 1.10 | 1.11 | At the best. |
| Holding | 0.85 | 0.95 | Not at the best: a tenth was left, in pots from hotter fires. |
| Warmth | 0.60 | 0.60 | At the best. |
| Food | 3,022 | 3,411 | Not at the best: about a tenth was left, most of it in fields. Only 57 bands of 100 ever sowed. |
| Looks | 0.58 | 1.00 | Far from the best, which is copper beads, six deeds deep. |

So two needs had nothing left to find, cutting had one thing left, and three had a tenth or more left that most bands never found. Both
suspects are guilty. The ceiling is why there is so little to find, and the search is why what was left stayed unfound.

### What the count rests on
- **By hand in the count:** that a step counts from 3% (the bands' own rule for taking a thing into use), that food is for a band of 50
  (more people sharing the wild make wild food dearer), and what "without the fault" means.
- **Kept apart in the search, counted as one:** wild grain and grain from a field have the same 23 properties, and only wild grain can
  be sown. The search tells them apart and the count of things does not.
- **Checked:** the quick way of counting asks one tool for all tools that are alike in everything a deed looks at. Every such asking is
  watched, and a second tool of each group is asked as well. Trying every pair one by one gives the same 1,329 things, the same best values and
  the same count of pairs. The cheapest recipe for food is built again and the file's own `cost()` is asked what it costs.
- **Not counted:** how likely anybody is to find a thing. A thing ten deeds deep that needs one lucky try counts like a thing one deed deep.
- **Another file.** The script knows no material and no deed by name. `node scripts/frontier.ts src/sim/other.ts` counts any file that has
  `LAND`, `DEEDS`, `make` and `NEEDS` in the shape of the old one. It says so if a deed looks at anything but properties, because then two
  things with the same properties may not be the same thing. A deed with settings has to be written out as one deed for each setting.

## The band on the head
`scripts/bands.ts` is the band of `scripts/invent.ts` rebuilt on `src/sim/lore.ts`, the one list in every head that the towns use too.
It runs a band three ways.

- **`plain`** is the old band as it was. The same name gives the same band as rounds three and four, to the last number. It is the yardstick.
- **`old`** keeps the old way of picking a deed and a thing. Everything a person knows is in the head.
- **`head`** lets the head pick: a way the person knows with one thing changed, the likelier the more that thing is like what the deed has
  done something to before, and the oftener the less their known ways mend what they lack.

`old` and `head` are one piece of code and differ only in the picking. Switches: `nolikeness`, `notelling`, `noneed`, and `teachall`.

**What goes through the head.** Making is a way: a deed, a thing worked on and a thing worked with. Whether a made thing is kept, and for
which needs. What came of every try, also of those that gave nothing. Telling and hearing. Seeing what somebody uses. What a child takes
from the two who bring it up. Dying: a way is gone when the last head that held it is gone.

**What a thing is worth** still comes from the materials file, as before: its formulas for the needs, and food over hours.

**What is still by hand in the band.** All of it is from the old script and none has a source.
- How people live: a chance of 1 in 10 a day of working beside somebody, 1 in 50 of tinkering, 1 in 2 that what is passed on is told and not
  just seen in use. Ages from 14 to 60, the chances of dying, carers of 30 or more, bands of 50, a year of 48 days.
- Nobody is shown a thing before what it is made of, and whoever is shown a thing makes it there and then, and has it.
- The table of what is enough (1 for five needs, 1,000 kcal for food). It is the whole of what need means in a band, where nobody is hungry
  or cold. The plan wanted it gone in this round. It is still there, because the head asks for a level between 0 and 1 and the materials
  file has no measure of one. It goes when bands live on the deeper page about nature.
- The old search's own numbers (4 in 10, 1 in 2, one more for every success of a deed). They are not used by `head`.
- A try that gives nothing takes one hour. That figure is mine and a guess.
- The 17 guessed numbers of the head itself are in `src/sim/lore.ts`.

**Gone:** the list of 11 properties that could make a thing odd. All 23 count now.

### One choice that had to be made: what children are taught
The head's rule is that a child takes each way its carers know with a chance of 0.8. Read plainly, that includes every way they tried in
vain and every way they only heard of. A carer brings up about two children, so a way in one head reaches 1.6 heads of the next generation,
and every dead end ever tried spreads until everybody carries it. Measured on the head's first working state: over 300 years a head held
about 800 ways on average (two bands), over 1,000 years 4,275 (one band), 99 in 100 of them things that do not work, and that band took
fourteen times as long to run. 6,000 years cannot be run that way.

So in `old` and `head` children are taught what their two carers have by them, as in the old band, each thing with the chance of 0.8. What
somebody tried in vain is passed on by telling only, and what is only heard is not told on. `teachall` is the plain reading, for 1,000 years
at most. This is a choice of mine and the head's builder should look at it. The same may happen in the towns, where there are fewer ways
to try: nothing in the head is ever forgotten while somebody lives who was told it.

### Expectations, written on 24 December 2026 before any run of more than six bands
Seen before writing: that the script runs; `plain` against the old script on 2 bands; 4 bands of 1,000 years each way (tries that came to
nothing: 95.7% old, 89.2% head; tries that made something that was kept: 0.1% and 0.3%; a charcoal fire of 1,100 degrees in 3 bands of 4
old and 1 of 4 head; a head held 62 ways; no metal); 6 more bands of 1,000 years each way for timing (metal in 1 of 6 old, 0 of 6
head); the bands of `teachall` named above; and bands of 60 to 200 years in the tests.

The plan's, for 100 bands of 6,000 years with the head against the old search:

- P1. Tries that come to nothing fall from 95% to between 55 and 85%. **Fails** if 90% still come to nothing: then likeness does not guide the search.
- P2. Metal is in use by year 6,000 in 35 to 70 of 100 bands, against 27. **Fails** below 20: then the head searches worse than the old
  tinkering and must not be used for things in the towns yet.
- P3. Progress still fades: the last 1,000 years bring 0.3 to 1.5 new useful things a band, against 0.6. **Fails** at 3 or more: then the
  search was the cause of the fade after all.

Mine:

1. `old`, 40 bands of 1,000 years, repeats round three: fire, cooked food, a tool on a handle and sewn clothes in at least 90 of 100 bands
   each, metal in use in 0 to 6 of 100.
2. `old`, 100 bands of 6,000 years, repeats round four within chance: metal in use in 17 to 38 bands, 94 to 97% of tries come to nothing,
   and the last 1,000 years bring 0.3 to 1.2 new useful things. If not, the head keeps or passes on things differently from the old band,
   and the two searches cannot be compared before that is understood.
3. `head`: 86 to 93% of tries come to nothing. So I expect P1 to be missed. The count gives the reason: 98.5% of all deeds on all pairs
   come to nothing whatever anybody knows, and likeness helps only where a deed has already done something to a like thing.
4. `head`: at least twice as many tries as with `old` make something. Of all tries, under 1 in 100 makes something that is kept, either way.
5. `head`: metal is in use by year 6,000 in 10 to 35 bands, and more likely in fewer bands than `old` than in more. So I expect P2 to be
   missed as well. The way to metal goes through things that are odd and good for nothing, charcoal above all, and a search that is steered
   by need and by what has worked finds such things less often. If metal is in use in more than 45 bands I have misjudged what likeness does.
6. `head`: a charcoal fire of 1,100 degrees is ever made in no more bands than with `old`.
7. `head`: the last 1,000 years bring 0.2 to 1.5 new useful things. P3 holds, and the count says why: six steps beyond two deeds.
8. In year 6,000 with `head` the mean of everybody is between 2.38 and 2.50 for cutting, 1.09 to 1.12 for digging, 0.60 for warmth, 0.85 to
   0.95 for holding, 3,000 to 3,250 kcal for food and 0.55 to 0.75 for looks. No mean is above the count's best without the fault.
9. `nolikeness`: 94 to 97% of tries come to nothing again.
10. `noneed`: about a quarter more tries than `head`, because need only ever holds a try back, and metal in at least as many bands.
11. `notelling`: metal in fewer bands than `head`.
12. A head holds 40 to 120 ways on average, and fewer than 4 in 10 of them were never done by its owner.
13. The head's strength for trying, halved and doubled: metal in fewer bands at half and in more at double. Its strength for heeding what
    is told, halved and doubled: metal within chance of `head`, because in a band nearly everything a person knows they have done once themselves.

### The run
`.github/workflows/bands.yml` runs 100 bands of 6,000 years nine ways: `old`, `head`, the three switches, and both strengths of the head
halved and doubled, in 36 lots of 25 bands. It has not been started. To start it, push the joined commit to a branch called `bands-run`,
or, once the file is on main, use Actions, Bands, Run workflow. Nothing below this line was known when the expectations were written.

### A first look: 40 bands of 1,000 years, run on the laptop after the expectations
This is not the run. It is the check that the old search on the head repeats round three, and a first sight of the head's search, on the
same 40 names as round three's first 40 bands (`round3-0` to `round3-39`). The head is `src/sim/lore.ts` as of commit `eae072d` on the
branch `dyn-head`; the two commits after it, to `87af9e5`, give the same bands to the last number. Percentages are of bands.

| | Round three's own (`plain`) | `old` | `head` |
|---|---|---|---|
| Fire put to use | 93% | 93% | 93% |
| Cooked food | 100% | 100% | 98% |
| A tool on a handle | 100% | 100% | 98% |
| Sewn clothes | 100% | 95% | 98% |
| A fired pot | 73% | 63% | 73% |
| Sown grain | 63% | 40% | 55% |
| Metal in use | 5% (2 bands) | 3% (1 band) | 0% |
| A charcoal fire of 1,100 degrees ever made | 23% | 20% | 10% |
| Tries a band | 48,025 | 48,048 | 38,985 |
| Tries that come to nothing | 95.5% | 95.5% | 89.5% |
| Tries that make something that is not kept | 4.1% | 4.1% | 10.3% |
| Tries that make something that is kept | 0.1% | 0.1% | 0.2% |
| New useful things, first and second 500 years | 15.3 and 2.0 | 14.3 and 2.2 | 16.3 and 2.9 |
| Things a person has by them | 40.2 | 39.0 | 41.9 |
| Ways in a head, and how many of them never done | | 64, 29% | 61, 27% |
| Year of the first tool on a handle, middle band | 55 | 56 | 134 |
| Year of the first cooked food, middle band | 93 | 89 | 214 |
| At the end: cutting, digging, holding, food | 2.18, 1.03, 0.76, 2,761 | 2.26, 1.07, 0.74, 2,845 | 2.25, 1.06, 0.74, 2,763 |

- **Expectation 1 held.** With `old`, fire, cooked food, a tool on a handle and sewn clothes are put to use in 93, 100, 100 and 95 of 100
  bands, and metal in 1 band of 40.
- **The old search on the head is close to round three and not the same.** It makes as many tries, as many come to nothing, and a hot
  charcoal fire is made about as often. But people have 3% fewer things by them, and sown grain is put to use in 40% of bands against 63%.
  One cause is known: on the head people also tell what they tried in vain, about four tellings in ten, and such a telling passes on no
  thing. An earlier state of the head (`6ddaec3`) gave the same picture over 80 bands: 4% fewer things, sown grain in 35% against 55%.
- **One difference I could not explain.** On that earlier state, with telling switched off, sown grain was put to use in 26 of 40 bands on
  the head and in 11 of round three's own, and on other names in 9 of 20 against 17 of 40. I looked for a cause in the rebuilt band and
  found none. It is not the 23 properties (the old 11 give 24 of 40). It is not the old script's slip that the last of the band never
  shows anything (carried over, 21 of 40). Raising passes on the same share of what is offered (0.71 against 0.70). Sown grain is taken
  into use only by somebody who has no cooked food yet and a good digger, which happens a few times in a band, so this figure swings
  widely. It may be chance. I do not know.
- **The head's search, so far.** 89.5% of its tries come to nothing (expectation 3: 86 to 93), 10.5% make something against 4.5%
  (expectation 4: at least twice), a hot charcoal fire is made in half as many bands (expectation 6), and a head holds 61 ways
  (expectation 12). These are 1,000 years. The expectations are about 6,000 and are not judged here.
- **Not expected: the head's search is slow to the first thing of a kind, and quick after it.** The middle band has its first tool on a
  handle in year 134, against year 56 with the old search, and its first cooked food in year 214 against 89. Counted on 16 bands of 400
  years: the head's search ties something to something in 4.9% of its tries and the old search in 6.2%, and of those tries a head and a
  handle are in the right places in 2.1% against 1.1%. So over 400 years the head's search gets it right more often. But the first time
  comes in year 109 in the middle band, against year 46, and in 5 bands of 16 not at all. The head changes one thing of a known way at a
  time, and takes the change it believes in most. Before anybody knows a way of tying that works, the deed, the head and the handle all have to come right by way of ways that do
  not work. Once one such way is known, changing one thing of it finds the next quickly. The old search draws all three at once, every
  time. If a remedy is wanted, it belongs in the head and not in this script.
- **The head is still moving, and this look moves with it.** On its first working state (`6ddaec3`) the same 40 bands gave a tool on a
  handle in 85% of bands, fire in 80%, a fired pot in 25%, and the first tool on a handle in year 288. Between the two states the head's
  way of trying something new was rebuilt: it now calls 14 known ways to mind and takes the most promising change among them, where it
  first drew one way and one change. It also changed when a way counts as having surprised somebody. So this look depends on rules of
  the head that are still being settled, and it should be made again on the head that is joined: the commands are at the top of
  `scripts/bands.ts`.

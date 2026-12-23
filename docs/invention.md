# Inventions nobody lists

Today's know-how is a list of 16 ideas, and every town has learned all of it by year 50 ([knowhow.md](knowhow.md)). This is a first model of the opposite, kept apart from the world
(`src/sim/matter.ts`, `scripts/invent.ts`, branch `open-invention`). Nothing in the world uses it yet.

## The idea
- **Written down:** 12 materials, 14 things hands can do (strike, twist, heat, wall in a fire ...), what nature makes of each, and five needs: to cut, to dig, to hold
  water, to keep warm, to eat. Heat turns clay to pot above 600 degrees; it does so whether or not anybody wants a pot.
- **Not written down:** any invention, what it is for, or what has to come before it. A thing is good for whatever its properties make it good for, and the results of one deed
  can go into the next.
- People tinker, mostly with what they use for the need they miss most. They keep what works better than what they had, or what is like nothing they have seen. They learn from
  those they work beside. What only one person knew dies with them.
- No language model. The nearest thing in research is Arthur & Polak 2006, who grew complicated circuits from simple ones
  ([working paper](https://sites.santafe.edu/~wbarthur/Papers/AP-Complexity.pdf)): useful results became the parts of later ones, in another order each time.

**What is written by hand all the same.** How people behave (they tinker, keep what works better, copy, teach), what they want, and what each deed does. Some deeds are close to being the invention
itself: `sow` is most of farming, and hot ore giving metal is a rule. What is not written is which things are combined, in what order, who finds them, whether they last, and which turn out best.

**Honest limits.** Whoever writes the materials and the deeds sets how far things can go, so this moves the ceiling, it does not remove it. Several figures for materials
are still guesses (see the table below).

## The figures and where they come from
Checked after the model was built, from search results and tables, not by reading every paper in full.

| Figure | In the model | Found | |
|---|---|---|---|
| Hardness of green stone (malachite) | 3.5 | [3.5 to 4](https://www.engineeringtoolbox.com/moh-mineral-hardness-d_1912.html) | fits |
| Hardness of red stone (hematite) | 5.5 | [5 to 6.5](https://www.open.edu/openlearn/science-maths-technology/minerals-and-the-crystalline-state/content-section-3.6), tables differ | fits |
| Hardness of granite | 6.5 | 6 to 7, a mixture of minerals | fits |
| Hardness of iron | 4.5 | 4 to 5 | fits |
| Hardness of copper | 3 | [about 3.5](https://en.wikibooks.org/wiki/Identifying_Rocks_and_Minerals/Hardness) for a copper coin | a little low |
| Heat needed for iron | 1,250 | slag runs at [about 1,200](https://www.tf.uni-kiel.de/matwis/amat/iss/kap_a/backbone/ra_2_4.html) | a little high |
| Cooking gives more than grinding | yes | [found in mice](https://pmc.ncbi.nlm.nih.gov/articles/PMC3228431), for meat and sweet potato | fits, amount unknown |
| Flint, bone, wood; food energy of each kind; how bright a stone is | guesses | nothing found yet | **open** |

## What the first band did
One band of 50 found fire, cooked grain, sewn hides and stone on a wooden handle within 40 years, and then hardly anything more. The number of things to try grows faster than people can try them.
Two ways in which people do better than blind trial were then added, each with a switch:
- **analogy:** a deed that has worked for you comes to mind sooner;
- **show:** people also show each other what is merely odd, not only what they use.

## Expectations, written before the run
40 bands of 50 people for 1,000 years, ten ways. Seen before: one band of 300 years, and one of 200 years with and without the two additions. (A first start was stopped before
it gave results: every band would have been the same one, because its name was not turned into a number.)
1. `blind`: at least 90% of bands find fire, cooked food, a tool on a handle and sewn clothes. Fewer than 25% find metal.
2. `both` finds metal, and fired pots, in more bands than `blind`.
3. With `both`, progress does not end: the second 500 years bring at least a quarter as many useful things as the first.
4. Without need (`noneed`) fewer useful things are found.
5. Bands of 200 end up at least as good as bands of 25 at all five needs.
6. Without clay there are no fired pots, and less metal.
7. The order of discovery differs: the commonest order holds in fewer than half of the bands.
8. Halving or doubling how often people tinker, which is a guess, changes when things are found more than what is found.

## What it showed
400 bands, 1,000 years each (run 51432091962).

| | fire | cooked food | tool on a handle | sewn clothes | fired pot | sown grain | metal | useful things, first / second 500 years |
|---|---|---|---|---|---|---|---|---|
| `blind` | 100% | 90% | 100% | 100% | 25% | 88% | 0% | 13.5 / 1.8 |
| `both` | 100% | 100% | 100% | 100% | 98% | 78% | 0% | 17.0 / 4.0 |

1. **Held**, cooked food only just.
2. **Half.** Pots 98% against 25%, and that comes from showing each other odd things (`show` 93%, `analogy` 23%). Metal: nobody, ever.
3. **Failed**, narrowly: 0.24 of the first half, not 0.25. Food for an hour's work still crept up, 2,451 kcal in year 500 and 2,635 in year 1,000.
4. **Failed.** Without need, as many useful things (20.6 against 21.0). Need does not drive invention in this model.
5. **Failed** on food: 200 people do better at cutting, digging and holding, but share the same wild land and get less for an hour's work.
6. **Half.** No clay, no pots. Metal cannot be compared, there was none.
7. **Held**: 35 different orders in 40 bands.
8. **Failed.** It changes what is found too: 16, 21 and 25 useful things at half, normal and double; sown grain in 50, 78 and 93% of bands.

### Why nobody reached metal
Followed step by step in 40 bands of `both`: all made charcoal, 60% made a charcoal fire, none ever made a fire of 1,100 degrees. Two causes, both mistakes in what I wrote down:
- **A hotter fire was good for nothing.** Every fire warmed the same and every pot came out the same, so nobody had a reason to keep a charcoal fire, let alone wall it in. It died with
  the few who knew it.
- **Copper would have been no use either.** On a handle it cuts worse (1.26) than ground granite does (2.38). That may well be right, and it means that better tools are not why people
  took to it.

## Second round: what was missing
- **firing:** the hotter the fire, the harder and less porous the pot. That hardness rises with firing temperature is [reported for pottery](https://openbooks.ffzg.unizg.hr/index.php/FFpress/catalog/download/31/38/1412?inline=1),
  and so is [porosity falling](https://digitalfire.com/glossary/clay+body+porosity), up to a point. How fast is my guess.
- **looks:** people like what is beautiful, a sixth need, with stones that can be pierced for beads. Beads and pigments of green and blue copper minerals are thousands of years older than smelting, and
  [researchers link them to their colour](https://discovery.ucl.ac.uk/1571679/1/Rehren_REVISION%20w%20figs%20EP%20ThR%20RPS.pdf); at Belovode, among the earliest smelting sites known, both
  were done [side by side](https://discovery-pp.ucl.ac.uk/10137844/1/Radivojevic_2007_MScThesis_Belovode.pdf). How bright each stone is, is my guess.

Neither says anything about metal being wanted. With both switched off, the 40 bands of the first round come back exactly (checked over 300 years).

Known and left alone for now: a handle changes how strong the head is, which flatters flint and holds iron back.

### Expectations, written before the run
100 new bands each, 1,000 years, ten ways. Seen before: that the new version runs, not what it finds.
1. `both` on new bands repeats the first round: metal in at most 2% of bands.
2. `firing` brings a charcoal fire of 1,100 degrees to at least half of the bands; `both` to fewer than 10%.
3. `looks` alone brings copper to fewer than 10%: it is wanted, but no fire is hot enough.
4. `full` puts metal to use in at least 40% of bands, and in more than twice as many as `firing` alone. Neither addition is enough by itself.
5. Where metal is used, its first use is looks alone in at least two thirds of bands.
6. Iron stays rare in `full`: made in fewer than 25% of bands.
7. With `full`, the second 500 years bring at least a quarter as many useful things as the first.
8. More people, more metal: `many` above `few`.
9. Without clay, less metal than `full`.
10. Without need, the number of useful things is within a tenth of `full`, as in the first round.

If 4 fails, the cause named above was wrong or not the only one.

### What the second round showed
1,000 new bands (run 51433138484). **Metal: nobody, in any of the ten ways.** The two causes named above were wrong, or not the ones that mattered.

| | fired pot | beads | fire of 1,100 degrees, ever made | metal | useful things, first / second 500 years |
|---|---|---|---|---|---|
| `both` | 92% | - | 0% | 0% | 17.0 / 3.7 |
| `firing` | 8% | - | 1% | 0% | 15.8 / 3.2 |
| `looks` | 85% | 100% | 0% | 0% | 19.0 / 4.6 |
| `full` | 9% | 100% | 0% | 0% | 18.1 / 4.0 |

- **Failed:** 2 (1,100 degrees in 1% of bands, not half), 4 (metal in 0%, not 40%), 7 (0.22, not a quarter).
- **Held:** 1 and 10 (22.5 useful things without need, 22.1 with). 3 and 6 held for an empty reason: there was no metal anywhere.
- **Cannot be judged** without metal: 5, 8 and 9.
- **Firing did harm:** a pot from a wood fire now holds water worse (0.65) than a hollowed piece of wood (0.70), so hardly anybody bothers with pots. Both figures are guesses. What the model lacks is
  what a pot can do and a wooden bowl cannot: stand on the fire. The oldest known pots [were cooked in](https://www.nature.com/articles/nature12109.pdf).

### Where the way to metal breaks
Measured this time, before changing anything (30 bands; the last two ways are not meant to be real, 12 bands, and 4 bands over 300 years):

| | tries per band | tries that come to nothing | people who know a charcoal fire, at any time | 1,100 degrees ever | metal in use |
|---|---|---|---|---|---|
| `full` | 48,000 | 95% | under 0.1% | 0% | 0% |
| `undying`: nobody dies | 48,000 | 96% | 47% | 58% | 50% |
| `tireless`: 50 times the tries | 720,000 | 95% | 2.6% | 75% | 0% |

So metal is within reach of these rules, and even fifteen times the tries do not bring it. **It is forgotten.** Somebody makes a charcoal fire, nobody has a use for it yet, and it dies with them.

The model has a plain hole there: at 14, everybody starts knowing nothing that people have made. Real children learn from those who bring them up. Among the Aka, children of ten
[already knew some 70% of what it takes to live in the forest](https://pmc.ncbi.nlm.nih.gov/articles/PMC11621818/).

## Third round: children learn from those who raise them
Everybody who turns 14 has been brought up by two of the others, and has learned each thing they know with a chance of 80%, a guess (`raised`). `raisedhalf` takes 40%. In `raiseduse` children learn only
what those two use, and what goes into it. `raisedplain` is without firing and looks.

### Expectations, written before the run
100 new bands each, 1,000 years, eight ways. Seen before: the table above, and that the new version runs.
1. In `raised`, at least 1% of people know a charcoal fire at any time.
2. `raised` puts metal to use in at least 20% of bands; `full` in at most 2%.
3. `raiseduse` in at most 5%: nobody uses a charcoal fire, so nobody teaches it.
4. `raisedhalf` in fewer than half as many bands as `raised`: what one person knows has to reach more than one child to last.
5. `raisedmany` in more bands than `raisedfew`.
6. `raisedplain` in fewer than half as many bands as `raised`. If not, firing and looks were not needed.
7. Where metal is used, its first use is looks alone in at least two thirds of bands.
8. `raised` in no more bands than `undying`.
9. In `raised`, the second 500 years bring at least a quarter as many useful things as the first. This has failed twice.

If 2 fails, the next thing to question is how people search, since 95% of what they try comes to nothing.

### What the third round showed
800 new bands (run 51434430523). **The first metal, in 2 bands of 100.** Far below the 20% expected.

| | know a charcoal fire, at any time | 1,100 degrees ever | copper ever made | metal in use |
|---|---|---|---|---|
| `full` | under 0.1% | 0% | 0% | 0% |
| `raisedhalf` | 0.2% | 0% | 0% | 0% |
| `raiseduse` | 0.1% | 0% | 0% | 0% |
| `raised` | 16% | 23% | 4% | 2% |
| `raisedfew` | 17% | 19% | 3% | 0% |
| `raisedmany` | 21% | 46% | 11% | 1% |
| `raisedplain` | 25% | 45% | 6% | 0% |
| `undying` | 38% | 45% | 41% | 31% |

- **Held:** 1 and 3, and 8. What children are taught decides whether a thing without a use yet lives on, and half the teaching is as good as none.
- **Failed:** 2 (2%, not 20%) and 9 (an eighth, not a quarter).
- **Too few bands with metal to judge:** 4, 5, 6 and 7. For the fire alone, 4 holds (0% against 23%), and more people do help (46% against 19%). Firing and looks do not help the fire: without them
  it comes in more bands (45%).
- **What the two bands did.** One smelted copper in year 828 because it was beautiful, had iron to cut with by 868, and iron on a handle by 941. The other found iron for cutting in 724 and made iron
  beads by 913. Nobody wrote either story down.
- **Late, and slow.** In `raised` the first hot enough fire came in year 721 in the middle band. Where it came before year 700, copper followed in 3 of 11 bands.

"The second half brings a quarter as many new things" is also a poor measure of progress: children who learn the best tool at once skip the steps before it, so there are fewer first times while life
gets better (food for an hour's work 2,787 kcal in `raised`, 2,432 in `full`).

## Fourth round: the same rules, 6,000 years
Is something still missing, or was 1,000 years short? In southwest Asia people wore green copper stones from about the eleventh millennium BC, and the oldest well-dated smelting, at Belovode, is some six
thousand years younger ([review](https://discovery.ucl.ac.uk/1571679/1/Rehren_REVISION%20w%20figs%20EP%20ThR%20RPS.pdf), [Belovode](https://discovery-pp.ucl.ac.uk/10137844/1/Radivojevic_2007_MScThesis_Belovode.pdf)).
No rule is changed.

### Expectations, written before the run
100 new bands each. Seen before: the third round, and that 6,000 years can be run.
1. `raised` has metal in use in at least half of the bands by year 6,000.
2. `full`, `raisedhalf` and `raiseduse` in at most 5%: without being taught what has no use yet, time does not help.
3. `raisedmany` in more bands than `raised`.
4. `raisedplain` in fewer than half as many bands as `raised`.
5. Where `raised` uses metal, its first use is looks alone in at least half of the bands.
6. In `raised`, the last 1,000 years still bring at least one new useful thing per band. If not, progress ends here as well, only later.

If 1 fails, time was not what was missing.

### What the fourth round showed
600 new bands (run 51435277272).

| Metal in use by year | 1,000 | 2,000 | 3,000 | 4,000 | 5,000 | 6,000 |
|---|---|---|---|---|---|---|
| `raised` | 1% | 5% | 11% | 17% | 23% | 27% |
| `raisedmany` | 1% | 5% | 11% | 20% | 31% | 35% |
| `raisedplain` | 0% | 0% | 2% | 3% | 3% | 3% |
| `full`, `raisedhalf`, `raiseduse` | 0% | 0% | 0% | 0% | 0% | 0% |

| New useful things in each 1,000 years | 1st | 2nd | 3rd | 4th | 5th | 6th |
|---|---|---|---|---|---|---|
| `raised` | 17.5 | 1.9 | 1.3 | 1.1 | 0.9 | 0.6 |
| `raisedmany` | 24.7 | 1.8 | 1.2 | 0.9 | 0.9 | 0.9 |

1. **Failed:** 27% (19 to 37), not half. Time helps, about 5 bands in 100 more with each 1,000 years, but it is not all that was missing.
2. **Held:** without being taught what has no use yet, not one band in 300, in 6,000 years.
3. **Undecided:** 35% against 27% is within chance.
4. **Held:** 3% against 27%. Without firing and looks, copper was made in 17% of bands and never kept: nobody had a reason to. This is the clearest sign that metal came in through beauty here. That is
   partly my doing, since I chose how bright copper is.
5. **Held:** 78%.
6. **Failed:** 0.6. **Progress fades here too.** Between year 1,000 and 6,000, food for an hour's work rose from 2,766 to 3,022 kcal and cutting from 2.26 to 2.38. That is hardly a world that gets far better.

So the aim, technology that keeps growing, is **not reached**. Better than the list of 16 in that nobody wrote the order and that what is known can be lost; no better yet in that it slows almost to a stop.

### What to question next
- **How people search.** 95% of what they try comes to nothing, in every round, because they pick deeds and things almost blindly. People who have seen fire harden clay would try fire on other earths. What they
  have seen should shape what they try, and that should come from their own experience, not from a rule about what to try.
- **How many steps there are.** Whether the slowing comes from the search or from running out of what 14 deeds and 6 needs allow has not been measured. It should be, before anything is added.
- **Deeds that are nearly inventions,** `sow` above all, should be split into smaller ones.
- **A known fault:** a finished axe counts as a handle, so heads get tied onto heads.

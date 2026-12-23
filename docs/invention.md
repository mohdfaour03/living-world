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

**Honest limits.** Whoever writes the materials and the deeds sets how far things can go, so this moves the ceiling, it does not remove it. The figures for materials (hardness,
firing and smelting heat, food energy) are from memory and need sources before anything rests on them.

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

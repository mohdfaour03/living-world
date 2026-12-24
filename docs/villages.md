# Do villages grow and shrink, and can you see it? (23 December 2026)

Asked by someone watching the map: villages do not seem to grow or shrink. Nothing in the simulation has been changed for this.
**This page describes version 7d53498. Since then houses are built, wear out and fall in: see [houses.md](houses.md).**
`scripts/villages.mjs` counts people, houses and empty houses in every town, once a year.

## What the rules say
- People are born, die, marry and move. Families move to a town that suits them better, but only if a house stands empty there.
- Strangers from beyond the island turn up now and then in any town with more than two empty houses.
- One house is added whenever fewer than three stand empty and somebody can pay for it. No house is ever pulled down, falls down or
  changes. A town that loses people keeps every house it ever had, so on the map it looks the same as before.
- A town's map is drawn once, for the number of people it starts with. Houses need a free lot by a road and no new road is ever
  made, so there may be a ceiling that has nothing to do with land, food or work.
- A town with fewer than 12 people is given up. Settlers leave a crowded town for an empty site.

## Expectations, written before the 40 worlds were run
Only six tiny towns had been looked at. They doubled in ten years, mostly from strangers moving in.

1. Towns do change in size. Over ten years at least a third of them grow or shrink by more than a tenth.
2. Growing is far commoner than shrinking: at least three times as many towns grow by a tenth as shrink by one.
3. A town that has lost a fifth of its people still has at least 98% of its houses, and there is no year in which any town has fewer
   houses than the year before.
4. Small towns grow faster than big ones, because strangers fill empty houses wherever they stand and pay no heed to size.
5. At least a third of those who come are strangers from beyond the island.
6. Of the grown people in a town, at least 70% are still there ten years later. In English villages of the 17th century it was nearer
   half (from memory, to be checked).
7. The ceiling is real: after 40 years at least one town in ten has no lot left for another house.

## What it showed
40 worlds of 40 years, 317 towns. All finished. In brackets is the 95% range, found by drawing whole worlds again.

| | Expected | Found | |
|---|---|---|---|
| 1 | Over ten years a third of towns grow or shrink by more than a tenth | 73% (70 to 76) | held |
| 2 | Three times as many grow as shrink | 2.0 times (1.8 to 2.2) | **missed** |
| 3 | A town that lost a fifth of its people keeps 98% of its houses; no year with fewer houses | 100.7% (100.4 to 101.0); none in 11,689 years | held |
| 4 | Small towns grow faster than big ones | under 60 people +7.1% a year (6.4 to 7.9), from 180 up -0.4% (-0.7 to -0.2) | held, but not for the reason given |
| 5 | At least a third of those who come are strangers | 18% (17 to 20) | **missed** |
| 6 | At least 70% of grown people are still there ten years later | 54% (52 to 55) | **missed** |
| 7 | After 40 years one town in ten has no lot left | 18% (14 to 21) | held |

Four held, three missed.

**So do villages grow and shrink?** Yes, and more than real ones. What does not change is the picture. A town that has lost a third of its
people looks just as it did, because every house still stands. In such towns 46% of the houses are empty (43 to 48). The person who asked
was right about what they saw.

**About expectation 4.** Strangers were to be the reason. They bring about two people a year to any town, whatever its size. But nearly all the
small towns were new ones (109 of 132). A new town goes from 42 to 97 people in ten years: 71 come and 26 leave, and most who come are
families from the other towns. They come because the houses are already there (see 3 below).

## Against real villages

| | Real | Here |
|---|---|---|
| Usual change in ten years | about 10%, perhaps 7 to 16 (three Japanese villages of 190 to 400 people) | 22% (18 to 26) in towns of that size, 32% (28 to 37) in all from 100 up |
| Falling as often as rising | yes, about half and half | nearly, in the five first towns after year ten: 45% fall (42 to 48) |
| People and lived-in houses fall together | yes, by a third to a half over decades | yes: 38% fewer people, 32% fewer lived-in houses |
| What happens to the empty houses | about half of England's house plots of the 1340s were empty a century later | nothing, ever |
| Grown people still there after ten years | 52% (Elmdon 1851 to 1861, all ages) | 54% (52 to 55) |
| of the rest, moved away / died | about 36% / 12% | 23% / 23% |
| Long growth of a whole region | about 0 to 0.5% a year | 1.3% a year (1.2 to 1.3) |
| Villages given up | about 0.1% a year in a bad age | 0.03% a year (0.01 to 0.07), only 4 cases |
| What limits size | food, work, grazing, quarrels; not the walk to the fields below about 270 people | building lots, for most towns above 240 |

How many people stay is right, and nobody aimed at it. The mix is not: too few move and too many die, though ours are counted from sixteen up
and the English figure has children in it. The Japanese figures were read off charts, so they are a guide and no more.

## The root causes

Lines are those of the version that was measured (7d53498).

1. **Strangers come from nowhere, and nobody ever leaves the island.** `sim.ts:1048` lets a family appear wherever more than two houses are
   empty, in good times or bad. No place loses them. The way out exists (`sim.ts:1463`), but only for a town with no neighbours. The island gains
   504 people in 40 years (465 to 544), and births less deaths give none of them (-20, from -55 to +16). Births outrun deaths in the
   first ten years, and by the last ten deaths outrun births by 8 in 1,000 a year (7 to 10). Without strangers the island would be shrinking by then.
2. **Houses never go away.** `world.ts:283` adds them and nothing takes them away. `sim.ts:1049` builds when fewer than three stand empty.
   There is no opposite. The new rule that houses are built, wear and fall in (`works.ts`) is aimed at exactly this. It was not in these worlds.
3. **New towns appear with their houses finished.** `realm.ts:721` lays out a town for 110 people, and `world.ts:53` turns that into 49 houses.
   At the first count, up to a year later, 42 people live there and 36 of the houses are empty. That is 143 houses an island that nobody
   built, more than were ever built one by one (96). Empty houses are what lets people come.
4. **The map sets a ceiling.** Roads are laid once, for the people a town starts with (`world.ts:68` and `:144` to `:157`), and a house needs a
   lot beside one (`world.ts:182` and `:201`). Of towns with 240 people or more, 62% have no lot left (50 to 74); below 180 it is 3% (1 to 6). And
   nobody may move to a town without an empty house (`realm.ts:556`). In the real world people build a lane, share a house or put up a hut.
5. **Whole towns walk out at once.** In 1.6% of years (1.4 to 1.9) a town loses a fifth of its people or more; 82% of those gone had left and 18%
   had died. Leaving these cases out, the usual change in ten years falls from 32% to 24%, so they explain part of the swing and not
   all of it. The rule is `realm.ts:541` to `:582`: every family knows today's work, pay, prices, sickness and hunger in every town, and weighs a
   bad week as if it would last for ever. Two of these cases were run again and came out the same to the last person. In one, hunger was the
   main push. In the other it was pay and prices, then work and hunger. Two cases cannot say which is commonest.
6. **Settlers leave as one party in one day.** `realm.ts:694` to `:710` sends 20 to about 36 people when a town passes 230, or 150 with no
   houses free. Both numbers are hand-written. In one of the two cases above, 36 of the 59 who left that year were settlers. Real
   communities that split sent about half, 76 to 91 people, but those shared their property and planned it.

**Cannot be said: work and land.** Three quarters of the towns above 240 had no room on the map for another farm either (34 of 45). Whether food
or work would have stopped them sooner was not measured.

**Can the report be trusted?** Its figures were counted again from the raw worlds with separate code. All agree, but for one harmless
rounding (48.7% or 48.5% of towns grew by over a tenth, depending on whether exactly a tenth counts). The number of strangers was checked a second way,
from the head count alone: 11.9 in 1,000 a year against 11.6. Two lines of that report should not be used. The script has since been mended (24 December)
and gives all the other figures on this page again from the same 40 worlds:
- "0.0 shut" is wrong. A business that shuts is taken off the lists the script counts (`sim.ts:488` to `:497`), so it could never see one. Farms do shut: in
  2,503 of 11,689 years a town had fewer working farms than the year before.
- "Found no lot 79%" misleads. It counts a full town again every day. In only 4% of years (3 to 5) was a town refused a house.

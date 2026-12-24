# Iron has to be dug or bought, and a smith has to work it: what should follow? (24 December 2026)

Until now axes, ploughs, carts and nails were made of "goods", and any workshop could make them. Where the iron came from was never asked. Now ore lies in
some places of the island and not in others. Somebody smelts it or buys bars, a smith makes tools of them, the iron rubs off in use, and
what is left of a worn piece goes back into the fire. `scripts/iron.mjs` counts what that does.

## What the rules say
Iron, ore and smiths are in `src/sim/iron.ts`, the kinds of tools in `src/sim/tools.ts`. This page describes the rules as they were on 24 December. If a rule or a number
changes before the run, this page has to change with it.

- **Ore.** Ironstone lies in some of the hills and bog ore beside some of the rivers. Where is settled once, when the island is made, and it never runs out.
- **Smelting.** A town with ore within 16 kilometres can make its own iron, if that costs it less than buying. It takes days of work and a great deal of charcoal, and the
  wood for that is felled like any other. The further the ore, the more of the day goes on the way.
- **Knowing how.** Who has never done it needs about sixteen times the work, and each bloom halves what is missing. The practice is in the people who stood at
  the hearth. It moves away with them and dies with them.
- **Buying.** Everybody else gets bars from the traders on the river, and gives cloth and pots for them. No boats come in winter, and nobody buys in a famine.
- **The smith** is a craftsman in a workshop with a forge. A workshop lights one when there is none in town, or when people wait more than a season, if the work there is would pay for it within ten years.
- **A village without a smith** sends to the nearest one, up to two days off, and pays for his way. If there is none or the money is short, they carve what they need of wood. That does
  three tenths of the work.
- **Axe, plough and bench tools are counted apart.** Who builds or fells needs an axe, who works the land a plough. One is no use for the other. `Building.tools` is still how many
  whole sets it all comes to, so whatever read it before still can.
- **Carts and boats** take iron too. Without any a cart runs on bare wheels and a boat is held by wooden nails, and both last six tenths of the time.
- **Nails.** They are ordered when the work on a building begins and are wanted for the last third of it. If they have not come or cannot be paid for, pegs have to do, and that
  takes longer.
- **On the road.** Nobody sets out for iron alone. A merchant who goes anyway, or comes home with an empty cart, takes some along if it fetches a tenth more there.
- **The first day.** An old village has a smith if it is big enough to keep one, with some iron on the floor. If ore is the cheaper way for it, his people know how to smelt. Settlers have no smith.

## The iron that was in "goods"
The price of a tool, a cart, a boat and a house already had its iron in it, as goods. That part is taken out, 15 kilos to a good, and the iron is counted in kilos instead.

| | Goods before | Goods now | Iron into the fire |
|---|---|---|---|
| A set of tools | 0.6 | 0.46 | 5.3 kg, of which 3.2 come back from the old set |
| A cart | 2 | 0.43 | 23.5 kg |
| A boat | 7 | 3.9 | 47 kg |
| A hut, a framed house, a brick house | 2, 12, 27 | 1.8, 11.4, 24.6 | 2.4, 9.4, 35 kg |

What is left in "goods" is the steel for the edges, leather, rope, pitch, glass and the rest.

## What is written by hand, and what is not
By hand: how much iron and how much work is in each thing, how much of it rubs off, that a smith wants half a year's iron by him and buys the cheapest way,
that a forge has to pay for itself in ten years, that the nearest smith comes round, that merchants take iron along, and who has a smith on the first day.

Not written anywhere: which towns smelt and which buy, what a kilo costs, how many smiths there are, how long people wait for one, who carries iron where, whether a town forgets
how it is done, and what dear iron does to anything else.

**Not in the rules at all,** though it was so in real life:
- *People at the ore.* The work is done at the smith's bench, with the way added to the hours. Nobody is seen walking to the hills. The island only knows the place (`region.pits`).
- *Lords.* Ore, wood and forges here belong to whoever comes. Bloomeries paid rent.
- *Water power.* Bellows and hammers are worked by hand. A mill could do both.
- *Horseshoes.* Animals wore out more iron than ploughs in some places.
- *Swords and arrowheads.* Wars here use up no iron.
- *Iron lost with a building.* What lies in a ruin or an abandoned town stays there.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| A bloom is 15 kilos and a day's work for one hearth | King on Tudeley, 1330 to 1354: 14.7 kilos |
| A kilo takes 0.075 days of a craftsman here, 0.45 real ones | 20d a bloom at Tudeley, with 3d a day |
| Beginners take about 30 times as long; here 16 | Crew 1991, from a summary. Halving with each bloom is a guess |
| 0.2 cubic metres of wood a kilo, five times that for beginners | Crew: 20 kilos of charcoal, at 7 of wood each |
| A quarter of the places for a town have ore within an hour | A guess, 0.1 to 0.5. Counted on 100 islands: 23%, and 47% within 16 km |
| No ore from further than 16 kilometres | Ten miles (Alsted) |
| 15 kilos cost as much as one good | The same 20d |
| River traders give 11 kilos for a good | A guess: half as much again as at the works. A port asked 1.15 to 1.3 times, a pedlar 1.6 |
| Iron in things: a set 4.5 kilos, a cart 20, a boat 40, nails 2, 8 and 30 | Guesses. A nail of 15 grams from Langeais, about 992 |
| Three tenths are gone when a piece is worn out | A guess. On a farm it comes to 1.4 kilos a hand and year. Karlsson has 100 grams a hectare, about 1.2 |
| 15% burnt off at the forge each time | A guess, 0.1 to 0.3 |
| A set lasts a year on a farm | Cuxham, as before |
| Axe, plough and bench tools last 120, 34 and 120 days of use | The farm's year split up. The three years are a guess |
| Wooden tools do 0.3 of the work | A guess, after Crossley 1981 |
| A forge costs 4 days and 10 goods | An anvil at 20s and bellows at 30s, about 1500. How it is split is a guess |
| It has to pay in ten years | As with a bridge. A guess |
| A smith comes up to two days, for three sets at a time | Guesses |
| Half a year's iron on the floor | A guess |
| 0.02 days for a kilo of nails | A guess: 500 nails in a real day |
| Bare wheels and wooden nails last 0.6 of the time | A guess |
| Merchants take iron along for a tenth more | A guess |

## Expectations, written before the run
Planned: worlds of 40 years with five towns of about 150 people, `new` against `old` (iron switched off), and `noore`, `notrade`, `nonails` and `nokinds`, which leave one part out.

**Not blind.** Small worlds had been seen: about a dozen of half a year to three years with two to four towns, and 40 of 24 days with three towns of 80. What they showed is
noted where it bears on a number. How much ore there is was set by counting islands, before looking at any town. Nothing else was changed to move a result.

1. **How much is used.** 0.4 to 1.2 kilos of new iron a head and year. For England the sources give 0.2 to 0.6, and say it may be two or three times that. Three small worlds: 0.8, 0.9 and 1.0, above
   what I had reckoned by hand (0.45 to 0.57).
2. **Few smiths.** One full year of a smith's work for every 150 to 400 people. One to about 250 is what villages had. Small worlds: 200, 206 and 215.
3. **Ore makes the difference.** Towns with ore within 5 kilometres smelt in 60 to 100% of years, those with 10 to 16 in fewer than 60%. Of the towns that smelted in the first three years
   50 to 95% still do at the end. The rest have lost the people who knew how, and it does not come back by itself.
4. **Iron is dearer without ore.** A kilo costs 1.1 to 2 times as much where nobody smelts. Small worlds: 1.4 and 2.0 over two years, and 3.0 over one, which is outside the range. Goods are dear in the first year, and
   whoever buys iron pays for it in goods.
5. **Some of it travels.** 5 to 30% of all iron is carried by a merchant from one town to another. Small worlds: 14, 16 and 19%. The range is mine.
6. **Small places have no smith.** Towns under 30 people have one on fewer than 20% of days, towns over 60 on more than 95%. Tools for their hands: the small ones at most 15 points below the big ones. If it is
   more, the smith's rounds do not do what they are there for. (Corrected before the run: it said 45 and 80, and that was wrong. On the first day none of 16 villages of about 25 had a smith, 15 of 24 of 30 to 45 had one, and all of
   24 above 50. A village of 40 with its own smith is more than the sources would give, one to 150 or more, but here he makes other goods as well.)
7. **Nobody dies or goes hungry of it.** The change in deaths against `old` has a 95% range that includes none, with an upper end below +10%. The same for days gone hungry, with an upper end below +20%.
8. **Trade between towns.** 0.75 to 1.1 times the journeys of `old`. This one is open. In 40 small worlds of 24 days there were 7.9 against 10.0, the way home counted as well, a difference of -2.1 with a 95% range of -4.5 to +0.3, and 12
   of them had no journey at all against 4. Up to the 14th day nothing that decides a journey differed, except that goods were 1.4% dearer. If the run shows fewer journeys, the cause has yet to be found.

## What it showed
40 worlds of 40 years, six ways, commit a95b4ed, with every other rule of that day on (animals and mills too). In brackets is the 95% range over the worlds; changes against `old` are for pairs of worlds begun alike.

| | Expected | Found | |
|---|---|---|---|
| 1 | 0.4 to 1.2 kilos of new iron a head and year | 0.84 (0.83 to 0.86) | held |
| 2 | One smith's full year for every 150 to 400 people | 216 (211 to 222) | held |
| 3 | Towns with ore within 5 km smelt in 60 to 100% of years, those 10 to 16 km away in fewer than 60%; 50 to 95% of early smelters still smelt at the end | 43% (28 to 58); 3.5%; 55% (34 to 76) | first part **missed**, second held, third cannot be told |
| 4 | A kilo costs 1.1 to 2 times as much where nobody smelts | 1.76 times (1.60 to 1.92) | held |
| 5 | 5 to 30% of all iron is carried by a merchant | 17% (16 to 18) | held |
| 6 | Towns under 30 have a smith on fewer than 20% of days, towns over 60 on more than 95%; tools at most 15 points lower in the small ones | 5%; 96.4% (95.5 to 97.2); 10 points lower | held |
| 7 | Deaths and hungry days: no change beyond chance, upper ends below +10% and +20% | deaths **+7.0% (4.1 to 10.2)**, hungry days **+57% (36 to 85)** | **missed, badly** |
| 8 | 0.75 to 1.1 times the journeys of `old` | 0.80 times (0.74 to 0.86) | held, and at the low end as feared |

**In plain words.** The iron itself behaves as the sources say: under a kilo a head, a smith for about two hundred people, dearer where there is no ore, a sixth of it carried from town to town. Only a
sixth of what smiths use is smelted on the island, and towns sitting on ore smelt less often than I expected: buying from the traders is usually cheaper.

**It costs lives, and that was not expected.** With iron about 7% more people die and hungry days rise by half. There are 7% fewer people after 40 years, and merchants make a fifth fewer journeys.
Tools are scarcer: in towns under 30 people there are tools for 86 hands in a hundred, against 95 before. Leaving nails out (`nonails`) changes nothing; keeping tools as one set (`nokinds`) halves the
extra deaths but not the hunger. **The cause is not known yet.** The two suspects are farms short of a plough, which then get a third as much done, and the missing journeys, which used to move grain.
Until one of them is shown to be the cause and put right, iron is not fit to go on the live site.

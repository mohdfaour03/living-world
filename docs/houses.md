# Houses are built, wear out and fall in: what should follow? (24 December 2026)

Someone watching the map asked why houses appear as soon as they are paid for, and why villages never shrink. Since then a house takes
hands, goods and days, and it stands only while somebody looks after it. `scripts/houses.mjs` counts what that does to a town.

## What the rules say
All of this is in `src/sim/works.ts`, as first written on 24 December. If a rule or a number changes before the run, this page has to change with it.
- **Building.** A house needs days of work and goods. A workshop with two or more hands, one of whom knows how, takes the job on. Up to
  three of its people walk to the site and make no goods meanwhile. The owner pays for the work each day and for the goods as they come.
- **Three kinds.** Posts in the ground with thatch, a timber frame on stone footings, and brick. Framing needs one idea from the list of
  know-how and brick needs another, the hotter kiln. Builders put up the best kind they know and the owner can pay for.
- **Wear.** Every house wears. Those who live under thatch mend it themselves on free days. Other repairs need a builder and an owner with money.
- **The end.** A house left alone falls in after 10, 20 or 35 years, by kind. Those inside have to go. The ruin turns back to grass after as long again,
  or somebody builds on it. A frame also has a life of its own (25, 150 or 300 years), after which only a new house helps.
- **Who starts one.** When fewer than three houses in a town stand empty, somebody with savings orders one to let, or else the town does.

## What is written by hand, and what is not
By hand: that owners mend when they can pay, that they want a better house when they have money to spare, that builders use the best they know,
and that housing is ordered when few houses are empty. Nothing in the rules sets how good a town's houses are, how many stand empty,
how much of the craftsmen's time goes into building, when brick becomes common, or whether a town that loses people loses houses.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| Thatch: 10 years without care, 25 for the posts | Houses with posts in the ground in the colonial Chesapeake (Moser and others 2003). Rebuilt ones stood 15 to 35 years |
| Timber frame: 15 days and 9 goods | Together about £3, the price of a house of three bays (Dyer 1986). How it splits into work and goods is a guess |
| Timber frame: 20 years without care, 150 for the frame | Guesses. Dyer has houses on one plot replaced after about 70 years, others used for 100 and more |
| Thatch: 8 days and 2 goods | A guess. Cheap cottages cost from a sixth to a half of a £3 house (Dyer), and this one costs two fifths |
| Everything about brick (26 days, 20 goods, 35 and 300 years) | Guesses |
| A builder charges a quarter above the wages; at most three to a crew | Guesses |
| A repair costs half the wear times the price of the house | A guess. Dyer's routine repairs cost 5 to 10% of a house, this rule's cheapest is 15%. Saving a neglected house cost 65 to 80%, and here at most 50% |
| An owner acts at 0.3, 0.45 or 0.6 of the way to ruin, with 1.2 to 2 times the price in hand | Guesses |
| Households mend thatch from 14 to 68 years of age, and on one day in six if they have a job | Guesses |
| A job that stands still for 24 days is given up; no more than three houses on the way at once | Guesses |
| A ruin lasts as long as the empty house did | A guess. Stone and mud brick villages in Cyprus took 50 to 70 years to vanish |
| At the start: wear up to 0.6, and frames for the richest three in ten who own their home | Guesses |

`lifehalf`, `lifedouble`, `dayshalf` and `daysdouble` halve and double the two that matter most, how long things last and how much work they take.

## Expectations, written before the run
Planned: 40 worlds of 80 years, five towns of about 150 people, seeds `houses`, against the same worlds under the old rules (`old`).

The ranges come from the sources named, or are marked as mine. They do not come from trial runs. To test the script, six worlds of two small towns had
been run for 4 to 10 years, and their output had been seen. About a dozen more small worlds were searched for faults, which showed how often houses rose and fell. Nothing below was moved to fit them. In the three that wore twice as fast, number 10 came out the wrong way round.

1. **Craft work.** Building takes 4 to 12% of the hours craftsmen work. A house cost about a year of a carpenter's pay (Dyer), upkeep is 2 to 3% of that
   a year (Eichholtz and others 2020), and one house in 70 is replaced each year. That is 4% of a craftsman's year for each house. A town of 150 has
   about 40 houses and 17 craftsmen, which makes 9%.
2. **Upkeep against the price of a house.** Mending and building anew cost 1.5 to 4% a year of what it would cost to put the houses up. Landlords in Paris and
   Amsterdam paid 2 to 3%, though for city houses of the 19th and 20th centuries.
3. **Upkeep against rent.** It takes less than 10% of the rent. That would be wrong for real landlords, who paid 27% in Amsterdam and 33% at the Oxford and
   Cambridge colleges. The fault would be in the rent, which is older than this rule. A year of it comes to half the price of a framed
   house, where Paris and Amsterdam got 7 to 10%.
4. **A town that shrinks loses houses.** In towns at least a fifth below their fullest year, at least a tenth of the houses of that year are gone. Under the old rules none are.
   In three Japanese villages that lost people, households fell by 32 to 46% (Takahashi 2024).
5. **It happens slowly.** Those towns lose 0.3 to 2.2% of their houses a year. Half the house plots of English villages emptied in a century,
   0.7% a year (Dyer), and Wharram Percy lost 0.3% a year at first and 2.2% at the end.
6. **Empty houses do not pile up.** In the same towns no more than a quarter of the houses stand empty. This number is mine. I found no count for a living village.
7. **Building takes months, not years.** Nine new houses in ten are finished within a year of the order. Tenants who agreed to rebuild were given one or two years (Dyer).
8. **Framed houses last a lifetime.** One to two in a hundred fall in or are replaced each year, which is a life of 50 to 100 years (Dyer; Scandinavian longhouses in Fransson).
   The rule says 150 years for the frame, so this is decided by owners who cannot pay.
9. **Neglect starts with empty houses.** At least half of the houses that fall in had nobody living in them. Dyer describes it, the number is mine.
10. **Owners build better.** Of the houses built since the start, those lived in by their owner are framed or brick at least 1.2 times as often as those let to
    tenants. In Buenos Aires good walls were 40% more common in families given title to their land (Galiani and Schargrodsky 2010).
11. **Brick is slow.** From the year a town first knows the hotter kiln, at least 40 years pass in the middle town until half its houses are brick.
    English regions took 40 to 70 years to rebuild (Platt 1994, Hoskins 1953).
12. **Nobody starves for it.** The change in hunger has a 95% range that includes none, and its upper end is below +20%.

Numbers 4 and 12 should come out the same way in all four variants with halved and doubled guesses. If they do not, a guess decides the answer and has to be replaced by a source.

## What it showed

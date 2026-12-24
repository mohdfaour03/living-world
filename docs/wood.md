# Wood is felled, carried and burnt: what should follow? (24 December 2026)

Until now nobody felled a tree. The woods never shrank, houses were framed with timber that came from nowhere, and no home had a fire. Now
every home burns wood each day, somebody has to fetch it, and whatever is built takes trees as well. `scripts/wood.mjs` counts what
that does to a town and to the woods round it.

## What the rules say
All of it is in `src/sim/woods.ts`. This page describes the rules as they were on 24 December. If a rule or a number changes before the run, this
page has to change with it.

- **The fire.** Every home burns wood every day: some to cook, all the year round, and more to keep warm, mostly in winter. A bigger family burns more,
  but two families under one roof burn less than two fires. A draughty house needs more for the same warmth. The stack is counted in
  days of an ordinary home's fire (`logs`).
- **No wood, no warmth.** With too little on the stack to last the day the home is cold (`cold`). A cold home does to people in winter what a house
  no longer fit to live in does: it adds to the winter's danger through the rule in `src/sim/home.ts`. Nobody dies of an empty stack by itself.
- **Fetching it.** When the stack runs low somebody of the family goes: from ten years of age, by daylight, not when ill, and not when work or school is about to
  begin. They walk from the door to the trees over the map, cut, and walk home with the load. That is time out of their day like any
  other, so they are not at home, at the inn or asleep meanwhile. Grown children go for parents over sixty who live elsewhere.
- **Buying it.** A family with twice the savings of the middle adult waits for somebody to bring wood, until it is nearly out. Who has no work goes
  for them and is paid for the hours. When the stack is nearly gone the poor buy too, by the bundle, for a few coins.
- **On the back or on a cart.** They take whichever costs less for a day's fire, their own time counted. A cart belongs to a farm or a
  workshop, which is paid for it and for the horses, and it wears. If none stands in town, or there is no coin for it, or not enough daylight, the
  back has to do.
- **Buildings, tools and carts** are made of the same trees. The timber for a building is felled before the work starts. Where the trees are further than
  usual the job takes more days, where they are nearer fewer. "Goods" are what they were: nothing new is sold.
- **The land.** Everybody cuts at the same piece, the nearest to the middle of town that is worth cutting, as a common wood was cut piece by piece. When it is bare it lies
  in stumps for three years and under young growth until the twelfth, and then it can be cut again, for less than an old wood gives. Stumps and young
  growth can be built on.
- **The first day.** An old town has been cutting all along, so it starts with as much young growth of every age round it as keeps it in wood, and with
  something on every stack. Settlers come to a wood nobody has touched.

## What a tile of wood stands for
**One hectare.** The town's map has no scale of its own, so two things on it were asked. People cross a tile of road in the time it takes to walk 110 metres.
And 35 tiles of field feed 45 people, who needed about a hectare of ploughland each. The houses are drawn far too big for that, and so the
way from the middle of a town to its first trees is longer than it was in a real village: an hour, where half an hour would be more like it. That
makes fetching dearer here than it should be, most of all on foot.

A tile of the island is a square kilometre, a hundred tiles of a town's map. The island's map shows a wood as felled, or as growing back, when most of
the trees on that piece of the town's map are (`region.cleared`).

**What lies beyond the edge of the town's map is never needed.** In 15 towns the map held 1,850 to 2,940 hectares of wood within reach. A town of 150 needs about 60.
So nobody ever goes further, and the island's forests stay as they were except right round the towns.

## What is written by hand, and what is not
By hand: how much a home burns, that somebody goes when the stack is low and how much that matters to them against company or rest, that who has
money waits for a seller, that children go for their parents, that everybody cuts at one place, and the young growth round an old town on the first day.

Not written anywhere: how far the trees are, how much bare land lies round a town, how many hours it takes, who carries and who buys, what a
load costs, whether they take the cart, who sits in the cold, and what a longer walk does to the price of a house.

**Not in the rules at all,** though it was so in real villages:
- *Rights.* Here the woods are everybody's. In England the timber was the lord's, a tenant had a right to dead wood, and newcomers often had none. That
  is what made fuel scarce for the poor, more than any lack of trees.
- *Animals.* They ate the regrowth where nobody kept them out. Here every stump grows back.
- *Peat, dung, furze, hedges.* What people burnt when wood ran short.
- *Hard winters.* Every winter is as cold as the last.
- *Other fires.* The smith's charcoal, the baker's oven, the potter's kiln, the inn and the school. A smith alone burnt what three homes do.
- *Timber trees.* A frame needs older trees than a fire. Here both come off the same piece.
- When a field or a house is laid out where trees stand, the trees are gone and nobody has the wood. That is an old fault, and it is still there.
- The forest on a town's map is not the forest at that place on the island: a town in the woods has no more trees on its own map than one on the plain.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| A home of five burns 3 tonnes a year | England could supply about 1 cubic metre a head in 1550 (Warde). That is what there was, not what was measured. Swedish homes burnt 8 cubic metres early in the 19th century and 13 to 21 in 1920 (Lindmark and Andersson 2010) |
| It goes with the square root of the number of people | A guess. Nepal gives powers of 0.03 to 0.7 (Baland and others), Sweden about 1 |
| Two fifths of it to cook, the rest shared out by the cold of the season | A guess, and the seasons from memory |
| A house no longer fit to live in takes twice the wood to warm | A guess |
| A home without a fire is as dangerous in winter as the worst house | Follows from what the worst house means: as cold inside as out |
| A hectare of old wood: 200 cubic metres | From memory. 100 to 350 |
| It grows by 3.3 cubic metres a year | Warde. Others have 2.25 to 7 |
| Stumps for 3 years, fit to cut again after 12 | The 3 are a guess. Coppice was cut every 7 to 30 years |
| Cutting 1.1 tonnes takes a day | Warde |
| 28 kilos on a back, half a tonne on a cart, 45 minutes to load | Guesses |
| One way to the wood stands for six, with six loads | A day here stands for six real ones |
| Cart and horses cost two days of a craftsman's pay for a day | A guess, from memory of prices about 1400. The one paper on it could not be read |
| Sunrise and sunset in the four seasons | England, from memory, rounded |
| A home likes to have 12 days of fire by it, reckoned by the colder of this season and the next | A guess |
| Who has twice the middle adult's savings lets others go | A guess. Buying costs about twice what one's own time is worth |
| Children under 16 and people over 65 carry half; from 10 to 75 years | Guesses |
| How much people want to go, against company or rest | A guess |
| Timber: 8 cubic metres for a hut, 40 for a framed house, 60 for a brick one | Guesses. A great barn took 480 small oaks (Rackham, second hand). For brick most of it is burnt in the kiln |
| A set of tools 0.1 and a cart 1 cubic metre | Guesses. The walk for so little is left out |
| The days a building takes are right where the trees are an hour away | Counted: 15 towns of 150 people had them 0.99 hours off on the first day and 0.98 over the first year. Dyer's prices are from villages that had been felling for centuries |
| At the start: young growth for the wood the town burns, a tenth more for the rest | Warde has nine tenths burnt |

`needdouble`, `growhalf` and `growdouble` change the two that matter most, how much is burnt and how much grows. `nosell` and `notimber` leave one part out.

## Expectations, written before the run
Planned: worlds of 40 years with five towns of about 150 people, `new` against `old` (no wood at all), and the variants above.

**Not blind.** About two dozen small worlds of one to six years had been seen, two towns each, and two new towns for three years. What they showed is noted
where it bears on a number. Two rules were changed after looking: the poor could not buy at all and old couples sat in the cold for months, and
four fifths of the wood was bought because the bar for buying was low, where in Nepal four homes in five gather their own.
The ranges come from the sources named or are marked as mine.

1. **How much is burnt.** 1.0 to 1.8 cubic metres felled for the fire a head and year, over the whole run. The rule gives 0.9 a head for a home of five, but homes here have three people, and small homes need more a
   head. More than England is thought to have had, less than half of Sweden. Small worlds: homes burn 1.2, and 1.4 was felled over four years. In the first year it is 1.9 to 2.0,
   outside the range, because people fill their stacks. What is felled and not burnt lies on the stacks to the last cubic metre.
2. **How long it takes.** 8 to 24 hours a home and year, which is one to three working days here. With a cart and a near wood it should be 0.6 to 2 days, on foot 3 to
   9 (from Warde and Baland). Small worlds: 12 to 18 hours.
3. **The woods hold.** In the towns that were there from the start 0.25 to 0.6 hectares a head lie in stumps or young growth after 40 years, and the walk is between 0.8 and 1.3 times what it was. A cubic
   metre a head divided by what a hectare gives is 0.3. Firewood by itself did not strip England either (Warde).
4. **Big towns walk further.** Towns of more than 180 people have 1.02 to 1.3 times the walk of towns under 100. More people need more land, but a wood twice the size is not
   twice as far. The range is mine.
5. **Few go cold, and they are the poor.** On fewer than 2% of winter days a home has too little to burn, and for the poorest fifth of homes it happens at least 1.5 times as often
   as for the rest. Mine. With woods open to everybody and people without work who will cut for a few coins, there is little to make it worse. If real villages had
   more of it, the rights left out above are where to look.
6. **Most of it is for the fire.** 8 to 25% of the wood goes into buildings, tools and carts. Warde reckons with a tenth for everything but fuel, Rackham with half.
   Small worlds: 16 to 20%.
7. **Nobody dies of it.** The change in deaths against `old` has a 95% range that includes none, and its upper end is below +10%.
8. **Nobody goes hungry for it.** The same for days gone hungry, with an upper end below +20%. The time comes out of evenings and days off, and farms lose
   no hands to it.

Number 3 should come out the same with `growhalf`, only with about twice the bare land. If the walk then grows without end, a guess decides the answer.

## What it showed
40 worlds of 40 years, four ways, commit 3d32096, with all the other rules of that day on. In brackets is the 95% range over the worlds.

| | Expected | Found | |
|---|---|---|---|
| 1 | 1.0 to 1.8 cubic metres felled for the fire, a head and year | 1.19 (1.18 to 1.19) | held |
| 2 | 8 to 24 hours a home and year | 12.7 (12.5 to 13.0) | held |
| 3 | 0.25 to 0.6 hectares a head in stumps or young growth after 40 years; the walk 0.8 to 1.3 times what it was | 0.45 (0.43 to 0.47); 1.04 times (1.02 to 1.05) | held |
| 4 | Towns over 180 people walk 1.02 to 1.3 times as far as towns under 100 | 1.43 times (1.39 to 1.46) | **missed** |
| 5 | A home is cold on fewer than 2% of winter days, the poorest fifth at least 1.5 times as often | 0.2%; 5.7 times (5.0 to 6.5) | held |
| 6 | 8 to 25% of the wood goes into buildings, tools and carts | 44% (43 to 45) | **missed** |
| 7 | Deaths against `old`: a range that includes none, upper end below +10% | +0.7% (-2.5 to 4.1) | held |
| 8 | Days gone hungry: the same, upper end below +20% | -9% (-29 to 16) | held |

Six held, two missed.

**In plain words.** People fetch about as much wood as English villagers are thought to have burnt, it takes them a day or two a year, and the woods round a town hold: after forty years a town
has cut about half a hectare a head and walks hardly further than at the start. Almost nobody sits in the cold, and those who do are the poor. Nobody dies of it or goes hungrier.

**The two misses.** Building takes far more of the trees than I expected, nearly half. Rackham reckoned with half and Warde with a tenth, so this is within what historians argue about, but the guesses for
how many trees are in a house decide it, and they are guesses. Big towns walk further than I thought.

**What nobody was told.** Without anybody selling wood (`nosell`), people spend a quarter more time fetching it, seven times as many homes go cold, and more die: +4.1% (0.6 to 7.6). That a few coins
to somebody without work keep the old and the busy warm was not written anywhere.

**A fault in this run.** One cart could fetch wood for a dozen people at once (found by a test the same day, and mended in 4b909a3). So hauling was too cheap here, and lines 2 and 5 are likely
to come out somewhat worse when this is run again.

# Houses are built, wear out and fall in: what should follow? (24 December 2026)

Someone watching the map asked why houses appear as soon as they are paid for, and why villages never shrink. Since then whatever stands in a
town has been put up by hands, out of goods, over days, and it stands only while somebody looks after it. The tools and carts people
work with are made in the same workshops. `scripts/houses.mjs` counts what that does to a town, and `scripts/villages.mjs` whether towns grow and shrink.

## What the rules say
Buildings are in `src/sim/works.ts`, tools and carts in `src/sim/tools.ts`, settlers in `src/sim/realm.ts` (`settle`, `outfit`, `plant`). This page
describes them as of 24 December, commit 9d6a367, the version in the large run. What a warmer or a crowded home does is in [homes.md](homes.md).

**Buildings**
- **Building.** A house needs days of work and goods. A workshop with two or more hands, one of whom knows how, takes the job on. Up to
  three of its people walk to the site, no more than there is work for, and make no goods meanwhile. When it is done they go back to the bench the same day. Whoever ordered it pays for the work each day and for the goods as they come.
- **Three kinds.** Posts in the ground with thatch, a timber frame on stone footings, and brick. Framing needs one idea from the list of
  know-how and brick needs another, the hotter kiln. Builders put up the best kind they know that costs no more than the money in hand divided by 1.6.
- **Every kind of building.** Farms, workshops, shops, inns and the town's own buildings are put up, wear and are mended too, and cost by the
  ground they cover. A place that is still being built makes nothing. Parks and the square are the exception: nobody builds them and they never wear.
- **Families who build for themselves.** Who cannot pay 1.6 times the price puts up posts and thatch with their own hands, on days nobody employs them.
  A family without a roof lives on the plot meanwhile, in less comfort, and in winter it costs them health. If no builder comes, or the money runs out, they
  go on by themselves. **They need tools too:** those from their job, or a set lying spare somewhere in town. With bare hands it takes more than twice as long.
- **Who needs a house.** Those without a roof, and couples crowded in with others, look for an empty house, then for kin with room, then for a
  plot. Houses to let are ordered, by somebody with savings or by the town, when more people are looking than houses stand empty.
- **Lanes.** When no lot is left a lane is trodden a little further out. Water, fields and the edge of the map end that, not the streets drawn at the start.
- **Wear.** Everything wears. Those who live under thatch mend it themselves on free days, and keep the worst rain out of a framed house. People
  mend the place they work in during working hours, except the town's own buildings. The rest needs a builder and somebody to pay: the owner, or else the tenant.
  Nobody has an empty house mended.
- **What is still good is used again.** When a sound building makes room for a better one, three quarters of the timber and iron in it go into the new one.
- **Better houses.** An owner who lives in their own house has a better kind built when they can spare the money, however sound the old one
  is. A year's bread comes first, children still to marry have a claim as good as the house, and what the old house would still fetch is lost ([hands.md](hands.md)). A landlord does so only when the house is worn anyway. **This writes part of expectation 10 in by hand.**
- **The end.** A house left alone falls in after 10, 20 or 35 years, by kind. Those inside have to go. The ruin turns back to grass after as long again,
  or somebody builds on it. A frame also has a life of its own (about 25, 100 or 300 years), after which only a new house helps. A
  place where people work never falls in while it is in use. It leaks, and a leaking barn loses up to 1.4% of its food a day instead of 0.3%.

**Tools and carts**
- **Tools.** Everybody on a farm or in a workshop works with a set of tools, and so does a founder who is still putting up the barn. Workshops make them, in hours that would otherwise make other goods.
  They wear out with use, and a farm buys new ones out of its till. Without any, 43% of the work gets done. A farm that cannot buy makes its own, slowly.
- **Carts.** A cart is made the same way and wears out on the road. A merchant hires one from the farm or workshop that owns it. Where there is none
  they carry what one back can bear, a tenth of a load, and ask the place that can best afford it to order a cart.

**New towns**
- **Why they leave.** No room for another field or another house, a worn-out soil, or too little work. Passing 230 people is no longer a reason.
- **What they take.** Food for the road and eight days more, and nails, bought in the town they leave with a grant from its chest and half their own money. If
  the barns cannot spare the food they stay at home. Nobody sets out in winter.
- **Bare ground.** Each household pegs out a plot and camps on it. A farm for every 25 people and a workshop come first. The town hall, inn, school and
  clinic are pegged out and built when there is money for them.

**Known faults.**
- Towns live partly off strangers. A workshop sells whatever stands on its shelf beyond two goods a hand to river traders for about two coins. Under the old rules about
  70% of all goods went that way, and still more than half does. The coins that come in are most of what makes money grow, nearly double in ten years.
  Letting shops keep the goods made them a third cheaper, but people did not buy more, and more died, because the coins were missing. So the fault is older and larger than this page.
- A town moves from huts to framed houses in ten to fifteen years. English regions took 40 to 70. The rule under "Better houses" is too simple.

Five faults found by the tests on 24 December (settlers' tools, half-built halls, robbed loads, movers' food, drinks where there is no inn) are mended.

## What is written by hand, and what is not
By hand: that owners and tenants mend when they can pay, that people who own the house they live in want a better one when they have money to spare, that
builders use the best they know, that a family without a roof finds one or builds one, that a spare set of tools is lent for nothing, that landlords build when people are looking, that a place replaces
the tools it has worn out, that a merchant with too much to carry asks for a cart, and why and with what settlers set out.

Not written anywhere: how good a town's houses are, how many stand empty, how much of the craftsmen's time goes into building and tools, how well
equipped a town is, when brick becomes common, whether a town that loses people loses houses, and whether a new town lives.

**Not in the rules at all,** though it was in real villages: stone and tiles have no place they come from (they are "goods", like cloth and pots). Nails are iron that a smith has worked, and tools are axes, ploughs and
bench tools, since [iron.md](iron.md). Timber comes from the woods now ([wood.md](wood.md)), and neighbours help ([hands.md](hands.md)). What this page showed was measured before that.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| Thatch: 10 years without care, 25 for the posts | Houses with posts in the ground in the colonial Chesapeake (Moser and others 2003). Rebuilt ones stood 15 to 35 years |
| Timber frame: 20 days and 12 goods | Together about £3, a carpenter's pay for a year and the price of a house of three bays (Dyer 1986). How it splits into work and goods is a guess |
| Timber frame: 20 years without care, 100 for the frame, a third more or less from house to house | Dyer has houses on one plot replaced after about 70 years, others used for 100 and more. The 20 years are a guess |
| Thatch: 8 days and 2 goods | A guess. Cheap cottages cost from a sixth to a half of a £3 house (Dyer) |
| Everything about brick (35 days, 27 goods, 35 and 300 years) | Guesses |
| Other buildings cost by the ground they cover, against a house of three tiles by two | A guess |
| A builder charges a quarter above the wages; at most three to a crew | Guesses |
| A repair costs 0.3 to 0.8 of the price of the house, times the wear | Dyer: a few shillings on a £3 house for a worn roof, two thirds of the price or more for a neglected one. The line between them is a guess |
| People act at 0.3, 0.45 or 0.6 of the way to ruin, with 1.2 to 2 times the price in hand | Guesses |
| People see to roofs and walls from 14 to 68 years of age, and on one day in six if they have a job | Guesses |
| A hut can go up without goods, for 2.6 more days of work each | At a bench a good takes 1.3 days (counted in nine towns); twice that on site is a guess |
| Three quarters of the goods in a sound building go into the next | Two old houses were put up again for about £2 each where new timber would have made it £3 (Dyer 1986). One case, and our reckoning |
| A job that stands still for 24 days is given up, unless a family lives on the plot. The town builds one thing at a time | Guesses |
| The town keeps 150 coins and six days' wages in its chest, a business six days' wages in its till | Guesses |
| More than six to a house is crowded; one house in twenty stands empty between tenants; three weeks' rent in hand to move | Guesses |
| A lane is 7 tiles long, or 10 for a farm | A guess |
| Living on a building site costs 0.05 of comfort a day, and 0.01 of health a day in winter | Guesses. The second is what having no roof cost already |
| A leaking barn loses up to 1.1% more of its food a day | A guess |
| A ruin lasts as long as the empty house did | A guess. Stone and mud brick villages in Cyprus took 50 to 70 years to vanish |
| At the start: wear up to 0.3 for what is in use, up to 1 for empty houses, frames of any age, and framed houses for the richest three in ten who own their home, and for barns and workshops | What is in use is mended at 0.3, so the first day looks like any other. The barns after Dyer, the rest guesses |
| A set of tools: 0.7 days and 0.6 goods, worn out in a year on a farm | The accounts of the manor of Cuxham for 1316-17: 326d for ploughs, some 30d a head. The number of heads is our reckoning |
| In a workshop it lasts three years | A guess |
| With bare hands 43% of the work gets done | Felling with a stone axe took 3.6 times as long as with a steel one (Saraydar and Shimada 1971). That half of all work turns on the tool is a guess |
| Hardened edges make tools last up to 1.65 times as long; farmhands make their own at a third of the speed | Guesses |
| A cart: 4 days and 2 goods, worn out after 96 days on the road | The price is a guess near Dyer's 4s. The wear is from what Cuxham spent on its carts |
| A back carries 40 meals or 2.5 goods, a cart 420 or 26 | 18 kg over 30 km a day (Rodrigue). The weight of a meal is a guess |
| Settlers: 20 to 34 people and at most a quarter of the town, food for the road and eight days, at most 40% of what the barns hold | Guesses |
| A farm for every 25 settlers, and one workshop | Guesses |

`lifehalf`, `lifedouble`, `dayshalf` and `daysdouble` halve and double the two that matter most, how long things last and how much work they take.
`noshops`, `notools` and `noneed` switch one part of the rules off, to see which part does what.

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
    **This no longer counts as evidence.** A rule that came after it lets people who own the house they live in build better as soon as they have the money, and makes landlords
    wait until the house is worn. So the rules now write part of the answer in by hand. If it holds, that shows only that the rule does what it says.
11. **Brick is slow.** From the year a town first knows the hotter kiln, at least 40 years pass in the middle town until half its houses are brick.
    English regions took 40 to 70 years to rebuild (Platt 1994, Hoskins 1953).
12. **Nobody starves for it.** The change in hunger has a 95% range that includes none, and its upper end is below +20%.

Numbers 4 and 12 should come out the same way in all four variants with halved and doubled guesses. If they do not, a guess decides the answer and has to be replaced by a source.

**The twelve above were published before any run, in commit 5922acc, and stand as they were.** The rules have moved since. A framed house now costs a
third more, its frame lasts 100 years and not 150 (number 8 still speaks of 150), a small repair costs less and a late one more, tenants
pay for repairs too, houses are ordered by need, and farms, workshops, the town's buildings, tools and carts have to be made as well. That last
adds costs which 1 to 3 did not reckon with, and hunger (12) now answers for all of it together.

## More expectations, for what was added
Written on 24 December, after the rules and before their author had seen any large run. A run of 40 worlds was already going, and nobody had told the author what
it showed. Not blind: a few dozen small worlds of up to 12 years had been seen. In them tools and carts took 3 to 7% of craft work, farms paid 2 to 7% of
wages for them, and in most pairs more people died than under the old rules. Nothing below was moved to fit that.
Numbers 12 to 16 come from `houses.mjs` (`new` against `old`), 17 to 22 from `villages.mjs` (`base` against `old`, 40 worlds of 40 years).

13. **Making tools.** Tools and carts take 2 to 6% of the hours craftsmen work. My sum: a town of 150 has about 30 farmhands and 17 craftsmen, who wear out some
    36 sets a year, and a cart. That is 29 of 680 days. I found no figure for a whole village.
14. **Paying for them.** Farms pay 3 to 8% as much for tools and carts as they pay in wages. Ploughs were 6.1% of all outgoings at Cuxham in 1316-17, and ploughs
    and carts with the horses' shoes 11.5%, at Forncett in 1272-73 12.4%. **Weak evidence:** the price of a set was worked out from Cuxham. What can fail is that farms
    can afford them.
15. **Few go without.** On an ordinary day at least nine hands in ten have a set. The number is mine, and two small worlds had already shown 97%.
16. **Nobody dies of it.** Deaths per 1,000 people a year rise by less than a tenth against the old rules, at the upper end of the 95% range, and stay between 20 and 30.
    Villages that did pay for their houses and ploughs had 29.9 (north-eastern Japan in the 18th century, Hayami). The tenth is mine. The small worlds
    point the other way. If this fails, look first at what people died of and at which part of the rules does it, and do not touch the prices.
17. **Towns swing less.** The usual change in ten years, in towns of 100 people or more, is 9 to 21%, and 40 to 60% of the changes are falls. Three Japanese villages of 190
    to 400 people changed by 7 to 16%, half of it downward (Takahashi 2024). Ours are smaller, and chance weighs more in a small town, so I raised
    that by a third. Under the old rules it was 32%.
18. **Houses are lost as well as gained, everywhere.** Of every 1,000 houses 2 to 10 a year are no longer there the next, and none under the old rules. Wharram Percy lost 3 to 22 and
    English villages 7 in the bad century (Dyer), but not every town here is shrinking.
19. **People stay about as they did, but more move than die.** Of the grown people of a town 45 to 60% are still there ten years later, and of the rest more have moved away than died. At
    Elmdon 52% were still there, 36% had moved and 12% were dead (1851 to 1861). Under the old rules it was 54, 23 and 23%. Nothing in the new rules is aimed
    at this. If more still die than move, the fault is older.
20. **Fewer new towns.** 0.5 to 2.5 are founded in a world in 40 years, against 2.9 before, because settlers now have to find their food first. A guess. In
    two small worlds, their soil worn out on purpose, every party stayed at home for that reason, so it may well be none.
21. **New towns are slow and can fail.** Of the new towns 60 to 95% are still there after ten years, and the middle one has less than twice the people who set out. Before,
    97% were still there and they went from 42 to 97 people in ten years, because 49 finished houses stood waiting. Hutterite colonies, which are good at this, grow by 4.1 to 4.5% a
    year, or by half in ten years (Dunbar and Sosis 2018). The share that survives is a guess.
22. **Towns still end seldom.** At most 0.3% of town-years end in a town being given up. In Germany it was 0.13% a year from 1300 to 1500, a bad age.

Numbers 16, 18 and 21 are the ones to look at first. 16 says whether the rules cost lives they should not, 18 whether the question that began all this has been
answered, and 21 whether bare ground is a fair start or a death trap. In the one settlement followed day by day, a third of the 34 settlers were dead or gone after
a year, and a single farm did not feed them. In another, 26 settlers were 35 people after three years.

## What it showed
Two runs on 24 December, both of the rules as they stood in commit 9d6a367. `houses.mjs`: 160 worlds of 20 years, not the 40 of 80 years that were planned, because an effect of a tenth
cannot be seen in 40 worlds. `villages.mjs`: 40 worlds of 40 years. In brackets is the 95% range, found by drawing whole worlds again. *Held* or *missed* means the whole
range lies on one side of the line, *cannot tell* that it lies on both.

| | Expected | Found | |
|---|---|---|---|
| 1 | Building takes 4 to 12% of craft work | 7.4% (7.2 to 7.6) | held |
| 2 | Upkeep costs 1.5 to 4% a year of what the houses cost | 3.98% (3.83 to 4.11) | cannot tell |
| 3 | and less than 10% of the rent | 9.6% (9.2 to 10.0) | cannot tell |
| 4 | A shrunken town has lost at least a tenth of its houses | 19% (18 to 20) | held |
| 5 | It loses 0.3 to 2.2% of them a year | 1.85% (1.62 to 2.07) | held |
| 6 | and no more than a quarter stand empty there | 30.0% (29.2 to 30.8) | **missed** |
| 7 | Nine new houses in ten are done within a year | 94.8%, half of them in 9 days | held |
| 8 | Of 100 framed houses 1 to 2 a year fall in or are replaced | 1.71 (1.56 to 1.87) | held |
| 9 | Nobody lived in at least half of those that fell in | 96.7% (96.4 to 97.0) | held |
| 10 | Owners build better, at least 1.2 times as often | 0.69 times (0.67 to 0.70) | **missed** |
| 11 | At least 40 years until half of a town is brick | 32 of 753 towns got there, in 8 to 16 years | cannot tell, 20 years are too few. It points the wrong way |
| 12 | Hunger does not change | +54% (39 to 72), from 0.7 to 1.1% of people on a given day | **missed** |
| 13 | Tools and carts take 2 to 6% of craft work | 4.4% (4.3 to 4.4) | held |
| 14 | Farms pay 3 to 8% of their wages for them | 4.6% (4.5 to 4.6) | held |
| 15 | Nine hands in ten have a set of tools | 98.0% (98.0 to 98.1) | held |
| 16 | Deaths rise by less than a tenth | +16.5% (14.1 to 19.3) | **missed** |
| | and stay between 20 and 30 per 1,000 a year | 23.1, against 19.8 before | held |
| 17 | The usual change of a town in ten years is 9 to 21% | 32% (29 to 35) | **missed** |
| | and 40 to 60% of the changes are falls | 51% (48 to 55) | held |
| 18 | Of 1,000 houses 2 to 10 a year disappear | 10.3 (9.9 to 10.8), and none before | cannot tell; the figure is just outside |
| 19 | 45 to 60% of grown people are still in town after ten years | 49% (47 to 51) | held |
| | and of the rest more have moved than died | 25.8% against 25.0% | cannot tell |
| 20 | 0.5 to 2.5 new towns in a world | 3.0 | **missed** |
| 21 | 60 to 95% of new towns are there after ten years | 92% (87 to 96) | cannot tell |
| | and the middle one has less than twice the people who set out | 81 people from 35 | **missed** |
| 22 | At most 0.3% of town-years end a town | 0.10% (0.05 to 0.17) | held |

**Towns now grow and shrink where you can see it.** Before, not one town in 40 worlds ever had fewer houses than the year before. Now that is so in a quarter of all years. When people leave, their houses
fall in and grass grows over them. When they come, somebody has to build. Over ten years 46% of towns grow by more than a tenth and 27% shrink by more than a tenth.

**Houses get better with time, but too fast.** On the first day two in three are posts and thatch. After 20 years one in three is, half are framed and 15% are brick. English regions took 40 to 70 years for that kind of change.

**It costs lives, and not only at the start.** From the sixth to the twentieth year deaths are 19% higher (16 to 22). Of the 3.3 extra deaths per 1,000 people a year 1.8 are the
everyday risk of worn bodies, 1.0 is violence and 0.5 is hunger. Bread is 10% dearer, people own fewer comforts, and there are 4% fewer births. Before, houses and tools were free, so the old figure was no measure of
what is right. 23.1 is nearer to real villages (29.9 in north-eastern Japan). That is a reason to accept it and no proof that each part of it is right.

**Draughty and crowded homes make no difference to all deaths together** (23.1 with that rule, 23.2 without), as it was meant to be ([homes.md](homes.md)). Who dies, and when, was not looked at.

**What is wrong, then.** Owners build worse than landlords (10), which goes against the source. In four worlds looked at house by house, 86% of the 85 houses that private landlords
had built were framed or brick, and 58% of the 347 that owners had built to live in. It looks as if the well-off build to let and the poor put up their own huts, so this
compares rich with poor and not owners with tenants. Buenos Aires compared families who were equally poor. New towns fill up all eight places on the map (20) and grow too fast (21). Towns swing half as much again as they should (17), as they did before.

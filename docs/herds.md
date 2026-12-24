# Oxen, cows and hay: what should follow? (24 December 2026)

Until now fields were ploughed and carts were drawn by nothing. No town had an animal, though carts were paid for "with horses" and people knew how to manure a field.
Now oxen draw the plough and the cart, cows give milk and calves, somebody makes hay for the winter, and an animal is bought, sold, inherited, and in the end eaten.

## What the rules say
The rule is in `src/sim/herds.ts`. The cattle market is in `src/sim/economy.ts` and the milk in `src/sim/care.ts`, beside what was there about markets and
small children. If a rule or a number changes before the run, this page has to change with it.

- **Whose they are.** A farm's team belongs to the farm. Every other animal belongs to a person, stands where that person lives, moves with them, and goes to their
  heir. When a town is given up the farms' animals are shared out among those who leave. Settlers bring what is their own and nothing else.
- **At the plough.** A farm with an ox for each of its people, up to eight, gets done what it always did. With fewer, part of the land is dug, and with none at all the same people get 69%
  of the work done. Thin oxen do half as much as fat ones.
- **On the road.** A cart needs two oxen from the farm that can best spare them, and they are away from the plough until the cart is back. Without two oxen in town there is
  no cart to be had. A cart that fetches firewood takes them for the hours it is out.
- **Hay.** Grass grows from the end of April to the end of October. For the other half of the year each animal eats a day's hay a day. A farm's people mow before they do anything else in June, until there is
  enough. A household mows on days when nobody employs its people. Where everybody is too old or too young somebody without work does it for a day's pay.
- **Too little of it.** When the grass stops they reckon: what the hay will not carry to spring at seven tenths of full feed is killed, calves first and cows last. What still goes short gets thin, gives
  less milk, has fewer calves, falls ill more often, and dies.
- **Pasture.** There is no field for each cow. The herd of a town grazes the nine square kilometres round it on the island's map, less what is under corn. A plain feeds more than a wood or a hill. A
  bigger herd leaves less for each, and when there is not enough all of them get thin.
- **Milk.** The small children of the house drink first. What is over goes to homes with small children that can pay for it, at the price of bread, and the rest is butter and cheese for the house.
  A child in a home without a cow and without money gets bread or nothing, as before.
- **Buying and selling.** A household sells the bullocks it has raised and any cow beyond two. One that has neither two days' bread nor the price of it sells every cow.
  Who has most money buys first. When buyers go home without an animal the price goes up by a hundredth a day, and when sellers do it goes down, but not below what the meat is worth. Merchants with a sold
  load buy where cattle are cheap and drive them home. Farms with oxen over lend them to others by the day.
- **The end.** Animals past work are killed for the meat. A household that starves, and can neither buy bread nor sell the animal, eats it. Meat is food like any other.
- **Dung.** Knowing how to manure a field only helps as far as there are animals to do it with.
- **Murrain.** Once in 200 years on average a cattle plague comes to a town, and a merchant who buys cattle there takes it home with him.
- **The first day.** An old village has a team on every farm and 11 cows for a hundred people, with whoever has most money.

## What is written by hand, and what is not
By hand: what an animal eats, gives and weighs, how often it calves and dies, how much less gets done without a team, how many animals a farm or a household would like and the most it will pay,
who is served first, that calves are killed before cows, that whoever starves eats the animal, that a murrain comes at all, and the herd of the first day.

Not written anywhere: who has animals after the first day, how many there are, what they cost, how many homes have milk, how much land goes unploughed, whether a new farm finds oxen, how
much is lost when carts are away, and how long a town needs to get over a murrain.

**Not in the rules at all,** though it was so in real villages:
- *Horses.* All draught animals are oxen. By 1300 many small farmers ploughed with horses, and most carts had them.
- *Sheep and pigs.* So there is no wool and no bacon. The field `sheep` is always 0. Sheep mattered most of what is missing here.
- *Straw and oats.* All winter feed is hay. At York in 1373 two thirds of the cost was straw. A farm mows for about a fiftieth of its year because of it, where it should be about a hundredth.
- *The daily work.* Nobody spends time on milking, herding, mucking out or carrying water. For the milking alone that would be about a hundredth of all work.
- *Bulls.* One is taken for granted.
- *The season.* Digging loses the same share all year. In truth there are a few weeks to sow in, and a man digs about a hectare in that time. That would make a farm without oxen worse off than here.
- *Rights.* Anybody's cow may graze. In England most labourers had no right to the common (Shaw-Taylor), and it was the lord who had the meadow.
- *Beasts stolen, or strayed into the corn.* Whoever leaves the island takes theirs along.
- Calves are not sold, nobody sets out only to buy cattle, and what a merchant has bought counts as standing at his home while he is still on the way.

**What children get.** Before this, no child here had milk from an animal: what `care.ts` called milk is the mother's, or another nursing woman's. That stays as it was. Cow's milk comes on top, for bread. No source
was found on how much better children do in a home with a cow, so no such effect is written in. Milk helps a child here only by filling it.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| Without animals 46% more time for the same land | Digging 50 days a hectare against 5 for ploughing (summary of a French study), two thirds of the land dug once against 1.33 ploughings (Langdon 1982), 57 days of work a hectare here. Another source has digging four times as slow and not ten, which would give less |
| A full team is an ox a head, at most 8 | Cuxham in Langdon 1982, for the same land and people: 5 as the lord's were worked, 14 as his tenants kept them |
| Two animals before a cart, and two over on a farm | Guesses |
| Thin oxen do half the work | Three days' ploughing a week (Loudon, in Collins 2010) |
| Of a hundred 4.3 oxen and 5.2 cows fall ill and die in a year, 8 and 12 are killed when past work | Biddick on Peterborough about 1300, read at second hand |
| 7 of a hundred young ones die in a year | Biddick has 10 for calves. A guess for the three years together |
| 0.75 calves a cow and year | Biddick: 0.71 to 0.86 |
| Three years to grow up | Claridge, for horses |
| A cow gives 500 litres a year | Pretty 1990 has 550 to 685 for well-kept ones, Biddick about 420 |
| Most of it from April to September | A guess |
| An ox or a cow gives 160 kilos of meat, a calf 60 | Guesses. A thin one gives up to 40% less, also a guess |
| 7.5 kilos of hay a day | A guess |
| Three days of work for a tonne of hay | A guess |
| 1.6 hectares of rough grass for a grown animal | Collins 2010 |
| How much of a wood, a hill and so on is grass | Guesses |
| Thin in eleven weeks without any feed, and up to 21 times as likely to die | Guesses |
| Seven tenths of full feed has to do in winter | A guess |
| 66 coins for an ox and 50 for a cow on the first day | 11s 6d (Farmer, in Langdon) and about 9s from memory, at 3d for a craftsman's day |
| The price moves by a hundredth a day | A guess |
| A farm pays at most what an ox saves in a year, a household at most two years' milk and half its money | Guesses |
| A household keeps two cows at most | The right that went with a cottage (Shaw-Taylor) |
| 1.25 coins a day to hire an ox | What keeping one cost (Langdon) and a quarter more, a guess |
| A merchant wants a fifth for the drive | A guess |
| Two grown animals a farmhand for full dung | A guess. It is about what the first day has |
| 62 of a hundred cattle die in a murrain | Slavin 2012, on 1319 and 1320 |
| It lasts twelve days here and comes once in 200 years | Guesses |
| 11 cows for a hundred people on the first day | 54 million gallons of milk for 4.75 million people (Broadberry), divided by what a cow gives |

`HERDS.dig` stretches what is lost without a team. 0.5 and 2 are worth a run each, for that is the number that matters most.

## Expectations, written before the run
Planned: worlds of 40 years with five towns of about 150 people, with animals and without, and with `dig` at 0.5 and 2.

**Not blind.** About a dozen runs of two to five years had been seen, of five small worlds with three or four towns each, some of them while the rule was still changing. The ranges below were written after those, and before six pairs of two years with and without animals, the last thing seen (`ash`, `elm`, `fir`, `bay`, `oak`, `yew`, four towns each; `ash` and `elm` had been run with earlier versions of the rule as well).
Two rules were changed after looking, because they did what no family would:
households with bread money killed their calves on the first hungry day, and old couples lost their cow every autumn because nobody could mow for them.
The ranges come from the sources named or are marked as mine.

1. **Oxen.** 12 to 30 for a hundred people after 40 years. The first day has about 20. Small worlds: 8 to 25, and 17 to 20 in the six pairs. Below that breeding does not keep up with what dies, and then the cows are the reason.
2. **Homes with a cow.** 10 to 40% of all homes. The first day has about 20%. Small worlds: 6 to 37%, and it drifts apart between towns. The middle of the homes with a cow has more money than the middle of those without, by
   at least half. For England before 1350 I would guess 45%, but I found no count.
3. **Milk.** 2 to 6% of all that is eaten. The rule gives 4.4% at 11 cows for a hundred people. Milk and meat together were 5.6 and 5.9% in two small worlds.
   Four homes in five with small children had milk of a morning, and the poorest third hardly less than the richest (0.78 against 0.84 and 0.90): what a child drinks costs little, and the cows give enough for all of them.
4. **Work on the land.** 85 to 97% of what it would be with full teams, over all farms and years. Small worlds: 80 to 100%, and 86 to 92% in the six pairs, where between a tenth and a quarter of all farms had no ox of their own to pull. New farms start without an ox and are the reason for most of it. The range is mine.
5. **Oxen get dearer.** The price of an ox is between 1 and 3 times what it was on the first day, against the price of bread. More farms want more teams, and cows breed slowly. Mine. Small worlds: up to 3 times, before bread is taken out.
6. **Bread is dearer.** By 0 to 20% against no animals. The land yields less where teams are short, and milk and meat make up for only part of it. Mine. In the six pairs it was dearer in five,
   2.18 against 1.92 coins on average, which is 13%.
7. **Hunger.** More days gone hungry than without animals, by 0 to 50%. This is the one to watch. In the six pairs three went up and three down, but one went from 0.9% to 5.3% of all days, and the mean from 1.0 to 1.6%. Six say little.
8. **Deaths.** The change has a 95% range that includes none, and its upper end is below +15%.
9. **After a murrain** a town has its oxen back in 8 to 20 years. England took 10 to 15 (Slavin, weakly). A run of 40 years with five towns sees one, on average, so this needs more than one world.

If number 6 or 7 comes out above its range the first thing to ask is whether new farms can get oxen at all, and not what the loss without them is.

## What it showed
40 worlds of 40 years, with animals and without, commit e2b625e, with every other rule of that day on (iron and mills too). In brackets is the 95% range over the worlds; changes are for pairs of worlds begun alike.

| | Expected | Found | |
|---|---|---|---|
| 1 | 12 to 30 oxen for a hundred people after 40 years | 29.3 (25.7 to 33.1); cows 20.9, from 11 on the first day | held, at the top |
| 2 | 10 to 40% of homes have a cow, and they have at least half as much money again | 33.8% (28.9 to 39.3); 55 times the money of the middle home without | held; the gap is far larger than I wrote |
| 3 | Milk is 2 to 6% of all that is eaten | 6.1% (5.5 to 6.8); 82% of homes with small children have milk of a morning | just above |
| 4 | Work on the land is 85 to 97% of what full teams would do | 94.0% (92.5 to 95.2) | held |
| 5 | An ox costs 1 to 3 times the loaves it cost on the first day | 1.38 times (1.21 to 1.58) | held |
| 6 | Bread 0 to 20% dearer than without animals | +8.6% (4.9 to 12.1) | held |
| 7 | Days gone hungry 0 to 50% more | +15% (-2 to 36) | cannot tell; the figure is inside |
| 8 | Deaths: a range that includes none and ends below +15% | **+6.5% (3.0 to 10.5)** | **missed** |
| 9 | A town has its oxen back 8 to 20 years after a murrain | one murrain in 1,600 town-years, back in 3.2 years | cannot tell |

Five held, one missed, three cannot be told or are just outside.

**In plain words.** Herds neither die out nor overrun the island: after forty years there is an ox for every three or four people and a cow in a third of the homes. Cows end up with the rich, far more than I
expected, and still four homes in five with small children have milk, the poorest hardly less than the richest. Small children die less often with animals (-6.5% in the 160-world run of the same day).

**What it costs.** The land yields 6% less than with full teams, bread is a twelfth dearer, and 6.5% more people die. Three quarters of the days on which a farm has nothing to pull fall in a farm's first two
years: **a new farm starts without an ox, and two in five new farms have none to hire either.** That is the cause the page named in advance, and it is a rule, not nature: nobody who founds a farm thinks of
the team, nobody lends for one, and a farm may only buy while its till holds the price and three days' wages. A way of deciding that lets a founder see what a farm needs would do more than another rule
about oxen ([by-hand.md](by-hand.md)). Until then the animals are held back with iron and mills.

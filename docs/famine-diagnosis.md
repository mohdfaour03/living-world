# Why do famines hit so hard? (23 December 2026)

Nothing in the simulation has been changed for this. `scripts/famine.mjs` measures who goes hungry and when, and asks "what if"
by switching one thing off in a throwaway copy of the rules.

## What the rules say
- About once in 13 years a drought strikes every town at once and cuts harvests by 85% for roughly 8 to 31 days. A year has 48 days.
- Farms keep at most 9 days of food per person. Anything above that is sold down the river the same day, cheaply.
- While a drought lasts, no caravan leaves and the council cannot buy grain from outside.

## Expectations, written before the 40 worlds were run
Only one tiny world with no drought in it had been looked at. It sold 39% of its harvest down the river.

1. More than half of all hunger falls in a drought or the 24 days after one.
2. In most of it the shop is bare: people lack food to buy, not money to buy it with.
3. In the year before a drought, towns sell off more food than the drought then costs them.
4. Letting barns keep everything (`barns`) cuts hunger by more than half.
5. Keeping roads open in a drought (`roads`) helps less than `barns`, because the neighbours are short of food as well.

`nodrought` shows how much hunger is left when droughts never happen. These variants look for causes. They are not proposals: a barn
with no limit is no more realistic than one that sells everything.

## What happened
40 worlds of twenty years, 792,748 person-years. On a given day 0.9% of people were starving.

1. **Missed, narrowly.** 49.9% of hunger fell in a drought or the 24 days after, not more than half.
2. **Withdrawn.** The shop looked bare for 58% of the hungry, but the script looked at 6 in the morning, just before the daily delivery,
   when shelves are emptiest. The second run looks at noon. The amount of hunger and the what-ifs are not affected.
3. **Held.** Towns sold off 45 meals a head in the year before a drought, which then cost them 36.
4. **Failed, and the wrong way round.** Barns with no limit raised hunger by 25% (95% range +6% to +49%). They helped in droughts, but
   grain became so cheap that farms shrank, and meals grown fell from 2.8 to 2.1 a head a day. Ordinary bad years then hurt more.
5. **Did not arise.** Open roads made no clear difference (+5%, range -8% to +18%). Neighbours were short too, and councils had only
   about 10 coins a head, the price of three imported meals.

Without droughts, hunger fell by 47% (range -56% to -37%). So about half of it has some other cause.

## Second question: why do people go hungry in ordinary times?
Many of the hungry had coins while the shop had food, and 54% were under 16. Two things in the rules could explain part of this.
- Someone who has the price of one loaf sets off to buy it, but may only spend 80% of their purse in the shop, so they come away with
  nothing. Because they "can pay", they never borrow, lean on friends or beg either. The two rules contradict each other.
- A hungry grown-up with an empty pantry eats at the tavern before thinking of bread for the household.

Expectations, written before this was measured. One tiny world had been tried, and in it the shop was often bare while there was
still food elsewhere in town, so barns and taverns are now counted apart.
1. In ordinary times, at least a third of the hungry live with food within reach: a grown-up at home could buy it, or they could.
2. The loaf contradiction accounts for 5 to 15% of hunger in ordinary times, and removing it (`loaf`) lowers all hunger by about that.
3. Most hungry children live with a grown-up who has some money. Few are orphans.

## What the second run showed

The same 40 worlds, looked at each day at noon. Shares are of the hungry in ordinary times, away from droughts.

1. **Held, just.** 36% had food within reach: it was already at home (13%), or a grown-up there could buy a little (16%) or plenty (6%).
2. **Failed.** The loaf contradiction accounts for 1.5%, and removing it changed nothing we can measure (-0.3%, range -19% to +23%).
3. **Failed.** Only 22% of hungry children live with another grown-up who could buy food. Few are orphans (0.8%), as expected.

The largest group in ordinary times (34%) had already eaten and was recovering. In droughts 84% of the hungry faced a bare shop.

## Is a famine here too deadly?
No. A drought costs a town about 29% of a normal year's harvest, and 1.2% of its people starve during it or in the 24 days after. In
the Great Famine of 1315-17 English harvests fell by roughly 40%, and estimates of the dead run from 10% to 15%
([Wikipedia](https://en.wikipedia.org/wiki/Great_Famine_of_1315%E2%80%931317) and the studies it cites; most of those deaths were from
disease). So "why do famines hit so hard?" was partly the wrong question, and softening them to lower crime would have been tuning.

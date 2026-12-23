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

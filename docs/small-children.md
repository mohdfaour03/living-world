# Who keeps small children alive?

A small child that has lost its mother was in no more danger here than any other (22 deaths in 605 years, 1.02 times). In real early societies it always is.

## The cause
Children under five fed themselves. Whenever one was hungry it took bread from the cupboard, from the day it was born, whether or not anybody was in the house. No child was nursed, and giving birth was
without danger. With nobody needed, nobody could be missed.

## The rule (`src/sim/care.ts`)
- **Milk.** A mother who is there nurses her child: all it needs for half a year, less and less until it is weaned at 15 to 24 months. It costs her 675 and later 460 kcal a day beside the 2,400 she needs
  ([FAO 2004](https://www.fao.org/3/y5686e/y5686e00.htm)). A woman in the same house with a child of her own at the breast can give half (a guess).
- **Bread** has to be handed to a child under five by somebody of about eight or more who is in the house.
- **Protection.** Without milk children die 14.4 times as often in the first half year, 1.8 to 2 times as often after it, up to two years
  ([Sankar et al. 2015](https://bora.uib.no/bora-xmlui/handle/1956/11852)).
- **Childbirth** kills 5 mothers in 1,000 births, more when they are weak: England 1800 to 1850 ([figures by period](https://pmc.ncbi.nlm.nih.gov/articles/PMC1633559), found by search, not read in full).

No rule asks whether a child has lost its mother. That makes this a fair check, because it was not used to build the rule: in The Gambia over 25 years
[children whose mother died were 4.66 times likelier to die](https://pubmed.ncbi.nlm.nih.gov/28225798/) (3.15 to 6.89). The danger was in the first two years; above two none could be shown.

Both parts can be switched off, and then two small worlds of two years come out exactly as version 22.

## Expectations, written before the run
160 new worlds of 20 years, five ways: `base` (version 22), `milk` (no danger in childbirth), `care` (all of it), `handhalf` and `handdouble` (the protection of milk halved and doubled).
1. `base`: motherless children under five in no clear danger (range includes 1).
2. `care`: under two years, motherless children die 2 to 10 times as often as those with both parents.
3. `care`: from two to five, no clear difference (range includes 1).
4. `care`: losing a father is less dangerous than losing a mother.
5. Deaths in the first year rise by less than a quarter, since nearly all have a mother. They stay **far below** the
   [200 or so in 1,000 of Sweden in the later 1700s](https://journal.ep.liu.se/hygiea/article/download/5757/4548/25402). That is a gap of its own, and this rule will not close it.
6. Hunger changes by between -15% and 0: infants no longer eat bread, their mothers eat more.
7. 5 to 9 mothers in 1,000 births die.
8. As many people at the end as in `base`, give or take 5%.
9. The danger under two stays above 1.5 times with `handhalf` and below 15 with `handdouble`.

## What it showed

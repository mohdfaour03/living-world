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

- **One table.** A household shares what there is (`CARE.table`). When there is less in the house than a meal for everybody, the hungriest eat first, until all are equally full.
  Whoever has had their part finds nothing more until the others have caught up. A grown-up who eats at the inn or buys lunch takes home what the children under twelve are short of,
  if there is money and food for it. See "The empty cupboard" below.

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
160 worlds of 20 years, five ways each. All 800 finished. In brackets is the 95% range, found by drawing whole worlds again.
*Held* or *missed* means the whole range lies on one side of the line. *Cannot tell* means it lies on both.

| | Expected | Found | |
|---|---|---|---|
| 1 | `base`: no clear danger for motherless children under five | 1.3 times (1.1 to 1.4) | **missed** |
| 2 | `care`: 2 to 10 times under two years | 5.6 times (4.9 to 6.3) | held |
| 3 | `care`: no clear difference from two to five | 2.0 times (1.7 to 2.2) | **missed** |
| 4 | `care`: losing a father is less dangerous than losing a mother | 1.6 (1.4 to 1.8) against 2.7 (2.4 to 2.9) | held |
| 5 | Deaths in the first year rise by less than a quarter, and stay far below 200 in 1,000 | +4% (0 to +8); 74 in 1,000 (72 to 76) | held |
| 6 | Hunger changes by between -15% and 0 | -19% (-29 to -9) | cannot tell; the figure itself is outside |
| 7 | 5 to 9 mothers die in 1,000 births | 4.9 (4.4 to 5.4) | cannot tell; the figure is just under |
| 8 | As many people at the end, give or take 5% | +1% (0 to +2) | held |
| 9 | Under two years, above 1.5 with `handhalf` and below 15 with `handdouble` | 3.8 (3.3 to 4.4) and 9.7 (8.7 to 10.7) | held |

Five held, two missed, two cannot be told.

**In plain words.** Before, a baby did not need its mother. Now it does. Under two, a motherless child dies five to six times as often as
one with both parents. Without the rule there was no such danger under two (1.2 times, 0.9 to 1.5).

**The two misses say something about the old rules, not about this one.** The top of this page says a motherless child was in no more
danger than any other. That rested on 22 deaths. With 236 deaths it is wrong: such children already died somewhat more often. It shows only
after their second birthday. Children who lost their father died more often too, and by as much. So losing either parent already went with danger
above two. Why was not measured. It may be poverty, or that sickness and hunger strike a whole house at once. The new rule may add a
little to it or nothing: 1.2 times as much as before (1.0 to 1.4). In The Gambia no danger could be shown above two, so this is a gap.

**How much of this did we put in by hand?** A good deal. The rule says a baby without milk dies 14.4 times as often, and nearly every baby
that loses its mother loses all its milk. That such babies die 16 times as often (14 to 18) in the first half year is therefore no
discovery. That the danger fades with age is put in as well. Expectation 7 only checks that the code does what it was told: the 5 in 1,000
is ours. What was left to come out by itself: how many orphans there are, whether somebody in the house can still feed them, and that the
rest of the world hardly moves.

**Against the real figure.** In The Gambia motherless children up to ten died 4.66 times as often (3.15 to 6.89). Here it is 2.7 times
under five, or 3.1 (2.8 to 3.4) when children of the same age are compared. That is the low end. But our babies fare worse at the start: 16 times
in the first half year, against up to 7 times in the first month there. Nobody outside the house can feed an orphan here. (There was no animal milk either when this was measured. Cows give some since [herds.md](herds.md).)

**Did anything get worse?** Nothing beyond chance with the rule as it stands.
- Deaths under five: +5% (0 to +11). It may be chance, but a rise is what the rule should bring, and up to a tenth cannot be ruled out.
- All deaths: -1% (-4 to +2). Deaths from 15 to 45: -6% (-13 to 0), although some mothers now die in childbirth.
- Children under five who starve: a third fewer (-48% to -11%). Births: +2% (+1 to +3).

Seventeen things were compared, so one of them would be expected to look unusual by luck alone.

**The guesses.** Halving or doubling the protection of milk changes the size of the danger (3.8, 5.6 and 9.7 times) but not the conclusion.
Doubling does do harm: first-year deaths rise by 19% (15 to 24) and deaths under five by 16% (10 to 22). So the size depends on that number, and only
the direction is safe. That a second nursing woman gives half was a guess too, and it was not tested.

**One thing the page above does not say.** The rule also made small children's meals smaller. They used to take half a loaf whatever
their age; now a newborn's meal is a quarter and a four-year-old's a half. So part of the fall in hunger comes from smaller meals and not from
nursing. How much was not measured.

**Verdict: adopt it as it is.** It removes a real fault, does what was asked where it was aimed, and does no harm that can be shown.
It does not finish the subject. Still open: why children over two who have lost either parent die twice as often, and milk from outside
the house.

The report's arithmetic was checked from the raw worlds with separate code. The dangers, first-year deaths, childbirth, hunger, births and
people came out the same. The report does not print a figure for all under two, so those three come from the separate code alone. The worlds
were run before houses had to be built by hand: the two rules have not been tried together.

## The empty cupboard (added later)
**The fault.** Deaths of small children followed the price of bread far too closely. Within a town, a price 10% higher went with about 13% more deaths of children under five over that year and the next.
In southern Sweden from 1749 to 1859 it went with about 4% more deaths between one and nine years
([Dribe, Olsson and Svensson 2009](https://lup.lub.lu.se/search/files/6173347/1524898), Table 3: 0.15 in the same year and 0.29 in the next).

**The cause.** Whoever came to the cupboard first took a whole meal, or nothing if there was less than one. The last bit, too little for anybody, stayed there for days. Small children cannot shop or go to
the inn. So they starved in houses where the parents had eaten that day, some of them with hundreds of coins.

**The rule** is "One table" above. Equal shares are the least that can be said for a family. It is thought that parents go short first so that children eat
(McIntyre and others 2003, already used for who goes to the shop), and nothing here says that. The rule was not fitted to the Swedish figures.

### Expectations, written before the run
160 worlds of 20 years, with the rule and without it (`scripts/houses.mjs`, `new` and `notable`; `scripts/cradle.mjs`, `table` and `care`).
1. Fewer children under five starve: by a fifth or more.
2. Grown-ups starve a little more often, but fewer people starve in all.
3. The link between bread and the deaths of small children gets weaker, but stays above the Swedish one. The town's whole harvest still goes to whoever is first at the market, and that is not touched.
4. Deaths in all: between -5% and +2%.
5. From two to five, losing the mother is no longer 2.0 times as dangerous but less.

### The first try made it worse
160 worlds of 20 years, commit 3e51c79. The rule then gave everybody who sat down the same part of a meal. Three of the five expectations failed and none can be called held:

| | Expected | Found | |
|---|---|---|---|
| 1 | A fifth fewer small children starve | +47% (20 to 78) | **missed** |
| 2 | Fewer people starve in all | hungry on a given day +8% (-3 to 19) | cannot tell |
| 3 | A weaker link between bread and their deaths | 1.97 (1.80 to 2.17) against 1.72 (1.52 to 1.89) | **missed** |
| 4 | Deaths in all between -5 and +2% | +0.6% (-1.9 to 3.4) | cannot tell; the figure is inside |
| 5 | Losing the mother from two to five less dangerous | 2.1 times against 2.0 | **missed** |

**Why.** Each serving was fair and the day was not. A grown-up who had had half a meal was still hungry and came back for another part, over and over. In homes short of food 17% of all meals were taken by
somebody who had eaten within the hour, against 1% under the old rule. Small children wait to be fed. The old rule had also kept the last bit of food for them by accident, because it was too little for anybody else.
Now what is shared is the food and not each serving. In six small worlds small children and grown-ups in such homes were about equally full afterwards (0.42 and 0.44, against 0.37 and 0.46).

The same five expectations stood for the second try, on the same worlds.

### What the second try showed
160 worlds of 20 years, twice, commit d52a094. In brackets is the 95% range.

| | Expected | Found | |
|---|---|---|---|
| 1 | A fifth fewer small children starve | -42% (-56 to -27) | held |
| 2 | Grown-ups starve a little more often, but fewer people in all | in all -31% (-44 to -20); those over five +1% (-31 to 40) | held for all together; cannot tell for grown-ups |
| 3 | A weaker link between bread and the deaths of small children, still above the Swedish one | 1.46 (1.25 to 1.66) against 1.72 (1.52 to 1.89); in Sweden 0.43 | above Sweden: held. Weaker: cannot tell, the ranges overlap |
| 4 | Deaths in all between -5 and +2% | -3.2% (-5.8 to -0.9), and -2.9% (-5.4 to -0.5) in the other set | cannot tell; the figure is inside |
| 5 | Losing the mother from two to five less dangerous | 2.0 times (1.8 to 2.4), as before | **missed** |

**In plain words.** Fewer small children starve, and it is not paid for by anybody else. Children without a mother are helped as much as the others, so the gap between them stays.
Deaths of small children still follow the price of bread more than three times as closely as they did in Sweden.

**The next suspect was cleared.** Expectation 3 blamed whoever is first at the market. In four worlds of twelve years that is not it: when the shelves were bare, all cupboards together
held a tenth of a day's food per head beyond that day. The town was out of food. Two thirds of those starving did so while there was bread on sale. The next section says why.

## A child's coins (added last)
**The fault.** In two worlds of ten years everybody who starved at noon was sorted by what kept them from eating. About half had eaten that day and were getting better. Of the others,
the largest group (35% and 47%) had healthy grown-ups at home without a coin, while a child of five to thirteen held enough for several loaves. Children beg and are given
coins, and orphans inherit. But nobody under twelve can buy bread here, and nothing let the parents have the money. A child with a few coins even stopped begging.

**The rule** (`purse`). Who goes to market can also spend what the children under fourteen in the house have, once their own coins are gone. A hungry child under twelve begs whether it has coins or not,
because it cannot buy anything with them. This is written in by hand: nobody here decides whether to hand over their coins.

### Expectations, written before the run
160 worlds of 20 years, `scripts/cradle.mjs`, `purse` against `table`. Not blind: twelve worlds of six and eight years were run first. Almost nobody starved any more beside a child with coins,
but hunger as a whole went **up** in nine of the twelve. In the eight where droughts were counted there were by chance more than three times as many with the rule as without, so these worlds decide nothing.
1. From five to fifteen, fewer go hungry: by 15% or more.
2. Small children under five: between -20% and 0.
3. Grown-ups: between -5 and +5%. **If their hunger rises by more, something is wrong with the rule and it stays off until the reason is known.**
4. Deaths in all: between -3 and +1%.

### What it showed
160 worlds of 20 years, twice, commit fccaf7f, with every other rule of that day on. In brackets is the 95% range.

| | Expected | Found | |
|---|---|---|---|
| 1 | From five to fifteen, 15% fewer go hungry or more | -48% (-53 to -43) | held |
| 2 | Small children: between -20% and 0 | -10% (-18 to -1) | held |
| 3 | Grown-ups: between -5 and +5% | -2% (-14 to 12) | cannot tell; the figure is inside |
| 4 | Deaths in all: between -3 and +1% | -4.5% (-6.9 to -2.4) | cannot tell; the figure is better than expected |

**In plain words.** Half as many children of school age go hungry, nobody else is hungrier, and about one person in a thousand fewer dies each year. The twelve small worlds that pointed the
other way were chance. The rule stays on. Fewer die than the starved alone explain (about a fifth of the gain): a hungry year also weakens people, and they die of something else.

# Why small towns have more crime (23 December 2026)

## Found before changing anything
- Theft for the thrill of it does not vary much with town size. Theft from hunger does, and it sits in hungry towns with dear food.
- Between 29% and 76% of hungry thieves, by island, could afford food. All of them stole because the market was shut, although the
  comment on that rule says someone with coins waits for morning.
- Towns shrink in famines (91 to 60 people, 81 to 58). So many small towns are small because they starved.
- Ruled out: overhead. Small towns do have more public staff (19% of workers against 10%), but towns that begin small
  are not hungrier than big ones. Staffing was left alone. (The part about hunger was wrong: see the second look below.)

## The change
Only someone who cannot pay steals from hunger. No number was added or altered.

## Predictions, written before the change was run
1. Hunger thefts by people who could pay when they decided fall to none.
2. Hunger thefts fall by roughly a third to three quarters.
3. Theft for the thrill of it stays about the same per head.
4. Hunger and deaths do not rise noticeably.
5. Crime per head falls most in small towns, so the power rises from about -0.5, but does not reach the real 1.16, because
   famine still shrinks towns and drives theft at once.

## What happened
Predictions 1 to 4 were checked on six islands of seven years, 5 on ten islands of twenty years, before and after the change.

1. **Held.** Hunger thefts by people who could pay went from 3.6 per 100 people a year to none.
2. **Failed.** Hunger thefts fell by 23% (8.1 to 6.2), less than the third to three quarters predicted.
3. **Held.** Theft for the thrill of it stayed about the same (4.1 to 3.9).
4. **Held overall.** Hungry people 7.7% to 6.7%, deaths 2.0 to 2.1 per 100 a year. Single islands swung widely: one went from 54
   starved to 1, another from 4 to 32.
5. **Half held.** Crime fell most in small towns, but the power did not move: 0.15 before, 0.13 after (real about 1.16).

| Offences per 100 people a year | Before | After | Change, with 95% range |
|---|---|---|---|
| Towns under 80 people | 41.2 | 20.0 | -21.2 (-54.1 to -3.4) |
| Towns of 180 or more | 11.2 | 10.3 | -0.9 (-2.4 to +1.2) |
| All towns | 15.8 | 12.1 | -3.8 (-6.5 to -1.2) |

So people who could pay were a real cause, and small towns still have about twice the crime per head of big ones.

## The power is a shaky measure
The ranges come from redrawing the ten islands at random. The power after the change could be anywhere from -0.02 to 0.66, and
the change in it anywhere from -0.15 to +0.52. Five islands gave -0.46 for the old version and five others gave +0.24. Earlier
figures from five islands, including the fall from -0.26 to -0.46 between versions 19 and 20, were within chance.
What is safe to say is that it is well short of the real figure.

## Is hunger really what is left? (second look, 23 December 2026)
`scripts/crime.mjs` splits offences by motive on 40 worlds of twenty years: hunger, the thrill of it, and robbery on the road or raids on
neighbours' farms. No rule is changed. Expectations, written before the run, after trying two tiny worlds:

1. Hunger theft is about half of all offences, and at least 2.5 times as common per head in towns under 80 as in towns of 180 or more.
2. Theft for the thrill of it is about as common per head in every size of town: its power is between 0.85 and 1.15.
3. Without hunger theft the power would be near 1, which still fails the exam (1.03 or more). So two things are wrong, not one: famine
   pulls the power far down, and nothing here makes bigger towns more criminal, as they are in life.
4. A few disasters decide it: the worst 5% of town years hold more than half of all hunger theft.

### What the 40 worlds showed

290 towns, 4,997 town years.

| Offences per 100 people a year | Hunger | Thrill | Road and raids | All |
|---|---|---|---|---|
| Towns under 80 people | 15.5 | 6.5 | 2.0 | 24.0 |
| 80 to 120 | 9.9 | 7.0 | 1.7 | 18.6 |
| 120 to 180 | 3.8 | 6.3 | 1.0 | 11.1 |
| 180 or more | 2.1 | 6.7 | 1.1 | 9.9 |

1. **Half held.** Hunger theft is 7.3 times as common per head in small towns (range 4.9 to 10.2), but it is 37% of all offences, not half.
2. **Held.** Theft for the thrill of it has a power of 0.91 (0.81 to 1.01).
3. **Half held.** Without hunger theft the power is 0.80 (0.71 to 0.88): it still fails, but it is below 1 and not near it.
4. **Failed, narrowly.** The worst 5% of town years hold 46% of hunger theft, not more than half.

With 40 worlds the power for all offences is 0.23 (0.10 to 0.36), against a real figure of about 1.16.

**Which way round is it?** Both. After a year with more than 5% of its people starving a town is 7% smaller. But towns that were small three
years earlier also starve about twice as often (1.26% against 0.57%), and towns first seen small, mostly newly founded ones, have 3.7
times the hunger theft. The first look, which ruled this out, had too few towns to see it.

## Third look: why small towns go hungry, and whether thieves are known
One known reason why cities have more crime is that a thief there is less likely to be caught or recognised; it explains at most a fifth
of the difference ([Glaeser & Sacerdote 1999](https://www.nber.org/papers/w5430), abstract). Here, the chance of being caught rises with
the number of people in the shop, and whether any of them knows the thief makes no difference.

A caution about the exam question itself: its 1.16 comes from modern American cities of many thousands to millions. Our towns have 50 to
300 people. The question stays in the exam, but a miss here says less than a miss on village life would.

Expectations, written before the run and after trying two tiny worlds:
1. Towns founded later stand on poorer land than the first towns, and that is why they are hungrier.
2. Among the first towns, small ones grow as much per head as big ones but have more lean years, because they have fewer farms to share out
   good and bad luck.
3. People in the shop know the thief less well in bigger towns.
4. Even in the biggest towns, though, someone present usually knows the thief, so recognition can explain little at this scale.

### What the third look showed

| Size three years earlier | Starving | Meals grown a head a day | People on farms | Land | Soil | Land x soil |
|---|---|---|---|---|---|---|
| Under 80, first towns (only 42 town years) | 1.72% | 1.7 | 22% | 0.47 | 1.02 | 0.48 |
| Under 80, founded later | 1.23% | 2.5 | 23% | 0.57 | 1.02 | 0.58 |
| 80 to 120, first towns | 1.20% | 2.0 | 21% | 0.51 | 0.98 | 0.50 |
| 180 or more, first towns | 0.57% | 3.2 | 29% | 0.76 | 0.69 | 0.52 |

1. **Half held.** Founded towns do stand on poorer land (0.57 when under 80, against 0.68 for the average first town). But it is not why
   they are hungry: big towns have worn their soil down, and land times soil comes out about the same.
2. **Failed.** Small first towns grow far less per head, not the same. They do have more lean years.
3. **Held.** In the shop, familiarity with the thief falls from 0.46 in towns under 80 to 0.23 in towns of 180 or more.
4. **Held.** Only about one theft in ten happens among strangers alone, in every size of town.

The clearest difference is hands: 21% to 23% of people in small towns work on farms, against 29% in big ones.

## Fourth look: too many officials in a hamlet?
The rules give every school, clinic and town hall at least two workers, however small the town. In a village of 60 that is about six of
some 35 workers. The first look noticed this (19% of workers against 10%) and set it aside because small towns did not look hungrier.
They are, so it is back. The what-if `staff` staffs public buildings in proportion to the town, with no minimum.

Expectations, written before the run:
1. In towns under 80, public work takes at least 1.5 times the share of workers it takes in towns of 180 or more.
2. `staff` lowers starving in towns under 80 by 10% to 40%, and hunger theft there with it. Freed hands have to find farm work first, so it
   will not close the gap.
3. In towns of 180 or more nothing noticeable changes.
4. The power of all offences rises, but stays far below 1.

### What the fourth look showed

| 16 to 64 year olds, % | Farm | Workshop | Shop and tavern | Public | No job | Starving |
|---|---|---|---|---|---|---|
| Towns under 80, as it is | 34.6 | 14.5 | 24.7 | 16.4 | 11.4 | 1.80% |
| Towns under 80, `staff` | 37.0 | 15.9 | 26.1 | 10.3 | 12.5 | 1.50% |
| Towns of 180 or more, as it is | 49.1 | 18.5 | 15.2 | 10.3 | 12.7 | 0.61% |

1. **Held.** Public work takes 1.6 times the share in small towns.
2. **Failed.** Starving in small towns went from 1.80% to 1.50%, but that could be chance (change -0.30, range -0.89 to +0.29). Hunger theft
   there did not fall (15.5 to 18.6 per 100, change +3.1, range -3.3 to +9.6).
3. **Failed.** Starving in big towns fell slightly (0.61% to 0.39%, range -0.41 to -0.02).
4. **Not shown.** The power went from 0.23 to 0.28 (change +0.04, range -0.16 to +0.24).

So the rule was **not** changed. ~~Officials are not what keeps small towns hungry.~~ (Wrong: 40 worlds were too few to see it. With 160 they are
part of it: see the tenth look.)

## Fifth look: why do idle people not farm when food is short?
One worker in nine has no job, even in towns where people starve. Food can only be grown by someone a farm has hired. A farm adds a job only
when it is full and holds 14 days of wages, while its owner takes out a fifth of everything above 7 days of wages each day. The code also has
a remark that a struggling business "shrinks back", but no rule does it: the number of jobs in a shop or tavern never falls.

Expectations, written before the run:
1. On hungry days in towns under 80, most farms cannot take anyone on: they are full, or have no money to hire.
2. The barrier is mostly money, not the limit of 10 hands to a farm.
3. In small towns farms offer less than any other work, so people with a choice go elsewhere.
4. Towns that have shrunk by a fifth or more keep a larger share of their people in shops and taverns than towns of the same size that have not.

### What the fifth look showed

| Farms on hungry days, % | Full, too poor to add a job | Full, at the limit of 10 | Vacancy, no money | Hiring | Idle and well people in town |
|---|---|---|---|---|---|
| Towns under 80 | 69.7 | 9.4 | 5.8 | 15.1 | 4.5 |
| 80 to 120 | 50.1 | 38.6 | 4.5 | 6.7 | 8.2 |
| 180 or more | 70.3 | 21.6 | 3.2 | 4.8 | 17.7 |

1. **Held.** On hungry days 85% of farms in small towns cannot take anyone on, with 4 or 5 healthy people idle.
2. **Held.** In small towns the barrier is money for 76% of farms and the limit of 10 hands for 9%.
3. **Failed.** Farms in small towns pay 5.6 a day, more than workshops (5.0) and about the same as shops (5.8).
4. **Held.** Towns under 80 that used to be larger keep 33% of their workers in shops and taverns, against 23% in those that did not.

This is so in every size of town and on ordinary days too. Small towns suffer most because each has only two farms or so.

## The change being tested: work for grain
Branch `work-for-grain`. Someone aged 14 to 64 with no job, a thin pantry and too little money to fill it can work the land of the nearest farm
that has room, and is paid the farm's usual wage in grain at the day's price, never more than they brought in. In English manorial accounts
from 1270 to 1440 pay in kind, mostly grain, was the largest part of most labourers' pay
([Claridge, Delabastita & Gibbs 2024](https://eprints.lse.ac.uk/125597/), abstract).

It adds no new number. "Thin pantry" and "too little money" are the limits the shopping rule already uses, the wage and the 10 hands to a
farm were there before, and extra hands make everyone on a crowded farm less productive, as hired hands already did.

Predictions, written before the 40 worlds were run and after trying one tiny one:
1. Starving falls by at least a quarter over all towns, and proportionally less in droughts than in ordinary times, since there is little to reap.
2. In towns under 80 starving falls by at least a third, and the 95% range leaves out zero.
3. Hunger theft in towns under 80 falls by at least a third.
4. The power of all offences rises to between 0.4 and 0.8. It still fails, because nothing here makes bigger towns more criminal.
5. The share of people with no job rises by up to 2 points, as some get by on grain for a while.
6. With half or double the pay (`grainhalf`, `graindouble`), starving in small towns still falls. If it only falls at the going wage, it is tuning.

### What the test showed

The same 40 worlds of twenty years, each run with and without the rule. Changes are with their 95% range.

| | As it is | Work for grain | Change | At half pay | At double pay |
|---|---|---|---|---|---|
| Starving, towns under 80 | 1.80% | 1.32% | -0.48 (-1.05 to +0.06) | 1.28% | 1.51% |
| Starving, towns of 180 or more | 0.61% | 0.51% | -0.10 (-0.28 to +0.05) | 0.48% | 0.69% |
| Starving, all towns | 0.92% | 0.82% | -0.10 (-0.29 to +0.09) | 0.73% | 1.00% |
| Hunger theft per 100 a year, under 80 | 15.5 | 9.9 | -5.7 (-10.7 to -1.3) | 11.2 | 12.0 |
| Power of all offences | 0.23 | 0.25 | +0.02 (-0.17 to +0.19) | 0.32 | 0.21 |

1. **Failed.** Starving fell by 11% over all towns, not a quarter, and that could be chance. Droughts were not measured apart in this run.
2. **Failed.** In towns under 80 it fell by 27%, not a third, and the range includes zero.
3. **Held.** Hunger theft in towns under 80 fell by 36%, and the range leaves out zero.
4. **Failed.** The power did not move.
5. **Held.** The share with no job rose by less than one point in small towns (11.4% to 12.1%).
6. **Not shown.** Starving in small towns was lower at half and at double pay too, but neither is clear of chance.

On the exams' ten worlds two answers got worse. Marriage goes with 76% less crime instead of 64% (about 35% in reality), a change larger
than chance: the rule mostly ends thefts by married people. The link between growth and size also worsened, which could be chance.

So the rule was **not** adopted. It stays on its branch. Farms short of money are real, but they are not shown to be what keeps people hungry.
The mistake was to fix a barrier before counting how many of the hungry stood behind it. That count is the next step.

## Sixth look: whom could work have fed?
`scripts/famine.mjs` now sorts the hungry by what the hands at home are doing: whether there was food to buy, whether anyone could pay, and
if not, whether someone fit to work had no job and a farm had room.

Expectations, written before the run and after trying the script on two tiny worlds:
1. In towns under 80 in ordinary times, at most 15% of the hungry are in a home with a jobless hand and a farm with room. That is all that
   work for grain could ever have reached.
2. Of homes that cannot pay, more have every fit person in a job than have someone jobless.
3. In those working homes a full day's pay buys less than the 1.65 meals a day a grown-up needs, for each person at home.
4. In droughts and just after, at least two thirds of the hungry face an empty shop, in towns of every size.

### What the sixth look showed

40 worlds. Shares of the hungry, counted once a day at noon.

| | Under 80, ordinary times | Under 80, droughts and after | Larger, ordinary times | Larger, droughts and after |
|---|---|---|---|---|
| Had already eaten since, still weak | 47.9% | 68.0% | 59.5% | 70.4% |
| Nothing in the shop | 2.9% | 21.3% | 3.6% | 25.0% |
| Food at home, or someone there could buy it | 26.1% | 6.8% | 23.2% | 3.5% |
| Cannot pay, nobody at home fit to work | 1.0% | 0.1% | 1.1% | 0.1% |
| Cannot pay, everyone fit to work has a job | 15.1% | 3.4% | 6.7% | 0.7% |
| Cannot pay, a jobless hand and a farm with room | 6.8% | 0.5% | 5.2% | 0.3% |
| Cannot pay, a jobless hand but no farm with room | 0.1% | 0.1% | 0.8% | 0.0% |

1. **Held.** Work for grain could have reached 6.8% (range 5.2% to 8.3%) of the hungry in small towns in ordinary times.
2. **Held.** 15.1% were in homes where everyone fit to work has a job, against 6.9% with someone jobless.
3. **Held.** In those working homes a full day's pay buys 1.38 meals for each person in small towns and 1.21 in larger ones, before days off.
4. **Failed as counted here.** 21% to 25% faced an empty shop, because those who had eaten since were sorted out first. Counting the empty shop
   first, as in the second famine run, it is 84%.

**What "starving" means here.** Hunger is checked at midnight, and an empty stomach then marks someone as starving until a later midnight finds
them fed. That takes about a day without food, so these figures are closer to "went a day without eating" than to starvation as doctors
use the word. Death by hunger takes far longer and is rare: 0.17 per 100 people a year.

Leaving out those who had eaten since, **half of the hungry in ordinary times had food within reach.** That is the largest group by far.

## Seventh look: why does food within reach not reach them?
Two rules could explain it.
- A grown-up who is not hungry shops for the home only with the price of three loaves in hand. A hungry child at home makes no difference.
- A hungry grown-up with an empty pantry and enough coin eats at the tavern, whoever is waiting at home.

What-ifs: `notice` lets anyone who can pay for one loaf shop when the pantry is empty. `bread` sends someone who shares a home to the market
instead of the tavern. `family` is both.

Expectations, written before the 40 worlds. One tiny world of three years had been tried: hunger there went from 1.3% to 0.2% with
`notice`, 1.9% with `bread` and 1.0% with `family`.
1. At least 60% of those with food within reach are under 5, who cannot shop, and in most cases there is money at home but no meal.
2. `notice` lowers hunger in ordinary times by at least a quarter, and the 95% range leaves out zero.
3. `bread` alone makes no change larger than chance, and `family` is no better than `notice`.
4. In and after droughts `notice` changes hunger by less than 10%.
5. In towns under 80 `notice` lowers hunger by at least a fifth.

### What the seventh look showed

40 worlds. Changes against the same worlds as they are, with their 95% range.

| | `notice` | `bread` | `family` (both) |
|---|---|---|---|
| Hunger in ordinary times | -2.6% (-20.3 to +18.1) | -4.2% (-20.5 to +15.7) | -16.7% (-35.2 to +5.8) |
| Hunger in towns under 80 | -11.9% (-33.3 to +16.9) | -4.5% (-29.6 to +29.6) | -12.5% (-37.0 to +23.6) |
| Hungry with food in reach, per 1000 people a day in ordinary times (1.15 now) | 0.91 | 0.96 | 0.71 |

1. **Failed, narrowly.** 56% of those with food within reach are under 5, not 60%. As expected there is almost never a meal at home (1.4%).
2. **Failed.** `notice` changed hunger in ordinary times by -2.6%, not a quarter.
3. **Held.** `bread` made no change larger than chance, and `family` is not clearly better than `notice`.
4. **Held.** In and after droughts `notice` changed hunger by 7% (7.6% to 8.1% of people), which could be chance.
5. **Failed.** In towns under 80 the change was -11.9%, not a fifth, and could be chance.

**The test is too small for what it is asked.** With 40 worlds the range is about 20% either way in ordinary times and 27% in towns under 80.
So "could be chance" here, and in the fourth look and the work-for-grain test, means *not shown*. It does not mean *no effect*. Those changes
stay out because nothing showed they work, not because they were shown to fail. 160 worlds bring the range down to about 10% and 14%.

## Eighth look: the same question on 160 new worlds
`family` reached the people it was meant for, and its effect on all hunger is too small for 40 worlds to settle. It is run again with
`notice` on 160 worlds with new seeds, since the old ones suggested the idea. Work for grain is not run again: it can reach only about 7% of the
hungry, which 160 worlds could not show either.

Expectations, written before the run:
1. `family` lowers hunger in ordinary times by at least 10%, and the 95% range leaves out zero.
2. It lowers the number of hungry people with food within reach by at least 30%.
3. `notice` lowers hunger in ordinary times by less than `family` does.
4. In and after droughts neither changes hunger by more than 10%.

Decided in advance: `family` is built as a rule, and put through the tests, both exams and the halved and doubled numbers, only if the first
holds. If it does not, both are dropped.

### What the eighth look showed

160 new worlds of twenty years, 3.1 million person-years. Changes with their 95% range.

| | `notice` | `family` |
|---|---|---|
| Hunger in ordinary times | **-17.0%** (-26.1 to -7.2) | **-18.0%** (-25.7 to -9.8) |
| All hunger | -21.4% (-30.5 to -11.6) | -19.0% (-28.1 to -8.6) |
| Hunger in towns under 80 | -15.7% (-28.3 to -1.0) | -10.7% (-24.4 to +5.6) |
| Hungry with food in reach, per 1000 people a day in ordinary times (1.12 now) | 0.76 | 0.70 |
| Starved to death, per 100 a year (0.20 now) | 0.13 | 0.13 |

1. **Held.** `family` lowers hunger in ordinary times by 18%, and the range leaves out zero.
2. **Held.** Hungry people with food within reach fell by 38%.
3. **Held in name only.** `notice` did less than `family`, by one point, which means nothing.
4. **Failed.** In and after droughts `notice` lowered hunger by 12% (8.6% to 7.6% of people). No range was worked out for this.

**One departure from what was decided in advance.** The plan was to build `family`. `notice` alone does all of the work that can be seen, so only
`notice` is built. The rule against eating at the tavern first has nothing to show for itself and is dropped.

## The change being tested: an empty pantry is reason enough to shop
Branch `one-loaf`. Until now a grown-up who was not hungry went for bread only with the price of three loaves. The rules already treated an
empty pantry as urgent, but someone with coin for one or two loaves never got that far. Now whoever can pay for one loaf goes when the pantry
is empty. Low-income mothers go short themselves so that their children eat
([McIntyre et al. 2003](https://www.cmaj.ca/content/168/6/686)); here a mother could have coins, a hungry child and no thought of the shop.

"Empty" (less than one meal) and the share of a purse people will spend were in the rules before.

Predictions, written before the run, on 160 more new worlds:
1. Hunger in ordinary times falls by at least 10%, and the 95% range leaves out zero.
2. It still falls with "empty" halved (`emptyhalf`) or doubled (`emptydouble`), and with coin for two loaves needed (`twoloaves`): all three
   lower, and at least two of them beyond chance.
3. Hunger theft falls in towns under 80. The power of all offences moves by less than 0.15, so that exam question still fails.
4. In the exams, no answer falls to a fail by more than chance (99% range, as there are 19 answers).

Decided in advance: the rule is adopted if 1, 2 and 4 hold.

### What the test showed

160 more new worlds. Changes in hunger with their 95% range.

| | Ordinary times | All times | Towns under 80 |
|---|---|---|---|
| The rule | **-25.2%** (-34.5 to -14.8) | -7.1% (-17.1 to +4.8) | -11.4% (-25.7 to +5.2) |
| "Empty" halved | -13.6% (-23.4 to -2.8) | -11.2% (-20.8 to -0.8) | -8.1% (-21.6 to +8.9) |
| "Empty" doubled | -26.5% (-34.4 to -18.1) | -13.2% (-22.6 to -2.4) | -15.3% (-28.8 to +0.2) |
| Coin for two loaves needed | -11.8% (-21.8 to -1.5) | -7.7% (-17.8 to +3.5) | -9.9% (-24.3 to +7.1) |

1. **Held.** Hunger in ordinary times fell by 25%, and the range leaves out zero.
2. **Held.** It fell in all three variants, each beyond chance. The size depends on the numbers, the direction does not.
3. **Half held.** The power went from 0.17 to 0.19 and still fails. Hunger theft in towns under 80 went from 18.8 to 17.2 per 100 a year, which
   could be chance (change -1.6, range -4.8 to +1.7).
4. **Held.** On the exams' ten worlds "divorce runs through friendships" fell to a fail (1.21 to 0.97 times), well inside chance: it rests on 21
   break-ups. Totals went from 7 pass, 11 part, 1 fail to 9, 8 and 2. Ten worlds would miss a small side effect. Married people's
   offences, 0.36 to 0.27 times those of the unmarried, are the one to watch: the change is at the edge of the 95% range.

**Adopted, in version 21.** Both runs together, 320 worlds, worked out afterwards:

| | Before | Version 21 | Change |
|---|---|---|---|
| Hungry in ordinary times | 0.52% | 0.41% | -21% (-28 to -14) |
| Hungry in and after droughts | 8.4% | 7.6% | -9% (-14 to -4) |
| Hungry, all times | 0.99% | 0.85% | -15% (-22 to -7) |
| Hungry, towns under 80 | 1.74% | 1.51% | -14% (-23 to -3) |
| Starved to death, per 100 a year | 0.18 | 0.14 | -24% (-35 to -13) |

**So this fixes some hunger, not small-town crime.** Two things are left.
- Food within reach is still the largest group of the hungry in ordinary times who have not eaten since: 0.74 per 1000 people a day, down
  from 1.24. Next come homes where everyone fit to work has a job and still cannot pay (0.29, down from 0.43).
- Nothing makes bigger towns more criminal. Without hunger theft the power would be 0.79, still short of 1.03.

## Ninth look: why do bigger towns not have more crime a head?

**First, should they, at this size?** Not known. Across cities theft grows faster than population in 9 of 11 countries, and in step with it in
Canada and South Africa ([Oliveira 2021](https://arxiv.org/html/2012.15368v2)). One study of American cities puts property crime at a power of
1.085 and violent crime at 1.22 ([Chang, Kim & Jeon 2019](https://www.mdpi.com/2071-1050/11/11/3111)), for places of more than 50,000 people.
We found nothing on places under 1,000. The towns here have 50 to 300 people, so the exam's mark (1.03 to 1.45) stretches a pattern of cities down
to villages. The exam stays as it is, but **its mark is not a goal**, and no rule will be given a strength in order to reach it.

**What makes cities more criminal?** For the United States, higher rewards explain about 27% of the difference, a lower chance of being caught or
recognised at most 20%, and who lives there, their company and their families 45% to 60%
([Glaeser & Sacerdote 1999](https://www.nber.org/papers/w5430), abstract).

**What the rules here say about theft** (`mind.ts`):
- Every theft takes five loaves, whatever the town and whatever is in the shop beyond that.
- The chance of being caught is 20% and rises by 4 points for each person present, up to 60%. Whether they know the thief makes no difference.
- Neither matters to the thief. The decision looks at character, age, hunger and friends who steal, never at what there is to gain or to lose.
- Only theft and robbery on the road count as offences. A fight does not, though it would in the studies of cities.

`scripts/crime.mjs` now measures reward, risk, company and make-up by town size, and splits thrill theft into the share of people who would,
how often they are tempted, and the odds that they give in. `nofriends` is a what-if in which friends who steal make nobody likelier to.
On one small world all 240 older measures came out the same with the new ones added, so watching changes nothing.

Expectations, written before 160 new worlds and after one small world of three towns:
1. **Reward is flat.** A theft is worth the same number of days' pay, within 10%, in towns under 80 and of 180 or more.
2. **Risk runs the wrong way.** The share of thieves caught rises with town size, and the 95% range leaves out zero.
3. **Company matters.** Without friends' influence thrill theft falls by at least a quarter, and its power falls by at least 0.1.
4. **Make-up is flat.** The share who would steal for the thrill has a tilt between -0.1 and +0.1.
5. **Fights a head grow with town size,** and the range leaves out zero.

Decided in advance: a rule is changed only where it is wrong about people whatever the exam says, and its numbers must come from evidence.

### What the ninth look showed

160 new worlds, version 21.

| | Under 80 | 80 to 120 | 120 to 180 | 180 or more |
|---|---|---|---|---|
| Hunger theft per 100 a year | 17.0 | 11.4 | 4.2 | 2.2 |
| Thrill theft per 100 a year | 7.0 | 7.1 | 6.1 | 6.5 |
| A theft is worth, in days' pay | 1.30 | 1.36 | 1.15 | 1.04 |
| Coin per grown-up | 190 | 277 | 365 | 438 |
| People in the shop | 4.1 | 7.1 | 9.3 | 11.2 |
| Thieves caught | 35.9% | 44.9% | 50.0% | 52.9% |
| People who would steal for the thrill | 11.1% | 10.8% | 9.4% | 9.9% |
| Fights per 100 a year | 7.1 | 5.1 | 3.5 | 4.5 |

1. **Failed.** A theft is worth 20% *less* in the biggest towns, measured in days' pay, though people there hold 2.3 times as much coin.
2. **Held.** The share caught rises with town size (tilt 0.30, range 0.28 to 0.32).
3. **Half held.** Without friends' influence thrill theft fell by 34% (6.5 to 4.2), but its power did not fall (0.83 to 0.88, range of the change
   -0.02 to +0.11). Company makes more thieves everywhere, not more in bigger towns.
4. **Failed.** Small towns have slightly more people who would steal (tilt -0.15, range -0.18 to -0.11). Why is not known.
5. **Failed, and the wrong way round.** Fights a head are commoner in small towns (tilt -0.55, range -0.65 to -0.44). Counting fights as offences
   would move the power from 0.17 to 0.21.

### Would thieves who weigh gain and risk change the picture?
Worked out from these 160 worlds, without changing a rule. In London, thefts of a kind of goods rise by about 0.35% when its price rises by 1%
([Draca, Koutmeridis & Machin](https://warwick.ac.uk/fac/soc/economics/research/centres/cage/manage/publications/351-2017_draca.pdf),
2017 working paper). For risk we found no agreed figure for the chance of arrest. The nearest is -0.2, for property crime against the number of
police (Chalfin & McCrary 2017, from a summary). It is a stand-in.

| Response to gain, to risk | Power of thrill theft | All but hunger | All offences |
|---|---|---|---|
| None, as it is | 0.83 | 0.74 | 0.17 |
| 0.35, -0.2 | 1.01 | 0.87 | 0.24 |
| 0.35, -0.5 | 0.92 | 0.80 | 0.20 |
| 1, -0.2 (three times the evidence) | 1.46 | 1.18 | 0.42 |

This takes "gain" to be the coin people hold, so it assumes thieves could take coin, which they cannot do yet.

**So neither gain nor risk is what holds the power down. Hunger theft in small towns is.** It makes up two thirds of their offences. Thieves who
weigh nothing are still wrong about people, and worth putting right for that reason, but it would not close the gap.

**The next lead: small towns are poor.** They have 2.8 times the hunger of the biggest towns but 7.7 times the hunger theft, so a hungry person
there steals nearly three times as often. They also hold less than half the coin per grown-up. Someone hungry steals only when they cannot pay
and nobody lends, gives or helps, and in a poor town fewer people can. That is a guess to be tested.

## Tenth look: why are small towns poor?
First, what the 160 worlds of the ninth look already say.

**Coin builds up with time and with size.** With the rest held still, coin per grown-up goes with town size (power 0.76, range 0.66 to 0.85), with
better land (0.43, 0.31 to 0.54) and with ten more years (0.45 in logs, 0.40 to 0.48).

**In poorer towns the hungry do steal more often.** Hunger thefts per hungry person go with coin per grown-up (power -0.35, range -0.44 to
-0.26) far more than with size itself (-0.15, -0.27 to -0.03). This is a link, not yet a cause.

**The gap in food is a gap in farm hands, not in land.** Towns under 80 grow 2.21 meals a head a day, those of 180 or more 3.12.

| Part of the gap | Under 80 | 180 or more | Share of the gap |
|---|---|---|---|
| Of people of working age, on farms | 35% | 49% | 101% (92 to 113) |
| People of working age | 60% | 58% | -9% (-12 to -7) |
| Land and soil under their hands | 0.58 | 0.54 | -23% (-34 to -14) |
| Grown by a hand on like land | 18.1 | 20.2 | 31% (25 to 37) |

An average town under 80 has 60 people and about 36 of working age. Shops take 4.6 of them, taverns 4.2 and public posts 5.9, which leaves 12.6 on
farms. **This is wrong about villages, whatever the exam says.** Farming took about 43% to 47% of men in England around 1700
([Cambridge Group](https://www.campop.geog.cam.ac.uk/blog/2024/12/12/agriculture/)), towns included, so more than that in villages.
Here villages farm less than towns do. Every town gets a shop, a tavern, a school, a clinic and a town hall, planned for at least 110 people, with
two public posts each at least, and the number of posts in a shop or tavern never falls.

`scripts/crime.mjs` now keeps a ledger of the coin that enters and leaves each town. Two what-ifs: `trades` holds shops and taverns to the share of
workers the rules give them when a town begins (10% and 8%), and `village` adds `staff` from the fourth look (no minimum of two public posts).

Expectations, written before 160 new worlds and after one world of three small towns, where the freed hands ended up without work:
1. Selling food down the river is the largest source of coin in towns of every size, and towns under 80 take in at least a third less coin a head
   from the river than towns of 180 or more.
2. With `village` the share of working people on farms in towns under 80 rises by at least 3 points. If they mostly end up jobless instead, the
   barrier is that farms cannot hire, not that shops and offices hold them.
3. Food grown a head there rises by at least 10%.
4. Hunger there falls by at least 15%, and the 95% range leaves out zero.
5. Hunger theft there falls by at least 20%, and the 95% range leaves out zero.

### What the tenth look showed

160 new worlds, each run four ways (640 runs, seeds `purse`). Towns under 80:

| | As it is | `staff` | `trades` | `village` | Change with `village` (95% range) |
|---|---|---|---|---|---|
| Of 16 to 64 year olds, on farms | 35.1% | 37.2% | 36.8% | 39.6% | +4.5 (3.8 to 5.2) |
| In workshops | 14.8% | 16.6% | 16.4% | 19.0% | |
| In shops, taverns and public posts | 40.5% | 35.8% | 35.8% | 29.9% | |
| With no job | 11.3% | 11.9% | 13.4% | 13.8% | +2.4 (1.7 to 3.1) |
| Meals grown a head a day | 2.21 | 2.44 | 2.24 | 2.53 | +0.31 (0.21 to 0.42) |
| Coin per grown-up | 191 | 225 | 219 | 260 | +69 (53 to 84) |
| Starving | 1.52% | 1.21% | 1.41% | 1.09% | -0.43 (-0.63 to -0.21) |
| Hunger theft per 100 a year | 17.3 | 12.7 | 16.1 | 9.4 | -7.9 (-10.2 to -5.6) |

1. **Half held.** Towns under 80 take in 40% less coin a head from the river than towns of 180 or more (12.1 against 20.2 a year). But food is
   not the largest source everywhere: in towns of 80 to 120, goods bring in more (8.8 against 7.1).
2. **Held.** The share on farms rises by 4.5 points. Of every ten people freed, about four go to farms, four to workshops and two have no job.
3. **Held.** Food grown a head rises by 14%.
4. **Held.** Hunger falls by 28% (14% to 41%).
5. **Held.** Hunger theft falls by 46% (32% to 59%).

**Small towns are poor partly because they carry the shops and offices of a bigger one.** Too few hands are left to make what a town can eat
or sell. The public posts matter most: `staff` alone lowers hunger beyond chance (-0.31, range -0.55 to -0.06), `trades` alone does not
(-0.11, range -0.33 to +0.11), and both together do most.

**It is not the whole cause.** With `village`, small towns close about a third of their gap to big ones in food grown a head, and about a quarter of
the gap in coin people hold. They still have 40% of workers on farms against 50%. Coin also builds up with the years, and towns founded later have had fewer.

What this does not show: hunger over all towns together fell by 0.09 points, which could be chance (range -0.21 to +0.02), and big towns did not change.
No rule has been changed yet. These worlds were used to find the cause, so a rule would be tested on new ones, with the exams.

## The change being tested: posts that fit the town
**The cause.** A shop or tavern adds a post whenever its till is full, but the number of hands there changes nothing it sells: one shopkeeper
serves as many as four. The post then never goes away, however far the town shrinks. A school, clinic or town hall has two posts at least,
in a hamlet as in a town. An extra hand on a farm does grow food. So the smaller the town, the more of its hands are where they add nothing.

**The rule.** Shops, taverns, schools, clinics and town halls have posts in proportion to the people of working age, using the shares every
town already begins with (10%, 8%, 3%, 2.5% and 3%). A shop or tavern keeps at least one. Nobody is dismissed: a post goes when its holder leaves.
It is on the branch `posts-fit-town`, and gives the same worlds as the what-if `village`, checked on one small world.

**The test.** 160 new worlds (seeds `posts`) with the rule, with the old rule (`fullposts`), and with the shares halved and doubled. Then exams 4
and 6 on their ten worlds.

Expectations, written before the run, for the rule against the old one:
1. Hunger in towns under 80 falls by at least 15%, and the 95% range leaves out zero.
2. Hunger theft there falls by at least 25%, and the range leaves out zero.
3. Food grown a head there rises by at least 8%.
4. Hunger in towns of 180 or more does not rise beyond chance.
5. Halving the shares helps small towns at least as much as the rule. Doubling them helps less than half as much, because it brings the second post back.
6. In exams 4 and 6 no more questions fail than now (2), beyond chance.

The rule is kept if 1, 2, 4 and 6 hold.

Known gap: a school with no teacher still teaches. That can only matter in hamlets with fewer than about 17 people of working age.

### What happened
160 new worlds, each run four ways. Old rule, then new, with the 95% range of the change:

| | Old rule | New rule | Change |
|---|---|---|---|
| Starving, towns under 80 | 1.53% | 1.00% | -0.54 (-0.78 to -0.30) |
| Starving, towns of 180 or more | 0.56% | 0.48% | -0.08 (-0.16 to +0.01) |
| Starving, all towns | 0.88% | 0.68% | -0.20 (-0.29 to -0.11) |
| Hunger theft per 100 a year, under 80 | 16.0 | 9.7 | -6.2 (-8.9 to -3.7) |
| Meals grown a head a day, under 80 | 2.27 | 2.53 | +0.26 (+0.15 to +0.36) |
| Coin per grown-up, under 80 | 186 | 277 | +90 (+75 to +108) |
| On farms, 16 to 64, under 80 | 34.6% | 39.4% | +4.7 (+4.1 to +5.4) |
| No job, 16 to 64, under 80 | 11.7% | 13.5% | +1.8 (+1.1 to +2.6) |
| Power of all offences | 0.20 | 0.43 | +0.23 (+0.14 to +0.33) |

1. **Held.** Hunger in small towns fell by 35%.
2. **Held.** Hunger theft there fell by 39%.
3. **Held.** Food grown a head there rose by 11%.
4. **Held.** Big towns are not hungrier.
5. **Held, and it says something more.** With the shares halved, hunger in small towns falls further (0.81%); with them doubled it is no better than
   under the old rule (1.67%), and big towns go hungry too (0.84%). So the size of these shares matters. They were not chosen for this: they are
   the shares every town has begun with all along. Whether 10% in shops and 8% in taverns is right for villages that farm is a question of its own.
6. **Held, within chance.** On the exams' ten worlds 8 questions pass, 8 in part and 3 fail; before, 9, 8 and 2. Two marks fell. Neither moved beyond chance:
   a small child without a mother (1.33 to 0.76 times the risk, change -1.42 to +0.23, on 13 and 9 deaths) and likeness of brothers and sisters
   (0.16 to 0.10, change -0.19 to +0.07).

**Adopted, in version 22.** It costs some jobs: slightly more people are without work. Small towns still have twice the hunger of big ones, so this was
part of the cause and not all of it.

**Something else came up.** Over the twenty exam worlds, old and new rule together, a small child without a mother dies no more often than any other
(1.02 times, 22 deaths in 605 years). In every early population studied it does. The old mark of "part" was probably luck.

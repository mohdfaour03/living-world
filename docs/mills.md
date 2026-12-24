# Grain is ground before it is bread: what should follow? (24 December 2026)

Until now what people carried home from the market was a meal. Nobody ground anything, though that was hours of hard work in every home every week,
and the mill was the one machine every village had. Now what comes home is grain. Somebody of the family grinds it by hand or takes it to a mill,
if there is one, and a mill is there only if somebody paid to have it built.

## What the rules say
All of it is in `src/sim/mills.ts`. This page describes the rules as they were on 24 December. If a rule or a number changes before the run, this
page has to change with it.

- **Grain and flour.** The pantry (`food`) holds grain, and a part of it has been ground (`flour`). Flour is counted in days of bread for an ordinary home of three. It is a
  label on what is there: grinding neither makes food nor uses it up. Flour that a family will not have eaten within a month goes off, bit by bit. Grain keeps.
- **Without flour** the grain is boiled into pottage. It fills people as well as bread does, but a dinner of it is less of a pleasure. So nobody
  goes hungry because there was no time to grind.
- **At the quern.** When less than a day's bread is left, somebody grinds enough for two: whoever of the family has an hour for it first, from ten to 75 years, between six in the morning and
  nine at night, not when ill or hungry. It is time out of their day like any other. Children and the old are half as fast.
- **To the mill.** When it is turning, and when it costs them less than the quern, they take grain there instead. What it costs is the toll at today's
  price of bread, and the way and the queue. What the quern costs is the hours. They carry their own load and those of up to five homes they are
  on good terms with, wait their turn, and bring the flour back. Each home gets its own.
- **The mill** is a workshop that somebody has had built. The miller grinds for whoever has waited longest and keeps a sixteenth of the grain. When nobody
  is there, or it cannot turn, he works at a bench like any craftsman. It stands still in calms, in frost and when the water is low.
- **Who builds one.** Four times a year whoever has most money in town looks at what a mill would cost and what it would bring, going by what is in the pantries and by the price bread usually has. They
  build when it would bring more than a tenth of its cost in a year, which is what money brought elsewhere. The work is done by builders and paid by the week, like any other building (`src/sim/works.ts`).
- **Who gets the toll.** It is sold in the market. The miller has the pay for the hours he ground, and the owner has the rest and pays for new stones. If the miller cannot live on it he gives up, by the same rule as any workshop. The owner lets the mill
  again when it promises to bring in anything at all. It is inherited like a house.
- **Wear.** Stones wear with what is ground, the rest with the years. When half is gone the owner buys new parts in the market. Without them
  it grinds more and more slowly, and in the end not at all.

## What is written by hand, and what is not
By hand: that people like bread better than pottage, that they grind for two days at a time, how much they want to get it done against company or rest, that they take whichever way costs less, that
neighbours send their grain along, that the richest person in town is the one who thinks of a mill and compares it with lending, that one mill is enough for a town, how often it stands still, and the toll.

Not written anywhere: who in a family grinds, how many hours go into it, how much is eaten as pottage, whether and when a town gets a mill, whether it is
driven by wind or water, how much is ground there and how much still by hand, how long people wait, whether the owner gets his money back, and
what is done with the hours saved.

**It was women's work nearly everywhere, and here it is not.** Nothing in the rules says so, and it does not come out by itself: men and women do about the same.

**Not in the rules at all,** though it was so in real villages:
- *The lord's mill.* Tenants often had to use it and were fined for a quern at home, and the toll was higher for them. Here everybody chooses.
- *Bread sold ready.* What the inn, the market stall and the travellers' bags hold is ready to eat: those who work there are taken to have ground and baked it in their paid hours.
- *Small children's food* comes out of the pantry as grain and is boiled. Nobody counts it.
- *Baking.* The dough, the oven and the baker are left out, the time as well. The wood for cooking is in `src/sim/woods.ts`.
- *Bran.* Nothing is sifted out, so no flour is lost and no pig is fed on it.
- *The price of a quern.* Every home has one.
- *Other uses of a mill:* fulling cloth, forging, sawing.
- *Horse mills,* which many towns had.
- *A pond* on the map is taken for a stream.
- *The neighbours' sacks* are picked up and handed back without the steps from door to door.
- Whoever is taken ill on the way back keeps what is in the bag, the neighbours' share too.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| Two kilos of flour in what is one meal here, 160 a head and year | A guess between the 200 of Hora and others (2025) and some 140 in Allen's basket, from memory |
| Three kilos an hour at the quern | Hora and others: 3 to 5 in trials, 3 for beginners |
| Children under 16 and people over 65 half as fast | A guess, as with firewood |
| The miller keeps a sixteenth of the grain | Winter (2026) for Devon, Langdon for the south of England. A twentieth to a thirteenth elsewhere |
| That is a fortieth of the meal | Two fifths of what food costs is bread: a guess, from memory of Allen's basket |
| One pair of stones grinds 340 kilos a day | Langdon: one to two and a half quarters of 218 kilos |
| 28 kilos on a back, six loads for one way | As with firewood: a day here stands for six real ones |
| An hour on the way or waiting counts half of one of hard work | Travel is valued at about half the wage. From memory |
| A windmill costs 36 days and 42 goods, about 100 days of a craftsman | Rather less than £10 (History Today), £7 13s 6d for one in Kent. How it is split is a guess |
| A water mill the same and 14 days more for dam and ditch | A guess. No price was found |
| It turns on 90 days in a hundred by water and 74 by wind | From what mills ground in a day and in a year (Langdon) it was 70 to 95. Which is which, and the seasons, are guesses |
| Stones last 3,750 quarters | 16s 8d a stone in Walsham in 1430, ten years of 375 quarters |
| Wheel, sails and gears last eleven years | A guess that fits the yearly bill for repairs |
| Money brought a tenth a year | About 1300 (Clark, seen in a summary). After 1400 it was about a twentieth, and mills would be built sooner |
| Whoever builds has 1.6 times the cost | A guess |
| Flour keeps for a month | A guess, from memory: whole meal turns rancid after some weeks |
| A dinner of pottage is less of a pleasure, by a twentieth of the scale | A guess |
| How much people want to grind, against company or rest | A guess |

**What is known to be off.** Food costs several times as much here, against a day's pay, as it did about 1300. So the toll weighs more than it did, and more
people keep to the quern than should.

The switches in `MILLS` leave one part out: `mill` (quern only), `still`, `stale`, `wear`, and `grind` for everything.

## Expectations, written before the run
Planned: worlds of 40 years with five towns of about 150 people, all rules against `MILLS` off, and against `mill` off.

**Not blind.** About thirty small worlds of two to seven years had been seen, one to three towns each, most of them while the rules were still changing. The rules were changed after looking. At first no
mill was ever built, because everybody carried only their own handful there. Then the owner counted on grain that was not in the pantries.
And a twentieth of all flour went off each day, which ate food for no good reason. No number was moved to get more mills.
The ranges are mine where no source is named.

1. **Hours at the quern.** In towns without a mill 7 to 12 minutes of the day shown on the clock a head, which stands for 5 to 9 real hours a week in a home of five. Hora and others
   have 7 to 9 for a family of seven. More here, because children are slow and people sit down to it for small amounts. Small worlds: 10.6 to 11.5 in an ordinary year, 6 to 8 in a hungry one.
2. **Most towns get a mill, soon.** Of the towns with more than 150 people where bread usually costs less than 2.5, 70 to 100% have one standing after ten years. Of towns with fewer than
   80 people at most a quarter. Small worlds, eight towns of 140 to 250 people: six had one standing by the third year, one began in the fourth, and one, with dear bread, had none after four years.
3. **Half is still ground by hand.** From the second year of a mill on, 20 to 55% of what is eaten at home in that town was ground there. In England about 1300 it was more like four fifths (from memory). Small worlds: 15 to 54%.
4. **Dear bread keeps the quern going.** Where bread usually costs more than 3.3, less than a fifth goes to the mill, and fewer than half of those towns ever build one.
5. **It saves less than one would think.** The time for flour altogether, with the way and the queue, is 5 to 35% less in towns with a mill than in the same worlds without.
6. **Not everybody gets their money back.** The owner's yearly return is 3 to 15% of the cost in the middle mill, and 20 to 60% of mills stand empty at least once in 40 years.
7. **Pottage is for hard times.** 2 to 20% of dinners and suppers at home (nobody notes it of a meal eaten at work), and at least twice as many in the dearest fifth of years as in the cheapest.
8. **Nobody goes hungry or dies of it.** The change in days without food and in deaths against `MILLS` off has a 95% range that includes none, with an upper end below +20% for hunger and below +10% for deaths.

If number 8 fails, the first place to look is whether grinding takes hours from the farms.

## What it showed
40 worlds of 40 years, three ways, commit e2b625e, with every other rule of that day on (iron and animals too). 258 mills stood in 315 towns, 221 of them by water. In brackets is the 95% range over the worlds; changes are for pairs of worlds begun alike.

| | Expected | Found | |
|---|---|---|---|
| 1 | 7 to 12 minutes a head and day at the quern where there is no mill: 5 to 9 real hours a week in a home of five | 8.7 minutes (8.3 to 9.1): 6.3 hours | held |
| 2 | 70 to 100% of big towns with cheap bread have a mill after ten years; at most a quarter of towns under 80 | 97.6% (94 to 100); 16% (10 to 23) | held |
| 3 | 20 to 55% of what is eaten at home is ground at the mill | 27% (26 to 29) | held |
| 4 | Where bread is dear less than a fifth goes to the mill, and fewer than half of those towns ever build one | 4.5%; half of them, with a range from none to all | first part held, second cannot be told |
| 5 | Time for flour, with the way and the queue, is 5 to 35% less with a mill | -8.9% (-10.9 to -6.9); a quarter of it is the way and the queue | held |
| 6 | The owner earns 3 to 15% of the cost a year; 20 to 60% of mills stand empty at least once | 3.6% (3.2 to 4.0), reckoned from the toll; 48% (41 to 54) | held, at the bottom |
| 7 | 2 to 20% of meals at home are pottage, at least twice as many in dear years | 6.7% (6.0 to 7.4); 5.5 times (5.0 to 6.0) | held |
| 8 | Hunger and deaths against no grinding at all: ranges that include none, upper ends below +20% and +10% | hungry days +11% (-8 to 38); deaths +0.9% (-2.7 to 4.5) | deaths held; hunger cannot be told |

Seven held, none missed, two parts cannot be told.

**In plain words.** People spend about six hours a week at the quern, as the records say. Big towns with cheap bread get a mill within ten years and small ones mostly do not, and nobody told them
which. A mill saves less time than one would think, a tenth, because the way there and the queue eat a quarter of it, and only about a quarter of the flour is ground there. Owners get little out of it
and half the mills stand empty at some time. Nobody starves for it. It did not come out as women's work: half the time at the quern is women's, because nothing in this world says who is at home.

In the larger run of the same day (160 worlds of 20 years) grinding went with 4.7% more deaths (1.2 to 8.1), so it is held back with iron and animals until that is understood.

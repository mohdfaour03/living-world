# The dice came round again in long runs (24 December 2026)

**The fault.** Every chance in this world is drawn from one kind of dice, a small generator called mulberry32 (`src/sim/rng.ts`). It is meant to keep
its state to 32 bits. Ours never cut it: the state grew by 1.8 thousand million with every throw. A number here holds whole values exactly only up
to 2 to the 53rd, which the state passed after 4,917,759 throws. From then on it lost its lowest bits one by one, and with each bit lost the throws
came round again twice as soon. Measured: from a state that stands for some 630 million throws, the same throws came round every 8,388,608. A builder
of the round of 24 December saw it in passing, and it was then measured and confirmed.

How soon that is, counted on four towns of 160 to 200 people: a town makes about a million throws a year, 6,400 a person. So the state passed
2 to the 53rd in a town's fourth or fifth year. No throw was used twice until the throws made equalled the length of the round, at about 140 million,
which is a town's 130th year or so. At 500 to 600 years the round was down to 8 million throws, seven years of a town's dice.

It has been so since the first version, on the live site too. The world was always the same for the same seed; the dice were just not as good as
their name.

**What it can have done.** To everything measured so far, nothing. Within the first 4.9 million throws the throws are the same to the last digit, so
short worlds are untouched (two towns of 60 for a year, four towns of 100 for two years: the saved worlds are the same but for the number that says
where the dice stand). After that the old dice gave other throws than the mended ones, but no throw twice before a town's 130th year, and the longest
run this project has made is 80 years. Histories of centuries, which are the aim, would have run on dice that repeat, at first every hundred years of
throws and in the end every seven.

**The mending.** The state is cut to 32 bits after every throw, as the generator is defined. It is behind the switch `MENDED.dice`
(`src/sim/mended.ts`), on by default; with it off the old dice are back, so every earlier world can still be had to the last digit. A test holds both:
the first hundred thousand throws are the same, the old dice come round after 8,388,608 throws from a late state, the mended ones do not within 20
million.

## Expectations, written before the run
Two runs in the cloud, each with the mended dice (`three`) against the old (`threedice`), the same worlds side by side, iron, animals and mills off as
in every comparison of that day: 160 worlds of 20 years, and 40 worlds of 40 years, five towns of about 150 people.

(The count of throws above was made after the runs were started and before any result was seen. It makes the answer nearly certain, and it turns
the runs into something else that is worth having: two sets of worlds that differ in nothing but their dice.)
1. **20 years: nothing moves beyond chance.** For deaths, hungry days, the price of bread, births and people at the end, the change has a 95% range
   that includes none. The worlds part from one another from about the fifth year, as any two runs with other dice do, so single worlds will differ;
   the means should not.
2. **40 years: the same,** since no throw is used twice within 40 years.
3. **How often chance alone looks like a finding.** Of the fourteen lines the comparison prints, each with a 95% range, about one in twenty should
   have a range that leaves none out, so none or one of fourteen in each run, at most two. If three or more do, the ranges this project has been
   using are too narrow, and every finding marked as beyond chance on 24 December has to be looked at again.
4. **Speed: no change** beyond a few in a hundred.

## What it showed
Read on 26 December. The report had only a comparison against the variant `old`, which these runs did not have, so it had to be given one first
(`AGAINST=threedice`, `scripts/houses.mjs`). Old dice, then mended, with the 95% range of the change:

| | 160 worlds of 20 years | 40 worlds of 40 years |
|---|---|---|
| Deaths | -0.3% (-2.3 to 1.9) | +1.5% (-1.0 to 3.9) |
| Hungry days | -3.0% (-11.7 to 7.6) | +11.0% (-6.0 to 29.9) |
| Price of bread | -0.7% (-2.6 to 1.3) | +2.7% (-0.3 to 6.1) |
| Births | **-0.9% (-1.8 to -0.0)** | -0.5% (-2.2 to 1.1) |
| People, a world | +0.1% (-0.5 to 0.6) | -1.6% (-3.6 to 0.3) |
| Lines whose range leaves none out | 1 of 19 | 3 of 19 |

1. **Missed by a hair, for births alone.** Their range just leaves none out. The other four hold.
2. **Held** for all five. The three lines that moved are others: the price of goods (+2.8%, 0.4 to 5.2), comfort (-0.01) and deaths at sea (0.1 per 1,000 either way).
3. **The 40-year run reached three, the number named beforehand as reason to doubt the ranges.** (It was named for fourteen lines. The report prints
   nineteen when every cause of death occurs.) So the ranges were tested themselves, below.
4. **Held.** The same small world run four times with each: 12.2 s and 12.1 s.

**Are the ranges too narrow?** `scripts/ranges.mjs` takes these pairs of worlds, which differ in nothing but their dice, and lets a coin decide for each
pair which one is called old. Whatever then looks like a finding is chance. An honest 95% range is wrong in 5 of 100 trials; 1,000 trials gave:

| | wrong, over all lines | three or more lines of nineteen |
|---|---|---|
| 160 worlds | 5.4% | in 11.7% of trials |
| 40 worlds | 6.3 to 6.4% | in 14.0% of trials |

**The ranges are as wide as they say with 160 worlds, and slightly too narrow with 40.** Lines move together (hunger, deaths and prices), so three at once is
nothing rare. The findings of 24 December stand as far as this goes. What to take from it: with 40 worlds a range that only just leaves none out is no
finding, and one line out of nineteen never is.

**The mended dice stay on.** No change was found that chance does not explain.

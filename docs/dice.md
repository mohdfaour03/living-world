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
Nothing yet.

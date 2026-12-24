# The dice came round again in long runs (24 December 2026)

**The fault.** Every chance in this world is drawn from one kind of dice, a small generator called mulberry32 (`src/sim/rng.ts`). It is meant to keep
its state to 32 bits. Ours never cut it: the state grew by 1.8 thousand million with every throw. A number here holds whole values exactly only up
to 2 to the 53rd, which the state passed after 4,917,759 throws. From then on it lost its lowest bits one by one, and with each bit lost the throws
came round again twice as soon. Measured: after some 630 million throws, which a town of 150 people reaches in about a century and a large one sooner,
the same throws came round every 8,388,608. A builder of the round of 24 December saw it in passing, and it was then measured and confirmed.

It has been so since the first version, on the live site too. The world was always the same for the same seed; the dice were just not as good as
their name.

**What it can have done.** Within the first 4.9 million throws nothing: the throws are the same to the last digit, so short worlds are untouched (two
towns of 60 for a year, four towns of 100 for two years: the saved worlds are the same but for the number that says where the dice stand). A town of
150 people makes roughly a hundred million throws in 20 years. At that point the old dice came round only after more than a hundred million throws,
so within the runs of 20 years on which this project's findings rest, no throw had yet been used twice. Histories of centuries, which are the aim,
would have run on dice that repeat every few million throws.

**The mending.** The state is cut to 32 bits after every throw, as the generator is defined. It is behind the switch `MENDED.dice`
(`src/sim/mended.ts`), on by default; with it off the old dice are back, so every earlier world can still be had to the last digit. A test holds both:
the first hundred thousand throws are the same, the old dice come round after 8,388,608 throws from a late state, the mended ones do not within 20
million.

## Expectations, written before the run
Two runs in the cloud, each with the mended dice (`three`) against the old (`threedice`), the same worlds side by side, iron, animals and mills off as
in every comparison of that day: 160 worlds of 20 years, and 40 worlds of 40 years, five towns of about 150 people.

1. **20 years: nothing moves beyond chance.** For deaths, hungry days, the price of bread, births and people at the end, the change has a 95% range
   that includes none. The worlds part from one another after a few years, as any two runs with other dice do, so single worlds will differ; the
   means should not.
2. **40 years: the same.** I expect no change beyond chance here either: throws that come round again are not in step with anything in the world.
   But this is the run in which the old dice did repeat, and I do not know. If a mean moves, the old findings from long runs (40 years: wood, boats,
   roads, hands, iron, animals, mills) have to be run again with the mended dice before they are believed.
3. **Speed: no change** beyond a few in a hundred.

## What it showed
Nothing yet.

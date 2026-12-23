# Why small towns have more crime (23 December 2026)

## Found before changing anything
- Theft for the thrill of it does not vary much with town size. Theft from hunger does, and it sits in hungry towns with dear food.
- Between 29% and 76% of hungry thieves, by island, could afford food. All of them stole because the market was shut, although the
  comment on that rule says someone with coins waits for morning.
- Towns shrink in famines (91 to 60 people, 81 to 58). So many small towns are small because they starved.
- Ruled out: overhead. Small towns do have more public staff (19% of workers against 10%), but towns that begin small
  are not hungrier than big ones. Staffing was left alone.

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

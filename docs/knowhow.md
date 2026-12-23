# Can technology grow by itself here?

The goal: people come up with things nobody listed in advance, and what they know can keep improving. This page looks at what happens today first.

## What the rules say now
`src/sim/arts.ts` holds 16 ideas, eight for farms and eight for workshops, written by hand. Ten of them need another idea first.
- **Finding one** is chance: about 3 in 100,000 for each worker each day, more for the skilled, the open and the schooled, and for crews who know much between them.
  Hunger, cold or a shortage make no difference, and neither does what is at hand.
- **Spreading** is lifelike: an idea lives in people's heads, workmates may pick it up, and it moves with those who move or trade.
- **Losing one** happens when the last person who knew it dies or leaves.
- **What it is worth:** each idea of one's trade adds 5% of a plain day's work. Whoever knows all eight does 25% more than one who knows the three common ones. There is no more.

So three limits are in the rules and need no measuring: a list, a ceiling, and no link with need. What has to be measured is whether towns ever get near the ceiling.

## Expectations, written before the run
40 worlds over 80 years, version 22 (`scripts/knowhow.mjs`, seeds `ideas`). Three worlds of four years were looked at to test the script.
1. A town hits on fewer than one idea new to it in ten years.
2. More ideas reach a town with people who come than are found there.
3. After 80 years a hand gets less than 10% more done in a day than at the start.
4. Towns of 180 or more know more ideas than towns under 80.
5. Ideas are not found more often in hungry years (the ratio's 95% range includes 1).

## What it showed
40 worlds of 80 years, about 13 minutes each on GitHub's machines.

| | |
|---|---|
| New to a town and found there, in ten years | 0.43 (0.41 to 0.45) |
| New to a town and brought by someone | 0.98 (0.94 to 1.02) |
| Forgotten | 0.17 (0.15 to 0.20) |
| Ideas found a hand in hungry years against others | 0.80 times (0.65 to 1.01) |

| Year | Ideas known in a town, of 16 | What a hand gets done in a day |
|---|---|---|
| 1 | 6.1 | 1.00 |
| 21 | 11.8 | 1.07 |
| 41 | 15.7 | 1.18 |
| 51 | 16.0 | 1.19 |
| 71 | 16.0 | 1.20 |

1. **Held.** A town hits on one new idea in about 23 years.
2. **Held.** More than twice as many are brought by people as are found on the spot.
3. **Failed.** A hand gets 20% more done after 80 years, not less than 10%. Ideas are rare in one town but travel fast between towns.
4. **Held.** Towns of 180 or more know 14.5 ideas, those under 80 know 13.4.
5. **Held, only just.** If anything, hungry years bring fewer ideas, not more.

**Progress does not crawl here, it ends.** Within about 50 years every town knows everything there is to know, and nothing new can happen for the rest of
history. Three quarters or more of all grown-ups know every idea on the list, whatever their trade. So finding ideas faster or slower would change nothing that matters.
The list itself is the limit.

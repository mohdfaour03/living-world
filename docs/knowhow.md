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

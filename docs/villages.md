# Do villages grow and shrink, and can you see it? (23 December 2026)

Asked by someone watching the map: villages do not seem to grow or shrink. Nothing in the simulation has been changed for this.
`scripts/villages.mjs` counts people, houses and empty houses in every town, once a year.

## What the rules say
- People are born, die, marry and move. Families move to a town that suits them better, but only if a house stands empty there.
- Strangers from beyond the island turn up now and then in any town with more than two empty houses.
- One house is added whenever fewer than three stand empty and somebody can pay for it. No house is ever pulled down, falls down or
  changes. A town that loses people keeps every house it ever had, so on the map it looks the same as before.
- A town's map is drawn once, for the number of people it starts with. Houses need a free lot by a road and no new road is ever
  made, so there may be a ceiling that has nothing to do with land, food or work.
- A town with fewer than 12 people is given up. Settlers leave a crowded town for an empty site.

## Expectations, written before the 40 worlds were run
Only six tiny towns had been looked at. They doubled in ten years, mostly from strangers moving in.

1. Towns do change in size. Over ten years at least a third of them grow or shrink by more than a tenth.
2. Growing is far commoner than shrinking: at least three times as many towns grow by a tenth as shrink by one.
3. A town that has lost a fifth of its people still has at least 98% of its houses, and there is no year in which any town has fewer
   houses than the year before.
4. Small towns grow faster than big ones, because strangers fill empty houses wherever they stand and pay no heed to size.
5. At least a third of those who come are strangers from beyond the island.
6. Of the grown people in a town, at least 70% are still there ten years later. In English villages of the 17th century it was nearer
   half (from memory, to be checked).
7. The ceiling is real: after 40 years at least one town in ten has no lot left for another house.

## What it showed

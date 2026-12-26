# Status, 26 December 2026 (version 23)

What the current version does well, what it gets wrong, and what to work on next. Exam history is in [exam-results.md](exam-results.md).
The figures further down are for version 20. What came after is in [crime-diagnosis.md](crime-diagnosis.md).
The same world comes out identical on Windows and on GitHub's Linux machines, checked on five seeds.

## Run it
- `npm run dev`, then http://localhost:5183
- `npm test` (about 290 tests in 22 files; those marked `todo` show known faults) and `npm run build`
- `node scripts/exam4.ts run out.json <seed>`, then `node scripts/exam4.ts mark out*.json` (same for `exam6.ts`).
  About 13 to 28 minutes for 10 to 12 worlds at once on a 14-thread computer.
- `node scripts/warbench.mjs . <seed> 1 300`: many wars from one world, about a minute. Armies only, no daily life.
- `node scripts/couples.mjs . <seed> 270`: couples' likeness and break-ups on a small island, 270 seconds.

## What changed in version 23
On the exams' ten worlds: 10 pass, 7 part, 2 fail of 19, against 8, 8 and 3 for version 22 (practice, not blind; [exam-results.md](exam-results.md)).
- **Things have to be built, and wear out**: houses, farms, workshops, the town's buildings, tools and carts. Settlers come to bare ground. The rules, the
  guesses and what 160 worlds showed are in [houses.md](houses.md). Towns now lose houses as well as gain them. Deaths rose from 19.8 to 23.1 per 1,000 a year.
- **Small children live on other people** ([small-children.md](small-children.md)).
- **A family shares what there is to eat, and a child's coins buy bread for the house** ([small-children.md](small-children.md)). The first try at sharing made things
  worse and was corrected. Over 160 worlds 42% fewer small children starve (27 to 56), and hunger among children of five to fifteen halves.
- **Wood is felled, carried and burnt** ([wood.md](wood.md)); **roads are trodden and bridges built** ([ways.md](ways.md)); **boats are ordered, sailed and lost** ([boats.md](boats.md));
  **neighbours help to build** ([hands.md](hands.md)). Together, over 160 worlds, about 5% more people died than without them (2.2 to 7.6). That came from faults where the rules meet, not from the rules:
  with the sixteen faults below mended, 154 worlds show no more deaths with all four than without them (-0.6%, -3.5 to 2.6), nor with any one of them left out
  (wood -2.4%, roads -2.6%, boats -0.7%, neighbours -1.3%, each with a range that includes none). Hunger is the same, and houses improve more slowly.
- **Iron and smiths** ([iron.md](iron.md)), **oxen, cows and hay** ([herds.md](herds.md)), **querns and mills** ([mills.md](mills.md)), joined on 24 December on the branch `forged`.
  **They make the world poorer and are held back** (`HELD_BACK` in `src/sim/rules.ts`; the page runs them only when its address ends in `?all`). Over 160 worlds of 20 years, with the three
  on: deaths +22.5% (18.7 to 26.3), hungry days +74% (55 to 97), bread +20%, a tenth fewer people, a fifth fewer journeys by merchants. One at a time: iron +13% deaths and +49% hunger,
  animals +5% and +23% (small children die less often with them, -6.5%), mills +5% and no clear change in hunger. Farms short of a plough or of oxen get less done, and nothing in the
  rules lets a farm get them when it needs them most. The cause has not been put right.
- **Sixteen faults where these rules meet were found by tests and mended** (`tests/check.test.ts`). Six were in older rules; those have switches in `src/sim/mended.ts`.
- **Against version 22, with everything but iron, animals and mills** (160 worlds of 20 years, years 6 to 20, commit 59f5e82): deaths +16.4% (13.0 to 20.0), from 19.4 to 22.5 per 1,000 a year;
  hungry days +41% (22 to 65), from 0.64 to 0.91%; bread +10%; 7% fewer people. Real villages had 25 to 33 deaths per 1,000. This is what it costs that houses, tools, carts, fuel and
  roads have to be made, less what shared meals gave back.
- **What is imposed by hand** is listed in [by-hand.md](by-hand.md): 394 things, 355 of them found by an audit of 24 December, of which 247 fix an outcome or shape it strongly. The plan
  to work the list down is in [dynamic-plan.md](dynamic-plan.md).
- **Round one of that plan is in the code and switched off** (branch `dyn`). Every person can carry a list of ways they know how to do, with what they believe
  comes of each, learned by doing, seeing and being told (`src/sim/lore.ts`), and towns can choose by it in place of the hand-made scoring (`src/sim/deeds.ts`,
  switches `LORE`). With the switches off the world is the same to the last digit. **With choosing on, towns do not live:** in four small worlds about six times
  as many people died, because people came to believe that a day's work costs more than it brings. No number was moved to hide it. What was seen, and the seven
  suspected causes, are in [lore.md](lore.md). By the count of rows the round put more on the list than it took off.
- **Invention.** An exact count shows that the old experiment with materials could never go far: its rules allow 1,329 different things, and beyond two deeds
  from raw stuff only six real steps ([frontier.md](frontier.md)). A deeper description of nature is written and not yet proved: 28 stuffs, 19 deeds, one law
  of work ([nature.md](nature.md)). Nothing in the towns uses either; the list of 16 ideas is still there.
- **The six corrections of older rules cost nothing that can be shown** (160 worlds: deaths +1.3%, -1.9 to 4.6, with all six against none). Working remembered ways out afresh when something is
  built may cost a little (+2.8%, 0.0 to 5.5): before, people walked through walls that had gone up since.
- **The dice are mended** ([dice.md](dice.md)): in worlds of more than about 130 years the same throws would have come round again. Nothing measured so far was touched by it. The 95% ranges
  were tested too: right with 160 worlds, slightly too narrow with 40.
- All sets of rules are listed in `src/sim/rules.ts`. With every one of them off, the world is version 22 to the last digit.

## What changed in version 22
- **Shops, taverns, schools, clinics and town halls have posts in proportion to the town** (`sim.ts`, `newDay`). Small towns kept the staff of a
  bigger one, so too few people were left to farm. Over 160 worlds hunger in towns under 80 fell by 35% (range 20% to 51%), in all towns by 23%
  (13% to 33%), and hunger theft in towns under 80 by 39% (23% to 56%).
- **Two fingers zoom and pan the maps on phones** (`ui/pinch.ts`), and the world can be played at https://mohdfaour03.github.io/living-world/
- On the exams' ten worlds: 8 pass, 8 part, 3 fail of 19 (practice, not blind). The two marks that fell are within chance.

## What changed in version 21
- **An empty pantry is reason enough to shop** (`mind.ts`, `decide`), with the price of one loaf instead of three. Over 320 worlds hunger fell
  by 15% (range 7% to 22%) and deaths from hunger by 24% (13% to 35%).
- **Only those who cannot pay steal from hunger** (`mind.ts`, `decide`). Offences in towns under 80 halved on ten worlds.
- Tried and left out, because nothing showed they work: work paid in grain, bread before the tavern.
- On the exams' ten worlds: 9 pass, 8 part, 2 fail of 19 (practice, not blind).
- **40 worlds cannot show a change in hunger smaller than about 20%.** Use 160 (tick `many` when starting Measure on GitHub).

## What changed in version 20
- **Wars** (`realm.ts`: `declare`, `march`, `battle`, `aftermath`, `press`). Each war has a `heat`. It starts low, usually as a raid.
  After each battle the loser's dead, old wounds and ruler make another, larger round likelier; weariness makes it less likely.
- **Convictions are not copied from successful neighbours**, only habits (`culture.ts`, `emulate`). This was the main reason
  couples grew alike: both copied the same people.
- **Repeated talk wears off** (`told` on each relationship, `NEWS` in `culture.ts`): the same view from the same person counts
  less each time, and old differences cause fewer quarrels (`social.ts`, `interact`). Without the second part, break-ups tripled.

## Measured on the same five worlds per exam (fen, gorse, hazel, ivy, juniper)
| | v19 | v20 |
|---|---|---|
| Exams 4 and 6 together, 19 questions | 7 pass, 8 part, 4 fail | 7 pass, 7 part, 5 fail |
| Lives taken by the deadliest fifth of wars (pass 60-95%) | 37% of 16 wars | 78% of 21 wars |
| Change in couples' likeness over 6 years (pass up to +0.10) | +0.31 | +0.11 |
| Break-ups per 100 married years | 0.72 | 0.93 |

These are practice results: both exams had been opened. Version 20 has had no sealed exam.

Marks that got worse:
- Farmers' sons farming: odds ratio 1.80, then 1.65, 1.44 and 1.37 over four rounds. A steady fall, so perhaps a real side effect.
- Contentment too fixed: 0.88 to 0.90 a year apart. A small move across a line.
- Divorce through friendships (10 break-ups) and motherless children (4 deaths) rest on too few events to tell.

## Were the guessed numbers tuned?
Each number was halved and doubled, on two islands (wars) or three (couples).
- **Repeated talk wearing off** (`NEWS`, 40): holds at 20 and at 80. Couples changed by -0.08 to +0.07 over four years.
- **Wars:** holds when any of the four numbers is halved. Doubling the growth of a war is fine too. Doubling how readily a war
  goes on, or how large it starts, breaks it: the deadliest fifth then take only 47-55% of the lives (60% is the mark).
  Doubling revenge breaks it on one island of two. So the pattern needs most wars to start small and end soon. That is an
  assumption put in by hand, not something the island explains, and the strength was first chosen with the exam's mark in view.

## Next
1. Small towns still have twice the hunger of big ones and more crime per head, though less than before. Part of the cause was that they carried the
   shops and offices of a bigger town (fixed in version 22). See [crime-diagnosis.md](crime-diagnosis.md) for what is known of the rest.
2. Let technology grow without a ceiling. Know-how today is a fixed list of 16 ideas in `src/sim/arts.ts`, each worth the same, hit on by
   chance and not out of need. A person who knows all eight of a trade does about a quarter more in a day than one who knows the three common ones.
   Over 80 years every town learns the whole list by about year 50, and then nothing new can happen ([knowhow.md](knowhow.md)).
3. Find out why most wars start small, instead of assuming it. Tried on 26 December: everybody decides whether to march (`src/sim/call.ts`, switched off). The pattern stays but
   hangs on guessed numbers, so the rule was not adopted. Friends drawing friends is not the reason; grudges are what makes a few wars terrible ([wars.md](wars.md)).
4. Check whether the fall in farmers' sons farming is real, on new seeds.
5. Contentment barely changes from year to year.
6. A new sealed exam by an independent examiner who does not read the rules.
7. Speed. 40 worlds ran for 80 years in 10 to 16 minutes each on GitHub's machines, about 10 s a year. Longer is untested, and 100,000 years is out of
   reach without a much faster, coarser mode.
8. Houses improve too fast, new towns grow too fast, and owners build worse than landlords (numbers 10, 11 and 21 in [houses.md](houses.md)).
9. Deaths of small children follow the price of bread about four times as closely as they did in southern Sweden ([small-children.md](small-children.md)). A first cause has been found and is being measured.

## Working rule
Always fix the root cause. Never tune numbers until the world shows what we want. Measure the cause first, write predictions
before changing a rule, and halve and double any guessed constant to see whether the result holds.

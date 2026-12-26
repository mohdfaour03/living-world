# Why do most wars start small? (26 December 2026)

Real wars are mostly small, and a few are terrible. The world has shown the same since version 20, but only because it was put in by hand: a hidden
number, `heat`, starts low for every war, is multiplied by dice (1.3 to 2.4) after each battle, and fixes what share of a town marches.
[status.md](status.md) lists this as assumed and not explained, and in [by-hand.md](by-hand.md) it is row D14: "Nobody refuses and nobody volunteers."

## The change being tested
Everybody fit to fight is asked, and decides. The army is whoever came (`src/sim/call.ts`, switch `CALL.ask`, off as the world is played).
- **What each weighs:** what already ranked people for the army (temper, aim, having no job, trust in the town, convictions, a throw of dice), and
  three things more: what they themselves hold against that town, how tired of war their own town is, and how many of their friends and kin are going.
- The call goes round until nobody changes their mind. So a few who go can draw others after them, or nobody follows (Granovetter 1978 on crowds).
- Whoever is the only one who can look after a small child stays. A law that makes people serve still binds them.
- `heat` is now counted from who came, and the dice that made it grow are gone. A war can only grow if the dead make more people willing.

**Off the list by hand:** the low start, the growth by dice, the fixed share. **On it:** three numbers, all guesses: what friends are worth (0.6),
what a grudge is worth (1), and the line to pass. Still by hand: how a town decides on war (D6), how a battle is decided, and the throw after each battle
on whether the loser lets it lie.

**How the line is set.** From a pilot on other worlds (`warpilot`), so that as many answer a first call, on average, as march under the old rule. Only the
average is matched. How unequal the calls are, how wars grow and how deadly they get is not looked at in setting it.

**What is counted.** Only wars that came to a battle. Calls that nobody answers are counted apart, or a rule could pass by calling wars nobody comes to.

**What the pilot gave.** 40 worlds, 284 wars called: 15% of those fit answered a first call under the old rule. Asked at the same calls, 16% would have
gone with the line at 1.25 and 11% at 1.35. So the line is 1.27. Under the old rule itself the deadliest fifth took 69% of the lives (64 to 73) in the pilot,
and 42% marched in later calls.

## Expectations, written before any world had been run with the switch on and a war in it
160 new worlds of 20 years, seeds `wars`: the old rule (`base`), the new (`ask`), and the new with friends worth nothing (`alone`).
1. The deadliest fifth of wars takes 60 to 95% of the lives, as in reality.
2. In at least two thirds of first calls, under a fifth of those fit go. (With the average matched this can still fail: every call could bring out the same middling share.)
3. More go to later calls than to the first ones, because of the dead, though no dice make it grow.
4. With friends worth nothing the deadliest fifth takes less, by 5 points at least. That is the explanation offered: people going because others go.
5. Deaths of all causes do not rise beyond chance.
6. With each of the three numbers halved and doubled (the line moved by 0.2 either way), on 160 worlds, 1 still holds.

The rule is worth keeping if 1, 2, 5 and 6 hold. If 4 fails, it may still be better than the old one, but the reason it works is another.

## What it showed
160 worlds of 20 years, five towns of about 150 people, each run three ways (run 51956412317).

| | Old rule | Everybody asked | Friends worth nothing |
|---|---|---|---|
| Deadliest fifth of wars, share of the lives | 69% (67 to 71) | 62% (60 to 65) | 62% (59 to 64) |
| First calls where under a fifth went | 87% | 78% (75 to 81) | 87% |
| Went at a first call, mean | 15% | 16% (15 to 17) | 13% |
| Went at later calls, mean | 41% | 19% (18 to 21) | 16% |
| Wars fought, a world in 100 years | 27.7 | 27.0 | 27.1 |
| Calls that came to no battle | 14 of 910 | 128 of 1,009 | 145 of 1,035 |
| Lives a war | 6.7 | 4.1 (3.7 to 4.5) | 3.3 |
| All deaths, per 1,000 people a year | 22.1 | 21.5 (21.0 to 22.1) | 21.2 |

1. **Held, near the line.** 62%. Without the low start and the growth by dice the pattern is weaker (-7 points, -10 to -3), and it is still there.
2. **Held.** In 78% of first calls under a fifth went.
3. **Held, but by little.** 19% against 16%. The dead do bring more people out, far less than the old dice did (41%).
4. **Failed.** With friends worth nothing it is the same 62%. **People going because others go is not why most wars are small.** The explanation offered is wrong.
5. **Held.** Deaths of all causes do not rise. If anything they fall (-0.5 per 1,000, -1.0 to -0.0), because fewer die in war.
6. **Failed.** On the same 160 worlds (run 51958642775):

| | Deadliest fifth, share of the lives | Lives a war | First calls with under a fifth |
|---|---|---|---|
| As tested | 62% (60 to 65) | 4.1 | 78% |
| Friends worth half / double | 63% (61 to 65) / 68% (65 to 70) | 3.7 / 6.0 | 82% / 65% |
| A grudge worth half / double | **57% (54 to 60)** / 71% (68 to 73) | 2.8 / 8.6 | 85% / 70% |
| A grudge worth nothing | 56% (52 to 61) | 2.4 | 87% |
| The line lower / higher by 0.2 | **58% (56 to 61)** / 62% (58 to 66) | 9.8 / 1.9 | 30% / 95% |

## What follows
**The rule is not adopted, and `CALL.ask` stays off.** It needed 1, 2, 5 and 6, and 6 failed: two of the six changes fall below the mark. No number was moved to save it.

**What was learned, seen afterwards and so not yet tested:**
- **The few terrible wars come from grudges.** The more it counts what people hold against a town, the more unequal wars get: 56, 57, 62 and 71%. The dead
  of one battle bring out the next army. This is the old rule's idea (dead call for more dead), now carried by people and not by dice.
- **That most wars start small is still not explained.** It follows from the line: move it down by 0.2 and only 30% of first calls bring out under a fifth.
  The line was set to give the old average, so the small start is still put in, by another door.

**What would explain it:** people who decide from what going costs and brings them: a field left in the busy season, a share of the plunder, what they saw
happen to those who went before. Then the line is not a number but what somebody stands to lose. That needs new expectations and new worlds, and it touches
how people choose by what they have learned, where work of 24 December is not yet on GitHub.

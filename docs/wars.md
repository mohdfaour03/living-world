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

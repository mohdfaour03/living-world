# Whose hands put up a house: what should follow? (24 December 2026)

A family that built for itself used to get its house in lumps, at midnight, with nobody at the site and no help from next door. Owners
pulled down a sound hut as soon as they had twice the price of a frame. This page says what replaced that, and what I expect of it.
The rules are in `src/sim/hands.ts`, called from `works.ts`, `mind.ts` and `sim.ts`. If a rule or a number changes before the run, this page changes with it.

## What the rules say
- **Work is seen** (`seen`). Whoever builds or thatches for themselves walks to the house in the morning, works there with what tools they own or can borrow, eats,
  talks, and is not at their job meanwhile. The house gets on only while somebody is there. In winter a day holds less than half the work.
- **Staying home to build** (`stay`). A family in a tent on its plot takes days off work as long as the food they have, and what their coins could buy of
  what the town has, would last until the roof is on, with two days over. In winter two days' food is enough. A farm or workshop
  that is still going up comes before the house for those who are to work in it.
- **Neighbours** (`help`). In the evening the family asks people it knows and likes, those it likes best first, for the day they have off, and no more than it has bread and work for.
  They say yes more often to people they like, to kin, to those they trust, and to those they owe a day. They never do to somebody they bear a grudge.
  A neighbour gives one real day, which is a sixth of a day here, and gets a meal out of the family's pantry.
- **It is remembered** (`help`). Both sides know who owes whom. Somebody who had help and stays away when asked loses the family's liking, and the story gets round.
  Whoever goes home hungry likes them less. Half of what is owed is settled in other ways in two years.
- **Settlers know each other** (`help`). People who set out together keep what they were to each other at home. Before, each household was a stranger to the next.
- **What the money is for** (`spare`). An owner builds a better house once they can spare the price of it and of what the old one would still have fetched. A year's
  bread for the household comes first, and what is over is shared with each child who is still to marry. Parents give a child who marries one such share, where it was 12% of
  their coins. Whoever builds to let builds the cheapest kind, because the rent is the same.
- **The market place of a new town** (`stalls`). Nothing stands there on the first day. People trade off carts, and what is stored gets as wet as in
  a barn without a roof, until the town has paid somebody to put it up.

With all five switches off, the world is the same as before them, to the last digit.

## What is written by hand, and what is not
By hand: whom people ask, what makes somebody say yes, that help is owed back and that staying away costs something, that a family builds while its food lasts,
that bread comes first and that each child has as good a claim on what is left as the house has.

Not written anywhere: who gets how much help, that newcomers and disliked people get less, how many days a family spends on its house, how long it lives in a tent,
how much of the help is returned, how many frames there are in a village, and how fast they spread.

**Not in the rules at all,** though it was in real villages: a frame that takes a dozen people to lift, so that nobody can do without neighbours; help with
harvests, births and illness; masters who object when somebody stays away; borrowing for a house; and dowries in goods. Only houses that families build themselves get help. Parks and squares are still built by nobody.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| A neighbour gives one real day | 16 men raised a log house in a day (Traill 1836). Half a day or a day (Wilson 2023, on Ontario farm diaries) |
| In winter 0.45 of a day's work gets done | "Seldom could we work half the week" (Mourt's Relation 1622), for one January |
| A helper eats 0.6 of a meal | A guess: twice what a person eats in one real day |
| Nobody stays home from work with less than two days' food | A guess |
| Yes from a friend 0.8, from somebody barely known 0.4, from somebody who dislikes them 0.15 | Guesses. Traill says that people seldom refuse, Wilson that those who gave nothing back were left out |
| Each turn owed is worth 0.2 more or less; kin and trust count as one turn | A guess |
| They ask people they know at least a little and do not dislike | A guess |
| Staying away costs 0.03 of liking, 0.13 if a turn was owed, and then the story gets round | Guesses |
| A turn of help is worth 0.09 of liking, about a long talk; no meal costs 0.1 | Guesses. Wilson has one family to whom nobody came back after a poor meal |
| Half of what is owed is settled otherwise in two years | Wilson: of 19 neighbours one farmer had help from, 13 were paid back some other way. The two years are a guess |
| A year's bread comes before the house | People lived from one harvest to the next. That it is a whole year is a guess |
| Each child has a claim as good as the house | A guess. Daughters of labourers took £1 to £5 into marriage and those of husbandmen £10 to £15 (Bailey 2003, read only in a summary), when a labourer earned £10 to £15 a year |
| An old house fetches the price of a new one of its kind, less what mending it would cost | A guess |
| The market costs a hut's work and goods for the ground it covers | A guess |

## Expectations, written before the run
Planned: 40 worlds of 40 years, five towns of about 150 people, against the same worlds with the five switches off.

What had been seen when these were written: two new towns followed for a year, one pair of older towns for four years and two pairs for nine years. In the new towns families gave 31 and 33% of
the wage days they had in camp to the house, and neighbours did 3 and 7% of the work. In the two older pairs 54 of 164 houses had frames at the start and 62 of 151 after nine years.
No number was moved because of them. Where a range below is mine and not from a source, it says so.

1. **Days for the house.** A family in a tent with a job gives 15 to 50% of its working days to the house until the roof is on. There is no good source. The middle, 25%, is a guess.
2. **Neighbours' part.** Neighbours do 10 to 30% of the work on houses that families build themselves. Traill's 16 men gave 16 days to a house that took perhaps 60 to 100. **I expect
   this one to fail in new towns,** where everybody has a house of their own to build and 3 to 7% was seen.
3. **Who has friends.** Among families with as many hands, the third with the most people they like get their roof in at most 0.9 of the time the third with the fewest takes. The number is mine.
4. **Newcomers.** Families that came from another town within the last two years get less than two thirds of the neighbours' days that others get for the same house. The number is mine.
5. **Help goes back.** 20 to 50% of the turns given are returned as a turn within four years. Wilson's farmer returned 6 of 19 with work.
6. **From huts to frames.** Villages in which a third of the houses have frames at the start need 30 to 80 years until two thirds do. Real ones took some 40 to 70. The old rules took about ten.
7. **Nobody starves for a roof.** In the first year of new towns no more people die of hunger than with `stay` off, give or take two in a hundred settlers. The number is mine.
8. **A market within the year.** In at least eight new towns out of ten the market stands within a year. The number is mine.

## What it showed
40 worlds of 40 years, six ways, commit 255dceb, with all the other rules of that day on. 4,181 houses were put up by those who live in them, 2,953 of them in 119 new towns. In brackets is the 95% range over the worlds.

| | Expected | Found | |
|---|---|---|---|
| 1 | A family in a tent gives 15 to 50% of its working days to the house | 25.8% (24.3 to 27.4) | held |
| 2 | Neighbours do 10 to 30% of the work, and I expected new towns to fall short | 3.2% in old towns (2.7 to 3.9), 3.3% in new ones | **missed** everywhere |
| 3 | The third with most friends get their roof in at most 0.9 of the time of the third with fewest | 1.38 times as long (1.31 to 1.48) | **missed, the other way round** |
| 4 | Newcomers get less than two thirds of the neighbours' days others get | 0.16 (0.12 to 0.22) | held |
| 5 | 20 to 50% of turns given are returned within four years | 1.6% (1.5 to 1.7) of 73,544 turns | **missed** |
| 6 | From a third of the houses framed to two thirds takes 30 to 80 years | 25 years in the middle village, against 14 under the old rules; 165 of 198 villages got there | just short in years, inside the range as a yearly rate |
| 7 | No more settlers starve in the first year than with `stay` off, give or take two in a hundred | 1.6% against 0.8% | held |
| 8 | The market of a new town stands within a year in eight towns of ten | 97.5% (94 to 100) | held |

Five held, three missed.

**In plain words.** What gets a family its roof is the days it takes off work, a quarter of them, and not its neighbours. Neighbours do about a thirtieth of the work, where real villages
had a tenth to a third. Hardly any help is ever returned. Newcomers do get much less of it, as expected. Villages now take 25 years to go from a third of their houses framed to two thirds, where they took 14:
nearer the 40 to 70 of real ones, and not there yet. Nobody starves for it and nobody is worse off.

**The three misses belong together, and they are the rule's fault.** People are asked for the one day in six they have off, and say yes by a chance I wrote. With so little time on offer, help cannot be a large
part of a house, and since few are ever asked twice by the same family, nothing comes back. That families with many friends wait *longer* for their roof was already so before neighbours helped at all (1.21 times),
so it has another cause, which was not looked for: such families may simply be the larger ones with more to build, or spend their own days at other people's houses. In short, a hand-written rule about asking and
saying yes did not produce what real villages did. It is one of the rules that a general way of deciding should replace ([by-hand.md](by-hand.md)).

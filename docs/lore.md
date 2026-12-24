# People choose by what they have learned: what should follow? (24 December 2026)

The owner asked whether anything in this world is not put there by hand. A reading of all the rules on the same day found that every choice
anybody makes is a sum with weights typed by hand, a little dice, and the highest sum wins, and that nobody ever learns from what an act did
for them ([by-hand.md](by-hand.md), the first of its fifteen worst). Since this round every person can carry a list of the things they know
how to do, with what they believe comes of each. They fill it from what happens to them, from what they see and from what they are told, and
they can choose what to do next by it. All of that is behind switches that are off as the world is played. `scripts/lore.mjs` sets it beside
the old rules. **Nothing large has been run.** This page says what the rules are, what in them is still written by hand, and what is expected.

## What the rules say
The list in a person's head is `src/sim/lore.ts`, called the head. What the towns do with it is `src/sim/deeds.ts`. This page describes the
two as they stood on 24 December on their own branches, the head at commit 6ddaec3 and the towns at 9bcbd42, before the parts of the round
were joined. The head changed in three places after that, each after a measurement showed a fault; they are listed at the end of
[lore-names.md](lore-names.md), which also gives every name of the head and how it is called. The same head is used by the bands of the experiment with materials, which this page leaves out.

**The head**
- **A way.** What somebody knows how to do is a way, and a way is five things: a deed, what it is done to, with what or where or with whom,
  the part of the day, and a few settings. "Buy, bread, at the market, in the morning" is one way and the same in the evening is another. In
  the towns the second and third are a kind of stuff or a role, such as home, their work or a friend's house. They are never one building or
  one person, because people move between towns and take their heads along.
- **A belief.** For each way a person knows they hold: the share of tries that came to anything, how long it takes, what came of it in up to
  four kinds (a need eased, or stuff gained, with a minus for what went in), how much the results varied, when they last did it, how often,
  whom they had it from, and whether it once surprised them.
- **How badly off somebody is** is one number: for each need a weight times the square of what is lacking, added up. Nothing in the head
  ranks one want above another.
- **Choosing.** Of the ways they know that can be begun now, a person looks at the twelve they believe best and at two more drawn at random.
  For each they reckon the share of tries that come to anything, times how far the believed outcome would bring that number down plus what
  the stuff in it is worth to them, less the time at what their time usually brings, plus doubt. Doubt is a throw of the dice, larger where
  results have varied and evidence is thin. The largest sum is done. The head holds no hour, no age and no threshold of hunger or money.
- **Learning.** A doing moves the belief towards what happened, much while evidence is thin and by a twentieth at least. Evidence loses half
  its weight in two years. A try that came to nothing moves only the share of tries and the time. A result far from the belief marks the way
  as odd. Seeing somebody else finish a way counts for half a doing, and being told of one for 0.3.
- **Telling.** In a talk somebody tells one way, drawn by how often they have done it, three times as likely if it once surprised them. A way
  they have only heard of is not told on.
- **Something new.** Now and then a person tries a way they know with one thing changed. In the towns that is the place or the part of the
  day. The new way starts at half of what its parent is believed to bring, with next to no evidence. "Tried, no good" stays in the head and is
  told like anything else.
- **What things are worth.** What a kind of stuff is worth to somebody is learned where it goes in: bread from eating it, coin from buying
  with it. What a tick of their time is worth is what their ticks have usually brought.
- **Lost.** A way that only one person knew is gone when they die. Nobody forgets a way they know. It is only weighed less as its evidence
  fades.

**The towns**
- **Switches.** `watch`: every head records what its owner did under the old rules and what came of it, and nothing else changes. `choose`:
  whoever has watched for three years chooses by their head, and the scoring in `decide()` is no longer asked about them. `gates`: the old
  order for the hungry who cannot pay stays. `share` says what part of the people choose, so that both kinds can live in one town. With every
  switch off no person carries a head, and the saved world is the one it was.
- **Deeds.** There is one deed for each kind of act there was: eat, eat out, sleep, stay home, be with others, take their ease, play, court,
  work, look for work, go to school, go to the clinic, buy, fetch wood, grind, work on a house, go to the festival, protest, borrow, lean on
  a friend, beg, take. A deed is begun the way the old rules began the act, at today's place and for today's length of stay.
- **Whether a deed can be begun now** is a test of facts: the place is there and its door is open, the shelf is not empty, the coin is in the
  purse, the body is able, there is light.
- **What came of it.** When a way begins and when it ends the towns note the person's needs, coin, pantry, logs and flour, add back what the
  body ran down by itself in between, and hand the difference to the head. Pay that arrives while the work goes on falls inside the act. What
  the morning's rules move, such as profit shares, rent, tax, welfare and interest, is left out.
- **Needs.** Eight. Six are the ones the code had (hunger, rest, company, fun, health, comfort), with the weights mood already gave them. Two
  are read off other people: the hunger and health of those in one's care, and standing. At a person's own night, rest weighs 4.2 times as
  much. The need for those in one's care is felt and does nothing yet: no deed is credited with easing it, because a child eats by its own
  doing. A parent whose children fare badly only tries new things more often.
- **What counts as having come to something** is written for ten deeds: eating stilled hunger, buying brought bread or comfort, work brought
  coin, looking for work brought a place, and so on. Every other deed always counts as having come to something.
- **Being caught.** A thief who is caught gets nothing, so that try counts as one that came to nothing. The head does not look at what a
  failed try cost. What the fine and the gaol take is therefore learned only as time lost, and being caught less often shows as a larger
  share of tries that come to something.
- **What pays later.** Somebody who counted only what an act brings at once would never look for work. A place at work therefore counts as a
  thing held. It is worth what a day with it has brought more than a day without, times the days such a place has usually lasted that
  person, and those without one hear this from those with one.
- **Seeing, telling, trying.** Whoever is in the building when a way is finished may see it, with the chance of 0.05 that a worker has of
  picking up an idea from a workmate. In a talk each tells the other one way, the likelier to a child in their care. With a chance of 0.02 a day, times how far the best they know falls short, a
  person tries a way they know at another place or in another part of the day.
- **What stays a rule.** Children under five are fed as before. Children of school age are sent to school. A promised turn on a house is
  kept, and whoever is to sit in gaol goes there. With `gates` on, only somebody hungry who cannot pay may borrow, lean on a friend, beg or
  take, and whoever would beg or take is first made to ask the lenders and then friends. Every length of stay and every amount bought is the
  old one. The hours of doors stay, and nine birthdays still open and close deeds. Somebody who can begin nothing they know stays home. The
  towns' builder counts about 94 numbers in `deeds.ts` that still stand between a chooser and what they do next, and about 41 more inside
  the old functions it asks. [by-hand.md](by-hand.md), part five, has a row for each.
- **The first beliefs come from the old rules.** For three years everybody does what the scoring tells them and learns what it brought. What
  people know when they begin to choose is therefore what the old rules made them do. A way the old rules never sent anybody on is known to
  nobody, until somebody tries it as something new.

**Known weak points.** Stuff that only ever comes in has no worth to the head. Firewood is such stuff, since the house burns it by a daily
rule, and the head's own notes say that nobody who chooses by it will fetch wood unless the towns give wood a worth. The towns give one to a
place at work and to nothing else. Whether choosers keep their homes warm has to be looked at in the first run.

A learner also finds every weak point in what the world answers. Three are known before any run. Alms come by a fixed
chance and fill the stomach without bread being bought, so begging may pay better than work. A debt that cannot be paid is written off. A
jail feeds its prisoners. None of the three is mended in this round. They are answers of the world, and the plan mends them at the cause,
which for alms is its fourth stage.

## What is written by hand, and what is not
By hand: that a way is those five things. The list of 22 deeds and the places each may be done at. The eight needs, their weights and the
square. That people weigh by one sum, look at fourteen ways and doubt by the dice. How fast they learn, how much seeing and telling count, and
how often they try something new. How long anybody stays and how much they buy. Who goes to school, who is fed at home, that a promise is
kept, and the order for the hungry. And everything the world answers when somebody acts: prices, wages, who is hired, alms, the chance of
being caught, jail and what work yields.

Not written anywhere: what anybody does next, at which place and in which part of the day. What they think it brings. Who knows which way
and from whom. Whether two people of one trade live alike. Which ways a town loses. Whether more people steal when fewer are caught.

**Not in the rules at all:** nobody can do a thing for which there is no deed, such as gathering, selling their own bread or minding another's
child. Nobody learns how much to keep by or when to stop, since lengths and amounts are the old ones. Nobody plans beyond the next act, except
through a place at work. What people know of shelves, prices and doors is exact and not learned.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| Three years of watching before anybody chooses | A guess. The run tries one and a half and six |
| The six weights of the old needs: 0.20, 0.21, 0.20, 0.15, 0.12, 0.06 | The weights mood already gave them in `updatePerson`, which were typed in without a source |
| Those in one's care weigh 0.16 and standing 0.06 | Guesses: half of what hunger and health weigh together, and as little as comfort |
| At night, rest weighs 4.2 times as much | The 1.1 against 0.26 that the old scoring had for sleep. A guess taken over |
| The square in "how badly off" | A guess. With it the second half of a want weighs three times as much as the first |
| A choice looks at 12 ways believed best and 2 at random | Guesses |
| A doing moves a belief by a twentieth at least; evidence halves in two years | Guesses |
| A result two roots of the spread from the belief is odd | A guess |
| Seeing counts 0.5 of a doing and being told 0.3 | Guesses |
| An odd way is told three times as readily, and a child in one's care is told three times as readily | Guesses |
| A new way starts at half its parent's belief, with a tenth of a doing as evidence | Guesses |
| A belief holds four kinds of outcome | A guess, set by the room a head takes |
| Keeping a thing by costs a hundredth of its worth a day | What a pantry loses in a day. Nobody uses it in this round |
| The chance of 0.05 of seeing a way finished | The chance that a worker picks up an idea from a workmate in the old rules (`arts.ts`), itself typed in |
| A try at something new with a chance of 0.02 a day | The plan's figure, which is the rate of tinkering in the experiment with materials. A guess |
| A place at work is worth the difference of a day, times the days it lasted | A reckoning of this round. No source |

`trieshalf`, `triesdouble`, `heedhalf` and `heeddouble` halve and double the two strengths of the head, how often people try something new and
how much a telling counts. `from1` and `from6` change the years of watching. **The weights of the needs are not halved and doubled in this
run**, although the plan asks that each be. That is still to do before a result is believed.

## Expectations, written before the run
Written on 24 December 2026, before any large run. Planned: 160 worlds of 20 years, five towns of about 150 people, seeds `lore`, each world
run thirteen ways: `old`, `watch`, `choose`, `nogates`, `half`, `from1`, `from6`, `trieshalf`, `triesdouble`, `heedhalf`, `heeddouble`, and
`oldcatch` and `choosecatch`, in which a thief is caught half as often from the eighth year on.

The ranges are the plan's. Its author had run nothing and says so: they come from reading the code, and those without a source are marked.
Not blind: to test the script, small worlds of two towns of 60 people had been run for three and five years, and their output had been seen.
What they showed is under the list, and it is not good. Nothing below was moved to fit them. The numbers in square brackets are those the
script prints.

1. **Nobody dies of it.** Deaths per 1,000 people a year with choosing are 0.85 to 1.3 times those under the old rules, with the whole 95%
   range inside [1].
2. **Nobody starves for it.** The share of people starving on a day is below twice that under the old rules [2].
3. **Choosers fare like their neighbours.** Where half the people of a town choose and half follow the old rules, the choosers go hungry on
   0.7 to 1.5 times as many days as the others [3].
4. **It costs little time.** A simulated year takes 0.9 to 1.3 times as long as under the old rules [4].
5. **People answer to something the old rules cannot answer to.** After a thief is caught half as often, thefts over the next five years are
   1.2 to 3 times those of the same worlds left alone. Under the old rules that figure is 0.9 to 1.15, because the chance of being caught
   plays no part in the old choosing [5]. The towns leave taking open only to the hungry who cannot pay while `gates` is on, so the rise, if
   there is one, comes from them.
6. **People can be wrong.** At year 20 at least one adult in ten holds as bad a way that pays others like them better than what they do [6].
7. **Towns can differ.** The spread between towns in hours worked by a grown person is at least 1.5 times that under the old rules [7].
8. **An expected bad result.** Without the conditions for the hungry (`nogates`), begging is among the three best-paid deeds by the hour in
   more than half of the worlds, and grown people spend at least five times as many hours begging as under the old rules [8].
9. **The patterns of real life mostly stay.** Of the 14 pattern checks, no more than 3 that held under the old rules are lost with choosing,
   and mood still follows the clock [9]. The plan's author says of this number that it is theirs and has no source.
10. **Watching changes nothing.** With `watch` alone, deaths, thefts and hungry days are the same as under the old rules in every world, year
    by year. The towns' own test compares the saved worlds, heads left out, which is the stricter check.

**What each would mean if it fails.** If 1, 2 or 3 fails, choosing stays off, and the cause is looked for in the table of the best-paid ways
before any number is changed. If the range of 5 under choosing includes 1, people are not learning from what happens to them. If fewer than
one adult in fifty holds such a belief as in 6 and towns differ no more than before, the head adds nothing that anybody can see. If begging
does not spread in 8, the conditions for the hungry can go at once. 1, 2 and 5 should come out the same way in the six variants with other
strengths and other years of watching. If they do not, a guess decides the answer.

**How the script reads them.**
- 5 compares thefts per head in the eighth to twelfth year, world by world.
- 6 needs four readings, and they are fixed here. "What they do" is the way somebody did most often in the last five years for one deed and
  one thing, such as buying bread. Another way of that deed and thing, at another place or in another part of the day, is "held as bad"
  when they know it and believe it pays less by the hour. It "pays others like them better" when people of their town and trade, they
  themselves left out, got more from it by the hour than this person got from their own way, with five doings at least on each side. What a
  doing paid and what a way is believed to pay are reckoned by one yardstick of the head, at the relief the person is used to. The plan
  names no margin, so a handful of doings that differ by chance count too. The script therefore also counts where the others got a quarter
  more, and twice as much. Both margins are guesses of mine.
- 7 takes the hours a grown person works in a day over the last five years, town by town, and the spread of that between the towns of one
  world.
- 8 ranks deeds and not single ways, since the ways of begging differ only by place and part of the day.
- 9 counts a check as held when it holds in at least half of the towns of 60 people or more.

**What the small worlds had shown.** Small worlds were run only to see that the script works. A few worlds of 120 people show nothing
about deaths or hunger, and nothing is claimed from them. They are told here because they were seen before this page was finished.

On the old rules, two towns of 60 people for three and five years: the script ran, and its hours of the day added up to 24.

With choosing, two such worlds of five years, the head and the towns as named at the top put together in a scratch folder, each beside the
same world on the old rules. People chose from the fourth year on, so three of the five years are the old rules in both columns. In both
worlds the two years of choosing went badly:

| | Old rules | Choosing |
|---|---|---|
| Deaths a thousand people and year | 15.3 | 64.6 |
| Share of people starving on a day | 0.5% | 7.8% |
| Hours of work in a grown person's day | 5.82 | 4.15 |
| Hours begging in a grown person's day, with the conditions for the hungry on | 0.07 | 0.65 |
| Pattern checks that hold in a town, of 14 | 7.00 | 5.25 |
| Seconds for a simulated year | 3.0 | 5.8 |

Begging was among the three best-paid deeds in both worlds, mood no longer followed the clock in most towns, and nearly every adult was
counted under 6, also with the margin of two. Grinding at home paid best by the hour, and people believed looking for work to pay seventy
times what it paid. If the large run shows the same, expectations 1 to 4 and 9 fail and choosing stays off. The table of the best-paid ways
is then the place to look first, before any number is changed.

## What it showed
**People who choose by what they have learned do not keep their towns alive. Choosing stays off.** The large run was not made: four small worlds
fail so plainly that 160 large ones would only measure the same failure. What follows is from small worlds, which prove no rate of death or hunger,
and is reported as that.

**What was run**, on the joined code of the round (branch `dyn`), two towns of 60 people each time.

| | Old rules | Choosing |
|---|---|---|
| Two worlds, five years (`scripts/lore.mjs`, `smoke-a`, `smoke-b`): deaths per 1,000 people a year | 15 | 98 |
| people starving on a day | 0.5% | 10.1% |
| hours of work in a grown person's day | 5.8 | 4.2 |
| hours begging in a grown person's day, with the conditions for the hungry on | 0.07 | 0.85 |
| seconds for a simulated year | 4.7 | 9.3 |
| `fen`, three years of watching and five of choosing: deaths in the first year of choosing | 2 | 32 |
| `gorse`, the same | 2 | 71 |

In `fen` and `gorse` a fifth to two fifths of the people died in the first year of choosing. Those who lived stayed hungry: in `fen` 16.6%, 8.6%,
3.7%, 0.3% and 0.2% of people were starving on a day in the five years, against under 0.1% on the old rules.

**Against what was expected**, as far as small worlds can say.

| | Expected | Found | |
|---|---|---|---|
| 1 | Deaths 0.85 to 1.3 times the old rules | 6.2 times, in two worlds | **missed** |
| 2 | Starving on a day under twice | 18 times | **missed** |
| 4 | A year takes 0.9 to 1.3 times as long | 2.0 times | **missed** |
| 6 | At least one adult in ten holds as bad a way that pays others better | 99 in 100, and 86 in 100 even where it paid the others twice as much | cannot be read: with six parts of the day some other way always looks better. The mark needs another reading |
| 8 | Begging spreads **without** the conditions for the hungry | it spread **with** them: 12.8 times the hours | worse than expected |
| 9 | No more than three pattern checks lost | one lost, and it is the one named: mood no longer follows the clock | cannot tell from four towns |
| 3, 5, 7, 10 | | not run, or nothing to say from two worlds | |

**What holds.** With the switches off the world is the same to the last digit (four fingerprints, and the saved content of five worlds after three
years). With watching on it is the same once the heads are left out. Nobody who chooses was ever handed to the old scoring: 0 times in 360,000
choices. People's heads do differ: after three years of watching 58% of the ways in a head were had from somebody else, and of 613 pairs of people
of the same trade in the same town none had the same list. A world saved with heads in it, and with a household on the road, loads and goes on.

**Why, as far as it was seen.** Each of these was read off heads and tallies in one world. None is proved as the cause.
1. **A day's work is believed to cost more than it brings.** On the morning of the switch a farm hand holds that work brings 7 coins in 55 ticks.
   A coin is worth 0.015 to her and a tick of her time 0.008, so the day's pay is worth 0.10 against 0.42 of time. Under the old rules 15.7% of
   adults were at work at eleven in the morning, with choosing 6.7%. Less was grown, and then people starved.
2. **What a tick of time is worth is set by sleep.** The head prices time by what all of a person's doings bring, and rest weighs 4.2 times as
   much at a person's own night, a number carried over from the old scoring. One night's sleep then counts for more than all the meals of a day.
3. **Bread is priced at what eating it stilled.** By construction a meal then brings nothing over the bread that goes into it, and less than
   nothing once its time is counted. What bread is worth to somebody who has none plays no part. This is the old puzzle of water and diamonds, and
   the plan had its answer only at a later stage.
4. **What only ever comes in has no worth.** Firewood is worth nothing to any head, and a cold hearth moves no need in the code, only the chance
   of dying in winter. Hearths were cold on 3.1% of days against 0.1%. Rent, tax and relief are moved by the morning's rules and are seen by no head.
5. **Looking for work is believed to bring 67 times what it brought** (12.8 against 0.19 for an hour): a place at work is counted as a thing held,
   and its worth is a reckoning that nothing checks.
6. **Begging and leaning on friends took the place of work for many,** with the conditions for the hungry on: 7,523 times begged and 28,949 times
   leaned on a friend in five years in `fen`.
7. **In a third of all choices nothing the person knew could be begun** (114,429 of 359,846 in `fen`), and they stayed at home. In the heads that
   were read these were starving people at night.

**What this means.** The fault is in the kind of rule, not in a number: what an act brings at once, set against an average worth of time and an
average worth of stuff, cannot see that work today is bread next week. No number of the head was moved to make towns live, and none will be. The
next round finds out by trials which of the seven is the cause, and changes how worth is reckoned, with new expectations written first. The scripts
that show the failure in two minutes are in `scripts/trials/` (`choose.mjs`, `ways.mjs`, `heads.mjs`).

**The head's own tests** pass, 34 of 35. The one that does not: a million choices for a head of 120 ways take 2.6 seconds on a quiet laptop, where
under 2 was asked.

# Boats: who has one built, and what goes by water? (24 December 2026)

More than half the towns on the island lie by the sea or on a river, and until now nobody in them had a boat. Everything went by cart, sometimes for three days
around a bay. Boats now exist, and only because somebody ordered one, a workshop built it and somebody paid.

## What the rules say
They are in `src/sim/boats.ts`. The order and the building of a boat are those of a cart, in `src/sim/tools.ts`. Trade, settlers and war are in `src/sim/realm.ts`.

- **Where boats go.** On the sea, and on a river from where it has run 25 tiles from its springs. A town has a landing place if such water lies within three
  tiles of it. The way from one landing place to another is the quickest one over water. The nearest way may lead a long way round, or there may be none.
- **Building one.** 13 days of work and 7 goods, in a workshop that makes nothing else in those hours. It belongs to the farm or workshop that paid for it.
- **Who orders one.** Whenever a merchant would have earned more by water and there was no boat, or the only one was in its last year, the town remembers what its owner would
  have been paid. Once a year of that covers what a boat costs in a year, and a quarter more, the place with the fullest till has one made. A boat that is out
  counts as no boat, so a busy port can get a second. Nobody orders for a trade they have not missed.
- **Road or water.** A merchant with something to sell works out both. A cart costs a share of what it carries. A boat costs the same full or empty: a hand's wages there and back
  and the wear. It holds three cartloads. The merchant takes whichever leaves more, and the owner of the boat gets a third of the difference.
- **The crew.** The merchant and one hand, kin before others and people without work before those with a job. The hand is a named person who is paid, is away from work, and comes home or does not.
- **Winter.** Nobody puts to sea in winter. Those still out come home, at three times the risk.
- **Storms.** One draw for everybody at sea that day, not one for each boat. A wreck takes the boat, the cargo and all aboard. Their families mourn them like anybody else. On a river
  nobody is lost.
- **Wear.** A boat rots whether it sails or not and is used up after ten years.
- **What can happen to a boat.** It stays with the farm or workshop when the owner dies, and is sold when the place closes. In the port of an enemy it is taken with its cargo and the crew walk
  home. Those who sack a town in earnest sail one home, if they live by the water. If the merchant dies on the way the hand sells the cargo, but nobody sails a boat home alone.
- **Settlers** go by water when that is quicker, there is a boat, and the town can pay two people to bring it back. They can also drown. When a town is given up, the last to leave take
  its boats, if the water leads to where they are going.
- **Robbers** on the road cannot reach a boat.

## What is written by hand, and what is not
By hand: where a boat floats and how fast it goes, how many sail it, that it is laid up in winter, what a storm takes, how owner and merchant share, and that one is ordered when the
trade that was missed would have paid for it.

Not written anywhere: which towns have boats and how many, what goes by water and to whom, what freight costs, whether a boat pays for itself, and what boats do to the price of bread.

**A check from the other side.** The price of freight is not in the rules, so it can be compared. Over the 96 pairs of towns that water joins on 40 maps, a cartload of grain costs
eight times as much by road as in a full boat (the middle pair), and 2.7 times as much when the boat carries one load only. For the 14th century the researcher remembered 8 to 1 for the sea, and found 2 to 1 for
rivers. The numbers below were chosen before this was worked out. By 1690 it was 50 to 1, with ships of a hundred tons and more.

**Left out**
- **Fishing.** The only figure for a catch is from Shetland around 1870, with lines of a thousand hooks, sold to merchants, in a good season. Halved for older gear it gives 3 meals a day
  for each fisherman, between 1.5 and 6.5. That range runs from "not worth it" to "better than a field", so the guess would decide how many people the coast feeds.
- **Shares.** Real boats were owned in shares, because one storm can ruin a single owner. Here one farm or workshop owns the whole boat and carries the whole risk.
- **A cargo for the way home.** Merchants come back empty, by road as well. That makes a voyage dearer than it was.
- **Movers, relief for the hungry and armies** go by road, even where a boat lies ready.
- **Oak.** A boat takes goods like a cart does. No tree is felled for it. A 14 m boat took some ten large oaks and 85 crooked pieces.
- **Tarring and mending.** Counted as faster wear, see below.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| A boat: 13 days of work and 7 goods, for 3 tons | **The weakest number.** No price of a small boat before 1700 was found. River trows of 60 tons cost some 3 days of a craftsman a ton in the 1790s (search summary), copies of a Viking coaster 50, built by volunteers ([Roskilde](https://www.vikingeskibsmuseet.dk/en/visit-the-museum/exhibitions/the-five-reconstructions/roar-ege-estrid-byrding-skuldelev-3)). Seven is a guess between them |
| It holds three cartloads: 1260 meals or 78 goods | That a cart holds a ton is a guess, and so is the size. Fishing boats were mostly under 20 tons |
| Two aboard | A guess, from 3 tons a man in small craft. The Viking trader of 20 tons needs at least six ([Ottar](https://www.vikingeskibsmuseet.dk/en/professions/the-boat-collection/ottar)) |
| At sea 110 tiles a day against a cart's 44 | A guess: 75 km on a fair day (4 to 5 knots for nine hours) against 30 |
| On a river as fast as a cart | A guess. Under oars a loaded boat makes 1.5 knots, 20 km a day (Ottar) |
| Half a day more for each crossing, to load, unload and wait for the wind | A guess. Colliers made ten voyages a year, about 20 miles a day with all that in it |
| A landing place at most three tiles off; a river carries a boat after 25 tiles | Guesses. 25 km of river drain about 140 square km (Hack 1957, from memory) |
| Used up in ten years | They lasted 20 to 32 years ([Roar Ege](https://exarc.net/ark:/88735/10502)). Upkeep of 6% of the price a year is a guess. Nobody here tars a boat, so 25 years with upkeep are counted as two and a half boats |
| A day at sea costs one boat in a thousand, in winter three | What insurers asked in the coal trade in 1838 to 1840, which also paid for damage ([article](https://www.cambridge.org/core/product/E988A6DE47C63F31FD7AA2D63DDE98C9/core-reader)). Summer to winter was 1 to 1.7 or 1 to 3.2 |
| A storm takes one boat in five of those out | A guess. Seventeen from Shetland were lost in one of 1832 |
| An owner reckons to lose 4% a year | A guess below the 5 to 7.7% of the coal ships, which sailed nearly all year |
| The owner gets a third of what the water saves | A guess. The boat took the largest part of a catch, how much is not known |
| Winter is 12 days, a quarter of the year | The season the simulation has. Hanseatic ships lay still from November to February, from memory |
| All aboard drown, and nobody on a river | Guesses |
| The coin of drowned settlers goes to the town they left | Written by hand. No mint makes new coin here, so coin on the sea bed would be missing for good |

`node scripts/boats.mjs run <out> <seed> <variant>` counts all this. `half` and `double` change the work and goods in a boat, `calm` has no storms, `none` has no boats.

## Expectations, written before any large run
Planned: 40 worlds of 40 years, five towns of about 150 people, `base` against `none`, then `half` and `double`.

Not blind. The rules were written first, but then about fifteen worlds of 2 to 6 years with two to four small towns were run to find faults, and 40 maps were looked at. I say below where that had already
shown an answer. One rule changed on the way: at first a town counted all its trade by water when it weighed another boat, not only what it had missed, and one town ended up with five. That was a mistake in
the reasoning. No number was changed.

1. **Half the towns have a landing place**, 45 to 65%. Known already from the maps: 55%. So this only checks the counting.
2. **Boats are few.** Of the towns that water joins to another, 40 to 90% have a boat after the fifth year, and a town has 0.5 to 2 on average. English fishing villages sent out two or three, some nine or ten
   ([report](https://www.medievalists.net/2015/01/peasant-peasant-peasant-medieval-maritime-peasant-lives)), but they fished.
3. **They sail often enough.** 3 to 10 voyages a year for each boat. Colliers made ten. **I expect this to come out low:** the small worlds had about two. If it does, look first at the empty way home.
4. **The water gets part of the trade, not all of it.** Between towns that water joins, 10 to 40% of the trade by worth goes over it. Grain does and craft goods do not, because
   a cartload of goods is worth much more than what it costs to move. The range is mine.
5. **Boats pay, just.** Owners earn 0.8 to 1.6 times what a boat costs them in a year. Below 0.8 people here have boats built that they should not, and the way a town
   judges the trade it missed is wrong. The small worlds had 0.3 to 1.6 times.
6. **Few are lost.** 0.2 to 1.5% of all boats in a year, against 5 to 7.7% of the coal ships, because these are at sea for days and not for months. Drowning is less than 1% of all deaths.
7. **Bread costs more nearly the same.** The gap in the price of bread between towns that water joins is 2 to 20% smaller than in the same worlds without boats. That trade evens out
   prices is well known, the range is mine.
8. **Nobody starves for it.** A boat can carry three times as much grain away as a cart. The share of hungry people and the deaths change by less than a tenth either way, over all towns together. If
   hunger rises in the towns that sell grain by sea, look at what `trade` leaves in the barns.

Numbers 5 and 8 are the ones to look at first. 5 must come out the same way with `half` and `double`: a dearer boat should mean fewer boats, not boats that do not pay. If it does not, a guess decides
the answer.

## What it showed
40 worlds of 40 years, four ways, commit 3d32096, with all the other rules of that day on. In brackets is the 95% range over the worlds. *Held* means the whole range lies inside what
was expected, *missed* that it lies outside, *cannot tell* anything else.

| | Expected | Found | |
|---|---|---|---|
| 1 | 45 to 65% of towns have a landing place | 61% (57 to 66) | cannot tell; the figure is inside |
| 2 | 40 to 90% of the towns joined by water have a boat, 0.5 to 2 each | 85% (81 to 89), 1.6 each (1.4 to 1.7) | held |
| 3 | 3 to 10 voyages a year for each boat, and I expected it to come out low | 1.8 (1.5 to 2.0) | **missed**, low as feared |
| 4 | 10 to 40% of the trade between them goes over water, by worth | 66% (63 to 69) | **missed** |
| 5 | Owners earn 0.8 to 1.6 times what a boat costs them | 2.1 (1.8 to 2.5); 3.6 when a boat costs half, 1.3 when it costs double | **missed** |
| 6 | 0.2 to 1.5% of boats lost in a year, drowning under 1% of deaths | 0.8% (0.6 to 1.0); about 0.5% of deaths | held |
| 7 | Bread costs more nearly the same, by 2 to 20% | 29.0% apart against 29.9% without boats | cannot tell; the figure is inside |
| 8 | Hunger and deaths change by less than a tenth | hungry 0.76 against 0.70%, deaths 26.0 against 25.7 per 1,000 | held for deaths; cannot tell for hunger |

**In plain words.** Where towns can be reached by water nearly all of them come to have a boat, without anybody being told to. A boat makes fewer voyages than one did, but each carries so much
that most of the trade goes that way. A dearer boat means fewer boats that still pay, as it should: the guess about what a boat costs does not decide the answer.

**Not explained yet:** why boats lie idle most of the year and still pay twice their cost. The owner's fee is a share of what the voyage earns, so a few very good voyages are enough. Real owners in that position
would have built more boats until it paid less, and nobody here does so because a boat is only ordered when trade was missed.

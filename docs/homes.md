# What does a better house do for those who live in it? (24 December 2026)

Houses are now built, wear out and are mended, but nobody was better off for it: a mossy hut and a sound house were the same to live in.

## What was wrong
- `chill()` makes winter more dangerous for the old, the small, the ill, those with few goods and those without a roof. It never looked at the house.
- `squalor()` makes outbreaks likelier in a town with crowded homes. But the first to fall ill were then drawn from everybody alike, so
  the neighbours carried the risk.

## The evidence, and how it was seen
| What | How strong | Seen |
|---|---|---|
| In the coldest quarter of English homes winter deaths stood at 1.5 times the summer's low, in the warmest at 1.3 ([Marmot Review 2011](https://www.instituteofhealthequity.org/resources-reports/the-health-impacts-of-cold-homes-and-fuel-poverty/the-health-impacts-of-cold-homes-and-fuel-poverty.pdf), quoting Wilkinson 2001) | The figure the rule starts from. No interval is given | in the review; the original could not be opened |
| Each degree of cold outside: 2.8% more deaths in the coldest tenth of homes, 0.9% in the warmest ([NICE 2015](https://www.nice.org.uk/guidance/ng6/chapter/context), same source) | A poor house multiplies the danger of cold, it does not add a fixed amount | one researcher read the page; a second and this author were refused by it |
| **Against:** among 119,389 person-years of people over 75, winter deaths were 1.31 times the rest (1.26 to 1.36) whatever their income; only women and people with chest illness (1.20 times) fared worse ([Wilkinson 2004](https://pmc.ncbi.nlm.nih.gov/articles/PMC517639)) | Better than the figure above | abstract |
| **Against:** 15.4% against 13.7% more winter deaths in the districts with the worst and best insulated housing ([324 districts, 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13217030)) | Averages over districts, so too low for single houses | abstract, by a researcher |
| More than seven to a household: 1.96 times the odds (1.53 to 2.52) of a severe chest infection under five ([Jackson 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3641871)) | Two studies, poverty not taken out. 1.5 is likelier | full text, by a researcher |
| Tuberculosis and crowding: 1.3 to 5 times, no clear line from more crowding to more illness ([Shannon 2018](https://thecompassforsbc.org/wp-content/uploads/WHO-CED-PHE-18.02-eng.pdf)) | 21 studies, no common figure | in the source, by a researcher |
| One ill person infects 28% of the others in a home of two and 9% in a home of six ([Cauchemez 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC3840270)) | So a full home is not more dangerous per ill person | search summary only |

**No study links a house in bad repair to deaths.** They all compare sound houses. That link is a guess, and it carries most of this rule.

**Is brick warmer than daub? Not that anybody has shown.** New daub lets through 3.25 watts and lath and plaster 2.51
([Whitman, measured on one house](https://orca.cardiff.ac.uk/id/eprint/102513/1/PLEA%200162%20-%20Paper%20Chris%20Whitman.pdf), search summary). Brick holds
heat better than either, but its tiles hold less than thatch does. Take a house of 14 by 4.5 metres whose air changes four times an hour
(both assumed here). A sound hut then loses a tenth more heat than a sound framed house, or 7 to 16% if the air changes eight times or twice. Nothing was found to put a figure on brick.

## The rule (`src/sim/home.ts`)
- **Draught** runs from 0 for a sound framed or brick house to 1 for one no longer fit to live in. It is the wear of the house, and 0.1
  more for daub and thatch. A house still going up counts as 1.
- **Winter.** The danger winter adds is multiplied by 1 + a third of (draught - 0.21). It is a third because the English homes give 0.5 against 0.3, later studies
  less than half of that gap, and a third from end to end puts about half of it between the quarters. For somebody old that is 0.15 between the best
  home and the worst. For somebody of thirty it is less than half as much, because winter adds less to begin with. No rule says "the old" or "the ill".
- **Crowding.** Everybody has one ticket in the draw for who falls ill first, and people who live more than six to a house have one and a half.
  The number of outbreaks and of first cases stays as it was.

A check from the other side: with the same fire, a house that loses twice the heat is 5 degrees colder, if a sound one is 10 degrees warmer than outside, as
[two rebuilt houses of about 870](https://exarc.net/issue-2013-3/ea/living-conditions-and-indoor-air-quality-reconstructed-viking-house) were. The rule makes winter 11% more
dangerous there for the old, so 2% a degree. For England as a whole it is [2.0% (1.74 to 2.28)](https://pubmed.ncbi.nlm.nih.gov/30329254/) for each degree outside. One review has only 0.3% for each degree in the living room, so this may well be too much.

**Why nothing was added inside the home.** It was tried out first, with the rule off. In homes drawn by lot a second family moved in, then an outbreak began. Small
children there already had 1.15 times the odds of falling ill (0.92 to 1.43, 238 outbreaks), and 1.55 times (1.25 to 1.92, 136 outbreaks) when
three times as many fell ill at the start. More people bring more home. A second factor on top would count the same thing twice.
With the rule on, the first figure becomes 1.44 (1.19 to 1.74). The two ranges overlap, so the difference itself is not shown.

## Why the average person should not notice
The numbers in `chill()` were written when all homes were alike, so they stand for the average home. The average home is taken to be that of
the first day: wear from 0 to 0.3, six people in ten under thatch. That makes 0.15 + 0.06 = 0.21. It comes from how houses are handed out before
anybody has lived in one, and no death or illness was looked at to set it. That is why it is not tuning. A test fails if the first day changes.
Later on homes can get better or worse than that, and then people are safer or less safe. That is the point of the rule. On the first day nobody lives in a crowded home, so there is nothing to set there.

## Written by hand
- That draught rises evenly with wear, and what "unfit to live in" means for warmth: **guesses**.
- That brick is as warm as a framed house: nothing better was found.
- A third, 0.1 and half a ticket: worked out as above, from modern England and from children elsewhere. `coldhalf`, `colddouble`, `nearhalf` and `neardouble` test them.
- That crowding begins above six: it was in the older rules. The studies say seven.
- Not written: who lives in the draughty homes, whether owners mend them, how many homes are crowded, and whether any of it can be seen in deaths.

## Left out
- **Fuel.** There is none in this world: no wood is cut to burn, nobody pays for heat, no forest shrinks. So every house has the same fire, the poor cannot be cold for want
  of wood, and a better house saves nobody any work. The heated houses above burnt 50 kg of wood a day. Goods, which people buy and use up, partly stand in for blankets and firewood.
- **Hard and mild winters.** All winters here are alike.
- **Smoke, mood, sleep and income.** Weak, fading or not found. Two large trials found that cleaner stoves did nothing for children's lungs.
- **Fewer illnesses in warm homes** (10 to 15% fewer hospital stays in New Zealand). Added to the deaths it might count the same people twice.
- **The size of a house.** The map draws big and small ones, but nobody pays more for a big one or looks for one.
- **The hungry, weak and roofless.** They too make outbreaks likelier without being the first to fall ill. Not a question of houses, so left alone.

## Expectations, written before the run
160 worlds of 20 years, five towns of 150 people, against the same worlds with this rule off (`old`). Seen before writing: the first day of 60 towns,
two small worlds of 3 and 12 years run to test the script, one of 3 years without the rule, and the experiment by lot above. They showed draught falling from 0.37 to 0.27 in ten years,
about 8% of small children living seven or more to a house, and huts draughtier than framed houses by about 0.17. Nothing was moved to fit.
Number 5 was written before the figure with the rule on (1.44) was read.

1. **The measure is right.** Draught on the first day is 0.33 to 0.39. After 20 years it is less than 0.15 away from that.
2. **The rule does what it says.** For the old, the poorest homes (draught 0.45 and more) add 0.05 to 0.12 more to winter's danger than tight ones (under 0.2), over what `old` shows. This only checks the code.
3. **It cannot be seen in deaths.** Winter deaths of the old over those of the rest of the year are 0.9 to 1.3 times as high in poor homes as in tight ones, and the range includes 1.
   About 5% is what the rule should bring, and 160 worlds have too few deaths to show it (about 12% either way).
4. **Better building matters a little.** Those in huts live with 0.05 to 0.25 more draught than those in framed or brick houses. A tenth of it is put in by hand; the rest depends on who mends.
5. **By lot, crowding is as bad as in the studies.** Small children in homes where a second family moved in have 1.2 to 2.0 times the odds of falling ill, and
   1.0 to 1.5 times with the rule off. With `neardouble` it stays below 2.5.
6. **In ordinary life too.** Small children living seven or more to a house fall ill 1.2 to 2.5 times as often as other small children.
7. **The average person does not notice.** Deaths change by less than 3% and cases of illness by less than 10%, and both ranges include none. Winter deaths of the old change by less than 5%.
8. **Nothing else moves.** Hunger: the range includes none. People at the end: within 2%.

Numbers 7 and 8 should come out the same in all variants. If they do not, a guess decides the answer.

## What it showed

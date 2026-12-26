# How the simulation did on its exams (night of 22–23 December 2026)

An exam is a list of findings from real societies, each with a pass mark written down before the simulation was measured.
"Sealed" means the version being judged was finished before anyone looked at the results. Exams 5 and 6 were written by an
independent examiner who was not allowed to read the rules, and whose questions were hidden from the builder.

> Versions 20 to 23 came after the sealed results below and have had no sealed exam. Their practice results are in [status.md](status.md).

## Sealed results (the ones that count)

| Exam | Worlds | New version | Old version 4 |
|---|---|---|---|
| 4, written by the builder | 12 | v17: 3 pass, 3 part, 3 fail | 3 pass, 2 part, 4 fail |
| 5, blind examiner | 12 | v17: 4 pass, 2 part, 4 fail | 3 pass, 0 part, 5 fail, 2 not measurable |
| 6, blind examiner | 10 | v18: 2 pass, 4 part, 4 fail | 3 pass, 4 part, 3 fail |
| **Together** | | **9 pass, 9 part, 11 fail** | **9 pass, 6 part, 12 fail, 2 not measurable** |

On questions nobody had worked towards, the new version is about as good as the old one.

Exam 4 was tightened before it was opened, after an outside review: four marks were made harder to pass.
Exam 6 was first marked with 8 of its 10 worlds, by mistake (3 pass, 3 part, 4 fail). The table gives all 10.

## Practice results (the builder had seen these questions)

| Version | Pass | Part | Fail |
|---|---|---|---|
| 16 | 22 | 11 | 0 |
| 16 with the hand-written rules switched off | 16 | 12 | 5 |
| 18 | 24 | 8 | 1 |
| 19 | 26 | 7 | 0 |

Of the 22 passes in version 16, 13 survive when the hand-written rules of human nature are switched off (World tab, "Rules of
human nature"). These nine no longer pass, so they lean on those rules (price spikes sit so close to the line that chance alone could do it): friendships thinning with age, winter deaths, price
spikes, loneliness and death, births falling when bread is dear, youthful crime, views settling, widowers remarrying more than
widows, husbands being older. Two of the 13, fading grief and children resembling parents, rest on rules the switch does not
cover. Since version 18, views settle without any rule about age.

## What still fails on the sealed exams

- Wars are all of similar size. Real ones are mostly small, with a few terrible.
- Small towns have more crime per head than large ones, and grow faster.
- Married couples grow alike over the years. Real couples start alike and stay as they were.
- The old are happier than they should be.
- Protesters are the poor. In reality they are mostly not the poorest.

Changed after the sealed exams showed it, and so no longer evidence: same-sex friendships, spacing of births after an infant
dies, children catching more illness, men drinking more, working in old age, births outside marriage.

Run them: `node scripts/exam5.ts run out.json <seed>`, then `node scripts/exam5.ts mark out*.json`. Permanent checks: `npm test`.

## Before version 23 goes online (written before the run, 26 December 2026)
Exams 4 and 6 on their ten worlds, without iron, animals and mills, as people play it. Practice, not blind. Version 22 had 8 pass, 8 part and 3 fail of 19.
Version 23 goes online if the build and all tests pass and no more than 5 questions fail. Two more than before is within what chance did between earlier versions.

### What came out (run 51963801750)
**10 pass, 7 part, 2 fail.** The condition is met and version 23 goes online. Version 22 had 8, 8 and 3 on the same ten worlds.

| | Version 22 | Version 23 |
|---|---|---|
| A small child without its mother is in danger | fail (0.76 times the risk) | **pass** (2.91 times, 35 deaths) |
| Bigger towns, more crime per head | fail (power 0.63) | part (0.99; real 1.16) |
| Brothers and sisters end up alike, partly | part (0.10) | **pass** (0.18) |
| Growth does not depend on size | part (-0.31) | **pass** (-0.00) |
| A few births outside marriage | pass (1.2%) | part (1.0%) |
| Farmers' sons farm | part (odds 1.75) | **fail** (1.32; real about 5) |

The other thirteen marks are the same. The first of these has a cause in the rules: small children now live on other people. For the rest no cause has been
shown, and ten worlds cannot rule out chance. Whether the fall in farmers' sons farming is real is still
open: it fell over versions 16 to 20, stood higher in version 22 and is down again. Offences rose from 1,452 to 2,347 in these worlds. More hunger may be the
reason, which has not been tested. Divorce through friendships still fails (0.97 times; real 1.75).

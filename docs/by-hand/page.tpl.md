# What is imposed by hand (24 December 2026)

Almost everything people do in this world, and almost everything that comes of it, is written by hand, and this page counts {{total}} separate impositions, of which {{top}} fix an outcome or shape it strongly. The two commonest kinds are the pattern put in as a line ({{n:outcome}} rows) and the choice written as a sum of hand-set weights with a little dice ({{n:formula}} rows), a sum that nothing a person lives through ever changes. The kind that weighs most is the list, typed in beforehand, of what can be done, made, known, believed or passed as law, so that the world can only shuffle what was put in.

What comes out by itself is narrow and mostly physical: who meets whom, where an illness or a story travels, where tracks wear, who goes short when a shelf is empty. That list is further down, and it is short.

## How this list was made, and how to read it
Nothing was run for this page. It reads the code. Six readers each took one part of the rules and listed every place where a line decides something that a general mechanism should produce. They found 374. A second check then read 79 of those statements against the code. None was wrong. Twelve said too much in a detail and are corrected here, three said too little, and the check found 14 impositions the readers had missed. Where two readers had found the same thing the rows are merged, which leaves {{total}}. While the page was put together about 50 statements were read against the code once more, half of them among the 79. One figure was corrected: strangers bring up to three children, not four.

The page describes the branch `audit` at commit 0436f99, which holds every set of rules joined. Line numbers are from that commit and will drift. The function names will last longer.

How strongly a row decides is given in four steps.
- **Fixes the outcome.** The line is the result. Change the number and the result changes with it.
- **Shapes it strongly.** Something real runs underneath, but the line sets its level or its direction.
- **A guess inside a real mechanism.** The mechanism is real. The size of a step is a guess, to be halved and doubled.
- **Minor.** It decides little, or nothing unless somebody uses it.

The last column of each table, "goes with", names the one missing mechanism that would make the row unnecessary, with the number of its step in the last section.

{{matrix}}

The hand is marked unevenly. The newer rules for things that are made (houses, tools, wood, roads, boats, iron, mills, animals) mark about 90 numbers as guesses, and each has a page that says what is written by hand. The ten older files that decide how people act, what things cost, who rules and who fights hold about 1,650 decimal numbers written into the code and about 840 comparisons with such a number. Five lines there call a number a guess, and no page says what is written by hand in them. Three of their headers claim more than the code does: "Nobody is handed an opinion from a list", "Nothing here is a stand-in for people", "There is no list of laws here".

## The worst, first
These fifteen stand most between this world and one in which what people do, and what comes of it, follows from general mechanisms. The row numbers point into the tables below.

1. **Every choice is a sum of hand-set weights, and nobody learns from what happened.** When somebody is free, each possible act gets a score and the highest wins (`mind.ts`, `decide`). Fixed numbers settle what beats what: staying home 0.22, work 1.05, school 1.2, a protest 1.35. Neither the wage nor the risk of being caught enters. The same device decides whom people quarrel with or court, how they vote, whether a family moves, who becomes merchant, soldier, settler or ruler, and whether a town trades or goes to war. It decides nearly all behaviour, so pay, prices and punishment cannot change what people do. For this to come out by itself, each person needs a running estimate of what each act did to their needs, corrected by their own results and by what they see happen to people they know. Rows [[decide]], [[resort]], [[darkness]], [[found]], [[invest]], and most of the table of decisions.

2. **What a person can do is a list of 22 acts.** Each is tied to one kind of building (`types.ts`, `ActKind`, and `decide`, `during` and `finish` in `mind.ts`). Marrying, founding a business, taking a house, moving town and joining a creed are not acts at all. Daily rules do them to the person. The list fixes the whole range of behaviour. Nobody can gather or fish for themselves, sell their own things, teach their child, stand guard or hide food, and every new activity needs a programmer. For this to open up, people need a few physical moves that work on things and on each other (go, take, give, make, use, say), so that a new thing in the world brings new uses. Rows [[acts22]], [[parties]], [[boatuses]], [[places]], [[services]].

3. **Know-how is a list of 16 ideas, each worth 5%, found by a throw of dice.** Ten of them have a forerunner drawn by hand (`arts.ts`, `ARTS` and `practise`). The list decides what technology exists, in what order it can come, what it is worth and where progress ends. Every town knows all 16 by about year 50, and after that nothing new can happen. Hunger or a shortage makes no difference to finding an idea. For technology to come by itself, a way of working has to be a process over materials, a few general laws have to say what a process yields, and trying a change has to be an act that costs time and material. Rows [[ideas16]], [[ideadice]], [[ideatree]].

4. **Only listed things can be made, and they are made of hours.** A workshop turns hours into "goods" with no material. What a shop sells is "food" or "goods". The things that can be built are a list written into the code, each in one design that exists from the first day (`mind.ts`, `during`; `tools.ts`, `Order`; `works.ts`, `KINDS`; `mills.ts`, `boats.ts`, `ways.ts`). So only labour can run short, an invention can never become an object, and nobody can discover or replace a material. For this to change, stuff needs properties and a place it comes from, and a thing has to be a joining of parts whose use follows from those properties. Rows [[goodshours]], [[twogoods]], [[makeable]], [[kinds3]], [[oneskill]].

5. **What the land gives is a formula that never looks at the land.** A farm hand makes 0.42 meals in ten minutes times skill, tools, season and luck. Nine people on a farm's books yield no more than eight. Every farm has a field of 35 tiles that plays no part, a whole town's soil is one number, and what each place is good at is two numbers (`mind.ts`, `during`; `world.ts`, `placeFarm`; `arts.ts`, `tillage`; `region.ts`). These lines decide how much food exists, and with it prices, hunger and how many people a place feeds. Adding farms adds no capacity. For yield to come from the ground, fields have to be tiles with soil that take only so much work in a season, with a crop that is sown, grows and is reaped. Rows [[yield]], [[farm35]], [[soil]], [[landcraft]], [[seasons]].

6. **Prices, wages and the filling of shops are formulas that nobody runs.** The price of bread is worked out each morning from the town's stock per head, inside a floor and a ceiling. Shelves are filled by a morning share-out with nothing paid up front. Wages follow a table and a daily step. Every coin spent is split 25, 65 and 10 between shop, makers and town. Every other price is hours at the town's wage plus a quarter (`sim.ts`, `newDay` and `wholesale`; `mind.ts`, `shopAt`; `works.ts`, `price`; `economy.ts`). No shop can fail for want of stock, no farm can undersell another, a shortage of builders never makes their work dearer, and at the ceiling the price tells nobody how short food is. For a market to exist, sellers have to hold their own stock and name their own price, buyers have to choose, and pay, rent and loans have to be agreed between two people. Rows [[price]], [[pricebounds]], [[wholesale]], [[wages]], [[split]], [[costplus]], [[rent]], [[credit]].

7. **Everybody knows everything, at once and exactly.** In town they know every shelf and price, the best free post and the soundest empty house. Between towns they know head counts, wages, stores, hunger, sickness and fighting strength as of that morning. A talk passes on liking, one opinion, a creed and gossip, and nothing else (`mind.ts`, `nearest`; `sim.ts`, `tryHire` and `vacantHouse`; `realm.ts`, `refreshStats`; `social.ts`, `interact`). So knowing people, being new or living far away cannot matter for finding work, bread or a roof, and towns react to each other the same day. For this to change, each person has to know only what they saw or were told, with its date, and pass it on in talk. Rows [[knowtown]], [[knowisland]], [[talk7]], [[tie]].

8. **A town decides as one mind and then drafts a person.** One daily reckoning finds the best cargo on the island and sizes it with the other town's own price rule. A score built from every town's exact figures decides who moves. A seasonal die sends settlers. A sum of six weighted reasons against a line drawn by dice starts a war, a "heat" multiplied by a random number after each battle sets its size, and two sums compared decide each battle (`realm.ts`: `trade`, `wander`, `settle`, `council`, `aftermath`, `battle`). These lines decide all dealings between towns. Three of the four island patterns the project checks have a term that states them, and the fourth is nearly stated. For this to come out by itself, merchants, movers, settlers, rulers and soldiers have to be persons who decide for themselves from what they know. Rows [[trade]], [[cargo]], [[move]], [[settle]], [[war]], [[warsize]], [[battle]].

9. **The world is held up from outside.** River traders buy any surplus of grain and goods every morning at a fixed price. Councils buy relief grain from nowhere. Smiths get iron for goods without limit. Households of strangers arrive by a daily die (`sim.ts`, `wholesale` and `arrive`; `iron.ts`, `barter`). That puts a floor under prices and a ceiling on barns, so no town can lay by for a bad year. It lets coins flow in, which the houses page calls most of what makes money grow. On an earlier version it supplied all of the island's growth, 504 people in 40 years. For the island to stand by itself, surplus has to stay in the barn or go to another town, and people have to come only by birth. The project's own trial warns that this cannot be done alone. Rows [[river]], [[relief]], [[irontraders]], [[strangers]].

10. **People differ by numbers drawn at birth and multiplied in.** Rules read five character numbers on 60 to 75 lines in 12 files, and aims, habits and convictions worked out largely from them on some 60 more. Fixed birthdays open and close what a person may do. One skill number counts for every kind of work (`sim.ts`, `newPerson`; `mind.ts`; `social.ts`; `psyche.ts`). These numbers decide who works hard, who is lonely, who steals and who becomes merchant, founder or soldier, and they rule out anybody becoming a specialist. For differences to come from lives, what is inborn has to be kept to bodily sensitivities, character has to be what a person's own history taught them, and practice has to be counted per task. Rows [[traits]], [[darkness]], [[goals]], [[ages]], [[oneskill]].

11. **Beliefs are points on eight axes, and a table says what each event teaches.** The table has 31 kinds of event. Convictions are multiplied into output, births and aggression. The first convictions come from temperament, and a child is given six tenths of its parents' at birth (`culture.ts`: the axes, `LESSON`, `applyValues`, `firstValues`). These lines hold every link between what happens to people and what they believe, so "the poor want to share" is the table read back. For beliefs to come from lives, a conviction has to be about something with consequences, such as who may take what, who gives to whom and who is obeyed, so that experience can test it. Rows [[axes]], [[lessons]], [[valuesmult]], [[creedfound]].

12. **Politics can only say what a menu allows, and votes come from tables.** A law is one of 13 groups, one of nine things done to them, and an amount. A government is whose voice counts, how the single ruler is found, and for how long. A vote comes largely from a table per kind of law. Tax and relief follow one number by a straight line. A protest wins at 6% of the adults, and a coup succeeds once the numbers pass (`law.ts`: `GROUPS`, `VERBS`, `utility`, `fit`; `polity.ts`: `leaning`, `govern`, `unrest`). No law can touch rent, prices, wages, land, inheritance or punishment. For politics to be open, the grammar has to be built from what the world itself records, offices have to be sentences in it, and a voter has to reckon what a law would do to them. Rows [[lawgrammar]], [[charters]], [[lawvote]], [[taxline]], [[protest]], [[coup]].

13. **Calamity and season come from dice and tables, and there is no weather.** A die brings drought about once in 13 years and cuts every harvest on the island to 15%. Other dice start epidemics, cattle plague, storms and floods. The seasons are four numbers, and mud, high water and still days are separate tables (`realm.ts`, `daily`; `sim.ts`, `newDay`; `herds.ts`; `boats.ts`; `ways.ts`). These decide when the worst hunger comes. Half of all hunger falls in or just after the droughts. For this to come from causes, the island needs one weather process, crops that grow by the water and warmth they got, and illness that lives in carriers. Rows [[drought]], [[seasons]], [[noweather]], [[outbreak]], [[cattleplague]].

14. **The first day is finished, and safety rules keep it standing.** Every building, tool, road, herd, purse and pantry is there on the first morning, a gentry is made, and six ideas are known. About a dozen rules then hold the world up: the last two farms never close, shops never pay up front, relief grain, the dole, school meals (`sim.ts`, constructor; `world.ts`; `economy.ts`, `initProperty`; `works.ts`, `oldHouses`). They decide everything the first generation did not have to build, grow or earn, and who owns what. By their own comments several safety rules are there because the world broke without them. For the start to be earned, the same rules have to run from bare ground for some generations before the record begins, and a farm, a shop or a town has to be able to fail. Rows [[whole]], [[gentry]], [[lastfarms]], [[dole]], [[schoolmeal]].

15. **Some results were fitted, and the labels claim more than the code does.** At least eight rules were put in or sized after a test showed a pattern missing. Six "usual" values pin new rules to old averages. The results page calls five rule-made results "emergent" or "mixed". The switch for "rules of human nature" covers 13 lines (`patterns.ts`; `culture.ts`, `Links`; `docs/exam-results.md`). This decides what the owner is told came out by itself. For the labels to be true, every hand-written rule needs its own switch, and "emergent" has to mean that the pattern still passes with the rule off. Rows [[fitted]], [[usual]], [[labels]], [[switch13]].

## The whole list
One section for each kind of imposing, and within it one table for each strength, the strongest first. Each row is one imposition, or several that two readers found in different files and that are the same thing. The letter in a row's number is its kind: S for scripted, L for lists, D for decisions, O for outcomes, B for bounds, N for nowhere, R for recipes, T for traits, F for the first day, X for the rest.

### Scripted events and schedules ({{n:script}})
Things that happen because a calendar or a die says so, and not because something in the world caused them.

{{table:script}}

### Fixed lists ({{n:list}})
What can exist, be done, be known or be said, typed in beforehand. These weigh most, because a list is a ceiling.

{{table:list}}

### Decisions written as formulas ({{n:formula}})
A choice that a person, an owner or a town should make, written as a sum of hand-set weights or as a threshold. Nobody in the world runs the sum.

{{table:formula}}

### Outcomes written directly ({{n:outcome}})
A pattern known from research, or wanted by the author, put in as a line. What such a line produces is not a finding.

{{table:outcome}}

### Bounds: floors, ceilings and thresholds ({{n:bound}})
Lines that stop something from going where the rules would take it, or that open and close what a person may do at a set age.

{{table:bound}}

### Things from nowhere or to nowhere ({{n:nowhere}})
Goods, coins, people, food, work or knowledge that appear without a source or vanish without a taker.

{{table:nowhere}}

### Fixed recipes ({{n:recipe}})
What a thing takes, how long it lasts and what an act yields, as a table of numbers.

{{table:recipe}}

### Traits wired to behaviour ({{n:trait}})
A number drawn at birth, or worked out from such numbers, that a rule multiplies straight into what a person does.

{{table:trait}}

### The first day given for free ({{n:firstday}})
What the world has on its first morning that nobody built, grew, earned or learned.

{{table:firstday}}

### Other: the observer, the clock and the labels ({{n:other}})
The hand of the person watching, a side effect of the clock, and how the project marks what it has put in.

{{table:other}}

## What does come out by itself
This is the strict list. A thing is on it only if no line states it, and each entry says where that can be seen and what still limits it. The pages on neighbours' help, iron, roads, herds and mills have nothing under "What it showed" yet, so no large run has tested what those five list as coming out by itself.

**Because people are in places**
- **Which pairs of people ever talk.** Only two people who stand in the same building in the same ten minutes can meet (`social.ts:60-70`, called from each activity in `mind.ts:458-514`). No rule says that workmates, schoolmates or neighbours waiting at the mill get to know each other. How often people talk per activity is still typed in ([[talkrates]]), and workmates get a tie on the first day.
- **What distance costs.** People walk tile by tile over the ground (`mind.ts:131-178`), so a house far from work, market or school leaves less of the day, and somebody who arrives after the door has shut loses the shift (`mind.ts:434`). Across water the free ferry cancels this ([[ferry]]).
- **Less work done when hands are missing.** A farm or workshop gains output only for each ten minutes a worker is there (`mind.ts:433-454`). Illness, hunger, a late arrival, a protest or a day spent building cut the harvest without a rule saying so.
- **Empty shelves, and who goes short.** A purchase takes from a real count on a real shelf (`mind.ts:354-365`), so whoever comes after the last loaf gets none. No rule rations bread.
- **Hunger in a household, and who starves.** Fullness rises only when a meal leaves a real pantry, bag or shelf (`mind.ts:331-345`), and death by hunger has no die in it (`sim.ts:1254-1279`). Who starves, and how many, follows from what food reached their house. Three things still stand in the way. School meals, jail food and alms come from nothing ([[schoolmeal]], [[alms]]), how fast hunger kills is a recipe ([[hungerrecipe]]), and river traders and relief grain bound it from outside ([[river]], [[relief]]).
- **What a trip for wood or to the mill takes out of a day.** People walk the map, cut with whatever axe they can lay hands on and wait behind those who came first (`woods.ts:213-228`, `mills.ts:112-122`). Nothing says who in the house ends up going. The mills page notes that it does not come out as women's work.

**What travels with particular people**
- **How an illness runs once it has begun.** It passes only from a sick person to somebody in the same building at that moment (`mind.ts:520-523`, `sim.ts:1896-1909`), and the outbreak ends only when nobody is ill. No line sets its size or its length. Its start is still a die ([[outbreak]]).
- **What crosses from one town to the next.** A sickness, a piece of know-how or a creed crosses only at a meeting between a traveller who has it and a local (`realm.ts:359-377`, `sim.ts:1911-1920`). No rule says where an outbreak or an idea goes next. The chance at each meeting is typed in.
- **How far a story or a name travels.** An opinion about a third person moves only when two people talk (`social.ts:232-248`, `polity.ts:105-121`). What a story is worth to a reputation is fixed ([[repute]]).
- **Which ideas a town holds, and that it can lose one.** A town's knowledge is counted from living heads (`arts.ts:104-120`), and an idea goes when the last person who knew it dies or leaves. The know-how page measured 0.17 ideas forgotten per town in ten years.
- **That most ideas arrive in somebody's head.** A town was brought 0.98 ideas in ten years against 0.43 found there, and the author's expectation of slow progress failed. No line says which way wins. Bigger towns know a little more, 14.5 ideas against 13.4, and no rule mentions the size of a town. Both rest on the dice of finding and passing on ([[ideadice]]).
- **Where a creed goes and what it ends up teaching.** A person is won only through repeated talks with believers they meet (`creed.ts:53-70`), and the teaching follows the views of the people who hold it at the time (`creed.ts:203-211`). How far a town's average views move over the years is measured each week and never set.

**Sums that nobody set**
- **A town's head count.** Nothing sets a target, a capacity or a rate of growth. It is whatever births, deaths, arrivals and departures add up to. The villages page measured 73% of towns changing by more than a tenth in ten years. Each of the four flows is a rule on this page.
- **Whether the town chest runs dry.** It fills only from taxes, rents, fees and unclaimed estates. When it is empty the dole stops, public pay is cut in proportion and no grain is bought (`sim.ts:1322`, `914-915`, `805`).
- **Who cannot pay the rent or a debt.** That follows from wages earned and prices paid during the run (`economy.ts:70-86`, `236-240`). The day they are put out or written off is a threshold.
- **What a trading trip earns.** The merchant pays for the load before leaving and is paid only as it sells at the price it finds there (`realm.ts:475-478`, `495-505`). Old news and other towns' loads can turn it into a loss. No line sets the profit, only the expectation.
- **Whether a protest fills the square.** People join when enough of the people they know are going, and the turnout is counted from people who walk to the square (`polity.ts:303-316`, `mind.ts:264-267`). The bars for joining and for winning are typed in.
- **The order in which laws and forms of rule follow each other.** Drafts are blind and no line says what comes next (`law.ts:288-315`). The menu and the scoring are by hand ([[lawgrammar]], [[lawvote]]).
- **The price of an ox and of a cow.** It rises when buyers go home without one and falls when sellers do (`economy.ts:322-324`). The step, the floor and the most anybody will pay are typed in.
- **Fashions in names.** Two babies in three are named after somebody in town picked at random (`sim.ts:1657-1663`). From that alone a few names become common and most stay rare.
- **What a war costs at home.** The soldiers are particular people who are away from their jobs, and the dead are particular people (`realm.ts:338`, `1356`). What follows for a widow, an orphan or a business without its owner runs by the ordinary town rules.
- **That a small child who loses its father dies more often.** The page on small children found 1.6 times. The rules for small children have no line about fathers.

**On the ground**
- **Where tracks run between towns, and which merge or fade.** Every party wears the tiles it crosses and the next party takes the cheapest ground (`ways.ts:48-87`). No line places a road. The first day's network is scripted ([[firstroads]]), and which parties travel comes from the scores in the tables.
- **Which fords carry enough traffic to be bridged.** Crossings are counted from real journeys (`ways.ts:54-56`). The test put to that count is typed in ([[invest]]).
- **How far a town's wood is.** Felling moves outward tile by tile as wood is taken (`woods.ts:66-89`). The author expected big towns to walk 1.02 to 1.3 times as far and found 1.43, so it was not set.
- **How much trade goes by water.** The share of trade between ports that goes by boat, how often a boat sails and what it earns all missed the author's own expectations: 66% against 10 to 40, 1.8 voyages a year against 3 to 10, and 2.1 times its cost against 0.8 to 1.6.
- **That carting takes oxen from the plough.** A cart on the road lowers the team of the farm it came from, and that farm's field work falls by the same sum as for any missing ox (`herds.ts:182`, `212`, `217`). No line says a town that hauls much ploughs less.
- **Whether a daughter town lives.** It gets only what the party carried. The houses page found 92% still there after ten years. Its first farms, workshop and huts are a recipe.
- **What having to make houses and tools costs.** Deaths rose by 16.5%, days of hunger by 54%, bread got 10% dearer and births fell by 4%. No line takes a life or a loaf for a house. The author expected no change in hunger and under a tenth more deaths, and the run missed both.

**What does not belong on this list, though a header, a page or a label says so**
- How many friends somebody has. No rule sets the count, but a hand-set budget of closeness does most of it ([[budget]]).
- That prices differ less between towns that trade. The cargo is sized with the other town's own price rule ([[cargo]]).
- How big wars get ([[warsize]]).
- How many houses stand empty, how big a town gets and when the better kinds of house arrive. The header of the building rules lists all three as not written. One house in twenty, the town's soil number and the ladder of three kinds decide them ([[houselet]], [[soil]], [[kinds3]], [[betterhouse]]).
- That empty houses are the ones that fall in, and that landlords build huts ([[emptyhouse]], [[landlordhut]]).
- Who buys wood and who carries it ([[woodbuy]]).
- How much made road a town keeps, and that it begins at the gate ([[roadduty]], [[gangorder]]).
- Who has animals ([[oldherds]], [[cowcap]], [[strays]]).
- The five results that the patterns page calls emergent or mixed ([[labels]]).

## The order to work it down
The {{total}} rows are not {{total}} jobs. Most of them are stand-ins for a few things this world does not have. The table counts the rows by the missing thing that would make them unnecessary.

{{mechs}}

Two small jobs come first because they make everything after them measurable. Then the mechanisms follow, the one that replaces most rows first. Each step replaces written rules with one mechanism, and none adds a rule that states an outcome. Each still leaves something written by hand, and the step says what.

### Before anything large
**A register and a switch for every hand-written rule.** Today one switch covers 13 lines, and the newer switches cover only what was added after version 22 ([[switch13]]). Give every row of this page a switch, as the newer rules already have, and let the results page call a pattern "emergent" only if it still passes with the rule behind it off ([[labels]]). Mark every world in which a dial or a button was used ([[observer]]). This adds nothing to the world. The work is medium and spreads over twelve files. What could go wrong is that with many rules off the world does not run at all, because other code takes them for granted. That has to be reported as it is.

**Delete and measure.** {{m:measure}} rows state a pattern whose cause already exists in the world, or pin a new rule to an old average, and {{mtop:measure}} of them fix an outcome or shape it strongly. Take the line out and count what is left. They are rows {{ids:measure}}. Each is small. Each needs about 160 worlds, since 40 worlds cannot show a change in hunger smaller than about a fifth. What could go wrong is that the pattern disappears and an exam mark is lost. The report is then that the world does not explain the pattern yet. The line must not go back in with another number.

### 1. Learning: people decide from what happened to them ({{m:learn}} rows, {{ms:learn:fix}} of which fix an outcome)
Each person keeps a running estimate, for each situation and act, of what it did to their needs. They correct it from their own results and from what they see happen to people they know, pick what they expect to help most with what presses most, and sometimes try something else.

It would make unnecessary the scoring of acts and the fixed order of resort, the "darkness" number and the age curves for nerve, the thresholds for shopping, mending, building, equipping and investing, the six life goals and the tables of how events feel, the dice for founding, closing, retiring and moving, and the rules for staying with a partner or having a child. On the island it replaces the trade reckoning, the moving score, the drafting of settlers and soldiers, the war sum and its "heat". In politics it replaces the vote tables, the anger formula and the preference for a form of rule. The five character numbers shrink to bodily sensitivities. The rows that fix an outcome are {{ids:learn:fix}}.

What stays written by hand: the list of needs, how fast people learn and how often they try something new. The work is large and touches every file. It can begin on the 22 acts that exist.

What could go wrong:
- A town of 150 gives one person few trials. A life here has under 3,000 days, and founding a business or moving town is tried once or never. People therefore have to learn from what they see happen to others, which needs step 7.
- Results that come late are hard to credit. A field sown today is reaped months later, and a mill pays over years. No cheap general way to do this is known.
- The first generations may starve before they have learned, and what one person learned dies with them unless children learn from those who raise them. The first model of invention found exactly this.
- It costs run time. A year took about 10 seconds at version 22, before the rules for things that are made.
- Most patterns that pass the exams today will stop passing at first. That is what makes a later pass evidence.
- The needs become the place where the hand sits. A bad list produces people who all sleep or all hoard, so the list has to be short and bodily.

### 2. Deals: two parties agree ({{m:deal}} rows, {{ms:deal:fix}} of which fix an outcome)
Sellers hold their own stock, name their own price and change it from what happened at their own counter. Buyers choose. Pay, rent, loans and the sale of houses, businesses and animals are agreed between two people, and either can refuse.

It would make unnecessary the price formula and its bounds, the morning share-out, the fixed split of every coin, the wage table and its daily steps, every price that is hours plus a quarter, the constants for rent, house tax and interest, the credit table and the lenders' pot, the miller's toll, the boat owner's third, the hiring rule and the rules that hand out empty houses. The rows that fix an outcome are {{ids:deal:fix}}.

What stays written by hand: how big a step a seller takes when changing a price. The work is large, and it cannot be done piece by piece, because the price, the wage and the share-out hold each other up. The project's own trial showed this: barns without limit raised hunger by 25% under the present formulas.

What could go wrong:
- A town has a handful of sellers. Prices jump, and one failed shop can take the town's bread with it. The comment on the share-out says it exists because that is "what kills naive market simulations".
- Shops need credit between people, or they cannot stock.
- Sellers and buyers need step 1 to change what they ask and offer.

### 3. Open acts: a few moves in place of the list ({{m:acts}} rows, {{ms:acts:fix}} of which fix an outcome)
People have a few physical moves that work on things and on each other: go to a place, take, give, make, use, say something to someone. A journey is one kind of thing. Whoever is present does the work.

It would make unnecessary the list of 22 acts, the seven kinds of party, the ten kinds of place tied to them, services that need nobody, posts set as a share of the people, people being sent, the feast by calendar, child care that takes nobody's time, the battle as two sums with its table of deaths, and conquest, revolt, plunder, robbery, raid and coup as dice. The rows that fix an outcome are {{ids:acts:fix}}.

What stays written by hand: the few basic moves. No way is known to make that list fully open. The work is large. It rewrites the core of what a person does.

What could go wrong:
- The number of things a person could do grows beyond what anyone can try. Without step 1 to choose among them, people do nothing useful. In the first model of invention 95% of what people tried came to nothing.
- Fights and journeys made of many small meetings cost run time.

### 4. Materials: things made of stuff with properties ({{m:matter}} rows, {{ms:matter:fix}} of which fix an outcome)
Stuff has properties, such as hard, heavy, burns, rots, and a place it comes from. A thing is a joining of parts, and its use follows from its properties. A way of working is a process over materials, trying a change is an act that costs time and material, and practice is counted for each kind of task.

It would make unnecessary the list of 16 ideas with its tree and its dice, the list of things that can be made, the three kinds of building, "goods" as one stuff made of hours, the recipes for buildings, tools, boats, mills and bridges, the single skill number and its top, and the lists of fuels and animals. The rows that fix an outcome are {{ids:matter:fix}}.

A first model exists apart from the world, on the branch `open-invention`, with its page "Inventions nobody lists". Nothing in the world uses it yet.

What stays written by hand: the materials, what hands can do to them, and what nature makes of each. Whoever writes those sets how far things can go, so this moves the ceiling and does not remove it. Some deeds come close to being the invention itself. The work is the largest in the project.

What could go wrong, as that page already found:
- The number of things to try grows faster than people can try them. One band found fire, cooked grain and a stone tool on a handle in 40 years and then hardly anything more.
- What has no use yet is forgotten. Nobody reached metal in 1,000 years until children learned from those who raise them, and after 6,000 years 27 bands in 100 had it.
- Progress still fades. The page says the aim, technology that keeps growing, is not reached.
- A guessed property can decide the outcome. A pot that held water worse than a wooden bowl stopped pottery.
- Joining it to the world needs steps 1 and 2, so that people want a thing for what it does and somebody can sell it.

### 5. Land and weather ({{m:land}} rows, {{ms:land:fix}} of which fix an outcome)
The ground is tiles with soil, water, slope, timber and ore on one unbroken map. People own and till fields. A crop is sown, grows and is reaped. One weather process for the island gives warmth, rain and wind by the day, and everything that depends on weather reads it.

It would make unnecessary the crew ceiling in the yield formula, the town's soil number, the 35 tiles of every farm, the two numbers for what a place is good at, the list of spots where a town may stand, the edge of a town's map, the season table, the drought die, the year number, the separate tables for mud, floods, storms and still days, free ground, wood and pasture open to all, the caps on cows, and ore by lot. The rows that fix an outcome are {{ids:land:fix}}.

What stays written by hand: the yield of a tile for an hour of work, and the numbers of the climate. Both are physical guesses that can be checked against records. The work is large, because the island's map and the towns' maps become one.

What could go wrong:
- More famine at first. A crop that fails is lost for a whole year.
- A year has 48 days, so one day stands for about six real ones and a crop calendar is coarse.
- A larger map costs run time.
- Owning land needs steps 2 and 6.

### 6. Customs and laws ({{m:custom}} rows, {{ms:custom:fix}} of which fix an outcome)
What people and towns hold as rules are sentences in one open grammar over the world's own states and acts: who may court whom, who inherits, at what age somebody is grown, who pays what tax, who owes the road a day, what a thief gets. The people under them propose and change them. Offices and procedures are sentences too, and so are promises between persons.

It would make unnecessary the menu of 13 groups and nine things done to them, the menu of governments, the fixed kinds of tax, the line that sets tax and relief and its bounds, the dole from the first morning, the road duty, the courting rules, the one custom of inheritance, school for all, the birthdays that gate a life, the constitution above every town and the fixed procedure of lawmaking. The rows that fix an outcome are {{ids:custom:fix}}.

What stays written by hand: the grammar itself, which sets what can be said. The work is large. It needs step 3, so that there are acts to rule on, and step 1, so that a voter reckons what a law does to them.

What could go wrong:
- Random drafts in a larger space are mostly nonsense, and with four sittings a year selection is slow.
- A town may pass a law that ruins it. That would be a finding. The constitution that prevents it today is row [[constitution]].

### 7. What people know ({{m:know}} rows)
Each person knows what they saw or were told, with its date, and a talk passes it on.

It would make unnecessary the shelves, posts and empty houses known to all, the other towns' exact figures, price news by dice, the strength number, the liking number between towns, the fixed worth of a deed to a name, laws copied from the neighbour with the best score, and the cheapest path known to every party. The rows that shape an outcome strongly are {{ids:know:strong}}.

What stays written by hand: how much a person can hold and how readily they pass a thing on. The work is large. Every rule that reads a figure of the town has to read a person's belief instead.

What could go wrong:
- Memory and run time grow with every person.
- People starve beside a full shop they have not heard of. That is partly the point, and it may also swamp everything else.
- Step 1 leans on this one for learning from others, so the two have to be built together.

### 8. Bodies ({{m:body}} rows, {{ms:body:fix}} of which fix an outcome)
A body has one store of reserve that food adds to and that work, cold, illness and nursing draw on. Strength and health grow and fall with age. Illness lives in people and animals, with protection for each illness. Warmth indoors is a quantity.

It would make unnecessary the recipe for how hunger kills, the sum for how a body wears out, the winter table, the death curve for small children, the factor for a baby without milk, the nursing curve, the sum for how much a home burns, the ages for each kind of work, the one walking pace, and the dice that start an epidemic or a cattle plague. The rows that fix an outcome are {{ids:body:fix}}.

What stays written by hand: the rates of biology, such as ageing, the fertile years and what an illness does. They are few and can be checked against sources. The work is medium.

What could go wrong is that deaths move. They now sit near those of real villages, 23 per 1,000 a year, partly because "usual" values hold them there ([[usual]]). For a link from sorrow to the body nothing better is known.

### 9. A run-in from bare ground ({{m:runin}} rows, {{ms:runin:fix}} of which fixes an outcome)
Each world starts with a few families on bare ground, and the same rules run for some generations before the record begins.

It would make unnecessary the finished first town, the gentry and the lenders' pot, the buildings, tools, herds, roads and woods of the first morning, the six ideas everybody knows, the drawn purses and skills, and the government picked for each town. The rows are {{ids:runin}}.

What stays is a very first day, which is what the first families carry. The work is small in rules, because daughter towns already start on bare ground. It is large in run time.

What could go wrong:
- The first group may die out. In the one settlement followed day by day, a third of 34 settlers were dead or gone after a year.
- Two worlds no longer start alike, so a comparison needs more worlds.

### 10. Beliefs from experience ({{m:belief}} rows, {{ms:belief:fix}} of which fix an outcome)
A conviction is a learned expectation about acts: who may take what, who gives to whom, who is obeyed. People pass convictions on in talk and correct them by what happens. A creed is a group that has become distinct from the rest of the town, found by measuring, with practices that cost and bring something.

It would make unnecessary the eight axes, the table of 31 lessons, the multipliers into work and births, the first convictions from temperament, the convictions given at birth, the hidden number for resistance, and the rules for founding, splitting and converting. The rows that fix an outcome are {{ids:belief:fix}}.

For what a teaching says beyond its practices nothing better than chance is known, so that stays. The work is large and comes after steps 1 and 7.

What could go wrong is that nothing that looks like a creed appears, and the screen loses its summary of eight values. No cheaper general mechanism is known, so this step is research.

### 11. Closed books ({{m:closed}} rows, {{ms:closed:fix}} of which fix an outcome)
Nothing appears and nothing vanishes. There is no buyer or seller outside the island, nobody arrives who was not born on it, every meal eaten leaves a store, every journey uses up food, and every coin stays in the world.

It would make unnecessary the river traders, relief grain from nowhere, iron for goods without limit, the strangers, the tithe that vanishes, meals at school and in jail that come from nothing, travellers who do not eat, tools that cross between towns without a carrier, and spending on luxuries that do not exist. The rows are {{ids:closed}}.

The work is small in code, since most of it is deleting. It is large in what follows.

What could go wrong:
- The pages say the island shrinks without strangers, who supplied all of its growth on an earlier version.
- The coins that flow in are most of what makes money grow. With a fixed stock of coin, prices have to fall or trade stalls.
- Towns starve in a bad year without relief grain.
- Under today's price and wage formulas, letting barns keep everything raised hunger by 25%. So this step follows step 2. Each of these is then a finding to explain and not to patch.

### What stays written by hand
For {{m:none}} rows nothing better is known: {{ids:none}}. They include the six needs, the limit of memory, the taste for bread over pottage and the rate at which stored food spoils. Keep them, mark them as given, and halve and double each.

### What leans on what
By size the order is 1 to 11. By what leans on what it is different. Learning and what people know have to be built together. Deals need learning, and closed books need deals. Customs need open acts, and beliefs need learning and what people know. Materials can go on apart from the world, as they do now. Land, bodies and the run-in lean on nothing else.

This page is to be kept current, with a row struck out when the line behind it is gone, and the world is not to be called dynamic while the page is long.

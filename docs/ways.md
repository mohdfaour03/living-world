# Roads that are made: what should follow? (24 December 2026)

Until now the roads between the towns were drawn the moment a town existed, for nothing, and every river had its bridges. Now a road is where people
have walked, a bridge is where somebody paid for one, and a made road is there because a town turned out to make it.

## What the rules say
Everything is in `src/sim/ways.ts`, and the map and the search for the best way in `src/sim/region.ts`.

- **Trodden ways.** Every party that sets out treads the tiles of its route: a trader with a cart, a family that moves, settlers, an army. The ground
  wears bare, quickly in a wood and slowly in a meadow. Bare ground is easier going, so the next party comes the same way, and roads run together.
- **They grow over.** What nobody uses heals, a light path in a few years and a hard track in about twenty. A new town begins with the tracks its
  settlers made on the way there. The road to an abandoned one disappears.
- **Mud.** In winter, plains and woodland are heavy going: a third more on a track, twice as much on open ground, nothing on a made road.
- **Fords.** Without a bridge a river is waded through. That costs little when the water is low and a quarter of a day in winter and spring.
- **Bridges.** Each town knows how often its own people cross. If a crossing costs those who use it more in ten years than a bridge would, they pay for one
  out of their chests, each by its use. Towns at war do not pay together, and one whose chest is empty does not pay. The nearest town sends a carpenter and three
  others, who camp at the river with food bought for them until it is done. They get wages, and their own work at home stays undone. Nails and boards come from the shops and
  the market. Bridges are begun in summer and autumn, when the water is low.
- **Bridges go.** Without care one rots in 15 years, so it is mended when it is a third worn, by the same reckoning. In winter and spring a flood can take it.
- **The made road.** At the end of spring every household sends somebody for a day to the road out of town, unpaid. They mend what was made before,
  then go on with what is half done, then make up the most used piece of track, up to half way to the next town. A made road is 30% easier than a track and has no
  mud. Without care it is a track again in three years. A town that shrinks therefore keeps up less.
- **Which way to take** is worked out afresh every season and when a bridge is finished.
- **How a world begins.** On untouched ground each town sends out as many cargoes as towns here do, 15 a year, more of them the nearer the other town is. They tread it by
  the same rules for 18 years, for the first nine only to their neighbours. Bridges stand where they are worth it, and each town has as much made road as it can keep.

**What is simpler than it was.** People on foot gain from a made road as carts do. Real walkers went 3 miles an hour on any road (travel
diaries of the 1660s to 1830s). A party counts the days of the road as it was when it left. No landlord or church has to keep a bridge, nobody leaves
money for one, there are no ferries and no tolls. Half-made road does not wear. **There are no stone bridges:** the one on the Brent cost about as much as ten framed houses (1530), and at
such prices a timber one, built again and again, is always the better bargain. Real ones were gifts of the rich and the church.

## What is written by hand, and what is not
By hand: how fast ground wears and heals, what mud, fords and bridges cost, that households owe the road a day a year, that a bridge is built when it saves its price in ten years, that
users pay by use, and that a new world's long roads grew out of the short ones between neighbours.

Not written anywhere: where the roads run, which of them come together, how much road there is, which rivers have a bridge and how long a broken one stays broken, that the made
road begins at the gate and where it ends, and how much of it a town keeps.

By the reckoning used for bridges no town would ever make a road: at 90 parties a year it saves about 15 coins on a tile, and keeping up that tile takes work worth 18, and making it 290. That is why
it is a duty here and not a choice, and it may be why it was one in England.

## Which numbers are guesses

| Number | Where it comes from |
|---|---|
| Half the plants gone after 100 people in a wood, 800 on hills | Cole, trampling trials in Montana: 75 to 200, and 400 to 800 for the toughest woods. That hills are like the toughest is a guess |
| After 2,000 in a meadow, 200 on sand | Guesses. Cole still found 72% of the grass after 1,600 |
| A loaded cart wears the ground like ten people | A guess |
| A trader's journey here stands for six real ones | A day here is about six real days |
| A light path loses half its wear in a year | A guess. No measurement was found |
| A hard track fades in 20 years | A guess between 10 and 45: closed campsites and old log trails, seen only in summaries |
| A track costs half of open ground | As it was before |
| Mud: 35% more on a track | Winter freight in England around 1740 (Bogart 2004). Carts at Vale Royal in 1278-80 went as often in November as in July, so for some soils this is too much |
| Mud: twice as much on open ground | A guess. A horse was said to move a third of the load |
| A made road costs 0.7 of a track | A guess. Freight fell by half on turnpikes, which were better made |
| A ford costs a quarter of a day more in winter and spring | A guess: closed one day in eight, two days' wait |
| 2.5 tiles to a mile | A cart's 17 miles a day in 1283, against the 44 tiles of track it does here |
| Making a mile: 80 days of work. Keeping it: 5 a year. A track again in 3 years | Guesses. The second is what the law of 1562 could call up, spread over the parish roads |
| A day a year from every household | The laws of 1555 and 1562: four, then six real days. Before that custom, which was looser |
| Half of it is of any use | A guess. The sources agree that people came late or not at all |
| A bridge: 10 days and 6 goods, rotten in 15 years | Guesses. No account of a small timber bridge was found |
| A flood takes one in 53 a year | The Dee bridge at Chester fell four times between 1227 and 1387. A big river, so for small ones perhaps too often |
| A cart on the road costs two craftsmen's wages a day | A carter with two horses got 6d around 1280, a craftsman 3d |
| Ten years' saving | A guess, from money on land bringing about a tenth a year |
| A crew of four; mending at a third worn | Guesses. The second as for houses |
| 15 cargoes a town and year at the start | Counted in seven small worlds of this simulation, 10 to 21 |

`WAYS` in `ways.ts` switches it off: `worn` everything, `bridges`, `roads` and `mud` one part each.

## Expectations, written before the run
Written on 24 December, before any run larger than a test of the script. Not blind: about 20 worlds of two to five towns had been watched for up to nine years. On eight islands of five towns a journey took 2.72 days in
summer and 3.63 in winter at the start, against 2.83 before, and bridges that were taken away came back within one to three years. Nothing below was moved to fit that.
To be compared: the same worlds with `worn` on and off, five towns of about 150 people, 80 years.

1. **Journeys take about as long as before.** Over a whole year the mean journey between two towns is 0.9 to 1.1 times as long as with the drawn roads. In winter it is 1.15 to 1.4 times the summer one.
   Mine, except that 1.35 is the rule for a track.
2. **Most of the road is track.** At any time 5 to 25% of the tiles with a road are made road. English parishes could not keep up their roads, and more than half of what
   travellers wrote about was poor.
3. **The road goes with the town.** Towns that lose a fifth of their people from their fullest year have less made road ten years later than they had, in at least two cases of three. Mine.
4. **Busy crossings have bridges.** Of the crossings used by at least ten parties a year, 70 to 95% have a standing bridge on an ordinary day. By 1500 there was one every few miles on many
   English rivers (Harrison).
5. **A broken bridge is missed for a while.** The middle time from a fall to the next bridge at a crossing still in use is 0.5 to 5 years. The court cases say 9 to 20, but only bad ones came to court.
6. **Deserted roads vanish.** Twenty-five years after a town is given up, less than a third of the track that led only there can still be seen. This follows from the rule. If it fails, others are using it.
7. **Fewer ways than pairs.** Towns share their roads: there are 0.4 to 0.8 times as many road tiles as if every pair had its own. Mine.
8. **Nobody starves for it.** The change in hunger and in deaths has a 95% range that includes none, and its upper end is below +10%. The danger is winter: help and grain take a quarter longer on the way.

If 8 fails, look at winter first. Help is sent to towns up to 3.5 days away and wars are fought up to 3.8: of 80 pairs of towns 60 were that near for help in summer, 42 in
winter and 53 before. `mud` off shows whether that is it.

## What it showed
40 worlds of 40 years (not the 80 planned, to keep a run under an hour), five ways, commit 255dceb, with all the other rules of that day on. In brackets is the 95% range over the worlds.

| | Expected | Found | |
|---|---|---|---|
| 1 | A journey takes 0.9 to 1.1 times as long as on drawn roads; in winter 1.15 to 1.4 times the summer one | 3.02 days against 3.05; winter 1.34 times (1.33 to 1.35) | held |
| 2 | 5 to 25% of the road is made road, at any time | 12.2% (11.6 to 12.9), and inside the range at 99% of all looks | held |
| 3 | Towns that lose a fifth of their people have less made road ten years on, two times in three | 37% of 156 cases (31 to 44) | **missed** |
| 4 | 70 to 95% of busy crossings have a bridge | 97% (96.5 to 98.2) | **missed**, just above |
| 5 | A fallen bridge is missed for 0.5 to 5 years | 0.56 years in the middle case; 188 of 197 built again | held, at the short end |
| 6 | Less than a third of a deserted road is still seen after 25 years | 12% (1 to 39), nine towns | cannot tell |
| 7 | 0.4 to 0.8 times as many road tiles as if every pair of towns had its own | 0.21 (0.19 to 0.22) | **missed** |
| 8 | Hunger and deaths: no change beyond chance | deaths 25.0 against 25.0 per 1,000, hungry 0.7% against 0.7% (levels, not paired) | held as far as it goes |

Four held, three missed, one cannot be told.

**In plain words.** Journeys take as long as when the roads were simply drawn, a third longer in winter. Roads run together far more than I expected: towns share one trunk road and
there is about a fifth of the road there would be if every pair had its own. Nearly every busy crossing has a bridge, and a fallen one is back within the year, which is quicker than the
court records suggest. Nobody is worse off for it.

**The miss that matters** is number 3. A town that has lost a fifth of its people keeps its made road in two cases out of three. One household still sends one person a year, and it takes few
households to keep what is there. So a shrinking town does not show in its roads here, and it should.

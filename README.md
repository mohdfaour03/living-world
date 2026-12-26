# Living World

A world simulation in which every person is simulated. They work, eat, fall in love, quarrel, pray, trade, steal, move away, found
towns and go to war. Nobody scripts the history: it comes out of what people do. You watch it as pixel art in your browser.

**[Play it in your browser](https://mohdfaour03.github.io/living-world/)**, nothing to install. It works on phones too, though a computer shows more at once.

![A town by day](pictures/town-by-day.jpg)

**Collaborators are welcome**, whether you write code, know social science or draw pixel art. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it on your computer
To change the code, or to run it without the website, you need [Node.js](https://nodejs.org) 22.18 or newer.

```
npm install
npm run dev
```

Open http://localhost:5183. Double-click a town to enter it, scroll or pinch to zoom until the roofs come off, and click a person to read
their thoughts and life story. Space pauses.

## What makes it different
We test the island against findings from real societies: how wealth spreads, who befriends whom, when people marry, how wars vary in
size. Pass marks are written down before anything is measured, and failures are published.

It is not a proven model of society. On its last blind exams it fully passed 9 of 29 questions. Do not use it to predict or judge
real people. The scores are in [docs/exam-results.md](docs/exam-results.md) and the current state is in [docs/status.md](docs/status.md).

## Things have to be made
A house takes a crew of builders, timber, nails and days of work, and while they build they make nothing else. So does a barn, a workshop, a
school. A family that cannot pay a builder puts up a hut with its own hands. Everything wears. People mend what they can and pay for the rest,
and a house nobody looks after falls in and turns back to grass. Tools and carts are made in the same workshops and wear out too. A farm
without tools gets less than half as much done, and a merchant without a cart carries what one back can bear.

![Three builders on the roof of a house, with a panel that says how far they are](pictures/house-going-up.jpg)
![A small town in its tenth year, with empty houses fallen in among those people live in](pictures/houses-fallen-in.jpg)

There are three kinds of house, and builders use the best their town knows and the owner can pay for. How good a town's houses get, how
many stand empty and whether a shrinking town loses houses is not written down anywhere. What *is* written by hand, and which numbers are guesses, is
in [docs/houses.md](docs/houses.md). In 160 worlds towns lost houses when people left and built when they came, which never happened before. It has a price: bread is a tenth
dearer and a sixth more people die, about 23 in 1,000 a year against 20. Real villages, which had to pay for their houses too, had about 30. Houses still improve too fast.

**New in version 23.** Wood is felled, carried home and burnt, and a house with no fire is cold ([docs/wood.md](docs/wood.md)). Roads are
where people have walked, and a bridge is where towns paid for one ([docs/ways.md](docs/ways.md)). Towns on the water have boats built, sail them and lose
some ([docs/boats.md](docs/boats.md)). Neighbours help to put up a house and expect the same ([docs/hands.md](docs/hands.md)). Iron is dug where there is ore or bought
where there is none, and a smith makes it into axes, ploughshares and nails ([docs/iron.md](docs/iron.md)). Oxen pull the plough and the cart, cows give milk, and
somebody has to mow the hay ([docs/herds.md](docs/herds.md)). Grain is ground at the quern or carried to a mill that somebody had built ([docs/mills.md](docs/mills.md)).
Each page says what is written by hand, which numbers are guesses, what was expected before the large runs, and what they showed.
Iron, animals and mills are held back for now: with them on, 160 worlds had a fifth more deaths. Add `?all` to the address to see them.

![A windmill with turning sails, cows on the green and oxen in a pen](pictures/windmill-and-animals.jpg)
![A smith at a glowing forge](pictures/smithy-at-work.jpg)

## Where it is going
The goal is a whole world. Today it is one island of about six towns and 1,000 people, who start out as settled farmers. Still to come:

- several lands and peoples, with seas between them
- a beginning with small roaming bands, where fire, shelter and farming have to be discovered
- inventions nobody listed in advance: people put them together from need, materials and what they already know, and each one opens the way
  to others. Today there are 16 know-hows on a fixed list, found by chance, and together they add about a quarter to a day's work
- histories that run for centuries and longer, which needs a much faster way of simulating quiet times

## Known problems
- Small towns have too much crime per person, tied to hunger, and bigger towns do not have more, as real cities do
  ([what we found](docs/crime-diagnosis.md)).
- People's contentment barely changes from year to year.
- Stone, cloth, pots and tiles are still "goods" that a workshop makes out of nothing in particular. Timber no longer is, and neither are iron, flour, milk and meat where those rules are switched on (`?all`).
- More people go hungry than in version 22, by about two fifths, because houses, tools, fuel and roads now have to be made.
- It is slow: a simulated year of five towns takes from several seconds to most of a minute. Runs of centuries are untested.

## Finding your way around
| Folder | What is in it |
|---|---|
| `src/sim` | The simulation, with no display code. `sim.ts` is a town, `realm.ts` the island, `mind.ts` how people decide |
| `src/ui` | Drawing, panels and charts |
| `scripts` | Exams and measuring tools that run without a display |
| `tests` | Things that must hold in every world |

Built with help from Claude, Anthropic's AI model. Licensed under [MIT](LICENSE).

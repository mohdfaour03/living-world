// What stuff is like, and what happens when hands do something to it. This file is to take the place of the old page of materials.
// It never says what a product is. There are raw stuffs with their properties in real units, nineteen deeds that are each smaller than an
// invention, and one law of work with five kinds. What a made thing is good for follows from its properties and is never looked up.
// Written down here: the stuffs with the range of every number, what each deed does to properties, the law of work, wear, rot and growth.
// Not written anywhere: which things are put together, in which order, with which settings, or what any result is for.
// Every number is in docs/nature.md with its source and range, or the word GUESS. Nothing in the towns uses this file yet.
import { clamp, hash2, hashSeed } from './rng.ts';

/** What a thing is like. Deeds and laws read these and nothing else. */
export interface Stuff {
  hard: number; // hardness on the scale of Mohs; for what has no place on it, the number whose cube gives its measured pressure (LAW.hv)
  tough: number; // work to break it: kJ for a square metre of new face
  stiff: number; // GPa
  dense: number; // kilos in a litre
  grain: number; // how coarse it is: the size of its grains in thousandths of a metre
  cleave: number; // the share of its toughness that is left along its grain; at 1 it parts no easier one way than another
  long: number; // metres, and the next two as well: the longest way through it, the next, and the shortest
  wide: number;
  thick: number;
  edge: number; // metres of edge
  keen: number; // how many times longer than thick the wedge behind the edge is
  round: number; // least width over greatest, seen from the end
  hole: number; // metres across a hole through it
  pin: number; // metres across what sits in the hole, so that it can turn
  hollow: number; // litres it holds
  tight: number; // the share of a liquid that is still in it after a day
  warm: number; // clo, round a body
  plastic: number; // takes any shape while wet
  flaw: number; // the share of it that is holes and dross
  bind: number; // the toughness of a binding that is on it, kJ a square metre
  heat: number; // MJ a kilo gives when it burns
  carbon: number; // the share of it that is carbon: in a fuel what glows, in a metal what it took up
  thirst: number; // the share of carbon it can take up at red heat
  sinter: number; // degrees at which it bakes hard for good
  melt: number; // degrees at which it runs
  smelt: number; // degrees at which it gives up what is within it
  bound: number; // MJ to free a kilo of what is within
  gives: number; // kilos of that in a kilo
  core: number; // which stuff is within it: its place in INNER, counted from 1
  at: number; // how hot it is now, degrees
  burn: number; // kilos of fuel an hour that keep it so
  wall: number; // a fire: metres of wall round it
  blast: number; // a fire: watts of air blown into it
  kcal: number; // food energy a body can use in a kilo
  locked: number; // food energy in a kilo that heat, rubbing and sprouting set free
  seed: number; // kilos that grow from a kilo of it in the best ground
  firm: number; // as ground: kPa it asks of whoever breaks it
  soil: number; // as ground: how well things grow in it, 0 to 1
  damp: number; // how wet it is, 0 to 1; a liquid is 1
  broken: number; // as ground: metres deep it is broken
  inGround: number; // years it lasts in the ground
  inAir: number; // years it lasts in the air
  shine: number; // the share of light it gives back
}
/** Parts of nature that can be switched off, to see what they do. */
export const NATURE = { firing: true, loss: true, wear: true };
export type Kind = 'cut' | 'dig' | 'rub' | 'carry' | 'heat';
export type Act = Kind | 'hand';
export type Job = Partial<Stuff>;
/** A thing has kilos. `made` says what its making used up: pieces of what it is made from, the share of the tool, fuel, and the share of tries lost. */
export interface Thing extends Stuff { key: string; name: string; kg: number; from: Thing[]; used: Thing[]; hours: number; by: Act; wild: boolean; depth: number; where: string[]; made: { took: number; worn: number; fuel: number; lost: number } }

/** The numbers of the laws. Each line: what it is [its range; where it is from]. `pinned` is reckoned from one measured point, named beside it. */
export const LAW = {
  body: 75, // watts one person keeps up through a day [60 to 100; search summaries]
  yoke: 0.75, // the share of the power of a team or a wheel that reaches the work [0.5 to 0.9; GUESS]
  day: 10, // hours of work in a day [as the towns reckon; Warde]
  pace: 0.833, // metres a second at a walk, 30 km in a day [Rodrigue]
  g: 9.81, // newtons on a kilo
  air: 20, // degrees of the air [GUESS]
  arm: 0.65, // metres from shoulder to hand [0.6 to 0.7; GUESS]
  heft: 4, // kilos times square metres that a body swings best [2 to 8; GUESS]
  bare: { cut: 11, dig: 2, rub: 0.3, carry: 5, heat: 0 }, // what bare hands do in an hour, in the units of the five kinds of work [GUESSES]
  hv: 3.25, // hardness as pressure: this times the cube of the Mohs number, kilos on a square thousandth of a metre [my fit to five minerals]
  rubs: 0.3, // friction of one dry thing on another [0.2 to 0.5; memory]
  blunt: 0.5, // the keenness of what has no edge [GUESS]
  fine: 0.5, // the keenest edge a stuff holds is 1 + fine / (coarse + grain + flaw times holes) [GUESS]
  coarse: 0.12, // see fine [GUESS]
  holes: 3, // thousandths of a metre: the holes in a thing that is all flaw, which count as grains [1 to 5; GUESS]
  dull: 2, // time lost to a worn edge, for each time the work is as hard as the edge [GUESS; wear goes with hardness, Archard]
  chip: 9.1e-4, // time lost to a chipped edge: this times keenness to the fourth, times the hardness of the work as pressure, over toughness [pinned: a blade of tough fine rock chops best at 60 degrees; memory of ground blades, 50 to 80]
  life: 100, // hours of work in a thing, over the two shares above [GUESS]
  kerf: 26.7, // how many times the bare work of the new face a cut takes [pinned: 1.1 tonnes of fuel cut, split and tied in a day, Warde]
  billet: 1, // metres between two cuts in that reckoning [GUESS]
  lumps: 0.357, // the share of broken ground that has to be sheared [pinned: 50 days to dig a hectare with a blade 0.13 m broad, French study]
  deep: 0.15, // metres deep a digger breaks the ground in that reckoning [0.1 to 0.25; GUESS]
  blade: 0.1, // metres of breadth at which a digging thing does half of what a broad one does [GUESS]
  crush: 3810, // joules to rub a kilo to meal, for each unit of its hardness as pressure [pinned: 3 kilos an hour by hand, Hora and others]
  over: 2, // how much harder on the scale of Mohs a rubbing thing has to be [GUESS]
  grit: 0.3, // the grain at which a rubbing face does half of what a rough one does [GUESS]
  press: 5, // kilos at which a rubbing thing does half of what a heavy one does [GUESS]
  fro: 0.4, // what to and fro does beside turning [0.2 to 0.6; GUESS]
  rolls: 0.8, // the roundness from which a thing turns on its pin [GUESS]
  back: 0.509, // what carrying a kilo on the body costs, as friction [pinned: 18 kilos over 30 km in a day, Rodrigue]
  drag: 0.4, // friction of a thing dragged over ground [0.3 to 0.6; memory]
  roll: 0.06, // what rolling asks at one metre across, as friction; it goes with one over the root of the width [0.04 to 0.15; memory]
  bump: 0.2, // friction added for each part of roundness that is missing [GUESS]
  axle: 21, // kilos a pin or a dragged pole of 5 cm bears for each kJ of its toughness; it goes with the cube of its width [GUESS]
  pole: 1, // metres from which a stiff thing can be dragged with a load on it [GUESS]
  arms: 5, // kilos of loose stuff that arms hold [GUESS]
  load: 0.75, // kilos in a litre of what is carried [seed corn; memory]
  flame: 2000, // degrees a fire would rise if it kept all its heat [1,900 to 2,100; memory]
  open: 0.338, // the share an open fire keeps [GUESS: with glow, an open fire burns at 600 to 900 degrees, Matson and Rice in a summary]
  glow: 0.149, // the share more that a fuel of pure carbon keeps [GUESS: a bed of it glows near 950 degrees; memory]
  walled: 0.2, // the share more behind a very thick wall [GUESS: a walled fire reaches 900 to 1,000 degrees; memory]
  lining: 0.1, // metres of wall that give half of that [GUESS]
  blown: 0.23, // the share more with a very strong blast [GUESS: a blown bed runs dross at 1,200 degrees; Kiel]
  puff: 40, // watts of blast that give half of that [GUESS]
  hearth: 3, // kilos of fuel an hour on a fire that nobody blows [1 to 3 for a cooking fire; memory]
  push: 700, // pascals to drive air through a bed of fuel [200 to 1,000; GUESS]
  bag: 0.5, // the share of a body's power that a bag turns into blast [GUESS]
  gulp: 5, // litres a bag has to hold to be of use at a fire [GUESS]
  perAir: 3.04, // MJ that a kilo of air sets free in burning [Thornton's rule; memory]
  airKg: 1.2, // kilos of air in a cubic metre
  pot: 0.14, // the share of an open fire's heat that goes into what stands on it [pinned: 0.09 to 0.29 in boiling tests, Jetter and others 0.14]
  oven: 0.4, // the share more behind a very thick wall [the best stove of those tests gave 0.53]
  c: 1, // kJ to warm a kilo of dry stuff by a degree [0.8 to 1.3 for rock and for what is baked; memory]
  wet: 4.19, // the same for a liquid
  boils: 100, // degrees
  kindle: 300, // degrees at which dry stems catch [250 to 300; memory]
  burns: 10, // MJ in a kilo below which nothing keeps a fire going [GUESS]
  red: 750, // degrees of red heat [730 to 780; memory]
  reducing: 0.5, // the share of carbon in the fuel from which a fire takes and gives carbon [GUESS]
  simmer: 1, // hours of boiling that free what boiling frees [0.5 to 2; GUESS]
  vitrify: 600, // degrees above sintering at which what is baked is as hard and tight as it gets [GUESS, as on the old page]
  baked: 3, // hardness just baked [GUESS, as on the old page]
  glassy: 6, // hardness baked hottest [GUESS, as on the old page]
  bakedTough: 0.02, // toughness just baked; it gains half as much again when baked hottest [0.01 to 0.03; memory]
  bakedStiff: 30, // GPa [20 to 50; memory]
  bakedTight: 0.5, // tightness just baked [GUESS, as on the old page]
  glassyTight: 0.95, // tightness baked hottest [GUESS, as on the old page]
  crack: 0.3, // the share of baking that is lost in an open fire [0.05 to 0.5; GUESS]
  temper: 0.5, // the grain that halves that loss [GUESS]
  roast: 0.6, // the share of locked food that dry heat frees [GUESS]
  boil: 0.95, // the share that boiling frees [GUESS; Carmody and others found more from cooking, not how much]
  meal: 0.3, // the share that rubbing to meal frees [GUESS, as on the old page]
  mealSize: 0.1, // how large a grain of meal is, beside the seed [GUESS]
  malt: 0.2, // the share that sprouting frees [GUESS]
  sprout: 48, // hours in the wet until a seed has sprouted [24 to 72; memory]
  stale: 0.1, // years that meal and cooked food last at most [a month for meal, as the towns reckon]
  sponge: 0.5, // the flaw in what a fire frees below its melting [0.3 to 0.7; GUESS]
  dross: 0.1, // the flaw in what has run [GUESS]
  forge: 0.3, // the share of flaw that is left after one beating at red heat [GUESS]
  smite: 0.3, // hours to beat a kilo [GUESS]
  cased: 8, // hours at red heat in which a thirsty metal takes up most of its carbon [4 to 12; memory]
  steely: 0.5, // hardness gained with the carbon taken up [GUESS]
  quench: 2.5, // hardness gained in the quench [2 to 3: such metal bears 600 to 900 kilos on a square thousandth of a metre; memory]
  eutectoid: 0.4, // the share of its thirst at which the quench does all it can [0.8 parts in 100 of 2.1; memory]
  brittle: 0.2, // the share of toughness that is left after the quench [GUESS]
  cold: 1.08, // hardness gained by one cold beating, as a factor [GUESS: about 2.5 times the pressure after four]
  tires: 0.6, // the share of toughness left after one cold beating [GUESS]
  alloy: 2.8, // hardness gained by two metals in equal parts [GUESS: one part in ten gains about 1]
  sour: 0.8, // the share of toughness lost by two metals in equal parts [GUESS]
  coal: 30, // MJ in a kilo of charred fuel [Engineering Toolbox, in a summary]
  coalCarbon: 0.85, // the share of carbon in it [0.75 to 0.9; memory]
  chars: 0.15, // kilos of it from a kilo in an open fire [0.1 to 0.2; memory]
  charsWalled: 0.3, // the same behind a very thick wall [0.25 to 0.35; memory]
  cinder: 0.05, // the share of toughness that is left [GUESS]
  light: 0.4, // the share of weight in a litre that is left [0.3 to 0.5; memory]
  charred: 3, // how many times longer charred stuff lasts in the ground [GUESS]
  charring: 4, // hours to char a piece through [GUESS]
  limp: 0.01, // the strain a thing has to bear to be twisted, woven or bound: root of toughness over stiffness and thickness [GUESS]
  cord: 0.01, // metres of width below which a limp thing is a strand [GUESS]
  span: 0.3, // metres of width from which a limp thing is a sheet [GUESS]
  loose: 0.01, // metres of length below which stuff is loose [GUESS]
  snap: 0.2, // toughness below which a blow breaks a thing [GUESS: rock is below 0.15, horn and such above 1]
  ductile: 20, // toughness from which beating shapes a thing [GUESS]
  rigid: 5, // GPa from which two dry stems can be rubbed to fire [GUESS]
  rock: 3, // hardness from which a blow strikes an edge and a hammer is a hammer [GUESS]
  hammer: 0.2, // kilos from which a thing can be struck or beaten with [GUESS]
  softer: 1, // how much softer on the scale of Mohs a hammer, a wedge or a borer may be than what it works [GUESS]
  soft: 1, // hardness below which nothing takes an edge by rubbing [GUESS]
  liquid: 0.9, // the wetness from which a thing is a liquid, or full of one [GUESS]
  dry: 0.5, // the wetness below which a thing burns or kindles [GUESS]
  flake: 0.3, // the share of a piece that the hardest blow strikes off [GUESS]
  flakeLong: 0.5, // how long and how wide what is struck off is, beside the piece [GUESS]
  flakeThick: 0.2, // how thick it is, beside the piece [GUESS]
  point: 2, // the keenness from which an edge pierces [GUESS]
  look: 0.2, // hours of a try that needs no more than hands, and of one that comes to nothing [GUESS]
  drill: 0.3, // hours to rub two dry stems to fire, at half a kilo in the litre each [0.1 to 1; GUESS]
  whet: 100, // hours to rub away a cubic metre for each unit of hardness as pressure, on a rough face [GUESS: tens of hours for a large blade]
  rough: 0.05, // the grain from which a face rubs an edge [GUESS]
  hone: 0.1, // the share of that work it takes to put a new edge on an old one [GUESS]
  bore: 80, // hours to bore a cubic metre for each unit of hardness as pressure [GUESS]
  peck: 12, // hours to peck away a cubic metre for each unit of hardness as pressure [GUESS]
  chips: 0.01, // metres of thickness of the chips when a thing is hollowed [GUESS]
  coil: 5, // hours to build a square metre of wall by hand from plastic stuff [GUESS]
  thumb: 0.8, // the roundness of what hands shape [GUESS]
  carved: 0.8, // the tightness of what is hollowed from the solid [GUESS, 0.7 on the old page]
  sack: 20, // litres in a bag, for each square metre of sheet to the power of one and a half [GUESS]
  rope: 5, // metres of cord from one twisting [GUESS]
  plies: 0.15, // hours to twist a metre [0.1 to 0.2; memory]
  twist: 1.5, // how many times tougher a cord is than its strands [GUESS]
  web: 1.5, // square metres of one weaving, enough to go round a body [GUESS]
  plait: 200, // metres of strand woven in an hour [GUESS]
  basket: 30, // litres in the deepest weaving [GUESS]
  leaky: 0.3, // the tightness of the closest weaving [GUESS]
  clo: 1.6, // clo for each hundredth of a metre of still air in a cover [4 clo an inch; memory]
  lashing: 0.5, // hours to bind one thing to another all the way [GUESS]
  fit: 0.2, // the share of the weaker part's toughness that a join without binding has [GUESS]
  handle: 0.3, // metres from which a stiff thing gives a hold [GUESS]
  seam: 0.9, // the share of tightness a seam keeps [GUESS]
  lays: 100, // kilos of wall laid in an hour [GUESS]
  ring: 1.5, // square metres of wall round a fire [GUESS]
  holds: 0.5, // the tightness from which a thing holds a liquid or air well enough [GUESS]
  plot: 100, // square metres of ground that one deed breaks or sows [GUESS]
  sow: 0.015, // kilos of seed a square metre takes [150 kilos a hectare; memory]
  tilth: 0.08, // metres of broken ground that give half of the best growth [GUESS]
  cover: 0.04, // metres deep at which a buried seed does best [0.02 to 0.05; memory]
  sowing: 0.5, // hours to bury seed or anything else on one plot [GUESS]
  reap: 0.25, // hours to bring in and clean a kilo of what grew, with bare hands at their rate of cutting [GUESS]
  dress: 0.5, // kilos a square metre that make ground as rich as what is dug in [0.5 to 2; memory]
  pores: 0.4, // the share of broken ground that can hold a liquid [0.3 to 0.5; memory]
  depth: 60, // deeds in the thing worked on and the thing worked with together, beyond which nothing is made: it only bounds a search [GUESS]
};

const NONE: Stuff = { hard: 0, tough: 0, stiff: 0, dense: 0, grain: 0, cleave: 1, long: 0, wide: 0, thick: 0, edge: 0, keen: 0, round: 0, hole: 0, pin: 0, hollow: 0, tight: 0, warm: 0, plastic: 0, flaw: 0, bind: 0, heat: 0, carbon: 0, thirst: 0, sinter: 0, melt: 0, smelt: 0, bound: 0, gives: 0, core: 0, at: 0, burn: 0, wall: 0, blast: 0, kcal: 0, locked: 0, seed: 0, firm: 0, soil: 0, damp: 0, broken: 0, inGround: 0, inAir: 0, shine: 0 };
/** The names of the properties, in the order in which a world draws them. */
export const PROPS = Object.keys(NONE) as (keyof Stuff)[];
type Range = number | [number, number];
type Raw = [name: string, where: string, by: Act, hours: number, kg: Range, s: Partial<Record<keyof Stuff, Range>>, within?: Partial<Record<keyof Stuff, Range>>];

// LAND: the raw stuffs. Where they lie, the kind of work that gets them, hours for bare hands, kilos of one piece or lot, and the range of each property.
export const RAW: Raw[] = [
  ['flint', 'hill shore', 'hand', 1, 2, { hard: [6.5, 7], tough: [0.015, 0.045], stiff: [70, 80], dense: [2.5, 2.65], grain: [0.001, 0.01], long: 0.15, wide: 0.1, thick: 0.08, shine: [0.05, 0.15], inGround: 1e4, inAir: 1e4 }],
  ['granite', 'hill mountain', 'hand', 0.5, 20, { hard: [6, 7], tough: [0.03, 0.12], stiff: [50, 70], dense: [2.6, 2.75], grain: [1, 5], long: 0.25, wide: 0.2, thick: 0.15, round: [0.5, 0.75], shine: [0.02, 0.08], inGround: 1e4, inAir: 1e4 }],
  ['dark stone', 'mountain hill', 'hand', 1, 2, { hard: [6, 7], tough: [0.06, 0.15], stiff: [60, 100], dense: [2.8, 3], grain: [0.05, 0.3], long: 0.15, wide: 0.08, thick: 0.06, shine: [0.05, 0.12], inGround: 1e4, inAir: 1e4 }],
  ['sandstone', 'hill river', 'hand', 0.5, 20, { hard: [6, 7], tough: [0.01, 0.05], stiff: [10, 30], dense: [2.2, 2.6], grain: [0.2, 1], long: 0.3, wide: 0.25, thick: 0.12, round: [0.5, 0.75], shine: 0.02, inGround: 1e4, inAir: 1e4 }],
  ['limestone', 'hill shore', 'hand', 0.5, 20, { hard: [3, 4], tough: [0.01, 0.04], stiff: [30, 60], dense: [2.3, 2.7], grain: [0.01, 0.1], long: 0.3, wide: 0.25, thick: 0.12, round: [0.5, 0.75], shine: [0.03, 0.1], inGround: 1e4, inAir: 1e4 }],
  ['green stone', 'mountain hill', 'dig', 2, 5, { hard: [3.5, 4], tough: [0.01, 0.04], stiff: [40, 60], dense: [3.6, 4], grain: [0.05, 0.5], long: 0.05, wide: 0.04, thick: 0.03, shine: [0.4, 0.6], smelt: [1085, 1200], bound: [2.4, 3], gives: [0.1, 0.4], inGround: 1e4, inAir: 1e4 },
    { hard: [2.3, 2.6], tough: [60, 200], stiff: [110, 130], dense: [8.9, 8.96], grain: [0.02, 0.05], melt: 1085, shine: [0.6, 0.9], inGround: [500, 5000], inAir: [1000, 1e4] }],
  ['red stone', 'hill river', 'dig', 1.5, 5, { hard: [5, 6.5], tough: [0.01, 0.05], stiff: [50, 150], dense: [3.5, 5.2], grain: [0.01, 0.5], long: 0.05, wide: 0.04, thick: 0.03, shine: [0.1, 0.3], smelt: [1150, 1250], bound: [7, 7.6], gives: [0.15, 0.35], inGround: 1e4, inAir: 1e4 },
    { hard: [3.1, 3.6], tough: [50, 150], stiff: [190, 210], dense: [7.6, 7.87], grain: [0.02, 0.1], melt: 1538, thirst: [0.015, 0.021], shine: [0.4, 0.65], inGround: [50, 500], inAir: [100, 1000] }],
  ['tin stone', 'river mountain', 'dig', 2, 2, { hard: [6, 7], tough: [0.01, 0.04], stiff: [80, 150], dense: [6.8, 7.1], grain: [0.05, 1], long: 0.01, wide: 0.008, thick: 0.005, shine: [0.2, 0.4], smelt: [950, 1100], bound: [4.7, 5], gives: [0.3, 0.6], inGround: 1e4, inAir: 1e4 },
    { hard: [1.15, 1.45], tough: [20, 60], stiff: [45, 50], dense: [7.26, 7.31], grain: [0.02, 0.05], melt: 232, shine: [0.6, 0.8], inGround: [500, 5000], inAir: [1000, 1e4] }],
  ['clay', 'river plain', 'dig', 0.5, 5, { hard: [0.3, 0.6], tough: [0.001, 0.005], stiff: [0.005, 0.02], dense: [1.7, 2], grain: [0.001, 0.005], long: 0.2, wide: 0.15, thick: 0.1, plastic: [0.8, 1], sinter: [550, 700], firm: [100, 144], soil: [0.3, 0.5], damp: [0.6, 0.9], inGround: 1e4, inAir: 1e4 }],
  ['sand', 'shore river', 'dig', 0.3, 10, { hard: [6.5, 7], tough: 0.001, stiff: 0.01, dense: [1.5, 1.7], grain: [0.2, 1], long: 0.001, wide: 0.001, thick: 0.001, melt: [1650, 1723], firm: [14, 20], soil: [0.05, 0.15], damp: [0.2, 0.4], inGround: 1e4, inAir: 1e4 }],
  ['earth', 'plain forest river', 'hand', 0.1, 19500, { hard: [1, 2], tough: 0.001, stiff: 0.01, dense: [1.1, 1.5], grain: [0.002, 0.2], long: 10, wide: 10, thick: 0.3, plastic: [0.1, 0.3], firm: [30, 70], soil: [0.5, 0.8], damp: [0.5, 0.8], inGround: 1e4, inAir: 1e4 }],
  ['turf', 'plain hill', 'dig', 0.5, 6, { hard: 0.5, tough: [0.05, 0.3], stiff: [0.01, 0.05], dense: [0.3, 1], grain: [0.01, 0.5], long: 0.3, wide: 0.3, thick: 0.1, heat: [9, 15], carbon: [0.2, 0.3], firm: [80, 140], soil: [0.4, 0.6], damp: [0.6, 0.9], inGround: 1000, inAir: [5, 30] }],
  ['wood', 'forest', 'cut', 15, 160, { hard: [1.1, 1.4], tough: [8, 20], stiff: [9, 13], dense: [0.6, 0.75], grain: [0.05, 0.15], cleave: [0.03, 0.06], long: 2, wide: [0.3, 0.5], thick: [0.3, 0.5], round: [0.85, 0.95], heat: [14, 17], carbon: [0.15, 0.2], inGround: [10, 25], inAir: [50, 200] }],
  ['softwood', 'forest mountain', 'cut', 10, 110, { hard: [0.8, 1], tough: [4, 10], stiff: [7, 10], dense: [0.4, 0.5], grain: [0.03, 0.08], cleave: [0.03, 0.06], long: 2, wide: [0.3, 0.5], thick: [0.3, 0.5], round: [0.85, 0.95], heat: [15, 17], carbon: [0.15, 0.2], inGround: [3, 8], inAir: [20, 60] }],
  ['sticks', 'forest river', 'hand', 0.5, 0.6, { hard: [1.1, 1.4], tough: [10, 20], stiff: [9, 13], dense: [0.6, 0.75], grain: [0.05, 0.15], cleave: [0.03, 0.06], long: 1.5, wide: [0.02, 0.03], thick: [0.02, 0.03], round: 0.9, heat: [14, 17], carbon: [0.15, 0.2], inGround: [3, 10], inAir: [20, 80] }],
  ['bark', 'forest', 'hand', 0.5, 1, { hard: 0.6, tough: [2, 6], stiff: [0.5, 2], dense: [0.4, 0.6], grain: [0.05, 0.2], cleave: [0.2, 0.5], long: 1, wide: 0.3, thick: [0.003, 0.006], tight: [0.6, 0.9], heat: [16, 20], carbon: [0.2, 0.25], inGround: [2, 10], inAir: [5, 30] }],
  ['grass', 'plain hill', 'hand', 0.5, 3, { hard: 0.5, tough: [0.5, 2], stiff: [1, 5], dense: [0.2, 0.4], grain: 0.05, long: 0.5, wide: 0.004, thick: [0.001, 0.002], heat: [14, 17], carbon: [0.12, 0.18], inGround: [0.5, 2], inAir: [2, 8] }],
  ['reeds', 'river shore', 'hand', 0.5, 5, { hard: 0.8, tough: [1, 3], stiff: [2, 6], dense: [0.2, 0.4], grain: 0.05, long: 2, wide: [0.006, 0.01], thick: [0.006, 0.01], round: 0.9, hole: [0.003, 0.006], heat: [14, 17], carbon: [0.12, 0.18], inGround: [1, 3], inAir: [10, 40] }],
  ['wild grain', 'plain', 'cut', 1, 1, { hard: [1.4, 1.9], tough: [0.3, 1], stiff: 1, dense: [0.75, 0.8], grain: 0.05, long: 0.006, wide: 0.003, thick: 0.003, heat: [15, 17], carbon: 0.15, kcal: [600, 1300], locked: [2000, 2700], seed: [8, 20], inGround: 0.5, inAir: [2, 5] }],
  ['roots', 'forest plain', 'dig', 1, 2, { hard: 0.5, tough: [0.2, 1], stiff: 0.1, dense: [1, 1.1], grain: 0.05, long: 0.1, wide: 0.05, thick: 0.04, kcal: [250, 450], locked: [400, 700], seed: [3, 8], damp: [0.6, 0.8], inGround: [0.5, 1], inAir: [0.2, 0.5] }],
  ['meat', 'plain forest', 'hand', 2, 2, { hard: 0.3, tough: [1, 3], stiff: 0.01, dense: [1, 1.1], grain: 0.05, long: 0.2, wide: 0.1, thick: 0.05, kcal: [1000, 1500], locked: [150, 400], damp: [0.6, 0.75], inGround: 0.05, inAir: [0.005, 0.02] }],
  ['bone', 'plain forest', 'hand', 1, 0.4, { hard: [2.3, 2.8], tough: [1, 3], stiff: [15, 20], dense: [1.8, 2], grain: [0.005, 0.02], cleave: [0.3, 0.6], long: [0.2, 0.4], wide: 0.03, thick: 0.02, shine: [0.15, 0.25], inGround: [20, 500], inAir: [50, 500] }],
  ['antler', 'forest', 'hand', 1.5, 1, { hard: [2, 2.5], tough: [4, 10], stiff: [6, 9], dense: [1.6, 1.9], grain: [0.005, 0.02], cleave: [0.3, 0.6], long: [0.4, 0.8], wide: 0.04, thick: 0.03, shine: [0.1, 0.2], inGround: [10, 200], inAir: [50, 300] }],
  ['shell', 'shore', 'hand', 0.5, 0.1, { hard: [3, 4], tough: [0.4, 1.5], stiff: [50, 70], dense: [2.6, 2.8], grain: [0.005, 0.02], long: 0.08, wide: 0.06, thick: 0.003, hollow: [0.03, 0.08], tight: 1, shine: [0.4, 0.7], inGround: 1000, inAir: 1000 }],
  ['hide', 'plain forest', 'hand', 3, 5, { hard: 0.7, tough: [8, 25], stiff: [0.05, 0.2], dense: [0.8, 1], grain: 0.05, long: [1.2, 1.8], wide: [0.8, 1.2], thick: [0.002, 0.004], tight: [0.7, 0.9], warm: [1, 3], inGround: [0.5, 2], inAir: [1, 5] }],
  ['sinew', 'plain forest', 'hand', 1, 0.05, { hard: 0.8, tough: [5, 15], stiff: [0.8, 1.5], dense: 1.1, grain: 0.05, long: [0.3, 0.5], wide: 0.004, thick: 0.002, inGround: [0.5, 2], inAir: [5, 20] }],
  ['dung', 'plain', 'hand', 0.5, 5, { hard: 0.5, tough: 0.01, stiff: 0.01, dense: [0.3, 0.6], grain: 0.5, long: 0.15, wide: 0.15, thick: 0.03, heat: [12, 16], carbon: [0.12, 0.18], soil: [0.9, 1], damp: 0.2, inGround: [0.5, 1], inAir: [1, 3] }],
  ['water', 'river', 'carry', 0.2, 10, { dense: 1, damp: 1, inGround: 1, inAir: 1 }],
];
// END OF LAND

/** What is within the stuffs that give something up in a fire, as this world drew it. */
export const INNER: Stuff[] = [];
export const LAND: Record<string, Thing> = {};
function found([name, where, by, hours, kg, s, w]: Raw, seed: string | number | null): Thing {
  const n = hashSeed(`${seed}/${name}`), pick = (v: Range, i: number) => (typeof v === 'number' ? v : v[0] + (v[1] - v[0]) * (seed === null ? 0.5 : hash2(n, i)));
  const draw = (o: Partial<Record<keyof Stuff, Range>>, off: number) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, pick(v as Range, off + PROPS.indexOf(k as keyof Stuff))])) as Partial<Stuff>;
  if (w) INNER.push({ ...NONE, ...draw(w, 100) });
  return { ...NONE, ...draw(s, 0), core: w ? INNER.length : 0, key: name, name, kg: pick(kg, 99), from: [], used: [], hours, by, wild: true, depth: 0, where: where.split(' ').filter(Boolean), made: { took: 1, worn: 0, fuel: 0, lost: 0 } };
}
/** Bare hands, where a deed is given nothing to work with. The nail scratches at 2.5; the rest are GUESSES. */
export const HAND: Thing = found(['bare hands', '', 'hand', 0, 0.4, { hard: 2.5, tough: 5, stiff: 1, dense: 1, long: 0.1, wide: 0.08, thick: 0.02 }], null);

// ---- helpers that deeds and laws share
const hv = (m: number) => LAW.hv * m ** 3;
const sound = (x: Stuff) => x.tough * (1 - x.flaw) ** 2;
const limp = (x: Stuff) => x.stiff > 0 && x.thick > 0 && Math.sqrt(sound(x) / (1e6 * x.stiff * x.thick)) >= LAW.limp;
const loose = (x: Stuff) => x.long <= LAW.loose;
const strand = (x: Stuff) => limp(x) && x.wide <= LAW.cord && x.long >= LAW.handle;
const sheet = (x: Stuff) => limp(x) && x.wide >= LAW.span;
const keenest = (x: Stuff) => 1 + LAW.fine / (LAW.coarse + x.grain + x.flaw * LAW.holes); // no edge is finer than the grains it is made of, or the holes in it
const match = (q: number) => (4 * q) / (1 + q) ** 2; // 1 where a load suits what drives it, less on either side
const hand = (x: Stuff & { kg: number }) => match((x.kg * (LAW.arm + x.long) ** 2) / LAW.heft); // how well a body puts its power into a thing it swings
const bite = (x: Stuff) => { const k = LAW.rubs * (x.edge > 0 ? x.keen : LAW.blunt); return k / (1 + k); }; // a blunt wedge goes less deep at each blow
/** Wear by hardness and toughness: the shares of time lost to an edge worn dull and to one chipped, and the hours of work in the thing. */
export function wear(x: Stuff, on: Job) {
  const h = hv(on.hard ?? 0), dull = NATURE.wear && h > 0 ? (LAW.dull * h) / hv(x.hard) : 0, chip = NATURE.wear && h > 0 && x.edge > 0 ? (LAW.chip * x.keen ** 4 * h) / Math.max(sound(x), 1e-9) : 0;
  return { dull, chip, hours: LAW.life / (dull + chip) };
}
const stands = (x: Stuff, on: Job) => { const w = wear(x, on); return 1 / (1 + w.dull + w.chip); };
/** Rot by years in the ground and in the air: how long a thing lasts, and what is left of it after so many years. */
export const lasts = (x: Stuff, ground = false) => (ground ? x.inGround : x.inAir);
export const left = (x: Stuff, years: number, ground = false) => clamp(1 - years / Math.max(lasts(x, ground), 1e-9), 0, 1);
const wallShare = (m: number) => m / (m + LAW.lining);
/** How hot a fire burns, by its fuel, its wall and its blast. */
const glow = (carbon: number, wall: number, blast: number) => LAW.air + LAW.flame * (LAW.open + LAW.glow * carbon + LAW.walled * wallShare(wall) + (LAW.blown * blast) / (blast + LAW.puff));
/** Kilos of fuel an hour: what lies on an open hearth, or what the blast can burn. */
const fed = (heat: number, blast: number) => Math.max(LAW.hearth, ((blast / LAW.push) * LAW.airKg * LAW.perAir * 3600) / heat);
const lump = (kg: number, dense: number) => { const m = Math.cbrt(kg / (dense * 1e3)); return { long: m, wide: m, thick: m }; };
const PLAIN = { edge: 0, keen: 0, round: 0, hole: 0, pin: 0, hollow: 0, tight: 0, warm: 0, bind: 0 }; // what a thing loses with its form

// ---- the law of work: the amount done in an hour is power times efficiency, divided by what the stuff asks
/** The job each kind of work is measured on when none is named: a tough stem as thick as an arm, plain ground, hard seed, a walk, and red-brown heat. */
export const STD: Record<Kind, Stuff> = { cut: { ...NONE, hard: 1.25, tough: 14, dense: 0.67 }, dig: { ...NONE, hard: 1.5, firm: 50 }, rub: { ...NONE, hard: 1.65 }, carry: NONE, heat: { ...NONE, at: 600 } };
const ask: Record<Kind, (on: Stuff) => number> = {
  cut: (on) => (LAW.kerf * sound(on)) / (on.dense * LAW.billet), // joules a kilo
  dig: (on) => on.firm * 1e3 * LAW.deep * LAW.lumps, // joules a square metre
  rub: (on) => LAW.crush * hv(on.hard), // joules a kilo
  carry: () => 1,
  heat: (on) => (LAW.c * (1 - on.damp) + LAW.wet * on.damp) * 1e3 * (on.at - LAW.air) + on.bound * on.gives * 1e6, // joules a kilo
};
const grip = (x: Stuff & { kg: number }, by: number) => (by > LAW.body ? LAW.yoke : hand(x));
const law: Record<Kind, (x: Stuff & { kg: number }, on: Stuff, by: number) => number> = {
  // kilos cut through in an hour. A blunt edge goes less deep and has to open a wider notch, so its bite counts twice.
  cut: (x, on, by) => (x.edge > 0 && x.hard > on.hard && !limp(x) && !loose(x) ? (by * grip(x, by) * bite(x) ** 2 * stands(x, on) * 3600) / ask.cut(on) : 0),
  // square metres of ground broken in an hour, by what enters it and how broad that is
  dig: (x, on, by) => (limp(x) || loose(x) || !(x.hard > 0) ? 0 : (by * grip(x, by) * bite(x) * ((x.edge || x.wide) / ((x.edge || x.wide) + LAW.blade)) * stands(x, on) * 3600) / ask.dig(on)),
  // kilos rubbed to meal in an hour, by how rough, how heavy and how hard the rubbing thing is, and whether it turns
  rub: (x, on, by) => (x.hard > on.hard + LAW.over && !limp(x) && !loose(x) ? (by * (by > LAW.body ? LAW.yoke : x.pin > 0 ? 1 : hand(x)) * (x.grain / (x.grain + LAW.grit)) * (x.kg / (x.kg + LAW.press)) * (x.pin > 0 && x.round >= LAW.rolls ? x.round : LAW.fro) * stands(x, on) * 3600) / ask.rub(on) : 0),
  // kilos moved along at a walk: on the body, on something dragged, or on a round thing that turns on its pin
  carry: (x, _on, by) => {
    const turns = x.pin > 0 && x.round >= LAW.rolls, lies = !turns && !limp(x) && !x.hollow && x.long >= LAW.pole;
    const c = turns ? LAW.roll / Math.sqrt(x.wide) + (1 - x.round) * LAW.bump + (LAW.rubs * x.pin) / x.wide : lies ? LAW.drag : LAW.back;
    const pull = (by * (by > LAW.body ? LAW.yoke : 1)) / (LAW.g * c * LAW.pace) - x.kg;
    return Math.max(0, Math.min(pull, turns || lies ? LAW.axle * sound(x) * ((turns ? x.pin : x.thick) / 0.05) ** 3 : Math.max(LAW.arms, x.hollow * LAW.load)));
  },
  // kilos brought to the heat asked for in an hour, by a fire: only the heat above what is asked for can go into the charge
  heat: (x, on) => (x.at > on.at && x.heat >= LAW.burns ? (x.burn * x.heat * 1e6 * (LAW.pot + LAW.oven * wallShare(x.wall)) * (x.at - on.at)) / (x.at - LAW.air) / ask.heat(on) : 0),
};
const KINDS = Object.keys(law) as Kind[];
/** What a body gets done in an hour with this thing: never less than with bare hands. */
const rate = (k: Kind, x: Stuff & { kg: number }, on: Stuff, by = LAW.body) => { const a = ask[k](on); return Math.max(law[k](x, on, by), by > LAW.body || !(a > 0) ? 0 : (LAW.bare[k] * ask[k](STD[k])) / a); };
/**
 * The five kinds of work, where the old page had needs. Each takes a thing, the job (a stuff to work on, or part of one) and the watts
 * that drive it, and gives the amount done in an hour. No thing can help with any other kind of work until somebody writes a law for it.
 */
export const WORK = Object.fromEntries(KINDS.map((k) => [k, (x: Thing, on?: Job, by?: number) => rate(k, x, on ? ('key' in on ? (on as Stuff) : { ...NONE, ...on }) : STD[k], by)])) as Record<Kind, (x: Thing, on?: Job, by?: number) => number>;
export const NEEDS = WORK;

// ---- the deeds. `a` is what is worked on, `t` what it is worked with, `s` the settings. A try costs hours and fuel whatever comes of it.
/** For each deed its settings: the least, the most, the usual, and what it sets. The usual ones are GUESSES. */
export const SET: Record<string, [lo: number, hi: number, usual: number, what: string][]> = {
  strike: [[0.05, 1, 0.3, 'how hard']], rub: [[1, 6, 2.4, 'how keen']], cut: [[0.05, 0.95, 0.5, 'how long a piece']], split: [[0.1, 0.5, 0.5, 'how thin']], twist: [[0.002, 0.03, 0.006, 'how thick']],
  weave: [[0.2, 1, 0.6, 'how close'], [0, 1, 0.5, 'how deep']], pierce: [[0.05, 0.5, 0.15, 'how wide a hole']], shape: [[0.003, 0.05, 0.01, 'how thick a wall'], [0, 0.99, 0, 'how round']], join: [[0.2, 1, 0.6, 'how much binding']],
  enclose: [[0.02, 0.5, 0.1, 'how thick a wall']], blow: [[0.2, 1, 0.7, 'how hard']], char: [[0.1, 1, 1, 'how far through']], heat: [[0.1, 1, 1, 'how near'], [0, 12, 0, 'how long at heat']], mix: [[0.02, 0.5, 0.1, 'how much of the second']],
  soak: [[0.1, 96, 48, 'how long']], beat: [[0.2, 1, 0.7, 'how thin']], pour: [[0.1, 1, 1, 'how much']], dig: [[0.02, 0.4, 0.15, 'how deep']], bury: [[0.01, 0.3, 0.04, 'how deep']],
};
interface Try { hours: number; fuel?: number; name?: string; s?: Partial<Stuff>; kg?: number; took?: number; worn?: number; lost?: number; by?: Act; base?: Stuff; solo?: boolean }
type A = Stuff & { kg: number; name: string };
const no = (hours = LAW.look, fuel = 0): Try => ({ hours, fuel }); // tried, and nothing came of it
const cuts = (t: Stuff, a: Stuff) => t.edge > 0 && t.hard > a.hard && !limp(t);
/** Hours to part a face of so many square metres, by the law of work. */
const parting = (a: A, t: A, m2: number, along = false) => (LAW.kerf * sound(a) * (along ? a.cleave : 1) * 1e3 * m2) / (LAW.body * hand(t) * bite(t) ** (along ? 1 : 2) * stands(t, a) * 3600);
const isFire = (x: Stuff) => x.heat >= LAW.burns && x.at > LAW.kindle;
const ACT: Record<string, (a: A, t: A, s: number[]) => Try> = {
  // A blow breaks what is brittle and leaves the keenest edge its grains allow.
  strike: (a, t, [f]) => (sound(a) < LAW.snap && a.hard >= LAW.rock && !a.plastic && !loose(a) && !a.firm && t.hard >= a.hard - LAW.softer && sound(t) >= sound(a) && t.kg >= LAW.hammer && !limp(t)
    ? { name: `struck ${a.name}`, hours: LAW.look, kg: a.kg * LAW.flake * f, s: { ...PLAIN, long: a.long * LAW.flakeLong, wide: a.wide * LAW.flakeLong, thick: a.thick * LAW.flakeThick, edge: a.wide * LAW.flakeLong, keen: keenest(a) } } : no()),
  // Rubbing warms, wears away and grinds small. Two dry stems give fire, a rough hard face gives an edge, and seed between hard things gives meal.
  rub: (a, t, [k]) => {
    if (a.heat >= LAW.burns && t.heat >= LAW.burns && a.stiff >= LAW.rigid && t.stiff >= LAW.rigid && a.carbon < LAW.reducing && a.damp < LAW.dry)
      return { name: `fire of ${a.name}`, hours: (LAW.drill * a.dense * t.dense) / 0.25, kg: fed(a.heat, 0), s: { ...NONE, heat: a.heat, carbon: a.carbon, dense: a.dense, at: glow(a.carbon, 0, 0), burn: fed(a.heat, 0), inAir: 0.001 } };
    if (a.locked > 0 && loose(a) && t.hard > a.hard + LAW.over && !limp(t))
      return { name: `rubbed ${a.name}`, hours: a.kg / rate('rub', t, a), s: { kcal: a.kcal + a.locked * LAW.meal, locked: a.locked * (1 - LAW.meal), seed: 0, long: a.long * LAW.mealSize, wide: a.wide * LAW.mealSize, thick: a.thick * LAW.mealSize, inAir: Math.min(a.inAir, LAW.stale) } };
    const keen = Math.min(k, keenest(a));
    if (!limp(a) && !a.plastic && !loose(a) && !a.firm && a.hard >= LAW.soft && t.hard >= a.hard && t.grain >= LAW.rough && !limp(t) && a.keen !== keen)
      return { name: `keen ${a.name}`, hours: (LAW.whet * a.wide * keen * a.thick ** 2 * hv(a.hard) * (a.edge > 0 ? LAW.hone : 1)) / 4 / (t.grain / (t.grain + LAW.grit)), s: { edge: a.wide, keen } };
    return no();
  },
  // A harder edge takes a piece off the length.
  cut: (a, t, [p]) => (cuts(t, a) && !a.plastic && !loose(a) && !a.firm && a.long * p > LAW.loose
    ? { name: `piece of ${a.name}`, hours: parting(a, t, a.wide * a.thick), kg: a.kg * p, s: { ...PLAIN, round: a.round, long: Math.max(a.long * p, a.wide), wide: Math.max(a.thick, Math.min(a.long * p, a.wide)), thick: Math.min(a.long * p, a.thick), edge: a.edge, keen: a.keen } } : no()),
  // A wedge parts a thing along its grain, where it is weakest.
  split: (a, t, [n]) => (t.edge > 0 && t.hard >= a.hard - LAW.softer && !limp(t) && !a.plastic && !loose(a) && !a.firm && (a.cleave < 1 || limp(a)) && a.wide * n >= 0.001
    ? { name: `split ${a.name}`, hours: parting(a, t, a.long * a.thick, true), kg: a.kg * n, s: { ...PLAIN, wide: Math.max(a.wide * n, a.thick), thick: Math.min(a.wide * n, a.thick) } } : no()),
  // Strands twisted together bear more than each alone.
  twist: (a, _t, [w]) => (strand(a) && a.long < LAW.rope && !a.bind
    ? { name: `cord of ${a.name}`, hours: LAW.rope * LAW.plies, kg: (Math.PI / 4) * w ** 2 * LAW.rope * a.dense * 1e3, took: ((Math.PI / 4) * w ** 2 * LAW.rope * a.dense * 1e3) / a.kg, solo: true, s: { ...PLAIN, long: LAW.rope, wide: w, thick: w, tough: a.tough * LAW.twist } } : no()),
  // Strands laid over and under each other make a sheet, or something hollow.
  weave: (a, _t, [c, d]) => {
    if (!strand(a) || a.bind) return no();
    const kg = LAW.web * 2 * a.thick * c * a.dense * 1e3, side = Math.sqrt(LAW.web);
    return { name: `woven ${a.name}`, hours: (LAW.web * c) / a.wide / LAW.plait, kg, took: kg / a.kg, solo: true, s: { ...PLAIN, long: side, wide: side, thick: 2 * a.thick, hollow: d * LAW.basket, tight: c * LAW.leaky, warm: d > 0 ? 0 : LAW.clo * 200 * a.thick * c, round: d > 0 ? LAW.thumb : 0 } };
  },
  // A keen point, hard enough, goes through.
  pierce: (a, t, [h]) => (t.edge > 0 && t.keen >= LAW.point && t.hard >= a.hard - LAW.softer && !limp(t) && !a.hole && !a.plastic && !loose(a) && !a.firm
    ? { name: `holed ${a.name}`, hours: LAW.bore * (h * a.wide) ** 2 * a.thick * hv(a.hard) + LAW.look, s: { hole: h * a.wide } } : no()),
  // Giving form: plastic stuff by hand, stiff stuff with an edge or a harder thing to peck with, a bound sheet by folding.
  shape: (a, t, [w, r]) => {
    if (a.plastic >= 0.5 && !a.hollow && !a.broken && !loose(a)) { // a wall built up by hand
      const m2 = a.kg / (a.dense * 1e3 * w), across = 2 * Math.sqrt(m2 / (4 * Math.PI));
      return { name: `hollow ${a.name}`, hours: LAW.coil * m2, solo: true, s: { ...PLAIN, firm: 0, soil: 0, hollow: (Math.PI / 6) * across ** 3 * 1e3, round: LAW.thumb, long: across, wide: across, thick: across } };
    }
    if (sheet(a) && a.bind > 0 && !a.hollow) return { name: `hollow ${a.name}`, hours: LAW.lashing, solo: true, s: { hollow: LAW.sack * (a.long * a.wide) ** 1.5, tight: a.tight * LAW.seam, warm: 0 } };
    const edged = cuts(t, a), pecks = !edged && a.hard >= LAW.rock && t.hard >= a.hard - LAW.softer && !limp(t) && t.kg >= LAW.hammer, room = a.wide > 2 * w && a.thick > w;
    if (limp(a) || a.plastic || loose(a) || a.firm || !(edged || pecks)) return no();
    const m3 = a.long * a.wide * a.thick, away = r > a.round ? (m3 * (r - a.round)) / 2 : a.hollow || !room ? 0 : (a.long - 2 * w) * (a.wide - 2 * w) * (a.thick - w) * (Math.PI / 4);
    if (!(away > 0)) return no();
    const hours = edged ? parting(a, t, away / LAW.chips) : LAW.peck * away * hv(a.hard), kg = a.kg * (1 - away / m3);
    return r > a.round ? { name: `rounded ${a.name}`, hours, kg, s: { round: r, edge: 0, keen: 0 } } : { name: `hollow ${a.name}`, hours, kg, s: { hollow: away * 1e3, tight: LAW.carved, edge: 0, keen: 0 } };
  },
  // Two things made one. The whole is as strong as its weakest part or its join, and lasts as long as what rots first.
  join: (a, t, [b]) => {
    if (a.firm || a.plastic || t.firm || t.plastic || loose(a) || loose(t)) return no();
    const both = { inAir: Math.min(a.inAir, t.inAir), inGround: Math.min(a.inGround, t.inGround) }, weak = Math.min(sound(a), sound(t)), kg = a.kg + t.kg;
    if (strand(t) && !a.bind && !strand(a)) return { name: `${a.name} bound with ${t.name}`, hours: LAW.lashing * b, kg: a.kg + t.kg * b, worn: b, s: { ...both, bind: sound(t) * b } };
    if (a.hole > 0 && !a.pin && a.round >= LAW.rolls && !limp(t) && t.long >= 2 * LAW.handle && t.wide < a.hole) return { name: `${a.name} pinned on ${t.name}`, hours: LAW.look, kg, worn: 1, s: { ...both, pin: t.wide, tough: weak, flaw: 0 } };
    const bind = a.bind || t.bind;
    if (sheet(a) && sheet(t) && bind > 0 && !a.hollow && !t.hollow) return { name: `${a.name} joined to ${t.name}`, hours: LAW.lashing * a.long, kg, worn: 1, s: { ...both, long: a.long + t.long, bind, tough: Math.min(weak, bind), flaw: 0, tight: Math.min(a.tight, t.tight) * LAW.seam, warm: Math.min(a.warm, t.warm) } };
    if (!limp(a) && !limp(t) && t.long >= LAW.handle && t.long > a.long) return { name: `${a.name} on ${t.name}`, hours: LAW.lashing, kg, worn: 1, s: { ...both, long: t.long, tough: bind > 0 ? Math.min(weak, bind) : weak * LAW.fit, flaw: 0, bind: 0 } };
    return no();
  },
  // A wall round a fire keeps its heat in. It has to be of stuff that neither burns nor runs.
  enclose: (a, t, [w]) => (isFire(a) && !a.wall && t.heat < LAW.burns && !(t.melt > 0 && t.melt < a.at) && t.damp < LAW.liquid && t.dense > 0 && (t.plastic > 0 || !limp(t)) && !t.at
    ? { name: `walled ${a.name}`, hours: (LAW.ring * w * t.dense * 1e3) / LAW.lays, worn: (LAW.ring * w * t.dense * 1e3) / t.kg, s: { wall: w, at: glow(a.carbon, w, a.blast), burn: a.burn } } : no()),
  // Air driven into a fire from a tight bag makes it burn faster and hotter.
  blow: (a, t, [h]) => {
    if (!isFire(a) || a.blast || !(t.hollow >= LAW.gulp && t.tight >= LAW.holds && limp(t))) return no();
    const blast = h * LAW.body * LAW.bag * t.tight;
    return { name: `blown ${a.name}`, hours: LAW.look, kg: fed(a.heat, blast), s: { blast, at: glow(a.carbon, a.wall, blast), burn: fed(a.heat, blast) } };
  },
  // Burnt with little air, a fuel loses all but its carbon. Behind a wall more of it is left.
  char: (a, t, [far]) => {
    if (!isFire(t) || a.heat < LAW.burns || a.carbon >= LAW.reducing || a.damp >= LAW.dry || a.firm) return no();
    const y = LAW.chars + (LAW.charsWalled - LAW.chars) * wallShare(t.wall);
    return { name: `charred ${a.name}`, hours: LAW.charring * far, kg: a.kg * (1 - far * (1 - y)), s: { ...PLAIN, heat: a.heat + (LAW.coal - a.heat) * far, carbon: a.carbon + (LAW.coalCarbon - a.carbon) * far, tough: a.tough * (1 - far * (1 - LAW.cinder)), dense: a.dense * (1 - far * (1 - LAW.light)), inGround: a.inGround * (1 + (LAW.charred - 1) * far), kcal: 0, locked: 0, seed: 0 } };
  },
  // Heat works the hottest change on a thing that the fire can reach and the thing has in it. It takes as long as bringing the thing to that heat takes.
  heat: (a, t, [near, long]) => {
    if (!(t.at > LAW.air) || a.at >= t.at || a.broken > 0 || !(a.kg > 0)) return no();
    if (t.damp >= LAW.liquid) return a.locked > 0 && !a.at ? { name: `boiled ${a.name}`, hours: LAW.simmer, fuel: t.burn * LAW.simmer, s: { kcal: a.kcal + a.locked * LAW.boil, locked: a.locked * (1 - LAW.boil), seed: 0, inAir: Math.min(a.inAir, LAW.stale) } } : no(LAW.simmer, t.burn * LAW.simmer);
    if (!isFire(t)) return no();
    const top = LAW.air + near * (t.at - LAW.air), watts = (t.burn * t.heat * 1e6 * (LAW.pot + LAW.oven * wallShare(t.wall))) / 3600, men = t.blast > 0 ? 2 : 1; // somebody has to work the bag
    const reach = (T: number, more = 0) => (a.kg * ask.heat({ ...NONE, damp: a.damp, at: T }) + more) / (((watts * (t.at - T)) / (t.at - LAW.air)) * 3600);
    const out = (T: number, r: Omit<Try, 'hours'>, more = 0): Try => { const h = reach(T, more) + long; return { ...r, hours: h * men, fuel: t.burn * h }; };
    const W = INNER[a.core - 1], rich = t.carbon >= LAW.reducing, ways: [number, () => Try][] = [];
    // what is bound in a stone comes free in a fire that is hot enough and rich in glowing carbon
    if (a.smelt > 0 && W && rich) ways.push([a.smelt, () => out(a.smelt, { name: `sponge of ${a.name}`, kg: a.kg * a.gives, s: { ...NONE, ...W, ...lump(a.kg * a.gives, W.dense), flaw: W.melt > a.smelt ? LAW.sponge : LAW.dross, at: a.smelt } }, a.kg * a.bound * a.gives * 1e6)]);
    if (a.melt > 0) ways.push([a.melt, () => out(a.melt, { name: `molten ${a.name}`, s: { ...PLAIN, at: a.melt, flaw: Math.min(a.flaw, LAW.dross) } })]);
    if (a.sinter > 0 && a.damp < LAW.liquid) ways.push([a.sinter, () => { // the hotter the fire, the harder and tighter; an open fire cracks more of what is baked in it
      const q = NATURE.firing ? Math.min(1, (top - a.sinter) / LAW.vitrify) : 0.67, lost = NATURE.loss ? ((LAW.crack * (1 - wallShare(t.wall))) / (1 + a.grain / LAW.temper)) * (1 + a.flaw) : 0;
      return out(a.sinter, { name: `fired ${a.name}`, lost, s: { plastic: 0, sinter: 0, firm: 0, soil: 0, damp: 0, hard: LAW.baked + (LAW.glassy - LAW.baked) * q, tough: LAW.bakedTough * (1 + q / 2), stiff: LAW.bakedStiff, tight: a.hollow > 0 ? LAW.bakedTight + (LAW.glassyTight - LAW.bakedTight) * q : a.tight, inGround: 1e4, inAir: 1e4 } });
    }]);
    if (a.tough >= LAW.ductile && a.heat < LAW.burns && !(a.melt > 0 && a.melt <= LAW.red)) ways.push([LAW.red, () => { // red heat: a thirsty metal drinks carbon from a rich fire
      const drunk = rich && a.thirst > 0 ? (a.thirst - a.carbon) * (1 - Math.exp(-long / LAW.cased)) : 0;
      return out(LAW.red, { name: `hot ${a.name}`, s: { at: LAW.red, carbon: a.carbon + drunk, hard: a.hard + (a.thirst > 0 ? (LAW.steely * drunk) / a.thirst : 0) } });
    }]);
    if (a.heat >= LAW.burns && a.damp < LAW.dry) ways.push([LAW.kindle, () => out(LAW.kindle, { name: `fire of ${a.name}`, kg: fed(a.heat, t.blast), s: { ...NONE, heat: a.heat, carbon: a.carbon, dense: a.dense, wall: t.wall, blast: t.blast, at: glow(a.carbon, t.wall, t.blast), burn: fed(a.heat, t.blast), inAir: 0.001 } })]);
    if (a.locked > 0) ways.push([LAW.boils, () => out(LAW.boils, { name: `roasted ${a.name}`, s: { kcal: a.kcal + a.locked * LAW.roast, locked: a.locked * (1 - LAW.roast), seed: 0, inAir: Math.min(a.inAir, LAW.stale) } })]);
    // a tight thing that neither burns nor slumps can stand on the fire with a liquid in it, and is then a wet heat itself
    if (a.hollow > 0 && a.damp >= LAW.liquid && a.heat < LAW.burns && a.tight >= LAW.holds && !a.plastic) ways.push([LAW.boils, () => out(LAW.boils, { name: `boiling ${a.name}`, s: { at: LAW.boils, burn: t.burn } })]);
    const can = ways.filter((w) => w[0] < top && w[0] > a.at).sort((p, q) => q[0] - p[0])[0];
    return can ? can[1]() : no(LAW.look + long, t.burn * (LAW.look + long));
  },
  // Two things run or kneaded into one are between the two in most things. Two metals together are harder and less tough than either.
  mix: (a, t, [s]) => {
    const q = 4 * s * (1 - s), kg = a.kg / (1 - s), worn = (kg * s) / t.kg, both = (ks: (keyof Stuff)[]) => Object.fromEntries(ks.map((k) => [k, a[k] * (1 - s) + t[k] * s])) as Partial<Stuff>;
    if (a.melt > 0 && a.at >= a.melt && t.melt > 0 && t.melt <= a.at && a.tough >= LAW.ductile && t.tough >= LAW.ductile)
      return { name: `${a.name} with ${t.name}`, hours: LAW.look, kg, worn, s: { ...both(['stiff', 'dense', 'grain', 'melt', 'shine', 'thirst', 'carbon', 'flaw', 'inGround', 'inAir']), hard: a.hard * (1 - s) + t.hard * s + LAW.alloy * q, tough: (a.tough * (1 - s) + t.tough * s) * (1 - LAW.sour * q), at: a.at } };
    if (a.plastic >= 0.5 && !a.hollow && !a.broken && !t.at && t.damp < LAW.liquid && (loose(t) || t.plastic > 0) && t.dense > 0)
      return { name: `${a.name} with ${t.name}`, hours: LAW.look, kg, worn, s: { ...both(['dense', 'grain', 'soil', 'shine', 'plastic']) } };
    return no();
  },
  // Lying in a liquid: a seed sprouts, and a thirsty metal that went in red hot with carbon in it comes out hard and brittle.
  soak: (a, t, [long]) => {
    if (!(t.damp >= LAW.liquid) || t.at || t.firm) return no();
    const q = Math.min(1, a.carbon / (LAW.eutectoid * Math.max(a.thirst, 1e-9)));
    if (a.at >= LAW.red && a.thirst > 0 && a.carbon > 0) return { name: `quenched ${a.name}`, hours: LAW.look, s: { hard: a.hard + LAW.quench * q, tough: a.tough * LAW.brittle ** q } };
    if (a.seed > 0 && a.locked > 0 && !a.at && long >= LAW.sprout) return { name: `sprouted ${a.name}`, hours: LAW.look, s: { kcal: a.kcal + a.locked * LAW.malt, locked: a.locked * (1 - LAW.malt), seed: 0, inAir: Math.min(a.inAir, LAW.stale) } };
    return no();
  },
  // Beating: a sponge is driven tight at red heat, a metal is drawn thin and gets harder cold, and what is brittle is crushed.
  beat: (a, t, [n]) => {
    if (!(t.hard >= LAW.rock && t.kg >= LAW.hammer && !limp(t)) || a.firm || a.plastic || loose(a) || (a.melt > 0 && a.at >= a.melt)) return no();
    if (a.tough >= LAW.ductile && a.heat < LAW.burns) {
      const hot = a.at >= LAW.red, flaw = hot ? a.flaw * LAW.forge : a.flaw, r = Math.sqrt(n);
      return { name: `beaten ${a.name}`, hours: LAW.smite * a.kg, kg: a.kg * (1 - (a.flaw - flaw) / 2), s: { ...PLAIN, flaw, thick: a.thick * n, long: a.long / r, wide: a.wide / r, hard: a.hard * (hot ? 1 : LAW.cold), tough: a.tough * (hot ? 1 : LAW.tires) } };
    }
    if (sound(a) < LAW.snap && t.hard >= a.hard - LAW.softer && !a.at) return { name: `crushed ${a.name}`, hours: LAW.smite * a.kg, s: { ...PLAIN, long: LAW.loose / 2, wide: LAW.loose / 2, thick: LAW.loose / 2 } };
    return no();
  },
  // What runs takes the form of what it is poured into. A liquid stays in a tight thing, and wets broken ground.
  pour: (a, t, [m]) => {
    if (a.melt > 0 && a.at >= a.melt && t.hollow > 0 && t.heat < LAW.burns && !t.plastic && !(t.melt > 0 && t.melt <= a.at) && !t.at) { const kg = Math.min(a.kg * m, t.hollow * a.dense); return { name: `cast ${a.name}`, hours: LAW.look, kg, took: kg / a.kg, s: { ...PLAIN, ...lump(kg, a.dense), flaw: LAW.dross, round: t.round } }; }
    if (!(a.damp >= LAW.liquid) || a.plastic || a.firm || a.at || a.hollow) return no();
    if (t.broken > 0) return { name: `wetted ${t.name}`, hours: LAW.look, base: t, kg: t.kg, took: m, worn: 1, s: { damp: Math.min(1, t.damp + (a.kg * m) / (LAW.plot * t.broken * 1e3 * LAW.pores)) } };
    if (t.hollow > 0 && t.tight >= LAW.holds && t.damp < LAW.liquid && !t.at) return { name: `${t.name} holding ${a.name}`, hours: LAW.look, base: t, kg: t.kg + Math.min(a.kg * m, t.hollow * a.dense), took: m, worn: 1, s: { damp: 1 } };
    return no();
  },
  // Ground is broken as deep as the digger goes, by the law of work.
  dig: (a, t, [d]) => (a.firm > 0 && a.broken < d ? { name: `dug ${a.name}`, hours: (LAW.plot * d) / LAW.deep / rate('dig', t, a), kg: LAW.plot * d * a.dense * 1e3, s: { broken: d } } : no()),
  // Burying puts a thing into broken ground. Nature grows what has seed, by the soil, the wet and how deep the ground was broken. What is richer than the ground feeds it.
  bury: (a, t, [d]) => {
    if (!(t.broken > 0) || a.firm || a.at || !(a.kg > 0)) return no();
    const sown = Math.min(a.kg, LAW.plot * LAW.sow), kg = sown * a.seed * t.soil * t.damp * (t.broken / (t.broken + LAW.tilth)) * match(d / LAW.cover);
    if (a.seed > 0 && kg > 0) return { name: `grown ${a.name}`, hours: LAW.sowing + kg * LAW.reap, by: 'cut', kg, took: sown / a.kg, worn: 1, s: {} };
    if (a.soil > t.soil && !a.seed) return { name: `${t.name} fed with ${a.name}`, hours: LAW.sowing, base: t, kg: t.kg, worn: 1, s: { soil: t.soil + (a.soil - t.soil) * Math.min(1, a.kg / (LAW.plot * LAW.dress)) } };
    return no(LAW.sowing);
  },
};
const COOL = new Set(['enclose', 'blow', 'beat', 'pour', 'mix', 'soak', 'heat']), WARM = new Set(['heat', 'char', 'mix']); // the deeds that can be done to a hot thing, and with one
const fill = (deed: string, set?: readonly number[]) => SET[deed].map((r, i) => clamp(set?.[i] ?? r[2], r[0], r[1]));
const act = (deed: string, a: A, t: A, s: number[]): Try => ((a.at > 0 && !COOL.has(deed)) || (t.at > 0 && !WARM.has(deed)) ? no() : ACT[deed](a, t, s));
/** A deed's name may carry one setting, as in 'rub/0=6': the first setting of rubbing at 6 and the rest as usual. */
const named = (deed: string, set?: readonly number[]): [string, number[]] => {
  const [base, v] = deed.split('/'), s = fill(base, set);
  if (v) { const [j, val] = v.split('=').map(Number); s[j] = clamp(val, SET[base][j][0], SET[base][j][1]); }
  return [base, s];
};
const deedOf = (name: string) => (a: Thing, t: Thing = HAND, set?: readonly number[]) => { const [d, s] = named(name, set), r = act(d, a, t, s); return r.name ? r : null; };
/** What hands can do. Null: nothing worth a second look happens, though the try still cost what `tried` says. */
export const DEEDS: Record<string, (a: Thing, t?: Thing, set?: readonly number[]) => Try | null> = {};
/**
 * How many values of each setting stand in DEEDS as deeds of their own, for a count that knows nothing of settings. With 1 there are
 * the nineteen deeds at their usual settings. With more, each setting is also tried at so many values from its least to its most.
 */
export function spread(n = 1) {
  for (const k of Object.keys(DEEDS)) delete DEEDS[k];
  for (const d of Object.keys(ACT)) {
    DEEDS[d] = deedOf(d);
    if (n > 1) SET[d].forEach(([lo, hi, usual], j) => { for (let i = 0; i < n; i++) { const v = +(lo > 0 && hi / lo >= 10 ? lo * (hi / lo) ** (i / (n - 1)) : lo + ((hi - lo) * i) / (n - 1)).toPrecision(3); if (v !== usual) DEEDS[`${d}/${j}=${v}`] = deedOf(`${d}/${j}=${v}`); } });
  }
}
spread(Number((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.NATURE_SPREAD) || 1);

const known = new Map<string, Thing | null>(), spent = new Map<string, Try>();
const keyOf = (deed: string, a: Thing, t: Thing, s: number[]) => `${deed}(${a.key},${t.key}${s.every((v, i) => v === SET[deed][i][2]) ? '' : `;${s.map((v) => +v.toPrecision(3)).join(',')}`})`;
/** Does the deed. Two things made the same way from the same stuff are the same thing: the very same object comes back. */
export function make(name: string, a: Thing, t: Thing = HAND, set?: readonly number[]): Thing | null {
  const [deed, s] = named(name, set), key = keyOf(deed, a, t, s), was = known.get(key);
  if (was !== undefined) return was;
  const r = a.depth + t.depth > LAW.depth ? no(0) : act(deed, a, t, s);
  spent.set(key, r);
  let x: Thing | null = null;
  if (r.name && r.solo && t !== HAND) x = make(deed, a, HAND, s); // the second thing played no part
  else if (r.name) {
    const w = wear(t, a).hours, tool = r.solo ? [] : [t];
    x = { ...(r.base ?? a), at: 0, burn: 0, ...r.s, key, name: r.name, kg: r.kg ?? a.kg, from: [a], used: tool, hours: r.hours, by: r.by ?? 'hand', wild: false, depth: 1 + Math.max(a.depth, r.solo ? 0 : t.depth), where: [], made: { took: r.took ?? 1, worn: r.worn ?? (t.at > 0 || r.solo || !(w < Infinity) ? 0 : Math.min(1, r.hours / w)), fuel: r.fuel ?? 0, lost: r.lost ?? 0 } };
  }
  known.set(key, x);
  return x;
}
/** What a try cost, whether or not anything came of it: a failed try costs hours and fuel too. */
export function tried(name: string, a: Thing, t: Thing = HAND, set?: readonly number[]) {
  const x = make(name, a, t, set), [deed, s] = named(name, set), r = spent.get(keyOf(deed, a, t, s))!;
  return { came: !!x, hours: r.hours, fuel: r.fuel ?? 0 };
}

/** The fuel a fire was lit from or last fed with. */
const fuelOf = (f: Thing): Thing | null => (f.from[0] ? (f.from[0].at > 0 && f.from[0].heat >= LAW.burns ? fuelOf(f.from[0]) : f.from[0]) : null);
const fireOf = (x: Thing): Thing | null => x.used.find((u) => u.heat >= LAW.burns && u.at > 0) ?? (x.used[0] && x.used[0].at > 0 ? fireOf(x.used[0]) : null);
/**
 * Hours of work in one of these, for somebody whose kit does so much of each kind of work in an hour, where `crowd` people share the wild.
 * It counts the pieces it is made from, the share of the tool that was worn away, the fuel, and the tries that were lost.
 */
export function cost(x: Thing, kit: Partial<Record<Kind, number>> = {}, crowd = 1, seen = new Map<string, number>()): number {
  const c = seen.get(x.key);
  if (c !== undefined) return c;
  const bare = x.by === 'hand' ? 0 : LAW.bare[x.by];
  let h = x.hours * (x.wild ? crowd : 1) * (bare > 0 ? bare / Math.max(bare, kit[x.by as Kind] ?? 0) : 1);
  for (const f of x.from) h += cost(f, kit, crowd, seen) * x.made.took;
  for (const u of x.used) h += cost(u, kit, crowd, seen) * x.made.worn;
  const fire = x.made.fuel > 0 ? fireOf(x) : null, fuel = fire && fuelOf(fire);
  if (fuel) h += (x.made.fuel / fuel.kg) * cost(fuel, kit, crowd, seen);
  h /= 1 - x.made.lost;
  seen.set(x.key, h);
  return h;
}

/** A world draws its own values inside the ranges from its seed. Without a seed every value is the middle of its range. */
export function world(seed: string | number | null = null) {
  known.clear(); spent.clear(); INNER.length = 0;
  for (const k of Object.keys(LAND)) delete LAND[k];
  for (const r of RAW) LAND[r[0]] = found(r, seed);
}
world();

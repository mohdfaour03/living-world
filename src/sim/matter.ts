// What stuff is, and what happens when somebody does something to it. No invention is listed here: only materials, a few things hands
// can do, and what nature makes of it. What a result is good for is worked out from its properties, never looked up.
// Figures marked * are from memory and still need a source.

export interface Stuff {
  mohs: number; // hardness, Mohs scale*
  strong: number; // 0 snaps, 1 does not
  flex: number; // bends like hide or grass
  reach: number; // metres
  edge: number; // hardness of a cutting edge, 0 without one
  point: number;
  hollow: number;
  seal: number; // keeps water in, or out
  clo: number; // keeps warmth in
  wrap: number; // made to go round a body
  kcal: number; // food energy a body can use, per kg*
  locked: number; // food energy that heat sets free*
  seed: number;
  fuel: number; // how hot it burns in the open, degrees*
  temp: number; // a fire: how hot it is
  wall: number;
  air: number;
  plastic: number; // takes any shape while wet
  sinter: number; // turns to pottery above this
  smelt: number; // gives up its metal above this, in a charcoal fire*
  coal: number;
  shine: number; // how it takes the eye: colour and lustre*
  bead: number;
}
/** Parts of nature that can be switched off, to see what they do. */
export const NATURE = { firing: true };
export type Act = 'cut' | 'dig' | 'hand';
export interface Thing extends Stuff { key: string; name: string; from: Thing[]; used: Thing[]; hours: number; by: Act; wild: boolean; depth: number }

const NONE: Stuff = { mohs: 0, strong: 0, flex: 0, reach: 0, edge: 0, point: 0, hollow: 0, seal: 0, clo: 0, wrap: 0, kcal: 0, locked: 0, seed: 0, fuel: 0, temp: 0, wall: 0, air: 0, plastic: 0, sinter: 0, smelt: 0, coal: 0, shine: 0, bead: 0 };
const found = (name: string, hours: number, by: Act, s: Partial<Stuff>): Thing => ({ ...NONE, ...s, key: name, name, from: [], used: [], hours, by, wild: true, depth: 0 });
export const LAND: Record<string, Thing> = Object.fromEntries([
  found('flint', 1, 'hand', { mohs: 7, strong: 0.3, shine: 0.1 }),
  found('granite', 0.5, 'hand', { mohs: 6.5, strong: 0.6 }),
  found('wood', 1, 'cut', { mohs: 2.5, strong: 0.6, reach: 1, fuel: 800 }),
  found('bone', 1, 'cut', { mohs: 5, strong: 0.6, reach: 0.2, shine: 0.2 }),
  found('grass', 0.5, 'cut', { strong: 0.2, flex: 1, reach: 0.5, fuel: 600 }),
  found('hide', 3, 'cut', { strong: 0.5, flex: 1, reach: 0.8, seal: 0.5, clo: 0.6, fuel: 400 }),
  found('clay', 0.5, 'dig', { plastic: 1, sinter: 600 }),
  found('wild grain', 1.5, 'cut', { kcal: 800, locked: 2500, seed: 1, fuel: 500 }),
  found('roots', 1, 'dig', { kcal: 300, locked: 500, fuel: 200 }),
  found('meat', 2, 'cut', { kcal: 1100, locked: 500, fuel: 200 }),
  found('green stone', 2, 'dig', { mohs: 3.5, strong: 0.4, smelt: 1100, shine: 0.5 }), // copper ore
  found('red stone', 1.5, 'dig', { mohs: 5.5, strong: 0.5, smelt: 1250, shine: 0.2 }), // iron ore
].map((t) => [t.key, t]));

type Change = { name: string; hours: number; by?: Act; s: Partial<Stuff>; keeps?: boolean } | null;
/** `a` is what is worked on, `t` what it is worked with. Null: nothing worth a second look happens. */
export const DEEDS: Record<string, (a: Thing, t: Thing) => Change> = {
  strike: (a, t) => (a.mohs >= 5 && a.strong < 0.5 && t.mohs >= a.mohs - 1 ? { name: `sharp ${a.name}`, hours: 0.3, s: { edge: a.mohs, point: 1 } } : null),
  rub: (a, t) => (a.fuel >= 500 && t.fuel >= 500 && a.strong >= 0.5 ? { name: `fire of ${a.name}`, hours: 1, s: { ...NONE, temp: a.fuel, coal: a.coal } } : null),
  grind: (a, t) => (t.mohs < 5 ? null
    : a.seed ? { name: `ground ${a.name}`, hours: 0.5, s: { kcal: a.kcal + a.locked * 0.3, locked: a.locked * 0.7, seed: 0 } }
      : t.mohs > a.mohs && a.mohs > 2 && !a.edge ? { name: `ground ${a.name}`, hours: 2, s: { edge: a.mohs, point: 1 } } : null),
  twist: (a) => (a.flex >= 0.7 && a.reach < 3 ? { name: `cord of ${a.name}`, hours: 0.5, s: { strong: Math.min(1, a.strong + 0.3), reach: 5, seal: 0, clo: 0 } } : null),
  hollow: (a, t) => (a.hollow || a.temp ? null
    : a.plastic ? { name: `${a.name} pot`, hours: 0.5, s: { hollow: 1, wall: 1 } }
      : t.edge > a.mohs && a.mohs > 2 ? { name: `hollowed ${a.name}`, hours: 3, by: 'cut', s: { hollow: 1, seal: 0.7, reach: a.reach / 2 } } : null),
  sharpen: (a, t) => (t.edge > a.mohs && a.mohs >= 2 && !a.point ? { name: `pointed ${a.name}`, hours: 0.5, by: 'cut', s: { point: 1, edge: a.mohs * 0.5 } } : null),
  pierce: (a, t) => (t.point && t.mohs > a.mohs && a.mohs >= 2 && !a.bead && !a.hollow && !a.flex ? { name: `beads of ${a.name}`, hours: 1.5, s: { bead: 1, edge: 0, point: 0 } } : null),
  sew: (a, t) => (a.flex >= 0.7 && a.clo + a.seal > 0.3 && t.point && !a.wrap ? { name: `sewn ${a.name}`, hours: 3, s: { wrap: 1, hollow: 1, air: a.seal >= 0.4 ? 1 : 0 } } : null),
  haft: (a, t) => (a.edge + a.point > 0 && !a.flex && t.reach >= 0.5 && t.strong >= 0.5 && !t.flex && a.reach < 0.5 ? { name: `${a.name} on ${t.name}`, hours: 1, keeps: false, s: { reach: t.reach, strong: (a.strong + t.strong) / 2, fuel: 0 } } : null),
  wall: (a, t) => (a.temp && !a.wall && t.wall ? { name: `walled ${a.name}`, hours: 1, s: { wall: 1, temp: a.temp * 1.2 } } : null),
  blow: (a, t) => (a.temp && !a.air && t.air ? { name: `blown ${a.name}`, hours: 1, s: { air: 1, temp: a.temp * 1.25 } } : null),
  smother: (a, t) => (a.fuel >= 700 && !a.coal && t.temp ? { name: `charred ${a.name}`, hours: 1, s: { fuel: 1000, coal: 1, strong: 0.5, mohs: 1 } } : null),
  heat: (a, t) => {
    if (!t.temp || a.temp) return null;
    if (a.locked) return { name: `cooked ${a.name}`, hours: 0.3, s: { kcal: a.kcal + a.locked, locked: 0, seed: 0 } };
    if (a.sinter && t.temp >= a.sinter) {
      // the hotter the fire, the harder and less porous the pot (sources in docs/invention.md); how fast is a guess
      const q = NATURE.firing ? Math.min(1, (t.temp - a.sinter) / 600) : 0.9;
      return { name: `${NATURE.firing && q > 0.6 ? 'hard-' : ''}fired ${a.name}`, hours: 1, s: { plastic: 0, sinter: 0, mohs: NATURE.firing ? 3 + 3 * q : 5, strong: NATURE.firing ? 0.25 + 0.2 * q : 0.35, seal: a.hollow * (NATURE.firing ? 0.5 + 0.45 * q : 0.9) } };
    }
    if (a.smelt && t.coal && t.temp >= a.smelt) return { name: `metal from ${a.name}`, hours: 3, s: { smelt: 0, mohs: a.smelt > 1200 ? 4.5 : 3, strong: a.smelt > 1200 ? 1 : 0.7, edge: a.smelt > 1200 ? 4.5 : 3, point: 1, reach: 0.2, bead: 0, shine: a.smelt > 1200 ? 0.6 : 1 } };
    return null;
  },
  sow: (a, t) => (a.seed && a.wild && t.point ? { name: `sown ${a.name.replace('wild ', '')}`, hours: 1.2, by: 'dig', keeps: false, s: {} } : null),
};
const known = new Map<string, Thing | null>();
export function make(deed: string, a: Thing, t: Thing): Thing | null {
  const key = `${deed}(${a.key},${t.key})`, was = known.get(key);
  if (was !== undefined) return was;
  const c = a.depth + t.depth > 24 ? null : DEEDS[deed](a, t);
  const sown = deed === 'sow'; // a field gives its own grain from then on
  const r = c && { ...a, ...c.s, key, name: c.name, hours: c.hours, by: c.by ?? 'hand', wild: false, from: sown ? [] : deed === 'haft' ? [a, t] : [a], used: deed === 'haft' ? [] : [t], depth: 1 + Math.max(a.depth, t.depth) };
  known.set(key, r);
  return r;
}

/** What a thing does for people. Nobody is told; it follows from what the thing is. */
export const NEEDS = {
  cut: (x: Thing) => (x.edge ? (x.edge / 7) * (0.2 + 3 * x.strong ** 2) * (1 + x.reach) : 0),
  dig: (x: Thing) => (x.point && x.mohs ? (x.mohs / 7) * x.strong * (1 + x.reach) : 0),
  hold: (x: Thing) => x.hollow * x.seal * (x.plastic ? 0 : 1),
  warm: (x: Thing) => Math.max(x.wrap * x.clo, x.temp ? 0.4 : 0),
  food: (x: Thing) => x.kcal,
  look: (x: Thing) => x.shine * (x.bead ? 1 : 0.3),
};
export type Need = keyof typeof NEEDS;
/** Hours of work in one of these, for somebody with these tools, where `crowd` people share the wild. A tool lasts about twenty uses. */
export function cost(x: Thing, kit: { cut: number; dig: number }, crowd: number, seen = new Map<string, number>()): number {
  const c = seen.get(x.key);
  if (c !== undefined) return c;
  let h = (x.hours * (x.wild ? crowd : 1)) / (1 + (x.by === 'hand' ? 0 : kit[x.by]));
  for (const f of x.from) h += cost(f, kit, crowd, seen);
  for (const u of x.used) h += cost(u, kit, crowd, seen) / 20;
  seen.set(x.key, h);
  return h;
}

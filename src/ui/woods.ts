// Wood in a town: where it was cut, where it is coming back, and what is stacked against the houses for the winter.
import { hash2 } from '../sim/rng.ts';
import { Pix, crown, inks, pine } from './pix.ts';
import { BARK, BEAM, LEAVES, LINE, MOSS, NEW, PINE, PINERIM, RIM, SNOW, WALL, type Shape } from './looks.ts';

const CUT = inks(['#8d6338', '#c79a63', '#e8c78c']); // the end of a log, dark ring to pale heart

/** What is left of a tree: a stump with chips round it, sometimes the top of the tree or a trunk nobody has fetched yet. x, y: where the tree stood. */
export function stump(g: Pix, x: number, y: number, n: number, season: number) {
  const h = (k: number) => hash2(n, 140 + k), white = season === 3;
  for (let k = 0; k < 9; k++) g.set(x - 8 + Math.floor(h(k) * 17), y - 3 + Math.floor(h(k + 9) * 7), white ? SNOW[1] : CUT[k % 3]);
  g.shadeOval(x + 3, y, 5, 2, 0.74);
  g.rect(x - 3, y - 4, 7, 5, BARK[1]);
  g.rect(x - 3, y - 4, 1, 5, BARK[2]);
  g.rect(x + 3, y - 4, 1, 5, BARK[0]);
  g.set(x - 4, y, BARK[1]); g.set(x + 4, y, BARK[0]); // roots
  g.rect(x - 2, y - 6, 5, 3, white ? SNOW[3] : CUT[1]);
  g.rect(x - 3, y - 5, 7, 1, white ? SNOW[2] : CUT[1]);
  if (!white) { g.rect(x - 1, y - 5, 3, 1, CUT[2]); g.set(x, y - 5, CUT[0]); }
  if (h(20) < 0.2) { // a trunk, trimmed and waiting
    const a = x - 11 + Math.floor(h(21) * 6), b = y + 4, w = 14 + Math.floor(h(22) * 6);
    g.shadeRect(a + 1, b + 1, w, 2, 0.74);
    g.rect(a, b - 3, w, 4, BARK[1]);
    g.rect(a, b - 3, w, 1, white ? SNOW[3] : BARK[2]);
    g.rect(a, b, w, 1, BARK[0]);
    g.rect(a + w - 2, b - 3, 2, 4, CUT[1]); g.set(a + w - 1, b - 1, CUT[2]);
  } else if (h(20) < 0.45) { // boughs too thin to be worth carrying
    const a = x + (h(23) < 0.5 ? -9 : 5), b = y + 2;
    for (let k = 0; k < 7; k++) { const u = Math.floor(h(k + 24) * 8), v = Math.floor(h(k + 31) * 4); g.rect(a + u - 2, b - v, 5, 1, k % 3 ? BARK[k & 1] : white ? SNOW[2] : MOSS[k % 3]); g.set(a + u + 2, b - v - 1, BARK[2]); }
  }
}

const memo = new Map<number, Pix[]>();
/** Young trees, a few years up from the stump or the seed. */
export function saplings(season: number): Pix[] {
  let out = memo.get(season);
  if (out) return out;
  out = [];
  for (let k = 0; k < 4; k++) {
    const s = new Pix(14, 17), r = (n: number) => hash2(k * 13 + n, 150 + season);
    s.rect(7, 9, 1, 7, BARK[1]);
    if (season === 3) for (const [dx, y] of [[-1, 9], [1, 8], [-1, 6], [1, 5]]) for (let i = 1; i < 4; i++) { s.set(7 + dx * i, y - i, BARK[i === 3 ? 2 : 0]); if (i < 3) s.set(7 + dx * i, y - i - 1, SNOW[3]); }
    else { const c = season === 2 ? k % 3 : k % 2; crown(s, [[7, 6, 3.6], [4.6 + r(1), 8, 2.4], [9.6 - r(2), 8, 2.4]], LEAVES[season][c], RIM[season][c], 160 + k); }
    out.push(s);
  }
  for (let k = 0; k < 2; k++) { const s = new Pix(14, 17); s.rect(7, 13, 1, 3, BARK[1]); pine(s, 7, k ? 4 : 2, k ? 10 : 12, 3.6, PINE, PINERIM, season === 3 ? SNOW : null, 170 + k); out.push(s); }
  memo.set(season, out);
  return out;
}

/** Split logs with their ends towards us, `rows` high from the ground at y. */
function pile(g: Pix, x: number, y: number, w: number, rows: number, seed: number, season: number, open: boolean) {
  const n = Math.floor(w / 3);
  if (n < 1 || rows < 1) return;
  g.shadeRect(x + 1, y + 1, n * 3 + 1, 1, 0.7);
  for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) {
    if (r === rows - 1 && rows > 1 && hash2(k + r * 7 + 1, seed) < 0.22) continue; // taken from the top
    const a = x + k * 3 + (r & 1), b = y - r * 3 - 2;
    if (a + 3 > x + n * 3 + 1) continue;
    g.rect(a, b, 3, 3, BARK[hash2(k + r * 9 + 3, seed) < 0.5 ? 0 : 1]);
    g.rect(a, b, 2, 2, CUT[hash2(k * 5 + r + 3, seed) < 0.4 ? 0 : 1]);
    g.set(a, b, CUT[2]);
  }
  if (open && season === 3) for (let k = 0; k < n * 3; k++) if (hash2(k + 9, seed) < 0.8) g.set(x + k, y - rows * 3 + 1, SNOW[3]);
}
/** The winter's wood: first beside the door, then under both windows, then along the end of the house with a few boards over it. `end`: on which side there is room for that. */
export function firewood(g: Pix, s: Shape, n: number, id: number, season: number, end: -1 | 0 | 1) {
  if (!n) return;
  const right = s.dx + s.dw + 2, seed = 180 + id;
  pile(g, right, s.foot + 1, s.x1 - right, n === 1 ? 1 : 2, seed, season, false);
  if (n > 2) pile(g, s.x0, s.foot + 1, s.dx - 1 - s.x0, 2, seed + 1, season, false);
  if (n < 4 || !end) return;
  const x = end > 0 ? s.x1 + 1 : s.x0 - 11, rows = n === 4 ? 2 : 4, top = s.foot - rows * 3;
  pile(g, x, s.foot + 1, 10, rows, seed + 2, season, n === 4);
  if (n < 5) return;
  for (const a of [x - 1, x + 10]) g.rect(a, top - 1, 1, rows * 3 + 3, BEAM);
  for (let i = -2; i < 13; i++) { const y = top - 2 - (end > 0 ? 12 - i : i + 2) / 5; g.rect(x + i, Math.floor(y), 1, 2, season === 3 ? SNOW[3] : i % 4 === 0 ? WALL.wood[0] : NEW[1]); g.set(x + i, Math.floor(y) + 2, LINE); }
}

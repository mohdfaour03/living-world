// The content of a saved world after so many years, as tests/same.ts compares it, as one sum. usage: node content.mjs <root> <years> <seed>...
import { createHash } from 'node:crypto'; import { pathToFileURL } from 'node:url';
const [root, years, ...seeds] = process.argv.slice(2);
const { Realm } = await import(pathToFileURL(`${root}/src/sim/realm.ts`).href), { content } = await import(pathToFileURL(`${root}/tests/same.ts`).href);
for (const seed of seeds) { const t = Date.now(), R = new Realm({ seed, towns: 3, population: 120 }); for (let i = 0; i < years * 48 * 144; i++) R.step(); const c = content(R); console.log(seed, years, createHash('sha1').update(c).digest('hex').slice(0, 16), c.length, `${Math.round((Date.now() - t) / 1000)}s`); }

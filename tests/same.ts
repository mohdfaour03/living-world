// What is in a saved world, whatever order a field was first written in. Two worlds with the same content go on alike.
import type { Realm } from '../src/sim/realm.ts';
import { saveRealm } from '../src/sim/persist.ts';

const inOrder = (v: unknown): unknown => (Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, inOrder(x)])) : v);
export const content = (R: Realm) => JSON.stringify(inOrder(JSON.parse(saveRealm(R))));

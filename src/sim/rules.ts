// Every set of rules that came after version 22, in one place, so that a test or a trial can switch off all of them or some.
// With everything off the world is the one it was before any of them, byte for byte. A new set of rules has to be added here.
import { BOATS } from './boats.ts';
import { CARE } from './care.ts';
import { HERDS } from './herds.ts';
import { HOME } from './home.ts';
import { MENDED } from './mended.ts';
import { IRON } from './iron.ts';
import { MILLS } from './mills.ts';
import { TOOLS } from './tools.ts';
import { WAYS } from './ways.ts';
import { WOODS } from './woods.ts';
import { WORKS } from './works.ts';

export const RULES: Record<string, Record<string, boolean | number>> = { CARE, WORKS, TOOLS, HOME, WOODS, WAYS, BOATS, MENDED, IRON, MILLS, HERDS };
/** Switch off these sets of rules, or all of them. Strengths are left as they are. */
export function without(...names: string[]) {
  for (const n of names.length ? names : Object.keys(RULES)) for (const k in RULES[n]) if (typeof RULES[n][k] === 'boolean') RULES[n][k] = false;
}
/** Puts everything back as it is now. */
export function remember(): () => void {
  const was = Object.entries(RULES).map(([n, r]) => [n, { ...r }] as const);
  return () => { for (const [n, r] of was) Object.assign(RULES[n], r); };
}

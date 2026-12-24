// Builds docs/by-hand.md from the rows-*.txt files and page.tpl.md in this folder.
// Usage: node build.mjs <outfile> [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
const checkOnly = process.argv.includes('--check');

const KINDS = [
  ['script', 'S', 'Scripted events and schedules'],
  ['list', 'L', 'Fixed lists'],
  ['formula', 'D', 'Decisions written as formulas'],
  ['outcome', 'O', 'Outcomes written directly'],
  ['bound', 'B', 'Bounds: floors, ceilings and thresholds'],
  ['nowhere', 'N', 'Things from nowhere or to nowhere'],
  ['recipe', 'R', 'Fixed recipes'],
  ['trait', 'T', 'Traits wired to behaviour'],
  ['firstday', 'F', 'The first day given for free'],
  ['other', 'X', 'Other: the observer, the clock and the labels'],
];
const STRENGTHS = [
  ['fix', 'fixes the outcome'],
  ['strong', 'shapes it strongly'],
  ['guess', 'a guess inside a real mechanism'],
  ['minor', 'minor'],
];
// the numbered ones are the steps of the last section, in the order in which the page lists them
const STEPS = ['learn', 'deal', 'acts', 'matter', 'land', 'custom', 'know', 'body', 'runin', 'belief', 'closed'];
const NAMES = {
  learn: 'learning',
  deal: 'deals',
  acts: 'open acts',
  matter: 'materials',
  land: 'land and weather',
  custom: 'customs and laws',
  know: 'what people know',
  body: 'bodies',
  runin: 'run-in',
  belief: 'beliefs',
  closed: 'closed books',
  measure: 'delete and measure',
  none: 'nothing better known',
  mark: 'register',
};
const MECHS = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, STEPS.includes(k) ? `${STEPS.indexOf(k) + 1} ${v}` : v]));
const AREAS = { mind: 60, sim: 67, realm: 61, culture: 60, arts: 63, woods: 63, miss: 14 };

const files = fs.readdirSync(here).filter((f) => /^rows-.*\.txt$/.test(f)).sort();
const rows = [];
const errors = [];
for (const f of files) {
  const lines = fs.readFileSync(path.join(here, f), 'utf8').split(/\r?\n/);
  let cur = null;
  lines.forEach((line, i) => {
    const at = `${f}:${i + 1}`;
    if (!line.trim() || line.startsWith('#')) return;
    if (line.startsWith('== ')) {
      const parts = line.slice(3).split('|').map((s) => s.trim());
      if (parts.length < 5) { errors.push(`${at}: header needs key | kind | strength | mech | src [| p]`); return; }
      const [key, kind, strength, mech, src, p] = parts;
      cur = { key: key === '-' ? '' : key, kind, strength, mech, src: src.split(',').map((s) => s.trim()).filter(Boolean), p: p ? Number(p) : 5, W: '', L: '', I: '', at, order: rows.length };
      if (!KINDS.some((k) => k[0] === kind)) errors.push(`${at}: unknown kind ${kind}`);
      if (!STRENGTHS.some((s) => s[0] === strength)) errors.push(`${at}: unknown strength ${strength}`);
      if (!MECHS[mech]) errors.push(`${at}: unknown mechanism ${mech}`);
      rows.push(cur);
      return;
    }
    const m = /^([WLI]) (.*)$/.exec(line);
    if (!m || !cur) { errors.push(`${at}: cannot read line: ${line.slice(0, 60)}`); return; }
    if (cur[m[1]]) errors.push(`${at}: ${m[1]} given twice for ${cur.key || cur.at}`);
    cur[m[1]] = m[2].trim();
  });
}
for (const r of rows) for (const k of ['W', 'L', 'I']) if (!r[k]) errors.push(`${r.at}: missing ${k}`);

// every finding of the audit and of the second check has to be in some row
const seen = new Map();
for (const r of rows) for (const s of r.src) {
  const m = /^([a-z]+)#(\d+)$/.exec(s);
  if (!m || !AREAS[m[1]] || +m[2] < 1 || +m[2] > AREAS[m[1]]) { errors.push(`${r.at}: bad source ${s}`); continue; }
  seen.set(s, (seen.get(s) ?? 0) + 1);
}
const missing = [];
let sources = 0;
for (const [a, n] of Object.entries(AREAS)) for (let i = 1; i <= n; i++) { sources++; if (!seen.has(`${a}#${i}`)) missing.push(`${a}#${i}`); }
const twice = [...seen].filter(([, n]) => n > 1).map(([s, n]) => `${s} x${n}`);
const keys = new Map();
for (const r of rows) if (r.key) { if (keys.has(r.key)) errors.push(`${r.at}: key ${r.key} used twice`); keys.set(r.key, r); }

// order and number
const kindIx = (k) => KINDS.findIndex((x) => x[0] === k);
const strIx = (s) => STRENGTHS.findIndex((x) => x[0] === s);
rows.sort((a, b) => kindIx(a.kind) - kindIx(b.kind) || strIx(a.strength) - strIx(b.strength) || a.p - b.p || a.order - b.order);
const count = {};
for (const r of rows) {
  count[r.kind] = (count[r.kind] ?? 0) + 1;
  r.id = KINDS[kindIx(r.kind)][1] + count[r.kind];
}

const tally = (f) => { const t = {}; for (const r of rows) { const k = f(r); t[k] = (t[k] ?? 0) + 1; } return t; };
const byKind = tally((r) => r.kind);
const byStrength = tally((r) => r.strength);
const byMech = tally((r) => r.mech);
const byKS = tally((r) => r.kind + '/' + r.strength);
const byMS = tally((r) => r.mech + '/' + r.strength);

// the steps have to stand in the order of how many rows each replaces, or the page's "biggest first" is wrong
for (let i = 1; i < STEPS.length; i++) if ((byMech[STEPS[i]] ?? 0) > (byMech[STEPS[i - 1]] ?? 0)) errors.push(`step order: ${STEPS[i]} (${byMech[STEPS[i]]}) has more rows than ${STEPS[i - 1]} (${byMech[STEPS[i - 1]]})`);
const report = { rows: rows.length, sources, merged: sources - rows.length, byKind: {}, byStrength: {}, byMech: {}, missing, twice, errors };
for (const [k, , name] of KINDS) report.byKind[name] = byKind[k] ?? 0;
for (const [s, name] of STRENGTHS) report.byStrength[name] = byStrength[s] ?? 0;
for (const [m, name] of Object.entries(MECHS)) report.byMech[name] = { rows: byMech[m] ?? 0, fix: byMS[m + '/fix'] ?? 0, strong: byMS[m + '/strong'] ?? 0, guess: byMS[m + '/guess'] ?? 0, minor: byMS[m + '/minor'] ?? 0 };

const esc = (s) => s.replace(/\|/g, '\\|');
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// one small table for each strength, the strongest first, so that how strongly a row decides is the heading it stands under
const table = (kind) => {
  const parts = [];
  for (const [s, name] of STRENGTHS) {
    const rs = rows.filter((x) => x.kind === kind && x.strength === s);
    if (!rs.length) continue;
    parts.push(`**${cap(name)} (${rs.length})**`, '', '| No. | What is imposed | Where | What instead | Goes with |', '|---|---|---|---|---|');
    for (const r of rs) parts.push(`| ${r.id} | ${esc(r.W)} | ${esc(r.L)} | ${esc(r.I)} | ${MECHS[r.mech]} |`);
    parts.push('');
  }
  return parts.join('\n').trimEnd();
};
const matrix = () => {
  const lines = ['| Kind of imposing | Fixes the outcome | Shapes it strongly | A guess inside a real mechanism | Minor | All |', '|---|---|---|---|---|---|'];
  for (const [k, , name] of KINDS) lines.push(`| ${name} | ${STRENGTHS.map(([s]) => byKS[k + '/' + s] ?? 0).join(' | ')} | ${byKind[k] ?? 0} |`);
  lines.push(`| **All** | ${STRENGTHS.map(([s]) => `**${byStrength[s] ?? 0}**`).join(' | ')} | **${rows.length}** |`);
  return lines.join('\n');
};
const mechTable = () => {
  const lines = ['| Goes with | Rows | of which fix the outcome | shape it strongly | guesses | minor |', '|---|---|---|---|---|---|'];
  for (const [m, name] of Object.entries(MECHS).sort((a, b) => (byMech[b[0]] ?? 0) - (byMech[a[0]] ?? 0))) lines.push(`| ${name} | ${byMech[m] ?? 0} | ${STRENGTHS.map(([s]) => byMS[m + '/' + s] ?? 0).join(' | ')} |`);
  return lines.join('\n');
};
const ids = (mech, strength) => rows.filter((r) => r.mech === mech && (!strength || r.strength === strength)).map((r) => r.id).join(', ') || 'none';

if (errors.length) { console.error(errors.join('\n')); }
console.log(JSON.stringify(report, null, 1));
if (checkOnly || !out) process.exit(errors.length || missing.length ? 1 : 0);

let page = fs.readFileSync(path.join(here, 'page.tpl.md'), 'utf8');
const bad = [];
page = page
  .replace(/\{\{table:(\w+)\}\}/g, (_, k) => table(k))
  .replace(/\{\{matrix\}\}/g, matrix)
  .replace(/\{\{mechs\}\}/g, mechTable)
  .replace(/\{\{total\}\}/g, String(rows.length))
  .replace(/\{\{sources\}\}/g, String(sources))
  .replace(/\{\{merged\}\}/g, String(sources - rows.length))
  .replace(/\{\{top\}\}/g, String((byStrength.fix ?? 0) + (byStrength.strong ?? 0)))
  .replace(/\{\{n:(\w+)\}\}/g, (_, k) => String(byKind[k] ?? 0))
  .replace(/\{\{s:(\w+)\}\}/g, (_, s) => String(byStrength[s] ?? 0))
  .replace(/\{\{m:(\w+)\}\}/g, (_, m) => { if (!MECHS[m]) bad.push('m:' + m); return String(byMech[m] ?? 0); })
  .replace(/\{\{ms:(\w+):(\w+)\}\}/g, (_, m, s) => String(byMS[m + '/' + s] ?? 0))
  .replace(/\{\{mtop:(\w+)\}\}/g, (_, m) => String((byMS[m + '/fix'] ?? 0) + (byMS[m + '/strong'] ?? 0)))
  .replace(/\{\{ids:(\w+):(\w+)\}\}/g, (_, m, s) => ids(m, s))
  .replace(/\{\{ids:(\w+)\}\}/g, (_, m) => ids(m))
  .replace(/\[\[([a-z0-9]+)\]\]/g, (_, k) => { const r = keys.get(k); if (!r) { bad.push(k); return '??'; } return r.id; });
if (bad.length) { console.error('unknown in template: ' + bad.join(', ')); process.exit(1); }
if (/\{\{|\[\[/.test(page)) { console.error('unreplaced placeholder left in page'); process.exit(1); }
if (errors.length || missing.length) { console.error('not written: fix the errors above first'); process.exit(1); }
// prose is folded at 150 columns as on the other pages; table rows and headings have to stay on one line
const fold = (line) => {
  if (line.length <= 150 || line.startsWith('|') || line.startsWith('#')) return line;
  const lead = (/^(\s*(?:[-*]|\d+\.)\s+)/.exec(line) ?? ['', ''])[1];
  const pad = ' '.repeat(lead.length);
  const lines = [];
  let cur = lead;
  for (const w of line.slice(lead.length).split(' ')) {
    if (cur.trim() && cur.length + w.length + 1 > 150) { lines.push(cur.trimEnd()); cur = pad + w; }
    else cur += (cur === lead || cur === pad ? '' : ' ') + w;
  }
  lines.push(cur);
  return lines.join('\n');
};
page = page.replace(/\r\n/g, '\n').split('\n').map(fold).join('\n');
fs.writeFileSync(out, page);
console.log('wrote ' + out + ', ' + page.split('\n').length + ' lines, ' + page.split(/\s+/).length + ' words');

// Can the correct option be guessed from its form? For each strategy ("pick an
// option with a reason clause", "pick the longest", ...) print the share of
// single-answer questions it gets right, against chance.
// Usage: node tools/form-cues.mjs <course>/chNN [file.yaml ...]
// Exit code 1 when a strategy beats chance by more than the margin.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const yaml = createRequire(import.meta.url)('../vendor/js-yaml.min.js');
const [unit, ...only] = process.argv.slice(2);
if (!unit) { console.error('usage: node tools/form-cues.mjs <course>/chNN [file.yaml ...]'); process.exit(2); }
const dir = path.join(root, 'courses', unit);

const questions = [];
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.yaml') && (!only.length || only.includes(f)))) {
  for (const card of yaml.load(fs.readFileSync(path.join(dir, file), 'utf8')).cards ?? []) {
    if (card.options?.filter(o => o.correct).length !== 1) continue;
    questions.push(card.options.map(o => ({ text: String(o.text), correct: !!o.correct })));
  }
}
if (!questions.length) { console.error('no single-answer questions found'); process.exit(2); }

const has = re => o => (re.test(o.text) ? 1 : 0);
const features = {
  'reason clause': has(/\b(since|because)\b|[,;] (as|for|so)\b|:/i),
  'trailing clause': has(/, (which|\w+ing)\b/i),
  'contrast (while/but/yet)': has(/\b(while|but|yet|though)\b/i),
  'hedge': has(/\b(may|might|can|could|probably|some|somewhat|often|seems?|perhaps|roughly|need not|likely|largely|necessarily)\b/i),
  'absolute word': has(/\b(all|only|nothing|never|no one|nobody|always|every|each|any|none|proves?d?|proof|certain(ly)?|must|cannot|settles?)\b/i),
  'length': o => o.text.length,
  'commas': o => (o.text.match(/,/g) || []).length,
};

const n = questions.length;
const chance = questions.reduce((s, q) => s + 1 / q.length, 0) / n;
// Two standard errors, and never under 0.12, so small blocks do not fail on noise.
const margin = Math.max(0.12, 2 * Math.sqrt(chance * (1 - chance) / n));
let failed = 0;
console.log(`${unit}: ${n} single-answer questions, chance ${chance.toFixed(2)}, limit ${(chance + margin).toFixed(2)}`);
for (const [name, value] of Object.entries(features)) {
  for (const [label, best] of [['most', Math.max], ['least', Math.min]]) {
    // Guess among the options with the most (or least) of the feature; ties split.
    const score = questions.reduce((s, q) => {
      const top = best(...q.map(value));
      const set = q.filter(o => value(o) === top);
      return s + set.filter(o => o.correct).length / set.length;
    }, 0) / n;
    const bad = score > chance + margin;
    if (bad) failed++;
    console.log(`  ${label.padEnd(5)} ${name.padEnd(24)} ${score.toFixed(2)}${bad ? '  FAIL' : ''}`);
  }
}
console.log(failed ? `${failed} form cue(s) above the limit` : 'form ok');
process.exit(failed ? 1 : 0);

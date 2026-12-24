// Can the correct option be guessed from its form? For each strategy ("pick an
// option with a reason clause", "pick the longest", ...) print the share of
// single-answer questions it gets right, against chance.
// Usage: node tools/form-cues.mjs <course>/chNN [file.yaml ...]
// Then, for wording that only one option has (or only one lacks), print how often
// that odd option is the correct one, against chance.
// Exit code 1 when a strategy beats chance by more than the margin, or an odd
// option is a clear giveaway (limits at SOLE_* below). Failing cues list the
// questions behind them as file:cardId.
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
    const q = card.options.map(o => ({ text: String(o.text), correct: !!o.correct }));
    q.id = `${file}:${card.id ?? '?'}`;
    questions.push(q);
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

// Sole-option measures. "two-part 'and'" counts any "and", lists included.
const soleFeatures = {
  "'not' / n't": /\bnot\b|\bcannot\b|n['’]t\b/i,
  'no/never/nothing/none': /\b(no|never|nothing|none|nobody)\b/i,
  'open question': /\b(open|depends?|depending|disputed?|debated?|unsettled|undecided|unresolved|contested)\b/i,
  'separate matter': /\b(separate|different|distinct|another|further) (\w+ )?(matters?|questions?|issues?)\b|\bseparately\b/i,
  "two-part 'and'": /\band\b/i,
};
// A sole cue fails only if all of these hold, so ordinary noise on a level of
// 40 to 150 questions passes. At least SOLE_MIN questions have exactly one such
// option. The binomial probability of a result this extreme by chance is under
// SOLE_P (about 1 false alarm per 100 measures). And the rate is either at least
// SOLE_HIGH above chance (pick it) or at most SOLE_LOW times chance (drop it).
// With chance 0.25 the second case needs 0 of 17 or more, or 1 of 27.
const SOLE_MIN = 8, SOLE_P = 0.01, SOLE_HIGH = 0.2, SOLE_LOW = 1 / 3;

// P(X >= k) if up, else P(X <= k), for X binomial(m, p).
function tail(k, m, p, up) {
  let term = (1 - p) ** m, sum = 0;
  for (let i = 0; i <= m; i++) {
    if (up ? i >= k : i <= k) sum += term;
    term *= ((m - i) / (i + 1)) * (p / (1 - p));
  }
  return sum;
}

const listIds = ids => console.log(`        ${ids.join(' ')}`);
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
    // The questions where this guess does better than a blind one.
    if (bad) listIds(questions.filter(q => {
      const top = best(...q.map(value));
      const set = q.filter(o => value(o) === top);
      return set.length < q.length && set.some(o => o.correct);
    }).map(q => q.id));
  }
}
console.log('  only one option has / lacks it: how often it is the correct one');
for (const [name, re] of Object.entries(soleFeatures)) {
  for (const [label, wanted] of [['has', true], ['lacks', false]]) {
    // With two options "lacks" repeats "has", so it needs three or more.
    const odd = questions.flatMap(q => {
      if (!wanted && q.length < 3) return [];
      const set = q.filter(o => re.test(o.text) === wanted);
      return set.length === 1 ? [{ q, hit: set[0].correct }] : [];
    });
    const m = odd.length;
    const head = `  ${label.padEnd(5)} ${name.padEnd(24)}`;
    if (!m) { console.log(`${head} -     (0 questions)`); continue; }
    const k = odd.filter(x => x.hit).length;
    const p = odd.reduce((s, x) => s + 1 / x.q.length, 0) / m;
    const rate = k / m;
    const high = rate >= p + SOLE_HIGH && tail(k, m, p, true) < SOLE_P;
    const low = rate <= p * SOLE_LOW && tail(k, m, p, false) < SOLE_P;
    const bad = m >= SOLE_MIN && (high || low);
    if (bad) failed++;
    console.log(`${head} ${rate.toFixed(2)}  (${k}/${m}, chance ${p.toFixed(2)})${bad ? '  FAIL' : ''}`);
    if (bad) listIds(odd.filter(x => x.hit === high).map(x => x.q.id));
  }
}
console.log(failed ? `${failed} form cue(s) above the limit` : 'form ok');
process.exit(failed ? 1 : 0);

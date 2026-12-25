#!/usr/bin/env node
// Checks the course catalog, then each course and every lesson file:
//   - YAML parses, required fields exist, ids are unique
//   - question cards are well-formed (mcq has a correct option, build answers
//     use only available tiles, numeric answers are numbers, ...)
//   - every piece of math ($...$, $$...$$, tiles, prefixes) renders in KaTeX
//
// Usage: node tools/validate.mjs            all courses in courses/catalog.yaml
//        node tools/validate.mjs <course>   one course (exit code 1 on any error)
//        node tools/validate.mjs <course> <path part>   also list style warnings for matching lessons
//
// Style checks (guessable options, unnamed "some scholars") are listed for lessons with
// uncommitted changes or matching <path part>; the other lessons only add to a count.

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expandLesson, ownParts } from '../js/content.js';
import { SPRITES, BANNERS } from '../js/pixel.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const yaml = require(join(root, 'vendor/js-yaml.min.js'));
const katex = require(join(root, 'vendor/katex/katex.min.js'));

// KaTeX warns about symbols without font metrics (e.g. ᛖ); the browser renders them fine.
const consoleWarn = console.warn;
console.warn = (...args) => {
  if (!String(args[0]).startsWith('No character metrics')) consoleWarn(...args);
};

let introLevel = false; // the course's first level (the intro) may use more images
const errors = [];
const warnings = [];
let cid = ''; // course being checked: messages start with its folder
const err = (where, msg) => errors.push(`${cid}${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${cid}${where}: ${msg}`);

const MATH = /\$\$([\s\S]+?)\$\$|\$((?:\\\$|[^$\n])+?)\$/g;
function checkTex(where, src, display = false) {
  try { katex.renderToString(String(src), { displayMode: display, throwOnError: true, strict: false }); }
  catch (e) { err(where, `KaTeX: ${e.message.split('\n')[0]}  in  ${String(src).slice(0, 80)}`); }
}
function checkText(where, text) {
  if (text == null) return;
  const s = String(text);
  for (const m of s.matchAll(MATH)) checkTex(where, m[1] ?? m[2], m[1] !== undefined);
  const stripped = s.replace(MATH, '');
  if ((stripped.match(/(?<!\\)\$/g) ?? []).length) err(where, 'unbalanced $ in text');
}

// Self-contained check: review shows a question alone, weeks later.
// Widget guardrails. A widget must not draw things the card has to apologise for:
// hide them with a config option (or add one), never write "ignore the ...".
const IGNORE_VISUAL = /\b(ignore|disregard|never mind|do not worry about|don't worry about)\b[^.\n]{0,70}\b(arrows?|lines?|curves?|dots?|points?|sliders?|buttons?|panels?|readouts?|numbers?|colou?rs?|labels?|parts? of the (widget|figure|picture))\b/i;
const widgetSrc = (() => {
  const idx = readFileSync(join(root, 'js/widgets/index.js'), 'utf8');
  const out = {};
  for (const m of idx.matchAll(/^\s*'?([\w-]+)'?:\s*\['([\w-]+)',\s*'(\w+)'\],\s*$/gm)) {
    const file = join(root, 'js/widgets', m[2] + '.js');
    if (!existsSync(file)) err('js/widgets/index.js', `widget "${m[1]}": file ${m[2]}.js not found`);
    else out[m[1]] = readFileSync(file, 'utf8');
  }
  // Ad blockers block tracker-looking URLs; a blocked widget file must never be one we name that way.
  const BLOCKED = /^(hit-?counters?|.*-?(tracker|trackers|tracking|analytics|beacon|pageview|telemetry)|metrics?|stats?|collect|adverts?|ads?|ad-.*|.*-ads?|popups?|sponsors?)$/;
  for (const f of readdirSync(join(root, 'js/widgets'))) if (BLOCKED.test(f.replace(/\.js$/, ''))) err('js/widgets/' + f, 'file name looks like a tracker or ad: content blockers (Arc, Dia, uBlock) block it; rename the file');
  return out;
})();
const BACKREF = /\b(previous|last) (card|step|lesson|question)|\bin the (last|previous) lesson|\bas (shown|seen) above/i;

// Style: the correct option must not stand out by length, and views need a named holder.
const visible = s => String(s ?? '').replace(MATH, 'MMMM').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
const VAGUE = /\b(?:(?:some|many|most|several|certain)\s+(?:\w+\s+)?(?:scholars|critics|philosophers|thinkers|scientists|historians|researchers|theologians|researches)|(?:critics|scholars|researchers|experts|studies|research)\s+(?:say|says|argue|argues|claim|claims|show|shows|suggest|suggests)|according to (?:some|many) )/i;
const NAMED = /\([^)]*\b[A-Z][a-z]+|\b(?:such as|including|among them|like|for example|for instance)\s+(?:the\s+)?[A-Z]/;
const gitChanged = (() => {
  try {
    const out = execFileSync('git', ['status', '--porcelain', '-z', '--untracked-files=all', '--', 'courses'], { cwd: root, encoding: 'utf8' });
    return new Set(out.split('\0').map(l => l.slice(3)));
  } catch { return new Set(); }
})();
const backlog = {}; // course -> counts in lessons not listed

function checkStyle(file, lesson) {
  const found = [];
  let asked = 0, longest = 0, shortest = 0, standsOut = 0, vague = 0;
  for (const c of lesson.cards ?? []) {
    const w = `${file} card ${c.id}`;
    const opts = c.options ?? [];
    const right = opts.filter(o => o.correct);
    if (right.length === 1 && opts.length > 1) {
      const r = visible(right[0].text).length;
      const others = opts.filter(o => !o.correct).map(o => visible(o.text).length);
      const max = Math.max(...others), min = Math.min(...others);
      if (Math.max(r, max) > 40) { // short options (names, numbers) carry no length cue
        asked++;
        if (r > max) longest++;
        if (r < min) shortest++;
        if (r > 1.3 * max && r - max > 15) { standsOut++; found.push([w, `correct option stands out by length (${r} characters, longest wrong one ${max}): move reasons to the explanation, give wrong options their own`]); }
      }
    }
    const texts = [c.body, c.prompt, c.explanation, c.hint, ...opts.flatMap(o => [o.correct ? o.text : null, o.feedback])];
    for (const t of texts.filter(Boolean)) {
      for (const sentence of String(t).split(/(?<=[.?!])\s+/)) {
        const m = sentence.match(VAGUE);
        if (m && !NAMED.test(sentence)) { vague++; found.push([w, `unnamed attribution "${m[0].trim()}": name who (web-checked) or state the argument directly`]); }
      }
    }
  }
  if (asked >= 5 && longest * 2 > asked) found.push([file, `correct option is the longest in ${longest} of ${asked} questions (aim near chance, under half)`]);
  if (asked >= 5 && shortest * 2 > asked) found.push([file, `correct option is the shortest in ${shortest} of ${asked} questions (aim near chance, under half)`]);
  const path = `courses/${cid}${file}`;
  if (gitChanged.has(path) || (styleFilter && path.includes(styleFilter))) found.forEach(([w, msg]) => warn(w, msg));
  else if (standsOut || vague) {
    const b = backlog[cid] ??= { standsOut: 0, vague: 0 };
    b.standsOut += standsOut; b.vague += vague;
  }
}

const KINDS = ['concept', 'intuition', 'guided', 'traps', 'map', 'review', 'challenge', 'exam'];
const catalog = yaml.load(readFileSync(join(root, 'courses/catalog.yaml'), 'utf8'));
const only = process.argv[2];
const styleFilter = process.argv[3];
if (only && !catalog.courses?.some(c => c.id === only)) { console.log(`ERROR no course "${only}" in courses/catalog.yaml`); process.exit(1); }
let built = 0, cardsTotal = 0;
const courseIds = new Set();
for (const c of catalog.courses ?? []) {
  if (!c.id || !c.title) err('catalog.yaml', 'each course needs id and title');
  if (!/^[a-z0-9-]+$/.test(c.id ?? '')) err('catalog.yaml', `course id "${c.id}": lowercase letters, digits and - only`);
  if (courseIds.has(c.id)) err('catalog.yaml', `duplicate course id "${c.id}"`);
  courseIds.add(c.id);
  checkText(`catalog.yaml ${c.id}`, c.blurb);
  if (c.mascot && !SPRITES[c.mascot]) err('catalog.yaml', `${c.id}: mascot "${c.mascot}" is not a sprite in js/pixel.js`);
  if (c.banner && !BANNERS[c.banner]) err('catalog.yaml', `${c.id}: banner "${c.banner}" is not a scene in js/pixel.js`);
  if (c.status === 'planned' || (only && c.id !== only)) continue;
  if (!existsSync(join(root, 'courses', c.id, 'course.yaml'))) { err('catalog.yaml', `courses/${c.id}/course.yaml not found`); continue; }
  cid = `${c.id}/`;
  checkCourse(yaml.load(readFileSync(join(root, 'courses', c.id, 'course.yaml'), 'utf8')), join(root, 'courses', c.id));
  cid = '';
}

// Every registered widget needs docs/widgets/<name>.md and a line in docs/widgets/README.md;
// LESSON_FORMAT.md must not grow widget sections again (it is read in pieces, widgets live in docs/widgets/).
{
  const reg = readFileSync(join(root, 'js/widgets/index.js'), 'utf8');
  const names = [...reg.slice(reg.indexOf('const WIDGETS'), reg.indexOf('\n};', reg.indexOf('const WIDGETS'))).matchAll(/^\s*'?([a-zA-Z0-9-]+)'?\s*[:,]/gm)].map(m => m[1]);
  const idx = existsSync(join(root, 'docs/widgets/README.md')) ? readFileSync(join(root, 'docs/widgets/README.md'), 'utf8') : '';
  for (const n of names) {
    if (!existsSync(join(root, 'docs/widgets', n + '.md'))) err('docs/widgets', `widget "${n}" has no docs/widgets/${n}.md`);
    if (!idx.includes('`' + n + '`')) err('docs/widgets/README.md', `widget "${n}" missing from the index`);
  }
  if (/^#### `/m.test(readFileSync(join(root, 'docs/LESSON_FORMAT.md'), 'utf8'))) err('docs/LESSON_FORMAT.md', 'widget sections belong in docs/widgets/<name>.md');
}

// STATUS.md must keep one header and one short Current block; the history lives in STATUS.log.md.
// (agents' scripts corrupted these files before)
function checkStatus(dir) {
  const f = join(dir, 'STATUS.md');
  if (!existsSync(f)) { err('STATUS.md', 'missing'); return; }
  const lines = readFileSync(f, 'utf8').split('\n');
  const at = re => lines.flatMap((l, i) => (re.test(l) ? [i] : []));
  const [title, cur] = [at(/^# Status\s*$/), at(/^## Current\b/)];
  if (title.length !== 1) err('STATUS.md', `needs exactly one "# Status" header (found ${title.length})`);
  if (cur.length !== 1) err('STATUS.md', `needs exactly one "## Current" block (found ${cur.length})`);
  if (at(/^## Log\s*$/).length) err('STATUS.md', 'the Log moved to STATUS.log.md; keep only the Current block here');
  if (title.length === 1 && cur.length === 1) {
    if (title[0] > cur[0]) err('STATUS.md', 'order must be "# Status", "## Current"');
    else if (lines.length - cur[0] > 45) warn('STATUS.md', `Current block is ${lines.length - cur[0]} lines (keep it under ~40)`);
  }
  if (at(/^<{7}|^={7}$|^>{7}/).length) err('STATUS.md', 'merge-conflict markers');
  // Courses with the mandatory web-check rule: Verified must not rely on memory.
  const cmd = join(dir, 'CLAUDE.md');
  if (existsSync(cmd) && /Web check is mandatory/.test(readFileSync(cmd, 'utf8'))) {
    const vf = join(dir, 'VERIFIED.md');
    if (!existsSync(vf)) err('VERIFIED.md', 'missing (course has the web-check rule)');
    else if (at(/^- \*\*Verified\b/).length) warn('STATUS.md', 'Verified lines belong in VERIFIED.md, not STATUS.md');
    const vl = existsSync(vf) ? readFileSync(vf, 'utf8').split('\n') : [];
    for (const i of vl.flatMap((l, j) => (/^- /.test(l) ? [j] : []))) {
      const hits = new Set((vl[i].match(/UNVERIFIED|\bmemory\b|standard knowledge|\(standard\)|, standard\b|not re-fetched|typical values?\b(?![^;.]*web:)/gi) ?? []).map(s => s.toLowerCase()));
      if (hits.size) warn('VERIFIED.md', `line ${i + 1} has items not web-checked (${[...hits].join(', ')}); check them by web and mark "web: <source>" (course CLAUDE.md, Web check)`);
    }
  }
  // Any course: VERIFIED.md lines that use web sources follow WEB_SEARCH.md items 9 and 10
  // (lines dated after 2026-11-24, or marked 'strength tags').
  const vfAny = join(dir, 'VERIFIED.md');
  if (existsSync(vfAny)) {
    const vl = readFileSync(vfAny, 'utf8').split('\n');
    vl.forEach((line, i) => {
      if (!/^- /.test(line)) return;
      const dm = line.match(/\b(20\d\d-\d\d-\d\d)\b/);
      if (dm && (dm[1] > '2026-11-24' || /strength tags?/i.test(line)) && /web:|Recheck/i.test(line)) {
        if (!/\bread\b|snippet only|wikipedia only/i.test(line)) warn('VERIFIED.md', `line ${i + 1} has no strength tags (read, snippet only, wikipedia only; docs/WEB_SEARCH.md item 9)`);
        if (/NOT CONFIRMED/.test(line) && !/candidates:/i.test(line)) warn('VERIFIED.md', `line ${i + 1} has NOT CONFIRMED items but no "candidates:" links (docs/WEB_SEARCH.md item 10)`);
      }
    });
  }
  const g =join(dir, 'STATUS.log.md');
  if (!existsSync(g)) { err('STATUS.log.md', 'missing'); return; }
  const gl = readFileSync(g, 'utf8').split('\n');
  const n = gl.filter(l => /^# Status log\s*$/.test(l)).length;
  if (n !== 1) err('STATUS.log.md', `needs exactly one "# Status log" header (found ${n})`);
  if (gl.some(l => /^<{7}|^={7}$|^>{7}/.test(l))) err('STATUS.log.md', 'merge-conflict markers');
}

function checkCourse(course, dir) {
  checkStatus(dir);
const lessonIds = new Set();
const registered = new Set();
for (const level of course.levels ?? []) for (const m of level.lessons ?? []) if (m.file) registered.add(m.file);
for (const d of readdirSync(dir, { withFileTypes: true })) {
  if (!d.isDirectory() || !/^(ch\d+|exams)$/.test(d.name)) continue;
  for (const f of readdirSync(join(dir, d.name))) {
    if (f.endsWith('.yaml') && !registered.has(`${d.name}/${f}`)) err(`${d.name}/${f}`, 'lesson file is not registered: add `file:` to its node in course.yaml');
  }
}
for (const level of course.levels ?? []) {
  const lw = `course.yaml level ${level.id}`;
  if (!level.id || !level.title || (level.number == null && !level.eyebrow)) err(lw, 'needs id, title and number (or eyebrow)');
  checkText(lw, level.blurb);
  for (const meta of level.lessons ?? []) {
    const w = `course.yaml lesson ${meta.id}`;
    if (!meta.id || !meta.title) err(w, 'needs id and title');
    if (lessonIds.has(meta.id)) err(w, 'duplicate lesson id');
    lessonIds.add(meta.id);
    if (!KINDS.includes(meta.kind)) err(w, `kind must be one of ${KINDS.join(', ')}`);
    checkText(w, meta.title);
    checkText(w, meta.summary);
    if (meta.kind === 'review' && meta.file) err(w, 'a level review is automatic: it takes no file');
    if (!meta.file) continue;
    const path = join(dir, meta.file);
    if (!existsSync(path)) { err(w, `file not found: ${meta.file}`); continue; }
    built++;
    let lesson;
    try { lesson = yaml.load(readFileSync(path, 'utf8')); }
    catch (e) { err(meta.file, `YAML: ${e.message.split('\n')[0]}`); continue; }
    if (lesson.id !== meta.id) err(meta.file, `id "${lesson.id}" does not match course.yaml id "${meta.id}"`);
    if (lesson.kind === 'map') checkMap(meta.file, lesson);
    if (lesson.own != null) checkOwn(meta.file, lesson);
    introLevel = level === course.levels[0];
    checkLesson(meta.file, expandLesson(lesson));
    checkStyle(meta.file, expandLesson(lesson));
    checkImages(meta.file, lesson, dir);
  }
}
}

// Card images (docs/IMAGES.md): file present and light, alt + caption + credit (+ link unless our own),
// at most 6 per lesson (8 in the intro level), and a ledger entry for every file.
function checkImages(file, lesson, dir) {
  const MAX = introLevel ? 8 : 6; // 4 is the norm; up to 6 for people-heavy lessons (docs/IMAGES.md)
  const ledgerPath = join(dir, 'img/credits.yaml');
  const ledger = existsSync(ledgerPath) ? (yaml.load(readFileSync(ledgerPath, 'utf8')) ?? {}) : {};
  let count = 0;
  for (const c of lesson.cards ?? []) {
    for (const im of [c.image].flat().filter(Boolean)) {
      count++;
      const w = `${file} card ${c.id} image`;
      if (!im.src) { err(w, 'needs src'); continue; }
      const path = join(dir, im.src);
      if (!existsSync(path)) err(w, `file not found: ${im.src}`);
      else {
        const kb = statSync(path).size / 1024;
        if (kb > 400) err(w, `${im.src} is ${Math.round(kb)} KB (max 400; fetch-image resizes)`);
        else if (kb > 200) warn(w, `${im.src} is ${Math.round(kb)} KB (aim for under 150)`);
        if (!im.src.startsWith('img/')) warn(w, 'images live in courses/<id>/img/');
        if (!ledger[im.src.replace(/^img\//, '')]) err(w, `${im.src} has no entry in img/credits.yaml (use tools/fetch-image.mjs, or add the entry for your own drawing)`);
      }
      if (!im.alt || im.alt.length < 8) err(w, 'needs alt text (what the picture shows, for screen readers)');
      if (!im.caption) err(w, 'needs a caption (one sentence that teaches something)');
      else if (im.caption.length > 260) warn(w, `caption is ${im.caption.length} characters; keep it to one or two short sentences`);
      checkText(w, im.caption);
      const own = /^Gibernoot Academy/.test(im.credit ?? '');
      if (!im.credit) err(w, 'needs credit (author, license; "Gibernoot Academy" for our own drawing)');
      if (!own && im.credit && !/^https?:\/\//.test(im.link ?? '')) err(w, 'needs link (the source page of the file)');
      if (im.place && !['top', 'bottom'].includes(im.place)) err(w, 'place must be top or bottom');
      if (BACKREF.test(`${im.caption} ${im.alt}`)) warn(w, 'caption refers to a previous card; keep it self-contained');
    }
  }
  if (count > MAX) warn(file, `${count} images; at most ${MAX} per lesson${introLevel ? '' : ' (the intro level may use 8)'}`);
}

function checkMap(file, m) {
  if (!m.name) err(file, 'map needs name (used in review prompts)');
  if (!Array.isArray(m.nodes) || !m.nodes.length) return err(file, 'map needs nodes');
  const ids = new Set();
  const cells = new Set();
  for (const n of m.nodes) {
    const w = `${file} node ${n.id}`;
    if (!n.id || ids.has(n.id)) err(w, 'node needs a unique id');
    ids.add(n.id);
    if (!n.title || !n.body) err(w, 'node needs title and body');
    if (!(n.row >= 1 && n.col >= 1)) err(w, 'node needs row and col (1-based)');
    if (n.col + (n.span ?? 1) - 1 > (m.cols ?? 3)) err(w, 'node sticks out of the grid (col + span > cols)');
    for (let c = n.col; c < n.col + (n.span ?? 1); c++) {
      if (cells.has(`${n.row},${c}`)) err(w, `overlaps another node at row ${n.row}, col ${c}`);
      cells.add(`${n.row},${c}`);
    }
    if ((n.decoys ?? []).length < 2) warn(w, 'give at least 2 decoys');
  }
  for (const e of m.edges ?? []) {
    const [a, b] = Array.isArray(e) ? e : [e.from, e.to];
    if (!ids.has(a) || !ids.has(b)) err(file, `edge ${a} -> ${b} names an unknown node`);
    if (e.label !== undefined) {
      if (typeof e.label !== 'string') err(file, `edge ${a} -> ${b}: label must be a string`);
      else if (e.label.length > 18) warn(file, `edge ${a} -> ${b}: label "${e.label}" is long for a phone (keep it to 1–3 words)`);
    }
  }
}

// `own:` (the "what you now own" summary): {{ }} balanced and not nested,
// 3–6 distinct blanks (2 at the least), and a closing text card to show it on.
function checkOwn(file, lesson) {
  const w = `${file} own`;
  if (typeof lesson.own !== 'string') return err(w, 'own must be a Markdown string (use a | block)');
  if (!['concept', 'intuition'].includes(lesson.kind) && !(lesson.kind === 'guided' && lesson.proof === true)) warn(w, 'own: is meant for concept and intuition lessons and for guided proofs (proof: true); a guided problem has no summary');
  checkText(w, lesson.own);
  const { parts, errors } = ownParts(lesson.own);
  for (const e of errors) err(w, e);
  const blanks = parts.filter(p => p.key);
  for (const b of blanks) {
    if (!b.blank) err(w, 'empty {{ }}');
    checkText(`${w} blank`, b.blank);
  }
  const n = new Set(blanks.map(b => b.key)).size;
  if (n < 2) err(w, `needs at least 2 distinct {{ }} blanks (has ${n})`);
  else if (n < 3 || n > 6) warn(w, `${n} blanks; aim for 3–6`);
  if (/\bthe book\b|\b(?:section|Section) [A-E]\.\d|\([A-E]\.\d+\)/.test(lesson.own)) warn(w, 'mentions "the book" or a section label (e.g. C.3); summaries are self-contained');
  const mathBullets = lesson.own.split(/\n(?=- )/).filter(b => b.includes('$') && /[=\\]/.test(b));
  const shown = mathBullets.filter(b => b.includes('$$')).length;
  if (mathBullets.length >= 3 && shown * 3 < mathBullets.length) warn(w, `only ${shown} of ${mathBullets.length} bullets with math display a $$…$$ formula; restate each bullet's main formula on its own line`);
  if (lesson.cards?.at(-1)?.type !== 'text') err(w, 'the last card must be a text card: it shows the summary (its body, if any, follows as the teaser)');
}

function checkLesson(file, lesson) {
  const ids = new Set();
  if (!Array.isArray(lesson.cards) || !lesson.cards.length) return err(file, 'no cards');
  if (lesson.kind !== 'exam') {
    const max = lesson.kind === 'challenge' ? 32 : 25, n = lesson.cards.length;
    if (n > max) warn(file, `${n} cards; ${lesson.kind === 'challenge' ? 'challenges' : 'lessons'} stay at ${max} or fewer: split it (CLAUDE.md, Lesson length)`);
  }
  lesson.cards.forEach((c, n) => {
    cardsTotal++;
    const w = `${file} card ${n + 1}${c.id ? ` (${c.id})` : ''}`;
    if (!c.id) err(w, 'every card needs an id (review keys depend on it)');
    else if (ids.has(c.id)) err(w, 'duplicate card id');
    ids.add(c.id);
    for (const f of ['title', 'body', 'prompt', 'explanation', 'hint', 'label', 'unit']) checkText(w, c[f]);
    if (c.shuffle === false) warn(w, 'shuffle: false is ignored; options and tiles are always shuffled, so delete it and word them to read in any order');
    if (['mcq', 'numeric', 'build', 'order', 'mapstep'].includes(c.type) && c.review !== false) {
      const texts = [c.prompt, c.hint, ...(c.options ?? []).map(o => o.feedback), ...(c.wrong ?? []).map(x => x.feedback)];
      if (texts.some(t => t && BACKREF.test(t))) warn(w, 'refers to a previous card/lesson, but review shows it alone; restate the fact instead');
    }
    switch (c.type) {
      case 'text':
        if (!c.body) err(w, 'text card needs body');
        break;
      case 'mapview':
        break;
      case 'widget':
        if (!c.widget) err(w, 'widget card needs widget');
        else if (!widgetSrc[c.widget]) err(w, `unknown widget "${c.widget}" (not in js/widgets/index.js)`);
        else {
          // a config key that the widget's source never mentions is silently ignored: a typo or a missing option
          for (const key of Object.keys(c.config ?? {})) {
            if (!new RegExp(`\\b${key}\\b`).test(widgetSrc[c.widget])) warn(w, `config key "${key}" is not used by widget ${c.widget} (typo, or the widget needs this option: add it, never tell the reader to ignore what it draws)`);
          }
          for (const nb of [lesson.cards[n - 1], c, lesson.cards[n + 1]]) {
            const t = nb && [nb.title, nb.body, nb.prompt, nb.hint].filter(Boolean).join(' ');
            if (t && IGNORE_VISUAL.test(t)) warn(w, 'the text around this widget tells the reader to ignore part of it: hide that part with a config option (add one to the widget if needed) instead');
          }
        }
        break;
      case 'mcq':
      case 'mapstep': {
        if (!c.prompt) err(w, 'needs prompt');
        if (!Array.isArray(c.options) || c.options.length < 2) { err(w, 'needs >= 2 options'); break; }
        const correct = c.options.filter(o => o.correct).length;
        if (!correct) err(w, 'no option marked correct: true');
        if (correct > 1 && !c.multiple) err(w, 'several correct options but multiple: true not set');
        c.options.forEach((o, k) => {
          if (typeof o.text !== 'string') err(w, `option ${k + 1} text must be a string (quote it)`);
          checkText(`${w} option ${k + 1}`, o.text);
          checkText(`${w} option ${k + 1} feedback`, o.feedback);
          if (!o.correct && !o.feedback) warn(w, `wrong option ${k + 1} has no feedback (misconception explanation)`);
        });
        if (!c.explanation) warn(w, 'no explanation');
        break;
      }
      case 'numeric':
        if (!c.prompt) err(w, 'needs prompt');
        if (typeof c.answer !== 'number') err(w, 'answer must be a number');
        for (const x of c.wrong ?? []) {
          if (typeof x.value !== 'number') err(w, 'wrong[].value must be a number');
          checkText(w, x.feedback);
        }
        if (!c.explanation) warn(w, 'no explanation');
        break;
      case 'build': {
        if (!c.prompt) err(w, 'needs prompt');
        if (!Array.isArray(c.tiles) || !c.tiles.length) { err(w, 'needs tiles'); break; }
        c.tiles.forEach(t => checkTex(`${w} tile`, t));
        if (c.prefix) checkTex(`${w} prefix`, c.prefix);
        if (c.suffix) checkTex(`${w} suffix`, c.suffix);
        const norm = s => String(s).replace(/\s+/g, '');
        const fits = seq => {
          const pool = c.tiles.map(norm);
          return seq.every(t => { const i = pool.indexOf(norm(t)); if (i < 0) return false; pool.splice(i, 1); return true; });
        };
        if (!Array.isArray(c.answers) || !c.answers.length) err(w, 'needs answers (list of tile sequences)');
        for (const a of c.answers ?? []) if (!fits(a)) err(w, `answer uses tiles not in tiles[]: ${a.join(' ')}`);
        for (const x of c.wrong ?? []) {
          if (!fits(x.answer)) err(w, `wrong answer uses tiles not in tiles[]: ${x.answer.join(' ')}`);
          checkText(w, x.feedback);
        }
        if (!c.explanation) warn(w, 'no explanation');
        break;
      }
      case 'order':
        if (!c.prompt) err(w, 'needs prompt');
        if (!Array.isArray(c.steps) || c.steps.length < 2) err(w, 'needs >= 2 steps');
        (c.steps ?? []).forEach((s, k) => checkText(`${w} step ${k + 1}`, s));
        if (new Set(c.steps ?? []).size !== (c.steps ?? []).length) err(w, 'steps must be distinct');
        break;
      default:
        err(w, `unknown type "${c.type}"`);
    }
  });
}

for (const [c, b] of Object.entries(backlog)) console.log(`note  ${c} older lessons: ${b.standsOut} questions with a standout correct option, ${b.vague} unnamed attributions (list: node tools/validate.mjs ${c.slice(0, -1)} <path part>)`);
for (const w of warnings) console.log(`warn  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`\n${built} built lessons, ${cardsTotal} cards, ${errors.length} errors, ${warnings.length} warnings.`);
process.exit(errors.length ? 1 : 0);

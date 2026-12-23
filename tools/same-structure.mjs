// After a rewrite of wording: card ids, types, numeric answers, option count, correct positions,
// `own:` blanks and map node ids must match the last commit.
// node tools/same-structure.mjs courses/<id>/chNN
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

const yaml = createRequire(import.meta.url)('../vendor/js-yaml.min.js');
const dir = process.argv[2]?.replace(/\/$/, '');
if (!dir) { console.error('usage: node tools/same-structure.mjs courses/<id>/chNN'); process.exit(2); }
const sig = text => {
  const l = yaml.load(text);
  return JSON.stringify([l.id, (l.own?.match(/\{\{/g) ?? []).length,
    (l.cards ?? []).map(c => [c.id, c.type, c.answer, (c.options ?? []).map(o => !!o.correct)]), l.nodes?.map(n => n.id)]);
};
let bad = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.yaml'))) {
  const path = `${dir}/${f}`;
  const old = execFileSync('git', ['show', `HEAD:${path}`], { encoding: 'utf8' });
  if (sig(old) !== sig(readFileSync(path, 'utf8'))) { bad++; console.log('CHANGED STRUCTURE', path); }
}
console.log(bad ? 'FAIL' : 'structure ok');
process.exit(bad ? 1 : 0);

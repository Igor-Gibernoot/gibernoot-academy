// Exam check (docs/EXAMS.md, "Audit"). usage: node tools/exam-check.mjs <course>/exams/<file>.yaml
// 1. Leaks: a later card printing an earlier numeric answer (a heuristic; read each hit).
// 2. Headless run at phone and desktop width: answer every card from the key (score
//    must be full), review each question, exit; then a second run that times out.
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright-core');
const yaml = createRequire(import.meta.url)(`${repo}/vendor/js-yaml.min.js`);
const file = process.argv[2];
const course = file.split('/')[0];
const d = yaml.load(readFileSync(`${repo}/courses/${file}`, 'utf8'));

const seen = [];
for (const c of d.cards) {
  const nums = (String(c.prompt ?? c.body ?? '').match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  for (const s of seen) {
    const hit = nums.find(n => Math.abs(n - s.a) <= Math.max(0.006 * Math.abs(s.a), 1e-9));
    if (hit !== undefined && !(Number.isInteger(s.a) && Math.abs(s.a) < 13)) console.log(`leak? ${c.id} shows ${hit}, the answer of ${s.id}`);
  }
  if (c.type === 'numeric' && typeof c.answer === 'number') seen.push({ id: c.id, a: c.answer });
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.yaml': 'text/yaml', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(repo, p);
  if (!f.startsWith(repo) || !existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[extname(f)] ?? 'application/octet-stream' });
  res.end(readFileSync(f));
}).listen(0);
const port = server.address().port;
const exe = [process.env.CHROME,
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => p && existsSync(p));
const b = await chromium.launch({ executablePath: exe });
for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 860 }]) {
  const p = await b.newPage({ viewport: vp });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', x => x.accept());
  await p.goto(`http://localhost:${port}/#/${course}/lesson/${d.id}`); await p.waitForTimeout(800);
  const primary = () => p.click('.player-foot .btn.primary');
  const wide = [];
  const look = async tag => { const bad = await p.evaluate(() => [...document.querySelectorAll('.katex-display')].filter(k => k.offsetParent && k.scrollWidth > k.clientWidth + 1).length + (document.documentElement.scrollWidth > innerWidth ? 1 : 0)); if (bad) wide.push(tag); };
  await look('intro'); await primary();
  for (const c of d.cards) {
    await p.waitForTimeout(120); await look(c.id);
    if (c.type === 'numeric') await p.fill('.numeric-row input', String(c.answer));
    if (c.type === 'mcq') {
      const texts = await p.evaluate(async t => { const { mdInline } = await import('/js/render.js'); return t.map(x => { const e = document.createElement('span'); e.innerHTML = mdInline(x); return e.textContent; }); }, c.options.filter(o => o.correct).map(o => o.text));
      const got = await p.$$eval('.option .opt-text', els => els.map(e => e.textContent));
      for (const t of texts) { const k = got.indexOf(t); if (k < 0) throw new Error('option not found ' + c.id); await p.locator('.option').nth(k).click(); }
    }
    if (c.type === 'build') for (const tile of c.answers[0]) {
      const want = await p.evaluate(async t => { const { md } = await import('/js/render.js'); const e = document.createElement('div'); e.innerHTML = md('$' + t + '$'); return e.querySelector('annotation').textContent; }, tile);
      const got = await p.$$eval('.tile-bank .tile', els => els.map(e => e.querySelector('annotation').textContent));
      await p.locator('.tile-bank .tile').nth(got.indexOf(want)).click();
    }
    if (c.type === 'order') for (const step of c.steps) {
      const want = await p.evaluate(async t => { const { md } = await import('/js/render.js'); const e = document.createElement('div'); e.innerHTML = md(t); return e.textContent.trim(); }, typeof step === 'string' ? step : step.text);
      const got = await p.$$eval('.order-list.pool .step', els => els.map(e => e.textContent.trim()));
      await p.locator('.order-list.pool .step').nth(got.findIndex(g => g.includes(want))).click();
    }
    await primary();
  }
  await look('submit'); await primary(); await p.waitForTimeout(300);
  console.log(vp.width, (await p.locator('.stats').innerText()).replace(/\n/g, ' '));
  await p.click('.actions .btn.primary');
  const n = d.cards.filter(c => ['mcq', 'numeric', 'build', 'order'].includes(c.type)).length;
  for (let k = 0; k < n; k++) { await p.waitForTimeout(120); await look('review ' + (k + 1)); if (await p.locator('.feedback.bad').count()) console.log('marked wrong: review', k + 1); await primary(); }
  await p.locator('.actions .btn.ghost').click(); await p.waitForTimeout(300);
  console.log('exit left the exam:', (await p.locator('.exam-results').count()) === 0);
  console.log('overflow:', wide, 'errors:', errs);
  await p.close();
}
const t = await b.newPage();
await t.clock.install();
await t.goto(`http://localhost:${port}/#/${course}/lesson/${d.id}`); await t.clock.runFor(1000);
await t.click('.player-foot .btn.primary'); await t.clock.fastForward((d.minutes ?? 60) * 60000 + 2000); await t.clock.runFor(1000);
console.log('time-up:', await t.locator('h1').innerText());
await b.close(); server.close();

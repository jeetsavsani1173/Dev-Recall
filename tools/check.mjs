// PrepStack quality gate. Usage: node tools/check.mjs
// 1. Every ready topic in the catalog has its HTML shell and data file.
// 2. Data files register correctly; section ids are unique; required fields exist.
// 3. Every code snippet with `out` is executed and must print exactly `out`.
// 4. Relative href/src links in all HTML shells resolve to files.
// 5. SEO: canonical + og:image on every page, share images exist, sitemap lists exactly the pages.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2];                       // optional: check a single topic id
const errors = [];
let ran = 0, skipped = 0;
const fail = msg => errors.push(msg);

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/catalog.js'), 'utf8'), sb);
const CAT = sb.window.DR_CATALOG;

const ids = new Set();
for (const m of CAT.modules) for (const t of m.topics) {
  if (ids.has(t.id)) fail(`catalog: duplicate topic id "${t.id}"`);
  ids.add(t.id);
  for (const k of ['id', 'name', 'mono', 'bg', 'ink', 'desc']) if (!t[k]) fail(`catalog: ${t.id || '?'} missing "${k}"`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-check-'));
const RUNNERS = {
  js: src => { const f = path.join(tmp, 'snip.cjs'); fs.writeFileSync(f, src); return execFileSync('node', [f], { encoding: 'utf8', timeout: 15000 }); },
  ts: src => {
    const f = path.join(tmp, 'snip.ts'); fs.writeFileSync(f, src);
    execFileSync('npx', ['-y', '-p', 'typescript@5', 'tsc', '--strict', '--target', 'es2022', '--module', 'commonjs', '--outDir', tmp, f], { encoding: 'utf8', timeout: 120000 });
    return execFileSync('node', [path.join(tmp, 'snip.js')], { encoding: 'utf8', timeout: 15000 });
  },
  py: src => { const f = path.join(tmp, 'snip.py'); fs.writeFileSync(f, src); return execFileSync('python3', [f], { encoding: 'utf8', timeout: 30000 }); },
  java: src => {
    const cls = (src.match(/public\s+(?:final\s+)?class\s+(\w+)/) || [])[1] || 'Main';
    const dir = fs.mkdtempSync(path.join(tmp, 'j-')); const f = path.join(dir, cls + '.java'); fs.writeFileSync(f, src);
    return execFileSync('java', [f], { encoding: 'utf8', timeout: 60000, cwd: dir });
  }
};
RUNNERS.go = src => { const dir = fs.mkdtempSync(path.join(tmp, 'g-')); const f = path.join(dir, 'main.go'); fs.writeFileSync(f, src); return execFileSync('go', ['run', f], { encoding: 'utf8', timeout: 120000, cwd: dir }); };
// SQL runs in an in-memory SQLite database; output uses sqlite3's "column" mode with headers.
RUNNERS.sql = src => execFileSync('sqlite3', ['-header', '-column', ':memory:'], { input: src, encoding: 'utf8', timeout: 15000 });
RUNNERS.javascript = RUNNERS.js; RUNNERS.typescript = RUNNERS.ts; RUNNERS.python = RUNNERS.py; RUNNERS.golang = RUNNERS.go;

for (const m of CAT.modules) for (const t of m.topics) {
  // A single topic id may be checked before it is published (ready: false).
  if (only ? only !== t.id : !t.ready) continue;
  const html = path.join(ROOT, m.id, t.id + '.html'), data = path.join(ROOT, 'data', m.id, t.id + '.js');
  if (t.ready && !fs.existsSync(html)) fail(`${t.id}: missing ${path.relative(ROOT, html)} (run node tools/shells.mjs)`);
  if (!fs.existsSync(data)) { fail(`${t.id}: missing ${path.relative(ROOT, data)}`); continue; }

  let d = null;
  try { vm.runInNewContext(fs.readFileSync(data, 'utf8'), { DR: { register: x => { d = x; } } }, { filename: data }); }
  catch (e) { fail(`${t.id}: data file throws: ${e.message}`); continue; }
  if (!d) { fail(`${t.id}: data file never calls DR.register`); continue; }
  if (d.id !== t.id) fail(`${t.id}: registered id "${d.id}" does not match catalog`);
  if (d.module !== m.id) fail(`${t.id}: module "${d.module}" should be "${m.id}"`);

  const secIds = new Set();
  for (const g of d.groups || []) for (const s of g.items || []) {
    const where = `${t.id}#${s.id}`;
    if (!s.id || secIds.has(s.id)) fail(`${where}: missing or duplicate section id`);
    secIds.add(s.id);
    if (!s.t || !s.tldr) fail(`${where}: needs "t" and "tldr"`);
    if (!['basic', 'mid', 'adv'].includes(s.level)) fail(`${where}: level must be basic|mid|adv`);
    (s.qa || []).forEach((q, i) => { if (!Array.isArray(q) || q.length !== 2 || !q[0] || !q[1]) fail(`${where}: qa[${i}] must be [question, answer]`); });
    if (s.table) s.table.rows.forEach((r, i) => { if (r.length !== s.table.head.length) fail(`${where}: table row ${i} has ${r.length} cells, header has ${s.table.head.length}`); });

    const codes = !s.code ? [] : Array.isArray(s.code) ? s.code : [s.code];
    for (const c of codes) {
      if (c.out == null) { skipped++; continue; }
      const lang = c.lang || d.lang || 'js', run = RUNNERS[lang];
      if (!run) { fail(`${where}: no runner for lang "${lang}"`); continue; }
      let got;
      try { got = run(c.src); } catch (e) { fail(`${where}${c.title ? ' [' + c.title + ']' : ''}: snippet crashed\n${(e.stderr || e.stdout || e.message).toString().slice(0, 600)}`); continue; }
      ran++;
      if (got.replace(/\s+$/, '') !== c.out.replace(/\s+$/, '')) fail(`${where}${c.title ? ' [' + c.title + ']' : ''}: output mismatch\n--- expected\n${c.out}\n--- actual\n${got.trimEnd()}`);
    }
  }
}
fs.rmSync(tmp, { recursive: true, force: true });

// Relative links in HTML shells
const htmlFiles = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'tools') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) htmlFiles.push(p);
  }
})(ROOT);
for (const f of htmlFiles) {
  const src = fs.readFileSync(f, 'utf8');
  for (const [, url] of src.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    if (/^(https?:|data:|mailto:|\/)/.test(url)) continue;
    if (!fs.existsSync(path.resolve(path.dirname(f), url))) fail(`${path.relative(ROOT, f)}: broken link "${url}"`);
  }
}

// SEO tags, share images and sitemap
const BASE = CAT.site.url, pages = new Set();
for (const f of htmlFiles) {
  const rel = path.relative(ROOT, f).split(path.sep).join('/');
  if (rel === '404.html') continue;
  const src = fs.readFileSync(f, 'utf8');
  const want = BASE + rel.replace(/(^|\/)index\.html$/, '$1');
  pages.add(want);
  const canon = (src.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
  if (canon !== want) fail(`${rel}: canonical should be ${want} (got ${canon})`);
  const img = (src.match(/<meta property="og:image" content="([^"]+)">/) || [])[1];
  if (!img || !img.startsWith(BASE)) fail(`${rel}: missing og:image`);
  else if (!fs.existsSync(path.join(ROOT, img.slice(BASE.length)))) fail(`${rel}: og:image ${img.slice(BASE.length)} not found (run node tools/og.mjs)`);
  for (const [, j] of src.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(j); } catch (e) { fail(`${rel}: invalid JSON-LD`); } }
}
const smPath = path.join(ROOT, 'sitemap.xml');
if (!fs.existsSync(smPath)) fail('sitemap.xml missing (run node tools/shells.mjs)');
else {
  const locs = new Set([...fs.readFileSync(smPath, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => x[1]));
  for (const u of pages) if (!locs.has(u)) fail(`sitemap.xml: missing ${u}`);
  for (const u of locs) if (!pages.has(u)) fail(`sitemap.xml: ${u} has no page`);
}

console.log(`Checked ${htmlFiles.length} HTML files · ran ${ran} snippets (${skipped} without output, e.g. browser-only)`);
if (errors.length) { console.error(`\n✗ ${errors.length} problem(s):\n\n` + errors.join('\n\n')); process.exit(1); }
console.log('✓ All checks passed');

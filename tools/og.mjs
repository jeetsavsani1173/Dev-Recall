// Renders the 1200×630 social share images (Open Graph / Twitter cards) to assets/og/.
// Needs Playwright with Chromium: `npm i -D playwright && npx playwright install chromium`,
// or point PW_CORE at an existing playwright-core folder. Usage: node tools/og.mjs [only-name]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/og');
const only = process.argv[2];
const require = createRequire(import.meta.url);
let pw;
for (const id of [process.env.PW_CORE, 'playwright', 'playwright-core'].filter(Boolean)) { try { pw = require(id); break; } catch (e) { /* try next */ } }
if (!pw) { console.error('Playwright not found. Install it (npm i -D playwright) or set PW_CORE=/path/to/playwright-core'); process.exit(1); }

const sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/catalog.js'), 'utf8'), sb);
const CAT = sb.window.DR_CATALOG;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const host = CAT.site.url.replace(/^https?:\/\//, '').replace(/\/$/, '');

function stats(m, t) {
  let d = null;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data', m.id, t.id + '.js'), 'utf8'), { DR: { register: x => { d = x; } } });
  const secs = d.groups.flatMap(g => g.items);
  return [`${secs.length} sections`, `${secs.reduce((a, s) => a + (s.qa || []).length, 0)} interview questions`, '15-min revision'];
}

function card({ accent, kicker, title, desc, chips, badge }) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;overflow:hidden;font-family:Inter,-apple-system,"SF Pro Display","Segoe UI",Helvetica,Arial,sans-serif;color:#fff;
    background:radial-gradient(900px 500px at 105% -10%, ${accent}55, transparent 60%),radial-gradient(700px 420px at -10% 120%, #6366f155, transparent 60%),#0b1020}
  .wrap{position:absolute;inset:0;padding:64px 72px;display:flex;flex-direction:column}
  .brand{display:flex;align-items:center;gap:16px;font-size:30px;font-weight:800;letter-spacing:-.02em}
  .logo{width:58px;height:58px;border-radius:17px;background:linear-gradient(135deg,#0ea5e9,#6366f1,#d946ef);display:grid;place-items:center;font:800 22px ui-monospace,Menlo,monospace}
  .kicker{margin-top:56px;display:inline-flex;align-self:flex-start;align-items:center;gap:10px;padding:9px 18px;border-radius:999px;background:${accent}33;border:1.5px solid ${accent}99;font-size:24px;font-weight:700;color:#fff}
  .row{display:flex;align-items:center;gap:28px;margin-top:22px}
  .badge{flex:none;width:112px;height:112px;border-radius:28px;display:grid;place-items:center;font:800 38px ui-monospace,Menlo,monospace;letter-spacing:-.04em}
  h1{font-size:${title.length > 26 ? 62 : 76}px;line-height:1.04;font-weight:800;letter-spacing:-.035em}
  p{margin-top:22px;font-size:29px;line-height:1.35;color:#c7cbe0;max-width:1000px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .foot{margin-top:auto;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .chip{padding:8px 16px;border-radius:12px;background:#ffffff14;border:1px solid #ffffff26;font-size:22px;font-weight:650;color:#e5e7f5}
  .url{margin-left:auto;font-size:22px;color:#9aa0c3;font-weight:600}
  .bar{position:absolute;left:0;right:0;bottom:0;height:10px;background:linear-gradient(90deg,#0ea5e9,#6366f1,#d946ef)}
  </style></head><body><div class="wrap">
  <div class="brand"><div class="logo">PS</div>${esc(CAT.site.name)}</div>
  <div class="kicker">${kicker}</div>
  <div class="row">${badge ? `<div class="badge" style="background:${badge.bg};color:${badge.ink}">${esc(badge.mono)}</div>` : ''}<h1>${esc(title)}</h1></div>
  <p>${esc(desc)}</p>
  <div class="foot">${chips.map(c => `<span class="chip">${esc(c)}</span>`).join('')}<span class="url">${esc(host)}</span></div>
  </div><div class="bar"></div></body></html>`;
}

const jobs = [];
const nReady = CAT.modules.reduce((a, m) => a + m.topics.filter(t => t.ready).length, 0);
jobs.push({ name: 'home', html: card({ accent: '#6366f1', kicker: '🎯 Free interview prep', title: 'Revise any tech topic before your interview', desc: 'Cheat sheets with 15-minute revisions, verified code and real interview questions.', chips: [`${nReady} topics`, ...CAT.modules.map(m => m.name)].slice(0, 5) }) });
for (const m of CAT.modules) {
  const ready = m.topics.filter(t => t.ready);
  jobs.push({ name: m.id, html: card({ accent: m.color, kicker: `${m.icon} Interview prep module`, title: m.name, desc: m.blurb, chips: [`${ready.length} topics`, ...ready.slice(0, 3).map(t => t.name)] }) });
  for (const t of ready) jobs.push({ name: `${m.id}-${t.id}`, html: card({ accent: m.color, kicker: `${m.icon} ${esc(m.name)} · Interview cheat sheet`, title: t.name, desc: t.desc, chips: stats(m, t), badge: t }) });
}

fs.mkdirSync(OUT, { recursive: true });
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
let n = 0;
for (const j of jobs) {
  if (only && j.name !== only) continue;
  await page.setContent(j.html, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(OUT, j.name + '.png'), type: 'png' });
  n++;
}
await browser.close();
console.log(`Wrote ${n} images to assets/og/`);

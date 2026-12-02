// Generates the thin HTML shells (home, module hubs, ready topic pages, 404) from assets/js/catalog.js.
// Usage: node tools/shells.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/catalog.js'), 'utf8'), sandbox);
const CAT = sandbox.window.DR_CATALOG;
const SITE = CAT.site.name;

const FAVICON = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%230ea5e9'/%3E%3Cstop offset='.5' stop-color='%236366f1'/%3E%3Cstop offset='1' stop-color='%23d946ef'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Cg fill='none' stroke='white' stroke-width='5.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M22 21 11 32l11 11M42 21l11 11-11 11M36 16l-8 32'/%3E%3C/g%3E%3C/svg%3E`;
const THEME = `try{var t=localStorage.getItem('dr-theme');t=t?JSON.parse(t):(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t)}catch(e){}`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function page({ file, root, title, desc, mod = '', body, extra = [] }) {
  const scripts = ['assets/js/catalog.js', 'assets/js/dr-core.js', 'assets/js/dr-search.js'].map(s => root + s).concat(extra);
  const html = `<!DOCTYPE html>
<html lang="en"${mod ? ` data-mod="${mod}"` : ''}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#4f46e5">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<script>${THEME}</script>
<link rel="icon" type="image/svg+xml" href="${FAVICON}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/css/dr.css">
</head>
<body ${body}>
<a class="skip" href="#main">Skip to content</a>
<div id="app"><noscript><p style="padding:24px">${SITE} needs JavaScript enabled to show its content.</p></noscript></div>
${scripts.map(s => `<script src="${s}"></script>`).join('\n')}
</body>
</html>
`;
  fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, file), html);
  return file;
}

const written = [];
written.push(page({
  file: 'index.html', root: './', title: `${SITE} — revise any tech topic before your interview`,
  desc: 'Free interview cheat sheets for frontend, backend, databases, AI, DevOps and CS fundamentals: 15-minute revisions, verified code, interview Q&A and quiz mode.',
  body: 'data-page="home" data-root="./"'
}));
for (const m of CAT.modules) {
  written.push(page({
    file: `${m.id}/index.html`, root: '../', mod: m.id, title: `${m.name} interview prep · ${SITE}`, desc: m.blurb,
    body: `data-page="module" data-root="../" data-module="${m.id}"`
  }));
  for (const t of m.topics.filter(t => t.ready)) {
    written.push(page({
      file: `${m.id}/${t.id}.html`, root: '../', mod: m.id, title: `${t.name} interview cheat sheet · ${SITE}`, desc: t.desc,
      body: `data-page="topic" data-root="../" data-module="${m.id}" data-topic="${t.id}"`,
      extra: [`../data/${m.id}/${t.id}.js`]
    }));
  }
}

// 404 works from any depth on GitHub Pages, so it uses absolute paths based on the repo prefix.
fs.writeFileSync(path.join(ROOT, '404.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found · ${SITE}</title>
<script>${THEME}</script>
<link rel="icon" type="image/svg+xml" href="${FAVICON}">
<style>
  :root{--bg:#f6f7fb;--ink:#0f172a;--muted:#64748b;--card:#fff;--line:#e2e8f0}
  :root[data-theme="dark"]{--bg:#0b1020;--ink:#e5e7eb;--muted:#94a3b8;--card:#111833;--line:#253055}
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:16px/1.6 Inter,system-ui,-apple-system,Segoe UI,sans-serif;padding:24px}
  .box{max-width:440px;text-align:center;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:40px 28px}
  .big{font-size:56px;font-weight:800;margin:0;background:linear-gradient(135deg,#0ea5e9,#6366f1,#d946ef);-webkit-background-clip:text;background-clip:text;color:transparent}
  p{color:var(--muted)}a.btn{display:inline-block;margin-top:8px;padding:10px 18px;border-radius:12px;background:#4f46e5;color:#fff;text-decoration:none;font-weight:600}
</style>
</head>
<body>
<div class="box">
  <p class="big">404</p>
  <h1 style="margin:0 0 6px;font-size:22px">This page isn't here</h1>
  <p>The topic may not be published yet, or the link is out of date.</p>
  <a class="btn" id="home" href="/">← Back to ${SITE}</a>
</div>
<script>var b=location.pathname.indexOf('/Dev-Recall/')===0?'/Dev-Recall/':'/';document.getElementById('home').href=b;</script>
</body>
</html>
`);
written.push('404.html');
console.log('Wrote ' + written.length + ' files:\n  ' + written.join('\n  '));

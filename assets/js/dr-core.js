/* PrepStack — core: shared header/footer, theme, storage, highlighter and the three page renderers
   (home, module hub, topic). Pages are thin shells: <body data-page="…" data-root="…" data-module="…" data-topic="…">. */
(function () {
  'use strict';
  const DR = window.DR = window.DR || {};
  DR.topics = DR.topics || {};
  DR.register = function (d) { DR.topics[d.id] = d; };

  const CAT = window.DR_CATALOG, MODS = CAT.modules;
  const body = document.body, ROOT = body.dataset.root || './';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rich = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const plain = s => String(s == null ? '' : s).replace(/[`*]/g, '');
  const store = {
    get(k, d) { try { const v = localStorage.getItem('dr-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dr-' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  };
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const KEY = isMac ? '⌘K' : 'Ctrl K';

  const findTopic = id => { for (const m of MODS) { const i = m.topics.findIndex(t => t.id === id); if (i >= 0) return { m, t: m.topics[i], i }; } return null; };
  const findMod = id => MODS.find(m => m.id === id);
  const homeUrl = () => ROOT + 'index.html';
  const modUrl = m => ROOT + m.id + '/index.html';
  const topicUrl = (m, t) => ROOT + m.id + '/' + t.id + '.html';
  const dataUrl = (m, t) => ROOT + 'data/' + m.id + '/' + t.id + '.js';
  const monoBadge = (t, cls) => `<span class="mono ${cls || ''}" style="--m-bg:${t.bg};--m-ink:${t.ink}" aria-hidden="true">${esc(t.mono)}</span>`;
  const LEVELS = { basic: 'Basics', mid: 'Intermediate', adv: 'Advanced' };

  Object.assign(DR, { CAT, MODS, ROOT, $, $$, esc, rich, plain, store, findTopic, findMod, homeUrl, modUrl, topicUrl, dataUrl, monoBadge, KEY });

  /* ── toast / clipboard ── */
  function toast(m) { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1800); }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back */ }
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); return ok;
  }
  DR.toast = toast; DR.copy = copy;

  /* ── emoji spacing: color emoji often draw wider than their advance and swallow the next space,
     so every emoji outside code gets a fixed-width box (the following space becomes a margin). ── */
  const EMO = /(\p{Extended_Pictographic}\uFE0F?)( ?)/gu, EMO_TEST = /\p{Extended_Pictographic}/u;
  function fixEmoji(root) {
    if (!root || root.nodeType !== 1) return;
    const skip = 'pre,code,kbd,textarea,script,style,.ei,.mono,input';
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (EMO_TEST.test(n.data) && !n.parentElement.closest(skip)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const list = []; while (w.nextNode()) list.push(w.currentNode);
    list.forEach(n => {
      const f = document.createElement('span');
      f.innerHTML = esc(n.data).replace(EMO, (_, e, sp) => `<span class="ei${sp ? ' s' : ''}" aria-hidden="true">${e}</span>`);
      n.replaceWith(...f.childNodes);
    });
  }
  let emoQ = null;
  new MutationObserver(ms => {
    if (!emoQ) { emoQ = new Set(); queueMicrotask(() => { const q = emoQ; emoQ = null; q.forEach(n => n.isConnected && fixEmoji(n)); }); }
    ms.forEach(m => m.addedNodes.forEach(n => { const el = n.nodeType === 1 ? n : n.parentElement; if (el) emoQ.add(el); }));
  }).observe(document.documentElement, { childList: true, subtree: true });

  /* ── tiny dependency-free syntax highlighter ── */
  const JS_KW = 'async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while yield null undefined true false NaN Infinity get set';
  const KW = {
    js: JS_KW,
    ts: JS_KW + ' type interface enum implements private public protected readonly abstract declare namespace keyof infer is as satisfies unknown never any string number boolean symbol bigint object',
    java: 'abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long native new null package private protected public record return sealed permits short static super switch synchronized this throw throws transient try var void volatile while yield true false',
    py: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield match case self',
    go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false',
    cs: 'abstract as async await base bool break case catch class const continue decimal default delegate do double else enum event explicit false finally for foreach get if implicit in int interface internal is lock long namespace new null object out override params private protected public readonly record ref return sealed set static string struct switch this throw true try typeof using var virtual void while yield',
    sql: 'SELECT FROM WHERE AND OR NOT IN IS NULL AS JOIN INNER LEFT RIGHT FULL OUTER CROSS ON GROUP BY HAVING ORDER ASC DESC LIMIT OFFSET INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE INDEX VIEW DROP ALTER ADD PRIMARY KEY FOREIGN REFERENCES UNIQUE DEFAULT CHECK CONSTRAINT DISTINCT UNION ALL EXCEPT INTERSECT CASE WHEN THEN ELSE END WITH RECURSIVE OVER PARTITION ROWS RANGE BETWEEN UNBOUNDED PRECEDING FOLLOWING CURRENT ROW EXISTS LIKE BEGIN COMMIT ROLLBACK TRANSACTION TRUE FALSE COALESCE',
    bash: 'if then else elif fi for while do done case esac in function return export local echo cd sudo',
    json: 'true false null', yaml: 'true false null', css: '', html: '', text: ''
  };
  const LANG_NAME = { js: 'JavaScript', ts: 'TypeScript', java: 'Java', py: 'Python', go: 'Go', cs: 'C#', sql: 'SQL', bash: 'Shell', json: 'JSON', yaml: 'YAML', css: 'CSS', html: 'HTML', text: 'Text' };
  const RE_CACHE = {};
  function langRe(lang) {
    if (RE_CACHE[lang]) return RE_CACHE[lang];
    const cLike = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
    const com = { py: '#[^\\n]*', bash: '#[^\\n]*', yaml: '#[^\\n]*', sql: '--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/', html: '<!--[\\s\\S]*?-->', json: '(?!)', text: '(?!)' }[lang] || cLike;
    const str = (lang === 'py' ? '"""[\\s\\S]*?"""|' : '') + '"(?:\\\\.|[^"\\\\\\n])*"' + (lang === 'text' || lang === 'html' ? '' : "|'(?:\\\\.|[^'\\\\\\n])*'") + (/^(js|ts|go)$/.test(lang) ? '|`(?:\\\\.|[^`\\\\])*`' : '');
    const extra = lang === 'html' ? '|<\\/?[A-Za-z][\\w-]*|\\/?>' : /^(java|py|ts|cs)$/.test(lang) ? '|@[A-Za-z_]\\w*' : '';
    RE_CACHE[lang] = new RegExp('(' + com + ')|(' + str + ')|(\\b\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?[nLlfFdDmM]?\\b)' + (extra ? '|(' + extra.slice(1) + ')' : '|((?!))') + '|([A-Za-z_$][\\w$]*)', 'g');
    return RE_CACHE[lang];
  }
  function highlight(code, lang) {
    lang = KW[lang] != null ? lang : 'text';
    const words = new Set(KW[lang].split(' ').filter(Boolean)), upper = lang === 'sql';
    const re = langRe(lang); re.lastIndex = 0;
    let out = '', last = 0, m;
    while ((m = re.exec(code))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      out += esc(code.slice(last, m.index)); last = re.lastIndex;
      const t = m[0];
      if (m[1]) out += '<span class="tk-com">' + esc(t) + '</span>';
      else if (m[2]) out += '<span class="tk-str">' + esc(t) + '</span>';
      else if (m[3]) out += '<span class="tk-num">' + esc(t) + '</span>';
      else if (m[4]) out += '<span class="' + (lang === 'html' ? 'tk-kw' : lang === 'py' ? 'tk-fn' : 'tk-type') + '">' + esc(t) + '</span>';
      else if (lang === 'text') out += esc(t);
      else if (words.has(upper ? t.toUpperCase() : t)) out += '<span class="tk-kw">' + esc(t) + '</span>';
      else if (/^[A-Z][a-z0-9]/.test(t) && lang !== 'sql') out += '<span class="tk-type">' + esc(t) + '</span>';
      else if (code[re.lastIndex] === '(') out += '<span class="tk-fn">' + esc(t) + '</span>';
      else out += esc(t);
    }
    return out + esc(code.slice(last));
  }
  DR.highlight = highlight;

  /* ── theme ── */
  function setTheme(t, save) {
    document.documentElement.setAttribute('data-theme', t);
    if (save) store.set('theme', t);
    const b = $('#theme'); if (b) { b.textContent = t === 'dark' ? '☀️' : '🌙'; b.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); }
  }
  const curTheme = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => { if (!store.get('theme', null)) setTheme(e.matches ? 'dark' : 'light'); }); } catch (e) { /* old browser */ }

  /* ── shared chrome ── */
  function header(opts) {
    opts = opts || {};
    const crumbs = opts.crumbs ? `<nav class="crumbs" aria-label="Breadcrumb">${opts.crumbs.map((c, i) => (i ? '<span class="sep">›</span>' : '') + (c.href ? `<a href="${c.href}" class="${c.cls || ''}">${esc(c.label)}</a>` : `<span class="here">${esc(c.label)}</span>`)).join('')}</nav>` : '';
    return `<header class="top"><div class="top-in">
      ${opts.menu ? '<button class="icon-btn" id="menu" aria-label="Open sections">☰</button>' : ''}
      <a class="brand" href="${homeUrl()}" aria-label="PrepStack home"><span class="logo">PS</span><b>PrepStack</b></a>
      ${crumbs}<span class="sp"></span>
      <button class="search-btn" data-act="search" aria-label="Search all topics">🔍<span>Search all topics…</span><kbd>${KEY}</kbd></button>
      <button class="icon-btn" id="theme" aria-label="Switch theme">🌙</button>
    </div></header>`;
  }
  function footer() {
    return `<footer class="foot-w"><div class="foot">
      <div class="made">Built by ${esc(CAT.site.author)} <span class="heart">❤️</span></div>
      <nav aria-label="Footer"><a href="${homeUrl()}">Home</a>${MODS.map(m => `<a href="${modUrl(m)}">${esc(m.name)}</a>`).join('')}<a href="${CAT.site.repo}" target="_blank" rel="noopener">GitHub</a></nav>
    </div></footer><div class="toast" id="toast" role="status" aria-live="polite"></div>`;
  }
  const countReady = m => m.topics.filter(t => t.ready).length;
  const progressOf = id => { const d = Object.keys((store.get('done', {})[id]) || {}).length, n = store.get('totals', {})[id] || 0; return { d: Math.min(d, n), n }; };

  /* ══════════════ HOME ══════════════ */
  function renderHome(app) {
    const total = MODS.reduce((a, m) => a + m.topics.length, 0), ready = MODS.reduce((a, m) => a + countReady(m), 0);
    const recent = store.get('recent', []).map(findTopic).filter(x => x && x.t.ready).slice(0, 6);
    const step = (n, h, p) => `<div class="step"><div class="n">${n}</div><h3>${h}</h3><p>${p}</p></div>`;
    const plan = (when, h, items) => `<div class="plan"><div class="when">${when}</div><h3>${h}</h3><ol>${items.map(i => `<li>${i}</li>`).join('')}</ol></div>`;
    const feat = (e, b, s) => `<div class="feat"><span class="e">${e}</span><div><b>${b}</b><span>${s}</span></div></div>`;
    const modCard = m => `<article class="mod-card" style="--mc:${m.color}">
      <div class="hd"><div class="ic">${m.icon}</div><div><h3><a href="${modUrl(m)}">${esc(m.name)}</a></h3><div class="cnt">${m.topics.length} topics${countReady(m) ? ` · ${countReady(m)} ready` : ' · coming soon'}</div></div></div>
      <p>${esc(m.blurb)}</p>
      <div class="chips">${m.topics.map(t => t.ready ? `<a class="chip" href="${topicUrl(m, t)}">${esc(t.name)}</a>` : `<span class="chip soon">${esc(t.name)}</span>`).join('')}</div>
      <span class="go">Explore ${esc(m.name)} →</span></article>`;

    app.innerHTML = header() + `<main class="page" id="main">
      <section class="home-hero">
        <span class="eyebrow"><span aria-hidden="true">⚡</span><span>Interview revision, made simple</span></span>
        <h1>Revise any tech topic <em>in minutes</em>, right before your interview.</h1>
        <p class="lead">PrepStack is a free set of crisp, interview-focused cheat sheets. Each one gives you the key concepts, code with its real output, common gotchas and the questions interviewers actually ask, across ${total} topics.</p>
        <button class="big-search" data-act="search">🔍<span>Search topics, concepts or interview questions…</span><kbd>${KEY}</kbd></button>
        <div class="pop"><span>Jump to:</span>${MODS.map(m => `<a href="${modUrl(m)}"><span aria-hidden="true">${m.icon}</span><span>${esc(m.name)}</span></a>`).join('')}</div>
        <div class="hero-stats"><div><b>${MODS.length}</b><span>modules</span></div><div><b>${total}</b><span>topics</span></div><div><b>${ready}</b><span>ready to revise</span></div><div><b>0</b><span>sign-ups needed</span></div></div>
      </section>
      ${recent.length ? `<section><div class="sec-h"><h2>Continue where you left off</h2></div><div class="recent">${recent.map(x => { const p = progressOf(x.t.id); return `<a href="${topicUrl(x.m, x.t)}">${monoBadge(x.t, 'sm')}<span>${esc(x.t.name)}<small>${p.n ? `${p.d}/${p.n} sections revised` : esc(x.m.name)}</small></span></a>`; }).join('')}</div></section>` : ''}
      <section><div class="sec-h"><h2>How PrepStack works</h2><p>Three steps, about 15 minutes per topic.</p></div>
        <div class="steps">
          ${step('🧭', 'Pick your topic', 'Choose a module, then the technology you are being interviewed on. Every page uses the same layout, so you always know where to look.')}
          ${step('⚡', 'Skim the 15-minute revision', 'Each page opens with a numbered must-know list. Open any section for key points, comparisons, code and the classic traps.')}
          ${step('🎯', 'Quiz yourself', 'Switch to <b>Quiz mode</b> to hide everything except the interview questions. Answer out loud, reveal, then mark the section as revised.')}
        </div></section>
      <section id="modules"><div class="sec-h"><h2>Pick a module</h2><p>${MODS.length} modules, from browser to cloud. New topics are added regularly.</p></div><div class="mods">${MODS.map(modCard).join('')}</div></section>
      <section><div class="sec-h"><h2>Make the most of your prep time</h2><p>A simple plan for however long you have left.</p></div>
        <div class="plans">
          ${plan('1 week before', 'Go deep', ['List the technologies in the job description and open those topics.', 'Read every section in <b>Read</b> mode and predict the output before reading it.', 'Open <b>🔬 Under the hood</b> for internals senior interviewers like to probe.', 'Mark sections as revised, and come back to the unmarked ones.'])}
          ${plan('1 day before', 'Fill the gaps', ['Read the <b>⚡ 15-minute revision</b> list of each topic.', 'Switch to <b>Quiz</b> mode and note every question you hesitate on.', 'Re-read only the sections behind those questions.', 'Interviewing for a senior role? Filter by <b>Advanced</b>.'])}
          ${plan('1 hour before', 'Warm up', ['Read the 15-minute revision lists one last time.', 'Skim the <b>⚠️ Watch out</b> boxes. They cover the classic trick questions.', 'Answer five to ten questions out loud.', 'Close the laptop, breathe, and go get the offer.'])}
        </div></section>
      <section><div class="sec-h"><h2>Built for last-minute revision</h2></div>
        <div class="feats">
          ${feat('⚡', '15-minute revision', 'The must-know points of every topic, numbered at the top of the page.')}
          ${feat('🎯', 'Real interview questions', 'Model answers that are short enough to say out loud.')}
          ${feat('✅', 'Code with real output', 'Snippets are run before publishing, and you see exactly what they print.')}
          ${feat('🔬', 'Under the hood', 'Optional deep dives into how things work internally.')}
          ${feat('🔍', 'Search everything', `Press <kbd>${KEY}</kbd> or <kbd>/</kbd> to search every topic, section and question.`)}
          ${feat('📈', 'Progress tracking', 'Mark sections as revised. Progress is saved in your browser only.')}
          ${feat('🌗', 'Light & dark', 'Follows your system theme, or pick your own.')}
          ${feat('📱', 'Any screen', 'Revise on your phone on the way to the interview.')}
        </div></section>
    </main>` + footer();
  }

  /* ══════════════ MODULE HUB ══════════════ */
  function renderModule(app, m) {
    const ready = countReady(m);
    const tcard = t => {
      if (!t.ready) return `<article class="tcard soon"><div class="hd">${monoBadge(t)}<div><h3>${esc(t.name)}</h3></div></div><p>${esc(t.desc)}</p><div class="ft"><span class="pill">Coming soon</span></div></article>`;
      const p = progressOf(t.id);
      return `<article class="tcard ready"><div class="hd">${monoBadge(t)}<div><h3><a href="${topicUrl(m, t)}">${esc(t.name)}</a></h3></div></div><p>${esc(t.desc)}</p>
        <div class="ft">${p.n ? `<div class="bar"><i style="width:${p.d / p.n * 100}%"></i></div><span>${p.d}/${p.n} revised</span>` : '<span style="color:var(--accent);font-weight:700">Start revising →</span>'}</div></article>`;
    };
    const order = m.topics.filter(t => t.ready).concat(m.topics.filter(t => !t.ready));
    app.innerHTML = header({ crumbs: [{ label: m.name }] }) + `<main class="page" id="main">
      <section class="hub-hero"><div class="ic">${m.icon}</div><div><h1>${esc(m.name)}</h1><p>${esc(m.blurb)}</p>
        <div class="stats"><span class="stat">📚 ${m.topics.length} topics</span><span class="stat">✅ ${ready} ready</span><span class="stat">⏱ ~15 min per topic</span></div></div></section>
      <div class="sec-h"><h2>Topics</h2><p>${ready ? 'Pick one to start revising.' : 'This module is being written. Check back soon.'}</p></div>
      <div class="tgrid">${order.map(tcard).join('')}</div>
      <div class="sec-h"><h2>Other modules</h2></div>
      <div class="pop" style="justify-content:flex-start">${MODS.filter(x => x !== m).map(x => `<a href="${modUrl(x)}">${x.icon} ${esc(x.name)}</a>`).join('')}</div>
    </main>` + footer();
  }

  /* ══════════════ TOPIC ══════════════ */
  function renderTopic(app, d) {
    const ref = findTopic(d.id), m = ref.m, cat = ref.t;
    const secs = d.groups.flatMap(g => g.items);
    secs.forEach((s, i) => { s.n = i + 1; s.level = s.level || 'basic'; });
    const totals = store.get('totals', {}); totals[d.id] = secs.length; store.set('totals', totals);
    const recent = store.get('recent', []).filter(x => x !== d.id); recent.unshift(d.id); store.set('recent', recent.slice(0, 8));

    let mode = store.get('mode', 'read'), level = store.get('level', 'all');
    let closed = store.get('closed', {}), done = store.get('done', {});
    const myDone = () => (done[d.id] = done[d.id] || {});
    const ckey = id => d.id + ':' + id;
    const codes = [];
    const nQa = secs.reduce((a, s) => a + (s.qa || []).length, 0);
    const codeList = s => !s.code ? [] : Array.isArray(s.code) ? s.code : [s.code];
    const nCode = secs.reduce((a, s) => a + codeList(s).length, 0);
    const words = JSON.stringify(d).split(/\s+/).length;
    const mins = Math.max(5, Math.round(words / 230 / 5) * 5);
    const pageUrl = sec => (CAT.site.url || '') + m.id + '/' + d.id + '.html' + (sec ? '#' + sec.id : '');
    function editUrl(sec) {
      const where = d.title + (sec ? ' › ' + sec.t : '');
      const q = new URLSearchParams({ template: 'content-fix.yml', title: '[Content] ' + where, page: pageUrl(sec), section: sec ? sec.t : '(whole topic)' });
      return CAT.site.repo + '/issues/new?' + q.toString();
    }
    const aiBase = { topic: d.title, module: m.name };

    app.innerHTML = header({ menu: true, crumbs: [{ label: m.name, href: modUrl(m), cls: 'm-hide' }, { label: d.title }] }) + `
      <div class="wrap"><aside class="side" id="side" aria-label="Sections"></aside><main class="topic" id="main"></main></div>
      <div class="scrim" id="scrim"></div><button class="icon-btn" id="totop" aria-label="Back to top">↑</button>` + footer() +
      `<div class="modal" id="hood" hidden role="dialog" aria-modal="true" aria-labelledby="hood-t"><div class="sheet" id="hood-sheet"></div></div>`;

    function codeBlock(c) {
      const i = codes.push(c.src) - 1, lang = c.lang || d.lang || 'js';
      return `<div class="code"><div class="code-h"><span>${esc(c.title || LANG_NAME[lang] || lang)}</span>${c.out != null ? '<span class="v">✓ verified output</span>' : ''}<button data-act="copy-code" data-ci="${i}">Copy</button></div><pre><code>${highlight(c.src, lang)}</code></pre>${c.out != null ? `<div class="out">${esc(c.out)}</div>` : ''}</div>`;
    }
    function card(s) {
      const isDone = !!myDone()[s.id], isClosed = !!closed[ckey(s.id)];
      const learn = mode === 'read' ? `
        <div class="tldr"><b>In one line:</b> ${rich(s.tldr)}</div>
        ${s.points && s.points.length ? `<div class="blk-h">🔑 Key points</div><ul class="pts">${s.points.map(p => `<li>${rich(p)}</li>`).join('')}</ul>` : ''}
        ${s.table ? `<div class="blk-h">📊 ${esc(s.table.title || 'Compare')}</div><div class="tbl-w"><table class="tbl"><thead><tr>${s.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(r => `<tr>${r.map(c => `<td>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
        ${codeList(s).length ? `<div class="blk-h">💻 Code</div>${codeList(s).map(codeBlock).join('')}` : ''}
        ${s.tips && s.tips.length ? `<div class="blk-h">⚠️ Watch out</div><div class="tips"><ul>${s.tips.map(t => `<li>${rich(t)}</li>`).join('')}</ul></div>` : ''}` : '';
      const qa = s.qa && s.qa.length ? `<div class="blk-h">🎯 Interview questions</div><div class="qa">${s.qa.map((q, qi) => `<details><summary>${rich(q[0])}</summary><div class="ans">${String(q[1]).split('\n').map(p => `<p>${rich(p)}</p>`).join('')}${DR.ai ? `<button class="ai-q" data-act="ai-q" data-qi="${qi}">✨ Ask AI to go deeper</button>` : ''}</div></details>`).join('')}</div>` : '';
      return `<article class="card${isDone ? ' done' : ''}${isClosed ? ' closed' : ''}" id="${esc(s.id)}" data-id="${esc(s.id)}" data-level="${s.level}">
        <div class="card-h" data-act="toggle" role="button" tabindex="0" aria-expanded="${!isClosed}"><span class="num">${isDone ? '✓' : s.n}</span><div class="ttl"><h3>${esc(s.t)}</h3><div class="tl">${rich(s.tldr)}</div></div><span class="pill ${s.level}">${LEVELS[s.level]}</span><span class="chev" aria-hidden="true">▾</span></div>
        <div class="card-b">${learn}${qa}
          <div class="card-f"><button class="done-btn" data-act="done">${isDone ? '✓ Revised' : 'Mark as revised'}</button>${s.hood ? '<button class="hood-btn" data-act="hood">🔬 Under the hood</button>' : ''}${DR.ai ? '<button class="hood-btn" data-act="ai">✨ Ask AI</button>' : ''}<span class="f-end"><a class="edit-link" href="${esc(editUrl(s))}" target="_blank" rel="noopener" title="Report a mistake or suggest an improvement on GitHub">✏️ Suggest an edit</a><a class="to-top" href="#top">↑ top</a></span></div>
        </div></article>`;
    }
    function renderSide() {
      const dn = myDone(), nDone = secs.filter(s => dn[s.id]).length;
      $('#side').innerHTML = `<a class="back" href="${modUrl(m)}">← All ${esc(m.name)} topics</a>
        <div class="prog"><div class="row"><b>${esc(d.title)}</b><span>${nDone}/${secs.length}</span></div><div class="bar"><i style="width:${secs.length ? nDone / secs.length * 100 : 0}%"></i></div><div class="row"><span>sections revised</span>${nDone ? '<button class="link-btn" data-act="reset">reset</button>' : ''}</div></div>
        ${mode === 'read' && d.quick ? '<div class="g">Start here</div><a class="nav" href="#quick" data-nav="quick"><span class="n">⚡</span>15-minute revision</a>' : ''}
        ${d.groups.map(g => `<div class="g">${esc(g.g)}</div>` + g.items.map(s => `<a class="nav" href="#${esc(s.id)}" data-nav="${esc(s.id)}" data-level="${s.level}"><span class="n">${s.n}</span>${esc(s.t)}${dn[s.id] ? '<span class="d">✓</span>' : ''}</a>`).join('')).join('')}`;
      applyLevel();
    }
    function renderMain() {
      codes.length = 0;
      const seg = (name, cur, opts) => `<div class="seg" role="group" data-seg="${name}">${opts.map(o => `<button data-v="${o[0]}" class="${o[0] === cur ? 'on' : ''}" aria-pressed="${o[0] === cur}">${o[1]}</button>`).join('')}</div>`;
      const ix = MODS.indexOf(m), sib = m.topics.filter(t => t.ready), si = sib.findIndex(t => t.id === d.id), prev = sib[si - 1], next = sib[si + 1];
      $('#main').innerHTML = `<section class="t-hero" id="top">
          <div class="hd">${monoBadge(cat, 'lg')}<div><h1>${esc(d.title)}</h1><div class="sub">${esc(m.name)} · ${esc(d.sub || '')}</div></div></div>
          <p class="intro">${rich(d.intro)}</p>
          <div class="stats"><span class="stat">📚 ${secs.length} sections</span><span class="stat">🎯 ${nQa} interview questions</span><span class="stat">💻 ${nCode} code examples</span><span class="stat">⏱ ~${mins} min read</span></div>
          <div class="toolbar">
            <div class="tb-grp"><span class="tb-label">Mode</span>${seg('mode', mode, [['read', '📖 Read'], ['quiz', '🎯 Quiz']])}</div>
            <div class="tb-grp"><span class="tb-label">Level</span>${seg('level', level, [['all', 'All'], ['basic', 'Basics'], ['mid', 'Intermediate'], ['adv', 'Advanced']])}</div>
            <div class="tb-grp"><button class="chip-btn" data-act="expand">Expand all</button><button class="chip-btn" data-act="collapse">Collapse all</button></div>
            <div class="tb-grp tb-tools">${DR.ai ? '<button class="chip-btn" data-act="ai-topic">✨ Ask AI</button>' : ''}<button class="chip-btn" data-act="print" title="Print or save the full sheet as PDF">🖨️ Print / PDF</button><a class="chip-btn" href="${esc(editUrl())}" target="_blank" rel="noopener">✏️ Suggest an edit</a></div>
          </div>
          <div class="print-only print-src">${esc(CAT.site.name)} · ${esc(pageUrl())}</div>
          ${mode === 'quiz' ? '<div class="quiz-note">🎯 <b>Quiz mode:</b> only the interview questions are shown. Answer out loud first, then click a question to check your answer.</div>' : ''}
        </section>
        ${mode === 'read' && d.quick ? `<section class="quick" id="quick"><h2>⚡ 15-minute revision <small>The must-know points. Read these first.</small></h2><ol>${d.quick.map(q => `<li>${rich(q)}</li>`).join('')}</ol></section>` : ''}
        ${d.groups.map(g => `<div class="grp-h" data-grp><h2>${esc(g.g)}</h2><span></span></div>` + g.items.map(card).join('')).join('')}
        <div class="empty" id="empty" hidden>No sections at this level. Choose “All” above.</div>
        <nav class="pager" aria-label="More topics">
          ${prev ? `<a href="${topicUrl(m, prev)}"><small>← Previous</small>${esc(prev.name)}</a>` : `<a href="${modUrl(m)}"><small>← Back to</small>All ${esc(m.name)} topics</a>`}
          ${next ? `<a class="nx" href="${topicUrl(m, next)}"><small>Next →</small>${esc(next.name)}</a>` : `<a class="nx" href="${MODS[(ix + 1) % MODS.length] ? modUrl(MODS[(ix + 1) % MODS.length]) : homeUrl()}"><small>Explore next →</small>${esc(MODS[(ix + 1) % MODS.length].name)}</a>`}
        </nav>`;
      applyLevel();
    }
    function applyLevel() {
      const show = el => level === 'all' || el.dataset.level === level;
      let any = 0;
      $$('.card[data-id]').forEach(c => { c.hidden = !show(c); if (!c.hidden) any++; });
      $$('.side a.nav[data-level]').forEach(a => a.classList.toggle('hide', !show(a)));
      $$('[data-grp]').forEach(h => { let n = h.nextElementSibling, vis = false; while (n && n.classList.contains('card')) { if (!n.hidden) vis = true; n = n.nextElementSibling; } h.hidden = !vis; });
      const e = $('#empty'); if (e) e.hidden = any > 0;
    }
    function rerender() { const y = window.scrollY; renderSide(); renderMain(); window.scrollTo(0, y); }
    function syncCard(c) {
      const id = c.dataset.id, isDone = !!myDone()[id];
      c.classList.toggle('done', isDone);
      $('.num', c).textContent = isDone ? '✓' : secs.find(s => s.id === id).n;
      $('.done-btn', c).textContent = isDone ? '✓ Revised' : 'Mark as revised';
      renderSide(); spy();
    }
    function openCard(id) {
      const c = document.getElementById(id); if (!c || !c.classList.contains('card')) return c;
      if (c.hidden) { level = 'all'; store.set('level', level); rerender(); }
      const el = document.getElementById(id);
      el.classList.remove('closed'); delete closed[ckey(id)]; store.set('closed', closed);
      $('.card-h', el).setAttribute('aria-expanded', 'true');
      return el;
    }
    function gotoHash() {
      const id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
      const el = openCard(id) || document.getElementById(id);
      if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30);
    }
    DR.gotoHash = gotoHash;

    let hoodReturn = null;
    function openHood(id) {
      const s = secs.find(x => x.id === id), h = s && s.hood; if (!h) return;
      hoodReturn = document.activeElement;
      $('#hood-sheet').innerHTML = `<div class="sheet-h"><div class="num" style="width:40px;height:40px;border-radius:12px;background:var(--accent-soft);display:grid;place-items:center;font-size:19px;flex:none">🔬</div><div style="min-width:0"><h3 id="hood-t">${esc(s.t)}: under the hood</h3>${h.impl ? `<div class="impl">${rich(h.impl)}</div>` : ''}</div><button class="icon-btn x" data-act="close-hood" aria-label="Close">✕</button></div>
        <div class="sheet-b">${h.diagram ? `<h4>Picture it</h4><pre class="diagram">${esc(h.diagram)}</pre>` : ''}
        ${h.points ? `<h4>Key points</h4><ul class="pts">${h.points.map(p => `<li>${rich(p)}</li>`).join('')}</ul>` : ''}</div>`;
      $('#hood').hidden = false; body.classList.add('modal-open'); $('#hood-sheet').scrollTop = 0; $('#hood .x').focus();
    }
    function closeHood() { $('#hood').hidden = true; body.classList.remove('modal-open'); if (hoodReturn && hoodReturn.focus) hoodReturn.focus(); }
    $('#hood').addEventListener('click', e => { if (e.target.id === 'hood') closeHood(); });

    function toggleCard(c) {
      c.classList.toggle('closed'); const cl = c.classList.contains('closed');
      if (cl) closed[ckey(c.dataset.id)] = 1; else delete closed[ckey(c.dataset.id)];
      store.set('closed', closed); $('.card-h', c).setAttribute('aria-expanded', String(!cl));
    }
    document.addEventListener('click', async e => {
      const segBtn = e.target.closest('.seg button');
      if (segBtn) {
        const which = segBtn.parentElement.dataset.seg, v = segBtn.dataset.v;
        if (which === 'mode' && v !== mode) { mode = v; store.set('mode', v); rerender(); }
        if (which === 'level' && v !== level) { level = v; store.set('level', v); $$('.seg[data-seg="level"] button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', String(b.dataset.v === v)); }); applyLevel(); }
        return;
      }
      const nav = e.target.closest('.side a.nav');
      if (nav) { body.classList.remove('nav-open'); if (nav.dataset.nav !== 'quick') openCard(nav.dataset.nav); return; }
      if (e.target.closest('a[href="#top"]')) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const el = e.target.closest('[data-act]'); if (!el) return;
      const c = el.closest('.card'), act = el.dataset.act;
      if (act === 'toggle') toggleCard(c);
      else if (act === 'done') { const dn = myDone(); if (dn[c.dataset.id]) delete dn[c.dataset.id]; else dn[c.dataset.id] = 1; store.set('done', done); syncCard(c); toast(dn[c.dataset.id] ? 'Marked as revised ✓' : 'Unmarked'); }
      else if (act === 'hood') openHood(c.dataset.id);
      else if (act === 'close-hood') closeHood();
      else if (act === 'ai' && DR.ai) { const s = secs.find(x => x.id === c.dataset.id); DR.ai.open({ ...aiBase, kind: 'section', section: s.t, tldr: s.tldr, points: s.points }); }
      else if (act === 'ai-q' && DR.ai) { const s = secs.find(x => x.id === c.dataset.id), q = s.qa[+el.dataset.qi]; DR.ai.open({ ...aiBase, kind: 'question', question: q[0], answer: q[1] }); }
      else if (act === 'ai-topic' && DR.ai) DR.ai.open({ ...aiBase, kind: 'topic', quick: d.quick });
      else if (act === 'print') window.print();
      else if (act === 'copy-code') toast(await copy(codes[+el.dataset.ci]) ? 'Code copied' : 'Copy failed');
      else if (act === 'reset') { if (confirm('Reset your revised marks for ' + d.title + '?')) { done[d.id] = {}; store.set('done', done); rerender(); } }
      else if (act === 'expand' || act === 'collapse') { $$('.card[data-id]').forEach(k => { const cl = act === 'collapse'; k.classList.toggle('closed', cl); $('.card-h', k).setAttribute('aria-expanded', String(!cl)); if (cl) closed[ckey(k.dataset.id)] = 1; else delete closed[ckey(k.dataset.id)]; }); store.set('closed', closed); }
    });
    document.addEventListener('keydown', e => {
      const h = e.target.closest && e.target.closest('.card-h');
      if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleCard(h.closest('.card')); }
      if (e.key === 'Escape') { if (!$('#hood').hidden) closeHood(); body.classList.remove('nav-open'); }
    });
    $('#menu').onclick = () => body.classList.add('nav-open');
    $('#scrim').onclick = () => body.classList.remove('nav-open');
    $('#totop').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });

    /* Printing (button or Ctrl/⌘P) always produces the full sheet: read mode, all levels, every card,
       answer and "under the hood" panel open, light theme. Everything is restored afterwards. */
    let printSaved = null;
    function preparePrint() {
      if (printSaved) return;
      printSaved = { mode, theme: document.documentElement.getAttribute('data-theme'), y: window.scrollY };
      document.documentElement.setAttribute('data-theme', 'light');
      if (mode !== 'read') { mode = 'read'; renderSide(); renderMain(); }
      $$('.card[data-id]').forEach(c => {
        c.hidden = false; c.classList.remove('closed');
        const s = secs.find(x => x.id === c.dataset.id), h = s.hood;
        if (h) $('.card-f', c).insertAdjacentHTML('beforebegin', `<div class="hood-print"><div class="blk-h">🔬 Under the hood${h.impl ? ' · ' + rich(h.impl) : ''}</div>${h.diagram ? `<pre class="diagram">${esc(h.diagram)}</pre>` : ''}${h.points ? `<ul class="pts">${h.points.map(p => `<li>${rich(p)}</li>`).join('')}</ul>` : ''}</div>`);
      });
      $$('[data-grp]').forEach(h => { h.hidden = false; });
      $$('.qa details').forEach(x => { if (!x.open) { x.open = true; x.dataset.printOpened = '1'; } });
    }
    function restorePrint() {
      if (!printSaved) return;
      const p = printSaved; printSaved = null;
      document.documentElement.setAttribute('data-theme', p.theme || 'light');
      $$('.hood-print').forEach(x => x.remove());
      $$('.qa details[data-print-opened]').forEach(x => { x.open = false; delete x.dataset.printOpened; });
      if (p.mode !== mode) { mode = p.mode; renderSide(); renderMain(); }
      $$('.card[data-id]').forEach(c => c.classList.toggle('closed', !!closed[ckey(c.dataset.id)]));
      applyLevel(); window.scrollTo(0, p.y);
    }
    window.addEventListener('beforeprint', preparePrint);
    window.addEventListener('afterprint', restorePrint);

    let spyT;
    function spy() {
      const cards = $$('.card[data-id]:not([hidden])'); let cur = null;
      const q = $('#quick'); if (q && q.getBoundingClientRect().top < 120) cur = 'quick';
      for (const c of cards) { if (c.getBoundingClientRect().top < 120) cur = c.dataset.id; else break; }
      $$('.side a.nav').forEach(a => a.classList.toggle('cur', a.dataset.nav === cur));
    }
    window.addEventListener('scroll', () => { $('#totop').classList.toggle('on', window.scrollY > 900); clearTimeout(spyT); spyT = setTimeout(spy, 60); }, { passive: true });
    window.addEventListener('hashchange', gotoHash);

    renderSide(); renderMain();
    if (location.hash) gotoHash();
  }

  /* ── boot ── */
  function boot() {
    const app = $('#app'), page = body.dataset.page;
    if (page === 'home') renderHome(app);
    else if (page === 'module') renderModule(app, findMod(body.dataset.module));
    else if (page === 'topic') {
      const d = DR.topics[body.dataset.topic];
      if (d) renderTopic(app, d);
      else app.innerHTML = header() + '<main class="page" id="main"><div class="empty">This topic could not be loaded. <a href="' + homeUrl() + '">Go home</a></div></main>' + footer();
    }
    setTheme(curTheme());
    document.addEventListener('click', e => {
      if (e.target.closest('#theme')) { setTheme(curTheme() === 'dark' ? 'light' : 'dark', true); return; }
      if (e.target.closest('[data-act="search"]') && DR.openSearch) DR.openSearch();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

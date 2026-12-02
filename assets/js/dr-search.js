/* Dev Recall — global search palette (⌘K / Ctrl K / "/").
   Modules & topics come from the catalog; sections and interview questions are indexed from every
   ready topic's data file, which is lazy-loaded the first time the palette opens. */
(function () {
  'use strict';
  const DR = window.DR;
  const { MODS, $, $$, esc, plain, store, findTopic, modUrl, topicUrl, dataUrl, monoBadge, KEY } = DR;
  let index = null, loading = null, results = [], sel = 0, lastFocus = null;

  function loadAll() {
    if (loading) return loading;
    const jobs = [];
    MODS.forEach(m => m.topics.forEach(t => {
      if (!t.ready || DR.topics[t.id]) return;
      jobs.push(new Promise(res => { const s = document.createElement('script'); s.src = dataUrl(m, t); s.onload = s.onerror = res; document.head.appendChild(s); }));
    }));
    loading = Promise.all(jobs).then(build);
    return loading;
  }

  function build() {
    const out = [];
    MODS.forEach(m => {
      out.push({ type: 'module', title: m.name, sub: m.blurb, url: modUrl(m), icon: `<span class="ic">${m.icon}</span>`, text: (m.name + ' ' + m.blurb).toLowerCase() });
      m.topics.forEach(t => {
        out.push({ type: 'topic', title: t.name, sub: m.name + ' · ' + (t.ready ? t.desc : 'Coming soon'), url: t.ready ? topicUrl(m, t) : modUrl(m), soon: !t.ready, icon: monoBadge(t, 'sm'), tid: t.id, text: (t.name + ' ' + t.desc + ' ' + m.name).toLowerCase() });
        const d = DR.topics[t.id]; if (!d) return;
        d.groups.forEach(g => g.items.forEach(s => {
          const base = topicUrl(m, t) + '#' + s.id;
          const code = (Array.isArray(s.code) ? s.code : s.code ? [s.code] : []).map(c => c.src).join(' ');
          out.push({ type: 'section', title: s.t, sub: t.name + ' · ' + plain(s.tldr), url: base, icon: monoBadge(t, 'sm'), tid: t.id, text: [s.t, s.tldr, ...(s.points || []), ...(s.tips || []), code, t.name].join(' ').toLowerCase() });
          (s.qa || []).forEach(q => out.push({ type: 'question', title: plain(q[0]), sub: t.name + ' › ' + s.t, url: base, icon: '<span class="ic">🎯</span>', tid: t.id, text: (q[0] + ' ' + q[1] + ' ' + t.name).toLowerCase() }));
        }));
      });
    });
    index = out;
  }

  const LABEL = { topic: 'Topics', section: 'Sections', question: 'Interview questions', module: 'Modules' };
  const CAP = { topic: 6, section: 8, question: 8, module: 3 };
  const WEIGHT = { topic: 40, module: 30, section: 20, question: 10 };
  function search(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const here = document.body.dataset.topic;
    if (!terms.length) {
      const recent = store.get('recent', []).map(findTopic).filter(x => x && x.t.ready);
      const picks = recent.length ? recent : MODS.flatMap(m => m.topics.filter(t => t.ready).map(t => ({ m, t })));
      return [
        ...picks.slice(0, 6).map(x => ({ type: 'topic', grp: recent.length ? 'Recently viewed' : 'Ready to revise', title: x.t.name, sub: x.m.name + ' · ' + x.t.desc, url: topicUrl(x.m, x.t), icon: monoBadge(x.t, 'sm') })),
        ...MODS.map(m => ({ type: 'module', grp: 'Modules', title: m.name, sub: m.blurb, url: modUrl(m), icon: `<span class="ic">${m.icon}</span>` }))
      ];
    }
    const src = index || [];
    const scored = [];
    for (const it of src) {
      if (!terms.every(w => it.text.includes(w))) continue;
      const tl = it.title.toLowerCase(); let s = WEIGHT[it.type];
      if (tl === q.toLowerCase().trim()) s += 60;
      else if (tl.startsWith(terms[0])) s += 25;
      terms.forEach(w => { if (tl.includes(w)) s += 12; });
      if (it.tid && it.tid === here) s += 6;
      if (it.soon) s -= 15;
      scored.push([s, it]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    const byType = { topic: [], section: [], question: [], module: [] };
    scored.forEach(([, it]) => { if (byType[it.type].length < CAP[it.type]) byType[it.type].push(Object.assign({ grp: LABEL[it.type] }, it)); });
    return [...byType.topic, ...byType.section, ...byType.question, ...byType.module];
  }

  function mark(text, terms) {
    let h = esc(text);
    if (!terms.length) return h;
    const re = new RegExp('(' + terms.map(t => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return h.split(/(&[a-z#0-9]+;)/i).map(p => p.startsWith('&') && p.endsWith(';') ? p : p.replace(re, '<mark>$1</mark>')).join('');
  }

  function paint() {
    const q = $('#pal-q').value, terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    results = search(q); sel = 0;
    const box = $('#pal-res');
    if (!results.length) { box.innerHTML = `<div class="pal-empty">${index ? `No results for “${esc(q)}”. Try a shorter or different word.` : 'Loading the index…'}</div>`; return; }
    let html = '', g = null;
    results.forEach((r, i) => {
      if (r.grp !== g) { g = r.grp; html += `<div class="pal-grp">${esc(g)}</div>`; }
      html += `<a class="pal-item${i === 0 ? ' on' : ''}" href="${r.url}" data-i="${i}" role="option" aria-selected="${i === 0}">${r.icon}<span class="tx"><b>${mark(r.title, terms)}</b><small>${mark(r.sub, terms)}</small></span>${r.soon ? '<span class="tp">soon</span>' : ''}</a>`;
    });
    box.innerHTML = html;
  }
  function move(dl) {
    if (!results.length) return;
    sel = (sel + dl + results.length) % results.length;
    $$('.pal-item').forEach(a => { const on = +a.dataset.i === sel; a.classList.toggle('on', on); a.setAttribute('aria-selected', String(on)); if (on) a.scrollIntoView({ block: 'nearest' }); });
  }
  function go(url) {
    const u = new URL(url, location.href);
    close();
    if (u.pathname === location.pathname && u.hash) { if (location.hash === u.hash && DR.gotoHash) DR.gotoHash(); else location.hash = u.hash; }
    else location.href = u.href;
  }

  function ensureDom() {
    if ($('#pal')) return;
    const el = document.createElement('div');
    el.className = 'pal'; el.id = 'pal'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Search');
    el.innerHTML = `<div class="pal-box"><div class="pal-top"><span aria-hidden="true">🔍</span><input id="pal-q" type="search" placeholder="Search topics, concepts, interview questions…" autocomplete="off" spellcheck="false" aria-label="Search" aria-controls="pal-res"><button class="esc" data-close aria-label="Close search"><kbd>Esc</kbd></button></div>
      <div class="pal-res" id="pal-res" role="listbox"></div>
      <div class="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span><span style="margin-left:auto">Search with <kbd>${KEY}</kbd> or <kbd>/</kbd></span></div></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-close]')) { close(); return; }
      const a = e.target.closest('.pal-item'); if (a) { e.preventDefault(); go(a.getAttribute('href')); }
    });
    el.addEventListener('mousemove', e => { const a = e.target.closest('.pal-item'); if (a && +a.dataset.i !== sel) { sel = +a.dataset.i - 0; move(0); } });
    let t; $('#pal-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(paint, 60); });
    $('#pal-q').addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (results[sel]) go(results[sel].url); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
  }
  function open() {
    ensureDom();
    lastFocus = document.activeElement;
    $('#pal').hidden = false; document.body.classList.add('modal-open');
    const q = $('#pal-q'); q.value = ''; q.focus();
    paint();
    loadAll().then(() => { if (!$('#pal').hidden) paint(); });
  }
  function close() {
    const p = $('#pal'); if (!p || p.hidden) return;
    p.hidden = true; document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  DR.openSearch = open;

  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const p = $('#pal'); if (p && !p.hidden) close(); else open(); }
    else if (e.key === '/' && !typing) { e.preventDefault(); open(); }
  });
})();

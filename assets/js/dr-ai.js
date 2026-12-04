/* PrepStack — "Ask AI": builds a ready-to-paste prompt from what is on the page (topic, section, question)
   so a learner can get a deeper explanation from any free AI assistant. Nothing is sent anywhere by us. */
(function () {
  'use strict';
  const DR = window.DR, { $, $$, esc, plain } = DR;
  const MAX_CTX = 1100;

  const STYLES = [
    { id: 'simple', icon: '🧒', name: 'Explain simply', hint: 'Plain words, an analogy, then the precise definition' },
    { id: 'deep', icon: '🔬', name: 'Deep dive', hint: 'Internals, edge cases, code and misconceptions' },
    { id: 'mock', icon: '🎤', name: 'Mock interviewer', hint: 'Asks you questions one by one and grades answers' },
    { id: 'practice', icon: '🏋️', name: 'Practice problems', hint: 'Problems from easy to hard, solutions at the end' }
  ];
  const TOOLS = [
    { name: 'ChatGPT', url: q => 'https://chatgpt.com/?q=' + encodeURIComponent(q) },
    { name: 'Claude', url: q => 'https://claude.ai/new?q=' + encodeURIComponent(q) },
    { name: 'Perplexity', url: q => 'https://www.perplexity.ai/search?q=' + encodeURIComponent(q) }
  ];

  const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + ' …' : s);
  const bullets = list => (list || []).map(p => '- ' + plain(p)).join('\n');

  /* ctx: { kind: 'topic'|'section'|'question', topic, module, section?, tldr?, points?, question?, answer?, quick? } */
  function subject(c) {
    if (c.kind === 'question') return `this ${c.topic} interview question: "${plain(c.question)}"`;
    if (c.kind === 'section') return `"${c.section}" in ${c.topic}`;
    return `${c.topic} (${c.module})`;
  }
  function context(c) {
    let s = '';
    if (c.kind === 'question') s = `Short answer from my notes:\n${plain(c.answer)}`;
    else if (c.kind === 'section') s = `My notes say: ${plain(c.tldr)}` + (c.points && c.points.length ? `\nKey points:\n${bullets(c.points)}` : '');
    else s = c.quick && c.quick.length ? `My revision notes cover:\n${bullets(c.quick)}` : '';
    return s ? clip(s, MAX_CTX) : '';
  }
  function build(style, c) {
    const subj = subject(c), ctx = context(c);
    const role = `You are a senior engineer and a patient interview coach. I am preparing for a technical interview.`;
    const notes = ctx ? `\n\n${ctx}\n\nUse these notes only as a starting point; correct anything that is wrong or outdated.` : '';
    const ask = {
      simple: `Explain ${subj} so a beginner can understand it.\n1. Start with a one-sentence plain-English explanation.\n2. Give a real-world analogy.\n3. Then give the precise technical explanation an interviewer expects.\n4. Show one small, runnable example if code helps.\n5. End with the 3 most common mistakes people make and a 30-second answer I can say in an interview.`,
      deep: `Give me a deep dive on ${subj}.\nCover: how it works internally, why it was designed that way, trade-offs versus alternatives, edge cases and gotchas, performance implications, and a realistic code example with its output.\nFinish with 5 tricky follow-up questions a senior interviewer might ask, each with a concise model answer.`,
      mock: `Act as my interviewer for ${subj}.\nRules: ask me ONE question at a time and wait for my reply. After each answer, grade it out of 10, say what was missing, give a model answer, then ask a harder follow-up. Start easy and build to senior level. After 6 questions, summarise my strengths, gaps and what to revise.\nAsk the first question now.`,
      practice: `Create 5 practice problems on ${subj}, ordered from easy to hard (include at least one "predict the output" or debugging problem and one design/scenario question).\nList all the problems first, without solutions. Then, under a heading "Solutions", give a step-by-step solution and the key concept tested for each.`
    }[style];
    return `${role}\n\n${ask}${notes}\n\nKeep it concise, use headings and bullet points, and mention the language/framework version if it matters.`;
  }

  let ctxNow = null, styleNow = 'simple', ret = null, edited = false;
  function ensure() {
    if ($('#ai')) return;
    const el = document.createElement('div');
    el.className = 'modal ai-modal'; el.id = 'ai'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ai-t');
    el.innerHTML = `<div class="sheet ai-sheet">
      <div class="sheet-h"><div class="ai-ic" aria-hidden="true">✨</div><div style="min-width:0"><h3 id="ai-t">Ask AI to explain</h3><div class="impl" id="ai-sub"></div></div><button class="icon-btn x" data-ai="close" aria-label="Close">✕</button></div>
      <div class="sheet-b">
        <p class="ai-lead">Pick a style, copy the prompt and paste it into any free AI assistant. You can edit it first.</p>
        <div class="ai-styles" role="radiogroup" aria-label="Prompt style">${STYLES.map(s => `<button role="radio" data-style="${s.id}"><span class="ai-s-ic" aria-hidden="true">${s.icon}</span><b>${s.name}</b><small>${s.hint}</small></button>`).join('')}</div>
        <label class="ai-lbl" for="ai-txt">Your prompt</label>
        <textarea id="ai-txt" class="ai-txt" spellcheck="false"></textarea>
        <div class="ai-acts">
          <button class="ai-copy" data-ai="copy">📋 Copy prompt</button>
          <span class="ai-or">or open in</span>
          ${TOOLS.map((t, i) => `<button class="chip-btn" data-ai="open" data-tool="${i}">${t.name}</button>`).join('')}
        </div>
        <p class="ai-note">“Open in” pre-fills the prompt where the tool supports it, and also copies it so you can paste if it doesn’t. AI answers can be wrong: verify important facts against official docs.</p>
      </div></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', async e => {
      if (e.target === el) return close();
      const st = e.target.closest('[data-style]');
      if (st) { if (st.dataset.style === styleNow) return; if (edited && !confirm('Replace your edited prompt with the new style?')) return; styleNow = st.dataset.style; sync(); return; }
      const b = e.target.closest('[data-ai]'); if (!b) return;
      const text = $('#ai-txt').value;
      if (b.dataset.ai === 'close') close();
      else if (b.dataset.ai === 'copy') DR.toast(await DR.copy(text) ? 'Prompt copied. Paste it into your AI tool' : 'Copy failed. Select the text and copy it');
      else if (b.dataset.ai === 'open') { await DR.copy(text); window.open(TOOLS[+b.dataset.tool].url(text), '_blank', 'noopener'); }
    });
    $('#ai-txt').addEventListener('input', () => { edited = true; });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') {
        const f = $$('button, textarea', el).filter(x => !x.disabled && x.offsetParent);
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }
  function sync() {
    $$('#ai [data-style]').forEach(b => { const on = b.dataset.style === styleNow; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    edited = false;
    $('#ai-txt').value = build(styleNow, ctxNow);
  }
  function open(c) {
    ensure(); ctxNow = c; ret = document.activeElement;
    $('#ai-sub').textContent = c.kind === 'question' ? 'Q: ' + plain(c.question) : c.kind === 'section' ? c.topic + ' › ' + c.section : 'Whole topic: ' + c.topic;
    sync();
    $('#ai').hidden = false; document.body.classList.add('modal-open');
    $('#ai .sheet').scrollTop = 0; $('#ai .ai-copy').focus();
  }
  function close() {
    const m = $('#ai'); if (!m || m.hidden) return;
    m.hidden = true; document.body.classList.remove('modal-open');
    if (ret && ret.focus) ret.focus();
  }
  DR.ai = { open, close, build, STYLES, TOOLS };
})();

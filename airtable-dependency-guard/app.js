(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in (props || {})) { if (k === 'text') e.textContent = props[k]; else if (k === 'class') e.className = props[k]; else e.setAttribute(k, props[k]); } kids.forEach((c) => c != null && e.append(c)); return e; };
  const pretty = (x) => JSON.stringify(x, null, 2);
  let tab = 'findings', timer = 0, EXAMPLE = '';

  async function load() {
    const get = async (f) => (await fetch('fixtures/' + f)).text();
    const [b, n, m, c] = await Promise.all(['base.json', 'n8n.json', 'make.json', 'changes.json'].map(get));
    $('schema').value = pretty(JSON.parse(b)); $('n8n').value = pretty(JSON.parse(n)); $('make').value = pretty(JSON.parse(m));
    EXAMPLE = pretty(JSON.parse(c)); $('changes').value = EXAMPLE;
    fillBuilder(); run();
  }
  function fillBuilder() {
    const sel = $('b-item'); sel.replaceChildren();
    try {
      const s = JSON.parse($('schema').value);
      for (const t of s.tables) {
        sel.append(el('option', { value: t.id, text: 'Table: ' + t.name + ' (' + t.id + ')' }));
        for (const f of t.fields) sel.append(el('option', { value: f.id, text: '  Field: ' + t.name + ' / ' + f.name + ' (' + f.id + ')' }));
      }
    } catch (e) { /* schema not valid JSON yet */ }
  }
  function parse(id, label) {
    try { return JSON.parse($(id).value); } catch (e) { throw new Error(label + ' is not valid JSON: ' + e.message); }
  }
  function compute() {
    const schema = parse('schema', 'The schema');
    const files = [];
    if ($('use-n8n').checked) files.push(parse('n8n', 'The n8n workflow'));
    if ($('use-make').checked) files.push(parse('make', 'The Make blueprint'));
    const changes = parse('changes', 'The changes list');
    if (!Array.isArray(changes)) throw new Error('The changes list must be a JSON array.');
    return window.DG.analyze(schema, files, changes);
  }
  function run() {
    const sum = $('summary'), panel = $('panel'); sum.replaceChildren(); panel.replaceChildren();
    let result;
    try { result = compute(); } catch (e) { sum.append(el('div', { class: 'err', text: e.message })); return; }
    let breaking = 0, warning = 0;
    result.results.forEach((r) => r.impacts.forEach((h) => (h.severity === 'breaking' ? breaking++ : warning++)));
    sum.append(el('p', {}, el('span', { class: 'pill ' + (breaking ? 'breaking' : 'ok'), text: breaking + ' breaking' }), ' ', el('span', { class: 'pill warning', text: warning + ' warning' }), ' ',
      el('span', { class: 'note', text: ' across ' + result.results.length + ' proposed change(s)' + (result.warnings.length ? ', ' + result.warnings.length + ' input warning(s)' : '') })));
    if (tab === 'findings') {
      result.warnings.forEach((w) => panel.append(el('div', { class: 'issue note', text: 'Warning: ' + w })));
      if (!result.results.length) panel.append(el('p', { class: 'note', text: 'No changes detected.' }));
      for (const r of result.results) {
        panel.append(el('h3', { text: r.name + '  ' + JSON.stringify(r.change) }));
        if (!r.impacts.length) { panel.append(el('p', { class: 'note', text: 'No known dependents.' })); continue; }
        const body = el('tbody');
        r.impacts.forEach((h) => body.append(el('tr', {}, el('td', {}, el('span', { class: 'pill ' + h.severity, text: h.severity })), el('td', { text: h.kind + ' ' + h.id }), el('td', { text: h.path.join(' → ') }))));
        panel.append(el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { text: 'Severity' }), el('th', { text: 'Affected' }), el('th', { text: 'Path' }))), body)));
      }
    } else if (tab === 'html') {
      const f = el('iframe', { title: 'HTML report', sandbox: '', style: 'width:100%;height:420px;border:1px solid #d6dce6;border-radius:6px;background:#fff' });
      f.srcdoc = window.DG.report(result, 'html'); panel.append(f);
    } else {
      panel.append(el('pre', { class: 'out', text: window.DG.report(result, tab) }));
    }
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 250); };
  ['schema', 'n8n', 'make', 'changes'].forEach((id) => $(id).addEventListener('input', () => { if (id === 'schema') fillBuilder(); later(); }));
  ['use-n8n', 'use-make'].forEach((id) => $(id).addEventListener('change', run));
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab; document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); run();
  }));
  $('b-add').addEventListener('click', () => {
    let list; try { list = JSON.parse($('changes').value); if (!Array.isArray(list)) throw 0; } catch (e) { list = []; }
    const ch = { id: $('b-item').value, kind: $('b-kind').value }, to = $('b-to').value.trim();
    if (to) ch.to = ch.kind === 'options' ? to.split(',').map((x) => x.trim()) : to;
    list.push(ch); $('changes').value = pretty(list); run();
  });
  $('b-reset').addEventListener('click', () => { $('changes').value = EXAMPLE; run(); });
  [['01-markdown-report', 'Markdown report from the CLI: deleting Orders / Name'], ['02-json-report', 'The same analysis as JSON'], ['03-input-error-exit', 'Input errors print usage and exit non-zero'],
   ['04-test-run', 'The test suite: 30 passed'], ['05-html-report', 'The HTML report in a browser']].forEach(([f, cap]) =>
    $('gallery').append(el('figure', {}, el('a', { href: 'media/' + f + '.png' }, el('img', { src: 'media/' + f + '.png', alt: cap, loading: 'lazy' })), el('figcaption', { text: cap }))));
  load();
})();

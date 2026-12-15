(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in (props || {})) { if (k === 'text') e.textContent = props[k]; else if (k === 'class') e.className = props[k]; else e.setAttribute(k, props[k]); } kids.forEach((c) => c != null && e.append(c)); return e; };
  const PROJECTS = [
    ['lantern', 'Lantern Run: the sample project that ships with Release Guard', 'Planted problems on purpose. Click a row to see the flagged line.'],
    ['faults_references', 'Test project: broken references', 'Missing files, a missing inherited scene, an unknown UID and a script that does not parse.'],
    ['faults_deprecated', 'Test project: removed and deprecated GDScript APIs', 'Godot 3 style code that no longer compiles in Godot 4.'],
    ['faults_project_settings', 'Test project: project settings', 'Missing main scene, autoload and resources named in project.godot.'],
    ['faults_export_presets', 'Test project: export presets', 'Empty export filters, missing icon and a listed file that does not exist.'],
    ['faults_translations', 'Test project: translations', 'Keys with no text for a locale and keys used in code but in no table.'],
    ['faults_imports', 'Test project: imports', 'A file with no .import and import files without a source.'],
  ];
  const GLOSS = {
    missing_reference: 'A scene, resource or script path points to a file that does not exist.', missing_inherited_scene: 'The base scene of an inherited scene is missing.',
    unknown_uid: 'A UID-only reference matches no file.', unused_asset: 'Nothing references this file by path or UID.', missing_translation: 'A translation key has no text for a locale.',
    unknown_translation_key: 'tr() uses a key that is in no translation table.', export_missing_file: 'A file the game uses will not be in the export.',
    export_filter_empty: 'An export preset filter selects nothing.', missing_icon: 'A preset icon path does not exist.', unset_icon: 'No project icon is set for a preset that uses one.',
    missing_main_scene: 'The main scene is missing.', oversized_texture: 'Texture is larger than the size limit.', missing_import: 'An importable file has no .import file.',
    orphan_import: 'An .import file has no source file.', removed_api: 'Removed in Godot 4: this will not compile.', deprecated_api: 'Deprecated: still works but should be replaced.',
    script_parse_error: 'The script does not compile with the running Godot.', missing_autoload: 'An autoload points to a missing script.', missing_project_resource: 'project.godot names a missing resource.',
  };
  let report = null, slug = 'lantern', fmt = 'json', srcCache = {};

  function fillProjects() { PROJECTS.forEach(([v, t]) => $('proj').append(el('option', { value: v, text: t }))); }
  async function loadProject() {
    slug = $('proj').value;
    $('proj-note').textContent = PROJECTS.find((p) => p[0] === slug)[2];
    report = await (await fetch('reports/' + slug + '/report.json')).json();
    const head = $('head'); head.replaceChildren();
    const s = report.summary;
    head.append(el('p', { class: 'stats' }, el('span', { class: 'badge ' + report.result, text: report.result.toUpperCase() }), ' ',
      el('span', { text: s.errors + ' errors' }), el('span', { text: s.warnings + ' warnings' }), el('span', { text: s.infos + ' info' }), el('span', { text: s.files_scanned + ' files scanned' }),
      el('span', { class: 'note', text: report.project + ' · Godot ' + report.godot_version + ' · Release Guard ' + report.version })));
    const sel = $('f-check'); sel.replaceChildren(el('option', { value: '', text: 'All checks' }));
    report.checks.forEach((c) => sel.append(el('option', { value: c, text: c })));
    $('src-box').hidden = true;
    renderRows(); renderFormat();
  }
  function renderRows() {
    const body = $('rows'); body.replaceChildren();
    const sev = { error: $('s-error').checked, warning: $('s-warning').checked, info: $('s-info').checked };
    const chk = $('f-check').value, q = $('f-search').value.trim().toLowerCase();
    const list = report.findings.filter((f) => sev[f.severity] && (!chk || f.check === chk) && (!q || (f.path + ' ' + f.code + ' ' + f.message).toLowerCase().includes(q)));
    if (!list.length) body.append(el('tr', {}, el('td', { colspan: 4, class: 'note', text: report.findings.length ? 'No findings match the filters.' : 'No findings.' })));
    list.forEach((f) => {
      const loc = f.path + (f.line ? ':' + f.line : '');
      const tr = el('tr', { class: 'f', tabindex: '0', title: GLOSS[f.code] || '' },
        el('td', {}, el('span', { class: 'pill ' + f.severity, text: f.severity })), el('td', { class: 'mono', text: f.code }), el('td', { class: 'mono', text: loc }), el('td', { text: f.message }));
      const open = () => { document.querySelectorAll('tr.sel').forEach((x) => x.classList.remove('sel')); tr.classList.add('sel'); showSource(f); };
      tr.addEventListener('click', open); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
      body.append(tr);
    });
  }
  async function showSource(f) {
    const box = $('src-box'), pre = $('src'); box.hidden = false; pre.replaceChildren();
    $('src-title').textContent = (GLOSS[f.code] ? f.code + ': ' + GLOSS[f.code] : f.code) + '  (' + f.path + (f.line ? ':' + f.line : '') + ')';
    if (slug !== 'lantern') { pre.append(el('span', { text: 'Source view is available for the Lantern Run sample project only.' })); return; }
    const rel = f.path.replace('res://', '');
    if (!(rel in srcCache)) { try { const r = await fetch('sample/' + rel); srcCache[rel] = r.ok ? await r.text() : null; } catch (e) { srcCache[rel] = null; } }
    const txt = srcCache[rel];
    if (txt === null) { pre.append(el('span', { text: rel + ' is not in the sample: that is exactly what the finding says (or this finding is about a binary file).' })); return; }
    txt.split('\n').forEach((ln, i) => pre.append(el('span', { class: i + 1 === f.line ? 'hl' : '', text: String(i + 1).padStart(3, ' ') + '  ' + ln })));
    const hl = pre.querySelector('.hl'); if (hl) pre.scrollTop = Math.max(0, hl.offsetTop - 80);
  }
  async function renderFormat() {
    const p = $('fmt-panel'); p.replaceChildren();
    if (fmt === 'html') { p.append(el('iframe', { class: 'rep', title: 'HTML report', sandbox: '', src: 'reports/' + slug + '/report.html' })); return; }
    const t = await (await fetch('reports/' + slug + '/report.' + fmt)).text();
    p.append(el('pre', { class: 'out', text: t }));
  }
  ['s-error', 's-warning', 's-info', 'f-check'].forEach((id) => $(id).addEventListener('change', renderRows));
  $('f-search').addEventListener('input', renderRows);
  $('proj').addEventListener('change', loadProject);
  document.querySelectorAll('[data-fmt]').forEach((b) => b.addEventListener('click', () => { fmt = b.dataset.fmt; document.querySelectorAll('[data-fmt]').forEach((x) => x.setAttribute('aria-selected', String(x === b))); renderFormat(); }));
  [['01-editor-dock-results', 'The Release Guard dock in the Godot 4.3 editor after Run checks'], ['02-editor-errors-filter', 'The dock with warnings filtered out: errors only'], ['03-editor-export-menu', 'Export the report as JSON, HTML or Markdown'],
   ['04-cli-terminal-output', 'The headless command-line run with exit code 1'], ['05-html-report', 'The exported HTML report in a browser']].forEach(([f, cap]) =>
    $('gallery').append(el('figure', {}, el('a', { href: 'media/' + f + '.png' }, el('img', { src: 'media/' + f + '.png', alt: cap, loading: 'lazy' })), el('figcaption', { text: cap }))));
  fillProjects(); loadProject();
})();

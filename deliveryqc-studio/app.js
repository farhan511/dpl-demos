(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in (props || {})) { if (k === 'text') e.textContent = props[k]; else if (k === 'class') e.className = props[k]; else e.setAttribute(k, props[k]); } kids.forEach((c) => c != null && e.append(c)); return e; };

  // Fields in the order of the shipped example.yaml: [key, kind]
  const FIELDS = [['container', 's'], ['video_codec', 's'], ['profile', 's'], ['resolution', 'res'], ['aspect', 's'], ['frame_rate', 'rate'], ['variable_rate', 'b'], ['scan', 's'],
    ['drop_frame', 'b'], ['duration', 'n'], ['duration_tolerance', 'n'], ['audio_tracks', 'i'], ['audio_codec', 's'], ['channels', 'i'], ['layout', 's'], ['sample_rate', 'i'],
    ['lufs', 'n'], ['lufs_tolerance', 'n'], ['true_peak', 'n'], ['subtitles', 'b'], ['subtitle_format', 's'], ['filename', 's']];
  const DEFAULT = { container: 'mp4', video_codec: 'h264', profile: 'High', resolution: [1280, 720], aspect: '16:9', frame_rate: 24, variable_rate: false, scan: 'progressive',
    duration: 8, duration_tolerance: 0.05, audio_tracks: 1, audio_codec: 'aac', channels: 2, sample_rate: 48000, lufs: -23, lufs_tolerance: 1, true_peak: -1, filename: '[A-Za-z0-9_-]+\\.mp4' };
  const EXAMPLE_VALUES = { layout: 'stereo', drop_frame: false, subtitles: true, subtitle_format: 'mov_text' };
  let measured = {}, spec = {}, selected = null;

  const pyStr = (v) => (v === true ? 'True' : v === false ? 'False' : v === null ? 'None' : Array.isArray(v) ? '[' + v.join(', ') + ']' : String(v));
  function rate(v) { const s = String(v); if (s.includes('/')) { const [a, b] = s.split('/'); return parseFloat(a) / parseFloat(b); } return parseFloat(s); }

  // ---- profile form -----------------------------------------------------------------------------
  const inputs = {};
  function buildForm() {
    const root = $('fields'); root.replaceChildren();
    FIELDS.forEach(([key, kind]) => {
      const on = el('input', { type: 'checkbox', 'aria-label': 'Require ' + key });
      let box;
      if (kind === 'b') { box = el('select', { 'aria-label': key }, el('option', { value: 'true', text: 'true' }), el('option', { value: 'false', text: 'false' })); }
      else box = el('input', { type: 'text', 'aria-label': key, spellcheck: 'false' });
      const init = key in DEFAULT ? DEFAULT[key] : EXAMPLE_VALUES[key];
      on.checked = key in DEFAULT;
      setBox(box, kind, init); box.disabled = !on.checked;
      on.addEventListener('change', () => { box.disabled = !on.checked; update(); });
      box.addEventListener('input', update); box.addEventListener('change', update);
      inputs[key] = { on, box, kind };
      root.append(el('div', { class: 'field' }, on, el('label', { text: key }), box));
    });
  }
  function setBox(box, kind, v) {
    if (kind === 'b') box.value = String(v); else if (kind === 'res') box.value = v[0] + 'x' + v[1]; else box.value = String(v);
  }
  function readSpec() {
    const s = {};
    for (const [key, kind] of FIELDS) {
      const { on, box } = inputs[key]; if (!on.checked) continue;
      const raw = box.value.trim();
      const bad = () => { throw new Error('Invalid ' + key); };
      if (kind === 's') { if (key === 'filename') { try { new RegExp(raw); } catch (e) { bad(); } } s[key] = raw; }
      else if (kind === 'b') s[key] = raw === 'true';
      else if (kind === 'res') { const m = /^(\d+)\s*[x,]\s*(\d+)$/.exec(raw); if (!m || +m[1] <= 0 || +m[2] <= 0) bad(); s[key] = [+m[1], +m[2]]; }
      else if (kind === 'rate') { const r = rate(raw); if (!isFinite(r) || r <= 0) bad(); s[key] = /^[\d.]+$/.test(raw) ? parseFloat(raw) : raw; }
      else if (kind === 'i') { if (!/^-?\d+$/.test(raw)) bad(); const n = parseInt(raw, 10); if (n < 0) bad(); s[key] = n; }
      else { const n = parseFloat(raw); if (!isFinite(n) || (key !== 'lufs' && key !== 'true_peak' && n < 0)) bad(); s[key] = n; }
    }
    if (!Object.keys(s).length) throw new Error('Expected a nonempty profile mapping');
    return s;
  }

  // ---- the checks (same rules as qc.inspect, applied to the measured values) --------------------
  function typed(key, v) {
    if (v === 'True') return true; if (v === 'False') return false; if (v === 'None') return null;
    if (key === 'resolution') return JSON.parse(v);
    if (['channels', 'sample_rate', 'audio_tracks'].includes(key)) return parseInt(v, 10);
    return v;
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function evaluate(rows, s) {
    const out = [];
    const subs = rows.some(([n]) => /^S\d+ /.test(n)) || rows.find(([n]) => n === 'subtitles')[1] === 'True';
    for (const [name, value] of rows) {
      const m = /^([AS]\d+) (.+)$/.exec(name), key = m ? m[2] : name, v = value;
      let exp = '', ok = true;
      const eq = () => { exp = key in s ? pyStr(s[key]) : ''; ok = !(key in s) || same(typed(key, v), s[key]); };
      switch (key) {
        case 'filename': { const p = s.filename || '.*'; exp = p; ok = new RegExp('^(?:' + p + ')$').test(v); break; }
        case 'timecode': break;
        case 'duration (s)': { const t = s.duration_tolerance === undefined ? 0.05 : s.duration_tolerance; if ('duration' in s) { exp = s.duration + ' ± ' + t; ok = Math.abs(parseFloat(v) - s.duration) <= t; } break; }
        case 'frame_rate': if ('frame_rate' in s) { exp = pyStr(s.frame_rate); ok = Math.abs(rate(v) - rate(s.frame_rate)) < 0.001; } break;
        case 'black': case 'freeze': exp = 'no starts (s)'; ok = v === 'none'; break;
        case 'audio_tracks': if ('audio_tracks' in s) eq(); else { exp = '≥1'; ok = parseInt(v, 10) >= 1; } break;
        case 'sample peak (dBFS)': exp = '< 0'; ok = parseFloat(v) < 0; break;
        case 'LUFS': { const t = s.lufs_tolerance === undefined ? 1 : s.lufs_tolerance; if ('lufs' in s) { exp = s.lufs + ' ± ' + t; ok = Math.abs(parseFloat(v) - s.lufs) <= t; } break; }
        case 'LRA (LU)': break;
        case 'true peak (dBTP)': if ('true_peak' in s) { exp = pyStr(s.true_peak); ok = parseFloat(v) <= s.true_peak; } break;
        case 'subtitles': if ('subtitle_format' in s && !('subtitles' in s)) { exp = 'True'; ok = v === 'True'; } else eq(); break;
        case 'overlaps': exp = '0'; ok = parseInt(v, 10) === 0; break;
        default: eq();
      }
      out.push([name, value, exp, ok]);
    }
    return out;
  }

  // ---- render ----------------------------------------------------------------------------------
  function update() {
    const err = $('spec-err'); err.replaceChildren();
    try { spec = readSpec(); } catch (e) { err.append(el('div', { class: 'err', text: e.message + '. The tool would stop with this message and exit code 2.' })); return; }
    const body = $('files'); body.replaceChildren();
    let passed = 0, names = Object.keys(measured);
    if (!selected || !measured[selected]) selected = names[0];
    names.forEach((n) => {
      const rows = evaluate(measured[n], spec), fails = rows.filter((r) => !r[3]);
      if (!fails.length) passed++;
      const tr = el('tr', { class: 'pickrow' + (n === selected ? ' fsel' : ''), tabindex: '0' }, el('td', { class: 'mono', text: n }),
        el('td', {}, el('span', { class: 'pill ' + (fails.length ? 'fail' : 'pass'), text: fails.length ? 'FAIL' : 'PASS' })), el('td', { text: fails.map((r) => r[0]).join(', ') || 'none' }));
      const pick = () => { selected = n; update(); };
      tr.addEventListener('click', pick); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(); });
      body.append(tr);
    });
    $('summary').textContent = names.length + ' files · ' + passed + ' passed · ' + (names.length - passed) + ' failed';
    $('detail-title').textContent = selected + ' (click a file above)';
    const d = $('detail'); d.replaceChildren();
    evaluate(measured[selected], spec).forEach(([a, b, c, ok]) => d.append(el('tr', { class: ok ? '' : 'row-fail' }, el('td', { text: a }), el('td', { class: 'mono', text: b }), el('td', { class: 'mono', text: c }), el('td', {}, el('span', { class: 'pill ' + (ok ? 'pass' : 'fail'), text: ok ? 'PASS' : 'FAIL' })))));
  }
  $('reset').addEventListener('click', () => { buildForm(); update(); });

  [['01-terminal-batch', 'The command, the summary line and exit status 1'], ['02-report-pass', 'HTML report: a passing master'], ['03-report-frame-rate', 'A 23.976 fps file fails the 24 fps requirement'],
   ['04-report-black-freeze', 'Black and freeze detected on a slate'], ['05-report-audio', 'Loudness and peak failures'], ['06-report-subtitles', 'Subtitle overlap found']].forEach(([f, cap]) =>
    $('gallery').append(el('figure', {}, el('a', { href: 'media/' + f + '.png' }, el('img', { src: 'media/' + f + '.png', alt: cap, loading: 'lazy' })), el('figcaption', { text: cap }))));
  buildForm();
  fetch('real/measured.json').then((r) => r.json()).then((j) => { measured = j; update(); });
})();

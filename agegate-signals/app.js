(function () {
  'use strict';
  const A = window.AgeGate;
  const $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    for (const k in (props || {})) { if (k === 'text') e.textContent = props[k]; else if (k === 'class') e.className = props[k]; else e.setAttribute(k, props[k]); }
    kids.forEach((c) => c != null && e.append(c));
    return e;
  };
  const fill = (sel, items) => items.forEach(([v, t]) => sel.append(el('option', { value: v, text: t })));

  // ---- state ------------------------------------------------------------------------------
  let policy = A.sampleConfig();
  let service = null, lastResult = null, permissions = null, pending = 0;

  // ---- form setup -------------------------------------------------------------------------
  fill($('sim-bracket'), [[2, 'Age 13 to 15'], [1, 'Under 13'], [3, 'Age 16 to 17'], [4, 'Adult (18+)'], [0, 'Unknown']]);
  fill($('sim-status'), A.Status.map((s) => [s, s]));
  fill($('sim-error'), A.ErrorKind.map((s) => [s, s === 'None' ? 'None (successful answer)' : s]));
  [['Supervised', 1], ['ApprovalRequired', 2], ['CommunicationLimits', 4]].forEach(([n, v]) =>
    $('sim-controls').append(el('label', { class: 'chk' }, el('input', { type: 'checkbox', 'data-flag': v, class: 'sim-flag' }), n)));
  fill($('gp-status'), ['Verified', 'Supervised', 'SupervisedApprovalPending', 'SupervisedApprovalDenied', 'Unknown', 'None'].map((s) => [s, s]));
  fill($('gp-fail'), [['None', 'None (successful answer)'], ['PlayNotFound', 'Play Store / services not found'], ['PlayOutdated', 'Play Store / services outdated'],
    ['Network', 'Network error'], ['Transient', 'Transient client error'], ['Internal', 'Internal error'], ['ApiNotAvailable', 'API not available']]);
  fill($('ap-status'), [['sharing', 'sharing (user shared a range)'], ['declined', 'declined'], ['unavailable', 'unavailable'], ['error', 'error']]);
  fill($('ap-decl'), [['self', 'self declared'], ['guardian', 'guardian declared'], ['', 'not stated']]);
  [['communicationLimits', 'communicationLimits'], ['approvalRequired', 'approvalRequired']].forEach(([v, n]) =>
    $('ap-controls').append(el('label', { class: 'chk' }, el('input', { type: 'checkbox', 'data-ctl': v, class: 'ap-flag' }), n)));

  const num = (id) => { const v = $(id).value.trim(); return v === '' ? null : parseInt(v, 10); };
  function simSettings() {
    let flags = 0; document.querySelectorAll('.sim-flag').forEach((c) => { if (c.checked) flags |= parseInt(c.dataset.flag, 10); });
    return { bracket: parseInt($('sim-bracket').value, 10), status: $('sim-status').value, parentalControls: flags,
      error: $('sim-error').value, delayMs: Math.max(0, parseInt($('delay').value, 10) || 0), neverRespond: $('never').checked };
  }
  function playSettings() {
    return { userStatus: $('gp-status').value, ageLower: num('gp-lo'), ageUpper: num('gp-hi'), failureKind: $('gp-fail').value,
      delayMs: Math.max(0, parseInt($('delay').value, 10) || 0), neverRespond: $('never').checked };
  }
  function applePayloadFromFields() {
    const st = $('ap-status').value, parts = ['status=' + st];
    if (st === 'sharing') {
      if ($('ap-decl').value) parts.push('declaration=' + $('ap-decl').value);
      if (num('ap-lo') !== null) parts.push('lower=' + num('ap-lo'));
      if (num('ap-hi') !== null) parts.push('upper=' + num('ap-hi'));
      const c = []; document.querySelectorAll('.ap-flag').forEach((x) => { if (x.checked) c.push(x.dataset.ctl); });
      if (c.length) parts.push('controls=' + c.join(','));
    } else if (st === 'declined') parts.push('message=The user declined to share their age range.');
    return parts.join(';');
  }
  function appleSettings() {
    return { payload: $('ap-payload').value, delayMs: Math.max(0, parseInt($('delay').value, 10) || 0), neverRespond: $('never').checked };
  }
  function syncApple() { $('ap-payload').value = applePayloadFromFields(); }

  function buildProviders() {
    const src = $('source').value, list = [];
    if (src === 'Simulator') list.push(A.simulatorProvider(simSettings));
    else if (src === 'GooglePlay') list.push(A.playProvider(playSettings));
    else if (src === 'Apple') list.push(A.appleProvider(appleSettings));
    list.push(A.fallbackProvider());
    return list;
  }
  function options() {
    const t = parseFloat($('opt-timeout').value);
    return { timeoutSeconds: isFinite(t) ? t : 10, cacheForSession: $('opt-cache').checked, cancelOnBackground: $('opt-bg').checked };
  }
  // The runner builds its service once per scene; the demo rebuilds it whenever providers or options change.
  function newService(why) {
    service = new A.AgeGateService(buildProviders(), options());
    service.onResultReady = (r) => log('ResultReady: ' + A.resultText(r), r.isSuccess ? 'g' : 'e');
    if (why) log('Service created (' + why + ')');
  }

  // ---- log ----------------------------------------------------------------------------------
  const t0 = performance.now();
  function log(msg, cls) {
    const line = el('div', {}, el('span', { class: 't', text: '+' + ((performance.now() - t0) / 1000).toFixed(2) + 's ' }), el('span', { class: cls || '', text: msg }));
    $('log').append(line); $('log').scrollTop = $('log').scrollHeight;
  }

  // ---- policy table -------------------------------------------------------------------------
  const BITS = [[1, 'Under 13'], [2, '13 to 15'], [4, '16 to 17'], [8, '18 and over'], [16, 'Unknown']];
  function renderRules() {
    const body = $('rules'); body.replaceChildren();
    policy.rules.forEach((rule, i) => {
      const name = el('input', { type: 'text', value: rule.feature, 'aria-label': 'Feature id for rule ' + (i + 1) });
      name.addEventListener('input', () => { rule.feature = name.value; changed(); });
      const tr = el('tr', {}, el('td', {}, name));
      BITS.forEach(([bit, label]) => {
        const cb = el('input', { type: 'checkbox', 'aria-label': 'Rule ' + (i + 1) + ': ' + label });
        cb.checked = (rule.brackets & bit) !== 0;
        cb.addEventListener('change', () => { rule.brackets = cb.checked ? rule.brackets | bit : rule.brackets & ~bit; changed(); });
        tr.append(el('td', { class: 'c' }, cb));
      });
      const eff = el('select', { 'aria-label': 'Effect for rule ' + (i + 1), style: 'width:auto' }, el('option', { text: 'Allow' }), el('option', { text: 'Deny' }));
      eff.value = rule.effect; eff.addEventListener('change', () => { rule.effect = eff.value; changed(); });
      const del = el('button', { class: 'small', type: 'button', 'aria-label': 'Remove rule ' + (i + 1), text: 'x' });
      del.addEventListener('click', () => { policy.rules.splice(i, 1); renderRules(); changed(); });
      tr.append(el('td', {}, eff), el('td', {}, del));
      body.append(tr);
    });
    $('default-effect').value = policy.defaultEffect;
  }
  function changed() { renderIssues(); renderOutput(); }

  function renderIssues() {
    const box = $('issues'); box.replaceChildren();
    const issues = A.validate(policy);
    if (!issues.length) box.append(el('div', { class: 'issue Info', text: 'No issues: every feature has a rule for every bracket and no rules conflict.' }));
    issues.forEach((i) => box.append(el('div', { class: 'issue ' + i.severity, text: i.severity + ': ' + i.text })));
  }

  // ---- output -------------------------------------------------------------------------------
  const pill = (allowed) => el('span', { class: 'pill ' + (allowed ? 'allow' : 'deny'), text: allowed ? 'Allowed' : 'Denied' });
  function renderOutput() {
    const bracket = lastResult ? lastResult.bracket : A.Bracket.Unknown;
    permissions = A.evaluate(policy, bracket); // runner: Awake evaluates Unknown; refresh evaluates the result
    const r = $('result'); r.replaceChildren();
    const rows = lastResult ? [
      ['Bracket', A.BracketName[lastResult.bracket] + ' (' + A.BracketLabel[lastResult.bracket] + ')'],
      ['Status', lastResult.status],
      ['Parental controls', A.controlsText(lastResult.parentalControls)],
      ['Source', lastResult.source],
      ['Age range', lastResult.ageLower === null && lastResult.ageUpper === null ? 'not reported' : (lastResult.ageLower === null ? '' : lastResult.ageLower) + ' to ' + (lastResult.ageUpper === null ? 'or older' : lastResult.ageUpper)],
      ['Error', lastResult.error === 'None' ? 'none' : lastResult.error + ': ' + lastResult.errorMessage],
      ['From cache', lastResult.fromCache ? 'yes' : 'no'],
      ['UTC time', lastResult.ts.toISOString().replace('T', ' ').slice(0, 19)],
    ] : [['Bracket', 'Unknown (no request yet; features are evaluated for Unknown, as the runner does in Awake)']];
    rows.forEach(([k, v]) => r.append(el('dt', { text: k }), el('dd', { text: String(v) })));

    const body = $('perms'); body.replaceChildren();
    const feats = A.features(policy);
    if (!feats.length) body.append(el('tr', {}, el('td', { colspan: 4, class: 'note', text: 'No features in the policy.' })));
    feats.forEach((f) => {
      const d = permissions.decisions[f];
      body.append(el('tr', {}, el('td', { text: f }), el('td', {}, pill(d.allowed)), el('td', { text: d.reason }), el('td', { class: 'c', text: String(d.matched) })));
    });
    // matrix: every feature across every bracket (the Inspector permission table)
    const order = [A.Bracket.Under13, A.Bracket.Age13To15, A.Bracket.Age16To17, A.Bracket.Adult, A.Bracket.Unknown];
    const head = el('tr', {}, el('th', { text: 'Feature' }));
    order.forEach((b) => head.append(el('th', { class: 'c' + (b === bracket ? ' cur' : ''), text: ['<13', '13-15', '16-17', '18+', 'Unknown'][order.indexOf(b)] })));
    $('matrix-h').replaceChildren(head);
    const mb = $('matrix'); mb.replaceChildren();
    feats.forEach((f) => {
      const tr = el('tr', {}, el('td', { text: f }));
      order.forEach((b) => { const ok = A.decide(policy, f, b).allowed; tr.append(el('td', { class: 'c ' + (ok ? 'allow' : 'deny') + (b === bracket ? ' cur' : ''), text: ok ? 'Allow' : 'Deny' })); });
      mb.append(tr);
    });
  }

  // ---- actions ------------------------------------------------------------------------------
  async function refresh(force) {
    if (!service) newService('first request');
    const label = 'RefreshAsync(' + (force ? 'forceRefresh: true' : '') + ')';
    log(label + ' called' + (service.inFlight ? ' (joins the request already running)' : ''));
    pending++; $('busy').textContent = 'Waiting for the provider...';
    const svc = service;
    try {
      const res = await svc.requestAsync(force);
      if (svc !== service) { log('Result ignored: the settings changed while this request was running.'); return; }
      if (res.fromCache) log('Cache hit, no providers asked (ResultReady is not raised).');
      lastResult = res;
      renderOutput();
      const p = permissions.decisions, summary = A.features(policy).map((f) => f + '=' + (p[f].allowed ? 'ALLOWED' : 'denied')).join(', ');
      log('Completed -> ' + summary, 'g');
    } finally { pending--; if (!pending) $('busy').textContent = ''; }
  }

  function rebuild(why) { if (service && service.inFlightToken) service.inFlightToken.cancel(); newService(why); }
  ['source', 'sim-bracket', 'sim-status', 'sim-error', 'gp-status', 'gp-fail', 'gp-lo', 'gp-hi', 'delay', 'never', 'opt-timeout', 'opt-cache', 'opt-bg'].forEach((id) =>
    $(id).addEventListener('change', () => { if (['ap-status'].includes(id)) syncApple(); rebuild('settings changed; session cache cleared'); }));
  document.querySelectorAll('.sim-flag').forEach((c) => c.addEventListener('change', () => rebuild('settings changed; session cache cleared')));
  ['ap-status', 'ap-decl', 'ap-lo', 'ap-hi'].forEach((id) => $(id).addEventListener('input', () => { syncApple(); rebuild('settings changed; session cache cleared'); }));
  document.querySelectorAll('.ap-flag').forEach((c) => c.addEventListener('change', () => { syncApple(); rebuild('settings changed; session cache cleared'); }));
  $('ap-payload').addEventListener('input', () => rebuild('payload edited; session cache cleared'));
  $('source').addEventListener('change', () => {
    document.querySelectorAll('.src').forEach((s) => (s.hidden = s.id !== 'src-' + $('source').value));
  });
  $('go').addEventListener('click', () => refresh(false));
  $('go-force').addEventListener('click', () => refresh(true));
  $('bg').addEventListener('click', () => { if (!service) newService(); log('OnApplicationPause(true) -> NotifyApplicationPaused'); service.notifyApplicationPaused(true); });
  $('clear').addEventListener('click', () => { if (!service) newService(); service.clearCache(); log('ClearCache(): cached answer forgotten, the next request asks the providers again.'); });
  $('add-rule').addEventListener('click', () => { policy.rules.push({ feature: 'new_feature', brackets: 8, effect: 'Allow' }); renderRules(); changed(); });
  $('reset-rules').addEventListener('click', () => { policy = A.sampleConfig(); renderRules(); changed(); log('Policy reset to the sample config.'); });
  $('default-effect').addEventListener('change', () => { policy.defaultEffect = $('default-effect').value; changed(); });

  // ---- presets (the Editor simulator window's presets) --------------------------------------
  function setSim(o) {
    $('source').value = 'Simulator'; $('source').dispatchEvent(new Event('change'));
    $('sim-bracket').value = String(o.bracket); $('sim-status').value = o.status; $('sim-error').value = o.error || 'None';
    document.querySelectorAll('.sim-flag').forEach((c) => (c.checked = (o.controls & parseInt(c.dataset.flag, 10)) !== 0));
    $('delay').value = o.delay || 0; $('never').checked = !!o.never;
  }
  const PRESETS = [
    ['Child (under 13)', { bracket: 1, status: 'Verified', controls: 0 }],
    ['Teen 13-15, supervised', { bracket: 2, status: 'Supervised', controls: 1 }],
    ['Teen 16-17', { bracket: 3, status: 'Verified', controls: 0 }],
    ['Adult 18+', { bracket: 4, status: 'Verified', controls: 0 }],
    ['User declined', { bracket: 4, status: 'Verified', controls: 0, error: 'UserDeclined' }],
    ['Play services outdated', { bracket: 4, status: 'Verified', controls: 0, error: 'PlayServicesOutdated' }],
    ['API unavailable', { bracket: 4, status: 'Verified', controls: 0, error: 'ApiUnavailable' }],
    ['Network error', { bracket: 4, status: 'Verified', controls: 0, error: 'NetworkError' }],
    ['No answer (timeout)', { bracket: 4, status: 'Verified', controls: 0, never: true }],
  ];
  PRESETS.forEach(([name, o]) => {
    const b = el('button', { type: 'button', text: name });
    b.addEventListener('click', () => { setSim(o); rebuild('preset "' + name + '"'); refresh(true); });
    $('presets').append(b);
  });

  // ---- gallery ------------------------------------------------------------------------------
  [['01-config-rule-check-warning', 'Config asset with the rule check and the Editor simulator window'],
   ['02-config-permission-table', 'Config asset: the permission table for every bracket'],
   ['03-test-runner-153-pass', 'Unity Test Runner: EditMode tests passing'],
   ['04-playmode-teen-13-15', 'Play mode: teen 13 to 15 result with chat, purchases and ads denied, leaderboards allowed'],
   ['05-playmode-under-13', 'Play mode: under 13 result']].forEach(([f, cap]) =>
    $('gallery').append(el('figure', {}, el('a', { href: 'media/' + f + '.png' }, el('img', { src: 'media/' + f + '.png', alt: cap, loading: 'lazy' })), el('figcaption', { text: cap }))));

  // ---- start --------------------------------------------------------------------------------
  syncApple(); renderRules(); renderIssues(); renderOutput();
  log('Demo ready. The kit\'s Basic Age Gate sample config is loaded.');
})();

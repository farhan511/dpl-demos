(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in (props || {})) { if (k === 'text') e.textContent = props[k]; else if (k === 'class') e.className = props[k]; else e.setAttribute(k, props[k]); } kids.forEach((c) => c != null && e.append(c)); return e; };

  // ---- Settings (Settings.php: defaults and sanitize) -----------------------------------------
  const DEFAULTS = { enabled_default: true, site_admin_toggle: false, rp_id_mode: 'shared', require_uv: true, attestation: 'none', challenge_ttl: 300, required_roles: [], require_super_admins: false,
    grace_logins: 3, recovery_codes: true, rate_limit_attempts: 10, rate_limit_window: 300, audit_retention_days: 180 };
  const RANGES = { challenge_ttl: [30, 900], grace_logins: [0, 50], rate_limit_attempts: [1, 1000], rate_limit_window: [10, 86400], audit_retention_days: [1, 3650] };
  function sanitize(inp) {
    const out = {};
    ['enabled_default', 'site_admin_toggle', 'require_uv', 'require_super_admins', 'recovery_codes'].forEach((k) => (out[k] = k in inp ? !!inp[k] : DEFAULTS[k]));
    out.rp_id_mode = ['shared', 'per_site'].includes(inp.rp_id_mode) ? inp.rp_id_mode : DEFAULTS.rp_id_mode;
    out.attestation = ['none', 'direct'].includes(inp.attestation) ? inp.attestation : DEFAULTS.attestation;
    for (const k in RANGES) { const n = Number(inp[k]); const v = inp[k] !== undefined && inp[k] !== '' && isFinite(n) ? Math.trunc(n) : DEFAULTS[k]; out[k] = Math.max(RANGES[k][0], Math.min(RANGES[k][1], v)); }
    out.required_roles = [...new Set((inp.required_roles || []).map((r) => String(r).toLowerCase().replace(/[^a-z0-9_-]/g, '')).filter(Boolean))];
    return out;
  }
  const LABEL = { enabled_default: 'Enable passkeys on sites by default', site_admin_toggle: 'Let site admins turn passkeys on or off for their site', require_super_admins: 'Require passkeys for super admins',
    require_uv: 'Require user verification (PIN or biometric)', grace_logins: 'Password sign-ins allowed before a required passkey is enforced', recovery_codes: 'Allow recovery codes',
    challenge_ttl: 'Challenge lifetime (seconds)', rate_limit_attempts: 'Sign-in attempts per window', rate_limit_window: 'Rate limit window (seconds)', audit_retention_days: 'Keep audit entries (days)' };
  const ROLES = [['administrator', 'Administrator'], ['editor', 'Editor'], ['author', 'Author'], ['contributor', 'Contributor'], ['subscriber', 'Subscriber']];
  let saved = sanitize(Object.assign({}, DEFAULTS, { required_roles: ['editor'] }));
  let netType = 'subdirectory';
  const NETDOMAIN = 'campus.example';

  // ---- Sites and RelyingParty (RelyingParty.php) -----------------------------------------------
  const SITES = [{ id: 1, name: 'Harbor Campus (main)', sub: 'campus.example', dir: 'campus.example', path: '/' }, { id: 2, name: 'Harbor Library', sub: 'library.campus.example', dir: 'campus.example', path: '/library/' },
    { id: 3, name: 'Harbor Studio', sub: 'studio.campus.example', dir: 'campus.example', path: '/studio/' }, { id: 4, name: 'Harbor Press (mapped domain)', sub: 'harborpress.example', dir: 'harborpress.example', path: '/' }];
  let siteState = { 1: 'default', 2: 'default', 3: 'default', 4: 'default' }, savedSiteState = Object.assign({}, siteState);
  const host = (s) => (netType === 'subdomain' ? s.sub : s.dir);
  const endsWith = (h, n) => n !== '' && h.endsWith(n);
  function computeId(s, mode) {
    const h = host(s);
    if (mode === 'per_site') return h;
    const base = NETDOMAIN;
    if (h === base || h === 'www.' + base) return base;
    if (netType === 'subdomain' && endsWith(h, '.' + base)) return base;
    return h; // mapped domain, or a subdirectory network reached on another host
  }
  const rpId = (s) => computeId(s, saved.rp_id_mode);
  function siteEnabled(s) { const v = savedSiteState[s.id]; return v === 'on' ? true : v === 'off' ? false : saved.enabled_default; }

  // ---- Users --------------------------------------------------------------------------------
  const USERS = [{ id: 1, login: 'jordan', name: 'Jordan Hale', roles: ['administrator'], super: true }, { id: 2, login: 'casey', name: 'Casey Nguyen', roles: ['editor'] },
    { id: 3, login: 'riley', name: 'Riley Okonkwo', roles: ['author'] }, { id: 4, login: 'sam', name: 'Sam Rivera', roles: ['subscriber'] }];
  const ustate = {}; USERS.forEach((u) => (ustate[u.id] = { pk: 0, pkSite: 1, grace: 0, must: false, codes: null }));
  const cur = () => USERS.find((u) => u.id === +$('u-user').value);
  const curSite = () => SITES.find((s) => s.id === +$('u-site').value);

  // ---- Policy (Policy.php) --------------------------------------------------------------------
  function isRequired(u, s) {
    if (!siteEnabled(s)) return false;
    if (saved.require_super_admins && u.super) return true;
    if (!saved.required_roles.length) return false;
    return saved.required_roles.some((r) => u.roles.includes(r));
  }
  const hasPasskey = (u, s) => { const st = ustate[u.id]; return st.pk > 0 && computeId(SITES.find((x) => x.id === st.pkSite), saved.rp_id_mode) === rpId(s); };
  const graceLeft = (u) => Math.max(0, saved.grace_logins - ustate[u.id].grace);
  function mustEnroll(u, s) {
    if (!isRequired(u, s)) return false;
    if (ustate[u.id].must) return true;
    if (hasPasskey(u, s)) return false;
    return ustate[u.id].grace > saved.grace_logins;
  }

  // ---- Audit ---------------------------------------------------------------------------------
  const audit = [];
  const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  function log(event, user, by, site, details) { audit.unshift({ t: now(), event, user: user ? user.login : '', by: by ? by.login : '', site: site ? site.id : 1, ip: '203.0.113.' + (10 + (audit.length % 40)), details: JSON.stringify(details || {}) }); renderAudit(); }
  function renderAudit() {
    const f = $('ev').value, body = $('audit'); body.replaceChildren();
    const evs = [...new Set(audit.map((a) => a.event))].sort(); const keep = $('ev').value;
    $('ev').replaceChildren(el('option', { value: '', text: 'All' }), ...evs.map((e) => el('option', { value: e, text: e }))); $('ev').value = keep;
    const rows = audit.filter((a) => !f || a.event === f);
    if (!rows.length) body.append(el('tr', {}, el('td', { colspan: 7, text: 'No entries yet. Use the sign-in simulator below.' })));
    rows.forEach((a) => body.append(el('tr', {}, el('td', { text: a.t }), el('td', {}, el('code', { text: a.event })), el('td', { text: a.user }), el('td', { text: a.by }), el('td', { text: String(a.site) }), el('td', { text: a.ip }), el('td', {}, el('code', { text: a.details })))));
  }

  // ---- Settings UI ---------------------------------------------------------------------------
  function buildSettings() {
    const t = $('settings'); t.replaceChildren();
    const row = (label, ctl) => t.append(el('tr', {}, el('th', { scope: 'row', text: label }), el('td', {}, ctl)));
    const chk = (k) => { const c = el('input', { type: 'checkbox', id: 's-' + k }); c.checked = saved[k]; return c; };
    const num = (k) => { const c = el('input', { type: 'number', class: 'small-text', id: 's-' + k, value: String(saved[k]) }); return c; };
    row(LABEL.enabled_default, chk('enabled_default')); row(LABEL.site_admin_toggle, chk('site_admin_toggle'));
    const rp = el('select', { id: 's-rp_id_mode' }, el('option', { value: 'shared', text: 'Shared network domain (one passkey for all subdomain sites; mapped domains get their own)' }), el('option', { value: 'per_site', text: 'Each site host on its own' })); rp.value = saved.rp_id_mode;
    row('Relying party ID', rp); row(LABEL.require_super_admins, chk('require_super_admins')); row(LABEL.require_uv, chk('require_uv'));
    const at = el('select', { id: 's-attestation' }, el('option', { value: 'none', text: 'none' }), el('option', { value: 'direct', text: 'direct (packed)' })); at.value = saved.attestation; row('Attestation', at);
    const roles = el('td'); ROLES.forEach(([r, n]) => { const c = el('input', { type: 'checkbox', 'data-role': r }); c.checked = saved.required_roles.includes(r); roles.append(el('label', {}, c, ' ' + n), el('br')); });
    t.append(el('tr', {}, el('th', { scope: 'row', text: 'Roles that must use passkeys' }), roles));
    row(LABEL.grace_logins, num('grace_logins')); row(LABEL.recovery_codes, chk('recovery_codes')); row(LABEL.challenge_ttl, num('challenge_ttl')); row(LABEL.rate_limit_attempts, num('rate_limit_attempts'));
    row(LABEL.rate_limit_window, num('rate_limit_window')); row(LABEL.audit_retention_days, num('audit_retention_days'));
    const tr = el('tr', {}, el('th'), el('td', {}, el('button', { type: 'button', class: 'button button-primary', id: 'save', text: 'Save Changes' })));
    t.append(tr); $('save').addEventListener('click', save);
  }
  function save() {
    const g = (k) => $('s-' + k);
    const draft = { rp_id_mode: g('rp_id_mode').value, attestation: g('attestation').value, required_roles: [...document.querySelectorAll('[data-role]')].filter((c) => c.checked).map((c) => c.dataset.role) };
    ['enabled_default', 'site_admin_toggle', 'require_uv', 'require_super_admins', 'recovery_codes'].forEach((k) => (draft[k] = g(k).checked));
    Object.keys(RANGES).forEach((k) => (draft[k] = g(k).value));
    const clean = sanitize(draft), changed = [];
    Object.keys(RANGES).forEach((k) => { if (String(draft[k]) !== String(clean[k])) changed.push(k + ' ' + draft[k] + ' → ' + clean[k]); });
    saved = clean;
    SITES.forEach((s) => { const v = document.getElementById('site-' + s.id).value; if (v !== savedSiteState[s.id]) { log('site_toggled', null, USERS[0], s, { state: v }); } savedSiteState[s.id] = v; });
    log('settings_updated', null, USERS[0], SITES[0], { by: 1 });
    $('sanitized').textContent = changed.length ? 'Saved. Values outside the allowed range were corrected: ' + changed.join('; ') + '.' : 'Settings saved.';
    buildSettings(); buildSites(); refreshState();
  }
  function buildSites() {
    const b = $('sites'); b.replaceChildren();
    SITES.forEach((s) => {
      const sel = el('select', { id: 'site-' + s.id, 'aria-label': 'Passkeys on ' + s.name }, el('option', { value: 'default', text: 'Network default' }), el('option', { value: 'on', text: 'Enabled' }), el('option', { value: 'off', text: 'Disabled' }));
      sel.value = savedSiteState[s.id];
      b.append(el('tr', {}, el('td', { text: host(s) + s.path }), el('td', {}, el('code', { text: rpId(s) })), el('td', {}, sel)));
    });
  }
  function buildSimSelects() {
    $('u-user').replaceChildren(...USERS.map((u) => el('option', { value: u.id, text: u.name + ' (' + (u.super ? 'super admin, ' : '') + u.roles.join(', ') + ')' })));
    const so = () => SITES.map((s) => el('option', { value: s.id, text: s.name + ' (' + host(s) + s.path + ')' }));
    const cs = $('u-site').value, cp = $('u-pksite').value;
    $('u-site').replaceChildren(...so()); $('u-pksite').replaceChildren(...so());
    if (cs) $('u-site').value = cs; if (cp) $('u-pksite').value = cp;
  }
  function loadUserFields() { const st = ustate[cur().id]; $('u-pk').value = st.pk; $('u-pksite').value = st.pkSite; $('u-grace').value = st.grace; refreshState(); }
  function readUserFields() { const st = ustate[cur().id]; st.pk = Math.max(0, parseInt($('u-pk').value, 10) || 0); st.pkSite = +$('u-pksite').value; st.grace = Math.max(0, parseInt($('u-grace').value, 10) || 0); refreshState(); }
  function refreshState() {
    const u = cur(), s = curSite(), st = ustate[u.id];
    $('state').textContent = 'Required here: ' + (isRequired(u, s) ? 'yes' : 'no') + ' · passkey valid for this site (RP ID ' + rpId(s) + '): ' + (hasPasskey(u, s) ? 'yes' : 'no') + ' · recovery codes left: ' + (st.codes ? st.codes.length : 0) + (st.must ? ' · must enrol a passkey' : '');
  }

  // ---- recovery codes (Recovery.php format: 16 chars of A-Z (no I, O) and 2-9, in groups of 4) ---
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const norm = (c) => c.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  function newCode() { const b = new Uint8Array(16); crypto.getRandomValues(b); let s = ''; for (const x of b) s += ALPHA[x % 32]; return s.match(/.{4}/g).join('-'); }
  async function hash(salt, code) {
    if (!(crypto.subtle)) return salt + norm(code);
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(norm(code)))); return [...sig].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  async function genCodes() {
    const u = cur(), st = ustate[u.id], salt = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const codes = Array.from({ length: 10 }, newCode);
    st.codes = { salt, hashes: await Promise.all(codes.map((c) => hash(salt, c))) };
    st.codes.length = 10; st.codes.plain = codes;
    $('codes').replaceChildren(...codes.map((c) => el('li', { text: c }))); $('codes-wrap').hidden = false;
    log('recovery_codes_generated', u, u, curSite(), {}); refreshState();
    out('notice-success', 'Save these codes somewhere safe. Each works once and they will not be shown again. (Only salted hashes are stored.)');
  }
  async function consume(code) {
    const st = ustate[cur().id]; if (!st.codes || !st.codes.hashes.length) return false;
    const h = await hash(st.codes.salt, code), i = st.codes.hashes.indexOf(h); if (i < 0) return false;
    st.codes.hashes.splice(i, 1); st.codes.length = st.codes.hashes.length; return true;
  }

  // ---- actions -------------------------------------------------------------------------------
  function out(cls, msg, extra) { const d = $('outcome'); d.replaceChildren(el('div', { class: 'notice ' + cls }, el('b', { text: msg })), ...(extra || [])); }
  const LOGIN_ERR = 'Sign-in failed. Try again, or use another sign-in method.';
  async function run() {
    const u = cur(), s = curSite(), st = ustate[u.id], a = $('u-action').value; readUserFields();
    const req = isRequired(u, s);
    const addNotice = () => {
      if (!req || (hasPasskey(u, s) && !st.must)) return [];
      return [el('div', { class: 'notice notice-warning' }, mustEnroll(u, s) ? 'Add a passkey to continue using the dashboard.' : 'Your role requires a passkey. ' + graceLeft(u) + ' password sign-in' + (graceLeft(u) === 1 ? '' : 's') + ' left before it is enforced.', ' ', el('a', { href: '#', text: 'Add a passkey' }))];
    };
    if (a === 'password') {
      if (!siteEnabled(s)) { out('notice-success', 'Signed in with a password. Passkeys are disabled on this site, so nothing is enforced.'); return; }
      if (req && hasPasskey(u, s)) { log('password_blocked', u, null, s, {}); out('notice-error', 'This account signs in with a passkey. Use "Sign in with a passkey", or a recovery code if you lost your device.'); return; }
      if (req && !hasPasskey(u, s)) st.grace++;
      $('u-grace').value = st.grace; refreshState();
      out('notice-success', 'Signed in with a password.' + (req ? ' Password sign-ins used: ' + st.grace + ' of ' + saved.grace_logins + ' allowed.' : ''), addNotice());
    } else if (a === 'passkey') {
      if (!siteEnabled(s)) { out('notice-error', 'Passkeys are disabled on this site: the sign-in screen does not offer the passkey button.'); return; }
      if (!hasPasskey(u, s)) {
        log('login_failed', null, null, s, { reason: st.pk ? 'unknown_credential' : 'no_credential' });
        out('notice-error', st.pk ? 'No passkey for this site. Your passkey was made for relying party ID ' + computeId(SITES.find((x) => x.id === st.pkSite), saved.rp_id_mode) + ', and this site uses ' + rpId(s) + '.' : 'No passkey registered for this user.'); return;
      }
      log('login_passkey', u, null, s, {}); out('notice-success', 'Signed in with a passkey (RP ID ' + rpId(s) + ').' + (saved.require_uv ? ' User verification was required.' : ''));
    } else if (a === 'recovery') {
      if (!saved.recovery_codes) { log('login_failed', null, null, s, { reason: 'recovery_disabled' }); out('notice-error', LOGIN_ERR); return; }
      const code = $('code-in').value.trim();
      if (!code || !(await consume(code))) { log('recovery_failed', u, null, s, { reason: 'bad_code' }); out('notice-error', LOGIN_ERR + ' (' + (code ? 'wrong or already used code' : 'type a code below first') + ')'); $('codes-wrap').hidden = false; return; }
      if (req) st.must = true;
      log('login_recovery_code', u, null, s, { codes_left: st.codes.length }); refreshState();
      out('notice-success', 'Signed in with a recovery code. Redirect: /wp-admin/profile.php#passkeyops' + (req ? ' (a new passkey is required now).' : '.'), addNotice());
    } else {
      if (!siteEnabled(s)) { out('notice-success', 'Opened wp-admin. Passkeys are disabled on this site.'); return; }
      if (a === 'admin' && mustEnroll(u, s)) { out('notice-warning', 'Redirected to /wp-admin/profile.php#passkeyops: this account must add a passkey before using the dashboard.', addNotice()); return; }
      out('notice-success', a === 'admin' ? 'Dashboard opens.' : 'Profile opens, with the Passkeys section (add, rename, revoke, recovery codes).', addNotice());
    }
  }
  function addPasskey() {
    const u = cur(), s = curSite(), st = ustate[u.id];
    if (!siteEnabled(s)) { out('notice-error', 'Passkeys are disabled on this site.'); return; }
    st.pk++; st.pkSite = s.id; st.must = false; $('u-pk').value = st.pk; $('u-pksite').value = s.id; refreshState();
    out('notice-success', 'Passkey added for RP ID ' + rpId(s) + '. The must-enrol flag is cleared.');
  }

  // ---- wiring --------------------------------------------------------------------------------
  document.querySelectorAll('[data-wtab]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-wtab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    $('w-settings').hidden = b.dataset.wtab !== 'settings'; $('w-audit').hidden = b.dataset.wtab !== 'audit'; renderAudit();
  }));
  $('ev').addEventListener('change', renderAudit);
  $('nettype').addEventListener('change', () => { netType = $('nettype').value; buildSites(); buildSimSelects(); refreshState(); });
  $('u-user').addEventListener('change', loadUserFields);
  ['u-pk', 'u-pksite', 'u-grace', 'u-site'].forEach((id) => $(id).addEventListener('change', readUserFields));
  $('run').addEventListener('click', run); $('addpk').addEventListener('click', addPasskey); $('gen').addEventListener('click', genCodes);
  [['01-wp-login', 'The WordPress login screen with Sign in with a passkey'], ['02-profile-passkeys', 'Profile: the passkey list with Rename and Revoke, and recovery codes'], ['03-frontend-shortcode', 'A public sign-in page using the shortcode'],
   ['04-network-settings', 'Network Admin settings'], ['05-audit-log', 'The audit log'], ['06-password-blocked', 'Password sign-in refused once a passkey exists']].forEach(([f, cap]) =>
    $('gallery').append(el('figure', {}, el('a', { href: 'media/' + f + '.png' }, el('img', { src: 'media/' + f + '.png', alt: cap, loading: 'lazy' })), el('figcaption', { text: cap }))));
  buildSettings(); buildSites(); buildSimSelects(); loadUserFields(); renderAudit();
})();

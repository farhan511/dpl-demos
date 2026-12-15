/*
 * AgeGate Signals Kit, browser port of the rules engine.
 * A line-by-line JavaScript port of the kit's C# core (Core/AgeBrackets.cs, Core/PolicyEngine.cs,
 * Core/AgeGateService.cs, the Simulator, Google Play and Apple provider mappings and the Fallback
 * provider). The Unity package runs these same rules in-engine. This file is only the logic that
 * the demo needs, not the package.
 */
(function (global) {
  'use strict';

  // ---- enums (values match the C# enums) --------------------------------------------------
  const Bracket = { Unknown: 0, Under13: 1, Age13To15: 2, Age16To17: 3, Adult: 4 };
  const BracketName = ['Unknown', 'Under13', 'Age13To15', 'Age16To17', 'Adult'];
  const BracketLabel = ['Unknown', 'Under 13', '13 to 15', '16 to 17', '18 and over'];
  const Mask = { None: 0, Under13: 1, Age13To15: 2, Age16To17: 4, Adult: 8, Unknown: 16, AllKnown: 15, All: 31 };
  const MaskOf = [Mask.Unknown, Mask.Under13, Mask.Age13To15, Mask.Age16To17, Mask.Adult]; // index = Bracket value
  const Status = ['Unknown', 'Verified', 'SelfDeclared', 'GuardianDeclared', 'Supervised', 'SupervisedApprovalPending', 'SupervisedApprovalDenied', 'Declined'];
  const Controls = { None: 0, Supervised: 1, ApprovalRequired: 2, CommunicationLimits: 4 };
  const ErrorKind = ['None', 'ApiUnavailable', 'PlayServicesOutdated', 'UserDeclined', 'Timeout', 'NetworkError', 'Cancelled', 'Internal', 'UnsupportedPlatform'];
  const Source = ['None', 'GooglePlay', 'Apple', 'Fallback', 'Simulator', 'Custom'];
  const AgeGates = [13, 16, 18];

  function controlsText(flags) {
    if (!flags) return 'None';
    const out = [];
    if (flags & Controls.Supervised) out.push('Supervised');
    if (flags & Controls.ApprovalRequired) out.push('ApprovalRequired');
    if (flags & Controls.CommunicationLimits) out.push('CommunicationLimits');
    return out.join(', ');
  }

  // ---- AgeBrackets -------------------------------------------------------------------------
  function fromAge(age) {
    if (age < 0) return Bracket.Unknown;
    if (age < 13) return Bracket.Under13;
    if (age < 16) return Bracket.Age13To15;
    if (age < 18) return Bracket.Age16To17;
    return Bracket.Adult;
  }
  // lower/upper: integer or null. A range that crosses a boundary, or is invalid, is Unknown so a
  // policy never treats a possible child as an older user.
  function fromRange(lower, upper) {
    const hasL = lower !== null && lower !== undefined, hasU = upper !== null && upper !== undefined;
    if (!hasL && !hasU) return Bracket.Unknown;
    const lo = hasL ? lower : 0;
    if (lo < 0 || (hasU && (upper < 0 || upper < lo))) return Bracket.Unknown;
    const low = fromAge(lo);
    if (!hasU) return low === Bracket.Adult ? Bracket.Adult : Bracket.Unknown;
    const high = fromAge(upper);
    return low === high ? low : Bracket.Unknown;
  }
  function rangeOf(bracket) {
    switch (bracket) {
      case Bracket.Under13: return [0, 12];
      case Bracket.Age13To15: return [13, 15];
      case Bracket.Age16To17: return [16, 17];
      case Bracket.Adult: return [18, null];
      default: return [null, null];
    }
  }

  // ---- AgeSignalResult ---------------------------------------------------------------------
  function success(lower, upper, status, controls, source) {
    return { bracket: fromRange(lower, upper), ageLower: lower, ageUpper: upper, status, parentalControls: controls,
      source, error: 'None', errorMessage: '', fromCache: false, isSuccess: true, ts: new Date() };
  }
  function failure(error, source, message) {
    return { bracket: Bracket.Unknown, ageLower: null, ageUpper: null, status: error === 'UserDeclined' ? 'Declined' : 'Unknown',
      parentalControls: Controls.None, source, error, errorMessage: message || '', fromCache: false, isSuccess: false, ts: new Date() };
  }
  const asCached = (r) => Object.assign({}, r, { fromCache: true });
  function resultText(r) {
    return r.isSuccess
      ? BracketName[r.bracket] + ' (' + r.status + ', ' + r.source + ', controls: ' + controlsText(r.parentalControls) + ')'
      : r.error + ' from ' + r.source + ': ' + r.errorMessage;
  }

  // ---- Policy ------------------------------------------------------------------------------
  const normalize = (f) => (f ? String(f).trim().toLowerCase() : '');
  function decide(policy, feature, bracket) {
    const key = normalize(feature), bit = MaskOf[bracket];
    let matched = 0, anyAllow = false, anyDeny = false;
    if (key.length) {
      for (const rule of policy.rules) {
        if (!rule || normalize(rule.feature) !== key || (rule.brackets & bit) === 0) continue;
        matched++;
        if (rule.effect === 'Deny') anyDeny = true; else anyAllow = true;
      }
    }
    if (anyDeny) return { feature: key, bracket, allowed: false, reason: 'DeniedByRule', matched };
    if (anyAllow) return { feature: key, bracket, allowed: true, reason: 'AllowedByRule', matched };
    return { feature: key, bracket, allowed: policy.defaultEffect === 'Allow', reason: 'Default', matched: 0 };
  }
  function features(policy) {
    const seen = new Set(), list = [];
    for (const r of policy.rules) { const f = normalize(r && r.feature); if (f && !seen.has(f)) { seen.add(f); list.push(f); } }
    return list;
  }
  function evaluate(policy, bracket) {
    const decisions = {};
    for (const f of features(policy)) decisions[f] = decide(policy, f, bracket);
    return { bracket, decisions };
  }
  function maskText(m) {
    if (m === Mask.All) return 'All';
    if (m === Mask.AllKnown) return 'AllKnown';
    const parts = [];
    ['Under13', 'Age13To15', 'Age16To17', 'Adult', 'Unknown'].forEach((n) => { if (m & Mask[n]) parts.push(n); });
    return parts.length ? parts.join(', ') : 'None';
  }
  // Mirrors PolicyEngine.Validate.
  function validate(policy) {
    const issues = [], rules = policy.rules;
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      if (normalize(rule.feature).length === 0) issues.push({ severity: 'Error', text: 'Rule ' + (i + 1) + ' has no feature name.' });
      if ((rule.brackets & Mask.All) === 0)
        issues.push({ severity: 'Warning', text: 'Rule ' + (i + 1) + ' (' + normalize(rule.feature) + ') covers no brackets, so it never applies.' });
    }
    for (let i = 0; i < rules.length; i++) {
      const a = rules[i]; if (normalize(a.feature).length === 0) continue;
      for (let j = i + 1; j < rules.length; j++) {
        const b = rules[j]; if (normalize(b.feature) !== normalize(a.feature)) continue;
        const overlap = a.brackets & b.brackets & Mask.All; if (!overlap) continue;
        if (a.effect !== b.effect)
          issues.push({ severity: 'Warning', text: 'Rules ' + (i + 1) + ' and ' + (j + 1) + ' both cover ' + maskText(overlap) + ' for "' + normalize(a.feature) + '" with different effects. Deny wins.' });
        else
          issues.push({ severity: 'Info', text: 'Rules ' + (i + 1) + ' and ' + (j + 1) + ' both ' + a.effect.toLowerCase() + ' ' + maskText(overlap) + ' for "' + normalize(a.feature) + '".' });
      }
    }
    for (const f of features(policy)) {
      let covered = 0;
      for (const r of rules) if (normalize(r.feature) === f) covered |= r.brackets;
      const missing = Mask.All & ~covered;
      if (missing) issues.push({ severity: 'Info', text: '"' + f + '" has no rule for ' + maskText(missing) + '; the default (' + policy.defaultEffect + ') applies.' });
    }
    return issues;
  }

  // ---- cancellation + timers -----------------------------------------------------------------
  class CancelToken {
    constructor() { this.cancelled = false; this._cbs = []; }
    cancel() { if (this.cancelled) return; this.cancelled = true; this._cbs.splice(0).forEach((f) => f()); }
    onCancel(f) { if (this.cancelled) f(); else this._cbs.push(f); }
    static linked(parent) { const t = new CancelToken(); parent.onCancel(() => t.cancel()); return t; }
  }
  const sleep = (ms, token) => new Promise((res, rej) => {
    const id = setTimeout(res, ms);
    token.onCancel(() => { clearTimeout(id); rej(new Error('cancelled')); });
  });
  const never = (token) => new Promise((_, rej) => token.onCancel(() => rej(new Error('cancelled'))));

  // ---- providers -----------------------------------------------------------------------------
  // Simulator (Providers/Simulator/SimulatedAgeSignalProvider.cs)
  function buildSimulated(s) {
    if (s.error !== 'None') return failure(s.error, 'Simulator', 'Simulated ' + s.error + '.');
    const r = rangeOf(s.bracket);
    return success(r[0], r[1], s.status, s.parentalControls, 'Simulator');
  }
  function simulatorProvider(getSettings) {
    return {
      name: 'Editor Simulator', source: 'Simulator', isSupported: () => true,
      async request(token) {
        const s = getSettings();
        if (s.neverRespond) await never(token);
        if (s.delayMs > 0) await sleep(s.delayMs, token);
        return buildSimulated(s);
      },
    };
  }
  // Google Play (Providers/Android/GooglePlayAgeSignalsProvider.cs)
  function mapPlayResponse(resp) {
    let status, controls = Controls.None;
    switch (resp.userStatus) {
      case 'Verified': status = 'Verified'; break;
      case 'Supervised': status = 'Supervised'; controls = Controls.Supervised; break;
      case 'SupervisedApprovalPending': status = 'SupervisedApprovalPending'; controls = Controls.Supervised | Controls.ApprovalRequired; break;
      case 'SupervisedApprovalDenied': status = 'SupervisedApprovalDenied'; controls = Controls.Supervised | Controls.ApprovalRequired; break;
      default: status = 'Unknown';
    }
    const useRange = status !== 'Unknown'; // without a verified or supervised status the range is not reliable
    return success(useRange ? resp.ageLower : null, useRange ? resp.ageUpper : null, status, controls, 'GooglePlay');
  }
  function mapPlayFailure(f) {
    let error;
    switch (f.kind) {
      case 'PlayNotFound': error = 'ApiUnavailable'; break;
      case 'PlayOutdated': error = 'PlayServicesOutdated'; break;
      case 'Network': error = 'NetworkError'; break;
      case 'Transient': error = 'NetworkError'; break;
      case 'Internal': error = 'Internal'; break;
      default: error = 'ApiUnavailable';
    }
    return failure(error, 'GooglePlay', f.message);
  }
  function playProvider(getSettings) {
    return {
      name: 'Google Play Age Signals', source: 'GooglePlay', isSupported: () => true,
      async request(token) {
        const s = getSettings();
        if (s.neverRespond) await never(token);
        if (s.delayMs > 0) await sleep(s.delayMs, token);
        return s.failureKind !== 'None'
          ? mapPlayFailure({ kind: s.failureKind, message: 'Simulated ' + s.failureKind + ' failure from the Play bridge' })
          : mapPlayResponse({ userStatus: s.userStatus, ageLower: s.ageLower, ageUpper: s.ageUpper });
      },
    };
  }
  // Apple Declared Age Range (Providers/Apple/AppleDeclaredAgeRangeProvider.cs)
  function parseApple(payload) {
    const malformed = () => failure('Internal', 'Apple', 'Malformed native payload: "' + payload + '".');
    if (!payload) return failure('Internal', 'Apple', 'The native bridge returned an empty payload.');
    let status = null, declaration = null, controls = null, message = '', lower = null, upper = null;
    for (const part of payload.split(';')) {
      if (part.length === 0) continue;
      const eq = part.indexOf('=');
      if (eq <= 0) return malformed();
      const key = part.substring(0, eq).trim(), value = part.substring(eq + 1).trim();
      switch (key) {
        case 'status': status = value; break;
        case 'declaration': declaration = value; break;
        case 'controls': controls = value; break;
        case 'message': message = value; break;
        case 'lower': case 'upper': {
          if (!/^[+-]?\d+$/.test(value)) return malformed();
          if (key === 'lower') lower = parseInt(value, 10); else upper = parseInt(value, 10);
          break;
        }
        default: break; // unknown keys are ignored so newer native code can add fields
      }
    }
    switch (status) {
      case 'sharing': {
        const decl = declaration === 'self' ? 'SelfDeclared' : declaration === 'guardian' ? 'GuardianDeclared' : 'Unknown';
        let flags = Controls.None;
        if (controls) for (const item of controls.split(',')) {
          const t = item.trim();
          if (t === 'communicationLimits') flags |= Controls.CommunicationLimits;
          else if (t === 'approvalRequired') flags |= Controls.ApprovalRequired;
        }
        return success(lower, upper, decl, flags, 'Apple');
      }
      case 'declined': return failure('UserDeclined', 'Apple', message || 'The user declined to share their age range.');
      case 'unavailable': return failure('ApiUnavailable', 'Apple', message || 'Declared Age Range is not available on this device.');
      case 'error': return failure('Internal', 'Apple', message || 'Declared Age Range reported an error.');
      default: return malformed();
    }
  }
  function appleProvider(getSettings) {
    return {
      name: 'Apple Declared Age Range', source: 'Apple', isSupported: () => true,
      async request(token) {
        const s = getSettings();
        if (s.neverRespond) await never(token);
        if (s.delayMs > 0) await sleep(s.delayMs, token);
        return parseApple(s.payload);
      },
    };
  }
  // Fallback (Providers/Fallback/FallbackAgeSignalProvider.cs)
  const fallbackProvider = () => ({
    name: 'Fallback', source: 'Fallback', isSupported: () => true,
    async request() {
      return failure('UnsupportedPlatform', 'Fallback', 'No platform age signal API is available here; the bracket is Unknown.');
    },
  });

  // ---- AgeGateService ------------------------------------------------------------------------
  const isCacheable = (r) => !!r && (r.error === 'None' || r.error === 'UserDeclined' || r.error === 'UnsupportedPlatform');
  const shouldTryNext = (e) => e === 'ApiUnavailable' || e === 'PlayServicesOutdated' || e === 'UnsupportedPlatform' || e === 'Internal';

  class AgeGateService {
    constructor(providers, options) {
      this.providers = providers;
      this.options = Object.assign({ timeoutSeconds: 10, cacheForSession: true, cancelOnBackground: true }, options);
      this.cached = null; this.last = null; this.generation = 0; this.inFlight = null; this.inFlightToken = null;
      this.onResultReady = null; // event ResultReady
    }
    requestAsync(forceRefresh) {
      if (forceRefresh) this.cached = null; // the old answer must not outlive a refresh
      else if (this.options.cacheForSession && this.cached) return Promise.resolve(asCached(this.cached));
      if (!this.inFlight) {
        const token = new CancelToken();
        this.inFlightToken = token;
        const run = this._run(token, this.generation);
        this.inFlight = run;
        return run;
      }
      return this.inFlight; // callers made while a request is running share it
    }
    notifyApplicationPaused(paused) {
      if (!paused || !this.options.cancelOnBackground) return;
      if (this.inFlightToken && !this.inFlightToken.cancelled) this.inFlightToken.cancel();
    }
    clearCache() { this.cached = null; this.generation++; this.inFlight = null; this.inFlightToken = null; }
    async _run(token, generation) {
      const result = await this._resolve(token);
      if (this.inFlightToken === token) { this.inFlightToken = null; this.inFlight = null; }
      if (generation === this.generation) {
        this.last = result;
        if (this.options.cacheForSession && isCacheable(result)) this.cached = result;
      }
      if (this.onResultReady) { try { this.onResultReady(result); } catch (e) { /* a subscriber must not change the result */ } }
      return result;
    }
    _cancelled(msg) { return failure('Cancelled', 'None', msg); }
    async _resolve(token) {
      let last = null;
      for (const p of this.providers) {
        if (token.cancelled) return this._cancelled('The request was cancelled because the app went to the background.');
        if (!p.isSupported()) continue;
        const r = await this._attempt(p, token);
        if (r.isSuccess || !shouldTryNext(r.error)) return r;
        last = r;
      }
      return last || failure('UnsupportedPlatform', 'None', 'No age signal provider is supported on this platform.');
    }
    async _attempt(p, token) {
      const secs = this.options.timeoutSeconds, hasTimeout = secs > 0;
      const attempt = CancelToken.linked(token);
      let timer = 0, timedOut = false;
      if (hasTimeout) timer = setTimeout(() => { timedOut = true; attempt.cancel(); }, secs * 1000);
      const timeoutResult = () => failure('Timeout', p.source, p.name + ' did not answer within ' + secs + ' s.');
      try {
        const r = await Promise.race([
          p.request(attempt),
          new Promise((res) => attempt.onCancel(() => res('stop'))),
        ]);
        if (r === 'stop') {
          if (token.cancelled) return this._cancelled('The request was cancelled because the app went to the background.');
          return timeoutResult();
        }
        return r || failure('Internal', p.source, p.name + ' returned no result.');
      } catch (e) {
        if (token.cancelled) return this._cancelled('The request was cancelled because the app went to the background.');
        if (timedOut) return timeoutResult();
        return failure('Internal', p.source, p.name + ' threw ' + (e && e.name || 'Error') + ': ' + (e && e.message));
      } finally { clearTimeout(timer); }
    }
  }

  // ---- sample config (Samples~/BasicAgeGate/SampleAgeGateConfig.asset, masks copied as stored) --
  function sampleConfig() {
    const r = (feature, brackets, effect) => ({ feature, brackets, effect });
    return {
      rules: [
        r('chat', 12, 'Allow'), r('chat', 19, 'Deny'),
        r('purchases', 8, 'Allow'), r('purchases', 23, 'Deny'),
        r('personalized_ads', 8, 'Allow'), r('personalized_ads', 23, 'Deny'),
        r('leaderboards', 14, 'Allow'), r('leaderboards', 17, 'Deny'),
      ],
      defaultEffect: 'Deny', timeoutSeconds: 10, cacheForSession: true, cancelOnBackground: true,
    };
  }

  global.AgeGate = {
    Bracket, BracketName, BracketLabel, Mask, MaskOf, Status, Controls, ErrorKind, Source, AgeGates,
    controlsText, fromAge, fromRange, rangeOf, success, failure, resultText,
    decide, evaluate, features, validate, maskText, normalize,
    buildSimulated, mapPlayResponse, mapPlayFailure, parseApple,
    simulatorProvider, playProvider, appleProvider, fallbackProvider,
    AgeGateService, isCacheable, shouldTryNext, sampleConfig,
  };
})(typeof window !== 'undefined' ? window : globalThis);

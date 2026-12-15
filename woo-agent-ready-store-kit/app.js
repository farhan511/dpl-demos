(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in (props || {})) { if (k === 'text') e.textContent = props[k]; else if (k === 'class') e.className = props[k]; else e.setAttribute(k, props[k]); } kids.forEach((c) => c != null && e.append(c)); return e; };
  const HOME = 'https://shop.example/', REST = HOME + 'wp-json/agent-ready/v1/';

  // ---- ports of Identifiers, Audit, Product_Mapper, Llms, Feed_Ucp, Json_Ld, Robots, Bots ----------
  const CHECKS = { missing_gtin: [15, 'No valid GTIN (barcode) with a correct check digit'], missing_brand: [5, 'No brand'], missing_sku: [5, 'No SKU'], missing_price: [15, 'No price'],
    sale_price_invalid: [5, 'Sale price not below regular price'], price_out_of_sync: [5, 'Stored price does not match the regular/sale price'], stock_status_inconsistent: [10, 'Stock status disagrees with stock quantity'],
    missing_description: [10, 'Description shorter than 50 characters'], missing_short_description: [5, 'No short description'], missing_image: [10, 'No product image'], schema_incomplete: [15, 'Product JSON-LD lacks name, image, offer price, availability or an identifier'] };
  const BOTS = { 'GPTBot': ['OpenAI', 'training', 1], 'OAI-SearchBot': ['OpenAI', 'search', 1], 'ChatGPT-User': ['OpenAI', 'user', 1], 'ClaudeBot': ['Anthropic', 'training', 1], 'Claude-SearchBot': ['Anthropic', 'search', 1], 'Claude-User': ['Anthropic', 'user', 1],
    'PerplexityBot': ['Perplexity', 'search', 1], 'Perplexity-User': ['Perplexity', 'user', 1], 'Google-Extended': ['Google', 'training', 0], 'Applebot-Extended': ['Apple', 'training', 0], 'Amazonbot': ['Amazon', 'search', 1], 'meta-externalagent': ['Meta', 'training', 1],
    'meta-externalfetcher': ['Meta', 'user', 1], 'CCBot': ['Common Crawl', 'training', 1], 'Bytespider': ['ByteDance', 'training', 1], 'DuckAssistBot': ['DuckDuckGo', 'user', 1], 'MistralAI-User': ['Mistral', 'user', 1], 'cohere-ai': ['Cohere', 'training', 1] };
  const validGtin = (g) => { g = String(g || '').replace(/[\s-]/g, ''); if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(g)) return null; const d = g.split('').map(Number), chk = d.pop(); let sum = 0, w = 3; for (let i = d.length - 1; i >= 0; i--) { sum += d[i] * w; w = w === 3 ? 1 : 3; } return (10 - (sum % 10)) % 10 === chk ? g : null; };
  const grade = (s) => (s >= 90 ? 'A' : s >= 75 ? 'B' : s >= 50 ? 'C' : 'D');
  const plain = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const trimWords = (t, n, more) => { const w = t.split(/\s+/).filter(Boolean); return w.length > n ? w.slice(0, n).join(' ') + more : w.join(' '); };
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const money = (v) => ({ amount: num(v).toFixed(2), currency: 'USD', tax_inclusive: null });

  const P = [
    { id: 101, slug: 'canvas-everyday-tote', name: 'Canvas Everyday Tote', sku: 'TOTE-01', gtin: '4006381333931', brand: '', reg: '28.00', sale: '22.00', qty: '40', status: 'instock', cat: 'Bags',
      desc: 'A sturdy 12 oz cotton canvas tote with reinforced handles and an inner pocket, sized for groceries, books or a laptop.', short: 'Sturdy canvas tote for daily errands.', img: true, vis: true },
    { id: 102, slug: 'stoneware-mug', name: 'Stoneware Mug', sku: 'MUG-02', gtin: '', brand: '', reg: '18.00', sale: '', qty: '120', status: 'instock', cat: 'Kitchen',
      desc: 'Hand-glazed 12 oz stoneware mug, dishwasher and microwave safe, with a comfortable wide handle.', short: '', img: true, vis: true },
    { id: 103, slug: 'field-notebook', name: 'Field Notebook', sku: 'NB-03', gtin: '4006381333932', brand: '', reg: '14.00', sale: '', qty: '75', status: 'instock', cat: 'Paper',
      desc: 'Pocket-sized notebook with 64 dot-grid pages of 100 gsm paper, stitched binding and a kraft cover.', short: 'Pocket dot-grid notebook.', img: true, vis: true },
    { id: 104, slug: 'linen-bookmark', name: 'Linen Bookmark', sku: '', gtin: '', brand: '', reg: '6.00', sale: '', qty: '0', status: 'instock', cat: 'Paper', desc: 'Linen bookmark.', short: '', img: false, vis: true },
    { id: 105, slug: 'staff-sample-tote', name: 'Staff Sample Tote', sku: 'TOTE-S', gtin: '', brand: '', reg: '20.00', sale: '', qty: '3', status: 'instock', cat: 'Uncategorized', desc: 'Internal sample, not for sale.', short: '', img: false, vis: false },
  ];
  let sel = 101;
  const S = () => ({
    name: $('st-name').value.trim() || 'Store', brand: $('st-brand').value.trim(), summary: $('st-summary').value.trim(), countries: $('st-countries').value.split(/[\s,]+/).filter(Boolean).map((c) => c.toUpperCase()),
    rate: $('st-rate').value.trim(), free: $('st-free').value.trim(), days: $('st-days').value.match(/\d+/g) || ['0', '1', '2', '5'], retOk: $('st-returns').checked, retDays: Math.max(0, parseInt($('st-rdays').value, 10) || 0), retFees: $('st-rfees').value,
    en: Object.fromEntries([...document.querySelectorAll('[data-en]')].map((c) => [c.dataset.en, c.checked])), robotsDefault: $('rb-default').value, robots: robotsPolicy });
  const robotsPolicy = {};
  const brandOf = (p, s) => (p.brand.trim() || s.brand || null);
  const availability = (p) => { const managed = p.qty.trim() !== '', q = managed ? parseInt(p.qty, 10) || 0 : null; return { status: p.status === 'onbackorder' ? 'backorder' : p.status === 'outofstock' ? 'out_of_stock' : managed && q <= 0 ? 'out_of_stock' : 'in_stock', quantity: q }; };
  const stockBad = (p) => { if (p.qty.trim() === '') return false; const q = parseInt(p.qty, 10) || 0; return (q > 0 && p.status === 'outofstock') || (q <= 0 && p.status === 'instock') || (q <= 0 && p.status === 'onbackorder'); };
  function audit(p, s) {
    const issues = [], reg = p.reg.trim(), sale = p.sale.trim();
    if (!validGtin(p.gtin)) issues.push('missing_gtin');
    if (!brandOf(p, s)) issues.push('missing_brand');
    if (!p.sku.trim()) issues.push('missing_sku');
    if (reg === '' || num(reg) <= 0) issues.push('missing_price'); else if (sale !== '' && num(sale) >= num(reg)) issues.push('sale_price_invalid');
    if (stockBad(p)) issues.push('stock_status_inconsistent');
    if (plain(p.desc).length < 50) issues.push('missing_description');
    if (!plain(p.short)) issues.push('missing_short_description');
    if (!p.img) issues.push('missing_image');
    const complete = p.name.trim() && p.img && reg !== '' && num(reg) > 0 && (validGtin(p.gtin) || p.sku.trim());
    if (!complete) issues.push('schema_incomplete');
    const score = Math.max(0, issues.reduce((a, c) => a - CHECKS[c][0], 100));
    return { score, grade: grade(score), issues };
  }
  const saleActive = (p) => p.sale.trim() !== '' && p.reg.trim() !== '' && num(p.sale) < num(p.reg);
  const activePrice = (p) => (saleActive(p) ? p.sale : p.reg);
  function shipping(s) {
    return { requires_shipping: true, countries: s.countries, rate: s.rate !== '' ? { amount: num(s.rate).toFixed(2), currency: 'USD' } : null, free_shipping_threshold: s.free !== '' ? { amount: num(s.free).toFixed(2), currency: 'USD' } : null,
      handling_days: { min: +s.days[0], max: +s.days[1] }, transit_days: { min: +s.days[2], max: +s.days[3] }, weight: null, shipping_class: null };
  }
  const returns = (s) => ({ accepted: s.retOk, window_days: s.retOk ? s.retDays : 0, fees: s.retFees, policy_url: null });
  function mapItem(p, s) {
    const a = availability(p), o = { price: p.reg.trim() === '' ? null : money(activePrice(p)), regular_price: p.reg.trim() === '' ? null : money(p.reg),
      sale: p.sale.trim() === '' ? null : { price: money(p.sale), active: saleActive(p), starts_at: null, ends_at: null }, availability: a };
    const sum = plain(p.short) ? trimWords(plain(p.short), 60, '…') : trimWords(plain(p.desc), 40, '…');
    return Object.assign({ id: String(p.id), type: 'simple', sku: p.sku.trim() || null, title: p.name, description: plain(p.desc) || plain(p.short), summary: sum, url: HOME + 'product/' + p.slug + '/', brand: brandOf(p, s),
      identifiers: { gtin: validGtin(p.gtin), mpn: null, sku: p.sku.trim() || null }, categories: [p.cat], images: p.img ? [{ url: HOME + 'wp-content/uploads/' + p.slug + '.jpg', alt: p.name }] : [], condition: 'new',
      shipping: shipping(s), returns: returns(s), variants: [], updated_at: '2026-12-15T09:00:00Z' }, o);
  }
  const visible = () => P.filter((p) => p.vis);
  function storeBlock(s) { return { name: s.name, url: HOME, currency: 'USD', base_currency: 'USD', available_currencies: ['USD'], prices_tax_inclusive: null, mcp_endpoint: REST + 'mcp' }; }
  function feedJson(s) {
    const v = visible(), item = v.find((p) => p.id === sel) || v[0];
    return { format: 'ucp-style-catalog', version: '1.0', generated_at: '2026-12-15T09:00:00Z', store: storeBlock(s), pagination: { page: 1, per_page: 50, total_items: v.length, total_pages: 1, next: null }, items: item ? [mapItem(item, s)] : [] };
  }
  function llms(s) {
    const L = ['# ' + s.name, ''];
    if (s.summary) L.push('> ' + s.summary, '');
    L.push('Prices are in USD. Product data below is generated from the live catalog.', '', '## Machine-readable catalog', '');
    if (s.en.enable_ucp) L.push('- [UCP-style catalog feed](' + REST + 'feeds/ucp): paginated JSON, one item per product with variants');
    if (s.en.enable_acp) L.push('- [ACP-style product feed](' + REST + 'feeds/acp): paginated JSON, one row per product or variation');
    if (s.en.enable_mcp) L.push('- [MCP endpoint](' + REST + 'mcp): read-only JSON-RPC 2.0 over HTTP POST, tools search_catalog, get_product, list_categories');
    L.push('- [Full product summaries](' + HOME + 'llms-full.txt)', '');
    const cats = [...new Set(visible().map((p) => p.cat))];
    if (cats.length) { L.push('## Categories', ''); cats.forEach((c) => L.push('- [' + c + '](' + HOME + 'product-category/' + c.toLowerCase().replace(/\W+/g, '-') + '/)')); L.push(''); }
    L.push('## Products', '');
    visible().forEach((p) => { const sm = mapItem(p, s).summary; L.push('- [' + p.name + '](' + HOME + 'product/' + p.slug + '/)' + (sm ? ': ' + trimWords(sm, 20, '…') : '')); });
    L.push('', '## Policies', '');
    L.push(s.retOk ? '- Returns accepted within ' + s.retDays + ' days (' + (s.retFees === 'free' ? 'free returns' : 'customer pays return shipping') + ').' : '- Returns are not accepted.');
    return L.join('\n') + '\n';
  }
  function jsonLd(p, s) {
    if (!s.en.enable_jsonld) return { note: 'Product JSON-LD enhancements are turned off: WooCommerce\'s own markup is left as it is.' };
    const g = validGtin(p.gtin), reg = p.reg.trim() !== '' && num(p.reg) > 0, a = availability(p).status;
    const m = { '@context': 'https://schema.org/', '@type': 'Product', name: p.name, url: HOME + 'product/' + p.slug + '/' };
    if (p.img) m.image = HOME + 'wp-content/uploads/' + p.slug + '.jpg';
    if (plain(p.desc)) m.description = plain(p.desc);
    if (p.sku.trim()) m.sku = p.sku.trim();
    if (g) { m['gtin' + g.length] = g; m.gtin = g; }
    const b = brandOf(p, s); if (b) m.brand = { '@type': 'Brand', name: b };
    if (reg) {
      const off = { '@type': 'Offer', price: num(activePrice(p)).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/' + (a === 'in_stock' ? 'InStock' : a === 'backorder' ? 'BackOrder' : 'OutOfStock'), url: m.url, itemCondition: 'https://schema.org/NewCondition' };
      if (s.rate !== '') off.shippingDetails = s.countries.map((c) => ({ '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: num(s.rate).toFixed(2), currency: 'USD' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: c },
        deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: { '@type': 'QuantitativeValue', minValue: +s.days[0], maxValue: +s.days[1], unitCode: 'DAY' }, transitTime: { '@type': 'QuantitativeValue', minValue: +s.days[2], maxValue: +s.days[3], unitCode: 'DAY' } } }));
      const rp = { '@type': 'MerchantReturnPolicy', applicableCountry: s.countries, returnPolicyCategory: s.retOk ? 'https://schema.org/MerchantReturnFiniteReturnWindow' : 'https://schema.org/MerchantReturnNotPermitted' };
      if (s.retOk) { rp.merchantReturnDays = s.retDays; rp.returnMethod = 'https://schema.org/ReturnByMail'; rp.returnFees = s.retFees === 'free' ? 'https://schema.org/FreeReturn' : 'https://schema.org/ReturnShippingFees'; }
      off.hasMerchantReturnPolicy = rp; m.offers = [off];
    }
    return m;
  }
  function robots(s) {
    if (!s.en.enable_robots) return '# Robots rules are turned off. Your existing robots.txt is left as it is.\n';
    const out = ['', '# Agent-Ready Store Kit: AI crawler rules', '# Store summary for AI agents: ' + HOME + 'llms.txt'];
    Object.keys(BOTS).forEach((t) => { const pol = s.robots[t] || s.robotsDefault; out.push('', 'User-agent: ' + t); if (pol === 'disallow') { out.push('Disallow: /'); return; } out.push('Disallow: /cart/', 'Disallow: /checkout/', 'Disallow: /my-account/', 'Disallow: /*?add-to-cart=', 'Allow: /'); });
    return out.join('\n') + '\n';
  }
  function identify(ua) { let m = null; for (const t in BOTS) if (BOTS[t][2] && ua.toLowerCase().includes(t.toLowerCase()) && (m === null || t.length > m.length)) m = t; return m; }

  // ---- UI ------------------------------------------------------------------------------------
  let tab = 'llms';
  const JS = (o) => JSON.stringify(o, null, 2);
  function renderAudit() {
    const s = S(), body = $('aud'); body.replaceChildren();
    visible().forEach((p) => { const a = audit(p, s);
      const tr = el('tr', { tabindex: '0', 'data-id': p.id, style: 'cursor:pointer' + (p.id === sel ? ';background:#eef4ff' : '') }, el('td', { text: p.name }), el('td', { text: String(a.score) }),
        el('td', {}, el('span', { class: 'pill ' + (a.grade === 'A' ? 'ok' : a.grade === 'B' ? 'info' : a.grade === 'C' ? 'warning' : 'fail'), text: a.grade })), el('td', { text: a.issues.length ? a.issues.map((c) => CHECKS[c][1] + ' (-' + CHECKS[c][0] + ')').join('; ') : 'No issues' }));
      const pick = () => { sel = p.id; loadEditor(); renderAll(); }; tr.addEventListener('click', pick); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(); }); body.append(tr); });
    const hidden = P.filter((p) => !p.vis); if (hidden.length) body.append(el('tr', {}, el('td', { colspan: 4, class: 'note', text: hidden.map((p) => p.name).join(', ') + ': hidden, so it is left out of the audit and all feeds.' })));
  }
  function renderOut() {
    const s = S(), v = visible(), p = P.find((x) => x.id === sel) || v[0];
    document.querySelectorAll('[data-out]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.out === tab)));
    let txt = '', note = '';
    if (tab === 'llms') { txt = llms(s); note = 'What an agent gets at ' + HOME + 'llms.txt.'; }
    else if (tab === 'feed') { txt = s.en.enable_ucp ? JS(feedJson(s)) : '// The UCP-style feed is turned off.'; note = 'The first feed page, showing the product selected in the audit (' + (p ? p.name : 'none') + ').'; }
    else if (tab === 'ld') { txt = p ? JS(jsonLd(p, s)) : ''; note = 'Product markup for the selected product (' + (p ? p.name : 'none') + '), with the plugin\'s additions: valid GTIN only, brand, shipping and return policy.'; }
    else { txt = robots(s); note = 'Rules appended to your robots.txt for the AI crawlers below.'; }
    $('out').textContent = txt; $('out-note').textContent = note;
  }
  function renderBots() {
    const b = $('bots'); b.replaceChildren();
    Object.keys(BOTS).forEach((t) => { const sl = el('select', { 'aria-label': 'Rule for ' + t }, el('option', { value: '', text: 'Default' }), el('option', { value: 'allow', text: 'Allow' }), el('option', { value: 'disallow', text: 'Disallow' })); sl.value = robotsPolicy[t] || '';
      sl.addEventListener('change', () => { if (sl.value) robotsPolicy[t] = sl.value; else delete robotsPolicy[t]; renderOut(); });
      b.append(el('tr', {}, el('td', {}, el('code', { text: t })), el('td', { text: BOTS[t][0] }), el('td', { text: BOTS[t][1] + (BOTS[t][2] ? '' : ' (robots.txt only, no user agent)') }), el('td', {}, sl))); });
  }
  function renderUa() { const t = identify($('ua').value); $('ua-out').textContent = t ? 'Identified as ' + t + ' (' + BOTS[t][0] + ', ' + BOTS[t][1] + '). The traffic log records it by this name.' : 'Not a known AI agent: logged as a regular visitor.'; }
  function loadEditor() {
    const p = P.find((x) => x.id === sel); $('ed-title').textContent = 'Edit product: ' + p.name;
    const m = { name: p.name, sku: p.sku, gtin: p.gtin, brand: p.brand, reg: p.reg, sale: p.sale, qty: p.qty, desc: p.desc, short: p.short }; for (const k in m) $('p-' + k).value = m[k];
    $('p-status').value = p.status; $('p-img').checked = p.img; $('p-vis').checked = p.vis;
  }
  function readEditor() {
    const p = P.find((x) => x.id === sel); ['name', 'sku', 'gtin', 'brand', 'reg', 'sale', 'qty', 'desc', 'short'].forEach((k) => (p[k] = $('p-' + k).value));
    p.status = $('p-status').value; p.img = $('p-img').checked; p.vis = $('p-vis').checked; if (!p.vis && !visible().length) { p.vis = true; $('p-vis').checked = true; } renderAll();
  }
  function renderAll() { renderAudit(); renderOut(); }
  document.querySelectorAll('[id^="p-"]').forEach((e) => e.addEventListener('input', readEditor));
  document.querySelectorAll('#st-name,#st-brand,#st-summary,#st-countries,#st-rate,#st-free,#st-days,#st-returns,#st-rdays,#st-rfees,[data-en],#rb-default').forEach((e) => e.addEventListener('input', renderAll));
  document.querySelectorAll('[data-out]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.out; renderOut(); }));
  $('ua').addEventListener('input', renderUa);
  [['01-product-page', 'Shopper view: sale price, stock and brand on the product page'], ['02-settings-shipping-returns', 'Settings: default brand, shipping and returns'], ['03-readiness-audit', 'Readiness audit with scores and failed checks'],
   ['04-agent-traffic', 'Agent traffic log with anonymised addresses'], ['05-catalog-feed', 'The live catalog feed in the browser'], ['06-llms-txt', 'The live /llms.txt']].forEach(([f, cap]) =>
    $('gallery').append(el('figure', {}, el('a', { href: 'media/' + f + '.png' }, el('img', { src: 'media/' + f + '.png', alt: cap, loading: 'lazy' })), el('figcaption', { text: cap }))));
  renderBots(); renderUa(); loadEditor(); renderAll();
})();

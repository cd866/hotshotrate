/* Black Ram Logistics - Broker and Shipper CRM.
   Public: data/crm.json (company names, cities, categories, why, haul history).
   PIN: phones, emails, and contact names from relay /financials key "crm".
   Notes, status, and follow-up dates save in localStorage (blackram_crm_v1).
   The relay has no CRM write path, so those stay on this phone.
   Charts first. City-level map only. Plain ASCII. 44px taps. */
(function () {
  'use strict';
  var URL_ = 'data/crm.json';
  var KEY = 'blackram_crm_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_SESSION_KEY = 'blackram_fin_session_v1';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var STATUSES = ['New', 'Called', 'Quoted', 'Hauled', 'Repeat', 'Not a Fit'];
  var ST_COL = {
    New: '#8F86B8', Called: '#60A5FA', Quoted: '#F2C94C',
    Hauled: '#34D399', Repeat: '#F59E0B', 'Not a Fit': '#6B7280'
  };
  var MAIL_SUB = 'Hotshot capacity in Jacksonville - Sand Lily Pad LLC';
  var MAIL_BODY = 'Hello,\n\nSand Lily Pad LLC (Black Ram Logistics) is a Jacksonville-based hotshot: 2026 Ram 3500 DRW and a 40 ft Big Tex gooseneck, 102 in wide, cargo OK up to 12,500 lb. We are looking for local and regional freight out of the Jacksonville, FL area.\n\nPlease let us know if you have any loads that fit.\n\nThank you,\nSand Lily Pad LLC\n';
  var st = {
    pub: null, pubErr: '', loading: false,
    contacts: null, pinErr: '', pinLoading: false,
    scope: 'jax', cat: 'all', dist: '100', status: 'all', sort: 'due',
    city: '', q: '', openId: '', map: null, layer: null
  };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ascii(v) { return String(v == null ? '' : v).replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x20-\x7E]/g, ''); }
  function $(id) { return document.getElementById(id); }
  function root() { return $('crm-root'); }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function pin() { try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); } catch (e) { return ''; } }
  function setPin(v) { try { if (v) localStorage.setItem(PIN_KEY, v); else localStorage.removeItem(PIN_KEY); } catch (e) { /* private mode */ } }
  function money(n) { if (n == null || !isFinite(n)) return '-'; var r = Math.round(n); return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US'); }
  function rpm(n) { return (n == null || !isFinite(n)) ? '-' : '$' + Number(n).toFixed(2) + '/mi'; }
  function md(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return (+p[1]) + '/' + (+p[2]) + '/' + p[0].slice(2); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function utc(iso) { iso = String(iso || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN; return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function daysTo(iso) { var a = utc(iso), b = utc(todayIso()); return (isNaN(a) || isNaN(b)) ? null : Math.round((a - b) / 86400000); }
  function entries() { return (st.pub && st.pub.entries) || []; }
  function recs() { return jget(KEY, {}) || {}; }
  function rec(id) { return recs()[id] || {}; }
  function saveRec(id, patch) {
    var all = recs(); all[id] = Object.assign({}, all[id] || {}, patch, { updated: new Date().toISOString() }); jset(KEY, all);
  }
  function statusOf(e) { var r = rec(e.id); return r.status || e.seed_status || 'New'; }
  function followOf(e) { return rec(e.id).followup || ''; }
  function notesOf(e) { return rec(e.id).notes || ''; }
  function unlocked() { return !!(st.contacts || finSession()); }
  function finSession() {
    try { return JSON.parse(sessionStorage.getItem(FIN_SESSION_KEY) || 'null'); } catch (e) { return null; }
  }
  function contactOf(id) {
    var c = st.contacts && st.contacts[id];
    if (c) return c;
    var fin = finSession();
    var bag = fin && fin.crm && fin.crm.contacts;
    return (bag && bag[id]) || null;
  }

  function loadPublic() {
    if (st.pub || st.loading) return;
    st.loading = true;
    fetch(URL_ + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { st.pub = j; st.pubErr = ''; })
      .catch(function (e) { st.pubErr = 'Could not load the CRM list (' + (e && e.message ? e.message : 'offline') + ').'; })
      .then(function () { st.loading = false; render(); if (pin()) fetchContacts(); });
  }

  function harvestContacts(data) {
    if (data && data.crm && data.crm.contacts) st.contacts = data.crm.contacts;
  }

  function fetchContacts() {
    var p = pin(); if (!p || st.pinLoading) return;
    var cached = finSession();
    if (cached) harvestContacts(cached);
    st.pinLoading = true; st.pinErr = '';
    fetch(RELAY + '/financials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p }), cache: 'no-store' })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (x.j && x.j.error === 'wrongpin') { st.pinErr = 'Wrong PIN. Try again.'; setPin(''); st.contacts = null; return; }
        if (!x.ok || !x.j || !x.j.data) { st.pinErr = 'Could not reach the private store.'; return; }
        try { sessionStorage.setItem(FIN_SESSION_KEY, JSON.stringify(x.j.data)); } catch (e) { /* ignore */ }
        harvestContacts(x.j.data);
        if (!st.contacts) st.pinErr = 'PIN worked, but contacts are not in the private store yet.';
        else st.pinErr = '';
        try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (e) { /* ignore */ }
      })
      .catch(function () { st.pinErr = 'Could not reach the private store.'; })
      .then(function () { st.pinLoading = false; render(); });
  }

  function cats() {
    var s = {}, out = [];
    entries().forEach(function (e) { if (e.category) s[e.category] = 1; });
    Object.keys(s).sort().forEach(function (k) { out.push(k); });
    return out;
  }

  function inScope(e) {
    if (st.scope === 'jax' && !e.jax) return false;
    if (st.scope === 'history' && !e.hist) return false;
    if (st.scope === 'brokers' && e.kind !== 'broker') return false;
    if (st.scope === 'shippers' && e.kind !== 'shipper') return false;
    if (st.cat !== 'all' && e.category !== st.cat) return false;
    if (st.status !== 'all' && statusOf(e) !== st.status) return false;
    if (st.city && (e.city + ', ' + e.state) !== st.city) return false;
    if (st.dist !== 'any' && e.miles != null && e.miles > +st.dist) return false;
    if (st.q) {
      var hay = (e.name + ' ' + e.city + ' ' + e.state + ' ' + e.category + ' ' + (e.why || '') + ' ' + (e.mc || '') + ' ' + ((e.hist && e.hist.last_lane) || '')).toLowerCase();
      if (hay.indexOf(st.q.toLowerCase()) < 0) return false;
    }
    return true;
  }

  function filtered() {
    var list = entries().filter(inScope);
    list.sort(function (a, b) {
      if (st.sort === 'due') {
        var fa = followOf(a) || '9999-99-99', fb = followOf(b) || '9999-99-99';
        if (fa !== fb) return fa < fb ? -1 : 1;
        var sa = statusOf(a), sb = statusOf(b);
        if (sa !== sb) return STATUSES.indexOf(sa) - STATUSES.indexOf(sb);
      } else if (st.sort === 'miles') {
        var ma = a.miles == null ? 9999 : a.miles, mb = b.miles == null ? 9999 : b.miles;
        if (ma !== mb) return ma - mb;
      } else if (st.sort === 'hauled') {
        var ga = (a.hist && a.hist.gross) || 0, gb = (b.hist && b.hist.gross) || 0;
        if (ga !== gb) return gb - ga;
      } else if (st.sort === 'last') {
        var da = (a.hist && a.hist.last_date) || '', db = (b.hist && b.hist.last_date) || '';
        if (da !== db) return db < da ? -1 : 1;
      }
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    });
    return list;
  }

  function funnelCounts(all) {
    var c = {}; STATUSES.forEach(function (s) { c[s] = 0; });
    all.forEach(function (e) { var s = statusOf(e); if (c[s] == null) c[s] = 0; c[s]++; });
    return c;
  }

  function funnelHtml(list) {
    var c = funnelCounts(list), max = 1, total = list.length;
    STATUSES.forEach(function (s) { if (c[s] > max) max = c[s]; });
    var rows = STATUSES.map(function (s) {
      var n = c[s] || 0, w = Math.max(n ? 8 : 0, Math.round(100 * n / max));
      var on = st.status === s ? ' aria-pressed="true"' : ' aria-pressed="false"';
      return '<button type="button" class="crm-fn-row' + (st.status === s ? ' on' : '') + '" data-crm-st="' + esc(s) + '"' + on + '>' +
        '<span class="crm-fn-k">' + esc(s) + '</span>' +
        '<span class="crm-fn-bar" aria-hidden="true"><i style="width:' + w + '%;background:' + ST_COL[s] + '"></i></span>' +
        '<b>' + n + '</b></button>';
    }).join('');
    return '<section class="crm-card crm-funnel" aria-label="Pipeline"><div class="crm-h-row"><h2 class="crm-h">Pipeline</h2><span class="crm-h-sub">' + total + ' shown</span></div>' + rows + '</section>';
  }

  function mapHtml() {
    return '<section class="crm-card crm-map-card" aria-label="Targets map"><div class="crm-h-row"><h2 class="crm-h">Map</h2><span class="crm-h-sub">City level</span></div>' +
      '<div id="crm-map" class="crm-map" role="img" aria-label="Map of CRM targets by city"></div>' +
      (st.city ? '<button type="button" class="crm-city-clear" data-crm-act="clear-city">Show all cities</button>' : '') +
      '</section>';
  }

  function filtersHtml() {
    function opt(val, label, cur) { return '<option value="' + esc(val) + '"' + (cur === val ? ' selected' : '') + '>' + esc(label) + '</option>'; }
    var catOpts = opt('all', 'All categories', st.cat) + cats().map(function (c) { return opt(c, c, st.cat); }).join('');
    var stOpts = opt('all', 'All statuses', st.status) + STATUSES.map(function (s) { return opt(s, s, st.status); }).join('');
    return '<section class="crm-filters" aria-label="Filters">' +
      '<label class="crm-lab">Show<select id="crm-scope">' +
        opt('jax', 'JAX area', st.scope) + opt('all', 'All', st.scope) + opt('history', 'Past loads', st.scope) +
        opt('brokers', 'Brokers', st.scope) + opt('shippers', 'Shippers', st.scope) +
      '</select></label>' +
      '<label class="crm-lab">Category<select id="crm-cat">' + catOpts + '</select></label>' +
      '<label class="crm-lab">Distance<select id="crm-dist">' +
        opt('25', 'Within 25 mi', st.dist) + opt('50', 'Within 50 mi', st.dist) +
        opt('100', 'Within 100 mi', st.dist) + opt('250', 'Within 250 mi', st.dist) +
        opt('any', 'Any distance', st.dist) +
      '</select></label>' +
      '<label class="crm-lab">Status<select id="crm-status">' + stOpts + '</select></label>' +
      '<label class="crm-lab">Sort<select id="crm-sort">' +
        opt('due', 'Follow-up due', st.sort) + opt('miles', 'Distance', st.sort) +
        opt('last', 'Last haul', st.sort) + opt('hauled', 'Total hauled', st.sort) +
        opt('name', 'Name', st.sort) +
      '</select></label>' +
      '<label class="crm-lab crm-lab-q">Search<input id="crm-q" type="search" placeholder="Name or city" value="' + esc(st.q) + '" autocomplete="off" /></label>' +
      '</section>';
  }

  function histLine(e) {
    var h = e.hist; if (!h) return '';
    var bits = [];
    if (h.last_date) bits.push(md(h.last_date));
    if (h.last_lane) bits.push(ascii(h.last_lane));
    if (h.last_rate != null) bits.push(money(h.last_rate));
    if (h.last_rpm != null) bits.push(rpm(h.last_rpm));
    if (h.gross != null && h.loads) bits.push(money(h.gross) + ' total / ' + h.loads + (h.loads === 1 ? ' load' : ' loads'));
    return bits.length ? '<p class="crm-hist">' + esc(bits.join(' | ')) + '</p>' : '';
  }

  function followLabel(iso) {
    if (!iso) return '';
    var d = daysTo(iso);
    if (d == null) return md(iso);
    if (d === 0) return 'Due today';
    if (d === 1) return 'Due tomorrow';
    if (d === -1) return '1 day late';
    if (d < 0) return Math.abs(d) + ' days late';
    return 'Due in ' + d + ' days';
  }

  function telHref(c) {
    if (!c) return '';
    if (c.tel) return 'tel:' + String(c.tel).replace(/\s+/g, '');
    if (c.phone) return 'tel:' + String(c.phone).replace(/[^\d+x]/gi, '');
    return '';
  }
  function mailHref(c) {
    if (!c || !c.email) return '';
    return 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent(MAIL_SUB) + '&body=' + encodeURIComponent(MAIL_BODY);
  }

  function actionsHtml(e) {
    var c = contactOf(e.id);
    var btns = '';
    if (!unlocked()) {
      btns += '<button type="button" class="crm-btn crm-btn-lock" data-crm-act="need-pin">Unlock to call</button>';
    } else {
      var tel = telHref(c);
      var mail = mailHref(c);
      var lane = (e.hist && e.hist.last_lane) || '';
      var attrs = ' data-dial-src="crm" data-dial-broker="' + esc(e.name) + '" data-dial-lane="' + esc(lane) + '"';
      if (tel) btns += '<a class="crm-btn crm-btn-call" href="' + esc(tel) + '" data-dial-kind="dial"' + attrs + '>Call</a>';
      if (mail) btns += '<a class="crm-btn crm-btn-mail" href="' + esc(mail) + '" data-dial-kind="email"' + attrs + '>Email</a>';
      if (!tel && !mail) btns += '<span class="crm-muted">No public phone on file</span>';
    }
    if (e.website) btns += '<a class="crm-btn crm-btn-web" href="' + esc(e.website) + '" target="_blank" rel="noopener">Website</a>';
    return '<div class="crm-acts">' + btns + '</div>';
  }

  function contactDetail(e) {
    if (!unlocked()) return '';
    var c = contactOf(e.id);
    if (!c) return '<p class="crm-muted">No private contact on file.</p>';
    var bits = [];
    if (c.contact_name) bits.push('<div class="crm-kv"><span>Contact</span><b>' + esc(c.contact_name) + '</b></div>');
    if (c.phone) bits.push('<div class="crm-kv"><span>Phone</span><b>' + esc(c.phone) + '</b></div>');
    if (c.email) bits.push('<div class="crm-kv"><span>Email</span><b>' + esc(c.email) + '</b></div>');
    if (c.note) bits.push('<p class="crm-fine">' + esc(ascii(c.note)) + '</p>');
    if (c.private_note) bits.push('<p class="crm-fine">' + esc(ascii(c.private_note)) + '</p>');
    return bits.join('') || '';
  }

  function cardHtml(e) {
    var open = st.openId === e.id;
    var stt = statusOf(e);
    var fol = followOf(e);
    var due = followLabel(fol);
    var dueCls = '';
    if (fol) { var d = daysTo(fol); dueCls = d == null ? '' : (d < 0 ? ' late' : (d === 0 ? ' today' : '')); }
    var stOpts = STATUSES.map(function (s) { return '<option value="' + esc(s) + '"' + (s === stt ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
    var mi = e.miles != null ? (e.miles < 10 ? (e.miles < 0.5 ? 'Local' : e.miles.toFixed(1) + ' mi') : Math.round(e.miles) + ' mi') : '';
    return '<article class="crm-card crm-co' + (open ? ' open' : '') + '" data-crm-id="' + esc(e.id) + '">' +
      '<button type="button" class="crm-co-top" data-crm-act="toggle" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<span class="crm-co-name">' + esc(ascii(e.name)) + '</span>' +
        '<span class="crm-co-meta">' + esc(e.city + ', ' + e.state) + (mi ? ' | ' + mi : '') + ' | ' + esc(e.category) + '</span>' +
        '<span class="crm-pill" style="background:' + ST_COL[stt] + '">' + esc(stt) + '</span>' +
        (due ? '<span class="crm-due' + dueCls + '">' + esc(due) + '</span>' : '') +
      '</button>' +
      histLine(e) +
      (open ? '<div class="crm-co-body">' +
        '<p class="crm-why">' + esc(ascii(e.why)) + '</p>' +
        (e.mc ? '<p class="crm-fine">' + esc(e.mc) + (e.dot ? ' | DOT ' + e.dot : '') + '</p>' : '') +
        contactDetail(e) +
        '<label class="crm-lab">Status<select class="crm-st" data-crm-field="status">' + stOpts + '</select></label>' +
        '<label class="crm-lab">Follow-up<input class="crm-fu" data-crm-field="followup" type="date" value="' + esc(fol) + '" /></label>' +
        '<label class="crm-lab crm-lab-notes">Notes<textarea class="crm-notes" data-crm-field="notes" rows="3" placeholder="Call notes stay on this phone">' + esc(notesOf(e)) + '</textarea></label>' +
        actionsHtml(e) +
      '</div>' : actionsHtml(e)) +
    '</article>';
  }

  function pinHtml() {
    if (unlocked() && st.contacts) {
      return '<p class="crm-pin-ok">Contacts unlocked on this phone.</p>';
    }
    return '<section class="crm-card crm-lock pin-lock">' +
      '<h3>Contacts are locked</h3>' +
      '<p class="crm-fine">Company names and cities are public. Phones, emails, and contact names open with the app PIN, same as Finance. Email opens a draft only and does not send.</p>' +
      '<form id="crm-pin-form" class="fin-pin-row" autocomplete="off">' +
      '<input id="crm-pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="btn primary">Unlock</button></form>' +
      (st.pinErr ? '<p class="crm-err" role="status">' + esc(st.pinErr) + '</p>' : '') +
      (st.pinLoading ? '<p class="crm-fine">Checking PIN...</p>' : '') +
      '</section>';
  }

  function render() {
    var el = root(); if (!el) return;
    if (st.loading && !st.pub) { el.innerHTML = '<p class="crm-fine">Loading CRM...</p>'; return; }
    if (st.pubErr && !st.pub) { el.innerHTML = '<p class="crm-err">' + esc(st.pubErr) + '</p>'; return; }
    var list = filtered();
    el.innerHTML =
      '<div class="crm-page">' +
        '<header class="crm-hdr"><h1>Broker CRM</h1><p>Jacksonville freight. Charts first. We do not contact anyone from this app.</p></header>' +
        (window.BlackRamDials ? window.BlackRamDials.panel('mini') : '') +
        funnelHtml(list) +
        mapHtml() +
        pinHtml() +
        filtersHtml() +
        '<div class="crm-list" id="crm-list">' + (list.length ? list.map(cardHtml).join('') : '<p class="crm-fine">No matches. Clear a filter.</p>') + '</div>' +
      '</div>';
    bind();
    paintMap(list);
  }

  function citiesFrom(list) {
    var m = {};
    list.forEach(function (e) {
      if (e.lat == null || e.lon == null) return;
      var k = e.city + ', ' + e.state;
      if (!m[k]) m[k] = { city: k, lat: e.lat, lon: e.lon, n: 0, names: [] };
      m[k].n++;
      m[k].names.push(e.name);
      /* average coords if several points share a label */
      m[k].lat = (m[k].lat * (m[k].n - 1) + e.lat) / m[k].n;
      m[k].lon = (m[k].lon * (m[k].n - 1) + e.lon) / m[k].n;
    });
    return Object.keys(m).map(function (k) { return m[k]; });
  }

  function paintMap(list) {
    var box = $('crm-map');
    if (!box || !window.L) return;
    var M = window.BRMap;
    if (st.map) {
      try { st.map.remove(); } catch (e) { /* ignore */ }
      st.map = null; st.layer = null;
    }
    var map = L.map(box, { zoomControl: true, scrollWheelZoom: false, attributionControl: true });
    st.map = map;
    if (M && M.tiles) M.tiles(map, 12);
    if (M && M.addStates) M.addStates(map);
    var cities = citiesFrom(list);
    var bounds = [];
    cities.forEach(function (c) {
      var icon = (M && M.pin) ? M.pin(c.n > 1 ? 'other' : 'pickup', c.n > 1 ? String(c.n) : 'S', false) : undefined;
      var mk = L.marker([c.lat, c.lon], icon ? { icon: icon, title: c.city, keyboard: true } : { title: c.city });
      mk.addTo(map);
      mk.bindTooltip(c.city + ' | ' + c.n, { direction: 'top', opacity: 0.95 });
      mk.on('click', function () { st.city = c.city; st.openId = ''; render(); });
      bounds.push([c.lat, c.lon]);
    });
    if (M && M.homeMarker) M.homeMarker(map);
    var home = (M && M.HOME) ? [M.HOME.lat, M.HOME.lon] : [30.33, -81.58];
    bounds.push(home);
    if (bounds.length) {
      try { map.fitBounds(bounds, { padding: [28, 28], maxZoom: 9 }); }
      catch (e) { map.setView(home, 8); }
    } else map.setView(home, 8);
    setTimeout(function () { try { map.invalidateSize(); } catch (e) { /* ignore */ } }, 80);
  }

  var bound = false;
  function bind() {
    var el = root(); if (!el || bound) return;
    bound = true;
    el.addEventListener('change', function (ev) {
      var t = ev.target, id = t && t.id;
      if (id === 'crm-scope') { st.scope = t.value; render(); return; }
      if (id === 'crm-cat') { st.cat = t.value; render(); return; }
      if (id === 'crm-dist') { st.dist = t.value; render(); return; }
      if (id === 'crm-status') { st.status = t.value; render(); return; }
      if (id === 'crm-sort') { st.sort = t.value; render(); return; }
      onChange(ev);
    });
    el.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t && t.id === 'crm-q') {
        st.q = t.value;
        var keep = t.selectionStart;
        var list = filtered();
        var box = $('crm-list');
        if (box) box.innerHTML = list.length ? list.map(cardHtml).join('') : '<p class="crm-fine">No matches. Clear a filter.</p>';
        t.focus();
        try { t.setSelectionRange(keep, keep); } catch (e) { /* ignore */ }
        return;
      }
      onNotes(ev);
    });
    el.addEventListener('submit', function (ev) {
      if (!ev.target || ev.target.id !== 'crm-pin-form') return;
      ev.preventDefault();
      var v = (($('crm-pin') && $('crm-pin').value) || '').trim();
      if (!v) { st.pinErr = 'Enter the app PIN.'; render(); return; }
      setPin(v); fetchContacts(); render();
    });
    el.addEventListener('click', onClick);
  }

  function onClick(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-crm-act],[data-crm-st]') : null;
    if (!t) return;
    var act = t.getAttribute('data-crm-act');
    var sid = t.getAttribute('data-crm-st');
    if (sid) { ev.preventDefault(); st.status = (st.status === sid) ? 'all' : sid; render(); return; }
    if (act === 'clear-city') { ev.preventDefault(); st.city = ''; render(); return; }
    if (act === 'need-pin') { ev.preventDefault(); var inp = $('crm-pin'); if (inp) { inp.focus(); inp.scrollIntoView({ block: 'center' }); } return; }
    if (act === 'toggle') {
      ev.preventDefault();
      var card = t.closest('[data-crm-id]');
      var id = card && card.getAttribute('data-crm-id');
      st.openId = (st.openId === id) ? '' : id;
      render();
      return;
    }
  }

  function onChange(ev) {
    var t = ev.target;
    var field = t && t.getAttribute && t.getAttribute('data-crm-field');
    if (!field || field === 'notes') return;
    var card = t.closest('[data-crm-id]');
    var id = card && card.getAttribute('data-crm-id');
    if (!id) return;
    var patch = {}; patch[field] = t.value;
    saveRec(id, patch);
    render();
  }

  var notesTimer = 0;
  function onNotes(ev) {
    var t = ev.target;
    if (!t || t.getAttribute('data-crm-field') !== 'notes') return;
    var card = t.closest('[data-crm-id]');
    var id = card && card.getAttribute('data-crm-id');
    if (!id) return;
    clearTimeout(notesTimer);
    notesTimer = setTimeout(function () { saveRec(id, { notes: t.value }); }, 200);
  }

  function onShow() { loadPublic(); render(); if (pin() && !st.contacts) fetchContacts(); }

  document.addEventListener('blackram:tab', function (e) { if (e.detail && e.detail.tab === 'crm') onShow(); });
  document.addEventListener('blackram:leaflet', function () { if ((document.documentElement.getAttribute('data-tab') || '') === 'crm') onShow(); });
  document.addEventListener('blackram:dials', function () {
    if ((document.documentElement.getAttribute('data-tab') || '') === 'crm' && root()) render();
  });
  document.addEventListener('blackram:financials', function () {
    var fin = finSession();
    if (fin) harvestContacts(fin);
    var p = root(); if (p && document.documentElement.getAttribute('data-tab') === 'crm') render();
  });
  if (document.documentElement.getAttribute('data-tab') === 'crm') onShow();

  window.BlackRamCrm = { open: function (id) { st.openId = id || ''; if (window.BlackRamApp && window.BlackRamApp.showTab) window.BlackRamApp.showTab('crm'); else onShow(); } };
})();

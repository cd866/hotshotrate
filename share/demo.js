/* Black Ram (Demo) - share build guard. Loaded first in <head> of share/index.html.
   Generated build: edit scripts/share/demo.js in the repo, then run scripts/build_share.py.
   1. Namespaces localStorage/sessionStorage under "brdemo:" so the demo never reads or
      overwrites the real app's PIN, caches or settings (same GitHub Pages origin).
   2. Never talks to the private relay/DF workers: those calls are answered locally from
      window.BR_DEMO_FIN (sample numbers). Other cross-origin calls are limited to public
      map/weather/routing services; anything else is refused.
   3. Turns off actions: load pulls, bank/insurance refresh, booking, calling, emailing,
      check-offs, PIN forms.
   4. Hides private sections (CRM, team, insurance, loans, tax, DOT, call sheet, PDFs...).
   5. Adds the "Sample numbers" tag to the header, every money screen and every sheet.
   Plain ASCII. */
(function () {
  'use strict';
  var PFX = 'brdemo:';
  var NOTE = 'Sample numbers for demo, not actual financials';
  var HIDDEN = { };  // all More tabs are in the demo, with sample data
  window.BR_DEMO = { note: NOTE, hidden: HIDDEN };

  /* ---- 1. storage namespace ---- */
  try {
    var SP = Storage.prototype;
    var gI = SP.getItem, sI = SP.setItem, rI = SP.removeItem, kI = SP.key;
    var own = function (st) {
      var out = [];
      for (var i = 0; i < st.length; i++) { var k = kI.call(st, i); if (k && k.indexOf(PFX) === 0) out.push(k); }
      return out;
    };
    SP.getItem = function (k) { return gI.call(this, PFX + k); };
    SP.setItem = function (k, v) { return sI.call(this, PFX + k, v); };
    SP.removeItem = function (k) { return rI.call(this, PFX + k); };
    SP.key = function (i) { var o = own(this)[i]; return o ? o.slice(PFX.length) : null; };
    SP.clear = function () { var st = this; own(st).forEach(function (k) { rI.call(st, k); }); };
    localStorage.setItem('blackram_relay_pin_v1', 'demo');
  } catch (e) { /* storage blocked: nothing private can be read either */ }

  /* hidden section in the URL -> Today (runs before the inline tab script in <head>) */
  function fixHash() {
    var h = String(location.hash || '').replace(/^#/, '').split('/')[0];
    if (HIDDEN[h]) { try { history.replaceState(null, '', location.pathname + location.search + '#today'); } catch (e) { location.hash = '#today'; } }
  }
  fixHash();
  window.addEventListener('hashchange', fixHash, true);

  /* ---- 2. network guard ---- */
  var SCRIPT = document.currentScript && document.currentScript.src;
  var BASE = SCRIPT ? new URL('./', SCRIPT).pathname : location.pathname.replace(/[^/]*$/, '');
  var PRIVATE = /(^|\.)workers\.dev$/i;
  var PUBLIC = /(^|\.)(open-meteo\.com|arcgisonline\.com|project-osrm\.org|openstreetmap\.org|komoot\.io)$/i;
  window.BR_DEMO.blocked = [];

  function jsonResp(obj, status) {
    return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json', 'X-Demo': '1' } });
  }
  function fakeRelay(u, init) {
    var p = u.pathname.replace(/\/+$/, '');
    window.BR_DEMO.blocked.push(u.hostname + p);
    var fin = window.BR_DEMO_FIN || null;
    if (p === '/financials' && fin) return jsonResp({ ok: true, data: fin, refresh: null, demo: true });
    if (p === '/insurance' && fin) return jsonResp({ ok: true, data: fin, refresh: null, demo: true });
    if (p === '/maintenance') return jsonResp({ ok: true, data: (fin && fin.maintenance) || { entries: [] }, entries: ((fin && fin.maintenance && fin.maintenance.applog && fin.maintenance.applog.entries) || []), demo: true });
    var R = window.BR_DEMO_REPORTS || {};
    if (p === '/reports') return jsonResp({ ok: true, data: R.index || { reports: [] }, demo: true });
    if (p === '/report') {
      try {
        var body = init && init.body;
        var req = typeof body === 'string' ? JSON.parse(body) : (body || {});
        if (req.part === 'pdf' && R.pdf64) {
          var bin = atob(R.pdf64), arr = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          return new Response(arr, { status: 200, headers: { 'Content-Type': 'application/pdf', 'X-Demo': '1' } });
        }
        return jsonResp({ ok: true, data: R.pages || { pages: [] }, demo: true });
      } catch (e) {
        return jsonResp({ ok: false, error: 'Turned off in the demo', demo: true }, 403);
      }
    }
    return jsonResp({ ok: false, error: 'Turned off in the demo', demo: true }, 403);
  }
  function classify(url) {
    var u;
    try { u = new URL(url, location.href); } catch (e) { return { kind: 'deny', u: null }; }
    if (u.protocol === 'data:' || u.protocol === 'blob:') return { kind: 'allow', u: u };
    if (u.origin === location.origin) return { kind: u.pathname.indexOf(BASE) === 0 ? 'allow' : 'deny', u: u };
    if (PRIVATE.test(u.hostname)) return { kind: 'relay', u: u };
    if (PUBLIC.test(u.hostname)) return { kind: 'allow', u: u };
    return { kind: 'deny', u: u };
  }
  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    var c = classify(url);
    if (c.kind === 'allow' && realFetch) return realFetch(input, init);
    if (c.kind === 'relay') return Promise.resolve(fakeRelay(c.u, init));
    window.BR_DEMO.blocked.push(String(url).slice(0, 120));
    return Promise.resolve(jsonResp({ ok: false, error: 'Turned off in the demo', demo: true }, 403));
  };
  try {
    var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, url) {
      this.__brDeny = classify(url).kind !== 'allow';
      if (this.__brDeny) window.BR_DEMO.blocked.push(String(url).slice(0, 120));
      return XO.apply(this, this.__brDeny ? [m, 'data:application/json,%7B%22ok%22%3Afalse%7D'] : arguments);
    };
    XMLHttpRequest.prototype.send = function () { return XS.apply(this, this.__brDeny ? [] : arguments); };
  } catch (e) { /* ignore */ }
  try {
    if (navigator.sendBeacon) navigator.sendBeacon = function () { return true; };
    ['WebSocket', 'EventSource'].forEach(function (name) {
      var Orig = window[name];
      if (!Orig) return;
      window[name] = function (url, x) {
        if (classify(url).kind !== 'allow') throw new Error('Turned off in the demo');
        return x === undefined ? new Orig(url) : new Orig(url, x);
      };
    });
  } catch (e) { /* ignore */ }

  /* ---- 3. actions off ---- */
  var BLOCK_IDS = /^(fin-bv-refresh|fin-refresh|fresh-pull|fresh-pull-go|refresh-btn|search-refresh-btn|search-pull|pull|df-reconnect|in-refresh|in-prog-refresh|ln-refresh|mt-refresh|mt-sync|dr-sync|ac-refresh|ac-csv|bw-refresh|bw-reset|deliver-sheet-confirm|relay-pin-save|relay-pin-clear|settings-relay-save|settings-relay-clear|load-fresh-pill|fresh-origin-gps)$/;
  var BLOCK_CLS = /\b(call-broker|call-sheet-btn|cc-call|book|deliver-btn|pu-btn|td-deliver|td-pickup)\b/;
  var BLOCK_TXT = /\b(refresh bluevine|refresh insurance|fresh pull|pull loads|pull now|run a pull|book( now)?|call|text|email|mark delivered|picked up|delivered\?|check off|sync|upload|send)\b/i;
  var toastT = null;
  function toast(msg) {
    var t = document.getElementById('demo-toast');
    if (!t) { t = document.createElement('div'); t.id = 'demo-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    t.className = 'show';
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.className = ''; }, 2200);
  }
  function block(e, msg) {
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    toast(msg || 'Turned off in the demo');
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a, button, [role="button"], [data-goto], [data-tab], [data-td-go], [data-td-q]') : null;
    if (!el) return;
    var go = el.getAttribute('data-goto') || el.getAttribute('data-tab') || el.getAttribute('data-td-go') || el.getAttribute('data-td-q') || '';
    if (HIDDEN[go]) return block(e, 'Not part of the demo');
    if (el.id && BLOCK_IDS.test(el.id)) return block(e);
    if (el.tagName === 'A') {
      var href = el.getAttribute('href') || '';
      if (/^(tel|mailto|sms|facetime|whatsapp):/i.test(href)) return block(e);
      if (/^https?:/i.test(href)) {
        var c = classify(href);
        if (c.kind !== 'allow' && !/(^|\.)(esri\.com|openstreetmap\.org|maps\.apple\.com|google\.com)$/i.test(c.u ? c.u.hostname : '')) return block(e);
      }
      return;
    }
    var cls = String(el.className && el.className.baseVal != null ? el.className.baseVal : el.className || '');
    if (BLOCK_CLS.test(cls)) return block(e);
    if (el.getAttribute('role') === 'tab' || el.closest('.tabbar, .more-grid, .appbar')) return;
    var txt = ((el.textContent || '') + ' ' + (el.getAttribute('aria-label') || '')).replace(/\s+/g, ' ').trim();
    if (txt.length < 60 && BLOCK_TXT.test(txt)) return block(e);
  }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target;
    var id = (f && f.id) || '';
    if (/pin|relay|fresh-pull|deliver|done|connect|notes/i.test(id) || (f && f.getAttribute && f.getAttribute('action'))) block(e);
  }, true);

  /* ---- 5. sample tag ---- */
  var MONEY_PANELS = ['panel-today', 'panel-fin', 'panel-kpis', 'panel-reports', 'panel-targets', 'panel-gallery', 'panel-check', 'panel-searches', 'panel-crm', 'panel-actions', 'panel-pdfs', 'panel-acct', 'panel-ins', 'panel-maint', 'panel-dot', 'panel-tax', 'panel-bills', 'panel-loans', 'callsheet', 'tm-view', 'd3-view', 'p360-view'];
  function foot() {
    var p = document.createElement('p');
    p.className = 'demo-foot';
    p.textContent = NOTE + '.';
    return p;
  }
  function tagAll() {
    var bar = document.getElementById('appbar');
    if (bar && !document.getElementById('demo-pill')) {
      var pill = document.createElement('span');
      pill.id = 'demo-pill';
      pill.className = 'demo-pill';
      pill.title = NOTE;
      pill.setAttribute('aria-label', NOTE);
      pill.textContent = 'Sample numbers';
      var brand = document.getElementById('appbar-home');
      if (brand && brand.nextSibling) bar.insertBefore(pill, brand.nextSibling); else bar.appendChild(pill);
    }
    MONEY_PANELS.forEach(function (id) {
      var p = document.getElementById(id);
      if (!p) return;
      var last = p.lastElementChild;
      if (!last || !last.classList.contains('demo-foot')) {
        var old = p.querySelector(':scope > .demo-foot');
        if (old) old.remove();
        p.appendChild(foot());
      }
    });
    document.querySelectorAll('[role="dialog"]:not(#more-sheet *):not([hidden]), .sheet:not([hidden])').forEach(function (d) {
      if (d.closest('#more-sheet')) return;
      var inner = d.querySelector('.sheet-inner') || d;
      if (!inner.querySelector(':scope > .demo-foot')) inner.appendChild(foot());
    });
  }
  var pend = false;
  function schedule() {
    if (pend) return;
    pend = true;
    (window.requestAnimationFrame || setTimeout)(function () { pend = false; tagAll(); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.documentElement.classList.add('br-demo');
    tagAll();
    try { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] }); } catch (e) { /* old browser */ }
  });
})();

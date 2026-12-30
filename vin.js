/* Black Ram Logistics - vehicle VINs (v361).
   VINs come only from the PIN-gated /financials payload key vehicle_ids.
   Locked rows show a mask and Show VIN, which uses the existing app PIN.
   Nothing here is stored in the public repo. No polling. */
(function () {
  'use strict';

  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var MASK = '*****************';
  var KEYS = {
    ram_3500: 'RAM 3500 VIN',
    big_tex: 'Big Tex VIN',
    international_lt: 'International LT VIN'
  };
  var openForm = '';
  var revealed = {};

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pin() {
    try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); }
    catch (e) { return ''; }
  }
  function payload() {
    var A = window.BlackRamApp;
    if (A && A.financePayload) {
      var d = A.financePayload();
      if (d) return d;
    }
    try {
      var raw = sessionStorage.getItem(FIN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function vinOf(key) {
    var d = payload();
    var ids = d && d.vehicle_ids;
    if (!ids || typeof ids !== 'object') return '';
    var rec = ids[key];
    if (rec && typeof rec === 'object') rec = rec.vin;
    return String(rec || '').trim();
  }
  function unlocked() {
    return !!(pin() && payload());
  }
  function rowHtml(key, rig) {
    var label = KEYS[key] || 'VIN';
    var vin = unlocked() ? vinOf(key) : '';
    var show = unlocked() && revealed[key] && vin;
    var value = show ? vin : MASK;
    var cls = rig ? 'rig-spec is-wide vin-row vin-private' : 'fl-spec is-wide vin-row vin-private';
    var body = rig
      ? '<dt>' + esc(label) + '</dt><dd>'
      : '<span>' + esc(label) + '</span><b>';
    var end = rig ? '</dd>' : '</b>';
    var acts = '';
    if (show) {
      acts = '<button type="button" class="vin-btn" data-vin-copy="' + esc(key) + '">Copy</button>';
    } else {
      acts = '<button type="button" class="vin-btn" data-vin-show="' + esc(key) + '">Show VIN</button>';
    }
    var form = '';
    if (openForm === key) {
      form = '<form class="vin-pin fin-pin-row" data-vin-pin="' + esc(key) + '" autocomplete="off">' +
        '<input type="password" inputmode="numeric" autocomplete="current-password" placeholder="App PIN" aria-label="App PIN" />' +
        '<button type="submit" class="btn primary">Unlock</button></form>' +
        '<p class="pin-lock-note">One PIN unlocks Finance and vehicle VINs on this phone.</p>';
    }
    var note = '';
    if (unlocked() && revealed[key] && !vin) note = '<p class="vin-note">VIN not on file.</p>';
    return '<' + (rig ? 'div' : 'div') + ' class="' + cls + '" data-vin-key="' + esc(key) + '">' +
      body + '<span class="vin-mask' + (show ? ' is-open' : '') + '">' + esc(value) + '</span>' + acts + end +
      form + note + '</div>';
  }
  function blockHtml(keys, rig) {
    return keys.map(function (k) { return rowHtml(k, rig); }).join('');
  }
  function paintHost(sel, keys, rig) {
    var host = document.querySelector(sel);
    if (!host) return;
    host.innerHTML = blockHtml(keys, rig);
  }
  function paint() {
    paintHost('#rig-vin-ram', ['ram_3500', 'big_tex'], true);
    paintHost('#rig-vin-lt', ['international_lt'], true);
    paintHost('#fleet-vin-ram-3500', ['ram_3500', 'big_tex'], false);
    paintHost('#fleet-vin-intl-lt-2019', ['international_lt'], false);
  }
  function unlockWith(pinValue) {
    var A = window.BlackRamApp;
    if (A && A.setRelayPin) A.setRelayPin(pinValue);
    else {
      try { localStorage.setItem(PIN_KEY, pinValue); } catch (e) { /* ignore */ }
    }
    if (A && A.fetchFinance) return A.fetchFinance(true);
    return Promise.resolve();
  }
  function copyVin(key) {
    var vin = vinOf(key);
    if (!vin) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(vin).catch(function () { /* ignore */ });
    }
  }

  document.addEventListener('click', function (ev) {
    var show = ev.target.closest && ev.target.closest('[data-vin-show]');
    if (show) {
      var key = show.getAttribute('data-vin-show');
      if (!pin()) {
        openForm = key;
        paint();
        return;
      }
      revealed[key] = true;
      openForm = '';
      if (!payload() && window.BlackRamApp && window.BlackRamApp.fetchFinance) {
        window.BlackRamApp.fetchFinance(true).then(paint);
      }
      paint();
      return;
    }
    var copy = ev.target.closest && ev.target.closest('[data-vin-copy]');
    if (copy) copyVin(copy.getAttribute('data-vin-copy'));
  });
  document.addEventListener('submit', function (ev) {
    var form = ev.target.closest && ev.target.closest('[data-vin-pin]');
    if (!form) return;
    ev.preventDefault();
    var key = form.getAttribute('data-vin-pin');
    var input = form.querySelector('input');
    var v = input ? String(input.value || '').trim() : '';
    if (!v) return;
    revealed[key] = true;
    openForm = '';
    unlockWith(v).then(paint);
  });
  document.addEventListener('blackram:financials', paint);
  document.addEventListener('blackram:tab', function () { setTimeout(paint, 0); });
  window.addEventListener('beforeprint', function () {
    revealed = {};
    openForm = '';
    paint();
  });

  window.BlackRamVin = { paint: paint, mask: MASK };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
  else paint();
})();

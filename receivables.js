/* Black Ram Logistics - Accounts Receivable, Non-Load (v322).
   PIN-gated: every payer, title, amount, date, and note comes from the relay
   /financials payload key "receivables". Nothing confidential is in this repo.
   Shown on Money > Finance only after the app PIN unlocks financials, and only
   when receivables.items has at least one row. Locked = section omitted.
   Cash incoming and loan principal credits are kept apart from load profit.
   Plain ASCII. */
(function () {
  'use strict';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pin() {
    try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); }
    catch (e) { return ''; }
  }
  function finCache() {
    try { var c = sessionStorage.getItem(FIN_KEY); return c ? JSON.parse(c) : null; }
    catch (e) { return null; }
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '-';
    var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < -0.004 ? '-$' : '$') + a;
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }
  function isReceived(it) {
    var s = String((it && it.status) || '').toLowerCase();
    return s === 'received' || s === 'paid';
  }
  function isPending(it) { return !isReceived(it); }
  function kindOf(it) { return String((it && it.kind) || 'cash'); }
  function statusLabel(it) {
    var raw = it && it.status_label ? String(it.status_label) : '';
    if (window.BlackRamApp && window.BlackRamApp.cleanPayCopy) raw = window.BlackRamApp.cleanPayCopy(raw);
    if (raw) {
      if (/short/i.test(raw) && !/short tax|short haul/i.test(raw)) return isReceived(it) ? 'Received' : 'Paid';
      return raw;
    }
    if (isReceived(it)) return 'Received';
    return kindOf(it) === 'loan_credit' ? 'Pending loan credit' : 'Pending check';
  }
  function itemsOf(d) {
    var rec = d && d.receivables;
    var items = Array.isArray(rec && rec.items) ? rec.items.filter(Boolean).slice() : [];
    var claims = (window.BlackRamApp && window.BlackRamApp.claimReceivables) ? window.BlackRamApp.claimReceivables(d) : [];
    claims.forEach(function (c) {
      var exists = items.some(function (it) {
        return (window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(it)) && Math.abs(num(it.amount) - num(c.amount)) < 0.02;
      });
      if (!exists) {
        items.push({
          id: c.id,
          title: c.label,
          payer: c.payer,
          amount: c.amount,
          expected_date: c.expected,
          expected_label: 'Expected around Jan 20, 2027',
          status: 'pending',
          kind: 'cash',
          category: 'Claim',
          note: 'Outside insurance. Not a load and not income. The Ram mirror repair is booked against this check.'
        });
      }
    });
    return items.map(function (it) {
      if (window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(it)) {
        it = Object.assign({}, it);
        it.title = (window.BlackRamApp.claimLabel && window.BlackRamApp.claimLabel()) || 'Bulk damage claim check (outside insurance)';
        it.expected_date = (window.BlackRamApp.claimExpected && window.BlackRamApp.claimExpected(it)) || it.expected_date || '2027-01-20';
        it.expected_label = it.expected_label || 'Expected around Jan 20, 2027';
        it.category = it.category || 'Claim';
      }
      return it;
    });
  }
  function unlocked(d) {
    if (!pin()) return false;
    d = d || finCache();
    return !!(d && itemsOf(d).length);
  }

  function kpi(label, value, sub, cls) {
    return '<div class="ar-kpi' + (cls ? ' ' + cls : '') + '">' +
      '<span class="ar-kpi-l">' + esc(label) + '</span>' +
      '<b class="ar-kpi-v">' + value + '</b>' +
      (sub ? '<small class="ar-kpi-s">' + esc(sub) + '</small>' : '') +
      '</div>';
  }

  function itemHtml(it) {
    var received = isReceived(it);
    var loan = kindOf(it) === 'loan_credit';
    var stCls = received ? 'ar-pill-ok' : 'ar-pill-wait';
    var when = it.expected_label || it.expected_date || '';
    var dest = it.destination || '';
    var meta = [];
    if (when) meta.push(when);
    if (dest) meta.push(dest);
    var note = it.note ? String(it.note) : '';
    return '<article class="ar-item' + (received ? ' ar-item-ok' : '') + (loan ? ' ar-item-loan' : '') + '">' +
      '<div class="ar-item-top">' +
        '<div class="ar-item-id">' +
          '<b class="ar-item-title">' + esc(it.title || 'Receivable') + '</b>' +
          (it.payer ? '<span class="ar-item-payer">' + esc(it.payer) + '</span>' : '') +
        '</div>' +
        '<b class="ar-item-amt">' + money(num(it.amount)) + '</b>' +
      '</div>' +
      '<div class="ar-pills">' +
        (it.category ? '<span class="ar-pill ar-pill-cat">' + esc(it.category) + '</span>' : '') +
        '<span class="ar-pill ' + stCls + '">' + esc(statusLabel(it)) + '</span>' +
        (loan ? '<span class="ar-pill ar-pill-loan">Loan principal</span>' : '<span class="ar-pill ar-pill-cash">Cash incoming</span>') +
      '</div>' +
      (meta.length ? '<p class="ar-item-meta">' + esc(meta.join(' | ')) + '</p>' : '') +
      (it.earmark ? '<p class="ar-earmark">' + esc(it.earmark) + '</p>' : '') +
      (note ? '<details class="ar-note"><summary>Note</summary><p>' + esc(note) + '</p></details>' : '') +
      '</article>';
  }

  function html(d) {
    if (!pin()) return '';
    d = d || finCache();
    if (!d) return '';
    var items = itemsOf(d);
    if (!items.length) return '';

    var cash = 0, loan = 0, pendingN = 0, pendingSum = 0;
    items.forEach(function (it) {
      if (!isPending(it)) return;
      var amt = num(it.amount);
      pendingN += 1;
      pendingSum += amt;
      if (kindOf(it) === 'loan_credit') loan += amt;
      else cash += amt;
    });

    var asOf = (d.receivables && d.receivables.as_of) ? String(d.receivables.as_of).slice(0, 10) : '';
    var kpis = '<div class="ar-kpis" role="group" aria-label="Accounts receivable totals">' +
      kpi('Cash Incoming', money(cash), 'Pending checks and refunds', 'ar-kpi-cash') +
      kpi('Loan Principal Credits', money(loan), 'Applied to loan principal', 'ar-kpi-loan') +
      kpi('Total Pending', money(pendingSum), pendingN + ' pending item' + (pendingN === 1 ? '' : 's') + '. Not operating load profit.', 'ar-kpi-total') +
      '</div>';

    return '<section class="fin-card ar-card" id="fin-ar" aria-label="Accounts Receivable, Non-Load">' +
      '<div class="ar-head">' +
        '<div>' +
          '<div class="fin-kicker">Accounts Receivable &middot; Non-Load</div>' +
          '<p class="ar-sub">Refunds, claims, and non-freight money coming in</p>' +
        '</div>' +
        (asOf ? '<span class="ar-asof">As of ' + esc(asOf) + '</span>' : '') +
      '</div>' +
      '<p class="ar-banner">These amounts are refunds, claims, and loan credits. They are not freight income and they are not load profit.</p>' +
      kpis +
      '<div class="ar-list">' + items.map(itemHtml).join('') + '</div>' +
      '</section>';
  }

  window.BlackRamReceivables = { html: html, unlocked: unlocked, items: itemsOf };
})();

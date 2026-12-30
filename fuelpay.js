/* Black Ram Logistics - Fuel paydown tracker (v358).
   PIN-gated: every figure comes from data.fuel_paydown on the relay
   /financials payload. Nothing financial is stored in this repo.
   Hide the tracker when fuel_paydown is missing. Null means unknown,
   never zero. Read-only: no payment actions and no extra relay calls.
   Plain ASCII. */
(function () {
  'use strict';

  var FIN_KEY = 'blackram_fin_session_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var st = { open: false, filter: 'all' };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isNum(n) { return n != null && n !== '' && isFinite(Number(n)); }
  function money(n) {
    if (!isNum(n)) return 'Unknown';
    var v = Number(n);
    var neg = v < -0.004;
    return (neg ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function day(iso) {
    if (!iso) return 'Unknown';
    var p = String(iso).slice(0, 10).split('-');
    if (p.length < 3 || !p[0]) return 'Unknown';
    return (MON[Number(p[1]) - 1] || '?') + ' ' + Number(p[2]) + ', ' + p[0];
  }
  function finCache() {
    try { var c = sessionStorage.getItem(FIN_KEY); return c ? JSON.parse(c) : null; }
    catch (e) { return null; }
  }
  function payload(d) {
    if (d && d.fuel_paydown) return d;
    if (window.BlackRamApp && window.BlackRamApp.financePayload) {
      var live = window.BlackRamApp.financePayload();
      if (live) return live;
    }
    return finCache();
  }
  function trackerOf(d) {
    var src = payload(d);
    var fp = src && src.fuel_paydown;
    if (!fp || typeof fp !== 'object') return null;
    return fp;
  }
  function present(d) { return !!trackerOf(d); }
  function totalsOf(fp) { return (fp && fp.totals) || {}; }
  function estMark(on) { return on ? ' <em class="fp-est">estimated</em>' : ''; }
  function flagHtml(line) {
    var bits = [];
    if (line && line.estimated) bits.push('<i class="fp-flag fp-flag-est">estimated</i>');
    if (line && (line.needs_confirmation || line.unconfirmed)) bits.push('<i class="fp-flag fp-flag-need">needs confirmation</i>');
    if (line && line.auto) bits.push('<i class="fp-flag">auto</i>');
    return bits.length ? '<div class="fp-flags">' + bits.join('') + '</div>' : '';
  }
  function truckLabel(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (/ram\s*3500/i.test(s)) return 'RAM 3500';
    if (/international\s*lt/i.test(s) || /^lt$/i.test(s)) return 'International LT';
    return s;
  }
  function productLabel(p) {
    var s = String(p || '').trim();
    if (/^def$/i.test(s)) return 'DEF';
    if (/diesel/i.test(s)) return 'Diesel';
    return s || 'Fuel';
  }
  function typeLabel(t) {
    if (t === 'charge') return 'Charge';
    if (t === 'ben_payment') return "Ben's payment";
    if (t === 'repayment') return 'Repayment';
    if (t === 'passthrough') return 'Pass-through';
    if (t === 'company_card_payment') return 'Company card payment';
    return t || 'Entry';
  }
  function earlierRepaid(t) {
    if (!isNum(t.paid_back_to_ben) || !isNum(t.paid_back_applied_to_current_owed)) return null;
    return Number(t.paid_back_to_ben) - Number(t.paid_back_applied_to_current_owed);
  }
  function kpiHtml(d) {
    var fp = trackerOf(d);
    if (!fp) return '';
    var t = totalsOf(fp);
    var owed = money(t.still_owed_to_ben);
    var used = money(t.fuel_used);
    var back = money(t.paid_back_to_ben);
    var aria = 'Fuel paydown. Still owed to Ben ' + owed +
      '. Fuel used ' + used + '. Paid back ' + back + '. Open the fuel paydown tracker';
    return '<button type="button" class="fin-card fin-fuel-kpi tl-tap" data-fp-open="1" aria-label="' + esc(aria) + '">' +
      '<div class="fp-kpi-top"><span class="fin-kicker">Fuel paydown</span><span class="fp-kpi-go">Open tracker</span></div>' +
      '<div class="fp-kpi-owed"><span>Still owed to Ben</span><b>' + esc(owed) + '</b>' +
      (t.still_owed_estimated ? '<em class="fp-est">estimated</em>' : '') + '</div>' +
      '<div class="fp-kpi-row">' +
      '<span>Fuel used <b>' + esc(used) + '</b></span>' +
      '<span>Paid back <b>' + esc(back) + '</b></span>' +
      '</div></button>';
  }
  function mathRow(label, value, extra) {
    return '<div class="fp-math-row"><span>' + label + (extra || '') + '</span><b>' + esc(value) + '</b></div>';
  }
  function owedMathHtml(t) {
    var earlier = earlierRepaid(t);
    var html = '<section class="fin-card fp-card fp-math">' +
      '<div class="fin-kicker">Still owed to Ben</div>' +
      '<div class="fp-hero-n">' + esc(money(t.still_owed_to_ben)) + '</div>' +
      (t.still_owed_estimated ? '<p class="fp-note">This owed balance is estimated.</p>' : '') +
      '<div class="fp-math-list">' +
      mathRow('Paid by Ben out of pocket', money(t.paid_by_ben_out_of_pocket), t.paid_by_ben_estimated ? estMark(true) : '') +
      mathRow('Paid back applied to current owed', money(t.paid_back_applied_to_current_owed)) +
      mathRow('Still owed', money(t.still_owed_to_ben), t.still_owed_estimated ? estMark(true) : '') +
      '</div>' +
      '<p class="fp-note">Still owed starts from what Ben paid out of pocket, then subtracts only the repayments applied to the current balance.</p>' +
      '<div class="fp-math-list fp-math-side">' +
      mathRow('Paid back to Ben, all recorded', money(t.paid_back_to_ben)) +
      mathRow('Of which applied to current owed', money(t.paid_back_applied_to_current_owed));
    if (earlier == null) html += mathRow('Earlier repayments not subtracted', 'Unknown');
    else if (Math.abs(earlier) > 0.004) {
      html += mathRow('Earlier repayments not subtracted', money(earlier));
      html += '<p class="fp-note">Paid back to Ben includes earlier repayments that are not subtracted from the current owed balance.</p>';
    } else {
      html += '<p class="fp-note">Every recorded repayment is applied to the current owed balance.</p>';
    }
    html += '</div></section>';
    return html;
  }
  function fuelUsedHtml(t) {
    return '<section class="fin-card fp-card">' +
      '<div class="fin-kicker">Fuel used</div>' +
      '<div class="fp-hero-n">' + esc(money(t.fuel_used)) + '</div>' +
      (t.fuel_used_estimated ? '<p class="fp-note">Some fuel charges are estimated.</p>' : '') +
      '<div class="fp-math-list">' +
      mathRow('Diesel', money(t.fuel_used_diesel)) +
      mathRow('DEF', money(t.fuel_used_def)) +
      mathRow('Through', t.fuel_used_through ? day(t.fuel_used_through) : 'Unknown') +
      '</div>' +
      '<p class="fp-note">DEF is fuel and stays its own line. Later fuel after the through-date is not in this ledger.</p>' +
      '</section>';
  }
  function cardHtml(t) {
    var confirmed = t.card_balance_confirmed === true;
    var bal = t.card_balance;
    var html = '<section class="fin-card fp-card">' +
      '<div class="fin-kicker">Card balance</div>' +
      '<div class="fp-hero-n">' + esc(money(bal)) + '</div>' +
      '<p class="fp-note">' + (bal == null ? 'Card balance is unknown.' :
        (confirmed ? 'Confirmed' : 'Not confirmed') +
        (t.card_balance_as_of ? ' as of ' + day(t.card_balance_as_of) : ', as-of date unknown') + '.') + '</p>';
    if (t.card_balance_estimated_remaining == null) {
      html += '<p class="fp-note">A later remaining card balance is not confirmed.</p>';
    } else {
      html += mathRow('Later remaining balance', money(t.card_balance_estimated_remaining));
    }
    if (t.card_balance_note) html += '<p class="fp-note">' + esc(t.card_balance_note) + '</p>';
    html += '<div class="fp-math-list">' +
      mathRow('Other card, estimated', money(t.card_other_estimated_balance)) +
      mathRow('Other card as of', t.card_other_estimated_as_of ? day(t.card_other_estimated_as_of) : 'Unknown') +
      '</div>';
    if (t.card_other_note) html += '<p class="fp-note">' + esc(t.card_other_note) + '</p>';
    html += '</section>';
    return html;
  }
  function companyHtml(t) {
    return '<section class="fin-card fp-card">' +
      '<div class="fin-kicker">Company-funded card payments</div>' +
      '<div class="fp-hero-n">' + esc(money(t.company_funded_card_payments)) + '</div>' +
      (t.company_funded_card_payments_note ? '<p class="fp-note">' + esc(t.company_funded_card_payments_note) + '</p>' : '') +
      '<div class="fp-math-list">' +
      mathRow('Pass-through transfers to Ben', money(t.passthrough_transfers_to_ben)) +
      mathRow('Still owed if those were repayments', money(t.still_owed_if_passthrough_transfers_were_repayments),
        ' <em class="fp-est">unconfirmed</em>') +
      '</div>' +
      '<p class="fp-note">Pass-through transfers are booked as company funds passed through Ben onto the card. They are not subtracted from still owed unless later confirmed as repayments.</p>' +
      '</section>';
  }
  function chartPoints(fp) {
    var pts = [];
    (fp.lines || []).forEach(function (line) {
      if (!line || line.owed_after == null || !isNum(line.owed_after)) return;
      pts.push({ date: line.date, owed: Number(line.owed_after), type: line.type });
    });
    return pts;
  }
  function chartHtml(fp) {
    var pts = chartPoints(fp);
    if (!pts.length) {
      return '<section class="fin-card fp-card fp-chart"><div class="fin-kicker">Running owed balance</div>' +
        '<p class="fp-note">No running owed balance is on file yet.</p></section>';
    }
    var W = 640, H = 220, L = 56, R = 16, T = 18, B = 32;
    var vals = pts.map(function (p) { return p.owed; }).concat([0]);
    var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
    if (max === min) { max += 1; min = Math.max(0, min - 1); }
    var pad = (max - min) * 0.12 || 10;
    max += pad; min = Math.min(0, min - pad * 0.2);
    function x(i) { return L + (W - L - R) * (pts.length === 1 ? 0.5 : i / (pts.length - 1)); }
    function y(v) { return T + (H - T - B) * (1 - (v - min) / (max - min)); }
    var d = '';
    pts.forEach(function (p, i) {
      if (i === 0) d += 'M' + x(0).toFixed(1) + ' ' + y(p.owed).toFixed(1);
      else d += 'H' + x(i).toFixed(1) + 'V' + y(p.owed).toFixed(1);
    });
    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var v = min + (max - min) * g / 4;
      grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="fp-grid"/>' +
        '<text x="' + (L - 6) + '" y="' + (y(v) + 3).toFixed(1) + '" class="fp-axis" text-anchor="end">' + esc(money(v).replace('.00', '')) + '</text>';
    }
    var ticks = '';
    var marks = pts.length === 1 ? [0] : [0, Math.round((pts.length - 1) / 2), pts.length - 1];
    marks.forEach(function (i, idx) {
      ticks += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" class="fp-axis" text-anchor="' +
        (idx === 0 ? 'start' : idx === marks.length - 1 ? 'end' : 'middle') + '">' + esc(day(pts[i].date).replace(/, \d{4}$/, '')) + '</text>';
    });
    var dots = pts.map(function (p, i) {
      return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.owed).toFixed(1) + '" r="3.5" class="fp-dot"/>';
    }).join('');
    var last = pts[pts.length - 1];
    return '<section class="fin-card fp-card fp-chart">' +
      '<div class="fin-kicker">Running owed balance</div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="fp-svg" role="img" aria-label="Running amount still owed to Ben">' +
      grid + '<path d="' + d + '" class="fp-line"/>' + dots + ticks + '</svg>' +
      '<p class="fp-note">Last point ' + esc(money(last.owed)) + ' on ' + esc(day(last.date)) + '. Charges do not move this balance.</p>' +
      '</section>';
  }
  function lineTitle(line) {
    if (line.type === 'charge') {
      return productLabel(line.product) + (line.vendor ? ' | ' + line.vendor : '');
    }
    return typeLabel(line.type) + (line.counterparty ? ' | ' + line.counterparty : '');
  }
  function lineSub(line) {
    var bits = [];
    if (line.type === 'charge') {
      var truck = truckLabel(line.truck);
      if (truck) bits.push(truck);
      if (line.paid_by) bits.push('Paid by ' + line.paid_by);
      if (line.gallons != null && isNum(line.gallons)) bits.push(Number(line.gallons) + ' gal');
      if (line.load_id) bits.push('Load ' + line.load_id);
      else if (line.load_note) bits.push(line.load_note);
      if (line.partner_capital) bits.push('Partner capital');
    } else {
      if (line.method) bits.push(line.method);
      if (line.counts_against_current_owed === false && (line.type === 'repayment' || line.type === 'passthrough' || line.type === 'company_card_payment')) {
        bits.push('Does not change current owed');
      }
      if (line.owed_after != null && isNum(line.owed_after)) bits.push('Owed after ' + money(line.owed_after));
      if (line.note) bits.push(line.note);
    }
    return bits.join(' | ');
  }
  function historyHtml(fp) {
    var filter = st.filter || 'all';
    var lines = (fp.lines || []).slice().sort(function (a, b) {
      if (a.date === b.date) return String(b.id || '').localeCompare(String(a.id || ''));
      return a.date < b.date ? 1 : -1;
    }).filter(function (line) {
      if (filter === 'all') return true;
      return line.type === filter;
    });
    var filters = [
      ['all', 'All'],
      ['charge', 'Charges'],
      ['ben_payment', "Ben's payments"],
      ['repayment', 'Repayments']
    ];
    var chips = filters.map(function (f) {
      return '<button type="button" class="fp-filter" data-fp-filter="' + f[0] + '" aria-pressed="' +
        (filter === f[0] ? 'true' : 'false') + '">' + f[1] + '</button>';
    }).join('');
    var rows = lines.map(function (line) {
      return '<li class="fp-row">' +
        '<div class="fp-row-date">' + esc(day(line.date)) + '</div>' +
        '<div class="fp-row-main"><b>' + esc(lineTitle(line)) + '</b>' +
        '<span>' + esc(lineSub(line)) + '</span>' + flagHtml(line) + '</div>' +
        '<div class="fp-row-amt">' + esc(money(line.amount)) + '</div></li>';
    }).join('');
    return '<section class="fin-card fp-card fp-history">' +
      '<div class="fin-head"><div class="fin-kicker">History</div></div>' +
      '<div class="fp-filters" role="group" aria-label="Filter history">' + chips + '</div>' +
      '<ul class="fp-list">' + (rows || '<li class="fp-row"><div class="fp-row-main"><b>No rows in this filter.</b></div></li>') + '</ul>' +
      '</section>';
  }
  function notesHtml(fp) {
    var t = totalsOf(fp);
    var items = [];
    if (t.fuel_used_estimated) items.push('Fuel used includes estimated charges.');
    if (t.paid_by_ben_estimated) items.push('Paid by Ben out of pocket includes a derived estimate.');
    if (t.still_owed_estimated) items.push('Still owed to Ben includes an estimate.');
    (fp.lines || []).forEach(function (line) {
      if (line && (line.needs_confirmation || line.unconfirmed)) {
        items.push((line.date ? day(line.date) + ': ' : '') + typeLabel(line.type) + ' still needs confirmation.');
      }
    });
    var amb = (fp.ambiguities || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('');
    var auto = fp.auto_repayments || {};
    var html = '<details class="fin-card fp-card fp-notes">' +
      '<summary><span class="fin-kicker">Estimates, alternate owed, and open questions</span></summary>' +
      '<div class="fp-notes-body">' +
      '<div class="fp-math-list">' +
      mathRow('Alternate still owed if pass-through transfers were repayments', money(t.still_owed_if_passthrough_transfers_were_repayments),
        ' <em class="fp-est">unconfirmed</em>') +
      mathRow('Pass-through transfers to Ben', money(t.passthrough_transfers_to_ben)) +
      '</div>';
    if (items.length) html += '<ul class="fp-amb">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (amb) html += '<p class="fp-note">Open questions. The tracker does not resolve these.</p><ul class="fp-amb">' + amb + '</ul>';
    if (auto.rule) html += '<p class="fp-note">' + esc(auto.rule) + '</p>';
    html += '</div></details>';
    return html;
  }
  function viewHtml(d) {
    var fp = trackerOf(d);
    if (!fp) return '';
    var t = totalsOf(fp);
    return '<div class="fp-view">' +
      '<div class="fp-view-bar">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-fp-close="1">Back to Finance</button>' +
      '<div><div class="fin-kicker">' + esc(fp.title || 'Fuel paydown tracker') + '</div>' +
      '<p class="fp-note">Read-only. As of ' + esc(fp.as_of ? day(fp.as_of) : 'Unknown') + '.</p></div></div>' +
      '<section class="fin-card fp-card fp-hero">' +
      '<div class="fin-kicker">Still owed to Ben</div>' +
      '<div class="fp-hero-n">' + esc(money(t.still_owed_to_ben)) + '</div>' +
      (t.still_owed_estimated ? '<p class="fp-note">estimated</p>' : '') +
      '<div class="fp-kpi-row"><span>Fuel used <b>' + esc(money(t.fuel_used)) + '</b></span>' +
      '<span>Paid by Ben <b>' + esc(money(t.paid_by_ben_out_of_pocket)) + '</b></span>' +
      '<span>Paid back <b>' + esc(money(t.paid_back_to_ben)) + '</b></span></div>' +
      '</section>' +
      owedMathHtml(t) + fuelUsedHtml(t) + companyHtml(t) + cardHtml(t) +
      chartHtml(fp) + historyHtml(fp) + notesHtml(fp) +
      '</div>';
  }
  function setHash(open) {
    try {
      var next = open ? '#fuel' : '#fin';
      if (location.hash !== next) history.replaceState(null, '', next);
    } catch (e) { /* file:// */ }
  }
  function rerender() {
    if (window.BlackRamApp && window.BlackRamApp.renderFinance) window.BlackRamApp.renderFinance();
    else document.dispatchEvent(new CustomEvent('blackram:fuelpay'));
  }
  function open() {
    st.open = true;
    window.__brFuelWanted = true;
    setHash(true);
    var tab = document.documentElement.getAttribute('data-tab');
    if (tab !== 'fin' && window.BlackRam && window.BlackRam.showTab) window.BlackRam.showTab('fin');
    else rerender();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function close() {
    st.open = false;
    setHash(false);
    rerender();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function syncFromHash() {
    var h = String(location.hash || '').replace(/^#/, '').toLowerCase();
    if (h === 'fuel' || h === 'fuel-paydown' || h === 'paydown') {
      st.open = true;
      return true;
    }
    return false;
  }
  function bind(root) {
    root = root || document.getElementById('fin-root');
    if (!root) return;
    root.querySelectorAll('[data-fp-open]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        open();
      });
    });
    root.querySelectorAll('[data-fp-close]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        close();
      });
    });
    root.querySelectorAll('[data-fp-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.filter = btn.getAttribute('data-fp-filter') || 'all';
        rerender();
      });
    });
  }

  window.BlackRamFuelPay = {
    present: present,
    kpiHtml: kpiHtml,
    viewHtml: viewHtml,
    bind: bind,
    open: open,
    close: close,
    isOpen: function () { return !!st.open; },
    setOpen: function (on) { st.open = !!on; },
    syncFromHash: syncFromHash,
    trackerOf: trackerOf
  };
})();

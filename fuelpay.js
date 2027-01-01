/* Black Ram Logistics - Fuel tab (v362).
   PIN-gated: every figure comes from data.fuel_paydown on the relay
   /financials payload. Nothing financial is stored in this repo.
   Hide the tracker when fuel_paydown is missing. Null means unknown,
   never zero. Read-only: no payment actions and no extra relay calls.
   Plain ASCII. */
(function () {
  'use strict';

  var FIN_KEY = 'blackram_fin_session_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var SECTIONS = [
    ['overview', 'Overview'],
    ['expenses', 'Expenses'],
    ['paydowns', 'Paydowns']
  ];
  var st = {
    section: 'overview',
    expTruck: 'all',
    expType: 'all',
    payFilter: 'all',
    q: '',
    receiptFilter: 'all'
  };
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var receiptUrls = {};
  var DRAFT_KEY = 'blackram_fuel_drafts_v1';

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
  function money0(n) {
    if (!isNum(n)) return '?';
    var v = Number(n);
    var neg = v < -0.5;
    return (neg ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');
  }
  function day(iso) {
    if (!iso) return 'Unknown';
    var p = String(iso).slice(0, 10).split('-');
    if (p.length < 3 || !p[0]) return 'Unknown';
    return (MON[Number(p[1]) - 1] || '?') + ' ' + Number(p[2]) + ', ' + p[0];
  }
  function dayShort(iso) {
    if (!iso) return 'Unknown';
    var p = String(iso).slice(0, 10).split('-');
    if (p.length < 3 || !p[0]) return 'Unknown';
    return (MON[Number(p[1]) - 1] || '?') + ' ' + Number(p[2]);
  }
  function monthLabel(ym) {
    var p = String(ym || '').split('-');
    if (p.length < 2) return ym || 'Unknown';
    return (MON[Number(p[1]) - 1] || '?') + ' ' + p[0];
  }
  function near(a, b) { return isNum(a) && isNum(b) && Math.abs(Number(a) - Number(b)) < 0.02; }
  function hashRaw() {
    return String(location.hash || '').replace(/^#/, '').toLowerCase();
  }
  function isFuelHash(h) {
    h = h == null ? hashRaw() : String(h).replace(/^#/, '').toLowerCase();
    return h === 'fuel' || h === 'fuel-paydown' || h === 'paydown' ||
      h === 'fuel/overview' || h === 'fuel/expenses' || h === 'fuel/paydowns';
  }
  function sectionFromHash(h) {
    h = h == null ? hashRaw() : String(h).replace(/^#/, '').toLowerCase();
    if (h === 'fuel/expenses') return 'expenses';
    if (h === 'fuel/paydowns' || h === 'paydown' || h === 'fuel-paydown') return 'paydowns';
    return 'overview';
  }
  function hashForSection(section) {
    if (section === 'expenses') return '#fuel/expenses';
    if (section === 'paydowns') return '#fuel/paydowns';
    return '#fuel';
  }
  function finCache() {
    try { var c = sessionStorage.getItem(FIN_KEY); return c ? JSON.parse(c) : null; }
    catch (e) { return null; }
  }
  function savedPin() {
    try { return (localStorage.getItem(PIN_KEY) || '').trim(); }
    catch (e) { return ''; }
  }
  function payload(d) {
    if (d && (d.fuel_paydown || d.account || d.dispatch || d.vehicle_ids)) return d;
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
  function fuelBlob(line) {
    if (!line) return '';
    return [line.vendor, line.note, line.memo, line.desc, line.product, line.method, line.counterparty].join(' ');
  }
  function isCardPaymentLine(line) {
    if (!line) return false;
    if (line.type === 'company_card_payment' || line.type === 'ben_payment') return true;
    return /card payment|company card pay/i.test(fuelBlob(line));
  }
  function isFuelExpense(line) {
    if (!line || line.type !== 'charge' || isCardPaymentLine(line)) return false;
    var key = productKey(line.product);
    if (key === 'diesel' || key === 'def') return true;
    if (!line.product) return true;
    return /diesel|\bdef\b|fuel/i.test(fuelBlob(line));
  }
  function isFuelPaydown(line) {
    return !!(line && line.type === 'repayment' && isNum(line.amount));
  }
  function fuelExpensesOf(fp) {
    var t = totalsOf(fp);
    if (isNum(t.fuel_used)) return Number(t.fuel_used);
    var n = 0, any = false;
    (fp && fp.lines || []).forEach(function (line) {
      if (!isFuelExpense(line) || !isNum(line.amount)) return;
      n += Math.abs(Number(line.amount));
      any = true;
    });
    return any ? n : null;
  }
  function fuelPaydownsOf(fp) {
    var t = totalsOf(fp);
    if (isNum(t.paid_back_to_ben)) return Number(t.paid_back_to_ben);
    var n = 0, any = false;
    (fp && fp.lines || []).forEach(function (line) {
      if (!isFuelPaydown(line)) return;
      n += Math.abs(Number(line.amount));
      any = true;
    });
    return any ? n : null;
  }
  function fuelOwedOf(fp, src) {
    var all = fp && fp.owed_to_ben_all;
    var sub = all && (all.fuel_subline || (fp && fp.fuel_subline));
    if (sub && isNum(sub.owed_to_ben_fuel)) return Number(sub.owed_to_ben_fuel);
    var t = totalsOf(fp);
    if (isNum(t.still_owed_to_ben)) return Number(t.still_owed_to_ben);
    var root = src && src.owed_to_ben;
    if (isNum(root)) return Number(root);
    if (root && typeof root === 'object') {
      if (isNum(root.owed_to_ben_fuel)) return Number(root.owed_to_ben_fuel);
      if (isNum(root.fuel)) return Number(root.fuel);
    }
    var spent = fuelExpensesOf(fp);
    var paid = fuelPaydownsOf(fp);
    if (spent == null || paid == null) return null;
    return spent - paid;
  }
  function allOwedOf(fp, src) {
    var all = fp && fp.owed_to_ben_all;
    if (all && isNum(all.owed_to_ben)) return Number(all.owed_to_ben);
    var root = src && src.owed_to_ben;
    if (root && typeof root === 'object' && isNum(root.owed_to_ben)) return Number(root.owed_to_ben);
    if (isNum(root) && !(fp && fp.owed_to_ben_all)) return Number(root);
    return null;
  }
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
  function truckKey(raw) {
    var lab = truckLabel(raw);
    if (lab === 'RAM 3500') return 'ram';
    if (lab === 'International LT') return 'lt';
    return lab ? 'other' : '';
  }
  function productLabel(p) {
    var s = String(p || '').trim();
    if (/^def$/i.test(s)) return 'DEF';
    if (/diesel/i.test(s)) return 'Diesel';
    return s || 'Fuel';
  }
  function productKey(p) {
    var lab = productLabel(p);
    if (lab === 'DEF') return 'def';
    if (lab === 'Diesel') return 'diesel';
    return 'other';
  }
  function typeLabel(t) {
    if (t === 'charge') return 'Charge';
    if (t === 'ben_payment') return 'Card payment';
    if (t === 'repayment') return 'Repaid to Ben';
    if (t === 'passthrough') return 'Pass-through to Ben';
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
    var owed = money(fuelOwedOf(fp, d));
    var used = money(fuelExpensesOf(fp));
    var back = money(fuelPaydownsOf(fp));
    var aria = 'Fuel. Fuel owed to Ben ' + owed +
      '. Fuel used ' + used + '. Paid back ' + back + '. Open the Fuel tab';
    return '<button type="button" class="fin-card fin-fuel-kpi tl-tap" data-fp-open="1" aria-label="' + esc(aria) + '">' +
      '<div class="fp-kpi-top"><span class="fin-kicker">Fuel</span><span class="fp-kpi-go">Open Fuel</span></div>' +
      '<div class="fp-kpi-owed"><span>Fuel owed to Ben</span><b>' + esc(owed) + '</b>' +
      (t.still_owed_estimated ? '<em class="fp-est">estimated</em>' : '') + '</div>' +
      '<div class="fp-kpi-row">' +
      '<span>Fuel used <b>' + esc(used) + '</b></span>' +
      '<span>Paid back <b>' + esc(back) + '</b></span>' +
      '</div>' +
      '<span class="fp-kpi-go">Fuel flow chart on the Fuel tab</span></button>';
  }
  function mathRow(label, value, extra) {
    return '<div class="fp-math-row"><span>' + label + (extra || '') + '</span><b>' + esc(value) + '</b></div>';
  }
  function appliedRepayments(fp) {
    var rows = [];
    (fp.lines || []).forEach(function (line) {
      if (!isFuelPaydown(line)) return;
      rows.push(line);
    });
    rows.sort(function (a, b) {
      if (a.date === b.date) return String(a.id || '').localeCompare(String(b.id || ''));
      return a.date < b.date ? -1 : 1;
    });
    return rows;
  }
  function waterfallSvg(bars, aria) {
    if (!bars.length) return '';
    var n = bars.length, W = Math.max(340, n * 72), H = 228, l = 10, r = 10, top = 28, bot = 46;
    var hi = 0, lo = 0;
    bars.forEach(function (x) {
      hi = Math.max(hi, x.from, x.to);
      lo = Math.min(lo, x.from, x.to);
    });
    if (hi === lo) hi = lo + 1;
    if (lo > 0) lo = 0;
    function Y(v) { return top + (H - top - bot) * (hi - v) / (hi - lo); }
    var gw = (W - l - r) / n, bw = Math.min(34, gw * 0.58);
    var o = ['<svg class="fp-wf-svg" viewBox="0 0 ' + W + ' ' + H + '" style="max-width:' + Math.round(W * 1.35) + 'px" role="img" aria-label="' + esc(aria) + '">'];
    o.push('<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" class="fp-wf-zero"/>');
    bars.forEach(function (x, i) {
      var cx = l + gw * i + gw / 2;
      var y1 = Y(Math.max(x.from, x.to)), y2 = Y(Math.min(x.from, x.to));
      o.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + Math.max(2, y2 - y1).toFixed(1) + '" rx="3" class="fp-wf-' + x.k + '"/>');
      if (i < n - 1) {
        var nx = bars[i + 1], yy = Y(x.to);
        if (nx.from === x.to || nx.k === 'end' || nx.k === 'endneg') {
          o.push('<line x1="' + (cx + bw / 2).toFixed(1) + '" x2="' + (cx + gw - bw / 2).toFixed(1) +
            '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" class="fp-wf-link"/>');
        }
      }
      var val = x.v != null ? ((x.v < 0 ? '-' : x.k === 'up' ? '+' : '') + money0(Math.abs(x.v))) : money0(x.to);
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (y1 - 6).toFixed(1) + '" text-anchor="middle" class="fp-wf-val fp-wf-v-' + x.k + '">' + esc(val) + '</text>');
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 24) + '" text-anchor="middle" class="fp-wf-lab">' + esc(x.lab) + '</text>');
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" class="fp-wf-sub">' + esc(x.sub || '') + '</text>');
    });
    o.push('</svg>');
    return '<div class="fp-wf-scroll">' + o.join('') + '</div>';
  }
  function owedWaterfallHtml(fp) {
    var t = totalsOf(fp);
    var start = fuelExpensesOf(fp);
    var owed = fuelOwedOf(fp);
    if (!isNum(start) && !isNum(owed)) {
      return '<section class="fin-card fp-card fp-wf">' +
        '<div class="fin-kicker">What Ben is still owed</div>' +
        '<p class="fp-note">Fuel expenses and the amount still owed are not on file.</p></section>';
    }
    var bars = [];
    var run = isNum(start) ? Number(start) : 0;
    if (isNum(start)) {
      bars.push({ k: 'start', lab: 'Fuel expenses', sub: 'diesel + DEF', from: 0, to: run });
    }
    var applied = appliedRepayments(fp);
    var appliedSum = 0;
    if (applied.length) {
      applied.forEach(function (line, i) {
        var amt = Number(line.amount);
        appliedSum += amt;
        var after = run - amt;
        bars.push({
          k: 'drop',
          lab: 'Repaid',
          sub: day(line.date).replace(/, \d{4}$/, ''),
          from: run,
          to: after,
          v: -amt
        });
        run = after;
      });
    } else if (isNum(t.paid_back_applied_to_current_owed)) {
      var one = Number(t.paid_back_applied_to_current_owed);
      appliedSum = one;
      var afterOne = run - one;
      bars.push({ k: 'drop', lab: 'Repaid', sub: 'to Ben', from: run, to: afterOne, v: -one });
      run = afterOne;
    }
    if (isNum(owed)) {
      bars.push({
        k: Number(owed) < -0.004 ? 'endneg' : 'end',
        lab: 'Still owed',
        sub: 'to Ben',
        from: 0,
        to: Number(owed)
      });
    }
    var note = 'Fuel owed is fuel expenses minus every fuel paydown to Ben.';
    if (isNum(start) && isNum(owed) && !near(Number(start) - appliedSum, owed)) {
      note = 'The last bar is the recorded fuel owed figure. The paydown steps use the amounts on file.';
    }
    var aria = 'Waterfall from fuel expenses, through paydowns to Ben, to fuel still owed';
    return '<section class="fin-card fp-card fp-wf">' +
      '<div class="fin-kicker">What Ben is still owed</div>' +
      waterfallSvg(bars, aria) +
      '<div class="fp-wf-leg"><span><i class="fp-lg-start"></i>Fuel expenses</span><span><i class="fp-lg-drop"></i>Paydown</span><span><i class="fp-lg-end"></i>Still owed</span></div>' +
      '<p class="fp-note">' + esc(note) + (t.fuel_used_estimated || t.still_owed_estimated ? ' estimated' : '') + '</p></section>';
  }
  function fuelUsedFlowHtml(fp) {
    var t = totalsOf(fp);
    var diesel = t.fuel_used_diesel;
    var def = t.fuel_used_def;
    var used = t.fuel_used;
    if (!isNum(diesel) && !isNum(def) && !isNum(used)) return '';
    var html = '<section class="fin-card fp-card fp-wf">' +
      '<div class="fin-kicker">Fuel used</div>';
    if (isNum(diesel) && isNum(def) && isNum(used) && near(Number(diesel) + Number(def), used)) {
      var bars = [
        { k: 'diesel', lab: 'Diesel', sub: 'used', from: 0, to: Number(diesel) },
        { k: 'up', lab: 'DEF', sub: 'used', from: Number(diesel), to: Number(used), v: Number(def) },
        { k: 'end', lab: 'Fuel used', sub: t.fuel_used_through ? day(t.fuel_used_through).replace(/, \d{4}$/, '') : '', from: 0, to: Number(used) }
      ];
      html += waterfallSvg(bars, 'Fuel used, diesel then DEF');
      html += '<div class="fp-wf-leg"><span><i class="fp-lg-diesel"></i>Diesel</span><span><i class="fp-lg-def"></i>DEF</span><span><i class="fp-lg-end"></i>Fuel used</span></div>';
    } else {
      html += '<div class="fp-split">';
      if (isNum(diesel)) html += '<div><span>Diesel</span><b>' + esc(money(diesel)) + '</b></div>';
      if (isNum(def)) html += '<div><span>DEF</span><b>' + esc(money(def)) + '</b></div>';
      html += '</div>';
      if (isNum(used) && isNum(diesel) && isNum(def) && !near(Number(diesel) + Number(def), used)) {
        html += '<p class="fp-note">Diesel and DEF are listed separately because they do not add up to the recorded fuel-used total.</p>';
      }
    }
    if (t.fuel_used_through) html += '<p class="fp-note">Through ' + esc(day(t.fuel_used_through)) + '.</p>';
    if (t.fuel_used_estimated) html += '<p class="fp-note">Some fuel charges are estimated.</p>';
    html += '</section>';
    return html;
  }
  function fundingFlowHtml(fp) {
    var t = totalsOf(fp);
    var parts = [];
    if (isNum(t.company_funded_card_payments)) {
      parts.push({ k: 'co', lab: 'Company card', amt: Number(t.company_funded_card_payments) });
    }
    if (isNum(fuelExpensesOf(fp))) {
      parts.push({ k: 'ben', lab: 'Fuel expenses', amt: Number(fuelExpensesOf(fp)) });
    }
    if (isNum(t.card_balance)) {
      parts.push({ k: 'card', lab: 'Card balance', amt: Number(t.card_balance) });
    }
    if (!parts.length) return '';
    var max = 0;
    parts.forEach(function (p) { max = Math.max(max, Math.abs(p.amt)); });
    if (max <= 0) max = 1;
    var rows = parts.map(function (p) {
      var w = Math.max(4, Math.round(Math.abs(p.amt) / max * 100));
      return '<div class="fp-fund-row">' +
        '<span>' + esc(p.lab) + '</span>' +
        '<div class="fp-fund-track"><i class="fp-fund-' + p.k + '" style="width:' + w + '%"></i></div>' +
        '<b>' + esc(money(p.amt)) + '</b></div>';
    }).join('');
    var html = '<section class="fin-card fp-card fp-fund">' +
      '<div class="fin-kicker">How fuel was paid</div>' +
      '<div class="fp-fund-list">' + rows + '</div>' +
      '<p class="fp-note">These are recorded amounts, shown side by side. They are not added into one total, because the ledger does not show that they equal fuel used.</p>';
    if (isNum(t.card_balance)) {
      html += '<p class="fp-note">Card balance is the remaining card amount' +
        (t.card_balance_as_of ? ' as of ' + day(t.card_balance_as_of) : '') +
        (t.card_balance_confirmed === true ? ', confirmed' : ', not confirmed') +
        '. It is not a payment.</p>';
    }
    if (t.company_funded_card_payments_note) html += '<p class="fp-note">' + esc(t.company_funded_card_payments_note) + '</p>';
    if (t.card_balance_note) html += '<p class="fp-note">' + esc(t.card_balance_note) + '</p>';
    html += '</section>';
    return html;
  }
  function chartPoints(fp) {
    var rows = (fp.lines || []).filter(function (line) {
      return line && isNum(line.amount) && (isFuelExpense(line) || isFuelPaydown(line));
    }).slice().sort(function (a, b) {
      if (a.date === b.date) return String(a.id || '').localeCompare(String(b.id || ''));
      return String(a.date || '') < String(b.date || '') ? -1 : 1;
    });
    var run = 0;
    return rows.map(function (line) {
      if (isFuelExpense(line)) run += Math.abs(Number(line.amount));
      else run -= Math.abs(Number(line.amount));
      return { date: line.date, owed: run, type: line.type, id: line.id };
    });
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
      '<p class="fp-note">Last point ' + esc(money(last.owed)) + ' on ' + esc(day(last.date)) + '. Fuel expenses raise this balance and paydowns to Ben lower it.</p>' +
      '</section>';
  }
  function notesHtml(fp) {
    var t = totalsOf(fp);
    var items = [];
    if (t.fuel_used_estimated) items.push('Fuel used includes estimated charges.');
    if (t.fuel_used_estimated || t.paid_by_ben_estimated) items.push('Fuel expenses include an estimate.');
    if (t.still_owed_estimated) items.push('Still owed to Ben includes an estimate.');
    (fp.lines || []).forEach(function (line) {
      if (line && (line.needs_confirmation || line.unconfirmed)) {
        items.push((line.date ? day(line.date) + ': ' : '') + typeLabel(line.type) + ' still needs confirmation.');
      }
    });
    var earlier = earlierRepaid(t);
    var amb = (fp.ambiguities || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('');
    var auto = fp.auto_repayments || {};
    var html = '<details class="fin-card fp-card fp-notes">' +
      '<summary><span class="fin-kicker">Open questions and the other owed figure</span></summary>' +
      '<div class="fp-notes-body">' +
      '<div class="fp-math-list">' +
      mathRow('Still owed if pass-through transfers counted as repayments', money(t.still_owed_if_passthrough_transfers_were_repayments),
        ' <em class="fp-est">unconfirmed</em>') +
      mathRow('Pass-through transfers to Ben', money(t.passthrough_transfers_to_ben));
    if (earlier == null) html += mathRow('Earlier repayments left out of the current balance', 'Unknown');
    else if (Math.abs(earlier) > 0.004) html += mathRow('Earlier repayments left out of the current balance', money(earlier));
    html += '</div>' +
      '<p class="fp-note">Pass-through transfers are company money that went through Ben onto the card. They stay out of the current owed balance unless they are later confirmed as repayments.</p>';
    if (t.card_balance_estimated_remaining != null) {
      html += mathRow('Later remaining card balance', money(t.card_balance_estimated_remaining));
    }
    if (isNum(t.card_other_estimated_balance) || t.card_other_estimated_as_of) {
      html += '<div class="fp-math-list">' +
        mathRow('Other card, estimated', money(t.card_other_estimated_balance)) +
        mathRow('Other card as of', t.card_other_estimated_as_of ? day(t.card_other_estimated_as_of) : 'Unknown') +
        '</div>';
    }
    if (t.card_other_note) html += '<p class="fp-note">' + esc(t.card_other_note) + '</p>';
    if (items.length) html += '<ul class="fp-amb">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (amb) html += '<p class="fp-note">The tracker does not resolve these questions.</p><ul class="fp-amb">' + amb + '</ul>';
    if (auto.rule) html += '<p class="fp-note">' + esc(auto.rule) + '</p>';
    html += '</div></details>';
    return html;
  }
  function allOwedHtml(fp) {
    var all = fp && fp.owed_to_ben_all;
    if (!all || !isNum(all.owed_to_ben)) return '';
    function row(line, extra) {
      var desc = line.desc || line.description || line.label || line.note || 'Line';
      return '<li><span>' + esc((line.date ? day(line.date).replace(/, \d{4}$/, '') + ' ' : '') + desc) +
        (extra ? ' <i class="fp-est">' + esc(extra) + '</i>' : '') +
        (line.estimated ? ' <i class="fp-est">estimated</i>' : '') +
        '</span><b>' + esc(money(line.amount)) + '</b></li>';
    }
    var lines = all.lines || all.breakdown || all.items || [];
    var reps = all.repayments || [];
    var questions = all.open_questions || [];
    var tie = all.tie_out_date || all.tie_out || '';
    var lineHtml = lines.map(function (line) { return row(line); }).join('');
    var repHtml = reps.map(function (line) {
      var reflected = line.counts_against_current_owed === false || line.reflected_in_tie_out || line.already_reflected;
      var mark = reflected ? ('already reflected in the ' + (tie ? day(tie).replace(/, \d{4}$/, '') + ' ' : '') + 'tie-out') : '';
      return row(line, mark);
    }).join('');
    var qHtml = questions.map(function (line) { return row(line); }).join('');
    var paid = all.paid_by_ben != null ? all.paid_by_ben : all.total_paid_by_ben;
    var repaid = all.repaid != null ? all.repaid : all.total_repaid;
    var owed = all.owed != null ? all.owed : all.owed_to_ben;
    return '<section class="fin-card fp-card fp-all-owed" id="fp-all-owed">' +
      '<div class="fin-kicker">All owed to Ben</div>' +
      '<div class="fp-hero-n" id="fp-all-owed-n">' + esc(money(all.owed_to_ben)) + '</div>' +
      (all.estimated || all.owed_estimated ? '<p class="fp-note">estimated</p>' : '') +
      '<details class="fp-all-break"><summary>Breakdown</summary>' +
      (lineHtml ? '<ul class="fp-all-lines">' + lineHtml + '</ul>' : '') +
      (repHtml ? '<p class="fp-note">Repayments</p><ul class="fp-all-lines">' + repHtml + '</ul>' : '') +
      '<div class="fp-math-list">' +
      mathRow('Fuel expenses', money(fuelExpensesOf(fp))) +
      mathRow('Total repaid', money(repaid != null ? repaid : fuelPaydownsOf(fp))) +
      mathRow('Owed', money(owed)) +
      '</div>' +
      (qHtml ? '<p class="fp-note">Not counted, needs confirmation</p><ul class="fp-all-lines">' + qHtml + '</ul>' : '') +
      '</details></section>';
  }
  function paidDownOf(fp) {
    return fuelPaydownsOf(fp);
  }
  function feedLoads() {
    var feed = window.BlackRamApp && window.BlackRamApp.getFeed && window.BlackRamApp.getFeed();
    var months = feed && feed.months;
    var out = [];
    if (!Array.isArray(months)) return out;
    months.forEach(function (m) {
      (m && m.loads || []).forEach(function (l) { if (l) out.push(l); });
    });
    return out;
  }
  function loadDay(l) {
    return String((l && (l.delivered_date || l.delivery_date || l.date)) || '').slice(0, 10);
  }
  function heroHtml(fp) {
    var t = totalsOf(fp);
    var src = payload();
    var spent = fuelExpensesOf(fp);
    var paid = paidDownOf(fp);
    var owed = fuelOwedOf(fp, src);
    var all = allOwedOf(fp, src);
    return '<section class="fin-card fp-card fp-hero-grid" id="fp-fuel-hero">' +
      '<div><span>Fuel owed to Ben</span><b id="fp-fuel-owed-n">' + esc(money(owed)) + '</b>' +
      (t.still_owed_estimated ? ' <i class="fp-est">estimated</i>' : '') + '</div>' +
      '<div><span>All owed to Ben</span><b id="fp-hero-all">' + esc(all != null ? money(all) : 'Unknown') + '</b></div>' +
      '<div><span>Fuel expenses</span><b>' + esc(money(spent)) + '</b>' +
      (t.fuel_used_estimated ? ' <i class="fp-est">estimated</i>' : '') + '</div>' +
      '<div><span>Paid down</span><b>' + esc(paid != null ? money(paid) : 'Unknown') + '</b></div>' +
      '</section>';
  }
  function gapHtml(fp) {
    var last = '';
    chargeLines(fp).forEach(function (line) {
      var d = String(line.date || '').slice(0, 10);
      if (d && d > last) last = d;
    });
    if (!last) return '';
    var later = feedLoads().filter(function (l) { return loadDay(l) > last; });
    if (!later.length) return '';
    return '<section class="fin-card fp-card fp-gap" id="fp-gap"><div class="fin-kicker">Fuel gap</div>' +
      '<p class="fp-note">No fuel has been booked since ' + esc(day(last)) + ' while loads ran.</p></section>';
  }
  function monthSummaryHtml(fp) {
    var months = {};
    chargeLines(fp).forEach(function (line) {
      if (!isNum(line.amount) || !line.date) return;
      var ym = String(line.date).slice(0, 7);
      if (!months[ym]) months[ym] = { diesel: 0, def: 0 };
      if (productKey(line.product) === 'def') months[ym].def += Number(line.amount);
      else months[ym].diesel += Number(line.amount);
    });
    var keys = Object.keys(months).sort().reverse();
    var rows = keys.map(function (ym) {
      var m = months[ym];
      return '<div class="fp-month"><b>' + esc(monthLabel(ym)) + '</b>' +
        '<span>Diesel ' + esc(money(m.diesel)) + '</span>' +
        '<span>DEF ' + esc(money(m.def)) + '</span>' +
        '<span>Fuel ' + esc(money(m.diesel + m.def)) + '</span></div>';
    }).join('');
    return '<section class="fin-card fp-card" id="fp-months"><div class="fin-kicker">Month by month</div>' +
      (rows || '<p class="fp-note">No monthly fuel charges are on file.</p>') + '</section>';
  }
  function costHtml(fp) {
    var gal = 0, galAmt = 0, galAny = false;
    chargeLines(fp).forEach(function (line) {
      if (productKey(line.product) === 'def') return;
      if (!isNum(line.gallons) || Number(line.gallons) <= 0 || !isNum(line.amount)) return;
      gal += Number(line.gallons);
      galAmt += Number(line.amount);
      galAny = true;
    });
    var first = '', last = '';
    chargeLines(fp).forEach(function (line) {
      var d = String(line.date || '').slice(0, 10);
      if (!d) return;
      if (!first || d < first) first = d;
      if (!last || d > last) last = d;
    });
    var miles = 0, mileAny = false;
    feedLoads().forEach(function (l) {
      var d = loadDay(l);
      if (!d || (first && d < first) || (last && d > last)) return;
      if (!isNum(l.loaded_mi)) return;
      miles += Number(l.loaded_mi);
      if (isNum(l.empty_mi_est)) miles += Number(l.empty_mi_est);
      else if (isNum(l.deadhead_mi)) miles += Number(l.deadhead_mi);
      mileAny = true;
    });
    var spent = totalsOf(fp).fuel_used;
    var perGal = galAny && gal > 0 ? galAmt / gal : null;
    var perMi = mileAny && miles > 0 && isNum(spent) ? Number(spent) / miles : null;
    return '<section class="fin-card fp-card" id="fp-cost"><div class="fin-kicker">Cost</div>' +
      '<div class="fp-math-list">' +
      mathRow('Per gallon', perGal != null ? money(perGal) : 'not enough data') +
      mathRow('Per mile', perMi != null ? money(perMi) : 'not enough data') +
      '</div></section>';
  }
  function truckSplitHtml(fp) {
    var ram = 0, lt = 0, ramN = 0, ltN = 0;
    chargeLines(fp).forEach(function (line) {
      if (!isNum(line.amount)) return;
      var key = truckKey(line.truck);
      if (key === 'ram') { ram += Number(line.amount); ramN++; }
      else if (key === 'lt') { lt += Number(line.amount); ltN++; }
    });
    return '<section class="fin-card fp-card" id="fp-trucks"><div class="fin-kicker">By truck</div>' +
      '<div class="fp-split"><div><span>RAM 3500</span><b>' + esc(ramN ? money(ram) : 'not enough data') + '</b></div>' +
      '<div><span>International LT</span><b>' + esc(ltN ? money(lt) : 'not enough data') + '</b></div></div></section>';
  }
  function receiptSummary(fp) {
    var charges = chargeLines(fp);
    var summary = fp && fp.receipts_summary;
    var total = summary && isNum(summary.total_rows) ? Number(summary.total_rows) : charges.length;
    var withReceipt = summary && isNum(summary.with_receipt) ? Number(summary.with_receipt) : charges.filter(function (line) { return !!line.receipt_id; }).length;
    return { total: total, withReceipt: withReceipt };
  }
  function receiptChip(line) {
    if (!line || line.type !== 'charge') return '';
    if (line.receipt_id) {
      return '<button type="button" class="fp-receipt" data-fp-receipt="' + esc(line.receipt_id) + '" aria-label="Open receipt">' +
        '<img alt="" data-fp-receipt-img="' + esc(line.receipt_id) + '" /></button>';
    }
    return '<span class="fp-receipt-miss">Receipt missing</span>';
  }
  function receiptBarHtml(fp) {
    var s = receiptSummary(fp);
    return '<section class="fin-card fp-card" id="fp-receipts">' +
      '<div class="fin-kicker">Receipts</div>' +
      '<p class="fp-receipt-count" id="fp-receipt-count">' + esc(String(s.withReceipt) + ' of ' + String(s.total) + ' receipts attached') + '</p>' +
      '<div class="fp-filters" role="group" aria-label="Receipt filter">' +
      '<button type="button" class="fp-filter" data-fp-receipt-filter="all" aria-pressed="' + (st.receiptFilter === 'all' ? 'true' : 'false') + '">All</button>' +
      '<button type="button" class="fp-filter" data-fp-receipt-filter="missing" aria-pressed="' + (st.receiptFilter === 'missing' ? 'true' : 'false') + '">Missing receipts</button>' +
      '</div></section>';
  }
  function ledgerRows(fp) {
    var q = String(st.q || '').toLowerCase();
    return (fp.lines || []).filter(function (line) {
      if (!line) return false;
      if (line.type !== 'charge' && line.type !== 'repayment' && line.type !== 'company_card_payment' && line.type !== 'ben_payment') return false;
      if (st.receiptFilter === 'missing' && !(line.type === 'charge' && !line.receipt_id)) return false;
      if (!q) return true;
      var blob = [line.date, line.vendor, line.counterparty, line.method, line.product, line.type, line.amount, line.note].join(' ').toLowerCase();
      return blob.indexOf(q) >= 0;
    }).sort(function (a, b) {
      if (a.date === b.date) return String(b.id || '').localeCompare(String(a.id || ''));
      return a.date < b.date ? 1 : -1;
    });
  }
  function ledgerHtml(fp) {
    var rows = ledgerRows(fp).map(function (line) {
      var who = line.vendor || line.counterparty || line.method || typeLabel(line.type);
      var kind = line.type === 'charge' ? productLabel(line.product) : typeLabel(line.type);
      var receiptAttr = line.type === 'charge' && line.receipt_id ? ' data-fp-row-receipt="' + esc(line.receipt_id) + '"' : '';
      return '<li class="fp-row' + (receiptAttr ? ' fp-row-receipt' : '') + '"' + receiptAttr + '><div class="fp-row-date">' + esc(dayShort(line.date)) + '</div>' +
        '<div class="fp-row-main"><b>' + esc(who) + '</b><span>' + esc(kind) + '</span>' + flagHtml(line) + receiptChip(line) + '</div>' +
        '<div class="fp-row-amt">' + esc(money(line.amount)) + '</div></li>';
    }).join('');
    return '<section class="fin-card fp-card" id="fp-ledger"><div class="fin-kicker">Fuel purchases and paydowns</div>' +
      '<label class="fp-search">Search<input id="fp-ledger-search" type="search" value="' + esc(st.q || '') + '" placeholder="Date, station, payee, amount" /></label>' +
      '<ul class="fp-list">' + (rows || '<li class="fp-row"><div class="fp-row-main"><b>No matching rows.</b></div></li>') + '</ul></section>';
  }
  function achHtml(fp) {
    var rows = (fp.lines || []).filter(function (line) {
      return line && line.type === 'repayment';
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(function (line) {
      return '<li class="fp-row"><div class="fp-row-date">' + esc(dayShort(line.date)) + '</div>' +
        '<div class="fp-row-main"><b>' + esc(line.method || 'ACH') + '</b><span>' + esc(line.counterparty || 'Ben') + '</span>' + flagHtml(line) + '</div>' +
        '<div class="fp-row-amt">' + esc(money(line.amount)) + '</div></li>';
    }).join('');
    return '<section class="fin-card fp-card" id="fp-ach"><div class="fin-kicker">Paydowns to Ben</div>' +
      '<ul class="fp-list">' + (rows || '<li class="fp-row"><div class="fp-row-main"><b>No repayments on file.</b></div></li>') + '</ul></section>';
  }
  function drafts() {
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '[]'); }
    catch (e) { return []; }
  }
  function quickHtml() {
    var locked = !savedPin();
    var list = drafts();
    var form = locked
      ? '<p class="fp-note">Enter the app PIN to save a fuel draft on this phone.</p>'
      : '<form id="fp-quick-form" class="fp-quick" autocomplete="off">' +
        '<label>Date<input id="fp-q-date" type="date" /></label>' +
        '<label>Truck<select id="fp-q-truck"><option>RAM 3500</option><option>International LT</option></select></label>' +
        '<label>Station<input id="fp-q-station" type="text" maxlength="60" /></label>' +
        '<label>Type<select id="fp-q-type"><option>Diesel</option><option>DEF</option></select></label>' +
        '<label>Amount<input id="fp-q-amt" type="number" inputmode="decimal" min="0" step="0.01" /></label>' +
        '<label>Gallons<input id="fp-q-gal" type="number" inputmode="decimal" min="0" step="0.01" /></label>' +
        '<button type="submit" class="btn primary">Save draft on this phone</button>' +
        '<p class="fp-note">Draft only. Nothing is posted to the books from here.</p></form>';
    var rows = list.length ? '<ul class="fp-list">' + list.slice(0, 6).map(function (d) {
      return '<li class="fp-row"><div class="fp-row-main"><b>' + esc(d.station || d.type) + '</b><span>' + esc((d.date || '') + ' | ' + (d.truck || '')) + '</span></div>' +
        '<div class="fp-row-amt">' + esc(d.amount || '') + '</div></li>';
    }).join('') + '</ul>' : '';
    return '<section class="fin-card fp-card" id="fp-quick"><div class="fin-kicker">Quick add fuel</div>' + form + rows + '</section>';
  }
  function overviewHtml(fp) {
    return heroHtml(fp) + gapHtml(fp) + monthSummaryHtml(fp) + costHtml(fp) + truckSplitHtml(fp) +
      ledgerHtml(fp) + achHtml(fp) + quickHtml() +
      allOwedHtml(fp) + owedWaterfallHtml(fp) + fuelUsedFlowHtml(fp) + fundingFlowHtml(fp) +
      chartHtml(fp) + notesHtml(fp);
  }
  function chargeLines(fp) {
    return (fp.lines || []).filter(function (line) { return isFuelExpense(line); });
  }
  function expensesHtml(fp) {
    var t = totalsOf(fp);
    var truck = st.expTruck || 'all';
    var typ = st.expType || 'all';
    var lines = chargeLines(fp).slice().sort(function (a, b) {
      if (a.date === b.date) return String(b.id || '').localeCompare(String(a.id || ''));
      return a.date < b.date ? 1 : -1;
    }).filter(function (line) {
      if (truck !== 'all' && truckKey(line.truck) !== truck) return false;
      if (typ !== 'all' && productKey(line.product) !== typ) return false;
      return true;
    });
    var months = {};
    chargeLines(fp).forEach(function (line) {
      if (!isNum(line.amount) || !line.date) return;
      var ym = String(line.date).slice(0, 7);
      if (!months[ym]) months[ym] = { diesel: 0, def: 0, other: 0, nDiesel: 0, nDef: 0, nOther: 0 };
      var key = productKey(line.product);
      if (key === 'diesel') { months[ym].diesel += Number(line.amount); months[ym].nDiesel++; }
      else if (key === 'def') { months[ym].def += Number(line.amount); months[ym].nDef++; }
      else { months[ym].other += Number(line.amount); months[ym].nOther++; }
    });
    var monthKeys = Object.keys(months).sort().reverse();
    var monthRows = monthKeys.map(function (ym) {
      var m = months[ym];
      var bits = [];
      if (m.nDiesel) bits.push('Diesel ' + money(m.diesel));
      if (m.nDef) bits.push('DEF ' + money(m.def));
      if (m.nOther) bits.push('Other ' + money(m.other));
      return '<div class="fp-math-row"><span>' + esc(monthLabel(ym)) + '</span><b>' + esc(bits.join(' | ') || 'Unknown') + '</b></div>';
    }).join('');
    function chips(name, cur, opts) {
      return opts.map(function (f) {
        return '<button type="button" class="fp-filter" data-fp-' + name + '="' + f[0] + '" aria-pressed="' +
          (cur === f[0] ? 'true' : 'false') + '">' + f[1] + '</button>';
      }).join('');
    }
    var rows = lines.map(function (line) {
      var sub = [];
      var truckName = truckLabel(line.truck);
      if (truckName) sub.push(truckName);
      if (line.paid_by) sub.push('Paid by ' + line.paid_by);
      if (line.gallons != null && isNum(line.gallons)) sub.push(Number(line.gallons) + ' gal');
      if (line.load_id) sub.push('Load ' + line.load_id);
      else if (line.load_note) sub.push(line.load_note);
      var receiptAttr = line.receipt_id ? ' data-fp-row-receipt="' + esc(line.receipt_id) + '"' : '';
      return '<li class="fp-row' + (receiptAttr ? ' fp-row-receipt' : '') + '"' + receiptAttr + '>' +
        '<div class="fp-row-date">' + esc(dayShort(line.date)) + '</div>' +
        '<div class="fp-row-main"><b>' + esc(productLabel(line.product) + (line.vendor ? ' | ' + line.vendor : '')) + '</b>' +
        '<span>' + esc(sub.join(' | ')) + '</span>' + flagHtml(line) + receiptChip(line) + '</div>' +
        '<div class="fp-row-amt">' + esc(money(line.amount)) + '</div></li>';
    }).join('');
    return '<section class="fin-card fp-card">' +
      '<div class="fin-kicker">Fuel charges</div>' +
      '<p class="fp-note">Through ' + esc(t.fuel_used_through ? day(t.fuel_used_through) : 'Unknown') +
      '. Later fuel after that date is not in this ledger.</p>' +
      '<div class="fp-split">' +
      '<div><span>Diesel</span><b>' + esc(money(t.fuel_used_diesel)) + '</b></div>' +
      '<div><span>DEF</span><b>' + esc(money(t.fuel_used_def)) + '</b></div>' +
      '</div></section>' +
      '<section class="fin-card fp-card">' +
      '<div class="fin-kicker">Monthly totals</div>' +
      '<div class="fp-math-list">' + (monthRows || '<p class="fp-note">No monthly fuel charges are on file.</p>') + '</div>' +
      '</section>' +
      '<section class="fin-card fp-card fp-history">' +
      '<div class="fin-kicker">All charges</div>' +
      '<div class="fp-filters" role="group" aria-label="Filter by truck">' +
      chips('truck', truck, [['all', 'All trucks'], ['ram', 'RAM 3500'], ['lt', 'International LT']]) +
      '</div>' +
      '<div class="fp-filters" role="group" aria-label="Filter by type">' +
      chips('type', typ, [['all', 'All types'], ['diesel', 'Diesel'], ['def', 'DEF']]) +
      '</div>' +
      '<ul class="fp-list">' + (rows || '<li class="fp-row"><div class="fp-row-main"><b>No charges in this filter.</b></div></li>') + '</ul>' +
      '</section>';
  }
  function paydownLines(fp) {
    return (fp.lines || []).filter(function (line) {
      return line && (line.type === 'ben_payment' || line.type === 'repayment' ||
        line.type === 'company_card_payment' || line.type === 'passthrough');
    });
  }
  function sumType(fp, type) {
    var n = 0, any = false;
    paydownLines(fp).forEach(function (line) {
      if (line.type !== type || !isNum(line.amount)) return;
      any = true;
      n += Number(line.amount);
    });
    return any ? n : null;
  }
  function paydownsHtml(fp) {
    var t = totalsOf(fp);
    var filter = st.payFilter || 'all';
    var lines = paydownLines(fp).slice().sort(function (a, b) {
      if (a.date === b.date) return String(b.id || '').localeCompare(String(a.id || ''));
      return a.date < b.date ? 1 : -1;
    }).filter(function (line) {
      if (filter === 'all') return true;
      return line.type === filter;
    });
    var fuelTot = fuelExpensesOf(fp);
    var backTot = fuelPaydownsOf(fp);
    var coTot = isNum(t.company_funded_card_payments) ? t.company_funded_card_payments : sumType(fp, 'company_card_payment');
    var filters = [
      ['all', 'All'],
      ['ben_payment', 'Ben paid'],
      ['repayment', 'Repaid to Ben'],
      ['company_card_payment', 'Company card'],
      ['passthrough', 'Pass-through']
    ];
    var chips = filters.map(function (f) {
      return '<button type="button" class="fp-filter" data-fp-pay="' + f[0] + '" aria-pressed="' +
        (filter === f[0] ? 'true' : 'false') + '">' + f[1] + '</button>';
    }).join('');
    var rows = lines.map(function (line) {
      var sub = [];
      if (line.method) sub.push(line.method);
      if (line.counterparty) sub.push(line.counterparty);
      if (line.counts_against_current_owed === false && (line.type === 'repayment' || line.type === 'passthrough' || line.type === 'company_card_payment')) {
        sub.push('Does not change what is still owed');
      }
      if (line.owed_after != null && isNum(line.owed_after)) sub.push('Still owed after ' + money(line.owed_after));
      if (line.note) sub.push(line.note);
      return '<li class="fp-row">' +
        '<div class="fp-row-date">' + esc(dayShort(line.date)) + '</div>' +
        '<div class="fp-row-main"><b>' + esc(typeLabel(line.type)) + '</b>' +
        '<span>' + esc(sub.join(' | ')) + '</span>' + flagHtml(line) + '</div>' +
        '<div class="fp-row-amt">' + esc(money(line.amount)) + '</div></li>';
    }).join('');
    return '<section class="fin-card fp-card">' +
      '<div class="fin-kicker">Paydown totals</div>' +
      '<div class="fp-math-list">' +
      mathRow('Fuel expenses', money(fuelTot)) +
      mathRow('Repaid to Ben', money(backTot)) +
      mathRow('Company card payments', money(coTot)) +
      '</div></section>' +
      '<section class="fin-card fp-card fp-history">' +
      '<div class="fin-kicker">Timeline</div>' +
      '<div class="fp-filters" role="group" aria-label="Filter paydowns">' + chips + '</div>' +
      '<ul class="fp-list">' + (rows || '<li class="fp-row"><div class="fp-row-main"><b>No rows in this filter.</b></div></li>') + '</ul>' +
      '</section>';
  }
  function menuHtml() {
    return '<div class="fp-menu" role="tablist" aria-label="Fuel sections">' +
      SECTIONS.map(function (s) {
        var on = st.section === s[0];
        return '<button type="button" class="fp-menu-btn" role="tab" data-fp-section="' + s[0] +
          '" aria-selected="' + (on ? 'true' : 'false') + '">' + s[1] + '</button>';
      }).join('') + '</div>';
  }
  function pinForm(msg) {
    return '<section class="fin-card fin-lock pin-lock">' +
      '<h3>Fuel is locked</h3><p class="fin-sub">' + esc(msg) + '</p>' +
      '<form id="fuel-pin-form" class="fin-pin-row" autocomplete="off">' +
      '<input id="fuel-pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="btn primary">Unlock</button></form>' +
      '<p class="pin-lock-note">One PIN unlocks Finance, Fuel, Accounting, Daily PDFs and receipts on this phone.</p></section>';
  }
  function viewHtml(d) {
    var src = payload(d);
    if (!src) {
      if (!savedPin()) return pinForm('Enter the app PIN to see fuel expenses, paydowns, and what is still owed.');
      return '<p class="fine">Loading fuel figures...</p>';
    }
    var fp = trackerOf(src);
    if (!fp) {
      return '<section class="fin-card fp-card"><div class="fin-kicker">Fuel</div>' +
        '<p class="fp-note">Fuel paydown is not on file.</p></section>';
    }
    var body = st.section === 'expenses' ? expensesHtml(fp) :
      st.section === 'paydowns' ? paydownsHtml(fp) : overviewHtml(fp);
    var flow = (window.BlackRamFuelFlow && window.BlackRamFuelFlow.html) ? window.BlackRamFuelFlow.html(src) : '';
    var fmap = (st.section === 'overview' && window.BlackRamFuelMap && window.BlackRamFuelMap.html) ? window.BlackRamFuelMap.html(fp) : '';
    var lead = st.section === 'overview' ? heroHtml(fp) + gapHtml(fp) + receiptBarHtml(fp) : receiptBarHtml(fp);
    if (st.section === 'overview') body = monthSummaryHtml(fp) + costHtml(fp) + truckSplitHtml(fp) +
      ledgerHtml(fp) + achHtml(fp) + quickHtml() +
      allOwedHtml(fp) + owedWaterfallHtml(fp) + fuelUsedFlowHtml(fp) + fundingFlowHtml(fp) +
      chartHtml(fp) + notesHtml(fp);
    return '<div class="fp-view" data-fp-section="' + esc(st.section) + '">' +
      '<div class="fp-view-bar">' +
      '<div><div class="fin-kicker">' + esc(fp.title || 'Fuel') + '</div>' +
      '<p class="fp-note">Read-only. As of ' + esc(fp.as_of ? day(fp.as_of) : 'Unknown') + '.</p></div></div>' +
      menuHtml() + lead + flow + fmap + body + '</div>';
  }
  function setHash(section) {
    try {
      var next = hashForSection(section || st.section);
      if (location.hash !== next) history.replaceState(null, '', next);
    } catch (e) { /* file:// */ }
  }
  function render(d) {
    var root = document.getElementById('fuel-root');
    if (!root) return;
    if (isFuelHash()) st.section = sectionFromHash();
    if (window.BlackRamFuelMap && window.BlackRamFuelMap.destroy) window.BlackRamFuelMap.destroy();
    root.innerHTML = viewHtml(d);
    bind(root);
    if (window.BlackRamFuelFlow && window.BlackRamFuelFlow.bind) window.BlackRamFuelFlow.bind(root);
    if (window.BlackRamFuelMap && window.BlackRamFuelMap.bind) {
      var srcMap = payload(d);
      var fpMap = srcMap && trackerOf(srcMap);
      if (fpMap) window.BlackRamFuelMap.bind(root, fpMap);
    }
  }
  function rerender() { render(); }
  function goFuel(section) {
    if (section) st.section = section;
    else if (isFuelHash()) st.section = sectionFromHash();
    setHash(st.section);
    if (window.BlackRam && window.BlackRam.showTab) {
      var tab = document.documentElement.getAttribute('data-tab');
      if (tab !== 'fuel') window.BlackRam.showTab('fuel');
      else render();
    } else render();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function open() { goFuel(isFuelHash() ? sectionFromHash() : 'overview'); }
  function close() {
    if (window.BlackRam && window.BlackRam.showTab) window.BlackRam.showTab('fin');
  }
  function syncFromHash() {
    if (!isFuelHash()) return false;
    st.section = sectionFromHash();
    return true;
  }
  function fetchReceipt(id) {
    if (receiptUrls[id]) return Promise.resolve(receiptUrls[id]);
    var pin = savedPin();
    if (!id) return Promise.reject(new Error('missing'));
    if (!pin) return Promise.reject(new Error('pin'));
    return fetch(RELAY + '/receipt?id=' + encodeURIComponent(id), {
      method: 'GET',
      headers: { 'X-App-Pin': pin },
      cache: 'no-store'
    }).then(function (res) {
      if (!res) throw new Error('missing');
      if (res.status === 401 || res.status === 403) throw new Error('pin');
      if (!res.ok) throw new Error('missing');
      return res.blob();
    }).then(function (blob) {
      var url = URL.createObjectURL(blob);
      receiptUrls[id] = url;
      return url;
    });
  }
  function loadReceiptThumbs(root) {
    (root || document).querySelectorAll('img[data-fp-receipt-img]').forEach(function (img) {
      var id = img.getAttribute('data-fp-receipt-img');
      fetchReceipt(id).then(function (url) {
        img.src = url;
      }).catch(function () {
        var chip = img.closest('.fp-receipt');
        if (chip) chip.outerHTML = '<span class="fp-receipt-miss">Receipt missing</span>';
      });
    });
  }
  function receiptLine(id) {
    var fp = trackerOf();
    var found = null;
    ((fp && fp.lines) || []).forEach(function (line) {
      if (line && line.receipt_id === id) found = line;
    });
    return found;
  }
  function receiptIds() {
    var fp = trackerOf();
    return ((fp && fp.lines) || []).filter(function (line) {
      return line && line.type === 'charge' && line.receipt_id;
    }).sort(function (a, b) {
      if (a.date === b.date) return String(a.id || '').localeCompare(String(b.id || ''));
      return a.date < b.date ? -1 : 1;
    }).map(function (line) { return line.receipt_id; });
  }
  function openReceipt(id) {
    if (!id) return;
    var old = document.getElementById('fp-receipt-view');
    if (old) old.remove();
    var view = document.createElement('div');
    view.id = 'fp-receipt-view';
    view.className = 'fp-receipt-view';
    view.innerHTML = '<button type="button" class="fp-receipt-close" aria-label="Close receipt">Close</button>' +
      '<div class="fp-receipt-stage"><div class="fp-receipt-spin" id="fp-receipt-spin">Loading receipt</div>' +
      '<img alt="Fuel receipt" hidden /></div>' +
      '<p class="fp-receipt-note" id="fp-receipt-note"></p>' +
      '<span class="fp-receipt-likely" id="fp-receipt-likely" hidden>likely match</span>' +
      '<p class="fp-receipt-error" id="fp-receipt-error" hidden></p>' +
      '<div class="fp-receipt-nav">' +
      '<button type="button" class="fp-receipt-prev" aria-label="Previous receipt">Prev</button>' +
      '<button type="button" class="fp-receipt-next" aria-label="Next receipt">Next</button></div>' +
      '<form class="fp-receipt-pin" id="fp-receipt-pin" hidden>' +
      '<label>App PIN<input id="fp-receipt-pin-input" type="password" inputmode="numeric" autocomplete="current-password" /></label>' +
      '<button type="submit">Unlock receipts</button></form>';
    document.body.appendChild(view);
    var img = view.querySelector('img');
    var scale = 1;
    var startDist = 0;
    var swipeX = 0;
    var swipeY = 0;
    function apply() { img.style.transform = 'scale(' + scale + ')'; }
    function paintMeta() {
      var line = receiptLine(id) || {};
      var note = view.querySelector('#fp-receipt-note');
      var likely = view.querySelector('#fp-receipt-likely');
      note.textContent = line.receipt_note || '';
      note.hidden = !line.receipt_note;
      likely.hidden = String(line.receipt_confidence || '').toLowerCase() !== 'medium';
    }
    function showError(msg) {
      view.querySelector('#fp-receipt-spin').hidden = true;
      img.hidden = true;
      var err = view.querySelector('#fp-receipt-error');
      err.hidden = false;
      err.textContent = msg;
    }
    function load() {
      if (!savedPin()) {
        view.querySelector('#fp-receipt-spin').hidden = true;
        view.querySelector('#fp-receipt-pin').hidden = false;
        view.querySelector('#fp-receipt-error').hidden = false;
        view.querySelector('#fp-receipt-error').textContent = 'Enter the app PIN to see this receipt.';
        return;
      }
      view.querySelector('#fp-receipt-pin').hidden = true;
      view.querySelector('#fp-receipt-error').hidden = true;
      view.querySelector('#fp-receipt-spin').hidden = false;
      img.hidden = true;
      scale = 1;
      apply();
      paintMeta();
      fetchReceipt(id).then(function (url) {
        img.src = url;
        img.hidden = false;
        view.querySelector('#fp-receipt-spin').hidden = true;
      }).catch(function (err) {
        if (err && err.message === 'pin') {
          view.querySelector('#fp-receipt-spin').hidden = true;
          view.querySelector('#fp-receipt-pin').hidden = false;
          view.querySelector('#fp-receipt-error').hidden = false;
          view.querySelector('#fp-receipt-error').textContent = 'Enter the app PIN to see this receipt.';
          return;
        }
        showError('This receipt could not be loaded.');
      });
    }
    function step(dir) {
      var ids = receiptIds();
      var i = ids.indexOf(id);
      if (i < 0 || !ids.length) return;
      id = ids[(i + dir + ids.length) % ids.length];
      load();
    }
    function eatClicks() {
      if (window.BlackRamTiles && window.BlackRamTiles.eatClicks) window.BlackRamTiles.eatClicks();
    }
    function closeView() {
      eatClicks();
      view.remove();
    }
    function backdropTap(ev) {
      var t = ev.target;
      if (!t) return false;
      if (t === view) return true;
      if (t.classList && (t.classList.contains('fp-receipt-stage') || t.classList.contains('fp-receipt-spin'))) return true;
      return false;
    }
    view.querySelector('.fp-receipt-close').addEventListener('click', function () { view.remove(); });
    view.querySelector('.fp-receipt-prev').addEventListener('click', function (ev) { ev.stopPropagation(); step(-1); });
    view.querySelector('.fp-receipt-next').addEventListener('click', function (ev) { ev.stopPropagation(); step(1); });
    view.addEventListener('pointerdown', function (ev) {
      if (!backdropTap(ev)) return;
      ev.preventDefault();
      closeView();
    });
    view.addEventListener('click', function (ev) { if (backdropTap(ev)) closeView(); });
    view.querySelector('#fp-receipt-pin').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = (document.getElementById('fp-receipt-pin-input') || {}).value || '';
      v = String(v).trim();
      if (!v) return;
      if (window.BlackRamApp && window.BlackRamApp.setRelayPin) window.BlackRamApp.setRelayPin(v);
      else try { localStorage.setItem(PIN_KEY, v); } catch (e) { /* ignore */ }
      load();
    });
    view.addEventListener('touchstart', function (ev) {
      if (ev.touches.length === 2) {
        var a = ev.touches[0], b = ev.touches[1];
        startDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      } else if (ev.touches.length === 1) {
        swipeX = ev.touches[0].clientX;
        swipeY = ev.touches[0].clientY;
      }
    }, { passive: true });
    view.addEventListener('touchmove', function (ev) {
      if (ev.touches.length !== 2 || !startDist) return;
      var a = ev.touches[0], b = ev.touches[1];
      var dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      scale = Math.max(1, Math.min(4, scale * (dist / startDist)));
      startDist = dist;
      apply();
    }, { passive: true });
    view.addEventListener('touchend', function (ev) {
      if (scale > 1.05 || !ev.changedTouches || !ev.changedTouches[0]) return;
      var dx = ev.changedTouches[0].clientX - swipeX;
      var dy = ev.changedTouches[0].clientY - swipeY;
      if (dy > 80 && Math.abs(dy) > Math.abs(dx)) { closeView(); return; }
      if (dx > 50) step(-1);
      else if (dx < -50) step(1);
    });
    img.addEventListener('dblclick', function () {
      scale = scale > 1 ? 1 : 2;
      apply();
    });
    load();
  }
  function bind(root) {
    root = root || document.getElementById('fuel-root') || document.getElementById('fin-root');
    if (!root) return;
    root.querySelectorAll('[data-fp-open]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        open();
      });
    });
    root.querySelectorAll('button[data-fp-section]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.section = btn.getAttribute('data-fp-section') || 'overview';
        setHash(st.section);
        rerender();
        try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
      });
    });
    root.querySelectorAll('[data-fp-truck]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.expTruck = btn.getAttribute('data-fp-truck') || 'all';
        rerender();
      });
    });
    root.querySelectorAll('[data-fp-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.expType = btn.getAttribute('data-fp-type') || 'all';
        rerender();
      });
    });
    root.querySelectorAll('[data-fp-pay]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.payFilter = btn.getAttribute('data-fp-pay') || 'all';
        rerender();
      });
    });
    var search = root.querySelector('#fp-ledger-search');
    if (search) search.addEventListener('input', function () {
      st.q = search.value || '';
      rerender();
      var again = document.getElementById('fp-ledger-search');
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    });
    var quick = root.querySelector('#fp-quick-form');
    if (quick) quick.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!savedPin()) return;
      var amount = (document.getElementById('fp-q-amt') || {}).value || '';
      if (!amount) return;
      var list = drafts();
      list.unshift({
        date: (document.getElementById('fp-q-date') || {}).value || '',
        truck: (document.getElementById('fp-q-truck') || {}).value || 'RAM 3500',
        station: (document.getElementById('fp-q-station') || {}).value || '',
        type: (document.getElementById('fp-q-type') || {}).value || 'Diesel',
        amount: amount,
        gallons: (document.getElementById('fp-q-gal') || {}).value || ''
      });
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(list.slice(0, 20))); } catch (e) { /* ignore */ }
      rerender();
    });
    root.querySelectorAll('[data-fp-receipt-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.receiptFilter = btn.getAttribute('data-fp-receipt-filter') || 'all';
        rerender();
      });
    });
    root.querySelectorAll('[data-fp-receipt]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        openReceipt(btn.getAttribute('data-fp-receipt'));
      });
    });
    root.querySelectorAll('[data-fp-row-receipt]').forEach(function (row) {
      row.addEventListener('click', function () {
        openReceipt(row.getAttribute('data-fp-row-receipt'));
      });
    });
    loadReceiptThumbs(root);
    var form = root.querySelector('#fuel-pin-form');
    if (form) form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var input = root.querySelector('#fuel-pin');
      var v = (input && input.value || '').trim();
      if (!v) return;
      if (window.BlackRamApp && window.BlackRamApp.setRelayPin) window.BlackRamApp.setRelayPin(v);
      if (window.BlackRamApp && window.BlackRamApp.fetchFinance) {
        window.BlackRamApp.fetchFinance(true).then(function () { render(); });
      } else render();
    });
  }

  document.addEventListener('blackram:financials', function () {
    var tab = document.documentElement.getAttribute('data-tab');
    if (tab === 'fuel') render();
    else if (tab === 'fin' && window.BlackRamApp && window.BlackRamApp.renderFinance) {
      /* Finance redraws itself after a fetch. */
    }
  });
  document.addEventListener('blackram:tab', function (ev) {
    if (ev && ev.detail && ev.detail.tab === 'fuel') render();
  });

  window.BlackRamFuelPay = {
    present: present,
    kpiHtml: kpiHtml,
    viewHtml: viewHtml,
    render: render,
    bind: bind,
    open: open,
    close: close,
    isOpen: function () { return document.documentElement.getAttribute('data-tab') === 'fuel'; },
    setOpen: function () { /* Fuel is its own tab now. */ },
    syncFromHash: syncFromHash,
    trackerOf: trackerOf,
    isFuelHash: isFuelHash,
    openReceipt: openReceipt
  };
})();

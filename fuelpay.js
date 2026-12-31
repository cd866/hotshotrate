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
    payFilter: 'all'
  };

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
    if (t === 'ben_payment') return "Ben paid out of pocket";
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
    var owed = money(t.still_owed_to_ben);
    var used = money(t.fuel_used);
    var back = money(t.paid_back_to_ben);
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
      if (!line || line.type !== 'repayment') return;
      /* Ben's owed balance keeps the tie-out. A repayment that predates
         the tie-out stays on the fuel flow chart, but it is not subtracted
         again from still_owed_to_ben. */
      if (line.counts_against_current_owed === false) return;
      if (!isNum(line.amount)) return;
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
    var start = t.paid_by_ben_out_of_pocket;
    var owed = t.still_owed_to_ben;
    if (!isNum(start) && !isNum(owed)) {
      return '<section class="fin-card fp-card fp-wf">' +
        '<div class="fin-kicker">What Ben is still owed</div>' +
        '<p class="fp-note">The amount Ben paid out of pocket and the amount still owed are not on file.</p></section>';
    }
    var bars = [];
    var run = isNum(start) ? Number(start) : 0;
    if (isNum(start)) {
      bars.push({ k: 'start', lab: 'Ben paid', sub: 'out of pocket', from: 0, to: run });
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
    var note = 'Each repayment that counts against the current balance steps the amount down.';
    if (isNum(start) && isNum(owed) && !near(Number(start) - appliedSum, owed)) {
      note = 'The last bar is the recorded amount still owed. The repayment steps use the amounts on file.';
    }
    var aria = 'Waterfall from what Ben paid out of pocket, through repayments, to what is still owed';
    return '<section class="fin-card fp-card fp-wf">' +
      '<div class="fin-kicker">What Ben is still owed</div>' +
      waterfallSvg(bars, aria) +
      '<div class="fp-wf-leg"><span><i class="fp-lg-start"></i>Ben paid</span><span><i class="fp-lg-drop"></i>Repaid</span><span><i class="fp-lg-end"></i>Still owed</span></div>' +
      '<p class="fp-note">' + esc(note) + '</p></section>';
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
    if (isNum(t.paid_by_ben_out_of_pocket)) {
      parts.push({ k: 'ben', lab: 'Ben out of pocket', amt: Number(t.paid_by_ben_out_of_pocket) });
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
    var pts = [];
    (fp.lines || []).forEach(function (line) {
      if (!line || line.owed_after == null || !isNum(line.owed_after)) return;
      pts.push({ date: line.date, owed: Number(line.owed_after), type: line.type, id: line.id });
    });
    pts.sort(function (a, b) {
      if (a.date === b.date) return String(a.id || '').localeCompare(String(b.id || ''));
      return String(a.date || '') < String(b.date || '') ? -1 : 1;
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
      '<p class="fp-note">Last point ' + esc(money(last.owed)) + ' on ' + esc(day(last.date)) + '. Fuel charges do not move this balance.</p>' +
      '</section>';
  }
  function notesHtml(fp) {
    var t = totalsOf(fp);
    var items = [];
    if (t.fuel_used_estimated) items.push('Fuel used includes estimated charges.');
    if (t.paid_by_ben_estimated) items.push('What Ben paid out of pocket includes a derived estimate.');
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
      mathRow('Total paid by Ben', money(paid)) +
      mathRow('Total repaid', money(repaid)) +
      mathRow('Owed', money(owed)) +
      '</div>' +
      (qHtml ? '<p class="fp-note">Not counted, needs confirmation</p><ul class="fp-all-lines">' + qHtml + '</ul>' : '') +
      '</details></section>';
  }
  function overviewHtml(fp) {
    var t = totalsOf(fp);
    return '<section class="fin-card fp-card fp-hero">' +
      '<div class="fin-kicker">Fuel owed to Ben</div>' +
      '<div class="fp-hero-n" id="fp-fuel-owed-n">' + esc(money(t.still_owed_to_ben)) + '</div>' +
      (t.still_owed_estimated ? '<p class="fp-note">estimated</p>' : '') +
      '<p class="fp-note">As of ' + esc(fp.as_of ? day(fp.as_of) : 'Unknown') + '.</p>' +
      '</section>' +
      allOwedHtml(fp) +
      owedWaterfallHtml(fp) + fuelUsedFlowHtml(fp) + fundingFlowHtml(fp) +
      chartHtml(fp) + notesHtml(fp);
  }
  function chargeLines(fp) {
    return (fp.lines || []).filter(function (line) { return line && line.type === 'charge'; });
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
      return '<li class="fp-row">' +
        '<div class="fp-row-date">' + esc(day(line.date)) + '</div>' +
        '<div class="fp-row-main"><b>' + esc(productLabel(line.product) + (line.vendor ? ' | ' + line.vendor : '')) + '</b>' +
        '<span>' + esc(sub.join(' | ')) + '</span>' + flagHtml(line) + '</div>' +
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
    var benTot = isNum(t.paid_by_ben_out_of_pocket) ? t.paid_by_ben_out_of_pocket : sumType(fp, 'ben_payment');
    var backTot = isNum(t.paid_back_to_ben) ? t.paid_back_to_ben : sumType(fp, 'repayment');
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
        '<div class="fp-row-date">' + esc(day(line.date)) + '</div>' +
        '<div class="fp-row-main"><b>' + esc(typeLabel(line.type)) + '</b>' +
        '<span>' + esc(sub.join(' | ')) + '</span>' + flagHtml(line) + '</div>' +
        '<div class="fp-row-amt">' + esc(money(line.amount)) + '</div></li>';
    }).join('');
    return '<section class="fin-card fp-card">' +
      '<div class="fin-kicker">Paydown totals</div>' +
      '<div class="fp-math-list">' +
      mathRow('Ben paid out of pocket', money(benTot)) +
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
    return '<div class="fp-view" data-fp-section="' + esc(st.section) + '">' +
      '<div class="fp-view-bar">' +
      '<div><div class="fin-kicker">' + esc(fp.title || 'Fuel') + '</div>' +
      '<p class="fp-note">Read-only. As of ' + esc(fp.as_of ? day(fp.as_of) : 'Unknown') + '.</p></div></div>' +
      menuHtml() + flow + body + '</div>';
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
    root.innerHTML = viewHtml(d);
    bind(root);
    if (window.BlackRamFuelFlow && window.BlackRamFuelFlow.bind) window.BlackRamFuelFlow.bind(root);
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
    isFuelHash: isFuelHash
  };
})();

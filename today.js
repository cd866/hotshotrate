/* Black Ram Logistics - Today.
   Morning brief: next pickup, Bluevine cash (last-verified date and accuracy),
   Nov driver pay vs target from the PIN session cache, bills due this week, delivered-loads shortcut, truck now, what needs attention, net kept
   vs bills chart, readiness and driver quick actions. Reads only data the app already loads
   in public (ledger feed, board scan, maintenance.json, dot_ready.json). Money figures here
   are the same public ledger numbers Reports and Scoreboard show; bank, partner and owed
   figures stay behind the PIN. The cash tile shows the last Bluevine check date and accuracy.
   Unknown values say "not on file". Cities only, no street addresses. Plain ASCII. */
(function () {
  'use strict';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var st = { showAll: true, timer: null, wfOpen: false, wfScope: 'all', wfMonth: '', costsBusy: false, costsReady: false };
  var tdChartW = 0;
  var tdChartLock = false;
  function tdBox(fallbackW, fallbackH) {
    var measured = tdChartW;
    if (!measured && window.innerWidth >= 768) {
      var wrap = document.querySelector('#today-root .td-chart-wrap');
      if (wrap && wrap.clientWidth > 40) measured = Math.round(wrap.clientWidth);
      else {
        var host = document.getElementById('today-root');
        if (host && host.clientWidth > 40) measured = Math.round(host.clientWidth / (window.innerWidth >= 1800 ? 4 : window.innerWidth >= 1400 ? 3 : 2));
      }
    }
    if (window.BlackRamChartBox) return window.BlackRamChartBox(fallbackW, fallbackH, measured, 240);
    return { w: fallbackW, h: fallbackH };
  }
  function syncTdCharts() {
    if (tdChartLock) return;
    if (window.innerWidth < 768) { tdChartW = 0; return; }
    var wrap = document.querySelector('#today-root .td-chart-wrap');
    if (!wrap) return;
    var svg = wrap.querySelector('.td-chart');
    var w = Math.round((svg && svg.clientWidth) || wrap.clientWidth);
    if (w > 40 && Math.abs(w - (tdChartW || 0)) > 6) {
      tdChartW = w;
      tdChartLock = true;
      try { render(); } finally { tdChartLock = false; }
    }
  }

  function A() { return window.BlackRamApp || {}; }
  function T() { return window.BlackRamTiles; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ascii(v) { return String(v == null ? '' : v).replace(/\u2192/g, 'to').replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\x00-\x7F]/g, ''); }
  function money(n) { if (n == null || !isFinite(n)) return '-'; var neg = n < 0; return (neg ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US'); }
  function money2(n) {
    if (n == null || !isFinite(n)) return '-';
    var abs = Math.abs(n);
    var body = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < 0 ? '-$' : '$') + body;
  }
  function n0(n) { return Math.round(n).toLocaleString('en-US'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function utc(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function daysBetween(a, b) { return Math.round((utc(b) - utc(a)) / 86400000); }
  function md(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return MON[+p[1] - 1] + ' ' + (+p[2]); }
  function root() { return document.getElementById('today-root'); }
  function onToday() { return document.documentElement.getAttribute('data-tab') === 'today'; }

  var STATES = 'AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY';
  var NOISE = /^(UR|Equipment|EquipmentShare|Containers|Cargo|Rentals|Yard|Mfg|Supply|Elec|Taller|Technologies|STT|Tag|Near|BUILTEC|Stribling|Con|Global|United)$/;
  /* City and state only, never a street address (maps and labels stay city level). */
  function city(s) {
    s = ascii(s);
    var paren = s.match(/\(([^)]*)\)/);
    var parts = [];
    if (paren) parts.push(paren[1]);
    parts.push(s.replace(/\([^)]*\)/g, ' '));
    var re = new RegExp('(?:^|[ ,])([A-Za-z.\' ]+?)[ ,]+(' + STATES + ')(?:\\s+\\d{5})?\\s*$');
    for (var i = 0; i < parts.length; i++) {
      var segs = parts[i].split(',');
      /* "City, ST" puts the city and state in two comma parts: also try each pair joined */
      var cands = [];
      for (var j = segs.length - 1; j >= 0; j--) {
        cands.push(segs[j].trim());
        if (j > 0) cands.push((segs[j - 1] + ',' + segs[j]).trim());
      }
      for (j = 0; j < cands.length; j++) {
        var m = cands[j].match(re);
        if (m) {
          var w = m[1].trim().split(/\s+/).filter(function (x) { return !/\d/.test(x); });
          while (w.length > 1 && NOISE.test(w[0])) w.shift();
          if (w.length > 3) w = w.slice(-3);
          if (w.length && !NOISE.test(w[w.length - 1])) return w.join(' ') + ', ' + m[2];
          return m[2];
        }
      }
    }
    var st2 = s.match(new RegExp('\\b(' + STATES + ')\\b'));
    return st2 ? st2[1] : 'not on file';
  }

  /* ---------- data helpers ---------- */
  function feed() { var a = A(); return a.getFeed ? a.getFeed() : null; }
  function months(f) { return ((f && f.months) || []).slice().sort(function (a, b) { return a.month < b.month ? -1 : 1; }); }
  function allLoads(f) {
    var out = [];
    months(f).forEach(function (m) { (m.loads || []).forEach(function (l) { out.push({ load: l, pct: isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : 13, month: m.month }); }); });
    return out;
  }
  function resolved(l) { var a = A(); return a.withResolvedStatus ? a.withResolvedStatus(l) : l; }

  /* Daily cumulative net kept for a month: gross - carrier fee on the load date, minus each
     expense on its date. Same total as monthFigures().net (Scoreboard "Net kept"). */
  function netSeries(m) {
    var byDay = {};
    var pct = isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : 13;
    (m.loads || []).forEach(function (l) {
      var g = Number(l.gross) || 0, d = +String(l.date || '').slice(8, 10) || 1;
      byDay[d] = (byDay[d] || 0) + g - Math.round(g * pct) / 100;
    });
    (m.expenses || []).forEach(function (e) {
      var d = +String(e.date || '').slice(8, 10) || 1;
      byDay[d] = (byDay[d] || 0) - (Number(e.amount) || 0);
    });
    var y = +m.month.slice(0, 4), mo = +m.month.slice(5, 7);
    var dim = new Date(y, mo, 0).getDate();
    var out = [], run = 0;
    for (var d = 1; d <= dim; d++) { run += byDay[d] || 0; out.push(run); }
    return { pts: out, dim: dim };
  }

  /* ---------- sections ---------- */
  function pill(tone, txt) { return '<span class="td-pill td-' + tone + '">' + esc(txt) + '</span>'; }
  function tap(key, arg, label) { var t = T(); return t ? t.jumpAttrs('td', key + (arg != null ? ':' + arg : ''), label) : ''; }

  function windowTxt(w) {
    var s = String(w || '').replace(/\s+/g, ' ').trim();
    return s;
  }
  function loadTimelineHtml(l, st) {
    if (!l) return '';
    var puPlace = city(l.pickup_place || l.lane) || 'Pickup';
    var drPlace = city(l.drop_place || l.lane) || 'Drop';
    var puWhen = md(l.pickup_date || l.date) || '';
    var drWhen = md(l.delivery_date || l.delivered_date) || '';
    var puWin = windowTxt(l.pickup_window);
    var drWin = windowTxt(l.delivery_window);
    var clocks = A().loadClock ? A().loadClock(l) : null;
    var puActual = clocks && clocks.picked_up_at && A().formatClock ? A().formatClock(clocks.picked_up_at) : '';
    var drActual = clocks && clocks.dropped_off_at && A().formatClock ? A().formatClock(clocks.dropped_off_at) : '';
    var pu = [puPlace, puWhen, puWin].filter(Boolean).join(', ');
    var dr = [drPlace, drWhen, drWin].filter(Boolean).join(', ');
    if (puActual) pu = (pu ? pu + '. Picked up ' : 'Picked up ') + puActual;
    if (drActual) dr = (dr ? dr + '. Dropped off ' : 'Dropped off ') + drActual;
    var step = 1; // booked or waiting: pickup is the current step, booked is already done
    if (st === 'booked' || st === 'waiting_pu_time' || st === 'en_route_pu') step = 1;
    else if (st === 'picked_up' || st === 'in_transit') step = 2;
    else if (st === 'delivered') step = 3;
    function item(i, label, detail) {
      var cls = i < step ? ' done' : (i === step ? ' cur' : '');
      return '<li class="td-tl-i' + cls + '"><span class="td-tl-k">' + esc(label) + '</span><span class="td-tl-v">' + esc(detail) + '</span></li>';
    }
    return '<ol class="td-tl" aria-label="Load timeline">' +
      item(0, 'Booked', (l.load_no ? 'Load ' + l.load_no : 'On the books')) +
      item(1, 'Pickup', pu) +
      item(2, 'Deliver', dr) +
      '</ol>';
  }
  function loadNextHtml(l, st) {
    if (!l) return '';
    var pu = city(l.pickup_place || l.lane) || 'pickup';
    var dr = city(l.drop_place || l.lane) || 'the drop';
    var drWhen = [md(l.delivery_date), windowTxt(l.delivery_window)].filter(Boolean).join(', ');
    var txt;
    if (st === 'waiting_pu_time') {
      var wDay = md(l.pickup_date || l.date) || '';
      var wWin = windowTxt(l.pickup_window);
      txt = 'Next: pickup window' + (wDay ? ' ' + wDay : '') + (wWin ? ', ' + wWin : '') + '. Actual pickup time is not on file.';
    }
    else if (st === 'booked' || st === 'in_transit') {
      var puDay = md(l.pickup_date || l.date) || '';
      var isToday = String(l.pickup_date || l.date || '').slice(0, 10) === todayIso();
      var puWin = windowTxt(l.pickup_window);
      txt = 'Next: go to pickup in ' + pu + (isToday ? ' today' : (puDay ? ' ' + puDay : '')) + (puWin ? ', ' + puWin : '') + '.';
    }
    else if (st === 'en_route_pu') return '';
    else if (st === 'picked_up') txt = 'Next: deliver in ' + dr + (drWhen ? ' by ' + drWhen : '') + '.';
    else return '';
    return '<p class="td-next">' + esc(txt) + '</p>';
  }
  /* Delivered-load money waterfall for All-Time or one month.
     Public feed numbers when Finance is locked. Unlocked PIN uses load-cost actuals. */
  function r2(n) { return Math.round(n * 100) / 100; }
  function m2(n) {
    if (n == null || !isFinite(n)) return '-';
    var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < -0.004 ? '-$' : '$') + a;
  }
  function numOr(v) { var n = Number(v); return v != null && v !== '' && isFinite(n) ? n : null; }
  function monYear(ym) {
    if (!ym || ym.length < 7) return '';
    return (MON[+ym.slice(5, 7) - 1] || ym) + ' ' + ym.slice(0, 4);
  }
  function rangeLabel(keys) {
    if (!keys || !keys.length) return '';
    var a = keys[keys.length - 1], b = keys[0];
    if (a === b) return monYear(a);
    if (a.slice(0, 4) === b.slice(0, 4)) return (MON[+a.slice(5, 7) - 1] || a) + '-' + monYear(b);
    return monYear(a) + '-' + monYear(b);
  }
  function isDefExpense(e) {
    var cat = String((e && (e.category || e.cat)) || '').toLowerCase();
    if (cat === 'def') return true;
    var blob = String((e && e.vendor) || '') + ' ' + String((e && e.notes) || '') + ' ' + cat;
    return /\bdef\b|blue\s*def|diesel exhaust/i.test(blob);
  }
  function deliveredMonthKeys(f) {
    var seen = {}, keys = [];
    deliveredEntries(f).forEach(function (e) {
      var k = e.month || String((e.load && e.load.date) || '').slice(0, 7);
      if (k && !seen[k]) { seen[k] = 1; keys.push(k); }
    });
    keys.sort();
    keys.reverse();
    return keys;
  }
  function pinOn() {
    try { return !!(localStorage.getItem('blackram_relay_pin_v1') || '').trim(); } catch (e) { return false; }
  }
  function ensureLoadCosts() {
    if (st.costsReady || st.costsBusy) return;
    var LC = window.BlackRamLoadCosts;
    if (LC) {
      st.costsBusy = true;
      if (LC.ready) LC.ready().then(function () { st.costsBusy = false; st.costsReady = true; if (onToday()) soon(); }, function () { st.costsBusy = false; st.costsReady = true; });
      else { st.costsBusy = false; st.costsReady = true; }
      return;
    }
    var hasFin = false;
    try { hasFin = !!sessionStorage.getItem('blackram_fin_session_v1'); } catch (e) { hasFin = false; }
    if (!pinOn() && !hasFin) return;
    if (!window.BlackRamLoadScript) return;
    st.costsBusy = true;
    var ver = String((document.getElementById('app-version') || {}).textContent || '').replace(/^v/, '') || '340';
    window.BlackRamLoadScript('loadcosts.js?v=' + ver, function () {
      var L2 = window.BlackRamLoadCosts;
      if (L2 && L2.ready) L2.ready().then(function () { st.costsBusy = false; st.costsReady = true; if (onToday()) soon(); }, function () { st.costsBusy = false; st.costsReady = true; if (onToday()) soon(); });
      else { st.costsBusy = false; st.costsReady = true; if (onToday()) soon(); }
    });
  }
  function scopedDelivered(f, monthKey) {
    return deliveredEntries(f).filter(function (e) {
      if (!monthKey || monthKey === 'all') return true;
      return (e.month || String((e.load && e.load.date) || '').slice(0, 7)) === monthKey;
    });
  }
  function publicPeriodModel(f, monthKey) {
    var rows = scopedDelivered(f, monthKey);
    var monthsWanted = {};
    rows.forEach(function (e) { if (e.month) monthsWanted[e.month] = 1; });
    var gross = 0, fee = 0, fuel = 0, def = 0, eld = 0, pct = 13, n = 0;
    rows.forEach(function (e) {
      var l = resolved(e.load);
      var g = numOr(l.gross) || 0;
      var p = isFinite(e.pct) ? e.pct : 13;
      pct = p;
      gross += g;
      fee += r2(g * p / 100);
      eld += numOr(l.eld_fee_withheld) || 0;
      n += 1;
    });
    months(f).forEach(function (m) {
      if (!monthsWanted[m.month]) return;
      (m.expenses || []).forEach(function (ex) {
        var amt = numOr(ex.amount) || 0;
        if (isDefExpense(ex)) def += amt;
        else if (String(ex.category || '').toLowerCase() === 'fuel') fuel += amt;
      });
    });
    gross = r2(gross); fee = r2(fee); fuel = r2(fuel); def = r2(def); eld = r2(eld);
    var net = r2(gross - fee - fuel - def - eld);
    var keys = deliveredMonthKeys(f);
    if (monthKey && monthKey !== 'all') keys = [monthKey];
    return {
      n: n, gross: gross, fee: fee, fuel: fuel, def: def, eld: eld, other: 0, net: net, pct: pct,
      unlocked: false, fuelEst: false, defEst: false,
      scope: (!monthKey || monthKey === 'all') ? 'all' : monthKey,
      label: (!monthKey || monthKey === 'all') ? (n + ' load' + (n === 1 ? '' : 's') + (keys.length ? ' | ' + rangeLabel(keys) : '')) : (n + ' load' + (n === 1 ? '' : 's') + ' | ' + monYear(monthKey)),
      chip: (!monthKey || monthKey === 'all') ? 'All-Time' : monYear(monthKey)
    };
  }
  function unlockedPeriodModel(f, monthKey) {
    var LC = window.BlackRamLoadCosts;
    var fin = LC && LC.readFin ? LC.readFin() : null;
    if (!LC || !LC.compute || !fin || !fin.load_costs) return null;
    var rows = scopedDelivered(f, monthKey);
    var gross = 0, fee = 0, fuel = 0, def = 0, eld = 0, other = 0, pct = 13, n = 0;
    var fuelEst = false, defEst = false;
    rows.forEach(function (e) {
      var l = resolved(e.load);
      var c = LC.compute(l, fin.load_costs);
      if (!c) return;
      pct = c.pct || pct;
      gross += Number(c.gross) || 0;
      fee += Number(c.fee) || 0;
      fuel += Number(c.fuel && c.fuel.a) || 0;
      def += Number(c.def && c.def.a) || 0;
      eld += Number(c.eld && c.eld.a) || 0;
      other += Number(c.other && c.other.a) || 0;
      if (c.fuel && c.fuel.est) fuelEst = true;
      if (c.def && c.def.est) defEst = true;
      n += 1;
    });
    gross = r2(gross); fee = r2(fee); fuel = r2(fuel); def = r2(def); eld = r2(eld); other = r2(other);
    var net = r2(gross - fee - fuel - def - eld - other);
    var keys = deliveredMonthKeys(f);
    if (monthKey && monthKey !== 'all') keys = [monthKey];
    return {
      n: n, gross: gross, fee: fee, fuel: fuel, def: def, eld: eld, other: other, net: net, pct: pct,
      unlocked: true, fuelEst: fuelEst, defEst: defEst,
      scope: (!monthKey || monthKey === 'all') ? 'all' : monthKey,
      label: (!monthKey || monthKey === 'all') ? (n + ' load' + (n === 1 ? '' : 's') + (keys.length ? ' | ' + rangeLabel(keys) : '')) : (n + ' load' + (n === 1 ? '' : 's') + ' | ' + monYear(monthKey)),
      chip: (!monthKey || monthKey === 'all') ? 'All-Time' : monYear(monthKey)
    };
  }
  function periodModel(f) {
    ensureLoadCosts();
    var keys = deliveredMonthKeys(f);
    if (st.wfScope === 'month') {
      if (!st.wfMonth || keys.indexOf(st.wfMonth) < 0) st.wfMonth = keys[0] || '';
    }
    var monthKey = st.wfScope === 'month' ? st.wfMonth : 'all';
    return unlockedPeriodModel(f, monthKey) || publicPeriodModel(f, monthKey);
  }
  /* Bar width only. Amounts stay the rounded dollars the period model already produced. */
  function wfPct(n, hi) {
    if (!(hi > 0) || !isFinite(n) || n <= 0) return 0;
    var p = (n / hi) * 100;
    return p > 100 ? 100 : p;
  }
  /* Cascade: gross and net are one bar. Each cost keeps the revenue still left
     (from the left) and attaches that cost on its right end. Dollars sit on the
     label line, never on the fill. joinAt is the next waterline, in dollars. */
  function wfBar(kind, label, sub, amt, from, to, hi, joinAt) {
    var grow = kind === 'g' || kind === 'n';
    var leftAmt = grow ? to : from;
    var cost = grow ? 0 : (to - from);
    var stay = wfPct(leftAmt, hi);
    var cut = grow ? 0 : wfPct(cost, hi);
    if (stay + cut > 100) cut = Math.max(0, 100 - stay);
    var amtHtml = grow
      ? '<span class="td-wf-amt"><span class="tot">' + esc(m2(amt)) + '</span></span>'
      : '<span class="td-wf-amt"><span class="cut">-' + esc(m2(amt)) + '</span><span class="left">left ' + esc(m2(leftAmt)) + '</span></span>';
    var bars = '<i class="stay" style="width:' + stay.toFixed(2) + '%"></i>';
    if (cut > 0.05) bars += '<i class="cut" style="left:' + stay.toFixed(2) + '%;width:' + cut.toFixed(2) + '%"></i>';
    var jp = joinAt == null ? -1 : wfPct(joinAt, hi);
    var join = (jp > 0.5 && jp < 99.5)
      ? '<span class="td-wf-join" style="left:' + jp.toFixed(2) + '%" aria-hidden="true"></span>'
      : '';
    return '<div class="td-wf-r td-wf-' + kind + '"><div class="td-wf-l"><div class="td-wf-lh"><b>' + esc(label) + '</b>' +
      amtHtml + '</div>' + (sub ? '<small>' + esc(sub) + '</small>' : '') +
      '</div><div class="td-wf-t" aria-hidden="true">' + bars + '</div>' + join + '</div>';
  }
  function waterfallHtml(f) {
    var m = periodModel(f);
    if (!m || !m.n) return '';
    var hi = Math.max(m.gross, m.net, 1);
    var afterFee = r2(m.gross - m.fee);
    var afterFuel = r2(afterFee - m.fuel);
    var afterDef = r2(afterFuel - m.def);
    var afterEld = r2(afterDef - m.eld);
    var afterOther = r2(afterEld - (m.other || 0));
    var fuelLab = m.fuelEst ? 'Fuel EST' : 'Fuel';
    var defLab = m.defEst ? 'DEF EST' : 'DEF';
    var fuelSub = m.unlocked ? (m.fuelEst ? 'estimate until receipts land' : 'receipts on delivered loads') : 'public fuel receipts';
    var defSub = m.unlocked ? (m.defEst ? 'estimate until receipts land' : 'DEF receipts, own line inside Fuel') : 'DEF receipts, own line inside Fuel';
    var rows = wfBar('g', 'Gross', m.label, m.gross, 0, m.gross, hi, afterFee) +
      wfBar('d', 'Totni ' + m.pct + '% fee', 'historical lease-on fee', m.fee, afterFee, m.gross, hi, afterFuel) +
      wfBar('f', fuelLab, fuelSub, m.fuel, afterFuel, afterFee, hi, afterDef) +
      wfBar('f', defLab, defSub, m.def, afterDef, afterFuel, hi, m.eld > 0.004 ? afterEld : (m.other > 0.004 ? afterOther : m.net));
    if (m.eld > 0.004) rows += wfBar('d', 'ELD / settlement fees', 'withheld from delivered pay', m.eld, afterEld, afterDef, hi, m.other > 0.004 ? afterOther : m.net);
    if (m.other > 0.004) rows += wfBar('d', 'Other load costs', 'tied to delivered loads', m.other, afterOther, afterEld, hi, m.net);
    rows += wfBar('n', 'Net', 'after historical Totni fee, fuel, DEF' + (m.eld > 0.004 ? ', ELD' : '') + (m.other > 0.004 ? ', other' : ''), m.net, 0, m.net, hi);
    var keys = deliveredMonthKeys(f);
    var scopeBtns = '<div class="td-wf-scope" role="group" aria-label="Money waterfall range">' +
      '<button type="button" class="td-wf-tog' + (st.wfScope !== 'month' ? ' on' : '') + '" data-td-wf-scope="all" aria-pressed="' + (st.wfScope !== 'month' ? 'true' : 'false') + '">All-Time</button>' +
      '<button type="button" class="td-wf-tog' + (st.wfScope === 'month' ? ' on' : '') + '" data-td-wf-scope="month" aria-pressed="' + (st.wfScope === 'month' ? 'true' : 'false') + '">Monthly</button>' +
      '</div>';
    var monthBtns = '';
    if (st.wfScope === 'month' && keys.length) {
      monthBtns = '<div class="td-wf-months" role="group" aria-label="Month">' + keys.map(function (k) {
        var on = st.wfMonth === k;
        return '<button type="button" class="td-wf-mon' + (on ? ' on' : '') + '" data-td-wf-month="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(monYear(k)) + '</button>';
      }).join('') + '</div>';
    }
    var items = '<div class="td-wf-items" role="list">' +
      '<div class="td-wf-item"><span>Gross</span><b>' + esc(m2(m.gross)) + '</b></div>' +
      '<div class="td-wf-item"><span>Totni ' + m.pct + '% (historical)</span><b>-' + esc(m2(m.fee)) + '</b></div>' +
      '<div class="td-wf-item td-wf-item-fuel"><span>Fuel</span><b>-' + esc(m2(m.fuel)) + '</b></div>' +
      '<div class="td-wf-item td-wf-item-def"><span>DEF</span><b>-' + esc(m2(m.def)) + '</b></div>' +
      (m.eld > 0.004 ? '<div class="td-wf-item"><span>ELD / settlement fees</span><b>-' + esc(m2(m.eld)) + '</b></div>' : '') +
      (m.other > 0.004 ? '<div class="td-wf-item"><span>Other load costs</span><b>-' + esc(m2(m.other)) + '</b></div>' : '') +
      '<div class="td-wf-item td-wf-item-net"><span>Net</span><b>' + esc(m2(m.net)) + '</b></div></div>';
    return '<div class="td-wf-card">' + scopeBtns + monthBtns +
      '<div class="td-wf-tap' + (st.wfOpen ? ' is-open' : '') + '">' +
      '<div class="td-wf" role="button" tabindex="0" data-td-wf-toggle aria-expanded="' + (st.wfOpen ? 'true' : 'false') + '" aria-label="Money waterfall from gross to net. Tap for itemized costs">' +
      '<div class="td-wf-h"><b>Money waterfall</b><span class="td-wf-chip">' + esc(m.chip) + '</span></div>' +
      '<p class="td-wf-desc">' + esc(m.label) + '</p>' +
      rows +
      '<span class="bwf-tap">Tap for itemized costs</span>' +
      '</div>' +
      '<div class="td-wf-more"' + (st.wfOpen ? '' : ' hidden') + '>' +
      items +
      '<p class="td-wf-mi">' + esc(m.unlocked ? 'Unlocked actuals for this range.' : 'Public feed totals for delivered loads.') + '</p>' +
      '</div></div></div>';
  }

  function secNow(f) {
    var list = allLoads(f).map(function (e) { return { e: e, l: resolved(e.load) }; });
    var live = list.filter(function (x) { return A().isLiveRunStatus ? A().isLiveRunStatus(x.l.status) : (x.l.status === 'in_transit' || x.l.status === 'booked'); })
      .sort(function (a, b) { return (a.l.date || '') < (b.l.date || '') ? -1 : 1; });
    var done = list.filter(function (x) { return x.l.status === 'delivered'; })
      .sort(function (a, b) { var A1 = a.l.delivered_date || a.l.delivery_date || a.l.date || '', B1 = b.l.delivered_date || b.l.delivery_date || b.l.date || ''; return A1 < B1 ? 1 : -1; });
    var cur = live[0], last = done[0];
    var body;
    if (cur) {
      var l = cur.l, st = l.status || 'booked';
      var isTransit = st === 'in_transit' || st === 'picked_up';
      var isEnroute = st === 'en_route_pu';
      var isWait = st === 'waiting_pu_time';
      var pillTone = isTransit ? 'warn' : 'info';
      var pillText = st === 'booked' ? 'AWAITING PICKUP' : (A().loadStatusLabel ? A().loadStatusLabel(st) : st).toUpperCase();
      var whenTxt = isTransit ? ('Due ' + esc(md(l.delivery_date) || 'not on file')) : (isWait
        ? ('Window ' + esc(md(l.pickup_date || l.date) || 'not on file') + (windowTxt(l.pickup_window) ? ', ' + esc(windowTxt(l.pickup_window)) : ''))
        : ('Pickup ' + esc(md(l.pickup_date || l.date))));
      var clocks = A().loadClock ? A().loadClock(l) : null;
      var clockBits = [];
      if (clocks && clocks.picked_up_at && A().formatClock) clockBits.push('Picked up ' + A().formatClock(clocks.picked_up_at));
      if (clocks && clocks.dropped_off_at && A().formatClock) clockBits.push('Dropped off ' + A().formatClock(clocks.dropped_off_at));
      var clockHtml = clockBits.length ? '<p class="td-clock">' + esc(clockBits.join(' | ')) + '</p>' : '';
      var stopsBtn = '<button type="button" class="td-btn act" data-td-go="stops">Stops near me</button>';
      var statusBtns = (A().loadStatusButtonsHtml ? A().loadStatusButtonsHtml(l, { variant: 'today', extraToday: stopsBtn }) : ('<div class="td-btns">' + (A().canMarkDelivered && A().canMarkDelivered(l) ? '<button type="button" class="td-btn gold" data-td-deliver="' + esc(A().loadId(cur.e.load)) + '">Delivered</button>' : '') + stopsBtn + '</div>'));
      body = '<div class="td-now-top">' + pill(pillTone, pillText) + '<span class="td-now-when">' + whenTxt + '</span></div>' +
        '<div class="td-money" role="button" tabindex="0" data-td-money="' + esc(A().loadId ? A().loadId(l) : (l.load_no || '')) + '" aria-label="Load ' + esc(l.load_no || '') + '. Money waterfall is on this card">' +
        '<div class="td-lane"><b>' + esc(city(l.pickup_place || l.lane)) + '</b><i aria-hidden="true"></i><b>' + esc(city(l.drop_place || l.lane)) + '</b></div>' +
        (l.desc ? '<p class="td-now-desc">' + esc(ascii(l.desc)) + (l.load_no ? ' | #' + esc(l.load_no) : '') + '</p>' : '') +
        '<div class="td-now-kv"><span><b class="num-yellow">' + money(Number(l.gross)) + '</b>gross</span><span><b>' + (l.loaded_mi ? n0(l.loaded_mi) : '-') + '</b>loaded mi</span><span><b>' + esc(ascii(l.broker || 'not on file')) + '</b>broker</span></div></div>' +
        clockHtml +
        loadNextHtml(l, st) +
        statusBtns +
        '<details class="td-fold td-wf-fold" id="td-wf-fold" open><summary>Money waterfall</summary>' +
        waterfallHtml(f) +
        '</details>' +
        (function () {
          var tl = loadTimelineHtml(l, st);
          return tl ? '<details class="td-fold" open><summary>Stops and times</summary>' + tl + '</details>' : '';
        })();
    } else {
      var tagHasDrop = !!(window.BlackRamTruck && window.BlackRamTruck.get() && /last drop/i.test(String(window.BlackRamTruck.get().tag || '')));
      var lastTxt = 'No delivered load on file';
      var idle = null;
      if (last) {
        var dd = last.l.delivered_date || last.l.delivery_date || last.l.date;
        idle = dd ? Math.max(0, daysBetween(String(dd).slice(0, 10), todayIso())) : null;
        lastTxt = 'Last drop ' + city(last.l.drop_place || last.l.lane) + (dd ? ', ' + md(dd) : '');
      }
      body = '<div class="td-now-top">' + pill('muted', 'NO LOAD BOOKED') + (idle != null ? '<span class="td-now-when">' + (idle === 0 ? 'dropped today' : idle + ' d since last drop') + '</span>' : '') + '</div>' +
        (idle != null || tagHasDrop ? '' : '<p class="td-now-sub">' + esc(lastTxt) + '</p>') +
        '<div class="td-btns"><button type="button" class="td-btn gold" data-td-go="searches">Find a load</button><button type="button" class="td-btn" data-td-go="check">Rate Check</button></div>' +
        (deliveredMonthKeys(f).length ? ('<details class="td-fold td-wf-fold" id="td-wf-fold" open><summary>Money waterfall</summary>' +
          waterfallHtml(f) + '</details>') : '');
    }
    var T = window.BlackRamTruck, tl = T ? T.get() : null;
    var locLine = tl ? '<p class="td-now-loc" aria-label="Truck location">' + esc(ascii(tl.tag)) + '</p>' : '';
    return '<section class="td-card td-now" id="td-now" aria-label="Truck now"><h2 class="td-h">Truck now</h2>' + locLine + body + '</section>';
  }

  /* Live or next booked load, else the last delivered drop (for idle days). */
  function liveLoad(f) {
    var list = allLoads(f).map(function (e) { return { e: e, l: resolved(e.load) }; });
    var live = list.filter(function (x) { return A().isLiveRunStatus ? A().isLiveRunStatus(x.l.status) : (x.l.status === 'in_transit' || x.l.status === 'booked'); })
      .sort(function (a, b) { return (a.l.date || '') < (b.l.date || '') ? -1 : 1; });
    var done = list.filter(function (x) { return x.l.status === 'delivered'; })
      .sort(function (a, b) { var A1 = a.l.delivered_date || a.l.delivery_date || a.l.date || '', B1 = b.l.delivered_date || b.l.delivery_date || b.l.date || ''; return A1 < B1 ? 1 : -1; });
    return { cur: live[0] || null, last: done[0] || null };
  }

  /* Dated bills due through today+7 days, including overdue. PIN-gated. */
  function billsThisWeek() {
    var t = todayIso(), end = addIso(t, 7), items = [], seen = {};
    var BW = window.BlackRamBillWaterfall, BL = window.BlackRamBills;
    var M = null;
    if (BW && BW.model) { try { M = BW.model('30'); } catch (e) { M = null; } }
    var evs = M && (M.allDated || M.ev);
    if (evs && evs.length) {
      evs.forEach(function (e) {
        if (!e.date || e.date > end) return;
        if (e.reserve) return;
        var amt = Number(e.amount);
        if (!isFinite(amt) || amt <= 0) return;
        var k = (e.id || e.name || '') + '|' + e.date + '|' + amt;
        if (seen[k]) return; seen[k] = 1;
        items.push({ name: e.name || 'Bill', date: e.date, amount: amt, overdue: e.date < t });
      });
    } else if (BL && BL.decorate && window.BlackRamTargets && window.BlackRamTargets.bills) {
      BL.decorate(window.BlackRamTargets.bills()).forEach(function (b) {
        if (!b.due || !b.due.date || b.due.date > end) return;
        items.push({ name: b.label || b.payee || 'Bill', date: b.due.date, amount: Number(b.amount) || 0, overdue: b.due.n < 0 });
      });
    }
    items.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return items;
  }

  /* Upcoming unpaid bills, soonest due date first. Paid and undated bills stay off this list. */
  function upcomingBills() {
    var t = todayIso(), items = [], seen = {};
    var BW = window.BlackRamBillWaterfall, BL = window.BlackRamBills;
    var M = null;
    if (BW && BW.model) { try { M = BW.model('60'); } catch (e) { M = null; } }
    var evs = M && (M.allDated || M.ev);
    if (evs && evs.length) {
      evs.forEach(function (e) {
        if (!e.date || e.reserve) return;
        var amt = Number(e.amount);
        if (!isFinite(amt) || amt <= 0) return;
        var k = (e.id || e.name || '') + '|' + e.date + '|' + amt;
        if (seen[k]) return; seen[k] = 1;
        items.push({ name: e.name || 'Bill', date: e.date, amount: amt, overdue: e.date < t });
      });
    } else if (BL && BL.decorate && window.BlackRamTargets && window.BlackRamTargets.bills) {
      BL.decorate(window.BlackRamTargets.bills()).forEach(function (b) {
        if (!b.due || !b.due.date) return;
        items.push({ name: b.label || b.payee || 'Bill', date: b.due.date, amount: Number(b.amount) || 0, overdue: b.due.n < 0 });
      });
    }
    items.sort(function (a, b) {
      if ((!a.date) !== (!b.date)) return a.date ? -1 : 1;
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
    return items;
  }

  function finSession() {
    try { return JSON.parse(sessionStorage.getItem('blackram_fin_session_v1') || 'null'); } catch (e) { return null; }
  }
  function bankAccuracy() {
    var d = finSession();
    if (A().bankAccuracy) return A().bankAccuracy(d);
    return null;
  }
  function bankAccuracyHtml() {
    var d = finSession();
    if (A().bankAccuracyHtml) return A().bankAccuracyHtml(d);
    var acc = bankAccuracy();
    if (!acc) return '';
    return '<small class="fin-bv-acc fin-bv-acc-' + acc.tone + '">' + esc(acc.caption) + '</small>';
  }
  function bankAvailable() {
    var d = finSession();
    var acct = d && d.account;
    if (!acct) return null;
    var n = acct.available_balance != null ? acct.available_balance : acct.available;
    n = Number(n);
    return isFinite(n) ? n : null;
  }
  function bankAfterAchHtml() {
    var d = finSession();
    if (A().afterAchHtml) return A().afterAchHtml(d, 'fin-after-ach-sm');
    return '';
  }
  function bankAfterAchNote() {
    var d = finSession();
    var info = A().afterAch ? A().afterAch(d) : null;
    if (!info || !(info.total > 0.004) || info.after == null) return '';
    return money2(info.after) + ' after ' + money2(info.total) + ' ACH out';
  }

  function glanceTile(label, big, sub, go, tone, pend, meter, subHtmlExtra) {
    var cls = 'td-gl' + (tone ? ' td-gl-' + tone : '');
    var subHtml = subHtmlExtra || (pend ? '<small class="td-gl-pend">Pending</small>' : (sub ? '<small>' + esc(sub) + '</small>' : ''));
    var pct = (meter != null && isFinite(meter)) ? Math.max(0, Math.min(100, Math.round(meter))) : null;
    var meterHtml = pct != null ? '<span class="td-gl-meter" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' : '';
    return '<button type="button" class="' + cls + '" data-td-q="' + go + '"><span>' + esc(label) + '</span><b>' + big + '</b>' + subHtml + meterHtml + '</button>';
  }

  /* PIN-gated driver pay from the session financials cache only. Today never POSTs /financials. */
  function finCache() {
    try {
      var c = sessionStorage.getItem('blackram_fin_session_v1');
      if (!c) return null;
      var j = JSON.parse(c);
      return j && j.accounting ? j : null;
    } catch (e) { return null; }
  }
  function driverPayBrief() {
    var fin = finCache();
    var D = fin && fin.accounting && fin.accounting.driver;
    if (!D) return null;
    var ym = todayIso().slice(0, 7);
    var paid = 0, have = false;
    if (D.paid && D.paid.length) {
      D.paid.forEach(function (p) {
        if (String(p.date || '').slice(0, 7) === ym) { paid += Number(p.amount) || 0; have = true; }
      });
    }
    if (!have) {
      var mon = (D.months || []).filter(function (m) { return String(m.month || '') === ym; })[0];
      if (mon && (mon.paid != null || mon.driver_pay != null || mon.covered_from_profit != null)) {
        paid = Number(mon.paid != null ? mon.paid : (mon.driver_pay != null ? mon.driver_pay : mon.covered_from_profit)) || 0;
        have = true;
      }
    }
    if (!have && D.paid_total != null) paid = Number(D.paid_total) || 0;
    var tgt = Number(D.target || D.monthly) || 0;
    if (!tgt) return null;
    return { paid: paid, tgt: tgt, mon: MON[(+ym.slice(5, 7) || 1) - 1] || '' };
  }

  /* Top of Today: next load, Bluevine cash with last-verified date, bills due this week. */
  function secGlance(f) {
    var L = liveLoad(f), cur = L.cur, last = L.last;
    var loadGo = cur ? 'money' : 'searches', loadTone = cur ? ((cur.l.status === 'in_transit' || cur.l.status === 'picked_up') ? 'warn' : 'info') : 'muted';
    var loadBig, loadSub;
    if (cur) {
      var l = cur.l, isT = l.status === 'in_transit' || l.status === 'picked_up';
      var isEn = l.status === 'en_route_pu';
      var isWait = l.status === 'waiting_pu_time';
      loadBig = esc(city(isT ? (l.drop_place || l.lane) : (l.pickup_place || l.lane)));
      if (isT) {
        loadSub = 'Due ' + (md(l.delivery_date) || 'not on file');
        var dWin = windowTxt(l.delivery_window);
        if (dWin) loadSub += ', ' + dWin;
      } else if (isEn) {
        loadSub = 'On the way, PU ' + (md(l.pickup_date || l.date) || 'not on file');
        var pWinEn = windowTxt(l.pickup_window);
        if (pWinEn) loadSub += ', ' + pWinEn;
      } else if (isWait) {
        loadSub = 'Window ' + (md(l.pickup_date || l.date) || 'not on file');
        var pWinW = windowTxt(l.pickup_window);
        if (pWinW) loadSub += ', ' + pWinW;
      } else {
        loadSub = (String(l.pickup_date || l.date || '').slice(0, 10) === todayIso() ? 'Today' : ('Pickup ' + (md(l.pickup_date || l.date) || 'not on file')));
        var pWin = windowTxt(l.pickup_window);
        if (pWin) loadSub += ', ' + pWin;
      }
    } else {
      var idle = null;
      if (last) {
        var dd = last.l.delivered_date || last.l.delivery_date || last.l.date;
        idle = dd ? Math.max(0, daysBetween(String(dd).slice(0, 10), todayIso())) : null;
      }
      loadBig = 'No load';
      loadSub = idle == null ? 'Find a load' : (idle === 0 ? 'Dropped today' : idle + ' d idle');
    }
    var loadTile = glanceTile(cur ? ((cur.l.status === 'in_transit' || cur.l.status === 'picked_up') ? 'Next load' : (cur.l.status === 'en_route_pu' ? 'On the way to PU' : (cur.l.status === 'waiting_pu_time' ? 'Waiting for pickup time' : 'Next pickup'))) : 'Next load', loadBig, loadSub, loadGo, loadTone, false);

    var BW = window.BlackRamBillWaterfall, BL = window.BlackRamBills;
    if (!BL || !BL.has || !BL.has()) {
      if (BL && BL.ensure) { try { BL.ensure(null); } catch (e) { /* ignore */ } }
    }
    var R = null;
    if (BW && BW.runway) { try { R = BW.runway(); } catch (e) { R = null; } }
    var cashTile;
    if (R && R.start != null && isFinite(R.start)) {
      var cashCls = R.start < 0 ? 'bad' : '';
      cashTile = glanceTile('Cash', money(R.start), '', 'bills', cashCls, false, null, bankAccuracyHtml());
    } else {
      cashTile = glanceTile('Cash', 'PIN', 'to see', 'fin', 'muted', false);
    }

    var billsTile;
    if (!(BL && BL.has && BL.has()) && !(R)) {
      billsTile = glanceTile('Bills this week', 'PIN', 'to see', 'bills', 'muted', false);
    } else {
      var items = billsThisWeek();
      var tot = 0, over = 0;
      items.forEach(function (x) { tot += x.amount; if (x.overdue) over++; });
      var n = items.length;
      var subB;
      if (!n) subB = 'None due';
      else if (over === n) subB = over + (over === 1 ? ' overdue' : ' overdue');
      else if (over) subB = over + ' overdue, ' + (n - over) + ' more';
      else subB = n + (n === 1 ? ' due ' : ' due, next ') + (n === 1 ? md(items[0].date) : md(items[0].date));
      billsTile = glanceTile('Bills this week', n ? money(tot) : '$0', subB, 'bills', over ? 'bad' : (n ? 'warn' : 'good'), false);
    }
    var pay = driverPayBrief(), payTile;
    if (pay) {
      payTile = glanceTile((pay.mon ? pay.mon + ' ' : '') + 'driver pay', money(pay.paid), 'of ' + money(pay.tgt), 'acct', pay.paid >= pay.tgt ? 'good' : 'info', false, pay.tgt ? (pay.paid / pay.tgt) * 100 : 0);
    } else {
      payTile = glanceTile((MON[new Date().getMonth()] || '') + ' driver pay', 'PIN', 'to see', 'acct', 'muted', false);
    }
    return '<section class="td-glance" aria-label="This morning">' + loadTile + cashTile + payTile + billsTile + '</section>';
  }

  function alerts(f) {
    var out = [];
    var D = window.BlackRamDot, M = window.BlackRamMaintenance;
    if (D && D.ready && D.ready() && D.list) {
      D.list().forEach(function (x) {
        if (x.s === 'gap') out.push({ tone: 'bad', r: 0, t: 'DOT: ' + x.t, s: x.label + (x.cfr ? ' | ' + x.cfr.split(';')[0] : ''), go: 'dot:' + x.id });
        else if (x.s === 'soon') out.push({ tone: 'warn', r: 2, t: 'DOT: ' + x.t, s: 'Due soon' + (x.days != null ? ' | ' + x.days + ' d left' : ''), go: 'dot:' + x.id });
      });
    }
    if (M && M.ready && M.ready() && M.rows) {
      var need = 0;
      M.rows().forEach(function (r) {
        var left = r.remMi != null ? (r.remMi > 0 ? n0(r.remMi) + ' mi left' : n0(-r.remMi) + ' mi over') : (r.remD != null ? (r.remD > 0 ? r.remD + ' d left' : -r.remD + ' d over') : '');
        var unit = r.fleet_short ? (r.fleet_short + ' · ' + (r.unit === 'trailer' ? 'Trailer' : (r.unit === 'tractor' ? 'Tractor' : 'Truck'))) : (r.unit === 'trailer' ? 'Trailer' : (r.unit === 'tractor' ? 'Tractor' : 'Truck'));
        var item = String(r.item || '').replace(/\s*\((truck|trailer)\)\s*$/i, '');
        if (r.status === 'over') out.push({ tone: 'bad', r: 1, t: unit + ': ' + item, s: 'Overdue | ' + left, go: 'mt:' + r.id });
        else if (r.status === 'soon') out.push({ tone: 'warn', r: 3, t: unit + ': ' + item, s: 'Due soon | ' + left, go: 'mt:' + r.id });
        else if (r.status === 'need') need++;
      });
      if (need) out.push({ tone: 'info', r: 6, t: need + (need === 1 ? ' inspection has' : ' inspections have') + ' no record on file', s: 'Annual DOT inspection reports | Maintenance', go: 'mtneed' });
    }
    allLoads(f).forEach(function (e) {
      var l = resolved(e.load);
      if (l.pay_status !== 'unpaid') return;
      var dd = String(l.delivered_date || l.delivery_date || l.date || '').slice(0, 10);
      var age = dd ? daysBetween(dd, todayIso()) : null;
      var due = Number(l.net_due);
      out.push({ tone: age != null && age > 30 ? 'bad' : (age != null && age > 14 ? 'warn' : 'info'), r: 4, t: 'Waiting on pay: ' + city(l.pickup_place) + ' to ' + city(l.drop_place), s: (isFinite(due) && due > 0 ? money(due) + ' due' + (l.net_due_est ? ' EST' : '') : 'amount not on file') + (age != null ? ' | delivered ' + age + ' d ago' : ''), go: 'unpaid' });
    });
    var X = window.BlackRamTax;
    if (X && X.ready && X.ready()) {
      X.next(2).forEach(function (x) {
        var tone = x.days <= 14 ? 'bad' : (x.days <= 45 ? 'warn' : 'info');
        out.push({ tone: tone, r: tone === 'bad' ? 1.5 : (tone === 'warn' ? 3.5 : 6.5), t: 'Tax: ' + x.t, s: x.form + ' | due ' + md(x.due) + ' | ' + (x.days < 0 ? -x.days + ' d late' : x.days + ' d left'), go: 'tax:' + x.id });
      });
    }
    var S = A().getScored ? A().getScored() : null;
    var stamp = S && (S.scanned_at || S.as_of);
    if (stamp) {
      var dt = parseStamp(String(stamp));
      if (dt) {
        var h = (Date.now() - dt.getTime()) / 3600000;
        if (h > 8) out.push({ tone: 'warn', r: 5, t: 'Load boards are ' + Math.round(h) + ' h old', s: 'Last scan ' + md(dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate())) + '. Ask Grok Bot for a fresh pull.', go: 'tab:searches' });
      }
    }
    /* v105: anything an open action item already covers (DOT gaps, unpaid loads) shows once, on the Action items card */
    var AC = window.BlackRamActions, cov = AC && AC.covers ? AC.covers() : [];
    if (cov.length) out = out.filter(function (x) { return cov.indexOf(x.go) < 0; });
    if (A().isOffline && A().isOffline()) out.push({ tone: 'info', r: 7, t: 'Offline copy', s: 'Showing the books saved on this phone', go: 'tab:reports' });
    out.sort(function (a, b) { return a.r - b.r; });
    return out;
  }
  function parseStamp(s) {
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/);
    if (!m) return null;
    if (/Z$|[+-]\d{2}:?\d{2}$/.test(s)) { var d = new Date(s.replace(' ', 'T')); return isNaN(d) ? null : d; }
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  }

  /* v347: Action Items lives on its own tab. Today keeps a one-line jump. */
  function secActions() {
    var AC = window.BlackRamActions;
    var c = AC && AC.ready && AC.ready() ? AC.counts() : null;
    var open = c ? c.open : 0;
    var high = c ? c.high : 0;
    var label = !c ? 'Action Items' : (open ? (open + ' open' + (high ? ' | ' + high + ' high' : '')) : 'Nothing open');
    return '<section class="td-card td-ai-jump" aria-label="Action Items">' +
      '<button type="button" class="td-ai-jump-btn" data-td-go="actions" aria-label="Action Items, ' + esc(label) + '. Open the Action Items tab">' +
      '<span class="td-ai-jump-k">Action Items</span><span class="td-ai-jump-v">' + esc(label) + '</span></button></section>';
  }

  function secAlerts(f) {
    var list = alerts(f);
    var loading = !(window.BlackRamDot && window.BlackRamDot.ready && window.BlackRamDot.ready()) || !(window.BlackRamMaintenance && window.BlackRamMaintenance.ready && window.BlackRamMaintenance.ready());
    var bad = list.filter(function (x) { return x.tone === 'bad'; }).length;
    var shown = st.showAll ? list : list.slice(0, 5);
    /* v98: the next 2 tax deadlines always show, even when service and DOT items fill the top 5 */
    if (!st.showAll) list.forEach(function (x) { if (String(x.go).indexOf('tax:') === 0 && shown.indexOf(x) < 0) shown.push(x); });
    var rows = shown.map(function (x) {
      return '<div class="td-al td-al-' + x.tone + ' tl-tap tl-chev"' + tap('go', x.go, x.t + '. Open') + '><span class="td-dot" aria-hidden="true"></span><span class="td-al-m"><b>' + esc(ascii(x.t)) + '</b><small>' + esc(ascii(x.s)) + '</small></span></div>';
    }).join('');
    var more = list.length > 5 ? '<button type="button" class="td-more" data-td-all="1">' + (st.showAll ? 'Show top 5' : 'Show all ' + list.length) + '</button>' : '';
    var empty = loading ? '<p class="td-fine">Checking DOT and maintenance...</p>' : '<p class="td-ok">All clear. Nothing overdue, missing or waiting.</p>';
    return '<section class="td-card" id="td-alerts" aria-label="Needs attention"><div class="td-h-row"><h2 class="td-h">Needs attention</h2>' +
      (list.length ? pill(bad ? 'bad' : 'warn', String(list.length)) : '') + '</div>' + (list.length ? '<div class="td-als">' + rows + '</div>' + more : empty) + '</section>';
  }

  function chart(cur, prev, bills, dayNow) {
    var box = tdBox(340, 150);
    var W = box.w, H = box.h, L = 6, R = 6, TP = 14, B = 20;
    var vals = cur.pts.slice(0, dayNow).concat(prev ? prev.pts : []).concat([0, bills || 0]);
    var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals);
    if (mx === mn) mx = mn + 1;
    var span = mx - mn; mx += span * 0.08; mn -= span * 0.06;
    var dim = Math.max(cur.dim, prev ? prev.dim : 0);
    function x(i) { return L + (W - L - R) * (i / (dim - 1)); }
    function y(v) { return TP + (H - TP - B) * (1 - (v - mn) / (mx - mn)); }
    function path(pts, n) { return pts.slice(0, n).map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(''); }
    var cp = path(cur.pts, dayNow);
    var area = cp + 'L' + x(dayNow - 1).toFixed(1) + ' ' + y(Math.max(mn, 0)).toFixed(1) + 'L' + x(0).toFixed(1) + ' ' + y(Math.max(mn, 0)).toFixed(1) + 'Z';
    var svg = '<svg class="td-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Net kept by day this month vs last month and monthly bills">' +
      '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" class="td-zero"/><text x="' + (L + 2) + '" y="' + (y(0) - 4).toFixed(1) + '" class="td-lbl">$0</text>' +
      (bills ? '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(bills).toFixed(1) + '" y2="' + y(bills).toFixed(1) + '" class="td-bills"/><text x="' + (W - R) + '" y="' + (y(bills) - 4).toFixed(1) + '" text-anchor="end" class="td-lbl td-lbl-bills">Bills ' + money(bills) + '</text>' : '') +
      (prev ? '<path d="' + path(prev.pts, prev.dim) + '" class="td-prev"/>' : '') +
      '<path d="' + area + '" class="td-area"/><path d="' + cp + '" class="td-cur"/>' +
      '<circle cx="' + x(dayNow - 1).toFixed(1) + '" cy="' + y(cur.pts[dayNow - 1]).toFixed(1) + '" r="4" class="td-end"/>' +
      '<text x="' + L + '" y="' + (H - 5) + '" class="td-lbl">1</text><text x="' + (W - R) + '" y="' + (H - 5) + '" text-anchor="end" class="td-lbl">' + dim + '</text>' +
      '<text x="' + x(dayNow - 1).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" class="td-lbl td-lbl-now">' + dayNow + '</text></svg>';
    return svg;
  }

  function secMoney(f) {
    var ms = months(f);
    if (!ms.length) return '<section class="td-card"><h2 class="td-h">This month</h2><p class="td-fine">Books not loaded yet.</p></section>';
    var m = ms[ms.length - 1], prev = ms.length > 1 ? ms[ms.length - 2] : null;
    var fig = A().monthFigures ? A().monthFigures(m) : null;
    var model = window.BlackRamTargets && window.BlackRamTargets.model ? window.BlackRamTargets.model() : null;
    var BBm = window.BlackRamBottom, bills = model && isFinite(model.fixed) ? (BBm && BBm.billsFor ? BBm.billsFor(m, model.fixed) : model.fixed) : null;
    var p = m.month.split('-');
    var tIso = todayIso();
    var cur = netSeries(m);
    var dayNow = tIso.slice(0, 7) === m.month ? +tIso.slice(8, 10) : (m.as_of && m.as_of.slice(0, 7) === m.month ? +m.as_of.slice(8, 10) : cur.dim);
    var pv = prev ? netSeries(prev) : null;
    var unpaid = 0, unpaidN = 0;
    allLoads(f).forEach(function (e) { var l = resolved(e.load); if (l.pay_status === 'unpaid' && isFinite(Number(l.net_due))) { unpaid += Number(l.net_due); unpaidN++; } });
    var net = fig ? fig.net : cur.pts[dayNow - 1];
    var toGo = bills != null ? bills - net : null;
    var head = toGo == null ? '' : (toGo <= 0 ? '<span class="td-good">Past break-even</span>' : '<b class="num-yellow">' + money(toGo) + '</b> to break-even');
    var tiles = '<div class="td-kpis">' +
      kpi('Gross', fig ? money(fig.gross) : '-', (fig ? fig.loads.length : 0) + ' loads', 'gross') +
      econTile() +
      kpi('Waiting on pay', money(unpaid), unpaidN + (unpaidN === 1 ? ' load' : ' loads'), 'unpaid') + '</div>';
    return '<section class="td-card td-money" aria-label="This month"><div class="td-h-row"><h2 class="td-h">' + MON[+p[1] - 1] + ' net kept by day vs bills</h2><span class="td-h-sub">' + head + '</span></div>' +
      '<div class="tl-tap td-chart-wrap"' + tap('go', 'tab:kpis', 'Open Scoreboard break-even') + '>' + chart(cur, pv, bills, Math.max(1, Math.min(dayNow, cur.dim))) + '</div>' +
      '<div class="td-legend"><span><i class="lg-cur"></i>' + MON[+p[1] - 1] + '</span>' + (prev ? '<span><i class="lg-prev"></i>' + MON[+prev.month.slice(5, 7) - 1] + '</span>' : '') + (bills ? '<span><i class="lg-bills"></i>Monthly bills</span>' : '') + '</div>' +
      tiles + (window.BlackRamBills && window.BlackRamTargets && window.BlackRamTargets.bills ? window.BlackRamBills.todayStrip(window.BlackRamTargets.bills()) : '') + '</section>';
  }
  /* v193: the Net kept tile (a step inside the bottom-line card) gave way to the rate against break-even. */
  function econTile() {
    var E = window.BlackRamEcon, c = E && E.current ? E.current() : null;
    if (!c) return '';
    var d = c.d, below = d.rpmL < d.beRpm;
    return '<div class="td-kpi tl-tap tl-corner"' + tap('go', 'tab:kpis', 'Rate per loaded mile ' + d.rpmL.toFixed(2) + ' against break-even ' + d.beRpm.toFixed(2) + '. Open unit economics') + '><span>Rate vs break-even</span><b class="num-yellow">$' + d.rpmL.toFixed(2) + '</b><small>' + (below ? 'below' : 'above') + ' $' + d.beRpm.toFixed(2) + '/loaded mi</small></div>';
  }
  function kpi(label, big, sub, key) {
    return '<div class="td-kpi tl-tap tl-corner"' + tap('kpi', key, label + ' ' + big + '. Open the list') + '><span>' + esc(label) + '</span><b class="num-yellow">' + esc(big) + '</b><small>' + esc(sub) + '</small></div>';
  }

  function ring(pct, tone) {
    var R = 17, C = 2 * Math.PI * R, v = Math.max(0, Math.min(100, pct || 0));
    return '<svg class="td-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="' + R + '" class="td-ring-bg"/>' + (v > 0 ? '<circle cx="22" cy="22" r="' + R + '" class="td-ring-fg td-' + tone + '" stroke-dasharray="' + (C * v / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 22 22)"/>' : '') + '</svg>';
  }
  function secReady() {
    var D = window.BlackRamDot, M = window.BlackRamMaintenance;
    var dot = D && D.ready && D.ready() ? D.score() : null;
    var mrows = M && M.ready && M.ready() ? M.rows() : null;
    var checks = M && M.ready && M.ready() && M.checks ? M.checks() : [];
    var over = 0, soon = 0;
    (mrows || []).forEach(function (r) { if (r.status === 'over') over++; else if (r.status === 'soon') soon++; });
    var pre = checks.filter(function (c) { return /^pretrip/.test(c.key); });
    var pd = 0, pt = 0; pre.forEach(function (c) { pd += c.done; pt += c.total; });
    var dTone = dot ? (dot.pct >= 80 ? 'good' : (dot.pct >= 50 ? 'warn' : 'bad')) : 'muted';
    var mTone = mrows ? (over ? 'bad' : (soon ? 'warn' : 'good')) : 'muted';
    var pTone = pt ? (pd === pt ? 'good' : (pd ? 'warn' : 'muted')) : 'muted';
    function t(key, label, big, sub, tone, pct) {
      return '<div class="td-rd tl-tap"' + tap('go', key, label + ' ' + big + '. Open') + '>' + ring(pct, tone) + '<div><span>' + esc(label) + '</span><b class="num-yellow">' + esc(big) + '</b><small>' + esc(sub) + '</small></div></div>';
    }
    return '<section class="td-card" aria-label="Ready to roll"><h2 class="td-h">Ready to roll</h2><div class="td-rds">' +
      t('tab:dot', 'DOT ready', dot ? dot.pct + '%' : '...', dot ? (dot.c.gap || 0) + ' missing | ' + (dot.c.unk || 0) + ' unknown' : 'loading', dTone, dot ? dot.pct : 0) +
      t('tab:maint', 'Maintenance', mrows ? (over ? over + ' overdue' : (soon ? soon + ' due soon' : 'All OK')) : '...', mrows ? mrows.length + ' items tracked' : 'loading', mTone, mrows ? 100 * (mrows.length - over - soon) / Math.max(1, mrows.length) : 0) +
      t('pretrip', 'Pre-Trip', pt ? pd + '/' + pt : '...', pt ? 'checked today on this phone' : 'loading', pTone, pt ? 100 * pd / pt : 0) +
      '</div></section>';
  }


  /* ---------- booking scoreboard (v151) ---------- */
  var BE_WK = 2.3;                       /* loads per week to break even on Totni (MC rating plan, 11/27) */
  var TALLY_KEY = 'blackram_bk_tally_v1';
  var DAY = 86400000;
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addIso(iso, n) { var d = new Date(utc(iso) + n * DAY); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function mondayOf(iso) { var dow = new Date(utc(iso)).getUTCDay(); return addIso(iso, -((dow + 6) % 7)); }
  function bookStats(f) {
    var tIso = todayIso(), cur = mondayOf(tIso), counts = {}, first = null;
    allLoads(f).forEach(function (e) {
      var l = resolved(e.load);
      if (l.status !== 'delivered' && l.status !== 'in_transit' && l.status !== 'booked' && l.status !== 'waiting_pu_time' && l.status !== 'en_route_pu' && l.status !== 'picked_up') return;
      var d = String(l.date || '').slice(0, 10);
      if (d.length !== 10) return;
      var w = mondayOf(d);
      counts[w] = (counts[w] || 0) + 1;
      if (!first || w < first) first = w;
    });
    var start = addIso(cur, -49);
    if (first && first > start) start = first;
    var weeks = [], w = start;
    while (w <= cur) { weeks.push({ w: w, n: counts[w] || 0, cur: w === cur }); w = addIso(w, 7); }
    var done = [];
    for (var i = weeks.length - 2; i >= 0 && done.length < 4; i--) done.unshift(weeks[i]);
    var avg = done.length ? done.reduce(function (a, x) { return a + x.n; }, 0) / done.length : null;
    return { weeks: weeks, thisWeek: weeks.length ? weeks[weeks.length - 1].n : 0, avg: avg, avgN: done.length };
  }
  function tallyGet() { try { var a = JSON.parse(localStorage.getItem(TALLY_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function tallyPut(a) { try { localStorage.setItem(TALLY_KEY, JSON.stringify(a.slice(-400))); } catch (e) { /* private mode */ } }
  function tallyLog(k) {
    var D = window.BlackRamDials;
    if (D && D.manual) { D.manual(k); return; }
    var a = tallyGet();
    if (k === 'undo') a.pop(); else a.push({ t: Date.now(), k: k });
    tallyPut(a);
  }
  function tallyCounts() {
    var from = Date.now() - 28 * DAY, c = { called: 0, booked: 0, no: 0 };
    tallyGet().forEach(function (x) { if (x && x.t >= from && c[x.k] != null) c[x.k]++; });
    c.all = c.called + c.booked + c.no;
    return c;
  }
  function bookChart(s) {
    var box = tdBox(340, 150);
    var W = box.w, H = box.h, L = 22, R = 8, TP = 14, B = 22, n = s.weeks.length;
    var mx = Math.max(3, BE_WK + 0.7); s.weeks.forEach(function (x) { if (x.n > mx) mx = x.n; });
    mx = Math.ceil(mx + 0.4);
    function y(v) { return TP + (H - TP - B) * (1 - v / mx); }
    var slot = (W - L - R) / Math.max(n, 1), bw = Math.min(30, slot * 0.62);
    var grid = '';
    for (var g = 0; g <= mx; g++) grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g).toFixed(1) + '" y2="' + y(g).toFixed(1) + '" class="td-bk-grid"/><text x="' + (L - 5) + '" y="' + (y(g) + 3.5).toFixed(1) + '" text-anchor="end" class="td-lbl">' + g + '</text>';
    var bars = s.weeks.map(function (x, i) {
      var cx = L + slot * (i + 0.5), top = y(x.n), h = Math.max(0, y(0) - top);
      var p = x.w.split('-');
      return (x.n ? '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" class="' + (x.cur ? 'td-bk-bar cur' : 'td-bk-bar') + '"/>' : '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (y(0) - 2).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="2" class="td-bk-zero"/>') +
        '<text x="' + cx.toFixed(1) + '" y="' + (top - 4).toFixed(1) + '" text-anchor="middle" class="td-bk-val">' + x.n + '</text>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="td-lbl' + (x.cur ? ' td-lbl-now' : '') + '">' + (+p[1]) + '/' + (+p[2]) + '</text>';
    }).join('');
    var be = '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(BE_WK).toFixed(1) + '" y2="' + y(BE_WK).toFixed(1) + '" class="td-bills"/><text x="' + (W - R) + '" y="' + (y(BE_WK) - 4).toFixed(1) + '" text-anchor="end" class="td-lbl td-lbl-bills">Break-even ' + BE_WK + '/wk</text>';
    return '<svg class="td-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Loads booked per week, last ' + n + ' weeks, against the break-even of ' + BE_WK + ' loads per week">' + grid + bars + be + '</svg>';
  }
  function secBook(f) {
    var s = bookStats(f), c = tallyCounts();
    var tone = s.thisWeek >= BE_WK ? 'good' : (s.thisWeek >= 1 ? 'warn' : 'bad');
    var avgTxt = s.avg == null ? '-' : s.avg.toFixed(1);
    var D = window.BlackRamDials;
    var sm = D && D.summary ? D.summary() : null;
    var hit = sm ? sm.hit : (c.all ? Math.round(100 * c.booked / c.all) + '%' : '-');
    var tiles = '<div class="td-bk-kpis">' +
      '<span><b class="' + (s.thisWeek >= BE_WK ? 'td-good' : 'num-yellow') + '">' + s.thisWeek + '</b>this week</span>' +
      '<span><b>' + avgTxt + '</b>' + (s.avgN ? s.avgN + '-wk avg' : '4-wk avg') + '</span>' +
      '<span><b>' + hit + '</b>hit rate</span></div>';
    var hitLine = sm ? sm.line : (c.all ? c.booked + ' booked of ' + c.all + ' broker contacts, last 4 weeks.' : 'No broker contacts logged yet.');
    var canUndo = sm ? sm.count : tallyGet().length;
    var btns = '<div class="td-bk-btns" role="group" aria-label="Edit the last dial">' +
      '<button type="button" class="td-btn gold" data-td-book="booked">Booked</button>' +
      '<button type="button" class="td-btn" data-td-book="called">Called</button>' +
      '<button type="button" class="td-btn" data-td-book="no">No</button>' +
      '<button type="button" class="td-bk-undo" data-td-book="undo"' + (canUndo ? '' : ' disabled') + '>Undo</button></div>';
    return '<section class="td-card td-bk" aria-label="Booking scoreboard"><div class="td-h-row"><h2 class="td-h">Booking scoreboard</h2>' + pill(tone, s.thisWeek + ' of ' + BE_WK + ' this week') + '</div>' +
      '<div class="td-chart-wrap">' + bookChart(s) + '</div>' + tiles +
      '<p class="td-fine"><b>' + esc(hitLine) + '</b> A call button logs the dial. These buttons edit the last one.</p>' + btns +
      '<p class="td-fine">Loads = ledger loads booked, in transit or delivered, by ledger date (weeks Mon-Sun). Break-even ' + BE_WK + ' a week. Avg = last full weeks.</p></section>';
  }

  function secBoards() {
    var S = A().getScored ? A().getScored() : null;
    if (!S || !S.loads) return '<section class="td-card"><h2 class="td-h">Best on the boards</h2><p class="td-fine">Loading the last scan...</p></section>';
    var good = S.loads.filter(function (l) { return l.verdict === 'TAKE' || l.verdict === 'MAYBE'; })
      .sort(function (a, b) { return (a.verdict === b.verdict ? 0 : (a.verdict === 'TAKE' ? -1 : 1)) || ((Number(b.net_est) || 0) - (Number(a.net_est) || 0)); });
    var combos = (S.combos || []).filter(function (c) { return c.verdict === 'TAKE'; }).length;
    var stamp = S.scanned_at || S.as_of, dt = stamp ? parseStamp(String(stamp)) : null;
    var when = dt ? ((dt.getHours() % 12) || 12) + ':' + pad(dt.getMinutes()) + (dt.getHours() >= 12 ? ' PM' : ' AM') + ' ' + md(dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate())) : 'time not on file';
    var rows = good.slice(0, 3).map(function (l) {
      var tone = l.verdict === 'TAKE' ? 'good' : 'warn';
      var W = window.BlackRamWx;
      var low = l.drop_low_f;
      var cold = low != null && isFinite(Number(low)) && Number(low) <= 45;
      var wx = (W && W.iconHtml) ? W.iconHtml(W.kindForDrop ? W.kindForDrop(l) : '', { night: true, cold: cold }) : '';
      var wxBit = wx ? '<span class="td-bd-wx">' + wx + (low != null && isFinite(Number(low)) ? '<span>' + Math.round(Number(low)) + ' F</span>' : '') + '</span>' : '';
      return '<div class="td-bd tl-tap tl-chev"' + tap('go', 'tab:searches', l.verdict + ' ' + ascii(l.origin) + ' to ' + ascii(l.destination) + '. Open Load Boards') + '>' + pill(tone, l.verdict) +
        '<span class="td-bd-m"><b>' + esc(ascii(l.origin)) + ' to ' + esc(ascii(l.destination)) + '</b><small>' + wxBit + (l.posted_rate ? money(Number(l.posted_rate)) + ' posted | ' : '') + (l.total_mi ? n0(l.total_mi) + ' mi total' : 'miles not on file') + '</small></span>' +
        '<span class="td-bd-v"><b class="num-yellow">' + (l.net_est != null ? money(Number(l.net_est)) : '-') + '</b><small>net EST</small></span></div>';
    }).join('');
    var sub = S.loads.length + ' checked' + (combos ? ' | ' + combos + ' TAKE combos' : '') + ' | ' + when;
    return '<section class="td-card" aria-label="Best on the boards"><div class="td-h-row"><h2 class="td-h">Best on the boards</h2><span class="td-h-sub">' + esc(sub) + '</span></div>' +
      (rows ? '<div class="td-bds">' + rows + '</div>' : '<p class="td-fine">No TAKE or MAYBE loads in the last scan.</p>') +
      '<button type="button" class="td-more" data-td-go="searches">Open Load Boards</button></section>';
  }

  var QUICK = [
    ['check', 'Rate Check', '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11h2M13.5 11h2M8.5 14.5h2M13.5 14.5h2M8.5 18h2M13.5 18h2"/>'],
    ['searches', 'Load Boards', '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18.5" cy="17.5" r="2.5"/>'],
    ['bills', 'Bills', '<path d="M4 4v16h16"/><rect x="6.5" y="6" width="3" height="11" rx="1"/><rect x="11" y="9" width="3" height="5" rx="1"/><rect x="15.5" y="12" width="3" height="5" rx="1"/>'],
    ['fuel', 'Fuel', '<path d="M7 4h8v12a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3V4z"/><path d="M8 4V3h6v1M9.5 8h5"/><path d="M15 8.5h2.2a1.8 1.8 0 0 1 1.8 1.8V16"/><circle cx="19" cy="16.5" r="1.6"/>'],
    ['team', 'Team', '<circle cx="8" cy="8.2" r="3"/><circle cx="16" cy="8.2" r="3"/><path d="M3.2 19a5.2 5.2 0 0 1 9.6 0M11.2 19a5.2 5.2 0 0 1 9.6 0"/>'],
    ['pretrip', 'Pre-Trip', '<path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M8.5 13.2l2.6 2.6 4.4-4.8"/>'],
    ['maint', 'Log Service', '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L4 16.7 7.3 20l5.3-5.3a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'],
    ['stops', 'Truck Stops', '<path d="M12 21s-6.5-6.2-6.5-11A6.5 6.5 0 0 1 18.5 10c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'],
    ['dot', 'DOT Check', '<path d="M12 3l7 2.6v5.6c0 4.4-2.9 8-7 9.8-4.1-1.8-7-5.4-7-9.8V5.6z"/><path d="M9 12l2.2 2.2L15.5 10"/>'],
    ['rentals', 'Rentals', '<path d="M3 16V8h10v8M13 11h5l3 3v2H3"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M16 7h5v4"/>'],
    ['callsheet', 'Call Sheet', '<path d="M6.6 3.5h2.6l1.4 4-1.9 1.3a11 11 0 0 0 6.5 6.5l1.3-1.9 4 1.4v2.6A2.1 2.1 0 0 1 18.3 20 15.8 15.8 0 0 1 4 5.7a2.1 2.1 0 0 1 2.6-2.2z"/>'],
    ['crm', 'JAX CRM', '<circle cx="8" cy="8.5" r="3"/><path d="M3.5 18a4.5 4.5 0 0 1 9 0"/><rect x="13.2" y="5.5" width="7.3" height="13" rx="1.5"/><path d="M15 9h3.6M15 12h3.6M15 15h2.4"/>'],
    ['search', 'Search', '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'],
    ['website', 'Website', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>'],
    ['share-website', 'Share website', '<circle cx="18" cy="5" r="2.4"/><circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="19" r="2.4"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>']
  ];
  var WEBSITE_URL = 'https://black-ram-logistics.apps.grok.bot';
  /* v180: how fresh each data source is, one row of 44 px chips. Green = fresh, amber = getting old, red = stale.
     Only ages show here, never balances. Bank age comes from the PIN session copy when this tab has one. */
  function ageTxt(h) { return h < 1 ? 'now' : (h < 48 ? Math.round(h) + ' h' : Math.round(h / 24) + ' d'); }
  function secFresh(f) {
    var chips = [];
    var ms = months(f), last = ms.length ? ms[ms.length - 1] : null;
    var BB = window.BlackRamBottom, le = last && BB && BB.lastEntry ? BB.lastEntry(last) : (last && last.as_of) || '';
    if (le) {
      var bd = parseStamp(le + ' 23:59');
      var h = bd ? (Date.now() - bd.getTime()) / 3600000 : null;
      if (h != null) chips.push({ k: 'Last entry', v: md(le), tone: h <= 60 ? 'ok' : (h <= 120 ? 'warn' : 'bad'), go: 'reports' });
    }
    var S = A().getScored ? A().getScored() : null, stamp = S && (S.scanned_at || S.as_of), sd = stamp ? parseStamp(String(stamp)) : null;
    if (sd) { var hs = (Date.now() - sd.getTime()) / 3600000; chips.push({ k: 'Boards', v: ageTxt(Math.max(0, hs)) + ' old', tone: hs <= 8 ? 'ok' : (hs <= 36 ? 'warn' : 'bad'), go: 'searches' }); }
    var bank = null;
    try { var fs = JSON.parse(sessionStorage.getItem('blackram_fin_session_v1') || 'null'); bank = (window.BlackRamApp && window.BlackRamApp.bankAsOf) ? window.BlackRamApp.bankAsOf(fs) : (fs && ((fs.account && (fs.account.verified_at || fs.account.as_of || fs.account.plaid_last_successful_update)) || fs.bank_verified_at || fs.bank_as_of || (fs.bv_refresh && fs.bv_refresh.verified_ct))); } catch (e) { bank = null; }
    var bt = bank && window.BlackRamApp && window.BlackRamApp.parseBankTime ? window.BlackRamApp.parseBankTime(bank) : (bank ? Date.parse(bank) : NaN);
    if (bt == null) bt = NaN;
    if (!isNaN(bt)) { var hb = (Date.now() - bt) / 3600000; chips.push({ k: 'Bank', v: ageTxt(Math.max(0, hb)) + ' old', tone: hb <= 24 ? 'ok' : (hb <= 48 ? 'warn' : 'bad'), go: 'fin' }); }
    else chips.push({ k: 'Bank', v: 'PIN to check', tone: 'idle', go: 'fin' });
    return '<div class="td-fresh" role="group" aria-label="How fresh the data is">' + chips.map(function (c) {
      return '<button type="button" class="td-fr td-fr-' + c.tone + '" data-td-q="' + c.go + '" aria-label="' + esc(c.k + ' ' + c.v + '. Open') + '"><i aria-hidden="true"></i><span>' + esc(c.k) + '</span><b>' + esc(c.v) + '</b></button>';
    }).join('') + '</div>';
  }

  /* Delivered = paid or past delivery time, cancelled excluded (same rule as withResolvedStatus). */
  function deliveredEntries(f) {
    return allLoads(f).filter(function (e) {
      var l = resolved(e.load);
      var stt = String(l.status || '');
      if (stt.indexOf('cancel') === 0) return false;
      return stt === 'delivered';
    });
  }

  /* Shortcut tile: public count only. Opens the Delivered loads view (Gallery). */
  function secDelivered(f) {
    var n = deliveredEntries(f).length;
    var G = window.BlackRamGallery;
    if (!n && G && G.ready && G.ready() && G.count) n = G.count();
    if (!n && G && G.load) { try { G.load(); } catch (e) { /* ignore */ } }
    return '<section class="td-deliv" aria-label="Delivered loads">' +
      '<button type="button" class="td-deliv-btn" data-td-go="gallery" aria-label="Delivered loads, ' + n + '. Open">' +
      '<span>Delivered loads</span><b>' + n + '</b></button></section>';
  }

  /* Delivered loads. Expected payout is net due, or the rate after the fee. */
  function expectNet(l, pct) {
    if (l.net_due != null && l.net_due !== '' && isFinite(Number(l.net_due))) return Number(l.net_due);
    var gross = Number(l.gross);
    var p = isFinite(Number(pct)) ? Number(pct) : 13;
    return isFinite(gross) ? Math.round(gross * (1 - p / 100) * 100) / 100 : null;
  }
  function routeOf(l) {
    var a = city(l.pickup_place || '');
    var b = city(l.drop_place || '');
    if (a && b && a !== b) return a + ' to ' + b;
    var lane = ascii(l.lane || '');
    if (lane) return lane.replace(/\s*\u2192\s*/g, ' to ');
    return ascii(l.desc || 'Load');
  }
  function payStamp(l) {
    var keys = ['paid_date', 'received_date', 'payout_date'];
    var i, v;
    for (i = 0; i < keys.length; i++) {
      v = String(l[keys[i]] || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    }
    var note = String(l.pay_note || '');
    var iso = note.match(/20\d{2}-\d{2}-\d{2}/g);
    if (iso && iso.length) return iso[iso.length - 1];
    var year = String(l.date || l.delivery_date || '2026').slice(0, 4);
    var mds = note.match(/\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g);
    if (mds && mds.length) {
      var p = mds[mds.length - 1].split('/');
      var y = p[2] ? (p[2].length === 2 ? '20' + p[2] : p[2]) : year;
      return y + '-' + ('0' + p[0]).slice(-2) + '-' + ('0' + p[1]).slice(-2);
    }
    return String(l.delivered_date || l.delivery_date || l.date || '').slice(0, 10);
  }
  function depositLine(l) {
    var note = ascii(l.pay_note || '').replace(/\s+/g, ' ').trim();
    var extra = '';
    try {
      var fin = JSON.parse(sessionStorage.getItem('blackram_fin_session_v1') || 'null');
      var bag = fin && fin.load_costs && fin.load_costs.pay && fin.load_costs.pay.loads;
      var id = String(l.load_no || l.load_id || '');
      var pay = bag && (bag[id] || (l.load_id ? bag[String(l.load_id)] : null));
      if (pay) {
        var bits = [];
        if (pay.date) bits.push('Deposited ' + md(String(pay.date).slice(0, 10)));
        if (pay.deposited != null && isFinite(Number(pay.deposited))) bits.push(money2(Number(pay.deposited)));
        if (pay.via) bits.push(ascii(pay.via));
        extra = bits.filter(Boolean).join(' | ');
      }
    } catch (e) { extra = ''; }
    var line = extra || note;
    if (line.length > 120) line = line.slice(0, 117) + '...';
    return line;
  }
  function loadRowBase(l, pct) {
    var dd = String(l.delivered_date || l.delivery_date || l.date || '').slice(0, 10);
    return {
      no: String(l.load_no || ''),
      route: routeOf(l),
      broker: ascii(l.broker || ''),
      dd: dd,
      age: dd ? Math.max(0, daysBetween(dd, todayIso())) : null,
      expected: expectNet(l, pct),
      paid: (l.net_received != null && l.net_received !== '' && isFinite(Number(l.net_received))) ? Number(l.net_received) : null,
      paidOn: payStamp(l),
      deposit: depositLine(l),
      eld: (function () {
        var n = Number(l.eld_fee_withheld);
        if (isFinite(n) && n > 0) return n;
        var due = expectNet(l, pct), got = (l.net_received != null && l.net_received !== '' && isFinite(Number(l.net_received))) ? Number(l.net_received) : null;
        if (got != null && got > 0 && isFinite(due) && due - got > 0.004) return Math.round((due - got) * 100) / 100;
        return null;
      })(),
      eldEst: !!l.eld_fee_est
    };
  }
  function unpaidRows(f) {
    var rows = [];
    allLoads(f).forEach(function (e) {
      var l = resolved(e.load);
      if (l.status !== 'delivered' || l.pay_status !== 'unpaid') return;
      if (window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(l)) return;
      rows.push(loadRowBase(l, e.pct));
    });
    rows.sort(function (a, b) { return a.dd < b.dd ? 1 : (a.dd > b.dd ? -1 : 0); });
    return rows;
  }
  function pinDueRows() {
    var d = (window.BlackRamApp && window.BlackRamApp.financePayload) ? window.BlackRamApp.financePayload() : finSession();
    if (!d || !Array.isArray(d.income)) return null;
    var pinOn = false;
    try { pinOn = !!(localStorage.getItem('blackram_relay_pin_v1') || '').trim(); } catch (e) { pinOn = false; }
    if (!pinOn) return null;
    var rows = [];
    var pending = (window.BlackRamApp && window.BlackRamApp.loadIncomePending) ? window.BlackRamApp.loadIncomePending(d) : d.income.filter(function (i) {
      var s = String((i && i.status) || '').toLowerCase();
      return i && s !== 'received' && s !== 'paid' && !(window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(i));
    });
    pending.forEach(function (i) {
      var dd = String(i.delivered || '').slice(0, 10);
      rows.push({
        no: String(i.id || i.load || ''),
        route: ascii(i.payer || 'Load'),
        broker: ascii(i.payer || 'Broker'),
        dd: dd,
        age: dd ? Math.max(0, daysBetween(dd, todayIso())) : null,
        expected: Number(i.amount),
        paid: null,
        paidOn: '',
        deposit: '',
        eld: null,
        eldEst: false
      });
    });
    rows.sort(function (a, b) { return a.dd < b.dd ? 1 : (a.dd > b.dd ? -1 : 0); });
    return rows;
  }
  function dueRows(f) {
    var pinRows = pinDueRows();
    return pinRows || unpaidRows(f);
  }
  function paidRows(f) {
    var rows = [];
    allLoads(f).forEach(function (e) {
      var l = resolved(e.load);
      var pay = String(l.pay_status || '');
      if (pay !== 'paid' && pay !== 'paid_short') return;
      if (l.status === 'cancelled') return;
      rows.push(loadRowBase(l, e.pct));
    });
    rows.sort(function (a, b) { return a.paidOn < b.paidOn ? 1 : (a.paidOn > b.paidOn ? -1 : 0); });
    return rows;
  }
  function dueRow(r) {
    var when = r.dd ? md(r.dd) : '';
    if (r.age != null) when += (when ? ' | ' : '') + r.age + 'd';
    var meta = [r.broker, when].filter(Boolean).join(' | ');
    return '<button type="button" class="pay-row pay-row-due" data-td-inpay="' + esc(r.no) + '" aria-label="' + esc('Load ' + r.no + ', ' + r.route + ', not paid, expected ' + money2(r.expected)) + '">' +
      '<span class="pay-top"><b>' + esc(r.no || 'Load') + '</b><span class="brm-pill brm-pill-unpaid">Not paid</span></span>' +
      '<span class="pay-route">' + esc(r.route) + '</span>' +
      (meta ? '<span class="pay-meta">' + esc(meta) + '</span>' : '') +
      '<span class="pay-amts"><span>Expected <b class="brm-amt">' + money2(r.expected) + '</b></span></span></button>';
  }
  function paidRow(r) {
    var pill = 'Paid';
    var meta = [r.broker, r.paidOn ? md(r.paidOn) : ''].filter(Boolean).join(' | ');
    return '<button type="button" class="pay-row pay-row-paid" data-td-inpay="' + esc(r.no) + '" aria-label="' + esc('Load ' + r.no + ', ' + r.route + ', Paid, expected ' + money2(r.expected) + ', paid ' + money2(r.paid)) + '">' +
      '<span class="pay-top"><b>' + esc(r.no || 'Load') + '</b><span class="brm-pill brm-pill-paid">' + pill + '</span></span>' +
      '<span class="pay-route">' + esc(r.route) + '</span>' +
      (meta ? '<span class="pay-meta">' + esc(meta) + '</span>' : '') +
      '<span class="pay-amts"><span>Expected <b class="brm-amt">' + money2(r.expected) + '</b></span><span>Paid <b class="brm-amt">' + money2(r.paid) + '</b></span></span>' +
      (r.eld != null ? '<span class="pay-dep">ELD fee: ' + money2(r.eld) + (r.eldEst ? ' EST' : '') + '</span>' : '') +
      (r.deposit ? '<span class="pay-dep">' + esc(r.deposit) + '</span>' : '') +
      '</button>';
  }
  function payList(rows, rowFn, empty) {
    if (!rows.length) return '<p class="td-fine">' + empty + '</p>';
    var shown = rows.slice(0, 4).map(rowFn).join('');
    var rest = rows.slice(4);
    var more = rest.length ? '<details class="td-fold" open><summary>Show ' + rest.length + ' more</summary><div class="pay-list">' + rest.map(rowFn).join('') + '</div></details>' : '';
    return '<div class="pay-list">' + shown + '</div>' + more;
  }
  function claimRows() {
    var d = (window.BlackRamApp && window.BlackRamApp.financePayload) ? window.BlackRamApp.financePayload() : finSession();
    if (window.BlackRamApp && window.BlackRamApp.claimReceivables) return window.BlackRamApp.claimReceivables(d) || [];
    return [];
  }
  function claimBoardHtml() {
    var claims = claimRows();
    if (!claims.length) return '';
    var tot = 0;
    claims.forEach(function (c) { if (c.amount != null) tot += c.amount; });
    var rows = claims.map(function (c) {
      return '<div class="pay-row pay-row-ar"><span class="pay-top"><b>' + esc(c.label) + '</b></span>' +
        '<span class="pay-meta">Expected around ' + esc(md(c.expected || '2027-01-20')) + ', 2027</span>' +
        '<span class="pay-amts"><span>Check <b class="brm-amt">' + money2(c.amount) + '</b></span></span></div>';
    }).join('');
    return '<div class="pay-col pay-ar" id="fin-ar-claim"><div class="td-h-row"><h2 class="td-h">Accounts receivable</h2><span>' + money2(tot) + '</span></div>' + rows + '</div>';
  }
  function secIncoming(f) {
    var due = dueRows(f);
    var paid = paidRows(f);
    var owed = 0;
    due.forEach(function (r) { if (r.expected != null) owed += r.expected; });
    var dueHead = '<div class="td-h-row"><h2 class="td-h">Loads due</h2><span>' + (due.length ? money2(owed) : '$0.00') + '</span></div>';
    var paidHead = '<div class="td-h-row"><h2 class="td-h">Latest payments</h2><span>' + paid.length + '</span></div>';
    return '<section class="td-card pay-board" id="fin-incoming" aria-label="Loads due and latest payments">' +
      '<div class="pay-col pay-due">' + dueHead + payList(due, dueRow, 'No delivered loads are waiting on pay.') + '</div>' +
      '<div class="pay-col pay-paid">' + paidHead + payList(paid, paidRow, 'No paid loads on the ledger yet.') + '</div>' +
      claimBoardHtml() +
      '</section>';
  }
  function homeLine(r, kind) {
    var amt = kind === 'due' ? r.expected : r.paid;
    var when = kind === 'due' ? (r.dd ? md(r.dd) : '') : (r.paidOn ? md(r.paidOn) : '');
    var meta = [r.route, r.broker, when].filter(Boolean).join(' | ');
    return '<button type="button" class="home-line" data-td-inpay="' + esc(r.no) + '" aria-label="' + esc((r.no || 'Load') + ', ' + r.route + ', ' + money2(amt)) + '">' +
      '<span class="home-line-m"><b>' + esc(r.no || 'Load') + '</b><small>' + esc(meta) + '</small></span>' +
      '<b class="brm-amt">' + money2(amt) + '</b></button>';
  }
  function secHome(f) {
    var due = dueRows(f);
    var paid = paidRows(f).slice(0, 3);
    var bills = upcomingBills().slice(0, 5);
    var owed = 0;
    due.forEach(function (r) { if (r.expected != null) owed += r.expected; });
    var pinOn = false;
    try { pinOn = !!(localStorage.getItem('blackram_relay_pin_v1') || sessionStorage.getItem('blackram_fin_session_v1')); } catch (e) { pinOn = false; }
    var dueBody = due.length ? due.slice(0, 4).map(function (r) { return homeLine(r, 'due'); }).join('') : '<p class="td-fine">All delivered loads are paid.</p>';
    var paidBody = paid.length ? paid.map(function (r) { return homeLine(r, 'paid'); }).join('') : '<p class="td-fine">No paid loads yet.</p>';
    var billBody = bills.length ? bills.map(function (b) {
      return '<button type="button" class="home-line" data-td-q="bills" aria-label="' + esc(b.name + ', due ' + md(b.date) + ', ' + money2(b.amount)) + '">' +
        '<span class="home-line-m"><b>' + esc(ascii(b.name)) + '</b><small>' + esc((b.overdue ? 'Overdue ' : 'Due ') + md(b.date)) + '</small></span>' +
        '<b class="brm-amt">' + money2(b.amount) + '</b></button>';
    }).join('') : '<p class="td-fine">' + (pinOn ? 'No bills due in the next 7 days.' : 'Unlock with the app PIN.') + '</p>';
    function col(title, extra, body, tone) {
      return '<div class="home-col home-col-' + tone + '"><div class="td-h-row"><h2 class="td-h">' + title + '</h2>' + (extra ? '<span>' + extra + '</span>' : '') + '</div><div class="home-list">' + body + '</div></div>';
    }
    var claims = claimRows();
    var claimTot = 0;
    claims.forEach(function (c) { if (c.amount != null) claimTot += c.amount; });
    var claimBody = claims.length ? claims.map(function (c) {
      return '<div class="home-line home-line-ar"><span class="home-line-m"><b>' + esc(c.label) + '</b><small>Expected around ' + esc(md(c.expected || '2027-01-20')) + ', 2027</small></span><b class="brm-amt">' + money2(c.amount) + '</b></div>';
    }).join('') : '';
    return '<section class="td-card home-money" aria-label="Latest paid loads, loads due, and bills soon">' +
      col('Loads due', due.length ? money2(owed) : '', dueBody, 'due') +
      col('Latest paid', '', paidBody, 'paid') +
      col('Bills soon', '', billBody, 'bills') +
      (claimBody ? col('Accounts receivable', money2(claimTot), claimBody, 'ar') : '') +
      '</section>';
  }
  function nextBill() {
    var items = upcomingBills();
    if (!items.length) return null;
    return items[0];
  }
  function secStrip(f) {
    var BW = window.BlackRamBillWaterfall, BL = window.BlackRamBills;
    if (BL && BL.ensure && (!BL.has || !BL.has())) { try { BL.ensure(null); } catch (e) { /* ignore */ } }
    var R = null;
    if (BW && BW.runway) { try { R = BW.runway(); } catch (e) { R = null; } }
    var availN = bankAvailable();
    var bankBig = (availN != null) ? money2(availN) : ((R && R.start != null && isFinite(R.start)) ? money2(R.start) : 'PIN');
    var bankUnlocked = availN != null || !!(R && R.start != null);
    var acc = bankUnlocked ? bankAccuracy() : null;
    var bankSub = bankUnlocked ? ((acc && acc.caption) || 'Bluevine') : 'Open Finance';
    var afterNote = bankUnlocked ? bankAfterAchNote() : '';
    var rows = dueRows(f), owed = 0;
    rows.forEach(function (r) { if (r.expected != null) owed += r.expected; });
    var bill = nextBill();
    var billBig, billSub, billGo;
    if (bill) { billBig = money2(bill.amount); billSub = (bill.overdue ? 'Overdue ' : 'Due ') + (md(bill.date) || ''); billGo = 'bills'; }
    else if (!(BL && BL.has && BL.has()) && !R) { billBig = 'PIN'; billSub = 'Open Bills'; billGo = 'bills'; }
    else { billBig = '$0.00'; billSub = 'None this week'; billGo = 'bills'; }
    function cell(label, big, sub, go) {
      return '<button type="button" data-td-q="' + go + '" aria-label="' + esc(label + ' ' + big + '. Open') + '"><span>' + esc(label) + '</span><b class="brm-amt">' + big + '</b><small>' + esc(sub) + '</small></button>';
    }
    var bvLogo = (A().bluevineLogoHtml) ? A().bluevineLogoHtml('fin-bv-logo-sm') : '';
    var bankSubHtml = bankUnlocked ? '' : '<small>' + esc(bankSub) + '</small>';
    var afterHtml = bankUnlocked ? bankAfterAchHtml() : '';
    var reconHtml = (bankUnlocked && A().reconnectHtml) ? A().reconnectHtml(finSession(), 'fin-bv-reconnect-sm') : '';
    var bankAria = 'Bluevine ' + bankBig + (afterNote ? '. ' + afterNote : '') + (bankSub ? '. ' + bankSub : '') + '. Open balance and transactions';
    var bankCell = '<div class="td-strip-bank">' + bvLogo +
      '<button type="button" data-td-q="bluevine" aria-label="' + esc(bankAria) + '">' + (bvLogo ? '' : '<span>Bluevine</span>') + '<b class="brm-amt">' + bankBig + '</b>' + afterHtml + bankSubHtml + '</button>' + reconHtml + '</div>';
    var verifiedLine = bankUnlocked ? '<div class="td-bank-verified">' + bankAccuracyHtml() + '</div>' : '';
    return '<section class="td-strip" aria-label="Now">' +
      bankCell +
      cell('Loads due', rows.length ? money2(owed) : '$0.00', rows.length + (rows.length === 1 ? ' load' : ' loads'), 'incoming') +
      (function () {
        var claims = claimRows();
        if (!claims.length) return '';
        var tot = 0;
        claims.forEach(function (c) { if (c.amount != null) tot += c.amount; });
        return cell('Accounts receivable', money2(tot), claims[0].label, 'fin');
      })() +
      cell('Next bill', billBig, billSub, billGo) +
      '</section>' + verifiedLine;
  }

  function secMessages(f) {
    var M = window.BlackRamMessages;
    if (M && M.load && !(M.ready && M.ready())) M.load();
    var extra = billsThisWeek().map(function (b) {
      return {
        id: 'bill-' + b.date + '-' + b.name,
        label: 'Bill',
        text: ascii(b.name) + (b.overdue ? ' is overdue' : ' is due') + ' ' + md(b.date) + '.',
        date: b.date,
        kind: 'bill',
        go: 'tab:bills'
      };
    });
    var list = M && M.items ? M.items(f, extra) : [];
    if (!list.length) {
      return '<section class="td-card td-msg" id="td-messages" aria-label="Message center"><h2 class="td-h">Message center</h2><p class="td-fine">' +
        (M && M.ready && M.ready() ? 'Nothing due right now.' : 'Loading...') + '</p></section>';
    }
    function row(x) {
      var payTag = x.tag === 'Not paid';
      var side = (x.amount || x.when)
        ? '<span class="td-mc-side">' +
            (x.amount ? '<span class="brm-amt">' + esc(x.amount) + '</span>' : '') +
            (x.when ? '<span class="td-mc-when">' + esc(x.when) + '</span>' : '') +
          '</span>'
        : '';
      return '<button type="button" class="td-mc td-mc-' + x.tone + '" data-mc-go="' + esc(x.go) + '">' +
        '<span class="' + (payTag ? 'brm-pill brm-pill-unpaid' : 'td-mc-tag') + '">' + esc(x.tag) + '</span>' +
        '<span class="td-mc-m"><b>' + esc(ascii(x.label || x.tag)) + '</b></span>' +
        side +
        '</button>';
    }
    var head = list.slice(0, 3).map(row).join('');
    var rest = list.slice(3);
    var more = rest.length ? '<details class="td-fold" open><summary>Show ' + rest.length + ' more</summary><div class="td-mcs">' + rest.map(row).join('') + '</div></details>' : '';
    return '<section class="td-card td-msg" id="td-messages" aria-label="Message center"><div class="td-h-row"><h2 class="td-h">Message center</h2></div><div class="td-mcs">' + head + '</div>' + more + '</section>';
  }

  function secBottom() {
    var B = window.BlackRamBottom;
    return B && B.card ? B.card() : '';
  }
  var rwAsked = false;
  function secRunway() {
    var BW = window.BlackRamBillWaterfall, BL = window.BlackRamBills;
    if (!BW || !BW.runwayCard) return '';
    /* A saved PIN loads the private payload once per visit; the card re-renders when it lands. */
    if (!rwAsked && BL && !BL.has() && BL.ensure) { rwAsked = true; try { BL.ensure(null); } catch (e) { /* ignore */ } }
    return BW.runwayCard();
  }
  function secQuick() {
    return '<section class="td-card" aria-label="Quick actions"><h2 class="td-h">Quick actions</h2><div class="td-qs">' + QUICK.map(function (q) {
      var ico = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + q[2] + '</g></svg><span>' + esc(q[1]) + '</span>';
      if (q[0] === 'website') {
        return '<a class="td-q" data-td-q="website" href="' + WEBSITE_URL + '" target="_blank" rel="noopener">' + ico + '</a>';
      }
      return '<button type="button" class="td-q" data-td-q="' + q[0] + '">' + ico + '</button>';
    }).join('') + '</div></section>';
  }

  /* v181 offline-first banner: say plainly that this is the copy saved on the phone, and how old it is. */
  function secOffline(f) {
    var off = navigator.onLine === false || !!(A().isOffline && A().isOffline());
    if (!off) return '';
    var g = f && f.generated_at ? Date.parse(f.generated_at) : NaN, age = '';
    if (!isNaN(g)) age = ' Saved ' + ageTxt(Math.max(0, (Date.now() - g) / 3600000)) + ' ago.';
    return '<div class="td-off" role="status"><b>Offline copy</b><span>Showing what this phone saved.' + age + ' Cash, bills and load boards need a connection.</span></div>';
  }
  function restSummary(f) {
    var bits = [];
    var list = alerts(f);
    if (list.length) bits.push(list.length + (list.length === 1 ? ' alert' : ' alerts'));
    var AC = window.BlackRamActions;
    if (AC && AC.ready && AC.ready() && AC.counts) {
      var c = AC.counts();
      if (c && c.open) bits.push(c.open + ' open');
    }
    bits.push(bookStats(f).thisWeek + ' booked');
    return bits.join(' | ');
  }
  function secPeek(f) {
    var bad = alerts(f).filter(function (x) { return x.tone === 'bad'; });
    if (!bad.length) return '';
    return '<button type="button" class="td-peek" data-td-rest="td-alerts"><b>' + bad.length +
      (bad.length === 1 ? ' needs a look' : ' need a look') + '</b><span>' + esc(ascii(bad[0].t)) + '</span></button>';
  }
  function render() {
    var el = root(); if (!el) return;
    var f = feed();
    var d = new Date();
    var hdr = '<div class="td-hdr"><h1 class="td-h1">Today</h1><span>' + DOW[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate() + '</span></div>';
    if (!f) {
      el.innerHTML = hdr + secQuick() + (A().skeleton ? A().skeleton('Loading today') : '<p class="td-fine">Loading...</p>');
      return;
    }
    var moneyNow = (window.BlackRamMoneyNow && window.BlackRamMoneyNow.todayHtml) ? window.BlackRamMoneyNow.todayHtml(f) : '';
    var moneyRest = (window.BlackRamMoneyNow && window.BlackRamMoneyNow.todayRestHtml) ? window.BlackRamMoneyNow.todayRestHtml(f) : '';
    var ops = (window.BlackRamOps && window.BlackRamOps.todayHtml) ? window.BlackRamOps.todayHtml(f) : '';
    el.innerHTML = hdr + secOffline(f) + secStrip(f) + secQuick() + moneyNow + ops + secHome(f) + secNow(f) + secMessages(f) + moneyRest +
      '<details class="td-rest" id="td-rest" open><summary><span>More on today</span><span class="td-rest-sub">' + esc(restSummary(f)) + '</span></summary><div class="td-rest-body">' +
      secFresh(f) + secPeek(f) + secBook(f) + secActions() + secAlerts(f) + secReady() +
      '</div></details>';
    syncTdCharts();
  }
  function soon() { if (st.timer) return; st.timer = setTimeout(function () { st.timer = null; if (onToday()) render(); }, 60); }

  /* ---------- actions ---------- */
  function goTab(t) {
    var a = A(); if (!a.showTab) return;
    a.showTab(t);
    if (t !== 'check') return;
    /* From Today, Rate check skips the rig hero: scroll to the offer form and focus the rate box
       (same tap, so the phone keyboard opens). */
    var h = document.querySelector('#panel-check .rc-title'), r = document.getElementById('rate');
    if (h) window.scrollTo(0, Math.max(0, h.getBoundingClientRect().top + window.pageYOffset - 64));
    if (r) { try { r.focus({ preventScroll: true }); } catch (e) { /* old browser */ } }
  }
  function openPretrip() {
    var t = T();
    if (t) t.jump('mt-chk', 'maint'); else goTab('maint');
  }
  function act(arg) {
    var a = String(arg || ''), i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (k === 'tab') return goTab(v);
    if (k === 'pretrip') return openPretrip();
    if (k === 'dot') { var D = window.BlackRamDot; if (D && D.openItem) D.openItem(v); return; }
    if (k === 'ac') { var AC = window.BlackRamActions; goTab('actions'); if (AC && AC.openItem) setTimeout(function () { AC.openItem(v); }, 120); return; }
    if (k === 'tax') { var X = window.BlackRamTax; goTab('tax'); if (X && X.openItem) setTimeout(function () { X.openItem(v); }, 120); return; }
    if (k === 'mt') { var M = window.BlackRamMaintenance; if (M && M.openItem) M.openItem(v); return; }
    if (k === 'mtneed') { var t = T(); goTab('maint'); if (t) setTimeout(function () { var b = document.querySelector('[data-tl="mt"][data-tl-arg="need"]'); if (b) b.click(); }, 400); return; }
    if (k === 'unpaid') return openLoads('unpaid');
  }
  function openLoads(kind) {
    var f = feed(), a = A(); if (!f || !a.openLoadsSheet) return;
    var ms = months(f), m = ms[ms.length - 1];
    var entries;
    if (kind === 'unpaid') {
      entries = allLoads(f).filter(function (e) { return resolved(e.load).pay_status === 'unpaid'; });
      a.openLoadsSheet({ title: 'Waiting on pay', sub: entries.length + ' delivered, not paid yet', entries: entries, mode: 'owed' });
      return;
    }
    entries = (m.loads || []).map(function (l) { return { load: l, pct: isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : 13 }; });
    a.openLoadsSheet({ title: kind === 'net' ? 'Net kept MTD' : 'Gross MTD', sub: MON[+m.month.slice(5, 7) - 1] + ' ' + m.month.slice(0, 4), entries: entries, expenses: kind === 'net' ? (m.expenses || []) : null, mode: kind === 'net' ? 'net' : 'gross' });
  }
  function openDelivered(no) {
    var G = window.BlackRamGallery;
    if (G && G.open && no) G.open({ load_no: no });
    else goTab('gallery');
  }
  function jumpMessage(go) {
    var g = String(go || '');
    if (g.indexOf('gallery:') === 0) return openDelivered(g.slice(8));
    act(g);
  }
  function copyWebsite() {
    var url = WEBSITE_URL;
    function done() {
      var tile = document.querySelector('.td-q[data-td-q="share-website"] span');
      if (!tile) return;
      tile.textContent = 'Link copied';
      setTimeout(function () { tile.textContent = 'Share website'; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(function () {
        window.prompt('Copy the website link', url);
      });
      return;
    }
    window.prompt('Copy the website link', url);
  }
  function shareWebsite() {
    if (navigator.share) {
      navigator.share({ title: 'Black Ram Logistics', text: 'Black Ram Logistics', url: WEBSITE_URL }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyWebsite();
      });
      return;
    }
    copyWebsite();
  }
  function quick(q) {
    if (q === 'website') return;
    if (q === 'share-website') return shareWebsite();
    if (q === 'pretrip') return openPretrip();
    if (q === 'callsheet') { if (A().openCallSheet) A().openCallSheet(); return; }
    if (q === 'search') { if (window.BlackRamSearch) window.BlackRamSearch.open(); return; }
    if (q === 'bills') {
      var BW = window.BlackRamBillWaterfall;
      if (BW && BW.openFirst) BW.openFirst();
      goTab('bills');
      setTimeout(function () { if (BW && BW.go) BW.go(0); }, 180);
      return;
    }
    if (q === 'fuelpay') {
      var F = window.BlackRamBillWaterfall;
      if (F && F.openFuelPaydown) F.openFuelPaydown();
      return;
    }
    if (q === 'bluevine') { if (A().openBluevinePanel) A().openBluevinePanel(); return; }
    if (q === 'money') { revealLoadMoney(); return; }
    if (q === 'incoming') {
      goTab('fin');
      setTimeout(function () {
        var n = document.getElementById('fin-incoming');
        if (n && n.scrollIntoView) n.scrollIntoView({ block: 'start' });
      }, 240);
      return;
    }
    if (q === 'now') {
      var n = document.getElementById('td-now');
      if (n && n.scrollIntoView) n.scrollIntoView({ block: 'start' });
      return;
    }
    goTab(q);
  }

  function css() {
    if (document.getElementById('td-css')) return;
    var s = document.createElement('style'); s.id = 'td-css';
    s.textContent =
      '.td-root{display:flex;flex-direction:column;gap:20px;padding:18px 0 32px}' +
      '.td-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}' +
      '.td-strip-bank{position:relative;min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:4px;min-height:76px;padding:10px;border-radius:14px;border:1px solid rgba(167,139,250,.45);background:#1a1726}' +
      '.td-strip-bank>button[data-td-q]{width:100%;flex:1;min-height:0;padding:0;border:0;background:transparent;border-radius:0}' +
      '.td-strip-bank .fin-bv-logo{align-self:flex-start}' +
      '.td-strip button{appearance:none;-webkit-appearance:none;display:flex;flex-direction:column;align-items:stretch;justify-content:space-between;gap:2px;min-height:76px;margin:0;padding:10px;border-radius:14px;border:1px solid rgba(167,139,250,.45);background:#1a1726;color:#f4f0ff;font:inherit;cursor:pointer;text-align:right}' +
      '.td-strip button span{font-family:"Archivo",system-ui,sans-serif;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#c4b5fd;text-align:left;line-height:1.15}' +
      '.td-strip button b{font-family:"Archivo",system-ui,sans-serif;font-weight:700;font-size:15px;line-height:1.1;letter-spacing:0;font-variant-numeric:tabular-nums;white-space:nowrap}' +
      '@media (min-width:720px){.td-strip button b{font-size:22px}}' +
      '.td-strip small{font-family:"Archivo",system-ui,sans-serif;font-size:11px;font-weight:500;color:#9b94b0;line-height:1.25;letter-spacing:0;text-transform:none}' +
      '.td-hdr{display:flex;align-items:baseline;justify-content:space-between;gap:var(--s-1);flex-wrap:wrap}' +
      '.td-h1{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:var(--fs-2xl);font-weight:400;color:var(--c-text-1);letter-spacing:.01em;text-transform:uppercase;line-height:1.05;font-synthesis:none}' +
      '.td-hdr span{font-size:var(--fs-xs);font-weight:800;color:var(--c-text-3)}' +
      '.td-card{background:var(--c-surface-1);border:1px solid rgba(167,139,250,.16);border-radius:var(--radius-lg);padding:18px;box-shadow:none;display:flex;flex-direction:column;gap:14px}' +
      '.td-h{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:16px;font-weight:400;letter-spacing:.01em;text-transform:uppercase;color:var(--c-accent-hi);line-height:1.15;font-synthesis:none}' +
      '.td-h-row{display:flex;align-items:center;justify-content:space-between;gap:var(--s-1)}' +
      '.td-h-sub{font-size:var(--fs-xs);font-weight:700;color:var(--c-text-3);text-align:right}.td-h-sub b{font-size:var(--fs-sm)}' +
      '.td-good{color:var(--c-take);font-weight:900}' +
      '.td-pill{display:inline-flex;align-items:center;min-height:22px;padding:4px 9px;border-radius:var(--radius-pill);font-family:"Archivo",system-ui,sans-serif;font-size:12px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;flex:none;max-width:100%;white-space:normal;line-height:1.2;text-align:center}' +
      '.td-pill.td-good{background:var(--c-take-bg);color:var(--c-take)}.td-pill.td-warn{background:var(--c-maybe-bg);color:var(--c-maybe)}.td-pill.td-bad{background:rgba(248,113,113,.15);color:#FCA5A5}.td-pill.td-info{background:rgba(167,139,250,.16);color:var(--c-accent-hi)}.td-pill.td-muted{background:var(--c-pass-bg);color:var(--c-text-2)}' +
      '.td-now-top{display:flex;align-items:center;gap:var(--s-1);flex-wrap:wrap}.td-now-when{font-size:var(--fs-sm);font-weight:800;color:var(--c-text-2)}' +
      '.td-now-sub{margin:0;font-size:var(--fs-md);font-weight:800;color:var(--c-text-1)}' +
      '.td-now-loc{margin:0 0 8px;font-size:var(--fs-sm);font-weight:800;color:var(--c-gold,#F2C94C)}' +
      '.td-now-desc{margin:2px 0 0;font-size:12px;font-weight:800;color:var(--c-text-2)}' +
      '.td-wf{margin-top:4px;padding:12px;border:1px solid var(--c-line-strong,#4a3f72);border-radius:var(--radius-lg,16px);background:var(--c-surface-2,#14141a)}' +
      '.td-wf-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px}' +
      '.td-wf-h b{font-size:15px;font-weight:900}' +
      '.td-wf-chip{font-size:11px;font-weight:900;padding:3px 9px;border-radius:999px;border:1px solid var(--c-gold,#F2C94C);color:var(--c-gold,#F2C94C)}' +
      '.td-wf-desc{margin:0 0 8px;font-size:12px;font-weight:700;color:var(--c-text-3)}' +
      '.td-wf-r{position:relative;display:flex;flex-direction:column;gap:4px;margin-top:14px;min-width:0}' +
      '.td-wf-l{display:flex;flex-direction:column;gap:1px;min-width:0}' +
      '.td-wf-lh{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}' +
      '.td-wf-lh b{flex:1 1 auto;min-width:0;font-size:13px;font-weight:800;line-height:1.25;color:var(--c-text-1,#f4f2fa)}' +
      '.td-wf-amt{flex:0 0 auto;display:inline-flex;align-items:baseline;justify-content:flex-end;gap:8px;font-size:12px;font-weight:800;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap;color:#f4f2fa}' +
      '.td-wf-amt .cut{color:#FCA5A5;font-weight:900}' +
      '.td-wf-amt .left,.td-wf-amt .tot{color:#f4f2fa;font-weight:900}' +
      '.td-wf-l small{display:block;font-size:11px;font-weight:600;line-height:1.3;color:var(--c-text-3,#a9a2c2);overflow-wrap:anywhere}' +
      '.td-wf-t{position:relative;height:20px;border-radius:6px;background:#120f1e;overflow:hidden}' +
      '.td-wf-t i{position:absolute;top:0;bottom:0;min-width:0}' +
      '.td-wf-t i.stay{left:0;background:#34D399}' +
      '.td-wf-n .td-wf-t i.stay{background-color:#34D399;background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.3) 0 3px,transparent 3px 7px)}' +
      '.td-wf-t i.cut{background:#F87171}' +
      '.td-wf-join{position:absolute;top:100%;width:2px;height:10px;margin-left:-1px;border-radius:1px;background:rgba(244,242,250,.55);pointer-events:none}' +
      '.td-wf-mi{margin:8px 0 0;font-size:11px;font-weight:700;line-height:1.4;color:var(--c-text-3)}' +
      '.td-wf-stat{margin:4px 0 0;font-size:12px;font-weight:800;line-height:1.4;color:var(--c-gold,#F2C94C)}' +
      '.td-lane{display:flex;align-items:center;gap:var(--s-1);font-size:var(--fs-lg);color:var(--c-text-1)}.td-lane i{flex:1;height:2px;background:linear-gradient(90deg,var(--c-accent),var(--c-gold));border-radius:2px;min-width:20px}' +
      '.td-now-kv{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s-1)}.td-now-kv span{font-size:11px;font-weight:700;color:var(--c-text-3);display:flex;flex-direction:column}.td-now-kv b{font-size:var(--fs-md);color:var(--c-text-1);font-weight:900;overflow-wrap:anywhere}' +
      '.td-btns{display:flex;gap:var(--s-1);flex-wrap:wrap}' +
      '.td-ac{display:flex;align-items:center;gap:14px;margin-bottom:8px}.td-ac-d{flex:none}.td-ac-k{display:flex;flex-direction:column;gap:4px;font-size:var(--fs-sm);color:var(--c-text-3);font-weight:700}.td-ac-k b{font-size:var(--fs-lg);font-weight:900;margin-right:4px}' +
      '.td-btn{flex:1;min-height:var(--tap);padding:0 var(--s-2);border-radius:var(--radius-pill);border:1px solid var(--c-line-strong);background:var(--c-surface-3);color:var(--c-text-1);font:inherit;font-size:var(--fs-md);font-weight:800;cursor:pointer}' +
      '.td-btn.gold{background:var(--c-gold);border-color:var(--c-gold);color:var(--c-gold-ink)}' +
      '.td-btn.purple{background:rgba(167,139,250,.16);border-color:var(--c-accent-hi,#c4b5fd);color:var(--c-accent-hi,#c4b5fd);box-shadow:0 0 12px rgba(167,139,250,.4)}' +
      '.td-btn.gold.btn-glow{box-shadow:0 0 14px rgba(242,201,76,.45)}' +
      '.td-status-btns{display:flex;flex-direction:column;gap:8px;width:100%;margin-top:8px}' +
      '.td-status-btns .td-btn.act{width:100%;flex:none;min-height:44px;border-radius:12px;text-transform:none;letter-spacing:0;box-shadow:none;background:var(--c-surface-3);border:1px solid var(--c-line-strong);color:var(--c-text-1)}' +
      '.td-status-btns .td-btn.act-next{background:var(--c-accent,#a78bfa);border-color:var(--c-accent,#a78bfa);color:#140c22}' +
      '.td-status-btns .td-btn.act-clock{background:transparent;border-color:var(--c-accent-hi,#c4b5fd);color:var(--c-accent-hi,#c4b5fd)}' +
      '.td-tl{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:0;border-left:2px solid var(--c-line,#2e2a3d)}' +
      '.td-tl-i{display:flex;flex-direction:column;padding:4px 0 4px 14px;position:relative}' +
      '.td-tl-i:before{content:"";position:absolute;left:-6px;top:12px;width:10px;height:10px;border-radius:50%;background:var(--c-surface-3);border:2px solid var(--c-line-strong,#3a3550)}' +
      '.td-tl-i.done:before{background:var(--c-accent-hi,#c4b5fd);border-color:var(--c-accent-hi,#c4b5fd)}' +
      '.td-tl-i.cur:before{background:var(--c-gold,#F2C94C);border-color:var(--c-gold,#F2C94C);box-shadow:0 0 0 3px rgba(242,201,76,.28)}' +
      '.td-tl-k{font-size:10.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.td-tl-i.cur .td-tl-k{color:var(--c-gold,#F2C94C)}' +
      '.td-tl-v{font-size:13px;font-weight:800;color:var(--c-text-1);line-height:1.3}' +
      '.td-next{margin:8px 0 0;padding:8px 10px;border-radius:12px;background:rgba(242,201,76,.12);border:1px solid rgba(242,201,76,.35);font-size:14px;font-weight:800;color:var(--c-gold,#F2C94C)}' +
      '.td-now .deliver-sync-note{margin:6px 0 0;font-size:11px;font-weight:600;color:var(--c-text-3);line-height:1.35}' +
      '.td-clock{margin:0;font-size:13px;font-weight:800;line-height:1.35;color:var(--c-accent-hi,#c4b5fd)}' +
      '.td-now .load-progress{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;align-items:stretch}' +
      '.td-now .load-progress span,.td-now .load-progress button{min-width:0;width:100%;min-height:48px;display:flex;align-items:center;justify-content:center;text-align:center;padding:6px 3px;border-radius:12px;font-family:"Archivo",system-ui,sans-serif;font-size:11px;font-weight:600;letter-spacing:0;line-height:1.2;text-transform:none;overflow-wrap:anywhere;word-break:normal;background:var(--c-surface-3);color:var(--c-text-3);border:1px solid var(--c-line);appearance:none;-webkit-appearance:none;margin:0;cursor:pointer}' +
      '.td-now .load-progress span.done,.td-now .load-progress button.done{color:var(--c-accent-hi,#c4b5fd);border-color:rgba(167,139,250,.5)}' +
      '.td-now .load-progress span.cur,.td-now .load-progress button.cur{color:var(--c-gold-ink,#1a1204);background:var(--c-gold,#F2C94C);border-color:var(--c-gold,#F2C94C);box-shadow:0 0 10px rgba(242,201,76,.4)}' +
      '.td-now .load-progress button.go{color:var(--c-text-1);border-color:var(--c-accent-hi,#c4b5fd);background:rgba(167,139,250,.2);box-shadow:none}' +
      '.td-now .load-status-meta{margin:6px 0 0;font-size:12px;font-weight:700;color:var(--c-text-2)}' +
      '.td-btn:active,.td-q:active,.td-more:active{transform:scale(.98)}' +
      '.td-als,.td-bds,.td-ins,.td-mcs{display:flex;flex-direction:column;border:0;border-radius:0;overflow:hidden;gap:2px}' +
      '.td-in,.td-mc{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 2px;border:0;border-bottom:0;background:transparent;color:inherit;font:inherit;cursor:pointer;min-height:44px}' +
      '.td-in:last-child,.td-mc:last-child{border-bottom:0}' +
      '.td-in-m,.td-mc-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}' +
      '.td-in-m b,.td-mc-m b{font-size:14px;font-weight:900;color:var(--c-text-1);line-height:1.25}' +
      '.td-in-m small,.td-mc-m small{font-size:12px;font-weight:700;color:var(--c-text-3);line-height:1.35}' +
      '.td-in-v{flex:none;text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:4px}' +
      '.td-in-v b{font-size:16px;font-weight:700}' +
      '.pay-board{display:grid;grid-template-columns:1fr;gap:16px;padding:14px}' +
      '.pay-col{min-width:0;display:flex;flex-direction:column;gap:8px}' +
      '.pay-due{padding:10px;border-radius:14px;background:rgba(242,201,76,.08);border:1px solid rgba(242,201,76,.35)}' +
      '.pay-paid{padding:10px;border-radius:14px;background:rgba(167,139,250,.08);border:1px solid rgba(167,139,250,.28)}' +
      '.pay-col .td-h{font-size:18px}' +
      '.pay-col .td-h-row span{font-family:"Archivo",system-ui,sans-serif;font-variant-numeric:tabular-nums;font-weight:700;color:var(--num-yellow,#F2C94C)}' +
      '.pay-list{display:flex;flex-direction:column;gap:8px}' +
      '.pay-row{display:flex;flex-direction:column;gap:3px;width:100%;text-align:left;padding:10px;border-radius:12px;border:1px solid var(--c-line);background:var(--c-surface-1,#1a1726);color:inherit;font:inherit;cursor:pointer;min-height:44px}' +
      '.pay-top{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
      '.pay-top b{font-family:var(--font-display,"Archivo Black",sans-serif);font-weight:400;font-size:16px;letter-spacing:.02em;line-height:1.1}' +
      '.pay-route{font-family:"Archivo",system-ui,sans-serif;font-size:14px;font-weight:600;color:var(--c-text-1);line-height:1.3}' +
      '.pay-meta,.pay-dep{font-family:"Archivo",system-ui,sans-serif;font-size:12px;font-weight:600;color:#8d87a3;line-height:1.35}' +
      '.pay-amts{display:flex;flex-wrap:wrap;gap:8px 14px;font-family:"Archivo",system-ui,sans-serif;font-size:12px;font-weight:600;color:#8d87a3}' +
      '.pay-amts b{font-size:16px;font-weight:700;color:var(--num-yellow,#F2C94C)}' +
      '.brm-pill-paid{background:rgba(52,211,153,.16);color:#6EE7B7}' +
      '@media (min-width:800px){.pay-board{grid-template-columns:1fr 1fr;align-items:start}.pay-board .pay-ar{grid-column:1 / -1}}' +
      '.home-money{display:grid;grid-template-columns:1fr;gap:12px}' +
      '.home-col{min-width:0;display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:14px}' +
      '.home-col-due{background:rgba(242,201,76,.08);border:1px solid rgba(242,201,76,.35)}' +
      '.home-col-paid{background:rgba(167,139,250,.08);border:1px solid rgba(167,139,250,.28)}' +
      '.home-col-bills{background:rgba(248,113,113,.07);border:1px solid rgba(248,113,113,.3)}' +
      '.home-col-ar,.pay-ar{background:rgba(242,201,76,.06);border:1px solid rgba(242,201,76,.28)}' +
      '.home-col .td-h{font-size:16px}' +
      '.home-col .td-h-row span{font-family:"Archivo",system-ui,sans-serif;font-variant-numeric:tabular-nums;font-weight:700;color:var(--num-yellow,#F2C94C)}' +
      '.home-list{display:flex;flex-direction:column;gap:6px}' +
      '.home-line{display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:8px;border:0;border-radius:10px;background:var(--c-surface-1,#1a1726);color:inherit;font:inherit;cursor:pointer;min-height:44px}' +
      '.home-line-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}' +
      '.home-line-m b{font-family:var(--font-display,"Archivo Black",sans-serif);font-weight:400;font-size:15px;letter-spacing:.02em;line-height:1.1}' +
      '.home-line-m small{font-family:"Archivo",system-ui,sans-serif;font-size:12px;font-weight:600;color:#8d87a3;line-height:1.3}' +
      '.home-line .brm-amt{flex:none;font-size:15px}' +
      '@media (min-width:900px){.home-money{grid-template-columns:1fr 1fr 1fr;align-items:start}}' +
      '.td-in-v small{font-size:11px;font-weight:700;color:var(--c-text-3)}' +
      '.td-mc-side{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:2px;margin-left:auto;max-width:42%}' +
      '.td-mc-side .brm-amt{font-size:16px}' +
      '.td-mc-side .td-mc-when{max-width:none}' +
      '.td-mc-tag{flex:none;min-width:64px;padding:3px 6px;border-radius:8px;font-size:10px;font-weight:900;letter-spacing:.04em;text-align:center;line-height:1.2}' +
      '.td-mc-bad .td-mc-tag{background:rgba(248,113,113,.18);color:#FCA5A5}' +
      '.td-mc-warn .td-mc-tag{background:rgba(242,201,76,.16);color:#F2C94C}' +
      '.td-mc-info .td-mc-tag{background:rgba(167,139,250,.16);color:#c4b5fd}' +
      '.td-mc-when{flex:none;font-size:11px;font-weight:800;color:var(--c-text-3);max-width:72px;text-align:right}' +
      '.td-al,.td-bd{display:flex;align-items:center;gap:var(--s-1);padding:10px var(--s-1h);border-bottom:1px solid var(--c-line);background:var(--c-surface-2);min-height:var(--tap)}.td-al:last-child,.td-bd:last-child{border-bottom:0}' +
      '.td-dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c-accent)}.td-al-bad .td-dot{background:#F87171;box-shadow:0 0 0 3px rgba(248,113,113,.2)}.td-al-warn .td-dot{background:var(--c-maybe)}.td-al-info .td-dot{background:var(--c-accent)}' +
      '.td-al-m,.td-bd-m{flex:1;min-width:0}.td-al-m b,.td-bd-m b{display:block;font-size:var(--fs-sm);font-weight:800;color:var(--c-text-1);overflow-wrap:anywhere}.td-al-m small,.td-bd-m small{display:block;font-size:11px;font-weight:700;color:var(--c-text-3);margin-top:1px}' +
      '.td-bd-wx{display:inline-flex;align-items:center;gap:4px;margin-right:8px;vertical-align:middle}' +
      '.td-bd-v{flex:none;text-align:right}.td-bd-v b{display:block;font-size:var(--fs-md);font-weight:900}.td-bd-v small{font-size:10px;font-weight:800;color:var(--c-text-3)}' +
      '.td-more{align-self:flex-start;min-height:38px;padding:0 14px;border-radius:var(--radius-pill);border:1px solid var(--c-accent);background:transparent;color:var(--c-accent-hi);font:inherit;font-size:var(--fs-sm);font-weight:800;cursor:pointer}' +
      '.td-ok{margin:0;font-size:var(--fs-sm);font-weight:800;color:var(--c-take)}' +
      '.td-fine{margin:0;font-size:11px;color:var(--c-text-3);line-height:1.45}.td-foot{padding:0 var(--s-h)}' +
      '.td-chart-wrap{border-radius:var(--radius-md);background:var(--c-surface-2);border:1px solid var(--c-line);padding:6px 4px 0}' +
      '.td-chart{display:block;width:100%;height:auto}' +
      '.td-zero{stroke:var(--c-line-strong);stroke-width:1}.td-bills{stroke:#F87171;stroke-width:1.5;stroke-dasharray:5 4}' +
      '.td-prev{fill:none;stroke:var(--c-text-3);stroke-width:1.6;stroke-dasharray:3 3;opacity:.8}' +
      '.td-cur{fill:none;stroke:var(--c-gold);stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}.td-area{fill:rgba(242,201,76,.12)}' +
      '.td-end{fill:var(--c-gold);stroke:var(--c-bg);stroke-width:2}' +
      '.td-lbl{font-size:11px;font-weight:600;letter-spacing:.02em;fill:var(--c-text-3);font-family:"Archivo",system-ui,sans-serif}.td-lbl-bills{fill:#FCA5A5}.td-lbl-now{fill:var(--c-gold)}' +
      '.td-legend{display:flex;gap:var(--s-2);flex-wrap:wrap;font-size:11px;font-weight:800;color:var(--c-text-3)}.td-legend span{display:inline-flex;align-items:center;gap:6px}' +
      '.td-legend i{display:inline-block;width:16px;height:0;border-top:3px solid var(--c-gold)}.td-legend .lg-prev{border-top:2px dashed var(--c-text-3)}.td-legend .lg-bills{border-top:2px dashed #F87171}' +
      '.td-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s-1)}' +
      '.td-kpi{background:var(--c-surface-2);border:1px solid var(--c-line);border-radius:var(--radius-md);padding:var(--s-1) 10px;min-width:0;display:flex;flex-direction:column}' +
      '.td-kpi span{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--c-text-3)}.td-kpi b{font-size:var(--fs-lg);font-weight:900;line-height:1.2}.td-kpi small{font-size:10px;font-weight:700;color:var(--c-text-3)}' +
      '.td-rds{display:grid;grid-template-columns:1fr;gap:var(--s-1)}' +
      '.td-rd{display:flex;align-items:center;gap:var(--s-1h);background:var(--c-surface-2);border:1px solid var(--c-line);border-radius:var(--radius-md);padding:var(--s-1) var(--s-1h);min-height:56px}' +
      '.td-rd>div{display:grid;grid-template-columns:1fr auto;align-items:baseline;column-gap:var(--s-1);flex:1;min-width:0}.td-rd span{font-size:var(--fs-sm);font-weight:800;color:var(--c-text-1)}.td-rd b{font-size:var(--fs-lg);font-weight:900;text-align:right}.td-rd small{grid-column:1/-1;font-size:11px;font-weight:700;color:var(--c-text-3)}' +
      '.td-ring{width:40px;height:40px;flex:none}.td-ring-bg{fill:none;stroke:var(--c-surface-3);stroke-width:6}.td-ring-fg{fill:none;stroke-width:6;stroke-linecap:round}' +
      '.td-ring-fg.td-good{stroke:var(--c-take)}.td-ring-fg.td-warn{stroke:var(--c-maybe)}.td-ring-fg.td-bad{stroke:#F87171}.td-ring-fg.td-muted{stroke:var(--c-text-3)}' +
      '.td-qs{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}' +
      '.td-q{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:58px;padding:8px 2px;border-radius:12px;border:1px solid var(--c-line);background:var(--c-surface-2);color:var(--c-text-1);font:inherit;font-size:11px;font-weight:800;cursor:pointer;text-align:center;line-height:1.15;text-decoration:none;box-sizing:border-box}' +
      '.td-q svg{width:22px;height:22px;color:var(--c-gold)}' +
      '.td-wf-card{display:flex;flex-direction:column;gap:8px;margin-top:4px}' +
      '.td-wf-scope,.td-wf-months{display:flex;flex-wrap:wrap;align-items:center;gap:8px}' +
      '.td-wf-tog,.td-wf-mon{flex:0 0 auto;min-height:44px;padding:0 16px;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:#1a1722;color:#d4cec4;font:inherit;font-size:13px;font-weight:800;white-space:nowrap;cursor:pointer;box-shadow:0 1px 0 rgba(255,255,255,.04),0 6px 14px rgba(0,0,0,.22)}' +
      '.td-wf-tog.on,.td-wf-mon.on{color:#f7f4ee;background:linear-gradient(180deg,rgba(141,108,240,.42),rgba(141,108,240,.24));border-color:#E4B23C;box-shadow:0 0 0 1px rgba(228,178,60,.42),0 0 18px rgba(141,108,240,.3)}' +
      '.td-wf-tog:active,.td-wf-mon:active{transform:scale(.98)}' +
      '.td-wf-tog:focus-visible,.td-wf-mon:focus-visible{outline:2px solid #E4B23C;outline-offset:2px}' +
      '.td-wf-item-def{padding-left:12px}' +
      '.td-wf-tap{margin-top:0}' +
      '.td-wf[data-td-wf-toggle]{cursor:pointer}' +
      '.td-wf-more[hidden]{display:none!important}' +
      '.td-wf-items{display:flex;flex-direction:column;gap:6px;margin-top:10px;padding:10px;border:1px solid var(--c-line);border-radius:12px;background:var(--c-surface-1)}' +
      '.td-wf-item{display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:700;color:var(--c-text-2)}' +
      '.td-wf-item b{color:var(--c-text-1);font-variant-numeric:tabular-nums}' +
      '.td-wf-item-net{border-top:1px solid var(--c-line);padding-top:6px}' +
      '.td-wf-item-net b{color:var(--c-take)}' +
      '.td-bk-grid{stroke:var(--c-line);stroke-width:1}.td-bk-bar{fill:var(--c-gold,#F2C94C)}.td-bk-bar.cur{fill:var(--c-accent-hi,#A78BFA)}.td-bk-zero{fill:var(--c-line-strong)}' +
      '.td-bk-val{fill:var(--c-text-1);font-size:11px;font-weight:900;stroke:var(--c-surface-2);stroke-width:3px;paint-order:stroke}' +
      '.td-bk-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s-1)}.td-bk-kpis span{font-size:11px;font-weight:700;color:var(--c-text-3);display:flex;flex-direction:column}.td-bk-kpis b{font-size:var(--fs-xl,22px);font-weight:900;color:var(--c-text-1);line-height:1.1}' +
      '.td-bk-btns{display:flex;gap:var(--s-1);align-items:center}.td-bk-btns .td-btn{min-width:0;padding:0 var(--s-1)}' +
      '.td-bk-undo{flex:none;min-height:var(--tap);min-width:var(--tap);padding:0 var(--s-1h);border:0;background:none;color:var(--c-accent-hi);font:inherit;font-size:var(--fs-sm);font-weight:800;cursor:pointer}.td-bk-undo:disabled{opacity:.35;cursor:default}' +
      '.td-deliv{display:block}' +
      '.td-deliv-btn{appearance:none;-webkit-appearance:none;display:flex;align-items:center;gap:var(--s-1h);width:100%;margin:0;min-height:72px;padding:12px 16px;border-radius:var(--radius-lg);border:1px solid var(--c-line);background:var(--c-surface-1);box-shadow:var(--shadow-1);color:var(--c-text-1);font:inherit;cursor:pointer;text-align:left}' +
      '.td-deliv-btn span{flex:1;font-size:var(--fs-sm);font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.td-deliv-btn b{font-size:var(--fs-2xl);font-weight:900;color:var(--c-gold,#F2C94C);line-height:1;font-variant-numeric:tabular-nums}' +
      '.td-deliv-btn small{font-size:11px;font-weight:800;color:var(--c-text-3);min-width:3.5em;text-align:right}' +
      '.td-deliv-btn:active{transform:scale(.99)}' +
      '.td-glance{display:grid;grid-template-columns:1fr 1fr;gap:var(--s-1)}' +
      '.td-gl{appearance:none;-webkit-appearance:none;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:2px;margin:0;min-width:0;min-height:96px;padding:10px 10px 8px;border-radius:var(--radius-md);border:1px solid var(--c-line);background:var(--c-surface-1);box-shadow:var(--shadow-1);color:var(--c-text-1);font:inherit;cursor:pointer}' +
      '.td-gl span{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.td-gl b{font-size:var(--fs-md);font-weight:900;line-height:1.15;overflow-wrap:anywhere;color:var(--c-text-1)}' +
      '.td-gl small{font-size:10px;font-weight:700;color:var(--c-text-3);line-height:1.25}' +
      '.td-gl-pend{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--c-gold,#F2C94C)}' +
      '.td-gl .fin-bv-acc,.td-strip .fin-bv-acc{display:block;font-size:10px;font-weight:800;line-height:1.25}' +
      '.td-gl-meter{display:block;width:100%;height:8px;margin-top:6px;border-radius:99px;background:var(--c-surface-3);overflow:hidden}' +
      '.td-gl-meter i{display:block;height:100%;background:var(--c-gold,#F2C94C);border-radius:99px;min-width:2px}' +
      '.td-gl-warn b{color:var(--c-maybe)}.td-gl-info b{color:var(--c-accent-hi)}.td-gl-bad b{color:#FCA5A5}.td-gl-good b{color:var(--c-take)}.td-gl-muted b{color:var(--c-text-2)}' +
      '.td-peek{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;margin:0;padding:10px 14px;border-radius:var(--radius-lg);border:1px solid rgba(248,113,113,.45);background:rgba(248,113,113,.1);color:var(--c-text-1);font:inherit;text-align:left;cursor:pointer}' +
      '.td-peek b{flex:none;font-size:13px;font-weight:900;color:#FCA5A5}.td-peek span{flex:1;min-width:0;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.td-rest{border:1px solid var(--c-line);border-radius:var(--radius-lg);background:var(--c-surface-1)}' +
      '.td-rest[open]{background:transparent;border-color:transparent}' +
      '.td-rest>summary{list-style:none;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;min-height:44px;padding:8px 4px 4px;cursor:pointer;font-size:var(--fs-sm);font-weight:800;color:var(--c-text-1)}' +
      '.td-rest>summary::-webkit-details-marker{display:none}' +
      '.td-rest>summary::after{content:"";flex:none;width:7px;height:7px;margin-left:8px;border-right:2px solid var(--c-accent-hi);border-bottom:2px solid var(--c-accent-hi);transform:rotate(45deg) translateY(-2px)}' +
      '.td-rest[open]>summary::after{transform:rotate(-135deg) translateY(2px)}' +
      '.td-rest-sub{flex:1 1 140px;min-width:0;font-size:12px;font-weight:700;color:var(--c-text-3);text-align:right}' +
      '.td-rest-body{display:flex;flex-direction:column;gap:14px;padding:0 0 8px}' +
      '.pay-route,.pay-meta,.home-line-m small{overflow-wrap:anywhere}' +
      '.pay-row,.td-mc,.home-line{max-width:100%;box-sizing:border-box}' +
      '.pay-amts b{font-variant-numeric:tabular-nums}' +
      '.td-fold{border-top:1px solid var(--c-line);margin-top:4px}' +
      '.td-fold>summary{list-style:none;min-height:44px;display:flex;align-items:center;cursor:pointer;font-size:13px;font-weight:800;color:var(--c-accent-hi)}' +
      '.td-fold>summary::-webkit-details-marker{display:none}' +
      '.td-fold>summary::after{content:"";margin-left:auto;width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px)}' +
      '.td-fold[open]>summary::after{transform:rotate(-135deg)}' +
      '@media(min-width:720px){.td-rds{grid-template-columns:repeat(3,1fr)}.td-qs{grid-template-columns:repeat(6,1fr)}.td-glance{grid-template-columns:repeat(4,1fr)}}';
    document.head.appendChild(s);
  }

  /* The rate, fee, fuel, DEF and net are already on the Truck now card.
     Tapping the load scrolls to that waterfall. It does not open the money
     sheet, which covers the card and locks page scrolling. */
  function revealLoadMoney() {
    var sheet = document.getElementById('tl-sheet');
    var titleEl = sheet && !sheet.hidden ? sheet.querySelector('.tl-h b') : null;
    var title = titleEl ? String(titleEl.textContent || '').trim() : '';
    if (/money$/i.test(title) && window.BlackRamTiles && window.BlackRamTiles.close) window.BlackRamTiles.close();
    var fold = document.getElementById('td-wf-fold');
    if (fold) fold.open = true;
    st.wfOpen = true;
    var el = document.querySelector('#td-now .td-wf') || document.getElementById('td-now');
    if (!el) return false;
    var bar = 56;
    try {
      var n = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--appbar-h'), 10);
      if (n > 0) bar = n;
    } catch (e) { /* keep the default bar height */ }
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var top = el.getBoundingClientRect().top + y - (bar + 8);
    var behavior = 'smooth';
    try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) behavior = 'auto'; } catch (e2) { behavior = 'auto'; }
    window.scrollTo({ top: Math.max(0, top), behavior: behavior });
    return true;
  }

  function bind() {
    var el = root(); if (!el) return;
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-bv-reconnect]')) return;
      var b = e.target.closest('[data-rw-go]'); if (b) { var rg = b.getAttribute('data-rw-go'); if (rg === 'bills') quick('bills'); else goTab(rg); return; }
      b = e.target.closest('[data-td-wf-scope]'); if (b) {
        st.wfScope = b.getAttribute('data-td-wf-scope') === 'month' ? 'month' : 'all';
        if (st.wfScope === 'month' && !st.wfMonth) {
          var mk = deliveredMonthKeys(feed());
          st.wfMonth = mk[0] || '';
        }
        render();
        return;
      }
      b = e.target.closest('[data-td-wf-month]'); if (b) {
        st.wfScope = 'month';
        st.wfMonth = b.getAttribute('data-td-wf-month') || '';
        render();
        return;
      }
      b = e.target.closest('[data-td-wf-toggle]'); if (b) {
        st.wfOpen = !st.wfOpen;
        render();
        return;
      }
      b = e.target.closest('[data-td-money]'); if (b) { revealLoadMoney(); return; }
      b = e.target.closest('[data-td-rest]'); if (b) {
        var det = document.getElementById('td-rest');
        if (det) det.open = true;
        var spot = document.getElementById(b.getAttribute('data-td-rest') || '');
        if (spot && spot.scrollIntoView) spot.scrollIntoView({ block: 'start' });
        return;
      }
      b = e.target.closest('[data-mc-go]'); if (b) { jumpMessage(b.getAttribute('data-mc-go')); return; }
      b = e.target.closest('[data-td-inpay]'); if (b) { openDelivered(b.getAttribute('data-td-inpay')); return; }
      b = e.target.closest('[data-td-go]'); if (b) { goTab(b.getAttribute('data-td-go')); return; }
      if (e.target.closest('[data-bv-check]') || e.target.closest('[data-bv-reconnect]')) return;
      b = e.target.closest('[data-td-q]'); if (b) { quick(b.getAttribute('data-td-q')); return; }
      b = e.target.closest('[data-td-book]'); if (b) { if (!b.disabled) { tallyLog(b.getAttribute('data-td-book')); render(); } return; }
      b = e.target.closest('[data-td-all]'); if (b) { st.showAll = !st.showAll; render(); return; }
      b = e.target.closest('[data-load-clock]'); if (b && A().openClockSheet) { A().openClockSheet(b.getAttribute('data-load-clock')); return; }
      b = e.target.closest('[data-td-deliver]'); if (b && A().openDeliverSheet) { A().openDeliverSheet(b.getAttribute('data-td-deliver')); return; }
      b = e.target.closest('[data-load-status]'); if (b && A().setLoadStatus) { A().setLoadStatus(b.getAttribute('data-load-id') || '', b.getAttribute('data-load-status') || ''); return; }
      b = e.target.closest('[data-td-status-undo]'); if (b && A().undoLoadStatus) { A().undoLoadStatus(b.getAttribute('data-td-status-undo') || ''); return; }
      b = e.target.closest('.undo-delivered-btn'); if (b && A().undoLoadStatus) { A().undoLoadStatus(b.getAttribute('data-load-id') || ''); return; }
    });
  }

  function el0keys() {
    var el = root(); if (!el) return;
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var b = e.target.closest && e.target.closest('section[data-rw-go]'); if (b && e.target === b) { e.preventDefault(); b.click(); }
      b = e.target.closest && e.target.closest('[data-td-money]');
      if (b && e.target === b && !/^(BUTTON|A|INPUT)$/.test(e.target.tagName)) {
        e.preventDefault();
        revealLoadMoney();
      }
      b = e.target.closest && e.target.closest('[data-td-wf-toggle]');
      if (b && e.target === b) {
        e.preventDefault();
        st.wfOpen = !st.wfOpen;
        render();
      }
    });
  }
  function init() {
    css(); bind();
    if (window.BlackRamTiles) {
      window.BlackRamTiles.on('td', function (arg) {
        var a = String(arg || '');
        if (a.indexOf('go:') === 0) return act(a.slice(3));
        if (a.indexOf('kpi:') === 0) { var k = a.slice(4); return k === 'unpaid' ? openLoads('unpaid') : openLoads(k); }
      });
    }
    /* DOT and maintenance load their public JSON on demand; Today needs both for the alerts. */
    function warm() {
      var D = window.BlackRamDot, M = window.BlackRamMaintenance, X = window.BlackRamTax;
      if (D && D.load && !D.ready()) D.load();
      if (X && X.load && !X.ready()) X.load();
      if (M && M.load && !M.ready()) M.load();
      var AC = window.BlackRamActions, MSG = window.BlackRamMessages;
      if (AC && AC.load && !AC.ready()) AC.load();
      if (MSG && MSG.load && !(MSG.ready && MSG.ready())) MSG.load();
    }
    document.addEventListener('blackram:tab', function (e) {
      if (!e.detail) return;
      if (e.detail.tab === 'today') { warm(); render(); }
      if (e.detail.tab === 'fin') mountFinanceIncoming();
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('#fin-incoming [data-td-inpay]');
      if (!b) return;
      openDelivered(b.getAttribute('data-td-inpay'));
    });
    document.addEventListener('blackram:data', function () { soon(); mountFinanceIncoming(); });
    document.addEventListener('blackram:financials', soon);
    document.addEventListener('blackram:feed-due', soon);
    document.addEventListener('blackram:actions', soon);
    document.addEventListener('blackram:messages', soon);
    window.addEventListener('online', soon); window.addEventListener('offline', soon);
    window.addEventListener('resize', function () { tdChartW = 0; soon(); });
    el0keys();
    document.addEventListener('blackram:dot', soon);
    document.addEventListener('blackram:tax', soon);
    document.addEventListener('blackram:actions', soon);
    document.addEventListener('blackram:truckloc', soon);
    document.addEventListener('blackram:dials', soon);
    /* the DOT and maintenance modules re-render their own roots when their JSON lands */
    ['dr-root', 'mt-root'].forEach(function (id) {
      var r = document.getElementById(id);
      if (r && typeof MutationObserver === 'function') new MutationObserver(soon).observe(r, { childList: true });
    });
    setInterval(function () { if (onToday() && document.visibilityState === 'visible') render(); }, 60000);
    warm();
    render();
    mountFinanceIncoming();
  }
  function mountFinanceIncoming() {
    var root = document.getElementById('fin-root');
    if (!root) return;
    var html = secIncoming(feed());
    var old = document.getElementById('fin-incoming');
    if (old) { old.outerHTML = html; return; }
    /* Keep Bluevine (or the PIN / loading gate) as the first Finance block. */
    var anchor = root.querySelector('.fin-fuel-kpi') ||
      root.querySelector('.fin-refresh-row') ||
      root.querySelector('.fin-balance') ||
      root.querySelector('.fin-lock') ||
      root.querySelector('.loading-state') ||
      root.querySelector('p.fine');
    if (anchor) anchor.insertAdjacentHTML('afterend', html);
    else root.insertAdjacentHTML('beforeend', html);
  }
  window.BlackRamToday = { render: render, city: city, act: act, revealMoney: revealLoadMoney, incomingHtml: function () { return secIncoming(feed()); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

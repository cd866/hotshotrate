/* Black Ram Logistics - Vehicle value vs loan balance (v327).
   Money hub, Value vs Loan. Contract facts come from data/feed.json
   (equipment_finance). PIN-unlocked /financials loans.loans[] overlay live
   principal and payments_made. Market curves are EST. No VINs, account
   numbers, phones, emails, street addresses, or EIN in this file.
   Plain ASCII. */
(function () {
  'use strict';

  var STORE = 'blackram_equity_v2';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var HORIZON_START = '2026-10';
  var HORIZON_END = '2033-10';
  var TODAY_YM = '2026-12';
  var UNIT2_VALUE = 21500;

  var CURVES = {
    light: {
      truck: { rates: [0.09, 0.085, 0.08, 0.075, 0.07, 0.065, 0.06], floor: 0.34 },
      trailer: { rates: [0.06, 0.055, 0.052, 0.048, 0.045, 0.042, 0.04], floor: 0.44 }
    },
    hotshot: {
      truck: { rates: [0.14, 0.11, 0.09, 0.09, 0.075, 0.075, 0.075], floor: 0.28 },
      trailer: { rates: [0.10, 0.07, 0.07, 0.055, 0.055, 0.055, 0.055], floor: 0.38 }
    },
    heavy: {
      truck: { rates: [0.18, 0.14, 0.11, 0.11, 0.11, 0.11, 0.11], floor: 0.22 },
      trailer: { rates: [0.13, 0.09, 0.09, 0.09, 0.09, 0.09, 0.09], floor: 0.30 }
    }
  };

  var FALLBACK = {
    as_of: '2026-12-19',
    today: TODAY_YM,
    assets: [
      {
        id: 'truck',
        name: '2026 Ram 3500 Dually',
        short: 'Ram 3500',
        lender: 'Chase Auto',
        amount_financed: 94932.06,
        stated_value: 81145.00,
        apr: 9.94,
        term_months: 84,
        payment: 1573.04,
        due_day: 24,
        first_payment: '2026-10-24',
        in_service: '2026-10',
        payments_made: 3,
        unpaid_principal: 93150.78,
        unpaid_principal_as_of: '2026-12-05',
        next_due: '2027-01-24',
        pending_principal_credit: 5875.00,
        pending_principal_credit_note: 'Cancelled LDS warranty refund had not posted to principal as of 12/05/26.',
        kind: 'truck'
      },
      {
        id: 'trailer',
        name: '2027 Big Tex 25GN-40 Gooseneck',
        short: 'Big Tex 25GN',
        lender: 'Synchrony',
        amount_financed: 23612.34,
        stated_value: 26280.00,
        apr: 13.24,
        term_months: 84,
        payment: 434.84,
        due_day: 19,
        first_payment: '2026-11-19',
        maturity: '2033-10-19',
        in_service: '2026-11',
        payments_made: 2,
        statement_balance: 23656.12,
        statement_date: '2026-11-29',
        next_due: '2027-01-19',
        paid_rows: [
          { n: 1, date: '2026-11-19', payment: 434.84, principal: 135.06, interest: 299.78 }
        ],
        kind: 'trailer'
      }
    ],
    cash_units: [
      {
        id: 'intl',
        name: 'International LT',
        short: 'International LT',
        stated_value: 21500,
        financed: 0,
        status: 'Acquiring'
      }
    ]
  };

  var st = {
    feed: null,
    err: '',
    asset: 'fleet',
    preset: 'hotshot',
    refund: false,
    unit2: false,
    table: 'annual',
    hover: -1,
    hoverHold: false
  };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; return (n < -0.004 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; return (n <= -0.5 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function signed0(n) { if (n == null || !isFinite(n)) return '-'; return (n >= 0 ? '+' : '-') + m0(Math.abs(n)).replace(/^-/, ''); }
  function mk(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(n), s = n < -0.5 ? '-' : ''; return s + (a >= 10000 ? '$' + Math.round(a / 1000) + 'k' : a >= 1000 ? '$' + (a / 1000).toFixed(1) + 'k' : '$' + Math.round(a)); }
  function ymLabel(ym) { var p = String(ym).split('-'); return MON[Number(p[1]) - 1] + ' ' + p[0]; }
  function ymShort(ym) { var p = String(ym).split('-'); return MON[Number(p[1]) - 1] + " '" + p[0].slice(2); }
  function addYm(ym, k) { var p = String(ym).split('-').map(Number), y = p[0], m = p[1] - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
  function ymList(a, b) { var out = [], cur = a; while (cur <= b) { out.push(cur); cur = addYm(cur, 1); } return out; }
  function monthsBetween(a, b) { return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + (Number(b.slice(5, 7)) - Number(a.slice(5, 7))); }

  function loadPrefs() {
    try {
      var v = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!v) return;
      if (v.asset) st.asset = v.asset;
      if (v.preset && CURVES[v.preset]) st.preset = v.preset;
      if (v.refund != null) st.refund = !!v.refund;
      if (v.unit2 != null) st.unit2 = !!v.unit2;
      if (v.table) st.table = v.table;
    } catch (e) { /* ignore */ }
  }
  function savePrefs() {
    try { localStorage.setItem(STORE, JSON.stringify({ asset: st.asset, preset: st.preset, refund: st.refund, unit2: st.unit2, table: st.table })); } catch (e) { /* ignore */ }
  }
  function root() { return document.getElementById('eq-root'); }
  function fin() {
    if (window.BlackRamBills && window.BlackRamBills.fin) return window.BlackRamBills.fin();
    try { var c = sessionStorage.getItem('blackram_fin_session_v1'); return c ? JSON.parse(c) : null; } catch (e) { return null; }
  }
  function liveUnlocked() { var d = fin(); return !!(d && d.loans && d.loans.loans && d.loans.loans.length); }
  function liveLoan(id) {
    var d = fin(); if (!d || !d.loans) return null;
    var list = d.loans.loans || [];
    var i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function liveBalance(L) {
    if (!L) return null;
    if (L.unpaid_principal != null && isFinite(Number(L.unpaid_principal))) return r2(L.unpaid_principal);
    if (L.statement_balance != null && isFinite(Number(L.statement_balance))) return r2(L.statement_balance);
    if (L.balance != null && isFinite(Number(L.balance))) return r2(L.balance);
    var made = Math.max(0, Number(L.payments_made) || 0);
    if (L.rows && L.rows.length) return r2(made ? L.rows[Math.min(made, L.rows.length) - 1][5] : (L.principal || L.amount_financed));
    return null;
  }
  function acctChip(id) {
    if (window.BlackRamBills && window.BlackRamBills.acctChip) return window.BlackRamBills.acctChip(id);
    return '';
  }
  function acctLast4(id) {
    if (window.BlackRamBills && window.BlackRamBills.acctLast4) return window.BlackRamBills.acctLast4(id);
    return '';
  }

  function facts() {
    var f = st.feed && st.feed.equipment_finance;
    if (f && f.assets && f.assets.length) return f;
    return FALLBACK;
  }
  function rawAssets() { return facts().assets || FALLBACK.assets; }
  function cashUnits() { return facts().cash_units || FALLBACK.cash_units; }
  function overlayAsset(asset) {
    var copy = Object.assign({}, asset);
    copy.kind = asset.kind || (asset.id === 'trailer' ? 'trailer' : 'truck');
    var L = liveLoan(asset.id);
    if (!L) return copy;
    if (L.payments_made != null) copy.payments_made = Number(L.payments_made);
    if (L.apr != null) copy.apr = Number(L.apr);
    if (L.payment != null) copy.payment = Number(L.payment);
    if (L.principal != null) copy.amount_financed = Number(L.principal);
    if (L.term != null) copy.term_months = Number(L.term);
    if (L.start) copy.start = String(L.start).slice(0, 10);
    var bal = liveBalance(L);
    if (bal != null) {
      copy.unpaid_principal = bal;
      copy.statement_balance = bal;
    }
    if (L.rows && L.rows.length) {
      copy.live_rows = L.rows;
      copy.paid_rows = L.rows.slice(0, Math.max(0, Number(copy.payments_made) || 0)).map(function (q) {
        return { n: q[0], date: q[1], payment: q[2], principal: q[3], interest: q[4], balance: q[5] };
      });
    }
    copy.live = true;
    return copy;
  }
  function assets() { return rawAssets().map(overlayAsset); }
  function assetById(id) {
    var A = assets(), i;
    for (i = 0; i < A.length; i++) if (A[i].id === id) return A[i];
    return A[0];
  }

  function curveOf(asset) {
    var pack = CURVES[st.preset] || CURVES.hotshot;
    return pack[asset.kind] || pack.truck;
  }
  function marketAt(asset, ym) {
    var stated = Number(asset.stated_value) || 0;
    var start = asset.in_service || String(asset.first_payment).slice(0, 7);
    if (ym < start) return r2(stated);
    var spec = curveOf(asset);
    var floor = r2(stated * spec.floor);
    var age = monthsBetween(start, ym);
    var value = stated, m, y, annual, monthly;
    for (m = 0; m < age; m++) {
      y = Math.floor(m / 12);
      annual = spec.rates[Math.min(y, spec.rates.length - 1)];
      monthly = 1 - Math.pow(1 - annual, 1 / 12);
      value = value * (1 - monthly);
      if (value <= floor) return floor;
    }
    return r2(Math.max(floor, value));
  }

  function payDate(asset, n) {
    var first = String(asset.first_payment).slice(0, 10);
    var ym = addYm(first.slice(0, 7), n - 1);
    var day = String(asset.due_day || first.slice(8, 10)).padStart(2, '0');
    return ym + '-' + day;
  }

  function rowsFromLive(asset) {
    return (asset.live_rows || []).map(function (q, i) {
      var n = q[0] != null ? q[0] : i + 1;
      var date = String(q[1] || '').slice(0, 10);
      return {
        n: n,
        date: date,
        ym: date.slice(0, 7),
        payment: Number(q[2]) || 0,
        principal: Number(q[3]) || 0,
        interest: Number(q[4]) || 0,
        balance: r2(q[5]),
        paid: n <= (Number(asset.payments_made) || 0),
        extra: 0
      };
    });
  }

  function buildLoan(asset, lump) {
    if (asset.live_rows && asset.live_rows.length && !(lump > 0)) return rowsFromLive(asset);
    var r = asset.apr / 100 / 12;
    var bal = r2(asset.amount_financed);
    var made = Math.max(0, Number(asset.payments_made) || 0);
    var rows = [];
    var paidMap = {};
    (asset.paid_rows || []).forEach(function (p) { paidMap[p.n] = p; });
    var i, interest, prin, pmt, date, prev;
    for (i = 1; i <= made; i++) {
      date = payDate(asset, i);
      if (paidMap[i]) {
        pmt = paidMap[i].payment;
        prin = paidMap[i].principal;
        interest = paidMap[i].interest;
        bal = paidMap[i].balance != null ? r2(paidMap[i].balance) : r2(bal - prin);
      } else {
        interest = r2(bal * r);
        pmt = asset.payment;
        prin = r2(Math.min(bal, pmt - interest));
        bal = r2(bal - prin);
      }
      rows.push({ n: i, date: date, ym: date.slice(0, 7), payment: pmt, principal: prin, interest: interest, balance: bal, paid: true, extra: 0 });
    }
    var anchor = asset.unpaid_principal != null ? asset.unpaid_principal : asset.statement_balance;
    if (anchor != null && rows.length) {
      prev = rows.length > 1 ? rows[rows.length - 2].balance : r2(asset.amount_financed);
      bal = r2(anchor);
      rows[rows.length - 1].balance = bal;
      rows[rows.length - 1].principal = r2(prev - bal);
      rows[rows.length - 1].interest = r2(rows[rows.length - 1].payment - rows[rows.length - 1].principal);
    } else if (anchor != null && !rows.length) {
      bal = r2(anchor);
    }
    if (lump && lump > 0) {
      bal = r2(Math.max(0, bal - lump));
      rows.push({ n: made + 0.5, date: facts().as_of || '2026-12-19', ym: TODAY_YM, payment: lump, principal: lump, interest: 0, balance: bal, paid: false, extra: lump, lump: true });
    }
    i = made;
    while (bal > 0.005 && i < asset.term_months + 36) {
      i += 1;
      date = payDate(asset, i);
      interest = r2(bal * r);
      pmt = asset.payment;
      if (pmt < interest) pmt = r2(interest + 0.01);
      prin = r2(Math.min(bal, pmt - interest));
      if (i >= asset.term_months && !(lump > 0)) {
        prin = bal;
        pmt = r2(prin + interest);
      }
      if (prin >= bal - 0.005) {
        prin = bal;
        pmt = r2(prin + interest);
        bal = 0;
      } else {
        bal = r2(bal - prin);
      }
      rows.push({ n: i, date: date, ym: date.slice(0, 7), payment: pmt, principal: prin, interest: interest, balance: bal, paid: false, extra: 0 });
      if (bal <= 0.005) break;
    }
    return rows;
  }

  function paymentsDueBy(asset, ym) {
    var first = String(asset.first_payment).slice(0, 7);
    if (ym < first) return 0;
    return monthsBetween(first, ym) + 1;
  }
  function paymentsCounted(asset, ym) {
    var due = paymentsDueBy(asset, ym);
    var made = Math.max(0, Number(asset.payments_made) || 0);
    if (ym < TODAY_YM) return Math.min(due, made);
    if (ym === TODAY_YM) return made;
    return due;
  }
  function balanceAfter(rows, n, startBal, includeLump) {
    var i, last = startBal;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].lump) { if (includeLump) last = rows[i].balance; continue; }
      if (n > 0 && rows[i].n <= n) last = rows[i].balance;
    }
    return last;
  }
  function rowForMonth(rows, ym) {
    var i, hit = null;
    for (i = 0; i < rows.length; i++) if (rows[i].ym === ym && !rows[i].lump) hit = rows[i];
    return hit;
  }

  function seriesFor(asset, months, lump) {
    var rows = buildLoan(asset, lump);
    var startBal = r2(asset.amount_financed);
    var i, ym, n, hit, bal, loanNow;
    var out = [];
    var liveNow = asset.live ? liveBalance(liveLoan(asset.id)) : null;
    for (i = 0; i < months.length; i++) {
      ym = months[i];
      n = paymentsCounted(asset, ym);
      hit = rowForMonth(rows, ym);
      bal = balanceAfter(rows, n, startBal, !!(lump && ym >= TODAY_YM));
      if (ym === TODAY_YM && liveNow != null && !(lump > 0)) bal = liveNow;
      if (ym === TODAY_YM && liveNow != null && lump > 0) bal = r2(Math.max(0, liveNow - lump));
      if (ym > TODAY_YM && liveNow != null && asset.live_rows && !(lump > 0)) {
        loanNow = rowForMonth(rows, ym);
        if (loanNow) bal = loanNow.balance;
      }
      out.push({
        ym: ym,
        n: hit ? hit.n : n,
        date: hit ? hit.date : (ym + '-01'),
        payment: hit ? hit.payment : 0,
        principal: hit ? hit.principal : 0,
        interest: hit ? hit.interest : 0,
        loan: r2(bal),
        market: marketAt(asset, ym),
        paid: !!(hit && hit.paid)
      });
      out[i].equity = r2(out[i].market - out[i].loan);
    }
    return { asset: asset, rows: rows, months: out };
  }

  function combine(parts, months, addUnit2) {
    var out = [], i, j, loan, market, payment, principal, interest, extra;
    extra = addUnit2 ? UNIT2_VALUE : 0;
    for (i = 0; i < months.length; i++) {
      loan = 0; market = extra; payment = 0; principal = 0; interest = 0;
      for (j = 0; j < parts.length; j++) {
        loan += parts[j].months[i].loan;
        market += parts[j].months[i].market;
        payment += parts[j].months[i].payment;
        principal += parts[j].months[i].principal;
        interest += parts[j].months[i].interest;
      }
      out.push({
        ym: months[i],
        payment: r2(payment),
        principal: r2(principal),
        interest: r2(interest),
        loan: r2(loan),
        market: r2(market),
        equity: r2(market - loan),
        paid: parts.every(function (p) { return !p.months[i].payment || p.months[i].paid; })
      });
    }
    return out;
  }

  function crossover(months) {
    var i;
    if (months.length && months[0].market > months[0].loan + 0.5) {
      return { ym: months[0].ym, day1: true, market: months[0].market, loan: months[0].loan };
    }
    for (i = 0; i < months.length; i++) {
      if (months[i].market > months[i].loan + 0.5) return months[i];
    }
    return null;
  }
  function todayRow(months) {
    var i;
    for (i = 0; i < months.length; i++) if (months[i].ym === TODAY_YM) return months[i];
    return months[0];
  }

  function model() {
    var months = ymList(HORIZON_START, HORIZON_END);
    var A = assets();
    var parts = A.map(function (asset) {
      var lump = (st.refund && asset.id === 'truck') ? Number(asset.pending_principal_credit || 0) : 0;
      return seriesFor(asset, months, lump);
    });
    var baseParts = A.map(function (asset) { return seriesFor(asset, months, 0); });
    var selected, baseSel, rows, baseRows, label;
    var addUnit2 = st.asset === 'fleet' && st.unit2;
    if (st.asset === 'truck' || st.asset === 'trailer') {
      selected = parts.filter(function (p) { return p.asset.id === st.asset; })[0];
      baseSel = baseParts.filter(function (p) { return p.asset.id === st.asset; })[0];
      rows = selected.months;
      baseRows = baseSel.months;
      label = selected.asset.id === 'trailer' ? 'Big Tex 25GN' : (selected.asset.short || selected.asset.name);
    } else {
      selected = { months: combine(parts, months, addUnit2), rows: parts.reduce(function (a, p) { return a.concat(p.rows); }, []) };
      baseSel = { months: combine(baseParts, months, addUnit2), rows: baseParts.reduce(function (a, p) { return a.concat(p.rows); }, []) };
      rows = selected.months;
      baseRows = baseSel.months;
      label = addUnit2 ? 'Combined Fleet + International LT' : 'Combined Fleet';
    }
    var now = todayRow(rows);
    var cross = crossover(rows);
    var baseCross = crossover(baseRows);
    var monthsEarlier = 0;
    if (cross && baseCross && !cross.day1 && !baseCross.day1) {
      monthsEarlier = monthsBetween(cross.ym, baseCross.ym);
    } else if (cross && baseCross && cross.day1 && !baseCross.day1) {
      monthsEarlier = monthsBetween(baseRows[0].ym, baseCross.ym);
    }
    return {
      months: months,
      rows: rows,
      parts: parts,
      label: label,
      now: now,
      cross: cross,
      baseCross: baseCross,
      monthsEarlier: monthsEarlier,
      live: liveUnlocked(),
      addUnit2: addUnit2
    };
  }

  function kpi(k, v, s, cls) {
    return '<div class="eq-kpi' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div>';
  }

  function bandPath(rows, X, Y, wantUnder) {
    var segs = [], i, a, b, underA, underB, t, xc, yc;
    function pushQuad(x1, yLoan1, yMkt1, x2, yLoan2, yMkt2) {
      segs.push('M' + x1.toFixed(1) + ' ' + yLoan1.toFixed(1) +
        'L' + x2.toFixed(1) + ' ' + yLoan2.toFixed(1) +
        'L' + x2.toFixed(1) + ' ' + yMkt2.toFixed(1) +
        'L' + x1.toFixed(1) + ' ' + yMkt1.toFixed(1) + 'Z');
    }
    for (i = 0; i < rows.length - 1; i++) {
      a = rows[i]; b = rows[i + 1];
      underA = a.loan > a.market + 0.5;
      underB = b.loan > b.market + 0.5;
      if (underA === wantUnder && underB === wantUnder) {
        pushQuad(X(i), Y(a.loan), Y(a.market), X(i + 1), Y(b.loan), Y(b.market));
      } else if (underA !== underB) {
        t = (a.loan - a.market) / ((a.loan - a.market) - (b.loan - b.market));
        if (!isFinite(t)) t = 0.5;
        t = Math.max(0, Math.min(1, t));
        xc = X(i) + (X(i + 1) - X(i)) * t;
        yc = Y(a.loan + (b.loan - a.loan) * t);
        if (underA === wantUnder) pushQuad(X(i), Y(a.loan), Y(a.market), xc, yc, yc);
        if (underB === wantUnder) pushQuad(xc, yc, yc, X(i + 1), Y(b.loan), Y(b.market));
      }
    }
    return segs.join('');
  }

  function chartSvg(M) {
    var W = 720, H = 360, l = 54, r = 18, t = 28, b = 38;
    var rows = M.rows, n = rows.length;
    var mx = 1, i;
    for (i = 0; i < n; i++) mx = Math.max(mx, rows[i].loan, rows[i].market);
    mx *= 1.08;
    function X(i) { return l + (W - l - r) * (n <= 1 ? 0 : i / (n - 1)); }
    function Y(v) { return t + (H - t - b) * (1 - v / mx); }
    function path(key) {
      return rows.map(function (q, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(q[key]).toFixed(1); }).join('');
    }
    var o = ['<svg class="eq-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Estimated vehicle market value overlaid on the 84-month loan balance from Oct 2026 to Oct 2033">'];
    o.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" class="eq-plot-bg"/>');
    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var v = mx * f;
      o.push('<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="eq-grid"/>');
      o.push('<text x="' + (l - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end" class="eq-ax">' + mk(v) + '</text>');
    });
    rows.forEach(function (q, i) {
      var yearTick = q.ym.slice(5, 7) === '01' && q.ym.slice(0, 4) !== HORIZON_START.slice(0, 4) && q.ym !== '2027-01';
      if (i === 0 || yearTick) {
        o.push('<text x="' + X(i).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" class="eq-ax">' + (i === 0 ? ymShort(q.ym) : "'" + q.ym.slice(2, 4)) + '</text>');
      }
    });
    var under = bandPath(rows, X, Y, true);
    var over = bandPath(rows, X, Y, false);
    if (under) o.push('<path d="' + under + '" class="eq-band-neg"/>');
    if (over) o.push('<path d="' + over + '" class="eq-band-pos"/>');
    o.push('<path d="' + path('loan') + '" class="eq-loan"/>');
    o.push('<path d="' + path('market') + '" class="eq-mkt"/>');
    var ti = -1, ci = -1;
    rows.forEach(function (q, i) { if (q.ym === TODAY_YM) ti = i; if (M.cross && !M.cross.day1 && q.ym === M.cross.ym) ci = i; });
    if (ti >= 0) {
      o.push('<line x1="' + X(ti).toFixed(1) + '" x2="' + X(ti).toFixed(1) + '" y1="' + t + '" y2="' + (H - b) + '" class="eq-today"/>');
      o.push('<rect x="' + Math.min(X(ti) - 22, W - 62).toFixed(1) + '" y="' + (t - 18) + '" width="44" height="16" rx="8" class="eq-today-pill"/>');
      o.push('<text x="' + Math.min(X(ti), W - 40).toFixed(1) + '" y="' + (t - 6) + '" text-anchor="middle" class="eq-lbl eq-lbl-today">TODAY</text>');
    }
    if (M.cross && M.cross.day1) {
      o.push('<circle cx="' + X(0).toFixed(1) + '" cy="' + Y(rows[0].market).toFixed(1) + '" r="5.5" class="eq-cross"/>');
      o.push('<text x="' + (X(0) + 10).toFixed(1) + '" y="' + (Y(rows[0].market) - 8).toFixed(1) + '" class="eq-lbl eq-lbl-cross">Equity from Day 1</text>');
    } else if (ci >= 0) {
      var lab = 'Breaks even ' + ymLabel(rows[ci].ym);
      var lx = Math.min(X(ci) + 8, W - 148);
      o.push('<circle cx="' + X(ci).toFixed(1) + '" cy="' + Y(rows[ci].market).toFixed(1) + '" r="5.5" class="eq-cross"/>');
      o.push('<text x="' + lx.toFixed(1) + '" y="' + Math.max(t + 12, Y(rows[ci].market) - 8).toFixed(1) + '" class="eq-lbl eq-lbl-cross">' + lab + '</text>');
    }
    var hi = st.hover >= 0 ? st.hover : ti;
    if (hi >= 0 && hi < n) {
      o.push('<line x1="' + X(hi).toFixed(1) + '" x2="' + X(hi).toFixed(1) + '" y1="' + t + '" y2="' + (H - b) + '" class="eq-hov"/>');
      o.push('<circle cx="' + X(hi).toFixed(1) + '" cy="' + Y(rows[hi].loan).toFixed(1) + '" r="4" class="eq-dot-loan"/>');
      o.push('<circle cx="' + X(hi).toFixed(1) + '" cy="' + Y(rows[hi].market).toFixed(1) + '" r="4" class="eq-dot-mkt"/>');
    }
    o.push('<rect class="eq-hit" x="' + l + '" y="' + t + '" width="' + (W - l - r) + '" height="' + (H - t - b) + '" fill="transparent"/>');
    o.push('</svg>');
    return o.join('');
  }

  function readoutHtml(M) {
    var i = st.hover >= 0 ? st.hover : -1;
    var q = i >= 0 ? M.rows[i] : M.now;
    var tag = i >= 0 ? ymLabel(q.ym) : ('TODAY | ' + ymLabel(q.ym));
    return '<div class="eq-read" id="eq-read" role="status">' +
      '<b>' + tag + '</b>' +
      '<span>Est. value <em>' + m0(q.market) + ' EST</em></span>' +
      '<span>Owed <em>' + m0(q.loan) + '</em></span>' +
      '<span class="' + (q.equity >= 0 ? 'eq-pos' : 'eq-neg') + '">Equity <em>' + signed0(q.equity) + '</em></span>' +
      '</div>';
  }

  function annualRows(M) {
    var years = [], i, start, end, slice, last;
    for (i = 0; i < 8; i++) {
      start = i * 12;
      end = Math.min(M.rows.length, start + 12);
      slice = M.rows.slice(start, end);
      if (!slice.length) break;
      last = slice[slice.length - 1];
      years.push({
        label: 'Year ' + (i + 1) + ' | ' + ymLabel(slice[0].ym) + ' - ' + ymLabel(last.ym),
        payment: slice.reduce(function (a, q) { return a + q.payment; }, 0),
        loan: last.loan,
        market: last.market,
        equity: last.equity,
        paid: slice.every(function (q) { return q.ym < TODAY_YM; })
      });
    }
    return years;
  }

  function tableHtml(M) {
    var annual = st.table !== 'month';
    var rows = annual ? annualRows(M) : M.rows.map(function (q) {
      return { label: ymLabel(q.ym), payment: q.payment, loan: q.loan, market: q.market, equity: q.equity, paid: q.paid, today: q.ym === TODAY_YM, cross: M.cross && !M.cross.day1 && q.ym === M.cross.ym };
    });
    var body = rows.map(function (q) {
      var cls = q.paid ? 'eq-paid-r' : q.today ? 'eq-today-r' : q.cross ? 'eq-cross-r' : '';
      return '<tr class="' + cls + '"><td>' + esc(q.label) + (q.paid ? ' <i>Paid</i>' : '') + '</td><td>' + m2(q.payment) + '</td><td>' + m2(q.loan) + '</td><td>' + m2(q.market) + '</td><td class="' + (q.equity >= 0 ? 'eq-pos' : 'eq-neg') + '">' + m2(q.equity) + '</td></tr>';
    }).join('');
    return '<p class="eq-swipe">Swipe sideways for every column.</p><div class="eq-tbl-wrap' + (annual ? '' : ' eq-tbl-full') + '"><table class="eq-tbl"><thead><tr><th>Period</th><th>Payment</th><th>Loan owed</th><th>Value EST</th><th>Net equity</th></tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function kpiHtml(M) {
    var now = M.now;
    var eqCls = now.equity >= 0 ? 'eq-kpi-pos' : 'eq-kpi-neg';
    var crossTxt = M.cross ? (M.cross.day1 ? 'Equity from Day 1' : ymLabel(M.cross.ym)) : 'After payoff';
    var owedSub = M.live ? 'Live principal, PIN unlocked' : 'Scheduled amortization EST';
    return kpi('Current Est. Value', m0(now.market), 'Market / insured EST', '') +
      kpi('Current Amount Owed', m0(now.loan), owedSub, '') +
      kpi(now.equity >= 0 ? 'Current Equity' : 'Current Gap', signed0(now.equity), 'Value EST minus amount owed', eqCls) +
      kpi('Breakeven Date', crossTxt, M.cross && M.cross.day1 ? 'Value EST starts above the loan' : (M.cross ? 'Value EST crosses above loan owed' : 'Stays underwater through the term'), M.cross ? 'eq-kpi-pos' : 'eq-kpi-warn');
  }

  function fleetSummaryHtml(M) {
    var truck = M.parts.filter(function (p) { return p.asset.id === 'truck'; })[0];
    var trailer = M.parts.filter(function (p) { return p.asset.id === 'trailer'; })[0];
    var tNow = todayRow(truck.months);
    var rNow = todayRow(trailer.months);
    var u = cashUnits()[0] || FALLBACK.cash_units[0];
    var finVal = r2(tNow.market + rNow.market);
    var finOwed = r2(tNow.loan + rNow.loan);
    var finEq = r2(finVal - finOwed);
    return '<section class="eq-card eq-fleet">' +
      '<div class="eq-card-h"><h3>Fleet Equity</h3><span>EST</span></div>' +
      '<div class="eq-fleet-row"><span>Ram 3500 + Big Tex 25GN</span><b>' + m0(finVal) + ' EST</b><small>Owed ' + m0(finOwed) + ' | Equity ' + signed0(finEq) + '</small></div>' +
      '<div class="eq-fleet-row"><span>' + esc(u.name) + '</span><b>' + m0(u.stated_value) + ' cash</b><small>$0 financed | Acquiring | Equity ' + signed0(u.stated_value) + '</small></div>' +
      '<label class="eq-check"><input type="checkbox" data-eq-unit2' + (st.unit2 ? ' checked' : '') + '> Include International LT cash value on the Combined chart</label>' +
      '<p class="eq-fine">International LT stays off the financed overlay unless you toggle it on. The $21,500 figure is the cash purchase EST.</p>' +
      '</section>';
  }

  function loanHeadHtml() {
    if (!fin()) return '';
    var ids = (st.asset === 'truck' || st.asset === 'trailer') ? [st.asset] : ['truck', 'trailer'];
    var cards = ids.map(function (id) {
      var a = assetById(id);
      var chip = acctChip(id);
      var last4 = acctLast4(id);
      if (!chip && !last4) return '';
      return '<article class="eq-loan-card"><div><div class="eq-loan-k">' + esc(a.lender) + ' | ' + esc(a.short || a.name) + '</div>' +
        (last4 ? '<div class="eq-loan-end">Loan ending in ' + esc(last4) + '</div>' : '') +
        '</div>' + chip + '</article>';
    }).filter(Boolean);
    if (!cards.length) return '';
    return '<div class="eq-loan-heads">' + cards.join('') + '</div>';
  }

  function render() {
    var el = root(); if (!el) return;
    if (!st.feed && !st.err) {
      el.innerHTML = '<section class="eq-card"><p class="eq-fine">Loading equipment and loan facts...</p></section>';
      return;
    }
    var M = model();
    var truck = assetById('truck');
    var showRefund = st.asset === 'truck' || st.asset === 'fleet';
    el.innerHTML =
      '<div class="eq-top"><div><div class="eq-kick">Sand Lily Pad LLC | Black Ram Logistics</div><h2>Vehicle Value vs Loan Balance</h2></div><span class="eq-est">EST</span></div>' +
      '<p class="eq-lead">Estimated market value overlaid on the 84-month payoff for the financed hotshot rig. Loan balances follow the printed APR and billed payments. Market curves are EST, not an appraisal. Not a payoff quote.</p>' +
      '<div class="eq-switch" role="tablist" aria-label="Asset filter">' +
        [['fleet', 'Combined'], ['truck', 'Ram 3500'], ['trailer', 'Big Tex 25GN']].map(function (p) {
          return '<button type="button" class="eq-pill' + (st.asset === p[0] ? ' is-on' : '') + '" data-eq-asset="' + p[0] + '" role="tab" aria-selected="' + (st.asset === p[0] ? 'true' : 'false') + '">' + p[1] + '</button>';
        }).join('') +
      '</div>' +
      '<div class="eq-switch" role="group" aria-label="Depreciation preset EST">' +
        [['light', 'Light'], ['hotshot', 'Hotshot (Default)'], ['heavy', 'Heavy Miles']].map(function (p) {
          return '<button type="button" class="eq-pill' + (st.preset === p[0] ? ' is-on' : '') + '" data-eq-preset="' + p[0] + '">' + p[1] + ' EST</button>';
        }).join('') +
      '</div>' +
      (showRefund ? '<label class="eq-check eq-refund"><input type="checkbox" data-eq-refund' + (st.refund ? ' checked' : '') + '> Include ' + m2(truck.pending_principal_credit || 5875) + ' LDS warranty credit</label>' : '') +
      loanHeadHtml() +
      '<div class="eq-kpis">' + kpiHtml(M) + '</div>' +
      '<section class="eq-card">' +
        '<div class="eq-card-h"><h3>' + esc(M.label) + '</h3><span>Oct 2026 - Oct 2033 | 84 months</span></div>' +
        '<div class="eq-chart" id="eq-chart">' + chartSvg(M) + '</div>' +
        readoutHtml(M) +
        '<div class="eq-leg"><span><i class="eq-i-loan"></i>Loan balance owed</span><span><i class="eq-i-mkt"></i>Est. vehicle value EST</span><span><i class="eq-i-neg"></i>Underwater</span><span><i class="eq-i-pos"></i>Positive equity</span><span><i class="eq-i-today"></i>TODAY</span></div>' +
      '</section>' +
      fleetSummaryHtml(M) +
      '<section class="eq-card">' +
        '<div class="eq-card-h"><h3>Month-by-month overlay</h3>' +
        '<div class="eq-switch"><button type="button" class="eq-pill' + (st.table !== 'month' ? ' is-on' : '') + '" data-eq-table="annual">Annual summary</button>' +
        '<button type="button" class="eq-pill' + (st.table === 'month' ? ' is-on' : '') + '" data-eq-table="month">Full 84-month schedule</button></div></div>' +
        tableHtml(M) +
        '<p class="eq-fine">' + (M.live ? 'Amount owed uses the live PIN-unlocked principal.' : 'Amount owed uses the scheduled amortization balance while locked.') +
        ' Hotshot EST wear: truck 14% year 1, 11% year 2, 9% years 3-4, then 7.5%; trailer 10% year 1, 7% years 2-3, then 5.5%. Curves keep a salvage floor and never reach $0. ' +
        (truck.pending_principal_credit_note ? esc(truck.pending_principal_credit_note) : '') +
        (st.refund && M.monthsEarlier ? ' LDS credit moves breakeven ' + M.monthsEarlier + ' month' + (M.monthsEarlier === 1 ? '' : 's') + ' earlier.' : '') +
        '</p>' +
      '</section>';
    bind();
  }

  function hoverIndex(ev, M) {
    var svg = document.querySelector('#eq-chart .eq-svg');
    if (!svg) return -1;
    var box = svg.getBoundingClientRect();
    var src = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
    var x = src.clientX - box.left;
    var W = 720, l = 54, r = 18;
    var rel = (x / box.width * W - l) / (W - l - r);
    var i = Math.round(rel * (M.rows.length - 1));
    return Math.max(0, Math.min(M.rows.length - 1, i));
  }
  function paintHover(M) {
    var chart = document.getElementById('eq-chart');
    if (chart) chart.innerHTML = chartSvg(M);
    var read = document.getElementById('eq-read');
    if (read) read.outerHTML = readoutHtml(M);
  }
  function bindChartOnly() {
    var chart = document.getElementById('eq-chart');
    if (!chart || chart.getAttribute('data-eq-bound') === '1') return;
    chart.setAttribute('data-eq-bound', '1');
    function move(e) {
      var M = model();
      var i = hoverIndex(e, M);
      if (i < 0 || i === st.hover) return;
      st.hover = i;
      paintHover(M);
    }
    chart.addEventListener('mousemove', move);
    chart.addEventListener('mouseleave', function () {
      if (st.hoverHold) return;
      st.hover = -1;
      paintHover(model());
    });
    chart.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') st.hoverHold = true;
      move(e);
    });
    chart.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'touch' || e.pointerType === 'pen') move(e); });
    chart.addEventListener('touchstart', function (e) { st.hoverHold = true; move(e); }, { passive: true });
    chart.addEventListener('touchmove', move, { passive: true });
  }

  function bind() {
    var el = root(); if (!el) return;
    el.querySelectorAll('[data-eq-asset]').forEach(function (b) { b.addEventListener('click', function () { st.asset = b.getAttribute('data-eq-asset'); st.hover = -1; savePrefs(); render(); }); });
    el.querySelectorAll('[data-eq-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        st.preset = b.getAttribute('data-eq-preset');
        st.hover = -1;
        savePrefs(); render();
      });
    });
    el.querySelectorAll('[data-eq-table]').forEach(function (b) { b.addEventListener('click', function () { st.table = b.getAttribute('data-eq-table'); savePrefs(); render(); }); });
    var refund = el.querySelector('[data-eq-refund]');
    if (refund) refund.addEventListener('change', function () { st.refund = !!refund.checked; savePrefs(); render(); });
    var unit2 = el.querySelector('[data-eq-unit2]');
    if (unit2) unit2.addEventListener('change', function () { st.unit2 = !!unit2.checked; if (st.unit2) st.asset = 'fleet'; savePrefs(); render(); });
    bindChartOnly();
  }

  function fetchFeed() {
    fetch('data/feed.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { st.feed = j; st.err = ''; })
      .catch(function (e) { st.err = e && e.message ? e.message : 'offline'; if (!st.feed) st.feed = { equipment_finance: FALLBACK }; })
      .then(function () { render(); });
  }
  function onShow() {
    render();
    if (!st.feed) fetchFeed();
    if (window.BlackRamBills && window.BlackRamBills.ensure) window.BlackRamBills.ensure(function () { render(); });
  }

  (function css() {
    if (document.getElementById('eq-css')) return;
    var s = document.createElement('style'); s.id = 'eq-css';
    s.textContent =
      '#eq-root{display:block;max-width:1180px;overflow-x:hidden}' +
      '.eq-top{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin:4px 2px 8px}' +
      '.eq-top h2{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:26px;line-height:1.15;color:var(--c-text-1,#f7f4ee)}' +
      '.eq-kick{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--c-text-3,#9a948a)}' +
      '.eq-est{flex:none;padding:4px 10px;border-radius:999px;background:rgba(235,195,76,.16);color:#ebc34c;font-size:12px;font-weight:800}' +
      '.eq-lead,.eq-fine{font-size:13px;line-height:1.45;color:var(--c-text-3,#9a948a);margin:0 0 12px}' +
      '.eq-switch{display:flex;flex-wrap:nowrap;align-items:center;gap:8px;margin:0 0 12px;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:2px 12px 4px 0}' +
      '.eq-switch::-webkit-scrollbar{display:none}' +
      '.eq-pill{flex:0 0 auto;flex-shrink:0;min-height:44px;padding:0 16px;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:#1a1722;color:#d4cec4;font:700 13px var(--body,Archivo,sans-serif);white-space:nowrap;cursor:pointer;box-shadow:0 1px 0 rgba(255,255,255,.04),0 6px 14px rgba(0,0,0,.22);transition:transform .12s ease,background .12s ease,border-color .12s ease,box-shadow .12s ease,color .12s ease}' +
      '.eq-pill.is-on{color:#f7f4ee;background:linear-gradient(180deg,rgba(141,108,240,.42),rgba(141,108,240,.24));border-color:#E4B23C;box-shadow:0 0 0 1px rgba(228,178,60,.42),0 0 18px rgba(141,108,240,.3)}' +
      '.eq-pill:active{transform:scale(.98)}' +
      '.eq-pill:focus-visible{outline:2px solid #E4B23C;outline-offset:2px}' +
      '@media(min-width:1024px){.eq-switch{flex-wrap:wrap;overflow:visible;padding:8px;background:#13111a;border:1px solid rgba(255,255,255,.07);border-radius:14px}}' +
      '@media(hover:hover) and (pointer:fine){.eq-pill:hover:not(.is-on){transform:translateY(-1px);color:#f7f4ee;border-color:rgba(255,255,255,.22);background:#221e2c}}' +
      '.eq-kpis{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}' +
      '.eq-kpi{background:#14121a;border:1px solid var(--c-line,rgba(255,255,255,.07));border-radius:16px;padding:12px;min-width:0}' +
      '.eq-kpi span{display:block;font-size:10px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#9a948a}' +
      '.eq-kpi b{display:block;margin-top:4px;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:20px;line-height:1.15;color:#f7f4ee;font-variant-numeric:tabular-nums}' +
      '.eq-kpi small{display:block;margin-top:4px;font-size:12px;color:#b7b1a6}' +
      '.eq-kpi-pos{background:rgba(72,214,148,.12);border-color:transparent}.eq-kpi-pos b{color:#48d694}' +
      '.eq-kpi-neg{background:rgba(244,104,104,.14);border-color:transparent}.eq-kpi-neg b{color:#f46868}' +
      '.eq-kpi-warn{background:rgba(235,195,76,.14);border-color:transparent}.eq-kpi-warn b{color:#ebc34c}' +
      '.eq-card{background:#13111a;border:1px solid var(--c-line,rgba(255,255,255,.07));border-radius:18px;padding:14px;margin:0 0 12px}' +
      '.eq-card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 8px}' +
      '.eq-card-h h3{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:18px}' +
      '.eq-card-h span{font-size:12px;color:#9a948a;font-weight:700}' +
      '.eq-chart{position:relative;background:#0b0a0e;border-radius:14px;overflow:hidden;touch-action:none}' +
      '.eq-svg{width:100%;height:auto;display:block;aspect-ratio:720/360}' +
      '.eq-plot-bg{fill:#0b0a0e}' +
      '.eq-grid{stroke:rgba(255,255,255,.07);stroke-width:1}.eq-ax{fill:#9a948a;font-size:11px;font-weight:700;font-family:var(--body,Archivo,sans-serif)}' +
      '.eq-band-neg{fill:rgba(244,104,104,.32);stroke:none}' +
      '.eq-band-pos{fill:rgba(72,214,148,.24);stroke:none}' +
      '.eq-loan{fill:none;stroke:#ebc34c;stroke-width:2.7;stroke-linecap:round}' +
      '.eq-mkt{fill:none;stroke:#48d694;stroke-width:2.7;stroke-linecap:round;stroke-dasharray:7 5}' +
      '.eq-today{stroke:#f7f4ee;stroke-width:1.2;stroke-dasharray:3 4;opacity:.8}' +
      '.eq-today-pill{fill:#1a1722;stroke:rgba(235,195,76,.55)}' +
      '.eq-hov{stroke:#cbbdff;stroke-width:1}' +
      '.eq-cross{fill:#ebc34c;stroke:#0b0a0e;stroke-width:2}' +
      '.eq-dot-loan{fill:#ebc34c;stroke:#0b0a0e;stroke-width:1.5}' +
      '.eq-dot-mkt{fill:#48d694;stroke:#0b0a0e;stroke-width:1.5}' +
      '.eq-lbl{font-size:11px;font-weight:800;font-family:var(--body,Archivo,sans-serif)}' +
      '.eq-lbl-today{fill:#f7f4ee}.eq-lbl-cross{fill:#ebc34c}' +
      '.eq-leg{display:flex;flex-wrap:wrap;gap:10px 14px;font-size:12px;color:#d4cec4;margin-top:8px}' +
      '.eq-leg i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}' +
      '.eq-i-loan{background:#ebc34c}.eq-i-mkt{background:#48d694}.eq-i-neg{background:#f46868}.eq-i-pos{background:#48d694}.eq-i-today{background:#f7f4ee}' +
      '.eq-read{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-top:10px;padding:10px 12px;border-radius:12px;background:#0b0a0e;border:1px solid rgba(141,108,240,.28);font-size:12px;color:#d4cec4}' +
      '.eq-read b{grid-column:1/-1;font-size:13px;color:#f7f4ee}' +
      '.eq-read em{font-style:normal;font-weight:800;color:#f7f4ee;font-variant-numeric:tabular-nums}' +
      '.eq-pos{color:#48d694}.eq-neg{color:#f46868}' +
      '.eq-check{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:700;color:#d4cec4}' +
      '.eq-check input{width:20px;height:20px;accent-color:#ebc34c;flex:none}' +
      '.eq-refund{margin:0 0 12px}' +
      '.eq-swipe{display:none;font-size:12px;color:#9a948a;margin:0 0 6px}' +
      '.eq-tbl-wrap{overflow:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--c-line,rgba(255,255,255,.07));border-radius:12px;max-width:100%}' +
      '.eq-tbl-full{max-height:480px}' +
      '.eq-tbl{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}' +
      '.eq-tbl th{position:sticky;top:0;background:#1a1722;color:#d4cec4;font-weight:800;text-align:right;padding:8px 6px;white-space:nowrap}' +
      '.eq-tbl td{text-align:right;padding:7px 6px;border-top:1px solid var(--c-line,rgba(255,255,255,.07));color:#d4cec4;white-space:nowrap}' +
      '.eq-tbl th:first-child,.eq-tbl td:first-child{text-align:left}' +
      '.eq-tbl td i{font-style:normal;color:#48d694;font-weight:800;font-size:10px;margin-left:4px}' +
      '.eq-paid-r td{background:rgba(72,214,148,.06);color:#9a948a}' +
      '.eq-today-r td{background:rgba(235,195,76,.10);color:#f7f4ee;font-weight:800}' +
      '.eq-cross-r td{background:rgba(72,214,148,.10)}' +
      '.eq-fleet-row{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:10px 0;border-top:1px solid var(--c-line,rgba(255,255,255,.07))}' +
      '.eq-fleet-row span{font-weight:800;color:#f7f4ee}.eq-fleet-row b{font-variant-numeric:tabular-nums;color:#ebc34c}' +
      '.eq-fleet-row small{grid-column:1/-1;color:#9a948a;font-size:12px}' +
      '.eq-loan-heads{display:grid;grid-template-columns:1fr;gap:8px;margin:0 0 12px}' +
      '.eq-loan-card{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:16px;background:#13111a;border:1px solid var(--c-line,rgba(255,255,255,.07))}' +
      '.eq-loan-k{font-family:var(--font-display,"Archivo Black",sans-serif);font-size:16px;color:#f7f4ee}' +
      '.eq-loan-end{margin-top:2px;font-size:12px;font-weight:700;color:#9a948a}' +
      '@media(min-width:800px){.eq-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}.eq-kpi b{font-size:22px}.eq-loan-heads{grid-template-columns:1fr 1fr}.eq-read{grid-template-columns:repeat(4,minmax(0,1fr))}.eq-read b{grid-column:auto}}' +
      '@media(max-width:799px){.eq-top h2{font-size:22px}.eq-kpi b{font-size:18px}.eq-tbl{font-size:11px}.eq-swipe{display:block}.eq-loan-card{flex-direction:column;align-items:flex-start}.eq-ax{font-size:10px}.eq-lbl{font-size:10px}}';
    document.head.appendChild(s);
  })();

  function init() {
    loadPrefs();
    document.addEventListener('blackram:tab', function (e) { if (e.detail && e.detail.tab === 'equity') onShow(); });
    document.addEventListener('blackram:financials', function () { var p = document.getElementById('panel-equity'); if (p && !p.hidden) render(); });
    document.addEventListener('blackram:loans-ready', function () { var p = document.getElementById('panel-equity'); if (p && !p.hidden) onShow(); });
    var p = document.getElementById('panel-equity'); if (p && !p.hidden) onShow();
  }
  window.BlackRamEquity = { render: render, show: onShow, model: model };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

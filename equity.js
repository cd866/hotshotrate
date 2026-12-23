/* Black Ram Logistics - Loan amortization vs depreciation (v321).
   Money hub, Bills and Loans, Value vs Loan. Contract facts and statement
   balances come from data/feed.json (equipment_finance and fixed_costs).
   Schedules are EST: lenders charge simple interest figured daily.
   Tax book value is a planning estimate, not tax advice.
   Account numbers come only from the unlocked PIN-gated /financials payload.
   No VINs, phones, emails, street addresses, or EIN in this file.
   Plain ASCII. */
(function () {
  'use strict';

  var STORE = 'blackram_equity_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MACRS5 = [0.20, 0.32, 0.192, 0.1152, 0.1152, 0.0576];
  var PRESETS = { conservative: 0.12, realistic: 0.18, heavy: 0.24 };
  var HORIZON_START = '2026-10';
  var HORIZON_END = '2033-10';
  var TODAY_YM = '2026-12';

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
        payments_made: 2,
        unpaid_principal: 93150.78,
        unpaid_principal_as_of: '2026-12-05',
        next_due: '2026-12-24',
        total_of_payments: 132135.36,
        finance_charge: 37203.30,
        pending_principal_credit: 5875.00,
        pending_principal_credit_note: 'Cancelled LDS warranty refund had not posted to principal as of 12/05/26.',
        interest_method: 'simple interest figured daily',
        paid_rows: null
      },
      {
        id: 'trailer',
        name: '2027 Big Tex 25GN-40D5A-MRBK 40 ft Gooseneck',
        short: 'Big Tex 40 ft',
        lender: 'Synchrony',
        amount_financed: 23612.34,
        invoice_total: 26279.99,
        down: 2667.65,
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
        interest_method: 'printed APR with billed payment',
        paid_rows: [
          { n: 1, date: '2026-11-19', payment: 434.84, principal: 135.06, interest: 299.78 }
        ]
      }
    ]
  };

  var st = {
    feed: null,
    err: '',
    asset: 'fleet',
    preset: 'realistic',
    depRate: 0.18,
    tax: 'macrs5',
    extra: 0,
    refund: false,
    table: 'annual',
    hover: -1
  };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; return (n < -0.004 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; return (n <= -0.5 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function mk(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(n), s = n < -0.5 ? '-' : ''; return s + (a >= 10000 ? '$' + Math.round(a / 1000) + 'k' : a >= 1000 ? '$' + (a / 1000).toFixed(1) + 'k' : '$' + Math.round(a)); }
  function ymLabel(ym) { var p = String(ym).split('-'); return MON[Number(p[1]) - 1] + ' ' + p[0]; }
  function ymShort(ym) { var p = String(ym).split('-'); return MON[Number(p[1]) - 1] + " '" + p[0].slice(2); }
  function addYm(ym, k) { var p = String(ym).split('-').map(Number), y = p[0], m = p[1] - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
  function ymList(a, b) { var out = [], cur = a; while (cur <= b) { out.push(cur); cur = addYm(cur, 1); } return out; }
  function loadPrefs() {
    try {
      var v = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!v) return;
      if (v.asset) st.asset = v.asset;
      if (v.preset) st.preset = v.preset;
      if (v.depRate != null) st.depRate = Number(v.depRate);
      if (v.tax) st.tax = v.tax;
      if (v.extra != null) st.extra = Number(v.extra);
      if (v.refund != null) st.refund = !!v.refund;
      if (v.table) st.table = v.table;
    } catch (e) { /* ignore */ }
  }
  function savePrefs() {
    try { localStorage.setItem(STORE, JSON.stringify({ asset: st.asset, preset: st.preset, depRate: st.depRate, tax: st.tax, extra: st.extra, refund: st.refund, table: st.table })); } catch (e) { /* ignore */ }
  }
  function root() { return document.getElementById('eq-root'); }
  function fin() {
    if (window.BlackRamBills && window.BlackRamBills.fin) return window.BlackRamBills.fin();
    try { var c = sessionStorage.getItem('blackram_fin_session_v1'); return c ? JSON.parse(c) : null; } catch (e) { return null; }
  }
  function acctChip(id) {
    if (window.BlackRamBills && window.BlackRamBills.acctChip) return window.BlackRamBills.acctChip(id);
    return '';
  }
  function acctLast4(id) {
    if (window.BlackRamBills && window.BlackRamBills.acctLast4) return window.BlackRamBills.acctLast4(id);
    return '';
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

  function facts() {
    var f = st.feed && st.feed.equipment_finance;
    if (f && f.assets && f.assets.length) return f;
    return FALLBACK;
  }
  function assets() { return facts().assets || FALLBACK.assets; }
  function assetById(id) {
    var A = assets(), i;
    for (i = 0; i < A.length; i++) if (A[i].id === id) return A[i];
    return A[0];
  }

  function taxRates(method) {
    if (method === 'macrs5') return MACRS5.slice();
    if (method === 'sl5') return [0.2, 0.2, 0.2, 0.2, 0.2];
    if (method === 'sl7') return [1 / 7, 1 / 7, 1 / 7, 1 / 7, 1 / 7, 1 / 7, 1 / 7];
    if (method === 'bonus') return [1];
    return MACRS5.slice();
  }
  function taxYearDep(basis, method, yearIndex) {
    var rates = taxRates(method);
    if (yearIndex < 1 || yearIndex > rates.length) return 0;
    return r2(basis * rates[yearIndex - 1]);
  }
  function taxBookAt(basis, method, inService, ym) {
    if (ym < inService) return basis;
    var startY = Number(inService.slice(0, 4));
    var y = Number(ym.slice(0, 4));
    var m = Number(ym.slice(5, 7));
    var yearIndex = y - startY + 1;
    var rates = taxRates(method);
    var book = basis, i, annual, monthsInYear, monthInYear, startM;
    for (i = 1; i < yearIndex; i++) book = r2(book - taxYearDep(basis, method, i));
    if (yearIndex > rates.length) return 0;
    annual = taxYearDep(basis, method, yearIndex);
    startM = (y === startY) ? Number(inService.slice(5, 7)) : 1;
    monthsInYear = 12 - startM + 1;
    monthInYear = m - startM + 1;
    if (monthInYear < 1) return book;
    book = r2(book - annual * Math.min(monthInYear, monthsInYear) / monthsInYear);
    return Math.max(0, book);
  }
  function marketAt(stated, inService, ym, annualRate) {
    if (ym < inService) return stated;
    var age = (Number(ym.slice(0, 4)) - Number(inService.slice(0, 4))) * 12 + (Number(ym.slice(5, 7)) - Number(inService.slice(5, 7)));
    return r2(stated * Math.pow(1 - annualRate, age / 12));
  }

  function payDate(asset, n) {
    var first = String(asset.first_payment).slice(0, 10);
    var ym = addYm(first.slice(0, 7), n - 1);
    var day = String(asset.due_day || first.slice(8, 10)).padStart(2, '0');
    return ym + '-' + day;
  }

  function buildLoan(asset, extra, lump) {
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
        bal = r2(bal - prin);
      } else {
        interest = r2(bal * r);
        pmt = asset.payment;
        prin = r2(Math.min(bal, pmt - interest));
        bal = r2(bal - prin);
      }
      rows.push({ n: i, date: date, ym: date.slice(0, 7), payment: pmt, principal: prin, interest: interest, balance: bal, paid: true, extra: 0 });
    }
    if (asset.unpaid_principal != null && rows.length) {
      prev = rows.length > 1 ? rows[rows.length - 2].balance : r2(asset.amount_financed);
      bal = r2(asset.unpaid_principal);
      rows[rows.length - 1].balance = bal;
      rows[rows.length - 1].principal = r2(prev - bal);
      rows[rows.length - 1].interest = r2(rows[rows.length - 1].payment - rows[rows.length - 1].principal);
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
      pmt = r2(asset.payment + extra);
      if (pmt < interest) pmt = r2(interest + 0.01);
      prin = r2(Math.min(bal, pmt - interest));
      if (i >= asset.term_months && extra <= 0 && !(lump > 0)) {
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
      rows.push({ n: i, date: date, ym: date.slice(0, 7), payment: pmt, principal: prin, interest: interest, balance: bal, paid: false, extra: extra });
      if (bal <= 0.005) break;
    }
    return rows;
  }

  function loanByYm(rows, months) {
    var map = {}, last = null, i, row;
    for (i = 0; i < rows.length; i++) {
      row = rows[i];
      if (!map[row.ym] || row.balance < map[row.ym].balance) map[row.ym] = row;
    }
    return months.map(function (ym) {
      if (map[ym]) last = map[ym];
      if (!last) return { ym: ym, payment: 0, principal: 0, interest: 0, balance: null, paid: false, n: 0 };
      if (map[ym]) return map[ym];
      return { ym: ym, payment: 0, principal: 0, interest: 0, balance: last.balance, paid: last.paid, n: last.n, carry: true };
    });
  }

  function paymentsDueBy(asset, ym) {
    var first = String(asset.first_payment).slice(0, 7);
    if (ym < first) return 0;
    return (Number(ym.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + (Number(ym.slice(5, 7)) - Number(first.slice(5, 7))) + 1;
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
  function seriesFor(asset, months, extra, lump) {
    var rows = buildLoan(asset, extra, lump);
    var startBal = r2(asset.amount_financed);
    var i, ym, n, hit, bal;
    var out = [];
    for (i = 0; i < months.length; i++) {
      ym = months[i];
      n = paymentsCounted(asset, ym);
      hit = rowForMonth(rows, ym);
      bal = balanceAfter(rows, n, startBal, !!(lump && ym >= TODAY_YM));
      out.push({
        ym: ym,
        n: hit ? hit.n : n,
        date: hit ? hit.date : (ym + '-01'),
        payment: hit ? hit.payment : 0,
        principal: hit ? hit.principal : 0,
        interest: hit ? hit.interest : 0,
        loan: bal,
        market: marketAt(asset.stated_value, asset.in_service || String(asset.first_payment).slice(0, 7), ym, st.depRate),
        taxDep: 0,
        taxBook: taxBookAt(asset.stated_value, st.tax, asset.in_service || String(asset.first_payment).slice(0, 7), ym),
        paid: !!(hit && hit.paid),
        lump: false
      });
      out[i].equity = r2(out[i].market - out[i].loan);
    }
    for (i = 0; i < out.length; i++) {
      var prevBook = i ? out[i - 1].taxBook : asset.stated_value;
      out[i].taxDep = r2(Math.max(0, prevBook - out[i].taxBook));
    }
    return { asset: asset, rows: rows, months: out };
  }

  function combine(parts, months) {
    var out = [], i, j, loan, market, taxBook, taxDep, payment, principal, interest, paid;
    for (i = 0; i < months.length; i++) {
      loan = 0; market = 0; taxBook = 0; taxDep = 0; payment = 0; principal = 0; interest = 0; paid = true;
      for (j = 0; j < parts.length; j++) {
        loan += parts[j].months[i].loan;
        market += parts[j].months[i].market;
        taxBook += parts[j].months[i].taxBook;
        taxDep += parts[j].months[i].taxDep;
        payment += parts[j].months[i].payment;
        principal += parts[j].months[i].principal;
        interest += parts[j].months[i].interest;
        if (!parts[j].months[i].paid) paid = false;
      }
      out.push({
        ym: months[i],
        payment: r2(payment),
        principal: r2(principal),
        interest: r2(interest),
        loan: r2(loan),
        market: r2(market),
        taxBook: r2(taxBook),
        taxDep: r2(taxDep),
        equity: r2(market - loan),
        paid: parts.every(function (p) { return !p.months[i].payment || p.months[i].paid; })
      });
    }
    return out;
  }

  function crossover(months) {
    var i;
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
  function interestPaid(rows) {
    return r2(rows.filter(function (r) { return r.paid; }).reduce(function (a, r) { return a + r.interest; }, 0));
  }
  function interestLeft(rows) {
    return r2(rows.filter(function (r) { return !r.paid && !r.lump; }).reduce(function (a, r) { return a + r.interest; }, 0));
  }
  function yearTaxDep(asset, year) {
    var inY = Number(String(asset.in_service || asset.first_payment).slice(0, 4));
    return taxYearDep(asset.stated_value, st.tax, year - inY + 1);
  }

  function model() {
    var months = ymList(HORIZON_START, HORIZON_END);
    var extra = Math.max(0, Math.min(1000, Number(st.extra) || 0));
    var A = assets();
    var parts = A.map(function (asset) {
      var lump = (st.refund && asset.id === 'truck') ? Number(asset.pending_principal_credit || 0) : 0;
      return seriesFor(asset, months, extra, lump);
    });
    var baseParts = A.map(function (asset) { return seriesFor(asset, months, 0, 0); });
    var selected, baseSel, rows, baseRows, label;
    if (st.asset === 'truck' || st.asset === 'trailer') {
      selected = parts.filter(function (p) { return p.asset.id === st.asset; })[0];
      baseSel = baseParts.filter(function (p) { return p.asset.id === st.asset; })[0];
      rows = selected.months;
      baseRows = baseSel.months;
      label = selected.asset.name;
    } else {
      selected = { months: combine(parts, months), rows: parts.reduce(function (a, p) { return a.concat(p.rows); }, []) };
      baseSel = { months: combine(baseParts, months), rows: baseParts.reduce(function (a, p) { return a.concat(p.rows); }, []) };
      rows = selected.months;
      baseRows = baseSel.months;
      label = 'Combined Fleet';
    }
    var now = todayRow(rows);
    var cross = crossover(rows);
    var baseCross = crossover(baseRows);
    var paidInt = 0, leftInt = 0, baseLeft = 0, taxNow = 0;
    (st.asset === 'fleet' ? parts : [selected]).forEach(function (p) {
      paidInt += interestPaid(p.rows);
      leftInt += interestLeft(p.rows);
    });
    (st.asset === 'fleet' ? baseParts : [baseSel]).forEach(function (p) { baseLeft += interestLeft(p.rows); });
    (st.asset === 'fleet' ? A : [assetById(st.asset)]).forEach(function (a) { taxNow += yearTaxDep(a, 2026); });
    var monthsEarlier = 0;
    if (cross && baseCross) {
      monthsEarlier = (Number(baseCross.ym.slice(0, 4)) - Number(cross.ym.slice(0, 4))) * 12 + (Number(baseCross.ym.slice(5, 7)) - Number(cross.ym.slice(5, 7)));
    } else if (cross && !baseCross) monthsEarlier = 84;
    return {
      months: months,
      rows: rows,
      parts: parts,
      label: label,
      now: now,
      cross: cross,
      baseCross: baseCross,
      paidInt: r2(paidInt),
      leftInt: r2(leftInt),
      savedInt: r2(Math.max(0, baseLeft - leftInt)),
      monthsEarlier: monthsEarlier,
      taxNow: r2(taxNow),
      extra: extra
    };
  }

  function kpi(k, v, s, cls) {
    return '<div class="eq-kpi' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div>';
  }

  function chartSvg(M) {
    var W = 720, H = 292, l = 52, r = 16, t = 22, b = 36;
    var rows = M.rows, n = rows.length;
    var mx = 1, i;
    for (i = 0; i < n; i++) mx = Math.max(mx, rows[i].loan, rows[i].market, rows[i].taxBook);
    mx *= 1.08;
    function X(i) { return l + (W - l - r) * (n <= 1 ? 0 : i / (n - 1)); }
    function Y(v) { return t + (H - t - b) * (1 - v / mx); }
    function path(key) {
      return rows.map(function (q, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(q[key]).toFixed(1); }).join('');
    }
    var o = ['<svg class="eq-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Loan balance, estimated market value, and tax book value from Oct 2026 to Oct 2033">'];
    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var v = mx * f;
      o.push('<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="eq-grid"/>');
      o.push('<text x="' + (l - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end" class="eq-ax">' + mk(v) + '</text>');
    });
    rows.forEach(function (q, i) {
      if (q.ym.slice(5, 7) === '01' || i === 0) {
        o.push('<text x="' + X(i).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" class="eq-ax">' + (i === 0 ? ymShort(q.ym) : "'" + q.ym.slice(2, 4)) + '</text>');
      }
    });
    o.push('<path d="' + path('loan') + '" class="eq-loan"/>');
    o.push('<path d="' + path('market') + '" class="eq-mkt"/>');
    o.push('<path d="' + path('taxBook') + '" class="eq-tax"/>');
    var ti = -1, ci = -1;
    rows.forEach(function (q, i) { if (q.ym === TODAY_YM) ti = i; if (M.cross && q.ym === M.cross.ym) ci = i; });
    if (ti >= 0) {
      o.push('<line x1="' + X(ti).toFixed(1) + '" x2="' + X(ti).toFixed(1) + '" y1="' + t + '" y2="' + (H - b) + '" class="eq-today"/>');
      o.push('<text x="' + Math.min(X(ti) + 6, W - 70).toFixed(1) + '" y="' + (t + 12) + '" class="eq-lbl eq-lbl-today">Today</text>');
    }
    if (ci >= 0) {
      o.push('<circle cx="' + X(ci).toFixed(1) + '" cy="' + Y(rows[ci].market).toFixed(1) + '" r="5.5" class="eq-cross"/>');
      o.push('<text x="' + Math.min(X(ci) + 8, W - 108).toFixed(1) + '" y="' + (Y(rows[ci].market) - 8).toFixed(1) + '" class="eq-lbl eq-lbl-cross">Crossover</text>');
    }
    if (st.hover >= 0 && st.hover < n) {
      o.push('<line x1="' + X(st.hover).toFixed(1) + '" x2="' + X(st.hover).toFixed(1) + '" y1="' + t + '" y2="' + (H - b) + '" class="eq-hov"/>');
    }
    o.push('<rect class="eq-hit" x="' + l + '" y="' + t + '" width="' + (W - l - r) + '" height="' + (H - t - b) + '" fill="transparent"/>');
    o.push('</svg>');
    return o.join('');
  }

  function refreshLive() {
    var el = root(); if (!el || !el.querySelector('.eq-kpis')) { render(); return; }
    var M = model();
    var now = M.now;
    var kpis = el.querySelector('.eq-kpis');
    var eqCls = now.equity >= 0 ? 'eq-kpi-pos' : 'eq-kpi-neg';
    var crossTxt = M.cross ? ymLabel(M.cross.ym) : 'Does not cross before payoff';
    var crossSub = M.cross ? ('Market EST exceeds loan in ' + ymLabel(M.cross.ym)) : 'Estimated market value stays below the remaining loan through payoff';
    if (kpis) {
      kpis.innerHTML =
        kpi('Loan vs market', m0(now.loan) + ' / ' + m0(now.market), 'Dec 2026 EST', '') +
        kpi(now.equity >= 0 ? 'Net equity' : 'Underwater gap', m0(now.equity), 'Market EST minus loan', eqCls) +
        kpi('Equity crossover', crossTxt, crossSub, M.cross ? 'eq-kpi-pos' : 'eq-kpi-warn') +
        kpi('Interest remaining', m0(M.leftInt), m0(M.paidInt) + ' EST paid to date', '') +
        kpi('2026 tax depreciation', m0(M.taxNow), taxName() + ' EST', '');
    }
    var chart = document.getElementById('eq-chart');
    if (chart) chart.innerHTML = chartSvg(M) + tooltipHtml(M);
    var swipe = el.querySelector('.eq-swipe');
    var tblHost = el.querySelector('.eq-tbl-wrap');
    if (swipe && tblHost) {
      swipe.insertAdjacentHTML('afterend', tableHtml(M));
      swipe.remove();
      tblHost.remove();
    } else if (tblHost) tblHost.outerHTML = tableHtml(M);
    var rateLab = el.querySelector('[data-eq-rate]');
    if (rateLab && rateLab.previousElementSibling) rateLab.previousElementSibling.textContent = Math.round(st.depRate * 100) + '%';
    var extraLab = el.querySelector('[data-eq-extra]');
    if (extraLab && extraLab.previousElementSibling) extraLab.previousElementSibling.textContent = m0(st.extra) + '/mo';
    var fine = el.querySelector('.eq-controls .eq-ctrl:last-child .eq-fine');
    var truck = assetById('truck');
    if (fine) {
      fine.textContent = (st.extra || st.refund ? ('What-if: crossover ' + (M.monthsEarlier > 0 ? M.monthsEarlier + ' month' + (M.monthsEarlier === 1 ? '' : 's') + ' earlier' : M.monthsEarlier < 0 ? Math.abs(M.monthsEarlier) + ' months later' : 'same month') + '. Interest saved ' + m0(M.savedInt) + ' EST.') : 'Move the slider or apply the refund to see a sooner crossover and interest saved.') +
        (truck.pending_principal_credit_note ? ' ' + truck.pending_principal_credit_note : '');
    }
    bindChartOnly();
  }
  function bindChartOnly() {
    var chart = document.getElementById('eq-chart');
    if (!chart) return;
    var M = model();
    chart.addEventListener('mousemove', function (e) { hoverFromEvent(e, M); });
    chart.addEventListener('mouseleave', function () { st.hover = -1; var tip = chart.querySelector('.eq-tip'); if (tip) tip.hidden = true; });
    chart.addEventListener('touchstart', function (e) { hoverFromEvent(e, M); }, { passive: true });
    chart.addEventListener('touchmove', function (e) { hoverFromEvent(e, M); }, { passive: true });
  }

  function tooltipHtml(M) {
    if (st.hover < 0 || !M.rows[st.hover]) return '<div class="eq-tip" hidden></div>';
    var q = M.rows[st.hover];
    return '<div class="eq-tip" role="status"><b>' + ymLabel(q.ym) + '</b>' +
      '<span>Loan ' + m0(q.loan) + '</span><span>Market EST ' + m0(q.market) + '</span>' +
      '<span class="' + (q.equity >= 0 ? 'eq-pos' : 'eq-neg') + '">Equity ' + m0(q.equity) + '</span>' +
      '<span>Tax book ' + m0(q.taxBook) + '</span></div>';
  }

  function annualRows(M) {
    var years = [], i, y, start, end, slice, last;
    for (i = 0; i < 7; i++) {
      start = i * 12;
      end = i === 6 ? M.rows.length : Math.min(M.rows.length, start + 12);
      slice = M.rows.slice(start, end);
      if (!slice.length) break;
      last = slice[slice.length - 1];
      y = {
        label: 'Year ' + (i + 1) + ' | ' + ymLabel(slice[0].ym) + ' - ' + ymLabel(last.ym),
        payment: 0, principal: 0, interest: 0, taxDep: 0,
        loan: last.loan, market: last.market, taxBook: last.taxBook, equity: last.equity,
        paid: slice.every(function (q) { return q.ym < TODAY_YM; })
      };
      slice.forEach(function (q) { y.payment += q.payment; y.principal += q.principal; y.interest += q.interest; y.taxDep += q.taxDep; });
      years.push(y);
    }
    return years;
  }

  function tableHtml(M) {
    var annual = st.table !== 'month';
    var rows = annual ? annualRows(M) : M.rows.map(function (q) {
      return { label: ymLabel(q.ym), payment: q.payment, principal: q.principal, interest: q.interest, loan: q.loan, market: q.market, equity: q.equity, taxDep: q.taxDep, taxBook: q.taxBook, paid: q.paid, today: q.ym === TODAY_YM, cross: M.cross && q.ym === M.cross.ym };
    });
    var body = rows.map(function (q) {
      var cls = q.paid ? 'eq-paid-r' : q.today ? 'eq-today-r' : q.cross ? 'eq-cross-r' : '';
      return '<tr class="' + cls + '"><td>' + esc(q.label) + (q.paid ? ' <i>Paid</i>' : '') + '</td><td>' + m2(q.payment) + '</td><td>' + m2(q.principal) + '</td><td>' + m2(q.interest) + '</td><td>' + m2(q.loan) + '</td><td>' + m2(q.market) + '</td><td class="' + (q.equity >= 0 ? 'eq-pos' : 'eq-neg') + '">' + m2(q.equity) + '</td><td>' + m2(q.taxDep) + '</td><td>' + m2(q.taxBook) + '</td></tr>';
    }).join('');
    return '<p class="eq-swipe">Swipe sideways for every column.</p><div class="eq-tbl-wrap' + (annual ? '' : ' eq-tbl-full') + '"><table class="eq-tbl"><thead><tr><th>Period</th><th>Payment</th><th>Principal</th><th>Interest</th><th>Loan bal.</th><th>Market EST</th><th>Net equity</th><th>Tax depr.</th><th>Tax book</th></tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function taxName() {
    return { macrs5: 'MACRS 5-Yr', sl5: 'Straight-line 5-Yr', sl7: 'Straight-line 7-Yr', bonus: 'Section 179 / Bonus' }[st.tax] || 'MACRS 5-Yr';
  }

  function render() {
    var el = root(); if (!el) return;
    if (!st.feed && !st.err) {
      el.innerHTML = '<section class="eq-card"><p class="eq-fine">Loading equipment and loan facts...</p></section>';
      return;
    }
    var M = model();
    var now = M.now;
    var eqCls = now.equity >= 0 ? 'eq-kpi-pos' : 'eq-kpi-neg';
    var crossTxt = M.cross ? ymLabel(M.cross.ym) : 'Does not cross before payoff';
    var crossSub = M.cross ? ('Market EST exceeds loan in ' + ymLabel(M.cross.ym)) : 'Estimated market value stays below the remaining loan through payoff';
    var truck = assetById('truck');
    el.innerHTML =
      '<div class="eq-top"><div><div class="eq-kick">Sand Lily Pad LLC | Black Ram Logistics</div><h2>Loan Amortization vs Depreciation</h2></div><span class="eq-est">EST</span></div>' +
      '<p class="eq-lead">Remaining loan balance against estimated resale value and tax book value for the hotshot rig. Schedules use printed APR and billed payments. Lenders charge simple interest figured daily, so every figure is EST. Not a payoff quote and not tax advice.</p>' +
      '<div class="eq-switch" role="tablist" aria-label="Asset filter">' +
        [['fleet', 'Combined Fleet'], ['truck', '2026 Ram 3500 (Chase)'], ['trailer', '2027 Big Tex Trailer (Synchrony)']].map(function (p) {
          return '<button type="button" class="eq-pill' + (st.asset === p[0] ? ' is-on' : '') + '" data-eq-asset="' + p[0] + '" role="tab" aria-selected="' + (st.asset === p[0] ? 'true' : 'false') + '">' + p[1] + '</button>';
        }).join('') +
      '</div>' +
      loanHeadHtml() +
      '<div class="eq-kpis">' +
        kpi('Loan vs market', m0(now.loan) + ' / ' + m0(now.market), 'Dec 2026 EST', '') +
        kpi(now.equity >= 0 ? 'Net equity' : 'Underwater gap', m0(now.equity), 'Market EST minus loan', eqCls) +
        kpi('Equity crossover', crossTxt, crossSub, M.cross ? 'eq-kpi-pos' : 'eq-kpi-warn') +
        kpi('Interest remaining', m0(M.leftInt), m0(M.paidInt) + ' EST paid to date', '') +
        kpi('2026 tax depreciation', m0(M.taxNow), taxName() + ' EST', '') +
      '</div>' +
      '<section class="eq-card">' +
        '<div class="eq-card-h"><h3>Dual-curve schedule</h3><span>Oct 2026 - Oct 2033</span></div>' +
        '<div class="eq-chart" id="eq-chart">' + chartSvg(M) + tooltipHtml(M) + '</div>' +
        '<div class="eq-leg"><span><i class="eq-i-loan"></i>Remaining loan</span><span><i class="eq-i-mkt"></i>Market / resale EST</span><span><i class="eq-i-tax"></i>Tax book EST</span><span><i class="eq-i-today"></i>Today Dec 2026</span></div>' +
      '</section>' +
      '<section class="eq-card eq-controls">' +
        '<div class="eq-ctrl"><label>Market depreciation preset</label><div class="eq-switch">' +
          [['conservative', 'Conservative 12%'], ['realistic', 'Realistic 18%'], ['heavy', 'Heavy-use 24%']].map(function (p) {
            return '<button type="button" class="eq-pill' + (st.preset === p[0] ? ' is-on' : '') + '" data-eq-preset="' + p[0] + '">' + p[1] + '</button>';
          }).join('') +
        '</div>' +
        '<label class="eq-slide">Annual depreciation EST <b>' + Math.round(st.depRate * 100) + '%</b><input type="range" min="6" max="30" step="1" value="' + Math.round(st.depRate * 100) + '" data-eq-rate aria-label="Annual market depreciation rate"></label></div>' +
        '<div class="eq-ctrl"><label>Tax method (planning EST)</label><div class="eq-switch">' +
          [['macrs5', 'MACRS 5-Yr'], ['sl5', 'Straight-line 5-Yr'], ['sl7', 'Straight-line 7-Yr'], ['bonus', 'Section 179 / Bonus']].map(function (p) {
            return '<button type="button" class="eq-pill' + (st.tax === p[0] ? ' is-on' : '') + '" data-eq-tax="' + p[0] + '">' + p[1] + '</button>';
          }).join('') +
        '</div><p class="eq-fine">MACRS 5-year is the usual recovery for heavy trucks and trailers in commercial hauling (20%, 32%, 19.2%, 11.52%, 11.52%, 5.76%). Tax book uses stated / insured value as the depreciable basis EST.</p></div>' +
        '<div class="eq-ctrl"><label class="eq-slide">Extra principal <b>' + m0(st.extra) + '/mo</b><input type="range" min="0" max="1000" step="25" value="' + st.extra + '" data-eq-extra aria-label="Extra monthly principal"></label>' +
        '<label class="eq-check"><input type="checkbox" data-eq-refund' + (st.refund ? ' checked' : '') + '> Apply pending ' + m2(truck.pending_principal_credit || 5875) + ' cancelled warranty refund to Ram principal</label>' +
        '<p class="eq-fine">' + (st.extra || st.refund ? ('What-if: crossover ' + (M.monthsEarlier > 0 ? M.monthsEarlier + ' month' + (M.monthsEarlier === 1 ? '' : 's') + ' earlier' : M.monthsEarlier < 0 ? Math.abs(M.monthsEarlier) + ' months later' : 'same month') + '. Interest saved ' + m0(M.savedInt) + ' EST.') : 'Move the slider or apply the refund to see a sooner crossover and interest saved.') +
        (truck.pending_principal_credit_note ? ' ' + esc(truck.pending_principal_credit_note) : '') + '</p></div>' +
      '</section>' +
      '<section class="eq-card">' +
        '<div class="eq-card-h"><h3>Amortization vs depreciation table</h3>' +
        '<div class="eq-switch"><button type="button" class="eq-pill' + (st.table !== 'month' ? ' is-on' : '') + '" data-eq-table="annual">Annual summary</button>' +
        '<button type="button" class="eq-pill' + (st.table === 'month' ? ' is-on' : '') + '" data-eq-table="month">Full 84-month schedule</button></div></div>' +
        tableHtml(M) +
        '<p class="eq-fine">Months 1-2 are marked Paid from the logged Chase and Synchrony payments. Later rows are EST. Trailer billed payment is $434.84, about $2.20 above textbook 13.24% amortization. Ram unpaid principal $93,150.78 as of 12/05/26 anchors the Chase balance.</p>' +
      '</section>';
    bind();
  }

  function hoverFromEvent(ev, M) {
    var svg = document.querySelector('#eq-chart .eq-svg');
    if (!svg) return;
    var box = svg.getBoundingClientRect();
    var x = (('touches' in ev && ev.touches[0]) ? ev.touches[0].clientX : ev.clientX) - box.left;
    var W = 720, l = 52, r = 16;
    var rel = (x / box.width * W - l) / (W - l - r);
    var i = Math.round(rel * (M.rows.length - 1));
    st.hover = Math.max(0, Math.min(M.rows.length - 1, i));
    var tip = document.querySelector('#eq-chart .eq-tip');
    if (tip) {
      var q = M.rows[st.hover];
      tip.hidden = false;
      tip.innerHTML = '<b>' + ymLabel(q.ym) + '</b><span>Loan ' + m0(q.loan) + '</span><span>Market EST ' + m0(q.market) + '</span><span class="' + (q.equity >= 0 ? 'eq-pos' : 'eq-neg') + '">Equity ' + m0(q.equity) + '</span><span>Tax book ' + m0(q.taxBook) + '</span>';
    }
  }

  function bind() {
    var el = root(); if (!el) return;
    el.querySelectorAll('[data-eq-asset]').forEach(function (b) { b.addEventListener('click', function () { st.asset = b.getAttribute('data-eq-asset'); savePrefs(); render(); }); });
    el.querySelectorAll('[data-eq-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        st.preset = b.getAttribute('data-eq-preset');
        st.depRate = PRESETS[st.preset] || 0.18;
        savePrefs(); render();
      });
    });
    el.querySelectorAll('[data-eq-tax]').forEach(function (b) { b.addEventListener('click', function () { st.tax = b.getAttribute('data-eq-tax'); savePrefs(); render(); }); });
    el.querySelectorAll('[data-eq-table]').forEach(function (b) { b.addEventListener('click', function () { st.table = b.getAttribute('data-eq-table'); savePrefs(); render(); }); });
    var rate = el.querySelector('[data-eq-rate]');
    if (rate) {
      rate.addEventListener('input', function () { st.depRate = Number(rate.value) / 100; st.preset = 'custom'; savePrefs(); refreshLive(); });
      rate.addEventListener('change', function () { st.depRate = Number(rate.value) / 100; st.preset = 'custom'; savePrefs(); render(); });
    }
    var extra = el.querySelector('[data-eq-extra]');
    if (extra) {
      extra.addEventListener('input', function () { st.extra = Number(extra.value); savePrefs(); refreshLive(); });
      extra.addEventListener('change', function () { st.extra = Number(extra.value); savePrefs(); render(); });
    }
    var refund = el.querySelector('[data-eq-refund]');
    if (refund) refund.addEventListener('change', function () { st.refund = !!refund.checked; savePrefs(); render(); });
    var chart = document.getElementById('eq-chart');
    if (chart) {
      var M = model();
      chart.addEventListener('mousemove', function (e) { hoverFromEvent(e, M); });
      chart.addEventListener('mouseleave', function () { st.hover = -1; var tip = chart.querySelector('.eq-tip'); if (tip) tip.hidden = true; });
      chart.addEventListener('touchstart', function (e) { hoverFromEvent(e, M); }, { passive: true });
      chart.addEventListener('touchmove', function (e) { hoverFromEvent(e, M); }, { passive: true });
    }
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
      '#eq-root{display:block;max-width:1180px}' +
      '.eq-top{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin:4px 2px 8px}' +
      '.eq-top h2{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:26px;line-height:1.15;color:var(--c-text-1,#f7f4ee)}' +
      '.eq-kick{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--c-text-3,#9a948a)}' +
      '.eq-est{flex:none;padding:4px 10px;border-radius:999px;background:rgba(232,163,23,.16);color:#f6d48a;font-size:12px;font-weight:800}' +
      '.eq-lead,.eq-fine{font-size:13px;line-height:1.45;color:var(--c-text-3,#9a948a);margin:0 0 12px}' +
      '.eq-switch{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}' +
      '.eq-pill{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--c-line,rgba(255,255,255,.07));background:#13111a;color:#d4cec4;font:700 13px var(--body,Archivo,sans-serif);cursor:pointer}' +
      '.eq-pill.is-on{color:#f7f4ee;background:rgba(141,108,240,.2);border-color:rgba(228,178,60,.55);box-shadow:inset 0 0 0 1px rgba(228,178,60,.35)}' +
      '.eq-kpis{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}' +
      '.eq-kpi{background:#14121a;border:1px solid var(--c-line,rgba(255,255,255,.07));border-radius:16px;padding:12px;min-width:0}' +
      '.eq-kpi span{display:block;font-size:10px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#9a948a}' +
      '.eq-kpi b{display:block;margin-top:4px;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:20px;line-height:1.15;color:#f7f4ee;font-variant-numeric:tabular-nums}' +
      '.eq-kpi small{display:block;margin-top:4px;font-size:12px;color:#b7b1a6}' +
      '.eq-kpi-pos{background:rgba(47,191,122,.12);border-color:transparent}.eq-kpi-pos b{color:#7ddeb0}' +
      '.eq-kpi-neg{background:rgba(225,91,80,.14);border-color:transparent}.eq-kpi-neg b{color:#ffc9c2}' +
      '.eq-kpi-warn{background:rgba(232,163,23,.14);border-color:transparent}.eq-kpi-warn b{color:#f6d48a}' +
      '.eq-card{background:#13111a;border:1px solid var(--c-line,rgba(255,255,255,.07));border-radius:18px;padding:14px;margin:0 0 12px}' +
      '.eq-card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 8px}' +
      '.eq-card-h h3{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:18px}' +
      '.eq-card-h span{font-size:12px;color:#9a948a;font-weight:700}' +
      '.eq-chart{position:relative}' +
      '.eq-svg{width:100%;height:auto;display:block}' +
      '.eq-grid{stroke:rgba(255,255,255,.07);stroke-width:1}.eq-ax{fill:#9a948a;font-size:11px;font-weight:700;font-family:var(--body,Archivo,sans-serif)}' +
      '.eq-loan{fill:none;stroke:#E8A317;stroke-width:2.6;stroke-linecap:round}' +
      '.eq-mkt{fill:none;stroke:#2FBF7A;stroke-width:2.6;stroke-linecap:round}' +
      '.eq-tax{fill:none;stroke:#b9a4ff;stroke-width:2.2;stroke-dasharray:6 5}' +
      '.eq-today{stroke:#f7f4ee;stroke-width:1.2;stroke-dasharray:3 4;opacity:.7}' +
      '.eq-hov{stroke:#E4B23C;stroke-width:1}' +
      '.eq-cross{fill:#E4B23C;stroke:#0b0a0e;stroke-width:2}' +
      '.eq-lbl{font-size:11px;font-weight:800;font-family:var(--body,Archivo,sans-serif)}' +
      '.eq-lbl-today{fill:#f7f4ee}.eq-lbl-cross{fill:#E4B23C}' +
      '.eq-leg{display:flex;flex-wrap:wrap;gap:10px 14px;font-size:12px;color:#d4cec4;margin-top:8px}' +
      '.eq-leg i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}' +
      '.eq-i-loan{background:#E8A317}.eq-i-mkt{background:#2FBF7A}.eq-i-tax{background:#b9a4ff}.eq-i-today{background:#f7f4ee}' +
      '.eq-tip{position:absolute;right:8px;top:8px;min-width:160px;padding:8px 10px;border-radius:12px;background:rgba(11,10,14,.92);border:1px solid rgba(228,178,60,.35);display:flex;flex-direction:column;gap:2px;font-size:12px;color:#f7f4ee}' +
      '.eq-tip[hidden]{display:none!important}.eq-tip b{font-size:13px}' +
      '.eq-pos{color:#7ddeb0}.eq-neg{color:#ffc9c2}' +
      '.eq-controls{display:grid;gap:14px}' +
      '.eq-ctrl label{display:block;font-size:12px;font-weight:800;color:#d4cec4;margin:0 0 8px}' +
      '.eq-slide{display:flex;flex-direction:column;gap:6px}' +
      '.eq-slide input[type=range]{width:100%;accent-color:#E4B23C;min-height:44px}' +
      '.eq-check{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:700}' +
      '.eq-check input{width:20px;height:20px;accent-color:#E4B23C;flex:none}' +
      '.eq-swipe{display:none;font-size:12px;color:#9a948a;margin:0 0 6px}' +
      '.eq-tbl-wrap{overflow:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--c-line,rgba(255,255,255,.07));border-radius:12px;max-height:none;max-width:100%}' +
      '.eq-tbl-full{max-height:480px}' +
      '.eq-tbl{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}' +
      '.eq-tbl th{position:sticky;top:0;background:#1a1722;color:#d4cec4;font-weight:800;text-align:right;padding:8px 6px;white-space:nowrap}' +
      '.eq-tbl td{text-align:right;padding:7px 6px;border-top:1px solid var(--c-line,rgba(255,255,255,.07));color:#d4cec4;white-space:nowrap}' +
      '.eq-tbl th:first-child,.eq-tbl td:first-child{text-align:left}' +
      '.eq-tbl td i{font-style:normal;color:#7ddeb0;font-weight:800;font-size:10px;margin-left:4px}' +
      '.eq-paid-r td{background:rgba(47,191,122,.06);color:#9a948a}' +
      '.eq-today-r td{background:rgba(228,178,60,.10);color:#f7f4ee;font-weight:800}' +
      '.eq-cross-r td{background:rgba(47,191,122,.10)}' +
      '@media(min-width:800px){.eq-kpis{grid-template-columns:repeat(5,minmax(0,1fr))}.eq-kpi b{font-size:22px}.eq-controls{grid-template-columns:1fr 1fr}.eq-controls .eq-ctrl:last-child{grid-column:1/-1}}' +
      '.eq-loan-heads{display:grid;grid-template-columns:1fr;gap:8px;margin:0 0 12px}' +
      '.eq-loan-card{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:16px;background:#13111a;border:1px solid var(--c-line,rgba(255,255,255,.07))}' +
      '@media(max-width:520px){.eq-loan-card{flex-direction:column;align-items:flex-start}}' +
      '.eq-loan-k{font-family:var(--font-display,"Archivo Black",sans-serif);font-size:16px;color:#f7f4ee}' +
      '.eq-loan-end{margin-top:2px;font-size:12px;font-weight:700;color:#9a948a}' +
      '@media(min-width:800px){.eq-loan-heads{grid-template-columns:1fr 1fr}}' +
      '@media(max-width:799px){.eq-top h2{font-size:22px}.eq-kpi b{font-size:18px}.eq-tbl{font-size:11px}.eq-swipe{display:block}.eq-loan-heads{grid-template-columns:1fr}}';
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

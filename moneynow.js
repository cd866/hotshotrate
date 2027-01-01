/* Black Ram Logistics - Money now (v375).
   Daily funds cockpit: Bluevine, after-ACH cash, card owed, owed to Ben,
   LT deposit when the PIN payload has it, loads due, upcoming bills,
   cash runway, a 30-day forecast, payables, receivables, deposit match
   prompts, and expense categories by month.
   PIN-gated dollars come from the relay /financials session already loaded
   by Finance. Public feed expenses can show category totals without the PIN.
   Never labels the Bluevine figure Estimate or EST. No Pending pill on the
   balance. DEF stays its own line. Other costs stay as separate rows.
   The Bulk claim settlement is not income. Plain ASCII. */
(function () {
  'use strict';

  var FIN_KEY = 'blackram_fin_session_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var asked = false;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pin() {
    try { return !!(localStorage.getItem(PIN_KEY) || '').trim(); } catch (e) { return false; }
  }
  function payload() {
    if (window.BlackRamApp && window.BlackRamApp.financePayload) {
      var live = window.BlackRamApp.financePayload();
      if (live) return live;
    }
    try {
      var raw = sessionStorage.getItem(FIN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '-';
    var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < -0.004 ? '-$' : '$') + a;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function addDays(iso, n) {
    var t = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n);
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function daysBetween(a, b) {
    var A = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
    var B = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
    return Math.round((B - A) / 86400000);
  }
  function md(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    if (p.length < 3) return '';
    return (MON[+p[1] - 1] || '') + ' ' + (+p[2]);
  }
  function monYear(ym) {
    if (!ym || ym.length < 7) return ym || '';
    return (MON[+ym.slice(5, 7) - 1] || ym) + ' ' + ym.slice(0, 4);
  }
  function ensureFin() {
    if (asked) return;
    if (!pin()) return;
    asked = true;
    if (window.BlackRamApp && window.BlackRamApp.fetchFinance) {
      try { window.BlackRamApp.fetchFinance(false); } catch (e) { /* ignore */ }
    }
    var BL = window.BlackRamBills;
    if (BL && BL.ensure) { try { BL.ensure(null); } catch (e2) { /* ignore */ } }
  }
  function availOf(d) {
    var acct = d && d.account;
    if (!acct) return null;
    var n = acct.available_balance != null ? acct.available_balance : acct.available;
    return num(n);
  }
  function afterAch(d) {
    if (window.BlackRamApp && window.BlackRamApp.afterAch) return window.BlackRamApp.afterAch(d);
    return { total: 0, after: null };
  }
  function accuracyHtml(d) {
    if (window.BlackRamApp && window.BlackRamApp.bankAccuracyHtml) return window.BlackRamApp.bankAccuracyHtml(d);
    return '';
  }
  function afterAchHtml(d) {
    if (window.BlackRamApp && window.BlackRamApp.afterAchHtml) return window.BlackRamApp.afterAchHtml(d, 'fin-after-ach-sm');
    return '';
  }
  function isSettlement(t) {
    if (window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(t)) return true;
    var blob = String((t && (t.desc || t.bank_text || t.category || t.payer || t.title)) || '');
    return /bulk environmental|claim settlement|mirror claim|damage claim/i.test(blob);
  }
  function claimRows(d) {
    if (window.BlackRamApp && window.BlackRamApp.claimReceivables) return window.BlackRamApp.claimReceivables(d) || [];
    return [];
  }
  function isTransfer(t) {
    var blob = String((t && (t.desc || t.category || t.kind)) || '');
    return /internal transfer|transfer to savings|between company/i.test(blob);
  }
  function unpaidIncome(d) {
    return ((d && d.income) || []).filter(function (i) {
      var s = String((i && i.status) || '').toLowerCase();
      return i && s !== 'received' && s !== 'paid' && num(i.amount) != null && !isSettlement(i);
    });
  }
  function feedUnpaid(f) {
    var out = [];
    ((f && f.months) || []).forEach(function (m) {
      (m.loads || []).forEach(function (l) {
        var st = String(l.pay_status || '').toLowerCase();
        if (st !== 'unpaid') return;
        out.push(l);
      });
    });
    return out;
  }
  function cardOwed(d) {
    var ax = d && d.accounting && d.accounting.bills && d.accounting.bills.amex;
    if (ax && num(ax.total) != null) return { amount: num(ax.total), asOf: ax.as_of || '', src: 'Company card' };
    if (ax && num(ax.due) != null) return { amount: num(ax.due), asOf: ax.as_of || '', src: 'Company card' };
    var t = d && d.fuel_paydown && d.fuel_paydown.totals;
    if (t && num(t.card_balance) != null) return { amount: num(t.card_balance), asOf: t.card_balance_as_of || '', src: 'Fuel card' };
    return null;
  }
  function owedAll(d) {
    var all = d && d.fuel_paydown && d.fuel_paydown.owed_to_ben_all;
    if (all && typeof all === 'object') return all;
    var root = d && d.owed_to_ben;
    return root && typeof root === 'object' ? root : null;
  }
  function owedBen(d) {
    var all = owedAll(d);
    if (all && num(all.owed_to_ben) != null) return num(all.owed_to_ben);
    var t = d && d.fuel_paydown && d.fuel_paydown.totals;
    if (t && num(t.still_owed_to_ben) != null) return num(t.still_owed_to_ben);
    return null;
  }
  function fuelOwedBen(d) {
    var all = owedAll(d);
    var sub = all && (all.fuel_subline || (d.fuel_paydown && d.fuel_paydown.fuel_subline));
    if (sub && num(sub.owed_to_ben_fuel) != null) return num(sub.owed_to_ben_fuel);
    var t = d && d.fuel_paydown && d.fuel_paydown.totals;
    if (t && num(t.still_owed_to_ben) != null) return num(t.still_owed_to_ben);
    if (t && num(t.fuel_used) != null && num(t.paid_back_to_ben) != null) return num(t.fuel_used) - num(t.paid_back_to_ben);
    var root = d && d.owed_to_ben;
    if (root && typeof root === 'object' && num(root.owed_to_ben_fuel) != null) return num(root.owed_to_ben_fuel);
    return null;
  }
  function benLines(d) {
    var all = owedAll(d);
    var lines = all && (all.lines || all.breakdown || all.items);
    return Array.isArray(lines) ? lines : [];
  }
  function ltDeposit(d) {
    if (!d) return null;
    var direct = [d.lt_deposit, d.intl_lt_deposit, d.penske_deposit, d.lt_down_payment];
    var i, n;
    for (i = 0; i < direct.length; i++) {
      n = num(direct[i] && direct[i].amount != null ? direct[i].amount : direct[i]);
      if (n != null) return { amount: n, due: (direct[i] && (direct[i].due || direct[i].date)) || '', label: 'LT deposit' };
    }
    var fp = d.fuel_paydown || {};
    n = num(fp.lt_deposit && fp.lt_deposit.amount != null ? fp.lt_deposit.amount : fp.lt_deposit);
    if (n != null) return { amount: n, due: (fp.lt_deposit && fp.lt_deposit.due) || '', label: 'LT deposit' };
    var bags = [].concat(d.payables || [], d.off_bank || [], (d.loans && d.loans.others) || []);
    for (i = 0; i < bags.length; i++) {
      var row = bags[i] || {};
      var blob = String(row.label || row.payee || row.name || row.id || '');
      if (/lt|international|penske/i.test(blob) && /deposit|down/i.test(blob)) {
        n = num(row.amount);
        if (n != null) return { amount: n, due: row.next || row.due || row.date || '', label: 'LT deposit' };
      }
    }
    return null;
  }
  function billsOf(d) {
    var t = todayIso();
    var end = addDays(t, 30);
    var rows = [];
    ((d && d.bills) || []).forEach(function (b) {
      if (!b || String(b.status || '').toLowerCase() === 'paid') return;
      var date = String(b.next || '').slice(0, 10);
      var amt = num(b.amount);
      if (!date || amt == null) return;
      rows.push({
        who: b.payee || b.label || 'Bill',
        amount: amt,
        date: date,
        overdue: date < t,
        in30: date <= end
      });
    });
    rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return rows;
  }
  function receivablesOf(d, f) {
    var t = todayIso();
    var rows = [];
    unpaidIncome(d).forEach(function (i) {
      var delivered = String(i.delivered || '').slice(0, 10);
      rows.push({
        broker: i.payer || 'Broker',
        amount: num(i.amount),
        delivered: delivered,
        expected: String(i.expected || '').slice(0, 10),
        age: delivered ? daysBetween(delivered, t) : null,
        kind: 'load'
      });
    });
    if (!rows.length) {
      feedUnpaid(f).forEach(function (l) {
        var delivered = String(l.delivered_date || l.delivery_date || l.date || '').slice(0, 10);
        rows.push({
          broker: l.broker || 'Broker',
          amount: num(l.net_due),
          delivered: delivered,
          expected: '',
          age: delivered ? daysBetween(delivered, t) : null,
          kind: 'load',
          load: l.load_no || ''
        });
      });
    }
    var rec = d && d.receivables && d.receivables.items;
    (rec || []).forEach(function (it) {
      var s = String((it && it.status) || '').toLowerCase();
      if (s === 'received' || s === 'paid') return;
      if (isSettlement(it)) return;
      rows.push({
        broker: it.payer || it.title || 'Receivable',
        amount: num(it.amount),
        delivered: String(it.expected_date || '').slice(0, 10),
        expected: String(it.expected_date || '').slice(0, 10),
        age: null,
        kind: it.kind === 'loan_credit' ? 'loan' : 'cash'
      });
    });
    rows.sort(function (a, b) { return (b.age || 0) - (a.age || 0); });
    return rows;
  }
  function payablesOf(d) {
    var rows = billsOf(d).map(function (b) {
      return { who: b.who, amount: b.amount, date: b.date, overdue: b.overdue, kind: 'bill' };
    });
    var ben = owedBen(d);
    var all = owedAll(d);
    if (ben != null && ben > 0.004) {
      rows.push({
        who: all ? 'Ben, owed' : 'Ben, fuel',
        amount: ben,
        date: '',
        overdue: false,
        kind: 'fuel',
        lines: all ? benLines(d) : []
      });
    }
    var lt = ltDeposit(d);
    if (lt && !all) rows.push({ who: 'Ben, LT deposit', amount: lt.amount, date: lt.due, overdue: lt.due && lt.due < todayIso(), kind: 'lt' });
    var card = cardOwed(d);
    if (card && card.amount > 0.004) rows.push({ who: card.src, amount: card.amount, date: '', overdue: false, kind: 'card' });
    return rows;
  }
  function runwayInfo(d) {
    var BW = window.BlackRamBillWaterfall;
    var R = null;
    if (BW && BW.runway) { try { R = BW.runway(); } catch (e) { R = null; } }
    var start = availOf(d);
    var ach = afterAch(d);
    if (ach && ach.after != null) start = ach.after;
    if (start == null && R && R.start != null) start = R.start;
    var bills30 = billsOf(d).filter(function (b) { return b.in30; });
    var burn = 0;
    bills30.forEach(function (b) { burn += b.amount; });
    var days = null;
    if (R && R.shortAt && R.t) days = Math.max(0, daysBetween(R.t, R.shortAt.date));
    else if (start != null && burn > 0.5) days = Math.max(0, Math.floor(start / (burn / 30)));
    else if (start != null && start > 0) days = 30;
    if (days != null && days > 90) days = 90;
    return { start: start, days: days, plus: days === 90, runway: R, burn30: burn };
  }
  function forecast30(d) {
    var t = todayIso();
    var end = addDays(t, 30);
    var start = availOf(d);
    var ach = afterAch(d);
    if (ach && ach.after != null) start = ach.after;
    if (start == null && d && d.projection && num(d.projection.start) != null) start = num(d.projection.start);
    if (start == null) return null;
    var events = [];
    unpaidIncome(d).forEach(function (i) {
      var date = String(i.expected || '').slice(0, 10);
      var amt = num(i.amount);
      if (!date || amt == null || date > end) return;
      events.push({ date: date < t ? t : date, amt: amt, name: i.payer || 'Load pay', inn: true });
    });
    billsOf(d).forEach(function (b) {
      if (!b.in30 && !b.overdue) return;
      events.push({ date: b.date < t ? t : b.date, amt: -b.amount, name: b.who, inn: false });
    });
    /* Fuel owed to Ben is a payable with no scheduled date, so it stays off the dated forecast. */
    events.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (b.amt - a.amt); });
    var run = start, low = { date: t, bal: start };
    events.forEach(function (e) {
      run = Math.round((run + e.amt) * 100) / 100;
      if (run < low.bal) low = { date: e.date, bal: run };
    });
    var projLow = d && d.projection && d.projection.low30;
    if (projLow && num(projLow.balance) != null && num(projLow.balance) < low.bal) {
      low = { date: String(projLow.date || t).slice(0, 10), bal: num(projLow.balance) };
    }
    return { start: start, endBal: run, low: low, events: events, end: end };
  }
  function depositsOf(d) {
    return ((d && d.transactions) || []).filter(function (t) {
      var amt = num(t.amount);
      if (amt == null || amt <= 0.004) return false;
      if (isSettlement(t) || isTransfer(t)) return false;
      return true;
    }).slice(0, 12);
  }
  function matchDeposit(dep, unpaid) {
    var amt = num(dep.amount);
    if (amt == null) return null;
    var i, j, a, b;
    for (i = 0; i < unpaid.length; i++) {
      a = num(unpaid[i].amount);
      if (a != null && Math.abs(a - amt) < 0.03) return { loads: [unpaid[i]], extra: 0 };
    }
    for (i = 0; i < unpaid.length; i++) {
      for (j = i + 1; j < unpaid.length; j++) {
        a = num(unpaid[i].amount); b = num(unpaid[j].amount);
        if (a == null || b == null) continue;
        var sum = Math.round((a + b) * 100) / 100;
        if (Math.abs(sum - amt) < 0.05) return { loads: [unpaid[i], unpaid[j]], extra: 0 };
        if (amt - sum > 0.05 && amt - sum < 400) return { loads: [unpaid[i], unpaid[j]], extra: Math.round((amt - sum) * 100) / 100 };
      }
    }
    return null;
  }
  function reconcileRows(d) {
    var unpaid = unpaidIncome(d);
    var out = [];
    depositsOf(d).forEach(function (dep) {
      var hit = matchDeposit(dep, unpaid);
      if (!hit) return;
      out.push({ dep: dep, hit: hit });
    });
    return out;
  }
  function isDefCat(cat, vendor) {
    var c = String(cat || '').toLowerCase();
    if (c === 'def') return true;
    return /\bdef\b|blue\s*def|diesel exhaust/i.test(String(vendor || '') + ' ' + c);
  }
  function catLabel(cat, vendor) {
    if (isDefCat(cat, vendor)) return 'DEF';
    var c = String(cat || '').trim();
    if (!c) return vendor || 'Uncategorized';
    if (/^other$/i.test(c) || /^misc/i.test(c)) return vendor ? String(vendor) : c;
    if (window.BlackRamApp && window.BlackRamApp.catName) return window.BlackRamApp.catName(c);
    return c;
  }
  function expenseMonths(d, f) {
    var by = {};
    function add(month, cat, vendor, amount) {
      if (!month || amount == null) return;
      if (!by[month]) by[month] = { cats: {}, lines: [] };
      var label = catLabel(cat, vendor);
      var otherish = /^other$/i.test(String(cat || '')) || /^misc/i.test(String(cat || ''));
      if (otherish) {
        by[month].lines.push({ label: vendor || label, amount: amount, cat: label });
      } else {
        by[month].cats[label] = Math.round(((by[month].cats[label] || 0) + amount) * 100) / 100;
      }
    }
    var acc = d && d.accounting && d.accounting.expenses;
    if (acc && acc.length) {
      acc.forEach(function (e) {
        add(String(e.date || '').slice(0, 7), e.cat || e.category, e.vendor, num(e.amount));
      });
    } else {
      ((f && f.months) || []).forEach(function (m) {
        (m.expenses || []).forEach(function (e) {
          add(m.month, e.category, e.vendor, num(e.amount));
        });
      });
    }
    return by;
  }
  function tile(label, value, sub, go, tone) {
    return '<button type="button" class="mn-tile' + (tone ? ' mn-' + tone : '') + '" data-mn-go="' + esc(go || 'fin') + '">' +
      '<span>' + esc(label) + '</span><b>' + value + '</b>' +
      (sub ? '<small>' + sub + '</small>' : '') + '</button>';
  }
  function lockCard(title) {
    return '<section class="td-card mn-card" id="mn-now" aria-label="' + esc(title) + '">' +
      '<div class="td-h-row"><h2 class="td-h">' + esc(title) + '</h2></div>' +
      '<p class="td-fine">Enter the app PIN in Finance to see bank cash, payables, and the 30-day forecast.</p>' +
      '<button type="button" class="td-btn" data-mn-go="fin">Open Finance</button></section>';
  }

  function todayHtml(f) {
    ensureFin();
    var d = payload();
    if (!pin() || !d || !d.account) {
      return lockCard('Money now');
    }
    var avail = availOf(d);
    var ach = afterAch(d);
    var acc = accuracyHtml(d);
    var after = afterAchHtml(d);
    var card = cardOwed(d);
    var ben = owedBen(d);
    var fuelBen = fuelOwedBen(d);
    var all = owedAll(d);
    var lt = all ? null : ltDeposit(d);
    var rec = receivablesOf(d, f).filter(function (r) { return r.kind === 'load'; });
    var recTot = 0;
    rec.forEach(function (r) { if (r.amount != null) recTot += r.amount; });
    var claims = claimRows(d);
    var claimTot = 0;
    claims.forEach(function (c) { if (c.amount != null) claimTot += c.amount; });
    var bills = billsOf(d).filter(function (b) { return b.in30 || b.overdue; }).slice(0, 4);
    var rw = runwayInfo(d);
    var fc = forecast30(d);
    var logo = (window.BlackRamApp && window.BlackRamApp.bluevineLogoHtml) ? window.BlackRamApp.bluevineLogoHtml('fin-bv-logo-sm') : '';
    var bankSub = acc + (after || '');
    var tiles = '<div class="mn-grid">' +
      '<div class="mn-tile mn-bank">' + logo +
      '<button type="button" class="mn-bank-hit" data-mn-go="bluevine"><span>Bluevine</span><b>' + money(avail) + '</b><small>' + bankSub + '</small></button></div>' +
      tile('After ACH', ach && ach.after != null ? money(ach.after) : money(avail), ach && ach.total > 0.004 ? money(ach.total) + ' ACH out' : 'No ACH waiting', 'bluevine', '') +
      tile('Card owed', card ? money(card.amount) : 'Not on file', card && card.asOf ? 'As of ' + md(card.asOf) : 'AmEx or fuel card', 'acct', card && card.amount > 0 ? 'warn' : '') +
      tile('Owed to Ben', ben != null ? money(ben) : 'Not on file', all ? ('Fuel, truck down, truck note' + (fuelBen != null ? '<br>Fuel ' + money(fuelBen) : '')) : 'Fuel paydown', 'fuel', ben > 0 ? 'warn' : '') +
      (all ? '' : tile('LT deposit', lt ? money(lt.amount) : 'Not on file', lt && lt.due ? 'Due ' + md(lt.due) : 'Separate from fuel', 'fin', lt ? 'warn' : '')) +
      tile('Loads due', rec.length ? money(recTot) : '$0.00', rec.length + (rec.length === 1 ? ' open' : ' open'), 'incoming', rec.length ? 'warn' : 'good') +
      (claims.length ? tile('Accounts receivable', money(claimTot), claims[0].label + (claims[0].expected ? ' | expected ' + md(claims[0].expected) : ''), 'fin', 'warn') : '') +
      tile('Cash runway', rw.days != null ? ((rw.plus ? '90+' : rw.days) + ' days') : 'Not on file', rw.days != null ? (Math.max(1, Math.round(rw.days / 7)) + ' weeks against dated bills') : 'Needs bank and bills', 'bills', rw.days != null && rw.days < 21 ? 'bad' : '') +
      '</div>';
    var billRows = bills.length ? bills.map(function (b) {
      return '<li><span>' + esc(b.who) + '</span><b>' + money(b.amount) + '</b><small>' + esc((b.overdue ? 'Overdue ' : 'Due ') + md(b.date)) + '</small></li>';
    }).join('') : '<li class="mn-empty">No dated bills in the next 30 days.</li>';
    var lowWarn = '';
    if (fc && fc.low && (fc.low.bal < 0 || (fc.start != null && fc.low.bal < fc.start * 0.35))) {
      lowWarn = '<p class="mn-warn" role="status">Low point ' + money(fc.low.bal) + ' on ' + esc(md(fc.low.date)) + '.</p>';
    }
    var recon = reconcileHtml(d);
    return '<section class="td-card mn-card" id="mn-now" aria-label="Money now">' +
      '<div class="td-h-row"><h2 class="td-h">Money now</h2><span class="td-h-sub">PIN books</span></div>' +
      tiles +
      '<div class="mn-bills"><h3>Upcoming bills</h3><ul>' + billRows + '</ul></div>' +
      '</section>';
  }
  function todayRestHtml(f) {
    ensureFin();
    var d = payload();
    if (!pin() || !d || !d.account) {
      return forecastLock() + expenseHtml(null, f, true);
    }
    var fc = forecast30(d);
    var lowWarn = '';
    if (fc && fc.low && (fc.low.bal < 0 || (fc.start != null && fc.low.bal < fc.start * 0.35))) {
      lowWarn = '<p class="mn-warn" role="status">Low point ' + money(fc.low.bal) + ' on ' + esc(md(fc.low.date)) + '.</p>';
    }
    return forecastHtml(fc, lowWarn) + reconcileHtml(d) + listsHtml(d, f) + expenseHtml(d, f, false);
  }
  function forecastLock() {
    return '<section class="td-card mn-card" id="mn-forecast" aria-label="Next 30 days">' +
      '<div class="td-h-row"><h2 class="td-h">Next 30 days</h2></div>' +
      '<p class="td-fine">Unlock Finance to forecast bank cash, expected load pay, and scheduled bills.</p></section>';
  }
  function forecastHtml(fc, warn) {
    if (!fc) return forecastLock();
    var rows = fc.events.slice(0, 8).map(function (e) {
      return '<li class="' + (e.inn ? 'mn-in' : 'mn-out') + '"><span>' + esc(md(e.date) + ' ' + e.name) + '</span><b>' +
        (e.inn ? '+' : '') + money(e.amt) + '</b></li>';
    }).join('') || '<li class="mn-empty">No dated load pay or bills in the next 30 days.</li>';
    return '<section class="td-card mn-card" id="mn-forecast" aria-label="Next 30 days">' +
      '<div class="td-h-row"><h2 class="td-h">Next 30 days</h2><span>' + money(fc.endBal) + '</span></div>' +
      '<p class="mn-lead">Start ' + money(fc.start) + ' plus expected load pay, minus scheduled bills.</p>' +
      (warn || '') +
      '<p class="mn-low">Low point ' + money(fc.low.bal) + ' on ' + esc(md(fc.low.date)) + '.</p>' +
      '<ul class="mn-flow">' + rows + '</ul></section>';
  }
  function reconcileHtml(d) {
    var rows = reconcileRows(d);
    if (!rows.length) {
      var unpaid = unpaidIncome(d);
      if (!unpaid.length) {
        return '<section class="td-card mn-card" id="mn-recon" aria-label="Deposit match">' +
          '<div class="td-h-row"><h2 class="td-h">Deposit match</h2></div>' +
          '<p class="td-fine">No delivered loads are waiting on pay. A new Bluevine deposit will be checked against the next due load.</p></section>';
      }
      return '<section class="td-card mn-card" id="mn-recon" aria-label="Deposit match">' +
        '<div class="td-h-row"><h2 class="td-h">Deposit match</h2></div>' +
        '<p class="td-fine">No recent Bluevine deposit matches an unpaid load yet.</p></section>';
    }
    var html = rows.map(function (r) {
      var names = r.hit.loads.map(function (l) { return l.payer || l.load || 'Load'; }).join(' + ');
      var extra = r.hit.extra > 0.05 ? ' Deposit is ' + money(r.hit.extra) + ' over the expected net.' : '';
      return '<li><b>' + money(r.dep.amount) + '</b> on ' + esc(md(r.dep.date)) +
        ' looks like ' + esc(names) + '.' + extra + ' ELD fees stay a normal deduction.</li>';
    }).join('');
    return '<section class="td-card mn-card" id="mn-recon" aria-label="Deposit match">' +
      '<div class="td-h-row"><h2 class="td-h">Deposit match</h2></div>' +
      '<ul class="mn-recon">' + html + '</ul></section>';
  }
  function listsHtml(d, f) {
    var pay = payablesOf(d);
    var rec = receivablesOf(d, f).filter(function (r) { return r.kind === 'load'; });
    var claims = claimRows(d);
    var payRows = pay.length ? pay.map(function (p) {
      var subs = (p.lines || []).map(function (line) {
        var desc = line.desc || line.description || line.label || 'Line';
        var when = line.date ? md(String(line.date).slice(0, 10)) + ' ' : '';
        return '<li class="mn-sub"><span>' + esc(when + desc) + '</span><b>' + money(line.amount) + '</b></li>';
      }).join('');
      return '<li><span>' + esc(p.who) + '</span><b>' + money(p.amount) + '</b><small>' +
        esc(p.date ? ((p.overdue ? 'Overdue ' : 'Due ') + md(p.date)) : (p.lines && p.lines.length ? 'Fuel, truck down, truck note' : 'No date on file')) + '</small>' +
        (subs ? '<ul class="mn-subs">' + subs + '</ul>' : '') + '</li>';
    }).join('') : '<li class="mn-empty">Nothing owed on file.</li>';
    var recRows = rec.length ? rec.map(function (r) {
      var age = r.age != null ? r.age + ' d' : (r.expected ? 'due ' + md(r.expected) : 'age not on file');
      return '<li><span>' + esc(r.broker) + '</span><b>' + money(r.amount) + '</b><small>' + esc(age) + '</small></li>';
    }).join('') : '<li class="mn-empty">No delivered loads are waiting on pay.</li>';
    var claimList = claims.length ? claims.map(function (c) {
      return '<li><span>' + esc(c.label) + '</span><b>' + money(c.amount) + '</b><small>' + esc('Expected around ' + md(c.expected || '2027-01-20') + ', 2027. Not a load and not income.') + '</small></li>';
    }).join('') : '';
    return '<section class="td-card mn-card mn-lists" id="mn-lists" aria-label="Payables and receivables">' +
      '<div class="mn-cols">' +
      '<div><h3>Payables</h3><ul>' + payRows + '</ul></div>' +
      '<div><h3>Receivables</h3><ul>' + recRows + '</ul></div>' +
      '</div>' +
      (claimList ? '<div class="mn-ar" id="mn-ar"><h3>Accounts receivable</h3><ul>' + claimList + '</ul></div>' : '') +
      '</section>';
  }
  function expenseHtml(d, f, compact) {
    var by = expenseMonths(d, f);
    var months = Object.keys(by).sort();
    if (!months.length) {
      return '<section class="td-card mn-card" id="mn-exp" aria-label="Expense categories">' +
        '<div class="td-h-row"><h2 class="td-h">Expense categories</h2></div>' +
        '<p class="td-fine">No expenses on file yet.</p></section>';
    }
    var last = months[months.length - 1];
    var prev = months.length > 1 ? months[months.length - 2] : '';
    var cats = {};
    months.forEach(function (m) {
      Object.keys(by[m].cats).forEach(function (c) { cats[c] = 1; });
    });
    var names = Object.keys(cats).sort();
    var rows = names.map(function (c) {
      var now = (by[last].cats[c] || 0);
      var was = prev ? (by[prev].cats[c] || 0) : 0;
      var delta = prev ? now - was : 0;
      var trend = !prev ? '' : (delta > 0.5 ? 'up ' + money(delta) : (delta < -0.5 ? 'down ' + money(-delta) : 'flat'));
      return '<li><span>' + esc(c) + '</span><b>' + money(now) + '</b><small>' + esc(trend) + '</small></li>';
    }).join('');
    var otherLines = (by[last].lines || []).map(function (ln) {
      return '<li><span>' + esc(ln.label) + '</span><b>' + money(ln.amount) + '</b><small>listed on its own</small></li>';
    }).join('');
    return '<section class="td-card mn-card" id="mn-exp" aria-label="Expense categories">' +
      '<div class="td-h-row"><h2 class="td-h">Expense categories</h2><span>' + esc(monYear(last)) + '</span></div>' +
      '<p class="mn-lead">DEF stays its own line. Uncategorized costs stay on separate rows.</p>' +
      '<ul class="mn-exp">' + rows + otherLines + '</ul>' +
      (compact ? '' : '<p class="td-fine">Trend compares this month with the month before.</p>') +
      '</section>';
  }
  function financeHtml(d) {
    if (!d) return '';
    var f = window.BlackRamApp && window.BlackRamApp.getFeed ? window.BlackRamApp.getFeed() : null;
    var html = forecastHtml(forecast30(d), '') + reconcileHtml(d) + listsHtml(d, f) + expenseHtml(d, f, false);
    html = html.replace(/id="mn-/g, 'id="mn-fin-');
    return '<div class="mn-fin" id="mn-fin">' + html + '</div>';
  }

  function go(q) {
    var a = window.BlackRamApp;
    if (q === 'bluevine') { if (a && a.openBluevinePanel) a.openBluevinePanel(); return; }
    if (q === 'incoming') {
      if (a && a.showTab) a.showTab('fin');
      setTimeout(function () {
        var n = document.getElementById('fin-incoming') || document.getElementById('mn-lists');
        if (n && n.scrollIntoView) n.scrollIntoView({ block: 'start' });
      }, 240);
      return;
    }
    if (q === 'fuel') { if (a && a.showTab) a.showTab('fuel'); return; }
    if (q === 'acct') { if (a && a.showTab) a.showTab('acct'); return; }
    if (q === 'bills') { if (a && a.showTab) a.showTab('bills'); return; }
    if (a && a.showTab) a.showTab(q === 'fin' ? 'fin' : q);
  }
  function bind() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-mn-go]');
      if (!b) return;
      go(b.getAttribute('data-mn-go'));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

  window.BlackRamMoneyNow = {
    todayHtml: todayHtml,
    todayRestHtml: todayRestHtml,
    financeHtml: financeHtml,
    forecast30: forecast30,
    payablesOf: payablesOf,
    receivablesOf: receivablesOf,
    reconcileRows: reconcileRows,
    ltDeposit: ltDeposit
  };
})();

/* Black Ram Logistics - Bill Waterfall (v145, cards v155, priority, fuel paydown, v283 incoming).
   Swipeable bill cards under the chart. Default order is soonest upcoming due date
   first. Paid bills drop out. Undated bills sit after dated ones. Priority
   (Truck > Trailer > Insurance > Fuel) stays available as a view toggle.
   v283: an incoming waterfall lists every unpaid load pay (no date stays "no date"),
   and that pay is poured onto bills in priority order. A partial bill shows covered and short.
   Timeline plan reserves cash for higher-tier bills so earlier lower bills cannot
   starve them (Hold / Pay partial / Reserve $X). Top-tier shorts flag
   'Short - needs $X by MM/DD'. Fuel card paydown panel is PIN-gated, local only
   (no bank send, no contact info). Order in localStorage blackram_bill_priority_v1;
   paydown in blackram_fuel_paydown_v1. No server writes.
   What is due next and what cash is left after each bill. PIN-gated: cash, bills, dates and
   owed load pay all come from the relay /financials payload (bills, loans.others, income,
   account), loaded through window.BlackRamBills.ensure (loans.js). Targets inputs supply only
   the Other monthly and Meshach amounts already shown on the Break-even sheets. Plain ASCII. */
(function () {
  'use strict';
  var FIN_KEY = 'blackram_fin_session_v1', PIN_KEY = 'blackram_relay_pin_v1', RANGE_KEY = 'blackram_billwf_range_v1', PRI_KEY = 'blackram_bill_priority_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var SHORT = { truck: 'Truck', trailer: 'Trailer', ins: 'Insur.', fuel: 'Fuel', truckstop: 'TStop', amex_8008: 'Co. card' };
  var st = { range: rget(), lastForce: 0, reorder: false, view: 'duedate' };

  function rget() { try { var v = localStorage.getItem(RANGE_KEY); return v === '60' || v === 'mo' ? v : '30'; } catch (e) { return '30'; } }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; return (n < -0.004 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; return (n <= -0.5 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function mk(n) { var a = Math.abs(n), s = n < -0.5 ? '-' : ''; return s + (a >= 1000 ? '$' + (a / 1000).toFixed(1) + 'k' : '$' + Math.round(a)); }
  function md(iso) { var p = String(iso).slice(0, 10).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return iso(new Date()); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
  function addMon(s, k) { var p = s.split('-').map(Number), y = p[0], m = p[1] - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; var last = new Date(y, m + 1, 0).getDate(); return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(Math.min(p[2], last)).padStart(2, '0'); }
  function days(a, b) { return Math.round((Date.parse(a + 'T12:00:00') - Date.parse(b + 'T12:00:00')) / 864e5); }
  var PUB = { feed: null, loading: false };
  function loadPubDue() {
    if (PUB.feed || PUB.loading) return;
    PUB.loading = true;
    fetch('data/feed.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('feed'); return r.json(); })
      .then(function (j) {
        PUB.feed = j;
        PUB.loading = false;
        try { document.dispatchEvent(new CustomEvent('blackram:feed-due')); } catch (e2) { /* old browser */ }
      })
      .catch(function () { PUB.loading = false; });
  }
  function publicDueFacts() {
    var f = PUB.feed, out = {};
    if (!f) return out;
    ((f.equipment_finance && f.equipment_finance.assets) || []).forEach(function (a) {
      if (a && a.id) out[a.id] = { next: a.next_due || '', made: a.payments_made };
    });
    ((f.fixed_costs && f.fixed_costs.items) || []).forEach(function (it) {
      var name = String(it.name || '');
      var id = /truck note|chase/i.test(name) ? 'truck' : /trailer note|synchrony/i.test(name) ? 'trailer' : /insurance|progressive/i.test(name) ? 'ins' : null;
      if (!id) return;
      var next = it.next_due || (it.installments && it.installments.next_due) || '';
      var made = it.payments_made;
      out[id] = {
        next: next || ((out[id] && out[id].next) || ''),
        made: made != null ? made : (out[id] && out[id].made)
      };
    });
    return out;
  }
  function applyPublicDue(d) {
    if (!d) return d;
    var facts = publicDueFacts();
    if (!facts.truck && !facts.trailer && !facts.ins) return d;
    var t = today();
    (d.bills || []).forEach(function (b) {
      var f = facts[b.id];
      if (!f || !f.next) return;
      if (!b.next || String(b.next).slice(0, 10) < f.next) b.next = f.next;
      if (b.next && String(b.next).slice(0, 10) >= t && /overdue|late|past/i.test(String(b.status || ''))) b.status = 'due';
    });
    if (d.loans && d.loans.loans) {
      d.loans.loans.forEach(function (L) {
        var f = facts[L.id];
        if (!f) return;
        if (f.next && (!L.next_due || String(L.next_due).slice(0, 10) < f.next)) L.next_due = f.next;
        if (f.made != null && (L.payments_made == null || Number(L.payments_made) < Number(f.made))) L.payments_made = Number(f.made);
        if (L.next_due && String(L.next_due).slice(0, 10) >= t && /overdue|late|past due/i.test(String(L.due_status || ''))) L.due_status = '';
        if (L.next_due && String(L.next_due).slice(0, 10) >= t && L.total_due != null && Number(L.total_due) < 0) L.total_due = 0;
      });
    }
    if (d.loans && d.loans.others) {
      d.loans.others.forEach(function (O) {
        var f = facts[O.id];
        if (!f || !f.next || !O.rows) return;
        O.rows.forEach(function (q) {
          if (q && q[0] && String(q[0]).slice(0, 10) < f.next) q[2] = 1;
        });
      });
    }
    if (d.insurance && d.insurance.billing && facts.ins && facts.ins.next) {
      var nd = d.insurance.billing.next_due;
      if (!nd || String(nd).slice(0, 10) < facts.ins.next) d.insurance.billing.next_due = facts.ins.next;
    }
    return d;
  }
  function fin() {
    try {
      var c = sessionStorage.getItem(FIN_KEY);
      return c ? applyPublicDue(JSON.parse(c)) : null;
    } catch (e) { return null; }
  }
  function pin() { try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); } catch (e) { return ''; } }
  function acctChip(id) {
    if (id !== 'truck' && id !== 'trailer') return '';
    if (window.BlackRamBills && window.BlackRamBills.acctChip) return window.BlackRamBills.acctChip(id);
    var d = fin(); if (!d) return '';
    var n = '';
    var L = d.loans && (d.loans.loans || []).filter(function (x) { return x.id === id; })[0];
    if (L && L.account_number) n = String(L.account_number).trim();
    if (!n) {
      var b = (d.bills || []).filter(function (x) { return x.id === id; })[0];
      if (b && b.account_number) n = String(b.account_number).trim();
    }
    if (!n) return '';
    return '<button type="button" class="ln-acct" data-ln-acct="' + esc(id) + '" title="Copy account number" aria-label="Copy account number">' +
      '<span class="ln-acct-k">Acct #</span><span class="ln-acct-n">' + esc(n) + '</span>' +
      '<svg class="ln-acct-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>' +
      '<span class="ln-acct-live" aria-live="polite"></span></button>';
  }
  function urg(date, t) { var n = days(date, t); return { n: n, cls: n < 0 ? 'red' : n <= 7 ? 'amb' : 'ok', rel: n < 0 ? (-n) + 'd overdue' : n === 0 ? 'due today' : n === 1 ? '1 day left' : n + ' days left' }; }

  /* ---------- model ---------- */
  function endFor(range, t) {
    if (range === 'mo') { var p = t.split('-').map(Number); return iso(new Date(p[0], p[1], 0, 12)); }
    return addDays(t, range === '60' ? 60 : 30);
  }
  /* Every dated, unpaid bill from today (overdue first) through `end`. */
  function billEvents(d, t, end) {
    var ev = [], tbd = [];
    var insRows = null;
    ((d.loans && d.loans.others) || []).forEach(function (o) { if (o.id === 'ins') insRows = o.rows; });
    (d.bills || []).forEach(function (b) {
      if (b.status === 'withheld' || b.status === 'paid' || b.amount == null && !b.amount_text) return;
      if (b.status === 'withheld' || b.status === 'paid') return;
      var name = b.payee, card = !b.hits_bank;
      if (b.amount == null) return;                       // e.g. ELD fees: no amount on file
      if (!b.next) { tbd.push({ id: b.id || null, name: name, amount: b.amount, est: !!b.est, card: card, why: 'date TBD' }); return; }
      if (b.id === 'ins' && insRows) {
        insRows.forEach(function (r) { if (!r[2] && r[0] <= end) ev.push({ id: b.id, name: name, date: r[0], amount: r[1], card: card }); });
        return;
      }
      if (b.id === 'truck' || b.id === 'trailer' || b.id === 'truckstop') {
        for (var k = 0, dt = b.next; dt <= end && k < 6; k++, dt = addMon(b.next, k)) ev.push({ id: b.id, name: name, date: dt, amount: b.amount, card: card });
        return;
      }
      var ds = (b.dates && b.dates.length) ? b.dates : [[b.next, b.amount]];
      ds.forEach(function (x) { if (x[0] <= end) ev.push({ id: b.id, name: name, date: x[0], amount: x[1], card: card, minDue: b.min_due, totalBal: b.total_balance, limit: b.credit_limit, asOf: b.as_of }); });
    });
    ev.forEach(function (e) { e.overdue = e.date < t; });
    ev.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount; });
    return { ev: ev, tbd: tbd };
  }
  function targetsTbd() {
    var out = [], T = window.BlackRamTargets;
    try {
      var B = T && T.bills ? T.bills() : [], om = B.filter(function (b) { return /^Other monthly/.test(b.label); })[0];
      if (om) {
        var rest = Math.round((om.amount - 42) * 100) / 100;   // Targets Other monthly includes Truckstop $42 (dated above)
        if (rest > 0) out.push({ id: 'other-mo', name: 'Other monthly (phone, software)', amount: rest, why: 'date TBD', note: 'Targets ' + m0(om.amount) + ' less Truckstop $42' });
      }
      var M = T && T.model ? T.model() : null;
      if (M && M.driverMo) out.push({ id: 'meshach', name: 'Meshach (from profit only)', amount: M.driverMo, why: 'after bills', note: 'paid only from profit left after bills' });
    } catch (e) { /* ignore */ }
    return out;
  }
  /* v146: pending Bluevine debits not yet in the pulled balance (payload pending_debits, e.g. the 11/27
     Progressive ACH). Dropped once a newer pull includes them: a bank line with the same amount within
     5 days, a matching pending outgoing amount, or a bank as-of date later than the debit date. */
  function pendingAdj(d) {
    var asOf = String(d.bank_as_of || (d.account && d.account.as_of) || d.bank_verified_at || '').slice(0, 10), acct = d.account || {}, out = { total: 0, items: [] };
    (d.pending_debits || []).forEach(function (x) {
      if (x.applied === false) return;
      var amt = Number(x.amount); if (!isFinite(amt) || !x.date) return;
      var hit = (d.transactions || []).some(function (t) { return Math.abs(Number(t.amount) - amt) < 0.005 && Math.abs(days(String(t.date).slice(0, 10), x.date)) <= 5; });
      if (hit || (acct.pending_outgoing && Math.abs(Number(acct.pending_outgoing) - amt) < 0.005) || asOf > x.date) return;
      out.total = Math.round((out.total + amt) * 100) / 100; out.items.push(x);
    });
    return out;
  }

  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'; }
  function eventKey(e) {
    var id = e.id || slug(e.name || e.payee || '');
    return e.date ? (id + ':' + e.date) : ('tbd:' + id);
  }
  function loadPriState() {
    try {
      var j = JSON.parse(localStorage.getItem(PRI_KEY) || 'null');
      if (!j) return { order: [], view: 'duedate' };
      return { order: Array.isArray(j.order) ? j.order : [], view: j.view === 'priority' ? 'priority' : 'duedate' };
    } catch (e) { return { order: [], view: 'duedate' }; }
  }
  function loadPri() { return loadPriState().order; }
  function savePri(order, view) {
    try {
      var cur = loadPriState();
      var v = view || cur.view || 'duedate';
      localStorage.setItem(PRI_KEY, JSON.stringify({ order: order && order.length ? order : [], view: v }));
    } catch (e) { /* private mode */ }
  }
  function applyOrder(list, saved) {
    if (!saved || !saved.length) return list.slice();
    var map = {}, used = {}, out = [];
    list.forEach(function (e) { map[eventKey(e)] = e; });
    saved.forEach(function (k) { if (map[k] && !used[k]) { out.push(map[k]); used[k] = 1; } });
    list.forEach(function (e) { var k = eventKey(e); if (!used[k]) { out.push(e); used[k] = 1; } });
    return out;
  }
  function sameOrder(a, b) { return (a || []).join('\0') === (b || []).join('\0'); }
  function vget() {
    try { var j = JSON.parse(localStorage.getItem(PRI_KEY) || 'null'); if (j && j.view === 'priority') return 'priority'; }
    catch (e) { /* ignore */ }
    return 'duedate';
  }
  function rnd(n) { return Math.round(Number(n) * 100) / 100; }
  function tierOf(e) {
    var id = e && e.id || '';
    if (id === 'truck') return 1;
    if (id === 'trailer') return 2;
    if (id === 'ins') return 3;
    if (id === 'fuel') return 4;
    return 5;
  }
  function tierName(t) { return t === 1 ? 'Truck' : t === 2 ? 'Trailer' : t === 3 ? 'Insurance' : t === 4 ? 'Fuel' : 'higher bills'; }
  function dueSort(a, b) {
    if (!!a.date !== !!b.date) return a.date ? -1 : 1;
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
    return (a.tier || tierOf(a)) - (b.tier || tierOf(b));
  }
  function idealOrder(list) {
    var buckets = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    (list || []).forEach(function (e) { e.tier = tierOf(e); buckets[e.tier] ? buckets[e.tier].push(e) : buckets[5].push(e); });
    [1, 2, 3, 4].forEach(function (t) { buckets[t].sort(dueSort); });
    var restD = buckets[5].filter(function (e) { return e.date; }).sort(dueSort);
    var restT = buckets[5].filter(function (e) { return !e.date; });
    return buckets[1].concat(buckets[2], buckets[3], buckets[4], restD, restT);
  }
  function datedInflows(d) {
    var out = [];
    (d.income || []).forEach(function (i) {
      var dt = i.expected ? String(i.expected).slice(0, 10) : '';
      var amt = Number(i.amount);
      if (window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(i)) return;
      if (i.status === 'unpaid' && dt && isFinite(amt) && amt > 0) out.push({ date: dt, amount: amt, name: i.payer || 'Load pay' });
    });
    return out;
  }
  /* Every unpaid load pay. Dated rows sort by expected date. Rows with no expected
     date stay in the list, with date '', and are never given a stand-in date. */
  function incomeRows(d) {
    var dated = [], open = [];
    (d.income || []).forEach(function (i) {
      var amt = Number(i.amount);
      if (window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(i)) return;
      if (i.status !== 'unpaid' || !isFinite(amt) || !(amt > 0)) return;
      var dt = i.expected ? String(i.expected).slice(0, 10) : '';
      var row = { id: String(i.id || ''), name: i.payer || 'Load pay', amount: rnd(amt), date: dt };
      if (dt) dated.push(row); else open.push(row);
    });
    dated.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return dated.concat(open);
  }
  function payLabel(name) {
    var s = String(name || 'Pay');
    if (/^bulk\b/i.test(s)) return 'Bulk';
    var word = s.split(/\s+/)[0] || 'Pay';
    var hash = s.match(/#\d+/);
    return hash ? word + ' ' + hash[0] : word;
  }
  function chartLab(name) {
    var s = String(name || 'Pay');
    if (/^bulk\b/i.test(s)) return 'Bulk';
    return s.split(/\s+/)[0] || 'Pay';
  }
  function billShort(b) {
    var id = b && b.id || '';
    if (id === 'truck') return 'Truck';
    if (id === 'trailer') return 'Trailer';
    if (id === 'ins') return 'Insurance';
    if (id === 'fuel') return 'Fuel';
    if (id === 'truckstop') return 'Truckstop';
    if (id === 'amex_8008') return 'Company card';
    return String((b && b.name) || 'Bill').split(/\s+/)[0] || 'Bill';
  }
  /* Pour incoming pay onto bills in priority order. Each part names the payment. */
  function allocPlan(bills, incomes) {
    var src = (incomes || []).map(function (i) { return { name: i.name, date: i.date, left: i.amount }; });
    var rows = (bills || []).filter(function (b) { return b && b.amount > 0; }).map(function (b) {
      var need = rnd(b.amount), covered = 0, parts = [];
      src.forEach(function (s) {
        if (need <= 0.005 || s.left <= 0.005) return;
        var take = rnd(Math.min(need, s.left));
        s.left = rnd(s.left - take);
        need = rnd(need - take);
        covered = rnd(covered + take);
        parts.push({ name: s.name, date: s.date, amount: take });
      });
      return { bill: b, covered: covered, short: rnd(Math.max(0, b.amount - covered)), parts: parts };
    });
    return { rows: rows, left: src.filter(function (s) { return s.left > 0.005; }) };
  }
  function allocFor(M) {
    return allocPlan(idealOrder((M.allDated || []).slice()), M.incomes || []);
  }
  function fuelLines(d) {
    var rows = [], loads = d.load_costs && d.load_costs.loads;
    if (loads) {
      Object.keys(loads).forEach(function (id) {
        (loads[id].fuel || []).forEach(function (f) {
          var dt = String(f.d || f.date || '').slice(0, 10), a = Number(f.a != null ? f.a : f.amount);
          if (dt && isFinite(a) && a > 0) rows.push({ date: dt, amount: a });
        });
      });
    }
    if (!rows.length) {
      ((d.accounting && d.accounting.expenses) || []).forEach(function (x) {
        if (String(x.cat || '').toLowerCase() !== 'fuel') return;
        var dt = String(x.date || '').slice(0, 10), a = Math.abs(Number(x.amount));
        if (dt && isFinite(a) && a > 0) rows.push({ date: dt, amount: a });
      });
    }
    if (!rows.length) {
      ((d.accounting && d.accounting.journal) || []).forEach(function (x) {
        if (String(x.cat || '').toLowerCase() !== 'fuel') return;
        var dt = String(x.date || '').slice(0, 10), a = Math.abs(Number(x.amount));
        if (dt && isFinite(a) && a > 0) rows.push({ date: dt, amount: a });
      });
    }
    return rows;
  }
  function fuelWeekly(d, t) {
    var rows = fuelLines(d); if (!rows.length) return null;
    var last = rows.reduce(function (a, r) { return r.date > a ? r.date : a; }, '0000-00-00');
    var from = addDays(last, -27), sum = 0, n = 0;
    rows.forEach(function (r) { if (r.date >= from && r.date <= last) { sum += r.amount; n++; } });
    if (!n) return null;
    var weekly = rnd(sum / 4);
    var dow = new Date(t + 'T12:00:00').getDay(), add = dow === 0 ? 0 : (7 - dow);
    var due = addDays(t, add <= 1 ? add + 7 : add);
    var weekOf = addDays(due, -6);
    return {
      id: 'fuel', name: 'Fuel reserve (weekly)', amount: weekly, date: due, card: true, reserve: true, tier: 4,
      note: 'Last 28 days ledger fuel ' + m2(sum) + ' / 4. Not a lender bill.',
      weekOf: weekOf, fuelFrom: from, fuelTo: last, fuelSum: sum
    };
  }
  var FUEL_KEY = 'blackram_fuel_paydown_v1';
  function loadFuel() {
    try { var j = JSON.parse(localStorage.getItem(FUEL_KEY) || 'null'); return j && typeof j === 'object' ? j : {}; }
    catch (e) { return {}; }
  }
  function saveFuel(j) { try { localStorage.setItem(FUEL_KEY, JSON.stringify(j)); } catch (e) { /* private mode */ } }
  function lastLedgerPaydown(d) {
    var last = '';
    (d.transactions || []).forEach(function (t) {
      var desc = String(t.desc || t.description || t.memo || '').toLowerCase();
      if (!/paydown|fuel card|gas paydown/.test(desc)) return;
      var dt = String(t.date || '').slice(0, 10); if (dt > last) last = dt;
    });
    return last || null;
  }
  function ledgerPaydowns(d) {
    var out = [];
    (d.transactions || []).forEach(function (t) {
      var desc = String(t.desc || '').toLowerCase();
      if (!/paydown/.test(desc) || /fee/.test(desc) || !(Number(t.amount) < 0)) return;
      out.push({ amount: Math.abs(Number(t.amount)), date: String(t.date || '').slice(0, 10), pending: !!(t.pending || t.posting), desc: t.desc });
    });
    out.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
    return out;
  }
  function fuelSincePaydown(d) {
    var last = lastLedgerPaydown(d); if (!last) return null;
    var sum = 0, n = 0;
    fuelLines(d).forEach(function (r) { if (r.date > last) { sum += r.amount; n++; } });
    return n ? { since: last, amount: rnd(sum), n: n } : { since: last, amount: 0, n: 0 };
  }
  function fuelPendingAdj(d) {
    var fs = loadFuel(), asOf = String(d.bank_as_of || (d.account && d.account.as_of) || d.bank_verified_at || '').slice(0, 10), out = { total: 0, items: [] };
    var keep = [], changed = false;
    (fs.pending || []).forEach(function (p) {
      if (p.cleared) return;
      var amt = Math.abs(Number(p.amount)), dt = String(p.date || '').slice(0, 10);
      if (!isFinite(amt) || amt <= 0 || !dt) return;
      var hit = (d.transactions || []).some(function (t) {
        return Math.abs(Math.abs(Number(t.amount)) - amt) < 0.005 && Math.abs(days(String(t.date).slice(0, 10), dt)) <= 5;
      });
      if (hit) {
        fs.done = (fs.done || []); fs.done.unshift({ amount: rnd(amt), date: dt, reconciledAt: asOf || today() }); fs.done = fs.done.slice(0, 5); changed = true;
        return;
      }
      keep.push(p);
      out.total = rnd(out.total - amt);
      out.items.push({ label: 'Fuel card paydown sent', date: dt, amount: -amt });
    });
    if (changed || keep.length !== (fs.pending || []).length) { fs.pending = keep; saveFuel(fs); }
    return out;
  }
  function reserveNeeded(higherBills, inflows, fromDate) {
    var evs = [];
    (higherBills || []).forEach(function (b) { evs.push({ date: b.date, kind: 'bill', amount: b.amount }); });
    (inflows || []).forEach(function (i) { if (i.date >= fromDate) evs.push({ date: i.date, kind: 'in', amount: i.amount }); });
    evs.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.kind !== b.kind) return a.kind === 'in' ? -1 : 1;
      return 0;
    });
    var need = 0, i;
    for (i = evs.length - 1; i >= 0; i--) {
      if (evs[i].date < fromDate) continue;
      if (evs[i].kind === 'bill') need += evs[i].amount;
      else need = Math.max(0, need - evs[i].amount);
    }
    return rnd(need);
  }
  function applyPlan(bills, start, inflows) {
    var run = start != null ? start : 0;
    var list = (bills || []).slice();
    list.forEach(function (e) { e.tier = e.tier || tierOf(e); });
    var dates = [];
    list.forEach(function (e) { if (e.date && dates.indexOf(e.date) < 0) dates.push(e.date); });
    (inflows || []).forEach(function (i) { if (i.date && dates.indexOf(i.date) < 0) dates.push(i.date); });
    dates.sort();
    var addedIn = {};
    dates.forEach(function (dt) {
      (inflows || []).forEach(function (i) {
        if (i.date === dt && !addedIn[i.date + ':' + i.amount + ':' + (i.name || '')]) {
          run = rnd(run + i.amount); addedIn[i.date + ':' + i.amount + ':' + (i.name || '')] = 1;
        }
      });
      var dayBills = list.filter(function (e) { return e.date === dt; }).sort(function (a, b) { return a.tier - b.tier; });
      dayBills.forEach(function (e) {
        var higher = list.filter(function (h) { return h !== e && h.tier < e.tier && h.date > e.date; });
        var reserve = reserveNeeded(higher, inflows, addDays(e.date, 1));
        var names = [];
        higher.sort(function (a, b) { return a.tier - b.tier; }).forEach(function (h) {
          var lab = tierName(h.tier); if (names.indexOf(lab) < 0) names.push(lab);
        });
        e.before = run;
        e.reserveAmt = reserve;
        e.reserveFor = names;
        var room = rnd(Math.max(0, run - reserve));
        var pay = rnd(Math.min(e.amount, room));
        var top = e.tier <= 4, after = names[0] || 'higher bills';
        if (pay >= e.amount - 0.005) {
          e.pay = e.amount; e.tag = 'ok'; e.callout = ''; e.need = 0;
        } else if (top) {
          e.pay = pay; e.tag = 'short'; e.need = rnd(e.amount - pay);
          e.callout = 'Short - needs ' + m0(e.need) + ' by ' + md(e.date);
        } else if (pay > 0.005) {
          e.pay = pay; e.tag = 'partial'; e.need = rnd(e.amount - pay);
          e.callout = 'Pay partial ' + m0(pay) + ' - hold rest for ' + after;
        } else {
          e.pay = 0; e.tag = 'hold'; e.need = e.amount;
          e.callout = 'Hold - pay after ' + after;
        }
        run = rnd(run - e.pay);
        e.bal = run;
      });
    });
    return run;
  }

  function adjNote(A) { return A.items.map(function (x) { return 'incl. ' + x.label + ' ' + md(x.date) + ' ' + (x.amount < 0 ? '-' : '+') + Math.abs(x.amount).toLocaleString('en-US', { minimumFractionDigits: 2 }); }).join(', '); }
  function model(d, range) {
    var t = today(), end = endFor(range, t), planEnd = addDays(t, 60), acct = d.account || {};
    var start = acct.available != null ? Number(acct.available) : null;
    var adj = pendingAdj(d), fuelAdj = fuelPendingAdj(d), cash = start;
    if (start != null && adj.total) start = rnd(start + adj.total);
    if (start != null && fuelAdj.total) start = rnd(start + fuelAdj.total);
    if (fuelAdj.items.length) adj = { total: rnd((adj.total || 0) + fuelAdj.total), items: (adj.items || []).concat(fuelAdj.items) };
    var be = billEvents(d, t, planEnd), all = billEvents(d, t, '9999-12-31').ev;
    var fuel = fuelWeekly(d, t);
    if (fuel && fuel.date <= planEnd) be.ev.push(fuel);
    be.ev.sort(dueSort);
    var tbd = be.tbd.concat(targetsTbd());
    be.ev.forEach(function (e) { e.tier = tierOf(e); });
    tbd.forEach(function (e) { e.tier = tierOf(e); });
    var seenTop = {}, visible = [];
    be.ev.forEach(function (e) {
      if (e.tier <= 4) {
        if (seenTop[e.id]) { if (range === '60' && e.date <= planEnd) visible.push(e); return; }
        seenTop[e.id] = 1; visible.push(e); return;
      }
      if (e.date <= end) visible.push(e);
    });
    visible.sort(dueSort);
    var inflows = datedInflows(d);
    var incomes = incomeRows(d);
    applyPlan(visible, start != null ? start : 0, inflows);
    var runAtEnd = start != null ? start : 0;
    var addedIn = {};
    be.ev.concat(inflows.map(function (i) { return { date: i.date, inflow: i }; })).sort(function (a, b) { return (a.date || '') < (b.date || '') ? -1 : 1; });
    inflows.forEach(function (i) { if (i.date <= end) runAtEnd = rnd(runAtEnd + i.amount); });
    visible.forEach(function (e) { if (e.date <= end) runAtEnd = rnd(runAtEnd - (e.pay || 0)); });
    var ideal = idealOrder(visible.concat(tbd));
    var defKeys = ideal.map(eventKey);
    var saved = loadPri();
    var custom = saved.length > 0 && !sameOrder(applyOrder(ideal, saved).map(eventKey), defKeys);
    var view = st.view === 'priority' ? 'priority' : 'duedate';
    var items = view === 'duedate' ? visible.concat(tbd) : (custom ? applyOrder(ideal, saved) : ideal);
    if (view === 'duedate') items = items.slice().sort(function (a, b) { return dueSort(a, b); });
    var ev = items.filter(function (e) { return e.date; });
    var tbdOrd = items.filter(function (e) { return !e.date; });
    var owed = (d.income || []).filter(function (i) {
      if (window.BlackRamApp && window.BlackRamApp.isClaimItem && window.BlackRamApp.isClaimItem(i)) return false;
      return i.status === 'unpaid' && i.amount;
    });
    var owedDated = owed.filter(function (i) { return i.expected; });
    var owedUndated = owed.filter(function (i) { return !i.expected; });
    var owedTot = owed.reduce(function (a, i) { return a + i.amount; }, 0);
    var owedUndatedTot = owedUndated.reduce(function (a, i) { return a + i.amount; }, 0);
    var firstNeed = ev.filter(function (e) { return e.tag === 'short'; }).sort(dueSort)[0] || null;
    return { t: t, end: end, planEnd: planEnd, start: start, cash: cash, adj: adj, fuelAdj: fuelAdj, fuel: fuel, asOf: d.bank_as_of || (d.account && d.account.as_of) || d.bank_verified_at,
      ev: ev, tbd: tbdOrd, items: items, allDated: visible, defKeys: defKeys, keys: items.map(eventKey), custom: custom, view: view, inflows: inflows, incomes: incomes,
      next: ev[0] || all[0] || null, firstNeed: firstNeed,
      left: runAtEnd, owed: owed, owedTot: owedTot, owedUndatedTot: owedUndatedTot, leftIfPaid: rnd(runAtEnd + owedUndatedTot), pendingIn: acct.pending_incoming || 0 };
  }


  /* ---------- v181 cash runway (PIN): Bluevine cash vs dated bills over the next 60 days ---------- */
  function runway(d) {
    var M = model(d, '60');
    if (M.start == null) return null;
    var t = M.t, end = M.planEnd, run = M.start, evs = [];
    (M.allDated || []).forEach(function (e) { if (e.date && e.date <= end && e.amount > 0) evs.push({ date: e.date < t ? t : e.date, amt: -e.amount, name: e.name || '', bill: true }); });
    (M.inflows || []).forEach(function (i) { if (i.date <= end) evs.push({ date: i.date < t ? t : i.date, amt: i.amount, name: i.name || 'Load pay', bill: false }); });
    evs.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : b.amt - a.amt; });
    var pts = [{ date: t, bal: run, ev: null }], low = { date: t, bal: run }, shortAt = null, lastBill = null;
    evs.forEach(function (e) {
      run = rnd(run + e.amt);
      pts.push({ date: e.date, bal: run, ev: e });
      if (run < low.bal) low = { date: e.date, bal: run };
      if (run < -0.005 && !shortAt) shortAt = { date: e.date, short: -run, name: e.name };
      if (e.bill) lastBill = e.date;
    });
    return { pts: pts, start: M.start, t: t, end: end, low: low, shortAt: shortAt, lastBill: lastBill, asOf: M.asOf, pending: !!((M.adj && M.adj.items && M.adj.items.length)), tbd: (M.tbd || []).filter(function (x) { return x.why !== 'after bills'; }).reduce(function (a, x) { return a + (x.amount || 0); }, 0) };
  }
  function runwayChart(R) {
    var W = 340, H = 146, l = 8, r = 8, tp = 34, b = 20, d0 = Date.parse(R.t + 'T12:00:00'), d1 = Date.parse(R.end + 'T12:00:00');
    var hi = 0, lo = 0; R.pts.forEach(function (p) { hi = Math.max(hi, p.bal); lo = Math.min(lo, p.bal); });
    if (hi === lo) hi = lo + 1;
    function X(s) { return l + (W - l - r) * (Date.parse(s + 'T12:00:00') - d0) / Math.max(d1 - d0, 1); }
    function Y(v) { return tp + (H - tp - b) * (hi - v) / (hi - lo); }
    var path = '', prev = null;
    R.pts.forEach(function (p, i) { var x = X(p.date).toFixed(1); if (i === 0) path = 'M' + x + ' ' + Y(p.bal).toFixed(1); else path += 'L' + x + ' ' + Y(prev.bal).toFixed(1) + 'L' + x + ' ' + Y(p.bal).toFixed(1); prev = p; });
    path += 'L' + (W - r) + ' ' + Y(prev.bal).toFixed(1);
    var o = ['<svg class="rw-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cash by date for the next 60 days">'];
    if (lo < 0) o.push('<rect x="' + l + '" y="' + Y(0).toFixed(1) + '" width="' + (W - l - r) + '" height="' + (Y(lo) - Y(0)).toFixed(1) + '" class="rw-neg"/>');
    o.push('<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" class="rw-zero"/>');
    o.push('<path d="' + path + '" class="rw-line"/>');
    R.pts.forEach(function (p) { if (p.ev) o.push('<circle cx="' + X(p.date).toFixed(1) + '" cy="' + Y(p.bal).toFixed(1) + '" r="3.5" class="' + (p.bal < 0 ? 'rw-dot rw-dot-neg' : (p.ev.bill ? 'rw-dot' : 'rw-dot rw-dot-in')) + '"/>'); });
    o.push('<text x="' + l + '" y="' + (tp - 19) + '" class="rw-t">' + esc(mk(R.start)) + ' now</text>');
    if (R.low.date !== R.t) o.push('<text x="' + Math.max(X(R.low.date) - 9, 70).toFixed(1) + '" y="' + Math.max(Y(R.low.bal) - 7, tp + 12).toFixed(1) + '" text-anchor="end" class="rw-t rw-t-low">low ' + esc(mk(R.low.bal)) + '</text>');
    o.push('<text x="' + l + '" y="' + (H - 5) + '" class="rw-t">' + esc(md(R.t)) + '</text><text x="' + (W - r) + '" y="' + (H - 5) + '" text-anchor="end" class="rw-t">' + esc(md(R.end)) + '</text></svg>');
    return o.join('');
  }
  function runwayCard() {
    var d = fin(), head = '<div class="rw-h"><h2>Cash runway</h2><span>next 60 days</span></div>';
    var tag = 'role="button" tabindex="0" data-rw-go="bills"';
    if (!d) return '<section class="rw-card rw-lock" aria-label="Cash runway, locked"><div class="rw-h"><h2>Cash runway</h2><span>locked</span></div><p class="rw-call">Enter the app PIN in Finance to see cash against bills by date.</p><button type="button" class="rw-btn" data-rw-go="fin">Open Finance</button></section>';
    var R = null;
    try { R = runway(d); } catch (e) { R = null; }
    if (!R) return '<section class="rw-card" aria-label="Cash runway">' + head + '<p class="rw-call">No bank balance on file yet. Open Finance and tap Refresh Bluevine.</p><button type="button" class="rw-btn" data-rw-go="fin">Open Finance</button></section>';
    var bad = !!R.shortAt, line = bad ? 'Short <b>' + esc(m0(R.shortAt.short)) + '</b> on ' + esc(md(R.shortAt.date)) + (R.shortAt.name ? ' | ' + esc(R.shortAt.name.replace(/\s*\(.*$/, '')) : '')
      : 'Covers bills until <b>' + esc(md(R.lastBill || R.end)) + '</b>' + (R.low.date !== R.t ? '. Low point ' + esc(m0(R.low.bal)) + ' on ' + esc(md(R.low.date)) : '');
    var age = R.asOf ? ' Bank pull ' + esc(md(String(R.asOf).slice(0, 10))) + '.' : '';
    return '<section class="rw-card ' + (bad ? 'rw-bad' : 'rw-ok') + '" aria-label="Cash runway" ' + tag + '>' + head +
      '<p class="rw-call ' + (bad ? 'rw-call-bad' : 'rw-call-ok') + '">' + line + '</p>' + runwayChart(R) +
      '<p class="rw-fine">Bluevine cash minus dated bills and plus dated load pay.' + (R.tbd > 0.5 ? ' Not counted: ' + esc(m0(R.tbd)) + ' of bills with no date.' : '') + age + ' Tap for the Bill Waterfall.</p>' +
      ((window.BlackRamApp && window.BlackRamApp.reconnectHtml) ? window.BlackRamApp.reconnectHtml(d, 'fin-bv-reconnect-sm') : '') + '</section>';
  }

  /* ---------- chart ---------- */
  function chart(M) {
    var bars = [{ k: 'start', lab: 'Cash', sub: md(String(M.asOf).slice(0, 10)), from: 0, to: M.start }];
    var run = M.start;
    (M.allDated || M.ev).filter(function (e) { return e.date <= M.end && (e.pay || 0) > 0.005; }).sort(dueSort).forEach(function (e) {
      var after = rnd(run - e.pay);
      bars.push({ k: e.tag === 'short' || e.overdue ? 'late' : 'bill', lab: SHORT[e.id] || e.name.split(' ')[0], sub: md(e.date), from: run, to: after, v: -e.pay });
      run = after;
    });
    bars.push({ k: M.left < 0 ? 'endneg' : 'end', lab: 'Left', sub: md(M.end), from: 0, to: M.left });
    var n = bars.length, W = Math.max(340, n * 44), H = 210, l = 8, r = 8, t = 22, b = 36;
    var hi = 0, lo = 0; bars.forEach(function (x) { hi = Math.max(hi, x.from, x.to); lo = Math.min(lo, x.from, x.to); });
    if (hi === lo) hi = lo + 1;
    function Y(v) { return t + (H - t - b) * (hi - v) / (hi - lo); }
    var gw = (W - l - r) / n, bw = Math.min(26, gw * 0.7);
    var o = ['<svg class="bw-svg" viewBox="0 0 ' + W + ' ' + H + '" style="min-width:' + (W > 340 ? Math.round(W * 0.82) : 0) + 'px;max-width:' + Math.round(W * 1.9) + 'px" role="img" aria-label="Bill waterfall from cash on hand to cash left">'];
    o.push('<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" class="bw-zero"/>');
    bars.forEach(function (x, i) {
      var cx = l + gw * i + gw / 2, y1 = Y(Math.max(x.from, x.to)), y2 = Y(Math.min(x.from, x.to));
      o.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1.5, y2 - y1).toFixed(1) + '" rx="3" class="bw-' + x.k + '"/>');
      if (i < n - 1) { var nx = bars[i + 1], yy = Y(x.to); if (nx.from === x.to || (nx.k === 'end' || nx.k === 'endneg' || nx.k === 'end2')) o.push('<line x1="' + (cx + bw / 2).toFixed(1) + '" x2="' + (cx + gw - bw / 2).toFixed(1) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" class="bw-link"/>'); }
      var val = x.v != null ? (x.v < 0 ? '-' : '+') + mk(Math.abs(x.v)).replace('$', '$') : mk(x.to);
      var vy = y1 - 4;
      o.push('<text x="' + cx.toFixed(1) + '" y="' + vy.toFixed(1) + '" text-anchor="middle" class="bw-val bw-v-' + x.k + '">' + esc(val) + '</text>');
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 20) + '" text-anchor="middle" class="bw-lab">' + esc(x.lab) + '</text>');
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="bw-sub">' + esc(x.sub) + '</text>');
    });
    o.push('</svg>');
    return '<div class="bw-scroll">' + o.join('') + '</div>' +
      '<div class="bw-leg"><span><i class="lg-cash"></i>Cash</span><span><i class="lg-bill"></i>Bill</span>' + (M.ev.some(function (e) { return e.overdue; }) ? '<span><i class="lg-late"></i>Overdue</span>' : '') + '</div>';
  }

  function incomingChart(rows) {
    var bars = [], run = 0;
    (rows || []).forEach(function (i) {
      var next = rnd(run + i.amount);
      bars.push({ k: i.date ? 'up' : 'up-nd', lab: chartLab(i.name), sub: i.date ? md(i.date) : 'no date', from: run, to: next, v: i.amount, nodate: !i.date });
      run = next;
    });
    if (!bars.length) return '<p class="bw-fine">No unpaid load pay on file.</p>';
    bars.push({ k: 'up-tot', lab: 'In', sub: bars.length + (bars.length === 1 ? ' pay' : ' pays'), from: 0, to: run });
    var n = bars.length, W = Math.max(320, n * 78), H = 196, l = 8, r = 8, top = 28, bot = 40;
    var hi = 0; bars.forEach(function (x) { hi = Math.max(hi, x.from, x.to); });
    if (hi <= 0) hi = 1;
    function Y(v) { return top + (H - top - bot) * (hi - v) / hi; }
    var gw = (W - l - r) / n, bw = Math.min(36, gw * 0.62);
    var aria = rows.map(function (i) { return payLabel(i.name) + ' ' + m2(i.amount) + (i.date ? ' on ' + md(i.date) : ', no date'); }).join('. ');
    var o = ['<svg class="bw-svg bw-svg-in" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc('Incoming waterfall. ' + aria) + '">'];
    o.push('<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '" class="bw-zero"/>');
    bars.forEach(function (x, i) {
      var cx = l + gw * i + gw / 2, y1 = Y(Math.max(x.from, x.to)), y2 = Y(Math.min(x.from, x.to));
      o.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(2, y2 - y1).toFixed(1) + '" rx="3" class="bw-' + x.k + '"/>');
      if (i < n - 1 && bars[i + 1].from === x.to) {
        var yy = Y(x.to);
        o.push('<line x1="' + (cx + bw / 2).toFixed(1) + '" x2="' + (cx + gw - bw / 2).toFixed(1) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" class="bw-link"/>');
      }
      var val = x.v != null ? '+' + m0(x.v) : m0(x.to);
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (y1 - 5).toFixed(1) + '" text-anchor="middle" class="bw-val bw-v-' + x.k + '">' + esc(val) + '</text>');
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" class="bw-lab">' + esc(x.lab) + '</text>');
      o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="bw-sub' + (x.nodate ? ' bw-sub-nd' : '') + '">' + esc(x.sub) + '</text>');
    });
    o.push('</svg>');
    var nd = rows.some(function (i) { return !i.date; });
    return '<div class="bw-scroll">' + o.join('') + '</div>' +
      '<div class="bw-leg"><span><i class="lg-up"></i>Incoming</span>' + (nd ? '<span><i class="lg-up-nd"></i>No date</span>' : '') + '</div>';
  }
  function incomingCall(rows) {
    if (!rows.length) return '';
    var tot = rows.reduce(function (a, i) { return a + i.amount; }, 0);
    var n = rows.filter(function (i) { return !i.date; }).length;
    var line = m2(tot) + ' coming in';
    if (n === 1) line += '. 1 has no date';
    else if (n) line += '. ' + n + ' have no date';
    return '<p class="bw-call bw-call-in">' + esc(line) + '.</p>';
  }
  function incomingBlock(M) {
    var rows = M.incomes || [];
    return '<section class="bw-card bw-in-card" aria-label="Incoming waterfall">' +
      '<div class="bw-k">Incoming</div>' + incomingCall(rows) + incomingChart(rows) + '</section>';
  }
  function allocCall(plan) {
    var part = (plan.rows || []).filter(function (r) { return r.covered > 0.005 && r.short > 0.005; })[0];
    if (part) return billShort(part.bill) + ' covered ' + m2(part.covered) + '. Short ' + m2(part.short) + '.';
    var miss = (plan.rows || []).filter(function (r) { return r.short > 0.005; })[0];
    if (miss) return billShort(miss.bill) + ' short ' + m2(miss.short) + '.';
    if (plan.left && plan.left.length) {
      var left = plan.left.reduce(function (a, s) { return a + s.left; }, 0);
      return 'Left ' + m2(left) + ' after these bills.';
    }
    if (plan.rows && plan.rows.length) return 'Every bill in this range is covered.';
    return 'No dated bills in this range.';
  }
  function allocBlock(M) {
    var plan = allocFor(M);
    var rows = plan.rows.map(function (r) {
      var b = r.bill;
      var cls = r.covered > 0.005 && r.short > 0.005 ? 'is-part' : (r.short > 0.005 ? 'is-none' : 'is-full');
      var pct = b.amount > 0 ? Math.max(0, Math.min(100, r.covered / b.amount * 100)) : 0;
      if (r.covered > 0.005 && pct < 4) pct = 4;
      var status = (r.covered > 0.005 && r.short > 0.005)
        ? ('Covered ' + m2(r.covered) + '. Short ' + m2(r.short) + '.')
        : (r.short > 0.005 ? ('Short ' + m2(r.short) + '.') : ('Covered ' + m2(r.covered) + '.'));
      var who = r.parts.length ? '<div class="bw-alloc-who">' + esc(r.parts.map(function (p) {
        return payLabel(p.name) + ' ' + m2(p.amount) + (p.date ? '' : ' (no date)');
      }).join(' + ')) + '</div>' : '';
      return '<div class="bw-alloc-row ' + cls + '">' +
        '<div class="bw-alloc-h"><b>' + esc(b.name) + '</b><span>' + (b.date ? esc(md(b.date)) : 'no date') + '</span></div>' +
        '<div class="bw-alloc-bar" role="img" aria-label="' + esc(billShort(b) + ' ' + status) + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<div class="bw-alloc-n">' + esc(status) + '</div>' + who + '</div>';
    }).join('');
    return '<section class="bw-card bw-alloc-card" aria-label="Income allocated to bills">' +
      '<div class="bw-k">Incoming on bills</div>' +
      '<p class="bw-call' + ((plan.rows || []).some(function (r) { return r.short > 0.005; }) ? ' bw-call-short' : ' bw-call-in') + '">' + esc(allocCall(plan)) + '</p>' +
      '<p class="bw-hd">Truck, trailer, insurance, fuel, then the rest. Dated pay first, then no date.</p>' +
      rows + '</section>';
  }
  function incomeNote(M) {
    var rows = M.incomes || [];
    if (!rows.length) return '';
    var nd = rows.filter(function (i) { return !i.date; });
    var bits = [];
    if (nd.length) bits.push('No date: ' + m2(nd.reduce(function (a, i) { return a + i.amount; }, 0)));
    rows.filter(function (i) { return i.date; }).forEach(function (i) { bits.push(m2(i.amount) + ' on ' + md(i.date)); });
    return '<p class="bw-fine">' + esc(bits.join('. ')) + '.</p>';
  }


  function payMethod(e) {
    if (e.why === 'after bills') return 'From profit';
    if (e.card) return 'Card';
    if (e.why) return 'Pay method not set';
    return 'ACH';
  }
  function firstShort(ev) { return (ev || []).filter(function (e) { return e.tag === 'short' || e.bal < 0; }).sort(dueSort)[0] || null; }
  function billsTot(ev) { return (ev || []).reduce(function (a, e) { return a + (e.reserve ? 0 : e.amount); }, 0); }
  function miniBar(before, after) {
    var lo = Math.min(0, after, before), hi = Math.max(0, after, before, 1);
    if (hi - lo < 1) hi = lo + 1;
    var W = 280, H = 36, l = 36, r = 36, y = 16;
    function X(v) { return l + (W - l - r) * (v - lo) / (hi - lo); }
    var xa = X(after), xb = X(before), xz = X(0), x1 = Math.min(xa, xz), x2 = Math.max(xa, xz);
    var neg = after < 0;
    return '<svg class="bw-mini" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Before ' + m2(before) + ', after ' + m2(after) + '">' +
      '<line x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '" class="bw-mini-track"/>' +
      '<line x1="' + xz.toFixed(1) + '" x2="' + xz.toFixed(1) + '" y1="8" y2="24" class="bw-mini-zero"/>' +
      '<line x1="' + xb.toFixed(1) + '" x2="' + xa.toFixed(1) + '" y1="' + y + '" y2="' + y + '" class="' + (neg ? 'bw-mini-drop-neg' : 'bw-mini-drop') + '"/>' +
      (neg ? '<line x1="' + x1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y1="' + y + '" y2="' + y + '" class="bw-mini-short"/>' : '') +
      '<circle cx="' + xb.toFixed(1) + '" cy="' + y + '" r="3.5" class="bw-mini-b"/>' +
      '<circle cx="' + xa.toFixed(1) + '" cy="' + y + '" r="4.5" class="' + (neg ? 'bw-mini-a-neg' : 'bw-mini-a') + '"/>' +
      '<text x="' + xz.toFixed(1) + '" y="33" text-anchor="middle" class="bw-mini-lbl">0</text></svg>';
  }
  function planChip(e) {
    if (e.tag === 'short') return '<span class="bw-chip bw-chip-short">Short ' + m0(e.need) + '</span>';
    if (e.tag === 'hold') return '<span class="bw-chip bw-chip-hold">Hold</span>';
    if (e.tag === 'partial') return '<span class="bw-chip bw-chip-part">Partial ' + m0(e.pay) + '</span>';
    if (e.bal < 0) return '<span class="bw-chip bw-chip-short">Short ' + m0(Math.abs(e.bal)) + '</span>';
    return '<span class="bw-chip bw-chip-ok">OK</span>';
  }
  function billCard(e, i, n, t, isFirst) {
    var u = urg(e.date, t), short = e.tag === 'short' || e.bal < 0, chip = planChip(e);
    var daysN = u.n < 0 ? -u.n : u.n, daysL = u.n < 0 ? 'days late' : (u.n === 1 ? 'day' : 'days');
    var pri = st.view === 'priority';
    var kick = isFirst ? (pri ? 'Pay first' : 'Due next') : (pri && e.tier && e.tier <= 4 ? ('Tier ' + e.tier) : (e.priority ? 'Priority ' + e.priority : 'Upcoming'));
    var fuelBtn = e.id === 'fuel' ? '<button type="button" class="bw-btn gold bw-fuel-btn" data-bw-fuel="1">Fuel Card Paydown</button>' : '';
    var call = e.callout ? '<div class="bw-call' + (e.tag === 'short' ? ' bw-call-short' : ' bw-call-hold') + '">' + esc(e.callout) + '</div>' : '';
    var res = (e.reserveAmt > 0.005 && e.reserveFor && e.reserveFor.length) ? '<div class="bw-res">Reserve ' + m0(e.reserveAmt) + ' for ' + esc(e.reserveFor.join(', ')) + '</div>' : '';
    return '<article class="bw-slide bw-scard bw-h-' + u.cls + (short ? ' bw-scard-short' : '') + (e.tag === 'hold' ? ' bw-scard-hold' : '') + '" data-bw-i="' + i + '" data-bw-key="' + esc(eventKey(e)) + '" aria-label="' + esc((isFirst ? kick + '. ' : '') + e.name + ', ' + m2(e.amount) + ', ' + md(e.date) + (e.callout ? '. ' + e.callout : '')) + '">' +
      '<div class="bw-scard-top"><div class="bw-k">' + kick + '</div>' +
      '<div class="bw-days bw-days-sm" aria-hidden="true"><b>' + daysN + '</b><span>' + daysL + '</span></div></div>' +
      '<div class="bw-hn">' + esc(e.name) + '</div>' +
      (acctChip(e.id) ? '<div class="bw-acct">' + acctChip(e.id) + '</div>' : '') +
      '<div class="bw-ha">' + m2(e.amount) + '</div>' +
      '<div class="bw-hd">Due ' + md(e.date) + ' | ' + u.rel + ' | ' + esc(e.reserve ? 'Reserve' : payMethod(e)) + '</div>' +
      (e.id === 'amex_8008' && e.totalBal != null ? '<div class="bw-hd">Statement ' + m2(e.amount) + '. Min ' + m2(e.minDue) + '. Total ' + m2(e.totalBal) + (e.asOf ? ' as of ' + md(e.asOf) : '') + (e.limit != null ? '. Limit ' + m0(e.limit) : '') + '</div>' : '') +
      call + res +
      '<div class="bw-ba"><div><span>Before</span><b>' + m2(e.before) + '</b></div><div><span>After</span><b class="' + (short ? 'bw-neg' : 'bw-pos') + '">' + m2(e.bal) + '</b></div></div>' +
      (e.callout ? '' : miniBar(e.before, e.bal)) +
      '<div class="bw-scard-foot">' + (e.callout ? '' : chip) + fuelBtn + '</div></article>';
  }
  function tbdCard(x, i) {
    return '<article class="bw-slide bw-scard bw-scard-tbd" data-bw-i="' + i + '" aria-label="Date TBD, ' + esc(x.name) + ', ' + m2(x.amount) + '">' +
      '<div class="bw-k">Date TBD</div>' +
      '<div class="bw-hn">' + esc(x.name) + '</div>' +
      '<div class="bw-ha">' + m2(x.amount) + '</div>' +
      '<div class="bw-hd">' + esc(x.why === 'after bills' ? 'After bills' : 'Due date not set') + ' | ' + esc(payMethod(x)) + (x.est ? ' | EST' : '') + '</div>' +
      (x.note ? '<p class="bw-fine">' + esc(x.note) + '</p>' : '') +
      '<div class="bw-scard-foot"><span class="bw-chip bw-chip-tbd">Date TBD</span><span class="bw-hd">Not in the cash bars</span></div></article>';
  }
  function sumBlock(label, M) {
    var sh = firstShort(M.ev), tot = billsTot(M.ev);
    return '<div class="bw-sum-blk"><div class="bw-k">' + esc(label) + '</div>' +
      '<div class="bw-sum-row"><div><span>Bills due</span><b class="bw-neg">' + m0(tot) + '</b></div>' +
      '<div><span>Left ' + md(M.end) + '</span><b class="' + (M.left < 0 ? 'bw-neg' : 'bw-pos') + '">' + m0(M.left) + '</b></div></div>' +
      '<div class="bw-hd">' + (sh ? (sh.callout || ('First short: ' + md(sh.date) + ' ' + esc(sh.name) + ' | Short ' + m0(Math.abs(sh.need || sh.bal)))) : 'No short date in this range') + '</div></div>';
  }
  function summaryCard(d, i, n) {
    var a = model(d, '30'), b = model(d, '60');
    return '<article class="bw-slide bw-scard bw-scard-sum" data-bw-i="' + i + '" aria-label="Summary, 30 and 60 day totals">' +
      '<div class="bw-k">Summary</div>' +
      '<div class="bw-hn">30 and 60 days</div>' +
      sumBlock('30 days', a) + sumBlock('60 days', b) +
      incomeNote(a) +
      '</article>';
  }

  function orderBar(M) {
    var custom = !!M.custom, view = st.view === 'priority' ? 'priority' : 'duedate';
    return '<div class="bw-orderbar">' +
      '<div class="bw-seg bw-viewseg" role="group" aria-label="Bill order">' +
      '<button type="button" data-bw-view="priority" aria-pressed="' + (view === 'priority') + '">Priority</button>' +
      '<button type="button" data-bw-view="duedate" aria-pressed="' + (view === 'duedate') + '">Due date</button></div>' +
      '<div class="bw-order-acts">' +
      (custom ? '<button type="button" class="bw-btn" id="bw-reset" aria-label="Reset to due date">Reset to due date</button>' : '') +
      '<button type="button" class="bw-btn' + (st.reorder ? ' gold' : '') + '" id="bw-reorder">' + (st.reorder ? 'Done' : 'Reorder') + '</button>' +
      '<button type="button" class="bw-btn" id="bw-fuel-open">Fuel Paydown</button>' +
      '</div></div>' +
      '<div class="bw-order-lbl">Order: <b class="' + (view === 'priority' ? 'bw-pri-on' : '') + '">' + (view === 'priority' ? (custom ? 'Priority (custom)' : 'Priority') : 'Due date') + '</b>' +
      (view === 'priority' && !custom ? ' <span class="bw-hd">Truck, trailer, insurance, fuel, then the rest</span>' : '') + '</div>';
  }
  function orderList(M) {
    var items = M.items || [], n = items.length;
    if (!n) return '<p class="bw-fine">No bills to reorder in this range.</p>';
    st._ordKeys = items.map(eventKey);
    st._defKeys = M.defKeys || st._ordKeys.slice();
    var rows = items.map(function (e, i) {
      var short = e.date && e.bal < 0;
      var sub = e.date ? ('Due ' + md(e.date) + ' | ' + payMethod(e)) : ((e.why === 'after bills' ? 'After bills' : 'Date TBD') + ' | ' + payMethod(e));
      var after = e.date ? ('<span class="' + (e.tag === 'short' || short ? 'bw-neg' : (e.tag === 'hold' || e.tag === 'partial' ? 'bw-amb' : 'bw-pos')) + '">' + esc(e.callout || ((short ? 'Short ' + m0(Math.abs(e.bal)) : 'OK') + ' | After ' + m2(e.bal))) + '</span>') : '<span class="bw-hd">Not in the cash bars</span>';
      return '<li class="bw-ord" data-bw-i="' + i + '" data-bw-key="' + esc(eventKey(e)) + '" aria-label="' + esc(e.name) + ', position ' + (i + 1) + ' of ' + n + '">' +
        '<button type="button" class="bw-drag" aria-label="Drag to reorder ' + esc(e.name) + '. Long press, then drag." title="Long press, then drag">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 7h10v2H7V7zm0 4h10v2H7v-2zm0 4h10v2H7v-2z"/></svg></button>' +
        '<div class="bw-ord-m"><b>' + esc(e.name) + '</b><small>' + esc(sub) + '</small>' + after + '</div>' +
        '<b class="bw-ord-amt">' + m2(e.amount) + '</b>' +
        '<div class="bw-ord-btns">' +
        '<button type="button" class="bw-arrow bw-ord-up" data-bw-move="-1" data-bw-i="' + i + '" aria-label="Move up" ' + (i === 0 ? 'disabled' : '') + '>' + chevUpDown(-1) + '</button>' +
        '<button type="button" class="bw-arrow bw-ord-dn" data-bw-move="1" data-bw-i="' + i + '" aria-label="Move down" ' + (i === n - 1 ? 'disabled' : '') + '>' + chevUpDown(1) + '</button>' +
        '</div></li>';
    }).join('');
    return '<section class="bw-card bw-order-card" id="bw-order-card"><div class="bw-k">Reorder bills</div>' +
      '<p class="bw-fine">Long press the handle, then drag. Or use the up and down buttons. Reset restores soonest due date first. The summary card stays last.</p>' +
      '<ol class="bw-order" id="bw-order">' + rows + '</ol></section>';
  }
  function commitOrder(keys, stay) {
    var def = st._defKeys || [];
    st.view = 'priority';
    if (sameOrder(keys, def)) savePri([], 'duedate');
    else savePri(keys, 'priority');
    st.carIdx = stay != null ? stay : 0;
    render();
  }
  function bindReorder() {
    var list = document.getElementById('bw-order'); if (!list) return;
    list.querySelectorAll('[data-bw-move]').forEach(function (b) {
      b.addEventListener('click', function () {
        var keys = (st._ordKeys || []).slice(), i = +b.getAttribute('data-bw-i'), j = i + (+b.getAttribute('data-bw-move'));
        if (j < 0 || j >= keys.length) return;
        var t = keys[i]; keys[i] = keys[j]; keys[j] = t;
        commitOrder(keys, j);
      });
    });
    var timer, dragging, startY, startX, curIdx, origin, handleEl;
    function rowAt(y) {
      var rows = [].slice.call(list.querySelectorAll('.bw-ord')), best = 0, bd = 1e9;
      rows.forEach(function (r, i) {
        var b = r.getBoundingClientRect(), d = Math.abs(y - (b.top + b.height / 2));
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    }
    function lift(row) {
      dragging = true;
      row.classList.add('bw-ord-dragging');
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* ignore */ }
      try { if (handleEl && handleEl.setPointerCapture) handleEl.setPointerCapture(handleEl._pid); } catch (e) { /* ignore */ }
    }
    list.addEventListener('pointerdown', function (e) {
      var h = e.target.closest && e.target.closest('.bw-drag'); if (!h) return;
      var row = h.closest('.bw-ord'); if (!row) return;
      if (e.pointerType !== 'touch') e.preventDefault();
      handleEl = h; h._pid = e.pointerId;
      origin = curIdx = +row.getAttribute('data-bw-i');
      startY = e.clientY; startX = e.clientX; dragging = false;
      if (e.pointerType === 'touch') timer = setTimeout(function () { lift(row); }, 400);
      else lift(row);
    });
    list.addEventListener('pointermove', function (e) {
      if (timer && !dragging && (Math.abs(e.clientY - startY) > 12 || Math.abs(e.clientX - startX) > 12)) { clearTimeout(timer); timer = null; }
      if (!dragging) return;
      e.preventDefault();
      var i = rowAt(e.clientY);
      if (i === curIdx) return;
      var rows = list.querySelectorAll('.bw-ord'), row = rows[curIdx], target = rows[i];
      if (!row || !target) return;
      if (i < curIdx) list.insertBefore(row, target); else list.insertBefore(row, target.nextSibling);
      curIdx = i;
    }, { passive: false });
    function endDrag() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (!dragging) return;
      dragging = false;
      var rows = [].slice.call(list.querySelectorAll('.bw-ord'));
      rows.forEach(function (r) { r.classList.remove('bw-ord-dragging'); });
      var keys = rows.map(function (r) { return r.getAttribute('data-bw-key'); });
      if (!sameOrder(keys, st._ordKeys)) commitOrder(keys, curIdx);
    }
    list.addEventListener('pointerup', endDrag);
    list.addEventListener('pointercancel', endDrag);
  }

  function chevUpDown(dir) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="' + (dir < 0 ? 'M6 14.5L12 8.5l6 6' : 'M6 9.5l6 6 6-6') + '"/></svg>';
  }
  function chev(dir) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="' + (dir < 0 ? 'M14.5 6L8.5 12l6 6' : 'M9.5 6l6 6-6 6') + '"/></svg>';
  }
  function carousel(d, M) {
    var cards = [], first = true, pri = 0;
    (M.items || M.ev.concat(M.tbd || [])).forEach(function (e) {
      if (e.date) { pri += 1; e.priority = M.custom ? pri : 0; cards.push({ html: billCard(e, cards.length, 0, M.t, first), short: e.bal < 0, kind: 'bill', name: e.name, key: eventKey(e) }); first = false; }
      else cards.push({ html: tbdCard(e, cards.length), kind: 'tbd', name: e.name, key: eventKey(e) });
    });
    cards.push({ html: summaryCard(d, cards.length, 0), kind: 'sum', name: 'Summary' });
    if (!cards.length) return '';
    var n = cards.length;
    var slides = cards.map(function (c, i) { return c.html.replace('data-bw-i="' + i + '"', 'data-bw-i="' + i + '" data-bw-n="' + n + '"'); }).join('');
    var dots = cards.map(function (c, i) {
      return '<button type="button" class="bw-dot" data-bw-go="' + i + '" role="tab" aria-label="' + esc((c.kind === 'sum' ? 'Summary' : c.name) + ', card ' + (i + 1) + ' of ' + n) + '"' + (i === 0 ? ' aria-current="true"' : '') + '><i></i></button>';
    }).join('');
    return '<section class="bw-car" aria-roledescription="carousel" aria-label="Upcoming bills">' +
      '<div class="bw-track" id="bw-track" tabindex="0">' + slides + '</div>' +
      '<div class="bw-nav">' +
      '<button type="button" class="bw-arrow" id="bw-prev" aria-label="Previous bill" disabled>' + chev(-1) + '</button>' +
      '<div class="bw-steps"><div class="bw-step" id="bw-step" aria-live="polite">1 of ' + n + '</div>' +
      '<div class="bw-dots" role="tablist" aria-label="Bills">' + dots + '</div></div>' +
      '<button type="button" class="bw-arrow" id="bw-next" aria-label="Next bill">' + chev(1) + '</button>' +
      '</div></section>';
  }
  function bindCarousel() {
    var track = document.getElementById('bw-track'); if (!track) return;
    var slides = [].slice.call(track.querySelectorAll('.bw-slide')), n = slides.length;
    var step = document.getElementById('bw-step'), prev = document.getElementById('bw-prev'), next = document.getElementById('bw-next');
    var dots = [].slice.call(document.querySelectorAll('.bw-dot'));
    var reduce = false; try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
    function slideLeft(s) {
      return s.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
    }
    function idx() {
      var left = track.scrollLeft, best = 0, bd = 1e9;
      slides.forEach(function (s, i) { var d = Math.abs(slideLeft(s) - left); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    function go(i, smooth) {
      i = Math.max(0, Math.min(n - 1, i));
      st.carIdx = i;
      var sl = slides[i]; if (!sl) return;
      var pad = parseFloat(window.getComputedStyle(track).paddingLeft) || 0;
      track.scrollTo({ left: Math.max(0, slideLeft(sl) - pad), behavior: (smooth && !reduce) ? 'smooth' : 'auto' });
      mark(i);
    }
    function mark(i) {
      if (step) step.textContent = (i + 1) + ' of ' + n;
      if (prev) prev.disabled = i <= 0;
      if (next) next.disabled = i >= n - 1;
      dots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      slides.forEach(function (s, k) { s.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
    }
    var ticking = false;
    track.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { ticking = false; mark(idx()); });
    }, { passive: true });
    if (prev) prev.addEventListener('click', function () { go(idx() - 1, true); });
    if (next) next.addEventListener('click', function () { go(idx() + 1, true); });
    dots.forEach(function (d) { d.addEventListener('click', function () { go(+d.getAttribute('data-bw-go'), true); }); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx() - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(idx() + 1, true); }
      else if (e.key === 'Home') { e.preventDefault(); go(0, true); }
      else if (e.key === 'End') { e.preventDefault(); go(n - 1, true); }
    });
    go(Math.min(st.carIdx || 0, n - 1), false);
    st.goCard = go;
  }

  /* ---------- render ---------- */
  function lockView(msg) {
    return '<header class="page-head"><h1 class="page-h1">Bill Waterfall</h1></header>' +
      '<section class="bw-card bw-lock pin-lock">' +
      '<div class="pin-lock-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></g></svg></div>' +
      '<h3>Bill Waterfall is locked</h3><p class="bw-fine">' + esc(msg) + '</p>' +
      '<form id="bw-pin-form" class="bw-pin" autocomplete="off"><input id="bw-pin" type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="btn primary">Unlock</button></form>' +
      '<p class="pin-lock-note">One PIN unlocks Finance, Accounting, Daily PDFs, receipts and dispatch contact on this phone.</p></section>';
  }
  function root() { return document.getElementById('bw-root'); }
  function render() {
    var el = root(); if (!el) return;
    var d = fin();
    if (!d || !d.bills) {
      el.innerHTML = pin() ? '<section class="bw-card"><p class="bw-fine">Loading bills...</p></section>' : lockView('Cash on hand, bills by due date and what is left. Enter the app PIN.');
      bind(); return;
    }
    if (st._rangeForCar !== st.range) { st.carIdx = 0; st._rangeForCar = st.range; }
    var M = model(d, st.range);
    var seg = '<div class="bw-seg" role="group" aria-label="Range">' + [['30', '30 days'], ['60', '60 days'], ['mo', 'This month']].map(function (r) {
      return '<button type="button" data-bw-range="' + r[0] + '" aria-pressed="' + (st.range === r[0]) + '">' + r[1] + '</button>'; }).join('') + '</div>';
    var accHtml = (window.BlackRamApp && window.BlackRamApp.bankAccuracyHtml) ? window.BlackRamApp.bankAccuracyHtml(d) : '';
    var reconHtml = (window.BlackRamApp && window.BlackRamApp.reconnectHtml) ? window.BlackRamApp.reconnectHtml(d, 'fin-bv-reconnect-sm') : '';
    var tiles = '<div class="bw-tiles"><div><span>Cash now</span><b class="num-yellow">' + m0(M.start) + '</b>' + accHtml + reconHtml + '</div><div><span>Bills due</span><b class="bw-neg">' + m0(billsTot(M.ev)) + '</b></div>' +
      '<div><span>Left ' + md(M.end) + '</span><b class="' + (M.left < 0 ? 'bw-neg' : 'bw-pos') + '">' + m0(M.left) + '</b></div></div>';
    var rows = '<div class="bw-row bw-row-h"><span>Date</span><span>Bill</span><span>Amount</span><span>Balance</span></div>' +
      '<div class="bw-row bw-row-start"><span>' + md(String(M.asOf).slice(0, 10)) + '</span><span>Bluevine cash' + (M.adj.total ? '<small>' + m2(M.cash) + ' as of the ' + md(String(M.asOf).slice(0, 10)) + ' pull</small>' : '') + '</span><span></span><span>' + m2(M.cash) + '</span></div>' +
      M.adj.items.map(function (x) { return '<div class="bw-row bw-row-pend"><span>' + md(x.date) + '</span><span>' + esc(x.label) + ' <em>pending</em></span><span class="bw-neg">' + (x.amount < 0 ? '-' : '+') + m2(Math.abs(x.amount)) + '</span><span>' + m2(M.start) + '</span></div>'; }).join('') +
      (M.ev.length ? M.ev.map(function (e) {
        var u = urg(e.date, M.t);
        var chip = acctChip(e.id);
        return '<div class="bw-row' + (e.overdue ? ' bw-late' : u.n <= 7 ? ' bw-soon' : '') + (chip ? ' bw-row-acct' : '') + '"><span>' + md(e.date) + '</span><span>' + esc(e.name) + (e.card ? ' <em>card</em>' : '') + (e.overdue ? ' <em class="bw-em-red">overdue</em>' : '') + '</span><span class="bw-neg">-' + m2(e.amount) + '</span><span class="' + (e.bal < 0 ? 'bw-neg' : '') + '">' + m2(e.bal) + '</span>' + (chip ? '<span class="bw-acct">' + chip + '</span>' : '') + '</div>';
      }).join('') : '<div class="bw-row"><span></span><span>No dated bills in this range</span><span></span><span></span></div>') +
      ((M.incomes || []).length ? '<div class="bw-sec">Incoming</div>' + M.incomes.map(function (i) {
        return '<div class="bw-row bw-in' + (i.date ? '' : ' bw-in-nd') + '"><span>' + (i.date ? md(i.date) : 'no date') + '</span><span>' + esc(i.name) + '</span><span class="bw-pos">+' + m2(i.amount) + '</span><span></span></div>';
      }).join('') : '');
    var tbd = M.tbd.length ? '<div class="bw-sec">Date TBD (not in the bars)</div>' + M.tbd.map(function (x) {
      return '<div class="bw-row bw-tbd"><span>' + esc(x.why) + '</span><span>' + esc(x.name) + (x.est ? ' <em>EST</em>' : '') + (x.card ? ' <em>card</em>' : '') + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</span><span>' + m2(x.amount) + '</span><span></span></div>'; }).join('') : '';
    var asOf = String(M.asOf || '').slice(0, 10);
    el.innerHTML = '<div class="bw-top"><div><div class="bw-k">Sand Lily Pad LLC</div><h2>Bill Waterfall</h2></div><button type="button" class="bw-btn" id="bw-refresh">Refresh</button></div>' +
      '<section class="bw-card">' + seg + tiles + orderBar(M) + '</section>' +
      (st.reorder ? orderList(M) : carousel(d, M)) +
      '<div id="bw-falls"><details class="bw-fold" id="bw-chart-fold" open><summary>Waterfall chart</summary><div class="bw-fold-body">' + chart(M) + '</div></details>' +
      incomingBlock(M) + allocBlock(M) + '</div>' +
      '<details class="bw-fold" id="bw-list-fold"><summary>List</summary><div class="bw-fold-body"><div class="bw-card bw-list">' + rows + tbd + '</div></div></details>' +
      '<p class="bw-fine">Cash = Bluevine available ' + md(asOf) + (M.pendingIn ? ' (incl. ' + m2(M.pendingIn) + ' pending in)' : '') + (M.adj.total ? ', ' + esc(adjNote(M.adj)) + ' (not in that pull yet)' : '') + '. Card = company AmEx, ACH = Bluevine. Incoming with no date is marked no date. No new loads counted.</p>';
    bind();
  }
  function bind() {
    var el = root(); if (!el) return;
    el.querySelectorAll('[data-bw-range]').forEach(function (b) { b.addEventListener('click', function () { st.range = b.getAttribute('data-bw-range'); try { localStorage.setItem(RANGE_KEY, st.range); } catch (e) { /* ignore */ } render(); }); });
    var f = document.getElementById('bw-pin-form');
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); var v = (document.getElementById('bw-pin').value || '').trim(); if (!v) return; try { localStorage.setItem(PIN_KEY, v); } catch (er) { /* ignore */ } load(true); });
    var rf = document.getElementById('bw-refresh'); if (rf) rf.addEventListener('click', function () { load(true); });
    el.querySelectorAll('[data-bw-view]').forEach(function (b) {
      b.addEventListener('click', function () {
        st.view = b.getAttribute('data-bw-view') === 'duedate' ? 'duedate' : 'priority';
        st.reorder = false; st.carIdx = 0;
        savePri(loadPri(), st.view);
        render();
      });
    });
    var rb = document.getElementById('bw-reorder');
    if (rb) rb.addEventListener('click', function () {
      st.reorder = !st.reorder;
      if (st.reorder) { st.view = 'priority'; savePri(loadPri(), 'priority'); }
      if (!st.reorder) st.carIdx = 0;
      render();
    });
    var rs = document.getElementById('bw-reset');
    if (rs) rs.addEventListener('click', function () { savePri([], 'duedate'); st.view = 'duedate'; st.carIdx = 0; render(); });
    el.querySelectorAll('[data-bw-fuel]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openFuelPaydown(); });
    });
    var fo = document.getElementById('bw-fuel-open');
    if (fo) fo.addEventListener('click', function () { openFuelPaydown(); });
    if (st.reorder) bindReorder(); else bindCarousel();
  }
  function load(force) {
    var B = window.BlackRamBills; render();
    if (!B || !pin()) return;
    if (!force && fin() && Date.now() - st.lastForce < 120000) return;
    st.lastForce = Date.now();
    B.ensure(function (d) { var el = root(); if (!d && el) el.innerHTML = lockView('Wrong PIN or offline. Try again.'), bind(); else render(); }, true);
  }

  (function css() {
    if (document.getElementById('bw-css')) return;
    var s = document.createElement('style'); s.id = 'bw-css';
    s.textContent =
      '.bw-top{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin:4px 2px 10px}.bw-top h2{margin:0;font-size:var(--fs-xl,22px)}' +
      '.bw-k{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.bw-btn{min-height:var(--tap,44px);padding:0 14px;border-radius:var(--radius-pill,999px);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-weight:800}' +
      '.bw-card{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-lg,16px);padding:14px;margin:0 0 12px}' +
      '.bw-hero{position:relative;border-width:1.5px}.bw-hrow{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin-top:4px;padding-right:76px}' +
      '.bw-hn{font-size:20px;font-weight:900;color:var(--c-text-1);line-height:1.15}.bw-hd{font-size:13px;font-weight:700;color:var(--c-text-2);margin-top:3px}.bw-ha{font-size:26px;font-weight:900;color:var(--c-gold);white-space:nowrap;font-variant-numeric:tabular-nums}' +
      '.bw-days{position:absolute;right:14px;top:12px;width:64px;height:64px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;border:3px solid var(--c-take);background:var(--c-surface-2)}' +
      '.bw-days b{font-size:22px;font-weight:900;line-height:1;color:var(--c-text-1)}.bw-days span{font-size:10px;font-weight:800;color:var(--c-text-3)}' +
      '.bw-h-amb{border-color:var(--c-maybe);background:linear-gradient(0deg,var(--c-maybe-bg),var(--c-maybe-bg)),var(--c-surface-1)}.bw-h-amb .bw-days{border-color:var(--c-maybe)}.bw-h-amb .bw-days b{color:var(--c-maybe)}' +
      '.bw-h-red{border-color:#F87171;background:linear-gradient(0deg,rgba(248,113,113,.12),rgba(248,113,113,.12)),var(--c-surface-1)}.bw-h-red .bw-days{border-color:#F87171}.bw-h-red .bw-days b,.bw-h-red .bw-hd{color:#FCA5A5}' +
      '.bw-seg{display:flex;gap:4px;background:var(--c-surface-2);border-radius:var(--radius-pill,999px);padding:3px;margin-bottom:10px}.bw-seg button{flex:1;min-height:var(--tap,44px);border:0;border-radius:var(--radius-pill,999px);background:transparent;color:var(--c-text-2);font-weight:800;font-size:13px}' +
      '.bw-seg button[aria-pressed=true]{background:var(--c-gold);color:var(--c-gold-ink)}' +
      '.bw-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:6px}.bw-tiles div{background:var(--c-surface-2);border-radius:var(--radius-md,12px);padding:8px}.bw-tiles span{display:block;font-size:11px;font-weight:700;color:var(--c-text-3)}.bw-tiles b{font-size:18px;font-weight:900}' +
      '.bw-tiles small{display:block;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--c-gold,#F2C94C);line-height:1.25;margin-top:2px}.bw-tiles small.bw-adj{font-weight:700;letter-spacing:0;text-transform:none;color:var(--c-text-3)}.bw-row-start>span small{display:block;color:var(--c-text-3);font-weight:700}.bw-row-pend>span:first-child{color:#FCA5A5;font-weight:800}' +
      '.bw-neg{color:#FCA5A5}.bw-pos{color:var(--c-take)}' +
      '.bw-scroll{overflow-x:auto;margin:0 -4px}.bw-svg{width:100%;height:auto;display:block;margin:0 auto}' +
      '.bw-zero{stroke:var(--c-line-strong);stroke-width:1}.bw-link{stroke:var(--c-text-3);stroke-width:1;stroke-dasharray:2 2}' +
      '.bw-start,.bw-end,.bw-end2{fill:var(--c-gold)}.bw-end2{opacity:.65}.bw-endneg{fill:#EF4444}.bw-bill{fill:#F87171;opacity:.9}.bw-late{fill:#DC2626}.bw-in{fill:var(--c-take)}' +
      '.bw-val{font-size:12px;font-weight:400;fill:var(--c-text-1);font-family:"Archivo",system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:.02em}.bw-v-bill,.bw-v-late,.bw-v-endneg{fill:#c4b5fd}.bw-v-in{fill:#a78bfa}.bw-v-start,.bw-v-end{fill:#F2C94C}' +
      '.bw-lab{font-size:9.5px;font-weight:800;fill:var(--c-text-2);font-family:var(--body)}.bw-sub{font-size:9px;font-weight:700;fill:var(--c-text-3);font-family:var(--body)}' +
      '.bw-leg{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12px;color:var(--c-text-2);margin-top:4px}.bw-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}' +
      '.bw-leg .lg-cash{background:var(--c-gold)}.bw-leg .lg-bill{background:#F87171}.bw-leg .lg-late{background:#DC2626}.bw-leg .lg-in{background:var(--c-take)}' +
      '.bw-row{display:grid;grid-template-columns:52px 1fr 82px 84px;gap:6px;align-items:start;padding:7px 0;border-bottom:1px solid var(--c-line);font-size:13px;color:var(--c-text-2);font-variant-numeric:tabular-nums}.bw-row>span{min-width:0}' +
      '.bw-row>span:nth-child(3),.bw-row>span:nth-child(4){text-align:right;font-weight:800;color:var(--c-text-1)}.bw-row>span:nth-child(3).bw-neg{color:#FCA5A5}.bw-row>span:nth-child(3).bw-pos{color:var(--c-take)}.bw-row>span.bw-neg{color:#FCA5A5}' +
      '.bw-row-h{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--c-text-3)}.bw-row-h>span{color:var(--c-text-3)!important;font-weight:800}' +
      '.bw-row-start>span{color:var(--c-gold)!important;font-weight:800}.bw-soon>span:first-child{color:var(--c-maybe);font-weight:800}.bw-late>span:first-child{color:#FCA5A5;font-weight:800}' +
      '.bw-row em{font-style:normal;font-size:10px;font-weight:800;padding:0 5px;border-radius:6px;background:var(--c-pass-bg);color:var(--c-text-3)}.bw-row em.bw-em-red{background:rgba(248,113,113,.16);color:#FCA5A5}' +
      '.bw-row small{display:block;font-size:11px;color:var(--c-text-3)}.bw-tbd>span:first-child{font-size:11px;font-weight:800;color:var(--c-text-3)}.bw-in>span:first-child{font-size:11px;color:#c4b5fd;font-weight:800}' +
      '.bw-row.bw-in>span:nth-child(3).bw-pos{color:#c4b5fd}' +
      '.bw-up{fill:#a78bfa}.bw-up-nd{fill:#c4b5fd}.bw-up-tot{fill:#7c3aed}' +
      '.bw-v-up,.bw-v-up-nd,.bw-v-up-tot{fill:#ddd6fe}.bw-sub-nd{fill:#c4b5fd;font-weight:800}' +
      '.bw-leg .lg-up{background:#a78bfa}.bw-leg .lg-up-nd{background:#c4b5fd}' +
      '.bw-call-in{background:rgba(167,139,250,.16);color:#c4b5fd}' +
      '.bw-in-card,.bw-alloc-card{border-color:rgba(167,139,250,.4)}' +
      '.bw-svg-in{max-width:420px}' +
      '.bw-alloc-row{padding:8px 0;border-bottom:1px solid var(--c-line)}.bw-alloc-row:last-child{border-bottom:0}' +
      '.bw-alloc-h{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.bw-alloc-h b{font-size:14px;font-weight:800;color:var(--c-text-1)}.bw-alloc-h span{font-size:12px;font-weight:800;color:var(--c-text-3);white-space:nowrap}' +
      '.bw-alloc-bar{height:10px;border-radius:99px;background:var(--c-surface-2);margin:6px 0 4px;overflow:hidden}.bw-alloc-bar i{display:block;height:100%;background:#a78bfa;border-radius:99px 0 0 99px}' +
      '.bw-alloc-row.is-full .bw-alloc-bar i{border-radius:99px}.bw-alloc-row.is-none .bw-alloc-bar{box-shadow:inset 0 0 0 1.5px #F87171}.bw-alloc-row.is-part .bw-alloc-bar{box-shadow:inset 0 0 0 1.5px rgba(248,113,113,.55)}' +
      '.bw-alloc-n{font-size:13px;font-weight:800;color:var(--c-text-1)}.bw-alloc-who{font-size:12px;font-weight:700;color:#c4b5fd;margin-top:2px}' +
      '.bw-sec{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--c-text-3);margin:12px 0 0}' +
      '.bw-fine{font-size:12px;color:var(--c-text-3);line-height:1.4;margin:4px 2px 0}' +
      '.bw-lock{text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}.bw-lock h3{margin:0}' +
      '.bw-pin{display:flex;gap:8px;width:100%;max-width:320px}.bw-pin input{flex:1;min-width:0;min-height:var(--tap,44px);padding:0 12px;border-radius:var(--radius-sm,10px);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1)}' +
      '.bw-car{margin:0 0 12px}' +
      '.bw-track{position:relative;display:flex;gap:10px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-padding-inline:12px;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;padding:2px 12px 8px;margin:0 -2px;min-height:280px;scrollbar-width:none}' +
      '.bw-track::-webkit-scrollbar{display:none}' +
      '.bw-slide{flex:0 0 calc(100% - 28px);max-width:420px;scroll-snap-align:start;scroll-snap-stop:always;min-height:280px;box-sizing:border-box}' +
      '.bw-scard{background:var(--c-surface-1);border:1.5px solid var(--c-line);border-radius:var(--radius-lg,16px);padding:14px 14px 12px;display:flex;flex-direction:column;position:relative}' +
      '.bw-scard-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;min-height:64px}' +
      '.bw-days-sm{position:static;flex:none;width:58px;height:58px}' +
      '.bw-scard .bw-hn{margin:0 0 2px;min-height:2.3em}.bw-scard .bw-ha{margin:0 0 4px}.bw-scard .bw-hd{margin:0 0 10px}' +
      '.bw-acct{display:block;margin:4px 0 6px}.bw-row-acct .bw-acct{grid-column:2/-1;margin:6px 0 0;max-width:100%}.bw-row-acct .ln-acct{max-width:100%}' +
      '.ln-acct{display:inline-flex;align-items:center;gap:6px;flex:none;min-height:36px;max-width:100%;padding:0 10px;border-radius:999px;border:1px solid rgba(228,178,60,.4);background:rgba(141,108,240,.14);color:#f7f4ee;font:700 12px var(--body,Archivo,sans-serif);cursor:pointer;position:relative;white-space:nowrap}' +
      '.ln-acct-k{color:#cbbdff;letter-spacing:.02em;flex:none}.ln-acct-n{font-variant-numeric:tabular-nums;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;letter-spacing:.04em;overflow:hidden;text-overflow:ellipsis}' +
      '.ln-acct-ico{width:14px;height:14px;color:#E4B23C;flex:none}.ln-acct-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}' +
      '.ln-acct.is-copied{border-color:rgba(47,191,122,.55);background:rgba(47,191,122,.16);color:#7ddeb0}.ln-acct.is-copied .ln-acct-k,.ln-acct.is-copied .ln-acct-ico{color:#7ddeb0}' +
      '.bw-ba{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 6px}.bw-ba div{background:var(--c-surface-2);border-radius:var(--radius-md,12px);padding:8px 10px}.bw-ba span{display:block;font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--c-text-3)}.bw-ba b{font-size:18px;font-weight:900;font-variant-numeric:tabular-nums;color:var(--c-text-1)}.bw-ba b.bw-neg{color:#FCA5A5}.bw-ba b.bw-pos{color:var(--c-take)}' +
      '.bw-mini{width:100%;height:36px;display:block;margin:2px 0 6px;flex:none}.bw-mini-track{stroke:var(--c-line-strong);stroke-width:6;stroke-linecap:round}.bw-mini-zero{stroke:var(--c-text-3);stroke-width:1}' +
      '.bw-mini-drop{stroke:var(--c-gold);stroke-width:6;stroke-linecap:round}.bw-mini-drop-neg{stroke:#F87171;stroke-width:6;stroke-linecap:round}.bw-mini-short{stroke:#DC2626;stroke-width:6;stroke-linecap:round}' +
      '.bw-mini-b{fill:var(--c-text-3)}.bw-mini-a{fill:var(--c-gold)}.bw-mini-a-neg{fill:#F87171}.bw-mini-lbl{fill:var(--c-text-3);font-size:9px;font-weight:700;font-family:var(--body)}' +
      '.bw-scard-foot{display:flex;align-items:center;gap:8px;margin-top:auto;min-height:28px}' +
      '.bw-chip{display:inline-flex;align-items:center;min-height:24px;padding:0 8px;border-radius:var(--radius-pill,999px);font-size:12px;font-weight:800}' +
      '.bw-chip-ok{background:rgba(52,211,153,.16);color:var(--c-take)}.bw-chip-short{background:rgba(248,113,113,.16);color:#FCA5A5}.bw-chip-tbd{background:var(--c-pass-bg);color:var(--c-text-3)}' +
      '.bw-scard-short{border-color:#F87171}.bw-scard-tbd{border-style:dashed}.bw-scard-sum .bw-hn{margin-right:0;min-height:0}' +
      '.bw-sum-blk{background:var(--c-surface-2);border-radius:var(--radius-md,12px);padding:10px;margin:8px 0 0}.bw-sum-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0}.bw-sum-row span{display:block;font-size:11px;font-weight:700;color:var(--c-text-3)}.bw-sum-row b{font-size:20px;font-weight:900}' +
      '.bw-nav{display:flex;align-items:center;gap:8px;margin:4px 0 0;min-height:var(--tap,44px)}' +
      '.bw-arrow{flex:none;width:var(--tap,44px);height:var(--tap,44px);padding:0;border-radius:50%;border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);display:inline-flex;align-items:center;justify-content:center}' +
      '.bw-arrow svg{width:22px;height:22px}.bw-arrow:disabled{opacity:.35}' +
      '.bw-steps{flex:1;min-width:0;text-align:center}.bw-step{font-size:12px;font-weight:800;color:var(--c-text-2);margin-bottom:2px}' +
      '.bw-dots{display:flex;justify-content:center;gap:0;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}' +
      '.bw-dot{flex:none;width:32px;height:var(--tap,44px);padding:0;border:0;background:transparent;display:inline-flex;align-items:center;justify-content:center}' +
      '.bw-dot i{width:8px;height:8px;border-radius:50%;background:var(--c-line-strong);display:block}' +
      '.bw-dot[aria-current=true] i{background:var(--c-gold);width:16px;border-radius:5px}' +
      '.bw-fold{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-lg,16px);padding:4px 14px 10px;margin:0 0 12px}' +
      '.bw-fold>summary{cursor:pointer;min-height:var(--tap,44px);display:flex;align-items:center;font-size:var(--fs-sm,14px);font-weight:800;color:var(--c-accent-hi);list-style:none}' +
      '.bw-fold>summary::-webkit-details-marker{display:none}' +
      '.bw-fold>summary::after{content:"";margin-left:auto;flex:0 0 16px;width:16px;height:16px;background-color:currentColor;-webkit-mask:var(--caret-svg) center/contain no-repeat;mask:var(--caret-svg) center/contain no-repeat;transition:transform .25s ease}' +
      '.bw-fold[open]>summary::after{transform:rotate(180deg)}' +
      '@media (prefers-reduced-motion: reduce){.bw-track{scroll-behavior:auto}.bw-fold>summary::after{transition:none}}' +
      '.bw-orderbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px}' +'.bw-order-lbl{font-size:13px;font-weight:700;color:var(--c-text-3)}.bw-order-lbl b{color:var(--c-text-1);font-weight:900}.bw-order-lbl b.bw-pri-on{color:var(--c-gold)}' +'.bw-order-acts{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}' +'.bw-btn.gold{background:var(--c-gold);border-color:var(--c-gold);color:var(--c-gold-ink)}' +'.bw-order{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}' +'.bw-ord{display:flex;align-items:center;gap:6px;min-height:64px;padding:6px;border:1px solid var(--c-line);border-radius:var(--radius-md,12px);background:var(--c-surface-2);touch-action:pan-y;-webkit-user-select:none;user-select:none}' +'.bw-ord-dragging{opacity:.72;border-color:var(--c-gold);box-shadow:0 8px 24px rgba(0,0,0,.35)}' +'.bw-drag{flex:none;width:var(--tap,44px);height:var(--tap,44px);padding:0;border:0;border-radius:var(--radius-sm,10px);background:rgba(255,255,255,.04);color:var(--c-text-2);display:inline-flex;align-items:center;justify-content:center;touch-action:none}' +'.bw-drag svg{width:22px;height:22px}' +'.bw-ord-m{flex:1;min-width:0}.bw-ord-m b{display:block;font-size:14px;font-weight:800;color:var(--c-text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bw-ord-m small,.bw-ord-m span{display:block;font-size:11px;font-weight:700;color:var(--c-text-3)}.bw-ord-m span.bw-neg{color:#FCA5A5}.bw-ord-m span.bw-pos{color:var(--c-take)}' +'.bw-ord-amt{flex:none;font-size:14px;font-weight:900;color:var(--c-gold);font-variant-numeric:tabular-nums}' +'.bw-ord-btns{display:flex;flex-direction:column;gap:2px;flex:none}.bw-ord-btns .bw-arrow{width:var(--tap,44px);height:var(--tap,44px);min-height:var(--tap,44px);border-radius:var(--radius-sm,8px)}.bw-ord-btns .bw-arrow:disabled{opacity:.32}' +'.bw-order-card .bw-k{margin-bottom:2px}' +
      '.bw-viewseg{margin:0}' +'.bw-order-lbl{margin-top:8px;font-size:13px;font-weight:700;color:var(--c-text-3)}.bw-order-lbl b{color:var(--c-text-1);font-weight:900}.bw-order-lbl b.bw-pri-on{color:var(--c-gold)}' +'.bw-call{margin:6px 0 0;padding:6px 8px;border-radius:var(--radius-sm,10px);font-size:12px;font-weight:800;line-height:1.3;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}' +'.bw-call-short{background:rgba(248,113,113,.16);color:#FCA5A5}' +'.bw-call-hold{background:rgba(242,201,76,.12);color:var(--c-gold)}' +'.bw-res{margin:4px 0 0;font-size:11px;font-weight:700;color:var(--c-text-3)}' +'.bw-chip-hold,.bw-chip-part{background:rgba(242,201,76,.16);color:var(--c-gold)}' +'.bw-scard-hold{border-color:rgba(242,201,76,.35)}' +'.bw-fuel-btn{margin:6px 0 0;align-self:flex-start}' +'.bw-scard-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +'.bw-amb{color:var(--c-gold)}' +'.bw-fp{position:fixed;inset:0;z-index:80;display:flex;align-items:flex-end;justify-content:center;padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}' +'.bw-fp-bg{position:absolute;inset:0;background:rgba(0,0,0,.55)}' +'.bw-fp-wrap{position:relative;z-index:1;width:100%;max-width:430px;max-height:calc(100vh - 96px);padding:8px;display:flex;flex-direction:column}' +'.bw-fp-card{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-lg,16px);padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px;box-shadow:0 16px 48px rgba(0,0,0,.45);max-height:100%;overflow:hidden}' +'.bw-fp-card h3{margin:0;font-size:15px;font-weight:800;color:var(--c-text-1);line-height:1.35}' +'.bw-fp-top{display:flex;align-items:center;justify-content:space-between;gap:8px}' +'.bw-fp-body{overflow:auto;-webkit-overflow-scrolling:touch;flex:1;min-height:0;display:flex;flex-direction:column;gap:6px}' +'.bw-fp-row,.bw-fp-acts,.bw-fp-chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +'.bw-fp-acts{padding-top:8px;border-top:1px solid var(--c-line);flex:none}' +'.bw-fp-card input{flex:1;min-height:var(--tap,44px);min-width:0;padding:0 12px;border-radius:var(--radius-md,12px);border:1px solid var(--c-line);background:var(--c-surface-2);color:var(--c-text-1);font:inherit;font-weight:800}' +'.bw-fp-pend{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}' +'.bw-fp-pend li{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;font-weight:700;color:var(--c-text-2)}' +'.bw-fp-big{display:flex;align-items:center;gap:6px;min-height:64px;padding:0 14px;border-radius:var(--radius-md,12px);border:2px solid var(--c-gold);background:var(--c-surface-2)}' +'.bw-fp-big span{font-size:28px;font-weight:900;color:var(--c-gold)}' +'.bw-fp-card .bw-fp-big input{border:0;background:transparent;font-size:32px;font-weight:900;min-height:60px;padding:0}' +'.bw-fp-card .bw-fp-big input:focus{outline:none}' +'.bw-fp-steps{list-style:none;margin:0;padding:0;display:flex;gap:4px}' +'.bw-fp-steps li{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10px;font-weight:800;color:var(--c-text-3);text-align:center;border-top:3px solid var(--c-line);padding-top:4px}' +'.bw-fp-steps li i{font-style:normal}' +'.bw-fp-steps li.past{border-top-color:#34D399;color:#34D399}' +'.bw-fp-steps li.on{border-top-color:var(--c-gold);color:var(--c-gold)}' +'.bw-st{font-size:11px;font-weight:800;padding:2px 8px;border-radius:99px}' +'.bw-st-sent{background:rgba(242,201,76,.16);color:var(--c-gold)}' +'.bw-st-rec{background:rgba(52,211,153,.16);color:#34D399}' +'@media (min-width:720px){.bw-fp{align-items:center}}' +
      '@media (min-width:900px){.bw-slide{flex-basis:400px}.bw-track{padding-left:0}}' +
      '@media (min-width:900px){.bw-row{grid-template-columns:70px 1fr 120px 120px;font-size:14px}}';
    document.head.appendChild(s);
  })();

  function bindAcctCopy() {
    if (window.__brAcctCopyBound) return;
    window.__brAcctCopyBound = true;
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest && e.target.closest('[data-ln-acct]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      var id = btn.getAttribute('data-ln-acct');
      var num = '';
      if (window.BlackRamBills && window.BlackRamBills.accountNumber) num = window.BlackRamBills.accountNumber(id);
      if (!num) {
        var d = fin();
        var L = d && d.loans && (d.loans.loans || []).filter(function (x) { return x.id === id; })[0];
        num = L && L.account_number ? String(L.account_number).trim() : '';
        if (!num && d) {
          var b = (d.bills || []).filter(function (x) { return x.id === id; })[0];
          num = b && b.account_number ? String(b.account_number).trim() : '';
        }
      }
      if (!num) return;
      function done(ok) {
        var live = btn.querySelector('.ln-acct-live');
        var label = btn.querySelector('.ln-acct-k');
        var nEl = btn.querySelector('.ln-acct-n');
        btn.classList.toggle('is-copied', !!ok);
        if (label) label.textContent = ok ? 'Copied' : 'Acct #';
        if (nEl) nEl.hidden = !!ok;
        if (live) live.textContent = ok ? 'Copied' : '';
        btn.setAttribute('aria-label', ok ? 'Copied' : 'Copy account number');
        clearTimeout(btn._lnCopyT);
        btn._lnCopyT = setTimeout(function () {
          if (!btn.isConnected) return;
          btn.classList.remove('is-copied');
          if (label) label.textContent = 'Acct #';
          if (nEl) nEl.hidden = false;
          if (live) live.textContent = '';
          btn.setAttribute('aria-label', 'Copy account number');
        }, 1800);
      }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = num; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        try { ta.setSelectionRange(0, num.length); } catch (e2) { /* ignore */ }
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e3) { ok = false; }
        document.body.removeChild(ta); done(!!ok);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(num).then(function () { done(true); }, fallback);
      else fallback();
    }, true);
  }
  function init() {
    st.view = vget();
    loadPubDue();
    bindAcctCopy();
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st.fuelPanel) closeFuelPanel(); });
    document.addEventListener('blackram:tab', function (e) { if (e.detail && e.detail.tab === 'bills') load(false); });
    document.addEventListener('blackram:financials', function () { var p = document.getElementById('panel-bills'); if (p && !p.hidden) render(); });
    document.addEventListener('blackram:feed-due', function () { var p = document.getElementById('panel-bills'); if (p && !p.hidden) render(); });
    document.addEventListener('blackram:loans-ready', function () { var p = document.getElementById('panel-bills'); if (p && !p.hidden) load(false); });
    var p = document.getElementById('panel-bills'); if (p && !p.hidden) load(false);
  }
  function copyText(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(s).then(function () { return true; }).catch(function () {
        try {
          var t = document.createElement('textarea'); t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.left = '-9999px';
          document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); return true;
        } catch (e) { return false; }
      });
    }
    try {
      var t2 = document.createElement('textarea'); t2.value = s; document.body.appendChild(t2); t2.select(); document.execCommand('copy'); document.body.removeChild(t2); return Promise.resolve(true);
    } catch (e) { return Promise.resolve(false); }
  }
  function paydownImpact(d, amount) {
    var M = model(d, st.range || '30'), start = M.start, X = Math.abs(Number(amount) || 0);
    var after = rnd((start != null ? start : 0) - X);
    var beforeMap = {};
    (M.allDated || M.ev || []).forEach(function (e) { beforeMap[e.id + ':' + e.date] = { tag: e.tag, need: e.need || 0 }; });
    var clone = (M.allDated || M.ev || []).map(function (e) { return { id: e.id, name: e.name, date: e.date, amount: e.amount, tier: e.tier || tierOf(e) }; });
    applyPlan(clone, after, M.inflows || []);
    var warns = [];
    clone.forEach(function (e) {
      if (e.tier > 3) return;
      var prev = beforeMap[e.id + ':' + e.date] || {}, lab = tierName(e.tier);
      if (e.tag === 'short') {
        var worse = rnd((e.need || 0) - (prev.need || 0));
        if (worse > 0.005) warns.push('Warning: this leaves ' + lab + ' ' + m0(worse) + ' more short (' + m0(e.need) + ' needed by ' + md(e.date) + ')');
        else warns.push(lab + ' short - needs ' + m0(e.need) + ' by ' + md(e.date));
      }
    });
    return { before: start, after: after, amount: X, warns: warns };
  }
  function weekOfNote(t) {
    var d = new Date((t || today()) + 'T12:00:00'), dow = d.getDay();
    return addDays(iso(d), dow === 0 ? -6 : 1 - dow);
  }
  function closeFuelPanel() {
    var el = document.getElementById('bw-fuel-panel');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    st.fuelPanel = false;
  }
  function pendingListHtml(fs, d) {
    var pending = fs.pending || [], done = fs.done || [], out = '', led = d ? ledgerPaydowns(d).slice(0, 3) : [];
    if (led.length) {
      out += '<div class="bw-k">Bank Ledger</div><ul class="bw-fp-pend">' + led.map(function (p) {
        return '<li><span><b>' + m2(p.amount) + '</b> ' + md(p.date) + '</span><span class="bw-st ' + (p.pending ? 'bw-st-sent' : 'bw-st-rec') + '">' + (p.pending ? 'Sent (pending)' : 'Reconciled') + '</span></li>';
      }).join('') + '</ul>';
    }
    if (pending.length) {
      out += '<div class="bw-k">Sent (pending)</div><ul class="bw-fp-pend">' + pending.map(function (p, i) {
        return '<li><span><b>' + m2(p.amount) + '</b> ' + md(p.date) + '</span><span class="bw-st bw-st-sent">Sent (pending)</span>' +
          '<button type="button" class="bw-btn" data-bw-fp-clear="' + i + '">Clear</button></li>';
      }).join('') + '</ul>';
    }
    if (done.length) {
      out += '<div class="bw-k">Reconciled</div><ul class="bw-fp-pend">' + done.slice(0, 3).map(function (p) {
        return '<li><span><b>' + m2(p.amount) + '</b> ' + md(p.date) + '</span><span class="bw-st bw-st-rec">Reconciled</span></li>';
      }).join('') + '</ul>';
    }
    return out;
  }
  function fpStep(fs, draft, d) {
    var led = d ? ledgerPaydowns(d) : [];
    if (draft && draft.status === 'ready' && draft.amount > 0) return 2;
    if (draft && draft.amount > 0) return 1;
    if ((fs.pending || []).length || (led[0] && led[0].pending)) return 3;
    if ((fs.done || []).length || led.length) return 4;
    return 1;
  }
  function stepperHtml(step) {
    var names = ['Draft', 'Ready', 'Sent (pending)', 'Reconciled'];
    return '<ol class="bw-fp-steps" id="bw-fp-steps" aria-label="Status">' + names.map(function (n, i) {
      return '<li class="' + (i + 1 === step ? 'on' : (i + 1 < step ? 'past' : '')) + '"' + (i + 1 === step ? ' aria-current="step"' : '') + '><i>' + (i + 1) + '</i><span>' + n + '</span></li>';
    }).join('') + '</ol>';
  }
  function fuelPanelInner(d) {
    var fs = loadFuel(), fuel = d ? fuelWeekly(d, today()) : null, since = d ? fuelSincePaydown(d) : null;
    var bal = fs.balance != null && isFinite(Number(fs.balance)) ? Number(fs.balance) : null;
    var draft = fs.draft && fs.draft.amount > 0 ? fs.draft : null;
    if (!pin()) {
      return '<div class="bw-fp-card"><div class="bw-k">Fuel Card Paydown</div><h3>Enter the app PIN</h3>' +
        '<form id="bw-fp-pin"><label class="bw-hd" for="bw-fp-pin-in">PIN</label><input id="bw-fp-pin-in" type="password" inputmode="numeric" autocomplete="off" /><button type="submit" class="bw-btn gold">Unlock</button></form>' +
        '<p class="bw-fine">Cash and the card balance stay PIN-gated. This panel does not move money.</p></div>';
    }
    if (!d || !d.bills) return '<div class="bw-fp-card"><div class="bw-k">Fuel Card Paydown</div><p class="bw-fine">Loading financials...</p></div>';
    var hint = [];
    if (fuel) hint.push('Weekly reserve ' + m2(fuel.amount) + '.');
    if (since && since.amount > 0) hint.push('Fuel since the ' + md(since.since) + ' paydown ' + m2(since.amount) + '.');
    return '<div class="bw-fp-card" role="document">' +
      '<div class="bw-fp-top"><div class="bw-k">Fuel Card Paydown</div><button type="button" class="bw-btn" id="bw-fp-close" aria-label="Close">Close</button></div>' +
      stepperHtml(fpStep(fs, draft, d)) +
      '<div class="bw-fp-body">' +
      '<label class="bw-hd" for="bw-fp-amt">Amount to send</label>' +
      '<div class="bw-fp-big"><span aria-hidden="true">$</span><input id="bw-fp-amt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" autocomplete="off" value="' + (draft ? draft.amount : '') + '" /></div>' +
      '<div class="bw-fp-chips" role="group" aria-label="Prefill amount">' +
      '<button type="button" class="bw-btn" data-bw-chip="full">Full balance</button>' +
      '<button type="button" class="bw-btn" data-bw-chip="half">Half</button></div>' +
      '<div class="bw-fp-impact" id="bw-fp-impact"></div>' +
      '<div class="bw-fp-row"><label class="bw-hd" for="bw-fp-bal" style="flex:none">Card balance</label>' +
      '<input id="bw-fp-bal" type="number" inputmode="decimal" min="0" step="0.01" placeholder="Enter balance" value="' + (bal != null ? bal : '') + '" />' +
      '<button type="button" class="bw-btn" id="bw-fp-savebal">Save</button></div>' +
      (since && since.amount > 0 ? '<button type="button" class="bw-btn" id="bw-fp-useledger" data-amt="' + since.amount + '">Use ledger fuel ' + m2(since.amount) + ' as balance</button>' : '') +
      (hint.length ? '<p class="bw-fine">' + esc(hint.join(' ')) + '</p>' : '') +
      pendingListHtml(fs, d) +
      '</div>' +
      '<div class="bw-fp-acts">' +
      '<button type="button" class="bw-btn gold" id="bw-fp-ready">Ready - tell bot to send</button>' +
      '<button type="button" class="bw-btn" id="bw-fp-sent">Mark sent</button></div>' +
      '<p class="bw-fine" id="bw-fp-msg" aria-live="polite">Saved on this phone only. The app does not move money.</p>' +
      '</div>';
  }
  function paintImpact() {
    var d = fin(), inp = document.getElementById('bw-fp-amt'), box = document.getElementById('bw-fp-impact');
    if (!box || !d) return;
    var X = inp ? Number(inp.value) : 0;
    if (!isFinite(X) || X <= 0) { box.innerHTML = '<p class="bw-fine">Enter an amount to see the cash impact.</p>'; return; }
    var im = paydownImpact(d, X);
    var warns = (im.warns || []).map(function (w) { return '<div class="bw-call bw-call-short">' + esc(w) + '</div>'; }).join('');
    box.innerHTML = '<div class="bw-ba"><div><span>Before</span><b>' + m2(im.before) + '</b></div><div><span>After</span><b class="' + (im.after < 0 ? 'bw-neg' : 'bw-pos') + '">' + m2(im.after) + '</b></div></div>' + warns;
  }
  function bindFuelPanel(d) {
    var root = document.getElementById('bw-fuel-panel'); if (!root) return;
    function msg(t) { var m = document.getElementById('bw-fp-msg'); if (m) m.textContent = t || ''; }
    var cl = document.getElementById('bw-fp-close'); if (cl) cl.addEventListener('click', closeFuelPanel);
    var bg = root.querySelector('.bw-fp-bg'); if (bg) bg.addEventListener('click', closeFuelPanel);
    var pf = document.getElementById('bw-fp-pin');
    if (pf) pf.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = (document.getElementById('bw-fp-pin-in').value || '').trim(); if (!v) return;
      try { localStorage.setItem(PIN_KEY, v); } catch (er) { /* ignore */ }
      var B = window.BlackRamBills;
      if (B && B.ensure) B.ensure(function () { openFuelPaydown(); }, true);
      else openFuelPaydown();
    });
    var amt = document.getElementById('bw-fp-amt'), bal = document.getElementById('bw-fp-bal');
    function currentBal() {
      var n = bal ? Number(bal.value) : NaN;
      if (isFinite(n) && n >= 0) return n;
      var fs = loadFuel();
      return fs.balance != null ? Number(fs.balance) : 0;
    }
    function amtVal() { var n = amt ? Number(amt.value) : 0; return isFinite(n) && n > 0 ? rnd(n) : 0; }
    function saveDraft(status) {
      var fs = loadFuel(), n = amtVal();
      if (n > 0) fs.draft = { amount: n, status: status || 'draft', at: today() }; else delete fs.draft;
      saveFuel(fs);
      var st2 = document.getElementById('bw-fp-steps');
      if (st2) st2.outerHTML = stepperHtml(fpStep(fs, fs.draft, fin()));
    }
    root.querySelectorAll('[data-bw-chip]').forEach(function (b2) {
      b2.addEventListener('click', function () {
        var k = b2.getAttribute('data-bw-chip'), tot = currentBal();
        if (!tot) { msg('Enter the card balance first.'); if (bal) bal.focus(); return; }
        if (amt) amt.value = String(rnd(k === 'half' ? tot / 2 : tot));
        saveDraft('draft'); paintImpact(); msg('');
      });
    });
    if (amt) amt.addEventListener('input', function () { saveDraft('draft'); paintImpact(); });
    var saveb = document.getElementById('bw-fp-savebal');
    if (saveb) saveb.addEventListener('click', function () {
      var n = bal ? Number(bal.value) : NaN;
      if (!isFinite(n) || n < 0) { msg('Enter a valid balance.'); return; }
      var fs = loadFuel(); fs.balance = rnd(n); fs.balanceSetAt = today(); saveFuel(fs); msg('Balance saved.'); paintImpact();
    });
    var use = document.getElementById('bw-fp-useledger');
    if (use) use.addEventListener('click', function () {
      var n = Number(use.getAttribute('data-amt')); if (!isFinite(n)) return;
      if (bal) bal.value = String(n);
      var fs = loadFuel(); fs.balance = rnd(n); fs.balanceSetAt = today(); fs.balanceNote = 'ledger fuel since last paydown'; saveFuel(fs);
      msg('Balance set from ledger fuel. Edit if the statement differs.');
    });
    var ready = document.getElementById('bw-fp-ready');
    if (ready) ready.addEventListener('click', function () {
      var X = amtVal();
      if (!X) { msg('Enter the amount to send first.'); if (amt) amt.focus(); return; }
      saveDraft('ready');
      var line = 'Send fuel paydown $' + X.toFixed(2);
      copyText(line).then(function (ok) { msg(ok ? ('Ready. Copied: ' + line + ' - paste it to the bot.') : ('Ready. Tell the bot: ' + line)); });
    });
    var sent = document.getElementById('bw-fp-sent');
    if (sent) sent.addEventListener('click', function () {
      var X = amtVal();
      if (!X) { msg('Enter the amount first.'); if (amt) amt.focus(); return; }
      var fs = loadFuel(), week = weekOfNote(today());
      fs.pending = fs.pending || [];
      fs.pending.push({ amount: X, date: today(), weekOf: week, note: 'week of ' + md(week) });
      if (fs.balance != null) fs.balance = rnd(Math.max(0, Number(fs.balance) - X));
      delete fs.draft;
      saveFuel(fs);
      openFuelPaydown();
      var m2el = document.getElementById('bw-fp-msg'); if (m2el) m2el.textContent = 'Sent ' + m2(X) + ' (pending). Reconciled when the bank line lands. No money was moved here.';
      var rootEl = document.getElementById('bw-root'); if (rootEl) render();
    });
    root.querySelectorAll('[data-bw-fp-clear]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-bw-fp-clear'), fs = loadFuel();
        (fs.pending || []).splice(i, 1); saveFuel(fs); openFuelPaydown();
        var rootEl = document.getElementById('bw-root'); if (rootEl) render();
      });
    });
    paintImpact();
  }
  function openFuelPaydown() {
    st.fuelPanel = true;
    var wrap = document.getElementById('bw-fuel-panel');
    if (!wrap) {
      wrap = document.createElement('div'); wrap.id = 'bw-fuel-panel'; wrap.className = 'bw-fp';
      wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Fuel Card Paydown');
      document.body.appendChild(wrap);
    }
    wrap.innerHTML = '<div class="bw-fp-bg" tabindex="-1"></div><div class="bw-fp-wrap">' + fuelPanelInner(fin()) + '</div>';
    bindFuelPanel(fin());
    if (pin() && !fin() && window.BlackRamBills && window.BlackRamBills.ensure) {
      window.BlackRamBills.ensure(function (d) { if (st.fuelPanel) { wrap.innerHTML = '<div class="bw-fp-bg" tabindex="-1"></div><div class="bw-fp-wrap">' + fuelPanelInner(d || fin()) + '</div>'; bindFuelPanel(d || fin()); var a2 = document.getElementById('bw-fp-amt'); if (a2) try { a2.focus(); } catch (e) { /* ignore */ } } }, true);
    }
    var closeBtn = document.getElementById('bw-fp-amt') || document.getElementById('bw-fp-pin-in');
    if (closeBtn && closeBtn.focus) try { closeBtn.focus(); } catch (e) { /* ignore */ }
  }

  /* ---------- v277: one load's net poured through the next 30 days of dated bills (Boards cards) ----------
     Same bills, same due-date order and same PIN session as the Bill Waterfall above (model()). This load alone: no cash on hand,
     no other loads. The weekly fuel reserve is left out (fuel is already inside the load net). PIN-gated: without the session
     only a lock line shows, no dollars. Plain ASCII. */
  var pourCache = { raw: null, day: '', bills: null };
  function pourBills() {
    var raw = null;
    try { raw = sessionStorage.getItem(FIN_KEY); } catch (e) { raw = null; }
    if (!raw) return null;
    var t = today();
    if (pourCache.raw === raw && pourCache.day === t) return pourCache.bills;
    var bills = null;
    try {
      var M = model(JSON.parse(raw), '30');
      bills = (M.allDated || []).filter(function (e) { return e.date && e.date <= M.end && e.amount > 0 && !e.reserve; }).sort(dueSort).map(function (e) {
        var nm = SHORT[e.id] || String(e.name || 'Bill').replace(/\s*\(.*$/, '');
        return { name: nm.length > 18 ? nm.slice(0, 17) + '.' : nm, date: e.date, amount: e.amount, overdue: e.date < t };
      });
    } catch (e2) { bills = null; }
    pourCache = { raw: raw, day: t, bills: bills };
    return bills;
  }
  function pour(net) {
    var bills = pourBills();
    if (!bills) return { locked: true };
    var rem = Math.max(0, Number(net) || 0), tot = 0, steps = [];
    bills.forEach(function (b) {
      var pay = Math.min(rem, b.amount);
      rem = rnd(rem - pay); tot = rnd(tot + b.amount);
      steps.push({ name: b.name, date: b.date, amount: b.amount, overdue: b.overdue, paid: rnd(pay), short: rnd(b.amount - pay), left: rem, state: pay >= b.amount - 0.005 ? 'full' : pay > 0.005 ? 'part' : 'none' });
    });
    var full = steps.filter(function (x) { return x.state === 'full'; }), part = steps.filter(function (x) { return x.state === 'part'; })[0] || null;
    return { locked: false, net: Number(net) || 0, steps: steps, total: tot, left: rem, nFull: full.length, n: steps.length, part: part, lastFull: full.length ? full[full.length - 1].date : null, shortTot: rnd(Math.max(0, tot - Math.max(0, Number(net) || 0))) };
  }
  function pourHtml(net) {
    var P = pour(net);
    if (P.locked) return '<div class="bwp bwp-lock"><b>Bill waterfall</b><span>PIN in Finance unlocks it</span></div>';
    if (!P.n) return '<div class="bwp"><div class="bwp-h"><b>Bill waterfall</b><span>no dated bills in 30 days</span></div></div>';
    var tot = P.total + P.left;
    var bar = P.steps.map(function (x) {
      var f = x.amount > 0 ? Math.round(x.paid / x.amount * 100) : 0;
      return '<i class="bwp-s bwp-' + x.state + '" style="flex:' + x.amount.toFixed(2) + ' 1 0" title="' + esc(x.name + ' ' + md(x.date) + ' ' + m0(x.amount)) + '"><u style="width:' + f + '%"></u></i>';
    }).join('') + (P.left > 0.5 ? '<i class="bwp-s bwp-left" style="flex:' + P.left.toFixed(2) + ' 1 0" title="' + esc('Left after bills ' + m0(P.left)) + '"></i>' : '');
    var call;
    if (P.net <= 0) call = '<span class="bwp-bad">Adds nothing to bills</span>';
    else if (P.left > 0.5) call = '<span class="bwp-good">Covers all ' + P.n + ' bills. Leftover <b>' + esc(m0(P.left)) + '</b></span>';
    else call = '<span class="' + (P.nFull ? 'bwp-warn' : 'bwp-bad') + '">Covers ' + P.nFull + ' of ' + P.n + ' bills' + (P.lastFull ? ' through ' + esc(md(P.lastFull)) : '') + (P.part ? ', part of ' + esc(P.part.name) + ' (short ' + esc(m0(P.part.short)) + ')' : '') + '. Still short <b>' + esc(m0(P.shortTot)) + '</b></span>';
    var rows = P.steps.map(function (x) {
      return '<li class="bwp-r bwp-r-' + x.state + '"><span class="bwp-n">' + esc(x.name) + '</span><span class="bwp-d">' + (x.overdue ? 'overdue' : esc(md(x.date))) + '</span><span class="bwp-a">' + esc(m0(x.amount)) + '</span><span class="bwp-k">' + (x.state === 'full' ? 'paid' : x.state === 'part' ? esc(m0(x.paid)) + ' of it' : 'unpaid') + '</span><span class="bwp-l">' + esc(m0(x.left)) + '</span></li>';
    }).join('');
    return '<div class="bwp" role="group" aria-label="Bill waterfall for this load"><div class="bwp-h"><b>Bill waterfall</b><span>net ' + esc(m0(P.net)) + ' into ' + esc(m0(P.total)) + ' due in 30 days</span></div>' +
      '<div class="bwp-bar" role="img" aria-label="' + esc('Net ' + m0(P.net) + ' poured through ' + P.n + ' bills in due-date order') + '">' + bar + '</div>' +
      '<div class="bwp-call">' + call + '</div>' +
      '<details class="bwp-more"><summary>Bills in due-date order</summary><ul class="bwp-list"><li class="bwp-r bwp-hd"><span class="bwp-n">Bill</span><span class="bwp-d">Due</span><span class="bwp-a">Amt</span><span class="bwp-k">This load</span><span class="bwp-l">Left</span></li>' + rows + '</ul>' +
      '<p class="bwp-fine">This load alone: no cash on hand, no other loads, pay date not modeled. Weekly fuel reserve left out (fuel is in the net). Dated bills only.</p></details></div>';
  }

  window.BlackRamBillWaterfall = { pourHtml: pourHtml, pour: pour, runwayCard: runwayCard, runway: function () { var d = fin(); return d ? runway(d) : null; }, render: render, show: function () { load(false); }, model: function (r) { var d = fin(); return d ? model(d, r || st.range) : null; }, applyPublicDue: applyPublicDue, openFirst: function () { st.carIdx = 0; st.reorder = false; }, go: function (i) { st.carIdx = i || 0; if (st.goCard) st.goCard(st.carIdx, false); }, setReorder: function (on) { st.reorder = !!on; render(); }, setOrder: function (keys) { st.view = 'priority'; if (!keys || !keys.length) savePri([], 'duedate'); else savePri(keys, 'priority'); st.carIdx = 0; render(); }, setView: function (v) { st.view = v === 'priority' ? 'priority' : 'duedate'; savePri(loadPri(), st.view); st.carIdx = 0; st.reorder = false; render(); }, keys: function () { var d = fin(); return d ? (model(d, st.range).keys || []) : []; }, openFuelPaydown: openFuelPaydown };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

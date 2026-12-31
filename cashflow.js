/* Black Ram Logistics - all-time cash flow chart (v373).
   Deposit bars stay separate from expense bars. The running net is a
   step line that rises on deposits and falls on expenses. Day view is the default.
   PIN-gated: every amount comes from the relay /financials payload already
   loaded by Finance (transactions, accounting revenue and expenses, load
   payments, receivables). Nothing financial is stored in this repo.
   The chart stays off the page until Finance is unlocked.
   Income is load pay actually received plus other real deposits.
   The Bulk Environmental mirror-claim settlement is not income. The Ram
   mirror repair is booked against that settlement, not as an operating
   expense. Internal transfers between company accounts are skipped when
   they can be identified. DEF stays inside Fuel.
   Plain ASCII. */
(function () {
  'use strict';

  var FIN_KEY = 'blackram_fin_session_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var GROUP_KEY = 'blackram_cashflow_group_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var st = { group: 'day', sel: '', hover: '', scrolled: false };
  var lastHostW = 0;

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
    if (window.BlackRamApp && window.BlackRamApp.financePayload) {
      var live = window.BlackRamApp.financePayload();
      if (live) return live;
    }
    try {
      var raw = sessionStorage.getItem(FIN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function unlocked(d) {
    if (!pin()) return false;
    d = d || payload();
    return !!(d && (d.account || d.transactions || d.accounting || d.load_costs));
  }
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '-';
    var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < -0.004 ? '-$' : '$') + a;
  }
  function money0(n) {
    if (n == null || !isFinite(n)) return '-';
    var a = Math.abs(Math.round(n)).toLocaleString('en-US');
    return (n <= -0.5 ? '-$' : '$') + a;
  }
  function isoDay(v) {
    var s = String(v || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }
  function todayIso(d) {
    var asOf = isoDay(d && (d.as_of || d.bank_as_of));
    if (asOf) return asOf;
    var n = new Date();
    var m = n.getMonth() + 1, day = n.getDate();
    return n.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function addDays(iso, n) {
    var t = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n);
    var d = new Date(t);
    var m = d.getUTCMonth() + 1, day = d.getUTCDate();
    return d.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function mondayOf(iso) {
    var t = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    var wd = new Date(t).getUTCDay();
    var back = wd === 0 ? 6 : wd - 1;
    return addDays(iso, -back);
  }
  function dayLbl(iso) {
    if (!iso) return '';
    return Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10));
  }
  function monLbl(ym) {
    var p = String(ym || '').split('-');
    return (MON[Number(p[1]) - 1] || '') + ' ' + (p[0] || '');
  }
  function blobOf(x) {
    if (!x) return '';
    return [x.desc, x.vendor, x.bank_text, x.category, x.cat, x.kind, x.note, x.payer, x.title,
      x.via, x.broker, x.load, x.id, x.label, x.source, x.what, x.detail].join(' ');
  }
  function catKey(c) {
    if (window.BlackRamApp && window.BlackRamApp.catKey) return window.BlackRamApp.catKey(c);
    return String(c == null ? 'other' : c).replace(/\s+/g, ' ').trim().toLowerCase() || 'other';
  }
  function catName(c) {
    if (window.BlackRamApp && window.BlackRamApp.catName) return window.BlackRamApp.catName(c);
    return String(c || 'Other');
  }
  function isDef(x) {
    if (catKey(x && (x.cat || x.category)) === 'def') return true;
    return /\bdef\b|blue\s*def|diesel exhaust/i.test(blobOf(x));
  }
  function isFuel(x) {
    var cat = catKey(x && (x.cat || x.category));
    return cat === 'fuel' || cat === 'def' || isDef(x) || /fuel|diesel|pilot|love'?s|ta\b|petro|mudflap/i.test(blobOf(x));
  }
  function expenseCat(x) {
    if (isFuel(x) || isDef(x)) return 'Fuel';
    var raw = (x && (x.cat || x.category || x.cat_raw)) || '';
    if (raw) return catName(raw);
    var t = blobOf(x);
    if (/driver pay|meshach/i.test(t)) return 'Driver pay';
    if (/insurance|progressive/i.test(t)) return 'Insurance';
    if (/note|loan|synchrony|ally|truck payment|trailer payment/i.test(t)) return 'Loan notes';
    if (/toll|scale/i.test(t)) return 'Tolls/scales';
    if (/repair|maint/i.test(t)) return 'Repairs';
    return 'Other';
  }
  function isClaimItem(x) {
    var t = blobOf(x);
    if (/bulk environmental/i.test(t)) return true;
    if (/claim\s*#?\s*2320/i.test(t)) return true;
    if (/\b2320\b/.test(t) && /claim|bulk|settlement|mirror/i.test(t)) return true;
    if (/mirror/i.test(t) && /claim|settlement|repair/i.test(t)) return true;
    if (x && (x.kind === 'settlement' || /^bulk/i.test(String(x.id || '')))) return true;
    return false;
  }
  function isTransfer(x) {
    var t = blobOf(x);
    var cat = String((x && (x.category || x.kind)) || '').toLowerCase();
    if (/transfer|internal/.test(cat)) return true;
    if (/internal transfer|transfer (to|from)|between (own )?accounts|own account/i.test(t)) return true;
    if (/bluevine/i.test(t) && /transfer/i.test(t)) return true;
    if (/amex/i.test(t) && /payment|paydown|autopay/i.test(t) && /bluevine|checking|from/i.test(t)) return false;
    return false;
  }
  function isPending(t) {
    if (!t) return false;
    if (t.pending === true || t.posting === true) return true;
    var s = String(t.posting || t.status || '').toLowerCase();
    return s === 'pending' || s === 'posting';
  }
  function isCardPaydown(t) {
    var cat = String((t && t.category) || '').toLowerCase();
    var kind = String((t && t.kind) || '').toLowerCase();
    if (cat === 'card payment' || kind === 'card') return /payment|paydown|card/i.test(blobOf(t));
    return /fuel and expense card payment|card payment|amex payment/i.test(blobOf(t));
  }
  function paidStatus(s) {
    var raw = String(s || '');
    if (/unpaid|not paid|due|pending/i.test(raw) && !/paid|deposit/i.test(raw)) return false;
    return /paid|deposit|received/i.test(raw);
  }
  function near(a, b) { return Math.abs(num(a) - num(b)) < 0.03; }

  function loadSavedGroup() {
    /* Day view on every load so deposit and expense swings stay visible. */
    st.group = 'day';
  }
  loadSavedGroup();

  function pushItem(list, item) {
    if (!item || !item.date || !isFinite(item.amount) || Math.abs(item.amount) < 0.005) return;
    list.push(item);
  }

  function collect(d) {
    var items = [];
    var settlement = [];
    var A = d && d.accounting;
    var usedTx = {};
    var txs = (d && d.transactions) || [];

    function markTx(i) { usedTx[i] = 1; }
    function matchTx(date, amount, hint) {
      var i, t, h = String(hint || '').toLowerCase();
      for (i = 0; i < txs.length; i++) {
        if (usedTx[i]) continue;
        t = txs[i];
        if (isPending(t)) continue;
        if (isoDay(t.date) !== date) continue;
        if (!near(t.amount, amount) && !near(t.amount, -amount) && !near(Math.abs(t.amount), Math.abs(amount))) continue;
        if (h && blobOf(t).toLowerCase().indexOf(h) < 0 && String(t.desc || '').toLowerCase().indexOf(h) < 0) {
          if (!near(Math.abs(t.amount), Math.abs(amount))) continue;
        }
        markTx(i);
        return t;
      }
      return null;
    }

    if (A && Array.isArray(A.revenue)) {
      A.revenue.forEach(function (r) {
        if (!r) return;
        if (isClaimItem(r)) {
          settlement.push({
            date: isoDay(r.dep_date || r.pickup),
            desc: (r.broker || 'Claim') + (r.load ? ' ' + r.load : ''),
            category: 'Claim settlement',
            amount: num(r.dep_amount != null ? r.dep_amount : r.gross),
            side: 'settlement'
          });
          return;
        }
        var dep = r.dep_amount != null ? num(r.dep_amount) : (paidStatus(r.status) ? num(r.net_due) : 0);
        var when = isoDay(r.dep_date);
        if (!when || dep <= 0.004) return;
        matchTx(when, dep, r.load);
        pushItem(items, {
          date: when,
          desc: (r.broker || 'Load') + (r.load ? ' #' + r.load : ''),
          category: 'Load pay',
          amount: dep,
          side: 'in'
        });
      });
    }

    var payLoads = d && d.load_costs && d.load_costs.pay && d.load_costs.pay.loads;
    if (payLoads && typeof payLoads === 'object') {
      Object.keys(payLoads).forEach(function (id) {
        var p = payLoads[id];
        if (!p) return;
        var dep = num(p.deposited != null ? p.deposited : p.amount);
        var when = isoDay(p.date || p.dep_date);
        if (!when || dep <= 0.004) return;
        var already = items.some(function (it) {
          return it.side === 'in' && it.date === when && near(it.amount, dep);
        });
        if (already) return;
        if (isClaimItem(p) || isClaimItem({ load: id, desc: p.note })) return;
        matchTx(when, dep, id);
        pushItem(items, {
          date: when,
          desc: 'Load #' + id,
          category: 'Load pay',
          amount: dep,
          side: 'in'
        });
      });
    }

    if (A && Array.isArray(A.expenses)) {
      A.expenses.forEach(function (x) {
        if (!x) return;
        var amt = num(x.amount);
        if (amt <= 0.004) return;
        var when = isoDay(x.date);
        if (!when) return;
        if (isClaimItem(x)) {
          settlement.push({
            date: when,
            desc: x.vendor || x.desc || 'Mirror repair',
            category: 'Claim settlement',
            amount: -amt,
            side: 'settlement'
          });
          matchTx(when, -amt, x.vendor);
          return;
        }
        matchTx(when, -amt, x.vendor);
        pushItem(items, {
          date: when,
          desc: x.vendor || x.desc || 'Expense',
          category: expenseCat(x),
          amount: -amt,
          side: 'out'
        });
      });
    }

    var rec = d && d.receivables && d.receivables.items;
    (rec || []).forEach(function (it) {
      if (!it) return;
      var received = /^(received|paid)$/i.test(String(it.status || ''));
      if (!received) return;
      if (String(it.kind || '') === 'loan_credit') return;
      var amt = num(it.amount);
      var when = isoDay(it.received_date || it.date || it.expected_date);
      if (!when || amt <= 0.004) return;
      if (isClaimItem(it)) {
        settlement.push({
          date: when,
          desc: it.title || it.payer || 'Claim settlement',
          category: 'Claim settlement',
          amount: amt,
          side: 'settlement'
        });
        matchTx(when, amt, it.title || it.payer);
        return;
      }
      var already = items.some(function (row) {
        return row.side === 'in' && row.date === when && near(row.amount, amt);
      });
      if (already) return;
      matchTx(when, amt, it.title || it.payer);
      pushItem(items, {
        date: when,
        desc: it.title || it.payer || 'Deposit',
        category: 'Other deposit',
        amount: amt,
        side: 'in'
      });
    });

    txs.forEach(function (t, i) {
      if (!t || usedTx[i] || isPending(t)) return;
      var when = isoDay(t.date);
      var amt = num(t.amount);
      if (!when || Math.abs(amt) < 0.005) return;
      if (isTransfer(t)) { markTx(i); return; }
      if (isClaimItem(t)) {
        settlement.push({
          date: when,
          desc: t.desc || t.bank_text || 'Claim settlement',
          category: 'Claim settlement',
          amount: amt,
          side: 'settlement'
        });
        markTx(i);
        return;
      }
      if (amt > 0) {
        var alreadyIn = items.some(function (row) {
          return row.side === 'in' && row.date === when && near(row.amount, amt);
        });
        if (alreadyIn) { markTx(i); return; }
        var loadLike = /load pay|settlement|deposit/i.test(String(t.category || '') + ' ' + blobOf(t));
        pushItem(items, {
          date: when,
          desc: t.desc || t.bank_text || 'Deposit',
          category: loadLike ? 'Load pay' : 'Other deposit',
          amount: amt,
          side: 'in'
        });
        markTx(i);
        return;
      }
      var alreadyOut = items.some(function (row) {
        return row.side === 'out' && row.date === when && near(Math.abs(row.amount), Math.abs(amt));
      });
      if (alreadyOut) { markTx(i); return; }
      if (isCardPaydown(t) && A && Array.isArray(A.expenses) && A.expenses.length) {
        markTx(i);
        return;
      }
      pushItem(items, {
        date: when,
        desc: t.desc || t.bank_text || 'Payment',
        category: expenseCat(t),
        amount: amt,
        side: 'out'
      });
      markTx(i);
    });

    items.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    settlement.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return { items: items, settlement: settlement };
  }

  function bucketKey(iso, group) {
    if (group === 'month') return iso.slice(0, 7);
    if (group === 'week') return mondayOf(iso);
    return iso;
  }
  function bucketLabel(key, group) {
    if (group === 'month') return monLbl(key);
    if (group === 'week') return 'Wk ' + dayLbl(key);
    return dayLbl(key);
  }
  function nextBucket(key, group) {
    if (group === 'month') {
      var y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7)) + 1;
      if (m > 12) { y += 1; m = 1; }
      return y + '-' + (m < 10 ? '0' : '') + m;
    }
    if (group === 'week') return addDays(key, 7);
    return addDays(key, 1);
  }

  function seriesOf(d, group) {
    var pack = collect(d);
    var items = pack.items;
    var today = todayIso(d);
    var first = items.length ? items[0].date : today;
    items.forEach(function (it) { if (it.date < first) first = it.date; });
    if (first > today) first = today;
    var start = bucketKey(first, group);
    var end = bucketKey(today, group);
    var map = {};
    var keys = [];
    var k = start;
    var guard = 0;
    while (k <= end && guard < 800) {
      map[k] = { key: k, inAmt: 0, outAmt: 0, items: [], net: 0 };
      keys.push(k);
      k = nextBucket(k, group);
      guard += 1;
    }
    items.forEach(function (it) {
      var key = bucketKey(it.date, group);
      if (!map[key]) {
        map[key] = { key: key, inAmt: 0, outAmt: 0, items: [], net: 0 };
        keys.push(key);
      }
      if (it.side === 'in') map[key].inAmt += it.amount;
      else map[key].outAmt += Math.abs(it.amount);
      map[key].items.push(it);
    });
    keys.sort();
    var run = 0, totIn = 0, totOut = 0;
    keys.forEach(function (key) {
      var b = map[key];
      totIn += b.inAmt;
      totOut += b.outAmt;
      run += b.inAmt - b.outAmt;
      b.net = run;
    });
    return {
      buckets: keys.map(function (key) { return map[key]; }),
      totIn: totIn,
      totOut: totOut,
      net: totIn - totOut,
      first: first,
      today: today,
      settlement: pack.settlement,
      items: items
    };
  }

  function chartSvg(S, group) {
    var buckets = S.buckets;
    var n = Math.max(buckets.length, 1);
    var phone = window.innerWidth < 768;
    var minBar = group === 'month' ? 48 : (group === 'week' ? 32 : 22);
    var host = document.getElementById('cf-chart');
    var hostW = host ? Math.round(host.clientWidth) : 0;
    var contentW = n * minBar + 72;
    var W = phone ? Math.max(hostW || 360, contentW) : Math.max(hostW || 720, 640);
    var H = phone ? 260 : (window.innerWidth >= 1800 ? 360 : 300);
    var L = 48, R = 48, T = 22, B = 40;
    var barMax = 1;
    var runHi = 1, runLo = 0;
    buckets.forEach(function (b) {
      barMax = Math.max(barMax, b.inAmt, b.outAmt);
      runHi = Math.max(runHi, b.net);
      runLo = Math.min(runLo, b.net);
    });
    function Ybar(v) { return T + (barMax - v) / (barMax * 2) * (H - T - B); }
    function Yrun(v) { return T + (runHi - v) / Math.max(runHi - runLo, 1) * (H - T - B); }
    function barH(amount) {
      var raw = Math.abs(Ybar(0) - Ybar(amount));
      return Math.max(raw, amount > 0.004 ? 10 : 0);
    }
    var inner = W - L - R;
    var gap = inner / n;
    var bw = Math.max(6, Math.min(group === 'month' ? 22 : 10, gap * 0.38));
    var o = ['<svg class="cf-svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="All-time income and expense by date">'];
    o.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Ybar(0) + '" y2="' + Ybar(0) + '" stroke="rgba(245,241,230,.28)"/>');
    o.push('<text x="4" y="' + (Ybar(barMax) + 10) + '" font-size="10" fill="#9a93a8">' + esc(money0(barMax)) + '</text>');
    o.push('<text x="4" y="' + (Ybar(-barMax) - 2) + '" font-size="10" fill="#9a93a8">' + esc(money0(-barMax)) + '</text>');
    var step = '';
    buckets.forEach(function (b, i) {
      var cx = L + gap * i + gap / 2;
      var xIn = cx - bw - 1;
      var xOut = cx + 1;
      var y0 = Ybar(0);
      if (b.inAmt > 0.004) {
        var hIn = barH(b.inAmt);
        var yIn = y0 - hIn;
        o.push('<rect class="cf-bar cf-in" data-cf-key="' + esc(b.key) + '" data-cf-pay="' + b.inAmt.toFixed(2) + '" x="' + xIn.toFixed(1) + '" y="' + yIn.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hIn.toFixed(1) + '" rx="2" fill="#34D399"/>');
        o.push('<text class="cf-pay-lbl" x="' + (xIn + bw / 2).toFixed(1) + '" y="' + Math.max(12, yIn - 3).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#34D399">' + esc(money0(b.inAmt)) + '</text>');
      }
      if (b.outAmt > 0.004) {
        var hOut = barH(b.outAmt);
        o.push('<rect class="cf-bar cf-out" data-cf-key="' + esc(b.key) + '" x="' + xOut.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hOut.toFixed(1) + '" rx="2" fill="#F87171"/>');
      }
      o.push('<rect class="cf-hit" data-cf-key="' + esc(b.key) + '" x="' + (L + gap * i).toFixed(1) + '" y="' + T + '" width="' + gap.toFixed(1) + '" height="' + (H - T - B) + '" fill="transparent"/>');
      var yRun = Yrun(b.net);
      if (i === 0) step += 'M' + cx.toFixed(1) + ' ' + yRun.toFixed(1);
      else step += 'H' + cx.toFixed(1) + 'V' + yRun.toFixed(1);
      if (b.inAmt > 0.004 || b.outAmt > 0.004) {
        o.push('<circle class="cf-net-dot" data-cf-key="' + esc(b.key) + '" data-cf-net="' + b.net.toFixed(2) + '" cx="' + cx.toFixed(1) + '" cy="' + yRun.toFixed(1) + '" r="3.2" fill="#F2C94C" stroke="#0b0a0e" stroke-width="1"/>');
      }
      var show = group === 'month' || n <= 16 || i === 0 || i === n - 1 || i % Math.ceil(n / 8) === 0;
      if (show) {
        o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10" fill="#9a93a8">' + esc(bucketLabel(b.key, group)) + '</text>');
      }
    });
    if (step) {
      o.push('<path class="cf-net" data-cf-step="1" fill="none" stroke="#F2C94C" stroke-width="2.2" d="' + step + '"/>');
    }
    o.push('</svg>');
    return { html: o.join(''), width: W };
  }

  function detailHtml(S, group) {
    var key = st.sel || st.hover;
    if (!key) return '<p class="cf-fine">Tap or hover a bar to see that date\'s items.</p>';
    var b = null;
    S.buckets.forEach(function (row) { if (row.key === key) b = row; });
    if (!b) return '<p class="cf-fine">Tap or hover a bar to see that date\'s items.</p>';
    var title = group === 'month' ? monLbl(b.key) : (group === 'week' ? ('Week of ' + dayLbl(b.key)) : dayLbl(b.key));
    var rows = b.items.slice().sort(function (a, c) { return Math.abs(c.amount) - Math.abs(a.amount); }).map(function (it) {
      return '<li class="cf-item"><span class="cf-item-d">' + esc(it.desc) + '</span><span class="cf-item-c">' + esc(it.category) + '</span><b class="' + (it.amount >= 0 ? 'pos' : 'neg') + '">' + (it.amount >= 0 ? '+' : '') + money(it.amount) + '</b></li>';
    }).join('');
    return '<div class="cf-detail" id="cf-detail"><div class="cf-detail-h"><b>' + esc(title) + '</b><span>In ' + money(b.inAmt) + ' | Out ' + money(b.outAmt) + ' | Running net ' + money(b.net) + '</span></div>' +
      (rows ? '<ul class="cf-items">' + rows + '</ul>' : '<p class="cf-fine">No operating items on this date.</p>') + '</div>';
  }

  function settlementHtml(S) {
    if (!S.settlement.length) return '';
    var rows = S.settlement.map(function (it) {
      return '<li class="cf-item"><span class="cf-item-d">' + esc(dayLbl(it.date) + ' ' + it.desc) + '</span><span class="cf-item-c">Claim settlement</span><b>' + money(it.amount) + '</b></li>';
    }).join('');
    return '<div class="cf-settle" id="cf-settle"><div class="fin-kicker">Claim settlement pair</div>' +
      '<p class="cf-fine">The Bulk Environmental mirror claim settlement is not income. The Ram mirror repair is booked against that settlement, not as an operating expense. Both stay off the operating chart.</p>' +
      '<ul class="cf-items">' + rows + '</ul></div>';
  }

  function html(d) {
    d = d || payload();
    if (!unlocked(d)) return '';
    var S = seriesOf(d, st.group);
    var chart = chartSvg(S, st.group);
    return '<section class="fin-card cf-card" id="fin-cashflow">' +
      '<div class="cf-head"><div><div class="fin-kicker">All-time cash flow</div>' +
      '<p class="cf-fine">Money in and money out from ' + esc(dayLbl(S.first)) + ' to ' + esc(dayLbl(S.today)) + '. Load pay actually received counts as income. DEF stays inside Fuel.</p></div>' +
      '<div class="fin-seg cf-seg" role="group" aria-label="Group cash flow">' +
      '<button type="button" data-cf-group="day" aria-pressed="' + (st.group === 'day') + '">Day</button>' +
      '<button type="button" data-cf-group="week" aria-pressed="' + (st.group === 'week') + '">Week</button>' +
      '<button type="button" data-cf-group="month" aria-pressed="' + (st.group === 'month') + '">Month</button></div></div>' +
      '<div class="cf-kpis" id="cf-kpis">' +
      '<div class="cf-kpi"><span>All-time in</span><b class="pos" id="cf-tot-in">' + money(S.totIn) + '</b></div>' +
      '<div class="cf-kpi"><span>All-time out</span><b class="neg" id="cf-tot-out">' + money(S.totOut) + '</b></div>' +
      '<div class="cf-kpi"><span>Net</span><b class="' + (S.net < 0 ? 'neg' : 'pos') + '" id="cf-tot-net">' + money(S.net) + '</b></div></div>' +
      '<div class="cf-legend"><span><i class="cf-lg-in"></i>Money in</span><span><i class="cf-lg-out"></i>Money out</span><span><i class="cf-lg-net"></i>Running net</span></div>' +
      '<p class="cf-fine">Bars show that period. The gold step line is the running net and drops on each expense.</p>' +
      '<div class="cf-scroll" id="cf-chart">' + chart.html + '</div>' +
      detailHtml(S, st.group) +
      settlementHtml(S) +
      '</section>';
  }

  function redraw() {
    var root = document.getElementById('fin-root');
    if (!root) return;
    var card = document.getElementById('fin-cashflow');
    var d = payload();
    if (!unlocked(d)) {
      if (card) card.remove();
      return;
    }
    var wrap = document.createElement('div');
    wrap.innerHTML = html(d);
    var next = wrap.firstChild;
    if (card && next) card.replaceWith(next);
    else if (next) {
      var after = root.querySelector('#fin-incoming') || root.querySelector('.fin-fuel-kpi') || root.querySelector('.fin-balance');
      if (after && after.parentNode === root) after.insertAdjacentElement('afterend', next);
      else root.insertBefore(next, root.firstChild);
    }
    bind(root);
    requestAnimationFrame(function () {
      var host = document.getElementById('cf-chart');
      if (host && host.scrollWidth > host.clientWidth + 4) {
        host.scrollLeft = host.scrollWidth;
      }
    });
  }

  function bind(root) {
    root = root || document.getElementById('fin-root');
    var card = document.getElementById('fin-cashflow');
    if (!card || card.getAttribute('data-cf-bound') === '1') return;
    card.setAttribute('data-cf-bound', '1');
    requestAnimationFrame(function () {
      var host = document.getElementById('cf-chart');
      var w = host ? Math.round(host.clientWidth) : 0;
      if (w > 40 && Math.abs(w - lastHostW) > 6) {
        lastHostW = w;
        redraw();
      }
    });
    card.querySelectorAll('[data-cf-group]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.group = btn.getAttribute('data-cf-group') || 'day';
        st.sel = '';
        try { localStorage.setItem(GROUP_KEY, st.group); } catch (e) { /* ignore */ }
        redraw();
      });
    });
    function pick(key) {
      if (!key) return;
      st.sel = key;
      var d = payload();
      if (!d) return;
      var S = seriesOf(d, st.group);
      var box = card.querySelector('.cf-detail, .cf-fine');
      var htmlDetail = detailHtml(S, st.group);
      var tmp = document.createElement('div');
      tmp.innerHTML = htmlDetail;
      var next = tmp.firstChild;
      var old = card.querySelector('#cf-detail') || card.querySelector('.cf-scroll + .cf-fine');
      if (old && next) old.replaceWith(next);
    }
    card.addEventListener('click', function (e) {
      var hit = e.target.closest('[data-cf-key]');
      if (hit) pick(hit.getAttribute('data-cf-key'));
    });
    card.addEventListener('mousemove', function (e) {
      var hit = e.target.closest('[data-cf-key]');
      if (!hit) return;
      var key = hit.getAttribute('data-cf-key');
      if (st.hover === key) return;
      st.hover = key;
      if (!st.sel) pick(key);
    });
  }

  function mount() {
    if (document.documentElement.getAttribute('data-tab') !== 'fin') return;
    redraw();
  }

  document.addEventListener('blackram:financials', mount);
  document.addEventListener('blackram:tab', function (e) {
    if (e && e.detail && e.detail.tab === 'fin') setTimeout(mount, 0);
  });
  window.addEventListener('resize', function () {
    if (document.getElementById('fin-cashflow')) redraw();
  });

  window.BlackRamCashFlow = {
    html: html,
    bind: bind,
    redraw: redraw,
    series: function (d, group) { return seriesOf(d || payload(), group || st.group); },
    collect: collect
  };
})();

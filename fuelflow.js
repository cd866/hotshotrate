/* Black Ram Logistics - all-time Fuel flow chart (v373).
   Payment bars stay separate from charges. The running line is a step
   that drops on each payment date. Day view is the default.
   PIN-gated: every amount comes from data.fuel_paydown on the relay
   /financials payload the Fuel screen already loads. Nothing financial
   is stored in this repo. The chart stays off the page until unlock.
   Charges (diesel and DEF) go below zero. Every repayment and
   company_card_payment row goes above zero, including repayments that
   predate the Ben tie-out. The running line is charges minus those
   paydowns: fuel the company has not yet paid back. Owed to Ben stays
   totals.still_owed_to_ben and is not reduced a second time by a
   pre-tie-out repayment. Pass-through transfers stay out unless the
   ledger labels them as repayments.
   Plain ASCII. */
(function () {
  'use strict';

  var FIN_KEY = 'blackram_fin_session_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var GROUP_KEY = 'blackram_fuelflow_group_v1';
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
  function payload(d) {
    if (d && (d.fuel_paydown || d.account)) return d;
    if (window.BlackRamApp && window.BlackRamApp.financePayload) {
      var live = window.BlackRamApp.financePayload();
      if (live) return live;
    }
    try {
      var raw = sessionStorage.getItem(FIN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function trackerOf(d) {
    var src = payload(d);
    var fp = src && src.fuel_paydown;
    return fp && typeof fp === 'object' ? fp : null;
  }
  function unlocked(d) {
    if (!pin()) return false;
    return !!trackerOf(d);
  }
  function isNum(n) { return n != null && n !== '' && isFinite(Number(n)); }
  function num(v) { return isNum(v) ? Number(v) : 0; }
  function money(n) {
    if (!isNum(n)) return 'Unknown';
    var v = Number(n);
    var a = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (v < -0.004 ? '-$' : '$') + a;
  }
  function money0(n) {
    if (!isNum(n)) return '?';
    var v = Number(n);
    var a = Math.abs(Math.round(v)).toLocaleString('en-US');
    return (v <= -0.5 ? '-$' : '$') + a;
  }
  function isoDay(v) {
    var s = String(v || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }
  function todayIso(fp) {
    var asOf = isoDay(fp && fp.as_of);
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
    return addDays(iso, -(wd === 0 ? 6 : wd - 1));
  }
  function dayLbl(iso) {
    if (!iso) return '';
    return Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10));
  }
  function monLbl(ym) {
    var p = String(ym || '').split('-');
    return (MON[Number(p[1]) - 1] || '') + ' ' + (p[0] || '');
  }
  function productKey(p) {
    var s = String(p || '').trim();
    if (/^def$/i.test(s) || /\bdef\b/i.test(s)) return 'def';
    if (/diesel/i.test(s)) return 'diesel';
    return 'other';
  }
  function productLabel(p) {
    var k = productKey(p);
    if (k === 'def') return 'DEF';
    if (k === 'diesel') return 'Diesel';
    return 'Fuel';
  }
  function isPaydown(line) {
    if (!line) return false;
    if (line.type === 'passthrough') return false;
    if (line.type === 'ben_payment') return false;
    /* Chart paid-down counts every repayment, including rows that do not
       change Ben's current owed balance after the tie-out. */
    if (line.type === 'repayment' || line.type === 'company_card_payment') return true;
    return false;
  }
  function paydownLabel(line) {
    if (line.type === 'company_card_payment') return 'Company card paydown';
    if (line.type === 'repayment') return 'Repaid to Ben';
    return 'Paydown';
  }
  function loadSavedGroup() {
    /* Day view on every load so payment ups and downs stay visible. */
    st.group = 'day';
  }
  loadSavedGroup();

  function collect(fp) {
    var items = [];
    (fp && fp.lines || []).forEach(function (line) {
      if (!line || !isNum(line.amount)) return;
      var when = isoDay(line.date);
      if (!when) return;
      var amt = Math.abs(Number(line.amount));
      if (amt < 0.005) return;
      if (line.type === 'charge') {
        var prod = productLabel(line.product);
        items.push({
          date: when,
          desc: (line.vendor || prod) + (line.truck ? ' | ' + line.truck : ''),
          category: prod,
          amount: -amt,
          side: 'out',
          product: productKey(line.product),
          estimated: !!line.estimated
        });
        return;
      }
      if (isPaydown(line)) {
        items.push({
          date: when,
          desc: paydownLabel(line) + (line.counterparty ? ' | ' + line.counterparty : ''),
          category: paydownLabel(line),
          amount: amt,
          side: 'in',
          estimated: !!line.estimated
        });
      }
    });
    items.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return items;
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

  function sumCharges(items, product) {
    var n = 0;
    items.forEach(function (it) {
      if (it.side !== 'out') return;
      if (product && it.product !== product) return;
      n += Math.abs(it.amount);
    });
    return n;
  }
  function sumPaydowns(items) {
    var n = 0;
    items.forEach(function (it) { if (it.side === 'in') n += it.amount; });
    return n;
  }

  function seriesOf(d, group) {
    var fp = trackerOf(d);
    var items = collect(fp);
    var today = todayIso(fp);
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
      map[k] = { key: k, inAmt: 0, outAmt: 0, diesel: 0, def: 0, other: 0, estimated: false, items: [], owed: 0 };
      keys.push(k);
      k = nextBucket(k, group);
      guard += 1;
    }
    items.forEach(function (it) {
      var key = bucketKey(it.date, group);
      if (!map[key]) {
        map[key] = { key: key, inAmt: 0, outAmt: 0, diesel: 0, def: 0, other: 0, estimated: false, items: [], owed: 0 };
        keys.push(key);
      }
      if (it.side === 'in') map[key].inAmt += it.amount;
      else {
        map[key].outAmt += Math.abs(it.amount);
        if (it.product === 'def') map[key].def += Math.abs(it.amount);
        else if (it.product === 'diesel') map[key].diesel += Math.abs(it.amount);
        else map[key].other += Math.abs(it.amount);
      }
      if (it.estimated) map[key].estimated = true;
      map[key].items.push(it);
    });
    keys.sort();
    var run = 0;
    keys.forEach(function (key) {
      var b = map[key];
      run += b.outAmt - b.inAmt;
      b.owed = run;
    });
    var t = (fp && fp.totals) || {};
    var spent = isNum(t.fuel_used) ? Number(t.fuel_used) : sumCharges(items);
    var diesel = isNum(t.fuel_used_diesel) ? Number(t.fuel_used_diesel) : sumCharges(items, 'diesel');
    var def = isNum(t.fuel_used_def) ? Number(t.fuel_used_def) : sumCharges(items, 'def');
    var paid = sumPaydowns(items);
    var unpaid = spent - paid;
    var owedBen = isNum(t.still_owed_to_ben) ? Number(t.still_owed_to_ben) : null;
    return {
      buckets: keys.map(function (key) { return map[key]; }),
      spent: spent,
      diesel: diesel,
      def: def,
      paid: paid,
      unpaid: unpaid,
      owedBen: owedBen,
      owedEstimated: !!t.still_owed_estimated,
      spentEstimated: !!t.fuel_used_estimated,
      first: first,
      today: today,
      items: items
    };
  }

  function chartSvg(S, group) {
    var buckets = S.buckets;
    var n = Math.max(buckets.length, 1);
    var phone = window.innerWidth < 768;
    var minBar = group === 'month' ? 48 : (group === 'week' ? 32 : 22);
    var host = document.getElementById('ff-chart');
    var hostW = host ? Math.round(host.clientWidth) : 0;
    var contentW = n * minBar + 72;
    var W = phone ? Math.max(hostW || 360, contentW) : Math.max(hostW || 720, 640);
    var H = phone ? 260 : (window.innerWidth >= 1800 ? 360 : 300);
    var L = 48, R = 48, T = 22, B = 40;
    var barMax = 1;
    var runHi = 1, runLo = 0;
    buckets.forEach(function (b) {
      barMax = Math.max(barMax, b.inAmt, b.outAmt);
      runHi = Math.max(runHi, b.owed);
      runLo = Math.min(runLo, b.owed);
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
    var o = ['<svg class="ff-svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="All-time fuel charges and paydowns by date">'];
    o.push('<defs><pattern id="ff-est" patternUnits="userSpaceOnUse" width="6" height="6"><path d="M0 6 L6 0" stroke="#F5F1E6" stroke-width="1.2"/></pattern></defs>');
    o.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Ybar(0) + '" y2="' + Ybar(0) + '" stroke="rgba(245,241,230,.28)"/>');
    o.push('<text x="4" y="' + (Ybar(barMax) + 10) + '" font-size="10" fill="#9a93a8">' + esc(money0(barMax)) + '</text>');
    o.push('<text x="4" y="' + (Ybar(-barMax) - 2) + '" font-size="10" fill="#9a93a8">' + esc(money0(-barMax)) + '</text>');
    o.push('<text x="' + (W - 4) + '" y="' + (Yrun(runHi) + 10) + '" text-anchor="end" font-size="10" fill="#F2C94C">' + esc(money0(runHi)) + '</text>');
    var step = '';
    buckets.forEach(function (b, i) {
      var cx = L + gap * i + gap / 2;
      var xIn = cx - bw - 1;
      var xOut = cx + 1;
      var y0 = Ybar(0);
      if (b.inAmt > 0.004) {
        var hIn = barH(b.inAmt);
        var yIn = y0 - hIn;
        o.push('<rect class="ff-bar ff-in" data-ff-key="' + esc(b.key) + '" data-ff-pay="' + b.inAmt.toFixed(2) + '" x="' + xIn.toFixed(1) + '" y="' + yIn.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hIn.toFixed(1) + '" rx="2" fill="#34D399"/>');
        o.push('<text class="ff-pay-lbl" x="' + (xIn + bw / 2).toFixed(1) + '" y="' + Math.max(12, yIn - 3).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#34D399">' + esc(money0(b.inAmt)) + '</text>');
        if (b.estimated) {
          o.push('<rect data-ff-key="' + esc(b.key) + '" x="' + xIn.toFixed(1) + '" y="' + yIn.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hIn.toFixed(1) + '" rx="2" fill="url(#ff-est)" opacity=".55"/>');
        }
      }
      if (b.outAmt > 0.004) {
        var dieselH = b.diesel + b.other;
        var hOut = barH(b.outAmt);
        var hDiesel = dieselH > 0.004 ? Math.max(barH(dieselH) * (dieselH / b.outAmt), dieselH > 0.004 ? 4 : 0) : 0;
        if (hDiesel > hOut) hDiesel = hOut;
        if (dieselH > 0.004) {
          o.push('<rect class="ff-bar ff-out" data-ff-key="' + esc(b.key) + '" x="' + xOut.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(hDiesel, 1).toFixed(1) + '" rx="2" fill="#F87171"/>');
        }
        if (b.def > 0.004) {
          var hDef = Math.max(hOut - hDiesel, 4);
          o.push('<rect class="ff-bar ff-def" data-ff-key="' + esc(b.key) + '" x="' + xOut.toFixed(1) + '" y="' + (y0 + hDiesel).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hDef.toFixed(1) + '" rx="2" fill="#E879F9"/>');
        }
        if (b.estimated) {
          o.push('<rect data-ff-key="' + esc(b.key) + '" x="' + xOut.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hOut.toFixed(1) + '" rx="2" fill="url(#ff-est)" opacity=".55"/>');
        }
      }
      o.push('<rect class="ff-hit" data-ff-key="' + esc(b.key) + '" x="' + (L + gap * i).toFixed(1) + '" y="' + T + '" width="' + gap.toFixed(1) + '" height="' + (H - T - B) + '" fill="transparent"/>');
      var yRun = Yrun(b.owed);
      if (i === 0) step += 'M' + cx.toFixed(1) + ' ' + yRun.toFixed(1);
      else step += 'H' + cx.toFixed(1) + 'V' + yRun.toFixed(1);
      if (b.inAmt > 0.004) {
        o.push('<circle class="ff-pay-dot" data-ff-key="' + esc(b.key) + '" data-ff-owed="' + b.owed.toFixed(2) + '" cx="' + cx.toFixed(1) + '" cy="' + yRun.toFixed(1) + '" r="3.4" fill="#F2C94C" stroke="#0b0a0e" stroke-width="1"/>');
      }
      var show = group === 'month' || n <= 16 || i === 0 || i === n - 1 || i % Math.ceil(n / 8) === 0;
      if (show) {
        o.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10" fill="#9a93a8">' + esc(bucketLabel(b.key, group)) + '</text>');
      }
    });
    if (step) {
      o.push('<path class="ff-owed" data-ff-step="1" fill="none" stroke="#F2C94C" stroke-width="2.2" d="' + step + '"/>');
    }
    o.push('</svg>');
    return { html: o.join(''), width: W };
  }

  function detailHtml(S, group) {
    var key = st.sel || st.hover;
    if (!key) return '<p class="ff-fine">Tap or hover a bar to see that date\'s items.</p>';
    var b = null;
    S.buckets.forEach(function (row) { if (row.key === key) b = row; });
    if (!b) return '<p class="ff-fine">Tap or hover a bar to see that date\'s items.</p>';
    var title = group === 'month' ? monLbl(b.key) : (group === 'week' ? ('Week of ' + dayLbl(b.key)) : dayLbl(b.key));
    var rows = b.items.slice().sort(function (a, c) { return Math.abs(c.amount) - Math.abs(a.amount); }).map(function (it) {
      return '<li class="ff-item"><span class="ff-item-d">' + esc(it.desc) + (it.estimated ? ' <i class="ff-est">estimated</i>' : '') +
        '</span><span class="ff-item-c">' + esc(it.category) + '</span><b class="' + (it.amount >= 0 ? 'pos' : 'neg') + '">' +
        (it.amount >= 0 ? '+' : '') + money(it.amount) + '</b></li>';
    }).join('');
    return '<div class="ff-detail" id="ff-detail"><div class="ff-detail-h"><b>' + esc(title) + '</b><span>Paydowns ' +
      money(b.inAmt) + ' | Charges ' + money(b.outAmt) + ' | Not yet paid back ' + money(b.owed) + '</span></div>' +
      (rows ? '<ul class="ff-items">' + rows + '</ul>' : '<p class="ff-fine">No fuel items on this date.</p>') + '</div>';
  }

  function html(d) {
    d = d || payload();
    if (!unlocked(d)) return '';
    var S = seriesOf(d, st.group);
    var chart = chartSvg(S, st.group);
    return '<section class="fin-card ff-card" id="fuel-flow">' +
      '<div class="ff-head"><div><div class="fin-kicker">All-time fuel flow</div>' +
      '<p class="ff-fine">Fuel charges and paydowns from ' + esc(dayLbl(S.first)) + ' to ' + esc(dayLbl(S.today)) +
      '. Diesel and DEF both count as Fuel. DEF stays its own line in the tap detail. Pass-through transfers to Ben stay out unless the ledger labels them as repayments.</p></div>' +
      '<div class="fin-seg ff-seg" role="group" aria-label="Group fuel flow">' +
      '<button type="button" data-ff-group="day" aria-pressed="' + (st.group === 'day') + '">Day</button>' +
      '<button type="button" data-ff-group="week" aria-pressed="' + (st.group === 'week') + '">Week</button>' +
      '<button type="button" data-ff-group="month" aria-pressed="' + (st.group === 'month') + '">Month</button></div></div>' +
      '<div class="ff-kpis" id="ff-kpis">' +
      '<div class="ff-kpi"><span>Fuel spent</span><b class="neg" id="ff-tot-spent">' + money(S.spent) + '</b>' + (S.spentEstimated ? '<em>estimated</em>' : '') + '</div>' +
      '<div class="ff-kpi"><span>Diesel</span><b id="ff-tot-diesel">' + money(S.diesel) + '</b></div>' +
      '<div class="ff-kpi"><span>DEF</span><b id="ff-tot-def">' + money(S.def) + '</b></div>' +
      '<div class="ff-kpi"><span>Paid down</span><b class="pos" id="ff-tot-paid">' + money(S.paid) + '</b></div>' +
      '<div class="ff-kpi"><span>Not yet paid back</span><b class="' + (S.unpaid > 0.004 ? 'neg' : 'pos') + '" id="ff-tot-unpaid">' + money(S.unpaid) + '</b>' +
      '<em>Card balance plus owed to Ben</em></div>' +
      '<div class="ff-kpi"><span>Owed to Ben</span><b class="' + (S.owedBen != null && S.owedBen > 0.004 ? 'neg' : 'pos') + '" id="ff-tot-owed-ben">' +
      (S.owedBen != null ? money(S.owedBen) : 'Unknown') + '</b>' +
      (S.owedEstimated ? '<em>estimated</em>' : '<em>Tie-out balance</em>') + '</div></div>' +
      '<div class="ff-legend"><span><i class="ff-lg-in"></i>Paydowns</span><span><i class="ff-lg-out"></i>Diesel / fuel</span><span><i class="ff-lg-def"></i>DEF</span><span><i class="ff-lg-owed"></i>Not yet paid back</span></div>' +
      '<p class="ff-fine">Bars show that period. The gold step line is the running balance and drops on each payment.</p>' +
      '<div class="ff-scroll" id="ff-chart">' + chart.html + '</div>' +
      detailHtml(S, st.group) +
      '</section>';
  }

  function hostRoot() {
    return document.getElementById('fuel-root');
  }

  function redraw() {
    var root = hostRoot();
    if (!root) return;
    var card = document.getElementById('fuel-flow');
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
      var menu = root.querySelector('.fp-menu');
      if (menu && menu.parentNode) menu.insertAdjacentElement('afterend', next);
      else root.insertBefore(next, root.firstChild);
    }
    bind(root);
    requestAnimationFrame(function () {
      var host = document.getElementById('ff-chart');
      if (host && host.scrollWidth > host.clientWidth + 4) {
        host.scrollLeft = host.scrollWidth;
      }
    });
  }

  function bind(root) {
    root = root || hostRoot();
    var card = document.getElementById('fuel-flow');
    if (!card || card.getAttribute('data-ff-bound') === '1') return;
    card.setAttribute('data-ff-bound', '1');
    requestAnimationFrame(function () {
      var host = document.getElementById('ff-chart');
      var w = host ? Math.round(host.clientWidth) : 0;
      if (w > 40 && Math.abs(w - lastHostW) > 6) {
        lastHostW = w;
        redraw();
      }
    });
    card.querySelectorAll('[data-ff-group]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.group = btn.getAttribute('data-ff-group') || 'day';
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
      var tmp = document.createElement('div');
      tmp.innerHTML = detailHtml(S, st.group);
      var next = tmp.firstChild;
      var old = card.querySelector('#ff-detail') || card.querySelector('.ff-scroll + .ff-fine');
      if (old && next) old.replaceWith(next);
    }
    card.addEventListener('click', function (e) {
      var hit = e.target.closest('[data-ff-key]');
      if (hit) pick(hit.getAttribute('data-ff-key'));
    });
    card.addEventListener('mousemove', function (e) {
      var hit = e.target.closest('[data-ff-key]');
      if (!hit) return;
      var key = hit.getAttribute('data-ff-key');
      if (st.hover === key) return;
      st.hover = key;
      if (!st.sel) pick(key);
    });
  }

  function mount() {
    if (document.documentElement.getAttribute('data-tab') !== 'fuel') return;
    redraw();
  }

  document.addEventListener('blackram:financials', mount);
  document.addEventListener('blackram:tab', function (e) {
    if (e && e.detail && e.detail.tab === 'fuel') setTimeout(mount, 0);
  });
  window.addEventListener('resize', function () {
    if (document.getElementById('fuel-flow')) redraw();
  });

  window.BlackRamFuelFlow = {
    html: html,
    bind: bind,
    redraw: redraw,
    series: function (d, group) { return seriesOf(d || payload(), group || st.group); },
    collect: function (d) { return collect(trackerOf(d || payload())); }
  };
})();

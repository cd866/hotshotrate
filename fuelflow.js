/* Black Ram Logistics - all-time Fuel balance chart.
   PIN-gated: every amount comes from data.fuel_paydown on the relay
   /financials payload the Fuel screen already loads. Nothing financial
   is stored in this repo. The chart stays off the page until unlock.
   One line shows fuel still owed over time: cumulative charges minus
   every repayment and company_card_payment, including repayments that
   predate the Ben tie-out. The line rises with fuel purchases and drops
   on each payment. Owed to Ben stays totals.still_owed_to_ben and is
   not reduced a second time by a pre-tie-out repayment. Pass-through
   transfers stay out unless the ledger labels them as repayments.
   DEF stays inside Fuel. Estimated rows draw as a dashed segment.
   Plain ASCII. */
(function () {
  'use strict';

  var FIN_KEY = 'blackram_fin_session_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var GROUP_KEY = 'blackram_fuelflow_group_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var st = { group: 'day', sel: '', hover: '', pay: false };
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
          who: line.counterparty || (line.type === 'company_card_payment' ? 'Company' : 'Ben'),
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
    group = 'day';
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

  function niceCeil(v) {
    if (!(v > 0)) return 1;
    var exp = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var n = v / exp;
    var nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return nice * exp;
  }
  function stepPath(points) {
    if (!points.length) return '';
    var d = 'M' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    for (var i = 1; i < points.length; i++) {
      d += 'H' + points[i].x.toFixed(1) + 'V' + points[i].y.toFixed(1);
    }
    return d;
  }

  function chartSvg(S) {
    var buckets = S.buckets;
    var n = Math.max(buckets.length, 1);
    var phone = window.innerWidth < 768;
    var host = document.getElementById('ff-chart');
    var hostW = host ? Math.round(host.clientWidth) : 0;
    var W = hostW > 40 ? hostW : (phone ? 358 : 720);
    var H = phone ? 248 : (window.innerWidth >= 1800 ? 380 : 320);
    var L = phone ? 44 : 56;
    var R = phone ? 78 : 108;
    var T = 16, B = 34;
    var hi = 1, lo = 0;
    buckets.forEach(function (b) {
      hi = Math.max(hi, b.owed);
      lo = Math.min(lo, b.owed);
    });
    var top = niceCeil(hi);
    var bot = lo < -0.004 ? -niceCeil(-lo) : 0;
    var span = Math.max(top - bot, 1);
    function Y(v) { return T + (top - v) / span * (H - T - B); }
    var inner = Math.max(W - L - R, 40);
    function X(i) { return n === 1 ? L + inner / 2 : L + inner * i / (n - 1); }
    var points = buckets.map(function (b, i) {
      return { x: X(i), y: Y(b.owed), b: b, i: i };
    });
    var o = ['<svg class="ff-svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Fuel balance still owed over time">'];
    o.push('<defs><linearGradient id="ff-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2C94C" stop-opacity=".28"/><stop offset="100%" stop-color="#F2C94C" stop-opacity=".02"/></linearGradient></defs>');
    var ticks = 4;
    for (var t = 0; t <= ticks; t++) {
      var val = bot + span * t / ticks;
      var y = Y(val);
      o.push('<line class="ff-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="rgba(245,241,230,.12)"/>');
      o.push('<text class="ff-ytick" x="' + (L - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" font-size="10" fill="#9a93a8">' + esc(money0(val)) + '</text>');
    }
    var seenMonth = {};
    buckets.forEach(function (b, i) {
      var ym = b.key.slice(0, 7);
      if (seenMonth[ym]) return;
      seenMonth[ym] = true;
      o.push('<text class="ff-xtick" x="' + X(i).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" fill="#9a93a8">' + esc(MON[Number(b.key.slice(5, 7)) - 1] || '') + '</text>');
    });
    if (points.length) {
      var baseY = Y(Math.max(bot, 0));
      var area = stepPath(points) + 'L' + points[points.length - 1].x.toFixed(1) + ' ' + baseY.toFixed(1) + 'L' + points[0].x.toFixed(1) + ' ' + baseY.toFixed(1) + 'Z';
      o.push('<path class="ff-area" d="' + area + '" fill="url(#ff-fill)"/>');
      var solid = '';
      var dashed = '';
      for (var s = 1; s < points.length; s++) {
        var seg = 'M' + points[s - 1].x.toFixed(1) + ' ' + points[s - 1].y.toFixed(1) + 'H' + points[s].x.toFixed(1) + 'V' + points[s].y.toFixed(1);
        if (points[s].b.estimated || points[s - 1].b.estimated) dashed += seg;
        else solid += seg;
      }
      if (solid) o.push('<path class="ff-owed" data-ff-step="1" fill="none" stroke="#F2C94C" stroke-width="2.2" stroke-linejoin="round" d="' + solid + '"/>');
      if (dashed) o.push('<path class="ff-owed ff-owed-est" data-ff-step="1" data-ff-est="1" fill="none" stroke="#F2C94C" stroke-width="2.2" stroke-dasharray="5 4" stroke-linejoin="round" d="' + dashed + '"/>');
      if (!solid && !dashed) o.push('<path class="ff-owed" data-ff-step="1" fill="none" stroke="#F2C94C" stroke-width="2.2" d="' + stepPath(points) + '"/>');
    }
    buckets.forEach(function (b, i) {
      var x0 = i === 0 ? L : (X(i - 1) + X(i)) / 2;
      var x1 = i === n - 1 ? W - R : (X(i) + X(i + 1)) / 2;
      o.push('<rect class="ff-hit" data-ff-key="' + esc(b.key) + '" x="' + x0.toFixed(1) + '" y="' + T + '" width="' + Math.max(x1 - x0, 1).toFixed(1) + '" height="' + (H - T - B) + '" fill="transparent"/>');
    });
    points.forEach(function (p) {
      if (p.b.inAmt > 0.004) {
        o.push('<circle class="ff-pay-dot" data-ff-key="' + esc(p.b.key) + '" data-ff-pay="1" data-ff-owed="' + p.b.owed.toFixed(2) + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4" fill="#F2C94C" stroke="#0E0E10" stroke-width="1.4"/>');
      }
    });
    if (points.length) {
      var last = points[points.length - 1];
      o.push('<text class="ff-now" x="' + (W - 6) + '" y="' + Math.max(T + 16, Math.min(H - B - 4, last.y + 5)).toFixed(1) + '" text-anchor="end" font-size="' + (phone ? 15 : 20) + '" font-weight="700" fill="#F2C94C">' + esc(money(last.b.owed)) + '</text>');
    }
    o.push('</svg>');
    return { html: o.join(''), width: W };
  }

  function detailHtml(S) {
    var key = st.sel || st.hover;
    if (!key) return '<p class="ff-fine">Tap a payment dot for who paid, or tap the line for that day\'s balance and items.</p>';
    var b = null;
    S.buckets.forEach(function (row) { if (row.key === key) b = row; });
    if (!b) return '<p class="ff-fine">Tap a payment dot for who paid, or tap the line for that day\'s balance and items.</p>';
    var title = dayLbl(b.key);
    if (st.pay && b.inAmt > 0.004) {
      var pays = b.items.filter(function (it) { return it.side === 'in'; });
      var rowsPay = pays.map(function (it) {
        return '<li class="ff-item"><span class="ff-item-d">Paid by ' + esc(it.who || 'Unknown') +
          (it.estimated ? ' <i class="ff-est">estimated</i>' : '') +
          '</span><span class="ff-item-c">' + esc(it.category) + '</span><b class="pos">+' + money(it.amount) + '</b></li>';
      }).join('');
      return '<div class="ff-detail" id="ff-detail"><div class="ff-detail-h"><b>' + esc(title) + '</b><span>Payment ' +
        money(b.inAmt) + '</span></div><ul class="ff-items">' + rowsPay + '</ul></div>';
    }
    var rows = b.items.slice().sort(function (a, c) { return Math.abs(c.amount) - Math.abs(a.amount); }).map(function (it) {
      return '<li class="ff-item"><span class="ff-item-d">' + esc(it.desc) + (it.estimated ? ' <i class="ff-est">estimated</i>' : '') +
        '</span><span class="ff-item-c">' + esc(it.category) + '</span><b class="' + (it.amount >= 0 ? 'pos' : 'neg') + '">' +
        (it.amount >= 0 ? '+' : '') + money(it.amount) + '</b></li>';
    }).join('');
    return '<div class="ff-detail" id="ff-detail"><div class="ff-detail-h"><b>' + esc(title) + '</b><span>Balance ' +
      money(b.owed) + '</span></div>' +
      (rows ? '<ul class="ff-items">' + rows + '</ul>' : '<p class="ff-fine">No fuel items on this date.</p>') + '</div>';
  }

  function html(d) {
    d = d || payload();
    if (!unlocked(d)) return '';
    var S = seriesOf(d, 'day');
    var chart = chartSvg(S);
    return '<section class="fin-card ff-card" id="fuel-flow">' +
      '<div class="ff-head"><div><div class="fin-kicker">Fuel balance</div>' +
      '<p class="ff-fine">Fuel still owed from ' + esc(dayLbl(S.first)) + ' to ' + esc(dayLbl(S.today)) +
      '. The line rises with fuel purchases and drops when a payment lands. Diesel and DEF both count as Fuel.</p></div></div>' +
      '<div class="ff-kpis" id="ff-kpis">' +
      '<div class="ff-kpi"><span>Fuel spent</span><b class="neg" id="ff-tot-spent">' + money(S.spent) + '</b>' + (S.spentEstimated ? '<em>estimated</em>' : '') + '</div>' +
      '<div class="ff-kpi"><span>Paid down</span><b class="pos" id="ff-tot-paid">' + money(S.paid) + '</b></div>' +
      '<div class="ff-kpi"><span>Still owed</span><b class="' + (S.unpaid > 0.004 ? 'neg' : 'pos') + '" id="ff-tot-unpaid">' + money(S.unpaid) + '</b></div></div>' +
      '<p class="ff-owed-ben">Owed to Ben <b id="ff-tot-owed-ben">' + (S.owedBen != null ? money(S.owedBen) : 'Unknown') + '</b>' +
      (S.owedEstimated ? ' <i class="ff-est">estimated</i>' : '') + '</p>' +
      '<div class="ff-scroll" id="ff-chart">' + chart.html + '</div>' +
      detailHtml(S) +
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
    function pick(key, pay) {
      if (!key) return;
      st.sel = key;
      st.pay = !!pay;
      var d = payload();
      if (!d) return;
      var S = seriesOf(d, 'day');
      var tmp = document.createElement('div');
      tmp.innerHTML = detailHtml(S);
      var next = tmp.firstChild;
      var old = card.querySelector('#ff-detail') || card.querySelector('.ff-scroll + .ff-fine');
      if (old && next) old.replaceWith(next);
    }
    card.addEventListener('click', function (e) {
      var dot = e.target.closest('[data-ff-pay]');
      if (dot) {
        pick(dot.getAttribute('data-ff-key'), true);
        return;
      }
      var hit = e.target.closest('[data-ff-key]');
      if (hit) pick(hit.getAttribute('data-ff-key'), false);
    });
    card.addEventListener('mousemove', function (e) {
      var dot = e.target.closest('[data-ff-pay]');
      var hit = dot || e.target.closest('[data-ff-key]');
      if (!hit) return;
      var key = hit.getAttribute('data-ff-key');
      var pay = !!dot;
      if (st.hover === key && st.pay === pay) return;
      st.hover = key;
      if (!st.sel) pick(key, pay);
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

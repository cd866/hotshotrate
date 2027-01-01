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
   Every charge and paydown is a dot on the line. The chart scrubs to
   the nearest dot and a tap pins that event.
   Plain ASCII. */
(function () {
  'use strict';

  var FIN_KEY = 'blackram_fin_session_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var GROUP_KEY = 'blackram_fuelflow_group_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var st = { group: 'day', sel: '', hover: '', pay: false, pin: '', scrub: false };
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
  function isCardPaymentLine(line) {
    if (!line) return false;
    if (line.type === 'company_card_payment' || line.type === 'ben_payment') return true;
    var blob = [line.vendor, line.note, line.memo, line.desc, line.product, line.method].join(' ');
    return /card payment|company card pay/i.test(blob);
  }
  function isFuelExpense(line) {
    if (!line || line.type !== 'charge' || isCardPaymentLine(line)) return false;
    var key = productKey(line.product);
    if (key === 'diesel' || key === 'def') return true;
    if (!line.product) return true;
    return /diesel|\bdef\b|fuel/i.test([line.vendor, line.note, line.product].join(' '));
  }
  function isPaydown(line) {
    if (!line) return false;
    /* Fuel owed is fuel expenses minus paydowns to Ben. Company card
       payments and card payments are not extra fuel and do not reduce owed. */
    return line.type === 'repayment';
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
      if (isFuelExpense(line)) {
        var prod = productLabel(line.product);
        items.push({
          date: when,
          desc: (line.vendor || prod) + (line.truck ? ' | ' + line.truck : ''),
          category: prod,
          amount: -amt,
          side: 'out',
          product: productKey(line.product),
          kind: productKey(line.product) === 'def' ? 'DEF' : 'Fuel',
          label: line.vendor || line.note || line.memo || prod,
          receiptId: line.receipt_id || '',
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
          kind: 'Paydown',
          who: line.counterparty || 'Ben',
          label: line.counterparty || line.note || line.memo || line.method || paydownLabel(line),
          estimated: !!line.estimated
        });
      }
    });
    items.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      var rank = { out: 0, ben: 1, in: 2 };
      return (rank[a.side] || 0) - (rank[b.side] || 0);
    });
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
      else if (it.side === 'ben') { /* marker only: Ben fronting fuel does not change still-owed */ }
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
    var eventRun = 0;
    var events = [];
    items.forEach(function (it) {
      if (it.side === 'out') eventRun += Math.abs(it.amount);
      else if (it.side === 'in') eventRun -= it.amount;
      events.push({
        date: it.date,
        kind: it.kind || (it.side === 'out' ? 'Fuel' : 'Paydown'),
        amount: Math.abs(it.amount),
        label: it.label || it.desc,
        owed: eventRun,
        estimated: !!it.estimated,
        receiptId: it.receiptId || '',
        side: it.side
      });
    });
    var t = (fp && fp.totals) || {};
    var spent = isNum(t.fuel_used) ? Number(t.fuel_used) : sumCharges(items);
    var diesel = isNum(t.fuel_used_diesel) ? Number(t.fuel_used_diesel) : sumCharges(items, 'diesel');
    var def = isNum(t.fuel_used_def) ? Number(t.fuel_used_def) : sumCharges(items, 'def');
    var paid = isNum(t.paid_back_to_ben) ? Number(t.paid_back_to_ben) : sumPaydowns(items);
    var unpaid = spent - paid;
    var all = fp && fp.owed_to_ben_all;
    var sub = all && (all.fuel_subline || (fp && fp.fuel_subline));
    var owedBen = sub && isNum(sub.owed_to_ben_fuel) ? Number(sub.owed_to_ben_fuel)
      : (isNum(t.still_owed_to_ben) ? Number(t.still_owed_to_ben) : unpaid);
    var owedAll = all && isNum(all.owed_to_ben) ? Number(all.owed_to_ben) : null;
    if (owedBen != null) unpaid = owedBen;
    return {
      buckets: keys.map(function (key) { return map[key]; }),
      spent: spent,
      diesel: diesel,
      def: def,
      paid: paid,
      unpaid: unpaid,
      owedBen: owedBen,
      owedAll: owedAll,
      owedEstimated: !!t.still_owed_estimated,
      spentEstimated: !!t.fuel_used_estimated,
      first: first,
      today: today,
      items: items,
      events: events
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
    var events = S.events || [];
    var n = Math.max(buckets.length, 1);
    var phone = window.innerWidth < 768;
    var host = document.getElementById('ff-chart');
    var card = document.getElementById('fuel-flow');
    var hostW = host ? Math.round(host.clientWidth) : 0;
    if (hostW < 40 && card) hostW = Math.max(0, Math.round(card.clientWidth) - 28);
    var W = hostW > 40 ? hostW : (phone ? Math.max(240, window.innerWidth - 68) : 720);
    var H = phone ? 340 : (window.innerWidth >= 2400 ? 560 : (window.innerWidth >= 1800 ? 500 : 420));
    var T = 16, B = 36;
    var hi = 1, lo = 0;
    buckets.forEach(function (b) {
      hi = Math.max(hi, b.owed);
      lo = Math.min(lo, b.owed);
    });
    events.forEach(function (ev) {
      hi = Math.max(hi, ev.owed);
      lo = Math.min(lo, ev.owed);
    });
    var top = niceCeil(hi);
    var bot = lo < -0.004 ? -niceCeil(-lo) : 0;
    var span = Math.max(top - bot, 1);
    var yLabel = money0(top);
    var nowLabel = buckets.length ? money(buckets[buckets.length - 1].owed) : '';
    var L = Math.max(phone ? 46 : 58, Math.ceil(yLabel.length * (phone ? 6.4 : 7.2)) + 12);
    var R = Math.max(phone ? 62 : 88, Math.ceil(nowLabel.length * (phone ? 8.2 : 11)) + 14);
    if (L + R > W - 48) R = Math.max(48, W - L - 48);
    function Y(v) { return T + (top - v) / span * (H - T - B); }
    var inner = Math.max(W - L - R, 40);
    function X(i) { return n === 1 ? L + inner / 2 : L + inner * i / (n - 1); }
    var dayIndex = {};
    buckets.forEach(function (b, i) { dayIndex[b.key] = i; });
    var points = [{ x: X(0), y: Y(0), estimated: false }];
    var plotted = events.map(function (ev, idx) {
      var i = dayIndex[ev.date];
      if (i == null) i = 0;
      var pt = { x: X(i), y: Y(ev.owed), estimated: !!ev.estimated, ev: ev, idx: idx };
      points.push(pt);
      return pt;
    });
    if (buckets.length) {
      var lastB = buckets[buckets.length - 1];
      points.push({ x: X(buckets.length - 1), y: Y(lastB.owed), estimated: false });
    }
    var o = ['<svg class="ff-svg" viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" preserveAspectRatio="xMinYMin meet" role="img" aria-label="Fuel balance still owed over time">'];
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
        if (points[s].estimated || points[s - 1].estimated) dashed += seg;
        else solid += seg;
      }
      if (solid) o.push('<path class="ff-owed" data-ff-step="1" fill="none" stroke="#F2C94C" stroke-width="2.2" stroke-linejoin="round" d="' + solid + '"/>');
      if (dashed) o.push('<path class="ff-owed ff-owed-est" data-ff-step="1" data-ff-est="1" fill="none" stroke="#F2C94C" stroke-width="2.2" stroke-dasharray="5 4" stroke-linejoin="round" d="' + dashed + '"/>');
      if (!solid && !dashed) o.push('<path class="ff-owed" data-ff-step="1" fill="none" stroke="#F2C94C" stroke-width="2.2" d="' + stepPath(points) + '"/>');
    }
    o.push('<line class="ff-cross" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '" stroke="rgba(245,241,230,.55)" stroke-width="1" visibility="hidden"/>');
    plotted.forEach(function (p) {
      var pay = p.ev.side !== 'out';
      var fill = pay ? '#34D399' : '#F2C94C';
      var cls = pay ? 'ff-dot ff-pay-dot' : 'ff-dot ff-fuel-dot';
      o.push('<circle class="' + cls + '" data-ff-ev="' + p.idx + '" data-ff-key="' + esc(p.ev.date) + '" data-ff-x="' + p.x.toFixed(1) + '" data-ff-y="' + p.y.toFixed(1) + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (phone ? 4.2 : 4.6) + '" fill="' + fill + '" stroke="' + (p.ev.estimated ? '#F5F1E6' : '#0E0E10') + '" stroke-width="1.4"' + (p.ev.estimated ? ' stroke-dasharray="2 1.5"' : '') + '/>');
    });
    if (buckets.length) {
      var last = buckets[buckets.length - 1];
      o.push('<text class="ff-now" x="' + (W - 8) + '" y="' + Math.max(T + 16, Math.min(H - B - 4, Y(last.owed) + 5)).toFixed(1) + '" text-anchor="end" font-size="' + (phone ? 14 : 20) + '" font-weight="700" fill="#F2C94C">' + esc(money(last.owed)) + '</text>');
    }
    o.push('</svg>');
    return { html: o.join(''), width: W };
  }

  function tipHtml(ev, pinned) {
    if (!ev) return '';
    return '<div class="ff-tip' + (pinned ? ' is-pinned' : '') + '" id="ff-tip">' +
      '<b>' + esc(dayLbl(ev.date)) + '</b>' +
      '<span>' + esc(ev.kind) + (ev.estimated ? ' estimated' : '') + '</span>' +
      '<span>' + money(ev.amount) + '</span>' +
      '<span>' + esc(ev.label || '') + '</span>' +
      '<span>Balance ' + money(ev.owed) + '</span>' +
      (pinned && ev.receiptId ? '<button type="button" class="ff-tip-receipt" data-ff-receipt="' + esc(ev.receiptId) + '">View receipt</button>' : '') +
      '</div>';
  }
  function detailHtml() {
    return '<div class="ff-tip-slot" id="ff-detail"><p class="ff-fine">Drag across the chart or tap a dot to see that fuel purchase or paydown.</p></div>';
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
      '<div class="ff-kpi"><span>Fuel expenses</span><b class="neg" id="ff-tot-spent">' + money(S.spent) + '</b>' + (S.spentEstimated ? '<em>estimated</em>' : '') + '</div>' +
      '<div class="ff-kpi"><span>Paid down</span><b class="pos" id="ff-tot-paid">' + money(S.paid) + '</b></div>' +
      '<div class="ff-kpi"><span>Still owed</span><b class="' + (S.unpaid > 0.004 ? 'neg' : 'pos') + '" id="ff-tot-unpaid">' + money(S.unpaid) + '</b></div></div>' +
      '<p class="ff-owed-ben">Fuel owed to Ben <b id="ff-tot-owed-ben">' + (S.owedBen != null ? money(S.owedBen) : 'Unknown') + '</b>' +
      (S.owedEstimated ? ' <i class="ff-est">estimated</i>' : '') +
      ' <span class="ff-owed-all">All owed to Ben <b id="ff-tot-owed-all">' + (S.owedAll != null ? money(S.owedAll) : 'Unknown') + '</b></span></p>' +
      '<div class="ff-legend"><span><i class="ff-lg-fuel"></i>Fuel purchase</span><span><i class="ff-lg-pay"></i>Paydown</span></div>' +
      '<div class="ff-scroll" id="ff-chart">' + chart.html + '<div class="ff-tip" id="ff-tip" hidden></div></div>' +
      '<p class="ff-fine">Drag across the chart or tap a dot to pin that fuel purchase or paydown.</p>' +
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
    var host = card.querySelector('#ff-chart');
    function eventsNow() {
      var d = payload();
      if (!d) return [];
      return seriesOf(d, 'day').events || [];
    }
    function nearest(svgX, svgY) {
      var dots = card.querySelectorAll('.ff-dot');
      var best = null, bestDist = Infinity;
      dots.forEach(function (dot) {
        var dx = Number(dot.getAttribute('data-ff-x')) - svgX;
        var dy = svgY == null ? 0 : Number(dot.getAttribute('data-ff-y')) - svgY;
        var dist = dx * dx + dy * dy * 0.15;
        if (dist < bestDist) { bestDist = dist; best = dot; }
      });
      return best;
    }
    function svgXFromEvent(e) {
      var svg = card.querySelector('.ff-svg');
      if (!svg) return 0;
      var rect = svg.getBoundingClientRect();
      var vb = svg.viewBox && svg.viewBox.baseVal;
      var width = vb && vb.width ? vb.width : rect.width;
      var clientX = e.clientX;
      if (e.touches && e.touches[0]) clientX = e.touches[0].clientX;
      if (e.changedTouches && e.changedTouches[0] && clientX == null) clientX = e.changedTouches[0].clientX;
      return (clientX - rect.left) / Math.max(rect.width, 1) * width;
    }
    function showEvent(idx, pinned) {
      var events = eventsNow();
      var ev = events[idx];
      var tip = card.querySelector('#ff-tip');
      var slot = card.querySelector('#ff-detail');
      var cross = card.querySelector('.ff-cross');
      var dot = card.querySelector('.ff-dot[data-ff-ev="' + idx + '"]');
      if (!ev || !tip || !dot) return;
      st.hover = String(idx);
      if (pinned) st.pin = String(idx);
      if (cross) {
        cross.setAttribute('x1', dot.getAttribute('data-ff-x'));
        cross.setAttribute('x2', dot.getAttribute('data-ff-x'));
        cross.setAttribute('visibility', 'visible');
      }
      card.querySelectorAll('.ff-dot').forEach(function (node) { node.classList.remove('is-on'); });
      dot.classList.add('is-on');
      var htmlTip = tipHtml(ev, !!st.pin && st.pin === String(idx));
      tip.hidden = false;
      tip.outerHTML = htmlTip;
      if (slot) slot.textContent = '';
      var live = card.querySelector('#ff-chart #ff-tip');
      var hostBox = host.getBoundingClientRect();
      var svg = card.querySelector('.ff-svg');
      var svgBox = svg.getBoundingClientRect();
      var x = svgBox.left - hostBox.left + Number(dot.getAttribute('data-ff-x')) / Number(svg.viewBox.baseVal.width) * svgBox.width;
      var y = svgBox.top - hostBox.top + Number(dot.getAttribute('data-ff-y')) / Number(svg.viewBox.baseVal.height) * svgBox.height;
      if (live) {
        var cardBox = card.getBoundingClientRect();
        var tipW = live.offsetWidth;
        var tipH = live.offsetHeight;
        var left = x + 10;
        if (hostBox.left + left + tipW > cardBox.right - 8) left = x - tipW - 10;
        var minLeft = cardBox.left - hostBox.left + 8;
        var maxLeft = cardBox.right - hostBox.left - tipW - 8;
        left = Math.max(minLeft, Math.min(maxLeft, left));
        var top = y - tipH - 8;
        if (hostBox.top + top < cardBox.top + 8) top = y + 12;
        var minTop = cardBox.top - hostBox.top + 8;
        var maxTop = cardBox.bottom - hostBox.top - tipH - 8;
        top = Math.max(minTop, Math.min(Math.max(minTop, maxTop), top));
        live.style.left = left + 'px';
        live.style.top = top + 'px';
      }
    }
    function svgYFromEvent(e) {
      var svg = card.querySelector('.ff-svg');
      if (!svg) return 0;
      var rect = svg.getBoundingClientRect();
      var vb = svg.viewBox && svg.viewBox.baseVal;
      var height = vb && vb.height ? vb.height : rect.height;
      var clientY = e.clientY;
      if (e.touches && e.touches[0]) clientY = e.touches[0].clientY;
      return (clientY - rect.top) / Math.max(rect.height, 1) * height;
    }
    function scrubTo(e, pinned) {
      var dot = nearest(svgXFromEvent(e), svgYFromEvent(e));
      if (!dot) return;
      showEvent(Number(dot.getAttribute('data-ff-ev')), pinned);
    }
    function fromTip(e) {
      return !!(e.target.closest && e.target.closest('.ff-tip'));
    }
    function closePin() {
      st.pin = '';
      st.hover = '';
      st.scrub = false;
      var tip = card.querySelector('#ff-chart #ff-tip');
      if (tip) { tip.hidden = true; tip.classList.remove('is-pinned'); tip.innerHTML = ''; }
      var cross = card.querySelector('.ff-cross');
      if (cross) cross.setAttribute('visibility', 'hidden');
      card.querySelectorAll('.ff-dot.is-on').forEach(function (node) { node.classList.remove('is-on'); });
    }
    if (host) {
      host.addEventListener('pointerdown', function (e) {
        if (fromTip(e)) return;
        st.scrub = true;
        st.downX = e.clientX;
        st.downY = e.clientY;
        st.moved = false;
        try { host.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        if (!st.pin) scrubTo(e, false);
      });
      host.addEventListener('pointermove', function (e) {
        if (fromTip(e)) return;
        if (st.scrub && (Math.abs(e.clientX - st.downX) > 8 || Math.abs(e.clientY - st.downY) > 8)) st.moved = true;
        if (!st.scrub && e.pointerType !== 'mouse') return;
        if (st.pin && !st.scrub && e.pointerType === 'mouse') {
          scrubTo(e, false);
          return;
        }
        if (st.scrub || e.pointerType === 'mouse') scrubTo(e, false);
      });
      host.addEventListener('pointerup', function (e) {
        if (fromTip(e)) { st.scrub = false; return; }
        var dragged = !!st.moved;
        st.scrub = false;
        st.moved = false;
        var under = document.elementFromPoint(e.clientX, e.clientY);
        var hit = (under && under.closest && under.closest('.ff-dot')) || (e.target.closest && e.target.closest('.ff-dot'));
        if (hit) {
          st.pinAt = Date.now();
          showEvent(Number(hit.getAttribute('data-ff-ev')), true);
        }
        else if (dragged) {
          st.pinAt = Date.now();
          scrubTo(e, true);
        }
        else closePin();
      });
      host.addEventListener('pointerleave', function () {
        if (st.pin) showEvent(Number(st.pin), true);
      });
      host.addEventListener('touchmove', function (e) {
        if (st.scrub) e.preventDefault();
      }, { passive: false });
    }
    card.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-ff-receipt]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      if (window.BlackRamFuelPay && window.BlackRamFuelPay.openReceipt) {
        window.BlackRamFuelPay.openReceipt(btn.getAttribute('data-ff-receipt'));
      }
    });
    if (st.pin) showEvent(Number(st.pin), true);
    if (!card.getAttribute('data-ff-out')) {
      card.setAttribute('data-ff-out', '1');
      document.addEventListener('pointerdown', function (e) {
        if (!st.pin) return;
        if (e.target && e.target.closest && (e.target.closest('.ff-tip') || e.target.closest('.ff-dot') || e.target.closest('#fp-receipt-view'))) return;
        if (e.target && e.target.closest && e.target.closest('#ff-chart')) return;
        closePin();
      });
      window.addEventListener('scroll', function () {
        if (st.pin && Date.now() - (st.pinAt || 0) > 400) closePin();
      }, { passive: true });
    }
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

/* Black Ram Logistics: Delivered loads (formerly Load Gallery).
   Every delivered load, with its dark-studio hero render, photo
   (PII blurred) and a 3D view of the cargo on our Ram 3500 + Big Tex
   25GN. 3D loads only when a card is opened. Internal tab id stays
   "gallery"; #delivered and #delivered-loads are aliases. Charts first.
   Plain ASCII. 44px taps. */
(function () {
  'use strict';
  var URL_ = 'data/gallery.json';
  var FEED_URL = 'data/feed.json';
  var SORT_KEY = 'blackram_gal_order_v1';
  var STUDIO_FALLBACK = 'img/studio-renders/rig-studio-reference.webp';
  /* Cargo for loads that the feed has and a stale gallery file does not. */
  var CARGO_FALLBACK = {
    '229262': { type: 'backhoe', feetFromFront: 10, length: 23, width: 7.5, color: '#F0C400', label: '310L backhoe, loader forward, backhoe folded, chains', cam: { angle: 0, az: -0.95, elev: 14, zoom: 1.2, panX: 0, panY: 0.6 } },
    '31432-01386': { type: 'pipes', feetFromFront: 0, length: 42, count: 5, diameterIn: 14, color: '#A8B0B6', label: '5 steel pipes, 14 in x 42 ft, overhanging the rear', cam: { angle: 0, az: -0.35, elev: 14, zoom: 1.15, panX: -2, panY: 1.2 } }
  };
  var st = { data: null, feed: null, merged: null, err: '', loading: false, openId: 0, photoI: 0, viewer: null, lighting: false, order: 'new', listY: 0 };
  try { if (localStorage.getItem(SORT_KEY) === 'old') st.order = 'old'; } catch (e) { /* private mode */ }

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ascii(v) { return String(v == null ? '' : v).replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x20-\x7E]/g, ''); }
  function $(id) { return document.getElementById(id); }
  function money(n) { if (n == null || !isFinite(n)) return '-'; var r = Math.round(n); return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US'); }
  function money2(n) {
    if (n == null || !isFinite(n)) return '-';
    var neg = n < 0, abs = Math.abs(n);
    var body = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (neg ? '-$' : '$') + body;
  }
  function rpm(n) { return (n == null || !isFinite(n)) ? '-' : '$' + Number(n).toFixed(2) + '/mi'; }
  var MD_MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function md(iso) {
    if (!iso) return '';
    var p = String(iso || '').slice(0, 10).split('-');
    if (p.length < 3 || !p[0]) return String(iso);
    var mon = MD_MON[(+p[1]) - 1];
    if (!mon) return String(iso);
    return mon + ' ' + (+p[2]) + ', ' + p[0];
  }
  function mdRange(a, b) {
    if (!a) return md(b);
    if (!b || a === b) return md(a);
    var pa = String(a).slice(0, 10).split('-'), pb = String(b).slice(0, 10).split('-');
    var ma = MD_MON[(+pa[1]) - 1], mb = MD_MON[(+pb[1]) - 1];
    if (!ma || !mb) return md(a) + ' - ' + md(b);
    if (pa[0] === pb[0] && pa[1] === pb[1]) return ma + ' ' + (+pa[2]) + '-' + (+pb[2]) + ', ' + pa[0];
    if (pa[0] === pb[0]) return ma + ' ' + (+pa[2]) + ' - ' + mb + ' ' + (+pb[2]) + ', ' + pa[0];
    return md(a) + ' - ' + md(b);
  }
  function payFromFeed(x, pct) {
    if (!x) return null;
    var gross = Number(x.gross);
    var p = isFinite(Number(pct)) ? Number(pct) : 13;
    var expected = isFinite(gross) ? Math.round(gross * (1 - p / 100) * 100) / 100 : null;
    var eldN = Number(x.eld_fee_withheld);
    var eld = isFinite(eldN) && eldN > 0 ? eldN : null;
    var recvN = (x.net_received != null && x.net_received !== '') ? Number(x.net_received) : NaN;
    var recv = isFinite(recvN) ? recvN : null;
    var status = String(x.pay_status || '');
    var paid = status === 'paid' || status === 'paid_short' || (recv != null && recv > 0);
    if (paid && eld == null && expected != null && recv != null && expected - recv > 0.004) {
      eld = Math.round((expected - recv) * 100) / 100;
    }
    if (paid && eld != null) return { kind: 'eld', eld: eld, eldEst: !!x.eld_fee_est, received: recv, date: x.received_date || '', expected: expected, pct: p };
    if (paid) return { kind: 'paid', received: recv, date: x.received_date || '', expected: expected, pct: p };
    return { kind: 'unpaid', expected: expected, pct: p, gross: isFinite(gross) ? gross : null };
  }
  function feedDelivered() {
    var f = st.feed, out = [];
    if (!f || !f.months) return out;
    f.months.forEach(function (m) {
      var pct = isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : (isFinite(Number(f.fee_pct)) ? Number(f.fee_pct) : 13);
      (m.loads || []).forEach(function (l) {
        if (!l || String(l.status || '') !== 'delivered') return;
        if (window.BlackRamFleet && !BlackRamFleet.match(l)) return;
        out.push({ load: l, pct: pct });
      });
    });
    return out;
  }
  function mergeLoads(gal) {
    var list = (gal && gal.loads) ? gal.loads.map(function (l) { return Object.assign({}, l); }) : [];
    var byNo = {};
    list.forEach(function (l) { if (l && l.load_no) byNo[String(l.load_no)] = l; });
    var maxId = 0;
    list.forEach(function (l) { if (l && +l.id > maxId) maxId = +l.id; });
    feedDelivered().forEach(function (e) {
      var x = e.load, no = String(x.load_no || '');
      var hit = no && byNo[no];
      if (!hit) {
        hit = list.filter(function (l) {
          return !no && String(l.date || '').slice(0, 10) === String(x.date || '').slice(0, 10) && String(l.desc || '') === String(x.desc || '');
        })[0];
      }
      if (hit) {
        hit.pay = payFromFeed(x, e.pct);
        if (x.gross != null) hit.gross = Number(x.gross);
        if (x.delivered_date) hit.delivered_date = x.delivered_date;
        if (x.delivery_date) hit.delivery_date = x.delivery_date;
        hit.status = x.status || hit.status;
        if (!hit.pickup) hit.pickup = x.pickup_place || '';
        if (!hit.drop) hit.drop = x.drop_place || '';
        if (!hit.broker) hit.broker = x.broker || '';
        if (!hit.desc) hit.desc = x.desc || '';
        if ((!hit.cargo || !hit.cargo.type) && CARGO_FALLBACK[no]) hit.cargo = CARGO_FALLBACK[no];
        if (!studioPath(hit.studio_render) && studioPath(x.studio_render)) hit.studio_render = studioPath(x.studio_render);
        return;
      }
      maxId += 1;
      var neu = {
        id: maxId, load_no: no, date: x.pickup_date || x.date || '',
        delivery_date: x.delivery_date || '', delivered_date: x.delivered_date || x.delivery_date || '',
        desc: x.desc || 'Load', broker: x.broker || '', pickup: x.pickup_place || '', drop: x.drop_place || '',
        gross: x.gross, loaded_mi: x.loaded_mi, rate_per_mi: x.rate_per_mi, weight_lb: x.weight_lb,
        status: 'delivered', ontime: null, photos: [], cargo: CARGO_FALLBACK[no] || null, pay: payFromFeed(x, e.pct),
        studio_render: studioPath(x.studio_render) || ''
      };
      list.push(neu);
      if (no) byNo[no] = neu;
    });
    var fallbackPct = (st.feed && isFinite(Number(st.feed.fee_pct))) ? Number(st.feed.fee_pct) : 13;
    list.forEach(function (l) {
      if (l.pay) return;
      var g = Number(l.gross);
      l.pay = { kind: 'unpaid', expected: isFinite(g) ? Math.round(g * (1 - fallbackPct / 100) * 100) / 100 : null, pct: fallbackPct };
    });
    return list;
  }
  function loads() {
    if (!st.merged) st.merged = mergeLoads(st.data);
    if (window.BlackRamFleet && BlackRamFleet.match) return st.merged.filter(function (l) { return BlackRamFleet.match(l); });
    return st.merged;
  }
  function amt(n) {
    if (n == null || !isFinite(n)) return '';
    return '<span class="brm-amt">' + esc(money2(n)) + '</span>';
  }
  function payLine(l) {
    var p = l && l.pay;
    if (!p) return '';
    if (p.kind === 'eld') {
      var show = p.received != null ? p.received : p.expected;
      var note = (p.eld != null && isFinite(p.eld))
        ? '<small class="gal-eld-note">ELD fee: ' + esc(money2(p.eld)) + (p.eldEst ? ' EST' : '') + '</small>'
        : '';
      return '<div class="brm-row has-note"><span class="brm-pill brm-pill-paid">Paid</span>' + amt(show) + note + '</div>';
    }
    if (p.kind === 'paid') {
      var show = p.received != null ? p.received : p.expected;
      return '<div class="brm-row"><span class="brm-pill brm-pill-paid">Paid</span>' + amt(show) + '</div>';
    }
    return '<div class="brm-row"><span class="brm-pill brm-pill-unpaid">Not paid</span>' + amt(p.expected) + '</div>';
  }
  function loadSortDate(l) {
    if (!l) return '';
    var delivery = String(l.delivered_date || l.delivery_date || '').slice(0, 10);
    var pickup = String(l.pickup_date || '').slice(0, 10);
    var dated = String(l.date || '').slice(0, 10);
    return delivery || pickup || dated;
  }
  function sortLoadsNewest(list) {
    return (list || []).map(function (l, i) { return { l: l, i: i }; }).sort(function (a, b) {
      var da = loadSortDate(a.l), db = loadSortDate(b.l);
      if (da !== db) return da < db ? 1 : -1;
      var pa = String((a.l && (a.l.pickup_date || a.l.date)) || '').slice(0, 10);
      var pb = String((b.l && (b.l.pickup_date || b.l.date)) || '').slice(0, 10);
      if (pa !== pb) return pa < pb ? 1 : -1;
      var la = String((a.l && a.l.date) || '').slice(0, 10);
      var lb = String((b.l && b.l.date) || '').slice(0, 10);
      if (la !== lb) return la < lb ? 1 : -1;
      var na = String((a.l && (a.l.load_no || a.l.id || a.l.desc)) || '');
      var nb = String((b.l && (b.l.load_no || b.l.id || b.l.desc)) || '');
      if (na !== nb) return na < nb ? 1 : (na > nb ? -1 : 0);
      return a.i - b.i;
    }).map(function (x) { return x.l; });
  }
  function byId(id) { id = +id; var a = loads(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function findLoad(q) {
    if (q == null || q === '') return null;
    var no = '', day = '', desc = '';
    if (typeof q === 'object') {
      no = String(q.load_no || q.load_id || '');
      day = String(q.date || q.pickup_date || '').slice(0, 10);
      desc = String(q.desc || '');
      if (q.id != null && +q.id) {
        var hit = byId(q.id);
        if (hit) return hit;
      }
    } else {
      no = String(q);
      if (+q) {
        var by = byId(q);
        if (by) return by;
      }
    }
    var a = loads(), i;
    if (no) {
      for (i = 0; i < a.length; i++) if (String(a[i].load_no || '') === no) return a[i];
    }
    if (day) {
      for (i = 0; i < a.length; i++) {
        if (String(a[i].date || '').slice(0, 10) === day && (!desc || String(a[i].desc || '') === desc)) return a[i];
      }
    }
    return null;
  }
  function studioPath(v) {
    var s = String(v || '');
    if (s.indexOf('img/studio-renders/') !== 0) return '';
    if (s.indexOf('..') >= 0) return '';
    if (!/\.webp$/i.test(s)) return '';
    return s;
  }
  function studioFor(l) {
    var custom = studioPath(l && l.studio_render);
    var fallback = !custom;
    return {
      src: custom || STUDIO_FALLBACK,
      fallback: fallback,
      label: fallback ? 'Studio Rig' : 'Studio render',
      alt: fallback
        ? 'Studio Rig: empty Ram 3500 and Big Tex gooseneck in a dark studio'
        : ('Studio render of ' + ascii((l && l.desc) || 'this load') + ' on our rig')
    };
  }
  function studioHero(l, opts) {
    opts = opts || {};
    var s = studioFor(l);
    var loading = opts.eager ? 'eager' : 'lazy';
    var fetchPri = opts.eager ? ' fetchpriority="high"' : '';
    var click = opts.clickable
      ? ' data-studio-open="1" role="button" tabindex="0" aria-label="Open full-size ' + esc(s.label) + '"'
      : '';
    var cap = (s.fallback || opts.detail)
      ? '<figcaption class="gal-studio-cap">' + esc(s.label) + '</figcaption>'
      : '';
    return '<figure class="gal-studio' + (opts.detail ? ' lr-studio' : '') + (s.fallback ? ' is-fallback' : '') + '"' + click + '>' +
      '<img class="gal-studio-img" src="' + esc(s.src) + '" alt="' + esc(s.alt) + '" width="1280" height="720" loading="' + loading + '" decoding="async"' + fetchPri + '>' +
      cap +
    '</figure>';
  }
  function photoFor(q) {
    var l = findLoad(q);
    if (!l) return null;
    var studio = studioFor(l);
    var ph = (l.photos && l.photos[0]) || null;
    return {
      id: l.id, load_no: l.load_no, desc: ascii(l.desc || ''),
      src: studio.src, hasPhoto: true, studio: true, fallback: studio.fallback,
      photoSrc: ph ? ph.display : ''
    };
  }
  var pendingOpen = null;
  var readyCbs = [];
  function flushReady() {
    var cbs = readyCbs.splice(0);
    for (var i = 0; i < cbs.length; i++) { try { cbs[i](); } catch (e) { /* ignore */ } }
    if (pendingOpen != null) {
      var q = pendingOpen;
      pendingOpen = null;
      var l = findLoad(q);
      if (l) openPage(l.id, { hashAlready: true, photoI: st.photoI || 0 });
    }
  }
  function whenReady(fn) {
    if (st.data) { fn(); return; }
    readyCbs.push(fn);
    loadData();
  }
  function hasPin() {
    try { return !!((localStorage.getItem('blackram_relay_pin_v1') || localStorage.getItem('blackram_fresh_pull_code') || '').trim()); }
    catch (e) { return false; }
  }
  function daysSpanned(l) {
    var a = (l && (l.pickup_date || l.date)) || '';
    var b = (l && (l.delivery_date || l.delivered_date)) || '';
    if (!a) return null;
    if (!b || String(b).slice(0, 10) === String(a).slice(0, 10)) return 1;
    var n = Math.round((Date.parse(String(b).slice(0, 10) + 'T12:00:00') - Date.parse(String(a).slice(0, 10) + 'T12:00:00')) / 864e5) + 1;
    return n > 0 ? n : 1;
  }
  function netFor(l) {
    if (!l) return null;
    var A = window.BlackRamApp;
    if (!A || !A.getFeed || !A.scoreLedgerLoad) return null;
    var feed = A.getFeed();
    if (!feed) return null;
    var months = feed.months || [];
    var no = String(l.load_no || ''), day = String(l.date || '').slice(0, 10);
    for (var i = 0; i < months.length; i++) {
      var pct = isFinite(Number(months[i].fee_pct)) ? Number(months[i].fee_pct) : 13;
      var list = months[i].loads || [];
      for (var j = 0; j < list.length; j++) {
        var x = list[j];
        if ((no && String(x.load_no || '') === no) || (!no && String(x.date || '').slice(0, 10) === day && String(x.desc || '') === String(l.desc || ''))) {
          return A.scoreLedgerLoad(x, pct);
        }
      }
    }
    return null;
  }

  function loadData() {
    if (st.data || st.loading) return;
    st.loading = true;
    var bust = '?t=' + Date.now();
    Promise.all([
      fetch(URL_ + bust, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
      fetch(FEED_URL + bust, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(function () { return null; })
    ]).then(function (pair) {
      st.data = pair[0];
      st.feed = pair[1];
      st.merged = null;
      st.err = '';
    }).catch(function (e) { st.err = 'Could not load delivered loads (' + (e && e.message ? e.message : 'offline') + ').'; })
      .then(function () { st.loading = false; render(); flushReady(); });
  }

  function ontimeLabel(l) {
    if (l.ontime === true) return { t: 'On time', cls: 'ok' };
    if (l.ontime === false) return { t: 'Late', cls: 'bad' };
    if (l.status === 'delivered') return { t: 'Delivered', cls: 'ok' };
    return { t: ascii(l.status || ''), cls: '' };
  }

  function barChart(items) {
    var max = 0;
    items.forEach(function (l) { if (l.gross > max) max = l.gross; });
    if (!max) max = 1;
    var bars = items.map(function (l) {
      var h = Math.max(4, Math.round(l.gross / max * 72));
      return '<span class="gal-bar" style="height:' + h + 'px" title="' + esc('Load ' + l.id + ' ' + money(l.gross)) + '"><b>' + l.id + '</b></span>';
    }).join('');
    return '<div class="gal-bars" aria-hidden="true">' + bars + '</div>';
  }

  function miLabel(l) {
    var n = Number(l && l.loaded_mi);
    if (!isFinite(n) || n <= 0) return '';
    return Math.round(n).toLocaleString('en-US') + ' mi';
  }
  function moneyCell(label, value, extra) {
    return '<div class="gal-m"><span>' + label + '</span><b class="brm-amt">' + value + '</b>' + (extra || '') + '</div>';
  }
  function card(l) {
    var ot = ontimeLabel(l);
    var media = studioHero(l, { eager: false });
    var dates = mdRange(l.date, (l.delivery_date && l.delivery_date !== l.date) ? l.delivery_date : '');
    var miles = miLabel(l);
    var meta = [l.broker ? ascii(l.broker) : '', dates, miles].filter(Boolean).join('  ·  ');
    var p = l.pay || {};
    var paid = p.kind === 'eld' || p.kind === 'paid';
    var paidFig = paid ? (p.received != null ? p.received : p.expected) : p.expected;
    var paidLabel = paid ? 'Paid' : 'Not paid';
    var eld = (paid && p.eld != null && isFinite(p.eld))
      ? '<small class="gal-eld-note">ELD fee: ' + esc(money2(p.eld)) + (p.eldEst ? ' EST' : '') + '</small>'
      : '';
    var sc = netFor(l);
    var netFig = (sc && sc.netVal != null && isFinite(sc.netVal)) ? money2(sc.netVal) : '—';
    return '<article class="gal-card" data-gal="' + l.id + '" tabindex="0" role="button" aria-label="Load ' + l.id + ', ' + esc(ascii(l.desc)) + '">' +
      '<div class="gal-media">' + media + '</div>' +
      '<div class="gal-body">' +
        '<div class="gal-kicker">Load ' + l.id + ' <span class="gal-ot ' + ot.cls + '">' + esc(ot.t) + '</span></div>' +
        '<div class="gal-title">' + esc(ascii(l.desc)) + '</div>' +
        '<div class="gal-lane">' + esc(ascii(l.pickup)) + ' to ' + esc(ascii(l.drop)) + '</div>' +
        (meta ? '<div class="gal-meta"><span>' + esc(meta) + '</span></div>' : '') +
      '</div>' +
      '<div class="gal-money">' +
        moneyCell('Gross', money2(l.gross)) +
        moneyCell(paidLabel, paidFig != null && isFinite(paidFig) ? money2(paidFig) : '—', eld) +
        moneyCell('Net EST', netFig) +
      '</div>' +
    '</article>';
  }

  function render() {
    var el = $('gallery-root');
    if (!el) return;
    if (st.loading && !st.data) { el.innerHTML = '<p class="gal-msg">Loading loads...</p>'; return; }
    if (st.err && !st.data) { el.innerHTML = '<p class="gal-msg">' + esc(st.err) + '</p>'; return; }
    var newest = sortLoadsNewest(loads());
    var items = st.order === 'old' ? newest.slice().reverse() : newest;
    var chartItems = newest.slice().reverse();
    var gross = 0, paidSum = 0, unpaidSum = 0;
    items.forEach(function (l) {
      if (isFinite(Number(l.gross))) gross += Number(l.gross);
      var p = l.pay;
      if (!p) return;
      if (p.kind === 'unpaid') { if (p.expected != null) unpaidSum += p.expected; return; }
      var got = p.received != null ? p.received : p.expected;
      if (got != null) paidSum += got;
    });
    var sortBtns = '<div class="gal-sort" role="group" aria-label="Sort by delivery date">' +
      '<button type="button" data-gal-sort="new" aria-pressed="' + (st.order !== 'old' ? 'true' : 'false') + '">Newest</button>' +
      '<button type="button" data-gal-sort="old" aria-pressed="' + (st.order === 'old' ? 'true' : 'false') + '">Oldest</button>' +
      '</div>';
    el.innerHTML =
      '<header class="gal-head">' +
        '<div class="gal-head-row"><h1 class="gal-h1">Delivered loads</h1>' + sortBtns + '</div>' +
        '<div class="gal-kpis brm-totals">' +
          '<div><b class="brm-amt">' + items.length + '</b><span>Loads</span></div>' +
          '<div><b class="brm-amt">' + money2(gross) + '</b><span>Gross</span></div>' +
          '<div class="brm-total-paid"><b class="brm-amt">' + money2(paidSum) + '</b><span>Paid</span></div>' +
          '<div class="brm-total-open"><b class="brm-amt">' + money2(unpaidSum) + '</b><span>Not paid</span></div>' +
        '</div>' +
        barChart(chartItems) +
      '</header>' +
      '<div class="gal-grid">' + items.map(card).join('') + '</div>';
  }

  function cargoCam(l) {
    /* angle 0 = model aligned (no leftover 3/4 turntable yaw).
       az < 0 = camera toward the dovetail, passenger 3/4 of the deck. */
    /* Starting 3/4. fitCargo then picks the angle that fills the stage
       height. A low side view turned a long load into a thin strip.
       Saved zoom and pan are not applied; the whole rig stays in frame. */
    var v = { angle: 0, az: -0.55, elev: 22, zoom: 1, panX: 0, panY: 0 };
    var c = l && l.cargo && l.cargo.cam;
    if (c && typeof c.angle === 'number') v.angle = c.angle;
    return v;
  }

  var mountSeq = 0;
  function disposeViewer() {
    mountSeq += 1;
    if (st.viewer && typeof st.viewer.dispose === 'function') {
      try { st.viewer.dispose(); } catch (e) { /* ignore */ }
    }
    st.viewer = null;
    if (window.BlackRamApp && typeof window.BlackRamApp.dropRig360 === 'function') {
      try { window.BlackRamApp.dropRig360(); } catch (e2) { /* ignore */ }
    }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[src="' + src.split('?')[0] + '"]') && src.indexOf('cargo3d') >= 0 && window.BlackRamCargo) {
        resolve(); return;
      }
      if (src.indexOf('rig360') >= 0 && window.BlackRamApp && window.BlackRamApp.mountRig360) {
        resolve(); return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function ensure3d() {
    var ver = (window.BlackRamApp && window.BlackRamApp.version) || '';
    /* Scripts already on the page (defer) may not have a mount API until rig360 is patched.
       Reload is skipped if the global is already present. */
    var cargoSrc = 'cargo3d.js?v=299';
    var rigSrc = 'rig360.js';
    var q = document.querySelector('script[src^="rig360.js"]');
    if (q && q.getAttribute('src')) rigSrc = q.getAttribute('src');
    var c = document.querySelector('script[src^="cargo3d.js"]');
    if (c && c.getAttribute('src')) cargoSrc = c.getAttribute('src');
    var chain = Promise.resolve();
    if (!window.BlackRamCargo) chain = chain.then(function () { return loadScript(cargoSrc); });
    if (!(window.BlackRamApp && window.BlackRamApp.mountRig360)) {
      chain = chain.then(function () { return loadScript(rigSrc); });
    }
    return chain;
  }

  function show3dPrompt() {
    var stage = $('gallery-3d');
    if (!stage || st.viewer) return;
    stage.innerHTML = '<button type="button" class="gal-3d-go" data-gal-3d>View 3D</button>';
  }

  function mountViewer(l) {
    var stage = $('gallery-3d');
    if (!stage || !l) return;
    var seq = ++mountSeq;
    stage.innerHTML = '<p class="gal-msg">Loading 3D...</p>';
    ensure3d().then(function () {
      if (seq !== mountSeq) return;
      var mount = window.BlackRamApp && window.BlackRamApp.mountRig360;
      if (!mount) { stage.innerHTML = '<p class="gal-msg">3D viewer is not available.</p>'; return; }
      if (st.viewer && typeof st.viewer.dispose === 'function') {
        try { st.viewer.dispose(); } catch (eD) { /* ignore */ }
        st.viewer = null;
      }
      stage.innerHTML = '';
      return mount(stage, { cargo: l.cargo, subject: 'rig', chrome: true, fileSlug: 'load-' + l.id }).then(function (api) {
        if (seq !== mountSeq) {
          try { if (api && api.dispose) api.dispose(); } catch (eX) { /* ignore */ }
          return;
        }
        st.viewer = api;
        if (api.specs) api.specs(false);
        if (api.resize) api.resize();
        var cam = cargoCam(l);
        function frame() {
          if (api.resize) api.resize();
          if (api.fitCargo) api.fitCargo(cam);
          else if (api.setView) api.setView(cam);
          if (api.update) api.update();
        }
        frame();
        requestAnimationFrame(function () { requestAnimationFrame(frame); });
      });
    }).catch(function (e) {
      if (seq !== mountSeq) return;
      stage.innerHTML = '<p class="gal-msg">Could not open the 3D view.</p>';
      try { console.warn('gallery 3d', e); } catch (err) { /* ignore */ }
    });
  }


  function parseRenderHash(raw) {
    var m = String(raw == null ? (location.hash || '') : raw).replace(/^#/, '').match(/^load\/(\d+)\/render(?:\/(\d+))?$/i);
    if (!m) return null;
    return { id: +m[1], photoI: m[2] ? Math.max(0, parseInt(m[2], 10) - 1) : 0 };
  }
  function renderHashFor(id, photoI) {
    var h = '#load/' + id + '/render';
    if (photoI > 0) h += '/' + (photoI + 1);
    return h;
  }
  function photoSrc(ph) {
    if (!ph) return '';
    return ph.display || ph.full || '';
  }

  function closePage(opts) {
    opts = opts || {};
    closeLightbox();
    disposeViewer();
    st.openId = 0;
    st.photoI = 0;
    var page = $('load-render-page');
    if (page) {
      page.hidden = true;
      page.setAttribute('aria-hidden', 'true');
    }
    var body = $('load-render-body');
    if (body) body.innerHTML = '';
    document.documentElement.classList.remove('lr-open');
    var restoreY = st.listY || 0;
    function restoreList() {
      try { window.scrollTo(0, restoreY); } catch (eY) { /* ignore */ }
    }
    if (opts.fromHash) {
      st.pushed = false;
      restoreList();
      return;
    }
    if (st.pushed) {
      st.pushed = false;
      try { history.back(); restoreList(); try { requestAnimationFrame(restoreList); } catch (eR) { /* ignore */ } return; } catch (e) { /* ignore */ }
    }
    try { history.replaceState(null, '', '#gallery'); } catch (e) { /* file:// */ }
    var A = window.BlackRamApp || window.BlackRam;
    if (A && A.showTab) A.showTab('gallery');
    restoreList();
    try { requestAnimationFrame(restoreList); } catch (eR2) { /* ignore */ }
  }
  /* Keep the old name so any leftover Close hook is safe. */
  function closeSheet() { closePage(); }

  function openPage(id, opts) {
    opts = opts || {};
    var l = byId(id);
    if (!l) return;
    if (!st.openId) st.listY = window.scrollY || window.pageYOffset || 0;
    if (opts.photoI != null && isFinite(+opts.photoI)) {
      st.photoI = Math.max(0, +opts.photoI);
    } else if (st.openId !== l.id) {
      st.photoI = 0;
    }
    var photos = l.photos || [];
    if (st.photoI >= photos.length) st.photoI = 0;
    st.openId = l.id;
    var want = renderHashFor(l.id, st.photoI);
    if (location.hash !== want) {
      try {
        if (opts.hashAlready || opts.replace) history.replaceState({ lr: true }, '', want);
        else { history.pushState({ lr: true }, '', want); st.pushed = true; }
      } catch (e) { /* file:// */ }
    }
    var page = $('load-render-page');
    var body = $('load-render-body');
    var title = $('load-render-title');
    var sub = $('load-render-sub');
    if (!page || !body) return;
    if (title) title.textContent = 'Load ' + l.id + '  ' + ascii(l.desc);
    if (sub) sub.textContent = ascii(l.pickup) + ' to ' + ascii(l.drop);
    disposeViewer();
    body.innerHTML = pageHtml(l);
    page.hidden = false;
    page.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('lr-open');
    try { var back = $('load-render-back'); if (back) back.focus(); } catch (e) { /* ignore */ }
    show3dPrompt();
    bindPage(l);
  }
  function openSheet(id) { openPage(id); }

  function pageHtml(l) {
    var ot = ontimeLabel(l);
    var photos = l.photos || [];
    var p = photos[st.photoI] || photos[0];
    var photoBlock;
    if (p) {
      var n = photos.length;
      var arrows = n > 1 ? (
        '<button type="button" class="lr-nav lr-prev" data-lr-nav="-1" aria-label="Previous photo">Prev</button>' +
        '<button type="button" class="lr-nav lr-next" data-lr-nav="1" aria-label="Next photo">Next</button>' +
        '<p class="lr-count">' + (st.photoI + 1) + ' of ' + n + '</p>'
      ) : '';
      photoBlock =
        '<div class="lr-photo">' +
          '<div class="lr-stage" id="lr-stage">' +
            '<img id="lr-img" src="' + esc(photoSrc(p)) + '" alt="' + esc(ascii(p.caption || l.desc)) + '" draggable="false" loading="lazy" decoding="async">' +
            arrows +
          '</div>' +
          (p.caption ? '<p class="lr-cap">' + esc(ascii(p.caption)) + '</p>' : '') +
        '</div>';
    } else {
      photoBlock = '<div class="lr-photo"><div class="gal-nophoto gal-nophoto-lg"><span>No photo on file</span><small>The 3D view is built from the rate-con cargo description.</small></div></div>';
    }
    var dates = 'Picked up ' + md(l.date) + (l.delivery_date ? '  Delivered ' + md(l.delivered_date || l.delivery_date) : '');
    return studioHero(l, { eager: true, detail: true, clickable: true }) +
      '<div class="lr-pair">' + photoBlock +
      '<div class="lr-3dwrap">' +
        '<h2 class="lr-h2">3D rig</h2>' +
        '<div id="gallery-3d" class="gal-3d rig-stage lr-3d" role="img" aria-label="3D view of this load on our rig"><button type="button" class="gal-3d-go" data-gal-3d>View 3D</button></div>' +
        '<p class="gal-3d-hint">Tap View 3D to open the rig. Drag sideways to orbit. Swipe up or down to scroll.</p>' +
      '</div></div>' +
      '<dl class="gal-facts">' +
        '<div><dt>Route</dt><dd>' + esc(ascii(l.pickup)) + ' to ' + esc(ascii(l.drop)) + '</dd></div>' +
        '<div><dt>Dates</dt><dd>' + esc(dates) + '</dd></div>' +
        '<div><dt>Broker</dt><dd>' + esc(ascii(l.broker)) + '</dd></div>' +
        '<div><dt>Load no.</dt><dd>' + esc(ascii(l.load_no)) + '</dd></div>' +
        '<div><dt>Rate</dt><dd class="brm-amt">' + money2(l.gross) + '</dd></div>' +
        '<div><dt>Pay</dt><dd>' + payLine(l) + '</dd></div>' +
        '<div><dt>$ / loaded mi</dt><dd>' + rpm(l.rate_per_mi) + (l.loaded_mi ? '  (' + Math.round(l.loaded_mi) + ' mi)' : '') + '</dd></div>' +
        '<div><dt>Weight</dt><dd>' + (l.weight_lb ? Number(l.weight_lb).toLocaleString('en-US') + ' lb' : '-') + '</dd></div>' +
        '<div><dt>Status</dt><dd><span class="gal-ot ' + ot.cls + '">' + esc(ot.t) + '</span></dd></div>' +
      '</dl>';
  }


  function showPhoto(l, i) {
    var photos = l.photos || [];
    if (!photos.length) return;
    st.photoI = (i + photos.length) % photos.length;
    var want = renderHashFor(l.id, st.photoI);
    try { history.replaceState({ lr: true }, '', want); } catch (e) { /* file:// */ }
    var body = $('load-render-body');
    if (!body) return;
    disposeViewer();
    body.innerHTML = pageHtml(l);
    show3dPrompt();
    bindPage(l);
  }

  function lightboxEl() {
    var el = $('studio-lightbox');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'studio-lightbox';
    el.className = 'studio-lightbox';
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<button type="button" class="studio-lightbox-close" aria-label="Close full-size studio render">Close</button>' +
      '<img class="studio-lightbox-img" alt="">';
    document.body.appendChild(el);
    el.addEventListener('click', function (ev) {
      if (ev.target === el || (ev.target.closest && ev.target.closest('.studio-lightbox-close'))) closeLightbox();
    });
    return el;
  }
  function openLightbox(src, alt) {
    var el = lightboxEl();
    var img = el.querySelector('.studio-lightbox-img');
    if (img) { img.src = src; img.alt = alt || 'Studio render'; }
    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('studio-lightbox-open');
    try { var btn = el.querySelector('.studio-lightbox-close'); if (btn) btn.focus(); } catch (e) { /* ignore */ }
  }
  function closeLightbox() {
    var el = $('studio-lightbox');
    if (!el || el.hidden) return false;
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('studio-lightbox-open');
    var img = el.querySelector('.studio-lightbox-img');
    if (img) img.removeAttribute('src');
    return true;
  }
  function lightboxOpen() {
    var el = $('studio-lightbox');
    return !!(el && !el.hidden);
  }

  function bindPage(l) {
    var body = $('load-render-body');
    if (!body) return;
    body.onclick = function (ev) {
      var studio = ev.target.closest && ev.target.closest('[data-studio-open]');
      if (studio) {
        ev.preventDefault();
        ev.stopPropagation();
        var img = studio.querySelector('img');
        openLightbox(img ? img.getAttribute('src') : studioFor(l).src, img ? img.getAttribute('alt') : studioFor(l).alt);
        return;
      }
      var go3d = ev.target.closest && ev.target.closest('[data-gal-3d]');
      if (go3d) {
        ev.preventDefault();
        ev.stopPropagation();
        mountViewer(l);
        return;
      }
      var t = ev.target.closest && ev.target.closest('[data-lr-nav]');
      if (!t) return;
      ev.preventDefault();
      ev.stopPropagation();
      showPhoto(l, st.photoI + (+t.getAttribute('data-lr-nav') || 0));
    };
    body.onkeydown = function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var studio = ev.target.closest && ev.target.closest('[data-studio-open]');
      if (!studio || ev.target !== studio) return;
      ev.preventDefault();
      var img = studio.querySelector('img');
      openLightbox(img ? img.getAttribute('src') : studioFor(l).src, img ? img.getAttribute('alt') : studioFor(l).alt);
    };
  }

  function syncFromHash() {
    var lr = parseRenderHash();
    if (lr) {
      if (st.data) openPage(lr.id, { hashAlready: true, photoI: lr.photoI });
      else { pendingOpen = lr.id; st.photoI = lr.photoI; loadData(); }
      return true;
    }
    if (st.openId) closePage({ fromHash: true });
    return false;
  }

  function onReady() {
    loadData();
    var root = $('gallery-root');
    if (root) {
      root.addEventListener('click', function (ev) {
        if (ev.target.closest && ev.target.closest('.bwf, .bwp, summary, details')) return;
        var sortBtn = ev.target.closest && ev.target.closest('[data-gal-sort]');
        if (sortBtn) {
          ev.preventDefault();
          st.order = sortBtn.getAttribute('data-gal-sort') === 'old' ? 'old' : 'new';
          try { localStorage.setItem(SORT_KEY, st.order); } catch (e2) { /* private mode */ }
          render();
          return;
        }
        var btn = ev.target.closest && ev.target.closest('[data-gal]');
        if (!btn) return;
        ev.preventDefault();
        openPage(btn.getAttribute('data-gal'));
      });
      root.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        if (ev.target.closest && ev.target.closest('.bwf, summary, details')) return;
        var btn = ev.target.closest && ev.target.closest('[data-gal]');
        if (!btn || ev.target !== btn) return;
        ev.preventDefault();
        openPage(btn.getAttribute('data-gal'));
      });
    }
    var back = $('load-render-back');
    if (back) back.addEventListener('click', function () { closePage(); });
    document.addEventListener('keydown', function (ev) {
      if (lightboxOpen()) {
        if (ev.key === 'Escape') { ev.preventDefault(); closeLightbox(); }
        return;
      }
      if (!st.openId) return;
      if (ev.key === 'Escape') { ev.preventDefault(); closePage(); }
      else if (ev.key === 'ArrowLeft') {
        var l = byId(st.openId);
        if (l && (l.photos || []).length > 1) showPhoto(l, st.photoI - 1);
      } else if (ev.key === 'ArrowRight') {
        var l2 = byId(st.openId);
        if (l2 && (l2.photos || []).length > 1) showPhoto(l2, st.photoI + 1);
      }
    });
    document.addEventListener('blackram:tab', function (ev) {
      var d = ev && ev.detail;
      var tab = (d && d.tab) || document.documentElement.getAttribute('data-tab') || '';
      if (tab === 'gallery') loadData();
      else {
        disposeViewer();
        if (!parseRenderHash()) closePage({ fromHash: true });
      }
    });
    if (parseRenderHash()) syncFromHash();
  }

  window.BlackRamGallery = {
    render: render,
    list: function () { return loads().slice(); },
    count: function () { return loads().length || ((st.data && st.data.totals && st.data.totals.count) || 0); },
    ready: function () { return !!st.data; },
    load: loadData,
    whenReady: whenReady,
    find: findLoad,
    photoFor: photoFor,
    parseHash: parseRenderHash,
    isOpen: function () { return !!st.openId; },
    close: closePage,
    open: function (q, opts) {
      opts = opts || {};
      var A = window.BlackRamApp || window.BlackRam;
      if (A && A.showTab) A.showTab('gallery');
      if (q == null || q === '') return;
      var photoI = opts.photoI;
      if (st.data) {
        var l = findLoad(q);
        if (l) openPage(l.id, { hashAlready: !!opts.hashAlready, replace: !!opts.replace, photoI: photoI });
      } else {
        pendingOpen = q;
        if (photoI != null) st.photoI = photoI;
        loadData();
      }
    },
    syncFromHash: syncFromHash
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
  else onReady();
})();

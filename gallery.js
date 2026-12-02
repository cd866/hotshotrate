/* Black Ram Logistics: Delivered loads (formerly Load Gallery).
   Every delivered load, with its photo (PII blurred) and a 3D view of
   the cargo on our Ram 3500 + Big Tex 25GN. 3D loads only when a card
   is opened. Internal tab id stays "gallery"; #delivered and
   #delivered-loads are aliases. Charts first. Plain ASCII. 44px taps. */
(function () {
  'use strict';
  var URL_ = 'data/gallery.json';
  var st = { data: null, err: '', loading: false, openId: 0, photoI: 0, viewer: null, lighting: false };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ascii(v) { return String(v == null ? '' : v).replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x20-\x7E]/g, ''); }
  function $(id) { return document.getElementById(id); }
  function money(n) { if (n == null || !isFinite(n)) return '-'; var r = Math.round(n); return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US'); }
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
  function loads() { return (st.data && st.data.loads) || []; }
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
  function photoFor(q) {
    var l = findLoad(q);
    if (!l) return null;
    var ph = (l.photos && l.photos[0]) || null;
    return { id: l.id, load_no: l.load_no, desc: ascii(l.desc || ''), src: ph ? ph.display : '', hasPhoto: !!ph };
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
    if (!hasPin() || !l) return null;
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
    fetch(URL_ + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { st.data = j; st.err = ''; })
      .catch(function (e) { st.err = 'Could not load delivered loads (' + (e && e.message ? e.message : 'offline') + ').'; })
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

  function card(l) {
    var photo = (l.photos && l.photos[0]) || null;
    var ot = ontimeLabel(l);
    var media;
    if (photo) {
      media = '<img class="gal-photo" src="' + esc(photo.display) + '" alt="' + esc(ascii(l.desc)) + '" loading="lazy">';
    } else {
      media = '<div class="gal-nophoto"><span>No photo on file</span><small>3D render of the cargo</small></div>';
    }
    var dates = mdRange(l.date, (l.delivery_date && l.delivery_date !== l.date) ? l.delivery_date : '');
    var pinRow;
    if (hasPin()) {
      var sc = netFor(l), d = daysSpanned(l);
      var netTxt = sc && sc.netVal != null && isFinite(sc.netVal) ? money(sc.netVal) + ' net EST' : 'Net EST not on file';
      var dayTxt = d != null ? (d + (d === 1 ? ' day' : ' days')) : 'Days n/a';
      if (sc && sc.netPerDay != null && isFinite(sc.netPerDay)) dayTxt += ' | ' + money(sc.netPerDay) + '/d';
      pinRow = '<div class="gal-pin"><span>' + esc(netTxt) + '</span><span>' + esc(dayTxt) + '</span></div>';
    } else {
      pinRow = '<div class="gal-pin gal-pin-lock"><span>PIN for net EST and days</span></div>';
    }
    return '<button type="button" class="gal-card" data-gal="' + l.id + '" aria-label="Load ' + l.id + ', ' + esc(ascii(l.desc)) + '">' +
      '<div class="gal-media">' + media + '<span class="gal-3dtag">3D</span></div>' +
      '<div class="gal-body">' +
        '<div class="gal-kicker">Load ' + l.id + ' <span class="gal-ot ' + ot.cls + '">' + esc(ot.t) + '</span></div>' +
        '<div class="gal-title">' + esc(ascii(l.desc)) + '</div>' +
        '<div class="gal-lane">' + esc(ascii(l.pickup)) + ' to ' + esc(ascii(l.drop)) + '</div>' +
        '<div class="gal-meta">' +
          '<span>' + esc(dates) + '</span>' +
          '<span>' + esc(ascii(l.broker)) + '</span>' +
        '</div>' +
        '<div class="gal-pay"><b>' + money(l.gross) + '</b><span>' + rpm(l.rate_per_mi) + ' loaded</span></div>' +
        pinRow +
      '</div>' +
    '</button>';
  }

  function render() {
    var el = $('gallery-root');
    if (!el) return;
    if (st.loading && !st.data) { el.innerHTML = '<p class="gal-msg">Loading loads...</p>'; return; }
    if (st.err && !st.data) { el.innerHTML = '<p class="gal-msg">' + esc(st.err) + '</p>'; return; }
    var items = sortLoadsNewest(loads());
    var chartItems = loads().slice().map(function (l, i) { return { l: l, i: i }; }).sort(function (a, b) {
      var da = loadSortDate(a.l), db = loadSortDate(b.l);
      if (da !== db) return da < db ? -1 : 1;
      return a.i - b.i;
    }).map(function (x) { return x.l; });
    var tot = (st.data && st.data.totals) || { count: items.length, gross: 0 };
    el.innerHTML =
      '<header class="gal-head">' +
        '<h1 class="gal-h1">Delivered loads</h1>' +
        '<div class="gal-kpis">' +
          '<div><b>' + tot.count + '</b><span>Loads</span></div>' +
          '<div><b>' + money(tot.gross) + '</b><span>Gross</span></div>' +
        '</div>' +
        barChart(chartItems) +
        '<p class="gal-head-note">Newest first. Tap a card for the full-page photo and 3D rig.</p>' +
      '</header>' +
      '<div class="gal-grid">' + items.map(card).join('') + '</div>';
  }

  function cargoCam(l) {
    var t = (l && l.cargo && l.cargo.type) || '';
    /* angle 0 = model aligned (no leftover 3/4 turntable yaw).
       az < 0 = camera toward the dovetail, passenger 3/4 of the deck. */
    var v = { angle: 0, az: -0.48, elev: 14, zoom: 1.48, panX: 0, panY: 0.25 };
    if (t === 'bucket') { v.zoom = 1.85; v.az = -0.55; v.elev = 16; }
    else if (t === 'telehandler') { v.zoom = 1.7; v.az = -0.5; v.elev = 13; }
    else if (t === 'container' || t === 'two_containers' || t === 'open_top') {
      v.zoom = 1.38; v.az = -0.42; v.elev = 15;
    } else if (t === 'wood_mats' || t === 'crates') { v.zoom = 1.55; }
    else if (t === 'steel_part' || t === 'beams') { v.zoom = 1.32; v.elev = 18; }
    else if (t === 'conduit') { v.zoom = 1.75; v.elev = 16; }
    else if (t === 'generator_trailer') { v.zoom = 2.6; v.az = -0.5; v.elev = 10; }
    /* v274: per-load camera from data/gallery.json (matches the photo angle) */
    var c = l && l.cargo && l.cargo.cam;
    if (c) Object.keys(c).forEach(function (k) { if (typeof c[k] === 'number') v[k] = c[k]; });
    return v;
  }

  function disposeViewer() {
    if (st.viewer && typeof st.viewer.dispose === 'function') {
      try { st.viewer.dispose(); } catch (e) { /* ignore */ }
    }
    st.viewer = null;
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
    var cargoSrc = 'cargo3d.js?v=274';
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

  function mountViewer(l) {
    var stage = $('gallery-3d');
    if (!stage) return;
    stage.innerHTML = '<p class="gal-msg">Loading 3D...</p>';
    ensure3d().then(function () {
      var mount = window.BlackRamApp && window.BlackRamApp.mountRig360;
      if (!mount) { stage.innerHTML = '<p class="gal-msg">3D viewer is not available.</p>'; return; }
      stage.innerHTML = '';
      disposeViewer();
      return mount(stage, { cargo: l.cargo, subject: 'rig', chrome: true, fileSlug: 'load-' + l.id }).then(function (api) {
        st.viewer = api;
        if (api.specs) api.specs(false);
        if (api.resize) api.resize();
        if (api && api.setView) api.setView(cargoCam(l));
        if (api.update) api.update();
      });
    }).catch(function (e) {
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
    return ph.full || ph.display || '';
  }

  function closePage(opts) {
    opts = opts || {};
    disposeViewer();
    unbindPhotoView();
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
    if (opts.fromHash) {
      st.pushed = false;
      return;
    }
    if (st.pushed) {
      st.pushed = false;
      try { history.back(); return; } catch (e) { /* ignore */ }
    }
    try { history.replaceState(null, '', '#gallery'); } catch (e) { /* file:// */ }
    var A = window.BlackRamApp || window.BlackRam;
    if (A && A.showTab) A.showTab('gallery');
  }
  /* Keep the old name so any leftover Close hook is safe. */
  function closeSheet() { closePage(); }

  function openPage(id, opts) {
    opts = opts || {};
    var l = byId(id);
    if (!l) return;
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
    body.innerHTML = pageHtml(l);
    page.hidden = false;
    page.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('lr-open');
    try { var back = $('load-render-back'); if (back) back.focus(); } catch (e) { /* ignore */ }
    mountViewer(l);
    bindPage(l);
    layoutPhoto();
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
            '<img id="lr-img" src="' + esc(photoSrc(p)) + '" alt="' + esc(ascii(p.caption || l.desc)) + '" draggable="false">' +
            arrows +
          '</div>' +
          (p.caption ? '<p class="lr-cap">' + esc(ascii(p.caption)) + '</p>' : '') +
          '<p class="lr-hint">Fit to the screen width. Tap the photo to view at 100% and pan, or pinch to zoom.</p>' +
        '</div>';
    } else {
      photoBlock = '<div class="gal-nophoto gal-nophoto-lg"><span>No photo on file</span><small>The 3D view is built from the rate-con cargo description.</small></div>';
    }
    var dates = 'Picked up ' + md(l.date) + (l.delivery_date ? '  Delivered ' + md(l.delivered_date || l.delivery_date) : '');
    return photoBlock +
      '<div class="lr-3dwrap">' +
        '<h2 class="lr-h2">3D rig</h2>' +
        '<div id="gallery-3d" class="gal-3d rig-stage lr-3d" role="img" aria-label="3D view of this load on our rig"></div>' +
        '<p class="gal-3d-hint">Drag to orbit. Pinch to zoom. Two fingers to pan. Double-tap to reset.</p>' +
      '</div>' +
      '<dl class="gal-facts">' +
        '<div><dt>Route</dt><dd>' + esc(ascii(l.pickup)) + ' to ' + esc(ascii(l.drop)) + '</dd></div>' +
        '<div><dt>Dates</dt><dd>' + esc(dates) + '</dd></div>' +
        '<div><dt>Broker</dt><dd>' + esc(ascii(l.broker)) + '</dd></div>' +
        '<div><dt>Load no.</dt><dd>' + esc(ascii(l.load_no)) + '</dd></div>' +
        '<div><dt>Rate</dt><dd>' + money(l.gross) + '</dd></div>' +
        '<div><dt>$ / loaded mi</dt><dd>' + rpm(l.rate_per_mi) + (l.loaded_mi ? '  (' + Math.round(l.loaded_mi) + ' mi)' : '') + '</dd></div>' +
        '<div><dt>Weight</dt><dd>' + (l.weight_lb ? Number(l.weight_lb).toLocaleString('en-US') + ' lb' : '-') + '</dd></div>' +
        '<div><dt>Status</dt><dd><span class="gal-ot ' + ot.cls + '">' + esc(ot.t) + '</span></dd></div>' +
      '</dl>';
  }

  var photoView = null;
  function unbindPhotoView() {
    if (photoView && photoView.destroy) photoView.destroy();
    photoView = null;
  }
  function layoutPhoto() {
    var stage = $('lr-stage');
    var img = $('lr-img');
    if (!stage || !img) return;
    unbindPhotoView();
    photoView = bindPhotoView(stage, img);
  }

  function bindPhotoView(stage, img) {
    var scale = 1, tx = 0, ty = 0;
    var pts = [];
    var lastTap = 0;
    var moved = false;
    var pinch0 = null;
    var swipe0 = null;
    var raf = 0;
    function actualScale() {
      var w = stage.clientWidth || 1;
      return Math.max(1, (img.naturalWidth || w) / w);
    }
    function fitH() {
      var w = stage.clientWidth || 1;
      var nw = img.naturalWidth || w, nh = img.naturalHeight || 1;
      return Math.max(160, Math.round(nh / nw * w));
    }
    function clamp() {
      var max = Math.max(actualScale(), 3);
      if (scale < 1) scale = 1;
      if (scale > max) scale = max;
      var sw = stage.clientWidth, sh = stage.clientHeight;
      var w = sw * scale, h = fitH() * scale;
      var minTx = Math.min(0, sw - w), minTy = Math.min(0, sh - h);
      if (w <= sw) tx = (sw - w) / 2;
      else tx = Math.min(0, Math.max(minTx, tx));
      if (h <= sh) ty = (sh - h) / 2;
      else ty = Math.min(0, Math.max(minTy, ty));
    }
    function apply() {
      clamp();
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
      stage.classList.toggle('is-zoomed', scale > 1.02);
      stage.setAttribute('data-zoom', scale > 1.02 ? 'actual' : 'fit');
    }
    function setFit() { scale = 1; tx = 0; ty = 0; apply(); }
    function setActual(cx, cy) {
      var next = actualScale();
      var rect = stage.getBoundingClientRect();
      var px = (cx != null ? cx - rect.left : stage.clientWidth / 2) - tx;
      var py = (cy != null ? cy - rect.top : stage.clientHeight / 2) - ty;
      var k = next / (scale || 1);
      tx = tx - px * (k - 1);
      ty = ty - py * (k - 1);
      scale = next;
      apply();
    }
    function sizeStage() {
      stage.style.height = fitH() + 'px';
      img.style.width = '100%';
      img.style.height = 'auto';
      img.style.transformOrigin = '0 0';
      apply();
    }
    function onLoad() { sizeStage(); }
    function toggle(cx, cy) {
      if (scale > 1.05) setFit();
      else setActual(cx, cy);
    }
    function dist(a, b) {
      var dx = a.x - b.x, dy = a.y - b.y;
      return Math.sqrt(dx * dx + dy * dy);
    }
    function onDown(ev) {
      if (ev.target && ev.target.closest && ev.target.closest('[data-lr-nav], .lr-nav, .lr-count')) return;
      if (ev.button != null && ev.button !== 0) return;
      stage.setPointerCapture && ev.pointerId != null && stage.setPointerCapture(ev.pointerId);
      pts.push({ id: ev.pointerId, x: ev.clientX, y: ev.clientY });
      moved = false;
      if (pts.length === 2) {
        pinch0 = { d: dist(pts[0], pts[1]), s: scale, tx: tx, ty: ty, midX: (pts[0].x + pts[1].x) / 2, midY: (pts[0].y + pts[1].y) / 2 };
        swipe0 = null;
      } else if (pts.length === 1) {
        swipe0 = { x: ev.clientX, y: ev.clientY, tx: tx, ty: ty, t: Date.now() };
      }
      ev.preventDefault();
    }
    function onMove(ev) {
      var i, p;
      for (i = 0; i < pts.length; i++) if (pts[i].id === ev.pointerId) { pts[i].x = ev.clientX; pts[i].y = ev.clientY; p = pts[i]; }
      if (!p) return;
      if (pts.length === 2 && pinch0) {
        var d = dist(pts[0], pts[1]);
        var next = pinch0.s * (d / (pinch0.d || 1));
        var rect = stage.getBoundingClientRect();
        var mx = (pts[0].x + pts[1].x) / 2;
        var my = (pts[0].y + pts[1].y) / 2;
        var px = (pinch0.midX - rect.left) - pinch0.tx;
        var py = (pinch0.midY - rect.top) - pinch0.ty;
        var k = next / (pinch0.s || 1);
        scale = next;
        tx = pinch0.tx - px * (k - 1) + (mx - pinch0.midX);
        ty = pinch0.ty - py * (k - 1) + (my - pinch0.midY);
        moved = true;
        apply();
        ev.preventDefault();
        return;
      }
      if (pts.length === 1 && swipe0) {
        var dx = ev.clientX - swipe0.x, dy = ev.clientY - swipe0.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        if (scale > 1.02) {
          tx = swipe0.tx + dx;
          ty = swipe0.ty + dy;
          apply();
        }
        ev.preventDefault();
      }
    }
    function onUp(ev) {
      var i;
      for (i = pts.length - 1; i >= 0; i--) if (pts[i].id === ev.pointerId) pts.splice(i, 1);
      if (pts.length < 2) pinch0 = null;
      if (pts.length === 0) {
        if (!moved) {
          var now = Date.now();
          toggle(ev.clientX, ev.clientY);
          lastTap = now;
        } else if (scale <= 1.02 && swipe0) {
          var dx = ev.clientX - swipe0.x, dy = ev.clientY - swipe0.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            var dir = dx < 0 ? 1 : -1;
            var btn = stage.querySelector(dir > 0 ? '[data-lr-nav="1"]' : '[data-lr-nav="-1"]');
            if (btn) btn.click();
          }
        }
        swipe0 = null;
      }
    }
    function onWheel(ev) {
      ev.preventDefault();
      var next = scale * (ev.deltaY < 0 ? 1.12 : 1 / 1.12);
      var rect = stage.getBoundingClientRect();
      var px = ev.clientX - rect.left - tx;
      var py = ev.clientY - rect.top - ty;
      var k = next / (scale || 1);
      tx = tx - px * (k - 1);
      ty = ty - py * (k - 1);
      scale = next;
      apply();
    }
    function onResize() { sizeStage(); }
    img.addEventListener('load', onLoad);
    img.addEventListener('dragstart', function (e) { e.preventDefault(); });
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    if (img.complete && img.naturalWidth) sizeStage();
    return {
      destroy: function () {
        img.removeEventListener('load', onLoad);
        stage.removeEventListener('pointerdown', onDown);
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerup', onUp);
        stage.removeEventListener('pointercancel', onUp);
        stage.removeEventListener('wheel', onWheel);
        window.removeEventListener('resize', onResize);
      }
    };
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
    mountViewer(l);
    bindPage(l);
    layoutPhoto();
  }

  function bindPage(l) {
    var body = $('load-render-body');
    if (!body) return;
    body.onclick = function (ev) {
      var t = ev.target.closest && ev.target.closest('[data-lr-nav]');
      if (!t) return;
      ev.preventDefault();
      ev.stopPropagation();
      showPhoto(l, st.photoI + (+t.getAttribute('data-lr-nav') || 0));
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
        var btn = ev.target.closest && ev.target.closest('[data-gal]');
        if (!btn) return;
        ev.preventDefault();
        openPage(btn.getAttribute('data-gal'));
      });
    }
    var back = $('load-render-back');
    if (back) back.addEventListener('click', function () { closePage(); });
    document.addEventListener('keydown', function (ev) {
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
      else if (!parseRenderHash()) closePage({ fromHash: true });
    });
    if (parseRenderHash()) syncFromHash();
  }

  window.BlackRamGallery = {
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

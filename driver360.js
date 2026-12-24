/* Black Ram Logistics - Driver 360 (v92+). Drivers: Meshach Riley and Claudio Dias.
   Public: first and last name on the 360 page, load stats from the public ledger feed (data/feed.json, same numbers as Scoreboard),
   DOT status from data/dot_ready.json + check-offs (via window.BlackRamDot). No phone, email, DOB, license
   number or address. Pay and partner capital come ONLY from the PIN-gated relay /financials.
   Tiles reuse tiles.js (BlackRamTiles). v51 tokens. Plain ASCII. */
(function () {
  'use strict';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var DRIVERS = {
    meshach: { id: 'meshach', name: 'Meshach', full: 'Meshach Riley', role: 'Driver and 1/3 partner | Black Ram Logistics', art: 'brand/meshach-360.png?v=133', face: 'brand/face-meshach-120.webp?v=179', alt: 'Illustration of Meshach, arms crossed, in front of the black Ram 3500 dually with the Big Tex gooseneck hitch at sunset.', empty: false },
    claudio: { id: 'claudio', name: 'Claudio', full: 'Claudio Dias', role: 'Active driver (RAM 3500) | 1/3 partner', art: 'brand/claudio-360.png?v=348', face: 'brand/face-claudio.png?v=348', alt: 'Illustration of Claudio, gray hair and sunglasses, arms crossed in front of a white Audi RS Q8 at sunset.', empty: true }
  };
  var NAME = 'Meshach';
  var FULL = 'Meshach Riley';
  var FULLS = { Claudio: 'Claudio Dias', Ben: 'Ben Smokovich', Meshach: 'Meshach Riley' };
  function driver() { return DRIVERS[st.who] || DRIVERS.meshach; }
  function setWho(id) {
    var key = String(id || '').toLowerCase();
    if (key === 'claudio' || key === 'claudio dias') st.who = 'claudio';
    else st.who = 'meshach';
    NAME = driver().name;
    FULL = driver().full;
    ART = driver().art;
  }
  function fullFor(n) { return FULLS[n] || n; }
  function toggleFlip(el) {
    if (!el) return;
    var back = el.classList.toggle('is-back');
    el.setAttribute('aria-pressed', back ? 'true' : 'false');
    el.setAttribute('data-flipped', '1');
    var front = el.querySelector('.d3-flip-front');
    var rear = el.querySelector('.d3-flip-back');
    if (front) front.setAttribute('aria-hidden', back ? 'true' : 'false');
    if (rear) rear.setAttribute('aria-hidden', back ? 'false' : 'true');
    var fig = el.closest && el.closest('.d3-hero');
    if (fig) fig.classList.toggle('is-back', back);
  }
  function bindFlips(root) {
    if (!root || root._d3FlipBound) return;
    root._d3FlipBound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('.d3-flip');
      if (!el || !root.contains(el)) return;
      e.preventDefault(); e.stopPropagation();
      toggleFlip(el);
    });
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest && e.target.closest('.d3-flip');
      if (!el || !root.contains(el)) return;
      e.preventDefault(); e.stopPropagation();
      toggleFlip(el);
    });
  }
  var ART = DRIVERS.meshach.art;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOT_IDS = ['d-cdl', 'd-med', 'd-dq', 'd-da', 'd-eld', 'd-hos', 'd-eldpack', 'd-blank', 't-pre', 't-dvir'];
  var DOT_SHORT = { 'd-cdl': 'Class A CDL', 'd-med': 'Med card', 'd-dq': 'DQ file (Totni)', 'd-da': 'Drug and alcohol pool', 'd-eld': 'ELD login', 'd-hos': 'HOS logs', 'd-eldpack': 'ELD packet in cab', 'd-blank': 'Blank paper logs', 't-pre': 'Pre-trip habit', 't-dvir': 'DVIR / post-trip' };
  /* Safety log: high level only. No claim numbers, amounts or other parties' names in public. */
  var EVENTS = [
    { date: '2026-11-11', kind: 'tire', t: 'Trailer tire exchanged under warranty', s: 'Big Tex in Jacksonville took the flat tire and its wheel and mounted a new tire on it (TrailerGard). The trailer has its full spare setup back. Cost not on file.', fault: 'n/a', status: 'Closed' },
    { date: '2026-11-06', kind: 'accident', t: 'Another vehicle hit the truck', s: 'Truck mirror only. Not at fault. No claim on our policy.', fault: 'Not at fault', status: 'Closed', priv: 'Settled directly with the other party under a confidential agreement (signed 11/19). Terms stay in the signed copy, not in the app.' }
  ];
  var st = { open: false, who: 'meshach', feed: null, feedErr: '', fin: null, finErr: '', finLoading: false, fetchedAt: 0 };

  function $(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(Math.round(n)).toLocaleString('en-US'); return (n <= -0.5 ? '-$' : '$') + a; }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (n < -0.004 ? '-$' : '$') + a; }
  function n0(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function day(iso) { if (!iso) return '?'; var p = String(iso).slice(0, 10).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  function monLbl(k) { var p = String(k).split('-'); return MON[Number(p[1]) - 1] + ' ' + p[0]; }
  function monShort(k) { return MON[Number(String(k).split('-')[1]) - 1]; }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addDay(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
  function pin() { try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); } catch (e) { return ''; } }
  function setPin(v) { try { if (v) localStorage.setItem(PIN_KEY, v); else localStorage.removeItem(PIN_KEY); } catch (e) { /* private mode */ } }
  function T() { return window.BlackRamTiles; }
  function ta(key, arg, label) { var t = T(); return t ? t.attrs(key, arg, label) : ''; }
  function place(s) { return String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/^.*?,\s*(?=[^,]*\b[A-Z]{2}\b)/, '').trim(); }
  function city(s) { var m = String(s || '').match(/([A-Za-z .']+?)\s+(FL|GA|TN|MS|MO|TX|AL|SC|NC|LA|KS|OK|AR|KY|VA)\b/); return m ? (m[1].split(/\s+/).slice(-2).join(' ') + ' ' + m[2]).replace(/^(Equipment|Containers|Cargo|Rentals|Yard|Mfg|Supply|Elec|Dr|Rd|Taller|Technologies)\s+/, '') : place(s); }

  /* ---------- data ---------- */
  function loadFeed() {
    var A = window.BlackRamApp, f = A && A.getFeed ? A.getFeed() : null;
    if (f && f.months) { st.feed = f; return; }
    if (st.feedLoading) return;
    st.feedLoading = true;
    fetch('data/feed.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { st.feed = j; st.feedErr = ''; })
      .catch(function (e) { st.feedErr = 'Could not load the ledger (' + (e && e.message || 'offline') + ').'; })
      .then(function () { st.feedLoading = false; render(); renderTeaser(); });
  }
  function finCache() { try { var c = sessionStorage.getItem(FIN_KEY); if (!c) return null; var j = JSON.parse(c); return j && j.accounting ? j : null; } catch (e) { return null; } }
  function loadFin(force) {
    var p = pin();
    if (!p) { st.fin = null; st.finErr = 'nopin'; return; }
    if (!st.fin) { var c = finCache(); if (c) { st.fin = c; st.finErr = ''; } }
    if (st.finLoading || (!force && st.fin && Date.now() - st.fetchedAt < 60000)) return;
    st.finLoading = true;
    fetch(RELAY + '/financials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p }), cache: 'no-store' })
      .then(function (resp) {
        return resp.json().catch(function () { return null; }).then(function (j) {
          if (resp.ok && j && j.ok && j.data) {
            st.fin = j.data.accounting ? j.data : null; st.finErr = st.fin ? '' : 'Pay data is not on the server yet.'; st.fetchedAt = Date.now();
            try { sessionStorage.setItem(FIN_KEY, JSON.stringify(j.data)); } catch (e) { /* ignore */ }
          } else if (resp.status === 401) { st.fin = null; st.finErr = 'wrongpin'; }
          else st.finErr = st.fin ? '' : 'Server error (' + resp.status + ').';
        });
      })
      .catch(function () { if (!st.fin) st.finErr = 'Offline. Try again when you have signal.'; })
      .then(function () { st.finLoading = false; render(); });
  }

  /* ---------- stats from the public ledger ---------- */
  function allLoads() {
    var out = [];
    ((st.feed && st.feed.months) || []).forEach(function (m) { (m.loads || []).forEach(function (l) { out.push(Object.assign({ _m: m.month }, l)); }); });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  function isDone(l) { return /deliver/i.test(l.status || ''); }
  function loadHours(l) {
    if (l && l.hours != null && isFinite(Number(l.hours)) && Number(l.hours) > 0) return Number(l.hours);
    var mi = (Number(l && l.loaded_mi) || 0) + (Number(l && (l.empty_mi_est != null ? l.empty_mi_est : l.deadhead_mi)) || 0);
    return mi / 50 + 2;
  }
  function emptyStats() {
    return { loads: 0, all: [], done: [], loaded: 0, dead: 0, gross: 0, net: 0, netRecv: 0, onTime: 0, onTimeProof: 0, late: [], months: [], roadDays: {}, first: null, road: 0, span: 0, off: 0, rpm: 0, rpmAll: 0, deadPct: 0, current: null, last: null, hours: 0 };
  }
  function stats() {
    if (driver().empty) return emptyStats();
    var L = allLoads(), done = L.filter(isDone), today = todayIso();
    var s = { loads: done.length, all: L, done: done, loaded: 0, dead: 0, gross: 0, net: 0, netRecv: 0, onTime: 0, onTimeProof: 0, late: [], months: [], roadDays: {}, first: null, hours: 0 };
    done.forEach(function (l) {
      s.loaded += Number(l.loaded_mi) || 0;
      s.dead += Number(l.empty_mi_est != null ? l.empty_mi_est : l.deadhead_mi) || 0;
      s.gross += Number(l.gross) || 0;
      s.net += Number(l.net_est) || 0;
      s.netRecv += Number(l.net_received) || 0;
      s.hours += loadHours(l);
      var due = l.delivery_date, got = l.delivered_date;
      if (got && due && got > due) s.late.push(l); else { s.onTime++; if (got) s.onTimeProof++; }
      var a = l.pickup_date || l.date, b = l.delivered_date || l.delivery_date || a;
      if (!s.first || a < s.first) s.first = a;
      for (var d = a, i = 0; d <= b && i < 14; d = addDay(d, 1), i++) s.roadDays[d] = 1;
    });
    s.road = Object.keys(s.roadDays).length;
    s.span = s.first ? daysBetween(s.first, today) + 1 : 0;
    s.off = Math.max(0, s.span - s.road);
    s.rpm = s.loaded ? s.gross / s.loaded : 0;
    s.rpmAll = (s.loaded + s.dead) ? s.gross / (s.loaded + s.dead) : 0;
    s.deadPct = (s.loaded + s.dead) ? s.dead / (s.loaded + s.dead) : 0;
    var byM = {};
    done.forEach(function (l) {
      var k = l._m; var o = byM[k] || (byM[k] = { month: k, loads: 0, gross: 0, net: 0, loaded: 0, dead: 0 });
      o.loads++; o.gross += Number(l.gross) || 0; o.net += Number(l.net_est) || 0; o.loaded += Number(l.loaded_mi) || 0;
      o.dead += Number(l.empty_mi_est != null ? l.empty_mi_est : l.deadhead_mi) || 0;
    });
    s.months = Object.keys(byM).sort().map(function (k) { return byM[k]; });
    var open = L.filter(function (l) { return !isDone(l) && !/cancel/i.test(l.status || ''); });
    s.current = open[0] || null;
    s.last = done[done.length - 1] || null;
    return s;
  }

  /* ---------- charts (inline SVG) ---------- */
  function trendChart(months) {
    if (!months.length) return '<p class="d3-fine">No loads driven yet.</p>';
    var W = 320, H = 156, pad = 20, top = 10, bot = 26, max = 1;
    months.forEach(function (m) { max = Math.max(max, m.gross); });
    var slot = (W - pad * 2) / months.length;
    var gap = 8, bw = Math.min(40, (slot - 18 - gap) / 2);
    var base = H - bot, plotH = Math.max(1, base - top);
    var o = ['<svg class="d3-svg d3-svg-trend" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gross and net EST by month">'];
    [0.5, 1].forEach(function (f) { var y = top + plotH * (1 - f); o.push('<line x1="' + pad + '" x2="' + (W - 8) + '" y1="' + y + '" y2="' + y + '" stroke="var(--c-line)" stroke-dasharray="3 4"/>'); });
    months.forEach(function (m, i) {
      var cx = pad + slot * i + slot / 2, sc = plotH / max;
      var hg = m.gross * sc, hn = Math.max(0, m.net) * sc;
      o.push('<g class="tl-tap"' + ta('d3', 'month:' + m.month, monLbl(m.month) + ' ' + m.loads + ' loads, gross ' + m0(m.gross) + '. Show loads') + '>');
      o.push('<rect x="' + (cx - gap / 2 - bw) + '" y="' + (base - hg) + '" width="' + bw + '" height="' + hg + '" rx="4" fill="var(--c-gold)"/>');
      o.push('<rect x="' + (cx + gap / 2) + '" y="' + (base - hn) + '" width="' + bw + '" height="' + hn + '" rx="4" fill="var(--c-take)"/>');
      o.push('<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" font-weight="800" fill="var(--c-text-1)">' + monShort(m.month) + '</text></g>');
    });
    o.push('</svg>');
    var meta = '<div class="d3-trend-meta">' + months.map(function (m) {
      return '<div class="d3-trend-col tl-tap"' + ta('d3', 'month:' + m.month, monLbl(m.month) + ' ' + m.loads + ' loads, gross ' + m0(m.gross) + '. Show loads') + '>' +
        '<b>' + monShort(m.month) + '</b>' +
        '<span class="d3-trend-g">' + m0(m.gross) + '</span>' +
        '<span class="d3-trend-n">' + m0(m.net) + ' net</span>' +
        '<small>' + m.loads + ' loads · ' + n0(m.loaded) + ' mi</small></div>';
    }).join('') + '</div>';
    return o.join('') + meta + '<div class="d3-leg"><span><i style="background:var(--c-gold)"></i>Gross</span><span><i style="background:var(--c-take)"></i>Net EST (after 13%, fuel, DEF)</span></div>';
  }
  function milesBar(s) {
    var tot = s.loaded + s.dead || 1, lp = s.loaded / tot * 100;
    return '<div class="d3-mbar tl-tap"' + ta('d3', 'miles', 'Loaded ' + n0(s.loaded) + ' mi, deadhead ' + n0(s.dead) + ' mi. Show per load') + '>' +
      '<div class="d3-mtrack"><i class="d3-ml" style="width:' + lp.toFixed(1) + '%"></i><i class="d3-md" style="width:' + (100 - lp).toFixed(1) + '%"></i></div>' +
      '<div class="d3-mlbl"><span><b>' + n0(s.loaded) + '</b> loaded mi</span><span><b>' + n0(s.dead) + '</b> deadhead EST (' + Math.round(s.deadPct * 100) + '%)</span></div></div>';
  }
  function perLoadStrip(done) {
    if (!done.length) return '';
    var max = 1; done.forEach(function (l) { max = Math.max(max, (Number(l.loaded_mi) || 0) + (Number(l.empty_mi_est) || 0)); });
    var W = 320, H = 108, gap = 4, bw = (W - gap * (done.length - 1)) / done.length;
    var o = ['<svg class="d3-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Miles per load, loaded and deadhead">'];
    done.forEach(function (l, i) {
      var x = i * (bw + gap), lm = Number(l.loaded_mi) || 0, dm = Number(l.empty_mi_est != null ? l.empty_mi_est : l.deadhead_mi) || 0, sc = (H - 26) / max;
      var hl = lm * sc, hd = dm * sc, base = H - 22;
      o.push('<g class="tl-tap"' + ta('d3', 'load:' + l.date + '|' + (l.load_no || i), day(l.date) + ' ' + esc(l.desc) + '. Show load') + '>');
      o.push('<rect x="' + x + '" y="0" width="' + bw + '" height="' + H + '" fill="transparent"/>');
      o.push('<rect x="' + x + '" y="' + (base - hl) + '" width="' + bw + '" height="' + hl + '" rx="2" fill="var(--c-accent)"/>');
      o.push('<rect x="' + x + '" y="' + (base - hl - hd) + '" width="' + bw + '" height="' + Math.max(hd - 1, 0) + '" rx="2" fill="var(--c-surface-3)" stroke="var(--c-line-strong)"/>');
      var showLab = done.length <= 8 || i === 0 || i === done.length - 1 || i % Math.ceil(done.length / 6) === 0;
      if (showLab) o.push('<text x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="9" font-weight="700" fill="var(--c-text-3)">' + day(l.date) + '</text>');
      o.push('</g>');
    });
    o.push('</svg>');
    return o.join('') + '<div class="d3-leg"><span><i style="background:var(--c-accent)"></i>Loaded</span><span><i style="background:var(--c-surface-3);border:1px solid var(--c-line-strong)"></i>Deadhead EST</span><span>Tap a bar</span></div>';
  }
  function dayStrip(s) {
    if (!s.first) return '';
    var cells = [], d = s.first, today = todayIso(), i = 0;
    while (d <= today && i < 120) { cells.push('<i class="' + (s.roadDays[d] ? 'on' : '') + '" title="' + day(d) + '"></i>'); d = addDay(d, 1); i++; }
    return '<div class="d3-days" aria-hidden="true">' + cells.join('') + '</div><div class="d3-leg"><span><i style="background:var(--c-gold)"></i>On a load</span><span><i style="background:var(--c-surface-3)"></i>No load (home, waiting or running empty)</span></div>';
  }
  function payChart(D) {
    var ms = (D.months || []), tgt = D.target || D.monthly || 3000;
    if (!ms.length) return '<p class="d3-fine">No pay months yet.</p>';
    var paidBy = {}; (D.paid || []).forEach(function (p) { var k = String(p.date).slice(0, 7); paidBy[k] = (paidBy[k] || 0) + (Number(p.amount) || 0); });
    return '<div class="d3-pay">' + ms.map(function (m) {
      var cov = Number(m.covered_from_profit) || 0, paid = paidBy[m.month] || 0, t = Number(m.target) || tgt;
      var pc = Math.min(100, paid / t * 100), cc = Math.min(100, cov / t * 100);
      return '<div class="d3-prow tl-tap"' + ta('d3', 'pay:' + m.month, monLbl(m.month) + ' paid ' + m0(paid) + ' of ' + m0(t) + '. Show pay') + '><span class="d3-pm">' + monShort(m.month) + '</span>' +
        '<div class="d3-ptrack"><i class="d3-pc" style="width:' + cc.toFixed(1) + '%"></i><i class="d3-pp" style="width:' + pc.toFixed(1) + '%"></i></div>' +
        '<span class="d3-pv"><b>' + m0(paid) + '</b><small>of ' + m0(t) + '</small></span></div>';
    }).join('') + '</div><div class="d3-leg"><span><i style="background:var(--c-take)"></i>Paid</span><span><i style="background:rgba(52,211,153,.3)"></i>Covered by profit</span><span><i style="background:var(--c-surface-3)"></i>Target ' + m0(tgt) + '</span></div>';
  }

  /* ---------- sections ---------- */
  function tile(key, arg, label, big, sub, tone) {
    return '<div class="d3-t tl-tap tl-chev' + (tone ? ' d3-' + tone : '') + '"' + ta(key, arg, label + ' ' + big + '. Show details') + '><span>' + esc(label) + '</span><b>' + big + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function card(id, title, sub, body) {
    return '<section class="d3-card" id="' + id + '"><div class="d3-ch"><h3>' + esc(title) + '</h3>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>' + body + '</section>';
  }
  function call(tone, html) { return '<p class="d3-call d3-' + tone + '">' + html + '</p>'; }
  function lockBox(what) {
    var bad = st.finErr === 'wrongpin';
    return '<div class="d3-lock"><p' + (bad ? ' class="d3-err"' : '') + '>' + (bad ? 'Wrong PIN. Try again.' : esc(what) + ' Enter the app PIN.') + '</p>' +
      '<form class="d3-pin" data-d3-pin="1" autocomplete="off"><input type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN"><button type="submit" class="btn primary">Unlock</button></form></div>';
  }
  function switcherHtml() {
    return '<div class="d3-switch" role="tablist" aria-label="Driver">' +
      Object.keys(DRIVERS).map(function (id) {
        var d = DRIVERS[id];
        return '<button type="button" role="tab" data-d3-who="' + id + '" aria-selected="' + (st.who === id ? 'true' : 'false') + '">' + esc(d.full) + '</button>';
      }).join('') + '</div>';
  }
  function hoursLabel(s) {
    var h = Math.round((s.hours || 0) * 10) / 10;
    if (!h) return '0 hrs';
    return (Math.abs(h - Math.round(h)) < 0.05 ? String(Math.round(h)) : h.toFixed(1)) + ' hrs';
  }
  function secHero(s) {
    var d = driver();
    var c = s.current;
    var statusLab = (window.BlackRamApp && window.BlackRamApp.loadStatusLabel) ? window.BlackRamApp.loadStatusLabel(c && c.status || 'booked') : ((c && c.status) || 'booked');
    var now = d.empty ? '<b>Now:</b> No loads driven yet. Ready for first dispatch on RAM 3500.' :
      (c ? '<b>Now:</b> ' + esc(city(c.pickup_place)) + ' to ' + esc(city(c.drop_place)) + ' | ' + esc(statusLab) :
      (s.last ? '<b>Now:</b> no load booked. Last drop ' + esc(city(s.last.drop_place)) + ' ' + day(s.last.delivered_date || s.last.delivery_date) : '<b>Now:</b> no loads yet'));
    var chips = d.empty
      ? '<span class="d3-chip">0 loads</span><span class="d3-chip">0 mi</span><span class="d3-chip">0 hrs</span><span class="d3-chip">RAM 3500</span>'
      : '<span class="d3-chip">' + s.loads + ' loads</span><span class="d3-chip">' + n0(s.loaded + s.dead) + ' mi</span><span class="d3-chip">' + hoursLabel(s) + '</span><span class="d3-chip">Since ' + day(s.first) + '</span>';
    return switcherHtml() + '<figure class="d3-hero">' +
      '<div class="d3-flip" role="button" tabindex="0" aria-pressed="false" aria-label="Flip portrait of ' + FULL + '">' +
      '<div class="d3-flip-inner">' +
      '<div class="d3-flip-front"><img src="' + ART + '" width="858" height="1150" alt="' + esc(d.alt) + '" decoding="async" draggable="false">' +
      '<span class="d3-flip-hint" aria-hidden="true">Tap to flip</span></div>' +
      '<div class="d3-flip-back" aria-hidden="true"><span class="d3-flip-kicker">BLACK RAM</span><span class="d3-flip-sub">LOGISTICS</span><i class="d3-flip-rule"></i>' +
      '<span class="d3-flip-name">' + FULL + '</span><span class="d3-flip-role">' + esc(d.role) + '</span>' +
      '<span class="d3-flip-co">SAND LILY PAD LLC</span></div></div></div>' +
      '<figcaption><span class="d3-kick">Driver 360</span><b>' + FULL + '</b><span class="d3-role">' + esc(d.role) + '</span>' +
      '<span class="d3-chips">' + chips + '</span></figcaption></figure>' +
      '<div class="d3-now tl-tap tl-chev"' + ta('d3', 'now', 'Current or next load. Show') + '>' + now + '</div>';
  }
  function secPerf(s) {
    if (driver().empty) {
      return card('d3-perf', 'Performance', 'ready to roll',
        '<div class="d3-grid">' +
        tile('d3', 'loads', 'Loads done', '0', 'no loads driven yet') +
        tile('d3', 'hours', 'Hours driven', '0 hrs', '0 hours logged') +
        tile('d3', 'gross', 'Gross', '$0', '0 mi') +
        tile('d3', 'net', 'Miles', '0 mi', 'ready for first dispatch') +
        '</div>' +
        call('ok', 'No loads driven yet. Ready for first dispatch on RAM 3500.') +
        '<p class="d3-fine">Hours, miles, loads, and gross stay at zero until the first delivered load is logged.</p>');
    }
    var proofNote = s.onTimeProof < s.loads ? (s.loads - s.onTimeProof) + ' on due date per records, no arrival time' : 'arrival dates on file';
    var tiles = '<div class="d3-grid">' +
      tile('d3', 'loads', 'Loads done', String(s.loads), s.months.map(function (m) { return monShort(m.month) + ': ' + m.loads; }).join(' | ')) +
      tile('d3', 'ontime', 'On time', s.loads ? Math.round(s.onTime / s.loads * 100) + '%' : '-', s.onTime + ' of ' + s.loads + ' by due date', s.late.length ? 'bad' : 'good') +
      tile('d3', 'gross', 'Gross', m0(s.gross), '$' + s.rpm.toFixed(2) + '/loaded mi') +
      tile('d3', 'hours', 'Hours driven', hoursLabel(s), 'EST from miles and load/unload') +
      tile('d3', 'net', 'Net EST', m0(s.net), 'after 13%, fuel, DEF', s.net > 0 ? 'good' : 'bad') +
      tile('d3', 'rpm', '$ / mi', '$' + s.rpm.toFixed(2), '$' + s.rpmAll.toFixed(2) + ' all-in') +
      tile('d3', 'days', 'Days on a load', s.road + ' / ' + s.span, s.off + ' days without a load') +
      '</div>';
    var c = [];
    if (s.deadPct > 0.25) c.push(call('warn', 'Deadhead is <b>' + Math.round(s.deadPct * 100) + '%</b> of miles. Under 20% is the goal: book the next load near the last drop.'));
    else c.push(call('ok', 'Deadhead <b>' + Math.round(s.deadPct * 100) + '%</b> of miles.'));
    if (s.loads && s.rpmAll < 2.71) c.push(call('warn', 'All-in <b>$' + s.rpmAll.toFixed(2) + '/mi</b> is under the $2.71-$2.82 break-even EST.'));
    return card('d3-perf', 'Performance', 'from the load ledger', tiles + c.join('') +
      '<div class="d3-sub">Miles</div>' + milesBar(s) + perLoadStrip(s.done) +
      '<div class="d3-sub">Monthly trend</div>' + trendChart(s.months) +
      '<div class="d3-sub">Days since first load (' + s.span + ')</div>' + dayStrip(s) +
      '<p class="d3-fine">On time = delivered by the rate-con due date (' + esc(proofNote) + '). Deadhead is the ledger EST from the last drop or home. Hours EST = (loaded + empty mi) / 50 mph + 2 h load/unload per load.</p>');
  }
  function secPay() {
    if (driver().empty) {
      return card('d3-pay', 'Pay', 'no loads yet',
        '<div class="d3-grid d3-g3">' + tile('d3', 'pay:paid', 'Paid out', '$0', '0 payments') +
        tile('d3', 'pay:cov', 'Driver pay', '$0', 'no loads driven yet') +
        tile('d3', 'pay:owed', 'Owed', '$0', 'no accrual') + '</div>' +
        call('ok', 'Driver pay stays <b>$0</b> until the first load is driven.'));
    }
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin') return card('d3-pay', 'Pay', 'PIN', lockBox('Driver pay is private.'));
    if (!st.fin) return card('d3-pay', 'Pay', 'PIN', '<p class="d3-fine">' + (st.finErr ? esc(st.finErr) : 'Loading pay...') + '</p>');
    var D = st.fin.accounting.driver || {}, tgt = D.target || D.monthly || 3000, cov = D.covered_from_profit || 0;
    return card('d3-pay', 'Pay', esc(m0(D.monthly || 3000)) + '/mo from profit',
      '<div class="d3-grid d3-g3">' + tile('d3', 'pay:paid', 'Paid out', m0(D.paid_total || 0), (D.paid || []).length + ' payments') +
      tile('d3', 'pay:cov', 'This month', m0(cov), 'of ' + m0(tgt) + ' covered', cov >= tgt ? 'good' : 'bad') +
      tile('d3', 'pay:owed', 'Owed', '$0', 'no accrual') + '</div>' +
      payChart(D) +
      call(cov >= tgt ? 'ok' : 'warn', 'Order: bills first, then up to <b>' + m0(tgt) + '/mo</b> to ' + NAME + ' from actual profit, then thirds. An unpaid remainder is not a debt.') +
      '<p class="d3-fine">' + esc(D.note || '') + '</p>');
  }
  function dotRow(id) {
    var B = window.BlackRamDot, r = B && B.status ? B.status(id) : null;
    var s = r ? r.s : 'load', lbl = r ? r.label : '...';
    var cls = s === 'ok' ? 'ok' : (s === 'soon' || s === 'stale') ? 'warn' : s === 'gap' ? 'bad' : s === 'na' ? 'na' : 'unk';
    return '<div class="d3-dr tl-tap tl-chev"' + ta('d3dot', id, (DOT_SHORT[id] || id) + ' ' + lbl + '. Open DOT item') + '><span class="d3-dot d3-' + cls + '"></span><span class="d3-dn"><b>' + esc(DOT_SHORT[id] || id) + '</b>' +
      (r && r.cfr ? '<small>' + esc(r.cfr.split(';')[0]) + '</small>' : '') + '</span><span class="d3-badge d3-' + cls + '">' + esc(lbl.replace(' - verify', '')) + '</span></div>';
  }
  function secDot() {
    var B = window.BlackRamDot, ready = B && B.ready && B.ready();
    var cnt = { ok: 0, bad: 0, unk: 0 };
    if (ready) DOT_IDS.forEach(function (id) { var r = B.status(id); if (!r) return; if (r.s === 'ok' || r.s === 'na') cnt.ok++; else if (r.s === 'gap') cnt.bad++; else cnt.unk++; });
    var tot = DOT_IDS.length;
    var bar = ready ? '<div class="d3-stack" aria-label="' + cnt.ok + ' OK, ' + cnt.unk + ' to verify, ' + cnt.bad + ' missing"><i class="d3-ok" style="flex:' + cnt.ok + '"></i><i class="d3-unk" style="flex:' + cnt.unk + '"></i><i class="d3-bad" style="flex:' + cnt.bad + '"></i></div>' +
      '<div class="d3-leg"><span><i class="d3-ok"></i>' + cnt.ok + ' OK</span><span><i class="d3-unk"></i>' + cnt.unk + ' verify</span><span><i class="d3-bad"></i>' + cnt.bad + ' missing</span></div>' : '';
    return card('d3-dot', 'Compliance', ready ? cnt.ok + ' of ' + tot + ' proven' : 'loading',
      bar + '<div class="d3-list">' + DOT_IDS.map(dotRow).join('') + '</div>' +
      call('warn', 'Rig is a Group A combo (39,900 lb rated). Confirm <b>Class A</b> and a current <b>med card</b> first.') +
      '<p class="d3-fine">Same items and check-offs as the DOT tab. Tap one to see the fix and mark it.</p>');
  }
  function secSafety() {
    if (driver().empty) {
      return card('d3-safe', 'Safety', 'no loads yet',
        '<div class="d3-grid d3-g3">' + tile('d3', 'safe:acc', 'Accidents', '0', 'none on file') +
        tile('d3', 'safe:tire', 'Tire events', '0', 'none on file') +
        tile('d3', 'safe:insp', 'Inspections', '0', 'none on file') + '</div>' +
        call('ok', 'No loads driven yet, so no road incidents are on file.'));
    }
    var acc = EVENTS.filter(function (e) { return e.kind === 'accident'; }), tires = EVENTS.filter(function (e) { return e.kind === 'tire'; });
    var priv = !!(st.fin && pin());
    return card('d3-safe', 'Safety', 'incidents on file',
      '<div class="d3-grid d3-g3">' + tile('d3', 'safe:acc', 'Accidents', String(acc.length), acc.filter(function (e) { return /not at fault/i.test(e.fault); }).length + ' not at fault') +
      tile('d3', 'safe:tire', 'Tire events', String(tires.length), 'warranty at Big Tex') +
      tile('d3', 'safe:insp', 'Inspections', '0', 'none on file') + '</div>' +
      '<div class="d3-tl">' + EVENTS.map(function (e, i) {
        return '<div class="d3-ev tl-tap tl-chev"' + ta('d3', 'ev:' + i, day(e.date) + ' ' + e.t + '. Show') + '><span class="d3-evd">' + day(e.date) + '</span><span class="d3-evi d3-' + (e.kind === 'accident' ? 'warn' : 'unk') + '"></span><span class="d3-evm"><b>' + esc(e.t) + '</b><small>' + esc(e.s) + (priv && e.priv ? ' ' + esc(e.priv) : '') + '</small></span></div>';
      }).join('') + '</div>' +
      call('ok', 'No at-fault crashes, no tickets and no out-of-service orders on file.'));
  }
  function secCap() {
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin') return card('d3-cap', 'Partner capital', 'PIN', lockBox('Partner capital is private.'));
    if (!st.fin) return card('d3-cap', 'Partner capital', 'PIN', '<p class="d3-fine">Loading...</p>');
    var P = (st.fin.accounting.partners || []), me = P.filter(function (p) { return p.name === NAME; })[0];
    if (!me) return card('d3-cap', 'Partner capital', 'PIN', '<p class="d3-fine">No partner record found.</p>');
    var tot = P.reduce(function (s, p) { return s + (p.capital_total || 0); }, 0);
    var bars = P.slice().sort(function (a, b) { return b.capital_total - a.capital_total; }).map(function (p) {
      return '<div class="d3-crow' + (p.name === NAME ? ' me' : '') + '"><span>' + esc(fullFor(p.name)) + '</span><div class="d3-ctrack"><i style="width:' + (tot ? p.capital_total / tot * 100 : 0).toFixed(1) + '%"></i></div><b>' + m0(p.capital_total) + '</b></div>';
    }).join('');
    return card('d3-cap', 'Partner capital', esc(me.share || '1/3') + ' owner',
      '<div class="d3-grid d3-g2">' + tile('d3acct', 'cap:' + NAME, 'Put in', m2(me.capital_total), me.capital.length + ' contributions') +
      tile('d3', 'cap:share', 'Share of capital', (tot ? Math.round(me.capital_total / tot * 100) : 0) + '%', 'of ' + m0(tot) + ' total') + '</div>' +
      '<div class="d3-cbars tl-tap"' + ta('d3acct', 'cap:' + NAME, 'Partner capital. Open ' + NAME + '\'s contributions') + '>' + bars + '</div>' +
      '<p class="d3-fine">Distributions so far: ' + m0(me.dist_all || 0) + '. His third of any leftover is on top of his pay.</p>');
  }

  /* ---------- tap sheets ---------- */
  function loadRows(list) {
    return list.slice().reverse().map(function (l) {
      return { d: day(l.date), t: esc(l.desc), s: esc(city(l.pickup_place)) + ' to ' + esc(city(l.drop_place)) + ' | ' + n0(l.loaded_mi) + ' mi + ' + n0(l.empty_mi_est) + ' DH', v: m0(l.gross), vs: 'net EST ' + m0(l.net_est) };
    });
  }
  function loadSheet(l) {
    var t = T(); if (!t || !l) return;
    var due = l.delivery_date, got = l.delivered_date;
    t.open({ title: l.desc, sub: day(l.pickup_date || l.date) + ' to ' + day(got || due) + ' | ' + esc(l.status || ''), body:
      t.hero(m0(l.gross), 'gross | net EST ' + m0(l.net_est)) +
      t.kv([['Lane', esc(city(l.pickup_place)) + ' to ' + esc(city(l.drop_place))], ['Loaded', n0(l.loaded_mi) + ' mi' + (l.miles_estimate ? ' EST' : '')], ['Deadhead EST', n0(l.empty_mi_est) + ' mi from ' + esc(place(l.empty_from))],
        ['$/mi', '$' + (Number(l.rate_per_mi) || 0).toFixed(2) + ' loaded'], ['Weight', n0(l.weight_lb) + ' lb'], ['Due', day(due) + (l.delivery_window ? ' ' + esc(l.delivery_window) : '')], ['Delivered', got ? day(got) : 'by due date (no arrival time on file)'], ['Days', String(l.days || '-')]]) +
      '<div>' + t.btn('Open in Reports', 'd3', 'goreports') + '</div>' });
  }
  function drill(arg) {
    var t = T(); if (!t) return;
    var s = stats(), p = String(arg || '').split(':'), k = p[0], id = p.slice(1).join(':');
    if (k === 'loads' || k === 'gross' || k === 'net' || k === 'rpm') {
      var title = { loads: 'Loads done', gross: 'Gross generated', net: 'Net EST generated', rpm: 'Rate per mile' }[k];
      var big = { loads: String(s.loads), gross: m0(s.gross), net: m0(s.net), rpm: '$' + s.rpm.toFixed(2) + '/mi' }[k];
      var sub = { loads: n0(s.loaded) + ' loaded mi', gross: 'all delivered loads', net: 'gross less 13%, fuel, DEF (EST)', rpm: '$' + s.rpmAll.toFixed(2) + '/mi with deadhead' }[k];
      t.open({ title: title, sub: NAME + ' | since ' + day(s.first), body: t.hero(big, sub) + t.rows(loadRows(s.done), 'No loads yet.') +
        (k === 'net' ? t.fine('Net received so far: ' + m0(s.netRecv) + ' (2 loads unpaid). Net EST does not take out the truck, trailer and insurance bills.') : '') });
    } else if (k === 'month') {
      var ml = s.done.filter(function (l) { return l._m === id; }), mm = s.months.filter(function (m) { return m.month === id; })[0] || {};
      t.open({ title: monLbl(id), sub: ml.length + ' loads', body: t.kv([['Gross', m0(mm.gross)], ['Net EST', m0(mm.net)], ['Loaded mi', n0(mm.loaded)], ['Deadhead EST', n0(mm.dead) + ' mi']]) + t.rows(loadRows(ml)) });
    } else if (k === 'miles') {
      t.open({ title: 'Miles', sub: 'loaded vs deadhead EST', body: t.hero(n0(s.loaded + s.dead) + ' mi', Math.round(s.deadPct * 100) + '% deadhead') +
        t.rows(s.done.slice().reverse().map(function (l) { return { d: day(l.date), t: esc(city(l.pickup_place)) + ' to ' + esc(city(l.drop_place)), s: 'deadhead from ' + esc(place(l.empty_from)), v: n0(l.loaded_mi) + ' mi', vs: '+' + n0(l.empty_mi_est) + ' DH' }; })) });
    } else if (k === 'load') {
      var key = id.split('|'); loadSheet(s.done.filter(function (l, i) { return l.date === key[0] && String(l.load_no || i) === key[1]; })[0]);
    } else if (k === 'ontime') {
      t.open({ title: 'On time', sub: 'by rate-con due date', body: t.hero(s.onTime + ' of ' + s.loads, s.late.length ? s.late.length + ' late' : 'none late on file', s.late.length ? 'bad' : 'good') +
        t.rows(s.done.slice().reverse().map(function (l) { var late = l.delivered_date && l.delivery_date && l.delivered_date > l.delivery_date; return { d: day(l.date), t: esc(l.desc), s: 'due ' + day(l.delivery_date) + (l.delivery_window ? ' ' + esc(l.delivery_window) : ''), v: late ? 'LATE' : 'On time', vc: late ? 'neg' : 'pos', vs: l.delivered_date ? 'delivered ' + day(l.delivered_date) : 'per records' }; })) +
        t.fine('Gap: there are no arrival times or signed PODs with times on file for most loads. Add the delivered time to each load to make this exact.') });
    } else if (k === 'days') {
      t.open({ title: 'Days on a load', sub: 'since ' + day(s.first), body: t.hero(s.road + ' of ' + s.span, s.off + ' days without a load', null) + dayStrip(s) +
        t.rows(s.done.slice().reverse().map(function (l) { return { d: day(l.pickup_date || l.date), t: esc(city(l.pickup_place)) + ' to ' + esc(city(l.drop_place)), v: (l.days || 1) + ' d' }; })) +
        t.fine('Counts pickup through delivery. Home vs away time is not logged; trips like 10/21-10/26 had days away between loads.') });
    } else if (k === 'now') {
      if (s.current) loadSheet(s.current);
      else t.open({ title: 'Next load', sub: 'none booked', body: t.hero('No load', 'nothing booked or in transit') + (s.last ? t.kv([['Last drop', esc(city(s.last.drop_place))], ['Delivered', day(s.last.delivered_date || s.last.delivery_date)], ['Pay', esc(s.last.pay_status || '')]]) : '') + '<div>' + t.btn('Open Load Boards', 'd3', 'goboards') + '</div>' });
    } else if (k === 'goboards' || k === 'goreports') {
      close(); var A = window.BlackRamApp; if (A && A.showTab) A.showTab(k === 'goboards' ? 'searches' : 'reports'); t.close();
    } else if (k === 'safe' || k === 'ev') {
      var priv = !!(st.fin && pin()), list = EVENTS;
      if (k === 'safe' && id === 'acc') list = EVENTS.filter(function (e) { return e.kind === 'accident'; });
      if (k === 'safe' && id === 'tire') list = EVENTS.filter(function (e) { return e.kind === 'tire'; });
      if (k === 'ev') list = [EVENTS[Number(id)]];
      if (k === 'safe' && id === 'insp') { t.open({ title: 'Roadside inspections', sub: NAME, body: t.hero('0 on file', 'no reports saved') + t.fine('Save every roadside inspection report (even clean ones) and send a copy to Totni. A clean Level I helps the carrier score.') }); return; }
      t.open({ title: k === 'ev' ? list[0].t : 'Safety log', sub: NAME + ' | high level', body: list.map(function (e) {
        return t.kv([['Date', day(e.date)], ['What', esc(e.t)], ['Detail', esc(e.s)], ['Fault', esc(e.fault)], ['Status', esc(e.status)], priv && e.priv ? ['Private', esc(e.priv)] : null]);
      }).join('') + t.fine('Claim numbers and settlement terms are never shown in the app.') });
    } else if (k === 'pay') {
      var D = st.fin && st.fin.accounting && st.fin.accounting.driver; if (!D) return;
      var tgt = D.target || D.monthly || 3000;
      t.open({ title: 'Driver pay', sub: NAME + ' | ' + m0(D.monthly) + '/mo from profit', body: t.hero(m0(D.paid_total || 0), 'paid out so far') +
        t.sec('By month') + t.rows((D.months || []).map(function (m) { return { d: monShort(m.month), t: 'Covered from profit ' + m0(m.covered_from_profit), s: 'uncovered ' + m0(m.uncovered) + ' (not owed)', v: m0(m.covered_from_profit), vs: 'of ' + m0(m.target || tgt) }; })) +
        t.sec('Payments') + t.rows((D.paid || []).map(function (x) { return { d: day(x.date), t: 'Paid to ' + NAME, s: esc(x.source || ''), v: m2(x.amount) }; }), 'No payments logged yet.') +
        t.fine(esc(D.rule || '') + ' ' + esc(D.assumption || '')) + '<div>' + t.btn('Open Accounting: Driver', 'd3', 'goacct:ac-driver') + '</div>' });
    } else if (k === 'goacct') {
      close(); t.jump(id || 'ac-partners', 'acct');
    } else if (k === 'cap') {
      openCap();
    }
  }
  function openCap() {
    var Acc = window.BlackRamAccounting;
    if (Acc && Acc.drill) { Acc.drill('cap:' + NAME); return; }
    var t = T(); if (t) { close(); t.jump('ac-partners', 'acct'); }
  }

  /* ---------- 360 hero orbit on a flat image (reusable) ----------
     bindOrbit(fig) turns any <figure> holding one <img> into a fake-3D
     view: one-finger drag orbits (yaw + tilt, CSS 3D) with inertia, pinch
     zooms, two-finger drag pans, double-tap / double-click or Reset resets,
     mouse wheel zooms. A gentle idle sway resumes 3 s after the last touch
     and stops while touching. State lives on the figure, so several pages
     (Driver 360, Team) can use it at once. prefers-reduced-motion: no sway,
     no coasting. */
  var YAW_MAX = 32, PITCH_MAX = 16, ZOOM_MAX = 2.8, IDLE = 3000;
  function heroReduce() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function orbitApply(fig) {
    var c = fig && fig._orb; if (!c) return;
    c.yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, c.yaw));
    c.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, c.pitch));
    c.zoom = Math.max(1, Math.min(ZOOM_MAX, c.zoom));
    if (c.zoom <= 1.001) { c.panX = 0; c.panY = 0; }
    var r = fig.getBoundingClientRect();
    var maxX = (c.zoom - 1) * r.width / 2, maxY = (c.zoom - 1) * r.height / 2;
    c.panX = Math.max(-maxX, Math.min(maxX, c.panX));
    c.panY = Math.max(-maxY, Math.min(maxY, c.panY));
    c.stage.style.transform = 'translate(' + c.panX.toFixed(1) + 'px,' + c.panY.toFixed(1) + 'px) rotateY(' + c.yaw.toFixed(2) + 'deg) rotateX(' + c.pitch.toFixed(2) + 'deg) scale(' + c.zoom.toFixed(3) + ')';
    var adj = Math.abs(c.yaw) > 0.6 || Math.abs(c.pitch) > 0.6 || c.zoom > 1.02 || Math.abs(c.panX) > 1 || Math.abs(c.panY) > 1;
    fig.toggleAttribute('data-d3-adjusted', adj && !c.swaying);
  }
  function orbitReset(fig) {
    var c = fig && fig._orb; if (!c) return;
    if (c.three) { c.reset(); return; }
    c.yaw = 0; c.pitch = 0; c.zoom = 1; c.panX = 0; c.panY = 0; c.vy = 0; c.vp = 0;
    c.last = performance.now(); c.swaying = false;
    orbitApply(fig); orbitKick(fig);
  }
  function orbitKick(fig) { var c = fig._orb; if (c && !c.raf) c.raf = requestAnimationFrame(function (t) { orbitTick(fig, t); }); }
  function orbitTick(fig, t) {
    var c = fig._orb; if (!c) return;
    c.raf = 0;
    if (!fig.isConnected || document.hidden) return;
    var reduce = heroReduce();
    if (!c.drag && !c.pinch && !reduce) {
      if (Math.abs(c.vy) > 0.05 || Math.abs(c.vp) > 0.05) {
        var dt = c.lt ? Math.min(0.05, (t - c.lt) / 1000) : 0.016;
        c.yaw += c.vy * dt; c.pitch += c.vp * dt;
        var k = Math.pow(0.04, dt); c.vy *= k; c.vp *= k;
        c.base = { yaw: c.yaw, pitch: c.pitch };
      } else {
        c.vy = 0; c.vp = 0;
        if (t - c.last > IDLE && c.zoom <= 1.02) {
          // ease back toward center, then a gentle sway
          if (!c.swaying) { c.swaying = true; c.swayT0 = t; c.base = { yaw: c.yaw, pitch: c.pitch }; }
          var u = Math.min(1, (t - c.swayT0) / 1500);
          var e = u * u * (3 - 2 * u);
          c.yaw = c.base.yaw * (1 - e) + Math.sin((t - c.swayT0) / 2600) * 9 * e;
          c.pitch = c.base.pitch * (1 - e) + Math.sin((t - c.swayT0) / 3400) * 3 * e;
        }
      }
      orbitApply(fig);
    }
    c.lt = t;
    var busy = c.drag || c.pinch || (!reduce && (Math.abs(c.vy) > 0.05 || Math.abs(c.vp) > 0.05 || (t - c.last > IDLE - 50 && c.zoom <= 1.02) || t - c.last < IDLE));
    if (busy) c.raf = requestAnimationFrame(function (tt) { orbitTick(fig, tt); });
  }

  /* ---------- v130: nothing may drag, scroll or select from a hero viewer ---------- */
  function hardenFig(fig, img) {
    if (img) { img.setAttribute('draggable', 'false'); img.style.pointerEvents = 'none'; }
    fig.setAttribute('draggable', 'false');
    var stop = function (ev) {
      if (ev.target.closest && ev.target.closest('.d3-hero-reset')) return;
      if (ev.cancelable) ev.preventDefault();
    };
    ['dragstart', 'selectstart', 'contextmenu', 'gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { fig.addEventListener(t, stop, { capture: true }); });
    fig.addEventListener('touchmove', stop, { passive: false, capture: true });
    fig.addEventListener('touchstart', function (ev) { if (ev.touches && ev.touches.length > 1) stop(ev); }, { passive: false, capture: true });
  }
  function webglOk() {
    try {
      var cv = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (cv.getContext('webgl2') || cv.getContext('webgl')));
    } catch (e) { return false; }
  }
  var threeP = null, live3d = [];
  function loadThree() { return threeP || (threeP = import('./vendor/three/three.module.min.js')); }
  function drawBack(THREE, name) {
    var cv = document.createElement('canvas'); cv.width = 768; cv.height = 1024;
    var g = cv.getContext('2d');
    var bg = g.createLinearGradient(0, 0, 0, 1024); bg.addColorStop(0, '#1b1424'); bg.addColorStop(1, '#0f0d17');
    g.fillStyle = bg; g.fillRect(0, 0, 768, 1024);
    g.strokeStyle = '#D4A62A'; g.lineWidth = 8; g.strokeRect(36, 36, 696, 952);
    g.lineWidth = 2; g.strokeRect(54, 54, 660, 916);
    g.textAlign = 'center'; g.fillStyle = '#F5F1E6';
    g.font = '400 128px "Archivo Black", Oswald, Impact, "Arial Narrow", sans-serif'; g.fillText('BLACK RAM', 384, 450);
    g.fillStyle = '#D4A62A'; g.font = '400 58px "Archivo Black", Oswald, Impact, "Arial Narrow", sans-serif';
    g.fillText('L O G I S T I C S', 384, 530);
    g.fillRect(224, 580, 320, 4);
    g.fillStyle = '#F2C94C'; g.font = '400 72px "Archivo Black", Oswald, Impact, "Arial Narrow", sans-serif'; g.fillText(String(name || '').toUpperCase(), 384, 690);
    g.fillStyle = '#9a96ad'; g.font = '400 38px "Archivo Black", Oswald, sans-serif'; g.fillText('SAND LILY PAD LLC', 384, 930);
    var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function glowTex(THREE) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 256;
    var g = cv.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(242,201,76,.38)'); r.addColorStop(0.55, 'rgba(212,166,42,.12)'); r.addColorStop(1, 'rgba(212,166,42,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function bindOrbit(fig, opts) {
    if (!fig || fig._orb || fig._orbPending) return fig;
    var img = fig.querySelector('img'); if (!img) return fig;
    opts = opts || {};
    hardenFig(fig, img);
    if (!webglOk() || heroForceCss()) return bindOrbitCss(fig, opts);
    fig._orbPending = true;
    fig.classList.add('d3-orbit');
    loadThree().then(function (THREE) {
      if (!fig.isConnected) { fig._orbPending = false; return; }
      var go = function () { try { bindOrbit3d(THREE, fig, img, opts); fig._orbPending = false; } catch (e) { fig._orbPending = false; try { console.warn('d3 3d', String(e && e.stack || e)); } catch (x) { /* ignore */ } bindOrbitCss(fig, opts); } };
      if (img.complete && img.naturalWidth) go();
      else { img.addEventListener('load', go, { once: true }); img.addEventListener('error', function () { fig._orbPending = false; bindOrbitCss(fig, opts); }, { once: true }); }
    }).catch(function () { fig._orbPending = false; bindOrbitCss(fig, opts); });
    return fig;
  }
  function heroForceCss() { try { return /[?&]d3css=1/.test(location.search); } catch (e) { return false; } }

  /* The hero is a real 3D object: the portrait is the face of a gold-edged
     display plaque on a base, in a Three.js scene. The camera orbits it:
     unlimited horizontal 360, vertical polar 5-175 deg (from under the base
     to straight overhead), pinch / wheel zoom, two-finger or right-drag pan,
     double-tap resets, inertia. The portrait <img> is only a texture source,
     hidden and unhittable, so no photo can ever be dragged. */
  function bindOrbit3d(THREE, fig, img, opts) {
    var RAD = Math.PI / 180, POL_MIN = 5 * RAD, POL_MAX = 175 * RAD;
    var D0 = { az: 0, pol: 82 * RAD, zoom: 1, px: 0, py: 0 };
    var Z_MIN = 0.55, Z_MAX = 4, BASE_DIST = 7.7, CARD_W = 3, CARD_H = 4, CARD_Y = 2.45;
    live3d = live3d.filter(function (o) { if (o.fig.isConnected) return true; o.dispose(); return false; });
    fig.classList.add('d3-orbit', 'd3-orbit3d');
    var canvas = document.createElement('canvas'); canvas.className = 'd3-canvas';
    fig.insertBefore(canvas, fig.firstChild);
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setClearColor(0x000000, 0);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, 0.75, 0.1, 100);
    scene.add(new THREE.AmbientLight(0xffffff, 1.5));
    var key = new THREE.DirectionalLight(0xfff1d0, 2.6); key.position.set(4, 7, 6); scene.add(key);
    var rim = new THREE.DirectionalLight(0xb9a8ff, 1.4); rim.position.set(-5, 3, -6); scene.add(rim);
    var under = new THREE.DirectionalLight(0xffffff, 0.9); under.position.set(0, -6, 2); scene.add(under);
    var gold = new THREE.MeshStandardMaterial({ color: 0xD4A62A, metalness: 0.55, roughness: 0.38 });
    var darkGold = new THREE.MeshStandardMaterial({ color: 0x8a6a1c, metalness: 0.5, roughness: 0.5 });
    var ia = (img.naturalWidth || 3) / (img.naturalHeight || 4), ca = CARD_W / CARD_H;
    var tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
    if (ia > ca) { tex.repeat.set(ca / ia, 1); tex.offset.set((1 - ca / ia) / 2, 0); } else { tex.repeat.set(1, ia / ca); tex.offset.set(0, (1 - ia / ca) / 2); }
    var front = new THREE.MeshBasicMaterial({ map: tex });
    var back = new THREE.MeshBasicMaterial({ map: drawBack(THREE, opts.name || ((fig.querySelector('figcaption>b') || {}).textContent) || FULL) });
    var card = new THREE.Mesh(new THREE.BoxGeometry(CARD_W, CARD_H, 0.16), [gold, gold, gold, gold, front, back]);
    card.position.y = CARD_Y; scene.add(card);
    var plinth = new THREE.Mesh(new THREE.BoxGeometry(CARD_W + 0.5, 0.3, 0.9), darkGold); plinth.position.y = 0.15 + 0.12; scene.add(plinth);
    var plinthTop = new THREE.Mesh(new THREE.BoxGeometry(CARD_W + 0.3, 0.06, 0.7), gold); plinthTop.position.y = 0.42; scene.add(plinthTop);
    var floor = new THREE.Mesh(new THREE.CircleGeometry(5.2, 64), new THREE.MeshBasicMaterial({ map: glowTex(THREE), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; scene.add(floor);
    [3.1, 4.2].forEach(function (r, i) {
      var ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.045, 96), new THREE.MeshBasicMaterial({ color: 0xD4A62A, transparent: true, opacity: i ? 0.35 : 0.7, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
    });
    var tgt = new THREE.Vector3(0, CARD_Y - 0.15, 0), look = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();
    var S = { az: D0.az, pol: D0.pol, zoom: D0.zoom, px: 0, py: 0, vaz: 0, vpol: 0, drag: false, panDrag: false, last: performance.now(), lt: 0, raf: 0, anim: null, swayT0: 0, sway: 0 };
    var W = 0, H = 0, destroyed = false;

    function clampState() {
      S.pol = Math.max(POL_MIN, Math.min(POL_MAX, S.pol));
      S.zoom = Math.max(Z_MIN, Math.min(Z_MAX, S.zoom));
      S.px = Math.max(-4.5, Math.min(4.5, S.px)); S.py = Math.max(-4.5, Math.min(4.5, S.py));
    }
    function place(azOff, polOff) {
      var az = S.az + (azOff || 0), pol = Math.max(POL_MIN, Math.min(POL_MAX, S.pol + (polOff || 0)));
      var d = BASE_DIST / S.zoom, sp = Math.sin(pol);
      camera.position.set(tgt.x + d * sp * Math.sin(az), tgt.y + d * Math.cos(pol), tgt.z + d * sp * Math.cos(az));
      camera.up.set(0, 1, 0);
      camera.lookAt(tgt);
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
      look.copy(tgt).addScaledVector(right, S.px).addScaledVector(upv, S.py);
      camera.position.addScaledVector(right, S.px).addScaledVector(upv, S.py);
      camera.lookAt(look);
    }
    function isDefault() { return Math.abs(S.az - D0.az) < 0.02 && Math.abs(S.pol - D0.pol) < 0.02 && Math.abs(S.zoom - 1) < 0.02 && Math.abs(S.px) < 0.05 && Math.abs(S.py) < 0.05; }
    function render(azOff, polOff) {
      clampState(); place(azOff, polOff); renderer.render(scene, camera);
      fig.toggleAttribute('data-d3-adjusted', !isDefault() && !(azOff || polOff) );
      if (!fig.hasAttribute('data-d3-ready')) fig.setAttribute('data-d3-ready', '1');
      c.az = S.az; c.pol = S.pol; c.zoom = S.zoom;
    }
    function size() {
      var r = fig.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (w === W && h === H) return;
      W = w; H = h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole plaque in frame on wide views (desktop) too
      camera.fov = camera.aspect < 0.75 ? 36 : 36 * Math.min(1.4, 0.75 / camera.aspect);
      camera.updateProjectionMatrix();
    }
    function kick() { if (!destroyed && !c.raf) c.raf = requestAnimationFrame(tick); }
    function reset() {
      var dAz = ((D0.az - S.az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      S.anim = { t0: performance.now(), from: { az: S.az, pol: S.pol, zoom: S.zoom, px: S.px, py: S.py }, dAz: dAz };
      S.vaz = 0; S.vpol = 0; S.last = performance.now(); S.sway = 0; kick();
    }
    function tick(t) {
      c.raf = 0;
      if (destroyed) return;
      if (!fig.isConnected) { dispose(); return; }
      if (document.hidden || !fig.offsetParent) return;
      size();
      var dt = S.lt ? Math.min(0.05, (t - S.lt) / 1000) : 0.016; S.lt = t;
      var busy = S.drag || !!pinch;
      var azOff = 0, polOff = 0;
      if (S.anim) {
        var u = Math.min(1, (t - S.anim.t0) / 450), e = u * u * (3 - 2 * u), f = S.anim.from;
        S.az = f.az + S.anim.dAz * e; S.pol = f.pol + (D0.pol - f.pol) * e; S.zoom = f.zoom + (1 - f.zoom) * e;
        S.px = f.px * (1 - e); S.py = f.py * (1 - e);
        if (u >= 1) { S.anim = null; S.az = D0.az; S.last = performance.now(); }
        busy = true;
      } else if (!busy) {
        if (Math.abs(S.vaz) > 0.01 || Math.abs(S.vpol) > 0.01) {
          S.az += S.vaz * dt; S.pol += S.vpol * dt;
          var k = Math.pow(0.04, dt); S.vaz *= k; S.vpol *= k;
          if (S.pol <= POL_MIN || S.pol >= POL_MAX) S.vpol = 0;
          busy = true;
        } else {
          S.vaz = 0; S.vpol = 0;
          var wrapAz = ((S.az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
          if (!heroReduce() && t - S.last > IDLE && S.zoom < 1.02 && Math.abs(wrapAz) < 0.7 && Math.abs(S.pol - D0.pol) < 0.5) {
            if (!S.sway) { S.sway = 1; S.swayT0 = t; }
            var r = Math.min(1, (t - S.swayT0) / 1500), er = r * r * (3 - 2 * r);
            azOff = Math.sin((t - S.swayT0) / 2600) * 10 * RAD * er;
            polOff = Math.sin((t - S.swayT0) / 3400) * 3 * RAD * er;
            busy = true;
          } else { S.sway = 0; busy = t - S.last < IDLE; }
        }
      }
      render(azOff, polOff);
      if (busy) kick();
    }
    function dispose() {
      if (destroyed) return; destroyed = true;
      if (c.raf) { cancelAnimationFrame(c.raf); c.raf = 0; }
      try { ro && ro.disconnect(); } catch (e) { /* ignore */ }
      try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* ignore */ }
    }

    var hint = document.createElement('div');
    hint.className = 'd3-hero-hint'; hint.setAttribute('aria-hidden', 'true');
    hint.textContent = opts.hint || 'Drag to orbit | pinch to zoom';
    fig.appendChild(hint);
    var rbtn = document.createElement('button');
    rbtn.type = 'button'; rbtn.className = 'd3-hero-reset'; rbtn.textContent = 'Reset';
    rbtn.setAttribute('aria-label', 'Reset view');
    fig.appendChild(rbtn);
    rbtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); reset(); });

    var c = fig._orb = { raf: 0, az: S.az, pol: S.pol, zoom: S.zoom, reset: reset, state: S, dispose: dispose, three: true };
    live3d.push({ fig: fig, dispose: dispose });
    var pts = {}, pinch = null, lastX = 0, lastY = 0, lastT = 0, lastTap = 0, tapX = 0, tapY = 0;
    function count() { return Object.keys(pts).length; }
    function pinchState() {
      var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]];
      return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    function fpp() { return 2 * (BASE_DIST / S.zoom) * Math.tan(camera.fov * RAD / 2) / Math.max(1, H); }
    function down(ev) {
      if (ev.target.closest && ev.target.closest('.d3-hero-reset')) return;
      if (ev.cancelable) ev.preventDefault();
      S.panDrag = ev.pointerType === 'mouse' && (ev.button === 1 || ev.button === 2 || ev.shiftKey || ev.ctrlKey);
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      try { fig.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      var now = performance.now();
      S.last = now; S.vaz = 0; S.vpol = 0; S.anim = null; S.sway = 0;
      fig.setAttribute('data-d3-touched', '1');
      if (count() >= 2) {
        S.drag = false;
        var ps = pinchState();
        pinch = { d: ps.d, zoom: S.zoom, x: ps.x, y: ps.y };
        fig.classList.remove('d3-grab');
      } else {
        S.dt = ev.pointerType !== 'mouse' && now - lastTap < 320 && Math.hypot(ev.clientX - tapX, ev.clientY - tapY) < 30;
        S.dn = now; S.sx = ev.clientX; S.sy = ev.clientY;
        S.drag = true; lastX = ev.clientX; lastY = ev.clientY; lastT = now;
        fig.classList.add('d3-grab');
      }
      size(); kick();
    }
    function move(ev) {
      if (!pts[ev.pointerId]) return;
      if (ev.cancelable) ev.preventDefault();
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var now = performance.now();
      if (pinch && count() >= 2) {
        var ps = pinchState(), f = fpp();
        S.px -= (ps.x - pinch.x) * f; S.py += (ps.y - pinch.y) * f;
        pinch.x = ps.x; pinch.y = ps.y;
        S.zoom = pinch.zoom * ps.d / pinch.d;
        S.last = now; render(); return;
      }
      if (!S.drag) return;
      var dx = ev.clientX - lastX, dy = ev.clientY - lastY;
      if (S.panDrag) {
        var g = fpp(); S.px -= dx * g; S.py += dy * g;
        lastX = ev.clientX; lastY = ev.clientY; lastT = now; S.last = now; render(); return;
      }
      var dts = Math.max(1, now - lastT) / 1000, sc = 1 / Math.sqrt(Math.max(1, S.zoom));
      var da = -dx * (2 * Math.PI) / Math.max(320, W * 1.5) * sc;
      var dp = -dy * Math.PI / Math.max(300, H * 0.9) * sc;
      S.az += da; S.pol += dp;
      S.vaz = S.vaz * 0.6 + (da / dts) * 0.4; S.vpol = S.vpol * 0.6 + (dp / dts) * 0.4;
      lastX = ev.clientX; lastY = ev.clientY; lastT = now; S.last = now;
      render();
    }
    function up(ev) {
      if (!pts[ev.pointerId]) return;
      delete pts[ev.pointerId];
      try { fig.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      S.last = performance.now();
      if (pinch) {
        if (count() < 2) pinch = null;
        var k = Object.keys(pts)[0];
        if (k) { S.drag = true; lastX = pts[k].x; lastY = pts[k].y; lastT = S.last; }
        kick(); return;
      }
      S.drag = false; fig.classList.remove('d3-grab');
      if (ev.pointerType !== 'mouse' && Math.hypot(ev.clientX - S.sx, ev.clientY - S.sy) < 10 && S.last - S.dn < 300) {
        if (S.dt) { lastTap = 0; reset(); return; }
        lastTap = S.last; tapX = ev.clientX; tapY = ev.clientY;
      } else lastTap = 0;
      if (heroReduce() || S.last - lastT > 90) { S.vaz = 0; S.vpol = 0; }
      S.vaz = Math.max(-9, Math.min(9, S.vaz)); S.vpol = Math.max(-5, Math.min(5, S.vpol));
      kick();
    }
    fig.addEventListener('pointerdown', down);
    fig.addEventListener('pointermove', move);
    fig.addEventListener('pointerup', up);
    fig.addEventListener('pointercancel', up);
    fig.addEventListener('lostpointercapture', function (ev) { if (ev.target === fig && pts[ev.pointerId]) up(ev); });
    fig.addEventListener('dblclick', function (ev) {
      if (ev.target.closest && ev.target.closest('.d3-hero-reset')) return;
      ev.preventDefault(); reset();
    });
    fig.addEventListener('wheel', function (ev) {
      if (!ev.ctrlKey && S.zoom <= 1.001 && ev.deltaY > 0) return; // let the page scroll when fully zoomed out
      ev.preventDefault();
      var dy = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
      S.zoom = S.zoom * Math.exp(-dy * (ev.ctrlKey ? 0.01 : 0.0022));
      S.last = performance.now(); S.sway = 0; S.anim = null; render(); kick();
    }, { passive: false });
    var ro = null;
    if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(function () { size(); render(); }); ro.observe(fig); }
    size(); render(); kick();
    return fig;
  }

  function bindOrbitCss(fig, opts) {
    if (!fig || fig._orb) return fig;
    var img = fig.querySelector('img'); if (!img) return fig;
    opts = opts || {};
    fig.classList.add('d3-orbit');
    var stage = document.createElement('div');
    stage.className = 'd3-hero-stage';
    img.parentNode.insertBefore(stage, img); stage.appendChild(img);
    hardenFig(fig, img);
    var hint = document.createElement('div');
    hint.className = 'd3-hero-hint'; hint.setAttribute('aria-hidden', 'true');
    hint.textContent = opts.hint || 'Drag to orbit | pinch to zoom';
    fig.appendChild(hint);
    var reset = document.createElement('button');
    reset.type = 'button'; reset.className = 'd3-hero-reset'; reset.textContent = 'Reset';
    reset.setAttribute('aria-label', 'Reset view');
    fig.appendChild(reset);
    var c = fig._orb = { stage: stage, yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0, vy: 0, vp: 0, last: performance.now(), raf: 0, lt: 0, drag: false, pinch: null, swaying: false, base: { yaw: 0, pitch: 0 } };
    reset.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); orbitReset(fig); });
    var pts = {}, lastX = 0, lastY = 0, lastT = 0, lastTap = 0, tapX = 0, tapY = 0;
    function count() { return Object.keys(pts).length; }
    function pinchState() {
      var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]];
      return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    function down(ev) {
      if (ev.button != null && ev.button > 0) return;
      if (ev.target.closest && ev.target.closest('.d3-hero-reset, a, button')) return;
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      try { fig.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      var now = performance.now();
      c.last = now; c.vy = 0; c.vp = 0; c.swaying = false;
      fig.setAttribute('data-d3-touched', '1');
      if (count() >= 2) {
        c.drag = false;
        var ps = pinchState();
        c.pinch = { d: ps.d, zoom: c.zoom, x: ps.x, y: ps.y };
        fig.classList.remove('d3-grab');
      } else {
        c.dt = ev.pointerType !== 'mouse' && now - lastTap < 320 && Math.hypot(ev.clientX - tapX, ev.clientY - tapY) < 30;
        c.dn = now; c.sx = ev.clientX; c.sy = ev.clientY;
        c.drag = true; lastX = ev.clientX; lastY = ev.clientY; lastT = now;
        fig.classList.add('d3-grab');
      }
      orbitKick(fig);
    }
    function move(ev) {
      if (!pts[ev.pointerId]) return;
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var now = performance.now();
      if (c.pinch && count() >= 2) {
        var ps = pinchState();
        c.panX += ps.x - c.pinch.x; c.panY += ps.y - c.pinch.y;
        c.pinch.x = ps.x; c.pinch.y = ps.y;
        c.zoom = c.pinch.zoom * ps.d / c.pinch.d;
        c.last = now; orbitApply(fig); return;
      }
      if (!c.drag) return;
      ev.preventDefault();
      var dx = ev.clientX - lastX, dy = ev.clientY - lastY;
      var dts = Math.max(1, now - lastT) / 1000;
      var s = 1 / Math.sqrt(c.zoom);
      var da = dx * 0.2 * s, de = -dy * 0.14 * s;
      if (c.zoom > 1.02) { c.panX += dx * 0.35; c.panY += dy * 0.35; }
      c.yaw += da; c.pitch += de;
      c.vy = c.vy * 0.6 + (da / dts) * 0.4;
      c.vp = c.vp * 0.6 + (de / dts) * 0.4;
      lastX = ev.clientX; lastY = ev.clientY; lastT = now; c.last = now;
      orbitApply(fig);
    }
    function up(ev) {
      if (!pts[ev.pointerId]) return;
      delete pts[ev.pointerId];
      try { fig.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      c.last = performance.now();
      if (c.pinch) {
        if (count() < 2) c.pinch = null;
        var k = Object.keys(pts)[0];
        if (k) { c.drag = true; lastX = pts[k].x; lastY = pts[k].y; lastT = c.last; }
        orbitKick(fig); return;
      }
      c.drag = false; fig.classList.remove('d3-grab');
      if (ev.pointerType !== 'mouse' && Math.hypot(ev.clientX - c.sx, ev.clientY - c.sy) < 10 && c.last - c.dn < 300) {
        if (c.dt) { lastTap = 0; orbitReset(fig); return; }
        lastTap = c.last; tapX = ev.clientX; tapY = ev.clientY;
      } else lastTap = 0;
      if (heroReduce() || c.last - lastT > 90) { c.vy = 0; c.vp = 0; }
      c.vy = Math.max(-240, Math.min(240, c.vy)); c.vp = Math.max(-160, Math.min(160, c.vp));
      orbitKick(fig);
    }
    fig.addEventListener('pointerdown', down);
    fig.addEventListener('pointermove', move);
    fig.addEventListener('pointerup', up);
    fig.addEventListener('pointercancel', up);
    fig.addEventListener('dblclick', function (ev) {
      if (ev.target.closest && ev.target.closest('.d3-hero-reset')) return;
      ev.preventDefault(); orbitReset(fig);
    });
    fig.addEventListener('wheel', function (ev) {
      if (!ev.ctrlKey && c.zoom <= 1.001 && ev.deltaY > 0) return; // let page scroll at 1x
      ev.preventDefault();
      var dy = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
      c.zoom = Math.max(1, Math.min(ZOOM_MAX, c.zoom * Math.exp(-dy * (ev.ctrlKey ? 0.01 : 0.0022))));
      c.last = performance.now(); c.swaying = false; orbitApply(fig); orbitKick(fig);
    }, { passive: false });
    orbitApply(fig); orbitKick(fig);
    return fig;
  }
  function bindHeroCam() {
    bindFlips(host());
  }

  /* ---------- overlay ---------- */
  function host() {
    var h = $('d3-view');
    if (h) return h;
    h = document.createElement('div'); h.id = 'd3-view'; h.className = 'd3-view'; h.hidden = true;
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Driver 360: ' + FULL);
    document.body.appendChild(h);
    h.addEventListener('click', function (e) {
      if (e.target.closest('[data-d3-close]')) { close(); return; }
      var sw = e.target.closest('[data-d3-who]');
      if (sw) { setWho(sw.getAttribute('data-d3-who')); render(); return; }
    });
    h.addEventListener('submit', function (e) {
      var f = e.target.closest('[data-d3-pin]'); if (!f) return;
      e.preventDefault();
      var v = (f.querySelector('input').value || '').trim(); if (!v) return;
      setPin(v); st.fin = null; st.finErr = ''; loadFin(true); render();
    });
    bindFlips(h);
    return h;
  }
  function render() {
    if (!st.open) return;
    var h = host(), sc = h.querySelector('.d3-scroll'), top = sc ? sc.scrollTop : 0;
    var body;
    if (!st.feed) body = '<p class="d3-fine">' + esc(st.feedErr || 'Loading the ledger...') + '</p>';
    else {
      var s = stats();
      body = secHero(s) + '<nav class="d3-jump">' + [['d3-perf', 'Performance'], ['d3-pay', 'Pay'], ['d3-dot', 'Compliance'], ['d3-safe', 'Safety'], ['d3-cap', 'Capital']].map(function (j) { return '<a href="#' + j[0] + '" data-d3-jump="' + j[0] + '">' + j[1] + '</a>'; }).join('') + '</nav>' +
        secPerf(s) + secPay() + secDot() + secSafety() + secCap() +
        '<p class="d3-fine d3-foot">No contact, license or address details are kept in the app. Pay and capital need the PIN.</p>';
    }
    h.innerHTML = '<div class="d3-bar"><button type="button" class="d3-back" data-d3-close="1" aria-label="Close Driver 360">Back</button><b>Driver 360</b><span>' + FULL + '</span></div><div class="d3-scroll">' + (st.feed ? '' : switcherHtml()) + body + '</div>';
    var ns = h.querySelector('.d3-scroll'); if (ns) ns.scrollTop = top;
    h.querySelectorAll('[data-d3-jump]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); var t = $(a.getAttribute('data-d3-jump')); if (t && ns) ns.scrollTo({ top: t.offsetTop - 56, behavior: 'smooth' }); });
    });
    bindHeroCam();
  }
  var lastFocus = null;
  function open(opts) {
    if (opts && opts.who) setWho(opts.who);
    st.open = true; lastFocus = document.activeElement;
    loadFeed(); loadFin(false);
    var B = window.BlackRamDot; if (B && B.load) B.load();
    var h = host(); h.hidden = false; render();
    document.documentElement.classList.add('d3-noscroll');
    var b = h.querySelector('.d3-back'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }
  }
  function close() {
    if (!st.open) return;
    st.open = false;
    var hf = document.querySelector('#d3-view .d3-hero'); if (hf && hf._orb && hf._orb.raf) { cancelAnimationFrame(hf._orb.raf); hf._orb.raf = 0; }
    var h = $('d3-view'); if (h) { h.hidden = true; h.innerHTML = ''; }
    document.documentElement.classList.remove('d3-noscroll');
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  /* ---------- teaser card next to Our rig ---------- */
  function renderTeaser() {
    var rig = document.querySelector('header.top .rig-card'); if (!rig) return;
    var el = $('d3-teaser');
    if (!el) { el = document.createElement('section'); el.id = 'd3-teaser'; el.className = 'd3-teaser tl-tap'; rig.parentNode.insertBefore(el, rig.nextSibling); }
    var s = st.feed ? stats() : null;
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('data-tl', 'd3open');
    el.setAttribute('aria-label', 'Driver 360. Open');
    el.innerHTML = '<span class="d3-face" style="background-image:url(brand/face-meshach-120.webp?v=179)" aria-hidden="true"></span>' +
      '<span class="d3-tm"><small>Driver 360</small><b>Meshach Riley</b><span>Driver + partner</span></span>' +
      '<span class="d3-ts">' + (s ? '<span><b>' + s.loads + '</b>loads</span><span><b>' + n0(s.loaded) + '</b>loaded mi</span><span><b>' + (s.loads ? Math.round(s.onTime / s.loads * 100) : 0) + '%</b>on time</span>' : '<span><b>--</b>loads</span>') + '</span>' +
      '<span class="d3-tchev" aria-hidden="true"></span>';
  }

  function css() {
    var s = $('d3-css');
    if (!s) { s = document.createElement('style'); s.id = 'd3-css'; }
    else if (s.getAttribute('data-d3-full') === '1') return;
    s.textContent =
      '.d3-teaser{display:flex;align-items:center;gap:10px;margin:8px 0 0;padding:8px 10px;border:1px solid var(--c-line);border-radius:10px;background:var(--c-surface-1);color:var(--c-text-1);text-align:left}' +
      '.d3-face{flex:0 0 52px;width:52px;height:52px;border-radius:50%;overflow:hidden;background-color:#2a1a33;background-size:cover;background-position:50% 50%;background-repeat:no-repeat;background-clip:padding-box;border:2px solid var(--c-gold);box-shadow:0 0 0 2px var(--c-surface-1);padding:0;outline:0}' +
      '.d3-tm{display:flex;flex-direction:column;min-width:0;line-height:1.15}.d3-tm small{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--c-gold)}.d3-tm b{font-size:17px;font-weight:900}.d3-tm span{font-size:11px;color:var(--c-text-3);font-weight:700}' +
      '.d3-ts{display:flex;gap:8px;margin-left:auto}.d3-ts span{display:flex;flex-direction:column;align-items:center;font-size:9.5px;color:var(--c-text-3);font-weight:700;line-height:1.1}.d3-ts b{font-size:14px;color:var(--num-yellow,var(--c-gold,#F2C94C));font-weight:900}' +
      '.d3-tchev{flex:0 0 auto;display:inline-block;width:8px;height:8px;margin:0 4px 0 2px;border-right:2px solid var(--c-text-3);border-bottom:2px solid var(--c-text-3);transform:rotate(-45deg)}' +
      'html.d3-noscroll,html.d3-noscroll body{overflow:hidden}' +
      '.d3-view{position:fixed;inset:0;z-index:2720;background:var(--c-bg);display:flex;flex-direction:column;color:var(--c-text-1)}' +
      '.d3-switch{display:flex;gap:8px;flex-wrap:wrap}.d3-switch button{min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font:inherit;font-size:13px;font-weight:800}.d3-switch button[aria-selected="true"]{border-color:var(--c-gold);background:rgba(242,201,76,.16);color:var(--c-gold)}' +
      '.d3-bar{display:flex;align-items:center;gap:10px;min-height:52px;padding:calc(env(safe-area-inset-top,0px) + 6px) 12px 6px;background:var(--c-surface-1);border-bottom:1px solid var(--c-line)}.d3-bar b{font-size:16px;font-weight:900}.d3-bar span{margin-left:auto;color:var(--c-text-3);font-size:12px;font-weight:800}' +
      '.d3-back{min-height:40px;min-width:64px;border-radius:var(--radius-pill,999px);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-weight:800;font-size:14px}' +
      '.d3-scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 12px calc(env(safe-area-inset-bottom,0px) + var(--bnav-h,64px) + 28px);max-width:560px;width:100%;margin:0 auto;box-sizing:border-box;display:flex;flex-direction:column;gap:12px}' +
      '.d3-scroll>*{flex-shrink:0}' +
      '.d3-hero{position:relative;margin:0;border-radius:14px;overflow:hidden;border:1px solid var(--c-line);aspect-ratio:3/4;background:#2a1a33}.d3-hero img{display:block;width:100%;height:100%;object-fit:cover;object-position:center;border:0;outline:0;box-shadow:none;padding:0;margin:0;background:transparent}.d3-hero{isolation:isolate}.d3-hero figcaption{z-index:2;pointer-events:none}.d3-flip{position:absolute;inset:0;z-index:1;overflow:hidden;border-radius:inherit;perspective:1200px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.d3-flip-inner{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .6s ease;pointer-events:none}.d3-flip.is-back .d3-flip-inner{transform:rotateY(180deg)}.d3-flip-front,.d3-flip-back{position:absolute;inset:0;overflow:hidden;border-radius:inherit;backface-visibility:hidden;-webkit-backface-visibility:hidden;pointer-events:none}.d3-flip-front{display:block;background:#2a1a33;transform:rotateY(0deg)}.d3-flip-front img{display:block;width:100%;height:100%;object-fit:cover;object-position:center;border:0;outline:0;box-shadow:none;padding:0;margin:0;background:transparent;-webkit-user-drag:none;pointer-events:none}.d3-flip-back{transform:rotateY(180deg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:24px 18px;box-sizing:border-box;text-align:center;background:linear-gradient(180deg,#1b1424 0%,#0f0d17 100%);color:#F5F1E6;box-shadow:inset 0 0 0 6px #D4A62A,inset 0 0 0 9px rgba(242,201,76,.35)}.d3-flip-kicker{font-size:28px;font-weight:900;letter-spacing:.08em;line-height:1.05;color:#F5F1E6}.d3-flip-sub{font-size:13px;font-weight:800;letter-spacing:.28em;color:#D4A62A;margin-top:4px}.d3-flip-rule{display:block;width:42%;height:3px;margin:14px auto 16px;background:#D4A62A;border-radius:2px}.d3-flip-name{font-size:22px;font-weight:900;letter-spacing:.04em;color:#F2C94C;line-height:1.15;overflow-wrap:break-word;max-width:90%}.d3-flip-back .d3-flip-role{font-size:12px;font-weight:700;color:#c8c4d6;line-height:1.3;max-width:90%;margin-top:6px}.d3-flip-co{position:absolute;left:18px;right:18px;bottom:22px;font-size:11px;font-weight:800;letter-spacing:.08em;color:#9a96ad}.d3-flip-hint{position:absolute;left:50%;top:14px;transform:translateX(-50%);z-index:1;padding:5px 10px;border-radius:999px;background:rgba(15,13,23,.72);color:#F2C94C;font-size:11px;font-weight:800;letter-spacing:.04em;pointer-events:none;white-space:nowrap}.d3-flip.is-back .d3-flip-hint,.d3-flip[data-flipped] .d3-flip-hint{opacity:0;pointer-events:none}.d3-hero.is-back figcaption{opacity:0;visibility:hidden;pointer-events:none}@media (prefers-reduced-motion:reduce){.d3-flip-inner{transition:none;transform:none!important}.d3-flip-front,.d3-flip-back{backface-visibility:visible;-webkit-backface-visibility:visible;transition:opacity .15s ease}.d3-flip-back{transform:none;opacity:0}.d3-flip.is-back .d3-flip-front{opacity:0}.d3-flip.is-back .d3-flip-back{opacity:1}}.d3-orbit{position:relative;overflow:hidden;perspective:900px;touch-action:none;cursor:grab;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}.d3-orbit.d3-grab{cursor:grabbing}.d3-hero-stage{width:100%;height:100%;transform-style:preserve-3d;transform-origin:50% 46%;will-change:transform}.d3-orbit .d3-hero-stage img{display:block;width:100%;height:100%;object-fit:cover;object-position:center;pointer-events:none;-webkit-user-drag:none;border:0;outline:0;box-shadow:none;padding:0;margin:0;background:transparent}' +
      '.d3-hero img{-webkit-user-drag:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}.d3-orbit{-webkit-touch-callout:none;overscroll-behavior:contain}.d3-orbit3d{background:radial-gradient(120% 90% at 50% 32%,#4a2b57 0,#2a1a33 45%,#120c19 100%)}.d3-orbit3d>img{position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none}.d3-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;pointer-events:none}' +
      '.d3-hero figcaption{position:absolute;left:0;right:0;bottom:0;z-index:2;padding:48px 14px 14px;background:linear-gradient(180deg,rgba(15,13,23,0),rgba(15,13,23,.78) 45%,rgba(15,13,23,.95));display:flex;flex-direction:column;gap:2px;pointer-events:none}' +
      '.d3-hero-hint{white-space:nowrap;position:absolute;left:50%;top:14px;transform:translateX(-50%);z-index:3;padding:5px 10px;border-radius:999px;background:rgba(15,13,23,.72);color:#F2C94C;font-size:11px;font-weight:800;letter-spacing:.04em;pointer-events:none;opacity:0}.d3-orbit:not([data-d3-touched]) .d3-hero-hint{opacity:1}' +
      '.d3-hero-reset{position:absolute;top:10px;left:10px;z-index:3;display:none;min-height:32px;padding:0 10px;border-radius:999px;border:1px solid rgba(242,201,76,.35);background:rgba(15,13,23,.72);color:#F2C94C;font-size:12px;font-weight:800}.d3-orbit[data-d3-adjusted] .d3-hero-reset{display:block}' +
      '.d3-kick{font-family:"Archivo",system-ui,sans-serif;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--c-gold);line-height:1.2}.d3-hero figcaption>b{font-family:var(--font-display,"Archivo Black",sans-serif);font-size:40px;font-weight:400;line-height:.95;letter-spacing:.03em;text-transform:uppercase;font-synthesis:none;overflow-wrap:break-word}.d3-role{font-size:13px;font-weight:700;color:var(--c-text-2)}' +
      '.d3-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.d3-chip{font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(242,201,76,.16);color:var(--c-gold);border:1px solid rgba(242,201,76,.35)}' +
      '.d3-now{padding:12px 40px 12px 14px;border-radius:10px;background:var(--c-surface-1);border:1px solid var(--c-line);font-size:13px;line-height:1.4;color:var(--c-text-2);position:relative;white-space:normal;overflow-wrap:anywhere}.d3-now b{color:var(--c-text-1)}' +
      '.d3-jump{display:flex;flex-wrap:wrap;gap:8px}.d3-jump a{flex:0 0 auto;padding:8px 12px;border-radius:999px;background:var(--c-surface-2);border:1px solid var(--c-line);color:var(--c-text-2);font-size:12px;font-weight:800;text-decoration:none}' +
      '.d3-card{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:12px;min-width:0}' +
      '.d3-ch{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}.d3-ch h3{margin:0;font-size:17px;font-weight:900;overflow-wrap:anywhere}.d3-ch span{font-size:12px;font-weight:800;color:var(--c-text-3);overflow-wrap:anywhere}' +
      '.d3-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.d3-g3{grid-template-columns:repeat(3,minmax(0,1fr))}.d3-g2{grid-template-columns:repeat(2,minmax(0,1fr))}' +
      '.d3-t{position:relative;display:flex;flex-direction:column;gap:4px;padding:12px 28px 12px 12px;border-radius:10px;background:var(--c-surface-2);border:1px solid var(--c-line);min-width:0}' +
      '.d3-t span{font-size:11px;font-weight:800;color:var(--c-text-3);text-transform:uppercase;letter-spacing:.04em;overflow-wrap:anywhere}.d3-t b{font-size:21px;font-weight:900;line-height:1.15;color:var(--num-yellow,var(--c-gold,#F2C94C))}.d3-t small{font-size:11px;font-weight:700;color:var(--c-text-3);line-height:1.3;overflow-wrap:anywhere}' +
      '.d3-g3 .d3-t b{font-size:18px}.d3-t.d3-good b{color:var(--c-take)}.d3-t.d3-bad b{color:#FCA5A5}' +
      '.d3-sub{font-size:12px;font-weight:900;color:var(--c-text-2);text-transform:uppercase;letter-spacing:.06em;margin-top:4px}' +
      '.d3-svg{display:block;width:100%;max-width:720px;height:auto;overflow:visible}.d3-svg-trend{max-width:480px}.d3-leg{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:12px;font-weight:700;color:var(--c-text-3)}.d3-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}' +
      '.d3-trend-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:10px;margin-top:4px}.d3-trend-col{display:flex;flex-direction:column;gap:2px;min-width:0;padding:10px 8px;border-radius:10px;background:var(--c-surface-2);border:1px solid var(--c-line);text-align:center}.d3-trend-col b{font-size:13px;font-weight:800}.d3-trend-g{font-size:15px;font-weight:800;color:var(--c-text-1)}.d3-trend-n{font-size:13px;font-weight:800;color:var(--c-take)}.d3-trend-col small{font-size:11px;font-weight:700;color:var(--c-text-3);line-height:1.3;overflow-wrap:anywhere}' +
      '.d3-mbar{display:flex;flex-direction:column;gap:8px;padding:4px 0}.d3-mtrack{display:flex;height:16px;border-radius:999px;overflow:hidden;background:var(--c-surface-3)}.d3-ml{background:var(--c-accent)}.d3-md{background:var(--c-surface-3);background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.08) 0 4px,transparent 4px 8px)}' +
      '.d3-mlbl{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 16px;font-size:12px;color:var(--c-text-3);font-weight:700}.d3-mlbl b{color:var(--c-text-1)}' +
      '.d3-days{display:grid;grid-template-columns:repeat(auto-fill,minmax(16px,20px));gap:4px;justify-content:start}.d3-days i{aspect-ratio:1;border-radius:3px;background:var(--c-surface-3)}.d3-days i.on{background:var(--c-gold)}' +
      '.d3-call{margin:0;padding:8px 10px;border-radius:10px;font-size:13px;line-height:1.35;border-left:3px solid}.d3-call.d3-ok{background:rgba(52,211,153,.08);border-color:var(--c-take)}.d3-call.d3-warn{background:rgba(251,191,36,.08);border-color:var(--c-maybe)}' +
      '.d3-fine{margin:0;font-size:11.5px;line-height:1.4;color:var(--c-text-3)}.d3-foot{text-align:center;padding:4px 8px}' +
      '.d3-pay{display:flex;flex-direction:column;gap:8px}.d3-prow{display:flex;align-items:center;gap:8px;padding:4px 0}.d3-pm{flex:0 0 32px;font-weight:900;font-size:13px}.d3-ptrack{position:relative;flex:1;height:18px;border-radius:999px;background:var(--c-surface-3);overflow:hidden}' +
      '.d3-ptrack i{position:absolute;left:0;top:0;bottom:0;border-radius:999px}.d3-pc{background:rgba(52,211,153,.3)}.d3-pp{background:var(--c-take)}.d3-pv{display:flex;flex-direction:column;align-items:flex-end;min-width:64px;line-height:1.1}.d3-pv b{font-size:14px}.d3-pv small{font-size:10.5px;color:var(--c-text-3);font-weight:700}' +
      '.d3-stack{display:flex;height:12px;border-radius:999px;overflow:hidden;gap:2px}.d3-stack i{display:block}i.d3-ok,.d3-leg i.d3-ok{background:var(--c-take)}i.d3-unk,.d3-leg i.d3-unk{background:#6d6787}i.d3-bad,.d3-leg i.d3-bad{background:#F87171}' +
      '.d3-list{display:flex;flex-direction:column;gap:8px}.d3-dr{position:relative;display:flex;align-items:flex-start;gap:10px;padding:12px 36px 12px 12px;border-radius:10px;background:var(--c-surface-2);border:1px solid var(--c-line);min-width:0}' +
      '.d3-dot{flex:0 0 10px;height:10px;border-radius:50%;margin-top:5px}.d3-dot.d3-ok{background:var(--c-take)}.d3-dot.d3-warn{background:var(--c-maybe)}.d3-dot.d3-bad{background:#F87171}.d3-dot.d3-unk,.d3-dot.d3-na{background:#6d6787}' +
      '.d3-dn{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}.d3-dn b{font-size:14px;line-height:1.25;overflow-wrap:anywhere}.d3-dn small{display:block;font-size:11px;color:var(--c-text-3);font-weight:700;line-height:1.35;white-space:normal;overflow:visible;overflow-wrap:anywhere}' +
      '.d3-badge{flex:0 0 auto;align-self:center;font-size:10px;font-weight:900;padding:4px 8px;border-radius:999px;white-space:nowrap}.d3-badge.d3-ok{background:#065F46;color:#A7F3D0}.d3-badge.d3-warn{background:#92400E;color:#FDE68A}.d3-badge.d3-bad{background:#9F1239;color:#FECACA}.d3-badge.d3-unk,.d3-badge.d3-na{background:var(--c-surface-3);color:var(--c-text-2)}' +
      '.d3-tl{display:flex;flex-direction:column;gap:8px}.d3-ev{position:relative;display:flex;align-items:flex-start;gap:10px;padding:12px 36px 12px 12px;border-radius:10px;background:var(--c-surface-2);border:1px solid var(--c-line);min-width:0}' +
      '.d3-evd{flex:0 0 38px;font-weight:900;font-size:13px}.d3-evi{flex:0 0 10px;height:10px;border-radius:50%;margin-top:4px}.d3-evi.d3-warn{background:var(--c-maybe)}.d3-evi.d3-unk{background:#6d6787}.d3-evm{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}.d3-evm b{font-size:14px;overflow-wrap:anywhere}.d3-evm small{font-size:12px;color:var(--c-text-3);line-height:1.35;overflow-wrap:anywhere}' +
      '.d3-cbars{display:flex;flex-direction:column;gap:8px;padding:4px 0}.d3-crow{display:grid;grid-template-columns:minmax(96px,128px) minmax(0,1fr) auto;align-items:center;gap:10px;font-size:13px;font-weight:800;color:var(--c-text-2)}.d3-crow span{min-width:0;overflow-wrap:anywhere}.d3-crow b{text-align:right;color:var(--c-text-1);white-space:nowrap}.d3-ctrack{height:12px;border-radius:999px;background:var(--c-surface-3);overflow:hidden}.d3-ctrack i{display:block;height:100%;background:#6d6787;border-radius:999px}.d3-crow.me{color:var(--c-gold)}.d3-crow.me .d3-ctrack i{background:var(--c-gold)}' +
      '.d3-flip:not(.is-back) .d3-flip-back{visibility:hidden}.d3-flip.is-back .d3-flip-front,.d3-hero.is-back figcaption{visibility:hidden}' +
      '.d3-lock{display:flex;flex-direction:column;gap:8px}.d3-lock p{margin:0;font-size:13px;color:var(--c-text-2)}.d3-err{color:#FCA5A5!important;font-weight:800}.d3-pin{display:flex;gap:8px}.d3-pin input{flex:1;min-width:0;min-height:var(--tap);padding:0 12px;border-radius:var(--radius-sm);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-size:16px}.d3-pin .btn{flex:0 0 96px;min-height:var(--tap)}';
    s.setAttribute('data-d3-full', '1');
    if (!s.parentNode) document.head.appendChild(s);
  }

  function init() {
    css();
    var t = T();
    if (t) {
      t.on('d3', drill);
      t.on('d3open', function () { open(); });
      t.on('d3dot', function (id) { var B = window.BlackRamDot; if (!B) return; if (B.ready && !B.ready()) { B.load(); setTimeout(function () { B.openItem(id); }, 600); } else B.openItem(id); });
      t.on('d3acct', function () { openCap(); });
    }
    renderTeaser(); loadFeed();
    document.addEventListener('blackram:tab', function () { if (st.open) close(); });
    document.addEventListener('blackram:dot', function () { if (st.open) render(); });
    document.addEventListener('blackram:financials', function () { var c = finCache(); if (c) { st.fin = c; st.finErr = ''; st.fetchedAt = Date.now(); } if (st.open) render(); });
    document.addEventListener('blackram:feed', function () { st.feed = null; loadFeed(); renderTeaser(); render(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !st.open) return;
      var tl = $('tl-sheet'), dr = $('dr-sheet');
      if (tl && !tl.hidden) return;
      if (dr && !dr.hidden) { var B = window.BlackRamDot; if (B && B.closeSheet) { e.stopPropagation(); B.closeSheet(); } return; }
      close();
    }, true);
    var feedPoll = 0;
    (function wait() { var A = window.BlackRamApp; if (A && A.getFeed && A.getFeed()) { st.feed = A.getFeed(); renderTeaser(); render(); } else if (feedPoll++ < 30) setTimeout(wait, 500); })();
  }
  window.BlackRamDriver = { open: open, close: close, setWho: setWho, refresh: function () { st.feed = null; loadFeed(); loadFin(true); render(); }, bindOrbit: bindOrbit, resetOrbit: orbitReset };
  window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { driver360: window.BlackRamDriver });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

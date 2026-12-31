/* Black Ram Logistics - per-load money waterfall (v275).
   One chart on every delivered load: Gross -> Totni fee -> Fuel + DEF -> each other cost on its own line
   (ELD fees withheld, tolls, scales, lumper, ...) -> Net, plus what was actually paid or "expected, unpaid".
   Shown in: Delivered loads (card thumbnail + full-page detail), Finance load detail sheet (Money coming in),
   and the Today load money sheet.
   Numbers come from loadcosts.js compute()/dueOf() (same net as the Cost breakdown and the load money sheet).
   Gross is public. Every dollar after gross comes from the PIN-gated relay /financials payload (load_costs),
   so without the PIN only the gross bar and a PIN box are shown. Nothing private is stored in the repo.
   Driver pay is not per load (monthly), so it is not in this net. Plain ASCII. */
(function () {
  'use strict';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var st = { busy: false, msg: '', failed: false };
  var openWf = {};

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = Number(v); return v != null && v !== '' && isFinite(n) ? n : null; }
  function r2(n) { return Math.round(n * 100) / 100; }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (n < -0.004 ? '-$' : '$') + a; }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(Math.round(n)).toLocaleString('en-US'); return (n < -0.5 ? '-$' : '$') + a; }
  function md(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length < 3 ? '' : Number(p[1]) + '/' + Number(p[2]); }
  function ascii(s) { return String(s == null ? '' : s).replace(/[\u2012-\u2015\u2212]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x20-\x7E]/g, ''); }
  function getPin() { try { var v = localStorage.getItem(PIN_KEY); return v && v.trim() ? v.trim() : ''; } catch (e) { return ''; } }
  function $(id) { return document.getElementById(id); }
  function A() { return window.BlackRamApp || {}; }
  function LC() { return window.BlackRamLoadCosts || null; }
  function appVer() { return String((($('app-version') || {}).textContent) || '').replace(/^v/, ''); }

  /* ---------- data plumbing ---------- */
  function feedLoad(no) {
    var f = A().getFeed ? A().getFeed() : null, hit = null, key = String(no == null ? '' : no);
    if (!f || !f.months || !key) return null;
    f.months.forEach(function (m) { (m.loads || []).forEach(function (l) { if (!hit && (String(l.load_id || '') === key || String(l.load_no || '') === key)) hit = l; }); });
    return hit;
  }
  function ensureCosts(cb) {
    if (LC()) { LC().ready().then(cb, cb); return; }
    if (!window.BlackRamLoadScript) { cb(); return; }
    window.BlackRamLoadScript('loadcosts.js?v=' + appVer(), function () { if (LC()) LC().ready().then(cb, cb); else cb(); });
  }
  function fetchFin(pin, done) {
    if (st.busy) return;
    st.busy = true; st.msg = ''; st.failed = false;
    fetch(RELAY + '/financials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: pin }), cache: 'no-store' })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (r.ok && j && j.ok && j.data) {
            try { sessionStorage.setItem(FIN_KEY, JSON.stringify(j.data)); } catch (e) { /* ignore */ }
            try { localStorage.setItem(PIN_KEY, pin); } catch (e) { /* ignore */ }
            if (LC() && LC().useFin) LC().useFin(j.data);
          } else if (r.status === 401) { st.failed = true; st.msg = 'Wrong PIN.'; try { localStorage.removeItem(PIN_KEY); } catch (e) { /* ignore */ } }
          else { st.failed = true; st.msg = (j && j.error) || ('Could not load (' + r.status + ')'); }
        });
      })
      .catch(function () { st.failed = true; st.msg = 'Offline. Try again.'; })
      .then(function () { st.busy = false; if (done) done(); refreshAll(); });
  }
  function privOf() { var l = LC(); var f = l && l.readFin ? l.readFin() : null; return f && f.load_costs ? f.load_costs : null; }

  /* ---------- model ---------- */
  function model(l) {
    var lc = LC(), gross = num(l && l.gross) || 0, priv = privOf();
    if (!lc || !priv) return { locked: true, gross: gross, l: l };
    var c = lc.compute(l, priv), d = lc.dueOf(l, priv);
    var id = c.id, rp = priv.pay && priv.pay.loads ? priv.pay.loads[id] : null;
    var steps = [], flags = [];
    var eldEst = !!(c.eld && c.eld.known && c.eld.a > 0.004 && c.eld.est);
    steps.push({ k: 'gross', label: 'Gross rate', sub: 'rate con total, incl. accessorials', a: c.gross });
    steps.push({ k: 'fee', label: 'Totni ' + c.pct + '% fee', sub: 'historical lease-on fee', a: c.fee });
    var fuelEst = !!c.fuel.est, defEst = !!c.def.est, fdSub;
    if (fuelEst && defEst) fdSub = 'no receipts tied to this load: ' + Math.round(c.mi).toLocaleString('en-US') + ' mi at 8 mpg x EIA diesel, DEF $0.034/mi';
    else if (!fuelEst && !defEst) fdSub = c.fuel.n + ' fuel + ' + c.def.n + ' DEF receipt' + (c.fuel.n + c.def.n === 1 ? '' : 's');
    else if (fuelEst) fdSub = 'fuel EST ' + m2(c.fuel.a) + ' + DEF ' + c.def.n + ' receipt' + (c.def.n === 1 ? '' : 's') + ' ' + m2(c.def.a);
    else fdSub = 'fuel ' + c.fuel.n + ' receipt' + (c.fuel.n === 1 ? '' : 's') + ' ' + m2(c.fuel.a) + ' + DEF EST ' + m2(c.def.a);
    steps.push({ k: 'fuel', label: 'Fuel', sub: fdSub, a: r2(c.fuel.a), est: fuelEst, estAll: fuelEst });
    steps.push({ k: 'def', label: 'DEF', sub: defEst ? 'DEF EST, $0.034/mi' : (c.def.n + ' DEF receipt' + (c.def.n === 1 ? '' : 's')), a: r2(c.def.a), est: defEst, estAll: defEst });
    if (c.eld && c.eld.known && c.eld.a > 0.004) {
      var eDate = rp && rp.date ? md(rp.date) : '';
      steps.push({ k: 'eld', label: 'ELD fees', sub: (eDate ? eDate + ' ' : '') + 'withheld from the deposit' + (c.eld.est ? ', amount EST' : ''), a: c.eld.a, est: !!c.eld.est, estAll: !!c.eld.est });
    }
    var items = (c.other && c.other.items ? c.other.items : []).slice().sort(function (a, b) { return String(a.d || '') < String(b.d || '') ? -1 : String(a.d || '') > String(b.d || '') ? 1 : 0; });
    items.forEach(function (r) {
      var cat = r.c && r.c !== 'other' ? ascii(r.c) : 'other';
      steps.push({ k: 'other', cat: cat, label: (md(r.d) ? md(r.d) + ' ' : '') + ascii(r.v || cat), sub: cat + (r.by === 'partner' ? ' | partner paid' : ''), a: r2(r.a) });
    });
    var run = c.gross, i;
    for (i = 1; i < steps.length; i++) { steps[i].from = run; run = r2(run - steps[i].a); steps[i].to = run; }
    steps[0].from = 0; steps[0].to = c.gross;
    if (Math.abs(run - c.net) > 0.011) flags.push('Bars add to ' + m2(run) + ' but the cost breakdown says ' + m2(c.net));
    var paid = d.kind !== 'pend';
    var net = { k: 'net', from: 0, to: run, a: run, est: fuelEst || defEst || eldEst, estAll: fuelEst, paid: paid };
    steps.push(net);
    var diff = r2(c.gross - c.fee - d.expected);
    var pay = { kind: d.kind, paid: paid, deposit: d.expected, title: d.title, sub: d.sub, diff: diff, eld: d.eld || 0 };
    if (paid && Math.abs(diff - (d.eld || 0)) > 0.011) flags.push('Deposit ' + m2(d.expected) + ' is ' + m2(diff) + ' under gross less fee, records list ' + m2(d.eld || 0) + ' ELD');
    var hours = num(l.hours);
    return { locked: false, gross: c.gross, l: l, c: c, d: d, steps: steps, net: run, est: fuelEst || defEst || eldEst, pay: pay, flags: flags,
      perMi: c.loaded > 0 ? run / c.loaded : null, perDay: run / c.days, days: c.days, perHr: hours ? run / hours : null, hours: hours };
  }

  /* ---------- geometry ---------- */
  function domain(m) {
    var lo = 0, hi = m.gross;
    m.steps.forEach(function (s) { lo = Math.min(lo, s.from, s.to); hi = Math.max(hi, s.from, s.to); });
    return { lo: lo, hi: hi, span: (hi - lo) || 1 };
  }

  /* ---------- Boards-style columns (card and detail) ---------- */
  function colLabel(s) {
    if (s.k === 'gross') return 'Rate';
    if (s.k === 'fee') return 'Totni';
    if (s.k === 'fuel') return 'Fuel';
    if (s.k === 'def') return 'DEF';
    if (s.k === 'eld') return 'ELD';
    if (s.k === 'net') return 'Net EST';
    var w = String(s.cat || s.label || 'Cost').replace(/\s+/g, ' ').trim();
    return w.length > 10 ? w.slice(0, 9) + '.' : w;
  }
  function columnsHtml(m) {
    var dm = domain(m), H = 54;
    var cols = m.steps.map(function (s) {
      var a = Math.min(s.from, s.to), b = Math.max(s.from, s.to);
      var bot = (a - dm.lo) / dm.span * H, hh = Math.max((b - a) / dm.span * H, 2);
      var cls = s.k === 'gross' ? 'bwm-r' : s.k === 'net' ? (s.a < 0 ? 'bwm-nn' : 'bwm-n') : 'bwm-d';
      var val = (s.k === 'gross' || s.k === 'net') ? m0(s.a) : ('-' + m0(s.a));
      return '<div class="bwm-c"><div class="bwm-a" style="height:' + (H + 14) + 'px"><i class="bwm-b ' + cls + '" style="bottom:' + bot.toFixed(1) + 'px;height:' + hh.toFixed(1) + 'px"></i>' +
        '<span class="bwm-v" style="bottom:' + (bot + hh + 1).toFixed(1) + 'px">' + esc(val) + '</span></div><small>' + esc(colLabel(s)) + '</small></div>';
    }).join('');
    var aria = m.steps.map(function (s) { return colLabel(s) + ' ' + m0(s.a); }).join(', ');
    return '<div class="bwm" role="img" aria-label="' + esc('Cost waterfall: ' + aria) + '">' + cols + '</div>';
  }
  function billsHtml(m) {
    var BW = window.BlackRamBillWaterfall;
    if (!BW || !BW.pourHtml) return '';
    try { return BW.pourHtml(m.net); } catch (e) { return ''; }
  }
  function boardsWf(m) {
    return '<div class="bwf"><div class="bwf-h"><b>Waterfall</b><span>rate to net</span></div>' + columnsHtml(m) + billsHtml(m) +
      '<span class="bwf-tap">Tap for itemized costs</span></div>';
  }
  function itemsHtml(m) {
    var dm = domain(m);
    return '<div class="lwf-chart" role="list" aria-label="Itemized load costs">' +
      m.steps.map(function (s) { return rowHtml(s, m, dm); }).join('') + '</div>';
  }
  function foldWf(m, key) {
    var opened = !!(key && openWf[key]);
    return '<div class="lwf-fold' + (opened ? ' is-open' : '') + '" data-lwf-fold="' + esc(key || '') + '">' +
      '<div class="lwf-sum" role="button" tabindex="0" data-lwf-toggle aria-expanded="' + (opened ? 'true' : 'false') + '">' + boardsWf(m) + '</div>' +
      '<div class="lwf-chart-wrap"' + (opened ? '' : ' hidden') + '>' + itemsHtml(m) + '</div></div>';
  }

  /* ---------- full chart (detail) ---------- */
  function rowHtml(s, m, dm) {
    var isNet = s.k === 'net', isGross = s.k === 'gross';
    var a = Math.min(s.from, s.to), b = Math.max(s.from, s.to);
    var left = (a - dm.lo) / dm.span * 100, wid = Math.max((b - a) / dm.span * 100, 1.2);
    var val = isGross ? m2(s.a) : isNet ? m2(s.a) : '-' + m2(s.a);
    var inside = wid >= 30, pos;
    /* Hatched EST bars keep the stripes, but the amount sits on a solid chip
       at the right end of the bar so the hatch does not run through the digits. */
    var chip = inside && !!s.estAll;
    if (chip) pos = 'right:' + Math.max(0.8, (100 - (left + wid)) + 1.6).toFixed(2) + '%';
    else if (inside) pos = 'left:' + left.toFixed(2) + '%;width:' + wid.toFixed(2) + '%;text-align:center';
    else if (left + wid <= 62) pos = 'left:' + (left + wid + 1.2).toFixed(2) + '%';
    else pos = 'right:' + (100 - left + 1.2).toFixed(2) + '%';
    var cls = isGross ? 'g' : isNet ? (s.a < 0 ? 'nn' : 'n') : 'd';
    var label = isNet ? (s.paid ? 'Net kept' : 'Net (expected, unpaid)') : s.label;
    var sub = isNet ? (s.est ? 'after costs, some amounts EST' : (s.paid ? 'after all costs on file' : 'after all costs on file, not paid yet')) : (s.sub || '');
    var est = (s.est ? ' <em class="lwf-est">EST</em>' : '');
    var zero = dm.lo < 0 ? '<u class="lwf-z" style="left:' + ((0 - dm.lo) / dm.span * 100).toFixed(2) + '%"></u>' : '';
    return '<div class="lwf-r lwf-' + cls + '"><div class="lwf-l"><b>' + esc(label) + est + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' +
      '<div class="lwf-t">' + zero + '<i class="lwf-b' + (s.estAll ? ' hatch' : '') + '" style="left:' + left.toFixed(2) + '%;width:' + wid.toFixed(2) + '%"></i>' +
      '<span class="lwf-v' + (inside ? ' in' : '') + (chip ? ' chip' : '') + '" style="' + pos + '">' + esc(val) + '</span></div></div>';
  }
  function payHtml(m) {
    var p = m.pay, pill = 'brm-pill-paid', label = 'Paid', figure = p.deposit, sub = p.sub || '';
    if (!p.paid) {
      pill = 'brm-pill-unpaid'; label = 'Not paid';
      sub = 'Expected after ' + m.c.pct + '% fee' + (p.eld > 0.004 ? ', less ELD fees' : '') + '. Fuel, DEF and other costs come out of that.';
    } else if (p.kind === 'eld' || p.kind === 'short') {
      pill = 'brm-pill-paid'; label = 'Paid'; figure = p.deposit;
      if (p.eld > 0.004) sub = 'ELD fee: ' + m2(p.eld) + (sub ? '. ' + sub : '');
    } else {
      sub = 'Gross less ' + m.c.pct + '% fee' + (sub ? '. ' + sub : '');
    }
    return '<div class="brm-total lwf-pay"><span class="brm-pill ' + pill + '">' + esc(label) + '</span><b class="brm-amt">' + esc(m2(figure)) + '</b></div>' +
      (sub ? '<p class="brm-sub">' + esc(ascii(sub)) + '</p>' : '');
  }
  function noteHtml(m) {
    var bits = [];
    bits.push((m.perMi == null ? '-' : m2(m.perMi)) + ' net / loaded mi');
    bits.push(m0(m.perDay) + ' net / day (' + m.days + (m.days === 1 ? ' day' : ' days') + ')');
    if (m.perHr != null) bits.push(m0(m.perHr) + ' / hr (' + (Math.round(m.hours * 10) / 10) + ' h)');
    return '<p class="lwf-note">' + esc(bits.join(' | ')) + '</p>';
  }
  function lockHtml(m) {
    return '<div class="lwf-r lwf-g"><div class="lwf-l"><b>Gross rate</b><small>public</small></div><div class="lwf-t"><i class="lwf-b" style="left:0;width:100%"></i><span class="lwf-v in" style="left:0;width:100%;text-align:center">' + m2(m.gross) + '</span></div></div>' +
      '<div class="lwf-lock"><b>Fee, fuel, costs and net are behind the PIN</b>' +
      '<form class="lwf-pin" autocomplete="off"><input type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN" /><button type="submit" class="lwf-btn">' + (st.busy ? 'Checking...' : 'Unlock') + '</button></form>' +
      (st.msg ? '<p class="lwf-err" role="alert">' + esc(st.msg) + '</p>' : '') + '</div>';
  }
  function fullHtml(m, title) {
    if (m.locked) return '<div class="lwf-h"><b>Waterfall</b></div>' + lockHtml(m);
    var key = '';
    try { key = String((m.l && (m.l.load_no || m.l.load_id)) || ''); } catch (eK) { key = ''; }
    var h = foldWf(m, key);
    void title;
    if (!m.steps.some(function (s) { return s.k === 'other'; })) h += '<p class="lwf-none">No tolls, scales, lumper or repairs tied to this load on file.</p>';
    h += payHtml(m) + noteHtml(m);
    if (m.est) h += '<p class="lwf-fine">EST = no fuel or DEF receipt tied to this load yet (EIA diesel, 8 mpg, $0.034/mi DEF) or the amount is a pro-rata estimate. Driver pay is monthly, not per load.</p>';
    else h += '<p class="lwf-fine">Driver pay is monthly, not per load, so it is not in this net.</p>';
    m.flags.forEach(function (f) { h += '<p class="lwf-err" role="alert">Does not reconcile: ' + esc(f) + '</p>'; });
    return h;
  }

  /* ---------- compact thumbnail (card) ---------- */
  function miniHtml(m) {
    if (m.locked) return '';
    return boardsWf(m);
  }

  /* ---------- mounting ---------- */
  function renderOne(el) {
    var no = el.getAttribute('data-lwf-no'), l = feedLoad(no);
    if (!l) { el.innerHTML = '<div class="lwf-h"><b>Money waterfall</b></div><p class="lwf-none">This load is not in the ledger feed yet.</p>'; return; }
    var m = model(l);
    var keep = el.querySelector('.lwf-pin input'), had = keep && keep.value;
    el.innerHTML = fullHtml(m, el.getAttribute('data-lwf-title'));
    if (had) { var ni = el.querySelector('.lwf-pin input'); if (ni) ni.value = had; }
  }
  function makeWrap(no, title) {
    var el = document.createElement('section');
    el.className = 'lwf'; el.setAttribute('data-lwf-no', no); if (title) el.setAttribute('data-lwf-title', title);
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var sum = e.target.closest && e.target.closest('[data-lwf-toggle]');
      if (!sum || !el.contains(sum)) return;
      var fold = sum.closest('.lwf-fold');
      if (!fold) return;
      var on = !fold.classList.contains('is-open');
      fold.classList.toggle('is-open', on);
      sum.setAttribute('aria-expanded', on ? 'true' : 'false');
      var wrap = fold.querySelector('.lwf-chart-wrap');
      if (wrap) wrap.hidden = !on;
      var key = fold.getAttribute('data-lwf-fold') || '';
      if (key) { if (on) openWf[key] = 1; else delete openWf[key]; }
    });
    el.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = el.querySelector('.lwf-pin input'), v = inp && inp.value.trim();
      if (v && !st.busy) { ensureCosts(function () { fetchFin(v); }); }
    });
    return el;
  }
  function needData(cb) {
    ensureCosts(function () {
      var pin = getPin();
      if (pin && !privOf() && !st.failed) { if (!st.busy) fetchFin(pin); return; }  /* fetchFin ends with refreshAll(), which renders everything */
      cb();
    });
  }
  function galleryLoadNo() {
    var G = window.BlackRamGallery;
    if (!G || !G.parseHash || !G.find) return '';
    var h = G.parseHash(); if (!h) return '';
    var gl = G.find(h.id);
    return gl && gl.load_no ? String(gl.load_no) : '';
  }
  function ensureDetail() {
    var body = $('load-render-body');
    if (!body || !body.firstElementChild) return;
    if (body.querySelector(':scope > .lwf')) return;
    var no = galleryLoadNo(); if (!no) return;
    var el = makeWrap(no, 'Money waterfall');
    var pair = body.querySelector(':scope > .lr-pair');
    var studio = body.querySelector(':scope > .lr-studio');
    var anchor = pair || studio || body.querySelector(':scope > .lr-3dwrap');
    if (pair && pair.nextSibling) body.insertBefore(el, pair.nextSibling);
    else if (anchor) body.insertBefore(el, anchor);
    else body.appendChild(el);
    el.innerHTML = '<div class="lwf-h"><b>Money waterfall</b></div><p class="lwf-none">Loading...</p>';
    needData(function () { renderOne(el); });
  }
  function ensureCards() {
    /* The list is one scannable row per load. The waterfall stays on the open load. */
    return;
    var root = $('gallery-root'), G = window.BlackRamGallery;
    if (!root || !G || !G.find) return;
    var cards = root.querySelectorAll('.gal-card[data-gal]');
    if (!cards.length || !getPin()) return;
    var todo = false;
    Array.prototype.forEach.call(cards, function (card) { if (!card.querySelector('.bwf')) todo = true; });
    if (!todo) return;
    needData(function () {
      Array.prototype.forEach.call(root.querySelectorAll('.gal-card[data-gal]'), function (card) {
        if (card.querySelector('.bwf')) return;
        var gl = G.find(card.getAttribute('data-gal')); if (!gl) return;
        var l = feedLoad(gl.load_no); if (!l) return;
        var m = model(l); if (m.locked) return;
        var pin = card.querySelector('.gal-pin');
        if (pin) {
          var first = pin.querySelector('span');
          if (first) first.textContent = m0(m.net) + ' net' + (m.est ? ' EST' : '') + (m.pay.paid ? '' : ' (unpaid)');
          var spans = pin.querySelectorAll('span');
          if (spans[1]) spans[1].textContent = m.days + (m.days === 1 ? ' day' : ' days') + ' | ' + m0(m.perDay) + '/d';
          pin.insertAdjacentHTML('afterend', miniHtml(m));
        } else {
          var body = card.querySelector('.gal-body'); if (body) body.insertAdjacentHTML('beforeend', miniHtml(m));
        }
      });
    });
  }
  function sheetNo(host) {
    var t = host.querySelector('.tl-h b'); if (!t) return '';
    var s = String(t.textContent || '').trim(), m;
    if ((m = s.match(/^Load (.+) money$/))) return m[1];
    if ((m = s.match(/#(.+)$/))) return m[1].trim();
    return '';
  }
  function ensureSheet(host) {
    if (!host || host.hidden) return;
    var body = host.querySelector('.tl-body'); if (!body || body.querySelector(':scope > .lwf')) return;
    var no = sheetNo(host); if (!no || !feedLoad(no)) return;
    var el = makeWrap(no, 'Money waterfall');
    var hero = body.querySelector(':scope > .tl-hero');
    if (hero && hero.nextSibling) body.insertBefore(el, hero.nextSibling); else if (hero) body.appendChild(el); else body.insertBefore(el, body.firstChild);
    el.innerHTML = '<div class="lwf-h"><b>Money waterfall</b></div><p class="lwf-none">Loading...</p>';
    needData(function () { renderOne(el); });
  }
  function refreshAll() {
    Array.prototype.forEach.call(document.querySelectorAll('.lwf[data-lwf-no]'), renderOne);
    var root = $('gallery-root');
    if (root && privOf()) {
      Array.prototype.forEach.call(root.querySelectorAll('.gal-card .bwf'), function (x) { x.parentNode.removeChild(x); });
      ensureCards();
    }
  }

  /* ---------- observers ---------- */
  var sheetObs = null;
  function watchSheet() {
    var host = $('tl-sheet');
    if (!host || host._lwf) return;
    host._lwf = true;
    sheetObs = new MutationObserver(function () { ensureSheet(host); });
    sheetObs.observe(host, { childList: true });
    ensureSheet(host);
  }
  function init() {
    css();
    var body = $('load-render-body');
    if (body) new MutationObserver(ensureDetail).observe(body, { childList: true });
    var root = $('gallery-root');
    if (root) new MutationObserver(ensureCards).observe(root, { childList: true });
    new MutationObserver(watchSheet).observe(document.body, { childList: true });
    watchSheet(); ensureDetail(); ensureCards();
    document.addEventListener('blackram:data', function () { refreshAll(); ensureCards(); });
    document.addEventListener('blackram:tab', function () { ensureCards(); });
  }

  function css() {
    if ($('lwf-css')) return;
    var s = document.createElement('style'); s.id = 'lwf-css';
    s.textContent =
      '.lwf{margin:12px 16px 4px;padding:14px 12px 12px;border:1px solid var(--c-line-strong,#4a3f72);border-radius:var(--radius-lg,16px);background:var(--c-surface-1,#18152a);box-sizing:border-box;color:var(--c-text-1,#f4f2fa)}' +
      '.lwf:has(> .bwf),.lwf:has(> .lwf-fold){padding:0;border:0;background:transparent}' +
      '.lwf-fold{margin:0;border:0;background:transparent}' +
      '.lwf-sum{cursor:pointer;display:block}' +
      '.lwf-chart-wrap{margin-top:10px}' +
      '.lwf-chart-wrap[hidden]{display:none!important}' +
      '.bwf-tap,.lwf-tap{display:block;margin-top:8px;font-size:11px;font-weight:800;color:var(--c-accent-hi,#c4b5fd)}' +
      '.gal-card .bwf{margin:10px 12px 12px}' +
      '.tl-body>.lwf{margin:10px 0 4px}' +
      '.lwf-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px}.lwf-h b{font-size:15px;font-weight:900;letter-spacing:.01em}' +
      '.lwf-chip{font-size:11px;font-weight:900;padding:3px 9px;border-radius:999px}.lwf-chip.good{background:var(--c-take-bg,rgba(52,211,153,.13));color:var(--c-take,#34D399)}.lwf-chip.warn{background:var(--c-maybe-bg,rgba(251,191,36,.13));color:var(--c-maybe,#FBBF24)}' +
      '.lwf-chart{display:flex;flex-direction:column;gap:9px}' +
      '.lwf-r{display:flex;flex-direction:column;gap:3px;min-width:0}' +
      '.lwf-l{display:flex;flex-direction:column;min-width:0}.lwf-l b{font-size:13px;font-weight:800;line-height:1.25;color:var(--c-text-1,#f4f2fa);overflow-wrap:anywhere}.lwf-l small{font-size:11px;font-weight:600;line-height:1.3;color:var(--c-text-3,#a9a2c2);overflow-wrap:anywhere}' +
      '.lwf-est{font-style:normal;font-size:10px;font-weight:900;padding:1px 6px;border-radius:999px;background:var(--c-maybe-bg,rgba(251,191,36,.13));color:var(--c-maybe,#FBBF24);vertical-align:1px}' +
      '.lwf-t{position:relative;height:26px;border-radius:7px;background:var(--c-surface-2,#1f1b35)}' +
      '.lwf-b{position:absolute;top:3px;bottom:3px;border-radius:5px;background:#F87171;min-width:4px}' +
      '.lwf-g .lwf-b{background:var(--c-take,#34D399)}.lwf-n .lwf-b{background:var(--c-take,#34D399);box-shadow:0 0 0 2px var(--c-accent,#a78bfa)}.lwf-nn .lwf-b{background:#F87171;box-shadow:0 0 0 2px var(--c-accent,#a78bfa)}' +
      '.lwf-b.hatch,.lwf-mb.hatch{background-image:repeating-linear-gradient(135deg,rgba(0,0,0,.34) 0 4px,transparent 4px 8px)}' +
      '.lwf-v{position:absolute;top:0;line-height:26px;font-size:12px;font-weight:900;white-space:nowrap;color:var(--c-text-1,#f4f2fa)}.lwf-v.in{color:#0b0a14;text-shadow:0 0 3px rgba(255,255,255,.35)}' +
      '.lwf-n .lwf-v.in{color:#042b1f}.lwf-nn .lwf-v.in{color:#2a0a0a}' +
      '.lwf-v.chip{z-index:2;top:3px;height:20px;line-height:20px;padding:0 8px;border-radius:5px;background:#f4fff8;color:#04281a;text-shadow:none;font-size:13px;box-shadow:0 0 0 1px rgba(4,40,26,.35)}' +
      '.lwf-nn .lwf-v.chip{background:#fff6f6;color:#3b0a0a;box-shadow:0 0 0 1px rgba(59,10,10,.35)}' +
      '.lwf-z{position:absolute;top:0;bottom:0;width:2px;background:var(--c-text-2,#d2cce4);opacity:.6}' +
      '.lwf-n,.lwf-nn{padding:8px;margin:2px -8px 0;border-radius:var(--radius-md,12px);background:rgba(167,139,250,.10);border:1px solid rgba(167,139,250,.35)}' +
      '.lwf-none,.lwf-fine{margin:8px 0 0;font-size:11px;font-weight:600;line-height:1.4;color:var(--c-text-3,#a9a2c2)}' +
      '.lwf-v{font-family:"Archivo",system-ui,sans-serif;font-variant-numeric:tabular-nums;font-weight:400;letter-spacing:.02em}' +
      '.lwf-note{margin:8px 0 0;font-size:11.5px;font-weight:700;line-height:1.4;color:var(--c-text-3,#a9a2c2)}' +
      '.lwf-err{margin:8px 0 0;font-size:12px;font-weight:800;color:#FCA5A5}' +
      '.lwf-lock{display:flex;flex-direction:column;gap:8px;margin-top:10px;padding:10px;border:1px dashed var(--c-line-strong,#4a3f72);border-radius:var(--radius-md,12px)}.lwf-lock b{font-size:13px;color:var(--c-gold,#F2C94C)}' +
      '.lwf-pin{display:flex;gap:8px}.lwf-pin input{flex:1;min-width:0;min-height:44px;padding:0 12px;border-radius:var(--radius-sm,8px);border:1px solid var(--c-line-strong,#4a3f72);background:var(--c-surface-2,#1f1b35);color:var(--c-text-1,#f4f2fa);font-size:16px}' +
      '.lwf-btn{min-height:44px;min-width:88px;padding:0 16px;border-radius:999px;border:0;background:var(--c-gold,#F2C94C);color:var(--c-gold-ink,#17120a);font:inherit;font-weight:900;cursor:pointer}' +
      '.lwf-mini{display:flex;align-items:flex-end;gap:5px;margin-top:10px;padding-top:2px;flex:none}' +
      '.lwf-mc{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:stretch}.lwf-mc small{margin-top:3px;text-align:center;font-size:9.5px;font-weight:800;color:var(--c-text-3,#a9a2c2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.lwf-ma{position:relative}.lwf-mb{position:absolute;left:6%;right:6%;border-radius:4px;background:#F87171}.lwf-mb.lwf-g{background:var(--c-take,#34D399)}.lwf-mb.lwf-n{background:var(--c-take,#34D399);box-shadow:0 0 0 2px var(--c-accent,#a78bfa)}.lwf-mb.lwf-nn{background:#F87171;box-shadow:0 0 0 2px var(--c-accent,#a78bfa)}' +
      '.lwf-mv{position:absolute;left:-6%;right:-6%;text-align:center;font-size:10px;font-weight:900;line-height:12px;color:var(--c-text-2,#d2cce4);white-space:nowrap}';
    document.head.appendChild(s);
  }
  window.BlackRamLoadWF = { model: model, refresh: refreshAll, html: function (no) { var l = feedLoad(no); return l ? fullHtml(model(l)) : ''; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

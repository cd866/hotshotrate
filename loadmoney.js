/* Black Ram Logistics - current load money (v267).
   On Today the public waterfall is already on the Truck now card. Tapping the
   load scrolls to that waterfall and does not cover it with a sheet.
   open() still builds the PIN sheet for a load that is not on the Today card.
   That sheet does not lock page scrolling. If the breakdown is taller than the
   sheet, the sheet body scrolls. Reuses loadcosts.js compute()/dueOf().
   Dollar figures past the public estimate stay behind the app PIN. Plain ASCII. */
(function () {
  'use strict';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var BE = 2.82;
  var st = { id: '', msg: '', busy: false };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = Number(v); return v != null && v !== '' && isFinite(n) ? n : null; }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (n < -0.004 ? '-$' : '$') + a; }
  function md(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length < 3 ? '' : Number(p[1]) + '/' + Number(p[2]); }
  function ascii(s) { return String(s == null ? '' : s).replace(/[\u2012-\u2015]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[^\x20-\x7E]/g, ''); }
  function city(s) { var t = String(s || '').split(/\s+to\s+/i)[0]; return t.trim(); }
  function getPin() { try { var v = localStorage.getItem(PIN_KEY); return v && v.trim() ? v.trim() : ''; } catch (e) { return ''; } }
  function finCache() { try { var c = sessionStorage.getItem(FIN_KEY); return c ? JSON.parse(c) : null; } catch (e) { return null; } }
  function A() { return window.BlackRamApp || {}; }
  function T() { return window.BlackRamTiles; }

  function findLoad(id) {
    var f = A().getFeed ? A().getFeed() : null, hit = null;
    if (!f || !f.months) return null;
    f.months.forEach(function (m) { (m.loads || []).forEach(function (l) { if (!hit && A().loadId && A().loadId(l) === id) hit = l; }); });
    if (hit && A().withResolvedStatus) hit = A().withResolvedStatus(hit);
    return hit;
  }
  function ensureCosts(cb) {
    if (window.BlackRamLoadCosts) { window.BlackRamLoadCosts.ready().then(cb, cb); return; }
    if (!window.BlackRamLoadScript) { cb(); return; }
    var v = String((document.getElementById('app-version') || {}).textContent || '').replace(/^v/, '');
    window.BlackRamLoadScript('loadcosts.js?v=' + v, function () {
      if (window.BlackRamLoadCosts) window.BlackRamLoadCosts.ready().then(cb, cb); else cb();
    });
  }
  function fetchFin(pin, done) {
    st.busy = true; st.msg = '';
    fetch(RELAY + '/financials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: pin }), cache: 'no-store' })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (r.ok && j && j.ok && j.data) {
            try { sessionStorage.setItem(FIN_KEY, JSON.stringify(j.data)); } catch (e) { /* ignore */ }
            try { localStorage.setItem(PIN_KEY, pin); } catch (e) { /* ignore */ }
            if (window.BlackRamLoadCosts && window.BlackRamLoadCosts.useFin) window.BlackRamLoadCosts.useFin(j.data);
          } else if (r.status === 401) { st.msg = 'Wrong PIN.'; try { localStorage.removeItem(PIN_KEY); } catch (e) { /* ignore */ } }
          else st.msg = (j && j.error) || ('Could not load (' + r.status + ')');
        });
      })
      .catch(function () { st.msg = 'Offline. Try again.'; })
      .then(function () { st.busy = false; done(); });
  }

  /* ---------- body ---------- */
  function line(label, val, sub, cls) {
    return '<div class="lm-r' + (cls ? ' ' + cls : '') + '"><span class="lm-l">' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span><b class="brm-amt">' + val + '</b></div>';
  }
  function tag(t, cls) { return ' <span class="lm-tag ' + (cls || '') + '">' + t + '</span>'; }
  function pinView() {
    return '<div class="lm-lock"><b>PIN needed</b><p>Load money is private. Enter the app PIN to see it.</p>' +
      '<form class="lm-pin" autocomplete="off"><input type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="lm-btn">' + (st.busy ? 'Checking...' : 'Unlock') + '</button></form>' +
      (st.msg ? '<p class="lm-err" role="alert">' + esc(st.msg) + '</p>' : '') + '</div>';
  }
  function moneyView(l, fin) {
    var LC = window.BlackRamLoadCosts;
    if (!LC) return '<p class="lm-fine">Could not load the cost model. Check the connection and try again.</p>';
    var priv = fin && fin.load_costs;
    var c = LC.compute(l, priv), d = LC.dueOf(l, priv);
    var afterFee = c.gross - c.fee;
    var otherItems = (c.other && c.other.items) || [];
    var fuelDef = c.fuel.a + c.def.a;
    var anyEst = c.fuel.est || c.def.est;
    var h = '';
    var rpm = c.perLoaded, below = rpm != null && rpm < BE;
    h += '<div class="lm-hero"><div><span>Net' + (anyEst ? ' EST' : '') + '</span><b class="' + (c.net < 0 ? 'neg' : 'pos') + '">' + m2(c.net) + '</b></div>' +
      '<div><span>Net / day</span><b>' + m2(c.netPerDay) + '</b><small>' + c.days + (c.days === 1 ? ' day' : ' days') + '</small></div></div>';
    h += '<div class="lm-sec">Money</div><div class="lm-rows">';
    h += line('Posted rate', m2(c.gross), l.rate_per_mi ? '' : '');
    h += line('Totni ' + c.pct + '% fee', '-' + m2(c.fee));
    h += line('Net after Totni', m2(afterFee), '', 'lm-sub');
    var fuelSub = c.fuel.est ? ('8 mpg x ' + m2(c.price) + '/gal, ' + Math.round(c.mi) + ' mi') : (c.fuel.n + ' receipt' + (c.fuel.n === 1 ? '' : 's'));
    h += line('Fuel' + (c.fuel.est ? tag('EST', 'est') : tag('ACTUAL', 'act')), '-' + m2(c.fuel.a), fuelSub);
    h += line('DEF' + (c.def.est ? tag('EST', 'est') : tag('ACTUAL', 'act')), '-' + m2(c.def.a), c.def.est ? '$0.034/mi' : (c.def.n + ' receipt' + (c.def.n === 1 ? '' : 's')));
    if (c.eld && c.eld.known && c.eld.a > 0.004) h += line('ELD fees withheld' + (c.eld.est ? tag('EST', 'est') : ''), '-' + m2(c.eld.a));
    if (otherItems.length) {
      otherItems.slice().sort(function (a, b) { return String(a.d || '') < String(b.d || '') ? -1 : 1; }).forEach(function (r) {
        h += line(esc(ascii(r.v || r.c || 'Cost')), '-' + m2(r.a), esc(md(r.d) + (r.c && r.c !== 'other' ? ' | ' + ascii(r.c) : '')));
      });
    } else {
      h += '<p class="lm-fine">No other costs (tolls, scales, parking) on file for this load yet.</p>';
    }
    h += line('Net' + (anyEst ? tag('EST', 'est') : tag('ACTUAL', 'act')), m2(c.net), 'fuel + DEF ' + m2(fuelDef), 'lm-tot');
    h += '</div>';

    function miTxt(n) { if (n == null || !isFinite(n)) return 'n/a'; var r = Math.round(n * 10) / 10; return (Math.abs(r - Math.round(r)) < 0.05 ? Math.round(r) : r).toLocaleString('en-US'); }
    h += '<div class="lm-sec">Miles and days</div><div class="lm-grid">' +
      '<div><b>' + miTxt(c.loaded) + '</b><span>Loaded mi</span>' + (l.miles_estimate || l.loaded_mi_estimate ? '<em>EST</em>' : '') + '</div>' +
      '<div><b>' + (c.deadKnown ? miTxt(c.dead) : 'n/a') + '</b><span>Deadhead mi</span>' + (c.deadKnown ? '<em>EST</em>' : '') + '</div>' +
      '<div><b>' + c.days + '</b><span>Calendar days</span><em>' + esc(md(l.pickup_date || l.date) + ' - ' + md(l.delivery_date)) + '</em></div>' +
      '</div>';

    h += '<div class="lm-sec">Rate vs break-even</div>';
    var pct = rpm == null ? 0 : Math.max(4, Math.min(100, rpm / (BE * 1.3) * 100)), bePct = 100 / 1.3;
    h += '<div class="lm-be ' + (below ? 'bad' : 'good') + '"><div class="lm-be-top"><b>' + (rpm == null ? '-' : m2(rpm)) + '/loaded mi</b><span>' + (rpm == null ? '' : (below ? m2(BE - rpm) + ' below' : m2(rpm - BE) + ' above')) + ' $2.82 break-even</span></div>' +
      '<div class="lm-track" role="img" aria-label="Rate per loaded mile against the 2.82 break-even"><i style="width:' + pct.toFixed(1) + '%"></i><u style="left:' + bePct.toFixed(1) + '%"></u></div></div>';

    h += '<div class="lm-sec">Paid status</div>';
    var pill = 'brm-pill-paid', label = 'Paid', figure = d.expected;
    if (d.kind === 'pend') { pill = 'brm-pill-pend'; label = 'Pending'; }
    else if (d.kind === 'eld') { pill = 'brm-pill-eld'; label = 'Paid - ELD fees'; figure = d.eld || d.expected; }
    else if (d.kind === 'short') { pill = 'brm-pill-short'; label = 'Paid short'; }
    h += '<div class="brm-row"><span class="brm-pill ' + pill + '">' + esc(label) + '</span>' +
      (figure != null ? '<span class="brm-amt">' + esc(m2(figure)) + '</span>' : '') + '</div>' +
      (d.sub ? '<p class="brm-sub">' + esc(d.sub) + '</p>' : '');
    h += '<p class="lm-fine">' + (anyEst ? 'EST = no fuel receipts tied to this load yet; uses the app fuel model (EIA diesel, 8 mpg, $0.034/mi DEF). ' : '') + 'Driver pay is not in per-load net.</p>';
    return h;
  }

  function render() {
    var t = T(); if (!t) return;
    var l = findLoad(st.id);
    if (!l) { t.open({ title: 'Load money', body: '<p class="lm-fine">Load not found in the feed.</p>' }); return; }
    var title = 'Load ' + (l.load_no || '') + ' money';
    var drop = l.drop_place || '';
    var sub = ascii((city(l.pickup_place || l.lane) || '') + (drop ? ' to ' + drop : '') + (l.broker ? ' | ' + l.broker : ''));
    var pin = getPin(), fin = finCache();
    var body;
    if (!pin) body = pinView();
    else if (!fin && st.busy) body = '<p class="lm-fine">Loading load money...</p>';
    else {
      body = moneyView(l, fin);
      if (st.msg) body += '<p class="lm-err" role="alert">' + esc(st.msg) + '</p>';
    }
    t.open({ title: title, sub: sub, body: '<div class="lm">' + body + '</div>', bind: bind, lock: false });
    if (pin && !fin && !st.busy) fetchFin(pin, render);
  }
  function bind(root) {
    var f = root && root.querySelector('.lm-pin');
    if (f) f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = String((f.querySelector('input') || {}).value || '').trim();
      if (!v || st.busy) return;
      fetchFin(v, render); render();
    });
  }
  function open(id) {
    var onToday = document.documentElement.getAttribute('data-tab') === 'today';
    if (onToday && document.getElementById('td-now') && window.BlackRamToday && window.BlackRamToday.revealMoney) {
      window.BlackRamToday.revealMoney();
      return;
    }
    st.id = id || ''; st.msg = '';
    if (!st.id && A().currentRollingLoad) { var c = A().currentRollingLoad(); if (c && A().loadId) st.id = A().loadId(c); }
    ensureCosts(render);
  }

  function css() {
    if (document.getElementById('lm-css')) return;
    var s = document.createElement('style'); s.id = 'lm-css';
    s.textContent =
      '.lm{display:flex;flex-direction:column;gap:10px}' +
      '.lm-hero{display:grid;grid-template-columns:1fr 1fr;gap:10px}.lm-hero>div{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-md);padding:12px}' +
      '.lm-hero span{display:block;font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--c-text-3)}.lm-hero b{display:block;font-size:var(--fs-2xl);font-weight:900;color:var(--c-text-1)}.lm-hero b.pos{color:var(--c-take)}.lm-hero b.neg{color:#FCA5A5}.lm-hero small{font-size:11px;font-weight:700;color:var(--c-text-3)}' +
      '.lm-sec{font-size:var(--fs-xs);font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--c-text-3);margin-top:4px}' +
      '.lm-rows{display:flex;flex-direction:column;border:1px solid var(--c-line);border-radius:var(--radius-md);overflow:hidden}' +
      '.lm-r{display:flex;align-items:center;gap:10px;min-height:44px;padding:8px 12px;border-top:1px solid var(--c-line);font-size:var(--fs-sm);color:var(--c-text-2)}.lm-r:first-child{border-top:0}' +
      '.lm-l{flex:1;min-width:0;font-weight:700}.lm-l small{display:block;font-size:11px;font-weight:600;color:var(--c-text-3)}.lm-r b{white-space:nowrap;font-weight:900;color:var(--c-text-1);font-variant-numeric:tabular-nums}' +
      '.lm-sub{background:var(--c-surface-2)}.lm-tot{background:rgba(167,139,250,.12);font-size:var(--fs-md);border-top:2px solid #a78bfa;margin-top:4px}.lm-tot b{color:#f4f0ff}' +
      '.lm-tag{font-size:10px;font-weight:800;padding:1px 6px;border-radius:var(--radius-pill)}.lm-tag.est{background:var(--c-maybe-bg);color:var(--c-maybe)}.lm-tag.act{background:var(--c-take-bg);color:var(--c-take)}' +
      '.lm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.lm-grid div{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-sm);padding:10px 6px;text-align:center;min-width:0}' +
      '.lm-grid b{display:block;font-size:var(--fs-md);font-weight:900;color:var(--c-text-1)}.lm-grid span{display:block;font-size:11px;font-weight:700;color:var(--c-text-3)}.lm-grid em{display:block;font-size:10px;font-style:normal;color:var(--c-text-3)}' +
      '.lm-be{border:1px solid var(--c-line);border-radius:var(--radius-md);padding:12px;background:var(--c-surface-1)}.lm-be-top{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px}.lm-be-top b{font-size:var(--fs-md);font-weight:900}.lm-be-top span{font-size:12px;font-weight:700;color:var(--c-text-3)}' +
      '.lm-be.bad .lm-be-top b{color:#FCA5A5}.lm-be.good .lm-be-top b{color:var(--c-take)}' +
      '.lm-track{position:relative;height:12px;margin-top:10px;border-radius:99px;background:var(--c-surface-3)}.lm-track i{display:block;height:100%;border-radius:99px;background:var(--c-gold,#F2C94C)}.lm-be.bad .lm-track i{background:#F87171}.lm-be.good .lm-track i{background:var(--c-take)}' +
      '.lm-track u{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--c-text-1);text-decoration:none}' +
      '.lm-paid{border-radius:var(--radius-md);padding:12px;min-height:44px}.lm-paid b{display:block;font-size:var(--fs-md);font-weight:900}.lm-paid small{display:block;font-size:12px;font-weight:600;opacity:.9}' +
      '.lm-paid.good{background:var(--c-take-bg);color:var(--c-take)}.lm-paid.warn{background:var(--c-maybe-bg);color:var(--c-maybe)}.lm-paid.bad{background:rgba(248,113,113,.14);color:#FCA5A5}' +
      '.lm-fine{margin:0;font-size:12px;color:var(--c-text-3);line-height:1.45}' +
      '.lm-lock{display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid var(--c-line-strong);border-radius:var(--radius-md);background:var(--c-surface-1)}.lm-lock b{font-size:var(--fs-md);color:var(--c-gold,#F2C94C)}.lm-lock p{margin:0;font-size:var(--fs-sm);color:var(--c-text-2)}' +
      '.lm-pin{display:flex;gap:8px}.lm-pin input{flex:1;min-width:0;min-height:44px;padding:0 12px;border-radius:var(--radius-sm);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-size:16px}' +
      '.lm-btn{min-height:44px;min-width:88px;padding:0 16px;border-radius:var(--radius-pill);border:0;background:var(--c-gold,#F2C94C);color:var(--c-gold-ink,#1a1204);font:inherit;font-weight:900;cursor:pointer}' +
      '.lm-err{color:#FCA5A5!important;font-weight:700}' +
      '.td-money{cursor:pointer;border-radius:var(--radius-md);-webkit-tap-highlight-color:transparent}.td-money:focus-visible{outline:2px solid var(--c-accent-hi);outline-offset:2px}' +
      '.td-money-btn{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;padding:0 14px;border-radius:var(--radius-md);border:1px solid var(--c-gold,#F2C94C);background:transparent;color:var(--c-gold,#F2C94C);font:inherit;font-size:var(--fs-sm);font-weight:900;cursor:pointer}' +
      '.td-money-btn::after{content:"";width:7px;height:7px;border-top:2px solid currentColor;border-right:2px solid currentColor;transform:rotate(45deg)}';
    document.head.appendChild(s);
  }
  css();
  window.BlackRamLoadMoney = { open: open };
})();

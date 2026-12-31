/* Black Ram Logistics - Scoreboard section (v52).
   Big KPI tiles: actual vs target, green/amber/red status, trend vs last period.
   Targets: Targets tab sliders (localStorage blackram_targets_v1) + targets.js break-even math.
   Actuals: the public ledger feed (data/feed.json via window.BlackRamApp).
   Private bank figures only via the PIN-gated relay /financials (cached Finance session). */
(function () {
  'use strict';
  var TKEY = 'blackram_targets_v1';
  var DEF = { goal: 3000, partners: 3, rpm: 2.75, dead: 25, loadsWk: 3, miLoad: 350, daysMo: 22, fee: 13, maint: 0.15, otherMo: 42, driverMo: 3000 };
  var WEEKS = 52 / 12;
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var FIN_KEY = 'blackram_fin_session_v1';
  var fin = { data: null, tried: false };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null || !isFinite(n)) return '-';
    var r = Math.round(n);
    return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US');
  }
  function pct(n, d) { return (n == null || !isFinite(n)) ? '-' : (n * 100).toFixed(d == null ? 0 : d) + '%'; }
  function pctCoc(n) {
    if (n == null || !isFinite(n)) return '-';
    var p = n * 100;
    var t = (Math.abs(p) >= 10 ? p.toFixed(0) : p.toFixed(1)).replace(/\.0$/, '');
    return t + '%';
  }
  function cocPlan(coc) {
    return (window.BlackRamTargets && window.BlackRamTargets.cocPlan) ? window.BlackRamTargets.cocPlan(coc) : null;
  }
  function cocTrack(val, lo, hi, mark) {
    function x(v) { return Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); }
    var v = val == null || !isFinite(val) ? lo : val;
    var a = x(0), b = x(v);
    var left = Math.min(a, b), w = Math.abs(b - a);
    var cls = v >= 0 ? ' pos' : '';
    var zero = '<em class="zero" style="left:calc(' + a.toFixed(1) + '% - 1px)"></em>';
    var tgt = mark != null ? '<em style="left:calc(' + x(mark).toFixed(1) + '% - 1px)"></em>' : '';
    return '<div class="sb-coc-track" aria-hidden="true"><i class="' + cls.trim() + '" style="left:' + left.toFixed(1) + '%;width:' + Math.max(w, 1.2).toFixed(1) + '%"></i>' + zero + tgt + '</div>';
  }
  function num(n, d) { return (n == null || !isFinite(n)) ? '-' : Number(n).toFixed(d == null ? 0 : d).replace(/\.0+$/, ''); }
  function rpmT(n) { return (n == null || !isFinite(n)) ? '-' : '$' + n.toFixed(2); }
  function tg() {
    var s = {}, out = {};
    try { s = JSON.parse(localStorage.getItem(TKEY) || '{}') || {}; } catch (e) { s = {}; }
    if (s.droppedTruckstop42 && Number(s.otherMo) === 0 && !s.restoredTruckstop42) {
      s.otherMo = 42;
      s.restoredTruckstop42 = 1;
      s.droppedTruckstop42 = 0;
      try { localStorage.setItem(TKEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
    }
    Object.keys(DEF).forEach(function (k) { out[k] = s[k] != null ? Number(s[k]) : DEF[k]; });
    return out;
  }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function parse(s) { var p = s.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])); }
  function addDays(s, n) { var d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function todayCT() {
    var f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' });
    return f.format(new Date());
  }
  function mondayOf(s) { var d = parse(s); var w = (d.getUTCDay() + 6) % 7; return addDays(s, -w); }
  function md(s) { var p = s.split('-'); return Number(p[1]) + '/' + Number(p[2]); }

  function css() {
    if ($('sb-css')) return;
    var s = document.createElement('style');
    s.id = 'sb-css';
    s.textContent = [
      '#scoreboard-root{margin:0 0 18px}',
      '.sb-h{display:block;margin:var(--s-2,16px) 0 var(--s-1h,12px)}',
      '.sb-h h2{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:var(--fs-2xl,28px);letter-spacing:.04em;text-transform:uppercase;color:var(--c-text-1,#f4f2fa);font-weight:400;line-height:1;font-synthesis:none}',
      '.sb-h span{display:block;margin-top:4px;font-size:var(--fs-sm,13px);color:var(--c-text-3,#b9b3cc);line-height:1.4}',
      '.sb-hero{display:grid;grid-template-columns:118px 1fr;gap:14px;align-items:center;background:linear-gradient(135deg,#2a1f4a 0%,var(--c-surface-1,#1a1726) 70%);border:1px solid #4c3d80;border-radius:18px;padding:14px;margin:0 0 12px}',
      '.sb-hero svg{display:block;width:118px;height:118px}',
      '.sb-hero h3{margin:0 0 4px;font-family:"Archivo",system-ui,sans-serif;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--c-text-3,#b9b3cc);line-height:1.2}',
      '.sb-hero .sb-big{font-family:var(--font-display,"Archivo Black",sans-serif);font-size:32px;font-weight:400;letter-spacing:.02em;color:var(--num-yellow,var(--c-gold,#F2C94C));line-height:.95;margin:0 0 4px;font-synthesis:none}',
      '.sb-hero p{margin:0;font-size:13px;color:var(--c-text-3,#b9b3cc);line-height:1.35}',
      '.sb-hero .sb-be2{margin-top:6px;padding-top:6px;border-top:1px solid #4c3d80;color:var(--c-text-2,#d2cce4)}',
      '.sb-calls{background:var(--c-surface-1,#1a1726);border:1px solid var(--c-line,#2e2940);border-left:4px solid var(--c-gold,#F2C94C);border-radius:var(--radius-md,12px);padding:10px 12px;margin:0 0 12px}',
      '.sb-calls p{margin:0 0 6px;font-size:14.5px;line-height:1.35;color:var(--c-text-1,#f2f0f7)}',
      '.sb-calls p:last-child{margin:0}',
      '.sb-calls b{color:var(--gold-hi,#F5D76A)}',
      '.sb-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '.sb-top{margin:0 0 12px}',
      '.sb-t{position:relative;background:var(--c-surface-1,#1a1726);border:1px solid var(--c-line,#2e2940);border-radius:var(--radius-lg,16px);padding:12px 12px 10px;overflow:hidden;min-width:0}',
      '.sb-t::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:#5a5d80}',
      '.sb-t.g::before{background:var(--c-take,#34D399)}.sb-t.a::before{background:var(--c-maybe,#FBBF24)}.sb-t.r::before{background:#F87171}',
      '.sb-t.wide{grid-column:1 / -1}',
      '.sb-l{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11.5px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--c-text-3,#b9b3cc)}',
      '.sb-dot{flex:0 0 auto;font-size:10px;font-weight:800;letter-spacing:.5px;border-radius:999px;padding:2px 7px;background:#3a3550;color:#ddd}',
      '.g .sb-dot{background:var(--good-bg,#065F46);color:var(--good-ink,#A7F3D0)}.a .sb-dot{background:var(--ok-bg,#92400E);color:var(--ok-ink,#FDE68A)}.r .sb-dot{background:var(--bad-bg,#9F1239);color:var(--bad-ink,#FECACA)}',
      '.sb-v{font-size:30px;font-weight:800;color:var(--num-yellow,var(--c-gold,#F2C94C));line-height:1.05;margin:6px 0 2px;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.sb-v small{font-size:14px;color:var(--c-text-3,#b9b3cc);font-weight:700}',
      '.sb-tg{font-size:12.5px;color:var(--c-text-3,#b9b3cc);margin:0 0 6px;line-height:1.3}',
      '.sb-tg b{color:var(--c-text-1,#f2f0f7)}',
      '.sb-bar{position:relative;height:8px;border-radius:99px;background:#2a2440;margin:0 0 6px}',
      '.sb-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:#8b8fb0}',
      '.g .sb-bar i{background:var(--c-take,#34D399)}.a .sb-bar i{background:var(--c-maybe,#FBBF24)}.r .sb-bar i{background:#F87171}',
      '.sb-paid .sb-bar i{background:var(--c-gold,#F2C94C)}',
      '.sb-bar em{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--c-text-1,#f2f0f7);border-radius:2px}',
      '.sb-f{display:flex;justify-content:space-between;align-items:flex-end;gap:6px}',
      '.sb-tr{font-size:12px;font-weight:700;color:var(--c-text-3,#b9b3cc);line-height:1.25}',
      '.sb-tr.up{color:var(--good-ink,#A7F3D0)}.sb-tr.dn{color:var(--bad-ink,#FECACA)}',
      '.sb-f svg{flex:0 0 auto;display:block}',
      '.sb-fine{font-size:12px;color:var(--c-text-3,#b9b3cc);line-height:1.4;margin:10px 2px 0}',
      '.sb-lock{cursor:pointer}',
      '.sb-coc{grid-column:1/-1}',
      '.sb-coc .sb-v{font-size:40px;letter-spacing:-.03em}',
      '.sb-coc-rows{display:flex;flex-direction:column;gap:7px;margin:8px 0 2px}',
      '.sb-coc-row{display:grid;grid-template-columns:92px 1fr 58px;gap:8px;align-items:center;font-size:12px;color:var(--c-text-2,#d2cce4)}',
      '.sb-coc-row b{font-variant-numeric:tabular-nums;text-align:right;color:var(--c-text-1,#f2f0f7)}',
      '.sb-coc-track{position:relative;height:10px;border-radius:99px;background:#2a2440;overflow:hidden}',
      '.sb-coc-track i{position:absolute;top:0;bottom:0;border-radius:99px;background:#F87171}',
      '.sb-coc-track i.pos{background:var(--c-take,#34D399)}',
      '.sb-coc-track em{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--c-text-1,#f2f0f7);border-radius:2px}',
      '.sb-coc-track em.zero{background:#8b8fb0}',
      '.sb-coc-sub{margin:4px 0 0;font-size:12px;color:var(--c-text-3,#b9b3cc);line-height:1.35}'
    ].join('');
    document.head.appendChild(s);
  }

  function mount() {
    var panel = $('panel-kpis');
    if (!panel) return null;
    var root = $('scoreboard-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'scoreboard-root';
      var anchor = $('kpis-root');
      if (anchor && anchor.parentNode === panel) panel.insertBefore(root, anchor);
      else panel.insertBefore(root, panel.firstChild);
    }
    return root;
  }

  // ratio >= 1 green, >= .8 amber, else red. lower=true flips (target/actual).
  function status(actual, target, lower) {
    if (actual == null || target == null || !isFinite(actual) || !isFinite(target)) return '';
    var r;
    if (lower) r = actual <= 0 ? 1 : target / actual; else r = target <= 0 ? 1 : actual / target;
    return r >= 1 ? 'g' : (r >= 0.8 ? 'a' : 'r');
  }
  var SLABEL = { g: 'ON TRACK', a: 'CLOSE', r: 'BEHIND', '': 'NO DATA' };

  function spark(vals, cls) {
    var v = vals.filter(function (x) { return x != null && isFinite(x); });
    if (v.length < 2) return '';
    var w = 64, h = 24, min = Math.min.apply(null, v), max = Math.max.apply(null, v);
    if (max === min) { max += 1; min -= 1; }
    var pts = vals.map(function (x, i) {
      if (x == null || !isFinite(x)) return null;
      return (i * (w - 4) / (vals.length - 1) + 2).toFixed(1) + ',' + (h - 3 - (x - min) / (max - min) * (h - 6)).toFixed(1);
    }).filter(Boolean);
    var col = cls === 'g' ? '#34D399' : cls === 'a' ? '#FBBF24' : cls === 'r' ? '#F87171' : '#a78bfa';
    var last = pts[pts.length - 1].split(',');
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><polyline points="' + pts.join(' ') +
      '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.6" fill="' + col + '"/></svg>';
  }

  function trend(cur, prev, label, fmt, lower) {
    if (prev == null || !isFinite(prev) || cur == null || !isFinite(cur)) return '<span class="sb-tr">' + esc(label ? 'No ' + label + ' data' : '') + '</span>';
    var d = cur - prev;
    var good = lower ? d < 0 : d > 0;
    var cls = Math.abs(d) < 1e-9 ? '' : (good ? 'up' : 'dn');
    var arrow = Math.abs(d) < 1e-9 ? '=' : (d > 0 ? '+' : '-');
    return '<span class="sb-tr ' + cls + '">' + arrow + ' ' + esc(fmt(Math.abs(d))) + ' vs ' + esc(label) + '<br>(' + esc(fmt(prev)) + ')</span>';
  }

  function tile(o) {
    var cls = o.cls != null ? o.cls : status(o.actual, o.paceTarget != null ? o.paceTarget : o.target, o.lower);
    var barMax = o.barMax || (o.lower ? Math.max(o.actual || 0, (o.target || 0) * 1.6, 1) : Math.max(o.target || 0, o.actual || 0, 1e-9));
    var fill = o.actual == null ? 0 : Math.max(0, Math.min(100, (o.actual / barMax) * 100));
    var mark = o.paceTarget != null ? o.paceTarget : o.target;
    var markPct = mark == null ? null : Math.max(0, Math.min(100, mark / barMax * 100));
    return '<article class="sb-t ' + cls + (o.wide ? ' wide' : '') + (o.extraCls ? ' ' + o.extraCls : '') + '"' + (o.attrs || '') + '>' +
      '<div class="sb-l"><span>' + (o.leadHtml || '') + esc(o.label) + '</span><span class="sb-dot">' + esc(o.badge || SLABEL[cls]) + '</span></div>' +
      '<div class="sb-v">' + o.value + '</div>' +
      '<p class="sb-tg">' + o.targetText + '</p>' +
      (o.noBar ? '' : '<div class="sb-bar" aria-hidden="true"><i style="width:' + fill.toFixed(1) + '%"></i>' +
        (markPct != null ? '<em style="left:calc(' + markPct.toFixed(1) + '% - 1px)"></em>' : '') + '</div>') +
      '<div class="sb-f">' + (o.trend || '<span class="sb-tr"></span>') + (o.spark ? o.spark.replace('#a78bfa', cls === 'g' ? '#34D399' : cls === 'a' ? '#FBBF24' : cls === 'r' ? '#F87171' : '#a78bfa').replace('#a78bfa', cls === 'g' ? '#34D399' : cls === 'a' ? '#FBBF24' : cls === 'r' ? '#F87171' : '#a78bfa') : '') + '</div></article>';
  }

  /* v91: tap a tile for the loads or lines behind it (sheet in tiles.js). */
  var sbCtx = null;
  function TA(arg, label) { var T = window.BlackRamTiles; return T ? T.attrs('sb', arg, label + '. Show details') : ''; }
  var TAP = ' tl-tap tl-chev tl-chev-top';
  function drill(arg) {
    var T = window.BlackRamTiles, A = window.BlackRamApp, c = sbCtx;
    if (!T || !A || !c) return;
    function ent(list, pct) { return list.map(function (l) { return { load: l, pct: l._pct != null ? l._pct : pct }; }); }
    var m = { entries: ent(c.loadsM, c.pct), expenses: c.expM, from: c.mStart, to: c.asOf, sub: c.mLabel };
    var map = {
      wk: { title: 'Loads this week', mode: 'loads', entries: ent(c.loadsW, c.pct), expenses: c.expW, from: c.wkStart, to: c.wkEnd, sub: 'Week of ' + md(c.wkStart) },
      mo: { title: 'Loads this month', mode: 'loads' }, gross: { title: 'Gross MTD', mode: 'gross' }, net: { title: 'Net kept MTD', mode: 'net' },
      rpm: { title: 'Avg $/loaded mi', mode: 'rpm' }, dead: { title: 'Deadhead', mode: 'dead' }, idle: { title: 'Idle days', mode: 'idle' }, util: { title: 'Truck utilization', mode: 'util' },
      netday: { title: 'Net / loaded day', mode: 'netday', headline: c.netDayTxt, headSub: c.netDaySub },
      ontime: { title: 'On-time drops', mode: 'ontime', entries: ent(c.withDel, c.pct) }
    };
    if (arg === 'drv') { T.jump('ac-driver', 'acct'); return; }
    if (arg === 'cash') { if (window.BlackRamApp && window.BlackRamApp.openBluevinePanel) window.BlackRamApp.openBluevinePanel(); else T.jump('fin-root', 'fin'); return; }
    if (arg === 'coc') { T.jump('ac-coc', 'acct'); return; }
    if (arg === 'be') {
      var B = window.BlackRamTargets && window.BlackRamTargets.bills ? window.BlackRamTargets.bills() : [];
      if (c.ovl) B = B.map(function (b) { return /truckstop|^Other monthly/i.test(b.label || '') ? Object.assign({}, b, { amount: Math.round((b.amount - c.ovl) * 100) / 100 }) : b; })
        .filter(function (b) { return !/truckstop|^Other monthly/i.test(b.label || '') || b.amount > 0.5; });   // v181: the Truckstop $42 is counted once, as an overhead line
      var tot = B.reduce(function (a, b) { return a + b.amount; }, 0);
      // v112: next due date under each bill (PIN payload), soonest first, red overdue / amber 7 days.
      var BD = window.BlackRamBills;
      if (BD) { B = BD.decorate(B); if (!BD.has()) BD.ensure(function (d) { if (d && document.querySelector('.tl-p[aria-label="Break-even"]')) drill('be'); }); }
      T.open({ title: 'Break-even', sub: esc(c.mLabel), body: T.hero(c.beTxt, 'Net kept ' + money(c.net) + ' vs ' + money(c.fixed) + ' monthly bills', c.net >= c.fixed ? 'good' : 'bad') +
        T.sec('Monthly bills | soonest due first') + T.rows(B.map(function (b) { return { t: esc(b.label), s: b.dueHtml || '', v: money(b.amount), vc: 'neg' }; }).concat([{ t: 'Total bills', v: money(tot || c.fixed), cls: 'tl-tot' }])) +
        T.sec('Net kept so far') + T.rows([{ t: 'Gross - historical Totni fee - fuel - non-fuel costs', s: c.loadsM.length + ' loads', v: money(c.net), vc: c.net < 0 ? 'neg' : 'pos' }, { t: 'Still to cover', v: money(Math.max(0, c.fixed - c.net)), cls: 'tl-tot' }]) +
        '<div><button type="button" class="tl-go" data-bd-go="bills">Bill waterfall: what is due next</button> ' + T.btn('See the loads and costs', 'sb', 'net') + '</div>' + T.fine('Bills come from the Targets tab inputs.' + (c.ovl ? ' The Truckstop $' + Math.round(c.ovl) + ' is counted once, as an overhead line.' : '') + ' Meshach is paid only from profit left after these bills.') });
      return;
    }
    var o = map[arg]; if (!o) return;
    A.openLoadsSheet(Object.assign({}, m, o));
  }

  function sub(month, from, to) {
    // Synthetic month limited to [from, to] so monthFigures can be reused for weeks / same-day comparisons.
    return {
      month: month.month, fee_pct: month.fee_pct, as_of: to,
      loads: (month.loads || []).filter(function (l) { return l.date && l.date >= from && l.date <= to; }),
      expenses: (month.expenses || []).filter(function (e) { return e.date && e.date >= from && e.date <= to; })
    };
  }
  function allSub(months, from, to) {
    var out = { month: from.slice(0, 7), fee_pct: months.length ? months[months.length - 1].fee_pct : 13, as_of: to, loads: [], expenses: [] };
    months.forEach(function (m) { var s = sub(m, from, to); out.loads = out.loads.concat(s.loads); out.expenses = out.expenses.concat(s.expenses); });
    return out;
  }
  function usedDays(loads, from, to) {
    var seen = {};
    loads.forEach(function (l) {
      if (!l.date) return;
      var end = l.delivery_date && l.delivery_date >= l.date ? l.delivery_date : l.date;
      for (var d = l.date; d <= end; d = addDays(d, 1)) if (d >= from && d <= to) seen[d] = true;
    });
    return Object.keys(seen).length;
  }

  function loadFin() {
    try { var c = sessionStorage.getItem(FIN_KEY); if (c) fin.data = JSON.parse(c); } catch (e) { /* ignore */ }
    if (fin.data && fin.data.accounting && fin.data.accounting.coc) return;
    var p = '';
    try { p = (localStorage.getItem('blackram_relay_pin_v1') || '').trim(); } catch (e) { p = ''; }
    if (!p || fin.tried) return;
    fin.tried = true;
    fetch(RELAY + '/financials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p }), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && j.ok && j.data) {
          if (j.refresh) j.data.bv_refresh = j.data.bv_refresh || j.refresh;
          if (j.bv_refresh) j.data.bv_refresh = j.bv_refresh;
          fin.data = j.data;
          try { sessionStorage.setItem(FIN_KEY, JSON.stringify(j.data)); } catch (e) { /* ignore */ }
          try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (e) { /* ignore */ }
          if (visible()) render();
        }
      }).catch(function () { /* offline */ });
  }

  function render() {
    css();
    var root = mount();
    if (!root) return;
    var A = window.BlackRamApp, T = window.BlackRamTargets;
    var feed = A && A.getFeed ? A.getFeed() : null;
    if (!feed || !feed.months || !feed.months.length || !A.monthFigures) {
      root.innerHTML = '<div class="sb-h"><h2>Scoreboard</h2><span>loading the ledger...</span></div>';
      /* v148: if the ledger has not arrived after 10 s, say so and offer a retry instead of loading forever */
      clearTimeout(window.__sbSlow);
      window.__sbSlow = setTimeout(function () {
        var A2 = window.BlackRamApp, f2 = A2 && A2.getFeed ? A2.getFeed() : null;
        var r2 = mount();
        if (f2 && f2.months && f2.months.length) return;
        if (!r2 || r2.querySelector('.err-card')) return;
        r2.innerHTML = '<div class="sb-h"><h2>Scoreboard</h2></div><section class="err-card" role="alert"><b>Could not load</b><p>The ledger did not load. Check the connection.</p><button type="button" class="btn err-retry">Try again</button></section>';
        var b2 = r2.querySelector('.err-retry');
        if (b2) b2.addEventListener('click', function () { if (A2 && A2.refreshFeed) A2.refreshFeed(); render(); });
      }, 10000);
      return;
    }
    var t = tg();
    var M = T && T.model ? T.model() : null;
    var months = feed.months.slice().sort(function (a, b) { return a.month < b.month ? -1 : 1; });
    var cur = months[months.length - 1];
    var prevM = months.length > 1 ? months[months.length - 2] : null;
    var p = cur.month.split('-').map(Number);
    var dim = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
    var asOf = (cur.as_of && cur.as_of.slice(0, 7) === cur.month) ? cur.as_of : cur.month + '-' + String(dim).padStart(2, '0');
    var day = Number(asOf.slice(8, 10));
    var pace = day / dim;
    var mStart = cur.month + '-01';
    var fig = A.monthFigures(cur);
    var loadsM = (cur.loads || []).length;
    var used = usedDays(cur.loads || [], mStart, asOf);
    var idle = day - used;

    // Prior month through the same day (fair comparison).
    var prevFig = null, prevLoads = null, prevUsed = null, prevDay = null, prevAsOf = null;
    if (prevM) {
      var pp = prevM.month.split('-').map(Number);
      var pdim = new Date(Date.UTC(pp[0], pp[1], 0)).getUTCDate();
      prevDay = Math.min(day, pdim);
      prevAsOf = prevM.month + '-' + String(prevDay).padStart(2, '0');
      var ps = sub(prevM, prevM.month + '-01', prevAsOf);
      prevFig = A.monthFigures(ps); prevLoads = ps.loads.length; prevUsed = usedDays(prevM.loads || [], prevM.month + '-01', prevAsOf);
    }
    var prevLbl = prevM ? MON[Number(prevM.month.slice(5)) - 1] + ' 1-' + prevDay : '';

    // Weeks (Mon-Sun), last 6 for sparklines.
    var today = todayCT();
    var ref = today > asOf ? today : asOf;
    var wk0 = mondayOf(ref);
    var weeks = [];
    for (var i = 5; i >= 0; i--) {
      var ws = addDays(wk0, -7 * i), we = addDays(ws, 6);
      var sm = allSub(months, ws, we);
      var f = A.monthFigures(sm);
      var all = f.deadMi == null ? null : f.loadedMi + f.deadMi;
      weeks.push({ start: ws, end: we, loads: sm.loads.length, gross: f.gross, net: f.net, rpm: f.perLoaded, dead: all ? f.deadMi / all : null,
        used: usedDays(sm.loads, ws, we < ref ? we : ref), days: Math.min(7, Math.round((parse(we < ref ? we : ref) - parse(ws)) / 864e5) + 1) });
    }
    var wkNow = weeks[5], wkPrev = weeks[4];
    var wkDays = wkNow.days;
    var col = function (k) { return weeks.map(function (w) { return w[k]; }); };

    var allMi = fig.deadMi == null ? null : fig.loadedMi + fig.deadMi;
    var deadPct = allMi ? fig.deadMi / allMi : null;
    var prevAll = prevFig && prevFig.deadMi != null ? prevFig.loadedMi + prevFig.deadMi : null;
    var prevDead = prevAll ? prevFig.deadMi / prevAll : null;

    var loadsMoT = t.loadsWk * WEEKS;
    var grossT = M ? M.gross : t.loadsWk * WEEKS * t.miLoad * t.rpm;
    var netT = M ? M.loadedMo * M.contrib : null;            // plan net before fixed bills (same basis as the ledger net kept)
    var BBo = window.BlackRamBottom, ovl = BBo && BBo.overlap ? BBo.overlap(cur) : 0;   // v181: Truckstop $42 counts once (already an overhead line)
    var fixed = M ? M.fixed - ovl : null;
    var utilT = Math.min(1, t.daysMo / dim);
    var idleT = day * (1 - utilT);
    var netDay = used > 0 ? fig.net / used : null;
    var netDayT = M ? M.netDayGoal : null;
    var beRatio = fixed ? fig.net / fixed : null;

    // On-time drops: delivered_date on or before the rate-con delivery date.
    var withDel = (cur.loads || []).concat(prevM ? prevM.loads || [] : []).filter(function (l) { return l.delivered_date && l.delivery_date; });
    var onTime = withDel.filter(function (l) { return l.delivered_date <= l.delivery_date; }).length;

    var tiles = [];
    tiles.push(tile({ attrs: TA('wk', 'Loads this week'), extraCls: TAP, label: 'Loads this week', actual: wkNow.loads, target: t.loadsWk, paceTarget: t.loadsWk * wkDays / 7,
      value: wkNow.loads + ' <small>/ ' + num(t.loadsWk, 1) + '</small>',
      targetText: 'Target <b>' + num(t.loadsWk, 1) + '/wk</b> - pace ' + num(t.loadsWk * wkDays / 7, 1) + ' by ' + md(addDays(wkNow.start, wkDays - 1)),
      trend: trend(wkNow.loads, wkPrev.loads, 'last wk', function (x) { return num(x, 0); }), spark: spark(col('loads')) }));
    tiles.push(tile({ attrs: TA('mo', 'Loads this month'), extraCls: TAP, label: 'Loads this month', actual: loadsM, target: loadsMoT, paceTarget: loadsMoT * pace,
      value: loadsM + ' <small>/ ' + num(loadsMoT, 0) + '</small>',
      targetText: 'Pace <b>' + num(loadsMoT * pace, 1) + '</b> by ' + md(asOf) + ' - ' + Math.max(0, Math.ceil(loadsMoT - loadsM)) + ' more for the month',
      trend: trend(loadsM, prevLoads, prevLbl, function (x) { return num(x, 0); }) }));
    tiles.push(tile({ attrs: TA('gross', 'Gross MTD'), extraCls: TAP, label: 'Gross MTD', actual: fig.gross, target: grossT, paceTarget: grossT * pace,
      value: money(fig.gross), targetText: 'Plan <b>' + money(grossT) + '</b> - pace ' + money(grossT * pace) + (M && M.beGross ? ' - BE ' + money(M.beGross) + ', incl. Meshach ' + money(M.beGrossDriver) : ''),
      trend: trend(fig.gross, prevFig && prevFig.gross, prevLbl, money), spark: spark(col('gross')) }));
    tiles.push(tile({ attrs: TA('net', 'Net kept MTD'), extraCls: TAP, label: 'Net kept MTD', actual: fig.net, target: netT, paceTarget: netT != null ? netT * pace : null,
      value: money(fig.net), targetText: 'Plan <b>' + money(netT) + '</b> before bills - pace ' + money(netT != null ? netT * pace : null),
      trend: trend(fig.net, prevFig && prevFig.net, prevLbl, money), spark: spark(col('net')) }));
    // Bills and expenses first; Meshach's $3,000/mo only from actual profit after that (Claudio 11/26 1:24 PM CT).
    // Shortfall is not a debt. Target is the full $3,000, not prorated by days.
    var wage = t.driverMo || 0, billsMo = fixed || 0;
    var afterBills = fig.net - billsMo;                                   // profit after ALL expenses incl. notes (month's full bills)
    var wcov = Math.max(0, Math.min(afterBills, wage));
    var wprev = prevFig ? Math.max(0, Math.min(prevFig.net - billsMo, wage)) : null;
    var D = fin.data && fin.data.accounting && fin.data.accounting.driver;
    var paidMo = null, tgtMo = wage;
    if (D) {
      tgtMo = Number(D.target || D.monthly || wage) || wage;
      var ym = cur.month, sum = 0, havePaid = false;
      if (D.paid && D.paid.length) {
        D.paid.forEach(function (pay) {
          if (String(pay.date || '').slice(0, 7) === ym) { sum += Number(pay.amount) || 0; havePaid = true; }
        });
      }
      if (havePaid) paidMo = sum;
      else if (D.paid_total != null) paidMo = Number(D.paid_total) || 0;
    }
    var paidPrev = null;
    if (D && D.paid && D.paid.length && prevM && prevM.month) {
      var prevSum = 0, prevHave = false;
      D.paid.forEach(function (pay) {
        if (String(pay.date || '').slice(0, 7) === prevM.month) { prevSum += Number(pay.amount) || 0; prevHave = true; }
      });
      if (prevHave) paidPrev = prevSum;
    }
    var drvTile = tile({ attrs: TA('drv', 'Driver pay this month. Opens Accounting'), extraCls: TAP + (paidMo != null ? ' sb-paid' : ''),
      label: paidMo != null ? (MON[p[1] - 1] + ' driver pay paid') : 'Driver pay from profit',
      actual: paidMo != null ? paidMo : wcov, target: tgtMo, paceTarget: tgtMo,
      cls: paidMo != null ? '' : status(wcov, tgtMo),
      badge: paidMo != null ? ((tgtMo ? Math.round(100 * paidMo / tgtMo) : 0) + '%') : undefined,
      value: money(paidMo != null ? paidMo : wcov) + ' <small>of ' + money(tgtMo) + '</small>',
      targetText: paidMo != null
        ? ('Covered from profit ' + money(wcov) + '. An unpaid remainder is not a debt.')
        : ('Covered from profit ' + money(wcov) + ' of ' + money(tgtMo) + '. Unlock to see amount paid. An unpaid remainder is not a debt.'),
      trend: paidMo != null
        ? (paidPrev != null ? trend(paidMo, paidPrev, prevLbl, money) : '<span class="sb-tr"></span>')
        : trend(wcov, wprev, prevLbl, money) });
    tiles.push(tile({ attrs: TA('rpm', 'Avg dollars per loaded mile'), extraCls: TAP, label: 'Avg $/loaded mi', actual: fig.perLoaded, target: t.rpm, barMax: Math.max(t.rpm, fig.perLoaded || 0) * 1.15,
      value: rpmT(fig.perLoaded), targetText: 'Target <b>' + rpmT(t.rpm) + '</b> - ' + num(fig.loadedMi, 0) + ' loaded mi',
      trend: trend(fig.perLoaded, prevFig && prevFig.perLoaded, prevLbl, rpmT), spark: spark(col('rpm')) }));
    tiles.push(tile({ attrs: TA('dead', 'Deadhead'), extraCls: TAP, label: 'Deadhead', actual: deadPct == null ? null : deadPct * 100, target: t.dead, lower: true, barMax: 60,
      value: deadPct == null ? '-' : pct(deadPct), targetText: 'Target <b>' + num(t.dead, 0) + '% or less</b>' + (fig.deadMi != null ? ' - ' + num(fig.deadMi, 0) + ' empty mi' : ''),
      trend: trend(deadPct == null ? null : deadPct * 100, prevDead == null ? null : prevDead * 100, prevLbl, function (x) { return num(x, 0) + ' pts'; }, true),
      spark: spark(col('dead').map(function (x) { return x == null ? null : -x; })) }));
    tiles.push(tile({ attrs: withDel.length ? TA('ontime', 'On-time drops') : '', extraCls: withDel.length ? TAP : '', label: 'On-time drops', actual: withDel.length ? onTime / withDel.length : null, target: 1, barMax: 1,
      cls: withDel.length ? status(onTime / withDel.length, 1) : '',
      value: withDel.length ? onTime + ' <small>of ' + withDel.length + '</small>' : 'No data',
      targetText: withDel.length ? 'Target <b>100%</b> - drop date vs rate con. Pickup times not logged yet.' : 'Delivered dates are not logged yet.',
      trend: '<span class="sb-tr">Loads with a logged delivery date</span>' }));

    // Private: Bluevine cash only from the PIN-gated /financials.
    var finTile;
    if (fin.data && fin.data.account) {
      var fn = fin.data.projection && fin.data.projection.first_negative;
      var low = fin.data.projection && fin.data.projection.low30;
      /* v184: cash = last pull minus payments not yet in it (same math as the runway card); the $42
         Truckstop sits on the AmEx, so it is noted next to the bills, not added to the bottom line. */
      var BWr = window.BlackRamBillWaterfall, rw = null; try { rw = BWr && BWr.runway ? BWr.runway() : null; } catch (e) { rw = null; }
      var estCash = rw && rw.start != null ? rw.start : fin.data.account.available;
      var cashNeed = (fixed || 0) + (ovl || 0);
      var bvLogo = (window.BlackRamApp && window.BlackRamApp.bluevineLogoHtml) ? window.BlackRamApp.bluevineLogoHtml('fin-bv-logo-sm') : '';
      var acc = (window.BlackRamApp && window.BlackRamApp.bankAccuracy) ? window.BlackRamApp.bankAccuracy(fin.data) : null;
      var accHtml = acc
        ? '<span class="sb-tr fin-bv-acc fin-bv-acc-' + acc.tone + '">' + esc(acc.caption) + '</span>'
        : '<span class="sb-tr">PIN-gated</span>';
      if (window.BlackRamApp && window.BlackRamApp.reconnectHtml) accHtml += window.BlackRamApp.reconnectHtml(fin.data, 'fin-bv-reconnect-sm');
      finTile = tile({ attrs: TA('cash', 'Bluevine cash. Open balance and transactions'), extraCls: TAP, label: bvLogo ? 'Cash' : 'Bluevine cash', leadHtml: bvLogo, actual: estCash, target: cashNeed, cls: fn ? 'r' : 'g', noBar: false, barMax: Math.max(cashNeed || 1, estCash || 0),
        value: money(estCash), targetText: 'One month of bills <b>' + money(fixed) + '</b>' + (ovl ? ' + ' + money(ovl) + ' Truckstop on the AmEx = <b>' + money(cashNeed) + '</b> cash' : '') + (fn ? ' - goes negative ' + md(fn.date.slice(0, 10)) : '') + (low ? ' - 30-day low ' + money(low.balance) : ''),
        trend: accHtml });
    } else {
      var bvLogoLock = (window.BlackRamApp && window.BlackRamApp.bluevineLogoHtml) ? window.BlackRamApp.bluevineLogoHtml('fin-bv-logo-sm') : '';
      finTile = '<article class="sb-t sb-lock" id="sb-fin-lock"><div class="sb-l"><span>' + bvLogoLock + (bvLogoLock ? 'Cash' : 'Bluevine cash') + '</span><span class="sb-dot">LOCKED</span></div>' +
        '<div class="sb-v"><small>Enter PIN in Finance</small></div><p class="sb-tg">Bank figures stay behind the app PIN.</p></article>';
    }
    // Cash and driver pay sit in the top glance, not this grid.

    // Cash-on-cash: PIN-gated. After Meshach uses pay actually paid from profit only.
    var coc = fin.data && fin.data.accounting && fin.data.accounting.coc;
    var cocTile;
    if (coc && coc.invested) {
      var plan = cocPlan(coc);
      var s = coc.since_start || {};
      var t30 = coc.trailing_30 || {};
      var after = s.coc_after;
      var target = coc.target || 0.20;
      var vals = [after, t30.coc_after, plan && plan.coc_after].filter(function (x) { return x != null && isFinite(x); });
      var lo = Math.min(0, -0.4);
      var hi = Math.max(0.3, target);
      vals.forEach(function (v) { if (v > -1 && v < 1.5) { lo = Math.min(lo, v); hi = Math.max(hi, v); } });
      if (lo > -0.05) lo = Math.min(-0.05, lo);
      var cls = status(after, target);
      if (after != null && after < 0) cls = 'r';
      var rows = [
        ['Since start', s.coc_after, s.coc_before],
        ['Last 30 days', t30.coc_after, t30.coc_before],
        ['Plan', plan ? plan.coc_after : null, plan ? plan.coc_before : null]
      ].map(function (r) {
        return '<div class="sb-coc-row"><span>' + esc(r[0]) + '</span>' + cocTrack(r[1], lo, hi, target) + '<b>' + pctCoc(r[1]) + '</b></div>';
      }).join('');
      var parts = (coc.partners || []).map(function (p) { return esc(p.name) + ' ' + money(p.amount); }).join(', ');
      var need = coc.needed || {};
      var needLine = (plan && plan.loadsWk != null)
        ? '20% needs <b>' + num(plan.loadsWk, 1) + ' loads/wk</b> at your $/mi, or <b>' + rpmT(plan.minRpm) + '/mi</b> at ' + num(tg().loadsWk, 1) + ' loads/wk.'
        : '20% target is <b>' + money(need.ann_after) + '/yr</b> leftover after Meshach is paid from profit.';
      cocTile = '<article class="sb-t wide sb-coc ' + cls + TAP + '"' + TA('coc', 'Cash on cash. Opens Accounting') + '><div class="sb-l"><span>Cash on cash</span></div>' +
        '<div class="sb-v">' + pctCoc(after) + '</div>' +
        '<details class="rp-fold sb-coc-more"><summary>Breakdown</summary>' +
        '<div class="sb-coc-rows">' + rows + '</div>' +
        '<p class="sb-coc-sub">Target ' + pctCoc(target) + '. Cash invested <b class="num-yellow">' + money(coc.invested) + '</b>' + (coc.back ? '. Cash back <b class="num-yellow">' + money(coc.back.to_date) + '</b>' : '') + (parts ? ' (' + parts + '). ' : '. ') + needLine + '</p></details></article>';
    } else {
      cocTile = '<article class="sb-t wide sb-coc sb-lock" id="sb-coc-lock"><div class="sb-l"><span>Cash on cash</span><span class="sb-dot">LOCKED</span></div>' +
        '<div class="sb-v"><small>Enter PIN in Finance</small></div><p class="sb-tg">Return on cash you put in, vs a 20% target. One PIN unlocks it.</p></article>';
    }
    tiles.unshift(cocTile);

    // Hero: break-even ring.
    var be = beRatio == null ? 0 : Math.max(0, Math.min(1, beRatio));
    var R = 48, C = 2 * Math.PI * R;
    var beCls = beRatio == null ? '' : status(beRatio, pace);
    var ringCol = beCls === 'g' ? '#34D399' : beCls === 'a' ? '#FBBF24' : '#F87171';
    var paceAng = pace * 2 * Math.PI - Math.PI / 2;
    var hero = '<section class="sb-hero' + (fixed ? TAP : '') + '"' + (fixed ? TA('be', 'Break-even') : '') + '><svg viewBox="0 0 118 118" role="img" aria-label="Break-even ' + pct(beRatio) + '">' +
      '<circle cx="59" cy="59" r="' + R + '" fill="none" stroke="#2a2440" stroke-width="12"/>' +
      '<circle cx="59" cy="59" r="' + R + '" fill="none" stroke="' + ringCol + '" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (C * be).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 59 59)"/>' +
      '<line x1="' + (59 + 40 * Math.cos(paceAng)).toFixed(1) + '" y1="' + (59 + 40 * Math.sin(paceAng)).toFixed(1) + '" x2="' + (59 + 56 * Math.cos(paceAng)).toFixed(1) + '" y2="' + (59 + 56 * Math.sin(paceAng)).toFixed(1) + '" stroke="#f2f0f7" stroke-width="2.5"/>' +
      '<text x="59" y="58" text-anchor="middle" font-size="24" font-weight="800" fill="#f2f0f7">' + pct(beRatio) + '</text>' +
      '<text x="59" y="76" text-anchor="middle" font-size="10" fill="#b9b3cc">of bills</text></svg>' +
      '<div><h3>Break-even - ' + esc(MON[p[1] - 1]) + ' ' + day + ' of ' + dim + '</h3>' +
      '<div class="sb-big">' + (beRatio != null && beRatio >= 1 ? 'Past break-even' : money(fixed - fig.net) + ' to go') + '</div>' +
      '<p>Net kept ' + money(fig.net) + ' vs ' + money(fixed) + ' monthly bills. Pace mark ' + pct(pace) + '. ' +
      (M && M.beLoadsWk ? 'Break-even is about ' + num(M.beLoadsWk, 1) + ' loads/wk at your Targets inputs.' : '') + '</p>' +
      (M && M.beGrossDriver != null ? '<p class="sb-be2"><b>Break-even incl. Meshach ' + money(t.driverMo) + ':</b> ' + money(M.beGrossDriver) + '/mo gross, ' + num(M.beLoadsWkDriver, 1) + ' loads/wk. His $3,000 is a target to cover from profit after bills, not a debt. Leftover is split in thirds. ' + money(Math.max(0, fixed + t.driverMo - fig.net)) + ' to go.</p>' : '') + '</div></section>';

    // Callouts: the three biggest gaps, one line each.
    var calls = [];
    var moreLoads = Math.max(0, Math.ceil(loadsMoT - loadsM));
    if (loadsM < loadsMoT * pace) calls.push('Book <b>' + moreLoads + ' more load' + (moreLoads === 1 ? '' : 's') + '</b> to hit ' + num(loadsMoT, 0) + ' this month; you are at ' + loadsM + '.');
    if (idle > idleT) calls.push('Truck sat <b>' + idle + ' of ' + day + ' days</b>; target is ' + num(idleT, 0) + '. Line up the next load before the drop.');
    if (deadPct != null && deadPct * 100 > t.dead) calls.push('Deadhead is <b>' + pct(deadPct) + '</b> vs ' + num(t.dead, 0) + '%. Search from the drop city, not home.');
    if (fig.perLoaded != null && fig.perLoaded < t.rpm) calls.push('Rate is <b>' + rpmT(fig.perLoaded) + '/mi</b> vs ' + rpmT(t.rpm) + '. Counter low offers by $0.25/mi.');
    if (beRatio != null && beRatio < 1) calls.push('<b>' + money(fixed - fig.net) + '</b> of bills still uncovered with ' + (dim - day) + ' days left.');
    if (!calls.length) calls.push('Every KPI is on pace. Keep it rolling.');

    var wkSm = allSub(months, wkNow.start, wkNow.end);
    sbCtx = { pct: cur.fee_pct, loadsM: cur.loads || [], expM: cur.expenses || [], mStart: mStart, asOf: asOf, mLabel: MON[p[1] - 1] + ' 1-' + day,
      loadsW: wkSm.loads, expW: wkSm.expenses, wkStart: wkNow.start, wkEnd: wkNow.end < ref ? wkNow.end : ref, withDel: withDel,
      netDayTxt: money(netDay) + '/day', netDaySub: money(fig.net) + ' net kept / ' + used + ' loaded days | target ' + money(netDayT),
      net: fig.net, fixed: fixed, ovl: ovl, beTxt: (beRatio != null && beRatio >= 1 ? 'Past break-even' : money(fixed - fig.net) + ' to go') };
    root.innerHTML = '<div class="sb-h"><h2>Scoreboard</h2><span>' + esc(MON[p[1] - 1] + ' 1-' + day + '  |  week of ' + md(wk0)) + '</span></div>' +
      '<div class="sb-grid sb-top">' + drvTile + finTile + '</div>' +
      (window.BlackRamBottom ? window.BlackRamBottom.card() : '') +
      (window.BlackRamEcon ? window.BlackRamEcon.card() : hero) + '<section class="sb-calls">' + calls.slice(0, 3).map(function (c) { return '<p>' + c + '</p>'; }).join('') + '</section>' +
      '<div class="sb-grid">' + tiles.join('') + '</div>' +
      ((window.BlackRamDials && window.BlackRamDials.panel) ? window.BlackRamDials.panel('full') : '') +
      '<details class="rp-fold"><summary>How these numbers are counted</summary><p class="sb-fine">Net kept = gross - carrier fee - fuel - non-fuel costs, before truck, trailer and insurance bills. Pace = target x ' + day + '/' + dim + ' of the month. Dialing rates use the call log.</p></details>';
    ['sb-fin-lock', 'sb-coc-lock'].forEach(function (id) {
      var lock = $(id);
      if (lock) lock.addEventListener('click', function () { var b = $('tab-fin'); if (b) b.click(); });
    });
    root.querySelectorAll('.sb-coc-more').forEach(function (d) {
      d.addEventListener('click', function (e) { e.stopPropagation(); });
    });
  }

  function visible() { var p = $('panel-kpis'); return p && !p.hidden; }
  var tmr = null;
  function soon() { if (tmr) clearTimeout(tmr); tmr = setTimeout(function () { if (visible()) { loadFin(); render(); } }, 60); }
  function init() {
    if (window.BlackRamTiles) window.BlackRamTiles.on('sb', drill);
    var p = $('panel-kpis');
    if (!p) return;
    new MutationObserver(soon).observe(p, { attributes: true, attributeFilter: ['hidden'] });
    var k = $('kpis-root');
    if (k) new MutationObserver(soon).observe(k, { childList: true }); // app.js re-rendered KPIs (new feed / month switch)
    new MutationObserver(function () { if (!$('scoreboard-root')) soon(); }).observe(p, { childList: true });
    document.addEventListener('blackram:tab', function (e) { if (e.detail && e.detail.tab === 'kpis') soon(); });
    document.addEventListener('blackram:dials', soon);
    document.addEventListener('blackram:financials', function () {
      try { var c = sessionStorage.getItem(FIN_KEY); if (c) fin.data = JSON.parse(c); } catch (e) { /* ignore */ }
      soon();
    });
    window.addEventListener('storage', function (e) { if (e.key === TKEY) soon(); });
    var tr = $('targets-root');
    if (tr) tr.addEventListener('input', soon);
    soon();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.BlackRamScoreboard = { render: render };
})();

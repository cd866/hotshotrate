/* Black Ram Logistics - Unit economics (v193). One definition of every hotshot KPI, from the ledger.
   Nothing here is invented: miles, gross, fees, fuel and every cost line come from the public ledger;
   the monthly bills come from the Targets bills list; the tire and maintenance reserve is an
   ASSUMPTION (Targets "Tires and maintenance reserve", default $0.15/mi) shown apart from actual cash.
   Definitions (same everywhere):
     RPM loaded        = gross / loaded miles          RPM all-mile = gross / (loaded + empty miles)
     Variable cost     = Totni fee + fuel + DEF + trip costs (parking, scale, travel, maintenance, tolls)
     Fixed (run-rate)  = monthly bills (truck, trailer, insurance) + recurring overhead lines
     One-time          = title and registration, equipment, safety equipment, LLC/legal admin
     Reserve           = tires and maintenance estimate x all miles (assumption, never in actual cash)
     Break-even RPM    = (fixed run-rate + fuel/DEF/trip + reserve) / (loaded mi x (1 - Totni %))
   Meshach's $3,000/mo is a flat amount paid from profit after expenses, never per mile: it is shown
   as its own tier on top of break-even. Plain ASCII. */
(function () {
  'use strict';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var VARC = { fuel: 'fuel', def: 'def', parking: 'trip', scale: 'trip', travel: 'trip', maintenance: 'trip', toll: 'trip', tolls: 'trip', tire: 'trip', tires: 'trip' };
  var ONE = { 'title & registration': 1, 'equipment': 1, 'safety equipment': 1, 'legal/llc admin': 1 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; var r = Math.round(n); return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US'); }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pr(n) { return n == null || !isFinite(n) ? '-' : (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2); }
  function num(n, d) { return n == null || !isFinite(n) ? '-' : Number(n).toLocaleString('en-US', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: 0 }); }
  function A() { return window.BlackRamApp || {}; }
  function TG() { var T = window.BlackRamTargets; return T && T.inputs ? T.inputs() : { maint: 0.15, dead: 25, driverMo: 3000, fee: 13 }; }
  function md(iso) { var p = String(iso).slice(0, 10).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  function key(c) { return String(c || 'other').toLowerCase(); }
  function sum(list) { return list.reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0); }
  function r2(n) { return Math.round(n * 100) / 100; }

  function months() {
    var f = A().getFeed ? A().getFeed() : null;
    return ((f && f.months) || []).slice().sort(function (a, b) { return a.month < b.month ? -1 : 1; });
  }
  function dayCount(m) {
    var p = m.month.split('-').map(Number), dim = new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
    var asOf = m.as_of && m.as_of.slice(0, 7) === m.month ? m.as_of : m.month + '-' + String(dim).padStart(2, '0');
    return { dim: dim, day: Number(asOf.slice(8, 10)), asOf: asOf };
  }
  function usedDays(m, day) {
    var seen = {};
    (m.loads || []).forEach(function (l) {
      if (!l.date) return;
      var a = new Date(l.date + 'T12:00:00'), z = new Date((l.delivery_date && l.delivery_date >= l.date ? l.delivery_date : l.date) + 'T12:00:00');
      for (var d = new Date(a); d <= z; d.setDate(d.getDate() + 1)) {
        var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        if (iso.slice(0, 7) === m.month && Number(iso.slice(8, 10)) <= day) seen[iso] = 1;
      }
    });
    return Object.keys(seen).length;
  }
  /* The monthly bills, one line each, with the Truckstop $42 counted once (it is already a ledger cost). */
  function billLines(m) {
    var T = window.BlackRamTargets, BB = window.BlackRamBottom, ovl = BB && BB.overlap ? BB.overlap(m) : 0;
    var B = T && T.bills ? T.bills() : [];
    return B.map(function (b) { var a = /^Other monthly/i.test(b.label || '') ? b.amount - ovl : b.amount; return { label: b.label, amount: r2(a) }; }).filter(function (b) { return b.amount > 0.5; });
  }

  function model(m) {
    if (!m || !A().monthFigures) return null;
    var fig = A().monthFigures(m), tg = TG(), dc = dayCount(m);
    var loaded = fig.loadedMi, dead = fig.deadMi, deadEst = false;
    if (!(loaded > 0)) return null;
    if (dead == null) { var dp = Math.min(0.9, Math.max(0, Number(tg.dead) / 100)); dead = loaded * dp / (1 - dp); deadEst = true; }
    var total = loaded + dead, feePct = isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : 13, keep = 1 - feePct / 100;
    var g = { fuel: [], def: [], trip: [], rec: [], one: [] };
    (m.expenses || []).forEach(function (x) {
      var k = key(x.category), v = VARC[k];
      if (v) g[v].push(x); else if (ONE[k]) g.one.push(x); else g.rec.push(x);
    });
    var bills = billLines(m), billsTot = sum(bills);
    var S = { fee: fig.fees, fuel: sum(g.fuel), def: sum(g.def), trip: sum(g.trip), bills: billsTot, over: sum(g.rec), one: sum(g.one) };
    var reserveRate = Number(tg.maint) || 0, reserve = reserveRate * total;
    var fixedRR = S.bills + S.over, varExFee = S.fuel + S.def + S.trip;
    var rpmL = fig.gross / loaded, rpmAll = fig.gross / total;
    var contribL = rpmL * keep - (varExFee + reserve) / loaded;
    var beRpm = (fixedRR + varExFee + reserve) / (loaded * keep);
    var drv = Number(tg.driverMo) || 0;
    var beRpmDrv = (fixedRR + drv + varExFee + reserve) / (loaded * keep);
    var BB = window.BlackRamBottom, bm = BB && BB.model ? BB.model(m) : null;
    var bottom = bm ? bm.bottom : (fig.net - billsTot);
    var gap = Math.max(0, -bottom);
    var used = usedDays(m, dc.day), loads = (m.loads || []).length;
    return { m: m, fig: fig, feePct: feePct, keep: keep, loaded: loaded, dead: dead, deadEst: deadEst, total: total, deadPct: dead / total,
      S: S, g: g, bills: bills, reserveRate: reserveRate, reserve: reserve, fixedRR: fixedRR, varExFee: varExFee, drv: drv,
      rpmL: rpmL, rpmAll: rpmAll, contribL: contribL, beRpm: beRpm, beRpmDrv: beRpmDrv,
      needLoaded: contribL > 0 ? fixedRR / contribL : null, needLoadedDrv: contribL > 0 ? (fixedRR + drv) / contribL : null,
      bottom: bottom, gap: gap, gapPerLoaded: gap / (loaded * keep), gapLoaded: contribL > 0 ? gap / contribL : null,
      day: dc.day, dim: dc.dim, asOf: dc.asOf, weeks: dc.day / 7, used: used, idle: dc.day - used, loads: loads,
      cpmVar: (S.fee + varExFee) / total, cpmFixed: fixedRR / total, cpmOne: S.one / total, cpmRes: reserveRate,
      cpmAll: (S.fee + varExFee + fixedRR + S.one) / total };
  }
  function current() {
    var ms = months(), i;
    for (i = ms.length - 1; i >= 0; i--) { var d = model(ms[i]); if (d) return { d: d, prev: i > 0 ? model(ms[i - 1]) : null }; }
    return null;
  }

  /* ---------- charts ---------- */
  var COL = { fee: '#A78BFA', fuel: '#F59E0B', def: '#FBBF24', trip: '#FB923C', bills: '#60A5FA', over: '#38BDF8', one: '#64748B', res: '#94A3B8', earn: '#34D399' };
  function perMileChart(d) {
    var W = 340, bw = W - 8, items = [
      ['Totni ' + num(d.feePct, 0) + '%', d.S.fee / d.total, COL.fee], ['Fuel', d.S.fuel / d.total, COL.fuel], ['DEF', d.S.def / d.total, COL.def], ['Trip costs', d.S.trip / d.total, COL.trip],
      ['Bills', d.S.bills / d.total, COL.bills], ['Overhead', d.S.over / d.total, COL.over], ['One-time', d.S.one / d.total, COL.one]
    ].filter(function (x) { return x[1] > 0.0005; });
    var cost = items.reduce(function (a, x) { return a + x[1]; }, 0), mx = Math.max(d.rpmAll, cost + d.reserveRate) * 1.02;
    function X(v) { return 4 + bw * v / mx; }
    var o = ['<svg class="ec-svg" viewBox="0 0 ' + W + ' 112" role="img" aria-label="Earned per mile against cost per mile">'];
    o.push('<text x="4" y="14" class="ec-t">Earned per mile (all miles)</text><text x="' + (W - 4) + '" y="14" text-anchor="end" class="ec-t ec-b">' + pr(d.rpmAll) + '</text>');
    o.push('<rect x="4" y="20" width="' + (X(d.rpmAll) - 4).toFixed(1) + '" height="22" rx="4" fill="' + COL.earn + '"/>');
    o.push('<text x="4" y="66" class="ec-t">Cost per mile, actual</text><text x="' + (W - 4) + '" y="66" text-anchor="end" class="ec-t ec-b">' + pr(cost) + '</text>');
    var x = 4;
    items.forEach(function (it, i) { var w = Math.max(2, X(it[1]) - 4); o.push('<rect x="' + x.toFixed(1) + '" y="72" width="' + w.toFixed(1) + '" height="22" ' + (i === 0 ? 'rx="4" ' : '') + 'fill="' + it[2] + '"/>'); x += w; });
    var rw = Math.max(2, X(d.reserveRate) - 4);
    o.push('<rect x="' + x.toFixed(1) + '" y="72.5" width="' + rw.toFixed(1) + '" height="21" rx="3" class="ec-res"/>');
    o.push('<text x="' + (W - 4) + '" y="108" text-anchor="end" class="ec-t ec-s">dashed = reserve estimate</text>');
    o.push('</svg>');
    var leg = items.map(function (it) { return '<span><i style="background:' + it[2] + '"></i>' + esc(it[0]) + ' <b>' + pr(it[1]) + '</b></span>'; }).join('') +
      '<span><i class="ec-resd"></i>Reserve (assumption) <b>' + pr(d.reserveRate) + '</b></span>';
    return o.join('') + '<div class="ec-leg">' + leg + '</div>';
  }
  function gaugeChart(d) {
    var W = 340, mx = Math.max(d.beRpmDrv, d.rpmL) * 1.08;
    function X(v) { return 4 + (W - 8) * v / mx; }
    var below = d.rpmL < d.beRpm;
    var o = ['<svg class="ec-svg" viewBox="0 0 ' + W + ' 96" role="img" aria-label="Rate per loaded mile against break-even">'];
    o.push('<rect x="4" y="44" width="' + (W - 8) + '" height="22" rx="4" class="ec-track"/>');
    o.push('<rect x="4" y="44" width="' + Math.max(2, X(d.rpmL) - 4).toFixed(1) + '" height="22" rx="4" fill="' + (below ? '#F87171' : COL.earn) + '"/>');
    o.push('<text x="' + Math.min(Math.max(X(d.rpmL), 30), W - 30).toFixed(1) + '" y="38" text-anchor="middle" class="ec-t ec-b">Now ' + pr(d.rpmL) + '</text>');
    o.push('<line x1="' + X(d.beRpm).toFixed(1) + '" x2="' + X(d.beRpm).toFixed(1) + '" y1="40" y2="72" class="ec-tick"/>');
    o.push('<text x="' + Math.min(X(d.beRpm), W - 60).toFixed(1) + '" y="86" text-anchor="' + (X(d.beRpm) > W - 60 ? 'start' : 'middle') + '" class="ec-t ec-b">Break-even ' + pr(d.beRpm) + '</text>');
    o.push('<line x1="' + X(d.beRpmDrv).toFixed(1) + '" x2="' + X(d.beRpmDrv).toFixed(1) + '" y1="40" y2="72" class="ec-tick ec-tick2"/>');
    o.push('<text x="' + (W - 4) + '" y="18" text-anchor="end" class="ec-t ec-gold">+ Meshach $3k flat ' + pr(d.beRpmDrv) + '</text>');
    o.push('</svg>');
    return o.join('');
  }
  function milesChart(d) {
    if (d.needLoaded == null) return '<p class="ec-call ec-bad">Each loaded mile loses ' + pr(-d.contribL) + ' at this rate and empty share. More miles cannot fix it; the rate has to rise.</p>';
    var W = 340, rows = [['This month', d.loaded, COL.earn], ['Needed (bills + overhead)', d.needLoaded, '#F87171']];
    if (d.needLoadedDrv != null) rows.push(['Needed + Meshach $3k', d.needLoadedDrv, '#FBBF24']);
    var mx = Math.max.apply(null, rows.map(function (r) { return r[1]; })) * 1.02, o = ['<svg class="ec-svg" viewBox="0 0 ' + W + ' ' + (rows.length * 40 + 4) + '" role="img" aria-label="Loaded miles this month against loaded miles needed">'];
    rows.forEach(function (r, i) {
      var y = i * 40 + 4, w = Math.max(2, (W - 8) * r[1] / mx);
      o.push('<text x="4" y="' + (y + 11) + '" class="ec-t">' + esc(r[0]) + '</text><text x="' + (W - 4) + '" y="' + (y + 11) + '" text-anchor="end" class="ec-t ec-b">' + num(r[1]) + ' loaded mi</text>');
      o.push('<rect x="4" y="' + (y + 16) + '" width="' + w.toFixed(1) + '" height="16" rx="4" fill="' + r[2] + '"/>');
    });
    o.push('</svg>');
    return o.join('');
  }
  function kpiTile(label, big, sub, tone) { return '<div class="ec-k' + (tone ? ' ec-k-' + tone : '') + '"><span>' + esc(label) + '</span><b>' + esc(big) + '</b><small>' + esc(sub) + '</small></div>'; }
  function trendPanel(label, a, b, fmt, goodHigh) {
    if (a == null || b == null) return '';
    var mx = Math.max(Math.abs(a), Math.abs(b), 0.0001), better = goodHigh ? b >= a : b <= a;
    function bar(v, cls) { return '<div class="ec-tr-row"><span>' + cls[1] + '</span><i style="width:' + Math.max(3, Math.abs(v) / mx * 100).toFixed(0) + '%" class="' + cls[0] + '"></i><b>' + esc(fmt(v)) + '</b></div>'; }
    return '<div class="ec-tr"><h4>' + esc(label) + '</h4>' + bar(a, ['ec-tr-old', 'prev']) + bar(b, [better ? 'ec-tr-good' : 'ec-tr-bad', 'now']) + '</div>';
  }

  function lineRows(list, withDate) {
    return list.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).map(function (x) {
      return { d: x.date ? md(x.date) : '', t: esc(x.vendor || x.label || 'Cost'), s: esc(x.category || '') + (x.est ? ' | EST' : ''), v: m2(x.amount) };
    });
  }
  /* v195: ONE full itemized list of every cost, in the Economics card, grouped Variable / Fixed bills /
     Overhead / One-time. Nothing else on the Scoreboard or Today re-lists a line; they link here. */
  function groups(m) {
    var d = model(m); if (!d) return null;
    return { fuel: r2(d.S.fuel), trip: r2(d.S.def + d.S.trip), over: r2(d.S.over), one: r2(d.S.one), nonFuel: r2(d.S.def + d.S.trip + d.S.over + d.S.one), lines: (m.expenses || []).length };
  }
  function folds(d) {
    var T = window.BlackRamTiles; if (!T || !T.rows) return '';
    function blk(title, sub, list) {
      if (!list.length) return '';
      var rows = lineRows(list); rows.push({ t: 'Total, ' + list.length + (list.length === 1 ? ' line' : ' lines'), v: m2(sum(list)), cls: 'tl-tot' });
      return T.sec(title + ' | ' + m2(sum(list))) + (sub ? '<p class="ec-fine">' + esc(sub) + '</p>' : '') + T.rows(rows);
    }
    var billRows = d.bills.map(function (b) { return { t: esc(b.label), s: 'monthly bill', v: m2(b.amount) }; });
    billRows.push({ t: 'Total, ' + d.bills.length + ' bills', v: m2(d.S.bills), cls: 'tl-tot' });
    var led = d.S.fuel + d.S.def + d.S.trip + d.S.over + d.S.one, n = (d.m.expenses || []).length;
    var check = T.sec('Check') + T.rows([
      { t: 'Ledger lines', s: n + ' lines: fuel, DEF + trips, overhead, one-time', v: m2(led) },
      { t: 'Monthly bills', s: d.bills.length + ' bills', v: m2(d.S.bills) },
      { t: 'Totni ' + num(d.feePct, 0) + '% fee', s: 'not a ledger line', v: m2(d.S.fee) },
      { t: 'All costs', v: m2(led + d.S.bills + d.S.fee), cls: 'tl-tot' },
      { t: 'Gross less all costs', s: 'the bottom line', v: m2(d.fig.gross - led - d.S.bills - d.S.fee), cls: 'tl-tot' }
    ]);
    return '<details class="bl-how ec-fold" id="ec-list"><summary>Every cost line | ' + n + ' lines + ' + d.bills.length + ' bills</summary>' +
      blk('Variable: fuel', '', d.g.fuel) + blk('Variable: DEF and trip costs', '', d.g.def.concat(d.g.trip)) +
      T.sec('Fixed: monthly bills | ' + m2(d.S.bills)) + T.rows(billRows) +
      blk('Overhead (recurring)', '', d.g.rec) + blk('One-time', '', d.g.one) + check + '</details>' +
      '<details class="bl-how ec-fold"><summary>Reserve (estimate, not spent) | ' + esc(m2(d.reserve)) + '</summary><p class="ec-fine">' + esc(pr(d.reserveRate)) + '/mi x ' + num(d.total) + ' miles for tires and maintenance. An assumption from the Targets tab; it is not in any actual cash figure, the bottom line, or the bank balance.</p></details>';
  }

  function card() {
    var c = current(); if (!c) return '';
    var d = c.d, p = c.prev, mon = MON[Number(d.m.month.slice(5, 7)) - 1], below = d.rpmL < d.beRpm;
    var T = window.BlackRamTiles, be = T ? T.attrs('sb', 'be', 'Bills and break-even. Show details') : '';
    var head = '<div class="ec-head"><span class="ec-kick">Unit economics | ' + esc(mon) + ' | ledger through ' + esc(md(d.asOf)) + '</span>' +
      '<b class="ec-big ' + (below ? 'ec-neg' : 'ec-pos') + '">' + pr(d.rpmL) + ' <small>vs ' + pr(d.beRpm) + ' break-even</small></b>' +
      '<span class="ec-sub">per loaded mile at ' + num(d.deadPct * 100, 0) + '% empty miles' + (d.deadEst ? ' (assumed)' : '') + '</span></div>';
    var call = below
      ? '<p class="ec-call ec-bad">Rate is <b>' + pr(d.beRpm - d.rpmL) + '</b> under break-even. A loaded mile keeps <b>' + pr(d.contribL) + '</b> after the historical Totni fee, fuel, DEF, trips and reserve.</p>'
      : '<p class="ec-call ec-good">Rate is <b>' + pr(d.rpmL - d.beRpm) + '</b> over break-even. A loaded mile keeps <b>' + pr(d.contribL) + '</b> toward fixed costs.</p>';
    var gapCall = d.gap > 0
      ? '<p class="ec-call ec-bad">This month needs <b>' + m0(d.gap) + '</b> more to break even: <b>+' + pr(d.gapPerLoaded) + '</b> per loaded mi' + (d.gapLoaded != null ? ' or <b>' + num(d.gapLoaded) + '</b> more loaded mi at today\'s margin' : '') + '.</p>'
      : '<p class="ec-call ec-good">Past break-even by <b>' + m0(-d.bottom) + '</b> this month.</p>';
    var tiles = '<div class="ec-ks">' +
      kpiTile('Empty miles', num(d.deadPct * 100, 1) + '%', num(d.dead) + ' empty of ' + num(d.total) + ' mi' + (d.deadEst ? ' (assumed)' : ''), d.deadPct > 0.25 ? 'bad' : '') +
      kpiTile('Loaded mi / week', num(d.loaded / d.weeks), num(d.loaded) + ' mi in ' + d.day + ' days') +
      kpiTile('Revenue / truck-day', m0(d.fig.gross / d.day), m0(d.used ? d.fig.gross / d.used : 0) + ' per loaded day') +
      kpiTile('Days used', d.used + ' of ' + d.day, d.idle + ' idle', d.idle > d.used ? 'bad' : '') +
      kpiTile('Net kept / load', m0(d.fig.net / d.loads), d.loads + ' loads, before bills', d.fig.net < 0 ? 'bad' : '') +
      kpiTile('Bottom line / day', m0(d.bottom / d.day), 'after bills and all costs', d.bottom < 0 ? 'bad' : '') + '</div>';
    var trend = '';
    if (p) {
      trend = '<h3 class="ec-h3">' + esc(MON[Number(p.m.month.slice(5, 7)) - 1]) + ' to ' + esc(mon) + '</h3><div class="ec-trs">' +
        trendPanel('Rate per loaded mi', p.rpmL, d.rpmL, pr, true) + trendPanel('Empty miles', p.deadPct * 100, d.deadPct * 100, function (v) { return num(v, 0) + '%'; }, false) +
        trendPanel('Variable cost per mi', p.cpmVar, d.cpmVar, pr, false) + trendPanel('Loaded mi per week', p.loaded / p.weeks, d.loaded / d.weeks, function (v) { return num(v); }, true) + '</div>';
    }
    return '<section class="ec-card" id="ec-card" aria-label="Unit economics">' + head + call +
      '<h3 class="ec-h3">Per mile: earned vs cost</h3>' + perMileChart(d) +
      '<p class="ec-fine">Fixed run-rate ' + esc(m0(d.fixedRR)) + '/mo = bills ' + esc(m0(d.S.bills)) + ' + overhead ' + esc(m0(d.S.over)) + ' (' + pr(d.cpmFixed) + '/mi). One-time ' + esc(m0(d.S.one)) + ' is shown apart. Meshach $3,000/mo is flat from profit: +' + pr(d.drv / d.total) + '/mi if counted.</p>' +
      '<h3 class="ec-h3">Rate per loaded mile vs break-even</h3>' + gaugeChart(d) +
      '<h3 class="ec-h3">Loaded miles per month to cover fixed costs</h3>' + milesChart(d) + gapCall + tiles + trend +
      '<div class="ec-btns"><button type="button" class="tl-go" ' + be + '>Bills and break-even sheet</button></div>' + folds(d) +
      '<p class="ec-fine">All figures are ledger actuals through ' + esc(md(d.asOf)) + '. Break-even uses this month\'s empty-mile share and cost per mile. The reserve is an assumption (Targets tab) and is not an expense.</p></section>';
  }

  /* ---------- per-load tie-in: RPM against break-even, and what it adds toward fixed costs ---------- */
  function bench() { var c = current(); return c ? { beRpm: c.d.beRpm, beRpmDrv: c.d.beRpmDrv, fixedRR: c.d.fixedRR, reserveRate: c.d.reserveRate, mon: MON[Number(c.d.m.month.slice(5, 7)) - 1] } : null; }
  /* o: { rpm: gross per loaded mile, net: net EST (after fee, fuel, DEF), totalMi } */
  function loadRef(o) {
    var b = bench(); if (!b || !o || !isFinite(o.rpm) || !isFinite(o.net)) return null;
    var res = b.reserveRate * (Number(o.totalMi) || 0), contrib = o.net - res;
    return { rpm: o.rpm, be: b.beRpm, below: o.rpm < b.beRpm, contrib: contrib, pctFixed: b.fixedRR > 0 ? contrib / b.fixedRR * 100 : null, fixedRR: b.fixedRR, reserve: res, mon: b.mon };
  }
  function loadChips(o) {
    var r = loadRef(o); if (!r) return '';
    return '<div class="ec-lc"><span class="ec-lc-c ' + (r.below ? 'ec-lc-bad' : 'ec-lc-good') + '">RPM ' + pr(r.rpm) + ' vs break-even ' + pr(r.be) + ' | ' + (r.below ? 'BELOW' : 'ABOVE') + '</span>' +
      '<span class="ec-lc-c ' + (r.contrib < 0 ? 'ec-lc-bad' : 'ec-lc-good') + '">Adds ' + m0(r.contrib) + ' toward ' + m0(r.fixedRR) + ' fixed' + (r.pctFixed != null ? ' (' + num(r.pctFixed, 0) + '%)' : '') + '</span></div>';
  }
  function loadLines(o) {
    var r = loadRef(o); if (!r) return [];
    return [{ k: r.below ? 'w-bad' : 'w-ok', t: 'Rate ' + pr(r.rpm) + '/loaded mi is ' + (r.below ? 'below' : 'above') + ' the ' + r.mon + ' break-even of ' + pr(r.be) + '/loaded mi.' },
      { k: r.contrib < 0 ? 'w-bad' : '', t: 'Adds ' + m0(r.contrib) + ' toward ' + m0(r.fixedRR) + '/mo fixed costs after a ' + m2(r.reserve) + ' tire and maintenance reserve (estimate).' }];
  }

  window.BlackRamEcon = { groups: groups, model: model, current: current, card: card, bench: bench, loadRef: loadRef, loadChips: loadChips, loadLines: loadLines };


  /* v195: "See every cost line" (waterfall) opens the one list in the Economics card on the Scoreboard. */
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-ec-go]') : null; if (!b) return;
    var a = A(); if (a.showTab) a.showTab('kpis');
    var tries = 0;
    (function go() {
      var el = document.getElementById('ec-list');
      if (!el || el.offsetParent === null) { if (tries++ < 20) setTimeout(go, 150); return; }
      el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    })();
  });
})();

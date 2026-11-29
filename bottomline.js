/* One bottom line per month (v180). Presentation only: every number comes from the same ledger math
   the Scoreboard and Targets already use.
     Net kept     = gross - Totni fee - fuel - other ledger costs   (BlackRamApp.monthFigures)
     Bottom line  = net kept - monthly bills (Targets model().fixed: truck note, trailer note, insurance; the Truckstop $42 is already in Other costs, so billsFor() nets it out)
   The Accounting P&L is cash basis (notes actually paid, ELD withheld) and is bridged in Accounting, PIN only. */
(function () {
  'use strict';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) {
    if (n == null || !isFinite(n)) return '-';
    var r = Math.round(n);
    return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US');
  }
  function A() { return window.BlackRamApp || {}; }

  /* steps: [{ label, amount, kind: 'start' | 'delta' | 'total' }]. start/delta move the running level;
     total draws a bar from zero to the running level (a subtotal). Horizontal rows read well at 390 px. */
  function waterfall(steps, aria) {
    var lvl = 0, rows = [], lo = 0, hi = 0;
    steps.forEach(function (s) {
      var a, b;
      if (s.kind === 'note') { rows.push({ s: s, a: lvl, b: lvl, v: s.amount, note: true }); return; }
      if (s.kind === 'total') { a = 0; b = lvl; }
      else if (s.kind === 'start') { a = 0; b = s.amount; lvl = b; }
      else { a = lvl; b = lvl + s.amount; lvl = b; }
      rows.push({ s: s, a: a, b: b, v: s.kind === 'total' ? lvl : s.amount });
      lo = Math.min(lo, a, b); hi = Math.max(hi, a, b);
    });
    var W = 340, RH = 34, SUBH = 13, LBL = 94, PADR = 4, VAL = 64, X0 = LBL, X1 = W - VAL - PADR;
    var span = Math.max(hi - lo, 1);
    function X(v) { return X0 + (v - lo) / span * (X1 - X0); }
    var H = 6;
    rows.forEach(function (r) { r.h = r.note ? 26 : RH + (r.s.sub ? r.s.sub.length * SUBH + 2 : 0); H += r.h; });
    var o = ['<svg class="bl-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(aria || 'Net waterfall') + '">'];
    o.push('<line x1="' + X(0).toFixed(1) + '" x2="' + X(0).toFixed(1) + '" y1="0" y2="' + H + '" class="bl-zero"/>');
    var yy = 5;
    rows.forEach(function (r) {
      var y = yy; yy += r.h;
      if (r.note) {
        o.push('<text x="0" y="' + (y + 17) + '" class="bl-lbl bl-note">' + esc(r.s.label) + '</text>');
        o.push('<text x="' + (W - PADR) + '" y="' + (y + 17) + '" text-anchor="end" class="bl-val bl-note">' + esc(money(r.v)) + '</text>');
        return;
      }
      var tot = r.s.kind === 'total';
      var x1 = X(Math.min(r.a, r.b)), x2 = X(Math.max(r.a, r.b));
      var cls = tot ? (r.v < 0 ? 'bl-bar bl-tot bl-neg' : 'bl-bar bl-tot bl-pos') : (r.s.kind === 'start' ? (r.s.amount < 0 ? 'bl-bar bl-dn' : 'bl-bar bl-start') : (r.s.amount < 0 ? 'bl-bar bl-dn' : 'bl-bar bl-up'));
      o.push('<text x="0" y="' + (y + 18) + '" class="bl-lbl' + (tot ? ' bl-lbl-b' : '') + '">' + esc(r.s.label) + '</text>');
      o.push('<rect x="' + x1.toFixed(1) + '" y="' + y + '" width="' + Math.max(x2 - x1, 2).toFixed(1) + '" height="24" rx="4" class="' + cls + '"/>');
      o.push('<text x="' + (W - PADR) + '" y="' + (y + 18) + '" text-anchor="end" class="bl-val' + (tot ? ' bl-val-b' : '') + (r.v < 0 ? ' bl-val-neg' : '') + '">' + esc(money(r.v)) + '</text>');
      (r.s.sub || []).forEach(function (ln, i) { o.push('<text x="0" y="' + (y + 24 + 12 + i * SUBH) + '" class="bl-sub-t">' + esc(ln) + '</text>'); });
    });
    o.push('</svg>');
    return o.join('');
  }

  /* Newest dated entry in a month (load, delivery, expense, note). The feed's as_of is the books date the
     pace math uses (11/25 for Nov); expenses can be entered after it, so the chips say "last entry". */
  function lastEntry(m) {
    var best = '';
    function see(d) { d = String(d || '').slice(0, 10); if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d > best) best = d; }
    ['loads', 'expenses', 'cancelled', 'day_notes'].forEach(function (k) { (m[k] || []).forEach(function (r) { see(r.date); see(r.delivery_date); see(r.delivered_date); }); });
    see(m.as_of);
    return best;
  }
  function mdShort(iso) { return iso ? MON[+iso.slice(5, 7) - 1] + ' ' + (+iso.slice(8, 10)) : ''; }

  /* v181: the Truckstop Freight Match $42 (INV-4492445) is a ledger expense (Other costs) AND the Targets
     "Other monthly" bill. Monthly bills for a month net out whatever of it the ledger already carries, so it
     counts once. Targets break-even miles (no ledger) keep the $42 in the plan. */
  function overlap(m) {
    var t = 0;
    ((m && m.expenses) || []).forEach(function (e) { if (/freight match|INV-4492445/i.test(String(e.vendor || ''))) t += Number(e.amount) || 0; });
    return Math.min(42, Math.round(t * 100) / 100);
  }
  function billsFor(m, fixed) { return isFinite(fixed) ? Math.round((fixed - overlap(m)) * 100) / 100 : fixed; }

  function latestMonth() {
    var f = A().getFeed ? A().getFeed() : null;
    var ms = ((f && f.months) || []).slice().sort(function (a, b) { return a.month < b.month ? -1 : 1; });
    return ms.length ? ms[ms.length - 1] : null;
  }
  function model(m) {
    var a = A();
    if (!m || !a.monthFigures) return null;
    var fig = a.monthFigures(m);
    var T = window.BlackRamTargets, mod = T && T.model ? T.model() : null;
    var bills = mod && isFinite(mod.fixed) ? billsFor(m, mod.fixed) : null;
    return { fig: fig, bills: bills, net: fig.net, bottom: bills != null ? fig.net - bills : fig.net, m: m };
  }

  /* v181: every cost line behind the Fuel and Other costs bars (oldest first, totals match the bars). */
  function costDetails(m) {
    var T = window.BlackRamTiles, ex = (m.expenses || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    if (!T || !T.rows || !ex.length) return '';
    function isFuel(x) { return String(x.category || '').toLowerCase() === 'fuel'; }
    function block(title, list) {
      if (!list.length) return '';
      var tot = 0;
      var rows = list.map(function (x) {
        tot += Number(x.amount) || 0;
        var pp = String(x.date || '').slice(0, 10).split('-'), dt = pp.length === 3 ? Number(pp[1]) + '/' + Number(pp[2]) : 'date?';
        return { d: esc(dt), t: esc(x.vendor || 'Expense'), s: esc(x.category || 'other') + (x.est ? ' | EST' : ''), v: money2(x.amount) };
      });
      rows.push({ t: 'Total, ' + list.length + ' lines', v: money2(tot), cls: 'tl-tot' });
      return '<details class="bl-how bl-cost"><summary>' + esc(title) + ' | ' + esc(money2(tot)) + ' | ' + list.length + ' lines</summary>' + T.rows(rows) + '</details>';
    }
    return block('Other costs, every line', ex.filter(function (x) { return !isFuel(x); })) + block('Fuel, every line', ex.filter(isFuel));
  }
  function money2(n) { n = Number(n) || 0; return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  /* v185: the Other costs bar is split by category; each category row lists its own items underneath
     (vendor short name and amount). Totals still equal fig.other. */
  var CAT_SHORT = { 'title & registration': 'Title/reg', 'business meals (50% deductible)': 'Meals', 'unconfirmed': 'Unconfirmed', 'def': 'DEF', 'dispatch': 'Dispatch', 'parking': 'Parking', 'bank fees': 'Bank fees', 'software/ai': 'Software/AI', 'load board': 'Load board', 'legal/llc admin': 'Legal/LLC' };
  function shortVendor(v) {
    v = String(v || 'Expense').replace(/\s*\([^)]*\)/g, '').replace(/\s+#?\d{3,}.*$/, '').replace(/\s+-\s+.*$/, '').replace(/[^\x20-\x7E]/g, '').trim();
    if (v.length > 26) v = v.slice(0, 25).replace(/\s+\S*$/, '') + '...';
    return v || 'Expense';
  }
  function wrapItems(items, max) {
    var lines = [], cur = '';
    items.forEach(function (it) {
      var piece = (cur ? ', ' : '') + it;
      if (cur && (cur + piece).length > max) { lines.push(cur + ','); cur = it; } else cur += piece;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function otherSteps(m, fig) {
    var ex = (m.expenses || []).filter(function (x) { return String(x.category || '').toLowerCase() !== 'fuel'; });
    if (!ex.length) return [{ label: 'Other costs', amount: -fig.other, kind: 'delta' }];
    var by = {}, order = [];
    ex.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (x) {
      var k = String(x.category || 'other').toLowerCase();
      if (!by[k]) { by[k] = { k: k, tot: 0, items: [] }; order.push(by[k]); }
      by[k].tot += Number(x.amount) || 0;
      by[k].items.push(shortVendor(x.vendor) + ' ' + money2(x.amount));
    });
    order.sort(function (a, b) { return b.tot - a.tot; });
    var steps = [{ label: 'Other costs, ' + ex.length + ' lines', amount: -fig.other, kind: 'note' }];
    order.forEach(function (g) {
      var lab = CAT_SHORT[g.k] || (g.k.charAt(0).toUpperCase() + g.k.slice(1, 13));
      steps.push({ label: lab, amount: -Math.round(g.tot * 100) / 100, kind: 'delta', sub: g.items.length ? wrapItems(g.items, 54).slice(0, 3) : null });
    });
    return steps;
  }

  function card() {
    var m = latestMonth();
    var d = model(m);
    if (!d) return '';
    var f = d.fig, p = m.month.split('-'), mon = MON[+p[1] - 1];
    var steps = [
      { label: 'Gross', amount: f.gross, kind: 'start' },
      { label: 'Totni ' + (isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : 13) + '%', amount: -f.fees, kind: 'delta' },
      { label: 'Fuel', amount: -f.fuel, kind: 'delta' },
      { label: 'Net kept', amount: 0, kind: 'total' }
    ];
    steps.splice.apply(steps, [3, 0].concat(otherSteps(m, f)));
    if (d.bills != null) {
      steps.push({ label: 'Monthly bills', amount: -d.bills, kind: 'delta' });
      steps.push({ label: 'Bottom line', amount: 0, kind: 'total' });
    }
    var neg = d.bottom < 0;
    var le = lastEntry(m);
    var asOf = le ? ' | last entry ' + mdShort(le) : '';
    var need = neg ? '<p class="bl-call bl-bad">Needs <b>' + esc(money(-d.bottom)) + '</b> more net to cover ' + esc(mon) + ' bills.</p>'
      : '<p class="bl-call bl-good">Past break-even by <b>' + esc(money(d.bottom)) + '</b>.</p>';
    return '<section class="bl-card" id="bl-card" aria-label="' + esc(mon) + ' bottom line">' +
      '<div class="bl-head"><div><span class="bl-kick">' + esc(mon) + ' bottom line' + esc(asOf) + '</span>' +
      '<b class="bl-big' + (neg ? ' bl-neg-t' : ' bl-pos-t') + '">' + esc(money(d.bottom)) + '</b></div>' +
      '<span class="bl-sub">after Totni, fuel, costs and bills</span></div>' +
      waterfall(steps, mon + ' waterfall: gross to bottom line') + need +
      '<details class="bl-how"><summary>How this adds up</summary>' + costDetails(m) +
      '<p><b>Net kept</b> ' + esc(money(d.net)) + ' = gross - Totni 13% - fuel - other ledger costs (title and registration, DEF, parking, software and the rest).</p>' +
      (d.bills != null ? '<p><b>Bottom line</b> ' + esc(money(d.bottom)) + ' = net kept - ' + esc(money(d.bills)) + ' monthly bills (Chase note, Synchrony note, Progressive insurance' + (overlap(m) ? '' : ', Truckstop') + '). Same number as the Scoreboard break-even.</p>' : '') +
      '<p>The Accounting P&amp;L (PIN) is cash basis: it counts only notes actually paid this month plus ELD fees, so its net is different. Accounting shows the bridge.</p>' +
      (overlap(m) ? '<p>The $' + Math.round(overlap(m)) + ' Truckstop charge is counted once, in Other costs. It is not repeated in monthly bills.</p>' : '') + '</details></section>';
  }

  /* Accounting bridge (PIN view): ledger net kept -> cash-basis P&L net, one chart. p = accounting pl[month]. */
  function bridge(p, label) {
    if (!p || p.report_net == null || p.net == null) return '';
    var eld = (p.lines && p.lines.eld) || 0, notes = (p.lines && p.lines.notes) || 0;
    var rest = p.net - (p.report_net - eld - notes);
    var steps = [
      { label: 'Net kept', amount: p.report_net, kind: 'start' },
      { label: 'ELD fees', amount: -eld, kind: 'delta' },
      { label: 'Notes paid', amount: -notes, kind: 'delta' }
    ];
    if (Math.abs(rest) > 0.5) steps.push({ label: 'Other', amount: rest, kind: 'delta' });
    steps.push({ label: 'P&L net', amount: 0, kind: 'total' });
    return '<section class="ac-card bl-bridge" id="ac-bridge"><div class="ac-h"><h3>How the nets connect</h3><span>' + esc(label || '') + '</span></div>' +
      waterfall(steps, 'Net kept to cash-basis P&L net') +
      '<p class="ac-fine">Net kept is the nightly report (ledger costs). The P&amp;L is cash basis: it also takes ELD fees Totni withheld and the truck and trailer notes paid this month. Today and Scoreboard go one step further and subtract the full monthly bills (including the insurance due the 30th).</p></section>';
  }

  window.BlackRamBottom = { overlap: overlap, billsFor: billsFor, lastEntry: lastEntry, card: card, bridge: bridge, waterfall: waterfall, model: model, money: money };
})();

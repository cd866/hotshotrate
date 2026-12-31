/* Black Ram Logistics - daily operations (v376).
   Today action list, per-truck status cards, and a PIN-gated local
   quick-add for an expense, receipt, or odometer reading.
   Drafts stay on this phone. There is no write backend for expenses.
   Odometer drafts also update the existing local maintenance reading.
   Public maintenance, insurance dates, and DOT items feed the action list.
   Dollar amounts on bills and unpaid loads stay behind the PIN.
   Truck labels are RAM 3500 and International LT. Plain ASCII. */
(function () {
  'use strict';

  var DRAFT_KEY = 'blackram_ops_drafts_v1';
  var ODO_KEY = 'blackram_maint_odo_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var INS_END = '2027-10-30';
  var INS_NEXT = '2027-01-30';
  var st = { open: false, kind: 'expense' };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pin() {
    try { return !!(localStorage.getItem(PIN_KEY) || '').trim(); } catch (e) { return false; }
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function daysBetween(a, b) {
    var A = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
    var B = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
    return Math.round((B - A) / 86400000);
  }
  function md(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    return (MON[+p[1] - 1] || '') + ' ' + (+p[2]);
  }
  function n0(n) { return Math.round(n).toLocaleString('en-US'); }
  function money(n) {
    if (n == null || !isFinite(n)) return '';
    return '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function drafts() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveDrafts(list) {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(list.slice(0, 40))); } catch (e) { /* private mode */ }
  }
  function localOdo(fleetId) {
    try {
      var raw = localStorage.getItem(ODO_KEY + ':' + fleetId) || (fleetId === 'ram-3500' ? localStorage.getItem(ODO_KEY) : '');
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function maintPack(id) {
    var M = window.BlackRamMaintenance;
    if (!M || !M.ready || !M.ready()) return null;
    return true;
  }
  function odoFor(fleetId, fallback, asOf) {
    var loc = localOdo(fleetId);
    if (loc && loc.value > 0) return { value: loc.value, asOf: loc.as_of || asOf, local: true };
    return { value: fallback, asOf: asOf, local: false };
  }
  function nextService(fleetShort) {
    var M = window.BlackRamMaintenance;
    if (!M || !M.rows) return null;
    var best = null;
    M.rows().forEach(function (r) {
      if (fleetShort && r.fleet_short && r.fleet_short !== fleetShort) return;
      if (r.status !== 'over' && r.status !== 'soon' && r.status !== 'ok') return;
      if (!best) best = r;
      else if (r.status === 'over' && best.status !== 'over') best = r;
      else if (r.status === best.status) {
        var a = r.remMi != null ? r.remMi : (r.remD != null ? r.remD : 99999);
        var b = best.remMi != null ? best.remMi : (best.remD != null ? best.remD : 99999);
        if (a < b) best = r;
      }
    });
    return best;
  }
  function lastLoad(f, truck) {
    var last = null;
    ((f && f.months) || []).forEach(function (m) {
      (m.loads || []).forEach(function (l) {
        var label = String(l.truck || l.unit || '');
        if (truck === 'International LT') {
          if (!/international|lt625|\bLT\b/i.test(label)) return;
        }
        var day = String(l.delivered_date || l.delivery_date || l.date || '').slice(0, 10);
        if (!last || day > last.day) last = { day: day, load: l };
      });
    });
    if (truck === 'International LT' && last && !/international|lt/i.test(String(last.load.truck || last.load.unit || ''))) return null;
    return last;
  }
  function feed() {
    return window.BlackRamApp && window.BlackRamApp.getFeed ? window.BlackRamApp.getFeed() : null;
  }

  function actionsHtml(f) {
    var items = [];
    var t = todayIso();
    var M = window.BlackRamMaintenance, D = window.BlackRamDot;
    var insDays = daysBetween(t, INS_NEXT);
    items.push({
      tone: insDays <= 14 ? 'warn' : 'info',
      t: 'Progressive installment',
      s: 'Due ' + md(INS_NEXT) + (insDays >= 0 ? ' | ' + insDays + ' d left' : ' | overdue'),
      go: 'ins'
    });
    var polDays = daysBetween(t, INS_END);
    items.push({
      tone: polDays <= 45 ? 'warn' : 'info',
      t: 'Insurance policy period',
      s: 'Coverage through ' + md(INS_END) + ' | COI on request',
      go: 'ins'
    });
    if (M && M.ready && M.ready() && M.rows) {
      M.rows().forEach(function (r) {
        if (r.status !== 'over' && r.status !== 'soon') return;
        var unit = r.fleet_short || 'Truck';
        var left = r.remMi != null ? (r.remMi > 0 ? n0(r.remMi) + ' mi left' : n0(-r.remMi) + ' mi over') : (r.remD != null ? (r.remD > 0 ? r.remD + ' d left' : (-r.remD) + ' d over') : '');
        items.push({ tone: r.status === 'over' ? 'bad' : 'warn', t: unit + ': ' + String(r.item || 'Service').replace(/\s*\((truck|trailer|tractor)\)\s*$/i, ''), s: (r.status === 'over' ? 'Overdue' : 'Due soon') + (left ? ' | ' + left : ''), go: 'maint' });
      });
    }
    if (D && D.ready && D.ready() && D.list) {
      D.list().forEach(function (x) {
        if (x.s === 'gap') items.push({ tone: 'bad', t: 'DOT: ' + x.t, s: x.label || 'Gap', go: 'dot' });
        else if (x.s === 'soon') items.push({ tone: 'warn', t: 'DOT: ' + x.t, s: 'Due soon', go: 'dot' });
      });
    }
    ((f && f.months) || []).forEach(function (m) {
      (m.loads || []).forEach(function (l) {
        if (String(l.pay_status || '') !== 'unpaid') return;
        items.push({ tone: 'warn', t: 'Chase unpaid load', s: (l.broker || 'Broker') + (l.load_no ? ' | ' + l.load_no : ''), go: 'gallery' });
      });
    });
    if (pin()) {
      var d = null;
      try { d = JSON.parse(sessionStorage.getItem('blackram_fin_session_v1') || 'null'); } catch (e) { d = null; }
      ((d && d.bills) || []).forEach(function (b) {
        if (!b || String(b.status || '') === 'paid' || !b.next) return;
        var left = daysBetween(t, String(b.next).slice(0, 10));
        if (left > 14) return;
        items.push({ tone: left < 0 ? 'bad' : 'warn', t: 'Bill: ' + (b.payee || 'Bill'), s: (left < 0 ? 'Overdue ' : 'Due ') + md(b.next) + (b.amount != null ? ' | ' + money(b.amount) : ''), go: 'bills' });
      });
    } else {
      items.push({ tone: 'info', t: 'Bills and unpaid bank items', s: 'Enter the app PIN to see amounts and due dates from the books', go: 'fin' });
    }
    var rows = items.slice(0, 10).map(function (x) {
      return '<button type="button" class="op-act op-' + x.tone + '" data-op-go="' + esc(x.go) + '"><b>' + esc(x.t) + '</b><small>' + esc(x.s) + '</small></button>';
    }).join('') || '<p class="td-fine">Nothing due right now.</p>';
    return '<section class="td-card op-card" id="op-actions" aria-label="Today actions">' +
      '<div class="td-h-row"><h2 class="td-h">Today actions</h2><span>' + items.length + '</span></div>' +
      '<div class="op-acts">' + rows + '</div></section>';
  }

  function truckCard(name, id, odo, next, last, status) {
    var lastTxt = last ? ((last.load.load_no ? '#' + last.load.load_no + ' ' : '') + md(last.day)) : 'No load on file';
    var nextTxt = next ? String(next.item || 'Service').replace(/\s*\((truck|trailer|tractor)\)\s*$/i, '') : 'No dated service on file';
    return '<article class="op-truck">' +
      '<h3>' + esc(name) + '</h3>' +
      '<p class="op-st">' + esc(status) + '</p>' +
      '<dl>' +
      '<div><dt>Mileage</dt><dd>' + (odo.value != null ? n0(odo.value) + ' mi' : 'not on file') + (odo.asOf ? '<small> as of ' + esc(md(odo.asOf)) + '</small>' : '') + '</dd></div>' +
      '<div><dt>Next service</dt><dd>' + esc(nextTxt) + '</dd></div>' +
      '<div><dt>Last load</dt><dd>' + esc(lastTxt) + '</dd></div>' +
      '</dl>' +
      '<button type="button" class="td-btn" data-op-go="fleet">Open Fleet</button></article>';
  }
  function trucksHtml(f) {
    maintPack();
    var ramOdo = odoFor('ram-3500', 9757, '2026-12-29');
    var ltOdo = odoFor('intl-lt-2019', 431734, '2026-12-24');
    return '<section class="td-card op-card" id="op-trucks" aria-label="Truck status">' +
      '<div class="td-h-row"><h2 class="td-h">Trucks</h2></div>' +
      '<div class="op-trucks">' +
      truckCard('RAM 3500', 'ram-3500', ramOdo, nextService('RAM 3500'), lastLoad(f, 'RAM 3500'), 'Active') +
      truckCard('International LT', 'intl-lt-2019', ltOdo, nextService('International LT'), lastLoad(f, 'International LT'), 'Acquiring') +
      '</div></section>';
  }

  function quickHtml() {
    var list = drafts();
    var locked = !pin();
    var form = locked
      ? '<p class="td-fine">Enter the app PIN to save an expense, receipt, or odometer draft on this phone.</p><button type="button" class="td-btn" data-op-go="fin">Open Finance</button>'
      : '<form id="op-quick-form" class="op-form" autocomplete="off">' +
        '<label>Type<select id="op-kind"><option value="expense">Expense</option><option value="receipt">Receipt</option><option value="odometer">Odometer</option></select></label>' +
        '<label>Truck<select id="op-truck"><option>RAM 3500</option><option>International LT</option></select></label>' +
        '<label>Amount or miles<input id="op-amt" type="number" inputmode="decimal" min="0" step="0.01" /></label>' +
        '<label>Note<input id="op-note" type="text" maxlength="80" /></label>' +
        '<button type="submit" class="td-btn gold">Save draft on this phone</button>' +
        '<p class="td-fine">Draft only. Nothing is posted to the books from here.</p></form>';
    var rows = list.length ? '<ul class="op-drafts">' + list.slice(0, 6).map(function (d) {
      return '<li><b>' + esc(d.kind) + '</b> ' + esc(d.truck) + ' ' + esc(d.amount) + '<small>' + esc(d.note || d.date) + '</small></li>';
    }).join('') + '</ul>' : '';
    return '<section class="td-card op-card" id="op-quick" aria-label="Quick add">' +
      '<div class="td-h-row"><h2 class="td-h">Quick add</h2></div>' + form + rows + '</section>';
  }

  function todayHtml(f) {
    return actionsHtml(f) + trucksHtml(f) + quickHtml();
  }

  function go(q) {
    var a = window.BlackRamApp;
    if (a && a.showTab) a.showTab(q);
  }
  function bind() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-op-go]');
      if (b) go(b.getAttribute('data-op-go'));
    });
    document.addEventListener('submit', function (e) {
      if (!e.target || e.target.id !== 'op-quick-form') return;
      e.preventDefault();
      if (!pin()) return;
      var kind = (document.getElementById('op-kind') || {}).value || 'expense';
      var truck = (document.getElementById('op-truck') || {}).value || 'RAM 3500';
      var amount = (document.getElementById('op-amt') || {}).value || '';
      var note = (document.getElementById('op-note') || {}).value || '';
      if (!amount) return;
      var list = drafts();
      list.unshift({ kind: kind, truck: truck, amount: amount, note: note, date: todayIso() });
      saveDrafts(list);
      if (kind === 'odometer') {
        var fid = truck === 'International LT' ? 'intl-lt-2019' : 'ram-3500';
        try {
          localStorage.setItem(ODO_KEY + ':' + fid, JSON.stringify({ value: Math.round(Number(amount)), as_of: todayIso() }));
          if (fid === 'ram-3500') localStorage.setItem(ODO_KEY, JSON.stringify({ value: Math.round(Number(amount)), as_of: todayIso() }));
        } catch (err) { /* ignore */ }
        if (window.BlackRamMaintenance && window.BlackRamMaintenance.refresh) window.BlackRamMaintenance.refresh();
      }
      if (window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

  window.BlackRamOps = { todayHtml: todayHtml, drafts: drafts };
})();

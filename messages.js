/* Black Ram Logistics - Message center.
   Manual rows live in data/messages.json (id, text, date).
   Open action items, unpaid delivered loads, and bill due dates
   are added from the data the app already loads. Plain ASCII. */
(function () {
  'use strict';
  var URL_ = 'data/messages.json';
  var st = { data: null, loading: false, err: '' };
  var SKIP_ACTION = { dashcam: 1, 'totni-pay': 1 };

  function load() {
    if (st.data || st.loading) return;
    st.loading = true;
    fetch(URL_ + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { st.data = j; st.err = ''; })
      .catch(function (e) { st.err = e && e.message ? e.message : 'offline'; })
      .then(function () {
        st.loading = false;
        try { document.dispatchEvent(new CustomEvent('blackram:messages')); } catch (e2) { /* old browser */ }
      });
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function parseWhen(s) {
    var raw = String(s || '').trim();
    if (!raw) return null;
    var m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 23, m[5] ? +m[5] : 59, 0, 0);
  }
  function money2(n) {
    if (n == null || !isFinite(n)) return '-';
    var abs = Math.abs(n), cents = Math.round(abs * 100) % 100;
    var body = cents ? abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(abs).toLocaleString('en-US');
    return (n < 0 ? '-$' : '$') + body;
  }
  function md(iso) {
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var p = String(iso || '').slice(0, 10).split('-');
    if (p.length < 3) return '';
    return MON[+p[1] - 1] + ' ' + (+p[2]);
  }
  /* band 0 = overdue or expired (red), 1 = due within 7 days (amber), 2 = later. */
  function classify(dateStr, kind) {
    var when = parseWhen(dateStr);
    if (!when) return { band: 2, tone: 'info', tag: 'UPCOMING', when: 'date TBD', sort: '9999-99-99' };
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var day = new Date(when.getFullYear(), when.getMonth(), when.getDate());
    var days = Math.round((day.getTime() - start.getTime()) / 86400000);
    var past = when.getTime() < now.getTime() && (days < 0 || /T|\d{2}:\d{2}/.test(String(dateStr)));
    if (days < 0 || past) {
      var expired = kind === 'insurance' || kind === 'expired';
      return { band: 0, tone: 'bad', tag: expired ? 'EXPIRED' : 'OVERDUE', when: expired ? ('ended ' + md(dateStr)) : ('due ' + md(dateStr)), sort: String(dateStr) };
    }
    if (days <= 7) return { band: 1, tone: 'warn', tag: 'SOON', when: (days === 0 ? 'due today' : days + ' d'), sort: String(dateStr) };
    return { band: 2, tone: 'info', tag: 'UPCOMING', when: md(dateStr), sort: String(dateStr) };
  }
  function normGo(go) {
    var g = String(go || '');
    if (g.indexOf('go:') === 0) return g.slice(3);
    return g;
  }
  function push(out, row) {
    if (!row || !row.text) return;
    if (row.kind === 'note') {
      out.push({
        id: row.id || row.text, label: row.label || '', text: row.text, go: normGo(row.go),
        band: 2, tone: 'info', tag: 'LATER', when: '', sort: 'zzzz'
      });
      return;
    }
    if (row.kind === 'pay') {
      out.push({
        id: row.id || row.text, label: row.label || '', text: row.text, go: normGo(row.go),
        band: 1, tone: 'warn', tag: 'NOT PAID', when: row.date ? ('since ' + md(row.date)) : '', sort: row.date || '9999-99-99'
      });
      return;
    }
    var c = classify(row.date, row.kind);
    out.push({
      id: row.id || row.text,
      label: row.label || '',
      text: row.text,
      go: normGo(row.go),
      band: c.band,
      tone: c.tone,
      tag: c.tag,
      when: c.when,
      sort: c.sort
    });
  }
  function unpaidSummary(feed) {
    if (!feed || !feed.months) return null;
    var n = 0, sum = 0, oldest = '';
    feed.months.forEach(function (m) {
      var pct = isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : 13;
      (m.loads || []).forEach(function (l) {
        if (!l || l.status !== 'delivered' || l.pay_status !== 'unpaid') return;
        n += 1;
        var g = Number(l.gross);
        if (isFinite(g)) sum += Math.round(g * (1 - pct / 100) * 100) / 100;
        var d = String(l.delivered_date || l.delivery_date || l.date || '').slice(0, 10);
        if (d && (!oldest || d < oldest)) oldest = d;
      });
    });
    if (!n) return null;
    return {
      id: 'unpaid-loads',
      label: 'Waiting on pay',
      text: n + (n === 1 ? ' delivered load is' : ' delivered loads are') + ' not paid yet. Expected ' + money2(sum) + ' after 13%.',
      date: oldest,
      kind: 'pay',
      go: 'unpaid'
    };
  }
  function items(feed, extra) {
    var out = [];
    var manual = (st.data && st.data.items) || [];
    var facts = (window.BlackRamInsurance && window.BlackRamInsurance.facts) ? window.BlackRamInsurance.facts() : null;
    manual.forEach(function (it) {
      var row = {
        id: it.id, label: it.label || '', text: it.text || '', date: it.date || '', kind: it.kind || '', go: it.go || ''
      };
      if (facts && it.id === 'totni-coi' && facts.totniEnd) {
        row.date = facts.totniEnd;
        row.kind = 'insurance';
        if (facts.totniText) row.text = facts.totniText;
      }
      push(out, row);
    });
    var AC = window.BlackRamActions;
    if (AC && AC.ready && AC.ready() && AC.list) {
      var later = [];
      AC.list().forEach(function (a) {
        if (!a || a.done || SKIP_ACTION[a.id]) return;
        if (!a.due) return;
        var c = classify(a.due, '');
        var row = { id: 'ac-' + a.id, label: a.cat || 'Action', text: a.t, date: a.due, kind: '', go: a.go || ('ac:' + a.id) };
        if (c.band > 1) later.push(row);
        else push(out, row);
      });
      later.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      later.slice(0, 3).forEach(function (row) { push(out, row); });
      if (later.length > 3) {
        push(out, { id: 'ac-more', label: 'Action items', text: (later.length - 3) + ' more open items are on the list.', date: '', kind: 'note', go: 'tab:actions' });
      }
    }
    var pay = unpaidSummary(feed);
    if (pay) push(out, pay);
    (extra || []).forEach(function (row) { push(out, row); });
    var seen = {};
    out = out.filter(function (x) {
      if (seen[x.id]) return false;
      seen[x.id] = 1;
      return true;
    });
    out.sort(function (a, b) {
      if (a.band !== b.band) return a.band - b.band;
      if (a.sort !== b.sort) return a.sort < b.sort ? -1 : 1;
      return a.label < b.label ? -1 : 1;
    });
    return out;
  }

  window.BlackRamMessages = {
    load: load,
    ready: function () { return !!st.data || !!st.err; },
    items: items
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();
})();

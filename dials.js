/* Black Ram Logistics - dialing KPIs.
   A tap on a broker/shipper call or email logs itself. The outcome sheet
   appears when the phone comes back. Nothing here stores a phone, email,
   or street address.
   Logs live in localStorage (blackram_dials_v1) so they survive a reload.
   With the app PIN they also sync through the existing relay POST /maintenance
   log (item_id prefix "dial-"), the same PIN-checked path as Tax and DOT.
   Export / import JSON moves them if the PIN is not on this phone yet. */
(function () {
  'use strict';
  var KEY = 'blackram_dials_v1';
  var QKEY = 'blackram_dials_q_v1';
  var MIG = 'blackram_dials_migrated_v1';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var BE_WK = 2.3;
  var DAY = 86400000;
  var OUT = [
    ['booked', 'Booked'],
    ['quoted', 'Rate quoted, too low'],
    ['covered', 'Load covered'],
    ['vm', 'Voicemail'],
    ['noanswer', 'No answer'],
    ['wrong', 'Wrong number, not hotshot'],
    ['callback', 'Call back']
  ];
  var CONNECT = { booked: 1, quoted: 1, covered: 1, wrong: 1, callback: 1, called: 1 };
  var QUOTE = { booked: 1, quoted: 1 };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var st = { armed: null, sheet: false, syncMsg: '', flushing: false };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clip(v, n) { v = String(v == null ? '' : v).replace(/[|\r\n]/g, ' ').trim(); return v.length > n ? v.slice(0, n) : v; }
  function pin() { try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); } catch (e) { return ''; } }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function newId() { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function mondayOf(ms) {
    var d = new Date(ms);
    var day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dow = day.getDay();
    day.setDate(day.getDate() - ((dow + 6) % 7));
    day.setHours(0, 0, 0, 0);
    return day.getTime();
  }
  function ping() { try { document.dispatchEvent(new CustomEvent('blackram:dials')); } catch (e) { /* old browser */ } }

  function clean(rec) {
    var rpm = Number(rec && rec.rpm);
    return {
      id: (rec && rec.id) || newId(),
      at: (rec && rec.at) || new Date().toISOString(),
      kind: rec && rec.kind === 'email' ? 'email' : 'dial',
      src: clip(rec && rec.src, 16) || 'app',
      broker: clip(rec && rec.broker, 48),
      load: clip(rec && rec.load, 24),
      lane: clip(rec && rec.lane, 64),
      rpm: isFinite(rpm) && rpm > 0 ? Math.round(rpm * 100) / 100 : null,
      outcome: clip(rec && rec.outcome, 16),
      callback: clip(rec && rec.callback, 32),
      rev: (rec && rec.rev) || 1,
      sentRev: (rec && rec.sentRev) || 0,
      manual: !!(rec && rec.manual),
      deleted: !!(rec && rec.deleted)
    };
  }
  function all() {
    var a = jget(KEY, []);
    return Array.isArray(a) ? a : [];
  }
  function save(a) { jset(KEY, a.slice(-800)); }
  function live() { return all().filter(function (d) { return d && !d.deleted; }); }
  function queue() { var q = jget(QKEY, []); return Array.isArray(q) ? q : []; }
  function setQueue(q) { jset(QKEY, q); }

  function migrate() {
    try { if (localStorage.getItem(MIG) === '1') return; } catch (e) { return; }
    var old = jget('blackram_bk_tally_v1', []);
    var list = all();
    if (Array.isArray(old)) {
      old.forEach(function (x) {
        if (!x || !x.t) return;
        var out = x.k === 'booked' ? 'booked' : (x.k === 'no' ? 'no' : 'called');
        list.push(clean({ id: 'm' + x.t, at: new Date(x.t).toISOString(), kind: 'dial', src: 'manual', outcome: out, manual: true, rev: 1, sentRev: 0 }));
      });
      save(list);
      list.filter(function (d) { return d.sentRev < d.rev; }).forEach(enqueue);
    }
    try { localStorage.setItem(MIG, '1'); } catch (e2) { /* ignore */ }
  }

  function noteOf(d) {
    return JSON.stringify({
      id: d.id, rev: d.rev, k: d.kind, s: d.src, b: d.broker, i: d.load, l: d.lane,
      r: d.rpm, o: d.outcome, c: d.callback, m: d.manual ? 1 : 0, del: d.deleted ? 1 : 0
    }).slice(0, 290);
  }
  function entryOf(d) {
    return {
      id: newId(),
      item_id: ('dial-' + d.id).slice(0, 40),
      unit: 'truck',
      date: String(d.at || todayIso()).slice(0, 10),
      odo: null,
      cost: null,
      vendor: clip(d.broker, 40),
      note: noteOf(d),
      at: d.at || new Date().toISOString()
    };
  }
  function parseNote(note) {
    try {
      var n = JSON.parse(note || '');
      if (!n || !n.id) return null;
      return n;
    } catch (e) { return null; }
  }
  function fromNote(n, at) {
    return clean({
      id: n.id, at: at || new Date().toISOString(), kind: n.k, src: n.s, broker: n.b, load: n.i, lane: n.l,
      rpm: n.r, outcome: n.o, callback: n.c, rev: Number(n.rev) || 1, sentRev: Number(n.rev) || 1,
      manual: !!n.m, deleted: !!n.del
    });
  }
  function enqueue(d) {
    var q = queue().filter(function (op) {
      var n = op.entry && parseNote(op.entry.note);
      return !(n && n.id === d.id);
    });
    q.push({ op: 'add', entry: entryOf(d) });
    setQueue(q);
  }
  function touch(d, patch) {
    var list = all();
    var i = -1;
    list.forEach(function (x, idx) { if (x.id === d.id) i = idx; });
    var next = clean(Object.assign({}, d, patch, { rev: (d.rev || 1) + 1, sentRev: d.sentRev || 0 }));
    if (i >= 0) list[i] = next; else list.push(next);
    save(list);
    enqueue(next);
    ping();
    flush();
    return next;
  }
  function add(rec) {
    var d = clean(rec);
    var list = all();
    list.push(d);
    save(list);
    enqueue(d);
    ping();
    flush();
    return d;
  }

  function find(id) {
    var hit = null;
    all().forEach(function (d) { if (d.id === id) hit = d; });
    return hit;
  }

  function inWindow(d, from) { var t = Date.parse(d.at); return isFinite(t) && t >= from; }
  function isDial(d) { return d.kind !== 'email'; }
  function stats(from) {
    var rows = live().filter(function (d) { return inWindow(d, from); });
    var dials = rows.filter(isDial);
    var emails = rows.length - dials.length;
    var booked = 0, connect = 0, quote = 0, rpmN = 0, rpmS = 0, bRpmN = 0, bRpmS = 0;
    dials.forEach(function (d) {
      if (d.outcome === 'booked') booked++;
      if (CONNECT[d.outcome]) connect++;
      if (QUOTE[d.outcome]) quote++;
      if (d.rpm) { rpmN++; rpmS += d.rpm; if (d.outcome === 'booked') { bRpmN++; bRpmS += d.rpm; } }
    });
    return {
      dials: dials.length, emails: emails, booked: booked, connect: connect, quote: quote,
      connectRate: dials.length ? connect / dials.length : null,
      quoteRate: dials.length ? quote / dials.length : null,
      bookRate: dials.length ? booked / dials.length : null,
      perBook: booked ? dials.length / booked : null,
      avgRpm: rpmN ? rpmS / rpmN : null,
      bookedRpm: bRpmN ? bRpmS / bRpmN : null
    };
  }
  function pct(n) { return n == null ? '-' : Math.round(n * 100) + '%'; }
  function rpmTxt(n) { return n == null ? '-' : '$' + n.toFixed(2); }
  function num(n) { return n == null ? '-' : (Math.round(n * 10) / 10).toString(); }

  function hourLabel(h) {
    var suf = h >= 12 ? 'PM' : 'AM';
    var hr = h % 12; if (!hr) hr = 12;
    return hr + ' ' + suf;
  }
  function bestTimes(from) {
    var hours = {}, days = {};
    live().forEach(function (d) {
      if (!isDial(d) || !inWindow(d, from)) return;
      var t = new Date(d.at);
      var h = t.getHours(), day = t.getDay();
      if (!hours[h]) hours[h] = { n: 0, c: 0 };
      if (!days[day]) days[day] = { n: 0, c: 0 };
      hours[h].n++; days[day].n++;
      if (CONNECT[d.outcome]) { hours[h].c++; days[day].c++; }
    });
    function top(map, label) {
      return Object.keys(map).map(function (k) {
        var x = map[k];
        return { k: label(k), n: x.n, rate: x.n ? x.c / x.n : 0 };
      }).filter(function (x) { return x.n >= 1; })
        .sort(function (a, b) { return b.rate - a.rate || b.n - a.n; })
        .slice(0, 3);
    }
    return {
      hours: top(hours, function (k) { return hourLabel(+k); }),
      days: top(days, function (k) { return DOW[+k]; })
    };
  }
  function topBrokers(from) {
    var map = {};
    live().forEach(function (d) {
      if (!isDial(d) || !inWindow(d, from) || !d.broker) return;
      var b = map[d.broker] || (map[d.broker] = { name: d.broker, n: 0, c: 0, booked: 0 });
      b.n++;
      if (CONNECT[d.outcome]) b.c++;
      if (d.outcome === 'booked') b.booked++;
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.booked - a.booked || b.c - a.c || b.n - a.n; })
      .slice(0, 5);
  }
  function callbacks() {
    var now = Date.now();
    return live().filter(function (d) {
      return d.outcome === 'callback' && d.callback && Date.parse(d.callback) >= now - DAY;
    }).sort(function (a, b) { return a.callback < b.callback ? -1 : 1; }).slice(0, 8);
  }
  function weekBooked() {
    var start = mondayOf(Date.now());
    var n = 0;
    live().forEach(function (d) { if (isDial(d) && d.outcome === 'booked' && Date.parse(d.at) >= start) n++; });
    return n;
  }

  function tile(label, value) {
    return '<div class="dk-t"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
  }
  function whenTxt(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    var d = new Date(t);
    return DOW[d.getDay()] + ' ' + hourLabel(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function syncLine() {
    if (!pin()) return 'Saved on this phone. Enter the app PIN and they sync to the desktop. Export moves them sooner.';
    if (queue().length) return 'Saved on this phone. Sending to the other phones...';
    if (st.syncMsg) return st.syncMsg;
    return 'Synced with the app PIN, so the desktop shows the same log.';
  }
  function panel(mode) {
    var now = Date.now();
    var day0 = new Date(); day0.setHours(0, 0, 0, 0);
    var week0 = mondayOf(now);
    var four = now - 28 * DAY;
    var today = stats(day0.getTime());
    var week = stats(week0);
    var m = stats(four);
    var bookedWk = weekBooked();
    var times = bestTimes(four);
    var brokers = topBrokers(four);
    var cbs = callbacks();
    var mini = mode === 'mini';
    var grid = '<div class="dk-grid">' +
      tile('Dials today', String(today.dials)) +
      tile('This week', String(week.dials)) +
      tile('4 weeks', String(m.dials)) +
      tile('Connect rate', pct(m.connectRate)) +
      (mini ? '' : tile('Quote rate', pct(m.quoteRate)) + tile('Booked', String(m.booked)) + tile('Dials / booked', num(m.perBook)) + tile('Booking rate', pct(m.bookRate))) +
      '</div>';
    var money = mini ? '' : '<div class="dk-grid dk-grid-2">' + tile('Avg rate / mi', rpmTxt(m.avgRpm)) + tile('Booked rate / mi', rpmTxt(m.bookedRpm)) + '</div>';
    var be = '<p class="dk-be"><b>' + bookedWk + '</b> booked from calls this week, of ' + BE_WK + ' to break even.</p>';
    var timesHtml = '';
    if (!mini) {
      var bits = [];
      if (times.days.length) bits.push(times.days.map(function (x) { return esc(x.k) + ' ' + pct(x.rate); }).join(' | '));
      if (times.hours.length) bits.push(times.hours.map(function (x) { return esc(x.k) + ' ' + pct(x.rate); }).join(' | '));
      timesHtml = '<h3>Best times to call</h3><p class="dk-fine">' + (bits.length ? bits.join('<br>') : 'Need a few connected calls before a best hour shows.') + '</p>';
      var bHtml = brokers.length ? brokers.map(function (b) {
        return '<div class="dk-row"><b>' + esc(b.name) + '</b><span>' + b.c + ' connects | ' + b.booked + ' booked</span></div>';
      }).join('') : '<p class="dk-fine">No broker names on the log yet.</p>';
      timesHtml += '<h3>Top brokers</h3>' + bHtml;
    }
    var cbHtml = '<h3>Callbacks due</h3>' + (cbs.length ? cbs.map(function (d) {
      return '<div class="dk-row"><b>' + esc(d.broker || 'Broker') + '</b><span>' + esc(whenTxt(d.callback)) + (d.lane ? ' | ' + esc(d.lane) : '') + '</span></div>';
    }).join('') : '<p class="dk-fine">None due.</p>');
    var tools = mini ? '' : '<div class="dk-tools"><button type="button" class="dk-btn" data-dial-act="export">Export</button><label class="dk-btn">Import<input type="file" accept="application/json" data-dial-act="import" hidden></label></div>';
    var mail = m.emails ? '<p class="dk-fine">' + m.emails + ' emails in 4 weeks, counted as touches, not dials.</p>' : '';
    return '<section class="dk" aria-label="Dialing KPIs"><div class="dk-h"><h2>Dialing</h2><span>4-week rates</span></div>' +
      grid + money + be + mail + timesHtml + cbHtml + tools + '<p class="dk-fine">' + esc(syncLine()) + '</p></section>';
  }

  function summary() {
    var m = stats(Date.now() - 28 * DAY);
    var line = m.dials ? (m.booked + ' booked of ' + m.dials + ' dials, last 4 weeks.') : 'No dials logged yet. A call button logs itself.';
    return { hit: pct(m.bookRate), line: line, count: live().length, bookedWk: weekBooked() };
  }

  function manual(k) {
    if (k === 'undo') {
      var list = all();
      for (var i = list.length - 1; i >= 0; i--) {
        if (!list[i].deleted) {
          touch(list[i], { deleted: true });
          closeSheet();
          return;
        }
      }
      return;
    }
    var out = k === 'booked' ? 'booked' : (k === 'no' ? 'no' : 'called');
    var rows = live();
    var last = rows.length ? rows[rows.length - 1] : null;
    if (last && isDial(last) && Date.now() - Date.parse(last.at) < 6 * 3600000) touch(last, { outcome: out, manual: true });
    else add({ kind: 'dial', src: 'manual', outcome: out, manual: true });
    closeSheet();
  }

  function openSheet(id) {
    var d = find(id);
    if (!d || d.deleted || d.kind === 'email') return;
    st.sheet = id;
    var host = sheetHost();
    var back = '<div class="dk-back" id="dk-back" hidden><p class="dk-fine">When?</p><div class="dk-times">' +
      '<button type="button" data-dk-when="1">In 1 hour</button>' +
      '<button type="button" data-dk-when="2">In 2 hours</button>' +
      '<button type="button" data-dk-when="9">Tomorrow 9 AM</button>' +
      '</div><label class="dk-pick">Pick a time<input type="datetime-local" id="dk-when"></label>' +
      '<button type="button" class="dk-go" data-dk-save="1">Save call back</button></div>';
    var btns = OUT.map(function (o) {
      return '<button type="button" data-dk-out="' + o[0] + '">' + esc(o[1]) + '</button>';
    }).join('');
    host.innerHTML = '<div class="dk-card" role="dialog" aria-modal="true" aria-label="Call outcome"><div class="dk-card-h"><h2>How did the call go?</h2>' +
      '<button type="button" class="dk-x" data-dk-skip="1" aria-label="Dismiss">Skip</button></div>' +
      '<p class="dk-who"><b>' + esc(d.broker || 'Broker') + '</b>' + (d.lane ? '<span>' + esc(d.lane) + '</span>' : '') + '</p>' +
      '<div class="dk-outs">' + btns + '</div>' + back + '</div>';
    host.hidden = false;
  }
  function closeSheet() {
    st.sheet = false;
    st.armed = null;
    var h = document.getElementById('dk-sheet');
    if (h) { h.hidden = true; h.innerHTML = ''; }
  }
  function sheetHost() {
    var h = document.getElementById('dk-sheet');
    if (h) return h;
    h = document.createElement('div');
    h.id = 'dk-sheet';
    h.className = 'dk-sheet';
    h.hidden = true;
    document.body.appendChild(h);
    h.addEventListener('click', function (e) {
      var id = st.sheet;
      var d = id && find(id);
      if (e.target === h) {
        if (window.BlackRamTiles && window.BlackRamTiles.eatClicks) window.BlackRamTiles.eatClicks();
        closeSheet();
        return;
      }
      if (e.target.closest('[data-dk-skip]')) {
        if (d && !d.outcome) touch(d, { outcome: 'none' });
        closeSheet();
        return;
      }
      var out = e.target.closest('[data-dk-out]');
      if (out && d) {
        var k = out.getAttribute('data-dk-out');
        if (k === 'callback') {
          var box = document.getElementById('dk-back');
          if (box) box.hidden = false;
          return;
        }
        touch(d, { outcome: k });
        closeSheet();
        return;
      }
      var wh = e.target.closest('[data-dk-when]');
      if (wh && d) {
        var n = wh.getAttribute('data-dk-when');
        var t = new Date();
        if (n === '9') { t.setDate(t.getDate() + 1); t.setHours(9, 0, 0, 0); }
        else t = new Date(Date.now() + (+n) * 3600000);
        touch(d, { outcome: 'callback', callback: t.toISOString() });
        closeSheet();
        return;
      }
      if (e.target.closest('[data-dk-save]') && d) {
        var inp = document.getElementById('dk-when');
        var v = inp && inp.value;
        if (!v) return;
        touch(d, { outcome: 'callback', callback: new Date(v).toISOString() });
        closeSheet();
      }
    });
    return h;
  }

  function arm(d) {
    if (st.armed && st.armed.id !== d.id) {
      var prev = find(st.armed.id);
      if (prev && !prev.outcome) touch(prev, { outcome: 'none' });
    }
    st.armed = { id: d.id, left: false };
    setTimeout(function () {
      if (!st.armed || st.armed.id !== d.id || st.sheet || document.hidden) return;
      var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      if (coarse && !st.armed.left) return;
      openSheet(d.id);
    }, 900);
    setTimeout(function () {
      if (!st.armed || st.armed.id !== d.id || st.sheet || document.hidden) return;
      openSheet(d.id);
    }, 8000);
  }
  function cameBack() {
    if (!st.armed || !st.armed.left || st.sheet) return;
    openSheet(st.armed.id);
  }

  function fromAnchor(a) {
    var href = String(a.getAttribute('href') || '');
    var kind = a.getAttribute('data-dial-kind') || (href.indexOf('mailto:') === 0 ? 'email' : 'dial');
    var src = a.getAttribute('data-dial-src') || '';
    if (!src) {
      var tab = document.documentElement.getAttribute('data-tab') || '';
      src = tab === 'crm' ? 'crm' : (tab === 'searches' ? 'boards' : (tab || 'app'));
    }
    var card = a.closest('[data-crm-id], .search-card, .cc-leg, tr');
    var broker = a.getAttribute('data-dial-broker') || '';
    if (!broker && card) {
      var nm = card.querySelector('.crm-co-name');
      if (nm) broker = nm.textContent || '';
    }
    return {
      kind: kind,
      src: src,
      broker: broker,
      load: a.getAttribute('data-dial-load') || '',
      lane: a.getAttribute('data-dial-lane') || '',
      rpm: a.getAttribute('data-dial-rpm') || ''
    };
  }
  function onClick(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="tel:"], a[href^="mailto:"], a.call-broker, a.email-broker, a.cc-call, a.crm-btn-call, a.crm-btn-mail') : null;
    if (!a) return;
    if (a.hasAttribute('data-skip-dial') || a.closest('#panel-stops, .stop-sheet')) return;
    if (e._dialLogged) return;
    e._dialLogged = true;
    var rec = fromAnchor(a);
    var d = add(rec);
    if (d.kind === 'dial') arm(d);
  }

  function exportJson() {
    var blob = new Blob([JSON.stringify({ schema: 1, dials: live() }, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'blackram-dials.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function importJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data = null;
      try { data = JSON.parse(String(reader.result || '')); } catch (e) { data = null; }
      var rows = data && (data.dials || data);
      if (!Array.isArray(rows)) return;
      var map = {};
      all().forEach(function (d) { map[d.id] = d; });
      rows.forEach(function (raw) {
        if (!raw || !raw.id) return;
        if (raw.phone || raw.email || raw.tel) return;
        var d = clean(raw);
        var cur = map[d.id];
        if (!cur || (d.rev || 1) >= (cur.rev || 1)) {
          d.sentRev = 0;
          map[d.id] = d;
          enqueue(d);
        }
      });
      var list = [];
      Object.keys(map).forEach(function (id) { list.push(map[id]); });
      list.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
      save(list);
      ping();
      flush();
    };
    reader.readAsText(file);
  }

  function applyServer(entries) {
    var best = {};
    (entries || []).forEach(function (e) {
      if (!e || String(e.item_id || '').indexOf('dial-') !== 0) return;
      var n = parseNote(e.note);
      if (!n || !n.id) return;
      var rev = Number(n.rev) || 1;
      var cur = best[n.id];
      if (!cur || rev > cur.rev) best[n.id] = { n: n, at: e.at || '' };
    });
    var map = {};
    all().forEach(function (d) { map[d.id] = d; });
    Object.keys(best).forEach(function (id) {
      var s = best[id];
      var local = map[id];
      if (local && (local.rev || 1) > (Number(s.n.rev) || 1) && (local.sentRev || 0) < (local.rev || 1)) return;
      map[id] = fromNote(s.n, s.at);
    });
    var list = [];
    Object.keys(map).forEach(function (id) { list.push(map[id]); });
    list.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    save(list);
    ping();
  }
  function flush() {
    if (st.flushing) return;
    var q = queue();
    if (!q.length) return;
    var p = pin();
    if (!p) { st.syncMsg = ''; return; }
    var op = q[0];
    var sent = [];
    var body;
    if (op.op === 'add') {
      for (var i = 0; i < q.length && q[i].op === 'add' && sent.length < 20; i++) sent.push(q[i]);
      body = { pin: p, op: 'add', entries: sent.map(function (x) { return x.entry; }) };
    } else { sent = [op]; body = { pin: p, op: op.op, id: op.id }; }
    st.flushing = true;
    fetch(RELAY + '/maintenance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' })
      .then(function (resp) { return resp.json().catch(function () { return null; }).then(function (j) { return { resp: resp, j: j }; }); })
      .then(function (r) {
        var drop = false;
        if (r.resp.ok && r.j && r.j.ok) {
          drop = true;
          st.syncMsg = '';
          var list = all();
          sent.forEach(function (opn) {
            var n = opn.entry && parseNote(opn.entry.note);
            if (!n) return;
            list.forEach(function (d) { if (d.id === n.id && (d.sentRev || 0) < (Number(n.rev) || 1)) d.sentRev = Number(n.rev) || 1; });
          });
          save(list);
          if (r.j.data && r.j.data.entries) applyServer(r.j.data.entries);
        } else if (r.resp.status === 401) st.syncMsg = 'Wrong PIN. The log stays on this phone until the PIN is right.';
        else if (r.resp.status === 400 || r.resp.status === 404) { drop = true; st.syncMsg = 'The server rejected a dial log. It is still on this phone. Use Export.'; }
        else st.syncMsg = 'Offline. The log stays on this phone and will send later.';
        if (drop) {
          var dropIds = sent.map(function (x) { return x.entry ? x.entry.id : x.id; });
          setQueue(queue().filter(function (x) {
            var id = x.entry ? x.entry.id : x.id;
            return dropIds.indexOf(id) < 0;
          }));
        }
      })
      .catch(function () { st.syncMsg = 'Offline. The log stays on this phone and will send later.'; })
      .then(function () {
        st.flushing = false;
        ping();
        if (!queue().length || !pin()) return;
        if (st.syncMsg && (st.syncMsg.indexOf('Wrong PIN') === 0 || st.syncMsg.indexOf('rejected') >= 0)) return;
        setTimeout(flush, st.syncMsg && st.syncMsg.indexOf('Offline') === 0 ? 30000 : 40);
      });
  }
  function pull() {
    var p = pin();
    if (!p) return;
    fetch(RELAY + '/maintenance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p, op: 'list' }), cache: 'no-store' })
      .then(function (resp) { return resp.json().catch(function () { return null; }).then(function (j) { return { resp: resp, j: j }; }); })
      .then(function (r) {
        if (r.resp.ok && r.j && r.j.ok && r.j.data) applyServer(r.j.data.entries || []);
      })
      .catch(function () { /* keep the local log */ })
      .then(function () { flush(); });
  }

  function css() {
    if (document.getElementById('dk-css')) return;
    var s = document.createElement('style');
    s.id = 'dk-css';
    s.textContent = [
      '.dk{margin:14px 0;padding:14px;border:1px solid var(--c-line,#2e2940);border-radius:16px;background:var(--c-surface-1,#1a1726);display:flex;flex-direction:column;gap:10px}',
      '.dk-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px}',
      '.dk-h h2,.dk h3,.dk-card h2{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-weight:400;letter-spacing:.03em;text-transform:uppercase}',
      '.dk-h h2{font-size:22px;color:var(--c-text-1,#f4f1ea)}',
      '.dk-h span{font-family:"Archivo",system-ui,sans-serif;font-size:12px;color:var(--c-text-3,#b9b3cc)}',
      '.dk h3{font-size:16px;color:var(--c-text-1,#f4f1ea)}',
      '.dk-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.dk-grid-2{grid-template-columns:1fr 1fr}',
      '.dk-t{display:flex;flex-direction:column;gap:2px;padding:10px;border-radius:12px;background:var(--c-surface-2,#14111f);border:1px solid var(--c-line,#2e2940);text-align:left}',
      '.dk-t span{font-family:"Archivo",system-ui,sans-serif;font-size:12px;font-weight:600;color:var(--c-text-3,#b9b3cc)}',
      '.dk-t b{font-family:var(--font-display,"Archivo Black",sans-serif);font-size:26px;font-weight:400;letter-spacing:.02em;color:var(--num-yellow,#F2C94C);font-variant-numeric:tabular-nums;line-height:1.05}',
      '.dk-be,.dk-fine,.dk-who span,.dk-row span{font-family:"Archivo",system-ui,sans-serif}',
      '.dk-be{margin:0;font-size:14px;color:var(--c-text-1,#f4f1ea)}',
      '.dk-be b{color:var(--num-yellow,#F2C94C)}',
      '.dk-fine{margin:0;font-size:13px;line-height:1.35;color:var(--c-text-3,#b9b3cc)}',
      '.dk-row{display:flex;flex-direction:column;gap:1px;padding:8px 0;border-top:1px solid var(--c-line,#2e2940)}',
      '.dk-row b{font-family:"Archivo",system-ui,sans-serif;font-size:15px;font-weight:700;color:var(--c-text-1,#f4f1ea)}',
      '.dk-row span{font-size:12px;color:var(--c-text-3,#b9b3cc)}',
      '.dk-tools{display:flex;gap:8px}',
      '.dk-btn{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--c-line-strong,#3a3550);background:transparent;color:var(--c-text-1,#f4f1ea);font:700 14px "Archivo",system-ui,sans-serif;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}',
      '.dk-sheet{position:fixed;inset:0;z-index:3200;background:rgba(8,6,14,.72);display:flex;align-items:flex-end;justify-content:center}',
      '.dk-sheet[hidden]{display:none}',
      '.dk-card{width:min(560px,100%);max-height:92vh;overflow:auto;background:#161222;color:var(--c-text-1,#f4f1ea);border-radius:18px 18px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom,0px));box-sizing:border-box;border:1px solid #3a2d55}',
      '.dk-card-h{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.dk-card h2{font-size:22px}',
      '.dk-x{min-height:44px;min-width:64px;border:0;background:transparent;color:#c4b5fd;font:700 15px "Archivo",system-ui,sans-serif}',
      '.dk-who{display:flex;flex-direction:column;gap:2px;margin:8px 0}',
      '.dk-who b{font-family:var(--font-display,"Archivo Black",sans-serif);font-size:20px;font-weight:400;letter-spacing:.03em;text-transform:uppercase}',
      '.dk-who span{font-size:14px;color:var(--c-text-3,#b9b3cc)}',
      '.dk-outs,.dk-times{display:flex;flex-direction:column;gap:8px}',
      '.dk-outs button,.dk-times button,.dk-go{min-height:44px;border-radius:12px;border:1px solid #3a2d55;background:#221b33;color:#f4f1ea;font:700 16px "Archivo",system-ui,sans-serif;text-align:left;padding:0 12px}',
      '.dk-outs button[data-dk-out="booked"],.dk-go{background:#F2C94C;color:#1a1408;border-color:transparent;text-align:center}',
      '.dk-pick{display:flex;flex-direction:column;gap:4px;font:600 13px "Archivo",system-ui,sans-serif;color:#b9b3cc}',
      '.dk-pick input{min-height:44px;border-radius:12px;border:1px solid #3a2d55;background:#100d18;color:#f4f1ea;font:600 16px "Archivo",system-ui,sans-serif;padding:0 10px}'
    ].join('');
    document.head.appendChild(s);
  }

  function onAct(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-dial-act]') : null;
    if (!b) return;
    var act = b.getAttribute('data-dial-act');
    if (act === 'export') { e.preventDefault(); exportJson(); }
    if (act === 'import' && b.files && b.files[0]) importJson(b.files[0]);
  }

  function init() {
    css();
    migrate();
    document.addEventListener('click', onClick, true);
    document.addEventListener('click', onAct);
    document.addEventListener('change', onAct);
    document.addEventListener('visibilitychange', function () {
      if (!st.armed) return;
      if (document.hidden) st.armed.left = true;
      else cameBack();
    });
    window.addEventListener('focus', cameBack);
    pull();
    document.addEventListener('blackram:financials', pull);
  }

  window.BlackRamDials = {
    log: add,
    manual: manual,
    summary: summary,
    panel: panel,
    openPending: function () { if (st.armed) openSheet(st.armed.id); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

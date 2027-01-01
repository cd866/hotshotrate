/* Black Ram Logistics - Team and partner 360 pages.
   Roster of first-and-last-name cards (Claudio Dias, Ben Smokovich, Meshach Riley, Felix Onyango / Totni, Mike Piazza / Big Tex) styled like Driver 360.
   Meshach opens the existing Driver 360. Pay, capital, coverage dollars and any other
   money figures come ONLY from the PIN-gated relay /financials. The company EIN uses
   that same payload (company.ein), the way dispatch phone and email use dispatch.
   It is never stored in this repo. Public chips are roles, MC, lease rate, COI date,
   and dealer service notes. Penske sales phones and emails come ONLY from
   team_contacts on that same PIN payload. Other roster cards still keep no
   phone, email, address, DOB, license, card, or tax id numbers in this repo.
   Reuses Driver 360 .d3-* styles when present; does not edit driver360.js.
   Tiles reuse tiles.js (BlackRamTiles). Plain ASCII. */
(function () {
  'use strict';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var ART_V = '345';
  // v138: small lossless face crops (same pixels the old CSS crop showed) so the Team list
  // does not pull four full 1-1.8 MB portraits.
  var FACE_V = '345';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var PEOPLE = [
    {
      id: 'claudio',
      name: 'Claudio', full: 'Claudio Dias',
      group: 'partner',
      kick: 'Partner 360',
      role: 'Partner / owner | Dispatch, loads, finances, and back office',
      short: 'Owner | dispatch and back office',
      chips: ['1/3 partner', 'Driver'],
      art: 'brand/claudio-360.png?v=' + ART_V, w: 864, h: 1152,
      alt: 'Illustration of Claudio, gray hair and sunglasses, arms crossed in front of a white Audi RS Q8 at sunset.',
      duties: [
        { t: 'Dispatch', s: 'In-house', d: 'since Nov 1, 2026' },
        { t: 'Loads', s: 'Books them', d: 'company load board' },
        { t: 'Finances', s: 'Ledger', d: 'bills and reports' },
        { t: 'Back office', s: 'App + admin', d: 'day-to-day' }
      ],
      calls: [{ tone: 'ok', html: 'One-third member-owner of Sand Lily Pad LLC. Active driver on RAM 3500. No loads driven yet.' }],
      driver360: true,
      tbd: ['Formal title beyond partner / owner: TBD']
    },
    {
      id: 'ben',
      name: 'Ben', full: 'Ben Smokovich',
      group: 'partner',
      kick: 'Partner 360',
      role: 'Partner | Trailer capital and company paydowns',
      short: 'Partner | trailer capital',
      chips: ['1/3 partner', 'Trailer capital'],
      art: 'brand/ben-360.png?v=' + ART_V, w: 851, h: 1131,
      alt: 'Illustration of Ben in a tan coat, in front of the black Ram 3500 dually and Big Tex gooseneck at sunset.',
      duties: [
        { t: 'Trailer capital', s: 'Cash down', d: 'invoice minus financed' },
        { t: 'Card paydowns', s: 'As capital', d: 'company card payments' },
        { t: 'LLC / legal', s: 'Member fee', d: 'added Meshach' },
        { t: 'Day-to-day ops', s: 'TBD', d: 'role not on file' }
      ],
      calls: [{ tone: 'ok', html: 'One-third member-owner. Dollar amounts for capital sit behind the PIN, same as Finance.' }],
      tbd: ['Day-to-day operating role: TBD', 'Wyoming LLC formation amount: TBD (receipts pending)']
    },
    {
      id: 'meshach',
      name: 'Meshach', full: 'Meshach Riley',
      group: 'partner',
      kick: 'Driver 360',
      role: 'Driver and 1/3 partner | Black Ram Logistics',
      short: 'Driver + partner',
      chips: ['1/3 partner', 'Driver'],
      art: 'brand/meshach-360.png?v=' + ART_V, w: 858, h: 1150,
      alt: 'Illustration of Meshach, arms crossed, in front of the black Ram 3500 dually with the Big Tex gooseneck hitch at sunset.',
      driver360: true
    },
    {
      id: 'felix',
      name: 'Felix', full: 'Felix Onyango',
      group: 'carrier',
      kick: 'Carrier 360',
      role: 'Former carrier owner | Totni, past lease-on',
      short: 'Totni owner | past lease',
      chips: ['MC 1122113', 'past 13% cut', 'COI expired 12/10/26'],
      art: 'brand/felix-360.png?v=' + ART_V, w: 846, h: 1131,
      alt: 'Illustration of Felix in a dark suit, in front of a Ram and freight trucks at sunset.',
      duties: [
        { t: 'MC authority', s: '1122113', d: 'Totni MC' },
        { t: 'ELD', s: 'Included', d: 'under Totni' },
        { t: 'COI', s: '12/10/26', d: 'expired' },
        { t: 'Lease cut', s: '13%', d: 'historical' }
      ],
      calls: [{ tone: 'warn', html: 'Sand Lily Pad is no longer leased onto Totni. Past loads ran under that lease. Dispatch has been in-house since Nov 1, 2026.' }],
    },
    {
      id: 'vee',
      name: 'Vee', full: 'Ms. Vee',
      group: 'carrier',
      tag: 'Compliance',
      kick: 'Compliance 360',
      role: 'Past Totni title, registration and DOT compliance',
      short: 'Past Totni title and DOT',
      chips: ['Totni', 'Title work', 'DOT compliance'],
      art: 'brand/vee-360.png?v=' + ART_V, w: 768, h: 1024,
      alt: 'Illustration of Ms. Vee, glasses and locs, smiling, at a title and compliance office desk.',
      duties: [
        { t: 'Title work', s: 'Titles', d: 'truck and trailer paperwork' },
        { t: 'Registration', s: 'Vehicle + trailer', d: 'plates and renewals' },
        { t: 'DOT compliance', s: 'Filings', d: 'permits and records' }
      ],
      dutyTitle: 'Role',
      dutySub: 'past Totni title, registration and DOT',
      calls: [{ tone: 'ok', html: 'Past Totni title work, vehicle and trailer registration, and DOT compliance. Sand Lily Pad is no longer leased onto Totni. No phone or email for this person is stored in the public app.' }]
    },
    {
      id: 'esther',
      name: 'Esther', full: 'Esther',
      group: 'carrier',
      tag: 'Dispatch',
      kick: 'Dispatch 360',
      role: 'Past Totni dispatch',
      short: 'Past Totni dispatch',
      chips: ['Totni'],
      art: 'brand/esther-360.png?v=' + ART_V, w: 768, h: 1024,
      alt: 'Illustrated character of Esther, a dispatcher with a headset at a desk with load board screens.',
      duties: [
        { t: 'Dispatch', s: 'Totni', d: 'past load board' },
        { t: 'Carrier', s: 'Totni', d: 'past lease-on team' }
      ],
      dutyTitle: 'Role',
      dutySub: 'past Totni dispatch',
      calls: [{ tone: 'ok', html: 'Past Totni dispatch. Dispatch has been in-house since Nov 1, 2026. This card uses a fictional illustrated character, not a photograph. No phone or email for this person is stored in the public app.' }]
    },
    {
      id: 'mike',
      name: 'Mike', full: 'Mike Piazza',
      group: 'vendor',
      kick: 'Dealer 360',
      role: 'Trailer dealer | Big Tex Trailers (Tex Trailers)',
      short: 'Trailer dealer | Big Tex',
      chips: ['25GN-40D5A-MRBK', 'Gear oil 80/90', 'Axle maker TBD'],
      art: 'brand/mike-360.png?v=' + ART_V, w: 768, h: 1024,
      alt: 'Illustration of Mike in a black cap and polo, looking back over his shoulder from a Big Tex trailer at sunset.',
      duties: [
        { t: 'Sold us', s: '25GN', d: '40D5A-MRBK, 10/5/26' },
        { t: 'Gear oil', s: '80/90', d: 'change at 15,000 mi' },
        { t: 'Axle maker', s: 'TBD', d: 'for brake / bearing intervals' },
        { t: 'Dealer', s: 'Big Tex', d: 'Claudio calls it Tex Trailers' }
      ],
      dutyTitle: 'What he did for us',
      dutySub: 'vendor',
      calls: [{ tone: 'ok', html: 'Trailer dealer at Big Tex who sold us the 25GN gooseneck. Very knowledgeable. No phone or email for this person is stored in the public app.' }],
      tbd: ['Which maker builds the trailer axles (needed for brake and bearing intervals): TBD']
    },
    {
      id: 'cj',
      name: 'CJ', full: 'CJ',
      group: 'vendor',
      tag: 'Truck sales',
      kick: 'Truck sales 360',
      role: 'Truck sales - Mark Dodge',
      short: 'Truck sales - Mark Dodge',
      chips: ['Mark Dodge'],
      art: 'brand/cj-360.png?v=' + ART_V, w: 768, h: 1024,
      alt: 'Illustration of CJ in a red MARK polo standing in front of a black Ram 3500 dually at sunset.',
      duties: [
        { t: 'Truck sales', s: 'Mark Dodge', d: 'dealer sales' }
      ],
      dutyTitle: 'Role',
      dutySub: 'Mark Dodge',
      calls: [{ tone: 'ok', html: 'Truck sales at Mark Dodge. No phone or email for this person is stored in the public app.' }]
    },
    {
      id: 'christy',
      name: 'Christy', full: 'Christy',
      group: 'vendor',
      tag: 'Title and registration',
      kick: 'Title and registration 360',
      role: 'Title and registration - Mark Dodge',
      short: 'Title and registration - Mark Dodge',
      chips: ['Mark Dodge'],
      art: 'brand/christy-360.png?v=' + ART_V, w: 768, h: 1024,
      alt: 'Illustrated character of Christy, a blonde woman at a dealership title and registration desk.',
      duties: [
        { t: 'Title work', s: 'Mark Dodge', d: 'from the dealership' },
        { t: 'Registration', s: 'Mark Dodge', d: 'from the dealership' }
      ],
      dutyTitle: 'Role',
      dutySub: 'Mark Dodge',
      calls: [{ tone: 'ok', html: 'Title and registration at Mark Dodge. This card uses a fictional illustrated character, not a photograph. No phone or email for this person is stored in the public app.' }]
    },
    {
      id: 'cindy',
      name: 'Cindy', full: 'Cindy Escobar',
      group: 'vendor',
      tag: 'Commercial insurance',
      kick: 'Commercial insurance 360',
      role: 'Senior Producer - TAP Insurance Agency',
      short: 'Senior Producer - TAP Insurance Agency',
      chips: ['TAP Insurance', 'TX and OK', 'Hablo español'],
      art: 'brand/cindy-360.png?v=' + ART_V, w: 768, h: 1024,
      alt: 'Illustrated character of Cindy Escobar in a navy blazer at an insurance office desk.',
      duties: [
        { t: 'Licensed', s: 'TX and OK', d: 'commercial insurance' },
        { t: 'Our coverage', s: 'Sand Lily Pad', d: 'commercial insurance' },
        { t: 'Languages', s: 'Hablo español', d: 'Spanish' },
        { t: 'Office', s: 'Rhome, TX', d: 'TAP Insurance Agency' }
      ],
      dutyTitle: 'Role',
      dutySub: 'TAP Insurance Agency',
      calls: [{ tone: 'ok', html: 'Senior Producer at TAP Insurance Agency. Licensed in Texas and Oklahoma. Handles Sand Lily Pad\'s commercial insurance. Hablo español. Office in Rhome, TX. This card uses a fictional illustrated character, not a photograph. No phone or email for this person is stored in the public app.' }]
    },
    {
      id: 'penske-taylor-berkey',
      name: 'Taylor', full: 'Taylor Berkey',
      group: 'vendor',
      tag: 'Penske sales',
      kick: 'Penske sales 360',
      role: 'Senior Vehicle Sales Coordinator at Penske',
      short: 'Penske | International LT purchase',
      chips: ['Penske', 'International LT', '8 AM-5 PM ET'],
      contact: true,
      duties: [
        { t: 'Role', s: 'Sales coordinator', d: 'Penske vehicle sales' },
        { t: 'Purchase', s: 'International LT', d: 'main point of contact' },
        { t: 'Hours', s: '8 AM-5 PM', d: 'Eastern Time' }
      ],
      dutyTitle: 'Role',
      dutySub: 'Penske',
      jumpRole: 'Role',
      calls: [{ tone: 'ok', html: 'Main point of contact for the International LT purchase. Office hours 8 AM-5 PM ET. Phone and email open with the app PIN.' }]
    },
    {
      id: 'penske-tj',
      name: 'TJ', full: 'TJ',
      group: 'vendor',
      tag: 'Penske sales',
      kick: 'Penske sales 360',
      role: 'Vehicle Sales Representative at Penske',
      short: 'Penske | original LT sales rep',
      chips: ['Penske', 'International LT'],
      contact: true,
      duties: [
        { t: 'Role', s: 'Sales rep', d: 'Penske vehicle sales' },
        { t: 'Purchase', s: 'International LT', d: 'original sales rep' },
        { t: 'Handoff', s: 'Taylor Berkey', d: 'case handed over' }
      ],
      dutyTitle: 'Role',
      dutySub: 'Penske',
      jumpRole: 'Role',
      calls: [{ tone: 'ok', html: 'Original sales rep for the International LT purchase. Handed the case to Taylor Berkey. Last name is not on file. Phone and email open with the app PIN.' }]
    }
  ];


  var st = { teamOpen: false, who: null, feed: null, feedErr: '', fin: null, finErr: '', finLoading: false, fetchedAt: 0, teamFocus: null, personFocus: null, d3watch: null };

  function $(id) { return document.getElementById(id); }
  function person(id) { for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i].id === id) return PEOPLE[i]; return null; }
  function fullName(p) { return (p && (p.full || p.name)) || ''; }
  function initials(p) {
    var s = String(fullName(p) || '').replace(/^(Ms|Miss|Mrs|Mr)\.?\s+/i, '').trim();
    var parts = s.split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) {
      var w = parts[0];
      if (w.length <= 3) return w.toUpperCase();
      return (w.charAt(0) + w.charAt(1)).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }
  function bindFaceFallbacks(root) {
    if (!root) return;
    var imgs = root.querySelectorAll('img.tm-face-img, .d3-flip-front img');
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        function fail() {
          var wrap = img.closest('.tm-face, .d3-flip-front');
          if (wrap) wrap.classList.add('is-fallback');
          img.setAttribute('data-failed', '1');
        }
        img.addEventListener('error', fail);
        if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) fail();
      })(imgs[i]);
    }
  }
  function toggleFlip(el) {
    if (!el) return;
    var back = el.classList.toggle('is-back');
    el.setAttribute('aria-pressed', back ? 'true' : 'false');
    el.setAttribute('data-flipped', '1');
    var front = el.querySelector('.d3-flip-front, .tm-flip-front');
    var rear = el.querySelector('.d3-flip-back, .tm-flip-back');
    if (front) front.setAttribute('aria-hidden', back ? 'true' : 'false');
    if (rear) rear.setAttribute('aria-hidden', back ? 'false' : 'true');
    var fig = el.closest && el.closest('.d3-hero');
    if (fig) fig.classList.toggle('is-back', back);
  }
  function bindFlips(root) {
    if (!root || root._tmFlipBound) return;
    root._tmFlipBound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('.d3-flip, .tm-flip');
      if (!el || !root.contains(el)) return;
      e.preventDefault(); e.stopPropagation();
      toggleFlip(el);
    });
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest && e.target.closest('.d3-flip, .tm-flip');
      if (!el || !root.contains(el)) return;
      e.preventDefault(); e.stopPropagation();
      toggleFlip(el);
    });
  }
  function fullFor(n) { for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i].name === n) return PEOPLE[i].full || n; return n; }
  function groupLabel(p) { if (p.tag) return p.tag; return p.group === 'partner' ? 'Partner' : p.group === 'carrier' ? 'Carrier' : p.group === 'vendor' ? 'Dealer' : 'Team'; }
  function isOutside(p) { return p.group && p.group !== 'partner'; }
  function rosterList() {
    return PEOPLE.filter(function (p) { return p.group === 'partner'; }).concat(PEOPLE.filter(isOutside));
  }
  function rosterIndex(id) {
    var list = rosterList();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return i;
    return -1;
  }
  function parseTeamHash(raw) {
    var h = String(raw == null ? (typeof location !== 'undefined' ? location.hash : '') : raw).replace(/^#/, '').toLowerCase();
    if (h === 'team') return { list: true };
    var m = /^team\/([a-z0-9-]+)$/.exec(h);
    if (!m) return null;
    return person(m[1]) ? { id: m[1] } : { list: true };
  }
  var skipTeamHash = false;
  function writeTeamHash(path, mode) {
    var want = '#' + path;
    if (String(location.hash || '') === want) return;
    skipTeamHash = true;
    try {
      if (mode === 'replace') history.replaceState(null, '', want);
      else history.pushState({ brTeam: 1 }, '', want);
    } catch (e) { /* file:// */ }
    setTimeout(function () { skipTeamHash = false; }, 0);
  }
  function syncFromHash() {
    if (skipTeamHash) return;
    var rec = parseTeamHash();
    if (!rec) {
      if (st.teamOpen || st.who) closeTeam({ fromHash: true });
      return;
    }
    if (rec.id) openPerson(rec.id, { stay: true, fromHash: true });
    else { if (st.who) closePerson(); openTeam({ fromHash: true }); }
  }
  function goPerson(delta) {
    var list = rosterList();
    if (!list.length) return;
    var i = rosterIndex(st.who);
    if (i < 0) i = 0;
    var n = list[(i + delta + list.length) % list.length];
    if (n) openPerson(n.id, { stay: true });
  }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(Math.round(n)).toLocaleString('en-US'); return (n <= -0.5 ? '-$' : '$') + a; }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (n < -0.004 ? '-$' : '$') + a; }
  function n0(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function day(iso) { if (!iso) return '?'; var p = String(iso).slice(0, 10).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  function dayY(iso) { if (!iso) return '?'; var p = String(iso).slice(0, 10).split('-'); return Number(p[1]) + '/' + Number(p[2]) + '/' + String(p[0]).slice(2); }
  function pubLabel(s) { return String(s || '').replace(/\s*\.{2,}\s*\d{3,5}\b/g, '').replace(/Need from Claudio/gi, 'TBD'); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
  function pin() { try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); } catch (e) { return ''; } }
  function setPin(v) { try { if (v) localStorage.setItem(PIN_KEY, v); else localStorage.removeItem(PIN_KEY); } catch (e) { /* private mode */ } }
  function T() { return window.BlackRamTiles; }
  function ta(key, arg, label) { var t = T(); return t ? t.attrs(key, arg, label) : ''; }

  /* ---------- data ---------- */
  function loadFeed() {
    var A = window.BlackRamApp, f = A && A.getFeed ? A.getFeed() : null;
    if (f && f.months) { st.feed = f; return; }
    if (st.feedLoading) return;
    st.feedLoading = true;
    fetch('data/feed.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { st.feed = j; st.feedErr = ''; })
      .catch(function (e) { st.feedErr = 'Could not load the ledger (' + (e && e.message || 'offline') + ').'; })
      .then(function () { st.feedLoading = false; renderTeam(); renderPerson(); });
  }
  function finUsable(j) { return !!(j && (j.accounting || j.team_contacts)); }
  function finCache() { try { var c = sessionStorage.getItem(FIN_KEY); if (!c) return null; var j = JSON.parse(c); return finUsable(j) ? j : null; } catch (e) { return null; } }
  function loadFin(force) {
    var p = pin();
    if (!p) { st.fin = null; st.finErr = 'nopin'; return; }
    if (!st.fin) { var c = finCache(); if (c) { st.fin = c; st.finErr = ''; } }
    var needContacts = !!(st.who && person(st.who) && person(st.who).contact && st.fin && !st.fin.team_contacts);
    if (st.finLoading || (!force && !needContacts && st.fin && Date.now() - st.fetchedAt < 60000)) return;
    st.finLoading = true;
    fetch(RELAY + '/financials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p }), cache: 'no-store' })
      .then(function (resp) {
        return resp.json().catch(function () { return null; }).then(function (j) {
          if (resp.ok && j && j.ok && j.data) {
            st.fin = finUsable(j.data) ? j.data : null; st.finErr = st.fin ? '' : 'Pay data is not on the server yet.'; st.fetchedAt = Date.now();
            try { sessionStorage.setItem(FIN_KEY, JSON.stringify(j.data)); } catch (e) { /* ignore */ }
          } else if (resp.status === 401) { st.fin = null; st.finErr = 'wrongpin'; }
          else st.finErr = st.fin ? '' : 'Server error (' + resp.status + ').';
        });
      })
      .catch(function () { if (!st.fin) st.finErr = 'Offline. Try again when you have signal.'; })
      .then(function () { st.finLoading = false; renderTeam(); renderPerson(); });
  }

  function allLoads() {
    var out = [];
    ((st.feed && st.feed.months) || []).forEach(function (m) { (m.loads || []).forEach(function (l) { out.push(Object.assign({ _m: m.month }, l)); }); });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  function isDone(l) { return /deliver/i.test(l.status || ''); }
  function stats() {
    var L = allLoads(), done = L.filter(isDone);
    var s = { loads: done.length, all: L, done: done, loaded: 0, dead: 0, first: null, onTime: 0, onTimeProof: 0 };
    done.forEach(function (l) {
      s.loaded += Number(l.loaded_mi) || 0;
      s.dead += Number(l.empty_mi_est) || 0;
      if (!s.first || l.date < s.first) s.first = l.date;
      var due = l.delivery_date, got = l.delivered_date;
      if (got && due) { s.onTimeProof++; if (got <= due) s.onTime++; }
      else if (due) { if (String(l.status || '').toLowerCase().indexOf('deliver') >= 0) s.onTime++; }
    });
    return s;
  }

  /* ---------- shared UI bits (same classes as Driver 360) ---------- */
  function tile(label, big, sub, tone) {
    return '<div class="d3-t' + (tone ? ' d3-' + tone : '') + '"><span>' + esc(label) + '</span><b>' + big + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function card(id, title, sub, body) {
    return '<section class="d3-card" id="' + id + '"><div class="d3-ch"><h3>' + esc(title) + '</h3>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>' + body + '</section>';
  }
  function call(tone, html) { return '<p class="d3-call d3-' + tone + '">' + html + '</p>'; }
  function lockBox(what) {
    var bad = st.finErr === 'wrongpin';
    return '<div class="d3-lock"><p' + (bad ? ' class="d3-err"' : '') + '>' + (bad ? 'Wrong PIN. Try again.' : esc(what) + ' Enter the app PIN.') + '</p>' +
      '<form class="d3-pin" data-tm-pin="1" autocomplete="off"><input type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN"><button type="submit" class="btn primary">Unlock</button></form></div>';
  }
  var EIN_MASK = '\u2022\u2022-\u2022\u2022\u2022\u2022\u2022\u2022\u2022';
  function unlockedEin() {
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin' || !st.fin) return '';
    var c = st.fin.company;
    var ein = c && String(c.ein || '').trim();
    if (!/^\d{2}-\d{7}$/.test(ein || '')) return '';
    return ein;
  }
  function companyCard() {
    var ein = unlockedEin();
    var locked = !ein;
    var row = '<div class="tm-ein"><span>EIN</span><b>' + esc(ein || EIN_MASK) + '</b>' +
      '<button type="button" class="copy-btn" data-tm-ein-copy="1"' + (locked ? ' disabled' : '') + ' aria-label="Copy EIN">Copy</button></div>';
    var extra = '';
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin') {
      extra = (st.finErr === 'wrongpin' ? '<p class="d3-err">Wrong PIN.</p>' : '') +
        '<form class="d3-pin" data-tm-pin="1" autocomplete="off"><input type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN"><button type="submit" class="btn primary">Unlock</button></form>';
    } else if (!st.fin) {
      extra = '<p class="d3-fine">' + esc(st.finErr || 'Loading...') + '</p>';
    } else if (locked) {
      extra = '<p class="d3-fine">Not on the server yet.</p>';
    }
    return card('tm-company', 'Sand Lily Pad LLC', 'Company', row + extra);
  }
  function copyEin(btn) {
    var ein = unlockedEin();
    if (!ein) return;
    function done(ok) {
      if (!btn) return;
      btn.textContent = ok ? 'Copied' : 'Copy';
      setTimeout(function () { if (btn && btn.isConnected) btn.textContent = 'Copy'; }, 1200);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = ein;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ein).then(function () { done(true); }, fallback);
    } else fallback();
  }

  function partnerRec(name) {
    var P = (st.fin && st.fin.accounting && st.fin.accounting.partners) || [];
    for (var i = 0; i < P.length; i++) if (P[i].name === name) return P[i];
    return null;
  }
  function secCap(p) {
    if (p.group !== 'partner') return '';
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin') return card('tm-cap', 'Partner capital', 'PIN', lockBox('Partner capital is private.'));
    if (!st.fin) return card('tm-cap', 'Partner capital', 'PIN', '<p class="d3-fine">' + esc(st.finErr || 'Loading...') + '</p>');
    var P = (st.fin.accounting.partners || []), me = partnerRec(p.name);
    if (!me) return card('tm-cap', 'Partner capital', 'PIN', '<p class="d3-fine">No partner record found.</p>');
    var tot = P.reduce(function (s, x) { return s + (x.capital_total || 0); }, 0);
    var bars = P.slice().sort(function (a, b) { return b.capital_total - a.capital_total; }).map(function (x) {
      return '<div class="d3-crow' + (x.name === p.name ? ' me' : '') + '"><span>' + esc(fullFor(x.name)) + '</span><div class="d3-ctrack"><i style="width:' + (tot ? x.capital_total / tot * 100 : 0).toFixed(1) + '%"></i></div><b>' + m0(x.capital_total) + '</b></div>';
    }).join('');
    var rows = (me.capital || []).slice().reverse().map(function (c) {
      return '<div class="d3-ev"><span class="d3-evd">' + day(c.date) + '</span><span class="d3-evi d3-unk"></span><span class="d3-evm"><b>' + esc(pubLabel(c.label)) + '</b><small>' + m2(c.amount) + '</small></span></div>';
    }).join('');
    return card('tm-cap', 'Partner capital', esc(me.share || '1/3') + ' owner',
      '<div class="d3-grid d3-g2">' + tile('Put in', m2(me.capital_total), (me.capital || []).length + ' contributions') +
      tile('Share of capital', (tot ? Math.round(me.capital_total / tot * 100) : 0) + '%', 'of ' + m0(tot) + ' total') + '</div>' +
      '<div class="d3-cbars tl-tap"' + ta('tmacct', 'cap:' + p.name, 'Partner capital. Open ' + p.name + '\'s contributions') + '>' + bars + '</div>' +
      (rows ? '<div class="d3-tl">' + rows + '</div>' : '') +
      '<p class="d3-fine">Repaid (not a distribution): ' + m0(me.repaid_total || 0) + '. Distributions so far: ' + m0(me.dist_all || 0) + '.</p>');
  }
  function secShare(p) {
    if (p.group !== 'partner') return '';
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin') return card('tm-share', 'Profit share', 'PIN', lockBox('Profit share is private.'));
    if (!st.fin) return card('tm-share', 'Profit share', 'PIN', '<p class="d3-fine">' + esc(st.finErr || 'Loading...') + '</p>');
    var me = partnerRec(p.name);
    var D = (st.fin.accounting && st.fin.accounting.driver) || {};
    var rule = D.rule || 'Bills first, then driver pay from profit, then leftover split in thirds.';
    return card('tm-share', 'Profit share', '1/3 of leftover',
      '<div class="d3-grid d3-g3">' + tile('Share', esc((me && me.share) || '1/3'), 'after bills and driver pay') +
      tile('This month', m0(me && me.third_month), 'this month\'s third') +
      tile('All time', m0(me && me.dist_all), 'distributions') + '</div>' +
      call('ok', 'Order: bills first, then up to <b>' + m0(D.monthly || D.target || 3000) + '/mo</b> to Meshach from actual profit, then thirds among Claudio, Ben and Meshach. An unpaid remainder is not a debt.') +
      '<p class="d3-fine">' + esc(rule) + '</p>');
  }
  function secCompany(p) {
    if (p.id !== 'claudio' && p.id !== 'meshach') return '';
    var s = st.feed ? stats() : null;
    if (!s) return card('tm-co', 'Company loads', '', '<p class="d3-fine">' + esc(st.feedErr || 'Loading the ledger...') + '</p>');
    var ot = s.loads ? Math.round(s.onTime / s.loads * 100) : 0;
    var title = p.id === 'claudio' ? 'Company loads' : 'Loads (company ledger)';
    var sub = p.id === 'claudio' ? 'dispatched in-house' : 'same numbers as Scoreboard';
    return card('tm-co', title, sub,
      '<div class="d3-grid d3-g3">' + tile('Loads done', String(s.loads), s.first ? 'since ' + day(s.first) : '') +
      tile('Miles', n0(s.loaded + s.dead), n0(s.loaded) + ' loaded + ' + n0(s.dead) + ' DH') +
      tile('On time', ot + '%', 'per delivery date') + '</div>' +
      '<p class="d3-fine">Company totals from the public ledger, not a personal driving log' + (p.id === 'claudio' ? '. He books the loads; Meshach drives them.' : '.') + '</p>');
  }
  function secDuties(p) {
    if (!p.duties || !p.duties.length) return '';
    var title = p.dutyTitle || (p.group === 'carrier' ? 'What Totni provided' : 'Role');
    var sub = p.dutySub || (p.group === 'carrier' ? 'past lease-on' : p.group === 'vendor' ? 'Big Tex' : '1/3 owner');
    var body = '<div class="d3-grid d3-g2">' + p.duties.map(function (d) {
      return tile(d.t, esc(d.s || 'TBD'), d.d ? esc(d.d) : '');
    }).join('') + '</div>';
    var calls = (p.calls || []).map(function (c) { return call(c.tone, c.html); }).join('');
    var tbd = (p.tbd || []).length ? '<p class="d3-fine">' + p.tbd.map(function (x) { return esc(x); }).join(' | ') + '</p>' : '';
    return card('tm-role', title, sub, body + calls + tbd);
  }
  function secCoi(p) {
    if (p.id !== 'felix') return '';
    var left = daysBetween(todayIso(), '2026-12-10');
    var soon = left <= 14;
    var pub = '<div class="d3-grid d3-g2">' + tile('MC', '1122113', 'Totni authority') +
      tile('Lease cut', '13%', 'historical') +
      tile('COI expired', '12/10/26', left >= 0 ? (left + ' days left') : 'expired', soon ? 'bad' : '') +
      tile('Dispatch', 'In-house', 'since Nov 1') + '</div>';
    var priv;
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin') priv = lockBox('Coverage dollar amounts are private.');
    else if (!st.fin) priv = '<p class="d3-fine">' + esc(st.finErr || 'Loading...') + '</p>';
    else {
      var totni = (st.fin.insurance && st.fin.insurance.totni) || {};
      var lim = totni.limits || [];
      var rows = lim.map(function (row) {
        var label = row && row[0], val = row && row[1], ded = row && row[2];
        if (!label) return '';
        return '<div class="d3-ev"><span class="d3-evm"><b>' + esc(pubLabel(label)) + '</b><small>' + esc(pubLabel(val || 'TBD')) + (ded ? ' | ' + esc(pubLabel(ded)) : '') + '</small></span></div>';
      }).join('');
      priv = '<p class="d3-fine">' + esc(totni.insurer || 'Insurer on file') + (totni.start && totni.end ? ' | ' + dayY(totni.start) + ' to ' + dayY(totni.end) : '') + '</p>' +
        (rows ? '<div class="d3-tl">' + rows + '</div>' : '<p class="d3-fine">Coverage details not on the financials payload.</p>');
    }
    return card('tm-coi', 'Carrier facts', 'Totni', pub + priv);
  }
  function teamContact(id) {
    var bag = st.fin && st.fin.team_contacts && st.fin.team_contacts.contacts;
    var rec = bag && bag[id];
    return rec && typeof rec === 'object' ? rec : null;
  }
  function telHref(c) {
    var raw = (c && (c.tel || c.phone)) || '';
    var n = String(raw).replace(/[^\d+]/g, '');
    return n ? 'tel:' + n : '';
  }
  function mailHref(email) {
    var e = String(email || '').trim();
    return e ? 'mailto:' + encodeURIComponent(e) : '';
  }
  function kvRow(label, valueHtml) {
    return '<div class="tm-kv"><span>' + esc(label) + '</span><b>' + valueHtml + '</b></div>';
  }
  function secContact(p) {
    if (!p.contact) return '';
    if (!pin() || st.finErr === 'wrongpin' || st.finErr === 'nopin') {
      return card('tm-contact', 'Contact', 'PIN', lockBox('Phone and email are private.'));
    }
    if (st.finLoading && !st.fin) return card('tm-contact', 'Contact', 'PIN', '<p class="d3-fine">Loading...</p>');
    if (!st.fin) return card('tm-contact', 'Contact', 'PIN', '<p class="d3-fine">' + esc(st.finErr || 'Loading...') + '</p>');
    var c = teamContact(p.id);
    if (!c) return card('tm-contact', 'Contact', 'PIN', '<p class="d3-fine">No private contact on file.</p>');
    var rows = '';
    if (c.contact_name) rows += kvRow('Name', esc(c.contact_name));
    if (c.company) rows += kvRow('Company', esc(c.company));
    if (c.role) rows += kvRow('Role', esc(c.role));
    var tel = telHref(c);
    var phoneLabel = c.phone || c.tel || '';
    if (tel && phoneLabel) rows += kvRow('Phone', '<a class="tm-link" href="' + esc(tel) + '">' + esc(phoneLabel) + '</a>');
    var mail = mailHref(c.email);
    if (mail) rows += kvRow('Email', '<a class="tm-link" href="' + esc(mail) + '">' + esc(c.email) + '</a>');
    var alts = Array.isArray(c.alternate_emails) ? c.alternate_emails : [];
    alts.forEach(function (em, i) {
      var href = mailHref(em);
      if (!href) return;
      rows += kvRow(alts.length > 1 ? ('Alt email ' + (i + 1)) : 'Alt email', '<a class="tm-link" href="' + esc(href) + '">' + esc(em) + '</a>');
    });
    if (c.hours) rows += kvRow('Hours', esc(c.hours));
    var none = !(tel && phoneLabel) && !mail;
    var note = c.note ? '<p class="d3-fine">' + esc(c.note) + '</p>' : '';
    var missing = none ? '<p class="d3-fine">No phone or email is on file.</p>' : '';
    return card('tm-contact', 'Contact', 'PIN', (rows || '') + missing + note +
      '<p class="d3-fine">Email opens a draft only and does not send.</p>');
  }
  function secHero(p, s) {
    var chips = (p.chips || []).map(function (c) { return '<span class="d3-chip">' + esc(c) + '</span>'; }).join('');
    if (p.group === 'partner' && s && s.loads && (p.id === 'claudio' || p.id === 'meshach')) {
      chips += '<span class="d3-chip">' + s.loads + ' company loads</span><span class="d3-chip">' + n0(s.loaded + s.dead) + ' mi</span>';
    }
    var front = p.art
      ? '<div class="d3-flip-front"><img src="' + esc(p.art) + '" width="' + (p.w || 864) + '" height="' + (p.h || 1152) + '" alt="' + esc(p.alt) + '" decoding="async" draggable="false"><span class="d3-initials" aria-hidden="true">' + esc(initials(p)) + '</span>'
      : '<div class="d3-flip-front is-fallback"><span class="d3-initials" aria-hidden="true">' + esc(initials(p)) + '</span>';
    return '<figure class="d3-hero">' +
      '<div class="d3-flip" role="button" tabindex="0" aria-pressed="false" aria-label="Flip portrait of ' + esc(fullName(p)) + '">' +
      '<div class="d3-flip-inner">' +
      front +
      '<span class="d3-flip-hint" aria-hidden="true">Tap to flip</span></div>' +
      '<div class="d3-flip-back" aria-hidden="true"><span class="d3-flip-kicker">BLACK RAM</span><span class="d3-flip-sub">LOGISTICS</span><i class="d3-flip-rule"></i>' +
      '<span class="d3-flip-name">' + esc(fullName(p)) + '</span><span class="d3-flip-role">' + esc(p.role) + '</span>' +
      '<span class="d3-flip-co">SAND LILY PAD LLC</span></div></div></div>' +
      '<figcaption><span class="d3-kick">' + esc(p.kick) + '</span><b>' + esc(fullName(p)) + '</b><span class="d3-role">' + esc(p.role) + '</span>' +
      '<span class="d3-chips">' + chips + '</span></figcaption></figure>';
  }

  /* ---------- Team roster ---------- */
  function rosterCard(p, s) {
    var extra = '';
    if (p.id === 'meshach' && s) {
      extra = '<span class="tm-cs"><span><b>' + s.loads + '</b>loads</span><span><b>' + n0(s.loaded) + '</b>loaded mi</span></span>';
    } else if (p.id === 'felix') {
      var left = daysBetween(todayIso(), '2026-12-10');
      extra = '<span class="tm-cs"><span><b>past</b>lease</span><span><b>' + (left >= 0 ? left + 'd' : 'exp') + '</b>COI</span></span>';
    } else if (p.id === 'mike') {
      extra = '<span class="tm-cs"><span><b>25GN</b>sold</span><span><b>15k</b>gear oil</span></span>';
    } else if (p.id === 'penske-taylor-berkey') {
      extra = '<span class="tm-cs"><span><b>LT</b>purchase</span><span><b>8-5</b>ET</span></span>';
    } else if (p.id === 'penske-tj') {
      extra = '<span class="tm-cs"><span><b>LT</b>original</span></span>';
    } else if (p.group === 'partner') {
      extra = '<span class="tm-cs"><span><b>1/3</b>owner</span></span>';
    }
    var face = p.art
      ? '<span class="tm-face is-' + p.id + '"><img class="tm-face-img" src="' + esc('brand/face-' + p.id + '.png?v=' + FACE_V) + '" alt="" width="72" height="72" decoding="async" draggable="false"><span class="tm-initials" aria-hidden="true">' + esc(initials(p)) + '</span></span>'
      : '<span class="tm-face is-' + p.id + ' is-fallback"><span class="tm-initials" aria-hidden="true">' + esc(initials(p)) + '</span></span>';
    return '<button type="button" class="tm-card" data-tm-open="' + p.id + '" aria-label="' + esc(fullName(p)) + ', ' + esc(p.short) + '. Open 360">' +
      '<span class="tm-flip" role="button" tabindex="0" aria-pressed="false" aria-label="Flip portrait of ' + esc(fullName(p)) + '">' +
      '<span class="tm-flip-inner">' +
      '<span class="tm-flip-front">' + face + '</span>' +
      '<span class="tm-flip-back" aria-hidden="true"><b>' + esc(fullName(p)) + '</b><small>' + esc(p.short) + '</small></span>' +
      '</span></span>' +
      '<span class="tm-meta"><b>' + esc(fullName(p)) + '</b></span>' +
      extra + '<span class="d3-tchev" aria-hidden="true"></span></button>';
  }
  function renderTeam() {
    if (!st.teamOpen) return;
    var h = teamHost(), sc = h.querySelector('.d3-scroll'), top = sc ? sc.scrollTop : 0;
    var s = st.feed ? stats() : null;
    var partners = PEOPLE.filter(function (p) { return p.group === 'partner'; }).map(function (p) { return rosterCard(p, s); }).join('');
    var outside = PEOPLE.filter(isOutside).map(function (p) { return rosterCard(p, s); }).join('');
    var body = '<div class="tm-intro"><span class="d3-kick">Sand Lily Pad LLC</span><b>Black Ram Logistics</b><span class="d3-role">Hotshot | not currently leased onto Totni</span></div>' +
      companyCard() +
      '<h3 class="tm-h">Partners</h3><div class="tm-list">' + partners + '</div>' +
      '<h3 class="tm-h">Outside partners</h3><div class="tm-list">' + outside + '</div>' +
      '<p class="tm-about"><button type="button" class="about-btn" id="tm-about">About Us</button></p>';
    h.innerHTML = '<div class="d3-bar"><button type="button" class="d3-back" data-tm-close="1" aria-label="Close Team">Back</button><b>Team</b><span>Sand Lily Pad</span></div><div class="d3-scroll">' + body + '</div>';
    var ns = h.querySelector('.d3-scroll'); if (ns) ns.scrollTop = top;
    bindFaceFallbacks(h);
  }
  function teamHost() {
    var h = $('tm-view');
    if (h) return h;
    h = document.createElement('div'); h.id = 'tm-view'; h.className = 'tm-view'; h.hidden = true;
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Team');
    document.body.appendChild(h);
    h.addEventListener('click', function (e) {
      var copy = e.target.closest('[data-tm-ein-copy]');
      if (copy) { e.preventDefault(); copyEin(copy); return; }
      if (e.target.closest('[data-tm-close]')) { closeTeam(); return; }
      if (e.target.closest('#tm-about')) {
        if (window.BlackRamApp && window.BlackRamApp.openAbout) window.BlackRamApp.openAbout();
        return;
      }
      if (e.target.closest('.tm-flip, .d3-flip')) return;
      var open = e.target.closest('[data-tm-open]');
      if (open) openPerson(open.getAttribute('data-tm-open'));
    });
    h.addEventListener('submit', function (e) {
      var f = e.target.closest('[data-tm-pin]'); if (!f) return;
      e.preventDefault();
      var v = (f.querySelector('input').value || '').trim(); if (!v) return;
      setPin(v); st.fin = null; st.finErr = ''; loadFin(true); renderTeam();
    });
    bindFlips(h);
    return h;
  }

  /* ---------- Person 360 ---------- */
  function renderPerson() {
    if (!st.who) return;
    var p = person(st.who); if (!p) return;
    var h = personHost(), sc = h.querySelector('.d3-scroll'), top = sc ? sc.scrollTop : 0;
    stopOrbit(h);
    var s = st.feed ? stats() : null;
    var jump = [['tm-role', p.jumpRole || (p.id === 'felix' ? 'Provides' : (p.group === 'vendor' ? 'Trailer' : 'Role'))]];
    if (p.id === 'claudio' || p.id === 'meshach') jump.push(['tm-co', 'Loads']);
    if (p.group === 'partner') { jump.push(['tm-cap', 'Capital']); jump.push(['tm-share', 'Share']); }
    if (p.id === 'felix') jump.push(['tm-coi', 'Carrier']);
    if (p.contact) jump.push(['tm-contact', 'Contact']);
    var body = secHero(p, s) +
      (p.driver360 ? '<p class="d3-call d3-ok"><button type="button" class="btn primary" data-tm-driver="1">Open Driver 360</button></p>' : '') +
      (jump.length ? '<nav class="d3-jump">' + jump.map(function (j) { return '<a href="#' + j[0] + '" data-tm-jump="' + j[0] + '">' + j[1] + '</a>'; }).join('') + '</nav>' : '') +
      secDuties(p) + secContact(p) + secCompany(p) + secCap(p) + secShare(p) + secCoi(p);
    var list = rosterList();
    var idx = rosterIndex(p.id);
    var pos = (idx >= 0 ? (idx + 1) : 1) + ' / ' + list.length;
    var chevL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M15 5L8 12l7 7"/></svg>';
    var chevR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>';
    h.innerHTML = '<div class="d3-bar"><button type="button" class="d3-back" data-p360-close="1" aria-label="Back to Team">Back</button><b>' + esc(p.name) + '</b><span class="p360-pos" aria-live="polite">' + esc(pos) + '</span></div>' +
      '<button type="button" class="p360-prev" data-p360-prev="1" aria-label="Previous teammate">' + chevL + '</button>' +
      '<button type="button" class="p360-next" data-p360-next="1" aria-label="Next teammate">' + chevR + '</button>' +
      '<div class="d3-scroll">' + body + '</div>';
    var same = h.getAttribute('data-who') === p.id;
    h.setAttribute('data-who', p.id);
    var ns = h.querySelector('.d3-scroll'); if (ns) ns.scrollTop = same ? top : 0;
    bindFlips(h);
    bindFaceFallbacks(h);
    h.querySelectorAll('[data-tm-jump]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); var t = $(a.getAttribute('data-tm-jump')); if (t && ns) ns.scrollTo({ top: t.offsetTop - 56, behavior: 'smooth' }); });
    });
    h.setAttribute('aria-label', p.kick + ': ' + fullName(p));
  }
  function stopOrbit(h) {
    var f = h && h.querySelector('.d3-hero');
    if (f && f._orb && f._orb.raf) { cancelAnimationFrame(f._orb.raf); f._orb.raf = 0; }
  }
  function bindPersonSwipe(h) {
    if (!h || h._swipeBound) return;
    h._swipeBound = true;
    var x0 = 0, y0 = 0, on = false, axis = 0;
    h.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { on = false; return; }
      if (e.target.closest('input, textarea, button, a, select, [data-p360-prev], [data-p360-next], [data-p360-close]')) return;
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      on = true;
      axis = 0;
    }, { passive: true });
    h.addEventListener('touchmove', function (e) {
      if (!on) return;
      var dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (!axis) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        axis = Math.abs(dx) > Math.abs(dy) ? 1 : -1;
      }
      if (axis === 1 && e.cancelable) e.preventDefault();
    }, { passive: false });
    h.addEventListener('touchend', function (e) {
      if (!on) return;
      on = false;
      if (axis !== 1) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (dx > 56) goPerson(-1);
      else if (dx < -56) goPerson(1);
    });
  }
  function personHost() {
    var h = $('p360-view');
    if (h) return h;
    h = document.createElement('div'); h.id = 'p360-view'; h.className = 'd3-view p360-view'; h.hidden = true;
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Partner 360');
    document.body.appendChild(h);
    h.addEventListener('click', function (e) {
      if (e.target.closest('[data-p360-close]')) { closePerson(); writeTeamHash('team', 'replace'); return; }
      if (e.target.closest('[data-p360-prev]')) { goPerson(-1); return; }
      if (e.target.closest('[data-p360-next]')) { goPerson(1); return; }
      if (e.target.closest('[data-tm-driver]')) { openDriver(st.who || 'meshach'); return; }
    });
    bindPersonSwipe(h);
    h.addEventListener('submit', function (e) {
      var f = e.target.closest('[data-tm-pin]'); if (!f) return;
      e.preventDefault();
      var v = (f.querySelector('input').value || '').trim(); if (!v) return;
      setPin(v); st.fin = null; st.finErr = ''; loadFin(true); renderPerson();
    });
    bindFlips(h);
    return h;
  }

  function openCap(name) {
    var Acc = window.BlackRamAccounting;
    if (Acc && Acc.drill) { Acc.drill('cap:' + name); return; }
    var t = T(); if (t) { closePerson(); closeTeam(); t.jump('ac-partners', 'acct'); }
  }

  /* ---------- open / close ---------- */
  function showTeamLayer() {
    var h = teamHost();
    h.hidden = false;
    document.documentElement.classList.add('tm-noscroll');
  }
  function openTeam(opts) {
    st.teamOpen = true;
    if (!(opts && opts.fromHash)) st.teamFocus = document.activeElement;
    loadFeed(); loadFin(false);
    showTeamLayer();
    renderTeam();
    if (!(opts && (opts.fromHash || opts.silentHash)) && !parseTeamHash()) writeTeamHash('team', 'push');
    if (!(opts && opts.silentHash)) {
      var b = teamHost().querySelector('.d3-back'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }
    }
  }
  function closeTeam(opts) {
    if (st.who) closePerson();
    if (!st.teamOpen) return;
    st.teamOpen = false;
    var h = $('tm-view'); if (h) { h.hidden = true; h.innerHTML = ''; }
    document.documentElement.classList.remove('tm-noscroll');
    if (!(opts && opts.fromHash) && parseTeamHash()) {
      var name = document.documentElement.getAttribute('data-tab') || 'today';
      if (name === 'check' && document.documentElement.classList.contains('br-ourrig')) name = 'today';
      writeTeamHash(name, 'replace');
    }
    if (st.teamFocus && st.teamFocus.focus && document.contains(st.teamFocus)) { try { st.teamFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function openPerson(id, opts) {
    var p = person(id); if (!p) return;
    if (!st.teamOpen) openTeam({ silentHash: true, fromHash: !!(opts && opts.fromHash) });
    if (p.driver360 && !(opts && (opts.stay || opts.fromHash))) { openDriver(p.id); return; }
    st.who = p.id;
    if (!(opts && opts.fromHash)) st.personFocus = document.activeElement;
    loadFeed(); loadFin(!!(p.contact && pin() && (!st.fin || !st.fin.team_contacts)));
    var h = personHost(); h.hidden = false; renderPerson();
    document.documentElement.classList.add('tm-noscroll');
    if (!(opts && (opts.fromHash || opts.stay))) {
      var b = h.querySelector('.d3-back'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }
    }
    if (!(opts && opts.fromHash)) writeTeamHash('team/' + p.id, 'push');
  }
  function closePerson() {
    if (!st.who) return;
    st.who = null;
    var h = $('p360-view'); if (h) { stopOrbit(h); h.hidden = true; h.innerHTML = ''; h.removeAttribute('data-who'); }
    if (st.teamOpen) showTeamLayer();
    if (st.personFocus && st.personFocus.focus && document.contains(st.personFocus)) { try { st.personFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function openDriver(who) {
    var tm = $('tm-view'); if (tm) tm.hidden = true;
    function go() {
      if (window.BlackRamDriver) window.BlackRamDriver.open({ who: who || 'meshach' });
      watchDriver();
    }
    if (window.BlackRamLoadTabScripts) window.BlackRamLoadTabScripts('driver', go);
    else go();
  }
  function openMeshach() { openDriver('meshach'); }
  function watchDriver() {
    if (st.d3watch) { try { st.d3watch.disconnect(); } catch (e) { /* ignore */ } st.d3watch = null; }
    var d = $('d3-view');
    if (!d) { if (st.teamOpen) showTeamLayer(); return; }
    var obs = new MutationObserver(function () {
      if (d.hidden) {
        obs.disconnect(); st.d3watch = null;
        if (st.teamOpen) showTeamLayer();
      }
    });
    obs.observe(d, { attributes: true, attributeFilter: ['hidden'] });
    st.d3watch = obs;
  }

  /* ---------- css: reuse d3-* if Driver 360 already injected it; plus team roster ---------- */
  function ensureD3css() {
    if ($('d3-css') && $('d3-css').getAttribute('data-d3-full') === '1') return;
    if ($('d3-css')) return;
    if (window.BlackRamDriver && typeof window.BlackRamDriver === 'object') {
      /* Driver 360 inits on DOMContentLoaded and owns #d3-css. If it has not run yet,
         copy is not needed: we wait a tick, then inject a compatible subset if still missing. */
    }
    var s = document.createElement('style'); s.id = 'd3-css';
    s.textContent =
      'html.d3-noscroll,html.d3-noscroll body{overflow:hidden}' +
      '.d3-view{position:fixed;inset:0;z-index:2650;background:var(--c-bg);display:flex;flex-direction:column;color:var(--c-text-1)}' +
      '.d3-bar{display:flex;align-items:center;gap:10px;min-height:52px;padding:calc(env(safe-area-inset-top,0px) + 6px) 12px 6px;background:var(--c-surface-1);border-bottom:1px solid var(--c-line)}.d3-bar b{font-size:16px;font-weight:900}.d3-bar span{margin-left:auto;color:var(--c-text-3);font-size:12px;font-weight:800}' +
      '.d3-back{min-height:40px;min-width:64px;border-radius:var(--radius-pill,999px);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-weight:800;font-size:14px}' +
      '.d3-scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 12px calc(env(safe-area-inset-bottom,0px) + var(--bnav-h,64px) + 28px);max-width:560px;width:100%;margin:0 auto;box-sizing:border-box;display:flex;flex-direction:column;gap:12px}' +
      '.d3-scroll>*{flex-shrink:0}' +
      '.d3-hero{position:relative;margin:0;border-radius:14px;overflow:hidden;border:1px solid var(--c-line);aspect-ratio:3/4;background:#2a1a33}.d3-hero{isolation:isolate}.d3-hero figcaption{z-index:2;pointer-events:none}.d3-flip{position:absolute;inset:0;z-index:1;overflow:hidden;border-radius:inherit;perspective:1200px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.d3-flip-inner{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .6s ease;pointer-events:none}.d3-flip.is-back .d3-flip-inner{transform:rotateY(180deg)}.d3-flip-front,.d3-flip-back{position:absolute;inset:0;overflow:hidden;border-radius:inherit;backface-visibility:hidden;-webkit-backface-visibility:hidden;pointer-events:none}.d3-flip-front{display:block;background:#2a1a33;transform:rotateY(0deg)}.d3-flip-front img{display:block;width:100%;height:100%;object-fit:cover;object-position:center;border:0;outline:0;box-shadow:none;padding:0;margin:0;background:transparent;-webkit-user-drag:none;pointer-events:none}.d3-flip-back{transform:rotateY(180deg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:24px 18px;box-sizing:border-box;text-align:center;background:linear-gradient(180deg,#1b1424 0%,#0f0d17 100%);color:#F5F1E6;box-shadow:inset 0 0 0 6px #D4A62A,inset 0 0 0 9px rgba(242,201,76,.35)}.d3-flip-kicker{font-size:28px;font-weight:900;letter-spacing:.08em;line-height:1.05;color:#F5F1E6}.d3-flip-sub{font-size:13px;font-weight:800;letter-spacing:.28em;color:#D4A62A;margin-top:4px}.d3-flip-rule{display:block;width:42%;height:3px;margin:14px auto 16px;background:#D4A62A;border-radius:2px}.d3-flip-name{font-size:22px;font-weight:900;letter-spacing:.04em;color:#F2C94C;line-height:1.15;overflow-wrap:break-word;max-width:90%}.d3-flip-back .d3-flip-role{font-size:12px;font-weight:700;color:#c8c4d6;line-height:1.3;max-width:90%;margin-top:6px}.d3-flip-co{position:absolute;left:18px;right:18px;bottom:22px;font-size:11px;font-weight:800;letter-spacing:.08em;color:#9a96ad}.d3-flip-hint{position:absolute;left:50%;top:14px;transform:translateX(-50%);z-index:1;padding:5px 10px;border-radius:999px;background:rgba(15,13,23,.72);color:#F2C94C;font-size:11px;font-weight:800;letter-spacing:.04em;pointer-events:none;white-space:nowrap}.d3-flip.is-back .d3-flip-hint,.d3-flip[data-flipped] .d3-flip-hint{opacity:0;pointer-events:none}.d3-hero.is-back figcaption{opacity:0;visibility:hidden;pointer-events:none}@media (prefers-reduced-motion:reduce){.d3-flip-inner{transition:none;transform:none!important}.d3-flip-front,.d3-flip-back{backface-visibility:visible;-webkit-backface-visibility:visible;transition:opacity .15s ease}.d3-flip-back{transform:none;opacity:0}.d3-flip.is-back .d3-flip-front{opacity:0}.d3-flip.is-back .d3-flip-back{opacity:1}}' +
      '.d3-hero figcaption{position:absolute;left:0;right:0;bottom:0;padding:48px 14px 14px;background:linear-gradient(180deg,rgba(15,13,23,0),rgba(15,13,23,.78) 45%,rgba(15,13,23,.95));display:flex;flex-direction:column;gap:2px}' +
      '.d3-kick{font-family:"Archivo",system-ui,sans-serif;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--c-gold);line-height:1.2}.d3-hero figcaption>b{font-family:var(--font-display,"Archivo Black",sans-serif);font-size:40px;font-weight:400;line-height:.95;letter-spacing:.03em;text-transform:uppercase;font-synthesis:none;overflow-wrap:break-word}.d3-role{font-size:13px;font-weight:700;color:var(--c-text-2)}' +
      '.d3-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.d3-chip{font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(242,201,76,.16);color:var(--c-gold);border:1px solid rgba(242,201,76,.35)}' +
      '.d3-jump{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.d3-jump a{flex:0 0 auto;padding:6px 12px;border-radius:999px;background:var(--c-surface-2);border:1px solid var(--c-line);color:var(--c-text-2);font-size:12px;font-weight:800;text-decoration:none}' +
      '.d3-card{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:10px}' +
      '.d3-ch{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.d3-ch h3{margin:0;font-size:17px;font-weight:900}.d3-ch span{font-size:12px;font-weight:800;color:var(--c-text-3)}' +
      '.d3-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.d3-g3{grid-template-columns:repeat(3,minmax(0,1fr))}.d3-g2{grid-template-columns:repeat(2,minmax(0,1fr))}' +
      '.d3-t{position:relative;display:flex;flex-direction:column;gap:2px;padding:10px 22px 10px 10px;border-radius:10px;background:var(--c-surface-2);border:1px solid var(--c-line);min-width:0}' +
      '.d3-t span{font-size:11px;font-weight:800;color:var(--c-text-3);text-transform:uppercase;letter-spacing:.04em}.d3-t b{font-size:21px;font-weight:900;line-height:1.1;color:var(--num-yellow,var(--c-gold,#F2C94C))}.d3-t small{font-size:11px;font-weight:700;color:var(--c-text-3);line-height:1.25}' +
      '.d3-g3 .d3-t b{font-size:18px}.d3-t.d3-good b{color:var(--c-take)}.d3-t.d3-bad b{color:#FCA5A5}' +
      '.d3-call{margin:0;padding:8px 10px;border-radius:10px;font-size:13px;line-height:1.35;border-left:3px solid}.d3-call.d3-ok{background:rgba(52,211,153,.08);border-color:var(--c-take)}.d3-call.d3-warn{background:rgba(251,191,36,.08);border-color:var(--c-maybe)}' +
      '.d3-fine{margin:0;font-size:11.5px;line-height:1.4;color:var(--c-text-3)}.d3-foot{text-align:center;padding:4px 8px}' +
      '.d3-cbars{display:flex;flex-direction:column;gap:6px;padding:4px 0}.d3-crow{display:grid;grid-template-columns:70px 1fr 64px;align-items:center;gap:8px;font-size:13px;font-weight:800;color:var(--c-text-2)}.d3-crow b{text-align:right;color:var(--c-text-1)}.d3-ctrack{height:12px;border-radius:999px;background:var(--c-surface-3);overflow:hidden}.d3-ctrack i{display:block;height:100%;background:#6d6787;border-radius:999px}.d3-crow.me{color:var(--c-gold)}.d3-crow.me .d3-ctrack i{background:var(--c-gold)}' +
      '.d3-lock{display:flex;flex-direction:column;gap:8px}.d3-lock p{margin:0;font-size:13px;color:var(--c-text-2)}.d3-err{color:#FCA5A5!important;font-weight:800}.d3-pin{display:flex;gap:8px}.d3-pin input{flex:1;min-width:0;min-height:var(--tap);padding:0 12px;border-radius:var(--radius-sm);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-size:16px}.d3-pin .btn{flex:0 0 96px;min-height:var(--tap)}' +
      '.d3-tl{display:flex;flex-direction:column;gap:6px}.d3-ev{position:relative;display:flex;align-items:flex-start;gap:10px;padding:9px 26px 9px 10px;border-radius:10px;background:var(--c-surface-2);border:1px solid var(--c-line)}' +
      '.d3-evd{flex:0 0 38px;font-weight:900;font-size:13px}.d3-evi{flex:0 0 10px;height:10px;border-radius:50%;margin-top:4px}.d3-evi.d3-warn{background:var(--c-maybe)}.d3-evi.d3-unk{background:#6d6787}.d3-evm{display:flex;flex-direction:column;gap:2px;min-width:0}.d3-evm b{font-size:14px}.d3-evm small{font-size:12px;color:var(--c-text-3);line-height:1.3}' +
      '.d3-tchev{flex:0 0 auto;display:inline-block;width:8px;height:8px;margin:0 4px 0 2px;border-right:2px solid var(--c-text-3);border-bottom:2px solid var(--c-text-3);transform:rotate(-45deg)}';
    document.head.appendChild(s);
  }
  function css() {
    ensureD3css();
    if ($('tm-css')) return;
    var s = document.createElement('style'); s.id = 'tm-css';
    s.textContent =
      'html.tm-noscroll,html.tm-noscroll body{overflow:hidden}' +
      '.tm-view{position:fixed;inset:0;z-index:2645;background:var(--c-bg);display:flex;flex-direction:column;color:var(--c-text-1)}' +
      '.p360-view{z-index:2660;touch-action:pan-y}' +
      '.p360-pos{margin-left:auto;font-variant-numeric:tabular-nums;font-size:13px;font-weight:800;color:var(--c-gold,#F2C94C);min-width:48px;text-align:right;letter-spacing:.02em}' +
      '.p360-prev,.p360-next{position:absolute;top:30%;z-index:5;width:44px;height:44px;min-width:44px;min-height:44px;padding:0;border-radius:50%;border:1px solid var(--c-line-strong,#3a3550);background:rgba(20,17,31,.9);color:var(--c-accent-hi,#c4b5fd);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.35)}' +
      '.p360-prev{left:8px}.p360-next{right:8px}' +
      '.p360-prev svg,.p360-next svg{width:22px;height:22px;display:block}' +
      '.p360-prev:focus-visible,.p360-next:focus-visible{outline:2px solid var(--c-gold,#F2C94C);outline-offset:2px}' +
      '.tm-intro{display:flex;flex-direction:column;gap:2px;padding:4px 2px 2px}' +
      '.tm-intro>b{font-size:28px;font-weight:900;line-height:1.05;letter-spacing:.01em}' +
      '.tm-cochips{margin-top:10px}' +
      '.tm-h{margin:8px 2px 0;font-size:12px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.tm-list{display:flex;flex-direction:column;gap:8px}' +
      '.tm-card{display:flex;align-items:center;gap:12px;margin:0;padding:10px 10px;border:1px solid var(--c-line);border-radius:14px;background:var(--c-surface-1);color:var(--c-text-1);text-align:left;width:100%;min-height:88px;box-sizing:border-box}' +
      '.tm-face{flex:0 0 72px;width:72px;height:72px;border-radius:50%;overflow:hidden;background-color:#2a1a33;background-repeat:no-repeat;background-clip:padding-box;border:2px solid var(--c-gold);box-shadow:0 0 0 2px var(--c-surface-1);padding:0;outline:0}' +
      '.tm-face{background-size:cover;background-position:50% 50%}' +
      '.tm-flip{flex:0 0 72px;width:72px;height:72px;position:relative;z-index:1;border-radius:50%;overflow:hidden;perspective:600px;border:2px solid var(--c-gold);box-shadow:0 0 0 2px var(--c-surface-1);background:#2a1a33;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;padding:0;outline:0}.tm-flip:focus-visible{box-shadow:0 0 0 2px var(--c-surface-1),0 0 0 4px var(--c-gold)}.tm-flip-inner{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .6s ease;pointer-events:none}.tm-flip.is-back .tm-flip-inner{transform:rotateY(180deg)}.tm-flip-front,.tm-flip-back{position:absolute;inset:0;border-radius:50%;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;pointer-events:none}.tm-flip-front{transform:rotateY(0deg)}.tm-flip .tm-face{flex:none;display:block;width:100%;height:100%;border:0;box-shadow:none;border-radius:50%;position:relative}.tm-face-img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;object-position:50% 50%;border-radius:50%;pointer-events:none;z-index:1;background:transparent}.tm-initials{display:none;font-size:22px;font-weight:900;color:#F2C94C;letter-spacing:.04em;line-height:1}.tm-face.is-fallback{display:flex;align-items:center;justify-content:center;background:#2a1a33}.tm-face.is-fallback .tm-face-img{display:none}.tm-face.is-fallback .tm-initials{display:block}.d3-initials{display:none}.d3-flip-front.is-fallback{display:block;background:#2a1a33}.d3-flip-front.is-fallback img{display:none}.d3-flip-front.is-fallback .d3-initials{display:flex;position:absolute;inset:0;align-items:center;justify-content:center;font-size:96px;font-weight:900;color:#F2C94C;letter-spacing:.06em}.tm-flip-back{transform:rotateY(180deg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:8px 6px;box-sizing:border-box;text-align:center;background:linear-gradient(180deg,#1b1424,#0f0d17);color:#F2C94C;box-shadow:inset 0 0 0 2px #D4A62A}.tm-flip-back b{font-size:9px;font-weight:900;line-height:1.15;letter-spacing:.02em;color:#F2C94C;overflow-wrap:break-word;max-width:100%}.tm-flip-back small{font-size:8px;font-weight:700;color:#c8c4d6;line-height:1.15;max-width:100%}@media (prefers-reduced-motion:reduce){.tm-flip-inner{transition:none;transform:none!important}.tm-flip-front,.tm-flip-back{backface-visibility:visible;-webkit-backface-visibility:visible;transition:opacity .15s ease}.tm-flip-back{transform:none;opacity:0}.tm-flip.is-back .tm-flip-front{opacity:0}.tm-flip.is-back .tm-flip-back{opacity:1}}' +
      '.tm-meta{display:flex;flex-direction:column;min-width:0;line-height:1.15;flex:1}' +
      '.tm-meta small{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--c-gold)}' +
      '.tm-meta b{font-size:20px;font-weight:900;overflow-wrap:break-word}' +
      '.tm-meta span{font-size:12px;color:var(--c-text-3);font-weight:700}' +
      '.tm-cs{display:flex;gap:10px;margin-left:auto;flex:0 0 auto}' +
      '.tm-cs span{display:flex;flex-direction:column;align-items:center;font-size:9.5px;color:var(--c-text-3);font-weight:700;line-height:1.1}' +
      '.tm-cs b{font-size:14px;color:var(--num-yellow,var(--c-gold,#F2C94C));font-weight:900}' +
      '.tm-ein{display:flex;align-items:center;gap:10px;min-height:44px}' +
      '.tm-ein>span{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.tm-ein>b{font-variant-numeric:tabular-nums;font-size:18px;font-weight:900;letter-spacing:.04em}' +
      '.tm-ein .copy-btn{margin-left:auto;min-height:40px;min-width:72px;padding:0 12px;border-radius:8px;border:1px solid var(--c-line-strong);background:transparent;color:var(--c-text-1);font:700 14px var(--body,system-ui)}' +
      '.tm-ein .copy-btn:disabled{opacity:.45}' +
      '.tm-kv{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--c-line)}' +
      '.tm-kv:last-of-type{border-bottom:0}' +
      '.tm-kv>span{flex:0 0 auto;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.tm-kv>b{min-width:0;font-size:15px;font-weight:800;text-align:right;overflow-wrap:anywhere}' +
      '.tm-link{color:var(--c-gold,#F2C94C);text-decoration:none;font-weight:800}' +
      '.tm-link:focus-visible{outline:2px solid var(--c-gold,#F2C94C);outline-offset:2px}' +
      '@media (max-width:360px){.tm-cs{display:none}}';
    document.head.appendChild(s);
  }

  function init() {
    css();
    var t = T();
    if (t) {
      t.on('tmacct', function (arg) { var name = String(arg || '').replace(/^cap:/, ''); openCap(name); });
      t.on('tmopen', function (id) { if (id) openPerson(id); else openTeam(); });
    }
    document.addEventListener('blackram:tab', function () { closeTeam(); });
    document.addEventListener('blackram:financials', function () { var c = finCache(); if (c) { st.fin = c; st.finErr = ''; st.fetchedAt = Date.now(); } if (st.who && person(st.who) && person(st.who).contact && pin() && (!st.fin || !st.fin.team_contacts)) loadFin(true); if (st.teamOpen || st.who) { renderTeam(); renderPerson(); } });
    document.addEventListener('blackram:feed', function () { st.feed = null; loadFeed(); });
    document.addEventListener('keydown', function (e) {
      if (st.who && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        var tag = (e.target && e.target.tagName) || '';
        if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
        e.preventDefault();
        goPerson(e.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (e.key !== 'Escape') return;
      var tl = $('tl-sheet'), dr = $('dr-sheet'), d3 = $('d3-view');
      if (tl && !tl.hidden) return;
      if (dr && !dr.hidden) return;
      if (d3 && !d3.hidden) return;
      if (st.who) { e.stopPropagation(); closePerson(); return; }
      if (st.teamOpen) { e.stopPropagation(); closeTeam(); }
    }, true);
    var feedPoll = 0;
    (function wait() { var A = window.BlackRamApp; if (A && A.getFeed && A.getFeed()) { st.feed = A.getFeed(); renderTeam(); renderPerson(); } else if (feedPoll++ < 30) setTimeout(wait, 500); })();
    if (parseTeamHash()) syncFromHash();
  }

  window.BlackRamTeam = {
    open: function (who) { if (who && who !== true && who !== 1) { openTeam({ silentHash: true }); openPerson(who); } else openTeam(); },
    close: closeTeam,
    openPerson: openPerson,
    closePerson: closePerson,
    parseHash: parseTeamHash,
    syncFromHash: syncFromHash,
    isOpen: function () { return !!(st.teamOpen || st.who); }
  };
  window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { team: window.BlackRamTeam });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

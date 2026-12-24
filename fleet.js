/* Black Ram Logistics fleet switcher.
   Public specs only. A load or note with no unit belongs to ram-3500.
   Adding a truck is one object in data/fleet.json. */
(function () {
  'use strict';
  var KEY = 'blackram_fleet_unit_v1';
  var HOME = 'ram-3500';
  var ALL = 'all';
  var UNIT2 = 'intl-lt-2019';
  var FALLBACK = [{
    id: HOME,
    name: 'Unit 1 · 2026 Ram 3500',
    short: 'Unit 1',
    subtitle: 'Laramie Dually · 2027 Big Tex 40 ft',
    status: 'Active',
    image: 'assets/fleet-ram3500.webp',
    trailer: '2027 Big Tex 40 ft',
    specs: [['Deck', '40 ft'], ['Width', '8.5 ft'], ['Max cargo', '15,300 lb'], ['Cab', 'Mega Cab 4x4 DRW'], ['Color', 'Diamond Black']]
  }];
  var units = FALLBACK.slice();
  var currentId = readId();

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function readId() {
    try { return localStorage.getItem(KEY) || ALL; } catch (e) { return ALL; }
  }
  function known(id) {
    if (id === 'all') return true;
    var i;
    for (i = 0; i < units.length; i++) if (units[i].id === id) return true;
    return false;
  }
  function current() {
    return known(currentId) ? currentId : ALL;
  }
  function unitById(id) {
    var i;
    for (i = 0; i < units.length; i++) if (units[i].id === id) return units[i];
    return null;
  }
  function unitOf(rec) {
    var u = rec && rec.unit;
    return u ? String(u) : HOME;
  }
  function match(rec) {
    var id = current();
    if (id === 'all') return true;
    return unitOf(rec) === id;
  }
  function scopeFeed(feed) {
    if (!feed || current() === 'all') return feed;
    var id = current();
    var months = (feed.months || []).map(function (m) {
      return Object.assign({}, m, {
        loads: (m.loads || []).filter(function (l) { return unitOf(l) === id; }),
        expenses: (m.expenses || []).filter(function (e) { return unitOf(e) === id; })
      });
    });
    return Object.assign({}, feed, { months: months });
  }
  function set(id) {
    if (!known(id)) id = HOME;
    currentId = id;
    try { localStorage.setItem(KEY, id); } catch (e) { /* private mode */ }
    document.documentElement.setAttribute('data-fleet', id);
    paintSwitch();
    paintView();
    paintOurRig();
    try { document.dispatchEvent(new CustomEvent('blackram:fleet', { detail: { id: id } })); } catch (e2) { /* ignore */ }
  }
  function label() {
    if (current() === 'all') return 'All fleet';
    var u = unitById(current());
    return u ? u.name : 'Unit 1';
  }

  function syncAppbarH() {
    var bar = document.querySelector('.appbar');
    if (!bar) return;
    document.documentElement.style.setProperty('--appbar-h', bar.offsetHeight + 'px');
  }
  function paintSwitch() {
    var box = document.getElementById('fleet-switch');
    if (!box) {
      paintPicks();
      return;
    }
    var id = current();
    var html = '<button type="button" class="fleet-pill" data-fleet-set="all" aria-pressed="' + (id === 'all' ? 'true' : 'false') + '">All fleet</button>';
    units.forEach(function (u) {
      var on = id === u.id;
      html += '<button type="button" class="fleet-pill" data-fleet-set="' + esc(u.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        (u.image ? '<img src="' + esc(u.image) + '" alt="" />' : '') +
        '<span>' + esc(u.short || u.name) + '</span></button>';
    });
    html += '<p class="fleet-now">' + (id === 'all' ? 'Showing every truck' : 'Showing ' + esc(label())) + '</p>';
    box.innerHTML = html;
    paintPicks();
    syncAppbarH();
  }

  function paintPicks() {
    var box = document.getElementById('rig-fleet-picks');
    if (!box) return;
    var id = current();
    var html = '<button type="button" class="fleet-pill" data-fleet-set="all" aria-pressed="' + (id === 'all' ? 'true' : 'false') + '">All fleet</button>';
    units.forEach(function (u) {
      var on = id === u.id;
      html += '<button type="button" class="fleet-pill" data-fleet-set="' + esc(u.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        (u.image ? '<img src="' + esc(u.image) + '" alt="" />' : '') +
        '<span>' + esc(u.short || u.name) + '</span></button>';
    });
    box.innerHTML = html;
  }

  function specValue(u, key) {
    var specs = (u && u.specs) || [];
    var i;
    for (i = 0; i < specs.length; i++) {
      if (String(specs[i][0]).toLowerCase() === String(key).toLowerCase()) return specs[i][1];
    }
    return '';
  }

  function paintOurRig() {
    var root = document.getElementById('rig-unit2');
    if (!root) return;
    var u = unitById(UNIT2);
    if (!u) return;
    var title = document.getElementById('rig-unit2-title');
    var price = document.getElementById('rig-unit2-price');
    var img = root.querySelector('.rig-unit2-img');
    var badge = root.querySelector('.fl-badge');
    if (title) title.textContent = '2019 International LT';
    if (price) price.textContent = specValue(u, 'Purchase') || '$21,500';
    if (badge) badge.textContent = u.status || 'Acquiring';
    if (img && u.image) {
      img.src = u.image;
      img.alt = 'Studio render: white 2019 International LT625 day cab tractor, dark studio.';
    }
    var map = {
      Engine: specValue(u, 'Engine'),
      Transmission: specValue(u, 'Transmission'),
      'Drive / Axles': specValue(u, 'Drive / Axles'),
      'GCW / Class': specValue(u, 'GCW / Class'),
      Chassis: specValue(u, 'Chassis'),
      'Fuel / Tires': specValue(u, 'Fuel / Tires'),
      'Color / Base': specValue(u, 'Color / Base'),
      Hitch: u.trailer || '5th Wheel (Dry Van / Flatbed / Step Deck)'
    };
    var rows = root.querySelectorAll('#rig-unit2-specs .rig-spec');
    var i;
    for (i = 0; i < rows.length; i++) {
      var dt = rows[i].querySelector('dt');
      var dd = rows[i].querySelector('dd');
      if (!dt || !dd) continue;
      var val = map[dt.textContent];
      if (val) dd.textContent = val;
    }
  }

  function card(u) {
    var on = current() === u.id;
    var specs = (u.specs || []).map(function (s) {
      return '<div><span>' + esc(s[0]) + '</span><b>' + esc(s[1]) + '</b></div>';
    }).join('');
    var status = u.status || 'Active';
    var wait = String(status).toLowerCase() !== 'active';
    return '<article class="fl-card' + (on ? ' is-on' : '') + '" id="fleet-' + esc(u.id) + '">' +
      '<div class="fl-photo">' + (u.image ? '<img src="' + esc(u.image) + '" alt="' + esc(u.name) + '" />' : '') +
      '<span class="fl-badge' + (wait ? ' is-wait' : '') + '">' + esc(status) + '</span></div>' +
      '<div class="fl-body">' +
      '<h2>' + esc(u.name) + '</h2>' +
      '<p class="fl-sub">' + esc(u.subtitle || '') + '</p>' +
      (u.trailer ? '<p class="fl-trailer">Paired trailer · ' + esc(u.trailer) + '</p>' : '') +
      '<div class="fl-specs">' + specs + '</div>' +
      '<button type="button" class="fl-focus" data-fleet-set="' + esc(u.id) + '">' + (on ? 'This truck is on' : 'Show this truck') + '</button>' +
      '</div></article>';
  }

  function paintView() {
    var root = document.getElementById('fleet-root');
    if (!root) return;
    var cards = units.map(card).join('');
    var next = '<article class="fl-card fl-next"><div class="fl-body">' +
      '<p class="fl-kicker">Next unit</p>' +
      '<h2>Add a truck</h2>' +
      '<p class="fl-sub">A new truck is one entry in the fleet list: name, photo, trailer, and the public specs. Loads and notes with no unit stay on Unit 1. Choose All fleet to see every truck together.</p>' +
      '</div></article>';
    root.innerHTML = '<header class="page-head"><h1 class="page-h1">Fleet</h1>' +
      '<p class="fl-lead">' + units.length + (units.length === 1 ? ' truck on the roster.' : ' trucks on the roster.') + '</p></header>' +
      '<div class="fl-grid">' + cards + next + '</div>';
  }

  function onClick(e) {
    var btn = e.target.closest && e.target.closest('[data-fleet-set]');
    if (!btn) return;
    set(btn.getAttribute('data-fleet-set'));
  }

  function boot(list) {
    if (list && list.length) units = list;
    if (!known(currentId)) currentId = ALL;
    document.documentElement.setAttribute('data-fleet', current());
    paintSwitch();
    paintView();
    paintOurRig();
    syncAppbarH();
  }

  document.addEventListener('click', onClick);
  window.addEventListener('resize', syncAppbarH);
  document.addEventListener('blackram:tab', function (e) {
    if (e.detail && e.detail.tab === 'fleet') paintView();
    if (e.detail && e.detail.tab === 'rig') {
      paintPicks();
      paintOurRig();
    }
  });
  boot(null);
  fetch('data/fleet.json', { cache: 'no-store' }).then(function (r) {
    if (!r.ok) throw new Error('fleet');
    return r.json();
  }).then(function (data) {
    var list = data && data.units;
    if (list && list.length) boot(list);
  }).catch(function () { /* keep the built-in Unit 1 */ });

  window.BlackRamFleet = {
    current: current,
    set: set,
    label: label,
    unitOf: unitOf,
    match: match,
    scopeFeed: scopeFeed,
    units: function () { return units.slice(); },
    render: paintView
  };
})();

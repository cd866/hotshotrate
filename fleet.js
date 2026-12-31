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
    name: 'RAM 3500',
    short: 'RAM 3500',
    subtitle: 'Laramie Dually · 2027 Big Tex 40 ft',
    status: 'Active',
    image: 'assets/fleet-ram3500.webp',
    trailerImage: 'assets/fleet-ram3500-trailer.webp',
    trailer: '2027 Big Tex 40 ft',
    gallery: [
      { src: 'assets/fleet-ram3500.webp', label: 'Truck', alt: 'Studio render: Diamond Black 2026 Ram 3500 dually, dark studio.' },
      { src: 'assets/fleet-ram3500-trailer.webp', label: 'Full Trailer', alt: 'Studio render: Diamond Black 2026 Ram 3500 dually hooked to the 2027 Big Tex 25GN 40 ft gooseneck, dark studio.' }
    ],
    hero: [['GVWR', '14,000 lb'], ['Payload', '5,380 lb'], ['GCW', '41,950 lb'], ['Horsepower', '430 hp'], ['Deck Length', '40 ft'], ['Odometer', '7,935 mi']],
    specs: [['Deck', '40 ft'], ['Width', '8.5 ft'], ['Max cargo', '15,300 lb'], ['Cab', 'Mega Cab 4x4 DRW'], ['Color', 'Diamond Black']]
  }];
  var units = FALLBACK.slice();
  var currentId = readId();
  var OUR_KEY = 'blackram_our_rig_v1';
  var ourRigId = readOurRig();

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function readId() {
    try { return localStorage.getItem(KEY) || ALL; } catch (e) { return ALL; }
  }
  function readOurRig() {
    try {
      var saved = localStorage.getItem(OUR_KEY);
      if (saved === UNIT2 || saved === HOME) return saved;
    } catch (e) { /* private mode */ }
    return HOME;
  }
  function setOurRig(id) {
    if (id !== UNIT2) id = HOME;
    ourRigId = id;
    try { localStorage.setItem(OUR_KEY, id); } catch (e) { /* private mode */ }
    document.documentElement.setAttribute('data-our-rig', id);
    paintPicks();
    paintOurRig();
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
    /* A specific truck on Fleet or Maintenance is the rig Our Rig should show.
       All fleet leaves the Our Rig switcher on the last truck the user picked. */
    if (id === HOME || id === UNIT2) setOurRig(id);
    paintSwitch();
    paintView();
    paintOurRig();
    try { document.dispatchEvent(new CustomEvent('blackram:fleet', { detail: { id: id } })); } catch (e2) { /* ignore */ }
  }
  function label() {
    if (current() === 'all') return 'All fleet';
    var u = unitById(current());
    return u ? u.name : 'RAM 3500';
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
    var id = ourRigId === UNIT2 ? UNIT2 : HOME;
    var html = '';
    units.forEach(function (u) {
      var on = id === u.id;
      html += '<button type="button" class="fleet-pill" data-our-rig-set="' + esc(u.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        (u.image ? '<img src="' + esc(u.image) + '" alt="" />' : '') +
        '<span>' + esc(u.short || u.name) + '</span></button>';
    });
    box.innerHTML = html;
    box.setAttribute('aria-label', 'Switch rig');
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
    if (title) title.textContent = 'International LT';
    if (price) price.textContent = '$21,500';
    if (badge) badge.textContent = u.status || 'Acquiring';
    if (img && u.image) {
      img.src = u.image;
      img.alt = 'Studio render: white 2019 International LT625 day cab tractor, dark studio.';
    }
    paintGallery(root, u);
    paintHero(root, u);
    paintSheet(root, u);
    paintMaint(root, u);
    if (window.BlackRamVin && window.BlackRamVin.paint) window.BlackRamVin.paint();
    var map = {
      Purchase: specValue(u, 'Purchase'),
      Condition: specValue(u, 'Condition'),
      Location: specValue(u, 'Location'),
      Odometer: specValue(u, 'Odometer'),
      Engine: specValue(u, 'Engine'),
      Transmission: specValue(u, 'Transmission'),
      'Drive / Axles': specValue(u, 'Drive / Axles'),
      'GCW / Class': specValue(u, 'GCW / Class'),
      Wheelbase: specValue(u, 'Wheelbase'),
      '5th Wheel': specValue(u, '5th Wheel'),
      Tires: specValue(u, 'Tires'),
      Fuel: specValue(u, 'Fuel')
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

  var FLAG = {
    'Max cargo': 1, Deck: 1, Purchase: 1
  };
  var GROUPS = {
    'ram-3500': [
      { title: 'Capacity', keys: ['Max cargo'] },
      { title: 'Dimensions', keys: ['Deck', 'Width'] },
      { title: 'Status', keys: ['Cab', 'Color'] }
    ],
    'intl-lt-2019': [
      { title: 'Financing', keys: ['Purchase', 'Condition', 'Location', 'Odometer'] },
      { title: 'Powertrain', keys: ['Engine', 'Transmission', 'Drive / Axles'] },
      { title: 'Capacity', keys: ['GCW / Class', 'Fuel', 'Tires'] },
      { title: 'Dimensions', keys: ['Wheelbase', '5th Wheel'] }
    ]
  };

  var WIDE = {
    Purchase: 1, Engine: 1, Transmission: 1, 'Drive / Axles': 1
  };
  function specTile(s) {
    var flag = FLAG[s[0]] ? ' is-flag' : '';
    var wide = (WIDE[s[0]] || String(s[1] || '').length > 28) ? ' is-wide' : '';
    return '<div class="fl-spec' + flag + wide + '"><span>' + esc(s[0]) + '</span><b>' + esc(s[1]) + '</b></div>';
  }
  function groupedSpecs(u) {
    var specs = u.specs || [];
    var byKey = {};
    var i;
    for (i = 0; i < specs.length; i++) byKey[specs[i][0]] = specs[i];
    var groups = GROUPS[u.id];
    if (!groups) {
      return '<div class="fl-specs">' + specs.map(specTile).join('') + '</div>';
    }
    var used = {};
    var html = groups.map(function (g) {
      var tiles = g.keys.map(function (k) {
        used[k] = 1;
        return byKey[k];
      }).filter(Boolean).map(specTile).join('');
      if (!tiles) return '';
      return '<section class="fl-spec-sec"><h3 class="fl-spec-h">' + esc(g.title) + '</h3><div class="fl-specs">' + tiles + '</div></section>';
    }).join('');
    var rest = specs.filter(function (s) { return !used[s[0]]; }).map(specTile).join('');
    if (rest) html += '<div class="fl-specs">' + rest + '</div>';
    return html;
  }
  function heroHtml(u) {
    var hero = u.hero || [];
    if (!hero.length) return '';
    return '<div class="fl-hero">' + hero.map(function (s) {
      return '<div class="fl-hero-tile"><span>' + esc(s[0]) + '</span><b>' + esc(s[1]) + '</b></div>';
    }).join('') + '</div>';
  }
  function heroRigHtml(u) {
    return (u.hero || []).map(function (s) {
      var val = String(s[1] || '');
      var m = val.match(/^(.*?)(?:\s+(HP|lb-ft|lb|mi))$/);
      var body = m ? esc(m[1]) + ' <small>' + esc(m[2]) + '</small>' : esc(val);
      return '<div class="rig-hero-tile is-flag"><span>' + esc(s[0]) + '</span><b>' + body + '</b></div>';
    }).join('');
  }
  function paintHero(root, u) {
    var box = root && root.querySelector('.rig-hero-specs');
    if (!box || !u || !u.hero || !u.hero.length) return;
    box.innerHTML = heroRigHtml(u);
  }
  function specSheetHtml(u, rig) {
    var groups = (u && u.spec_sheet) || [];
    if (!groups.length) return '';
    var body = groups.map(function (g) {
      var rows = (g.rows || []).map(function (s) {
        if (rig) {
          return '<div class="rig-spec' + (String(s[1] || '').length > 28 ? ' is-wide' : '') + '"><dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd></div>';
        }
        return specTile(s);
      }).join('');
      var grid = rig ? '<dl class="rig-spec-grid">' + rows + '</dl>' : '<div class="fl-specs">' + rows + '</div>';
      return '<details class="fl-sheet-g"><summary>' + esc(g.title) + '</summary>' + grid + '</details>';
    }).join('');
    return '<section class="fl-sheet"><h3 class="fl-sheet-h">Full spec sheet</h3>' + body + '</section>';
  }
  function paintSheet(root, u) {
    var box = root && root.querySelector('#rig-unit2-sheet');
    if (!box) return;
    box.innerHTML = specSheetHtml(u, true);
  }

  var galIndex = {};

  function shotsOf(u) {
    if (u && u.gallery && u.gallery.length) return u.gallery;
    if (u && u.image) return [{ src: u.image, label: 'Tractor', alt: u.name }];
    return [];
  }
  function galleryHtml(u) {
    var shots = shotsOf(u);
    var status = u.status || 'Active';
    var wait = String(status).toLowerCase() !== 'active';
    var badge = '<span class="fl-badge' + (wait ? ' is-wait' : '') + '">' + esc(status) + '</span>';
    if (shots.length < 2) {
      return '<div class="fl-photo">' + (shots[0] ? '<img src="' + esc(shots[0].src) + '" alt="' + esc(shots[0].alt || u.name) + '" />' : '') + badge + '</div>';
    }
    var idx = galIndex[u.id] || 0;
    if (idx >= shots.length) idx = 0;
    var imgs = shots.map(function (shot, i) {
      return '<img class="fl-gal-img' + (i === idx ? ' is-on' : '') + '" src="' + esc(shot.src) + '" alt="' + esc(shot.alt || u.name) + '" />';
    }).join('');
    var pills = shots.map(function (shot, i) {
      return '<button type="button" class="fl-gal-pill" data-gal-to="' + i + '" data-gal-unit="' + esc(u.id) + '" aria-pressed="' + (i === idx ? 'true' : 'false') + '">' + esc(shot.label) + '</button>';
    }).join('');
    return '<div class="fl-photo fl-gallery" data-gallery="' + esc(u.id) + '">' + imgs + badge +
      '<button type="button" class="fl-gal-arrow is-prev" data-gal-step="-1" data-gal-unit="' + esc(u.id) + '" aria-label="Previous studio photo">‹</button>' +
      '<button type="button" class="fl-gal-arrow is-next" data-gal-step="1" data-gal-unit="' + esc(u.id) + '" aria-label="Next studio photo">›</button>' +
      '<div class="fl-gal-pills" role="group" aria-label="' + esc(u.name) + ' studio view">' + pills + '</div></div>';
  }
  function maintHtml(u) {
    var rows = u.maintenance || [];
    if (!rows.length) return '';
    var items = rows.map(function (r) {
      return '<li><time>' + esc(r[0]) + '</time><b>' + esc(r[1]) + '</b><span>' + esc(r[2]) + '</span></li>';
    }).join('');
    return '<details class="fl-maint" open><summary>60-month Penske maintenance</summary>' +
      '<ol class="fl-maint-list">' + items + '</ol>' +
      (u.maint_note ? '<p class="fl-maint-note">' + esc(u.maint_note) + '</p>' : '') +
      '</details>';
  }
  function paintGallery(root, u) {
    if (!root || !u) return;
    var frame = root.querySelector('[data-gallery="' + u.id + '"]');
    if (!frame) return;
    showGallery(u.id, galIndex[u.id] || 0);
  }
  function paintMaint(root, u) {
    var box = root && root.querySelector('[data-intl-maint]');
    if (!box) return;
    box.innerHTML = maintHtml(u);
  }
  function showGallery(unitId, idx) {
    var u = unitById(unitId);
    var shots = shotsOf(u);
    if (!shots.length) return;
    idx = ((idx % shots.length) + shots.length) % shots.length;
    galIndex[unitId] = idx;
    document.querySelectorAll('[data-gallery="' + unitId + '"]').forEach(function (frame) {
      var imgs = frame.querySelectorAll('img');
      var i;
      for (i = 0; i < imgs.length; i++) {
        imgs[i].classList.toggle('is-on', i === idx);
        if (shots[i]) {
          imgs[i].src = shots[i].src;
          imgs[i].alt = shots[i].alt || '';
        }
      }
      var wrap = frame.closest('.rig-studio') || frame.parentNode;
      var cap = wrap && wrap.querySelector('[data-gal-cap]');
      if (cap && shots[idx]) cap.textContent = shots[idx].alt;
    });
    document.querySelectorAll('[data-gal-unit="' + unitId + '"][data-gal-to]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', Number(btn.getAttribute('data-gal-to')) === idx ? 'true' : 'false');
    });
  }

  function card(u) {
    var on = current() === u.id;
    var trailerTitle = u.id === 'ram-3500' ? '2027 Big Tex 25GN-40' : '';
    return '<article class="fl-card' + (on ? ' is-on' : '') + '" id="fleet-' + esc(u.id) + '">' +
      galleryHtml(u) +
      '<div class="fl-body">' +
      '<h2>' + esc(u.name) + '</h2>' +
      (trailerTitle ? '<p class="fl-trailer-title">' + esc(trailerTitle) + '</p>' : '') +
      '<p class="fl-sub">' + esc(u.subtitle || '') + '</p>' +
      (u.trailer ? '<p class="fl-trailer">Paired trailer · ' + esc(u.trailer) + '</p>' : '') +
      heroHtml(u) +
      groupedSpecs(u) +
      specSheetHtml(u, false) +
      '<div class="fl-vin" id="fleet-vin-' + esc(u.id) + '"></div>' +
      maintHtml(u) +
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
      '<p class="fl-sub">A new truck is one entry in the fleet list: name, photo, trailer, and the public specs. Loads and notes with no unit stay on RAM 3500. Choose All fleet to see every truck together.</p>' +
      '</div></article>';
    root.innerHTML = '<header class="page-head"><h1 class="page-h1">Fleet</h1>' +
      '<p class="fl-lead">' + units.length + (units.length === 1 ? ' truck on the roster.' : ' trucks on the roster.') + '</p></header>' +
      '<div class="fl-grid">' + cards + next + '</div>';
    if (window.BlackRamVin && window.BlackRamVin.paint) window.BlackRamVin.paint();
  }

  function onClick(e) {
    var galTo = e.target.closest && e.target.closest('[data-gal-to]');
    if (galTo) {
      e.preventDefault();
      showGallery(galTo.getAttribute('data-gal-unit'), Number(galTo.getAttribute('data-gal-to')));
      return;
    }
    var galStep = e.target.closest && e.target.closest('[data-gal-step]');
    if (galStep) {
      e.preventDefault();
      var unitId = galStep.getAttribute('data-gal-unit');
      showGallery(unitId, (galIndex[unitId] || 0) + Number(galStep.getAttribute('data-gal-step')));
      return;
    }
    var ourBtn = e.target.closest && e.target.closest('[data-our-rig-set]');
    if (ourBtn) {
      setOurRig(ourBtn.getAttribute('data-our-rig-set'));
      return;
    }
    var btn = e.target.closest && e.target.closest('[data-fleet-set]');
    if (!btn) return;
    set(btn.getAttribute('data-fleet-set'));
  }

  var swipeX = 0;
  document.addEventListener('touchstart', function (e) {
    var frame = e.target.closest && e.target.closest('[data-gallery]');
    if (!frame || !e.changedTouches || !e.changedTouches[0]) return;
    swipeX = e.changedTouches[0].clientX;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    var frame = e.target.closest && e.target.closest('[data-gallery]');
    if (!frame || !e.changedTouches || !e.changedTouches[0]) return;
    var dx = e.changedTouches[0].clientX - swipeX;
    if (Math.abs(dx) < 40) return;
    var unitId = frame.getAttribute('data-gallery');
    showGallery(unitId, (galIndex[unitId] || 0) + (dx < 0 ? 1 : -1));
  }, { passive: true });

  function boot(list) {
    if (list && list.length) units = list;
    if (!known(currentId)) currentId = ALL;
    if (currentId === HOME || currentId === UNIT2) {
      ourRigId = currentId;
      try { localStorage.setItem(OUR_KEY, ourRigId); } catch (e) { /* private mode */ }
    }
    document.documentElement.setAttribute('data-fleet', current());
    document.documentElement.setAttribute('data-our-rig', ourRigId === UNIT2 ? UNIT2 : HOME);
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
  }).catch(function () { /* keep the built-in RAM 3500 */ });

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

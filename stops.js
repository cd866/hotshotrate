/* Truck stops: Love's and TA/Petro.
   The list is data/stops.json (cached by the service worker and localStorage).
   Map tiles are OpenStreetMap. Place search is Nominatim, with Photon
   (also OpenStreetMap) only when Nominatim has no hit. Routes are the
   public OSRM demo server. One driver, results cached, no bulk calls. */
(function () {
  var STOPS_KEY = 'blackram_stops_v1';
  var GEO_KEY = 'blackram_geo_v1';
  var NEAR_LIMIT = 40;
  var VIEW_LIMIT = 80;
  var BRAND = {
    loves: { label: "Love's", short: 'L', color: '#F2C94C', ink: '#0E0E10' },
    ta: { label: 'TA', short: 'TA', color: '#C23333', ink: '#F5F1E6' },
    'ta-express': { label: 'TA Express', short: 'TX', color: '#7EB6FF', ink: '#0E0E10' },
    petro: { label: 'Petro', short: 'P', color: '#FF8A3D', ink: '#0E0E10' },
    roadranger: { label: 'Road Ranger', short: 'RR', color: '#6FD6A0', ink: '#0E0E10' },
    pilot: { label: 'Pilot', short: 'Pi', color: '#E23B2F', ink: '#F5F1E6' },
    'flying-j': { label: 'Flying J', short: 'FJ', color: '#F0C14A', ink: '#0E0E10' }
  };
  var MF_KEY = 'blackram_mudflap_v1';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var state = {
    data: null,
    offline: false,
    mode: 'view',
    brand: 'all',
    corridor: 10,
    here: null,
    route: null,
    selectedId: null,
    map: null,
    markers: null,
    line: null,
    you: null,
    mf: null,
    diesel: null
  };
  var loadsById = {};
  var inflight = null;
  var routing = false;
  var lastNominatim = 0;

  function $(id) { return document.getElementById(id); }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function formatDataDate(iso) {
    var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    if (!match) return iso || '';
    return MONTHS[Number(match[2]) - 1] + ' ' + Number(match[3]) + ', ' + match[1];
  }

  function setStatus(text) {
    var el = $('stops-status');
    if (el) el.textContent = text || '';
  }

  function milesBetween(aLat, aLng, bLat, bLng) {
    var radius = 3958.7613;
    var lat1 = aLat * Math.PI / 180;
    var lat2 = bLat * Math.PI / 180;
    var dLat = (bLat - aLat) * Math.PI / 180;
    var dLng = (bLng - aLng) * Math.PI / 180;
    var half = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * radius * Math.asin(Math.min(1, Math.sqrt(half)));
  }

  function fmtMi(n) {
    if (!isFinite(n)) return '';
    if (n < 10) return n.toFixed(1) + ' mi';
    return Math.round(n) + ' mi';
  }

  function brandMeta(brand) {
    return BRAND[brand] || { label: brand || 'Stop', short: '*', color: '#D4A62A', ink: '#0E0E10' };
  }

  function stopTitle(stop) {
    if (stop.brand === 'roadranger') return stop.name || 'Road Ranger';
    return brandMeta(stop.brand).label + ' #' + stop.number;
  }

  function addressLine(stop) {
    var city = [stop.city, stop.state].filter(Boolean).join(', ');
    if (stop.zip) city = city ? (city + ' ' + stop.zip) : stop.zip;
    return [String(stop.address || '').replace(/[\u2018\u2019]/g, "'"), city].filter(Boolean).join(', ');
  }

  function roadLine(stop) {
    if (stop.highway && stop.exit) {
      var exit = String(stop.exit);
      var label = /exit/i.test(exit) ? exit : ('Exit ' + exit);
      return stop.highway + ' | ' + label;
    }
    return stop.highway || '';
  }

  function phoneDigits(phone) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (digits.length === 11 && digits.charAt(0) === '1') digits = digits.slice(1);
    return digits.length === 10 ? digits : '';
  }

  function safeUrl(url) {
    return /^https:\/\/(www\.)?(loves\.com|ta-petro\.com|roadrangerusa\.com)\//.test(url || '') ? url : '';
  }

  /* Mudflap: discount tiers are estimates (data/mudflap_stops.json). Pump price is
     the same EIA PADD price plus our pump premium the rest of the app uses. */
  function allStops() {
    var base = (state.data && state.data.stops) || [];
    var extra = (state.mf && state.mf.stops) || [];
    if (!extra.length) return base;
    if (state.merged !== base || state.mergedExtra !== extra) {
      state.merged = base;
      state.mergedExtra = extra;
      state.mergedAll = base.concat(extra);
    }
    return state.mergedAll;
  }

  function mfDisc(brand) {
    var map = (state.mf && state.mf.est_discount_usd_gal) || {};
    var v = Number(map[brand]);
    return isFinite(v) ? v : 0;
  }

  function mfFill() {
    var g = state.mf && Number(state.mf.fill_gal);
    return g > 0 ? g : 30;
  }

  function pumpPrice(stop) {
    var d = state.diesel;
    if (!d || !d.eia || !d.eia.regions || !d.state_to_region) return null;
    var reg = d.state_to_region[stop.state];
    var row = reg && d.eia.regions[reg];
    if (!row || !isFinite(Number(row.usd_gal))) return null;
    var prem = isFinite(Number(d.pump_premium_usd_gal)) ? Number(d.pump_premium_usd_gal) : 0;
    return Number(row.usd_gal) + prem;
  }

  function mfInfo(stop) {
    var disc = mfDisc(stop.brand);
    if (!state.mf || !(disc > 0)) return { on: false };
    var pump = pumpPrice(stop);
    var gal = mfFill();
    return {
      on: true,
      tier: stop.mudflap === 'network' ? 'network' : 'chain',
      disc: disc,
      pump: pump,
      mud: pump == null ? null : pump - disc,
      save: disc * gal,
      gal: gal
    };
  }

  function money2(n) { return '$' + Number(n).toFixed(2); }

  function mfBadge(info) {
    return '<span class="mf-badge' + (info.tier === 'chain' ? ' chain' : '') + '">' +
      (info.tier === 'chain' ? 'Mudflap chain' : 'Mudflap') + ' <i>est</i></span>';
  }

  function mfRowHtml(info) {
    var pct = Math.max(6, Math.min(100, info.save / 18 * 100));
    return '<span class="mf-row">' + mfBadge(info) +
      '<span class="mf-bar"><b style="width:' + pct.toFixed(0) + '%"></b></span>' +
      '<span class="mf-save">Save ~' + money2(info.save) + '/fill</span></span>';
  }

  function mfSheetHtml(info) {
    if (!info.on) return '';
    var rows = '';
    if (info.pump != null) {
      var mudPct = Math.max(10, Math.min(100, info.mud / info.pump * 100));
      rows = '<div class="mf-cmp">' +
        '<div class="mf-cmp-row"><span>Pump <i>est</i></span><span class="mf-track"><b class="pump" style="width:100%"></b></span><strong>' + money2(info.pump) + '</strong></div>' +
        '<div class="mf-cmp-row"><span>Mudflap <i>est</i></span><span class="mf-track"><b class="mud" style="width:' + mudPct.toFixed(1) + '%"></b></span><strong>' + money2(info.mud) + '</strong></div>' +
        '</div>';
    }
    return '<div class="mf-sheet">' +
      '<div class="mf-sheet-top">' + mfBadge(info) + '<span class="mf-big">Save ~' + money2(info.save) + '</span><span class="mf-per">per ' + info.gal + ' gal fill</span></div>' +
      rows +
      '<p class="fine">Estimate: about ' + Math.round(info.disc * 100) + ' cents/gal off ' +
      (info.tier === 'chain' ? '(low end for TA/Petro)' : '(typical 20-40 cents)') +
      '. Mudflap shows the real price per stop in its app, up to $1.00/gal. Pump price is the EIA regional diesel plus our pump premium.</p>' +
      '</div>';
  }

  function drawMfSummary() {
    var root = $('stops-mf');
    if (!root) return;
    if (!state.mf) { root.innerHTML = ''; return; }
    var gal = mfFill();
    var rows = [
      { k: 'Road Ranger', c: '#6FD6A0', save: mfDisc('roadranger') * gal, note: 'est, 19 TX sites' },
      { k: 'TA / Petro', c: '#C23333', save: mfDisc('ta') * gal, note: 'est, low end' },
      { k: "Love's", c: '#F2C94C', save: Number((state.mf.out_of_network_card_usd_gal) || 0.02) * gal, note: 'card only, 2 cents' }
    ];
    var html = '<div class="mf-sum"><div class="mf-sum-h"><b>Mudflap savings per ' + gal + ' gal fill</b><span>est</span></div>' +
      rows.map(function (r) {
        var w = Math.max(3, Math.min(100, r.save / 18 * 100));
        return '<div class="mf-sum-row"><span class="mf-sum-k">' + esc(r.k) + '</span>' +
          '<span class="mf-track"><b style="width:' + w.toFixed(0) + '%;background:' + r.c + '"></b></span>' +
          '<strong>' + money2(r.save) + '</strong></div>';
      }).join('') +
      '<p class="fine">Tap Mudflap above to see only stops that can use it. Not signed up yet.</p></div>';
    root.innerHTML = html;
  }

  function loadMudflap() {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(MF_KEY) || 'null'); } catch (e) { cached = null; }
    if (cached && cached.stops && !state.mf) { state.mf = cached; drawMfSummary(); updateStamp(); render(); }
    fetch('data/mudflap_stops.json', { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('status');
      return res.json();
    }).then(function (data) {
      if (!data || !data.stops || !data.stops.length) throw new Error('shape');
      try { localStorage.setItem(MF_KEY, JSON.stringify(data)); } catch (e) { /* quota */ }
      state.mf = data;
      drawMfSummary();
      updateStamp();
      render();
    }).catch(function () { /* optional layer: stops still work without it */ });
    fetch('data/diesel_prices.json', { cache: 'no-cache' }).then(function (res) {
      return res.ok ? res.json() : null;
    }).then(function (data) {
      if (data && data.eia) { state.diesel = data; render(); }
    }).catch(function () { /* optional */ });
  }

  function listMode() {
    if (state.mode === 'near' && state.here) return 'near';
    if (state.mode === 'route' && state.route && state.route.built) return 'route';
    return 'view';
  }

  function filteredStops() {
    var stops = allStops();
    if (state.brand === 'all') return stops;
    if (state.brand === 'mudflap') return stops.filter(function (stop) { return mfInfo(stop).on; });
    return stops.filter(function (stop) { return stop.brand === state.brand; });
  }

  function buildRoute(coords) {
    if (!coords || coords.length < 2) return null;
    var mid = coords[Math.floor(coords.length / 2)];
    var cos = Math.cos(mid[1] * Math.PI / 180);
    var pts = [];
    var miles = 0;
    var prev = null;
    function push(lng, lat, force) {
      var x = lng * 69.172 * cos;
      var y = lat * 69.172;
      if (prev) {
        var dx = x - prev.x;
        var dy = y - prev.y;
        var seg = Math.sqrt(dx * dx + dy * dy);
        if (!force && seg < 0.25) return;
        miles += seg;
      }
      prev = { x: x, y: y, lat: lat, lng: lng, miles: miles };
      pts.push(prev);
    }
    coords.forEach(function (pair, index) {
      push(pair[0], pair[1], index === 0 || index === coords.length - 1);
    });
    if (pts.length < 2) return null;
    return { pts: pts, cos: cos, miles: miles };
  }

  function along(route, lat, lng) {
    var x = lng * 69.172 * route.cos;
    var y = lat * 69.172;
    var best = { dist: Infinity, mile: 0 };
    var pts = route.pts;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1];
      var b = pts[i];
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var len2 = dx * dx + dy * dy;
      var t = len2 > 0 ? ((x - a.x) * dx + (y - a.y) * dy) / len2 : 0;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      var cx = a.x + t * dx;
      var cy = a.y + t * dy;
      var dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (dist < best.dist) {
        best = { dist: dist, mile: a.miles + t * (b.miles - a.miles) };
      }
    }
    return best;
  }

  function collect() {
    var stops = filteredStops();
    var mode = listMode();
    var rows = [];
    if (mode === 'near') {
      stops.forEach(function (stop) {
        rows.push({
          stop: stop,
          miles: milesBetween(state.here.lat, state.here.lng, stop.lat, stop.lng),
          kind: 'near'
        });
      });
      rows.sort(function (a, b) { return a.miles - b.miles; });
      return { rows: rows.slice(0, NEAR_LIMIT), total: rows.length, capped: rows.length > NEAR_LIMIT, mode: mode };
    }
    if (mode === 'route') {
      var route = state.route.built;
      var corridor = state.corridor;
      var pad = corridor / 69;
      var minLat = Infinity;
      var maxLat = -Infinity;
      var minLng = Infinity;
      var maxLng = -Infinity;
      route.pts.forEach(function (point) {
        if (point.lat < minLat) minLat = point.lat;
        if (point.lat > maxLat) maxLat = point.lat;
        if (point.lng < minLng) minLng = point.lng;
        if (point.lng > maxLng) maxLng = point.lng;
      });
      var lngPad = pad / Math.max(0.25, route.cos);
      stops.forEach(function (stop) {
        if (stop.lat < minLat - pad || stop.lat > maxLat + pad) return;
        if (stop.lng < minLng - lngPad || stop.lng > maxLng + lngPad) return;
        var hit = along(route, stop.lat, stop.lng);
        if (hit.dist <= corridor + 0.05) {
          rows.push({ stop: stop, miles: hit.mile, off: hit.dist, kind: 'route' });
        }
      });
      rows.sort(function (a, b) { return a.miles - b.miles || a.off - b.off; });
      return { rows: rows, total: rows.length, capped: false, mode: mode };
    }
    var center = state.map ? state.map.getCenter() : { lat: 31.8, lng: -90.5 };
    var bounds = state.map ? state.map.getBounds().pad(0.02) : null;
    stops.forEach(function (stop) {
      if (bounds && !bounds.contains([stop.lat, stop.lng])) return;
      rows.push({
        stop: stop,
        miles: milesBetween(center.lat, center.lng, stop.lat, stop.lng),
        kind: 'view'
      });
    });
    rows.sort(function (a, b) { return a.miles - b.miles; });
    return { rows: rows.slice(0, VIEW_LIMIT), markers: rows, total: rows.length, capped: rows.length > VIEW_LIMIT, mode: mode };
  }

  function rowLabel(row) {
    if (row.kind === 'route') {
      var mile = row.miles < 10 ? row.miles.toFixed(1) : String(Math.round(row.miles));
      var off = row.off < 10 ? row.off.toFixed(1) : String(Math.round(row.off));
      return 'mi ' + mile + ' | ' + off + ' off';
    }
    return fmtMi(row.miles);
  }

  function heading(pack) {
    if (pack.mode === 'near') return 'Closest to you';
    if (pack.mode === 'route') return 'Along the route | within ' + state.corridor + ' mi';
    if (pack.capped) return 'In this view | nearest ' + pack.rows.length;
    return 'In this view';
  }

  function emptyCopy(pack) {
    if (pack.mode === 'near') return 'No stops of this brand near you. Try All.';
    if (pack.mode === 'route') return 'No stops within ' + state.corridor + ' miles of this route. Try 25 mi.';
    return 'No stops in this view. Zoom out, or tap Near me.';
  }

  // Zoomed out, pins pile up. Thin them to one pin per grid cell (the nearest stop, or the selected one) with a
  // count badge; tapping a count zooms in on that cell. Zoomed in (9+) every stop gets its own pin.
  function cellPx() {
    var z = state.map ? state.map.getZoom() : 10;
    if (z <= 6) return 40;
    if (z <= 8) return 44;
    return 0;
  }

  function thinRows(rows) {
    var cell = cellPx();
    if (!cell || !state.map || rows.length < 2) return rows.slice(0, 150).map(function (r) { return { row: r, n: 1 }; });
    var cells = {};
    var order = [];
    rows.forEach(function (row) {
      var pt = state.map.latLngToContainerPoint([row.stop.lat, row.stop.lng]);
      var key = Math.floor(pt.x / cell) + ':' + Math.floor(pt.y / cell);
      var c = cells[key];
      if (!c) { c = cells[key] = { row: row, n: 0, lat: 0, lng: 0 }; order.push(c); }
      c.n += 1; c.lat += row.stop.lat; c.lng += row.stop.lng;
      if (row.stop.id === state.selectedId) c.row = row;
    });
    return order;
  }

  function drawMarkers(rows) {
    if (!state.map || !window.L) return;
    if (state.markers) state.map.removeLayer(state.markers);
    state.markers = L.layerGroup().addTo(state.map);
    thinRows(rows).forEach(function (cl) {
      var row = cl.row;
      var stop = row.stop;
      var meta = brandMeta(stop.brand);
      var on = stop.id === state.selectedId ? ' on' : '';
      var multi = cl.n > 1;
      var icon = L.divIcon({
        className: 'pin-wrap',
        html: '<div class="pin' + on + (multi ? ' multi' : '') + '" data-id="' + esc(stop.id) + '" style="--pin:' +
          meta.color + ';--pin-ink:' + meta.ink + ';background:' +
          meta.color + ';color:' + meta.ink + '">' + (multi ? '<b>' + cl.n + '</b>' : esc(meta.short)) +
          (!multi && mfInfo(stop).on ? '<i class="pin-mf">$</i>' : '') + '</div>',
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });
      var marker = L.marker([stop.lat, stop.lng], { icon: icon, keyboard: false });
      marker.on('click', function () {
        if (multi) state.map.setView([cl.lat / cl.n, cl.lng / cl.n], Math.min(12, state.map.getZoom() + 2));
        else openStop(stop.id);
      });
      marker.addTo(state.markers);
    });
  }

  function drawList(pack) {
    var root = $('stops-list');
    if (!root) return;
    var head = '<h2 class="sec">' + esc(heading(pack)) + '</h2>';
    if (!pack.rows.length) {
      root.innerHTML = head + '<p class="need">' + esc(emptyCopy(pack)) + '</p>';
      return;
    }
    var html = pack.rows.map(function (row) {
      var stop = row.stop;
      var meta = brandMeta(stop.brand);
      var place = [];
      if (stop.kind) place.push(stop.kind);
      if (stop.name) place.push(stop.name);
      var sub = [place.join(' | '), addressLine(stop)].filter(Boolean).join(' - ');
      var on = stop.id === state.selectedId ? ' on' : '';
      return '<button type="button" class="stop' + on + '" data-id="' + esc(stop.id) + '">' +
        '<span class="stop-top"><span class="pill" style="background:' + meta.color + ';color:' + meta.ink + '">' +
        esc(meta.label) + '</span><span class="miles">' + esc(rowLabel(row)) + '</span></span>' +
        '<span class="stop-name">' + esc(stopTitle(stop)) + '</span>' +
        '<span class="lane">' + esc(sub) + '</span>' + mfCard(stop) + '</button>';
    }).join('');
    var more = '';
    if (pack.capped) {
      more = '<p class="fine">Showing ' + pack.rows.length + ' of ' + pack.total + '. Zoom in to shorten the list.</p>';
    }
    root.innerHTML = head + html + more;
  }

  function mfCard(stop) {
    var info = mfInfo(stop);
    return info.on ? mfRowHtml(info) : '';
  }

  function render(opts) {
    if (!state.data) return null;
    syncChrome();
    var pack = collect();
    drawMarkers(pack.markers || pack.rows);
    drawList(pack);
    if (opts && opts.fit && state.line && state.map) {
      state.map.fitBounds(state.line.getBounds(), { padding: [24, 24] });
    }
    return pack;
  }

  function findStop(id) {
    var stops = allStops();
    for (var i = 0; i < stops.length; i++) {
      if (stops[i].id === id) return stops[i];
    }
    return null;
  }

  function renderSheet(stop) {
    var meta = brandMeta(stop.brand);
    var digits = phoneDigits(stop.phone);
    var call = digits
      ? '<a class="btn gold block" data-skip-dial="1" href="tel:+1' + digits + '">Call ' + esc(stop.phone) + '</a>'
      : '<p class="fine">Phone not listed.</p>';
    var road = roadLine(stop);
    var flags = stop.brand === 'roadranger' ? '' : '<p class="stop-flag">' + (stop.tireCare ? 'Tire care' : 'Tire care not listed') + '</p>' +
      '<p class="stop-flag">' + (stop.truckService ? 'Truck service' : 'Truck service not listed') + '</p>';
    var parking = stop.parking ? '<p class="lane">' + esc(String(stop.parking)) + ' truck spaces</p>' : '';
    var page = safeUrl(stop.url);
    var pageLink = page ? '<p class="fine"><a href="' + esc(page) + '" target="_blank" rel="noopener">Store page</a></p>' : '';
    var lat = Number(stop.lat).toFixed(5);
    var lng = Number(stop.lng).toFixed(5);
    var apple = 'https://maps.apple.com/?daddr=' + lat + ',' + lng + '&dirflg=d';
    var google = 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng + '&travelmode=driving';
    $('stop-body').innerHTML =
      '<span class="pill" style="background:' + meta.color + ';color:' + meta.ink + '">' + esc(meta.label) + '</span>' +
      '<h2 id="stop-title">' + esc(stopTitle(stop)) + '</h2>' +
      '<p class="stop-place">' + esc(stop.name || '') + '</p>' +
      '<p class="stop-addr">' + esc(addressLine(stop)) + '</p>' +
      (road ? '<p class="lane">' + esc(road) + '</p>' : '') +
      parking +
      mfSheetHtml(mfInfo(stop)) +
      '<div class="stop-flags">' + flags + '</div>' +
      call +
      '<div class="row-actions">' +
      '<a class="btn gold" href="' + apple + '" target="_blank" rel="noopener">Apple Maps</a>' +
      '<a class="btn" href="' + google + '" target="_blank" rel="noopener">Google Maps</a>' +
      '</div>' +
      pageLink;
  }

  function openStop(id) {
    var stop = findStop(id);
    if (!stop) return;
    state.selectedId = id;
    renderSheet(stop);
    $('stop-sheet').hidden = false;
    var pinOn = document.querySelectorAll('.pin');
    pinOn.forEach(function (el) {
      el.classList.toggle('on', el.getAttribute('data-id') === id);
    });
    document.querySelectorAll('.stop').forEach(function (el) {
      el.classList.toggle('on', el.getAttribute('data-id') === id);
    });
    if (state.map) {
      var ll = [stop.lat, stop.lng];
      if (!state.map.getBounds().contains(ll) || state.map.getZoom() < 8) {
        state.map.setView(ll, Math.max(state.map.getZoom(), 10));
      } else {
        state.map.panTo(ll);
      }
    }
  }

  function closeSheet() {
    $('stop-sheet').hidden = true;
  }

  function showYou(here) {
    if (!state.map || !window.L) return;
    if (state.you) state.map.removeLayer(state.you);
    state.you = null;
    if (!here) return;
    var accuracy = Number(here.accuracy);
    var layers = [];
    if (isFinite(accuracy) && accuracy > 0) {
      layers.push(L.circle([here.lat, here.lng], {
        radius: accuracy,
        color: '#F2C94C',
        weight: 1,
        fillColor: '#F2C94C',
        fillOpacity: 0.15
      }));
    }
    layers.push(L.circleMarker([here.lat, here.lng], {
      radius: 8,
      color: '#FFFFFF',
      weight: 3,
      fillColor: '#0EA5E9',
      fillOpacity: 1
    }));
    state.you = L.layerGroup(layers).addTo(state.map);
  }

  function showLine(geometry) {
    if (!state.map || !window.L) return;
    if (state.line) state.map.removeLayer(state.line);
    state.line = null;
    if (!geometry) return;
    var B = window.BRMap;
    var group = L.layerGroup();
    L.geoJSON(geometry, { pane: 'route', style: { color: B ? B.COL.casing : '#0A0714', weight: 11, opacity: 0.92, lineCap: 'round', lineJoin: 'round' } }).addTo(group);
    L.geoJSON(geometry, { pane: 'route', style: { color: B ? B.COL.route : '#F2C94C', weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round' } }).addTo(group);
    // Green start and red end pins (city level: the route ends are rounded to 0.01 degree).
    var rt = state.route;
    if (B && rt && rt.from && rt.to) {
      function endPin(pt, kind) {
        return L.marker([Math.round(pt.lat * 100) / 100, Math.round(pt.lng * 100) / 100], {
          pane: 'route', icon: B.pin(kind, kind === 'pickup' ? 'A' : 'B'), keyboard: false, interactive: false
        });
      }
      endPin(rt.from, 'pickup').addTo(group);
      endPin(rt.to, 'drop').addTo(group);
    }
    state.line = group.addTo(state.map);
  }

  function syncChrome() {
    var near = $('stops-near');
    var route = $('stops-route');
    if (near) near.setAttribute('aria-pressed', state.mode === 'near' ? 'true' : 'false');
    if (route) route.setAttribute('aria-pressed', state.mode === 'route' ? 'true' : 'false');
    var form = $('stops-route-form');
    if (form) form.hidden = state.mode !== 'route';
    document.querySelectorAll('#stops-brands button').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-brand') === state.brand ? 'true' : 'false');
    });
    document.querySelectorAll('#stops-corridor button').forEach(function (btn) {
      btn.setAttribute('aria-pressed', Number(btn.getAttribute('data-miles')) === state.corridor ? 'true' : 'false');
    });
    var banner = $('stops-offline');
    if (banner) banner.hidden = !state.offline;
  }

  function rememberStops(data) {
    try {
      localStorage.setItem(STOPS_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: data }));
    } catch (err) { /* quota or private mode */ }
  }

  function recallStops() {
    try {
      var raw = localStorage.getItem(STOPS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function updateStamp() {
    var data = state.data;
    if (!data) return;
    var count = data.count || (data.stops && data.stops.length) || 0;
    $('stops-stamp').textContent = count.toLocaleString() + ' stops as of ' + formatDataDate(data.fetched_at) +
      (state.mf && state.mf.stops ? ' + ' + state.mf.stops.length + ' Mudflap partner stops' : '');
  }

  function applyStops(data, offline) {
    state.data = data;
    state.offline = !!offline;
    updateStamp();
    syncChrome();
    render();
  }

  function loadStops() {
    var cached = recallStops();
    if (cached && cached.data && cached.data.stops && !state.data) {
      applyStops(cached.data, true);
    } else if (!state.data) {
      setStatus('Loading stops...');
    }
    inflight = fetch('data/stops.json', { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('status');
      var offline = res.headers.get('X-Feed-Cache') === '1';
      return res.json().then(function (data) {
        return { data: data, offline: offline };
      });
    }).then(function (pack) {
      if (!pack.data || !pack.data.stops || !pack.data.stops.length) throw new Error('shape');
      rememberStops(pack.data);
      applyStops(pack.data, pack.offline);
      if ($('stops-status').textContent === 'Loading stops...') setStatus('');
    }).catch(function () {
      if (state.data) {
        state.offline = true;
        syncChrome();
        return;
      }
      $('stops-stamp').textContent = 'Truck stops did not load.';
      setStatus('The stop list needs one online visit. After that it stays on this phone.');
    }).then(function () {
      inflight = null;
    });
  }

  function ensureMap() {
    var el = $('stops-map');
    if (!el || state.map) return;
    if (!window.L) {
      el.innerHTML = '<p class="fine map-fallback">The map did not load. The stop list below still works.</p>';
      if (window.BlackRamLoadLeaflet) window.BlackRamLoadLeaflet();
      return;
    }
    if (el.querySelector('.map-fallback')) el.innerHTML = '';
    var B = window.BRMap;
    state.map = L.map(el, { zoomControl: false, attributionControl: false }).setView([31.8, -90.5], 5);
    L.control.zoom({ position: 'topright' }).addTo(state.map);
    L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(state.map);
    state.map.createPane('route');
    var routePane = state.map.getPane('route');
    routePane.style.zIndex = 650;
    routePane.style.pointerEvents = 'none';
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      attribution: 'Tiles (c) Esri'
    }).addTo(state.map);
    if (B) {
      B.homeMarker(state.map, false);
      B.legendControl(state.map, '<div class="br-lg">' +
        '<span><i class="br-sw"></i>Route</span>' +
        '<span><i class="br-dot p"></i>Start</span><span><i class="br-dot dr"></i>End</span>' +
        '<span><i class="br-dot y"></i>You</span><span><i class="br-dot h"></i>Home base</span></div>');
    } else {
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 16,
        attribution: 'Tiles (c) <a href="https://www.esri.com/">Esri</a>'
      }).addTo(state.map);
    }
    state.map.on('click', function () { closeSheet(); });
    state.map.on('moveend', function () {
      if (listMode() === 'view' && state.data) render();
    });
    // Start on the Gulf corridor (Houston to Jacksonville, home base inside) instead of a fixed center
    // that cut Texas off the left edge at 390 px. Skipped once the user moves the map or a route/GPS fit ran.
    state.map.getContainer().addEventListener('pointerdown', function () { state.userMoved = true; }, { passive: true });
    function pinSize() {
      var small = state.map && state.map.getZoom() <= 6;
      state.map.getContainer().classList.toggle('pins-sm', !!small);
    }
    state.map.on('zoomend', pinSize);
    function fitHome() {
      if (!state.map || state.userMoved || state.line || state.mode === 'near') return;
      state.map.fitBounds([[27.2, -99.0], [33.2, -79.5]], { padding: [4, 4], animate: false });
    }
    fitHome(); pinSize();
    setTimeout(function () {
      if (state.map) { state.map.invalidateSize(); fitHome(); pinSize(); }
    }, 80);
  }

  function nearMe() {
    if (!navigator.geolocation) {
      setStatus('This phone does not share location. Use Along route.');
      return;
    }
    setStatus('Finding you...');
    navigator.geolocation.getCurrentPosition(function (pos) {
      state.here = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy
      };
      state.mode = 'near';
      state.route = null;
      showLine(null);
      var shown = render();
      showYou(state.here);
      if (state.map && shown && shown.rows.length) {
        var bounds = L.latLngBounds([[state.here.lat, state.here.lng]]);
        shown.rows.slice(0, 8).forEach(function (row) {
          bounds.extend([row.stop.lat, row.stop.lng]);
        });
        state.map.fitBounds(bounds, { padding: [32, 32], maxZoom: 12 });
      }
      setStatus('Sorted by miles from you.');
    }, function (err) {
      if (err && err.code === 1) {
        setStatus('Location is blocked. Allow it for Black Ram, or use Along route.');
      } else {
        setStatus('No GPS fix. Step outside and try again, or use Along route.');
      }
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 });
  }

  function pause(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function geoCache() {
    try {
      return JSON.parse(localStorage.getItem(GEO_KEY) || '{}');
    } catch (err) {
      return {};
    }
  }

  function rememberGeo(key, hit) {
    var all = geoCache();
    all[key] = { lat: hit.lat, lng: hit.lng, label: hit.label, at: Date.now() };
    var keys = Object.keys(all);
    if (keys.length > 40) {
      keys.sort(function (a, b) { return (all[a].at || 0) - (all[b].at || 0); });
      keys.slice(0, keys.length - 40).forEach(function (keyName) { delete all[keyName]; });
    }
    try { localStorage.setItem(GEO_KEY, JSON.stringify(all)); } catch (err) { /* ignore */ }
  }

  function nominatim(query) {
    var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=' +
      encodeURIComponent(query);
    var wait = Math.max(0, 1100 - (Date.now() - lastNominatim));
    return pause(wait).then(function () {
      lastNominatim = Date.now();
      return fetch(url, { headers: { Accept: 'application/json' } });
    }).then(function (res) {
      if (!res.ok) throw new Error('geocode');
      return res.json();
    }).then(function (rows) {
      if (!rows || !rows.length) return null;
      var lat = Number(rows[0].lat);
      var lng = Number(rows[0].lon);
      if (!isFinite(lat) || !isFinite(lng)) return null;
      return { lat: lat, lng: lng, label: rows[0].display_name || query };
    });
  }

  function photon(query) {
    var url = 'https://photon.komoot.io/api/?limit=1&lang=en&lat=31.5&lon=-90&q=' + encodeURIComponent(query);
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('geocode');
      return res.json();
    }).then(function (data) {
      var feature = data && data.features && data.features[0];
      var coords = feature && feature.geometry && feature.geometry.coordinates;
      if (!coords) return null;
      var props = feature.properties || {};
      var label = [props.name, props.city, props.state].filter(Boolean).join(', ') || query;
      if (!isFinite(coords[1]) || !isFinite(coords[0])) return null;
      return { lat: coords[1], lng: coords[0], label: label };
    });
  }

  function geocode(raw) {
    var query = String(raw || '').replace(/\s+/g, ' ').trim();
    var key = query.toLowerCase();
    var cached = geoCache()[key];
    if (cached && isFinite(cached.lat) && isFinite(cached.lng)) {
      return Promise.resolve({ lat: cached.lat, lng: cached.lng, label: cached.label || query });
    }
    return nominatim(query).catch(function () { return null; }).then(function (hit) {
      if (hit) return hit;
      return photon(query).catch(function () { return null; });
    }).then(function (hit) {
      if (hit) rememberGeo(key, hit);
      return hit;
    });
  }

  function routeLine(from, to) {
    var url = 'https://router.project-osrm.org/route/v1/driving/' +
      from.lng.toFixed(5) + ',' + from.lat.toFixed(5) + ';' +
      to.lng.toFixed(5) + ',' + to.lat.toFixed(5) +
      '?overview=full&geometries=geojson&steps=false';
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('route');
      return res.json();
    }).then(function (data) {
      if (!data || data.code !== 'Ok' || !data.routes || !data.routes[0]) throw new Error('route');
      return data.routes[0];
    });
  }

  function friendly(err) {
    var msg = err && err.message ? err.message : '';
    if (msg.indexOf('Could not find') === 0) return msg;
    return 'Routing is busy or offline. Try again in a minute. The stop list stays on this phone.';
  }

  function runRoute() {
    if (routing) return;
    var pickup = $('stops-pickup').value.replace(/\s+/g, ' ').trim();
    var delivery = $('stops-delivery').value.replace(/\s+/g, ' ').trim();
    if (!pickup || !delivery) {
      setStatus('Enter a pickup and a delivery.');
      return;
    }
    routing = true;
    $('stops-go').disabled = true;
    setStatus('Finding ' + pickup + '...');
    geocode(pickup).then(function (from) {
      if (!from) throw new Error('Could not find "' + pickup + '". Try city and state, like Houston TX.');
      setStatus('Finding ' + delivery + '...');
      return geocode(delivery).then(function (to) {
        if (!to) throw new Error('Could not find "' + delivery + '". Try city and state, like Pensacola FL.');
        setStatus('Routing...');
        return routeLine(from, to).then(function (route) {
          return { from: from, to: to, route: route };
        });
      });
    }).then(function (pack) {
      var geometry = pack.route.geometry;
      var built = buildRoute(geometry && geometry.coordinates);
      if (!built) throw new Error('route');
      state.mode = 'route';
      state.route = {
        from: pack.from,
        to: pack.to,
        geometry: geometry,
        built: built,
        roadMiles: pack.route.distance / 1609.344
      };
      showLine(geometry);
      var shown = render({ fit: true });
      var count = shown ? shown.rows.length : 0;
      setStatus(Math.round(state.route.roadMiles) + ' mi route | ' + count + ' stops within ' + state.corridor + ' mi, in order along the road.');
    }).catch(function (err) {
      setStatus(friendly(err));
    }).then(function () {
      routing = false;
      var button = $('stops-go');
      if (button) button.disabled = false;
    });
  }

  function savedLoads(feed) {
    var rows = [];
    ((feed && feed.months) || []).forEach(function (month) {
      (month.loads || []).forEach(function (load) {
        var lane = String(load.lane || '');
        var parts = lane.split(/\s*(?:\u2192|->|\u2013|\u2014)\s*|\s+to\s+/);
        if (parts.length < 2) return;
        var pickup = parts[0].trim();
        var delivery = parts[parts.length - 1].trim();
        if (!pickup || !delivery) return;
        rows.push({
          date: load.date || '',
          desc: load.desc || lane,
          pickup: pickup,
          delivery: delivery
        });
      });
    });
    rows.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
    return rows;
  }

  function fillLoads() {
    var select = $('stops-load');
    if (!select) return;
    var feed = window.BlackRam && BlackRam.getFeed ? BlackRam.getFeed() : null;
    var loads = savedLoads(feed);
    loadsById = {};
    var previous = select.value;
    var html = '<option value="">Pick a saved load</option>';
    loads.forEach(function (load, index) {
      var id = String(index);
      loadsById[id] = load;
      var label = (load.date ? load.date + ' | ' : '') + load.desc;
      html += '<option value="' + id + '">' + esc(label) + '</option>';
    });
    select.innerHTML = html;
    if (loadsById[previous]) select.value = previous;
    select.disabled = loads.length === 0;
  }

  function useLoadCheck() {
    var pickup = $('pickup');
    var delivery = $('delivery');
    var from = pickup ? pickup.value.replace(/\s+/g, ' ').trim() : '';
    var to = delivery ? delivery.value.replace(/\s+/g, ' ').trim() : '';
    if (!from && !to) {
      setStatus('Enter a pickup and delivery on Rate Check first.');
      return;
    }
    if (from) $('stops-pickup').value = from;
    if (to) $('stops-delivery').value = to;
    setStatus('Filled from Rate Check.');
  }

  function show() {
    ensureMap();
    fillLoads();
    if (!state.data && !inflight) loadStops();
    if (!state.mfAsked) { state.mfAsked = true; loadMudflap(); }
    setTimeout(function () {
      if (state.map) {
        var before = state.map.getSize().x;
        state.map.invalidateSize();
        if (!state.fitDone && before < 50 && !state.userMoved && !state.line && state.mode !== 'near') {
          state.map.fitBounds([[27.2, -99.0], [33.2, -79.5]], { padding: [4, 4], animate: false });
        }
        state.fitDone = true;
      }
      if (state.data && listMode() === 'view') render();
    }, 60);
  }

  function init() {
    var near = $('stops-near');
    var routeBtn = $('stops-route');
    if (!near || !routeBtn) return;
    near.addEventListener('click', nearMe);
    routeBtn.addEventListener('click', function () {
      state.mode = 'route';
      syncChrome();
      if (state.route && state.route.built) render();
      else setStatus('Enter a pickup and a delivery. City and state works best.');
    });
    document.querySelectorAll('#stops-brands button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.brand = btn.getAttribute('data-brand') || 'all';
        render();
      });
    });
    document.querySelectorAll('#stops-corridor button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.corridor = Number(btn.getAttribute('data-miles')) || 10;
        syncChrome();
        if (state.route && state.route.built) {
          var shown = render();
          var count = shown ? shown.rows.length : 0;
          setStatus(count + ' stops within ' + state.corridor + ' mi of the route.');
        }
      });
    });
    $('stops-route-form').addEventListener('submit', function (event) {
      event.preventDefault();
      runRoute();
    });
    $('stops-load').addEventListener('change', function () {
      var load = loadsById[$('stops-load').value];
      if (!load) return;
      $('stops-pickup').value = load.pickup;
      $('stops-delivery').value = load.delivery;
    });
    $('stops-from-check').addEventListener('click', useLoadCheck);
    $('stops-list').addEventListener('click', function (event) {
      var button = event.target.closest('.stop');
      if (!button) return;
      openStop(button.getAttribute('data-id'));
    });
    $('stop-close').addEventListener('click', closeSheet);
    $('stop-backdrop').addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && $('stop-sheet') && !$('stop-sheet').hidden) closeSheet();
    });
    document.addEventListener('blackram:leaflet', function () {
      if ((document.documentElement.getAttribute('data-tab') || '') === 'stops') show();
    });
  }

  var catalogReady = null;
  function normalizeStop(stop, brandFallback) {
    var brand = stop.brand || brandFallback || '';
    var lat = Number(stop.lat);
    var lng = Number(stop.lng != null ? stop.lng : stop.lon);
    if (!isFinite(lat) || !isFinite(lng)) return null;
    return {
      id: stop.id || (brand + '-' + lat.toFixed(4) + '-' + lng.toFixed(4)),
      brand: brand,
      number: stop.number || '',
      name: stop.name || '',
      city: stop.city || '',
      state: stop.state || '',
      lat: lat,
      lng: lng,
      highway: stop.highway || '',
      exit: stop.exit || '',
      parking: stop.parking,
      tireCare: stop.tireCare,
      truckService: stop.truckService,
      mudflap: stop.mudflap || ''
    };
  }
  function fillPilotPlace(stop, known) {
    if (stop.city && stop.state) return stop;
    var best = null;
    var bestMi = 18;
    for (var i = 0; i < known.length; i++) {
      var other = known[i];
      if (!other.city || !other.state) continue;
      var mi = milesBetween(stop.lat, stop.lng, other.lat, other.lng);
      if (mi < bestMi) { bestMi = mi; best = other; }
    }
    if (best) {
      if (!stop.city) stop.city = best.city;
      if (!stop.state) stop.state = best.state;
      if (!stop.highway && best.highway) stop.highway = best.highway;
    }
    return stop;
  }
  function ensureCatalog() {
    if (catalogReady) return catalogReady;
    catalogReady = Promise.all([
      fetch('data/stops.json', { cache: 'force-cache' }).then(function (r) { return r.ok ? r.json() : { stops: [] }; }).catch(function () { return { stops: [] }; }),
      fetch('data/mudflap_stops.json', { cache: 'force-cache' }).then(function (r) { return r.ok ? r.json() : { stops: [] }; }).catch(function () { return { stops: [] }; }),
      fetch('data/pilot_fj.json', { cache: 'force-cache' }).then(function (r) { return r.ok ? r.json() : { stops: [] }; }).catch(function () { return { stops: [] }; }),
      fetch('data/diesel_prices.json', { cache: 'force-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (pack) {
      if (pack[0] && pack[0].stops && pack[0].stops.length && !state.data) state.data = pack[0];
      if (pack[1] && pack[1].stops && !state.mf) state.mf = pack[1];
      if (pack[3] && pack[3].eia && !state.diesel) state.diesel = pack[3];
      var base = ((pack[0] && pack[0].stops) || []).map(function (s) { return normalizeStop(s); }).filter(Boolean);
      var extra = ((pack[1] && pack[1].stops) || []).map(function (s) { return normalizeStop(s, 'roadranger'); }).filter(Boolean);
      var pilots = ((pack[2] && pack[2].stops) || []).map(function (s) { return normalizeStop(s, s.brand || 'pilot'); }).filter(Boolean);
      pilots.forEach(function (s) { fillPilotPlace(s, base); });
      return { stops: base.concat(extra).concat(pilots), diesel: state.diesel, mudflap: state.mf };
    });
    return catalogReady;
  }
  function dieselFor(stateCode) {
    var d = state.diesel;
    if (!d || !d.eia || !d.eia.regions || !d.state_to_region) return null;
    var reg = d.state_to_region[String(stateCode || '').toUpperCase()];
    var row = reg && d.eia.regions[reg];
    if (!row || !isFinite(Number(row.usd_gal))) return null;
    return { region: reg, usd: Number(row.usd_gal), week: row.week || d.eia.week || '' };
  }
  function mudflapNote(brand) {
    var disc = mfDisc(brand);
    if (!(disc > 0) && brand !== 'loves' && brand !== 'pilot' && brand !== 'flying-j') {
      return 'Mudflap discount is an estimate. The Mudflap app shows the stop price.';
    }
    if (brand === 'loves' || brand === 'pilot' || brand === 'flying-j') {
      return 'Mudflap card discount is about 2 cents/gal at this brand. Check the Mudflap app for the stop price.';
    }
    return 'Mudflap discount estimate about ' + Math.round(disc * 100) + ' cents/gal. Check the Mudflap app for the stop price.';
  }
  function directions(lat, lng) {
    var a = Number(lat).toFixed(5);
    var b = Number(lng).toFixed(5);
    return {
      apple: 'https://maps.apple.com/?daddr=' + a + ',' + b + '&dirflg=d',
      google: 'https://www.google.com/maps/dir/?api=1&destination=' + a + ',' + b + '&travelmode=driving'
    };
  }

  window.BlackRamStops = {
    show: show,
    onFeed: fillLoads,
    brandMeta: brandMeta,
    roadLine: roadLine,
    milesBetween: milesBetween,
    ensureCatalog: ensureCatalog,
    dieselFor: dieselFor,
    mudflapNote: mudflapNote,
    directions: directions
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* Black Ram Logistics - Fuel tab map of places to fuel.
   Plots truck-stop fuel locations around the truck and the current load
   route. Past fill-ups stay off the map unless Used stations is on, and
   then only as a thin ring. Stop data and price helpers come from stops.js.
   Cards show brand, city, and exit only. No street addresses.
   Leaflet loads with the Fuel tab. No auto refresh. Plain ASCII. */
(function () {
  'use strict';

  var BRANDS = [
    ['all', 'All'],
    ['loves', "Love's"],
    ['ta', 'TA'],
    ['ta-express', 'TA Express'],
    ['petro', 'Petro'],
    ['roadranger', 'Road Ranger'],
    ['pilot', 'Pilot'],
    ['flying-j', 'Flying J']
  ];
  var NEAR_MI = 90;
  var ROUTE_MI = 12;
  var st = { brand: 'all', where: 'truck', used: false, openId: '', me: null };
  var map = null;
  var layer = null;
  var lineLayer = null;
  var fittedFor = '';
  var drawing = false;
  var catalog = [];
  var dieselReady = false;
  var fpRef = null;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function stopsApi() { return window.BlackRamStops || null; }
  function brandMeta(brand) {
    var api = stopsApi();
    if (api && api.brandMeta) return api.brandMeta(brand);
    return { label: brand || 'Stop', short: '*', color: '#D4A62A', ink: '#0E0E10' };
  }
  function milesBetween(aLat, aLon, bLat, bLon) {
    var api = stopsApi();
    if (api && api.milesBetween) return api.milesBetween(aLat, aLon, bLat, bLon);
    var r = 3958.7613;
    var p1 = aLat * Math.PI / 180, p2 = bLat * Math.PI / 180;
    var dLat = (bLat - aLat) * Math.PI / 180, dLon = (bLon - aLon) * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function truckPoint() {
    var t = window.BlackRamTruck && window.BlackRamTruck.get ? window.BlackRamTruck.get() : null;
    if (t && t.lat != null && t.lon != null) return { lat: Number(t.lat), lon: Number(t.lon), label: t.city || t.label || 'Truck' };
    return { lat: 30.33, lon: -81.66, label: 'Jacksonville, FL' };
  }
  function anchor() {
    if (st.where === 'me' && st.me) return st.me;
    return truckPoint();
  }
  function currentRoute() {
    var app = window.BlackRamApp;
    var load = app && app.currentRollingLoad ? app.currentRollingLoad() : null;
    if (!load) return null;
    var a = load.pickup_coord;
    var b = load.drop_coord;
    if (!a || !b || a.lat == null || b.lat == null) return null;
    return {
      from: { lat: Number(a.lat), lon: Number(a.lon != null ? a.lon : a.lng) },
      to: { lat: Number(b.lat), lon: Number(b.lon != null ? b.lon : b.lng) },
      label: (load.pickup_place || 'Pickup') + ' to ' + (load.drop_place || 'Drop')
    };
  }
  function offRoute(route, lat, lon) {
    var ax = route.from.lon, ay = route.from.lat, bx = route.to.lon, by = route.to.lat;
    var dx = bx - ax, dy = by - ay;
    var len2 = dx * dx + dy * dy;
    var t = len2 > 0 ? ((lon - ax) * dx + (lat - ay) * dy) / len2 : 0;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return milesBetween(lat, lon, ay + t * dy, ax + t * dx);
  }
  function usedKeys(fp) {
    var keys = {};
    ((fp && fp.lines) || []).forEach(function (line) {
      if (!line || (line.type && line.type !== 'charge' && !line.product)) return;
      var city = String(line.city || line.station_city || '').toLowerCase();
      var vendor = String(line.vendor || line.station || '').toLowerCase();
      if (!city) {
        var m = vendor.match(/\b([a-z][a-z .'-]{2,}),\s*([a-z]{2})\b/);
        if (m) city = m[1];
      }
      if (city) keys[city] = 1;
    });
    return keys;
  }
  function visibleStops(fp) {
    var here = anchor();
    var route = currentRoute();
    var used = st.used ? usedKeys(fp) : null;
    return catalog.filter(function (s) {
      if (st.brand !== 'all' && s.brand !== st.brand) return false;
      var near = milesBetween(here.lat, here.lon, s.lat, s.lng) <= NEAR_MI;
      var along = route ? offRoute(route, s.lat, s.lng) <= ROUTE_MI : false;
      if (!near && !along) return false;
      s.used = !!(used && s.city && used[String(s.city).toLowerCase()]);
      s.miles = milesBetween(here.lat, here.lon, s.lat, s.lng);
      return true;
    }).sort(function (a, b) { return a.miles - b.miles; });
  }
  function placeLine(stop) {
    var city = [stop.city, stop.state].filter(Boolean).join(', ');
    var road = '';
    var api = stopsApi();
    if (api && api.roadLine) road = api.roadLine(stop);
    else if (stop.highway) road = stop.highway;
    return [city || 'City not listed', road].filter(Boolean).join(' | ');
  }
  function amenityLine(stop) {
    var bits = [];
    if (stop.parking) bits.push(stop.parking + ' truck spaces');
    if (stop.tireCare) bits.push('Tire care');
    if (stop.truckService) bits.push('Truck service');
    return bits.join(' | ');
  }
  function priceLine(stop) {
    var api = stopsApi();
    var row = api && api.dieselFor ? api.dieselFor(stop.state) : null;
    if (!row) return 'EIA regional diesel price is not listed for this state.';
    return 'EIA ' + row.region + ' diesel $' + row.usd.toFixed(2) + '/gal';
  }
  function html() {
    var brandChips = BRANDS.map(function (b) {
      return '<button type="button" class="fp-filter" data-fm-brand="' + b[0] + '" aria-pressed="' + (st.brand === b[0] ? 'true' : 'false') + '">' + b[1] + '</button>';
    }).join('');
    return '<section class="fin-card fp-card fp-fuel-map-card" id="fp-fuel-map-card">' +
      '<div class="fin-kicker">Fuel locations</div>' +
      '<p class="fp-note">Truck stops near the truck and the current load route. City and exit only.</p>' +
      '<div class="fp-filters" role="group" aria-label="Map center">' +
      '<button type="button" class="fp-filter" data-fm-where="truck" aria-pressed="' + (st.where === 'truck' ? 'true' : 'false') + '">Near truck</button>' +
      '<button type="button" class="fp-filter" data-fm-where="me" aria-pressed="' + (st.where === 'me' ? 'true' : 'false') + '">Near me</button>' +
      '<button type="button" class="fp-filter" data-fm-used="1" aria-pressed="' + (st.used ? 'true' : 'false') + '">Used stations</button>' +
      '</div>' +
      '<div class="fp-filters" role="group" aria-label="Filter fuel locations by brand">' + brandChips + '</div>' +
      '<div class="fp-map-legend" aria-hidden="true"><span><i class="fp-lg-loves"></i>Love\'s</span><span><i class="fp-lg-ta"></i>TA</span><span><i class="fp-lg-tx"></i>TA Express</span><span><i class="fp-lg-petro"></i>Petro</span><span><i class="fp-lg-rr"></i>Road Ranger</span><span><i class="fp-lg-pilot"></i>Pilot</span><span><i class="fp-lg-fj"></i>Flying J</span></div>' +
      '<div class="fp-fuel-map" id="fp-fuel-map" role="img" aria-label="Map of fuel locations"></div>' +
      '<div class="fp-map-card" id="fp-map-card" hidden></div>' +
      '<p class="fp-note" id="fp-map-empty" hidden>No fuel locations in this view.</p>' +
      '<p class="fp-note" id="fp-map-status" role="status"></p>' +
      '</section>';
  }
  function cardHtml(stop) {
    var meta = brandMeta(stop.brand);
    var api = stopsApi();
    var dir = api && api.directions ? api.directions(stop.lat, stop.lng) : {
      apple: 'https://maps.apple.com/?daddr=' + stop.lat + ',' + stop.lng + '&dirflg=d',
      google: 'https://www.google.com/maps/dir/?api=1&destination=' + stop.lat + ',' + stop.lng + '&travelmode=driving'
    };
    var note = api && api.mudflapNote ? api.mudflapNote(stop.brand) : 'Mudflap discount is an estimate. Check the Mudflap app for the stop price.';
    var amen = amenityLine(stop);
    return '<button type="button" class="fp-map-card-x" data-fm-close="1" aria-label="Close stop card">Close</button>' +
      '<b>' + esc(meta.label) + '</b>' +
      '<span>' + esc(placeLine(stop)) + '</span>' +
      (amen ? '<span>' + esc(amen) + '</span>' : '') +
      '<span>' + esc(priceLine(stop)) + '</span>' +
      '<span>' + esc(note) + '</span>' +
      '<span class="fp-map-dirs"><a href="' + dir.apple + '" target="_blank" rel="noopener">Apple Maps</a>' +
      '<a href="' + dir.google + '" target="_blank" rel="noopener">Google Maps</a></span>';
  }
  function closeCard() {
    st.openId = '';
    var card = document.getElementById('fp-map-card');
    if (card) { card.hidden = true; card.innerHTML = ''; }
  }
  function openCard(stop) {
    var card = document.getElementById('fp-map-card');
    if (!card || !stop) return;
    st.openId = stop.id;
    card.hidden = false;
    card.innerHTML = cardHtml(stop);
  }
  function destroy() {
    closeCard();
    if (map) {
      try { map.remove(); } catch (e) { /* ignore */ }
    }
    map = null;
    layer = null;
    lineLayer = null;
    fittedFor = '';
    drawing = false;
  }
  function cluster(stops, zoom) {
    if (zoom >= 8 || stops.length < 4) return stops.map(function (s) { return { cluster: false, stop: s, lat: s.lat, lon: s.lng }; });
    var cell = zoom >= 7 ? 0.28 : zoom >= 6 ? 0.55 : 1.1;
    var buckets = {};
    stops.forEach(function (s) {
      var key = Math.round(s.lat / cell) + ':' + Math.round(s.lng / cell);
      if (!buckets[key]) buckets[key] = [];
      buckets[key].push(s);
    });
    return Object.keys(buckets).map(function (k) {
      var list = buckets[k];
      if (list.length === 1) return { cluster: false, stop: list[0], lat: list[0].lat, lon: list[0].lng };
      var lat = 0, lon = 0;
      var brands = {};
      list.forEach(function (s) {
        lat += s.lat;
        lon += s.lng;
        brands[s.brand] = (brands[s.brand] || 0) + 1;
      });
      var brandKeys = Object.keys(brands);
      return {
        cluster: true,
        stops: list,
        lat: lat / list.length,
        lon: lon / list.length,
        count: list.length,
        brand: brandKeys.length === 1 ? brandKeys[0] : ''
      };
    });
  }
  function draw(fp) {
    if (!window.L || !map || drawing) return;
    drawing = true;
    try { drawNow(fp); }
    catch (err) { drawing = false; throw err; }
  }
  function drawNow(fp) {
    if (layer) map.removeLayer(layer);
    if (lineLayer) map.removeLayer(lineLayer);
    layer = L.layerGroup().addTo(map);
    lineLayer = L.layerGroup().addTo(map);
    var stops = visibleStops(fp);
    var empty = document.getElementById('fp-map-empty');
    if (empty) empty.hidden = stops.length > 0;
    var here = anchor();
    var route = currentRoute();
    L.circleMarker([here.lat, here.lon], {
      radius: 7, color: '#FFFFFF', weight: 2, fillColor: '#38BDF8', fillOpacity: 1
    }).addTo(lineLayer);
    if (route) {
      L.polyline([[route.from.lat, route.from.lon], [route.to.lat, route.to.lon]], {
        color: '#F2C94C', weight: 3, opacity: 0.7, interactive: false
      }).addTo(lineLayer);
    }
    cluster(stops, map.getZoom()).forEach(function (item) {
      if (item.cluster) {
        var meta = item.brand ? brandMeta(item.brand) : { color: '#2A2A2E', ink: '#F5F1E6' };
        var icon = L.divIcon({
          className: 'fp-fuel-pin-wrap',
          html: '<div class="fp-fuel-pin cluster" style="background:' + meta.color + ';color:' + meta.ink + '">' + item.count + '</div>',
          iconSize: [32, 32],
          iconAnchor: [16, 16]
        });
        L.marker([item.lat, item.lon], { icon: icon, keyboard: true, title: item.count + ' stops' }).addTo(layer).on('click', function (ev) {
          if (ev && ev.originalEvent) L.DomEvent.stop(ev.originalEvent);
          map.setView([item.lat, item.lon], Math.min(11, map.getZoom() + 2));
        });
        return;
      }
      var stop = item.stop;
      var meta = brandMeta(stop.brand);
      var ring = stop.used ? ' used' : '';
      var icon = L.divIcon({
        className: 'fp-fuel-pin-wrap',
        html: '<div class="fp-fuel-pin' + ring + '" data-fm-id="' + esc(stop.id) + '" style="background:' + meta.color + ';color:' + meta.ink + '">' + esc(meta.short) + '</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
      L.marker([stop.lat, stop.lng], { icon: icon, keyboard: true, title: brandMeta(stop.brand).label }).addTo(layer).on('click', function (ev) {
        if (ev && ev.originalEvent) L.DomEvent.stop(ev.originalEvent);
        openCard(stop);
      });
    });
    var fitKey = st.where + ':' + st.brand + ':' + (route ? route.label : '') + ':' + here.lat.toFixed(2);
    if (fittedFor !== fitKey) {
      var bounds = L.latLngBounds([[here.lat, here.lon]]);
      stops.slice(0, 12).forEach(function (s) { bounds.extend([s.lat, s.lng]); });
      if (route) {
        bounds.extend([route.from.lat, route.from.lon]);
        bounds.extend([route.to.lat, route.to.lon]);
      }
      map.fitBounds(bounds.pad(0.2), { maxZoom: 7, animate: false });
      fittedFor = fitKey;
    }
    if (st.openId) {
      var keep = stops.filter(function (s) { return s.id === st.openId; })[0];
      if (keep) openCard(keep);
      else closeCard();
    }
    drawing = false;
  }
  function ensureMap(fp) {
    var host = document.getElementById('fp-fuel-map');
    if (!host || !window.L) return;
    if (map && map.getContainer() !== host) destroy();
    if (!map) {
      map = L.map(host, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      if (window.BRMap && window.BRMap.tiles) window.BRMap.tiles(map, 16);
      else {
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 16,
          attribution: 'Tiles (c) Esri'
        }).addTo(map);
      }
      map.on('click', function () { closeCard(); });
      map.on('zoomend', function () { if (fittedFor) draw(fp); });
    }
    setTimeout(function () { if (map) map.invalidateSize(); draw(fp); }, 40);
  }
  function setStatus(text) {
    var el = document.getElementById('fp-map-status');
    if (el) el.textContent = text || '';
  }
  function rerender() {
    if (window.BlackRamFuelPay && window.BlackRamFuelPay.render) window.BlackRamFuelPay.render();
  }
  function bind(root, fp) {
    root = root || document;
    fpRef = fp;
    if (!document.getElementById('fp-fuel-map')) return;
    root.querySelectorAll('[data-fm-brand]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.brand = btn.getAttribute('data-fm-brand') || 'all';
        fittedFor = '';
        rerender();
      });
    });
    root.querySelectorAll('[data-fm-where]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var where = btn.getAttribute('data-fm-where') || 'truck';
        if (where === 'me') {
          if (!navigator.geolocation) { setStatus('This phone does not share location.'); return; }
          setStatus('Finding you...');
          navigator.geolocation.getCurrentPosition(function (pos) {
            st.me = { lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'You' };
            st.where = 'me';
            fittedFor = '';
            rerender();
          }, function () {
            setStatus('Location is blocked. Near truck still works.');
          }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
          return;
        }
        st.where = 'truck';
        fittedFor = '';
        rerender();
      });
    });
    var usedBtn = root.querySelector('[data-fm-used]');
    if (usedBtn) {
      usedBtn.addEventListener('click', function () {
        st.used = !st.used;
        rerender();
      });
    }
    var card = document.getElementById('fp-map-card');
    if (card) {
      card.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-fm-close]')) closeCard();
      });
    }
    function start() {
      var ready = stopsApi() && stopsApi().ensureCatalog ? stopsApi().ensureCatalog() : Promise.resolve({ stops: [] });
      ready.then(function (pack) {
        catalog = (pack && pack.stops) || [];
        dieselReady = !!(pack && pack.diesel);
        ensureMap(fp);
      });
    }
    function withStops() {
      if (stopsApi() && stopsApi().ensureCatalog) { start(); return; }
      if (window.BlackRamLoadScript) window.BlackRamLoadScript('stops.js?v=387', start);
      else start();
    }
    function withMaps() {
      if (window.BRMap) { withStops(); return; }
      if (window.BlackRamLoadScript) window.BlackRamLoadScript('maps.js?v=387', withStops);
      else withStops();
    }
    if (window.L) withMaps();
    else if (window.BlackRamLoadLeaflet) window.BlackRamLoadLeaflet(withMaps);
    document.addEventListener('blackram:leaflet', withMaps, { once: true });
  }

  window.BlackRamFuelMap = { html: html, bind: bind, destroy: destroy };
})();

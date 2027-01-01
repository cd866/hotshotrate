/* Black Ram Logistics - Fuel tab fueling locations map.
   PIN-gated: stop totals come from fuel_paydown charge rows already unlocked
   on the Fuel tab. Coordinates come from those rows or from the public
   Love's / TA / Pilot city lists. Cards show station and city only.
   No street addresses. Leaflet loads with the Fuel tab. No auto refresh.
   Plain ASCII. */
(function () {
  'use strict';

  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var st = { month: 'all', truck: 'all', openKey: '' };
  var map = null;
  var layer = null;
  var lineLayer = null;
  var fitted = false;
  var drawing = false;
  var stopsReady = null;
  var stopIndex = [];

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isNum(n) { return n != null && n !== '' && isFinite(Number(n)); }
  function money(n) {
    if (!isNum(n)) return 'Unknown';
    return '$' + Math.abs(Number(n)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function dayShort(iso) {
    var p = String(iso || '').slice(0, 10).split('-');
    if (p.length < 3) return '';
    return (MON[Number(p[1]) - 1] || '') + ' ' + Number(p[2]);
  }
  function monthLabel(ym) {
    var p = String(ym || '').split('-');
    if (p.length < 2) return ym || '';
    return (MON[Number(p[1]) - 1] || '') + ' ' + p[0];
  }
  function truckKey(raw) {
    var s = String(raw || '');
    if (/ram\s*3500/i.test(s)) return 'ram';
    if (/international\s*lt/i.test(s) || /^lt$/i.test(s)) return 'lt';
    return s ? 'other' : '';
  }
  function productKey(p) {
    var s = String(p || '');
    if (/^def$/i.test(s)) return 'def';
    if (/diesel/i.test(s)) return 'diesel';
    return 'other';
  }
  function brandOf(name) {
    var s = String(name || '').toLowerCase();
    if (/love/.test(s)) return 'loves';
    if (/pilot|flying\s*j/.test(s)) return 'pilot';
    if (/petro/.test(s)) return 'petro';
    if (/\bta\b|travelcenters/.test(s)) return 'ta';
    return 'other';
  }
  function cityOnly(v) {
    return String(v || '').replace(/\s+/g, ' ').trim();
  }
  function parsePlace(line) {
    var city = cityOnly(line.city || line.station_city || '');
    var state = cityOnly(line.state || line.station_state || '').toUpperCase();
    var vendor = String(line.vendor || line.station || '');
    if (!city) {
      var m = vendor.match(/,\s*([A-Za-z .'-]+),\s*([A-Z]{2})\b/) || vendor.match(/\b([A-Za-z][A-Za-z .'-]{2,}),\s*([A-Z]{2})\b/);
      if (m) { city = cityOnly(m[1]); state = m[2]; }
    }
    return { city: city, state: state };
  }
  function lineLatLon(line) {
    var lat = line.lat != null ? line.lat : line.latitude;
    var lon = line.lon != null ? line.lon : (line.lng != null ? line.lng : line.longitude);
    if (isNum(lat) && isNum(lon)) return { lat: Number(lat), lon: Number(lon) };
    return null;
  }
  function loadStops() {
    if (stopsReady) return stopsReady;
    stopsReady = Promise.all([
      fetch('data/stops.json', { cache: 'force-cache' }).then(function (r) { return r.ok ? r.json() : { stops: [] }; }).catch(function () { return { stops: [] }; }),
      fetch('data/pilot_fj.json', { cache: 'force-cache' }).then(function (r) { return r.ok ? r.json() : { stops: [] }; }).catch(function () { return { stops: [] }; })
    ]).then(function (pair) {
      var loves = (pair[0] && pair[0].stops) || [];
      var pilots = (pair[1] && pair[1].stops) || [];
      stopIndex = loves.map(function (s) {
        return { brand: s.brand || '', name: s.name || '', city: s.city || '', state: s.state || '', lat: Number(s.lat), lon: Number(s.lng != null ? s.lng : s.lon) };
      }).concat(pilots.map(function (s) {
        return { brand: s.brand || 'pilot', name: (s.brand === 'flying-j' ? 'Flying J' : 'Pilot') + (s.city ? ' ' + s.city : ''), city: s.city || '', state: s.state || '', lat: Number(s.lat), lon: Number(s.lng != null ? s.lng : s.lon) };
      })).filter(function (s) { return isNum(s.lat) && isNum(s.lon); });
      return stopIndex;
    });
    return stopsReady;
  }
  function matchStop(line) {
    var place = parsePlace(line);
    var vendor = String(line.vendor || line.station || '').toLowerCase();
    var brand = brandOf(vendor);
    var i, s, best = null;
    for (i = 0; i < stopIndex.length; i++) {
      s = stopIndex[i];
      if (place.city && s.city && s.city.toLowerCase() === place.city.toLowerCase()) {
        if (place.state && s.state && s.state.toUpperCase() !== place.state) continue;
        if (brand !== 'other' && s.brand && s.brand.indexOf(brand === 'pilot' ? 'pilot' : brand) < 0 && !(brand === 'pilot' && /flying/.test(s.brand))) continue;
        best = s;
        if (vendor && s.name && vendor.indexOf(String(s.city).toLowerCase()) >= 0) return s;
      }
    }
    if (best) return best;
    if (!vendor) return null;
    for (i = 0; i < stopIndex.length; i++) {
      s = stopIndex[i];
      if (s.name && vendor.indexOf(String(s.name).toLowerCase()) >= 0) return s;
    }
    return null;
  }
  function locate(line) {
    var direct = lineLatLon(line);
    var place = parsePlace(line);
    if (direct) return { lat: direct.lat, lon: direct.lon, city: place.city, state: place.state };
    var hit = matchStop(line);
    if (hit) return { lat: hit.lat, lon: hit.lon, city: place.city || hit.city, state: place.state || hit.state };
    return null;
  }
  function chargeLines(fp) {
    return ((fp && fp.lines) || []).filter(function (line) {
      return line && (line.type === 'charge' || line.product);
    });
  }
  function filtered(fp) {
    return chargeLines(fp).filter(function (line) {
      if (st.month !== 'all' && String(line.date || '').slice(0, 7) !== st.month) return false;
      if (st.truck !== 'all' && truckKey(line.truck) !== st.truck) return false;
      return true;
    });
  }
  function groupStops(fp) {
    var groups = {};
    filtered(fp).forEach(function (line) {
      var loc = locate(line);
      if (!loc) return;
      var name = cityOnly(line.station || line.vendor || 'Fuel stop');
      var key = (loc.city || name).toLowerCase() + '|' + loc.lat.toFixed(3) + '|' + loc.lon.toFixed(3);
      if (!groups[key]) {
        groups[key] = {
          key: key,
          name: name,
          city: loc.city || '',
          state: loc.state || '',
          lat: loc.lat,
          lon: loc.lon,
          brand: brandOf(name),
          diesel: 0,
          def: 0,
          gallons: 0,
          visits: 0,
          dates: [],
          receiptId: '',
          lastDate: ''
        };
      }
      var g = groups[key];
      var amt = isNum(line.amount) ? Number(line.amount) : 0;
      if (productKey(line.product) === 'def') g.def += amt;
      else g.diesel += amt;
      if (isNum(line.gallons)) g.gallons += Number(line.gallons);
      g.visits += 1;
      if (line.date) g.dates.push(line.date);
      if (line.date && line.date >= g.lastDate) {
        g.lastDate = line.date;
        if (line.receipt_id) g.receiptId = line.receipt_id;
      } else if (!g.receiptId && line.receipt_id) g.receiptId = line.receipt_id;
    });
    return Object.keys(groups).map(function (k) {
      var g = groups[k];
      g.dates.sort();
      g.spend = g.diesel + g.def;
      return g;
    }).sort(function (a, b) { return a.lastDate < b.lastDate ? -1 : 1; });
  }
  function monthsOf(fp) {
    var seen = {};
    chargeLines(fp).forEach(function (line) {
      var ym = String(line.date || '').slice(0, 7);
      if (ym) seen[ym] = 1;
    });
    return Object.keys(seen).sort().reverse();
  }
  function html(fp) {
    var months = monthsOf(fp);
    var monthChips = '<button type="button" class="fp-filter" data-fm-month="all" aria-pressed="' + (st.month === 'all' ? 'true' : 'false') + '">All months</button>' +
      months.map(function (ym) {
        return '<button type="button" class="fp-filter" data-fm-month="' + esc(ym) + '" aria-pressed="' + (st.month === ym ? 'true' : 'false') + '">' + esc(monthLabel(ym)) + '</button>';
      }).join('');
    var trucks = [['all', 'All trucks'], ['ram', 'RAM 3500'], ['lt', 'International LT']];
    var truckChips = trucks.map(function (t) {
      return '<button type="button" class="fp-filter" data-fm-truck="' + t[0] + '" aria-pressed="' + (st.truck === t[0] ? 'true' : 'false') + '">' + t[1] + '</button>';
    }).join('');
    return '<section class="fin-card fp-card fp-fuel-map-card" id="fp-fuel-map-card">' +
      '<div class="fin-kicker">Fueling locations</div>' +
      '<p class="fp-note">Station and city only. Pin size follows total spend at that stop.</p>' +
      '<div class="fp-filters" role="group" aria-label="Filter fueling map by month">' + monthChips + '</div>' +
      '<div class="fp-filters" role="group" aria-label="Filter fueling map by truck">' + truckChips + '</div>' +
      '<div class="fp-map-legend" aria-hidden="true"><span><i class="fp-lg-diesel"></i>Diesel</span><span><i class="fp-lg-def"></i>DEF</span><span><i class="fp-lg-mix"></i>Diesel and DEF</span></div>' +
      '<div class="fp-fuel-map" id="fp-fuel-map" role="img" aria-label="Map of fueling stops"></div>' +
      '<div class="fp-map-card" id="fp-map-card" hidden></div>' +
      '<p class="fp-note" id="fp-map-empty" hidden>No mapped fuel stops in this filter.</p>' +
      '</section>';
  }
  function pinSize(spend, maxSpend) {
    var t = maxSpend > 0 ? spend / maxSpend : 0;
    return Math.round(18 + t * 18);
  }
  function pinClass(g) {
    if (g.diesel > 0.004 && g.def > 0.004) return 'mix';
    if (g.def > 0.004) return 'def';
    return 'diesel';
  }
  function cardHtml(g) {
    var dates = g.dates.map(dayShort).filter(Boolean);
    var dateText = dates.length ? dates[0] + (dates.length > 1 ? ' to ' + dates[dates.length - 1] : '') : 'Unknown';
    var city = [g.city, g.state].filter(Boolean).join(', ') || 'City unknown';
    return '<button type="button" class="fp-map-card-x" data-fm-close="1" aria-label="Close stop card">Close</button>' +
      '<b>' + esc(g.name) + '</b>' +
      '<span>' + esc(city) + '</span>' +
      '<span>' + esc(dateText) + ' | ' + g.visits + (g.visits === 1 ? ' visit' : ' visits') + '</span>' +
      (g.gallons > 0 ? '<span>' + g.gallons.toFixed(1) + ' gal</span>' : '') +
      (g.diesel > 0.004 ? '<span>Diesel ' + esc(money(g.diesel)) + '</span>' : '') +
      (g.def > 0.004 ? '<span>DEF ' + esc(money(g.def)) + '</span>' : '') +
      (g.receiptId ? '<button type="button" class="fp-map-receipt" data-fm-receipt="' + esc(g.receiptId) + '">View receipt</button>' : '');
  }
  function closeCard() {
    st.openKey = '';
    var card = document.getElementById('fp-map-card');
    if (card) { card.hidden = true; card.innerHTML = ''; }
  }
  function openCard(g) {
    var card = document.getElementById('fp-map-card');
    if (!card || !g) return;
    st.openKey = g.key;
    card.hidden = false;
    card.innerHTML = cardHtml(g);
  }
  function destroy() {
    closeCard();
    if (map) {
      try { map.remove(); } catch (e) { /* ignore */ }
    }
    map = null;
    layer = null;
    lineLayer = null;
    fitted = false;
    drawing = false;
  }
  function clusterStops(stops, zoom) {
    if (zoom >= 8 || stops.length < 3) return stops.map(function (g) { return { cluster: false, stop: g, lat: g.lat, lon: g.lon }; });
    var cell = zoom >= 6 ? 0.7 : 1.6;
    var buckets = {};
    stops.forEach(function (g) {
      var key = Math.round(g.lat / cell) + ':' + Math.round(g.lon / cell);
      if (!buckets[key]) buckets[key] = [];
      buckets[key].push(g);
    });
    return Object.keys(buckets).map(function (k) {
      var list = buckets[k];
      if (list.length === 1) return { cluster: false, stop: list[0], lat: list[0].lat, lon: list[0].lon };
      var lat = 0, lon = 0, spend = 0;
      list.forEach(function (g) { lat += g.lat; lon += g.lon; spend += g.spend; });
      return { cluster: true, stops: list, lat: lat / list.length, lon: lon / list.length, spend: spend, count: list.length };
    });
  }
  function draw(fp) {
    if (!window.L || !map || drawing) return;
    drawing = true;
    try {
      drawNow(fp);
    } catch (err) {
      drawing = false;
      throw err;
    }
  }
  function drawNow(fp) {
    if (layer) map.removeLayer(layer);
    if (lineLayer) map.removeLayer(lineLayer);
    layer = L.layerGroup().addTo(map);
    lineLayer = L.layerGroup().addTo(map);
    var stops = groupStops(fp);
    var empty = document.getElementById('fp-map-empty');
    if (empty) empty.hidden = stops.length > 0;
    if (!stops.length) {
      map.setView([30.33, -81.58], 6);
      drawing = false;
      return;
    }
    var maxSpend = stops.reduce(function (m, g) { return Math.max(m, g.spend); }, 0);
    var items = clusterStops(stops, map.getZoom());
    items.forEach(function (item) {
      if (item.cluster) {
        var size = pinSize(item.spend, maxSpend) + 6;
        var icon = L.divIcon({
          className: 'fp-fuel-pin-wrap',
          html: '<div class="fp-fuel-pin cluster" style="width:' + size + 'px;height:' + size + 'px">' + item.count + '</div>',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2]
        });
        L.marker([item.lat, item.lon], { icon: icon, keyboard: true, title: item.count + ' stops' }).addTo(layer).on('click', function (ev) {
          if (ev && ev.originalEvent) L.DomEvent.stop(ev.originalEvent);
          map.setView([item.lat, item.lon], Math.min(10, map.getZoom() + 2));
        });
        return;
      }
      var g = item.stop;
      var size = pinSize(g.spend, maxSpend);
      var icon = L.divIcon({
        className: 'fp-fuel-pin-wrap',
        html: '<div class="fp-fuel-pin ' + pinClass(g) + '" data-fm-key="' + esc(g.key) + '" style="width:' + size + 'px;height:' + size + 'px"></div>',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
      });
      L.marker([g.lat, g.lon], { icon: icon, keyboard: true, title: g.name }).addTo(layer).on('click', function (ev) {
        if (ev && ev.originalEvent) L.DomEvent.stop(ev.originalEvent);
        openCard(g);
      });
    });
    if (stops.length > 1) {
      L.polyline(stops.map(function (g) { return [g.lat, g.lon]; }), {
        color: '#F2C94C', weight: 2, opacity: 0.28, interactive: false
      }).addTo(lineLayer);
    }
    if (!fitted) {
      var bounds = L.latLngBounds(stops.map(function (g) { return [g.lat, g.lon]; }));
      map.fitBounds(bounds.pad(0.18), { maxZoom: 9, animate: false });
      fitted = true;
    }
    if (st.openKey) {
      var keep = stops.filter(function (g) { return g.key === st.openKey; })[0];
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
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 16,
        attribution: 'Tiles (c) Esri'
      }).addTo(map);
      map.on('click', function () { closeCard(); });
      map.on('zoomend', function () { if (fitted) draw(fp); });
    }
    setTimeout(function () { if (map) map.invalidateSize(); draw(fp); }, 40);
  }
  function bind(root, fp) {
    root = root || document;
    if (!document.getElementById('fp-fuel-map')) return;
    root.querySelectorAll('[data-fm-month]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.month = btn.getAttribute('data-fm-month') || 'all';
        if (window.BlackRamFuelPay && window.BlackRamFuelPay.render) window.BlackRamFuelPay.render();
      });
    });
    root.querySelectorAll('[data-fm-truck]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        st.truck = btn.getAttribute('data-fm-truck') || 'all';
        if (window.BlackRamFuelPay && window.BlackRamFuelPay.render) window.BlackRamFuelPay.render();
      });
    });
    var card = document.getElementById('fp-map-card');
    if (card) {
      card.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-fm-close]')) { closeCard(); return; }
        var rec = ev.target.closest('[data-fm-receipt]');
        if (rec && window.BlackRamFuelPay && window.BlackRamFuelPay.openReceipt) {
          window.BlackRamFuelPay.openReceipt(rec.getAttribute('data-fm-receipt'));
        }
      });
    }
    function start() {
      loadStops().then(function () { ensureMap(fp); });
    }
    if (window.L) start();
    else if (window.BlackRamLoadLeaflet) window.BlackRamLoadLeaflet(start);
    document.addEventListener('blackram:leaflet', start, { once: true });
  }

  window.BlackRamFuelMap = { html: html, bind: bind, destroy: destroy, stops: groupStops };
})();

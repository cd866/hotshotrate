/* Black Ram Logistics service worker.
   Bump CACHE and the ?v= query on CSS/JS when the shell changes so old
   caches are dropped and phones pick up the new build.
   Shell files (HTML, JS, CSS, the worker) are network-first with cache:
   'no-store', so GitHub Pages' max-age=600 cannot keep a stale copy.
   data/feed.json, data/diesel_prices.json and data/stops.json are
   network-first with a 12 s timeout, then the cached copy.
   data/load_searches.json and data/pull_status.json are always fetched with
   cache: 'no-store' and are not precached. A cached copy is used only when
   the network request fails, so live search progress shows without a version bump.
   Open-Meteo (appbar weather chip, wxbar.js) is cross-origin: this worker never touches or
   caches it, the page keeps its own 30 min copy in localStorage. */
var CACHE = 'blackram-v390';
var FONT_CSS = 'https://fonts.googleapis.com/css2?family=Archivo+Black&family=Archivo:wght@400;500;600;700&display=swap';

function isWebFont(url) {
  return url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
}

function cacheWebFonts(cache) {
  return fetch(FONT_CSS, { mode: 'cors', credentials: 'omit' }).then(function (res) {
    if (!res || !res.ok) return;
    return cache.put(FONT_CSS, res.clone()).then(function () { return res.text(); }).then(function (css) {
      var found = css.match(/https:\/\/fonts\.gstatic\.com\/[^)"']+/g) || [];
      return Promise.all(found.map(function (u) {
        return fetch(u, { mode: 'cors', credentials: 'omit' }).then(function (fr) {
          if (fr && fr.ok) return cache.put(u, fr);
        }).catch(function () {});
      }));
    });
  }).catch(function () {});
}
/* Precache the shell and Today-first-paint assets only. Large Team portraits, the 3D engine, rig art, Leaflet, Stops/CRM/trip-plan data and scripts, and tab-only scripts (Accounting, Insurance, Loans, Reports, Scoreboard, CRM, Team, Driver 360) are cached on first use. */
var ASSETS = [
  './',
  './index.html',
  './styles.css',
  './styles.css?v=390',
  './desktop.css',
  './desktop.css?v=390',
  './hub.css',
  './hub.css?v=390',
  './v345.css',
  './v345.css?v=390',
  './v346.css',
  './v346.css?v=390',
  './v347.css',
  './v347.css?v=390',
  './v348.css',
  './v348.css?v=390',
  './v349.css',
  './v349.css?v=390',
  './v351.css',
  './v351.css?v=390',
  './v352.css',
  './v352.css?v=390',
  './v353.css',
  './v353.css?v=390',
  './v354.css',
  './v354.css?v=390',
  './v355.css',
  './v355.css?v=390',
  './v356.css',
  './v356.css?v=390',
  './v357.css',
  './v357.css?v=390',
  './v358.css',
  './v358.css?v=390',
  './v359.css',
  './v359.css?v=390',
  './v360.css',
  './v360.css?v=390',
  './v361.css',
  './v361.css?v=390',
  './v362.css',
  './v362.css?v=390',
  './v363.css',
  './v363.css?v=390',
  './v364.css',
  './v364.css?v=390',
  './v365.css',
  './v365.css?v=390',
  './v366.css',
  './v366.css?v=390',
  './v368.css',
  './v368.css?v=390',
  './v369.css',
  './v369.css?v=390',
  './v370.css',
  './v370.css?v=390',
  './v371.css',
  './v371.css?v=390',
  './v372.css',
  './v372.css?v=390',
  './v373.css',
  './v373.css?v=390',
  './v374.css',
  './v374.css?v=390',
  './v375.css',
  './v375.css?v=390',
  './v376.css',
  './v376.css?v=390',
  './ops.js',
  './ops.js?v=390',
  './v377.css',
  './v377.css?v=390',
  './v378.css',
  './v378.css?v=390',
  './v379.css',
  './v379.css?v=390',
  './v381.css',
  './v381.css?v=390',
  './v382.css',
  './v382.css?v=390',
  './v383.css',
  './v383.css?v=390',
  './v384.css',
  './v384.css?v=390',
  './v385.css',
  './v385.css?v=390',
  './v386.css',
  './v386.css?v=390',
  './v387.css',
  './v387.css?v=390',
  './v388.css',
  './v388.css?v=390',
  './v389.css',
  './v389.css?v=390',
  './receivables.js',
  './receivables.js?v=390',
  './fuelpay.js',
  './fuelpay.js?v=390',
  './cashflow.js',
  './cashflow.js?v=390',
  './fuelflow.js',
  './fuelflow.js?v=390',
  './fuelmap.js',
  './fuelmap.js?v=390',
  './app.js',
  './app.js?v=390',
  './pullbar.js',
  './pullbar.js?v=390',
  './wxicons.js',
  './wxicons.js?v=390',
  './gallery.js',
  './gallery.js?v=390',
  './data/gallery.json',
  './targets.js',
  './targets.js?v=390',
  './econ.js',
  './maintenance.js',
  './maintenance.js?v=390',
  './dotready.js',
  './dotready.js?v=390',
  './ein.js',
  './ein.js?v=390',
  './tax.js',
  './tax.js?v=390',
  './actions.js',
  './actions.js?v=390',
  './billwf.js',
  './billwf.js?v=390',
  './data/actions.json',
  './fold.js',
  './fold.js?v=390',
  './saveshare.js',
  './saveshare.js?v=390',
  './relaycache.js',
  './relaycache.js?v=390',
  './tiles.js',
  './tiles.js?v=390',
  './bottomline.js',
  './dials.js',
  './dials.js?v=390',
  './fleet.js',
  './fleet.js?v=390',
  './fleetstudio.js',
  './fleetstudio.js?v=390',
  './vin.js',
  './vin.js?v=390',
  './rentals.js',
  './rentals.js?v=390',
  './data/fleet.json',
  './rentals/img/02-real-bigtex-25gn-gooseneck-display.webp',
  './rentals/img/03-real-bigtex-40ft-deck-display.webp',
  './rentals/img/04-real-bigtex-rear-ramps-display.webp',
  './rentals/img/05-real-bigtex-working-rig-display.webp',
  './assets/fleet-ram3500.webp',
  './assets/fleet-ram3500-trailer.webp',
  './assets/fleet-intl-lt-2019.webp',
  './assets/fleet-intl-lt-2019.webp?v=390',
  './assets/fleet-intl-lt-2019-trailer.webp',
  './assets/fleet-intl-lt-2019-trailer.webp?v=390',
  './today.js',
  './today.js?v=390',
  './moneynow.js',
  './moneynow.js?v=390',
  './messages.js',
  './messages.js?v=390',
  './data/messages.json',
  './loadmoney.js',
  './loadmoney.js?v=390',
  './loadwf.js',
  './loadwf.js?v=390',
  './vetting.js',
  './vetting.js?v=390',
  './data/broker_vetting.json',
  './truckloc.js',
  './truckloc.js?v=390',
  './wxbar.js',
  './wxbar.js?v=390',
  './brand/face-meshach-120.webp',
  './brand/claudio-360.png',
  './brand/face-claudio.png',
  './brand/rig-hooked-800.webp',
  './brand/truck-studio-800.webp',
  './brand/trailer-studio-800.webp',
  './econ.js?v=390',
  './manifest.json',
  './manifest.json?v=3',
  './manifest.webmanifest',
  './manifest.webmanifest?v=3',
  './manifest.webmanifest?v=5',
  './manifest.webmanifest?v=6',
  './manifest.webmanifest?v=7',
  './brand/horizontal.svg',
  './brand/icon.svg',
  './brand/primary.svg',
  './favicon.ico',
  './favicon.ico?v=4',
  './icons/favicon-32.png',
  './icons/favicon-32.png?v=4',
  './icons/apple-touch-icon.png',
  './icons/apple-touch-icon.png?v=4',
  './icons/icon-192.png',
  './icons/icon-192.png?v=4',
  './icons/icon-512.png',
  './icons/icon-512.png?v=4',
  './icons/icon-192-maskable.png',
  './icons/icon-192-maskable.png?v=4',
  './icons/icon-512-maskable.png',
  './icons/icon-512-maskable.png?v=4',
  './fonts/nunito-sans-variable.woff2',
  './fonts/oswald-500.woff2',
  './fonts/oswald-600.woff2',
  './fonts/oswald-700.woff2',
  './data/feed.json',
  './data/diesel_prices.json',
  './data/pilot_fj.json',
  './data/maintenance.json',
  './data/dot_ready.json',
]

function isLoadSearches(url) {
  return url.pathname.endsWith('/data/load_searches.json') ||
    url.pathname.endsWith('/data/pull_status.json');
}

function isFreshData(url) {
  return url.pathname.endsWith('/data/feed.json') || url.pathname.endsWith('/data/diesel_prices.json') || url.pathname.endsWith('/data/stops.json') || url.pathname.endsWith('/data/mudflap_stops.json') || url.pathname.endsWith('/data/maintenance.json') || url.pathname.endsWith('/data/dot_ready.json') || url.pathname.endsWith('/data/tax.json') || url.pathname.endsWith('/data/actions.json') || url.pathname.endsWith('/data/broker_vetting.json') || url.pathname.endsWith('/data/crm.json') || url.pathname.endsWith('/data/gallery.json') || url.pathname.endsWith('/data/messages.json');
}

function isStaticAsset(url) {
  return /\/(brand|icons|fonts|vendor)\//.test(url.pathname) || /\/favicon\.ico$/.test(url.pathname);
}

function isShell(url, req) {
  if (req && req.mode === 'navigate') return true;
  var path = url.pathname;
  if (path.endsWith('/sw.js')) return true;
  if (path.endsWith('/index.html') || /\/$/.test(path)) return true;
  // v96: every app script or stylesheet at the site root is shell (driver360.js was missing
  // from the old hand-kept list, so it could sit in the HTTP cache for 10 min after a release).
  var base = new URL(self.registration.scope).pathname;
  var rel = path.indexOf(base) === 0 ? path.slice(base.length) : path;
  if (/^[^/]+\.(js|css)$/.test(rel)) return true;
  if (path.endsWith('/manifest.json') || path.endsWith('/manifest.webmanifest')) return true;
  return false;
}

function pathKey(url) {
  return new Request(url.origin + url.pathname);
}

self.addEventListener('install', function (event) {
  // Stay waiting until the next open asks this worker to take over.
  // skipWaiting here used to reload the open app under the user's finger.
  // A 404 on one asset must not reject the rest (unlike cache.addAll).
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(ASSETS.map(function (url) {
        return cache.add(url).catch(function () {});
      })).then(function () { return cacheWebFonts(cache); });
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key !== CACHE;
      }).map(function (key) {
        return caches.delete(key);
      })).then(function () {
        return self.clients.claim();
      });
    })
  );
});

function store(req, res) {
  if (!res || !res.ok) return res;
  var copy = res.clone();
  caches.open(CACHE).then(function (cache) {
    cache.put(req, copy);
  });
  return res;
}

function feedFromCache(req) {
  return caches.match(req).then(function (cached) {
    if (!cached) {
      return new Response('{"error":"offline"}', {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return cached.text().then(function (body) {
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'X-Feed-Cache': '1'
        }
      });
    });
  });
}

function fromCache(req, url, isNav) {
  return caches.match(req).then(function (cached) {
    if (cached) return cached;
    return caches.match(pathKey(url)).then(function (byPath) {
      if (byPath) return byPath;
      if (isNav) return caches.match('./index.html');
      return new Response('', { status: 504 });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.pathname.indexOf('/receipt') !== -1) return;
  if (isWebFont(url)) {
    event.respondWith(
      caches.open(CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          var net = fetch(req, { mode: 'cors', credentials: 'omit' }).then(function (res) {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
          if (cached) {
            event.waitUntil(net.catch(function () {}));
            return cached;
          }
          return net.catch(function () { return cached || new Response('', { status: 504 }); });
        });
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Public rentals landing page is its own site. Do not treat it as the
  // ops shell, and do not fall back to the private dashboard HTML.
  if (url.pathname.indexOf('/rentals') !== -1) {
    event.respondWith(
      fetch(req).then(function (res) {
        store(req, res);
        return res;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
        });
      })
    );
    return;
  }

  if (isLoadSearches(url)) {
    // Always go to the network with no-store. Do not serve a 12 s stale
    // copy; that is how yesterday's board stayed on the phone after a new
    // scan. Cached JSON is only used when the request itself fails.
    var key = pathKey(url);
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        store(key, res);
        return res;
      }).catch(function () {
        return feedFromCache(key);
      })
    );
    return;
  }

  if (isFreshData(url)) {
    // One cache entry per data file (ignore the ?t= cache-buster) so the
    // cache does not grow with every refresh. Give the network 12 s, then
    // fall back to the saved copy instead of hanging on a weak signal.
    var key = pathKey(url);
    event.respondWith(
      new Promise(function (resolve) {
        var settled = false;
        var timer = setTimeout(function () {
          if (settled) return;
          caches.match(key).then(function (hit) {
            if (settled || !hit) return;
            settled = true;
            resolve(feedFromCache(key));
          });
        }, 12000);
        fetch(req).then(function (res) {
          if (settled) { store(key, res); return; }
          settled = true;
          clearTimeout(timer);
          resolve(store(key, res));
        }).catch(function () {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(feedFromCache(key));
        });
      })
    );
    return;
  }

  if (isStaticAsset(url)) {
    // Portraits are precached as ./brand/face-*.png (no query). The page
    // requests them with ?v=, so a match on the full URL misses and the
    // worker waited on the network — on a slow phone, or while a new
    // worker is also downloading the large 360 PNGs, Team photos never
    // appeared even though they were already in the cache.
    // Look up the path without the query first, then refresh in the background.
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) {
          event.waitUntil(fetch(req).then(function (res) { store(req, res); store(pathKey(url), res); }).catch(function () {}));
          return cached;
        }
        return caches.match(pathKey(url)).then(function (byPath) {
          var net = fetch(req).then(function (res) {
            store(req, res);
            store(pathKey(url), res);
            return res;
          });
          if (byPath) { event.waitUntil(net.catch(function () {})); return byPath; }
          return net.catch(function () { return fromCache(req, url, false); });
        });
      })
    );
    return;
  }

  var shell = isShell(url, req);
  var key = shell ? pathKey(url) : req;
  var opts = shell ? { cache: 'no-store' } : undefined;
  event.respondWith(
    fetch(req, opts).then(function (res) {
      store(key, res);
      if (shell && key.url !== req.url) store(req, res);
      return res;
    }).catch(function () {
      return fromCache(key, url, req.mode === 'navigate');
    })
  );
});


// v150: the page posts this if a waiting worker did not skip on install.
self.addEventListener('message', function (event) {
  var d = event.data;
  if (d === 'skipWaiting' || (d && d.type === 'SKIP_WAITING')) self.skipWaiting();
});

/* Black Ram Logistics - shared relay reads (v171, feed.json dedupe v173).
   Fifteen tabs each asked the relay for the same /financials, /maintenance and
   /insurance data, which tripped the relay rate limit (429) when moving between
   tabs. This wraps fetch for READ calls only: identical in-flight requests share
   one network call, a good answer is reused for 20 s, and a 429 is retried with a
   short back-off. Writes and any Refresh tap bypass it. Nothing is stored on disk
   and the PIN never leaves the request body. */
(function () {
  'use strict';
  var HOST = 'blackram-relay.sandlilypad.workers.dev', TTL = 20000, FEED_TTL = 8000;
  var realFetch = window.fetch ? window.fetch.bind(window) : null;
  if (!realFetch) return;
  var inflight = {}, cache = {}, gen = 0;
  function feedKey(url, init) {
    var m = String(url).split('?')[0];
    if (/(^|\/)data\/feed\.json$/.test(m) && (!init || !init.method || String(init.method).toUpperCase() === 'GET')) return 'GET|' + m;
    return null;
  }
  function readKey(url, init) {
    var fk = feedKey(url, init); if (fk) return fk;
    if (String(url).indexOf(HOST) < 0 || !init || String(init.method || 'GET').toUpperCase() !== 'POST') return null;
    var path = String(url).split(HOST)[1].split('?')[0];
    var body = typeof init.body === 'string' ? init.body : '';
    if (path === '/financials' || path === '/insurance') return path + '|' + body;
    if (path === '/maintenance') {
      try { var j = JSON.parse(body); if (j && j.op === 'list') return path + '|' + body; } catch (e) { /* not json */ }
    }
    return null;
  }
  function bust() {
    cache = {};
    inflight = {};
    gen += 1;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function go(url, init, tries) {
    return realFetch(url, init).then(function (res) {
      if (res.status === 429 && tries < 2) return wait(tries ? 2500 : 1200).then(function () { return go(url, init, tries + 1); });
      return res;
    });
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var key = readKey(url, init);
    if (!key) {
      if (String(url).indexOf(HOST) >= 0 && init && String(init.method || '').toUpperCase() === 'POST') bust();
      return realFetch(input, init);
    }
    var hit = cache[key];
    if (hit && Date.now() - hit.t < (key.indexOf('GET|') === 0 ? FEED_TTL : TTL)) return Promise.resolve(hit.res.clone());
    if (inflight[key]) return inflight[key].then(function (res) { return res.clone(); });
    var started = gen;
    var p = go(url, init, 0).then(function (res) {
      if (inflight[key] === p) delete inflight[key];
      // A refresh can bust the cache while this read is still in flight.
      // Do not put that older answer back, or the forced refetch reuses it.
      if (res.ok && started === gen) cache[key] = { t: Date.now(), res: res.clone() };
      return res;
    }, function (e) {
      if (inflight[key] === p) delete inflight[key];
      throw e;
    });
    inflight[key] = p;
    return p.then(function (res) { return res.clone(); });
  };
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button,[role=button]') : null;
    if (b && /refresh|retry/i.test((b.textContent || '') + ' ' + (b.id || '') + ' ' + (b.getAttribute('data-br-retry') || ''))) bust();
  }, true);
  document.addEventListener('blackram:pull', bust); document.addEventListener('blackram:pull-retry', bust);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) bust(); });
  window.BlackRamRelayCache = { bust: bust };
})();

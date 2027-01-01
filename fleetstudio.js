/* Black Ram Logistics - Gran Turismo style fleet studio.
   Our Rig and Fleet studio frames keep the photoreal poster until the
   existing rig360 models are ready, then the truck turns slowly on a
   glossy studio floor. Drag pauses the spin; it resumes after a few
   seconds. Reduced motion stays still. Offscreen viewers pause.
   No automatic data refresh. Plain ASCII. */
(function () {
  'use strict';

  var views = [];
  var loading = null;

  var SPECS = {
    rig: { name: 'RAM 3500', line: '2026  |  Cummins 6.7 HO  |  430 hp  |  1,075 lb-ft', sub: 'GVWR 14,000 lb  |  GCW 41,950 lb  |  Big Tex 40 ft' },
    truck: { name: 'RAM 3500', line: '2026  |  Cummins 6.7 HO  |  430 hp  |  1,075 lb-ft', sub: 'GVWR 14,000 lb  |  Payload 5,380 lb' },
    trailer: { name: 'Big Tex 25GN', line: '2027  |  40 ft deck  |  102 in wide', sub: 'Deck height 34 in  |  GVWR 25,900 lb' },
    lt: { name: 'International LT', line: '2019  |  A26 12.4L  |  430 hp  |  1,550 lb-ft', sub: 'GCW 80,000 lb  |  Wheelbase 177 in' },
    'lt-trailer': { name: 'International LT', line: '2019  |  A26 12.4L  |  430 hp  |  1,550 lb-ft', sub: 'GCW 80,000 lb  |  53 ft dry van' }
  };

  function loadRig() {
    if (window.BlackRamApp && window.BlackRamApp.mountRig360) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var q = document.querySelector('script[src^="rig360.js"]');
      s.src = q && q.getAttribute('src') ? q.getAttribute('src') : 'rig360.js';
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('rig360 failed')); };
      document.body.appendChild(s);
    });
    return loading;
  }

  function overlay(stage, subject) {
    var spec = SPECS[subject] || SPECS.rig;
    var box = stage.querySelector('.gt-spec');
    if (!box) {
      box = document.createElement('div');
      box.className = 'gt-spec';
      stage.appendChild(box);
    }
    box.innerHTML = '<b>' + spec.name + '</b><span>' + spec.line + '</span><span>' + spec.sub + '</span>';
  }

  function subjectFor(frame, unitId, idx) {
    if (unitId === 'intl-lt-2019') return idx ? 'lt-trailer' : 'lt';
    var host = frame.closest('#rig-studio, [data-gallery], .rs-card') || frame.parentNode;
    var pressed = host && host.querySelector('button[data-rs][aria-pressed="true"]');
    var on = pressed || frame.querySelector('.rs-pic.is-on, [data-rs].is-on');
    var key = on && on.getAttribute('data-rs');
    if (key === 'truck-studio') return 'truck';
    if (key === 'trailer-studio') return 'trailer';
    if (unitId === 'ram-3500' && idx) return 'rig';
    return 'rig';
  }

  function disposeFrame(frame) {
    views = views.filter(function (v) {
      if (v.frame !== frame) return true;
      try { if (v.api && v.api.dispose) v.api.dispose(); } catch (e) { /* ignore */ }
      frame.classList.remove('gt-ready');
      frame.removeAttribute('data-gt-busy');
      return false;
    });
  }

  var mountQueue = [];
  var mountRunning = false;
  function pumpMounts() {
    if (mountRunning) return;
    var job = mountQueue.shift();
    if (!job) return;
    mountRunning = true;
    var start = function () {
      Promise.resolve(mountFrameNow(job.frame, job.unitId, job.idx)).then(function () {
        mountRunning = false;
        if (mountQueue.length) pumpMounts();
      }, function () {
        mountRunning = false;
        if (mountQueue.length) pumpMounts();
      });
    };
    setTimeout(start, 1200);
  }
  function mountFrame(frame, unitId, idx) {
    if (!frame) return;
    mountQueue.push({ frame: frame, unitId: unitId, idx: idx || 0 });
    pumpMounts();
  }
  function mountFrameNow(frame, unitId, idx) {
    if (!frame || !frame.isConnected || frame.getAttribute('data-gt-busy') === '1') return;
    var tab = document.documentElement.getAttribute('data-tab') || '';
    var ourRig = document.documentElement.classList.contains('br-ourrig');
    if (tab !== 'fleet' && tab !== 'rig' && !ourRig) return;
    var subject = subjectFor(frame, unitId, idx || 0);
    var existing = views.filter(function (v) { return v.frame === frame; })[0];
    if (existing && existing.subject === subject && existing.api) {
      overlay(frame, subject);
      return;
    }
    if (existing) disposeFrame(frame);
    frame.classList.add('gt-studio');
    frame.setAttribute('data-gt-busy', '1');
    overlay(frame, subject);
    return loadRig().then(function () {
      if (!window.BlackRamApp || !window.BlackRamApp.mountRig360) return;
      return window.BlackRamApp.mountRig360(frame, { subject: subject, studio: true, keepOthers: true });
    }).then(function (api) {
      frame.removeAttribute('data-gt-busy');
      if (!api) return;
      views.push({ frame: frame, api: api, subject: subject });
      frame.classList.add('gt-ready');
      if (api.setSubject) api.setSubject(subject);
      if (api.resize) api.resize();
      if (api.resetZoom) api.resetZoom();
      setTimeout(function () {
        if (api.resize) api.resize();
        if (api.resetZoom) api.resetZoom();
      }, 250);
    }).catch(function () {
      frame.removeAttribute('data-gt-busy');
      frame.classList.remove('gt-ready');
    });
  }

  function watch(frame, unitId, idx) {
    if (!frame || frame.getAttribute('data-gt-watch') === '1') {
      mountFrame(frame, unitId, idx);
      return;
    }
    frame.setAttribute('data-gt-watch', '1');
    if (typeof IntersectionObserver !== 'function') {
      mountFrame(frame, unitId, idx);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) mountFrame(frame, unitId, idx);
        else disposeFrame(frame);
      });
    }, { rootMargin: '80px' });
    io.observe(frame);
  }

  function dropDetached() {
    views.slice().forEach(function (v) {
      if (!v.frame || !v.frame.isConnected) disposeFrame(v.frame);
    });
  }
  function scan() {
    dropDetached();
    var our = document.documentElement.getAttribute('data-our-rig') || 'ram-3500';
    var ram = document.querySelector('#rig-studio .rs-frame');
    if (ram && our !== 'intl-lt-2019') watch(ram, 'ram-3500', 0);
    var lt = document.querySelector('#rig-unit2 .rs-frame, #rig-unit2 .fl-gallery');
    if (lt && our === 'intl-lt-2019') {
      var ltIdx = 0;
      var onPill = document.querySelector('#rig-unit2 [data-gal-to][aria-pressed="true"]');
      if (onPill) ltIdx = Number(onPill.getAttribute('data-gal-to')) || 0;
      watch(lt, 'intl-lt-2019', ltIdx);
    }
    document.querySelectorAll('#fleet-root [data-gallery]').forEach(function (frame) {
      var unitId = frame.getAttribute('data-gallery');
      var idx = 0;
      var pill = document.querySelector('#fleet-root [data-gal-unit="' + unitId + '"][aria-pressed="true"]');
      if (pill) idx = Number(pill.getAttribute('data-gal-to')) || 0;
      watch(frame, unitId, idx);
    });
  }

  function boot() {
    scan();
  }

  document.addEventListener('blackram:tab', function (e) {
    var tab = e && e.detail && e.detail.tab;
    if (tab === 'rig' || tab === 'fleet') setTimeout(boot, 40);
    else {
      mountQueue = [];
      setTimeout(function () {
        views.slice().forEach(function (v) { disposeFrame(v.frame); });
      }, 0);
    }
  });
  document.addEventListener('click', function (e) {
    if (!e.target || !e.target.closest) return;
    if (e.target.closest('[data-rs], [data-gal-to], [data-gal-step], [data-our-rig-set], [data-fleet-set]')) {
      setTimeout(boot, 60);
    }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 200); });
  else setTimeout(boot, 200);
  window.BlackRamFleetStudio = { scan: scan };
})();

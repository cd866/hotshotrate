/* Headless render page. ?model=<id> builds the contact sheet.
   ?model=<id>&view=side|threeq|top leaves that camera up. Plain ASCII. */
(function () {
  'use strict';
  window.__RENDER_CHECK = true;
  window.__RENDER_READY = false;
  window.__RENDER_ERROR = '';

  var POSES = {
    side: { az: 0, elev: 8, zoom: 0.5 },
    threeq: { az: -1.5, elev: 16, zoom: 0.62 },
    top: { az: 0, elev: 84, zoom: 0.5 }
  };

  function qs(name) {
    return new URLSearchParams(location.search).get(name);
  }

  function fail(msg) {
    window.__RENDER_ERROR = String(msg || 'render failed');
    window.__RENDER_READY = true;
  }

  function loadJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.json();
    });
  }

  function findModel(specs, id) {
    var list = specs.models || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function findCargo(gallery, loadNo) {
    var loads = (gallery && gallery.loads) || [];
    for (var i = 0; i < loads.length; i++) {
      if (String(loads[i].load_no) === String(loadNo)) return loads[i].cargo || null;
    }
    return null;
  }

  function applyPose(view, pose) {
    view.setView({ angle: 0, az: pose.az, elev: pose.elev, zoom: pose.zoom, panX: 0, panY: 0 });
  }

  function wrapLines(ctx, text, max) {
    var words = String(text).split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var next = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(next).width > max && cur) {
        lines.push(cur);
        cur = words[i];
      } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawSheet(canvas, spec, measured, result, shots, photo) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#1A1228';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#D4A62A';
    ctx.fillRect(0, 0, W, 6);
    ctx.fillStyle = '#F5F1E6';
    ctx.font = '700 28px sans-serif';
    ctx.fillText(spec.id, 24, 44);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#C8B8E0';
    var sub = spec.make_model + (spec.load_no ? '  |  ' + spec.load_no : '');
    ctx.fillText(sub, 24, 70);

    var photoX = 24, photoY = 92, photoW = 460, photoH = 520;
    ctx.fillStyle = '#241832';
    ctx.fillRect(photoX, photoY, photoW, photoH);
    if (photo) {
      var scale = Math.min(photoW / photo.width, photoH / photo.height);
      var dw = photo.width * scale, dh = photo.height * scale;
      ctx.drawImage(photo, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#F5F1E6';
      ctx.font = '18px sans-serif';
      ctx.fillText('No photo on file', photoX + 24, photoY + 40);
    }
    ctx.strokeStyle = '#3A2A52';
    ctx.strokeRect(photoX + 0.5, photoY + 0.5, photoW - 1, photoH - 1);

    var labels = { side: 'Side', threeq: 'Rear three-quarter', top: 'Top' };
    var names = ['side', 'threeq', 'top'];
    var vx = 504, vy = 92, vw = 752, vh = 168;
    names.forEach(function (name, i) {
      var y = vy + i * (vh + 8);
      ctx.fillStyle = '#120C1C';
      ctx.fillRect(vx, y, vw, vh);
      if (shots[name]) ctx.drawImage(shots[name], vx, y, vw, vh);
      ctx.fillStyle = '#D4A62A';
      ctx.font = '700 14px sans-serif';
      ctx.fillText(labels[name], vx + 10, y + 20);
    });

    var y0 = 632;
    ctx.fillStyle = '#F5F1E6';
    ctx.font = '700 16px sans-serif';
    ctx.fillText('Spec', 24, y0);
    var dim = spec.dimensions_ft || {};
    var dimLine = 'L ' + dim.l + ' ft   W ' + dim.w + ' ft   H ' + dim.h + ' ft';
    if (dim.bed) dimLine += '   bed ' + dim.bed + ' ft   wheelbase ' + dim.wheelbase + ' ft';
    if (dim.gooseneck) dimLine += '   gooseneck ' + dim.gooseneck + ' ft';
    if (spec.weight_lb) dimLine += '   ' + spec.weight_lb + ' lb';
    dimLine += '   pieces ' + spec.pieces;
    ctx.font = '15px sans-serif';
    ctx.fillText(dimLine, 24, y0 + 24);
    var place = spec.placement || {};
    var sec = spec.securement || {};
    ctx.fillStyle = '#C8B8E0';
    ctx.fillText(
      'Colors: ' + (spec.colors || []).join(', ') +
      '   |   ' + (place.orientation || '') +
      (place.feet_from_gooseneck != null ? '   |   ' + place.feet_from_gooseneck + ' ft from the gooseneck' : '') +
      '   |   chains ' + (sec.chains || 0) + ', straps ' + (sec.straps || 0) + (sec.tarp ? ', tarp' : ''),
      24, y0 + 46
    );

    ctx.fillStyle = '#F5F1E6';
    ctx.font = '700 16px sans-serif';
    ctx.fillText('Must match', 24, y0 + 78);
    ctx.font = '14px sans-serif';
    var ly = y0 + 100;
    (spec.checklist || []).forEach(function (line) {
      wrapLines(ctx, '- ' + line, 760).forEach(function (ln) {
        ctx.fillText(ln, 24, ly);
        ly += 18;
      });
    });

    ctx.fillStyle = '#140E22';
    ctx.fillRect(800, y0 - 16, 460, 330);
    ctx.fillStyle = '#F5F1E6';
    ctx.font = '700 16px sans-serif';
    ctx.fillText('Automatic checks', 820, y0);
    ctx.font = '14px sans-serif';
    var cy = y0 + 24;
    (result.checks || []).forEach(function (c) {
      ctx.fillStyle = c.pass ? '#8FBF7A' : '#E07A72';
      ctx.fillText((c.pass ? 'PASS' : 'FAIL') + '  ' + c.id, 820, cy);
      ctx.fillStyle = '#C8B8E0';
      wrapLines(ctx, c.detail, 430).forEach(function (ln, i) {
        if (i) cy += 16;
        ctx.fillText(ln, 900, cy);
      });
      cy += 22;
    });
    if (spec.flag) {
      ctx.fillStyle = '#E0B15A';
      ctx.font = '700 14px sans-serif';
      wrapLines(ctx, 'FLAG: ' + spec.flag, 1230).forEach(function (ln) {
        ctx.fillText(ln, 24, H - 36);
      });
    }
  }

  function shotCanvas() {
    return document.querySelector('#stage canvas.r360-canvas');
  }

  function grab() {
    var src = shotCanvas();
    var c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }

  function run() {
    var id = qs('model');
    if (!id) { fail('missing model'); return; }
    Promise.all([
      loadJson('models/specs.json'),
      loadJson('data/gallery.json')
    ]).then(function (pair) {
      var spec = findModel(pair[0], id);
      if (!spec) { fail('unknown model ' + id); return; }
      var subj = spec.kind === 'truck' ? 'truck' : (spec.kind === 'trailer' ? 'trailer' : (spec.kind === 'lt' ? 'lt' : (spec.kind === 'lt-trailer' ? 'lt-trailer' : 'rig')));
      var cargo = null;
      if (spec.kind === 'cargo') {
        cargo = findCargo(pair[1], spec.load_no);
        if (!cargo) { fail('no gallery cargo for ' + spec.load_no); return; }
      }
      var stage = document.getElementById('stage');
      window.BlackRamApp.mountRig360(stage, { subject: subj, cargo: cargo, fileSlug: spec.id }).then(function (view) {
        view.setSubject(subj);
        if (cargo) view.setCargo(cargo);
        view.pause(true);
        view.resize();
        var only = qs('view');
        if (POSES[only]) {
          applyPose(view, POSES[only]);
          window.__MEASURE = view.measure();
          window.__RENDER_READY = true;
          return;
        }
        var shots = {};
        ['side', 'threeq', 'top'].forEach(function (name) {
          applyPose(view, POSES[name]);
          shots[name] = grab();
        });
        var measured = view.measure();
        var result = window.RenderChecks.evaluate(spec, measured);
        window.__MEASURE = measured;
        window.__RESULT = result;
        var photoSrc = (spec.photos && spec.photos[0]) || '';
        function finish(img) {
          drawSheet(document.getElementById('sheet'), spec, measured, result, shots, img);
          window.__RENDER_READY = true;
        }
        if (!photoSrc) { finish(null); return; }
        var img = new Image();
        img.onload = function () { finish(img); };
        img.onerror = function () { finish(null); };
        img.src = photoSrc;
      }).catch(function (err) { fail(err && err.message ? err.message : err); });
    }).catch(function (err) { fail(err && err.message ? err.message : err); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

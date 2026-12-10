/* Black Ram Logistics: 3D cargo on the Big Tex 25GN deck (v279).
   Each load is a parametric model shaped from its delivery photos:
   a towable generator on its own tandem trailer, ISO containers with
   real corrugated walls, doors and castings, a compact telehandler,
   an excavator bucket, tarped crates, staggered wood mats, steel on
   blocking, and the tie-downs seen in the photos (gold chain with
   yellow ratchet binders, or yellow ratchet straps).
   Units are feet. x runs along the deck (+x = toward the truck),
   y is up from the ground, z is across (-z = driver side).
   Brand marks only; no serials, unit numbers, plates, or phone numbers.
   Built lazily when a Delivered load opens its 3D view. Plain ASCII. */
(function () {
  'use strict';

  var T; /* THREE, set per build */
  var CACHE = {}; /* shared materials + textures per THREE instance */
  var ROLE = 'body'; /* body | support | tie. The checker measures body. */

  function asRole(role, fn) {
    var prev = ROLE;
    ROLE = role;
    try { return fn(); }
    finally { ROLE = prev; }
  }

  /* ---------------------------------------------------------------- */
  /* basics                                                            */
  /* ---------------------------------------------------------------- */
  function mat(c, metal, rough, extra) {
    var o = {
      color: new T.Color(c || '#888888'),
      metalness: metal == null ? 0.15 : metal,
      roughness: rough == null ? 0.55 : rough
    };
    if (extra) for (var k in extra) o[k] = extra[k];
    return new T.MeshStandardMaterial(o);
  }

  function addMesh(parent, geo, m, x, y, z) {
    var mesh = new T.Mesh(geo, m);
    mesh.position.set(x || 0, y || 0, z || 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.role = ROLE;
    parent.add(mesh);
    return mesh;
  }

  function box(parent, sx, sy, sz, m, x, y, z) {
    return addMesh(parent, new T.BoxGeometry(sx, sy, sz), m, x, y, z);
  }

  /* Cylinder along an axis: 'x', 'y' (default) or 'z'. */
  function cyl(parent, r, h, segs, m, x, y, z, axis, rTop) {
    var geo = new T.CylinderGeometry(rTop == null ? r : rTop, r, h, segs || 16);
    var mesh = addMesh(parent, geo, m, x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    else if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  /* Thin box spanning point a to point b (straps, rods, beams). */
  function bar(parent, a, b, w, t, m) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
    var mesh = addMesh(parent, new T.BoxGeometry(w, len, t), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    var dir = new T.Vector3(dx, dy, dz).normalize();
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
    return mesh;
  }

  function rod(parent, a, b, r, m, segs) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
    var mesh = addMesh(parent, new T.CylinderGeometry(r, r, len, segs || 8), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, dz).normalize());
    return mesh;
  }

  /* Shape in the (z, y) plane, extruded along x, centered on x = 0. */
  function extrudeX(parent, shape, len, m, x, y, z, curve) {
    var geo = new T.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: curve || 10 });
    geo.rotateY(-Math.PI / 2);
    geo.translate(len / 2, 0, 0);
    return addMesh(parent, geo, m, x, y, z);
  }

  /* Shape in the (x, y) plane, extruded along z (thickness), centered. */
  function extrudeZ(parent, shape, thick, m, x, y, z, curve) {
    var geo = new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: curve || 10 });
    geo.translate(0, 0, -thick / 2);
    return addMesh(parent, geo, m, x, y, z);
  }

  function canvasTex(w, h, draw, key) {
    if (key && CACHE[key]) return CACHE[key];
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    if (key) CACHE[key] = t;
    return t;
  }

  function dataTex(w, h, draw, key) {
    /* Linear (non-color) texture for bump / roughness. */
    if (key && CACHE[key]) return CACHE[key];
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c);
    t.anisotropy = 4;
    if (key) CACHE[key] = t;
    return t;
  }

  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  /* ---------------------------------------------------------------- */
  /* shared materials                                                  */
  /* ---------------------------------------------------------------- */
  function woodTex(tone, key) {
    return canvasTex(512, 128, function (g, w, h) {
      g.fillStyle = tone; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 46; i++) {
        var y = (i * 37) % h;
        g.fillStyle = 'rgba(60,38,18,' + (0.05 + (i % 6) * 0.025) + ')';
        g.fillRect(0, y, w, 1 + (i % 3));
      }
      for (var k = 0; k < 7; k++) {
        g.fillStyle = 'rgba(50,30,12,0.35)';
        g.beginPath();
        g.ellipse((k * 131) % w, (k * 53) % h, 7, 3, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(255,240,210,0.06)';
      g.fillRect(0, 0, w, h / 3);
    }, key);
  }

  function strapTex() {
    var t = canvasTex(256, 64, function (g, w, h) {
      g.fillStyle = '#F2C230';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#C49212';
      g.fillRect(0, 0, w, 5);
      g.fillRect(0, h - 5, w, 5);
      g.fillStyle = 'rgba(90, 60, 0, 0.18)';
      for (var i = 0; i < 16; i++) g.fillRect(8 + i * 16, 8, 2, h - 16);
      g.fillStyle = 'rgba(255, 236, 160, 0.35)';
      g.fillRect(0, 8, w, 4);
    }, 'strapTex');
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }

  function mats() {
    var key = 'mats';
    if (CACHE[key]) return CACHE[key];
    var wt = woodTex('#B89366', 'woodTex');
    wt.wrapS = wt.wrapT = T.RepeatWrapping;
    var wd = woodTex('#8E7556', 'woodTexDark');
    wd.wrapS = wd.wrapT = T.RepeatWrapping;
    var M = {
      wood: mat('#ffffff', 0.02, 0.85, { map: wt }),
      woodDark: mat('#ffffff', 0.02, 0.88, { map: wd }),
      strap: mat('#ffffff', 0.04, 0.55, { map: strapTex() }),
      strapEdge: mat('#C99A12', 0.05, 0.5),
      chain: mat('#D8AE3A', 0.85, 0.28),
      binder: mat('#F4C51C', 0.25, 0.38),
      ratchet: mat('#9AA0A6', 0.8, 0.3),
      tire: mat('#151515', 0.0, 0.82),
      tread: mat('#222222', 0.0, 0.9),
      black: mat('#16161A', 0.35, 0.5),
      satin: mat('#24252A', 0.45, 0.42),
      steel: mat('#9AA1A8', 0.75, 0.32),
      galv: mat('#B9BEC3', 0.85, 0.3),
      white: mat('#F1F1EE', 0.1, 0.45),
      red: mat('#C8191E', 0.1, 0.35, { emissive: new T.Color('#3a0000') }),
      amber: mat('#F29B1A', 0.1, 0.35, { emissive: new T.Color('#3a1a00') }),
      glass: new T.MeshStandardMaterial({ color: 0x7E95A8, metalness: 0.3, roughness: 0.08, transparent: true, opacity: 0.45 }),
      tarp: mat('#121214', 0.0, 0.72),
      casting: mat('#1E1F22', 0.5, 0.45),
      dark: mat('#0C0C0E', 0.1, 0.9)
    };
    CACHE[key] = M;
    return M;
  }

  function cx(deck, feetFromFront, length) {
    return deck.d0 - feetFromFront - length / 2;
  }
  function railZ(deck) { return (deck.halfW || 4.25) - 0.06; }

  /* ---------------------------------------------------------------- */
  /* tie-downs                                                         */
  /* ---------------------------------------------------------------- */
  var _linkGeo = null;
  function linkGeo() {
    if (!_linkGeo) {
      _linkGeo = new T.TorusGeometry(0.075, 0.019, 5, 10);
      _linkGeo.scale(1, 1.55, 1);
    }
    return _linkGeo;
  }

  /* Gold grade-70 chain from a to b as instanced links (1 draw call). */
  function chainLine(parent, a, b, M, sag) {
    var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]);
    var len = A.distanceTo(B);
    var pitch = 0.19;
    var n = Math.max(2, Math.round(len / pitch));
    var inst = new T.InstancedMesh(linkGeo(), M.chain, n);
    var dir = B.clone().sub(A).normalize();
    var up = new T.Vector3(0, 1, 0);
    var q0 = new T.Quaternion().setFromUnitVectors(up, dir);
    var twist = new T.Quaternion().setFromAxisAngle(up, Math.PI / 2);
    var m4 = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1);
    sag = sag == null ? 0.06 : sag;
    for (var i = 0; i < n; i++) {
      var t = (i + 0.5) / n;
      p.copy(A).lerp(B, t);
      p.y -= Math.sin(t * Math.PI) * sag * len / 3;
      q.copy(q0);
      if (i % 2) q.multiply(twist);
      m4.compose(p, q, s);
      inst.setMatrixAt(i, m4);
    }
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.userData.role = 'tie';
    parent.add(inst);
    return inst;
  }

  /* Yellow lever/ratchet binder on a chain, centered at p, along dir. */
  function binder(parent, a, b, t, M) {
    return asRole('tie', function () { return binderBody(parent, a, b, t, M); });
  }
  function binderBody(parent, a, b, t, M) {
    var p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    var L = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1;
    var u = [d[0] / L, d[1] / L, d[2] / L];
    var h = 0.55;
    var p0 = [p[0] - u[0] * h, p[1] - u[1] * h, p[2] - u[2] * h];
    var p1 = [p[0] + u[0] * h, p[1] + u[1] * h, p[2] + u[2] * h];
    rod(parent, p0, p1, 0.07, M.binder, 10);
    /* handle, offset sideways */
    var side = new T.Vector3(u[0], u[1], u[2]).cross(new T.Vector3(0, 1, 0));
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    side.normalize().multiplyScalar(0.16);
    rod(parent, [p[0] + side.x, p[1] + side.y + 0.05, p[2] + side.z], [p1[0] + side.x * 1.4, p1[1] + side.y + 0.12, p1[2] + side.z * 1.4], 0.035, M.binder, 6);
    /* hooks */
    cyl(parent, 0.05, 0.12, 6, M.steel, p0[0], p0[1], p0[2]);
    cyl(parent, 0.05, 0.12, 6, M.steel, p1[0], p1[1], p1[2]);
  }

  /* Chain from a cargo point down to a stake pocket, with a binder. */
  function chainTie(parent, from, to, M, binderAt) {
    return asRole('tie', function () {
      chainLine(parent, from, to, M);
      binder(parent, from, to, binderAt == null ? 0.55 : binderAt, M);
      cyl(parent, 0.06, 0.16, 6, M.steel, to[0], to[1] + 0.05, to[2]);
    });
  }

  /* Anchor point on the rub rail. side = +1 / -1. */
  function anchor(deck, x, side) {
    return [x, deck.y - 0.12, side * railZ(deck)];
  }

  /* Yellow ratchet strap over a box top: down both sides to the rail. */
  function strapOver(parent, deck, x, topY, halfWidth, M, opts) {
    return asRole('tie', function () { return strapOverBody(parent, deck, x, topY, halfWidth, M, opts); });
  }
  function strapOverBody(parent, deck, x, topY, halfWidth, M, opts) {
    opts = opts || {};
    var w = opts.w || 0.33, t = 0.03;
    var rz = railZ(deck);
    var hw = halfWidth + 0.02;
    var y0 = deck.y - 0.12;
    /* over the top */
    box(parent, w, t, hw * 2, M.strap, x, topY + t / 2, 0);
    [1, -1].forEach(function (s) {
      /* top edge to the rail, slight flare out */
      bar(parent, [x, topY, s * hw], [x, y0, s * rz], w, t, M.strap);
      /* short tail past the rail, the way the photos hang */
      box(parent, w * 0.9, 1.15, t, M.strap, x, y0 - 0.55, s * (rz + 0.03));
      if (s === (opts.ratchetSide || 1)) {
        box(parent, 0.22, 0.36, 0.14, M.ratchet, x, deck.y + (topY - deck.y) * 0.32, s * (hw + (rz - hw) * 0.32 + 0.05));
      }
    });
  }

  /* Strap that follows a polyline (list of points), ends to the rails. */
  function strapPath(parent, pts, M, w) {
    return asRole('tie', function () {
      for (var i = 0; i < pts.length - 1; i++) bar(parent, pts[i], pts[i + 1], w || 0.33, 0.03, M.strap);
    });
  }

  /* Loose strap tail hanging at the rail (seen under a tarp). */
  function strapTail(parent, deck, x, side, M) {
    return asRole('tie', function () { return strapTailBody(parent, deck, x, side, M); });
  }
  function strapTailBody(parent, deck, x, side, M) {
    var z = side * (railZ(deck) + 0.04);
    box(parent, 0.3, 0.75, 0.03, M.strap, x, deck.y - 0.4, z);
    box(parent, 0.24, 0.3, 0.16, M.ratchet, x, deck.y - 0.05, z);
  }

  /* ---------------------------------------------------------------- */
  /* wheels                                                            */
  /* ---------------------------------------------------------------- */
  function wheel(parent, x, y, z, r, w, M, rimMat, lugs, tread) {
    var gw = new T.Group();
    gw.position.set(x, y, z);
    parent.add(gw);
    var tire = new T.Mesh(new T.CylinderGeometry(r, r, w, 28, 1), M.tire);
    tire.rotation.x = Math.PI / 2; tire.castShadow = true; tire.receiveShadow = true;
    gw.add(tire);
    /* rounded shoulders */
    [1, -1].forEach(function (s) {
      var tor = new T.Mesh(new T.TorusGeometry(r - w * 0.12, w * 0.14, 6, 28), M.tire);
      tor.position.z = s * (w / 2 - w * 0.08);
      tor.castShadow = true;
      gw.add(tor);
    });
    if (tread) {
      var n = 22;
      var lug = new T.BoxGeometry(0.16, w * 0.42, 0.09);
      var inst = new T.InstancedMesh(lug, M.tread, n * 2);
      var m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(1, 1, 1);
      for (var i = 0; i < n * 2; i++) {
        var a = (i % n) / n * Math.PI * 2 + (i >= n ? Math.PI / n : 0);
        var side = i >= n ? 1 : -1;
        p.set(Math.cos(a) * (r + 0.02), Math.sin(a) * (r + 0.02), side * w * 0.2);
        q.setFromEuler(new T.Euler(Math.PI / 2, 0, a + side * 0.35));
        m4.compose(p, q, s);
        inst.setMatrixAt(i, m4);
      }
      inst.castShadow = true;
      gw.add(inst);
    }
    var face = w / 2 + 0.005;
    /* rim detail on the outboard face only (inboard is never seen) */
    [z >= 0 ? 1 : -1].forEach(function (s) {
      var rim = new T.Mesh(new T.CylinderGeometry(r * 0.62, r * 0.62, 0.04, 24), rimMat);
      rim.rotation.x = Math.PI / 2; rim.position.z = s * (face - 0.06);
      gw.add(rim);
      var dish = new T.Mesh(new T.CylinderGeometry(r * 0.3, r * 0.42, 0.06, 20), rimMat);
      dish.rotation.x = Math.PI / 2; dish.position.z = s * (face - 0.03);
      gw.add(dish);
      var hub = new T.Mesh(new T.CylinderGeometry(r * 0.15, r * 0.18, 0.12, 14), M.satin);
      hub.rotation.x = Math.PI / 2; hub.position.z = s * face;
      gw.add(hub);
      for (var k = 0; k < (lugs || 8); k++) {
        var a = k / (lugs || 8) * Math.PI * 2;
        var nut = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.06, 6), M.steel);
        nut.rotation.x = Math.PI / 2;
        nut.position.set(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24, s * (face + 0.01));
        gw.add(nut);
      }
    });
    gw.traverse(function (o) {
      if ((o.isMesh || o.isInstancedMesh) && !o.userData.role) o.userData.role = ROLE;
    });
    return gw;
  }

  /* Wheel arch fender over a tandem pair (open half-shell). */
  function fender(parent, x0, x1, yAxle, r, z, width, m) {
    var g = new T.Group();
    parent.add(g);
    var R = r + 0.22;
    [[x1, Math.PI / 2], [x0, Math.PI]].forEach(function (e) {
      var a = new T.Mesh(new T.CylinderGeometry(R, R, width, 14, 1, true, e[1], Math.PI / 2), m);
      a.rotation.x = Math.PI / 2;
      a.position.set(e[0], yAxle, z);
      a.castShadow = true;
      g.add(a);
    });
    var top = new T.Mesh(new T.BoxGeometry(Math.max(0.01, x1 - x0), 0.06, width), m);
    top.position.set((x0 + x1) / 2, yAxle + R, z);
    top.castShadow = true;
    g.add(top);
    g.traverse(function (o) {
      if ((o.isMesh || o.isInstancedMesh) && !o.userData.role) o.userData.role = ROLE;
    });
    return g;
  }

  /* ---------------------------------------------------------------- */
  /* load 11: towable diesel generator on its own tandem trailer       */
  /* MQ Power Whisperwatt 220 (DCA220) on a ~17.7 ft MQ trailer:       */
  /* unit ~141 x 51 x 88 in incl. fuel-tank base, trailer ~213 x 89 in. */
  /* ---------------------------------------------------------------- */
  var NAVY = '#262B3A', HERC = '#F4B21C', GEN_WHITE = '#ECEBE5';

  function hercLogo(g, x, y, w, h) {
    g.fillStyle = HERC;
    rr(g, x, y, w, h, Math.min(w, h) * 0.08); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = Math.max(1, w * 0.01); g.stroke();
    g.fillStyle = '#1B1B1B';
    /* swoosh */
    g.lineWidth = h * 0.05; g.strokeStyle = '#1B1B1B';
    g.beginPath();
    g.moveTo(x + w * 0.2, y + h * 0.3);
    g.quadraticCurveTo(x + w * 0.55, y + h * 0.08, x + w * 0.86, y + h * 0.24);
    g.stroke();
    g.font = 'italic 900 ' + Math.round(h * 0.36) + 'px "Archivo Black", Oswald, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Herc', x + w * 0.5, y + h * 0.5);
    g.font = '600 ' + Math.round(h * 0.17) + 'px "Archivo Black", Oswald, sans-serif';
    g.fillText('Rentals', x + w * 0.58, y + h * 0.76);
  }

  function louver(g, x, y, w, h, rows) {
    g.fillStyle = '#2B2D31'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    var n = rows || Math.max(4, Math.round(h / 9));
    for (var i = 0; i < n; i++) {
      var yy = y + (i + 0.5) * h / n;
      g.fillStyle = 'rgba(210,210,210,0.55)';
      g.fillRect(x + 2, yy - 1, w - 4, 2);
    }
    /* vertical mesh divisions */
    var cols = Math.max(2, Math.round(w / 40));
    g.fillStyle = 'rgba(200,200,200,0.35)';
    for (var c = 1; c < cols; c++) g.fillRect(x + c * w / cols - 1, y, 2, h);
  }

  function panelBase(g, w, h) {
    g.fillStyle = GEN_WHITE; g.fillRect(0, 0, w, h);
    var grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(255,255,255,0.18)');
    grd.addColorStop(1, 'rgba(0,0,0,0.07)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }

  function seam(g, x, y0, y1) {
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x - 1.5, y0, 3, y1 - y0);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 1.5, y0, 1.5, y1 - y0);
  }

  function handle(g, x, y, s) {
    g.fillStyle = '#E8A21E'; g.fillRect(x, y, s * 1.6, s * 0.45);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + s * 0.38, s * 1.6, s * 0.07);
  }

  function genSideTex(frontRight) {
    return canvasTex(1024, 480, function (g, w, h) {
      panelBase(g, w, h);
      function X(f) { return frontRight ? w * (1 - f) : w * f; } /* f = fraction from the front */
      function R(f0, f1) { var a = X(f0), b = X(f1); return [Math.min(a, b), Math.abs(b - a)]; }
      /* door seams */
      [0.24, 0.5, 0.76].forEach(function (f) { seam(g, X(f), h * 0.02, h * 0.97); });
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
      /* navy MQ POWER band near the front, upper third */
      var b = R(0.0, 0.235);
      g.fillStyle = NAVY; g.fillRect(b[0], h * 0.17, b[1], h * 0.09);
      g.fillStyle = '#B9BCC4'; g.fillRect(b[0], h * 0.26, b[1], h * 0.012);
      g.fillStyle = '#FFFFFF';
      g.font = 'italic 800 ' + Math.round(h * 0.06) + 'px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('MQ POWER', b[0] + b[1] / 2, h * 0.215);
      /* Herc panel under the band */
      var hp = R(0.035, 0.205);
      hercLogo(g, hp[0], h * 0.31, hp[1], h * 0.27);
      /* small vent low on the front section */
      var v0 = R(0.06, 0.18);
      louver(g, v0[0], h * 0.72, v0[1], h * 0.08, 4);
      /* door 2: upper louver + handle */
      var d2 = R(0.29, 0.46);
      louver(g, d2[0], h * 0.12, d2[1], h * 0.1, 5);
      handle(g, X(0.27) - 8, h * 0.48, 22);
      /* door 3: grille band */
      var d3 = R(0.54, 0.72);
      louver(g, d3[0], h * 0.36, d3[1], h * 0.11, 5);
      handle(g, X(0.52) - 8, h * 0.48, 22);
      /* rear section: big radiator-side louvers + MQ mark */
      var d4 = R(0.8, 0.97);
      louver(g, d4[0], h * 0.14, d4[1], h * 0.2, 8);
      g.fillStyle = '#FFFFFF'; g.fillRect(d4[0] + d4[1] * 0.35, h * 0.44, d4[1] * 0.3, h * 0.12);
      g.strokeStyle = NAVY; g.lineWidth = 3; g.strokeRect(d4[0] + d4[1] * 0.35, h * 0.44, d4[1] * 0.3, h * 0.12);
      g.fillStyle = NAVY; g.font = '900 ' + Math.round(h * 0.06) + 'px "Archivo Black", Oswald, sans-serif';
      g.fillText('MQ', d4[0] + d4[1] * 0.5, h * 0.505);
      /* dark recessed band at the bottom edge (base lip shadow) */
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, h * 0.965, w, h * 0.035);
    }, 'genSide' + (frontRight ? 'R' : 'L'));
  }

  function genFrontTex() {
    return canvasTex(512, 650, function (g, w, h) {
      panelBase(g, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
      /* navy WHISPERWATT band across the top */
      g.fillStyle = NAVY; g.fillRect(0, h * 0.1, w, h * 0.085);
      g.fillStyle = '#B9BCC4'; g.fillRect(0, h * 0.185, w, h * 0.01);
      g.fillStyle = '#FFFFFF';
      g.font = '800 ' + Math.round(h * 0.048) + 'px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('WHISPERWATT', w * 0.5, h * 0.143);
      /* Herc panel */
      hercLogo(g, w * 0.3, h * 0.27, w * 0.52, h * 0.24);
      /* control-panel door outline + latch */
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3;
      g.strokeRect(w * 0.06, h * 0.23, w * 0.88, h * 0.72);
      handle(g, w * 0.08, h * 0.58, 18);
    }, 'genFront');
  }

  function genRearTex() {
    return canvasTex(512, 650, function (g, w, h) {
      panelBase(g, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
      /* model band, top corner */
      g.fillStyle = '#18191C'; g.fillRect(0, h * 0.03, w * 0.42, h * 0.075);
      g.fillStyle = '#FFFFFF';
      g.font = '800 ' + Math.round(h * 0.055) + 'px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('220', w * 0.05, h * 0.07);
      /* radiator louvers */
      louver(g, w * 0.14, h * 0.2, w * 0.72, h * 0.34, 14);
      /* MQ mark */
      g.fillStyle = '#FFFFFF'; g.fillRect(w * 0.6, h * 0.62, w * 0.2, h * 0.12);
      g.strokeStyle = NAVY; g.lineWidth = 3; g.strokeRect(w * 0.6, h * 0.62, w * 0.2, h * 0.12);
      g.fillStyle = NAVY; g.textAlign = 'center';
      g.font = '900 ' + Math.round(h * 0.05) + 'px "Archivo Black", Oswald, sans-serif';
      g.fillText('MQ', w * 0.7, h * 0.68);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(w * 0.06, h * 0.6, w * 0.3, 3);
    }, 'genRear');
  }

  function genTopTex() {
    return canvasTex(512, 200, function (g, w, h) {
      panelBase(g, w, h);
      [0.24, 0.5, 0.76].forEach(function (f) { seam(g, w * f, 0, h); });
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
    }, 'genTop');
  }

  function tapeTex() {
    var t = canvasTex(256, 32, function (g, w, h) {
      for (var i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#F4F4F4' : '#D3111C';
        g.fillRect(i * w / 4, 0, w / 4, h);
      }
    }, 'tape');
    t.wrapS = T.RepeatWrapping;
    return t;
  }

  function tapeMat(len) {
    var t = tapeTex().clone();
    t.needsUpdate = true;
    t.wrapS = T.RepeatWrapping;
    t.repeat.set(Math.max(1, len / 2.4), 1);
    return mat('#ffffff', 0.1, 0.35, { map: t });
  }

  function buildGenerator(g, deck, spec, M) {
    var y0 = deck.y;
    var xc = deck.d0 - (spec.feetFromFront == null ? 1.0 : spec.feetFromFront); /* coupler */
    var tongue = 4.7, LF = 13.0;
    var xf = xc - tongue, xr = xf - LF;
    var wr = 1.32, ww = 0.72;              /* ST235/85R16 */
    var yT = y0 + 2.12;                    /* trailer frame top */
    var frame = M.black;
    var fenderMat = mat('#141417', 0.35, 0.42, { side: T.DoubleSide });
    /* main rails + outer taped side rails */
    [1, -1].forEach(function (s) {
      box(g, LF, 0.5, 0.3, frame, xf - LF / 2, yT - 0.25, s * 1.95);
      box(g, LF, 0.42, 0.2, frame, xf - LF / 2, yT - 0.3, s * 2.78);
      box(g, LF - 0.2, 0.15, 0.012, tapeMat(LF), xf - LF / 2, yT - 0.36, s * 2.885);
    });
    for (var i = 0; i <= 5; i++) box(g, 0.25, 0.3, 5.5, frame, xf - 0.2 - i * (LF - 0.4) / 5, yT - 0.3, 0);
    /* rear bumper: tape + tail lights */
    box(g, 0.45, 0.6, 5.9, frame, xr - 0.05, yT - 0.32, 0);
    box(g, 0.012, 0.17, 5.4, tapeMat(5.4), xr - 0.285, yT - 0.42, 0);
    [1, -1].forEach(function (s) {
      box(g, 0.08, 0.26, 0.5, M.red, xr - 0.3, yT - 0.18, s * 2.35);
    });
    [-0.35, 0, 0.35].forEach(function (z) { box(g, 0.06, 0.08, 0.16, M.red, xr - 0.3, yT - 0.12, z); });
    /* tandem axles, springs, wheels, fenders */
    var xA = xf - LF * 0.44, sp = 2.95;
    var axles = [xA + sp / 2, xA - sp / 2];
    axles.forEach(function (ax) {
      cyl(g, 0.15, 6.0, 10, M.satin, ax, y0 + wr, 0, 'z');
      [1, -1].forEach(function (s) {
        box(g, 2.3, 0.18, 0.22, M.satin, ax, y0 + wr + 0.32, s * 1.95);
        wheel(g, ax, y0 + wr, s * 3.3, wr, ww, M, M.white, 8, false);
      });
    });
    [1, -1].forEach(function (s) {
      fender(g, axles[1], axles[0], y0 + wr, wr, s * 3.3, 0.9, fenderMat);
    });
    /* A-frame tongue, coupler, jack on a block */
    var tY = yT - 0.38;
    [1, -1].forEach(function (s) {
      bar(g, [xf + 0.1, tY, s * 1.95], [xc - 0.55, tY - 0.05, s * 0.18], 0.32, 0.26, frame);
    });
    box(g, 1.2, 0.34, 0.42, frame, xc - 0.4, tY - 0.05, 0);
    box(g, 0.6, 0.42, 0.5, M.satin, xc + 0.05, tY - 0.02, 0);
    cyl(g, 0.17, 0.12, 12, M.steel, xc + 0.25, tY - 0.27, 0, 'y');
    var jx = xc - 1.7, jz = 0.42;
    cyl(g, 0.13, yT + 0.35 - y0 - 0.1, 10, frame, jx, (yT + 0.35 + y0 + 0.1) / 2, jz);
    cyl(g, 0.09, 0.5, 8, M.satin, jx, y0 + 0.35, jz);
    box(g, 0.6, 0.06, 0.6, frame, jx, y0 + 0.14, jz);
    asRole('support', function () { box(g, 0.9, 0.11, 0.8, M.wood, jx, y0 + 0.055, jz); });
    rod(g, [jx, yT + 0.45, jz], [jx + 0.05, yT + 0.6, jz + 0.45], 0.03, M.steel, 6);
    /* fuel-tank base: black, ribbed */
    var bL = 11.8, bW = 4.5, bH = 1.9;
    var xb = xf - 0.35 - bL / 2;
    var by = yT + bH / 2;
    box(g, bL, bH, bW, frame, xb, by, 0);
    [1, -1].forEach(function (s) {
      for (var k = 0; k < 6; k++) box(g, 0.12, bH - 0.2, 0.06, M.satin, xb - bL / 2 + 0.8 + k * (bL - 1.6) / 5, by, s * (bW / 2 + 0.03));
      cyl(g, 0.16, 0.06, 14, M.satin, xb + bL * 0.18, by + 0.1, s * (bW / 2 + 0.03), 'z');
    });
    box(g, bL + 0.05, 0.1, bW + 0.05, M.satin, xb, yT + bH - 0.03, 0);
    /* enclosure */
    var eL = 11.5, eW = 4.25, eH = 5.45;
    var ey = yT + bH + eH / 2;
    var white = function (tex) { return mat('#ffffff', 0.12, 0.42, { map: tex }); };
    var encl = box(g, eL, eH, eW, [
      white(genFrontTex()), white(genRearTex()), white(genTopTex()), M.white,
      white(genSideTex(true)), white(genSideTex(false))
    ], xb, ey, 0);
    encl.name = 'generator-enclosure';
    /* roof lip and vertical corner trims */
    box(g, eL + 0.06, 0.08, eW + 0.06, M.white, xb, yT + bH + eH, 0);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {
      box(g, 0.08, eH, 0.08, mat('#D9D8D2', 0.15, 0.45), xb + c[0] * eL / 2, ey, c[1] * eW / 2);
    });
    /* lifting bail + exhaust cap on the roof */
    var bail = new T.Mesh(new T.TorusGeometry(0.32, 0.05, 6, 14, Math.PI), M.black);
    bail.position.set(xb + 0.4, yT + bH + eH + 0.04, 0);
    bail.rotation.y = Math.PI / 2;
    bail.castShadow = true;
    g.add(bail);
    cyl(g, 0.22, 0.28, 12, M.satin, xb - eL * 0.18, yT + bH + eH + 0.14, 0.9);
    /* tie-downs: gold chain + yellow binders (4 corners + coupler) */
    var rz = railZ(deck);
    [1, -1].forEach(function (s) {
      chainTie(g, [xf - 0.2, yT - 0.35, s * 2.8], anchor(deck, xf + 2.4, s), M, 0.5);
      chainTie(g, [xr + 0.25, yT - 0.35, s * 2.8], anchor(deck, xr - 2.6, s), M, 0.5);
      chainLine(g, [xc - 0.2, tY - 0.1, s * 0.2], [xc + 1.8, y0 - 0.12, s * rz], M, 0.08);
    });
    binder(g, [xc - 0.2, tY - 0.1, -0.2], [xc + 1.8, y0 - 0.12, -rz], 0.6, M);
  }

  /* ---------------------------------------------------------------- */
  /* ISO containers: corrugated walls, posts, castings, doors          */
  /* ---------------------------------------------------------------- */
  /* Corrugated wall along x (length span), extruded up by h.
     Returned mesh sits with its base at y = 0, centered on x = 0;
     outward is +z when side > 0. */
  function corrWall(parent, span, h, side, m, depth) {
    var d = depth == null ? 0.12 : depth, t = 0.035;
    var n = Math.max(2, Math.round(span / 0.92));
    var p = span / n, a = p * 0.28, b = p * 0.22;
    var outer = [];
    for (var i = 0; i < n; i++) {
      var x0 = -span / 2 + i * p;
      outer.push([x0, 0], [x0 + a, 0], [x0 + a + b, -d], [x0 + 2 * a + b, -d]);
    }
    outer.push([span / 2, 0]);
    var sh = new T.Shape();
    sh.moveTo(outer[0][0], outer[0][1]);
    for (var k = 1; k < outer.length; k++) sh.lineTo(outer[k][0], outer[k][1]);
    for (var j = outer.length - 1; j >= 0; j--) sh.lineTo(outer[j][0], outer[j][1] - t);
    sh.closePath();
    var geo = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
    /* shape (x, y) -> world (x, z = -y * side); depth -> world y */
    geo.rotateX(-Math.PI / 2);
    /* corrugation sits inward of the posts (material is double-sided) */
    if (side > 0) geo.scale(1, 1, -1);
    return addMesh(parent, geo, m, 0, 0, 0);
  }

  function contMats(colHex) {
    var key = 'cont' + colHex;
    if (CACHE[key]) return CACHE[key];
    var base = new T.Color(colHex);
    var dark = base.clone().multiplyScalar(0.8);
    var side = mat(colHex, 0.3, 0.55, { side: T.DoubleSide });
    var roofTex = canvasTex(256, 64, function (g, w, h) {
      g.fillStyle = colHex; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 16; i++) {
        g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(i * 16, 0, 5, h);
        g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(i * 16 + 8, 0, 4, h);
      }
    });
    roofTex.wrapS = T.RepeatWrapping;
    var C = {
      side: side,
      frame: mat('#' + dark.getHexString(), 0.35, 0.5),
      roof: mat('#ffffff', 0.25, 0.6, { map: roofTex }),
      roofTex: roofTex,
      door: mat(colHex, 0.3, 0.52)
    };
    CACHE[key] = C;
    return C;
  }

  function casting(parent, x, y, z, C, M, sx, sz) {
    box(parent, 0.58, 0.38, 0.58, C.frame, x, y, z);
    box(parent, 0.26, 0.15, 0.02, M.dark, x, y, z + sz * 0.3);
    box(parent, 0.02, 0.15, 0.22, M.dark, x + sx * 0.3, y, z);
  }

  function containerDoors(parent, xEnd, sx, y0, wid, h, C, M) {
    var leafW = wid / 2 - 0.3;
    var ly = y0 + 0.5 + (h - 0.95) / 2, lh = h - 0.95;
    [1, -1].forEach(function (s) {
      var z = s * (leafW / 2 + 0.02);
      box(parent, 0.08, lh, leafW, C.door, xEnd, ly, z);
      /* pressed vertical panels */
      for (var k = 0; k < 3; k++) {
        box(parent, 0.04, lh - 0.5, leafW / 3 - 0.18, C.frame, xEnd + sx * 0.05, ly, z + (k - 1) * (leafW / 3));
      }
      /* two lock rods per leaf with keepers and handles */
      [0.25, 0.72].forEach(function (f) {
        var rz = s * (0.1 + f * (leafW - 0.15));
        cyl(parent, 0.04, lh + 0.2, 8, M.galv, xEnd + sx * 0.13, ly, rz);
        box(parent, 0.1, 0.14, 0.16, M.galv, xEnd + sx * 0.12, y0 + 0.62, rz);
        box(parent, 0.1, 0.14, 0.16, M.galv, xEnd + sx * 0.12, y0 + h - 0.42, rz);
        box(parent, 0.06, 0.06, 0.55, M.galv, xEnd + sx * 0.17, y0 + h * 0.45, rz - s * 0.25);
      });
      /* hinges on the outer edge */
      for (var i = 0; i < 4; i++) {
        box(parent, 0.14, 0.2, 0.18, C.frame, xEnd + sx * 0.06, y0 + 1.0 + i * (h - 2.0) / 3, s * (wid / 2 - 0.32));
      }
    });
    box(parent, 0.14, 0.45, wid, C.frame, xEnd, y0 + h - 0.22, 0); /* header */
    box(parent, 0.14, 0.42, wid, C.frame, xEnd, y0 + 0.28, 0);     /* sill */
  }

  function logoPanelTex(kind) {
    return canvasTex(360, 420, function (g, w, h) {
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
      if (kind === 'united') {
        g.fillStyle = '#1F3F7A'; g.fillRect(0, h * 0.68, w, h * 0.32);
        g.fillStyle = '#1F3F7A';
        g.beginPath(); g.arc(w * 0.2, h * 0.3, h * 0.12, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#FFFFFF';
        g.beginPath(); g.arc(w * 0.2, h * 0.3, h * 0.065, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1F3F7A';
        g.font = '800 ' + Math.round(h * 0.1) + 'px "Archivo Black", Oswald, sans-serif';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('United', w * 0.38, h * 0.24);
        g.fillText('Rentals', w * 0.38, h * 0.37);
      }
      g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    }, 'logo-' + kind);
  }

  /* One ISO box. x = center, doors at the -x end unless doorsFront. */
  function containerBody(parent, x, y0, len, wid, h, colHex, M, o) {
    o = o || {};
    var C = contMats(colHex);
    var post = 0.5, botH = 0.5, topH = 0.3;
    var span = len - 2 * post;
    var wallH = h - botH - topH;
    var sx = o.doorsFront ? 1 : -1;
    /* floor + cross members peeking under */
    box(parent, len - 0.1, 0.2, wid - 0.2, M.satin, x, y0 + 0.12, 0);
    /* bottom + top side rails */
    [1, -1].forEach(function (s) {
      box(parent, len, botH, 0.22, C.frame, x, y0 + botH / 2, s * (wid / 2 - 0.11));
      box(parent, len, topH, 0.22, C.frame, x, y0 + h - topH / 2, s * (wid / 2 - 0.11));
      /* corrugated side wall */
      var wall = corrWall(parent, span, wallH, s, C.side);
      wall.position.set(x, y0 + botH, s * (wid / 2 - 0.03));
      if (o.forkPockets) {
        [-1, 1].forEach(function (k) {
          box(parent, 1.2, 0.36, 0.03, M.dark, x + k * 3.35, y0 + 0.25, s * (wid / 2 + 0.005));
        });
      }
      if (o.logo) {
        var lw = 3.3, lh = 3.9;
        var lx = x + (o.logoAt == null ? 0 : o.logoAt);
        var panel = box(parent, lw, lh, 0.02, mat('#ffffff', 0.05, 0.5, { map: logoPanelTex(o.logo) }), lx, y0 + h - topH - 0.6 - lh / 2, s * (wid / 2 + 0.01));
        if (s < 0) panel.rotation.y = Math.PI;
      }
    });
    /* closed end: corrugated, set across the width */
    var endWall = corrWall(parent, wid - 2 * post, wallH, 1, C.side, 0.1);
    endWall.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    endWall.position.set(x - sx * (len / 2 - 0.02), y0 + botH, 0);
    box(parent, 0.2, botH, wid, C.frame, x - sx * (len / 2 - 0.1), y0 + botH / 2, 0);
    box(parent, 0.2, topH, wid, C.frame, x - sx * (len / 2 - 0.1), y0 + h - topH / 2, 0);
    /* roof */
    C.roofTex.repeat.set(Math.max(1, len / 4), 1);
    box(parent, len - 0.1, 0.08, wid - 0.1, C.roof, x, y0 + h - 0.06, 0);
    /* corner posts + castings */
    [1, -1].forEach(function (ex) {
      [1, -1].forEach(function (s) {
        box(parent, post, h, post - 0.08, C.frame, x + ex * (len / 2 - post / 2), y0 + h / 2, s * (wid / 2 - post / 2 + 0.04));
        casting(parent, x + ex * (len / 2 - 0.29), y0 + 0.19, s * (wid / 2 - 0.29), C, M, ex, s);
        casting(parent, x + ex * (len / 2 - 0.29), y0 + h - 0.19, s * (wid / 2 - 0.29), C, M, ex, s);
      });
    });
    containerDoors(parent, x + sx * (len / 2 - 0.06), sx, y0, wid, h, C, M);
  }

  function buildContainer(g, deck, spec, M) {
    var col = spec.color || '#6E7276';
    var len = spec.length || 39.2, wid = spec.width || 8, h = spec.height || 8.5;
    var x = cx(deck, spec.feetFromFront == null ? 0.4 : spec.feetFromFront, len);
    containerBody(g, x, deck.y, len, wid, h, col, M, { logo: spec.logo, logoAt: spec.logoAt, forkPockets: len < 25 });
    var n = spec.straps == null ? 6 : spec.straps;
    for (var i = 0; i < n; i++) {
      strapOver(g, deck, x - len / 2 + 2.2 + i * ((len - 4.4) / Math.max(1, n - 1)), deck.y + h, wid / 2, M, { ratchetSide: i % 2 ? 1 : -1 });
    }
  }

  function buildTwoContainers(g, deck, spec, M) {
    var col = spec.color || '#D4CBB8';
    var len = 19.55, wid = 8, h = spec.height || 8.5;
    var dun = spec.dunnage ? 0.16 : 0;
    var xFront = deck.d0 - (spec.feetFromFront == null ? 0.2 : spec.feetFromFront) - len / 2;
    var xRear = xFront - len - 0.12;
    [xFront, xRear].forEach(function (x) {
      if (dun) {
        asRole('support', function () {
          [-1, 1].forEach(function (k) { box(g, 0.33, dun, wid + 0.3, M.wood, x + k * (len / 2 - 2.2), deck.y + dun / 2, 0); });
        });
      }
      containerBody(g, x, deck.y + dun, len, wid, h, col, M, { forkPockets: true });
      var n = spec.straps == null ? 2 : spec.straps;
      for (var i = 0; i < n; i++) {
        strapOver(g, deck, x + (n === 1 ? 0 : (i - (n - 1) / 2) * (len - 6) / (n - 1)), deck.y + dun + h, wid / 2, M, { ratchetSide: i % 2 ? 1 : -1 });
      }
    });
  }

  function buildOpenTop(g, deck, spec, M) {
    var col = spec.color || '#C45C32';
    var len = spec.length || 39.2, wid = spec.width || 8, h = spec.height || 8.5;
    var x = cx(deck, spec.feetFromFront == null ? 0.4 : spec.feetFromFront, len);
    /* same box without the roof: bows across the top */
    var C = contMats(col);
    var post = 0.5, botH = 0.5, topH = 0.3, wallH = h - botH - topH;
    box(g, len - 0.1, 0.2, wid - 0.2, M.satin, x, deck.y + 0.12, 0);
    [1, -1].forEach(function (s) {
      box(g, len, botH, 0.22, C.frame, x, deck.y + botH / 2, s * (wid / 2 - 0.11));
      box(g, len, topH, 0.3, C.frame, x, deck.y + h - topH / 2, s * (wid / 2 - 0.15));
      var wall = corrWall(g, len - 2 * post, wallH, s, C.side);
      wall.position.set(x, deck.y + botH, s * (wid / 2 - 0.03));
    });
    var endWall = corrWall(g, wid - 2 * post, wallH, 1, C.side, 0.1);
    endWall.rotation.y = Math.PI / 2;
    endWall.position.set(x + len / 2 - 0.02, deck.y + botH, 0);
    [1, -1].forEach(function (ex) {
      [1, -1].forEach(function (s) {
        box(g, post, h, post - 0.08, C.frame, x + ex * (len / 2 - post / 2), deck.y + h / 2, s * (wid / 2 - post / 2 + 0.04));
        casting(g, x + ex * (len / 2 - 0.29), deck.y + 0.19, s * (wid / 2 - 0.29), C, M, ex, s);
        casting(g, x + ex * (len / 2 - 0.29), deck.y + h - 0.19, s * (wid / 2 - 0.29), C, M, ex, s);
      });
    });
    box(g, 0.3, topH, wid, C.frame, x + len / 2 - 0.15, deck.y + h - topH / 2, 0);
    containerDoors(g, x - len / 2 + 0.06, -1, deck.y, wid, h, C, M);
    box(g, len - 0.8, 0.1, wid - 0.5, mat('#2458A6', 0.05, 0.62), x, deck.y + h + 0.05, 0);
    var nb = Math.max(4, Math.round(len / 4.5));
    for (var i = 1; i < nb; i++) {
      var bx = x - len / 2 + i * len / nb;
      box(g, 0.12, 0.1, wid - 0.4, M.galv, bx, deck.y + h + 0.03, 0);
    }
    var n = spec.straps == null ? 6 : spec.straps;
    for (var k = 0; k < n; k++) {
      strapOver(g, deck, x - len / 2 + 2.2 + k * ((len - 4.4) / Math.max(1, n - 1)), deck.y + h + 0.08, wid / 2, M, { ratchetSide: k % 2 ? 1 : -1 });
    }
  }

  /* ---------------------------------------------------------------- */
  /* load 2: compact rental telehandler, carriage toward the truck     */
  /* ---------------------------------------------------------------- */
  function buildTelehandler(g, deck, spec, M) {
    var y0 = deck.y;
    var len = spec.length || 16.2;
    var wid = spec.width || 6.6;
    var ht = spec.height || 7.8;
    var ff = spec.feetFromFront == null ? 18 : spec.feetFromFront;
    var xF = deck.d0 - ff;
    var xR = xF - len;
    var yellow = mat(spec.color || '#F2A300', 0.12, 0.42);
    var dark = mat('#1A1C1E', 0.35, 0.5);
    var r = 1.7, lift = 0.08, tw = 1.02;
    var zT = wid / 2 - tw / 2 - 0.02;
    var axF = xF - len * 0.30;
    var axR = xF - len * 0.74;
    [axF, axR].forEach(function (ax) {
      [1, -1].forEach(function (s) { wheel(g, ax, y0 + r + lift, s * zT, r, tw, M, dark, 8, true); });
      cyl(g, 0.16, zT * 2 - 0.4, 10, dark, ax, y0 + r + lift, 0, 'z');
    });
    var fenderMat = mat('#141416', 0.3, 0.55, { side: T.DoubleSide });
    [axF, axR].forEach(function (ax) {
      [1, -1].forEach(function (s) { fender(g, ax - 0.15, ax + 0.15, y0 + r + lift, r * 0.92, s * zT, tw + 0.12, fenderMat); });
    });
    box(g, len * 0.5, 1.05, wid * 0.42, dark, (axF + axR) / 2, y0 + r * 0.85, 0);
    box(g, len * 0.46, 1.7, wid * 0.58, yellow, xR + len * 0.38, y0 + r + 0.55, 0);
    box(g, 0.5, 1.35, wid * 0.62, dark, xR + 0.28, y0 + 1.35, 0);
    [1, -1].forEach(function (s) {
      box(g, 0.08, 0.16, 0.28, M.red, xR + 0.02, y0 + 2.05, s * (wid * 0.22));
    });
    var cabL = len * 0.26, cabW = wid * 0.46;
    var cabX = xF - len * 0.46;
    var cabZ = wid * 0.06;
    var roofY = y0 + ht - 0.08;
    var cabBase = y0 + 3.15;
    box(g, cabL, roofY - cabBase - 0.2, cabW, M.glass, cabX, (cabBase + roofY - 0.2) / 2, cabZ);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {
      box(g, 0.14, roofY - cabBase, 0.14, dark, cabX + c[0] * (cabL / 2 - 0.04), (cabBase + roofY) / 2, cabZ + c[1] * (cabW / 2 - 0.04));
    });
    box(g, cabL + 0.35, 0.16, cabW + 0.3, dark, cabX, roofY, cabZ);
    cyl(g, 0.1, 0.16, 8, M.amber, cabX - cabL * 0.2, roofY + 0.12, cabZ);
    bar(g, [xR + len * 0.2, y0 + 3.15, -wid * 0.08], [xF - 0.55, y0 + 2.85, -wid * 0.02], 0.72, 0.62, yellow);
    box(g, 0.26, 3.15, wid * 0.62, dark, xF - 0.13, y0 + 1.7, 0);
    [1, -1].forEach(function (s) {
      box(g, 0.7, 0.12, 0.16, M.satin, xF - 0.45, y0 + 0.2, s * 0.7);
    });
    [1, -1].forEach(function (s) {
      chainTie(g, [axF, y0 + 0.7, s * 1.2], anchor(deck, axF + 1.6, s), M, 0.5);
      chainTie(g, [axR, y0 + 0.7, s * 1.2], anchor(deck, axR - 1.6, s), M, 0.5);
    });
  }

  /* ---------------------------------------------------------------- */
  /* load 3: new gray excavator bucket on wood                         */
  /* The photo looks along the deck boards into the open mouth, pin    */
  /* ears up, bucket on wood. Width (the tooth line) runs across the   */
  /* deck. The mouth faces the rear (dovetail). Depth runs along it.   */
  /* ---------------------------------------------------------------- */
  function buildBucket(g, deck, spec, M) {
    var y0 = deck.y;
    var shell = mat(spec.color || '#8D918E', 0.58, 0.34, { side: T.DoubleSide });
    var dark = mat('#4A504E', 0.7, 0.38);
    var W = spec.width || 6.5;
    var D = spec.depth || 4.6;
    var H = spec.height || 4.2;
    var ff = spec.feetFromFront == null ? 10 : spec.feetFromFront;
    var xB = deck.d0 - ff;
    var xF = xB - D;
    var yb = y0 + 0.4;
    var t = 0.1;
    var R = Math.min(1.5, D * 0.36);
    var floorLen = Math.max(0.5, D - R);
    box(g, floorLen, t, W, shell, xF + floorLen / 2, yb + t / 2, 0);
    /* heel between the floor and the back wall, open toward the mouth */
    var curve = new T.Mesh(new T.CylinderGeometry(R, R, W, 28, 1, true, 0, Math.PI / 2), shell);
    curve.rotation.x = Math.PI / 2;
    curve.position.set(xB - R, yb + R, 0);
    curve.castShadow = true;
    curve.receiveShadow = true;
    g.add(curve);
    var backH = Math.max(0.4, H - R - 0.05);
    box(g, t, backH, W, shell, xB - t / 2, yb + R + backH / 2, 0);
    var topLen = D * 0.4;
    box(g, topLen, t, W, shell, xB - topLen / 2, yb + H - t / 2, 0);
    /* solid side cheeks. The mouth stays open toward the rear. */
    var sp = new T.Shape();
    sp.moveTo(xF - 0.02, yb);
    sp.lineTo(xB - R, yb);
    sp.absarc(xB - R, yb + R, R, -Math.PI / 2, 0, false);
    sp.lineTo(xB, yb + H);
    sp.lineTo(xB - topLen, yb + H);
    sp.lineTo(xF + 0.15, yb + 0.42);
    sp.closePath();
    [-1, 1].forEach(function (s) {
      extrudeZ(g, sp, 0.12, dark, 0, 0, s * (W / 2 - 0.02), 10);
    });
    var nT = spec.teeth || 6;
    var toothGeo = new T.CylinderGeometry(0.05, 0.15, 0.62, 5);
    for (var k = 0; k < nT; k++) {
      var tz = -W / 2 + 0.4 + (nT < 2 ? 0 : k * (W - 0.8) / (nT - 1));
      box(g, 0.36, 0.24, 0.28, dark, xF + 0.08, yb + 0.08, tz);
      var tooth = new T.Mesh(toothGeo, M.satin);
      tooth.rotation.z = Math.PI / 2;
      tooth.position.set(xF - 0.32, yb + 0.08, tz);
      tooth.castShadow = true;
      g.add(tooth);
    }
    [-1, 1].forEach(function (s) {
      box(g, 0.55, 0.32, 0.12, dark, xF + 0.1, yb + 0.18, s * (W / 2));
    });
    var ear = new T.Shape();
    var ex0 = xB - 0.9, ey0 = yb + H - 0.05;
    ear.moveTo(ex0, ey0);
    ear.lineTo(ex0 + 1.15, ey0);
    ear.lineTo(ex0 + 0.95, ey0 + 0.45);
    ear.absarc(ex0 + 0.55, ey0 + 0.55, 0.38, 0, Math.PI, false);
    ear.lineTo(ex0 + 0.05, ey0 + 0.12);
    ear.closePath();
    var eh = new T.Path();
    eh.absarc(ex0 + 0.55, ey0 + 0.55, 0.14, 0, Math.PI * 2, true);
    ear.holes.push(eh);
    [-1, 1].forEach(function (s) {
      extrudeZ(g, ear, 0.14, dark, 0, 0, s * (W * 0.13), 10);
    });
    cyl(g, 0.09, W * 0.36, 12, M.satin, ex0 + 0.55, ey0 + 0.55, 0, 'z');
    var woodW = Math.min(W + 0.3, 8.1);
    asRole('support', function () {
      box(g, 0.8, 0.38, woodW, M.wood, xB - 0.45, y0 + 0.19, 0);
      box(g, 0.8, 0.38, woodW, M.wood, xF + 0.55, y0 + 0.19, 0);
    });
    var ys = yb + 0.2, xs = xF - 0.02;
    strapPath(g, [
      [xs, y0 + 0.05, -(W / 2) - 1.1],
      [xs, ys, -(W / 2) + 0.15],
      [xs, ys, (W / 2) - 0.15],
      [xs, y0 + 0.05, (W / 2) + 1.1]
    ], M);
    chainTie(g, [xB - 0.3, yb + 0.5, -(W / 2) + 0.2], anchor(deck, xB + 1.3, -1), M, 0.45);
    chainTie(g, [xB - 0.3, yb + 0.5, (W / 2) - 0.2], anchor(deck, xB + 1.3, 1), M, 0.45);
    chainTie(g, [xF + 0.4, yb + 0.28, -(W / 2) + 0.2], anchor(deck, xF - 1.4, -1), M, 0.45);
    chainTie(g, [xF + 0.4, yb + 0.28, (W / 2) - 0.2], anchor(deck, xF - 1.4, 1), M, 0.45);
  }

  /* ---------------------------------------------------------------- */
  /* load 4: one long blue steel part (357 x 23 x 22 in) on blocking   */
  /* ---------------------------------------------------------------- */
  function roundRect(w, h, r) {
    var s = new T.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return s;
  }

  function buildSteelPart(g, deck, spec, M) {
    var y0 = deck.y;
    var col = mat(spec.color || '#3E7CC0', 0.45, 0.33);
    var len = spec.length || 29.75, wid = spec.width || 1.92, h = spec.height || 1.83;
    var x = cx(deck, spec.feetFromFront == null ? 3 : spec.feetFromFront, len);
    var bh = 0.33;
    var nb = 5;
    asRole('support', function () {
      for (var i = 0; i < nb; i++) box(g, 0.33, bh, 3.6, M.wood, x - len / 2 + 1.2 + i * (len - 2.4) / (nb - 1), y0 + bh / 2, 0);
    });
    var tube = roundRect(wid, h, 0.14);
    var inner = roundRect(wid - 0.2, h - 0.2, 0.08);
    tube.holes.push(inner);
    extrudeX(g, tube, len, col, x, y0 + bh + h / 2, 0, 4);
    /* end plates */
    [1, -1].forEach(function (e) {
      box(g, 0.06, h + 0.06, wid + 0.06, mat('#2F5F95', 0.45, 0.35), x + e * (len / 2 + 0.02), y0 + bh + h / 2, 0);
    });
    var n = spec.straps || 5;
    for (var k = 0; k < n; k++) {
      strapOver(g, deck, x - len / 2 + 2 + k * (len - 4) / (n - 1), y0 + bh + h, wid / 2, M, { ratchetSide: k % 2 ? 1 : -1 });
    }
  }

  /* ---------------------------------------------------------------- */
  /* load 5 (no photo): long structural steel beams on dunnage         */
  /* ---------------------------------------------------------------- */
  function iBeamShape(fw, d, tf, tw) {
    var s = new T.Shape();
    s.moveTo(-fw / 2, -d / 2); s.lineTo(fw / 2, -d / 2); s.lineTo(fw / 2, -d / 2 + tf);
    s.lineTo(tw / 2, -d / 2 + tf); s.lineTo(tw / 2, d / 2 - tf); s.lineTo(fw / 2, d / 2 - tf);
    s.lineTo(fw / 2, d / 2); s.lineTo(-fw / 2, d / 2); s.lineTo(-fw / 2, d / 2 - tf);
    s.lineTo(-tw / 2, d / 2 - tf); s.lineTo(-tw / 2, -d / 2 + tf); s.lineTo(-fw / 2, -d / 2 + tf);
    s.closePath();
    return s;
  }

  function buildBeams(g, deck, spec, M) {
    var y0 = deck.y;
    var col = mat(spec.color || '#6F6253', 0.4, 0.62);
    var len = spec.length || 36, n = spec.count || 6;
    var x = cx(deck, spec.feetFromFront == null ? 2 : spec.feetFromFront, len);
    var fw = 0.67, d = 1.02, gap = 0.35, dun = 0.33;
    asRole('support', function () {
      [-0.38, 0, 0.38].forEach(function (f) { box(g, 0.33, dun, 7.6, M.wood, x + f * len, y0 + dun / 2, 0); });
    });
    var sh = iBeamShape(fw, d, 0.06, 0.04);
    for (var i = 0; i < n; i++) {
      var z = (i - (n - 1) / 2) * (fw + gap);
      extrudeX(g, sh, len, col, x, y0 + dun + d / 2, z, 1);
    }
    var top = y0 + dun + d, hw = (n * (fw + gap)) / 2;
    [-0.3, 0.3].forEach(function (f) { strapOver(g, deck, x + f * len, top, hw, M); });
    asRole('tie', function () {
      [-0.45, 0, 0.45].forEach(function (f) {
        var xx = x + f * len;
        [1, -1].forEach(function (s) { chainLine(g, [xx, top + 0.04, 0], [xx, y0 - 0.12, s * railZ(deck)], M, 0.02); });
        box(g, 0.08, 0.05, hw * 2, M.chain, xx, top + 0.03, 0);
        binder(g, [xx, top, hw], [xx, y0 - 0.12, railZ(deck)], 0.5, M);
      });
    });
  }

  /* ---------------------------------------------------------------- */
  /* load 7: four crated appliance stacks, strapped, then black tarp   */
  /* ---------------------------------------------------------------- */
  function crateTex() {
    var t = canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#C9A77A'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 30; i++) {
        g.fillStyle = 'rgba(90,60,30,' + (0.03 + (i % 4) * 0.02) + ')';
        g.fillRect(0, (i * 41) % h, w, 2);
      }
      g.strokeStyle = 'rgba(90,60,30,0.45)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(w * 0.55, h * 0.12, w * 0.2, h * 0.08);
    }, 'crate');
    return t;
  }

  function tarpMat() {
    if (CACHE.tarpMat) return CACHE.tarpMat;
    var bump = dataTex(256, 256, function (g, w, h) {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 40; i++) {
        var x = (i * 97) % w, y = (i * 53) % h;
        var grd = g.createLinearGradient(x, y, x + 40, y + 90);
        grd.addColorStop(0, 'rgba(255,255,255,0)');
        grd.addColorStop(0.5, 'rgba(255,255,255,0.35)');
        grd.addColorStop(1, 'rgba(0,0,0,0.25)');
        g.fillStyle = grd;
        g.save(); g.translate(x, y); g.rotate((i % 7) * 0.5); g.fillRect(-6, -60, 12, 120); g.restore();
      }
    }, 'tarpBump');
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    bump.repeat.set(3, 2);
    CACHE.tarpMat = mat('#1A1A1E', 0.1, 0.48, { bumpMap: bump, bumpScale: 2.5 });
    return CACHE.tarpMat;
  }

  function buildCrates(g, deck, spec, M) {
    var y0 = deck.y;
    var ff = spec.feetFromFront == null ? 3.4 : spec.feetFromFront;
    /* [length along deck, height, width] front to rear, from the pickup photo */
    var list = spec.stacks || [[10.6, 5.6, 7.6], [5.0, 8.2, 7.0], [3.9, 4.8, 6.6], [6.3, 7.0, 7.4]];
    var gap = 0.25, pal = 0.45;
    var ct = crateTex();
    var crateMat = mat('#ffffff', 0.02, 0.85, { map: ct });
    var palMat = M.woodDark;
    var tarp = spec.tarp !== false;
    var tm = tarpMat();
    var cur = deck.d0 - ff;
    var boxes = [];
    list.forEach(function (c) {
      var L = c[0], H = c[1], W = c[2];
      var x = cur - L / 2;
      asRole('support', function () { box(g, L, pal, W, palMat, x, y0 + pal / 2, 0); });
      box(g, L - 0.1, H - pal, W - 0.1, crateMat, x, y0 + pal + (H - pal) / 2, 0);
      boxes.push({ x: x, L: L, H: H, W: W });
      cur -= L + gap;
    });
    if (!tarp) {
      boxes.forEach(function (b) {
        strapOver(g, deck, b.x + b.L * 0.25, y0 + b.H, b.W / 2, M);
        strapOver(g, deck, b.x - b.L * 0.25, y0 + b.H, b.W / 2, M);
      });
      return;
    }
    /* tarp: one black sheet draped over the whole group (side silhouette
       follows the stacks, sloping between heights), sides down to the deck */
    var tw = 8.35, ov = 0.08, sl = 0.7;
    var f = boxes[0], r = boxes[boxes.length - 1];
    var sh = new T.Shape();
    var xFront = f.x + f.L / 2 + 0.35, xRear = r.x - r.L / 2 - 0.35;
    sh.moveTo(xFront, 0.02);
    sh.lineTo(xFront - 0.12, f.H + ov - 0.1);
    sh.quadraticCurveTo(xFront - 0.15, f.H + ov, xFront - 0.45, f.H + ov);
    boxes.forEach(function (bx, i) {
      var nx = boxes[i + 1];
      var xe = bx.x - bx.L / 2; /* rear edge of this stack */
      if (!nx) { sh.lineTo(xe + 0.1, bx.H + ov); return; }
      if (nx.H > bx.H) { sh.lineTo(xe + Math.min(sl, bx.L * 0.4), bx.H + ov); sh.lineTo(xe - gap + 0.05, nx.H + ov); }
      else { sh.lineTo(xe - 0.05, bx.H + ov); sh.lineTo(xe - gap - Math.min(sl, nx.L * 0.4), nx.H + ov); }
    });
    sh.quadraticCurveTo(xRear + 0.12, r.H + ov, xRear + 0.12, r.H + ov - 0.1);
    sh.lineTo(xRear, 0.02);
    sh.closePath();
    var tmx = tm.clone();
    if (tm.bumpMap) { tmx.bumpMap = tm.bumpMap.clone(); tmx.bumpMap.needsUpdate = true; tmx.bumpMap.wrapS = tmx.bumpMap.wrapT = T.RepeatWrapping; tmx.bumpMap.repeat.set(0.16, 0.16); }
    /* folds and tension lines, mapped in feet (extrude UVs are shape units) */
    var folds = canvasTex(512, 512, function (cg, w, h) {
      cg.fillStyle = '#FFFFFF'; cg.fillRect(0, 0, w, h);
      for (var i = 0; i < 26; i++) {
        var x = (i * 173) % w, y = (i * 97) % h, a = -0.9 + (i % 5) * 0.35;
        cg.save(); cg.translate(x, y); cg.rotate(a);
        var gr = cg.createLinearGradient(0, -14, 0, 14);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.45, 'rgba(170,170,180,0.35)');
        gr.addColorStop(0.55, 'rgba(70,70,76,0.35)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        cg.fillStyle = gr; cg.fillRect(-110, -10, 220, 20);
        cg.restore();
      }
    }, 'tarpFolds');
    folds.wrapS = folds.wrapT = T.RepeatWrapping;
    folds.repeat.set(0.16, 0.16);
    tmx.map = folds;
    tmx.color = new T.Color('#17171B');
    var tarpMesh = extrudeZ(g, sh, tw, tmx, 0, y0, 0, 6);
    tarpMesh.name = 'tarp';
    /* sag lines + grommet rows along both sides */
    var crease = mat('#232327', 0.05, 0.7);
    [1, -1].forEach(function (s) {
      box(g, xFront - xRear - 0.6, 0.05, 0.02, crease, (xFront + xRear) / 2, y0 + 0.5, s * (tw / 2 + 0.01));
      box(g, xFront - xRear - 1.2, 0.04, 0.02, crease, (xFront + xRear) / 2, y0 + 2.9, s * (tw / 2 + 0.01));
    });
    var x0 = xFront - 0.3, x1 = xRear + 0.3;
    /* bungees from the grommets to the rail + strap tails at the rail */
    var bungee = mat('#202024', 0.1, 0.6);
    asRole('tie', function () { for (var k = 0; k <= 12; k++) {
      var bx = x0 - (x0 - x1) * k / 12;
      [1, -1].forEach(function (s) {
        rod(g, [bx, y0 + 0.45, s * (tw / 2 + 0.1)], [bx, y0 - 0.1, s * railZ(deck)], 0.025, bungee, 5);
      });
    } });
    boxes.forEach(function (b) {
      [1, -1].forEach(function (s) {
        strapTail(g, deck, b.x + b.L * 0.25, s, M);
        strapTail(g, deck, b.x - b.L * 0.25, s, M);
      });
    });
  }

  /* ---------------------------------------------------------------- */
  /* load 1: stacked wood crane mats, staggered ends                   */
  /* ---------------------------------------------------------------- */
  function buildWoodMats(g, deck, spec, M) {
    var y0 = deck.y;
    var len = spec.length || 20, wid = spec.width || 7.8, layers = spec.layers || 13;
    var th = spec.thickness || 0.3, gap = 0.008;
    var x = cx(deck, spec.feetFromFront == null ? 8 : spec.feetFromFront, len);
    var tones = ['#8E7558', '#6F5C47', '#9A836A', '#5F5040', '#7C6B57'];
    var matsByTone = tones.map(function (c) {
      var t = woodTex(c, 'mat' + c);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(3, 1);
      return mat('#ffffff', 0.02, 0.9, { map: t });
    });
    /* deterministic pseudo-random so the stack is the same every time */
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var half = wid / 2 - 0.02;
    var top = y0;
    for (var i = 0; i < layers; i++) {
      var y = y0 + th / 2 + i * (th + gap);
      [1, -1].forEach(function (s) {
        /* Photo shows full-length mats with only a small end stagger. */
        var l = len - rnd() * 0.45;
        var off = (rnd() - 0.5) * 0.5;
        var m = matsByTone[Math.floor(rnd() * matsByTone.length)];
        var mesh = box(g, l, th, half - 0.03, m, x + off, y, s * (half / 2 + 0.01));
        mesh.rotation.y = (rnd() - 0.5) * 0.02;
      });
      top = y + th / 2;
    }
    var hTop = top + 0.02;
    var hw = wid / 2;
    /* one gold chain over the rear half, two straps forward (photo) */
    var xc0 = x - len * 0.08, rz = railZ(deck);
    [1, -1].forEach(function (s) { chainLine(g, [xc0, hTop, s * hw], [xc0 - 0.2, y0 - 0.12, s * rz], M, 0.02); });
    chainLine(g, [xc0, hTop + 0.02, -hw], [xc0, hTop + 0.02, hw], M, 0);
    binder(g, [xc0, hTop, hw], [xc0 - 0.2, y0 - 0.12, rz], 0.55, M);
    strapOver(g, deck, x + len * 0.22, hTop, hw, M);
    strapOver(g, deck, x + len * 0.4, hTop, hw, M);
  }

  /* ---------------------------------------------------------------- */
  /* load 8 (no photo): one banded bundle of 10 ft conduit             */
  /* ---------------------------------------------------------------- */
  function buildConduit(g, deck, spec, M) {
    var y0 = deck.y;
    var len = spec.length || 10;
    var x = cx(deck, spec.feetFromFront == null ? 12 : spec.feetFromFront, len);
    var r = 0.23, dun = 0.33;
    asRole('support', function () {
      [-1, 1].forEach(function (k) { box(g, 0.33, dun, 3.0, M.wood, x + k * len * 0.3, y0 + dun / 2, 0); });
    });
    var rows = [10, 9, 8, 7];
    var pipeGeo = new T.CylinderGeometry(r, r, len, 14, 1, true);
    var capGeo = new T.RingGeometry(r * 0.8, r, 14);
    var n = rows.reduce(function (a, b) { return a + b; }, 0);
    var inst = new T.InstancedMesh(pipeGeo, mat(spec.color || '#B8BDC2', 0.85, 0.3, { side: T.DoubleSide }), n);
    var m4 = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI / 2)), s1 = new T.Vector3(1, 1, 1), p = new T.Vector3();
    var idx = 0, topY = 0;
    rows.forEach(function (cnt, row) {
      for (var c = 0; c < cnt; c++) {
        var z = (c - (cnt - 1) / 2) * r * 2.05;
        var yy = y0 + dun + r + row * r * 1.78;
        p.set(x, yy, z);
        m4.compose(p, q, s1);
        inst.setMatrixAt(idx++, m4);
        topY = Math.max(topY, yy + r);
      }
    });
    inst.castShadow = true; inst.receiveShadow = true;
    g.add(inst);
    /* steel bands */
    [-0.32, 0.32].forEach(function (f) {
      var band = new T.Mesh(new T.CylinderGeometry(0.98, 0.98, 0.08, 6, 1, true), mat('#5A5E62', 0.6, 0.4, { side: T.DoubleSide }));
      band.rotation.z = Math.PI / 2;
      band.position.set(x + f * len, y0 + dun + 0.53, 0);
      g.add(band);
    });
    strapOver(g, deck, x - len * 0.18, topY, 0.95, M);
    strapOver(g, deck, x + len * 0.18, topY, 0.95, M);
    void capGeo;
  }

  /* ---------------------------------------------------------------- */
  /* Five 14 in rusty pipes. The rate says 42 ft. The model is 39.85 ft
     so the bundle sits fully on the 40 ft deck (within 10 percent of 42).
     Pyramid: 3 on the bottom, 2 in the valleys. */
  /* ---------------------------------------------------------------- */
  function buildPipes(g, deck, spec, M) {
    var y0 = deck.y;
    var len = 39.85;
    var dia = spec.diameterIn || 14;
    var r = (dia / 12) / 2;
    var ff = 0.05;
    var x = cx(deck, ff, len);
    var dun = 0.28;
    var pitch = r * 2 + 0.06;
    var rise = Math.sqrt(Math.max(0.01, pitch * pitch - (pitch / 2) * (pitch / 2)));
    var spots = [
      [-pitch, r], [0, r], [pitch, r],
      [-pitch / 2, r + rise], [pitch / 2, r + rise]
    ];
    var span = pitch * 2 + r * 2;
    asRole('support', function () {
      [-0.38, -0.1, 0.18, 0.4].forEach(function (f) {
        box(g, 0.4, dun, span + 0.5, M.wood, x + f * len, y0 + dun / 2, 0);
      });
    });
    var steel = mat('#6A5344', 0.72, 0.4, { side: T.DoubleSide });
    var pipeGeo = new T.CylinderGeometry(r, r, len, 22, 1, true);
    var inst = new T.InstancedMesh(pipeGeo, steel, spots.length);
    var q = new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI / 2));
    var m4 = new T.Matrix4(), p = new T.Vector3(), s1 = new T.Vector3(1, 1, 1);
    var rim = mat('#4E4338', 0.55, 0.45);
    var top = 0;
    spots.forEach(function (sp, i) {
      var yy = y0 + dun + sp[1];
      p.set(x, yy, sp[0]);
      m4.compose(p, q, s1);
      inst.setMatrixAt(i, m4);
      top = Math.max(top, yy + r);
      [1, -1].forEach(function (s) {
        var ring = new T.Mesh(new T.TorusGeometry(r * 0.96, 0.04, 8, 20), rim);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(x + s * (len / 2 - 0.02), yy, sp[0]);
        g.add(ring);
      });
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    g.add(inst);
    [-0.32, -0.08, 0.16, 0.36].forEach(function (f) {
      strapOver(g, deck, x + f * len, top, span / 2, M);
    });
  }

  /* Backhoe: yellow rental machine, chains, no photo on file. */
  /* John Deere 310L EP, folded for transport. About 23 ft long, 7.5 ft wide,
     10 ft to the ROPS roof. Loader bucket toward the deck, backhoe boom
     folded up over the dovetail. Wheels sit on the deck. */
  function buildBackhoe(g, deck, spec, M) {
    var y0 = deck.y;
    var len = spec.length || 23;
    var xC = cx(deck, spec.feetFromFront == null ? 10 : spec.feetFromFront, len);
    var yellow = mat(spec.color || '#F0C400', 0.22, 0.45);
    var hoodY = mat('#E2B400', 0.28, 0.4);
    var gray = mat('#3C4148', 0.55, 0.42);
    var black = mat('#1A1C1E', 0.4, 0.55);
    var rust = mat('#8A7048', 0.35, 0.7);
    var glass = M.glass;
    function X(dx) { return xC - dx; }
    var rearR = 2.2, frontR = 1.55;
    var rearAx = -1.6, frontAx = 5.2;
    var rearW = 1.45, frontW = 0.95;
    var tzR = 2.55, tzF = 2.35;
    [1, -1].forEach(function (s) {
      wheel(g, X(rearAx), y0 + rearR + 0.1, s * tzR, rearR, rearW, M, yellow, 8, true);
      wheel(g, X(frontAx), y0 + frontR + 0.1, s * tzF, frontR, frontW, M, yellow, 6, true);
    });
    cyl(g, 0.28, tzR * 2 - 0.4, 12, black, X(rearAx), y0 + rearR, 0, 'z');
    cyl(g, 0.18, tzF * 2 - 0.3, 10, black, X(frontAx), y0 + frontR, 0, 'z');
    /* frame and yellow side panels between the axles */
    box(g, 8.6, 0.55, 2.6, black, X(1.6), y0 + 2.15, 0);
    box(g, 7.4, 1.35, 4.4, yellow, X(1.8), y0 + 3.15, 0);
    box(g, 2.4, 1.15, 4.6, yellow, X(-0.6), y0 + 2.7, 0);
    /* cab with ROPS: yellow roof, dark posts, glass */
    box(g, 3.3, 2.6, 4.2, gray, X(2.3), y0 + 5.5, 0);
    box(g, 2.7, 1.55, 3.7, glass, X(2.35), y0 + 5.85, 0);
    [[0.8, -1.95], [0.8, 1.95], [3.8, -1.95], [3.8, 1.95]].forEach(function (p) {
      box(g, 0.16, 4.3, 0.16, black, X(p[0]), y0 + 7.15, p[1]);
    });
    box(g, 3.5, 0.22, 4.35, yellow, X(2.3), y0 + 9.35, 0);
    box(g, 3.2, 0.1, 4.0, black, X(2.3), y0 + 9.5, 0);
    cyl(g, 0.09, 2.4, 8, black, X(0.3), y0 + 8.2, -1.7, 'y');
    /* hood and grille ahead of the cab, toward the truck */
    box(g, 2.6, 1.35, 3.5, gray, X(5.4), y0 + 3.7, 0);
    box(g, 0.1, 1.05, 2.6, black, X(6.65), y0 + 3.65, 0);
    /* loader arms and bucket. Bucket rests on the deck, opening up. */
    [1, -1].forEach(function (s) {
      bar(g, [X(4.2), y0 + 3.5, s * 1.35], [X(9.4), y0 + 2.15, s * 1.85], 0.42, 0.62, gray);
      bar(g, [X(4.4), y0 + 4.15, s * 1.15], [X(8.6), y0 + 3.15, s * 1.45], 0.18, 0.22, black);
    });
    box(g, 2.3, 2.05, 7.5, yellow, X(10.15), y0 + 1.35, 0);
    box(g, 0.28, 1.7, 7.55, rust, X(11.2), y0 + 1.05, 0);
    box(g, 1.5, 0.22, 7.3, yellow, X(9.5), y0 + 2.3, 0);
    /* backhoe: swing post, boom, dipper and bucket folded for transport,
       reaching toward the dovetail (-x). */
    box(g, 1.5, 1.7, 2.4, yellow, X(-3.5), y0 + 3.5, 0);
    bar(g, [X(-3.6), y0 + 4.6, 0], [X(-7.0), y0 + 10.85, 0], 0.62, 0.72, gray);
    bar(g, [X(-7.0), y0 + 10.85, 0], [X(-10.2), y0 + 5.4, 0], 0.5, 0.62, gray);
    bar(g, [X(-4.2), y0 + 4.0, 0.35], [X(-6.2), y0 + 6.8, 0.35], 0.16, 0.16, black);
    box(g, 1.9, 1.8, 2.6, rust, X(-10.6), y0 + 2.7, 0);
    box(g, 0.35, 1.45, 2.7, gray, X(-11.45), y0 + 2.2, 0);
    box(g, 1.2, 0.28, 2.4, gray, X(-10.2), y0 + 3.55, 0);
    /* stabilizer legs up, pads off the deck */
    [1, -1].forEach(function (s) {
      bar(g, [X(-2.8), y0 + 2.5, s * 1.35], [X(-4.6), y0 + 5.3, s * 2.15], 0.32, 0.4, yellow);
      box(g, 0.85, 0.16, 0.5, black, X(-4.7), y0 + 5.45, s * 2.25);
    });
    var rz = railZ(deck);
    [[9.2, 1], [9.2, -1], [-9.4, 1], [-9.4, -1]].forEach(function (p) {
      chainLine(g, [X(p[0]), y0 + 2.6, p[1] * 1.4], [X(p[0]), y0 + 0.02, p[1] * rz], M, 0.05);
    });
  }

  /* ---------------------------------------------------------------- */
  var BUILD = {
    generator_trailer: buildGenerator,
    wood_mats: buildWoodMats,
    telehandler: buildTelehandler,
    bucket: buildBucket,
    steel_part: buildSteelPart,
    beams: buildBeams,
    open_top: buildOpenTop,
    container: buildContainer,
    two_containers: buildTwoContainers,
    crates: buildCrates,
    conduit: buildConduit,
    pipes: buildPipes,
    backhoe: buildBackhoe
  };

  function build(THREE, spec, deck) {
    if (!spec || !deck) return null;
    if (T !== THREE) { T = THREE; CACHE = {}; _linkGeo = null; }
    var g = new THREE.Group();
    g.name = 'cargo';
    var fn = BUILD[spec.type];
    if (fn) {
      try { fn(g, deck, spec, mats()); } catch (e) { if (window.console) console.warn('cargo3d', spec.type, e); }
    }
    g.traverse(function (o) {
      if ((o.isMesh || o.isInstancedMesh) && !o.userData.role) o.userData.role = 'body';
    });
    /* Extra warm fill only while a delivered load is on the deck. */
    var sun = new T.DirectionalLight(0xfff4e4, 0.42);
    sun.position.set(16, 26, 12);
    g.add(sun);
    return g;
  }

  function localBounds(THREE, root, pred) {
    var box = new THREE.Box3();
    var n = 0, nan = 0, any = false;
    root.updateWorldMatrix(true, true);
    var inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    var inst = new THREE.Matrix4();
    var toRoot = new THREE.Matrix4();
    var tmp = new THREE.Box3();
    root.traverse(function (o) {
      if (!(o.isMesh || o.isInstancedMesh)) return;
      if (pred && !pred(o)) return;
      n++;
      if (!isFinite(o.position.x) || !isFinite(o.position.y) || !isFinite(o.position.z)) { nan++; return; }
      var geom = o.geometry;
      if (!geom) { nan++; return; }
      if (!geom.boundingBox) geom.computeBoundingBox();
      var base = geom.boundingBox;
      if (!base || base.isEmpty()) { nan++; return; }
      o.updateWorldMatrix(true, false);
      if (o.isInstancedMesh) {
        for (var i = 0; i < o.count; i++) {
          o.getMatrixAt(i, inst);
          toRoot.copy(inv).multiply(o.matrixWorld).multiply(inst);
          tmp.copy(base).applyMatrix4(toRoot);
          if (!isFinite(tmp.min.x) || !isFinite(tmp.max.x)) { nan++; continue; }
          box.union(tmp);
          any = true;
        }
      } else {
        toRoot.copy(inv).multiply(o.matrixWorld);
        tmp.copy(base).applyMatrix4(toRoot);
        if (!isFinite(tmp.min.x) || !isFinite(tmp.max.x)) { nan++; return; }
        box.union(tmp);
        any = true;
      }
    });
    return { box: box, n: n, nan: nan, any: any };
  }

  function packBox(b) {
    if (!b || !b.any || b.box.isEmpty()) return { meshes: b ? b.n : 0, nan: b ? b.nan : 0, empty: true };
    var box = b.box;
    return {
      meshes: b.n,
      nan: b.nan,
      empty: false,
      l: box.max.x - box.min.x,
      w: box.max.z - box.min.z,
      h: box.max.y - box.min.y,
      minX: box.min.x, maxX: box.max.x,
      minY: box.min.y, maxY: box.max.y,
      minZ: box.min.z, maxZ: box.max.z
    };
  }

  function measure(THREE, group, deck) {
    function roleOf(o) { return (o.userData && o.userData.role) || 'body'; }
    var all = localBounds(THREE, group, null);
    var body = localBounds(THREE, group, function (o) {
      var role = roleOf(o);
      return role !== 'tie' && role !== 'support';
    });
    var rest = localBounds(THREE, group, function (o) { return roleOf(o) !== 'tie'; });
    return {
      meshes: all.n,
      nan: all.nan,
      body: packBox(body),
      rest: packBox(rest),
      deck: deck || null
    };
  }

  window.BlackRamCargo = {
    build: build,
    types: Object.keys(BUILD),
    measure: measure,
    bounds: localBounds,
    pack: packBox
  };
})();

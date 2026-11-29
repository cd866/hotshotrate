/* Black Ram Logistics: 3D cargo on the Big Tex 25GN deck.
   Simple shapes at approximate real size, colors from the load photos.
   Units are feet. x runs along the deck (truck is +x / front).
   No serials, plates, or personal marks. Plain ASCII. */
(function () {
  'use strict';

  function hex(THREE, c, metal, rough) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(c || '#888888'),
      metalness: metal == null ? 0.15 : metal,
      roughness: rough == null ? 0.55 : rough
    });
  }

  function addBox(THREE, parent, sx, sy, sz, mat, x, y, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addCyl(THREE, parent, rTop, rBot, h, segs, mat, x, y, z, rotZ, rotX) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs || 16), mat);
    if (rotZ) m.rotation.z = rotZ;
    if (rotX) m.rotation.x = rotX;
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* A yellow winch strap that runs over the cargo: vertical sides + top. */
  function strap(THREE, g, deck, x, overH, zHalf, mats) {
    var y0 = deck.y;
    var t = 0.04, w = 0.32;
    var zh = zHalf == null ? Math.min(deck.halfW - 0.15, 4.05) : zHalf;
    addBox(THREE, g, t, overH, w, mats.strap, x, y0 + overH / 2, zh);
    addBox(THREE, g, t, overH, w, mats.strap, x, y0 + overH / 2, -zh);
    addBox(THREE, g, t, w, zh * 2 + 0.32, mats.strap, x, y0 + overH + t / 2, 0);
  }

  /* Grade-70 style chain: gold-yellow links down the side and over the top. */
  function chainOver(THREE, g, deck, x, overH, zHalf, mats) {
    var y0 = deck.y;
    var zh = zHalf == null ? 4.0 : zHalf;
    var link = 0.22, r = 0.04;
    var y = y0 + 0.1;
    while (y < y0 + overH + 0.05) {
      addCyl(THREE, g, r, r, link, 8, mats.chain, x, y, zh, 0, Math.PI / 2);
      addCyl(THREE, g, r, r, link, 8, mats.chain, x, y, -zh, 0, Math.PI / 2);
      y += link * 0.85;
    }
    var z = -zh;
    while (z <= zh) {
      addCyl(THREE, g, r, r, link, 8, mats.chain, x, y0 + overH + 0.04, z, Math.PI / 2, 0);
      z += link * 0.85;
    }
  }

  function mats(THREE) {
    return {
      wood: hex(THREE, '#C4A36A', 0.02, 0.85),
      woodDark: hex(THREE, '#8B6914', 0.02, 0.8),
      strap: hex(THREE, '#F2C94C', 0.05, 0.45),
      chain: hex(THREE, '#D4A017', 0.7, 0.3),
      tire: hex(THREE, '#1A1A1A', 0.05, 0.7),
      black: hex(THREE, '#1C1C1C', 0.3, 0.5),
      glass: new THREE.MeshStandardMaterial({ color: 0x89A4B8, metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.45 }),
      rust: hex(THREE, '#7A6A58', 0.25, 0.65),
      steel: hex(THREE, '#8A9198', 0.55, 0.4),
      tarp: hex(THREE, '#1A1A1A', 0.02, 0.75),
      crate: hex(THREE, '#D2C0A0', 0.02, 0.8)
    };
  }

  /* x of the cargo center given feet from the deck front (D0) toward the rear. */
  function cx(deck, feetFromFront, length) {
    return deck.d0 - feetFromFront - length / 2;
  }

  function buildWoodMats(THREE, g, deck, spec, M) {
    var len = spec.length || 16, wid = spec.width || 8, layers = spec.layers || 9;
    var th = 0.28, gap = 0.04, h = layers * (th + gap);
    var x = cx(deck, spec.feetFromFront || 18, len);
    var y0 = deck.y;
    for (var i = 0; i < layers; i++) {
      var odd = i % 2;
      var mat = odd ? M.woodDark : M.wood;
      var w = wid - (odd ? 0.15 : 0);
      addBox(THREE, g, len - (odd ? 0.2 : 0), th, w, mat, x + (odd ? 0.08 : 0), y0 + th / 2 + i * (th + gap), 0);
    }
    strap(THREE, g, deck, x + len * 0.28, h + 0.08, wid / 2, M);
    strap(THREE, g, deck, x - len * 0.28, h + 0.08, wid / 2, M);
    chainOver(THREE, g, deck, x, h + 0.1, wid / 2 - 0.1, M);
  }

  function buildTelehandler(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#E8A800', 0.12, 0.45);
    var len = spec.length || 17;
    var x = cx(deck, spec.feetFromFront || 8, len);
    var y0 = deck.y;
    /* Body sits on four tires. Forks point toward the truck (+x). */
    var bodyL = 10.5, bodyW = 7.4, bodyH = 3.4;
    addBox(THREE, g, bodyL, bodyH, bodyW, col, x - 1.2, y0 + 1.7 + bodyH / 2, 0);
    /* Cab */
    addBox(THREE, g, 3.4, 3.2, 4.2, col, x + 1.6, y0 + 1.7 + bodyH + 1.5, 0);
    addBox(THREE, g, 2.6, 2.2, 3.4, M.glass, x + 1.7, y0 + 1.7 + bodyH + 1.7, 0);
    /* Boom toward +x, forks down */
    addBox(THREE, g, 8.5, 0.7, 0.7, col, x + 6.2, y0 + 4.4, 0);
    addBox(THREE, g, 0.4, 2.8, 3.6, M.black, x + 10.4, y0 + 2.4, 0);
    addBox(THREE, g, 3.2, 0.18, 0.35, M.black, x + 12.0, y0 + 1.05, 1.4);
    addBox(THREE, g, 3.2, 0.18, 0.35, M.black, x + 12.0, y0 + 1.05, -1.4);
    /* Tires */
    var tw = 1.5, tr = 1.55;
    [[-4.2, 3.0], [-4.2, -3.0], [2.6, 3.0], [2.6, -3.0]].forEach(function (p) {
      addCyl(THREE, g, tr, tr, tw, 16, M.tire, x + p[0], y0 + tr, p[1], 0, Math.PI / 2);
    });
    strap(THREE, g, deck, x - 3.5, 7.2, 3.9, M);
    strap(THREE, g, deck, x + 2.2, 7.6, 3.9, M);
    chainOver(THREE, g, deck, x - 0.5, 6.8, 3.8, M);
  }

  function buildBucket(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#6A6E72', 0.25, 0.45);
    var w = spec.width || 5.2, d = spec.depth || 4.2, h = spec.height || 3.6;
    var x = cx(deck, spec.feetFromFront || 10, d);
    var y0 = deck.y;
    /* Bucket shell: floor, back, sides, teeth */
    addBox(THREE, g, d, 0.18, w, col, x, y0 + 0.35, 0);
    addBox(THREE, g, 0.22, h, w, col, x - d / 2 + 0.15, y0 + 0.35 + h / 2, 0);
    addBox(THREE, g, d, h * 0.7, 0.18, col, x, y0 + 0.35 + h * 0.35, w / 2 - 0.05);
    addBox(THREE, g, d, h * 0.7, 0.18, col, x, y0 + 0.35 + h * 0.35, -w / 2 + 0.05);
    /* Hang ears */
    addBox(THREE, g, 0.6, 1.4, 0.18, col, x - d / 2 + 0.4, y0 + h + 0.6, 0.7);
    addBox(THREE, g, 0.6, 1.4, 0.18, col, x - d / 2 + 0.4, y0 + h + 0.6, -0.7);
    /* Teeth */
    for (var i = -2; i <= 2; i++) {
      addBox(THREE, g, 0.7, 0.22, 0.32, M.black, x + d / 2 + 0.15, y0 + 0.28, i * (w / 6));
    }
    strap(THREE, g, deck, x, h + 0.2, w / 2, M);
    chainOver(THREE, g, deck, x + 0.4, h * 0.5, w / 2 - 0.1, M);
  }

  function buildSteelPart(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#5B8FB5', 0.35, 0.4);
    var len = spec.length || 32, wid = spec.width || 1.5, h = spec.height || 1.15;
    var x = cx(deck, spec.feetFromFront || 3, len);
    var y0 = deck.y;
    /* Wood blocking */
    var blockY = 0.35;
    [-12, -4, 4, 12].forEach(function (off) {
      addBox(THREE, g, 1.1, blockY, 3.2, M.wood, x + off, y0 + blockY / 2, 0);
    });
    addBox(THREE, g, len, h, wid, col, x, y0 + blockY + h / 2, 0);
    /* End plate / flange */
    addBox(THREE, g, 0.4, h + 0.5, 3.0, col, x + len / 2 - 0.3, y0 + blockY + (h + 0.5) / 2, 0);
    var n = 6;
    for (var i = 0; i < n; i++) {
      var sx = x - len / 2 + 2 + i * ((len - 4) / (n - 1));
      strap(THREE, g, deck, sx, h + blockY + 0.1, 3.5, M);
    }
  }

  function buildBeams(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#7A6A58', 0.3, 0.55);
    var len = spec.length || 36, n = spec.count || 6;
    var x = cx(deck, spec.feetFromFront || 2, len);
    var y0 = deck.y;
    var flange = 0.7, web = 0.14, beamH = 0.85, gap = 0.12;
    for (var i = 0; i < n; i++) {
      var z = (i - (n - 1) / 2) * (flange + gap);
      var y = y0 + beamH / 2 + 0.15;
      addBox(THREE, g, len, web, flange, col, x, y + beamH / 2 - web / 2, z);
      addBox(THREE, g, len, web, flange, col, x, y - beamH / 2 + web / 2, z);
      addBox(THREE, g, len, beamH, web, col, x, y, z);
    }
    var h = beamH + 0.25;
    strap(THREE, g, deck, x - 10, h, 3.8, M);
    strap(THREE, g, deck, x, h, 3.8, M);
    strap(THREE, g, deck, x + 10, h, 3.8, M);
    chainOver(THREE, g, deck, x - 5, h, 3.7, M);
    chainOver(THREE, g, deck, x + 5, h, 3.7, M);
  }

  function containerBody(THREE, g, x, y0, len, wid, h, col, openTop) {
    var wall = 0.12;
    addBox(THREE, g, len, wall, wid, col, x, y0 + wall / 2, 0); /* floor */
    addBox(THREE, g, wall, h, wid, col, x + len / 2 - wall / 2, y0 + h / 2, 0);
    addBox(THREE, g, wall, h, wid, col, x - len / 2 + wall / 2, y0 + h / 2, 0);
    addBox(THREE, g, len, h, wall, col, x, y0 + h / 2, wid / 2 - wall / 2);
    addBox(THREE, g, len, h, wall, col, x, y0 + h / 2, -wid / 2 + wall / 2);
    if (!openTop) addBox(THREE, g, len, wall, wid, col, x, y0 + h - wall / 2, 0);
    else {
      /* Open-top bows */
      for (var i = -3; i <= 3; i++) {
        addBox(THREE, g, 0.12, 0.12, wid - 0.2, col, x + i * (len / 8), y0 + h, 0);
      }
    }
    /* Corrugation ribs, no lettering */
    var rib = hexFrom(col, 0.06);
    function hexFrom(m, d) {
      var c = m.color.clone();
      c.offsetHSL(0, 0, d);
      return new THREE.MeshStandardMaterial({ color: c, metalness: m.metalness, roughness: m.roughness });
    }
    for (var r = -Math.floor(len / 2); r <= len / 2; r += 0.7) {
      addBox(THREE, g, 0.1, h - 0.3, 0.06, rib, x + r, y0 + h / 2, wid / 2 + 0.02);
      addBox(THREE, g, 0.1, h - 0.3, 0.06, rib, x + r, y0 + h / 2, -wid / 2 - 0.02);
    }
  }

  function buildOpenTop(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#8A4A32', 0.2, 0.55);
    var len = spec.length || 20, wid = spec.width || 8, h = spec.height || 8.5;
    var x = cx(deck, spec.feetFromFront || 8, len);
    containerBody(THREE, g, x, deck.y, len, wid, h, col, true);
    strap(THREE, g, deck, x - 6, h + 0.1, wid / 2, M);
    strap(THREE, g, deck, x, h + 0.1, wid / 2, M);
    strap(THREE, g, deck, x + 6, h + 0.1, wid / 2, M);
  }

  function buildContainer(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#6E7276', 0.18, 0.5);
    var len = spec.length || 39.2, wid = spec.width || 8, h = spec.height || 8.5;
    var x = cx(deck, spec.feetFromFront == null ? 0.4 : spec.feetFromFront, len);
    containerBody(THREE, g, x, deck.y, len, wid, h, col, false);
    /* Plain light panel, no phone or logo type */
    addBox(THREE, g, 4.2, 2.2, 0.08, hex(THREE, '#F4F4F4', 0.05, 0.5), x + 2, deck.y + 5.4, wid / 2 + 0.08);
    var n = 6;
    for (var i = 0; i < n; i++) {
      strap(THREE, g, deck, x - len / 2 + 3 + i * ((len - 6) / (n - 1)), h + 0.1, wid / 2, M);
    }
  }

  function buildTwoContainers(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#D4CBB8', 0.15, 0.55);
    var len = 20, wid = 8, h = 8.5;
    /* End to end, from deck front to the rear of the dovetail (40 ft). */
    var total = (deck.d0 - deck.dv);
    var xFront = deck.d0 - len / 2 - 0.15;
    var xRear = deck.dv + len / 2 + 0.15;
    /* If the math leaves a gap, nudge to touch. */
    containerBody(THREE, g, xFront, deck.y, len, wid, h, col, false);
    containerBody(THREE, g, xRear, deck.y, len, wid, h, col, false);
    var xs = [xFront - 6, xFront, xFront + 6, xRear - 6, xRear, xRear + 6];
    xs.forEach(function (sx) { strap(THREE, g, deck, sx, h + 0.1, wid / 2, M); });
  }

  function buildCrates(THREE, g, deck, spec, M) {
    /* Layout from the pickup photo, truck at the front (left): low long crate,
       tall crate, small LG-style boxes, tall crate at the rear. */
    var y0 = deck.y;
    var start = spec.feetFromFront || 8;
    function crate(from, len, h, wid, mat) {
      var x = cx(deck, from, len);
      addBox(THREE, g, len, h, wid, mat || M.crate, x, y0 + h / 2, 0);
      /* Pallet */
      addBox(THREE, g, len, 0.18, wid, M.wood, x, y0 + 0.09, 0);
      strap(THREE, g, deck, x, h + 0.12, wid / 2, M);
      return x;
    }
    crate(start, 9.5, 5.0, 8.0, M.crate);
    crate(start + 9.7, 4.2, 8.0, 8.0, hex(THREE, '#E8DCC8', 0.02, 0.8));
    crate(start + 14.1, 3.6, 5.4, 7.2, hex(THREE, '#C9B896', 0.02, 0.75));
    crate(start + 17.9, 5.0, 7.8, 8.0, M.crate);
  }

  function buildConduit(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#9AA0A6', 0.45, 0.35);
    var len = spec.length || 10;
    var x = cx(deck, spec.feetFromFront || 12, len);
    var y0 = deck.y;
    /* Bundle of 10 ft tubes on wood blocking */
    addBox(THREE, g, 1.0, 0.3, 3.0, M.wood, x - 3, y0 + 0.15, 0);
    addBox(THREE, g, 1.0, 0.3, 3.0, M.wood, x + 3, y0 + 0.15, 0);
    var rows = 4, cols = 5, r = 0.18;
    for (var row = 0; row < rows; row++) {
      for (var c = 0; c < cols; c++) {
        var z = (c - (cols - 1) / 2) * (r * 2.15);
        var y = y0 + 0.3 + r + row * (r * 1.85);
        addCyl(THREE, g, r, r, len, 12, col, x, y, z, Math.PI / 2, 0);
      }
    }
    var h = 0.3 + rows * r * 2;
    strap(THREE, g, deck, x - 2.5, h, 2.0, M);
    strap(THREE, g, deck, x + 2.5, h, 2.0, M);
  }

  var BUILD = {
    wood_mats: buildWoodMats,
    telehandler: buildTelehandler,
    bucket: buildBucket,
    steel_part: buildSteelPart,
    beams: buildBeams,
    open_top: buildOpenTop,
    container: buildContainer,
    two_containers: buildTwoContainers,
    crates: buildCrates,
    conduit: buildConduit
  };

  function build(THREE, spec, deck) {
    if (!spec || !deck) return null;
    var g = new THREE.Group();
    g.name = 'cargo';
    var M = mats(THREE);
    var fn = BUILD[spec.type];
    if (fn) fn(THREE, g, deck, spec, M);
    return g;
  }

  window.BlackRamCargo = { build: build, types: Object.keys(BUILD) };
})();

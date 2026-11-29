/* Black Ram Logistics: 3D cargo on the Big Tex 25GN deck.
   Shapes and proportions follow the load photos: corrugated containers
   with doors and corner castings, a JCB-style telehandler, stacked
   wood-mat planks, slatted crates, I-beams, and strapped dunnage.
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

  function canvasTex(THREE, w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /* Vertical corrugation for container sides (color + bump). Cheap on mobile. */
  function corrugateMaps(THREE, hexColor) {
    var col = hexColor || '#6E7276';
    var color = canvasTex(THREE, 256, 128, function (g, w, h) {
      g.fillStyle = col; g.fillRect(0, 0, w, h);
      var n = 16, rw = w / n;
      for (var i = 0; i < n; i++) {
        var x = i * rw;
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(x, 0, 3, h);
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(x + rw - 4, 0, 4, h);
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.fillRect(x + 4, 0, rw * 0.35, h);
      }
    });
    var bump = canvasTex(THREE, 256, 128, function (g, w, h) {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      var n = 16, rw = w / n;
      for (var i = 0; i < n; i++) {
        var x = i * rw;
        g.fillStyle = '#d0d0d0'; g.fillRect(x, 0, 5, h);
        g.fillStyle = '#404040'; g.fillRect(x + rw - 4, 0, 4, h);
      }
    });
    color.wrapS = color.wrapT = THREE.RepeatWrapping;
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    return { color: color, bump: bump };
  }

  function corrugateMat(THREE, hexColor, len) {
    var maps = corrugateMaps(THREE, hexColor);
    maps.color.repeat.set(Math.max(1, len / 2.2), 1);
    maps.bump.repeat.set(Math.max(1, len / 2.2), 1);
    var m = new THREE.MeshStandardMaterial({
      map: maps.color,
      bumpMap: maps.bump,
      bumpScale: 0.07,
      metalness: 0.18,
      roughness: 0.52
    });
    return m;
  }

  function woodPlankMat(THREE, tone) {
    var base = tone || '#C4A36A';
    var map = canvasTex(THREE, 256, 64, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 18; i++) {
        g.fillStyle = 'rgba(70,45,20,' + (0.04 + (i % 5) * 0.02) + ')';
        g.fillRect(0, 4 + i * 3, w, 1);
      }
      g.fillStyle = 'rgba(40,25,10,0.25)';
      g.fillRect(0, 0, 2, h);
      g.fillRect(w - 2, 0, 2, h);
    });
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.set(4, 1);
    return new THREE.MeshStandardMaterial({ map: map, metalness: 0.02, roughness: 0.86 });
  }

  function dRing(THREE, g, x, y, z, mats) {
    var t = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 12), mats.steel);
    t.rotation.x = Math.PI / 2;
    t.position.set(x, y, z);
    t.castShadow = true;
    g.add(t);
    return t;
  }

  /* Yellow winch strap over the cargo, down to D-rings on the rub rail. */
  function strap(THREE, g, deck, x, overH, zHalf, mats) {
    var y0 = deck.y;
    var t = 0.045, w = 0.32;
    var zh = zHalf == null ? Math.min((deck.halfW || 4.25) - 0.08, 4.1) : zHalf;
    var drop = 0.3;
    var sideH = overH + drop;
    addBox(THREE, g, t, sideH, w, mats.strap, x, y0 + overH / 2 - drop / 2, zh);
    addBox(THREE, g, t, sideH, w, mats.strap, x, y0 + overH / 2 - drop / 2, -zh);
    addBox(THREE, g, t, w, zh * 2 + 0.32, mats.strap, x, y0 + overH + t / 2, 0);
    dRing(THREE, g, x, y0 - drop + 0.06, zh, mats);
    dRing(THREE, g, x, y0 - drop + 0.06, -zh, mats);
  }

  /* Grade-70 style chain: gold links down the side and over the top. */
  function chainOver(THREE, g, deck, x, overH, zHalf, mats) {
    var y0 = deck.y;
    var zh = zHalf == null ? 4.0 : zHalf;
    var link = 0.22, r = 0.04;
    var drop = 0.28;
    var y = y0 - drop;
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
    dRing(THREE, g, x, y0 - drop + 0.06, zh, mats);
    dRing(THREE, g, x, y0 - drop + 0.06, -zh, mats);
  }

  function mats(THREE) {
    return {
      wood: woodPlankMat(THREE, '#C4A36A'),
      woodDark: woodPlankMat(THREE, '#8B6914'),
      strap: hex(THREE, '#F2C94C', 0.05, 0.45),
      chain: hex(THREE, '#D4A017', 0.7, 0.3),
      tire: hex(THREE, '#1A1A1A', 0.05, 0.7),
      rim: hex(THREE, '#2A2A2E', 0.45, 0.4),
      black: hex(THREE, '#1C1C1C', 0.3, 0.5),
      glass: new THREE.MeshStandardMaterial({ color: 0x89A4B8, metalness: 0.25, roughness: 0.12, transparent: true, opacity: 0.48 }),
      rust: hex(THREE, '#7A6A58', 0.25, 0.65),
      steel: hex(THREE, '#8A9198', 0.55, 0.4),
      tarp: hex(THREE, '#1A1A1A', 0.02, 0.75),
      crate: hex(THREE, '#D2C0A0', 0.02, 0.8),
      casting: hex(THREE, '#1A1A1A', 0.4, 0.45)
    };
  }

  function cx(deck, feetFromFront, length) {
    return deck.d0 - feetFromFront - length / 2;
  }

  function buildWoodMats(THREE, g, deck, spec, M) {
    var len = spec.length || 16, wid = spec.width || 8, layers = spec.layers || 9;
    var th = 0.28, gap = 0.03, plankGap = 0.04;
    var nPlank = 5;
    var plankW = (wid - (nPlank - 1) * plankGap) / nPlank;
    var h = layers * (th + gap);
    var x = cx(deck, spec.feetFromFront || 18, len);
    var y0 = deck.y;
    for (var i = 0; i < layers; i++) {
      var odd = i % 2;
      var y = y0 + th / 2 + i * (th + gap);
      var mat = odd ? M.woodDark : M.wood;
      var z0 = -wid / 2 + plankW / 2;
      for (var p = 0; p < nPlank; p++) {
        var z = z0 + p * (plankW + plankGap);
        var dl = odd ? 0.15 : 0;
        addBox(THREE, g, len - dl, th, plankW - 0.02, mat, x + (odd ? 0.06 : 0), y, z);
      }
    }
    strap(THREE, g, deck, x + len * 0.28, h + 0.08, wid / 2, M);
    strap(THREE, g, deck, x - len * 0.28, h + 0.08, wid / 2, M);
    chainOver(THREE, g, deck, x, h + 0.1, wid / 2 - 0.1, M);
  }

  function buildTelehandler(THREE, g, deck, spec, M) {
    /* JCB-style: black chassis, yellow body, cab with glass, telescopic
       boom toward the rear of the trailer (matches the load photo). */
    var col = hex(THREE, spec.color || '#E8A800', 0.1, 0.42);
    var colDark = hex(THREE, '#C48C00', 0.12, 0.48);
    var len = spec.length || 17;
    var x = cx(deck, spec.feetFromFront || 8, len);
    var y0 = deck.y;
    var tr = 1.62, tw = 1.55;
    /* Chassis */
    addBox(THREE, g, 11.2, 0.7, 6.4, M.black, x + 0.4, y0 + tr + 0.15, 0);
    /* Counterweight / rear body (toward +x / truck) */
    addBox(THREE, g, 3.6, 2.6, 7.0, col, x + 4.6, y0 + tr + 1.7, 0);
    addBox(THREE, g, 1.2, 1.6, 7.0, M.black, x + 6.4, y0 + tr + 1.1, 0);
    /* Mid body / engine bay */
    addBox(THREE, g, 4.4, 2.4, 6.6, col, x + 0.8, y0 + tr + 1.6, 0);
    /* Cab (offset slightly to -z), glass panes */
    var cabX = x + 2.6, cabY = y0 + tr + 3.55, cabZ = -0.7;
    addBox(THREE, g, 3.2, 1.0, 4.2, col, cabX, cabY + 1.15, cabZ); /* roof */
    addBox(THREE, g, 3.0, 0.2, 4.0, M.black, cabX, cabY + 1.7, cabZ);
    addBox(THREE, g, 0.16, 2.4, 4.0, col, cabX - 1.5, cabY, cabZ); /* rear post */
    addBox(THREE, g, 0.16, 2.4, 0.16, M.black, cabX + 1.4, cabY, cabZ + 1.9);
    addBox(THREE, g, 0.16, 2.4, 0.16, M.black, cabX + 1.4, cabY, cabZ - 1.9);
    addBox(THREE, g, 2.6, 2.0, 3.6, M.glass, cabX + 0.1, cabY + 0.1, cabZ);
    addBox(THREE, g, 3.0, 0.7, 4.0, col, cabX, cabY - 1.35, cabZ); /* sill */
    /* Boom: two telescoping sections toward -x (dovetail), slightly raised */
    addBox(THREE, g, 8.4, 0.85, 0.85, colDark, x - 2.4, y0 + 5.15, 0);
    addBox(THREE, g, 6.2, 0.62, 0.62, col, x - 6.4, y0 + 5.05, 0);
    /* Carriage and forks / black attachment */
    addBox(THREE, g, 0.55, 3.2, 3.8, M.black, x - 9.6, y0 + 3.5, 0);
    addBox(THREE, g, 3.4, 0.2, 0.38, M.black, x - 11.2, y0 + 1.15, 1.35);
    addBox(THREE, g, 3.4, 0.2, 0.38, M.black, x - 11.2, y0 + 1.15, -1.35);
    /* Tires + simple rims */
    [[3.8, 3.05], [3.8, -3.05], [-2.6, 3.05], [-2.6, -3.05]].forEach(function (p) {
      addCyl(THREE, g, tr, tr, tw, 18, M.tire, x + p[0], y0 + tr, p[1], 0, Math.PI / 2);
      addCyl(THREE, g, tr * 0.55, tr * 0.55, tw + 0.08, 12, M.rim, x + p[0], y0 + tr, p[1], 0, Math.PI / 2);
    });
    /* Fenders over the rear pair */
    addBox(THREE, g, 2.4, 0.16, 1.8, col, x + 3.8, y0 + tr * 2 + 0.35, 3.05);
    addBox(THREE, g, 2.4, 0.16, 1.8, col, x + 3.8, y0 + tr * 2 + 0.35, -3.05);
    strap(THREE, g, deck, x + 3.6, 6.4, 3.9, M);
    strap(THREE, g, deck, x - 2.2, 6.0, 3.9, M);
    chainOver(THREE, g, deck, x + 0.6, 5.6, 3.8, M);
  }

  function buildBucket(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#6A6E72', 0.28, 0.42);
    var w = spec.width || 5.2, d = spec.depth || 4.2, h = spec.height || 3.6;
    var x = cx(deck, spec.feetFromFront || 10, d);
    var y0 = deck.y;
    /* Curved-ish shell from floor, back, sides, cutting edge, teeth */
    addBox(THREE, g, d, 0.16, w, col, x, y0 + 0.42, 0);
    addBox(THREE, g, 0.2, h, w, col, x - d / 2 + 0.14, y0 + 0.42 + h / 2, 0);
    addBox(THREE, g, d * 0.55, 0.16, w, col, x + d * 0.12, y0 + 0.42 + h * 0.55, 0);
    addBox(THREE, g, d, h * 0.75, 0.16, col, x, y0 + 0.42 + h * 0.35, w / 2 - 0.04);
    addBox(THREE, g, d, h * 0.75, 0.16, col, x, y0 + 0.42 + h * 0.35, -w / 2 + 0.04);
    /* Hang ears / lugs */
    addBox(THREE, g, 0.7, 1.5, 0.2, col, x - d / 2 + 0.45, y0 + h + 0.55, 0.75);
    addBox(THREE, g, 0.7, 1.5, 0.2, col, x - d / 2 + 0.45, y0 + h + 0.55, -0.75);
    addCyl(THREE, g, 0.16, 0.16, 1.7, 10, M.black, x - d / 2 + 0.45, y0 + h + 1.15, 0, 0, Math.PI / 2);
    /* Cutting edge + teeth */
    addBox(THREE, g, 0.28, 0.18, w + 0.1, M.black, x + d / 2 + 0.02, y0 + 0.32, 0);
    var n = 7;
    for (var i = 0; i < n; i++) {
      var z = (i - (n - 1) / 2) * (w / (n - 0.2));
      addBox(THREE, g, 0.85, 0.22, 0.28, M.black, x + d / 2 + 0.28, y0 + 0.28, z);
    }
    strap(THREE, g, deck, x, h + 0.35, w / 2 + 0.1, M);
    chainOver(THREE, g, deck, x + 0.4, h * 0.55, w / 2, M);
  }

  function buildSteelPart(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#5B8FB5', 0.42, 0.35);
    var colDark = hex(THREE, '#3E6A8A', 0.45, 0.38);
    var len = spec.length || 32, wid = spec.width || 1.5, h = spec.height || 1.15;
    var x = cx(deck, spec.feetFromFront || 3, len);
    var y0 = deck.y;
    var blockY = 0.35;
    [-13, -6.5, 0, 6.5, 13].forEach(function (off) {
      addBox(THREE, g, 1.15, blockY, 3.4, M.wood, x + off, y0 + blockY / 2, 0);
    });
    /* Long tubular body with periodic flanges, plus a larger end housing */
    addCyl(THREE, g, h * 0.42, h * 0.42, len - 1.2, 16, col, x - 0.3, y0 + blockY + h * 0.55, 0, Math.PI / 2, 0);
    var nFl = 8;
    for (var i = 0; i < nFl; i++) {
      var fx = x - (len - 2) / 2 + i * ((len - 2) / (nFl - 1));
      addCyl(THREE, g, h * 0.62, h * 0.62, 0.18, 16, colDark, fx, y0 + blockY + h * 0.55, 0, Math.PI / 2, 0);
    }
    addBox(THREE, g, 1.15, h + 0.7, 3.1, col, x + len / 2 - 0.6, y0 + blockY + (h + 0.7) / 2, 0);
    addBox(THREE, g, 0.2, h + 0.9, 3.3, colDark, x + len / 2 - 0.05, y0 + blockY + (h + 0.9) / 2, 0);
    var n = 6;
    for (var s = 0; s < n; s++) {
      var sx = x - len / 2 + 2 + s * ((len - 4) / (n - 1));
      strap(THREE, g, deck, sx, h + blockY + 0.25, 3.5, M);
    }
  }

  function buildBeams(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#7A6A58', 0.32, 0.52);
    var len = spec.length || 36, n = spec.count || 6;
    var x = cx(deck, spec.feetFromFront || 2, len);
    var y0 = deck.y;
    var flange = 0.7, web = 0.12, beamH = 0.9, gap = 0.14;
    /* Wood dunnage */
    [-12, 0, 12].forEach(function (off) {
      addBox(THREE, g, 1.2, 0.18, 4.2, M.wood, x + off, y0 + 0.09, 0);
    });
    for (var i = 0; i < n; i++) {
      var z = (i - (n - 1) / 2) * (flange + gap);
      var y = y0 + 0.18 + beamH / 2;
      addBox(THREE, g, len, web, flange, col, x, y + beamH / 2 - web / 2, z);
      addBox(THREE, g, len, web, flange, col, x, y - beamH / 2 + web / 2, z);
      addBox(THREE, g, len, beamH, web, col, x, y, z);
    }
    var h = beamH + 0.28;
    strap(THREE, g, deck, x - 10, h, 3.8, M);
    strap(THREE, g, deck, x, h, 3.8, M);
    strap(THREE, g, deck, x + 10, h, 3.8, M);
    chainOver(THREE, g, deck, x - 5, h, 3.7, M);
    chainOver(THREE, g, deck, x + 5, h, 3.7, M);
  }

  function cornerCastings(THREE, g, x, y0, len, wid, h, mat) {
    var c = 0.17, inset = 0.02;
    var xs = [x + len / 2 - c / 2 - inset, x - len / 2 + c / 2 + inset];
    var zs = [wid / 2 - c / 2 - inset, -wid / 2 + c / 2 + inset];
    var ys = [y0 + c / 2, y0 + h - c / 2];
    xs.forEach(function (cx0) {
      zs.forEach(function (cz) {
        ys.forEach(function (cy) {
          addBox(THREE, g, c, c, c, mat, cx0, cy, cz);
        });
      });
    });
  }

  function containerDoors(THREE, g, xEnd, y0, wid, h, col, sideSign) {
    /* Two rear doors, vertical lock rods, hinges. sideSign: -1 at the -x end. */
    var wall = 0.1;
    var doorW = wid / 2 - 0.08;
    var zL = doorW / 2 + 0.04, zR = -zL;
    var x = xEnd + sideSign * wall / 2;
    addBox(THREE, g, wall, h - 0.2, doorW, col, x, y0 + h / 2, zL);
    addBox(THREE, g, wall, h - 0.2, doorW, col, x, y0 + h / 2, zR);
    var rod = hex(THREE, '#C4C8CC', 0.7, 0.3);
    var hx = x + sideSign * 0.08;
    [zL + doorW * 0.22, zL - doorW * 0.22, zR + doorW * 0.22, zR - doorW * 0.22].forEach(function (z) {
      addCyl(THREE, g, 0.035, 0.035, h - 0.6, 8, rod, hx, y0 + h / 2, z);
    });
    /* Hinges on the outer edges */
    var hMat = hex(THREE, '#2A2A2E', 0.4, 0.4);
    for (var i = 0; i < 4; i++) {
      var hy = y0 + 1.1 + i * ((h - 2.2) / 3);
      addBox(THREE, g, 0.14, 0.18, 0.22, hMat, x, hy, wid / 2 - 0.08);
      addBox(THREE, g, 0.14, 0.18, 0.22, hMat, x, hy, -wid / 2 + 0.08);
    }
    /* Header and sill */
    addBox(THREE, g, wall + 0.04, 0.22, wid, col, x, y0 + h - 0.14, 0);
    addBox(THREE, g, wall + 0.04, 0.22, wid, col, x, y0 + 0.14, 0);
  }

  function containerBody(THREE, g, x, y0, len, wid, h, colHex, openTop, M) {
    var wall = 0.1;
    var sideMat = corrugateMat(THREE, colHex, len);
    var endMat = hex(THREE, colHex, 0.18, 0.5);
    var floorMat = hex(THREE, '#3A3A3A', 0.15, 0.7);
    addBox(THREE, g, len, wall, wid, floorMat, x, y0 + wall / 2, 0);
    /* Closed front end (+x, toward the truck) */
    addBox(THREE, g, wall, h, wid, endMat, x + len / 2 - wall / 2, y0 + h / 2, 0);
    /* Long sides with corrugation */
    addBox(THREE, g, len, h, wall, sideMat, x, y0 + h / 2, wid / 2 - wall / 2);
    addBox(THREE, g, len, h, wall, sideMat, x, y0 + h / 2, -wid / 2 + wall / 2);
    /* Top rails */
    addBox(THREE, g, len, 0.14, 0.16, endMat, x, y0 + h - 0.05, wid / 2 - 0.04);
    addBox(THREE, g, len, 0.14, 0.16, endMat, x, y0 + h - 0.05, -wid / 2 + 0.04);
    if (!openTop) {
      var roof = hex(THREE, colHex, 0.15, 0.55);
      addBox(THREE, g, len, wall, wid, roof, x, y0 + h - wall / 2, 0);
    } else {
      for (var i = -3; i <= 3; i++) {
        addBox(THREE, g, 0.12, 0.12, wid - 0.2, endMat, x + i * (len / 8), y0 + h, 0);
      }
    }
    /* Doors at the rear (-x) end */
    containerDoors(THREE, g, x - len / 2, y0, wid, h, endMat, -1);
    cornerCastings(THREE, g, x, y0, len, wid, h, M.casting);
  }

  function buildOpenTop(THREE, g, deck, spec, M) {
    var col = spec.color || '#8A4A32';
    var len = spec.length || 20, wid = spec.width || 8, h = spec.height || 8.5;
    var x = cx(deck, spec.feetFromFront || 8, len);
    containerBody(THREE, g, x, deck.y, len, wid, h, col, true, M);
    strap(THREE, g, deck, x - 6, h + 0.1, wid / 2, M);
    strap(THREE, g, deck, x, h + 0.1, wid / 2, M);
    strap(THREE, g, deck, x + 6, h + 0.1, wid / 2, M);
  }

  function buildContainer(THREE, g, deck, spec, M) {
    var col = spec.color || '#6E7276';
    var len = spec.length || 39.2, wid = spec.width || 8, h = spec.height || 8.5;
    var x = cx(deck, spec.feetFromFront == null ? 0.4 : spec.feetFromFront, len);
    containerBody(THREE, g, x, deck.y, len, wid, h, col, false, M);
    /* Plain light panel on the side, no type */
    addBox(THREE, g, 4.2, 2.2, 0.08, hex(THREE, '#F4F4F4', 0.05, 0.5), x + 2, deck.y + 5.4, wid / 2 + 0.08);
    var n = 6;
    for (var i = 0; i < n; i++) {
      strap(THREE, g, deck, x - len / 2 + 3 + i * ((len - 6) / (n - 1)), h + 0.1, wid / 2, M);
    }
  }

  function buildTwoContainers(THREE, g, deck, spec, M) {
    var col = spec.color || '#D4CBB8';
    var len = 20, wid = 8, h = 8.5;
    var xFront = deck.d0 - len / 2 - 0.15;
    var xRear = deck.dv + len / 2 + 0.15;
    containerBody(THREE, g, xFront, deck.y, len, wid, h, col, false, M);
    containerBody(THREE, g, xRear, deck.y, len, wid, h, col, false, M);
    var xs = [xFront - 6, xFront, xFront + 6, xRear - 6, xRear, xRear + 6];
    xs.forEach(function (sx) { strap(THREE, g, deck, sx, h + 0.1, wid / 2, M); });
  }

  function slatCrate(THREE, g, x, y0, len, w, h, mat, M) {
    var post = 0.16, slat = 0.12, gap = 0.1;
    /* Corner posts and rails */
    var xs = [x + len / 2 - post / 2, x - len / 2 + post / 2];
    var zs = [w / 2 - post / 2, -w / 2 + post / 2];
    xs.forEach(function (cx0) {
      zs.forEach(function (cz) {
        addBox(THREE, g, post, h, post, mat, cx0, y0 + h / 2, cz);
      });
    });
    addBox(THREE, g, len, 0.14, w, mat, x, y0 + 0.07, 0); /* floor */
    addBox(THREE, g, len, 0.12, w, mat, x, y0 + h - 0.06, 0); /* lid rail */
    /* Horizontal slats on the long sides, with gaps */
    var n = Math.max(3, Math.floor((h - 0.4) / (slat + gap)));
    for (var i = 0; i < n; i++) {
      var y = y0 + 0.28 + i * (slat + gap);
      addBox(THREE, g, len - 0.08, slat, 0.08, mat, x, y, w / 2 - 0.02);
      addBox(THREE, g, len - 0.08, slat, 0.08, mat, x, y, -w / 2 + 0.02);
      addBox(THREE, g, 0.08, slat, w - 0.08, mat, x + len / 2 - 0.02, y, 0);
      addBox(THREE, g, 0.08, slat, w - 0.08, mat, x - len / 2 + 0.02, y, 0);
    }
  }

  function buildCrates(THREE, g, deck, spec, M) {
    var start = spec.feetFromFront || 8;
    /* Four slatted crates of mixed size, the last ones under a dark tarp */
    function place(from, len, h, wid, mat, tarp) {
      var x = cx(deck, from, len);
      slatCrate(THREE, g, x, deck.y, len, wid, h, mat || M.crate, M);
      if (tarp) {
        addBox(THREE, g, len + 0.15, 0.1, wid + 0.15, M.tarp, x, deck.y + h + 0.04, 0);
        addBox(THREE, g, 0.1, h * 0.55, wid + 0.1, M.tarp, x + len / 2 + 0.02, deck.y + h * 0.7, 0);
      }
      strap(THREE, g, deck, x, h + 0.16, wid / 2, M);
      return x;
    }
    place(start, 9.5, 5.0, 8.0, M.crate, false);
    place(start + 9.7, 4.2, 8.0, 8.0, hex(THREE, '#E8DCC8', 0.02, 0.8), true);
    place(start + 14.1, 3.6, 5.4, 7.2, hex(THREE, '#C9B896', 0.02, 0.75), true);
    place(start + 17.9, 5.0, 7.8, 8.0, M.crate, true);
  }

  function buildConduit(THREE, g, deck, spec, M) {
    var col = hex(THREE, spec.color || '#9AA0A6', 0.5, 0.32);
    var len = spec.length || 10;
    var x = cx(deck, spec.feetFromFront || 12, len);
    var y0 = deck.y;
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
    /* End bands */
    var band = hex(THREE, '#4A4E52', 0.4, 0.4);
    addCyl(THREE, g, 1.05, 1.05, 0.2, 16, band, x - len / 2 + 0.2, y0 + 1.15, 0, Math.PI / 2, 0);
    addCyl(THREE, g, 1.05, 1.05, 0.2, 16, band, x + len / 2 - 0.2, y0 + 1.15, 0, Math.PI / 2, 0);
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

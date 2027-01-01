/* Black Ram Logistics: Our rig 360 spin (v75–v81, tailgate and toolbox v82, top lid v89).
   A low-poly 3D model of our 2026 Ram 3500 dually crew cab (Diamond Black)
   and the Big Tex 25GN-40 gooseneck (40 ft deck incl. 5 ft dovetail, 102 in
   wide, 34 in deck height), built in code with Three.js r170 (vendored at
   vendor/three/three.module.min.js, MIT). The Photo view toggle was removed
   in v150; the loading poster was removed later so Rate Check cannot flash
   the real photo when the tab is shown. "Truck" spins the Ram alone; "Trailer" spins the
   Big Tex 25GN-40D5A-MRBK on its own (unhitched, on its drop-leg jacks).
   - Three.js only loads after first paint (idle) and once the stage is on screen.
   - Slow auto-spin (about 26 s per turn) starts as soon as the 360 is ready
     on the Rig, Truck and Trailer views. After any touch, drag, arrow, zoom
     or pan, auto-spin always resumes about 3 s later, even if the view is
     still zoomed, panned or tilted (zoom and tilt stay as they are).
   - One-finger drag orbits freely (v130: unlimited 360 yaw, tilt from just
     under the truck to straight overhead, polar 5-175 deg) with inertia.
     Pinch zooms; two-finger drag (or right / middle / shift mouse drag) pans.
     Double-tap or double-click resets the view. v130: nothing under the
     stage can take the touch: touch-action none, no
     native image drag, pointer capture, touchmove and gesture events
     cancelled. Mouse wheel / trackpad pinch or the +/- buttons zoom
     1x to 5x. Auto-spin pauses while touching.
   - Arrow pad (v79): left/right rotate, up/down tilt the camera 2-62 deg;
     press and hold keeps moving. Reset puts zoom, pan and tilt back and
     closes an open tailgate or toolbox.
   - Tailgate (Truck and Rig): tap or the 'Tap tailgate' button swings it down
     in 0.6 s and eases the camera to a rear 3/4 of the bed. Once open, the
     same finger controls orbit, tilt, pinch-zoom and pan around the bed
     (auto-spin resumes after idle). The bed has a Mopar spray-in liner
     (sales code XMF), a center gold/brass gooseneck ball with a blue latch
     grip, and a B&W Turnoverball hitch (gold-zinc ball, two folding U-loop chain eyelets, two empty forward cups).
     Tap again or Reset closes it. Double-tap while open resets the bed view.
   - Toolbox (Trailer and Rig): the Big Tex storage box sits under the gooseneck,
     in the gap ahead of the deck, between the uprights. The top is a black
     diamond-plate lid with a latch near the rear edge; it hinges up like a
     chest. Tap or 'Tap toolbox' opens it to show straps, chains, binders and a
     winch bar; the camera eases above the box to look in. Tap again or Reset
     closes it. Taps are raycast and ignored if the pointer dragged.
   - prefers-reduced-motion: no auto-spin and no coasting; openings snap;
     drag still works.
   - Pauses when the stage is off screen or the tab is hidden.
   - v135 Night Edition: the truck is rebuilt as our 2026 Ram 3500 Laramie Night
     Edition Mega Cab DRW (6 ft 4 in box) to buyer's-guide proportions; Diamond
     Black clearcoat paint with flake, gloss-black trim, black 17 in wheels, LED
     lamps with glow, soft shadow. 'Hood' opens it (cowl hinge, gas struts) to a
     Cummins 6.7 HO bay. 'Coupler lock' (Trailer view) slides the S5 box off the
     yellow Demco coupler. Toolbox lid now hinges at the rear edge. Spare tire on
     the neck, flat dovetail with MEGA ramps folded on it. 'Specs' shows tap dots
     with compact spec cards (drags that start on a dot still orbit).
     Static meshes are merged per material (fewer draw calls).
   - v137: opens on the full Rig 360 every time; paint reads true Diamond Black
     (envMapIntensity now actually applied); 17 in black DRW wheels with machined
     eyelets like Claudio's photo (WHEEL_IN / NIGHT_BADGE switches); black RAM door
     badge; toolbox lid stops under the neck rails (no clipping); MEGA hold-downs.
   - v142: S5 Coupler Lock rebuilt to Claudio's photos: 6 x 5 x 8 in gloss-black
     box with rounded welds, open top and slotted latch plate, C-shaped 3.5 in
     boss with stacked hasp tabs, chrome TRIMAX THP XL puck (hidden when the box
     is off), brushed 'S5 Coupler Locks' label, two drain holes. Zinc safety
     chains and hairpin; gloss-yellow Demco coupler. No serials.
   - v143: trailer safety chains are cadmium-plated gold-yellow (iridescent
     sheen). S5 boss and puck face the driver's side (left / -z).
   - v144: larger Rig 360 stage (phone ~70vh, desktop ~80vh min 600px).
     ResizeObserver resizes the renderer and camera. Fullscreen / expand
     button (Fullscreen API with a CSS overlay fallback; Esc or the
     button exits). Default framing still fits the truck + 40 ft trailer.
     Landing gear is raised (feet off the ground) when the trailer is
     hitched in Rig 360, and down (pads on the ground) in Trailer view.
   - v145: tighter stage so a phone can scroll (phone ~48vh max 420px,
     desktop ~60vh max 620px). Single-finger drags scroll the page;
     orbit is two-finger, a tap to arm, or fullscreen. Wheel zooms only
     when the canvas is focused or Ctrl is held. Floor shadows refit
     the light's camera to each view, with a sensible mapSize, bias and
     PCF soft shadows, plus contact blobs under the tires and down jack
     pads. Toolbox / part buttons move the camera to the part and keep
     it there (no auto-return, no auto-spin); Reset view animates back
     to the default framing.
   - v149: on-screen and keyboard arrows move the CAMERA, not the rig.
     Left/right orbit around the current target (azimuth); up/down tilt
     (polar, clamped so the camera stays above the ground). Each step
     eases smoothly. The model stays fixed, so shadows and part-focus
     targets stay lined up. Around a focused part the arrows orbit that
     part. Reset view still returns to the default framing.
   - v150: Photo view is gone (Rig 360 is the default; a leftover
     "photo" preference falls back to it). iOS Safari / home-screen PWA
     shadows: skipWaiting + clients.claim and one reload on a new SW;
     no low-power WebGL path; BasicShadowMap on iOS (PCFSoft on desktop);
     every mesh casts and receives; the ground receives; contact blobs
     use depthWrite off, renderOrder and polygonOffset.
   - v153: part buttons (Toolbox, Hood, Tailgate, Coupler lock) are a
     pure open/close toggle from the current lid angle; the camera is
     framed on first open only and stays put on later taps. A height pad
     (and PageUp/PageDown or Shift+Up/Down) pedestals the camera and
     look-at together, clamped above the floor. Gold chain eyelets are
     full closed rings. Truck, trailer and spare tires show a visible
     tread pattern on the crown.
   - v156: Mopar spray-in bedliner (XMF) in dark charcoal with a fine
     orange-peel grain, coating the floor ribs, walls, over-rails and
     the inner tailgate. B&W Turnoverball hitch: gold-zinc ball with a
     folded flat U-handle and blue B&W grip, two solid folding U-loop
     chain eyelets, two empty forward tie-down cups, 2x5 waffle wall.
     gooseneck is lengthened and angled so the neck clears the tailgate
     with a visible gap (coupler stays on the bed ball). Trailer detail
     is tightened to Claudio's 25GN: solid neck, BigTex / 25GN HD
     decals, DOT tape, square-foot jacks, wood deck, MEGA ramps, 48 in
     spread axles and oil-bath hubs. No serials or plates.
   - v159: Gooseneck side plates are solid black steel, with the
     triangular web cutouts removed to match Claudio's 25GN photos.
     The 360 arrow, height and zoom pads are DualSense-style sticks
     (orbit; height) with shoulder zoom and a face-button cluster
     (reset, fullscreen), no brand marks.
   - v161: 360 sticks shrink to 64px wells in the bottom corners with
     small shoulder zoom pills, at rest opacity 0.75. The face-button
     diamond is gone; Reset view and fullscreen return to a small
     top-left pill and icon so the rig stays fully visible at 390.
   - v162: The deck-level toolbox under the gooseneck has a solid
     steel cap (it does not lift into the neck). Access is a small
     side door on each long face, paddle latch toward the deck,
     hinged at the front, swinging out to show the dark interior.
   - v166: Trailer-tow mirrors get GT4 lights (outboard amber running
     / turn strip, under-mirror puddle, forward utility and rear
     guidance lamps, blind-spot icon in the glass). Mega Cab rear
     doors open on tap (~0.6 s, hinged at the B-pillar) to show a
     generic rear-seat sleeper (platform, mattress, pillow, blanket)
     and a dome light. Rear dually fenders flare outward over the
     duals (shape winding / normals fixed; bed wells stay inside the
     bed). The 360 right stick orbits the camera around a static
     rig (yaw + pitch, clamped above the ground); the left stick
     pans; zoom pills stay. Auto-spin and drag move the camera, not
     the turntable. The gooseneck toolbox lid opens like a chest,
     hinged on the deck-side long edge (~70 deg, notched for the
     neck spine so it does not clip the frame), with the interior
     light on when open.
   - v167: Opening the Mega Cab rear doors eases the camera out to a
     side 3/4 that frames both open doors, the whole cab, and the
     mattress on a 390 px phone. Zoom can go out to 0.5× (farther
     than the default fit) so the whole rig can sit in frame. The
     rear seats are folded down — seatbacks flat on the cushions —
     and the mattress sits flush on that stack, higher, below the
     window line.
   - v168: The 360 left stick orbits the camera around a static
     rig (yaw + pitch, clamped above the ground); the right stick
     pans / moves the view. Zoom pills stay. Auto-spin and drag
     still move the camera, not the turntable.
   - v169: The default 360 camera is fitted from the rig's bounding
     box and the camera FOV, sized to the actual stage aspect (390 px
     phone and desktop), with small margins; it recomputes on resize
     or orientation change, and Reset view returns to that fit. The
     Mega Cab mattress runs the full length from behind the front
     seatbacks to the rear cab wall and the full width between the
     doors, still on the folded rear seats. Front Laramie buckets
     have headrests, a center console, and a steering wheel. B&W
     safety-chain U-loops are smooth round tubes. The amber mirror
     marker sits on the top of the housing cap. Truck and trailer
     mud flaps are thin flat black rubber with rounded corners;
     the truck flaps carry a Mark Dodge wordmark.
   v185: orbit controls match a standard product viewer (OrbitControls /
     model-viewer). One-finger drag orbits around the rig center so the
     model follows the finger (drag left = surface moves left). Pinch
     zooms (min 0.5x, max 5x). Two-finger drag pans, with limits. Wheel
     zooms when the pointer is over the canvas. Damping / inertia on
     release. Polar angle is clamped so the camera stays above the
     ground and cannot flip. Double-tap or Reset view returns to the
     default fit. The canvas does not steal page scroll except while
     you are interacting on it. Same feel on Rate Check and the Load
     Gallery 3D viewer. BlackRamApp.mountRig360(el, { cargo, subject })
     opens a standalone viewer (lazy, dispose on close).
   v187: Cab doors (front and rear Mega Cab) swing out to 63 deg, in
     the range of a real Ram 3500, with the same 0.6 s ease. Front
     doors are hinged at the A-pillar; rear doors stay hinged at the
     B-pillar. The Doors button and a tap on any cab door open all four.
     BigTex wordmarks sit on both gooseneck side plates (plus a smaller
     one on the nose) and the 25GN HD badge at the drop, placed just
     outside the plate so they read clearly. Stake pockets along both
     deck rails are open rectangular frames with a dark cavity, like
     the row of holes on Claudio's 25GN. Load Gallery sheets stack the
     photo full-width over a tall 3D stage; cargo models are tighter
     to the load photos (corrugated containers with doors and corner
     castings, a JCB-style telehandler, slatted crates, stacked planks).
   v188: Mega Cab interior is a full Laramie cabin: front buckets and a
     60/40 rear bench sized to fill the door openings, with headrests
     in the glass, quilted black leather, contrast stitch, an embossed
     Laramie script, a Level 2 dash with a 14.4 in screen, a long
     console, door panels, belts, and a Cabin light toggle. The 6 ft 4 in
     box is 76.3 in on the floor (overall length about 248 in, wheelbase
     160.4 in), with a taller DRW wheel-well gap. The gooseneck ball
     stays just ahead of the rear axle. The gooseneck toolbox sits
     between the neck rails and its lid opens under the neck, not out
     past the bed. A factory bed plug panel sits high on the inside
     of the driver-side rear bed wall, just forward of the tailgate
     under the rail: a black rectangular plate with 4 screws, a
     recessed bezel holding a large round Mopar 7-pin and a smaller
     gooseneck / 5th-wheel socket (each with a spring-loaded flip
     cap), a separate 115VAC MAX 400W CARGO cover to the right, and
     a vertical tie-down cleat just to the left. The red/black
     harness plugs into the 7-pin, drapes to the floor, and runs
     forward to the gooseneck. The breakaway and safety chains hook
     to the bed loops. Truck tires are Nexen LT235/80R17 all-season
     with a multi-rib tread and embossed sidewall lettering, on
     glossy black steel dually wheels (black center cap and lug
     nuts); fronts use the same tire with the DRW hub extension.
     The 360 left stick's yaw is inverted so pushing right turns
     the view the opposite way; pitch, the right stick, and
     touch-drag are unchanged. A Rear: Seats | Bed toggle next to
     Cabin light switches the Mega Cab rear between the Laramie
     60/40 bench (default) and a regular mattress (about 9 in
     thick, fitted sheet, rounded edges and a simple seam, with a
     pillow and a folded blanket) that fills the Mega Cab rear and
     stays inside the cab with the doors open. The choice is
     remembered. A Save picture button frames the rig and cargo
     in a centered 3/4 (or the current angle if it already looks
     good), hides the on-screen controls, and saves a lossless
     opaque PNG on a dark purple lot backdrop so it shares cleanly
     on iPhone. That PNG is a new high-resolution render of the
     model (long side up to 8192 px, with a 300 dpi tag), not a
     scaled-up copy of the on-screen view. The live view keeps
     its pixel-ratio cap. The body is Diamond Black crystal-pearl clearcoat
     with studio reflections, chrome and gloss-black trim, and
     tinted reflective glass. A tighter contact shadow and a
     slightly stronger under-body AO plant the rig on the lot.
     The Ram HD fascia has a bolder grille surround, a clearer
     C-shaped LED DRL, and wraparound taillight signatures.
     Cab doors have visible panel gaps and body-color Night Edition
     strap handles; hood, tailgate, and the cab-to-bed joint get
     matching shut lines. Trailer-tow mirrors have a door sail,
     dual tubular arms, a cap-and-chin housing, a convex spotter,
     and the same GT4 marker, puddle, and utility lights.
     Dually fender flares carry proud amber (front) and red (rear)
     LED clearance lamps with bezels, visible from the side and ends.
     The Big Tex deck has clearer plank seams, a row of recessed
     D-rings, slightly deeper stake-pocket cavities, and jeweled
     side and rear marker lights.
   Units in the model are feet. x = length (truck front +x), y = up, z = width. */
(function () {
  'use strict';
  // iPhone / iPad Safari (including a home-screen PWA) and WebKit mobile.
  // Playwright's iPhone 13 emulation also matches.
  function isIosSafari() {
    try {
      var ua = navigator.userAgent || '';
      var plat = navigator.platform || '';
      if (/iP(hone|od|ad)/.test(ua) || /iP(hone|od|ad)/.test(plat)) return true;
      if (plat === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1) return true;
      if (/WebKit/i.test(ua) && /Mobile/i.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Chromium|Android/i.test(ua)) return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  var TURN_SECONDS = 26;
  var IDLE_RESUME_MS = 3000;
  var MODE_KEY = 'blackram_rig_view';
  var THREE_URL = './vendor/three/three.module.min.js';

  var stage, canvasWrap, canvas, toggle, hint;
  var mode = '360';
  var subject = 'rig'; // 'rig' (hitched), 'truck' (Ram alone), or 'trailer' (Big Tex alone)
  var reduceMotion = false;
  var onScreen = true;
  var started = false;
  var failed = false;
  var view = null; // set once the 3D scene is ready
  var liveViews = []; // v336: at most one WebGL context on iPhone

  function $(sel, root) { return (root || document).querySelector(sel); }

  function setMode(next, save, subj) {
    // v150: Photo view is gone. A leftover preference, deep link or
    // caller asking for "photo" always falls back to Rig 360.
    mode = '360';
    if (next === 'photo') subject = 'rig';
    if (subj === 'rig' || subj === 'truck' || subj === 'trailer') subject = subj;
    if (!stage) return;
    stage.setAttribute('data-view', mode);
    stage.setAttribute('data-subject', subject);
    var btns = toggle ? toggle.querySelectorAll('button') : [];
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-subject') === subject;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (save) { try { localStorage.setItem(MODE_KEY, subject === 'rig' ? '360' : subject); } catch (e) { /* ignore */ } }
    if (view) view.setSubject(subject);
    maybeStart();
    if (view) view.update();
  }

  function buildUi() {
    stage = document.querySelector('header.top .rig-figure .rig-stage') || $('header.top .rig-stage');
    if (!stage || stage.getAttribute('data-r360')) return false;
    stage.setAttribute('data-r360', '1');
    Array.prototype.forEach.call(stage.querySelectorAll('img'), function (im) { im.setAttribute('draggable', 'false'); });
    stage.setAttribute('draggable', 'false');
    try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduceMotion = false; }

    canvasWrap = document.createElement('div');
    canvasWrap.className = 'r360-wrap';
    canvasWrap.setAttribute('aria-hidden', 'true');
    canvas = document.createElement('canvas');
    canvas.className = 'r360-canvas';
    canvasWrap.appendChild(canvas);
    stage.appendChild(canvasWrap);

    toggle = document.createElement('div');
    toggle.className = 'r360-toggle';
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', 'Rig view');
    toggle.innerHTML = '<button type="button" data-view="360" data-subject="rig" aria-pressed="true" aria-label="Truck and trailer 360">Rig 360</button>' +
      '<button type="button" data-view="360" data-subject="truck" aria-pressed="false" aria-label="Ram 3500 truck 360">Truck</button>' +
      '<button type="button" data-view="360" data-subject="trailer" aria-pressed="false" aria-label="Big Tex trailer 360">Trailer</button>';
    stage.appendChild(toggle);
    toggle.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-view]');
      if (b) setMode(b.getAttribute('data-view'), true, b.getAttribute('data-subject'));
    });

    hint = document.createElement('div');
    hint.className = 'r360-hint';
    hint.textContent = 'Drag to orbit · pinch to zoom · two fingers to move';
    stage.appendChild(hint);

    var saved = null;
    try { saved = localStorage.getItem(MODE_KEY); } catch (e) { saved = null; }
    // The view always opens on the full Rig 360 (truck + trailer); the saved choice is not restored.
    // v150: a leftover "photo" preference is rewritten so nothing can land on Photo.
    if (saved === 'photo') {
      try { localStorage.setItem(MODE_KEY, '360'); } catch (e) { /* ignore */ }
    }
    setMode('360', false, 'rig');

    if (typeof IntersectionObserver === 'function') {
      new IntersectionObserver(function (entries) {
        onScreen = !!(entries[0] && entries[0].isIntersecting);
        if (onScreen) maybeStart();
        if (view) view.update();
      }, { rootMargin: '120px 0px' }).observe(stage);
    }
    document.addEventListener('visibilitychange', function () { if (view) view.update(); });
    function kickView() {
      maybeStart();
      if (view) { view.resize(); view.update(); }
    }
    document.addEventListener('blackram:tab', function (e) {
      var tab = (e && e.detail && e.detail.tab) || '';
      // v336: leave at most one WebGL context. Our Rig remounts when opened again.
      if (tab && tab !== 'rig') {
        dropRig360();
        return;
      }
      // header.top is display:none off Rate Check; WebKit clears the canvas
      // when it is hidden. Redraw as soon as the tab is shown, then once
      // more after layout, so the 3D view is back without a photo flash.
      kickView();
      requestAnimationFrame(function () {
        kickView();
        setTimeout(kickView, 30);
      });
    });
    return true;
  }

  function webglOk() {
    try {
      var c = document.createElement('canvas');
      if (c.getContext('webgl2')) return true;
      return !!document.createElement('canvas').getContext('webgl');
    } catch (e) { return false; }
  }

  function maybeStart() {
    if (started || failed || mode !== '360' || !onScreen || !stage) return;
    if (document.documentElement.getAttribute('data-tab') && document.documentElement.getAttribute('data-tab') !== 'check') return;
    if (!webglOk()) { fail(); return; }
    started = true;
    var go = function () {
      import(THREE_URL).then(function (THREE) {
        dropRig360();
        if (!canvas || !canvas.isConnected) {
          canvas = document.createElement('canvas');
          canvas.className = 'r360-canvas';
          if (canvasWrap) canvasWrap.appendChild(canvas);
        }
        view = createView(THREE);
        view.setSubject(subject);
        view.update();
      }).catch(function (err) {
        try { console.warn('rig360', String(err && err.stack || err)); } catch (e) { /* ignore */ }
        fail();
      });
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 1500 });
    else setTimeout(go, 300);
  }

  function fail() {
    failed = true;
    if (stage) stage.setAttribute('data-r360-failed', '1');
    // Keep the studio placeholder visible; do not switch to a Photo "view".
  }

  /* ------------------------------------------------------------------ */
  function headerWrap() { return canvasWrap; }
  function createView(THREE, opts) {
    opts = opts || {};
    var stg = opts.stage || stage;
    var cvs = opts.canvas || canvas;
    var standalone = !!opts.standalone;
    // v274: a standalone viewer (Delivered loads) sizes and fits to its own
    // wrap, not the header rig stage, so the gallery render is full-res.
    var canvasWrap = (standalone && cvs && cvs.parentNode) ? cvs.parentNode : headerWrap();
    var ac = new AbortController();
    var subject = opts.subject || 'rig';
    var mode = '360';
    try { if (!reduceMotion) reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
    var appleShadows = isIosSafari();
    // v150: "low-power" on iOS Safari often picks a GPU path that drops
    // shadow maps. Use high-performance there; default everywhere else.
    var renderer = new THREE.WebGLRenderer({
      canvas: cvs, antialias: true, alpha: !window.__RENDER_CHECK,
      preserveDrawingBuffer: !!window.__RENDER_CHECK,
      powerPreference: appleShadows ? 'high-performance' : 'default'
    });
    renderer.setClearColor(window.__RENDER_CHECK ? 0x1A1228 : 0x000000, window.__RENDER_CHECK ? 1 : 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    // v135: soft shadow under the rig from one overhead light that turns with
    // the turntable, so the shadow map only re-renders when a part moves.
    // v150: iOS / WebKit has no VSM and PCFSoft can be a no-op, so use Basic
    // there. Keep autoUpdate on so a missed needsUpdate cannot blank shadows.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = appleShadows ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = !!appleShadows;
    renderer.shadowMap.needsUpdate = true;
    var prCap = 2; // pixel-ratio cap; lowered once if frames run slow
    var ftEma = 16.7, ftSlow = 0;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(24, 2, 1, 400);

    // Soft studio reflections (like RoomEnvironment, built inline).
    var pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studioEnv(THREE), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xdcd6ff, 0x2a2436, 0.9));
    var fill = new THREE.DirectionalLight(0xffffff, 0.7);
    fill.position.set(0, 12, 60);
    scene.add(fill);
    var key = new THREE.DirectionalLight(0xffffff, 1.72);
    key.position.set(45, 22, 35);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xb9a6ff, 0.9);
    rim.position.set(-40, 25, -50);
    scene.add(rim);
    // v130: light from below, faded in as the camera drops under the truck
    var underLight = new THREE.DirectionalLight(0xdcd6ff, 0);
    underLight.position.set(6, -40, 14);
    scene.add(underLight);

    var turntable = new THREE.Group();
    scene.add(turntable);
    var rig = buildRig(THREE);
    turntable.add(rig.group);
    var lt = buildIntlLt(THREE);
    rig.lt = lt.tractor;
    rig.ltVan = lt.van;
    rig.ltGroup = lt.group;
    rig.ltOffset = lt.offset;
    rig.ltVanOffset = lt.vanOffset;
    turntable.add(lt.group);
    // v137: three r163+ only applies material.envMapIntensity to material.envMap, so
    // give the tuned materials (paint, gloss trim, glass) the studio map explicitly.
    function bindEnv(root) {
      root.traverse(function (o) {
        if (!o.isMesh) return;
        [].concat(o.material).forEach(function (m) {
          if (m && m.envMapIntensity !== undefined && !m.envMap) { m.envMap = scene.environment; m.needsUpdate = true; }
        });
      });
    }
    bindEnv(rig.group);
    bindEnv(lt.group);
    var shadowLight = new THREE.DirectionalLight(0xffffff, 0.42);
    shadowLight.position.set(8, 42, 10);
    shadowLight.target.position.set(0, 0, 0);
    shadowLight.castShadow = true;
    shadowLight.shadow.mapSize.set(2048, 2048);
    shadowLight.shadow.camera.left = -40; shadowLight.shadow.camera.right = 40;
    shadowLight.shadow.camera.top = 12; shadowLight.shadow.camera.bottom = -12;
    shadowLight.shadow.camera.near = 10; shadowLight.shadow.camera.far = 90;
    shadowLight.shadow.radius = 4.5;
    shadowLight.shadow.bias = -0.0003;
    shadowLight.shadow.normalBias = 0.04;
    turntable.add(shadowLight, shadowLight.target);
    var studioOn = !!opts.studio && !window.__RENDER_CHECK;
    var studioLookY = 4.6;
    var studioCorners = [];
    var studioMirror = null;
    if (studioOn) {
      var disc = new THREE.Mesh(
        new THREE.CircleGeometry(52, 80),
        new THREE.MeshPhysicalMaterial({
          color: 0x07070b, metalness: 0.04, roughness: 0.86, clearcoat: 0.04, clearcoatRoughness: 0.8,
          envMap: scene.environment, envMapIntensity: 0.04, transparent: true, opacity: 0.98
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.002;
      disc.receiveShadow = true;
      scene.add(disc);
      var poolCanvas = document.createElement('canvas');
      poolCanvas.width = 256; poolCanvas.height = 256;
      var poolCtx = poolCanvas.getContext('2d');
      var poolGrad = poolCtx.createRadialGradient(128, 128, 6, 128, 128, 126);
      poolGrad.addColorStop(0, 'rgba(255,255,255,0.045)');
      poolGrad.addColorStop(0.42, 'rgba(214,206,255,0.018)');
      poolGrad.addColorStop(0.75, 'rgba(180,170,220,0.006)');
      poolGrad.addColorStop(1, 'rgba(0,0,0,0)');
      poolCtx.fillStyle = poolGrad;
      poolCtx.fillRect(0, 0, 256, 256);
      var pool = new THREE.Mesh(
        new THREE.CircleGeometry(22, 56),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(poolCanvas), transparent: true, depthWrite: false, opacity: 0.7 })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.012;
      scene.add(pool);
      studioMirror = new THREE.Group();
      studioMirror.scale.y = -1;
      studioMirror.visible = !appleShadows;
      scene.add(studioMirror);
      key.intensity = 1.28;
      rim.intensity = 0.82;
      fill.intensity = 0.48;
      renderer.toneMappingExposure = 1.02;
    }
    var catcher = new THREE.Mesh(new THREE.PlaneGeometry(110, 36), new THREE.ShadowMaterial({
      opacity: appleShadows ? 0.64 : 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2
    }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = 0.008;
    catcher.receiveShadow = true;
    catcher.renderOrder = 0;
    turntable.add(catcher);
    function isSmallShadowMap() {
      return appleShadows || window.innerWidth < 768 || (Math.min(window.innerWidth, window.innerHeight) <= 500);
    }
    function fitShadowCam() {
      var t = subject === 'trailer', k = subject === 'truck';
      var halfL = subject === 'lt-trailer' ? 42 : subject === 'lt' ? 16 : t ? 30 : k ? 16 : 40;
      var halfW = 11;
      var cam = shadowLight.shadow.camera;
      cam.left = -halfL; cam.right = halfL;
      cam.top = halfW; cam.bottom = -halfW;
      cam.near = 10; cam.far = 90;
      cam.updateProjectionMatrix();
      var cap = (renderer.capabilities && renderer.capabilities.maxTextureSize) || 2048;
      var webgl2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
      var map = 2048;
      if (appleShadows || !webgl2 || isSmallShadowMap()) map = 1024;
      if (appleShadows && !webgl2) map = 512;
      map = Math.max(256, Math.min(map, cap));
      var sh = shadowLight.shadow;
      shadowLight.castShadow = true;
      renderer.shadowMap.enabled = true;
      if (sh.mapSize.x !== map || sh.mapSize.y !== map) {
        sh.mapSize.set(map, map);
        if (sh.map) { sh.map.dispose(); sh.map = null; }
      }
      sh.bias = appleShadows ? -0.0008 : -0.0003;
      sh.normalBias = appleShadows ? 0.06 : 0.04;
      sh.radius = (appleShadows || isSmallShadowMap()) ? 3 : 4.5;
      renderer.shadowMap.needsUpdate = true;
    }
    var floor = buildFloor(THREE);
    floor.receiveShadow = true;
    if (appleShadows && floor.material) {
      // MeshBasicMaterial cannot receive a shadow map. On iOS, ShadowMaterial
      // is also unreliable, so light the decorative floor with Lambert.
      floor.material = new THREE.MeshLambertMaterial({
        map: floor.material.map,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
      });
    }
    if (studioOn) floor.visible = false;
    scene.add(floor);
    cvs.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); });
    cvs.addEventListener('webglcontextrestored', function () {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = appleShadows ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = !!appleShadows;
      renderer.shadowMap.needsUpdate = true;
      if (shadowLight.shadow.map) { shadowLight.shadow.map.dispose(); shadowLight.shadow.map = null; }
      w = 0;
      update();
    });
    window.addEventListener('pageshow', function () {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.needsUpdate = true;
      update();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.needsUpdate = true;
      update();
    });

    var angle = -0.62; // 3/4 front, passenger side, like the photo
    var velocity = 0;  // rad/s from a flick
    var autoSpeed = (Math.PI * 2) / TURN_SECONDS;
    var lastInput = -1e9;
    var dragging = false;
    var lastX = 0, lastY = 0, lastT = 0;
    var elevVel = 0;
    var raf = 0, lastFrame = 0;
    var saveLock = false; // holds the live loop while a still is rendered
    var shown = false;
    var w = 0, h = 0;

    // Zoom: 1 = default fit, ZOOM_MIN = pulled back so the whole rig fits,
    // up to ZOOM_MAX. Pan is in world feet along the camera's right/up axes,
    // so zooming stays under the fingers.
    var ZOOM_MIN = 0.5, ZOOM_MAX = 5;
    var zoom = 1, panX = 0, panY = 0, baseDist = 80, halfLen = 33.5;
    var cargoFit = null; // delivered-load framing; resize keeps the rig in frame
    var ELEV0 = THREE.MathUtils.degToRad(opts.studio && !window.__RENDER_CHECK ? 9 : 11);
    var ELEV_MIN = THREE.MathUtils.degToRad(6), ELEV_MAX = THREE.MathUtils.degToRad(85);
    var ELEV = ELEV0;
    var camAz = 0; // camera azimuth around the look-at; the rig itself stays put
    var pedY = 0;  // v153: world-up pedestal (ft); camera and look-at rise together
    var PED_STEP = 1.5, PED_RATE = 5, PED_MIN = -4, PED_MAX = 14, PED_FLOOR = 0.8;
    var upAxis = new THREE.Vector3(0, Math.cos(ELEV), -Math.sin(ELEV));
    var arrowAnim = null;
    var held = null; // arrow button being held: { da, de, dp }
    // After a tailgate / toolbox opens, the camera orbits the part in world space.
    var iYaw = 0, iElev = 0, iDist = 18, iPanX = 0, iPanY = 0, iVelY = 0, iVelE = 0;
    var iLook = new THREE.Vector3();
    var I_ELEV_MIN = THREE.MathUtils.degToRad(6), I_ELEV_MAX = THREE.MathUtils.degToRad(85);

    function cameraRigPose(elev, az, z, px, py) {
      elev = Math.max(ELEV_MIN, Math.min(ELEV_MAX, elev));
      var d = baseDist / z * (1 + 0.3 * Math.sin(elev) * Math.sin(elev));
      var se = Math.sin(elev), ce = Math.cos(elev);
      var sa = Math.sin(az), ca = Math.cos(az);
      var ux = -sa * se, uy = ce, uz = -ca * se;
      var tx = px * ca + ux * py, ty = (studioOn ? studioLookY : 4.6) + uy * py, tz = px * (-sa) + uz * py;
      var oy = -2.2 + se * d, oz = ce * d;
      return {
        look: new THREE.Vector3(tx, ty, tz),
        cam: new THREE.Vector3(tx + sa * oz, ty + oy, tz + ca * oz),
        up: new THREE.Vector3(ux, uy, uz),
        d: d
      };
    }
    function applyCamera() {
      ELEV = Math.max(ELEV_MIN, Math.min(ELEV_MAX, ELEV));
      var maxX = halfLen + 2, maxY = 14;
      panX = Math.max(-maxX, Math.min(maxX, panX));
      panY = Math.max(-maxY, Math.min(maxY, panY));
      var pose = cameraRigPose(ELEV, camAz, zoom, panX, panY);
      upAxis.copy(pose.up);
      var below = Math.max(0, Math.min(1, (0.09 - Math.sin(ELEV)) / 0.6));
      underLight.intensity = 5 * below * below;
      pedY = clampPedestal(pedY);
      camera.position.copy(pose.cam);
      camera.position.y += pedY;
      _look.copy(pose.look); _look.y += pedY;
      camera.lookAt(_look);
      camera.updateProjectionMatrix();
      stg.toggleAttribute('data-r360-zoomed', zoom > 1.02);
      stg.toggleAttribute('data-r360-adjusted', zoom > 1.02 || zoom < 0.98 || Math.abs(ELEV - ELEV0) > 0.01 || Math.abs(camAz) > 0.01 || Math.abs(panX) > 0.05 || Math.abs(panY) > 0.05 || Math.abs(pedY) > 0.05 || !!inspectKind);
    }

    function feetPerPx() {
      return 2 * (baseDist / zoom) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, h);
    }

    // Zoom to z, keeping the stg point (clientX, clientY) fixed on screen.
    function clampZoom(z) {
      return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
    }
    function zoomAt(z, cx, cy) {
      z = clampZoom(z);
      if (cx != null) {
        var r = canvasWrap.getBoundingClientRect();
        var sx = cx - (r.left + r.width / 2), sy = (r.top + r.height / 2) - cy;
        var before = feetPerPx();
        var after = 2 * (baseDist / z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, h);
        panX += sx * (before - after);
        panY += sy * (before - after);
      }
      zoom = z;
      lastInput = performance.now();
      if (inspectOrbiting()) applyInspectOrbit(); else applyCamera();
      render();
      update();
    }

    function resetZoom() { resetView(false); }
    function resetView(animate) {
      if (typeof setOrbitArmed === 'function') setOrbitArmed(false);
      camHold = null;
      velocity = 0; elevVel = 0; iVelY = 0; iVelE = 0;
      var toAng = -0.62;
      cargoFit = null;
      if (!animate || reduceMotion) {
        anim = null;
        inspectKind = null;
        inspectOpen = 0;
        applyPartPose(0);
        angle = toAng;
        camAz = 0;
        zoom = 1; panX = 0; panY = 0; ELEV = ELEV0; pedY = 0;
        inspectFramed = false;
        arrowAnim = null;
        lastInput = performance.now();
        setInspectAttr();
        if (typeof updatePartButtons === 'function') updatePartButtons();
        applyCamera(); render(); update();
        renderer.shadowMap.needsUpdate = true;
        return;
      }
      var fromLook;
      if (inspectKind) {
        fromLook = inspectOrbiting() ? currentInspectLook() : inspectPose(inspectKind, angle).look;
      } else {
        fromLook = currentLookAt();
      }
      anim = {
        kind: 'resetView',
        start: performance.now(), dur: 600,
        from: inspectOpen, to: 0,
        fromCam: camera.position.clone(),
        fromLook: fromLook,
        fromAng: angle, toAng: toAng, fromAz: camAz,
        fromZoom: zoom, fromPanX: panX, fromPanY: panY, fromElev: ELEV,
        fromPed: pedY, fromOpen: inspectOpen,
        opening: false
      };
      lastInput = 1e15;
      setInspectAttr();
      update();
    }

    // Tailgate / toolbox inspect: open the part, ease the camera, pause auto-spin.
    var inspectKind = null; // 'tailgate' | 'toolbox' | 'hood' | 'lock' | 'doors' | null
    var cabinWanted = false; // Cabin light toggle; also on when the doors are open
    var REAR_KEY = 'blackram_rig_rear';
    var rearMode = 'seats';
    try { if (localStorage.getItem(REAR_KEY) === 'bed') rearMode = 'bed'; } catch (e) { /* ignore */ }
    function applyRearMode() {
      var bed = rearMode === 'bed';
      // Cushions stay. Upright backs hide. The folded backs and the
      // mattress show together, so the bed rests on the seats.
      if (rig.rearSeats) rig.rearSeats.visible = true;
      if (rig.rearBacks) rig.rearBacks.visible = !bed;
      if (rig.rearFold) rig.rearFold.visible = bed;
      if (rig.rearBed) rig.rearBed.visible = bed;
    }
    function setRearMode(mode, save) {
      rearMode = mode === 'bed' ? 'bed' : 'seats';
      applyRearMode();
      if (save) { try { localStorage.setItem(REAR_KEY, rearMode); } catch (e) { /* ignore */ } }
      if (typeof updatePartButtons === 'function') updatePartButtons();
      if (shown) render();
    }
    applyRearMode();
    var inspectFramed = false; // camera already framed on this part; later taps only toggle the part
    var TB_OPEN = Math.PI * 48 / 180; // chest lid, 48 deg, stays under the gooseneck
    var DOOR_OPEN = Math.PI * 63 / 180; // Ram 3500 cab door swing (~63 deg) out
    var inspectOpen = 0;    // 0 closed .. 1 open (eased)
    var anim = null;
    var camHold = null; // frame a part from the front without opening it
    var raycaster = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    var _look = new THREE.Vector3();
    var _cam = new THREE.Vector3();
    var _lookA = new THREE.Vector3();
    var _camA = new THREE.Vector3();
    var _lookB = new THREE.Vector3();
    var _camB = new THREE.Vector3();

    function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function wrapDelta(from, to) {
      var d = to - from;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }
    function worldAt(lx, ly, lz, ang) {
      var px = lx + rig.group.position.x, pz = lz;
      var c = Math.cos(ang), s = Math.sin(ang);
      return new THREE.Vector3(px * c + pz * s, ly, -px * s + pz * c);
    }
    function currentLookAt() {
      var look = cameraRigPose(ELEV, camAz, zoom, panX, panY).look;
      look.y += pedY;
      return look;
    }
    function currentCamPos() {
      var cam = cameraRigPose(ELEV, camAz, zoom, panX, panY).cam;
      cam.y += pedY;
      return cam;
    }
    function clampPedestal(p) {
      p = Math.max(PED_MIN, Math.min(PED_MAX, p));
      var pose = cameraRigPose(ELEV, camAz, zoom, panX, panY);
      var minP = Math.max(PED_FLOOR - pose.cam.y, 0.3 - pose.look.y);
      if (p < minP) p = minP;
      return p;
    }
    function inspectOrbiting() { return !!(inspectKind && !anim); }
    function defaultInspectOrbit(kind) {
      var pose = inspectPose(kind, inspectPose(kind, 0).angle);
      var dx = pose.cam.x - pose.look.x, dy = pose.cam.y - pose.look.y, dz = pose.cam.z - pose.look.z;
      var d = Math.max(4, Math.hypot(dx, dy, dz));
      return { yaw: Math.atan2(dx, dz), elev: Math.asin(Math.max(-1, Math.min(1, dy / d))), dist: d, look: pose.look.clone() };
    }
    function syncInspectOrbitFromPose() {
      var o = defaultInspectOrbit(inspectKind);
      iYaw = o.yaw; iElev = o.elev; iDist = o.dist; iPanX = 0; iPanY = 0; iVelY = 0; iVelE = 0;
      iLook.copy(o.look);
    }
    function applyInspectOrbit() {
      iElev = Math.max(I_ELEV_MIN, Math.min(I_ELEV_MAX, iElev));
      var z = clampZoom(zoom);
      var d = iDist / z;
      var ce = Math.cos(iElev), se = Math.sin(iElev);
      var sy = Math.sin(iYaw), cy = Math.cos(iYaw);
      var lookX = iLook.x + cy * iPanX, lookY = iLook.y + iPanY + pedY, lookZ = iLook.z + (-sy) * iPanX;
      camera.position.set(lookX + sy * ce * d, lookY + se * d, lookZ + cy * ce * d);
      camera.lookAt(lookX, lookY, lookZ);
      camera.updateProjectionMatrix();
      stg.toggleAttribute('data-r360-zoomed', zoom > 1.02);
      stg.toggleAttribute('data-r360-adjusted', true);
    }
    function currentInspectLook() {
      return new THREE.Vector3(iLook.x + Math.cos(iYaw) * iPanX, iLook.y + iPanY + pedY, iLook.z + (-Math.sin(iYaw)) * iPanX);
    }
    function inspectPose(kind, ang) {
      // Camera and look-at in world space for a rear / lid-side 3/4 of the part.
      if (kind === 'tailgate') {
        // Well behind the dropped tailgate, up and to the passenger side, looking into the bed at the ball.
        return { look: worldAt(-7.8, 3.4, 0, ang), cam: worldAt(-17.8, 9.6, 7.2, ang), angle: 2.05 };
      }
      if (kind === 'hood') {
        // High front-passenger 3/4 looking down into the engine bay.
        return { look: worldAt(6.3, 4.2, 0, ang), cam: worldAt(19.5, 15.5, 12.5, ang), angle: -0.35 };
      }
      if (kind === 'lock') {
        // Tight front-driver 3/4 of the coupler and the S5 box (boss faces -z). As it unlocks,
        // the camera eases down so the empty C-boss, hasp tabs and yellow socket stay in frame.
        var t = inspectKind === 'lock' ? inspectOpen : 0;
        // Locked: tight 3/4 on the box, collar, puck and label. Unlocked: pull back
        // and up so the empty C-boss, hasp, lowered box and yellow socket all fit.
        var L0 = worldAt(rig.ballX + 0.05, 3.7, -0.2, ang), C0 = worldAt(rig.ballX + 2.6, 4.6, -3.1, ang);
        var L1 = worldAt(rig.ballX + 0.1, 2.9, -0.5, ang), C1 = worldAt(rig.ballX + 3.0, 4.0, -2.8, ang);
        return { look: L0.clone().lerp(L1, t), cam: C0.clone().lerp(C1, t), angle: -0.15 };
      }
      if (kind === 'doors') {
        // Passenger-side 3/4, close enough on a 390 px phone to read the
        // Laramie seats filling both door openings, headrests in the glass.
        return { look: worldAt(0.4, 3.9, 0, ang), cam: worldAt(3.2, 6.6, 22.0, ang), angle: 0.08 };
      }
      if (kind === 'plug') {
        // Inside the bed, close on the driver-side rear wall plug panel.
        return {
          look: worldAt(-10.05, 4.45, -2.35, ang),
          cam: worldAt(-7.7, 5.15, -0.55, ang),
          angle: 2.05
        };
      }
      var tb = rig.tb;
      // Truck-side 3/4 of the chest: the lid lifts toward the deck and
      // stays in the pocket under the gooseneck, no protrusion.
      return { look: worldAt(tb.x, tb.y + 0.2, tb.z, ang), cam: worldAt(tb.x - 2.5, tb.y + 3.2, tb.z - 14.0, ang), angle: 0.12 };
    }
    function applyHeldCam() {
      if (!camHold || anim || inspectKind) return;
      var pose = inspectPose(camHold, inspectPose(camHold, 0).angle);
      angle = pose.angle;
      camera.position.copy(pose.cam);
      camera.lookAt(pose.look);
      camera.updateProjectionMatrix();
    }
    function applyPartPose(open) {
      if (rig.tailgate) {
        var tg = 0;
        if (inspectKind === 'tailgate') tg = open;
        else if (inspectKind === 'plug') tg = open * 0.7;
        rig.tailgate.rotation.z = tg * (Math.PI / 2);
      }
      if (rig.toolboxLid) {
        var t = (inspectKind === 'toolbox' ? open : 0);
        rig.toolboxLid.rotation.z = t * TB_OPEN;
      }
      if (rig.tbContents) rig.tbContents.visible = !!(inspectKind === 'toolbox' && open > 0.12);
      if (rig.tbLight) rig.tbLight.intensity = (inspectKind === 'toolbox' ? open : 0) * 2.2;
      if (rig.rearDoors) {
        var d = (inspectKind === 'doors' ? open : 0);
        rig.rearDoors.forEach(function (door) { door.g.rotation.y = door.side * d * DOOR_OPEN; });
      }
      var doorAmt = (inspectKind === 'doors' ? open : 0);
      var cabAmt = cabinWanted ? 1 : doorAmt;
      if (rig.domeLight) rig.domeLight.intensity = cabAmt * 6.5;
      if (rig.cabinLights) {
        rig.cabinLights.forEach(function (L) { L.intensity = cabAmt * (L.userData.gain || 1); });
      }
      if (rig.ballLight) rig.ballLight.intensity = ((inspectKind === 'tailgate' || inspectKind === 'plug') ? open : 0) * 2.2;
      setHood(inspectKind === 'hood' ? open : 0);
      setLock(inspectKind === 'lock' ? open : 0);
      renderer.shadowMap.needsUpdate = true;
    }
    var _hp = new THREE.Vector3(), _sd = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
    function setHood(open) {
      var th = open * 1.08; // about 62 deg, front edge up (hinged at the cowl)
      rig.hood.rotation.z = th;
      var c = Math.cos(th), sn = Math.sin(th);
      rig.struts.forEach(function (st) {
        _hp.set(rig.hoodPivot[0] + st.hp.x * c - st.hp.y * sn, rig.hoodPivot[1] + st.hp.x * sn + st.hp.y * c, st.z);
        _sd.copy(_hp).sub(st.a);
        var len = _sd.length();
        st.g.position.copy(st.a);
        st.g.quaternion.setFromUnitVectors(_up, _sd.normalize());
        st.rod.scale.y = len; st.rod.position.y = len / 2;
      });
    }
    function setLock(open) {
      // 0 = locked (S5 box over the coupler, puck in the boss); 1 = box on the ground
      // beside it, puck off, so the empty C-boss and hasp tabs are visible.
      var u = open, dy, dz = 0;
      // Drop just off the coupler (not all the way to the ground) so the empty
      // C-boss, hasp tabs and yellow socket stay in one tight frame.
      var dy1 = -0.55, dy2 = -1.35;
      if (u < 0.4) dy = dy1 * (u / 0.4);
      else { var t = (u - 0.4) / 0.6; dy = dy1 + (dy2 - dy1) * t; dz = -0.62 * t; }
      rig.lock.position.y = rig.lockY0 + dy;
      rig.lock.position.z = dz;
      if (rig.puck) rig.puck.visible = u < 0.12;
    }
    function applyInspectCamera(open, fromAng, toAng, fromCam, fromLook) {
      var ang = fromAng + wrapDelta(fromAng, toAng) * open;
      angle = ang;
      var pose = inspectPose(inspectKind, ang);
      pose.cam.y += pedY; pose.look.y += pedY;
      if (open >= 0.999) {
        camera.position.copy(pose.cam);
        camera.lookAt(pose.look);
      } else {
        camera.position.copy(fromCam).lerp(pose.cam, open);
        _look.copy(fromLook).lerp(pose.look, open);
        camera.lookAt(_look);
      }
      camera.updateProjectionMatrix();
    }
    function setInspectAttr() {
      stg.toggleAttribute('data-r360-inspect', !!inspectKind);
      stg.toggleAttribute('data-r360-adjusted', zoom > 1.02 || zoom < 0.98 || Math.abs(ELEV - ELEV0) > 0.01 || Math.abs(panX) > 0.05 || Math.abs(panY) > 0.05 || Math.abs(pedY) > 0.05 || !!inspectKind);
      updatePartButtons();
    }
    function startAnim(kind, opening, frameCam) {
      var dur = reduceMotion ? 80 : 600;
      var from = inspectOpen;
      var to = opening ? 1 : 0;
      inspectKind = kind || inspectKind;
      var fromAng = angle;
      var toAng = (opening && frameCam) ? inspectPose(kind, 0).angle : angle;
      var fromCam = camera.position.clone();
      var fromLook = (inspectFramed || (inspectKind && inspectOpen > 0.2))
        ? (inspectOrbiting() || inspectFramed ? currentInspectLook() : inspectPose(inspectKind, angle).look)
        : currentLookAt();
      if (frameCam) {
        inspectFramed = true; // session starts as soon as the first frame begins
        zoom = 1; // leftover orbit zoom would shrink iDist and clip the part
      }
      anim = {
        start: performance.now(), dur: dur, from: from, to: to, kind: inspectKind,
        fromAng: fromAng, toAng: toAng,
        fromCam: fromCam, fromLook: fromLook,
        opening: opening, frameCam: !!frameCam
      };
      lastInput = 1e15; // pause auto-spin while open or closing
      setInspectAttr();
      update();
    }
    function stepAnim(now) {
      if (!anim) return;
      var u = Math.min(1, (now - anim.start) / anim.dur);
      var e = easeInOut(u);
      inspectOpen = anim.from + (anim.to - anim.from) * e;
      applyPartPose(inspectOpen);
      var ang = anim.fromAng + wrapDelta(anim.fromAng, anim.toAng) * e;
      angle = ang;
      if (anim.kind === 'resetView') {
        inspectOpen = anim.fromOpen * (1 - e);
        applyPartPose(inspectOpen);
        angle = anim.fromAng + wrapDelta(anim.fromAng, anim.toAng) * e;
        zoom = anim.fromZoom + (1 - anim.fromZoom) * e;
        panX = anim.fromPanX * (1 - e);
        panY = anim.fromPanY * (1 - e);
        ELEV = anim.fromElev + (ELEV0 - anim.fromElev) * e;
        camAz = (anim.fromAz || 0) * (1 - e);
        pedY = (anim.fromPed || 0) * (1 - e);
        var destCamR = currentCamPos(), destLookR = currentLookAt();
        camera.position.copy(anim.fromCam).lerp(destCamR, e);
        _look.copy(anim.fromLook).lerp(destLookR, e);
        camera.lookAt(_look);
        camera.updateProjectionMatrix();
      } else if (anim.opening && anim.frameCam) {
        applyInspectCamera(e, anim.fromAng, anim.toAng, anim.fromCam, anim.fromLook);
      } else {
        // Lid / part only. Camera stays (already framed, or mid-reverse).
        if (inspectFramed) applyInspectOrbit();
      }
      if (u >= 1) {
        if (anim.kind === 'resetView') {
          inspectKind = null;
          inspectOpen = 0;
          applyPartPose(0);
          angle = anim.toAng;
          camAz = 0;
          zoom = 1; panX = 0; panY = 0; ELEV = ELEV0; pedY = 0;
          inspectFramed = false;
          arrowAnim = null;
          lastInput = performance.now();
          applyCamera();
          if (typeof updatePartButtons === 'function') updatePartButtons();
        } else if (!anim.opening) {
          inspectOpen = 0;
          applyPartPose(0);
          lastInput = 1e15; // stay put; no auto-spin
          if (inspectFramed) applyInspectOrbit();
        } else {
          inspectOpen = 1;
          if (anim.frameCam) {
            syncInspectOrbitFromPose();
            inspectFramed = true;
          }
          if (inspectFramed) applyInspectOrbit();
          lastInput = 1e15; // stay on the part; no auto-rotate
        }
        anim = null;
        setInspectAttr();
        renderer.shadowMap.needsUpdate = true;
      }
    }
    function snapPartsClosed() {
      if (rig.tailgate) rig.tailgate.rotation.z = 0;
      if (rig.toolboxLid) rig.toolboxLid.rotation.z = 0;
      if (rig.tbContents) rig.tbContents.visible = false;
      if (rig.tbLight) rig.tbLight.intensity = 0;
      if (rig.rearDoors) rig.rearDoors.forEach(function (door) { door.g.rotation.y = 0; });
      if (rig.domeLight) rig.domeLight.intensity = 0;
      if (typeof setHood === 'function') setHood(0);
      if (typeof setLock === 'function') setLock(0);
    }
    function toggleInspect(kind) {
      camHold = null;
      var now = performance.now();
      // Ignore a second pointer/click that lands within one frame (touch + click).
      if (toggleInspect._at && now - toggleInspect._at < 80 && toggleInspect._kind === kind) return;
      toggleInspect._at = now;
      toggleInspect._kind = kind;
      if (inspectKind && inspectKind !== kind) {
        anim = null;
        snapPartsClosed();
        inspectOpen = 0;
        inspectFramed = false;
        inspectKind = kind;
        startAnim(kind, true, true);
        return;
      }
      var isOpen;
      if (anim && anim.kind !== 'resetView' && inspectKind === kind) isOpen = !!anim.opening;
      else isOpen = inspectKind === kind && inspectOpen > 0.5;
      var opening = !isOpen;
      inspectKind = kind;
      startAnim(kind, opening, opening && !inspectFramed);
    }
    function closeInspect(snap) {
      camHold = null;
      if (!inspectKind && inspectOpen < 0.01) return;
      if (snap || reduceMotion) {
        inspectKind = null;
        inspectFramed = false;
        inspectOpen = 0;
        anim = null;
        applyPartPose(0);
        lastInput = performance.now();
        setInspectAttr();
        return;
      }
      startAnim(inspectKind, false, false);
    }
    function partFromObj(obj) {
      while (obj) {
        if (obj.userData && obj.userData.part) return obj.userData.part;
        obj = obj.parent;
      }
      return null;
    }
    function tryPartTap(ev) {
      if (mode !== '360' || !w || !h) return false;
      var r = canvasWrap.getBoundingClientRect();
      ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      var targets = [];
      if (rig.truck && rig.truck.visible && rig.tailgate) targets.push(rig.tailgate);
      if (rig.trailer && rig.trailer.visible && rig.toolbox) targets.push(rig.toolbox);
      if (rig.truck && rig.truck.visible && rig.hood) targets.push(rig.hood);
      if (rig.truck && rig.truck.visible && rig.rearDoors) {
        rig.rearDoors.forEach(function (d) { targets.push(d.g); });
      }
      if (rig.lock && rig.lock.visible) targets.push(rig.lock);
      if (!targets.length) return false;
      var hits = raycaster.intersectObjects(targets, true);
      if (!hits.length) return false;
      var kind = partFromObj(hits[0].object);
      if (!kind) return false;
      toggleInspect(kind);
      return true;
    }

    var _fitCorners = [];
    var _fitFwd = new THREE.Vector3();
    var _fitRight = new THREE.Vector3();
    var _fitUp = new THREE.Vector3();
    function collectFitCorners() {
      _fitCorners.length = 0;
      var root = subject === 'truck' ? rig.truck : subject === 'trailer' ? rig.trailer : subject === 'lt' ? rig.ltGroup : subject === 'lt-trailer' ? rig.ltGroup : rig.group;
      if (!root) return;
      turntable.rotation.y = angle;
      turntable.updateMatrixWorld(true);
      var box = new THREE.Box3();
      var tmp = new THREE.Vector3();
      function walk(obj) {
        if (!obj.visible) return;
        if (obj.isMesh && !obj.isInstancedMesh && obj.geometry) {
          var pos = obj.geometry.getAttribute && obj.geometry.getAttribute('position');
          if (pos && pos.count) {
            obj.updateWorldMatrix(false, false);
            var step = pos.count > 3000 ? Math.ceil(pos.count / 1500) : 1;
            for (var i = 0; i < pos.count; i += step) {
              tmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
              var world = tmp.clone();
              turntable.worldToLocal(tmp);
              if (tmp.y > -0.5 && tmp.y < 16 && Math.hypot(tmp.x, tmp.z) < 70) {
                box.expandByPoint(tmp);
                if (_fitCorners.length < 600) _fitCorners.push(world);
              }
            }
          }
        }
        for (var c = 0; c < obj.children.length; c++) walk(obj.children[c]);
      }
      walk(root);
      if (box.isEmpty()) { _fitCorners.length = 0; return; }
      var min = box.min, max = box.max;
      halfLen = Math.max(8, Math.abs(min.x), Math.abs(max.x), Math.abs(min.z), Math.abs(max.z));
      if (_fitCorners.length < 16) {
        _fitCorners.length = 0;
        for (var i = 0; i < 8; i++) {
          var v = new THREE.Vector3(
            (i & 1) ? max.x : min.x,
            (i & 2) ? max.y : min.y,
            (i & 4) ? max.z : min.z
          );
          turntable.localToWorld(v);
          _fitCorners.push(v);
        }
      }
    }
    function fitNdcBounds() {
      var pad = 8;
      var topPx = pad, bottomPx = pad;
      var sidePx = Math.max(8, 0.035 * Math.max(1, w));
      var sr = canvasWrap.getBoundingClientRect();
      function bump(el, band) {
        if (!el) return;
        try {
          var st = window.getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return;
        } catch (e) { /* ignore */ }
        var br = el.getBoundingClientRect();
        if (br.width < 2 || br.height < 2) return;
        if (band === 'top') topPx = Math.max(topPx, br.bottom - sr.top + pad);
        else bottomPx = Math.max(bottomPx, sr.bottom - br.top + pad);
      }
      bump(stg.querySelector('.r360-edge'), 'top');
      bump(stg.querySelector('.r360-parts'), 'top');
      bump(stg.querySelector('.r360-toggle'), 'top');
      // Sticks occupy the bottom corners only; the small hint pill is not a
      // full-width band, so it must not force the long rig to shrink.
      var sticks = stg.querySelectorAll('.r360-stick-wrap');
      for (var i = 0; i < sticks.length; i++) bump(sticks[i], 'bottom');
      /* Chrome must not eat a short phone stage. Keep a real window
         for the rig or the fit pushes the camera past the far plane. */
      topPx = Math.min(topPx, (cargoFit ? 0.08 : 0.22) * h);
      bottomPx = Math.min(bottomPx, (cargoFit ? 0.12 : 0.28) * h);
      var xMin = -1 + 2 * sidePx / Math.max(1, w);
      var xMax =  1 - 2 * sidePx / Math.max(1, w);
      var yMax =  1 - 2 * topPx / Math.max(1, h);
      var yMin = -1 + 2 * bottomPx / Math.max(1, h);
      if (yMax - yMin < 0.4) { yMin = -0.82; yMax = 0.86; }
      if (xMax - xMin < 0.4) { xMin = -0.9; xMax = 0.9; }
      var mx = 0.02 * (xMax - xMin);
      var my = 0.02 * (yMax - yMin);
      return { xMin: xMin + mx, xMax: xMax - mx, yMin: yMin + my, yMax: yMax - my };
    }
    function cornersFitDefault(bd, ndc) {
      var saved = baseDist;
      baseDist = bd;
      var pose = cameraRigPose(ELEV0, 0, 1, 0, 0);
      baseDist = saved;
      _fitFwd.copy(pose.look).sub(pose.cam);
      var zlen = _fitFwd.length();
      if (zlen < 1e-4) return false;
      _fitFwd.multiplyScalar(1 / zlen);
      _fitUp.copy(pose.up).normalize();
      _fitRight.crossVectors(_fitFwd, _fitUp).normalize();
      _fitUp.crossVectors(_fitRight, _fitFwd).normalize();
      var halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      var halfH = halfV * camera.aspect;
      for (var i = 0; i < _fitCorners.length; i++) {
        var p = _fitCorners[i];
        var dx = p.x - pose.cam.x, dy = p.y - pose.cam.y, dz = p.z - pose.cam.z;
        var z = dx * _fitFwd.x + dy * _fitFwd.y + dz * _fitFwd.z;
        if (z <= 0.2) return false;
        var x = (dx * _fitRight.x + dy * _fitRight.y + dz * _fitRight.z) / (z * halfH);
        var y = (dx * _fitUp.x + dy * _fitUp.y + dz * _fitUp.z) / (z * halfV);
        if (x < ndc.xMin || x > ndc.xMax || y < ndc.yMin || y > ndc.yMax) return false;
      }
      return true;
    }
    /* Same test at an arbitrary pose. Used to fit a delivered load so the
       truck, trailer and cargo all stay inside the stage. */
    function cornersFitPose(elev, az, z, px, py, ndc) {
      var pose = cameraRigPose(elev, az, z, px, py);
      _fitFwd.copy(pose.look).sub(pose.cam);
      var zlen = _fitFwd.length();
      if (zlen < 1e-4) return false;
      _fitFwd.multiplyScalar(1 / zlen);
      _fitUp.copy(pose.up).normalize();
      _fitRight.crossVectors(_fitFwd, _fitUp).normalize();
      _fitUp.crossVectors(_fitRight, _fitFwd).normalize();
      var halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      var halfH = halfV * Math.max(0.2, camera.aspect);
      for (var i = 0; i < _fitCorners.length; i++) {
        var p = _fitCorners[i];
        var dx = p.x - pose.cam.x, dy = p.y - pose.cam.y, dz = p.z - pose.cam.z;
        var zz = dx * _fitFwd.x + dy * _fitFwd.y + dz * _fitFwd.z;
        if (zz <= 0.2) return false;
        var x = (dx * _fitRight.x + dy * _fitRight.y + dz * _fitRight.z) / (zz * halfH);
        var y = (dx * _fitUp.x + dy * _fitUp.y + dz * _fitUp.z) / (zz * halfV);
        if (x < ndc.xMin || x > ndc.xMax || y < ndc.yMin || y > ndc.yMax) return false;
      }
      return true;
    }
    function searchFitZoom(elev, az, keepCorners) {
      if (!keepCorners) collectFitCorners();
      var ndc = fitNdcBounds();
      if (_fitCorners.length < 8 || !w || !h) return 1;
      var lo = ZOOM_MIN, hi = 2.4;
      if (!cornersFitPose(elev, az, lo, 0, 0, ndc)) return lo;
      var best = lo;
      for (var n = 0; n < 14; n++) {
        var mid = (lo + hi) / 2;
        if (cornersFitPose(elev, az, mid, 0, 0, ndc)) { best = mid; lo = mid; }
        else hi = mid;
      }
      /* Fill the stage. A 6% pull-back left the rig small in the frame. */
      return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, best * 0.995));
    }
    function projectCorners(elev, az, z) {
      var pose = cameraRigPose(elev, az, z, 0, 0);
      _fitFwd.copy(pose.look).sub(pose.cam);
      var zlen = _fitFwd.length();
      if (zlen < 1e-4) return null;
      _fitFwd.multiplyScalar(1 / zlen);
      _fitUp.copy(pose.up).normalize();
      _fitRight.crossVectors(_fitFwd, _fitUp).normalize();
      _fitUp.crossVectors(_fitRight, _fitFwd).normalize();
      var halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      var halfH = halfV * Math.max(0.2, camera.aspect);
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (var i = 0; i < _fitCorners.length; i++) {
        var p = _fitCorners[i];
        var dx = p.x - pose.cam.x, dy = p.y - pose.cam.y, dz = p.z - pose.cam.z;
        var zz = dx * _fitFwd.x + dy * _fitFwd.y + dz * _fitFwd.z;
        if (zz <= 0.2) return null;
        var x = (dx * _fitRight.x + dy * _fitRight.y + dz * _fitRight.z) / (zz * halfH);
        var y = (dx * _fitUp.x + dy * _fitUp.y + dz * _fitUp.z) / (zz * halfV);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
    }
    /* A side-on fit of a long load fills the width and leaves a thin
       ribbon. Search 3/4 angles and keep the one that also fills the
       stage height, with the whole rig still inside the frame. */
    function searchFillPose(az0) {
      collectFitCorners();
      var ndc = fitNdcBounds();
      if (_fitCorners.length < 8 || !w || !h) return null;
      var frameX = Math.max(0.2, ndc.xMax - ndc.xMin);
      var frameY = Math.max(0.2, ndc.yMax - ndc.yMin);
      var azs = [az0, az0 - 0.35, az0 + 0.35];
      var best = null;
      for (var a = 0; a < azs.length; a++) {
        var az = azs[a];
        for (var deg = 18; deg <= 42; deg += 3) {
          var elev = THREE.MathUtils.degToRad(deg);
          var z = searchFitZoom(elev, az, true);
          var box = projectCorners(elev, az, z);
          if (!box) continue;
          var fx = (box.maxX - box.minX) / frameX;
          var fy = (box.maxY - box.minY) / frameY;
          var score = Math.min(fx, fy);
          if (!best || score > best.score + 0.02) best = { elev: elev, az: az, zoom: z, score: score };
        }
      }
      return best;
    }
    function computeFitDistance() {
      collectFitCorners();
      var ndc = fitNdcBounds();
      var hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(0.2, camera.aspect));
      var fallback = (subject === 'trailer' ? 26.5 : subject === 'truck' ? 13 : subject === 'lt' ? 16 : subject === 'lt-trailer' ? 42 : 33.5) / Math.tan(hfov / 2) +
        (subject === 'trailer' ? 11 : subject === 'truck' ? 9 : subject === 'lt' ? 10 : subject === 'lt-trailer' ? 14 : 13);
      if (_fitCorners.length < 8) return fallback;
      if (studioOn) {
        var fitRoot = subject === 'truck' ? rig.truck : subject === 'trailer' ? rig.trailer : (subject === 'lt' || subject === 'lt-trailer') ? rig.ltGroup : rig.group;
        var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, minY = 1e9, maxY = -1e9;
        var fitV = new THREE.Vector3();
        var savedYaw = turntable.rotation.y;
        turntable.rotation.y = 0;
        turntable.updateMatrixWorld(true);
        fitRoot.updateMatrixWorld(true);
        fitRoot.traverse(function (obj) {
          if (!obj.isMesh || obj.isInstancedMesh || !obj.geometry) return;
          if (obj.userData && obj.userData.dimSkip) return;
          var vis = obj;
          while (vis) {
            if (!vis.visible) return;
            if (vis === fitRoot) break;
            vis = vis.parent;
          }
          var pos = obj.geometry.getAttribute && obj.geometry.getAttribute('position');
          if (!pos || !pos.count) return;
          obj.updateWorldMatrix(false, false);
          var step = pos.count > 400 ? Math.ceil(pos.count / 200) : 1;
          var meshMaxY = -1e9;
          for (var pyi = 0; pyi < pos.count; pyi += step) {
            fitV.fromBufferAttribute(pos, pyi).applyMatrix4(obj.matrixWorld);
            if (fitV.y > meshMaxY) meshMaxY = fitV.y;
          }
          if (meshMaxY < 0.2) return;
          for (var pi = 0; pi < pos.count; pi += step) {
            fitV.fromBufferAttribute(pos, pi).applyMatrix4(obj.matrixWorld);
            if (fitV.y < 0.15) continue;
            if (fitV.x < minX) minX = fitV.x;
            if (fitV.x > maxX) maxX = fitV.x;
            if (fitV.z < minZ) minZ = fitV.z;
            if (fitV.z > maxZ) maxZ = fitV.z;
            if (fitV.y < minY) minY = fitV.y;
            if (fitV.y > maxY) maxY = fitV.y;
          }
        });
        if (minX > maxX) {
          turntable.rotation.y = savedYaw;
          return fallback;
        }
        var cx = (minX + maxX) / 2;
        var cz = (minZ + maxZ) / 2;
        fitRoot.position.x -= cx;
        fitRoot.position.z -= cz;
        studioLookY = (minY + maxY) / 2;
        turntable.rotation.y = savedYaw;
        turntable.updateMatrixWorld(true);
        var corners = [];
        [[minX, minY, minZ], [minX, minY, maxZ], [minX, maxY, minZ], [minX, maxY, maxZ], [maxX, minY, minZ], [maxX, minY, maxZ], [maxX, maxY, minZ], [maxX, maxY, maxZ]].forEach(function (c) {
          corners.push(new THREE.Vector3(c[0] - cx, c[1], c[2] - cz));
        });
        studioCorners = corners;
        halfLen = Math.max(8, Math.hypot(maxX - minX, maxZ - minZ) / 2);
        function spanAt(dist, az) {
          var savedDist = baseDist, savedAz = camAz, savedElev = ELEV;
          baseDist = dist; camAz = az; ELEV = ELEV0;
          applyCamera();
          camera.updateMatrixWorld(true);
          var nMinX = 9, nMaxX = -9, nMinY = 9, nMaxY = -9;
          corners.forEach(function (corner) {
            var p = corner.clone();
            turntable.localToWorld(p);
            p.project(camera);
            if (p.x < nMinX) nMinX = p.x;
            if (p.x > nMaxX) nMaxX = p.x;
            if (p.y < nMinY) nMinY = p.y;
            if (p.y > nMaxY) nMaxY = p.y;
          });
          baseDist = savedDist; camAz = savedAz; ELEV = savedElev;
          return { w: nMaxX - nMinX, h: nMaxY - nMinY, minX: nMinX, maxX: nMaxX, minY: nMinY, maxY: nMaxY };
        }
        function fitsAll(dist) {
          for (var az = 0; az < Math.PI * 2 - 0.01; az += Math.PI / 8) {
            var s = spanAt(dist, az);
            if (s.minX < -0.78 || s.maxX > 0.78 || s.minY < -0.82 || s.maxY > 0.82) return false;
          }
          return true;
        }
        var lo = 12, hi = 260;
        if (!fitsAll(hi)) return hi;
        for (var stepFit = 0; stepFit < 16; stepFit++) {
          var mid = (lo + hi) / 2;
          if (fitsAll(mid)) hi = mid;
          else lo = mid;
        }
        var fitted = hi;
        var hero = spanAt(fitted, 0);
        if (hero.w > 1.5) {
          var growLo = fitted, growHi = fitted * 1.45;
          for (var g = 0; g < 10; g++) {
            var gm = (growLo + growHi) / 2;
            if (spanAt(gm, 0).w > 1.5) growLo = gm;
            else growHi = gm;
          }
          fitted = growHi;
        } else if (hero.w < 1.3) {
          var closeLo = 12, closeHi = fitted;
          for (var cstep = 0; cstep < 10; cstep++) {
            var cm = (closeLo + closeHi) / 2;
            if (fitsAll(cm) && spanAt(cm, 0).w <= 1.5) closeHi = cm;
            else closeLo = cm;
          }
          if (spanAt(closeHi, 0).w >= 1.28) fitted = closeHi;
        }
        applyCamera();
        return Math.max(14, fitted);
      }
      // Keep pan limits in line with the subject size.
      var maxAbs = 8;
      for (var i = 0; i < _fitCorners.length; i++) {
        var c = _fitCorners[i];
        maxAbs = Math.max(maxAbs, Math.abs(c.x), Math.abs(c.z));
      }
      halfLen = maxAbs;
      var lo = 8, hi = 240;
      if (cornersFitDefault(lo, ndc)) return lo;
      if (!cornersFitDefault(hi, ndc)) return Math.min(fallback, 200);
      for (var n = 0; n < 18; n++) {
        var mid = (lo + hi) / 2;
        if (cornersFitDefault(mid, ndc)) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    function resize() {
      if (!stageVisible()) return;
      var r = canvasWrap.getBoundingClientRect();
      var nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
      if (nw === w && nh === h) return;
      w = nw; h = nh;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prCap));
      renderer.setSize(w, h, false);
      if (cvs) { cvs.style.width = '100%'; cvs.style.height = '100%'; }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // Fit the visible subject to the stg from the default 3/4 pose,
      // using the bounding box, the camera FOV, and the actual aspect,
      // with a little air and room for the on-stg chrome.
      baseDist = computeFitDistance();
      if (cargoFit) {
        zoom = searchFitZoom(ELEV, camAz);
        panX = 0;
        panY = 0;
      }
      if (inspectOrbiting()) applyInspectOrbit();
      else if (inspectKind && inspectOpen > 0.5 && !anim) applyInspectCamera(1, angle, angle, camera.position, currentLookAt());
      else if (camHold) applyHeldCam();
      else applyCamera();
      fitShadowCam();
    }

    function stageVisible() {
      try {
        if (standalone) return !document.hidden && !!(stg.offsetWidth || stg.offsetHeight);
        if (document.documentElement.getAttribute('data-tab') !== 'check') return false;
      } catch (e) { /* ignore */ }
      return !document.hidden;
    }
    var viewOnScreen = true;
    if (standalone && typeof IntersectionObserver === 'function') {
      new IntersectionObserver(function (entries) {
        viewOnScreen = !!(entries[0] && entries[0].isIntersecting);
        update();
      }, { rootMargin: '80px 0px' }).observe(stg);
    }
    function wantsLoop() {
      var visible = standalone ? viewOnScreen : onScreen;
      if (mode !== '360' || !visible || !stageVisible()) return false;
      if (anim || arrowAnim || dragging || held) return true;
      if (!reduceMotion && (Math.abs(velocity) > 0.002 || Math.abs(elevVel) > 0.002 || Math.abs(iVelY) > 0.002 || Math.abs(iVelE) > 0.002)) return true;
      // Auto-spin only in the default orbit, never while a part is in focus.
      if (!reduceMotion && !inspectKind) return true;
      return false;
    }

    var _gw = new THREE.Vector3(), _gn = new THREE.Vector3(), _gc = new THREE.Vector3();
    function studioSpan(dist) {
      var savedDist = baseDist, savedAz = camAz, savedElev = ELEV;
      baseDist = dist; camAz = 0; ELEV = ELEV0;
      applyCamera();
      camera.updateMatrixWorld(true);
      var nMinX = 9, nMaxX = -9, nMinY = 9, nMaxY = -9;
      studioCorners.forEach(function (corner) {
        var p = corner.clone();
        turntable.localToWorld(p);
        p.project(camera);
        if (p.x < nMinX) nMinX = p.x;
        if (p.x > nMaxX) nMaxX = p.x;
        if (p.y < nMinY) nMinY = p.y;
        if (p.y > nMaxY) nMaxY = p.y;
      });
      baseDist = savedDist; camAz = savedAz; ELEV = savedElev;
      return { w: nMaxX - nMinX, minX: nMinX, maxX: nMaxX, minY: nMinY, maxY: nMaxY };
    }
    function studioFits(dist) {
      var s = studioSpan(dist);
      return s.minX >= -0.9 && s.maxX <= 0.9 && s.minY >= -0.9 && s.maxY <= 0.9;
    }
    function studioRefit() {
      if (studioOn && studioCorners.length < 8) {
        try { computeFitDistance(); } catch (eFit) { /* retry on the next frame */ }
      }
      if (!studioOn || studioCorners.length < 8) {
        window.__studioFit = { on: studioOn, corners: studioCorners.length, dist: baseDist };
        return;
      }
      var lo = 10, hi = 280;
      if (!studioFits(hi)) {
        baseDist = hi;
        applyCamera();
        return;
      }
      for (var i = 0; i < 16; i++) {
        var mid = (lo + hi) / 2;
        if (studioFits(mid)) hi = mid;
        else lo = mid;
      }
      var fitted = hi;
      var span = studioSpan(fitted);
      if (span.w > 1.5) {
        var wideLo = fitted, wideHi = fitted * 1.8;
        for (var wstep = 0; wstep < 12; wstep++) {
          var wm = (wideLo + wideHi) / 2;
          if (studioSpan(wm).w > 1.5) wideLo = wm;
          else wideHi = wm;
        }
        fitted = wideHi;
      } else if (span.w < 1.3) {
        var closeLo = 10, closeHi = fitted;
        for (var cstep = 0; cstep < 12; cstep++) {
          var cm = (closeLo + closeHi) / 2;
          var cs = studioSpan(cm);
          if (studioFits(cm) && cs.w <= 1.5) closeHi = cm;
          else closeLo = cm;
        }
        if (studioSpan(closeHi).w >= 1.28) fitted = closeHi;
      }
      baseDist = Math.max(12, fitted);
      applyCamera();
      window.__studioFit = { on: true, corners: studioCorners.length, dist: baseDist, span: studioSpan(baseDist), angle: angle };
    }
    function render() {
      var gl = renderer.getContext && renderer.getContext();
      if (!gl || (gl.isContextLost && gl.isContextLost())) return;
      turntable.rotation.y = angle;
      turntable.updateMatrixWorld();
      if (studioOn) studioRefit();
      // Lamp halos fade out when a lamp faces away from the camera.
      for (var gi = 0; gi < rig.glows.length; gi++) {
        var gl = rig.glows[gi];
        gl.s.getWorldPosition(_gw);
        _gn.copy(gl.n).transformDirection(rig.group.matrixWorld);
        _gc.copy(camera.position).sub(_gw).normalize();
        gl.s.material.opacity = Math.max(0, Math.min(1, (_gn.dot(_gc) - 0.05) * 1.6)) * 0.85;
      }
      try { renderer.render(scene, camera); } catch (eRender) { return; }
      updateHotspots();
      if (!shown) {
        shown = true;
        stg.setAttribute('data-r360-ready', '1');
      }
    }

    function frame(t) {
      raf = 0;
      if (saveLock) return;
      var dt = lastFrame ? Math.min(0.05, (t - lastFrame) / 1000) : 0;
      if (lastFrame && t - lastFrame < 200) {
        ftEma = ftEma * 0.95 + (t - lastFrame) * 0.05;
        // Sustained slow frames (under ~42 fps for ~2 s): drop the pixel ratio a step, once per level.
        if (ftEma > 24) { if (++ftSlow > 120 && prCap > 1.25) { prCap = prCap > 1.5 ? 1.5 : 1.25; ftSlow = 0; ftEma = 16.7; w = 0; resize(); } }
        else ftSlow = 0;
      }
      lastFrame = t;
      if (anim) stepAnim(t);
      if (arrowAnim) stepArrowAnim(t);
      if (held) {
        arrowAnim = null;
        if (held.dp) pedY = clampPedestal(pedY + held.dp * dt);
        if (held.dz) zoom = clampZoom(zoom * Math.exp(held.dz * dt));
        if (inspectOrbiting() || inspectFramed) {
          iYaw += held.da * dt;
          if (held.de) iElev += held.de * dt;
          if (held.dpx) iPanX += held.dpx * dt;
          if (held.dpy) iPanY += held.dpy * dt;
          applyInspectOrbit();
        } else {
          camAz += held.da * dt;
          if (held.de && !inspectKind) ELEV = clampArrowElev(ELEV + held.de * dt);
          if (held.dpx) panX += held.dpx * dt;
          if (held.dpy) panY += held.dpy * dt;
          applyCamera();
        }
        lastInput = performance.now();
      } else if (!dragging && !reduceMotion && !anim) {
        if (inspectOrbiting()) {
          if (Math.abs(iVelY) > 0.002) { iYaw += iVelY * dt; iVelY *= Math.pow(0.04, dt); }
          else iVelY = 0;
          if (Math.abs(iVelE) > 0.002) { iElev += iVelE * dt; iVelE *= Math.pow(0.04, dt); }
          else iVelE = 0;
          // v145: no auto-rotate while focused on a part
          applyInspectOrbit();
        } else if (!inspectKind) {
          if (Math.abs(velocity) > 0.002) {
            camAz += velocity * dt;
            velocity *= Math.pow(0.04, dt); // coast out a flick
          } else velocity = 0;
          if (Math.abs(elevVel) > 0.002) {
            ELEV += elevVel * dt;
            applyCamera();
            elevVel *= Math.pow(0.04, dt);
          } else elevVel = 0;
          if (velocity === 0 && elevVel === 0 && performance.now() - lastInput > IDLE_RESUME_MS) {
            var ramp = Math.min(1, (performance.now() - lastInput - IDLE_RESUME_MS) / 1200);
            camAz += autoSpeed * ramp * dt;
            applyCamera();
          }
        }
      }
      if (camHold && !inspectKind) {
        applyHeldCam();
      }
      render();
      if (wantsLoop()) raf = requestAnimationFrame(frame);
      else lastFrame = 0;
    }

    function update() {
      resize();
      if (mode !== '360') return;
      if (wantsLoop()) {
        if (!raf) raf = requestAnimationFrame(frame);
      } else if (!shown || !raf) {
        render();
      }
    }

    // Direct canvas gestures, like a normal 3D viewer: one-finger drag
    // orbits immediately (no tap-to-arm), pinch zooms, two-finger drag
    // pans. Mouse: drag orbits, wheel zooms, right / middle / shift-drag
    // pans. Double-tap or Reset view returns to the default framing.
    // The canvas uses touch-action:none so the viewer owns the gesture;
    // the stage is a compact card (not full-viewport height) so the page
    // still scrolls by swiping outside the canvas.
    var pts = {};
    var pinch = null;
    var lastTap = 0, lastTapX = 0, lastTapY = 0;
    function count() { return Object.keys(pts).length; }
    function pinchState() {
      var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]];
      return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    function isFullscreenView() {
      return stg.classList.contains('is-fs')
        || !!(document.fullscreenElement || document.webkitFullscreenElement);
    }
    function setOrbitArmed(on) {
      /* Orbit is always on; this only records that the user touched the
         viewer so the hint can hide. resetView still calls it. */
      if (on) stg.setAttribute('data-r360-touched', '1');
    }
    var panDrag = false; // mouse right / middle / shift drag pans instead of orbiting
    // v130: the toggle and part buttons cover a big part of the small stg,
    // so a drag that starts on them still orbits (a tap still clicks them)
    // once the cvs is armed or in fullscreen.
    var ctlPending = {};
    try { stg.tabIndex = 0; } catch (e) { /* ignore */ }
    function down(ev) {
      if (mode !== '360') return;
      if (ev.target.closest && ev.target.closest('.r360-ctl, .r360-zoom, .r360-pad, .r360-pads, .r360-height, .r360-zreset, .r360-tilt, .r360-fs, .r360-save, .r360-card')) return;
      if (ev.target.closest && ev.target.closest('.r360-toggle, .r360-parts, .r360-hot')) {
        ctlPending[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
        return;
      }
      try { stg.focus({ preventScroll: true }); } catch (e) { try { stg.focus(); } catch (e2) { /* ignore */ } }
      begin(ev);
    }
    function pageScrollViewer() {
      if (isFullscreenView()) return false;
      if (stg.classList.contains('lr-3d')) return true;
      return !!(stg.closest && stg.closest('header.top'));
    }
    /* pending: one finger down, not yet orbit or page scroll.
       scroll: vertical swipe moves the delivered-load page. */
    var gesture = null;
    var gestureY = 0;
    function scrollDelivered(dy) {
      var scroller = stg.closest('.lr-body');
      if (scroller) { scroller.scrollTop -= dy; return; }
      try { window.scrollBy(0, -dy); } catch (e) { window.scrollTo(0, (window.scrollY || 0) - dy); }
    }
    function begin(ev) {
      if (pageScrollViewer() && ev.pointerType !== 'mouse' && count() === 0 && !ev._orbitLock) {
        pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
        gesture = 'pending';
        gestureY = ev.clientY;
        stg._g0x = ev.clientX;
        stg._g0y = ev.clientY;
        stg._gid = ev.pointerId;
        stg._r360sx = ev.clientX;
        stg._r360sy = ev.clientY;
        stg._r360dn = performance.now();
        dragging = true;
        return;
      }
      if (gesture === 'pending' || gesture === 'scroll') gesture = null;
      if (ev.cancelable && ev.preventDefault) ev.preventDefault();
      panDrag = ev.pointerType === 'mouse' && (ev.button === 1 || ev.button === 2 || ev.shiftKey || ev.ctrlKey);
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      try { stg.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      stg.setAttribute('data-r360-touched', '1');
      var now = performance.now();
      lastInput = now;
      velocity = 0;
      if (count() >= 2) {
        dragging = false;
        var ps = pinchState();
        pinch = { d: ps.d, zoom: zoom, x: ps.x, y: ps.y };
        stg._r360dn = 0; lastTap = 0;
        stg.classList.remove('r360-grab');
      } else {
        // v130: a double-tap needs two real taps. A quick second drag near the
        // first must never reset the camera.
        stg._r360dt = ev.pointerType !== 'mouse' && now - lastTap < 320 && Math.hypot(ev.clientX - lastTapX, ev.clientY - lastTapY) < 30;
        stg._r360dn = now;
        dragging = true;
        lastX = ev.clientX; lastY = ev.clientY; lastT = now;
        stg._r360sx = ev.clientX; stg._r360sy = ev.clientY;
        stg.classList.add('r360-grab');
      }
      update();
    }
    function move(ev) {
      var cp = ctlPending[ev.pointerId];
      if (cp && !pts[ev.pointerId]) {
        if (Math.hypot(ev.clientX - cp.x, ev.clientY - cp.y) < 8) return;
        delete ctlPending[ev.pointerId];
        stg._r360noClick = performance.now() + 600;
        ev.cancelable && ev.preventDefault();
        begin({ pointerId: ev.pointerId, pointerType: ev.pointerType, button: ev.button, shiftKey: ev.shiftKey, ctrlKey: ev.ctrlKey, clientX: cp.x, clientY: cp.y, target: stg, cancelable: false, _orbitLock: true });
      }
      if (gesture === 'pending' && stg._gid === ev.pointerId) {
        var dx0 = ev.clientX - stg._g0x;
        var dy0 = ev.clientY - stg._g0y;
        pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
        if (Math.hypot(dx0, dy0) < 12) return;
        if (Math.abs(dy0) >= Math.abs(dx0)) {
          gesture = 'scroll';
          dragging = false;
          gestureY = stg._g0y;
          try { stg.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        } else {
          delete pts[ev.pointerId];
          gesture = null;
          begin({
            pointerId: ev.pointerId,
            pointerType: ev.pointerType || 'touch',
            button: ev.button || 0,
            shiftKey: false,
            ctrlKey: false,
            clientX: stg._g0x,
            clientY: stg._g0y,
            target: stg,
            cancelable: true,
            preventDefault: function () {},
            _orbitLock: true
          });
        }
      }
      if (gesture === 'scroll' && stg._gid === ev.pointerId) {
        var ddy = ev.clientY - gestureY;
        gestureY = ev.clientY;
        scrollDelivered(ddy);
        if (ev.cancelable) ev.preventDefault();
        return;
      }
      if (!pts[ev.pointerId]) return;
      pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var now = performance.now();
      if (pinch && count() >= 2) {
        var ps = pinchState();
        // pan with the pinch midpoint, then zoom about it
        var fpp = feetPerPx();
        if (inspectOrbiting()) {
          iPanX -= (ps.x - pinch.x) * fpp;
          iPanY += (ps.y - pinch.y) * fpp;
        } else {
          panX -= (ps.x - pinch.x) * fpp;
          panY += (ps.y - pinch.y) * fpp;
        }
        pinch.x = ps.x; pinch.y = ps.y;
        zoomAt(pinch.zoom * ps.d / pinch.d, ps.x, ps.y);
        return;
      }
      if (!dragging) return;
      if (ev.cancelable) ev.preventDefault();
      var dx = ev.clientX - lastX;
      var dy = ev.clientY - lastY;
      var dtm = Math.max(1, now - lastT);
      if (panDrag) {
        var fp = feetPerPx();
        if (inspectOrbiting()) { iPanX -= dx * fp; iPanY += dy * fp; applyInspectOrbit(); }
        else { panX -= dx * fp; panY += dy * fp; applyCamera(); }
        lastX = ev.clientX; lastY = ev.clientY; lastT = now; lastInput = now; velocity = 0; elevVel = 0;
        render();
        return;
      }
      /* Follow-finger: drag left moves the model surface left (grab the rig).
         Vertical: drag down lifts the camera (grab the top, pull it toward you). */
      var da = -dx * (Math.PI * 2) / Math.max(320, w * 1.6) / Math.sqrt(zoom);
      var de = dy * Math.PI / Math.max(300, h * 1.6) / Math.sqrt(zoom);
      if (inspectOrbiting()) {
        iYaw += da;
        iElev += de;
        iVelY = iVelY * 0.6 + (da / (dtm / 1000)) * 0.4;
        iVelE = iVelE * 0.6 + (de / (dtm / 1000)) * 0.4;
        applyInspectOrbit();
        render();
      } else {
        camAz += da;
        if (!inspectKind) {
          ELEV += de;
          applyCamera();
          elevVel = elevVel * 0.6 + (de / (dtm / 1000)) * 0.4;
        }
        velocity = velocity * 0.6 + (da / (dtm / 1000)) * 0.4;
        if (reduceMotion || zoom > 1.02 || Math.abs(de) > 0.0005) render();
      }
      lastX = ev.clientX; lastY = ev.clientY; lastT = now; lastInput = now;
    }
    function up(ev) {
      delete ctlPending[ev.pointerId];
      if (gesture === 'scroll' && stg._gid === ev.pointerId) {
        delete pts[ev.pointerId];
        gesture = null;
        dragging = false;
        try { stg.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        return;
      }
      if (gesture === 'pending' && stg._gid === ev.pointerId) gesture = null;
      if (!pts[ev.pointerId]) return;
      delete pts[ev.pointerId];
      try { stg.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      lastInput = performance.now();
      if (pinch) {
        if (count() < 2) { pinch = null; velocity = 0; }
        // one finger left after a pinch: let it keep spinning from here
        var k = Object.keys(pts)[0];
        if (k) { dragging = true; lastX = pts[k].x; lastY = pts[k].y; lastT = lastInput; }
        update();
        return;
      }
      if (!dragging) return;
      dragging = false;
      var moved = Math.hypot(ev.clientX - (stg._r360sx || ev.clientX), ev.clientY - (stg._r360sy || ev.clientY));
      var tapped = moved < 10;
      if (tapped && ev.pointerType !== 'mouse' && performance.now() - (stg._r360dn || 0) < 300) {
        if (stg._r360dt) {
          lastTap = 0; velocity = 0; elevVel = 0;
          stg.classList.remove('r360-grab');
          resetZoom();
          return;
        }
        lastTap = performance.now(); lastTapX = ev.clientX; lastTapY = ev.clientY;
      } else lastTap = 0;
      if (tapped && cardHot) {
        closeCard();
        stg.classList.remove('r360-grab');
        update();
        return;
      }
      if (tapped && tryPartTap(ev)) {
        velocity = 0;
        stg.classList.remove('r360-grab');
        update();
        return;
      }
      if (lastInput - lastT > 90) { velocity = 0; elevVel = 0; iVelY = 0; iVelE = 0; }
      velocity = Math.max(-4, Math.min(4, velocity));
      elevVel = Math.max(-2, Math.min(2, elevVel));
      iVelY = Math.max(-4, Math.min(4, iVelY));
      iVelE = Math.max(-2, Math.min(2, iVelE));
      if (reduceMotion) { velocity = 0; elevVel = 0; iVelY = 0; iVelE = 0; }
      stg.classList.remove('r360-grab');
      update();
    }
    stg.addEventListener('pointerdown', down);
    stg.addEventListener('pointermove', move);
    stg.addEventListener('pointerup', up);
    stg.addEventListener('pointercancel', up);
    stg.addEventListener('lostpointercapture', function (ev) { if (ev.target === stg && pts[ev.pointerId]) up(ev); });
    // v130: keep every drag inside the 3D view. No native image drag / ghost
    // image, no long-press callout or context menu, no page scroll or iOS
    // page-pinch from a touch that started on the viewer.
    function stopDefault(ev) {
      if (mode !== '360') return;
      if (ev.target.closest && ev.target.closest('.r360-ctl, .r360-toggle, .r360-zoom, .r360-pad, .r360-pads, .r360-height, .r360-zreset, .r360-tilt, .r360-fs, .r360-save, .r360-parts, .r360-hot, .r360-card')) return;
      if (ev.cancelable) ev.preventDefault();
    }
    ['dragstart', 'selectstart', 'contextmenu', 'gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) {
      stg.addEventListener(t, stopDefault, { capture: true });
    });
    stg.addEventListener('touchmove', function (ev) {
      if (mode !== '360' || !ev.cancelable) return;
      if (ev.target.closest && ev.target.closest('.r360-ctl, .r360-toggle, .r360-zoom, .r360-pad, .r360-pads, .r360-height, .r360-zreset, .r360-tilt, .r360-fs, .r360-save, .r360-parts, .r360-hot, .r360-card')) return;
      /* A vertical swipe on a delivered load scrolls the page. Do not
         cancel that gesture. Orbit and pinch still take the touch. */
      if (pageScrollViewer() && !pinch && gesture !== null) {
        if (gesture === 'scroll') ev.preventDefault();
        return;
      }
      ev.preventDefault();
    }, { passive: false, capture: true });
    stg.addEventListener('click', function (ev) {
      if (stg._r360noClick && performance.now() < stg._r360noClick) { ev.preventDefault(); ev.stopPropagation(); stg._r360noClick = 0; }
    }, true);
    stg.addEventListener('touchstart', function (ev) { if (ev.touches && ev.touches.length > 1) stopDefault(ev); }, { passive: false, capture: true });
    stg.addEventListener('dblclick', function (ev) {
      if (mode !== '360' || (ev.target.closest && ev.target.closest('.r360-ctl, .r360-toggle, .r360-zoom, .r360-pad, .r360-pads, .r360-height, .r360-zreset, .r360-tilt, .r360-fs, .r360-save, .r360-parts, .r360-hot, .r360-card'))) return;
      resetZoom();
    });
    // Desktop: wheel zooms whenever the pointer is over the cvs.
    // preventDefault so the page does not also scroll. Trackpad pinch
    // (ctrlKey) uses a slightly faster factor.
    stg.addEventListener('wheel', function (ev) {
      if (mode !== '360') return;
      if (pageScrollViewer() && !ev.ctrlKey && !ev.metaKey) {
        scrollDelivered(-ev.deltaY);
        ev.preventDefault();
        return;
      }
      ev.preventDefault();
      var dy = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
      zoomAt(zoom * Math.exp(-dy * (ev.ctrlKey || ev.metaKey ? 0.01 : 0.0022)), ev.clientX, ev.clientY);
    }, { passive: false });
    // Reset view + fullscreen sit in a top-left edge cluster (not over the rig).
    var edgeBar = document.createElement('div');
    edgeBar.className = 'r360-edge';
    var zreset = document.createElement('button');
    zreset.type = 'button';
    zreset.className = 'r360-zreset';
    zreset.setAttribute('data-z', 'reset');
    zreset.setAttribute('aria-label', 'Reset view');
    zreset.textContent = 'Reset view';
    edgeBar.appendChild(zreset);
    stg.appendChild(edgeBar);
    zreset.addEventListener('click', function () { resetView(true); });
    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'r360-save';
    saveBtn.setAttribute('aria-label', 'Save picture of the rig');
    saveBtn.textContent = 'Save picture';
    stg.appendChild(saveBtn);
    saveBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      savePicture({});
    });
    var partsBar = document.createElement('div');
    partsBar.className = 'r360-parts';
    partsBar.setAttribute('role', 'group');
    partsBar.setAttribute('aria-label', 'Open parts');
    partsBar.innerHTML =
      '<button type="button" data-part="tailgate" aria-pressed="false">Tailgate</button>' +
      '<button type="button" data-part="toolbox" aria-pressed="false">Toolbox</button>' +
      '<button type="button" data-part="hood" aria-pressed="false" aria-label="Open the hood">Hood</button>' +
      '<button type="button" data-part="doors" aria-pressed="false" aria-label="Open the cab doors">Doors</button>' +
      '<button type="button" data-cabin aria-pressed="false" aria-label="Cabin lights">Cabin light</button>' +
      '<div class="r360-rear" role="radiogroup" aria-label="Rear: Seats or Bed">' +
        '<span class="r360-rear-lbl">Rear:</span>' +
        '<button type="button" data-rear="seats" aria-pressed="true">Seats</button>' +
        '<button type="button" data-rear="bed" aria-pressed="false">Bed</button>' +
      '</div>' +
      '<button type="button" data-part="lock" aria-pressed="false" aria-label="Coupler lock: take the S5 box off or put it back">Coupler lock</button>' +
      '<button type="button" data-part="plug" aria-pressed="false" aria-label="Show the bed electrical hookup">Plug</button>' +
      '<button type="button" data-specs aria-pressed="false" aria-label="Show spec dots">Specs</button>';
    if (!standalone) {
      stg.appendChild(partsBar);
    }
    partsBar.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-part]');
      if (b) { closeCard(); toggleInspect(b.getAttribute('data-part')); return; }
      if (ev.target.closest('button[data-cabin]')) {
        cabinWanted = !cabinWanted;
        applyPartPose(inspectOpen);
        if (shown) render();
        updatePartButtons();
        return;
      }
      var rb = ev.target.closest('button[data-rear]');
      if (rb) { setRearMode(rb.getAttribute('data-rear'), true); return; }
      if (ev.target.closest('button[data-specs]')) setSpecs(!specsOn, true);
    });
    function updatePartButtons() {
      var truckOn = !(subject === 'trailer');
      var trailOn = !(subject === 'truck');
      var map = { tailgate: truckOn, toolbox: trailOn, hood: truckOn, doors: truckOn, lock: subject === 'trailer', plug: truckOn };
      var btns = partsBar.querySelectorAll('button[data-part]');
      for (var i = 0; i < btns.length; i++) {
        var kind = btns[i].getAttribute('data-part');
        var on = !!map[kind];
        btns[i].hidden = !on;
        var open = inspectKind === kind && inspectOpen > 0.5;
        btns[i].setAttribute('aria-pressed', open ? 'true' : 'false');
        if (kind === 'lock') btns[i].textContent = open ? 'Lock coupler' : 'Coupler lock';
      }
      var sb = partsBar.querySelector('button[data-specs]');
      if (sb) sb.setAttribute('aria-pressed', specsOn ? 'true' : 'false');
      var cb = partsBar.querySelector('button[data-cabin]');
      if (cb) {
        cb.hidden = subject === 'trailer';
        cb.setAttribute('aria-pressed', (cabinWanted || (inspectKind === 'doors' && inspectOpen > 0.5)) ? 'true' : 'false');
      }
      var rearBox = partsBar.querySelector('.r360-rear');
      if (rearBox) {
        rearBox.hidden = subject === 'trailer';
        var rbtns = rearBox.querySelectorAll('button[data-rear]');
        for (var ri = 0; ri < rbtns.length; ri++) {
          rbtns[ri].setAttribute('aria-pressed', rbtns[ri].getAttribute('data-rear') === rearMode ? 'true' : 'false');
        }
      }
    }

    /* v135 spec hotspots: small dots on the rig that open a compact card.
       A drag that starts on a dot still orbits; tap a dot to open, tap
       anywhere else or X to close. 'Specs' shows or hides the dots. */
    var SPECS_KEY = 'blackram_rig_specs';
    var specsOn = true;
    try { specsOn = localStorage.getItem(SPECS_KEY) !== '0'; } catch (e) { specsOn = true; }
    var hotLayer = document.createElement('div');
    hotLayer.className = 'r360-hots';
    stg.appendChild(hotLayer);
    var hots = rig.hotspots.map(function (h) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'r360-hot';
      b.setAttribute('data-hot', h.id);
      b.setAttribute('aria-label', 'Specs: ' + h.t);
      hotLayer.appendChild(b);
      return { h: h, el: b, p: new THREE.Vector3(h.p[0], h.p[1], h.p[2]), n: h.n ? new THREE.Vector3(h.n[0], h.n[1], h.n[2]) : null, x: 0, y: 0, on: false };
    });
    var card = document.createElement('div');
    card.className = 'r360-card';
    card.setAttribute('role', 'dialog');
    card.hidden = true;
    stg.appendChild(card);
    var cardHot = null;
    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function openCard(id) {
      var hs = null;
      hots.forEach(function (x) { if (x.h.id === id) hs = x; });
      if (!hs) return;
      cardHot = hs;
      card.innerHTML = '<button type="button" class="r360-card-x" aria-label="Close">X</button>' +
        '<div class="r360-card-t">' + esc(hs.h.t) + '</div><ul>' +
        hs.h.l.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
      card.setAttribute('aria-label', hs.h.t);
      card.hidden = false;
      hots.forEach(function (x) { x.el.classList.toggle('is-open', x === hs); });
      placeCard();
    }
    function closeCard() {
      if (!cardHot) return;
      cardHot = null;
      card.hidden = true;
      hots.forEach(function (x) { x.el.classList.remove('is-open'); });
    }
    card.addEventListener('click', function (ev) { if (ev.target.closest('.r360-card-x')) closeCard(); });
    hotLayer.addEventListener('click', function (ev) {
      var b = ev.target.closest('.r360-hot');
      if (!b) return;
      var id = b.getAttribute('data-hot');
      if (cardHot && cardHot.h.id === id) closeCard(); else openCard(id);
    });
    function setSpecs(on, save) {
      specsOn = !!on;
      stg.toggleAttribute('data-r360-specs', specsOn);
      if (!specsOn) closeCard();
      if (save) { try { localStorage.setItem(SPECS_KEY, specsOn ? '1' : '0'); } catch (e) { /* ignore */ } }
      updatePartButtons();
      updateHotspots();
    }
    function hotVisible(h) {
      return h.subj.split(' ').indexOf(subject) >= 0;
    }
    var _hv = new THREE.Vector3(), _hn = new THREE.Vector3(), _cd = new THREE.Vector3();
    function updateHotspots() {
      if (!w || !h) return;
      rig.group.updateMatrixWorld();
      for (var i = 0; i < hots.length; i++) {
        var o = hots[i];
        var vis = specsOn && mode === '360' && hotVisible(o.h);
        if (vis) {
          _hv.copy(o.p); rig.group.localToWorld(_hv);
          if (o.n) {
            _hn.copy(o.n).transformDirection(rig.group.matrixWorld);
            _cd.copy(camera.position).sub(_hv).normalize();
            if (_hn.dot(_cd) < 0.08) vis = false;
          }
          _hv.project(camera);
          if (_hv.z > 1 || _hv.x < -1.05 || _hv.x > 1.05 || _hv.y < -1.05 || _hv.y > 1.05) vis = false;
          o.x = (_hv.x * 0.5 + 0.5) * w;
          o.y = (-_hv.y * 0.5 + 0.5) * h;
        }
        if (vis) o.el.style.transform = 'translate(' + o.x.toFixed(1) + 'px,' + o.y.toFixed(1) + 'px)';
        if (vis !== o.on) { o.on = vis; o.el.classList.toggle('is-on', vis); }
      }
      if (cardHot) {
        if (!cardHot.on) closeCard(); else placeCard();
      }
    }
    function placeCard() {
      if (!cardHot) return;
      var cw = card.offsetWidth, ch = card.offsetHeight;
      var x = cardHot.x + 14, y = cardHot.y - ch / 2;
      if (x + cw > w - 6) x = cardHot.x - cw - 14;
      x = Math.max(6, Math.min(w - cw - 6, x));
      y = Math.max(6, Math.min(h - ch - 6, y));
      card.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    }
    updatePartButtons();
    // Arrows / left stick move the CAMERA around a fixed rig (azimuth / polar tilt),
    // never the turntable. Keyboard: a tap eases one step; press and hold keeps moving.
    // Auto-spin pauses while used. Polar tilt stays above the ground.
    var ROT = 1.85, TILT = THREE.MathUtils.degToRad(36); // per second while held
    var STEP = { left: [-0.26, 0], right: [0.26, 0], up: [0, THREE.MathUtils.degToRad(6)], down: [0, -THREE.MathUtils.degToRad(6)] };
    var ZOOM_LN = 0.9; // zoom *= exp(ZOOM_LN * dt) while a shoulder is held
    // Keyboard arrows still move the camera (tap eases one step; hold
    // keeps going). On-screen joystick pads were removed; orbit, pan
    // and zoom are direct gestures on the canvas.
    var ctlAxes = { ox: 0, oy: 0, px: 0, py: 0, hy: 0, z: 0, key: null };
    function syncHeld() {
      var da = ctlAxes.ox * ROT, de = -ctlAxes.oy * TILT, dp = -ctlAxes.hy * PED_RATE, dz = ctlAxes.z;
      if (ctlAxes.key) {
        da += ctlAxes.key.da; de += ctlAxes.key.de; dp += ctlAxes.key.dp;
      }
      held = (da || de || dp || dz) ? { da: da, de: de, dp: dp, dz: dz, dpx: 0, dpy: 0 } : null;
    }
    function rate(d) {
      return {
        da: d === 'left' ? ROT : d === 'right' ? -ROT : 0,
        de: d === 'up' ? TILT : d === 'down' ? -TILT : 0,
        dp: d === 'rise' ? PED_RATE : d === 'drop' ? -PED_RATE : 0
      };
    }
    function clampArrowElev(el) {
      var d = baseDist / Math.max(ZOOM_MIN, zoom) * (1 + 0.3 * Math.sin(el) * Math.sin(el));
      var minSin = (0.8 - 2.4) / Math.max(8, d);
      var minE = Math.asin(Math.max(-0.99, Math.min(0.99, minSin)));
      minE = Math.max(minE, THREE.MathUtils.degToRad(2));
      return Math.max(minE, Math.min(THREE.MathUtils.degToRad(80), el));
    }
    function clampInspectArrowElev(el) {
      var d = (iDist || 18) / Math.max(ZOOM_MIN, zoom);
      var minSin = (0.8 - (iLook.y || 4)) / Math.max(4, d);
      var minE = Math.asin(Math.max(-0.99, Math.min(0.99, minSin)));
      return Math.max(minE, Math.min(I_ELEV_MAX, el));
    }
    function stepArrowAnim(now) {
      if (!arrowAnim) return;
      var u = Math.min(1, (now - arrowAnim.start) / arrowAnim.dur);
      var e = easeInOut(u);
      pedY = arrowAnim.fromP + (arrowAnim.toP - arrowAnim.fromP) * e;
      if (arrowAnim.inspect) {
        iYaw = arrowAnim.fromY + wrapDelta(arrowAnim.fromY, arrowAnim.toY) * e;
        iElev = arrowAnim.fromE + (arrowAnim.toE - arrowAnim.fromE) * e;
        applyInspectOrbit();
      } else {
        camAz = arrowAnim.fromY + wrapDelta(arrowAnim.fromY, arrowAnim.toY) * e;
        ELEV = arrowAnim.fromE + (arrowAnim.toE - arrowAnim.fromE) * e;
        applyCamera();
      }
      if (u >= 1) arrowAnim = null;
    }
    function step(d) {
      var isPed = d === 'rise' || d === 'drop';
      var da = isPed ? 0 : STEP[d][0], de = isPed ? 0 : STEP[d][1];
      var dp = d === 'rise' ? PED_STEP : d === 'drop' ? -PED_STEP : 0;
      var dur = reduceMotion ? 0 : 240;
      velocity = 0; elevVel = 0; iVelY = 0; iVelE = 0;
      lastInput = performance.now();
      var fromP = (arrowAnim && arrowAnim.toP != null) ? arrowAnim.toP : pedY;
      var toP = clampPedestal(fromP + dp);
      var insp = inspectOrbiting() || inspectFramed;
      if (insp) {
        var toY = (arrowAnim && arrowAnim.inspect ? arrowAnim.toY : iYaw) + da;
        var toE = clampInspectArrowElev((arrowAnim && arrowAnim.inspect ? arrowAnim.toE : iElev) + de);
        if (!dur) {
          arrowAnim = null;
          iYaw = toY; iElev = toE; pedY = toP;
          applyInspectOrbit(); render(); update();
          return;
        }
        arrowAnim = { start: performance.now(), dur: dur, inspect: true, fromY: iYaw, toY: toY, fromE: iElev, toE: toE, fromP: pedY, toP: toP };
        update();
        return;
      }
      var toA = (arrowAnim && !arrowAnim.inspect ? arrowAnim.toY : camAz) + da;
      var toEl = clampArrowElev((arrowAnim && !arrowAnim.inspect ? arrowAnim.toE : ELEV) + de);
      if (!dur) {
        arrowAnim = null;
        camAz = toA; ELEV = toEl; pedY = toP;
        applyCamera(); render(); update();
        return;
      }
      arrowAnim = { start: performance.now(), dur: dur, inspect: false, fromY: camAz, toY: toA, fromE: ELEV, toE: toEl, fromP: pedY, toP: toP };
      update();
    }
    var holdBtn = null, holdTimer = 0;
    function endHold() {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
      if (holdBtn) holdBtn.classList.remove('is-held');
      holdBtn = null;
      ctlAxes.key = null;
      syncHeld();
      lastInput = performance.now();
      update();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        ctlAxes.ox = ctlAxes.oy = ctlAxes.px = ctlAxes.py = ctlAxes.hy = ctlAxes.z = 0;
        endHold();
      }
    });
    var ARROW_KEY = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    function heightKey(ev) {
      if (ev.key === 'PageUp' || ((ev.key === 'ArrowUp' || ev.key === 'Up') && ev.shiftKey)) return 'rise';
      if (ev.key === 'PageDown' || ((ev.key === 'ArrowDown' || ev.key === 'Down') && ev.shiftKey)) return 'drop';
      return null;
    }
    stg.addEventListener('keydown', function (ev) {
      if (mode !== '360') return;
      var d = heightKey(ev) || ((ev.shiftKey) ? null : ARROW_KEY[ev.key]);
      if (!d) return;
      ev.preventDefault();
      if (ev.repeat) return;
      step(d);
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
      var dir = d;
      holdTimer = setTimeout(function () { holdTimer = 0; ctlAxes.key = rate(dir); syncHeld(); update(); }, 260);
    });
    stg.addEventListener('keyup', function (ev) {
      if (ARROW_KEY[ev.key] || ev.key === 'PageUp' || ev.key === 'PageDown') endHold();
    });
    /* v282: small up / down buttons on the viewer edge. A tap eases the
       camera one step; holding keeps tilting. Sideways drag still orbits,
       and a vertical swipe on a delivered load still scrolls the page. */
    var tilt = document.createElement('div');
    tilt.className = 'r360-tilt';
    tilt.setAttribute('role', 'group');
    tilt.setAttribute('aria-label', 'Tilt the camera');
    function makeTiltBtn(dir, label, mark) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'r360-tilt-btn';
      b.setAttribute('data-tilt', dir);
      b.setAttribute('aria-label', label);
      b.textContent = mark;
      return b;
    }
    var tiltUp = makeTiltBtn('up', 'Tilt up', '^');
    var tiltDn = makeTiltBtn('down', 'Tilt down', 'v');
    tilt.appendChild(tiltUp);
    tilt.appendChild(tiltDn);
    stg.appendChild(tilt);
    function tiltWinUp() {
      window.removeEventListener('pointerup', tiltWinUp, true);
      window.removeEventListener('pointercancel', tiltWinUp, true);
      if (holdBtn && holdBtn.classList.contains('r360-tilt-btn')) releaseTilt(holdBtn);
    }
    function armTilt(btn, dir, ev) {
      if (ev && ev.button != null && ev.button !== 0) return;
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      if (ev && ev.pointerId != null) {
        try { btn.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      }
      if (holdBtn && holdBtn !== btn) endHold();
      holdBtn = btn;
      btn.classList.add('is-held');
      step(dir);
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
      holdTimer = setTimeout(function () {
        holdTimer = 0;
        if (holdBtn !== btn) return;
        ctlAxes.key = rate(dir);
        syncHeld();
        update();
      }, 260);
      window.addEventListener('pointerup', tiltWinUp, true);
      window.addEventListener('pointercancel', tiltWinUp, true);
    }
    function releaseTilt(btn) {
      window.removeEventListener('pointerup', tiltWinUp, true);
      window.removeEventListener('pointercancel', tiltWinUp, true);
      if (holdBtn !== btn) return;
      endHold();
    }
    [tiltUp, tiltDn].forEach(function (btn) {
      var dir = btn.getAttribute('data-tilt');
      btn.addEventListener('pointerdown', function (ev) { armTilt(btn, dir, ev); });
      btn.addEventListener('pointerup', function () { releaseTilt(btn); });
      btn.addEventListener('pointercancel', function () { releaseTilt(btn); });
      btn.addEventListener('lostpointercapture', function () { releaseTilt(btn); });
      btn.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      });
      btn.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.repeat) return;
        armTilt(btn, dir, null);
      });
      btn.addEventListener('keyup', function (ev) {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        ev.preventDefault();
        releaseTilt(btn);
      });
    });
    window.addEventListener('resize', function () { w = 0; update(); });
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(function () { w = 0; resize(); }).observe(canvasWrap);
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () { w = 0; resize(); });
    }

    // v144 fullscreen: Fullscreen API, CSS overlay fallback, Esc / button to exit.
    var cssFs = false;
    var fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className = 'r360-fs';
    fsBtn.setAttribute('aria-pressed', 'false');
    fsBtn.setAttribute('aria-label', 'Full screen');
    fsBtn.innerHTML =
      '<svg class="r360-fs-enter" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 14H5v5h5v-2H7v-3zm12 0h-2v3h-3v2h5v-5zM7 7h3V5H5v5h2V7zm7-2v2h3v3h2V5h-5z"/></svg>' +
      '<svg class="r360-fs-exit" viewBox="0 0 24 24" aria-hidden="true" hidden><path fill="currentColor" d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>' +
      '<span class="r360-fs-label" hidden>Exit</span>';
    edgeBar.appendChild(fsBtn);
    function fsNativeEl() {
      return document.fullscreenElement || document.webkitFullscreenElement || null;
    }
    function isFs() {
      return cssFs || fsNativeEl() === stg;
    }
    function applyFsClass() {
      var on = isFs();
      stg.classList.toggle('is-fs', on);
      document.documentElement.classList.toggle('r360-fs-on', on);
      fsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      fsBtn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
      var enterI = fsBtn.querySelector('.r360-fs-enter');
      var exitI = fsBtn.querySelector('.r360-fs-exit');
      var lab = fsBtn.querySelector('.r360-fs-label');
      if (enterI) enterI.hidden = on;
      if (exitI) exitI.hidden = !on;
      if (lab) lab.hidden = !on;
      if (!on) setOrbitArmed(false);
      w = 0;
      fitShadowCam();
      update();
    }
    function enterFsCss() {
      cssFs = true;
      applyFsClass();
    }
    function exitFsCss() {
      if (!cssFs) return;
      cssFs = false;
      applyFsClass();
    }
    function enterFs() {
      if (isFs()) return;
      var req = stg.requestFullscreen || stg.webkitRequestFullscreen;
      if (typeof req === 'function') {
        try {
          var p = req.call(stg);
          if (p && typeof p.then === 'function') {
            p.catch(function () { enterFsCss(); });
            return;
          }
          return;
        } catch (e) {
          enterFsCss();
          return;
        }
      }
      enterFsCss();
    }
    function exitFs() {
      var el = fsNativeEl();
      if (el) {
        var ex = document.exitFullscreen || document.webkitExitFullscreen;
        if (typeof ex === 'function') {
          try {
            var p = ex.call(document);
            if (p && p.catch) p.catch(function () {});
          } catch (e) { /* ignore */ }
        }
      }
      exitFsCss();
    }
    function toggleFs() {
      if (isFs()) exitFs(); else enterFs();
    }
    fsBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggleFs();
    });
    function onFsChange() {
      if (fsNativeEl() === stg) {
        cssFs = false;
        applyFsClass();
      } else if (!cssFs) {
        applyFsClass();
      }
    }
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    document.addEventListener('keydown', function (ev) {
      if ((ev.key === 'Escape' || ev.key === 'Esc') && isFs()) {
        ev.preventDefault();
        exitFs();
      }
    });

    applyPartPose(0);
    setSpecs(specsOn, false);
    function perf(n) {
      // Average CPU time of n synchronous renders (ms) + draw calls / triangles.
      n = n || 60;
      var t0 = performance.now();
      for (var i = 0; i < n; i++) { angle += 0.01; render(); }
      var gl = renderer.getContext(); var px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      var ms = (performance.now() - t0) / n;
      return { ms: Math.round(ms * 100) / 100, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, pixelRatio: renderer.getPixelRatio(), w: w, h: h, prCap: prCap, ftEma: Math.round(ftEma * 10) / 10 };
    }
    var cargoGroup = null;
    var fileSlug = (opts.fileSlug || opts.loadId || '').toString();
    function saveDateStamp() {
      var d = new Date();
      var m = d.getMonth() + 1, day = d.getDate();
      return '' + d.getFullYear() + (m < 10 ? '0' : '') + m + (day < 10 ? '0' : '') + day;
    }
    function saveFileSlug() {
      var s = fileSlug.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
      if (s) return s;
      return subject === 'truck' ? 'truck' : subject === 'trailer' ? 'trailer' : 'rig';
    }
    function saveFileName() {
      return 'blackram-' + saveFileSlug() + '-' + saveDateStamp() + '.png';
    }
    function angleIsOdd() {
      if (inspectKind && inspectOpen > 0.5 && inspectFramed) return true;
      var elevDeg = THREE.MathUtils.radToDeg(ELEV);
      if (elevDeg > 42 || elevDeg < 7) return true;
      var twoPi = Math.PI * 2;
      var a = ((angle % twoPi) + twoPi) % twoPi;
      var quad = a % (Math.PI / 2);
      var toAxis = Math.min(quad, Math.PI / 2 - quad);
      if (toAxis < 0.14 && Math.abs(camAz) < 0.18) return true;
      return false;
    }
    function downloadBlob(blob, filename) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { URL.revokeObjectURL(a.href); } catch (e) { /* ignore */ }
        if (a.parentNode) a.parentNode.removeChild(a);
      }, 2000);
    }
    function shareOrDownload(blob, filename) {
      var file;
      try { file = new File([blob], filename, { type: 'image/png' }); } catch (e) { file = null; }
      if (file && isIosSafari() && navigator.canShare && navigator.share) {
        var payload = { files: [file], title: 'Black Ram', text: filename };
        var can = true;
        try { can = navigator.canShare(payload); } catch (e2) { can = false; }
        if (can) {
          return navigator.share(payload).catch(function (err) {
            if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
            downloadBlob(blob, filename);
          });
        }
      }
      downloadBlob(blob, filename);
      return Promise.resolve();
    }
    function flattenSaveCanvas() {
      // Composite the transparent WebGL canvas onto an opaque dark
      // purple gradient so the PNG is RGB-friendly and shares on iPhone
      // without a checkerboard or a black hole in Messages / Photos.
      var w = cvs.width, h = cvs.height;
      var out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      var ctx = out.getContext('2d', { alpha: false });
      if (!ctx) ctx = out.getContext('2d');
      var g = ctx.createRadialGradient(
        w * 0.5, h * 0.58, Math.min(w, h) * 0.05,
        w * 0.5, h * 0.50, Math.max(w, h) * 0.78
      );
      g.addColorStop(0, '#2a2438');
      g.addColorStop(0.38, '#161322');
      g.addColorStop(0.78, '#0f0d17');
      g.addColorStop(1, '#0b0a12');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(cvs, 0, 0);
      return out;
    }
    function blobFromCanvas(el) {
      return new Promise(function (resolve, reject) {
        if (el.toBlob) {
          el.toBlob(function (b) {
            if (b) resolve(b);
            else reject(new Error('toBlob failed'));
          }, 'image/png');
        } else {
          try {
            var u = el.toDataURL('image/png');
            var bin = atob(u.split(',')[1] || '');
            var out = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
            resolve(new Blob([out], { type: 'image/png' }));
          } catch (e) { reject(e); }
        }
      });
    }
    function canvasPngBlob() {
      try {
        return blobFromCanvas(flattenSaveCanvas());
      } catch (e) {
        return blobFromCanvas(cvs);
      }
    }
    function applySaveCamera(look, elev, az, dist) {
      var se = Math.sin(elev), ce = Math.cos(elev);
      var sa = Math.sin(az), ca = Math.cos(az);
      camera.position.set(
        look.x + sa * ce * dist,
        look.y + se * dist,
        look.z + ca * ce * dist
      );
      if (camera.position.y < look.y + 0.6) camera.position.y = look.y + 0.6;
      camera.up.set(0, 1, 0);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
    }
    var _saveCorners = [];
    function subjectWorldBox() {
      // Tight box in turntable space so a diagonal 3/4 doesn't get padded
      // by the world-axis AABB, then lift the 8 corners into world space.
      var root = subject === 'truck' ? rig.truck : subject === 'trailer' ? rig.trailer : (subject === 'lt' || subject === 'lt-trailer') ? rig.ltGroup : rig.group;
      var box = new THREE.Box3();
      var v = new THREE.Vector3();
      turntable.updateMatrixWorld(true);
      function walk(obj) {
        if (!obj.visible) return;
        if (obj.isMesh && obj.geometry && !obj.isInstancedMesh) {
          var mat = obj.material && (Array.isArray(obj.material) ? obj.material[0] : obj.material);
          if (mat && mat.transparent && mat.depthWrite === false) return;
          var geo = obj.geometry;
          if (!geo.boundingBox) geo.computeBoundingBox();
          if (geo.boundingBox) {
            obj.updateWorldMatrix(false, false);
            var min = geo.boundingBox.min, max = geo.boundingBox.max;
            for (var i = 0; i < 8; i++) {
              v.set((i & 1) ? max.x : min.x, (i & 2) ? max.y : min.y, (i & 4) ? max.z : min.z);
              v.applyMatrix4(obj.matrixWorld);
              turntable.worldToLocal(v);
              box.expandByPoint(v);
            }
          }
        }
        for (var c = 0; c < obj.children.length; c++) walk(obj.children[c]);
      }
      if (root) walk(root);
      if (box.isEmpty()) return box;
      var world = new THREE.Box3();
      var min = box.min, max = box.max;
      for (var i = 0; i < 8; i++) {
        v.set((i & 1) ? max.x : min.x, (i & 2) ? max.y : min.y, (i & 4) ? max.z : min.z);
        turntable.localToWorld(v);
        world.expandByPoint(v);
      }
      world._local = box;
      return world;
    }
    function cornersFitSave(look, elev, az, dist, ndc) {
      var se = Math.sin(elev), ce = Math.cos(elev);
      var sa = Math.sin(az), ca = Math.cos(az);
      var cx = look.x + sa * ce * dist;
      var cy = look.y + se * dist;
      var cz = look.z + ca * ce * dist;
      if (cy < look.y + 0.6) cy = look.y + 0.6;
      var fx = look.x - cx, fy = look.y - cy, fz = look.z - cz;
      var flen = Math.hypot(fx, fy, fz);
      if (flen < 1e-4) return false;
      fx /= flen; fy /= flen; fz /= flen;
      var ux = 0, uy = 1, uz = 0;
      var rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux;
      var rlen = Math.hypot(rx, ry, rz);
      if (rlen < 1e-4) return false;
      rx /= rlen; ry /= rlen; rz /= rlen;
      ux = ry * fz - rz * fy; uy = rz * fx - rx * fz; uz = rx * fy - ry * fx;
      var halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      var halfH = halfV * camera.aspect;
      for (var i = 0; i < _saveCorners.length; i++) {
        var p = _saveCorners[i];
        var dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
        var z = dx * fx + dy * fy + dz * fz;
        if (z <= 0.2) return false;
        var x = (dx * rx + dy * ry + dz * rz) / (z * halfH);
        var y = (dx * ux + dy * uy + dz * uz) / (z * halfV);
        if (x < ndc.xMin || x > ndc.xMax || y < ndc.yMin || y > ndc.yMax) return false;
      }
      return true;
    }
    function saveFitDistance(look, elev, az) {
      var ndc = { xMin: -0.90, xMax: 0.90, yMin: -0.90, yMax: 0.90 };
      var fallback = (subject === 'trailer' ? 40 : subject === 'truck' ? 22 : 52);
      if (_saveCorners.length < 8) return fallback;
      var lo = 8, hi = 360;
      if (cornersFitSave(look, elev, az, lo, ndc)) return lo;
      if (!cornersFitSave(look, elev, az, hi, ndc)) return Math.max(fallback, hi);
      for (var n = 0; n < 18; n++) {
        var mid = (lo + hi) / 2;
        if (cornersFitSave(look, elev, az, mid, ndc)) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    function glMaxDim() {
      var maxTex = (renderer.capabilities && renderer.capabilities.maxTextureSize) || 4096;
      var maxRb = maxTex;
      try {
        var gl = renderer.getContext();
        if (gl && gl.MAX_RENDERBUFFER_SIZE) {
          var rb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
          if (rb) maxRb = rb;
        }
      } catch (e) { /* ignore */ }
      return Math.max(1024, Math.min(maxTex, maxRb));
    }
    function iosMajorVersion() {
      if (!isIosSafari()) return 0;
      try {
        var ua = navigator.userAgent || '';
        var m = ua.match(/OS (\d+)[_\.]/) || ua.match(/Version\/(\d+)\./);
        return m ? (parseInt(m[1], 10) || 0) : 0;
      } catch (e2) { return 0; }
    }
    function savePixelBudget() {
      // Print-sized still. 8192 px is about 27 in at 300 dpi.
      // WebKit blanks a canvas past its area cap (it does not cap each edge).
      // iOS 17 and earlier: 4096*4096. iOS 18+: 8192*8192
      // (WebKit 276145@main, March 2024). Unknown iOS stays on the old cap
      // so a save cannot come back blank. Desktop stays under ~28 MP so the
      // one-shot buffer, with MSAA, does not take down the live view.
      var edge = Math.min(8192, glMaxDim());
      var area = Math.min(edge * edge, 28000000);
      if (isIosSafari() && iosMajorVersion() < 18) area = Math.min(area, 15500000);
      return { edge: edge, area: area };
    }
    function savePixelRatios(cssW, cssH) {
      var budget = savePixelBudget();
      var longCss = Math.max(cssW, cssH);
      function clamp(p) {
        if (longCss * p > budget.edge) p = budget.edge / longCss;
        if (cssW * cssH * p * p > budget.area) p = Math.sqrt(budget.area / (cssW * cssH));
        // Stay under the cap after Math.floor on each edge.
        return Math.max(1, p * 0.99);
      }
      var full = clamp(8192 / longCss);
      var steps = [full];
      var mid = clamp(full * 0.62);
      if (mid < full * 0.85) steps.push(mid);
      // Previous save: pixel ratio 2 to 3, about 1200 px on the long side.
      // Kept as the last try when the GPU refuses the print-sized buffer.
      var dpr = window.devicePixelRatio || 1;
      var oldPr = Math.max(2, Math.min(dpr, 3));
      if (longCss * oldPr < 1200) oldPr = Math.min(3, 1200 / longCss);
      var legacy = clamp(oldPr);
      if (legacy < steps[steps.length - 1] * 0.85) steps.push(legacy);
      return steps;
    }
    function boostSaveDetail() {
      // Sharper textures and a denser shadow map for this one render.
      // Restored before the live view draws again.
      var maxAniso = 8;
      try { maxAniso = renderer.capabilities.getMaxAnisotropy() || 8; } catch (e) { /* ignore */ }
      var savedTex = [];
      var seen = [];
      function bumpTex(tex) {
        if (!tex || !tex.isTexture || tex.isRenderTargetTexture) return;
        if (seen.indexOf(tex) !== -1) return;
        seen.push(tex);
        if (tex.anisotropy === maxAniso) return;
        savedTex.push({ tex: tex, aniso: tex.anisotropy || 1 });
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
      }
      var keys = ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap', 'aoMap'];
      scene.traverse(function (o) {
        if (!o.material) return;
        var mats = [].concat(o.material);
        for (var i = 0; i < mats.length; i++) {
          if (!mats[i]) continue;
          for (var k = 0; k < keys.length; k++) bumpTex(mats[i][keys[k]]);
        }
      });
      var sh = shadowLight.shadow;
      var prevMap = sh.mapSize.x;
      var want = isIosSafari() ? 2048 : 4096;
      var map = Math.max(prevMap, Math.min(want, glMaxDim()));
      var p2 = 256;
      while (p2 * 2 <= map) p2 *= 2;
      if (p2 !== prevMap) {
        sh.mapSize.set(p2, p2);
        if (sh.map) { sh.map.dispose(); sh.map = null; }
      }
      renderer.shadowMap.needsUpdate = true;
      return function restoreDetail() {
        for (var i = 0; i < savedTex.length; i++) {
          savedTex[i].tex.anisotropy = savedTex[i].aniso;
          savedTex[i].tex.needsUpdate = true;
        }
        if (sh.mapSize.x !== prevMap) {
          sh.mapSize.set(prevMap, prevMap);
          if (sh.map) { sh.map.dispose(); sh.map = null; }
        }
        renderer.shadowMap.needsUpdate = true;
      };
    }
    function pngCrc32(bytes) {
      var table = pngCrc32.table;
      if (!table) {
        table = new Uint32Array(256);
        for (var n = 0; n < 256; n++) {
          var c = n;
          for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
          table[n] = c >>> 0;
        }
        pngCrc32.table = table;
      }
      var crc = 0xFFFFFFFF;
      for (var i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
      return (crc ^ 0xFFFFFFFF) >>> 0;
    }
    function pngChunk(type, data) {
      var out = new Uint8Array(12 + data.length);
      var len = data.length;
      out[0] = (len >>> 24) & 255; out[1] = (len >>> 16) & 255; out[2] = (len >>> 8) & 255; out[3] = len & 255;
      for (var i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
      out.set(data, 8);
      var crc = pngCrc32(out.subarray(4, 8 + data.length));
      out[8 + len] = (crc >>> 24) & 255; out[9 + len] = (crc >>> 16) & 255; out[10 + len] = (crc >>> 8) & 255; out[11 + len] = crc & 255;
      return out;
    }
    function pngWithDpi(blob, dpi) {
      // pHYs is pixels per meter. 300 dpi = 11811 px/m.
      var ppm = Math.round((dpi || 300) / 0.0254);
      function bytesOf(b) {
        if (b.arrayBuffer) return b.arrayBuffer();
        return new Promise(function (resolve, reject) {
          var fr = new FileReader();
          fr.onload = function () { resolve(fr.result); };
          fr.onerror = function () { reject(fr.error || new Error('read failed')); };
          fr.readAsArrayBuffer(b);
        });
      }
      return bytesOf(blob).then(function (buf) {
        var src = new Uint8Array(buf);
        if (src.length < 24 || src[0] !== 0x89 || src[1] !== 0x50 || src[2] !== 0x4E || src[3] !== 0x47) return blob;
        var i = 8;
        while (i + 12 <= src.length) {
          var len = src[i] * 16777216 + src[i + 1] * 65536 + src[i + 2] * 256 + src[i + 3];
          var type = String.fromCharCode(src[i + 4], src[i + 5], src[i + 6], src[i + 7]);
          if (type === 'pHYs') return blob;
          if (type === 'IHDR') {
            var after = i + 12 + len;
            var phys = new Uint8Array(9);
            phys[0] = (ppm >>> 24) & 255; phys[1] = (ppm >>> 16) & 255; phys[2] = (ppm >>> 8) & 255; phys[3] = ppm & 255;
            phys[4] = phys[0]; phys[5] = phys[1]; phys[6] = phys[2]; phys[7] = phys[3];
            phys[8] = 1;
            var chunk = pngChunk('pHYs', phys);
            var out = new Uint8Array(src.length + chunk.length);
            out.set(src.subarray(0, after), 0);
            out.set(chunk, after);
            out.set(src.subarray(after), after + chunk.length);
            return new Blob([out], { type: 'image/png' });
          }
          if (type === 'IEND') break;
          i += 12 + len;
        }
        return blob;
      }).catch(function () { return blob; });
    }
    function savePicture(saveOpts) {
      saveOpts = saveOpts || {};
      var filename = saveFileName();
      var snap = {
        angle: angle, camAz: camAz, ELEV: ELEV, zoom: zoom,
        panX: panX, panY: panY, pedY: pedY,
        inspectKind: inspectKind, inspectOpen: inspectOpen, inspectFramed: inspectFramed,
        lastInput: lastInput, pr: renderer.getPixelRatio(), w: w, h: h
      };
      var odd = angleIsOdd();
      var useAng = odd ? -0.62 : angle;
      var useAz = odd ? 0 : camAz;
      var useElev = odd ? THREE.MathUtils.degToRad(13) : ELEV;
      stg.classList.add('r360-saving');
      saveLock = true;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      lastInput = 1e15;
      velocity = 0; elevVel = 0;
      anim = null; camHold = null; arrowAnim = null;
      inspectFramed = false;
      // Keep part pose (open doors, etc.) but leave inspect orbit.
      angle = useAng;
      camAz = useAz;
      ELEV = useElev;
      turntable.rotation.y = angle;
      var prevW = w, prevH = h;
      var cssW = prevW, cssH = prevH;
      if (!cssW || !cssH) {
        var br = canvasWrap.getBoundingClientRect();
        cssW = Math.max(1, Math.round(br.width));
        cssH = Math.max(1, Math.round(br.height));
      }
      camera.aspect = cssW / Math.max(1, cssH);
      camera.updateProjectionMatrix();
      var box = subjectWorldBox();
      var look = new THREE.Vector3();
      _saveCorners.length = 0;
      if (box && !box.isEmpty()) {
        var src = box._local || box;
        var min = src.min, max = src.max;
        var lc = new THREE.Vector3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
        turntable.localToWorld(lc);
        look.copy(lc);
        for (var ci = 0; ci < 8; ci++) {
          var cv = new THREE.Vector3(
            (ci & 1) ? max.x : min.x,
            (ci & 2) ? max.y : min.y,
            (ci & 4) ? max.z : min.z
          );
          turntable.localToWorld(cv);
          _saveCorners.push(cv);
        }
      } else {
        look.set(0, 4.6, 0);
      }
      var dist = saveFitDistance(look, useElev, useAz);
      applySaveCamera(look, useElev, useAz, dist);
      var restoreDetail = null;
      var flat = null;
      function restore() {
        saveLock = false;
        stg.classList.remove('r360-saving');
        angle = snap.angle;
        camAz = snap.camAz;
        ELEV = snap.ELEV;
        zoom = snap.zoom;
        panX = snap.panX;
        panY = snap.panY;
        pedY = snap.pedY;
        inspectKind = snap.inspectKind;
        inspectOpen = snap.inspectOpen;
        inspectFramed = snap.inspectFramed;
        lastInput = snap.lastInput;
        turntable.rotation.y = angle;
        if (inspectKind && inspectOpen > 0) applyPartPose(inspectOpen);
        renderer.setPixelRatio(snap.pr);
        w = 0;
        resize();
        if (inspectFramed && inspectKind) {
          try { applyInspectOrbit(); } catch (e) { applyCamera(); }
        } else {
          applyCamera();
        }
        render();
        update();
      }
      try {
        restoreDetail = boostSaveDetail();
        var steps = savePixelRatios(cssW, cssH);
        for (var si = 0; si < steps.length; si++) {
          var pr = steps[si];
          renderer.setPixelRatio(pr);
          renderer.setSize(cssW, cssH, false);
          var gl = renderer.getContext();
          if (!gl || (gl.isContextLost && gl.isContextLost())) break;
          var wantW = Math.max(1, Math.floor(cssW * pr));
          var wantH = Math.max(1, Math.floor(cssH * pr));
          var bw = gl.drawingBufferWidth || cvs.width;
          var bh = gl.drawingBufferHeight || cvs.height;
          // A clamped buffer must not be scaled up into a bigger PNG.
          if (bw < wantW * 0.98 || bh < wantH * 0.98) continue;
          renderer.shadowMap.needsUpdate = true;
          renderer.render(scene, camera);
          var shot = null;
          try { shot = flattenSaveCanvas(); } catch (eShot) { shot = null; }
          if (shot && shot.width >= wantW * 0.98 && shot.height >= wantH * 0.98) {
            flat = shot;
            break;
          }
        }
      } catch (eSave) { flat = null; }
      try { if (restoreDetail) restoreDetail(); } catch (eDet) { /* ignore */ }
      try { restore(); } catch (eRes) { saveLock = false; }
      if (!flat) return Promise.reject(new Error('Could not save picture'));
      return blobFromCanvas(flat).then(function (blob) {
        return pngWithDpi(blob, 300);
      }).then(function (blob) {
        var out = { filename: filename, blob: blob, width: flat.width, height: flat.height, odd: odd };
        var done = saveOpts.skipShare ? Promise.resolve() : shareOrDownload(blob, filename);
        return Promise.resolve(done).then(function () { return out; });
      });
    }


    var ro = null;
    if (window.ResizeObserver && stg) {
      ro = new ResizeObserver(function () {
        var rw = Math.round(stg.clientWidth), rh = Math.round(stg.clientHeight);
        if (rh < 40 || (rw === w && rh === h)) return;
        w = 0;
        resize();
      });
      ro.observe(stg);
    }

    var api = {
      perf: perf,
      toggleHood: function () { toggleInspect('hood'); },
      toggleLock: function () { toggleInspect('lock'); },
      specs: function (on) { setSpecs(on, false); },
      setRearMode: function (mode) { setRearMode(mode, false); },
      getRearMode: function () { return rearMode; },
      openSpec: function (id) { openCard(id); },
      closeSpec: function () { closeCard(); },
      hotspots: function () { return hots.filter(function (o) { return o.on; }).map(function (o) { return { id: o.h.id, x: Math.round(o.x), y: Math.round(o.y) }; }); },
      update: update,
      setSubject: function (sub) {
        if (sub === 'lt' || sub === 'lt-trailer' || sub === 'rig' || sub === 'truck' || sub === 'trailer') subject = sub;
        var t = subject === 'trailer', k = subject === 'truck';
        var ltOn = subject === 'lt' || subject === 'lt-trailer';
        rig.group.visible = !ltOn;
        if (rig.ltGroup) {
          rig.ltGroup.visible = ltOn;
          if (rig.ltVan) rig.ltVan.visible = subject === 'lt-trailer';
          rig.ltGroup.position.x = subject === 'lt-trailer' ? rig.ltVanOffset : rig.ltOffset;
        }
        rig.truck.visible = !t && !ltOn;
        rig.trailer.visible = !k && !ltOn;
        rig.group.position.x = t ? rig.trailerOffset : k ? rig.truckOffset : rig.rigOffset;
        if (rig.trailer && !cargoGroup) rig.trailer.position.x = 0;
        // Hitched (Rig): chains and breakaway to the truck. Parked (Trailer): chains
        // hang, cable coiled, S5 lock on the coupler.
        rig.hitchedOnly.forEach(function (o) { o.visible = !t; });
        rig.parkedOnly.forEach(function (o) { o.visible = t; });
        if (rig.jackLegs) {
          var jy = t ? rig.jackYDown : rig.jackYUp;
          rig.jackLegs.forEach(function (d) { d.position.y = jy; });
        }
        if (rig.jackBlobs) rig.jackBlobs.forEach(function (b) { b.visible = t; });
        if (typeof closeCard === 'function') closeCard();
        fitShadowCam();
        renderer.shadowMap.needsUpdate = true;
        zoom = 1; panX = 0; panY = 0; ELEV = ELEV0; camAz = 0; pedY = 0;
        arrowAnim = null;
        closeInspect(true);
        updatePartButtons();
        w = 0;
        if (shown) { render(); }
        update();
      },
      resize: function () { w = 0; resize(); },
      zoomTo: function (z, cx, cy) { zoomAt(z, cx, cy); },
      resetZoom: resetZoom,
      resetView: function () { resetView(true); },
      getZoom: function () { return zoom; },
      getTilt: function () { return THREE.MathUtils.radToDeg(ELEV); },
      getPedestal: function () { return pedY; },
      inspectState: function () { return { kind: inspectKind, open: inspectOpen, framed: inspectFramed, pedY: pedY }; },
      framePoint: function (x, y, z, dist, yawDeg, elevDeg) {
        lastInput = 1e15;
        turntable.rotation.y = angle;
        turntable.updateMatrixWorld(true);
        var p = new THREE.Vector3(x, y, z);
        rig.group.localToWorld(p);
        var yaw = THREE.MathUtils.degToRad(yawDeg != null ? yawDeg : 35);
        var el = THREE.MathUtils.degToRad(elevDeg != null ? elevDeg : 22);
        var d = dist != null ? dist : 5;
        camera.position.set(p.x + Math.sin(yaw) * Math.cos(el) * d, p.y + Math.sin(el) * d, p.z + Math.cos(yaw) * Math.cos(el) * d);
        camera.lookAt(p);
        camera.updateProjectionMatrix();
        render();
      },
      idleMs: function () { return performance.now() - lastInput; },
      getPan: function () { return [panX, panY]; },
      setAngle: function (a) { angle = a; lastInput = performance.now(); render(); },
      getAngle: function () { return angle; },
      jackInfo: function () {
        var d = rig.jackLegs && rig.jackLegs[0];
        if (!d) return null;
        return { footY: d.position.y, yDown: rig.jackYDown, yUp: rig.jackYUp, x: d.parent.position.x, z: d.parent.position.z, groupX: rig.group.position.x };
      },
      fitCargo: function (opts) {
        opts = opts || {};
        cargoFit = opts;
        if (opts.angle != null) angle = opts.angle;
        if (opts.az != null) camAz = opts.az;
        if (opts.elev != null) ELEV = THREE.MathUtils.degToRad(Math.max(6, Math.min(85, opts.elev)));
        panX = 0; panY = 0; pedY = 0;
        lastInput = performance.now();
        if (!w || !h) resize();
        var filled = searchFillPose(camAz);
        if (filled) {
          ELEV = filled.elev;
          camAz = filled.az;
          zoom = filled.zoom;
        } else {
          zoom = searchFitZoom(ELEV, camAz);
        }
        applyCamera();
        render();
        update();
      },
      setView: function (opts) {
        opts = opts || {};
        if (opts.angle != null) angle = opts.angle;
        if (opts.az != null) camAz = opts.az;
        if (opts.zoom != null) zoom = clampZoom(opts.zoom);
        if (opts.panX != null) panX = opts.panX;
        if (opts.panY != null) panY = opts.panY;
        if (opts.elev != null) ELEV = THREE.MathUtils.degToRad(opts.elev);
        if (opts.pedY != null) pedY = clampPedestal(opts.pedY);
        lastInput = performance.now();
        if (shown) { if (inspectFramed) applyInspectOrbit(); else applyCamera(); render(); }
        update();
      },
      info: function () { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, running: !!raf }; },
      pause: function (p) { lastInput = p ? 1e15 : -1e9; update(); },
      toggleTailgate: function () { toggleInspect('tailgate'); },
      // Open or close a part (tailgate, toolbox, hood) without stealing the camera, for close-up shots.
      setPartOpen: function (kind, open) {
        anim = null; camHold = null;
        inspectFramed = false;
        inspectKind = open ? (kind || 'tailgate') : null;
        inspectOpen = open ? 1 : 0;
        applyPartPose(open ? 1 : 0);
        inspectKind = null; // keep the pose; don't enter inspect orbit
        inspectFramed = false;
        if (typeof updatePartButtons === 'function') updatePartButtons();
        setInspectAttr();
        render();
      },
      snapInspect: function (kind, yawDeg, elevDeg, z) {
        kind = kind || 'tailgate';
        camHold = null; anim = null;
        inspectKind = kind; inspectOpen = 1; inspectFramed = true;
        applyPartPose(1);
        angle = inspectPose(kind, 0).angle;
        turntable.rotation.y = angle;
        zoom = (z != null) ? clampZoom(z) : 1;
        syncInspectOrbitFromPose();
        if (yawDeg != null) iYaw = THREE.MathUtils.degToRad(yawDeg);
        if (elevDeg != null) iElev = THREE.MathUtils.degToRad(elevDeg);
        applyInspectOrbit(); render(); updatePartButtons(); setInspectAttr();
      },
      toggleToolbox: function () { toggleInspect('toolbox'); },
      framePart: function (kind) {
        camHold = kind;
        lastInput = 1e15;
        applyHeldCam();
        render();
      },
      closeInspect: closeInspect,
      inspecting: function () { return inspectKind; },
      inspectOpen: function () { return inspectOpen; },
      shadows: function () {
        var sh = shadowLight.shadow;
        var nCast = 0, nRecv = 0, nMesh = 0;
        scene.traverse(function (o) {
          if (!(o.isMesh || o.isInstancedMesh)) return;
          nMesh++;
          if (o.castShadow) nCast++;
          if (o.receiveShadow) nRecv++;
        });
        return {
          enabled: !!renderer.shadowMap.enabled,
          type: renderer.shadowMap.type,
          autoUpdate: !!renderer.shadowMap.autoUpdate,
          lightCast: !!shadowLight.castShadow,
          mapSize: sh.mapSize.x,
          catcherReceive: !!catcher.receiveShadow,
          floorReceive: !!floor.receiveShadow,
          apple: !!appleShadows,
          webgl2: !!(renderer.capabilities && renderer.capabilities.isWebGL2),
          maxTexture: (renderer.capabilities && renderer.capabilities.maxTextureSize) || 0,
          meshes: nMesh, casting: nCast, receiving: nRecv
        };
      }
      ,
      savePicture: function (o) { return savePicture(o || {}); },
      setCargo: function (spec) {
        if (cargoGroup) {
          if (cargoGroup.parent) cargoGroup.parent.remove(cargoGroup);
          cargoGroup = null;
        }
        if (rig.trailer) rig.trailer.position.x = spec ? 2.2 : 0;
        if (!spec) { render(); return; }
        var C = window.BlackRamCargo;
        if (!C || !C.build) return;
        cargoGroup = C.build(THREE, spec, rig.deck || {});
        if (cargoGroup) {
          (rig.trailer || rig.group).add(cargoGroup);
          cargoGroup.traverse(function (o) {
            if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
          });
        }
        render();
      },
      measure: function () {
        var C = window.BlackRamCargo;
        function part(root, pred) {
          if (!C || !C.bounds || !C.pack || !root) return { empty: true, meshes: 0, nan: 1 };
          return C.pack(C.bounds(THREE, root, pred));
        }
        var axleF = null, axleR = null;
        rig.truck.traverse(function (o) {
          if (!o.userData) return;
          if (o.userData.dim === 'axleF') axleF = o;
          if (o.userData.dim === 'axleR') axleR = o;
        });
        var wb = (axleF && axleR) ? Math.abs(axleF.position.x - axleR.position.x) : rig.wheelbase;
        return {
          cargo: (cargoGroup && C && C.measure) ? C.measure(THREE, cargoGroup, rig.deck) : null,
          truck: part(subject === 'lt' || subject === 'lt-trailer' ? rig.lt : rig.truck, function (o) { return !(o.userData && o.userData.dimSkip); }),
          lt: part(rig.lt, function () { return true; }),
          ltTrailer: part(rig.ltGroup, function () { return true; }),
          bed: part(rig.truck, function (o) { return o.userData && o.userData.dim === 'bed'; }),
          deck: part(rig.trailer, function (o) { return o.userData && o.userData.dim === 'deck'; }),
          wheelbase: wb,
          gooseneck: Math.abs(rig.deck.d0 - rig.ballX),
          deckSpec: rig.deck
        };
      },
      dispose: function () {
        try { ac.abort(); } catch (e) { /* ignore */ }
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        try { if (ro) { ro.disconnect(); ro = null; } } catch (eRo) { /* ignore */ }
        try {
          if (renderer) {
            renderer.setAnimationLoop(null);
            renderer.dispose();
            try { renderer.forceContextLoss(); } catch (eF) { /* ignore */ }
            var gl = renderer.getContext && renderer.getContext();
            if (gl && gl.getExtension) {
              var lose = gl.getExtension('WEBGL_lose_context');
              if (lose) lose.loseContext();
            }
          }
        } catch (e) { /* ignore */ }
        try { if (cvs && cvs.parentNode) cvs.parentNode.removeChild(cvs); } catch (e2) { /* ignore */ }
        if (!standalone) canvas = null;
        liveViews = liveViews.filter(function (v) { return v !== api; });
        if (view === api) { view = null; started = false; }
      }
    };
    if (opts.cargo) api.setCargo(opts.cargo);
    liveViews.push(api);
    if (!standalone) {
      window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { rig360: api });
    }
    return api;
  }

  function dropRig360(keep) {
    liveViews.slice().forEach(function (api) {
      if (api && api !== keep && typeof api.dispose === 'function') {
        try { api.dispose(); } catch (e) { /* ignore */ }
      }
    });
    if (view && view !== keep && typeof view.dispose === 'function') {
      try { view.dispose(); } catch (e2) { /* ignore */ }
    }
    if (!keep) {
      view = null;
      started = false;
    }
  }

  /* ---------------------------- textures ---------------------------- */
  function canvasTex(THREE, w, h, draw, srgb) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function seeded(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function woodTex(THREE) {
    // Planks run the length of the deck (texture u = deck length).
    var t = canvasTex(THREE, 1024, 256, function (g, w, h) {
      var rnd = seeded(25);
      var rows = 17, rh = h / rows;
      for (var r = 0; r < rows; r++) {
        var x = 0;
        while (x < w) {
          var len = 260 + rnd() * 520;
          var tone = 0.92 + rnd() * 0.22;
          var cr = Math.round(198 * tone), cg = Math.round(162 * tone), cb = Math.round(112 * tone);
          g.fillStyle = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
          g.fillRect(x, r * rh, len, rh);
          for (var k = 0; k < 7; k++) { // grain
            g.fillStyle = 'rgba(70,45,20,' + (0.05 + rnd() * 0.08) + ')';
            g.fillRect(x, r * rh + rnd() * rh, len, 1);
          }
          g.fillStyle = 'rgba(24,16,8,0.8)';
          g.fillRect(x, r * rh, 3, rh);
          x += len;
        }
        g.fillStyle = 'rgba(16,10,6,0.95)';
        g.fillRect(0, r * rh, w, 2.2);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(35 / 14, 1);
    return t;
  }

  function diamondTex(THREE) {
    var t = canvasTex(THREE, 128, 128, function (g, w, h) {
      g.fillStyle = '#26262b'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(160,160,170,0.35)'; g.lineWidth = 3;
      for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) {
        var ox = x * 32 + (y % 2 ? 16 : 0), oy = y * 32;
        g.beginPath(); g.moveTo(ox + 4, oy + 22); g.lineTo(ox + 18, oy + 8); g.stroke();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 6);
    return t;
  }

  function dotTapeTex(THREE) {
    var t = canvasTex(THREE, 256, 16, function (g, w, h) {
      for (var i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? '#f2f2f2' : '#d0232a';
        g.fillRect(i * 16, 0, 16, h);
      }
    });
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(8, 1);
    return t;
  }

  function logoTex(THREE, outline) {
    // Yellow italic BigTex wordmark, drawn to match Claudio's 25GN photos
    // (no external logo fetch). Used on the gooseneck and the MEGA ramps.
    return canvasTex(THREE, 1024, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.font = 'italic 900 168px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = outline === 'red' ? 28 : 22;
      g.strokeStyle = outline === 'red' ? '#c41218' : '#111111';
      g.strokeText('BigTex', w / 2, h / 2 + 6);
      if (outline === 'red') { g.lineWidth = 10; g.strokeStyle = '#111'; g.strokeText('BigTex', w / 2, h / 2 + 6); }
      g.fillStyle = '#F5CC00';
      g.fillText('BigTex', w / 2, h / 2 + 6);
    });
  }
  function badge25gnTex(THREE) {
    // Vertical 25GN HD badge (yellow / red / white), no serials.
    return canvasTex(THREE, 256, 512, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 70px "Archivo Black", Oswald, sans-serif';
      g.fillStyle = '#f4f1ea';
      g.fillText('25GN', w / 2, 130);
      g.font = 'italic 900 210px "Archivo Black", Oswald, sans-serif';
      g.lineWidth = 14; g.strokeStyle = '#f4c21b';
      g.strokeText('HD', w / 2, 330);
      g.fillStyle = '#c41218';
      g.fillText('HD', w / 2, 330);
    });
  }
  function twistGuardTex(THREE) {
    return canvasTex(THREE, 256, 80, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#1a4fa0';
      g.beginPath(); g.roundRect ? g.roundRect(8, 10, w - 16, h - 20, 12) : g.rect(8, 10, w - 16, h - 20);
      g.fill();
      g.font = '800 28px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText('TWISTGUARD', w / 2, h / 2);
    });
  }
  function demcoDecalTex(THREE) {
    return canvasTex(THREE, 512, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(20,20,22,0.92)';
      g.fillRect(8, 8, w - 16, h - 16);
      g.strokeStyle = '#e8e8ea'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#f2f2f4';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 48px "Archivo Black", Oswald, sans-serif';
      g.fillText('DEMCO', w / 2, 62);
      g.font = '700 32px "Archivo Black", Oswald, sans-serif';
      g.fillText('EZ-Latch', w / 2, 112);
      g.font = '700 28px "Archivo Black", Oswald, sans-serif';
      g.fillText('GOOSENECK COUPLER', w / 2, 158);
      g.fillStyle = '#f4c21b';
      g.font = '800 36px "Archivo Black", Oswald, sans-serif';
      g.fillText('30,000 LBS', w / 2, 206);
    });
  }
  function hiTensileTex(THREE) {
    return canvasTex(THREE, 512, 96, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.font = 'italic 900 52px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = '#111';
      g.strokeText('HI-TENSILE', w / 2, h / 2 + 2);
      g.fillStyle = '#f4c21b';
      g.fillText('HI-TENSILE', w / 2, h / 2 + 2);
    });
  }
  function spreadAxleTex(THREE) {
    return canvasTex(THREE, 512, 96, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.font = '800 48px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#f4f4f6';
      g.fillText('48\u2033 SPREAD AXLE', w / 2, h / 2 + 2);
    });
  }
  function mudflapTex(THREE) {
    return canvasTex(THREE, 256, 512, function (g, w, h) {
      g.fillStyle = '#121214'; g.fillRect(0, 0, w, h);
      g.font = 'italic 900 52px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#f4c21b';
      g.fillText('BigTex', w / 2, 150);
      g.font = '800 42px "Archivo Black", Oswald, sans-serif';
      g.fillStyle = '#c41218';
      g.fillText('TRAILERS', w / 2, 220);
      g.fillStyle = '#f4f4f6';
      g.fillRect(40, 260, w - 80, 18);
    });
  }
  // Mark Dodge (Lake Charles, LA) dealer wordmark for the truck flaps.
  // White / chrome print on black rubber, based on the "Mark" building
  // sign and the dealership name (refs in blackram-shots/ref/markdodge-*).
  function markDodgeFlapTex(THREE) {
    return canvasTex(THREE, 512, 1024, function (g, w, h) {
      g.fillStyle = '#161618'; g.fillRect(0, 0, w, h);
      // faint rubber grain
      g.fillStyle = 'rgba(255,255,255,0.07)';
      for (var i = 0; i < 80; i++) {
        g.fillRect(0, 12 + i * 12, w, 1);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      // Chrome-white wordmark, stacked like a dealer billboard flap
      var grd = g.createLinearGradient(0, 240, 0, 720);
      grd.addColorStop(0, '#f4f6f8');
      grd.addColorStop(0.45, '#c8cdd4');
      grd.addColorStop(1, '#f7f8fa');
      g.fillStyle = grd;
      g.font = '900 132px "Archivo Black", Oswald, sans-serif';
      g.fillText('MARK', w / 2, 360);
      g.font = '900 118px "Archivo Black", Oswald, sans-serif';
      g.fillText('DODGE', w / 2, 500);
      g.font = '700 36px "Archivo Black", Oswald, sans-serif';
      g.fillStyle = 'rgba(230,232,236,0.92)';
      g.fillText('CHRYSLER  ·  JEEP  ·  RAM', w / 2, 620);
      g.font = '600 28px "Archivo Black", Oswald, sans-serif';
      g.fillStyle = 'rgba(200,204,210,0.8)';
      g.fillText('LAKE CHARLES', w / 2, 690);
    });
  }

  function grilleTex(THREE) {
    return canvasTex(THREE, 512, 256, function (g, w, h) {
      g.fillStyle = '#0c0c0f'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#25252b'; g.lineWidth = 3;
      for (var y = 10; y < h; y += 16) for (var x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) {
        g.strokeRect(x + 2, y + 2, 10, 10);
      }
      g.fillStyle = '#17171b';
      g.fillRect(0, 96, w, 64);
      g.font = '900 64px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#3c3c44';
      g.save(); g.translate(w / 2, 129); g.scale(1.9, 1); g.fillText('R A M', 0, 0); g.restore();
    });
  }

  function blobTex(THREE) {
    return canvasTex(THREE, 256, 64, function (g, w, h) {
      // Soft under-body AO: a long oval that falls off toward the sides
      // and ends. shadowBlur works in every Safari; skip ctx.filter.
      g.shadowColor = 'rgba(0,0,0,0.92)';
      g.shadowBlur = 18;
      g.shadowOffsetY = -1000;
      g.fillStyle = '#000';
      g.beginPath();
      g.ellipse(w / 2, h / 2 + 1000, w * 0.42, h * 0.28, 0, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 10;
      g.beginPath();
      g.ellipse(w / 2, h / 2 + 1000, w * 0.32, h * 0.16, 0, 0, Math.PI * 2);
      g.fill();
    }, false);
  }

  function contactTex(THREE) {
    return canvasTex(THREE, 128, 128, function (g, w, h) {
      var r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(0,0,0,0.88)');
      r.addColorStop(0.22, 'rgba(0,0,0,0.55)');
      r.addColorStop(0.55, 'rgba(0,0,0,0.18)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, w, h);
    }, false);
  }

  function floorTex(THREE) {
    return canvasTex(THREE, 512, 512, function (g, w, h) {
      var r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(167,139,250,0.30)');
      r.addColorStop(0.55, 'rgba(120,100,200,0.14)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(212,166,42,0.30)'; g.lineWidth = 2;
      g.beginPath(); g.arc(w / 2, h / 2, w * 0.43, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
      g.beginPath(); g.arc(w / 2, h / 2, w * 0.40, 0, Math.PI * 2); g.stroke();
    });
  }

  function studioEnv(THREE) {
    var env = new THREE.Scene();
    // Dark room with a slightly cooler, brighter ceiling so clearcoat
    // and chrome pick up a night-studio reflection, not a flat grey box.
    var room = new THREE.Mesh(new THREE.BoxGeometry(60, 40, 60), new THREE.MeshBasicMaterial({ color: 0x16141e, side: THREE.BackSide }));
    room.position.y = 7;
    env.add(room);
    function panel(w, h, x, y, z, ry, rx, intensity, color) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color || 0xffffff).multiplyScalar(intensity), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0);
      env.add(m);
    }
    panel(40, 3.5, 0, 24, 6, 0, Math.PI / 2, 2.1);        // overhead strip
    panel(40, 2.0, 0, 24, -8, 0, Math.PI / 2, 1.35);
    panel(22, 14, 0, 26, 0, 0, Math.PI / 2, 0.85, 0x8a90b8); // cool ceiling wash
    panel(16, 10, 26, 13, 10, -Math.PI / 2, 0, 3.6);      // key softbox
    panel(10, 6, 26, 8, -4, -Math.PI / 2, 0, 2.4);        // key kick
    panel(16, 9, -26, 12, -8, Math.PI / 2, 0, 2.6, 0xc8b8ff);
    panel(12, 6, -26, 10, 8, Math.PI / 2, 0, 1.4, 0x9aa6d0);
    panel(30, 4, 0, 16, -28, 0, 0, 1.35);
    panel(30, 5, 0, 16, 28, Math.PI, 0, 1.9);
    // Horizon band: a soft grey wrap plus a crisp highlight line for
    // the clearcoat streak along the body sides.
    var band = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 6, 40, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6a6678).multiplyScalar(0.55), side: THREE.BackSide }));
    band.position.y = -3.4;
    env.add(band);
    var line = new THREE.Mesh(new THREE.CylinderGeometry(27.5, 27.5, 0.4, 48, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(4.2), side: THREE.BackSide }));
    line.position.y = -4.2;
    env.add(line);
    var line2 = new THREE.Mesh(new THREE.CylinderGeometry(27.4, 27.4, 0.14, 48, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8e4ff).multiplyScalar(2.4), side: THREE.BackSide }));
    line2.position.y = -2.8;
    env.add(line2);
    var floorM = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x121018 }));
    floorM.rotation.x = -Math.PI / 2; floorM.position.y = -12;
    env.add(floorM);
    return env;
  }


  function linerTex(THREE) {
    // Mopar spray-in (XMF): dark charcoal, fine orange-peel / pebble grain.
    // No painted-on drop-in ribs — those are geometry following the stampings.
    var t = canvasTex(THREE, 512, 512, function (g, w, h) {
      var rnd = seeded(91);
      var img = g.createImageData(w, h), d = img.data;
      for (var i = 0; i < d.length; i += 4) {
        var n = (rnd() - 0.5) * 20;
        d[i] = 46 + n; d[i + 1] = 48 + n; d[i + 2] = 52 + n; d[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      for (var k = 0; k < 9000; k++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.09)';
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.7, 0, Math.PI * 2);
        g.fill();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.anisotropy = 4;
    return t;
  }
  function linerBump(THREE) {
    var t = canvasTex(THREE, 512, 512, function (g, w, h) {
      var rnd = seeded(93);
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (var k = 0; k < 14000; k++) {
        var v = 88 + Math.round(rnd() * 80);
        g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, 0.45 + rnd() * 1.8, 0, Math.PI * 2);
        g.fill();
      }
    }, false);
    t.colorSpace = THREE.NoColorSpace || THREE.LinearSRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.anisotropy = 4;
    return t;
  }
  function waffleTex(THREE, bump) {
    // Front-wall factory stampings: 2x5 rounded-rectangle waffle, then coated.
    return canvasTex(THREE, 1024, 512, function (g, w, h) {
      var rnd = seeded(47);
      g.fillStyle = bump ? '#b8b8b8' : '#3a3d42';
      g.fillRect(0, 0, w, h);
      if (!bump) {
        for (var i = 0; i < 4000; i++) {
          g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.07)';
          g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.4, 0, Math.PI * 2); g.fill();
        }
      }
      var cols = 5, rows = 2, mx = 36, my = 32, gx = 22, gy = 22;
      var pw = (w - 2 * mx - (cols - 1) * gx) / cols;
      var ph = (h - 2 * my - (rows - 1) * gy) / rows;
      var rr = 36;
      function rrect(x, y, rw, rh) {
        g.beginPath();
        g.moveTo(x + rr, y);
        g.lineTo(x + rw - rr, y);
        g.quadraticCurveTo(x + rw, y, x + rw, y + rr);
        g.lineTo(x + rw, y + rh - rr);
        g.quadraticCurveTo(x + rw, y + rh, x + rw - rr, y + rh);
        g.lineTo(x + rr, y + rh);
        g.quadraticCurveTo(x, y + rh, x, y + rh - rr);
        g.lineTo(x, y + rr);
        g.quadraticCurveTo(x, y, x + rr, y);
        g.closePath();
      }
      for (var row = 0; row < rows; row++) for (var col = 0; col < cols; col++) {
        var x = mx + col * (pw + gx), y = my + row * (ph + gy);
        g.fillStyle = bump ? '#f3f3f3' : '#34363a';
        rrect(x, y, pw, ph); g.fill();
        if (!bump) {
          g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 3;
          rrect(x, y, pw, ph); g.stroke();
        }
      }
    }, bump ? false : true);
  }

  /* v135 textures: paint flake, tire tread, wheel faces, badges, engine cover, glow */
  function flakeTex(THREE) {
    // Fine metallic flake for Diamond Black: a tangent-space normal map of
    // random tilted specks (averages out at distance, sparkles up close).
    var t = canvasTex(THREE, 256, 256, function (g, w, h) {
      g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
      var rnd = seeded(31);
      for (var i = 0; i < 5200; i++) {
        var x = rnd() * w, y = rnd() * h;
        var nx = Math.round(128 + (rnd() - 0.5) * 150), ny = Math.round(128 + (rnd() - 0.5) * 150);
        g.fillStyle = 'rgb(' + nx + ',' + ny + ',235)';
        g.fillRect(x, y, 1.6, 1.6);
      }
    }, false);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    return t;
  }

  function finishTreadTex(THREE, t, repeatU) {
    t.colorSpace = THREE.NoColorSpace || THREE.LinearSRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatU, 1);
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  function drawTrailerTread(g, w, h, bump) {
    // Highway-trailer rib: 5 ribs, 4 circumferential grooves, thin sipes.
    g.fillStyle = bump ? '#f2f2f2' : '#2a2a2e';
    g.fillRect(0, 0, w, h);
    var grooves = [0.2, 0.4, 0.6, 0.8];
    var gw = bump ? 10 : 8;
    g.fillStyle = bump ? '#111' : '#0a0a0b';
    grooves.forEach(function (f) { g.fillRect(0, h * f - gw / 2, w, gw); });
    g.fillStyle = bump ? '#555' : '#141416';
    var ribH = h * 0.2 - gw;
    for (var x = 0; x < w; x += 28) {
      for (var r = 0; r < 5; r++) {
        var y = r * (h * 0.2) + gw / 2 + 2;
        g.fillRect(x + (r % 2) * 8, y, 2, ribH - 4);
      }
    }
    // shoulder notches
    g.fillStyle = bump ? '#222' : '#101012';
    for (x = 0; x < w; x += 20) {
      g.fillRect(x, 0, 8, 8);
      g.fillRect(x + 10, h - 8, 8, 8);
    }
  }
  function zigStroke(g, x0, y0, x1, y1, amp, segs) {
    g.beginPath();
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len, ny = dx / len;
    for (var i = 0; i <= segs; i++) {
      var t = i / segs, s = (i % 2 ? 1 : -1) * amp;
      var x = x0 + dx * t + nx * s, y = y0 + dy * t + ny * s;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  function drawTruckTread(g, w, h, bump) {
    // Nexen LT235/80R17 all-season: 5-rib, nearly solid center rib,
    // zigzag siping on the block rows, distinct shoulder blocks.
    g.fillStyle = bump ? '#f3f3f3' : '#2b2b2f';
    g.fillRect(0, 0, w, h);
    var grooves = [0.15, 0.36, 0.64, 0.85];
    var gw = bump ? 15 : 12;
    g.fillStyle = bump ? '#0c0c0c' : '#08080a';
    grooves.forEach(function (f) {
      g.beginPath();
      var x, y;
      for (x = 0; x <= w; x += 6) {
        y = h * f + Math.sin(x / 36) * 2.4;
        if (x === 0) g.moveTo(x, y - gw / 2); else g.lineTo(x, y - gw / 2);
      }
      for (x = w; x >= 0; x -= 6) {
        y = h * f + Math.sin(x / 36) * 2.4;
        g.lineTo(x, y + gw / 2);
      }
      g.closePath(); g.fill();
    });
    var pitch = 48;
    function ribBand(y0f, y1f, kind) {
      var y0 = h * y0f + gw / 2 + 1, y1 = h * y1f - gw / 2 - 1;
      if (y1 <= y0) return;
      var mid = (y0 + y1) / 2, ht = y1 - y0;
      var x, xx, off;
      if (kind === 'center') {
        // Nearly solid center rib: light zigzag sipes, small edge notches.
        g.strokeStyle = bump ? '#9a9a9a' : '#222226';
        g.lineWidth = bump ? 1.4 : 1.1;
        for (x = -pitch; x < w + pitch; x += pitch) {
          zigStroke(g, x + 8, mid - ht * 0.28, x + pitch - 8, mid + ht * 0.28, 2.0, 6);
        }
        g.fillStyle = bump ? '#1a1a1a' : '#0c0c0e';
        for (x = 0; x < w; x += pitch) {
          g.fillRect(x + 4, y0, 7, 4);
          g.fillRect(x + pitch / 2, y1 - 4, 7, 4);
        }
        return;
      }
      off = (kind === 'intL' ? 0 : pitch / 2);
      for (x = -pitch; x < w + pitch; x += pitch) {
        xx = x + off;
        // lateral groove between blocks
        g.fillStyle = bump ? '#202020' : '#101012';
        g.fillRect(xx, y0, bump ? 6 : 5, ht);
        // zigzag siping inside the block
        g.strokeStyle = bump ? '#5a5a5a' : '#18181a';
        g.lineWidth = bump ? 2 : 1.5;
        zigStroke(g, xx + 10, y0 + 3, xx + pitch - 8, y1 - 3, 4.2, 9);
        zigStroke(g, xx + 10, mid, xx + pitch - 8, mid, 3.4, 8);
      }
    }
    ribBand(0.36, 0.64, 'center');
    ribBand(0.15, 0.36, 'intL');
    ribBand(0.64, 0.85, 'intR');
    // Shoulder blocks with lateral grooves and light siping.
    g.fillStyle = bump ? '#1a1a1a' : '#0c0c0e';
    var shPitch = 28;
    for (var x = 0; x < w; x += shPitch) {
      g.fillRect(x, 0, 10, 18);
      g.fillRect(x + shPitch / 2, h - 18, 10, 18);
      g.strokeStyle = bump ? '#505050' : '#18181a';
      g.lineWidth = bump ? 1.8 : 1.3;
      zigStroke(g, x + 12, 4, x + shPitch - 2, 16, 2.4, 6);
      zigStroke(g, x + 2, h - 16, x + shPitch / 2 + 10, h - 4, 2.4, 6);
    }
  }
  function treadMaps(THREE, kind) {
    var truck = kind === 'truck';
    var draw = truck ? drawTruckTread : drawTrailerTread;
    var tw = truck ? 2048 : 1024, th = truck ? 384 : 256;
    var bump = canvasTex(THREE, tw, th, function (g, w, h) { draw(g, w, h, true); }, false);
    var map = canvasTex(THREE, tw, th, function (g, w, h) { draw(g, w, h, false); }, true);
    var ru = truck ? 8 : 10;
    return { bump: finishTreadTex(THREE, bump, ru), map: (map.wrapS = map.wrapT = THREE.RepeatWrapping, map.repeat.set(ru, 1), map) };
  }

  function sidewallMaps(THREE) {
    // Embossed NEXEN + LT235/80R17 on both sidewalls of the lathe (V bands).
    function draw(g, w, h, bump) {
      g.fillStyle = bump ? '#7a7a7a' : '#121214';
      g.fillRect(0, 0, w, h);
      if (!bump) {
        var i;
        for (i = 0; i < 1800; i++) {
          g.fillStyle = 'rgba(255,255,255,0.03)';
          g.fillRect((i * 47) % w, (i * 31) % h, 2, 2);
        }
      }
      // Circumferential sidewall rings (raised ribs).
      g.fillStyle = bump ? '#b0b0b0' : '#1c1c1f';
      [0.14, 0.36, 0.64, 0.86].forEach(function (f) {
        g.fillRect(0, h * f - 2, w, 4);
      });
      function band(y, size, text, n) {
        g.save();
        g.font = '700 ' + size + 'px "Archivo Black", Oswald, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = bump ? '#d0d0d0' : '#3e3e44';
        var slot = w / n, i;
        for (i = 0; i < n; i++) g.fillText(text, (i + 0.5) * slot, y);
        g.restore();
      }
      // Low-V sidewall (bead near v=0): size near bead, brand mid-wall.
      band(h * 0.20, Math.round(h * 0.055), 'LT235/80R17', 3);
      band(h * 0.28, Math.round(h * 0.09), 'NEXEN', 3);
      // High-V sidewall (bead near v=1).
      band(h * 0.72, Math.round(h * 0.09), 'NEXEN', 3);
      band(h * 0.80, Math.round(h * 0.055), 'LT235/80R17', 3);
    }
    var bump = canvasTex(THREE, 2048, 256, function (g, w, h) { draw(g, w, h, true); }, false);
    var map = canvasTex(THREE, 2048, 256, function (g, w, h) { draw(g, w, h, false); }, true);
    bump.colorSpace = THREE.NoColorSpace || THREE.LinearSRGBColorSpace;
    bump.wrapS = map.wrapS = THREE.RepeatWrapping;
    bump.wrapT = map.wrapT = THREE.ClampToEdgeWrapping;
    bump.anisotropy = map.anisotropy = 4;
    return { bump: bump, map: map };
  }

  function wheelFaceTex(THREE, kind) {
    // 'night': 17 in glossy black steel DRW wheel (Claudio's duals photo):
    // solid dish, stamped rings, black cap area. Lug nuts are 3D.
    // 'steel': black steel trailer wheel with round holes.
    return canvasTex(THREE, 256, 256, function (g, w, h) {
      var c = w / 2;
      g.clearRect(0, 0, w, h);
      if (kind === 'steel') {
        g.fillStyle = '#151518';
        g.beginPath(); g.arc(c, c, c - 1, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#26262b'; g.lineWidth = 6;
        g.beginPath(); g.arc(c, c, c * 0.78, 0, Math.PI * 2); g.stroke();
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2;
          g.fillStyle = '#020203';
          g.beginPath(); g.arc(c + Math.cos(a) * c * 0.6, c + Math.sin(a) * c * 0.6, c * 0.1, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = '#1e1e22'; g.beginPath(); g.arc(c, c, c * 0.32, 0, Math.PI * 2); g.fill();
        return;
      }
      var grd = g.createRadialGradient(c * 0.72, c * 0.64, c * 0.08, c, c, c);
      grd.addColorStop(0, '#2a2a30'); grd.addColorStop(0.45, '#121216'); grd.addColorStop(1, '#050506');
      g.fillStyle = grd; g.beginPath(); g.arc(c, c, c - 1, 0, Math.PI * 2); g.fill();
      // Stamped lip and dish rings.
      g.strokeStyle = '#3a3a42'; g.lineWidth = 5;
      g.beginPath(); g.arc(c, c, c - 5, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#1a1a1e'; g.lineWidth = 3;
      g.beginPath(); g.arc(c, c, c * 0.78, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(c, c, c * 0.58, 0, Math.PI * 2); g.stroke();
      // Bolt circle (nuts are 3D meshes on top).
      g.strokeStyle = '#2c2c32'; g.lineWidth = 7;
      g.beginPath(); g.arc(c, c, c * 0.38, 0, Math.PI * 2); g.stroke();
      // Black center cap dish.
      g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(c, c, c * 0.28, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#222226'; g.lineWidth = 2;
      g.beginPath(); g.arc(c, c, c * 0.22, 0, Math.PI * 2); g.stroke();
    });
  }

  function textTex(THREE, text, opts) {
    opts = opts || {};
    var W = opts.w || 512, H = opts.h || 128;
    return canvasTex(THREE, W, H, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.font = (opts.font || '900 ' + Math.round(h * 0.78) + 'px "Archivo Black", Oswald, sans-serif');
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (opts.spread) { g.save(); g.translate(w / 2, h / 2 + 2); g.scale(opts.spread, 1); }
      else { g.save(); g.translate(w / 2, h / 2 + 2); }
      if (opts.stroke) { g.lineWidth = opts.stroke; g.strokeStyle = opts.strokeColor || '#000'; g.strokeText(text, 0, 0); }
      g.fillStyle = opts.color || '#fff';
      g.fillText(text, 0, 0);
      g.restore();
    });
  }

  function cumminsTex(THREE) {
    // Engine top cover: black with the red CUMMINS script-style block letters.
    return canvasTex(THREE, 1024, 256, function (g, w, h) {
      g.fillStyle = '#121214'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b1b1f';
      for (var x = 20; x < w; x += 40) g.fillRect(x, 0, 6, h);
      g.fillStyle = '#c4161c';
      g.fillRect(0, 22, w, 10); g.fillRect(0, h - 32, w, 10);
      g.font = 'italic 900 118px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeText('CUMMINS', w / 2, h / 2 - 8);
      g.fillStyle = '#d7191f'; g.fillText('CUMMINS', w / 2, h / 2 - 8);
      g.font = '700 30px "Archivo Black", Oswald, sans-serif'; g.fillStyle = '#e8e8ea';
      g.fillText('6.7L TURBO DIESEL  HIGH OUTPUT', w / 2, h / 2 + 64);
    });
  }

  function honeycombTex(THREE) {
    var t = canvasTex(THREE, 256, 128, function (g, w, h) {
      g.fillStyle = '#030304'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#1d1d22'; g.lineWidth = 2;
      for (var y = 0; y < h + 12; y += 12) for (var x = (y / 12) % 2 ? 7 : 0; x < w + 14; x += 14) {
        g.beginPath();
        for (var k = 0; k < 6; k++) { var a = k / 6 * Math.PI * 2; g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); }
        g.closePath(); g.stroke();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    return t;
  }

  function grilleInsertTex(THREE) {
    var t = canvasTex(THREE, 512, 256, function (g, w, h) {
      g.fillStyle = '#050506'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#32323a'; g.lineWidth = 2;
      for (var y = 0; y < h + 16; y += 14) {
        for (var x = (y / 14) % 2 ? 9 : 0; x < w + 18; x += 18) {
          g.beginPath();
          for (var k = 0; k < 6; k++) {
            var a = k / 6 * Math.PI * 2;
            g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 7);
          }
          g.closePath(); g.stroke();
        }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = 4;
    return t;
  }

  function glowTex(THREE) {
    return canvasTex(THREE, 128, 128, function (g, w, h) {
      var r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.18, 'rgba(255,255,255,0.55)');
      r.addColorStop(0.5, 'rgba(255,255,255,0.12)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
  }

  function mergePartMeshes(THREE, root) {
    // Bake opaque meshes on a moving part (a door, etc.) so added
    // gaps and handles do not cost a draw call each.
    root.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    var buckets = {}, order = [], remove = [];
    root.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh) return;
      var mat = o.material;
      if (Array.isArray(mat) || !mat || mat.transparent || mat.visible === false) return;
      var src = o.geometry;
      if (!src || !src.attributes.position || !src.attributes.normal || !src.attributes.uv) return;
      var g = src.index ? src.toNonIndexed() : src.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!buckets[mat.uuid]) { buckets[mat.uuid] = { mat: mat, geos: [] }; order.push(mat.uuid); }
      buckets[mat.uuid].geos.push(g);
      remove.push(o);
    });
    remove.forEach(function (o) { o.parent.remove(o); });
    order.forEach(function (k) {
      var b = buckets[k], n = 0;
      b.geos.forEach(function (g) { n += g.attributes.position.count; });
      var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), o3 = 0, o2 = 0;
      b.geos.forEach(function (g) {
        pos.set(g.attributes.position.array, o3);
        nor.set(g.attributes.normal.array, o3);
        uv.set(g.attributes.uv.array, o2);
        o3 += g.attributes.position.count * 3; o2 += g.attributes.position.count * 2;
        g.dispose();
      });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      root.add(new THREE.Mesh(geo, b.mat));
    });
  }

  function mergeStatic(THREE, root) {
    // v135: bake every static mesh that shares a material into one mesh, so the
    // rig is ~40 draw calls instead of ~700. Moving parts (userData.part / dyn),
    // multi-material, transparent and invisible hit meshes stay as they are.
    root.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    var buckets = {}, order = [], remove = [];
    root.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh) return;
      for (var p = o; p && p !== root; p = p.parent) if (p.userData && (p.userData.part || p.userData.dyn)) return;
      var mat = o.material;
      if (Array.isArray(mat) || mat.transparent || mat.visible === false) return;
      var src = o.geometry;
      if (!src.attributes.normal || !src.attributes.uv) return;
      var g = src.index ? src.toNonIndexed() : src.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!buckets[mat.uuid]) { buckets[mat.uuid] = { mat: mat, geos: [] }; order.push(mat.uuid); }
      buckets[mat.uuid].geos.push(g);
      remove.push(o);
    });
    remove.forEach(function (o) { o.parent.remove(o); });
    order.forEach(function (k) {
      var b = buckets[k], n = 0;
      b.geos.forEach(function (g) { n += g.attributes.position.count; });
      var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), o3 = 0, o2 = 0;
      b.geos.forEach(function (g) {
        pos.set(g.attributes.position.array, o3);
        nor.set(g.attributes.normal.array, o3);
        uv.set(g.attributes.uv.array, o2);
        o3 += g.attributes.position.count * 3; o2 += g.attributes.position.count * 2;
        g.dispose();
      });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      root.add(new THREE.Mesh(geo, b.mat));
    });
  }

  /* ----------------------------- model ------------------------------ */
  function buildRig(THREE) {
    var group = new THREE.Group();
    var flake = flakeTex(THREE);
    var M = {
      // Diamond Black Crystal Pearl: near-black base, metallic flake,
      // wet clearcoat, and a hint of cool iridescence in the flake.
      paint: new THREE.MeshPhysicalMaterial({ color: 0x030305, metalness: 0.26, roughness: 0.28, specularIntensity: 0.28, normalMap: flake, normalScale: new THREE.Vector2(0.2, 0.2), clearcoat: 1, clearcoatRoughness: 0.028, envMapIntensity: 0.82, iridescence: 0.12, iridescenceIOR: 1.3, iridescenceThicknessRange: [80, 240] }),
      gloss: new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: 0.28, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35 }),
      bchrome: new THREE.MeshStandardMaterial({ color: 0x3a3c44, metalness: 1, roughness: 0.12, envMapIntensity: 1.25 }),
      satin: new THREE.MeshStandardMaterial({ color: 0x0f0f12, metalness: 0.2, roughness: 0.62 }),
      gap: new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0.15, roughness: 0.78 }),
      // Smoked glass: transparent tint + clearcoat reflections, no
      // transmission (too heavy on phones). Cabin stays visible through it.
      glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1218, metalness: 0.12, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.45, transparent: true, opacity: 0.58, depthWrite: true }),
      mirror: new THREE.MeshStandardMaterial({ color: 0xb0b4be, metalness: 1, roughness: 0.03, envMapIntensity: 1.5 }),
      tire: new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.62, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.32 }),
      tireTruck: (function () {
        var m = sidewallMaps(THREE);
        return new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: m.map, bumpMap: m.bump, bumpScale: 1.1, roughness: 0.68, metalness: 0, clearcoat: 0.32, clearcoatRoughness: 0.42 });
      })(),
      treadTruck: (function () { var m = treadMaps(THREE, 'truck'); return new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: m.map, roughness: 0.7, metalness: 0, clearcoat: 0.14, clearcoatRoughness: 0.55, bumpMap: m.bump, bumpScale: 4.2 }); })(),
      treadTrailer: (function () { var m = treadMaps(THREE, 'trailer'); return new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: m.map, roughness: 0.72, metalness: 0, clearcoat: 0.16, clearcoatRoughness: 0.55, bumpMap: m.bump, bumpScale: 3.2 }); })(),
      rim: new THREE.MeshStandardMaterial({ color: 0x0c0c0f, metalness: 0.7, roughness: 0.3 }),
      face: new THREE.MeshPhysicalMaterial({ map: wheelFaceTex(THREE, 'night'), metalness: 0.55, roughness: 0.18, clearcoat: 0.85, clearcoatRoughness: 0.08, transparent: false, alphaTest: 0.5 }),
      lug: new THREE.MeshPhysicalMaterial({ color: 0x141416, metalness: 0.55, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
      steelFace: new THREE.MeshStandardMaterial({ map: wheelFaceTex(THREE, 'steel'), metalness: 0.5, roughness: 0.45, alphaTest: 0.5 }),
      hub: new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: 0.3, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 }),
      frame: new THREE.MeshStandardMaterial({ color: 0x101012, metalness: 0.4, roughness: 0.5 }),
      under: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0.2, roughness: 0.8, side: THREE.DoubleSide }),
      wood: new THREE.MeshStandardMaterial({ map: woodTex(THREE), roughness: 0.85, metalness: 0 }),
      diamond: new THREE.MeshStandardMaterial({ map: diamondTex(THREE), metalness: 0.6, roughness: 0.45 }),
      tape: new THREE.MeshStandardMaterial({ map: dotTapeTex(THREE), roughness: 0.4, emissive: 0x220000, emissiveIntensity: 0.4 }),
      head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 2.4 }),
      drl: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 3.2 }),
      proj: new THREE.MeshPhysicalMaterial({ color: 0x9fb4d8, emissive: 0xcfe0ff, emissiveIntensity: 1.15, metalness: 0.25, roughness: 0.04, clearcoat: 1 }),
      fog: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.4 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff9a00, emissiveIntensity: 1.8 }),
      red: new THREE.MeshStandardMaterial({ color: 0x9a0f14, emissive: 0xff1a22, emissiveIntensity: 1.6 }),
      ledRed: new THREE.MeshStandardMaterial({ color: 0xc01018, emissive: 0xff2430, emissiveIntensity: 2.35 }),
      tail: new THREE.MeshPhysicalMaterial({ color: 0x1a0204, emissive: 0x6a0408, emissiveIntensity: 1.05, metalness: 0.15, roughness: 0.05, clearcoat: 1 }),
      grille: new THREE.MeshStandardMaterial({ map: grilleInsertTex(THREE), metalness: 0.55, roughness: 0.32, envMapIntensity: 0.85 }),
      reverse: new THREE.MeshPhysicalMaterial({ color: 0x15161a, emissive: 0x30323a, emissiveIntensity: 0.5, roughness: 0.05, clearcoat: 1 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xe2e4ea, metalness: 1, roughness: 0.06, envMapIntensity: 1.55 }),
      alum: new THREE.MeshStandardMaterial({ color: 0xa9adb5, metalness: 0.9, roughness: 0.35 }),
      iron: new THREE.MeshStandardMaterial({ color: 0x3a3330, metalness: 0.6, roughness: 0.65 }),
      block: new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.5, roughness: 0.5 }),
      cummins: new THREE.MeshStandardMaterial({ map: cumminsTex(THREE), metalness: 0.3, roughness: 0.45 }),
      hose: new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.75, metalness: 0 }),
      plastic: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7, metalness: 0 }),
      tank: new THREE.MeshPhysicalMaterial({ color: 0xd9d4c4, roughness: 0.45, metalness: 0, transmission: 0, clearcoat: 0.3 }),
      coolant: new THREE.MeshStandardMaterial({ color: 0xf2c400, roughness: 0.4, emissive: 0x3a2a00, emissiveIntensity: 0.3 }),
      washer: new THREE.MeshStandardMaterial({ color: 0x2a6bd8, roughness: 0.4 }),
      batt: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.55, metalness: 0.1 }),
      plus: new THREE.MeshStandardMaterial({ color: 0xc8141a, roughness: 0.5 }),
      yellow: new THREE.MeshStandardMaterial({ color: 0xf2c400, roughness: 0.5 }),
      demco: new THREE.MeshPhysicalMaterial({ color: 0xf5c400, metalness: 0.08, roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.12 }),
      zinc: new THREE.MeshStandardMaterial({ color: 0xc5c8ce, metalness: 0.92, roughness: 0.38 }),
      // Safety-chain cadmium plating: warm gold-yellow metal with a slight iridescent sheen
      cadmium: new THREE.MeshPhysicalMaterial({ color: 0xe8c243, metalness: 1, roughness: 0.22, clearcoat: 0.28, clearcoatRoughness: 0.18, iridescence: 0.4, iridescenceIOR: 1.35, iridescenceThicknessRange: [120, 380] }),
      steel: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.85, roughness: 0.32 }),
      gold: new THREE.MeshPhysicalMaterial({ color: 0xf0c53a, metalness: 1, roughness: 0.12, clearcoat: 0.7, clearcoatRoughness: 0.1, emissive: 0x5a3a00, emissiveIntensity: 0.45 }),
      brass: new THREE.MeshPhysicalMaterial({ color: 0xdcbc5a, metalness: 0.7, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, emissive: 0x7a5a14, emissiveIntensity: 0.55 }),
      puck: new THREE.MeshStandardMaterial({ color: 0x161618, metalness: 0.15, roughness: 0.72 }),
      hole: new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0.4, roughness: 0.85 }),
      liner: new THREE.MeshPhysicalMaterial({ map: linerTex(THREE), bumpMap: linerBump(THREE), bumpScale: 0.85, color: 0xffffff, roughness: 0.86, metalness: 0.02, clearcoat: 0.06, clearcoatRoughness: 0.72 }),
      linerWaffle: (function () {
        var map = waffleTex(THREE, false), bump = waffleTex(THREE, true);
        bump.colorSpace = THREE.NoColorSpace || THREE.LinearSRGBColorSpace;
        map.anisotropy = 4; bump.anisotropy = 4;
        return new THREE.MeshPhysicalMaterial({ map: map, bumpMap: bump, bumpScale: 2.4, color: 0xffffff, roughness: 0.86, metalness: 0.02, clearcoat: 0.06, clearcoatRoughness: 0.72, side: THREE.DoubleSide });
      })(),
      logoRed: new THREE.MeshBasicMaterial({ map: logoTex(THREE, 'red'), transparent: true, depthWrite: false, alphaTest: 0.2 }),
      badge25: new THREE.MeshBasicMaterial({ map: badge25gnTex(THREE), transparent: true, depthWrite: false, alphaTest: 0.2 }),
      twistG: new THREE.MeshBasicMaterial({ map: twistGuardTex(THREE), transparent: true, depthWrite: false, alphaTest: 0.2 }),
      demcoDecal: new THREE.MeshBasicMaterial({ map: demcoDecalTex(THREE), transparent: true, depthWrite: false, alphaTest: 0.2 }),
      hiTen: new THREE.MeshBasicMaterial({ map: hiTensileTex(THREE), transparent: true, depthWrite: false, alphaTest: 0.2 }),
      spreadDecal: new THREE.MeshBasicMaterial({ map: spreadAxleTex(THREE), transparent: true, depthWrite: false, alphaTest: 0.2 }),
      mudflap: new THREE.MeshStandardMaterial({ map: mudflapTex(THREE), roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
      flapRubber: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.94, metalness: 0.02, side: THREE.DoubleSide }),
      markDodgeFlap: (function () {
        var map = markDodgeFlapTex(THREE);
        return new THREE.MeshStandardMaterial({
          map: map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.7,
          roughness: 0.9, metalness: 0.06, side: THREE.DoubleSide
        });
      })(),
      hubRed: new THREE.MeshStandardMaterial({ color: 0xb01418, metalness: 0.35, roughness: 0.38 }),
      grip: new THREE.MeshStandardMaterial({ color: 0x1560d8, roughness: 0.55, metalness: 0.05 }),
      plate: new THREE.MeshStandardMaterial({ color: 0x16161a, metalness: 0.75, roughness: 0.38 }),
      strap: new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.7, metalness: 0.05 }),
      strapOr: new THREE.MeshStandardMaterial({ color: 0xc45a12, roughness: 0.7, metalness: 0.05 }),
      chain: new THREE.MeshStandardMaterial({ color: 0xc9a235, metalness: 0.9, roughness: 0.3 }),
      bar: new THREE.MeshStandardMaterial({ color: 0x7a7a82, metalness: 0.85, roughness: 0.28 }),
      binder: new THREE.MeshStandardMaterial({ color: 0x8a1518, metalness: 0.4, roughness: 0.45 }),
      redGrip: new THREE.MeshStandardMaterial({ color: 0xc8141a, roughness: 0.5, metalness: 0.1 }),
      mesh: new THREE.MeshStandardMaterial({ map: honeycombTex(THREE), metalness: 0.4, roughness: 0.5 }),
      logo: new THREE.MeshBasicMaterial({ map: logoTex(THREE), transparent: true, depthWrite: false })
    };
    function badgeMat(text, opts) {
      return new THREE.MeshStandardMaterial({ map: textTex(THREE, text, opts), color: 0xffffff, metalness: 0.95, roughness: 0.18, alphaTest: 0.45, transparent: false, side: THREE.DoubleSide });
    }

    var skipDim = false;
    function add(mesh, x, y, z, parent) {
      mesh.position.set(x || 0, y || 0, z || 0);
      if (skipDim) {
        mesh.userData.dimSkip = true;
        if (!mesh.userData.part) mesh.userData.part = 'mirror';
      }
      (parent || group).add(mesh);
      return mesh;
    }
    function box(lx, ly, lz, mat, x, y, z, parent) { return add(new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), mat), x, y, z, parent); }
    function cyl(r0, r1, len, seg, mat, axis, x, y, z, parent) {
      var m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, seg || 16), mat);
      if (axis === 'x') m.rotation.z = Math.PI / 2;
      else if (axis === 'z') m.rotation.x = Math.PI / 2;
      return add(m, x, y, z, parent);
    }
    function tube(points, r, mat, parent, seg) {
      var curve = new THREE.CatmullRomCurve3(points.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
      return add(new THREE.Mesh(new THREE.TubeGeometry(curve, seg || 24, r, 8, false), mat), 0, 0, 0, parent);
    }
    function extrude(shape, depth, mat, z, bevel, parent) {
      var geo = new THREE.ExtrudeGeometry(shape, {
        depth: depth, curveSegments: 14, bevelEnabled: !!bevel,
        bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2
      });
      geo.translate(0, 0, -depth / 2);
      return add(new THREE.Mesh(geo, mat), 0, 0, z || 0, parent);
    }
    function shape(pts) {
      var s = new THREE.Shape();
      s.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      s.closePath();
      return s;
    }
    function path(pts) {
      var p = new THREE.Path();
      p.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
      p.closePath();
      return p;
    }
    // Lathe tire: rounded shoulders and a bulged sidewall (tread band carries the bump map).
    var tireGeoCache = {};
    function wheel(x, y, z, r, width, outward, kind) {
      var truckW = kind === 'front' || kind === 'rearOuter' || kind === 'rearInner';
      // Rim radius from the wheel size in inches (+ ~0.6 in for the lip/bead).
      var rr = Math.min(r - 0.3, ((truckW ? WHEEL_IN : 16) + 1.2) / 24);
      var k = r + '_' + width + '_' + rr.toFixed(3);
      if (!tireGeoCache[k]) {
        var hw = width / 2, pts = [
          [rr, -hw * 0.84], [rr + 0.05, -hw], [(rr + r) / 2, -hw * 1.06], [r - 0.07, -hw * 0.96], [r, -hw * 0.74],
          [r, hw * 0.74], [r - 0.07, hw * 0.96], [(rr + r) / 2, hw * 1.06], [rr + 0.05, hw], [rr, hw * 0.84]
        ].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
        tireGeoCache[k] = {
          tire: new THREE.LatheGeometry(pts, 40),
          belt: new THREE.CylinderGeometry(r + 0.014, r + 0.014, width * 0.72, 48, 1, true),
          barrel: new THREE.CylinderGeometry(rr, rr, width * 0.86, 28, 1, true),
          face: new THREE.CircleGeometry(rr * 1.01, 32),
          ext: new THREE.CylinderGeometry(r * 0.2, r * 0.33, 0.5, 20),
          cover: new THREE.CylinderGeometry(r * 0.3, r * 0.34, 0.2, 24),
          cap: new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.05, 16)
        };
      }
      var G = tireGeoCache[k];
      var steel = kind === 'trailer' || kind === 'trailerInner';
      var inner = kind === 'rearInner' || kind === 'trailerInner';
      var w = new THREE.Group();
      var t = new THREE.Mesh(G.tire, truckW ? M.tireTruck : M.tire); t.rotation.x = Math.PI / 2; w.add(t);
      var belt = new THREE.Mesh(G.belt, truckW ? M.treadTruck : M.treadTrailer);
      belt.rotation.x = Math.PI / 2;
      w.add(belt);
      var bar = new THREE.Mesh(G.barrel, M.rim); bar.rotation.x = Math.PI / 2; w.add(bar);
      var faceOff = inner ? -width * 0.32 : kind === 'front' ? width * 0.3 : width * 0.18;
      var f = new THREE.Mesh(G.face, steel ? M.steelFace : M.face);
      f.position.z = outward * faceOff;
      if (outward < 0) f.rotation.y = Math.PI;
      w.add(f);
      if (kind === 'front' || kind === 'rearOuter') {
        // Glossy black steel wheel: 8 black lug nuts + a black center cap
        // on the outward face (front: on the DRW hub-extension tip).
        // Inner duals skip the cap so the close pair is not packed with hardware.
        var capZ, lugZ;
        if (kind === 'front') {
          var e = new THREE.Mesh(G.ext, M.hub); e.rotation.x = outward * Math.PI / 2;
          e.position.z = outward * (faceOff + 0.23); w.add(e);
          capZ = outward * (faceOff + 0.50);
          lugZ = outward * (faceOff + 0.48);
        } else {
          capZ = outward * (faceOff + 0.05);
          lugZ = outward * (faceOff + 0.04);
        }
        var cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.108, r * 0.115, 0.048, 24), M.hub);
        cap.rotation.x = Math.PI / 2; cap.position.z = capZ; w.add(cap);
        var lip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.112, 0.008, 8, 24), M.hub);
        lip.position.z = capZ + outward * 0.026; w.add(lip);
        if (!wheel.lugHex) {
          wheel.lugHex = new THREE.CylinderGeometry(0.024, 0.024, 0.034, 6);
          wheel.lugSeat = new THREE.CylinderGeometry(0.014, 0.026, 0.018, 10);
        }
        var lugR = r * 0.21;
        for (var li = 0; li < 8; li++) {
          var la = li / 8 * Math.PI * 2 + Math.PI / 8;
          var lg = new THREE.Group();
          var hex = new THREE.Mesh(wheel.lugHex, M.lug); hex.rotation.x = Math.PI / 2; lg.add(hex);
          var seat = new THREE.Mesh(wheel.lugSeat, M.lug); seat.rotation.x = Math.PI / 2;
          seat.position.z = -outward * 0.022; lg.add(seat);
          lg.position.set(Math.cos(la) * lugR, Math.sin(la) * lugR, lugZ);
          w.add(lg);
        }
      } else if (kind === 'trailer' || kind === 'trailerInner') {
        // Oil-bath hub: black cylinder, silver bolt ring, red center cap.
        var hb = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.24, 0.2, 16), M.satin);
        hb.rotation.x = Math.PI / 2; hb.position.z = outward * (faceOff + 0.1); w.add(hb);
        var rg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.04, 16), M.chrome);
        rg.rotation.x = Math.PI / 2; rg.position.z = outward * (faceOff + 0.21); w.add(rg);
        var rc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r * 0.1, 0.05, 16), M.hubRed);
        rc.rotation.x = Math.PI / 2; rc.position.z = outward * (faceOff + 0.25); w.add(rc);
      }
      w.position.set(x, y, z);
      group.add(w);
      return w;
    }

    /* ---- v135: 2026 Ram 3500 Laramie Night Edition, Mega Cab 4x4, 6 ft 4 in box, DRW ----
       Proportions from the 2026 Ram HD buyer's guide (Mega Cab 6'4" DRW),
       tightened in v188 to a 76.3 in box and about 248 in overall: 160.4 in
       wheelbase, 248.4 in long, 96.5 in wide, 78.9 in high, 76.3 in box floor,
       66.4 in box wall to wall, 20.1 in box depth, 67.7 in front / 75.9 in rear track,
       LT235/80R17 E tires (31.8 in). Night Edition: Sport Performance Hood,
       body-color grille surround and bumpers, gloss-black billet grille insert,
       black badges, black mirrors, black headlamp and taillamp bezels, 17 in
       black-painted wheels with machined eyelets (DRW). */
    /* v137 truck config. Claudio confirmed Mega Cab with the 6 ft 4 in box (matches the
       app data); the cab/bed constants below (CAB_F/CAB_R, BX0/BX1) are that layout.
       WHEEL_IN: Ram builds the 3500 DRW Night Edition with 17 in black-painted wheels
       with machined eyelets (WFQ); the 20 in black wheel (WF3) is SRW only, and
       Claudio's truck photo shows the 17s. Set 20 here to preview 20s.
       NIGHT_BADGE: Ram HD Night Edition has blacked-out badges and no NIGHT emblem;
       true adds a black NIGHT badge on the front fenders. */
    var WHEEL_IN = 17, NIGHT_BADGE = false;
    var FX = 5.97, RX = 5.97 - 169.3 / 12, TR = 1.325; // crew cab 8 ft box, 169.3 in wheelbase, LT235/80R17
    var BODY_Y = 1.55, CAB_F = 3.85, CAB_R = -4.1;
    // Cab is a hollow shell so the cab doors can open into the cabin.
    // Front-door and rear-door apertures are cut on each side; the
    // quarters stay fixed. (Was a solid extrusion.)
    var CAB_W = 6.42, CAB_SIDE = 3.21, B_PILLAR = -0.05, C_PILLAR = -2.85;
    box(0.14, 3.31, CAB_W, M.paint, CAB_F - 0.04, 3.205, 0); // front bulk under the cowl
    box(0.14, 3.27, CAB_W, M.paint, CAB_R + 0.04, 3.18, 0);  // rear wall, facing the bed
    box(CAB_F - CAB_R - 0.2, 0.10, 6.1, M.paint, (CAB_F + CAB_R) / 2, BODY_Y + 0.04, 0); // floor pan
    [-1, 1].forEach(function (s) {
      // Rear quarter lower skin
      box(C_PILLAR - CAB_R, 3.27, 0.14, M.paint, (C_PILLAR + CAB_R) / 2, 3.18, s * CAB_SIDE);
      // Rocker under the front-door opening
      box(CAB_F - B_PILLAR, 0.16, 0.18, M.paint, (CAB_F + B_PILLAR) / 2, BODY_Y + 0.06, s * CAB_SIDE);
      // Rocker under the rear-door opening
      box(B_PILLAR - C_PILLAR, 0.16, 0.18, M.paint, (B_PILLAR + C_PILLAR) / 2, BODY_Y + 0.06, s * CAB_SIDE);
    });
    // Front fenders (left and right) with the wheel arch; the engine bay sits between them.
    // Shape is CCW so the bevel flares outward and normals point out.
    var fender = new THREE.Shape();
    fender.moveTo(CAB_F, BODY_Y);
    fender.lineTo(CAB_F, 4.88);
    fender.lineTo(9.0, 4.76);
    fender.quadraticCurveTo(9.3, 4.72, 9.32, 4.42);
    fender.lineTo(9.3, 2.15);
    fender.lineTo(FX + 1.78, 1.50);
    fender.absarc(FX, 1.50, 1.78, 0, Math.PI, false);
    fender.closePath();
    [-1, 1].forEach(function (s) { extrude(fender, 0.72, M.paint, s * 3.05, 0.12); });
    // Wheel-arch liners (black, open half tubes)
    function archLiner(cx, cy, r, z0, z1) {
      var g = new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), 22, 1, true, Math.PI / 2, Math.PI);
      var m = new THREE.Mesh(g, M.under); m.rotation.x = Math.PI / 2;
      add(m, cx, cy, (z0 + z1) / 2);
    }
    [-1, 1].forEach(function (s) {
      archLiner(FX, 1.50, 1.72, s * 2.3, s * 3.35);
      archLiner(RX, TR + 0.12, 1.82, s * 2.2, s * 4.0);
    });
    // Engine bay shell: floor, inner fender aprons, firewall, cowl, radiator + fan
    box(5.3, 0.08, 5.2, M.under, 6.5, 2.05, 0);
    [-1, 1].forEach(function (s) { box(5.1, 2.2, 0.06, M.under, 6.55, 3.3, s * 2.6); });
    box(0.06, 2.75, 5.3, M.under, CAB_F + 0.12, 3.45, 0);
    box(0.55, 0.06, 5.7, M.satin, CAB_F + 0.05, 4.92, 0); // cowl panel
    box(0.18, 1.65, 4.3, M.block, 8.95, 3.3, 0);          // radiator
    cyl(0.85, 0.85, 0.22, 28, M.plastic, 'x', 8.72, 3.25, 0); // fan shroud
    for (var fb = 0; fb < 7; fb++) {
      var blade = box(0.04, 0.7, 0.16, M.hose, 8.6, 3.25, 0);
      blade.rotation.x = fb / 7 * Math.PI;
    }

    /* Cummins 6.7L I-6 HO: block, black top cover with red CUMMINS, intake on the
       driver side (-z), turbo + exhaust on the passenger side (+z). */
    box(3.5, 1.15, 1.25, M.block, 6.55, 2.75, -0.05);          // block
    box(3.45, 0.32, 1.15, M.plastic, 6.55, 3.48, -0.05);        // head
    var cover = box(3.3, 0.18, 1.05, M.plastic, 6.55, 3.72, -0.05); // valve cover
    var cplate = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.78), M.cummins);
    cplate.rotation.x = -Math.PI / 2; add(cplate, 6.55, 3.815, -0.05);
    box(3.2, 0.42, 0.42, M.alum, 6.5, 3.35, -0.88);              // intake manifold
    cyl(0.22, 0.22, 0.75, 18, M.alum, 'y', 8.0, 3.75, -0.88);    // intake horn / grid heater
    tube([[8.0, 4.1, -0.88], [8.05, 4.25, -1.35], [7.75, 4.15, -1.85]], 0.17, M.hose);
    box(1.15, 0.85, 0.8, M.plastic, 7.3, 3.75, -2.05);           // air cleaner box
    tube([[7.0, 3.9, -2.05], [5.9, 4.0, -1.4], [5.2, 4.05, 0.3], [5.15, 3.95, 0.95]], 0.17, M.hose, null, 30); // to turbo inlet
    // Variable-geometry turbo (passenger side, rear of the head)
    cyl(0.34, 0.34, 0.34, 22, M.alum, 'z', 5.15, 3.75, 1.1);     // compressor housing
    var turb = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.15, 10, 20), M.iron);
    add(turb, 5.15, 3.75, 1.48);
    box(3.0, 0.3, 0.26, M.iron, 6.55, 3.05, 0.72);               // exhaust manifold
    tube([[5.15, 3.4, 1.15], [5.6, 2.6, 1.35], [8.4, 2.45, 1.6], [8.85, 2.6, 1.2]], 0.13, M.alum, null, 30); // charge pipe to intercooler
    // Oil fill cap and dipstick (yellow), passenger side of the cover
    cyl(0.09, 0.09, 0.08, 14, M.yellow, 'y', 7.6, 3.86, 0.25);
    var dip = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12), M.yellow);
    add(dip, 5.9, 3.7, 0.7);
    // Coolant (degas) bottle and washer reservoir, passenger side
    box(0.85, 0.5, 0.45, M.tank, 6.9, 3.85, 2.12);
    cyl(0.1, 0.1, 0.08, 14, M.coolant, 'y', 6.9, 4.14, 2.12);
    box(0.6, 0.55, 0.5, M.tank, 7.7, 3.5, 2.1);
    cyl(0.09, 0.09, 0.08, 14, M.washer, 'y', 7.7, 3.82, 2.1);
    // Two batteries (Cummins Ram HD), front corners, red + terminal caps
    [-1, 1].forEach(function (s) {
      box(0.8, 0.62, 0.62, M.batt, 8.45, 3.35, s * 2.07);
      cyl(0.06, 0.06, 0.08, 10, M.plus, 'y', 8.65, 3.7, s * 2.0);
      cyl(0.06, 0.06, 0.08, 10, M.batt, 'y', 8.25, 3.7, s * 2.0);
    });
    // Power distribution center (fuse box), driver side by the firewall
    box(0.9, 0.38, 0.55, M.plastic, 5.0, 3.6, -2.1);
    box(0.85, 0.06, 0.5, M.satin, 5.0, 3.82, -2.1);
    // Brake master cylinder / booster on the driver-side firewall
    cyl(0.4, 0.4, 0.3, 20, M.block, 'x', 4.2, 3.7, -1.35);
    box(0.4, 0.2, 0.22, M.tank, 4.55, 4.0, -1.35);

    // Hood: Sport Performance Hood (Night Edition), hinged at the cowl, front edge lifts.
    var HOOD_PIVOT = [CAB_F + 0.1, 4.92];
    var hood = new THREE.Group();
    hood.position.set(HOOD_PIVOT[0], HOOD_PIVOT[1], 0);
    hood.userData.part = 'hood';
    group.add(hood);
    extrude(shape([[0, -0.02], [0, 0.06], [2.8, 0.03], [5.1, -0.1], [5.38, -0.2], [5.4, -0.32], [5.28, -0.3], [5.1, -0.2], [0.2, -0.08]]), 5.3, M.paint, 0, 0.04, hood);
    extrude(shape([[0.5, 0.04], [0.85, 0.21], [4.05, 0.15], [4.55, -0.03]]), 2.3, M.paint, 0, 0.06, hood); // power dome
    box(0.08, 0.13, 1.5, M.gloss, 4.4, 0.08, 0, hood);   // scoop lip
    box(0.32, 0.1, 1.38, M.hole, 4.26, 0.07, 0, hood);   // scoop opening
    var pad = box(4.8, 0.03, 4.9, M.satin, 2.6, -0.14, 0, hood); // underhood insulation
    pad.rotation.z = -0.03;
    // Shut lines along the cowl and fenders, slightly proud of the skin.
    box(0.03, 0.02, 5.15, M.gap, 0.07, 0.08, 0, hood);
    box(5.05, 0.02, 0.03, M.gap, 2.55, 0.05,  2.63, hood);
    box(5.05, 0.02, 0.03, M.gap, 2.55, 0.05, -2.63, hood);
    var hoodHit = box(5.5, 0.45, 5.6, new THREE.MeshBasicMaterial({ visible: false }), 2.7, 0, 0, hood);
    hoodHit.userData.part = 'hood';
    // Gas struts (updated with the hood angle)
    var strutMat = M.chrome;
    var struts = [-1, 1].map(function (s) {
      var g = new THREE.Group(); g.userData.dyn = true;
      var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 8), strutMat);
      var body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 10), M.hose);
      body.position.y = 0.31;
      g.add(rod, body);
      group.add(g);
      return { g: g, rod: rod, a: new THREE.Vector3(CAB_F + 0.7, 4.3, s * 2.5), hp: new THREE.Vector2(1.4, -0.06), z: s * 2.5 };
    });

    // Greenhouse: roof and gloss-black window frames. Side/front/rear glass
    // is fitted as panes (see below) so the cabin is hollow.
    extrude(shape([[2.05, 6.3], [1.8, 6.5], [-3.82, 6.5], [-3.98, 6.3]]), 6.24, M.paint, 0, 0.06);
    var frameShape = shape([[CAB_F + 0.1, 4.84], [1.95, 6.4], [-3.92, 6.44], [-4.08, 4.78]]);
    frameShape.holes.push(
      path([[3.45, 5.0], [1.98, 6.22], [0.2, 6.26], [0.2, 5.0]]),
      path([[-0.12, 5.0], [-0.12, 6.26], [-2.7, 6.28], [-2.7, 5.0]]),
      path([[-2.98, 5.0], [-2.98, 6.28], [-3.72, 6.3], [-3.85, 5.0]])
    );
    extrude(frameShape, 0.1, M.gloss, 3.06);
    extrude(frameShape, 0.1, M.gloss, -3.06);
    // Body-side character line (catches a highlight along the black paint)
    [-1, 1].forEach(function (s) {
      box(C_PILLAR - CAB_R - 0.08, 0.05, 0.04, M.paint, (C_PILLAR + CAB_R) / 2, 4.25, s * 3.34);
      box(5.2, 0.05, 0.04, M.paint, 6.5, 4.25, s * 3.4);
      // Slim A-pillar and B-pillar shut-line caps so the door gaps read
      // against a dark reveal instead of a flush painted wall.
      box(0.045, 3.32, 0.035, M.gap, CAB_F + 0.01, 3.205, s * (CAB_SIDE + 0.07));
      box(0.10, 3.32, 0.05, M.gloss, B_PILLAR, 3.205, s * (CAB_SIDE + 0.08));
      box(0.045, 3.32, 0.03, M.gap, C_PILLAR, 3.205, s * (CAB_SIDE + 0.07));
    });
    // Wipers
    [-0.9, 1.3].forEach(function (z) { var wp = box(0.05, 0.05, 2.1, M.satin, 3.72, 4.98, z); wp.rotation.x = 0.05; });
    // Windshield and rear glass (the greenhouse is no longer a solid slab —
    // side glass is on the doors, front doors, and quarters so the cabin is visible).
    extrude(shape([[CAB_F + 0.05, 4.86], [1.95, 6.34], [1.88, 6.42], [CAB_F - 0.02, 4.94]]), 6.0, M.glass, 0);
    extrude(shape([[-3.88, 6.38], [-4.02, 4.80], [-3.94, 4.80], [-3.80, 6.38]]), 5.9, M.glass, 0);
    [-1, 1].forEach(function (s) {
      box(0.82, 1.22, 0.05, M.glass, -3.36, 5.64, s * 3.16); // quarter glass
    });
    // Door seams (side-only so they don't wall off the cabin).
    // Handles live on the opening door groups below.
    [3.78, B_PILLAR, C_PILLAR].forEach(function (x) {
      [-1, 1].forEach(function (s) { box(0.03, 3.2, 0.08, M.frame, x, 3.2, s * 3.30); });
    });
    // Running boards (black, cab length)
    [-1, 1].forEach(function (s) {
      box(7.6, 0.12, 0.5, M.satin, -0.15, 1.3, s * 3.58);
      [-3, 0, 3].forEach(function (bx) { box(0.15, 0.22, 0.4, M.frame, bx, 1.42, s * 3.35); });
    });

    // Cab doors, front and rear. Front doors hinge at the A-pillar
    // (CAB_F); rear Mega Cab doors hinge at the B-pillar. The Doors
    // button (or a tap on any cab door) swings all four out to 63 deg
    // in ~0.6 s; tap again to close.
    var rearDoors = [];
    var frontDoors = [];
    var doorCard = new THREE.MeshStandardMaterial({ color: 0x1a1b20, roughness: 0.72, metalness: 0.05 });
    var leather = new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.78, metalness: 0.02 });
    var leatherSoft = new THREE.MeshStandardMaterial({ color: 0x44444c, roughness: 0.82, metalness: 0.02 });
    var stitchMat = new THREE.MeshStandardMaterial({ color: 0xc8b89a, roughness: 0.55, metalness: 0.05 });
    var lensMat = new THREE.MeshStandardMaterial({ color: 0xf4ead0, emissive: 0xffe4b0, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.05 });
    var cabinLamps = [];
    function makeCabDoor(hingeX, doorL, s, dest) {
      var g = new THREE.Group();
      g.position.set(hingeX, 0, s * CAB_SIDE);
      g.userData.part = 'doors';
      group.add(g);
      box(doorL, 3.31, 0.12, M.paint, -doorL / 2, 3.205, 0, g);             // lower skin
      box(doorL - 0.32, 1.22, 0.05, M.glass, -doorL / 2, 5.63, 0, g);       // door glass
      box(doorL - 0.12, 0.08, 0.04, M.gloss, -doorL / 2, 4.90, 0, g);      // belt
      box(doorL - 0.12, 0.06, 0.04, M.gloss, -doorL / 2, 6.28, 0, g);      // header
      box(0.06, 1.36, 0.04, M.gloss, -0.08, 5.63, 0, g);
      box(0.06, 1.36, 0.04, M.gloss, -doorL + 0.08, 5.63, 0, g);
      box(doorL - 0.2, 3.05, 0.04, doorCard, -doorL / 2, 3.15, -s * 0.09, g); // inner card
      box(doorL - 0.16, 0.05, 0.04, M.paint, -doorL / 2, 4.25, s * 0.13, g); // character line
      // Night Edition strap handle near the trailing edge, in a shallow pocket.
      var hx = -doorL + 0.88;
      box(0.66, 0.22, 0.035, M.satin, hx, 4.45, s * 0.075, g);              // recess
      box(0.08, 0.13, 0.11, M.gloss, hx + 0.22, 4.45, s * 0.15, g);         // standoffs
      box(0.08, 0.13, 0.11, M.gloss, hx - 0.22, 4.45, s * 0.15, g);
      box(0.50, 0.085, 0.07, M.gloss, hx, 4.45, s * 0.20, g);               // strap
      if (hingeX === CAB_F && s < 0) {
        cyl(0.025, 0.025, 0.03, 10, M.bchrome, 'z', hx + 0.30, 4.36, s * 0.10, g); // key barrel
      }
      // Shut lines around the door skin (lower, glass posts, header).
      var gz = s * 0.065, gt = 0.03;
      box(doorL - 0.04, gt, 0.02, M.gap, -doorL / 2, 1.575, gz, g);        // rocker
      box(gt, 3.28, 0.02, M.gap, -0.02, 3.205, gz, g);                    // leading
      box(gt, 3.28, 0.02, M.gap, -doorL + 0.02, 3.205, gz, g);             // trailing
      box(doorL - 0.10, gt, 0.02, M.gap, -doorL / 2, 4.86, gz, g);         // belt
      box(gt, 1.36, 0.02, M.gap, -0.08, 5.63, gz, g);
      box(gt, 1.36, 0.02, M.gap, -doorL + 0.08, 5.63, gz, g);
      box(doorL - 0.10, gt, 0.02, M.gap, -doorL / 2, 6.34, gz, g);         // header
      // Interior door panel: armrest, speaker, stitch, courtesy lamp
      box(doorL - 0.35, 0.16, 0.28, leatherSoft, -doorL / 2, 3.55, -s * 0.22, g);
      box(doorL - 0.45, 0.03, 0.22, stitchMat, -doorL / 2, 3.48, -s * 0.24, g);
      box(0.42, 0.08, 0.16, M.satin, -0.85, 3.62, -s * 0.28, g);            // switch bezel
      box(0.06, 0.03, 0.08, M.gloss, -0.78, 3.67, -s * 0.30, g);
      box(0.06, 0.03, 0.08, M.gloss, -0.88, 3.67, -s * 0.30, g);
      box(0.22, 0.10, 0.08, M.satin, -0.55, 3.72, -s * 0.20, g);            // inside handle
      var spk = cyl(0.22, 0.22, 0.06, 16, M.mesh, 'z', -doorL + 0.55, 2.15, -s * 0.14, g);
      if (spk) spk.rotation.y = 0;
      box(0.16, 0.06, 0.08, lensMat, -doorL / 2, 1.95, -s * 0.16, g);       // courtesy lens
      var hit = box(doorL + 0.1, 4.9, 0.28, new THREE.MeshBasicMaterial({ visible: false }), -doorL / 2, 3.9, 0, g);
      hit.userData.part = 'doors';
      mergePartMeshes(THREE, g);
      dest.push({ g: g, side: s });
    }
    [-1, 1].forEach(function (s) {
      makeCabDoor(CAB_F, CAB_F - B_PILLAR, s, frontDoors);
    });
    [-1, 1].forEach(function (s) {
      makeCabDoor(B_PILLAR, B_PILLAR - C_PILLAR, s, rearDoors);
    });
    // applyPartPose / tap / snap walk one list of all four cab doors
    rearDoors = frontDoors.concat(rearDoors);

    // Full 2026 Ram 3500 Laramie Mega Cab interior. Seats are sized to
    // fill the door openings; headrests sit in the glass. Black leather
    // with a quilted/perforated insert, contrast stitch, and an embossed
    // Laramie script. No serials or personal marks.
    var carpet = new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.9, metalness: 0 });
    var headliner = new THREE.MeshStandardMaterial({ color: 0x2a2b30, roughness: 0.85, metalness: 0 });
    var beltWeb = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.7, metalness: 0.05 });
    var dashMat = new THREE.MeshStandardMaterial({ color: 0x1a1b20, roughness: 0.62, metalness: 0.08 });
    var screenGlass = new THREE.MeshStandardMaterial({ color: 0x0a1020, roughness: 0.18, metalness: 0.35 });
    function quiltMaps(THREE) {
      var col = canvasTex(THREE, 512, 512, function (g, w, h) {
        g.fillStyle = '#3a3a40'; g.fillRect(0, 0, w, h);
        var step = 48;
        g.fillStyle = 'rgba(0,0,0,0.35)';
        for (var y = 0; y < h + step; y += step) {
          for (var x = 0; x < w + step; x += step) {
            for (var r = 0; r < 6; r++) {
              for (var c = 0; c < 6; c++) {
                g.beginPath();
                g.arc(x + 10 + c * 5.2, y + 10 + r * 5.2, 0.9, 0, Math.PI * 2);
                g.fill();
              }
            }
          }
        }
        g.strokeStyle = 'rgba(200,184,154,0.7)';
        g.lineWidth = 1.6;
        for (var i = -h; i < w + h; i += step) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i - h, h); g.stroke();
        }
      });
      var bump = canvasTex(THREE, 512, 512, function (g, w, h) {
        g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
        var step = 36;
        g.strokeStyle = '#b0b0b0'; g.lineWidth = 2;
        for (var i = -h; i < w + h; i += step) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i - h, h); g.stroke();
        }
        g.fillStyle = '#5a5a5a';
        for (var y = 0; y < h; y += 5) {
          for (var x = 0; x < w; x += 5) g.fillRect(x, y, 1.2, 1.2);
        }
      });
      col.wrapS = col.wrapT = bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
      col.repeat.set(2, 2); bump.repeat.set(2, 2);
      return { map: col, bump: bump };
    }
    var qmap = quiltMaps(THREE);
    var quilt = new THREE.MeshStandardMaterial({
      map: qmap.map, bumpMap: qmap.bump, bumpScale: 0.04,
      color: 0xffffff, metalness: 0.05, roughness: 0.58
    });
    var laramieEmboss = badgeMat('LARAMIE', { w: 1024, h: 128, color: '#4a4a50', font: '700 96px Georgia, "Times New Roman", serif', spread: 1.15 });
    function addCabinLamp(x, y, z, color, dist, gain) {
      var L = new THREE.PointLight(color || 0xfff1d6, 0, dist || 5.5, 1.6);
      L.position.set(x, y, z);
      L.userData.gain = gain || 1.2;
      group.add(L);
      cabinLamps.push(L);
      return L;
    }

    box(CAB_F - CAB_R - 0.3, 0.08, 6.0, carpet, (CAB_F + CAB_R) / 2, 1.68, 0);
    box(CAB_F - CAB_R - 0.5, 0.05, 5.9, headliner, (CAB_F + CAB_R) / 2, 6.18, 0);
    box(0.08, 4.4, 6.0, doorCard, CAB_R + 0.14, 3.9, 0); // interior rear wall
    box(0.08, 2.6, 6.0, doorCard, CAB_F - 0.16, 3.1, 0); // firewall trim
    // A / B / C pillar trim
    [-1, 1].forEach(function (s) {
      box(0.14, 2.2, 0.18, M.satin, CAB_F - 0.22, 5.0, s * 2.92); // A
      box(0.16, 4.6, 0.22, M.satin, B_PILLAR, 3.95, s * 2.95);    // B
      box(0.14, 2.4, 0.18, M.satin, C_PILLAR + 0.08, 4.95, s * 2.92); // C
    });
    // Rear-window shelf / defrost area
    box(0.35, 0.12, 5.6, doorCard, CAB_R + 0.38, 4.82, 0);
    box(0.20, 0.08, 5.4, M.satin, CAB_R + 0.32, 6.05, 0);

    // Quilted insert slightly proud of a leather shell.
    function quiltPad(lx, ly, lz, x, y, z, rx, ry, rz, parent) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), quilt);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
      m.castShadow = true; m.receiveShadow = true;
      (parent || group).add(m);
      return m;
    }
    function headrestAt(x, y, z, parent) {
      box(0.20, 0.48, 0.72, leather, x, y, z, parent);
      quiltPad(0.08, 0.36, 0.52, x + 0.10, y, z, 0, 0, 0, parent);
      box(0.04, 0.22, 0.04, M.satin, x, y - 0.32, z + 0.16, parent);
      box(0.04, 0.22, 0.04, M.satin, x, y - 0.32, z - 0.16, parent);
    }
    function laramieScript(x, y, z, sideRot, parent) {
      var b = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.10), laramieEmboss);
      b.rotation.y = Math.PI / 2 + (sideRot || 0);
      add(b, x, y, z, parent);
    }

    // Front buckets: fill the front-door openings, headrests in the glass.
    // Cushion top ~19 in above the carpet (y=3.26); headrest top ~ y=5.80.
    var CUSH_TOP = 3.26, CUSH_H = 0.50;
    [-1, 1].forEach(function (s) {
      var z = s * 1.12;
      var xC = 2.12;
      box(1.72, CUSH_H, 1.90, leather, xC, CUSH_TOP - CUSH_H / 2, z);
      box(1.58, 0.24, 0.24, leather, xC, CUSH_TOP + 0.10, z + 0.86);
      box(1.58, 0.24, 0.24, leather, xC, CUSH_TOP + 0.10, z - 0.86);
      quiltPad(1.32, 0.08, 1.16, xC, CUSH_TOP + 0.04, z);
      var back = box(0.55, 2.02, 1.90, leather, 1.16, 4.20, z);
      back.rotation.z = 0.16;
      box(0.24, 1.78, 0.22, leather, 1.20, 4.16, z + 0.86);
      box(0.24, 1.78, 0.22, leather, 1.20, 4.16, z - 0.86);
      quiltPad(0.18, 1.48, 1.16, 1.38, 4.12, z, 0, 0, 0.16);
      laramieScript(1.46, 5.00, z);
      headrestAt(1.08, 5.64, z);
      // Track and outboard side trim / seat controls
      box(1.15, 0.10, 0.78, M.satin, xC, 1.92, z);
      box(0.16, 0.26, 0.16, M.satin, xC + 0.40, 1.84, z);
      box(0.16, 0.26, 0.16, M.satin, xC - 0.40, 1.84, z);
      box(0.70, 0.28, 0.10, M.satin, xC + 0.10, 2.55, z + s * 0.98);
      box(0.08, 0.04, 0.05, M.gloss, xC - 0.05, 2.58, z + s * 1.04);
      box(0.08, 0.04, 0.05, M.gloss, xC + 0.10, 2.58, z + s * 1.04);
      box(0.08, 0.04, 0.05, M.gloss, xC + 0.25, 2.58, z + s * 1.04);
      // Front seatbelts, B-pillar to buckle
      box(0.04, 2.4, 0.02, beltWeb, 0.15, 4.15, z + s * 0.95);
      box(0.12, 0.10, 0.08, M.chrome, 2.35, 3.28, z + s * 0.35);
    });

    // Full-length center console: armrest, cupholders, a short faceplate
    box(2.35, 0.62, 0.78, leather, 1.85, 2.40, 0);
    box(1.15, 0.12, 0.74, leatherSoft, 1.35, 2.78, 0); // armrest lid
    box(0.95, 0.02, 0.02, stitchMat, 1.35, 2.85, 0.28);
    box(0.95, 0.02, 0.02, stitchMat, 1.35, 2.85, -0.28);
    box(0.62, 0.08, 0.70, M.satin, 2.62, 2.68, 0);
    cyl(0.10, 0.10, 0.08, 16, M.satin, 'y', 2.72, 2.66, 0.18);
    cyl(0.10, 0.10, 0.08, 16, M.satin, 'y', 2.72, 2.66, -0.18);
    box(0.16, 0.05, 0.30, M.gloss, 2.40, 2.72, 0);
    box(0.55, 0.22, 0.55, dashMat, 2.95, 2.55, 0); // console nose into the dash

    // Level 2 dash and 14.4 in landscape screen (~12.2 x 7.6 in)
    box(0.85, 1.05, 5.7, dashMat, 3.38, 3.45, 0);
    box(0.20, 0.28, 5.5, dashMat, 3.55, 4.02, 0); // brow
    box(0.12, 0.42, 1.15, M.satin, 3.62, 3.58, -1.85); // cluster glass
    var scr = canvasTex(THREE, 512, 320, function (g, w, h) {
      g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#152038'; g.fillRect(16, 16, w - 32, h - 32);
      g.strokeStyle = 'rgba(180,200,230,0.25)'; g.strokeRect(16, 16, w - 32, h - 32);
      g.fillStyle = 'rgba(200,210,230,0.35)';
      g.font = '600 28px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('12:00', w / 2, 70);
      for (var i = 0; i < 6; i++) {
        var cx = 90 + (i % 6) * 70, cy = 200;
        g.fillStyle = 'rgba(160,180,210,0.28)';
        g.beginPath(); g.roundRect ? g.roundRect(cx - 22, cy - 22, 44, 44, 8) : g.fillRect(cx - 22, cy - 22, 44, 44);
        g.fill();
      }
    });
    var scrMat = new THREE.MeshBasicMaterial({ map: scr });
    var screen = new THREE.Mesh(new THREE.PlaneGeometry(14.4 / 12 * 0.85, 14.4 / 12 * 0.53), scrMat);
    screen.rotation.y = Math.PI / 2;
    add(screen, 3.74, 3.58, 0.55);
    box(0.06, 0.72, 1.12, M.gloss, 3.70, 3.58, 0.55); // screen bezel edge
    // Vents
    [-2.2, -0.55, 1.15, 2.35].forEach(function (z) {
      box(0.08, 0.12, 0.38, M.satin, 3.68, 4.00, z);
    });

    // Steering wheel, US driver, ~15 in rim
    (function () {
      var wx = 3.05, wy = 3.48, wz = -1.12;
      var rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 16, 40), leather);
      rim.rotation.y = Math.PI / 2;
      rim.rotation.z = 0.28;
      add(rim, wx, wy, wz);
      cyl(0.10, 0.10, 0.06, 16, M.satin, 'x', wx, wy, wz);
      box(0.04, 0.32, 0.04, M.satin, wx, wy + 0.18, wz);
      box(0.28, 0.04, 0.04, M.satin, wx, wy - 0.04, wz + 0.18);
      box(0.28, 0.04, 0.04, M.satin, wx, wy - 0.04, wz - 0.18);
      var col = cyl(0.05, 0.06, 0.48, 12, M.satin, 'x', wx + 0.24, wy - 0.10, wz);
      col.rotation.z = 0.22;
    })();

    // Rear Mega Cab 60/40 bench (default) or a sleeper on the folded bench.
    // Cushions stay. Upright backs and headrests hide in bed mode. A folded
    // seatback lies on the cushions, and the mattress sits on that stack,
    // not on the cab floor.
    var rearSeatsG = new THREE.Group();
    rearSeatsG.userData.dyn = true;
    group.add(rearSeatsG);
    var rearBacksG = new THREE.Group();
    rearBacksG.userData.dyn = true;
    rearSeatsG.add(rearBacksG);
    var rearFoldG = new THREE.Group();
    rearFoldG.userData.dyn = true;
    rearFoldG.visible = false;
    rearSeatsG.add(rearFoldG);
    var rxC = -1.42;
    // 40 percent, driver (-z)
    box(1.58, CUSH_H, 2.22, leather, rxC, CUSH_TOP - CUSH_H / 2, -1.58, rearSeatsG);
    quiltPad(1.28, 0.08, 1.70, rxC, CUSH_TOP + 0.02, -1.58, 0, 0, 0, rearSeatsG);
    var rb40 = box(0.48, 2.00, 2.22, leather, rxC - 0.70, 4.16, -1.58, rearBacksG);
    rb40.rotation.z = 0.14;
    quiltPad(0.16, 1.42, 1.55, rxC - 0.52, 4.10, -1.58, 0, 0, 0.14, rearBacksG);
    laramieScript(rxC - 0.54, 5.00, -1.58, 0, rearBacksG);
    // 60 percent, passenger (+z)
    box(1.58, CUSH_H, 3.10, leather, rxC, CUSH_TOP - CUSH_H / 2, 1.14, rearSeatsG);
    quiltPad(1.28, 0.08, 2.40, rxC, CUSH_TOP + 0.02, 1.14, 0, 0, 0, rearSeatsG);
    var rb60 = box(0.48, 2.00, 3.10, leather, rxC - 0.70, 4.16, 1.14, rearBacksG);
    rb60.rotation.z = 0.14;
    quiltPad(0.16, 1.42, 2.30, rxC - 0.52, 4.10, 1.14, 0, 0, 0.14, rearBacksG);
    laramieScript(rxC - 0.54, 5.00, 1.55, 0, rearBacksG);
    // Three headrests
    headrestAt(rxC - 0.82, 5.62, -1.70, rearBacksG);
    headrestAt(rxC - 0.82, 5.62, 0.00, rearBacksG);
    headrestAt(rxC - 0.82, 5.62, 1.70, rearBacksG);
    // Fold-down center armrest (down, in the 60 next to the split)
    box(0.85, 0.14, 0.48, leatherSoft, rxC + 0.15, CUSH_TOP + 0.28, 0.22, rearBacksG);
    box(0.70, 0.04, 0.36, quilt, rxC + 0.15, CUSH_TOP + 0.36, 0.22, rearBacksG);
    cyl(0.05, 0.05, 0.06, 12, M.satin, 'y', rxC + 0.40, CUSH_TOP + 0.34, 0.10, rearBacksG);
    cyl(0.05, 0.05, 0.06, 12, M.satin, 'y', rxC + 0.40, CUSH_TOP + 0.34, 0.34, rearBacksG);
    // Seatbacks folded flat on the cushions. Slightly larger than the
    // mattress so a leather edge shows around the sheet.
    var FOLD_T = 0.42;
    box(3.62, FOLD_T, 5.28, leather, -1.95, CUSH_TOP + FOLD_T / 2, 0, rearFoldG);
    // Rear belts at the C / B pillars stay with the cab (not the bench).
    [-1.7, 0, 1.7].forEach(function (z) {
      box(0.04, 2.2, 0.02, beltWeb, C_PILLAR + 0.22, 4.05, z);
    });

    // Regular mattress that fills the Mega Cab rear: about 9 in thick,
    // fitted-sheet look, slightly rounded edges and a simple seam.
    // Inboard of the B/C pillar trim (z half-width 2.52) and well below
    // the door belt, so open (and closed) doors do not clip it.
    var rearBedG = new THREE.Group();
    rearBedG.userData.dyn = true;
    rearBedG.visible = false;
    group.add(rearBedG);
    var sheetMap = canvasTex(THREE, 256, 256, function (g, w, h) {
      g.fillStyle = '#d9d5cc'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      for (var sx = 0; sx < w; sx += 2) g.fillRect(sx, 0, 1, h);
      g.fillStyle = 'rgba(0,0,0,0.05)';
      for (var sy = 0; sy < h; sy += 2) g.fillRect(0, sy, w, 1);
      var rnds = seeded(71);
      for (var i = 0; i < 36; i++) {
        g.strokeStyle = 'rgba(0,0,0,' + (0.025 + rnds() * 0.04) + ')';
        g.lineWidth = 1 + rnds() * 2;
        g.beginPath();
        g.moveTo(rnds() * w, rnds() * h);
        g.quadraticCurveTo(rnds() * w, rnds() * h, rnds() * w, rnds() * h);
        g.stroke();
      }
    });
    sheetMap.wrapS = sheetMap.wrapT = THREE.RepeatWrapping;
    sheetMap.repeat.set(2.2, 3.4);
    sheetMap.anisotropy = 2;
    var sheet = new THREE.MeshStandardMaterial({ map: sheetMap, color: 0xffffff, roughness: 0.82, metalness: 0 });
    var piped = new THREE.MeshStandardMaterial({ color: 0xc5c1b8, roughness: 0.7, metalness: 0 });
    var blanketMat = new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.86, metalness: 0 });
    var blanketFold = new THREE.MeshStandardMaterial({ color: 0x3a4452, roughness: 0.84, metalness: 0 });
    var MX = -1.95, MZ = 0;
    var MLX = 3.42, MLY = 0.75, MLZ = 5.04; // 9 in thick, fills the rear
    // On the folded seatbacks (cushion top plus the fold), below the door glass.
    var platTop = CUSH_TOP + 0.42;
    var mattY = platTop + MLY / 2 + 0.012;
    var cr = 0.10;
    box(MLX - 2 * cr, MLY, MLZ, sheet, MX, mattY, MZ, rearBedG);
    box(MLX, MLY, MLZ - 2 * cr, sheet, MX, mattY, MZ, rearBedG);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) {
      cyl(cr, cr, MLY, 10, sheet, 'y', MX + s[0] * (MLX / 2 - cr), mattY, MZ + s[1] * (MLZ / 2 - cr), rearBedG);
    });
    // Slight crown so the fitted sheet does not look like a hard box.
    box(MLX - 0.14, 0.05, MLZ - 0.14, sheet, MX, platTop + MLY + 0.01, MZ, rearBedG);
    // Piped seam around the top edge, and a fitted-sheet hem at the bottom.
    var topSeamY = platTop + MLY - 0.02, hemY = platTop + 0.03;
    box(MLX - 2 * cr, 0.03, 0.03, piped, MX, topSeamY, MZ + MLZ / 2 - 0.015, rearBedG);
    box(MLX - 2 * cr, 0.03, 0.03, piped, MX, topSeamY, MZ - MLZ / 2 + 0.015, rearBedG);
    box(0.03, 0.03, MLZ - 2 * cr, piped, MX + MLX / 2 - 0.015, topSeamY, MZ, rearBedG);
    box(0.03, 0.03, MLZ - 2 * cr, piped, MX - MLX / 2 + 0.015, topSeamY, MZ, rearBedG);
    box(MLX - 2 * cr, 0.025, 0.025, piped, MX, hemY, MZ + MLZ / 2 - 0.015, rearBedG);
    box(MLX - 2 * cr, 0.025, 0.025, piped, MX, hemY, MZ - MLZ / 2 + 0.015, rearBedG);
    box(0.025, 0.025, MLZ - 2 * cr, piped, MX + MLX / 2 - 0.015, hemY, MZ, rearBedG);
    box(0.025, 0.025, MLZ - 2 * cr, piped, MX - MLX / 2 + 0.015, hemY, MZ, rearBedG);
    // Pillow (plain case, slightly brighter than the sheet so it reads)
    // and a folded blanket stay on the mattress.
    var topY = platTop + MLY;
    var caseMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.86, metalness: 0 });
    var pillow = box(0.62, 0.32, 1.28, caseMat, -2.35, topY + 0.18, 0.40, rearBedG);
    pillow.rotation.y = 0.28;
    pillow.rotation.z = -0.10;
    var pillow2 = box(0.52, 0.20, 1.12, caseMat, -2.46, topY + 0.12, 0.48, rearBedG);
    pillow2.rotation.y = 0.34;
    box(1.18, 0.08, 1.58, blanketMat, -0.90, topY + 0.05, -1.32, rearBedG);
    box(1.08, 0.06, 1.44, blanketFold, -0.86, topY + 0.11, -1.28, rearBedG);
    box(0.96, 0.05, 1.28, blanketMat, -0.92, topY + 0.16, -1.24, rearBedG);
    box(0.80, 0.015, 0.015, piped, -0.92, topY + 0.19, -0.78, rearBedG);

    // Cabin lighting: dome plus footwells and a soft fill. On with the
    // doors or the Cabin light button.
    cyl(0.16, 0.16, 0.04, 16, lensMat, 'y', 1.6, 6.10, 0);
    cyl(0.14, 0.14, 0.03, 16, lensMat, 'y', -1.5, 6.10, 0);
    var domeLight = new THREE.PointLight(0xfff2d6, 0, 10, 1.6);
    domeLight.position.set(-0.2, 5.85, 0);
    group.add(domeLight);
    addCabinLamp(2.1, 2.15, -2.15, 0xffe3b0, 4.0, 0.9);
    addCabinLamp(2.1, 2.15, 2.15, 0xffe3b0, 4.0, 0.9);
    addCabinLamp(-1.4, 2.2, 0, 0xffe3b0, 4.5, 0.9);
    addCabinLamp(0.2, 5.65, 0, 0xfff6e0, 10, 2.4);

    // Front: body-color grille surround, gloss-black honeycomb insert,
    // black RAM letters on a thicker crossbar, LED headlamps with a C-DRL.
    box(0.34, 0.30, 4.72, M.paint, 9.22, 4.66, 0);
    box(0.34, 0.26, 4.72, M.paint, 9.22, 2.62, 0);
    [-1, 1].forEach(function (s) { box(0.34, 2.04, 0.24, M.paint, 9.22, 3.64, s * 2.24); });
    // slight inner lip so the surround reads as a frame
    box(0.08, 0.06, 4.36, M.gloss, 9.38, 4.48, 0);
    box(0.08, 0.06, 4.36, M.gloss, 9.38, 2.80, 0);
    [-1, 1].forEach(function (s) { box(0.08, 1.68, 0.06, M.gloss, 9.38, 3.64, s * 2.12); });
    var gmesh = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.75), M.grille);
    gmesh.rotation.y = Math.PI / 2; add(gmesh, 9.06, 3.62, 0);
    box(0.26, 0.48, 4.36, M.gloss, 9.22, 3.62, 0);   // center crossbar
    var ramBadge = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.40), badgeMat('R A M', { w: 1024, h: 128, color: '#6a6b74', spread: 1.25 }));
    ramBadge.rotation.y = Math.PI / 2; add(ramBadge, 9.36, 3.62, 0);
    [4.05, 4.22, 4.38, 2.88, 3.05, 3.22].forEach(function (y) { box(0.14, 0.055, 4.28, M.gloss, 9.18, y, 0); });
    var glowPts = []; // [x, y, z, nx, nz, color, size]
    [-1, 1].forEach(function (s) {
      box(0.32, 0.86, 1.12, M.gloss, 9.22, 4.12, s * 2.80);               // black bezel
      // projector rings + LED projectors
      cyl(0.16, 0.16, 0.04, 16, M.bchrome, 'x', 9.34, 4.18, s * 2.50);
      cyl(0.16, 0.16, 0.04, 16, M.bchrome, 'x', 9.34, 4.18, s * 2.96);
      cyl(0.135, 0.135, 0.09, 16, M.proj, 'x', 9.40, 4.18, s * 2.50);
      cyl(0.135, 0.135, 0.09, 16, M.proj, 'x', 9.40, 4.18, s * 2.96);
      // C-shaped DRL: top, outboard upright, bottom, short inboard hooks
      box(0.05, 0.07, 1.02, M.drl, 9.40, 4.48, s * 2.80);
      box(0.05, 0.74, 0.07, M.drl, 9.40, 4.14, s * 3.28);
      box(0.05, 0.07, 1.02, M.drl, 9.40, 3.80, s * 2.80);
      box(0.05, 0.16, 0.07, M.drl, 9.40, 4.38, s * 2.32);
      box(0.05, 0.16, 0.07, M.drl, 9.40, 3.90, s * 2.32);
      box(0.05, 0.05, 0.48, M.amber, 9.40, 3.92, s * 2.50);                // turn signal
      glowPts.push([9.55, 4.18, s * 2.80, 1, 0, 0xe8f0ff, 1.75]);
      // Bumper fog lamps (black bezels)
      box(0.05, 0.3, 0.55, M.gloss, 9.57, 1.95, s * 2.55);
      cyl(0.1, 0.1, 0.05, 14, M.fog, 'x', 9.6, 1.95, s * 2.55);
      glowPts.push([9.7, 1.95, s * 2.55, 1, 0, 0xfff2d8, 0.8]);
    });
    // Front bumper (body color per Night Edition), black lower valance and intake
    extrude(shape([[9.05, 1.25], [9.42, 1.3], [9.55, 1.7], [9.55, 2.25], [9.42, 2.62], [9.1, 2.66]]), 6.9, M.paint, 0, 0.06);
    box(0.35, 0.2, 5.6, M.satin, 9.35, 1.18, 0);
    box(0.04, 0.38, 2.5, M.mesh, 9.62, 1.95, 0);
    // Black trailer-tow mirrors (Night Edition GT4). Kept out of the width check
    // (published width is without mirrors). Dual tubular arms
    // from a door sail into a cap-and-chin housing, with a convex
    // spotter. Lights from the 2026 Ram HD QSG (forward utility + rear
    // guidance), Mopar 68620524AB / 68620525AB outboard LED, courtesy
    // / puddle, and BSM.
    skipDim = true;
    [-1, 1].forEach(function (s) {
      // Sail / door mount just outboard of the belt
      box(0.36, 0.72, 0.20, M.gloss, 3.52, 5.32, s * 3.32);
      box(0.22, 0.16, 0.16, M.gloss, 3.50, 5.58, s * 3.42);
      box(0.22, 0.16, 0.16, M.gloss, 3.50, 5.08, s * 3.42);
      // Dual tubular arms + mid sleeves (telescoping look)
      cyl(0.048, 0.048, 0.95, 12, M.gloss, 'z', 3.48, 5.58, s * 3.72);
      cyl(0.048, 0.048, 0.95, 12, M.gloss, 'z', 3.48, 5.08, s * 3.72);
      cyl(0.058, 0.058, 0.32, 12, M.satin, 'z', 3.48, 5.58, s * 3.78);
      cyl(0.058, 0.058, 0.32, 12, M.satin, 'z', 3.48, 5.08, s * 3.78);
      // Housing: main body, cap, lower chin
      box(0.30, 0.78, 0.56, M.gloss, 3.40, 5.50, s * 4.18);
      box(0.33, 0.12, 0.60, M.gloss, 3.40, 5.94, s * 4.18);
      box(0.28, 0.20, 0.50, M.gloss, 3.38, 5.02, s * 4.16);
      // Glass bezel + primary glass on the inboard face
      box(0.03, 0.76, 0.50, M.satin, 3.250, 5.52, s * 4.18);
      box(0.018, 0.70, 0.46, M.mirror, 3.232, 5.52, s * 4.18);
      // Convex spotter in the lower inboard corner
      cyl(0.13, 0.13, 0.03, 16, M.mirror, 'x', 3.228, 5.04, s * 4.22);
      cyl(0.145, 0.145, 0.02, 16, M.satin, 'x', 3.240, 5.04, s * 4.22);
      // Amber marker / turn LED along the TOP of the housing cap
      box(0.28, 0.05, 0.54, M.amber, 3.40, 6.01, s * 4.18);
      glowPts.push([3.40, 6.08, s * 4.18, 0, s, 0xff9a00, 0.55]);
      // Courtesy / puddle under the chin
      cyl(0.055, 0.055, 0.03, 12, M.head, 'y', 3.40, 4.90, s * 4.16);
      glowPts.push([3.40, 4.74, s * 4.16, 0, s, 0xf4f6ff, 0.35]);
      var puddle = new THREE.PointLight(0xfff4e0, 0.45, 3.0, 1.8);
      puddle.position.set(3.40, 4.72, s * 4.16);
      group.add(puddle);
      // Forward utility light (front of the housing)
      cyl(0.07, 0.07, 0.04, 12, M.fog, 'x', 3.58, 5.08, s * 4.18);
      glowPts.push([3.70, 5.08, s * 4.18, 1, 0, 0xf4f6ff, 0.4]);
      // Rear guidance / reverse utility (back of the housing)
      cyl(0.06, 0.06, 0.03, 12, M.head, 'x', 3.22, 5.00, s * 4.16);
      glowPts.push([3.10, 5.00, s * 4.16, -1, 0, 0xf4f6ff, 0.35]);
      // Blind-spot indicator in the upper inboard corner of the glass
      box(0.006, 0.07, 0.10, M.amber, 3.220, 5.78, s * (4.18 - 0.16));
    });
    skipDim = false;
    // Badges (black): LARAMIE on the front doors, 3500 on the front fenders
    var lar = badgeMat('LARAMIE', { w: 1024, h: 128, color: '#4a4b53', font: '700 96px Georgia, "Times New Roman", serif', spread: 1.1 });
    var hd = badgeMat('3500', { w: 512, h: 128, color: '#4a4b53' });
    var ramDoor = badgeMat('RAM', { w: 512, h: 128, color: '#3a3b42', spread: 1.25 });
    var nightB = NIGHT_BADGE ? badgeMat('NIGHT', { w: 512, h: 128, color: '#3a3b42', spread: 1.1 }) : null;
    [-1, 1].forEach(function (s) {
      var doorG = null;
      frontDoors.forEach(function (d) { if (d.side === s) doorG = d.g; });
      var b1 = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.16), lar);
      if (s < 0) b1.rotation.y = Math.PI;
      add(b1, 2.75 - CAB_F, 2.4, s * (3.345 - CAB_SIDE), doorG);
      var b2 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.17), hd);
      if (s < 0) b2.rotation.y = Math.PI;
      add(b2, 4.6, 3.75, s * 3.405);
      // black RAM badge low on the front door (Claudio's truck photo)
      var b3 = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.2), ramDoor);
      if (s < 0) b3.rotation.y = Math.PI;
      add(b3, 2.6 - CAB_F, 2.05, s * (3.346 - CAB_SIDE), doorG);
      if (NIGHT_BADGE) {
        var b4 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.15), nightB);
        if (s < 0) b4.rotation.y = Math.PI;
        add(b4, 4.6, 3.5, s * 3.405);
      }
    });
    // Cab roof clearance lamps: 3 center ID lamps + 2 outer (DRW group)
    [-0.5, 0, 0.5, -2.45, 2.45].forEach(function (z) {
      box(0.16, 0.08, 0.3, M.amber, 1.95, 6.56, z);
      glowPts.push([2.05, 6.6, z, 1, 0, 0xffa020, 0.45]);
    });
    box(0.06, 0.1, 1.0, M.red, -4.05, 6.42, 0); // 3rd brake light

    // Bed: 8 ft box (98.3 in floor), Mopar spray-in liner (XMF),
    // body-color sides, tailgate. Rail top at 57.5 in, floor 20.1 in down.
    var BX1 = -4.45, BL = 98.3 / 12 - 0.32, BX0 = BX1 - BL, BC = (BX0 + BX1) / 2;
    var RAIL_Y = 57.5 / 12, FLOOR_Y = RAIL_Y - 20.1 / 12;
    var bedFloor = box(BL, 0.15, 6.2, M.satin, BC, FLOOR_Y - 0.08, 0);
    bedFloor.userData.dim = 'bed';
    bedFloor.userData.part = 'bed';
    var liner = new THREE.Mesh(new THREE.PlaneGeometry(BL - 0.08, 6.05, 1, 1), M.liner);
    liner.rotation.x = -Math.PI / 2;
    add(liner, BC, FLOOR_Y, 0);
    // Factory floor stampings: shallow longitudinal ribs, coated (not a drop-in).
    function ribHalfW(x) {
      return Math.abs(x - RX) < 1.45 ? 2.12 : 2.82;
    }
    for (var rz = -2.7; rz <= 2.7; rz += 0.32) {
      // three segments so ribs narrow between the wheel wells
      [[BX1 - 0.25, RX + 1.5], [RX + 1.5, RX - 1.5], [RX - 1.5, BX0 + 0.25]].forEach(function (seg) {
        var x0 = Math.max(seg[1], BX0 + 0.2), x1 = Math.min(seg[0], BX1 - 0.2);
        var len = x1 - x0;
        if (len < 0.3) return;
        var mid = (x0 + x1) / 2, hw = ribHalfW(mid);
        if (Math.abs(rz) > hw - 0.08) return;
        box(len, 0.045, 0.17, M.liner, mid, FLOOR_Y + 0.022, rz);
      });
    }
    [-1, 1].forEach(function (s) {
      box(BL, 1.78, 0.22, M.paint, BC, FLOOR_Y + 0.89, s * 3.2);
      box(BL, 0.1, 0.42, M.liner, BC, RAIL_Y, s * 3.22); // spray-in wraps over the rail tops
      box(BL - 0.4, 1.5, 0.04, M.liner, BC, FLOOR_Y + 0.86, s * 3.08); // smooth coated inner walls
      // Wheel-well hump over the axle. A dome (no flat end cap facing
      // the tailgate). Crown is in the bed, over the tire; the outer
      // side tucks into the wall. The old quarter-pipe stood the cut
      // face toward the bed, so the protrusion pointed the wrong way.
      var well = new THREE.Mesh(
        new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        M.liner
      );
      well.scale.set(1.35, 0.92, 0.78);
      add(well, RX, FLOOR_Y, s * 2.62);
      // Square tie-down cutouts near the top of the front corners.
      box(0.16, 0.16, 0.06, M.hole, BX1 - 0.35, RAIL_Y - 0.35, s * 3.05);
    });
    box(0.22, 1.78, 6.62, M.paint, BX1 + 0.16, FLOOR_Y + 0.89, 0);
    // Dark reveal between the cab rear wall and the bed front.
    box(0.04, 1.85, 6.55, M.gap, (CAB_R + BX1) / 2, FLOOR_Y + 0.90, 0);
    // Coated front bulkhead with the factory waffle stampings (in front of the paint box).
    var bulk = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.7), M.linerWaffle);
    bulk.rotation.y = -Math.PI / 2; // face into the bed (−x)
    add(bulk, BX1 - 0.08, FLOOR_Y + 0.85, 0);
    add(new THREE.PointLight(0xfff4e8, 8, 5.5, 2), BX1 - 1.1, FLOOR_Y + 1.3, 0);
    box(0.14, 0.08, 6.3, M.liner, BX1 + 0.02, RAIL_Y, 0); // front rail top, coated
    var TG_HINGE_Y = FLOOR_Y - 0.13;
    var tailgate = new THREE.Group();
    tailgate.position.set(BX0, TG_HINGE_Y, 0);
    tailgate.userData.part = 'tailgate';
    group.add(tailgate);
    box(0.22, 1.88, 6.0, M.paint, 0.12, (FLOOR_Y + 0.89) - TG_HINGE_Y, 0, tailgate);
    box(0.06, 0.3, 1.6, M.gloss, -0.02, (RAIL_Y - 0.35) - TG_HINGE_Y, 0, tailgate);      // handle bezel
    box(0.10, 0.06, 1.15, M.gloss, -0.05, (RAIL_Y - 0.35) - TG_HINGE_Y, 0, tailgate);    // handle bar
    var tgy = (FLOOR_Y + 0.89) - TG_HINGE_Y;
    box(0.04, 1.88, 0.03, M.gap, 0.01, tgy,  3.01, tailgate);
    box(0.04, 1.88, 0.03, M.gap, 0.01, tgy, -3.01, tailgate);
    box(0.04, 0.03, 5.95, M.gap, 0.01, tgy + 0.95, 0, tailgate);
    // Inner tailgate: spray-in coat, stamped ribs, bolt dots.
    box(0.04, 1.76, 5.85, M.liner, 0.24, (FLOOR_Y + 0.89) - TG_HINGE_Y, 0, tailgate);
    for (var tgz = -2.55; tgz <= 2.55; tgz += 0.32) {
      box(0.03, 1.6, 0.14, M.liner, 0.27, (FLOOR_Y + 0.83) - TG_HINGE_Y, tgz, tailgate);
    }
    [-1.8, -0.6, 0.6, 1.8].forEach(function (z) {
      [FLOOR_Y + 0.32, FLOOR_Y + 1.12].forEach(function (y) {
        add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M.satin), 0.29, y - TG_HINGE_Y, z, tailgate);
      });
    });
    var tgRam = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.62), badgeMat('R A M', { w: 1024, h: 192, color: '#3c3d44', spread: 1.2 }));
    tgRam.rotation.y = -Math.PI / 2; add(tgRam, -0.002, (FLOOR_Y + 0.91) - TG_HINGE_Y, 0, tailgate);
    var tgHit = box(0.9, 2.05, 6.8, new THREE.MeshBasicMaterial({ visible: false }), 0.15, (FLOOR_Y + 0.86) - TG_HINGE_Y, 0, tailgate);
    tgHit.userData.part = 'tailgate';
    // Taillamps: black bezels, dark-tinted lenses, wraparound LED C-signature
    [-1, 1].forEach(function (s) {
      box(0.24, 1.42, 0.44, M.gloss, BX0 - 0.06, RAIL_Y - 0.86, s * 3.12);
      box(0.42, 1.42, 0.14, M.gloss, BX0 + 0.10, RAIL_Y - 0.86, s * 3.31); // side wrap housing
      box(0.03, 1.26, 0.36, M.tail, BX0 - 0.19, RAIL_Y - 0.86, s * 3.12);
      box(0.36, 1.26, 0.03, M.tail, BX0 + 0.08, RAIL_Y - 0.86, s * 3.38);
      // C signature: top hook, outboard rear bar, side wrap, bottom hook
      box(0.03, 0.08, 0.34, M.ledRed, BX0 - 0.22, RAIL_Y - 0.28, s * 3.12);
      box(0.03, 1.28, 0.08, M.ledRed, BX0 - 0.22, RAIL_Y - 0.86, s * 3.26);
      box(0.40, 1.28, 0.05, M.ledRed, BX0 + 0.10, RAIL_Y - 0.86, s * 3.40);
      box(0.03, 0.08, 0.20, M.ledRed, BX0 - 0.22, RAIL_Y - 1.44, s * 3.20);
      [RAIL_Y - 0.50, RAIL_Y - 0.68, RAIL_Y - 0.86].forEach(function (y) {
        box(0.02, 0.05, 0.22, M.ledRed, BX0 - 0.21, y, s * 3.04);
      });
      box(0.02, 0.22, 0.24, M.reverse, BX0 - 0.21, RAIL_Y - 1.26, s * 3.04);
      glowPts.push([BX0 - 0.32, RAIL_Y - 0.70, s * 3.12, -1, 0, 0xff2028, 1.05]);
      glowPts.push([BX0 + 0.05, RAIL_Y - 0.86, s * 3.48, 0, s, 0xff2028, 0.7]);
    });
    // Rear bumper (body color) with black step pads and the receiver
    extrude(shape([[BX0 + 0.05, 1.75], [BX0 - 0.25, 1.85], [BX0 - 0.33, 2.2], [BX0 - 0.30, 2.62], [BX0, 2.7]]), 6.9, M.paint, 0, 0.05);
    box(0.3, 0.03, 1.4, M.satin, BX0 - 0.15, 2.735, 0);
    [-1, 1].forEach(function (s) { box(0.3, 0.03, 0.8, M.satin, BX0 - 0.15, 2.735, s * 2.6); });
    box(0.35, 0.26, 0.26, M.satin, BX0 - 0.30, 1.82, 0);
    // Dually rear fenders with LED clearance lamps (amber front, red rear).
    // CCW outline so the bevel crowns outward over the outer dual, matching
    // a real Ram 3500 DRW flare (the previous clockwise winding made the
    // lip curve in and hid the outer face).
    var fl = new THREE.Shape();
    fl.moveTo(RX - 2.50, 2.05);
    fl.lineTo(RX - 1.88, 2.05);
    fl.absarc(RX, TR + 0.12, 1.88, Math.PI - 0.36, 0.36, true);
    fl.lineTo(RX + 2.50, 2.05);
    fl.lineTo(RX + 2.35, 3.7);
    fl.quadraticCurveTo(RX + 2.25, 4.75, RX + 1.0, 4.85);
    fl.lineTo(RX - 1.0, 4.85);
    fl.quadraticCurveTo(RX - 2.25, 4.75, RX - 2.35, 3.7);
    fl.closePath();
    [-1, 1].forEach(function (s) {
      // ~11.5 in thick, center outboard so the outer face clears the outer tire (~3.96).
      extrude(fl, 0.72, M.paint, s * 3.66, 0.04);
      // Proud LED clearance lamps: amber on the front of the flare, red on the rear.
      [[RX + 2.42, M.amber, 0xffa020, 1], [RX - 2.42, M.ledRed, 0xff2028, -1]].forEach(function (L) {
        var x = L[0], mat = L[1], col = L[2], fx = L[3];
        // Outer flare face is at |z| ~= 4.30; sit a ~3 in jewel just proud of it
        // so the lamp reads at the official full-rig view size.
        box(0.22, 0.28, 0.16, M.gloss, x, 3.62, s * 4.02);
        cyl(0.12, 0.12, 0.09, 16, mat, 'z', x, 3.62, s * 4.12);
        cyl(0.09, 0.09, 0.07, 14, mat, 'x', x + fx * 0.13, 3.62, s * 4.02);
        glowPts.push([x, 3.62, s * 4.75, 0, s, col, 0.75]);
        glowPts.push([x + fx * 0.28, 3.62, s * 4.02, fx, 0, col, 0.55]);
      });
    });

    // Under the truck: frame rails, axles, 12 in rear diff, driveshaft, tank, exhaust
    [-1, 1].forEach(function (s) { box(21.4, 0.55, 0.28, M.frame, -1.75, 1.8, s * 1.45); });
    var axleF = box(0.35, 0.35, 5.3, M.frame, FX, TR, 0);
    axleF.userData.dim = 'axleF';
    add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), M.frame), FX, TR, -0.35);
    var axleR = cyl(0.2, 0.2, 5.6, 12, M.frame, 'z', RX, TR, 0);
    axleR.userData.dim = 'axleR';
    add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 14), M.frame), RX, TR, 0);
    cyl(0.15, 0.15, 9.6, 10, M.frame, 'x', -2.55, 1.55, 0);
    box(2.6, 1.3, 1.5, M.block, 3.6, 2.2, 0);   // transmission
    box(3.0, 0.85, 1.3, M.frame, -1.9, 1.55, -2.3); // fuel tank (driver side)
    cyl(0.32, 0.32, 3.0, 14, M.alum, 'x', -1.0, 1.5, 1.0); // DPF / SCR
    cyl(0.16, 0.16, 10.4, 10, M.alum, 'x', -7.3, 1.45, 1.0);
    tube([[-12.1, 1.45, 1.0], [-12.35, 1.4, 1.55], [-12.5, 1.32, 2.15]], 0.17, M.satin); // black tip, passenger side
    // Wheels: single front with hub extension, dual rear (outer hub cover)
    [-1, 1].forEach(function (s) {
      wheel(FX, TR, s * 2.82, TR, 0.77, s, 'front');
      wheel(RX, TR, s * 3.56, TR, 0.77, s, 'rearOuter');
      wheel(RX, TR, s * 2.76, TR, 0.77, -s, 'rearInner');
    });
    // Bed hardware, from photos of the real Ram bed: 4 black 5th-wheel
    // puck holes in a rectangle, a center CURT gooseneck ball with a blue latch
    // grip, and two gold safety-chain U-loops.
    var BALL_X = -7.9; // about 9 ft of gooseneck from the deck front, just ahead of the axle
    // B&W Turnoverball hardware, matched to Claudio's bed photos:
    // black flush trim rings, a gold-zinc ball with a folded flat U-handle
    // and blue B&W grip, two solid cast folding U-loop chain eyelets, and
    // two empty tie-down cups up near the front wall.
    function blackRing(x, z, ro, ri) {
      var fl = new THREE.Mesh(new THREE.RingGeometry(ri, ro, 28), M.puck);
      fl.rotation.x = -Math.PI / 2;
      add(fl, x, FLOOR_Y + 0.024, z);
      var lip = new THREE.Mesh(new THREE.TorusGeometry((ri + ro) / 2, Math.max(0.012, (ro - ri) * 0.28), 8, 24), M.puck);
      lip.rotation.x = Math.PI / 2;
      add(lip, x, FLOOR_Y + 0.02, z);
      add(new THREE.Mesh(new THREE.CylinderGeometry(ri, ri, 0.09, 20), M.hole), x, FLOOR_Y - 0.01, z);
    }
    function horseshoeGeo(innerR, bar, leg, depth) {
      var ro = innerR + bar, ri = innerR, sh = new THREE.Shape();
      sh.moveTo(-ro, 0);
      sh.lineTo(-ro, leg);
      sh.absarc(0, leg, ro, Math.PI, 0, false);
      sh.lineTo(ro, 0);
      sh.lineTo(ri, 0);
      sh.lineTo(ri, leg);
      sh.absarc(0, leg, ri, 0, Math.PI, true);
      sh.lineTo(-ri, 0);
      sh.closePath();
      return new THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 12 });
    }
    function chainULoop(x, z) {
      blackRing(x, z, 0.18, 0.075);
      // Hinge pin through two barrels, seated in the ring. The U's legs
      // end on that pin so the loop, ring, and pin are one piece.
      var pinY = FLOOR_Y + 0.048;
      cyl(0.030, 0.030, 0.07, 16, M.brass, 'z', x, pinY, z - 0.055);
      cyl(0.030, 0.030, 0.07, 16, M.brass, 'z', x, pinY, z + 0.055);
      cyl(0.016, 0.016, 0.20, 12, M.chrome, 'z', x, pinY, z);
      // U opens fore/aft (chain passes along x). Legs come down onto the pin.
      var tubeR = 0.028, loopR = 0.11;
      var pts = [];
      var i;
      // Arch up (sin from 0 to PI). Legs land on the hinge pin.
      for (i = 0; i <= 20; i++) {
        var a = (i / 20) * Math.PI;
        pts.push(new THREE.Vector3(0, Math.sin(a) * loopR, Math.cos(a) * loopR));
      }
      var path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      var u = new THREE.Mesh(new THREE.TubeGeometry(path, 40, tubeR, 16, false), M.brass);
      u.position.set(x, pinY, z);
      group.add(u);
      // One chain link threaded through the U (ring in the XY plane,
      // U in the YZ plane) so the metals interlock instead of clipping.
      var link = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 10, 18), M.cadmium);
      link.position.set(x, pinY + loopR * 0.45, z);
      group.add(link);
    }
    function emptyCup(x, z) { blackRing(x, z, 0.20, 0.11); }
    var bedFill = new THREE.PointLight(0xfff6e8, 22, 7.5, 2);
    add(bedFill, BALL_X, FLOOR_Y + 3.4, 0);
    // Layout from the owner photo: ball slightly forward of mid-bed (BALL_X
    // already sits ahead of the axle); U-loops left/right, slightly rearward,
    // near the wheel-well line; empty cups forward near the front wall.
    var LOOP_X = BALL_X - 0.62, LOOP_Z = 1.55;
    chainULoop(LOOP_X, LOOP_Z);
    chainULoop(LOOP_X, -LOOP_Z);
    emptyCup(BX1 - 0.75, 1.58);
    emptyCup(BX1 - 0.75, -1.58);
    // Center puck: black trim ring and the B&W gold-zinc Turnoverball.
    blackRing(BALL_X, 0, 0.28, 0.135);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.30, 20), M.brass), BALL_X, FLOOR_Y + 0.20, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.135, 0.07, 20), M.brass), BALL_X, FLOOR_Y + 0.37, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 16), M.brass), BALL_X, FLOOR_Y + 0.52, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 10), M.chrome), BALL_X, FLOOR_Y + 0.675, 0);
    // Pivot lugs on the shank and silver rivet pins.
    box(0.05, 0.08, 0.04, M.brass, BALL_X, FLOOR_Y + 0.26, 0.12);
    box(0.05, 0.08, 0.04, M.brass, BALL_X, FLOOR_Y + 0.26, -0.12);
    cyl(0.012, 0.012, 0.32, 8, M.chrome, 'z', BALL_X, FLOOR_Y + 0.26, 0);
    // Flat folding U-handle, folded down toward the tailgate, wide face up.
    // Built from bars so the strap stays visible (extruded horseshoe was easy to bury).
    var HY = FLOOR_Y + 0.175;
    box(0.22, 0.02, 0.055, M.brass, BALL_X - 0.10, HY, 0.12);
    box(0.22, 0.02, 0.055, M.brass, BALL_X - 0.10, HY, -0.12);
    box(0.055, 0.02, 0.30, M.brass, BALL_X - 0.23, HY, 0);
    var grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 14), M.grip);
    grip.rotation.z = Math.PI / 2;
    add(grip, BALL_X - 0.23, HY + 0.028, 0);
    (function () {
      var c = document.createElement('canvas'); c.width = 128; c.height = 48;
      var g = c.getContext('2d');
      g.fillStyle = '#1560d8'; g.fillRect(0, 0, 128, 48);
      g.fillStyle = '#fff'; g.font = '400 30px "Archivo Black", Oswald, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B&W', 64, 26);
      var tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      var dec = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.045), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      dec.rotation.x = -Math.PI / 2;
      add(dec, BALL_X - 0.23, HY + 0.048, 0);
    })();
    // Breakaway cable anchor (its own eye on the bed, passenger side ahead of the ball)
    var BA_ANCHOR = [BALL_X + 0.9, FLOOR_Y + 0.1, 1.55];
    var baEye = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 14), M.chrome);
    add(baEye, BA_ANCHOR[0], BA_ANCHOR[1], BA_ANCHOR[2]);
    // Factory bed plug panel on the inside of the driver-side rear
    // bed wall, just forward of the tailgate, high under the rail.
    // One black rectangular plate with 4 screws; a recessed bezel
    // holds a large round Mopar 7-pin and a smaller gooseneck /
    // 5th-wheel socket, each with a spring-loaded flip cap. A
    // separate 115VAC MAX 400W CARGO cover sits to the right, and a
    // vertical tie-down cleat sits just to the left. Face is slightly
    // tipped down into the bed. The harness plugs into the 7-pin.
    var PIN7 = { x: BX0 + 0.58, y: RAIL_Y - 0.36, z: -3.06 };
    var pinG = new THREE.Group();
    pinG.position.set(PIN7.x, PIN7.y, PIN7.z + 0.05);
    pinG.rotation.x = 0.16; // face tips slightly down into the bed
    group.add(pinG);
    // Plate (local +z = inboard). 7-pin on the left, smaller socket
    // beside it, plate extends toward the cab (+x).
    box(0.72, 0.34, 0.035, M.satin, 0.08, 0, 0.018, pinG);
    // Recessed bezel for the two round sockets
    box(0.46, 0.26, 0.02, M.plastic, -0.04, 0, 0.032, pinG);
    function panelScrew(lx, ly) {
      cyl(0.015, 0.015, 0.016, 8, M.zinc, 'z', lx, ly, 0.042, pinG);
      box(0.012, 0.003, 0.002, M.satin, lx, ly, 0.051, pinG);
    }
    panelScrew(-0.24, 0.13); panelScrew(0.40, 0.13);
    panelScrew(-0.24, -0.13); panelScrew(0.40, -0.13);
    function socketFaceTex(scale) {
      return canvasTex(THREE, 128, 128, function (g, w, h) {
        g.fillStyle = '#1a1a1c'; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3a3a3e'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#0a0a0c';
        var pts = [[64, 36], [44, 48], [84, 48], [40, 72], [88, 72], [54, 90], [74, 90]];
        pts.forEach(function (pt) {
          g.beginPath(); g.arc(64 + (pt[0] - 64) * scale, 64 + (pt[1] - 64) * scale, 6 * scale, 0, Math.PI * 2); g.fill();
        });
      });
    }
    function flipCap(cx, cy, cz, rad, open) {
      var cap = new THREE.Group();
      cap.position.set(cx, cy + rad * 0.9, cz + 0.006);
      cap.rotation.x = open ? -2.15 : 0; // open flips up and slightly back
      pinG.add(cap);
      var lid = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.01, rad + 0.01, 0.018, 22), M.satin);
      lid.rotation.x = Math.PI / 2;
      lid.position.y = -rad * 0.9;
      cap.add(lid);
      box(0.016, 0.028, 0.01, M.satin, 0, -rad * 1.85, 0.004, cap);
    }
    // Large 7-pin (left in the bezel)
    var p7x = -0.14, p7z = 0.055;
    cyl(0.095, 0.10, 0.05, 18, M.satin, 'z', p7x, 0, p7z, pinG);
    var pinFace = new THREE.Mesh(new THREE.CircleGeometry(0.09, 22), new THREE.MeshStandardMaterial({ map: socketFaceTex(1), roughness: 0.5, metalness: 0.2 }));
    add(pinFace, p7x, 0, p7z + 0.028, pinG);
    flipCap(p7x, 0, p7z + 0.04, 0.10, true);
    // Plug seated in the 7-pin, sticking inboard, red/black boot toward the drape
    cyl(0.042, 0.042, 0.11, 14, M.satin, 'z', p7x, 0, p7z + 0.10, pinG);
    cyl(0.048, 0.050, 0.055, 14, M.redGrip, 'z', p7x, 0, p7z + 0.16, pinG);
    // Smaller gooseneck / 5th-wheel socket, cap closed
    var p5x = 0.10, p5z = 0.055;
    cyl(0.062, 0.066, 0.04, 16, M.satin, 'z', p5x, 0, p5z, pinG);
    var pin5 = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), new THREE.MeshStandardMaterial({ map: socketFaceTex(0.85), roughness: 0.5, metalness: 0.2 }));
    add(pin5, p5x, 0, p5z + 0.024, pinG);
    flipCap(p5x, 0, p5z + 0.03, 0.068, false);
    // Separate rounded 115VAC cargo-outlet cover to the right of the plate
    var vacG = new THREE.Group();
    vacG.position.set(0.52, 0, 0.04);
    pinG.add(vacG);
    var vacSh = new THREE.Shape();
    (function () {
      var hw = 0.09, hh = 0.13, r = 0.07, cr = Math.min(r, hw, hh);
      vacSh.moveTo(-hw + cr, -hh);
      vacSh.lineTo(hw - cr, -hh); vacSh.absarc(hw - cr, -hh + cr, cr, -Math.PI / 2, 0, false);
      vacSh.lineTo(hw, hh - cr); vacSh.absarc(hw - cr, hh - cr, cr, 0, Math.PI / 2, false);
      vacSh.lineTo(-hw + cr, hh); vacSh.absarc(-hw + cr, hh - cr, cr, Math.PI / 2, Math.PI, false);
      vacSh.lineTo(-hw, -hh + cr); vacSh.absarc(-hw + cr, -hh + cr, cr, Math.PI, Math.PI * 1.5, false);
    })();
    var vacMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(vacSh, { depth: 0.045, bevelEnabled: false, curveSegments: 10 }), M.satin);
    vacMesh.position.z = -0.02; vacG.add(vacMesh);
    var vacTex = canvasTex(THREE, 256, 320, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#ececf0';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 36px "Archivo Black", Oswald, sans-serif'; g.fillText('115VAC', w / 2, 90);
      g.font = 'bold 28px "Archivo Black", Oswald, sans-serif'; g.fillText('MAX 400W', w / 2, 160);
      g.font = 'bold 40px "Archivo Black", Oswald, sans-serif'; g.fillText('CARGO', w / 2, 230);
    });
    var vacDec = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.19), new THREE.MeshBasicMaterial({ map: vacTex, transparent: true }));
    vacDec.position.z = 0.028; vacG.add(vacDec);
    // Vertical LED cargo-light strip toward the tailgate, clear of the cleat
    var bedLedMat = new THREE.MeshStandardMaterial({ color: 0xeaf0ff, emissive: 0xc8d8ff, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.08 });
    box(0.07, 1.18, 0.04, M.satin, BX0 + 0.12, FLOOR_Y + 1.12, -3.05);
    box(0.045, 1.08, 0.025, bedLedMat, BX0 + 0.12, FLOOR_Y + 1.12, -3.03);
    var bedLed = new THREE.PointLight(0xe8f2ff, 1.1, 5.0, 1.8);
    bedLed.position.set(BX0 + 0.40, FLOOR_Y + 1.15, -2.65);
    group.add(bedLed);
    // Vertical black tie-down cleat just left of the panel (toward the tailgate)
    box(0.10, 0.05, 0.09, M.satin, -0.48, 0.13, 0.07, pinG);
    box(0.10, 0.05, 0.09, M.satin, -0.48, -0.13, 0.07, pinG);
    box(0.05, 0.30, 0.09, M.satin, -0.48, 0, 0.07, pinG);
    // Tie-down cleats further forward on the same inner wall
    function wallCleat(x, y, z) {
      box(0.22, 0.04, 0.09, M.steel, x, y, z);
      box(0.04, 0.11, 0.09, M.steel, x - 0.09, y - 0.05, z);
      box(0.04, 0.11, 0.09, M.steel, x + 0.09, y - 0.05, z);
    }
    wallCleat(BX0 + 1.15, FLOOR_Y + 0.58, -3.02);
    wallCleat(BX0 + 2.35, FLOOR_Y + 0.58, -3.02);
    var ballLight = new THREE.PointLight(0xffe6a8, 0, 14, 2);
    ballLight.position.set(BALL_X, 4.2, 0);
    group.add(ballLight);

    // Mud flaps: thin flat black rubber, rounded corners, hanging vertically
    // just behind each wheel on steel brackets. Rear pair is wide enough to
    // cover both duals. Mark Dodge dealer wordmark on the truck flaps
    // (rear and front); trailer flaps stay plain black.
    function roundedFlapGeo(wid, ht, thick, rad) {
      var sh = new THREE.Shape();
      var hw = wid / 2, hh = ht / 2;
      var r = Math.min(rad, hw - 0.01, hh - 0.01);
      sh.moveTo(-hw + r, -hh);
      sh.lineTo(hw - r, -hh);
      sh.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0, false);
      sh.lineTo(hw, hh - r);
      sh.absarc(hw - r, hh - r, r, 0, Math.PI / 2, false);
      sh.lineTo(-hw + r, hh);
      sh.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI, false);
      sh.lineTo(-hw, -hh + r);
      sh.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
      return new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 10 });
    }
    function hangFlap(xBack, z, wid, ht, ground, mat, logoFacing) {
      // xBack = just behind the tire (the more-rear / more-negative x).
      // Face is in the YZ plane (thin in X), hanging vertically.
      var thick = 0.028;
      var topY = ground + ht;
      var midY = (ground + topY) / 2;
      var mesh = new THREE.Mesh(roundedFlapGeo(wid, ht, thick, 0.07), mat);
      // Build in XY, extrude +Z, then yaw so width runs along Z and the
      // logo face looks rearward (-X). Flip 180 on the passenger side if
      // needed so the wordmark still reads from behind.
      // Yaw so width runs along Z and the body stays just behind xBack
      // (more negative X). Face assignment is flipped per side so the
      // wordmark reads from the rear.
      mesh.rotation.y = logoFacing < 0 ? -Math.PI / 2 : Math.PI / 2;
      add(mesh, xBack - (logoFacing < 0 ? 0 : thick), midY, z);
      // Plane decals (proper 0-1 UVs — ExtrudeGeometry uses shape-unit UVs
      // that only sample a corner of the canvas). Both faces, MeshBasic, so
      // MARK DODGE stays readable in the shadow under the bed.
      if (mat === M.markDodgeFlap && M.markDodgeFlap.map) {
        var decMat = new THREE.MeshBasicMaterial({ map: M.markDodgeFlap.map, side: THREE.DoubleSide, depthWrite: false });
        [ -0.005, thick + 0.005 ].forEach(function (lz, idx) {
          var dec = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.78, ht * 0.62), decMat);
          dec.position.set(0, 0.02, lz);
          if (idx === 0) dec.rotation.y = Math.PI;
          mesh.add(dec);
        });
      }
      // Short steel bracket at the top, reaching forward toward the well.
      box(0.22, 0.035, Math.min(0.28, wid * 0.35), M.satin, xBack + 0.12, topY - 0.02, z);
      box(0.035, 0.10, Math.min(0.28, wid * 0.35), M.satin, xBack + 0.22, topY + 0.03, z);
      return mesh;
    }
    var FLAP_GAP = 0.42; // ~5 in of ground clearance
    // Front flaps: one per front tire, just behind the wheel.
    var frontFlapW = 0.95, frontFlapH = 1.12;
    var frontFlapX = FX - TR - 0.10;
    [-1, 1].forEach(function (s) {
      hangFlap(frontFlapX, s * 2.82, frontFlapW, frontFlapH, FLAP_GAP, M.markDodgeFlap, s);
    });
    // Rear dually flaps: wide enough to cover both inner and outer duals.
    var rearFlapW = 1.72, rearFlapH = 1.28;
    var rearFlapX = RX - TR - 0.12;
    var rearFlapZ = (3.58 + 2.74) / 2; // mid of the dual pair
    [-1, 1].forEach(function (s) {
      hangFlap(rearFlapX, s * rearFlapZ, rearFlapW, rearFlapH, FLAP_GAP, M.markDodgeFlap, s);
    });

    var truckCount = group.children.length;
    /* ---- Big Tex 25GN-40D5A-MRBK: 35 ft main deck + 5 ft dovetail ---- */
    var DECK_Y = 34 / 12, HALF_W = 102 / 24;
    var D0 = -17.2, D1 = D0 - 35, DV = D1 - 5; // deck front, dovetail start, rear (v154: neck lengthened so the drop clears the tailgate)
    // Gooseneck: two heavy I-beam side rails, angled upper beam, then a drop
    // behind the tailgate (BX0 = -11) so the nose sits over the bed with a visible gap.
    var NECK_F = -6.15, BOOM_X = -13.05;
    var neck = shape([
      [NECK_F, 5.28], [NECK_F, 6.18], [-8.7, 6.88], [BOOM_X, 6.58],
      [D0 + 0.25, DECK_Y + 0.45], [D0 + 0.25, DECK_Y], [D0 + 1.45, DECK_Y],
      [BOOM_X + 1.15, 5.48], [-8.7, 5.58]
    ]);
    // Solid side plates — Claudio's 25GN has no web cutouts or lightening holes in the neck.
    // v135: two side rails (black I-beam risers) and a lower center spine, so
    // the spare can lie flat between the rails over the spine (Claudio's photo).
    [-1, 1].forEach(function (s) { extrude(neck, 0.3, M.frame, s * 1.45, 0.04); });
    extrude(shape([[NECK_F, 5.28], [NECK_F, 5.95], [BOOM_X + 0.2, 5.95], [D0 + 0.8, DECK_Y + 1.2], [D0 + 0.8, DECK_Y + 1.02], [BOOM_X + 1.15, 5.48]]), 0.7, M.frame, 0, 0.04);
    box(0.3, 1.3, 3.2, M.frame, NECK_F - 0.1, 5.75, 0);                    // front cross plate
    [-8.0, -10.2, -12.4].forEach(function (x) { box(0.25, 0.3, 2.6, M.frame, x, 6.15, 0); }); // cross members
    // v142: yellow Demco 2-5/16 in gooseneck coupler and the S5 Coupler Locks
    // anti-theft box, sized from Claudio's photos (no serial, QR or phone/URL).
    // Box is about 6 x 5 in by 8 in tall, gloss black, open top, rounded welds.
    var CPL_X = BALL_X;
    var IN = 1 / 12;
    box(0.36, 0.85, 0.36, M.frame, CPL_X, 4.68, 0);                     // black gooseneck post
    // Black cast collar of the outer coupler tube, steel pin, zinc hairpin clip
    box(0.50, 0.20, 0.50, M.iron, CPL_X, 4.20, 0);
    cyl(0.038, 0.038, 0.82, 10, M.steel, 'z', CPL_X, 4.20, 0);          // steel hitch pin
    var rclip = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.013, 6, 16, Math.PI * 1.35), M.zinc);
    rclip.rotation.y = Math.PI / 2; add(rclip, CPL_X, 4.12, 0.44);       // zinc hairpin / R-clip
    // Gloss-yellow Demco: square upper tube, round 2-5/16 in socket below
    box(0.30, 0.48, 0.30, M.demco, CPL_X, 3.86, 0);
    cyl(0.155, 0.155, 0.28, 24, M.demco, 'y', CPL_X, 3.50, 0);
    var demcoLbl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.22), M.demcoDecal);
    demcoLbl.rotation.y = Math.PI / 2;
    add(demcoLbl, CPL_X + 0.16, 3.78, 0);
    cyl(0.11, 0.11, 0.02, 18, M.hole, 'y', CPL_X, 3.355, 0);            // socket mouth
    var CH_EYES = [-1, 1].map(function (s) {
      var eye = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 14), M.frame);
      eye.rotation.y = Math.PI / 2;
      add(eye, CPL_X - 0.42, 4.1, s * 0.22);
      return new THREE.Vector3(CPL_X - 0.42, 4.04, s * 0.22);
    });
    // S5 box: 5 in (x, boss face) x 6 in (z, label face) x 8 in tall, open top
    var lock = new THREE.Group();
    lock.userData.part = 'lock';
    var LB = { x: 5 * IN, y: 8 * IN, z: 6 * IN, t: 0.22 * IN };
    var LOCK_Y0 = 3.70; // top of the box sits just under the collar, over the yellow tube
    lock.position.set(CPL_X, LOCK_Y0, 0);
    // v143: boss and puck face the driver's side (left / -z in this model), not the front
    lock.rotation.y = Math.PI / 2;
    group.add(lock);
    var cr = 0.42 * IN;
    [-1, 1].forEach(function (sx) {
      [-1, 1].forEach(function (sz) {
        cyl(cr, cr, LB.y, 12, M.gloss, 'y', sx * (LB.x / 2 - cr), 0, sz * (LB.z / 2 - cr), lock);
      });
      box(LB.x - 2 * cr, LB.y, LB.t, M.gloss, 0, 0, sx * (LB.z / 2 - LB.t / 2), lock);
      box(LB.t, LB.y, LB.z - 2 * cr, M.gloss, sx * (LB.x / 2 - LB.t / 2), 0, 0, lock);
    });
    box(LB.x - 2 * cr, LB.t, LB.z - 2 * cr, M.gloss, 0, -LB.y / 2 + LB.t / 2, 0, lock);
    // two drain holes in the bottom face
    [-1, 1].forEach(function (s) {
      cyl(0.04 * IN, 0.04 * IN, 0.02, 10, M.hole, 'y', s * 0.9 * IN, -LB.y / 2 - 0.001, 0, lock);
    });
    // Black slotted latch plate just inside the open top (flat tab with a cutout for the tube)
    (function () {
      var pw = LB.x - 2 * LB.t - 0.01, pz = LB.z - 2 * LB.t - 0.01, hw = 0.17, hz = 0.17;
      var sh = new THREE.Shape();
      sh.moveTo(-pw / 2, -pz / 2); sh.lineTo(pw / 2, -pz / 2); sh.lineTo(pw / 2, pz / 2); sh.lineTo(-pw / 2, pz / 2); sh.closePath();
      var hole = new THREE.Path();
      hole.moveTo(-hw, -hz); hole.lineTo(-hw, hz); hole.lineTo(hw, hz); hole.lineTo(hw, -hz); hole.closePath();
      sh.holes.push(hole);
      var g = new THREE.ExtrudeGeometry(sh, { depth: 0.06 * IN, bevelEnabled: false, curveSegments: 1 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0, -0.03 * IN);
      add(new THREE.Mesh(g, M.gloss), 0, LB.y / 2 - 0.12 * IN, 0, lock);
    })();
    // Brushed-silver label on the broad face (faces +x / toward the truck after the box is rotated)
    var lbl = new THREE.Mesh(new THREE.PlaneGeometry(3.6 * IN, 1.15 * IN), new THREE.MeshStandardMaterial({
      map: canvasTex(THREE, 768, 240, function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, w, 0);
        gr.addColorStop(0, '#8e939b'); gr.addColorStop(0.45, '#e7eaee'); gr.addColorStop(1, '#9aa0a8');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.globalAlpha = 0.14; for (var y = 0; y < h; y += 2) { g.fillStyle = y % 4 ? '#fff' : '#000'; g.fillRect(0, y, w, 1); }
        g.globalAlpha = 1; g.fillStyle = '#1a1a1e'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 86px "Archivo Black", Oswald, sans-serif'; g.fillText('S5', w / 2, h * 0.36);
        g.font = '600 58px "Archivo Black", Oswald, sans-serif'; g.fillText('Coupler Locks', w / 2, h * 0.70);
      }),
      metalness: 0.8, roughness: 0.35
    }));
    add(lbl, 0, 0.06, LB.z / 2 + 0.002, lock);
    // Short round tubular boss on the local +x face (world -z, driver's side), ~3.5 in dia, sticking out ~1.5 in,
    // bottom cut in a C so it is open at the bottom.
    var BOSS_R = 1.75 * IN, BOSS_L = 1.5 * IN, BOSS_T = 0.16 * IN, BOSS_Y = -0.12 * IN, GAP = 1.7;
    var boss = new THREE.Group();
    boss.position.set(LB.x / 2, BOSS_Y, 0);
    lock.add(boss);
    var bossMat = M.gloss.clone(); bossMat.side = THREE.DoubleSide;
    var haspMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.35, roughness: 0.5 });
    (function () {
      var th0 = Math.PI - GAP / 2, thL = Math.PI * 2 - GAP;
      function cCyl(r, len) {
        var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 32, 1, true, th0, thL), bossMat);
        m.rotation.z = Math.PI / 2;
        m.position.x = len / 2;
        boss.add(m);
        return m;
      }
      cCyl(BOSS_R, BOSS_L);
      cCyl(BOSS_R - BOSS_T, BOSS_L);
      // C-shaped rim at the mouth
      var sh = new THREE.Shape(), n = 28, startA = -Math.PI / 2 + GAP / 2, endA = -Math.PI / 2 - GAP / 2 + Math.PI * 2, i, a;
      for (i = 0; i <= n; i++) { a = startA + (endA - startA) * i / n; (i ? sh.lineTo : sh.moveTo).call(sh, Math.cos(a) * BOSS_R, Math.sin(a) * BOSS_R); }
      for (i = n; i >= 0; i--) { a = startA + (endA - startA) * i / n; sh.lineTo(Math.cos(a) * (BOSS_R - BOSS_T), Math.sin(a) * (BOSS_R - BOSS_T)); }
      sh.closePath();
      var cap = new THREE.Mesh(new THREE.ShapeGeometry(sh), bossMat);
      cap.rotation.y = Math.PI / 2;
      cap.position.x = BOSS_L;
      boss.add(cap);
    })();
    // Two stacked flat black slotted hasp tabs + a small round stud, visible when the puck is out
    (function () {
      var tab = function (y) {
        var sh = new THREE.Shape();
        var w = 1.35 * IN, h = 1.0 * IN;
        sh.moveTo(-w / 2, -h / 2); sh.lineTo(w / 2, -h / 2); sh.lineTo(w / 2, h / 2); sh.lineTo(-w / 2, h / 2); sh.closePath();
        var hole = new THREE.Path();
        var sw = 0.5 * IN, shh = 0.36 * IN;
        hole.moveTo(-sw / 2, -shh / 2); hole.lineTo(-sw / 2, shh / 2); hole.lineTo(sw / 2, shh / 2); hole.lineTo(sw / 2, -shh / 2); hole.closePath();
        sh.holes.push(hole);
        var g = new THREE.ExtrudeGeometry(sh, { depth: 0.1 * IN, bevelEnabled: false });
        g.rotateY(Math.PI / 2);
        var m = new THREE.Mesh(g, haspMat);
        m.position.set(BOSS_L * 0.55, y, 0);
        boss.add(m);
      };
      tab(0.22 * IN); tab(-0.04 * IN);
      cyl(0.08 * IN, 0.08 * IN, 0.28 * IN, 10, M.steel, 'x', BOSS_L * 0.55, -0.62 * IN, 0, boss);
    })();

    // Chrome Trimax THP XL puck: polished face nearly flush with the boss, hidden when unlocked
    var puck = new THREE.Group();
    puck.userData.dyn = true;
    boss.add(puck);
    // Short puck in the mouth of the boss (not a long cylinder that fills the C-cut)
    cyl(1.38 * IN, 1.38 * IN, 0.7 * IN, 28, M.chrome, 'x', BOSS_L - 0.38 * IN, 0, 0, puck);
    var puckFace = new THREE.Mesh(new THREE.CircleGeometry(1.36 * IN, 32), new THREE.MeshStandardMaterial({
      map: canvasTex(THREE, 512, 512, function (g, w, h) {
        var c = w / 2, r = g.createRadialGradient(c * 0.72, c * 0.62, 8, c, c, c);
        r.addColorStop(0, '#ffffff'); r.addColorStop(0.45, '#d8dce2'); r.addColorStop(1, '#8b9098');
        g.fillStyle = r; g.beginPath(); g.arc(c, c, c - 1, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#6a6e76'; g.lineWidth = 10; g.beginPath(); g.arc(c, c, c - 8, 0, Math.PI * 2); g.stroke();
        // Embossed lettering (darker recessed stroke, lighter face)
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 64px "Archivo Black", Oswald, sans-serif';
        g.fillStyle = '#5c6066'; g.fillText('TRIMAX THP XL', c + 2, c + 2);
        g.fillStyle = '#2e3136'; g.fillText('TRIMAX THP XL', c, c);
        g.fillStyle = '#3a3d42'; g.fillRect(c - 36, c + c * 0.42, 72, 12); // key slot
      }),
      metalness: 1, roughness: 0.18
    }));
    puckFace.rotation.y = Math.PI / 2;
    add(puckFace, BOSS_L - 0.01 * IN, 0, 0, puck);
    var lockHit = box(LB.x + BOSS_L + 0.2, LB.y + 0.2, LB.z + 0.2, new THREE.MeshBasicMaterial({ visible: false }), BOSS_L / 2, 0, 0, lock);
    lockHit.userData.part = 'lock';

    // Safety chains: instanced links along a sagging curve
    var linkGeo = new THREE.TorusGeometry(0.042, 0.012, 6, 10);
    function chainSet(curves) {
      var mats = [], q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), sc = new THREE.Vector3(1.55, 1, 1);
      curves.forEach(function (pts) {
        var c = new THREE.CatmullRomCurve3(pts);
        var n = Math.max(6, Math.round(c.getLength() / 0.07));
        for (var i = 0; i < n; i++) {
          var u = i / (n - 1), p = c.getPointAt(u), tg = c.getTangentAt(u).normalize();
          q.setFromUnitVectors(X, tg);
          q2.setFromAxisAngle(tg, (i % 2) * Math.PI / 2);
          mats.push(new THREE.Matrix4().compose(p, q2.multiply(q), sc));
        }
      });
      var im = new THREE.InstancedMesh(linkGeo, M.cadmium, mats.length);
      mats.forEach(function (m, i) { im.setMatrixAt(i, m); });
      im.userData.dyn = true;
      group.add(im);
      return im;
    }
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    var chainsHitched = chainSet([-1, 1].map(function (s) {
      // Stop at the grab-hook link (just +x of the U), not inside the ring.
      var a = CH_EYES[s < 0 ? 0 : 1], b = V(LOOP_X + 0.05, FLOOR_Y + 0.10, -s * LOOP_Z);
      return [a, V((a.x + b.x) / 2, Math.max(a.y, b.y) - 0.35, (a.z + b.z) / 2), b];
    }));
    var chainsParked = chainSet([-1, 1].map(function (s) {
      var a = CH_EYES[s < 0 ? 0 : 1];
      return [a, V(a.x - 0.12, 3.5, s * 0.5), V(a.x - 0.05, 2.75, s * 0.62), V(a.x + 0.25, 3.2, s * 0.6), V(CPL_X - 0.47, 3.9, s * 0.42)];
    }));
    chainsParked.visible = false;
    // Zip breakaway switch on the neck (passenger side) and its coiled cable
    var BA_SW = [CPL_X + 0.9, 5.4, 1.66];
    box(0.34, 0.24, 0.12, M.satin, BA_SW[0], BA_SW[1], BA_SW[2]);
    cyl(0.03, 0.03, 0.12, 8, M.redGrip, 'x', BA_SW[0] - 0.22, BA_SW[1], BA_SW[2] + 0.02);
    function coilCable(p0, p1, sag, turns) {
      var pts = [], N = turns * 10, a = new THREE.Vector3().fromArray(p0), b = new THREE.Vector3().fromArray(p1);
      var dir = b.clone().sub(a).normalize(), side = new THREE.Vector3(0, 1, 0).cross(dir);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      var up = dir.clone().cross(side).normalize();
      for (var i = 0; i <= N; i++) {
        var u = i / N, p = a.clone().lerp(b, u);
        p.y -= Math.sin(u * Math.PI) * sag;
        var ang = u * turns * Math.PI * 2;
        p.addScaledVector(side, Math.cos(ang) * 0.045).addScaledVector(up, Math.sin(ang) * 0.045);
        pts.push(p);
      }
      var m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, 0.012, 5, false), M.redGrip);
      m.userData.dyn = true;
      group.add(m);
      return m;
    }

    var cableHitched = coilCable([BA_SW[0] - 0.24, BA_SW[1] - 0.05, BA_SW[2] + 0.02], BA_ANCHOR, 0.5, 26);
    var cableParked = coilCable([BA_SW[0] - 0.24, BA_SW[1] - 0.05, BA_SW[2] + 0.02], [BA_SW[0] - 0.3, 4.2, BA_SW[2] + 0.1], 0.05, 12);
    cableParked.visible = false;
    // 7-pin harness: leaves the coupler on the driver side, drops to
    // the bed floor, runs aft inboard of the wheel well, then drapes
    // up into the rear-wall socket from above. Hidden when unhitched.
    var umbHitched;
    (function () {
      var umbTex = canvasTex(THREE, 64, 256, function (g, w, h) {
        g.fillStyle = '#1a1a1c'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#c62828'; g.fillRect(0, 0, Math.round(w * 0.55), h);
      });
      umbTex.wrapS = umbTex.wrapT = THREE.RepeatWrapping;
      umbTex.repeat.set(1, 10);
      var umbMat = new THREE.MeshStandardMaterial({ map: umbTex, roughness: 0.65, metalness: 0.06 });
      // Stay inboard of the chain U-loops, and arch over the chain
      // so the red/black harness does not cut through the loop or the links.
      var pts = [
        new THREE.Vector3(CPL_X - 0.12, 4.20, -0.42),
        new THREE.Vector3(CPL_X + 0.15, 3.55, -0.70),
        new THREE.Vector3(CPL_X + 0.35, FLOOR_Y + 0.55, -0.85),
        new THREE.Vector3(LOOP_X + 0.85, FLOOR_Y + 0.72, -0.90),
        new THREE.Vector3(LOOP_X - 0.55, FLOOR_Y + 0.28, -0.95),
        new THREE.Vector3(BX0 + 2.4, FLOOR_Y + 0.24, -1.15),
        new THREE.Vector3(BX0 + 1.35, FLOOR_Y + 0.28, -2.05),
        new THREE.Vector3(PIN7.x + 0.15, FLOOR_Y + 1.15, -2.35),
        new THREE.Vector3(PIN7.x - 0.14, PIN7.y + 0.12, -2.55),
        new THREE.Vector3(PIN7.x - 0.14, PIN7.y, PIN7.z + 0.28)
      ];
      umbHitched = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.042, 8, false), umbMat);
      umbHitched.userData.dyn = true;
      group.add(umbHitched);
    })();
    // Side-plate face: rail is 0.3 thick, centered at z=+/-1.45, plus a
    // 0.04 bevel. Decals were previously at 1.62 (inside the bevel) and
    // disappeared. Sit them a hair outside the painted face.
    var NECK_FACE = 1.45 + 0.15 + 0.04 + 0.03; // 1.67
    [-1, 1].forEach(function (s) {
      var lg = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.92), M.logo);
      if (s < 0) lg.rotation.y = Math.PI;
      add(lg, -9.55, 6.20, s * NECK_FACE);
      // DOT tape along the top edge of the neck boom
      var tp = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 0.14), M.tape);
      if (s < 0) tp.rotation.y = Math.PI;
      add(tp, -9.6, 6.74, s * NECK_FACE);
      // 25GN HD badge at the kink where the neck drops
      var bd = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.1), M.badge25);
      if (s < 0) bd.rotation.y = Math.PI;
      add(bd, -12.62, 6.12, s * NECK_FACE);
      // Smaller BigTex on the front nose side, as in the lot photos
      var lg2 = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.34), M.logo);
      if (s < 0) lg2.rotation.y = Math.PI;
      add(lg2, -6.85, 5.72, s * NECK_FACE);
    });
    // TWISTGUARD under the 25GN HD on the driver-side upright only
    var tw = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.2), M.twistG);
    tw.rotation.y = Math.PI;
    add(tw, D0 + 0.32, DECK_Y + 1.15, -NECK_FACE);
    // Black tubular D grab handle, driver-side upright only
    tube([[D0 + 0.4, DECK_Y + 1.6, -1.72], [D0 + 0.15, DECK_Y + 1.6, -2.05], [D0 + 0.15, DECK_Y + 0.7, -2.05], [D0 + 0.4, DECK_Y + 0.7, -1.72]], 0.03, M.frame, group, 16);
    // v144: telescoping drop-leg landing gear. Raised (feet off the ground)
    // when the trailer is hitched in Rig 360; extended, pads on the ground
    // supporting the gooseneck, in the trailer-only view. userData.dyn so
    // mergeStatic does not bake the moving legs.
    var JACK_X = D0 + 0.15, JACK_Z = 1.95;
    var JACK_OUTER_H = 3.2, JACK_OUTER_TOP = 5.55, JACK_INNER_H = 2.7, JACK_FOOT_H = 0.08;
    var JACK_Y_DOWN = JACK_FOOT_H / 2 + 0.02; // 0.06, pads just above the floor
    var JACK_Y_UP = 1.9; // ~23 in off the ground, clearly raised for travel
    var jackLegs = [];
    [-1, 1].forEach(function (s) {
      var jack = new THREE.Group();
      jack.userData.dyn = true;
      jack.position.set(JACK_X, 0, s * JACK_Z);
      group.add(jack);
      var outer = new THREE.Mesh(new THREE.BoxGeometry(0.34, JACK_OUTER_H, 0.34), M.frame);
      outer.position.y = JACK_OUTER_TOP - JACK_OUTER_H / 2;
      jack.add(outer);
      var collar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.4), M.frame);
      collar.position.y = JACK_OUTER_TOP - JACK_OUTER_H;
      jack.add(collar);
      var drop = new THREE.Group();
      jack.add(drop);
      drop.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, JACK_FOOT_H, 0.7), M.frame)); // square footpad
      var inner = new THREE.Mesh(new THREE.BoxGeometry(0.2, JACK_INNER_H, 0.2), M.chrome); // square-tube drop
      inner.position.y = JACK_FOOT_H / 2 + JACK_INNER_H / 2;
      drop.add(inner);
      drop.position.y = JACK_Y_UP; // default Rig 360 / hitched
      jackLegs.push(drop);
      // Crank on top, drop-pin on a chain, small white warning sticker
      var crank = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8), M.chrome);
      crank.rotation.z = Math.PI / 2; crank.position.set(0.22, JACK_OUTER_TOP + 0.08, 0); jack.add(crank);
      var knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M.satin);
      knob.position.set(0.45, JACK_OUTER_TOP + 0.08, 0); jack.add(knob);
      var pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), M.zinc);
      pin.rotation.z = Math.PI / 2; pin.position.set(0.18, JACK_OUTER_TOP - 1.1, 0.12); jack.add(pin);
      tube([[0.18, JACK_OUTER_TOP - 1.1, 0.12], [0.28, JACK_OUTER_TOP - 1.35, 0.18], [0.22, JACK_OUTER_TOP - 1.55, 0.1]], 0.008, M.zinc, jack, 8);
      var wr = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.12), new THREE.MeshBasicMaterial({ color: 0xf4f4f0 }));
      wr.position.set(0.18, JACK_OUTER_TOP - 0.5, 0); wr.rotation.y = Math.PI / 2; jack.add(wr);
    });
    // Storage toolbox between the gooseneck uprights at deck level.
    // Chest lid hinged along the deck-side (rear, -x) long top edge, lifting
    // ~70 deg toward the deck. A U-notch in the front center clears the
    // 0.7 ft neck spine so the lid does not clip the gooseneck frame.
    // Low box between the neck rails, top well under the gooseneck so
    // the lid can lift into that cavity without poking through the neck
    // or out past the bed sides (lz stays inside the 2.9 ft neck width).
    var TB = { x: D0 + 0.95, y: DECK_Y + 0.36, z: 0, lx: 1.55, ly: 0.70, lz: 2.15 };
    var bodyMat = M.frame.clone();
    bodyMat.transparent = false; bodyMat.opacity = 1; bodyMat.depthWrite = true;
    var toolbox = new THREE.Group();
    toolbox.position.set(TB.x, TB.y, TB.z);
    toolbox.userData.part = 'toolbox';
    group.add(toolbox);
    var tbInvis = new THREE.MeshBasicMaterial({ visible: false });
    // Floor, four walls (solid — no side doors). Walls meet the lid plane.
    box(TB.lx, 0.08, TB.lz, bodyMat, 0, -TB.ly / 2 + 0.04, 0, toolbox);
    box(0.08, TB.ly + 0.02, TB.lz - 0.08, bodyMat, -TB.lx / 2 + 0.04, 0.01, 0, toolbox);
    box(0.08, TB.ly + 0.02, TB.lz - 0.08, bodyMat, TB.lx / 2 - 0.04, 0.01, 0, toolbox);
    box(TB.lx - 0.08, TB.ly + 0.02, 0.08, bodyMat, 0, 0.01, -TB.lz / 2 + 0.04, toolbox);
    box(TB.lx - 0.08, TB.ly + 0.02, 0.08, bodyMat, 0, 0.01,  TB.lz / 2 + 0.04, toolbox);
    var interior = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.88, metalness: 0.08, transparent: false, opacity: 1, depthWrite: true });
    box(TB.lx - 0.16, 0.02, TB.lz - 0.16, interior, 0, -TB.ly / 2 + 0.09, 0, toolbox);
    box(0.02, TB.ly - 0.18, TB.lz - 0.16, interior, -TB.lx / 2 + 0.09, 0, 0, toolbox);
    box(0.02, TB.ly - 0.18, TB.lz - 0.16, interior,  TB.lx / 2 - 0.09, 0, 0, toolbox);
    box(TB.lx - 0.16, TB.ly - 0.18, 0.02, interior, 0, 0, -TB.lz / 2 + 0.09, toolbox);
    box(TB.lx - 0.16, TB.ly - 0.18, 0.02, interior, 0, 0,  TB.lz / 2 - 0.09, toolbox);
    // Contents live in a group that stays hidden until the lid opens, so
    // nothing can poke through the closed chest from any angle.
    var tbContents = new THREE.Group();
    tbContents.visible = false;
    toolbox.add(tbContents);
    // Contents: rolled straps, chain coils, ratchet binders, winch bar
    function coil(mat, x, z, r, h) {
      var t = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.42, 8, 16), mat);
      t.rotation.x = Math.PI / 2;
      add(t, x, -TB.ly / 2 + 0.18 + h, z, tbContents);
    }
    coil(M.strap, -0.55, -0.45, 0.22, 0.05);
    coil(M.strapOr, -0.15, -0.55, 0.2, 0.05);
    coil(M.strap, 0.28, -0.4, 0.23, 0.05);
    coil(M.strapOr, 0.65, -0.55, 0.18, 0.05);
    coil(M.strap, -0.5, 0.15, 0.2, 0.05);
    coil(M.strapOr, 0.05, 0.2, 0.22, 0.05);
    coil(M.chain, 0.55, 0.15, 0.2, 0.02);
    coil(M.chain, -0.2, 0.55, 0.18, 0.02);
    coil(M.chain, 0.35, 0.55, 0.16, 0.02);
    // ratchet binders (body + two screw stubs)
    function binder(x, z, ry) {
      var g = new THREE.Group();
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.14), M.binder);
      var a = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8), M.bar);
      a.rotation.z = Math.PI / 2; a.position.x = -0.32;
      var b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8), M.bar);
      b.rotation.z = Math.PI / 2; b.position.x = 0.32;
      g.add(body, a, b);
      g.position.set(x, -TB.ly / 2 + 0.2, z);
      g.rotation.y = ry || 0;
      tbContents.add(g);
    }
    binder(-0.55, 0.7, 0.3);
    binder(0.15, 0.75, -0.2);
    binder(0.7, 0.55, 0.5);
    // winch bar across the back of the box, short of the inner walls
    var wbar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.70, 8), M.bar);
    wbar.rotation.x = Math.PI / 2;
    add(wbar, -0.55, -TB.ly / 2 + 0.16, 0, tbContents);
    var wcap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), M.bar);
    add(wcap, -0.55, -TB.ly / 2 + 0.16, 0.82, tbContents);
    // Chest lid. Hinge at the rear long top edge (deck side). The lid's
    // local +x runs toward the truck; rotation.z lifts the front up and
    // back toward the deck. A tight U-notch clears the 0.7 ft neck spine
    // (ends at D0+0.8) without leaving a window onto the tools.
    var lidT = 0.10, notchW = 0.82, notchL = 0.72;
    var lidL = TB.lx + 0.02, lidW = TB.lz + 0.10, rearL = lidL - notchL;
    var toolboxLid = new THREE.Group();
    toolboxLid.position.set(-TB.lx / 2 + 0.01, TB.ly / 2 + 0.01, 0);
    toolboxLid.userData.part = 'toolbox';
    toolbox.add(toolboxLid);
    box(rearL, lidT, lidW, bodyMat, rearL / 2, lidT / 2, 0, toolboxLid);
    var wingW = (lidW - notchW) / 2;
    [-1, 1].forEach(function (s) {
      box(notchL, lidT, wingW, bodyMat, rearL + notchL / 2, lidT / 2, s * (notchW / 2 + wingW / 2), toolboxLid);
      // small rain lip on each front wing
      box(0.06, 0.07, wingW, bodyMat, lidL - 0.03, lidT / 2 + 0.02, s * (notchW / 2 + wingW / 2), toolboxLid);
    });
    // Handle on the deck-facing edge — stand on the deck and lift
    box(0.10, 0.06, 0.55, M.chrome, 0.20, lidT + 0.04, 0, toolboxLid);
    box(0.16, 0.04, 0.28, M.satin, 0.22, lidT + 0.07, 0, toolboxLid);
    var lidHit = box(lidL, 0.24, lidW, tbInvis, lidL / 2, 0.04, 0, toolboxLid);
    lidHit.userData.part = 'toolbox';
    // Fixed spine cap fills the closed notch around the neck (does not lift)
    box(notchL + 0.06, 0.11, notchW - 0.02, bodyMat, TB.lx / 2 - notchL / 2 + 0.02, TB.ly / 2 + 0.03, 0, toolbox);
    var tbLight = new THREE.PointLight(0xffe8c8, 0, 3.8, 1.6);
    tbLight.position.set(0, 0.15, 0);
    toolbox.add(tbLight);
    var tbBodyHit = box(TB.lx, TB.ly, TB.lz, tbInvis, 0, 0, 0, toolbox);
    tbBodyHit.userData.part = 'toolbox';
    // Full-width header at the front of the deck
    box(0.45, 1.25, HALF_W * 2, M.frame, D0 - 0.1, DECK_Y - 0.25, 0);
    // Main deck
    var deckMats = [M.frame, M.frame, M.wood, M.frame, M.frame, M.frame];
    var deckFloor = add(new THREE.Mesh(new THREE.BoxGeometry(35, 0.16, HALF_W * 2 - 0.3), deckMats), (D0 + D1) / 2, DECK_Y - 0.08, 0);
    deckFloor.userData.dim = 'deck';
    // v135 (Claudio's photos): diamond-plate strips on the wood deck: a full-width
    // section at the front by the gooseneck and a center strip down the deck.
    var dpMat = M.diamond.clone(); dpMat.map = M.diamond.map.clone(); dpMat.map.needsUpdate = true;
    dpMat.map.repeat.set(8, 1.2);
    box(3.0, 0.03, HALF_W * 2 - 0.32, dpMat, D0 - 1.5, DECK_Y + 0.012, 0);
    var cs = M.diamond.clone(); cs.map = M.diamond.map.clone(); cs.map.needsUpdate = true; cs.map.repeat.set(60, 1);
    box(32.0, 0.03, 0.85, cs, D0 - 3 - 16, DECK_Y + 0.012, 0);
    // Upright headache-rack style frame where the neck meets the deck
    [-1, 1].forEach(function (s) {
      box(0.3, 3.5, 0.3, M.frame, D0 + 0.15, DECK_Y + 1.75, s * (HALF_W - 0.3));
    });
    [DECK_Y + 1.2, DECK_Y + 2.35, DECK_Y + 3.45].forEach(function (y) { box(0.22, 0.2, HALF_W * 2 - 0.6, M.frame, D0 + 0.15, y, 0); });
    [-1.2, 0, 1.2].forEach(function (z) { box(0.12, 3.4, 0.12, M.frame, D0 + 0.15, DECK_Y + 1.75, z); });
    // Side rails with DOT tape, main beams
    [-1, 1].forEach(function (s) {
      var rub = box(35, 0.72, 0.18, M.frame, (D0 + D1) / 2, DECK_Y - 0.36, s * (HALF_W - 0.09));
      rub.userData.dim = 'deck';
      // Short red/white tape strips along the rub rail (not one continuous run)
      for (var ti = 0; ti < 14; ti++) {
        var tp = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.14), M.tape);
        if (s < 0) tp.rotation.y = Math.PI;
        add(tp, D0 - 1.4 - ti * 2.35, DECK_Y - 0.42, s * (HALF_W + 0.005));
      }
      // I-beams (taller up front)
      var beam = shape([[D0, DECK_Y - 0.16], [D1, DECK_Y - 0.16], [D1, DECK_Y - 1.0], [D0 - 10, DECK_Y - 1.25], [D0, DECK_Y - 1.25]]);
      extrude(beam, 0.3, M.frame, s * 1.65);
    });
    // Stake pockets along both rails: rectangular frames with a dark
    // open face, like the row of cutout holes on Claudio's 25GN. Two
    // instanced meshes (34 + 34) stay cheap on a phone.
    var pw = 0.32, ph = 0.52, pd = 0.18, hw = 0.18, hh = 0.36;
    var pSh = new THREE.Shape();
    pSh.moveTo(-pw / 2, -ph / 2); pSh.lineTo(pw / 2, -ph / 2);
    pSh.lineTo(pw / 2, ph / 2); pSh.lineTo(-pw / 2, ph / 2); pSh.closePath();
    var pHole = new THREE.Path();
    pHole.moveTo(-hw / 2, -hh / 2); pHole.lineTo(-hw / 2, hh / 2);
    pHole.lineTo(hw / 2, hh / 2); pHole.lineTo(hw / 2, -hh / 2); pHole.closePath();
    pSh.holes.push(pHole);
    var pocketGeo = new THREE.ExtrudeGeometry(pSh, { depth: pd, bevelEnabled: false, curveSegments: 1 });
    pocketGeo.translate(0, 0, -pd / 2);
    var nEach = 17, nPocket = nEach * 2;
    var pockets = new THREE.InstancedMesh(pocketGeo, M.frame, nPocket);
    var holeGeo = new THREE.PlaneGeometry(hw * 0.95, hh * 0.95);
    var holeMat = M.hole;
    var holes = new THREE.InstancedMesh(holeGeo, holeMat, nPocket);
    var mtx = new THREE.Matrix4(), n = 0;
    var qY = new THREE.Quaternion(), evY = new THREE.Euler(), scl = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
    for (var p = 0; p < nEach; p++) {
      var px = D0 - 1.2 - p * 2.0;
      var py = DECK_Y - 0.28;
      evY.set(0, 0, 0); qY.setFromEuler(evY);
      pos.set(px, py, HALF_W + 0.08);
      mtx.compose(pos, qY, scl); pockets.setMatrixAt(n, mtx);
      pos.set(px, py, HALF_W + 0.08 + pd / 2 + 0.003);
      mtx.compose(pos, qY, scl); holes.setMatrixAt(n, mtx);
      n++;
      evY.set(0, Math.PI, 0); qY.setFromEuler(evY);
      pos.set(px, py, -HALF_W - 0.08);
      mtx.compose(pos, qY, scl); pockets.setMatrixAt(n, mtx);
      pos.set(px, py, -HALF_W - 0.08 - pd / 2 - 0.003);
      mtx.compose(pos, qY, scl); holes.setMatrixAt(n, mtx);
      n++;
    }
    group.add(pockets, holes);
    // Recessed D-rings along both sides of the deck, inboard of the rails.
    // Instanced so the row stays cheap on a phone.
    var nRingEach = 9, nRing = nRingEach * 2;
    var cupGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.035, 12);
    var ringGeo = new THREE.TorusGeometry(0.10, 0.016, 8, 16);
    var cups = new THREE.InstancedMesh(cupGeo, M.hole, nRing);
    var rings = new THREE.InstancedMesh(ringGeo, M.satin, nRing);
    var rMtx = new THREE.Matrix4(), rQ = new THREE.Quaternion(), rScl = new THREE.Vector3(1, 1, 1), rPos = new THREE.Vector3();
    var rEul = new THREE.Euler();
    var ri = 0;
    for (var rp = 0; rp < nRingEach; rp++) {
      var rx = D0 - 2.0 - rp * 3.6;
      [-1, 1].forEach(function (s) {
        rPos.set(rx, DECK_Y + 0.01, s * (HALF_W - 0.48));
        rEul.set(0, 0, 0); rQ.setFromEuler(rEul);
        rMtx.compose(rPos, rQ, rScl); cups.setMatrixAt(ri, rMtx);
        rPos.y = DECK_Y + 0.04;
        rEul.set(0.55, 0, s * 0.15); rQ.setFromEuler(rEul);
        rMtx.compose(rPos, rQ, rScl); rings.setMatrixAt(ri, rMtx);
        ri++;
      });
    }
    cups.instanceMatrix.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;
    group.add(cups, rings);
    // Fold-down stirrup step, driver side, just behind the gooseneck drop;
    // yellow HI-TENSILE decal above the step.
    tube([[D0 - 1.15, DECK_Y - 0.15, -HALF_W + 0.05], [D0 - 1.15, DECK_Y - 1.15, -HALF_W - 0.15], [D0 - 1.85, DECK_Y - 1.15, -HALF_W - 0.15], [D0 - 1.85, DECK_Y - 0.15, -HALF_W + 0.05]], 0.03, M.frame, group, 12);
    var ht = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.22), M.hiTen);
    ht.rotation.y = Math.PI;
    add(ht, D0 - 1.5, DECK_Y - 0.15, -HALF_W - 0.02);
    // Round amber markers at the front lower corners
    [-1, 1].forEach(function (s) {
      cyl(0.07, 0.07, 0.06, 10, M.amber, 'z', D0 - 0.3, DECK_Y - 0.55, s * (HALF_W + 0.04));
    });
    // Dovetail, about 5 ft. With the MEGA ramps stowed, the top is level
    // with the main deck. The lower edge drops, so the side rail gets
    // deeper toward the rear. Tilting the whole rail opened a gap.
    var dvRun = 5;
    var topDrop = 0.32;                  // 3.8 in over 5 ft, about 3.7 deg
    var frontDepth = 0.72;               // matches the level side rail
    var rearClear = 0.88;                // lower tip, ft above the ground
    var rearBot = rearClear - DECK_Y;
    var dv = new THREE.Group();
    dv.position.set(D1, DECK_Y, 0);
    group.add(dv);
    function wedgeGeo() {
      var sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(0, -frontDepth);
      sh.lineTo(-dvRun, rearBot);
      sh.lineTo(-dvRun, 0);
      sh.closePath();
      return new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false });
    }
    var botAng = Math.atan2(-frontDepth - rearBot, dvRun);
    var tapeLen = Math.hypot(dvRun, -frontDepth - rearBot);
    [-1, 1].forEach(function (s) {
      var rail = new THREE.Mesh(wedgeGeo(), M.frame);
      rail.castShadow = true;
      rail.receiveShadow = true;
      rail.position.z = s > 0 ? s * (HALF_W - 0.1) - 0.2 : s * (HALF_W - 0.1);
      dv.add(rail);
      var tg = new THREE.Group();
      tg.position.set(-dvRun / 2, (-frontDepth + rearBot) / 2, s * (HALF_W + 0.02));
      tg.rotation.z = botAng;
      var tp = new THREE.Mesh(new THREE.PlaneGeometry(tapeLen, 0.15), M.tape);
      if (s < 0) tp.rotation.y = Math.PI;
      tg.add(tp);
      dv.add(tg);
    });
    // Level dovetail floor. Stowed MEGA ramps fold flat on it, so the rear
    // 5 ft is a level continuation of the main deck. The rail below still
    // deepens toward the bumper.
    var floorLen = dvRun;
    var floorG = new THREE.Group();
    floorG.position.set(-dvRun / 2, 0, 0);
    dv.add(floorG);
    var dvFloor = add(new THREE.Mesh(new THREE.BoxGeometry(floorLen - 0.04, 0.1, HALF_W * 2 - 0.5), [M.frame, M.frame, M.wood, M.frame, M.frame, M.frame]), 0, -0.06, 0, floorG);
    dvFloor.userData.dim = 'deck';
    // MEGA ramps stowed for transport. They fold flat and flush on the 5 ft
    // dovetail, so the rear 5 ft stays a level continuation of the deck.
    // Hinges, spring bars and knees stay under the slope. Nothing stands up.
    var rampMat = new THREE.MeshStandardMaterial({ map: canvasTex(THREE, 256, 256, function (g, w, h) {
      g.fillStyle = '#141417'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(150,150,160,0.32)'; g.lineWidth = 3;
      for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
        var ox = x * 32 + (y % 2 ? 16 : 0), oy = y * 32;
        g.beginPath(); g.moveTo(ox + 6, oy + 20); g.lineTo(ox + 16, oy + 10); g.stroke();
      }
      g.fillStyle = '#000';
      for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) { g.beginPath(); g.arc(32 + c * 64, 32 + r * 64, 9, 0, Math.PI * 2); g.fill(); }
    }), metalness: 0.6, roughness: 0.42 });
    rampMat.map.wrapS = rampMat.map.wrapT = THREE.RepeatWrapping;
    rampMat.map.repeat.set(2.4, 1.6);
    var mega = new THREE.MeshStandardMaterial({ map: textTex(THREE, 'MEGA', { w: 512, h: 128, color: '#f4c21b', stroke: 8, strokeColor: '#111' }), alphaTest: 0.4, roughness: 0.5 });
    var rampTh = 0.045;
    var rampY = -0.002;
    var rampLen = floorLen - 0.04;
    var rampW = HALF_W - 0.26;
    [-1, 1].forEach(function (s) {
      var pz = s * (rampW / 2 + 0.05);
      box(rampLen, rampTh, rampW - 0.06, rampMat, -0.02, rampY, pz, floorG);
      var rt = new THREE.Mesh(new THREE.PlaneGeometry(rampW - 0.16, 0.09), M.tape);
      rt.rotation.y = -Math.PI / 2;
      rt.position.set(-rampLen / 2 + 0.05, rampY + rampTh / 2 + 0.004, pz);
      floorG.add(rt);
      var mg = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.36), mega);
      mg.rotation.x = -Math.PI / 2;
      mg.position.set(-0.35, rampY + rampTh / 2 + 0.004, pz);
      floorG.add(mg);
      box(0.26, 0.035, 0.16, M.chrome, rampLen / 2 - 0.22, rampY + rampTh / 2 + 0.01, s * (rampW * 0.55), floorG);
    });
    box(rampLen - 0.2, 0.012, 0.045, M.frame, 0, rampY + rampTh / 2, 0, floorG);
    cyl(0.05, 0.05, HALF_W * 2 - 0.5, 12, M.frame, 'z', -floorLen / 2 + 0.1, -0.2, 0, floorG);
    [-1.7, -0.6, 0.6, 1.7].forEach(function (z) {
      box(0.42, 0.1, 0.08, M.frame, -floorLen / 2 + 0.42, -0.28, z, floorG);
    });
    var hingeX = -dvRun;
    var hingeY = -topDrop;
    box(0.42, 0.62, HALF_W * 2 - 0.15, M.frame, hingeX - 0.16, hingeY - 0.48, 0, dv);
    [-1, 1].forEach(function (s) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 18), M.satin), hingeX - 0.4, hingeY - 0.48, s * 1.45, dv).rotation.z = Math.PI / 2;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 16), M.ledRed), hingeX - 0.45, hingeY - 0.48, s * 1.45, dv).rotation.z = Math.PI / 2;
      cyl(0.07, 0.07, 0.06, 10, M.amber, 'z', hingeX - 0.22, hingeY - 0.18, s * (HALF_W - 0.12), dv);
    });

    // Jeweled marker lights along the side rails (amber mid-deck, red at the rear)
    var markXs = [];
    for (var mx = D0 - 1.2; mx > D1 + 0.4; mx -= 5.2) markXs.push(mx);
    markXs.push(D1 + 0.4);
    markXs.forEach(function (x) {
      var rearMk = x < D1 + 6;
      var mat = rearMk ? M.ledRed : M.amber;
      [-1, 1].forEach(function (s) {
        box(0.18, 0.10, 0.08, M.gloss, x, DECK_Y - 0.18, s * (HALF_W + 0.04));
        cyl(0.055, 0.055, 0.05, 10, mat, 'z', x, DECK_Y - 0.18, s * (HALF_W + 0.09));
      });
    });
    // Spare tire (ST235/80R16 LR-E, black steel wheel) lying flat on its mount on top of the neck
    var SP = { x: -9.6, y: 6.15 };
    box(1.4, 0.06, 1.4, M.frame, SP.x, 5.98, 0);                 // mount plate on the spine
    var spare = wheel(SP.x, SP.y, 0, 1.29, 0.7, 1, 'trailer');
    spare.rotation.x = -Math.PI / 2;                             // axis up, face up
    cyl(0.05, 0.05, 0.9, 8, M.chrome, 'y', SP.x, SP.y, 0);        // hold-down stud
    cyl(0.16, 0.16, 0.06, 6, M.chrome, 'y', SP.x, SP.y + 0.42, 0); // hold-down nut
    // Tandem 12K duals, 48 in spread, black leaf springs, no raised fenders.
    var TT = 1.29, AX1 = D1 + 9.8, AX2 = D1 + 5.8; // 4.0 ft = 48 in spread
    [AX1, AX2].forEach(function (ax) {
      box(0.25, 0.25, 7.2, M.frame, ax, TT, 0);
      [-1, 1].forEach(function (s) {
        wheel(ax, TT, s * 3.6, TT, 0.7, s, 'trailer');
        wheel(ax, TT, s * 2.86, TT, 0.7, -s, 'trailerInner');
        // Leaf-spring pack
        for (var lf = 0; lf < 4; lf++) box(3.4, 0.04, 0.18, M.satin, ax, TT + 0.42 + lf * 0.05, s * 1.65);
      });
    });
    // Diamond-plate deck panels over the axles (front panel, wood gap, rear panel).
    var axPlate = M.diamond.clone(); axPlate.map = M.diamond.map.clone(); axPlate.map.needsUpdate = true;
    axPlate.map.repeat.set(4, 2);
    box(3.2, 0.04, HALF_W * 2 - 0.4, axPlate, AX1, DECK_Y + 0.02, 0);
    box(3.2, 0.04, HALF_W * 2 - 0.4, axPlate, AX2, DECK_Y + 0.02, 0);
    // 48" SPREAD AXLE decal on the frame between hubs (driver side)
    var spDec = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.22), M.spreadDecal);
    spDec.rotation.y = Math.PI;
    add(spDec, (AX1 + AX2) / 2, TT + 0.15, -2.0);
    // Trailer mudflaps behind the rear duals: plain black rubber (lot photos
    // do not show a BigTex billboard on this trailer), wide enough for both
    // duals, hanging vertically just behind the tire with a steel bracket.
    var trailFlapW = 1.58, trailFlapH = 1.35;
    var trailFlapX = AX2 - TT - 0.12;
    var trailFlapZ = (3.6 + 2.86) / 2;
    [-1, 1].forEach(function (s) {
      hangFlap(trailFlapX, s * trailFlapZ, trailFlapW, trailFlapH, 0.40, M.flapRubber, s);
    });

    // Center the rig on the turntable. Front of truck bumper +9.6, back of dovetail DV.
    var front = 9.62, back = DV - 0.2;
    var mid = (front + back) / 2;
    var parts = group.children.slice();
    var truck = new THREE.Group(), trailer = new THREE.Group();
    parts.forEach(function (c, i) { (i < truckCount ? truck : trailer).add(c); });
    group.add(truck, trailer);
    // Pre-rolled ratchet straps always ride on both side rails, hanging
    // at the winch track / every other stake pocket. Yellow and orange
    // webbing rolls with the ratchet and hook visible, tucked under the
    // rub rail so they stay inside the pocket outer face (102 in deck).
    (function () {
      var rRoll = 0.16, zC = HALF_W - 0.02, yHook = DECK_Y - 0.70, yC = DECK_Y - 0.92;
      var xs = [];
      for (var i = 0; i < 8; i++) xs.push(D0 - 5.2 - i * 4.0);
      function one(x, s, orng) {
        var g = new THREE.Group();
        var z = s * zC;
        var hook = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 12, Math.PI * 1.35), M.zinc);
        hook.rotation.x = Math.PI / 2;
        hook.position.set(x, yHook, s * (HALF_W + 0.01));
        g.add(hook);
        var mat = orng ? M.strapOr : M.strap;
        var roll = new THREE.Mesh(new THREE.TorusGeometry(rRoll * 0.62, rRoll * 0.38, 8, 16), mat);
        roll.rotation.y = Math.PI / 2;
        roll.position.set(x, yC, z);
        g.add(roll);
        var core = new THREE.Mesh(new THREE.CylinderGeometry(rRoll * 0.30, rRoll * 0.30, 0.28, 10), mat);
        core.rotation.z = Math.PI / 2;
        core.position.set(x, yC, z);
        g.add(core);
        var body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.11), M.binder);
        body.position.set(x, yC + rRoll * 0.62, z + s * 0.01);
        body.rotation.x = s * 0.18;
        g.add(body);
        var lev = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.15, 0.03), M.bar);
        lev.position.set(x + 0.10, yC + rRoll * 0.78, z + s * 0.01);
        lev.rotation.z = 0.4;
        g.add(lev);
        var jhook = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 6, 10, Math.PI * 1.2), M.zinc);
        jhook.rotation.x = Math.PI / 2;
        jhook.position.set(x, yC - rRoll - 0.03, z);
        g.add(jhook);
        trailer.add(g);
      }
      xs.forEach(function (x, i) {
        [-1, 1].forEach(function (s) { one(x, s, (i + (s < 0 ? 1 : 0)) % 2 === 0); });
      });
    })();
    // Soft under-body AO (light) plus tighter contact blobs under each tire
    // and under the jack pads when the landing gear is down.
    var appleBlobs = isIosSafari();
    var softBody = new THREE.MeshBasicMaterial({
      map: blobTex(THREE), transparent: true, depthWrite: false,
      depthTest: true, opacity: appleBlobs ? 0.52 : 0.34,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2
    });
    var contactMat = new THREE.MeshBasicMaterial({
      map: contactTex(THREE), transparent: true, depthWrite: false,
      depthTest: true, opacity: appleBlobs ? 0.96 : 0.88,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4
    });
    function shadowUnder(parent, x0, x1, wz) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry((x0 - x1) * 1.12, wz * 1.6), softBody);
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, appleBlobs ? 0.04 : 0.02, 0);
      m.renderOrder = 1;
      m.castShadow = false;
      m.receiveShadow = false;
      parent.add(m);
    }
    shadowUnder(truck, front, BX0 - 0.4, 8.2);
    shadowUnder(truck, front - 0.5, RX + 2.4, 6.2); // tighter core under the cab and box
    shadowUnder(trailer, -12.5, back, HALF_W * 2);
    shadowUnder(trailer, 2.4, -9.0, 4.2);          // gooseneck neck
    shadowUnder(trailer, -3.5, back + 0.8, HALF_W * 1.25); // tighter deck core
    function contactBlob(parent, x, z, sx, sz) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz || sx * 0.7), contactMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, appleBlobs ? 0.055 : 0.028, z);
      m.renderOrder = 2;
      m.castShadow = false;
      m.receiveShadow = false;
      parent.add(m);
      return m;
    }
    [-1, 1].forEach(function (s) {
      contactBlob(truck, FX, s * 2.82, 1.7, 1.2);
      contactBlob(truck, RX, s * 3.58, 1.75, 1.28);
      contactBlob(truck, RX, s * 2.74, 1.7, 1.22);
      // one wider puddle under the dual pair
      contactBlob(truck, RX, s * 3.16, 1.9, 2.35);
    });
    [AX1, AX2].forEach(function (ax) {
      [-1, 1].forEach(function (s) {
        contactBlob(trailer, ax, s * 3.6, 1.7, 1.22);
        contactBlob(trailer, ax, s * 2.86, 1.65, 1.18);
        contactBlob(trailer, ax, s * 3.23, 1.85, 2.2);
      });
    });
    var jackBlobs = [];
    [-1, 1].forEach(function (s) {
      var jb = contactBlob(trailer, JACK_X, s * JACK_Z, 1.2);
      jb.visible = false; // raised in the default hitched / Rig 360 view
      jackBlobs.push(jb);
    });
    // Transparent AO / contact planes are skipped by mergeStatic; bake
    // the static ones into one mesh per material so the extra puddles
    // do not add draw calls. Jack blobs stay separate so they can hide.
    function mergeBlobMeshes(parent, mat, skip) {
      parent.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
      var geos = [], remove = [];
      parent.traverse(function (o) {
        if (!o.isMesh || o.material !== mat) return;
        if (skip && skip.indexOf(o) !== -1) return;
        var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        geos.push(g);
        remove.push(o);
      });
      if (!geos.length) return;
      var n = 0;
      geos.forEach(function (g) { n += g.attributes.position.count; });
      var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), o3 = 0, o2 = 0;
      geos.forEach(function (g) {
        pos.set(g.attributes.position.array, o3);
        nor.set(g.attributes.normal.array, o3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, o2);
        o3 += g.attributes.position.count * 3;
        o2 += g.attributes.position.count * 2;
        g.dispose();
      });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      remove.forEach(function (o) { o.parent.remove(o); });
      var m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = mat === contactMat ? 2 : 1;
      m.userData.dimSkip = true;
      parent.add(m);
    }
    mergeBlobMeshes(truck, softBody);
    mergeBlobMeshes(trailer, softBody);
    mergeBlobMeshes(truck, contactMat);
    mergeBlobMeshes(trailer, contactMat, jackBlobs);
    // Lamp glow halos (additive sprites; faded by the view when a lamp faces away)
    var gtex = glowTex(THREE), glows = [];
    glowPts.forEach(function (p) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: p[5], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
      sp.scale.set(p[6], p[6], 1);
      sp.position.set(p[0], p[1], p[2]);
      sp.renderOrder = 2;
      truck.add(sp);
      glows.push({ s: sp, n: new THREE.Vector3(p[3], 0, p[4]) });
    });
    // Static meshes merged per material (draw calls), then shadows on.
    mergeStatic(THREE, truck);
    mergeStatic(THREE, trailer);
    group.traverse(function (o) {
      if (!(o.isMesh || o.isInstancedMesh) || !o.material) return;
      var mats = [].concat(o.material);
      var visible = false, transparent = false;
      for (var i = 0; i < mats.length; i++) {
        if (!mats[i]) continue;
        if (mats[i].visible !== false) visible = true;
        if (mats[i].transparent) transparent = true;
      }
      if (!visible) return;
      // Contact blobs stay transparent and never cast or receive a map.
      o.castShadow = !transparent;
      o.receiveShadow = !transparent;
    });

    // Spec hotspots (group coordinates). Only verified figures; no VIN or plate.
    var hotspots = [
      { id: 'engine', p: [6.6, 5.2, 0], subj: 'truck rig', t: 'Cummins 6.7L HO turbo diesel', l: ['430 hp @ 2,800 rpm, 1,075 lb-ft @ 1,800 rpm', 'TorqueFlite HD 8-speed automatic', 'Oil: every 5,000 mi (our rule; Ram max 15,000 mi / 12 mo)', 'Tap Hood to see the engine bay'] },
      { id: 'wheels', p: [FX, TR + 0.2, 3.55], n: [0, 0, 1], subj: 'truck rig', t: 'Front wheels and tires', l: ['Nexen LT235/80R17 E all-season, 31.8 in tall', '17 in glossy black steel dually wheels, black center cap and lug nuts', '6,000 lb front axle with hub extension (DRW group)'] },
      { id: 'rear', p: [RX, TR + 0.3, 4.15], n: [0, 0, 1], subj: 'truck rig', t: 'Rear axle and duals', l: ['Rear GAWR 9,750 lb. GVWR 14,000 lb', 'GCWR 41,950 lb. Max gooseneck 32,890 lb', '4 rear Nexen LT235/80R17 E tires', 'Base payload 5,380 lb is the published base, not a scale of this truck'] },
      { id: 'hitch', p: [BALL_X, FLOOR_Y + 0.9, 0], subj: 'truck', t: 'Gooseneck hitch', l: ['CURT 60638 ball in the Ram factory puck system', '38,000 lb gross trailer weight, 9,500 lb vertical', 'Safety chain anchors in the bed', 'Cargo ceiling is 15,300 lb. The 14,000 lb truck GVWR binds'] },
      { id: 'bed', p: [-9.6, 4.95, -1.6], n: [0, 1, 0], subj: 'truck', t: 'Bed: 8 ft box', l: ['98.3 in floor length, 66.4 in wall to wall', '51.0 in between the wheel wells, 20.1 in deep', 'Mopar spray-in liner; CURT 60638 ball in the factory puck system'] },
      { id: 'mirrors', p: [3.4, 6.05, 4.15], subj: 'truck rig', t: 'Mirrors and lights', l: ['Black trailer-tow mirrors (Night Edition, GT4)', 'Outboard LED running / turn strip, under-mirror puddle lamps', 'Forward utility and rear guidance lights, blind-spot indicator in the glass'] },
      { id: 'coupler', p: [CPL_X, 4.75, 0.45], subj: 'rig trailer', t: 'Coupler, chains, breakaway', l: ['Demco 2-5/16 in gooseneck coupler', 'Latch closed and pinned before every trip', '2 safety chains, crossed, hooked to the truck', 'Zip breakaway cable on its own anchor'] },
      { id: 'lock', p: [CPL_X, 3.72, -0.42], n: [0, 0, -1], subj: 'trailer', t: 'S5 Coupler Lock + Trimax THP XL', l: ['S5 Coupler Lock + Trimax THP XL puck lock - blocks the gooseneck coupler when parked/unhooked', 'Steel box over the Demco coupler, puck lock in the side shroud', 'Lube the puck lock every 3 months; keep the key off the trailer'] },
      { id: 'box', p: [TB.x, TB.y + TB.ly / 2 + 0.25, 0], subj: 'rig trailer', t: 'Front storage box', l: ['Lockable mega front storage box with chain holder', 'Hot Shot kit: 10 winch straps 5,400 lb WLL, 6 grade 70 chains 4,700 lb WLL, 6 binders 6,600 lb WLL', 'Tap Toolbox to open it'] },
      { id: 'spare', p: [SP.x, 6.85, 0], subj: 'rig trailer', t: 'Spare tire', l: ['Spare tire and mount (Big Tex 25GN)', 'ST235/80R16 LR-E on a black steel wheel, same as the trailer', '80 psi cold, like the road tires'] },
      { id: 'jacks', p: [JACK_X, 2.0, 2.05], n: [0, 0, 1], subj: 'rig trailer', t: 'Landing gear', l: ['Dual 2-speed 50K landing gear', 'Raised when hitched; down, pads on the ground, when the trailer is parked'] },
      { id: 'deck', p: [(D0 + D1) / 2 + 4, DECK_Y + 0.15, 0], n: [0, 1, 0], subj: 'rig trailer', t: 'Big Tex 25GN-40D5A-MRBK', l: ['40 ft deck incl. about 5 ft dovetail', '102 in wide, 34 in deck height, treated wood floor', 'GVWR 25,900 lb: 8,770 lb empty, 17,130 lb capacity', 'Stake pockets, rubrail, sliding winch track'] },
      { id: 'axles', p: [(AX1 + AX2) / 2, TT + 0.85, HALF_W + 0.1], n: [0, 0, 1], subj: 'rig trailer', t: 'Trailer axles', l: ['Tandem 12,000 lb dual-wheel axles', 'Electric brakes, forward self-adjusting', '30K HD adjustable suspension'] },
      { id: 'ttires', p: [AX2, TT, 4.0], n: [0, 0, 1], subj: 'rig trailer', t: 'Trailer tires', l: ['ST235/80R16 LR-E radials on black steel wheels', '80 psi cold', 'TrailerGard warranty to 10/5/2033', 'Spare tire and mount'] },
      { id: 'dovetail', p: [D1 - 2.5, DECK_Y + 0.2, 0], n: [0, 1, 0], subj: 'rig trailer', t: 'Dovetail and ramps', l: ['About 5 ft dovetail. The top is level with the main deck', 'Two MEGA ramps folded flat and flush on the dovetail', 'Hinges and spring bars tucked under the deck', 'Rear crossmember and round tail lights'] }
    ];
    var trailerFront = NECK_F;
    var res = {
      deck: { d0: D0, d1: D1, dv: DV, y: DECK_Y, halfW: HALF_W },
      wheelbase: FX - RX,
      ballX: BALL_X,
      bedLength: BL,
      group: group, truck: truck, trailer: trailer, tailgate: tailgate, toolbox: toolbox, toolboxLid: toolboxLid, tbContents: tbContents, tbLight: tbLight, rearDoors: rearDoors, rearSeats: rearSeatsG, rearBacks: rearBacksG, rearFold: rearFoldG, rearBed: rearBedG, domeLight: domeLight, cabinLights: cabinLamps,
      hood: hood, struts: struts, hoodPivot: HOOD_PIVOT, lock: lock, lockY0: LOCK_Y0, lockH: LB.y, puck: puck,
      hitchedOnly: [chainsHitched, cableHitched, umbHitched], parkedOnly: [chainsParked, cableParked, lock],
      jackLegs: jackLegs, jackYDown: JACK_Y_DOWN, jackYUp: JACK_Y_UP, jackBlobs: jackBlobs,
      glows: glows, hotspots: hotspots, ballLight: ballLight, ballX: BALL_X, tb: TB,
      plug: { x: PIN7.x, y: PIN7.y, z: PIN7.z },
      rigOffset: -mid, trailerOffset: -(trailerFront + back) / 2, truckOffset: -(front + BX0 - 0.4) / 2
    };
    group.position.x = res.rigOffset;
    return res;
  }

  /* 2019 International LT625 day cab, and the same tractor with a 53 ft dry van.
     Listing photo: pearl white cab and hood, charcoal bumper, chrome grille,
     polished tanks, roof fairing. Wheelbase 177 in, 6x4 tandem. */
  function ltTireMaps(THREE) {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#242428';
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillRect(0, 110, 256, 18);
    ctx.strokeStyle = '#3c3c44';
    ctx.lineWidth = 2;
    for (var i = 0; i < 32; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 8, 22);
      ctx.lineTo(i * 8 + 5, 106);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(180,180,188,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 28); ctx.lineTo(256, 28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 100); ctx.lineTo(256, 100); ctx.stroke();
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function ltGlowTex(THREE) {
    var c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 176, 48, 0.38)');
    g.addColorStop(1, 'rgba(255, 160, 32, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildIntlLt(THREE) {
    var g = new THREE.Group();
    var tractor = new THREE.Group();
    var van = new THREE.Group();
    var glowMap = ltGlowTex(THREE);
    var paint = new THREE.MeshPhysicalMaterial({
      color: 0xf7f4ee, metalness: 0.12, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35
    });
    var dark = new THREE.MeshPhysicalMaterial({
      color: 0x1c1e22, metalness: 0.28, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4
    });
    var bumper = new THREE.MeshPhysicalMaterial({
      color: 0x2a2c31, metalness: 0.22, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.32
    });
    var glass = new THREE.MeshPhysicalMaterial({
      color: 0x121a22, metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03,
      transparent: true, opacity: 0.72, envMapIntensity: 1.55
    });
    var chrome = new THREE.MeshStandardMaterial({ color: 0xe4e7ee, metalness: 1, roughness: 0.12, envMapIntensity: 1.6 });
    var alum = new THREE.MeshStandardMaterial({ color: 0xd5d8de, metalness: 0.92, roughness: 0.18, envMapIntensity: 1.45 });
    var steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.8, roughness: 0.3, envMapIntensity: 1.05 });
    var rimW = new THREE.MeshPhysicalMaterial({ color: 0xf2f0ea, metalness: 0.35, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.18 });
    var hub = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: 0.55, roughness: 0.35 });
    var amber = new THREE.MeshStandardMaterial({ color: 0xf2c94c, emissive: 0xffb020, emissiveIntensity: 1.15, roughness: 0.28 });
    var lamp = new THREE.MeshPhysicalMaterial({ color: 0xf7f4ea, emissive: 0xfff4d2, emissiveIntensity: 0.55, roughness: 0.08, clearcoat: 1, metalness: 0.05 });
    var rubber = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: ltTireMaps(THREE), roughness: 0.78, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.55
    });
    var red = new THREE.MeshStandardMaterial({ color: 0xb42318, metalness: 0.2, roughness: 0.35, emissive: 0x4a0806, emissiveIntensity: 0.25 });

    function add(mesh, parent) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      (parent || tractor).add(mesh);
      return mesh;
    }
    function box(w, h, d, mat, x, y, z, parent) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      return add(m, parent);
    }
    function cyl(rt, rb, h, mat, x, y, z, axis, parent, seg) {
      var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 22), mat);
      if (axis === 'z') m.rotation.x = Math.PI / 2;
      if (axis === 'x') m.rotation.z = Math.PI / 2;
      m.position.set(x, y, z);
      return add(m, parent);
    }
    function slab(profile, width, mat, parent) {
      var sh = new THREE.Shape();
      sh.moveTo(profile[0][0], profile[0][1]);
      for (var i = 1; i < profile.length; i++) sh.lineTo(profile[i][0], profile[i][1]);
      sh.closePath();
      var geo = new THREE.ExtrudeGeometry(sh, {
        depth: width, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10
      });
      geo.translate(0, 0, -width / 2);
      return add(new THREE.Mesh(geo, mat), parent);
    }
    function glow(x, y, z, parent, scale) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85
      }));
      s.position.set(x, y, z);
      s.scale.set(scale || 0.7, scale || 0.7, 1);
      s.userData.dimSkip = true;
      (parent || tractor).add(s);
      return s;
    }
    var tireCache = {};
    function tireGeo(radius, width) {
      var key = radius.toFixed(2) + '_' + width.toFixed(2);
      if (tireCache[key]) return tireCache[key];
      var rr = radius * 0.62;
      var hw = width / 2;
      var pts = [
        [rr, -hw * 0.82], [rr + 0.04, -hw], [(rr + radius) / 2, -hw * 1.05], [radius - 0.05, -hw * 0.94],
        [radius, -hw * 0.7], [radius, hw * 0.7], [radius - 0.05, hw * 0.94], [(rr + radius) / 2, hw * 1.05],
        [rr + 0.04, hw], [rr, hw * 0.82]
      ].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
      tireCache[key] = new THREE.LatheGeometry(pts, 28);
      return tireCache[key];
    }
    function wheel(x, z, dual, parent) {
      var radius = 1.66;
      var width = dual ? 0.78 : 0.92;
      var spots = dual ? [z, z + (z > 0 ? -0.86 : 0.86)] : [z];
      spots.forEach(function (zz, idx) {
        var tire = new THREE.Mesh(tireGeo(radius, width), rubber);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(x, radius, zz);
        add(tire, parent);
        var outward = zz >= 0 ? 1 : -1;
        if (!dual || idx === 0) {
          cyl(0.78, 0.78, 0.08, rimW, x, radius, zz + outward * (width * 0.42), 'z', parent, 24);
          cyl(0.28, 0.28, 0.1, hub, x, radius, zz + outward * (width * 0.48), 'z', parent, 16);
          for (var li = 0; li < 8; li++) {
            var a = li * Math.PI / 4;
            cyl(0.045, 0.045, 0.08, chrome, x + Math.cos(a) * 0.48, radius + Math.sin(a) * 0.48, zz + outward * (width * 0.5), 'z', parent, 8);
          }
        }
      });
    }

    // Frame rails, rear plate, fifth wheel.
    box(20.4, 0.38, 0.32, dark, 0.1, 2.15, 1.42);
    box(20.4, 0.38, 0.32, dark, 0.1, 2.15, -1.42);
    box(2.6, 0.22, 3.2, dark, -9.6, 2.42, 0);
    box(3.4, 0.16, 2.8, dark, -6.15, 3.62, 0);
    cyl(1.22, 1.22, 0.14, steel, -6.15, 3.78, 0, 'y', null, 28);
    box(0.7, 0.12, 1.5, steel, -6.55, 3.9, 0);

    // Polished fuel tanks, straps, and cab steps.
    function tank(side) {
      cyl(0.92, 0.92, 5.4, alum, -0.4, 2.55, side * 3.22, 'x', null, 28);
      cyl(0.94, 0.94, 0.08, chrome, 2.15, 2.55, side * 3.22, 'x', null, 24);
      cyl(0.94, 0.94, 0.08, chrome, -2.95, 2.55, side * 3.22, 'x', null, 24);
      box(0.12, 1.15, 0.7, steel, 1.3, 2.55, side * 3.22);
      box(0.12, 1.15, 0.7, steel, -2.1, 2.55, side * 3.22);
      box(1.5, 0.08, 0.7, dark, 2.7, 2.05, side * 3.55);
      box(1.15, 0.08, 0.62, dark, 2.55, 1.55, side * 3.55);
    }
    tank(1);
    tank(-1);
    box(1.6, 1.15, 1.5, dark, -3.7, 2.7, 3.15);
    box(1.6, 1.15, 1.5, dark, -3.7, 2.7, -3.15);

    // Exhaust stacks with heat shields, behind the cab.
    function stack(side) {
      cyl(0.18, 0.18, 7.4, chrome, -2.85, 7.15, side * 3.72, 'y', null, 16);
      cyl(0.3, 0.3, 3.8, alum, -2.85, 6.15, side * 3.72, 'y', null, 16);
      cyl(0.26, 0.18, 0.48, chrome, -2.85, 11.05, side * 3.72, 'y', null, 14);
    }
    stack(1);
    stack(-1);

    // Day cab, sloped hood, fenders, roof fairing.
    slab([
      [-2.72, 4.55], [-2.78, 8.55], [-2.35, 9.18], [2.55, 9.28],
      [3.28, 8.72], [3.62, 6.35], [3.42, 4.55]
    ], 7.62, paint);
    slab([
      [3.42, 6.35], [4.7, 6.15], [6.9, 5.35], [8.7, 4.55],
      [10.15, 3.85], [10.55, 3.35], [10.15, 3.12], [4.15, 3.28], [3.48, 3.95]
    ], 7.15, paint);
    box(6.4, 0.08, 0.08, chrome, 7.05, 4.55, 3.62);
    box(6.4, 0.08, 0.08, chrome, 7.05, 4.55, -3.62);
    slab([
      [4.55, 3.55], [6.15, 3.62], [7.55, 4.55], [8.55, 4.85],
      [9.15, 4.15], [8.7, 3.35], [6.4, 3.15], [4.7, 3.22]
    ], 0.42, paint).position.z = 3.72;
    slab([
      [4.55, 3.55], [6.15, 3.62], [7.55, 4.55], [8.55, 4.85],
      [9.15, 4.15], [8.7, 3.35], [6.4, 3.15], [4.7, 3.22]
    ], 0.42, paint).position.z = -3.72;
    slab([
      [-2.85, 9.12], [-2.95, 10.55], [-1.55, 11.32], [0.85, 11.42],
      [2.35, 10.72], [3.15, 9.62], [3.28, 9.18], [-2.45, 9.12]
    ], 6.95, paint);
    box(0.18, 0.16, 6.4, paint, 3.15, 9.22, 0);
    box(3.3, 0.1, 6.7, paint, 1.4, 9.28, 0);

    // Glass, visor, doors, handles.
    box(0.12, 2.85, 6.55, glass, 3.42, 7.62, 0);
    box(2.35, 0.1, 6.7, paint, 3.05, 9.12, 0);
    box(0.1, 2.15, 2.35, glass, -0.05, 7.42, 3.84);
    box(0.1, 2.15, 2.35, glass, -0.05, 7.42, -3.84);
    box(0.06, 2.4, 0.06, dark, 1.15, 6.7, 3.8);
    box(0.06, 2.4, 0.06, dark, 1.15, 6.7, -3.8);
    box(0.42, 0.08, 0.08, chrome, 0.55, 6.15, 3.84);
    box(0.42, 0.08, 0.08, chrome, 0.55, 6.15, -3.84);
    box(0.7, 0.55, 0.12, dark, -1.55, 5.35, 3.82);
    box(0.7, 0.55, 0.12, dark, -1.55, 5.35, -3.82);

    // Chrome grille, charcoal bumper, swept headlights.
    slab([
      [10.42, 3.18], [11.08, 3.24], [11.16, 6.05], [10.52, 6.32], [10.28, 6.02], [10.22, 3.28]
    ], 6.35, chrome);
    box(0.16, 2.7, 5.7, dark, 11.18, 4.7, 0);
    for (var gi = -10; gi <= 10; gi++) box(0.1, 2.55, 0.14, chrome, 11.3, 4.7, gi * 0.24);
    box(0.1, 0.42, 0.48, red, 11.16, 6.08, 0);
    box(0.07, 0.16, 0.16, chrome, 11.2, 6.08, 0);
    slab([
      [10.15, 1.72], [11.15, 1.78], [11.28, 2.55], [11.05, 3.35], [10.2, 3.42], [10.05, 2.4]
    ], 7.85, bumper);
    box(0.35, 0.22, 1.3, dark, 11.22, 2.15, 0);
    function headlight(side) {
      slab([
        [9.55, 3.42], [10.35, 3.48], [10.42, 4.15], [9.85, 4.28], [9.35, 3.95]
      ], 0.55, lamp).position.z = side * 2.85;
      box(0.42, 0.16, 0.7, amber, 9.7, 3.62, side * 3.35);
      glow(9.85, 3.85, side * 2.9, tractor, 0.85);
    }
    headlight(1);
    headlight(-1);

    // Hood mirrors, roof markers, hood markers.
    function mirror(side) {
      var arm = box(2.15, 0.09, 0.09, chrome, 6.35, 6.55, side * 4.05);
      arm.rotation.y = side * 0.38;
      box(0.14, 1.25, 0.62, dark, 7.35, 6.05, side * 4.45);
      box(0.05, 1.02, 0.46, chrome, 7.44, 6.05, side * 4.45);
    }
    mirror(1);
    mirror(-1);
    [-2.4, -1.2, 0, 1.2, 2.4].forEach(function (z) {
      box(0.28, 0.1, 0.16, amber, 2.55, 9.28, z);
      glow(2.55, 9.38, z, tractor, 0.42);
    });
    box(0.22, 0.1, 0.14, amber, 8.9, 4.55, 3.55);
    box(0.22, 0.1, 0.14, amber, 8.9, 4.55, -3.55);
    glow(8.9, 4.62, 3.55, tractor, 0.4);
    glow(8.9, 4.62, -3.55, tractor, 0.4);

    // Steer axle and 6x4 drive tandem. Wheelbase 177 in.
    wheel(7.55, 3.42, false);
    wheel(7.55, -3.42, false);
    wheel(-7.2, 3.62, true);
    wheel(-7.2, -3.62, true);
    wheel(-10.55, 3.62, true);
    wheel(-10.55, -3.62, true);
    box(2.8, 0.12, 1.15, dark, -8.85, 3.55, 3.55);
    box(2.8, 0.12, 1.15, dark, -8.85, 3.55, -3.55);
    box(0.08, 1.3, 0.9, dark, -11.15, 2.15, 3.35);
    box(0.08, 1.3, 0.9, dark, -11.15, 2.15, -3.35);
    tractor.userData.dim = 'lt';

    var vanPaint = new THREE.MeshPhysicalMaterial({
      color: 0xf3f0e8, metalness: 0.12, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 1.05
    });
    var vanTrim = new THREE.MeshStandardMaterial({ color: 0xc5c2ba, metalness: 0.45, roughness: 0.38 });
    function vbox(w, h, d, mat, x, y, z) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      return add(m, van);
    }
    var vanFront = -4.7;
    var vanLen = 53;
    var vanMid = vanFront - vanLen / 2;
    vbox(vanLen, 9.15, 8.5, vanPaint, vanMid, 8.55, 0);
    for (var rib = 0; rib < 18; rib++) {
      vbox(0.08, 8.7, 0.06, vanTrim, vanFront - 1.4 - rib * 2.85, 8.5, 4.28);
      vbox(0.08, 8.7, 0.06, vanTrim, vanFront - 1.4 - rib * 2.85, 8.5, -4.28);
    }
    vbox(vanLen + 0.15, 0.22, 8.58, vanTrim, vanMid, 13.05, 0);
    vbox(vanLen + 0.1, 0.28, 8.56, dark, vanMid, 3.92, 0);
    vbox(0.16, 8.7, 8.2, vanTrim, vanFront - vanLen - 0.02, 8.45, 0);
    vbox(0.08, 8.4, 0.08, dark, vanFront - vanLen - 0.12, 8.45, 0);
    vbox(0.28, 2.4, 0.28, dark, vanFront - 8.2, 2.35, 2.55);
    vbox(0.28, 2.4, 0.28, dark, vanFront - 8.2, 2.35, -2.55);
    vbox(0.7, 0.12, 0.7, steel, vanFront - 8.2, 1.15, 2.55);
    vbox(0.7, 0.12, 0.7, steel, vanFront - 8.2, 1.15, -2.55);
    [[-48.6, 3.55], [-52.0, 3.55], [-48.6, -3.55], [-52.0, -3.55]].forEach(function (p) {
      wheel(p[0], p[1], true, van);
    });
    vbox(0.08, 1.15, 0.85, dark, -53.3, 2.05, 3.4);
    vbox(0.08, 1.15, 0.85, dark, -53.3, 2.05, -3.4);
    for (var mi = 0; mi < 9; mi++) {
      var mx = vanFront - 2.2 - mi * 5.8;
      vbox(0.14, 0.12, 0.14, amber, mx, 13.12, 4.18);
      vbox(0.14, 0.12, 0.14, amber, mx, 13.12, -4.18);
      vbox(0.14, 0.12, 0.14, amber, mx, 4.15, 4.22);
      vbox(0.14, 0.12, 0.14, amber, mx, 4.15, -4.22);
      glow(mx, 13.2, 4.18, van, 0.38);
      glow(mx, 13.2, -4.18, van, 0.38);
    }
    van.visible = false;

    g.add(tractor);
    g.add(van);
    g.visible = false;
    return { group: g, tractor: tractor, van: van, offset: 0.15, vanOffset: 23.2 };
  }

  function buildFloor(THREE) {
    var m = new THREE.Mesh(new THREE.CircleGeometry(44, 64), new THREE.MeshBasicMaterial({ map: floorTex(THREE), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0;
    m.renderOrder = -1;
    m.receiveShadow = true;
    m.castShadow = false;
    return m;
  }

  function loadCargoScript() {
    return new Promise(function (resolve) {
      if (window.BlackRamCargo && window.BlackRamCargo.build) { resolve(); return; }
      var existing = document.querySelector('script[src*="cargo3d.js"]');
      if (existing) {
        existing.addEventListener('load', function () { resolve(); });
        if (window.BlackRamCargo) resolve();
        return;
      }
      var s = document.createElement('script');
      s.src = 'cargo3d.js?v=299';
      s.onload = function () { resolve(); };
      s.onerror = function () { resolve(); };
      document.head.appendChild(s);
    });
  }

  function mountViewer(el, opts) {
    opts = opts || {};
    if (!el) return Promise.reject(new Error('mountRig360: no element'));
    el.classList.add('rig-stage');
    el.setAttribute('data-r360', '1');
    el.setAttribute('data-view', '360');
    el.setAttribute('data-subject', opts.subject || 'rig');
    var wrap = el.querySelector('.r360-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'r360-wrap';
      wrap.setAttribute('aria-hidden', 'true');
      el.appendChild(wrap);
    }
    var cvs = wrap.querySelector('canvas.r360-canvas');
    if (!cvs) {
      cvs = document.createElement('canvas');
      cvs.className = 'r360-canvas';
      wrap.appendChild(cvs);
    }
    if (!el.querySelector('.r360-hint')) {
      var h = document.createElement('div');
      h.className = 'r360-hint';
      h.textContent = 'Drag sideways to orbit. Swipe up or down to scroll.';
      el.appendChild(h);
    }
    function start(THREE) {
      if (!opts.keepOthers) dropRig360();
      var api = createView(THREE, {
        stage: el,
        canvas: cvs,
        standalone: true,
        cargo: opts.cargo,
        subject: opts.subject || 'rig',
        studio: !!opts.studio,
        fileSlug: opts.fileSlug || opts.loadId || ''
      });
      api.setSubject(opts.subject || 'rig');
      if (api.update) api.update();
      return api;
    }
    function go() {
      return import(THREE_URL).then(function (THREE) {
        return loadCargoScript().then(function () { return start(THREE); });
      });
    }
    if (!webglOk()) return Promise.reject(new Error('WebGL is not available'));
    return go();
  }

  window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { mountRig360: mountViewer, dropRig360: dropRig360 });

  function init() {
    function onRig() {
      var tab = document.documentElement.getAttribute('data-tab') || '';
      var ourRig = document.documentElement.classList.contains('br-ourrig');
      return tab === 'check' || ourRig;
    }
    function bootRig() {
      if (!onRig()) return;
      if (!buildUi()) return;
      maybeStart();
    }
    document.addEventListener('blackram:tab', function (e) {
      if (e && e.detail && e.detail.tab === 'rig') bootRig();
    });
    if (document.readyState === 'complete') bootRig();
    else window.addEventListener('load', bootRig, { once: true });
    bootRig();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* Automatic checks for tools/render_check. Plain ASCII.
   Works in Node (module.exports) and in the render page (window.RenderChecks). */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RenderChecks = api;
})(typeof self !== 'undefined' ? self : this, function () {
  function within(actual, expected, frac) {
    if (expected == null || !isFinite(expected) || expected === 0) return false;
    if (!isFinite(actual)) return false;
    return Math.abs(actual - expected) / Math.abs(expected) <= frac + 1e-6;
  }

  function num(v) {
    if (!isFinite(v)) return 'NaN';
    return (Math.round(v * 100) / 100).toFixed(2);
  }

  function row(id, pass, detail) {
    return { id: id, pass: !!pass, detail: detail };
  }

  function finiteBox(box) {
    return box && !box.empty && isFinite(box.l) && isFinite(box.w) && isFinite(box.h);
  }

  function cargoChecks(spec, measured) {
    var out = [];
    var cargo = measured && measured.cargo;
    var deck = measured && measured.deckSpec;
    var dim = spec.dimensions_ft || {};
    if (!cargo) {
      out.push(row('meshes', false, 'no cargo measurement'));
      return out;
    }
    out.push(row('meshes', cargo.meshes > 0 && cargo.nan === 0, 'meshes ' + cargo.meshes + ', bad ' + cargo.nan));
    var body = cargo.body;
    var rest = cargo.rest;
    out.push(row('body', finiteBox(body), finiteBox(body) ? ('L ' + num(body.l) + ' W ' + num(body.w) + ' H ' + num(body.h)) : 'empty body'));
    if (finiteBox(body)) {
      out.push(row('length', within(body.l, dim.l, 0.10), num(body.l) + ' ft vs ' + num(dim.l) + ' ft (10%)'));
      out.push(row('width', within(body.w, dim.w, 0.10), num(body.w) + ' ft vs ' + num(dim.w) + ' ft (10%)'));
      out.push(row('height', within(body.h, dim.h, 0.10), num(body.h) + ' ft vs ' + num(dim.h) + ' ft (10%)'));
    } else {
      out.push(row('length', false, 'no body'));
      out.push(row('width', false, 'no body'));
      out.push(row('height', false, 'no body'));
    }
    if (!deck || !finiteBox(rest)) {
      out.push(row('seated', false, 'no deck or no resting box'));
      out.push(row('on_deck', false, 'no deck or no resting box'));
      return out;
    }
    var gap = rest.minY - deck.y;
    var seated = gap < 0.1 && gap >= -0.05;
    out.push(row('seated', seated, 'gap ' + num(gap) + ' ft (float under 0.10, clip above -0.05)'));
    var half = 8.5 / 2;
    var rear = deck.dv;
    var front = deck.d0;
    var tol = 0.08;
    var onX = rest.minX >= rear - tol && rest.maxX <= front + tol;
    var onZ = Math.abs(rest.minZ) <= half + tol && Math.abs(rest.maxZ) <= half + tol;
    var span = rest.maxX - rest.minX;
    out.push(row('on_deck', onX && onZ && span <= 40.08 && (rest.maxZ - rest.minZ) <= 8.58,
      'x ' + num(rest.minX) + '..' + num(rest.maxX) + ' (deck ' + num(rear) + '..' + num(front) + '), z ' + num(rest.minZ) + '..' + num(rest.maxZ)));
    return out;
  }

  function truckChecks(spec, measured) {
    var out = [];
    var dim = spec.dimensions_ft || {};
    var truck = measured && measured.truck;
    if (!truck || truck.empty) {
      out.push(row('meshes', false, 'no truck box'));
      return out;
    }
    out.push(row('meshes', truck.meshes > 0 && truck.nan === 0, 'meshes ' + truck.meshes + ', bad ' + truck.nan));
    out.push(row('length', within(truck.l, dim.l, 0.05), num(truck.l) + ' ft vs ' + num(dim.l) + ' ft (5%)'));
    out.push(row('width', within(truck.w, dim.w, 0.05), num(truck.w) + ' ft vs ' + num(dim.w) + ' ft (5%)'));
    out.push(row('height', within(truck.h, dim.h, 0.05), num(truck.h) + ' ft vs ' + num(dim.h) + ' ft (5%)'));
    var bed = measured.bed;
    out.push(row('bed', bed && !bed.empty && within(bed.l, dim.bed, 0.05),
      (bed && !bed.empty ? num(bed.l) : 'none') + ' ft vs ' + num(dim.bed) + ' ft bed (5%)'));
    out.push(row('wheelbase', within(measured.wheelbase, dim.wheelbase, 0.05),
      num(measured.wheelbase) + ' ft vs ' + num(dim.wheelbase) + ' ft (5%)'));
    return out;
  }

  function trailerChecks(spec, measured) {
    var out = [];
    var dim = spec.dimensions_ft || {};
    var deck = measured && measured.deck;
    if (!deck || deck.empty) {
      out.push(row('meshes', false, 'no deck box'));
      return out;
    }
    out.push(row('meshes', deck.meshes > 0 && deck.nan === 0, 'meshes ' + deck.meshes + ', bad ' + deck.nan));
    out.push(row('length', within(deck.l, dim.l, 0.05), num(deck.l) + ' ft vs ' + num(dim.l) + ' ft deck (5%)'));
    out.push(row('width', within(deck.w, dim.w, 0.05), num(deck.w) + ' ft vs ' + num(dim.w) + ' ft (5%)'));
    out.push(row('height', within(deck.maxY, dim.h, 0.05), num(deck.maxY) + ' ft deck height vs ' + num(dim.h) + ' ft (5%)'));
    out.push(row('gooseneck', within(measured.gooseneck, dim.gooseneck, 0.05),
      num(measured.gooseneck) + ' ft vs ' + num(dim.gooseneck) + ' ft over the bed (5%)'));
    return out;
  }

  function ltChecks(spec, measured) {
    var out = [];
    var dim = spec.dimensions_ft || {};
    var box = spec.kind === 'lt-trailer' ? (measured && measured.ltTrailer) : (measured && measured.lt);
    if (!box || box.empty) {
      out.push(row('meshes', false, 'no International LT box'));
      return out;
    }
    out.push(row('meshes', box.meshes > 0 && box.nan === 0, 'meshes ' + box.meshes + ', bad ' + box.nan));
    out.push(row('length', within(box.l, dim.l, 0.12), num(box.l) + ' ft vs ' + num(dim.l) + ' ft (12%)'));
    out.push(row('width', within(box.w, dim.w, 0.12), num(box.w) + ' ft vs ' + num(dim.w) + ' ft (12%)'));
    out.push(row('height', within(box.h, dim.h, 0.12), num(box.h) + ' ft vs ' + num(dim.h) + ' ft (12%)'));
    return out;
  }

  function evaluate(spec, measured) {
    var checks;
    if (spec.kind === 'truck') checks = truckChecks(spec, measured);
    else if (spec.kind === 'trailer') checks = trailerChecks(spec, measured);
    else if (spec.kind === 'lt' || spec.kind === 'lt-trailer') checks = ltChecks(spec, measured);
    else checks = cargoChecks(spec, measured);
    var pass = checks.every(function (c) { return c.pass; });
    return { pass: pass, checks: checks };
  }

  return { evaluate: evaluate, within: within };
});

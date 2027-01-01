(function () {
  'use strict';

  var APP_VERSION = 'v389';
  var RELAY_URL = 'https://blackram-relay.sandlilypad.workers.dev';

  /* Legacy KV copy still says Paid short / ELD short / shortfall. Never show those labels. */
  var PAY_COPY_KEYS = { pay_status: 1, status: 1 };
  function cleanPayCopy(s) {
    if (s == null) return s;
    var t = String(s);
    if (!t) return t;
    t = t.replace(/paid[\s_-]*short/ig, 'Paid');
    t = t.replace(/eld[\s_-]*shorts/ig, 'ELD fees');
    t = t.replace(/eld[\s_-]*short/ig, 'ELD fee');
    t = t.replace(/short[\s_-]*payments?/ig, 'Paid');
    t = t.replace(/short[\s_-]*pays?/ig, 'Paid');
    t = t.replace(/short[\s_-]*paid/ig, 'Paid');
    t = t.replace(/\bunderpaid\b/ig, 'Paid');
    t = t.replace(/\bshortfalls?\b/ig, 'unpaid remainder');
    if (/^short$/i.test(t.trim())) return 'Paid';
    return t;
  }
  function isPayMachineCode(v) {
    return /^(paid|unpaid|paid_short|paid-short|short|pending|in_transit|due|overdue|withheld|received|posting|date\?)$/i.test(String(v == null ? '' : v).trim());
  }
  function sanitizeFinNode(node, key) {
    if (node == null) return node;
    if (typeof node === 'string') {
      if (PAY_COPY_KEYS[key] && isPayMachineCode(node)) return node;
      if ((key === 'status' || key === 'status_label') && /paid[\s_-]*short|eld[\s_-]*shorts?|^short$|short[\s_-]*payments?|short[\s_-]*pays?/i.test(node)) return 'Paid';
      return cleanPayCopy(node);
    }
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) node[i] = sanitizeFinNode(node[i], key);
      return node;
    }
    if (typeof node === 'object') {
      Object.keys(node).forEach(function (k) { node[k] = sanitizeFinNode(node[k], k); });
    }
    return node;
  }
  function sanitizeFinancials(data) {
    if (!data || typeof data !== 'object') return data;
    try { return sanitizeFinNode(data); } catch (e) { return data; }
  }
  var DF_URL = 'https://blackram-df.sandlilypad.workers.dev';
  var RELAY_PIN_KEY = 'blackram_relay_pin_v1';
  var DELIVERED_SYNC_KEY = 'blackram_delivered_sync_v1';
  var SETTINGS_KEY = 'blackram_settings_v4';
  var SETTINGS_KEY_V1 = 'blackram_settings_v1';
  var SETTINGS_KEY_V2 = 'blackram_settings_v2';
  var SETTINGS_KEY_V3 = 'blackram_settings_v3';
  var FEED_CACHE_KEY = 'blackram_feed_cache_v1';
  var SEARCH_CACHE_KEY = 'blackram_search_cache_v1';
  var PERIOD_KEY = 'blackram_period_v1';
  var DELIVERED_KEY = 'blackram_delivered_v1';
  var DELIVERED_OUTBOX_KEY = 'blackram_delivered_outbox_v1';
  var SAVED_LOADS_KEY = 'blackram_saved_loads_v1';
  var SEEN_LOADS_KEY = 'blackram_seen_loads_v1';
  var COMPARE_KEY = 'blackram_compare_v1';
  var SEARCH_PREFS_KEY = 'blackram_search_prefs_v1';
  var WEATHER_SWITCH_KEY = 'blackram_weather_on_v1';
  var PULLS_PAUSED_KEY = 'blackram_pulls_paused_v1';
  var SPLASH_KEY = 'blackram_splash_seen';
  var ALL_TIME = 'all';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var state = {
    tab: 'check',
    tarp: false,
    feed: null,
    searches: null,
    searchFilter: 'all',
    searchSort: 'default',
    hidePass: false,
    fitsOnly: false,
    weatherOn: true,
    pullsPaused: true,
    savedLoads: null,
    compareKeys: null,
    seenLoads: null,
    reportChartMode: 'weekly',
    searchOffline: false,
    searchSavedAt: null,
    searchError: '',
    searchRefreshing: false,
    searchInflight: null,
    scoredSearches: null,
    truckAt: null,
    truckAtBusy: false,
    truckAtError: '',
    truckAtNote: '',
    dieselPrices: null,
    truckFuel: null,
    maxDeadhead: 0,
    routeCache: null,
    geoCache: null,
    viewMonth: null,
    deliverUndoId: '',
    deliverUndoUntil: 0,
    deliverUndoTimer: null,
    relayConnectOpen: false,
    relayConnectMsg: '',
    relayConnectErr: false,
    freshPullBusy: false,
    pullCancelled: false,
    pullConfirmOk: false,
    pullConfirmPending: null,
    freshPullStatus: '',
    freshPullStatusType: '',
    freshPullPollTimer: null,
    freshPullPollEnd: 0,
    freshPullBaseline: '',
    freshPullLastOkAt: 0,
    freshOriginRec: null,
    freshDestRec: null,
    freshOriginText: null,
    freshDestText: '',
    freshAnywhere: true,
    freshRadius: 150,
    pullStatus: null,
    pullStatusTimer: null,
    pullStatusError: '',
    lastLiveRefreshAt: 0,
    outboxFlushing: false,
    offline: false,
    savedAt: null,
    error: '',
    inflight: null
  };

  function $(id) { return document.getElementById(id); }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function fieldText(id) {
    var el = $(id);
    return el ? el.value.trim() : '';
  }

  function fieldNum(id) {
    var text = fieldText(id);
    if (text === '') return null;
    var n = parseFloat(text);
    return isFinite(n) ? n : null;
  }

  function cents(n) {
    return Math.round((isFinite(n) ? n : 0) * 100);
  }

  function money(n) {
    if (n == null || !isFinite(n)) return '--';
    var neg = n < -0.004;
    var abs = Math.abs(n);
    var showCents = Math.round(abs * 100) % 100 !== 0;
    var body = abs.toLocaleString('en-US', {
      minimumFractionDigits: showCents ? 2 : 0,
      maximumFractionDigits: 2
    });
    return (neg ? '-$' : '$') + body;
  }

  // whole dollars for headline tiles; ledger rows keep cents
  function money0(n) {
    if (n == null || !isFinite(n)) return '--';
    return money(Math.round(n));
  }

  function rpm(n) {
    if (n == null || !isFinite(n)) return '--';
    return '$' + n.toFixed(2) + '/mi';
  }

  function plainNum(n, digits) {
    if (n == null || !isFinite(n)) return '--';
    return n.toLocaleString('en-US', { maximumFractionDigits: digits == null ? 2 : digits });
  }

  // fetch with a timeout so a weak signal falls back to the saved copy
  // instead of spinning forever.
  var abortBag = {};
  function abortOp(key) {
    var ctrl = abortBag[key];
    abortBag[key] = null;
    if (ctrl) { try { ctrl.abort(); } catch (e) { /* ignore */ } }
  }
  function newAbort(key) {
    abortOp(key);
    if (typeof AbortController !== 'function') return null;
    abortBag[key] = new AbortController();
    return abortBag[key];
  }
  function isAbortErr(err) {
    return !!(err && (err.name === 'AbortError' || /abort/i.test(String(err.message || err))));
  }
  function fetchTimed(url, opts, ms) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var o = {};
    for (var k in (opts || {})) o[k] = opts[k];
    if (o.abortKey) {
      abortBag[o.abortKey] = ctrl;
      delete o.abortKey;
    }
    if (ctrl) o.signal = ctrl.signal;
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        if (ctrl) { try { ctrl.abort(); } catch (e) { /* ignore */ } }
        reject(new Error('Timed out'));
      }, ms || 15000);
      fetch(url, o).then(function (res) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(res);
      }, function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function milesNum(v) {
    if (v == null || v === '' || typeof v === 'boolean') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  // Deadhead, loaded, and total miles side by side on every load card.
  function milesStrip(loaded, empty, opts) {
    opts = opts || {};
    var lo = milesNum(loaded);
    var em = milesNum(empty);
    if (lo == null && em == null) return '';
    var total = (lo || 0) + (em || 0);
    function cell(cls, label, val, est, sub) {
      return '<div class="mi-cell ' + cls + '"><span>' + esc(label) + '</span>' +
        '<b>' + (val == null ? 'n/a' : esc(plainNum(val, 0)) + ' mi') +
        (est && val != null ? ' <i class="est">EST</i>' : '') + '</b>' +
        (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
    }
    return '<div class="miles-strip">' +
      cell('mi-dead', 'Deadhead', em, opts.emptyEst, opts.emptyFrom ? 'from ' + opts.emptyFrom : '') +
      cell('mi-loaded', 'Loaded', lo, opts.loadedEst, '') +
      cell('mi-total', 'Total', total > 0 ? total : null, opts.loadedEst || opts.emptyEst, '') +
      '</div>';
  }

  // Ledger loads: recorded deadhead_mi wins, else the inferred empty_mi_est.
  function ledgerEmpty(load) {
    if (!load) return { mi: null, from: '' };
    var rec = milesNum(load.deadhead_mi);
    var est = milesNum(load.empty_mi_est);
    var from = load.empty_inferred_from === 'home' ? 'home' : (load.empty_from || '');
    if (rec != null) return { mi: rec, from: from };
    if (est != null) return { mi: est, from: from };
    return { mi: null, from: '' };
  }

  function settings() {
    function n(id, fallback) {
      var v = fieldNum(id);
      return v == null ? fallback : v;
    }
    var mph = n('assumedMph', 50);
    var loadedCost = n('loadedCost', 1.14);
    var deadheadCost = n('deadheadCost', 0.30);
    var minNet = n('minNet', 500);
    var minNetSameDay = n('minNetSameDay', 300);
    var sameDayMiles = n('sameDayMiles', 250);
    var chainMin = n('chainMin', 1000);
    var capacity = n('capacity', 15300);
    var deckFt = n('deckFt', 40);
    return {
      feePct: n('feePct', 13),
      loadedCost: loadedCost != null && loadedCost >= 0 ? loadedCost : 1.14,
      deadheadCost: deadheadCost != null && deadheadCost >= 0 ? deadheadCost : 0.30,
      minNet: minNet != null ? minNet : 500,
      minNetSameDay: minNetSameDay != null ? minNetSameDay : 300,
      sameDayMiles: sameDayMiles > 0 ? sameDayMiles : 250,
      chainMin: chainMin != null ? chainMin : 1000,
      trailer: n('trailer', 434.84),
      insurance: n('insurance', 659.95),
      otherFixed: n('otherFixed', 1573.04),
      mpg: n('mpg', 8),
      diesel: n('diesel', 5.36),
      capacity: capacity != null ? capacity : 15300,
      deckFt: deckFt != null ? deckFt : 40,
      assumedMph: mph > 0 ? mph : 50
    };
  }

  function saveSettings() {
    var ids = ['feePct', 'loadedCost', 'deadheadCost', 'minNet', 'minNetSameDay', 'sameDayMiles', 'chainMin', 'trailer', 'insurance', 'otherFixed', 'mpg', 'diesel', 'capacity', 'deckFt', 'assumedMph'];
    var data = {};
    ids.forEach(function (id) { data[id] = $(id).value; });
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(data)); } catch (err) { /* private mode */ }
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      var fromV3 = false;
      var fromOld = false;
      if (!raw) {
        raw = localStorage.getItem(SETTINGS_KEY_V3);
        if (raw) fromV3 = true;
        else {
          raw = localStorage.getItem(SETTINGS_KEY_V2) || localStorage.getItem(SETTINGS_KEY_V1);
          fromOld = !!raw;
        }
      }
      if (!raw) return;
      var data = JSON.parse(raw);
      // v3 phones saved loaded cost at $1.64/mi (included $0.50 driver pay).
      // Meshach is paid from profits, so the default is now $1.14 fuel and DEF only.
      // Older phones also stored $/mi floors and a 15,000 lb deck.
      var resetOld = {
        floor: 1, takeAt: 1, loadedCost: 1, deadheadCost: 1,
        minNet: 1, minNetSameDay: 1, sameDayMiles: 1, chainMin: 1,
        capacity: 1, deckFt: 1
      };
      var resetV3 = { loadedCost: 1 };
      Object.keys(data).forEach(function (id) {
        if (fromV3 && resetV3[id]) return;
        if (fromOld && resetOld[id]) return;
        if ($(id) && data[id] != null && data[id] !== '') $(id).value = data[id];
      });
      if (fromV3 || fromOld) saveSettings();
    } catch (err) { /* ignore bad storage */ }
  }

  function roundMoney(n) {
    return Math.round(n * 100) / 100;
  }

  // Fuel for a Rate Check or Targets: same chooser as a Load Boards card
  // (truck location region, else the pickup state's PADD, else the US average).
  function rateCheckFuel(pickupText) {
    return currentFuel(pickupText ? { origin: pickupText } : null);
  }

  function fuelUsedText(f) {
    if (!f || f.fallback) return 'No diesel price on file: flat fallback $/mi from settings.';
    return dieselPhrase(f, 3) + ' at ' + Number(f.mpg).toFixed(1) + ' mpg + ' + money3(f.def_per_mi) +
      '/mi DEF = ' + money3(f.fuel_per_mi) + '/mi on loaded and empty miles' +
      (f.diesel_region ? ' (' + f.diesel_region + ', EIA week ' + ((state.dieselPrices && state.dieselPrices.eia && state.dieselPrices.eia.week) || '--') + ')' : '') + '.';
  }

  // One monthly bill basis everywhere (same as Targets / Scoreboard):
  // trailer + insurance + truck note from settings, plus other monthly
  // (Truckstop Freight Match $42 default, plus phone/software). The $42
  // (INV-4492445) was charged 11/14 to company AmEx ...8008; Totni did not pay it.
  // v68 had dropped it from the company basis; v71 puts it back.
  var TARGETS_KEY = 'blackram_targets_v1';
  function restoreTruckstop42(t) {
    t = t || {};
    if (t.droppedTruckstop42 && Number(t.otherMo) === 0 && !t.restoredTruckstop42) {
      t.otherMo = 42;
      t.restoredTruckstop42 = 1;
      t.droppedTruckstop42 = 0;
      try { localStorage.setItem(TARGETS_KEY, JSON.stringify(t)); } catch (e) { /* private mode */ }
    }
    return t;
  }
  function targetsOtherMo() {
    try {
      var t = restoreTruckstop42(JSON.parse(localStorage.getItem(TARGETS_KEY) || '{}'));
      if (t && t.otherMo != null && t.otherMo !== '' && isFinite(Number(t.otherMo))) return Number(t.otherMo);
    } catch (e) { /* ignore */ }
    return 42;
  }

  function monthlyBills(s) {
    s = s || settings();
    var other = targetsOtherMo();
    return {
      trailer: s.trailer, insurance: s.insurance, truck: s.otherFixed, otherMo: other,
      total: roundMoney(s.trailer + s.insurance + s.otherFixed + other)
    };
  }

  function compute() {
    var s = settings();
    var rateIn = fieldNum('rate');
    var loadedIn = fieldNum('loaded');
    var deadIn = fieldNum('deadhead');
    var weight = fieldNum('weight');
    var lengthFt = fieldNum('lengthFt');
    var hoursIn = fieldNum('hours');
    var loadedMi = loadedIn == null ? 0 : Math.max(0, loadedIn);
    var deadMi = deadIn == null ? 0 : Math.max(0, deadIn);
    var totalMi = loadedMi + deadMi;
    var rate = rateIn == null ? 0 : Math.max(0, rateIn);
    var ready = rateIn != null && (loadedMi > 0 || deadMi > 0);
    var fee = roundMoney(rate * s.feePct / 100);
    var afterFee = roundMoney(rate - fee);
    // Same fuel model as the Load Boards: EIA regional diesel + pump premium at the feed mpg
    // plus DEF per mile, on loaded AND empty miles. Flat $/mi settings only when no price is on file.
    var fuelModel = rateCheckFuel(fieldText('pickup'));
    var fuelPerMi = fuelModel.fallback ? null : Number(fuelModel.fuel_per_mi);
    var loadedCostAmt, deadCostAmt, fuelCostAmt, netEst;
    if (fuelPerMi != null) {
      fuelCostAmt = roundMoney(fuelPerMi * totalMi);
      loadedCostAmt = roundMoney(fuelPerMi * loadedMi);
      deadCostAmt = roundMoney(fuelCostAmt - loadedCostAmt);
      netEst = roundMoney(afterFee - fuelCostAmt);
    } else {
      loadedCostAmt = roundMoney(s.loadedCost * loadedMi);
      deadCostAmt = roundMoney(s.deadheadCost * deadMi);
      fuelCostAmt = roundMoney(loadedCostAmt + deadCostAmt);
      netEst = roundMoney(afterFee - loadedCostAmt - deadCostAmt);
    }
    var mpg = fuelPerMi != null ? Number(fuelModel.mpg) : s.mpg;
    var fuelKnown = mpg > 0;
    var gallons = fuelKnown ? totalMi / mpg : null;
    var fuel = fuelPerMi != null ? fuelCostAmt : (fuelKnown ? roundMoney(gallons * s.diesel) : null);
    var hoursEst = !(hoursIn != null && hoursIn > 0);
    var hours = hoursEst ? (s.assumedMph > 0 ? totalMi / s.assumedMph : null) : hoursIn;
    var netHour = hours ? netEst / hours : null;
    var allRpm = totalMi > 0 ? rate / totalMi : null;
    var loadedRpm = loadedMi > 0 ? rate / loadedMi : null;
    var sameDay = totalMi > 0 && totalMi < s.sameDayMiles;
    var bar = sameDay ? s.minNetSameDay : s.minNet;
    var hardMax = Math.min(s.capacity != null ? s.capacity : 15300, 15300);
    var overWeight = weight != null && weight > hardMax;
    var maybeWeight = weight != null && weight > 12500 && weight <= hardMax;
    var overLength = lengthFt != null && lengthFt > s.deckFt;
    var hardFail = overWeight || overLength;
    var flags = [];
    if (overWeight) flags.push('Over ' + plainNum(hardMax, 0) + ' lb payload - cannot haul');
    else if (maybeWeight) flags.push('12,501-15,300 lb, scale check, load centered just ahead of trailer axles');
    if (overLength) flags.push('Over ' + plainNum(s.deckFt, 0) + ' ft deck - cannot haul');
    // Boards rule: no weight listed is a MAYBE until it is confirmed.
    if (weight == null) flags.push('Weight not listed - MAYBE until you enter it and confirm the fit');
    var verdict = 'idle';
    if (ready && loadedMi > 0) {
      if (hardFail || netEst < bar) verdict = 'pass';
      else if (flags.length) verdict = 'maybe';
      else verdict = 'take';
    } else if (ready && loadedMi <= 0) {
      verdict = 'pass';
    }
    return {
      ready: ready,
      rate: rate,
      loadedMi: loadedMi,
      deadMi: deadMi,
      totalMi: totalMi,
      weight: weight,
      lengthFt: lengthFt,
      fee: fee,
      afterFee: afterFee,
      loadedCostAmt: loadedCostAmt,
      deadCostAmt: deadCostAmt,
      gallons: gallons,
      fuel: fuel,
      fuelKnown: fuelKnown,
      fuelModel: fuelModel,
      fuelPerMi: fuelPerMi,
      fuelCostAmt: fuelCostAmt,
      net: netEst,
      netEst: netEst,
      hours: hours,
      hoursEst: hoursEst,
      netHour: netHour,
      allRpm: allRpm,
      loadedRpm: loadedRpm,
      sameDay: sameDay,
      bar: bar,
      verdict: verdict,
      over: overWeight || overLength,
      hardFail: hardFail,
      flags: flags,
      settings: s,
      pickup: fieldText('pickup'),
      delivery: fieldText('delivery')
    };
  }

  function rcFuelShort() {
    var f = rateCheckFuel(fieldText('pickup'));
    var s = settings();
    if (!f || f.fallback) return 'fallback $' + s.loadedCost.toFixed(2) + '/loaded mi + $' + s.deadheadCost.toFixed(2) + '/empty mi';
    return money3(f.fuel_per_mi) + '/mi, diesel ' + money3(f.diesel_usd_gal) + '/gal';
  }

  function verdictCopy(result) {
    var s = result.settings;
    if (!result.ready) {
      return {
        label: 'READY',
        msg: 'Enter the rate plus loaded miles, empty miles, or both.',
        meta: 'Net EST = rate x 0.87 minus fuel and DEF on loaded and empty miles (' + rcFuelShort() + '). Bar $' + plainNum(s.minNet, 0) + ' net EST, or $' + plainNum(s.minNetSameDay, 0) + ' for a same-day run under ' + plainNum(s.sameDayMiles, 0) + ' total miles.'
      };
    }
    var msg;
    var netText = money(result.netEst);
    if (result.loadedMi <= 0) {
      msg = 'Enter loaded miles to score this offer.';
    } else if (result.verdict === 'pass' && result.hardFail) {
      msg = 'Net EST ' + netText + ', but this freight will not fit the deck.';
    } else if (result.verdict === 'pass') {
      msg = 'Net EST ' + netText + ' is under the $' + plainNum(result.bar, 0) + ' bar' + (result.sameDay ? ' for a same-day run.' : '.');
    } else if (result.verdict === 'maybe') {
      msg = 'Net EST ' + netText + ' clears the $' + plainNum(result.bar, 0) + ' bar, but check fit before you book.';
    } else {
      msg = 'Net EST ' + netText + ' clears the $' + plainNum(result.bar, 0) + ' bar and fits the deck.';
    }
    var bits = [];
    if (result.pickup || result.delivery) {
      bits.push((result.pickup || 'Pickup') + ' to ' + (result.delivery || 'Delivery'));
    }
    if (result.flags && result.flags.length) bits.push(result.flags.join('. ') + '.');
    if (state.tarp) bits.push('Tarp required. We have tarps and straps.');
    return {
      label: result.verdict === 'take' ? 'Take' : (result.verdict === 'maybe' ? 'Maybe' : (result.verdict === 'idle' ? 'Ready' : 'Pass')),
      msg: msg,
      meta: bits.join(' ')
    };
  }

  function metric(value, label, sub, small, tap) {
    var ta = tap ? tlAttrs(tap[0], tap[1], String(label).replace(/<[^>]+>/g, '') + ': ' + String(value).replace(/<[^>]+>/g, '') + '. Show details') : '';
    return '<div class="metric' + (ta ? ' tl-tap tl-chev tl-chev-top' : '') + '"' + ta + '><div class="n' + (small ? ' n-small' : '') + '">' + value +
      '</div><div class="l">' + label + '</div>' +
      (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>';
  }

  function renderCheck() {
    var result = compute();
    var copy = verdictCopy(result);
    var box = $('verdict');
    box.className = 'rc-verdict ' + (result.verdict === 'idle' ? 'idle' : result.verdict);
    $('verdict-label').textContent = copy.label;
    $('verdict-msg').textContent = result.ready ? copy.msg : 'Enter the rate and the miles.';
    $('verdict-meta').textContent = result.ready ? copy.meta : '';
    renderRateCheckHero(result);

    var warn = $('weight-warn');
    if (result.over || result.hardFail) {
      warn.hidden = false;
      warn.textContent = (result.flags && result.flags.length)
        ? result.flags.join('. ') + '. Confirm before you haul it.'
        : 'This may not fit the 40 ft deck or the 12,500 lb clean / 15,300 lb maybe payload (scale check, load centered just ahead of trailer axles).';
    } else {
      warn.hidden = true;
      warn.textContent = '';
    }

    var s = result.settings;
    var fm = result.fuelModel;
    var fmLive = fm && !fm.fallback;
    var fuelValue = result.fuelKnown ? money(result.ready ? result.fuel : null) : '--';
    var fuelSub = fmLive
      ? '<span class="est">EST</span> ' + (result.ready ? result.gallons.toFixed(1) + ' gal + DEF | ' : '') + 'diesel ' + money3(fm.diesel_usd_gal) + '/gal (' + esc(fm.diesel_region || 'US') + ' EIA ' + money3(fm.diesel_eia_usd_gal) + ' ' + (fm.pump_premium_usd_gal < 0 ? '- ' : '+ ') + money3(Math.abs(fm.pump_premium_usd_gal)) + ') | ' + money3(fm.fuel_per_mi) + '/mi'
      : (result.fuelKnown && result.ready
        ? '<span class="est">EST</span> ' + result.gallons.toFixed(1) + ' gal at $' + s.diesel.toFixed(2) + '/gal (no EIA price on file)'
        : '<span class="est">EST</span> MPG ' + plainNum(s.mpg, 1) + ' | diesel $' + s.diesel.toFixed(2));
    var hourSub = !result.ready || result.netHour == null
      ? 'Optional hours, or estimated from miles'
      : (result.hoursEst
        ? '<span class="est">EST</span> ' + result.hours.toFixed(1) + ' h at ' + plainNum(s.assumedMph, 0) + ' mph'
        : plainNum(result.hours, 1) + ' h entered');

    var mathSub = fmLive
      ? (result.ready
        ? ('Rate x 0.87 = ' + money(result.afterFee) + '. Fuel + DEF ' + money3(result.fuelPerMi) + ' x ' + plainNum(result.totalMi, 0) + ' mi (loaded+empty) = ' + money(result.fuelCostAmt) + '.')
        : 'rate x 0.87 - ' + money3(fm.fuel_per_mi) + '/mi x (loaded + empty mi)')
      : result.ready
      ? ('Rate x 0.87 = ' + money(result.afterFee) + '. Loaded $' + s.loadedCost.toFixed(2) + ' x ' + plainNum(result.loadedMi, 0) + ' = ' + money(result.loadedCostAmt) + '. Empty miles $' + s.deadheadCost.toFixed(2) + ' x ' + plainNum(result.deadMi, 0) + ' = ' + money(result.deadCostAmt) + '.')
      : 'rate x 0.87 - $' + s.loadedCost.toFixed(2) + '/loaded mi - $' + s.deadheadCost.toFixed(2) + '/empty mi';

    $('metrics').innerHTML =
      metric(result.ready ? money(result.netEst) : '--', 'Net EST', mathSub) +
      metric(result.ready ? money(result.fee) : '--', 'Carrier / dispatch fee', plainNum(s.feePct, 2).replace(/\.00$/, '') + '% of the rate') +
      metric(result.ready && result.loadedMi > 0 ? rpm(result.loadedRpm) : '--', 'Posted / loaded mi', result.loadedMi > 0 ? plainNum(result.loadedMi, 0) + ' loaded mi' : 'No loaded miles yet') +
      metric(result.ready && result.totalMi > 0 ? rpm(result.allRpm) : '--', 'Posted / all-mi', result.totalMi > 0 ? plainNum(result.totalMi, 0) + ' total mi' : 'No miles yet') +
      metric(fuelValue, 'Fuel (MPG check)', fuelSub) +
      metric(result.ready && result.netHour != null ? money(result.netHour) : '--', 'Net EST per hour', hourSub);

    var insFlag = $('ins-flag');
    insFlag.hidden = s.insurance > 0;
    var brief = plainNum(s.feePct, 2).replace(/\.00$/, '') + '% / net bar $' + plainNum(s.minNet, 0);
    if (s.insurance <= 0) brief += ' / insurance not set';
    $('settings-brief').textContent = brief;
    var billsEl = $('rc-bills');
    if (billsEl) {
      var b = monthlyBills(s);
      billsEl.textContent = 'Monthly bills ' + money(b.total) + ' = trailer ' + money(b.trailer) + ' + insurance ' + money(b.insurance) +
        ' + truck ' + money(b.truck) + (b.otherMo ? ' + other ' + money(b.otherMo) : '') +
        '. The Truckstop $42 is billed as a carrier fee and taken from load pay, so it stays in dispatch fees, not in these bills. Break-even everywhere uses this. Fuel now: ' + fuelUsedText(result.fuelModel);
    }

    if (state.tab === 'kpis' && state.feed) renderKpis();
  }

  /* ---- Rate Check: big verdict numbers, Why list, saved checks (manual save only) ----
     Display only. Every number comes from compute() above or from the same
     hosDaysFromMiles() the load boards use for days. */
  var RC_HIST_KEY = 'blackram_ratecheck_history_v1';
  var RC_HIST_MAX = 10;

  function rcSet(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function rcDays(result) {
    if (!result.ready || result.loadedMi <= 0) return null;
    var d = hosDaysFromMiles(result.loadedMi, result.deadMi, 1);
    return d && d > 0 ? d : null;
  }

  function renderRateCheckHero(result) {
    var ready = result.ready && result.loadedMi > 0;
    var days = rcDays(result);
    rcSet('rcv-net', result.ready ? money(Math.round(result.netEst)) : '--');
    rcSet('rcv-day', ready && days ? money(Math.round(result.netEst / days)) : '--');
    rcSet('rcv-mi', ready && result.totalMi > 0 ? '$' + (result.netEst / result.totalMi).toFixed(2) : '--');
    rcSet('rcv-hr', ready && result.netHour != null ? money(Math.round(result.netHour)) : '--');
    var ecEl = $('rc-econ');
    if (ecEl) ecEl.innerHTML = (window.BlackRamEcon && ready && isFinite(result.loadedRpm)) ? window.BlackRamEcon.loadChips({ rpm: result.loadedRpm, net: result.netEst, totalMi: result.totalMi }) : '';
    var dl = $('rcv-day-l');
    if (dl) dl.textContent = ready && days ? 'Net / day (' + days + 'd)' : 'Net / day';
    var list = $('rc-why-list');
    if (!list) return;
    var s = result.settings;
    var items = [];
    function li(kind, text) { items.push('<li class="' + kind + '">' + esc(text) + '</li>'); }
    if (!result.ready) {
      li('', 'Net EST = rate x 0.87 minus fuel and DEF on loaded and empty miles (' + rcFuelShort() + ').');
      li('', 'Bar: $' + plainNum(s.minNet, 0) + ' net EST, or $' + plainNum(s.minNetSameDay, 0) + ' for a same-day run under ' + plainNum(s.sameDayMiles, 0) + ' total miles.');
      li('', 'Fit: up to 12,500 lb and ' + plainNum(s.deckFt, 0) + ' ft is clean. 12,501-15,300 lb is a MAYBE (scale check).');
    } else {
      if (result.loadedMi <= 0) li('w-bad', 'Add loaded miles to score this offer.');
      else if (result.netEst >= result.bar) li('w-ok', 'Net EST ' + money(result.netEst) + ' clears the $' + plainNum(result.bar, 0) + ' bar' + (result.sameDay ? ' (same-day run).' : '.'));
      else li('w-bad', 'Net EST ' + money(result.netEst) + ' is under the $' + plainNum(result.bar, 0) + ' bar' + (result.sameDay ? ' (same-day run).' : '.'));
      if (result.flags && result.flags.length) {
        result.flags.forEach(function (f) { li(result.hardFail ? 'w-bad' : 'w-warn', f + '.'); });
      } else if (result.weight != null || result.lengthFt != null) {
        li('w-ok', 'Fits the deck' + (result.weight != null ? ': ' + plainNum(result.weight, 0) + ' lb' : '') + (result.lengthFt != null ? ', ' + plainNum(result.lengthFt, 0) + ' ft' : '') + '.');
      } else {
        li('w-warn', 'No weight or length entered. Add them below to confirm it fits.');
      }
      li('', 'Fuel used: ' + fuelUsedText(result.fuelModel));
      if (days) li('', 'About ' + days + ' day' + (days === 1 ? '' : 's') + ' of driving (hours of service estimate).');
      if (state.tarp) li('', 'Tarp required. We have tarps and straps.');
    }
    list.innerHTML = items.join('');
    updateSaveBtn(result);
  }

  function updateSaveBtn(result) {
    var btn = $('rc-save');
    if (!btn) return;
    var ready = !!(result && result.ready && result.loadedMi > 0);
    btn.disabled = !ready;
    if (btn.getAttribute('data-flash') !== '1') btn.textContent = 'Save check';
  }

  function rcHistRead() {
    try {
      var arr = JSON.parse(localStorage.getItem(RC_HIST_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (err) { return []; }
  }

  function rcHistWrite(arr) {
    try { localStorage.setItem(RC_HIST_KEY, JSON.stringify(arr.slice(0, RC_HIST_MAX))); } catch (err) { /* private mode */ }
  }

  function rcSnapshot(result) {
    return {
      t: Date.now(),
      rate: fieldText('rate'), loaded: fieldText('loaded'), dead: fieldText('deadhead'),
      weight: fieldText('weight'), len: fieldText('lengthFt'),
      pickup: fieldText('pickup'), delivery: fieldText('delivery'), hours: fieldText('hours'),
      tarp: !!state.tarp, v: result.verdict, net: Math.round(result.netEst),
      days: rcDays(result)
    };
  }

  function rcSig(e) {
    return [e.rate, e.loaded, e.dead, e.weight, e.len, e.pickup, e.delivery, e.hours, e.tarp ? 1 : 0].join('|');
  }

  function saveRateCheck() {
    var cur = compute();
    if (!cur.ready || cur.loadedMi <= 0) return;
    var snap = rcSnapshot(cur);
    var arr = rcHistRead();
    if (arr.length && rcSig(arr[0]) === rcSig(snap)) {
      flashSaved();
      return;
    }
    arr.unshift(snap);
    rcHistWrite(arr);
    renderRateHistory();
    flashSaved();
  }

  function flashSaved() {
    var btn = $('rc-save');
    if (!btn) return;
    btn.setAttribute('data-flash', '1');
    btn.textContent = 'Saved';
    btn.disabled = true;
    setTimeout(function () {
      btn.removeAttribute('data-flash');
      updateSaveBtn(compute());
    }, 1400);
  }

  function deleteSavedCheck(i) {
    var arr = rcHistRead();
    if (i < 0 || i >= arr.length) return;
    arr.splice(i, 1);
    rcHistWrite(arr);
    renderRateHistory();
  }

  function rcAgo(t) {
    var mins = Math.floor((Date.now() - t) / 60000);
    if (mins < 1) return 'now';
    if (mins < 60) return mins + 'm';
    var h = Math.floor(mins / 60);
    if (h < 24) return h + 'h';
    return Math.floor(h / 24) + 'd';
  }

  function renderRateHistory() {
    var box = $('rc-hist-list');
    if (!box) return;
    var arr = rcHistRead();
    var clr = $('rc-hist-clear');
    if (clr) clr.hidden = !arr.length;
    if (!arr.length) {
      box.innerHTML = '<div class="rc-empty"><div class="rc-empty-ico" aria-hidden="true">' + navIcon('check') + '</div>' +
        '<b>No saved checks</b><span>Score an offer, then tap Save check to keep it on this phone. Tap a saved check to bring it back.</span></div>';
      return;
    }
    box.innerHTML = arr.map(function (e, i) {
      var lane = (e.pickup || e.delivery) ? esc((e.pickup || '?') + ' > ' + (e.delivery || '?')) : '';
      var miles = plainNum(Number(e.loaded) || 0, 0) + (Number(e.dead) > 0 ? ' + ' + plainNum(Number(e.dead), 0) : '') + ' mi';
      var v = e.v === 'take' || e.v === 'maybe' ? e.v : 'pass';
      return '<div class="rc-hist-row ' + v + '" data-i="' + i + '">' +
        '<button type="button" class="rc-hist-load" data-i="' + i + '" aria-label="Load this check back in">' +
        '<span class="rc-hist-pill ' + v + '">' + v.toUpperCase() + '</span>' +
        '<span class="rc-hist-main"><b>' + esc(money(Number(e.rate) || 0)) + '</b><span>' + esc(miles) + (lane ? ' | ' + lane : '') + '</span></span>' +
        '<span class="rc-hist-net"><b>' + esc(money(e.net)) + '</b><span>' + esc(rcAgo(e.t)) + (e.days ? ' | ' + e.days + 'd' : '') + '</span></span></button>' +
        '<button type="button" class="rc-hist-del" data-i="' + i + '" aria-label="Remove this saved check">Remove</button></div>';
    }).join('');
  }

  function restoreRateCheck(i) {
    var e = rcHistRead()[i];
    if (!e) return;
    var map = { rate: e.rate, loaded: e.loaded, deadhead: e.dead, weight: e.weight, lengthFt: e.len, pickup: e.pickup, delivery: e.delivery, hours: e.hours };
    Object.keys(map).forEach(function (id) { $(id).value = map[id] == null ? '' : map[id]; });
    setTarp(!!e.tarp);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bindRateCheck() {
    var list = $('rc-hist-list');
    if (list) list.addEventListener('click', function (ev) {
      var del = ev.target.closest && ev.target.closest('.rc-hist-del');
      if (del) { deleteSavedCheck(Number(del.getAttribute('data-i'))); return; }
      var row = ev.target.closest && ev.target.closest('.rc-hist-load');
      if (row) restoreRateCheck(Number(row.getAttribute('data-i')));
    });
    var save = $('rc-save');
    if (save) save.addEventListener('click', saveRateCheck);
    var clr = $('rc-hist-clear');
    if (clr) clr.addEventListener('click', function () { rcHistWrite([]); renderRateHistory(); });
    var why = $('rc-why');
    if (why) {
      try { why.open = localStorage.getItem('blackram_rc_why_open') === '1'; } catch (err) { /* ignore */ }
      why.addEventListener('toggle', function () {
        try { localStorage.setItem('blackram_rc_why_open', why.open ? '1' : '0'); } catch (err) { /* ignore */ }
      });
    }
    renderRateHistory();
  }

  function setTarp(on) {
    state.tarp = !!on;
    $('tarp-yes').setAttribute('aria-pressed', state.tarp ? 'true' : 'false');
    $('tarp-no').setAttribute('aria-pressed', state.tarp ? 'false' : 'true');
    renderCheck();
  }

  function clearOffer() {
    ['rate', 'loaded', 'deadhead', 'weight', 'lengthFt', 'pickup', 'delivery', 'hours'].forEach(function (id) {
      $(id).value = '';
    });
    if ($('rc-broker')) $('rc-broker').value = '';
    if (window.BlackRamVet && window.BlackRamVet.syncRC) window.BlackRamVet.syncRC();
    setTarp(false);
  }

  /* ---- dates ---- */
  function parseISO(iso) {
    var p = String(iso || '').split('-');
    return new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
  }

  function isoDate(d) {
    return d.getUTCFullYear() + '-' + (d.getUTCMonth() < 9 ? '0' : '') + (d.getUTCMonth() + 1) +
      '-' + (d.getUTCDate() < 10 ? '0' : '') + d.getUTCDate();
  }

  function addDays(iso, n) {
    var d = parseISO(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return isoDate(d);
  }

  function formatDay(iso) {
    var d = parseISO(iso);
    if (isNaN(d.getTime())) return String(iso || '');
    return MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
  }

  function monthTitle(ym) {
    var p = String(ym || '').split('-');
    var name = MONTHS[Number(p[1]) - 1] || ym;
    return name + ' ' + p[0];
  }

  function shortMonth(ym) {
    var p = String(ym || '').split('-');
    return (MON[Number(p[1]) - 1] || ym) + ' ' + String(p[0]).slice(2);
  }

  function monthEnd(ym) {
    var p = String(ym).split('-');
    return isoDate(new Date(Date.UTC(Number(p[0]), Number(p[1]), 0)));
  }

  function daysInclusive(a, b) {
    var ms = parseISO(b) - parseISO(a);
    if (!isFinite(ms) || ms < 0) return 0;
    return Math.round(ms / 86400000) + 1;
  }

  function eachDate(start, end, fn) {
    var cur = start;
    var guard = 0;
    while (cur <= end && guard < 400) {
      fn(cur);
      cur = addDays(cur, 1);
      guard += 1;
    }
  }

  function formatStamp(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso || '');
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
    });
  }

  /* Friendly date for board scans such as "2026-11-27 03:43 CT" or ISO. */
  function formatScanLabel(s) {
    if (!s) return '';
    var raw = String(s).trim();
    var zone = '';
    var zm = raw.match(/\s+(CT|ET|PT|MT|UTC|GMT)\s*$/i);
    if (zm) { zone = zm[1].toUpperCase(); raw = raw.slice(0, zm.index).trim(); }
    var pretty = formatStamp(raw);
    if (pretty && pretty !== raw && pretty.indexOf('NaN') < 0 && !/^\d{4}-\d{2}-\d{2}/.test(pretty)) {
      return pretty + (zone ? ' ' + zone : '');
    }
    var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?:\s*(CT|ET|PT|MT))?/i);
    if (m) {
      var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
      var out = d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
      var z = m[6] ? m[6].toUpperCase() : zone;
      return out + (z ? ' ' + z : '');
    }
    return String(s);
  }

  function formatStampShort(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return formatStamp(iso);
    var opts = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
    return d.toLocaleString('en-US', opts).replace(' PM', '\u00a0PM').replace(' AM', '\u00a0AM');
  }

  function weekStart(iso) {
    var d = parseISO(iso);
    var day = d.getUTCDay();
    var delta = day === 0 ? 6 : day - 1;
    d.setUTCDate(d.getUTCDate() - delta);
    return isoDate(d);
  }

  function weeksCovering(start, end) {
    var weeks = [];
    var cursor = weekStart(start);
    var last = weekStart(end);
    var guard = 0;
    while (cursor <= last && guard < 60) {
      var wEnd = addDays(cursor, 6);
      weeks.push({
        start: cursor < start ? start : cursor,
        end: wEnd > end ? end : wEnd
      });
      cursor = addDays(cursor, 7);
      guard += 1;
    }
    return weeks;
  }

  function rangeLabel(a, b) {
    if (a === b) return formatDay(a);
    var da = parseISO(a);
    var db = parseISO(b);
    if (da.getUTCMonth() === db.getUTCMonth()) {
      return MON[da.getUTCMonth()] + ' ' + da.getUTCDate() + '-' + db.getUTCDate();
    }
    return formatDay(a) + '-' + formatDay(b);
  }

  /* ---- feed math ---- */
  function sortedMonths(feed) {
    return ((feed && feed.months) || []).slice().sort(function (a, b) {
      return a.month < b.month ? -1 : 1;
    });
  }

  function latestMonth(feed) {
    var months = sortedMonths(feed);
    return months.length ? months[months.length - 1] : null;
  }

  function chipLabel(ym) {
    var p = String(ym || '').split('-');
    return (MON[Number(p[1]) - 1] || ym) + ' ' + p[0];
  }

  function loadView() {
    try {
      var saved = localStorage.getItem(PERIOD_KEY);
      if (saved) state.viewMonth = saved;
    } catch (err) { /* private mode */ }
  }

  function saveView() {
    try {
      if (state.viewMonth) localStorage.setItem(PERIOD_KEY, state.viewMonth);
    } catch (err) { /* private mode */ }
  }

  function activeMonth(feed) {
    var months = sortedMonths(feed);
    if (!months.length) return null;
    if (state.viewMonth && state.viewMonth !== ALL_TIME) {
      for (var i = 0; i < months.length; i++) {
        if (months[i].month === state.viewMonth) return months[i];
      }
    }
    return months[months.length - 1];
  }

  function viewingAll(feed) {
    return state.viewMonth === ALL_TIME && sortedMonths(feed).length > 0;
  }

  function monthSwitcher(feed) {
    var months = sortedMonths(feed);
    if (!months.length) return '';
    var current = viewingAll(feed) ? ALL_TIME : activeMonth(feed).month;
    var buttons = months.map(function (month) {
      var on = month.month === current;
      return '<button type="button" class="month-btn" data-month="' + esc(month.month) +
        '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(chipLabel(month.month)) + '</button>';
    }).join('');
    buttons += '<button type="button" class="month-btn" data-month="' + ALL_TIME +
      '" aria-pressed="' + (current === ALL_TIME ? 'true' : 'false') + '">All time</button>';
    return '<div class="chips month-switch" role="group" aria-label="Period">' + buttons + '</div>';
  }

  function bindMonthSwitch(root) {
    if (!root) return;
    root.querySelectorAll('.month-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.viewMonth = btn.getAttribute('data-month');
        saveView();
        if (state.tab === 'reports') renderReports();
        else if (state.tab === 'kpis') renderKpis();
      });
    });
  }

  function byDateDesc(a, b) {
    var da = a.date || '';
    var db = b.date || '';
    if (da === db) return 0;
    return da < db ? 1 : -1;
  }

  /* Newest first: delivery date, else pickup date, else load date. Stable on ties. */
  function loadSortDate(load) {
    if (!load) return '';
    var delivery = String(load.delivered_date || load.delivery_date || '').slice(0, 10);
    var pickup = String(load.pickup_date || '').slice(0, 10);
    var dated = String(load.date || '').slice(0, 10);
    return delivery || pickup || dated;
  }

  function byLoadNewest(a, b) {
    var da = loadSortDate(a), db = loadSortDate(b);
    if (da !== db) return da < db ? 1 : (da > db ? -1 : 0);
    var pa = String((a && (a.pickup_date || a.date)) || '').slice(0, 10);
    var pb = String((b && (b.pickup_date || b.date)) || '').slice(0, 10);
    if (pa !== pb) return pa < pb ? 1 : -1;
    var la = String((a && a.date) || '').slice(0, 10);
    var lb = String((b && b.date) || '').slice(0, 10);
    if (la !== lb) return la < lb ? 1 : -1;
    var na = String((a && (a.load_no || a.load_id || a.desc)) || '');
    var nb = String((b && (b.load_no || b.load_id || b.desc)) || '');
    if (na !== nb) return na < nb ? 1 : (na > nb ? -1 : 0);
    return 0;
  }

  function sortEntriesNewest(entries) {
    return (entries || []).map(function (e, i) { return { e: e, i: i }; }).sort(function (a, b) {
      var c = byLoadNewest(a.e.load, b.e.load);
      return c !== 0 ? c : (a.i - b.i);
    }).map(function (x) { return x.e; });
  }

  function chicagoNowParts(date) {
    var d = date || new Date();
    var fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    var parts = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
    fmt.formatToParts(d).forEach(function (part) {
      if (part.type !== 'literal') parts[part.type] = Number(part.value);
    });
    return parts;
  }

  function chicagoDayNum(parts) {
    return parts.year * 10000 + parts.month * 100 + parts.day;
  }

  function parseYmd(value) {
    if (value == null || value === '') return null;
    var text = String(value);
    var m = text.match(/(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    return {
      year: Number(m[1]),
      month: Number(m[2]),
      day: Number(m[3]),
      hour: m[4] != null ? Number(m[4]) : null,
      minute: m[5] != null ? Number(m[5]) : 0,
      second: m[6] != null ? Number(m[6]) : 0
    };
  }

  function parseClock(text) {
    if (!text) return null;
    var m = String(text).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/i);
    if (!m) return null;
    var hh = Number(m[1]);
    var mm = Number(m[2] || 0);
    var ap = (m[3] || '').replace(/\./g, '').toLowerCase();
    if (ap === 'pm' && hh < 12) hh += 12;
    if (ap === 'am' && hh === 12) hh = 0;
    if (hh > 23 || mm > 59) return null;
    return { hour: hh, minute: mm, second: 0 };
  }

  function windowEndClock(window) {
    if (!window) return null;
    var text = String(window).trim();
    var parts = text.split(/\s*(?:[-–—]|to)\s*/i);
    var end = (parts[parts.length - 1] || text).trim();
    var parsed = parseClock(end);
    if (parsed) return parsed;
    var ampm = text.match(/(a\.?m\.?|p\.?m\.?)\s*$/i);
    if (ampm && !/(a\.?m\.?|p\.?m\.?)/i.test(end)) return parseClock(end + ' ' + ampm[1]);
    return null;
  }

  function hasPayment(load, nowParts) {
    var recDates = ['received_date', 'paid_date', 'payout_date'].map(function (key) {
      return parseYmd(load && load[key]);
    }).filter(Boolean);
    var asOf = nowParts ? chicagoDayNum(nowParts) : null;
    var datedFuture = false;
    if (recDates.length && asOf != null) {
      datedFuture = recDates.every(function (rd) {
        return (rd.year * 10000 + rd.month * 100 + rd.day) > asOf;
      });
      if (!datedFuture) return true;
    }
    var rec = load && load.net_received != null && load.net_received !== '' ? Number(load.net_received) : 0;
    if (isFinite(rec) && rec > 0 && !datedFuture) return true;
    var payout = load && (load.totni_payout || load.totni_paid || load.payout);
    if (payout && payout !== true && !datedFuture) {
      if (typeof payout === 'number') return payout > 0;
      return true;
    }
    return false;
  }

  function isCancelledLoad(load) {
    return String((load && load.status) || '').trim().toLowerCase().indexOf('cancel') === 0;
  }

  function pastDelivery(load, nowParts) {
    nowParts = nowParts || chicagoNowParts();
    var nowNum = chicagoDayNum(nowParts);
    var nowClock = nowParts.hour * 3600 + nowParts.minute * 60 + nowParts.second;
    var conf = parseYmd(load && load.delivered_date);
    if (conf && nowNum >= (conf.year * 10000 + conf.month * 100 + conf.day)) return true;
    var raw = (load && (load.delivery_date || load.delivered_date || load.delivery_due)) || '';
    var parsed = parseYmd(raw);
    if (!parsed) return false;
    var dayNum = parsed.year * 10000 + parsed.month * 100 + parsed.day;
    var clock = windowEndClock((load && (load.delivery_window || load.delivery_time)) || '');
    if (!clock && parsed.hour != null) clock = { hour: parsed.hour, minute: parsed.minute, second: parsed.second };
    if (clock) {
      var cut = clock.hour * 3600 + clock.minute * 60 + (clock.second || 0);
      if (nowNum > dayNum) return true;
      if (nowNum < dayNum) return false;
      return nowClock >= cut;
    }
    // Date only: past the end of that day (start of the next day).
    var next = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + 1));
    var nextNum = next.getUTCFullYear() * 10000 + (next.getUTCMonth() + 1) * 100 + next.getUTCDate();
    return nowNum >= nextNum;
  }

  function normalizeRunStatus(raw) {
    var st = String(raw || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (st === 'cancelled' || st.indexOf('cancel') === 0) return 'cancelled';
    if (st === 'delivered') return 'delivered';
    if (st === 'picked_up' || st === 'pickedup') return 'picked_up';
    if (st === 'in_transit' || st === 'intransit') return 'in_transit';
    if (st === 'en_route_pu' || st === 'en_route' || st === 'enroute_pu' || st === 'enroute') return 'en_route_pu';
    if (st === 'waiting_pu_time' || st === 'waiting_for_pickup_time' || st === 'waiting_pickup_time') return 'waiting_pu_time';
    if (st === 'booked' || st === 'upcoming') return 'booked';
    return '';
  }

  function resolveRunStatus(load, nowParts) {
    nowParts = nowParts || chicagoNowParts();
    if (isCancelledLoad(load)) return 'cancelled';
    /* Paid or past-delivery loads stay delivered. Do not infer in-transit or
       delivered from a pickup window or a missing clock: a booked load with no
       actual pickup time shows Waiting for pickup time until a real clock time
       is saved, or Picked up / the feed already says picked up or in transit. */
    if (hasPayment(load, nowParts) || pastDelivery(load, nowParts)) return 'delivered';
    var named = normalizeRunStatus(load && load.status);
    if (named === 'picked_up' || named === 'in_transit' || named === 'en_route_pu') return named;
    return 'booked';
  }

  function resolvePayStatus(load, runStatus, nowParts) {
    runStatus = runStatus || resolveRunStatus(load, nowParts);
    if (runStatus === 'cancelled') return '';
    var rec = load && load.net_received != null && load.net_received !== '' ? Number(load.net_received) : 0;
    if (isFinite(rec) && rec > 0) {
      /* A deposit after ELD or other Totni settlement fees is still paid in full. */
      return 'paid';
    }
    if (runStatus === 'in_transit' || runStatus === 'booked' || runStatus === 'waiting_pu_time' || runStatus === 'en_route_pu' || runStatus === 'picked_up') return 'in_transit';
    return 'unpaid';
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function loadId(load) {
    if (!load) return '';
    if (load.load_id) return String(load.load_id);
    if (load.load_no) return String(load.load_no);
    return [load.date || '', load.pickup_place || '', load.drop_place || '', load.desc || '', load.lane || ''].join('|');
  }

  function readJsonKey(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (err) {
      return fallback;
    }
  }

  function writeJsonKey(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (err) { /* private mode */ }
  }

  function readDeliveredMap() {
    var map = readJsonKey(DELIVERED_KEY, {});
    return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  }

  function writeDeliveredMap(map) {
    writeJsonKey(DELIVERED_KEY, map || {});
  }

  function readDeliveredOutbox() {
    var list = readJsonKey(DELIVERED_OUTBOX_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function writeDeliveredOutbox(list) {
    writeJsonKey(DELIVERED_OUTBOX_KEY, list || []);
  }

  function localDelivery(loadOrId) {
    var id = typeof loadOrId === 'string' ? loadOrId : loadId(loadOrId);
    if (!id) return null;
    var rec = readDeliveredMap()[id];
    return rec && rec.load_id ? rec : null;
  }

  function queueDeliveredOutbox(rec) {
    var list = readDeliveredOutbox().filter(function (row) {
      return !row || String(row.load_id) !== String(rec.load_id);
    });
    list.push({
      load_id: rec.load_id,
      delivered_at: rec.delivered_at,
      note: rec.note || ''
    });
    writeDeliveredOutbox(list);
  }

  function dropDeliveredOutbox(id) {
    writeDeliveredOutbox(readDeliveredOutbox().filter(function (row) {
      return row && String(row.load_id) !== String(id);
    }));
  }

  function readDeliveredSyncMap() {
    var map = readJsonKey(DELIVERED_SYNC_KEY, {});
    return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  }

  function setDeliveredSyncState(id, status, error) {
    if (!id) return;
    var map = readDeliveredSyncMap();
    map[String(id)] = {
      status: status || 'queued',
      error: error || '',
      updated_at: new Date().toISOString()
    };
    writeJsonKey(DELIVERED_SYNC_KEY, map);
  }

  function getRelayPin() {
    try {
      var v = localStorage.getItem(RELAY_PIN_KEY);
      if (v && v.trim()) return v.trim();
      var legacy = localStorage.getItem(FRESH_PULL_CODE_KEY);
      return legacy ? legacy.trim() : '';
    } catch (err) {
      return '';
    }
  }

  function setRelayPin(pin) {
    var clean = String(pin || '').trim();
    try {
      if (clean) {
        localStorage.setItem(RELAY_PIN_KEY, clean);
        localStorage.setItem(FRESH_PULL_CODE_KEY, clean);
      } else {
        localStorage.removeItem(RELAY_PIN_KEY);
        localStorage.removeItem(FRESH_PULL_CODE_KEY);
      }
    } catch (err) { /* private mode */ }
    syncSettingsRelayUI();
    if (clean) {
      try { maybeAutoBluevineRefresh(); } catch (errAuto) { /* ignore */ }
    }
  }

  function postRelayRequest(type, payload) {
    if (type === 'fresh_pull' && pullsPaused()) {
      return Promise.resolve({ ok: false, status: 0, paused: true, error: pausedPullMessage() });
    }
    if (type === 'fresh_pull' && !state.pullConfirmOk) {
      return Promise.resolve({ ok: false, status: 0, error: 'Confirm the load pull first.' });
    }
    var pin = getRelayPin();
    if (!pin) {
      return Promise.resolve({ ok: false, status: 401, noPin: true, error: 'Enter your app PIN in Connect first.' });
    }
    var pullCtrl = type === 'fresh_pull' ? newAbort('pullReq') : null;
    return fetch(RELAY_URL + '/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pin, type: type, payload: payload }),
      signal: pullCtrl ? pullCtrl.signal : undefined
    }).then(function (resp) {
      return resp.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (resp.ok && data && data.ok) {
          return { ok: true, status: resp.status, data: data };
        }
        var msg = (data && data.error) ? data.error : ('Request failed (' + resp.status + ')');
        return { ok: false, status: resp.status, wrongPin: resp.status === 401, error: msg };
      });
    }).catch(function (err) {
      if (isAbortErr(err) || state.pullCancelled) return { ok: false, status: 0, cancelled: true, error: 'Pull paused / cancelled' };
      return { ok: false, status: 0, offline: true, error: 'Network error - check connection and try again.' };
    });
  }


  // v269: Direct Freight live search through the blackram-df worker (PIN-gated, app origin only).
  // The worker signs in to DF with Claudio's own DF login on the server, so the app only sends the PIN.
  // Direct Freight API rules: one live search per Refresh / Pull fresh loads tap, nothing cached.
  // Results live only in memory (state.dfLive): never saved to this phone, never committed,
  // dropped on the next tap, on reload, or after 30 min.
  var DF_LIVE_MAX_AGE = 30 * 60000;
  try { localStorage.removeItem('blackram_df_user_token'); } catch (e) { /* v268 leftover */ }
  function dfPost(path, body) {
    if (path === '/df/search' && pullsPaused()) {
      return Promise.resolve({ status: 0, data: { ok: false, paused: true, error: pausedPullMessage() } });
    }
    body.pin = getRelayPin();
    var dfCtrl = path === '/df/search' ? newAbort('df') : null;
    return fetch(DF_URL + path, {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: dfCtrl ? dfCtrl.signal : undefined
    }).then(function (resp) {
      return resp.text().then(function (txt) {
        var d = null;
        try { d = txt ? JSON.parse(txt) : null; } catch (e) { d = null; }
        return { status: resp.status, data: d || { ok: false, error: 'Direct Freight request failed (' + resp.status + ')' } };
      });
    }).catch(function (err) {
      if (isAbortErr(err) || state.pullCancelled) return { status: 0, data: { ok: false, cancelled: true, error: 'Pull paused / cancelled' } };
      return { status: 0, data: { ok: false, error: 'Network error - Direct Freight not reached.' } };
    });
  }
  function dfLiveRows() {
    var L = state.dfLive;
    if (!L || !L.loads) return [];
    if (Date.now() - L.at > DF_LIVE_MAX_AGE) { state.dfLive = null; return []; }
    return L.loads;
  }
  function dfRescore() {
    if (state.searches) refreshDeadheads();
    else updateDfStrip();
  }
  function dfSetStatus(kind, text) {
    state.dfLiveStatus = { kind: kind, text: text };
    updateDfStrip();
  }
  function dfLiveSearch(payload, reconnect) {
    if (pullsPaused()) {
      dfSetStatus('err', pausedPullMessage());
      return;
    }
    if (!state.pullConfirmOk) return;
    var had = !!state.dfLive;
    state.dfLive = null; // the last tap's DF loads are gone; only this new live search shows
    if (had) dfRescore();
    if (!getRelayPin()) return;
    state.dfLastPayload = payload;
    dfSetStatus('busy', 'Searching Direct Freight (live)...');
    var body = {
      origin: payload.origin,
      destination: payload.destination,
      radius_mi: payload.radius_mi,
      max_weight_lb: payload.max_weight_lb
    };
    if (payload.origin_date) body.origin_date = payload.origin_date;
    if (reconnect) body.reconnect = true;
    dfPost('/df/search', body).then(function (res) {
      var d = res.data || {};
      if (state.pullCancelled || d.cancelled) return;
      if (d.ok) {
        state.dfLive = { at: Date.now(), loads: d.loads || [], from: d.pickup_from, to: d.pickup_to, origin: d.origin, radius: d.radius_mi, total: d.total_items };
        var n = (d.loads || []).length;
        dfSetStatus('ok', 'Direct Freight live: ' + n + ' load' + (n === 1 ? '' : 's') + ' at ' + hmCt(Date.now()) + ' CT, pickup ' +
          md(d.pickup_from) + '-' + md(d.pickup_to) + '. Not saved - gone on next Refresh.');
      } else if (res.status === 401) {
        dfSetStatus('err', 'Direct Freight: wrong app PIN - fix it in Connect.');
      } else {
        dfSetStatus(d.login_failed ? 'login' : 'err', 'Direct Freight: ' + (d.error || 'search failed'));
      }
      dfRescore();
    });
    function md(iso) { var m = String(iso || '').match(/^\d{4}-(\d{2})-(\d{2})/); return m ? (Number(m[1]) + '/' + Number(m[2])) : ''; }
  }
  function dfLiveStripHtml() {
    if (!getRelayPin()) return '';
    var st = state.dfLiveStatus;
    var kind = st ? st.kind : 'idle';
    if (!st || kind === 'idle') return '';
    var text = st.text;
    var showRetry = (kind === 'login' || kind === 'err') && state.dfLastPayload;
    return '<div class="df-live df-' + esc(kind) + '" id="df-live-strip" aria-live="polite">' +
      '<div class="df-live-row"><span class="df-tag">DF</span>' +
      (kind === 'busy' ? '<span class="pl-spin" aria-hidden="true"></span>' : '') +
      '<span class="df-live-text">' + esc(text) + '</span>' +
      (showRetry ? '<button type="button" class="df-live-btn" id="df-reconnect">Reconnect</button>' : '') +
      '</div></div>';
  }
  function updateDfStrip() {
    var el = $('df-live-strip');
    if (!el) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = dfLiveStripHtml();
    if (wrap.firstChild) el.replaceWith(wrap.firstChild); else el.remove();
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#df-reconnect') : null;
    if (!t || !state.dfLastPayload) return;
    if (pullsPaused()) { refusePausedPull(); return; }
    openPullConfirm({ kind: 'df' });
  });

  function flushDeliveredOutbox() {
    var list = readDeliveredOutbox();
    if (!list.length || state.outboxFlushing) return Promise.resolve();
    if (!getRelayPin()) return Promise.resolve();
    state.outboxFlushing = true;
    var idx = 0;
    function step() {
      var current = readDeliveredOutbox();
      if (idx >= current.length) {
        state.outboxFlushing = false;
        if (state.tab === 'reports') renderReports();
        return Promise.resolve();
      }
      var item = current[idx];
      if (!item || !item.load_id) {
        idx += 1;
        return step();
      }
      var payload = {
        load_id: String(item.load_id),
        delivered_at: String(item.delivered_at || ''),
        note: String(item.note || '')
      };
      return postRelayRequest('delivered', payload).then(function (res) {
        if (res.ok) {
          dropDeliveredOutbox(item.load_id);
          setDeliveredSyncState(item.load_id, 'sent', '');
          return step();
        }
        setDeliveredSyncState(item.load_id, res.wrongPin ? 'error' : 'queued', res.error || '');
        state.outboxFlushing = false;
        if (state.tab === 'reports') renderReports();
        return Promise.resolve();
      });
    }
    return step();
  }

  function syncSettingsRelayUI() {
    var hasPin = !!getRelayPin();
    var inp = $('settings-relay-pin');
    var clearBtn = $('settings-relay-clear');
    var st = $('settings-relay-status');
    if (inp && hasPin && !inp.value) inp.placeholder = 'PIN saved on this phone';
    if (inp && !hasPin) inp.placeholder = 'Enter app PIN';
    if (clearBtn) clearBtn.hidden = !hasPin;
    if (st) {
      st.textContent = hasPin ? 'Connected - PIN saved on this phone.' : 'Not connected yet.';
      st.className = 'relay-connect-status' + (hasPin ? ' ok' : '');
    }
  }

  function chicagoDateTimeLocal(parts) {
    parts = parts || chicagoNowParts();
    return parts.year + '-' + pad2(parts.month) + '-' + pad2(parts.day) + 'T' +
      pad2(parts.hour) + ':' + pad2(parts.minute);
  }

  function chicagoStampFromLocalInput(value) {
    var m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return chicagoStampFromLocalInput(chicagoDateTimeLocal());
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    var h = Number(m[4]);
    var mi = Number(m[5]);
    var offs = ['-06:00', '-05:00'];
    var i;
    for (i = 0; i < offs.length; i++) {
      var iso = m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00' + offs[i];
      var p = chicagoNowParts(new Date(iso));
      if (p.year === y && p.month === mo && p.day === d && p.hour === h && p.minute === mi) return iso;
    }
    return m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00-06:00';
  }

  function formatDeliveredAt(iso) {
    var p = parseYmd(iso);
    if (!p) return String(iso || '');
    var mon = MON[p.month - 1] || p.month;
    if (p.hour == null) return mon + ' ' + p.day;
    var h = p.hour;
    var ap = 'AM';
    if (h === 0) h = 12;
    else if (h === 12) ap = 'PM';
    else if (h > 12) { h -= 12; ap = 'PM'; }
    return mon + ' ' + p.day + ', ' + h + ':' + pad2(p.minute) + ' ' + ap + ' CT';
  }

  var LOAD_STATUS_KEY = 'blackram_load_status_v1';
  var LOAD_CLOCK_KEY = 'blackram_load_clock_v1';
  var LOAD_STATUS_STEPS = ['booked', 'waiting_pu_time', 'en_route_pu', 'picked_up', 'delivered'];
  var LOAD_STATUS_LABELS = {
    booked: 'Booked',
    waiting_pu_time: 'Waiting for pickup time',
    en_route_pu: 'En route to PU',
    picked_up: 'Picked up',
    in_transit: 'In transit',
    delivered: 'Delivered',
    cancelled: 'Cancelled'
  };

  function isLiveRunStatus(status) {
    return status === 'booked' || status === 'waiting_pu_time' || status === 'en_route_pu' || status === 'picked_up' || status === 'in_transit';
  }

  function readLoadStatusMap() {
    var map = readJsonKey(LOAD_STATUS_KEY, {});
    return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  }

  function writeLoadStatusMap(map) {
    writeJsonKey(LOAD_STATUS_KEY, map || {});
  }

  function localLoadStatus(loadOrId) {
    var id = typeof loadOrId === 'string' ? loadOrId : loadId(loadOrId);
    if (!id) return null;
    var rec = readLoadStatusMap()[id];
    return rec && rec.status ? rec : null;
  }

  function statusStepIndex(status) {
    if (status === 'in_transit') status = 'picked_up';
    var i = LOAD_STATUS_STEPS.indexOf(status);
    return i < 0 ? 0 : i;
  }

  function nowChicagoStamp() {
    return chicagoStampFromLocalInput(chicagoDateTimeLocal());
  }

  function notifyLoadStatusChanged() {
    if (state.tab === 'reports') renderReports();
    else if (state.tab === 'kpis') renderKpis();
    try { document.dispatchEvent(new CustomEvent('blackram:data', { detail: { kind: 'load-status' } })); } catch (err) { /* old browser */ }
    try { document.dispatchEvent(new CustomEvent('blackram:truckloc', { detail: { kind: 'load-status' } })); } catch (err) { /* old browser */ }
    if (window.BlackRamToday && typeof window.BlackRamToday.render === 'function') {
      try { window.BlackRamToday.render(); } catch (err) { /* ignore */ }
    }
  }

  function writeLoadStatusRecord(id, status, at, opts) {
    opts = opts || {};
    var map = readLoadStatusMap();
    var prev = map[String(id)] || { load_id: String(id), history: [] };
    var hist = Array.isArray(prev.history) ? prev.history.slice() : [];
    hist.push({ status: status, at: at });
    map[String(id)] = {
      load_id: String(id),
      status: status,
      at: at,
      note: String(opts.note || prev.note || ''),
      history: hist
    };
    writeLoadStatusMap(map);
    return map[String(id)];
  }

  function clearLoadStatusRecord(id) {
    var map = readLoadStatusMap();
    delete map[String(id)];
    writeLoadStatusMap(map);
  }

  function readLoadClockMap() {
    var map = readJsonKey(LOAD_CLOCK_KEY, {});
    return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  }

  function writeLoadClockMap(map) {
    writeJsonKey(LOAD_CLOCK_KEY, map || {});
  }

  function localLoadClock(loadOrId) {
    var id = typeof loadOrId === 'string' ? loadOrId : loadId(loadOrId);
    if (!id) return null;
    var rec = readLoadClockMap()[id];
    return rec && typeof rec === 'object' ? rec : null;
  }

  /* A rate-con window (8:00 AM-3:00 PM) is not an actual pickup clock time. */
  function feedPickupStamp(load) {
    if (!load) return '';
    var raw = load.picked_up_at || load.pickup_at || '';
    if (!raw || /[-–—]|to\b/i.test(String(raw))) return '';
    var p = parseYmd(raw);
    if (!p || p.hour == null) return '';
    return String(raw);
  }

  function actualPickupAt(load) {
    var clock = localLoadClock(load);
    if (clock && clock.picked_up_at) return clock.picked_up_at;
    return feedPickupStamp(load);
  }

  function actualDropoffAt(load) {
    var clock = localLoadClock(load);
    if (clock && clock.dropped_off_at) return clock.dropped_off_at;
    var local = localDelivery(load);
    if (local && local.delivered_at) return local.delivered_at;
    return '';
  }

  function hasActualPickupClock(load) {
    return !!actualPickupAt(load);
  }

  function localInputFromStamp(iso) {
    var p = parseYmd(iso);
    if (!p || p.hour == null) return '';
    return p.year + '-' + pad2(p.month) + '-' + pad2(p.day) + 'T' + pad2(p.hour) + ':' + pad2(p.minute);
  }

  function stampOrBlank(value) {
    var m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return '';
    return chicagoStampFromLocalInput(value);
  }

  function saveLoadClock(id, pickedLocal, droppedLocal) {
    if (!id) return false;
    var load = findFeedLoad(id);
    if (!load || isCancelledLoad(load)) return false;
    var picked = stampOrBlank(pickedLocal);
    var dropped = stampOrBlank(droppedLocal);
    var map = readLoadClockMap();
    if (!picked && !dropped) delete map[String(id)];
    else {
      map[String(id)] = {
        load_id: String(id),
        picked_up_at: picked,
        dropped_off_at: dropped
      };
    }
    writeLoadClockMap(map);
    notifyLoadStatusChanged();
    return true;
  }

  function setLoadStatus(id, status, at, opts) {
    opts = opts || {};
    if (!id) return false;
    var load = findFeedLoad(id);
    if (!load || isCancelledLoad(load)) return false;
    var resolved = withResolvedStatus(load);
    if (resolved.status === 'delivered' && !localDelivery(load) && status !== 'delivered') return false;
    var stamp = at || nowChicagoStamp();
    if (status === 'delivered') {
      writeLoadStatusRecord(id, 'delivered', stamp, opts);
      return markLoadDelivered(id, stamp, opts.note || '');
    }
    if (status !== 'en_route_pu' && status !== 'picked_up' && status !== 'waiting_pu_time') return false;
    if (localDelivery(id)) undoLocalDelivery(id, { silent: true });
    writeLoadStatusRecord(id, status, stamp, opts);
    state.deliverUndoId = String(id);
    state.deliverUndoUntil = Date.now() + 10000;
    refreshDeliverUndoToast();
    notifyLoadStatusChanged();
    return true;
  }

  function undoLoadStatus(id) {
    if (!id) return;
    var sid = String(id);
    if (localDelivery(sid)) {
      var map = readLoadStatusMap();
      var rec = map[sid];
      var hist = rec && Array.isArray(rec.history) ? rec.history.slice() : [];
      while (hist.length && hist[hist.length - 1].status === 'delivered') hist.pop();
      undoLocalDelivery(sid, { silent: true });
      if (hist.length) {
        var last = hist[hist.length - 1];
        map = readLoadStatusMap();
        map[sid] = { load_id: sid, status: last.status, at: last.at, note: (rec && rec.note) || '', history: hist };
        writeLoadStatusMap(map);
      } else {
        clearLoadStatusRecord(sid);
      }
      notifyLoadStatusChanged();
      refreshDeliverUndoToast();
      return;
    }
    var map2 = readLoadStatusMap();
    var rec2 = map2[sid];
    if (!rec2) return;
    var hist2 = Array.isArray(rec2.history) ? rec2.history.slice() : [];
    hist2.pop();
    if (!hist2.length) {
      clearLoadStatusRecord(sid);
    } else {
      var prev = hist2[hist2.length - 1];
      map2[sid] = { load_id: sid, status: prev.status, at: prev.at, note: rec2.note || '', history: hist2 };
      writeLoadStatusMap(map2);
    }
    if (state.deliverUndoId === sid) {
      state.deliverUndoId = '';
      state.deliverUndoUntil = 0;
    }
    notifyLoadStatusChanged();
    refreshDeliverUndoToast();
  }

  function loadStatusProgressHtml(status, opts) {
    opts = opts || {};
    var advance = opts.advance || {};
    var id = opts.id || '';
    var cur = statusStepIndex(status);
    var nextKey = '';
    LOAD_STATUS_STEPS.forEach(function (key, i) {
      if (!nextKey && i > cur && advance[key]) nextKey = key;
    });
    var bits = LOAD_STATUS_STEPS.map(function (key, i) {
      var classes = [];
      if (i < cur) classes.push('done');
      else if (i === cur) classes.push('cur');
      var how = advance[key];
      var isGo = !!(how && i > cur);
      if (isGo) classes.push(key === nextKey ? 'go' : 'go-later');
      var clsAttr = classes.length ? ' class="' + classes.join(' ') + '"' : '';
      var label = esc(LOAD_STATUS_LABELS[key] || key);
      if (isGo && how === 'sheet') {
        return '<button type="button"' + clsAttr + ' role="listitem" data-td-deliver="' + esc(id) + '">' + label + '</button>';
      }
      if (isGo) {
        return '<button type="button"' + clsAttr + ' role="listitem" data-load-status="' + esc(key) + '" data-load-id="' + esc(id) + '">' + label + '</button>';
      }
      return '<span' + clsAttr + ' role="listitem"' + (i === cur ? ' aria-current="step"' : '') + '>' + label + '</span>';
    }).join('');
    return '<div class="load-progress" role="list" aria-label="Load progress: ' + esc(LOAD_STATUS_LABELS[status] || status) + '">' + bits + '</div>';
  }

  function loadStatusMetaText(load, currentStatus) {
    var rec = localLoadStatus(load);
    var local = localDelivery(load);
    var bits = [];
    if (local && local.delivered_at) bits.push('Delivered ' + formatDeliveredAt(local.delivered_at));
    else if (rec && rec.at && rec.status && rec.status !== 'booked' && rec.status !== 'waiting_pu_time') {
      var when = formatDeliveredAt(rec.at);
      if (currentStatus && rec.status === currentStatus) bits.push(when);
      else bits.push((LOAD_STATUS_LABELS[rec.status] || rec.status) + ' ' + when);
    }
    var clock = localLoadClock(load);
    if (clock && clock.picked_up_at) bits.push('Picked up ' + formatDeliveredAt(clock.picked_up_at));
    if (clock && clock.dropped_off_at) {
      var sameDrop = local && local.delivered_at && String(local.delivered_at).slice(0, 16) === String(clock.dropped_off_at).slice(0, 16);
      if (!sameDrop) bits.push('Dropped off ' + formatDeliveredAt(clock.dropped_off_at));
    }
    return bits.join(' | ');
  }

  function loadStatusButtonsHtml(load, opts) {
    opts = opts || {};
    var variant = opts.variant || 'card';
    var resolved = withResolvedStatus(load);
    var id = loadId(load);
    if (!id || isCancelledLoad(load) || resolved.status === 'cancelled') return '';
    var local = localDelivery(load);
    var rec = localLoadStatus(load);
    var st = resolved.status;
    var autoDelivered = st === 'delivered' && !local && !(rec && rec.status === 'delivered');
    var advance = {};
    if (variant === 'today' && isLiveRunStatus(st)) {
      if (st === 'booked' || st === 'waiting_pu_time') {
        advance.en_route_pu = 'status';
        advance.picked_up = 'status';
      } else if (st === 'en_route_pu') {
        advance.picked_up = 'status';
      } else if ((st === 'picked_up' || st === 'in_transit') && canMarkDelivered(load)) {
        advance.delivered = 'sheet';
      }
    }
    if (autoDelivered) {
      return loadStatusProgressHtml(st);
    }
    /* Today: the step track is the status control. Extra buttons are the clock and one Undo. */
    var goldCls = variant === 'today' ? 'td-btn act act-next' : 'btn primary load-status-btn btn-glow';
    var purpleCls = variant === 'today' ? 'td-btn act act-clock' : 'btn load-status-btn load-status-btn-accent btn-glow';
    var undoCls = variant === 'today' ? 'td-btn act' : 'btn load-status-btn';
    var delCls = variant === 'today' ? 'td-btn act act-next' : 'btn primary mark-delivered-btn btn-glow';
    var quietCls = variant === 'today' ? 'td-btn act' : undoCls;
    var track = loadStatusProgressHtml(st, { id: id, advance: advance });
    var noteHtml = '';
    var syncHtml = '';
    var metaHtml = '';
    var meta = loadStatusMetaText(load, st);
    if (meta) metaHtml = '<p class="load-status-meta' + (local ? ' delivered-meta' : '') + '">' + esc(meta) + '</p>';
    var btns = '';
    var clockBtn = '<button type="button" class="' + purpleCls + '" data-load-clock="' + esc(id) + '">Pickup and dropoff times</button>';
    var waitingBtn = '<button type="button" class="' + quietCls + '" data-load-status="waiting_pu_time" data-load-id="' + esc(id) + '">Waiting for pickup time</button>';
    if (st === 'delivered' && (local || (rec && rec.status === 'delivered'))) {
      var inOutbox = readDeliveredOutbox().some(function (r) { return r && String(r.load_id) === String(id); });
      var syncInfo = readDeliveredSyncMap()[String(id)] || null;
      var syncText = 'Queued on this phone - will send to Grok Bot';
      var syncCls = '';
      if (!inOutbox && syncInfo && syncInfo.status === 'sent') {
        syncText = 'Sent to Grok Bot';
        syncCls = ' ok';
      } else if (syncInfo && syncInfo.status === 'error') {
        syncText = 'Sync paused: ' + syncInfo.error;
        syncCls = ' err';
      } else if (!getRelayPin()) {
        syncText = 'Saved on this phone - enter PIN in Connect to send to Grok Bot';
      }
      syncHtml = '<p class="deliver-sync-note' + syncCls + '">' + esc(syncText) + '</p>';
      btns += clockBtn;
      btns += '<button type="button" class="' + undoCls + ' undo-delivered-btn" data-load-id="' + esc(id) + '">Undo</button>';
    } else if (isLiveRunStatus(st)) {
      btns += clockBtn;
      if (variant !== 'today') {
        if (st === 'booked' || st === 'waiting_pu_time') {
          btns += '<button type="button" class="' + goldCls + '" data-load-status="en_route_pu" data-load-id="' + esc(id) + '">On the way to pick up</button>';
          btns += '<button type="button" class="' + quietCls + '" data-load-status="picked_up" data-load-id="' + esc(id) + '">Picked up</button>';
        } else if (st === 'en_route_pu') {
          if (!hasActualPickupClock(load)) btns += waitingBtn;
          btns += '<button type="button" class="' + goldCls + '" data-load-status="picked_up" data-load-id="' + esc(id) + '">Picked up</button>';
        } else if (st === 'in_transit') {
          // Older in-transit = already picked up. Offer Delivered as the next step.
          btns += '<button type="button" class="' + goldCls + ' mark-delivered-btn" data-load-id="' + esc(id) + '">Delivered</button>';
        } else if (st === 'picked_up' && !hasActualPickupClock(load)) {
          btns += waitingBtn;
        }
        var showDelivered = canMarkDelivered(load);
        if (showDelivered && st !== 'in_transit') {
          btns += '<button type="button" class="' + delCls + ' mark-delivered-btn" data-load-id="' + esc(id) + '">Delivered</button>';
        }
      }
      if (rec || local) {
        var undoAttr = variant === 'today' ? 'data-td-status-undo="' + esc(id) + '"' : 'data-load-id="' + esc(id) + '"';
        btns += '<button type="button" class="' + undoCls + ' undo-delivered-btn" ' + undoAttr + '>Undo</button>';
      }
      if (st !== 'delivered') {
        noteHtml = variant === 'today'
          ? '<p class="deliver-sync-note">Times and status save on this phone.</p>'
          : '<p class="deliver-sync-note">On-the-way, picked-up, and pickup times are saved on this phone. Delivered still syncs to Grok Bot when a PIN is saved in Connect.</p>';
      }
    }
    if (variant === 'today' && opts.extraToday) btns += opts.extraToday;
    var actions = btns ? '<div class="' + (variant === 'today' ? 'td-status-btns' : 'load-status-btns') + '">' + btns + '</div>' : '';
    var notes = (noteHtml || '') + syncHtml;
    if (!actions && !notes) return track + metaHtml;
    /* Today: the track is the status. Clock and one Undo sit under it. */
    if (variant === 'today') return track + metaHtml + actions + notes;
    return track + metaHtml + actions + notes;
  }


  function canMarkDelivered(load) {
    if (!load || isCancelledLoad(load)) return false;
    if (localDelivery(load)) return false;
    var status = withResolvedStatus(load).status;
    return isLiveRunStatus(status);
  }

  function findFeedLoad(id) {
    var months = (state.feed && state.feed.months) || [];
    var i, j, loads;
    for (i = 0; i < months.length; i++) {
      loads = months[i].loads || [];
      for (j = 0; j < loads.length; j++) {
        if (loadId(loads[j]) === String(id)) return loads[j];
      }
    }
    return null;
  }

  function withResolvedStatus(load) {
    var nowParts = chicagoNowParts();
    var rec = localDelivery(load);
    var stRec = localLoadStatus(load);
    var src = load || {};
    var run = resolveRunStatus(src, nowParts);
    if (!isCancelledLoad(src)) {
      if (rec || (stRec && stRec.status === 'delivered')) run = 'delivered';
      else if (stRec && (stRec.status === 'en_route_pu' || stRec.status === 'picked_up') && run !== 'delivered') {
        run = stRec.status;
      } else if ((run === 'booked' || (stRec && stRec.status === 'waiting_pu_time')) && !hasActualPickupClock(src)) {
        run = 'waiting_pu_time';
      }
      /* A saved pickup clock is a real pickup. Leave it on booked and the
         Today pill still says AWAITING PICKUP while the card says Picked up. */
      if (run !== 'delivered' && run !== 'cancelled' && hasActualPickupClock(src) &&
          (run === 'booked' || run === 'waiting_pu_time' || run === 'en_route_pu')) {
        run = 'picked_up';
      }
    }
    var pay = resolvePayStatus(src, run, nowParts);
    var out = {};
    Object.keys(src).forEach(function (key) { out[key] = src[key]; });
    if (rec && !isCancelledLoad(src)) {
      out._local_delivery = rec;
      if (rec.delivered_at) out.delivered_at = rec.delivered_at;
      var day = rec.delivered_at ? String(rec.delivered_at).slice(0, 10) : '';
      if (day) out.delivered_date = day;
    }
    if (stRec && !isCancelledLoad(src)) out._local_status = stRec;
    out.status = run;
    out.pay_status = pay;
    return out;
  }

  function paySummary(loads) {
    var receivedC = 0;
    var owedC = 0;
    var owedEst = false;
    var counts = { paid: 0, paid_short: 0, unpaid: 0, in_transit: 0, delivered: 0, booked: 0 };
    loads.forEach(function (load) {
      load = withResolvedStatus(load);
      if (counts[load.pay_status] != null) counts[load.pay_status] += 1;
      if (load.status === 'waiting_pu_time') counts.booked += 1;
      else if (counts[load.status] != null) counts[load.status] += 1;
      var hasDue = load.net_due != null && load.net_due !== '' && isFinite(Number(load.net_due));
      var hasGot = load.net_received != null && load.net_received !== '' && isFinite(Number(load.net_received));
      if (!hasDue) return;
      var due = Number(load.net_due);
      var got = hasGot ? Number(load.net_received) : 0;
      receivedC += cents(got);
      if (due - got > 0.004 && load.pay_status !== 'paid' && load.pay_status !== 'paid_short') {
        owedC += cents(due - got);
        if (load.net_due_est) owedEst = true;
      }
    });
    var bits = [];
    if (counts.unpaid) bits.push(counts.unpaid + ' unpaid');
    if (counts.in_transit) bits.push(counts.in_transit + ' in transit');
    if (counts.booked) bits.push(counts.booked + ' booked');
    if (counts.paid || counts.paid_short) bits.push((counts.paid + counts.paid_short) + ' paid');
    return {
      received: receivedC / 100,
      owed: owedC / 100,
      owedEst: owedEst,
      detail: bits.join(' | ') || 'No pay status on these loads'
    };
  }

  function allTimeFigures(months) {
    var grossC = 0;
    var feeC = 0;
    var fuelC = 0;
    var otherC = 0;
    var loaded = 0;
    var dead = 0;
    var deadKnown = true;
    var sawLoads = false;
    var byCatC = {};
    var pcts = {};
    var entries = [];
    var expenses = [];
    var cancelled = [];
    var notes = [];
    months.forEach(function (month) {
      var fig = monthFigures(month);
      grossC += cents(fig.gross);
      feeC += cents(fig.fees);
      fuelC += cents(fig.fuel);
      otherC += cents(fig.other);
      loaded += fig.loadedMi;
      pcts[String(fig.feePct)] = true;
      if ((month.loads || []).length) {
        sawLoads = true;
        if (fig.deadMi == null) deadKnown = false;
        else dead += fig.deadMi;
      }
      (month.loads || []).forEach(function (load) {
        entries.push({ load: load, pct: fig.feePct });
      });
      (month.expenses || []).forEach(function (row) {
        expenses.push(row);
        var cat = catKey(row.category || 'other');
        var amount = isFinite(Number(row.amount)) ? Number(row.amount) : 0;
        byCatC[cat] = (byCatC[cat] || 0) + cents(amount);
      });
      (month.cancelled || []).forEach(function (row) { cancelled.push(row); });
      (month.day_notes || []).forEach(function (row) { notes.push(row); });
    });
    if (!sawLoads) deadKnown = false;
    entries.sort(function (a, b) { return byLoadNewest(a.load, b.load); });
    expenses.sort(byDateDesc);
    cancelled.sort(byDateDesc);
    notes.sort(byDateDesc);
    var byCat = {};
    Object.keys(byCatC).forEach(function (cat) { byCat[cat] = byCatC[cat] / 100; });
    var gross = grossC / 100;
    var loads = entries.map(function (entry) { return entry.load; });
    var pctKeys = Object.keys(pcts);
    var start = months[0].month + '-01';
    var last = months[months.length - 1];
    var end = last.as_of && String(last.as_of).slice(0, 7) === last.month ? last.as_of : monthEnd(last.month);
    return {
      gross: gross,
      fees: feeC / 100,
      fuel: fuelC / 100,
      other: otherC / 100,
      net: (grossC - feeC - fuelC - otherC) / 100,
      loadedMi: loaded,
      deadMi: deadKnown ? dead : null,
      perLoaded: loaded > 0 ? gross / loaded : null,
      feePct: pctKeys.length === 1 ? Number(pctKeys[0]) : null,
      byCat: byCat,
      entries: entries,
      expenses: expenses,
      cancelled: cancelled,
      notes: notes,
      pay: paySummary(loads),
      start: start,
      end: end,
      months: months.length
    };
  }

  function monthFigures(month) {
    var loads = month.loads || [];
    var expenses = month.expenses || [];
    var pct = isFinite(Number(month.fee_pct)) ? Number(month.fee_pct) : 13;
    var grossC = 0;
    var feeC = 0;
    var loaded = 0;
    var dead = 0;
    var deadKnown = loads.length > 0;
    loads.forEach(function (load) {
      var gross = isFinite(Number(load.gross)) ? Number(load.gross) : 0;
      grossC += cents(gross);
      feeC += cents(roundMoney(gross * pct / 100));
      loaded += isFinite(Number(load.loaded_mi)) ? Number(load.loaded_mi) : 0;
      var em = ledgerEmpty(load).mi;
      if (em != null) dead += em;
      else deadKnown = false;
    });
    var fuelC = 0;
    var otherC = 0;
    var byCat = {};
    expenses.forEach(function (row) {
      var amount = isFinite(Number(row.amount)) ? Number(row.amount) : 0;
      var cat = catKey(row.category || 'other');
      byCat[cat] = (byCat[cat] || 0) + amount;
      if (cat === 'fuel') fuelC += cents(amount);
      else otherC += cents(amount);
    });
    var gross = grossC / 100;
    var fees = feeC / 100;
    var fuel = fuelC / 100;
    var other = otherC / 100;
    var net = (grossC - feeC - fuelC - otherC) / 100;
    return {
      gross: gross,
      fees: fees,
      fuel: fuel,
      other: other,
      net: net,
      loadedMi: loaded,
      deadMi: deadKnown ? dead : null,
      perLoaded: loaded > 0 ? gross / loaded : null,
      feePct: pct,
      byCat: byCat,
      loads: loads
    };
  }

  function loadFee(load, pct) {
    var gross = isFinite(Number(load.gross)) ? Number(load.gross) : 0;
    return roundMoney(gross * pct / 100);
  }

  function recallFeed() {
    try {
      var raw = localStorage.getItem(FEED_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function rememberFeed(feed) {
    var savedAt = new Date().toISOString();
    try {
      localStorage.setItem(FEED_CACHE_KEY, JSON.stringify({ savedAt: savedAt, feed: feed }));
    } catch (err) { /* ignore */ }
    return savedAt;
  }

  function bookedAverages(feed) {
    if (!feed || !feed.months) return null;
    var count = 0;
    var totNet = 0;
    var totDays = 0;
    var totHours = 0;
    var totMiles = 0;
    feed.months.forEach(function (m) {
      var pct = isFinite(Number(m.fee_pct)) ? Number(m.fee_pct) : 13;
      (m.loads || []).forEach(function (load) {
        if (String(load.status || '').toLowerCase() === 'cancelled') return;
        var scored = scoreLedgerLoad(load, pct);
        if (scored.netVal == null || !isFinite(scored.netVal)) return;
        count += 1;
        totNet += scored.netVal;
        if (scored.days > 0) totDays += scored.days;
        if (scored.hours > 0) totHours += scored.hours;
        if (scored.allMi > 0) totMiles += scored.allMi;
      });
    });
    if (!count) return null;
    return {
      count: count,
      avgNetEst: totNet / count,
      avgNetPerDay: totDays > 0 ? totNet / totDays : null,
      avgPerHour: totHours > 0 ? totNet / totHours : null,
      avgNetPerMile: totMiles > 0 ? totNet / totMiles : null
    };
  }

  function renderAvgBanner(avgs) {
    if (!avgs || !avgs.count) return '';
    return '<section class="avg-banner" aria-label="Historical booked load averages">' +
      '<div class="avg-banner-head">Your ' + avgs.count + '-load avg (booked &amp; delivered)</div>' +
      '<div class="avg-banner-grid">' +
        '<div class="avg-cell"><span>Avg Net / day</span><b>' + (avgs.avgNetPerDay != null ? esc(searchMoney(avgs.avgNetPerDay)) + '/d' : 'n/a') + '</b></div>' +
        '<div class="avg-cell"><span>Avg $/hr EST</span><b>' + (avgs.avgPerHour != null ? esc(searchMoney(avgs.avgPerHour)) + '/hr' : 'n/a') + '</b></div>' +
        '<div class="avg-cell"><span>Avg Net $/mi</span><b>' + (avgs.avgNetPerMile != null ? esc(rateMoney(avgs.avgNetPerMile, 2)) + '/mi' : 'n/a') + '</b></div>' +
      '</div>' +
      '</section>';
  }

  /* v276: with the app PIN saved, load the per-load cost model early so every screen uses the waterfall net.
     When the PIN payload and diesel model land, loadcosts.js fires blackram:fin and the net screens redraw. */
  function wantLoadCosts() {
    var pin = '';
    try { pin = (localStorage.getItem(RELAY_PIN_KEY) || '').trim(); } catch (errPin) { pin = ''; }
    if (!pin || window.BlackRamLoadCosts || !window.BlackRamLoadScript) return;
    window.BlackRamLoadScript('loadcosts.js?v=' + String(APP_VERSION).replace(/^v/, ''));
  }
  var finTimer = null;
  document.addEventListener('blackram:fin', function () {
    if (finTimer) clearTimeout(finTimer);
    finTimer = setTimeout(function () {
      finTimer = null;
      if (!state.feed) return;
      state.historyAvgs = bookedAverages(state.feed);
      if (state.tab === 'reports') renderReports();
      if (state.tab === 'kpis') renderKpis();
      if (state.tab === 'searches' && state.searches) renderSearches();
    }, 120);
  });

  function applyFeed(feed, meta) {
    state.feed = feed;
    wantLoadCosts();
    state.offline = !!meta.offline;
    state.savedAt = meta.savedAt || null;
    state.error = '';
    state.historyAvgs = bookedAverages(feed);
    if (state.tab === 'reports') renderReports();
    if (state.tab === 'kpis') renderKpis();
    if (state.tab === 'targets' && window.BlackRamTargets) window.BlackRamTargets.render();
    if (state.tab === 'searches' && state.searches) renderSearches();
    if (window.BlackRamStops && BlackRamStops.onFeed) BlackRamStops.onFeed(feed);
  }

  function cancelFeedRefresh() {
    abortOp('feed');
    state.feedCancel = true;
    state.inflight = null;
    var status = $('feed-status-text');
    if (status) status.textContent = 'Cancelled';
    var btn = $('refresh-btn');
    if (btn) {
      btn.classList.remove('br-busy');
      btn.removeAttribute('aria-busy');
      btn.setAttribute('aria-label', 'Refresh');
      btn.removeAttribute('title');
    }
    if (window.BlackRamPullBar && BlackRamPullBar.toast) BlackRamPullBar.toast('Cancelled', '', null, 2400);
  }
  function refreshFeed() {
    if (state.inflight) return state.inflight;
    state.feedCancel = false;
    var status = $('feed-status-text');
    if (status) status.textContent = 'Updating...';
    var btn = $('refresh-btn');
    if (btn) {
      btn.setAttribute('aria-busy', 'true');
      btn.setAttribute('aria-label', 'Tap again to cancel');
      btn.setAttribute('title', 'Tap again to cancel');
    }
    state.inflight = fetchTimed('data/feed.json', { cache: 'no-cache', abortKey: 'feed' }, 15000).then(function (res) {
      if (!res.ok) throw new Error('Feed responded ' + res.status);
      var fromCache = res.headers.get('X-Feed-Cache') === '1';
      return res.json().then(function (feed) {
        return { feed: feed, fromCache: fromCache };
      });
    }).then(function (pack) {
      if (!pack.feed || !pack.feed.months) throw new Error('Feed has no months');
      if (pack.fromCache) {
        var prev = recallFeed();
        applyFeed(pack.feed, { offline: true, savedAt: prev && prev.savedAt });
      } else {
        applyFeed(pack.feed, { offline: false, savedAt: rememberFeed(pack.feed) });
      }
    }).catch(function (err) {
      if (state.feedCancel || isAbortErr(err)) return;
      var cached = recallFeed();
      if (cached && cached.feed) {
        applyFeed(cached.feed, { offline: true, savedAt: cached.savedAt });
        return;
      }
      state.error = 'Could not load the month. Check the connection and pull to refresh.';
      state.feed = null;
      if (state.tab === 'reports') renderReports();
      if (state.tab === 'kpis') renderKpis();
    if (state.tab === 'targets' && window.BlackRamTargets) window.BlackRamTargets.render();
    }).then(function () {
      if (state.feedCancel) return;
      state.inflight = null;
      var b = $('refresh-btn');
      if (b) {
        b.removeAttribute('aria-busy');
        b.setAttribute('aria-label', 'Refresh');
        b.removeAttribute('title');
      }
      try { document.dispatchEvent(new CustomEvent('blackram:data', { detail: { kind: 'feed' } })); } catch (err) { /* old browser */ }
    });
    return state.inflight;
  }

  function statusLine(feed) {
    var when = feed && feed.generated_at ? formatStamp(feed.generated_at) : (state.savedAt ? formatStamp(state.savedAt) : '');
    var text = when ? 'Updated ' + formatStampShort(feed && feed.generated_at ? feed.generated_at : state.savedAt) : 'Last updated -';
    var gen = feed && feed.generated_at ? new Date(feed.generated_at).getTime() : 0;
    if (gen && isFinite(gen)) {
      var hrs = (Date.now() - gen) / 3600000;
      if (hrs >= 24) text += ' | ' + Math.floor(hrs / 24) + ' d old, tap Refresh';
    }
    if (state.offline) text += ' / offline copy';
    return text;
  }

  var CAT_ACRONYMS = { def: 'DEF', ai: 'AI', eld: 'ELD', ifta: 'IFTA', dot: 'DOT', llc: 'LLC' };
  var CAT_LABELS = {
    fuel: 'Fuel',
    def: 'DEF',
    equipment: 'Equipment',
    scale: 'Scale',
    insurance: 'Insurance',
    maintenance: 'Maintenance',
    'safety equipment': 'Safety',
    parking: 'Parking',
    meals: 'Meals',
    'business meals (50% deductible)': 'Business Meals (50%)',
    'business meals (50%)': 'Business Meals (50%)',
    'legal/llc admin': 'Legal',
    legal: 'Legal',
    'title & registration': 'Title & Registration',
    travel: 'Travel',
    dispatch: 'Dispatch',
    'load board': 'Load Board',
    unconfirmed: 'Unconfirmed',
    'software/ai': 'Software/AI',
    software: 'Software',
    other: 'Other'
  };
  function catKey(cat) {
    return String(cat == null ? 'other' : cat).replace(/\s+/g, ' ').trim().toLowerCase() || 'other';
  }
  function catName(cat) {
    var key = catKey(cat);
    if (CAT_LABELS[key]) return CAT_LABELS[key];
    return key.split(/(\s+|\/|&|-)/).map(function (tok) {
      if (!tok || /^\s+$/.test(tok) || tok === '/' || tok === '&' || tok === '-') return tok;
      var k = tok.toLowerCase();
      if (CAT_ACRONYMS[k]) return CAT_ACRONYMS[k];
      return tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase();
    }).join('').replace(/\s*&\s*/g, ' & ').replace(/\s*\/\s*/g, '/');
  }
  var TC_SMALL = { and: 1, or: 1, of: 1, the: 1, to: 1, per: 1, vs: 1, for: 1, in: 1, on: 1, a: 1, an: 1, at: 1, by: 1, with: 1 };
  var TC_ACR = { def: 'DEF', ai: 'AI', eld: 'ELD', ifta: 'IFTA', dot: 'DOT', llc: 'LLC', cpa: 'CPA', irs: 'IRS', cdl: 'CDL', est: 'EST', ach: 'ACH', mc: 'MC', pto: 'PTO', gvwr: 'GVWR', hvut: 'HVUT', ucr: 'UCR', irp: 'IRP' };
  function titleCase(text) {
    return String(text == null ? '' : text).split(/(\s+)/).map(function (tok, i) {
      if (!tok || /^\s+$/.test(tok)) return tok;
      var m = tok.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z']*)(.*)$/);
      if (!m) return tok;
      var word = m[2], low = word.toLowerCase();
      if (/[A-Z]/.test(word.slice(1))) return tok;
      if (TC_ACR[low]) return m[1] + TC_ACR[low] + m[3];
      if (i > 0 && TC_SMALL[low] && !m[1]) return tok.toLowerCase() === tok ? tok : m[1] + low + m[3];
      return m[1] + word.charAt(0).toUpperCase() + word.slice(1) + m[3];
    }).join('');
  }
  window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { catKey: catKey, catName: catName, titleCase: titleCase });

  function eldFeeAmount(load) {
    if (!load) return null;
    if (load.eld_fee_withheld != null && load.eld_fee_withheld !== '' && isFinite(Number(load.eld_fee_withheld)) && Number(load.eld_fee_withheld) > 0) {
      return Number(load.eld_fee_withheld);
    }
    var rec = load.net_received != null && load.net_received !== '' ? Number(load.net_received) : 0;
    var due = load.net_due != null && load.net_due !== '' ? Number(load.net_due) : null;
    if (isFinite(rec) && rec > 0 && due != null && isFinite(due) && due - rec > 0.004) {
      return Math.round((due - rec) * 100) / 100;
    }
    return null;
  }

  function payBadge(load) {
    load = withResolvedStatus(load);
    var html = '';
    var runLabels = {
      delivered: 'Delivered',
      in_transit: 'In transit',
      picked_up: 'Picked up',
      en_route_pu: 'En route to PU',
      waiting_pu_time: 'Waiting for pickup time',
      booked: 'Booked'
    };
    if (runLabels[load.status]) {
      html += ' <span class="pay pay-' + load.status + '">' + runLabels[load.status] + '</span>';
    }
    var payLabels = { paid: 'Paid', paid_short: 'Paid', unpaid: 'Not paid' };
    var pillKind = { paid: 'paid', paid_short: 'paid', unpaid: 'unpaid' };
    if (payLabels[load.pay_status]) {
      html += ' <span class="pay pay-' + (load.pay_status === 'paid_short' ? 'paid' : load.pay_status) + ' brm-pill brm-pill-' + pillKind[load.pay_status] + '">' + payLabels[load.pay_status] + '</span>';
    }
    var eld = eldFeeAmount(load);
    if (eld != null && (load.pay_status === 'paid' || load.pay_status === 'paid_short')) {
      html += ' <span class="pay-eld-note">ELD fee: ' + money(eld) + (load.eld_fee_est ? ' EST' : '') + '</span>';
    }
    return html;
  }

  function payLine(load) {
    load = withResolvedStatus(load);
    var bits = [];
    if (load.net_due != null && load.net_due !== '' && isFinite(Number(load.net_due))) {
      var due = 'Due <span class="brm-amt">' + money(Number(load.net_due)) + '</span>';
      if (load.net_due_est) due = '<span class="est">EST</span> ' + due;
      bits.push(due);
    }
    if (load.net_received != null && load.net_received !== '' && isFinite(Number(load.net_received))) {
      bits.push('Received <span class="brm-amt">' + money(Number(load.net_received)) + '</span>');
    }
    var eld = eldFeeAmount(load);
    if (eld != null && (load.pay_status === 'paid' || load.pay_status === 'paid_short' || (load.net_received != null && Number(load.net_received) > 0))) {
      bits.push('ELD fee: <span class="brm-amt">' + money(eld) + '</span>' + (load.eld_fee_est ? ' EST' : ''));
    }
    if (load.pay_note) bits.push(esc(cleanPayCopy(load.pay_note)));
    if (!bits.length) return '';
    return '<p class="notes">' + bits.join(' | ') + '</p>';
  }

  function fixedCostNote(feed) {
    var b = monthlyBills();
    return '<p class="fine">Monthly bills ' + money(b.total) + ' (trailer ' + money(b.trailer) + ', insurance ' +
      money(b.insurance) + ', truck ' + money(b.truck) + (b.otherMo ? ', other ' + money(b.otherMo) : '') +
      '). Truckstop Freight Match $42 is a company bill (charged 11/14 to AmEx ...8008). Break-even here, on the Scoreboard and on Targets all use these bills.</p>';
  }

  function scoreLedgerLoad(load, pct) {
    var gross = isFinite(Number(load.gross)) ? Number(load.gross) : 0;
    var fee = loadFee(load, pct);
    var afterFee = roundMoney(gross - fee);
    var miles = isFinite(Number(load.loaded_mi)) ? Number(load.loaded_mi) : 0;
    var emp = ledgerEmpty(load);
    var emptyMi = emp.mi != null && isFinite(Number(emp.mi)) ? Number(emp.mi) : 0;
    var allMi = miles + emptyMi;
    var actualPaid = (load.net_received != null && load.net_received !== '' && isFinite(Number(load.net_received)) && Number(load.net_received) > 0)
      ? Number(load.net_received) : null;
    var actualFuel = null;
    if (load.fuel_actual != null && isFinite(Number(load.fuel_actual))) actualFuel = Number(load.fuel_actual);
    else if (load.fuel != null && isFinite(Number(load.fuel))) actualFuel = Number(load.fuel);

    var netVal = null;
    var usedActualFuel = false;
    if (actualFuel != null) {
      usedActualFuel = true;
      var basePay = actualPaid != null ? actualPaid : afterFee;
      netVal = roundMoney(basePay - actualFuel);
    } else if (load.net_est != null && isFinite(Number(load.net_est))) {
      netVal = Number(load.net_est);
    } else {
      var fuelObj = currentFuel({ origin: load.pickup_place || load.lane || '' });
      var scoredFuel = applyFuelNet(gross, miles, emptyMi, fuelObj);
      netVal = roundMoney(afterFee - (scoredFuel.after - scoredFuel.net));
    }

    var days = rowDays({
      pickup_date: load.pickup_date || load.date,
      delivery_date: load.delivery_date,
      date: load.date,
      days: load.days
    }, 1);
    if (!days || days < 1) days = 1;
    var hours = (load.hours != null && isFinite(Number(load.hours)) && Number(load.hours) > 0)
      ? Number(load.hours)
      : hoursEst(miles, emptyMi, 1);
    var perHour = (!usedActualFuel && load.per_hour != null && isFinite(Number(load.per_hour)))
      ? Number(load.per_hour)
      : (hours > 0 ? netVal / hours : null);
    var netPerDay = (!usedActualFuel && load.net_per_day != null && isFinite(Number(load.net_per_day)))
      ? Number(load.net_per_day)
      : (days > 0 ? netVal / days : null);
    var netPerMile = (!usedActualFuel && load.net_per_mile != null && isFinite(Number(load.net_per_mile)))
      ? Number(load.net_per_mile)
      : (allMi > 0 ? netVal / allMi : null);
    var grossPerMile = (load.gross_per_mile != null && isFinite(Number(load.gross_per_mile)))
      ? Number(load.gross_per_mile)
      : (allMi > 0 ? gross / allMi : null);
    var ratePerMi = (load.rate_per_mi != null && isFinite(Number(load.rate_per_mi)))
      ? Number(load.rate_per_mi)
      : (miles > 0 ? gross / miles : null);

    /* v276: with the PIN payload loaded, every per-load net is the same waterfall net (loadcosts.js):
       gross - Totni fee - fuel + DEF (receipts, else EST) - ELD fees - other costs on the load.
       No PIN, or the payload not in yet: the model above is kept exactly as before. */
    var wf = null;
    var LCw = window.BlackRamLoadCosts;
    if (LCw && LCw.score) { try { wf = LCw.score(load); } catch (errWf) { wf = null; } }
    if (wf) {
      netVal = wf.net;
      days = wf.days > 0 ? wf.days : days;
      perHour = hours > 0 ? netVal / hours : null;
      netPerDay = wf.perDay;
      netPerMile = wf.netPerMi != null ? wf.netPerMi : (allMi > 0 ? netVal / allMi : null);
      usedActualFuel = !wf.est;
    }

    return {
      wf: wf,
      gross: gross,
      fee: fee,
      afterFee: afterFee,
      actualPaid: actualPaid,
      actualFuel: actualFuel,
      usedActualFuel: usedActualFuel,
      miles: miles,
      emp: emp,
      allMi: allMi,
      days: days,
      hours: hours,
      netVal: netVal,
      perHour: perHour,
      netPerDay: netPerDay,
      netPerMile: netPerMile,
      grossPerMile: grossPerMile,
      ratePerMi: ratePerMi
    };
  }

  function loadCard(load, pct) {
    var sc = scoreLedgerLoad(load, pct);
    var gross = sc.gross;
    var fee = sc.fee;
    var miles = isFinite(Number(load.loaded_mi)) ? Number(load.loaded_mi) : null;
    var when = formatDay(load.date);
    if (load.delivery_date && load.delivery_date !== load.date) {
      var end = formatDay(load.delivery_date);
      when = formatDay(load.date).split(' ')[0] === end.split(' ')[0]
        ? formatDay(load.date) + '-' + end.split(' ')[1]
        : formatDay(load.date) + ' - ' + end;
    }
    var emp = sc.emp;
    var who = [load.broker, load.load_no].filter(Boolean).join(' | ');
    var canMap = hasRouteToDraw(routePayload(load));
    var mapsHref = pastLoadMapsUrl(load);
    var emptyNote = '';
    if (load.empty_mi_est != null && isFinite(Number(load.empty_mi_est))) {
      var from = load.empty_inferred_from === 'home' ? 'home' : 'the previous drop';
      if (load.empty_from) from += ' (' + load.empty_from + ')';
      emptyNote = '<p class="load-empty-note">Empty miles ' + esc(plainNum(load.empty_mi_est, 0)) +
        ' mi EST from ' + esc(from) + '.</p>';
    }
    var ledgerRow = {
      loaded_mi: miles,
      deadhead_mi: emp.mi,
      empty_mi_est: emp.mi,
      pickup_date: load.pickup_date || load.date,
      delivery_date: load.delivery_date,
      date: load.date,
      days: sc.days,
      gross: gross,
      posted_rate: gross,
      rate_per_mi: sc.ratePerMi,
      gross_per_mile: sc.grossPerMile,
      net_est: sc.netVal,
      net_per_day: sc.netPerDay,
      net_per_mile: sc.netPerMile,
      hours: sc.hours,
      per_hour: sc.perHour,
      same_day: sc.days === 1
    };
    var gridOpts = {
      afterFeeNet: sc.afterFee,
      actualPaid: sc.actualPaid,
      usedActualFuel: sc.usedActualFuel,
      wf: sc.wf
    };
    var routePane = '<div class="load-route" hidden>' +
      payLine(load) +
      emptyNote +
      routeBlock(routePayload(load), mapsHref, (load.pickup_place || 'Pickup') + ' to ' + (load.drop_place || 'Drop') + ' route map') +
      '</div>';
    var toggle = '<button type="button" class="details-toggle-btn load-toggle" aria-expanded="false">' +
      (canMap ? 'Details &amp; route' : 'Details &amp; notes') + '</button>';
    var id = loadId(load);
    load = withResolvedStatus(load);
    var statusCls = 'load-' + String(load.status || '').replace(/_/g, '-');
    var payCls = load.pay_status ? ' load-pay-' + String(load.pay_status).replace(/_/g, '-') : '';
    var deliverBits = loadStatusButtonsHtml(load, { variant: 'card' });
    var badges = payBadge(load) +
      '<span class="pu-chip">' + esc(when) + '</span>' +
      (load.broker ? '<span class="board-chip">' + esc(load.broker) + '</span>' : '') +
      (load.load_no ? '<span class="board-chip">#' + esc(load.load_no) + '</span>' : '');
    var payKey = String(load.pay_status || '').replace(/_/g, '-');
    var facePay = '';
    if (payKey === 'unpaid') facePay = '<span class="brm-pill brm-pill-unpaid">Not paid</span>';
    else if (payKey === 'paid' || payKey === 'paid-short' || payKey === 'short') facePay = '<span class="brm-pill brm-pill-paid">Paid</span>';
    var faceNet = sc.netVal != null && isFinite(Number(sc.netVal)) ? money(sc.netVal) : (sc.afterFee != null ? money(sc.afterFee) : '--');
    var fitRow = '<div class="fit-row">' +
      weightFitBadge(load.weight_lb) +
      '<span class="fit-badge neutral">' + esc(formatDays(sc.days)) + (sc.days === 1 ? ' day' : ' days') + '</span>' +
      '<span class="fit-badge neutral">Rate ' + money(gross) + '</span>' +
      '<span class="fit-badge neutral">Fee ' + money(fee) + '</span>' +
      '</div>';
    var payChip = (function (p) {
      p = String(p || '').replace(/_/g, '-');
      if (p === 'paid' || p === 'paid-short' || p === 'short') return 'paid';
      if (p === 'unpaid') return 'unpaid';
      return 'other';
    })(load.pay_status);
    var hay = [load.desc, load.broker, load.load_no, load.lane, load.pickup_place, load.drop_place,
      load.notes, load.pay_status, load.pay_note, load.status, load.date, load.pickup_date, load.delivery_date]
      .filter(Boolean).join(' ').toLowerCase();
    var detail = '<div class="card-top-bar"><div class="card-badges">' + badges + '</div></div>' +
      '<h3>' + esc(load.desc || 'Load') + '</h3>' +
      '<p class="lane">' + esc(laneAscii(load.lane) || ((load.pickup_place || '') + ' to ' + (load.drop_place || ''))) + '</p>' +
      keyMetricsGrid(ledgerRow, gridOpts) +
      milesStrip(miles, emp.mi, { loadedEst: !!load.miles_estimate, emptyEst: true, emptyFrom: emp.from }) +
      fitRow +
      notesHtml(load.notes) +
      (window.BlackRamVet ? window.BlackRamVet.slotLedger(load) : '') +
      '<div class="search-actions">' + deliverBits +
      '<button type="button" class="call-sheet-btn">Call Sheet</button>' + toggle + '</div>' +
      routePane;
    return '<article class="load has-route rp-line-card ' + esc(statusCls) + esc(payCls) + '" data-load-id="' + esc(id) +
      '" data-pay="' + esc(payChip) + '" data-status="' + esc(String(load.status || '')) +
      '" data-hay="' + esc(hay) + '">' +
      '<div class="rp-line"><span class="rp-line-name">' + esc(load.desc || laneAscii(load.lane) || 'Load') + '</span>' +
      '<span class="rp-line-end">' + facePay + '<b class="brm-amt">' + faceNet + '</b></span></div>' +
      '<div class="load-route rp-detail" hidden>' + detail + '</div></article>';
  }

  function pastLoadMapsUrl(load) {
    if (!load) return '';
    var origin = coordKey(load.empty_from_coord) || load.empty_from || 'Home base (Jacksonville)';
    var waypoint = coordKey(load.pickup_coord) || load.pickup_place || '';
    var dest = coordKey(load.drop_coord) || load.drop_place || '';
    if (!dest) return '';
    if (waypoint) return mapsDirUrl(origin, [waypoint], dest);
    return mapsDirUrl(origin, [], dest);
  }

  function bindLoadRoutes(root) {
    var scope = root || document;
    scope.querySelectorAll('article.load.has-route').forEach(function (card) {
      var btn = card.querySelector('.load-toggle');
      var detail = card.querySelector('.rp-detail');
      var pane = card.querySelector('.load-route');
      if (!pane && !detail) return;
      function toggleMap(force) {
        if (!pane) return;
        var open = force != null ? force : pane.hidden;
        pane.hidden = !open;
        if (btn && !detail) {
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
          var canMap = pane.querySelector('.route-map');
          btn.textContent = open ? 'Hide details' : (canMap ? 'Details & route' : 'Details & notes');
        } else if (btn) {
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
          btn.textContent = open ? 'Hide route' : (pane.querySelector('.route-map') ? 'Details & route' : 'Details & notes');
        }
        if (open) observeRouteMaps(pane);
      }
      function toggleDetail(force) {
        if (!detail) { toggleMap(force); return; }
        var open = force != null ? force : detail.hidden;
        detail.hidden = !open;
        card.classList.toggle('open', open);
      }
      if (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          toggleMap();
        });
      }
      card.addEventListener('click', function (e) {
        if (e.target.closest('a, button, summary, details, .load-route, .rp-detail, .lc, .bwf, .bwf-fold')) return;
        toggleDetail();
      });
      card.setAttribute('tabindex', '0');
      card.addEventListener('keydown', function (e) {
        if (e.target !== card) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleDetail();
        }
      });
    });
  }

  var reportsFilter = { q: '', pay: 'all', eq: '', ecat: 'all' };

  function hayMatch(hay, q) {
    var toks = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!toks.length) return true;
    hay = String(hay || '');
    return toks.every(function (tok) { return hay.indexOf(tok) !== -1; });
  }

  function applyReportsFilter(root) {
    if (!root) return;
    var cards = root.querySelectorAll('#rp-load-list article.load');
    var shown = 0;
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      var ok = reportsFilter.pay === 'all' || el.getAttribute('data-pay') === reportsFilter.pay;
      if (ok) ok = hayMatch(el.getAttribute('data-hay'), reportsFilter.q);
      el.hidden = !ok;
      if (ok) shown += 1;
    }
    var lc = root.querySelector('#rp-load-count');
    var empty = root.querySelector('#rp-load-empty');
    if (lc) {
      var qon = !!(reportsFilter.q || (reportsFilter.pay && reportsFilter.pay !== 'all'));
      lc.textContent = qon
        ? (shown + ' of ' + cards.length + (cards.length === 1 ? ' load' : ' loads'))
        : (cards.length + (cards.length === 1 ? ' load' : ' loads'));
    }
    if (empty) {
      empty.hidden = shown > 0 || !cards.length;
      if (cards.length && !shown) empty.textContent = 'No matching loads.';
    }
    var rows = root.querySelectorAll('#rp-exp-list .exp:not(.exp-tot)');
    var eshown = 0, etot = 0;
    for (var j = 0; j < rows.length; j++) {
      var ex = rows[j];
      var kind = ex.getAttribute('data-kind') || '';
      var ok2 = reportsFilter.ecat === 'all' || kind === reportsFilter.ecat;
      if (ok2) ok2 = hayMatch(ex.getAttribute('data-hay'), reportsFilter.eq);
      ex.hidden = !ok2;
      if (ok2) {
        eshown += 1;
        etot += Number(ex.getAttribute('data-amt')) || 0;
      }
    }
    var totRow = root.querySelector('#rp-exp-list .exp-tot');
    if (totRow) {
      var eon = !!(reportsFilter.eq || (reportsFilter.ecat && reportsFilter.ecat !== 'all'));
      totRow.querySelector('div').textContent = (eon ? 'Matching, ' : 'Total, ') + eshown + (eshown === 1 ? ' line' : ' lines');
      totRow.querySelector('b').textContent = money(Math.round(etot * 100) / 100);
      totRow.hidden = rows.length === 0;
    }
    var ec = root.querySelector('#rp-exp-count');
    if (ec) {
      var eon2 = !!(reportsFilter.eq || (reportsFilter.ecat && reportsFilter.ecat !== 'all'));
      ec.textContent = eon2
        ? (eshown + ' of ' + rows.length + (rows.length === 1 ? ' line' : ' lines'))
        : (rows.length + (rows.length === 1 ? ' line' : ' lines'));
    }
    var eempty = root.querySelector('#rp-exp-empty');
    if (eempty) eempty.hidden = eshown > 0 || !rows.length;
    var tools = root.querySelectorAll('#rp-load-tools [data-pay], #rp-exp-tools [data-ecat]');
    for (var k = 0; k < tools.length; k++) {
      var btn = tools[k];
      var pv = btn.getAttribute('data-pay');
      var ev = btn.getAttribute('data-ecat');
      if (pv != null) btn.setAttribute('aria-pressed', pv === reportsFilter.pay ? 'true' : 'false');
      if (ev != null) btn.setAttribute('aria-pressed', ev === reportsFilter.ecat ? 'true' : 'false');
    }
  }

  function bindReportsFilter(root) {
    if (!root) return;
    var lq = root.querySelector('#rp-load-q');
    if (lq) {
      lq.addEventListener('input', function () {
        reportsFilter.q = lq.value;
        applyReportsFilter(root);
      });
    }
    var eq = root.querySelector('#rp-exp-q');
    if (eq) {
      eq.addEventListener('input', function () {
        reportsFilter.eq = eq.value;
        applyReportsFilter(root);
      });
    }
    if (!root._rpFilterBound) {
      root.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target : (e.target && e.target.parentElement);
        if (!t || !t.closest) return;
        var pay = t.closest('#rp-load-tools [data-pay]');
        var ecat = t.closest('#rp-exp-tools [data-ecat]');
        if (pay) {
          reportsFilter.pay = pay.getAttribute('data-pay') || 'all';
          applyReportsFilter(root);
        } else if (ecat) {
          reportsFilter.ecat = ecat.getAttribute('data-ecat') || 'all';
          applyReportsFilter(root);
        }
      });
      root._rpFilterBound = true;
    }
    var det = root.querySelector('#rp-expenses');
    if (det && (reportsFilter.eq || (reportsFilter.ecat && reportsFilter.ecat !== 'all'))) det.open = true;
    applyReportsFilter(root);
  }

  function expenseRows(rows) {
    /* v184: oldest first, with a total row that matches the Fuel + Other tiles. */
    var tot = 0, list = (rows || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var html = list.map(function (row) {
      tot += Number(row.amount) || 0;
      var ecat = catKey(row.category || 'other');
      var eh = [row.vendor, row.category, catName(row.category || 'other'), row.date, row.notes,
        row.deadhead_for ? 'cancelled-load deadhead' : '', typeof row.gallons === 'number' ? plainNum(row.gallons, 2) + ' gal' : '']
        .filter(Boolean).join(' ').toLowerCase();
      var fuelish = (ecat === 'fuel' || ecat === 'def') ? 'fuel' : 'nonfuel';
      var desc = row.vendor || row.notes || catName(row.category || 'other');
      var title = ecat === 'other' ? formatDay(row.date) : (row.vendor || 'Expense');
      var sub = ecat === 'other'
        ? esc(desc)
        : (esc(formatDay(row.date)) + ' | ' + esc(catName(row.category || 'other')) +
          (row.deadhead_for ? ' | cancelled-load deadhead' : '') +
          (typeof row.gallons === 'number' ? ' | ' + plainNum(row.gallons, 2) + ' gal' : ''));
      return '<div class="exp" data-cat="' + esc(ecat) + '" data-kind="' + fuelish + '" data-amt="' + esc(String(Number(row.amount) || 0)) + '" data-hay="' + esc(eh) + '"><div>' + esc(title) +
        '<span>' + sub + '</span></div><b>' + money(row.amount) + (row.est ? ' <span class="est">EST</span>' : '') + '</b></div>';
    }).join('');
    return html + (list.length ? '<div class="exp exp-tot"><div>Total, ' + list.length + (list.length === 1 ? ' line' : ' lines') + '</div><b>' + money(Math.round(tot * 100) / 100) + '</b></div>' : '');
  }

  function viewFeed() {
    if (window.BlackRamFleet && BlackRamFleet.scopeFeed) return BlackRamFleet.scopeFeed(state.feed);
    return state.feed;
  }
  function renderReports() {
    var root = $('reports-root');
    if (root) destroyRouteMaps();
    var feed = viewFeed();
    var months = feed ? sortedMonths(feed) : [];
    var updated = 'Not loaded';
    if (feed) {
      var when = feed.generated_at || state.savedAt;
      updated = when ? ('Updated ' + formatStampShort(when)) : 'Last updated -';
      if (state.offline) updated += ' / offline copy';
    } else if (state.error) updated = state.error;
    var head = '<div id="pull" class="pull">Pull to refresh</div>' +
      '<div class="status rp-status"><p id="feed-status-text" class="rp-updated">' + esc(updated) + '</p>' +
      '<button type="button" class="btn" id="refresh-btn">Refresh</button></div>';
    if (!months.length) {
      root.innerHTML = head + (state.error ? '<p class="offline">' + esc(state.error) + '</p>' : '');
      bindRefresh();
      return;
    }
    if (state.offline) head += '<p class="offline">Showing the saved copy. Pull down or tap refresh when you have service.</p>';
    head += monthSwitcher(feed);
    var all = viewingAll(feed);
    var month = all ? null : activeMonth(feed);
    var fig = all ? allTimeFigures(months) : monthFigures(month);
    var entries = all ? fig.entries.slice() : (month.loads || []).map(function (load) {
      return { load: load, pct: fig.feePct };
    });
    entries = sortEntriesNewest(entries);
    var cancelledRows = all ? fig.cancelled : (month.cancelled || []);
    var noteRows = all ? fig.notes : (month.day_notes || []);
    var expenseList = all ? fig.expenses : (month.expenses || []);
    var asOf = all ? fig.end : (month.as_of || monthEnd(month.month));
    var kicker = all ? 'All time gross' : (monthTitle(month.month) + ' gross, month to date');
    var span = all
      ? (formatDay(fig.start) + ' - ' + formatDay(fig.end))
      : ('Through ' + formatDay(asOf));
    var cats = Object.keys(fig.byCat).filter(function (cat) { return cat !== 'fuel'; });
    cats.sort(function (a, b) { return fig.byCat[b] - fig.byCat[a]; });
    var BAR_COLORS = ['#A78BFA', '#F2C94C', '#34D399', '#60A5FA', '#F87171', '#8A8AA3'];
    var catTotal = cats.reduce(function (sum, cat) { return sum + fig.byCat[cat]; }, 0);
    var breakout = '';
    if (cats.length && catTotal > 0) {
      var segs = cats.slice(0, 5).map(function (cat, i) { return { v: fig.byCat[cat], c: BAR_COLORS[i] }; });
      var rest = cats.slice(5).reduce(function (sum, cat) { return sum + fig.byCat[cat]; }, 0);
      if (rest > 0) segs.push({ v: rest, c: BAR_COLORS[5] });
      breakout = '<span class="cat-bar" role="img" aria-label="Non-fuel costs by category">' + segs.map(function (g) {
        return '<i style="flex:' + Math.max(1, Math.round(g.v / catTotal * 1000)) + ';background:' + g.c + '"></i>';
      }).join('') + '</span>' +
        cats.slice(0, 3).map(function (cat, i) {
          return '<span class="cat-top"><i style="background:' + BAR_COLORS[i] + '"></i>' + esc(catName(cat)) + ' ' + money0(fig.byCat[cat]) + '</span>';
        }).join('') +
        (cats.length > 3 ? '<span class="cat-more">+' + (cats.length - 3) + ' more | tap for all</span>' : '');
    }
    var loads = entries.map(function (entry) { return loadCard(entry.load, entry.pct); }).join('');
    var loadCount = entries.length;
    var cancelled = cancelledRows.map(function (row) {
      return '<article class="note cancel"><time>' + esc(formatDay(row.date)) + '</time>' +
        '<h3>' + esc(row.status || 'Cancelled') + '</h3>' +
        '<p>' + esc([row.broker, row.load_no].filter(Boolean).join(' | ')) +
        (row.tonu ? ' ' + esc(row.tonu) : '') +
        (row.deadhead_fuel ? ' Deadhead fuel ' + money(row.deadhead_fuel) + ' is already in the fuel total.' : '') +
        (row.notes ? ' ' + esc(row.notes) : '') + '</p></article>';
    }).join('');
    var notes = noteRows.map(function (row) {
      return '<article class="note"><time>' + esc(formatDay(row.date)) + '</time><p>' + esc(row.text) + '</p></article>';
    }).join('');
    var pay = all ? fig.pay : null;
    var owedValue = pay ? ((pay.owedEst ? '<span class="est">EST</span> ' : '') + money(pay.owed)) : '';
    var feeSub = fig.feePct == null ? 'Rates differ by month' : (plainNum(fig.feePct, 2).replace(/\.00$/, '') + '% of gross');

    var avgs = state.historyAvgs || bookedAverages(feed);
    var chartsHtml = renderReportsCharts(feed, month, months, all, fig);
    tileCtx.reports = { entries: entries, expenses: expenseList, label: all ? 'All time' : monthTitle(month.month) + ', ' + span, from: all ? fig.start : month.month + '-01', to: asOf };
    var payN = { all: entries.length, unpaid: 0, short: 0, paid: 0, other: 0 };
    entries.forEach(function (entry) {
      var p = String((entry.load && entry.load.pay_status) || '').replace(/_/g, '-');
      if (p === 'paid' || p === 'paid-short' || p === 'short') payN.paid += 1;
      else if (p === 'unpaid') payN.unpaid += 1;
      else payN.other += 1;
    });
    var fuelN = 0, nonN = 0;
    (expenseList || []).forEach(function (row) {
      var ck = catKey(row.category || 'other');
      if (ck === 'fuel' || ck === 'def') fuelN += 1;
      else nonN += 1;
    });
    function rpChip(kind, val, label, n) {
      var on = (kind === 'pay' ? reportsFilter.pay : reportsFilter.ecat) === val;
      return '<button type="button" class="rp-' + kind + '" data-' + kind + '="' + val + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label + (n != null ? ' ' + n : '') + '</button>';
    }
    var loadTools = entries.length ? (
      '<div class="rp-tools" id="rp-load-tools">' +
      '<label class="sr-only" for="rp-load-q">Search loads</label>' +
      '<input id="rp-load-q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Search broker, load #, city, cargo" value="' + esc(reportsFilter.q) + '" aria-controls="rp-load-list">' +
      '<div class="chips" role="group" aria-label="Filter loads by pay">' +
      rpChip('pay', 'all', 'All', payN.all) +
      rpChip('pay', 'unpaid', 'Unpaid', payN.unpaid) +
      rpChip('pay', 'paid', 'Paid', payN.paid) +
      '</div><p class="rp-count" id="rp-load-count"></p></div>'
    ) : '';
    var expTools = expenseList.length ? (
      '<div class="rp-tools" id="rp-exp-tools">' +
      '<label class="sr-only" for="rp-exp-q">Search expenses</label>' +
      '<input id="rp-exp-q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Search vendor, category, date" value="' + esc(reportsFilter.eq) + '" aria-controls="rp-exp-list">' +
      '<div class="chips" role="group" aria-label="Filter expenses">' +
      rpChip('ecat', 'all', 'All', expenseList.length) +
      rpChip('ecat', 'fuel', 'Fuel + DEF', fuelN) +
      rpChip('ecat', 'nonfuel', 'Non-fuel', nonN) +
      '</div><p class="rp-count" id="rp-exp-count"></p></div>'
    ) : '';
    function sumCell(label, value, tap) {
      var ta = tap ? tlAttrs(tap[0], tap[1], label + ' ' + String(value).replace(/<[^>]+>/g, '') + '. Show details') : '';
      return '<div' + (ta ? ' class="tl-tap"' + ta : '') + '><span>' + esc(label) + '</span><b>' + value + '</b></div>';
    }
    var summary = '<div class="rp-sum" aria-label="' + esc(kicker) + '">' +
      sumCell('Gross', money0(fig.gross), ['rp', 'gross']) +
      sumCell('Net', money0(fig.net), ['rp', 'net']) +
      sumCell('Loads', String(loadCount), loadCount ? ['rp-jump', 'rp-loads'] : null) +
      (pay ? sumCell('Still owed', owedValue, ['rp', 'owed']) : sumCell('Fuel', money0(fig.fuel), ['rp', 'fuel'])) +
      '</div>';
    var formula = '<p class="fine">' + (entries.length && entries.every(function (e) { return scoreLedgerLoad(e.load, e.pct).wf; })
      ? 'Per-load net is the money waterfall, the same figure as Delivered loads and Finance. Net kept takes out every ledger expense, including costs not tied to one load.'
      : 'Load net shows EST after fuel alongside gross after the historical Totni fee.') + ' ' + esc(span) + '.</p>';
    var breakdown = '<details class="rp-fold"><summary>Breakdown</summary>' +
      renderAvgBanner(avgs) +
      '<div class="stats">' +
      metric(money0(fig.fees), 'Totni fees (historical)', feeSub, false, ['rp', 'fees']) +
      metric(money0(fig.fuel), 'Fuel', 'DEF and non-fuel costs are separate', false, ['rp', 'fuel']) +
      metric(money0(fig.other), 'Non-fuel costs', breakout || 'None logged', false, ['rp', 'other']) +
      metric(fig.perLoaded == null ? '--' : rpm(fig.perLoaded), '$ / loaded mile', plainNum(fig.loadedMi, 2) + ' loaded mi', false, loadCount ? ['rp', 'rpm'] : null) +
      (pay ? metric(money0(pay.received), 'Collected', 'Settlements received', false, ['rp', 'collected']) : '') +
      '</div>' + formula + renderLoadProfit(entries) + '</details>';
    root.innerHTML = head + summary +
      (loadTools ? '<details class="rp-fold rp-filter"><summary>Filter loads</summary>' + loadTools + '</details>' : '') +
      '<h2 class="sec" id="rp-loads">Loads</h2>' +
      '<div id="rp-load-list" class="rp-lines">' + (loads || '') + '</div>' +
      '<p class="fine" id="rp-load-empty"' + (loads ? ' hidden' : '') + '>No loads' + (all ? '.' : ' this month.') + '</p>' +
      chartsHtml +
      breakdown +
      (cancelled ? '<details class="rp-fold"><summary>Cancelled</summary>' + cancelled + '</details>' : '') +
      (notes ? '<details class="rp-fold"><summary>Day notes</summary>' + notes + '</details>' : '') +
      '<details class="expenses rp-fold" id="rp-expenses">' +
      '<summary>Expenses, ' + expenseList.length + (expenseList.length === 1 ? ' line' : ' lines') + '</summary>' +
      expTools +
      '<div id="rp-exp-list">' + expenseRows(expenseList) + '</div>' +
      '<p class="fine" id="rp-exp-empty" hidden>No matching expenses.</p>' +
      '</details>';
    bindRefresh();
    bindMonthSwitch(root);
    bindReportChartToggle(root);
    bindLoadRoutes(root);
    bindDeliveredActions(root);
    bindReportsFilter(root);
    bindLoadProfit(root);
    refreshDeliverUndoToast();
    syncMeasuredChart('report', '#reports-root .chart svg', 0, renderReports);
  }

  // v138: ledger lanes written with an arrow show as plain ASCII 'to'.
  function laneAscii(v) {
    return String(v == null ? '' : v).replace(/\s*\u2192\s*/g, ' to ').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'");
  }

  function deliverLaneLabel(load) {
    if (!load) return '';
    if (load.lane) return laneAscii(load.lane);
    var a = load.pickup_place || '';
    var b = load.drop_place || '';
    if (a && b) return a + ' to ' + b;
    return load.desc || ('Load ' + loadId(load));
  }

  function openDeliverSheet(id) {
    var load = findFeedLoad(id);
    if (!load || !canMarkDelivered(load)) return;
    var sheet = $('deliver-sheet');
    var lane = $('deliver-sheet-lane');
    var when = $('deliver-at');
    var note = $('deliver-note');
    if (!sheet || !when) return;
    sheet.dataset.loadId = id;
    if (lane) lane.textContent = deliverLaneLabel(load);
    when.value = chicagoDateTimeLocal();
    if (note) note.value = '';
    sheet.removeAttribute('hidden');
    sheet.classList.add('open');
    document.documentElement.classList.add('sheet-open');
    when.focus();
  }

  function closeDeliverSheet() {
    var sheet = $('deliver-sheet');
    if (!sheet) return;
    sheet.classList.remove('open');
    sheet.setAttribute('hidden', '');
    delete sheet.dataset.loadId;
    if (!document.querySelector('.sheet.open')) document.documentElement.classList.remove('sheet-open');
  }

  function openClockSheet(id) {
    var load = findFeedLoad(id);
    if (!load || isCancelledLoad(load)) return;
    var sheet = $('clock-sheet');
    var lane = $('clock-sheet-lane');
    var pu = $('clock-pickup-at');
    var dr = $('clock-dropoff-at');
    if (!sheet || !pu || !dr) return;
    sheet.dataset.loadId = String(id);
    if (lane) lane.textContent = deliverLaneLabel(load);
    var clock = localLoadClock(id) || {};
    pu.value = localInputFromStamp(clock.picked_up_at || feedPickupStamp(load));
    var drop = clock.dropped_off_at || '';
    if (!drop) {
      var del = localDelivery(load);
      if (del && del.delivered_at) drop = del.delivered_at;
    }
    dr.value = localInputFromStamp(drop);
    sheet.removeAttribute('hidden');
    sheet.classList.add('open');
    document.documentElement.classList.add('sheet-open');
    pu.focus();
  }

  function closeClockSheet() {
    var sheet = $('clock-sheet');
    if (!sheet) return;
    sheet.classList.remove('open');
    sheet.setAttribute('hidden', '');
    delete sheet.dataset.loadId;
    if (!document.querySelector('.sheet.open')) document.documentElement.classList.remove('sheet-open');
  }

  function markLoadDelivered(id, deliveredAt, note) {
    if (!id) return false;
    var load = findFeedLoad(id);
    if (!load || isCancelledLoad(load)) return false;
    var rec = {
      load_id: String(id),
      delivered_at: deliveredAt || chicagoStampFromLocalInput(chicagoDateTimeLocal()),
      note: String(note || '').trim()
    };
    var map = readDeliveredMap();
    map[rec.load_id] = rec;
    writeDeliveredMap(map);
    queueDeliveredOutbox(rec);
    setDeliveredSyncState(rec.load_id, 'queued', '');
    var stRec = localLoadStatus(rec.load_id);
    if (!stRec || stRec.status !== 'delivered') {
      writeLoadStatusRecord(rec.load_id, 'delivered', rec.delivered_at, { note: rec.note || '' });
    }
    state.deliverUndoId = rec.load_id;
    state.deliverUndoUntil = Date.now() + 10000;
    refreshDeliverUndoToast();
    notifyLoadStatusChanged();
    flushDeliveredOutbox();
    return true;
  }

  function undoLocalDelivery(id, opts) {
    if (!id) return;
    opts = opts || {};
    var map = readDeliveredMap();
    delete map[String(id)];
    writeDeliveredMap(map);
    dropDeliveredOutbox(id);
    var syncMap = readDeliveredSyncMap();
    delete syncMap[String(id)];
    writeJsonKey(DELIVERED_SYNC_KEY, syncMap);
    if (state.deliverUndoId === String(id)) {
      state.deliverUndoId = '';
      state.deliverUndoUntil = 0;
    }
    if (!opts.silent) {
      // Full undo goes through undoLoadStatus so earlier steps (picked up / on the way) come back.
      undoLoadStatus(id);
      return;
    }
    refreshDeliverUndoToast();
  }

  function refreshDeliverUndoToast() {
    var toast = $('deliver-undo-toast');
    if (!toast) return;
    /* Today already has one Undo under the steps. Do not add a second Undo toast. */
    if (state.tab === 'today') {
      toast.hidden = true;
      if (state.deliverUndoTimer) {
        clearTimeout(state.deliverUndoTimer);
        state.deliverUndoTimer = null;
      }
      return;
    }
    var id = state.deliverUndoId;
    var until = state.deliverUndoUntil || 0;
    var left = until - Date.now();
    if (!id || left <= 0 || !(localDelivery(id) || localLoadStatus(id))) {
      toast.hidden = true;
      if (state.deliverUndoTimer) {
        clearTimeout(state.deliverUndoTimer);
        state.deliverUndoTimer = null;
      }
      return;
    }
    toast.hidden = false;
    var text = $('deliver-undo-text');
    if (text) {
      var stRec = localLoadStatus(id);
      var st = (stRec && stRec.status) || (localDelivery(id) ? 'delivered' : '');
      text.textContent = st === 'waiting_pu_time' ? 'Waiting for pickup time.' : (st === 'en_route_pu' ? 'On the way to pick up.' : (st === 'picked_up' ? 'Marked picked up.' : 'Marked delivered.'));
    }
    if (state.deliverUndoTimer) clearTimeout(state.deliverUndoTimer);
    state.deliverUndoTimer = setTimeout(function () {
      state.deliverUndoId = '';
      state.deliverUndoUntil = 0;
      state.deliverUndoTimer = null;
      var el = $('deliver-undo-toast');
      if (el) el.hidden = true;
    }, left);
  }

  function bindDeliveredActions(root) {
    var scope = root || document;
    scope.querySelectorAll('.mark-delivered-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openDeliverSheet(btn.getAttribute('data-load-id') || '');
      });
    });
    scope.querySelectorAll('.undo-delivered-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        undoLoadStatus(btn.getAttribute('data-load-id') || '');
      });
    });
    scope.querySelectorAll('[data-load-status]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setLoadStatus(btn.getAttribute('data-load-id') || '', btn.getAttribute('data-load-status') || '');
      });
    });
    scope.querySelectorAll('[data-load-clock]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openClockSheet(btn.getAttribute('data-load-clock') || '');
      });
    });
  }

  function bindDeliverSheet() {
    var form = $('deliver-sheet-form');
    var close = $('deliver-sheet-close');
    var cancel = $('deliver-sheet-cancel');
    var undoBtn = $('deliver-undo-now');
    if (close) close.addEventListener('click', function () { closeDeliverSheet(); });
    if (cancel) cancel.addEventListener('click', function () { closeDeliverSheet(); });
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var sheet = $('deliver-sheet');
        var id = sheet && sheet.dataset ? sheet.dataset.loadId : '';
        var when = $('deliver-at');
        var note = $('deliver-note');
        var stamp = chicagoStampFromLocalInput(when && when.value);
        closeDeliverSheet();
        markLoadDelivered(id, stamp, note && note.value);
      });
    }
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        undoLoadStatus(state.deliverUndoId || '');
      });
    }
    var clockForm = $('clock-sheet-form');
    var clockClose = $('clock-sheet-close');
    var clockCancel = $('clock-sheet-cancel');
    if (clockClose) clockClose.addEventListener('click', function () { closeClockSheet(); });
    if (clockCancel) clockCancel.addEventListener('click', function () { closeClockSheet(); });
    if (clockForm) {
      clockForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var sheet = $('clock-sheet');
        var id = sheet && sheet.dataset ? sheet.dataset.loadId : '';
        var pu = $('clock-pickup-at');
        var dr = $('clock-dropoff-at');
        var picked = pu && pu.value;
        var dropped = dr && dr.value;
        closeClockSheet();
        saveLoadClock(id, picked, dropped);
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('clock-sheet') && $('clock-sheet').classList.contains('open')) closeClockSheet();
      else if ($('deliver-sheet') && $('deliver-sheet').classList.contains('open')) closeDeliverSheet();
    });
  }

  function bindRefresh() {
    var btn = $('refresh-btn');
    if (btn) btn.addEventListener('click', function () {
      if (state.inflight) { cancelFeedRefresh(); return; }
      refreshFeed();
    });
  }

  function need(title, text) {
    return '<section class="need"><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></section>';
  }

  var chartMeasure = { fin: 0, report: 0, kpi: 0 };
  var chartSyncLock = false;

  function chartBox(fallbackW, fallbackH, measuredW, deskH) {
    var w = fallbackW;
    var h = fallbackH;
    if (window.innerWidth >= 768 && measuredW > fallbackW + 8) w = Math.round(measuredW);
    if (window.innerWidth >= 1100) h = deskH || 240;
    else if (window.innerWidth >= 768) h = Math.max(fallbackH, Math.min(deskH || 220, fallbackH + 28));
    return { w: w, h: h };
  }

  function measureChartHost(sel, pad) {
    var el = document.querySelector(sel);
    if (!el) return 0;
    var w = Math.round(el.clientWidth - (pad || 0));
    return w > 40 ? w : 0;
  }

  function syncMeasuredChart(key, sel, pad, rerender) {
    if (chartSyncLock || window.innerWidth < 768) {
      if (window.innerWidth < 768) chartMeasure[key] = 0;
      return;
    }
    var host = document.querySelector(sel);
    var w = host ? Math.round(host.clientWidth - (pad || 0)) : 0;
    if (!w || Math.abs(w - (chartMeasure[key] || 0)) <= 6) return;
    chartMeasure[key] = w;
    chartSyncLock = true;
    try { rerender(); } finally { chartSyncLock = false; }
  }

  function liveChartW(key, sel, pad) {
    if (window.innerWidth < 768) return 0;
    if (chartMeasure[key]) return chartMeasure[key];
    var w = measureChartHost(sel, pad);
    if (w) chartMeasure[key] = w;
    return chartMeasure[key] || 0;
  }

  function activeBarMeasure() {
    if (state && state.tab === 'kpis') return liveChartW('kpi', '#kpis-root', 16);
    return liveChartW('report', '#reports-root', 16);
  }

  window.BlackRamChartBox = chartBox;
  window.BlackRamChartMeasure = chartMeasure;

  function barChart(rows, label) {
    var box = chartBox(360, 176, activeBarMeasure(), 240);
    var w = box.w;
    var h = box.h;
    var padT = 22;
    var padB = 36;
    var gap = 12;
    var max = 0;
    rows.forEach(function (row) { if (row.value > max) max = row.value; });
    if (max <= 0) max = 1;
    var innerW = w - 8;
    var barW = (innerW - gap * (rows.length - 1)) / rows.length;
    var innerH = h - padT - padB;
    var parts = rows.map(function (row, i) {
      var bh = Math.max(0, (row.value / max) * innerH);
      var x = 4 + i * (barW + gap);
      var y = padT + innerH - bh;
      var fill = i === rows.length - 1 ? '#F2C94C' : '#D4A62A';
      var labelY = bh > 16 ? y + 14 : Math.max(12, y - 4);
      var labelFill = bh > 16 ? '#0E0E10' : '#F5F1E6';
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) +
        '" height="' + Math.max(bh, 0).toFixed(1) + '" rx="4" fill="' + fill + '"></rect>' +
        '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + labelY.toFixed(1) +
        '" text-anchor="middle" fill="' + labelFill + '" font-size="13" letter-spacing="0.5" font-family="Archivo, system-ui, sans-serif">' +
        esc(row.text) + '</text>' +
        '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (h - 14) +
        '" text-anchor="middle" fill="#b9b3cc" font-size="13" letter-spacing="0.5" font-family="Archivo, system-ui, sans-serif">' +
        esc(row.label) + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '">' +
      '<title>' + esc(label) + '</title>' + parts + '</svg>';
  }

  function utilizedDays(month, asOf) {
    var start = month.month + '-01';
    var used = {};
    (month.loads || []).forEach(function (load) {
      if (!load.date) return;
      var end = load.delivery_date || load.date;
      if (end < load.date) end = load.date;
      eachDate(load.date, end, function (day) {
        if (day >= start && day <= asOf) used[day] = true;
      });
    });
    return Object.keys(used).length;
  }

  function signedBarChart(rows, label) {
    if (!rows || !rows.length) return '';
    var box = chartBox(360, 186, activeBarMeasure(), 240);
    var w = box.w;
    var h = box.h;
    var padT = 22;
    var padB = 34;
    var gap = 10;
    var maxPos = 0;
    var minNeg = 0;
    rows.forEach(function (row) {
      var v = Number(row.value) || 0;
      if (v > maxPos) maxPos = v;
      if (v < minNeg) minNeg = v;
    });
    var span = (maxPos - minNeg) || 1;
    if (maxPos === 0 && minNeg === 0) { maxPos = 1; span = 1; }
    var innerW = w - 12;
    var barW = (innerW - gap * (rows.length - 1)) / rows.length;
    var innerH = h - padT - padB;
    var zeroY = padT + (maxPos / span) * innerH;
    var parts = '<line x1="4" y1="' + zeroY.toFixed(1) + '" x2="' + (w - 4) + '" y2="' + zeroY.toFixed(1) + '" stroke="#3b3556" stroke-width="1"></line>';
    parts += rows.map(function (row, i) {
      var v = Number(row.value) || 0;
      var x = 6 + i * (barW + gap);
      var bh = Math.max(v === 0 ? 0 : 3, Math.abs(v) / span * innerH);
      var y = v >= 0 ? zeroY - bh : zeroY;
      var fill = v > 0 ? '#34D399' : (v < 0 ? '#F87171' : '#585173');
      var txtY = v >= 0 ? Math.max(13, y - 5) : Math.min(h - padB + 12, y + bh + 12);
      var txtFill = v > 0 ? '#6EE7B7' : (v < 0 ? '#FCA5A5' : '#b9b3cc');
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) +
        '" height="' + bh.toFixed(1) + '" rx="4" fill="' + fill + '" fill-opacity="0.88"></rect>' +
        '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + txtY.toFixed(1) +
        '" text-anchor="middle" fill="' + txtFill + '" font-size="10.5" font-weight="600">' +
        esc(row.text) + '</text>' +
        '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (h - 10) +
        '" text-anchor="middle" fill="#b9b3cc" font-size="10.5">' +
        esc(row.label) + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '">' +
      '<title>' + esc(label) + '</title>' + parts + '</svg>';
  }

  function dualBarChart(rows, label, colorA, colorB) {
    if (!rows || !rows.length) return '';
    var box = chartBox(360, 180, activeBarMeasure(), 240);
    var w = box.w;
    var h = box.h;
    var padT = 22;
    var padB = 34;
    var groupGap = 12;
    var innerGap = 3;
    var max = 0;
    rows.forEach(function (r) {
      if ((r.a || 0) > max) max = r.a;
      if ((r.b || 0) > max) max = r.b;
    });
    if (max <= 0) max = 1;
    var innerW = w - 12;
    var groupW = (innerW - groupGap * (rows.length - 1)) / rows.length;
    var barW = Math.max(6, (groupW - innerGap) / 2);
    var innerH = h - padT - padB;
    var parts = rows.map(function (r, i) {
      var gx = 6 + i * (groupW + groupGap);
      var a = Number(r.a) || 0;
      var b = Number(r.b) || 0;
      var ah = a > 0 ? Math.max(3, (a / max) * innerH) : 0;
      var bh = b > 0 ? Math.max(3, (b / max) * innerH) : 0;
      var ay = padT + innerH - ah;
      var by = padT + innerH - bh;
      return '<rect x="' + gx.toFixed(1) + '" y="' + ay.toFixed(1) + '" width="' + barW.toFixed(1) +
        '" height="' + ah.toFixed(1) + '" rx="3" fill="' + colorA + '"></rect>' +
        (r.textA ? '<text x="' + (gx + barW / 2).toFixed(1) + '" y="' + Math.max(12, ay - 4).toFixed(1) +
        '" text-anchor="middle" fill="' + colorA + '" font-size="9.5" font-weight="600">' + esc(r.textA) + '</text>' : '') +
        '<rect x="' + (gx + barW + innerGap).toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) +
        '" height="' + bh.toFixed(1) + '" rx="3" fill="' + colorB + '"></rect>' +
        (r.textB ? '<text x="' + (gx + barW + innerGap + barW / 2).toFixed(1) + '" y="' + Math.max(12, by - 4).toFixed(1) +
        '" text-anchor="middle" fill="' + colorB + '" font-size="9.5" font-weight="600">' + esc(r.textB) + '</text>' : '') +
        '<text x="' + (gx + groupW / 2).toFixed(1) + '" y="' + (h - 10) +
        '" text-anchor="middle" fill="#b9b3cc" font-size="10.5">' + esc(r.label) + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '">' +
      '<title>' + esc(label) + '</title>' + parts + '</svg>';
  }

  function weekRows(month) {
    var start = month.month + '-01';
    var end = month.as_of || monthEnd(month.month);
    if (end < start) end = start;
    if (end.slice(0, 7) !== month.month) end = monthEnd(month.month);
    var weeks = weeksCovering(start, end);
    var pct = isFinite(Number(month.fee_pct)) ? Number(month.fee_pct) : 13;
    return weeks.map(function (week) {
      var grossC = 0;
      var feeC = 0;
      var fuelC = 0;
      var otherC = 0;
      var miles = 0;
      var dead = 0;
      var count = 0;
      (month.loads || []).forEach(function (load) {
        if (!load.date || load.date < week.start || load.date > week.end) return;
        var g = isFinite(Number(load.gross)) ? Number(load.gross) : 0;
        grossC += cents(g);
        feeC += cents(roundMoney(g * pct / 100));
        miles += isFinite(Number(load.loaded_mi)) ? Number(load.loaded_mi) : 0;
        var em = ledgerEmpty(load).mi;
        if (em != null) dead += em;
        count += 1;
      });
      (month.expenses || []).forEach(function (exp) {
        if (!exp.date || exp.date < week.start || exp.date > week.end) return;
        var amt = isFinite(Number(exp.amount)) ? Number(exp.amount) : 0;
        if (catKey(exp.category) === 'fuel') fuelC += cents(amt);
        else otherC += cents(amt);
      });
      var gross = grossC / 100;
      var net = (grossC - feeC - fuelC - otherC) / 100;
      var allMi = miles + dead;
      return {
        label: rangeLabel(week.start, week.end),
        start: week.start,
        end: week.end,
        gross: gross,
        net: net,
        miles: miles,
        deadMi: dead,
        allMi: allMi,
        count: count,
        rpm: miles > 0 ? gross / miles : null,
        allRpm: allMi > 0 ? gross / allMi : null,
        text: money(gross),
        value: gross,
        feePct: pct
      };
    });
  }

  function weeksForLoads(loads, start, end, expenses, feePct) {
    var weeks = weeksCovering(start, end);
    var pct = feePct != null ? feePct : 13;
    return weeks.map(function (week) {
      var grossC = 0;
      var feeC = 0;
      var fuelC = 0;
      var otherC = 0;
      var miles = 0;
      var dead = 0;
      var count = 0;
      loads.forEach(function (load) {
        if (!load.date || load.date < week.start || load.date > week.end) return;
        var g = isFinite(Number(load.gross)) ? Number(load.gross) : 0;
        grossC += cents(g);
        feeC += cents(roundMoney(g * pct / 100));
        miles += isFinite(Number(load.loaded_mi)) ? Number(load.loaded_mi) : 0;
        var em = ledgerEmpty(load).mi;
        if (em != null) dead += em;
        count += 1;
      });
      (expenses || []).forEach(function (exp) {
        if (!exp.date || exp.date < week.start || exp.date > week.end) return;
        var amt = isFinite(Number(exp.amount)) ? Number(exp.amount) : 0;
        if (catKey(exp.category) === 'fuel') fuelC += cents(amt);
        else otherC += cents(amt);
      });
      var gross = grossC / 100;
      var net = (grossC - feeC - fuelC - otherC) / 100;
      var allMi = miles + dead;
      return {
        label: rangeLabel(week.start, week.end),
        start: week.start,
        end: week.end,
        gross: gross,
        net: net,
        miles: miles,
        deadMi: dead,
        allMi: allMi,
        count: count,
        rpm: miles > 0 ? gross / miles : null,
        allRpm: allMi > 0 ? gross / allMi : null,
        text: money(gross),
        value: gross
      };
    });
  }

  function shortMd(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    return Number(p[1]) + '/' + Number(p[2]);
  }

  function wfSumLine(rows) {
    if (!rows.length || !rows.every(function (r) { return r.wf; })) return '';
    var tot = 0, tdays = 0;
    rows.forEach(function (r) { tot += Number(r.net) || 0; tdays += Number(r.days) || 0; });
    var anyEst = rows.some(function (r) { return r.est; });
    return '<p class="chart-callout">All ' + rows.length + ' loads: net total <strong>' + searchMoney(Math.round(tot)) + (anyEst ? ' EST' : '') + '</strong> | avg ' +
      searchMoney(Math.round(tot / rows.length)) + ' per load | ' + (tdays > 0 ? searchMoney(Math.round(tot / tdays)) + '/d' : 'n/a') + '</p>';
  }

  function renderLoadProfit(entries) {
    if (!entries || !entries.length) return '';
    var rows = entries.map(function (entry) {
      var load = entry.load;
      var sc = scoreLedgerLoad(load, entry.pct);
      var loaded = sc.miles || 0;
      var dead = sc.emp && sc.emp.mi != null && isFinite(Number(sc.emp.mi)) ? Number(sc.emp.mi) : 0;
      var lane = laneAscii(load.lane) || [load.pickup_place, load.drop_place].filter(Boolean).join(' to ');
      return {
        id: loadId(load),
        title: load.desc || load.load_no || 'Load',
        lane: lane,
        date: load.pickup_date || load.date,
        label: shortMd(load.pickup_date || load.date),
        loaded: loaded,
        dead: dead,
        days: sc.days || 1,
        net: sc.netVal,
        perDay: sc.netPerDay,
        est: sc.wf ? sc.wf.est : !sc.usedActualFuel,
        wf: !!sc.wf
      };
    });
    var chartRows = rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); }).map(function (r) {
      return { label: r.label, value: Math.round(r.net || 0), text: searchMoney(Math.round(r.net || 0)) };
    });
    var best = rows.reduce(function (a, b) { return (b.perDay || -Infinity) > (a.perDay || -Infinity) ? b : a; }, rows[0]);
    var avg = rows.reduce(function (s, r) { return s + (Number(r.perDay) || 0); }, 0) / rows.length;
    var G = window.BlackRamGallery;
    var table = rows.map(function (r) {
      var netCls = (r.net || 0) < 0 ? 'neg' : 'pos';
      var photo = G && G.photoFor ? G.photoFor({ load_no: r.id, date: r.date, desc: r.title }) : null;
      var galId = photo ? photo.id : '';
      var media;
      if (photo && photo.hasPhoto && photo.src) {
        media = '<img src="' + esc(photo.src) + '" alt="' + esc(photo.desc || r.title) + '" width="1600" height="900" loading="lazy" decoding="async">';
      } else {
        media = '<span class="rp-pr-ph"><span>No photo</span><small>3D in Delivered loads</small></span>';
      }
      var picLabel = 'Open ' + (r.title || 'this load') + ' in Delivered loads';
      return '<div class="rp-pr-row">' +
        '<button type="button" class="rp-pr-pic" data-rp-gal="' + esc(String(galId || r.id)) + '" aria-label="' + esc(picLabel) + '">' + media + '</button>' +
        '<button type="button" class="rp-pr-body" data-rp-load="' + esc(r.id) + '" aria-label="' + esc(r.title + ', net ' + searchMoney(Math.round(r.net || 0)) + '. Show the load card') + '">' +
        '<span class="rp-pr-t">' + esc(r.title) + '</span>' +
        '<b class="' + netCls + '">' + searchMoney(Math.round(r.net || 0)) + (r.est ? ' <span class="est">EST</span>' : '') + '</b></button></div>';
    }).join('');
    return '<details class="rp-fold rp-profit" id="rp-profit"><summary>Profit by load</summary>' +
      signedBarChart(chartRows, 'Net EST by load') +
      '<p class="chart-callout">Best per day: <strong>' + esc(best.title) + '</strong> (' + searchMoney(Math.round(best.perDay || 0)) + '/d' + (best.est ? ' EST' : '') + ') | Avg ' + searchMoney(Math.round(avg)) + '/d</p>' +
      wfSumLine(rows) +
      '<div class="rp-pr-list">' + table + '</div>' +
      '</details>';
  }

  function fillProfitPhotos(root) {
    if (!root) return;
    var G = window.BlackRamGallery;
    if (!G || !G.photoFor) return;
    root.querySelectorAll('.rp-pr-row').forEach(function (row) {
      var body = row.querySelector('[data-rp-load]');
      var pic = row.querySelector('.rp-pr-pic');
      if (!body || !pic) return;
      var photo = G.photoFor({ load_no: body.getAttribute('data-rp-load') });
      if (!photo) return;
      pic.setAttribute('data-rp-gal', String(photo.id));
      if (photo.hasPhoto && photo.src) {
        if (!pic.querySelector('img') || pic.querySelector('img').getAttribute('src') !== photo.src) {
          pic.innerHTML = '<img src="' + esc(photo.src) + '" alt="' + esc(photo.desc || '') + '" width="1600" height="900" loading="lazy" decoding="async">';
        }
      }
    });
  }

  function bindLoadProfit(root) {
    if (!root) return;
    root.querySelectorAll('[data-rp-load]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-rp-load');
        var card = root.querySelector('article.load[data-load-id="' + id + '"]');
        if (!card) return;
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        card.classList.add('rp-pr-hi');
        setTimeout(function () { card.classList.remove('rp-pr-hi'); }, 1600);
      });
    });
    root.querySelectorAll('.rp-pr-pic').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var G = window.BlackRamGallery;
        var q = btn.getAttribute('data-rp-gal');
        if (G && G.open) G.open(q);
      });
    });
    var G = window.BlackRamGallery;
    if (G && G.whenReady) G.whenReady(function () { fillProfitPhotos(root); });
    else fillProfitPhotos(root);
  }

  function renderReportsCharts(feed, month, months, all, fig) {
    var canWeekly = !all && !!month;
    var canMonthly = months && months.length >= 2;
    if (!canWeekly && !canMonthly) return '';
    var mode = all ? 'monthly' : (state.reportChartMode === 'monthly' && canMonthly ? 'monthly' : 'weekly');
    var series = [];
    var scopeLabel = '';
    if (mode === 'weekly') {
      series = weekRows(month).filter(function (w) {
        return w.count > 0 || w.net !== 0 || w.miles > 0;
      });
      if (!series.length) series = weekRows(month);
      scopeLabel = monthTitle(month.month) + ' by week';
    } else {
      series = months.map(function (m) {
        var f = monthFigures(m);
        var dead = f.deadMi || 0;
        var allMi = f.loadedMi + dead;
        return {
          label: shortMonth(m.month),
          gross: f.gross,
          net: f.net,
          miles: f.loadedMi,
          deadMi: dead,
          allMi: allMi,
          rpm: f.loadedMi > 0 ? f.gross / f.loadedMi : null,
          allRpm: allMi > 0 ? f.gross / allMi : null
        };
      });
      scopeLabel = 'Monthly comparison';
    }
    if (!series.length) return '';

    var netRows = series.map(function (s) {
      return { label: s.label, value: Math.round(s.net), text: searchMoney(Math.round(s.net)) };
    });
    var bestNet = series.reduce(function (a, b) { return b.net > a.net ? b : a; }, series[0]);
    var netCallout = 'Best: <strong>' + esc(bestNet.label) + '</strong> (' + money(bestNet.net) + ' net) | Period total ' + money(fig.net);

    var rpmSeries = series.filter(function (s) { return s.rpm != null || s.allRpm != null; });
    var rpmHtml = '';
    if (rpmSeries.length) {
      var rpmRows = rpmSeries.map(function (s) {
        return {
          label: s.label,
          a: s.rpm || 0,
          b: s.allRpm || 0,
          textA: s.rpm != null ? '$' + s.rpm.toFixed(2) : '',
          textB: s.allRpm != null ? '$' + s.allRpm.toFixed(2) : ''
        };
      });
      var avgAllMi = fig.deadMi != null && (fig.loadedMi + fig.deadMi) > 0 ? fig.gross / (fig.loadedMi + fig.deadMi) : null;
      rpmHtml = '<div class="chart"><h3>Per-mile rate ($/mi)</h3>' +
        '<div class="chart-legend">' +
          '<span><i style="background:#a78bfa"></i>Loaded $/mi</span>' +
          '<span><i style="background:#F2C94C"></i>All-mi $/mi</span>' +
        '</div>' +
        dualBarChart(rpmRows, 'Loaded vs all-miles rate per mile', '#a78bfa', '#F2C94C') +
        '<p class="chart-callout">Period avg: <strong>' + (fig.perLoaded != null ? rpm(fig.perLoaded) : 'n/a') + '</strong> loaded' +
        (avgAllMi != null ? ' | <strong>' + rpm(avgAllMi) + '</strong> all-miles' : '') + '</p></div>';
    }

    var miRows = series.map(function (s) {
      return {
        label: s.label,
        a: Math.round(s.miles),
        b: Math.round(s.deadMi),
        textA: s.miles > 0 ? plainNum(Math.round(s.miles), 0) : '',
        textB: s.deadMi > 0 ? plainNum(Math.round(s.deadMi), 0) : ''
      };
    });
    var totLoaded = fig.loadedMi || 0;
    var totDead = fig.deadMi || 0;
    var totAll = totLoaded + totDead;
    var dhPct = totAll > 0 ? Math.round((totDead / totAll) * 100) : 0;
    var miHtml = '<div class="chart"><h3>Miles (loaded vs deadhead)</h3>' +
      '<div class="chart-legend">' +
        '<span><i style="background:#a78bfa"></i>Loaded mi</span>' +
        '<span><i style="background:#94a3b8"></i>Deadhead mi</span>' +
      '</div>' +
      dualBarChart(miRows, 'Loaded vs deadhead miles', '#a78bfa', '#94a3b8') +
      '<p class="chart-callout"><strong>' + plainNum(Math.round(totLoaded), 0) + ' mi</strong> loaded | ' +
      plainNum(Math.round(totDead), 0) + ' mi deadhead (' + dhPct + '% empty)</p></div>';

    var switcher = (!all && canMonthly)
      ? '<div class="chart-mode-btns" role="group" aria-label="Chart time grouping">' +
          '<button type="button" data-chart-mode="weekly" aria-pressed="' + (mode === 'weekly' ? 'true' : 'false') + '">Weekly</button>' +
          '<button type="button" data-chart-mode="monthly" aria-pressed="' + (mode === 'monthly' ? 'true' : 'false') + '">Monthly</button>' +
        '</div>'
      : '';

    var periodLines = series.map(function (s) {
      return '<div class="rp-line"><span class="rp-line-name">' + esc(s.label) + '</span><b class="brm-amt">' + money(s.net) + '</b></div>';
    }).join('');
    return '<section class="rp-block">' +
      '<div class="rp-block-h"><h2 class="sec">' + esc(scopeLabel) + '</h2>' + switcher + '</div>' +
      '<div class="rp-lines">' + periodLines + '</div>' +
      '<details class="rp-fold"><summary>Charts</summary>' +
      '<div class="chart"><h3>Net kept</h3>' +
        signedBarChart(netRows, 'Net kept by ' + (mode === 'weekly' ? 'week' : 'month')) +
        '<p class="chart-callout">' + netCallout + '</p></div>' +
      rpmHtml + miHtml +
      '</details></section>';
  }

  function bindReportChartToggle(root) {
    (root || document).querySelectorAll('[data-chart-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.reportChartMode = btn.getAttribute('data-chart-mode') || 'weekly';
        renderReports();
      });
    });
  }

  function renderKpis() {
    var root = $('kpis-root');
    var feed = viewFeed();
    var months = feed ? sortedMonths(feed) : [];
    if (!months.length) {
      root.innerHTML = state.error ? '<p class="fine">' + esc(state.error) + '</p>' : loadingSkeletonHtml('Loading KPIs');
      return;
    }
    var all = viewingAll(feed);
    var month = all ? null : activeMonth(feed);
    var fig = all ? allTimeFigures(months) : monthFigures(month);
    var s = settings();
    var asOf = all ? fig.end : (month.as_of && month.as_of.slice(0, 7) === month.month ? month.as_of : monthEnd(month.month));
    var periodStart = all ? fig.start : (month.month + '-01');
    var days = daysInclusive(periodStart, asOf);
    var usedLoads = all ? fig.entries.map(function (entry) { return entry.load; }) : (month.loads || []);
    var used = all ? (function () {
      var seen = {};
      usedLoads.forEach(function (load) {
        if (!load.date) return;
        var end = load.delivery_date || load.date;
        if (end < load.date) end = load.date;
        eachDate(load.date, end, function (day) {
          if (day >= periodStart && day <= asOf) seen[day] = true;
        });
      });
      return Object.keys(seen).length;
    })() : utilizedDays(month, asOf);
    var bills = monthlyBills(s);
    var monthlyFixed = bills.total;
    var fixed = all ? roundMoney(monthlyFixed * months.length) : monthlyFixed;
    var loadCount = all ? fig.entries.length : fig.loads.length;
    var weeks = days > 0 ? days / 7 : 0;
    var loadsPerWeek = weeks > 0 ? loadCount / weeks : null;
    var margin = fig.gross > 0 ? fig.net / fig.gross : null;
    var fuelPer = fig.loadedMi > 0 ? fig.fuel / fig.loadedMi : null;
    var allMiles = fig.deadMi == null ? null : fig.loadedMi + fig.deadMi;
    var deadPct = allMiles ? fig.deadMi / allMiles : null;
    var perAll = allMiles ? fig.gross / allMiles : null;

    var be;
    if (monthlyFixed <= 0) {
      be = need('Break-even', 'Set the trailer payment or insurance on Rate Check. Fixed costs are $0, so there is no monthly target yet.');
    } else {
      var ratio = fixed > 0 ? fig.net / fixed : 0;
      var width = Math.max(0, Math.min(100, ratio * 100));
      var headline = ratio >= 1 ? 'Past break-even' : money(roundMoney(fixed - fig.net)) + ' still to cover';
      var ins = s.insurance <= 0
        ? '<p class="fine">Insurance is $0 <span class="flag">Set this</span>. This target is the trailer payment until insurance is entered, so break-even is understated.</p>'
        : '';
      var fixedCopy = all
        ? (money(fig.net) + ' net vs ' + money(fixed) + ' fixed across ' + months.length +
          (months.length === 1 ? ' month' : ' months') + ' (' + money(monthlyFixed) + '/mo, ' +
          Math.round(ratio * 100) + '%).')
        : (money(fig.net) + ' net vs ' + money(fixed) + ' fixed (' +
          Math.round(ratio * 100) + '%). Trailer ' + money(s.trailer) + ' + insurance ' + money(s.insurance) +
          ' + truck ' + money(s.otherFixed) + (bills.otherMo ? ' + other monthly ' + money(bills.otherMo) : '') +
          ' (same bills as Targets; Truckstop Freight Match $42 is a company bill, charged 11/14 to AmEx ...8008).');
      be = '<section class="big"><div class="kicker">Break-even | ' +
        esc(all ? 'All time' : monthTitle(month.month)) + '</div>' +
        '<span class="n phrase">' + esc(headline) + '</span>' +
        '<p class="sub">' + fixedCopy + '</p>' +
        '<div class="track" role="meter" aria-label="Progress toward break-even" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        Math.round(width) + '"><span style="width:' + width.toFixed(1) + '%"></span></div>' + ins + '</section>';
    }

    tileCtx.kpis = { entries: usedLoads.map(function (l) { return { load: l, pct: all ? (fig.entries.filter(function (e) { return e.load === l; })[0] || {}).pct : fig.feePct }; }), expenses: all ? fig.expenses : (month.expenses || []),
      label: (all ? 'All time' : monthTitle(month.month)) + ', ' + formatDay(periodStart) + ' - ' + formatDay(asOf), from: periodStart, to: asOf };
    var hasL = loadCount > 0;
    var cards =
      metric(fig.perLoaded == null ? '--' : rpm(fig.perLoaded), 'Revenue / loaded mile', plainNum(fig.loadedMi, 2) + ' loaded mi', false, hasL ? ['kp', 'rpm'] : null) +
      (perAll == null
        ? metric('Not enough data', 'Revenue / all-miles', 'Deadhead miles are not on the feed yet.', true)
        : metric(rpm(perAll), 'Revenue / all-miles', plainNum(allMiles, 1) + ' all-miles', false, ['kp', 'allmi'])) +
      (deadPct == null
        ? metric('Not enough data', 'Deadhead %', 'No deadhead miles recorded on these loads.', true)
        : metric((deadPct * 100).toFixed(1) + '%', 'Deadhead', plainNum(fig.deadMi, 1) + ' empty mi', false, ['kp', 'dead'])) +
      metric(loadsPerWeek == null ? '--' : loadsPerWeek.toFixed(1), 'Loads per week', loadCount + ' loads / ' + days + ' days', false, hasL ? ['kp', 'lpw'] : null) +
      metric(days ? Math.round(used / days * 100) + '%' : '--', 'Truck utilization', used + ' days with a load of ' + days, false, days ? ['kp', 'util'] : null) +
      metric(margin == null ? '--' : (margin * 100).toFixed(1) + '%', 'Net margin', money(fig.net) + ' of ' + money(fig.gross), false, margin == null ? null : ['kp', 'margin']) +
      metric(fuelPer == null ? '--' : rpm(fuelPer), 'Fuel per loaded mile', fig.deadMi == null ? 'All-miles fuel rate needs deadhead' : 'Loaded miles only in this label', false, fuelPer == null ? null : ['kp', 'fuelmi']) +
      metric(money0(fig.fees), 'Totni fees paid (historical)', (fig.feePct == null ? 'Mixed rates' : plainNum(fig.feePct, 2).replace(/\.00$/, '') + '%') + ' | through ' + formatDay(asOf), false, hasL ? ['kp', 'fees'] : null) +
      (all && fig.pay ? metric(money(fig.pay.received), 'Collected', 'Settlements received', false, ['kp', 'collected']) : '') +
      (all && fig.pay ? metric((fig.pay.owedEst ? '<span class="est">EST</span> ' : '') + money(fig.pay.owed), 'Still owed', fig.pay.detail, false, ['kp', 'owed']) : '');

    var weeksData = all ? weeksForLoads(usedLoads, periodStart, asOf, fig.expenses, fig.feePct) : weekRows(month);
    var wow = '';
    if (weeksData.length < 2) {
      wow = '<h2 class="sec">Week over week</h2>' + need('Not enough data', 'This month does not cover two weeks yet.');
    } else {
      var last = weeksData[weeksData.length - 1];
      var prev = weeksData[weeksData.length - 2];
      var delta = last.gross - prev.gross;
      var withLoads = weeksData.filter(function (row) { return row.count > 0; });
      var grossChart = '<div class="chart"><h3>Gross by week</h3>' +
        barChart(weeksData, 'Weekly gross') +
        '<p class="chart-callout">' + esc(last.label) + ' <strong>' + money(last.gross) + '</strong> | prior ' + esc(prev.label) + ' ' +
        money(prev.gross) + ' (' + (delta >= 0 ? '+' : '-') + money(Math.abs(delta)) + ')</p></div>';
      var weekNetRows = weeksData.map(function (w) {
        return { label: w.label, value: Math.round(w.net || 0), text: searchMoney(Math.round(w.net || 0)) };
      });
      var weekNetChart = '<div class="chart"><h3>Net kept by week</h3>' +
        signedBarChart(weekNetRows, 'Weekly net kept') + '</div>';
      var weekMilesRows = weeksData.map(function (w) {
        return {
          label: w.label,
          a: Math.round(w.miles || 0),
          b: Math.round(w.deadMi || 0),
          textA: w.miles > 0 ? plainNum(Math.round(w.miles), 0) : '',
          textB: w.deadMi > 0 ? plainNum(Math.round(w.deadMi), 0) : ''
        };
      });
      var weekMilesChart = '<div class="chart"><h3>Miles by week (loaded vs deadhead)</h3>' +
        '<div class="chart-legend"><span><i style="background:#a78bfa"></i>Loaded</span><span><i style="background:#94a3b8"></i>Deadhead</span></div>' +
        dualBarChart(weekMilesRows, 'Weekly loaded vs deadhead miles', '#a78bfa', '#94a3b8') + '</div>';
      var rateBlock;
      if (withLoads.length < 2) {
        rateBlock = need('Not enough data', 'Only one week has loads, so revenue per mile cannot be compared week over week yet.');
      } else {
        var rateRows = weeksData.filter(function (row) { return row.rpm != null; }).map(function (row) {
          return { label: row.label, value: row.rpm, text: '$' + row.rpm.toFixed(2) };
        });
        rateBlock = '<div class="chart"><h3>$ per loaded mile by week</h3>' +
          barChart(rateRows, 'Weekly revenue per loaded mile') + '</div>';
      }
      var weekLines = weeksData.map(function (w) {
        return '<div class="rp-line"><span class="rp-line-name">' + esc(w.label) + '</span><b class="brm-amt">' + money(w.net || 0) + '</b></div>';
      }).join('');
      wow = '<h2 class="sec">Week over week</h2><div class="rp-lines">' + weekLines + '</div>' +
        '<details class="rp-fold"><summary>Charts</summary>' + grossChart + weekNetChart + rateBlock + weekMilesChart + '</details>';
    }

    var months = sortedMonths(feed);
    var mom;
    if (months.length < 2) {
      mom = '<h2 class="sec">Month over month</h2>' +
        need('Not enough data', 'Only one month is in the feed. The next monthly update adds this comparison.');
    } else {
      var rows = months.map(function (item) {
        var f = monthFigures(item);
        return { label: shortMonth(item.month), value: f.gross, text: money(f.gross), net: f.net, miles: f.loadedMi, deadMi: f.deadMi || 0 };
      });
      var a = rows[rows.length - 2];
      var b = rows[rows.length - 1];
      var netDelta = b.net - a.net;
      var mNetRows = rows.map(function (r) {
        return { label: r.label, value: Math.round(r.net), text: searchMoney(Math.round(r.net)) };
      });
      var mMiRows = rows.map(function (r) {
        return { label: r.label, a: Math.round(r.miles), b: Math.round(r.deadMi), textA: plainNum(Math.round(r.miles), 0), textB: plainNum(Math.round(r.deadMi), 0) };
      });
      var monthLines = rows.map(function (r) {
        return '<div class="rp-line"><span class="rp-line-name">' + esc(r.label) + '</span><b class="brm-amt">' + money(r.net) + '</b></div>';
      }).join('');
      mom = '<h2 class="sec">Month over month</h2><div class="rp-lines">' + monthLines + '</div>' +
        '<details class="rp-fold"><summary>Charts</summary><div class="chart"><h3>Gross by month</h3>' +
        barChart(rows, 'Monthly gross') +
        '<p class="chart-callout">' + esc(b.label) + ' net <strong>' + money(b.net) + '</strong> vs ' + esc(a.label) + ' ' + money(a.net) +
        ' (' + (netDelta >= 0 ? '+' : '-') + money(Math.abs(netDelta)) + ')</p></div>' +
        '<div class="chart"><h3>Net kept by month</h3>' + signedBarChart(mNetRows, 'Monthly net kept') + '</div>' +
        '<div class="chart"><h3>Miles by month</h3>' +
        '<div class="chart-legend"><span><i style="background:#a78bfa"></i>Loaded</span><span><i style="background:#94a3b8"></i>Deadhead</span></div>' +
        dualBarChart(mMiRows, 'Monthly loaded vs deadhead miles', '#a78bfa', '#94a3b8') + '</div></details>';
    }

    var periodLabel = all
      ? ('All time | ' + formatDay(fig.start) + ' - ' + formatDay(fig.end))
      : (monthTitle(month.month) + ' through ' + formatDay(asOf));
    root.innerHTML =
      '<details class="rp-fold"><summary>Updated</summary><p class="fine" id="kpi-stamp">' + esc(statusLine(feed)) + ' | ' + esc(periodLabel) + '</p></details>' +
      monthSwitcher(feed) +
      be + '<details class="rp-fold"><summary>How break-even is counted</summary>' + fixedCostNote(feed) + '</details><div class="stats">' + cards + '</div>' + wow + mom;
    bindMonthSwitch(root);
    syncMeasuredChart('kpi', '#kpis-root .chart svg', 0, renderKpis);
  }


  function rememberSearches(data) {
    var savedAt = Date.now();
    try {
      localStorage.setItem(SEARCH_CACHE_KEY, JSON.stringify({ savedAt: savedAt, data: data }));
    } catch (err) { /* private mode */ }
    return savedAt;
  }

  function recallSearches() {
    try {
      var raw = localStorage.getItem(SEARCH_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function applySearches(data, meta) {
    state.searches = data;
    state.searchOffline = !!(meta && meta.offline);
    state.searchSavedAt = (meta && meta.savedAt) || null;
    state.searchError = '';
    syncSeenLoads(data);
    refreshDeadheads();
  }

  function searchUpdatedText() {
    var when = '';
    if (state.searches && (state.searches.scanned_at || state.searches.as_of)) {
      when = state.searches.scanned_at || state.searches.as_of;
    } else if (state.searchSavedAt) when = formatStamp(state.searchSavedAt);
    if (state.searchRefreshing) return 'Updating...';
    if (!when) return 'Last scan: --';
    var text = 'Last scan: ' + when;
    if (state.searchOffline) text += ' / offline copy';
    text += ' | ' + APP_VERSION;
    return text;
  }

  function setSearchRefreshing(on) {
    state.searchRefreshing = !!on;
    var spin = $('search-spinner');
    var stamp = $('search-updated-text') || $('search-updated');
    var btn = $('search-refresh-btn');
    if (spin) spin.hidden = !on;
    if (stamp) stamp.textContent = searchUpdatedText();
    if (btn) {
      btn.disabled = false;
      if (on) {
        btn.setAttribute('aria-busy', 'true');
        btn.setAttribute('aria-label', 'Tap again to cancel');
        btn.setAttribute('title', 'Tap again to cancel');
      } else {
        btn.removeAttribute('aria-busy');
      }
    }
    if (typeof updateAppbar === 'function') updateAppbar();
  }

  function cancelSearchRefresh() {
    abortOp('searches');
    state.searchCancel = true;
    state.searchInflight = null;
    setSearchRefreshing(false);
    if (window.BlackRamPullBar && BlackRamPullBar.toast) BlackRamPullBar.toast('Cancelled', '', null, 2400);
  }
  function refreshSearches() {
    if (state.searchInflight) return state.searchInflight;
    state.searchCancel = false;
    setSearchRefreshing(true);
    // Cache-bust so the phone gets the newest saved scan, not a stale copy.
    // This only reloads data/load_searches.json. It does not start a new board search.
    // no-store plus the cache-bust query so a new scan shows without a version bump.
    var url = 'data/load_searches.json?t=' + Date.now();
    state.searchInflight = fetchTimed(url, { cache: 'no-store', abortKey: 'searches' }, 15000).then(function (res) {
      if (!res.ok) throw new Error('Load Boards responded ' + res.status);
      var fromCache = res.headers.get('X-Feed-Cache') === '1';
      return res.json().then(function (data) {
        return { data: data, fromCache: fromCache };
      });
    }).then(function (pack) {
      if (!pack.data || !pack.data.loads) throw new Error('Load Boards feed has no loads');
      if (state.searchesFromStream && state.searches && state.searches.as_of && pack.data.as_of &&
          String(pack.data.as_of) < String(state.searches.as_of)) {
        return; // v233: Pages has not caught up with the streamed pull yet; keep the newer loads
      }
      if (pack.fromCache) {
        var prev = recallSearches();
        applySearches(pack.data, { offline: true, savedAt: prev && prev.savedAt });
      } else {
        applySearches(pack.data, { offline: false, savedAt: rememberSearches(pack.data) });
      }
    }).catch(function (err) {
      if (state.searchCancel || isAbortErr(err)) return;
      var cached = recallSearches();
      if (cached && cached.data) {
        applySearches(cached.data, { offline: true, savedAt: cached.savedAt });
      } else {
        state.searchError = 'Could not load the latest scan.';
        if (state.tab === 'searches') renderSearches();
      }
    }).then(function () {
      if (state.searchCancel) return;
      state.searchInflight = null;
      setSearchRefreshing(false);
      try { document.dispatchEvent(new CustomEvent('blackram:data', { detail: { kind: 'searches' } })); } catch (err) { /* old browser */ }
      if (state.tab === 'searches') {
        var stamp = $('search-updated-text') || $('search-updated');
        if (stamp) stamp.textContent = searchUpdatedText();
        var spin = $('search-spinner');
        if (spin) spin.hidden = true;
      }
    });
    return state.searchInflight;
  }

  function searchMoney(n) {
    if (n == null || !isFinite(n)) return 'n/a';
    var abs = Math.abs(n);
    var body = abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    var neg = n < 0 && body !== '0';
    return (neg ? '-$' : '$') + body;
  }

  var PER_HOUR_MPH = 50;
  var LOAD_UNLOAD_HOURS = 2;

  var MILES_PER_DAY = 550;
  var HOS_HOURS_PER_DAY = 11;
  var MIN_NET_PER_DAY = 300;
  var GEO_CACHE_KEY = 'blackram_geocode_cache_v1';
  var ROUTE_CACHE_KEY = 'blackram_route_cache_v1';
  var CIRCUITY = 1.2;
  var EARTH_MI = 3958.7613;
  var OSRM_URL = 'https://router.project-osrm.org/route/v1/driving/';
  var PHOTON_URL = 'https://photon.komoot.io/api/';
  var PHOTON_REV = 'https://photon.komoot.io/reverse';
  var NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

  function formatDays(n) {
    if (n == null || !isFinite(Number(n))) return 'n/a';
    var v = Math.round(Number(n) * 2) / 2;
    return v.toFixed(v % 1 === 0 ? 0 : 1);
  }

  function ceilHalfDay(n) {
    if (n == null || !isFinite(Number(n)) || Number(n) <= 0) return null;
    return Math.round(Math.ceil(Number(n) * 2 - 1e-9) * 10 / 2) / 10;
  }

  function daysFromMiles(loaded, dead, nLoads) {
    var total = (Number(loaded) || 0) + (Number(dead) || 0);
    if (total <= 0) return null;
    var n = nLoads && nLoads > 0 ? nLoads : 1;
    return ceilHalfDay(total / MILES_PER_DAY + (LOAD_UNLOAD_HOURS * n) / 24);
  }

  function elapsedHours(miles) {
    miles = Number(miles) || 0;
    if (miles <= 0) return 0;
    var full = Math.floor(miles / MILES_PER_DAY);
    var rem = miles - full * MILES_PER_DAY;
    return full * 24 + rem / PER_HOUR_MPH;
  }

  function scanYear() {
    var stamp = state.searches && (state.searches.scanned_at || state.searches.as_of);
    var m = stamp && String(stamp).match(/(20\d{2})/);
    return m ? Number(m[1]) : 2026;
  }

  function parseOneDate(text, year, defaultHour, defaultMinute) {
    if (!text) return null;
    var m = String(text).match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?:\s*,?\s*(\d{1,2}):(\d{2})\s*(AM|PM))?/i);
    if (!m) return null;
    var month = Number(m[1]), day = Number(m[2]);
    var yr = year;
    if (m[3]) {
      yr = Number(m[3]);
      if (yr < 100) yr += 2000;
    }
    var hour = defaultHour, minute = defaultMinute;
    if (m[4]) {
      hour = Number(m[4]);
      minute = Number(m[5]);
      var ap = (m[6] || '').toUpperCase();
      if (ap === 'PM' && hour < 12) hour += 12;
      if (ap === 'AM' && hour === 12) hour = 0;
    }
    var d = new Date(yr, month - 1, day, hour, minute, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  function parseWindow(text, year) {
    var s = String(text || '').trim();
    if (!s || /not available/i.test(s)) return null;
    var ships = s.match(/ships\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i);
    if (ships) {
      var a = parseOneDate(ships[1], year, 0, 0);
      var b = parseOneDate(ships[1], year, 23, 59);
      return a && b ? [a, b] : null;
    }
    var orParts = s.split(/\s+or\s+/i);
    if (orParts.length >= 2) {
      var first = parseOneDate(orParts[0], year, 0, 0);
      var last = parseOneDate(orParts[orParts.length - 1], year, 23, 59);
      return first && last ? [first, last] : null;
    }
    var parts = s.split(/\s*-\s*/);
    if (parts.length >= 2) {
      var start = parseOneDate(parts[0], year, 0, 0);
      var end = parseOneDate(parts[1], year, 23, 59);
      return start && end ? [start, end] : null;
    }
    var one = parseOneDate(s, year, 0, 0);
    if (!one) return null;
    var endOne = parseOneDate(s, year, 23, 59);
    return [one, endOne];
  }

  function calendarSpanDays(start, end) {
    if (!start || !end) return null;
    var a = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    var b = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
    if (b < a) return null;
    return (b - a) / 86400000 + 1;
  }

  function windowForcedDays(pickupWindow, dropWindow, year, loaded, dead, nLoads) {
    var pu = parseWindow(pickupWindow, year);
    var dr = parseWindow(dropWindow, year);
    if (!pu && !dr) return null;
    var dhH = elapsedHours(dead);
    var ldH = elapsedHours(loaded) + LOAD_UNLOAD_HOURS * (nLoads && nLoads > 0 ? nLoads : 1);
    var puStart = pu ? pu[0] : null, puEnd = pu ? pu[1] : null;
    var drStart = dr ? dr[0] : null;
    var tPickup;
    if (puStart && drStart) {
      var ideal = new Date(drStart.getTime() - ldH * 3600000);
      if (ideal < puStart) tPickup = puStart;
      else if (puEnd && ideal > puEnd) tPickup = puEnd;
      else tPickup = ideal;
    } else if (puEnd) tPickup = puEnd;
    else if (puStart) tPickup = puStart;
    else if (drStart) tPickup = new Date(drStart.getTime() - ldH * 3600000);
    else return null;
    var tDepart = new Date(tPickup.getTime() - dhH * 3600000);
    var tDrop = new Date(tPickup.getTime() + ldH * 3600000);
    if (drStart && tDrop < drStart) tDrop = drStart;
    var raw = (tDrop - tDepart) / 86400000;
    var occupied = calendarSpanDays(tDepart, tDrop);
    var best = ceilHalfDay(raw);
    if (occupied) {
      var occ = ceilHalfDay(occupied) || occupied;
      if (best == null || occ > best) best = occ;
    }
    return best;
  }

  function ledgerDate(value) {
    if (!value) return null;
    var s = String(value).slice(0, 10);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function addCalendarDays(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }

  function hosDaysFromMiles(loaded, dead, nLoads) {
    var hours = hoursEst(loaded, dead, nLoads);
    if (hours == null || !isFinite(Number(hours)) || Number(hours) <= 0) return null;
    return Math.max(1, Math.ceil(Number(hours) / HOS_HOURS_PER_DAY - 1e-9));
  }

  function efficientPostedSpan(pickupWindow, dropWindow, year, needed) {
    var pu = parseWindow(pickupWindow, year);
    var dr = parseWindow(dropWindow, year);
    if (!pu || !dr) return null;
    var need = needed && needed > 0 ? needed : 1;
    var earliestDrop = new Date(dr[0].getFullYear(), dr[0].getMonth(), dr[0].getDate());
    var earliestPu = new Date(pu[0].getFullYear(), pu[0].getMonth(), pu[0].getDate());
    var latestPu = new Date(pu[1].getFullYear(), pu[1].getMonth(), pu[1].getDate());
    var idealPu = addCalendarDays(earliestDrop, -(need - 1));
    var puDate;
    if (idealPu < earliestPu) puDate = earliestPu;
    else if (idealPu > latestPu) puDate = latestPu;
    else puDate = idealPu;
    var dropDate = addCalendarDays(puDate, need - 1);
    if (dropDate < earliestDrop) dropDate = earliestDrop;
    return calendarSpanDays(puDate, dropDate);
  }

  function computeDaysSpan(row, nLoads) {
    if (!row) return null;
    var loaded = rowLoadedMiles ? rowLoadedMiles(row) : (row.trip_mi != null ? row.trip_mi : row.loaded_mi);
    var dead = rowEmptyMiles ? rowEmptyMiles(row) : (row.origin_dh_mi != null ? row.origin_dh_mi : row.deadhead_mi);
    var n = nLoads && nLoads > 0 ? nLoads : 1;
    var needed = hosDaysFromMiles(loaded, dead, n);
    var start = ledgerDate(row.pickup_date || row.date);
    var end = ledgerDate(row.delivery_date);
    if (start && end) {
      var posted = calendarSpanDays(start, end);
      if (posted) return posted;
    }
    var span = efficientPostedSpan(row.pickup_window, row.drop_window, scanYear(), needed || 1);
    if (span) return span;
    return needed;
  }

  function tripDaysForRow(row, nLoads) {
    if (!row) return null;
    if (row.days_span != null && isFinite(Number(row.days_span)) && !truckOverride()) return Number(row.days_span);
    return computeDaysSpan(row, nLoads);
  }

  function efficientLoadTimes(row, year) {
    var pu = parseWindow(row && row.pickup_window, year);
    var dr = parseWindow(row && row.drop_window, year);
    var dhH = elapsedHours(rowEmptyMiles(row));
    var ldH = elapsedHours(rowLoadedMiles(row)) + LOAD_UNLOAD_HOURS;
    var puStart = pu ? pu[0] : null, puEnd = pu ? pu[1] : null;
    var drStart = dr ? dr[0] : null;
    var tPickup;
    if (puStart && drStart) {
      var ideal = new Date(drStart.getTime() - ldH * 3600000);
      if (ideal < puStart) tPickup = puStart;
      else if (puEnd && ideal > puEnd) tPickup = puEnd;
      else tPickup = ideal;
    } else if (puEnd) tPickup = puEnd;
    else if (puStart) tPickup = puStart;
    else if (drStart) tPickup = new Date(drStart.getTime() - ldH * 3600000);
    else return null;
    var tDepart = new Date(tPickup.getTime() - dhH * 3600000);
    var tDrop = new Date(tPickup.getTime() + ldH * 3600000);
    if (drStart && tDrop < drStart) tDrop = drStart;
    return { depart: tDepart, pickup: tPickup, drop: tDrop };
  }

  function comboElapsedDays(combo) {
    var loads = (combo && combo.loads) || [];
    if (!loads.length) return null;
    var year = scanYear();
    var times = efficientLoadTimes(loads[0], year);
    var t, t0;
    if (times) {
      t0 = times.depart;
      t = times.drop;
    }
    if (String(combo.kind || 'chain') !== 'shared') {
      for (var i = 1; i < loads.length; i++) {
        var row = loads[i];
        var dhH = elapsedHours(rowEmptyMiles(row));
        var ldH = elapsedHours(rowLoadedMiles(row)) + LOAD_UNLOAD_HOURS;
        if (!t) break;
        t = new Date(t.getTime() + dhH * 3600000);
        var pu = parseWindow(row.pickup_window, year);
        if (pu && t < pu[0]) t = pu[0];
        t = new Date(t.getTime() + ldH * 3600000);
        var dr = parseWindow(row.drop_window, year);
        if (dr && t < dr[0]) t = dr[0];
      }
    } else if (t && combo.stop_order && combo.stop_order.length) {
      var stops = combo.stop_order;
      for (var j = 1; j < stops.length; j++) {
        var a = stops[j - 1].coord;
        var b = stops[j].coord;
        var miles = (a && b) ? (haversineMi(a, b) * CIRCUITY) : 0;
        t = new Date(t.getTime() + elapsedHours(miles) * 3600000);
        var w = parseWindow(stops[j].window, year);
        if (w && t < w[0]) t = w[0];
        t = new Date(t.getTime() + 0.5 * 3600000);
      }
    }
    if (!t0 || !t || t <= t0) return null;
    var raw = (t - t0) / 86400000;
    var occupied = calendarSpanDays(t0, t);
    var best = ceilHalfDay(raw);
    if (occupied && (best == null || occupied > best)) best = ceilHalfDay(occupied) || occupied;
    return best;
  }

  function comboComputeDaysSpan(combo) {
    if (!combo) return null;
    if (combo.days_span != null && isFinite(Number(combo.days_span)) && !truckOverride()) return Number(combo.days_span);
    var loads = combo.loads || [];
    var n = loads.length || 1;
    var needed = hosDaysFromMiles(combo.loaded_mi, combo.deadhead_mi, n);
    var puWin = '', drWin = '';
    var stops = combo.stop_order || [];
    var i;
    for (i = 0; i < stops.length; i++) {
      if (String(stops[i].action || '').toLowerCase() === 'pickup' && String(stops[i].window || '').trim()) {
        puWin = stops[i].window;
        break;
      }
    }
    for (i = stops.length - 1; i >= 0; i--) {
      if (String(stops[i].action || '').toLowerCase() === 'drop' && String(stops[i].window || '').trim()) {
        drWin = stops[i].window;
        break;
      }
    }
    if (!puWin && loads[0]) puWin = loads[0].pickup_window || '';
    if (!drWin && loads.length) drWin = (loads[loads.length - 1].drop_window || '');
    var span = efficientPostedSpan(puWin, drWin, scanYear(), needed || 1);
    if (span) return span;
    return needed;
  }

  function rowDays(row, nLoads) {
    if (row && row.kind && (row.loads || row.stop_order)) return comboComputeDaysSpan(row);
    return tripDaysForRow(row, nLoads);
  }

  function rowNetPerDay(row, nLoads) {
    if (!row) return null;
    var days = rowDays(row, nLoads);
    if (row.net_per_day != null && isFinite(Number(row.net_per_day)) && !truckOverride() && !nLoads) {
      // Prefer live math when days were recomputed.
    }
    var net = row.net_est;
    if (net == null || days == null || days <= 0) return null;
    return Number(net) / days;
  }

  function tripDaysBlock(row, nLoads) {
    var days = rowDays(row, nLoads);
    var npd = rowNetPerDay(row, nLoads);
    if (days == null && npd == null) return '';
    var low = npd != null && npd < MIN_NET_PER_DAY;
    var badge = (days != null && days >= 1.5)
      ? '<span class="days-badge">' + esc(formatDays(days)) + ' days</span>'
      : '';
    return '<div class="trip-days' + (low ? ' low-day' : '') + '">' +
      '<div class="td-cell"><span>Trip days</span><b>' + (days == null ? 'n/a' : esc(formatDays(days))) + '</b></div>' +
      '<div class="td-cell"><span>Net / day</span><b>' + (npd == null ? 'n/a' : esc(searchMoney(npd))) + '</b></div>' +
      badge +
      (low ? '<p class="day-warn">Under $300/day - this pay is spread across ' + esc(formatDays(days)) + (Number(days)===1 ? ' day.' : ' days.') + '</p>' : '') +
      '</div>';
  }

  function haversineMi(a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return null;
    var toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR;
    var dLon = (b.lon - a.lon) * toR;
    var s = Math.sin(dLat / 2);
    var t = Math.sin(dLon / 2);
    var h = s * s + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * t * t;
    return 2 * EARTH_MI * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  function coordKey(a, b) {
    function n(p) { return Number(p.lat).toFixed(5) + ',' + Number(p.lon).toFixed(5); }
    return n(a) + '>' + n(b);
  }

  function loadJsonStore(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    } catch (err) { return {}; }
  }

  function saveJsonStore(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (err) { /* ignore */ }
  }

  function milesBetween(a, b) {
    if (!a || !b) return Promise.resolve(null);
    var key = coordKey(a, b);
    var mem = (state.routeCache || (state.routeCache = loadJsonStore(ROUTE_CACHE_KEY)));
    if (mem[key] != null && isFinite(mem[key])) return Promise.resolve(Number(mem[key]));
    var url = OSRM_URL + a.lon + ',' + a.lat + ';' + b.lon + ',' + b.lat + '?overview=false';
    return fetchTimed(url, {}, 8000).then(function (res) {
      if (!res.ok) throw new Error('osrm');
      return res.json();
    }).then(function (data) {
      if (!data || !data.routes || !data.routes[0]) throw new Error('osrm');
      var mi = data.routes[0].distance / 1609.344;
      mem[key] = Math.round(mi * 10) / 10;
      saveJsonStore(ROUTE_CACHE_KEY, mem);
      return mem[key];
    }).catch(function () {
      var hv = haversineMi(a, b);
      if (hv == null) return null;
      var mi = Math.round(hv * CIRCUITY * 10) / 10;
      mem[key] = mi;
      saveJsonStore(ROUTE_CACHE_KEY, mem);
      return mi;
    });
  }

  function poolMap(items, limit, fn) {
    var i = 0;
    var out = new Array(items.length);
    function next() {
      if (i >= items.length) return Promise.resolve();
      var idx = i++;
      return Promise.resolve(fn(items[idx], idx)).then(function (v) {
        out[idx] = v;
        return next();
      });
    }
    var starters = [];
    for (var k = 0; k < Math.min(limit || 3, items.length); k++) starters.push(next());
    return Promise.all(starters).then(function () { return out; });
  }

  function placeLabelFromPhoton(props, fallback) {
    if (!props) return fallback || '';
    var num = props.housenumber ? String(props.housenumber) : '';
    var street = props.street || '';
    var name = props.name || '';
    var city = props.city || props.town || props.village || props.hamlet || '';
    var state = props.state || '';
    var zip = props.postcode || '';
    var line = '';
    if (num && street) line = num + ' ' + street;
    else if (street) line = street;
    else if (name && name !== city && name !== state) line = name;
    var tail = [];
    if (city) tail.push(city);
    if (state) tail.push(state);
    if (zip) tail.push(zip);
    var out = line;
    if (tail.length) out = out ? (out + ', ' + tail.join(', ')) : tail.join(', ');
    return out || name || fallback || '';
  }

  function placeLabelFromNominatim(hit, fallback) {
    if (!hit) return fallback || '';
    var a = hit.address || {};
    var num = a.house_number || '';
    var street = a.road || a.pedestrian || a.residential || '';
    var city = a.city || a.town || a.village || a.hamlet || a.county || '';
    var state = a.state || '';
    var zip = a.postcode || '';
    var line = (num && street) ? (num + ' ' + street) : (street || '');
    var tail = [];
    if (city) tail.push(city);
    if (state) tail.push(state);
    if (zip) tail.push(zip);
    if (line && tail.length) return line + ', ' + tail.join(', ');
    if (line) return line;
    if (tail.length) return tail.join(', ');
    var raw = hit.display_name || fallback || '';
    return String(raw).split(',').slice(0, 4).join(',').trim();
  }

  function isUsPlace(props, lon, lat) {
    var cc = String((props && (props.countrycode || props.country_code || props.country)) || '').toLowerCase();
    if (cc === 'us' || cc === 'usa' || cc === 'united states' || cc === 'united states of america') return true;
    if (cc === 'pr' || cc === 'vi' || cc === 'gu' || cc === 'mp' || cc === 'as') return true;
    if (cc) return false;
    if (lon == null || lat == null || !isFinite(Number(lon)) || !isFinite(Number(lat))) return false;
    lon = Number(lon); lat = Number(lat);
    if (lat >= 24 && lat <= 50 && lon >= -125 && lon <= -66) return true;
    if (lat >= 51 && lat <= 72 && lon >= -170 && lon <= -129) return true;
    if (lat >= 18.5 && lat <= 22.5 && lon >= -161 && lon <= -154) return true;
    if (lat >= 17.5 && lat <= 18.6 && lon >= -68 && lon <= -64.5) return true;
    return false;
  }

  var US_BBOX = '-124.9,24.3,-66.8,49.6';
  var suggestTimer = null;
  var suggestGen = 0;
  var truckHomeNoteTimer = null;
  var lastNominatimAt = 0;
  var truckMap = null;

  function suggestNominatim(q) {
    var wait = Math.max(0, 1100 - (Date.now() - lastNominatimAt));
    return new Promise(function (resolve) { setTimeout(resolve, wait); }).then(function () {
      lastNominatimAt = Date.now();
      var url = NOMINATIM_URL + '?format=jsonv2&addressdetails=1&limit=5&countrycodes=us&q=' + encodeURIComponent(q);
      return fetchTimed(url, { headers: { Accept: 'application/json' } }, 8000);
    }).then(function (res) {
      if (!res.ok) return [];
      return res.json();
    }).then(function (list) {
      var out = [];
      (list || []).forEach(function (hit) {
        if (!hit || hit.lat == null || hit.lon == null) return;
        var lat = Number(hit.lat), lon = Number(hit.lon);
        if (!isUsPlace(hit.address, lon, lat) && (hit.address && hit.address.country_code && String(hit.address.country_code).toLowerCase() !== 'us')) return;
        out.push({ lat: lat, lon: lon, label: placeLabelFromNominatim(hit, q) });
      });
      return out;
    }).catch(function () { return []; });
  }

  function suggestPlaces(q) {
    q = String(q || '').trim();
    if (q.length < 3) return Promise.resolve([]);
    var cache = state.suggestCache || (state.suggestCache = {});
    var key = q.toLowerCase();
    if (cache[key]) return Promise.resolve(cache[key]);
    var url = PHOTON_URL + '?q=' + encodeURIComponent(q) + '&limit=6&lang=en&bbox=' + US_BBOX;
    return fetchTimed(url, {}, 8000).then(function (res) {
      if (!res.ok) throw new Error('photon');
      return res.json();
    }).then(function (data) {
      var out = [];
      ((data && data.features) || []).forEach(function (feat) {
        if (!feat || !feat.geometry || !feat.geometry.coordinates) return;
        var lon = feat.geometry.coordinates[0];
        var lat = feat.geometry.coordinates[1];
        if (!isUsPlace(feat.properties, lon, lat)) return;
        out.push({ lat: lat, lon: lon, label: placeLabelFromPhoton(feat.properties, q) });
      });
      return out;
    }).then(function (items) {
      if (items && items.length) {
        cache[key] = items;
        return items;
      }
      return suggestNominatim(q).then(function (list) {
        cache[key] = list || [];
        return cache[key];
      });
    }).catch(function () {
      return suggestNominatim(q).then(function (list) {
        cache[key] = list || [];
        return cache[key];
      });
    });
  }

  function geocodeQuery(q) {
    q = String(q || '').trim();
    if (!q) return Promise.reject(new Error('Enter a city or address.'));
    var cache = state.geoCache || (state.geoCache = loadJsonStore(GEO_CACHE_KEY));
    var key = q.toLowerCase();
    if (cache[key] && cache[key].lat != null) return Promise.resolve(cache[key]);
    var url = PHOTON_URL + '?q=' + encodeURIComponent(q) + '&limit=1&lang=en&bbox=' + US_BBOX;
    return fetchTimed(url, {}, 8000).then(function (res) {
      if (!res.ok) throw new Error('photon');
      return res.json();
    }).then(function (data) {
      var feat = data && data.features && data.features[0];
      if (!feat || !feat.geometry || !feat.geometry.coordinates) throw new Error('photon');
      var lon = feat.geometry.coordinates[0];
      var lat = feat.geometry.coordinates[1];
      if (!isUsPlace(feat.properties, lon, lat)) throw new Error('photon');
      var rec = {
        lon: lon,
        lat: lat,
        label: placeLabelFromPhoton(feat.properties, q)
      };
      cache[key] = rec;
      saveJsonStore(GEO_CACHE_KEY, cache);
      return rec;
    }).catch(function () {
      var url2 = NOMINATIM_URL + '?format=jsonv2&addressdetails=1&limit=1&countrycodes=us&q=' + encodeURIComponent(q);
      return fetchTimed(url2, { headers: { Accept: 'application/json' } }, 8000).then(function (res) {
        if (!res.ok) throw new Error('nominatim');
        return res.json();
      }).then(function (list) {
        var hit = list && list[0];
        if (!hit) throw new Error('No match for that place.');
        var rec = {
          lat: Number(hit.lat),
          lon: Number(hit.lon),
          label: placeLabelFromNominatim(hit, q)
        };
        cache[key] = rec;
        saveJsonStore(GEO_CACHE_KEY, cache);
        return rec;
      });
    });
  }

  function reverseGeocode(lat, lon) {
    var url = PHOTON_REV + '?lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon);
    return fetchTimed(url, {}, 8000).then(function (res) { return res.ok ? res.json() : null; }).then(function (data) {
      var feat = data && data.features && data.features[0];
      var label = placeLabelFromPhoton(feat && feat.properties, 'Dropped pin');
      return { lat: lat, lon: lon, label: label || (Number(lat).toFixed(3) + ', ' + Number(lon).toFixed(3)) };
    }).catch(function () {
      return { lat: lat, lon: lon, label: Number(lat).toFixed(3) + ', ' + Number(lon).toFixed(3) };
    });
  }

  // One truck location (truckloc.js, window.BlackRamTruck): a place Claudio set (weather chip, phone,
  // Truck is at) stamped with its time, else the last delivered drop, else Jacksonville home. This keeps
  // state.truckAt in step with it: { lat, lon, label, city, tag, source, src }. lat/lon are the precise
  // point typed into Truck is at when there is one, else the city centroid.
  function truckApi() { return window.BlackRamTruck || null; }
  function syncTruckAt() {
    var T = truckApi();
    var t = T ? T.get() : null;
    if (!t || t.lat == null) { state.truckAt = null; state.truckInfo = t || null; refreshTruckFuel(); return; }
    var pt = t.pt && t.pt.lat != null ? t.pt : null;
    state.truckInfo = t;
    state.truckAt = {
      lat: pt ? Number(pt.lat) : Number(t.lat),
      lon: pt ? Number(pt.lon) : Number(t.lon),
      label: (pt && pt.label) ? pt.label : t.city,
      city: t.city,
      tag: t.tag,
      source: t.manual ? (t.source || 'set') : t.src,
      src: t.src
    };
    refreshTruckFuel();
  }
  function recallTruckAt() { syncTruckAt(); }

  // rec: { lat, lon, label, source: 'typed' | 'geo' } from the Truck is at box, or null to go back to
  // the automatic location (last delivered drop).
  function rememberTruckAt(rec) {
    var T = truckApi();
    if (!T) { state.truckAt = rec; refreshTruckFuel(); return Promise.resolve(); }
    if (!rec) { T.clear(); syncTruckAt(); return Promise.resolve(); }
    var c = T.cityOf(rec.label || '');
    var city = c ? c.name + ', ' + c.st : String(rec.label || 'Truck location');
    var pt = { lat: rec.lat, lon: rec.lon, label: rec.label || '' };
    var src = 'truck-at';
    // The shared and synced record is the city centroid; the exact point stays on this phone (pt).
    var cityPt = c ? T.geocode(c) : Promise.reject(new Error('no city'));
    return cityPt.catch(function () { return { lat: rec.lat, lon: rec.lon }; }).then(function (g) {
      T.set({ city: city, lat: g.lat, lon: g.lon, pt: pt }, src);
      syncTruckAt();
    });
  }

  // True when the truck is at the spot the loaded scan was made from (same deadhead numbers apply).
  function truckIsScanOrigin() {
    var tr = state.truckAt;
    var so = scanOriginPoint();
    if (!tr || !so) return false;
    if (Math.abs(so.lat - tr.lat) < 0.02 && Math.abs(so.lon - tr.lon) < 0.02) return true;
    // A scan made from the same city (its pin may be a different spot in that city) has the same deadhead.
    if (tr.src !== 'manual' || !tr.label || tr.label === tr.city) {
      if (so.label && tr.city && String(so.label).toLowerCase() === String(tr.city).toLowerCase()) return true;
    }
    // Home scans are made from the private home pin, labeled Home base (Jacksonville).
    return /^Home base/i.test(String((state.searches && state.searches.origin) || '')) && String(tr.city || '') === 'Jacksonville, FL';
  }
  // True when the loaded scan has pickup coordinates, so deadhead can be redone from the truck.
  function canRedoFromTruck() {
    var rows = (state.searches && state.searches.loads) || [];
    for (var i = 0; i < rows.length; i++) if (rows[i].origin_coord && rows[i].origin_coord.lat != null) return true;
    return false;
  }
  // The place deadhead miles are measured from: the truck, or the scan origin when the scan cannot be redone.
  function deadheadFromTruck() {
    return !!state.truckAt && (truckIsScanOrigin() || canRedoFromTruck());
  }
  // The truck point when it differs from the scan origin (so deadhead, days and fuel are recomputed), else null.
  function truckOverride() {
    return state.truckAt && !truckIsScanOrigin() ? state.truckAt : null;
  }

  function scanOriginName() {
    var o = state.searches && state.searches.origin;
    o = o ? String(o).replace(/\s*\(.*\)\s*$/, '') : '';
    return o || 'scan origin';
  }

  function scanOriginPoint() {
    var c = state.searches && state.searches.origin_coord;
    if (c && c.lat != null && c.lon != null) {
      return { lat: Number(c.lat), lon: Number(c.lon), label: scanOriginName() };
    }
    return null;
  }

  function currentTruckPoint() {
    if (state.truckAt && state.truckAt.lat != null) return state.truckAt;
    return scanOriginPoint();
  }


  function cityLabelFromLoad(place, lane, which) {
    var s = String(place || '').trim();
    if (s) return s.replace(/\s+/g, ' ');
    var laneS = String(lane || '');
    var parts = laneS.split(/\s+to\s+/i);
    if (which === 'drop' && parts.length > 1) return parts[parts.length - 1].trim();
    return (parts[0] || laneS).trim();
  }

  function currentRollingLoad() {
    var feed = viewFeed();
    if (!feed) return null;
    var live = [];
    (feed.months || []).forEach(function (m) {
      (m.loads || []).forEach(function (raw) {
        var l = withResolvedStatus(raw);
        if (isCancelledLoad(l)) return;
        if (isLiveRunStatus(l.status)) live.push(l);
      });
    });
    live.sort(function (a, b) {
      var da = String(a.delivery_date || a.pickup_date || a.date || '');
      var db = String(b.delivery_date || b.pickup_date || b.date || '');
      if (da !== db) return da < db ? -1 : 1;
      return String(a.load_no || '') < String(b.load_no || '') ? -1 : 1;
    });
    return live[0] || null;
  }

  function searchLaunchOrigin() {
    var load = currentRollingLoad();
    if (load) {
      var label = cityLabelFromLoad(load.drop_place, load.lane, 'drop');
      var date = String(load.delivery_date || '').slice(0, 10);
      var coord = load.drop_coord || null;
      var mdShort = '';
      if (date && date.length >= 10) mdShort = (Number(date.slice(5, 7)) + '/' + Number(date.slice(8, 10)));
      var no = load.load_no || load.load_id || '';
      var note = no && mdShort
        ? ('after load ' + no + ' delivers ' + mdShort)
        : (no ? ('after load ' + no + ' delivers') : (mdShort ? ('after delivery ' + mdShort) : ''));
      return {
        label: label,
        lat: coord && coord.lat != null ? Number(coord.lat) : null,
        lon: coord && coord.lon != null ? Number(coord.lon) : null,
        date: date || '',
        load_no: no ? String(no) : '',
        source: 'after_load',
        note: note,
        tag: label ? ('Searching from ' + label + (note ? ' (' + note + ')' : '')) : ''
      };
    }
    var truck = currentTruckPoint && currentTruckPoint();
    if (truck && (truck.label || truck.city)) {
      return {
        label: truck.label || truck.city,
        lat: truck.lat != null ? Number(truck.lat) : null,
        lon: truck.lon != null ? Number(truck.lon) : null,
        date: '',
        load_no: '',
        source: 'truck',
        note: '',
        tag: 'Searching from ' + (truck.label || truck.city)
      };
    }
    return null;
  }

  var FRESH_PULL_FLAG = 'blackram_fresh_pull_v1';
  var FRESH_PULL_CODE_KEY = 'blackram_fresh_pull_code';
  var FRESH_PULL_URL_KEY = 'blackram_fresh_pull_webhook';
  var FALLBACK_LOADED = 1.14;
  var FALLBACK_DEADHEAD = 0.30;
  var DEFAULT_MPG = 8;
  var DEFAULT_DEF_PER_MI = 0.034;

  var STATE_NAMES = {
    ALABAMA:'AL', ALASKA:'AK', ARIZONA:'AZ', ARKANSAS:'AR', CALIFORNIA:'CA',
    COLORADO:'CO', CONNECTICUT:'CT', DELAWARE:'DE', FLORIDA:'FL', GEORGIA:'GA',
    HAWAII:'HI', IDAHO:'ID', ILLINOIS:'IL', INDIANA:'IN', IOWA:'IA', KANSAS:'KS',
    KENTUCKY:'KY', LOUISIANA:'LA', MAINE:'ME', MARYLAND:'MD', MASSACHUSETTS:'MA',
    MICHIGAN:'MI', MINNESOTA:'MN', MISSISSIPPI:'MS', MISSOURI:'MO', MONTANA:'MT',
    NEBRASKA:'NE', NEVADA:'NV', 'NEW HAMPSHIRE':'NH', 'NEW JERSEY':'NJ',
    'NEW MEXICO':'NM', 'NEW YORK':'NY', 'NORTH CAROLINA':'NC', 'NORTH DAKOTA':'ND',
    OHIO:'OH', OKLAHOMA:'OK', OREGON:'OR', PENNSYLVANIA:'PA', 'RHODE ISLAND':'RI',
    'SOUTH CAROLINA':'SC', 'SOUTH DAKOTA':'SD', TENNESSEE:'TN', TEXAS:'TX',
    UTAH:'UT', VERMONT:'VT', VIRGINIA:'VA', WASHINGTON:'WA', 'WEST VIRGINIA':'WV',
    WISCONSIN:'WI', WYOMING:'WY', 'DISTRICT OF COLUMBIA':'DC'
  };

  function stateFromText(text) {
    if (!text) return null;
    var s = String(text);
    var m = s.match(/,\s*([A-Z]{2})(?:\s|,|$)/);
    if (m) return m[1];
    var up = s.toUpperCase().replace(/[^A-Z ]/g, ' ');
    var name;
    for (name in STATE_NAMES) {
      if (up.indexOf(name) !== -1) return STATE_NAMES[name];
    }
    return null;
  }

  function fallbackFuel() {
    return {
      diesel_usd_gal: null,
      diesel_source: 'fallback $1.14/loaded mi + $0.30/empty mi',
      diesel_region: null,
      diesel_stop: null,
      mpg: DEFAULT_MPG,
      def_per_mi: DEFAULT_DEF_PER_MI,
      fuel_per_mi: FALLBACK_LOADED,
      fallback: true
    };
  }

  function fuelFromPrices(prices, st) {
    var eia = prices && prices.eia;
    if (!eia || !eia.regions) return fallbackFuel();
    var map = prices.state_to_region || {};
    var code = (st && map[st]) || 'US';
    var info = eia.regions[code] || eia.regions.US;
    if (!info || info.usd_gal == null) return fallbackFuel();
    var mpg = Number(prices.mpg) > 0 ? Number(prices.mpg) : DEFAULT_MPG;
    var defp = prices.def_per_mi != null ? Number(prices.def_per_mi) : DEFAULT_DEF_PER_MI;
    var eiaPrice = Number(info.usd_gal);
    var premium = prices.pump_premium_usd_gal != null ? Number(prices.pump_premium_usd_gal) : 0;
    var diesel = Math.round((eiaPrice + premium) * 1000) / 1000;
    var fpm = Math.round((diesel / mpg + defp) * 1000) / 1000;
    return {
      diesel_usd_gal: diesel,
      diesel_eia_usd_gal: eiaPrice,
      pump_premium_usd_gal: Math.round(premium * 1000) / 1000,
      diesel_source: 'EIA ' + (info.name || code) + ' ' + money3(eiaPrice) + ' + our pump premium ' + money3(premium),
      diesel_region: code,
      diesel_stop: null,
      mpg: mpg,
      def_per_mi: defp,
      fuel_per_mi: fpm,
      fallback: false
    };
  }

  function refreshTruckFuel() {
    state.truckFuel = null;
    var p = state.truckAt;
    if (!p || !state.dieselPrices) return;
    // Fuel price follows the truck only when the place was typed into Truck is at (as before v119);
    // the weather chip, a delivery or home do not change fuel, so net EST math stays the same.
    if (p.src !== 'manual' || p.source !== 'truck-at') return;
    var st = stateFromText(p.city || p.label || '');
    if (!st) return;
    state.truckFuel = fuelFromPrices(state.dieselPrices, st);
  }

  function currentFuel(row) {
    if (state.truckFuel && !state.truckFuel.fallback) return state.truckFuel;
    if (row && row.fuel && row.fuel.fuel_per_mi != null && !row.fuel.fallback) return row.fuel;
    if (state.dieselPrices) {
      var st = row ? stateFromText(row.origin || '') : null;
      var f = fuelFromPrices(state.dieselPrices, st);
      if (f && !f.fallback) return f;
    }
    return fallbackFuel();
  }

  function moneyFmt(n, places) {
    var v = Number(n);
    var sign = v < 0 ? '-' : '';
    return sign + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places });
  }
  function money2(n) { return moneyFmt(n, 2); }
  function money3(n) { return moneyFmt(n, 3); }
  function dieselPhrase(fuel, places) {
    places = places == null ? 2 : places;
    var m = function (n) { return moneyFmt(n, places); };
    if (!fuel || fuel.fallback || fuel.diesel_eia_usd_gal == null) {
      return 'Diesel ' + m(fuel && fuel.diesel_usd_gal) + '/gal';
    }
    return 'Diesel ' + m(fuel.diesel_usd_gal) + '/gal (EIA region ' +
      m(fuel.diesel_eia_usd_gal) + ' + our pump premium ' +
      m(fuel.pump_premium_usd_gal) + ')';
  }

  function applyFuelNet(rate, trip, dh, fuel) {
    var after = Math.round(Number(rate) * 0.87 * 100) / 100;
    var feeAmt = Math.round((Number(rate) - after) * 100) / 100;
    var net, math, cost;
    if (!fuel || fuel.fallback) {
      var loadedCost = Math.round(FALLBACK_LOADED * trip * 100) / 100;
      var dhCost = Math.round(FALLBACK_DEADHEAD * dh * 100) / 100;
      net = Math.round((after - loadedCost - dhCost) * 100) / 100;
      math = 'Rate ' + money2(rate) + ' x 0.87 = ' + money2(after) +
        ' after the 13% carrier / dispatch fee (' + money2(feeAmt) + '). Fallback (no diesel price on file): fuel and DEF $1.14 x ' +
        Math.round(trip).toLocaleString('en-US') + ' mi = ' + money2(loadedCost) +
        '. Empty miles $0.30 x ' + Math.round(dh).toLocaleString('en-US') + ' mi = ' +
        money2(dhCost) + '. Net EST ' + money2(net) + '.';
    } else {
      var total = trip + dh;
      cost = Math.round(fuel.fuel_per_mi * total * 100) / 100;
      net = Math.round((after - cost) * 100) / 100;
      math = 'Rate ' + money2(rate) + ' x 0.87 = ' + money2(after) +
        ' after the 13% carrier / dispatch fee (' + money2(feeAmt) + '). ' +
        dieselPhrase(fuel, 3) + ' at ' +
        Number(fuel.mpg).toFixed(1) + ' mpg plus ' + money3(fuel.def_per_mi) +
        '/mi DEF = ' + money3(fuel.fuel_per_mi) + '/mi. Fuel ' +
        money3(fuel.fuel_per_mi) + ' x ' + Math.round(total).toLocaleString('en-US') +
        ' mi (loaded+empty) = ' + money2(cost) + '. Net EST ' + money2(net) + '.';
    }
    return { net: net, after: after, math: math, fuel: fuel };
  }

  function fuelLine(fuel) {
    if (!fuel) return '';
    if (fuel.fallback) {
      return '<p class="search-fuel">Fuel: fallback $1.14/loaded mi + $0.30/empty mi (no diesel price on file)</p>';
    }
    var stop = fuel.diesel_stop ? ' | ' + fuel.diesel_stop : '';
    return '<p class="search-fuel">' + esc(dieselPhrase(fuel, 2)) + stop +
      ' | ' + Number(fuel.mpg).toFixed(1) + ' mpg + ' + money3(fuel.def_per_mi) + '/mi DEF | ' +
      money3(fuel.fuel_per_mi) + '/mi</p>';
  }


  function comboRateSum(combo) {
    var loads = (combo && combo.loads) || [];
    var sum = 0;
    var ok = loads.length > 0;
    loads.forEach(function (leg) {
      if (leg.posted_rate == null || !isFinite(Number(leg.posted_rate))) ok = false;
      else sum += Number(leg.posted_rate);
    });
    if (ok) return sum;
    if (combo && combo.posted_rate != null && isFinite(Number(combo.posted_rate))) return Number(combo.posted_rate);
    return null;
  }

  function waterfallModel(row) {
    if (!row) return null;
    var isCombo = !!(row.loads && row.loads.length);
    var rate = isCombo ? comboRateSum(row) : (row.posted_rate != null ? Number(row.posted_rate) : null);
    if (rate == null || !isFinite(rate)) return null;
    var fuelRow = isCombo && row.loads[0] ? row.loads[0] : row;
    var fuel = currentFuel(fuelRow);
    var loaded = isCombo ? (Number(row.loaded_mi) || 0) : rowLoadedMiles(row);
    var dead = isCombo ? (Number(row.deadhead_mi) || 0) : rowEmptyMiles(row);
    var total = loaded + dead;
    var after;
    var fee;
    if (isCombo && row.after_fee != null && isFinite(Number(row.after_fee))) {
      after = roundMoney(Number(row.after_fee));
      fee = roundMoney(rate - after);
    } else {
      after = roundMoney(Number(rate) * 0.87);
      fee = roundMoney(rate - after);
    }
    var fallback = !fuel || !!fuel.fallback;
    var net = (row.net_est != null && isFinite(Number(row.net_est))) ? Number(row.net_est) : null;
    var steps = [];
    steps.push({ key: 'rate', label: 'Rate', amt: rate, kind: 'start', cls: 'ld-wf-rate' });
    steps.push({ key: 'totni', label: 'Carrier 13%', amt: -fee, kind: 'drop', cls: 'ld-wf-totni' });
    var dieselCost = 0;
    var defCost = 0;
    if (!fallback) {
      var costTotal = net != null ? roundMoney(after - net) : roundMoney((Number(fuel.fuel_per_mi) || 0) * total);
      defCost = roundMoney((Number(fuel.def_per_mi) || 0) * total);
      dieselCost = roundMoney(costTotal - defCost);
      if (dieselCost < 0) { defCost = costTotal; dieselCost = 0; }
      var miTxt = total > 0 ? (plainNum(total, 0) + ' mi loaded+empty') : 'loaded+empty';
      steps.push({ key: 'fuel', label: 'Fuel', sub: miTxt, amt: -dieselCost, kind: 'drop', cls: 'ld-wf-fuel' });
      steps.push({ key: 'def', label: 'DEF', amt: -defCost, kind: 'drop', cls: 'ld-wf-def' });
    } else {
      var loadedCost = roundMoney(FALLBACK_LOADED * loaded);
      var emptyCost = roundMoney(FALLBACK_DEADHEAD * dead);
      if (net != null) {
        var residual = roundMoney(after - net);
        if (Math.abs(residual - roundMoney(loadedCost + emptyCost)) >= 0.01) {
          emptyCost = roundMoney(residual - loadedCost);
        }
      }
      steps.push({ key: 'fuel', label: 'Fuel', sub: 'fallback loaded', amt: -loadedCost, kind: 'drop', cls: 'ld-wf-fuel' });
      steps.push({ key: 'empty', label: 'Empty miles', sub: 'fallback', amt: -emptyCost, kind: 'drop', cls: 'ld-wf-def' });
    }
    if (net == null) {
      net = after;
      steps.slice(2).forEach(function (s) { net = roundMoney(net + s.amt); });
    }
    steps.push({ key: 'net', label: 'Net EST', amt: net, kind: 'end', cls: 'ld-wf-net' });
    return {
      rate: rate, after: after, fee: fee, net: net,
      loaded: loaded, dead: dead, total: total,
      fuel: fuel, fallback: fallback,
      dieselCost: dieselCost, defCost: defCost,
      steps: steps, isCombo: isCombo
    };
  }

  function waterfallSvg(model) {
    if (!model || !model.steps || !model.steps.length) return '';
    var steps = model.steps;
    var W = 320;
    var plotL = 2;
    var plotR = 318;
    var plotW = plotR - plotL;
    var rowH = 44;
    var barH = 13;
    var topPad = 2;
    var H = topPad + steps.length * rowH + 4;
    var lo = 0;
    var hi = Math.max(model.rate, model.after, model.net, 1);
    steps.forEach(function (s) {
      if (s.kind === 'end' || s.kind === 'start') {
        lo = Math.min(lo, s.amt);
        hi = Math.max(hi, s.amt);
      }
    });
    if (hi <= lo) hi = lo + 1;
    function xOf(v) { return plotL + ((v - lo) / (hi - lo)) * plotW; }
    var parts = [];
    var run = 0;
    var prevX = null;
    var prevY = null;
    var aria = steps.map(function (s) {
      return s.label + ' ' + money2(s.amt);
    }).join(', ');
    steps.forEach(function (s, i) {
      var y = topPad + i * rowH;
      var barY = y + 24;
      var x0, x1, midBefore, midAfter;
      if (s.kind === 'start') {
        midBefore = 0;
        midAfter = s.amt;
        x0 = xOf(Math.min(0, s.amt));
        x1 = xOf(Math.max(0, s.amt));
        run = s.amt;
      } else if (s.kind === 'end') {
        midBefore = run;
        midAfter = s.amt;
        x0 = xOf(Math.min(0, s.amt));
        x1 = xOf(Math.max(0, s.amt));
        run = s.amt;
      } else {
        midBefore = run;
        midAfter = roundMoney(run + s.amt);
        var a = Math.min(midBefore, midAfter);
        var b = Math.max(midBefore, midAfter);
        x0 = xOf(a);
        x1 = xOf(b);
        if (x1 - x0 < 2 && Math.abs(s.amt) >= 0.005) x0 = x1 - 2;
        run = midAfter;
      }
      var bw = Math.max(0, x1 - x0);
      var valCls = 'ld-wf-val';
      if (s.kind === 'drop') valCls += ' ld-wf-val-drop';
      if (s.kind === 'end') valCls += ' ld-wf-val-net';
      var label = esc(s.label) + (s.sub ? '<tspan class="ld-wf-sub">  ' + esc(s.sub) + '</tspan>' : '');
      parts.push(
        '<text class="ld-wf-label" x="' + plotL + '" y="' + (y + 13) + '">' + label + '</text>' +
        '<text class="' + valCls + '" x="' + plotR + '" y="' + (y + 13) + '" text-anchor="end">' + esc(money2(s.amt)) + '</text>'
      );
      if (prevX != null) {
        var cx = xOf(midBefore);
        parts.push('<line class="ld-wf-link" x1="' + cx.toFixed(2) + '" y1="' + prevY + '" x2="' + cx.toFixed(2) + '" y2="' + barY + '" />');
      }
      parts.push(
        '<rect class="ld-wf-track" x="' + plotL + '" y="' + barY + '" width="' + plotW + '" height="' + barH + '" rx="3" />' +
        '<rect class="ld-wf-bar ' + s.cls + '" x="' + x0.toFixed(2) + '" y="' + barY + '" width="' + bw.toFixed(2) + '" height="' + barH + '" rx="3" />'
      );
      prevX = xOf(midAfter);
      prevY = barY + barH;
    });
    return '<div class="ld-waterfall">' +
      '<div class="ld-kicker">Cost waterfall</div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + esc('Cost waterfall: ' + aria) + '">' +
      parts.join('') + '</svg></div>';
  }

  function vetSlot(row) { return window.BlackRamVet ? window.BlackRamVet.slotFor(row) : ''; }
  function vetSlotNamed(row) { return window.BlackRamVet ? window.BlackRamVet.slotFor(row, 'bk-named') : ''; }

  function loadInfoChipsHtml(row) {
    if (!row) return '';
    var chips = [];
    function add(cls, text) {
      if (!text) return;
      chips.push('<span class="ld-chip' + (cls ? ' ' + cls : '') + '">' + esc(String(text)) + '</span>');
    }
    add('ld-chip-board', row.board);
    if (row.equipment) add('ld-chip-eq', row.equipment);
    if (row.pickup_window) add('ld-chip-pu', 'Pickup ' + row.pickup_window);
    if (row.drop_window) add('ld-chip-dr', 'Drop ' + row.drop_window);
    var broker = row.broker || (row.board === 'Direct Freight' ? 'Broker not listed on the free list' :
      (row.board === 'uShip' ? 'Shipper on uShip (quote or book on uShip)' : ''));
    if (broker) add('ld-chip-broker', broker);
    if (row.broker_mc) add('ld-chip-mc', 'MC ' + row.broker_mc);
    if (row.broker_dot) add('ld-chip-dot', 'DOT ' + row.broker_dot);
    if (row.load_number) add('', (row.board === 'uShip' ? 'Listing # ' : 'Load # ') + row.load_number);
    if (row.board === 'uShip') {
      var dims = [row.length_ft, row.width_ft, row.height_ft].map(function (v) { return v != null ? plainNum(v, 1) : '?'; });
      if (row.length_ft != null || row.width_ft != null || row.height_ft != null) add('', 'L x W x H ' + dims.join(' x ') + ' ft');
      if (row.item_count != null && Number(row.item_count) > 1) add('', plainNum(row.item_count, 0) + ' items');
      if (row.expires) add('', 'Ends ' + row.expires);
      if (row.deadhead_est) add('', 'Empty miles estimated (straight line x 1.2)');
    }
    if (row.notes) add('ld-chip-notes', row.notes);
    return chips.length ? '<div class="ld-chips">' + chips.join('') + '</div>' : '';
  }

  function loadStatTilesHtml(row, nLoads, model) {
    var fuel = (model && model.fuel) || currentFuel(row);
    var loaded = model ? model.loaded : rowLoadedMiles(row);
    var dead = model ? model.dead : rowEmptyMiles(row);
    var days = rowDays(row, nLoads);
    var npd = rowNetPerDay(row, nLoads);
    var npm = netPerMileValue(row);
    function tile(label, val, cap) {
      return '<div class="ld-tile"><span>' + esc(label) + '</span><b>' + val + '</b>' +
        (cap ? '<small>' + esc(cap) + '</small>' : '') + '</div>';
    }
    var dieselVal = 'n/a';
    var dieselCap = '';
    if (fuel && !fuel.fallback && fuel.diesel_usd_gal != null) {
      dieselVal = esc(money2(fuel.diesel_usd_gal) + '/gal');
      dieselCap = fuel.diesel_region ? 'EIA ' + fuel.diesel_region : 'EIA';
    } else {
      dieselCap = 'fallback';
    }
    return '<div class="ld-tiles" role="group" aria-label="Load stats">' +
      tile('Loaded mi', loaded != null ? esc(plainNum(loaded, 0)) : 'n/a') +
      tile('Deadhead mi', dead != null ? esc(plainNum(dead, 0)) : 'n/a') +
      tile('Days', days != null ? esc(formatDays(days)) : 'n/a') +
      tile('Net/day', npd != null ? esc(searchMoney(npd)) : 'n/a') +
      tile('Net/mi', npm != null ? esc(moneyPerMile(npm)) : 'n/a') +
      tile('Diesel', dieselVal, dieselCap) +
      '</div>';
  }

  function showMathHtml(fuel, math) {
    if (!math && !fuel) return '';
    return '<details class="ld-math">' +
      '<summary>Show math</summary>' +
      '<div class="ld-math-body">' +
        fuelLine(fuel) +
        (math ? '<p class="search-math">' + esc(String(math).replace(/Totni fee/g, 'carrier / dispatch fee')) + '</p>' : '') +
      '</div></details>';
  }

  function comboLegGraphicsHtml(combo) {
    var loads = combo.loads || [];
    if (loads.length < 2) return '';
    var rows = loads.map(function (leg, i) {
      var rate = leg.posted_rate != null ? money2(leg.posted_rate) : 'n/a';
      var mi = rowLoadedMiles(leg);
      var lane = (leg.origin || 'Origin') + ' to ' + (leg.destination || 'Destination');
      return '<div class="ld-leg">' +
        '<span class="ld-leg-ltr" style="--lc:' + legColor(i) + '">' + esc(legLetter(i)) + '</span>' +
        '<span class="ld-leg-lane">' + esc(lane) + '</span>' +
        '<b class="ld-leg-rate">' + esc(rate) + '</b>' +
        (mi ? '<span class="ld-leg-mi">' + esc(plainNum(mi, 0)) + ' mi</span>' : '') +
        '</div>';
    }).join('');
    return '<div class="ld-legs"><div class="ld-kicker">Per leg</div>' + rows + '</div>';
  }

  function comboChipsHtml(combo) {
    var loads = combo.loads || [];
    if (!loads.length) return '';
    return loads.map(function (leg, i) {
      var chips = loadInfoChipsHtml(leg);
      if (!chips) return '';
      var head = loads.length > 1 ? '<div class="ld-kicker">Leg ' + esc(legLetter(i)) + '</div>' : '';
      return '<div class="ld-chip-leg">' + head + chips + '</div>';
    }).join('');
  }

  function loadGraphicsHtml(row, opts) {
    opts = opts || {};
    var model = waterfallModel(row);
    var fuel = model ? model.fuel : currentFuel((opts.combo && row.loads && row.loads[0]) ? row.loads[0] : row);
    var html = '';
    if (model) html += waterfallSvg(model);
    html += loadStatTilesHtml(row, opts.nLoads, model);
    if (opts.combo) {
      html += comboLegGraphicsHtml(row);
      html += comboChipsHtml(row);
    } else {
      html += loadInfoChipsHtml(row);
    }
    html += showMathHtml(fuel, row.math);
    if (opts.timing) html += '<p class="search-meta">Timing: ' + esc(opts.timing) + '</p>';
    return html;
  }

  function loadDieselPrices() {
    return fetchTimed('data/diesel_prices.json?t=' + Date.now(), { cache: 'no-cache' }, 10000).then(function (res) {
      if (!res.ok) throw new Error('diesel');
      return res.json();
    }).then(function (data) {
      state.dieselPrices = data;
      refreshTruckFuel();
      try { renderCheck(); } catch (e) { /* not ready yet */ }
      if (state.tab === 'targets' && window.BlackRamTargets) window.BlackRamTargets.render();
      if (state.searches) {
        state.scoredSearches = applyLocalScoring(cloneData(state.searches));
        if (state.tab === 'searches') renderSearches();
      }
    }).catch(function () { /* keep pipeline numbers / fallback */ });
  }

  function currentScanStamp() {
    if (!state.searches) return '';
    return String(state.searches.scanned_at || state.searches.as_of || '');
  }

  var PULL_STEP_LABELS = {
    queued: 'Queued',
    truckstop: 'Searching Truckstop',
    direct_freight: 'Searching Direct Freight',
    uship: 'Searching uShip',
    scoring: 'Scoring loads',
    running: 'Pulling fresh loads',
    live: 'Live',
    failed: 'Search failed',
    idle: 'Idle'
  };

  function pullIsActive(st) {
    if (!st) return false;
    var s = st.state;
    return s === 'queued' || s === 'truckstop' || s === 'direct_freight' || s === 'uship' || s === 'scoring' || s === 'running';
  }

  function parsePullTime(stamp) {
    if (!stamp) return null;
    return parseScanStamp(stamp) || (function () {
      var d = new Date(stamp);
      return isNaN(d.getTime()) ? null : d;
    }());
  }

  function formatChicagoHM(stamp) {
    var d = parsePullTime(stamp);
    if (!d) return '';
    var parts = chicagoNowParts(d);
    var h = parts.hour;
    var ampm = h >= 12 ? 'PM' : 'AM';
    var hr = h % 12;
    if (!hr) hr = 12;
    return hr + ':' + pad2(parts.minute) + ' ' + ampm;
  }

  function formatAgeOld(ms) {
    if (ms == null || !isFinite(ms) || ms < 0) return '';
    var mins = Math.floor(ms / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm old';
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h old';
    var days = Math.floor(hrs / 24);
    return days + 'd old';
  }

  function isPullStuck(st) {
    if (!pullIsActive(st)) {
      if (state.freshPullLastOkAt && (Date.now() - state.freshPullLastOkAt) > 15 * 60 * 1000) {
        if (!st || !pullIsActive(st) && st.state !== 'live' && st.state !== 'failed') return true;
      }
      return false;
    }
    var d = parsePullTime(st.updated_at) || parsePullTime(st.started_at);
    if (!d) {
      return !!(state.freshPullLastOkAt && (Date.now() - state.freshPullLastOkAt) > 15 * 60 * 1000);
    }
    return (Date.now() - d.getTime()) > 15 * 60 * 1000;
  }

  function shouldKeepPullStatusPolling() {
    if (pullIsActive(state.pullStatus)) return true;
    if (state.freshPullLastOkAt && (Date.now() - state.freshPullLastOkAt) < 15 * 60 * 1000) {
      var st = state.pullStatus;
      if (st && (st.state === 'live' || st.state === 'failed')) {
        var upd = parsePullTime(st.updated_at);
        if (upd && upd.getTime() >= state.freshPullLastOkAt - 15000) return false;
      }
      return true;
    }
    return false;
  }

  function renderPullProgressHtml() {
    var st = state.pullStatus;
    var html = '<div class="pull-progress" id="pull-progress">';
    if (!st) {
      html += '<p class="pull-progress-meta" id="pull-progress-meta">' +
        (state.pullStatusError ? esc(state.pullStatusError) : 'Waiting for search status...') +
        '</p></div>';
      return html;
    }
    var pct = Math.max(0, Math.min(100, Number(st.pct)));
    if (!isFinite(pct)) pct = 0;
    pct = Math.round(pct);
    var label = PULL_STEP_LABELS[st.state] || st.state;
    var updated = formatChicagoHM(st.updated_at);
    var origin = st.origin ? String(st.origin) : '';
    var ageMs = (function () {
      var ref = parsePullTime(st.updated_at) || parsePullTime(st.started_at) || parsePullTime(currentScanStamp());
      return ref ? (Date.now() - ref.getTime()) : null;
    }());
    var fresh = ageMs != null && ageMs < 60 * 60 * 1000;
    var showLiveBar = st.state === 'live' && fresh;
    var showBar = pullIsActive(st) || showLiveBar || st.state === 'failed';
    if (showBar) {
      var fillCls = showLiveBar ? ' live' : (st.state === 'failed' ? ' failed' : '');
      html += '<div class="pull-progress-row">' +
        '<div class="pull-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        pct + '" aria-label="Search progress">' +
        '<div class="pull-progress-fill' + fillCls + '" style="width:' + pct + '%"></div></div>' +
        '<span class="pull-progress-pct">' + pct + '%</span></div>';
      var stepText = pullIsActive(st) || showLiveBar ? (label + ' ' + pct + '%') : label;
      html += '<p class="pull-progress-step">' + esc(stepText) + '</p>';
    }
    if (st.state === 'live' && fresh) {
      var fits = st.counts && st.counts.fits != null ? Number(st.counts.fits) : null;
      var viewD = viewSearches();
      if (!weatherOn() && viewD && viewD.counts) fits = Number(viewD.counts.take || 0) + Number(viewD.counts.maybe || 0);
      var banner = 'Loads updated' + (updated ? ' ' + updated : '');
      if (fits != null && isFinite(fits)) banner += ' - ' + fits + ' fit' + (fits === 1 ? '' : 's');
      html += '<p class="pull-progress-banner ok">' + esc(banner) + '</p>';
    } else if (st.state === 'live' && !fresh) {
      var lastWhen = updated || formatChicagoHM(st.started_at) || formatChicagoHM(currentScanStamp());
      var ageLabel = formatAgeOld(ageMs);
      html += '<p class="pull-progress-meta">' +
        esc('Last pull ' + (lastWhen ? lastWhen + ' CT' : '') + (lastWhen && ageLabel ? ' - ' : '') + ageLabel) +
        '</p>';
    } else if (st.state === 'idle') {
      html += '<p class="pull-progress-meta">Last scan' +
        (updated ? ' ' + updated : (currentScanStamp() ? ' ' + esc(currentScanStamp()) : ' - none yet')) +
        (origin ? ' from ' + esc(origin) : '') + '</p>';
    } else if (st.state === 'failed') {
      html += '<p class="pull-progress-banner err">' + esc(st.message || 'Search failed') + '</p>';
    } else if (isPullStuck(st)) {
      html += '<p class="pull-progress-banner err">Search may be stuck</p>';
    }
    if (updated && st.state !== 'idle' && st.state !== 'live') {
      html += '<p class="pull-progress-meta">Last update ' + esc(updated) +
        (origin ? ' | ' + esc(origin) : '') + '</p>';
    }
    html += '</div>';
    return html;
  }

  function updatePullProgressDom() {
    var box = $('pull-progress');
    if (!box) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = renderPullProgressHtml();
    var next = wrap.firstChild;
    if (next) box.replaceWith(next);
    var pill = $('load-fresh-pill');
    if (pill) {
      var fresh = feedFreshnessPillInner();
      pill.className = fresh.cls;
      pill.textContent = fresh.text;
      pill.hidden = !fresh.text;
    }
  }

  function feedFreshnessRef() {
    var st = state.pullStatus;
    var liveAt = st && st.state === 'live' ? parsePullTime(st.updated_at) : null;
    var scanDt = parsePullTime(currentScanStamp());
    return liveAt || scanDt;
  }

  function feedFreshnessPillInner() {
    var st = state.pullStatus;
    var ref = feedFreshnessRef();
    var ageMs = ref ? (Date.now() - ref.getTime()) : null;
    if (st && st.state === 'live' && ageMs != null && ageMs < 60 * 60 * 1000) {
      return { cls: 'fresh-pill live', text: 'Live' };
    }
    if (ageMs == null) return { cls: 'fresh-pill', text: '' };
    return { cls: 'fresh-pill aged', text: formatAgeOld(ageMs) };
  }

  function fetchPullStatus() {
    var url = 'data/pull_status.json?t=' + Date.now();
    return fetchTimed(url, { cache: 'no-store', abortKey: 'pullStatus' }, 10000).then(function (res) {
      if (!res.ok) throw new Error('status ' + res.status);
      return res.json();
    }).then(function (data) {
      if (state.pullCancelled) return state.pullStatus;
      if (!data || typeof data !== 'object') throw new Error('bad status');
      var prev = state.pullStatus;
      // v233: the relay stream (KV pull_live) is newer than the Pages file during and right after a pull.
      if (prev && prev.stream) {
        var pagesAt = parsePullTime(data.updated_at);
        if (!pagesAt || pagesAt.getTime() <= (prev.updated_ms || 0) + 60000) { fetchPullLive(); return prev; }
      }
      state.pullStatus = data;
      state.pullStatusError = '';
      updatePullProgressDom();
      updateAppbar();
      // v336: load boards stay as they were loaded. Status reads never refetch the scan.
      if (!shouldKeepPullStatusPolling()) stopPullStatusPolling();
      return data;
    }).catch(function (err) {
      if (state.pullCancelled || isAbortErr(err)) return;
      if (!state.pullStatus) state.pullStatusError = 'Could not load search status.';
      updatePullProgressDom();
    });
  }

  function stopPullStatusPolling() {
    if (state.pullStatusTimer) {
      clearInterval(state.pullStatusTimer);
      state.pullStatusTimer = null;
    }
  }

  function startPullStatusPolling() {
    if (state.pullStatusTimer) return;
    fetchPullStatus();
    state.pullStatusTimer = setInterval(function () {
      if (!shouldKeepPullStatusPolling() && state.pullStatus && !pullIsActive(state.pullStatus)) {
        stopPullStatusPolling();
        return;
      }
      fetchPullStatus();
    }, 12000);
  }

  function stopFreshPullPolling() {
    if (state.freshPullPollTimer) {
      clearInterval(state.freshPullPollTimer);
      state.freshPullPollTimer = null;
    }
  }

  function startFreshPullPolling() {
    stopFreshPullPolling();
    state.freshPullBaseline = currentScanStamp();
    state.freshPullPollEnd = Date.now() + 15 * 60 * 1000;
    startPullStatusPolling();
    state.freshPullPollTimer = setInterval(function () {
      if (Date.now() > state.freshPullPollEnd) {
        stopFreshPullPolling();
        if (isPullStuck(state.pullStatus) || shouldKeepPullStatusPolling()) updatePullProgressDom();
        return;
      }
      refreshSearches().then(function () {
        var nowStamp = currentScanStamp();
        if (nowStamp && nowStamp !== state.freshPullBaseline) {
          stopFreshPullPolling();
          if (!state.freshPullStatus || state.freshPullStatusType !== 'ok') {
            setFreshPullStatus('New loads arrived (' + nowStamp + ').', 'ok');
          }
        }
      });
    }, 20000);
  }


  // ---------- live pull stream (manual Refresh only) ----------
  // The box writes each board's scored loads to the relay (KV "pull_live") the moment that board
  // finishes (/workspace/bigtex/dashboard/stream_pull.py). Boards polls GET /pull-live every 3 s while a
  // pull runs, shows per-board chips, and merges the new cards in. Opening Boards only shows the last
  // scan and its age. A new pull starts only after Confirm Pull on the 2-step dialog.
  var PULL_LIVE_POLL_MS = 3000;
  var PULL_RUN_STALE_MS = 15 * 60 * 1000;
  var BOARD_LABEL = { truckstop: 'Truckstop', direct_freight: 'Direct Freight', uship: 'uShip' };


  (function addPullLiveStyle() {
    if (document.getElementById('pull-live-css')) return;
    var st = document.createElement('style');
    st.id = 'pull-live-css';
    st.textContent = '' +
      '.pull-live{margin:10px 0 8px;padding:10px 12px;border:1px solid var(--line,#2e2940);border-radius:14px;background:var(--surface,#1a1726)}' +
      '.pull-live.on{border-color:var(--gold,#F2C94C);box-shadow:0 0 0 1px rgba(242,201,76,.25),0 6px 18px rgba(242,201,76,.10)}' +
      '.pull-live .pl-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:15px;color:var(--ink,#f2f0f7)}' +
      '.pull-live.on .pl-head strong{color:var(--gold,#F2C94C)}' +
      '.pull-live .pl-head.idle strong{color:var(--purple-hi,#c4b5fd);font-size:14px}' +
      '.pull-live .pl-head.err strong{color:#F87171}' +
      '.pull-live .pl-time{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--muted,#b9b3cc);font-size:13px}' +
      '.pull-live .pl-last,.pull-live .pl-last-inline{margin:4px 0 0;color:var(--muted,#b9b3cc);font-size:12.5px}' +
      '.pull-live .pl-last-inline{margin:0}' +
      '.pull-live .pl-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
      '.pull-live .pl-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12.5px;font-weight:700;border:1px solid var(--line,#2e2940);background:#14111f;color:var(--ink,#f2f0f7)}' +
      '.pull-live .pl-chip.done{border-color:#34D399;color:#A7F3D0;background:rgba(6,95,70,.35)}' +
      '.pull-live .pl-chip.pulling{border-color:var(--gold,#F2C94C);color:var(--gold,#F2C94C)}' +
      '.pull-live .pl-chip.pulling:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--gold,#F2C94C);animation:plPulse 1s ease-in-out infinite}' +
      '.pull-live .pl-chip.failed{border-color:#F87171;color:#FECACA;background:rgba(159,18,57,.3)}' +
      '.pull-live .pl-chip.skipped{color:var(--muted,#b9b3cc)}' +
      '.pull-live .pl-spin{width:14px;height:14px;border-radius:50%;border:2px solid rgba(242,201,76,.3);border-top-color:var(--gold,#F2C94C);animation:plSpin .8s linear infinite}' +
      '@keyframes plSpin{to{transform:rotate(360deg)}}@keyframes plPulse{50%{opacity:.25}}' +
      'html[data-tab="searches"] #br-dock .br-pull{display:none}' +
      '@media (prefers-reduced-motion:reduce){.pull-live .pl-spin,.pull-live .pl-chip.pulling:before{animation:none}}';
    (document.head || document.documentElement).appendChild(st);
  }());

  function isoToCt(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return '';
    var p = chicagoNowParts(d);
    return p.year + '-' + pad2(p.month) + '-' + pad2(p.day) + ' ' + pad2(p.hour) + ':' + pad2(p.minute) + ' CT';
  }
  function liveActive(L) {
    if (!L || (L.state !== 'requested' && L.state !== 'running')) return false;
    var t = Date.parse(L.updated_at || L.requested_at || '');
    return isFinite(t) && Date.now() - t < PULL_RUN_STALE_MS;
  }
  function liveFinishedMs(L) {
    if (!L) return null;
    var t = NaN;
    if (L.state === 'live') t = Date.parse(L.finished_at || L.updated_at || '');
    else if (L.last_live && L.last_live.finished_at) t = Date.parse(L.last_live.finished_at);
    return isFinite(t) ? t : null;
  }
  function lastPulledMs() {
    var a = liveFinishedMs(state.pullLive) || 0;
    var sd = parsePullTime(state.searches && state.searches.as_of ? state.searches.as_of : currentScanStamp());
    var b = sd ? sd.getTime() : 0;
    return Math.max(a, b) || null;
  }
  function hmCt(ms) {
    var p = chicagoNowParts(new Date(ms));
    var h = p.hour % 12 || 12;
    return h + ':' + pad2(p.minute) + ' ' + (p.hour >= 12 ? 'PM' : 'AM');
  }
  function agoText(ms) {
    if (ms == null || !isFinite(ms)) return '';
    var m = Math.floor(Math.max(0, ms) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + ' h ago';
    return Math.floor(h / 24) + ' d ago';
  }
  function liveToStatus(L) {
    var src = L.sources || {};
    var boards = (L.boards && L.boards.length) ? L.boards : Object.keys(src);
    var done = 0, c = { truckstop: 0, df: 0, uship: 0, fits: 0 };
    boards.forEach(function (b) {
      var x = src[b] || {};
      if (x.state && x.state !== 'pulling') done++;
      var r = Number(x.rows) || 0;
      if (b === 'truckstop') c.truckstop = r; else if (b === 'direct_freight') c.df = r; else if (b === 'uship') c.uship = r;
      c.fits += Number(x.fits) || 0;
    });
    var st = L.state === 'requested' ? 'queued' : L.state;
    var pct = st === 'live' ? 100 : (st === 'queued' ? 5 : Math.round(10 + 80 * (boards.length ? done / boards.length : 0)));
    var upd = Date.parse(L.updated_at || '');
    return {
      state: st, pct: pct, origin: L.origin || '',
      started_at: isoToCt(L.started_at || L.requested_at), updated_at: isoToCt(L.updated_at),
      counts: c, message: st === 'failed' ? 'Board search failed' : (st === 'live' ? 'Loads are live' : 'Pulling fresh loads'),
      sources: src, boards: boards, stream: true, updated_ms: isFinite(upd) ? upd : 0,
      take: (L.feed && L.feed.counts) ? Number(L.feed.counts.take || 0)
        : ((state.searches && state.searches.stream && state.searches.stream.pull_id === L.pull_id && state.searches.counts) ? Number(state.searches.counts.take || 0) : null)
    };
  }
  function applyStreamFeed(feed) {
    state.searchesFromStream = true;
    applySearches(feed, { offline: false, savedAt: rememberSearches(feed) });
    if (state.tab === 'searches') {
      var y = window.scrollY || 0;
      renderSearches();
      try { window.scrollTo(0, y); } catch (e) { /* ignore */ }
    }
    try { document.dispatchEvent(new CustomEvent('blackram:data', { detail: { kind: 'searches' } })); } catch (err) { /* old browser */ }
  }
  function onPullLive(L, full) {
    var prev = state.pullLive;
    var wasActive = liveActive(prev);
    state.pullLive = L;
    var st = liveToStatus(L);
    var cur = state.pullStatus;
    var curAt = cur ? (cur.stream ? cur.updated_ms : ((parsePullTime(cur.updated_at) || { getTime: function () { return 0; } }).getTime())) : 0;
    if (liveActive(L) || !cur || st.updated_ms + 60000 >= curAt) {
      state.pullStatus = st;
      updatePullProgressDom();
      updateAppbar();
      try { document.dispatchEvent(new CustomEvent('blackram:pull-stream', { detail: { status: st } })); } catch (err) { /* old browser */ }
    }
    var f = full ? L.feed : null;
    if (f && f.loads && (L.state === 'running' || L.state === 'live')) {
      var curAsOf = state.searches && state.searches.as_of ? String(state.searches.as_of) : '';
      var sameFeed = state.searches && state.searches.stream && f.stream &&
        state.searches.stream.pull_id === f.stream.pull_id &&
        String((state.searches.stream.boards_done || []).join(',')) === String((f.stream.boards_done || []).join(',')) &&
        curAsOf === String(f.as_of || '');
      if (!sameFeed && (!curAsOf || String(f.as_of || '') >= curAsOf || (prev && prev.pull_id === L.pull_id))) applyStreamFeed(f);
    }
    if (wasActive && !liveActive(L)) {
      if (L.state === 'live') {
        var fits = st.counts.fits;
        setFreshPullStatus('Loads are live - ' + fits + ' fit' + (fits === 1 ? '' : 's'), 'ok');
        stopFreshPullPolling();
      } else if (L.state === 'failed') setFreshPullStatus('Board search failed. Tap Refresh to try again.', 'err');
    }
    if (liveActive(L)) startPullLivePolling(); else stopPullLivePolling();
    updatePullLiveStrip();
  }
  function fetchPullLive() {
    if (state.pullLiveInflight) return state.pullLiveInflight;
    var L0 = state.pullLive;
    var url = RELAY_URL + '/pull-live' + (L0 && L0.seq && state.searches ? '?since=' + encodeURIComponent(L0.seq) : '');
    state.pullLiveInflight = fetchTimed(url, { cache: 'no-store', abortKey: 'pullLive' }, 8000).then(function (r) {
      if (!r.ok) throw new Error('pull-live ' + r.status);
      return r.json();
    }).then(function (j) {
      if (state.pullCancelled) return null;
      if (!j || !j.ok || !j.data) return null;
      onPullLive(j.data, !j.same);
      return j.data;
    }).catch(function () { return null; }).then(function (x) { state.pullLiveInflight = null; return x; });
    return state.pullLiveInflight;
  }
  function startPullLivePolling() {
    state.pullLivePollEnd = Date.now() + 20 * 60 * 1000;
    if (state.pullLiveTimer) return;
    state.pullLiveTimer = setInterval(function () {
      if (Date.now() > state.pullLivePollEnd) { stopPullLivePolling(); return; }
      if (document.visibilityState === 'hidden') return;
      fetchPullLive();
      updatePullLiveStrip();
    }, PULL_LIVE_POLL_MS);
  }
  function stopPullLivePolling() {
    if (state.pullLiveTimer) { clearInterval(state.pullLiveTimer); state.pullLiveTimer = null; }
  }
  function pullWatchActive() {
    return !!(state.freshPullBusy || liveActive(state.pullLive) || state.searchRefreshing || state.searchInflight || state.freshPullPollTimer || state.pullLiveTimer || state.pullStatusTimer);
  }
  function cancelLoadPull() {
    state.pullCancelled = true;
    abortOp('pullReq');
    abortOp('df');
    abortOp('pullLive');
    abortOp('pullStatus');
    abortOp('searches');
    state.freshPullBusy = false;
    state.pullConfirmOk = false;
    state.searchInflight = null;
    state.pullLiveInflight = null;
    stopFreshPullPolling();
    stopPullLivePolling();
    stopPullStatusPolling();
    setSearchRefreshing(false);
    setFreshPullStatus('Pull paused / cancelled', 'ok');
    pullEvt('cancel');
    var goBtn = $('fresh-pull-go');
    if (goBtn) { goBtn.disabled = false; goBtn.textContent = pullsPaused() ? 'Pulls paused' : 'Pull fresh loads'; goBtn.removeAttribute('aria-busy'); }
    updatePullLiveStrip();
    updateAppbar();
    if (window.BlackRamPullBar && BlackRamPullBar.toast) BlackRamPullBar.toast('Pull paused / cancelled', '', null, 2800);
    if (window.BlackRamPullBar && BlackRamPullBar.cancelPull) BlackRamPullBar.cancelPull();
  }
  // v336: returning to the app does not refetch pull-live or redraw Load Boards.

  function pullChipHtml(b, x) {
    var name = BOARD_LABEL[b] || b;
    var st = (x && x.state) || 'pulling';
    var txt, cls = st;
    if (st === 'done') {
      var r = Number(x.rows) || 0, f = Number(x.fits) || 0;
      txt = name + ': done ' + r + ' load' + (r === 1 ? '' : 's') + (f ? ', ' + f + ' fit' + (f === 1 ? '' : 's') : '');
    } else if (st === 'failed') txt = name + ': failed' + (x.message ? ' (' + x.message + ')' : '');
    else if (st === 'skipped') txt = name + ': skipped';
    else { txt = name + ': pulling...'; cls = 'pulling'; }
    return '<span class="pl-chip ' + cls + '">' + esc(txt) + '</span>';
  }

  (function addBoardsLayoutStyle() {
    if (document.getElementById('boards-layout-css')) return;
    var st = document.createElement('style');
    st.id = 'boards-layout-css';
    st.textContent = '' +
      '.sr-only{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
      '.searches-hero.compact{padding:0;margin:0 0 4px;background:none;border:0;box-shadow:none}' +
      '.searches-hero.compact .search-counts.chip-row{margin:0 0 4px!important;padding:2px 0!important;flex-wrap:wrap!important;overflow-x:visible;row-gap:8px}' +
      '.searches-hero.compact .search-counts.chip-row .chip{min-height:44px;min-width:44px;padding:0 10px 0 12px;font-size:13.5px}' +
      '.searches-hero.compact .chip .l{font-size:13.5px}.searches-hero.compact .chip .n{min-width:22px;font-size:12px}' +
      '.pull-live.plc{margin:6px 0 6px;padding:8px 10px;border-radius:12px}' +
      '.plc-row1{display:flex;align-items:center;gap:8px}' +
      '.plc-from{flex:1;min-width:0;font-weight:800;font-size:14px;color:var(--gold,#F2C94C);line-height:1.25;white-space:normal}' +
      '.plc-refresh{flex:none;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--purple,#a78bfa);background:var(--purple,#a78bfa);color:var(--gold-ink,#0f0d17);font:inherit;font-size:13px;font-weight:800}' +
      '.plc-refresh:disabled{opacity:.6;background:transparent;color:var(--purple-hi,#c4b5fd)}' +
      '.plc-refresh.is-paused{background:rgba(232,163,23,.16);border-color:#E8A317;color:#fff6df}' +
      '.plc-paused{color:#fff6df;font-weight:800}' +
      '.plc-row2{display:flex;align-items:flex-start;flex-wrap:wrap;gap:4px 6px;margin-top:4px;font-size:12.5px;color:var(--muted,#b9b3cc);white-space:normal;line-height:1.35}' +
      '.plc-row2::-webkit-scrollbar{display:none}' +
      '.plc-sep{opacity:.4}.plc-on{color:var(--gold,#F2C94C)}.plc-err{color:#F87171}.plc-pin{color:var(--purple-hi,#c4b5fd)}' +
      '.plc-b{font-weight:700}.plc-b.done{color:#A7F3D0}.plc-b.pulling{color:var(--gold,#F2C94C)}.plc-b.failed{color:#FECACA}' +
      '.pull-live.plc .pl-spin{width:12px;height:12px}' +
      '.search-controls.compact{margin:0 0 8px;padding:0;background:none;border:0;box-shadow:none}' +
      '.search-controls.compact .bx-row{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px;padding:1px 0}' +
      '.search-controls.compact .bx-row::-webkit-scrollbar{display:none}' +
      '.search-controls.compact .bx-row>*{flex:none}' +
      '.search-controls.compact .search-count{min-height:44px;padding:0 10px;font-size:13px;gap:6px}' +
      '.search-controls.compact .search-count .n{min-width:20px;padding:0 6px;font-size:12px}' +
      '.search-controls.compact .search-filter-row button,.search-controls.compact .search-filter-row .chip{min-height:44px!important;min-width:44px!important;padding:0 11px!important;font-size:13px!important}' +
      '#searches-root .search-group>h3,#searches-root .search-group>summary{margin-top:4px}' +
      '.search-controls.compact .bx-sort select{min-height:30px;padding:2px 8px;font-size:12.5px;border-radius:999px}' +
      '.boards-below{margin-top:14px;padding-top:8px;border-top:1px solid var(--line,#2e2940)}' +
      '.boards-below .boards-scan{margin:0 0 6px}' +
      '.freshness-bar.compact{margin:0 0 6px}' +
      'article.search-card.collapsible.is-collapsed > .cs-extra,article.combo-card.collapsible.is-collapsed > .cs-extra{display:block!important}' +
      'article.search-card.collapsible:not(.is-collapsed) > .cs-extra,article.combo-card.collapsible:not(.is-collapsed) > .cs-extra{display:none!important}' +
      '.cs-why{white-space:normal!important;overflow:visible!important;text-overflow:unset!important;font-weight:800;color:#E8C36A;line-height:1.3}' +
      '.cs-wxoff{display:block;margin-top:2px;font-size:12px;font-weight:800;color:#C4B5FD;line-height:1.3}' +
      '.cc-extra{padding:0 12px 10px 16px}' +
      '.cc-extra-leg{display:flex;gap:8px;align-items:flex-start;margin:6px 0 0}' +
      '.cc-extra-body{min-width:0;flex:1}' +
      '.cc-extra-route{font-size:13px;font-weight:800;color:var(--ink,#f2f0f7)}' +
      '.no-fits{margin:8px 0 12px;padding:12px 14px;border-radius:16px;background:#1a1726;border:1px solid #2e2a3d}' +
      '.nf-title{margin:0;font-family:var(--font-display,"Archivo Black",sans-serif);font-size:22px;font-weight:400;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:#F2C94C;font-synthesis:none}' +
      '.nf-sub{margin:4px 0 8px;font-size:13px;font-weight:700;color:var(--c-text-2,#d2cce4)}' +
      '.nf-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}' +
      '.nf-jump{display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;gap:0 10px;width:100%;text-align:left;padding:10px 12px;min-height:44px;border-radius:12px;border:1px solid #2e2a3d;background:#14111f;color:inherit}' +
      '.nf-lane{grid-column:1;font-weight:800;font-size:14px}' +
      '.nf-net{grid-column:2;grid-row:1/span 2;align-self:center;font-weight:900;color:#F2C94C}' +
      '.nf-why{grid-column:1;font-size:12px;font-weight:700;color:#E8C36A}' +
      '.bm-legend{display:flex;flex-wrap:wrap;gap:8px 14px;margin:8px 0 0;font-size:12.5px;font-weight:700;color:var(--c-text-2,#d2cce4)}' +
      '.bm-legend .bm-lg{display:inline-flex;align-items:center;gap:6px}' +
      '.bm-legend .bm-pin{width:20px;height:20px;font-size:11px}' +
      '.br-boards-map .leaflet-top.leaflet-left{margin-top:8px;margin-left:8px}' +
      '.br-boards-map .leaflet-control-zoom a{width:32px;height:32px;line-height:30px;font-size:18px}' +
      '.cs-extra{padding:0 14px 10px 16px;margin-top:-4px}' +
      '.cs-extra .ld-notes{margin:2px 0 0}' +
      '.ld-mini{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline;font-size:12.5px;color:var(--text,#ece9f5)}' +
      '.ld-mini b{color:var(--purple-hi,#c4b5fd);font-weight:800;font-size:11px;letter-spacing:.04em}' +
      '.ld-times{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0 6px}' +
      '.ld-when{display:flex;flex-direction:column;padding:6px 9px;border-radius:10px;background:#14111f;border:1px solid var(--line,#2e2940);min-width:0}' +
      '.ld-when-l{font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--purple-hi,#c4b5fd)}' +
      '.ld-when-d{font-weight:800;font-size:14px;color:var(--ink,#f2f0f7)}' +
      '.ld-when-t{font-size:12.5px;font-weight:700;color:var(--gold,#F2C94C)}.ld-when-t.tbd{color:var(--muted,#b9b3cc);font-weight:600}' +
      '.ld-notes{margin:0 0 6px;font-size:13px;line-height:1.35;color:var(--ink,#f2f0f7);overflow-wrap:anywhere}' +
      '.ld-notes.clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer;margin-bottom:0}' +
      '.ld-notes.clamp.open{display:block;-webkit-line-clamp:unset}' +
      '.ld-notes.empty{color:var(--muted,#b9b3cc)}' +
      '.ld-notes-l{font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--purple-hi,#c4b5fd);margin-right:4px}' +
      '.ld-notes-more{display:block;margin:0 0 6px;padding:2px 0;background:none;border:0;color:var(--gold,#F2C94C);font:inherit;font-size:12.5px;font-weight:800}' +
      '.cc-leg .ld-times{margin:4px 0}' +
      '.br-boards-map{height:240px;margin-top:4px;border-radius:12px;overflow:hidden;border:1px solid var(--line,#2e2940);background:#1a1822}' +
      '.br-boards-map .leaflet-control-attribution{font-size:9px;padding:0 4px;background:rgba(15,13,23,.7);color:#b9b3cc}' +
      '.br-boards-map .leaflet-control-attribution a{color:#c4b5fd}' +
      '.br-boards-map .leaflet-bar a{width:28px;height:28px;line-height:28px;background:#1f1a33;color:#f2f0f7;border-color:#2e2940}' +
      '.bm-pin{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;font-weight:900;font-size:13px;border:2px solid #0f0d17;box-shadow:0 0 0 2px rgba(255,255,255,.85)}' +
      '.bm-pin.truck{background:#F2C94C;color:#0f0d17}.bm-pin.start{background:#a78bfa;color:#0f0d17}' +
      '.bm-tip{background:#1f1a33;color:#f2f0f7;border:1px solid #2e2940;font-weight:700;font-size:11.5px;padding:2px 6px;box-shadow:none}' +
      '.bm-tip:before{display:none}' +
      '.map-note{margin:6px 0 0}';
    (document.head || document.documentElement).appendChild(st);
  }());

  function boardsFromText() {
    var launch = searchLaunchOrigin();
    if (!launch || !launch.label) return '';
    return 'From ' + launch.label;
  }
  function boardsAfterText() {
    var launch = searchLaunchOrigin();
    if (!launch || !launch.load_no) return '';
    var md = '';
    if (launch.date && launch.date.length >= 10) md = Number(launch.date.slice(5, 7)) + '/' + Number(launch.date.slice(8, 10));
    return 'After ' + launch.load_no + (md ? ' delivers ' + md : '');
  }
  function pullChipMini(b, x) {
    var name = { truckstop: 'TS', direct_freight: 'DF', uship: 'uShip' }[b] || b;
    var st = (x && x.state) || 'pulling';
    var txt = st === 'done' ? name + ' ' + (Number(x.rows) || 0) + (Number(x.fits) ? ' (' + Number(x.fits) + ' fit)' : '')
      : st === 'failed' ? name + ' failed' : st === 'skipped' ? name + ' skipped' : name + ' ...';
    return '<span class="plc-b ' + (st === 'done' ? 'done' : st === 'failed' ? 'failed' : st === 'skipped' ? 'skipped' : 'pulling') + '">' + esc(txt) + '</span>';
  }
  // v237: one compact header - origin, last pulled + per-board status on one line, Refresh.
  function pullLiveStripHtml() {
    var L = state.pullLive;
    var active = liveActive(L) || !!state.freshPullBusy;
    var last;
    if (active) {
      var ll = L && L.last_live && Date.parse(L.last_live.finished_at || '');
      last = (ll && isFinite(ll)) ? ll : (state.prePullLastMs || null);
    } else {
      last = lastPulledMs();
      state.prePullLastMs = last;
    }
    var from = boardsFromText();
    var html = '<div class="pull-live plc' + (active ? ' on' : '') + '" id="pull-live-strip" aria-live="polite">' +
      '<div class="plc-row1"><span class="plc-from">' + esc(from || 'Load Boards') + '</span>' +
      '<button type="button" class="plc-refresh' + (pullsPaused() ? ' is-paused' : '') + '" id="search-refresh-btn" aria-label="' +
        (pullsPaused() ? 'Load pulls paused. Tap for how to resume.' : 'Pull fresh loads now') + '"' +
        '>' + (active || state.searchRefreshing ? 'Cancel' : (pullsPaused() ? 'Paused' : 'Refresh')) + '</button></div>';
    var line = [];
    if (active) {
      var t0 = L && Date.parse(L.started_at || L.requested_at || '');
      var el = isFinite(t0) && t0 ? Math.max(0, Math.floor((Date.now() - t0) / 1000)) : null;
      line.push('<span class="pl-spin" aria-hidden="true"></span><strong class="plc-on">Pulling' + (el != null ? ' ' + Math.floor(el / 60) + ':' + pad2(el % 60) : '') + '</strong>');
      if (!L || L.state === 'requested') line.push('<span class="plc-b pulling">starting</span>');
      else (L.boards && L.boards.length ? L.boards : ['truckstop', 'direct_freight']).forEach(function (b) { line.push(pullChipMini(b, (L.sources || {})[b])); });
    } else if (L && L.state === 'failed' && liveFinishedMs(L) == null) {
      line.push('<strong class="plc-err">Last pull failed</strong>');
      if (last) line.push('<span>' + esc('Pulled ' + hmCt(last) + ' CT') + '</span>');
    } else {
      var when = last ? 'Pulled ' + agoText(Date.now() - last) : 'No pull yet';
      line.push('<span class="plc-when">' + esc(when) +
        (!getRelayPin() ? ' - <span class="plc-pin">PIN needed</span>' : '') + '</span>');
      if (pullsPaused()) line.push('<span class="plc-paused">Pulls paused</span>');
    }
    html += '<div class="plc-row2">' + line.join('<span class="plc-sep" aria-hidden="true">|</span>') + '</div>';
    return html + '</div>';
  }
  function updatePullLiveStrip() {
    var el = $('pull-live-strip');
    if (!el) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = pullLiveStripHtml();
    if (wrap.firstChild) el.replaceWith(wrap.firstChild);
  }
  setInterval(function () {
    if (state.tab !== 'searches') return;
    var on = liveActive(state.pullLive) || !!state.freshPullBusy;
    // Tick while pulling, plus one final repaint when the pull (or a declined request) ends.
    if (on || state.stripWasOn) updatePullLiveStrip();
    state.stripWasOn = on;
  }, 1000);

  function submitFreshPull(mode) {
    var f = $('fresh-pull-form');
    if (!f) return false;
    state.freshPullMode = mode;
    if (typeof f.requestSubmit === 'function') f.requestSubmit();
    else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    return true;
  }
  // v317: no auto pull anywhere. A tap only opens the confirm dialog; Confirm Pull is the starter.

  function ensurePullConfirm() {
    if ($('pull-confirm')) return;
    var wrap = document.createElement('div');
    wrap.id = 'pull-confirm';
    wrap.className = 'pull-confirm';
    wrap.hidden = true;
    wrap.setAttribute('role', 'presentation');
    wrap.innerHTML =
      '<div class="pull-confirm-card" role="dialog" aria-modal="true" aria-labelledby="pull-confirm-title" aria-describedby="pull-confirm-copy">' +
        '<p class="pull-confirm-kicker">Step 2 of 2</p>' +
        '<h2 id="pull-confirm-title">Confirm load pull</h2>' +
        '<p id="pull-confirm-copy">Dispatch handles load pulls now. Confirm only if you still need this app to start a fresh board search. Cancel leaves the boards unchanged.</p>' +
        '<div class="pull-confirm-actions">' +
          '<button type="button" id="pull-confirm-cancel" data-pull-confirm="cancel">Cancel</button>' +
          '<button type="button" id="pull-confirm-go" data-pull-confirm="go">Confirm Pull</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (ev) {
      var go = ev.target && ev.target.closest ? ev.target.closest('[data-pull-confirm="go"]') : null;
      if (go) { runConfirmedPull(); return; }
      var cancel = ev.target && ev.target.closest ? ev.target.closest('[data-pull-confirm="cancel"]') : null;
      if (cancel || ev.target === wrap) closePullConfirm();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && wrap && !wrap.hidden) {
        ev.preventDefault();
        closePullConfirm();
      }
    });
  }

  function openPullConfirm(pending) {
    if (pullsPaused()) { refusePausedPull(); return; }
    ensurePullConfirm();
    state.pullConfirmPending = pending || { kind: 'form', mode: 'manual' };
    state.pullConfirmOk = false;
    var el = $('pull-confirm');
    if (!el) return;
    el.hidden = false;
    document.documentElement.classList.add('sheet-open');
    document.documentElement.classList.add('pull-confirm-open');
    var cancel = $('pull-confirm-cancel');
    if (cancel) {
      try { cancel.focus({ preventScroll: true }); } catch (err) { cancel.focus(); }
    }
  }

  function closePullConfirm() {
    var el = $('pull-confirm');
    if (el) el.hidden = true;
    state.pullConfirmPending = null;
    state.pullConfirmOk = false;
    document.documentElement.classList.remove('sheet-open');
    document.documentElement.classList.remove('pull-confirm-open');
  }

  function runConfirmedPull() {
    var pending = state.pullConfirmPending || { kind: 'form', mode: 'manual' };
    var el = $('pull-confirm');
    if (el) el.hidden = true;
    state.pullConfirmPending = null;
    document.documentElement.classList.remove('sheet-open');
    document.documentElement.classList.remove('pull-confirm-open');
    state.pullConfirmOk = true;
    if (pending.kind === 'df') {
      if (state.dfLastPayload) dfLiveSearch(state.dfLastPayload, true);
      state.pullConfirmOk = false;
      return;
    }
    if (!$('fresh-pull-form')) {
      state.pullConfirmOk = false;
      return;
    }
    submitFreshPull(pending.mode || 'manual');
  }

  function renderConnectPanel() {
    if (!state.relayConnectOpen) return '';
    var connected = !!getRelayPin();
    var msg = state.relayConnectMsg || (connected ? 'Connected - PIN saved on this phone.' : 'Enter your app PIN once to pull loads and sync deliveries.');
    var msgCls = state.relayConnectErr ? ' err' : (connected && !state.relayConnectMsg ? ' ok' : (state.relayConnectMsg && !state.relayConnectErr ? ' ok' : ''));
    return '<div class="relay-connect-panel" id="relay-connect-panel">' +
      '<h3>Connect to Grok Bot</h3>' +
      '<form id="relay-connect-form" action="#" class="relay-connect-form">' +
        '<input type="password" id="relay-pin-input" inputmode="numeric" autocomplete="off" placeholder="' + (connected ? 'PIN saved (enter new to change)' : 'Enter app PIN') + '">' +
        '<button type="submit" class="btn primary" id="relay-pin-save">Save PIN</button>' +
        (connected ? '<button type="button" class="btn" id="relay-pin-clear">Disconnect</button>' : '') +
      '</form>' +
      '<p class="relay-connect-status' + msgCls + '" id="relay-connect-status">' + esc(msg) + '</p>' +
      '</div>';
  }

  function renderFreshPull() {
    var origin = state.freshOriginRec || searchLaunchOrigin() || currentTruckPoint() || {};
    var originLabel = state.freshOriginText != null ? state.freshOriginText : (origin.label || '');
    var destLabel = state.freshDestText || '';
    var anyChecked = state.freshAnywhere !== false;
    var rad = Number(state.freshRadius || 150);
    var connected = !!getRelayPin();
    var stText = state.freshPullStatus || '';
    var stCls = state.freshPullStatusType ? (' ' + state.freshPullStatusType) : '';
    return '<div class="fresh-pull-top" id="fresh-pull">' +
      '<div class="fresh-pull-head">' +
        '<h3>Pull fresh loads</h3>' +
        '<span class="fresh-pull-badge' + (connected ? ' connected' : '') + '">' + (connected ? 'Connected' : 'PIN needed') + '</span>' +
      '</div>' +
      '' +
      '<form id="fresh-pull-form" action="#" class="fresh-pull-form">' +
        '<label class="fresh-pull-field">Origin' +
          '<div class="truck-at-lookup">' +
            '<input type="text" id="fresh-origin" placeholder="City, address, or ZIP" value="' + esc(originLabel) + '" autocomplete="off" autocapitalize="words">' +
            '<ul class="truck-at-suggests" id="fresh-origin-suggests" hidden></ul>' +
          '</div></label>' +
        '<button type="button" class="btn fresh-pull-gps-btn" id="fresh-origin-gps">Use my GPS</button>' +
        '<label class="fresh-pull-anywhere"><input type="checkbox" id="fresh-anywhere"' + (anyChecked ? ' checked' : '') + '> Anywhere</label>' +
        '<label class="fresh-pull-field" id="fresh-dest-wrap">Destination' +
          '<div class="truck-at-lookup">' +
            '<input type="text" id="fresh-dest" placeholder="City, address, or ZIP" value="' + esc(destLabel) + '" autocomplete="off" autocapitalize="words"' + (anyChecked ? ' disabled' : '') + '>' +
            '<ul class="truck-at-suggests" id="fresh-dest-suggests" hidden></ul>' +
          '</div></label>' +
        '<label class="fresh-pull-field">Deadhead radius' +
          '<select id="fresh-radius">' +
            '<option value="50"' + (rad === 50 ? ' selected' : '') + '>50 mi</option>' +
            '<option value="100"' + (rad === 100 ? ' selected' : '') + '>100 mi</option>' +
            '<option value="150"' + (rad === 150 ? ' selected' : '') + '>150 mi</option>' +
            '<option value="250"' + (rad === 250 ? ' selected' : '') + '>250 mi</option>' +
          '</select></label>' +
        '<button type="submit" class="fresh-pull-go-btn' + (pullsPaused() ? ' is-paused' : '') + '" id="fresh-pull-go"' + (state.freshPullBusy ? ' aria-busy="true" aria-label="Tap again to cancel" title="Tap again to cancel"' : '') + '>' +
          (state.freshPullBusy ? 'Tap again to cancel' : (pullsPaused() ? 'Pulls paused' : 'Pull fresh loads')) +
        '</button>' +
      '</form>' +
      '<p class="fresh-pull-status' + stCls + '" id="fresh-pull-status">' + esc(stText) + '</p>' +
      renderPullProgressHtml() +
      '</div>';
  }

  function bindSuggestInput(inputId, listId, onPick) {
    var input = $(inputId);
    var box = $(listId);
    if (!input || !box) return;
    var timer = null, gen = 0;
    input.addEventListener('input', function () {
      var q = input.value || '';
      if (timer) clearTimeout(timer);
      if (q.trim().length < 3) { box.hidden = true; box.innerHTML = ''; return; }
      var g = ++gen;
      timer = setTimeout(function () {
        suggestPlaces(q).then(function (items) {
          if (g !== gen) return;
          if (!items || !items.length) { box.hidden = true; box.innerHTML = ''; return; }
          box.innerHTML = items.map(function (it, i) {
            return '<li><button type="button" class="truck-at-suggest" data-idx="' + i + '">' + esc(it.label) + '</button></li>';
          }).join('');
          box._items = items;
          box.hidden = false;
        }).catch(function () { box.hidden = true; });
      }, 300);
    });
    box.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.truck-at-suggest') : null;
      if (!btn) return;
      var rec = (box._items || [])[Number(btn.getAttribute('data-idx'))];
      if (!rec) return;
      input.value = rec.label;
      box.hidden = true;
      if (onPick) onPick(rec);
    });
  }

  function resolvePlaceIfTyped(inputEl, currentRec) {
    var text = inputEl ? String(inputEl.value || '').trim() : '';
    if (!text) return Promise.resolve(null);
    if (currentRec && currentRec.lat != null && currentRec.lon != null &&
        String(currentRec.label || '').trim().toLowerCase() === text.toLowerCase()) {
      return Promise.resolve({ label: currentRec.label, lat: Number(currentRec.lat), lon: Number(currentRec.lon) });
    }
    return suggestPlaces(text).then(function (items) {
      if (items && items.length && items[0].lat != null) {
        var top = items[0];
        if (inputEl) inputEl.value = top.label || text;
        return { label: top.label || text, lat: Number(top.lat), lon: Number(top.lon) };
      }
      return null;
    }).catch(function () { return null; });
  }

  // v120: tell the global pull bar (pullbar.js) when a pull starts, is accepted, or fails.
  function pullEvt(phase, message) {
    try { document.dispatchEvent(new CustomEvent('blackram:pull', { detail: { phase: phase, message: message || '', origin: (state.freshOriginText || '') } })); } catch (err) { /* old browser */ }
  }

  function setFreshPullStatus(text, type) {
    state.freshPullStatus = text || '';
    state.freshPullStatusType = type || '';
    var st = $('fresh-pull-status');
    if (st) {
      st.textContent = state.freshPullStatus;
      st.className = 'fresh-pull-status' + (type ? (' ' + type) : '');
    }
  }

  function bindConnectPanel() {
    var gear = $('relay-gear-btn');
    if (gear && !gear._bound) {
      gear._bound = true;
      gear.addEventListener('click', function () {
        state.relayConnectOpen = !state.relayConnectOpen;
        state.relayConnectMsg = '';
        state.relayConnectErr = false;
        renderSearches();
      });
    }
    var form = $('relay-connect-form');
    if (form && !form._bound) {
      form._bound = true;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var inp = $('relay-pin-input');
        var val = inp ? String(inp.value || '').trim() : '';
        if (!val) {
          state.relayConnectMsg = 'Type your PIN first.';
          state.relayConnectErr = true;
          renderSearches();
          return;
        }
        setRelayPin(val);
        state.relayConnectMsg = 'PIN saved on this phone.';
        state.relayConnectErr = false;
        state.relayConnectOpen = false;
        renderSearches();
        flushDeliveredOutbox();
      });
    }
    var clearBtn = $('relay-pin-clear');
    if (clearBtn && !clearBtn._bound) {
      clearBtn._bound = true;
      clearBtn.addEventListener('click', function () {
        setRelayPin('');
        state.relayConnectMsg = 'Disconnected - PIN removed.';
        state.relayConnectErr = false;
        renderSearches();
      });
    }
  }

  function bindFreshPull() {
    var form = $('fresh-pull-form');
    if (!form || form._bound) return;
    form._bound = true;
    var originRec = state.freshOriginRec || searchLaunchOrigin() || (currentTruckPoint() ? { label: currentTruckPoint().label, lat: currentTruckPoint().lat, lon: currentTruckPoint().lon } : null);
    var destRec = state.freshDestRec || null;
    var originInp = $('fresh-origin');
    var destInp = $('fresh-dest');
    var radSel = $('fresh-radius');
    if (originInp) originInp.addEventListener('input', function () { state.freshOriginText = originInp.value; });
    if (destInp) destInp.addEventListener('input', function () { state.freshDestText = destInp.value; });
    if (radSel) radSel.addEventListener('change', function () { state.freshRadius = Number(radSel.value) || 150; });
    bindSuggestInput('fresh-origin', 'fresh-origin-suggests', function (rec) { originRec = rec; state.freshOriginRec = rec; state.freshOriginText = rec.label; });
    bindSuggestInput('fresh-dest', 'fresh-dest-suggests', function (rec) { destRec = rec; state.freshDestRec = rec; state.freshDestText = rec.label; });
    var any = $('fresh-anywhere');
    var dest = $('fresh-dest');
    function syncAnywhere() {
      var chk = !!(any && any.checked);
      state.freshAnywhere = chk;
      if (dest) dest.disabled = chk;
      var wrap = $('fresh-dest-wrap');
      if (wrap) wrap.hidden = chk;
    }
    if (any) any.addEventListener('change', syncAnywhere);
    syncAnywhere();
    var gps = $('fresh-origin-gps');
    if (gps) gps.addEventListener('click', function () {
      if (!navigator.geolocation) {
        setFreshPullStatus('This browser cannot share a location.', 'err');
        return;
      }
      setFreshPullStatus('Finding your GPS location...', '');
      navigator.geolocation.getCurrentPosition(function (pos) {
        reverseGeocode(pos.coords.latitude, pos.coords.longitude).then(function (rec) {
          originRec = rec;
          var inp = $('fresh-origin');
          if (inp) inp.value = rec.label || '';
          state.freshOriginUserSet = true; setFreshPullStatus('Using GPS: ' + (rec.label || 'Current location'), '');
        });
      }, function () {
        setFreshPullStatus('Location was not available. Type a city or ZIP.', 'err');
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (state.freshPullBusy || liveActive(state.pullLive)) { cancelLoadPull(); return; }
      if (pullsPaused()) { refusePausedPull(); return; }
      if (!getRelayPin()) {
        state.relayConnectOpen = true;
        state.relayConnectMsg = 'Enter your app PIN to pull fresh loads.';
        state.relayConnectErr = true;
        setFreshPullStatus('Enter your app PIN in Connect first.', 'err');
        renderSearches();
        var pinInput = $('relay-pin-input');
        if (pinInput) pinInput.focus();
        return;
      }
      var mode = state.freshPullMode || 'manual';
      state.freshPullMode = '';
      if (mode === 'auto') {
        state.freshPullAutoRun = false;
        setFreshPullStatus('Automatic load pulls are off. Dispatch handles load pulls now.', 'err');
        return;
      }
      state.freshPullAutoRun = false;
      var cooldownLeft = state.freshPullLastOkAt ? Math.ceil((120000 - (Date.now() - state.freshPullLastOkAt)) / 1000) : 0;
      if (liveActive(state.pullLive)) {
        state.pullConfirmOk = false;
        setFreshPullStatus('A pull is already running - loads appear below as each board finishes.', 'ok');
        startPullLivePolling();
        return;
      }
      if (cooldownLeft > 0) {
        state.pullConfirmOk = false;
        setFreshPullStatus('Search already running - wait ' + cooldownLeft + 's before starting another.', 'err');
        return;
      }
      if (!state.pullConfirmOk) {
        openPullConfirm({ kind: 'form', mode: mode });
        return;
      }
      if (pullsPaused()) { refusePausedPull(); return; }
      state.pullCancelled = false;
      state.freshPullBusy = true;
      var goBtn = $('fresh-pull-go');
      if (goBtn) { goBtn.disabled = false; goBtn.textContent = 'Tap again to cancel'; goBtn.setAttribute('aria-label', 'Tap again to cancel'); goBtn.setAttribute('title', 'Tap again to cancel'); goBtn.setAttribute('aria-busy', 'true'); }
      setFreshPullStatus(mode === 'auto' ? 'Pulling fresh loads...' : 'Sending request to Grok Bot...', '');
      updatePullLiveStrip();
      pullEvt('start');

      var originEl = $('fresh-origin');
      var destEl = $('fresh-dest');
      var isAny = !!(any && any.checked);
      var rad = Number($('fresh-radius') && $('fresh-radius').value) || 150;

      Promise.all([
        resolvePlaceIfTyped(originEl, originRec),
        isAny ? Promise.resolve('anywhere') : resolvePlaceIfTyped(destEl, destRec)
      ]).then(function (resolved) {
        var o = resolved[0];
        var d = resolved[1];
        if (state.pullCancelled) return;
        if (!o || o.lat == null || o.lon == null) {
          state.freshPullBusy = false;
          state.pullConfirmOk = false;
          if (goBtn) { goBtn.disabled = false; goBtn.textContent = 'Pull fresh loads'; goBtn.removeAttribute('aria-busy'); }
          setFreshPullStatus('Pick an origin city, ZIP, or tap Use my GPS.', 'err');
          pullEvt('error', 'Pick an origin city, ZIP, or tap Use my GPS.');
          return;
        }
        originRec = o;
        if (!isAny && (!d || d === 'anywhere' || d.lat == null || d.lon == null)) {
          state.freshPullBusy = false;
          state.pullConfirmOk = false;
          if (goBtn) { goBtn.disabled = false; goBtn.textContent = 'Pull fresh loads'; goBtn.removeAttribute('aria-busy'); }
          setFreshPullStatus('Pick a destination city or check Anywhere.', 'err');
          pullEvt('error', 'Pick a destination city or check Anywhere.');
          return;
        }
        if (!isAny) destRec = d;
        var launch = searchLaunchOrigin();
        // v242: every pull (header Refresh, pull-retry, the form) starts from the
        // same place the Boards header shows (after_load drop, e.g. Cutler Bay after 397556),
        // unless Claudio typed or picked a different origin in the Pull fresh loads form.
        var useLaunch = launch && launch.label && launch.lat != null && launch.lon != null &&
          (mode === 'auto' || mode === 'refresh' || !state.freshOriginUserSet);
        if (useLaunch) {
          o = { label: launch.label, lat: launch.lat, lon: launch.lon };
          originRec = o;
          state.freshOriginRec = o;
          state.freshOriginText = o.label;
        }
        var payload = {
          origin: o,
          destination: isAny ? 'anywhere' : d,
          radius_mi: rad,
          max_weight_lb: 19999,
          auto: false,
          force: true
        };
        if (launch && launch.date) payload.origin_date = launch.date;
        if (launch && launch.load_no) payload.after_load = String(launch.load_no);
        // v268: one live Direct Freight search per confirmed pull.
        dfLiveSearch(payload);
        var pullReq = postRelayRequest('fresh_pull', payload);
        state.pullConfirmOk = false;
        return pullReq.then(function (res) {
          if (state.pullCancelled || (res && res.cancelled)) return;
          state.freshPullBusy = false;
          if (goBtn) { goBtn.disabled = false; goBtn.textContent = 'Pull fresh loads'; goBtn.removeAttribute('aria-busy'); }
          if (res.ok) {
            var already = res.data && res.data.already;
            if (already === 'recent') {
              setFreshPullStatus('Loads were pulled in the last 10 min - showing them.', 'ok');
              pullEvt('cancel');
              fetchPullLive();
              return;
            }
            state.freshPullLastOkAt = Date.now();
            setFreshPullStatus(already === 'running' ? 'A pull is already running - loads appear below as each board finishes.'
              : 'Pulling fresh loads - they show up as each board finishes.', 'ok');
            pullEvt('ok');
            startFreshPullPolling();
            fetchPullLive().then(function () { startPullLivePolling(); updatePullLiveStrip(); });
            return;
          }
          if (res.wrongPin) {
            state.relayConnectOpen = true;
            state.relayConnectMsg = 'Wrong PIN. Re-enter your PIN and tap Save PIN.';
            state.relayConnectErr = true;
            setFreshPullStatus('Wrong PIN - tap Connect to fix your PIN.', 'err');
            pullEvt('error', 'Wrong PIN - tap Connect to fix your PIN.');
            renderSearches();
            return;
          }
          setFreshPullStatus(res.error || 'Could not start search.', 'err');
          pullEvt('error', res.error || 'Could not start search.');
        });
      }).catch(function (err) {
        if (state.pullCancelled || isAbortErr(err)) return;
        state.freshPullBusy = false;
        state.pullConfirmOk = false;
        if (goBtn) { goBtn.disabled = false; goBtn.textContent = 'Pull fresh loads'; goBtn.removeAttribute('aria-busy'); }
        setFreshPullStatus('Could not start search. Try again.', 'err');
        pullEvt('error', 'Could not start search. Try again.');
      });
    });
  }

  // v120: pullbar.js asks for a reload when a pull reaches live, or for a retry after a stall or failure.
  document.addEventListener('blackram:pull-live', function () {
    if (Date.now() - state.lastLiveRefreshAt > 8000) { state.lastLiveRefreshAt = Date.now(); refreshSearches(); }
  });
  document.addEventListener('blackram:pull-cancel', function () { cancelLoadPull(); });
  document.addEventListener('blackram:bv-cancel', function () { cancelBluevineRefresh(); });
  document.addEventListener('blackram:pull-retry', function () {
    if (pullsPaused()) { refusePausedPull(); return; }
    state.freshPullLastOkAt = 0;
    state.freshPullBusy = false;
    showTab('searches');
    setTimeout(function () {
      if (pullsPaused()) { refusePausedPull(); return; }
      if (!getRelayPin()) {
        state.relayConnectOpen = true;
        state.relayConnectMsg = 'Enter your app PIN to pull fresh loads.';
        state.relayConnectErr = true;
        renderSearches();
        return;
      }
      openPullConfirm({ kind: 'form', mode: 'manual' });
    }, 120);
  });

  function scoreSearchLoad(row) {
    var trip = rowLoadedMiles(row);
    var dh = rowEmptyMiles(row);
    var rate = row.posted_rate;
    var total = trip + dh;
    var sameDay = total > 0 && total < 250;
    var bar = sameDay ? 300 : 500;
    var fuel = currentFuel(row);
    var net = null;
    var fuelMath = null;
    if (rate != null && isFinite(Number(rate)) && trip > 0) {
      fuelMath = applyFuelNet(rate, trip, dh, fuel);
      net = fuelMath.net;
    }
    var flags = [];
    var hard = false;
    if (row.weight_lb != null && Number(row.weight_lb) > 15300) {
      flags.push('Over 15,300 lb payload - cannot haul');
      hard = true;
    } else if (row.weight_lb != null && Number(row.weight_lb) > 12500) {
      flags.push('12,501-15,300 lb, scale check, load centered just ahead of trailer axles');
    }
    if (row.length_ft != null && Number(row.length_ft) > 40) {
      flags.push('Over 40 ft deck - cannot haul');
      hard = true;
    }
    if (row.width_ft != null && Number(row.width_ft) > 8.5) {
      flags.push('Over 8.5 ft wide - cannot haul');
      hard = true;
    }
    if (row.weight_lb == null) flags.push('weight not listed');
    var wxOn = weatherOn();
    var wxNotes = [];
    var keepFlags = (row.fit_flags || []).filter(function (f) {
      return /infeasible|cannot haul|misses the|pickup is only|too cold at drop|ice or snow on route|gusts 50\+|^uShip:/i.test(String(f));
    });
    if (!wxOn) {
      keepFlags = keepFlags.filter(function (f) {
        if (isWxFlag(f)) { pushUnique(wxNotes, String(f)); return false; }
        return true;
      });
    }
    flags = flags.concat(keepFlags);
    if (keepFlags.some(function (f) { return /infeasible|cannot haul|misses the|pickup is only/i.test(String(f)); })) hard = true;
    row.net_est = net;
    row.fuel = fuel;
    if (fuelMath) row.math = fuelMath.math;
    row.total_mi = total;
    row.same_day = sameDay;
    row.bar = bar;
    row.hours = hoursEst(trip, dh, 1);
    row.per_hour = (net != null && row.hours) ? net / row.hours : null;
    row.net_per_mile = netPerMileValue({ net_est: net, trip_mi: trip, origin_dh_mi: dh, total_mi: total });
    row.gross_per_mile = grossPerMileValue({ posted_rate: rate, trip_mi: trip, origin_dh_mi: dh, total_mi: total });
    var savedSpan = row.days_span;
    delete row.days;
    delete row.net_per_day;
    if (savedSpan != null && isFinite(Number(savedSpan))) row.days_span = savedSpan;
    var days = tripDaysForRow(row, 1);
    row.days_span = days;
    var npd = (net != null && days) ? net / days : null;
    row.days = days;
    row.net_per_day = npd == null ? null : Math.round(npd * 100) / 100;
    var nonWxFlags = flags.filter(function (f) { return !isWxFlag(f); });
    var verdict;
    if (net == null) verdict = 'PASS';
    else if (hard || net < bar) verdict = 'PASS';
    else if (nonWxFlags.length) verdict = 'MAYBE';
    else verdict = 'TAKE';
    if (npd != null && npd < MIN_NET_PER_DAY) {
      if (nonWxFlags.indexOf('net per day under $300') === -1 && flags.indexOf('net per day under $300') === -1) {
        flags.push('net per day under $300');
        nonWxFlags.push('net per day under $300');
      }
      if (verdict === 'TAKE') verdict = 'MAYBE';
    }
    // uShip is not weather: keep it in the Weather-off verdict.
    if (isUshipBid(row)) {
      if (!flags.some(function (f) { return /^uShip:/.test(String(f)); })) flags.push('uShip: bid listing - not a booked rate');
      if (verdict === 'TAKE') verdict = 'MAYBE';
    }
    row.base_verdict = verdict;
    var dropLow = row.drop_low_f;
    var tooCold = flags.some(function (f) { return String(f).indexOf('too cold at drop') !== -1; });
    var coldNote = '';
    if (!tooCold && dropLow != null && isFinite(Number(dropLow)) && Math.round(Number(dropLow)) <= 45) {
      var src = String(row.drop_low_source || '');
      var lowTxt = (src === 'normal' ? 'normal low ' : 'low ') + Math.round(Number(dropLow)) + ' F';
      coldNote = 'too cold at drop - ' + lowTxt + ', would idle overnight';
      if (wxOn) {
        flags.push(coldNote);
        tooCold = true;
      }
    }
    if (wxOn && tooCold) verdict = 'PASS';
    if (!wxOn && coldNote) pushUnique(wxNotes, coldNote);
    var iceSnow = flags.some(function (f) { return String(f).indexOf('ice or snow on route') !== -1; });
    var gust50 = flags.some(function (f) { return String(f).indexOf('gusts 50+') !== -1; });
    var pts = (row.route_wx && row.route_wx.points) ? row.route_wx.points : [];
    pts.forEach(function (pt) {
      var hz = pt.hazards || [];
      if (hz.indexOf('ice') !== -1 || hz.indexOf('snow') !== -1) iceSnow = true;
      if (pt.gust_mph != null && Number(pt.gust_mph) >= 50) gust50 = true;
    });
    if (wxOn) {
      if (iceSnow && flags.indexOf('ice or snow on route') === -1) flags.push('ice or snow on route');
      if (gust50 && flags.indexOf('gusts 50+ mph on route') === -1) flags.push('gusts 50+ mph on route');
      if (verdict === 'TAKE' && (iceSnow || gust50)) verdict = 'MAYBE';
    } else {
      if (wxNotes.some(function (f) { return /ice or snow/i.test(f); })) iceSnow = true;
      if (wxNotes.some(function (f) { return /gusts 50/i.test(f); })) gust50 = true;
      if (iceSnow) pushUnique(wxNotes, 'ice or snow on route');
      if (gust50) pushUnique(wxNotes, 'gusts 50+ mph on route');
    }
    row.weather_flags = wxOn ? flags.filter(isWxFlag) : wxNotes;
    row.fit_flags = flags;
    row.verdict = verdict;
    delete row.reason;
    row.reason = verdictReason(row);
    return row;
  }

  function rescoreCombo(combo, origCombo) {
    var wxOn = weatherOn();
    var comboWxNotes = [];
    if (!wxOn) {
      // Weather OFF: go back to the pre-weather verdict the feed saved.
      (combo.flags || []).forEach(function (f) { if (isWxFlag(f)) pushUnique(comboWxNotes, String(f)); });
      combo.flags = (combo.flags || []).filter(function (f) { return !isWxFlag(f); });
      if (combo.base_verdict) {
        combo.verdict = combo.base_verdict;
        if (combo.base_reason != null) combo.reason = combo.base_reason;
        else delete combo.reason;
      }
    }
    var loads = combo.loads || [];
    var origLoads = (origCombo && origCombo.loads) || [];
    var first = loads[0];
    var origFirst = origLoads[0];
    var extra = 0;
    if (first && origFirst) extra = rowEmptyMiles(first) - rowEmptyMiles(origFirst);
    var dead = (Number(origCombo && origCombo.deadhead_mi) || 0) + extra;
    combo.deadhead_mi = Math.round(dead * 10) / 10;
    combo.total_mi = Math.round(((Number(combo.loaded_mi) || 0) + dead) * 10) / 10;
    var fuel = currentFuel(combo.loads && combo.loads[0] ? combo.loads[0] : combo);
    combo.fuel = fuel;
    if (combo.after_fee != null && combo.loaded_mi != null) {
      var loaded = Number(combo.loaded_mi) || 0;
      if (fuel && !fuel.fallback) {
        var cost = Math.round(fuel.fuel_per_mi * (loaded + dead) * 100) / 100;
        combo.net_est = Math.round((Number(combo.after_fee) - cost) * 100) / 100;
        combo.math = 'Rates after the 13% carrier / dispatch fee ' + money2(combo.after_fee) + '. ' +
          dieselPhrase(fuel, 3) + ' at ' +
          Number(fuel.mpg).toFixed(1) + ' mpg plus ' + money3(fuel.def_per_mi) +
          '/mi DEF = ' + money3(fuel.fuel_per_mi) + '/mi. Fuel ' +
          money3(fuel.fuel_per_mi) + ' x ' + Math.round(loaded + dead).toLocaleString('en-US') +
          ' mi (loaded+empty) = ' + money2(cost) + '. Net EST ' + money2(combo.net_est) + '.';
      } else {
        combo.net_est = Math.round((Number(combo.after_fee) - FALLBACK_LOADED * loaded - FALLBACK_DEADHEAD * dead) * 100) / 100;
      }
    }
    var savedComboSpan = combo.days_span;
    delete combo.days;
    delete combo.net_per_day;
    if (savedComboSpan != null && isFinite(Number(savedComboSpan))) combo.days_span = savedComboSpan;
    var days = rowDays(combo, loads.length);
    combo.days_span = days;
    var npd = (combo.net_est != null && days) ? combo.net_est / days : null;
    combo.days = days;
    combo.net_per_day = npd == null ? null : Math.round(npd * 100) / 100;
    if (npd != null && npd < MIN_NET_PER_DAY) {
      combo.flags = (combo.flags || []).concat(['net per day under $300']);
      if (combo.verdict === 'TAKE') {
        combo.verdict = 'MAYBE';
        combo.reason = 'Clears the combo bar, but net per day is under $300.';
      }
    }
    var cLow = combo.drop_low_f;
    var cFlags = combo.flags || [];
    var comboCold = cFlags.some(function (f) { return String(f).indexOf('too cold at drop') !== -1; });
    var cColdTxt = '';
    if (!comboCold && cLow != null && isFinite(Number(cLow)) && Math.round(Number(cLow)) <= 45) {
      var cSrc = String(combo.drop_low_source || '');
      var cTxt = (cSrc === 'normal' ? 'normal low ' : 'low ') + Math.round(Number(cLow)) + ' F';
      cColdTxt = 'too cold at drop - ' + cTxt + ', would idle overnight';
      if (wxOn) {
        cFlags = cFlags.concat([cColdTxt]);
        combo.flags = cFlags;
        comboCold = true;
      }
    }
    var cPts = (combo.route_wx && combo.route_wx.points) ? combo.route_wx.points : [];
    var cIce = cFlags.some(function (f) { return String(f).indexOf('ice or snow on route') !== -1; });
    var cGust = cFlags.some(function (f) { return String(f).indexOf('gusts 50+') !== -1; });
    cPts.forEach(function (pt) {
      var hz = pt.hazards || [];
      if (hz.indexOf('ice') !== -1 || hz.indexOf('snow') !== -1) cIce = true;
      if (pt.gust_mph != null && Number(pt.gust_mph) >= 50) cGust = true;
    });
    if (!wxOn) {
      if (cColdTxt) pushUnique(comboWxNotes, cColdTxt);
      if (cIce) pushUnique(comboWxNotes, 'ice or snow on route');
      if (cGust) pushUnique(comboWxNotes, 'gusts 50+ mph on route');
      combo.weather_flags = comboWxNotes;
      return combo;
    }
    if (comboCold) {
      combo.verdict = 'PASS';
      var coldFlag = (combo.flags || []).filter(function (f) { return String(f).indexOf('too cold at drop') !== -1; })[0];
      if (coldFlag) combo.reason = /[.]$/.test(coldFlag) ? coldFlag : coldFlag + '.';
    } else {
      if (cIce && cFlags.indexOf('ice or snow on route') === -1) cFlags.push('ice or snow on route');
      if (cGust && cFlags.indexOf('gusts 50+ mph on route') === -1) cFlags.push('gusts 50+ mph on route');
      combo.flags = cFlags;
      if (combo.verdict === 'TAKE' && (cIce || cGust)) {
        combo.verdict = 'MAYBE';
        combo.reason = cIce
          ? 'Clears the combo bar, but ice or snow is on the route.'
          : 'Clears the combo bar, but gusts of 50+ mph are on the route.';
      }
    }
    combo.weather_flags = (combo.flags || []).filter(isWxFlag);
    return combo;
  }

  function cloneData(data) {
    try { return JSON.parse(JSON.stringify(data)); } catch (err) { return data; }
  }

  function matchScoredLoad(scored, row) {
    var i, s;
    for (i = 0; i < scored.length; i++) {
      s = scored[i];
      if (row.load_number && s.load_number && String(row.load_number) === String(s.load_number) && s.board === row.board) return s;
    }
    for (i = 0; i < scored.length; i++) {
      s = scored[i];
      if (s.origin === row.origin && s.destination === row.destination && s.board === row.board) return s;
    }
    return null;
  }

  var HIDDEN_HEAVY_LB = 20000;

  function isHiddenHeavyLoad(row) {
    return row && row.weight_lb != null && isFinite(Number(row.weight_lb)) && Number(row.weight_lb) >= HIDDEN_HEAVY_LB;
  }

  function stripHiddenHeavy(data) {
    if (!data) return data;
    var prior = Number(data.hidden_heavy || (data.counts && data.counts.hidden_heavy) || 0) || 0;
    var extra = 0;
    var loads = (data.loads || []).filter(function (row) {
      if (isHiddenHeavyLoad(row)) { extra += 1; return false; }
      return true;
    });
    data.loads = loads;
    if (data.combos) {
      data.combos = data.combos.filter(function (combo) {
        return !(combo.loads || []).some(isHiddenHeavyLoad);
      });
    }
    data.hidden_heavy = prior + extra;
    return data;
  }

  function applyLocalScoring(data) {
    // v268: live Direct Freight rows from this session's last tap replace any saved DF rows.
    var dfRows = dfLiveRows();
    if (dfRows.length && data) {
      data.loads = (data.loads || []).filter(function (r) { return r.board !== 'Direct Freight'; })
        .concat(JSON.parse(JSON.stringify(dfRows)));
    }
    stripHiddenHeavy(data);
    var loads = data.loads || [];
    loads.forEach(function (row) { scoreSearchLoad(row); });
    var orig = state.searches || data;
    (data.combos || []).forEach(function (combo, i) {
      (combo.loads || []).forEach(function (leg) {
        var src = matchScoredLoad(loads, leg);
        if (src) {
          leg.origin_dh_mi = src.origin_dh_mi;
          leg.net_est = src.net_est;
          leg.days = src.days;
          leg.net_per_day = src.net_per_day;
          leg.verdict = src.verdict;
          leg.reason = src.reason;
          leg.hours = src.hours;
          leg.per_hour = src.per_hour;
          leg.net_per_mile = src.net_per_mile;
          leg.gross_per_mile = src.gross_per_mile;
          leg.total_mi = src.total_mi;
        } else {
          scoreSearchLoad(leg);
        }
      });
      rescoreCombo(combo, (orig.combos || [])[i] || combo);
    });
    var counts = { total: loads.length, take: 0, maybe: 0, pass: 0, hidden_heavy: Number(data.hidden_heavy || 0) || 0 };
    loads.forEach(function (row) {
      var v = String(row.verdict || 'PASS').toLowerCase();
      if (counts[v] != null) counts[v] += 1;
    });
    data.counts = counts;
    return data;
  }

  // 'Truck: Jacksonville, FL (set 11/27)': the one truck location and where it came from.
  function truckTagText() {
    if (state.truckInfo && state.truckInfo.tag && state.truckAt) return state.truckInfo.tag;
    var p = currentTruckPoint();
    return 'Truck: ' + (p && p.label ? p.label : scanOriginName()) + ' (scan origin)';
  }

  // The truck line at the top of Load Boards already names the truck place and the scan origin, so this
  // box only shows live status (updating, errors, notes) and stays empty (hidden by CSS) otherwise.
  function truckAtStatusText() {
    var text = '';
    if (state.truckAtBusy) text += 'Updating miles...';
    if (state.truckAtError) text += (text ? ' | ' : '') + esc(state.truckAtError);
    if (state.truckAtNote) text += (text ? ' | ' : '') + '<span class="truck-at-note">' + esc(state.truckAtNote) + '</span>';
    return text;
  }

  function hideTruckSuggests() {
    var box = $('truck-at-suggests');
    if (!box) return;
    box.hidden = true;
    box.innerHTML = '';
    box._items = null;
  }

  function placeSuggestList(box) {
    if (!box || box.hidden) return;
    box.classList.remove('is-above');
    var wrap = box.parentNode;
    if (!wrap || !wrap.getBoundingClientRect) return;
    var rect = wrap.getBoundingClientRect();
    var vv = window.visualViewport;
    var viewBottom = vv ? (vv.offsetTop + vv.height) : window.innerHeight;
    var roomBelow = viewBottom - rect.bottom;
    var roomAbove = rect.top - (vv ? vv.offsetTop : 0);
    var need = Math.min(240, box.scrollHeight || 240);
    if (roomBelow < need && roomAbove > roomBelow) box.classList.add('is-above');
    try { wrap.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (err) {
      try { wrap.scrollIntoView(true); } catch (e2) { /* ignore */ }
    }
  }

  function renderTruckSuggests(items) {
    var box = $('truck-at-suggests');
    var input = $('truck-at-input');
    if (!box) return;
    if (!items || !items.length) {
      hideTruckSuggests();
      if (input) input.setAttribute('aria-expanded', 'false');
      return;
    }
    box.innerHTML = items.map(function (it, i) {
      return '<li role="option"><button type="button" class="truck-at-suggest" data-idx="' + i + '">' + esc(it.label) + '</button></li>';
    }).join('');
    box._items = items;
    box.hidden = false;
    if (input) input.setAttribute('aria-expanded', 'true');
    placeSuggestList(box);
  }

  function nearbyPickupPins(origin) {
    var data = viewSearches();
    var loads = (data && data.loads) || [];
    var seen = {};
    var pins = [];
    loads.forEach(function (row) {
      var c = row.origin_coord;
      if (!c || c.lat == null || c.lon == null) return;
      var key = Number(c.lat).toFixed(3) + ',' + Number(c.lon).toFixed(3);
      if (seen[key]) return;
      seen[key] = true;
      var dlat = (Number(c.lat) - origin.lat) * 69;
      var dlng = (Number(c.lon) - origin.lon) * 69 * Math.cos(origin.lat * Math.PI / 180);
      var mi = Math.sqrt(dlat * dlat + dlng * dlng);
      pins.push({
        lat: Number(c.lat),
        lon: Number(c.lon),
        label: row.origin || row.pickup || 'Pickup',
        mi: mi
      });
    });
    pins.sort(function (a, b) { return a.mi - b.mi; });
    return pins.slice(0, 12);
  }

  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'fresh-origin') state.freshOriginUserSet = !!String(e.target.value || '').trim();
  }, true);
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.matches && d.matches('details.tool-fold[data-fold="map"]')) {
      state.fold_map = d.open;
      if (d.open) renderTruckMap(); else if (truckMap) { try { truckMap.remove(); } catch (err) { /* ignore */ } truckMap = null; }
    }
  }, true);
  function mapCityLabel(label) {
    var m = String(label || '').match(/([A-Za-z][A-Za-z .'-]*?),\s*([A-Z]{2})\b(?!.*,\s*[A-Z]{2}\b)/);
    if (m) return m[1].trim() + ', ' + m[2];
    var parts = String(label || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (parts.length > 2) parts = parts.slice(-2);
    if (parts.length && /\d/.test(parts[0]) && parts.length > 1) parts = parts.slice(1);
    return parts.join(', ').replace(/\s*\d{5}(-\d{4})?$/, '');
  }
  function renderTruckMap() {
    var el = $('truck-at-map');
    var fold = el && el.closest ? el.closest('details') : null;
    if (fold && !fold.open) { if (truckMap) { try { truckMap.remove(); } catch (err) { /* ignore */ } truckMap = null; } return; }
    if (truckMap) {
      try { truckMap.remove(); } catch (err) { /* ignore */ }
      truckMap = null;
    }
    if (!el) return;
    var p = state.truckAt;
    if (!p || p.lat == null || p.lon == null || typeof L === 'undefined') {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    el.innerHTML = '';
    // v237: city level (2-decimal pin, zoom <= 9), dark base + place-name labels, truck + search start + radius.
    var tp = [Math.round(p.lat * 100) / 100, Math.round(p.lon * 100) / 100];
    truckMap = L.map(el, { scrollWheelZoom: false, attributionControl: false, zoomControl: false, tap: true, zoomSnap: 0.25 });
    L.control.zoom({ position: 'topleft' }).addTo(truckMap);
    L.control.attribution({ prefix: false, position: 'bottomleft' }).addTo(truckMap);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 12, attribution: 'Esri'
    }).addTo(truckMap);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 12, pane: 'overlayPane'
    }).addTo(truckMap);
    function dot(cls, txt) {
      return L.divIcon({ className: 'bm-pin-wrap', html: '<span class="bm-pin ' + cls + '">' + txt + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] });
    }
    var bounds = L.latLngBounds([tp, tp]);
    var launch = searchLaunchOrigin();
    var data = viewSearches();
    var so = launch && launch.lat != null ? { lat: launch.lat, lon: launch.lon, label: launch.label }
      : (data && data.origin_coord ? { lat: data.origin_coord.lat, lon: data.origin_coord.lon, label: data.origin } : null);
    var rad = Number(state.freshRadius || 150);
    var same = so && Math.abs(so.lat - tp[0]) < 0.05 && Math.abs(so.lon - tp[1]) < 0.05;
    if (so) {
      var sp = [Math.round(so.lat * 100) / 100, Math.round(so.lon * 100) / 100];
      var ring = L.circle(sp, { radius: rad * 1609.34, color: '#F2C94C', weight: 2, dashArray: '6 6', fillColor: '#F2C94C', fillOpacity: 0.06, interactive: false }).addTo(truckMap);
      bounds.extend(L.latLng(sp[0], sp[1]).toBounds(rad * 1609.34 * 2)); void ring;
      if (!same) {
        L.marker(sp, { icon: dot('start', 'S'), keyboard: false }).addTo(truckMap)
          .bindTooltip('Start: ' + mapCityLabel(so.label || ''), { direction: 'top', offset: [0, -12], permanent: true, className: 'bm-tip' });
      }
    }
    L.marker(tp, { icon: dot('truck', 'T'), keyboard: false, zIndexOffset: 500 }).addTo(truckMap)
      .bindTooltip('Truck: ' + mapCityLabel(p.city || p.label || ''), { direction: 'top', offset: [0, -12], permanent: true, className: 'bm-tip' });
    truckMap.fitBounds(bounds.pad(0.12), { maxZoom: 9, paddingTopLeft: [54, 36], paddingBottomRight: [16, 24] });
    var legend = $('bm-legend');
    if (legend) {
      var bits = ['<span class="bm-lg"><span class="bm-pin truck">T</span> Truck: ' + esc(mapCityLabel(p.city || p.label || 'not set')) + '</span>'];
      if (so && !same) bits.push('<span class="bm-lg"><span class="bm-pin start">S</span> Search start: ' + esc(mapCityLabel(so.label || '')) + '</span>');
      legend.innerHTML = bits.join('');
    }
    setTimeout(function () { if (truckMap) truckMap.invalidateSize(); }, 0);
  }

  function renderTruckAt() {
    var value = (state.truckAt && (state.truckAt.label || state.truckAt.city)) || '';
    var maxv = String(state.maxDeadhead || 0);
    var showMap = !!(state.truckAt && state.truckAt.lat != null);
    var homeOn = isTruckHome();
    return '<div class="truck-at" id="truck-at">' +
      '<h3>Truck is at</h3>' +
      '<button type="button" class="btn gold btn-glow truck-at-home' + (homeOn ? ' on' : '') + '" id="truck-at-home" aria-label="Home - Jacksonville, FL" aria-pressed="' + (homeOn ? 'true' : 'false') + '">' +
        TRUCK_HOME_ICO + '<span class="truck-at-home-copy">Home - Jacksonville, FL</span></button>' +
      '<form id="truck-at-form" action="#" class="truck-at-row">' +
        '<div class="truck-at-lookup">' +
          '<input type="text" id="truck-at-input" placeholder="City, address, or ZIP" value="' + esc(value) + '" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="truck-at-suggests" enterkeyhint="search">' +
          '<ul class="truck-at-suggests" id="truck-at-suggests" role="listbox" hidden></ul>' +
        '</div>' +
        '<button type="submit" class="primary" id="truck-at-set">Set</button>' +
        '<button type="button" id="truck-at-geo">Use my location</button>' +
        '<button type="button" id="truck-at-reset">Use last drop</button>' +
      '</form>' +
      '<p class="truck-at-status" id="truck-at-status">' + truckAtStatusText() + '</p>' +

      '<p class="truck-at-filter"><label>Max deadhead ' +
        '<select id="max-deadhead">' +
          '<option value="0"' + (maxv === '0' ? ' selected' : '') + '>Any</option>' +
          '<option value="150"' + (maxv === '150' ? ' selected' : '') + '>150 mi</option>' +
          '<option value="250"' + (maxv === '250' ? ' selected' : '') + '>250 mi</option>' +
          '<option value="300"' + (maxv === '300' ? ' selected' : '') + '>300 mi</option>' +
        '</select></label></p>' +
      '</div>';
  }

  function bindTruckAt() {
    var form = $('truck-at-form');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideTruckSuggests();
      setTruckFromQuery($('truck-at-input') && $('truck-at-input').value);
    });
    var input = $('truck-at-input');
    if (input) {
      input.addEventListener('input', function () {
        var q = input.value || '';
        if (suggestTimer) clearTimeout(suggestTimer);
        if (q.trim().length < 3) {
          hideTruckSuggests();
          return;
        }
        var gen = ++suggestGen;
        suggestTimer = setTimeout(function () {
          suggestPlaces(q).then(function (items) {
            if (gen !== suggestGen) return;
            if (input.value.trim() !== q.trim() && input.value.trim().toLowerCase() !== q.trim().toLowerCase()) return;
            renderTruckSuggests(items);
          }).catch(function () {
            if (gen !== suggestGen) return;
            hideTruckSuggests();
          });
        }, 300);
      });
      input.addEventListener('focus', function () {
        setTimeout(function () {
          var wrap = input.parentNode;
          if (wrap && wrap.scrollIntoView) {
            try { wrap.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (err) { wrap.scrollIntoView(true); }
          }
          placeSuggestList($('truck-at-suggests'));
        }, 350);
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') hideTruckSuggests();
      });
    }
    var box = $('truck-at-suggests');
    if (box) box.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.truck-at-suggest') : null;
      if (!btn) return;
      e.preventDefault();
      var items = box._items || [];
      var rec = items[Number(btn.getAttribute('data-idx'))];
      if (!rec) return;
      if (input) input.value = rec.label;
      hideTruckSuggests();
      setTruckFromRecord(rec, 'typed');
    });
    var home = $('truck-at-home');
    if (home) home.addEventListener('click', setTruckHome);
    var geo = $('truck-at-geo');
    if (geo) geo.addEventListener('click', setTruckFromGeo);
    var reset = $('truck-at-reset');
    if (reset) reset.addEventListener('click', resetTruckAt);
    var sel = $('max-deadhead');
    if (sel) sel.addEventListener('change', function () {
      state.maxDeadhead = Number(sel.value) || 0;
      if (state.tab === 'searches') renderSearches();
    });
    renderTruckMap();
  }

  var TRUCK_HOME_ICO = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11.5 12 4.2l8.5 7.3"/><path d="M6 10.5V20h12v-9.5"/><path d="M10 20v-6h4v6"/></g></svg>';

  // Jacksonville home is city-level only (same centroid truckloc.js already uses: 30.33, -81.66).
  function truckHomeBase() {
    var T = truckApi();
    var b = T && T.BASE;
    return {
      city: (b && b.city) || 'Jacksonville, FL',
      lat: (b && b.lat != null) ? Number(b.lat) : 30.33,
      lon: (b && b.lon != null) ? Number(b.lon) : -81.66
    };
  }
  function isTruckHome() {
    var info = state.truckInfo;
    if (!info || !info.manual) return false;
    if (info.source === 'home') return true;
    var home = truckHomeBase();
    return String(info.city || '') === home.city &&
      Math.abs(Number(info.lat) - home.lat) < 0.02 &&
      Math.abs(Number(info.lon) - home.lon) < 0.02 &&
      !info.pt;
  }
  function showTruckHomeNote(msg) {
    state.truckAtNote = msg || 'Set to Home';
    if (window.BlackRamPullBar && typeof BlackRamPullBar.toast === 'function') {
      BlackRamPullBar.toast(state.truckAtNote, 'ok', null, 2500);
    }
    if (truckHomeNoteTimer) clearTimeout(truckHomeNoteTimer);
    truckHomeNoteTimer = setTimeout(function () {
      state.truckAtNote = '';
      var el = $('truck-at-status');
      if (el) el.innerHTML = truckAtStatusText();
    }, 2500);
  }
  function setTruckHome() {
    var T = truckApi();
    var home = truckHomeBase();
    state.truckAtError = '';
    showTruckHomeNote('Set to Home');
    if (T) {
      // Same save path as weather Home: city centroid, source 'home', localStorage + PIN-gated /truck-loc. No street pt.
      T.set({ city: home.city, lat: home.lat, lon: home.lon }, 'home');
      return;
    }
    state.truckAt = { lat: home.lat, lon: home.lon, label: home.city, city: home.city, source: 'home', src: 'manual' };
    refreshTruckFuel();
    return refreshDeadheads();
  }

  function setTruckFromRecord(rec, source) {
    if (!rec || rec.lat == null || rec.lon == null) return Promise.reject(new Error('Could not find that place.'));
    return rememberTruckAt({ lat: rec.lat, lon: rec.lon, label: rec.label || '', source: source || 'typed' }).then(function () {
      state.truckAtError = '';
      state.truckAtNote = '';
      state.truckAtBusy = false;
      return refreshDeadheads();
    });
  }

  function setTruckFromQuery(q) {
    state.truckAtError = '';
    state.truckAtNote = '';
    state.truckAtBusy = true;
    if (state.tab === 'searches') {
      var st = $('truck-at-status');
      if (st) st.innerHTML = truckAtStatusText();
    }
    return geocodeQuery(q).then(function (rec) {
      rec.label = rec.label || q;
      return setTruckFromRecord(rec, 'typed');
    }).catch(function (err) {
      state.truckAtBusy = false;
      state.truckAtError = (err && err.message) ? err.message : 'Could not find that place.';
      if (state.tab === 'searches') renderSearches();
    });
  }

  function cancelTruckLoc() {
    state.geoToken = (state.geoToken || 0) + 1;
    state.truckAtBusy = false;
    state.truckAtNote = 'Cancelled';
    var geo = $('truck-at-geo');
    if (geo) { geo.removeAttribute('aria-busy'); geo.textContent = 'Use my location'; geo.setAttribute('aria-label', 'Use my location'); }
    if (window.BlackRamPullBar && BlackRamPullBar.toast) BlackRamPullBar.toast('Cancelled', '', null, 2400);
    if (window.BlackRamTruck && BlackRamTruck.cancelPull) BlackRamTruck.cancelPull();
    if (state.tab === 'searches') renderSearches();
  }
  function setTruckFromGeo() {
    if (state.truckAtBusy) { cancelTruckLoc(); return; }
    state.truckAtError = '';
    state.truckAtNote = '';
    if (!navigator.geolocation) {
      state.truckAtError = 'This browser cannot share a location.';
      if (state.tab === 'searches') renderSearches();
      return;
    }
    state.geoToken = (state.geoToken || 0) + 1;
    var geoTok = state.geoToken;
    state.truckAtBusy = true;
    var geoBtn = $('truck-at-geo');
    if (geoBtn) { geoBtn.setAttribute('aria-busy', 'true'); geoBtn.setAttribute('aria-label', 'Tap again to cancel'); geoBtn.setAttribute('title', 'Tap again to cancel'); geoBtn.textContent = 'Tap again to cancel'; }
    if (state.tab === 'searches') {
      var st = $('truck-at-status');
      if (st) st.innerHTML = truckAtStatusText();
    }
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (geoTok !== state.geoToken) return;
      reverseGeocode(pos.coords.latitude, pos.coords.longitude).then(function (rec) {
        if (geoTok !== state.geoToken) return;
        return rememberTruckAt({ lat: rec.lat, lon: rec.lon, label: rec.label, source: 'geo' }).then(function () {
          if (geoTok !== state.geoToken) return;
          state.truckAtBusy = false;
          return refreshDeadheads();
        });
      });
    }, function () {
      if (geoTok !== state.geoToken) return;
      state.truckAtBusy = false;
      state.truckAtError = 'Location was not available. You can type a city instead.';
      if (state.tab === 'searches') renderSearches();
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  }

  function resetTruckAt() {
    rememberTruckAt(null);
    state.truckAtError = '';
    state.truckAtNote = '';
    refreshDeadheads();
  }

  function refreshDeadheads() {
    var src = state.searches;
    if (!src) return Promise.resolve();
    var data = cloneData(src);
    var truck = currentTruckPoint();
    var targets = (data.loads || []).filter(function (row) { return row.origin_coord && row.origin_coord.lat != null; });
    if (!truck || !targets.length) {
      state.scoredSearches = applyLocalScoring(data);
      if (state.tab === 'searches') renderSearches();
      return Promise.resolve();
    }
    var same = scanOriginPoint();
    var close = !!same && truckIsScanOrigin();
    if (close) {
      state.scoredSearches = applyLocalScoring(data);
      if (state.tab === 'searches') renderSearches();
      return Promise.resolve();
    }
    state.truckAtBusy = true;
    if (state.tab === 'searches') renderSearches();
    return poolMap(targets, 3, function (row) {
      return milesBetween(truck, row.origin_coord).then(function (mi) {
        if (mi != null) row.origin_dh_mi = mi;
      });
    }).then(function () {
      state.truckAtBusy = false;
      state.scoredSearches = applyLocalScoring(data);
      if (state.tab === 'searches') renderSearches();
    }).catch(function () {
      state.truckAtBusy = false;
      state.scoredSearches = applyLocalScoring(data);
      if (state.tab === 'searches') renderSearches();
    });
  }

  function viewSearches() {
    return state.scoredSearches || state.searches;
  }


  function bindRigDiagram() {
    var overlay = $('rig-zoom');
    var stage = $('rig-zoom-stage');
    var img = $('rig-zoom-img');
    var btnIn = $('rig-zoom-in');
    var btnOut = $('rig-zoom-out');
    var btnClose = $('rig-zoom-close');
    var openBtn = $('rig-diagram-open');
    if (!overlay || !stage || !img) return;

    var scale = 1;
    var minScale = 0.1;
    var maxScale = 1.25;
    var lastFocus = null;
    var pointers = {};
    var pinch = null;
    var pan = null;

    function natural() {
      return {
        w: img.naturalWidth || 4400,
        h: img.naturalHeight || 2688
      };
    }

    function fitScale() {
      var n = natural();
      var sw = stage.clientWidth || 1;
      var sh = stage.clientHeight || 1;
      return Math.min(sw / n.w, sh / n.h);
    }

    function readableScale() {
      var n = natural();
      var targetW = Math.min(n.w, Math.max(1200, (stage.clientWidth || 390) * 3));
      return Math.min(1, targetW / n.w);
    }

    function applyScale() {
      var n = natural();
      img.style.width = (n.w * scale) + 'px';
      img.style.height = (n.h * scale) + 'px';
    }

    function setScale(next, cx, cy) {
      var prev = scale;
      scale = Math.max(minScale, Math.min(maxScale, next));
      var n = natural();
      var sx = stage.scrollLeft;
      var sy = stage.scrollTop;
      var px = (cx != null) ? cx : (sx + stage.clientWidth / 2);
      var py = (cy != null) ? cy : (sy + stage.clientHeight / 2);
      var ratio = scale / (prev || scale);
      applyScale();
      stage.scrollLeft = px * ratio - (cx != null ? (cx - sx) : stage.clientWidth / 2);
      stage.scrollTop = py * ratio - (cy != null ? (cy - sy) : stage.clientHeight / 2);
    }

    function openZoom() {
      lastFocus = document.activeElement;
      overlay.hidden = false;
      document.documentElement.classList.add('sheet-open');
      document.documentElement.classList.add('rig-zoom-open');
      function start() {
        minScale = Math.max(0.05, fitScale());
        maxScale = Math.max(1.25, minScale * 6);
        scale = Math.max(minScale, readableScale());
        applyScale();
        var n = natural();
        stage.scrollLeft = 0;
        stage.scrollTop = 0;
        if (btnClose) btnClose.focus();
      }
      if (img.complete && img.naturalWidth) start();
      else img.addEventListener('load', start, { once: true });
    }

    function closeZoom() {
      if (overlay.hidden) return;
      overlay.hidden = true;
      document.documentElement.classList.remove('sheet-open');
      document.documentElement.classList.remove('rig-zoom-open');
      pointers = {};
      pinch = null;
      pan = null;
      if (lastFocus && typeof lastFocus.focus === 'function') {
        try { lastFocus.focus(); } catch (err) { /* ignore */ }
      }
    }

    if (openBtn) {
      openBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        openZoom();
      });
    }
    if (btnClose) btnClose.addEventListener('click', closeZoom);
    if (btnIn) btnIn.addEventListener('click', function () { setScale(scale * 1.35); });
    if (btnOut) btnOut.addEventListener('click', function () { setScale(scale / 1.35); });

    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) closeZoom();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !overlay.hidden) {
        ev.preventDefault();
        closeZoom();
      }
    });

    stage.addEventListener('wheel', function (ev) {
      if (overlay.hidden) return;
      ev.preventDefault();
      var rect = stage.getBoundingClientRect();
      var cx = ev.clientX - rect.left + stage.scrollLeft;
      var cy = ev.clientY - rect.top + stage.scrollTop;
      var factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
      setScale(scale * factor, cx, cy);
    }, { passive: false });

    stage.addEventListener('pointerdown', function (ev) {
      if (overlay.hidden) return;
      stage.setPointerCapture(ev.pointerId);
      pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var dx = a.x - b.x, dy = a.y - b.y;
        pinch = {
          dist: Math.sqrt(dx * dx + dy * dy) || 1,
          scale: scale,
          midX: (a.x + b.x) / 2,
          midY: (a.y + b.y) / 2
        };
        pan = null;
      } else if (ids.length === 1) {
        pan = { x: ev.clientX, y: ev.clientY, sl: stage.scrollLeft, st: stage.scrollTop };
      }
    });

    stage.addEventListener('pointermove', function (ev) {
      if (overlay.hidden || !pointers[ev.pointerId]) return;
      pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(pointers);
      if (pinch && ids.length >= 2) {
        ev.preventDefault();
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var dx = a.x - b.x, dy = a.y - b.y;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var rect = stage.getBoundingClientRect();
        var midX = (a.x + b.x) / 2 - rect.left + stage.scrollLeft;
        var midY = (a.y + b.y) / 2 - rect.top + stage.scrollTop;
        setScale(pinch.scale * (dist / pinch.dist), midX, midY);
      } else if (pan && ids.length === 1) {
        ev.preventDefault();
        stage.scrollLeft = pan.sl - (ev.clientX - pan.x);
        stage.scrollTop = pan.st - (ev.clientY - pan.y);
      }
    });

    function endPointer(ev) {
      delete pointers[ev.pointerId];
      var ids = Object.keys(pointers);
      if (ids.length < 2) pinch = null;
      if (ids.length === 1) {
        var p = pointers[ids[0]];
        pan = { x: p.x, y: p.y, sl: stage.scrollLeft, st: stage.scrollTop };
      } else {
        pan = null;
      }
    }
    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);
    stage.addEventListener('pointerleave', function (ev) {
      if (pointers[ev.pointerId]) endPointer(ev);
    });

    window.BlackRamApp = Object.assign(window.BlackRamApp || {}, {
      openRigDiagram: openZoom,
      closeRigDiagram: closeZoom
    });
  }

  function watchTabbar() {
    var nav = document.querySelector('.tabbar');
    if (!nav || nav._watched) return;
    nav._watched = true;
    var sentinel = document.createElement('div');
    sentinel.className = 'tabbar-sentinel';
    nav.parentNode.insertBefore(sentinel, nav);
    if (typeof IntersectionObserver !== 'function') return;
    var io = new IntersectionObserver(function (entries) {
      var hit = entries[0];
      nav.classList.toggle('is-stuck', !!(hit && !hit.isIntersecting));
    }, { threshold: [1] });
    io.observe(sentinel);
  }


  function hoursEst(loadedMi, deadMi, nLoads) {
    var loaded = Number(loadedMi) || 0;
    var dead = Number(deadMi) || 0;
    if (loaded <= 0 && dead <= 0) return null;
    var n = nLoads && nLoads > 0 ? nLoads : 1;
    return (loaded + dead) / PER_HOUR_MPH + LOAD_UNLOAD_HOURS * n;
  }

  function perHourValue(row, nLoads) {
    if (!row) return null;
    if (row.per_hour != null && isFinite(Number(row.per_hour))) return Number(row.per_hour);
    var loaded = rowLoadedMiles(row);
    var dead = rowEmptyMiles(row);
    var hours = row.hours != null && isFinite(Number(row.hours))
      ? Number(row.hours)
      : hoursEst(loaded, dead, nLoads || 1);
    if (row.net_est == null || hours == null || hours <= 0) return null;
    return row.net_est / hours;
  }

  function perHourLabel(row, nLoads) {
    var n = perHourValue(row, nLoads);
    if (n == null) return 'n/a/hr EST';
    return searchMoney(n) + '/hr EST';
  }

  function moneyPerMile(n) {
    if (n == null || !isFinite(n)) return 'n/a';
    var neg = n < 0;
    return (neg ? '-$' : '$') + Math.abs(n).toFixed(2);
  }

  function netPerMileValue(row) {
    if (!row) return null;
    if (row.net_per_mile != null && isFinite(Number(row.net_per_mile))) return Number(row.net_per_mile);
    var loaded = rowLoadedMiles(row);
    var dead = rowEmptyMiles(row);
    var miles = (Number(loaded) || 0) + (Number(dead) || 0);
    if (row.net_est == null || miles <= 0) return null;
    return row.net_est / miles;
  }

  function netPerMileLabel(row) {
    var n = netPerMileValue(row);
    if (n == null) return 'n/a/mi EST';
    return moneyPerMile(n) + '/mi EST';
  }

  function rowLoadedMiles(row) {
    if (!row) return 0;
    if (row.trip_mi != null && isFinite(Number(row.trip_mi))) return Number(row.trip_mi);
    if (row.loaded_mi != null && isFinite(Number(row.loaded_mi))) return Number(row.loaded_mi);
    return 0;
  }

  function rowEmptyMiles(row) {
    if (!row) return 0;
    if (row.origin_dh_mi != null && isFinite(Number(row.origin_dh_mi))) return Number(row.origin_dh_mi);
    if (row.empty_mi_est != null && isFinite(Number(row.empty_mi_est))) return Number(row.empty_mi_est);
    if (row.deadhead_mi != null && isFinite(Number(row.deadhead_mi))) return Number(row.deadhead_mi);
    return 0;
  }

  function rowTotalMiles(row) {
    var total = rowLoadedMiles(row) + rowEmptyMiles(row);
    return total > 0 ? total : null;
  }

  function grossPerMileValue(row) {
    if (!row) return null;
    if (row.gross_per_mile != null && isFinite(Number(row.gross_per_mile))) return Number(row.gross_per_mile);
    var rate = row.posted_rate != null ? row.posted_rate : row.gross;
    var miles = rowTotalMiles(row);
    if (rate == null || !isFinite(Number(rate)) || miles == null) return null;
    return Number(rate) / miles;
  }

  function rateLoadedValue(row) {
    if (!row) return null;
    if (row.rate_per_mi != null && isFinite(Number(row.rate_per_mi))) return Number(row.rate_per_mi);
    var rate = row.posted_rate != null ? row.posted_rate : row.gross;
    var loaded = rowLoadedMiles(row);
    if (rate == null || !isFinite(Number(rate)) || loaded <= 0) return null;
    return Number(rate) / loaded;
  }

  function hourTone(n) {
    if (n == null || !isFinite(Number(n))) return 'neutral';
    n = Number(n);
    if (n >= 35) return 'good';
    if (n >= 20) return 'ok';
    return 'low';
  }

  function mileTone(n) {
    if (n == null || !isFinite(Number(n))) return 'neutral';
    n = Number(n);
    if (n >= 0.8) return 'good';
    if (n >= 0.4) return 'ok';
    return 'low';
  }

  function dayTone(n) {
    if (n == null || !isFinite(Number(n))) return 'neutral';
    n = Number(n);
    if (n >= 300) return 'good';
    if (n >= 200) return 'ok';
    return 'low';
  }

  function netTone(net, row, nLoads) {
    if (net == null || !isFinite(Number(net))) return 'neutral';
    var v = Number(net);
    var isCombo = !!(nLoads && nLoads > 1) || !!(row && row.kind);
    var bar = isCombo ? 1000 : ((row && row.bar != null && isFinite(Number(row.bar))) ? Number(row.bar) : ((row && row.same_day) ? 300 : 500));
    var strong = isCombo ? 1500 : ((row && row.same_day) ? 420 : 700);
    if (v >= strong) return 'good';
    if (v >= bar) return 'ok';
    return 'low';
  }

  function rateMoney(n, digits) {
    if (n == null || !isFinite(Number(n))) return 'n/a';
    var neg = Number(n) < 0;
    return (neg ? '-$' : '$') + Math.abs(Number(n)).toLocaleString('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function kmTile(label, valueHtml, tone, subHtml, primary) {
    var cls = 'km-tile ' + (tone || 'neutral') + (primary ? ' km-primary' : '');
    return '<div class="' + cls + '">' +
      '<span class="km-label">' + esc(label) + '</span>' +
      '<b class="km-val">' + valueHtml + '</b>' +
      (subHtml ? '<span class="km-sub">' + subHtml + '</span>' : '') +
      '</div>';
  }

  function keyMetricsGrid(row, opts) {
    if (!row) return '';
    opts = opts || {};
    var nLoads = opts.nLoads || ((row.loads && row.loads.length) ? row.loads.length : 1);
    var isPast = !!opts.isPast;
    var netVal = row.net_est != null && isFinite(Number(row.net_est)) ? Number(row.net_est) : opts.afterFeeNet;
    var perHour = perHourValue(row, nLoads);
    var days = rowDays(row, nLoads);
    var npd = rowNetPerDay(row, nLoads);
    if (npd == null && netVal != null && days && days > 0) npd = netVal / days;
    var netMi = netPerMileValue(row);
    var grossMi = grossPerMileValue(row);
    var loadedMi = rateLoadedValue(row);

    var isCombo = !!(row.kind || (row.loads && row.loads.length > 1));
    var bar = isCombo ? 1000 : ((row.bar != null && isFinite(Number(row.bar))) ? Number(row.bar) : (row.same_day ? 300 : 500));
    var netLabel = opts.usedActualFuel ? 'Net (actual fuel)' : 'Net EST';
    var netSub = 'Bar $' + plainNum(bar, 0);
    if (opts.wf) {
      netLabel = opts.wf.est ? 'Net EST' : 'Net';
      netSub = (opts.wf.paid ? 'Paid ' : 'Unpaid, expect ') + money(opts.wf.deposit) + ' | after fee, fuel, DEF, costs';
    } else if (opts.actualPaid != null) {
      netSub = 'Actual net ' + money(opts.actualPaid) + ' (paid)';
    } else if (opts.afterFeeNet != null) {
      netSub = 'After fee ' + money(opts.afterFeeNet) + ' | Bar $' + plainNum(bar, 0);
    }
    if (opts.face) netSub = '';
    var netTile = kmTile(netLabel, esc(searchMoney(netVal)), netTone(netVal, row, nLoads), opts.face ? '' : esc(netSub), true);
    if (opts.face) {
      return '<div class="key-grid km-v51 km-face">' + netTile + '</div>';
    }

    var hrs = row.hours != null && isFinite(Number(row.hours))
      ? Number(row.hours)
      : hoursEst(rowLoadedMiles(row), rowEmptyMiles(row), nLoads);
    var hrSub = hrs != null && isFinite(hrs) ? (hrs.toFixed(1) + 'h est') : '';
    var hrTile = kmTile('$/hr EST', perHour != null ? esc(searchMoney(perHour)) + '/hr' : 'n/a', hourTone(perHour), esc(hrSub), false);

    var dayLabel = days != null ? (formatDays(days) + (Number(days) === 1 ? ' day' : ' days')) : 'Days n/a';
    var dayTile = kmTile('Net / day', npd != null ? esc(searchMoney(npd)) + '/d' : 'n/a', dayTone(npd), esc(dayLabel), false);

    var miSub = '';
    /* v181: net per LOADED mile (net / loaded miles) leads the caption; gross stays for the board compare. */
    var ldMiles = Number(rowLoadedMiles(row));
    if (netVal != null && isFinite(Number(netVal)) && ldMiles > 0) miSub = rateMoney(Number(netVal) / ldMiles, 2) + ' per loaded mi';
    if (grossMi != null && isFinite(Number(grossMi))) {
      miSub += (miSub ? ' | ' : '') + 'Gross ' + rateMoney(grossMi, 2);
      if (loadedMi != null && isFinite(Number(loadedMi))) {
        miSub += ' (' + rateMoney(loadedMi, 2) + ' ld)';
      }
    }
    var miTile = kmTile('Net $/mi', netMi != null ? esc(rateMoney(netMi, 2)) + '/mi' : 'n/a', mileTone(netMi), esc(miSub), false);

    return '<div class="key-grid km-v51">' +
      '<div class="km-hero">' + netTile + dayTile + '</div>' +
      '<div class="km-second">' + hrTile + miTile + '</div>' +
      '</div>';
  }

  function rateCompare(row, nLoads) {
    if (!row) return '';
    return keyMetricsGrid(row, { nLoads: nLoads, isPast: true });
  }

  function netBlock(net, perHour, netPerMile, unitExtra, row, nLoads) {
    var target = row || { net_est: net, per_hour: perHour, net_per_mile: netPerMile };
    return keyMetricsGrid(target, { nLoads: nLoads });
  }

  function weightFitBadge(wt) {
    if (wt == null || !isFinite(Number(wt))) {
      return '<span class="fit-badge ok">Weight n/a (verify)</span>';
    }
    var w = Number(wt);
    if (w <= 12500) return '<span class="fit-badge good">' + esc(plainNum(w, 0)) + ' lb OK</span>';
    if (w <= 15300) return '<span class="fit-badge ok">' + esc(plainNum(w, 0)) + ' lb MAYBE (scale check)</span>';
    return '<span class="fit-badge low">' + esc(plainNum(w, 0)) + ' lb PASS (&gt;15.3k)</span>';
  }

  function avgHintBadge(row, nLoads) {
    var avg = state.historyAvgs;
    if (!avg || !row) return '';
    var npd = rowNetPerDay(row, nLoads || 1);
    var hr = perHourValue(row, nLoads || 1);
    if (npd == null || avg.avgNetPerDay == null) return '';
    if (npd >= avg.avgNetPerDay && hr != null && avg.avgPerHour != null && hr >= avg.avgPerHour) {
      return '<span class="fit-badge good">Above your avg (' + esc(searchMoney(avg.avgNetPerDay)) + '/d | ' + esc(searchMoney(avg.avgPerHour)) + '/hr)</span>';
    }
    if (npd >= avg.avgNetPerDay) {
      return '<span class="fit-badge good">Net/day above your ' + esc(searchMoney(avg.avgNetPerDay)) + '/d avg</span>';
    }
    if (npd < avg.avgNetPerDay * 0.85) {
      return '<span class="fit-badge neutral">Below your ' + esc(searchMoney(avg.avgNetPerDay)) + '/d avg</span>';
    }
    return '';
  }

  function wxLib() { return window.BlackRamWx || null; }
  function wxKindFromCode(code, gust) {
    var W = wxLib();
    return W && W.kindFromCode ? W.kindFromCode(code, gust) : '';
  }
  function wxKindFromPoint(pt) {
    var W = wxLib();
    return W && W.kindFromPoint ? W.kindFromPoint(pt) : '';
  }
  function wxKindForDrop(row) {
    var W = wxLib();
    return W && W.kindForDrop ? W.kindForDrop(row) : '';
  }
  function wxIconHtml(kind, opts) {
    var W = wxLib();
    return W && W.iconHtml ? W.iconHtml(kind, opts) : '';
  }

  function wxChipHtml(row) {
    if (!row || row.drop_low_f == null || !isFinite(Number(row.drop_low_f))) return '';
    var n = Math.round(Number(row.drop_low_f));
    var label = 'Low ' + n + ' F at drop';
    if (String(row.drop_low_source || '') === 'normal') label += ' (normal low)';
    var cls = n <= 45 ? (weatherOn() ? 'wx-chip cold' : 'wx-chip warn') : 'wx-chip';
    if (n <= 45 && !weatherOn()) label += ' (note only)';
    return '<span class="' + cls + '">' + wxIconHtml(wxKindForDrop(row), { night: true, cold: n <= 45 }) + '<span class="wx-chip-temp">' + esc(label) + '</span></span>';
  }

  function formatWxDate(iso) {
    if (!iso) return '';
    var d = new Date(String(iso).slice(0, 10) + 'T12:00:00');
    if (isNaN(d.getTime())) return String(iso);
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[d.getDay()] + ' ' + (d.getMonth() + 1) + '/' + d.getDate();
  }

  function wxPointCond(pt) {
    var bits = [];
    if (pt.precip) {
      var label = pt.precip === 'ice' ? 'Ice' : (pt.precip === 'snow' ? 'Snow' : (pt.precip === 'rain' ? 'Rain' : pt.precip));
      if (pt.precip_chance != null && isFinite(Number(pt.precip_chance))) label += ' ' + Math.round(Number(pt.precip_chance)) + '%';
      bits.push(label);
    } else if (pt.precip_chance != null && Number(pt.precip_chance) > 0) {
      bits.push('Precip ' + Math.round(Number(pt.precip_chance)) + '%');
    }
    if (pt.gust_mph != null && isFinite(Number(pt.gust_mph))) bits.push('gusts ' + Math.round(Number(pt.gust_mph)) + ' mph');
    if (pt.source === 'normal') bits.push('normal');
    return bits.join(', ');
  }

  function routeWxHtml(row) {
    var wx = row && row.route_wx;
    if (!wx || !wx.summary) return '';
    var pts = wx.points || [];
    var hazard = (wx.hazards && wx.hazards.length) || pts.some(function (pt) { return pt.hazards && pt.hazards.length; });
    var rows = pts.map(function (pt) {
      var hz = (pt.hazards && pt.hazards.length);
      var temps = [];
      if (pt.high_f != null) temps.push(pt.high_f + ' F');
      if (pt.low_f != null) temps.push(pt.low_f + ' F');
      var tempText = '';
      if (pt.high_f != null && pt.low_f != null) tempText = pt.high_f + ' / ' + pt.low_f + ' F';
      else if (temps.length) tempText = temps.join(' ');
      var cond = wxPointCond(pt);
      var kind = wxKindFromPoint(pt);
      return '<div class="wx-point' + (hz ? ' hazard' : '') + '">' +
        '<div class="wx-point-place">' + esc(pt.place || '') + '</div>' +
        '<div class="wx-point-date">' + esc(formatWxDate(pt.date)) + '</div>' +
        (tempText ? '<div class="wx-point-temps">' + wxIconHtml(kind) + '<span>' + esc(tempText) + '</span></div>' : '') +
        (cond ? '<div class="wx-point-cond">' + esc(cond) + '</div>' : '') +
        '</div>';
    }).join('');
    var headline = '';
    (function () {
      var order = ['ice', 'thunder', 'snow', 'rain', 'wind', 'fog', 'cloud', 'partly', 'sun'];
      var best = '', bestI = 99;
      pts.forEach(function (pt) {
        var k = wxKindFromPoint(pt);
        var i = order.indexOf(k);
        if (i !== -1 && i < bestI) { bestI = i; best = k; }
      });
      headline = best;
    })();
    return '<div class="route-wx' + (hazard ? ' has-hazard' : '') + '">' +
      '<button type="button" class="wx-toggle" aria-expanded="false">' +
        '<span class="wx-summary">' + wxIconHtml(headline) + '<span>' + esc(wx.summary) + '</span></span>' +
        '<span class="wx-toggle-label">Weather</span>' +
      '</button>' +
      '<div class="wx-points" hidden>' + rows + '</div>' +
      '</div>';
  }

  function fitBadgesHtml(row) {
    var badges = [];
    badges.push(weightFitBadge(row.weight_lb));
    var len = row.length_ft != null && isFinite(Number(row.length_ft)) ? Number(row.length_ft) : null;
    var wid = row.width_ft != null && isFinite(Number(row.width_ft)) ? Number(row.width_ft) : null;
    if (len != null && len > 40) {
      badges.push('<span class="fit-badge low">' + esc(plainNum(len, 1)) + ' ft PASS (&gt;40 ft)</span>');
    } else if (wid != null && wid > 8.5) {
      badges.push('<span class="fit-badge low">' + esc(plainNum(wid, 1)) + ' ft wide PASS (&gt;8.5 ft)</span>');
    } else if (len != null || wid != null) {
      var dim = (len != null ? plainNum(len, 1) + ' ft' : '') + (len != null && wid != null ? ' x ' : '') + (wid != null ? plainNum(wid, 1) + ' ft' : '');
      badges.push('<span class="fit-badge neutral">' + esc(dim) + ' OK</span>');
    }
    if (row.tarp) {
      badges.push('<span class="fit-badge good">Tarps OK</span>');
    }
    if (row.posted_rate != null) {
      badges.push('<span class="fit-badge neutral">' + esc(ushipRateLabel(row)) + ' ' + esc(money(row.posted_rate)) + '</span>');
    }
    var days = rowDays(row, 1);
    if (days != null) {
      badges.push('<span class="fit-badge neutral">' + esc(formatDays(days)) + (Number(days) === 1 ? ' day' : ' days') + '</span>');
    }
    var avgBadge = avgHintBadge(row, 1);
    if (avgBadge) badges.push(avgBadge);
    var wx = wxChipHtml(row);
    if (wx) badges.push(wx);
    return '<div class="fit-row">' + badges.join('') + '</div>';
  }

  function whyMoney(n) {
    if (n == null || !isFinite(Number(n))) return '';
    var r = Math.round(Number(n));
    return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US');
  }

  function whyLb(n) {
    return Number(n).toLocaleString('en-US');
  }

  function whyFlagText(f) {
    return String(f || '').replace(/\s+/g, ' ').replace(/\.+$/, '').trim();
  }

  function whyPush(list, seen, text) {
    text = String(text || '').trim();
    if (!text || seen[text]) return;
    seen[text] = true;
    list.push(text);
  }

  function whyShortLane(row) {
    if (!row) return '';
    var o = String(row.origin || '').split(',')[0].trim();
    var d = String(row.destination || '').split(',')[0].trim();
    if (o && d) return o + ' to ' + d;
    return o || d || '';
  }

  function whyMaxGust(row) {
    var best = row && row.drop_gust_mph != null ? Number(row.drop_gust_mph) : null;
    var pts = (row && row.route_wx && row.route_wx.points) || [];
    pts.forEach(function (pt) {
      if (pt.gust_mph != null && isFinite(Number(pt.gust_mph))) {
        var g = Number(pt.gust_mph);
        if (best == null || g > best) best = g;
      }
    });
    return best;
  }

  function whyDropLow(row) {
    if (row && row.drop_low_f != null && isFinite(Number(row.drop_low_f))) return Math.round(Number(row.drop_low_f));
    var flags = (row && (row.fit_flags || row.flags || [])).concat(row && row.weather_flags || []);
    if (row && row.reason) flags = flags.concat([row.reason]);
    if (row && row.base_reason) flags = flags.concat([row.base_reason]);
    var i, m;
    for (i = 0; i < flags.length; i++) {
      m = String(flags[i]).match(/too cold at drop.*?(- )?(normal low |low )?(\d+)\s*F/i);
      if (m) return Number(m[3]);
    }
    return null;
  }

  function collectWhy(row, opts) {
    opts = opts || {};
    var wxOn = weatherOn();
    var isCombo = !!(opts.combo || (row && row.kind && (row.loads || row.stop_order)));
    var verd = String((row && row.verdict) || 'PASS').toUpperCase();
    if (verd !== 'TAKE' && verd !== 'MAYBE' && verd !== 'PASS') verd = 'PASS';
    var reasons = [];
    var notes = [];
    var seen = {};
    var flags = ((row && (row.fit_flags || row.flags)) || []).map(whyFlagText);
    var wxFlags = ((row && row.weather_flags) || []).map(whyFlagText);
    var allFlags = flags.concat(wxFlags);
    if (row && row.reason) allFlags.push(whyFlagText(row.reason));
    if (row && row.base_reason) allFlags.push(whyFlagText(row.base_reason));
    function hasFlag(re) {
      return allFlags.some(function (f) { return re.test(f); });
    }
    function addReason(text) { whyPush(reasons, seen, text); }
    function addNote(text) { whyPush(notes, seen, text); }

    var wt = row && row.weight_lb != null && isFinite(Number(row.weight_lb)) ? Number(row.weight_lb) : (row && row.combined_weight_lb != null ? Number(row.combined_weight_lb) : null);
    var len = row && row.length_ft != null && isFinite(Number(row.length_ft)) ? Number(row.length_ft) : (row && row.combined_length_ft != null ? Number(row.combined_length_ft) : null);
    var wid = row && row.width_ft != null && isFinite(Number(row.width_ft)) ? Number(row.width_ft) : null;
    var net = row && row.net_est != null && isFinite(Number(row.net_est)) ? Number(row.net_est) : null;
    var bar = 500;
    if (row && row.same_day) bar = 300;
    if (row && row.bar != null && isFinite(Number(row.bar))) bar = Math.round(Number(row.bar));
    else if (isCombo) bar = 1000;
    var npd = null;
    if (row) {
      npd = row.net_per_day != null && isFinite(Number(row.net_per_day)) ? Number(row.net_per_day) : rowNetPerDay(row, isCombo ? ((row.loads || []).length || 1) : 1);
    }

    if (wt != null && wt > 15300) addReason('Weight ' + whyLb(wt) + ' lb - over 15,300 lb max');
    if (len != null && len > 40) addReason('Length ' + (Math.round(len * 10) / 10) + ' ft - over 40 ft deck');
    if (wid != null && wid > 8.5) addReason('Width ' + (Math.round(wid * 10) / 10) + ' ft - over 8.5 ft max');
    if (hasFlag(/full truckload with no size listed|likely a semi/i)) {
      addReason('Full truckload, no size listed - likely semi');
    }
    if (hasFlag(/informational only/i) || (net == null && hasFlag(/no posted rate/i))) {
      addReason('No posted rate or miles');
    } else if (net == null && !isCombo) {
      addReason('No posted rate or miles');
    }
    if (net != null && net < bar) addReason('Net ' + whyMoney(net) + ' under $' + bar.toLocaleString('en-US') + ' bar');

    var low = whyDropLow(row);
    var coldFlag = hasFlag(/too cold at drop/i) || (low != null && low <= 45);
    var snowFlag = hasFlag(/ice or snow on route/i);
    var iceFlag = hasFlag(/^ice\b/i) && !snowFlag;
    var gustFlag = hasFlag(/gusts 50\+/i);
    var gust = whyMaxGust(row);
    function addWx(line) {
      if (wxOn) addReason(line);
      else addNote(line);
    }
    if (coldFlag && low != null) {
      addWx('Drop low ' + low + ' F - cold rule (weather ' + (wxOn ? 'ON' : 'OFF') + ')');
    } else if (coldFlag) {
      addWx('Drop too cold - cold rule (weather ' + (wxOn ? 'ON' : 'OFF') + ')');
    }
    if (iceFlag) addWx('Ice on route');
    if (snowFlag) addWx('Snow on route');
    if (gustFlag) {
      addWx(gust != null && gust >= 50 ? ('Gusts ' + Math.round(gust) + ' mph on route') : 'Gusts 50+ mph on route');
    }

    if (wt != null && wt > 12500 && wt <= 15300) addReason('Weight ' + whyLb(wt) + ' lb - scale check');
    if (hasFlag(/^weight not listed$/i) && !(wt != null && wt > 15300)) addReason('Weight not listed');
    if (npd != null && npd < 300) addReason('$/day ' + whyMoney(npd) + ' under $300');
    if (hasFlag(/length not listed/i)) addReason('Length not listed on a leg');
    if (hasFlag(/timing not fully confirmed|windows are not listed/i)) addReason('Timing not fully confirmed');

    if (isCombo) {
      var nLegs = (row.loads || []).length || 1;
      var days = row.days_span != null && isFinite(Number(row.days_span)) ? Number(row.days_span) : rowDays(row, nLegs);
      var needed = hosDaysFromMiles(row.loaded_mi, row.deadhead_mi, nLegs);
      if (days != null && needed != null && days > needed) {
        var wait = Math.round(days - needed);
        if (wait >= 1) addReason('Wait ' + wait + ' day' + (wait === 1 ? '' : 's') + ' in the windows (' + formatDays(days) + ' days total)');
      }
      if (!opts.skipLegs) {
        (row.loads || []).forEach(function (leg, i) {
          var part = collectWhy(leg, { skipLegs: true });
          var lines = (part.reasons || []).filter(function (line) {
            return !/^Fits deck/.test(line);
          });
          var lane = whyShortLane(leg);
          lines.forEach(function (line) {
            addReason('Leg ' + legLetter(i) + (lane ? ' (' + lane + ')' : '') + ': ' + line);
          });
          (part.notes || []).forEach(function (line) {
            addNote('Leg ' + legLetter(i) + (lane ? ' (' + lane + ')' : '') + ': ' + line);
          });
        });
      }
    }

    if (verd === 'TAKE') {
      var bits = ['Fits deck'];
      if (wt != null) bits.push(whyLb(wt) + ' lb');
      if (net != null) bits.push('net ' + whyMoney(net));
      if (npd != null) bits.push(whyMoney(npd) + '/day');
      reasons = [bits.join(', ')];
    } else if (!reasons.length) {
      var fallback = verdictReason(row);
      if (fallback) reasons = [fallback.replace(/\.+$/, '')];
    }

    return { verdict: verd, reasons: reasons, notes: notes };
  }

  var WHY_VISIBLE = 3;

  function whyBoxHtml(row, opts) {
    var why = collectWhy(row, opts);
    var verd = String(why.verdict || 'PASS').toLowerCase();
    var title = verd === 'take' ? 'Why TAKE' : (verd === 'maybe' ? 'Why MAYBE' : 'Why PASS');
    var extra = why.reasons.length > WHY_VISIBLE ? why.reasons.length - WHY_VISIBLE : 0;
    function whyLine(line) {
      var m = /^Leg ([A-C])\b(.*)$/.exec(line);
      if (!m) return { cls: '', style: '', html: esc(line) };
      var col = legColor(m[1].charCodeAt(0) - 65);
      return { cls: ' why-leg', style: ' style="--lc:' + col + '"', html: '<span class="why-legchip">Leg ' + m[1] + '</span>' + esc(m[2]) };
    }
    var items = why.reasons.map(function (line, i) {
      var wl = whyLine(line);
      return '<li class="' + (i >= WHY_VISIBLE ? 'why-extra' : '') + wl.cls + '"' + wl.style + (i >= WHY_VISIBLE ? ' hidden' : '') + '>' + wl.html + '</li>';
    }).join('');
    var more = extra > 0
      ? '<button type="button" class="why-more-btn" aria-expanded="false">' + extra + ' more</button>'
      : '';
    var notes = '';
    if (why.notes && why.notes.length) {
      notes = '<div class="why-notes">' +
        '<div class="why-notes-title">Notes</div>' +
        '<ul class="why-list">' + why.notes.map(function (line) {
          var wl = whyLine(line);
          return '<li class="' + wl.cls.trim() + '"' + wl.style + '>' + wl.html + '</li>';
        }).join('') + '</ul></div>';
    }
    if (!items && !notes) return '';
    return '<div class="why-box ' + esc(verd) + '">' +
      '<div class="why-title">' + title + '</div>' +
      (items ? '<ul class="why-list">' + items + '</ul>' : '') +
      more +
      notes +
      '</div>';
  }

  function isUshipBid(row) {
    return !!row && row.board === 'uShip' && String(row.price_type || 'BID').toUpperCase() !== 'BOOK_NOW';
  }

  function ushipRateLabel(row) {
    if (!isUshipBid(row)) return (row && row.board === 'uShip') ? 'Book now' : 'Posted';
    if (row.price_basis === 'shipper_target') return 'Shipper target';
    if (row.price_basis === 'low_bid') return 'Low bid';
    return 'Est fair price';
  }

  function ushipPriceChip(row) {
    if (!row || row.board !== 'uShip') return '';
    var amt = row.posted_rate != null && isFinite(Number(row.posted_rate)) ? searchMoney(Number(row.posted_rate)) : '';
    if (!isUshipBid(row)) return '<span class="uship-price book">BOOK NOW ' + esc(amt) + '</span>';
    var basis = row.price_basis === 'shipper_target' ? 'target' : (row.price_basis === 'low_bid' ? 'low bid' : 'est');
    var n = row.bid_count != null ? ' | ' + plainNum(row.bid_count, 0) + ' bid' + (Number(row.bid_count) === 1 ? '' : 's') : '';
    return '<span class="uship-price bid">BID ' + esc(basis) + ' ' + esc(amt) + esc(n) + '</span>';
  }

  function verdictReason(row) {
    if (!row) return '';
    if (row.reason) return String(row.reason);
    var verd = String(row.verdict || '').toUpperCase();
    var flags = row.fit_flags || row.flags || [];
    var hard = flags.filter(function (f) { return String(f).indexOf('cannot haul') !== -1; });
    if (verd === 'TAKE') return 'Clears the net bar and fits the deck.';
    if (verd === 'MAYBE') {
      if (flags.some(function (f) { return String(f).indexOf('uShip: bid only') === 0; })) {
        return 'Clears the net bar at an estimated fair price, but it is a uShip bid with no price shown.';
      }
      if (flags.some(function (f) { return String(f).indexOf('uShip: bid listing') === 0; })) {
        return 'Clears the net bar, but it is a uShip bid, not a booked rate.';
      }
      if (flags.some(function (f) { return String(f).indexOf('ice or snow on route') !== -1; })) {
        return 'Clears the net bar, but ice or snow is on the route.';
      }
      if (flags.some(function (f) { return String(f).indexOf('gusts 50+') !== -1; })) {
        return 'Clears the net bar, but gusts of 50+ mph are on the route.';
      }
      if (flags.some(function (f) { return String(f).indexOf('net per day under $300') !== -1; })) {
        return 'Clears the net bar, but net per day is under $300.';
      }
      if (flags.some(function (f) { return String(f).indexOf('weight not listed') !== -1; })) {
        return 'Clears the net bar, but weight is not listed.';
      }
      if (flags.some(function (f) { return String(f).indexOf('12,501-15,300') !== -1 || String(f).indexOf('scale check') !== -1; })) {
        return 'Clears the net bar, but weight is 12,501-15,300 lb (scale check, load centered just ahead of trailer axles).';
      }
      return 'Clears the net bar, but check fit before you book.';
    }
    if (flags.some(function (f) { return String(f).indexOf('too cold at drop') !== -1; })) {
      var cold = String(flags.filter(function (f) { return String(f).indexOf('too cold at drop') !== -1; })[0]);
      return /[.]$/.test(cold) ? cold : cold + '.';
    }
    if (hard.length) {
      var text = String(hard[0]);
      return /[.]$/.test(text) ? text : text + '.';
    }
    if (row.net_est == null) return 'No posted rate or miles, so net cannot be figured.';
    var bar = row.same_day ? 300 : 500;
    if (row.bar != null && isFinite(Number(row.bar))) bar = Math.round(Number(row.bar));
    var barText = '$' + Number(bar).toLocaleString('en-US');
    return row.same_day
      ? 'Net EST is under the ' + barText + ' same-day bar.'
      : 'Net EST is under the ' + barText + ' bar.';
  }

  function statCell(label, value) {
    if (value == null || value === '') return '';
    return '<div><span>' + esc(label) + '</span><b>' + value + '</b></div>';
  }

  // v140: when the scan's deadhead starts at the scan city but the saved truck spot is somewhere else,
  // TAKE and MAYBE cards get one plain line: miles empty from the truck and the net after that fuel.
  function truckHintOn() {
    var tr = state.truckAt, so = scanOriginPoint();
    if (!tr || !so || deadheadFromTruck()) return false;
    var hv = haversineMi(tr, so);
    return hv != null && hv > 5;
  }
  function truckHintSlot(row, verd) {
    if (!(verd === 'take' || verd === 'maybe') || !truckHintOn() || row.net_est == null || row.origin_dh_mi == null) return '';
    return '<p class="truck-hint" data-th-from="' + esc(String(row.origin || '')) + '" data-th-dh="' + esc(String(row.origin_dh_mi)) +
      '" data-th-net="' + esc(String(row.net_est)) + '" data-th-pm="' + esc(String(row.fuel && row.fuel.fuel_per_mi != null ? row.fuel.fuel_per_mi : FALLBACK_DEADHEAD)) + '"></p>';
  }
  function fillTruckHints(scope) {
    var nodes = (scope || document).querySelectorAll('.truck-hint[data-th-from]');
    if (!nodes.length || !truckHintOn()) return;
    var T = truckApi(), tr = state.truckAt, info = state.truckInfo || {};
    if (!T || !T.cityOf || !T.geocode) return;
    var cache = state.truckHintCache || (state.truckHintCache = {});
    var who = (info.manual ? 'From truck' : 'From last drop') + ' (' + String(tr.city || tr.label || '').split(',')[0] + ')';
    nodes.forEach(function (el) {
      var from = el.getAttribute('data-th-from');
      var c = T.cityOf(from);
      if (!c) return;
      var key = c.name + ', ' + c.st + '|' + tr.lat.toFixed(2) + ',' + tr.lon.toFixed(2);
      var go = function (mi) {
        if (mi == null || !el.isConnected) return;
        var dh = Number(el.getAttribute('data-th-dh')), net = Number(el.getAttribute('data-th-net')), pm = Number(el.getAttribute('data-th-pm'));
        var extra = mi - dh;
        if (Math.abs(extra) < 5) return;
        var n2 = net - extra * pm;
        el.textContent = who + ': about ' + Math.round(mi) + ' mi empty, net about ' + searchMoney(n2);
        el.setAttribute('data-th-ready', '1');
      };
      if (cache[key] != null) { go(cache[key]); return; }
      T.geocode(c).then(function (pt) {
        var hv = haversineMi(tr, { lat: pt.lat, lon: pt.lon });
        if (hv == null) return;
        cache[key] = Math.round(hv * CIRCUITY);
        go(cache[key]);
      }).catch(function () { /* city not found: no hint */ });
    });
  }

  function loadStatRow(row, emptyFrom) {
    var cells = [];
    var strip = milesStrip(rowLoadedMiles(row) || null, row.origin_dh_mi != null ? row.origin_dh_mi : null,
      { emptyFrom: emptyFrom || '' });
    if (row.weight_lb != null) cells.push(statCell('Weight', esc(plainNum(row.weight_lb, 0)) + ' lb'));
    else cells.push(statCell('Weight', 'n/a'));
    if (row.length_ft != null) cells.push(statCell('Length', esc(plainNum(row.length_ft, 1)) + ' ft'));
    if (row.posted_rate != null) cells.push(statCell(ushipRateLabel(row), esc(money(row.posted_rate))));
    return strip + (cells.length ? '<div class="stat-row">' + cells.join('') + '</div>' : '');
  }

  function searchOriginLabel() {
    if (deadheadFromTruck()) return String(state.truckAt.city || state.truckAt.label);
    var o = state.searches && state.searches.origin;
    o = o ? String(o).replace(/\s*\(.*\)\s*$/, '') : '';
    return o || 'truck';
  }

  function rateLegend() {
    return '<p class="rate-legend" aria-label="Color key for net, per hour, per day, and per mile">' +
      '<span class="rate-legend-label">Key metrics color guide</span>' +
      '<span class="rate-pill good">Green: $35+/hr | $300+/day | $0.80+/mi</span>' +
      '<span class="rate-pill ok">Amber: $20-34/hr | $200-299/day | $0.40-0.79/mi</span>' +
      '<span class="rate-pill low">Red: under $20/hr, $200/day, $0.40/mi, or bar</span></p>';
  }

  function loadJsonPrefs(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) { return fallback; }
  }

  function saveJsonPrefs(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (err) { /* ignore */ }
  }

  function savedLoadsMap() {
    if (!state.savedLoads) state.savedLoads = loadJsonPrefs(SAVED_LOADS_KEY, {});
    return state.savedLoads;
  }

  function isSavedLoad(row) {
    var k = loadKey(row);
    return !!(k && savedLoadsMap()[k]);
  }

  function toggleSavedLoad(row) {
    var k = loadKey(row);
    if (!k) return;
    var map = savedLoadsMap();
    if (map[k]) delete map[k];
    else map[k] = true;
    saveJsonPrefs(SAVED_LOADS_KEY, map);
  }

  function savedCountInData(data) {
    var map = savedLoadsMap();
    var loads = (data && data.loads) || [];
    var n = 0;
    loads.forEach(function (r) { if (map[loadKey(r)]) n += 1; });
    return n;
  }

  function compareKeyList() {
    if (!state.compareKeys) {
      try {
        var raw = sessionStorage.getItem(COMPARE_KEY);
        state.compareKeys = raw ? JSON.parse(raw) : [];
      } catch (err) { state.compareKeys = []; }
    }
    return state.compareKeys;
  }

  function saveCompareKeys() {
    try { sessionStorage.setItem(COMPARE_KEY, JSON.stringify(state.compareKeys || [])); } catch (err) { /* ignore */ }
  }

  function isComparedLoad(row) {
    var k = loadKey(row);
    return !!(k && compareKeyList().indexOf(k) !== -1);
  }

  function toggleCompareLoad(row) {
    var k = loadKey(row);
    if (!k) return;
    var list = compareKeyList();
    var idx = list.indexOf(k);
    if (idx !== -1) {
      list.splice(idx, 1);
    } else {
      if (list.length >= 3) list.shift();
      list.push(k);
    }
    saveCompareKeys();
  }

  function seenStore() {
    if (!state.seenLoads) state.seenLoads = loadJsonPrefs(SEEN_LOADS_KEY, null);
    return state.seenLoads;
  }

  function syncSeenLoads(data) {
    if (!data || !data.loads) return;
    var scan = String(data.scanned_at || data.as_of || '');
    var keys = {};
    data.loads.forEach(function (r) {
      var k = loadKey(r);
      if (k) keys[k] = true;
    });
    var store = seenStore();
    if (!store || !store.curr) {
      store = { scan: scan, prev: keys, curr: keys };
      state.seenLoads = store;
      saveJsonPrefs(SEEN_LOADS_KEY, store);
    } else if (scan && store.scan !== scan) {
      store = { scan: scan, prev: store.curr || {}, curr: keys };
      state.seenLoads = store;
      saveJsonPrefs(SEEN_LOADS_KEY, store);
    }
  }

  function isNewLoad(row) {
    if (row && row.is_new) return true;
    var k = loadKey(row);
    var store = seenStore();
    if (!k || !store || !store.prev) return false;
    return !store.prev[k];
  }

  function markAllLoadsSeen(data) {
    var scan = String((data && (data.scanned_at || data.as_of)) || '');
    var keys = {};
    ((data && data.loads) || []).forEach(function (r) {
      var k = loadKey(r);
      if (k) keys[k] = true;
    });
    state.seenLoads = { scan: scan, prev: keys, curr: keys };
    saveJsonPrefs(SEEN_LOADS_KEY, state.seenLoads);
  }

  function parseScanStamp(stamp) {
    if (!stamp) return null;
    var m = String(stamp).match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?:\s*(CT|CDT|CST|UTC|Z))?/i);
    if (!m) return null;
    var yr = Number(m[1]), mo = Number(m[2]) - 1, dy = Number(m[3]), hr = Number(m[4]), mn = Number(m[5]);
    var tz = (m[6] || 'CT').toUpperCase();
    if (tz === 'UTC' || tz === 'Z') return new Date(Date.UTC(yr, mo, dy, hr, mn));
    // America/Chicago UTC-6 (CST) / UTC-5 (CDT)
    var off = tz === 'CDT' ? 5 : 6;
    return new Date(Date.UTC(yr, mo, dy, hr + off, mn));
  }

  function formatRelAge(ms) {
    if (ms == null || !isFinite(ms) || ms < 0) return '';
    var mins = Math.floor(ms / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm ago';
    var hrs = Math.floor(mins / 60);
    var remM = mins % 60;
    if (hrs < 24) return hrs + 'h ' + (remM ? remM + 'm ' : '') + 'ago';
    var days = Math.floor(hrs / 24);
    return days + 'd ' + (hrs % 24) + 'h ago';
  }

  function rowPickupDateMs(row) {
    var pu = parseWindow(row && row.pickup_window, scanYear());
    if (pu && pu[0]) return pu[0].getTime();
    return Number.MAX_SAFE_INTEGER;
  }

  function rowFitsDeck(row) {
    if (!row) return false;
    if (row.weight_lb != null && Number(row.weight_lb) > 15300) return false;
    if (row.length_ft != null && Number(row.length_ft) > 40) return false;
    if (row.width_ft != null && Number(row.width_ft) > 8.5) return false;
    var flags = row.fit_flags || row.flags || [];
    if (flags.some(function (f) { return /cannot haul|infeasible/i.test(String(f)); })) return false;
    return true;
  }

  function saveSearchPrefs() {
    saveJsonPrefs(SEARCH_PREFS_KEY, {
      sort: state.searchSort || 'default',
      hidePass: !!state.hidePass,
      fitsOnly: !!state.fitsOnly
    });
  }

  function loadSearchPrefs() {
    var p = loadJsonPrefs(SEARCH_PREFS_KEY, null);
    if (!p) return;
    if (p.sort) state.searchSort = p.sort;
    state.hidePass = !!p.hidePass;
    state.fitsOnly = !!p.fitsOnly;
  }

  // Weather switch (v42). ON (default): cold drops are PASS, ice/snow or 50+ mph
  // gusts turn TAKE into MAYBE. OFF: verdicts ignore weather; weather shows as notes.
  var WX_FLAG_RE = /too cold at drop|ice or snow on route|gusts 50\+/i;

  function isWxFlag(f) { return WX_FLAG_RE.test(String(f)); }

  function weatherOn() { return state.weatherOn !== false; }

  function pullsPaused() { return state.pullsPaused !== false; }

  function pausedPullMessage() {
    return 'Load pulls are paused. Tap Pulls Paused in the top bar to resume.';
  }

  function loadPullsPaused() {
    try {
      var raw = localStorage.getItem(PULLS_PAUSED_KEY);
      state.pullsPaused = raw === 'active' ? false : true;
    } catch (err) { state.pullsPaused = true; }
  }

  function savePullsPaused() {
    try { localStorage.setItem(PULLS_PAUSED_KEY, pullsPaused() ? 'paused' : 'active'); } catch (err) { /* ignore */ }
  }

  function refusePausedPull() {
    var msg = pausedPullMessage();
    setFreshPullStatus(msg, 'err');
    if (window.BlackRamPullBar && window.BlackRamPullBar.toast) {
      window.BlackRamPullBar.toast(msg, 'err', 'resume-pulls', 8000);
    }
    var btn = $('hdr-pulls');
    if (btn) {
      try { btn.focus({ preventScroll: true }); } catch (err) { btn.focus(); }
    }
  }

  function syncPullsPausedHeader() {
    var paused = pullsPaused();
    document.documentElement.classList.toggle('pulls-paused', paused);
    var btn = $('hdr-pulls');
    if (!btn) return;
    btn.classList.toggle('paused', paused);
    btn.classList.toggle('active', !paused);
    btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    var label = paused ? 'Load pulls paused. Tap to resume pulling loads.' : 'Pause pulling loads. Tap to pause load pulls.';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    var full = btn.querySelector('.hdr-pulls-full');
    var short = btn.querySelector('.hdr-pulls-short');
    if (full) full.textContent = paused ? 'Pulls Paused' : 'Pause Pulls';
    if (short) short.textContent = paused ? 'Paused' : 'Pause';
  }

  function syncPullsPausedUi() {
    var paused = pullsPaused();
    syncPullsPausedHeader();
    var refresh = $('search-refresh-btn');
    if (refresh && !refresh.disabled) {
      refresh.classList.toggle('is-paused', paused);
      var pullingNow = !!(state.freshPullBusy || liveActive(state.pullLive) || state.searchRefreshing);
      refresh.textContent = pullingNow ? 'Cancel' : (paused ? 'Paused' : 'Refresh');
      refresh.setAttribute('aria-label', pullingNow ? 'Tap again to cancel' : (paused ? 'Load pulls paused. Tap for how to resume.' : 'Pull fresh loads now'));
      if (pullingNow) { refresh.setAttribute('title', 'Tap again to cancel'); refresh.setAttribute('aria-busy', 'true'); }
      else { refresh.removeAttribute('title'); refresh.removeAttribute('aria-busy'); }
    }
    var go = $('fresh-pull-go');
    if (go) {
      go.disabled = false;
      go.classList.toggle('is-paused', paused && !state.freshPullBusy);
      go.textContent = state.freshPullBusy ? 'Tap again to cancel' : (paused ? 'Pulls paused' : 'Pull fresh loads');
      if (state.freshPullBusy) { go.setAttribute('aria-label', 'Tap again to cancel'); go.setAttribute('title', 'Tap again to cancel'); go.setAttribute('aria-busy', 'true'); }
      else { go.removeAttribute('aria-busy'); }
    }
  }

  function setPullsPaused(paused) {
    state.pullsPaused = !!paused;
    savePullsPaused();
    syncPullsPausedUi();
  }

  function loadWeatherSwitch() {
    try {
      var raw = localStorage.getItem(WEATHER_SWITCH_KEY);
      state.weatherOn = raw === null ? true : raw !== 'off';
    } catch (err) { state.weatherOn = true; }
  }

  function saveWeatherSwitch() {
    try { localStorage.setItem(WEATHER_SWITCH_KEY, state.weatherOn === false ? 'off' : 'on'); } catch (err) { /* ignore */ }
  }

  function pushUnique(list, text) {
    if (list.indexOf(text) === -1) list.push(text);
  }

  function wxNoteChipsHtml(row) {
    if (weatherOn() || !row) return '';
    var notes = (row.weather_flags || []).filter(function (f) { return !/too cold at drop/i.test(String(f)); });
    if (!notes.length) return '';
    return '<div class="wx-notes">' + notes.map(function (f) {
      var raw = String(f);
      var label = /ice or snow/i.test(raw) ? 'Ice or snow on route' : (/gusts 50/i.test(raw) ? 'Gusts 50+ mph on route' : raw);
      var nk = /ice or snow/i.test(raw) ? 'ice' : (/gusts 50/i.test(raw) ? 'wind' : (/rain/i.test(raw) ? 'rain' : (/fog/i.test(raw) ? 'fog' : '')));
      return '<span class="wx-chip warn">' + wxIconHtml(nk) + '<span class="wx-chip-temp">' + esc(label + ' (note only)') + '</span></span>';
    }).join('') + '</div>';
  }

  function filteredSearches(data) {
    var rows = (data && data.loads) ? data.loads.slice() : [];
    var cap = Number(state.maxDeadhead) || 0;
    if (cap > 0) {
      rows = rows.filter(function (row) {
        var dh = rowEmptyMiles(row);
        return dh == null || dh <= cap;
      });
    }
    if (state.hidePass) {
      rows = rows.filter(function (row) { return String(row.verdict).toUpperCase() !== 'PASS'; });
    }
    if (state.fitsOnly) {
      rows = rows.filter(rowFitsDeck);
    }
    var f = state.searchFilter || 'all';
    if (f === 'combos') {
      rows = [];
    } else if (f === 'take' || f === 'maybe' || f === 'pass') {
      rows = rows.filter(function (row) { return String(row.verdict).toLowerCase() === f; });
    } else if (f === 'truckstop') {
      rows = rows.filter(function (row) { return row.board === 'Truckstop'; });
    } else if (f === 'df') {
      rows = rows.filter(function (row) { return row.board === 'Direct Freight'; });
    } else if (f === 'uship') {
      rows = rows.filter(function (row) { return row.board === 'uShip'; });
    } else if (f === 'saved') {
      var saved = savedLoadsMap();
      rows = rows.filter(function (row) { return !!saved[loadKey(row)]; });
    }
    return sortSearches(rows);
  }

  function sortSearches(rows) {
    var mode = state.searchSort || 'default';
    var order = { TAKE: 0, MAYBE: 1, PASS: 2 };
    return (rows || []).slice().sort(function (a, b) {
      if (mode === 'net_day') {
        var da = rowNetPerDay(a, 1), db = rowNetPerDay(b, 1);
        if (da == null && db == null) return 0;
        if (da == null) return 1;
        if (db == null) return -1;
        return db - da;
      }
      if (mode === 'net') {
        var na = a.net_est, nb = b.net_est;
        if (na == null && nb == null) return 0;
        if (na == null) return 1;
        if (nb == null) return -1;
        return nb - na;
      }
      if (mode === 'net_mi') {
        var ma = netPerMileValue(a), mb = netPerMileValue(b);
        if (ma == null && mb == null) return 0;
        if (ma == null) return 1;
        if (mb == null) return -1;
        return mb - ma;
      }
      if (mode === 'per_hr') {
        var ha = perHourValue(a), hb = perHourValue(b);
        if (ha == null && hb == null) return 0;
        if (ha == null) return 1;
        if (hb == null) return -1;
        return hb - ha;
      }
      if (mode === 'deadhead') {
        var dha = rowEmptyMiles(a), dhb = rowEmptyMiles(b);
        return (dha != null ? dha : 99999) - (dhb != null ? dhb : 99999);
      }
      if (mode === 'pickup') {
        return rowPickupDateMs(a) - rowPickupDateMs(b);
      }
      var ra = order[String(a.verdict || '').toUpperCase()];
      var rb = order[String(b.verdict || '').toUpperCase()];
      if (ra == null) ra = 9;
      if (rb == null) rb = 9;
      if (ra !== rb) return ra - rb;
      var na2 = a.net_est;
      var nb2 = b.net_est;
      var da2 = a.net_per_day, db2 = b.net_per_day;
      if (da2 == null && db2 != null) return 1;
      if (db2 == null && da2 != null) return -1;
      if (da2 != null && db2 != null && db2 !== da2) return db2 - da2;
      if (na2 == null && nb2 == null) return 0;
      if (na2 == null) return 1;
      if (nb2 == null) return -1;
      return nb2 - na2;
    });
  }

  function renderSearchChart(rows) {
    var top = rows.filter(function (row) { return row.net_est != null; }).slice(0, 12);
    if (!top.length) return '';
    var width = 440;
    // v138: lane label sits on its own line above the bar so the full lane reads (no overlap).
    var rowH = 34;
    var left = 0;
    var right = 54;
    var height = top.length * rowH + 4;
    var maxAbs = 1;
    top.forEach(function (row) {
      var a = Math.abs(row.net_est);
      if (a > maxAbs) maxAbs = a;
    });
    var barW = width - left - right;
    var bars = top.map(function (row, i) {
      var y = 4 + i * rowH;
      var w = Math.max(2, Math.round(Math.abs(row.net_est) / maxAbs * barW));
      var color = row.verdict === 'TAKE' ? '#F2C94C' : (row.verdict === 'MAYBE' ? '#C4B5FD' : '#F87171');
      if (row.net_est < 0) color = '#F87171';
      var lane = (row.origin || '') + ' to ' + (row.destination || '');
      if (lane.length > 52) lane = lane.slice(0, 50) + '...';
      var tip = (row.origin || '') + ' to ' + (row.destination || '') +
        ' | ' + searchMoney(row.net_est) + ' net EST | ' + perHourLabel(row) +
        ' | Gross ' + (grossPerMileValue(row) != null ? rateMoney(grossPerMileValue(row), 2) : 'n/a') +
        '/mi | Net ' + netPerMileLabel(row);
      return '<g>' +
        '<title>' + esc(tip) + '</title>' +
        '<text class="chart-label" x="0" y="' + (y + 11) + '">' + esc(lane) + '</text>' +
        '<rect x="' + left + '" y="' + (y + 16) + '" width="' + w + '" height="12" rx="3" fill="' + color + '"></rect>' +
        '<text class="chart-val" x="' + (left + w + 6) + '" y="' + (y + 27) + '">' + esc(searchMoney(row.net_est)) + '</text>' +
        '</g>';
    }).join('');
    var cssRows = top.map(function (row) {
      var pct = Math.max(2, Math.round(Math.abs(row.net_est) / maxAbs * 100));
      var kind = row.net_est < 0 ? 'neg' : (row.verdict === 'TAKE' ? 'take' : (row.verdict === 'MAYBE' ? 'maybe' : 'pass'));
      var lane = (row.origin || '') + ' to ' + (row.destination || '');
      var tip = (row.origin || '') + ' to ' + (row.destination || '') +
        ' | ' + searchMoney(row.net_est) + ' net EST | ' + perHourLabel(row) +
        ' | Gross ' + (grossPerMileValue(row) != null ? rateMoney(grossPerMileValue(row), 2) : 'n/a') +
        '/mi | Net ' + netPerMileLabel(row);
      return '<li class="nc-row nc-' + kind + '" title="' + esc(tip) + '">' +
        '<span class="nc-lane">' + esc(lane) + '</span>' +
        '<span class="nc-track"><span class="nc-bar" style="width:' + pct + '%"></span></span>' +
        '<span class="nc-val">' + esc(searchMoney(row.net_est)) + '</span></li>';
    }).join('');
    return '<div class="net-chart"><h3>Best to take first</h3>' +
      '<svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Net EST, dollars per hour, and net dollars per mile bar chart">' + bars + '</svg>' +
      '<ol class="nc-desktop" aria-label="Net EST, dollars per hour, and net dollars per mile">' + cssRows + '</ol></div>';
  }


  function boardFallback(row) {
    if (row && row.board === 'uShip') return 'https://www.uship.com/find';
    return row && row.board === 'Direct Freight'
      ? 'https://www.directfreight.com'
      : 'https://main.truckstop.com/app/search/loads';
  }

  function openLoadHref(row) {
    var href = ((row && row.link) || '').trim();
    if (/^https?:\/\//i.test(href)) return href;
    return boardFallback(row || {});
  }

  function pickupDateLabel(row) {
    var w = (row && row.pickup_window) || '';
    var dates = w.match(/\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g);
    if (!dates || !dates.length) return 'date not listed';
    if (dates.length > 1 && dates[0] !== dates[dates.length - 1]) {
      return dates[0] + '-' + dates[dates.length - 1];
    }
    return dates[0];
  }

  function loadNumberLabel(row) {
    var n = row && row.load_number && String(row.load_number).trim();
    return n || 'not listed';
  }

  function postedRateLabel(row) {
    var n = row && row.posted_rate;
    if (n == null || !isFinite(Number(n))) return 'not listed';
    return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
  }

  function brokerMailto(row) {
    var email = ((row && row.broker_email) || '').trim();
    if (!email || email.indexOf('@') < 0) return '';
    var loadNo = loadNumberLabel(row);
    var origin = (row.origin || 'Origin');
    var dest = (row.destination || 'Destination');
    var subject = 'Load # ' + loadNo + ' - ' + origin + ' to ' + dest + ' - Sand Lily Pad LLC';
    var body = [
      'Hello,',
      '',
      'I am interested in load # ' + loadNo + ', ' + origin + ' to ' + dest + ', pickup ' + pickupDateLabel(row) + '.',
      '',
      'Carrier: Sand Lily Pad LLC / Black Ram Logistics.',
      '',
      'Equipment: 2026 Ram 3500 dually + 40 ft Big Tex gooseneck flatbed with tarps and straps.',
      '',
      'Please confirm the rate is ' + postedRateLabel(row) + ' and send a rate confirmation.',
      '',
      'Claudio Dias',
      'Sand Lily Pad LLC / Black Ram Logistics'
    ].join('\r\n');
    var addr = encodeURIComponent(email).replace(/%40/g, '@');
    return 'mailto:' + addr + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  function dialAttrs(row, src, kind) {
    var broker = (row && (row.broker || '')) || '';
    var lane = '';
    if (row && (row.origin || row.destination)) lane = (row.origin || '') + ' to ' + (row.destination || '');
    var load = (row && (row.load_number || row.id || '')) || '';
    var miles = Number(row && (row.total_mi || row.miles || row.loaded_mi));
    var rate = Number(row && row.posted_rate);
    var rpm = miles > 0 && isFinite(rate) && rate > 0 ? String(Math.round((rate / miles) * 100) / 100) : '';
    return ' data-dial-kind="' + esc(kind) + '" data-dial-src="' + esc(src) + '" data-dial-broker="' + esc(broker) + '" data-dial-load="' + esc(String(load)) + '" data-dial-lane="' + esc(lane) + '"' + (rpm ? ' data-dial-rpm="' + esc(rpm) + '"' : '');
  }

  function brokerTel(row) {
    var d = String((row && row.broker_phone) || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    if (d.length !== 10) return '';
    return 'tel:+1' + d;
  }

  function coordKey(c) {
    if (!c || c.lat == null || c.lon == null || !isFinite(Number(c.lat)) || !isFinite(Number(c.lon))) return '';
    return Number(c.lat) + ',' + Number(c.lon);
  }

  function mapsDirUrl(origin, waypoints, destination) {
    if (!origin || !destination) return '';
    var url = 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(origin) +
      '&destination=' + encodeURIComponent(destination);
    if (waypoints && waypoints.length) {
      url += '&waypoints=' + encodeURIComponent(waypoints.filter(Boolean).join('|'));
    }
    return url;
  }

  function loadMapsUrl(row) {
    if (!row) return '';
    var home = state.searches || {};
    var origin = coordKey(row.truck_coord) || coordKey(home.origin_coord) || home.origin || 'Home base (Jacksonville)';
    var waypoint = coordKey(row.origin_coord) || row.origin || '';
    var dest = coordKey(row.destination_coord) || row.destination || '';
    if (!waypoint || !dest) return '';
    return mapsDirUrl(origin, [waypoint], dest);
  }

  function comboMapsUrl(combo) {
    if (!combo) return '';
    var home = state.searches || {};
    var origin = coordKey(combo.truck_coord) || coordKey(home.origin_coord) || home.origin || 'Home base (Jacksonville)';
    var stops = [];
    (combo.stop_order || []).forEach(function (stop) {
      var key = coordKey(stop.coord) || stop.place || '';
      if (key) stops.push(key);
    });
    if (!stops.length) return '';
    var dest = stops.pop();
    return mapsDirUrl(origin, stops, dest);
  }

  function routePayload(row) {
    return row && row.route ? row.route : null;
  }

  function hasRouteToDraw(route) {
    if (!route) return false;
    var legs = route.legs || [];
    var points = route.points || [];
    if (legs.some(function (leg) { return leg && leg.path && leg.path.length >= 2; })) return true;
    return points.some(function (pt) { return pt && pt.lat != null && pt.lon != null; });
  }

  function comboLegColors(combo, route) {
    // v58: colors for each drive leg and pin, matching the combo card's A/B/C chips.
    try {
      var stops = comboStopModel(combo);
      var legs = (route && route.legs) || [];
      if (!stops.length || legs.length !== stops.length) return null;
      return {
        leg: stops.map(function (st) { return st.deckBefore.map(legColor); }),
        pin: stops.map(function (st) { return st.leg >= 0 ? legColor(st.leg) : ''; })
      };
    } catch (err) { return null; }
  }

  function routeBlock(route, mapsHref, label, combo) {
    state.routeMapSeq = (state.routeMapSeq || 0) + 1;
    var id = 'rmap-' + state.routeMapSeq;
    state.routePayloads = state.routePayloads || {};
    var canDraw = hasRouteToDraw(route);
    var cc = (canDraw && combo) ? comboLegColors(combo, route) : null;
    if (canDraw) state.routePayloads[id] = cc ? { legs: route.legs, points: route.points, cc: cc } : route;
    var maps = mapsHref
      ? '<a class="open-maps" href="' + esc(mapsHref) + '" target="_blank" rel="noopener noreferrer">Open in Google Maps</a>'
      : '';
    if (!canDraw && !maps) {
      return '<p class="route-missing">Map unavailable for this load.</p>';
    }
    var safeLabel = (window.BRMap ? String(label || 'Route map').split(' to ').map(BRMap.cityLabel).join(' to ') : 'Route map');
    var map = canDraw
      ? '<div class="route-map" id="' + id + '" data-route-id="' + id + '" role="img" aria-label="' + esc(safeLabel) + '"></div>'
      : '<p class="route-missing">Map unavailable for this load.</p>';
    var legend = '';
    if (canDraw) {
      legend = window.BRMap
        ? BRMap.legendHtml({ legs: combo ? (combo.loads || []).map(function (r, i) { return legColor(i); }) : null })
        : '<p class="route-legend"><span class="swatch deadhead"></span> Empty miles <span class="swatch loaded"></span> Loaded</p>';
    }
    return '<div class="route-wrap">' + map + maps + legend + '</div>';
  }

  function destroyRouteMaps() {
    (state.liveMaps || []).forEach(function (map) {
      try { map.remove(); } catch (err) { /* ignore */ }
    });
    state.liveMaps = [];
    if (state.routeObserver) {
      try { state.routeObserver.disconnect(); } catch (err) { /* ignore */ }
      state.routeObserver = null;
    }
    state.routePayloads = {};
  }

  function bindMapGestures(map, el) {
    if (!map || !el) return;
    if (map.scrollWheelZoom) map.scrollWheelZoom.disable();
    var touch = (window.L && (L.Browser.touch || L.Browser.mobile)) || ('ontouchstart' in window);
    if (!touch) return;
    if (map.dragging) map.dragging.disable();
    var hint = el.querySelector('.map-gesture-hint');
    if (!hint) {
      hint = document.createElement('div');
      hint.className = 'map-gesture-hint';
      hint.setAttribute('aria-hidden', 'true');
      hint.textContent = 'Use two fingers to move the map';
      el.appendChild(hint);
    }
    var hideTimer = 0;
    function showHint() {
      hint.classList.add('show');
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(function () { hint.classList.remove('show'); }, 1400);
    }
    el.addEventListener('touchstart', function (ev) {
      var n = ev.touches ? ev.touches.length : 0;
      if (n >= 2) {
        if (map.dragging) map.dragging.enable();
        hint.classList.remove('show');
      } else if (n === 1) {
        if (map.dragging) map.dragging.disable();
        showHint();
      }
    }, { passive: true });
    function stopDragIfOneFinger(ev) {
      var n = ev.touches ? ev.touches.length : 0;
      if (n < 2 && map.dragging) map.dragging.disable();
    }
    el.addEventListener('touchend', stopDragIfOneFinger, { passive: true });
    el.addEventListener('touchcancel', stopDragIfOneFinger, { passive: true });
  }

  function mountRouteMap(el) {
    if (!el || el.getAttribute('data-mounted') || !window.L) return;
    var payload = state.routePayloads && state.routePayloads[el.getAttribute('data-route-id')];
    if (!payload) return;
    el.setAttribute('data-mounted', '1');
    var B = window.BRMap;
    var map = L.map(el, {
      scrollWheelZoom: false,
      dragging: true,
      tap: true,
      attributionControl: false,
      zoomControl: false,
      maxZoom: B ? 11 : 18
    });
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(map);
    bindMapGestures(map, el);
    if (B) {
      B.tiles(map, 11);
      B.addStates(map);
    } else {
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 16,
        attribution: 'Tiles (c) <a href="https://www.esri.com/">Esri</a>'
      }).addTo(map);
    }
    var bounds = [];
    var cc = payload.cc;
    (payload.legs || []).forEach(function (leg, li) {
      if (!leg || !leg.path || leg.path.length < 2) return;
      var isDead = leg.kind === 'deadhead';
      var cols = (!isDead && cc && cc.leg[li] && cc.leg[li].length) ? cc.leg[li] : null;
      var line;
      if (B) {
        line = B.cased(map, leg.path, isDead
          ? { color: B.COL.dead, weight: 5, dash: '9 9' }
          : { color: B.COL.loaded, colors: cols, weight: 6 });
        leg.path.forEach(function (ll) { bounds.push(ll); });
      } else {
        line = L.polyline(leg.path, {
          color: isDead ? '#E8E0C8' : '#C4B5FD', weight: isDead ? 3 : 4, opacity: 0.95, dashArray: isDead ? '7 7' : null
        }).addTo(map);
        line.getLatLngs().forEach(function (ll) { bounds.push(ll); });
      }
    });
    var havePoint = [];
    (payload.points || []).forEach(function (pt, pi) {
      if (!pt || pt.lat == null || pt.lon == null) return;
      // City level only: round to 0.01 degree (about 0.7 mi) and strip street parts of the label.
      var lat = Math.round(pt.lat * 100) / 100;
      var lon = Math.round(pt.lon * 100) / 100;
      bounds.push([lat, lon]);
      var place = B ? B.cityLabel(pt.label || '') : (pt.label || '');
      var isHome = (pt.label || '') === 'Home base (Jacksonville)' || (pt.kind === 'truck' && /jacksonville|home/i.test(pt.label || ''));
      var kind = isHome ? 'home' : (pt.kind === 'pickup' ? 'pickup' : (pt.kind === 'drop' ? 'drop' : 'start'));
      var label = isHome ? 'H' : (kind === 'start' ? 'S' : (pt.n != null ? String(pt.n) : ''));
      var title = isHome ? 'Home base (Jacksonville, FL)' : ((pt.kind === 'pickup' ? 'Pickup | ' : (pt.kind === 'drop' ? 'Drop | ' : 'Start (empty from) | ')) + place);
      var icon;
      if (B) {
        icon = B.pin(kind, label);
      } else {
        icon = L.divIcon({ className: 'route-pin-wrap', html: '<div class="route-pin ' + esc(pt.kind || '') + '">' + esc(label) + '</div>', iconSize: [26, 26], iconAnchor: [13, 13] });
      }
      if (isHome) havePoint.push([lat, lon]);
      var mk = L.marker([lat, lon], { icon: icon, keyboard: false, title: title, zIndexOffset: isHome ? 300 : (kind === 'start' ? 0 : 100) })
        .addTo(map)
        .bindTooltip(title, { direction: 'top', opacity: 0.95 });
      var pc = cc && cc.pin[pi - 1];
      if (pc && mk._icon) mk._icon.firstChild.style.setProperty('--lc', pc);
    });
    if (B && !havePoint.length && bounds.length) {
      // Mark Jacksonville when the route passes near it (or starts there), without stretching the view.
      var near = bounds.some(function (ll) { return Math.abs(ll[0] - B.HOME.lat) < 0.6 && Math.abs(ll[1] - B.HOME.lon) < 0.6; });
      if (near) B.homeMarker(map, false);
    }
    if (bounds.length) {
      map.fitBounds(bounds, { padding: [26, 26], maxZoom: 10 });
    } else {
      map.setView([30.3, -82], 5);
    }
    requestAnimationFrame(function () { map.invalidateSize(); });
    state.liveMaps = state.liveMaps || [];
    state.liveMaps.push(map);
  }

  function observeRouteMaps(root) {
    var scope = root || document;
    if (!window.IntersectionObserver || !window.L) {
      scope.querySelectorAll('.route-map').forEach(mountRouteMap);
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        mountRouteMap(entry.target);
        observer.unobserve(entry.target);
      });
    }, { root: null, rootMargin: '120px 0px', threshold: 0.01 });
    state.routeObserver = observer;
    scope.querySelectorAll('.route-map').forEach(function (el) {
      observer.observe(el);
    });
    scope.querySelectorAll('details.pass-group').forEach(function (details) {
      details.addEventListener('toggle', function () {
        if (!details.open) return;
        details.querySelectorAll('.route-map').forEach(function (el) {
          if (!el.getAttribute('data-mounted')) observer.observe(el);
        });
      });
    });
  }

  function searchActions(row, detailsToggle) {
    var href = openLoadHref(row);
    var html = '<div class="search-actions">' +
      '<a class="search-link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">Open load</a>' +
      '<button type="button" class="call-sheet-btn">Call Sheet</button>';
    var mail = brokerMailto(row);
    var tel = brokerTel(row);
    var hiddenDf = row && row.board === 'Direct Freight' && !row.broker && !row.broker_mc;
    var onUship = row && row.board === 'uShip';
    if (tel) {
      html += '<a class="call-broker" href="' + esc(tel) + '"' + dialAttrs(row, 'boards', 'dial') + '>Call broker</a>';
    }
    if (mail) {
      html += '<a class="email-broker" href="' + esc(mail) + '"' + dialAttrs(row, 'boards', 'email') + '>Email broker</a>';
    }
    if (!tel && !mail) {
      if (hiddenDf) {
        html += '<a class="search-link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">Broker on DF</a>';
      } else if (onUship) {
        html += '<span class="no-email">Quote on uShip</span>';
      } else {
        html += '<span class="no-email">No contact</span>';
      }
    }
    if (row && row.looked_up) {
      html += '<span class="looked-up">Looked up</span>';
    }
    if (detailsToggle) {
      html += '<button type="button" class="details-toggle-btn" aria-expanded="false">Details &amp; map</button>';
    }
    return html + '</div>';
  }

  function comboPackages(data) {
    var list = (data && data.combos) ? data.combos : [];
    var comboN = 0;
    var chainN = 0;
    return list.map(function (combo) {
      var chain = !!(combo.kind && combo.kind !== 'shared');
      if (chain) {
        chainN += 1;
        return { combo: combo, chain: true, n: chainN, label: 'Chain ' + chainN };
      }
      comboN += 1;
      return { combo: combo, chain: false, n: comboN, label: 'Combo ' + comboN };
    });
  }

  function loadKey(row) {
    if (!row) return '';
    var ln = String(row.load_number || '').trim();
    return [row.board || '', row.origin || '', row.destination || '', ln || String(row.posted_rate || ''), String(row.weight_lb || '')].join('|').toLowerCase();
  }

  function alsoInLabels(row, data) {
    var key = loadKey(row);
    if (!key) return [];
    var names = [];
    comboPackages(data).forEach(function (pkg) {
      var loads = pkg.combo.loads || [];
      for (var i = 0; i < loads.length; i++) {
        if (loadKey(loads[i]) === key) {
          names.push(pkg.label);
          break;
        }
      }
    });
    return names;
  }

  function displayVerdict(v) {
    var key = String(v || '').toUpperCase();
    if (key === 'TAKE') return 'Take';
    if (key === 'MAYBE') return 'Maybe';
    if (key === 'PASS') return 'Pass';
    if (key === 'READY') return 'Ready';
    return v || '';
  }

  function typeBadgeHtml(kind, text) {
    return '<span class="type-badge ' + kind + '">' + esc(text) + '</span>';
  }

  function packageTypeBadge(combo) {
    var n = (combo.loads || []).length;
    if (combo.kind && combo.kind !== 'shared') {
      return typeBadgeHtml('chain', 'Chain (leg 1 of ' + n + ')');
    }
    return typeBadgeHtml('combo', 'Combo (' + n + ' load' + (n === 1 ? '' : 's') + ')');
  }

  function renderLegBox(row, i, total) {
    var route = (row.origin || 'Origin') + ' to ' + (row.destination || 'Destination');
    var miles = rowLoadedMiles(row);
    var milesTxt = miles ? plainNum(miles, 0) + ' mi' : 'miles n/a';
    var wt = row.weight_lb != null ? plainNum(row.weight_lb, 0) + ' lb' : 'weight n/a';
    var rate = row.posted_rate != null ? money(row.posted_rate) : 'rate n/a';
    return '<div class="combo-leg-box">' +
      '<div class="combo-leg-kicker">Leg ' + (i + 1) + ' of ' + total + '</div>' +
      '<div class="combo-leg-route">' + esc(route) + '</div>' +
      '<div class="combo-leg-stats">' +
        '<span>' + esc(milesTxt) + '</span>' +
        '<span>' + esc(wt) + '</span>' +
        '<span>' + esc(rate) + '</span>' +
      '</div>' +
      timesRowHtml(row.pickup_window, row.drop_window) +
      notesHtml(row.notes) +
      '</div>';
  }

  function scrollToSearchGroup(name) {
    var id = 'search-list';
    if (name === 'take') id = 'search-group-take';
    else if (name === 'maybe') id = 'search-group-maybe';
    else if (name === 'pass') id = 'search-group-pass';
    var el = document.getElementById(id) || document.getElementById('search-list') ||
      document.querySelector('.combo-card, .search-card');
    if (!el) return;
    var offset = stickyTopOffset();
    var top = el.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  /* v193: each Take/Maybe load against the month's break-even rate, and what it adds toward fixed costs. */
  function econChipHtml(row, verd) {
    var E = window.BlackRamEcon;
    if (!E || !E.loadChips || (verd !== 'take' && verd !== 'maybe')) return '';
    var ld = Number(rowLoadedMiles(row)) || 0, em = Number(rowEmptyMiles(row)) || 0;
    var rate = row.posted_rate != null ? Number(row.posted_rate) : NaN, net = row.net_est != null ? Number(row.net_est) : NaN;
    var rpmL = row.rate_per_mi != null && isFinite(Number(row.rate_per_mi)) ? Number(row.rate_per_mi) : (ld > 0 ? rate / ld : NaN);
    if (!(ld > 0) || !isFinite(rpmL) || !isFinite(net)) return '';
    return E.loadChips({ rpm: rpmL, net: net, totalMi: ld + em });
  }

  // ---------- v237: pickup / drop windows and notes on every load card ----------
  var WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function winSide(txt) {
    var t = String(txt || '').trim();
    var m = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(t);
    var tm = /(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?\s*[Mm]\.?/.exec(t) || /\b(\d{1,2}):(\d{2})\b/.exec(t);
    var out = { date: '', time: '' };
    if (m) {
      var yr = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : scanYear();
      var d = new Date(yr, Number(m[1]) - 1, Number(m[2]));
      out.date = (isNaN(d.getTime()) ? '' : WK[d.getDay()] + ' ') + Number(m[1]) + '/' + Number(m[2]);
    }
    if (tm) {
      var h = Number(tm[1]), mi = tm[2] || '00';
      var ap = tm[3] ? tm[3].toUpperCase() + 'M' : (h >= 12 ? 'PM' : 'AM');
      if (!tm[3]) h = h % 12 || 12;
      out.time = h + (mi === '00' ? '' : ':' + mi) + ' ' + ap;
    }
    return out;
  }
  function fmtWindow(w) {
    var raw = String(w || '').replace(/^\s*(ships|pickup|pick up|pu|deliver(y|s)?|drop(off)?)\s*:?\s*/i, '').trim();
    if (!raw) return null;
    var parts = raw.split(/\s+(?:-|to|\u2013)\s+/);
    var a = winSide(parts[0]), b = parts[1] ? winSide(parts[1]) : { date: '', time: '' };
    if (!a.date && !a.time) return { date: raw.slice(0, 24), time: 'time TBD', tbd: true };
    var date = a.date || b.date;
    var multi = !!(a.date && b.date && b.date !== a.date);
    if (multi) date = a.date + ' - ' + b.date;
    var time = '';
    var midnight = /^12(:00)? AM$/, eod = /^11:59 PM$/;
    if (a.time && b.time) {
      if (midnight.test(a.time) && eod.test(b.time)) time = multi ? 'Any time' : 'All day';
      else if (a.time === b.time && !multi) time = a.time;
      else time = a.time + ' - ' + b.time;
    } else if (a.time) time = a.time;
    else if (b.time) time = 'by ' + b.time;
    return { date: date, time: time || 'time TBD', tbd: !time };
  }
  function timesRowHtml(pu, dr) {
    function cell(lbl, w) {
      var f = fmtWindow(w);
      return '<div class="ld-when"><span class="ld-when-l">' + lbl + '</span>' +
        '<span class="ld-when-d">' + esc(f ? f.date : 'Date not listed') + '</span>' +
        '<span class="ld-when-t' + (!f || f.tbd ? ' tbd' : '') + '">' + esc(f ? f.time : 'time TBD') + '</span></div>';
    }
    return '<div class="ld-times">' + cell('Pickup', pu) + cell('Drop-off', dr) + '</div>';
  }
  // v238: one-line pickup / drop-off for collapsed (PASS) tiles, so times + notes show without a tap.
  function timesMiniHtml(pu, dr) {
    function part(lbl, w) {
      var f = fmtWindow(w);
      return '<span class="ld-mini-p"><b>' + lbl + '</b> ' + esc(f ? f.date : 'Date not listed') +
        ' <span class="ld-when-t' + (!f || f.tbd ? ' tbd' : '') + '">' + esc(f ? f.time : 'time TBD') + '</span></span>';
    }
    return '<div class="ld-mini">' + part('PU', pu) + part('DO', dr) + '</div>';
  }
  // Public app rule: no phone numbers or emails in shown notes.
  function scrubNotes(t) {
    return String(t || '')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email hidden]')
      .replace(/(?:\+?1[\s.-]*)?\(?\b\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b(?:\s*(?:x|ext\.?)\s*\d{1,5})?/gi, '[phone hidden]')
      .replace(/\s+/g, ' ').trim();
  }
  function notesHtml(t) {
    var n = scrubNotes(t);
    if (!n) return '<div class="ld-notes empty"><span class="ld-notes-l">Notes</span> No notes</div>';
    var long = n.length > 110;
    return '<div class="ld-notes' + (long ? ' clamp' : '') + '"' + (long ? ' role="button" tabindex="0" aria-expanded="false"' : '') + '>' +
      '<span class="ld-notes-l">Notes</span> ' + esc(n) + '</div>' +
      (long ? '<button type="button" class="ld-notes-more" aria-label="Show all notes">More</button>' : '');
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var nb = t && t.closest ? (t.closest('.ld-notes-more') || t.closest('.ld-notes.clamp')) : null;
    if (!nb) return;
    var box = nb.classList.contains('ld-notes') ? nb : nb.previousElementSibling;
    if (!box || !box.classList.contains('ld-notes')) return;
    var open = !box.classList.contains('open');
    box.classList.toggle('open', open);
    box.setAttribute('aria-expanded', open ? 'true' : 'false');
    var more = box.nextElementSibling;
    if (more && more.classList.contains('ld-notes-more')) more.textContent = open ? 'Less' : 'More';
    e.stopPropagation();
  });

  function renderSearchCard(row, data) {
    var verd = String(row.verdict || 'PASS').toLowerCase();
    var origin = row.origin || 'Origin';
    var dest = row.destination || 'Destination';
    var key = loadKey(row);
    var saved = isSavedLoad(row);
    var cmp = isComparedLoad(row);
    var isNew = isNewLoad(row);
    var pu = pickupDateLabel(row);
    var postedAge = row.posted_age || row.age || '';
    var bits = [];
    bits.push(row.board || '');
    if (row.equipment) bits.push(row.equipment);
    if (row.pickup_window) bits.push('Pickup ' + row.pickup_window);
    if (row.drop_window) bits.push('Drop ' + row.drop_window);
    var broker = row.broker || (row.board === 'Direct Freight' ? 'Broker not listed on the free list' :
      (row.board === 'uShip' ? 'Shipper on uShip (quote or book on uShip)' : ''));
    if (broker) bits.push(broker);
    if (row.broker_mc) bits.push('MC ' + row.broker_mc);
    if (row.broker_dot) bits.push('DOT ' + row.broker_dot);
    if (row.load_number) bits.push((row.board === 'uShip' ? 'Listing # ' : 'Load # ') + row.load_number);
    if (row.board === 'uShip') {
      var dims = [row.length_ft, row.width_ft, row.height_ft].map(function (v) { return v != null ? plainNum(v, 1) : '?'; });
      if (row.length_ft != null || row.width_ft != null || row.height_ft != null) bits.push('L x W x H ' + dims.join(' x ') + ' ft');
      if (row.item_count != null && Number(row.item_count) > 1) bits.push(plainNum(row.item_count, 0) + ' items');
      if (row.expires) bits.push('Ends ' + row.expires);
      if (row.deadhead_est) bits.push('Empty miles estimated (straight line x 1.2)');
    }
    if (row.notes) bits.push(row.notes);
    var alsoHtml = '';
    var comboChip = inComboChipHtml(row, data);

    var badges = (row.board ? '<span class="board-chip' + (row.board === 'uShip' ? ' uship-chip' : '') + '">' + esc(row.board) + '</span>' : '') +
      ushipPriceChip(row);
    var collapse = verd === 'pass';

    var tools = '<button type="button" class="star-btn" data-save-key="' + esc(key) + '" aria-pressed="' + (saved ? 'true' : 'false') + '" aria-label="' + (saved ? 'Remove from shortlist' : 'Save to shortlist') + '">' + (saved ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 16.9l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 16.9l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>') + '</button>' +
      '<button type="button" class="cmp-btn" data-cmp-key="' + esc(key) + '" aria-pressed="' + (cmp ? 'true' : 'false') + '">' + (cmp ? 'Comparing' : '+ Compare') + '</button>';

    var detailsHtml = '<div class="search-details" hidden>' +
      loadGraphicsHtml(row) +
      routeBlock(routePayload(row), loadMapsUrl(row), (origin + ' to ' + dest + ' route map')) +
      '</div>';

    var reason = verdictReason(row);
    var secondary = (scrubNotes(row.notes) ? notesHtml(row.notes) : '') +
      econChipHtml(row, verd) + whyBoxHtml(row) + routeWxHtml(row);
    var folded = keyMetricsGrid(row) +
      (reason ? '<p class="ld-reason">' + esc(reason) + '</p>' : '') +
      milesStrip(rowLoadedMiles(row) || null, row.origin_dh_mi != null ? row.origin_dh_mi : null,
        { emptyFrom: searchOriginLabel() }) +
      truckHintSlot(row, verd) +
      fitBadgesHtml(row) +
      vetSlotNamed(row) +
      alsoHtml +
      secondary;
    var moreHtml = folded.replace(/<[^>]+>/g, '').trim()
      ? '<details class="ld-more"><summary>Miles, fit, and costs</summary>' + folded + '</details>'
      : '';

    return '<article class="search-card ' + esc(verd) + (isNew ? ' is-new' : '') + (collapse ? ' collapsible is-collapsed' : '') + '" data-load-key="' + esc(key) + '">' +
      (collapse ? collapsedSummaryHtml(origin + ' to ' + dest, row.net_est, rowNetPerDay(row, 1), row, row.verdict) +
        '<div class="cs-extra">' + timesMiniHtml(row.pickup_window, row.drop_window) + notesHtml(row.notes) + '</div>' : '') +
      '<div class="card-top-bar">' +
        '<div class="card-badges">' + badges + '</div>' +
        '<div class="card-tools">' + tools + '</div>' +
      '</div>' +
      (comboChip ? '<div class="in-combo-row">' + comboChip + '</div>' : '') +
      '<div class="verdict-row">' +
        '<div class="lane">' + esc(origin) + ' to ' + esc(dest) + '</div>' +
        '<span class="verdict-pill ' + esc(verd) + '">' + esc(displayVerdict(row.verdict || 'PASS')) + '</span>' +
      '</div>' +
      timesRowHtml(row.pickup_window, row.drop_window) +
      keyMetricsGrid(row, { face: true }) +
      boardWfHtml(row) +
      moreHtml +
      searchActions(row, true) +
      detailsHtml +
      '</article>';
  }


  /* v277: the waterfall on every Boards card (single loads and combos), not only inside Map & math.
     Cost waterfall (public, same numbers as waterfallModel): rate, Totni 13%, fuel, DEF, net EST.
     Bill waterfall (PIN session only, billwf.js): the net poured through the next 30 days of dated bills in due-date order. */
  function boardWfHtml(row) {
    var model = waterfallModel(row), cost = '', bills = '';
    if (!model) return '<div class="bwf bwf-none"><div class="bwf-h"><b>Waterfall</b><span>needs a posted rate and miles</span></div></div>';
    var steps = model.steps, lo = 0, hi = 1, run = 0, H = 54;
    var pts = steps.map(function (st) {
      var from, to;
      if (st.kind === 'start') { from = 0; to = st.amt; run = st.amt; }
      else if (st.kind === 'end') { from = 0; to = st.amt; run = st.amt; }
      else { from = run; to = roundMoney(run + st.amt); run = to; }
      lo = Math.min(lo, from, to); hi = Math.max(hi, from, to);
      return { st: st, from: from, to: to };
    });
    var span = (hi - lo) || 1;
    cost = '<div class="bwm" role="img" aria-label="' + esc('Cost waterfall: ' + steps.map(function (x) { return x.label + ' ' + money0(x.amt); }).join(', ')) + '">' + pts.map(function (q) {
      var a = Math.min(q.from, q.to), b = Math.max(q.from, q.to);
      var bot = (a - lo) / span * H, hh = Math.max((b - a) / span * H, 2);
      var cls = q.st.kind === 'start' ? 'bwm-r' : q.st.kind === 'end' ? (q.st.amt < 0 ? 'bwm-nn' : 'bwm-n') : 'bwm-d';
      var lab = q.st.key === 'empty' ? 'Empty' : q.st.label.replace(/ 13%$/, '');
      return '<div class="bwm-c"><div class="bwm-a" style="height:' + (H + 14) + 'px"><i class="bwm-b ' + cls + '" style="bottom:' + bot.toFixed(1) + 'px;height:' + hh.toFixed(1) + 'px"></i>' +
        '<span class="bwm-v" style="bottom:' + (bot + hh + 1).toFixed(1) + 'px">' + esc(q.st.kind === 'drop' ? '-' + money0(-q.st.amt) : money0(q.st.amt)) + '</span></div><small>' + esc(lab) + '</small></div>';
    }).join('') + '</div>';
    var BW = window.BlackRamBillWaterfall;
    if (BW && BW.pourHtml) { try { bills = BW.pourHtml(model.net); } catch (errBw) { bills = ''; } }
    var items = steps.map(function (st) {
      var amt = st.kind === 'drop' ? ('-' + money2(-st.amt)) : money2(st.amt);
      return '<div class="bwf-item"><span>' + esc(st.label) + (st.sub ? '<small>' + esc(st.sub) + '</small>' : '') + '</span><b>' + esc(amt) + '</b></div>';
    }).join('');
    var key = row.loads && row.loads.length
      ? ('combo|' + row.loads.map(function (leg) { return loadKey(leg); }).join('+'))
      : loadKey(row);
    var opened = !!(key && state.bwfOpen && state.bwfOpen[key]);
    return '<div class="bwf-fold' + (opened ? ' is-open' : '') + '"' + (key ? ' data-bwf-key="' + esc(key) + '"' : '') + '>' +
      '<div class="bwf" role="button" tabindex="0" data-bwf-toggle aria-expanded="' + (opened ? 'true' : 'false') + '"><div class="bwf-h"><b>Waterfall</b><span>rate to net' + (model.fallback ? ' (fallback fuel)' : '') + '</span></div>' + cost + bills +
      '<span class="bwf-tap">Tap for itemized costs</span></div>' +
      '<div class="bwf-items" role="list"' + (opened ? '' : ' hidden') + '>' + items + '</div></div>';
  }

  // ---- v49 combo cards: one connected trip (timeline, leg colors, header line) ----
  var LEG_COLORS = ['#38BDF8', '#F472B6', '#2DD4BF'];
  function legLetter(i) { return String.fromCharCode(65 + (i % 26)); }
  function legColor(i) { return LEG_COLORS[i % LEG_COLORS.length]; }

  function fmtDriveTime(h) {
    if (h == null || !isFinite(h) || h <= 0) return '';
    var m = Math.round(h * 60);
    var hh = Math.floor(m / 60);
    var mm = m % 60;
    if (hh === 0) return mm + 'm';
    return hh + 'h ' + (mm < 10 ? '0' : '') + mm + 'm';
  }

  function fmtWhen(d) {
    if (!d || isNaN(d.getTime())) return '';
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var h = d.getHours();
    var ap = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    var mi = d.getMinutes();
    return days[d.getDay()] + ' ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + h12 + ':' + (mi < 10 ? '0' : '') + mi + ' ' + ap;
  }

  function fmtWaitHrs(h) {
    if (h < 24) return Math.round(h) + ' h';
    var d = Math.round(h / 24);
    return d + ' day' + (d === 1 ? '' : 's');
  }

  function comboStopModel(combo) {
    var loads = combo.loads || [];
    var order = combo.stop_order || [];
    var usedP = {};
    var usedD = {};
    var pN = 0;
    var dN = 0;
    var stops = order.map(function (st, idx) {
      var isDrop = String(st.action) === 'drop';
      var leg = -1;
      for (var i = 0; i < loads.length; i++) {
        var lane = (loads[i].origin || '') + ' -> ' + (loads[i].destination || '');
        var used = isDrop ? usedD : usedP;
        if (!used[i] && lane === (st.lane || '')) { leg = i; used[i] = true; break; }
      }
      if (leg < 0) {
        for (var j = 0; j < loads.length; j++) {
          var u2 = isDrop ? usedD : usedP;
          if (!u2[j] && (isDrop ? loads[j].destination === st.place : loads[j].origin === st.place)) { leg = j; u2[j] = true; break; }
        }
      }
      if (isDrop) dN += 1; else pN += 1;
      return {
        n: idx + 1,
        drop: isDrop,
        place: st.place || '',
        window: st.window || '',
        leg: leg,
        tag: (isDrop ? 'D' : 'P') + (isDrop ? dN : pN),
        mi: (st.miles_from_prev != null && isFinite(Number(st.miles_from_prev))) ? Number(st.miles_from_prev) : null,
        approx: false
      };
    });
    // The first drive follows the truck location, so prefer the live deadhead on that load.
    if (stops.length && stops[0].leg >= 0 && loads[stops[0].leg] && loads[stops[0].leg].origin_dh_mi != null &&
        isFinite(Number(loads[stops[0].leg].origin_dh_mi))) {
      stops[0].mi = Number(loads[stops[0].leg].origin_dh_mi);
      stops[0].approx = false;
    }
    // Fill missing miles (older feeds): spread what is left over the unknown segments.
    var known = 0;
    var unknown = 0;
    stops.forEach(function (s) { if (s.mi == null) unknown += 1; else known += s.mi; });
    if (unknown) {
      var tot = combo.total_mi != null ? Number(combo.total_mi) : (Number(combo.loaded_mi || 0) + Number(combo.deadhead_mi || 0));
      var each = Math.max(0, (tot - known) / unknown);
      stops.forEach(function (s, i) {
        if (s.mi == null) { s.mi = i === 0 && loads[0] && loads[0].origin_dh_mi != null ? Number(loads[0].origin_dh_mi) : each; s.approx = true; }
      });
    }
    // Deck tracking: a segment is loaded when something is on the deck at its start.
    var deck = [];
    stops.forEach(function (s) {
      s.deckBefore = deck.slice();
      s.loaded = deck.length > 0;
      s.hrs = (s.mi || 0) / PER_HOUR_MPH;
      if (s.leg >= 0) {
        if (s.drop) deck = deck.filter(function (x) { return x !== s.leg; });
        else if (deck.indexOf(s.leg) < 0) deck.push(s.leg);
      }
    });
    return stops;
  }

  // Waits inside the trip: walk the stops at 50 mph (10 h rest per 11 h driven, 1 h per stop).
  // The start is slid later (never past a pickup window's close) so we are not early at a drop;
  // idle time before the first pickup is not trip time and is not drawn. Waits of 6 h or more
  // after that first pickup show as a dashed segment.
  function comboWaits(stops, year) {
    var wins = stops.map(function (s) { return s.window ? parseWindow(s.window, year) : null; });
    var now = Date.now();
    var HR = 3600000;
    function run(t0) {
      var t = t0;
      var out = [];
      stops.forEach(function (s, i) {
        var hrs = s.hrs || 0;
        var rest = hrs > 11 ? Math.floor((hrs - 0.001) / 11) * 10 : 0;
        var arrive = t + (hrs + rest) * HR;
        var ws = wins[i] && wins[i][0] ? wins[i][0].getTime() : null;
        var we = wins[i] && wins[i][1] ? wins[i][1].getTime() : null;
        var wait = 0;
        if (ws != null && arrive < ws) { wait = ws - arrive; arrive = ws; }
        out.push({ wait: wait / HR, ws: ws, we: we, arrive: arrive, drop: s.drop });
        t = arrive + HR;
      });
      return out;
    }
    var shift = 0;
    var res = run(now);
    for (var it = 0; it < 8; it++) {
      var worst = 0;
      res.forEach(function (r, i) { if (i > 0 && r.wait > worst) worst = r.wait; });
      if (worst <= 1) break;
      var slack = Infinity;
      res.forEach(function (r) {
        if (!r.drop && r.we != null) slack = Math.min(slack, (r.we - r.arrive) / HR);
      });
      var step = Math.min(worst, Math.max(0, slack));
      if (step <= 0.25) break;
      shift += step;
      res = run(now + shift * HR);
    }
    return res.map(function (r, i) { return { wait: i === 0 ? 0 : r.wait, ws: r.ws }; });
  }

  function comboTimelineHtml(combo) {
    var stops = comboStopModel(combo);
    if (!stops.length) return '';
    var scanDt = parseScanStamp(String((state.searches && (state.searches.scanned_at || state.searches.as_of)) || ''));
    var year = scanDt ? scanDt.getFullYear() : new Date().getFullYear();
    var waits = comboWaits(stops, year);
    var startName = searchOriginLabel();
    var html = '<ol class="cc-tl" aria-label="Trip timeline">';
    html += '<li class="cc-stop cc-first"><span class="cc-dot cc-start">S</span>' +
      '<div class="cc-stop-main"><div class="cc-place">' + esc(startName) + '</div>' +
      '<div class="cc-stop-sub"><span class="cc-act">START</span></div></div></li>';
    stops.forEach(function (s, i) {
      var w = waits[i];
      var lc = s.deckBefore.map(legColor);
      var segStyle = '';
      if (s.loaded) {
        var stopsPct = lc.map(function (c, k) {
          return c + ' ' + (100 * k / lc.length) + '%, ' + c + ' ' + (100 * (k + 1) / lc.length) + '%';
        }).join(', ');
        segStyle = ' style="--seg:linear-gradient(to right, ' + stopsPct + ')"';
      }
      if (s.mi > 0.05) {
        var onDeck = s.deckBefore.map(legLetter).join('+');
        html += '<li class="cc-seg ' + (s.loaded ? 'loaded' : 'empty') + '"' + segStyle + '><span class="cc-seg-label">' +
          '<b>' + (s.loaded ? 'Loaded' : 'Empty') + '</b> ' + (s.approx ? '~' : '') + esc(plainNum(s.mi, 0)) + ' mi, ' + esc(fmtDriveTime(s.hrs)) +
          (s.loaded && onDeck ? ' <i>(' + esc(onDeck) + ' on deck)</i>' : '') + '</span></li>';
      } else {
        html += '<li class="cc-seg same ' + (s.loaded ? 'loaded' : 'empty') + '"' + segStyle + '><span class="cc-seg-label"><i>same stop</i></span></li>';
      }
      if (w.wait >= 6) {
        html += '<li class="cc-seg wait"><span class="cc-seg-label"><b>Wait ~' + esc(fmtWaitHrs(w.wait)) + '</b> ' +
          (s.drop ? 'drop' : 'pickup') + ' opens ' + esc(fmtWhen(new Date(w.ws))) + '</span></li>';
      }
      var col = s.leg >= 0 ? legColor(s.leg) : '#c4b5fd';
      var last = i === stops.length - 1;
      html += '<li class="cc-stop' + (last ? ' cc-last' : '') + '" style="--lc:' + col + '">' +
        '<span class="cc-dot ' + (s.drop ? 'drop' : 'pickup') + '">' + s.n + '</span>' +
        '<div class="cc-stop-main"><div class="cc-place">' + esc(s.place) + '</div>' +
        '<div class="cc-stop-sub"><span class="cc-act">' + esc(s.tag) + ' ' + (s.drop ? 'DROP' : 'PICKUP') + '</span>' +
        (s.leg >= 0 ? '<span class="cc-legchip">Leg ' + legLetter(s.leg) + '</span>' : '') +
        (s.window ? '<span class="cc-win">' + esc(s.window) + '</span>' : '') +
        '</div></div></li>';
    });
    html += '</ol>';
    html += '<p class="cc-key"><span class="k-solid"></span>pickup <span class="k-ring"></span>drop ' +
      '<span class="k-line empty"></span>empty <span class="k-line loaded"></span>loaded <span class="k-line wait"></span>wait</p>';
    return html;
  }

  function comboLegRowsHtml(combo) {
    var loads = combo.loads || [];
    return '<div class="cc-legs">' + loads.map(function (row, i) {
      var wt = row.weight_lb != null ? plainNum(row.weight_lb, 0) + ' lb' : 'weight n/a';
      var meta = [];
      meta.push(row.broker || (row.board === 'Direct Freight' ? 'Broker on DF' : (row.board === 'uShip' ? 'Shipper on uShip' : 'Broker n/a')));
      meta.push(wt);
      if (row.length_ft != null) meta.push(plainNum(row.length_ft, 0) + ' ft');
      var mi = rowLoadedMiles(row);
      if (mi) meta.push(plainNum(mi, 0) + ' mi');
      if (row.board) meta.push(row.board);
      var tel = brokerTel(row);
      var mail = brokerMailto(row);
      var acts = '<button type="button" class="call-sheet-btn cc-mini">Call Sheet</button>' +
        (tel ? '<a class="cc-mini cc-call" href="' + esc(tel) + '"' + dialAttrs(row, 'combo', 'dial') + '>Call</a>' : '') +
        (mail ? '<a class="cc-mini cc-call" href="' + esc(mail) + '"' + dialAttrs(row, 'combo', 'email') + '>Email</a>' : '');
      return '<div class="cc-leg" style="--lc:' + legColor(i) + '">' +
        '<span class="cc-legbadge">' + legLetter(i) + '</span>' +
        '<div class="cc-leg-body">' +
          '<div class="cc-leg-route">' + esc((row.origin || 'Origin') + ' to ' + (row.destination || 'Destination')) + '</div>' +
          '<div class="cc-leg-meta">' + esc(meta.join(' | ')) + '</div>' +
          timesRowHtml(row.pickup_window, row.drop_window) +
          notesHtml(row.notes) +
          vetSlot(row) +
        '</div>' +
        '<span class="cc-rate">' + (row.posted_rate != null ? esc(money(row.posted_rate)) : 'n/a') + '</span>' +
        '<div class="cc-leg-actions">' + acts + '</div>' +
        '</div>';
    }).join('') + '</div>';
  }

  function comboHeaderLine(combo, nLegs) {
    var rateSum = 0;
    var rateOk = nLegs > 0;
    (combo.loads || []).forEach(function (row) {
      if (row.posted_rate == null || !isFinite(Number(row.posted_rate))) rateOk = false;
      else rateSum += Number(row.posted_rate);
    });
    var rate = rateOk ? rateSum : (combo.posted_rate != null ? Number(combo.posted_rate) : null);
    var days = rowDays(combo, nLegs);
    var npd = rowNetPerDay(combo, nLegs);
    var verd = String(combo.verdict || 'MAYBE').toLowerCase();
    function cell(label, val, cls) {
      return '<div class="cc-cell' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><b>' + val + '</b></div>';
    }
    var face = '<div class="cc-summary" role="group" aria-label="Combo summary">' +
      cell('Net EST', combo.net_est != null ? esc(searchMoney(combo.net_est)) : 'n/a', 'net') +
      '<div class="cc-cell cc-verd"><span>Verdict</span><span class="verdict-pill ' + esc(verd) + '">' + esc(displayVerdict(combo.verdict || 'MAYBE')) + '</span></div>' +
      '</div>';
    var rest = '<div class="cc-summary">' +
      cell('Rate', rate != null ? esc(money(rate)) : 'n/a') +
      cell('Days', days != null ? esc(formatDays(days)) : 'n/a') +
      cell('$/day', npd != null ? esc(searchMoney(npd)) : 'n/a', npd != null && npd < MIN_NET_PER_DAY ? 'low' : '') +
      '</div>';
    return { face: face, rest: rest };
  }

  function renderComboCard(combo, pkg) {
    var verd = String(combo.verdict || 'MAYBE').toLowerCase();
    var comboLoads = combo.loads || [];
    var nLegs = comboLoads.length;
    var label = (pkg && pkg.label) ? pkg.label : 'Combo';
    var cid = pkg ? ((pkg.chain ? 'chain-' : 'combo-') + pkg.n) : '';
    var kind = combo.kind === 'shared' ? 'Shared deck' : 'Sequential chain';
    var len = combo.combined_length_ft != null ? plainNum(combo.combined_length_ft, 1) + ' ft' : 'n/a';
    if (combo.length_unknown) len += ' (some not listed)';
    var fitRow = '<div class="fit-row">' +
      weightFitBadge(combo.combined_weight_lb) +
      '<span class="fit-badge neutral">' + esc(len) + '</span>' +
      avgHintBadge(combo, nLegs) +
      wxChipHtml(combo) +
      '</div>';
    var detailsHtml = '<div class="search-details" hidden>' +
      netBlock(combo.net_est, perHourValue(combo, nLegs), netPerMileValue(combo), '', combo, nLegs) +
      milesStrip(combo.loaded_mi, combo.deadhead_mi, { emptyFrom: searchOriginLabel() + ', all legs' }) +
      loadGraphicsHtml(combo, { nLoads: nLegs, combo: true, timing: combo.timing_note }) +
      routeBlock(routePayload(combo), comboMapsUrl(combo), kind + ' route map', combo) +
      ((combo.flags && combo.flags.length) ? '<p class="search-flags">' + esc(combo.flags.join(' ')) + '</p>' : '') +
      '</div>';
    var cCollapse = verd === 'pass';
    var cTitle = label + ': ' + comboLoads.map(function (r) { return whyShortLane(r); }).join(' + ');
    var head = comboHeaderLine(combo, nLegs);
    var trip = head.rest + fitRow + comboTimelineHtml(combo) + comboLegRowsHtml(combo) + whyBoxHtml(combo, { combo: true }) + routeWxHtml(combo);
    var tripHtml = trip.replace(/<[^>]+>/g, '').trim()
      ? '<details class="ld-more"><summary>Miles, fit, and costs</summary>' + trip + '</details>'
      : '';
    return '<article class="combo-card cc ' + esc(verd) + (cCollapse ? ' collapsible is-collapsed' : '') + '"' + (cid ? ' id="' + esc(cid) + '"' : '') + '>' +
      (cCollapse ? collapsedSummaryHtml(cTitle, combo.net_est, rowNetPerDay(combo, nLegs), combo, combo.verdict, true) +
        comboCollapsedExtraHtml(combo) : '') +
      '<div class="cc-rail" aria-hidden="true" style="background:linear-gradient(to bottom, ' +
        comboLoads.map(function (r, i) { return legColor(i) + ' ' + (100 * i / nLegs) + '%, ' + legColor(i) + ' ' + (100 * (i + 1) / nLegs) + '%'; }).join(', ') + ')"></div>' +
      '<div class="cc-head">' +
        '<span class="combo-name cc-badge">' + esc(label) + '</span>' +
        '<span class="cc-kind">' + esc(kind) + ' / ' + nLegs + ' loads</span>' +
      '</div>' +
      head.face +
      boardWfHtml(combo) +
      tripHtml +
      '<div class="search-actions"><button type="button" class="call-sheet-btn">Call Sheet</button><button type="button" class="details-toggle-btn" aria-expanded="false">Map &amp; math</button></div>' +
      detailsHtml +
      '</article>';
  }

  function jumpToCombo(id) {
    var el = document.getElementById(id);
    if (!el) {
      state.searchFilter = 'all';
      state.hidePass = false;
      state.maxDeadhead = 0;
      renderSearches();
      el = document.getElementById(id);
    }
    if (!el) return;
    var offset = stickyTopOffset();
    var top = el.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    el.classList.remove('is-collapsed');
    var sum = el.querySelector(':scope > .card-summary');
    if (sum) sum.setAttribute('aria-expanded', 'true');
    el.classList.remove('cc-flash');
    void el.offsetWidth;
    el.classList.add('cc-flash');
    window.setTimeout(function () { el.classList.remove('cc-flash'); }, 2200);
  }

  function inComboChipHtml(row, data) {
    var key = loadKey(row);
    if (!key) return '';
    var combos = [];
    var chains = [];
    comboPackages(data).forEach(function (pkg) {
      var legs = pkg.combo.loads || [];
      for (var i = 0; i < legs.length; i++) {
        if (loadKey(legs[i]) === key) { (pkg.chain ? chains : combos).push(pkg); break; }
      }
    });
    function chip(word, list, prefix) {
      if (!list.length) return '';
      return '<span class="in-combo"><span class="in-combo-word">In ' + word + '</span> ' + list.map(function (pkg, i) {
        return '<span class="icj"><button type="button" class="in-combo-jump" data-jump="' + prefix + pkg.n + '" aria-label="Jump to ' + esc(pkg.label) + '">' + pkg.n + '</button>' + (i < list.length - 1 ? ',' : '') + '</span>';
      }).join(' ') + '</span>';
    }
    return chip('Combo', combos, 'combo-') + chip('Chain', chains, 'chain-');
  }

  function bindComboJumps() {
    if (state.comboJumpBound) return;
    state.comboJumpBound = true;
    document.addEventListener('click', function (event) {
      var btn = event.target.closest && event.target.closest('.in-combo-jump');
      if (!btn) return;
      event.preventDefault();
      jumpToCombo(btn.getAttribute('data-jump'));
    });
    document.addEventListener('click', function (event) {
      var nf = event.target.closest && event.target.closest('.nf-jump');
      if (!nf) return;
      event.preventDefault();
      var key = nf.getAttribute('data-nf');
      var el = key && document.querySelector('.search-card[data-load-key="' + key.replace(/"/g, '') + '"]');
      if (!el) return;
      el.classList.remove('is-collapsed');
      var sum = el.querySelector(':scope > .card-summary');
      if (sum) sum.setAttribute('aria-expanded', 'true');
      var offset = stickyTopOffset();
      var top = el.getBoundingClientRect().top + window.pageYOffset - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    });
  }

  function renderCombos(data) {
    if (state.searchFilter === 'saved') return '';
    var packages = comboPackages(data);
    var cap = Number(state.maxDeadhead) || 0;
    if (cap > 0) {
      packages = packages.filter(function (pkg) {
        var combo = pkg.combo;
        var first = (combo.loads || [])[0];
        var dh = first ? rowEmptyMiles(first) : combo.deadhead_mi;
        return dh == null || dh <= cap;
      });
    }
    if (state.hidePass) {
      packages = packages.filter(function (pkg) {
        return String(pkg.combo.verdict || '').toUpperCase() !== 'PASS';
      });
    }
    var f = state.searchFilter || 'all';
    if (f === 'take' || f === 'maybe' || f === 'pass') {
      packages = packages.filter(function (pkg) {
        return String(pkg.combo.verdict || '').toLowerCase() === f;
      });
    } else if (f === 'truckstop' || f === 'df' || f === 'uship') {
      packages = [];
    }
    var body;
    if (!packages.length) {
      if (f === 'all') {
        body = '<p class="fine">No 2- or 3-load combos in this scan cleared the $1,000 net bar with a feasible route.</p>';
      } else {
        body = '';
      }
    } else {
      body = packages.map(function (pkg) { return renderComboCard(pkg.combo, pkg); }).join('');
    }
    if (!body) return '';
    return '<div class="combos">' +
      '<h3>Combos</h3>' +
      body + '</div>';
  }

  function renderSearchGroups(rows, data) {
    if (state.searchSort && state.searchSort !== 'default') {
      if (!rows.length) return emptyStateHtml('No loads match these filters.', 'Try All, or turn off Hide PASS and Fits only.');
      return '<section class="search-group" id="search-group-sorted">' +
        '<h3 class="search-group-head">' + esc(rows.length + ' loads sorted') + '</h3>' +
        rows.map(function (row) { return renderSearchCard(row, data); }).join('') +
        '</section>';
    }
    var groups = { TAKE: [], MAYBE: [], PASS: [] };
    rows.forEach(function (row) {
      var key = String(row.verdict || 'PASS').toUpperCase();
      if (!groups[key]) groups[key] = [];
      groups[key].push(row);
    });
    var labels = { TAKE: 'Take', MAYBE: 'Maybe', PASS: 'Pass' };
    var html = '';
    var filter = state.searchFilter || 'all';
    ['TAKE', 'MAYBE', 'PASS'].forEach(function (key) {
      var list = groups[key] || [];
      if (!list.length) return;
      var cards = list.map(function (row) { return renderSearchCard(row, data); }).join('');
      var title = labels[key] + ' (' + list.length + ')';
      var gid = 'search-group-' + key.toLowerCase();
      if (key === 'PASS' && filter !== 'pass' && filter !== 'saved') {
        var passOpen = state.passGroupOpen !== false;
        html += '<details class="search-group pass-group" id="' + gid + '"' + (passOpen ? ' open' : '') + '>' +
          '<summary class="search-group-head pass">' + esc(title) + '</summary>' +
          cards + '</details>';
      } else {
        html += '<section class="search-group" id="' + gid + '">' +
          '<h3 class="search-group-head ' + key.toLowerCase() + '">' + esc(title) + '</h3>' +
          cards + '</section>';
      }
    });
    if (!html && (state.searchFilter || 'all') === 'combos') return '';
    if (html) return html;
    var flt = state.searchFilter || 'all';
    if (flt === 'saved') return emptyStateHtml('No saved loads yet.', 'Tap Save on a load card to keep it here.');
    if (flt === 'take') return emptyStateHtml('No TAKE loads in this scan.', 'Check Maybe, or pull fresh loads from the truck.');
    if (flt === 'maybe') return emptyStateHtml('No Maybe loads in this scan.', 'Check Take, or pull fresh loads from the truck.');
    return emptyStateHtml('No loads in this filter.', 'Try All, or turn off Hide PASS and Fits only.');
  }

  function searchToolbar() {
    var spinHidden = state.searchRefreshing ? '' : ' hidden';
    var connected = !!getRelayPin();
    return '<div id="search-pull" class="pull">Pull to refresh</div>' +
      '<div class="search-toolbar">' +
        '<p class="search-updated" id="search-updated" hidden>' +
          '<span id="search-spinner" class="search-spinner"' + spinHidden + ' aria-hidden="true"></span>' +
          '<span id="search-updated-text">' + esc(searchUpdatedText()) + '</span>' +
        '</p>' +
        '<div class="search-toolbar-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm relay-gear-btn' + (connected ? ' connected' : '') + '" id="relay-gear-btn" aria-expanded="' + (state.relayConnectOpen ? 'true' : 'false') + '" aria-controls="relay-connect-panel">' +
            (connected ? 'Connected' : 'Connect') +
          '</button>' +

        '</div>' +
      '</div>' +
      renderConnectPanel() +
      toolFold('pull', 'Pull fresh loads', getRelayPin() ? '' : 'PIN needed',
        !state.freshPullAutoRun && (state.freshPullBusy || !!state.freshPullStatus), renderFreshPull()) +
      toolFold('truck', 'Truck location', '', false, renderTruckAt()) +
      toolFold('map', 'Map', '', false, '<div id="truck-at-map" class="truck-at-map br-boards-map"></div>' +
        '<p class="bm-legend" id="bm-legend"></p>');
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('#search-refresh-btn') : null;
    if (!b) return;
    if (state.freshPullBusy || liveActive(state.pullLive) || state.searchRefreshing || state.searchInflight) { cancelLoadPull(); return; }
    if (pullsPaused()) { refusePausedPull(); return; }
    if (!getRelayPin()) {
      refreshSearches();
      fetchPullLive();
      state.relayConnectOpen = true;
      state.relayConnectMsg = 'Enter your app PIN to pull fresh loads.';
      state.relayConnectErr = true;
      renderSearches();
      return;
    }
    openPullConfirm({ kind: 'form', mode: 'refresh' });
  });
  function bindSearchRefresh() {
    bindConnectPanel();
    bindTruckAt();
    bindFreshPull();
    var wxSw = $('wx-switch');
    if (wxSw) wxSw.addEventListener('click', function () {
      state.weatherOn = !weatherOn();
      saveWeatherSwitch();
      if (state.searches) refreshDeadheads(); else renderSearches();
    });
  }

  function findRowByKey(key, data) {
    var loads = (data && data.loads) || [];
    for (var i = 0; i < loads.length; i++) {
      if (loadKey(loads[i]) === key) return loads[i];
    }
    return null;
  }

  function updateCompareBar() {
    var bar = $('compare-bar');
    if (!bar) return;
    var data = viewSearches();
    var keys = compareKeyList().filter(function (k) { return !data || !!findRowByKey(k, data); });
    if (!keys.length || state.tab !== 'searches') {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    var title = $('compare-bar-title');
    var sub = $('compare-bar-sub');
    var openBtn = $('compare-open-btn');
    if (title) title.textContent = 'Compare (' + keys.length + '/3)';
    if (sub && data) {
      var names = keys.map(function (k) {
        var r = findRowByKey(k, data);
        return r ? ((r.origin || '').split(',')[0] + ' to ' + (r.destination || '').split(',')[0]) : '';
      }).filter(Boolean);
      sub.textContent = names.join(' | ');
    }
    if (openBtn) openBtn.disabled = keys.length < 2;
  }

  function closeCompareSheet() {
    var sheet = $('compare-sheet');
    if (!sheet) return;
    sheet.classList.remove('open');
    sheet.setAttribute('hidden', '');
    document.documentElement.classList.remove('sheet-open');
  }

  function openCompareSheet() {
    var sheet = $('compare-sheet');
    var body = $('compare-sheet-body');
    var data = viewSearches();
    if (!sheet || !body || !data) return;
    var rows = compareKeyList().map(function (k) { return findRowByKey(k, data); }).filter(Boolean);
    if (rows.length < 2) return;

    function maxIdx(vals, lowerBetter) {
      var best = -1, bestVal = null;
      vals.forEach(function (v, i) {
        if (v == null || !isFinite(Number(v))) return;
        var n = Number(v);
        if (bestVal == null || (lowerBetter ? n < bestVal : n > bestVal)) {
          bestVal = n;
          best = i;
        }
      });
      return best;
    }

    var netBest = maxIdx(rows.map(function (r) { return r.net_est; }), false);
    var npdBest = maxIdx(rows.map(function (r) { return rowNetPerDay(r, 1); }), false);
    var hrBest = maxIdx(rows.map(function (r) { return perHourValue(r, 1); }), false);
    var nmiBest = maxIdx(rows.map(function (r) { return netPerMileValue(r); }), false);
    var dhBest = maxIdx(rows.map(function (r) { return rowEmptyMiles(r); }), true);

    function tr(label, cells, bestI) {
      return '<tr><th>' + esc(label) + '</th>' + cells.map(function (c, i) {
        return '<td' + (bestI === i ? ' class="cmp-best"' : '') + '>' + c + '</td>';
      }).join('') + '</tr>';
    }

    var heads = '<tr><th>Load</th>' + rows.map(function (r) {
      return '<td class="compare-col-head">' + esc((r.origin || '').split(',')[0] + ' to ' + (r.destination || '').split(',')[0]) +
        '<br><span class="verdict-pill ' + esc(String(r.verdict || 'PASS').toLowerCase()) + '">' + esc(displayVerdict(r.verdict || 'PASS')) + '</span></td>';
    }).join('') + '</tr>';

    var table = '<div class="compare-table-wrap"><table class="compare-table"><tbody>' +
      heads +
      tr('Net EST', rows.map(function (r) { return esc(searchMoney(r.net_est)); }), netBest) +
      tr('Net / day', rows.map(function (r) { return esc(searchMoney(rowNetPerDay(r, 1))) + '/d'; }), npdBest) +
      tr('$/hr EST', rows.map(function (r) { return esc(searchMoney(perHourValue(r, 1))) + '/hr'; }), hrBest) +
      tr('Net $/mi', rows.map(function (r) { return esc(rateMoney(netPerMileValue(r), 2)) + '/mi'; }), nmiBest) +
      tr('Gross $/mi', rows.map(function (r) { return esc(rateMoney(grossPerMileValue(r), 2)) + '/mi'; }), -1) +
      tr('Loaded mi', rows.map(function (r) { return esc(plainNum(rowLoadedMiles(r), 0)) + ' mi'; }), -1) +
      tr('Deadhead', rows.map(function (r) { return esc(plainNum(rowEmptyMiles(r), 0)) + ' mi'; }), dhBest) +
      tr('Days', rows.map(function (r) { return esc(formatDays(rowDays(r, 1))) + ' d'; }), -1) +
      tr('Weight', rows.map(function (r) { return r.weight_lb != null ? esc(plainNum(r.weight_lb, 0)) + ' lb' : 'n/a'; }), -1) +
      tr('Pickup', rows.map(function (r) { return esc(pickupDateLabel(r)); }), -1) +
      tr('Board', rows.map(function (r) { return esc(r.board || ''); }), -1) +
      tr('Carrier MC', rows.map(function (r) { return vetSlot(r); }), -1) +
      tr('Actions', rows.map(function (r) {
        var mail = brokerMailto(r);
        var tel = brokerTel(r);
        return '<div class="compare-mini-actions">' +
          '<a href="' + esc(openLoadHref(r)) + '" target="_blank" rel="noopener noreferrer">Open</a>' +
          (tel ? '<a href="' + esc(tel) + '"' + dialAttrs(r, 'compare', 'dial') + '>Call</a>' : '') +
          (mail ? '<a href="' + esc(mail) + '"' + dialAttrs(r, 'compare', 'email') + '>Email</a>' : '') +
          '</div>';
      }), -1) +
      '</tbody></table></div>';

    body.innerHTML = table;
    sheet.removeAttribute('hidden');
    sheet.classList.add('open');
    document.documentElement.classList.add('sheet-open');
  }

  function bindCompareSheet() {
    var close = $('compare-sheet-close');
    var openBtn = $('compare-open-btn');
    var clearBtn = $('compare-clear-btn');
    if (close) close.addEventListener('click', closeCompareSheet);
    if (openBtn) openBtn.addEventListener('click', openCompareSheet);
    if (clearBtn) clearBtn.addEventListener('click', function () {
      state.compareKeys = [];
      saveCompareKeys();
      if (state.tab === 'searches') renderSearches();
      else updateCompareBar();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('compare-sheet') && $('compare-sheet').classList.contains('open')) {
        closeCompareSheet();
      }
    });
  }

  function weatherSwitchHtml() {
    var on = weatherOn();
    return '<div class="wx-switch-row">' +
      '<button type="button" id="wx-switch" class="wx-switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="Weather rules">' +
        '<span class="wx-switch-ico" aria-hidden="true">' + wxIconHtml('partly') + '</span>' +
        '<span class="wx-switch-track"><span class="wx-switch-knob"></span></span>' +
        '<span class="wx-switch-label">Weather ' + (on ? 'ON' : 'OFF') + '</span>' +
      '</button>' +
      '<span class="wx-switch-hint">' + (on
        ? 'Cold drops (low 45 F or colder) are PASS. Snow/ice or 50+ mph gusts turn TAKE into MAYBE.'
        : 'Verdicts ignore weather. Cold and storm warnings show as amber notes only.') + '</span>' +
      '</div>';
  }

  function renderSearches() {
    var root = $('searches-root');
    if (!root) return;
    destroyRouteMaps();
    var data = viewSearches();
    var head = searchToolbar();
    if (state.searchError && !state.searches) {
      root.innerHTML = pullLiveStripHtml() + head + '<p class="warn">' + esc(state.searchError) + '</p>';
      bindSearchRefresh();
      updateCompareBar();
      return;
    }
    if (!data) {
      root.innerHTML = pullLiveStripHtml() + head + loadingSkeletonHtml('Loading the latest saved scan...');
      bindSearchRefresh();
      updateCompareBar();
      return;
    }
    var counts = data.counts || {};
    var rules = data.rules || {};
    var scanStamp = data.scanned_at || data.as_of || '';
    var scanDt = parseScanStamp(scanStamp);
    var ageMs = scanDt ? (Date.now() - scanDt.getTime()) : null;
    var ageText = ageMs != null ? formatRelAge(ageMs) : '';
    var isStale = ageMs != null && ageMs > 6 * 3600000;
    var newCount = (data.loads || []).filter(isNewLoad).length;
    var savedCount = savedCountInData(data);

    var formula = rules.formula || 'net EST = rate x 0.87 - (EIA diesel / 8.0 mpg + $0.034 DEF) x total mi';
    var bar = rules.quality_bar || '';
    var rows = filteredSearches(data);
    var filter = state.searchFilter || 'all';
    function countTile(name, label, value) {
      var on = filter === name;
      return '<button type="button" class="search-count chip chip-' + name + '" data-filter="' + name +
        '" aria-pressed="' + (on ? 'true' : 'false') +
        '" aria-label="' + label + ', ' + esc(String(value || 0)) +
        (name === 'all' ? ' loads, show all' : ', show ' + label) + '">' +
        '<span class="l">' + label + '</span>' +
        '<span class="n">' + esc(String(value || 0)) + '</span></button>';
    }

    var filterRow = [
      ['all', 'All'],
      ['truckstop', 'Truckstop'],
      ['df', 'Direct Freight'],
      ['uship', 'uShip'],
      ['saved', 'Saved (' + savedCount + ')']
    ].map(function (pair) {
      var on = filter === pair[0];
      return '<button type="button" data-filter="' + pair[0] + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(pair[1]) + '</button>';
    }).join('');

    var sortOpts = [
      ['default', 'Verdict + Net/day'],
      ['net_day', 'Net / day (high-low)'],
      ['net', 'Net EST (high-low)'],
      ['net_mi', 'Net $/mi (high-low)'],
      ['per_hr', '$/hr EST (high-low)'],
      ['deadhead', 'Deadhead (low-high)'],
      ['pickup', 'Pickup date (soonest)']
    ].map(function (pair) {
      return '<option value="' + pair[0] + '"' + ((state.searchSort || 'default') === pair[0] ? ' selected' : '') + '>' + esc(pair[1]) + '</option>';
    }).join('');

    var countsRow = '<div class="search-counts chip-row" role="group" aria-label="Filter load boards by verdict">' +
        countTile('all', 'All', counts.total || 0) +
        countTile('take', 'Take', counts.take || 0) +
        countTile('maybe', 'Maybe', counts.maybe || 0) +
        countTile('pass', 'Pass', counts.pass || 0) +
        countTile('combos', 'Combos', comboPackages(data).length) +
      '</div>';
    var controlsHtml = '<details class="tool-fold bx-filters"><summary><span class="tf-title">Board and sort</span></summary><div class="tf-body"><div class="search-controls compact">' +
      '<div class="search-filter-row bx-row" role="group" aria-label="Filter loads">' +
        filterRow +
        '<button type="button" id="toggle-hide-pass" aria-pressed="' + (state.hidePass ? 'true' : 'false') + '">Hide PASS</button>' +
        '<button type="button" id="toggle-fits-only" aria-pressed="' + (state.fitsOnly ? 'true' : 'false') + '">Fits only</button>' +
        '<label class="search-sort-label bx-sort"><span class="sr-only">Sort</span><select id="search-sort-select" aria-label="Sort loads">' + sortOpts + '</select></label>' +
      '</div>' +
      '</div></div></details>';

    var fresh = feedFreshnessPillInner();
    var freshnessBar = '<div class="freshness-bar">' +
      (fresh.text ? '<span class="' + fresh.cls + '" id="load-fresh-pill">' + esc(fresh.text) + '</span>' : '<span class="fresh-pill" id="load-fresh-pill" hidden></span>') +
      (newCount > 0 ? '<span class="new-badge">' + newCount + ' new since last scan</span><button type="button" class="mark-seen-btn" id="mark-seen-btn">Mark all seen</button>' : '') +
      '</div>';

    var cards = renderSearchGroups(rows, data);
    var combosHtml = renderCombos(data);
    var noFits = noFitsBannerHtml(data, rows);
    // v237: loads first. Header + filters fit in ~200 px so the first card shows on one phone screen.
    // Best fits (TAKE / MAYBE) first, then combos, then PASS.
    var passAt = cards.search(/<(details|section) class="search-group pass-group"|<section class="search-group" id="search-group-pass"/);
    var noCombos = !comboPackages(data).length;
    var cardsFit = passAt >= 0 && !noCombos ? cards.slice(0, passAt) + combosHtml + cards.slice(passAt) : cards + combosHtml;
    combosHtml = '';
    root.innerHTML =
      '<div class="searches-hero compact">' +
        '<h2 class="sr-only">Load Boards</h2>' +
        pullLiveStripHtml() +
        dfLiveStripHtml() +
        countsRow +
        (newCount > 0 ? '<div class="freshness-bar compact"><span class="new-badge">' + newCount + ' new since last scan</span><button type="button" class="mark-seen-btn" id="mark-seen-btn">Mark all seen</button></div>' : '') +
      '</div>' +
      controlsHtml +
      '<div id="search-list">' +
      noFits +
      cardsFit +
      combosHtml +
      renderSearchChart(rows) +
      '</div>' +
      '<div class="boards-below">' +
        '<span id="load-fresh-pill" hidden></span>' +
        '<p class="truck-loc-line" id="truck-loc-line"><strong>' + esc(truckTagText()) + '</strong></p>' +
        '<details class="score-help"><summary>How loads are scored</summary>' +
          '<p class="fine">' + esc(formula) + '. ' + esc(bar) + '</p>' +
          '<p class="wx-hint">' + (weatherOn()
            ? 'Weather ON: drops at 45 F or colder are PASS; snow, ice or 50+ mph gusts turn TAKE into MAYBE.'
            : 'Weather OFF: verdicts ignore weather; cold and storm warnings show as amber notes.') + '</p>' +
          rateLegend() +
        '</details>' +
        head +
      '</div>';
    bindSearchRefresh();
    updateAppbar();
    fillTruckHints(root);

    root.querySelectorAll('.search-counts [data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.searchFilter = btn.getAttribute('data-filter') || 'all';
        renderSearches();
        requestAnimationFrame(function () {
          scrollToSearchGroup(state.searchFilter);
        });
      });
    });
    root.querySelectorAll('.search-filter-row [data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.searchFilter = btn.getAttribute('data-filter') || 'all';
        renderSearches();
      });
    });
    var hp = $('toggle-hide-pass');
    if (hp) hp.addEventListener('click', function () {
      state.hidePass = !state.hidePass;
      saveSearchPrefs();
      renderSearches();
    });
    var fo = $('toggle-fits-only');
    if (fo) fo.addEventListener('click', function () {
      state.fitsOnly = !state.fitsOnly;
      saveSearchPrefs();
      renderSearches();
    });
    var sortSel = $('search-sort-select');
    if (sortSel) sortSel.addEventListener('change', function () {
      state.searchSort = sortSel.value || 'default';
      saveSearchPrefs();
      renderSearches();
    });
    var markSeen = $('mark-seen-btn');
    if (markSeen) markSeen.addEventListener('click', function () {
      markAllLoadsSeen(state.searches);
      renderSearches();
    });

    root.querySelectorAll('[data-save-key]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-save-key');
        var r = findRowByKey(k, data);
        if (!r) return;
        toggleSavedLoad(r);
        renderSearches();
      });
    });
    root.querySelectorAll('[data-cmp-key]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-cmp-key');
        var r = findRowByKey(k, data);
        if (!r) return;
        toggleCompareLoad(r);
        renderSearches();
      });
    });
    root.querySelectorAll('.why-more-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var box = btn.closest('.why-box');
        if (!box) return;
        var open = btn.getAttribute('aria-expanded') === 'true';
        open = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        box.querySelectorAll('.why-extra').forEach(function (li) { li.hidden = !open; });
        var n = box.querySelectorAll('.why-extra').length;
        btn.textContent = open ? 'Show less' : (n + ' more');
      });
    });
    root.querySelectorAll('.wx-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wrap = btn.closest('.route-wx');
        var pane = wrap ? wrap.querySelector('.wx-points') : null;
        if (!pane) return;
        var open = pane.hidden;
        pane.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });
    root.querySelectorAll('.details-toggle-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.search-card, .combo-card');
        var pane = card ? card.querySelector('.search-details') : null;
        if (!pane) return;
        var open = pane.hidden;
        pane.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.textContent = open ? 'Hide details' : (card.classList.contains('combo-card') ? 'Map & math' : 'Details & map');
        if (open) observeRouteMaps(pane);
      });
    });
    updateCompareBar();
  }

  // ---- Finance tab (v41): PIN-gated via relay /financials. Nothing is stored in the repo. ----
  var FIN_SESSION_KEY = 'blackram_fin_session_v1';
  var finState = { data: null, loading: false, error: '', range: 30, fetchedAt: 0, refresh: null, refreshBusy: false, refreshMsg: '', pollTimer: null, pollLeft: 0, plaidStatus: null, awaitingReconnect: false, refetchQueued: false, bvCancelled: false, bvAutoBusy: false, bvQuiet: false, plaidQuietPoll: false };
  var BV_AUTO_OK_KEY = 'blackram_bv_auto_ok_v1';
  var BV_AUTO_THROTTLE_MS = 5 * 60 * 1000;
  var BV_FOREGROUND_MS = 10 * 60 * 1000;
  var BV_FRESH_MS = 3 * 60 * 60 * 1000;
  var BV_PLAID_POLL_TRIES = 4;
  var BV_PLAID_POLL_MS = 30000;
  var bvHiddenAt = 0;
  var bvFreshTimer = null;

  function finMoney(n, cents) {
    if (n == null || !isFinite(n)) return '--';
    var neg = n < -0.004;
    var abs = Math.abs(n);
    var s = abs.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
    return (neg ? '-$' : '$') + s;
  }
  function finDay(iso, fallback) {
    if (!iso) return fallback == null ? 'date?' : fallback;
    var p = String(iso).slice(0, 10).split('-');
    var out = Number(p[1]) + '/' + Number(p[2]);
    var yr = Number(p[0]);
    if (yr && yr !== new Date().getFullYear()) out += '/' + yr;
    return out;
  }
  function finDayShort(iso, fallback) {
    if (!iso) return fallback == null ? 'date?' : fallback;
    var p = String(iso).slice(0, 10).split('-');
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var m = mon[Number(p[1]) - 1];
    if (!m || !p[2]) return fallback == null ? 'date?' : fallback;
    return m + ' ' + Number(p[2]);
  }
  // days is (today - date): 0 = today, positive = ago, negative = ahead.
  function finSinceText(days) {
    if (days == null || isNaN(days)) return '';
    if (days === 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days > 1) return days + 'd ago';
    if (days === -1) return 'tomorrow';
    return 'in ' + (-days) + 'd';
  }
  function incViaShort(i) {
    var v = String((i && i.via) || '');
    if (/^totni/i.test(v)) return 'Totni';
    return v;
  }
  function claimBlob(x) {
    if (!x) return '';
    return [x.payer, x.title, x.desc, x.broker, x.label, x.note, x.detail, x.via, x.category, x.load_no, x.id, x.kind].join(' ');
  }
  function isClaimItem(x) {
    if (!x) return false;
    var kind = String(x.kind || '').toLowerCase();
    if (kind === 'settlement' || kind === 'claim' || kind === 'damage') return true;
    if (/^bulk/i.test(String(x.id || ''))) return true;
    var blob = claimBlob(x);
    if (/bulk environmental/i.test(blob)) return true;
    if (/claim\s*#?\s*2320/i.test(blob)) return true;
    if (/\b2320\b/.test(blob) && /claim|bulk|settlement|mirror|damage/i.test(blob)) return true;
    if (/mirror/i.test(blob) && /claim|settlement|damage/i.test(blob)) return true;
    if (/damage claim|claim check|outside insurance/i.test(blob)) return true;
    return false;
  }
  function incIsSettlement(i) { return isClaimItem(i); }
  function claimLabel() { return 'Bulk damage claim check (outside insurance)'; }
  function claimExpected(x) {
    var d = String((x && (x.expected || x.expected_date)) || '').slice(0, 10);
    return d || '2027-01-20';
  }
  function claimOpen(x) {
    var s = String((x && x.status) || '').toLowerCase();
    return s !== 'received' && s !== 'paid';
  }
  function claimReceivables(d) {
    var rows = [], seen = {};
    function push(x, src) {
      if (!x || !isClaimItem(x) || !claimOpen(x)) return;
      var amt = Number(x.amount);
      if (!isFinite(amt)) return;
      var key = amt.toFixed(2);
      if (seen[key]) return;
      seen[key] = 1;
      rows.push({
        id: x.id || '',
        label: claimLabel(),
        amount: amt,
        expected: claimExpected(x),
        payer: x.payer || x.title || 'Bulk Environmental',
        src: src
      });
    }
    ((d && d.income) || []).forEach(function (i) { push(i, 'income'); });
    (((d && d.receivables && d.receivables.items) || [])).forEach(function (it) { push(it, 'receivables'); });
    return rows;
  }
  function loadIncomePending(d) {
    return ((d && d.income) || []).filter(function (i) {
      var s = String((i && i.status) || '').toLowerCase();
      return i && s !== 'received' && s !== 'paid' && !isClaimItem(i) && isFinite(Number(i.amount));
    });
  }
  function loadIncomePendingTotal(d) {
    var rows = loadIncomePending(d);
    if (rows.length) {
      return rows.reduce(function (s, i) { return s + Number(i.amount); }, 0);
    }
    var claims = claimReceivables(d);
    var pending = Number(d && d.income_pending_total);
    if (!isFinite(pending)) return 0;
    claims.forEach(function (c) { pending -= c.amount; });
    return pending > 0.004 ? pending : 0;
  }
  function incRowSub(i, today) {
    if (incIsSettlement(i)) {
      var bits = [i.via || 'direct check'];
      if (i.expected) bits.push('due ' + finDay(i.expected, ''));
      return bits.join(' | ');
    }
    var bits = ['Net via ' + incViaShort(i)];
    if (i.delivered) {
      var since = today ? finDaysFrom(today, i.delivered) : null;
      bits.push('delivered ' + finDay(i.delivered, '') + (since != null ? ' (' + finSinceText(since) + ')' : ''));
    }
    return bits.join(' | ');
  }
  function incWhen(i) {
    if (i.received) return finDay(i.received, '');
    if (i.status === 'received' || i.status === 'paid') return i.expected ? finDay(i.expected, '') : '';
    if (i.expected) return finDay(i.expected, '');
    if (i.status === 'unpaid') return 'no pay date';
    return '';
  }
  function finDaysFrom(iso, base) {
    var a = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    var b = Date.UTC(+base.slice(0, 4), +base.slice(5, 7) - 1, +base.slice(8, 10));
    return Math.round((a - b) / 86400000);
  }
  function finAsOfText(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
  }

  // v113: when the Bluevine numbers were pulled, how old they are, and the "Refresh requested" flag.
  // v338: last-verified date and accuracy cue. Never label the Bluevine figure EST.
  var FIN_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function finChicagoDay() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function finDayLabel(iso) {
    var p = String(iso || '').slice(0, 10).split('-');
    if (p.length < 3 || !p[1] || !p[2]) return '';
    return FIN_MON[Number(p[1]) - 1] + ' ' + Number(p[2]);
  }
  var FIN_CT_MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  function finChicagoOffsetMs(utcMs) {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(new Date(utcMs));
    var map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    var asUtc = Date.UTC(+map.year, +map.month - 1, +map.day, +map.hour, +map.minute, +map.second);
    return asUtc - utcMs;
  }
  function finChicagoLocalMs(year, month, day, hour, minute, second) {
    var guess = Date.UTC(year, month, day, hour, minute, second || 0);
    var offset = finChicagoOffsetMs(guess);
    var utc = guess - offset;
    var offset2 = finChicagoOffsetMs(utc);
    if (offset2 !== offset) utc = guess - offset2;
    return utc;
  }
  function finParseBankMs(raw) {
    var s = String(raw || '').trim();
    if (!s) return null;
    var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?$/i);
    if (iso) {
      var year = +iso[1], month = +iso[2] - 1, day = +iso[3];
      var hour = +iso[4], minute = +iso[5], second = +(iso[6] || 0);
      var frac = String(iso[7] || '');
      var milli = frac ? +((frac + '000').slice(0, 3)) : 0;
      var tz = iso[8];
      if (!tz || tz === 'Z' || tz === 'z') return Date.UTC(year, month, day, hour, minute, second, milli);
      var sign = tz.charAt(0) === '-' ? -1 : 1;
      var digits = tz.slice(1).replace(':', '');
      var tzh = +digits.slice(0, 2), tzm = +digits.slice(2, 4);
      return Date.UTC(year, month, day, hour, minute, second, milli) - sign * ((tzh * 60) + tzm) * 60000;
    }
    var ct = s.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),\s+(\d{4})(?:\s+at)?\s+(\d{1,2}):(\d{2})\s*(AM|PM)\s*C?T$/i);
    if (ct) {
      var mon = FIN_CT_MON[ct[1].slice(0, 3).toLowerCase()];
      var h12 = +ct[4], min = +ct[5], ap = ct[6].toUpperCase();
      if (mon == null || h12 < 1 || h12 > 12) return null;
      var h24 = h12 % 12;
      if (ap === 'PM') h24 += 12;
      return finChicagoLocalMs(+ct[3], mon, +ct[2], h24, min, 0);
    }
    return null;
  }
  function finBankVerifiedRaw(d) {
    if (!d) return '';
    var acct = d.account || {};
    var refresh = d.bv_refresh || {};
    // Bank-verified time first, then Plaid's last successful update, then the
    // already-formatted Chicago stamp. Never use synced_at or top-level as_of.
    return acct.verified_at || d.bank_verified_at || acct.as_of || d.bank_as_of ||
      acct.plaid_last_successful_update || d.plaid_last_successful_update ||
      refresh.verified_ct || d.verified_ct || '';
  }
  function finBankAsOf(d) {
    return finBankVerifiedRaw(d);
  }
  function finBankAgeHours(iso) {
    var t = finParseBankMs(iso);
    if (t == null) return null;
    return Math.max(0, (Date.now() - t) / 3600000);
  }
  function finBankAgeDays(iso) {
    var hours = finBankAgeHours(iso);
    if (hours == null) return null;
    return Math.floor(hours / 24);
  }
  function finRefreshOf(d) {
    if (d && d.bv_refresh) return d.bv_refresh;
    if (finState.data && d === finState.data && finState.refresh) return finState.refresh;
    return finState.refresh || null;
  }
  function finLooksLikeMachineCode(s) {
    var t = String(s || '').trim();
    if (!t) return false;
    if (/^[A-Z][A-Z0-9_]{2,}$/.test(t)) return true;
    return /\b(ITEM_LOGIN_REQUIRED|INVALID_ACCESS_TOKEN|ITEM_LOCKED|USER_SETUP_REQUIRED|PENDING_EXPIRATION|PENDING_DISCONNECT|ITEM_NOT_FOUND|PRODUCT_NOT_READY|INSTITUTION_NOT_RESPONDING)\b/.test(t);
  }
  function finStripOwnerNoise(s) {
    return String(s || '')
      .replace(/https?:\/\/\S+/ig, '')
      .replace(/\bReconnect:\s*/ig, '')
      .replace(/\s*Tap Retry\.?/ig, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+\./g, '.')
      .trim();
  }
  function finPlainMessage(s, fallback) {
    var t = finStripOwnerNoise(s);
    if (!t || finLooksLikeMachineCode(t)) return fallback || '';
    if (finLoginishText(t) || finLoginishText(s)) return fallback || '';
    return t;
  }
  function finLoginishText(s) {
    return /needs_login|login_required|ITEM_LOGIN_REQUIRED|INVALID_ACCESS_TOKEN|ITEM_LOCKED|PENDING_EXPIRATION|PENDING_DISCONNECT|USER_SETUP_REQUIRED|needs to be reconnected|needs reconnecting|needs reconnect|plaid\/connect/i.test(String(s || ''));
  }
  function finPayloadNeedsReconnect(j) {
    if (!j) return false;
    if (j.needs_reconnect === true) return true;
    var r = finPickRefresh(j) || j.refresh || j.bv_refresh || null;
    if (r && (r.needs_reconnect === true || r.status === 'needs_login' || finLoginishText(r.error_class) || finLoginishText(r.error_code) || finLoginishText(r.user_message) || finLoginishText(r.error) || finLoginishText(r.plaid_error))) return true;
    return finLoginishText(j.error) || finLoginishText(j.user_message) || finLoginishText(j.plaid_error) || finLoginishText(j.error_code);
  }
  function finNeedsReconnect(d) {
    var r = finRefreshOf(d);
    if (r) {
      if (r.needs_reconnect === true || r.status === 'needs_login') return true;
      if (finLoginishText(r.error_class) || finLoginishText(r.error_code) || finLoginishText(r.plaid_error) || finLoginishText(r.error) || finLoginishText(r.user_message)) return true;
    }
    if (d && (finLoginishText(d.error) || finLoginishText(d.user_message))) return true;
    if (finState.plaidStatus && (finState.plaidStatus.needs_reconnect === true || finLoginishText(finState.plaidStatus.error) || finLoginishText(finState.plaidStatus.user_message))) return true;
    return false;
  }
  function finBankStaleFlag(d) {
    if (d && d.bank_stale === true) return true;
    if (d && d.account && d.account.bank_stale === true) return true;
    var r = finRefreshOf(d);
    if (r && r.bank_stale === true) return true;
    return false;
  }
  function finRelayOrigin() {
    try { return new URL(RELAY_URL).origin; } catch (e) { return 'https://blackram-relay.sandlilypad.workers.dev'; }
  }
  function finReconnectUrl(d) {
    var fallback = finRelayOrigin() + '/plaid/connect';
    var r = finRefreshOf(d);
    var raw = (r && r.reconnect_url) || (finState.plaidStatus && finState.plaidStatus.reconnect_url) || fallback;
    try {
      var u = new URL(String(raw), RELAY_URL);
      if (u.origin !== finRelayOrigin() || u.protocol !== 'https:') return fallback;
      return u.href;
    } catch (e) {
      return fallback;
    }
  }
  function finReconnectHtml(d, extraClass) {
    d = d || finState.data;
    if (!finNeedsReconnect(d)) return '';
    return '<div class="fin-bv-reconnect' + (extraClass ? ' ' + extraClass : '') + '" role="status">' +
      '<span>Bluevine needs reconnecting</span>' +
      '<button type="button" class="btn btn-secondary btn-sm fin-bv-reconnect-btn" data-bv-reconnect="1">Reconnect</button></div>';
  }
  function openBluevineReconnect(ev) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    var url = finReconnectUrl(finState.data || finPanelData());
    finState.awaitingReconnect = true;
    var opened = null;
    try { opened = window.open(url, '_blank', 'noopener,noreferrer'); } catch (e) { opened = null; }
    if (!opened) window.location.assign(url);
  }
  function finAttachRefresh(data, refresh, status) {
    if (!data || typeof data !== 'object') return refresh || null;
    var r = refresh || data.bv_refresh || finState.refresh || {};
    if (typeof r !== 'object' || !r) r = {};
    if (status && typeof status === 'object') {
      if (status.needs_reconnect === true) {
        r.needs_reconnect = true;
        if (!r.status || r.status === 'done') r.status = 'needs_login';
      } else if (status.needs_reconnect === false && r.needs_reconnect !== true && r.status !== 'needs_login') {
        r.needs_reconnect = false;
      }
      if (status.reconnect_url) r.reconnect_url = status.reconnect_url;
      if (status.bank_stale === true) r.bank_stale = true;
    }
    data.bv_refresh = r;
    return r;
  }
  function finPickRefresh(j) {
    if (!j) return null;
    return j.refresh || j.bv_refresh || (j.data && j.data.bv_refresh) || null;
  }
  function finTxPendingFlag(v) {
    var s = String(v || '').toLowerCase();
    return s === 'pending' || s === 'posting';
  }
  function finTxPending(t) {
    if (!t) return false;
    if (t.pending === true || t.posting === true) return true;
    return finTxPendingFlag(t.posting) || finTxPendingFlag(t.status);
  }
  function finHasPending(d) {
    if (!d) return false;
    var acct = d.account || {};
    if (Number(acct.pending_outgoing) > 0.004 || Number(acct.pending_incoming) > 0.004) return true;
    var asOf = finChicagoDayOf(finBankAsOf(d));
    var stillDebit = (d.pending_debits || []).some(function (x) {
      if (!x || x.applied === false) return false;
      var amt = Number(x.amount);
      if (!isFinite(amt) || !x.date) return false;
      var hit = (d.transactions || []).some(function (t) { return Math.abs(Number(t.amount) - amt) < 0.005; });
      if (hit) return false;
      if (acct.pending_outgoing && Math.abs(Number(acct.pending_outgoing) - amt) < 0.005) return false;
      if (asOf && asOf > String(x.date).slice(0, 10)) return false;
      return true;
    });
    if (stillDebit) return true;
    if ((d.transactions || []).some(finTxPending)) return true;
    return false;
  }
  function finVerifiedStamp(iso) {
    var ms = finParseBankMs(iso);
    if (ms == null) return '';
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).formatToParts(new Date(ms));
    var map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    var period = String(map.dayPeriod || '').replace(/\./g, '').toUpperCase();
    if (!map.month || !map.day || !map.hour || !map.minute || !period) return '';
    return map.month + ' ' + map.day + ', ' + map.hour + ':' + map.minute + ' ' + period + ' CT';
  }
  function finChicagoDayOf(iso) {
    var ms = finParseBankMs(iso);
    if (ms == null) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
  }
  function finBankAccuracy(d) {
    var iso = finBankAsOf(d);
    var day = finChicagoDayOf(iso);
    var stamp = finVerifiedStamp(iso);
    var label = stamp ? ('Verified ' + stamp) : '';
    var hours = finBankAgeHours(iso);
    var pending = finHasPending(d);
    var verifiedMs = finParseBankMs(iso);
    var ageMs = verifiedMs == null ? null : Math.max(0, Date.now() - verifiedMs);
    // Current only while the bank-verified time is within 3 hours. The relay
    // stale flag can still mark it outdated, but a missing flag never keeps
    // an older verified_at labeled Current.
    var outdated = finNeedsReconnect(d) || finBankStaleFlag(d) || ageMs == null || ageMs > BV_FRESH_MS;
    var tone = outdated ? 'warn' : 'ok';
    var caption = stamp
      ? ('Verified ' + stamp + ' · ' + (outdated ? 'Outdated' : 'Current'))
      : 'Verified · Outdated';
    return { iso: iso, day: day, label: label, stamp: stamp, ageHours: hours, ageDays: hours == null ? null : Math.floor(hours / 24), tone: tone, caption: caption, pending: pending, outdated: outdated };
  }
  function finBankAccuracyHtml(d) {
    var a = finBankAccuracy(d);
    return '<span class="fin-bv-acc fin-bv-acc-' + a.tone + '">' + esc(a.caption) + '</span>';
  }
  function finAgeText(iso) {
    var t = finParseBankMs(iso);
    if (t == null) return '';
    var h = Math.max(0, Math.round((Date.now() - t) / 3600000));
    if (h < 1) return 'under 1h old';
    if (h < 48) return h + 'h old';
    return Math.round(h / 24) + 'd old';
  }
  function finIsStale(iso) {
    var t = finParseBankMs(iso);
    return t != null && Date.now() - t > 24 * 3600000;
  }
  // v117: poll only after a tap on Refresh Bluevine.
  // v357: Plaid sync completion comes from refresh status or synced_at.
  // An unchanged bank verified time is not a failed refresh.
  // Opening Finance always refetches, so a completed sync shows up immediately.
  var BV_POLL_MS = 4000, BV_POLL_TRIES = 20;
  var BV_STALE_MS = 3 * 60 * 1000;
  function bvPlaidPollMs() {
    try {
      var n = Number(window.__BR_PLAID_POLL_MS);
      if (n > 0) return n;
    } catch (e) { /* ignore */ }
    return BV_PLAID_POLL_MS;
  }
  function finBankNeedsForce(d) {
    var ms = finParseBankMs(finBankAsOf(d));
    if (ms == null) return true;
    return (Date.now() - ms) > BV_FRESH_MS;
  }
  function finVerifiedAdvanced(beforeIso, afterIso) {
    var before = finParseBankMs(beforeIso);
    var after = finParseBankMs(afterIso);
    if (after == null) return false;
    if (before == null) return true;
    return after > before + 500;
  }
  function stopBluevinePoll() {
    if (!finState.pollTimer) return;
    clearTimeout(finState.pollTimer);
    clearInterval(finState.pollTimer);
    finState.pollTimer = null;
    finState.plaidQuietPoll = false;
  }
  function repaintBankFreshness() {
    if (!finState.data && !restoreFinCache()) return;
    try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (e) { /* old browser */ }
    if (window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
    if (state.tab === 'fin') renderFinance();
    if (finState.bvPanelOpen) openBluevinePanel();
  }
  function startBankFreshnessWatch() {
    if (bvFreshTimer) return;
    bvFreshTimer = setInterval(function () {
      try {
        if (document.visibilityState === 'hidden') return;
      } catch (e) { /* ignore */ }
      if (!getRelayPin()) return;
      repaintBankFreshness();
    }, 60000);
  }
  function finNeedsLogin() { return finNeedsReconnect(finState.data); }
  function finBvToast(text, kind, retry, ms) {
    try {
      if (finLoginishText(text)) {
        text = 'Bluevine needs reconnecting';
        retry = 'bv-reconnect';
      } else {
        text = finPlainMessage(text, 'Could not refresh the Bluevine balance.');
      }
      if (window.BlackRamPullBar && typeof BlackRamPullBar.toast === 'function') {
        BlackRamPullBar.toast(text, kind || '', retry || null, ms || 0);
      }
    } catch (e) { /* ignore */ }
  }
  function finAvail(acct) {
    acct = acct || {};
    var n = acct.available_balance != null ? acct.available_balance : acct.available;
    return n;
  }
  function finPosted(acct) {
    acct = acct || {};
    return acct.posted_balance != null ? acct.posted_balance : null;
  }
  // v354: scheduled outbound ACH that Bluevine has not yet taken out of available.
  // Progressive-style pending holds already sit in available (posted minus available)
  // and must not be subtracted again.
  function finTxScheduled(t) {
    if (!t) return false;
    if (t.scheduled === true) return true;
    var s = String(t.scheduled == null ? '' : t.scheduled).toLowerCase();
    return s === 'true' || s === 'scheduled';
  }
  function finTxAchOut(t) {
    if (!t) return false;
    var amt = Number(t.amount);
    if (!isFinite(amt) || amt >= -0.004) return false;
    var ch = String(t.channel || '').toLowerCase();
    var kind = String(t.kind || '').toLowerCase();
    if (ch === 'ach' || kind === 'ach') return true;
    if (finTxScheduled(t) || t.manual_pending === true) return true;
    return /\bach\b/i.test(String(t.desc || '') + ' ' + String(t.bank_text || ''));
  }
  function finHeldGap(acct) {
    var avail = Number(finAvail(acct));
    var posted = finPosted(acct);
    if (posted == null || !isFinite(Number(posted)) || !isFinite(avail)) return 0;
    return Math.max(0, Math.round((Number(posted) - avail) * 100) / 100);
  }
  function finUnreflectedAch(d) {
    var empty = { total: 0, after: null, items: [] };
    if (!d || !d.account) return empty;
    var avail = Number(finAvail(d.account));
    if (!isFinite(avail)) return empty;
    var held = finHeldGap(d.account);
    var nonSchedHold = 0;
    var nonSchedAch = 0;
    var schedAch = 0;
    ((d.transactions) || []).forEach(function (t) {
      if (!finTxPending(t)) return;
      var amt = Number(t.amount);
      if (!isFinite(amt) || amt >= -0.004) return;
      var abs = Math.abs(amt);
      if (finTxScheduled(t)) {
        schedAch += abs;
        return;
      }
      nonSchedHold += abs;
      if (finTxAchOut(t)) nonSchedAch += abs;
    });
    nonSchedHold = Math.round(nonSchedHold * 100) / 100;
    nonSchedAch = Math.round(nonSchedAch * 100) / 100;
    schedAch = Math.round(schedAch * 100) / 100;
    var heldLeft = Math.max(0, Math.round((held - nonSchedHold) * 100) / 100);
    var unrefSched = Math.max(0, Math.round((schedAch - heldLeft) * 100) / 100);
    var coveredNon = Math.min(held, nonSchedHold);
    var unrefNon = held > 0.005 ? Math.max(0, Math.round((nonSchedAch - coveredNon) * 100) / 100) : 0;
    var total = Math.round((unrefSched + unrefNon) * 100) / 100;
    if (total < 0.005) return empty;
    return { total: total, after: Math.round((avail - total) * 100) / 100 };
  }
  function finAfterAchLabel(info) {
    if (!info || !(info.total > 0.004)) return '';
    return 'After -' + finMoney(info.total, true) + ' ACH out';
  }
  function finAfterAchHtml(d, extraClass) {
    var info = finUnreflectedAch(d);
    if (!(info.total > 0.004) || info.after == null) return '';
    return '<div class="fin-after-ach' + (extraClass ? ' ' + extraClass : '') + '">' +
      '<b>' + finMoney(info.after, true) + '</b>' +
      '<span>' + esc(finAfterAchLabel(info)) + '</span></div>';
  }
  function finRefreshStatus(r) {
    return String((r && r.status) || '').toLowerCase();
  }
  function finRefreshDone(d, refresh) {
    var r = refresh || finRefreshOf(d);
    var s = finRefreshStatus(r);
    if (s === 'done' || s === 'ok' || s === 'synced' || s === 'success') return true;
    if (s === 'error' || s === 'failed' || s === 'needs_login' || s === 'requested' || s === 'running' || s === 'syncing') return false;
    var syncAt = Date.parse((d && d.synced_at) || (r && (r.synced_at || r.finished_at)) || '');
    var req = Date.parse((r && (r.requested_at || r.started_at)) || '');
    if (!isNaN(syncAt) && !isNaN(req) && syncAt >= req) return true;
    return false;
  }
  function finRefreshError(r) {
    if (!r) return '';
    if (finNeedsReconnect({ bv_refresh: r })) return '';
    var s = finRefreshStatus(r);
    if (s !== 'error' && s !== 'failed' && !r.error && !r.user_message) return '';
    return finPlainMessage(r.user_message, '') || finPlainMessage(r.error, '') || (s === 'error' || s === 'failed' ? 'Could not refresh the Bluevine balance.' : '');
  }
  function finSafeRefreshMsg(msg) {
    if (!msg) return '';
    if (finLoginishText(msg)) return '';
    return finPlainMessage(msg, 'Could not refresh the Bluevine balance.');
  }
  function finRefreshInFlight(d) {
    if (finNeedsReconnect(d) || finState.refreshBusy) return !!finState.refreshBusy;
    var r = finRefreshOf(d);
    var s = finRefreshStatus(r);
    if (s !== 'requested' && s !== 'running' && s !== 'syncing' && s !== 'pending') return false;
    var t = Date.parse((r && (r.requested_at || r.started_at || r.synced_at)) || '');
    if (!isNaN(t) && Date.now() - t > BV_STALE_MS) return false;
    return true;
  }
  function finMarkUpdatedIfDone(d, refresh) {
    var r = refresh || finRefreshOf(d);
    if (!finRefreshDone(d, r) || finNeedsReconnect(d)) return false;
    finState.refreshMsg = 'Updated';
    return true;
  }
  function startBluevinePoll() {
    if (finState.pollTimer || finState.bvCancelled) return;
    finState.plaidQuietPoll = false;
    finState.pollLeft = BV_POLL_TRIES;
    finState.pollTimer = setInterval(function () {
      if (finState.bvCancelled) {
        stopBluevinePoll();
        return;
      }
      finState.pollLeft -= 1;
      try { if (window.BlackRamRelayCache && BlackRamRelayCache.bust) BlackRamRelayCache.bust(); } catch (eBust) { /* ignore */ }
      fetchFinance(true).then(function () {
        if (finState.bvCancelled) return;
        var inFlight = finRefreshInFlight(finState.data);
        var done = !inFlight || finNeedsReconnect(finState.data) || finRefreshDone(finState.data) || finState.pollLeft <= 0;
        if (!done) return;
        stopBluevinePoll();
        if (finNeedsReconnect(finState.data)) {
          finState.refreshMsg = '';
          if (!finState.bvQuiet) finBvToast('Bluevine needs reconnecting', 'err', null, 9000);
        } else if (finRefreshError(finRefreshOf(finState.data))) {
          finState.refreshMsg = finState.bvQuiet ? '' : finRefreshError(finRefreshOf(finState.data));
          if (!finState.bvQuiet) finBvToast(finRefreshError(finRefreshOf(finState.data)), 'err', 'fin-bv-refresh', 9000);
        } else if (finRefreshDone(finState.data) || !inFlight) {
          if (finState.bvQuiet) markBvAutoOk();
          else {
            markBvAutoOk();
            finState.refreshMsg = 'Updated';
            finBvToast('Updated', 'ok', null, 3200);
          }
        } else if (!finState.bvQuiet) {
          finState.refreshMsg = 'Could not refresh the Bluevine balance. Tap Refresh to try again.';
          finBvToast(finState.refreshMsg, 'err', 'fin-bv-refresh', 9000);
        }
        if (finState.bvQuiet || finState.bvAutoBusy) finishBvAutoUi();
        if (finState.refreshBusy) {
          finState.refreshBusy = false;
          markBluevineChecking(false);
        }
        if (state.tab === 'fin') renderFinance();
        if (finState.bvPanelOpen) openBluevinePanel();
        try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (eFin) { /* old browser */ }
        if (window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
      });
    }, BV_POLL_MS);
  }
  function startPlaidStatusPoll(prevIso) {
    if (finState.pollTimer || finState.bvCancelled) return;
    finState.plaidQuietPoll = true;
    finState.pollLeft = BV_PLAID_POLL_TRIES;
    paintBvAutoRefreshing(true);
    function finishQuietPoll() {
      stopBluevinePoll();
      if (finState.bvQuiet || finState.bvAutoBusy) finishBvAutoUi();
      if (finState.refreshBusy) {
        finState.refreshBusy = false;
        markBluevineChecking(false);
      }
      if (state.tab === 'fin') renderFinance();
      if (finState.bvPanelOpen) openBluevinePanel();
      try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (eFin) { /* old browser */ }
      if (window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
    }
    function tick() {
      finState.pollTimer = null;
      if (finState.bvCancelled) {
        finishQuietPoll();
        return;
      }
      finState.pollLeft -= 1;
      var pin = getRelayPin();
      if (!pin) {
        finishQuietPoll();
        return;
      }
      try { if (window.BlackRamRelayCache && BlackRamRelayCache.bust) BlackRamRelayCache.bust(); } catch (eBust) { /* ignore */ }
      fetch(RELAY_URL + '/plaid/status', {
        method: 'GET',
        headers: { 'X-App-Pin': pin },
        cache: 'no-store'
      }).then(function (stResp) {
        return stResp.json().catch(function () { return null; }).then(function (st) {
          if (finState.bvCancelled) return;
          if (stResp.ok && st && st.ok !== false) {
            finState.plaidStatus = st;
            if (finState.data) finState.refresh = finAttachRefresh(finState.data, finState.refresh, st);
          }
          var statusIso = (st && (st.verified_at || st.bank_as_of || (st.account && (st.account.verified_at || st.account.as_of)))) || '';
          if (finVerifiedAdvanced(prevIso, statusIso) || finVerifiedAdvanced(prevIso, finBankAsOf(finState.data))) {
            return fetchFinance(true).then(function () {
              if (finState.bvCancelled) return;
              markBvAutoOk();
              if (!finState.bvQuiet) {
                finState.refreshMsg = 'Updated';
                finBvToast('Updated', 'ok', null, 3200);
              }
              finishQuietPoll();
            });
          }
          return fetchFinance(true).then(function () {
            if (finState.bvCancelled) return;
            if (finVerifiedAdvanced(prevIso, finBankAsOf(finState.data))) {
              markBvAutoOk();
              if (!finState.bvQuiet) {
                finState.refreshMsg = 'Updated';
                finBvToast('Updated', 'ok', null, 3200);
              }
              finishQuietPoll();
              return;
            }
            if (finState.pollLeft <= 0) {
              markBvAutoOk();
              finishQuietPoll();
              return;
            }
            finState.pollTimer = setTimeout(tick, bvPlaidPollMs());
          });
        });
      }).catch(function () {
        if (finState.bvCancelled) return;
        if (finState.pollLeft <= 0) {
          finishQuietPoll();
          return;
        }
        finState.pollTimer = setTimeout(tick, bvPlaidPollMs());
      });
    }
    finState.pollTimer = setTimeout(tick, bvPlaidPollMs());
  }
  function finAsOfLine(d) {
    return '<div class="fin-bv-status">' + finBankAccuracyHtml(d) + '</div>';
  }
  function finRefreshBlock(d) {
    var inFlight = finRefreshInFlight(d);
    var msg = finSafeRefreshMsg(finState.refreshMsg);
    if (!msg && finNeedsReconnect(d)) msg = '';
    if (!msg && finRefreshError(finRefreshOf(d))) msg = finRefreshError(finRefreshOf(d));
    if (!msg && inFlight) msg = 'Checking Bluevine...';
    var errish = msg && /could not|failed|offline|not refreshed|reconnect|timed out|error/i.test(msg);
    var bvBusy = !!(finState.refreshBusy || inFlight);
    return '<div class="fin-refresh-row"><button type="button" class="btn btn-secondary btn-sm fin-bv-btn' + (bvBusy ? ' is-checking' : '') + '" id="fin-bv-refresh"' +
      (bvBusy ? ' aria-busy="true" aria-label="Tap again to cancel" title="Tap again to cancel"' : '') + '>' +
      (bvBusy ? 'Tap again to cancel' : 'Refresh Bluevine') + '</button>' +
      (msg ? '<span class="fin-refresh-msg' + (errish ? ' fin-refresh-login' : '') + '" role="status">' + esc(msg) + '</span>' : '') + '</div>';
  }
  function finBvBusy() {
    return !!(finState.refreshBusy || finState.plaidQuietPoll || finRefreshInFlight(finState.data));
  }
  function finBvLogoHtml(extraClass) {
    return '<button type="button" class="fin-bv-logo' + (extraClass ? ' ' + extraClass : '') +
      '" data-bv-check="1" aria-label="Open Bluevine balance and transactions" title="Open Bluevine balance and transactions">' +
      '<svg class="fin-bv-mark" viewBox="0 0 78 16" aria-hidden="true" focusable="false">' +
      '<text x="0" y="13" fill="currentColor" font-family="Archivo, system-ui, sans-serif" font-size="14" font-weight="700" letter-spacing="-0.4">bluevine</text></svg>' +
      '<span class="fin-bv-spin" aria-hidden="true"></span></button>';
  }
  function promptFinancePin() {
    if (state.tab !== 'fin') showTab('fin');
    else renderFinance();
    var pinEl = $('fin-pin');
    if (pinEl) {
      try { pinEl.focus(); } catch (err) { /* ignore */ }
    }
    finBvToast('Enter the app PIN to check Bluevine', 'err', null, 5000);
  }
  function markBluevineChecking(on) {
    document.querySelectorAll('[data-bv-check]').forEach(function (btn) {
      btn.classList.remove('is-checking');
      btn.removeAttribute('aria-busy');
      btn.setAttribute('aria-label', 'Open Bluevine balance and transactions');
      btn.setAttribute('title', 'Open Bluevine balance and transactions');
    });
    ['fin-bv-refresh', 'bv-panel-refresh'].forEach(function (id) {
      var bvBtn = $(id);
      if (!bvBtn) return;
      bvBtn.disabled = false;
      bvBtn.classList.toggle('is-checking', !!on);
      if (on) {
        bvBtn.setAttribute('aria-busy', 'true');
        bvBtn.setAttribute('aria-label', 'Tap again to cancel');
        bvBtn.setAttribute('title', 'Tap again to cancel');
        bvBtn.textContent = 'Tap again to cancel';
      } else if (!finBvBusy()) {
        bvBtn.removeAttribute('aria-busy');
        bvBtn.setAttribute('aria-label', 'Refresh Bluevine');
        bvBtn.removeAttribute('title');
        bvBtn.textContent = 'Refresh Bluevine';
      }
    });
  }
  function cancelBluevineRefresh() {
    abortOp('bv');
    abortOp('fin');
    stopBluevinePoll();
    finState.refreshBusy = false;
    finState.bvAutoBusy = false;
    finState.bvQuiet = false;
    finState.plaidQuietPoll = false;
    paintBvAutoRefreshing(false);
    finState.loading = false;
    finState.bvCancelled = true;
    finState.refreshMsg = 'Cancelled';
    markBluevineChecking(false);
    finBvToast('Cancelled', '', null, 2400);
    if (state.tab === 'fin') renderFinance();
    if (finState.bvPanelOpen) openBluevinePanel();
  }
  function finPanelData() {
    if (finState.data) return finState.data;
    try {
      var c = sessionStorage.getItem(FIN_SESSION_KEY);
      if (!c) return null;
      var d = JSON.parse(c);
      if (window.BlackRamBillWaterfall && window.BlackRamBillWaterfall.applyPublicDue) d = window.BlackRamBillWaterfall.applyPublicDue(d);
      return d;
    } catch (e) { return null; }
  }
  function bluevineTxRows(d) {
    var rows = ((d && d.transactions) || []).slice().sort(function (a, b) {
      var da = String((a && a.date) || ''), db = String((b && b.date) || '');
      if (da === db) return 0;
      return da < db ? 1 : -1;
    });
    if (!rows.length) return '<p class="bv-panel-empty">No transactions on this pull.</p>';
    return '<ul class="bv-panel-tx">' + rows.map(function (t) {
      var pending = finTxPending(t);
      var pos = Number(t.amount) >= 0;
      return '<li class="bv-panel-tx-row' + (pending ? ' is-pending' : '') + '">' +
        '<span class="bv-panel-tx-date">' + esc(finDayShort(t.date)) + '</span>' +
        '<span class="bv-panel-tx-desc">' + esc(t.desc || 'Transaction') + (pending ? ' <span class="fin-chip fin-chip-posting">Pending</span>' : '') + '</span>' +
        '<b class="bv-panel-tx-amt ' + (pos ? 'pos' : 'neg') + '">' + (pos ? '+' : '') + finMoney(t.amount, true) + '</b></li>';
    }).join('') + '</ul>';
  }
  function openBluevinePanel() {
    var T = tl();
    if (!T) return;
    finState.bvPanelOpen = true;
    var pin = getRelayPin();
    var d = finPanelData();
    if (!pin || finState.error === 'nopin' || finState.error === 'wrongpin' || !d || !d.account) {
      T.open({
        title: 'Bluevine',
        sub: 'Balance and latest transactions',
        body: '<form id="bv-panel-pin" class="bv-panel-pin" autocomplete="off">' +
          '<p class="bv-panel-note">' + (finState.error === 'wrongpin' ? 'Wrong PIN. Try again.' : 'Enter the app PIN to see the live Bluevine balance and latest transactions.') + '</p>' +
          '<input id="bv-panel-pin-input" type="password" inputmode="numeric" autocomplete="current-password" placeholder="App PIN" aria-label="App PIN" />' +
          '<button type="submit" class="btn primary">Unlock</button></form>',
        bind: function (body) {
          var form = body.querySelector('#bv-panel-pin');
          if (!form) return;
          form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            var v = ((body.querySelector('#bv-panel-pin-input') || {}).value || '').trim();
            if (!v) return;
            setRelayPin(v);
            finState.error = '';
            fetchFinance(true).then(function () {
              if (window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
              if (finState.bvPanelOpen) openBluevinePanel();
            });
          });
          var inp = body.querySelector('#bv-panel-pin-input');
          if (inp) { try { inp.focus(); } catch (e) { /* ignore */ } }
        }
      });
      if (pin && !d) fetchFinance(true).then(function () { if (finState.bvPanelOpen) openBluevinePanel(); });
      return;
    }
    var acct = d.account || {};
    var avail = finAvail(acct), posted = finPosted(acct);
    var afterAch = finUnreflectedAch(d);
    var busy = finBvBusy();
    var panelSub = 'Available ' + finMoney(avail, true);
    if (afterAch.total > 0.004) panelSub += '<br>' + finMoney(afterAch.after, true) + ' after ' + finMoney(afterAch.total, true) + ' ACH out';
    var body = '<div class="bv-panel" id="bv-panel">' +
      '<div class="bv-panel-bals">' +
      '<div><span>Available</span><b>' + finMoney(avail, true) + '</b></div>' +
      '<div><span>Posted</span><b>' + (posted != null ? finMoney(posted, true) : finMoney(avail, true)) + '</b></div>' +
      '</div>' +
      finAfterAchHtml(d, 'bv-panel-after') +
      '<div class="bv-panel-status">' + finBankAccuracyHtml(d) + '</div>' +
      finReconnectHtml(d, 'bv-panel-reconnect') +
      '<div class="fin-refresh-row"><button type="button" class="btn btn-secondary btn-sm fin-bv-btn' + (busy ? ' is-checking' : '') + '" id="bv-panel-refresh"' +
      (busy ? ' aria-busy="true" aria-label="Tap again to cancel" title="Tap again to cancel"' : ' aria-label="Refresh Bluevine"') + '>' +
      (busy ? 'Tap again to cancel' : 'Refresh Bluevine') + '</button>' +
      (finSafeRefreshMsg(finState.refreshMsg) ? '<span class="fin-refresh-msg" role="status">' + esc(finSafeRefreshMsg(finState.refreshMsg)) + '</span>' : '') + '</div>' +
      '<h3 class="bv-panel-h">Latest transactions</h3>' + bluevineTxRows(d) + '</div>';
    T.open({
      title: 'Bluevine',
      sub: panelSub,
      body: body,
      bind: function (pane) {
        var btn = pane.querySelector('#bv-panel-refresh');
        if (!btn) return;
        btn.addEventListener('click', function () {
          if (finBvBusy()) { cancelBluevineRefresh(); return; }
          requestBluevineRefresh();
        });
      }
    });
  }
  function checkBluevineBalance(ev) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    openBluevinePanel();
  }
  function bindBluevineLogo() {
    if (document.documentElement.getAttribute('data-bv-logo-bound') === '1') return;
    document.documentElement.setAttribute('data-bv-logo-bound', '1');
    document.addEventListener('click', function (e) {
      var recon = e.target && e.target.closest ? e.target.closest('[data-bv-reconnect]') : null;
      if (recon) {
        openBluevineReconnect(e);
        return;
      }
      var btn = e.target && e.target.closest ? e.target.closest('[data-bv-check]') : null;
      if (!btn) return;
      if (window.BlackRamTiles && window.BlackRamTiles.isOpen && window.BlackRamTiles.isOpen()) return;
      checkBluevineBalance(e);
    }, true);
    document.addEventListener('blackram:financials', function () {
      if (finState.bvPanelOpen && window.BlackRamTiles && BlackRamTiles.isOpen && BlackRamTiles.isOpen()) openBluevinePanel();
    });
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('[data-tl-close]')) finState.bvPanelOpen = false;
    });
    document.addEventListener('blackram:sheet-close', function () { finState.bvPanelOpen = false; });
  }
  function finRefreshFailMessage(j, respStatus) {
    var r = finPickRefresh(j) || (j && j.refresh) || null;
    if (respStatus === 409 || finPayloadNeedsReconnect(j) || finNeedsReconnect({ bv_refresh: r })) {
      return 'Bluevine needs reconnecting';
    }
    return finPlainMessage(j && j.error, '') ||
      finPlainMessage(r && r.user_message, '') ||
      finPlainMessage(r && r.error, '') ||
      'Could not refresh the Bluevine balance.';
  }
  function bvAutoOkAt() {
    try { return Number(localStorage.getItem(BV_AUTO_OK_KEY) || 0) || 0; } catch (e) { return 0; }
  }
  function markBvAutoOk() {
    try { localStorage.setItem(BV_AUTO_OK_KEY, String(Date.now())); } catch (e) { /* private mode */ }
  }
  function bvAutoThrottled() {
    var t = bvAutoOkAt();
    return !!(t && Date.now() - t < BV_AUTO_THROTTLE_MS);
  }
  function bvForegroundMs() {
    try {
      var n = Number(window.__BR_BV_FOREGROUND_MS);
      if (n > 0) return n;
    } catch (e) { /* ignore */ }
    return BV_FOREGROUND_MS;
  }
  function bvForegroundDue() {
    if (!bvHiddenAt) return false;
    return Date.now() - bvHiddenAt > bvForegroundMs();
  }
  function paintBvAutoRefreshing(on) {
    try { document.documentElement.classList.toggle('bv-auto-refreshing', !!on); } catch (e) { /* ignore */ }
  }
  function restoreFinCache() {
    if (finState.data) return finState.data;
    try {
      var c = sessionStorage.getItem(FIN_SESSION_KEY);
      if (!c || finState.error === 'wrongpin') return null;
      var d = sanitizeFinancials(JSON.parse(c));
      if (window.BlackRamBillWaterfall && window.BlackRamBillWaterfall.applyPublicDue) d = window.BlackRamBillWaterfall.applyPublicDue(d);
      finState.data = d;
      if (d && d.bv_refresh) finState.refresh = d.bv_refresh;
      return d;
    } catch (e) { return null; }
  }
  function showCachedBluevine() {
    restoreFinCache();
    if (!finState.data) return;
    try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (e) { /* old browser */ }
    if (window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
    if (state.tab === 'fin') renderFinance();
  }
  function finishBvAutoUi() {
    finState.bvAutoBusy = false;
    finState.bvQuiet = false;
    paintBvAutoRefreshing(false);
  }
  function maybeAutoBluevineRefresh(opts) {
    try {
      if (document.visibilityState === 'hidden') return;
    } catch (e) { /* ignore */ }
    var pin = getRelayPin();
    if (!pin) return;
    if (opts && opts.foreground && !bvForegroundDue()) {
      repaintBankFreshness();
      return;
    }
    showCachedBluevine();
    if (!finState.data) fetchFinance(true);
    requestBluevineRefresh({ auto: true });
  }
  function postBankSync(pin, force, signal) {
    var body = { pin: pin };
    if (force) body.force_refresh = true;
    return fetch(RELAY_URL + '/plaid/sync', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), cache: 'no-store',
      signal: signal
    }).then(function (resp) {
      if (resp.status !== 404 && resp.status !== 405) return resp;
      return fetch(RELAY_URL + '/bluevine-refresh', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), cache: 'no-store',
        signal: signal
      });
    });
  }
  function requestBluevineRefresh(opts) {
    var auto = !!(opts && opts.auto);
    var pin = getRelayPin();
    if (auto) {
      if (!pin) return;
      if (finState.refreshBusy || finState.bvAutoBusy) return;
      if (finRefreshInFlight(finState.data) && finState.refreshBusy) return;
      if (bvAutoThrottled()) return;
    } else {
      if (finState.bvAutoBusy && !finState.refreshBusy) {
        finState.bvQuiet = false;
        finState.refreshBusy = true;
        finState.refreshMsg = 'Checking Bluevine...';
        finBvToast('Checking Bluevine balance...', 'busy');
        markBluevineChecking(true);
        paintBvAutoRefreshing(true);
        if (state.tab === 'fin') renderFinance();
        if (finState.bvPanelOpen) openBluevinePanel();
        return;
      }
      if (finState.refreshBusy || finState.plaidQuietPoll || (finRefreshInFlight(finState.data) && !(opts && opts.checking))) {
        cancelBluevineRefresh();
        return;
      }
      if (!pin) { promptFinancePin(); return; }
    }
    finState.bvCancelled = false;
    if (auto) {
      finState.bvAutoBusy = true;
      finState.bvQuiet = true;
      paintBvAutoRefreshing(true);
    } else {
      finState.refreshBusy = true; finState.refreshMsg = 'Checking Bluevine...';
      finBvToast('Checking Bluevine balance...', 'busy');
      markBluevineChecking(true);
    }
    if (!auto && state.tab === 'fin') renderFinance();
    if (!auto && finState.bvPanelOpen) openBluevinePanel();
    var bvCtrl = newAbort('bv');
    var beforeIso = finBankAsOf(finState.data);
    var force = finBankNeedsForce(finState.data);
    postBankSync(pin, force, bvCtrl ? bvCtrl.signal : undefined).then(function (resp) {
      return resp.json().catch(function () { return null; }).then(function (j) {
        if (finState.bvCancelled) return;
        var refresh = finPickRefresh(j);
        if (refresh) {
          finState.refresh = refresh;
          if (finState.data) finAttachRefresh(finState.data, refresh, finState.plaidStatus);
        }
        if (resp.status === 409 || finPayloadNeedsReconnect(j)) {
          finState.refresh = finAttachRefresh(finState.data || {}, Object.assign({}, refresh || {}, {
            needs_reconnect: true,
            status: (refresh && refresh.status) || 'needs_login',
            reconnect_url: (j && j.reconnect_url) || (refresh && refresh.reconnect_url) || '',
            user_message: 'Bluevine needs reconnecting'
          }), finState.plaidStatus);
        }
        if (resp.ok && j && j.ok) {
          try { if (window.BlackRamRelayCache && BlackRamRelayCache.bust) BlackRamRelayCache.bust(); } catch (eBust) { /* ignore */ }
          return fetchFinance(true).then(function () {
            if (finState.bvCancelled) return;
            if (finNeedsReconnect(finState.data)) {
              finState.refreshMsg = '';
              if (!finState.bvQuiet) finBvToast('Bluevine needs reconnecting', 'err', null, 9000);
            } else if (j.refresh_requested === true && !finVerifiedAdvanced(beforeIso, finBankAsOf(finState.data))) {
              if (!finState.bvQuiet) finState.refreshMsg = 'Checking Bluevine...';
              startPlaidStatusPoll(beforeIso);
            } else if (finRefreshInFlight(finState.data) && !finRefreshDone(finState.data)) {
              if (!finState.bvQuiet) finState.refreshMsg = 'Checking Bluevine...';
              startBluevinePoll();
            } else {
              markBvAutoOk();
              if (!finState.bvQuiet) {
                finMarkUpdatedIfDone(finState.data, finState.refresh);
                finState.refreshMsg = 'Updated';
                finBvToast('Updated', 'ok', null, 3200);
              }
            }
          });
        }
        var err = finRefreshFailMessage(j, resp.status);
        if (finState.bvQuiet) {
          if (err === 'Bluevine needs reconnecting' && finState.data) {
            finAttachRefresh(finState.data, Object.assign({}, finState.refresh || {}, {
              needs_reconnect: true,
              status: 'needs_login',
              reconnect_url: (j && j.reconnect_url) || '',
              user_message: 'Bluevine needs reconnecting'
            }), finState.plaidStatus);
          }
          finState.refreshMsg = '';
          return;
        }
        if (err === 'Bluevine needs reconnecting') {
          finState.refreshMsg = '';
          finBvToast(err, 'err', null, 9000);
        } else {
          finState.refreshMsg = err;
          finBvToast(err, 'err', 'fin-bv-refresh', 9000);
        }
      });
    }).catch(function (err) {
      if (finState.bvCancelled || isAbortErr(err)) return;
      if (finState.bvQuiet) {
        finState.refreshMsg = '';
        return;
      }
      finState.refreshMsg = 'Offline. Could not refresh the Bluevine balance.';
      finBvToast(finState.refreshMsg, 'err', 'fin-bv-refresh', 9000);
    }).then(function () {
      if (finState.bvCancelled) return;
      var polling = !!finState.pollTimer;
      if (finState.bvQuiet && !polling) finishBvAutoUi();
      else if (finState.bvAutoBusy || finState.bvQuiet || polling) paintBvAutoRefreshing(true);
      if (!finState.bvQuiet) {
        if (polling) {
          finState.refreshBusy = true;
          markBluevineChecking(true);
        } else {
          finState.refreshBusy = false;
          markBluevineChecking(finBvBusy());
        }
      }
      if (state.tab === 'fin') renderFinance();
      if (finState.bvPanelOpen) openBluevinePanel();
      try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (e) { /* old browser */ }
      if (window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
    });
  }

  function fetchFinance(force) {
    var pin = getRelayPin();
    if (!pin) { finState.error = 'nopin'; renderFinance(); return Promise.resolve(); }
    if (finState.loading) {
      if (force) finState.refetchQueued = true;
      return finState.fetchPromise || Promise.resolve();
    }
    if (!force && finState.data && Date.now() - finState.fetchedAt < 60000) {
      var r = finState.refresh;
      var syncAt = r && (r.synced_at || r.finished_at) ? Date.parse(r.synced_at || r.finished_at) : 0;
      if (!(r && (r.status === 'requested' || r.status === 'running' || r.status === 'syncing')) && !(syncAt && syncAt > finState.fetchedAt)) return Promise.resolve();
    }
    finState.loading = true;
    finState.finCancelled = false;
    if (force) {
      try { if (window.BlackRamRelayCache && BlackRamRelayCache.bust) BlackRamRelayCache.bust(); } catch (eForceBust) { /* ignore */ }
    }
    if (!finState.data) renderFinance();
    var finCtrl = newAbort('fin');
    finState.fetchPromise = fetch(RELAY_URL + '/financials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pin }),
      cache: 'no-store',
      signal: finCtrl ? finCtrl.signal : undefined
    }).then(function (resp) {
      return resp.json().catch(function () { return null; }).then(function (j) {
        if (finState.finCancelled) return;
        if (resp.ok && j && j.ok && j.data) {
          j.data = sanitizeFinancials(j.data);
          var data = (window.BlackRamBillWaterfall && window.BlackRamBillWaterfall.applyPublicDue) ? window.BlackRamBillWaterfall.applyPublicDue(j.data) : j.data;
          var refresh = finPickRefresh(j) || data.bv_refresh || null;
          finState.refresh = finAttachRefresh(data, refresh, finState.plaidStatus);
          finState.data = data; finState.error = ''; finState.fetchedAt = Date.now();
          return fetch(RELAY_URL + '/plaid/status', {
            method: 'GET',
            headers: { 'X-App-Pin': pin },
            cache: 'no-store',
            signal: finCtrl ? finCtrl.signal : undefined
          }).then(function (stResp) {
            return stResp.json().catch(function () { return null; }).then(function (st) {
              if (finState.finCancelled) return;
              if (stResp.ok && st && st.ok !== false) {
                finState.plaidStatus = st;
                finState.refresh = finAttachRefresh(finState.data, finState.refresh, st);
              }
              if (finRefreshInFlight(finState.data) && !finState.bvCancelled && (finState.refreshBusy || finState.bvAutoBusy)) startBluevinePoll();
              try { sessionStorage.setItem(FIN_SESSION_KEY, JSON.stringify(finState.data)); } catch (e) { /* ignore */ }
            });
          }).catch(function () {
            try { sessionStorage.setItem(FIN_SESSION_KEY, JSON.stringify(finState.data)); } catch (e) { /* ignore */ }
          });
        } else if (resp.status === 401) {
          finState.error = 'wrongpin'; finState.data = null;
          try { sessionStorage.removeItem(FIN_SESSION_KEY); } catch (e) { /* ignore */ }
        } else {
          if (finPayloadNeedsReconnect(j) || resp.status === 409) {
            finState.error = '';
            if (finState.data) finAttachRefresh(finState.data, Object.assign({}, finPickRefresh(j) || {}, { needs_reconnect: true, status: 'needs_login', reconnect_url: (j && j.reconnect_url) || '' }), finState.plaidStatus);
          } else {
            finState.error = finPlainMessage(j && j.error, '') || 'Could not load the Bluevine balance.';
          }
        }
      });
    }).catch(function (err) {
      if (finState.finCancelled || isAbortErr(err)) return;
      finState.error = 'Offline - showing last copy if any.';
    }).then(function () {
      if (finState.finCancelled) return;
      finState.loading = false;
      if (finState.refetchQueued) {
        finState.refetchQueued = false;
        return fetchFinance(true);
      }
      if (finState.awaitingReconnect && finState.data && !finNeedsReconnect(finState.data)) {
        finState.awaitingReconnect = false;
        if (finRefreshDone(finState.data) || !finBankStaleFlag(finState.data)) finState.refreshMsg = 'Updated';
      }
      if (state.tab === 'fin') renderFinance();
      if (state.tab === 'fuel' && window.BlackRamFuelPay && window.BlackRamFuelPay.render) window.BlackRamFuelPay.render();
      renderCallSheetDispatch();
      try { document.dispatchEvent(new CustomEvent('blackram:financials')); } catch (err) { /* old browser */ }
      if (finState.bvPanelOpen) openBluevinePanel();
    });
    return finState.fetchPromise;
  }
  function pickupFinancialsAfterReturn() {
    if (!getRelayPin()) return;
    try { if (window.BlackRamRelayCache && BlackRamRelayCache.bust) BlackRamRelayCache.bust(); } catch (e) { /* ignore */ }
    fetchFinance(true);
  }
  function cancelFinanceRefresh() {
    abortOp('fin');
    finState.finCancelled = true;
    finState.loading = false;
    var rf = $('fin-refresh');
    if (rf) { rf.classList.remove('br-busy'); rf.removeAttribute('aria-busy'); rf.textContent = 'Refresh'; }
    finBvToast('Cancelled', '', null, 2400);
    if (state.tab === 'fin') renderFinance();
  }

  var PIN_LOCK_ICON = '<div class="pin-lock-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></g></svg></div>';

  function finPinForm(msg) {
    return '<section class="fin-card fin-lock pin-lock">' + PIN_LOCK_ICON +
      '<h3>Finance is locked</h3><p class="fin-sub">' + esc(msg) + '</p>' +
      '<form id="fin-pin-form" class="fin-pin-row" autocomplete="off">' +
      '<input id="fin-pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="btn primary">Unlock</button></form>' +
      '<p class="pin-lock-note">One PIN unlocks Finance, Accounting, Daily PDFs and receipts on this phone.</p></section>';
  }

  function finChart(proj, range) {
    var base = proj.base.slice(0, range + 1);
    var alt = (proj.if_paid || []).slice(0, range + 1);
    var box = chartBox(340, 190, liveChartW('fin', '#fin-root', 36), 260);
    var W = box.w, H = box.h, L = W > 700 ? 72 : 44, R = 12, T = 16, B = 28;
    var vals = base.map(function (p) { return p[1]; }).concat(alt.map(function (p) { return p[1]; })).concat([0, proj.start]);
    var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
    var pad = (max - min) * 0.08 || 100; max += pad; min -= pad;
    var n = base.length - 1;
    function x(i) { return L + (W - L - R) * (i / n); }
    function y(v) { return T + (H - T - B) * (1 - (v - min) / (max - min)); }
    function path(series) {
      // step line: balance holds until the next event
      var d = '';
      series.forEach(function (p, i) {
        if (i === 0) d += 'M' + x(0).toFixed(1) + ' ' + y(p[1]).toFixed(1);
        else d += 'H' + x(i).toFixed(1) + 'V' + y(p[1]).toFixed(1);
      });
      return d;
    }
    var grid = '';
    var steps = 4;
    for (var g = 0; g <= steps; g++) {
      var v = min + (max - min) * g / steps;
      grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="fin-grid"/>' +
        '<text x="' + (L - 4) + '" y="' + (y(v) + 3).toFixed(1) + '" class="fin-axis" text-anchor="end">' + finMoney(Math.round(v / 100) * 100).replace('$', '$') + '</text>';
    }
    var zero = '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" class="fin-zero"/>';
    var below = '<rect x="' + L + '" y="' + y(0).toFixed(1) + '" width="' + (W - L - R) + '" height="' + Math.max(0, (H - B) - y(0)).toFixed(1) + '" class="fin-red-zone"/>';
    var ticks = '';
    [0, Math.round(n / 3), Math.round(2 * n / 3), n].forEach(function (i) {
      ticks += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" class="fin-axis" text-anchor="' + (i === 0 ? 'start' : i === n ? 'end' : 'middle') + '">' + finDay(base[i][0]) + '</text>';
    });
    var dots = '';
    (proj.events || []).forEach(function (e) {
      var i = finDaysFrom(e.date, base[0][0]);
      if (i < 0 || i > n) return;
      dots += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(base[i][1]).toFixed(1) + '" r="3" class="fin-dot"/>';
    });
    var lowIdx = 0;
    base.forEach(function (p, i) { if (p[1] < base[lowIdx][1]) lowIdx = i; });
    var lp = base[lowIdx];
    var lx = x(lowIdx), ly = y(lp[1]);
    var anchor = lx > W - 160 ? 'end' : 'start';
    var lowX = anchor === 'end' ? lx - 12 : lx + 14;
    var lowY = ly - 18;
    if (lowY < T + 14) lowY = Math.min(H - B - 6, ly + 20);
    if (lowY > H - B - 4) lowY = H - B - 4;
    var low = '<circle cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="5" class="fin-low"/>' +
      '<text x="' + lowX.toFixed(1) + '" y="' + lowY.toFixed(1) + '" class="fin-low-label" text-anchor="' + anchor + '">Low ' + finMoney(lp[1]) + ' ' + finDay(lp[0]) + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="fin-svg" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Projected bank balance next ' + range + ' days">' +
      below + grid + zero + ticks +
      (alt.length ? '<path d="' + path(alt) + '" class="fin-line-alt"/>' : '') +
      '<path d="' + path(base) + '" class="fin-line"/>' + dots + low + '</svg>';
  }

  function finStatusChip(s) {
    var raw = cleanPayCopy(s);
    var key = String(s == null ? '' : s).toLowerCase().replace(/[\s-]+/g, '_');
    var map = { due: 'Due', overdue: 'Overdue', paid: 'Paid', paid_short: 'Paid', short: 'Paid', withheld: 'Withheld', 'date?': 'date?', unpaid: 'Unpaid', received: 'Received', posting: 'Posting' };
    var label = map[key] || raw;
    if (/short/i.test(label) && !/short tax|short haul|short bed/i.test(label)) label = 'Paid';
    return '<span class="fin-chip fin-chip-' + esc(String(key === 'short' || key === 'paid_short' ? 'paid' : s).replace('?', 'q')) + '">' + esc(label) + '</span>';
  }

  function financeIncoming() {
    var T = window.BlackRamToday;
    return (T && T.incomingHtml) ? T.incomingHtml() : '';
  }
  function renderFinance() {
    var root = $('fin-root');
    if (!root) return;
    var d = finState.data;
    if (!d) {
      try { var c = sessionStorage.getItem(FIN_SESSION_KEY); if (c && finState.error !== 'wrongpin') { d = sanitizeFinancials(JSON.parse(c)); if (window.BlackRamBillWaterfall && window.BlackRamBillWaterfall.applyPublicDue) d = window.BlackRamBillWaterfall.applyPublicDue(d); finState.data = d; if (d && d.bv_refresh) finState.refresh = d.bv_refresh; } } catch (e) { d = null; }
    }
    if (!d) {
      if (finState.error === 'nopin') root.innerHTML = finPinForm('Enter the app PIN to see the bank balance, bills and cash-flow projection.') + financeIncoming();
      else if (finState.error === 'wrongpin') root.innerHTML = finPinForm('Wrong PIN. Try again.') + financeIncoming();
      else if (finState.error) root.innerHTML = '<p class="fine">' + esc(finState.error) + '</p>' + financeIncoming();
      else root.innerHTML = loadingSkeletonHtml('Loading financials') + financeIncoming();
      bindFinance();
      return;
    }
    var today = String(d.as_of).slice(0, 10);
    var acct = d.account || {};
    var proj = d.projection;
    var range = finState.range;
    var low = range === 60 ? proj.low60 : proj.low30;

    var avail = finAvail(acct), posted = finPosted(acct);
    var afterAch = finUnreflectedAch(d);
    var balAria = 'Bank balance ' + finMoney(avail, true);
    if (afterAch.total > 0.004) balAria += '. ' + finMoney(afterAch.after, true) + ' after ' + finMoney(afterAch.total, true) + ' ACH out';
    var bal = '<section class="fin-card fin-balance tl-tap tl-chev tl-chev-top"' + tlAttrs('fin', 'bal', balAria + '. Show transactions') + '>' +
      '<div class="fin-bank-head">' + finBvLogoHtml() +
      '<div class="fin-kicker">' + esc(acct.bank + ' ' + acct.name) + ' ...' + esc(acct.last4) + '</div></div>' +
      '<div class="fin-big">' + finMoney(avail, true) + '</div>' +
      '<div class="fin-sub">Available</div>' +
      ((posted != null && Math.abs(posted - avail) > 0.004) ? '<div class="fin-posted-line">Posted ' + finMoney(posted, true) + '</div>' : '') +
      finAfterAchHtml(d) +
      finAsOfLine(d) +
      finReconnectHtml(d) +
      '<div class="fin-mini-row">' +
      '<span class="fin-owed-link" data-tl="fin" data-tl-arg="owed" role="button" tabindex="0" aria-label="Owed to us. Show money coming in"><span>Owed to us</span><b class="pos">' + finMoney(loadIncomePendingTotal(d), true) + '</b></span>' +
      ((d.off_bank || []).map(function (o) { return '<span>' + esc(o.label) + ' <b>' + finMoney(o.amount) + '</b></span>'; }).join('')) +
      '</div></section>' + finRefreshBlock(d);

    var calls = '<div class="fin-callouts">' + (d.callouts || []).map(function (c, ci) {
      var ck = /owed to us/i.test(c.text) ? 'owed' : (/^bills /i.test(c.text) ? 'bills' : 'proj:' + ci);
      return '<div class="fin-call fin-call-' + esc(c.tone) + ' tl-tap tl-chev tl-chev-top"' + tlAttrs('fin', ck, c.text + '. Show details') + '><b>' + esc(c.text) + '</b><span>' + esc(c.sub || '') + '</span></div>';
    }).join('') + '</div>';

    var chart = '<section class="fin-card"><div class="fin-head"><div class="fin-kicker">Cash projection</div>' +
      '<div class="fin-seg" role="group" aria-label="Range">' +
      '<button type="button" data-fin-range="30" aria-pressed="' + (range === 30) + '">30d</button>' +
      '<button type="button" data-fin-range="60" aria-pressed="' + (range === 60) + '">60d</button></div></div>' +
      finChart(proj, range) +
      '<div class="fin-legend"><span><i class="lg-base"></i>Bills only</span><span><i class="lg-alt"></i>' + esc(proj.if_paid_note || 'If unpaid loads pay') + '</span></div>' +
      '<div class="fin-sub">Low in ' + range + 'd: <b class="' + (low.balance < 0 ? 'neg' : 'pos') + '">' + finMoney(low.balance) + '</b> on ' + finDay(low.date) + ' | no new loads counted</div>' +
      (proj.start_note ? '<div class="fin-sub fin-adj">Start ' + finMoney(proj.start, true) + ' ' + esc(proj.start_note) + '</div>' : '') +
      '</section>';

    var bills = (d.bills || []).slice().sort(function (a, b) {
      var ap = a.status === 'paid' ? 1 : 0, bp = b.status === 'paid' ? 1 : 0;
      if (ap !== bp) return ap - bp;
      if (!a.next !== !b.next) return a.next ? -1 : 1;
      if (a.next && b.next && a.next !== b.next) return a.next < b.next ? -1 : 1;
      return 0;
    }).map(function (b) {
      var dd = b.next ? finDaysFrom(b.next, today) : null;
      var when = b.next ? (finDay(b.next) + (dd != null ? ' | ' + (dd === 0 ? 'today' : dd > 0 ? dd + 'd' : -dd + 'd late') : '')) : 'date?';
      return '<li class="fin-row tl-tap tl-chev"' + tlAttrs('fin', 'bill:' + b.id, b.payee + '. Show bill details') + '><div class="fin-row-main"><b>' + esc(b.payee) + '</b>' +
        '<span class="fin-row-sub">' + esc(b.freq) + ' | ' + esc(b.from) + (b.paid_note ? ' | ' + esc(b.paid_note) : '') + (b.note ? ' | ' + esc(b.note) : '') + '</span></div>' +
        '<div class="fin-row-end"><b class="neg">' + (b.amount == null ? esc(b.amount_text || 'amount?') : finMoney(b.amount, true)) + '</b>' +
        '<span class="fin-row-sub' + (b.next && dd != null && b.status !== 'withheld' ? (dd < 0 ? ' bd-red' : dd <= 7 ? ' bd-amb' : '') : '') + '">' + esc(when) + '</span>' + finStatusChip(b.status) + '</div></li>';
    }).join('');
    var billsCard = '<section class="fin-card" id="fin-bills"><div class="fin-kicker">Bills</div><ul class="fin-list">' + bills + '</ul></section>';

    var inc = (d.income || []).map(function (i) {
      var when = incWhen(i);
      return '<li class="fin-row tl-tap tl-chev"' + tlAttrs('fin', 'inc:' + i.id, i.payer + '. Show details') + '><div class="fin-row-main"><b>' + esc(i.payer) + '</b>' +
        '<span class="fin-row-sub">' + esc(incRowSub(i, today)) + '</span></div>' +
        '<div class="fin-row-end"><b class="pos">+' + finMoney(i.amount, true) + '</b>' + (when ? '<span class="fin-row-sub">' + esc(when) + '</span>' : '') + finStatusChip(i.status) + '</div></li>';
    }).join('');
    var incCard = '<section class="fin-card" id="fin-income"><div class="fin-kicker">Money coming in</div><ul class="fin-list">' + (inc || '<li class="fin-row">Nothing owed right now.</li>') + '</ul></section>';
    var arCard = (window.BlackRamReceivables && window.BlackRamReceivables.html) ? window.BlackRamReceivables.html(d) : '';

    var tx = (d.transactions || []).map(function (t) {
      var pos = t.amount >= 0;
      var posting = finTxPending(t);
      return '<li class="fin-tx fin-tx-' + (pos ? 'in' : 'out') + (posting ? ' fin-tx-posting' : '') + '"><span class="fin-tx-date">' + finDayShort(t.date) + '</span>' +
        '<span class="fin-tx-desc">' + esc(t.desc) + (posting ? ' <span class="fin-chip fin-chip-posting">Posting</span>' : '') + '</span>' +
        '<span class="fin-tx-amt ' + (pos ? 'pos' : 'neg') + '">' + (pos ? '+' : '') + finMoney(t.amount, true) + '</span>' +
        '<span class="fin-tx-bal' + (posting ? ' fin-tx-bal-pending' : '') + '">' + (posting ? '--' : finMoney(t.balance, true)) + '</span></li>';
    }).join('');
    var txCard = '<section class="fin-card"><div class="fin-kicker">Transactions</div>' + finAsOfLine(d) +
      '<div class="fin-tx fin-tx-head"><span>Date</span><span>What</span><span>Amount</span><span>Balance</span></div>' +
      '<ul class="fin-list">' + tx + '</ul></section>';

    var unk = (d.unknown || []).length ? '<p class="fin-foot">Need dates: ' + esc(d.unknown.join(' | ')) + '</p>' : '';
    var status = finState.loading ? '<p class="fin-foot">Refreshing...</p>' : (finState.error && finState.error !== 'nopin' ? '<p class="fin-foot">' + esc(finPlainMessage(finState.error, 'Could not load the Bluevine balance.')) + '</p>' : '');

    var Fuel = window.BlackRamFuelPay;
    var fuelKpi = (Fuel && Fuel.kpiHtml) ? Fuel.kpiHtml(d) : '';
    var fuelFlowLink = (d && d.fuel_paydown) ? '<a class="fin-fuel-flow-link" id="fin-fuel-flow-link" href="#fuel">Open Fuel</a>' : '';
    var Cash = window.BlackRamCashFlow;
    var cashCard = (Cash && Cash.html) ? Cash.html(d) : '';
    var MoneyNow = window.BlackRamMoneyNow;
    var moneyBooks = (MoneyNow && MoneyNow.financeHtml) ? MoneyNow.financeHtml(d) : '';
    root.innerHTML = bal + fuelKpi + fuelFlowLink + financeIncoming() + cashCard + moneyBooks + calls + chart + billsCard + incCard + arCard + txCard + unk + status +
      '<p class="fin-foot"><button type="button" class="linkish" id="fin-refresh">Refresh</button></p>';
    bindFinance();
    if (Fuel && Fuel.bind) Fuel.bind(root);
    if (Cash && Cash.bind) Cash.bind(root);
    syncMeasuredChart('fin', '#fin-root .fin-svg', 0, renderFinance);
  }

  function bindFinance() {
    var form = $('fin-pin-form');
    if (form) form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = ($('fin-pin') && $('fin-pin').value || '').trim();
      if (!v) return;
      setRelayPin(v);
      finState.error = '';
      finBvToast('Finance unlocked', 'ok', null, 1800);
      fetchFinance(true);
    });
    document.querySelectorAll('[data-fin-range]').forEach(function (btn) {
      btn.addEventListener('click', function () { finState.range = Number(btn.getAttribute('data-fin-range')); renderFinance(); });
    });
    var rf = $('fin-refresh');
    if (rf) rf.addEventListener('click', function () {
      if (finState.loading) { cancelFinanceRefresh(); return; }
      rf.setAttribute('aria-busy', 'true');
      rf.setAttribute('aria-label', 'Tap again to cancel');
      rf.setAttribute('title', 'Tap again to cancel');
      fetchFinance(true);
    });
    var incEl = document.getElementById('fin-incoming');
    if (incEl && !incEl.getAttribute('data-bound')) {
      incEl.setAttribute('data-bound', '1');
      incEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-td-inpay]');
        if (!b) return;
        var G = window.BlackRamGallery;
        if (G && G.open) G.open({ load_no: b.getAttribute('data-td-inpay') });
      });
    }
    var bv = $('fin-bv-refresh');
    if (bv) bv.addEventListener('click', function () {
      if (finBvBusy()) { cancelBluevineRefresh(); return; }
      requestBluevineRefresh();
    });
    bindBluevineLogo();
  }


  // ---- v51 UI shell: design-system helpers, bottom nav + More, sticky app bar ----
  function passHeadline(row) {
    if (!row) return '';
    var low = whyDropLow(row);
    var flags = ((row.fit_flags || row.flags || []).concat(row.weather_flags || []));
    if (row.reason) flags = flags.concat([row.reason]);
    function has(re) { return flags.some(function (f) { return re.test(String(f)); }); }
    if (has(/too cold at drop/i) || (weatherOn() && low != null && low <= 45)) {
      return 'Too cold at drop' + (low != null ? ' ' + low + ' F' : '');
    }
    if (has(/ice or snow/i)) return 'Ice or snow on route';
    if (has(/gusts 50/i)) return 'Gusts 50+ mph on route';
    var hard = flags.filter(function (f) { return /cannot haul/i.test(String(f)); })[0];
    if (hard) {
      var ht = String(hard).replace(/\.+$/, '');
      var hm = ht.match(/^(.*cannot haul)/i);
      return hm ? hm[1] : ht;
    }
    try {
      var w = collectWhy(row, row.loads ? { combo: true } : {});
      if (w.reasons && w.reasons[0]) return w.reasons[0];
    } catch (err) { /* ignore */ }
    return String(row.reason || '').replace(/\.+$/, '');
  }
  function wxOffHintHtml(row) {
    if (!weatherOn() || !row) return '';
    var base = String(row.base_verdict || '').toUpperCase();
    var now = String(row.verdict || '').toUpperCase();
    if (!base || base === now) return '';
    return '<span class="cs-wxoff">Weather off: ' + esc(displayVerdict(base)) + '</span>';
  }
  function wxOffHintText(row) {
    if (!weatherOn() || !row) return '';
    var base = String(row.base_verdict || '').toUpperCase();
    var now = String(row.verdict || '').toUpperCase();
    if (!base || base === now) return '';
    return 'Weather off: ' + displayVerdict(base);
  }
  function collapsedSummaryHtml(title, net, npd, row, verdict, isCombo) {
    var why = passHeadline(row);
    var v = String(verdict || 'PASS').toLowerCase();
    return '<button type="button" class="card-summary" aria-expanded="false">' +
      '<span class="cs-main"><span class="cs-title">' + esc(title) + '</span>' +
        (why ? '<span class="cs-why">' + esc(why) + '</span>' : '') +
        wxOffHintHtml(row) + '</span>' +
      '<span class="cs-nums"><b>' + (net != null ? esc(searchMoney(net)) : 'n/a') + '</b>' +
        (npd != null ? '<small>' + esc(searchMoney(npd)) + '/d</small>' : '') + '</span>' +
      '<span class="verdict-pill ' + esc(v) + '">' + esc(displayVerdict(verdict || 'PASS')) + '</span>' +
      '<span class="cs-chev" aria-hidden="true"></span>' +
      '</button>';
  }
  function comboCollapsedExtraHtml(combo) {
    var loads = (combo && combo.loads) || [];
    if (!loads.length) return '';
    return '<div class="cs-extra cc-extra">' + loads.map(function (row, i) {
      return '<div class="cc-extra-leg">' +
        '<span class="cc-legbadge">' + legLetter(i) + '</span>' +
        '<div class="cc-extra-body">' +
          '<div class="cc-extra-route">' + esc((row.origin || 'Origin') + ' to ' + (row.destination || 'Destination')) + '</div>' +
        '</div></div>';
    }).join('') + '</div>';
  }
  function noFitsBannerHtml(data, rows) {
    rows = rows || [];
    var take = 0, maybe = 0;
    rows.forEach(function (r) {
      var v = String(r.verdict || '').toUpperCase();
      if (v === 'TAKE') take++;
      else if (v === 'MAYBE') maybe++;
    });
    var fitCombo = comboPackages(data).some(function (pkg) {
      var v = String((pkg.combo && pkg.combo.verdict) || '').toUpperCase();
      return v === 'TAKE' || v === 'MAYBE';
    });
    if (take || maybe || fitCombo || !rows.length) return '';
    if ((state.searchFilter || 'all') !== 'all' && (state.searchFilter || 'all') !== 'pass') return '';
    var next = rows.slice().filter(function (r) { return String(r.verdict || '').toUpperCase() === 'PASS'; }).sort(function (a, b) {
      function rank(r) {
        var b = String(r.base_verdict || '').toUpperCase();
        return b === 'TAKE' ? 0 : (b === 'MAYBE' ? 1 : 2);
      }
      var ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      return (Number(b.net_est) || -1e9) - (Number(a.net_est) || -1e9);
    }).slice(0, 5);
    if (!next.length) return '';
    var wxFit = next.filter(function (r) {
      var b = String(r.base_verdict || '').toUpperCase();
      return b === 'TAKE' || b === 'MAYBE';
    }).length;
    var items = next.map(function (r) {
      var off = wxOffHintText(r);
      return '<li><button type="button" class="nf-jump" data-nf="' + esc(loadKey(r)) + '">' +
        '<span class="nf-lane">' + esc((r.origin || 'Origin') + ' to ' + (r.destination || 'Destination')) + '</span>' +
        '<span class="nf-net">' + (r.net_est != null ? esc(searchMoney(r.net_est)) : 'n/a') + '</span>' +
        '<span class="nf-why">' + esc(passHeadline(r) + (off ? ' | ' + off : '')) + '</span>' +
      '</button></li>';
    }).join('');
    return '<div class="no-fits" role="status">' +
      '<p class="nf-title">No fits this scan</p>' +
      '<p class="nf-sub">Take 0, Maybe 0. ' +
        (wxFit ? wxFit + ' of the next best would be Take or Maybe with Weather off.' : 'Next best by net EST:') +
      '</p>' +
      '<ol class="nf-list">' + items + '</ol></div>';
  }

  function toolFold(id, title, sub, open, body) {
    var key = 'fold_' + id;
    var isOpen = state[key] != null ? state[key] : !!open;
    if (open) isOpen = true;
    return '<details class="tool-fold" data-fold="' + esc(id) + '"' + (isOpen ? ' open' : '') + '>' +
      '<summary><span class="tf-title">' + esc(title) + '</span><span class="tf-sub">' + esc(sub || '') + '</span></summary>' +
      '<div class="tf-body">' + body + '</div></details>';
  }

  function loadingSkeletonHtml(text) {
    var card = '<div class="skel-card" aria-hidden="true"><div class="skel skel-line w60"></div>' +
      '<div class="skel-row"><div class="skel skel-block"></div><div class="skel skel-block"></div></div>' +
      '<div class="skel skel-line w80"></div></div>';
    return '<div class="loading-state" role="status" aria-live="polite"><p class="sr-only">' + esc(text || 'Loading') + '</p>' +
      card + card + card + '</div>';
  }

  function emptyStateHtml(title, sub) {
    return '<div class="empty-state" role="status">' +
      '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="6" y="10" width="36" height="28" rx="5"/><path d="M6 18h36M16 26h16M20 32h8"/></g></svg>' +
      '<p class="empty-title">' + esc(title) + '</p>' +
      (sub ? '<p class="empty-sub">' + esc(sub) + '</p>' : '') +
      '<button type="button" class="btn btn-secondary empty-reset">Show all loads</button></div>';
  }

  function stickyTopOffset() {
    var bar = document.getElementById('appbar');
    return (bar ? bar.getBoundingClientRect().height : 0) + 8;
  }

  /* v319: hubs. Every old view stays, reached from a hub sub-tab.
     v347: Action Items is its own top-level tab on the left rail / phone bar. */
  var HUBS = {
    today: { id: 'today', label: 'Today', defaultTab: 'today', groups: [] },
    actions: { id: 'actions', label: 'Action Items', defaultTab: 'actions', groups: [] },
    loads: {
      id: 'loads', label: 'Loads', defaultTab: 'gallery',
      groups: [
        { id: 'delivered', label: 'Delivered', tab: 'gallery', btn: 'tab-gallery' },
        { id: 'check', label: 'Rate Check', tab: 'check', btn: 'tab-check' },
        { id: 'searches', label: 'Load Boards', tab: 'searches', btn: 'tab-searches' },
        { id: 'docs', label: 'Reports & PDFs', defaultTab: 'reports', inner: [
          { tab: 'reports', label: 'Reports', btn: 'tab-reports' },
          { tab: 'pdfs', label: 'Daily PDFs', btn: 'tab-pdfs' }
        ]},
        { id: 'tools', label: 'Tools', defaultTab: 'stops', inner: [
          { tab: 'stops', label: 'Stops', btn: 'tab-stops' },
          { tab: 'crm', label: 'Broker CRM', btn: 'tab-crm' },
          { call: true, label: 'Call Sheet', btn: 'tab-callsheet' }
        ]}
      ]
    },
    money: {
      id: 'money', label: 'Money', defaultTab: 'fin',
      groups: [
        { id: 'overview', label: 'Overview', tab: 'fin', btn: 'tab-fin' },
        { id: 'bills', label: 'Bills & Loans', defaultTab: 'bills', inner: [
          { tab: 'bills', label: 'Bill Waterfall', btn: 'tab-bills' },
          { tab: 'loans', label: 'Loans & Schedules', btn: 'tab-loans' },
          { tab: 'equity', label: 'Value vs Loan', btn: 'tab-equity' }
        ]},
        { id: 'books', label: 'Accounting', defaultTab: 'acct', inner: [
          { tab: 'acct', label: 'Accounting', btn: 'tab-acct' },
          { tab: 'kpis', label: 'Scoreboard', btn: 'tab-kpis' },
          { tab: 'targets', label: 'Targets', btn: 'tab-targets' },
          { tab: 'tax', label: 'Tax', btn: 'tab-tax' }
        ]}
      ]
    },
    fuel: { id: 'fuel', label: 'Fuel', defaultTab: 'fuel', groups: [] },
    rig: {
      id: 'rig', label: 'Rig', defaultTab: 'rig',
      groups: [
        { id: 'ourrig', label: 'Our Rig', tab: 'rig', btn: 'tab-rig' },
        { id: 'maint', label: 'Maintenance', tab: 'maint', btn: 'tab-maint' },
        { id: 'ins', label: 'Insurance', tab: 'ins', btn: 'tab-ins' },
        { id: 'dot', label: 'DOT Ready', tab: 'dot', btn: 'tab-dot' },
        { id: 'fleet', label: 'Fleet', tab: 'fleet', btn: 'tab-fleet' },
        { id: 'rentals', label: 'Rentals', tab: 'rentals', btn: 'tab-rentals' }
      ]
    },
    team: {
      id: 'team', label: 'Team', defaultTab: 'team',
      groups: [
        { id: 'roster', label: 'Roster', team: true, btn: 'hub-team-roster' },
        { id: 'driver', label: 'Driver 360', driver: true, btn: 'tab-driver' }
      ]
    }
  };
  var TAB_HUB = { today: 'today', actions: 'actions', team: 'team', fuel: 'fuel' };
  Object.keys(HUBS).forEach(function (hubId) {
    (HUBS[hubId].groups || []).forEach(function (g) {
      if (g.tab) TAB_HUB[g.tab] = hubId;
      (g.inner || []).forEach(function (it) { if (it.tab) TAB_HUB[it.tab] = hubId; });
    });
  });
  var NAV_ICON_PATHS = {
    today: '<path d="M3.5 11.5L12 4l8.5 7.5"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
    check: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11h2M13.5 11h2M8.5 14.5h2M13.5 14.5h2M8.5 18h2M13.5 18h2"/>',
    searches: '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18.5" cy="17.5" r="2.5"/>',
    reports: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 13v4M12 10v7M15 15v2"/>',
    targets: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    kpis: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    fin: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    acct: '<path d="M5 3h14v18l-2.3-1.5L14.3 21 12 19.5 9.7 21l-2.4-1.5L5 21z"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>',
    ins: '<path d="M12 3l7 2.6v5.6c0 4.4-2.9 8-7 9.8-4.1-1.8-7-5.4-7-9.8V5.6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
    maint: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L4 16.7 7.3 20l5.3-5.3a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    dot: '<path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M8.5 13.2l2.6 2.6 4.4-4.8"/>',
    tax: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4M9 14.5l2 2 4-4"/>',
    bills: '<path d="M4 4v16h16"/><rect x="6.5" y="6" width="3" height="11" rx="1"/><rect x="11" y="9" width="3" height="4" rx="1"/><rect x="15.5" y="12" width="3" height="5" rx="1"/>',
    loans: '<path d="M4 20h16M5 17V10M9.5 17V10M14.5 17V10M19 17V10"/><path d="M3 8l9-5 9 5z"/>',
    equity: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 14l3.2-3.4 2.6 2.2L18 7"/>',
    actions: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
    stops: '<path d="M12 21s-6.5-6.2-6.5-11A6.5 6.5 0 0 1 18.5 10c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    crm: '<circle cx="8" cy="8.5" r="3"/><path d="M3.5 18a4.5 4.5 0 0 1 9 0"/><rect x="13.2" y="5.5" width="7.3" height="13" rx="1.5"/><path d="M15 9h3.6M15 12h3.6M15 15h2.4"/>',
    pdfs: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M12 10v7M9 14l3 3 3-3"/>',
    scoreboard: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8.5 20h7"/>',
    more: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
    team: '<circle cx="8" cy="8.2" r="3"/><circle cx="16" cy="8.2" r="3"/><path d="M3.2 19a5.2 5.2 0 0 1 9.6 0M11.2 19a5.2 5.2 0 0 1 9.6 0"/>',
    driver: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    callsheet: '<path d="M6.6 3.5h2.6l1.4 4-1.9 1.3a11 11 0 0 0 6.5 6.5l1.3-1.9 4 1.4v2.6A2.1 2.1 0 0 1 18.3 20 15.8 15.8 0 0 1 4 5.7a2.1 2.1 0 0 1 2.6-2.2z"/>',
    rig: '<path d="M2 15V9h9v6M11 11h5l3 3v1M2 15h19"/><circle cx="6" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>',
    fleet: '<path d="M2 15V9h9v6M11 11h5l3 3v1M2 15h19"/><circle cx="6" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>',
    rentals: '<path d="M3 16V8h10v8M13 11h5l3 3v2H3"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M16 7h5v4"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>',
    share: '<circle cx="18" cy="5" r="2.4"/><circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="19" r="2.4"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
    gallery: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 15.5l4.2-3.4 3 2.4 3.3-3.8 6.5 5.2"/><circle cx="9" cy="9.2" r="1.3"/>',
    def: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>'
  };
  function navIcon(name) {
    var key = NAV_ICON_PATHS[name] ? name : (/score/i.test(name) ? 'scoreboard' : (/report|pdf/i.test(name) ? 'reports' : 'def'));
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      NAV_ICON_PATHS[key] + '</g></svg>';
  }

  function teamLayerOpen() {
    var team = document.getElementById('tm-view');
    var person = document.getElementById('p360-view');
    var driver = document.getElementById('d3-view');
    var about = document.getElementById('au-view');
    return !!((team && !team.hidden) || (person && !person.hidden) || (driver && !driver.hidden) || (about && !about.hidden));
  }

  function currentHub() {
    if (teamLayerOpen() || window.__brTeamWanted || window.__brDriverWanted) return 'team';
    return TAB_HUB[state.tab] || 'today';
  }

  function groupForTab(hub, tab) {
    var groups = (hub && hub.groups) || [];
    var i, g, j;
    for (i = 0; i < groups.length; i++) {
      g = groups[i];
      if (g.tab === tab) return g;
      if (g.inner) {
        for (j = 0; j < g.inner.length; j++) if (g.inner[j].tab === tab) return g;
      }
    }
    return groups[0] || null;
  }

  function pillHtml(spec, on) {
    var attrs = ' type="button" class="hub-pill' + (on ? ' is-active' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '"';
    if (spec.btn) attrs += ' id="' + spec.btn + '"';
    if (spec.tab) attrs += ' data-tab="' + spec.tab + '" aria-controls="panel-' + spec.tab + '"';
    if (spec.group) attrs += ' data-hub-group="' + spec.group + '"';
    if (spec.call) attrs += ' data-hub-call="1"';
    if (spec.team) attrs += ' data-hub-team="1"';
    if (spec.driver) attrs += ' data-hub-driver="1"';
    if (spec.about) attrs += ' data-hub-about="1"';
    return '<button' + attrs + '>' + esc(spec.label) + '</button>';
  }

  function paintHubChrome() {
    if (paintHubChrome.busy) return;
    paintHubChrome.busy = true;
    try { paintHubChromeNow(); } finally { paintHubChrome.busy = false; }
  }

  function paintHubChromeNow() {
    var chrome = document.getElementById('hub-chrome');
    var sub = document.getElementById('hub-subtabs');
    var inner = document.getElementById('hub-inner');
    if (!chrome || !sub || !inner) return;
    var hubId = currentHub();
    var hub = HUBS[hubId];
    document.documentElement.setAttribute('data-hub', hubId);
    document.querySelectorAll('.tabbar.hubnav > button[data-hub]').forEach(function (btn) {
      var on = btn.getAttribute('data-hub') === hubId;
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.classList.toggle('is-active', on);
    });
    if (!hub || !hub.groups || !hub.groups.length) {
      if (!chrome.hidden) chrome.hidden = true;
      sub.innerHTML = '';
      inner.innerHTML = '';
      if (!inner.hidden) inner.hidden = true;
      syncHubChromeH();
      return;
    }
    if (chrome.hidden) chrome.hidden = false;
    var tab = hubId === 'team' ? 'team' : state.tab;
    var group = groupForTab(hub, tab);
    if (hubId === 'team') {
      var driver = document.getElementById('d3-view');
      var about = document.getElementById('au-view');
      if (driver && !driver.hidden) group = hub.groups[1];
      else group = hub.groups[0];
    }
    sub.innerHTML = hub.groups.map(function (g) {
      var on = group && g.id === group.id;
      return pillHtml({
        label: g.label,
        btn: g.btn && !g.inner ? g.btn : ('hub-group-' + hubId + '-' + g.id),
        tab: g.tab,
        group: g.id,
        call: g.call,
        team: g.team,
        driver: g.driver,
        about: g.about
      }, on);
    }).join('');
    if (group && group.inner && group.inner.length) {
      if (inner.hidden) inner.hidden = false;
      inner.innerHTML = group.inner.map(function (it) {
        return pillHtml(it, it.tab === tab);
      }).join('');
    } else {
      if (!inner.hidden) inner.hidden = true;
      inner.innerHTML = '';
    }
    syncHubChromeH();
    try { syncAllTabRows(); } catch (ePill) { /* ignore */ }
  }

  var TAB_ROW_SEL = '.hub-subtabs, .hub-inner, .eq-switch, .ac-chips, .month-switch, .ln-sync-tabs, .ln-jump, .mt-segs, .mt-unit-pills, .gal-sort, .rs-switch, .rig-fleet-picks, #fleet-switch';

  function tabScrollBehavior() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'auto';
    } catch (eMot) { /* ignore */ }
    return 'smooth';
  }

  function syncTabRowFade(row) {
    if (!row || row.hidden) return;
    var more = row.scrollWidth > row.clientWidth + 6;
    var atEnd = !more || (row.scrollLeft + row.clientWidth >= row.scrollWidth - 8);
    var atStart = !more || row.scrollLeft <= 4;
    row.classList.toggle('has-more', more && !atEnd);
    row.classList.toggle('has-prev', more && !atStart);
  }

  function revealTabButton(btn) {
    if (!btn || !btn.parentNode) return;
    var row = btn.parentNode;
    if (!row || row.scrollWidth <= row.clientWidth + 4) {
      syncTabRowFade(row);
      return;
    }
    var left = btn.offsetLeft - 12;
    var right = left + btn.offsetWidth + 24;
    var off = left < row.scrollLeft || right > row.scrollLeft + row.clientWidth;
    if (off) {
      try {
        btn.scrollIntoView({ behavior: tabScrollBehavior(), inline: 'nearest', block: 'nearest' });
      } catch (e1) {
        try {
          if (left < row.scrollLeft) row.scrollLeft = Math.max(0, left);
          else row.scrollLeft = right - row.clientWidth;
        } catch (e2) { /* ignore */ }
      }
    }
    syncTabRowFade(row);
  }

  function bindTabRow(row) {
    if (!row || row.getAttribute('data-tab-row') === '1') return;
    row.setAttribute('data-tab-row', '1');
    row.addEventListener('scroll', function () { syncTabRowFade(row); }, { passive: true });
  }

  function syncAllTabRows() {
    document.querySelectorAll(TAB_ROW_SEL).forEach(function (row) {
      bindTabRow(row);
      syncTabRowFade(row);
      var on = row.querySelector('[aria-selected="true"], [aria-pressed="true"], .is-active, .is-on, .on');
      if (on) revealTabButton(on);
    });
    syncChromeFade();
  }

  function syncChromeFade() {
    var chrome = document.getElementById('hub-chrome');
    if (!chrome || chrome.hidden) return;
    var more = false, prev = false;
    chrome.querySelectorAll('.hub-subtabs, .hub-inner').forEach(function (row) {
      if (row.hidden) return;
      if (row.classList.contains('has-more')) more = true;
      if (row.classList.contains('has-prev')) prev = true;
    });
    chrome.classList.toggle('has-more-right', more);
    chrome.classList.toggle('has-more-left', prev);
  }

  function bindTabRows() {
    if (bindTabRows.done) return;
    bindTabRows.done = true;
    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest && ev.target.closest('button');
      if (!btn) return;
      var row = btn.parentNode;
      if (!row || !row.matches || !row.matches(TAB_ROW_SEL)) return;
      setTimeout(function () {
        try { syncAllTabRows(); } catch (eTap) { /* ignore */ }
      }, 40);
    }, true);
    window.addEventListener('resize', function () {
      try { syncAllTabRows(); } catch (eRs) { /* ignore */ }
    });
    var chartResizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(chartResizeTimer);
      chartResizeTimer = setTimeout(function () {
        chartMeasure.fin = 0;
        chartMeasure.report = 0;
        chartMeasure.kpi = 0;
        if (state.tab === 'fin') renderFinance();
        else if (state.tab === 'reports') renderReports();
        else if (state.tab === 'kpis') renderKpis();
        else if (state.tab === 'acct' && window.BlackRamAccounting && window.BlackRamAccounting.render) window.BlackRamAccounting.render();
        else if (state.tab === 'today' && window.BlackRamToday && window.BlackRamToday.render) window.BlackRamToday.render();
      }, 120);
    });
    document.addEventListener('blackram:tab', function () {
      setTimeout(function () {
        try { syncAllTabRows(); } catch (eTab) { /* ignore */ }
      }, 40);
    });
  }

  function syncHubChromeH() {
    var chrome = document.getElementById('hub-chrome');
    var h = (!chrome || chrome.hidden) ? 0 : chrome.offsetHeight;
    document.documentElement.style.setProperty('--hub-sub-h', h + 'px');
  }

  function closeTeamLayers() {
    window.__brTeamWanted = false;
    window.__brDriverWanted = false;
    try { if (window.BlackRamDriver && window.BlackRamDriver.close) window.BlackRamDriver.close(); } catch (e1) { /* ignore */ }
    try { if (window.BlackRamTeam && window.BlackRamTeam.close) window.BlackRamTeam.close({ fromHash: true }); } catch (e2) { /* ignore */ }
    try { closeAboutUs(true); } catch (e3) { /* ignore */ }
  }

  function openTeamHub() {
    closeMoreSheet();
    document.documentElement.setAttribute('data-hub', 'team');
    if (window.BlackRamDriver && window.BlackRamDriver.close) window.BlackRamDriver.close();
    if (window.BlackRamOpenTeam) window.BlackRamOpenTeam(); else if (window.BlackRamTeam) window.BlackRamTeam.open();
    paintHubChrome();
    syncSideActive();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }

  function showHub(hubId) {
    var hub = HUBS[hubId];
    if (!hub) return;
    if (hubId === 'team') { openTeamHub(); return; }
    closeTeamLayers();
    var last = state.hubLast && state.hubLast[hubId];
    showTab(last && TAB_HUB[last] === hubId ? last : hub.defaultTab);
  }

  var scrollLockY = 0;
  var scrollLocked = false;
  var restoringScroll = false;
  var SCROLL_LOCK = ['sheet-open', 'lr-open', 'au-open', 'tl-noscroll', 'tm-noscroll', 'd3-noscroll', 'dr-noscroll', 'studio-lightbox-open', 'r360-fs-on'];
  function pageIsScrollLocked() {
    var c = document.documentElement.classList;
    var i;
    for (i = 0; i < SCROLL_LOCK.length; i++) if (c.contains(SCROLL_LOCK[i])) return true;
    return false;
  }
  function rememberPageScroll() {
    if (scrollLocked || restoringScroll || pageIsScrollLocked()) return;
    scrollLockY = window.scrollY || window.pageYOffset || 0;
  }
  function restorePageScroll(y) {
    restoringScroll = true;
    try { window.scrollTo(0, y); } catch (e) { /* ignore */ }
    try {
      requestAnimationFrame(function () {
        try { window.scrollTo(0, y); } catch (e2) { /* ignore */ }
        restoringScroll = false;
      });
    } catch (e3) { restoringScroll = false; }
  }
  function syncPageScrollLock() {
    var on = pageIsScrollLocked();
    if (on && !scrollLocked) {
      var y = window.scrollY || window.pageYOffset || 0;
      if (y > 0) scrollLockY = y;
      scrollLocked = true;
      return;
    }
    if (!on && scrollLocked) {
      scrollLocked = false;
      restorePageScroll(scrollLockY);
    }
  }
  function bindPageScrollLock() {
    rememberPageScroll();
    window.addEventListener('scroll', rememberPageScroll, { passive: true });
    if (typeof MutationObserver === 'function') {
      new MutationObserver(syncPageScrollLock).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', syncHubChromeH);
    bindTabRows();
    syncAllTabRows();
  }

  var WEBSITE_URL = 'https://black-ram-logistics.apps.grok.bot';
  function copyWebsiteLink() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(WEBSITE_URL).catch(function () {
        window.prompt('Copy the website link', WEBSITE_URL);
      });
      return;
    }
    window.prompt('Copy the website link', WEBSITE_URL);
  }
  function shareWebsiteLink() {
    if (navigator.share) {
      navigator.share({ title: 'Black Ram Logistics', text: 'Black Ram Logistics', url: WEBSITE_URL }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyWebsiteLink();
      });
      return;
    }
    copyWebsiteLink();
  }
  function ensureWebsiteRail() {
    var nav = document.querySelector('nav.tabbar');
    if (!nav || document.getElementById('rail-website')) return;
    var label = document.createElement('div');
    label.className = 'tb-sec';
    label.id = 'rail-more-label';
    label.textContent = 'More';
    var link = document.createElement('a');
    link.id = 'rail-website';
    link.className = 'tb-side';
    link.href = WEBSITE_URL;
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', 'Website');
    link.innerHTML = '<span class="tb-ico">' + navIcon('website') + '</span><span class="tb-lbl">Website</span><span class="tb-lbl-full">Website</span>';
    var share = document.createElement('button');
    share.type = 'button';
    share.id = 'rail-share-website';
    share.className = 'tb-side';
    share.setAttribute('aria-label', 'Share website');
    share.innerHTML = '<span class="tb-ico">' + navIcon('share') + '</span><span class="tb-lbl">Share</span><span class="tb-lbl-full">Share website</span>';
    share.addEventListener('click', shareWebsiteLink);
    nav.appendChild(label);
    nav.appendChild(link);
    nav.appendChild(share);
  }
  function enhanceNav() {
    var nav = document.querySelector('.tabbar');
    if (nav) nav.classList.add('bnav', 'hubnav');
    ensureWebsiteRail();
    paintHubChrome();
    syncSideActive();
    bindPageScrollLock();
  }

  function syncSideActive() {
    paintHubChrome();
  }

  function updateNavActive() {
    paintHubChrome();
  }

  function moreSpecialOn(id) {
    if (id === 'more-rig') return state.tab === 'rig';
    if (id === 'more-team') {
      var team = document.getElementById('tm-view');
      var person = document.getElementById('p360-view');
      return !!((team && !team.hidden) || (person && !person.hidden));
    }
    if (id === 'more-driver') {
      var driver = document.getElementById('d3-view');
      return !!(driver && !driver.hidden);
    }
    if (id === 'about-open') {
      var about = document.getElementById('au-view');
      return !!(about && !about.hidden);
    }
    return false;
  }

  var MORE_GROUPS = [];
  function renderMoreSheet() {
    var box = document.getElementById('more-groups');
    if (!box) return;
    var listed = { rig: 1 };
    var html = MORE_GROUPS.map(function (g) {
      var items = g.items.map(function (spec) {
        if (spec.tab) {
          listed[spec.tab] = 1;
          var btn = document.querySelector('.tabbar button[data-tab="' + spec.tab + '"]');
          var label = btn ? (btn.getAttribute('data-label') || spec.tab) : spec.tab;
          return '<button type="button" class="more-item' + (spec.tab === state.tab ? ' is-active' : '') + '" data-goto="' + esc(spec.tab) + '">' +
            '<span class="mi-ico">' + navIcon(spec.tab) + '</span><span class="mi-lbl">' + esc(label) + '</span></button>';
        }
        return '<button type="button" class="more-item' + (moreSpecialOn(spec.id) ? ' is-active' : '') + '" id="' + esc(spec.id) + '">' +
          '<span class="mi-ico">' + navIcon(spec.icon) + '</span><span class="mi-lbl">' + esc(spec.label) + '</span></button>';
      }).join('');
      return '<section class="more-group" aria-label="' + esc(g.label) + '"><h3 class="more-group-label">' + esc(g.label) + '</h3><div class="more-grid">' + items + '</div></section>';
    }).join('');
    var extra = [];
    document.querySelectorAll('.tabbar button.tb-overflow[data-tab]').forEach(function (btn) {
      var tab = btn.getAttribute('data-tab');
      if (!tab || listed[tab]) return;
      extra.push('<button type="button" class="more-item' + (tab === state.tab ? ' is-active' : '') + '" data-goto="' + esc(tab) + '">' +
        '<span class="mi-ico">' + navIcon(tab) + '</span><span class="mi-lbl">' + esc(btn.getAttribute('data-label') || tab) + '</span></button>');
    });
    if (extra.length) {
      html += '<section class="more-group" aria-label="Also"><h3 class="more-group-label">Also</h3><div class="more-grid">' + extra.join('') + '</div></section>';
    }
    box.innerHTML = html;
  }

  function openMoreSheet() {
    var sheet = document.getElementById('more-sheet');
    if (!sheet) return;
    renderMoreSheet();
    sheet.hidden = false;
    document.documentElement.classList.add('more-open');
    var more = document.getElementById('tab-more');
    if (more) more.setAttribute('aria-expanded', 'true');
    var first = sheet.querySelector('.more-item');
    if (first) { try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); } }
  }

  function closeMoreSheet() {
    var sheet = document.getElementById('more-sheet');
    if (!sheet || sheet.hidden) return;
    sheet.hidden = true;
    document.documentElement.classList.remove('more-open');
    var more = document.getElementById('tab-more');
    if (more) more.setAttribute('aria-expanded', 'false');
  }

  /* Show the clock and age when they fit. If the chip would end in an ellipsis,
     switch to a complete freshness line: 'Pulled 11h ago', then shorter. */
  function fitStatusText() {
    var txt = document.getElementById('appbar-status-text');
    var bar = document.getElementById('appbar-status');
    var ph = txt && txt.querySelector('.as-ph');
    if (!txt || !bar || !ph) return;
    var full = ph.getAttribute('data-full') || ph.textContent || '';
    var opts = [];
    [full, full.replace(/ ago$/, ''), full.replace(/^Pulled /, ''), full.replace(/^Pulled /, '').replace(/ ago$/, '')].forEach(function (s) {
      if (s && opts.indexOf(s) < 0) opts.push(s);
    });
    var ageBit = String(full.replace(/^Pulled /, '').replace(/ ago$/, '')).split(/\s+/)[0];
    if (ageBit && opts.indexOf(ageBit) < 0) opts.push(ageBit);
    function overflows() { return txt.scrollWidth > txt.clientWidth + 1; }
    bar.classList.add('is-fit', 'is-full');
    bar.classList.remove('is-short');
    if (!overflows()) return;
    bar.classList.add('is-short');
    bar.classList.remove('is-full');
    for (var k = 0; k < opts.length; k++) {
      if (ph.textContent !== opts[k]) ph.textContent = opts[k];
      if (!overflows()) return;
    }
  }
  function updateAppbar() {
    var txt = document.getElementById('appbar-status-text');
    var dot = document.getElementById('appbar-status');
    if (txt && dot) {
      var st = state.pullStatus || {};
      var label = 'Last pull --';
      var cls = 'idle';
      if (state.freshPullBusy || pullIsActive(st)) {
        label = 'Pulling loads...';
        cls = 'busy';
      } else {
        var stamp = state.searches && (state.searches.scanned_at || state.searches.as_of);
        var dt = stamp ? parseScanStamp(String(stamp)) : null;
        if (dt) {
          var age = Date.now() - dt.getTime();
          var h = dt.getHours();
          var hh = (h % 12 === 0 ? 12 : h % 12) + ':' + (dt.getMinutes() < 10 ? '0' : '') + dt.getMinutes() + (h >= 12 ? ' PM' : ' AM');
          label = hh + ' | ' + formatRelAge(age).replace(/ \d+m ago$/, '').replace(' ago', '');
          cls = age < 2 * 3600000 ? 'fresh' : (age < 8 * 3600000 ? 'aging' : 'stale');
        } else if (st.state === 'failed') {
          label = 'Last pull failed';
          cls = 'stale';
        }
      }
      /* v105: the age after the bar is its own span so phones can hide it to make room for the weather chip */
      var lp = label.split(' | ');
      txt.textContent = '';
      var clockEl = document.createElement('span'); clockEl.className = 'as-clock'; clockEl.textContent = lp[0]; txt.appendChild(clockEl);
      if (lp.length > 1) {
        var ageEl = document.createElement('span'); ageEl.className = 'as-age'; ageEl.textContent = ' | ' + lp.slice(1).join(' | '); txt.appendChild(ageEl);
        /* v140: on phones the clock time hides and this reads 'Pulled 1h ago' so freshness is readable at 390 wide */
        var phEl = document.createElement('span'); phEl.className = 'as-ph'; phEl.textContent = 'Pulled ' + lp.slice(1).join(' ') + (/just now/.test(lp[1]) ? '' : ' ago'); txt.appendChild(phEl);
        phEl.setAttribute('data-full', phEl.textContent);
        fitStatusText();
        if (!state.statusRO && typeof ResizeObserver === 'function') {
          state.statusRO = new ResizeObserver(function () { fitStatusText(); });
          state.statusRO.observe(txt.parentNode);
        }
      }
      dot.setAttribute('title', label);
      dot.setAttribute('data-state', cls);
    }
    var sw = document.getElementById('hdr-wx');
    if (sw) {
      var on = weatherOn();
      sw.classList.toggle('on', on);
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
      var l = sw.querySelector('.hdr-wx-label');
      if (l) l.textContent = on ? 'WX ON' : 'WX OFF';
    }
    syncPullsPausedHeader();
  }

  function bindUiShell() {
    if (state.uiShellBound) return;
    state.uiShellBound = true;
    var nav = document.querySelector('.tabbar');
    if (nav) {
      nav.addEventListener('click', function (ev) {
        var btn = ev.target.closest('button');
        if (!btn || !nav.contains(btn)) return;
        var hub = btn.getAttribute('data-hub');
        if (hub) { showHub(hub); return; }
        var tab = btn.getAttribute('data-tab');
        if (tab) showTab(tab);
      });
      if (typeof MutationObserver === 'function') {
        new MutationObserver(function () {
          if (paintHubChrome.busy) return;
          syncSideActive();
        }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
      }
    }
    var chrome = document.getElementById('hub-chrome');
    if (chrome) {
      chrome.addEventListener('click', function (ev) {
        var btn = ev.target.closest('button');
        if (!btn || !chrome.contains(btn)) return;
        if (btn.getAttribute('data-hub-call')) { openCallSheet(); return; }
        if (btn.getAttribute('data-hub-team')) { openTeamHub(); return; }
        if (btn.getAttribute('data-hub-driver')) {
          if (window.BlackRamOpenDriver) window.BlackRamOpenDriver(); else if (window.BlackRamDriver) window.BlackRamDriver.open();
          paintHubChrome();
          return;
        }
        if (btn.getAttribute('data-hub-about')) { openAbout(); paintHubChrome(); return; }
        var groupId = btn.getAttribute('data-hub-group');
        if (groupId && !btn.getAttribute('data-tab')) {
          var hub = HUBS[currentHub()] || HUBS[document.documentElement.getAttribute('data-hub')];
          var groups = (hub && hub.groups) || [];
          var i;
          for (i = 0; i < groups.length; i++) {
            if (groups[i].id === groupId) {
              if (groups[i].team) { openTeamHub(); return; }
              if (groups[i].driver) {
                if (window.BlackRamOpenDriver) window.BlackRamOpenDriver(); else if (window.BlackRamDriver) window.BlackRamDriver.open();
                paintHubChrome();
                return;
              }
              if (groups[i].about) { openAbout(); paintHubChrome(); return; }
              showTab(groups[i].defaultTab || groups[i].tab);
              return;
            }
          }
        }
        var tab = btn.getAttribute('data-tab');
        if (tab) showTab(tab);
      });
    }
    var sheet = document.getElementById('more-sheet');
    if (sheet) {
      sheet.addEventListener('click', function (ev) {
        if (ev.target.closest('.more-backdrop')) { eatOverlayClick(); closeMoreSheet(); return; }
        var go = ev.target.closest('[data-goto]');
        if (go) { showTab(go.getAttribute('data-goto')); return; }
        var cs = ev.target.closest('#more-callsheet');
        if (cs) { closeMoreSheet(); openCallSheet(); return; }
        if (ev.target.closest('#more-team')) { closeMoreSheet(); if (window.BlackRamOpenTeam) window.BlackRamOpenTeam(); else if (window.BlackRamTeam) window.BlackRamTeam.open(); return; }
        if (ev.target.closest('#more-driver')) { closeMoreSheet(); if (window.BlackRamOpenDriver) window.BlackRamOpenDriver(); else if (window.BlackRamDriver) window.BlackRamDriver.open(); return; }
        if (ev.target.closest('#more-rig')) { showTab('rig'); return; }
        if (ev.target.closest('#about-open')) { openAbout(); return; }
      });
    }
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { closeMoreSheet(); closeAboutUs(); } });
    var home = document.getElementById('appbar-home');
    if (home) home.addEventListener('click', function () { showTab('today'); });
    var stBtn = document.getElementById('appbar-status');
    if (stBtn) stBtn.addEventListener('click', function () { showTab('searches'); });
    var sw = document.getElementById('hdr-wx');
    if (sw) sw.addEventListener('click', function () {
      state.weatherOn = !weatherOn();
      saveWeatherSwitch();
      updateAppbar();
      if (state.searches) refreshDeadheads(); else if (state.tab === 'searches') renderSearches();
    });
    var pullsBtn = document.getElementById('hdr-pulls');
    if (pullsBtn) pullsBtn.addEventListener('click', function () {
      setPullsPaused(!pullsPaused());
      if (state.tab === 'searches') renderSearches();
    });
    document.addEventListener('blackram:pulls-resume', function () {
      setPullsPaused(false);
      if (state.tab === 'searches') renderSearches();
    });
    document.addEventListener('click', function (ev) {
      var wfTap = ev.target.closest && ev.target.closest('[data-bwf-toggle]');
      if (wfTap) {
        var fold = wfTap.closest('.bwf-fold');
        if (fold) {
          ev.preventDefault();
          ev.stopPropagation();
          var on = !fold.classList.contains('is-open');
          fold.classList.toggle('is-open', on);
          wfTap.setAttribute('aria-expanded', on ? 'true' : 'false');
          var items = fold.querySelector('.bwf-items');
          if (items) items.hidden = !on;
          var key = fold.getAttribute('data-bwf-key') || '';
          if (key) {
            state.bwfOpen = state.bwfOpen || {};
            if (on) state.bwfOpen[key] = 1; else delete state.bwfOpen[key];
          }
        }
        return;
      }
      var sum = ev.target.closest && ev.target.closest('.card-summary');
      if (sum) {
        var card = sum.parentNode;
        var collapsed = card.classList.toggle('is-collapsed');
        sum.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        if (!collapsed && typeof observeRouteMaps === 'function') { try { observeRouteMaps(card); } catch (err) { /* ignore */ } }
        return;
      }
      var reset = ev.target.closest && ev.target.closest('.empty-reset');
      if (reset) {
        state.searchFilter = 'all';
        state.hidePass = false;
        state.fitsOnly = false;
        renderSearches();
      }
    });
    document.addEventListener('toggle', function (ev) {
      var d = ev.target;
      if (d && d.classList && d.classList.contains('pass-group')) { state.passGroupOpen = d.open; return; }
      if (!d || !d.classList || !d.classList.contains('tool-fold')) return;
      state['fold_' + d.getAttribute('data-fold')] = d.open;
      if (d.open) { try { window.dispatchEvent(new Event('resize')); } catch (err) { /* ignore */ } }
    }, true);
    updateAppbar();
    window.setInterval(updateAppbar, 60000);
    if (!state.searches) { try { refreshSearches(); } catch (err) { /* ignore */ } }
    if (!state.pullStatus) { try { fetchPullStatus().then(updateAppbar); } catch (err) { /* ignore */ } }
    // v52: merge, do not replace - targets.js and scoreboard.js read getFeed/monthFigures/settings from here.
    window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { showTab: showTab, openMore: openMoreSheet, closeMore: closeMoreSheet, updateAppbar: updateAppbar });
  }

  var TAB_ALIAS = {
    delivered: 'gallery',
    'delivered-loads': 'gallery',
    deliveredloads: 'gallery',
    'load-gallery': 'gallery',
    loadgallery: 'gallery',
    'our-rig': 'rig',
    ourrig: 'rig',
    rig360: 'rig',
    loads: 'gallery',
    money: 'fin',
    finance: 'fin',
    fuel: 'fuel',
    'fuel-paydown': 'fuel',
    paydown: 'fuel',
    'fuel/overview': 'fuel',
    'fuel/expenses': 'fuel',
    'fuel/paydowns': 'fuel',
    'action-items': 'actions',
    actionitems: 'actions',
    todo: 'actions'
  };
  function tabAlias(name) {
    var k = String(name || '').replace(/^#/, '').toLowerCase();
    if (/^fuel\//.test(k)) return 'fuel';
    return TAB_ALIAS[k] || name;
  }

  function showTab(name) {
    if (!name) return;
    name = tabAlias(name);
    if (name === 'team') { openTeamHub(); return; }
    if (!$('panel-' + name)) name = 'check';
    closeTeamLayers();
    var prevTab = state.tab;
    state.tab = name;
    if (!state.hubLast) state.hubLast = {};
    if (TAB_HUB[name]) state.hubLast[TAB_HUB[name]] = name;
    // Generic: every .tabbar button with data-tab="x" pairs with section#panel-x.
    // New sections (e.g. Reports PDFs, Scoreboard) only need those two pieces and
    // can listen for the 'blackram:tab' event to render.
    document.querySelectorAll('.tabbar [data-tab]').forEach(function (btn) {
      var id = btn.getAttribute('data-tab');
      var on = id === name;
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      var panel = $('panel-' + id);
      if (panel) panel.hidden = !on;
    });
    document.querySelectorAll('main > section.panel[id^="panel-"]').forEach(function (panel) {
      panel.hidden = panel.id !== 'panel-' + name;
    });
    // rig360.js (do not edit) only draws when data-tab is "check". Our rig uses
    // that value for the 3D view and class br-ourrig so Rate Check can hide the header.
    document.documentElement.classList.toggle('br-ourrig', name === 'rig');
    document.documentElement.setAttribute('data-tab', name === 'rig' ? 'check' : name);
    // v96: deep links. The URL hash names the tab (#dot, #maint ...) so a shared link or a
    // home-screen reopen lands on the same section. replaceState keeps Back from cycling tabs.
    // Do not clobber #load/<id>/render (full-page delivered photo) or #about.
    try {
      var curHash = String(location.hash || '').replace(/^#/, '');
      var keepHash = isAboutHash(curHash) || /^load\/\d+\/render(?:\/\d+)?$/i.test(curHash) || (window.BlackRamGallery && window.BlackRamGallery.parseHash && window.BlackRamGallery.parseHash(curHash)) || (name === 'fuel' && /^(fuel(?:\/(?:overview|expenses|paydowns))?|fuel-paydown|paydown)$/i.test(curHash));
      if (!keepHash && location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
    } catch (err) { /* file:// */ }
    document.querySelector('.app').classList.toggle('tab-stops', name === 'stops');
    closeMoreSheet();
    closeAboutUs(true);
    updateNavActive();
    if (name === 'reports') {
      renderReports();
    } else if (name === 'kpis') {
      renderKpis();
    } else if (name === 'searches') {
      renderSearches();
      if (window.BlackRamLoadLeaflet) window.BlackRamLoadLeaflet(function () {
        observeRouteMaps($('searches-root') || $('panel-searches'));
      });
      updatePullLiveStrip();
    } else if (name === 'targets') {
      if (window.BlackRamTargets) window.BlackRamTargets.render();
    } else if (name === 'fin') {
      renderFinance();
      fetchFinance(true);
    } else if (name === 'fuel') {
      var FuelTab = window.BlackRamFuelPay;
      if (FuelTab && FuelTab.syncFromHash) FuelTab.syncFromHash();
      if (FuelTab && FuelTab.render) FuelTab.render();
      fetchFinance(true);
    } else if (name === 'stops') {
      var showStops = function () { if (window.BlackRamStops) window.BlackRamStops.show(); };
      if (window.BlackRamLoadTabScripts) window.BlackRamLoadTabScripts('stops', showStops);
      else showStops();
    }
    updateCompareBar();
    window.scrollTo(0, 0);
    try { document.dispatchEvent(new CustomEvent('blackram:tab', { detail: { tab: name } })); } catch (err) { /* old browser */ }
  }


  var CALLSHEET_NOTES_KEY = 'blackram_broker_load_notes_v1';

  /* v97: dispatch phone and email are not in the public source. They arrive in the
     PIN-gated /financials payload (data.dispatch), same session as Finance. */
  function financePayload() {
    if (finState.data) return finState.data;
    try {
      var raw = sessionStorage.getItem(FIN_SESSION_KEY);
      if (!raw || finState.error === 'wrongpin') return null;
      var d = JSON.parse(raw);
      if (d && (d.dispatch || d.account || d.vehicle_ids || d.fuel_paydown)) { finState.data = d; return d; }
    } catch (err) { /* ignore */ }
    return null;
  }

  function dispatchContact() {
    var d = financePayload();
    var c = d && d.dispatch;
    if (!c) return null;
    var phone = String(c.phone || '').trim();
    var email = String(c.email || '').trim();
    if (!phone && !email) return null;
    var tel = String(c.phone_tel || c.tel || '').trim();
    if (!tel && phone) tel = '+1' + phone.replace(/\D/g, '');
    return { phone: phone, email: email, tel: tel };
  }

  function dispatchPacketLines() {
    var c = dispatchContact();
    if (c) {
      var out = [];
      if (c.phone) out.push('Phone: ' + c.phone);
      if (c.email) out.push('Email: ' + c.email);
      return out;
    }
    return ['Phone: unlock with the app PIN', 'Email: unlock with the app PIN'];
  }

  function callSheetLockHtml(msg) {
    return '<h3 class="callsheet-h">Dispatch</h3>' +
      '<div class="callsheet-lock pin-lock" id="callsheet-dispatch-body">' +
      PIN_LOCK_ICON +
      '<p>' + esc(msg) + '</p>' +
      '<form id="callsheet-pin-form" class="fin-pin-row" autocomplete="off">' +
      '<input id="callsheet-pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="btn primary">Unlock</button></form>' +
      '<p class="pin-lock-note">One PIN unlocks Finance, Accounting, Daily PDFs, receipts and dispatch contact on this phone.</p></div>';
  }

  function renderCallSheetDispatch() {
    var box = $('callsheet-dispatch');
    if (!box) return;
    var c = dispatchContact();
    if (c) {
      var rows = '';
      if (c.phone) {
        rows += '<div class="callsheet-row" data-copy="' + esc(c.phone) + '"><span class="callsheet-k">Phone</span><span class="callsheet-v"><a href="tel:' + esc(c.tel || c.phone) + '" data-dial-kind="dial" data-dial-src="callsheet" data-dial-broker="Dispatch">' + esc(c.phone) + '</a></span><button type="button" class="copy-btn">Copy</button></div>';
      }
      if (c.email) {
        rows += '<div class="callsheet-row callsheet-wide" data-copy="' + esc(c.email) + '"><span class="callsheet-k">Email</span><span class="callsheet-v"><a href="mailto:' + esc(c.email) + '" data-dial-kind="email" data-dial-src="callsheet" data-dial-broker="Dispatch">' + esc(c.email) + '</a></span><button type="button" class="copy-btn">Copy</button></div>';
      }
      box.innerHTML = '<h3 class="callsheet-h">Dispatch</h3><div class="callsheet-grid">' + rows + '</div>';
      return;
    }
    var msg = 'The dispatch phone and email stay behind the app PIN, same as Finance.';
    if (finState.error === 'wrongpin') msg = 'Wrong PIN. Try again.';
    else if (finState.loading && getRelayPin()) msg = 'Loading dispatch contact...';
    else if (finState.error && finState.error !== 'nopin') msg = finState.error;
    var payload = financePayload();
    if (payload && !payload.dispatch && !finState.loading) {
      box.innerHTML = callSheetLockHtml('Dispatch contact is not on file.');
      return;
    }
    if (getRelayPin() && !payload && !finState.loading && !finState.error) {
      box.innerHTML = callSheetLockHtml('Loading dispatch contact...');
      fetchFinance(true);
      return;
    }
    if (finState.loading) msg = 'Loading dispatch contact...';
    box.innerHTML = callSheetLockHtml(msg);
    var form = $('callsheet-pin-form');
    if (form) form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = (($('callsheet-pin') && $('callsheet-pin').value) || '').trim();
      if (!v) return;
      setRelayPin(v);
      finState.error = '';
      fetchFinance(true);
    });
  }

  function callSheetPacket() {
    var notes = '';
    var ta = $('callsheet-notes');
    if (ta) notes = String(ta.value || '').trim();
    var lines = [
      'BLACK RAM LOGISTICS / SAND LILY PAD LLC',
      'Sand Lily Pad LLC / Black Ram Logistics',
      'MC and DOT: ask Claudio',
      '',
      'INSURANCE (ask Claudio for the current COI)',
      'Insurer: Progressive County Mutual Ins Co',
      'Non-trucking liability: $1,000,000 CSL',
      'Cargo: $100,000 ($1,000 deductible)',
      'Request a COI: ask Claudio',
      '',
      'EQUIPMENT',
      '2026 Ram 3500 dually',
      'Big Tex 25GN-40 gooseneck',
      '40 ft deck, including about 5 ft dovetail with mega ramps',
      '102 in wide, 34 in deck height',
      'Max cargo: 12,500 lb OK; up to 15,300 lb with a scale check',
      'Tarps and straps on board',
      'No semi loads',
      '',
      'LANES',
      'Home base: Jacksonville, FL area',
      'Avoids drops at 45 F or colder overnight',
      '',
      'DISPATCH'
    ];
    dispatchPacketLines().forEach(function (line) { lines.push(line); });
    lines.push(
      '',
      'FACTORING: ask Claudio',
      'INVOICE / PAPERWORK EMAIL: ask Claudio'
    );
    if (notes) {
      lines.push('', 'LOAD NOTES', notes);
    }
    return lines.join('\n');
  }

  function copyText(text, statusEl) {
    if (!text) return Promise.resolve(false);
    function ok() {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = 'Copied';
        setTimeout(function () { statusEl.hidden = true; }, 1600);
      }
      return true;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(ok).catch(function () {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          var worked = document.execCommand('copy');
          document.body.removeChild(ta);
          return worked ? ok() : false;
        } catch (err) { return false; }
      });
    }
    try {
      var ta2 = document.createElement('textarea');
      ta2.value = text;
      ta2.setAttribute('readonly', '');
      ta2.style.position = 'fixed';
      ta2.style.left = '-9999px';
      document.body.appendChild(ta2);
      ta2.select();
      var worked2 = document.execCommand('copy');
      document.body.removeChild(ta2);
      return Promise.resolve(worked2 ? ok() : false);
    } catch (err2) {
      return Promise.resolve(false);
    }
  }

  function openCallSheet() {
    var sheet = $('callsheet');
    if (!sheet) return;
    sheet.hidden = false;
    document.documentElement.classList.add('sheet-open');
    var ta = $('callsheet-notes');
    if (ta && ta.value === '') {
      try {
        var saved = localStorage.getItem(CALLSHEET_NOTES_KEY);
        if (saved) ta.value = saved;
      } catch (err) { /* ignore */ }
    }
    renderCallSheetDispatch();
  }

  function closeCallSheet() {
    var sheet = $('callsheet');
    if (!sheet) return;
    sheet.hidden = true;
    document.documentElement.classList.remove('sheet-open');
  }

  function bindCallSheet() {
    var openBtn = $('callsheet-open');
    var closeBtn = $('callsheet-close');
    var copyAll = $('callsheet-copy-all');
    var status = $('callsheet-copy-status');
    var ta = $('callsheet-notes');
    if (openBtn) openBtn.addEventListener('click', openCallSheet);
    if (closeBtn) closeBtn.addEventListener('click', closeCallSheet);
    if (copyAll) copyAll.addEventListener('click', function () {
      copyText(callSheetPacket(), status);
    });
    if (ta) {
      try {
        var saved = localStorage.getItem(CALLSHEET_NOTES_KEY);
        if (saved) ta.value = saved;
      } catch (err) { /* ignore */ }
      ta.addEventListener('input', function () {
        try { localStorage.setItem(CALLSHEET_NOTES_KEY, ta.value); } catch (err2) { /* ignore */ }
      });
    }
    document.addEventListener('click', function (event) {
      var btn = event.target.closest('.call-sheet-btn');
      if (btn) {
        event.preventDefault();
        openCallSheet();
        return;
      }
      var copyBtn = event.target.closest('#callsheet .copy-btn');
      if (copyBtn) {
        event.preventDefault();
        var row = copyBtn.closest('.callsheet-row');
        var text = row && row.getAttribute('data-copy');
        if (text) copyText(text, status);
      }
    });
    document.addEventListener('blackram:financials', renderCallSheetDispatch);
    renderCallSheetDispatch();
  }

  function isAboutHash(name) {
    var k = String(name || '').replace(/^#/, '').toLowerCase();
    return k === 'about' || k === 'aboutus' || k === 'about-us';
  }

  function openAbout() {
    closeMoreSheet();
    // If the first-run how-to splash is still up, dismiss it so it does not
    // cover the company page. The splash stays a one-time intro only.
    var splash = $('about');
    if (splash) splash.classList.remove('open');
    document.documentElement.classList.add('splash-seen');
    document.documentElement.classList.remove('sheet-open');
    try { localStorage.setItem(SPLASH_KEY, '1'); } catch (err) { /* ignore */ }
    var el = $('au-view');
    if (!el) return;
    el.hidden = false;
    document.documentElement.classList.add('au-open');
    try { if (!isAboutHash(location.hash)) history.replaceState(null, '', '#about'); } catch (err) { /* file:// */ }
    syncSideActive();
    var back = $('au-close');
    if (back) { try { back.focus({ preventScroll: true }); } catch (err) { back.focus(); } }
  }

  function closeAboutUs(fromTab) {
    var el = $('au-view');
    if (!el || el.hidden) return;
    el.hidden = true;
    document.documentElement.classList.remove('au-open');
    if (!fromTab) {
      try {
        if (isAboutHash(location.hash)) history.replaceState(null, '', '#' + (state.tab || 'today'));
      } catch (err) { /* file:// */ }
    }
    syncSideActive();
  }

  function closeAbout() {
    $('about').classList.remove('open');
    document.documentElement.classList.add('splash-seen');
    document.documentElement.classList.remove('sheet-open');
    try { localStorage.setItem(SPLASH_KEY, '1'); } catch (err) { /* ignore */ }
  }

  function openRigFromAbout() {
    closeAboutUs();
    showTab('rig');
  }

  function setupPull() {
    var startY = 0;
    var pulling = false;
    var dy = 0;

    function indicator(px, text) {
      var el = document.querySelector('.panel:not([hidden]) .pull') || $('pull') || $('search-pull');
      if (!el) return;
      el.style.height = px + 'px';
      el.textContent = text || 'Pull to refresh';
    }

    document.addEventListener('touchstart', function (event) {
      if (state.tab !== 'reports' && state.tab !== 'searches') return;
      if (window.scrollY > 2) return;
      if (event.target.closest('input, textarea, button, a, summary')) return;
      startY = event.touches[0].clientY;
      pulling = true;
      dy = 0;
    }, { passive: true });

    document.addEventListener('touchmove', function (event) {
      if (!pulling) return;
      dy = event.touches[0].clientY - startY;
      if (dy > 16 && window.scrollY <= 2) {
        var shown = Math.min(dy * 0.45, 48);
        indicator(shown, dy > 70 ? 'Release to refresh' : 'Pull to refresh');
      }
    }, { passive: true });

    document.addEventListener('touchend', function () {
      if (pulling && dy > 70 && (state.tab === 'reports' || state.tab === 'kpis')) refreshFeed();
      if (pulling && dy > 70 && state.tab === 'searches') refreshSearches();
      pulling = false;
      dy = 0;
      indicator(0);
    });
  }

  // ---- v91 tappable tiles: Reports, KPI and Finance drill-downs (sheet lives in tiles.js) ----
  var tileCtx = {};
  function tl() { return window.BlackRamTiles || null; }
  function tlAttrs(key, arg, label) { var T = tl(); return T ? T.attrs(key, arg, label) : ''; }
  function cityOnly(place) { // city-level only: no street lines or ZIPs in the sheets
    var t = String(place || '').replace(/\s*\([^)]*\)/g, '').split(',').pop();
    return t.replace(/\b\d{5}(-\d{4})?\b/g, '').replace(/\s+/g, ' ').trim();
  }
  function shortLane(load) {
    if (load.pickup_place || load.drop_place) return [cityOnly(load.pickup_place), cityOnly(load.drop_place)].filter(Boolean).join(' to ');
    return cityOnly(String(load.lane || '').split(/ to | \u2192 /)[0]) || String(load.desc || '');
  }
  function loadWho(load) { return [load.broker, load.load_no].filter(Boolean).join(' #'); }
  function dayShort(iso) { if (!iso) return 'date?'; var p = String(iso).slice(0, 10).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  function expenseTileRows(list) {
    /* v181: every line, oldest first, with a total row that matches the hero. */
    var tot = 0;
    var rows = list.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).map(function (row) {
      tot += Number(row.amount) || 0;
      return { d: dayShort(row.date), t: esc(row.vendor || 'Expense'), s: esc(catName(row.category || 'other')) + (typeof row.gallons === 'number' ? ' | ' + plainNum(row.gallons, 2) + ' gal' : '') + (row.est ? ' | EST' : ''), v: money(row.amount) };
    });
    if (rows.length) rows.push({ t: 'Total, ' + rows.length + (rows.length === 1 ? ' line' : ' lines'), v: money(Math.round(tot * 100) / 100), cls: 'tl-tot' });
    return rows;
  }
  function loadSpanDays(load, from, to) {
    var out = [];
    if (!load.date) return out;
    var end = load.delivery_date && load.delivery_date >= load.date ? load.delivery_date : load.date;
    eachDate(load.date, end, function (d) { if ((!from || d >= from) && (!to || d <= to)) out.push(d); });
    return out;
  }
  // opts: { title, sub, entries: [{load, pct}], expenses: [], mode, from, to }
  function openLoadsSheet(opts) {
    var T = tl(); if (!T) return;
    var entries = sortEntriesNewest(opts.entries || []);
    var exps = opts.expenses || [];
    var mode = opts.mode || 'loads';
    var body = '', tot = 0, list = [];
    function base(e) { var l = e.load; return { d: dayShort(l.date), t: esc(loadWho(l) || l.desc || 'Load'), s: esc(shortLane(l)) }; }
    if (mode === 'gross' || mode === 'loads') {
      list = entries.map(function (e) { var r = base(e); var g = Number(e.load.gross) || 0; tot += g; r.v = money0(g); r.vs = e.load.loaded_mi ? plainNum(e.load.loaded_mi, 0) + ' mi' : ''; return r; });
      body = T.hero(money0(tot), entries.length + (entries.length === 1 ? ' load' : ' loads') + ' | gross') + T.rows(list, 'No loads in this period.');
    } else if (mode === 'fees') {
      list = entries.map(function (e) { var r = base(e); var f = loadFee(e.load, e.pct); tot += f; r.v = money(f); r.vs = (e.pct != null ? plainNum(e.pct, 2).replace(/\.00$/, '') + '% of ' : 'of ') + money0(e.load.gross); return r; });
      body = T.hero(money0(tot), 'Historical Totni fees on ' + entries.length + ' loads') + T.rows(list, 'No loads in this period.') + T.fine('Fee = gross x the month fee %. ELD fees withheld by Totni are logged as expenses. Sand Lily Pad is no longer leased onto Totni.');
    } else if (mode === 'fuel' || mode === 'fuelmi') {
      var fl = exps.filter(function (x) { return catKey(x.category) === 'fuel'; });
      fl.forEach(function (x) { tot += Number(x.amount) || 0; });
      var mi = 0; entries.forEach(function (e) { mi += Number(e.load.loaded_mi) || 0; });
      body = T.hero(money0(tot), fl.length + ' fuel lines' + (mode === 'fuelmi' && mi ? ' | ' + rpm(tot / mi) + ' per loaded mi (' + plainNum(mi, 0) + ' mi)' : '')) + T.rows(expenseTileRows(fl), 'No fuel logged.');
    } else if (mode === 'other') {
      var ol = exps.filter(function (x) { return catKey(x.category) !== 'fuel'; });
      var byc = {}; ol.forEach(function (x) { var c = catKey(x.category || 'other'); byc[c] = (byc[c] || 0) + (Number(x.amount) || 0); tot += Number(x.amount) || 0; });
      var cats = Object.keys(byc).sort(function (a, b) { return byc[b] - byc[a]; });
      body = T.hero(money0(tot), ol.length + ' lines: DEF, trips, overhead, one-time') +
        T.sec('By category') + T.rows(cats.map(function (c) { return { t: esc(catName(c)), v: money(byc[c]) }; })) +
        T.sec('Lines') + T.rows(expenseTileRows(ol), 'None logged.');
    } else if (mode === 'net' || mode === 'margin') {
      var g = 0, f = 0, fu = 0, ot = 0;
      entries.forEach(function (e) { g += Number(e.load.gross) || 0; f += loadFee(e.load, e.pct); });
      exps.forEach(function (x) { if (catKey(x.category) === 'fuel') fu += Number(x.amount) || 0; else ot += Number(x.amount) || 0; });
      var n = g - f - fu - ot;
      body = T.hero(money0(n), mode === 'margin' && g ? (n / g * 100).toFixed(1) + '% of ' + money0(g) + ' gross' : 'Net kept, before truck, trailer and insurance bills', n < 0 ? 'bad' : 'good') +
        T.rows([
          { t: 'Gross', s: entries.length + ' loads', v: money(g), vc: 'pos' },
          { t: 'Totni fees (historical)', v: '-' + money(f).replace('-', ''), vc: 'neg' },
          { t: 'Fuel', s: exps.filter(function (x) { return catKey(x.category) === 'fuel'; }).length + ' lines', v: '-' + money(fu).replace('-', ''), vc: 'neg' },
          { t: 'Non-fuel costs', s: exps.filter(function (x) { return catKey(x.category) !== 'fuel'; }).length + ' lines', v: '-' + money(ot).replace('-', ''), vc: 'neg' },
          { t: 'Net kept', v: money(n), cls: 'tl-tot', vc: n < 0 ? 'neg' : 'pos' }
        ]) +
        T.sec(entries.length && entries.every(function (e) { return scoreLedgerLoad(e.load, e.pct).wf; }) ? 'Each load (waterfall net, adds to ' + money0(entries.reduce(function (a, e) { return a + scoreLedgerLoad(e.load, e.pct).netVal; }, 0)) + ')' : 'Each load (net EST after fee and fuel)') +
        T.rows(entries.map(function (e) { var r = base(e); var sc = scoreLedgerLoad(e.load, e.pct); r.v = sc.netVal == null ? '--' : money0(sc.netVal); r.vc = sc.netVal < 0 ? 'neg' : ''; r.vs = 'gross ' + money0(e.load.gross); return r; }), 'No loads.') +
        '<div class="tl-btns">' + T.btn('Fuel lines', 'rp', 'fuel') + ' ' + T.btn('Non-fuel cost lines', 'rp', 'other') + '</div>' + T.fine('Each cost line is listed once, on its own sheet.');
    } else if (mode === 'rpm' || mode === 'allmi') {
      var gm = 0, lm = 0, dm = 0;
      list = entries.map(function (e) {
        var r = base(e), l = e.load, m = Number(l.loaded_mi) || 0, em = ledgerEmpty(l).mi;
        gm += Number(l.gross) || 0; lm += m; dm += em || 0;
        if (mode === 'rpm') { r.v = m ? rpm((Number(l.gross) || 0) / m) : '--'; r.vs = plainNum(m, 0) + ' loaded mi'; }
        else { var all = m + (em || 0); r.v = all ? rpm((Number(l.gross) || 0) / all) : '--'; r.vs = plainNum(m, 0) + ' + ' + (em == null ? '?' : plainNum(em, 0)) + ' empty mi'; }
        return r;
      });
      var den = mode === 'rpm' ? lm : lm + dm;
      body = T.hero(den ? rpm(gm / den) : '--', money0(gm) + ' gross / ' + plainNum(den, 0) + (mode === 'rpm' ? ' loaded mi' : ' all miles')) + T.rows(list, 'No loads.');
    } else if (mode === 'dead') {
      var lm2 = 0, dm2 = 0;
      list = entries.map(function (e) {
        var r = base(e), em = ledgerEmpty(e.load);
        lm2 += Number(e.load.loaded_mi) || 0; dm2 += em.mi || 0;
        r.v = em.mi == null ? '?' : plainNum(em.mi, 0) + ' mi';
        r.vs = em.from ? 'from ' + esc(em.from) : (e.load.deadhead_mi != null ? 'logged' : 'EST');
        return r;
      });
      body = T.hero(lm2 + dm2 ? (dm2 / (lm2 + dm2) * 100).toFixed(1) + '%' : '--', plainNum(dm2, 0) + ' empty mi of ' + plainNum(lm2 + dm2, 0) + ' total') + T.rows(list, 'No loads.') +
        T.fine('Empty miles are the logged deadhead, or the EST from the previous drop or home.');
    } else if (mode === 'util' || mode === 'idle') {
      var from = opts.from, to = opts.to, seen = {};
      list = entries.map(function (e) {
        var r = base(e), ds = loadSpanDays(e.load, from, to);
        ds.forEach(function (d) { seen[d] = true; });
        r.v = ds.length + (ds.length === 1 ? ' day' : ' days'); r.vs = ds.length ? dayShort(ds[0]) + (ds.length > 1 ? '-' + dayShort(ds[ds.length - 1]) : '') : 'outside range';
        return r;
      });
      var runs = [], cur = null, total = 0;
      if (from && to) eachDate(from, to, function (d) {
        total++;
        if (seen[d]) { cur = null; return; }
        if (cur) { cur.end = d; cur.n++; } else { cur = { start: d, end: d, n: 1 }; runs.push(cur); }
      });
      var used = Object.keys(seen).length;
      body = T.hero(used + ' of ' + total + ' days', 'days with a load (' + (total ? Math.round(used / total * 100) : 0) + '%) | ' + (total - used) + ' idle') +
        T.sec('Idle stretches') + T.rows(runs.reverse().map(function (r) { return { d: dayShort(r.start), t: r.n === 1 ? dayShort(r.start) : dayShort(r.start) + ' - ' + dayShort(r.end), v: r.n + (r.n === 1 ? ' day' : ' days'), vc: r.n >= 3 ? 'warn' : '' }; }), 'No idle days.') +
        T.sec('Loaded days') + T.rows(list, 'No loads.');
    } else if (mode === 'netday') {
      var netT = 0, dayT = {};
      list = entries.map(function (e) {
        var r = base(e), sc = scoreLedgerLoad(e.load, e.pct);
        netT += sc.netVal || 0; loadSpanDays(e.load, opts.from, opts.to).forEach(function (d) { dayT[d] = true; });
        r.v = sc.netPerDay == null ? '--' : money0(sc.netPerDay) + '/d'; r.vs = (sc.days || 1) + 'd | net ' + money0(sc.netVal); return r;
      });
      body = T.hero(opts.headline || '--', opts.headSub || '') + T.rows(list, 'No loads.') + T.fine('Per load: net EST after fee and fuel / days on the load.');
    } else if (mode === 'ontime') {
      list = entries.filter(function (e) { return e.load.delivered_date && e.load.delivery_date; }).map(function (e) {
        var r = base(e), ok = e.load.delivered_date <= e.load.delivery_date;
        r.v = ok ? 'On time' : 'Late'; r.vc = ok ? 'pos' : 'neg'; r.vs = 'due ' + dayShort(e.load.delivery_date) + ', dropped ' + dayShort(e.load.delivered_date); return r;
      });
      body = T.rows(list, 'No loads with a logged delivered date yet.') + T.fine('Drop date vs the rate con delivery date. Pickup times are not logged yet.');
    } else if (mode === 'collected' || mode === 'owed') {
      var sum = 0;
      list = [];
      entries.forEach(function (e) {
        var l = withResolvedStatus(e.load), due = Number(l.net_due), got = Number(l.net_received) || 0;
        if (!isFinite(due)) return;
        var r = base(e);
        if (mode === 'collected') { if (!got) return; sum += got; r.v = money(got); r.vs = l.received_date ? 'paid ' + dayShort(l.received_date) : 'paid'; if (l.net_received_est) r.vs += ' | EST share'; }
        else {
          if (l.pay_status === 'paid' || l.pay_status === 'paid_short') return;
          if (due - got <= 0.004) return;
          sum += due - got; r.v = money(due - got); r.vs = 'unpaid' + (l.net_due_est ? ' | EST' : ''); r.vc = 'warn';
        }
        list.push(r);
      });
      body = T.hero(money(sum), mode === 'collected' ? 'settlements received' : 'still owed') + T.rows(list, mode === 'owed' ? 'Nothing owed.' : 'Nothing collected yet.');
    }
    tileCtx.lastSheet = opts;
    T.open({ title: opts.title, sub: opts.sub ? esc(opts.sub) : '', body: body });
  }
  function ctxOpen(scope, mode, title) {
    var c = tileCtx[scope]; if (!c) return;
    openLoadsSheet({ title: title, sub: c.label, entries: c.entries, expenses: c.expenses, mode: mode, from: c.from, to: c.to, headline: c.headline && c.headline[mode], headSub: c.headSub && c.headSub[mode] });
  }
  var LD_TITLES = { gross: 'Gross', fees: 'Totni fees (historical)', fuel: 'Fuel', other: 'Non-fuel costs', net: 'Net kept', rpm: '$ / loaded mile', loads: 'Loads hauled', collected: 'Collected', owed: 'Still owed', allmi: 'Revenue / all-miles', dead: 'Deadhead', lpw: 'Loads per week', util: 'Truck utilization', margin: 'Net margin', fuelmi: 'Fuel per loaded mile' };
  function initTiles() {
    var T = tl(); if (!T) return;
    T.on('rp', function (mode) { ctxOpen('reports', mode, LD_TITLES[mode] || 'Details'); });
    T.on('kp', function (mode) { ctxOpen('kpis', mode === 'lpw' ? 'loads' : mode, LD_TITLES[mode] || 'Details'); });
    T.on('ld-sub', function (mode) { var o = tileCtx.lastSheet; if (!o) return; openLoadsSheet(Object.assign({}, o, { mode: mode, title: LD_TITLES[mode] || o.title })); });
    T.on('rp-jump', function (id) { T.jump(id); });
    T.on('fin', finTile);
  }
  function finTile(arg) {
    var T = tl(), d = finState.data; if (!T || !d) return;
    var p = String(arg || '').split(':'), k = p[0], id = p.slice(1).join(':');
    var today = String(d.as_of).slice(0, 10);
    if (k === 'bal') {
      openBluevinePanel();
    } else if (k === 'owed') {
      var unpaid = loadIncomePending(d);
      var owedTot = loadIncomePendingTotal(d);
      var rows = unpaid.map(function (i) {
        return '<div class="tl-r tl-tap tl-chev"' + tlAttrs('fin', 'inc:' + i.id, i.payer + '. Show details') + '>' +
          '<span class="tl-m"><b>' + esc(i.payer) + '</b><small>' + esc(incRowSub(i, today)) + '</small></span>' +
          '<span class="tl-v pos">+' + finMoney(i.amount, true) + '<small>' + esc(incWhen(i) || (i.status || '')) + '</small></span></div>';
      }).join('');
      T.open({ title: 'Owed to us', sub: finMoney(owedTot, true) + ' not counted until it lands',
        body: T.hero(finMoney(owedTot, true), unpaid.length + ' unpaid load' + (unpaid.length === 1 ? '' : 's'), 'good') +
          (rows ? '<div class="tl-rows">' + rows + '</div>' : T.fine('Nothing owed right now.')) +
          T.fine('Past load nets were after the Totni 13% fee and landed via Totni. Sand Lily Pad is no longer leased onto Totni. The Bulk damage claim check is accounts receivable, not a load, and stays off this total.') });
    } else if (k === 'bills') {
      T.jump('fin-bills');
    } else if (k === 'proj') {
      var c = (d.callouts || [])[Number(id)] || {};
      T.open({ title: c.text || 'Cash projection', sub: 'Bills only, no new loads', body: T.hero(finMoney(d.projection.start, true), 'starting balance', 'good') + finEventsRows(d, null) +
        T.fine(esc(d.projection.if_paid_note || '') + ' Money coming in: ' + finMoney(loadIncomePendingTotal(d), true) + ', not counted until it lands.') });
    } else if (k === 'bill') {
      var b = (d.bills || []).filter(function (x) { return x.id === id; })[0]; if (!b) return;
      var dd = b.next ? finDaysFrom(b.next, today) : null;
      T.open({ title: b.payee, sub: esc(b.freq || ''), body:
        T.kv([['Amount', b.amount == null ? esc(b.amount_text || 'amount?') : finMoney(b.amount, true)], ['Next', b.next ? finDay(b.next) + (dd != null ? ' (' + (dd === 0 ? 'today' : dd > 0 ? 'in ' + dd + 'd' : -dd + 'd late') + ')' : '') : 'date?']].concat(
          b.min_due != null ? [['Min due', finMoney(b.min_due, true)]] : [],
          b.total_balance != null ? [['Total balance', finMoney(b.total_balance, true) + (b.as_of ? ' as of ' + finDay(b.as_of) : '')]] : [],
          b.credit_limit != null ? [['Credit limit', finMoney(b.credit_limit, true)]] : [],
          [['Paid from', esc(b.from || '--'), 'wide'], ['Status', esc(String(b.status || '--').toUpperCase())], ['Hits the bank', b.hits_bank ? 'Yes' : 'No']],
          b.left ? [['Left', esc(b.left), 'wide']] : [])) +
        ((b.dates || []).length ? T.sec('Schedule') + T.rows(b.dates.map(function (x) { return { d: dayShort(x[0]), t: finDay(x[0]), v: finMoney(x[1], true), vc: 'neg' }; })) : '') +
        ((b.paid_note || b.note) ? T.fine(esc([b.paid_note, b.note].filter(Boolean).join(' | '))) : '') });
    } else if (k === 'inc') {
      var i = (d.income || []).filter(function (x) { return String(x.id) === id; })[0]; if (!i) return;
      var received = i.status === 'received' || i.status === 'paid';
      var settlement = incIsSettlement(i);
      var kv = [];
      if (settlement) {
        if (i.incident_date) {
          var incSince = today ? finDaysFrom(today, i.incident_date) : null;
          kv.push(['Incident', finDay(i.incident_date, '') + (incSince != null ? ' (' + finSinceText(incSince) + ')' : '')]);
        }
        if (i.signed) kv.push(['Signed', finDay(i.signed, '')]);
        if (i.mailed) kv.push(['Mailed', finDay(i.mailed, '') + (i.expected_delivery ? ', delivery about ' + finDay(i.expected_delivery, '') : '')]);
        kv.push(['Expected', i.expected ? finDay(i.expected, '') : 'no pay date yet']);
      } else {
        var since = i.delivered ? finDaysFrom(today, i.delivered) : null;
        kv.push(['Delivered', i.delivered ? (finDay(i.delivered, '') + (since != null ? ' (' + finSinceText(since) + ')' : '')) : '--']);
        if (received) kv.push(['Received', i.received ? finDay(i.received, '') : (i.expected ? finDay(i.expected, '') : '--')]);
        else kv.push(['Expected', i.expected ? finDay(i.expected, '') : 'no pay date yet']);
      }
      var fine = received
        ? ('Received ' + (i.received ? finDay(i.received, '') : '') + ' via ' + esc(i.via) + '.')
        : (i.detail ? esc(i.detail) : ('Unpaid load amount after the historical Totni 13% fee. Lands in Bluevine through ' + esc(i.via || 'the paying broker') + '.'));
      T.open({ title: i.payer, sub: (settlement ? '' : 'Net via ') + esc(i.via), body: T.hero('+' + finMoney(i.amount, true), esc(String(i.status || '').toUpperCase()), 'good') +
        T.kv(kv) + T.fine(fine) });
    }
  }
  function finEventsRows(d, until) {
    var T = tl(), bal = d.projection.start;
    var ev = (d.projection.events || []).filter(function (e) { return !until || e.date <= until; }).map(function (e) {
      bal += e.amount;
      return { d: dayShort(e.date), t: esc(e.label), s: 'balance after ' + finMoney(bal, true), v: finMoney(e.amount, true), vc: e.amount < 0 ? 'neg' : 'pos', cls: bal < 0 ? 'tl-neg' : '' };
    });
    return T.rows(ev, 'Nothing scheduled.');
  }

  window.BlackRamApp = Object.assign(window.BlackRamApp || {}, {
    isUshipBid: isUshipBid,
    ledgerEmpty: ledgerEmpty,
    openLoadsSheet: openLoadsSheet,
    getFeed: function () { return viewFeed(); },
    settings: settings,
    monthFigures: monthFigures,
    utilizedDays: utilizedDays,
    fuelModel: function () { return rateCheckFuel(null); },
    fuelUsedText: fuelUsedText,
    monthlyBills: monthlyBills,
    withResolvedStatus: withResolvedStatus,
    searchLaunchOrigin: searchLaunchOrigin,
    currentRollingLoad: currentRollingLoad,
    scoreLedgerLoad: function (l, pct) { return scoreLedgerLoad(l, pct); },
    openDeliverSheet: openDeliverSheet,
    openClockSheet: openClockSheet,
    loadClock: function (l) {
      return { picked_up_at: actualPickupAt(l), dropped_off_at: actualDropoffAt(l) };
    },
    formatClock: formatDeliveredAt,
    canMarkDelivered: function (l) { return canMarkDelivered(l); },
    setLoadStatus: setLoadStatus,
    undoLoadStatus: undoLoadStatus,
    cancelFeedRefresh: cancelFeedRefresh,
    cancelFinanceRefresh: cancelFinanceRefresh,
    cancelTruckLoc: cancelTruckLoc,
    cancelLoadPull: cancelLoadPull,
    cancelBluevineRefresh: cancelBluevineRefresh,
    localLoadStatus: localLoadStatus,
    isLiveRunStatus: isLiveRunStatus,
    loadStatusButtonsHtml: loadStatusButtonsHtml,
    loadStatusLabel: function (s) { return LOAD_STATUS_LABELS[s] || s; },
    loadId: loadId,
    isOffline: function () { return !!state.offline; },
    getScored: function () { return state.scoredSearches; },
    openCallSheet: function () { openCallSheet(); },
    openAbout: openAbout,
    closeAboutUs: closeAboutUs,
    skeleton: function (t) { return loadingSkeletonHtml(t); },
    bluevineLogoHtml: finBvLogoHtml,
    checkBluevineBalance: checkBluevineBalance,
    openBluevinePanel: openBluevinePanel,
    bankAsOf: finBankAsOf,
    parseBankTime: finParseBankMs,
    formatVerifiedStamp: finVerifiedStamp,
    bankAccuracy: finBankAccuracy,
    bankAccuracyHtml: finBankAccuracyHtml,
    reconnectNeeded: finNeedsReconnect,
    reconnectHtml: finReconnectHtml,
    openBluevineReconnect: openBluevineReconnect,
    afterAch: finUnreflectedAch,
    afterAchHtml: finAfterAchHtml,
    cleanPayCopy: cleanPayCopy,
    sanitizeFinancials: sanitizeFinancials,
    financePayload: financePayload,
    isClaimItem: isClaimItem,
    claimReceivables: claimReceivables,
    claimLabel: claimLabel,
    claimExpected: claimExpected,
    loadIncomePending: loadIncomePending,
    loadIncomePendingTotal: loadIncomePendingTotal,
    renderFinance: renderFinance,
    setRelayPin: setRelayPin,
    fetchFinance: fetchFinance
  });

  function eatOverlayClick() {
    if (window.BlackRamTiles && window.BlackRamTiles.eatClicks) window.BlackRamTiles.eatClicks();
  }
  function bindSheetBackdrop(id, isOpen, closeFn) {
    var el = $(id);
    if (!el || el.getAttribute('data-bd-bound') === '1') return;
    el.setAttribute('data-bd-bound', '1');
    function onBackdrop(ev) {
      if (!isOpen()) return;
      if (ev.target !== el) return;
      ev.preventDefault();
      eatOverlayClick();
      closeFn();
    }
    el.addEventListener('pointerdown', onBackdrop);
    el.addEventListener('click', onBackdrop);
  }
  function bindOverlayDismiss() {
    bindSheetBackdrop('callsheet', function () {
      var sheet = $('callsheet');
      return !!(sheet && !sheet.hidden);
    }, closeCallSheet);
    bindSheetBackdrop('deliver-sheet', function () {
      var sheet = $('deliver-sheet');
      return !!(sheet && sheet.classList.contains('open'));
    }, closeDeliverSheet);
    bindSheetBackdrop('clock-sheet', function () {
      var sheet = $('clock-sheet');
      return !!(sheet && sheet.classList.contains('open'));
    }, closeClockSheet);
    bindSheetBackdrop('compare-sheet', function () {
      var sheet = $('compare-sheet');
      return !!(sheet && sheet.classList.contains('open'));
    }, closeCompareSheet);
    var more = document.getElementById('more-sheet');
    if (more && more.getAttribute('data-bd-bound') !== '1') {
      more.setAttribute('data-bd-bound', '1');
      more.addEventListener('pointerdown', function (ev) {
        if (!(ev.target && ev.target.closest && ev.target.closest('.more-backdrop'))) return;
        ev.preventDefault();
        eatOverlayClick();
        closeMoreSheet();
      });
    }
  }

  function init() {
    initTiles();
    bindBluevineLogo();
    bindOverlayDismiss();
    loadSettings();
    loadView();
    loadSearchPrefs();
    loadWeatherSwitch();
    loadPullsPaused();
    syncPullsPausedHeader();
    $('offer').addEventListener('submit', function (event) { event.preventDefault(); });
    $('offer').addEventListener('input', renderCheck);
    $('settings').addEventListener('input', function () {
      saveSettings();
      renderCheck();
    });
    $('tarp-yes').addEventListener('click', function () { setTarp(true); });
    $('tarp-no').addEventListener('click', function () { setTarp(false); });
    $('clear-offer').addEventListener('click', clearOffer);
    var aboutOpen = $('about-open');
    if (aboutOpen) aboutOpen.addEventListener('click', openAbout);
    $('about-close').addEventListener('click', closeAbout);
    $('about-done').addEventListener('click', closeAbout);
    var auClose = $('au-close');
    if (auClose) auClose.addEventListener('click', function () { closeAboutUs(); });
    var auTeam = $('au-goto-team');
    if (auTeam) auTeam.addEventListener('click', function () {
      closeAboutUs();
      if (window.BlackRamOpenTeam) window.BlackRamOpenTeam(); else if (window.BlackRamTeam) window.BlackRamTeam.open();
    });
    var auRig = $('au-goto-rig');
    if (auRig) auRig.addEventListener('click', openRigFromAbout);
    bindCallSheet();
    bindComboJumps();
    enhanceNav();
    bindUiShell();
    bindRateCheck();
    setupPull();
    bindDeliverSheet();
    bindCompareSheet();
    recallTruckAt();
    // Truck location still updates the saved spot. Load Boards stay put until a manual refresh.
    document.addEventListener('blackram:truckloc', function () {
      syncTruckAt();
    });
    watchTabbar();
    bindRigDiagram();
    loadDieselPrices();
    var ver = $('app-version');
    if (ver) ver.textContent = APP_VERSION;
    var sSave = $('settings-relay-save');
    var sClear = $('settings-relay-clear');
    var sPin = $('settings-relay-pin');
    if (sSave) sSave.addEventListener('click', function () {
      var v = sPin ? String(sPin.value || '').trim() : '';
      if (!v) {
        var sst = $('settings-relay-status');
        if (sst) { sst.textContent = 'Type your PIN first.'; sst.className = 'relay-connect-status err'; }
        return;
      }
      setRelayPin(v);
      if (sPin) sPin.value = '';
      if (state.tab === 'searches') renderSearches();
      flushDeliveredOutbox();
    });
    if (sClear) sClear.addEventListener('click', function () {
      setRelayPin('');
      if (sPin) sPin.value = '';
      if (state.tab === 'searches') renderSearches();
    });
    syncSettingsRelayUI();
    // A bare tab hash was already sent to Today by the launch script.
    // A load, a person, or About is a deep link and stays.
    var startHash = String(location.hash || '').replace(/^#/, '');
    var deepLoad = /^load\/\d+\/render(?:\/\d+)?$/i.test(startHash);
    var startRender = window.BlackRamGallery && window.BlackRamGallery.parseHash && window.BlackRamGallery.parseHash(startHash);
    var startTeam = window.BlackRamTeam && window.BlackRamTeam.parseHash && window.BlackRamTeam.parseHash(startHash);
    var startFuel = /^(fuel(?:\/(?:overview|expenses|paydowns))?|fuel-paydown|paydown)$/i.test(startHash);
    var startTab = (startRender || deepLoad) ? 'gallery' : (startFuel ? 'fuel' : tabAlias(startHash));
    if (startFuel && window.BlackRamFuelPay && window.BlackRamFuelPay.syncFromHash) window.BlackRamFuelPay.syncFromHash();
    showTab($('panel-' + startTab) ? startTab : 'today');
    if (isAboutHash(startHash)) openAbout();
    if (startRender && window.BlackRamGallery && window.BlackRamGallery.syncFromHash) {
      window.BlackRamGallery.syncFromHash();
    }
    if (startTeam && window.BlackRamTeam && window.BlackRamTeam.syncFromHash) {
      window.BlackRamTeam.syncFromHash();
    }
    window.addEventListener('hashchange', function () {
      var raw = String(location.hash || '').replace(/^#/, '');
      if (isAboutHash(raw)) { openAbout(); return; }
      var G = window.BlackRamGallery;
      if (G && G.parseHash && G.parseHash(raw)) {
        closeAboutUs(true);
        if (G.syncFromHash) G.syncFromHash();
        return;
      }
      if (G && G.isOpen && G.isOpen()) G.close({ fromHash: true });
      var Tm = window.BlackRamTeam;
      if (Tm && Tm.parseHash && Tm.parseHash(raw)) {
        closeAboutUs(true);
        if (Tm.syncFromHash) Tm.syncFromHash();
        return;
      }
      if (Tm && Tm.isOpen && Tm.isOpen()) Tm.close({ fromHash: true });
      if (/^(fuel(?:\/(?:overview|expenses|paydowns))?|fuel-paydown|paydown)$/i.test(raw)) {
        closeAboutUs(true);
        if (window.BlackRamFuelPay && window.BlackRamFuelPay.syncFromHash) window.BlackRamFuelPay.syncFromHash();
        if (state.tab !== 'fuel') showTab('fuel');
        else if (window.BlackRamFuelPay && window.BlackRamFuelPay.render) window.BlackRamFuelPay.render();
        return;
      }
      var h = tabAlias(raw);
      closeAboutUs(true);
      if (h === 'team') { openTeamHub(); return; }
      if (h && h !== state.tab && $('panel-' + h)) showTab(h);
      else if (h === 'fin' && state.tab === 'fin') renderFinance();
      else if (h === 'fuel' && state.tab === 'fuel' && window.BlackRamFuelPay && window.BlackRamFuelPay.render) window.BlackRamFuelPay.render();
    });
    window.addEventListener('online', function () { flushDeliveredOutbox(); });
    renderCheck();
    refreshFeed();
    refreshSearches();
    flushDeliveredOutbox();
    fetchPullStatus();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        bvHiddenAt = Date.now();
        return;
      }
      if (document.visibilityState === 'visible') {
        flushDeliveredOutbox();
        pickupFinancialsAfterReturn();
        repaintBankFreshness();
        maybeAutoBluevineRefresh({ foreground: true });
        bvHiddenAt = 0;
      }
    });
    window.addEventListener('pageshow', function () {
      pickupFinancialsAfterReturn();
      maybeAutoBluevineRefresh();
    });
    startBankFreshnessWatch();
    maybeAutoBluevineRefresh();
  }

  document.addEventListener('blackram:fleet', function () {
    if (state.tab === 'today' && window.BlackRamToday) BlackRamToday.render();
    else if (state.tab === 'reports') renderReports();
    else if (state.tab === 'kpis') renderKpis();
    else if (state.tab === 'fin') renderFinance();
    else if (state.tab === 'searches') renderSearches();
    else if (state.tab === 'gallery' && window.BlackRamGallery && window.BlackRamGallery.render) window.BlackRamGallery.render();
    else if (state.tab === 'loans' && window.BlackRamLoans) window.BlackRamLoans.render();
    else if (state.tab === 'equity' && window.BlackRamEquity) window.BlackRamEquity.render();
    else if (state.tab === 'maint' && window.BlackRamMaintenance && window.BlackRamMaintenance.render) window.BlackRamMaintenance.render();
  });

  window.BlackRam = {
    compute: compute,
    settings: settings,
    refreshFeed: refreshFeed,
    refreshSearches: refreshSearches,
    monthFigures: monthFigures,
    latestMonth: latestMonth,
    showTab: showTab,
    getFeed: function () { return viewFeed(); },
    getSearches: function () { return state.searches; },
    getScored: function () { return state.scoredSearches; },
    pullsPaused: pullsPaused,
    setPullsPaused: setPullsPaused
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

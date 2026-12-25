/* Black Ram Logistics - Insurance tab (v354).
   Public part: active Progressive commercial auto via TAP, trailer equipment
   protection, and Towlos listing protection. Coverage names, dates, vehicles,
   drivers, and current billing figures. No policy numbers, VINs, phones,
   emails, EIN, account numbers, or street addresses.
   PIN-gated part: ID card image or PDF, plus extra limits, claims, and
   deductibles from the relay /financials payload key "insurance".
   Live Progressive pull stays behind the PIN. Public billing uses the
   verified Dec 25, 2026 figures so a stale portal pull cannot show a
   December due date or an overdue badge.
   Uses v51 tokens; extends window.BlackRamApp. Plain ASCII text. */
(function () {
  'use strict';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var DOC_KEY = 'blackram_ins_docs_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var st = { data: null, loading: false, error: '', fetchedAt: 0, abort: null, cancelled: false };

  var OWN = {
    name: 'Progressive Commercial Auto',
    insurer: 'Progressive',
    agency: 'TAP Insurance Agency',
    start: '2026-10-30',
    end: '2027-10-30',
    updated: '2026-12-18',
    premium: 8411,
    auto: 7480,
    cargoPrem: 921,
    mvcpa: 10,
    reduction: 5055,
    monthly: 659.95,
    remaining: 4999.62,
    nextDue: '2027-01-30',
    nextAmount: 659.95,
    vehicles: '2026 RAM 3500 and 2027 Big Tex trailer',
    types: ['$1,000,000 Non-Trucking Liability', 'Physical Damage on RAM 3500 and Big Tex trailer', '$100,000 Cargo']
  };
  var PAID = [
    ['Down payment', '2026-10-30', 2383.81, 'Paid Oct 30, 2026'],
    ['November installment', '2026-11-27', 1221.62, 'Paid Nov 27, 2026'],
    ['December installment', '2026-12-24', 659.95, 'Paid Dec 24, 2026']
  ];
  var STEPS = [
    ['People first', 'Check everyone. Call 911 if anyone is hurt or the road is blocked.'],
    ['Make it safe', 'Hazards on. Move off the road if the truck can move. Set triangles.'],
    ['Photos and video', 'All four sides of each vehicle, damage close up, plates, the scene, skid marks, the load and the trailer.'],
    ['Other driver', 'Photo of their insurance card, license, plate and company name. Get a witness name. Dash cam clip saved.'],
    ['Police', 'Get an officer and a report number if there is an injury or $1,000 or more of damage. Do not argue fault.'],
    ['Say little', 'Do not admit fault. Do not sign anything or agree to a number on the spot.'],
    ['Call Progressive claims', 'Same day. Use the claims number on the ID card. Give the facts. Write down the claim number and adjuster.'],
    ['Tell the partners', 'Post in the Hot Shot Trucking group with photos. Claudio and Ben log it in the app.'],
    ['Cargo or tire', 'Cargo damage: leave the load as is until the adjuster says move it. Tire problem: the shop must call the tire warranty company before any work.'],
    ['Keep every receipt', 'Tow, hotel, rental, repair, tire. Photograph them the same day.']
  ];
  var DOCS = [
    ['Progressive ID card', 'RAM 3500 and Big Tex trailer on the commercial auto policy.'],
    ['Truck registration and trailer registration', ''],
    ['Driver license and medical card', ''],
    ['Load paperwork', 'Rate con and bill of lading for the load on board'],
    ['Tire and theft contracts', 'Big Tex Trailer World contracts. The repair shop needs the contract info.'],
    ['Pen, phone charger, flashlight, triangles', '']
  ];
  var IDCARDS = [
    { id: 'truck', title: 'RAM 3500 commercial auto', carrier: 'Progressive', insured: 'Sand Lily Pad LLC',
      vehicle: '2026 RAM 3500', coverage: 'Non-trucking liability and physical damage', start: '2026-10-30', end: '2027-10-30', on_file: true },
    { id: 'trailer', title: 'Big Tex trailer', carrier: 'Progressive', insured: 'Sand Lily Pad LLC',
      vehicle: '2027 Big Tex 25GN 40 ft gooseneck', coverage: 'Physical damage', start: '2026-10-30', end: '2027-10-30', on_file: false,
      note: 'Ask TAP for a trailer ID card if the truck card lists the RAM 3500 only.' },
    { id: 'cargo', title: 'Motor truck cargo', carrier: 'Progressive', insured: 'Sand Lily Pad LLC',
      vehicle: 'On the commercial auto policy', coverage: 'Motor truck cargo $100,000', start: '2026-10-30', end: '2027-10-30', on_file: false,
      note: 'Cargo is an endorsement on the commercial auto policy.' }
  ];

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function m0(n) { if (n == null || !isFinite(n)) return '-'; return '$' + Math.round(n).toLocaleString('en-US'); }
  function m2(n) { if (n == null || !isFinite(n)) return '-'; return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function ymd(iso) { var p = String(iso).slice(0, 10).split('-'); return MON[Number(p[1]) - 1] + ' ' + Number(p[2]) + ', ' + p[0]; }
  function md(iso) { var p = String(iso).slice(0, 10).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function daysTo(iso) { var a = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)), t = todayIso(); var b = Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)); return Math.round((a - b) / 86400000); }
  function pin() { try { return (localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); } catch (e) { return ''; } }
  function setPin(v) { try { if (v) localStorage.setItem(PIN_KEY, v); else localStorage.removeItem(PIN_KEY); } catch (e) { /* private mode */ } }
  function root() { return document.getElementById('ins-root'); }

  function fromCache() {
    try {
      var c = sessionStorage.getItem(FIN_KEY); if (!c) return null;
      var j = JSON.parse(c);
      if (j && window.BlackRamBillWaterfall && window.BlackRamBillWaterfall.applyPublicDue) j = window.BlackRamBillWaterfall.applyPublicDue(j);
      return j && j.insurance ? j : null;
    } catch (e) { return null; }
  }
  function fetchData(force) {
    var p = pin();
    if (!p) { st.error = 'nopin'; render(); return; }
    if (st.loading) {
      if (force) { cancelRefresh(); return; }
      return;
    }
    if (!force && st.data && Date.now() - st.fetchedAt < 60000) return;
    st.loading = true;
    st.cancelled = false;
    if (st.abort) { try { st.abort.abort(); } catch (e) { /* ignore */ } }
    st.abort = typeof AbortController === 'function' ? new AbortController() : null;
    if (!st.data) render();
    fetch(RELAY + '/financials', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p }), cache: 'no-store', signal: st.abort ? st.abort.signal : undefined })
      .then(function (resp) {
        return resp.json().catch(function () { return null; }).then(function (j) {
          if (resp.ok && j && j.ok && j.data) {
            st.error = ''; st.fetchedAt = Date.now();
            st.data = j.data.insurance ? ((window.BlackRamBillWaterfall && window.BlackRamBillWaterfall.applyPublicDue) ? window.BlackRamBillWaterfall.applyPublicDue(j.data) : j.data) : null;
            if (!st.data) st.error = 'Insurance details are not on the server yet.';
            try { sessionStorage.setItem(FIN_KEY, JSON.stringify(j.data)); } catch (e) { /* ignore */ }
          } else if (resp.status === 401) {
            st.error = 'wrongpin'; st.data = null;
            try { sessionStorage.removeItem(FIN_KEY); } catch (e) { /* ignore */ }
          } else {
            st.error = (j && j.error) || ('Could not load (' + resp.status + ')');
          }
        });
      })
      .catch(function (err) {
        if (st.cancelled || (err && err.name === 'AbortError')) return;
        st.error = 'Offline - showing the last copy if any.';
      })
      .then(function () { if (st.cancelled) return; st.loading = false; render(); });
  }
  function cancelRefresh() {
    st.cancelled = true;
    if (st.abort) { try { st.abort.abort(); } catch (e) { /* ignore */ } st.abort = null; }
    st.loading = false;
    if (lv.abort) { try { lv.abort.abort(); } catch (e2) { /* ignore */ } lv.abort = null; }
    lv.busy = false;
    clearTimeout(lv.timer); lv.timer = null;
    reqSet(null);
    lv.msg = 'Cancelled';
    if (window.BlackRamPullBar && BlackRamPullBar.toast) BlackRamPullBar.toast('Cancelled', '', null, 2400);
    render();
  }

  var LREQ_KEY = 'blackram_ins_req_v1';
  var LIVE_KEY = 'blackram_ins_live_v1';
  var POLL_MS = 20000, POLL_MAX_MS = 12 * 60 * 1000;
  var lv = { data: null, status: null, msg: '', busy: false, timer: null, loading: false, abort: null, cancelled: false };
  function lvCache() { try { var c = sessionStorage.getItem(LIVE_KEY); if (c) { var j = JSON.parse(c); lv.data = j.data || null; lv.status = j.status || null; } } catch (e) { /* ignore */ } }
  function reqGet() { try { return JSON.parse(localStorage.getItem(LREQ_KEY) || 'null'); } catch (e) { return null; } }
  function reqSet(v) { try { if (v) localStorage.setItem(LREQ_KEY, JSON.stringify(v)); else localStorage.removeItem(LREQ_KEY); } catch (e) { /* ignore */ } }
  function pulling() {
    var r = reqGet(), s = lv.status;
    if (!r && s && s.status === 'requested' && s.webhook_ok !== false && s.requested_at && Date.now() - Date.parse(s.requested_at) < POLL_MAX_MS) return true;
    if (!r) return false;
    if (Date.now() - r.at > POLL_MAX_MS) return false;
    if (s && s.status !== 'requested' && s.status !== 'seeded') {
      var t = Date.parse(s.done_at || s.at || 0);
      if (t && t >= r.at - 60000) return false;
    }
    return true;
  }
  function liveFetch(cb) {
    var p = pin(); if (!p) { if (cb) cb(); return; }
    lv.loading = true;
    if (lv.abort) { try { lv.abort.abort(); } catch (e) { /* ignore */ } }
    lv.abort = typeof AbortController === 'function' ? new AbortController() : null;
    fetch(RELAY + '/insurance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p }), cache: 'no-store', signal: lv.abort ? lv.abort.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
        if (r.ok && j && j.ok) {
          lv.data = j.data || null; lv.status = j.status || null;
          try { sessionStorage.setItem(LIVE_KEY, JSON.stringify({ data: lv.data, status: lv.status })); } catch (e) { /* ignore */ }
        } else if (r.status === 401) { lv.data = null; lv.status = null; }
      }); })
      .catch(function (err) { if (lv.cancelled || (err && err.name === 'AbortError')) return; })
      .then(function () {
        if (lv.cancelled) return;
        lv.loading = false;
        var r = reqGet();
        if (r && !pulling()) {
          var s = lv.status && lv.status.status;
          if (s === 'done') { lv.msg = 'Updated from Progressive'; reqSet(null); }
          else if (s === 'needs_login') { lv.msg = ''; reqSet(null); }
          else if (s === 'error') { lv.msg = ''; reqSet(null); }
          else if (Date.now() - r.at > POLL_MAX_MS) { lv.msg = 'No answer after 12 min. Tap to try again.'; reqSet(null); }
        }
        schedulePoll(); render(); if (cb) cb();
      });
  }
  function schedulePoll() {
    clearTimeout(lv.timer); lv.timer = null;
    if (pulling()) lv.timer = setTimeout(function () { liveFetch(); }, POLL_MS);
  }
  function requestPull() {
    var p = pin(); if (!p) return;
    if (lv.busy || pulling()) { cancelRefresh(); return; }
    lv.cancelled = false;
    lv.busy = true; lv.msg = 'Sending request...'; render();
    if (lv.abort) { try { lv.abort.abort(); } catch (e) { /* ignore */ } }
    lv.abort = typeof AbortController === 'function' ? new AbortController() : null;
    fetch(RELAY + '/insurance-refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: p }), cache: 'no-store', signal: lv.abort ? lv.abort.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
        if (r.ok && j && j.ok) {
          var s = j.status || {};
          reqSet({ at: Date.parse(s.requested_at) || Date.now(), seq: s.seq || 0 });
          lv.status = s; lv.msg = '';
        } else if (r.status === 401) { lv.msg = 'Wrong PIN.'; }
        else lv.msg = (j && j.error) || ('Could not start (' + r.status + ')');
      }); })
      .catch(function (err) { if (lv.cancelled || (err && err.name === 'AbortError')) return; lv.msg = 'Offline. Tap to try again.'; })
      .then(function () { if (lv.cancelled) return; lv.busy = false; schedulePoll(); render(); });
  }
  function asOfInfo(D) {
    if (!D || !D.as_of) return null;
    var t = new Date(D.as_of); if (isNaN(t.getTime())) return null;
    var days = Math.floor((Date.now() - t.getTime()) / 86400000);
    return { txt: t.toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'numeric', day: 'numeric' }) + (D.source === 'portal' ? ' ' + t.toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }) + ' CT' : ''), days: days, stale: days > 7, src: D.source || '' };
  }

  function card(id, title, sub, body) {
    return '<section class="in-card" id="' + id + '"><div class="in-h"><h3>' + title + '</h3>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>' + body + '</section>';
  }
  function pill(cls, t) { return '<span class="in-pill in-pill-' + cls + '">' + esc(t) + '</span>'; }
  function tile(label, big, sub, tone, jump) {
    var T = window.BlackRamTiles, a = jump && T ? T.jumpAttrs('in-jump', jump, label + ' ' + big + '. Go to the details') : '';
    return '<div class="in-tile in-t-' + (tone || 'ok') + (a ? ' tl-tap tl-corner' : '') + '"' + a + '><span>' + esc(label) + '</span><b>' + esc(big) + '</b><small>' + esc(sub) + '</small></div>';
  }
  function chips(arr) { return '<div class="in-chips">' + arr.map(function (t) { return '<span class="in-chip">' + esc(t) + '</span>'; }).join('') + '</div>'; }
  function kv(k, v) { return '<div class="in-kv"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; }

  function secTiles() {
    var n = daysTo(OWN.nextDue);
    return '<div class="in-tiles">' +
      tile('Progressive', 'Active', 'Through ' + ymd(OWN.end), 'ok', 'in-prog') +
      tile('Billing', 'Current', 'Nothing overdue', 'ok', 'in-bill') +
      tile('Next due', m2(OWN.nextAmount), ymd(OWN.nextDue) + ' (' + n + ' d)', n <= 10 ? 'warn' : 'ok', 'in-bill') +
      tile('Warranties', 'Active', 'Tire, wheel, and theft', 'ok', 'in-warr') +
      tile('Towlos', 'Listing', 'Protect+ up to $35,000', 'ok', 'in-towlos') +
      '</div>';
  }

  function secProgressive() {
    return card('in-prog', 'Progressive Commercial Auto', 'Progressive County Mutual Ins Co via TAP',
      '<div class="in-pol"><div class="in-pol-h"><b>Sand Lily Pad LLC</b>' + pill('ok', 'Active') + '</div>' +
      kv('Insurer', 'Progressive County Mutual Ins Co') +
      kv('Agency', 'TAP Insurance Agency') +
      kv('Term', ymd(OWN.start) + ' to ' + ymd(OWN.end)) +
      kv('Amended', ymd(OWN.updated) + ', premium reduction ' + m2(OWN.reduction)) +
      kv('Vehicles', OWN.vehicles) +
      kv('12-month premium and fees', m0(OWN.premium)) +
      kv('Monthly', m2(OWN.monthly)) +
      '</div>' +
      '<div class="in-sub">Premium split</div>' +
      '<div class="in-rows">' +
      '<div class="in-row"><span>Auto</span><b>' + m0(OWN.auto) + '</b></div>' +
      '<div class="in-row"><span>Motor Truck Cargo</span><b>' + m0(OWN.cargoPrem) + '</b></div>' +
      '<div class="in-row"><span>TX MVCPA fee</span><b>' + m0(OWN.mvcpa) + '</b></div>' +
      '<div class="in-row"><span>Total</span><b>' + m0(OWN.premium) + '</b></div>' +
      '</div>');
  }
  function secCoverage() {
    return card('in-cov', 'Coverage', 'Declarations effective Dec 18, 2026',
      '<div class="in-rows">' +
      '<div class="in-row"><span>Non-Trucking Liability (BI/PD)</span><b>$1,000,000 CSL<small>$1,080</small></b></div>' +
      '<div class="in-row"><span>Motor Truck Cargo</span><b>$100,000 / $1,000 deductible<small>$921</small></b></div>' +
      '<div class="in-row"><span>Comprehensive</span><b>Stated amount, $5,000 deductible<small>$1,802 total</small></b></div>' +
      '<div class="in-row"><span>Collision</span><b>Stated amount, $5,000 deductible<small>$3,220 total</small></b></div>' +
      '<div class="in-row"><span>Uninsured / Underinsured Motorist</span><b>$30,000 / $60,000<small>$277</small></b></div>' +
      '<div class="in-row"><span>UM Property Damage</span><b>$25,000 / $250 deductible<small>$750</small></b></div>' +
      '<div class="in-row"><span>Personal Injury Protection</span><b>$2,500<small>$351</small></b></div>' +
      '<div class="in-row"><span>Medical Payments</span><b>Rejected</b></div>' +
      '</div>');
  }
  function secVehicles() {
    return card('in-veh', 'Covered vehicles', 'Stated amount and loss payee',
      '<div class="in-veh-card"><div class="in-pol-h"><b>2026 RAM 3500</b>' + pill('ok', 'Covered') + '</div>' +
      kv('Stated amount', '$81,145') +
      kv('Radius / miles', '500+ mi radius, 60,000-79,999 mi/yr') +
      kv('Comprehensive', '$5,000 deductible, $1,561') +
      kv('Collision', '$5,000 deductible, $2,694') +
      kv('Vehicle total', '$6,713') +
      kv('Loss payee', 'JPMorgan Chase Bank, N.A.') +
      '</div>' +
      '<div class="in-veh-card"><div class="in-pol-h"><b>2027 Big Tex Trailer</b>' + pill('ok', 'Covered') + '</div>' +
      kv('Stated amount', '$26,280') +
      kv('Radius', '500+ mi radius') +
      kv('Comprehensive', '$5,000 deductible, $241') +
      kv('Collision', '$5,000 deductible, $526') +
      kv('Vehicle total', '$767') +
      kv('Loss payee', 'Synchrony') +
      '</div>' +
      '<div class="in-sub">Rated drivers</div>' +
      '<div class="in-rows">' +
      '<div class="in-row"><span>Claudio Dias</span><b>Rated driver</b></div>' +
      '<div class="in-row"><span>Benjamin Smokovich</span><b>Rated driver</b></div>' +
      '<div class="in-row"><span>Meshach Riley</span><b>Removed Dec 18, 2026</b></div>' +
      '</div>' +
      '<div class="in-sub">Rated commodities</div>' +
      chips(['Other Building Supplies', 'Other Consumer Goods']));
  }

  function secBilling() {
    var n = daysTo(OWN.nextDue);
    var paid = PAID.map(function (r) {
      return '<div class="in-row"><span>' + esc(r[0]) + '</span><b>' + m2(r[2]) + '<small>' + esc(r[3]) + '</small></b></div>';
    }).join('');
    return card('in-bill', 'Billing', 'Current / nothing overdue',
      '<p class="in-call in-call-ok">December installment <b>' + m2(659.95) + '</b> paid Dec 24, 2026. Next payment <b>' + m2(OWN.nextAmount) + '</b> due <b>' + ymd(OWN.nextDue) + '</b> (' + n + ' d).</p>' +
      '<div class="in-big">' + m2(OWN.remaining) + '<span>remaining balance</span></div>' +
      '<div class="in-rows">' + paid +
      '<div class="in-row"><span>Next due</span><b>' + m2(OWN.nextAmount) + '<small>' + ymd(OWN.nextDue) + '. Monthly on the 30th through Aug 30, 2027. Feb 28 in February.</small></b></div>' +
      '<div class="in-row"><span>Remaining</span><b>' + m2(OWN.remaining) + '</b></div>' +
      '</div>');
  }

  function secWarranties() {
    return card('in-warr', 'Equipment protection', 'Active warranties',
      '<div class="in-pol"><div class="in-pol-h"><b>7-Year Tire &amp; Wheel Service Contract</b>' + pill('ok', 'Active') + '</div>' +
      kv('Trailer', '2027 Big Tex 25GN-40') +
      kv('Sold by', 'Big Tex Trailer World') +
      kv('Started', 'Oct 5, 2026') +
      kv('Price', '$497') +
      '</div>' +
      '<div class="in-pol"><div class="in-pol-h"><b>Theft Service Contract</b>' + pill('ok', 'Active') + '</div>' +
      kv('Trailer', '2027 Big Tex 25GN-40') +
      kv('Sold by', 'Big Tex Trailer World') +
      kv('Started', 'Oct 5, 2026') +
      kv('Price', '$209') +
      '</div>' +
      '<p class="in-fine">Before any trailer tire work, the shop must call the warranty company. Keep the contract with the truck papers.</p>');
  }

  function secTowlos() {
    return card('in-towlos', 'Towlos Protect+', 'Listing protection',
      '<div class="in-pol"><div class="in-pol-h"><b>Trailer rental physical damage</b>' + pill('ok', 'Listing') + '</div>' +
      kv('Limit', 'Up to $35,000') +
      kv('Covers', 'Trailer physical damage on Towlos rentals') +
      kv('Does not cover', 'Liability or cargo') +
      '</div>' +
      '<p class="in-fine">Protect+ activates once trailer value, VIN, and plate are added on Towlos. Commercial renters need a COI naming Sand Lily Pad LLC as loss payee.</p>');
  }

  function secLive() {
    var D = lv.data, S = lv.status || {}, busy = lv.busy || pulling();
    var a = asOfInfo(D);
    var line;
    if (busy) line = '<span class="ip-st ip-st-busy" role="status"><i class="ip-spin" aria-hidden="true"></i>' + esc(lv.busy ? (lv.msg || 'Sending request...') : 'Pulling from Progressive...') + '</span>';
    else if (S.status === 'needs_login') line = '<span class="ip-st ip-st-bad" role="status">Sign-in needed</span>';
    else if (S.status === 'error') line = '<span class="ip-st ip-st-bad" role="status">Pull failed' + (S.note ? ': ' + esc(S.note) : '') + '</span>';
    else if (lv.msg) line = '<span class="ip-st" role="status">' + esc(lv.msg) + '</span>';
    else line = '';
    var n = daysTo(OWN.nextDue);
    var head = '<div class="ip-head"><div class="ip-asof' + (a && a.stale ? ' stale' : '') + '">' + (a ? 'As of ' + esc(a.txt) + (a.src ? ' <small>' + esc(a.src) + '</small>' : '') + (a.stale ? ' <small>' + a.days + ' d old</small>' : '') : 'Verified Dec 25, 2026') + '</div>' +
      '<button type="button" class="in-btn ip-btn" id="in-prog-refresh"' + (busy ? ' aria-busy="true" aria-label="Tap again to cancel" title="Tap again to cancel"' : '') + '>' + (busy ? '<i class="ip-spin" aria-hidden="true"></i>Tap again to cancel' : 'Refresh from Progressive') + '</button></div>' + (line ? '<div class="ip-line">' + line + '</div>' : '');
    var bill = '<div class="ip-bill ip-ok"><div><span>Next bill</span><b>' + m2(OWN.nextAmount) + '</b></div><div class="ip-due"><span>Due ' + md(OWN.nextDue) + '</span><b>' + n + ' d</b><small>Current / nothing overdue</small></div></div>';
    var tiles = '<div class="ip-tiles">' +
      tile('NTL', '$1M CSL', 'Non-trucking liability', 'ok') +
      tile('Cargo', '$100k', '$1,000 deductible', 'ok') +
      tile('Premium', m0(OWN.premium), '12-month total and fees', 'ok') +
      '</div>';
    return card('in-live', 'Progressive live', 'Current billing', head + bill + tiles);
  }

  function limitsRows(rows) {
    return '<div class="in-rows">' + rows.map(function (r) {
      return '<div class="in-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + (r[2] ? '<small>' + esc(r[2]) + '</small>' : '') + '</b></div>';
    }).join('') + '</div>';
  }
  function secLimits(I) {
    var o = I.own;
    if (!o || !o.limits) return '';
    return card('in-lim', 'Limits and deductibles', 'From the dec page', limitsRows(o.limits));
  }
  function secClaims(I) {
    var c = (I.claims || []).map(function (x) {
      return '<div class="in-claim"><div class="in-claim-h"><b>' + md(x.date) + ' ' + esc(x.title) + '</b>' + pill('warn', x.status) + '</div>' +
        '<p>' + esc(x.detail) + '</p><p class="in-fine">' + esc(x.status_note) + '</p></div>';
    }).join('');
    if (!c) return '';
    return card('in-claims', 'Claim history', '', c);
  }
  function lockCard(msg) {
    return '<section class="in-card in-lock" id="in-lock"><div class="in-lock-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></g></svg></div>' +
      '<h3>ID cards and extra limits are locked</h3><p class="in-fine">' + esc(msg) + '</p>' +
      '<form id="in-pin-form" class="in-pin" autocomplete="off"><input id="in-pin" type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="btn primary">Unlock</button></form></section>';
  }

  function secSteps() {
    return card('in-steps', 'After an accident', 'Do these in order',
      '<ol class="in-steps">' + STEPS.map(function (s, i) { return '<li><i>' + (i + 1) + '</i><div><b>' + esc(s[0]) + '</b><p>' + esc(s[1]) + '</p></div></li>'; }).join('') + '</ol>');
  }
  function docState() { try { return JSON.parse(localStorage.getItem(DOC_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function secDocs() {
    var s = docState();
    return card('in-docs', 'Carry in the truck', 'Tap to check off',
      '<div class="in-docs">' + DOCS.map(function (d, i) {
        return '<button type="button" class="in-doc' + (s[i] ? ' on' : '') + '" data-in-doc="' + i + '" aria-pressed="' + (s[i] ? 'true' : 'false') + '"><span class="in-ck" aria-hidden="true"></span><span class="in-dt"><b>' + esc(d[0]) + '</b>' + (d[1] ? '<small>' + esc(d[1]) + '</small>' : '') + '</span></button>';
      }).join('') + '</div>');
  }

  function privCard(I, id) {
    var c = I && I.id_cards;
    if (!c) return null;
    if (Array.isArray(c)) {
      for (var i = 0; i < c.length; i++) { if (c[i] && c[i].id === id) return c[i]; }
      return null;
    }
    return c[id] || null;
  }
  function oneIdCard(pub, I) {
    var priv = privCard(I, pub.id);
    var pills = pub.on_file ? pill('ok', 'On file') : pill('warn', 'Ask TAP if needed');
    var rows = '';
    function row(k, v) { if (!v) return; rows += '<div class="in-kv"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; }
    row('Carrier', pub.carrier || 'Not on file');
    row('Insured', pub.insured);
    row('Vehicle', pub.vehicle);
    row('Coverage', pub.coverage);
    if (pub.start && pub.end) row('Effective', ymd(pub.start) + ' to ' + ymd(pub.end));
    var extra = '', acts = '';
    if (!pub.on_file) {
      extra = '<p class="in-fine">' + esc(pub.note || '') + '</p>';
    } else if (priv && (priv.image_b64 || priv.pdf_b64 || priv.policy_number || priv.vin || priv.agent)) {
      if (priv.image_b64) {
        extra += '<button type="button" class="in-id-shot" data-in-idimg="' + esc(pub.id) + '" aria-label="Open full ID card">' +
          '<img alt="' + esc(pub.title) + ' ID card" src="data:' + esc(priv.image_mime || 'image/png') + ';base64,' + priv.image_b64 + '"></button>';
      }
      if (priv.pdf_b64) {
        acts += '<button type="button" class="in-btn" data-in-idpdf="' + esc(pub.id) + '">Save PDF</button>';
      }
    } else {
      extra = '<p class="in-fine">Unlock to see the full card image.</p>';
    }
    return '<div class="in-pol' + (pub.on_file ? '' : ' in-miss') + '"><div class="in-pol-h"><b>' + esc(pub.title) + '</b><span class="in-id-pills">' + pills + '</span></div>' +
      rows + extra + (acts ? '<div class="in-id-acts">' + acts + '</div>' : '') + '</div>';
  }
  function secIdCards(I) {
    return card('in-idcards', 'ID cards', 'Progressive commercial auto',
      IDCARDS.map(function (c) { return oneIdCard(c, I); }).join(''));
  }
  function openIdPdf(id, I) {
    var priv = privCard(I, id);
    if (!priv || !priv.pdf_b64) return;
    try {
      var bin = atob(priv.pdf_b64), arr = new Uint8Array(bin.length), i;
      for (i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
      var a = document.createElement('a');
      a.href = url; a.download = priv.pdf_name || (id + '-id-card.pdf'); a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    } catch (e) { /* ignore */ }
  }
  function openIdImg(btn) {
    var img = btn && btn.querySelector('img');
    if (!img || !img.src) return;
    var old = document.getElementById('in-id-lite');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'in-id-lite'; box.className = 'in-id-lite'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'ID card');
    box.innerHTML = '<button type="button" class="in-id-lite-x" aria-label="Close">Close</button><img alt="ID card" src="' + img.src + '">';
    function close() { box.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    box.addEventListener('click', function (e) { if (e.target === box || e.target.classList.contains('in-id-lite-x')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(box);
  }

  if (window.BlackRamTiles) window.BlackRamTiles.on('in-jump', function (id) { window.BlackRamTiles.jump(id); });
  function render() {
    var el = root(); if (!el) return;
    if (!st.data && st.error !== 'wrongpin') st.data = fromCache();
    if (!lv.data && !lv.status) lvCache();
    var D = st.data, I = D && D.insurance;
    var gated = '';
    if (I) gated = secLimits(I) + secClaims(I);
    else if (st.error === 'wrongpin') gated = lockCard('Wrong PIN. Try again.');
    else if (st.error === 'nopin') gated = lockCard('Full ID card images and extra limits. Enter the app PIN to see them.');
    else if (st.loading) gated = (window.BlackRamApp && window.BlackRamApp.skeleton) ? window.BlackRamApp.skeleton('Loading insurance') : '<section class="in-card"><p class="in-fine">Loading...</p></section>';
    else if (pin()) gated = lockCard(st.error || 'Loading...');
    var nav = [['in-prog', 'Progressive'], ['in-cov', 'Coverage'], ['in-veh', 'Vehicles'], ['in-bill', 'Billing'], ['in-warr', 'Warranties'], ['in-towlos', 'Towlos'], ['in-idcards', 'ID cards'], ['in-steps', 'Accident'], ['in-docs', 'Documents']];
    el.innerHTML =
      '<div class="in-top"><div><div class="in-kicker">Sand Lily Pad LLC</div><h2>Insurance</h2></div>' +
      '<div class="in-acts"><button type="button" class="in-btn" id="in-refresh" aria-label="Refresh">' + (st.loading ? '...' : 'Refresh') + '</button></div></div>' +
      secTiles() +
      '<nav class="in-jump">' + nav.map(function (j) { return '<a href="#' + j[0] + '" data-in-jump="' + j[0] + '">' + j[1] + '</a>'; }).join('') + '</nav>' +
      (pin() && st.error !== 'wrongpin' ? secLive() : '') +
      secProgressive() + secCoverage() + secVehicles() + secBilling() + secWarranties() + secTowlos() + secIdCards(I) + gated + secSteps() + secDocs() +
      (st.error && st.error !== 'nopin' && st.error !== 'wrongpin' ? '<p class="in-foot">' + esc(st.error) + '</p>' : '');
    bind();
  }
  function bind() {
    var el = root(); if (!el) return;
    var f = document.getElementById('in-pin-form');
    if (f) f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = (document.getElementById('in-pin').value || '').trim();
      if (!v) return;
      setPin(v); st.error = ''; st.data = null; fetchData(true); liveFetch();
    });
    var r = document.getElementById('in-refresh');
    if (r) r.addEventListener('click', function () { if (st.loading || lv.loading) { cancelRefresh(); return; } fetchData(true); liveFetch(); });
    var pr = document.getElementById('in-prog-refresh');
    if (pr) pr.addEventListener('click', function () { requestPull(); });
    el.querySelectorAll('[data-in-jump]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); var t = document.getElementById(a.getAttribute('data-in-jump')); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    });
    el.querySelectorAll('[data-in-doc]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = docState(), k = b.getAttribute('data-in-doc');
        if (s[k]) delete s[k]; else s[k] = 1;
        try { localStorage.setItem(DOC_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
        b.classList.toggle('on', !!s[k]); b.setAttribute('aria-pressed', s[k] ? 'true' : 'false');
      });
    });
    el.querySelectorAll('[data-in-idimg]').forEach(function (b) {
      b.addEventListener('click', function () { openIdImg(b); });
    });
    el.querySelectorAll('[data-in-idpdf]').forEach(function (b) {
      b.addEventListener('click', function () { var D2 = st.data || fromCache(); openIdPdf(b.getAttribute('data-in-idpdf'), D2 && D2.insurance); });
    });
  }

  function css() {
    if (document.getElementById('in-css')) return;
    var s = document.createElement('style'); s.id = 'in-css';
    s.textContent =
      '.ip-head{display:flex;align-items:center;justify-content:space-between;gap:var(--s-1);flex-wrap:wrap}' +
      '.ip-asof{font-size:12px;font-weight:800;color:var(--c-take);background:var(--c-take-bg);border-radius:var(--radius-pill);padding:4px 10px}' +
      '.ip-asof small{font-weight:700;opacity:.85;margin-left:4px}.ip-asof.stale{color:var(--c-maybe);background:var(--c-maybe-bg)}' +
      '.ip-btn{display:inline-flex;align-items:center;gap:6px;min-height:40px}.ip-btn[disabled]{opacity:.75}' +
      '.ip-spin{width:12px;height:12px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;display:inline-block;animation:ipspin .8s linear infinite}' +
      '@keyframes ipspin{to{transform:rotate(360deg)}}' +
      '.ip-line{margin-top:-4px}.ip-st{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;color:var(--c-text-2)}' +
      '.ip-st-busy{color:var(--c-gold)}.ip-st-bad{color:#FCA5A5}' +
      '.ip-bill{display:flex;justify-content:space-between;align-items:stretch;gap:var(--s-1);border-radius:var(--radius-md);padding:var(--s-1h);border:1px solid var(--c-line)}' +
      '.ip-bill span{display:block;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--c-text-3)}' +
      '.ip-bill b{display:block;font-size:28px;font-weight:900;line-height:1.1;color:var(--num-yellow,var(--c-gold))}' +
      '.ip-due{text-align:right}.ip-due small{display:block;font-size:11px;color:var(--c-text-3);font-weight:700}' +
      '.ip-ok{background:var(--c-take-bg);border-color:var(--c-take)}.ip-ok .ip-due b{color:var(--c-take)}' +
      '.ip-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s-1)}' +
      '@media (max-width:360px){.ip-tiles{grid-template-columns:repeat(2,1fr)}}' +
      '#ins-root{display:flex;flex-direction:column;gap:var(--s-1h);padding-bottom:var(--s-3)}' +
      '.in-top{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--s-1)}' +
      '.in-top h2{margin:0;font-size:var(--fs-2xl);font-weight:var(--fw-black);color:var(--c-text-1);letter-spacing:-.01em;font-family:"Archivo Black","Archivo",sans-serif}' +
      '.in-kicker{font-size:14px;font-weight:400;letter-spacing:.05em;text-transform:uppercase;color:var(--c-gold);font-family:"Archivo",system-ui,sans-serif;line-height:1;font-synthesis:none}' +
      '.in-btn{min-height:36px;padding:0 14px;border-radius:var(--radius-pill);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-weight:800;font-size:var(--fs-sm);cursor:pointer}' +
      '.in-tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:var(--s-1)}' +
      '@media (min-width:720px){.in-tiles{grid-template-columns:repeat(5,1fr)}}' +
      '.in-tile{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-md);padding:var(--s-1) var(--s-1);min-width:0;display:flex;flex-direction:column;gap:2px}' +
      '.in-tile span{font-size:11px;font-weight:700;color:var(--c-text-3)}' +
      '.in-tile b{font-size:var(--fs-lg);font-weight:900;color:var(--num-yellow,var(--c-gold,#F2C94C));line-height:1.15;font-family:"Archivo Black","Archivo",sans-serif}' +
      '.in-tile small{font-size:11px;color:var(--c-text-3);line-height:1.25}' +
      '.in-t-warn b{color:var(--c-maybe)}.in-t-warn{border-color:var(--c-maybe)}.in-t-bad b{color:#FCA5A5}.in-t-bad{border-color:#F87171}' +
      '.in-jump{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:-2px 0}' +
      '.in-jump a{flex:none;font-size:var(--fs-xs);font-weight:700;color:var(--c-text-3);text-decoration:none;padding:4px 10px;border-radius:var(--radius-pill);background:var(--c-surface-1)}' +
      '.in-card{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-lg);padding:var(--s-2) var(--s-2) var(--s-1h);display:flex;flex-direction:column;gap:var(--s-1h);scroll-margin-top:calc(var(--appbar-h) + 8px)}' +
      '.in-h{display:flex;align-items:baseline;justify-content:space-between;gap:var(--s-1);flex-wrap:wrap}' +
      '.in-h h3{margin:0;font-size:var(--fs-lg);font-weight:var(--fw-black);color:var(--c-text-1);font-family:"Archivo Black","Archivo",sans-serif}' +
      '.in-h span{font-size:var(--fs-xs);font-weight:700;color:var(--c-text-3)}' +
      '.in-pol{background:var(--c-surface-2);border-radius:var(--radius-md);padding:var(--s-1h);display:flex;flex-direction:column;gap:6px}' +
      '.in-pol-h{display:flex;align-items:center;justify-content:space-between;gap:var(--s-1)}' +
      '.in-pol-h b{font-size:var(--fs-md);font-weight:800;color:var(--c-text-1)}' +
      '.in-miss{border:1px dashed var(--c-line-strong);background:var(--c-surface-2)}' +
      '.in-pill{flex:none;font-size:11px;font-weight:800;padding:2px 9px;border-radius:var(--radius-pill);white-space:nowrap}' +
      '.in-pill-ok{background:var(--c-take-bg);color:var(--c-take)}.in-pill-warn{background:var(--c-maybe-bg);color:var(--c-maybe)}.in-pill-bad{background:rgba(248,113,113,.14);color:#FCA5A5}' +
      '.in-kv{display:flex;justify-content:space-between;gap:var(--s-1);font-size:var(--fs-sm);color:var(--c-text-3);padding:3px 0;border-bottom:1px solid var(--c-line)}' +
      '.in-kv:last-of-type{border-bottom:0}.in-kv b{color:var(--c-text-1);font-weight:700;text-align:right;min-width:0}' +
      '.in-fine{margin:0;font-size:var(--fs-xs);color:var(--c-text-3);line-height:1.4}' +
      '.in-chips{display:flex;flex-wrap:wrap;gap:6px}' +
      '.in-chip{font-size:11px;font-weight:700;padding:3px 9px;border-radius:var(--radius-pill);background:var(--c-surface-3);color:var(--c-text-2)}' +
      '.in-big{font-size:var(--fs-3xl);font-weight:var(--fw-black);color:var(--num-yellow,var(--c-gold));line-height:1.1;font-family:"Archivo Black","Archivo",sans-serif}' +
      '.in-big span{display:block;font-size:var(--fs-sm);font-weight:700;color:var(--c-text-3);font-family:"Archivo",sans-serif}' +
      '.in-veh-card{background:var(--c-surface-2);border-radius:var(--radius-md);padding:var(--s-1h);display:flex;flex-direction:column;gap:6px}' +
      '.in-sub{font-size:var(--fs-xs);font-weight:800;color:var(--c-text-3);text-transform:uppercase;letter-spacing:.06em;margin-top:4px}' +
      '.in-rows{display:flex;flex-direction:column}' +
      '.in-row{display:flex;justify-content:space-between;align-items:flex-start;gap:var(--s-1);padding:7px 0;border-bottom:1px solid var(--c-line);font-size:var(--fs-sm);color:var(--c-text-2)}' +
      '.in-row:last-child{border-bottom:0}.in-row>span{flex:0 1 46%;min-width:0}.in-row b{flex:1;text-align:right;font-weight:800;color:var(--c-text-1);min-width:0}' +
      '.in-row b small{display:block;font-size:11px;font-weight:600;color:var(--c-text-3);margin-top:1px}' +
      '.in-call{margin:0;padding:var(--s-1) var(--s-1h);border-radius:var(--radius-sm);font-size:var(--fs-sm);font-weight:600;line-height:1.35}.in-call b{font-weight:800}' +
      '.in-call-ok{background:var(--c-take-bg);color:var(--c-take)}.in-call-warn{background:var(--c-maybe-bg);color:var(--c-maybe)}.in-call-bad{background:rgba(248,113,113,.14);color:#FCA5A5}' +
      '.in-claim{background:var(--c-surface-2);border-radius:var(--radius-md);padding:var(--s-1h);display:flex;flex-direction:column;gap:6px}.in-claim p{margin:0;font-size:var(--fs-sm);color:var(--c-text-2);line-height:1.4}' +
      '.in-claim-h{display:flex;justify-content:space-between;gap:var(--s-1);align-items:flex-start;flex-wrap:wrap}.in-claim-h b{font-size:var(--fs-md);color:var(--c-text-1);flex:1;min-width:0}' +
      '.in-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:var(--s-1)}' +
      '.in-steps li{display:flex;gap:var(--s-1h);align-items:flex-start}' +
      '.in-steps i{flex:none;width:26px;height:26px;border-radius:50%;background:var(--c-accent);color:#14111f;font-style:normal;font-weight:900;font-size:13px;display:grid;place-items:center;margin-top:1px}' +
      '.in-steps b{display:block;font-size:var(--fs-md);color:var(--c-text-1)}.in-steps p{margin:1px 0 0;font-size:var(--fs-sm);color:var(--c-text-2);line-height:1.4}' +
      '.in-docs{display:flex;flex-direction:column;gap:6px}' +
      '.in-doc{display:flex;align-items:center;gap:var(--s-1h);min-height:var(--tap);padding:var(--s-1) var(--s-1h);border-radius:var(--radius-md);border:1px solid var(--c-line);background:var(--c-surface-2);color:var(--c-text-1);text-align:left;cursor:pointer;font:inherit}' +
      '.in-ck{flex:none;width:22px;height:22px;border-radius:7px;border:2px solid var(--c-line-strong)}' +
      '.in-doc.on .in-ck{background:var(--c-take);border-color:var(--c-take);box-shadow:inset 0 0 0 4px var(--c-surface-2)}' +
      '.in-dt b{display:block;font-size:var(--fs-sm);font-weight:800}.in-dt small{display:block;font-size:11px;color:var(--c-text-3);margin-top:1px}' +
      '.in-foot{margin:0;font-size:11px;color:var(--c-text-3);text-align:center;line-height:1.4}' +
      '.in-lock{align-items:center;text-align:center;padding:var(--s-4) var(--s-2)}' +
      '.in-lock h3{margin:0;font-size:var(--fs-xl);font-weight:800;color:var(--c-text-1)}' +
      '.in-lock-ico{width:56px;height:56px;border-radius:50%;background:var(--c-surface-3);color:var(--c-accent-hi);display:grid;place-items:center}.in-lock-ico svg{width:28px;height:28px}' +
      '.in-pin{display:flex;gap:var(--s-1);width:100%;max-width:320px}' +
      '.in-pin input{flex:1;min-width:0;min-height:var(--tap);padding:0 var(--s-1h);border-radius:var(--radius-sm);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-size:var(--fs-base)}' +
      '.in-id-pills{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;flex:none}' +
      '.in-id-acts{display:flex;gap:var(--s-1);margin-top:8px}' +
      '.in-id-shot{display:block;width:100%;margin-top:8px;padding:0;border:1px solid var(--c-line);border-radius:var(--radius-md);background:var(--c-surface-1);cursor:pointer;overflow:hidden}' +
      '.in-id-shot img{display:block;width:100%;height:auto}' +
      '.in-id-lite{position:fixed;inset:0;z-index:80;background:rgba(8,6,14,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}' +
      '.in-id-lite img{max-width:100%;max-height:calc(100% - 48px);object-fit:contain;background:#fff;border-radius:6px}' +
      '.in-id-lite-x{position:absolute;top:10px;right:10px;min-height:var(--tap);padding:0 14px;border:0;border-radius:var(--radius-pill);background:var(--c-surface-2);color:var(--c-text-1);font:inherit;font-weight:800;cursor:pointer}' +
      '.in-kv b{overflow-wrap:anywhere}';
    document.head.appendChild(s);
  }

  function onShow() { render(); fetchData(false); liveFetch(); }
  function init() {
    css();
    document.addEventListener('blackram:tab', function (e) { if (e.detail && e.detail.tab === 'ins') onShow(); });
    if (document.documentElement.getAttribute('data-tab') === 'ins') onShow();
  }
  window.BlackRamInsurance = {
    render: render,
    refresh: function () { fetchData(true); },
    facts: function () {
      return {
        ownEnd: OWN.end,
        nextDue: OWN.nextDue,
        coiText: 'Progressive commercial auto via TAP is active through ' + ymd(OWN.end) + '. Ask Claudio for the current certificate of insurance.'
      };
    }
  };
  window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { insurance: window.BlackRamInsurance });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

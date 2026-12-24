/* Black Ram Logistics - Insurance tab (v72+).
   Public part (this file): insurer names, coverage types, renewal dates, tire warranty program, accident steps, documents to carry,
   and ID card summaries (carrier, insured, year/make/model, coverage type, effective and expiration dates).
   PIN-gated part: limits, deductibles, premiums, payments, drivers, claims, open items, plus the full ID card image or PDF,
   the policy number, the VIN and the agent contact. These come from the relay /financials
   payload key "insurance" (built on the box by insurance_build.py, pushed with push_financials.py). Nothing financial is in this repo.
   Public ID card rows never include a VIN, plate, full policy number, phone, email or address. Those stay behind the PIN.
   Policy numbers in the rest of the tab show the last 4 only. No phones, emails, addresses, VINs, DOBs or license numbers in the public part.
   v121: "Progressive live" card on top reads relay /insurance (KV insurance + ins_status, parsed on the box by
   progressive-pull/prog_finish.py, last 4 only) and "Refresh from Progressive" posts /insurance-refresh (routine runs a
   read-only portal pull), then polls every 20 s for up to 12 min.
   Uses v51 tokens; extends window.BlackRamApp (never overwrites it). Plain ASCII text. */
(function () {
  'use strict';
  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var DOC_KEY = 'blackram_ins_docs_v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var st = { data: null, loading: false, error: '', fetchedAt: 0, abort: null, cancelled: false };

  /* public facts (no dollar figures) */
  var OWN = { name: 'Sand Lily Pad policy', insurer: 'Progressive County Mutual Insurance Company', agency: 'TAP Insurance Agency', last4: '4265',
    naic: '29203', start: '2026-10-30', end: '2027-10-30', updated: '2026-12-18',
    role: 'Our own commercial auto policy on the RAM 3500 and the 2027 Big Tex trailer. Updated 12/18/2026.',
    types: ['Non-trucking liability', 'Uninsured motorist', 'Injury protection', 'Comprehensive', 'Collision', 'Motor truck cargo'] };
  var TOTNI = { name: 'Totni policy', insurer: 'United Financial Casualty (Progressive)', agency: 'Marquee Insurance Group', last4: '8412',
    start: '2025-12-10', end: '2026-12-10', role: 'Totni liability for loads under MC 1122113. The COI lists our Ram.',
    types: ['Auto liability', 'Motor truck cargo', 'Refrigeration breakdown', 'Injury protection', 'Uninsured motorist'] };
  var TOT_STEPS = [
    ['Call Totni first', 'If you are hauling under MC 1122113, tell Totni dispatch and safety right away, before the other driver leaves if you can. Ask them how they want the claim started.'],
    ['Liability goes through Totni', 'Totni is the named insured on the primary liability policy. Ask Totni and Marquee for the claim number and the adjuster. Do not guess a number.'],
    ['Then our own policy', 'Truck or trailer damage and cargo: also open a claim with Progressive through TAP on our policy and write down that claim number too.'],
    ['Get it in writing', 'Ask Totni for the claim number, who the adjuster is, and whether our cargo or their cargo coverage applies. Post it in the group.'],
    ['New drivers and riders', 'Totni must approve any new driver with its insurer. Passengers need Totni written rider authorization first.'],
    ['Settlements', 'Totni signs any release with us. Read it first. Do not sign anything alone, the 11/6 mirror settlement went through Totni, Meshach and Ben.']
  ];
  var STEPS = [
    ['People first', 'Check everyone. Call 911 if anyone is hurt or the road is blocked.'],
    ['Make it safe', 'Hazards on. Move off the road if the truck can move. Set triangles.'],
    ['Photos and video', 'All four sides of each vehicle, damage close up, plates, the scene, skid marks, the load and the trailer.'],
    ['Other driver', 'Photo of their insurance card, license, plate and company name. Get a witness name. Dash cam clip saved.'],
    ['Police', 'Get an officer and a report number if there is an injury or $1,000 or more of damage (Texas rule). Do not argue fault.'],
    ['Say little', 'Do not admit fault. Do not sign anything or agree to a number on the spot.'],
    ['Call Progressive claims', 'Same day. Use the claims number on the ID card or dec page. Give the policy last 4 and the facts. Write down the claim number and adjuster.'],
    ['Call Totni', 'If you were hauling under MC 1122113, tell Totni dispatch and safety right away, and tell the broker if the load is affected.'],
    ['Tell the partners', 'Post in the Hot Shot Trucking group with photos. Claudio and Ben log it in the app.'],
    ['Cargo or tire', 'Cargo damage: leave the load as is until the adjuster says move it. Tire problem: the shop must call the tire warranty company before any work.'],
    ['Keep every receipt', 'Tow, hotel, rental, repair, tire. Photograph them the same day.']
  ];
  var DOCS = [
    ['Progressive ID card', 'Truck card. Trailer is not listed on it (ask TAP for a trailer card).'],
    ['Totni COI', 'Dated 10/23/2026. Ends 12/10/2026, get the renewal.'],
    ['Truck registration and trailer registration', ''],
    ['Totni lease and authority papers', 'MC 1122113'],
    ['Driver license and medical card', ''],
    ['Load paperwork', 'Rate con and bill of lading for the load on board'],
    ['Tire warranty contract', 'TrailerGard, the repair shop needs the contract info'],
    ['Pen, phone charger, flashlight, triangles', '']
  ];
  /* Public ID card facts only. Full image, policy number, VIN and agent contact come from I.id_cards after PIN unlock. */
  var IDCARDS = [
    { id: 'truck', title: 'Truck commercial auto', carrier: 'Progressive County Mutual', insured: 'Sand Lily Pad LLC',
      vehicle: '2026 Ram 3500', coverage: 'Texas liability (commercial auto)', start: '2026-10-30', end: '2027-10-30', on_file: true },
    { id: 'trailer', title: 'Trailer', carrier: 'Progressive County Mutual', insured: 'Sand Lily Pad LLC',
      vehicle: '2027 Big Tex trailer', coverage: 'Texas liability (commercial auto)', start: '2026-10-30', end: '2027-10-30', on_file: false,
      note: 'The truck card lists the Ram only. Ask TAP for a trailer ID card.' },
    { id: 'cargo', title: 'Motor truck cargo', carrier: 'Progressive County Mutual', insured: 'Sand Lily Pad LLC',
      vehicle: 'On the commercial auto policy', coverage: 'Motor truck cargo', start: '2026-10-30', end: '2027-10-30', on_file: false,
      note: 'Cargo is an endorsement on the commercial auto policy. No separate cargo ID card is on file.' },
    { id: 'gl', title: 'General liability', carrier: '', insured: 'Sand Lily Pad LLC',
      vehicle: '', coverage: 'General liability', start: '', end: '', on_file: false,
      note: 'No general liability ID card or policy is on file.' }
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

  /* ---------- data (PIN-gated) ---------- */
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


  /* ---------- live Progressive pull (relay /insurance + /insurance-refresh, KV insurance + ins_status) ---------- */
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
      .catch(function (err) { if (lv.cancelled || (err && err.name === 'AbortError')) return; /* offline: keep last copy */ })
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
  function dueTone(n) { return n < 0 ? 'bad' : (n <= 3 ? 'bad' : (n <= 10 ? 'warn' : 'ok')); }
  function k0(n) { if (n == null || !isFinite(n)) return '-'; return n >= 1000 ? '$' + (Math.round(n / 100) / 10).toString().replace(/\.0$/, '') + 'k' : '$' + Math.round(n); }
  function covShort(D) {
    var c = {}; (D.coverages || []).forEach(function (x) { c[x.name] = x; });
    function n(str) { var m = String(str || '').match(/\$([\d,]+)/g); return m ? m.map(function (v) { return Number(v.replace(/[$,]/g, '')) / 1000; }) : []; }
    var bi = n(c['Bodily injury'] && c['Bodily injury'].limit), pd = n(c['Property damage'] && c['Property damage'].limit);
    var um = n(c['UM/UIM'] && c['UM/UIM'].limit), pip = c['PIP'] && c['PIP'].limit;
    return { liab: bi.length >= 2 && pd.length ? bi[0] + '/' + bi[1] + '/' + pd[0] : '-', um: um.length >= 2 ? um[0] + '/' + um[1] : '-', pip: pip ? k0(n(pip)[0] * 1000) : '-' };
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
    var head = '<div class="ip-head"><div class="ip-asof' + (a && a.stale ? ' stale' : '') + '">' + (a ? 'As of ' + esc(a.txt) + (a.src ? ' <small>' + esc(a.src) + '</small>' : '') + (a.stale ? ' <small>' + a.days + ' d old</small>' : '') : 'Not pulled yet') + '</div>' +
      '<button type="button" class="in-btn ip-btn" id="in-prog-refresh"' + (busy ? ' aria-busy="true" aria-label="Tap again to cancel" title="Tap again to cancel"' : '') + '>' + (busy ? '<i class="ip-spin" aria-hidden="true"></i>Tap again to cancel' : 'Refresh from Progressive') + '</button></div>' + (line ? '<div class="ip-line">' + line + '</div>' : '');
    if (!D) return card('in-live', 'Progressive live', 'Policy ...4265', head + '<p class="in-fine">No data on the server yet.</p>');
    var B = D.billing || {}, nd = B.next_due ? daysTo(B.next_due) : null, tone = nd == null ? 'ok' : dueTone(nd);
    var bill = '<div class="ip-bill ip-' + tone + '"><div><span>Next bill</span><b>' + m2(B.next_amount) + '</b></div><div class="ip-due"><span>Due ' + (B.next_due ? md(B.next_due) : '-') + '</span><b>' + (nd == null ? '-' : (nd < 0 ? (-nd) + ' d late' : nd === 0 ? 'Today' : nd + ' d')) + '</b><small>Autopay ' + esc(B.autopay || 'unknown') + '</small></div></div>';
    var cs = covShort(D), V = D.vehicles || [], ram = V[0] || {}, trl = V[1] || {}, cg = D.cargo || {};
    var tiles = '<div class="ip-tiles">' +
      tile('Liability', cs.liab, 'per person / accident / property ($k)', 'ok') +
      tile('Cargo', cg.limit ? cg.limit.replace(',000', 'k') : '-', 'Ded ' + (cg.deductible || '-') + (cg.endorsement ? ', ' + cg.endorsement : ''), 'ok') +
      tile((ram.make || 'Truck') + ' comp/coll', k0(ram.stated), 'Stated, ' + k0(ram.comp_ded) + ' ded' + (ram.loss_payee ? ', ' + ram.loss_payee : ''), 'ok') +
      tile((trl.make || 'Trailer') + ' comp/coll', k0(trl.stated), 'Stated, ' + k0(trl.comp_ded) + ' ded' + (trl.loss_payee ? ', ' + trl.loss_payee : ''), 'ok') +
      tile('UM/UIM', cs.um, 'per person / accident ($k)', 'ok') +
      tile('PIP', cs.pip, 'each person. Med pay rejected', 'ok') + '</div>';
    var sch = B.schedule || [], paid = {}, mx = 0, t = todayIso(), nextSeen = false;
    (B.paid || []).forEach(function (x) { paid[x[0]] = 1; });
    sch.forEach(function (x) { mx = Math.max(mx, x[1]); });
    var bars = sch.length ? '<div class="ip-bars" role="img" aria-label="Payment schedule, ' + sch.length + ' payments">' + sch.map(function (x) {
      var cls = paid[x[0]] ? 'paid' : (!nextSeen && x[0] >= t ? (nextSeen = true, 'next') : (x[0] < t ? 'late' : ''));
      return '<div class="ip-bar ' + cls + '" title="' + esc(md(x[0]) + ' ' + m2(x[1])) + '"><i style="height:' + Math.max(x[1] / (mx || 1) * 100, 6).toFixed(0) + '%"></i><span>' + MON[+x[0].slice(5, 7) - 1].charAt(0) + '</span></div>';
    }).join('') + '</div><div class="ip-legend"><span><i class="paid"></i>Paid</span><span><i class="next"></i>Next</span><span><i></i>Later</span><b>' + sch.filter(function (x) { return !paid[x[0]]; }).length + ' left, ' + m0(sch.filter(function (x) { return !paid[x[0]]; }).reduce(function (s2, x) { return s2 + x[1]; }, 0)) + '</b></div>' : '';
    var SP = D.snapshot_pro || {}, spd = SP.deadline ? daysTo(SP.deadline) : null;
    var spOk = /connected|complete|active/i.test(SP.status || '') && !/not/i.test(SP.status || '');
    var snap = SP.required ? '<div class="in-call ip-call in-call-' + (spOk ? 'ok' : (spd != null && spd <= 3 ? 'bad' : 'warn')) + '"><b>Snapshot Pro required</b> Dashcams in every vehicle, connected' + (SP.deadline ? ' by ' + md(SP.deadline) + ' (' + (spd < 0 ? (-spd) + ' d past' : spd + ' d') + ')' : '') + '. Status: ' + esc(SP.status || 'unknown') + '. Missing it can cancel the policy.</div>' : '';
    var TT = D.totni || {}, td = TT.coi_expires ? daysTo(TT.coi_expires) : null;
    var tot = TT.coi_expires ? '<div class="in-call ip-call in-call-' + (td < 0 ? 'bad' : td <= 14 ? 'bad' : td <= 30 ? 'warn' : 'ok') + '"><b>Totni COI ends ' + md(TT.coi_expires) + '/' + TT.coi_expires.slice(2, 4) + '</b> ' + (td < 0 ? (-td) + ' d ago' : td + ' d') + '. Separate policy (...' + esc(TT.last4 || '') + '), not in our login. Get the renewal.</div>' : '';
    var drv = (D.drivers || []).map(function (d) { return '<span class="in-chip' + (d.excluded ? ' ip-x' : '') + '">' + esc(d.name) + (d.excluded ? ' EXCLUDED' : '') + '</span>'; }).join('');
    return card('in-live', 'Progressive live', 'Policy ...' + esc((D.policy || {}).last4 || '') + ' ' + esc((D.policy || {}).named_insured || ''),
      head + bill + tiles + bars + snap + tot + (drv ? '<div class="in-chips">' + drv + '</div>' : ''));
  }

  /* ---------- pieces ---------- */
  function card(id, title, sub, body) {
    return '<section class="in-card" id="' + id + '"><div class="in-h"><h3>' + title + '</h3>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>' + body + '</section>';
  }
  function pill(cls, t) { return '<span class="in-pill in-pill-' + cls + '">' + esc(t) + '</span>'; }
  function tile(label, big, sub, tone, jump) {
    var T = window.BlackRamTiles, a = jump && T ? T.jumpAttrs('in-jump', jump, label + ' ' + big + '. Go to the details') : '';
    return '<div class="in-tile in-t-' + (tone || 'ok') + (a ? ' tl-tap tl-corner' : '') + '"' + a + '><span>' + esc(label) + '</span><b>' + esc(big) + '</b><small>' + esc(sub) + '</small></div>';
  }
  function countText(iso) {
    var n = daysTo(iso);
    if (n < 0) return 'ended ' + (-n) + ' d ago';
    return n + ' d left';
  }
  function tones(iso) { var n = daysTo(iso); return n < 0 ? 'bad' : (n <= 30 ? 'warn' : 'ok'); }

  function secTiles() {
    return '<div class="in-tiles">' +
      tile('Our policy', 'Active', 'Renews ' + md(OWN.end) + '/' + OWN.end.slice(0, 4) + ' (' + countText(OWN.end) + ')', tones(OWN.end), 'in-pols') +
      tile('Totni policy', countText(TOTNI.end), 'COI ends ' + ymd(TOTNI.end), tones(TOTNI.end), 'in-totni') +
      tile('Trailer tires', '7 yr', 'TrailerGard to Oct 2033', 'ok', 'in-tire') +
      '</div>';
  }
  function chips(arr) { return '<div class="in-chips">' + arr.map(function (t) { return '<span class="in-chip">' + esc(t) + '</span>'; }).join('') + '</div>'; }
  function secPolicies() {
    function one(P) {
      return '<div class="in-pol"><div class="in-pol-h"><b>' + esc(P.name) + '</b>' + pill(tones(P.end) === 'ok' ? 'ok' : 'warn', countText(P.end)) + '</div>' +
        '<div class="in-kv"><span>Insurer</span><b>' + esc(P.insurer) + '</b></div>' +
        (P.naic ? '<div class="in-kv"><span>NAIC</span><b>' + esc(P.naic) + '</b></div>' : '') +
        '<div class="in-kv"><span>Agency</span><b>' + esc(P.agency) + '</b></div>' +
        '<div class="in-kv"><span>Policy</span><b>...' + esc(P.last4) + '</b></div>' +
        '<div class="in-kv"><span>Term</span><b>' + md(P.start) + '/' + P.start.slice(2, 4) + ' to ' + md(P.end) + '/' + P.end.slice(2, 4) + '</b></div>' +
        (P.updated ? '<div class="in-kv"><span>Updated</span><b>' + ymd(P.updated) + '</b></div>' : '') +
        '<p class="in-fine">' + esc(P.role) + '</p>' + chips(P.types) + '</div>';
    }
    return card('in-pols', 'Our policy', 'Progressive via TAP', one(OWN));
  }
  function secScan() {
    return card('in-scan', 'Dec 18 policy update', 'Progressive via TAP',
      '<div class="in-rows">' +
      '<div class="in-row"><span>Carrier</span><b>Progressive County Mutual Insurance Company<small>NAIC 29203</small></b></div>' +
      '<div class="in-row"><span>Policy</span><b>...' + esc(OWN.last4) + '<small>10/30/2026 to 10/30/2027, updated 12/18/2026</small></b></div>' +
      '<div class="in-row"><span>Term premium</span><b>$8,401.00<small>Down from $14,240.00. Remainder-of-term reduction $5,055.00</small></b></div>' +
      '<div class="in-row"><span>Payment plan</span><b>$659.95/mo<small>12/30/2026 through 07/30/2027, final $659.97 on 08/30/2027</small></b></div>' +
      '<div class="in-row"><span>Scheduled drivers</span><b>Claudio Dias and Benjamin Smokovich<small>Meshach Riley removed</small></b></div>' +
      '<div class="in-row"><span>Certificate holder</span><b>Guardian Express LLC<small>La Crosse, WI</small></b></div>' +
      '</div>' +
      '<div class="in-sub">Coverages</div>' +
      '<div class="in-rows">' +
      '<div class="in-row"><span>Non-trucking liability (NTL)</span><b>$1,000,000 CSL</b></div>' +
      '<div class="in-row"><span>Motor truck cargo</span><b>$100,000<small>$1,000 deductible</small></b></div>' +
      '<div class="in-row"><span>UM / UIM</span><b>$30,000 / $60,000</b></div>' +
      '<div class="in-row"><span>UM property damage</span><b>$25,000<small>$250 deductible</small></b></div>' +
      '<div class="in-row"><span>PIP</span><b>$2,500 / person</b></div>' +
      '<div class="in-row"><span>RAM 3500</span><b>$81,145 stated<small>Comprehensive $5,000 ded · Collision $5,000 ded</small></b></div>' +
      '<div class="in-row"><span>2027 Big Tex trailer</span><b>$26,280 stated<small>Comprehensive $5,000 ded · Collision $5,000 ded</small></b></div>' +
      '</div>' +
      '<p class="in-call in-call-warn"><b>Open note, Dec 23 from TAP Insurance:</b> Geotab camera extension requested from Progressive. Send the tracking number once received, then the install date and a mounted photo. Big Tex stays as-is (not derated).</p>');
  }

  /* gated */
  function secPremium(I) {
    var o = I.own, mx = 0; o.premium_split.forEach(function (r) { mx = Math.max(mx, r[1]); });
    var bars = o.premium_split.map(function (r) {
      return '<div class="in-bar"><span>' + esc(r[0]) + '</span><div class="in-bar-t"><i style="width:' + Math.max(r[1] / mx * 100, 2).toFixed(1) + '%"></i></div><b>' + m0(r[1]) + '</b></div>';
    }).join('');
    var veh = o.vehicles.map(function (v) {
      return '<div class="in-veh"><div class="in-veh-h"><b>' + esc(v.name) + '</b><span>Stated ' + m0(v.stated) + '</span></div>' +
        '<div class="in-veh-f"><span>Premium ' + m0(v.total) + '</span><span>Deductibles ' + m0(v.ded) + '</span><span>Loss payee ' + esc(v.payee) + '</span></div></div>';
    }).join('');
    return card('in-prem', 'Premium', m0(o.total) + ' a year',
      '<div class="in-big">' + m2(o.monthly) + '<span>a month, includes a ' + m0(o.installment_fee) + ' installment fee</span></div>' + bars +
      '<p class="in-fine">' + esc(o.note_stated) + '</p>' + veh);
  }
  function limitsRows(rows) {
    return '<div class="in-rows">' + rows.map(function (r) {
      return '<div class="in-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + (r[2] ? '<small>' + esc(r[2]) + '</small>' : '') + '</b></div>';
    }).join('') + '</div>';
  }
  function secLimits(I) {
    var o = I.own;
    return card('in-lim', 'Limits and deductibles', 'From the dec page',
      '<div class="in-sub">Our policy ...' + esc(o.last4) + '</div>' + limitsRows(o.limits) +
      '<p class="in-fine">' + esc(o.cargo_note) + ' Radius ' + esc(o.radius.toLowerCase()) + '. Rated for ' + esc(o.commodities.toLowerCase()) + '.</p>');
  }
  function secPay(I) {
    var o = I.own, paid = {}; (o.paid || []).forEach(function (p) { paid[p[0] || p.date] = 1; });
    var nextIso = null;
    var t = todayIso();
    o.schedule.forEach(function (s) { if (!nextIso && !paid[s[0]] && s[0] >= t) nextIso = s[0]; });
    var dots = ['<div class="in-dot paid" title="Down payment"><i></i><span>' + md(o.down.date) + '</span></div>'].concat(o.schedule.map(function (s) {
      var cls = paid[s[0]] ? 'paid' : (s[0] === nextIso ? 'next' : (s[0] < t ? 'late' : ''));
      return '<div class="in-dot ' + cls + '"><i></i><span>' + md(s[0]) + '</span></div>';
    })).join('');
    var left = o.schedule.filter(function (s) { return !paid[s[0]]; });
    var leftTot = left.reduce(function (a, s) { return a + s[1]; }, 0);
    var nxt = nextIso ? o.schedule.filter(function (s) { return s[0] === nextIso; })[0] : null;
    return card('in-pay', 'Payments', esc(o.plan),
      (nxt ? '<p class="in-call in-call-' + (daysTo(nextIso) <= 5 ? 'bad' : 'ok') + '">Next payment <b>' + m2(nxt[1]) + '</b> due <b>' + ymd(nextIso) + '</b> (' + daysTo(nextIso) + ' d)</p>' : '') +
      '<div class="in-dots">' + dots + '</div>' +
      '<div class="in-rows"><div class="in-row"><span>Down payment ' + md(o.down.date) + '</span><b>' + m2(o.down.amount) + '<small>' + esc(o.down.note) + '</small></b></div>' +
      '<div class="in-row"><span>Left to pay</span><b>' + m2(leftTot) + '<small>' + left.length + ' payments, monthly ones are not tracked as paid yet</small></b></div>' +
      '<div class="in-row"><span>Who pays</span><b>' + esc(o.payer) + '</b></div></div>' +
      '<p class="in-fine">Legend: filled = paid, gold = next, empty = later.</p>');
  }
  function secDrivers(I) {
    var o = I.own;
    var rows = o.drivers.map(function (d) {
      return '<div class="in-row"><span>' + esc(d[0]) + '</span><b class="' + (d[1] === 'EXCLUDED' ? 'in-neg' : '') + '">' + esc(d[1]) + '</b></div>';
    }).join('');
    return card('in-drv', 'Drivers and endorsements', '',
      '<p class="in-call in-call-bad">' + esc(o.driver_warning) + '</p><div class="in-rows">' + rows + '</div>' +
      '<div class="in-sub">Endorsements</div>' + chips(o.endorsements));
  }
  function secClaims(I) {
    var c = (I.claims || []).map(function (x) {
      return '<div class="in-claim"><div class="in-claim-h"><b>' + md(x.date) + ' ' + esc(x.title) + '</b>' + pill('warn', x.status) + '</div>' +
        '<p>' + esc(x.detail) + '</p><p class="in-fine">' + esc(x.status_note) + '</p><p class="in-fine">' + esc(x.progressive) + '</p></div>';
    }).join('');
    return card('in-claims', 'Claim history', '1 incident', c || '<p class="in-fine">No claims on file.</p>');
  }
  function secNeed(I) {
    return card('in-need', 'Still need (' + I.need.length + ')', 'Ours. Totni list is above',
      '<ul class="in-list">' + I.need.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>');
  }
  function lockCard(msg) {
    return '<section class="in-card in-lock" id="in-lock"><div class="in-lock-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></g></svg></div>' +
      '<h3>Limits, premiums and claims are locked</h3><p class="in-fine">' + esc(msg) + '</p>' +
      '<form id="in-pin-form" class="in-pin" autocomplete="off"><input id="in-pin" type="password" inputmode="numeric" placeholder="App PIN" aria-label="App PIN" />' +
      '<button type="submit" class="btn primary">Unlock</button></form></section>';
  }


  /* ---------- Totni section ---------- */
  var TOT_COMPARE_PUB = [
    ['Primary liability (hurts other people or property)', 'Totni primary while hauling under MC 1122113 (lease section 7). Schedule A is blank, so not confirmed in writing.', 'We carry a liability policy too. Unlock for limits.'],
    ['Cargo', 'Cargo coverage on the COI.', 'Cargo coverage with the Cargo Plus endorsement. Which pays first: need from Claudio.'],
    ['Physical damage (Ram and trailer)', 'Not shown on the COI.', 'Comprehensive and collision on both. Ours is the only physical damage on file.'],
    ['Injury protection and uninsured motorist', 'On the COI.', 'On our policy. Which pays first: need from Claudio.'],
    ['Bobtail / non-trucking, occupational accident', 'Not shown on the COI.', 'Non-trucking liability $1,000,000 CSL is on our Progressive policy as of 12/18/2026.']
  ];
  var TOT_LEASE = [
    ['Fee', '13% of gross freight. The other 87% is credited to us.'],
    ['What the 13% covers', 'Totni admin: load coordination, dispatch support, billing, collections and settlement. It does not buy our insurance.'],
    ['We pay', 'Maintenance, tires, repairs, fuel, DEF, tolls, parking, and our own physical damage cover.'],
    ['Deductions the lease allows', 'Insurance charges only as listed in Schedule A, fuel advances, repairs Totni paid for us, escrow only if signed, tolls and permits.'],
    ['Settlement', 'Weekly statements. Pay within 15 days of the signed BOL and POD (our revision).'],
    ['Ending it', '30 days written notice. Totni releases plates and refunds unused prepaid registration (our revision). Kansas law.']
  ];
  function pctTerm(P) {
    var a = Date.UTC(+P.start.slice(0, 4), +P.start.slice(5, 7) - 1, +P.start.slice(8, 10)), b = Date.UTC(+P.end.slice(0, 4), +P.end.slice(5, 7) - 1, +P.end.slice(8, 10));
    var t = todayIso(), n = Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10));
    return Math.max(0, Math.min(100, (n - a) / (b - a) * 100));
  }
  function secTotni(I) {
    var T = I && I.totni;
    var n = daysTo(TOTNI.end), tone = tones(TOTNI.end);
    var head = '<div class="in-sechead"><div class="in-kicker">Totni Enterprise LLC | MC 1122113</div><h2>Totni insurance</h2></div>';
    var pol = card('in-totni', 'Totni policy', 'Past lease, historical',
      '<div class="in-big in-big-' + tone + '">' + (n < 0 ? 'Expired ' + (-n) + ' d ago' : n + ' days left') + '<span>COI on file ends ' + ymd(TOTNI.end) + '</span></div>' +
      '<div class="in-term"><i style="width:' + pctTerm(TOTNI).toFixed(1) + '%"></i></div>' +
      '<div class="in-term-l"><span>' + md(TOTNI.start) + '/' + TOTNI.start.slice(2, 4) + '</span><span>' + md(TOTNI.end) + '/' + TOTNI.end.slice(2, 4) + '</span></div>' +
      (n <= 30 ? '<p class="in-call in-call-' + (n < 0 ? 'bad' : 'warn') + '">Past Totni COI ended ' + md(TOTNI.end) + '. Sand Lily Pad is no longer leased onto Totni. Ask Claudio for the current certificate.</p>' : '') +
      '<div class="in-pol"><div class="in-kv"><span>Carrier</span><b>' + esc(TOTNI.insurer) + '</b></div><div class="in-kv"><span>Agency</span><b>' + esc(TOTNI.agency) + '</b></div>' +
      '<div class="in-kv"><span>Named insured</span><b>Totni Enterprise LLC</b></div><div class="in-kv"><span>Policy</span><b>...' + esc(TOTNI.last4) + '</b></div></div>' + chips(TOTNI.types) +
      (T ? '<div class="in-sub">Limits and deductibles on the COI</div>' + limitsRows(T.limits) : '<p class="in-fine">Unlock to see limits and deductibles.</p>'));
    var coi = card('in-coi', 'COI status', '10/23/2026 on file',
      '<div class="in-stat">' + pill('ok', 'COI dated 10/23/2026') + pill('ok', 'Our Ram scheduled') + pill('ok', 'We are additional insured') + pill(n <= 30 ? 'warn' : 'ok', 'Ends ' + md(TOTNI.end)) + pill('bad', 'Renewed COI: need') + pill('warn', 'Holder name typo') + '</div>' +
      '<ul class="in-list">' + (T ? T.coi_notes : [
        'Our 2026 Ram 3500 is a scheduled auto on the COI.',
        'Sand Lily Pad is the certificate holder and is marked additional insured.',
        'The holder name is misspelled on the COI. Ask Marquee to fix it.',
        'The COI shows no driver list. Whether Meshach is scheduled is not shown.'
      ]).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<p class="in-fine">Need a COI for a broker? Ask Claudio. The producer on file is Marquee Insurance Group.</p>');
    var lease = card('in-lease', 'Lease with Totni', '13% arrangement',
      '<div class="in-rows">' + TOT_LEASE.map(function (r) { return '<div class="in-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>' +
      '<p class="in-call in-call-warn">' + esc(T ? T.lease.status : 'A revised draft is on the box. A signed copy is not. Need from Claudio.') + '</p>' +
      (T ? '<p class="in-fine">' + esc(T.lease.deductions_seen) + '</p>' : '<p class="in-fine">Unlock to see what deductions show up in settlements.</p>'));
    var cmpRows = T ? T.compare.map(function (r) { return [r.topic, 'Totni: ' + r.totni, 'Ours: ' + r.ours, r.first]; })
      : TOT_COMPARE_PUB.map(function (r) { return [r[0], 'Totni: ' + r[1], 'Ours: ' + r[2], null]; });
    var cmp = card('in-cmp', 'Totni vs our policy', 'Who covers what',
      '<div class="in-cmps">' + cmpRows.map(function (r) {
        return '<div class="in-cmp"><b>' + esc(r[0]) + '</b><p><i class="t"></i>' + esc(r[1]) + '</p><p><i class="o"></i>' + esc(r[2]) + '</p>' +
          (r[3] ? '<p class="in-first"><span>Pays first</span>' + esc(r[3]) + '</p>' : '') + '</div>';
      }).join('') + '</div>' + (T ? '' : '<p class="in-fine">Unlock for limits, deductibles and the pays-first notes.</p>'));
    var pay = T ? card('in-tpay', 'Who pays what', 'Totni side',
      '<div class="in-rows">' + T.who_pays.map(function (r) {
        return '<div class="in-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + (r[2] ? '<small class="' + (r[2] === 'Open' ? 'in-open' : 'in-needtag') + '">' + esc(r[2]) + '</small>' : '') + '</b></div>';
      }).join('') + '</div>') : '';
    var steps = card('in-tsteps', 'If it happens under Totni', 'MC 1122113',
      '<ol class="in-steps">' + TOT_STEPS.map(function (s, i) { return '<li><i>' + (i + 1) + '</i><div><b>' + esc(s[0]) + '</b><p>' + esc(s[1]) + '</p></div></li>'; }).join('') + '</ol>' +
      '<p class="in-fine">Do the general accident steps below first (people, photos, police). Phone numbers are not in this app. Use the numbers on the ID card, the COI or Totni\'s paperwork.</p>');
    var need = T ? card('in-tneed', 'Need from Claudio (' + T.need.length + ')', 'Totni',
      '<ul class="in-list">' + T.need.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="in-fine">' + esc(T.risk) + '</p>')
      : '<section class="in-card in-lockline"><p class="in-fine">Unlock with the PIN to see the Totni open items, who paid what, and limits.</p></section>';
    return head + pol + coi + lease + cmp + pay + steps + need;
  }

  /* public */
  function secTire(I) {
    var priv = I ? I.tire : null;
    var price = priv ? '<div class="in-kv"><span>Price</span><b>' + m0(priv.price) + '</b></div><div class="in-kv"><span>Deductible</span><b>' + esc(priv.deductible) + '</b></div>' : '';
    var claims = priv ? '<div class="in-sub">Tire events</div>' + priv.claims.map(function (c) {
      return '<div class="in-ev"><span>' + md(c.date) + '</span><p>' + esc(c.text) + '</p></div>';
    }).join('') : '<p class="in-fine">Unlock to see the tire event history and contract price.</p>';
    return card('in-tire', 'Tire warranty', 'Trailer tires and wheels',
      '<div class="in-pol"><div class="in-pol-h"><b>TrailerGard tire and wheel protection</b>' + pill('ok', 'On file') + '</div>' +
      '<div class="in-kv"><span>Provider</span><b>IAS Warranty Services of Florida</b></div>' +
      '<div class="in-kv"><span>Sold by</span><b>All Pro, Jacksonville FL</b></div>' +
      '<div class="in-kv"><span>Bought</span><b>Oct 5, 2026 with the trailer</b></div>' +
      '<div class="in-kv"><span>Term</span><b>7 years, to Oct 5, 2033</b></div>' +
      '<div class="in-kv"><span>Options</span><b>Commercial use, tandem axle dual wheel</b></div>' + price + '</div>' +
      '<div class="in-sub">How to claim</div><ol class="in-ol"><li>Before any tire work, the repair shop must call the warranty company and get instructions. The claims number is printed on the contract.</li>' +
      '<li>Keep the contract, the shop invoice and photos of the tire and the damage.</li></ol>' +
      '<p class="in-call in-call-warn">Only page 1 of 4 of the contract is on file. Mileage or age limits, exclusions, road hazard terms and the full list of what is covered are not known. Send the other pages.</p>' +
      '<div class="in-pol in-miss"><div class="in-pol-h"><b>Ram 3500 tires</b>' + pill('bad', 'Not on file') + '</div>' +
      '<p class="in-fine">Not on file - send the paperwork. No tire warranty, road hazard plan or mileage warranty for the Ram has been found in the records.</p></div>' + claims);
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
  function expBadge(iso) {
    if (!iso) return '';
    var n = daysTo(iso);
    if (n < 0) return pill('bad', 'Expired ' + (-n) + ' d ago');
    if (n <= 30) return pill('warn', 'Expires in ' + n + ' d');
    return '';
  }
  function oneIdCard(pub, I) {
    var priv = privCard(I, pub.id);
    var pills = (pub.on_file ? pill('ok', 'On file') : pill('bad', 'ID card not on file')) + expBadge(pub.end);
    var rows = '';
    function kv(k, v) { if (!v) return; rows += '<div class="in-kv"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; }
    kv('Carrier', pub.carrier || 'Not on file');
    kv('Insured', pub.insured);
    kv('Vehicle', pub.vehicle);
    kv('Coverage', pub.coverage);
    if (pub.start && pub.end) kv('Effective', ymd(pub.start) + ' to ' + ymd(pub.end));
    var extra = '', acts = '';
    if (!pub.on_file) {
      extra = '<p class="in-fine">' + esc(pub.note || 'ID card not on file') + '</p>';
    } else if (priv && (priv.image_b64 || priv.pdf_b64 || priv.policy_number || priv.vin || priv.agent)) {
      kv('Policy number', priv.policy_number);
      kv('VIN', priv.vin);
      if (priv.agent) {
        var a = priv.agent;
        kv('Agent', a.name ? (a.name + (a.producer ? ' - ' + a.producer : '')) : '');
        kv('Agent phone', a.phone);
        kv('Agent email', a.email);
        kv('Hours', a.hours);
        if (a.note) extra += '<p class="in-fine">' + esc(a.note) + '</p>';
      }
      if (priv.image_b64) {
        extra += '<button type="button" class="in-id-shot" data-in-idimg="' + esc(pub.id) + '" aria-label="Open full ID card">' +
          '<img alt="' + esc(pub.title) + ' ID card" src="data:' + esc(priv.image_mime || 'image/png') + ';base64,' + priv.image_b64 + '"></button>';
      }
      if (priv.pdf_b64) {
        acts += '<button type="button" class="in-btn" data-in-idpdf="' + esc(pub.id) + '">Save PDF</button>';
      }
    } else {
      extra = '<p class="in-fine">Unlock to see the full card, the policy number, the VIN and the agent contact.</p>';
    }
    return '<div class="in-pol' + (pub.on_file ? '' : ' in-miss') + '"><div class="in-pol-h"><b>' + esc(pub.title) + '</b><span class="in-id-pills">' + pills + '</span></div>' +
      rows + extra + (acts ? '<div class="in-id-acts">' + acts + '</div>' : '') + '</div>';
  }
  function secIdCards(I) {
    var on = IDCARDS.filter(function (c) { return c.on_file; }).length;
    return card('in-idcards', 'ID cards', on + ' of ' + IDCARDS.length + ' on file',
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

  /* ---------- render ---------- */

  function secTheft() {
    return card('in-theft', 'Anti-theft devices', 'On hand; some insurers ask',
      '<ul class="in-list">' +
      '<li><b>S5 Coupler Locks steel box sleeve</b> fits over the Demco yellow gooseneck coupler.</li>' +
      '<li><b>Trimax THP XL puck lock</b> locks the sleeve through the side shroud whenever the trailer is unhooked.</li>' +
      '<li>Remove the sleeve before hitching and stow it in the gooseneck toolbox. Install the sleeve and puck lock at every drop.</li>' +
      '<li>Lube the puck lock on the Maintenance SOP (S5 coupler lock). Keep the working key off the trailer and a spare key at home. Key codes are not stored here.</li>' +
      '</ul>');
  }

  if (window.BlackRamTiles) window.BlackRamTiles.on('in-jump', function (id) { window.BlackRamTiles.jump(id); });
  function render() {
    var el = root(); if (!el) return;
    if (!st.data && st.error !== 'wrongpin') st.data = fromCache();
    if (!lv.data && !lv.status) lvCache();
    var D = st.data, I = D && D.insurance;
    var gated;
    if (I) gated = secPremium(I) + secPay(I) + secLimits(I) + secDrivers(I) + secClaims(I);
    else if (st.error === 'wrongpin') gated = lockCard('Wrong PIN. Try again.');
    else if (st.error === 'nopin') gated = lockCard('Limits, deductibles, premiums, payments, drivers and claim status. Enter the app PIN to see them.');
    else if (st.loading) gated = (window.BlackRamApp && window.BlackRamApp.skeleton) ? window.BlackRamApp.skeleton('Loading insurance') : '<section class="in-card"><p class="in-fine">Loading...</p></section>';
    else gated = lockCard(st.error || 'Loading...');
    var nav = [['in-live', 'Live'], ['in-pols', 'Ours'], ['in-scan', '12/18'], ['in-idcards', 'ID cards'], ['in-prem', 'Premium'], ['in-pay', 'Payments'], ['in-lim', 'Limits'], ['in-claims', 'Claims'], ['in-totni', 'Totni'], ['in-cmp', 'Who pays first'], ['in-tire', 'Tires'], ['in-theft', 'Anti-theft'], ['in-steps', 'Accident'], ['in-docs', 'Documents']];
    el.innerHTML =
      '<div class="in-top"><div><div class="in-kicker">Sand Lily Pad LLC</div><h2>Insurance</h2></div>' +
      '<div class="in-acts"><button type="button" class="in-btn" id="in-refresh" aria-label="Refresh">' + (st.loading ? '...' : 'Refresh') + '</button></div></div>' +
      secTiles() +
      '<nav class="in-jump">' + nav.map(function (j) { return '<a href="#' + j[0] + '" data-in-jump="' + j[0] + '">' + j[1] + '</a>'; }).join('') + '</nav>' +
      (pin() && st.error !== 'wrongpin' ? secLive() : '') + secPolicies() + secScan() + secIdCards(I) + gated + secTotni(I) + secTire(I) + secTheft() + secSteps() + secDocs() +
      (I ? secNeed(I) : '') +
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

  /* ---------- styles (v51 tokens) ---------- */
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
      '.ip-warn{background:var(--c-maybe-bg);border-color:var(--c-maybe)}.ip-warn .ip-due b{color:var(--c-maybe)}' +
      '.ip-bad{background:rgba(248,113,113,.14);border-color:#F87171}.ip-bad .ip-due b{color:#FCA5A5}' +
      '.ip-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s-1)}' +
      '@media (max-width:360px){.ip-tiles{grid-template-columns:repeat(2,1fr)}}' +
      '.ip-bars{display:flex;align-items:flex-end;gap:4px;height:76px;padding-top:4px}' +
      '.ip-bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0}' +
      '.ip-bar i{display:block;width:100%;border-radius:4px 4px 1px 1px;background:var(--c-surface-3);border:1px solid var(--c-line-strong)}' +
      '.ip-bar span{font-size:10px;font-weight:800;color:var(--c-text-3);margin-top:3px}' +
      '.ip-bar.paid i{background:var(--c-take);border-color:var(--c-take)}.ip-bar.next i{background:var(--c-gold);border-color:var(--c-gold)}.ip-bar.late i{background:rgba(248,113,113,.5);border-color:#F87171}' +
      '.ip-legend{display:flex;gap:10px;align-items:center;font-size:11px;color:var(--c-text-3);font-weight:700}.ip-legend i{display:inline-block;width:9px;height:9px;border-radius:2px;background:var(--c-surface-3);border:1px solid var(--c-line-strong);margin-right:4px;vertical-align:-1px}' +
      '.ip-legend i.paid{background:var(--c-take);border-color:var(--c-take)}.ip-legend i.next{background:var(--c-gold);border-color:var(--c-gold)}.ip-legend b{margin-left:auto;color:var(--c-text-1)}' +
      '.ip-call{font-size:13px;line-height:1.35}.ip-call b{margin-right:4px}' +
      '.in-chip.ip-x{color:#FCA5A5;border-color:#F87171}' +
      '#ins-root{display:flex;flex-direction:column;gap:var(--s-1h);padding-bottom:var(--s-3)}' +
      '.in-top{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--s-1)}' +
      '.in-top h2{margin:0;font-size:var(--fs-2xl);font-weight:var(--fw-black);color:var(--c-text-1);letter-spacing:-.01em}' +
      '.in-kicker{font-size:14px;font-weight:400;letter-spacing:.05em;text-transform:uppercase;color:var(--c-gold);font-family:"Archivo",system-ui,sans-serif;line-height:1;font-synthesis:none}' +
      '.in-btn{min-height:36px;padding:0 14px;border-radius:var(--radius-pill);border:1px solid var(--c-line-strong);background:var(--c-surface-2);color:var(--c-text-1);font-weight:800;font-size:var(--fs-sm);cursor:pointer}' +
      '.in-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s-1)}' +
      '.in-tile{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-md);padding:var(--s-1) var(--s-1);min-width:0;display:flex;flex-direction:column;gap:2px}' +
      '.in-tile span{font-size:11px;font-weight:700;color:var(--c-text-3)}' +
      '.in-tile b{font-size:var(--fs-lg);font-weight:900;color:var(--num-yellow,var(--c-gold,#F2C94C));line-height:1.15}' +
      '.in-tile small{font-size:11px;color:var(--c-text-3);line-height:1.25}' +
      '.in-t-warn b{color:var(--c-maybe)}.in-t-warn{border-color:var(--c-maybe)}.in-t-bad b{color:#FCA5A5}.in-t-bad{border-color:#F87171}' +
      '.in-jump{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:-2px 0}' +
      '.in-jump a{flex:none;font-size:var(--fs-xs);font-weight:700;color:var(--c-text-3);text-decoration:none;padding:4px 10px;border-radius:var(--radius-pill);background:var(--c-surface-1)}' +
      '.in-card{background:var(--c-surface-1);border:1px solid var(--c-line);border-radius:var(--radius-lg);padding:var(--s-2) var(--s-2) var(--s-1h);display:flex;flex-direction:column;gap:var(--s-1h);scroll-margin-top:calc(var(--appbar-h) + 8px)}' +
      '.in-h{display:flex;align-items:baseline;justify-content:space-between;gap:var(--s-1);flex-wrap:wrap}' +
      '.in-h h3{margin:0;font-size:var(--fs-lg);font-weight:var(--fw-black);color:var(--c-text-1)}' +
      '.in-h span{font-size:var(--fs-xs);font-weight:700;color:var(--c-text-3)}' +
      '.in-pol{background:var(--c-surface-2);border-radius:var(--radius-md);padding:var(--s-1h);display:flex;flex-direction:column;gap:6px}' +
      '.in-pol-h{display:flex;align-items:center;justify-content:space-between;gap:var(--s-1)}' +
      '.in-pol-h b{font-size:var(--fs-md);font-weight:800;color:var(--c-text-1)}' +
      '.in-miss{border:1px dashed #F87171;background:rgba(248,113,113,.06)}' +
      '.in-pill{flex:none;font-size:11px;font-weight:800;padding:2px 9px;border-radius:var(--radius-pill);white-space:nowrap}' +
      '.in-pill-ok{background:var(--c-take-bg);color:var(--c-take)}.in-pill-warn{background:var(--c-maybe-bg);color:var(--c-maybe)}.in-pill-bad{background:rgba(248,113,113,.14);color:#FCA5A5}' +
      '.in-kv{display:flex;justify-content:space-between;gap:var(--s-1);font-size:var(--fs-sm);color:var(--c-text-3);padding:3px 0;border-bottom:1px solid var(--c-line)}' +
      '.in-kv:last-of-type{border-bottom:0}.in-kv b{color:var(--c-text-1);font-weight:700;text-align:right;min-width:0}' +
      '.in-fine{margin:0;font-size:var(--fs-xs);color:var(--c-text-3);line-height:1.4}' +
      '.in-chips{display:flex;flex-wrap:wrap;gap:6px}' +
      '.in-chip{font-size:11px;font-weight:700;padding:3px 9px;border-radius:var(--radius-pill);background:var(--c-surface-3);color:var(--c-text-2)}' +
      '.in-big{font-size:var(--fs-3xl);font-weight:var(--fw-black);color:var(--num-yellow,var(--c-gold));line-height:1.1}' +
      '.in-big span{display:block;font-size:var(--fs-sm);font-weight:700;color:var(--c-text-3)}' +
      '.in-bar{display:grid;grid-template-columns:104px 1fr 56px;align-items:center;gap:var(--s-1);font-size:12px;color:var(--c-text-2);font-weight:700}' +
      '.in-bar b{text-align:right;color:var(--c-text-1);font-weight:800;font-variant-numeric:tabular-nums}' +
      '.in-bar-t{height:12px;border-radius:var(--radius-pill);background:var(--c-surface-3);overflow:hidden}.in-bar-t i{display:block;height:100%;background:var(--c-accent);border-radius:var(--radius-pill)}' +
      '.in-veh{background:var(--c-surface-2);border-radius:var(--radius-md);padding:var(--s-1) var(--s-1h);display:flex;flex-direction:column;gap:4px}' +
      '.in-veh-h{display:flex;justify-content:space-between;gap:var(--s-1);align-items:baseline}.in-veh-h b{color:var(--c-text-1);font-size:var(--fs-md)}.in-veh-h span{font-size:12px;color:var(--c-gold);font-weight:800}' +
      '.in-veh-f{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--c-text-3);font-weight:600}' +
      '.in-sub{font-size:var(--fs-xs);font-weight:800;color:var(--c-text-3);text-transform:uppercase;letter-spacing:.06em;margin-top:4px}' +
      '.in-rows{display:flex;flex-direction:column}' +
      '.in-row{display:flex;justify-content:space-between;align-items:flex-start;gap:var(--s-1);padding:7px 0;border-bottom:1px solid var(--c-line);font-size:var(--fs-sm);color:var(--c-text-2)}' +
      '.in-row:last-child{border-bottom:0}.in-row>span{flex:0 1 46%;min-width:0}.in-row b{flex:1;text-align:right;font-weight:800;color:var(--c-text-1);min-width:0}' +
      '.in-row b small{display:block;font-size:11px;font-weight:600;color:var(--c-text-3);margin-top:1px}.in-row b.in-neg{color:#FCA5A5}' +
      '.in-call{margin:0;padding:var(--s-1) var(--s-1h);border-radius:var(--radius-sm);font-size:var(--fs-sm);font-weight:600;line-height:1.35}.in-call b{font-weight:800}' +
      '.in-call-ok{background:var(--c-take-bg);color:var(--c-take)}.in-call-warn{background:var(--c-maybe-bg);color:var(--c-maybe)}.in-call-bad{background:rgba(248,113,113,.14);color:#FCA5A5}' +
      '.in-dots{display:grid;grid-template-columns:repeat(11,1fr);gap:2px}' +
      '.in-dot{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}.in-dot i{width:14px;height:14px;border-radius:50%;border:2px solid var(--c-line-strong);background:transparent}' +
      '.in-dot span{font-size:9px;color:var(--c-text-3);font-weight:700}.in-dot.paid i{background:var(--c-take);border-color:var(--c-take)}' +
      '.in-dot.next i{background:var(--c-gold);border-color:var(--c-gold)}.in-dot.late i{border-color:#F87171;background:rgba(248,113,113,.4)}' +
      '.in-claim{background:var(--c-surface-2);border-radius:var(--radius-md);padding:var(--s-1h);display:flex;flex-direction:column;gap:6px}.in-claim p{margin:0;font-size:var(--fs-sm);color:var(--c-text-2);line-height:1.4}' +
      '.in-claim-h{display:flex;justify-content:space-between;gap:var(--s-1);align-items:flex-start;flex-wrap:wrap}.in-claim-h b{font-size:var(--fs-md);color:var(--c-text-1);flex:1;min-width:0}' +
      '.in-ev{display:flex;gap:var(--s-1);padding:6px 0;border-bottom:1px solid var(--c-line)}.in-ev:last-child{border-bottom:0}' +
      '.in-ev span{flex:none;width:38px;font-size:12px;font-weight:700;color:var(--c-text-3)}.in-ev p{margin:0;font-size:var(--fs-sm);color:var(--c-text-2);line-height:1.35}' +
      '.in-ol{margin:0;padding-left:20px;font-size:var(--fs-sm);color:var(--c-text-2);line-height:1.45}' +
      '.in-list{margin:0;padding-left:18px;font-size:var(--fs-sm);color:var(--c-text-2);line-height:1.45;display:flex;flex-direction:column;gap:6px}' +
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
      '.in-sechead{margin-top:var(--s-2);padding-top:var(--s-2);border-top:2px solid var(--c-line-strong)}' +
      '.in-sechead h2{margin:0;font-size:var(--fs-2xl);font-weight:var(--fw-black);color:var(--c-text-1);letter-spacing:-.01em}' +
      '.in-big-warn{color:var(--c-maybe)}.in-big-bad{color:#FCA5A5}.in-big-ok{color:var(--c-take)}' +
      '.in-term{height:10px;border-radius:var(--radius-pill);background:var(--c-surface-3);overflow:hidden}.in-term i{display:block;height:100%;background:var(--c-accent);border-radius:var(--radius-pill)}' +
      '.in-term-l{display:flex;justify-content:space-between;font-size:11px;color:var(--c-text-3);font-weight:700;margin-top:-6px}' +
      '.in-stat{display:flex;flex-wrap:wrap;gap:6px}' +
      '.in-cmps{display:flex;flex-direction:column;gap:var(--s-1)}' +
      '.in-cmp{background:var(--c-surface-2);border-radius:var(--radius-md);padding:var(--s-1h);display:flex;flex-direction:column;gap:5px}' +
      '.in-cmp>b{font-size:var(--fs-md);color:var(--c-text-1);line-height:1.25}' +
      '.in-cmp p{margin:0;font-size:var(--fs-sm);color:var(--c-text-2);line-height:1.4;display:flex;gap:8px;align-items:flex-start}' +
      '.in-cmp i{flex:none;width:10px;height:10px;border-radius:3px;margin-top:5px}.in-cmp i.t{background:var(--c-gold)}.in-cmp i.o{background:var(--c-accent)}' +
      '.in-cmp .in-first{display:block;border-top:1px solid var(--c-line);padding-top:6px;margin-top:2px;color:var(--c-text-1);font-weight:600}' +
      '.in-first span{display:block;font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--c-take);margin-bottom:2px}' +
      '.in-row b small.in-open{color:var(--c-maybe);font-weight:800}.in-row b small.in-needtag{color:#FCA5A5;font-weight:800}' +
      '.in-lockline{align-items:center;text-align:center}' +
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
        totniEnd: TOTNI.end,
        totniText: 'Sand Lily Pad is no longer leased onto Totni. Ask Claudio for the current certificate of insurance. The past Totni COI on file ended ' + ymd(TOTNI.end) + '.',
        ownEnd: OWN.end
      };
    }
  };
  window.BlackRamApp = Object.assign(window.BlackRamApp || {}, { insurance: window.BlackRamInsurance });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

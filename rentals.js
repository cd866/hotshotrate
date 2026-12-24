/* Black Ram Logistics - Rig Rentals tab (v349).
   Operator view of the 2027 Big Tex 25GN-40 listing: real field photos,
   published rates, live channels, and a quote calculator that matches
   /rentals/. City, ZIP, and area only. No street address, VIN, EIN,
   phone, or email. Plain ASCII. */
(function () {
  'use strict';

  var SHARE_URL = 'https://cd866.github.io/hotshotrate/rentals/';
  var PUBLIC_HREF = 'rentals/';
  var DAY = 180;
  var WEEK = 945;
  var MONTH = 1512;
  var DEPOSIT = 500;
  var PHOTOS = [
    { src: 'rentals/img/02-real-bigtex-25gn-gooseneck.jpg', webp: 'rentals/img/02-real-bigtex-25gn-gooseneck-display.webp', full: 'rentals/img/02-real-bigtex-25gn-gooseneck.webp', alt: 'Gooseneck and 40 ft deck with yellow straps', cap: 'Gooseneck and 40 ft deck' },
    { src: 'rentals/img/03-real-bigtex-40ft-deck.jpg', webp: 'rentals/img/03-real-bigtex-40ft-deck-display.webp', full: 'rentals/img/03-real-bigtex-40ft-deck.webp', alt: 'Full 40 ft deck view of the Big Tex gooseneck', cap: '40 ft deck view' },
    { src: 'rentals/img/04-real-bigtex-rear-ramps.jpg', webp: 'rentals/img/04-real-bigtex-rear-ramps-display.webp', full: 'rentals/img/04-real-bigtex-rear-ramps.webp', alt: 'Rear mega ramps on the Big Tex gooseneck', cap: 'Rear mega ramps' },
    { src: 'rentals/img/05-real-bigtex-working-rig.jpg', webp: 'rentals/img/05-real-bigtex-working-rig-display.webp', full: 'rentals/img/05-real-bigtex-working-rig.webp', alt: 'Working rig with the loaded Big Tex gooseneck', cap: 'Working rig' }
  ];
  var CHANNELS = [
    { name: 'Black Ram Public Page', status: 'Live', tone: 'live', href: SHARE_URL, note: 'Public listing with real photos and published rates.' },
    { name: 'Towlos', status: 'Live', tone: 'live', href: 'https://towlos.com/listing/gooseneck-trailer/united-states/jacksonville-fl/108070', note: 'Add payout bank and VIN/plate before 1st rental.', badge: 'Add payout bank & VIN/plate before 1st rental' },
    { name: 'BigLoads', status: 'Pending approval', tone: 'wait', href: 'https://www.bigloads.com/dashboard', note: 'Dashboard listing is waiting on approval.' },
    { name: 'Facebook · Black Ram Logistics Page', status: 'Active', tone: 'live', href: 'https://www.facebook.com/profile.php?id=61597884965076', note: '2 live trailer-group shares. 4 hotshot groups pending admin approval.' }
  ];

  var st = { unit: 'days', qty: 3, photo: 0, lb: false };
  var toastTimer = 0;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function moneyDay(n) {
    var v = Math.round(n * 100) / 100;
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function maxQty(unit) { return unit === 'days' ? 90 : 12; }
  function daysFor(unit, qty) {
    if (unit === 'weeks') return qty * 7;
    if (unit === 'months') return qty * 30;
    return qty;
  }
  function tieredPlan(days) {
    var best = { cost: Infinity, months: 0, weeks: 0, days: 0 };
    var maxM = Math.ceil(days / 30) + 1;
    var m, w, remainAfterMonths, maxW, covered, d, cost;
    for (m = 0; m <= maxM; m++) {
      remainAfterMonths = Math.max(0, days - m * 30);
      maxW = Math.ceil(remainAfterMonths / 7) + 1;
      for (w = 0; w <= maxW; w++) {
        covered = m * 30 + w * 7;
        d = Math.max(0, days - covered);
        cost = m * MONTH + w * WEEK + d * DAY;
        if (cost < best.cost || (cost === best.cost && (m + w + d) < (best.months + best.weeks + best.days))) {
          best = { cost: cost, months: m, weeks: w, days: d };
        }
      }
    }
    return best;
  }
  function planBits(plan) {
    var bits = [];
    if (plan.months) bits.push(plan.months + (plan.months === 1 ? ' month' : ' months') + ' at $1,512');
    if (plan.weeks) bits.push(plan.weeks + (plan.weeks === 1 ? ' week' : ' weeks') + ' at $945');
    if (plan.days) bits.push(plan.days + (plan.days === 1 ? ' day' : ' days') + ' at $180');
    return bits.join(' + ');
  }
  function quote() {
    var qty = clamp(parseInt(st.qty, 10) || 1, 1, maxQty(st.unit));
    st.qty = qty;
    var days = daysFor(st.unit, qty);
    var plan = tieredPlan(days);
    return {
      qty: qty,
      days: days,
      plan: plan,
      total: plan.cost,
      perDay: days ? plan.cost / days : 0,
      bits: planBits(plan)
    };
  }
  function quoteText(q) {
    q = q || quote();
    return '2027 Big Tex 25GN-40 · 40 ft gooseneck\n' +
      'Jacksonville, FL 32211\n' +
      q.days + (q.days === 1 ? ' day' : ' days') + ': ' + money(q.total) +
      ' (' + moneyDay(q.perDay) + '/day)\n' +
      'Billed as ' + q.bits + '\n' +
      money(DEPOSIT) + ' refundable deposit\n' +
      SHARE_URL;
  }
  function toast(text) {
    if (window.BlackRamPullBar && typeof BlackRamPullBar.toast === 'function') {
      BlackRamPullBar.toast(text, 'ok', null, 2200);
      return;
    }
    var el = document.getElementById('rn-toast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy'));
      } catch (err) { reject(err); }
    });
  }
  function pic(photo, eager) {
    return '<picture>' +
      '<source srcset="' + esc(photo.webp) + '" type="image/webp" />' +
      '<img src="' + esc(photo.src) + '" alt="' + esc(photo.alt) + '" width="1600" height="1200" decoding="async"' +
      (eager ? '' : ' loading="lazy"') + ' />' +
      '</picture>';
  }

  function heroHtml() {
    var hero = PHOTOS[0];
    return '<article class="rn-card rn-hero" aria-label="Trailer listing">' +
      '<button type="button" class="rn-hero-photo" data-rn-photo="0" aria-label="Enlarge gooseneck photo">' +
      pic(hero, true) +
      '<span class="rn-hero-cap">Real photo · tap to enlarge</span></button>' +
      '<div class="rn-hero-body">' +
      '<p class="rn-kicker">Hotshot trailer rental</p>' +
      '<h1 class="rn-h1">2027 Big Tex 25GN-40</h1>' +
      '<p class="rn-specs">40 ft Deck · 25,900 lb GVWR · 17,130 lb Payload · Jacksonville, FL 32211</p>' +
      '<div class="rn-rates" aria-label="Published rates">' +
      '<div class="rn-rate"><b>$180/day</b><span>Daily</span></div>' +
      '<div class="rn-rate"><b>$945/week</b><span>25% off</span></div>' +
      '<div class="rn-rate"><b>$1,512/month</b><span>72% off</span></div>' +
      '<div class="rn-rate"><b>$500</b><span>Refundable deposit</span></div>' +
      '</div>' +
      '<div class="rn-strip" role="list" aria-label="Real trailer photos">' +
      PHOTOS.map(function (p, i) {
        return '<button type="button" class="rn-shot" role="listitem" data-rn-photo="' + i + '" aria-label="Enlarge ' + esc(p.cap) + '">' +
          pic(p, i === 0) + '<span>' + esc(p.cap) + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="rn-actions">' +
      '<a class="btn gold" id="rn-open" href="' + esc(PUBLIC_HREF) + '" target="_blank" rel="noopener noreferrer">Open Public Page</a>' +
      '<button type="button" class="btn" id="rn-copy-link">Copy Share Link</button>' +
      '<button type="button" class="btn" id="rn-share">Share</button>' +
      '</div></div></article>';
  }

  function channelsHtml() {
    return '<article class="rn-card" aria-label="Live listing channels">' +
      '<p class="rn-kicker">Where it is listed</p>' +
      '<h2 class="rn-h2">Live Listing Channels</h2>' +
      '<div class="rn-channels">' +
      CHANNELS.map(function (c) {
        return '<a class="rn-ch" href="' + esc(c.href) + '" target="_blank" rel="noopener noreferrer">' +
          '<span class="rn-ch-top"><b>' + esc(c.name) + '</b>' +
          '<span class="rn-pill rn-pill-' + c.tone + '">' + esc(c.status) + '</span></span>' +
          (c.badge ? '<span class="rn-badge">' + esc(c.badge) + '</span>' : '') +
          '<span class="rn-ch-note">' + esc(c.note) + '</span></a>';
      }).join('') +
      '</div></article>';
  }

  function calcHtml() {
    var q = quote();
    return '<article class="rn-card" aria-label="Quick operator quote calculator">' +
      '<p class="rn-kicker">Text a hotshot operator</p>' +
      '<h2 class="rn-h2">Quick Operator Quote Calculator</h2>' +
      '<p class="rn-lead">Pick days, weeks, or months. The published daily, weekly, and monthly tiers apply on their own.</p>' +
      '<div class="rn-seg" role="group" aria-label="Rental length">' +
      ['days', 'weeks', 'months'].map(function (u) {
        return '<button type="button" class="rn-seg-btn' + (st.unit === u ? ' is-on' : '') + '" data-rn-unit="' + u + '" aria-pressed="' + (st.unit === u ? 'true' : 'false') + '">' +
          (u === 'days' ? 'Days' : u === 'weeks' ? 'Weeks' : 'Months') + '</button>';
      }).join('') +
      '</div>' +
      '<p class="rn-qty-lab" id="rn-qty-lab">How many <span id="rn-qty-unit">' + esc(st.unit) + '</span></p>' +
      '<div class="rn-qty">' +
      '<button type="button" class="rn-qty-btn" id="rn-qty-minus" aria-label="Decrease quantity">-</button>' +
      '<input id="rn-qty" type="number" min="1" max="' + maxQty(st.unit) + '" value="' + q.qty + '" inputmode="numeric" aria-labelledby="rn-qty-lab" />' +
      '<button type="button" class="rn-qty-btn" id="rn-qty-plus" aria-label="Increase quantity">+</button>' +
      '</div>' +
      '<div class="rn-out" aria-live="polite">' +
      '<div class="rn-out-main"><span>Quote total</span><b id="rn-total">' + money(q.total) + '</b></div>' +
      '<div class="rn-out-side"><span>Effective</span><b id="rn-perday">' + moneyDay(q.perDay) + '/day</b></div>' +
      '<div class="rn-out-side"><span>Window</span><b id="rn-days">' + q.days + (q.days === 1 ? ' day' : ' days') + '</b></div>' +
      '</div>' +
      '<p class="rn-plan" id="rn-plan">' + q.days + (q.days === 1 ? ' day' : ' days') + ' billed as ' + esc(q.bits) + '. ' + money(DEPOSIT) + ' refundable deposit.</p>' +
      '<button type="button" class="btn gold block" id="rn-copy-quote">Copy Quote</button>' +
      '</article>';
  }

  function lightboxHtml() {
    var p = PHOTOS[st.photo] || PHOTOS[0];
    return '<div id="rn-lb" class="rn-lb' + (st.lb ? ' is-open' : '') + '" role="dialog" aria-modal="true" aria-label="Trailer photo"' + (st.lb ? '' : ' hidden') + '>' +
      '<button type="button" class="rn-lb-close" id="rn-lb-close" aria-label="Close photo">Close</button>' +
      '<button type="button" class="rn-lb-nav rn-lb-prev" id="rn-lb-prev" aria-label="Previous photo">Prev</button>' +
      '<img id="rn-lb-img" src="' + esc(p.full || p.src) + '" alt="' + esc(p.alt) + '" />' +
      '<button type="button" class="rn-lb-nav rn-lb-next" id="rn-lb-next" aria-label="Next photo">Next</button>' +
      '<p class="rn-lb-cap" id="rn-lb-cap">' + esc(p.cap) + '</p></div>';
  }

  function paintCalc() {
    var q = quote();
    var unitEl = document.getElementById('rn-qty-unit');
    var qtyEl = document.getElementById('rn-qty');
    var total = document.getElementById('rn-total');
    var per = document.getElementById('rn-perday');
    var days = document.getElementById('rn-days');
    var plan = document.getElementById('rn-plan');
    if (unitEl) unitEl.textContent = st.unit;
    if (qtyEl) { qtyEl.max = String(maxQty(st.unit)); qtyEl.value = String(q.qty); }
    if (total) total.textContent = money(q.total);
    if (per) per.textContent = moneyDay(q.perDay) + '/day';
    if (days) days.textContent = q.days + (q.days === 1 ? ' day' : ' days');
    if (plan) plan.textContent = q.days + (q.days === 1 ? ' day' : ' days') + ' billed as ' + q.bits + '. ' + money(DEPOSIT) + ' refundable deposit.';
    document.querySelectorAll('[data-rn-unit]').forEach(function (btn) {
      var on = btn.getAttribute('data-rn-unit') === st.unit;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function paintLb() {
    var box = document.getElementById('rn-lb');
    if (!box) return;
    var p = PHOTOS[st.photo] || PHOTOS[0];
    var img = document.getElementById('rn-lb-img');
    var cap = document.getElementById('rn-lb-cap');
    box.hidden = !st.lb;
    box.classList.toggle('is-open', st.lb);
    if (img) { img.src = p.full || p.src; img.alt = p.alt; }
    if (cap) cap.textContent = p.cap;
    document.documentElement.classList.toggle('rn-lb-open', st.lb);
  }

  function render() {
    var root = document.getElementById('rentals-root');
    if (!root) return;
    root.innerHTML = '<div class="rn-wrap">' + heroHtml() + channelsHtml() + calcHtml() +
      '<p class="rn-toast" id="rn-toast" hidden></p></div>';
    var old = document.getElementById('rn-lb');
    if (old) old.parentNode.removeChild(old);
    document.body.insertAdjacentHTML('beforeend', lightboxHtml());
    paintLb();
  }

  function openPhoto(i) {
    st.photo = ((i % PHOTOS.length) + PHOTOS.length) % PHOTOS.length;
    st.lb = true;
    paintLb();
  }
  function closePhoto() {
    st.lb = false;
    paintLb();
  }

  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#rn-lb-close') || t.id === 'rn-lb') { closePhoto(); return; }
    if (t.closest('#rn-lb-prev')) { openPhoto(st.photo - 1); return; }
    if (t.closest('#rn-lb-next')) { openPhoto(st.photo + 1); return; }
    var shot = t.closest('[data-rn-photo]');
    if (shot) { openPhoto(parseInt(shot.getAttribute('data-rn-photo'), 10) || 0); return; }
    var unitBtn = t.closest('[data-rn-unit]');
    if (unitBtn) {
      st.unit = unitBtn.getAttribute('data-rn-unit') || 'days';
      st.qty = st.unit === 'days' ? 3 : 1;
      paintCalc();
      return;
    }
    if (t.closest('#rn-qty-minus')) { st.qty = clamp((parseInt(st.qty, 10) || 1) - 1, 1, maxQty(st.unit)); paintCalc(); return; }
    if (t.closest('#rn-qty-plus')) { st.qty = clamp((parseInt(st.qty, 10) || 1) + 1, 1, maxQty(st.unit)); paintCalc(); return; }
    if (t.closest('#rn-copy-link')) {
      copyText(SHARE_URL).then(function () { toast('Share link copied'); }).catch(function () { toast('Could not copy the link'); });
      return;
    }
    if (t.closest('#rn-share')) {
      var payload = { title: 'Black Ram Logistics trailer rental', text: '2027 Big Tex 25GN-40 · 40 ft gooseneck in Jacksonville, FL 32211', url: SHARE_URL };
      if (navigator.share) {
        navigator.share(payload).catch(function () {
          copyText(SHARE_URL).then(function () { toast('Share link copied'); });
        });
      } else {
        copyText(SHARE_URL).then(function () { toast('Share link copied'); }).catch(function () { toast('Could not share the link'); });
      }
      return;
    }
    if (t.closest('#rn-copy-quote')) {
      copyText(quoteText()).then(function () { toast('Quote copied'); }).catch(function () { toast('Could not copy the quote'); });
    }
  }

  function onInput(e) {
    if (!e.target || e.target.id !== 'rn-qty') return;
    st.qty = e.target.value;
    paintCalc();
  }

  function onKey(e) {
    if (!st.lb) return;
    if (e.key === 'Escape') closePhoto();
    if (e.key === 'ArrowLeft') openPhoto(st.photo - 1);
    if (e.key === 'ArrowRight') openPhoto(st.photo + 1);
  }

  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', onKey);
  document.addEventListener('blackram:tab', function (e) {
    if (e.detail && e.detail.tab === 'rentals') render();
    else if (st.lb) closePhoto();
  });

  render();

  window.BlackRamRentals = {
    render: render,
    quote: quote,
    quoteText: quoteText,
    shareUrl: SHARE_URL
  };
})();

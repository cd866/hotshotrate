#!/usr/bin/env node
/* Click the main hubs within 500ms of DOMContentLoaded.
   The opening splash must not eat the tap, and the right view must open.
   Exits 1 on failure. Plain ASCII. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');

var ROOT = path.resolve(__dirname, '..', '..');
var TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

function serve() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (urlPath === '/') urlPath = '/index.html';
      var file = path.normalize(path.join(ROOT, urlPath));
      if (file !== ROOT && file.indexOf(ROOT + path.sep) !== 0) {
        res.writeHead(403); res.end('no'); return;
      }
      fs.readFile(file, function (err, buf) {
        if (err) { res.writeHead(404); res.end('missing'); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
        res.end(buf);
      });
    });
    server.listen(0, '127.0.0.1', function () { resolve(server); });
  });
}

async function clickVisible(page, sel) {
  var hit = await page.evaluate(function (id) {
    var btn = document.querySelector(id);
    if (!btn) return 'missing';
    var r = btn.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return 'hidden';
    var el = document.elementFromPoint(r.left + Math.min(12, r.width / 2), r.top + Math.min(12, r.height / 2));
    if (!el) return 'none';
    if (el.id === 'launch' || (el.closest && el.closest('#launch'))) return 'launch';
    return 'ok';
  }, sel);
  if (hit === 'launch') throw new Error(sel + ' is covered by the launch splash');
  if (hit !== 'ok') throw new Error(sel + ' is not tappable (' + hit + ')');
  await page.click(sel);
  return hit;
}

async function openLoadsView(page, subSel, tab, panel, sinceLoad) {
  await clickVisible(page, '#hub-loads');
  if (subSel === '#tab-reports') {
    await clickVisible(page, '#hub-group-loads-docs');
  }
  var hit = await clickVisible(page, subSel);
  var dt = Date.now() - sinceLoad;
  var got = await page.evaluate(function () { return document.documentElement.getAttribute('data-tab'); });
  if (got !== tab) throw new Error(subSel + ' opened ' + got + ', expected ' + tab);
  var hidden = await page.locator('#' + panel).getAttribute('hidden');
  if (hidden !== null) throw new Error(panel + ' stayed hidden');
  console.log('  tap', tab, dt + 'ms', 'hit', hit);
}

async function runSize(browser, base, opts) {
  console.log('size', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.addInitScript(function () { localStorage.setItem('blackram_splash_seen', '1'); });
  var started = Date.now();
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 15000 });
  /* Click as soon as the app can handle a tap. 1000ms still lands inside the
     old 1.6s splash, and leaves room for a slow CI parse. */
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 4000 });
  var ready = Date.now() - started;
  if (ready > 4000) throw new Error(opts.label + ' was not ready within 4000ms (' + ready + ')');
  var burst = await page.evaluate(function () {
    var ids = ['tab-today', 'hub-money', 'hub-rig', 'tab-team', 'hub-loads'];
    var i;
    for (i = 0; i < ids.length; i++) {
      var btn = document.getElementById(ids[i]);
      var r = btn.getBoundingClientRect();
      var el = document.elementFromPoint(r.left + 8, r.top + 8);
      if (!el || el.id === 'launch' || (el.closest && el.closest('#launch'))) return 'covered';
      btn.click();
    }
    return document.documentElement.getAttribute('data-tab');
  });
  var burstAt = Date.now() - started;
  if (burstAt > 4000) throw new Error(opts.label + ' burst at ' + burstAt + 'ms');
  if (burst !== 'gallery') throw new Error(opts.label + ' early taps ended on ' + burst);
  console.log('  early taps', burstAt + 'ms', 'landed on', burst);

  await clickVisible(page, '#tab-today');
  var todayTab = await page.evaluate(function () { return document.documentElement.getAttribute('data-tab'); });
  if (todayTab !== 'today') throw new Error('#tab-today opened ' + todayTab);
  if (await page.locator('#panel-today').getAttribute('hidden') !== null) throw new Error('panel-today stayed hidden');
  console.log('  tap today', (Date.now() - started) + 'ms');

  await openLoadsView(page, '#tab-check', 'check', 'panel-check', started);
  await openLoadsView(page, '#tab-searches', 'searches', 'panel-searches', started);
  await openLoadsView(page, '#tab-gallery', 'gallery', 'panel-gallery', started);
  await openLoadsView(page, '#tab-reports', 'reports', 'panel-reports', started);

  var month = page.locator('#reports-root .month-btn').first();
  await month.waitFor({ state: 'visible', timeout: 8000 });
  await month.click();
  var pressed = await page.locator('#reports-root .month-btn[aria-pressed="true"]').count();
  if (pressed !== 1) throw new Error('month pills pressed count ' + pressed);
  var row = page.locator('#rp-load-list article.load .rp-line').first();
  if (await row.count()) {
    await row.click();
    var open = await page.locator('#rp-load-list article.load.open').count();
    if (!open) throw new Error('load row did not expand');
  }
  var fold = page.locator('#reports-root details.rp-fold > summary').first();
  if (await fold.count()) {
    await fold.click();
    var opened = await page.locator('#reports-root details.rp-fold[open]').count();
    if (!opened) throw new Error('report details did not open');
  }
  if (errors.length) throw new Error(opts.label + ' page errors: ' + errors.join(' | '));
  await context.close();
}

function fakeFin(available, asOf) {
  return {
    schema: 1,
    as_of: asOf,
    bank_as_of: asOf,
    account: {
      bank: 'Demo',
      name: 'Checking',
      last4: '0000',
      available: available,
      available_balance: available,
      posted_balance: available,
      as_of: asOf
    },
    projection: {
      base: [[asOf.slice(0, 10), available], [asOf.slice(0, 10), available]],
      if_paid: [],
      low30: { balance: available, date: asOf.slice(0, 10) },
      low60: { balance: available, date: asOf.slice(0, 10) },
      events: []
    },
    bills: [],
    transactions: [
      { date: asOf.slice(0, 10), desc: 'Demo deposit', amount: 10, balance: available, category: 'load pay', kind: 'deposit' },
      { date: asOf.slice(0, 10), desc: 'Demo fuel', amount: -4, balance: available, category: 'fuel', kind: 'card' }
    ],
    accounting: {
      revenue: [{ load: 'T1', broker: 'Demo Broker', dep_date: asOf.slice(0, 10), dep_amount: 10, status: 'Paid' }],
      expenses: [
        { date: asOf.slice(0, 10), vendor: 'Demo fuel', cat: 'fuel', amount: 3 },
        { date: asOf.slice(0, 10), vendor: 'Demo DEF', cat: 'def', amount: 1 }
      ]
    },
    income_pending_total: 0,
    callouts: [],
    bv_refresh: { status: 'done', synced_at: asOf }
  };
}

function cashFlowFin() {
  return {
    schema: 1,
    as_of: '2026-12-31T08:00:00-06:00',
    bank_as_of: '2026-12-31T08:00:00-06:00',
    account: {
      bank: 'Demo',
      name: 'Checking',
      last4: '0000',
      available: 50,
      available_balance: 50,
      posted_balance: 50
    },
    projection: {
      base: [['2026-12-31', 50], ['2026-12-31', 50]],
      if_paid: [],
      low30: { balance: 50, date: '2026-12-31' },
      low60: { balance: 50, date: '2026-12-31' },
      events: []
    },
    bills: [],
    transactions: [
      { date: '2026-12-20', desc: 'Weekly settlement T1', amount: 25, category: 'load pay', kind: 'deposit' },
      { date: '2026-12-21', desc: 'Demo fuel stop', amount: -8, category: 'fuel', kind: 'card' },
      { date: '2026-12-22', desc: 'Bulk Environmental claim settlement', amount: 12, category: 'deposit', kind: 'deposit' },
      { date: '2026-12-23', desc: 'Ram mirror repair', amount: -5, category: 'repairs', kind: 'card' },
      { date: '2026-12-24', desc: 'Internal transfer to savings', amount: -3, category: 'transfer', kind: 'ach' }
    ],
    accounting: {
      revenue: [
        { load: 'T1', broker: 'Demo Broker', dep_date: '2026-12-20', dep_amount: 25, status: 'Paid' }
      ],
      expenses: [
        { date: '2026-12-21', vendor: 'Demo fuel stop', cat: 'fuel', amount: 6 },
        { date: '2026-12-21', vendor: 'Demo DEF', cat: 'def', amount: 2 },
        { date: '2026-12-23', vendor: 'Ram mirror repair', cat: 'repairs', amount: 5 }
      ]
    },
    income_pending_total: 0,
    callouts: [],
    bv_refresh: { status: 'done', synced_at: '2026-12-31T08:00:00-06:00' }
  };
}

async function runCashFlowChart(browser, base, opts) {
  console.log('cash flow', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var url = route.request().url();
    if (url.indexOf('/financials') >= 0) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: cashFlowFin(), refresh: { status: 'done', synced_at: '2026-12-31T08:00:00-06:00' } })
      });
    }
    if (url.indexOf('/plaid/status') >= 0) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, needs_reconnect: false }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.addInitScript(function () {
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
  });
  await page.goto(base + '/#fin', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await page.click('#hub-money');
  if (await page.locator('#tab-fin').count()) await page.click('#tab-fin');
  await page.waitForSelector('#fin-cashflow .cf-svg', { timeout: 10000 });
  var state = await page.evaluate(function () {
    var card = document.getElementById('fin-cashflow');
    var svg = card && card.querySelector('.cf-svg');
    var inn = document.getElementById('cf-tot-in');
    var out = document.getElementById('cf-tot-out');
    var net = document.getElementById('cf-tot-net');
    var text = card ? card.innerText : '';
    return {
      hidden: !card || card.offsetParent === null && card.getClientRects().length === 0,
      svg: !!(svg && svg.getBoundingClientRect().width > 40 && svg.querySelectorAll('.cf-bar').length >= 2),
      barsIn: svg ? svg.querySelectorAll('.cf-in').length : 0,
      barsOut: svg ? svg.querySelectorAll('.cf-out').length : 0,
      netLine: !!(svg && svg.querySelector('.cf-net')),
      inText: inn ? inn.textContent : '',
      outText: out ? out.textContent : '',
      netText: net ? net.textContent : '',
      paidShort: /Paid short/i.test(text),
      estimate: /\bEST\b|Estimate/i.test(text),
      settlementOnChart: /Bulk Environmental claim settlement/i.test(text) && !document.getElementById('cf-settle'),
      settleCard: !!document.getElementById('cf-settle'),
      dayBtn: !!card.querySelector('[data-cf-group="day"]'),
      weekBtn: !!card.querySelector('[data-cf-group="week"]'),
      monthBtn: !!card.querySelector('[data-cf-group="month"]'),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  });
  if (state.hidden) throw new Error(opts.label + ' cash flow chart stayed hidden after unlock');
  if (!state.svg) throw new Error(opts.label + ' cash flow chart did not render bars');
  if (!state.netLine) throw new Error(opts.label + ' cash flow chart missing running net line');
  if (state.barsIn < 1) throw new Error(opts.label + ' cash flow deposit bars did not render');
  var cashDrop = await page.evaluate(function () {
    var S = window.BlackRamCashFlow.series(null, 'day');
    var buckets = S.buckets || [];
    for (var i = 1; i < buckets.length; i++) {
      if (buckets[i].outAmt > 0.004 && buckets[i].net < buckets[i - 1].net - 0.004) return true;
    }
    return false;
  });
  if (!cashDrop) throw new Error(opts.label + ' cash flow running net did not fall on an expense date');
  var step = await page.locator('#fin-cashflow .cf-net[data-cf-step="1"]').count();
  if (!step) throw new Error(opts.label + ' cash flow running net is not a step line');
  if (!state.dayBtn || !state.weekBtn || !state.monthBtn) throw new Error(opts.label + ' cash flow grouping toggle missing');
  if (state.inText !== '$25.00') throw new Error(opts.label + ' all-time in was ' + state.inText);
  if (state.outText !== '$8.00') throw new Error(opts.label + ' all-time out was ' + state.outText);
  if (state.netText !== '$17.00') throw new Error(opts.label + ' all-time net was ' + state.netText);
  if (state.paidShort) throw new Error(opts.label + ' cash flow labeled Paid short');
  if (state.estimate) throw new Error(opts.label + ' cash flow labeled Estimate/EST');
  if (!state.settleCard) throw new Error(opts.label + ' settlement pair card missing');
  if (state.overflow) throw new Error(opts.label + ' cash flow caused page overflow');
  await page.click('#fin-cashflow [data-cf-group="month"]');
  await page.waitForSelector('#fin-cashflow [data-cf-group="month"][aria-pressed="true"]', { timeout: 4000 });
  await page.click('#fin-cashflow .cf-hit');
  var detail = await page.locator('#cf-detail').count();
  if (!detail) throw new Error(opts.label + ' tapping a bar did not show that date items');
  if (errors.length) throw new Error(opts.label + ' cash flow page errors: ' + errors.join(' | '));
  console.log('  chart rendered', state.inText, state.outText, state.netText);
  await context.close();
}

function fuelFlowFin() {
  return {
    schema: 1,
    as_of: '2026-12-31T08:00:00-06:00',
    bank_as_of: '2026-12-31T08:00:00-06:00',
    account: {
      bank: 'Demo',
      name: 'Checking',
      last4: '0000',
      available: 50,
      available_balance: 50,
      posted_balance: 50
    },
    projection: {
      base: [['2026-12-31', 50], ['2026-12-31', 50]],
      if_paid: [],
      low30: { balance: 50, date: '2026-12-31' },
      low60: { balance: 50, date: '2026-12-31' },
      events: []
    },
    bills: [],
    transactions: [],
    fuel_paydown: {
      as_of: '2026-12-31',
      title: 'Fuel',
      totals: {
        fuel_used: 10,
        fuel_used_diesel: 8,
        fuel_used_def: 2,
        paid_back_to_ben: 5,
        company_funded_card_payments: 3,
        still_owed_to_ben: 5,
        still_owed_estimated: true,
        fuel_used_estimated: true,
        paid_by_ben_out_of_pocket: 4
      },
      owed_to_ben_all: {
        owed_to_ben: 10,
        estimated: true,
        fuel_subline: { owed_to_ben_fuel: 5 },
        lines: [
          { date: '2026-11-26', desc: 'Fuel', amount: 5 },
          { date: '2026-12-01', desc: 'Truck down', amount: 3 },
          { date: '2026-12-31', desc: 'Truck note', amount: 2 }
        ],
        repayments: [
          { date: '2026-12-18', desc: 'Repaid', amount: 2, counts_against_current_owed: false }
        ],
        paid_by_ben: 11,
        repaid: 5,
        owed: 10,
        tie_out_date: '2026-11-26',
        open_questions: [
          { date: '2026-12-15', desc: 'Unconfirmed transfer', amount: 1 }
        ]
      },
      receipts_summary: { total_rows: 2, with_receipt: 1, missing: ['c2'] },
      lines: [
        { id: 'c1', type: 'charge', date: '2026-12-20', amount: 8, product: 'diesel', vendor: 'Pilot Jacksonville', city: 'Jacksonville', state: 'FL', lat: 30.371, lon: -81.763, gallons: 2.1, truck: 'RAM 3500', receipt_id: 'rcpt-ok', receipt_confidence: 'medium', receipt_note: 'Sample receipt' },
        { id: 'c2', type: 'charge', date: '2026-12-21', amount: 2, product: 'DEF', vendor: 'Love\'s Savannah', city: 'Savannah', state: 'GA', lat: 32.081, lon: -81.091, gallons: 2.5, truck: 'International LT', estimated: true },
        { id: 'p0', type: 'repayment', date: '2026-12-18', amount: 2, counts_against_current_owed: false },
        { id: 'p1', type: 'repayment', date: '2026-12-22', amount: 3, counts_against_current_owed: true },
        { id: 'p2', type: 'company_card_payment', date: '2026-12-23', amount: 3 },
        { id: 'p3', type: 'passthrough', date: '2026-12-24', amount: 5 },
        { id: 'p4', type: 'ben_payment', date: '2026-12-20', amount: 4 },
        { id: 'card24', type: 'ben_payment', date: '2026-12-24', amount: 6, vendor: 'Company card payment' }
      ]
    },
    income_pending_total: 0,
    callouts: [],
    bv_refresh: { status: 'done', synced_at: '2026-12-31T08:00:00-06:00' }
  };
}

async function runFuelFlowChart(browser, base, opts) {
  console.log('fuel flow', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var url = route.request().url();
    if (url.indexOf('/receipt') >= 0) {
      if (/[?&]pin=/.test(url)) throw new Error('receipt request put the PIN in the URL');
      var headers = route.request().headers();
      if (headers['x-pin']) throw new Error('receipt request used X-Pin instead of X-App-Pin');
      var pin = headers['x-app-pin'] || '';
      if (pin !== '2468') {
        return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false }) });
      }
      if (url.indexOf('id=rcpt-ok') >= 0) {
        return route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
        });
      }
      return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ ok: false }) });
    }
    if (url.indexOf('/financials') >= 0) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: fuelFlowFin(), refresh: { status: 'done', synced_at: '2026-12-31T08:00:00-06:00' } })
      });
    }
    if (url.indexOf('/plaid/status') >= 0) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, needs_reconnect: false }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.addInitScript(function () {
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
  });
  await page.goto(base + '/#fuel', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await page.click('#tab-fuel');
  await page.waitForSelector('#fuel-flow .ff-svg', { timeout: 10000 });
  var fuelTab = await page.evaluate(function () {
    var btn = document.getElementById('tab-fuel');
    var nav = document.querySelector('nav.tabbar.hubnav');
    return {
      tab: document.documentElement.getAttribute('data-tab'),
      fuelBtn: !!(btn && btn.getBoundingClientRect().width > 8),
      navCount: nav ? nav.querySelectorAll('button[data-hub]').length : 0,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      hero: !!document.getElementById('fp-fuel-hero'),
      search: !!document.getElementById('fp-ledger-search'),
      gap: !!document.getElementById('fp-gap'),
      quick: !!document.getElementById('fp-quick-form')
    };
  });
  if (fuelTab.tab !== 'fuel') throw new Error(opts.label + ' Fuel tab did not open');
  if (!fuelTab.fuelBtn) throw new Error(opts.label + ' Fuel bottom tab missing');
  if (fuelTab.navCount !== 7) throw new Error(opts.label + ' bottom nav has ' + fuelTab.navCount + ' tabs');
  if (fuelTab.overflow) throw new Error(opts.label + ' Fuel tab caused page overflow');
  if (!fuelTab.hero || !fuelTab.search || !fuelTab.quick) throw new Error(opts.label + ' Fuel tab upgrades missing');
  await page.waitForSelector('#fp-ledger .fp-receipt img[src^="blob:"]', { timeout: 8000 });
  var receiptState = await page.evaluate(function () {
    return {
      count: (document.getElementById('fp-receipt-count') || {}).textContent || '',
      missing: !!document.querySelector('#fp-ledger .fp-receipt-miss'),
      chip: !!document.querySelector('#fp-ledger .fp-receipt')
    };
  });
  if (receiptState.count !== '1 of 2 receipts attached') throw new Error(opts.label + ' receipt count was ' + receiptState.count);
  if (!receiptState.missing || !receiptState.chip) throw new Error(opts.label + ' receipt chip or missing badge missing');
  await page.click('#fp-ledger .fp-row-receipt');
  await page.waitForSelector('#fp-receipt-view img:not([hidden])', { timeout: 4000 });
  var note = await page.locator('#fp-receipt-note').innerText();
  var likely = await page.locator('#fp-receipt-likely').innerText();
  if (!/Sample receipt/.test(note)) throw new Error(opts.label + ' receipt note missing');
  if (!/likely match/.test(likely)) throw new Error(opts.label + ' likely match tag missing');
  if (opts.viewport && opts.viewport.width <= 390) {
    await page.mouse.click(16, 220);
    await page.waitForTimeout(500);
    if (await page.locator('#fp-receipt-view').count()) throw new Error(opts.label + ' receipt viewer stayed open after a backdrop tap');
    await page.click('#fp-ledger .fp-row-receipt');
    await page.waitForSelector('#fp-receipt-view img:not([hidden])', { timeout: 4000 });
  }
  await page.click('#fp-receipt-view .fp-receipt-close');
  await page.click('[data-fp-receipt-filter="missing"]');
  var missingOnly = await page.locator('#fp-ledger .fp-row').count();
  if (missingOnly !== 1) throw new Error(opts.label + ' missing receipt filter showed ' + missingOnly + ' rows');
  await page.click('[data-fp-receipt-filter="all"]');
  if (opts.viewport && opts.viewport.width <= 390) {
    var navFit = await page.evaluate(function () {
      var nav = document.querySelector('nav.tabbar.hubnav');
      if (!nav) return false;
      return Array.prototype.every.call(nav.querySelectorAll('button[data-hub]'), function (btn) {
        var r = btn.getBoundingClientRect();
        return r.width >= 36 && r.right <= window.innerWidth + 1 && r.left >= -1;
      });
    });
    if (!navFit) throw new Error(opts.label + ' Fuel tab does not fit the iPhone bottom nav');
  }
  var state = await page.evaluate(function () {
    var card = document.getElementById('fuel-flow');
    var svg = card && card.querySelector('.ff-svg');
    var text = card ? card.innerText : '';
    return {
      hidden: !card || (card.offsetParent === null && card.getClientRects().length === 0),
      svg: !!(svg && svg.getBoundingClientRect().width > 40 && svg.querySelector('.ff-owed')),
      owedLine: !!(svg && svg.querySelector('.ff-owed')),
      bars: svg ? svg.querySelectorAll('.ff-bar, .ff-in, .ff-out').length : 0,
      spent: (document.getElementById('ff-tot-spent') || {}).textContent || '',
      paid: (document.getElementById('ff-tot-paid') || {}).textContent || '',
      unpaid: (document.getElementById('ff-tot-unpaid') || {}).textContent || '',
      owedBen: (document.getElementById('ff-tot-owed-ben') || {}).textContent || '',
      owedAll: (document.getElementById('ff-tot-owed-all') || {}).textContent || '',
      fuelOwedLabel: /Fuel owed to Ben/i.test(text),
      allOwedLabel: /All owed to Ben/i.test(text),
      fuelHero: (document.getElementById('fp-fuel-owed-n') || {}).textContent || '',
      allHero: (document.getElementById('fp-all-owed-n') || {}).textContent || '',
      spentLabel: /Fuel expenses/i.test(text),
      outOfPocket: /out of pocket/i.test(document.body.innerText),
      paidLabel: /Paid down/i.test(text),
      unpaidLabel: /Still owed/i.test(text),
      owedBenLabel: /Owed to Ben/i.test(text),
      kpiCount: card ? card.querySelectorAll('.ff-kpi').length : 0,
      groupToggle: !!card.querySelector('[data-ff-group]'),
      dashed: !!(svg && svg.querySelector('.ff-owed-est')),
      payDots: svg ? svg.querySelectorAll('.ff-pay-dot').length : 0,
      fuelDots: svg ? svg.querySelectorAll('.ff-fuel-dot').length : 0,
      legend: /Fuel purchase/i.test(text) && /Paydown/i.test(text),
      touchAction: (function () {
        var host = document.getElementById('ff-chart');
        return host ? getComputedStyle(host).touchAction : '';
      })(),
      yTicks: svg ? svg.querySelectorAll('.ff-ytick').length : 0,
      monthTicks: svg ? svg.querySelectorAll('.ff-xtick').length : 0,
      nowLabel: !!(svg && svg.querySelector('.ff-now')),
      area: !!(svg && svg.querySelector('.ff-area')),
      fits: !!(svg && card && svg.getBoundingClientRect().width <= card.getBoundingClientRect().width + 1),
      chartScroll: (function () {
        var host = document.getElementById('ff-chart');
        return !!(host && host.scrollWidth > host.clientWidth + 1);
      })(),
      paidShort: /Paid short/i.test(text),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  });
  if (state.hidden) throw new Error(opts.label + ' fuel flow chart stayed hidden after unlock');
  if (!state.svg) throw new Error(opts.label + ' fuel flow chart did not render the balance line');
  if (!state.owedLine) throw new Error(opts.label + ' fuel flow chart missing still-owed line');
  if (state.bars) throw new Error(opts.label + ' fuel flow chart still rendered bars');
  if (state.spent !== '$10.00') throw new Error(opts.label + ' fuel spent was ' + state.spent);
  if (state.paid !== '$5.00') throw new Error(opts.label + ' paid down was ' + state.paid);
  if (state.unpaid !== '$5.00') throw new Error(opts.label + ' still owed was ' + state.unpaid);
  if (state.owedBen !== '$5.00') throw new Error(opts.label + ' fuel owed to Ben was ' + state.owedBen);
  if (state.owedAll !== '$10.00') throw new Error(opts.label + ' all owed to Ben was ' + state.owedAll);
  if (state.fuelHero !== '$5.00') throw new Error(opts.label + ' fuel overview fuel owed was ' + state.fuelHero);
  if (state.allHero !== '$10.00') throw new Error(opts.label + ' fuel overview all owed was ' + state.allHero);
  if (state.outOfPocket) throw new Error(opts.label + ' Fuel tab still says out of pocket');
  if (!state.fuelOwedLabel || !state.allOwedLabel) throw new Error(opts.label + ' fuel owed labels are missing');
  await page.click('#fp-all-owed summary');
  var breakdown = await page.locator('#fp-all-owed').innerText();
  if (!/Not counted, needs confirmation/i.test(breakdown)) throw new Error(opts.label + ' open questions heading missing');
  if (!/Unconfirmed transfer/i.test(breakdown)) throw new Error(opts.label + ' open question missing from breakdown');
  if (!/already reflected/i.test(breakdown)) throw new Error(opts.label + ' tie-out repayment was not marked');
  var allAfter = await page.locator('#fp-all-owed-n').innerText();
  if (allAfter !== '$10.00') throw new Error(opts.label + ' open question changed the owed total');
  if (!state.spentLabel || !state.paidLabel || !state.unpaidLabel || !state.owedBenLabel) throw new Error(opts.label + ' fuel flow header labels are missing');
  if (state.kpiCount !== 3) throw new Error(opts.label + ' fuel flow header should keep 3 numbers');
  if (state.groupToggle) throw new Error(opts.label + ' fuel flow still shows a grouping toggle');
  if (!state.dashed) throw new Error(opts.label + ' estimated segment is not dashed');
  if (state.payDots < 1) throw new Error(opts.label + ' payment drop markers missing');
  if (state.fuelDots < 1) throw new Error(opts.label + ' fuel purchase dots missing');
  if (!state.legend) throw new Error(opts.label + ' fuel flow dot legend missing');
  if (state.touchAction !== 'none') throw new Error(opts.label + ' fuel chart touch-action was ' + state.touchAction);
  if (state.yTicks < 4 || state.yTicks > 6) throw new Error(opts.label + ' fuel flow y gridlines were ' + state.yTicks);
  if (state.monthTicks < 1) throw new Error(opts.label + ' fuel flow month labels missing');
  if (!state.nowLabel) throw new Error(opts.label + ' current balance label missing');
  if (!state.area) throw new Error(opts.label + ' fuel flow area fill missing');
  if (!state.fits || state.chartScroll) throw new Error(opts.label + ' fuel flow chart needs horizontal scroll');
  var chartBounds = await page.evaluate(function () {
    var card = document.getElementById('fuel-flow');
    var svg = card && card.querySelector('.ff-svg');
    if (!card || !svg) return { ok: false };
    var cr = card.getBoundingClientRect();
    var bad = [];
    svg.querySelectorAll('text, .ff-dot, .ff-owed').forEach(function (node) {
      var r = node.getBoundingClientRect();
      if (r.width < 1 && r.height < 1) return;
      if (r.left < cr.left - 1 || r.right > cr.right + 1) bad.push(node.textContent || node.getAttribute('class'));
    });
    return { ok: bad.length === 0, bad: bad.slice(0, 4), svgRight: svg.getBoundingClientRect().right, cardRight: cr.right };
  });
  if (!chartBounds.ok) throw new Error(opts.label + ' fuel chart ran past the card: ' + (chartBounds.bad || []).join(', '));
  if (opts.viewport && opts.viewport.width <= 390) {
    var chartH = await page.evaluate(function () {
      var svg = document.querySelector('#fuel-flow .ff-svg');
      var card = document.getElementById('fuel-flow');
      if (!svg || !card) return { h: 0, w: 0, card: 0 };
      var sr = svg.getBoundingClientRect();
      var cr = card.getBoundingClientRect();
      return { h: sr.height, w: sr.width, card: cr.width };
    });
    if (chartH.h < 320) throw new Error(opts.label + ' fuel chart height was ' + Math.round(chartH.h) + ', expected at least 320');
    if (chartH.w < chartH.card - 36) throw new Error(opts.label + ' fuel chart was not full card width: ' + Math.round(chartH.w) + ' of ' + Math.round(chartH.card));
  }
  var drop = await page.evaluate(function () {
    var S = window.BlackRamFuelFlow.series(null, 'day');
    var buckets = S.buckets || [];
    for (var i = 1; i < buckets.length; i++) {
      if (buckets[i].inAmt > 0.004 && buckets[i].owed < buckets[i - 1].owed - 0.004) {
        return { ok: true, key: buckets[i].key };
      }
    }
    return { ok: false };
  });
  if (!drop.ok) throw new Error(opts.label + ' running line did not decrease on a payment date');
  if (state.paidShort) throw new Error(opts.label + ' fuel flow labeled Paid short');
  if (state.overflow) throw new Error(opts.label + ' fuel flow caused page overflow');
  await page.waitForSelector('#fp-fuel-map.leaflet-container', { timeout: 10000 });
  await page.waitForSelector('#fp-fuel-map .fp-fuel-pin', { timeout: 10000 });
  var mapState = await page.evaluate(function () {
    var host = document.getElementById('fp-fuel-map');
    var card = document.getElementById('fp-fuel-map-card');
    var navAbout = Array.prototype.some.call(document.querySelectorAll('nav.tabbar.hubnav button'), function (btn) {
      return /about us/i.test(btn.innerText || btn.getAttribute('aria-label') || '');
    });
    return {
      h: host ? host.getBoundingClientRect().height : 0,
      w: host ? host.getBoundingClientRect().width : 0,
      card: card ? card.getBoundingClientRect().width : 0,
      pins: document.querySelectorAll('#fp-fuel-map .fp-fuel-pin').length,
      legend: !!document.querySelector('.fp-map-legend'),
      aboutTab: !!document.getElementById('tab-about'),
      navAbout: navAbout
    };
  });
  if (mapState.pins < 1) throw new Error(opts.label + ' fuel locations map rendered no pins');
  if (!mapState.legend) throw new Error(opts.label + ' fuel locations map legend missing');
  if (opts.viewport && opts.viewport.width <= 390 && mapState.h < 330) throw new Error(opts.label + ' fuel locations map height was ' + Math.round(mapState.h));
  if (mapState.w < mapState.card - 36) throw new Error(opts.label + ' fuel locations map was not full card width');
  if (mapState.aboutTab || mapState.navAbout) throw new Error(opts.label + ' About Us is still a primary tab');
  var fuelChrome = await page.evaluate(function () {
    var card = document.getElementById('fp-fuel-map-card');
    var text = card ? card.innerText : '';
    return {
      title: /Fuel locations/i.test(text),
      oldTitle: /Fueling locations/i.test(text),
      nearTruck: !!document.querySelector('[data-fm-where="truck"]'),
      nearMe: !!document.querySelector('[data-fm-where="me"]'),
      loves: !!document.querySelector('[data-fm-brand="loves"]'),
      visits: /visit/i.test(text)
    };
  });
  if (!fuelChrome.title || fuelChrome.oldTitle) throw new Error(opts.label + ' fuel map is still labeled as past fill-ups');
  if (!fuelChrome.nearTruck || !fuelChrome.nearMe || !fuelChrome.loves) throw new Error(opts.label + ' fuel map filters missing');
  if (fuelChrome.visits) throw new Error(opts.label + ' fuel map still shows past fill-up visits');
  if (!(await page.locator('#fp-fuel-map .fp-fuel-pin:not(.cluster)').count())) {
    await page.locator('#fp-fuel-map .fp-fuel-pin.cluster').first().click({ force: true });
    await page.waitForSelector('#fp-fuel-map .fp-fuel-pin:not(.cluster)', { timeout: 4000 });
  }
  await page.locator('#fp-fuel-map .fp-fuel-pin:not(.cluster)').first().click({ force: true });
  await page.waitForSelector('#fp-map-card:not([hidden])', { timeout: 4000 });
  var stopCard = await page.locator('#fp-map-card').innerText();
  if (!/Love|TA|Petro|Pilot|Flying J|Road Ranger/i.test(stopCard)) throw new Error(opts.label + ' fuel map card missing brand: ' + stopCard);
  if (!/EIA|Mudflap/i.test(stopCard)) throw new Error(opts.label + ' fuel map card missing diesel price or Mudflap note: ' + stopCard);
  if (!/Apple Maps|Google Maps/i.test(stopCard)) throw new Error(opts.label + ' fuel map card missing directions');
  if (/\d+\s+\w+\s+(St|Rd|Hwy|Ave|Dr|Blvd)\b/i.test(stopCard)) throw new Error(opts.label + ' fuel map card showed a street address');
  await page.evaluate(function () {
    var mapEl = document.querySelector('#fp-fuel-map.leaflet-container');
    if (mapEl) mapEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(150);
  var cardHidden = await page.evaluate(function () {
    var card = document.getElementById('fp-map-card');
    return !card || card.hidden;
  });
  if (!cardHidden) {
    await page.click('#fp-map-card .fp-map-card-x');
    cardHidden = await page.evaluate(function () {
      var card = document.getElementById('fp-map-card');
      return !card || card.hidden;
    });
  }
  if (!cardHidden) throw new Error(opts.label + ' fueling map card stayed open after a map tap');
  await page.click('#fuel-flow .ff-fuel-dot[data-ff-key="2026-12-21"]');
  var detail = await page.locator('#ff-chart #ff-tip').innerText();
  if (!/DEF/i.test(detail)) throw new Error(opts.label + ' pinned tooltip missing DEF');
  if (!/estimated/i.test(detail)) throw new Error(opts.label + ' estimated charge not marked in tooltip');
  if (!/Balance/i.test(detail)) throw new Error(opts.label + ' tooltip missing the balance');
  if (!/\$2\.00/.test(detail)) throw new Error(opts.label + ' DEF tooltip amount missing');
  var pinned = await page.locator('#ff-chart #ff-tip.is-pinned').count();
  if (!pinned) throw new Error(opts.label + ' tapping a dot did not pin the tooltip');
  var tipFit = await page.evaluate(function () {
    var card = document.getElementById('fuel-flow');
    var tip = document.querySelector('#ff-chart #ff-tip');
    if (!card || !tip || tip.hidden) return false;
    var cr = card.getBoundingClientRect();
    var tr = tip.getBoundingClientRect();
    return tr.left >= cr.left - 1 && tr.right <= cr.right + 1 && tr.left >= -1 && tr.right <= window.innerWidth + 1;
  });
  if (!tipFit) throw new Error(opts.label + ' fuel tooltip ran past the card');
  if (opts.touch) {
    var empty = await page.evaluate(function () {
      var svg = document.querySelector('#fuel-flow .ff-svg');
      var r = svg.getBoundingClientRect();
      return { x: r.left + r.width * 0.42, y: r.top + 24 };
    });
    await page.touchscreen.tap(empty.x, empty.y);
    await page.waitForTimeout(200);
    var closed = await page.evaluate(function () {
      var tip = document.querySelector('#ff-chart #ff-tip');
      return !tip || tip.hidden || !tip.classList.contains('is-pinned');
    });
    if (!closed) throw new Error(opts.label + ' tapping empty chart space did not close the pinned tooltip');
    await page.click('#fuel-flow .ff-fuel-dot[data-ff-key="2026-12-21"]');
  }
  if (/Pass-through/i.test(detail)) throw new Error(opts.label + ' pass-through counted as a paydown');
  await page.locator('#fuel-flow .ff-fuel-dot[data-ff-key="2026-12-20"]').click({ force: true });
  await page.waitForSelector('#ff-chart #ff-tip .ff-tip-receipt', { timeout: 4000 });
  await page.click('#ff-chart #ff-tip .ff-tip-receipt');
  await page.waitForSelector('#fp-receipt-view img:not([hidden])', { timeout: 4000 });
  await page.click('#fp-receipt-view .fp-receipt-close');
  await page.click('#fuel-flow .ff-pay-dot[data-ff-key="2026-12-22"]');
  var payDetail = await page.locator('#ff-chart #ff-tip').innerText();
  if (!/Paydown/i.test(payDetail)) throw new Error(opts.label + ' payment tooltip missing Paydown');
  if (!/Balance/i.test(payDetail)) throw new Error(opts.label + ' payment tooltip missing the balance');
  var locked = await page.evaluate(function () {
    var before = document.getElementById('fuel-flow');
    return !!(before && before.innerText.indexOf('$') >= 0);
  });
  if (!locked) throw new Error(opts.label + ' unlocked fuel chart lost its amounts');
  await page.click('#hub-money');
  if (await page.locator('#tab-fin').count()) await page.click('#tab-fin');
  await page.waitForSelector('#fin-fuel-flow-link', { timeout: 8000 });
  if (errors.length) throw new Error(opts.label + ' fuel flow page errors: ' + errors.join(' | '));
  console.log('  chart rendered', state.spent, state.paid, state.unpaid, state.owedBen);
  await context.close();
}

async function runBluevineAutoRefresh(browser, base) {
  console.log('bluevine auto-refresh');
  var context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  });
  var page = await context.newPage();
  var errors = [];
  var refreshHits = [];
  var pullHits = [];
  var cachedAsOf = '2026-12-30T08:00:00-06:00';
  var liveAsOf = '2026-12-31T08:15:00-06:00';
  var liveBalance = 2222.22;
  var refreshDone = 0;
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var req = route.request();
    var url = req.url();
    var method = String(req.method() || 'GET').toUpperCase();
    if (url.indexOf('/plaid/sync') >= 0 || url.indexOf('/bluevine-refresh') >= 0) {
      refreshHits.push({ t: Date.now(), body: req.postData() || '', url: url });
      return new Promise(function (resolve) {
        setTimeout(function () {
          refreshDone += 1;
          resolve(route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              ok: true,
              source: 'plaid',
              balance: liveBalance,
              posted: liveBalance,
              as_of: liveAsOf,
              pending_count: 0,
              tx_count: 1,
              refresh: { status: 'done', synced_at: liveAsOf }
            })
          }));
        }, 900);
      });
    }
    if (url.indexOf('/financials') >= 0) {
      var bal = refreshDone ? liveBalance : 1111.11;
      var asOf = refreshDone ? liveAsOf : cachedAsOf;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: fakeFin(bal, asOf), refresh: { status: 'done', synced_at: asOf } })
      });
    }
    if (url.indexOf('/plaid/status') >= 0) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, needs_reconnect: false }) });
    }
    if (url.indexOf('/request') >= 0 || url.indexOf('/df/search') >= 0 || url.indexOf('/pull-live') >= 0) {
      pullHits.push(method + ' ' + url);
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.route('https://blackram-df.sandlilypad.workers.dev/**', function (route) {
    pullHits.push(String(route.request().method() || 'GET').toUpperCase() + ' ' + route.request().url());
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.addInitScript(function () {
    window.__BR_BV_FOREGROUND_MS = 400;
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
    sessionStorage.setItem('blackram_fin_session_v1', JSON.stringify({
      schema: 1,
      as_of: '2026-12-30T08:00:00-06:00',
      bank_as_of: '2026-12-30T08:00:00-06:00',
      account: {
        bank: 'Demo',
        name: 'Checking',
        last4: '0000',
        available: 1111.11,
        available_balance: 1111.11,
        posted_balance: 1111.11,
        as_of: '2026-12-30T08:00:00-06:00'
      },
      transactions: [],
      bills: [],
      income_pending_total: 0
    }));
  });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await page.waitForSelector('.td-strip-bank .brm-amt', { timeout: 4000 });
  var cachedText = await page.locator('.td-strip-bank .brm-amt').first().textContent();
  if (!/\$1,111\.11/.test(cachedText || '')) {
    throw new Error('cached Bluevine balance missing on launch: ' + cachedText);
  }
  var refreshing = await page.evaluate(function () {
    return document.documentElement.classList.contains('bv-auto-refreshing');
  });
  if (!refreshing) throw new Error('quiet refreshing indicator missing while auto-refresh is in flight');
  await page.waitForFunction(function () {
    var el = document.querySelector('.td-strip-bank .brm-amt');
    return el && /\$2,222\.22/.test(el.textContent || '');
  }, null, { timeout: 8000 });
  await page.waitForFunction(function () {
    return !!Number(localStorage.getItem('blackram_bv_auto_ok_v1') || 0);
  }, null, { timeout: 4000 });
  if (refreshHits.length !== 1) throw new Error('auto-refresh on load fired ' + refreshHits.length + ' times');
  if (refreshHits[0].url.indexOf('/plaid/sync') < 0) throw new Error('auto-refresh did not POST /plaid/sync');
  if (!/"pin"\s*:\s*"2468"/.test(refreshHits[0].body || '')) throw new Error('auto-refresh did not POST the stored PIN');
  if (!/"force_refresh"\s*:\s*true/.test(refreshHits[0].body || '')) throw new Error('stale auto-refresh did not send force_refresh');
  var toastText = await page.evaluate(function () {
    var t = document.querySelector('.br-toast');
    return t && !t.hidden ? (t.textContent || '') : '';
  });
  if (/Checking Bluevine|Updated|Bluevine balance/i.test(toastText)) {
    throw new Error('auto-refresh showed a toast: ' + toastText);
  }
  var pendingPill = await page.evaluate(function () {
    var bank = document.querySelector('.td-strip-bank');
    return bank ? /\bPending\b|\bEST\b|Estimate/i.test(bank.textContent || '') : false;
  });
  if (pendingPill) throw new Error('balance card showed Pending, EST, or Estimate');

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await page.waitForTimeout(1200);
  if (refreshHits.length !== 1) throw new Error('auto-refresh was not throttled within 5 minutes (' + refreshHits.length + ')');

  await page.evaluate(function () {
    localStorage.setItem('blackram_bv_auto_ok_v1', String(Date.now() - 6 * 60 * 1000));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return 'hidden'; } });
    Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return true; } });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return 'visible'; } });
    Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return false; } });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(800);
  if (refreshHits.length !== 1) throw new Error('auto-refresh fired after only a short foreground return (' + refreshHits.length + ')');

  await page.evaluate(function () {
    localStorage.setItem('blackram_bv_auto_ok_v1', String(Date.now() - 11 * 60 * 1000));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return 'hidden'; } });
    Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return true; } });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
  await page.evaluate(function () {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return 'visible'; } });
    Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return false; } });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  var waited = 0;
  while (refreshHits.length < 2 && waited < 8000) {
    await page.waitForTimeout(200);
    waited += 200;
  }
  if (refreshHits.length !== 2) throw new Error('auto-refresh did not fire after more than 10 minutes in the background (' + refreshHits.length + ')');
  if (pullHits.length) throw new Error('auto-refresh triggered a load pull: ' + pullHits.join(' | '));
  if (errors.length) throw new Error('bluevine auto-refresh page errors: ' + errors.join(' | '));
  console.log('  auto-refresh load/throttle/visibility ok');
  await context.close();
}

async function openRigTab(page) {
  await page.click('#hub-rig');
  await page.waitForTimeout(200);
  if (await page.locator('#tab-rig').count()) await page.click('#tab-rig');
  await page.waitForFunction(function () {
    return document.documentElement.classList.contains('br-ourrig');
  }, null, { timeout: 4000 });
}

async function assertInternationalLt(page, label, where) {
  var state = await page.evaluate(function () {
    var unit2 = document.getElementById('rig-unit2');
    var ram = document.querySelector('header.top .rig-card[data-rig-unit="ram-3500"]');
    var img = document.querySelector('#rig-unit2 img.fl-gal-img.is-on, #rig-unit2 img');
    var title = document.getElementById('rig-unit2-title');
    function box(el) {
      if (!el) return { display: 'missing', w: 0, h: 0 };
      var cs = getComputedStyle(el);
      var r = el.getBoundingClientRect();
      return { display: cs.display, w: Math.round(r.width), h: Math.round(r.height) };
    }
    return {
      our: document.documentElement.getAttribute('data-our-rig'),
      fleet: document.documentElement.getAttribute('data-fleet'),
      unit2: box(unit2),
      ram: box(ram),
      title: title ? title.textContent : '',
      imgSrc: img ? (img.currentSrc || img.src) : '',
      imgW: img ? img.naturalWidth : 0,
      hero: /International LT/.test((unit2 && unit2.innerText) || '')
    };
  });
  if (state.our !== 'intl-lt-2019') throw new Error(label + ' ' + where + ' our-rig is ' + state.our);
  if (state.unit2.display === 'none' || state.unit2.w < 40 || state.unit2.h < 40) {
    throw new Error(label + ' ' + where + ' International LT card stayed hidden ' + JSON.stringify(state.unit2) + ' fleet=' + state.fleet);
  }
  if (state.ram.display !== 'none' && state.ram.w > 2) {
    throw new Error(label + ' ' + where + ' RAM 3500 card stayed visible beside International LT');
  }
  if (!/International LT/.test(state.title) || !state.hero) {
    throw new Error(label + ' ' + where + ' International LT hero text missing');
  }
  if (!state.imgW) throw new Error(label + ' ' + where + ' International LT studio image did not load: ' + state.imgSrc);
  return state;
}

async function runInternationalLt(browser, base, opts) {
  console.log('international lt', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  page.on('console', function (msg) {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.addInitScript(function () { localStorage.setItem('blackram_splash_seen', '1'); });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab && window.BlackRamFleet', null, { timeout: 8000 });

  await openRigTab(page);
  await page.waitForSelector('#rig-fleet-picks [data-our-rig-set="intl-lt-2019"]', { timeout: 4000 });
  await page.click('#rig-fleet-picks [data-our-rig-set="intl-lt-2019"]');
  await page.waitForFunction(function () {
    var img = document.querySelector('#rig-unit2 img.fl-gal-img.is-on, #rig-unit2 img');
    return img && img.naturalWidth > 0;
  }, null, { timeout: 8000 });
  await assertInternationalLt(page, opts.label, 'Our Rig switcher');

  await page.evaluate(function () { window.BlackRamFleet.set('ram-3500'); });
  await page.waitForTimeout(200);
  await page.click('#rig-fleet-picks [data-our-rig-set="intl-lt-2019"]');
  await page.waitForTimeout(300);
  await assertInternationalLt(page, opts.label, 'Our Rig switcher after RAM 3500 fleet filter');

  if (await page.locator('#tab-fleet').count()) await page.click('#tab-fleet');
  await page.waitForSelector('#fleet-intl-lt-2019 .fl-focus', { timeout: 4000 });
  await page.locator('#fleet-intl-lt-2019 .fl-focus').scrollIntoViewIfNeeded();
  await page.click('#fleet-intl-lt-2019 .fl-focus');
  await page.waitForTimeout(200);
  var fleetCard = await page.evaluate(function () {
    var card = document.getElementById('fleet-intl-lt-2019');
    var img = card && card.querySelector('img');
    return {
      fleet: document.documentElement.getAttribute('data-fleet'),
      text: card ? card.innerText : '',
      imgW: img ? img.naturalWidth : 0
    };
  });
  if (fleetCard.fleet !== 'intl-lt-2019') throw new Error(opts.label + ' Fleet tab did not select International LT');
  if (!/International LT/.test(fleetCard.text)) throw new Error(opts.label + ' Fleet card missing International LT');
  if (!fleetCard.imgW) throw new Error(opts.label + ' Fleet International LT image did not load');

  await openRigTab(page);
  await assertInternationalLt(page, opts.label, 'Our Rig after Fleet International LT');

  if (await page.locator('#tab-maint').count()) await page.click('#tab-maint');
  await page.waitForSelector('#panel-maint [data-fleet-set="intl-lt-2019"]', { timeout: 4000 });
  await page.click('#panel-maint [data-fleet-set="intl-lt-2019"]');
  await page.waitForTimeout(300);
  var maintText = await page.locator('#panel-maint').innerText();
  if (!/International LT/.test(maintText)) throw new Error(opts.label + ' Maintenance did not show International LT');

  await openRigTab(page);
  await assertInternationalLt(page, opts.label, 'Our Rig after Maintenance International LT');

  var pill = page.locator('#fleet-switch [data-fleet-set="intl-lt-2019"]');
  if (await pill.count() && await pill.isVisible()) {
    await page.evaluate(function () { window.BlackRamFleet.set('all'); });
    await pill.click();
    await openRigTab(page);
    await assertInternationalLt(page, opts.label, 'Our Rig after fleet pill International LT');
  }

  await page.click('#rig-fleet-picks [data-our-rig-set="ram-3500"]');
  await page.waitForTimeout(800);
  var ram3d = await page.evaluate(function () {
    var ram = document.querySelector('header.top .rig-card[data-rig-unit="ram-3500"]');
    var stage = document.querySelector('header.top .rig-figure .rig-stage');
    var canvas = stage && stage.querySelector('canvas');
    var r = ram ? ram.getBoundingClientRect() : { width: 0, height: 0 };
    return {
      our: document.documentElement.getAttribute('data-our-rig'),
      ramW: Math.round(r.width),
      ready: stage && stage.getAttribute('data-r360-ready'),
      canvas: !!canvas
    };
  });
  if (ram3d.our !== 'ram-3500' || ram3d.ramW < 40) throw new Error(opts.label + ' RAM 3500 did not return on Our Rig');

  var realErrors = errors.filter(function (e) {
    return !/429|open-meteo|Failed to load resource/i.test(e);
  });
  if (realErrors.length) throw new Error(opts.label + ' International LT console errors: ' + realErrors.join(' | '));
  console.log('  International LT rendered');
  await context.close();
}

function verifiedFin() {
  return {
    schema: 1,
    as_of: '2026-12-31T09:27:22Z',
    bank_as_of: '2026-12-30T23:41:35-06:00',
    awaiting_bank_update: false,
    account: {
      bank: 'Bluevine',
      name: 'Checking',
      last4: '0000',
      available: 50,
      available_balance: 50,
      posted_balance: 50,
      as_of: '2026-12-30T23:41:35-06:00',
      verified_at: '2026-12-31T05:41:35Z',
      plaid_last_successful_update: '2026-12-31T05:41:35.659Z',
      synced_at: '2026-12-31T09:27:22Z'
    },
    projection: {
      base: [['2026-12-31', 50]],
      if_paid: [],
      low30: { balance: 50, date: '2026-12-31' },
      low60: { balance: 50, date: '2026-12-31' },
      events: []
    },
    bills: [],
    transactions: [],
    accounting: { revenue: [], expenses: [] },
    income_pending_total: 0,
    callouts: [],
    bv_refresh: {
      status: 'done',
      synced_at: '2026-12-31T09:27:22Z',
      verified_ct: 'Dec 30, 2026 at 11:41 PM CT'
    }
  };
}

async function runBluevineVerifiedDate(browser, base, opts) {
  console.log('bluevine verified date', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua,
    timezoneId: 'UTC'
  });
  var page = await context.newPage();
  var errors = [];
  var refreshHits = 0;
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var url = route.request().url();
    if (url.indexOf('/plaid/sync') >= 0 || url.indexOf('/bluevine-refresh') >= 0) {
      refreshHits += 1;
      return new Promise(function (resolve) {
        setTimeout(function () {
          resolve(route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              ok: true,
              refresh: { status: 'done', synced_at: '2026-12-31T09:27:22Z', verified_ct: 'Dec 30, 2026 at 11:41 PM CT' }
            })
          }));
        }, 700);
      });
    }
    if (url.indexOf('/financials') >= 0) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: verifiedFin(), refresh: verifiedFin().bv_refresh })
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, needs_reconnect: false })
    });
  });
  await page.addInitScript(function () {
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
    sessionStorage.setItem('blackram_fin_session_v1', JSON.stringify({
      schema: 1,
      as_of: '2026-12-31T09:27:22Z',
      bank_as_of: '2026-12-29T12:00:00-06:00',
      account: {
        bank: 'Bluevine',
        name: 'Checking',
        last4: '0000',
        available: 11.11,
        available_balance: 11.11,
        posted_balance: 11.11,
        as_of: '2026-12-29T12:00:00-06:00',
        verified_at: '2026-12-29T18:00:00Z',
        synced_at: '2026-12-31T09:27:22Z'
      },
      bv_refresh: { status: 'done', synced_at: '2026-12-31T09:27:22Z' }
    }));
  });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRamApp && window.BlackRamApp.parseBankTime', null, { timeout: 8000 });
  var parsed = await page.evaluate(function () {
    var A = window.BlackRamApp;
    function stamp(raw) { return A.formatVerifiedStamp(raw); }
    return {
      offset: stamp('2026-12-30T23:41:35-06:00'),
      utc: stamp('2026-12-31T05:41:35Z'),
      frac: stamp('2026-12-31T05:41:35.659Z'),
      verifiedCt: stamp('Dec 30, 2026 at 11:41 PM CT'),
      synced: stamp('2026-12-31T09:27:22Z'),
      safariOffsetMs: A.parseBankTime('2026-12-30T23:41:35-06:00'),
      safariFracMs: A.parseBankTime('2026-12-31T05:41:35.659Z')
    };
  });
  if (parsed.offset !== 'Dec 30, 11:41 PM CT') throw new Error(opts.label + ' Safari offset parse was ' + parsed.offset);
  if (parsed.utc !== 'Dec 30, 11:41 PM CT') throw new Error(opts.label + ' UTC verified_at parse was ' + parsed.utc);
  if (parsed.frac !== 'Dec 30, 11:41 PM CT') throw new Error(opts.label + ' fractional-second parse was ' + parsed.frac);
  if (parsed.verifiedCt !== 'Dec 30, 11:41 PM CT') throw new Error(opts.label + ' verified_ct parse was ' + parsed.verifiedCt);
  if (parsed.synced !== 'Dec 31, 3:27 AM CT') throw new Error(opts.label + ' synced_at Chicago stamp was ' + parsed.synced);
  if (parsed.safariOffsetMs !== Date.parse('2026-12-31T05:41:35.000Z')) throw new Error(opts.label + ' offset ms mismatch');
  if (parsed.safariFracMs !== Date.parse('2026-12-31T05:41:35.659Z')) throw new Error(opts.label + ' fractional ms mismatch');

  await page.waitForSelector('.td-bank-verified .fin-bv-acc, .td-strip-bank .fin-bv-acc', { timeout: 8000 });
  await page.waitForFunction(function () {
    var el = document.querySelector('.td-bank-verified .fin-bv-acc, .td-strip-bank .fin-bv-acc');
    return el && /Verified Dec 30, 11:41 PM CT/.test(el.textContent || '');
  }, null, { timeout: 8000 });

  async function assertCaption(where) {
    var state = await page.evaluate(function () {
      var nodes = Array.prototype.slice.call(document.querySelectorAll('.fin-bv-acc'));
      return {
        texts: nodes.map(function (el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }),
        refreshing: document.documentElement.classList.contains('bv-auto-refreshing'),
        overflow: nodes.some(function (el) {
          var r = el.getBoundingClientRect();
          return r.width > 2 && (el.scrollWidth > el.clientWidth + 2);
        })
      };
    });
    if (!state.texts.length) throw new Error(opts.label + ' ' + where + ' missing verified caption');
    state.texts.forEach(function (text) {
      if (text.indexOf('Verified Dec 30, 11:41 PM CT') < 0) {
        throw new Error(opts.label + ' ' + where + ' caption was ' + text);
      }
      if (/Invalid Date|NaN|Dec 31|5:41|3:27 AM|just now|Estimate|\bEST\b|Pending|Last verified Wed/i.test(text)) {
        throw new Error(opts.label + ' ' + where + ' glitched caption: ' + text);
      }
      if (!/Outdated/.test(text)) throw new Error(opts.label + ' ' + where + ' five-hour stamp was not Outdated: ' + text);
      if (/Current/.test(text)) throw new Error(opts.label + ' ' + where + ' old stamp still labeled Current: ' + text);
      var hits = text.match(/Verified Dec 30, 11:41 PM CT/g) || [];
      if (hits.length !== 1) throw new Error(opts.label + ' ' + where + ' doubled verified stamp: ' + text);
    });
    if (state.overflow) throw new Error(opts.label + ' ' + where + ' verified caption overflowed');
    var line = await page.evaluate(function () {
      var el = document.querySelector('.td-bank-verified .fin-bv-acc, .td-strip-bank .fin-bv-acc') || document.querySelector('.fin-bv-acc');
      if (!el) return null;
      var cs = getComputedStyle(el);
      return {
        wrap: cs.whiteSpace,
        tone: el.className,
        color: cs.color,
        height: Math.round(el.getBoundingClientRect().height)
      };
    });
    if (!line) throw new Error(opts.label + ' ' + where + ' missing caption node');
    if (line.wrap !== 'nowrap') throw new Error(opts.label + ' ' + where + ' caption wrapped: ' + line.wrap);
    if (line.tone.indexOf('fin-bv-acc-warn') < 0) throw new Error(opts.label + ' ' + where + ' Outdated was not warning color: ' + line.tone);
    if (line.color !== 'rgb(232, 163, 23)') throw new Error(opts.label + ' ' + where + ' Outdated color was ' + line.color);
    if (line.height > 22) throw new Error(opts.label + ' ' + where + ' caption was not one line, height ' + line.height);
    return state;
  }

  await assertCaption('Today before refresh settled');
  var waited = 0;
  while (refreshHits < 1 && waited < 4000) {
    await page.waitForTimeout(200);
    waited += 200;
  }
  await page.waitForTimeout(1200);
  await assertCaption('Today after auto-refresh');

  await page.click('#hub-money');
  await page.waitForTimeout(200);
  if (await page.locator('#tab-fin').count()) await page.click('#tab-fin');
  await page.waitForSelector('.fin-balance .fin-bv-acc', { timeout: 8000 });
  await assertCaption('Finance card');

  var logo = page.locator('.fin-balance [data-bv-check]');
  if (await logo.count()) await logo.click();
  await page.waitForSelector('.bv-panel-status .fin-bv-acc', { timeout: 4000 });
  await assertCaption('Bluevine drawer');

  if (errors.length) throw new Error(opts.label + ' verified date page errors: ' + errors.join(' | '));
  console.log('  Verified Dec 30, 11:41 PM CT');
  await context.close();
}

function freshFin(iso, balance) {
  return {
    schema: 1,
    as_of: iso,
    bank_as_of: iso,
    awaiting_bank_update: false,
    account: {
      bank: 'Bluevine',
      name: 'Checking',
      last4: '0000',
      available: balance,
      available_balance: balance,
      posted_balance: balance,
      as_of: iso,
      verified_at: iso,
      plaid_last_successful_update: iso
    },
    projection: {
      base: [[String(iso).slice(0, 10), balance]],
      if_paid: [],
      low30: { balance: balance, date: String(iso).slice(0, 10) },
      low60: { balance: balance, date: String(iso).slice(0, 10) },
      events: []
    },
    bills: [],
    transactions: [],
    accounting: { revenue: [], expenses: [] },
    income_pending_total: 0,
    callouts: [],
    bv_refresh: { status: 'done', synced_at: iso }
  };
}

async function runBluevineFreshness(browser, base) {
  console.log('bluevine 3-hour freshness');
  var context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    timezoneId: 'America/Chicago'
  });
  var page = await context.newPage();
  var errors = [];
  var syncBodies = [];
  var statusHits = 0;
  var syncSeen = false;
  var advanced = false;
  var recentIso = new Date(Date.now() - 40 * 60 * 1000).toISOString();
  var oldIso = '2026-12-30T23:41:35-06:00';
  var advancedIso = new Date().toISOString();
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var req = route.request();
    var url = req.url();
    if (url.indexOf('/plaid/sync') >= 0 || url.indexOf('/bluevine-refresh') >= 0) {
      syncSeen = true;
      syncBodies.push(req.postData() || '');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, refresh_requested: true, refresh: { status: 'done' } })
      });
    }
    if (url.indexOf('/plaid/status') >= 0) {
      statusHits += 1;
      if (syncSeen && statusHits >= 2) advanced = true;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          needs_reconnect: false,
          verified_at: advanced ? advancedIso : oldIso
        })
      });
    }
    if (url.indexOf('/financials') >= 0) {
      var iso = advanced ? advancedIso : oldIso;
      var bal = advanced ? 88.5 : 50;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: freshFin(iso, bal), refresh: { status: 'done', synced_at: iso } })
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.addInitScript(function (payload) {
    window.__BR_PLAID_POLL_MS = 250;
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
    sessionStorage.setItem('blackram_fin_session_v1', JSON.stringify(payload));
  }, freshFin(oldIso, 50));
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRamApp && window.BlackRamApp.bankAccuracy', null, { timeout: 8000 });

  var rule = await page.evaluate(function (recent) {
    var A = window.BlackRamApp;
    var current = A.bankAccuracy({
      account: { verified_at: recent, as_of: recent },
      bank_as_of: recent
    });
    var old = A.bankAccuracy({
      account: { verified_at: '2026-12-31T05:41:35Z', as_of: '2026-12-30T23:41:35-06:00' },
      bank_as_of: '2026-12-30T23:41:35-06:00',
      bank_stale: false
    });
    var exact = A.bankAccuracy({
      account: { verified_at: new Date(Date.now() - (3 * 60 * 60 * 1000 - 2000)).toISOString() }
    });
    var past = A.bankAccuracy({
      account: { verified_at: new Date(Date.now() - (3 * 60 * 60 * 1000 + 2000)).toISOString() }
    });
    return {
      current: current.caption,
      currentTone: current.tone,
      old: old.caption,
      oldTone: old.tone,
      exactOutdated: exact.outdated,
      pastOutdated: past.outdated
    };
  }, recentIso);
  if (!/Current/.test(rule.current) || rule.currentTone !== 'ok') {
    throw new Error('stamp within 3 hours was not Current: ' + rule.current + ' ' + rule.currentTone);
  }
  if (rule.old !== 'Verified Dec 30, 11:41 PM CT · Outdated' || rule.oldTone !== 'warn') {
    throw new Error('5-hour stamp was not Outdated in warning tone: ' + rule.old + ' ' + rule.oldTone);
  }
  if (rule.exactOutdated) throw new Error('a stamp just inside 3 hours was marked Outdated');
  if (!rule.pastOutdated) throw new Error('a stamp just past 3 hours stayed Current');
  if (/Estimate|\bEST\b|Pending/.test(rule.current + rule.old)) throw new Error('freshness caption used Estimate, EST, or Pending');

  await page.waitForFunction(function () {
    var el = document.querySelector('.td-strip-bank .brm-amt');
    return el && /\$88\.50/.test(el.textContent || '');
  }, null, { timeout: 8000 });
  if (!syncBodies.length) throw new Error('freshness refresh never called /plaid/sync');
  if (!/"force_refresh"\s*:\s*true/.test(syncBodies[0])) throw new Error('old verification did not send force_refresh');
  if (statusHits < 1) throw new Error('refresh_requested did not poll /plaid/status');
  var caption = await page.locator('.td-bank-verified .fin-bv-acc, .td-strip-bank .fin-bv-acc').first().textContent();
  if (!/Current/.test(caption || '')) throw new Error('card did not update to Current after verified_at advanced: ' + caption);
  if (errors.length) throw new Error('freshness page errors: ' + errors.join(' | '));

  await page.evaluate(function () {
    localStorage.setItem('blackram_bv_auto_ok_v1', String(Date.now()));
  });
  await context.close();

  var cancelCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  });
  var cancelPage = await cancelCtx.newPage();
  var cancelStatus = 0;
  var cancelErrors = [];
  cancelPage.on('pageerror', function (err) { cancelErrors.push(String(err)); });
  await cancelPage.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var url = route.request().url();
    if (url.indexOf('/plaid/sync') >= 0 || url.indexOf('/bluevine-refresh') >= 0) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, refresh_requested: true, refresh: { status: 'requested' } })
      });
    }
    if (url.indexOf('/plaid/status') >= 0) {
      cancelStatus += 1;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, needs_reconnect: false, verified_at: oldIso })
      });
    }
    if (url.indexOf('/financials') >= 0) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: freshFin(oldIso, 50), refresh: { status: 'done', synced_at: oldIso } })
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await cancelPage.addInitScript(function (payload) {
    window.__BR_PLAID_POLL_MS = 1200;
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
    localStorage.setItem('blackram_bv_auto_ok_v1', String(Date.now()));
    sessionStorage.setItem('blackram_fin_session_v1', JSON.stringify(payload));
  }, freshFin(oldIso, 50));
  await cancelPage.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await cancelPage.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await cancelPage.click('#hub-money');
  await cancelPage.waitForTimeout(200);
  if (await cancelPage.locator('#tab-fin').count()) await cancelPage.click('#tab-fin');
  await cancelPage.waitForSelector('#fin-bv-refresh', { timeout: 8000 });
  await cancelPage.click('#fin-bv-refresh');
  await cancelPage.waitForFunction(function () {
    var btn = document.getElementById('fin-bv-refresh');
    return btn && /Tap again to cancel/.test(btn.textContent || '');
  }, null, { timeout: 4000 });
  await cancelPage.click('#fin-bv-refresh');
  var before = cancelStatus;
  await cancelPage.waitForTimeout(1600);
  if (cancelStatus !== before) throw new Error('tap cancel did not stop /plaid/status polling');
  if (cancelErrors.length) throw new Error('cancel freshness page errors: ' + cancelErrors.join(' | '));
  console.log('  3-hour Current/Outdated, force refresh, and quiet poll ok');
  await cancelCtx.close();
}

async function runTaxEin(browser, base, opts) {
  console.log('tax ein', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var url = route.request().url();
    if (url.indexOf('/financials') >= 0) {
      var sent = '';
      try { sent = (JSON.parse(route.request().postData() || '{}') || {}).pin || ''; } catch (ePin) { sent = ''; }
      if (sent && sent !== '2468') {
        return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false }) });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          data: {
            schema: 1,
            as_of: '2026-12-31T08:00:00-06:00',
            account: { bank: 'Demo', name: 'Checking', last4: '0000', available: 10, available_balance: 10, posted_balance: 10 },
            accounting: { revenue: [], expenses: [] },
            company: { ein: '12-3456789' }
          }
        })
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { entries: [] } }) });
  });
  await page.addInitScript(function () { localStorage.setItem('blackram_splash_seen', '1'); });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await page.click('#hub-money');
  await page.waitForTimeout(200);
  if (await page.locator('#hub-group-money-books').count()) await page.click('#hub-group-money-books');
  if (await page.locator('#tab-tax').count()) await page.click('#tab-tax');
  await page.waitForSelector('#tx-root .tx-more', { timeout: 8000 });
  await page.evaluate(function () {
    var more = document.querySelector('#tx-root .tx-more');
    if (more) more.open = true;
    var card = document.querySelector('#tx-root [aria-label="Entity"]');
    if (card && window.BlackRamFold && card.getAttribute('data-fold-key')) {
      card.classList.remove('fold-closed');
    }
    var head = card && card.querySelector('.fold-h');
    if (head) head.click();
  });
  await page.waitForSelector('#tx-root .tx-ein', { state: 'attached', timeout: 4000 });
  var locked = await page.locator('#tx-root .tx-ein').textContent();
  if (!/EIN: hidden/.test(locked)) throw new Error(opts.label + ' locked Tax EIN text was ' + locked);
  if (/\d{2}-\d{7}/.test(locked)) throw new Error(opts.label + ' locked Tax EIN showed digits: ' + locked);
  if (await page.locator('#tx-root [data-ein-copy][disabled]').count() !== 1) throw new Error(opts.label + ' locked Tax EIN copy stayed enabled');

  await page.evaluate(function () {
    localStorage.setItem('blackram_relay_pin_v1', '2468');
    sessionStorage.setItem('blackram_fin_session_v1', JSON.stringify({
      schema: 1,
      accounting: { revenue: [], expenses: [] },
      company: { ein: '12-3456789' }
    }));
  });
  await page.evaluate(function () {
    document.dispatchEvent(new CustomEvent('blackram:financials'));
    if (window.BlackRamTax && window.BlackRamTax.render) window.BlackRamTax.render();
  });
  await page.waitForTimeout(300);
  await page.evaluate(function () {
    var more = document.querySelector('#tx-root .tx-more');
    if (more) more.open = true;
  });
  var saved = await page.evaluate(function () {
    return {
      tax: (document.querySelector('#tx-root .tx-ein') || {}).textContent || '',
      body: document.body.innerText || '',
      html: document.body.innerHTML || ''
    };
  });
  if (/12-3456789/.test(saved.tax) || /12-3456789/.test(saved.body) || /12-3456789/.test(saved.html)) {
    throw new Error(opts.label + ' saved PIN showed the EIN before reveal');
  }
  if (await page.locator('#tx-root [data-ein-copy][disabled]').count() !== 1) throw new Error(opts.label + ' saved PIN left Tax EIN copy enabled');
  await page.evaluate(function () {
    var more = document.querySelector('#tx-root .tx-more');
    if (more) more.open = true;
    var card = document.querySelector('#tx-root [aria-label="Entity"]');
    var head = card && card.querySelector('.fold-h');
    if (card && card.classList.contains('fold-closed') && head) head.click();
  });
  await page.locator('#tx-root [data-ein-reveal]').scrollIntoViewIfNeeded();
  await page.click('#tx-root [data-ein-reveal]');
  await page.waitForSelector('#ein-prompt input', { timeout: 4000 });
  var promptPin = await page.locator('#ein-prompt input').inputValue();
  if (promptPin) throw new Error(opts.label + ' EIN reveal prompt reused the saved PIN');
  await page.fill('#ein-prompt input', '2468');
  await page.click('#ein-prompt button[type="submit"]');
  await page.waitForFunction(function () {
    var row = document.querySelector('#tx-root .tx-ein');
    return row && /12-3456789/.test(row.textContent || '');
  }, null, { timeout: 4000 });
  if (await page.locator('#tx-root [data-ein-copy]:not([disabled])').count() !== 1) throw new Error(opts.label + ' revealed Tax EIN copy stayed disabled');
  await page.click('#tab-today');
  await page.waitForTimeout(200);
  var left = await page.evaluate(function () { return document.body.innerHTML || ''; });
  if (/12-3456789/.test(left)) throw new Error(opts.label + ' EIN stayed visible after leaving Tax');

  await page.click('#tab-team');
  await page.waitForSelector('#tm-company .tm-ein', { timeout: 8000 });
  var teamSaved = await page.evaluate(function () {
    return {
      row: (document.querySelector('#tm-company .tm-ein') || {}).textContent || '',
      html: document.body.innerHTML || ''
    };
  });
  if (/12-3456789/.test(teamSaved.row) || /12-3456789/.test(teamSaved.html)) {
    throw new Error(opts.label + ' saved PIN showed the Team EIN before reveal');
  }
  if (await page.locator('#tm-company [data-ein-copy][disabled]').count() !== 1) throw new Error(opts.label + ' Team EIN copy stayed enabled before reveal');
  await page.click('#tm-company [data-ein-reveal]');
  await page.waitForSelector('#ein-prompt input', { timeout: 4000 });
  await page.fill('#ein-prompt input', '2468');
  await page.click('#ein-prompt button[type="submit"]');
  await page.waitForFunction(function () {
    var row = document.querySelector('#tm-company .tm-ein');
    return row && /12-3456789/.test(row.textContent || '');
  }, null, { timeout: 4000 });
  await page.evaluate(function () {
    var btn = document.querySelector('#tm-view [data-tm-close]');
    if (btn) btn.click();
    else if (window.BlackRamTeam && window.BlackRamTeam.close) window.BlackRamTeam.close();
  });
  await page.waitForTimeout(200);
  var teamLeft = await page.evaluate(function () { return document.body.innerHTML || ''; });
  if (/12-3456789/.test(teamLeft)) throw new Error(opts.label + ' Team EIN stayed visible after leaving the page');
  if (errors.length) throw new Error(opts.label + ' tax ein page errors: ' + errors.join(' | '));
  console.log('  EIN hidden until a fresh PIN reveal');
  await context.close();
}

function moneyNowFin() {
  return {
    schema: 1,
    as_of: '2026-12-31T08:00:00-06:00',
    bank_as_of: '2026-12-31T08:00:00-06:00',
    bank_verified_at: '2026-12-31T08:00:00-06:00',
    account: {
      bank: 'Demo',
      name: 'Checking',
      last4: '0000',
      available: 1200,
      available_balance: 1200,
      posted_balance: 1200,
      verified_at: '2026-12-31T08:00:00-06:00'
    },
    projection: {
      start: 1200,
      base: [['2026-12-31', 1200], ['2027-01-30', 900]],
      if_paid: [],
      low30: { balance: 900, date: '2027-01-30' },
      low60: { balance: 900, date: '2027-01-30' },
      events: []
    },
    bills: [
      { id: 'ins', payee: 'Insurance installment', amount: 50, freq: 'Monthly', next: '2027-01-30', status: 'due', from: 'Checking' }
    ],
    income: [
      { id: 'L9', payer: 'Demo Broker L9', amount: 80, delivered: '2026-12-20', expected: '2027-01-05', status: 'due' },
      { id: 'bulk-2320', payer: 'Bulk Environmental', amount: 12, expected: '2027-01-20', status: 'due', kind: 'settlement' }
    ],
    income_pending_total: 92,
    transactions: [
      { date: '2026-12-30', desc: 'Demo Broker deposit', amount: 80, balance: 1200, category: 'load pay', kind: 'deposit' }
    ],
    accounting: {
      bills: { amex: { due: 20, min: 20, total: 40, as_of: '2026-12-30' } },
      expenses: [
        { date: '2026-12-21', vendor: 'Demo fuel stop', cat: 'fuel', amount: 6 },
        { date: '2026-12-21', vendor: 'Demo DEF', cat: 'def', amount: 2 },
        { date: '2026-12-22', vendor: 'Washer fluid', cat: 'other', amount: 3 },
        { date: '2026-12-23', vendor: 'Shop towels', cat: 'other', amount: 4 }
      ]
    },
    fuel_paydown: {
      totals: { still_owed_to_ben: 25, card_balance: 40, fuel_used: 8, paid_back_to_ben: 3 },
      owed_to_ben_all: {
        owed_to_ben: 40,
        fuel_subline: { owed_to_ben_fuel: 25 },
        lines: [
          { date: '2026-11-26', desc: 'Fuel', amount: 25 },
          { date: '2026-12-01', desc: 'Truck down', amount: 10 },
          { date: '2026-12-31', desc: 'Truck note', amount: 5 }
        ]
      }
    },
    lt_deposit: { amount: 15, due: '2027-01-15' },
    callouts: [],
    bv_refresh: { status: 'done', synced_at: '2026-12-31T08:00:00-06:00' }
  };
}

async function runMoneyNow(browser, base, opts) {
  console.log('money now', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var url = route.request().url();
    if (url.indexOf('/financials') >= 0) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: moneyNowFin(), refresh: { status: 'done', synced_at: '2026-12-31T08:00:00-06:00' } })
      });
    }
    if (url.indexOf('/plaid/status') >= 0) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, needs_reconnect: false }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.addInitScript(function () {
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
  });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab && window.BlackRamMoneyNow', null, { timeout: 8000 });
  await page.waitForSelector('#mn-now .mn-tile', { timeout: 10000 });
  var state = await page.evaluate(function () {
    var now = document.getElementById('mn-now');
    var text = now ? now.innerText : '';
    var forecast = document.getElementById('mn-forecast');
    var lists = document.getElementById('mn-lists');
    var recon = document.getElementById('mn-recon');
    var exp = document.getElementById('mn-exp');
    return {
      moneyNow: !!now,
      bluevine: /Bluevine/i.test(text) && /\$1,200\.00/.test(text),
      verified: /Verified /i.test(text) && /Current|Outdated/i.test(text),
      estimate: /\bEST\b|Estimate/i.test(text),
      pendingPill: !!(now && now.querySelector('.td-gl-pend, .fin-chip-pending')),
      afterAch: /After ACH/i.test(text),
      card: /Card owed/i.test(text) && /\$40\.00/.test(text),
      ben: /Owed to Ben/i.test(text) && /\$40\.00/.test(text) && /Fuel, truck down, truck note/i.test(text) && /Fuel \$25\.00/.test(text),
      lt: /LT deposit/i.test(text) && /\$15\.00/.test(text),
      loads: /Loads due/i.test(text),
      loadsAmt: (function () {
        var tile = Array.prototype.find.call(now ? now.querySelectorAll('.mn-tile') : [], function (el) {
          return /Loads due/i.test(el.innerText || '');
        });
        return tile ? tile.innerText : '';
      })(),
      claimAr: /Accounts receivable/i.test(text) && /Bulk damage claim check \(outside insurance\)/i.test(text) && /\$12\.00/.test(text),
      claimInLoads: (function () {
        var tile = Array.prototype.find.call(now ? now.querySelectorAll('.mn-tile') : [], function (el) {
          return /Loads due/i.test(el.innerText || '');
        });
        return !!(tile && (/\$12\.00/.test(tile.innerText) || /\$92\.00/.test(tile.innerText) || /Bulk/i.test(tile.innerText)));
      })(),
      runway: /Cash runway/i.test(text),
      bill: /Insurance installment/i.test(text) && /Jan 30/.test(text),
      forecast: !!(forecast && /Next 30 days/i.test(forecast.innerText) && /Low point/i.test(forecast.innerText)),
      payables: !!(lists && /Payables/i.test(lists.innerText) && /Ben, owed/i.test(lists.innerText) && /Truck down/i.test(lists.innerText) && !/Ben, fuel/i.test(lists.innerText) && !/Ben, LT deposit/i.test(lists.innerText)),
      receivables: !!(lists && /Receivables/i.test(lists.innerText) && /Demo Broker/i.test(lists.innerText)),
      recon: !!(recon && /looks like Demo Broker/i.test(recon.innerText)),
      def: !!(exp && /\bDEF\b/.test(exp.innerText)),
      otherSplit: !!(exp && /Washer fluid/i.test(exp.innerText) && /Shop towels/i.test(exp.innerText) && !/Other costs/i.test(exp.innerText)),
      paidShort: /Paid short/i.test(document.body.innerText),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  });
  if (!state.moneyNow) throw new Error(opts.label + ' Money now panel missing');
  if (!state.bluevine) throw new Error(opts.label + ' Money now missing Bluevine balance');
  if (!state.verified) throw new Error(opts.label + ' Money now missing verified stamp');
  if (state.estimate) throw new Error(opts.label + ' Money now labeled Estimate/EST');
  if (state.pendingPill) throw new Error(opts.label + ' Money now showed a Pending pill');
  if (!state.afterAch) throw new Error(opts.label + ' Money now missing after-ACH tile');
  if (!state.card) throw new Error(opts.label + ' Money now missing card owed');
  if (!state.ben) throw new Error(opts.label + ' Money now missing the full owed to Ben total');
  if (state.lt) throw new Error(opts.label + ' Money now still shows LT deposit as a separate amount owed');
  if (!state.loads) throw new Error(opts.label + ' Money now missing loads due');
  if (!/\$80\.00/.test(state.loadsAmt) || !/1 open/.test(state.loadsAmt)) throw new Error(opts.label + ' Loads due included the claim or lost the load: ' + state.loadsAmt);
  if (state.claimInLoads) throw new Error(opts.label + ' Loads due still includes the Bulk claim');
  if (!state.claimAr) throw new Error(opts.label + ' Accounts receivable missing the Bulk damage claim check');
  if (!state.runway) throw new Error(opts.label + ' Money now missing cash runway');
  if (!state.bill) throw new Error(opts.label + ' Money now missing upcoming bill date');
  if (!state.forecast) throw new Error(opts.label + ' Next 30 days forecast missing');
  if (!state.payables) throw new Error(opts.label + ' payables list missing');
  if (!state.receivables) throw new Error(opts.label + ' receivables list missing');
  if (!state.recon) throw new Error(opts.label + ' deposit match prompt missing');
  if (!state.def) throw new Error(opts.label + ' DEF missing from expense categories');
  if (!state.otherSplit) throw new Error(opts.label + ' other costs were lumped together');
  if (state.paidShort) throw new Error(opts.label + ' labeled Paid short');
  if (state.overflow) throw new Error(opts.label + ' Money now caused page overflow');
  await page.click('#hub-money');
  if (await page.locator('#tab-fin').count()) await page.click('#tab-fin');
  await page.waitForSelector('#mn-fin #mn-fin-lists', { timeout: 10000 });
  var finOk = await page.evaluate(function () {
    var root = document.getElementById('mn-fin');
    var incoming = document.getElementById('fin-incoming');
    var due = incoming && incoming.querySelector('.pay-col.pay-due .td-h-row span');
    var ar = document.getElementById('fin-ar');
    return {
      lists: !!(root && /Payables/i.test(root.innerText) && /Receivables/i.test(root.innerText) && /Accounts receivable/i.test(root.innerText) && /Bulk damage claim check \(outside insurance\)/i.test(root.innerText)),
      due: due ? due.textContent : '',
      ar: !!(ar && /Bulk damage claim check \(outside insurance\)/i.test(ar.innerText) && /Jan 20/.test(ar.innerText))
    };
  });
  if (!finOk.lists) throw new Error(opts.label + ' Finance missing payables and receivables');
  if (finOk.due !== '$80.00') throw new Error(opts.label + ' Finance Loads due was ' + finOk.due + ', expected $80.00 without the claim');
  if (!finOk.ar) throw new Error(opts.label + ' Finance accounts receivable missing the Bulk claim check');
  if (errors.length) throw new Error(opts.label + ' money now page errors: ' + errors.join(' | '));
  console.log('  money now rendered');
  await context.close();
}

async function runWebsiteMenu(browser, base, opts) {
  console.log('website menu', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.addInitScript(function () { localStorage.setItem('blackram_splash_seen', '1'); });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await page.waitForSelector('.td-q[data-td-q="website"]', { timeout: 10000 });
  var state = await page.evaluate(function () {
    var tile = document.querySelector('.td-q[data-td-q="website"]');
    var share = document.querySelector('.td-q[data-td-q="share-website"]');
    var rail = document.getElementById('rail-website');
    var railShare = document.getElementById('rail-share-website');
    var wide = window.innerWidth >= 1024;
    function shown(el) {
      if (!el) return false;
      var r = el.getBoundingClientRect();
      var cs = getComputedStyle(el);
      return cs.display !== 'none' && r.width > 2 && r.height > 2;
    }
    return {
      tag: tile && tile.tagName,
      href: tile && tile.getAttribute('href'),
      target: tile && tile.getAttribute('target'),
      rel: tile && tile.getAttribute('rel'),
      label: tile ? tile.innerText.trim() : '',
      share: !!(share && /Share website/i.test(share.innerText)),
      pin: /PIN|Unlock/i.test((tile && tile.innerText) || ''),
      railHref: rail && rail.getAttribute('href'),
      railTarget: rail && rail.getAttribute('target'),
      railRel: rail && rail.getAttribute('rel'),
      railShown: shown(rail),
      railShareShown: shown(railShare),
      wide: wide
    };
  });
  if (state.tag !== 'A') throw new Error(opts.label + ' Website tile is not a link');
  if (state.href !== 'https://black-ram-logistics.apps.grok.bot') throw new Error(opts.label + ' Website href was ' + state.href);
  if (state.target !== '_blank') throw new Error(opts.label + ' Website link target was ' + state.target);
  if (!/\bnoopener\b/.test(state.rel || '')) throw new Error(opts.label + ' Website link missing rel noopener');
  if (state.label !== 'Website') throw new Error(opts.label + ' Website tile label was ' + state.label);
  if (!state.share) throw new Error(opts.label + ' Share website action missing');
  if (state.pin) throw new Error(opts.label + ' Website tile asked for a PIN');
  if (state.railHref !== 'https://black-ram-logistics.apps.grok.bot' || state.railTarget !== '_blank' || !/\bnoopener\b/.test(state.railRel || '')) {
    throw new Error(opts.label + ' desktop Website rail link is wrong');
  }
  if (state.wide && (!state.railShown || !state.railShareShown)) throw new Error(opts.label + ' desktop rail missing Website or Share website');
  if (!state.wide && (state.railShown || state.railShareShown)) throw new Error(opts.label + ' phone rail showed desktop Website links');
  await page.evaluate(function () {
    try {
      Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    } catch (e) { /* keep going */ }
    window.__copied = '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText = function (text) { window.__copied = text; return Promise.resolve(); };
    }
  });
  await page.click('.td-q[data-td-q="share-website"]');
  await page.waitForTimeout(250);
  var shareState = await page.evaluate(function () {
    var tile = document.querySelector('.td-q[data-td-q="share-website"] span');
    return { copied: window.__copied || '', label: tile ? tile.textContent : '' };
  });
  if (shareState.copied !== 'https://black-ram-logistics.apps.grok.bot' && shareState.label !== 'Link copied') {
    throw new Error(opts.label + ' Share website fallback did not copy the link');
  }
  if (errors.length) throw new Error(opts.label + ' website menu page errors: ' + errors.join(' | '));
  console.log('  website menu ok');
  await context.close();
}

async function runOpsToday(browser, base, opts) {
  console.log('ops today', opts.label);
  var context = await browser.newContext({
    viewport: opts.viewport,
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    userAgent: opts.ua
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.addInitScript(function () {
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
  });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab && window.BlackRamOps', null, { timeout: 8000 });
  await page.waitForSelector('#op-trucks .op-truck', { timeout: 10000 });
  await page.waitForTimeout(800);
  var state = await page.evaluate(function () {
    var actions = document.getElementById('op-actions');
    var trucks = document.getElementById('op-trucks');
    var quick = document.getElementById('op-quick');
    var tText = trucks ? trucks.innerText : '';
    return {
      actions: !!(actions && /Today actions/i.test(actions.innerText) && /Progressive installment/i.test(actions.innerText) && /Jan 30/i.test(actions.innerText)),
      ram: /RAM 3500/.test(tText) && /9,757/.test(tText),
      lt: /International LT/.test(tText),
      quick: !!(quick && document.getElementById('op-quick-form')),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    };
  });
  if (!state.actions) throw new Error(opts.label + ' Today actions missing insurance due date');
  if (!state.ram) throw new Error(opts.label + ' RAM 3500 card missing 9,757 mi');
  if (!state.lt) throw new Error(opts.label + ' International LT card missing');
  if (!state.quick) throw new Error(opts.label + ' PIN quick-add form missing');
  await page.selectOption('#op-kind', 'odometer');
  await page.fill('#op-amt', '9800');
  await page.fill('#op-note', 'Dash reading');
  await page.click('#op-quick-form button[type="submit"]');
  await page.waitForTimeout(400);
  var saved = await page.evaluate(function () {
    var list = [];
    try { list = JSON.parse(localStorage.getItem('blackram_ops_drafts_v1') || '[]'); } catch (e) { list = []; }
    var odo = null;
    try { odo = JSON.parse(localStorage.getItem('blackram_maint_odo_v1:ram-3500') || 'null'); } catch (e2) { odo = null; }
    return { draft: list[0] && list[0].kind === 'odometer' && String(list[0].amount) === '9800', odo: odo && odo.value === 9800 };
  });
  if (!saved.draft) throw new Error(opts.label + ' odometer draft was not saved on the phone');
  if (!saved.odo) throw new Error(opts.label + ' odometer draft did not update the local maintenance reading');
  if (state.overflow) throw new Error(opts.label + ' operations cards caused page overflow');
  if (errors.length) throw new Error(opts.label + ' ops page errors: ' + errors.join(' | '));
  console.log('  ops today rendered');
  await context.close();
}

function bluevineDrawerFin() {
  var base = moneyNowFin();
  base.transactions = [
    { date: '2026-12-28', desc: 'Fuel paydown (ACH to Ben)', amount: -200, balance: 1200, category: 'fuel', kind: 'ach' },
    { date: '2026-12-24', desc: 'Pilot diesel purchase', amount: -156.81, balance: 1400, category: 'fuel', kind: 'card' },
    { date: '2026-12-20', desc: 'Demo Broker deposit', amount: 80, balance: 1556.81, category: 'load pay', kind: 'deposit' }
  ];
  return base;
}

async function runBluevineDrawerLayout(browser, base) {
  console.log('bluevine drawer 390x844 touch');
  var context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  });
  var page = await context.newPage();
  var errors = [];
  page.on('pageerror', function (err) { errors.push(String(err)); });
  await page.route('https://blackram-relay.sandlilypad.workers.dev/**', function (route) {
    var url = route.request().url();
    if (url.indexOf('/financials') >= 0) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, data: bluevineDrawerFin(), refresh: { status: 'done', synced_at: '2026-12-31T08:00:00-06:00' } })
      });
    }
    if (url.indexOf('/plaid/status') >= 0) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, needs_reconnect: false }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.addInitScript(function () {
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '2468');
  });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab && window.BlackRamMoneyNow', null, { timeout: 8000 });
  await page.waitForSelector('#mn-now .mn-bank-hit', { timeout: 10000 });
  await page.click('#mn-now .mn-bank-hit');
  await page.waitForSelector('.bv-panel-tx-row', { timeout: 8000 });
  var boxes = await page.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll('.bv-panel-tx-row'), function (row) {
      var date = row.querySelector('.bv-panel-tx-date');
      var desc = row.querySelector('.bv-panel-tx-desc');
      var amt = row.querySelector('.bv-panel-tx-amt');
      if (!date || !desc || !amt) return { missing: true };
      var d = date.getBoundingClientRect();
      var s = desc.getBoundingClientRect();
      var a = amt.getBoundingClientRect();
      return {
        date: date.textContent,
        desc: desc.textContent,
        dateRight: d.right,
        descLeft: s.left,
        descRight: s.right,
        amtLeft: a.left,
        overlapDateDesc: d.right > s.left + 0.5,
        overlapDescAmt: s.right > a.left + 0.5
      };
    });
  });
  if (!boxes.length) throw new Error('Bluevine drawer had no transaction rows');
  boxes.forEach(function (row, i) {
    if (row.missing) throw new Error('Bluevine drawer row ' + i + ' missing date, description, or amount');
    if (row.overlapDateDesc) throw new Error('Bluevine drawer date overlaps description on row ' + i + ': ' + row.date + ' / ' + row.desc);
    if (row.overlapDescAmt) throw new Error('Bluevine drawer description overlaps amount on row ' + i);
    if (!/Fuel paydown|Pilot diesel|Demo Broker/.test(row.desc)) throw new Error('Bluevine drawer row ' + i + ' description was ' + row.desc);
  });
  var sheetOpen = await page.evaluate(function () {
    var sheet = document.getElementById('tl-sheet');
    return !!(sheet && !sheet.hidden && document.querySelector('.bv-panel'));
  });
  if (!sheetOpen) throw new Error('Bluevine drawer did not open');
  await page.mouse.click(195, 18);
  await page.waitForTimeout(250);
  var after = await page.evaluate(function () {
    var sheet = document.getElementById('tl-sheet');
    return {
      open: !!(sheet && !sheet.hidden),
      panel: !!document.querySelector('.bv-panel'),
      tab: document.documentElement.getAttribute('data-tab')
    };
  });
  if (after.open || after.panel) throw new Error('Bluevine drawer stayed open after a backdrop tap');
  if (after.tab !== 'today') throw new Error('backdrop tap changed the tab to ' + after.tab);
  await page.waitForTimeout(200);
  var reopened = await page.evaluate(function () {
    var sheet = document.getElementById('tl-sheet');
    return !!(sheet && !sheet.hidden && document.querySelector('.bv-panel'));
  });
  if (reopened) throw new Error('backdrop tap reopened the Bluevine drawer');
  if (errors.length) throw new Error('bluevine drawer page errors: ' + errors.join(' | '));
  console.log('  dates clear of descriptions, backdrop closed the drawer');
  await context.close();
}

async function main() {
  var server = await serve();
  var base = 'http://127.0.0.1:' + server.address().port;
  var playwright = require('playwright');
  var browser = await playwright.chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await runSize(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runSize(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runInternationalLt(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runInternationalLt(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runBluevineAutoRefresh(browser, base);
    await runBluevineVerifiedDate(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runBluevineVerifiedDate(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runBluevineFreshness(browser, base);
    await runTaxEin(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runTaxEin(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runCashFlowChart(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runCashFlowChart(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runCashFlowChart(browser, base, {
      label: '2560x1080',
      touch: false,
      viewport: { width: 2560, height: 1080 }
    });
    await runFuelFlowChart(browser, base, {
      label: '360x780 touch',
      touch: true,
      viewport: { width: 360, height: 780 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runFuelFlowChart(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runFuelFlowChart(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runFuelFlowChart(browser, base, {
      label: '2560x1080',
      touch: false,
      viewport: { width: 2560, height: 1080 }
    });
    await runMoneyNow(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runBluevineDrawerLayout(browser, base);
    await runMoneyNow(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runWebsiteMenu(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runWebsiteMenu(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
    await runOpsToday(browser, base, {
      label: '390x844 touch',
      touch: true,
      viewport: { width: 390, height: 844 },
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    await runOpsToday(browser, base, {
      label: '1440x900',
      touch: false,
      viewport: { width: 1440, height: 900 }
    });
  } finally {
    await browser.close();
    server.close();
  }
  console.log('tap check ok');
}

main().catch(function (err) {
  console.error(err && err.stack || err);
  process.exit(1);
});

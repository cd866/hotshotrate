#!/usr/bin/env node
/* Click the load expense waterfall on phone and desktop.
   The itemized breakdown must open and stay open with real dollar lines.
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

function moneyLike(text) {
  return /\$\d/.test(String(text || ''));
}

async function waitOpen(page, sel, label) {
  await page.waitForTimeout(200);
  var first = await page.evaluate(function (sel) {
    var el = document.querySelector(sel);
    if (!el) return { missing: true };
    var body = el.querySelector('.lc-body, .bwf-items, .lwf-chart, .td-wf-items, .td-wf-more, .lwf-chart-wrap');
    var shown = body && !body.hidden && getComputedStyle(body).display !== 'none';
    var open = el.open === true || el.classList.contains('is-open') || shown;
    var br = body ? body.getBoundingClientRect() : el.getBoundingClientRect();
    return {
      open: !!open,
      h: Math.round(br.height),
      text: ((body && body.innerText) || el.innerText || '').slice(0, 400)
    };
  }, sel);
  if (first.missing) throw new Error(label + ' missing after click');
  if (!first.open) throw new Error(label + ' did not open');
  if (first.h < 40) throw new Error(label + ' opened but breakdown height is ' + first.h);
  if (!moneyLike(first.text)) throw new Error(label + ' opened without dollar amounts: ' + first.text);
  await page.waitForTimeout(1200);
  var later = await page.evaluate(function (sel) {
    var el = document.querySelector(sel);
    if (!el) return { missing: true };
    var body = el.querySelector('.lc-body, .bwf-items, .lwf-chart, .td-wf-items, .td-wf-more, .lwf-chart-wrap');
    var shown = body && !body.hidden && getComputedStyle(body).display !== 'none';
    var open = el.open === true || el.classList.contains('is-open') || shown;
    var br = body ? body.getBoundingClientRect() : el.getBoundingClientRect();
    return {
      open: !!open,
      h: Math.round(br.height),
      text: ((body && body.innerText) || el.innerText || '').slice(0, 400)
    };
  }, sel);
  if (later.missing || !later.open) throw new Error(label + ' closed after opening');
  if (later.h < 40) throw new Error(label + ' collapsed after opening');
  if (!moneyLike(later.text)) throw new Error(label + ' lost itemized dollars');
  return later;
}

function fakeFin() {
  var feed = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/feed.json'), 'utf8'));
  var loads = {};
  var payLoads = {};
  (feed.months || []).forEach(function (m) {
    (m.loads || []).forEach(function (l) {
      var id = String(l.load_no || l.load_id || '');
      if (!id) return;
      loads[id] = {
        fuel: [{ d: String(l.date || '2026-12-07').slice(0, 10), v: 'Pilot', a: 210.11, c: 'fuel' }],
        def: [{ d: String(l.date || '2026-12-07').slice(0, 10), v: 'DEF', a: 18.4, c: 'def' }],
        other: [{ d: String(l.date || '2026-12-07').slice(0, 10), v: 'Scale', a: 12.5, c: 'scale' }],
        eld: { a: 0, est: false }
      };
      payLoads[id] = { status: 'paid', expected: Number(l.net_due) || 1200, deposited: Number(l.net_received) || 1200, date: '2026-12-10', eld: 0 };
    });
  });
  return {
    schema: 1,
    as_of: '2026-12-23T12:00:00-06:00',
    bank_as_of: '2026-12-23T12:00:00-06:00',
    account: { bank: 'Demo', name: 'Checking', last4: '0000', available: 1000, available_balance: 1000, posted_balance: 1000 },
    load_costs: { loads: loads, pay: { loads: payLoads } }
  };
}

async function runSize(browser, base, opts) {
  console.log('waterfall', opts.label);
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
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: fakeFin() }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.addInitScript(function () {
    localStorage.setItem('blackram_splash_seen', '1');
    localStorage.setItem('blackram_relay_pin_v1', '1234');
  });
  await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
  await page.waitForTimeout(800);

  var quickTop = await page.evaluate(function () {
    var el = document.querySelector('[aria-label="Quick actions"]');
    return el ? Math.round(el.getBoundingClientRect().top) : 9999;
  });
  if (quickTop > opts.viewport.height) {
    throw new Error(opts.label + ' Quick actions still below the fold at ' + quickTop);
  }
  console.log('  quick actions top', quickTop);

  await page.waitForSelector('#td-now [data-td-wf-toggle]', { timeout: 10000 });
  var todayTap = page.locator('#td-now [data-td-wf-toggle]').first();
  if (await todayTap.count()) {
    await todayTap.scrollIntoViewIfNeeded();
    if (opts.touch) await todayTap.tap(); else await todayTap.click();
    var today = await waitOpen(page, '#td-now .td-wf-tap', opts.label + ' Today waterfall');
    if (!/Fuel/i.test(today.text) || !/Net/i.test(today.text)) {
      throw new Error(opts.label + ' Today breakdown missing Fuel/Net: ' + today.text);
    }
    console.log('  today waterfall open');
  } else {
    throw new Error(opts.label + ' Today has no load expense waterfall');
  }

  await page.click('#hub-loads');
  await page.waitForTimeout(250);
  await page.click('#tab-searches');
  await page.waitForSelector('article.search-card [data-bwf-toggle]', { timeout: 12000 });
  var board = page.locator('article.search-card:not(.is-collapsed) [data-bwf-toggle]').first();
  if (!(await board.count())) board = page.locator('article.search-card [data-bwf-toggle]').first();
  await board.scrollIntoViewIfNeeded();
  if (opts.touch) await board.tap(); else await board.click();
  var boards = await waitOpen(page, 'article.search-card .bwf-fold.is-open', opts.label + ' Boards waterfall');
  if (!/Rate/i.test(boards.text) || !/Carrier|Dispatch|Fee/i.test(boards.text) || !/Net/i.test(boards.text)) {
    throw new Error(opts.label + ' Boards breakdown missing Rate/Carrier/Net: ' + boards.text);
  }
  console.log('  boards waterfall open');

  await page.click('#hub-group-loads-docs');
  await page.waitForTimeout(200);
  await page.click('#tab-reports');
  await page.waitForSelector('#rp-load-list article.load .rp-line', { timeout: 12000 });
  await page.locator('#rp-load-list article.load .rp-line').first().click();
  await page.waitForSelector('article.load.open details.lc > summary.lc-sum', { timeout: 8000 });
  var lc = page.locator('article.load.open details.lc > summary.lc-sum').first();
  await lc.scrollIntoViewIfNeeded();
  if (opts.touch) await lc.tap(); else await lc.click();
  var report = await waitOpen(page, 'article.load.open details.lc', opts.label + ' Reports cost breakdown');
  if (!/Fuel/i.test(report.text) || !/Totni/i.test(report.text) || !/Net kept/i.test(report.text)) {
    throw new Error(opts.label + ' Reports breakdown missing Fuel/Totni/Net: ' + report.text);
  }
  console.log('  reports cost breakdown open');

  await page.click('#tab-gallery');
  await page.waitForSelector('.gal-card[data-gal]', { timeout: 10000 });
  await page.locator('.gal-card[data-gal]').first().click();
  await page.waitForSelector('#load-render-body .lwf', { timeout: 10000 });
  await page.waitForTimeout(800);
  var locked = await page.locator('#load-render-body .lwf-lock').count();
  var fold = page.locator('#load-render-body [data-lwf-toggle]').first();
  if (await fold.count()) {
    await fold.scrollIntoViewIfNeeded();
    if (opts.touch) await fold.tap(); else await fold.click();
    var load = await waitOpen(page, '#load-render-body .lwf-fold', opts.label + ' Delivered load waterfall');
    if (!/Gross/i.test(load.text) || !/Net/i.test(load.text)) {
      throw new Error(opts.label + ' Delivered load breakdown missing Gross/Net: ' + load.text);
    }
    console.log('  delivered load waterfall open');
  } else if (locked) {
    throw new Error(opts.label + ' delivered load waterfall stayed locked with a PIN session');
  } else {
    throw new Error(opts.label + ' delivered load page has no waterfall');
  }

  if (errors.length) throw new Error(opts.label + ' page errors: ' + errors.join(' | '));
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
    await runSize(browser, base, {
      label: '1280x800',
      touch: false,
      viewport: { width: 1280, height: 800 }
    });
  } finally {
    await browser.close();
    server.close();
  }
  console.log('waterfall check ok');
}

main().catch(function (err) {
  console.error(err && err.stack || err);
  process.exit(1);
});

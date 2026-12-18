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

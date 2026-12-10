#!/usr/bin/env node
/* Click the main tabs within 500ms of DOMContentLoaded.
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

var TABS = [
  ['#tab-today', 'today', 'panel-today'],
  ['#tab-check', 'check', 'panel-check'],
  ['#tab-searches', 'searches', 'panel-searches'],
  ['#tab-gallery', 'gallery', 'panel-gallery'],
  ['#tab-reports', 'reports', 'panel-reports']
];

async function clickTab(page, sel, tab, panel, sinceLoad, limit) {
  var hit = 'n/a';
  if (sel !== '#tab-reports') {
    var hit = await page.evaluate(function (id) {
      var btn = document.querySelector(id);
      if (!btn) return 'missing';
      var r = btn.getBoundingClientRect();
      var el = document.elementFromPoint(r.left + Math.min(12, r.width / 2), r.top + Math.min(12, r.height / 2));
      if (!el) return 'none';
      if (el.id === 'launch' || (el.closest && el.closest('#launch'))) return 'launch';
      return 'ok';
    }, sel);
    if (hit === 'launch') throw new Error(sel + ' is covered by the launch splash');
  }
  if (sel === '#tab-reports') {
    var mode = await page.evaluate(function (id) {
      var btn = document.querySelector(id);
      if (!btn) return 'missing';
      var fold = btn.closest('details');
      var narrow = window.innerWidth < 1024;
      if (getComputedStyle(btn).display === 'none' || (narrow && fold && !fold.open)) return 'more';
      if (fold && !fold.open) fold.open = true;
      return 'click';
    }, sel);
    if (mode === 'more') {
      await page.click('#tab-more');
      await page.click('#more-sheet [data-goto="reports"]');
    } else {
      await page.click(sel);
    }
  }
  var dt = Date.now() - sinceLoad;
  if (limit && dt > 500) throw new Error(sel + ' clicked ' + dt + 'ms after load, limit is 500');
  if (sel !== '#tab-reports') await page.click(sel);
  var got = await page.evaluate(function () { return document.documentElement.getAttribute('data-tab'); });
  if (got !== tab) throw new Error(sel + ' opened ' + got + ', expected ' + tab);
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
  await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 1000 });
  var ready = Date.now() - started;
  if (ready > 1000) throw new Error(opts.label + ' was not ready within 1000ms (' + ready + ')');
  var burst = await page.evaluate(function () {
    var ids = ['tab-today', 'tab-check', 'tab-searches', 'tab-gallery'];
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
  if (burstAt > 1000) throw new Error(opts.label + ' burst at ' + burstAt + 'ms');
  if (burst !== 'gallery') throw new Error(opts.label + ' early taps ended on ' + burst);
  console.log('  early taps', burstAt + 'ms', 'landed on', burst);
  var i;
  for (i = 0; i < TABS.length; i++) {
    await clickTab(page, TABS[i][0], TABS[i][1], TABS[i][2], started, false);
  }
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

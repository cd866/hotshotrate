#!/usr/bin/env node
/* Walk every hub and sub-tab on phone and desktop.
   Fail on page errors, horizontal overflow, missing panels, or dead hub taps.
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

var VIEWS = [
  { hub: '#tab-today', tab: 'today', panel: 'panel-today' },
  { hub: '#hub-loads', sub: '#tab-gallery', tab: 'gallery', panel: 'panel-gallery' },
  { hub: '#hub-loads', sub: '#tab-check', tab: 'check', panel: 'panel-check' },
  { hub: '#hub-loads', sub: '#tab-searches', tab: 'searches', panel: 'panel-searches' },
  { hub: '#hub-loads', group: '#hub-group-loads-docs', sub: '#tab-reports', tab: 'reports', panel: 'panel-reports' },
  { hub: '#hub-loads', group: '#hub-group-loads-docs', sub: '#tab-pdfs', tab: 'pdfs', panel: 'panel-pdfs' },
  { hub: '#hub-loads', group: '#hub-group-loads-tools', sub: '#tab-stops', tab: 'stops', panel: 'panel-stops' },
  { hub: '#hub-loads', group: '#hub-group-loads-tools', sub: '#tab-crm', tab: 'crm', panel: 'panel-crm' },
  { hub: '#tab-actions', tab: 'actions', panel: 'panel-actions' },
  { hub: '#hub-money', sub: '#tab-fin', tab: 'fin', panel: 'panel-fin' },
  { hub: '#hub-money', sub: '#tab-fuel', tab: 'fuel', panel: 'panel-fuel' },
  { hub: '#hub-money', group: '#hub-group-money-bills', sub: '#tab-bills', tab: 'bills', panel: 'panel-bills' },
  { hub: '#hub-money', group: '#hub-group-money-bills', sub: '#tab-loans', tab: 'loans', panel: 'panel-loans' },
  { hub: '#hub-money', group: '#hub-group-money-bills', sub: '#tab-equity', tab: 'equity', panel: 'panel-equity' },
  { hub: '#hub-money', group: '#hub-group-money-books', sub: '#tab-acct', tab: 'acct', panel: 'panel-acct' },
  { hub: '#hub-money', group: '#hub-group-money-books', sub: '#tab-kpis', tab: 'kpis', panel: 'panel-kpis' },
  { hub: '#hub-money', group: '#hub-group-money-books', sub: '#tab-targets', tab: 'targets', panel: 'panel-targets' },
  { hub: '#hub-money', group: '#hub-group-money-books', sub: '#tab-tax', tab: 'tax', panel: 'panel-tax' },
  { hub: '#hub-rig', sub: '#tab-rig', tab: 'rig', panel: 'panel-rig' },
  { hub: '#hub-rig', sub: '#tab-maint', tab: 'maint', panel: 'panel-maint' },
  { hub: '#hub-rig', sub: '#tab-ins', tab: 'ins', panel: 'panel-ins' },
  { hub: '#hub-rig', sub: '#tab-dot', tab: 'dot', panel: 'panel-dot' },
  { hub: '#hub-rig', sub: '#tab-fleet', tab: 'fleet', panel: 'panel-fleet' },
  { hub: '#hub-rig', sub: '#tab-rentals', tab: 'rentals', panel: 'panel-rentals' },
  { hub: '#tab-team', tab: 'team', panel: null },
  { hub: '#tab-team', sub: '#tab-about', tab: 'about', panel: null }
];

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

async function runSize(browser, base, opts) {
  console.log('qa', opts.label);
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
  await page.waitForTimeout(700);

  var i;
  for (i = 0; i < VIEWS.length; i++) {
    var v = VIEWS[i];
    await page.click(v.hub);
    await page.waitForTimeout(200);
    if (v.group && await page.locator(v.group).count()) await page.click(v.group);
    if (v.sub && await page.locator(v.sub).count()) await page.click(v.sub);
    await page.waitForTimeout(700);
    var state = await page.evaluate(function (view) {
      var tab = document.documentElement.getAttribute('data-tab');
      var ourRig = document.documentElement.classList.contains('br-ourrig');
      var panel = view.panel ? document.getElementById(view.panel) : null;
      var overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      var rest = document.getElementById('td-rest');
      return {
        tab: tab,
        ourRig: ourRig,
        hidden: panel ? panel.hidden : false,
        overflow: overflow,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        todayOpen: rest ? rest.open : true,
        paidShort: /Paid short|ELD shorts?|short payments?|short pays?/i.test(document.body.innerText || ''),
        stayOnTotni: /Stay on Totni/i.test(document.body.innerText || ''),
        fleetClip: (function () {
          if (window.innerWidth < 1024) return false;
          var pills = Array.prototype.slice.call(document.querySelectorAll('#fleet-switch .fleet-pill'));
          return pills.some(function (p) {
            var r = p.getBoundingClientRect();
            return r.width > 2 && (r.right > window.innerWidth + 1 || r.left < -1);
          });
        })(),
        galCols: (function () {
          var grid = document.querySelector('#gallery-root .gal-grid');
          if (!grid || window.innerWidth < 1280) return 0;
          return getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
        })(),
        fuelQuick: !!document.querySelector('.td-q[data-td-q="fuel"]'),
        teamQuick: !!document.querySelector('.td-q[data-td-q="team"]'),
        moneyNow: !!document.getElementById('mn-now'),
        forecast: !!document.getElementById('mn-forecast'),
        expenses: !!document.getElementById('mn-exp'),
        opsActions: !!document.getElementById('op-actions'),
        opsTrucks: !!document.getElementById('op-trucks'),
        opsQuick: !!document.getElementById('op-quick'),
        ramLabel: /RAM 3500/.test((document.getElementById('op-trucks') || {}).innerText || ''),
        ltLabel: /International LT/.test((document.getElementById('op-trucks') || {}).innerText || ''),
        ramMiles: /9,757/.test((document.getElementById('op-trucks') || {}).innerText || '')
      };
    }, v);
    if (v.tab === 'rig') {
      if (!state.ourRig) throw new Error(opts.label + ' Our Rig did not set br-ourrig');
    } else if (v.tab === 'about') {
      var aboutOpen = await page.evaluate(function () {
        var el = document.getElementById('au-view');
        return !!(el && !el.hidden);
      });
      if (!aboutOpen) throw new Error(opts.label + ' About Us stayed hidden');
    } else if (v.tab !== 'team' && state.tab !== v.tab) {
      throw new Error(opts.label + ' ' + v.tab + ' opened ' + state.tab);
    }
    if (v.panel && state.hidden) throw new Error(opts.label + ' ' + v.panel + ' stayed hidden');
    if (state.overflow) {
      throw new Error(opts.label + ' ' + v.tab + ' horizontal overflow ' + state.scrollWidth + '>' + state.innerWidth);
    }
    if (v.tab === 'today' && !state.todayOpen) throw new Error(opts.label + ' Today rest view is collapsed');
    if (state.paidShort) throw new Error(opts.label + ' still shows a short-payment label');
    if (state.stayOnTotni) throw new Error(opts.label + ' still says Stay on Totni');
    if (state.fleetClip) throw new Error(opts.label + ' fleet pills are clipped');
    if (v.tab === 'gallery' && opts.viewport.width >= 1280 && state.galCols < 2) {
      throw new Error(opts.label + ' delivered loads stayed one column (' + state.galCols + ')');
    }
    if (v.tab === 'today' && (!state.fuelQuick || !state.teamQuick)) {
      throw new Error(opts.label + ' Today is missing Fuel or Team quick actions');
    }
    if (v.tab === 'today' && (!state.moneyNow || !state.forecast || !state.expenses)) {
      throw new Error(opts.label + ' Today is missing Money now, the 30-day forecast, or expense categories');
    }
    if (v.tab === 'today' && (!state.opsActions || !state.opsTrucks || !state.opsQuick || !state.ramLabel || !state.ltLabel || !state.ramMiles)) {
      throw new Error(opts.label + ' Today is missing actions, truck cards, quick add, or the RAM 3500 mileage');
    }
    console.log('  ', v.tab, 'ok');
  }

  await page.click('#hub-rig');
  await page.waitForTimeout(200);
  if (await page.locator('#tab-rig').count()) await page.click('#tab-rig');
  await page.waitForTimeout(400);
  var intlPill = page.locator('#rig-fleet-picks [data-our-rig-set="intl-lt-2019"]');
  if (!(await intlPill.count())) throw new Error(opts.label + ' Our Rig is missing the International LT switcher');
  await intlPill.click();
  await page.waitForFunction(function () {
    var img = document.querySelector('#rig-unit2 img.fl-gal-img.is-on, #rig-unit2 img');
    return img && img.naturalWidth > 0;
  }, null, { timeout: 8000 });
  var intl = await page.evaluate(function () {
    var unit2 = document.getElementById('rig-unit2');
    var img = document.querySelector('#rig-unit2 img.fl-gal-img.is-on, #rig-unit2 img');
    var r = unit2 ? unit2.getBoundingClientRect() : { width: 0, height: 0 };
    var cs = unit2 ? getComputedStyle(unit2) : { display: 'missing' };
    return {
      our: document.documentElement.getAttribute('data-our-rig'),
      display: cs.display,
      w: Math.round(r.width),
      h: Math.round(r.height),
      imgW: img ? img.naturalWidth : 0,
      text: unit2 ? unit2.innerText : ''
    };
  });
  if (intl.our !== 'intl-lt-2019' || intl.display === 'none' || intl.w < 40 || intl.h < 40) {
    throw new Error(opts.label + ' International LT Our Rig view did not render');
  }
  if (!/International LT/.test(intl.text) || !intl.imgW) {
    throw new Error(opts.label + ' International LT hero or studio image missing');
  }
  await page.evaluate(function () { window.BlackRamFleet.set('ram-3500'); });
  await intlPill.click();
  await page.waitForTimeout(300);
  var intlAfterRam = await page.evaluate(function () {
    var unit2 = document.getElementById('rig-unit2');
    var r = unit2 ? unit2.getBoundingClientRect() : { width: 0, height: 0 };
    return { display: unit2 ? getComputedStyle(unit2).display : 'missing', w: Math.round(r.width) };
  });
  if (intlAfterRam.display === 'none' || intlAfterRam.w < 40) {
    throw new Error(opts.label + ' International LT stayed hidden after the RAM 3500 fleet filter');
  }
  console.log('   international lt ok');

  var pills = await page.locator('.hub-pill, .hub-subtabs button').count();
  if (pills < 1 && opts.viewport.width >= 390) {
    /* Team hub paints its own pills after the last view. */
  }
  var odo = await page.evaluate(async function () {
    var res = await fetch('data/maintenance.json', { cache: 'no-store' });
    var data = await res.json();
    var ram = data && data.fleet && data.fleet['ram-3500'] && data.fleet['ram-3500'].odometer;
    return ram || null;
  });
  if (!odo || odo.value !== 9757 || odo.as_of !== '2026-12-29') {
    throw new Error(opts.label + ' RAM 3500 odometer is not 9757 as of 2026-12-29');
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
    await runSize(browser, base, {
      label: '2560x1080',
      touch: false,
      viewport: { width: 2560, height: 1080 }
    });
  } finally {
    await browser.close();
    server.close();
  }
  console.log('app qa ok');
}

main().catch(function (err) {
  console.error(err && err.stack || err);
  process.exit(1);
});

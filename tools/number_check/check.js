#!/usr/bin/env node
/* Reports and Today figures must match data/feed.json.
   No NaN, no clipped fallback font, and the deposit line
   counts only the loads on the open month. Exits 1 on failure. */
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

function money0(n) {
  var neg = n < -0.004;
  var body = Math.round(Math.abs(n)).toLocaleString('en-US');
  return (neg ? '-$' : '$') + body;
}
function money2(n) {
  return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function expectFromFeed() {
  var feed = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/feed.json'), 'utf8'));
  var month = feed.months[feed.months.length - 1];
  var gross = 0, fuel = 0, other = 0, unpaidAll = 0, unpaidMonth = 0, unpaidN = 0;
  feed.months.forEach(function (m) {
    var pct = Number(m.fee_pct) || 13;
    (m.loads || []).forEach(function (l) {
      var g = Number(l.gross) || 0;
      if (m === month) gross += g;
      if (l.status === 'delivered' && l.pay_status === 'unpaid') {
        var exp = Math.round(g * (1 - pct / 100) * 100) / 100;
        unpaidAll += exp;
        if (m === month) { unpaidMonth += exp; unpaidN += 1; }
      }
    });
    if (m === month) {
      (m.expenses || []).forEach(function (e) {
        var amt = Number(e.amount) || 0;
        var cat = String(e.category || '').toLowerCase();
        if (cat === 'fuel' || cat === 'def') fuel += amt;
        else other += amt;
      });
    }
  });
  var pct = Number(month.fee_pct) || 13;
  var net = Math.round(gross - gross * pct / 100 - fuel - other);
  return {
    month: month.month,
    loads: (month.loads || []).length,
    gross: money0(gross),
    fuel: money0(fuel),
    net: money0(net),
    unpaidAll: money2(Math.round(unpaidAll * 100) / 100),
    unpaidMonth: money2(Math.round(unpaidMonth * 100) / 100),
    unpaidN: unpaidN
  };
}

async function main() {
  var want = expectFromFeed();
  var server = await serve();
  var base = 'http://127.0.0.1:' + server.address().port;
  var playwright = require('playwright');
  var browser = await playwright.chromium.launch({ headless: true, args: ['--no-sandbox'] });
  var errors = [];
  try {
    var page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on('pageerror', function (err) { errors.push(String(err)); });
    await page.addInitScript(function () { localStorage.setItem('blackram_splash_seen', '1'); });
    await page.goto(base + '/#today', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForFunction('window.BlackRam && window.BlackRam.showTab', null, { timeout: 8000 });
    await page.waitForFunction(function () {
      var t = document.querySelector('.td-strip');
      return t && /\$/.test(t.innerText);
    }, null, { timeout: 8000 });
    var today = await page.locator('.td-strip').innerText();
    if (today.indexOf(want.unpaidAll) < 0) throw new Error('Today Not paid is not ' + want.unpaidAll + ': ' + today.replace(/\s+/g, ' '));
    if (/NaN|undefined/.test(today)) throw new Error('Today has a bad number: ' + today);

    await page.evaluate(function () { window.BlackRam.showTab('reports'); });
    await page.waitForFunction(function (g) {
      var box = document.querySelector('#reports-root .rp-sum');
      return box && box.innerText.indexOf(g) >= 0;
    }, want.gross, { timeout: 8000 });
    await page.waitForFunction(function (n) {
      var el = document.getElementById('lc-pend');
      if (!n) return !el;
      return el && el.innerText.indexOf(n + ' load') >= 0;
    }, want.unpaidN, { timeout: 8000 });

    var sum = await page.locator('#reports-root .rp-sum').innerText();
    ['gross', 'net', 'fuel'].forEach(function (k) {
      if (sum.indexOf(want[k]) < 0) throw new Error('Reports ' + k + ' missing ' + want[k] + ' in ' + sum.replace(/\s+/g, ' '));
    });
    if (sum.indexOf(String(want.loads)) < 0) throw new Error('Reports load count missing ' + want.loads);
    if (want.unpaidN) {
      var pend = await page.locator('#lc-pend').innerText();
      if (pend.indexOf(want.unpaidMonth) < 0) throw new Error('Deposit line is not ' + want.unpaidMonth + ': ' + pend.replace(/\s+/g, ' '));
      if (pend.indexOf(want.unpaidN + ' load') < 0) throw new Error('Deposit count is not ' + want.unpaidN + ': ' + pend.replace(/\s+/g, ' '));
    } else if (await page.locator('#lc-pend').count()) {
      throw new Error('Deposit line is showing with nothing left to deposit');
    }
    var font = await page.locator('#reports-root .rp-sum b').first().evaluate(function (el) { return getComputedStyle(el).fontFamily; });
    if (/Adjust/.test(font)) throw new Error('Summary still uses the size-adjust fallback: ' + font);
    var lines = await page.locator('#reports-root .rp-sum b').first().evaluate(function (el) { return el.getClientRects().length; });
    if (lines !== 1) throw new Error('Summary figure wraps onto ' + lines + ' lines');
    var blob = await page.locator('#reports-root').innerText();
    if (/NaN|undefined/.test(blob)) throw new Error('Reports text has a bad number');
    var pressed = await page.locator('#reports-root .month-btn[aria-pressed="true"]').innerText();
    if (!/Dec/.test(pressed)) throw new Error('Open month is ' + pressed + ', expected December');
    console.log('numbers', want.month, want.gross, 'net', want.net, 'fuel', want.fuel, 'deposit', want.unpaidMonth, 'today', want.unpaidAll);
    if (errors.length) throw new Error(errors.join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
  console.log('number check ok');
}

main().catch(function (err) {
  console.error(err && err.stack || err);
  process.exit(1);
});

#!/usr/bin/env node
/* Render every model in models/specs.json, write contact sheets and a report.
   Exits 1 when an automatic check fails. Plain ASCII. */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var child = require('child_process');
var checks = require('./checks.js');

var ROOT = path.resolve(__dirname, '..', '..');
var OUT = path.join(__dirname, 'out');
var ART = '/opt/cursor/artifacts';

var TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

function serve() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (urlPath === '/') urlPath = '/render.html';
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

function privacy() {
  child.execFileSync('python3', ['-c', [
    'import json, sys',
    "sys.path.insert(0, 'scripts')",
    'import make_feed',
    "make_feed.assert_public(json.load(open('data/feed.json', encoding='utf-8')))",
    'print("feed public ok")'
  ].join('\n')], { cwd: ROOT, stdio: 'inherit' });

  var specText = fs.readFileSync(path.join(ROOT, 'models', 'specs.json'), 'utf8');
  if (/[^\x09\x0a\x0d\x20-\x7e]/.test(specText)) {
    throw new Error('models/specs.json is not plain ASCII');
  }
  var phone = specText.match(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);
  if (phone) throw new Error('phone number in specs: ' + phone[0]);
  var banned = /\b(meshach|claudio|smokovich|riley|dias|zelle|bluevine|reimburse|paid_by|notari|whatsapp)\b/i;
  var hit = specText.match(banned);
  if (hit) throw new Error('personal marker in specs: ' + hit[0]);
  JSON.parse(specText);
}

function mdCell(s) {
  return String(s == null ? '' : s).replace(/\|/g, '/');
}

function writeReport(specs, rows) {
  var failed = rows.filter(function (r) { return !r.pass; }).length;
  var md = [];
  md.push('# Render check');
  md.push('');
  md.push(failed ? ('FAIL: ' + failed + ' of ' + rows.length + ' models') : ('PASS: ' + rows.length + ' models'));
  md.push('');
  md.push('| Model | Result | Checks | Flag |');
  md.push('| --- | --- | --- | --- |');
  rows.forEach(function (r) {
    var bits = r.checks.map(function (c) { return (c.pass ? 'PASS' : 'FAIL') + ' ' + c.id; }).join('; ');
    md.push('| ' + mdCell(r.id) + ' | ' + (r.pass ? 'PASS' : 'FAIL') + ' | ' + mdCell(bits) + ' | ' + mdCell(r.flag || '') + ' |');
  });
  md.push('');
  rows.forEach(function (r) {
    md.push('## ' + r.id);
    md.push('');
    r.checks.forEach(function (c) {
      md.push('- ' + (c.pass ? 'PASS' : 'FAIL') + ' ' + c.id + ': ' + c.detail);
    });
    if (r.flag) md.push('- FLAG: ' + r.flag);
    md.push('');
  });
  fs.writeFileSync(path.join(OUT, 'report.md'), md.join('\n'));
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({
    pass: failed === 0,
    failed: failed,
    models: rows
  }, null, 2));
}

function copyArt(name) {
  if (!fs.existsSync(ART)) return;
  fs.copyFileSync(path.join(OUT, name), path.join(ART, name));
}

async function main() {
  privacy();
  fs.mkdirSync(OUT, { recursive: true });
  var specs = JSON.parse(fs.readFileSync(path.join(ROOT, 'models', 'specs.json'), 'utf8'));
  if (process.env.ONLY) {
    specs.models = specs.models.filter(function (m) { return m.id === process.env.ONLY; });
  }
  var server = await serve();
  var port = server.address().port;
  var base = 'http://127.0.0.1:' + port;
  var playwright = require('playwright');
  var browser = await playwright.chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
  });
  var page = await browser.newPage({ viewport: { width: 1320, height: 1600 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.on('pageerror', function (err) { console.log('pageerror', String(err)); });
  page.on('console', function (msg) {
    if (msg.type() === 'error') console.log('console', msg.text());
  });

  var rows = [];
  for (var i = 0; i < specs.models.length; i++) {
    var spec = specs.models[i];
    var url = base + '/render.html?model=' + encodeURIComponent(spec.id);
    console.log('render', spec.id);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction('window.__RENDER_READY === true', null, { timeout: 90000 });
    var err = await page.evaluate('window.__RENDER_ERROR || ""');
    if (err) throw new Error(spec.id + ': ' + err);
    var measured = await page.evaluate('window.__MEASURE');
    var result = checks.evaluate(spec, measured);
    var file = spec.id + '.png';
    await page.locator('#sheet').screenshot({ path: path.join(OUT, file) });
    copyArt(file);
    rows.push({
      id: spec.id,
      load_no: spec.load_no,
      pass: result.pass,
      checks: result.checks,
      flag: spec.flag || '',
      measured: measured
    });
    console.log(result.pass ? '  PASS' : '  FAIL', spec.id);
  }

  writeReport(specs, rows);

  var cards = rows.map(function (r) {
    return '<figure><img src="' + base + '/tools/render_check/out/' + r.id + '.png" alt="' + r.id + '"><figcaption>' +
      r.id + ' ' + (r.pass ? 'PASS' : 'FAIL') + '</figcaption></figure>';
  }).join('');
  await page.setContent(
    '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'body{margin:0;background:#1A1228;color:#F5F1E6;font:16px sans-serif}' +
    'h1{font-size:22px;margin:16px} .grid{display:flex;flex-wrap:wrap}' +
    'figure{margin:8px;width:420px} img{width:420px;height:auto;background:#120C1C}' +
    'figcaption{padding:4px 0}' +
    '</style></head><body><h1>All models</h1><div class="grid">' + cards + '</div></body></html>',
    { waitUntil: 'networkidle', timeout: 60000 }
  );
  await page.screenshot({ path: path.join(OUT, 'all-models.png'), fullPage: true });
  copyArt('all-models.png');

  await browser.close();
  server.close();

  var failed = rows.filter(function (r) { return !r.pass; }).length;
  console.log(failed ? ('FAIL ' + failed) : 'PASS all');
  process.exit(failed ? 1 : 0);
}

main().catch(function (err) {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});

#!/usr/bin/env python3
"""Headless check of the Black Ram (Demo) share build.

    python3 scripts/share/verify_share.py [URL] [--shots DIR]

URL defaults to a local server of this repo (free port) at /share/.
Visits every visible section (including restored More tabs), logs every network request,
fails on any request to a *.workers.dev host or to the real app outside /share/, and
(with --shots) writes 390 px wide, device-scale-3, lossless PNG screenshots of Today,
Finance, Delivered, and the More sheet.
Plain ASCII.
"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
args = [a for a in sys.argv[1:]]
shots = None
if '--shots' in args:
    i = args.index('--shots'); shots = args[i + 1]; del args[i:i + 2]
url = args[0] if args else None
srv = None
if not url:
    import socket
    so = socket.socket(); so.bind(('127.0.0.1', 0)); port = so.getsockname()[1]; so.close()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.0)
    url = 'http://127.0.0.1:%d/share/' % port
share_path = re.sub(r'^https?://[^/]+', '', url)

TABS = ['today', 'check', 'searches', 'gallery', 'stops', 'reports', 'kpis', 'targets', 'fin', 'rig',
        'crm', 'team', 'bills', 'loans', 'tax', 'ins', 'maint', 'dot', 'driver', 'actions', 'acct', 'pdfs', 'callsheet']
reqs, bad, errors = [], [], []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'], executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome') if os.path.exists(os.environ.get('CHROME', '/usr/bin/google-chrome')) else None)
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True,
                            service_workers='allow', timezone_id='America/Chicago')
        page = ctx.new_page()
        def on_req(r):
            u = r.url
            reqs.append(r.method + ' ' + u)
            host = re.sub(r'^https?://([^/]+).*$', r'\1', u)
            path = re.sub(r'^https?://[^/]+', '', u)
            if re.search(r'workers\.dev', host):
                bad.append('PRIVATE ' + u)
            elif u.startswith(url.split(share_path)[0]) and not path.startswith(share_path):
                bad.append('OUTSIDE SHARE ' + u)
        page.on('request', on_req)
        page.on('response', lambda r: errors.append('http %d %s' % (r.status, r.url)) if r.status >= 400 else None)
        ctx.on('request', on_req) if False else None
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)[:300]))
        page.on('console', lambda m: errors.append('console.' + m.type + ': ' + m.text[:300]) if m.type == 'error' else None)
        page.goto(url, wait_until='networkidle')
        time.sleep(1.5)
        # dismiss the first-visit About sheet if it is open
        for sel in ('#about-done', '#about-close'):
            try:
                if page.locator(sel).is_visible():
                    page.click(sel); break
            except Exception:
                pass
        def go(tab):
            page.evaluate("""t => {
              var b = document.getElementById('tab-' + t);
              if (t === 'team' || t === 'driver' || t === 'callsheet') { if (b) b.click(); return; }
              location.hash = '#' + t; if (b) b.click();
            }""", tab)
            page.wait_for_timeout(2500)
        for t in TABS:
            go(t)
            info = page.evaluate("""t => {
                var id = t === 'team' ? 'tm-view' : t === 'driver' ? 'd3-view' : t === 'callsheet' ? 'callsheet' : ('panel-' + t);
                var p = document.getElementById(id);
                return { visible: !!(p && !p.hidden), text: p ? (p.innerText || '').length : 0,
                  foot: !!(p && p.querySelector('.demo-foot')), pill: !!document.getElementById('demo-pill'), id: id }; }""", t)
            print('tab %-9s %s' % (t, json.dumps(info)))
        # try a few actions: they must not reach the network
        go('searches')
        for sel in ('#refresh-btn', '#search-refresh-btn', '#fresh-pull-go', '#fin-bv-refresh'):
            try:
                page.evaluate("s => { var e = document.querySelector(s); if (e) e.click(); }", sel)
            except Exception:
                pass
        page.wait_for_timeout(1500)
        blocked = page.evaluate('window.BR_DEMO && window.BR_DEMO.blocked')
        if shots:
            os.makedirs(shots, exist_ok=True)
            for t, name in (('today', 'share-today.png'), ('fin', 'share-finance.png'), ('gallery', 'share-delivered.png')):
                go(t)
                page.evaluate('window.scrollTo(0, 0)')
                page.wait_for_timeout(3000 if t == 'gallery' else 1500)
                page.screenshot(path=os.path.join(shots, name), full_page=True, type='png')
                print('screenshot', os.path.join(shots, name))
            # More sheet: restored tabs (CRM, Team, Bills, ...)
            page.evaluate("() => { var b = document.getElementById('tab-more'); if (b) b.click(); }")
            page.wait_for_timeout(800)
            page.screenshot(path=os.path.join(shots, 'share-more.png'), full_page=False, type='png')
            print('screenshot', os.path.join(shots, 'share-more.png'))
        b.close()
finally:
    if srv:
        srv.terminate()

hosts = {}
for r in reqs:
    h = re.sub(r'^\S+ (https?://[^/]+).*$', r'\1', r)
    hosts[h] = hosts.get(h, 0) + 1
print('requests: %d' % len(reqs))
for h, n in sorted(hosts.items(), key=lambda x: -x[1]):
    print('  %4d %s' % (n, h))
print('answered locally / refused by demo.js: %s' % json.dumps(blocked))
print('page errors: %d' % len(errors))
for e in errors[:30]:
    print('  ' + e)
print('PRIVATE/OUTSIDE requests: %d' % len(bad))
for x in bad:
    print('  ' + x)
sys.exit(1 if bad else 0)

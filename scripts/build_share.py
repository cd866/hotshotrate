#!/usr/bin/env python3
"""Build the Black Ram (Demo) share copy of the app into ./share/.

    python3 scripts/build_share.py            # build + leak check
    python3 scripts/build_share.py --check    # leak check only (existing share/)

Copies the main app (HTML, JS, CSS, fonts, icons, vendor, rig art, cargo photos) from
the repo root, then:
  * swaps every data file for SAMPLE or sanitized data (scripts/share/sample_data.py),
  * answers the private relay locally with sample financials (demo-fin.js) and blocks
    every other private call (scripts/share/demo.js),
  * stubs the private tab scripts (CRM, team, driver, insurance, loans, accounting,
    daily PDFs) and hides those sections,
  * swaps the real bill amounts, card digits and partner names baked into the JS/HTML,
  * writes its own manifest (Black Ram (Demo)) and service worker (cache prefix
    blackram-demo-, scope ./share/ only),
  * fails if any real figure or PII pattern is found in the output.
See scripts/SHARE_README.md. Only reads files inside this repo, plus (optionally, on the
box) the private financials file to widen the leak check; it never copies from it.
Plain ASCII.
"""
import json, os, re, shutil, sys
from datetime import datetime, timezone, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'scripts', 'share')
FINAL = os.path.join(ROOT, 'share')
TMP = os.path.join(ROOT, '.share-build')
OUT = FINAL   # build() writes into TMP, then swaps it in only after the leak check passes
sys.path.insert(0, SRC)
import sample_data as S  # noqa: E402

PRIVATE_FIN = '/workspace/bigtex/bluevine/financials.json'   # box only; leak-check input, never copied
PRIVATE_DATA = '/workspace/bigtex/dashboard/data.json'        # box only; leak-check input, never copied

STUB_JS = ['accounting.js', 'insurance.js', 'loans.js', 'crm.js', 'team.js', 'driver360.js', 'reports.js']
SKIP_JS = re.compile(r'^(_|sw\.js$)|\.bak')
COPY_DIRS = ['fonts', 'icons', 'vendor', 'gallery']
BRAND_SKIP = re.compile(r'^(face-|(ben|christy|cindy|cj|claudio|esther|felix|meshach|mike|vee)-360)')
HIDDEN_PANELS = ['crm', 'actions', 'pdfs', 'acct', 'ins', 'maint', 'dot', 'tax', 'bills', 'loans']

# real figures / identifiers baked into the main JS and HTML -> demo values
SUBS = [
    (r'434\.84', '418.00'), (r'1221\.6[12]', '1145.00'), (r'1,221\.6[12]', '1,145.00'),
    (r'1573\.04', '1489.00'), (r'1,573\.04', '1,489.00'),
    (r'driverMo: 3000', 'driverMo: 3250'), (r'goal: 3000', 'goal: 3250'), (r'\$3,000', '$3,250'),
    (r'\.\.\.(8008|5314|6646|4265|8412)', '...0000'), (r'ending in (8008|5314|6646|4265|8412)', 'ending in 0000'),
    (r'Ending in (8008|5314|6646|4265|8412)', 'Ending in 0000'),
    (r'\bMeshach\b', 'Driver'), (r'\bClaudio\b', 'Owner'), (r'\bBen\b', 'Partner'),
    (r'\s*Smokovich\b', ''), (r'\s*Riley\b', ''),
    (r'Private\. Unlocked with the app PIN\.', 'Sample numbers for demo, not actual financials.'),
    (r'Private: loaded with your PIN, not stored on the public site\.', 'Demo copy: answered on this phone, no PIN, no bank connection.'),
    (r'amex_8008', 'card_0000'), (r'AmEx', 'card'),
    (r'\bBluevine Bill Pay\b', 'Bank bill pay'), (r'\bBluevine\b', 'Bank'),
]

DEMO_ABOUT = ('<p class="demo-about"><b>Demo copy.</b> Sample numbers for demo, not actual financials. '
              'Lanes, rates, bank and bills here are illustrative. Cargo photos and the rig are real. '
              'Load pulls, bank refresh, booking and contact buttons are turned off.</p>')


def chicago_now():
    # America/Chicago without tzdata: CST/CDT by the US rule (2nd Sun Mar - 1st Sun Nov)
    now = datetime.now(timezone.utc)
    y = now.year
    def nth_sunday(month, n):
        d = datetime(y, month, 1, tzinfo=timezone.utc)
        d += timedelta(days=(6 - d.weekday()) % 7)
        return d + timedelta(days=7 * (n - 1))
    dst = nth_sunday(3, 2) + timedelta(hours=8) <= now < nth_sunday(11, 1) + timedelta(hours=7)
    return now.astimezone(timezone(timedelta(hours=-5 if dst else -6)))


def rd(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)


def wjson(p, obj):
    wr(p, json.dumps(obj, indent=1, ensure_ascii=True) + '\n')


def subs(text):
    for a, b in SUBS:
        text = re.sub(a, b, text)
    return text


def block_span(html, start_idx, tag):
    """Return (open_end, close_start, close_end) of the element whose open tag starts at start_idx."""
    open_end = html.index('>', start_idx) + 1
    depth = 1
    pos = open_end
    pat = re.compile(r'<(/?)' + tag + r'\b[^>]*>', re.I)
    while depth:
        m = pat.search(html, pos)
        if not m:
            raise SystemExit('build_share: unbalanced <%s> at %d' % (tag, start_idx))
        depth += -1 if m.group(1) else 1
        pos = m.end()
    return open_end, m.start(), m.end()


def empty_element(html, elem_id, tag, inner=''):
    m = re.search(r'<' + tag + r'\b[^>]*\bid="' + re.escape(elem_id) + r'"', html)
    if not m:
        return html
    oe, cs, _ = block_span(html, m.start(), tag)
    return html[:oe] + inner + html[cs:]


def scrub_caption(c):
    c = re.sub(r'\s+(in|at|near|from|to)\s+[A-Z][A-Za-z .\']+,\s*[A-Z]{2}\b', '', c or '')
    return c.strip()


def sanitize(obj, drop=re.compile(r'(phone|email|tel$|contact|address|vin|plate|policy|last4|card|account|owner_name|source|src$|note$|notes$|cost|price|amount|paid|invoice)', re.I)):
    if isinstance(obj, dict):
        return {k: sanitize(v, drop) for k, v in obj.items() if not drop.search(k)}
    if isinstance(obj, list):
        return [sanitize(v, drop) for v in obj]
    return obj


def nudge(obj, key=''):
    """Derived non-money numbers (miles, hours, per-mile, per-day) that happen to equal a real
    money figure are moved by a hair so the leak check stays exact."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, float) and re.search(r'(_mi|mi_est|hours|per_|_per|rpm|gallons)', k) and round(v, 2) in S.FORBIDDEN:
                obj[k] = round(v + 0.1, 2)
            else:
                nudge(v, k)
    elif isinstance(obj, list):
        for v in obj:
            nudge(v, key)


def build_data(anchor, stamp):
    d = os.path.join(OUT, 'data')
    mf = json.load(open(os.path.join(ROOT, 'data', 'feed.json')))
    mg = json.load(open(os.path.join(ROOT, 'data', 'gallery.json')))
    feed, gallery, fin, stats = S.build_all(mf, mg, anchor, stamp, scrub_caption)
    for o in (feed, gallery, fin):
        nudge(o)
    wjson(os.path.join(d, 'feed.json'), feed)
    wjson(os.path.join(d, 'gallery.json'), gallery)
    wr(os.path.join(OUT, 'demo-fin.js'), '/* Black Ram (Demo): SAMPLE financials answered locally instead of the private relay. '
       'Sample numbers for demo, not actual financials. Generated by scripts/build_share.py. */\n'
       'window.BR_DEMO_FIN = ' + json.dumps(fin, separators=(',', ':'), ensure_ascii=True) + ';\n')
    # public reference data, unchanged
    for name in ('diesel_prices.json', 'stops.json', 'mudflap_stops.json', 'pilot_fj.json', 'pull_status.json'):
        p = os.path.join(ROOT, 'data', name)
        if os.path.exists(p):
            shutil.copy2(p, os.path.join(d, name))
    # load board: market postings stay, broker contacts and links go
    ls = json.load(open(os.path.join(ROOT, 'data', 'load_searches.json')))
    for L in ls.get('loads') or []:
        for k in list(L.keys()):
            if re.search(r'(email|phone|contact|load_number|link|notes?$)', k, re.I):
                L[k] = '' if k != 'link' else '#'
    ls['demo'] = True
    wjson(os.path.join(d, 'load_searches.json'), ls)
    # maintenance: schedule and checklists only (no vendors, costs, VIN or notes)
    mt = json.load(open(os.path.join(ROOT, 'data', 'maintenance.json')))
    mt_out = sanitize(mt)
    mt_out['log'] = [{k: v for k, v in e.items() if k in ('id', 'date', 'unit', 'kind', 'job', 'odo')} for e in mt.get('log') or []]
    mt_out['need'] = []
    mt_out['schedule'] = []
    mt_out['checklists'] = {}
    if isinstance(mt_out.get('odometer'), dict):
        mt_out['odometer'] = {k: v for k, v in mt_out['odometer'].items() if k in ('unit', 'value', 'as_of')}
    wjson(os.path.join(d, 'maintenance.json'), mt_out)
    # private-only sections: empty shells so preloaded scripts do not error
    dr = json.load(open(os.path.join(ROOT, 'data', 'dot_ready.json')))
    wjson(os.path.join(d, 'dot_ready.json'), {'schema': dr.get('schema', 1), 'built_at': dr.get('built_at'), 'rig': dr.get('rig'),
                                             'carrier': 'Leased-on carrier', 'driver': 'Driver', 'groups': [], 'items': [],
                                             'cdl': {'verdict': '', 'lines': []}, 'sources': []})
    tx = json.load(open(os.path.join(ROOT, 'data', 'tax.json')))
    wjson(os.path.join(d, 'tax.json'), {'schema': tx.get('schema', 1), 'as_of': tx.get('as_of'), 'year': tx.get('year'),
                                       'entity': {'name': 'Demo'}, 'items': [], 'rules': [], 'docs': [], 'questions': [],
                                       'sources': {}, 'deduction_notes': {}, 'disclaimer': 'Demo'})
    wjson(os.path.join(d, 'actions.json'), {'schema': 1, 'as_of': anchor.isoformat(), 'owners': [], 'items': [], 'note': 'Demo'})
    wjson(os.path.join(d, 'crm.json'), {'schema': 1, 'as_of': anchor.isoformat(), 'home': None, 'note': 'Demo', 'entries': []})
    wjson(os.path.join(d, 'broker_vetting.json'), {'schema': 1, 'as_of': anchor.isoformat(), 'totni': {}, 'basis': [], 'brokers': []})
    return stats


def build_html(version):
    html = rd(os.path.join(ROOT, 'index.html'))
    html = re.sub(r'<title>[^<]*</title>', '<title>Black Ram (Demo)</title>', html, count=1)
    html = re.sub(r'(<meta name="description" content=")[^"]*', r'\1Black Ram Logistics demo app with sample numbers (not actual financials).', html, count=1)
    html = re.sub(r'(<meta name="apple-mobile-web-app-title" content=")[^"]*', r'\1Black Ram (Demo)', html)
    if 'apple-mobile-web-app-title' not in html:
        html = html.replace('<link rel="manifest"', '<meta name="apple-mobile-web-app-title" content="Black Ram (Demo)" />\n  <link rel="manifest"', 1)
    html = re.sub(r'href="manifest\.webmanifest[^"]*"', 'href="manifest.webmanifest?v=demo%s"' % version, html)
    head = re.search(r'<head[^>]*>', html)
    html = html[:head.end()] + '\n  <script src="demo.js?v=%s"></script>\n  <script src="demo-fin.js?v=%s"></script>' % (version, version) + html[head.end():]
    html = re.sub(r'(<link rel="stylesheet" href="desktop\.css[^"]*" />)', r'\1\n  <link rel="stylesheet" href="demo.css?v=%s" />' % version, html, count=1)
    for p in HIDDEN_PANELS:
        html = empty_element(html, 'panel-' + p, 'section')
    html = empty_element(html, 'callsheet', 'div', '<div class="sheet-inner"><div class="sheet-top"><button type="button" class="about-btn" id="callsheet-close">Close</button></div>'
                         '<h2 id="callsheet-title">Not in the demo</h2><div id="callsheet-vet"></div><div id="callsheet-dispatch"></div></div>')
    html = re.sub(r'(<h2 id="about-title"[^>]*>[^<]*</h2>)', r'\1\n        ' + DEMO_ABOUT, html, count=1)
    html = html.replace('<span class="footer-slp"> | DBA of Sand Lily Pad LLC</span>', '<span class="footer-slp"> | Demo copy</span>')
    return subs(html)


SW_TEMPLATE = r"""/* Black Ram (Demo) service worker. Generated by scripts/build_share.py.
   Own cache prefix (blackram-demo-) and scope (this folder only). It never deletes or reads
   the real app's caches: activate only removes older blackram-demo-* caches. */
var CACHE = 'blackram-demo-%(ver)s';
var ASSETS = %(assets)s;
self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all(ASSETS.map(function (u) { return cache.add(u).catch(function () {}); }));
  }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('blackram-demo-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function inScope(url) { return url.origin === self.location.origin && url.pathname.indexOf(new URL(self.registration.scope).pathname) === 0; }
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (!inScope(url)) return;
  var key = new Request(url.origin + url.pathname);
  event.respondWith(fetch(req, { cache: 'no-store' }).then(function (res) {
    if (res && res.ok) { var c = res.clone(); caches.open(CACHE).then(function (cache) { cache.put(key, c); }); }
    return res;
  }).catch(function () {
    return caches.match(key).then(function (hit) {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match(new Request(url.origin + new URL(self.registration.scope).pathname + 'index.html'));
      return new Response('', { status: 504 });
    });
  }));
});
self.addEventListener('message', function (event) {
  var d = event.data;
  if (d === 'skipWaiting' || (d && d.type === 'SKIP_WAITING')) self.skipWaiting();
});
"""


def build_manifest():
    m = json.load(open(os.path.join(ROOT, 'manifest.webmanifest')))
    m['name'] = 'Black Ram (Demo)'
    m['short_name'] = 'Black Ram (Demo)'
    m['description'] = 'Black Ram Logistics demo app. Sample numbers for demo, not actual financials.'
    m['id'] = './'
    m['start_url'] = './'
    m['scope'] = './'
    m['shortcuts'] = [s for s in m.get('shortcuts', []) if not re.search(r'#(dot|crm|ins|loans|tax|acct|bills|team|driver)', s.get('url', ''))]
    return m


def build():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    S.FORBIDDEN = real_figures()
    now = chicago_now()
    anchor = now.date()
    stamp = now.replace(microsecond=0).isoformat()
    vm = re.search(r"var CACHE = 'blackram-v(\d+)'", rd(os.path.join(ROOT, 'sw.js')))
    version = vm.group(1) if vm else '0'
    for name in sorted(os.listdir(ROOT)):
        p = os.path.join(ROOT, name)
        if not os.path.isfile(p):
            continue
        if name.endswith('.js') and not SKIP_JS.search(name):
            if name in STUB_JS:
                wr(os.path.join(OUT, name), '/* Black Ram (Demo): %s is a private section and is not part of the demo. */\n' % name)
            else:
                wr(os.path.join(OUT, name), subs(rd(p)))
        elif name in ('styles.css', 'desktop.css'):
            wr(os.path.join(OUT, name), subs(rd(p)))
        elif name == 'favicon.ico':
            shutil.copy2(p, os.path.join(OUT, name))
    for dname in COPY_DIRS:
        if os.path.isdir(os.path.join(ROOT, dname)):
            shutil.copytree(os.path.join(ROOT, dname), os.path.join(OUT, dname))
    os.makedirs(os.path.join(OUT, 'brand'))
    for name in os.listdir(os.path.join(ROOT, 'brand')):
        if not BRAND_SKIP.search(name):
            shutil.copy2(os.path.join(ROOT, 'brand', name), os.path.join(OUT, 'brand', name))
    shutil.copy2(os.path.join(SRC, 'demo.js'), os.path.join(OUT, 'demo.js'))
    shutil.copy2(os.path.join(SRC, 'demo.css'), os.path.join(OUT, 'demo.css'))
    wr(os.path.join(OUT, 'index.html'), build_html(version))
    man = build_manifest()
    wjson(os.path.join(OUT, 'manifest.webmanifest'), man)
    wjson(os.path.join(OUT, 'manifest.json'), man)
    stats = build_data(anchor, stamp)
    assets = ['./', './index.html', './demo.js', './demo-fin.js', './demo.css', './styles.css', './desktop.css', './app.js',
              './today.js', './data/feed.json', './data/gallery.json', './manifest.webmanifest']
    wr(os.path.join(OUT, 'sw.js'), SW_TEMPLATE % {'ver': version + '-' + anchor.strftime('%Y%m%d'), 'assets': json.dumps(assets)})
    wr(os.path.join(OUT, 'BUILD.txt'), 'Black Ram (Demo) share build\nBuilt %s from main v%s by scripts/build_share.py\n'
       'Sample numbers for demo, not actual financials. Do not edit files here; rebuild instead.\nSample seed %s\n'
       % (stamp, version, stats['seed']))
    return stats


# ------------------------------------------------------------------ leak check
def _money_forms(x):
    x = round(float(x), 2)
    if abs(x) < 10:
        return []
    s = '%.2f' % abs(x)
    whole, cents = s.split('.')
    if cents == '00':
        return []   # round dollars are too common to test blindly (checked by hand in the report)
    forms = {s, '{:,}'.format(int(whole)) + '.' + cents}
    if cents.endswith('0'):
        forms.add(whole + '.' + cents[0])
    return [f for f in forms if len(f.replace(',', '').replace('.', '')) >= 4]


def _walk_numbers(obj, out, keypath=''):
    if isinstance(obj, dict):
        for k, v in obj.items():
            _walk_numbers(v, out, keypath + '.' + str(k))
    elif isinstance(obj, list):
        for v in obj:
            _walk_numbers(v, out, keypath)
    elif isinstance(obj, (int, float)) and not isinstance(obj, bool):
        if re.search(r'(lat|lon|coord|path|_mi|miles|odo|weight|pct|hours|zoom|elev|az|pan|cam|ratio|coc_|days|per_)', keypath, re.I):
            return
        out.add(round(float(obj), 2))


def real_figures():
    nums = set()
    feed = json.load(open(os.path.join(ROOT, 'data', 'feed.json')))
    _walk_numbers({'months': feed.get('months'), 'fixed_costs': feed.get('fixed_costs')}, nums)
    for p in (PRIVATE_FIN, PRIVATE_DATA):
        if os.path.exists(p):
            try:
                _walk_numbers(json.load(open(p)), nums)
            except Exception:
                pass
    nums |= {3290.41, 1767.91, 652.50, 870.00, 4.85, 1573.04, 434.84, 1221.62, 14250.00, 11339.78, 10994.57}
    return nums


PII = [
    ('phone', re.compile(r'(?<![\d.])\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}(?!\d)')),
    ('email', re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(com|net|org|io|us|biz)\b')),
    ('vin', re.compile(r'\b[A-HJ-NPR-Z0-9]{8}[0-9X][A-HJ-NPR-Z0-9]{8}\b')),
    ('card', re.compile(r'(\.\.\.|ending in |x{2,})(8008|5314|6646|4265|8412)\b', re.I)),
    ('names', re.compile(r'\b(Meshach|Smokovich|Claudio)\b')),
    ('relay-pin', re.compile(r'blackram_app_pin')),
]


def leak_check():
    figs = real_figures()
    tokens = {}
    for x in figs:
        for f in _money_forms(x):
            tokens[f] = x
    pat = re.compile(r'(?<![\d.,])(' + '|'.join(sorted((re.escape(t) for t in tokens), key=len, reverse=True)) + r')(?![\d])') if tokens else None
    problems = []
    scanned = 0
    for dp, _, files in os.walk(OUT):
        for name in files:
            if not re.search(r'\.(js|json|html|css|txt|webmanifest)$', name):
                continue
            p = os.path.join(dp, name)
            text = rd(p)
            scanned += 1
            rel = os.path.relpath(p, OUT)
            # stops/diesel/vendor/cargo-3D/map geometry are public reference data with many decimals
            if pat and not re.match(r'(data/(stops|mudflap_stops|pilot_fj|diesel_prices)\.json|vendor/|rig360\.js|cargo3d\.js|maps\.js|wxicons\.js)', rel):
                for m in pat.finditer(text):
                    ctx = text[max(0, m.start() - 40):m.end() + 20].replace('\n', ' ')
                    problems.append('%s: real figure %s  ...%s...' % (rel, m.group(1), ctx))
            for label, rx in PII:
                if rel.startswith('vendor/'):
                    continue
                for m in rx.finditer(text):
                    if label == 'phone' and re.match(r'data/(stops|mudflap_stops|pilot_fj)\.json', rel):
                        continue   # public truck-stop phone numbers from the chains' locators
                    problems.append('%s: %s %r' % (rel, label, m.group(0)))
            if re.search(r'workers\.dev', text) and name not in ('demo.js',):
                # the URL constants stay in the copied scripts; demo.js answers them locally.
                pass
    return scanned, len(tokens), problems


def main():
    global OUT
    if '--check' in sys.argv:
        OUT = FINAL
    else:
        OUT = TMP
        if os.path.isdir(TMP):
            shutil.rmtree(TMP)
        stats = build()
        print('share build written to', TMP)
        print('sample seed', stats['seed'], '| balance', stats['balance'], '| owed', stats['owed'])
        for k in sorted(stats['months']):
            m = stats['months'][k]
            print('  %s  loads %2d  gross $%9.2f  $/mi %.2f  margin %.1f%%' % (k, m['loads'], m['gross'], m['rpm'], m['margin'] * 100))
    scanned, ntok, problems = leak_check()
    print('leak check: %d files, %d real-figure tokens, %d problems' % (scanned, ntok, len(problems)))
    for p in problems[:60]:
        print('  ' + p)
    if problems:
        if OUT == TMP:
            shutil.rmtree(TMP)
            print('share/ left unchanged')
        sys.exit(2)
    if OUT == TMP:
        if os.path.isdir(FINAL):
            shutil.rmtree(FINAL)
        os.rename(TMP, FINAL)
        print('share/ updated')


if __name__ == '__main__':
    main()

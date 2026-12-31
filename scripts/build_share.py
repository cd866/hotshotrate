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

STUB_JS = []  # all tab scripts ship; private payloads are sample data in demo-fin.js
SKIP_JS = re.compile(r'^(_|sw\.js$)|\.bak')
COPY_DIRS = ['fonts', 'icons', 'vendor', 'gallery']
BRAND_SKIP = re.compile(r'^(face-|(ben|christy|cindy|cj|claudio|esther|felix|meshach|mike|vee)-360)')
HIDDEN_PANELS = []  # every More tab is in the demo, filled with sample data

# real figures / identifiers baked into the main JS and HTML -> demo values
SUBS = [
    (r'434\.84', '418.00'), (r'1221\.6[12]', '1145.00'), (r'1,221\.6[12]', '1,145.00'),
    (r'1573\.04', '1489.00'), (r'1,573\.04', '1,489.00'),
    (r'driverMo: 3000', 'driverMo: 3250'), (r'goal: 3000', 'goal: 3250'), (r'\$3,000', '$3,250'),
    (r'\.{3}(8008|5314|6646|4265|8412)', '...0000'), (r'ending in (8008|5314|6646|4265|8412)', 'ending in 0000'),
    (r'Ending in (8008|5314|6646|4265|8412)', 'Ending in 0000'),
    (r"\['Claudio', 'Ben', 'Meshach'\]", "['Alex', 'Casey', 'Morgan']"),
    (r'Claudio Dias', 'Alex Rivera'), (r'Ben Smokovich', 'Casey Nguyen'), (r'Meshach Riley', 'Morgan Blake'),
    (r'Felix Onyango', 'Sam Okoye'), (r'Mike Piazza', 'Chris Lang'), (r'Cindy Escobar', 'Nina Brooks'),
    (r'Taylor Berkey', 'Jordan Hale'), (r'taylor berkey', 'jordan hale'),
    (r'Ms\. Vee', 'Dana West'), (r'Christy', 'Quinn Ellis'), (r'\bEsther\b', 'Priya Shah'),
    (r"name: 'CJ', full: 'CJ'", "name: 'Taylor', full: 'Taylor Quinn'"),
    (r"name: 'Cindy', full: 'Nina Brooks'", "name: 'Nina', full: 'Nina Brooks'"),
    (r'\bMeshach\b', 'Morgan'), (r'\bClaudio\b', 'Alex'), (r'\bFelix\b', 'Sam'),
    (r'Totni Enterprise LLC', 'Summit Haul LLC'), (r'Totni Enterprise', 'Summit Haul LLC'),
    (r'\bTotni\b', 'Summit'), (r'MC 1122113', 'MC 999001'), (r'\b1122113\b', '999001'),
    (r'DOT 3448727', 'DOT 8880001'), (r'\b3448727\b', '8880001'),
    (r'United Financial Casualty Company \(Progressive\)', 'Northfield Commercial'),
    (r'United Financial Casualty \(Progressive\)', 'Northfield Commercial'),
    (r'United Financial Casualty', 'Northfield Commercial'),
    (r'Progressive County Mutual', 'Northfield Commercial'), (r'\bProgressive\b', 'Northfield'),
    (r'Marquee Insurance Group LLC', 'Harbor Agency'), (r'Marquee Insurance Group', 'Harbor Agency'),
    (r'TAP Insurance Agency', 'Harbor Agency'), (r'TAP Insurance', 'Harbor Agency'),
    (r'Chase Auto \(JPMorgan Chase\)', 'First National Auto'), (r'Chase Auto', 'First National Auto'),
    (r'\bSynchrony\b', 'Summit Finance'), (r'Mark Dodge', 'Lakeside Dodge'),
    (r'MARK DODGE', 'LAKESIDE DODGE'), (r'TrailerGard', 'TrailerCare', re.I),
    (r'\bMarquee\b', 'Harbor', re.I), (r'\bSynchrony\b', 'Summit Finance', re.I),
    (r'Mark Dodge', 'Lakeside Dodge', re.I), (r'\bTotni\b', 'Summit', re.I),
    (r'Truck note \(Chase\)', 'Truck note (First National)'),
    (r'Trailer note \(Synchrony\)', 'Trailer note (Summit Finance)'),
    (r'Insurance \(Progressive\)', 'Insurance (Northfield)'),
    (r'the Chase contract', 'the First National contract'),
    (r'Private\. Unlocked with the app PIN\.', 'Sample numbers for demo, not actual financials.'),
    (r'Private: loaded with your PIN, not stored on the public site\.', 'Demo copy: answered on this phone, no PIN, no bank connection.'),
    (r'amex_8008', 'card_0000'), (r'AmEx', 'card'),
    (r'\bBluevine Bill Pay\b', 'Bank bill pay'), (r'\bBluevine\b', 'Bank'),
    (r'Sand Lily Pad LLC', 'Black Ram (Demo)'), (r'Sand Lily Pad', 'Black Ram (Demo)'),
]

DEMO_ABOUT = ('<p class="demo-about"><b>Demo copy.</b> Sample numbers for demo, not actual financials. '
              'Lanes, rates, bank and bills here are illustrative. Cargo photos and the rig are real. '
              'Load pulls, bank refresh, booking and contact buttons are turned off.</p>')



AVATARS = [
    ('claudio', 'AR', 'Alex Rivera'), ('ben', 'CN', 'Casey Nguyen'), ('meshach', 'MB', 'Morgan Blake'),
    ('felix', 'SO', 'Sam Okoye'), ('vee', 'DW', 'Dana West'), ('esther', 'PS', 'Priya Shah'),
    ('mike', 'CL', 'Chris Lang'), ('cj', 'TQ', 'Taylor Quinn'), ('christy', 'QE', 'Quinn Ellis'),
    ('cindy', 'NB', 'Nina Brooks'),
]


def write_demo_avatars(brand_dir):
    """Simple branded initials cards so Team / Driver 360 never ship real portraits."""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return
    os.makedirs(brand_dir, exist_ok=True)
    def face(initials, size):
        im = Image.new('RGB', (size, size), '#1a1528')
        d = ImageDraw.Draw(im)
        d.ellipse((6, 6, size - 7, size - 7), outline='#D4A62A', width=max(3, size // 32))
        try:
            font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', size=size // 3)
        except Exception:
            font = ImageFont.load_default()
        bbox = d.textbbox((0, 0), initials, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        d.text(((size - tw) / 2, (size - th) / 2 - bbox[1] * 0.2), initials, fill='#F2C94C', font=font)
        return im
    def portrait(initials, label):
        im = Image.new('RGB', (768, 1024), '#14111f')
        d = ImageDraw.Draw(im)
        d.rectangle((0, 0, 767, 1023), outline='#D4A62A', width=8)
        d.ellipse((184, 220, 584, 620), outline='#D4A62A', width=6, fill='#1a1528')
        try:
            font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', size=140)
            sm = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', size=36)
        except Exception:
            font = sm = ImageFont.load_default()
        bbox = d.textbbox((0, 0), initials, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        d.text(((768 - tw) / 2, 330), initials, fill='#F2C94C', font=font)
        lb = d.textbbox((0, 0), label, font=sm)
        d.text(((768 - (lb[2] - lb[0])) / 2, 680), label, fill='#E9C46A', font=sm)
        d.text(((768 - d.textbbox((0, 0), 'DEMO', font=sm)[2]) / 2, 740), 'DEMO', fill='#8a8499', font=sm)
        return im
    for key, initials, label in AVATARS:
        portrait(initials, label).save(os.path.join(brand_dir, key + '-360.png'), 'PNG')
        face(initials, 256).save(os.path.join(brand_dir, 'face-' + key + '.png'), 'PNG')
        if key == 'meshach':
            f = face(initials, 120)
            try:
                f.save(os.path.join(brand_dir, 'face-meshach-120.webp'), 'WEBP', quality=90)
            except Exception:
                f.save(os.path.join(brand_dir, 'face-meshach-120.webp'), 'PNG')


def patch_people_js(out):
    """Finish first-name swaps the generic SUBS leave behind (bare Ben, Vee, Mike)."""
    fixes = [
        ("name: 'Ben', full: 'Casey Nguyen'", "name: 'Casey', full: 'Casey Nguyen'"),
        ("name: 'Vee', full: 'Dana West'", "name: 'Dana', full: 'Dana West'"),
        ("name: 'Mike', full: 'Chris Lang'", "name: 'Chris', full: 'Chris Lang'"),
        ("name: 'Quinn Ellis', full: 'Quinn Ellis'", "name: 'Quinn', full: 'Quinn Ellis'"),
        ("name: 'Priya Shah', full: 'Priya Shah'", "name: 'Priya', full: 'Priya Shah'"),
        ("name: 'Taylor', full: 'Jordan Hale'", "name: 'Jordan', full: 'Jordan Hale'"),
        ("FULLS = { Alex: 'Alex Rivera', Partner: 'Casey Nguyen', Morgan: 'Morgan Blake' }",
         "FULLS = { Alex: 'Alex Rivera', Casey: 'Casey Nguyen', Morgan: 'Morgan Blake' }"),
    ]
    for name in ('team.js', 'driver360.js', 'accounting.js', 'scoreboard.js', 'billwf.js', 'actions.js', 'today.js', 'crm.js', 'callsheet.js', 'insurance.js', 'loans.js', 'tax.js'):
        path = os.path.join(out, name)
        if not os.path.exists(path):
            continue
        t = rd(path)
        for a, b in fixes:
            t = t.replace(a, b)
        # leftover bare first names in these files only
        t = re.sub(r'\bBen\b', 'Casey', t)
        t = re.sub(r'\bMike\b', 'Chris', t)
        t = re.sub(r'\bVee\b', 'Dana', t)
        wr(path, t)


def write_demo_reports(anchor, fin, extras):
    """One-page sample daily report (JPEG preview + tiny PDF) answered locally by demo.js."""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return
    import base64, io
    w, h = 765, 990
    im = Image.new('RGB', (w, h), '#0f0d17')
    d = ImageDraw.Draw(im)
    try:
        title = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 28)
        body = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
    except Exception:
        title = body = ImageFont.load_default()
    d.rectangle((0, 0, w - 1, h - 1), outline='#D4A62A', width=3)
    d.text((36, 36), 'BLACK RAM (DEMO)', fill='#F2C94C', font=title)
    d.text((36, 76), 'Sample daily report  ' + anchor.isoformat(), fill='#E9C46A', font=body)
    d.text((36, 110), 'Sample numbers for demo, not actual financials.', fill='#b9b3cc', font=body)
    coc = ((fin.get('accounting') or {}).get('coc') or {}).get('since_start') or {}
    acct = fin.get('account') or {}
    lines = [
        'Bank (sample)  $' + format(acct.get('available') or 0, ',.2f'),
        'Cash-on-cash after driver pay  ' + ('%.1f' % (100 * (coc.get('coc_after') or 0))) + '%',
        'Invested (sample)  $140,000',
        'Partners  Alex Rivera, Casey Nguyen, Morgan Blake',
        'Lease-on carrier  Summit Haul LLC (sample)',
        '',
        'This page is generated for the demo. It is not a real daily report',
        'and it does not use the private ledger.',
    ]
    y = 170
    for line in lines:
        d.text((36, y), line, fill='#F5F1E6', font=body)
        y += 28
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=90)
    b64 = base64.b64encode(buf.getvalue()).decode('ascii')
    # Minimal one-page PDF with the same disclaimer (no real figures beyond the sample ones already in demo-fin).
    pdf = _tiny_pdf('Black Ram (Demo) sample daily report\\nSample numbers for demo, not actual financials.\\n' + anchor.isoformat())
    reports = {'reports': [
        {'id': 'demo-' + anchor.isoformat(), 'date': anchor.isoformat(), 'label': 'Daily report',
         'pages': 1, 'pdf_bytes': len(pdf), 'today': 'Sample numbers for demo, not actual financials.'},
    ]}
    pages = {'pages': ['data:image/jpeg;base64,' + b64]}
    wr(os.path.join(OUT, 'demo-fin.js'), rd(os.path.join(OUT, 'demo-fin.js')) +
       'window.BR_DEMO_REPORTS = ' + json.dumps({'index': reports, 'pages': pages, 'pdf64': base64.b64encode(pdf).decode('ascii')}, separators=(',', ':')) + ';\n')


def _tiny_pdf(text):
    # Hand-rolled one-page PDF. 7-bit ASCII only.
    nl = chr(10)
    safe = text.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
    lines = safe.split(nl)
    parts = ['BT /F1 14 Tf 50 750 Td']
    for i, line in enumerate(lines):
        parts.append('(' + line + ') Tj')
        if i != len(lines) - 1:
            parts.append('T*')
    parts.append('ET')
    stream = nl.join(parts).encode('ascii', 'replace')
    chunks = [
        '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
        '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
        '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
        '4 0 obj << /Length %d >> stream' % len(stream),
    ]
    head = (nl.join(chunks) + nl).encode('ascii')
    mid = stream + (nl + 'endstream endobj' + nl).encode('ascii')
    tail = ('5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj' + nl).encode('ascii')
    parts_b = [
        ('%PDF-1.4' + nl).encode('ascii'),
        (nl.join(chunks) + nl).encode('ascii')[:0]  # placeholder
    ]
    objs = [
        ('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj' + nl).encode('ascii'),
        ('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj' + nl).encode('ascii'),
        ('3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj' + nl).encode('ascii'),
        ('4 0 obj << /Length %d >> stream' % len(stream) + nl).encode('ascii') + stream + (nl + 'endstream endobj' + nl).encode('ascii'),
        ('5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj' + nl).encode('ascii'),
    ]
    out = ('%PDF-1.4' + nl).encode('ascii')
    offsets = [0]
    for o in objs:
        offsets.append(len(out))
        out += o
    xref = len(out)
    out += ('xref' + nl + '0 %d' % (len(objs) + 1) + nl + '0000000000 65535 f ' + nl).encode('ascii')
    for off in offsets[1:]:
        out += ('%010d 00000 n ' % off + nl).encode('ascii')
    out += ('trailer << /Size %d /Root 1 0 R >>' % (len(objs) + 1) + nl + 'startxref' + nl + str(xref) + nl + '%%EOF' + nl).encode('ascii')
    return out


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
    for item in SUBS:
        a, b = item[0], item[1]
        flags = item[2] if len(item) > 2 else 0
        text = re.sub(a, b, text, flags=flags)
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
    feed, gallery, fin, extras, stats = S.build_all(mf, mg, anchor, stamp, scrub_caption)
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
    # maintenance: sample schedule (not overdue), generic checklists, no vendors/VINs
    mt = json.load(open(os.path.join(ROOT, 'data', 'maintenance.json')))
    odo = 8200
    mt_out = {'schema': mt.get('schema', 1), 'built_at': stamp, 'demo': True,
              'units': [{'id': 'truck', 'name': 'Ram 3500', 'full': '2026 Ram 3500 Mega Cab DRW (demo)', 'in_service': (anchor.replace(day=1) if False else __import__('datetime').date(anchor.year, max(1, anchor.month-3), 1)).isoformat() if False else None}, ],
              'odometer': {'unit': 'truck', 'value': odo, 'as_of': anchor.isoformat()},
              'ledger_miles': {},
              'log': [{'id': 'oil-sample', 'date': (anchor.fromordinal(anchor.toordinal()-40)).isoformat(), 'unit': 'truck', 'kind': 'service', 'job': 'Oil and filter (sample)', 'odo': odo - 2800}],
              'schedule': [
                  {'id': 't-oil', 'unit': 'truck', 'group': 'Engine', 'item': 'Engine oil + filter', 'int_mi': 5000, 'int_mo': 6, 'last_odo': odo - 2800, 'last_date': (anchor.fromordinal(anchor.toordinal()-40)).isoformat(), 'soon_mi': 750, 'soon_d': 21},
                  {'id': 't-defl', 'unit': 'truck', 'group': 'Fluids', 'item': 'DEF level check', 'int_mi': 2500, 'int_mo': 2, 'last_odo': odo - 400, 'last_date': (anchor.fromordinal(anchor.toordinal()-7)).isoformat(), 'soon_mi': 400, 'soon_d': 14},
                  {'id': 'tr-tire', 'unit': 'trailer', 'group': 'Tires', 'item': 'Tire pressure and condition', 'int_mi': 0, 'int_mo': 1, 'last_odo': None, 'last_date': (anchor.fromordinal(anchor.toordinal()-12)).isoformat(), 'soon_mi': 0, 'soon_d': 7},
              ],
              'checklists': mt.get('checklists') or {},
              'warranty': {'ram': [
                  ['Basic limited', '3 years or 36,000 mi', 'Sample coverage for the demo.'],
                  ['Diesel engine', '5 years or 100,000 mi', 'Sample coverage for the demo.'],
                  ['Powertrain', '5 years or 60,000 mi', 'Sample coverage for the demo.'],
              ], 'rules': ['Keep every sample receipt. This is not a real warranty file.']},
              'need': [], 'sop': {}, 'sources': {
                  'oil': 'Sample interval: oil and filter every 5,000 mi or 6 months.',
                  'tires': 'Sample interval: check trailer tires monthly.'
              },
              'manuals': {'docs': [], 'ratings': [], 'fit': {'title': 'Sample fit guide', 'rows': [], 'note': 'Sample numbers for demo, not actual financials.'},
                           'insights': [['Sample note', 'This demo does not ship the real manuals.', 'Demo']]}}
    # keep the demo units only (no real in-service notes, odometer baselines, or dealer lines)
    mt_out['units'] = [
        {'id': 'truck', 'name': 'Ram 3500', 'full': '2026 Ram 3500 Mega Cab DRW (demo)', 'in_service': '2026-09-01', 'start_odo': 100},
        {'id': 'trailer', 'name': 'Trailer', 'full': '40 ft gooseneck trailer (demo)', 'in_service': '2026-09-15', 'start_odo': 0},
    ]
    # drop any personal names that slipped into generic checklists
    def _scrub_obj(o):
        if isinstance(o, dict):
            return {k: _scrub_obj(v) for k, v in o.items()}
        if isinstance(o, list):
            return [_scrub_obj(v) for v in o]
        if isinstance(o, str):
            return subs(o)
        return o
    mt_out['checklists'] = _scrub_obj(mt.get('checklists') or {})
    wjson(os.path.join(d, 'maintenance.json'), mt_out)
    wjson(os.path.join(d, 'dot_ready.json'), extras['dot_ready'])
    wjson(os.path.join(d, 'tax.json'), extras['tax'])
    wjson(os.path.join(d, 'actions.json'), extras['actions'])
    wjson(os.path.join(d, 'crm.json'), extras['crm'])
    wjson(os.path.join(d, 'broker_vetting.json'), extras['broker_vetting'])
    write_demo_reports(anchor, fin, extras)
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
    m['shortcuts'] = m.get('shortcuts', [])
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
    write_demo_avatars(os.path.join(OUT, 'brand'))
    patch_people_js(OUT)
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
        # one more pass so JSON extras and lowercase search keywords pick up the name swaps
    for dp, _, files in os.walk(OUT):
        for name in files:
            if not re.search(r'\.(js|json|html|css|txt|webmanifest)$', name):
                continue
            rel = os.path.relpath(os.path.join(dp, name), OUT)
            if re.match(r'data/(stops|mudflap_stops|pilot_fj|diesel_prices)\.json', rel) or rel.startswith('fonts/'):
                continue
            path = os.path.join(dp, name)
            wr(path, subs(rd(path)))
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
    nums |= extra_scrub_amounts()
    return nums


def extra_scrub_amounts():
    """Private amounts that are not in the public feed.

    Loaded from SHARE_SCRUB_AMOUNTS (comma-separated) and/or an untracked
    local file. Never commit the amounts themselves.
    """
    nums = set()

    def eat_text(text):
        for part in re.split(r'[,;\s]+', str(text or '')):
            part = part.strip().replace('$', '').replace(',', '')
            if not part:
                continue
            try:
                nums.add(round(float(part), 2))
            except ValueError:
                pass

    eat_text(os.environ.get('SHARE_SCRUB_AMOUNTS', ''))
    paths = []
    env_file = (os.environ.get('SHARE_SCRUB_FILE') or '').strip()
    if env_file:
        paths.append(env_file)
    paths.extend([
        os.path.join(ROOT, 'scripts', 'share', 'scrub-amounts.local.json'),
        os.path.join(ROOT, '.share-scrub-amounts.json'),
        os.path.join(ROOT, '.share-scrub-amounts.txt'),
    ])
    for path in paths:
        if not path or not os.path.exists(path):
            continue
        try:
            raw = open(path, encoding='utf-8').read()
        except Exception:
            continue
        try:
            data = json.loads(raw)
        except Exception:
            eat_text(raw)
            continue
        if isinstance(data, dict):
            data = data.get('amounts') or data.get('figures') or list(data.values())
        if isinstance(data, list):
            for item in data:
                try:
                    nums.add(round(float(item), 2))
                except (TypeError, ValueError):
                    eat_text(item)
        else:
            eat_text(data)
    return nums


def private_name_patterns():
    """Real partner, driver, broker, shipper, insurer, lender and contact strings from the private files."""
    # Curated real people and firms only. Auto-tokenizing every Capitalized word in a
    # company name (Herc Rentals, Freight Match, ...) produced hundreds of false hits.
    names = {
        'Meshach', 'Smokovich', 'Riley', 'Claudio', 'Dias', 'Felix', 'Onyango', 'Piazza', 'Escobar',
        'Cindy', 'Christy', 'Esther', 'Ben', 'Mike', 'Vee', 'Berkey',
        'Bluevine', 'Progressive', 'Synchrony', 'Marquee', 'Totni', 'TrailerGard',
    }
    emails, phones = set(), set()
    def eat(obj):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if isinstance(v, str):
                    if '@' in v:
                        for em in re.findall(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', v):
                            emails.add(em.lower())
                    m = re.search(r'(?<![\d.])\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}', v)
                    if m:
                        phones.add(m.group(0))
                else:
                    eat(v)
        elif isinstance(obj, list):
            for v in obj:
                eat(v)
    for path in (PRIVATE_FIN, PRIVATE_DATA):
        if os.path.exists(path):
            try:
                eat(json.load(open(path)))
            except Exception:
                pass
    patt = [
        ('phone', re.compile(r'(?<![\d.])\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}(?!\d)')),
        ('email', re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(com|net|org|io|us|biz)\b')),
        ('vin', re.compile(r'\b[A-HJ-NPR-Z0-9]{8}[0-9X][A-HJ-NPR-Z0-9]{8}\b')),
        ('card', re.compile(r'(\.{3}|ending in )(8008|5314|6646|4265|8412)\b', re.I)),
        ('firm', re.compile(r'Mark Dodge|Chase Auto|Synchrony|TrailerGard', re.I)),
        ('names', re.compile(r'\b(' + '|'.join(sorted(re.escape(n) for n in names if len(n) >= 3)) + r')\b')),
        ('relay-pin', re.compile(r'blackram_app_pin')),
    ]
    return patt, emails, phones


PII = None  # filled at leak-check time from private_name_patterns()


def leak_check():
    figs = real_figures()
    pii, _emails, _phones = private_name_patterns()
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
            for label, rx in pii:
                if rel.startswith('vendor/'):
                    continue
                for m in rx.finditer(text):
                    val = m.group(0)
                    if label == 'phone' and (re.match(r'data/(stops|mudflap_stops|pilot_fj)\.json', rel) or re.search(r'555-01\d{2}', val) or re.search(r'\(?555\)?[-. ]01', val)):
                        continue
                    if label == 'email' and (val.lower().endswith('@example.com') or re.match(r'data/(stops|mudflap_stops|pilot_fj|diesel_prices|load_searches)\.json', rel)):
                        continue
                    if label in ('names', 'firm') and re.match(r'data/(stops|mudflap_stops|pilot_fj|diesel_prices)\.json', rel):
                        continue
                    if label == 'names' and val == 'Berkey' and 'penske-taylor-berkey' in text[max(0, m.start() - 20):m.end() + 4]:
                        continue
                    problems.append('%s: %s %r' % (rel, label, val))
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

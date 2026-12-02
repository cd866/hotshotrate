#!/usr/bin/env python3
"""Illustrative SAMPLE data for the Black Ram share/demo build.

Everything here is generated from a fixed seed. Nothing is read from the real
ledger, bank, loans, insurance or financials. Dates are laid out relative to the
build day so the demo always looks current; the dollar figures for a given
calendar layout come from the seed, so rebuilding on the same day gives the
same numbers.

Profile (tuned in pick_seed): about $2.60-3.00 per loaded mile, monthly gross
about $14-18K in the last full months, net margin after fee, fuel, costs and
monthly bills about 35-45%, trending up.

Used by scripts/build_share.py. Plain ASCII.
"""
import math, random
from datetime import date, datetime, timedelta

BASE_SEED = 272
FEE_PCT = 13

# Sample fixed bills (illustrative; NOT the real notes or premium).
BILLS = [
    {'id': 'truck', 'payee': 'Truck note (sample)', 'amount': 1489.00, 'day': 24},
    {'id': 'trailer', 'payee': 'Trailer note (sample)', 'amount': 418.00, 'day': 19},
    {'id': 'ins', 'payee': 'Commercial auto insurance (sample)', 'amount': 1145.00, 'day': 28},
]
BILLS_MONTHLY = round(sum(b['amount'] for b in BILLS), 2)
LOADBOARD_MO = 45.00
DRIVER_MO = 3250.00   # sample driver pay target (not the real figure)
BOOK_AHEAD_DAYS = 6   # booked loads shown past the build day

CITIES = [
    ('Jacksonville, FL', 30.33, -81.66), ('Orlando, FL', 28.54, -81.38), ('Tampa, FL', 27.95, -82.46),
    ('Miami, FL', 25.76, -80.19), ('Tallahassee, FL', 30.44, -84.28), ('Pensacola, FL', 30.42, -87.22),
    ('Ocala, FL', 29.19, -82.14), ('Savannah, GA', 32.08, -81.09), ('Atlanta, GA', 33.75, -84.39),
    ('Macon, GA', 32.84, -83.63), ('Albany, GA', 31.58, -84.16), ('Charlotte, NC', 35.23, -80.84),
    ('Raleigh, NC', 35.78, -78.64), ('Columbia, SC', 34.00, -81.03), ('Charleston, SC', 32.78, -79.93),
    ('Greenville, SC', 34.85, -82.40), ('Birmingham, AL', 33.52, -86.80), ('Montgomery, AL', 32.38, -86.30),
    ('Mobile, AL', 30.69, -88.04), ('Huntsville, AL', 34.73, -86.59), ('Nashville, TN', 36.16, -86.78),
    ('Memphis, TN', 35.15, -90.05), ('Knoxville, TN', 35.96, -83.92), ('Chattanooga, TN', 35.05, -85.31),
    ('Jackson, MS', 32.30, -90.18), ('New Orleans, LA', 29.95, -90.07), ('Baton Rouge, LA', 30.45, -91.15),
    ('Shreveport, LA', 32.53, -93.75), ('Houston, TX', 29.76, -95.37), ('Dallas, TX', 32.78, -96.80),
    ('San Antonio, TX', 29.42, -98.49), ('Little Rock, AR', 34.75, -92.29), ('Louisville, KY', 38.25, -85.76),
    ('Richmond, VA', 37.54, -77.44), ('Indianapolis, IN', 39.77, -86.16), ('Oklahoma City, OK', 35.47, -97.52),
]
BROKERS = ['Palmetto Freight (sample)', 'Gulfline Logistics (sample)', 'Ironwood Brokerage (sample)',
           'Bluewater Logistics (sample)', 'Magnolia Freight (sample)', 'Cypress Load Co. (sample)',
           'Red Clay Transport (sample)', 'Harbor Point Logistics (sample)']
CARGO = ['Steel beams', 'Skid steer', 'Mini excavator', 'Pallets of roofing', 'Generator', 'Pipe bundles',
         'Scissor lift', 'Office container', 'Lumber bundles', 'HVAC units (crated)', 'Telehandler',
         'Machine parts', 'Rebar bundles', 'Tractor attachment', 'Boom lift', 'Wood crane mats']
FUEL_STOPS = ["Love's Travel Stop", 'Pilot Travel Center', 'TA Travel Center', 'Flying J', 'Petro Stopping Center', "Buc-ee's"]
MPG = 8.0
LOADED_COST = 1.14   # same default per-mile model the app uses for net EST
DEADHEAD_COST = 0.30


FORBIDDEN = set()   # real figures (filled by build_share.py) the sample must never equal


def r2(x):
    return round(x + 0.0, 2)


def avoid(x, step=0.03):
    x = r2(x)
    while x in FORBIDDEN or r2(x * (100 - FEE_PCT) / 100.0) in FORBIDDEN and step >= 5:
        x = r2(x + step)
    return x


def miles(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (a[1], a[2], b[1], b[2]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 3958.8 * 2 * math.asin(math.sqrt(h)) * 1.19


def path(a, b, rnd, n=10):
    pts = []
    bend = rnd.uniform(-0.6, 0.6)
    for i in range(n + 1):
        t = i / n
        lat = a[1] + (b[1] - a[1]) * t + bend * math.sin(math.pi * t) * 0.6
        lon = a[2] + (b[2] - a[2]) * t - bend * math.sin(math.pi * t) * 0.4
        pts.append([round(lat, 4), round(lon, 4)])
    pts[0] = [a[1], a[2]]
    pts[-1] = [b[1], b[2]]
    return pts


def month_start(d, back):
    y, m = d.year, d.month - back
    while m <= 0:
        m += 12
        y -= 1
    return date(y, m, 1)


def iso(d):
    return d.isoformat()


def build_loads(anchor, seed):
    """Chain of loads from the first day of (anchor month - 3) up to the anchor day."""
    rnd = random.Random(seed)
    start = month_start(anchor, 3)
    m1 = month_start(anchor, 2)
    m2 = month_start(anchor, 1)
    m3 = month_start(anchor, 0)
    loads = []
    cur = start + timedelta(days=rnd.randint(1, 3))
    here = ('Jacksonville, FL', 30.33, -81.66)
    n = 0
    while True:
        # ramp: fewer gaps and better rates later (healthy upward trend)
        if cur < m1:
            phase, gap, rate_lo, rate_hi = 0, (1, 3), 2.55, 2.80
        elif cur < m2:
            phase, gap, rate_lo, rate_hi = 1, (1, 2), 2.62, 2.92
        elif cur < m3:
            phase, gap, rate_lo, rate_hi = 2, (0, 2), 2.70, 3.02
        else:
            phase, gap, rate_lo, rate_hi = 3, (0, 2), 2.72, 3.04
        # pickup near where we are, drop 420-1000 mi away
        near = sorted(CITIES, key=lambda c: miles(here, c))
        pu = near[rnd.randint(0, 3)]
        far = [c for c in CITIES if 420 <= miles(pu, c) <= 1000]
        dr = rnd.choice(far)
        dh = miles(here, pu) if pu[0] != here[0] else rnd.uniform(8, 25)
        mi = miles(pu, dr)
        rate = rnd.uniform(rate_lo, rate_hi)
        gross = avoid(int(round(mi * rate / 25.0)) * 25, 25)
        days = 1 if mi < 520 else 2
        pu_d = cur
        del_d = pu_d + timedelta(days=days - 1 if mi < 520 else 1)
        if pu_d > anchor + timedelta(days=BOOK_AHEAD_DAYS):
            break
        n += 1
        loads.append({
            'n': n, 'phase': phase, 'pu': pu, 'dr': dr, 'from': here, 'dh': dh, 'mi': mi, 'gross': float(gross),
            'pickup_date': pu_d, 'delivery_date': del_d, 'days': days,
            'broker': rnd.choice(BROKERS), 'desc': rnd.choice(CARGO), 'weight_lb': rnd.randrange(3500, 14500, 100),
            'path_dh': path(here, pu, rnd, 4), 'path_ld': path(pu, dr, rnd, 12),
        })
        here = dr
        cur = del_d + timedelta(days=1 + rnd.randint(*gap))
    return loads


def build_expenses(loads, anchor, seed):
    rnd = random.Random(seed + 1)
    exps = []
    odo_since_oil = 0
    for L in loads:
        if L['pickup_date'] > anchor:
            continue
        total = L['mi'] + L['dh']
        gal = total / MPG
        price = rnd.uniform(3.62, 3.98)
        stops = 2 if total < 650 else 3
        L['fuel'] = []
        L['def'] = []
        L['other'] = []
        for i in range(stops):
            d = L['pickup_date'] + timedelta(days=min(i * L['days'] // stops, L['days'] - 1))
            city = (L['pu'] if i == 0 else L['dr'] if i == stops - 1 else L['pu'])[0]
            g = gal / stops * rnd.uniform(0.9, 1.1)
            amt = avoid(g * price)
            e = {'date': iso(d), 'vendor': rnd.choice(FUEL_STOPS) + ' ' + city.replace(',', ''), 'amount': amt,
                 'category': 'fuel', 'gallons': r2(g)}
            exps.append(e)
            L['fuel'].append({'d': e['date'], 'v': e['vendor'], 'a': amt, 'by': 'card', 'how': 'in', 'c': 'fuel'})
        if L['n'] % 3 == 0:
            amt = avoid(rnd.uniform(24, 34))
            e = {'date': iso(L['pickup_date']), 'vendor': 'BlueDEF ' + L['pu'][0].replace(',', ''), 'amount': amt, 'category': 'def'}
            exps.append(e)
            L['def'].append({'d': e['date'], 'v': e['vendor'], 'a': amt, 'by': 'card', 'how': 'in', 'c': 'def'})
        if rnd.random() < 0.35:
            amt = avoid(rnd.choice([12.5, 15.0, 16.75, 18.0, 21.5]))
            e = {'date': iso(L['delivery_date']), 'vendor': 'Tolls ' + L['dr'][0].split(',')[1].strip(), 'amount': amt, 'category': 'tolls'}
            exps.append(e)
            L['other'].append({'d': e['date'], 'v': 'Tolls', 'a': amt, 'by': 'card', 'how': 'in', 'c': 'tolls'})
        if rnd.random() < 0.25:
            amt = avoid(14.75)
            e = {'date': iso(L['pickup_date']), 'vendor': 'CAT Scale ' + L['pu'][0].replace(',', ''), 'amount': amt, 'category': 'scale'}
            exps.append(e)
            L['other'].append({'d': e['date'], 'v': 'CAT Scale', 'a': amt, 'by': 'card', 'how': 'in', 'c': 'scale'})
        odo_since_oil += total
        if odo_since_oil > 5000:
            odo_since_oil = 0
            amt = avoid(rnd.uniform(245, 290))
            exps.append({'date': iso(L['delivery_date'] + timedelta(days=1)), 'vendor': 'Oil and filter service (sample shop)', 'amount': amt, 'category': 'maintenance'})
    # monthly items: load board, phone/software, parking
    d0 = month_start(anchor, 3)
    while d0 <= anchor:
        lb = date(d0.year, d0.month, 14)
        if lb <= anchor:
            exps.append({'date': iso(lb), 'vendor': 'Load board subscription (sample)', 'amount': LOADBOARD_MO, 'category': 'load board'})
        pk = date(d0.year, d0.month, 9)
        if pk <= anchor:
            exps.append({'date': iso(pk), 'vendor': 'Truck parking (sample)', 'amount': avoid(rnd.uniform(30, 60)), 'category': 'parking'})
        d0 = month_start(d0 + timedelta(days=32), 0)
    exps.sort(key=lambda e: (e['date'], e['vendor']))
    return exps


def load_net_est(L):
    return r2(L['gross'] * (100 - FEE_PCT) / 100.0 - L['mi'] * LOADED_COST - L['dh'] * DEADHEAD_COST)


def month_totals(loads, exps, anchor):
    out = {}
    for L in loads:
        k = iso(L['pickup_date'])[:7]
        o = out.setdefault(k, {'gross': 0.0, 'loads': 0, 'mi': 0.0, 'exp': 0.0})
        o['gross'] += L['gross']
        o['loads'] += 1
        o['mi'] += L['mi']
    for e in exps:
        k = e['date'][:7]
        o = out.setdefault(k, {'gross': 0.0, 'loads': 0, 'mi': 0.0, 'exp': 0.0})
        o['exp'] += e['amount']
    for k, o in out.items():
        o['net_kept'] = o['gross'] * (100 - FEE_PCT) / 100.0 - o['exp']
        o['net_after_bills'] = o['net_kept'] - BILLS_MONTHLY
        o['margin'] = o['net_after_bills'] / o['gross'] if o['gross'] else 0
        o['rpm'] = o['gross'] / o['mi'] if o['mi'] else 0
    return out


def ok_profile(loads, exps, anchor):
    mt = month_totals(loads, exps, anchor)
    full = [iso(month_start(anchor, b))[:7] for b in (3, 2, 1)]
    g = [mt.get(k, {}).get('gross', 0) for k in full]
    if not (g[0] < g[1] < g[2]):
        return False
    if not (14000 <= g[1] <= 18000 and 14500 <= g[2] <= 18500 and g[0] >= 10500):
        return False
    for k in full[1:]:
        o = mt[k]
        if not (0.35 <= o['margin'] <= 0.45 and 2.60 <= o['rpm'] <= 3.00):
            return False
    return True


def pick_seed(anchor):
    for s in range(BASE_SEED, BASE_SEED + 4000):
        loads = build_loads(anchor, s)
        exps = build_expenses(loads, anchor, s)
        if ok_profile(loads, exps, anchor):
            return s, loads, exps
    raise SystemExit('sample_data: no seed met the profile')


# ---------------------------------------------------------------- feed.json
def _add_months(d, n):
    y, m = d.year, d.month + n
    while m > 12:
        m -= 12
        y += 1
    while m <= 0:
        m += 12
        y -= 1
    return y, m


def _bill_date(y, m, day):
    last = (date(*_add_months(date(y, m, 1), 1), 1) - timedelta(days=1)).day
    return date(y, m, min(day, last))


def finalize_loads(loads, anchor):
    """Turn the raw chain into feed-style load dicts (money fields filled)."""
    out = []
    for L in loads:
        net_due = r2(L['gross'] * (100 - FEE_PCT) / 100.0)
        paid = L['delivery_date'] + timedelta(days=8) <= anchor
        hours = r2((L['mi'] + L['dh']) / 50.0 + 2.5)
        net = load_net_est(L)
        d = {
            'date': iso(L['pickup_date']), 'desc': L['desc'], 'lane': L['pu'][0] + ' to ' + L['dr'][0],
            'weight_lb': L['weight_lb'], 'loaded_mi': round(L['mi'], 1), 'gross': L['gross'],
            'delivery_date': iso(L['delivery_date']), 'broker': L['broker'], 'load_no': 'SMP-%05d' % (10400 + L['n'] * 7),
            'notes': 'Sample load for the demo build (illustrative, not a real booking).',
            'pickup_date': iso(L['pickup_date']), 'net_due': net_due,
            'status': 'delivered' if L['delivery_date'] < anchor else ('in_transit' if L['pickup_date'] <= anchor else 'booked'),
            'rate_per_mi': r2(L['gross'] / L['mi']), 'pickup_place': L['pu'][0], 'drop_place': L['dr'][0],
            'pickup_coord': {'lat': L['pu'][1], 'lon': L['pu'][2]}, 'drop_coord': {'lat': L['dr'][1], 'lon': L['dr'][2]},
            'empty_from': L['from'][0], 'empty_from_coord': {'lat': L['from'][1], 'lon': L['from'][2]},
            'empty_inferred_from': 'previous drop', 'empty_mi_est': round(L['dh'], 1), 'deadhead_mi': round(L['dh'], 1),
            'total_mi_est': round(L['mi'] + L['dh'], 1), 'gross_per_mile': r2(L['gross'] / (L['mi'] + L['dh'])),
            'net_est': net, 'net_per_mile': r2(net / (L['mi'] + L['dh'])), 'hours': hours, 'per_hour': r2(net / hours),
            'days_span': L['days'], 'days': L['days'], 'net_per_day': r2(net / L['days']), 'flags': [],
            'route': {'legs': [{'kind': 'deadhead', 'path': L['path_dh'], 'source': 'sample'},
                               {'kind': 'loaded', 'path': L['path_ld'], 'source': 'sample'}],
                      'points': [{'kind': 'empty', 'label': L['from'][0], 'lat': L['from'][1], 'lon': L['from'][2], 'n': 0},
                                 {'kind': 'pickup', 'label': L['pu'][0], 'lat': L['pu'][1], 'lon': L['pu'][2], 'n': 1},
                                 {'kind': 'drop', 'label': L['dr'][0], 'lat': L['dr'][1], 'lon': L['dr'][2], 'n': 2}]},
        }
        if L['delivery_date'] < anchor:
            d['delivered_date'] = iso(L['delivery_date'])
        if L['pickup_date'] > anchor:
            d['notes'] = 'Sample booked load for the demo build (illustrative).'
            d['pay_note'] = 'Sample: booked.'
        if paid:
            d['received_date'] = iso(L['delivery_date'] + timedelta(days=8))
            d['net_received'] = net_due
            d['pay_note'] = 'Sample: weekly settlement after the 13% fee.'
        else:
            d['net_received'] = 0
            d['pay_note'] = 'Sample: due in the next weekly settlement.'
        L['feed'] = d
        out.append(d)
    return out


def build_feed(main_feed, loads, exps, anchor, generated_at):
    months = {}
    for L in loads:
        k = L['feed']['date'][:7]
        months.setdefault(k, {'loads': [], 'expenses': [], 'notes': []})['loads'].append(L['feed'])
        months[k]['notes'].append({'date': L['feed']['date'], 'text': 'Picked up ' + L['desc'].lower() + ', ' + L['feed']['lane'] + ' (sample).'})
    for e in exps:
        if e['date'] > iso(anchor):
            continue
        months.setdefault(e['date'][:7], {'loads': [], 'expenses': [], 'notes': []})['expenses'].append(e)
    mlist = []
    for k in sorted(months):
        y, m = int(k[:4]), int(k[5:7])
        last = date(*_add_months(date(y, m, 1), 1), 1) - timedelta(days=1)
        mlist.append({'month': k, 'as_of': iso(min(last, anchor)), 'fee_pct': FEE_PCT,
                      'loads': months[k]['loads'], 'expenses': months[k]['expenses'], 'cancelled': [],
                      'day_notes': months[k]['notes']})
    f = {
        'schema': main_feed.get('schema', 1), 'generated_at': generated_at, 'demo': True,
        'sample_note': 'Sample numbers for demo, not actual financials.',
        'company': main_feed.get('company'), 'dba': main_feed.get('dba'), 'authority': main_feed.get('authority'),
        'fee_pct': FEE_PCT, 'rig': main_feed.get('rig'), 'months': mlist,
        'fixed_costs': {'as_of': iso(anchor), 'monthly_total': BILLS_MONTHLY,
                        'items': [{'name': b['payee'], 'monthly': b['amount'], 'source': 'Sample figure for the demo build'} for b in BILLS],
                        'per_load_deductions': []},
    }
    return f


# ---------------------------------------------------------------- gallery.json
import re as _re
_SENS = _re.compile(r'(net|fee|fuel|def$|cost|pay|paid|money|waterfall|gross|rate|broker|load_no|pickup|drop|lane|date|miles|_mi$|vin|plate|phone|email|contact|address|note)', _re.I)


def SENSITIVE_KEY(k):
    return bool(_SENS.search(k)) and k not in ('photos', 'cargo')


def build_gallery(main_gallery, loads, anchor, generated_at, scrub_caption):
    delivered = [L for L in loads if L['delivery_date'] < anchor]
    src = list(main_gallery.get('loads') or [])
    extra = {'desc': 'HVAC units (crated)', 'weight_lb': 7400, 'photos': [],
             'cargo': {'type': 'crates', 'feetFromFront': 3, 'tarp': False,
                       'stacks': [[7.0, 6.0, 6.2], [7.0, 6.0, 6.2], [6.0, 5.5, 5.4], [5.0, 5.0, 5.0]],
                       'label': 'crated HVAC units, 6 straps (no photo)',
                       'cam': {'angle': 0, 'az': -0.5, 'elev': 14, 'zoom': 1.9, 'panX': -6, 'panY': 1.7}}}
    pool = [extra] + src
    take = min(len(pool), len(delivered), 12)
    pool = pool[-take:]
    recent = delivered[-take:]
    out = []
    for i, (g, L) in enumerate(zip(pool, recent)):
        L['desc'] = g.get('desc') or L['desc']
        if g.get('weight_lb'):
            L['weight_lb'] = g['weight_lb']
        fd = L['feed']
        fd['desc'] = L['desc']
        fd['weight_lb'] = L['weight_lb']
        photos = []
        for p in g.get('photos') or []:
            q = dict(p)
            q['caption'] = scrub_caption(q.get('caption', ''))
            photos.append(q)
        item = {k: v for k, v in g.items() if not SENSITIVE_KEY(k)}
        item.update({'id': i + 1, 'load_no': fd['load_no'], 'date': fd['date'], 'delivery_date': fd['delivery_date'],
                'delivered_date': fd.get('delivered_date'), 'desc': fd['desc'], 'broker': fd['broker'],
                'pickup': fd['pickup_place'], 'drop': fd['drop_place'], 'gross': int(fd['gross']),
                'loaded_mi': fd['loaded_mi'], 'rate_per_mi': fd['rate_per_mi'], 'weight_lb': fd['weight_lb'],
                'status': 'delivered', 'ontime': True, 'photos': photos, 'cargo': g.get('cargo')})
        out.append(item)
    missing = [x['id'] for x in out if not x['photos']]
    return {'schema': main_gallery.get('schema', 1), 'generated_at': generated_at, 'demo': True,
            'note': 'Demo gallery. Cargo photos are real (PII-blurred); lanes, rates and money are sample numbers for demo, not actual financials.',
            'loads': out,
            'totals': {'count': len(out), 'gross': int(sum(x['gross'] for x in out)), 'with_photo': len(out) - len(missing), 'missing_photo': missing}}


# ---------------------------------------------------------------- financials (relay /financials stand-in)
def _md(d):
    return '%d/%d' % (d.month, d.day)


def _money0(x):
    return ('-' if x < 0 else '') + '$' + format(int(round(abs(x))), ',')


def build_financials(loads, exps, anchor, built_at):
    start = month_start(anchor, 3)
    OPEN = 6500.00
    ev = []   # (date, desc, amount, category, kind)
    ev.append((start, 'Partner capital (sample)', OPEN, 'capital', 'deposit'))
    # load settlements
    for L in loads:
        fd = L['feed']
        if fd.get('received_date'):
            ev.append((date.fromisoformat(fd['received_date']), 'Weekly settlement ' + fd['load_no'], fd['net_due'], 'load pay', 'deposit'))
    # weekly card paydown (Mondays) for card expenses of the prior week
    card = {}
    for e in exps:
        d = date.fromisoformat(e['date'])
        if d > anchor:
            continue
        mon = d + timedelta(days=(7 - d.weekday()) % 7 or 7)
        card[mon] = card.get(mon, 0) + e['amount']
    for mon, amt in card.items():
        if mon <= anchor:
            ev.append((mon, 'Fuel and expense card payment', -r2(amt), 'card payment', 'card'))
    # monthly bills, driver pay, partner distribution
    y, m = start.year, start.month
    while date(y, m, 1) <= anchor:
        for b in BILLS:
            bd = _bill_date(y, m, b['day'])
            if start <= bd <= anchor:
                ev.append((bd, b['payee'], -b['amount'], 'bill', 'ach'))
        first = date(y, m, 1)
        if start < first <= anchor:
            ev.append((first, 'Driver pay (from profit)', -DRIVER_MO, 'driver pay', 'ach'))
            ev.append((first, 'Partner distribution (sample)', -1500.00, 'distribution', 'ach'))
        y, m = _add_months(date(y, m, 1), 1)
    ev.sort(key=lambda x: (x[0], -x[2]))
    bal = 0.0
    txs = []
    for d, desc, amt, cat, kind in ev:
        bal = r2(bal + amt)
        txs.append({'date': iso(d), 'desc': desc, 'amount': r2(amt), 'balance': bal, 'kind': kind, 'bank_text': desc, 'category': cat})
    balance = bal
    # unpaid income
    income = []
    for L in loads:
        fd = L['feed']
        if fd.get('received_date') or L['delivery_date'] >= anchor:
            continue
        exp_d = L['delivery_date'] + timedelta(days=8)
        income.append({'id': fd['load_no'], 'payer': fd['broker'] + ' ' + fd['load_no'], 'via': 'Weekly carrier settlement',
                       'amount': fd['net_due'], 'delivered': fd['delivery_date'], 'expected': iso(exp_d), 'status': 'due',
                       'source': 'sample', 'detail': 'Sample: paid in the weekly settlement after the 13% fee.'})
    in_transit = [L for L in loads if L['delivery_date'] >= anchor]
    pend_total = r2(sum(x['amount'] for x in income))
    # bills list
    bills = []
    for b in BILLS:
        nd = _bill_date(anchor.year, anchor.month, b['day'])
        if nd < anchor:
            nd = _bill_date(*_add_months(anchor, 1), b['day'])
        n2 = _bill_date(*_add_months(nd, 1), b['day'])
        bills.append({'id': b['id'], 'payee': b['payee'], 'amount': b['amount'], 'freq': 'Monthly (%s)' % _ord(b['day']),
                      'next': iso(nd), 'status': 'due', 'from': 'Business checking (sample)', 'hits_bank': True,
                      'source': 'sample', 'dates': [[iso(nd), b['amount']], [iso(n2), b['amount']]]})
    # 61-day projection: dated income, bills, driver pay, sample weekly settlements at the recent pace
    recent = [L for L in loads if anchor - timedelta(days=30) <= L['pickup_date'] <= anchor]
    weekly = r2(sum(L['feed']['net_due'] for L in recent) / 30.0 * 7)
    events = []
    for x in income:
        events.append({'date': x['expected'], 'label': 'Settlement ' + x['id'], 'amount': x['amount']})
    for L in in_transit:
        events.append({'date': iso(L['delivery_date'] + timedelta(days=8)), 'label': 'Settlement ' + L['feed']['load_no'], 'amount': L['feed']['net_due']})
    for i in range(61):
        d = anchor + timedelta(days=i)
        for b in BILLS:
            if d == _bill_date(d.year, d.month, b['day']):
                events.append({'date': iso(d), 'label': b['payee'], 'amount': -b['amount']})
        if d.day == 1 and i > 0:
            events.append({'date': iso(d), 'label': 'Driver pay (from profit)', 'amount': -DRIVER_MO})
        if i >= 14 and d.weekday() == 4:
            events.append({'date': iso(d), 'label': 'Weekly settlement (sample pace)', 'amount': weekly})
    events.sort(key=lambda e: e['date'])
    base = []
    b = balance
    for i in range(61):
        d = iso(anchor + timedelta(days=i))
        b = r2(b + sum(e['amount'] for e in events if e['date'] == d))
        base.append([d, b])
    def low(n):
        p = min(base[:n + 1], key=lambda x: x[1])
        return {'date': p[0], 'balance': p[1]}
    l30, l60 = low(30), low(60)
    proj = {'start': balance, 'start_note': None, 'pending_adjust': 0.0, 'base': base, 'if_paid': [],
            'if_paid_note': '', 'low30': l30, 'low60': l60, 'low60_if_paid': l60, 'first_negative': None,
            'events': [e for e in events if e['date'] <= base[-1][0]][:40]}
    callouts = [
        {'tone': 'good', 'text': '+' + _money0(pend_total) + ' owed to us', 'sub': '%d loads in the next weekly settlement' % len(income)},
        {'tone': 'good', 'text': 'Low ' + _money0(l60['balance']) + ' on ' + _md(date.fromisoformat(l60['date'])), 'sub': 'Stays positive for the next 60 days'},
        {'tone': 'info', 'text': 'Bills ' + _money0(BILLS_MONTHLY) + '/mo', 'sub': 'Truck, trailer and insurance (sample figures)'},
    ]
    # per-load costs (same shape the Reports / Delivered money sheets read)
    lc_loads, pay_loads, pending = {}, {}, []
    for L in loads:
        fd = L['feed']
        if L['pickup_date'] > anchor:
            continue
        paid = bool(fd.get('received_date'))
        pay = {'status': 'paid' if paid else 'pending', 'expected': fd['net_due'], 'after_fee': fd['net_due'],
               'deposited': fd['net_due'] if paid else None, 'date': fd.get('received_date'), 'via': 'Weekly settlement' if paid else None,
               'eld': 0.0, 'eld_est': False, 'combined': None, 'expected_date': iso(L['delivery_date'] + timedelta(days=8)), 'short': 0}
        ft = r2(sum(x['a'] for x in L.get('fuel', [])))
        dt = r2(sum(x['a'] for x in L.get('def', [])))
        ot = r2(sum(x['a'] for x in L.get('other', [])))
        lc_loads[fd['load_no']] = {'id': fd['load_no'], 'fuel': L.get('fuel', []), 'def': L.get('def', []), 'other': L.get('other', []),
                                   'eld': None, 'fuel_total': ft, 'def_total': dt, 'other_total': ot, 'pay': pay}
        pay_loads[fd['load_no']] = pay
        if not paid:
            pending.append({'id': fd['load_no'], 'expected': fd['net_due'], 'who': fd['broker']})
    load_costs = {'schema': 1, 'rule': 'receipt in pickup-1..delivery window (sample data)', 'loads': lc_loads, 'unmatched': [],
                  'bank_checks': [], 'pay': {'pending_total': r2(sum(p['expected'] for p in pending)), 'pending': pending,
                                             'unused_bank': [], 'loads': pay_loads}}
    # accounting: driver pay and cash-on-cash (Scoreboard / Targets / Today)
    mt = month_totals(loads, [e for e in exps if e['date'] <= iso(anchor)], anchor)
    paid_list = []
    y, m = start.year, start.month
    while date(y, m, 1) <= anchor:
        first = date(y, m, 1)
        if start < first <= anchor:
            paid_list.append({'date': iso(first), 'amount': DRIVER_MO, 'source': 'Sample (pay for the prior month)'})
        y, m = _add_months(date(y, m, 1), 1)
    cur_m = iso(anchor)[:7]
    driver = {'monthly': DRIVER_MO, 'start': iso(month_start(anchor, 2)), 'accrual': [], 'accrued_total': 0.0, 'target': DRIVER_MO,
              'covered_from_profit': DRIVER_MO, 'uncovered': 0.0,
              'months': [{'month': p['date'][:7], 'target': DRIVER_MO, 'covered_from_profit': DRIVER_MO, 'uncovered': 0.0} for p in paid_list],
              'paid': paid_list, 'paid_total': r2(sum(p['amount'] for p in paid_list if p['date'][:7] == cur_m)), 'owed': 0.0,
              'rule': 'Sample: driver pay comes from profit after bills.', 'assumption': 'Sample numbers for demo.',
              'note': 'Sample numbers for demo, not actual financials.'}
    invested = 64000.00
    back_months = []
    cum = 0.0
    for k in sorted(mt):
        if k > cur_m:
            continue
        o = mt[k]
        costs = r2(o['gross'] * FEE_PCT / 100.0 + o['exp'] + BILLS_MONTHLY)
        net = r2(o['gross'] - costs)
        cum = r2(cum + net)
        back_months.append({'month': k, 'gross': r2(o['gross']), 'costs': costs, 'net': net, 'cum': cum})
    days = max(1, (anchor - start).days)
    drv_paid = driver['paid_total']
    cash_after = r2(cum - drv_paid)
    ann_after = r2(cash_after / days * 365)
    ann_before = r2(cum / days * 365)
    last30 = [L for L in loads if anchor - timedelta(days=30) <= L['pickup_date'] <= anchor]
    g30 = r2(sum(L['gross'] for L in last30))
    c30 = r2(g30 * FEE_PCT / 100.0 + sum(e['amount'] for e in exps if iso(anchor - timedelta(days=30)) <= e['date'] <= iso(anchor)) + BILLS_MONTHLY)
    cb30 = r2(g30 - c30)
    coc = {'schema': 1, 'target': 0.2, 'as_of': iso(anchor), 'start': iso(start), 'invested': invested,
           'partners': [{'name': 'Partner 1', 'amount': 24000.0}, {'name': 'Partner 2', 'amount': 22000.0}, {'name': 'Partner 3', 'amount': 18000.0}],
           'back': {'months': back_months, 'to_date': cum, 'paid_to_meshach': drv_paid, 'paid_to_partners': 0.0, 'returned_cash': drv_paid,
                    'run_rate': {'basis': 'sample', 'days': days, 'ann': ann_after, 'mo': r2(ann_after / 12), 'ann_30': r2((cb30 - DRIVER_MO) * 365 / 30), 'mo_30': r2((cb30 - DRIVER_MO) * 365 / 30 / 12)},
                    'payback_months': r2(invested / max(1, ann_after / 12)), 'payback_at_target_months': 60.0, 'formula': 'CoC = annual cash back / cash invested'},
           'since_start': {'cash_before': cum, 'cash_after': cash_after, 'paid_from_profit': drv_paid, 'days': days,
                           'ann_before': ann_before, 'ann_after': ann_after, 'coc_before': round(ann_before / invested, 6),
                           'coc_after': round(ann_after / invested, 6), 'from': iso(start), 'to': iso(anchor)},
           'trailing_30': {'cash_before': cb30, 'cash_after': r2(cb30 - DRIVER_MO), 'paid_from_profit': DRIVER_MO, 'days': 30,
                           'ann_before': r2(cb30 * 365 / 30), 'ann_after': r2((cb30 - DRIVER_MO) * 365 / 30),
                           'coc_before': round(cb30 * 365 / 30 / invested, 6), 'coc_after': round((cb30 - DRIVER_MO) * 365 / 30 / invested, 6),
                           'from': iso(anchor - timedelta(days=29)), 'to': iso(anchor), 'gross': g30, 'costs': c30, 'loads': len(last30)},
           'needed': {'ann_after': r2(invested * 0.2), 'mo_after': r2(invested * 0.2 / 12)}, 'annualize': 'cash flow / days * 365',
           'rule': 'Sample numbers for demo, not actual financials.'}
    acct = {'schema': 1, 'basis': 'sample', 'as_of': iso(anchor), 'driver': driver, 'coc': coc}
    asof = datetime(anchor.year, anchor.month, anchor.day, 9, 0).isoformat() + '-06:00'
    return {
        'schema': 1, 'demo': True, 'sample_note': 'Sample numbers for demo, not actual financials.',
        'built_at': built_at, 'as_of': asof, 'bank_as_of': asof,
        'account': {'bank': 'Demo Bank', 'name': 'Business Checking', 'last4': '0000', 'available': balance,
                    'available_balance': balance, 'posted_balance': balance, 'pending_incoming': 0.0, 'pending_outgoing': 0.0,
                    'owner': 'Black Ram Logistics (sample)'},
        'scheduled_bank_payments': 0, 'transactions': list(reversed(txs[-10:])), 'bills': bills, 'income': income,
        'income_pending_total': pend_total, 'off_bank': [], 'pending_debits': [], 'projection': proj, 'callouts': callouts,
        'load_costs': load_costs, 'unknown': [], 'accounting': acct,
        'maintenance': {'schema': 1, 'built_at': built_at, 'costs': {}, 'applog': {'entries': [], 'updated_at': built_at, 'note': 'demo'}},
    }


def _ord(n):
    return str(n) + ('th' if 11 <= n % 100 <= 13 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th'))


def build_all(main_feed, main_gallery, anchor, generated_at, scrub_caption):
    seed, loads, exps = pick_seed(anchor)
    finalize_loads(loads, anchor)
    gallery = build_gallery(main_gallery, loads, anchor, generated_at, scrub_caption)
    feed = build_feed(main_feed, loads, exps, anchor, generated_at)
    fin = build_financials(loads, exps, anchor, generated_at)
    stats = {'seed': seed, 'months': {k: {kk: (round(vv, 3) if isinstance(vv, float) else vv) for kk, vv in v.items()}
                                      for k, v in month_totals(loads, [e for e in exps if e['date'] <= iso(anchor)], anchor).items()},
             'balance': fin['account']['available'], 'owed': fin['income_pending_total']}
    return feed, gallery, fin, stats

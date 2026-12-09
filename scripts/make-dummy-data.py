#!/usr/bin/env python3
"""Generates fictional demo data for Returns Desk (no real customers).
Writes seed/returns-seed.json + src/archive.json (desktop app) and docs/seed.json + docs/archive.json (web version).
Usage: python3 scripts/make-dummy-data.py"""
import json, random, datetime as dt, os
random.seed(2026)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAY = dt.date.today()
COUNTRIES = ['BE', 'PL', 'PT', 'IT', 'GR', 'NL', 'FR', 'RO', 'UK', 'CY']
REASONS = ['Arrived in the office', 'Withdrawal', 'Not accepted withdrawal', 'DoA', 'Not DoA', 'Return to customer',
           'Termination', 'Return from replacement', 'Cancel Order', 'Not delivered']
MODELS = ['A910', 'A920', 'A80', 'A50', 'A52', 'Blue Pad 55', 'Next', 'Pocket Card', 'Android Card Terminal 4G']
A = ['Blue', 'Golden', 'Urban', 'Nordic', 'Sunny', 'Olive', 'Maple', 'Harbor', 'Silver', 'Cedar', 'Coral', 'Lunar', 'Amber', 'Willow', 'Pixel']
B = ['Bakery', 'Cafe', 'Books', 'Garage', 'Pharmacy', 'Studio', 'Market', 'Bistro', 'Florist', 'Gym', 'Hardware', 'Boutique', 'Kiosk', 'Deli', 'Salon']
SUF = ['', ' Ltd', ' SA', ' GmbH', ' BV', ' & Co', ' Group']
BOXES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
COMMENTS = ['', '', '', 'Customer called to confirm pickup', 'Box damaged on arrival', 'Waiting for customer reply', 'Charger missing', 'Checked by support']
STATUSES = ['arrived', 'reset', 'boxed', 'sent', 'closed']
def name(): return random.choice(A) + ' ' + random.choice(B) + random.choice(SUF)
def serial(): return str(random.randint(1000000000, 1999999999))
def order(): return 'VPSO%09d' % random.randint(1000, 999999)
def case(): return 'CAS-%08d' % random.randint(100000, 999999)
def vat(c): return c + '%09d' % random.randint(0, 999999999)
def d(days): return (TODAY - dt.timedelta(days=days)).isoformat()
now = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
docs = {}
for i in range(1, 81):
    age = random.choice([random.randint(0, 6)] * 3 + [random.randint(7, 30)] * 2 + [random.randint(31, 90)])
    st = random.choices(STATUSES, [30, 22, 18, 20, 10])[0]
    c = random.choice(COUNTRIES); o = order(); has_case = random.random() > .22
    docs['demo%03d' % i] = {
        'country': c, 'arrivedAt': d(age), 'orderNo': o, 'model': random.choice(MODELS), 'serial': serial(), 'merchant': name(),
        'vat': vat(c), 'reason': random.choice(REASONS), 'status': st, 'caseRef': case() if has_case else '',
        'resetDetach': random.choice(['Resetted', 'Detached', 'Resetted and Detached']) if st != 'arrived' else '',
        'box': random.choice(BOXES) if st in ('boxed', 'sent', 'closed') else '', 'voucher': '', 'shippedAt': d(age + random.randint(20, 200)),
        'comments': random.choice(COMMENTS), 'createdAt': now, 'createdBy': '', 'updatedAt': now,
        'history': [{'at': now, 'by': '', 'o': o, 't': 'Demo data'}]}
arch = []
for i in range(2500):
    age = int(random.triangular(40, 1000, 300))
    c = random.choice(COUNTRIES); arrived = d(age)
    arch.append([c, arrived, order(), random.choice(MODELS), serial(), name(), vat(c), random.choice(REASONS), 'CLOSED', case(),
                 random.choice(['', 'Resetted', 'Detached']), random.choice(BOXES), '', d(age + random.randint(20, 200)),
                 random.choice(COMMENTS), '', 'Demo', ''])
arch.sort(key=lambda r: r[1], reverse=True)
os.makedirs(os.path.join(ROOT, 'seed'), exist_ok=True)
json.dump({'docs': docs}, open(os.path.join(ROOT, 'seed', 'returns-seed.json'), 'w'), ensure_ascii=False)
json.dump(arch, open(os.path.join(ROOT, 'src', 'archive.json'), 'w'), ensure_ascii=False)
os.makedirs(os.path.join(ROOT, 'docs'), exist_ok=True)
json.dump(docs, open(os.path.join(ROOT, 'docs', 'seed.json'), 'w'), ensure_ascii=False)
json.dump(arch, open(os.path.join(ROOT, 'docs', 'archive.json'), 'w'), ensure_ascii=False)
print(len(docs), 'live rows,', len(arch), 'archive rows')

"""Verify the production site against the owner-approved workbook projection."""
import collections
import hashlib
import csv
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

root = Path(__file__).resolve().parents[2]
current_folder = root / 'data/sweets'
folder = root / '.sweets-pre-coordinate/data/sweets'
record = json.loads((folder / 'manifest.json').read_text())
release = record['current_working_master']
prior = record['previous_approved_master']
site = root / '.sweets-pre-coordinate/maps/unified-sweets-map.html'
html = site.read_text()
rows = json.loads(re.search(r'<script id="storedata" type="application/json">(.*?)</script>', html, re.S)[1])
stores = {s['store_id']: s for s in rows}
display = [s for s in rows if s['map_display'] == 'normal']


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def previous_ids():
    # The 1 December workbook contains all 435 IDs of the prior site.
    assert prior['path'] is None and prior['storage'] == 'github_public_history'
    assert not (folder / prior['historical_path']).exists()
    archive = root / '.sweets-archive/data/sweets' / prior['historical_path']
    assert prior['version'] == '0.4.4' and prior['html_version'] == '1.0.16'
    assert sha(archive) == prior['sha256'] == '7ef73cf4ba2f46a071ff697b11780afd5b20d24b28167d41fe30c6eac673987d'
    ns = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
    with zipfile.ZipFile(archive) as book:
        assert book.testzip() is None
        assert len(ET.fromstring(book.read('xl/workbook.xml')).findall(f'{ns}sheets/{ns}sheet')) == 10
        texts = [''.join(e.itertext()) for e in ET.fromstring(book.read('xl/sharedStrings.xml'))]
        sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
    values = {}
    for c in sheet.iter(ns + 'c'):
        value = c.findtext(ns + 'v', '')
        if c.get('t') == 's':
            value = texts[int(value)]
        elif c.get('t') == 'inlineStr':
            value = ''.join(t.text or '' for t in c.iter(ns + 't'))
        values[c.get('r')] = value
    assert values['A4'] == 'store_id' and values['Z4'] == 'map_display'
    ids = {values[f'A{i}']: values[f'Z{i}'] for i in range(5, 523)}
    assert len(ids) == 518 == prior['record_count']
    result = {i for i, mode in ids.items() if mode in ('normal', 'reference')}
    assert len(result) == 435 == prior['public_html_records']
    return result


assert release['adoption_status'] == 'approved' and release['version'] == '0.4.44'
assert release['filename'] == record['approved_master'] == 'kussoon-sweets-common-master-v0.4.44-20261212.xlsx'
assert release['sheets'] == 14 and release['storage'] == 'owner_private' and release['path'] is None
assert release['sha256'] == '0cc5f284eaa83427e0a3ef158769f299970e4a1c0856e7f7d5b847b3847b4c82'
assert (folder / release['public_html']).resolve() == site and sha(site) == release['html_sha256']
assert release['html_version'] == '1.0.19' and html.count('Ver. ' + release['html_version']) == 2
assert html.count('データ更新日：2026年12月12日') == 2
assert all(token not in html for token in ['検証版', 'noindex', '1.0.218'])
# The text sanitizer may contain literal exclusions. No data row may contain them.
assert all(token not in str(rows) for token in ['入口未確認', '住所に基づく暫定位置'])
assert 'disableClusteringAtZoom:14' in html and release['detail_position_display'] is False
detail = html.split('function showDetail(s,', 1)[1].split('function ', 1)[0]
assert 'ピンの位置' not in detail
guidance = json.loads(re.search(r'const referenceGuidance=(\{.*?\});', html)[1])
assert all('地図ピンの位置精度' not in t and '店舗入口の位置' not in t for t in guidance.values())

old_ids = previous_ids()
assert len(stores) == len(rows) == 433 == release['public_html_records']
assert sorted(stores.keys() - old_ids) == release['added_html_ids'] and len(release['added_html_ids']) == 11
assert sorted(old_ids - stores.keys()) == release['removed_html_ids'] and len(release['removed_html_ids']) == 13
assert collections.Counter(s['map_display'] for s in rows) == {'normal': 390, 'hidden': 43}
assert len(display) == release['initial_display_records'] == release['normal_records'] == 390
assert release['reference_records'] == 0
assert len(rows) - len(display) == release['html_hidden_records'] == 43
assert release['master_only_records'] == 90
assert release['hidden_records'] == release['master_only_records'] + release['html_hidden_records'] == 133
assert len(rows) + release['master_only_records'] == release['record_count'] == 523
assert collections.Counter(s['city'] for s in display) == release['counts_by_city'] == {
    '西宮市': 135, '芦屋市': 58, '尼崎市': 74, '宝塚市': 70, '伊丹市': 53}
assert all(s['address'] and s['listing_class'] == 'A' and 34.6 < s['latitude'] < 35 and
           135.2 < s['longitude'] < 135.6 for s in display)
assert sum('N20261201' in s['store_id'] for s in display) == 7
assert sum(s['store_id'] in release['added_html_ids'] for s in display) == 10

# The approved digest is taken from the private workbook, keyed by store ID.
fields = release['shared_fields']
assert len(fields) == 24 and set(fields) == set().union(*(s.keys() for s in rows))
assert not {'open_issues', 'last_business_check', 'location_accuracy', 'notes'} & set(fields)
projection = {i: {k: s.get(k) or None for k in fields} for i, s in stores.items()}
payload = json.dumps(projection, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()
assert hashlib.sha256(payload).hexdigest() == release['master_projection_sha256']

cleanup = release['url_deduplication']
assert cleanup['affected_records'] == len(cleanup['affected_store_ids']) == 50
assert cleanup['removed_official_sns'] == 19 and cleanup['removed_instagram_links'] == 45
assert cleanup['removed_urls'] == 64
for i in cleanup['affected_store_ids']:
    s = stores[i]
    official = [u for u in (s.get('official_url'), s.get('official_sns')) if u]
    assert len(official) == len(set(official)), i
    assert not any(x['url'] in official for x in s.get('public_info_links', []) if 'instagram' in x['label'].lower()), i

baseline = root / 'v2/verification/sweets-s2-coordinate-audit/20261112-final/browser-adopted-24.json'
original = {s['store_id']: s['new_coordinates'] for s in json.loads(baseline.read_text())}
updates = release['s2_coordinate_updates']
assert len(original) == 24 and len(updates) == 17 and updates.keys() <= original.keys()
assert all(updates[i] != original[i] for i in updates)
for i, point in (original | updates).items():
    assert [stores[i]['latitude'], stores[i]['longitude']] == point, i
with (root / '.sweets-archive/data/sweets/views/kussoon-sweets-master-v0.4.3-510stores-20261121.csv').open(encoding='utf-8-sig') as f:
    saved = list(csv.DictReader(f))
for name in ['菓子屋mitsuki', 'ちひろ菓子店 宝塚', 'パティスリー ラクロワ']:
    row = next(s for s in saved if name in s['store_name'])
    assert stores[row['store_id']]['address'] == row['address']
assert stores['KSS-28214-TK047']['address'] == '宝塚市山本中3-17-9'
assert stores['KSS-28207-ITM-004']['official_url'] == 'http://lacroix.jp/'
hankyu = [s for s in display if s['facility_name'] == '宝塚阪急']
assert len(hankyu) == 21 and len({(s['latitude'], s['longitude']) for s in hankyu}) == 1
print('PASS 1.0.19 / 0.4.44: 523 managed, 433 embedded, 390 visible, 43 suppressed, 90 master only.')
print('PASS 24 shared fields, all IDs, 24 protected pins (17 updated), three addresses and shared pin.')

# Keep the historical workbook checks above intact. Validate current public projection
# against the last approved production HTML, not against superseded workbook coordinates.
current = json.loads((current_folder / 'manifest.json').read_text())
cur = current['current_working_master']
cr = cur['coordinate_release']
current_site = root / 'maps/unified-sweets-map.html'
current_html = current_site.read_text()
assert current['approved_master'] == record['approved_master']
assert cur['version'] == release['version'] and cur['sha256'] == release['sha256']
assert cr['previous']['sha256'] == release['html_sha256']
assert cr['previous']['master_projection_sha256'] == release['master_projection_sha256'] == cur['master_projection_sha256']
assert sha(current_site)==cur['html_sha256'] and cur['html_version']=='1.0.27'
assert current_html.count('Ver. '+cur['html_version'])==2
assert all(token not in current_html for token in ['noindex', '検証版','kussoon-v2-preview','店舗入口とは限りません）'])
raw = re.search(r'<script id="storedata" type="application/json">(.*?)</script>', current_html, re.S)[1]
assert hashlib.sha256(raw.encode()).hexdigest()==cr['payload_sha256']
new_rows=json.loads(raw)
new={x['store_id']:x for x in new_rows}
old_visible={x['store_id']:x for x in display}
assert new.keys()==old_visible.keys() and len(new)==len(new_rows)==390
assert all(x['map_display']=='normal' for x in new_rows)
assert sorted(set(stores)-set(new))==cr['removed_hidden_ids'] and len(cr['removed_hidden_ids'])==43
assert all(stores[i]['map_display']=='hidden' for i in cr['removed_hidden_ids'])
assert cur['public_html_records']==cur['normal_records']==cur['initial_display_records']==390
assert cur['html_hidden_records']==0 and cur['master_only_records']==cur['hidden_records']==133
assert cur['record_count']==len(new)+cur['master_only_records']==523
assert collections.Counter(x['city'] for x in new_rows)==cur['counts_by_city']
skip={'latitude','longitude','coordinate_accuracy','coordinate_source','coordinate_group'}
for i,x in new.items():
    old=old_visible[i]
    assert {k:v for k,v in x.items() if k not in skip}=={k:v for k,v in old.items() if k not in skip},i
    assert 34.6<x['latitude']<35 and 135.2<x['longitude']<135.6 and x.get('coordinate_accuracy') and x.get('coordinate_source'),i
assert collections.Counter(x['coordinate_source'] for x in new_rows)==cr['source_counts']
assert cr['master_coordinates_not_updated'] is True
assert all(not {'open_issues','last_business_check','location_accuracy','notes'} & set(x) for x in new_rows)
hankyu_new=[x for x in new_rows if x['facility_name']=='宝塚阪急']
assert len(hankyu_new)==21 and len({(x['latitude'],x['longitude']) for x in hankyu_new})==1
assert cur['detail_position_display'] is True
assert '航空写真目視位置' in current_html and 'OpenStreetMap contributors' in current_html
print('PASS 1.0.27: 523 managed, 390 independently located and visible, 133 master-only, no hidden rows in HTML.')

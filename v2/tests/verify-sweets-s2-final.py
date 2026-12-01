from pathlib import Path
import json,csv,zipfile,xml.etree.ElementTree as E,re,collections,datetime,hashlib
root=Path(__file__).resolve().parents[2];folder=root/'v2/verification/sweets-s2-coordinate-audit/20261112-final';masters=root/'data/sweets/masters';N={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def read(z):
 ss=[''.join(x.itertext())for x in E.fromstring(z.read('xl/sharedStrings.xml'))];out={}
 for name in z.namelist():
  if not re.fullmatch(r'xl/worksheets/sheet\d+.xml',name):continue
  cells={}
  for c in E.fromstring(z.read(name)).findall('.//m:sheetData/m:row/m:c',N):
   v=c.find('m:v',N);v=v.text if v is not None else''
   if c.get('t')=='s':v=ss[int(v)]
   elif c.get('t')=='inlineStr':v=''.join(t.text or''for t in c.findall('.//m:t',N))
   f=c.find('m:f',N);cells[c.get('r')]=(v,f.text if f is not None else None,c.get('s'))
  out[name]=cells
 return out
old=zipfile.ZipFile(masters/'kussoon-sweets-common-master-v0.4.1-candidate-20261102.xlsx');new=zipfile.ZipFile(masters/'kussoon-sweets-common-master-v0.4.2-s2-candidate-20261112.xlsx');a=read(old);b=read(new);edits=json.loads((folder/'cell-edits.json').read_text());meta=json.loads((folder/'source-metadata.json').read_text());allowed={(meta['sheets'][e['sheet']]['path'],e['cell'])for e in edits};assert list(meta['sheets'])==[s.get('name')for s in E.fromstring(new.read('xl/workbook.xml')).findall('m:sheets/m:sheet',N)];assert len(meta['sheets'])==10
for sh in a:
 for c in a[sh].keys()|b[sh].keys():
  if a[sh].get(c,('',None,None))[:2]!=b[sh].get(c,('',None,None))[:2]:assert(sh,c)in allowed,(sh,c)
 for c,v in a[sh].items():assert b[sh][c][1:]==v[1:],(sh,c,'formula/style')
patch=set(json.loads((folder/'package-patch-paths.json').read_text()));assert old.namelist()==new.namelist()
for name in old.namelist():
 if name not in patch:assert old.read(name)==new.read(name),name
m=b['xl/worksheets/sheet1.xml'];headers={re.sub(r'\d','',c):v[0]for c,v in m.items()if re.sub(r'\D','',c)=='4'};stores={m['A'+str(r)][0]:{name:m.get(col+str(r),('',None,None))[0]for col,name in headers.items()}for r in range(5,515)};assert len(stores)==510
# The November snapshot remains immutable; later releases have their own approved data.
h=(folder/'unified-sweets-map-s2-verification-20261112.html').read_text();data=json.loads(re.search(r'<script id="storedata" type="application/json">(.*?)</script>',h,re.S)[1]);base=json.loads((folder/'baseline-main-storedata.json').read_text());assert len(data)==len(base)==429;assert len({x['store_id']for x in data})==429
with(folder/'s2-applied-24-diff.csv').open(encoding='utf-8-sig')as f:diff=list(csv.DictReader(f))
ids={x['店舗ID']for x in diff};assert len(ids)==24;assert collections.Counter(x['市']for x in diff)=={'尼崎市':1,'宝塚市':14,'伊丹市':9}
changed=set()
def date(v):
 if re.fullmatch(r'\d+(?:\.0+)?',v or''):return(datetime.date(1899,12,30)+datetime.timedelta(days=int(float(v)))).isoformat()
 return v[:10]if v else''
for x,y in zip(base,data):
 assert x['store_id']==y['store_id']
 for k in x:
  if x[k]!=y[k]:assert x['store_id']in ids and k in ['latitude','longitude'];changed.add(x['store_id'])
 for k,v in y.items():
  expected=stores[y['store_id']]['municipality'if k=='city'else k]
  if k in ['latitude','longitude']:assert float(expected)==v
  elif k=='last_business_check':assert date(expected)==date(v)
  else:assert str(expected or'')==str(v or''),(y['store_id'],k)
assert changed==ids
with(folder/'s2-final-106-decisions.csv').open(encoding='utf-8-sig')as f:audit=list(csv.DictReader(f))
assert len(audit)==len({x['店舗ID']for x in audit})==106;assert sorted(collections.Counter(x['統合最終判定']for x in audit).values())==[1,24,81]
for x in audit:
 if x['店舗ID']not in ids:
  row=next(r for r in range(5,515)if a['xl/worksheets/sheet1.xml']['A'+str(r)][0]==x['店舗ID'])
  for c in ['P','Q','R']:assert a['xl/worksheets/sheet1.xml'][c+str(row)]==b['xl/worksheets/sheet1.xml'][c+str(row)]
validation=json.loads((folder/'validation.json').read_text())
for name,sha in validation['sha256'].items():p=masters/name if name.endswith('.xlsx')else folder/name;assert hashlib.sha256(p.read_bytes()).hexdigest()==sha,name
print('PASS: original 10 sheets, 510 stores, 429 shared HTML attributes, 106=24+1+81, 24 unique coordinate changes, unchanged non-adopted 82, old values/formulas/styles/archive metadata retained')

# Current production release contract, separate from the retained November workbook audit.
current_html=(root/'maps/unified-sweets-map.html').read_text()
current=json.loads(re.search(r'<script id="storedata" type="application/json">(.*?)</script>',current_html,re.S)[1])
manifest=json.loads((root/'data/sweets/manifest.json').read_text())['current_working_master']
current_by_id={s['store_id']:s for s in current}
added={
 'KSS-28202-N20261201-001','KSS-28202-N20261201-002',
 'KSS-28202-N20261201-003','KSS-28202-N20261201-004',
 'KSS-28214-N20261201-001','KSS-28214-N20261201-002',
 'KSS-28204-N20261201-001','KSS-28207-N20261201-001',
}
ended={'KSS-28204-14','KSS-28207-ITM-079'}
assert set(current_by_id)==({s['store_id']for s in base}-ended)|added
assert len(current)==len(current_by_id)==435==manifest['public_html_records']
assert manifest['version']=='0.4.4' and manifest['adoption_status']=='approved'
assert manifest['record_count']==518 and manifest['sheets']==10
assert manifest['record_count']==manifest['normal_records']+manifest['reference_records']+manifest['hidden_records']
assert manifest['storage']=='github_public' and manifest['sha256']
assert manifest['path']=='masters/kussoon-sweets-common-master-v0.4.4-20261201.xlsx'
public_master=root/'data/sweets'/manifest['path']
assert hashlib.sha256(public_master.read_bytes()).hexdigest()==manifest['sha256']
with zipfile.ZipFile(public_master)as public_book:
 assert public_book.testzip()is None and len(E.fromstring(public_book.read('xl/workbook.xml')).findall('m:sheets/m:sheet',N))==10
assert ('Ver. '+manifest['html_version']) in current_html and '検証版' not in current_html and 'noindex' not in current_html
assert 'disableClusteringAtZoom:14' in current_html
for x in json.loads((folder/'browser-adopted-24.json').read_text()):
 assert [current_by_id[x['store_id']]['latitude'],current_by_id[x['store_id']]['longitude']]==x['new_coordinates']
with(root/'data/sweets/views/kussoon-sweets-master-v0.4.3-510stores-20261121.csv').open(encoding='utf-8-sig')as f:
 previous=list(csv.DictReader(f))
for name in ['菓子屋mitsuki','ちひろ菓子店 宝塚','パティスリー ラクロワ']:
 row=next(s for s in previous if name in s['store_name'])
 assert current_by_id[row['store_id']]['address']==row['address']
assert collections.Counter(s['map_display']for s in current)=={'normal':364,'reference':71}
pattern='営業継続を資料確認|営業案内確認|営業情報あり（業態境界の参考候補）|営業中（掲載業態要確認）|市公式に営業商品案内あり|営業情報を施設公式で確認|公式2026年10月営業カレンダー|市公式商品案内あり'
visible=[s for s in current if s['store_id']!='KSS-28202-70'and(s['map_display']=='normal'or(s['map_display']=='reference'and s['listing_class']=='B'and re.search(pattern,s['business_status']or'')))]
assert len(visible)==392==manifest['initial_display_records']
assert len(current)-len(visible)==43==manifest['reference_suppressed_records']
# Accuracy is managed in the private workbook; it is not a shared HTML field.
assert manifest['public_coordinate_unresolved_records']==84
assert manifest.get('detail_position_display') is False
assert hashlib.sha256(current_html.encode()).hexdigest()==manifest['html_sha256']
guidance=json.loads(re.search(r'const referenceGuidance=(\{.*?\});',current_html)[1])
assert all('地図ピンの位置精度' not in text and '店舗入口の位置' not in text for text in guidance.values())
detail=current_html.split('function showDetail(s,',1)[1].split('function ',1)[0]
assert "['ピンの位置'," not in detail
assert sum(s['store_id']in added for s in visible)==8
print('PASS: current approved release435/visible392/master518, unchanged24 coordinates and3 addresses,8 additions/2 removals,43 suppressed references,84 unresolved; public approved workbook hash and10 sheets verified')

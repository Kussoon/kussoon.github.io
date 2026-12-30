#!/usr/bin/env python3
"""Public release gate; owner-only Excel is checked separately with exact projection."""
import collections,hashlib,json,re,sys
from pathlib import Path
root=Path(__file__).resolve().parents[2]
manifest=Path(sys.argv[1]) if len(sys.argv)>1 else root/'data/bread/manifest.json'
path=Path(sys.argv[2]) if len(sys.argv)>2 else root/'maps/unified-bread-map.html'
m=json.loads(manifest.read_text());a=m['current_working_master'];r=m['html_release'];h=path.read_text()
assert a['storage']=='owner_private' and a['path'] is None
assert a['record_count']==268 and a['public_count']==254 and a['listing_counts']=={'通常掲載':254,'掲載除外':13,'閉店履歴':1}
assert hashlib.sha256(path.read_bytes()).hexdigest()==r['sha256']
assert h.count('Version '+r['version'])==2 and all(x not in h for x in ('noindex','検証版','kussoon-v2-preview'))
assert a['adoption_status']=='approved' and r['status']=='approved' and m['approved_master']==a['filename']
assert a['data_date']==r['data_date']=='2026-12-12' and a['approved_on']=='2026-12-12'
assert 'disableClusteringAtZoom:14' in h and 'animate:false,maxClusterRadius:36' in h and 'seenLinks' in h
assert "['ピンの位置'," not in h
data=re.search(r'<script id="bread-data" type="application/json">([\s\S]*?)</script>',h)[1]
assert hashlib.sha256(data.encode()).hexdigest()==r['public_projection_sha256']
rows=json.loads(data);ids={s['No.'] for s in rows}
assert len(rows)==len(ids)==len(set(s['unified_key'] for s in rows))==r['record_count']==a['public_count']==254
assert collections.Counter(s['city'] for s in rows)==a['counts_by_city']
assert collections.Counter(s['status'] for s in rows)==r['listing_counts']=={'通常掲載':254}
assert not ids.intersection({118,119,120,121,122,123,124,135,148,149,216,217,241,260,263})
assert {238,254,267,268,269}<=ids
assert all(34.6<s['緯度']<35 and 135.2<s['経度']<135.6 for s in rows)
assert all(isinstance(s['public_info_links'],list) and all(isinstance(x,dict) and x.get('url') and x.get('label') for x in s['public_info_links']) for s in rows)
assert all(not {'備考','掲載段階','座標の確認元','入力区分'}.intersection(s) for s in rows)
from urllib.parse import urlsplit
def key(u):
 p=urlsplit(u);return (p.scheme.lower(),p.netloc.lower(),p.path or '/',p.query,p.fragment)
def social(u):
 host=(urlsplit(u).hostname or '').lower()
 return any(host==d or host.endswith('.'+d) for d in 'instagram.com facebook.com fb.com x.com twitter.com tiktok.com youtube.com youtu.be threads.net line.me lin.ee'.split())
for s in rows:
 urls=[u for u in (s.get('公式サイト'),s.get('official_link')) if u and re.match('https?://',u,re.I)]
 site=next((u for u in urls if not social(u)),None)
 sns=next((u for u in (s.get('公式SNS'),s.get('official_sns')) if u and re.match('https?://',u,re.I)),None) or next((u for u in urls if social(u)),None)
 visible=[key(u) for u in [site,sns]+[l['url'] for l in s['public_info_links']] if u]
 assert len(visible)==len(set(visible)),s['No.']
if len(sys.argv)==1:
 prior=m['previous_approved_master']
 assert prior['path'] is None and prior['storage']=='github_public_history'
 assert not (manifest.parent/prior['historical_path']).exists()
 old=root/'.bread-archive/data/bread'/prior['historical_path']
 assert old.is_file() and hashlib.sha256(old.read_bytes()).hexdigest()==m['previous_approved_master']['sha256']
 assert not (manifest.parent/'masters'/a['filename']).exists()
 # Verify the previous approved projection and the six changes already published on Dec 18.
 baseline=root/'.bread-archive/maps/unified-bread-map.html'
 prior_release=m['previous_html_release']
 assert hashlib.sha256(baseline.read_bytes()).hexdigest()==prior_release['sha256']
 prior_data=re.search(r'<script id="bread-data" type="application/json">([\s\S]*?)</script>',baseline.read_text())[1]
 assert hashlib.sha256(prior_data.encode()).hexdigest()==prior_release['public_projection_sha256']
 before={s['No.']:s for s in json.loads(prior_data)}
 # Historical 1.3.35 retains the six already-approved December 18 corrections.
 historical=root/'.bread-pre-coordinate/maps/unified-bread-map.html'
 hist_release=r['coordinate_release']['previous']
 assert hashlib.sha256(historical.read_bytes()).hexdigest()==hist_release['sha256']
 hist_data=re.search(r'<script id="bread-data" type="application/json">([\s\S]*?)</script>',historical.read_text())[1]
 assert hashlib.sha256(hist_data.encode()).hexdigest()==hist_release['public_projection_sha256']
 historical_rows={s['No.']:s for s in json.loads(hist_data)}
 assert before.keys()==historical_rows.keys()
 assert sorted(i for i in before if before[i]!=historical_rows[i])==hist_release['updated_coordinate_ids']==[238,243,264,265,266,269]
 for i in hist_release['updated_coordinate_ids']:
  assert all(before[i][k]==historical_rows[i][k] for k in before[i] if k not in ('緯度','経度','public_display'))
  assert {k:v for k,v in before[i]['public_display'].items() if k!='position_status'}=={k:v for k,v in historical_rows[i]['public_display'].items() if k!='position_status'}
 # Today's approved public projection replaces coordinates only, retaining all store fields.
 after={s['No.']:s for s in rows}
 assert historical_rows.keys()==after.keys()
 assert sorted(i for i in after if (historical_rows[i]['緯度'],historical_rows[i]['経度'])!=(after[i]['緯度'],after[i]['経度']))==r['updated_coordinate_ids']
 for i in after:
  skip={'緯度','経度','coordinate_source','coordinate_accuracy','coordinate_group','public_display'}
  assert {k:v for k,v in historical_rows[i].items() if k not in skip}=={k:v for k,v in after[i].items() if k not in skip},i
  assert {k:v for k,v in historical_rows[i]['public_display'].items() if k!='position_status'}=={k:v for k,v in after[i]['public_display'].items() if k!='position_status'},i
assert r['version']=='1.3.44'
assert all(s.get('coordinate_source') and s.get('coordinate_accuracy') for s in rows)
assert collections.Counter(s['coordinate_source'] for s in rows)==r['coordinate_release']['source_counts']
assert all('店舗入口とは限りません' not in s.get('public_display',{}).get('position_status','') for s in rows)
assert r['coordinate_release']['master_coordinates_not_updated'] is True
print(json.dumps({'version':r['version'],'public':len(rows),'managed':a['record_count'],'public_projection_verified':True,'historical_projection_verified':True,'independent_coordinates_verified':True},ensure_ascii=False))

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
 old=manifest.parent/m['previous_approved_master']['path']
 assert old.is_file() and hashlib.sha256(old.read_bytes()).hexdigest()==m['previous_approved_master']['sha256']
 assert not (manifest.parent/'masters'/a['filename']).exists()
print(json.dumps({'version':r['version'],'public':len(rows),'managed':a['record_count'],'public_projection_verified':True,'owner_workbook_verified_separately':True},ensure_ascii=False))

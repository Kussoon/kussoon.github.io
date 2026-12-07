#!/usr/bin/env python3
"""Verify formal workbook, every shared value, public text and synchronized CSV."""
import os,pathlib,json,csv,re,zipfile,hashlib,collections,xml.etree.ElementTree as E
R=pathlib.Path(__file__).resolve().parents[2];D=R/'data/bread';N='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
def sheet(z,i):
 strings=[''.join(t.itertext()) for t in E.fromstring(z.read('xl/sharedStrings.xml'))] if 'xl/sharedStrings.xml' in z.namelist() else []
 rows=[]
 for r in E.fromstring(z.read(f'xl/worksheets/sheet{i}.xml')).iter(N+'row'):
  cells={}
  for c in r:
   v=c.find(N+'v');v=v.text if v is not None else ''
   if c.get('t')=='s':v=strings[int(v)]
   elif c.get('t')=='inlineStr':v=''.join(t.text or '' for t in c.iter(N+'t'))
   cells[re.match('[A-Z]+',c.get('r'))[0]]=v
  rows.append(cells)
 return rows
def check(data=None):
 m=json.loads((D/'manifest.json').read_text());a=m['approved_master'];html=(R/m['html_release']['path']).read_text()
 assert a['storage']=='github_public' and a['version']=='1.4.8'
 assert a['path']=='masters/five-city-master-v1.4.8-20261202.xlsx'
 assert m['current_working_master']==a
 assert hashlib.sha256(html.encode()).hexdigest()==m['html_release']['sha256']
 assert ('Version '+m['html_release']['version']) in html and 'noindex' not in html
 assert 'disableClusteringAtZoom:14' in html and 'scrollWheelZoom:true' in html
 local=json.loads(re.search(r'<script id="bread-data" type="application/json">([\s\S]*?)</script>',html)[1]);data=local if data is None else data;assert data==local
 alignment=m['html_release'].get('master_alignment','exact')
 assert len(data)==len({s['No.']for s in data})==len({s['unified_key']for s in data})
 if alignment=='identity_location_only':
  assert len(data)==m['html_release']['record_count']==265
  assert dict(collections.Counter(s['status']for s in data))==m['html_release']['listing_counts']
  assert {s['No.']for s in data if s['status']=='掲載除外'}=={123,124,148,149,217,241,260,263}
  assert set(m['html_release']['omitted_excluded_ids'])=={119}
 else:
  assert len(data)==a['record_count']==266
  assert dict(collections.Counter(s['status']for s in data))==a['listing_counts']=={'通常掲載':250,'参考候補':6,'閉店履歴':1,'掲載除外':9}
  assert {s['No.']for s in data if s['status']=='掲載除外'}=={119,123,124,148,149,217,241,260,263}
 public=[s for s in data if s['status']in ['通常掲載','参考候補']];assert len(public)==a['public_count']==256
 assert next(s for s in data if s['No.']==120)['status']=='参考候補'
 assert "['ピンの位置'," not in html
 assert all(isinstance(s['緯度'],(int,float))and isinstance(s['経度'],(int,float))and -90<=s['緯度']<=90 and -180<=s['経度']<=180 for s in public)
 allowed={D/'README.md',D/'manifest.json',D/a['path']};assert not [p for p in D.rglob('*')if p.is_file()and p not in allowed], 'Unapproved management files in public bread directory'
 private_checked=False;book=os.environ.get('KUSSOON_BREAD_PRIVATE_MASTER')or str(D/a['path']);view=os.environ.get('KUSSOON_BREAD_PRIVATE_CSV')
 if book:
  book=pathlib.Path(book);assert hashlib.sha256(book.read_bytes()).hexdigest()==a['sha256']
  with zipfile.ZipFile(book)as z:
   assert z.testzip()is None
   names=[s.get('name')for s in E.fromstring(z.read('xl/workbook.xml')).find(N+'sheets')];assert names==a['worksheets']and len(names)==11
   rows=sheet(z,2);heads=rows[0];rr={int(r['X']):r for r in rows[1:]};pr={int(r['A']):r for r in sheet(z,11)if r.get('A','').isdigit()}
   if m['html_release'].get('master_alignment','exact')=='identity_location_only':
    html_ids={s['No.'] for s in data};master_ids=set(rr)
    assert master_ids-html_ids==set(m['html_release']['omitted_excluded_ids'])
    assert html_ids-master_ids==set()
    core={'No.','unified_key','status','type_group','屋号','店名','住所','読み','緯度','経度','位置状態'}
    for s in data:
     for col,k in heads.items():
      if k not in core:continue
      v=rr[s['No.']].get(col,'');w=s[k]
      if k in ['No.','緯度','経度']:assert float(v)==w
      else:assert v==str(w),(s['No.'],k)
   else:
    for s in data:
     for col,k in heads.items():
      if k=='入力区分':continue
      v=rr[s['No.']].get(col,'');w=s[k]
      if k in ['No.','緯度','経度']:assert float(v)==w
      elif k=='links':assert json.loads(v or '[]')==w
      else:assert v==str(w),(s['No.'],k)
     for col,k in zip('EFGH',['business_status','position_status','public_note','reference_note']):assert pr[s['No.']].get(col,'')==s['public_display'][k]
  private_checked=True
 if view:
  view=pathlib.Path(view);assert hashlib.sha256(view.read_bytes()).hexdigest()==m['review_csv']['sha256']
  rows=list(csv.DictReader(view.open(encoding='utf-8-sig')));assert len(rows)==len(data)
  for s,r in zip(data,rows):
   for k,v in s.items():assert r[k]==(json.dumps(v,ensure_ascii=False,separators=(',',':'))if isinstance(v,(list,dict))else str(v)),(s['No.'],k)
 result=dict(version=m['html_release']['version'],master=a['version'],managed=266,map_records=len(data),public=256,normal=250,reference=6,excluded=len([s for s in data if s['status']=='掲載除外']),closed=1,approved_master_checked=private_checked,private_csv_checked=bool(view),public_management_files=1,master_alignment=m['html_release'].get('master_alignment','exact'))
 print(json.dumps(result,ensure_ascii=False));return result
if __name__=='__main__':check()

#!/usr/bin/env python3
"""Verify formal workbook, every shared value, public text and synchronized CSV."""
import pathlib,json,csv,re,zipfile,hashlib,collections,xml.etree.ElementTree as E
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
 m=json.loads((D/'manifest.json').read_text());a=m['approved_master'];book=D/a['path'];view=D/m['review_csv']['path'];html=(R/m['html_release']['path']).read_text()
 for p,h in [(book,a['sha256']),(view,m['review_csv']['sha256'])]:assert hashlib.sha256(p.read_bytes()).hexdigest()==h
 assert ('Version '+m['html_release']['version']) in html and 'noindex' not in html and '検証版' not in html
 assert hashlib.sha256(html.encode()).hexdigest()==m['html_release']['sha256']
 assert 'disableClusteringAtZoom:14' in html
 local=json.loads(re.search(r'<script id="bread-data" type="application/json">([\s\S]*?)</script>',html)[1]);data=local if data is None else data
 assert data==local
 assert len(data)==266 and len({s['No.'] for s in data})==266 and len({s['unified_key'] for s in data})==266
 assert collections.Counter(s['status'] for s in data)=={'通常掲載':250,'参考候補':6,'閉店履歴':1,'掲載除外':9}
 public=[s for s in data if s['status'] in ['通常掲載','参考候補']];assert len(public)==256 and all(s['No.']!=135 for s in public)
 assert {s['No.'] for s in data if s['status']=='掲載除外'}=={119,123,124,148,149,217,241,260,263}
 assert next(s for s in data if s['No.']==120)['status']=='参考候補'
 assert "['ピンの位置'," not in html
 ledger=json.loads((D/m['listing_exclusions']['path']).read_text());assert {x['no'] for x in ledger['stores']}=={119,123,124,148,149,217,241,260,263}
 assert all(isinstance(s['緯度'],(int,float)) and isinstance(s['経度'],(int,float)) for s in public)
 for s in public:assert -90<=s['緯度']<=90 and -180<=s['経度']<=180
 with zipfile.ZipFile(book) as z:
  assert z.testzip() is None
  names=[s.get('name') for s in E.fromstring(z.read('xl/workbook.xml')).find(N+'sheets')];assert names==a['worksheets'] and len(names)==11
  rows=sheet(z,2);heads=rows[0];rr={int(r['X']):r for r in rows[1:]};pr={int(r['A']):r for r in sheet(z,11) if r.get('A','').isdigit()}
  for s in data:
   for col,k in heads.items():
    if k=='入力区分':continue
    v=rr[s['No.']].get(col,'');w=s[k]
    if k in ['No.','緯度','経度']:assert float(v)==w
    elif k=='links':assert json.loads(v or '[]')==w
    else:assert v==str(w),(s['No.'],k,v,w)
   assert pr[s['No.']]['D']==s['unified_key']
   for col,k in zip('EFGH',['business_status','position_status','public_note','reference_note']):assert pr[s['No.']].get(col,'')==s['public_display'][k]
  totals=next(r for r in sheet(z,1) if r.get('A')=='合計');assert [int(float(totals[c])) for c in 'BCDEFG']==[250,6,256,1,266,9]
 with zipfile.ZipFile(D/'masters/five-city-master-v1.4.6-20261201.xlsx') as z:
  previous={int(r['X']):r for r in sheet(z,2)[1:]}
  for no,row in previous.items():
   for col,value in row.items():
    if col=='E' and no in {119,123,124,148,149,217,241,260,263}:continue
    assert rr[no].get(col,'')==value,('unexpected master change',no,col)
 assert a['record_count']==len(data) and a['public_count']==len(public)
 assert a['listing_counts']==dict(collections.Counter(s['status'] for s in data))
 with zipfile.ZipFile(D/'masters/five-city-master-v1.4.5-20261121.xlsx') as z:old={int(r['X']):r['W'] for r in sheet(z,2)[1:]}
 assert old=={s['No.']:s['unified_key'] for s in data if s['No.']<=263}
 assert {s['No.'] for s in data if s['No.']>263}=={264,265,266}
 rows=list(csv.DictReader(view.open(encoding='utf-8-sig')));assert len(rows)==len(data)
 for s,r in zip(data,rows):
  for k,v in s.items():assert r[k]==(json.dumps(v,ensure_ascii=False,separators=(',',':')) if isinstance(v,(list,dict)) else str(v)),(s['No.'],k)
 result=dict(version=m['html_release']['version'],master=a['version'],managed=266,public=256,normal=250,reference=6,closed=1,excluded=9,shared_items=7182,public_text_items=1064,worksheets=11,ids_preserved=True,duplicates=0,missing_public_coordinates=0,full_csv_match=True,iphone_safari=m['html_release']['iphone_safari']['status'])
 print(json.dumps(result,ensure_ascii=False));return result
if __name__=='__main__':check()

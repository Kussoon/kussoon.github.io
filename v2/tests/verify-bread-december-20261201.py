#!/usr/bin/env python3
"""Direct, local workbook/HTML/CSV comparison; no checksum-only data claims."""
import collections,csv,hashlib,json,pathlib,re,subprocess,zipfile,xml.etree.ElementTree as ET
import openpyxl
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/'data/bread/reviews/20261201'
N='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
def records(p):return json.loads(re.search(r'<script id="bread-data" type="application/json">([\s\S]*?)</script>',p.read_text())[1])
def compare(book,data):
 w=openpyxl.load_workbook(book,read_only=True,data_only=False)
 rows=list(w['5市店舗マスター'].values);heads=list(rows[0][:27]);master={int(r[23]):dict(zip(heads,r[:27])) for r in rows[1:]}
 assert len(master)==len(data)
 for s in data:
  for k in heads:
   a=master[s['No.']][k];b=s[k]
   if k=='links':a=json.loads(a or '[]')
   elif k in ['No.','緯度','経度']:a=float(a)
   elif k=='source_no':a=str(a);b=str(b)
   if a is None:a=''
   assert a==b,(s['No.'],k,a,b)
 prows={int(r[0]):r for r in list(w['公開表示文・校閲履歴'].values)[4:] if isinstance(r[0],(int,float))}
 for s in data:
  assert prows[s['No.']][3]==s['unified_key']
  for i,k in enumerate(['business_status','position_status','public_note','reference_note'],4):assert (prows[s['No.']][i] or '')==s['public_display'][k],(s['No.'],k)
 return dict(common_columns=len(heads),common_items=len(data)*len(heads),public_text_items=len(data)*4)
def main():
 m=json.loads((OUT/'manifest.candidate.json').read_text());basebook=ROOT/'data/bread/masters/five-city-master-v1.4.5-20261121.xlsx';book=ROOT/m['candidate_master']['path']
 assert hashlib.sha256(basebook.read_bytes()).hexdigest()=='2014e2238565bdb9d3b0666bad168c2a31552200feceb5c025bcaab2bd237521'
 base=records(ROOT/'maps/unified-bread-map.html');data=records(ROOT/m['candidate_html']['path'])
 report={'baseline_direct_comparison':compare(basebook,base),'candidate_direct_comparison':compare(book,data)}
 assert {s['No.']:s['unified_key'] for s in base}=={s['No.']:s['unified_key'] for s in data if s['No.']<=263}
 assert len({s['unified_key'] for s in data})==266
 assert collections.Counter(s['status'] for s in data)=={'通常掲載':250,'参考候補':15,'閉店履歴':1}
 public=[s for s in data if s['status'] in ['通常掲載','参考候補']]
 assert len(public)==265 and 135 not in [s['No.'] for s in public]
 assert [(s['No.'],s['緯度'],s['経度']) for s in base if s['No.']!=243]==[(s['No.'],s['緯度'],s['経度']) for s in data if s['No.']<=263 and s['No.']!=243]
 assert all(isinstance(s['緯度'],(int,float)) and isinstance(s['経度'],(int,float)) for s in public)
 positions=collections.Counter((s['緯度'],s['経度']) for s in public);shared=[v for v in positions.values() if v>1]
 assert (len(positions),len(shared),sum(shared))==(255,8,18)
 for s,row in zip(data,csv.DictReader((ROOT/m['candidate_csv']['path']).open(encoding='utf-8-sig'))):
  for k,v in s.items():assert row[k]==(json.dumps(v,ensure_ascii=False,separators=(',',':')) if isinstance(v,(list,dict)) else str(v)),(s['No.'],k)
 for key in ['candidate_master','candidate_csv','candidate_html']:
  p=ROOT/m[key]['path'];assert hashlib.sha256(p.read_bytes()).hexdigest()==m[key]['sha256']
 assert sum(bool(s['official_link']) for s in public)==185
 old=openpyxl.load_workbook(basebook);new=openpyxl.load_workbook(book);assert old.sheetnames==new.sheetnames==m['candidate_master']['worksheets']
 edits=json.loads((OUT/'workbook-edits.json').read_text());allowed={(e['sheet'],e['cell']) for e in edits};preserved=0
 for sheet in old:
  for row in sheet:
   for a in row:
    b=new[sheet.title][a.coordinate]
    if (sheet.title,a.coordinate) not in allowed:
     assert a.value==b.value,(sheet.title,a.coordinate,'value')
     assert a.style_id==b.style_id,(sheet.title,a.coordinate,'style')
     preserved+=1
 for e in edits:
  actual=new[e['sheet']][e['cell']].value
  assert (actual if actual is not None else '')==e['value'],e
 changed_sheets={old.sheetnames.index(e['sheet'])+1 for e in edits}
 changed_parts={f'xl/worksheets/sheet{i}.xml' for i in changed_sheets}
 with zipfile.ZipFile(basebook) as a,zipfile.ZipFile(book) as b:
  assert a.namelist()==b.namelist()
  for name in a.namelist():
   if name not in changed_parts:assert a.read(name)==b.read(name),name
  assert b.testzip() is None
  for i in range(1,12):
   for row in ET.fromstring(b.read(f'xl/worksheets/sheet{i}.xml')).iter(N+'row'):
    def column(c):
     n=0
     for ch in re.match('[A-Z]+',c.get('r'))[0]:n=n*26+ord(ch)-64
     return n
    cols=[column(c) for c in row];assert cols==sorted(set(cols))
 holds=list(new['新規掲載保留候補'].values)[5:];assert [r[0] for r in holds]==[f'BR-N-{i:03d}' for i in range(1,15)]
 assert all(r[15] is None and r[16] is None for r in holds)
 changes=list(csv.DictReader((OUT/'changes.csv').open(encoding='utf-8-sig')));assert len(changes)==37
 assert {int(c['店舗No']) for c in changes}=={s['No.'] for s,t in zip(base,data) if s!=t}
 # Only data, version/date and preview metadata may differ; application JS must remain identical.
 def appjs(p):return [x for x in re.findall(r'<script([^>]*)>([\s\S]*?)</script>',p.read_text().replace('伊丹5丁目11-5 Bakery Smile','伊丹5-11-3 Bakery Smile')) if 'application/json' not in x[0]]
 assert appjs(ROOT/'maps/unified-bread-map.html')==appjs(ROOT/m['candidate_html']['path'])
 assert 'disableClusteringAtZoom:14' in (ROOT/m['candidate_html']['path']).read_text()
 links=list(csv.DictReader((OUT/'existing-links.csv').open(encoding='utf-8-sig')));assert len(links)==178 and all(r['取得状態']!='取得結果未確定' for r in links)
 # Source paths are protected against accidental edits in this branch.
 for p in ['maps/unified-bread-map.html','data/bread/manifest.json','data/bread/README.md','data/bread/masters/five-city-master-v1.4.5-20261121.xlsx','data/bread/views/five-city-master-v1.4.4-20261111.csv']:
  assert subprocess.check_output(['git','show',m['baseline_commit']+':'+p],cwd=ROOT)==(ROOT/p).read_bytes(),p
 decisions={r['候補番号']:r for r in csv.DictReader((OUT/'decisions.csv').open(encoding='utf-8-sig'))}
 for cid,no,label in [('BR-D12-051',215,'公式名称確定'),('BR-D12-063',135,'閉店確認済み・履歴維持'),('BR-D12-108',147,'既存掲載確認済み・変更不要'),('BR-D12-109',48,'既存掲載確認済み・変更不要')]:
  row=decisions[cid];assert int(row['店舗No'])==no and row['判定']==label
  assert row['unified_key']==next(r['unified_key'] for r in data if r['No.']==no)
 assert all(r['判定']!='不採用' for r in decisions.values())
 assert next(r for r in data if r['No.']==215)['店名']=='阪急ベーカリー あまがさき阪神店'
 cached=openpyxl.load_workbook(book,data_only=True)
 assert [cached['概要'][f'{col}10'].value for col in 'BCDEF']==[250,15,265,1,266]
 assert {s['No.'] for s in data if s['No.']>263}=={264,265,266}
 assert {s['No.']:s['status'] for s in data if s['No.'] in [243,252]}=={243:'通常掲載',252:'通常掲載'}
 report.update(records=266,public=265,listing_counts=dict(collections.Counter(s['status'] for s in data)),official_links=185,coordinate_points=255,shared_groups=8,shared_records=18,preserved_original_cells=preserved,worksheet_count=11,change_fields=37,changed_stores=20,new_public_ids=[264,265,266],total_candidate_history=14,pending_candidates=11,production_unchanged=True,application_js_unchanged_except_smile_address=True,browser_validation='not_completed',iphone_safari='not_tested')
 (OUT/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()

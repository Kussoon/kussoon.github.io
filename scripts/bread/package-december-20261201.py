import json,pathlib,zipfile,xml.etree.ElementTree as ET,copy,csv,hashlib,collections
ROOT=pathlib.Path(__file__).resolve().parents[2];O=ROOT/'data/bread/reviews/20261201'
N='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}';ET.register_namespace('',N[1:-1])
src=ROOT/'data/bread/masters/five-city-master-v1.4.5-20261121.xlsx';target=O/'five-city-master-v1.4.6-candidate-20261201.xlsx'
edits=json.loads((O/'workbook-edits.json').read_text())
with zipfile.ZipFile(src) as original,zipfile.ZipFile('/tmp/bread-artifact-export.xlsx') as generated:
 names=[s.get('name') for s in ET.fromstring(original.read('xl/workbook.xml')).find(N+'sheets')]
 ss=[]
 if 'xl/sharedStrings.xml' in generated.namelist():ss=list(ET.fromstring(generated.read('xl/sharedStrings.xml')))
 newparts={}
 for idx,name in enumerate(names,1):
  items=[e for e in edits if e['sheet']==name]
  if not items:continue
  path=f'xl/worksheets/sheet{idx}.xml';root=ET.fromstring(original.read(path));sd=root.find(N+'sheetData');rows={int(r.get('r')):r for r in sd};cells={c.get('r'):c for r in sd for c in r}
  authored={c.get('r'):c for c in ET.fromstring(generated.read(path)).iter(N+'c')}
  # Graft only Artifact-authored values; retain original style IDs, untouched cells and native parts.
  for e in items:
   a=e['cell'];rno=int(''.join(filter(str.isdigit,a)));c=copy.deepcopy(authored[a]);old=cells.get(a)
   if c.get('t')=='s':
    si=copy.deepcopy(ss[int(c.find(N+'v').text)]);si.tag=N+'is';c.remove(c.find(N+'v'));c.set('t','inlineStr');c.append(si)
   if old is not None:
    if old.get('s') is not None:c.set('s',old.get('s'))
    else:c.attrib.pop('s',None)
   else:
    tmpl=cells.get(e.get('copy',''))
    if tmpl is not None and tmpl.get('s') is not None:c.set('s',tmpl.get('s'))
    else:c.attrib.pop('s',None)
   row=rows.get(rno)
   if row is None:row=ET.SubElement(sd,N+'row',{'r':str(rno)});rows[rno]=row
   if old is not None:row.remove(old)
   row.append(c);cells[a]=c
  def col(c):
   n=0
   for x in ''.join(filter(str.isalpha,c.get('r'))):n=n*26+ord(x)-64
   return n
  for row in sd:row[:]=sorted(row,key=col)
  sd[:]=sorted(sd,key=lambda r:int(r.get('r')))
  maxrow=max(rows);maxcol=max(col(c) for c in cells.values());letter=''
  while maxcol:maxcol,z=divmod(maxcol-1,26);letter=chr(65+z)+letter
  dim=root.find(N+'dimension')
  if dim is not None:dim.set('ref',f'A1:{letter}{maxrow}')
  af=root.find(N+'autoFilter')
  if af is not None:
   ref=af.get('ref');end=ref.split(':')[-1];oldlast=int(''.join(filter(str.isdigit,end)))
   if maxrow>oldlast:af.set('ref',ref.split(':')[0]+':'+''.join(filter(str.isalpha,end))+str(maxrow))
  newparts[path]=ET.tostring(root,encoding='utf-8',xml_declaration=True)
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as out:
  for info in original.infolist():out.writestr(info,newparts.get(info.filename,original.read(info.filename)))
import re
h=(ROOT/'maps/unified-bread-map.html').read_text()
data=json.loads(re.search(r'<script id="bread-data" type="application/json">([\s\S]*?)</script>',h)[1])
by={s['No.']:s for s in data}
for c in csv.DictReader((O/'changes.csv').open(encoding='utf-8-sig')):
 s=by[int(c['店舗No'])];key=c['項目']
 if key.startswith('public_display.'):s['public_display'][key.split('.')[1]]=c['変更後']
 else:s[key]=float(c['変更後']) if key in ['緯度','経度'] else c['変更後']
data.extend(json.loads((O/'new-stores.json').read_text()))
import re
h=re.sub(r'(<script id="bread-data" type="application/json">)[\s\S]*?(</script>)',lambda m:m[1]+json.dumps(data,ensure_ascii=False,separators=(',',':'))+m[2],h)
h=h.replace('<meta name="color-scheme"', '<meta name="robots" content="noindex,nofollow,noarchive">\n<meta name="color-scheme"',1).replace('<link rel="canonical" href="https://kussoon.com/maps/unified-bread-map.html">','')
h=h.replace('Version 1.3.13','Version 1.3.14（検証版・未承認）').replace('2026年11月11日（データ更新）','2026年12月1日（一部情報更新）').replace('データ更新日：2026-11-11','監査基準日：2026-12-01。一部情報の更新であり、全店の当日営業確認ではありません')
h=h.replace('パン屋262件','パン屋265件').replace('通常掲載245件、参考候補17件','通常掲載250件、参考候補15件').replace('伊丹5丁目11-5 Bakery Smile','伊丹5-11-3 Bakery Smile')
h=h.replace('<p class="subtitle">','<p>12月監査の検証版です。掲載変更案は未承認です。</p><p class="subtitle">',1)
preview=ROOT/'v2/verification/bread-integration/20261201/index.html';preview.write_text(h)
with (O/'five-city-master-v1.4.6-candidate-20261201.csv').open('w',encoding='utf-8-sig',newline='') as f:
 fields=list(data[0]);writer=csv.DictWriter(f,fieldnames=fields,lineterminator="\n");writer.writeheader();writer.writerows({k:json.dumps(v,ensure_ascii=False,separators=(',',':')) if isinstance(v,(dict,list)) else v for k,v in s.items()} for s in data)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
base_manifest=json.loads((ROOT/'data/bread/manifest.json').read_text());counts=dict(collections.Counter(s['status'] for s in data))
manifest=dict(schema_version=1,adoption_status='candidate_unapproved',audit_date='2026-12-01',baseline_commit='c862e3dde9b5df5553d4bf016d96d9d1975257f3',approved_baseline=base_manifest['approved_master'],candidate_master=dict(version='1.4.6-candidate',path=str(target.relative_to(ROOT)),sha256=sha(target),record_count=266,public_count=265,listing_counts=counts,worksheets=names),candidate_csv=dict(path=str((O/'five-city-master-v1.4.6-candidate-20261201.csv').relative_to(ROOT)),sha256=sha(O/'five-city-master-v1.4.6-candidate-20261201.csv')),candidate_html=dict(version='1.3.14-preview',path=str(preview.relative_to(ROOT)),sha256=sha(preview)),official_links=dict(before=178,after=185),new_public_ids=[264,265,266],production_manifest_changed=False,production_html_changed=False,formal_master_changed=False)
(O/'manifest.candidate.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('Packaged candidate workbook, HTML, CSV, manifest')

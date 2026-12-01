import fs from 'node:fs/promises';
import {FileBlob, SpreadsheetFile} from '@oai/artifact-tool';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=process.argv.find(x=>x.startsWith('--root='))?.slice(7)||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const wb=await SpreadsheetFile.importXlsx(await FileBlob.load(root+'/data/bread/masters/five-city-master-v1.4.5-20261121.xlsx'));
console.log((await wb.inspect({kind:'sheet',include:'id,name',maxChars:2000})).ndjson);
await fs.writeFile('/tmp/bread-before.png',new Uint8Array(await (await wb.render({sheetName:'概要',range:'A1:F10',scale:1.2})).arrayBuffer()));
if(process.argv.includes('--inspect')) process.exit(0);
const edits=JSON.parse(await fs.readFile(root+'/data/bread/reviews/20261201/workbook-edits.json','utf8'));
for(const e of edits){const s=wb.worksheets.getItem(e.sheet);const r=s.getRange(e.cell);if(e.copy)r.copyFrom(s.getRange(e.copy),'all');if(e.formula)r.formulas=[[e.formula]];else r.values=[[e.value]];}
wb.recalculate();
console.log((await wb.inspect({kind:'table',range:'概要!A1:F10',include:'values,formulas',tableMaxRows:10,tableMaxCols:6,maxChars:3000})).ndjson);
console.log((await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#NUM!|#SPILL!',options:{useRegex:true,maxResults:20},maxChars:1000})).ndjson);
await fs.writeFile('/tmp/bread-after.png',new Uint8Array(await (await wb.render({sheetName:'概要',range:'A1:F10',scale:1.2})).arrayBuffer()));
await (await SpreadsheetFile.exportXlsx(wb)).save('/tmp/bread-artifact-export.xlsx');

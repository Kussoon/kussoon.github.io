#!/usr/bin/env node
// Read-only audit: references to the /v2/ URL prefix from files outside v2.
// This report is not proof that any V2 file can be deleted.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const allow = new Set(['.html', '.htm', '.js', '.cjs', '.mjs', '.jsx', '.ts', '.tsx', '.css', '.json', '.md', '.txt', '.xml', '.yml', '.yaml', '.py', '.sh', '.csv']);
const files = execFileSync('git', ['ls-files', '-z'], { maxBuffer: 10 * 1024 * 1024 }).toString('utf8').split('\0').filter(Boolean);
let scanned = 0, skippedLarge = [], skippedBinary = [], matches = [], byClass = {};
for (const file of files) {
  if (file.startsWith('v2/') || !allow.has(path.extname(file).toLowerCase())) continue;
  const stat = fs.statSync(file);
  if (stat.size > 16 * 1024 * 1024) { skippedLarge.push({path: file, bytes: stat.size}); continue; }
  const bytes = fs.readFileSync(file);
  if (bytes.includes(0)) { skippedBinary.push(file); continue; }
  scanned++;
  const txt = bytes.toString('utf8');
  let lineNo = 0;
  for (const line of txt.split(/\r?\n/)) {
    lineNo++;
    // Exclude accidental "/v2/" byte sequences inside inline base64 fonts/images.
    const checked = line.replace(/data:[^,\s"'<>]*;base64,[A-Za-z0-9+/=]+/gi, '[inline-base64-data]');
    const pattern = /\/v2\/|(?:\.\.\/)+v2\/|(?:^|[ "'(\t])v2\//gi;
    let match;
    while ((match = pattern.exec(checked)) !== null) {
      // Some legacy HTML embeds multi-megabyte base64 strings outside data: URIs.
      // A V2-like substring surrounded by 48 base64 characters is encoded data, not a URL.
      const left = checked.slice(Math.max(0, match.index - 48), match.index);
      const right = checked.slice(match.index + match[0].length, match.index + match[0].length + 48);
      if (left.length === 48 && right.length === 48 && /^[A-Za-z0-9+/=]+$/.test(left) && /^[A-Za-z0-9+/=]+$/.test(right)) continue;
      const scope = file.startsWith('.github/') ? 'ci' : file.startsWith('scripts/') ? 'dev-script' : /\.(?:md|txt|csv)$/i.test(file) ? 'documentation' : 'site';
      byClass[scope] = (byClass[scope] || 0) + 1;
      const start = Math.max(0, match.index - 80);
      matches.push({file, line: lineNo, scope, matched: match[0], text: checked.slice(start, match.index + 280)});
    }
  }
}
const report = {
  description: 'Static, read-only scan. Dynamic refs and external sites may escape detection. No deletion authorized.',
  totalTracked: files.length,
  scanned,
  skippedLarge,
  skippedBinary,
  byClass,
  matches
};
const target = process.argv[2] || 'v2-dependency-audit.json';
fs.writeFileSync(target, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({totalTracked:files.length,scanned,skippedLarge,skippedBinary,matchLines:matches.length,referencedFiles:new Set(matches.map(m => m.file)).size,byClass,target}));
for (const m of matches.filter(x => x.scope === 'site').slice(0, 80)) {
  console.log('SITE_REF ' + m.file + ':' + m.line + ' ' + m.text.trim().slice(0, 220));
}

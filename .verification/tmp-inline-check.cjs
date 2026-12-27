const fs = require('fs');
const path = require('path');
const dir = 'public/documents';
const hits = [];
let cleanHtml = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.html'))) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  if (/<script/i.test(s)) continue;
  cleanHtml += 1;
  const m = s.match(/\son[a-z]+\s*=\s*['"]/gi);
  if (m) hits.push(f + ' :: ' + [...new Set(m.map((x) => x.trim().toLowerCase()))].join(','));
}
console.log('non-script html files:', cleanHtml, 'with inline handlers:', hits.length);
for (const h of hits) console.log(h);

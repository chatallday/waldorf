const fs = require('fs');
const content = fs.readFileSync('src/data/contentRegistry.ts', 'utf8');

// Better approach: find all publisher entries by looking for category: 'Publishers'
// Match from { to the next },  handling multi-line
const pubEntries = [];
// Find all positions of "category: 'Publishers'"
let searchPos = 0;
while (true) {
    const catIdx = content.indexOf("category: 'Publishers'", searchPos);
    if (catIdx === -1) break;
    
    // Find the opening brace before this category
    let braceStart = content.lastIndexOf('{', catIdx);
    // Find the closing brace after this category
    let braceEnd = content.indexOf('}', catIdx);
    
    const entry = content.substring(braceStart, braceEnd + 1);
    
    // Extract id, title, filePath
    const idMatch = entry.match(/id:\s*'([^']+)'/);
    const titleMatch = entry.match(/title:\s*'([^']+)'/);
    const urlMatch = entry.match(/filePath:\s*'([^']+)'/);
    
    if (idMatch && titleMatch && urlMatch) {
        pubEntries.push({ id: idMatch[1], title: titleMatch[1], url: urlMatch[1] });
    }
    
    searchPos = braceEnd + 1;
}

console.log('=== PUBLISHERS (' + pubEntries.length + ' entries) ===');
for (const p of pubEntries) {
    console.log(p.title + ' — ' + p.url);
}

// Verify all 14 expected URLs
const expectedUrls = [
    'https://steinerbooks.org',
    'https://www.hawthornpress.com',
    'https://www.waldorfpublications.org/',
    'https://www.waldorfpublications.org/collections/wecan-publications',
    'https://www.wynstonespress.com/',
    'https://www.rudolfsteinerpress.com/',
    'https://steinerbooks.org/collections/lindisfarne',
    'https://michaelmaspress.com/',
    'https://www.jamieyorkpress.com/',
    'https://rsarchive.org',
    'http://editora.com.br',
    'http://antroposofica.com.ar',
    'https://editorialrudolfsteiner.com',
    'https://paudedamasc.com'
];

console.log('\n=== URL VERIFICATION ===');
let allMatch = true;
for (const url of expectedUrls) {
    const found = pubEntries.some(p => p.url === url);
    if (!found) {
        console.log('MISSING URL: ' + url);
        allMatch = false;
    }
}
console.log('All 14 URLs present:', allMatch);
console.log('Publisher count matches 14:', pubEntries.length === 14);
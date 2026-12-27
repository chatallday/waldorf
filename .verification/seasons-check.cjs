const fs = require('fs');
const content = fs.readFileSync('src/data/contentRegistry.ts', 'utf8');

const items = [];
const regex = /\{ id: '([^']+)', title: '([^']+)', .*?category: '([^']+)', .*?topicTags: \[([^\]]+)\](?:.*?tags: \[([^\]]+)\])?/gs;
let match;
while ((match = regex.exec(content)) !== null) {
    const [, id, title, category, topicTags, tags] = match;
    const allTags = topicTags.split(',').map(t => t.trim().replace(/'/g, '')).concat(
        tags ? tags.split(',').map(t => t.trim().replace(/'/g, '')) : []
    );
    if (allTags.some(t => t.toLowerCase().includes('season') || t.toLowerCase().includes('nature table'))) {
        items.push({ id, title, category, tags: allTags });
    }
}

console.log('Items with Season/Nature Table tags (' + items.length + '):');
for (const item of items) {
    console.log('  - ' + item.title + ' (category: ' + item.category + ')');
    console.log('    tags: ' + item.tags.join(', '));
}
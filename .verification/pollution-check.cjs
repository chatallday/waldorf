const fs = require('fs');
const content = fs.readFileSync('src/data/contentRegistry.ts', 'utf8');
const rp = fs.readFileSync('src/components/ResourcesPanel.tsx', 'utf8');

// Parse contentRegistry items
const items = [];
const regex = /\{ id: '([^']+)', title: '([^']+)', .*?category: '([^']+)', .*?topicTags: \[([^\]]+)\](?:.*?tags: \[([^\]]+)\])?/gs;
let match;
while ((match = regex.exec(content)) !== null) {
    const [, id, title, category, topicTags, tags] = match;
    items.push({
        id,
        title,
        category,
        topicTags: topicTags.split(',').map(t => t.trim().replace(/'/g, '')),
        tags: tags ? tags.split(',').map(t => t.trim().replace(/'/g, '')) : []
    });
}

// Parse search tags
const searchTagsRegex = /'([^']+)': \[([^\]]+)\]/g;
const searchTags = {};
while ((match = searchTagsRegex.exec(rp)) !== null) {
    const [, cat, tags] = match;
    searchTags[cat] = tags.split(',').map(t => t.trim().replace(/'/g, ''));
}

// Check pollution for specific categories
const categoriesToCheck = ['festivals-celebrations', 'storytelling-puppetry', 'handwork', 'woodwork', 'seasons-nature-tables'];
const badItems = {
    'festivals-celebrations': ['Waldorf Summer Camps', 'Publishers'],
    'storytelling-puppetry': ['Wynstones Press'],
    'handwork': ['Hawthorn Press', 'Waldorf Chalkboard Art'],
    'woodwork': ['Hawthorn Press']
};

for (const cat of categoriesToCheck) {
    const tags = searchTags[cat] || [];
    const tagsLower = tags.map(t => t.toLowerCase());
    const matching = items.filter(item => {
        const itemTags = [
            item.category.toLowerCase(),
            ...item.topicTags.map(t => t.toLowerCase()),
            ...item.tags.map(t => t.toLowerCase())
        ];
        return tagsLower.some(tag => itemTags.includes(tag));
    });
    
    console.log('\n=== ' + cat + ' (' + matching.length + ' items) ===');
    for (const item of matching) {
        console.log('  - ' + item.title + ' (category: ' + item.category + ')');
    }
    
    // Check for bad items
    const badForCat = badItems[cat] || [];
    for (const bad of badForCat) {
        const found = matching.some(item => item.title === bad);
        if (found) {
            console.log('  ⚠️ POLLUTANT FOUND: ' + bad);
        }
    }
}
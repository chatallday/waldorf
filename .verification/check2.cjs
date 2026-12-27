const fs = require('fs');
const content = fs.readFileSync('src/components/ResourcesPanel.tsx', 'utf8');
const tags = ['festivals-celebrations', 'storytelling-puppetry', 'handwork', 'woodwork', 'seasons-nature-tables'];
for (const tag of tags) {
    const regex = new RegExp("'" + tag + "': \\[[^\\]]+\\]");
    const match = content.match(regex);
    console.log(tag + ':', match ? match[0] : 'NOT FOUND');
}
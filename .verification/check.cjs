const fs = require('fs');
const content = fs.readFileSync('src/data/contentRegistry.ts', 'utf8');

// R1: Teacher Training Guide in Adult Education
const r1 = content.includes("category: 'Adult Education and Training'") && content.includes("Waldorf Teacher Training Guide.html");
console.log('R1 (Teacher Training Guide in Adult Ed):', r1);

// R2: Subject Specialists dual-tagged
const globalMatch = content.includes("category: 'Global Resources'") && content.includes("Waldorf Subject Specialists Worldwide.html");
const adultMatch = content.includes("category: 'Adult Education and Training'") && content.includes("Waldorf Subject Specialists Worldwide.html");
console.log('R2a (Subject Specialists in Global Resources):', globalMatch);
console.log('R2b (Subject Specialists in Adult Education):', adultMatch);

// R3: Publishers count
const pubMatches = content.match(/category: 'Publishers'/g);
console.log('R3 (Publisher count):', pubMatches ? pubMatches.length : 0);

// R4: Anthroposophic Medicine search tags
const rp = fs.readFileSync('src/components/ResourcesPanel.tsx', 'utf8');
const amMatch = rp.match(/'anthroposophic-medicine': \[([^\]]+)\]/);
console.log('R4 (Anthroposophic Medicine tags):', amMatch ? amMatch[1] : 'NOT FOUND');

// R4b: Check that the four items don't have Anthroposophic Medicine in their tags
const badItems = ['activities-healthy-balance', 'activities-healthy-balance-2', 'nutrition', 'creative-speech-specialists'];
for (const item of badItems) {
    const itemRegex = new RegExp("id: '" + item + "'.*?tags: \\[([^\\]]*)\\]", 's');
    const itemMatch = content.match(itemRegex);
    if (itemMatch) {
        const tags = itemMatch[1];
        const hasAnthro = tags.toLowerCase().includes('anthroposophic medicine');
        console.log('R4b (' + item + ' has Anthroposophic Medicine tag):', hasAnthro);
    } else {
        console.log('R4b (' + item + '): no tags field found');
    }
}
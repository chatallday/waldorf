const fs = require('fs');

const files = [
  'src/App.tsx',
  'src/components/ResourcesPanel.tsx',
  'src/components/ArticleViewer.tsx',
  'src/components/AboutModalContent.tsx',
  'src/components/EnhancedDirectory.tsx',
  'src/components/ProfilePanel.tsx',
  'src/components/GlobalSearchBar.tsx',
  'src/components/InstagramHandlesViewer.tsx',
  'src/components/WaldorfReadingGuide.tsx',
];

const banned = /(bg-(green|amber|indigo|blue|yellow|orange|purple|violet|emerald|teal|cyan|lime|sky|fuchsia|pink|slate)-\d+|bg-\[#(?:fdf0d0|fdfaf2|edf2f8|f5f5f5|e8f4e8|dce8f5|e8ede4|b0c4d8|6772e5|1a2d1d|080c0b|fbf9f4)\]|bg-gold-pale|bg-sage\/15|bg-white|bg-black|bg-sage-dark|text-coral|text-sage-dark)/i;

let bannedHits = 0;
for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    if (banned.test(line)) {
      console.log('BANNED ' + file + ':' + (index + 1) + ': ' + line.trim());
      bannedHits += 1;
    }
  });
}
console.log('BANNED_SURFACE_HITS=' + bannedHits);

const css = fs.readFileSync('src/index.css', 'utf8');
const cssTokens = {};
for (const match of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
  cssTokens[match[1]] = match[2];
}
console.log('SURFACE_TOKENS cream=' + cssTokens.cream + ' cream-soft=' + cssTokens['cream-soft'] + ' beige=' + cssTokens.beige + ' beige-deep=' + cssTokens['beige-deep']);
console.log('CSS_GREEN_YELLOW_HEX_HITS=' + ['#dce8f5', '#fdf0d0', '#e8ede4', '#edf2f8', '#fdfaf2', '#fbf9f4'].filter(hex => css.toLowerCase().includes(hex)).length);

const registry = fs.readFileSync('src/data/contentRegistry.ts', 'utf8');
const resources = fs.readFileSync('src/components/ResourcesPanel.tsx', 'utf8');
const app = fs.readFileSync('src/App.tsx', 'utf8');
const guide = JSON.parse(fs.readFileSync('src/data/waldorfReadingGuide.json', 'utf8'));
let guideBooks = 0;
for (const section of guide) {
  for (const key of Object.keys(section)) {
    if (Array.isArray(section[key])) guideBooks += section[key].length;
  }
}
console.log('I1_teacher_training=' + registry.includes('Waldorf Teacher Training Guide.html'));
console.log('I1_subject_specialists=' + registry.includes('Waldorf Subject Specialists Worldwide.html'));
console.log('I1_young_women_bee=' + registry.includes('waldorf-beeswax-candles') + ' seasonal=' + registry.includes("category: 'Seasonal Craft'"));
console.log('I1_adult_education=' + registry.includes("category: 'Adult Education and Training'") + ' clothing=' + registry.includes("category: 'Clothing and Dress Up'"));
console.log('I1_native_guide_wired=' + resources.includes('WaldorfReadingGuide') + ' books_condition=' + resources.includes("selectedCategoryId === 'books-reading-lists'") + ' sections=' + guide.length + ' books=' + guideBooks);
console.log('I1_back_handler=' + app.includes('setSelectedDocument(null); setActiveView(\'resources\');'));

const contrastPairs = [
  ['#2a2a2a', '#fdfbf7', 4.5], ['#2a2a2a', '#f2ece4', 4.5],
  ['#4a4a4a', '#fdfbf7', 4.5], ['#4a4a4a', '#f2ece4', 4.5],
  ['#3a6b3e', '#fdfbf7', 4.5], ['#3a6b3e', '#f2ece4', 4.5],
  ['#6b4f32', '#fdfbf7', 4.5], ['#6b4f32', '#f2ece4', 4.5],
  ['#98741f', '#fdfbf7', 3.0], ['#98741f', '#f2ece4', 3.0],
  ['#b91c1c', '#fdfbf7', 4.5], ['#b91c1c', '#f2ece4', 4.5],
  ['#ffffff', '#3a6b3e', 4.5], ['#ffffff', '#5a7c4e', 4.5], ['#ffffff', '#8b6f52', 4.5], ['#ffffff', '#6b4f32', 4.5],
  ['#5a5a5a', '#fdfbf7', 4.5], ['#5a5a5a', '#f2ece4', 4.5],
];
function luminance(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function ratio(fg, bg) {
  let a = luminance(fg), b = luminance(bg);
  if (a < b) [a, b] = [b, a];
  return (a + 0.05) / (b + 0.05);
}
let contrastFails = 0;
for (const [fg, bg, threshold] of contrastPairs) {
  const value = ratio(fg, bg);
  if (value < threshold) {
    contrastFails += 1;
    console.log('CONTRAST_FAIL ' + fg + ' on ' + bg + ' = ' + value.toFixed(2) + ' (threshold ' + threshold + ')');
  }
}
console.log('CONTRAST_FAILS=' + contrastFails);

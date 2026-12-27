const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = process.cwd();
function transpileLoad(relPath) {
  const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'require', 'module', '__filename', '__dirname', js)(
    mod.exports, require, mod,
    path.join(ROOT, relPath), path.dirname(path.join(ROOT, relPath))
  );
  return mod.exports;
}
function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else out.push(p);
  }
  return out;
}

let failures = 0;
function check(name, condition, detail) {
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : ''));
  if (!condition) failures += 1;
}

const tsFiles = walk(path.join(ROOT, 'src')).filter((f) => /\.(ts|tsx)$/.test(f));

// R4a: every target=_blank anchor must have rel containing noopener and noreferrer.
const anchorProblems = [];
let anchorTargetBlankCount = 0;
for (const file of tsFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const relFile = file.replace(/\\/g, '/').replace(ROOT.replace(/\\/g, '/') + '/', '');
  const anchors = text.match(/<a\b[\s\S]*?>/g) || [];
  for (const tag of anchors) {
    if (/target=["'_]?_blank|target:\s*["']_blank/.test(tag)) {
      anchorTargetBlankCount += 1;
      const hasNoopener = /rel\s*=\s*(?:\{[^}]*)?[^>]*noopener/.test(tag);
      const hasNoreferrer = /rel\s*=\s*(?:\{[^}]*)?[^>]*noreferrer/.test(tag);
      if (!hasNoopener || !hasNoreferrer) {
        anchorProblems.push(`${relFile}: ${tag.replace(/\s+/g, ' ').slice(0, 180)}`);
      }
    }
  }
}
check('r4a.allTargetBlankAnchorsSafe', anchorProblems.length === 0, `targetBlankAnchors=${anchorTargetBlankCount}; problems=${anchorProblems.join(' | ') || '0'}`);

// R4a: every window.open call must use _blank plus noopener,noreferrer.
const windowOpenProblems = [];
let windowOpenCount = 0;
for (const file of tsFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const relFile = file.replace(/\\/g, '/').replace(ROOT.replace(/\\/g, '/') + '/', '');
  const calls = text.match(/window\.open\([\s\S]*?\);/g) || [];
  for (const call of calls) {
    windowOpenCount += 1;
    const hasNoopener = /noopener/.test(call);
    const hasNoreferrer = /noreferrer/.test(call);
    if (!hasNoopener || !hasNoreferrer) {
      windowOpenProblems.push(`${relFile}: ${call.replace(/\s+/g, ' ').slice(0, 180)}`);
    }
  }
}
check('r4a.allWindowOpenSafe', windowOpenProblems.length === 0, `windowOpenCalls=${windowOpenCount}; problems=${windowOpenProblems.join(' | ') || '0'}`);

const living = fs.readFileSync(path.join(ROOT, 'src/components/LivingPanel.tsx'), 'utf8');
check('r4a.livingPanelTwoAnchorsPatched', (living.match(/target="_blank"\s+rel="noopener noreferrer"/g) || []).length === 2 && !/rel="noreferrer"/.test(living), 'LivingPanel target="_blank" + rel="noopener noreferrer" x2');
const mentor = fs.readFileSync(path.join(ROOT, 'src/components/MentorPanel.tsx'), 'utf8');
check('r4a.mentorWindowOpenPatched', /window\.open\(upgradeModalUrl, '_blank', 'noopener,noreferrer'\);/.test(mentor), 'MentorPanel.tsx window.open upgradeModalUrl');

// R4b: affiliate and card handlers
const guide = fs.readFileSync(path.join(ROOT, 'src/components/WaldorfReadingGuide.tsx'), 'utf8');
check('r4b.readingGuideAffiliateSafe', /<a[\s\S]*?href=\{link\}[\s\S]*?target="_blank"[\s\S]*?rel=\{isUrl \? 'noopener noreferrer' : 'sponsored noopener noreferrer'\}/.test(guide) && !/setActiveView/.test(guide) && /amazonLink\(asinOrUrl, ''\)/.test(guide), 'Amazon/website anchors new tab + noopener noreferrer; no setActiveView');
check('r4b.readingGuideNoNestedCardClick', !/onClick/.test(guide), 'card wrapper has no onClick; anchor click cannot bubble to card handler');

const docsView = fs.readFileSync(path.join(ROOT, 'src/components/PublicDocumentsView.tsx'), 'utf8');
check('r4b.publicDocsQuarantinedAnchorSafe', /document\.isQuarantined[\s\S]*?<a[\s\S]*?target="_blank"[\s\S]*?rel="noopener noreferrer"/.test(docsView), 'quarantined HTML anchor safe new tab');
check('r4b.publicDocsInternalCardsInApp', /event\.preventDefault\(\);[\s\S]*?onOpenDocument\(document\);/.test(docsView) && !/setActiveView/.test(docsView), 'internal cards preventDefault + onOpenDocument; no setActiveView');

const panel = fs.readFileSync(path.join(ROOT, 'src/components/ResourcesPanel.tsx'), 'utf8');
const resOpenCalls = panel.match(/window\.open\([^;]*\);/g) || [];
check('r4b.resourcesPanelAllWindowOpenSafe', resOpenCalls.length === 4 && resOpenCalls.every((c) => /'noopener,noreferrer'/.test(c)), `calls=${resOpenCalls.length}`);
check('r4b.resourcesPanelCardHandlersNoHomeReset', /onClick: \(\) => handleItemClick\(item\)/.test(panel) && !/setActiveView\('home'\)/.test(panel) && !/setActiveView\("home"\)/.test(panel), 'tiles/cards call handleItemClick; no home reset');
const app = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
const homeSets = app.split(/\r?\n/).filter((l) => /setActiveView\(['"]home['"]\)/.test(l));
check('r4b.appDocumentsRouteInApp', /view === 'documents' && data\?\.filePath[\s\S]*?setActiveView\('documents'\)/.test(app) && /onBack=\{\(\) => \{ setSelectedDocument\(null\); setActiveView\('resources'\); \}\}/.test(app), 'documents route + back to resources');

// R5: banned phrase / variants absent in src + public
const banned = /wild[\s\-_]*(?:of|ov|off)[\s\-_]*(?:be|bee)(?:e|s)?|is\s+a\s+seasonal\s+craft/i;
const allPublic = walk(path.join(ROOT, 'public'));
const scanFiles = [...tsFiles, ...allPublic];
const bannedHits = [];
for (const file of scanFiles) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (banned.test(line)) {
      bannedHits.push(`${path.relative(ROOT, file).replace(/\\/g, '/')}:${idx + 1}`);
    }
  });
}
check('r5.bannedPhraseAbsentSrcAndPublic', bannedHits.length === 0, `hits=${bannedHits.length}${bannedHits.length ? ' :: ' + bannedHits.slice(0, 5).join(', ') : ''}`);
const wf = fs.readFileSync(path.join(ROOT, 'src/services/workflowService.ts'), 'utf8');
const teable = fs.readFileSync(path.join(ROOT, 'src/services/teableService.ts'), 'utf8');
check('r5.remoteMappersNoBannedCopy', !banned.test(wf) && !banned.test(teable), 'workflowService.ts + teableService.ts clean');

// Category simulation identical to panel filtering
const registry = transpileLoad('src/data/contentRegistry.ts');
const localResources = registry.getLocalResources().map((r) => ({ ...r, tags: r.tags || [], isSupplier: r.isSupplier || false }));
const articleResources = localResources.filter((r) => r.contentType === 'article');
const localArticles = registry.getLocalArticles();
const existingIds = new Set(articleResources.map((r) => r.id));
const articles = [...articleResources, ...localArticles.filter((a) => !existingIds.has(a.id))];
const allItems = [...localResources, ...articles];
const tagsBlock = panel.match(/const CATEGORY_SEARCH_TAGS: Record<string, string\[\]> = \{([\s\S]*?)\n\};/);
const categoryTags = {};
const re = /'([^']+)':\s*\[([^\]]*)\]/g;
let m;
while ((m = re.exec(tagsBlock[1]))) {
  categoryTags[m[1]] = m[2].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
}
function filterCategory(catId) {
  const searchTagsLower = (categoryTags[catId] || []).map((t) => t.toLowerCase());
  return allItems.filter((item) => {
    const itemTags = [
      item.category.toLowerCase(),
      ...(item.topicTags || []).map((t) => t.toLowerCase()),
      ...(item.searchAliases || []).map((t) => t.toLowerCase()),
      ...(item.tags || []).map((t) => t.toLowerCase()),
    ];
    return searchTagsLower.some((tag) => itemTags.includes(tag));
  });
}
const cats = ['festivals-celebrations', 'seasonal-craft', 'seasons-nature-tables', 'handwork', 'art-supplies', 'toys-furniture-suppliers'];
const counts = {};
const catIds = {};
for (const cat of cats) {
  const raw = filterCategory(cat);
  const unique = [...new Set(raw.map((i) => i.id))];
  counts[cat] = { rawCount: raw.length, uniqueCount: unique.length };
  catIds[cat] = unique;
}
const expectedFest = ['festivals', 'poems-for-buttercup', 'waldorf-beeswax-candles'];
const expectedSeasonal = ['festivals', 'hawthorn-press', 'pdf-waldorf-summer-camps', 'waldorf-beeswax-candles', 'wecan-publications', 'wynstones-press'];
check('r5.festivalsCountAndIds', counts['festivals-celebrations'].uniqueCount === 3 && expectedFest.every((id) => catIds['festivals-celebrations'].includes(id)) && catIds['festivals-celebrations'].every((id) => expectedFest.includes(id)), JSON.stringify(catIds['festivals-celebrations']));
check('r5.seasonalCraftCountAndIds', counts['seasonal-craft'].uniqueCount === 6 && expectedSeasonal.every((id) => catIds['seasonal-craft'].includes(id)) && catIds['seasonal-craft'].every((id) => expectedSeasonal.includes(id)), JSON.stringify(catIds['seasonal-craft']));
check('r5.seasonsNatureTablesCount', counts['seasons-nature-tables'].uniqueCount === 0, JSON.stringify(catIds['seasons-nature-tables']));
check('r5.adjacentCategoriesPreserved', counts.handwork.uniqueCount === 9 && counts['art-supplies'].uniqueCount === 10 && counts['toys-furniture-suppliers'].uniqueCount === 38, `handwork=${counts.handwork.uniqueCount} art=${counts['art-supplies'].uniqueCount} toys=${counts['toys-furniture-suppliers'].uniqueCount}`);

const candles = [...registry.getAllResources(), ...registry.getAllArticles()].find((x) => x.id === 'waldorf-beeswax-candles');
check('r5.beeswaxCandlesEntryAndTagsIntact', Boolean(candles) && candles.category === 'Seasonal Craft' && candles.tags && candles.tags.includes('Seasonal Craft') && candles.topicTags && candles.topicTags.includes('seasonal craft') && candles.filePath === '/documents/Waldorf_Beeswax_Candles.html', `tags=${JSON.stringify(candles && candles.tags)}`);
check('r5.seasonalCraftSearchTagsIntact', JSON.stringify(categoryTags['seasonal-craft']) === JSON.stringify(['Seasonal Craft', 'Seasonal', 'Crafts', 'Beeswax', 'Candles']), JSON.stringify(categoryTags['seasonal-craft']));

console.log('R5_COUNTS=' + JSON.stringify(counts));
console.log('R5_FESTIVAL_IDS=' + JSON.stringify(catIds['festivals-celebrations']));
console.log('R5_SEASONAL_IDS=' + JSON.stringify(catIds['seasonal-craft']));
console.log('R5_SEASONS_IDS=' + JSON.stringify(catIds['seasons-nature-tables']));
console.log('SEG4_FAILURES=' + failures);
process.exit(failures === 0 ? 0 : 1);

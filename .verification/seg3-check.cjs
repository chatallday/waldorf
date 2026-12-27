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
    mod.exports,
    require,
    mod,
    path.join(ROOT, relPath),
    path.dirname(path.join(ROOT, relPath))
  );
  return mod.exports;
}

let failures = 0;
function check(name, condition, detail) {
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : ''));
  if (!condition) failures += 1;
}

const registry = transpileLoad('src/data/contentRegistry.ts');
const allResources = registry.getAllResources();
const allArticles = registry.getAllArticles();
const resourceIds = allResources.map((r) => r.id);
const articleIds = allArticles.map((a) => a.id);
const allIds = [...resourceIds, ...articleIds];
const duplicateIds = allIds.filter((id, i) => allIds.indexOf(id) !== i);

const suppliers = allResources.filter((r) => r.isSupplier === true);
const supplierIds = suppliers.map((r) => r.id);
const byCategory = {};
for (const s of suppliers) byCategory[s.category] = (byCategory[s.category] || 0) + 1;

check('suppliers.count', suppliers.length === 40, `total=${suppliers.length}`);
check('suppliers.uniqueIds', new Set(supplierIds).size === supplierIds.length, `unique=${new Set(supplierIds).size}`);
check('suppliers.noRegistryDuplicateIds', duplicateIds.length === 0, duplicateIds.join(',') || '0 duplicates');
check('suppliers.categories', byCategory.Toys === 19 && byCategory['Art Supplies'] === 9 && byCategory.Furniture === 12, JSON.stringify(byCategory));
check('suppliers.ostheimerIndividual', suppliers.some((s) => s.id === 'supplier-ostheimer' && s.title === 'Ostheimer' && s.filePath === 'https://ostheimer.de'), 'supplier-ostheimer');
check('suppliers.grimmsIndividual', suppliers.some((s) => s.id === 'supplier-grimms' && /Grimm/.test(s.title) && s.filePath === 'https://www.grimms.eu'), 'supplier-grimms');
check('suppliers.allTagged', suppliers.every((s) => Array.isArray(s.tags) && s.tags.includes('Supplier')), `tagged=${suppliers.filter((s) => s.tags && s.tags.includes('Supplier')).length}`);
check('suppliers.haveDescription', suppliers.every((s) => typeof s.description === 'string' && s.description.length > 10), 'all non-empty');
check('suppliers.filePathsVerified', suppliers.every((s) => /^https:\/\//.test(s.filePath) || (s.filePath === '/documents/Toys_Art_Supplies_and_Creative_Play.html' && fs.existsSync(path.join(ROOT, 'public', 'documents', 'Toys_Art_Supplies_and_Creative_Play.html')))), '40/40');

const toyPdf = allResources.find((r) => r.id === 'pdf-toy-furniture-makers');
const woodPdf = allResources.find((r) => r.id === 'pdf-wood-furniture-makers');
check('pdf.toyDirectoriesPreserved', Boolean(toyPdf) && Boolean(woodPdf) && toyPdf.filePath === '/documents/Waldorf_Toy_Furniture_Makers_Worldwide.pdf' && woodPdf.filePath === '/documents/Waldorf_Wood_Furniture_Makers_Worldwide.pdf', 'both PDF entries present');
check('pdf.woodworkTagsPreserved', Boolean(toyPdf && toyPdf.tags && toyPdf.tags.includes('Woodwork')) && Boolean(woodPdf && woodPdf.tags && woodPdf.tags.includes('Woodwork')), `toy=${JSON.stringify(toyPdf && toyPdf.tags)} wood=${JSON.stringify(woodPdf && woodPdf.tags)}`);

const wf = fs.readFileSync(path.join(ROOT, 'src/services/workflowService.ts'), 'utf8');
const panel = fs.readFileSync(path.join(ROOT, 'src/components/ResourcesPanel.tsx'), 'utf8');
check('mapping.interfaceFields', /export interface WaldorfResource \{[\s\S]*?tags\?: string\[\];[\s\S]*?isSupplier\?: boolean;/.test(wf), 'WaldorfResource tags/isSupplier');
const localMapCount = (wf.match(/tags: r\.tags \|\| \[\], isSupplier: r\.isSupplier \|\| false/g) || []).length;
check('mapping.localResourceBranches', localMapCount === 2, `branches=${localMapCount}`);
check('mapping.articleCategoryMapping', /tags: a\.tags \|\| \[\], isSupplier: a\.isSupplier \|\| false/.test(wf) && /tags: article\.tags \|\| \[\], isSupplier: article\.isSupplier \|\| false/.test(wf), 'article mappings');
check('panel.supplierCatalogCategories', /selectedCategoryId === 'toys-furniture-suppliers'[\s\S]*?selectedCategoryId === 'art-supplies'[\s\S]*?selectedCategoryId === 'woodwork'/.test(panel), 'toys/furniture, art supplies, woodwork');
check('panel.squareTileAspectRatio', /renderSupplierTile[\s\S]*?aspect-square/.test(panel), 'renderSupplierTile uses aspect-square');
check('panel.tileGrid', /grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3/.test(panel), 'responsive square tile grid');
check('panel.booksStructuredCard', /renderCatalogResourceCard[\s\S]*?text-red-700 font-serif[\s\S]*?text-earth-strong/.test(panel), 'Books typography path');
check('panel.supplierAndGuideSplit', /supplierItems = paginatedItems\.filter\(item => item\.isSupplier\)/.test(panel) && /guideItems = paginatedItems\.filter\(item => !item\.isSupplier\)/.test(panel), 'tiles + guide cards');
check('panel.pageSizeCatalog', /const pageSize = isSupplierCatalogCategory \? 100 : PAGE_SIZE;/.test(panel) && /showingStart/.test(panel), 'pagination intact');
check('panel.localHtmlRoutesInApp', /item\.fileLink\.endsWith\('\.html'\) && \(item\.contentType === 'article' \|\| resolvedDocument\)/.test(panel), 'source guide clicks resolve to manifest/ArticleViewer');
check('panel.supplierClickExternalSafe', /window\.open\(item\.fileLink, '_blank', 'noopener,noreferrer'\)/.test(panel) && !/setActiveView\('home'\)/.test(panel), 'external tiles safe, no home reset');

// Exact local runtime simulation of workflowService.getResources()/getArticles() -> ResourcesPanel allItems
const localResources = registry.getLocalResources().map((r) => ({
  ...r,
  tags: r.tags || [],
  isSupplier: r.isSupplier || false,
}));
const articleResources = localResources.filter((r) => r.contentType === 'article');
const localArticles = registry.getLocalArticles();
const existingIds = new Set(articleResources.map((r) => r.id));
const articles = [...articleResources, ...localArticles.filter((a) => !existingIds.has(a.id))];
const allItems = [...localResources, ...articles];

const tagsBlock = panel.match(/const CATEGORY_SEARCH_TAGS: Record<string, string\[\]> = \{([\s\S]*?)\n\};/);
if (!tagsBlock) throw new Error('CATEGORY_SEARCH_TAGS not found');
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
const categoryResults = {};
for (const cat of ['toys-furniture-suppliers', 'art-supplies', 'woodwork', 'festivals-celebrations', 'seasonal-craft', 'seasons-nature-tables']) {
  const items = filterCategory(cat);
  categoryResults[cat] = {
    rawCount: items.length,
    uniqueIds: new Set(items.map((i) => i.id)).size,
    supplierIds: items.filter((i) => i.isSupplier).map((i) => i.id),
    ids: [...new Set(items.map((i) => i.id))],
  };
}
check('category.toysFurnitureHasTiles', categoryResults['toys-furniture-suppliers'].supplierIds.includes('supplier-ostheimer') && categoryResults['toys-furniture-suppliers'].supplierIds.includes('supplier-grimms') && categoryResults['toys-furniture-suppliers'].supplierIds.length === 32, `supplierTiles=${categoryResults['toys-furniture-suppliers'].supplierIds.length} uniqueIds=${categoryResults['toys-furniture-suppliers'].uniqueIds}`);
check('category.artSuppliesHasTiles', categoryResults['art-supplies'].supplierIds.length === 9 && categoryResults['art-supplies'].supplierIds.includes('supplier-stockmar'), `supplierTiles=${categoryResults['art-supplies'].supplierIds.length} uniqueIds=${categoryResults['art-supplies'].uniqueIds}`);
check('category.woodworkHasFurniture', categoryResults.woodwork.supplierIds.length === 13 && categoryResults.woodwork.ids.includes('pdf-toy-furniture-makers') && categoryResults.woodwork.ids.includes('pdf-wood-furniture-makers'), `supplierTiles=${categoryResults.woodwork.supplierIds.length} uniqueIds=${categoryResults.woodwork.uniqueIds}`);

console.log('CATEGORY_COUNTS=' + JSON.stringify(Object.fromEntries(Object.entries(categoryResults).map(([k, v]) => [k, { rawCount: v.rawCount, uniqueIds: v.uniqueIds, supplierTiles: v.supplierIds.length }]))));
console.log('SUPPLIER_CATEGORIES=' + JSON.stringify(byCategory));
console.log('SEG3_FAILURES=' + failures);
process.exit(failures === 0 ? 0 : 1);

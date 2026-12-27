const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ts = require('typescript');

const ROOT = process.cwd();
const audit = JSON.parse(fs.readFileSync(path.join(ROOT, '.verification', 'manifest-audit.json'), 'utf8'));
const manifestSrc = fs.readFileSync(path.join(ROOT, 'src/data/publicDocuments.ts'), 'utf8');

// Load the generated TS manifest without emitting files by transpiling in memory.
const transpiled = ts.transpileModule(manifestSrc, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const manifestModule = { exports: {} };
new Function('exports', 'require', 'module', '__filename', '__dirname', transpiled)(
  manifestModule.exports,
  require,
  manifestModule,
  path.join(ROOT, 'src/data/publicDocuments.ts'),
  path.join(ROOT, 'src/data')
);
const manifest = manifestModule.exports;

let failures = 0;
function check(name, condition, detail) {
  if (condition) {
    console.log('PASS ' + name + (detail ? ' :: ' + detail : ''));
  } else {
    failures += 1;
    console.log('FAIL ' + name + (detail ? ' :: ' + detail : ''));
  }
}
function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

const publicDir = path.join(ROOT, 'public', 'documents');
const distDir = path.join(ROOT, 'dist', 'documents');
const publicFiles = fs.readdirSync(publicDir, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name);
const distFiles = fs.existsSync(distDir)
  ? fs.readdirSync(distDir, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name)
  : [];
const publicSet = new Set(publicFiles);
const distSet = new Set(distFiles);

// 1. Inventory and deletion check
const extCount = {};
for (const name of publicFiles) {
  const ext = path.extname(name).toLowerCase();
  extCount[ext] = (extCount[ext] || 0) + 1;
}
check('inventory.publicTotal', publicFiles.length === audit.inventory.totalFiles && publicFiles.length === 183, `${publicFiles.length} files`);
check('inventory.html', extCount['.html'] === 125, `html=${extCount['.html'] || 0}`);
check('inventory.pdf', extCount['.pdf'] === 25, `pdf=${extCount['.pdf'] || 0}`);
check('inventory.publicSetMatchesAudit', audit.entries.every((e) => publicSet.has(e.name)), `${audit.entries.length} audited names present`);
check('inventory.distMirror', [...publicSet].every((name) => distSet.has(name)) && distSet.size === publicSet.size, `public=${publicFiles.length} dist=${distFiles.length}`);

// 2. Scope / exclusions
const docs = manifest.PUBLIC_DOCUMENTS;
const docNames = new Set(docs.map((d) => d.filename));
const excluded = manifest.EXCLUDED_NATIVE_GUIDE_FILES;
const expectedNames = audit.entries
  .filter((e) => (e.ext === '.html' || e.ext === '.pdf') && !excluded.includes(e.name))
  .map((e) => e.name);
check('scope.count', docs.length === 148, `entries=${docs.length}`);
check('scope.htmlPdfCounts', docs.filter((d) => d.extension === 'html').length === 123 && docs.filter((d) => d.extension === 'pdf').length === 25,
  `html=${docs.filter((d) => d.extension === 'html').length} pdf=${docs.filter((d) => d.extension === 'pdf').length}`);
check('scope.exactInScopeSet', docs.length === expectedNames.length && expectedNames.every((n) => docNames.has(n)) && docNames.size === expectedNames.length,
  `expected=${expectedNames.length}`);
check('scope.excludedGuidesAbsent', Array.isArray(excluded) && excluded.length === 2 &&
  excluded.includes('Waldorf Reading Guide Full.html') && excluded.includes('Waldorf Reading Guide Full 2.html') &&
  excluded.every((n) => !docNames.has(n)) && excluded.every((n) => publicSet.has(n) && distSet.has(n)),
  excluded.join(' | '));
const nonDocExts = new Set(['.jpeg', '.jpg', '.pages', '.png', '.txt', '.md', '.json', '.xml', '.docx']);
const nonDocFiles = publicFiles.filter((n) => nonDocExts.has(path.extname(n).toLowerCase()));
check('scope.nonDocumentAssetsExcludedIntact', nonDocFiles.length === 33 && nonDocFiles.every((n) => !docNames.has(n)) && nonDocFiles.every((n) => publicSet.has(n)),
  `nonDoc=${nonDocFiles.length}`);

// 3. URL encoding + audit parity
const auditByName = new Map(audit.entries.map((e) => [e.name, e]));
const encodingMismatches = docs.filter((d) => {
  const a = auditByName.get(d.filename);
  return !a || d.encodedPath !== a.encodedPath || d.encodedPath !== '/documents/' + encodeURIComponent(d.filename);
});
let decodeMismatches = 0;
for (const d of docs) {
  try {
    if (decodeURIComponent(d.encodedPath) !== '/documents/' + d.filename) decodeMismatches += 1;
  } catch {
    decodeMismatches += 1;
  }
}
check('encoding.exactAuditMatch', encodingMismatches.length === 0, `checked=${docs.length}`);
check('encoding.roundTrip', decodeMismatches === 0, `mismatches=${decodeMismatches}`);
const unsafeInScope = docs.filter((d) => /[ #?&]/.test(d.encodedPath) || /[^\x00-\x7F]/.test(d.encodedPath));
check('encoding.noRawUnsafeChars', unsafeInScope.length === 0, `unsafeRemaining=${unsafeInScope.length}`);
const spaceDoc = docs.find((d) => d.filename === 'Main lesson 1 .html');
const ampDoc = docs.find((d) => d.filename === 'Wool & Handwork Supplies — A Waldorf Buying Guide.html');
const parenDoc = docs.find((d) => d.filename === 'handwork-in-waldorf-education_10 (1).html');
const emDashDoc = docs.find((d) => d.filename.includes('preferred intro'));
check('encoding.samples',
  spaceDoc && spaceDoc.encodedPath === '/documents/Main%20lesson%201%20.html' &&
  ampDoc && ampDoc.encodedPath === '/documents/Wool%20%26%20Handwork%20Supplies%20%E2%80%94%20A%20Waldorf%20Buying%20Guide.html' &&
  emDashDoc && emDashDoc.encodedPath.includes('%E2%80%94') &&
  parenDoc && parenDoc.encodedPath === '/documents/handwork-in-waldorf-education_10%20(1).html',
  'spaces/&/non-ASCII/parentheses');
check('encoding.singleSegment', docs.every((d) => d.encodedPath.startsWith('/documents/') && d.encodedPath.slice('/documents/'.length).indexOf('/') === -1),
  'no nested slashes');

// 4. Case-collision safety (Linux deployment)
const lowerAll = new Map();
for (const name of publicFiles) {
  const key = name.toLowerCase();
  if (!lowerAll.has(key)) lowerAll.set(key, []);
  lowerAll.get(key).push(name);
}
const collisions = [...lowerAll.values()].filter((g) => g.length > 1);
check('case.collisionFree', collisions.length === 0, collisions.length ? JSON.stringify(collisions) : '183 filenames unique case-insensitively');

// 5. File parity, size, hash
const missingPublic = docs.filter((d) => !publicSet.has(d.filename));
const missingDist = docs.filter((d) => !distSet.has(d.filename));
const sizeMismatch = docs.filter((d) => auditByName.get(d.filename) && fs.statSync(path.join(publicDir, d.filename)).size !== auditByName.get(d.filename).size);
const hashMismatch = docs.filter((d) => auditByName.get(d.filename) && sha256File(path.join(publicDir, d.filename)) !== auditByName.get(d.filename).hash);
check('parity.publicFiles', missingPublic.length === 0, `missing=${missingPublic.length}`);
check('parity.distFiles', missingDist.length === 0, `missing=${missingDist.length}`);
check('parity.sizes', sizeMismatch.length === 0, `mismatch=${sizeMismatch.length}`);
check('parity.hashesUnchanged', hashMismatch.length === 0, `mismatch=${hashMismatch.length}`);

// 6. Duplicate group metadata
const groups = manifest.PUBLIC_DOCUMENT_DUPLICATE_GROUPS;
const groupMembers = groups.reduce((n, g) => n + g.files.length, 0);
const groupCopies = groups.reduce((n, g) => n + g.files.length - 1, 0);
const auditGroups = audit.byteIdenticalGroups;
const groupIdsMatch = groups.length === auditGroups.length && groups.every((g, i) => {
  const a = auditGroups[i];
  return a && g.id === 'dup-' + a.hash.slice(0, 12) && g.hash === a.hash && g.size === a.size &&
    g.canonical === a.canonical && JSON.stringify(g.files) === JSON.stringify(a.files);
});
check('duplicates.groupCounts', groups.length === 29 && groupMembers === 83 && groupCopies === 54,
  `groups=${groups.length} members=${groupMembers} copies=${groupCopies}`);
check('duplicates.groupsMatchAudit', groupIdsMatch, `groups=${groups.length}`);
const dupMetaMismatch = docs.filter((d) => {
  const group = groups.find((g) => g.files.includes(d.filename));
  if (!group) return d.duplicateGroupId !== null || d.duplicateCount !== 1 || d.isByteIdenticalCopy;
  return d.duplicateGroupId !== group.id || d.duplicateCount !== group.files.length ||
    d.isByteIdenticalCopy !== (d.filename !== group.canonical) ||
    d.duplicateOf !== (d.filename !== group.canonical ? group.canonical : null);
});
check('duplicates.entryMetadata', dupMetaMismatch.length === 0, `checked=${docs.length}`);
check('duplicates.allCopiesVisibleByDefault', docs.length === 148 && manifest.PUBLIC_DOCUMENT_STATS.byteIdenticalCopies === 54,
  'manifest retains all 54 byte-identical copies');

// 7. Script quarantine + safe viewer set
const quarantined = docs.filter((d) => d.isQuarantined);
const scriptHtmlInScope = docs.filter((d) => d.extension === 'html' && d.scriptCount > 0);
const cleanHtml = docs.filter((d) => d.extension === 'html' && d.viewerRisk === 'clean');
const scriptList = manifest.SCRIPT_BEARING_HTML_FILES_IN_FOLDER;
const criticalScriptNames = [
  'index.html', 'index_14.html', 'index_15.html', 'index_16.html', 'index_28.html',
  'waldorf-path-waitlist.html',
  'the_waldorf_path_directory.html', 'the_waldorf_path_directory 1.html', 'the_waldorf_path_directory_37.html', 'the_waldorf_path_directory_39.html',
  'waldorf_directory.html', 'waldorf_directory_1.html', 'waldorf_directory_2.html', 'waldorf_directory_3.html',
  'waldorf_directory_english_1.html', 'waldorf_directory_english_2.html', 'waldorf_directorio_espanol_1.html',
  'preferred intro - The Waldorf Path — A Curated Directory for Waldorf Living.html',
];
check('quarantine.flagMatchesScripts', quarantined.length === 29 && quarantined.every((d) => d.hasScript && d.extension === 'html' && d.scriptCount > 0) &&
  scriptHtmlInScope.every((d) => d.isQuarantined && d.hasScript && !d.safeForInAppViewer) &&
  docs.filter((d) => d.hasScript && !d.isQuarantined).length === 0,
  `quarantined=${quarantined.length} scriptHtmlInScope=${scriptHtmlInScope.length}`);
check('quarantine.all31InFolderList', scriptList.length === 31 && scriptList.includes('Waldorf Reading Guide Full.html') &&
  scriptList.includes('Waldorf Reading Guide Full 2.html') && scriptHtmlInScope.every((d) => scriptList.includes(d.filename)),
  `list=${scriptList.length}`);
check('quarantine.criticalScriptDocs', criticalScriptNames.every((n) => {
  const d = docs.find((x) => x.filename === n);
  return d && d.isQuarantined && scriptList.includes(n);
}), `${criticalScriptNames.length}/${criticalScriptNames.length}`);
check('viewer.safeSet', cleanHtml.length === 6 && cleanHtml.every((d) => d.safeForInAppViewer) &&
  docs.filter((d) => d.extension === 'pdf').every((d) => d.safeForInAppViewer && d.viewerRisk === 'none' && !d.isQuarantined) &&
  docs.filter((d) => d.safeForInAppViewer).length === 119,
  `cleanHtml=${cleanHtml.length} safeTotal=${docs.filter((d) => d.safeForInAppViewer).length} clean=${cleanHtml.map((d) => d.filename).join(', ')}`);

// 8. Resolver behavior (runtime, actual generated TS functions)
const resolve = manifest.resolvePublicDocumentPath;
const safePdf = resolve('/documents/Waldorf_Handwork_Checklist_2.pdf');
const quarantinedDoc = resolve('/documents/index.html');
const excludedRaw = resolve('/documents/Waldorf Reading Guide Full.html');
const excludedEncoded = resolve('/documents/Waldorf%20Reading%20Guide%20Full%202.html');
const rawSpaceAmp = resolve('/documents/Wool & Handwork Supplies — A Waldorf Buying Guide.html');
const preferred = resolve('/documents/preferred intro - The Waldorf Path — A Curated Directory for Waldorf Living.html');
const rawParen = resolve('/documents/handwork-in-waldorf-education_10 (1).html');
const external = resolve('https://example.com/foo.html');
const unknown = resolve('/documents/not-real.html');
check('resolver.safePdf', safePdf && !safePdf.isQuarantined && !safePdf.isExcludedFromAllDocuments && safePdf.encodedPath === '/documents/Waldorf_Handwork_Checklist_2.pdf',
  JSON.stringify(safePdf));
check('resolver.quarantinedInScope', quarantinedDoc && quarantinedDoc.isQuarantined && !quarantinedDoc.isExcludedFromAllDocuments, JSON.stringify(quarantinedDoc));
check('resolver.excludedGuidesQuarantined',
  excludedRaw && excludedRaw.isQuarantined && excludedRaw.isExcludedFromAllDocuments && excludedRaw.encodedPath === '/documents/Waldorf%20Reading%20Guide%20Full.html' &&
  excludedEncoded && excludedEncoded.isQuarantined && excludedEncoded.isExcludedFromAllDocuments && excludedEncoded.encodedPath === '/documents/Waldorf%20Reading%20Guide%20Full%202.html',
  `${excludedRaw && excludedRaw.encodedPath} | ${excludedEncoded && excludedEncoded.encodedPath}`);
check('resolver.rawEncoding',
  rawSpaceAmp && rawSpaceAmp.encodedPath === '/documents/Wool%20%26%20Handwork%20Supplies%20%E2%80%94%20A%20Waldorf%20Buying%20Guide.html' &&
  preferred && preferred.isQuarantined && preferred.encodedPath === '/documents/preferred%20intro%20-%20The%20Waldorf%20Path%20%E2%80%94%20A%20Curated%20Directory%20for%20Waldorf%20Living.html' &&
  rawParen && rawParen.encodedPath === '/documents/handwork-in-waldorf-education_10%20(1).html',
  `${rawSpaceAmp && rawSpaceAmp.encodedPath} | ${rawParen && rawParen.encodedPath}`);
check('resolver.unknownAndExternalNull', external === null && unknown === null, 'null for external/unknown');

// 9. Source wiring and safety checks
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const resources = read('src/components/ResourcesPanel.tsx');
const pubView = read('src/components/PublicDocumentsView.tsx');
const reading = read('src/components/WaldorfReadingGuide.tsx');
const search = read('src/components/GlobalSearchBar.tsx');
const article = read('src/components/ArticleViewer.tsx');
const app = read('src/App.tsx');

check('books.tabsIsolation',
  resources.includes("const [booksView, setBooksView] = useState<'guide' | 'all-documents'>('guide')") &&
  resources.includes('isBooksSpecialView') &&
  resources.includes("'Reading Guide'") && resources.includes("'All Documents'") &&
  resources.includes('PublicDocumentsView') && resources.includes('onOpenDocument: handlePublicDocumentClick') &&
  resources.includes('isBooksSpecialView ? null : filterBar') &&
  resources.includes('!isBooksSpecialView && React.createElement') &&
  /renderFallbackView = \(\) => \{[\s\S]{0,120}if \(selectedCategoryId\) return null;/.test(resources),
  'All Documents tab only inside books-reading-lists view; filter/pagination/fallback hidden');
check('books.clickRouting',
  resources.includes('resolvePublicDocumentPath') &&
  resources.includes('if (resolvedDocument?.isQuarantined)') &&
  resources.includes("window.open(resolvedDocument.encodedPath, '_blank', 'noopener,noreferrer')") &&
  resources.includes("onNavigate('documents', { filePath: resolvedDocumentPath, title: resolvedDocumentTitle })") &&
  resources.includes("onNavigate('documents', { filePath: document.encodedPath, title: document.title })"),
  'safe docs -> onNavigate documents; quarantined -> safe new tab');
check('publicView.cardsAndToggle',
  pubView.includes('useState(true)') &&
  pubView.includes('PUBLIC_DOCUMENTS.filter((document) => !document.isByteIdenticalCopy)') &&
  pubView.includes('role="switch"') && pubView.includes('aria-checked={showByteIdenticalCopies}') &&
  pubView.includes('data-doc-filename={document.filename}') &&
  pubView.includes('data-doc-quarantined="true"') && pubView.includes('data-doc-quarantined="false"') &&
  /target="_blank"[\s\S]{0,120}rel="noopener noreferrer"[\s\S]{0,260}data-doc-quarantined="true"/.test(pubView) &&
  /data-doc-quarantined="false"[\s\S]{0,260}event\.preventDefault\(\)[\s\S]{0,120}onOpenDocument\(document\)/.test(pubView),
  '148 cards default visible; toggle hides copies in view only; safe docs call onOpenDocument; quarantined new tab');
check('r2.typography',
  /<h3[^>]*text-ink[^>]*>[\s\S]{0,200}text-ink mr-2[\s\S]{0,100}\{section\.t\}/.test(reading) &&
  /<h4[^>]*text-red-700[^>]*>\{title\}<\/h4>/.test(reading) &&
  /text-xs italic text-earth-strong mb-2">\{author\}/.test(reading) &&
  /<p[^>]*text-sm italic text-ink mb-4">\{section\.l\}/.test(reading) &&
  resources.includes("React.createElement('h4', { className: 'font-semibold text-red-700 font-serif text-base line-clamp-2' }, item.title)") &&
  resources.includes("React.createElement('h3', { className: 'text-lg font-serif text-ink font-semibold mb-3 border-b border-border/40 pb-2' }, tag)") &&
  resources.includes("item.description && React.createElement('p', { className: 'text-sm text-earth-strong line-clamp-2 mb-2' }, item.description)"),
  'red book titles, earth-strong subtitles/descriptions, black category headings');
check('r2.externalLinks',
  reading.includes("rel={isUrl ? 'noopener noreferrer' : 'sponsored noopener noreferrer'}"),
  'Amazon affiliate rel has noopener noreferrer');

const expandedStart = search.indexOf('const runExpandedKeywordSearch = useCallback');
const searchStart = search.indexOf('const search = useCallback');
const expandedBlock = expandedStart >= 0 && searchStart > expandedStart ? search.slice(expandedStart, searchStart) : '';
const mergeStart = search.indexOf('const mergeAIResults = useCallback');
const keywordStart = search.indexOf('const runKeywordSearch = useCallback');
const mergeBlock = mergeStart >= 0 && keywordStart > mergeStart ? search.slice(mergeStart, keywordStart) : '';
check('search.quarantineAllPaths',
  expandedBlock.includes('resolvePublicDocumentPath(doc.url)') &&
  expandedBlock.includes('if (resolvedDocument?.isQuarantined) continue;') &&
  expandedBlock.includes('navigateData: resolvedDocument ? resolvedDocument.encodedPath : doc.url') &&
  mergeBlock.includes('resolvePublicDocumentPath(doc.url)') &&
  mergeBlock.includes('if (resolvedDocument?.isQuarantined) continue;') &&
  mergeBlock.includes('navigateData: resolvedDocument ? resolvedDocument.encodedPath : doc.url') &&
  search.includes('const resolvedDocument = resolvePublicDocumentPath(result.navigateData);') &&
  search.includes("window.open(resolvedDocument.encodedPath, '_blank', 'noopener,noreferrer')"),
  'main expanded search, AI merge, and handleSelect guard');

check('articleViewerFallbackAndBack',
  article.includes('const isPdf = isPdfPath(filePath);') &&
  article.includes('fetch(filePath)') &&
  article.includes('<iframe') && article.includes('sandbox="allow-same-origin allow-scripts"') &&
  article.includes('setRetryKey(k => k + 1)') && article.includes('onClick={onBack}') &&
  article.includes('pdfUrl={filePath}') &&
  app.includes('onBack={() => { setSelectedDocument(null); setActiveView(\'resources\'); }}') &&
  app.includes("setSelectedDocument({ filePath: data.filePath, title: data.title || 'Article' });"),
  'PDF iframe, HTML fetch/srcDoc fallback, retry, back -> resources');

// Every target=_blank anchor and window.open call in src must include noopener + noreferrer.
const srcFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) srcFiles.push(full);
  }
}
walk(path.join(ROOT, 'src'));
const linkIssues = [];
for (const file of srcFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const anchors = [...text.matchAll(/target=["']_blank["']/g)];
  for (const m of anchors) {
    const windowText = text.slice(Math.max(0, m.index - 260), Math.min(text.length, m.index + 520));
    if (!windowText.includes('noopener') || !windowText.includes('noreferrer')) {
      linkIssues.push(path.relative(ROOT, file) + ' target=_blank missing rel');
    }
  }
  const opens = [...text.matchAll(/window\.open\(/g)];
  for (const m of opens) {
    const lineEnd = text.indexOf('\n', m.index);
    const stmt = text.slice(m.index, lineEnd < 0 ? text.length : lineEnd);
    if (!stmt.includes('noopener') || !stmt.includes('noreferrer')) {
      linkIssues.push(path.relative(ROOT, file) + ' window.open missing noopener/noreferrer: ' + stmt.trim());
    }
  }
}
const segment2LinkFiles = new Set([
  'src/components/ResourcesPanel.tsx',
  'src/components/WaldorfReadingGuide.tsx',
  'src/components/PublicDocumentsView.tsx',
  'src/components/GlobalSearchBar.tsx',
  'src/components/ArticleViewer.tsx',
  'src/App.tsx',
]);
const segment2LinkIssues = linkIssues.filter((issue) => [...segment2LinkFiles].some((f) => issue.startsWith(f)));
const baselineLinkIssues = linkIssues.filter((issue) => !segment2LinkIssues.includes(issue));
check('links.segment2ExternalSafety', segment2LinkIssues.length === 0,
  segment2LinkIssues.length ? segment2LinkIssues.join(' ; ') : `${segment2LinkFiles.size} Segment 2 link files clean`);
console.log('INFO links.outOfScopeBaseline=' + baselineLinkIssues.length +
  (baselineLinkIssues.length ? ' :: ' + baselineLinkIssues.join(' ; ') : ''));

// Category drift note: duplicate music-instruments exists in baseline HEAD (out of Segment 2 scope); verify untouched count.
const musicCatMatches = resources.match(/\{ id: 'music-instruments'/g) || [];
console.log('INFO category.musicInstrumentsDefinitions=' + musicCatMatches.length + ' (pre-existing duplicate in HEAD; outside Segment 2 scope)');

console.log('SEG2_FAILURES=' + failures);
process.exit(failures === 0 ? 0 : 1);

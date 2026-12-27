const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = process.cwd();
const DOCS = path.join(ROOT, 'public', 'documents');
const DIST_DOCS = path.join(ROOT, 'dist', 'documents');

const files = fs.readdirSync(DOCS, { withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => e.name)
  .sort();

const extCounts = {};
for (const name of files) {
  const ext = path.extname(name).toLowerCase() || '(none)';
  extCounts[ext] = (extCounts[ext] || 0) + 1;
}

const documents = files.filter((name) => /\.(html|pdf)$/i.test(name));
const nonDocuments = files.filter((name) => !/\.(html|pdf)$/i.test(name));

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function normalizeStem(name) {
  return path.basename(name, path.extname(name))
    .toLowerCase()
    .replace(/\s*\(\d+\)\s*$/g, '')
    .replace(/_\d+$/g, '')
    .replace(/[_\-\s]+/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .trim();
}

function normalizeTitleFromName(name) {
  return path.basename(name, path.extname(name))
    .replace(/_\d+$/g, '')
    .replace(/\s*\(\d+\)\s*$/g, '')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function htmlInfo(name) {
  const full = path.join(DOCS, name);
  const text = fs.readFileSync(full, 'utf8');
  const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
  const bodyMatch = text.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch ? bodyMatch[1] : text;
  const bodyNoScript = body.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const bodyText = bodyNoScript.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim().toLowerCase();
  const scriptMatches = text.match(/<script\b/gi) || [];
  const fixedMatches = text.match(/position\s*:\s*fixed/gi) || [];
  const bgMatches = [...text.matchAll(/background(?:-color)?\s*:\s*([^;}"'\r\n]+)/gi)].map((m) => m[1].trim());
  const bgAttrMatches = [...text.matchAll(/bgcolor\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => m[1].trim());
  const hardcodedBg = [...bgMatches, ...bgAttrMatches].filter((v) => !/^(transparent|inherit|none|initial|unset|var\()/i.test(v));
  return {
    title,
    bodyText,
    bodyTextHash: sha256(Buffer.from(bodyText)),
    scriptCount: scriptMatches.length,
    fixedCount: fixedMatches.length,
    hardcodedBg,
  };
}

const registrySource = fs.readFileSync(path.join(ROOT, 'src', 'data', 'contentRegistry.ts'), 'utf8');
const registryPaths = [...registrySource.matchAll(/filePath:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
const registryDocNames = new Set(
  registryPaths
    .filter((p) => p.startsWith('/documents/'))
    .map((p) => decodeURIComponent(p.slice('/documents/'.length)))
);

const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'waldorfReadingGuide.json'), 'utf8'));
const guideSections = guide.map((s) => ({ id: s.id, n: s.n, t: s.t, l: s.l, books: s.b.map((b) => b[0]) }));
const guideBookTitles = guide.flatMap((s) => s.b.map((b) => ({ section: s.t, title: b[0], author: b[1] })));

const distFiles = fs.existsSync(DIST_DOCS) ? new Set(fs.readdirSync(DIST_DOCS)) : null;
const publicSet = new Set(files);

const entries = documents.map((name) => {
  const full = path.join(DOCS, name);
  const buf = fs.readFileSync(full);
  const ext = path.extname(name).toLowerCase();
  const info = ext === '.html' ? htmlInfo(name) : null;
  return {
    name,
    ext,
    size: buf.length,
    hash: sha256(buf),
    encodedPath: '/documents/' + encodeURIComponent(name),
    spaces: name.includes(' '),
    nonAscii: [...name].some((ch) => ch.charCodeAt(0) > 127),
    reserved: /[#?%&+\[\]]/.test(name),
    apostrophe: name.includes("'"),
    parentheses: /[()]/.test(name),
    normalizedStem: normalizeStem(name),
    normalizedTitle: normalizeTitleFromName(name),
    registryReferenced: registryDocNames.has(name),
    publicExact: publicSet.has(name),
    distExact: distFiles ? distFiles.has(name) : null,
    info,
  };
});

const caseMap = new Map();
for (const name of files) {
  const lower = name.toLowerCase();
  if (!caseMap.has(lower)) caseMap.set(lower, []);
  caseMap.get(lower).push(name);
}
const caseCollisions = [...caseMap.values()].filter((g) => g.length > 1);

const hashGroups = new Map();
for (const entry of entries) {
  if (!hashGroups.has(entry.hash)) hashGroups.set(entry.hash, []);
  hashGroups.get(entry.hash).push(entry);
}
const byteIdenticalGroups = [...hashGroups.values()].filter((g) => g.length > 1);

function canonicalSort(a, b) {
  if (a.registryReferenced !== b.registryReferenced) return a.registryReferenced ? -1 : 1;
  const aDup = /_\d+(?=\.)|\(\d+\)/.test(a.name) ? 1 : 0;
  const bDup = /_\d+(?=\.)|\(\d+\)/.test(b.name) ? 1 : 0;
  if (aDup !== bDup) return aDup - bDup;
  return a.name.localeCompare(b.name);
}
for (const g of byteIdenticalGroups) {
  g.sort(canonicalSort);
  g.forEach((e, i) => {
    e.byteGroupCanonical = i === 0;
    e.byteGroupSize = g.length;
    e.byteGroupKey = g[0].hash.slice(0, 12);
  });
}
for (const entry of entries) {
  if (entry.byteGroupSize === undefined) {
    entry.byteGroupCanonical = true;
    entry.byteGroupSize = 1;
  }
}

const stemGroups = new Map();
for (const entry of entries) {
  if (!stemGroups.has(entry.normalizedStem)) stemGroups.set(entry.normalizedStem, []);
  stemGroups.get(entry.normalizedStem).push(entry);
}
const stemNearGroups = [...stemGroups.values()].filter((g) => g.length > 1);

const bodyGroups = new Map();
for (const entry of entries) {
  if (!entry.info) continue;
  if (!bodyGroups.has(entry.info.bodyTextHash)) bodyGroups.set(entry.info.bodyTextHash, []);
  bodyGroups.get(entry.info.bodyTextHash).push(entry);
}
const bodyNearGroups = [...bodyGroups.values()].filter((g) => g.length > 1);

const guideOverlaps = [];
for (const entry of entries) {
  const hay = `${entry.name} ${entry.info ? entry.info.title : ''}`.toLowerCase();
  let sectionMatch = null;
  let bookMatch = null;
  for (const s of guideSections) {
    if (hay.includes(s.t.toLowerCase()) || hay.includes(s.id.toLowerCase())) {
      sectionMatch = s.t;
      break;
    }
  }
  for (const book of guideBookTitles) {
    const normalized = book.title.toLowerCase().trim();
    if (normalized.length >= 12 && hay.includes(normalized)) {
      bookMatch = `${book.section}: ${book.title}`;
      break;
    }
  }
  if (sectionMatch || bookMatch || /reading[_\-\s]?guide|waldorf[_\-]?reading|book(s)?[_\-]?list/i.test(entry.name)) {
    guideOverlaps.push({
      name: entry.name,
      sectionMatch,
      bookMatch,
      bodyMatchesBook: entry.info ? guideBookTitles.filter((b) => b.title.length >= 12 && entry.info.bodyText.includes(b.title.toLowerCase())).slice(0, 5) : [],
    });
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  inventory: {
    totalFiles: files.length,
    html: files.filter((n) => /\.html$/i.test(n)).length,
    pdf: files.filter((n) => /\.pdf$/i.test(n)).length,
    nonDocumentCount: nonDocuments.length,
    extCounts,
    documents,
    nonDocuments,
  },
  urlSafety: {
    spaces: entries.filter((e) => e.spaces).map((e) => e.name),
    nonAscii: entries.filter((e) => e.nonAscii).map((e) => e.name),
    reserved: entries.filter((e) => e.reserved).map((e) => e.name),
    apostrophe: entries.filter((e) => e.apostrophe).map((e) => e.name),
    parentheses: entries.filter((e) => e.parentheses).map((e) => e.name),
    caseCollisions: caseCollisions.map((g) => g),
  },
  serving: {
    inPublic: entries.filter((e) => !e.publicExact).map((e) => e.name),
    notInDistExact: entries.filter((e) => e.distExact === false).map((e) => e.name),
    distExists: distFiles !== null,
  },
  registry: {
    documentRefs: [...registryDocNames].sort(),
    refsMissingFromPublic: [...registryDocNames].filter((n) => !publicSet.has(n)),
    inScopeNotReferenced: entries.filter((e) => !e.registryReferenced).length,
  },
  byteIdenticalGroups: byteIdenticalGroups.map((g) => ({
    hash: g[0].hash,
    size: g[0].size,
    canonical: g[0].name,
    files: g.map((e) => e.name),
  })),
  stemNearGroups: stemNearGroups.map((g) => ({ stem: g[0].normalizedStem, files: g.map((e) => e.name), byteGroupCount: new Set(g.map((e) => e.hash)).size })),
  bodyNearGroups: bodyNearGroups.map((g) => ({ bodyHash: g[0].info.bodyTextHash, files: g.map((e) => e.name), title: g[0].info.title })),
  viewerRisks: entries.filter((e) => e.info && (e.info.scriptCount > 0 || e.info.fixedCount > 0 || e.info.hardcodedBg.length > 0)).map((e) => ({
    name: e.name,
    scriptCount: e.info.scriptCount,
    fixedCount: e.info.fixedCount,
    hardcodedBgSamples: [...new Set(e.info.hardcodedBg)].slice(0, 8),
    hardcodedBgCount: e.info.hardcodedBg.length,
  })),
  nativeGuideOverlaps: guideOverlaps,
  guideSummary: { sections: guideSections.length, books: guideBookTitles.length, sectionTitles: guideSections.map((s) => `${s.n} ${s.t}`) },
  entries: entries.map((e) => ({
    name: e.name,
    ext: e.ext,
    size: e.size,
    hash: e.hash,
    encodedPath: e.encodedPath,
    flags: {
      spaces: e.spaces,
      nonAscii: e.nonAscii,
      reserved: e.reserved,
      apostrophe: e.apostrophe,
      parentheses: e.parentheses,
      registryReferenced: e.registryReferenced,
      distExact: e.distExact,
    },
    normalizedStem: e.normalizedStem,
    byteGroupKey: e.byteGroupKey || null,
    byteGroupSize: e.byteGroupSize,
    byteGroupCanonical: e.byteGroupCanonical,
    html: e.info ? {
      title: e.info.title,
      bodyTextHash: e.info.bodyTextHash,
      scriptCount: e.info.scriptCount,
      fixedCount: e.info.fixedCount,
      hardcodedBg: [...new Set(e.info.hardcodedBg)].slice(0, 8),
    } : null,
  })),
};

fs.writeFileSync(path.join(ROOT, '.verification', 'manifest-audit.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  totalFiles: report.inventory.totalFiles,
  html: report.inventory.html,
  pdf: report.inventory.pdf,
  nonDocumentCount: report.inventory.nonDocumentCount,
  extCounts: report.inventory.extCounts,
  urlSafety: {
    spaces: report.urlSafety.spaces,
    nonAscii: report.urlSafety.nonAscii,
    reserved: report.urlSafety.reserved,
    apostrophe: report.urlSafety.apostrophe,
    parentheses: report.urlSafety.parentheses,
    caseCollisions: report.urlSafety.caseCollisions,
  },
  serving: report.serving,
  registryRefsCount: report.registry.documentRefs.length,
  registryRefsMissing: report.registry.refsMissingFromPublic,
  byteIdenticalGroupCount: report.byteIdenticalGroups.length,
  byteIdenticalFilesCount: report.byteIdenticalGroups.reduce((n, g) => n + g.files.length, 0),
  stemNearGroupCount: report.stemNearGroups.length,
  bodyNearGroupCount: report.bodyNearGroups.length,
  viewerRiskCount: report.viewerRisks.length,
  guideOverlaps: report.nativeGuideOverlaps,
}, null, 2));

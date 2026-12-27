const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const AUDIT_PATH = path.join(ROOT, '.verification', 'manifest-audit.json');
const OUT = path.join(ROOT, 'src', 'data', 'publicDocuments.ts');

const EXCLUDED_NATIVE_GUIDE_FILES = [
  'Waldorf Reading Guide Full.html',
  'Waldorf Reading Guide Full 2.html',
];

function decodeEntities(text) {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&rsquo;/gi, '’')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&eacute;/gi, 'é')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanTitle(text) {
  if (!text) return '';
  const noTags = text.replace(/<[^>]+>/g, ' ');
  return decodeEntities(noTags).replace(/^["'“”]+|["'“”]+$/g, '').trim();
}

function humanizeFilename(name) {
  const ext = path.extname(name);
  const base = path.basename(name, ext)
    .replace(/_\d+$/g, '')
    .replace(/\s*\(\d+\)\s*$/g, '')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return base
    .split(' ')
    .map((w) => (w.length <= 3 && /^[A-Z0-9]+$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
    .replace(/\bWaldorf\b/gi, 'Waldorf');
}

function titleFor(name, htmlTitle) {
  const candidate = cleanTitle(htmlTitle || '');
  const generic = !candidate || candidate.length < 4 || /^(illustration|untitled|document|index)$/i.test(candidate);
  if (!generic) return candidate;
  return humanizeFilename(name) || name;
}

function encodeDocumentPath(name) {
  // Exact single-segment encoding matching .verification/manifest-audit.json
  // (encodeURIComponent keeps parens unescaped; spaces/non-ASCII/& are encoded).
  return '/documents/' + encodeURIComponent(name);
}

function slugify(name) {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 48);
}

const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf8'));

const allDocumentNames = audit.entries.map((e) => e.name);
const caseMap = new Map();
for (const name of allDocumentNames) {
  const lower = name.toLowerCase();
  if (!caseMap.has(lower)) caseMap.set(lower, []);
  caseMap.get(lower).push(name);
}
const caseCollisions = [...caseMap.values()].filter((g) => g.length > 1);
if (caseCollisions.length > 0) {
  throw new Error('Case-insensitive filename collision detected: ' + JSON.stringify(caseCollisions));
}

const excludedSet = new Set(EXCLUDED_NATIVE_GUIDE_FILES);
const inScopeAuditEntries = audit.entries.filter((e) => !excludedSet.has(e.name));

const auditByName = new Map(audit.entries.map((e) => [e.name, e]));
for (const name of EXCLUDED_NATIVE_GUIDE_FILES) {
  const entry = auditByName.get(name);
  if (!entry) throw new Error('Excluded native guide not found in audit: ' + name);
  if (entry.ext !== '.html' || !entry.html || entry.html.scriptCount <= 0) {
    throw new Error('Expected excluded native guide to be script-bearing HTML in audit: ' + name);
  }
}
const duplicateMeta = new Map();
for (const group of audit.byteIdenticalGroups) {
  const groupId = 'dup-' + group.hash.slice(0, 12);
  for (const filename of group.files) {
    const isCopy = filename !== group.canonical;
    duplicateMeta.set(filename, {
      duplicateGroupId: groupId,
      duplicateCount: group.files.length,
      isByteIdenticalCopy: isCopy,
      duplicateOf: isCopy ? group.canonical : null,
    });
  }
}

// Near-duplicate stems limited to groups whose members differ by content hash,
// matching the prior generator semantics.
const stemNearCounts = new Map();
for (const group of audit.stemNearGroups) {
  const hashes = new Set(group.files.map((f) => auditByName.get(f).hash));
  if (hashes.size < 2) continue;
  for (const filename of group.files) {
    stemNearCounts.set(filename, Math.max(stemNearCounts.get(filename) || 0, group.files.length - 1));
  }
}

const entries = inScopeAuditEntries.map((entry, index) => {
  const meta = duplicateMeta.get(entry.name) || {};
  const extension = entry.ext === '.pdf' ? 'pdf' : 'html';
  const html = entry.html || null;
  const scriptCount = html ? html.scriptCount : 0;
  const fixedPositionCount = html ? html.fixedCount : 0;
  const hardcodedBackgroundCount = html ? (html.hardcodedBg ? html.hardcodedBg.length : 0) : 0;
  const hasScript = extension === 'html' && scriptCount > 0;
  const isQuarantined = hasScript;
  const viewerRisk = extension === 'pdf'
    ? 'none'
    : hasScript
      ? 'script'
      : (fixedPositionCount > 0 || hardcodedBackgroundCount > 0)
        ? 'fixed-or-styled'
        : 'clean';
  return {
    id: `pubdoc-${String(index + 1).padStart(3, '0')}-${slugify(entry.name)}`,
    filename: entry.name,
    title: titleFor(entry.name, html ? html.title : ''),
    encodedPath: encodeDocumentPath(entry.name),
    extension,
    fileType: extension === 'pdf' ? 'PDF' : 'HTML',
    category: extension === 'pdf' ? 'PDF Document' : 'HTML Document',
    registryReferenced: entry.flags ? entry.flags.registryReferenced : false,
    fileSizeBytes: entry.size,
    sha256: entry.hash,
    hashPrefix: entry.hash.slice(0, 12),
    duplicateGroupId: meta.duplicateGroupId || null,
    duplicateCount: meta.duplicateCount || 1,
    isByteIdenticalCopy: Boolean(meta.isByteIdenticalCopy),
    duplicateOf: meta.duplicateOf || null,
    canonicalTitle: null,
    nearDuplicateStemCount: stemNearCounts.get(entry.name) || 0,
    hasScript,
    isQuarantined,
    safeForInAppViewer: !isQuarantined,
    viewerRisk,
    scriptCount,
    fixedPositionCount,
    hardcodedBackgroundCount,
  };
});

entries.sort((a, b) => a.filename.localeCompare(b.filename));

const uniqueTitles = new Map(entries.map((e) => [e.filename, e.title]));
for (const e of entries) {
  if (e.isByteIdenticalCopy && e.duplicateOf) {
    e.canonicalTitle = uniqueTitles.get(e.duplicateOf) || null;
  }
}

// Verify exact encoding round-trip for every entry.
for (const e of entries) {
  if (e.encodedPath !== '/documents/' + encodeURIComponent(e.filename)) {
    throw new Error('Encoding mismatch for ' + e.filename);
  }
  if (decodeURIComponent(e.encodedPath) !== '/documents/' + e.filename) {
    throw new Error('Encoding round-trip mismatch for ' + e.filename);
  }
}

const htmlCount = entries.filter((e) => e.extension === 'html').length;
const pdfCount = entries.filter((e) => e.extension === 'pdf').length;
const scriptBearingHtmlInFolder = audit.entries.filter((e) => e.ext === '.html' && e.html && e.html.scriptCount > 0).map((e) => e.name);
const excludedScriptBearingHtml = scriptBearingHtmlInFolder.filter((n) => excludedSet.has(n));
const quarantinedEntries = entries.filter((e) => e.isQuarantined);
const cleanHtmlCount = entries.filter((e) => e.extension === 'html' && e.viewerRisk === 'clean').length;
const nonScriptRiskHtmlCount = entries.filter((e) => e.extension === 'html' && e.viewerRisk === 'fixed-or-styled').length;
const safeViewerCount = entries.filter((e) => !e.isQuarantined).length;
const duplicateFileMembers = audit.byteIdenticalGroups.reduce((n, g) => n + g.files.length, 0);
const duplicateCopyCount = audit.byteIdenticalGroups.reduce((n, g) => n + g.files.length - 1, 0);

const duplicateGroups = audit.byteIdenticalGroups.map((g) => ({
  id: 'dup-' + g.hash.slice(0, 12),
  hash: g.hash,
  size: g.size,
  canonical: g.canonical,
  files: g.files,
}));

const serialized = entries.map((e) => '  ' + JSON.stringify(e) + ',').join('\n');
const serializedGroups = duplicateGroups.map((g) => '  ' + JSON.stringify(g) + ',').join('\n');
const serializedScriptList = scriptBearingHtmlInFolder.map((n) => '  ' + JSON.stringify(n) + ',').join('\n');

const output = `// AUTO-GENERATED by .verification/build-public-documents-manifest.cjs from
// .verification/manifest-audit.json (which audits public/documents/).
// Do not edit by hand: rerun the generator when files in public/documents/ change.
// Scope: all .html and .pdf files in public/documents/ except the two full native reading-guide
// HTML files intentionally excluded from the All Documents view. Non-HTML/PDF assets are excluded.
// Script-bearing HTML files are flagged/quarantined: they are not routed into ArticleViewer.

export type PublicDocumentExtension = 'html' | 'pdf';
export type PublicDocumentViewerRisk = 'script' | 'fixed-or-styled' | 'clean' | 'none';

export interface PublicDocumentEntry {
  id: string;
  filename: string;
  title: string;
  encodedPath: string;
  extension: PublicDocumentExtension;
  fileType: 'HTML' | 'PDF';
  category: string;
  registryReferenced: boolean;
  fileSizeBytes: number;
  sha256: string;
  hashPrefix: string;
  duplicateGroupId: string | null;
  duplicateCount: number;
  isByteIdenticalCopy: boolean;
  duplicateOf: string | null;
  canonicalTitle: string | null;
  nearDuplicateStemCount: number;
  hasScript: boolean;
  isQuarantined: boolean;
  safeForInAppViewer: boolean;
  viewerRisk: PublicDocumentViewerRisk;
  scriptCount: number;
  fixedPositionCount: number;
  hardcodedBackgroundCount: number;
}

export interface PublicDocumentDuplicateGroup {
  id: string;
  hash: string;
  size: number;
  canonical: string;
  files: string[];
}

export const EXCLUDED_NATIVE_GUIDE_FILES = ${JSON.stringify(EXCLUDED_NATIVE_GUIDE_FILES, null, 2)} as const;

export const PUBLIC_DOCUMENT_STATS = {
  totalFilesInFolder: ${audit.inventory.totalFiles},
  totalHtmlAndPdf: ${audit.inventory.html + audit.inventory.pdf},
  excludedNativeGuideFiles: ${EXCLUDED_NATIVE_GUIDE_FILES.length},
  excludedNonDocumentAssets: ${audit.inventory.nonDocumentCount},
  inScopeDocuments: ${entries.length},
  htmlDocuments: ${htmlCount},
  pdfDocuments: ${pdfCount},
  byteIdenticalGroups: ${duplicateGroups.length},
  byteIdenticalGroupMembers: ${duplicateFileMembers},
  byteIdenticalCopies: ${duplicateCopyCount},
  caseCollisionCount: 0,
  scriptBearingHtmlInFolder: ${scriptBearingHtmlInFolder.length},
  excludedScriptBearingHtml: ${excludedScriptBearingHtml.length},
  quarantinedScriptHtmlDocuments: ${quarantinedEntries.length},
  cleanHtmlDocuments: ${cleanHtmlCount},
  nonScriptRiskHtmlDocuments: ${nonScriptRiskHtmlCount},
  safeHtmlDocuments: ${htmlCount - quarantinedEntries.length},
  safeViewerDocuments: ${safeViewerCount},
} as const;

// All 31 script-bearing HTML files in public/documents/ (29 in-scope quarantined + the 2 excluded full guides).
export const SCRIPT_BEARING_HTML_FILES_IN_FOLDER: string[] = [
${serializedScriptList}
];

export const PUBLIC_DOCUMENT_DUPLICATE_GROUPS: PublicDocumentDuplicateGroup[] = [
${serializedGroups}
];

export const PUBLIC_DOCUMENTS: PublicDocumentEntry[] = [
${serialized}
];

export const ALL_DOCUMENTS_COUNT = PUBLIC_DOCUMENTS.length;
export const BYTE_IDENTICAL_COPY_COUNT = PUBLIC_DOCUMENTS.filter((e) => e.isByteIdenticalCopy).length;
export const QUARANTINED_SCRIPT_DOCUMENTS = PUBLIC_DOCUMENTS.filter((e) => e.isQuarantined);
export const SAFE_PUBLIC_DOCUMENTS = PUBLIC_DOCUMENTS.filter((e) => e.safeForInAppViewer);

export function getPublicDocumentByFilename(filename: string): PublicDocumentEntry | undefined {
  return PUBLIC_DOCUMENTS.find((e) => e.filename === filename);
}

export function getPublicDocumentByPath(filePath: string): PublicDocumentEntry | undefined {
  const decoded = (() => {
    try {
      return decodeURIComponent(filePath);
    } catch {
      return filePath;
    }
  })();
  return PUBLIC_DOCUMENTS.find((e) => e.encodedPath === filePath || e.encodedPath === decoded || '/documents/' + e.filename === decoded);
}

export interface ResolvedPublicDocumentPath {
  filename: string;
  encodedPath: string;
  title: string | null;
  isQuarantined: boolean;
  isExcludedFromAllDocuments: boolean;
}

// Resolve any local document reference (encoded or raw) to a safe URL path.
// The two excluded native-guide HTML files are still script-bearing on disk,
// so they are quarantined from ArticleViewer even though they are not cards.
export function resolvePublicDocumentPath(filePath: string): ResolvedPublicDocumentPath | null {
  if (!filePath) return null;
  const decoded = (() => {
    try {
      return decodeURIComponent(filePath);
    } catch {
      return filePath;
    }
  })();
  const document = getPublicDocumentByPath(filePath);
  if (document) {
    return {
      filename: document.filename,
      encodedPath: document.encodedPath,
      title: document.title,
      isQuarantined: document.isQuarantined,
      isExcludedFromAllDocuments: false,
    };
  }
  for (const filename of EXCLUDED_NATIVE_GUIDE_FILES) {
    const raw = '/documents/' + filename;
    const encoded = '/documents/' + encodeURIComponent(filename);
    if (filePath === raw || filePath === encoded || decoded === raw || decoded === encoded) {
      return {
        filename,
        encodedPath: encoded,
        title: null,
        isQuarantined: true,
        isExcludedFromAllDocuments: true,
      };
    }
  }
  return null;
}
`;

fs.writeFileSync(OUT, output);
console.log(JSON.stringify({
  output: path.relative(ROOT, OUT),
  stats: {
    totalFiles: audit.inventory.totalFiles,
    totalHtmlAndPdf: audit.inventory.html + audit.inventory.pdf,
    excludedNativeGuideFiles: EXCLUDED_NATIVE_GUIDE_FILES.length,
    nonDocumentAssets: audit.inventory.nonDocumentCount,
    inScope: entries.length,
    html: htmlCount,
    pdf: pdfCount,
    duplicateGroups: duplicateGroups.length,
    duplicateGroupMembers: duplicateFileMembers,
    duplicateCopies: duplicateCopyCount,
    caseCollisions: caseCollisions.length,
    scriptBearingHtmlInFolder: scriptBearingHtmlInFolder.length,
    excludedScriptBearingHtml: excludedScriptBearingHtml.length,
    quarantined: quarantinedEntries.length,
    cleanHtml: cleanHtmlCount,
    nonScriptRiskHtml: nonScriptRiskHtmlCount,
    safeViewerDocuments: safeViewerCount,
  },
}, null, 2));

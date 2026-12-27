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

const app = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
const profile = fs.readFileSync(path.join(ROOT, 'src/components/ProfilePanel.tsx'), 'utf8');
const guide = fs.readFileSync(path.join(ROOT, 'src/components/WaldorfReadingGuide.tsx'), 'utf8');
const panel = fs.readFileSync(path.join(ROOT, 'src/components/ResourcesPanel.tsx'), 'utf8');
const docs = fs.readFileSync(path.join(ROOT, 'src/components/PublicDocumentsView.tsx'), 'utf8');
const defaultsSrc = fs.readFileSync(path.join(ROOT, 'src/data/policyDefaults.ts'), 'utf8');

// R6a-R6d: footer instances & modal wiring
const footerBlocks = [...app.matchAll(/<footer\b[\s\S]*?<\/footer>/g)].map((m) => m[0]);
check('r6.footerInstances', footerBlocks.length === 2, `footers=${footerBlocks.length}`);
const footerRequirements = [
  ['privacy', 'Privacy Policy'],
  ['terms', 'Terms & Conditions'],
  ['affiliate', 'Affiliate Commissions Disclosure'],
  ['accuracy', 'Accuracy-Verification Disclaimer'],
  ['cookies', 'Cookies'],
  ['disclaimer', 'Disclaimer'],
  ['about', 'About Us'],
  ['pwa', 'Install PWA'],
];
const footerProblems = [];
footerBlocks.forEach((block, i) => {
  for (const [id, label] of footerRequirements) {
    const button = new RegExp(`<button[^>]*onClick=\\{\\(\\) => openPolicyModal\\('${id}'\\)\\}[^>]*>${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</button>`);
    if (!button.test(block)) footerProblems.push(`footer${i + 1}:${id}`);
  }
});
check('r6.bothFootersHaveAllEightWorkingButtons', footerProblems.length === 0, footerProblems.join(',') || '8/8 buttons in both footers');
const footerButtonCounts = {};
for (const [id] of footerRequirements) {
  footerButtonCounts[id] = (app.match(new RegExp(`openPolicyModal\\('${id}'\\)`, 'g')) || []).length;
}
check('r6.footerButtonCounts', footerRequirements.every(([id]) => footerButtonCounts[id] === 2), JSON.stringify(footerButtonCounts));
check('r6.noDeadHashLinksInApp', !/href="#"/.test(app), `hrefHash=${(app.match(/href="#"/g) || []).length}`);
check('r6.comingSoonFooterWired', /onOpenPolicy\?\.\('privacy'\)/.test(app) && /onOpenPolicy\?\.\('terms'\)/.test(app) && /<ComingSoonPage onOpenPolicy=\{openPolicyModal\} \/>/.test(app) && /mailto:thewaldorfpath@gmail\.com/.test(app), 'coming-soon privacy/terms open modal; contact mailto');

check('r6.policyModalUnion', /type PolicyModal = [^;]*'affiliate'[^;]*'accuracy'[^;]*;/.test(app), 'affiliate + accuracy in PolicyModal');
check('r6.modalTitleMapping', /policyModal === 'affiliate'[\s\S]{0,120}'Affiliate Commissions Disclosure'/.test(app) && /policyModal === 'accuracy'[\s\S]{0,120}'Accuracy-Verification Disclaimer'/.test(app), 'explicit modal titles');
check('r6.modalTextFallbacks', [
  "policyModal === 'privacy' && (policyTexts.privacy || DEFAULT_PRIVACY)",
  "policyModal === 'terms' && (policyTexts.terms || DEFAULT_TERMS)",
  "policyModal === 'cookies' && (policyTexts.cookies || DEFAULT_COOKIES)",
  "policyModal === 'disclaimer' && (policyTexts.disclaimer || DEFAULT_DISCLAIMER)",
  "policyModal === 'affiliate' && (policyTexts.affiliate || DEFAULT_AFFILIATE_DISCLOSURE)",
  "policyModal === 'accuracy' && (policyTexts.accuracy || DEFAULT_ACCURACY_DISCLAIMER)",
].every((s) => app.includes(s)), 'all six modal branches fall back to non-empty defaults');
check('r6.loadPolicyTextsUsesFallbacks', /function loadPolicyTexts\(\)[\s\S]*SITE_POLICY_PRIVACY[\s\S]*SITE_POLICY_TERMS[\s\S]*SITE_POLICY_COOKIES[\s\S]*SITE_POLICY_DISCLAIMER[\s\S]*SITE_POLICY_AFFILIATE[\s\S]*SITE_POLICY_ACCURACY[\s\S]*DEFAULT_ABOUT/.test(app) && /openPolicyModal = \(modal: PolicyModal\) => \{\s*setPolicyTexts\(loadPolicyTexts\(\)\);/.test(app), 'opens refresh stored text with defaults');

// R6a-R6d ProfilePanel admin state / shared keys
check('r6.profileAdminStateFallback', [
  ['privacy', 'DEFAULT_PRIVACY'],
  ['terms', 'DEFAULT_TERMS'],
  ['cookies', 'DEFAULT_COOKIES'],
  ['affiliate', 'DEFAULT_AFFILIATE_DISCLOSURE'],
  ['accuracy', 'DEFAULT_ACCURACY_DISCLAIMER'],
].every(([key, fallback]) => new RegExp(`readPolicyText\\(POLICY_STORAGE_KEYS\\.${key}, ${fallback}\\)`).test(profile)), 'readPolicyText with non-empty defaults');
check('r6.profileAdminTextareas', /adminAffiliateText/.test(profile) && /adminAccuracyText/.test(profile) && /Affiliate Commissions Disclosure Text/.test(profile) && /Accuracy-Verification Disclaimer Text/.test(profile), 'new admin policy editors present');
check('r6.profileAdminSavesNewKeys', /POLICY_STORAGE_KEYS\.affiliate, adminAffiliateText \|\| DEFAULT_AFFILIATE_DISCLOSURE/.test(profile) && /POLICY_STORAGE_KEYS\.accuracy, adminAccuracyText \|\| DEFAULT_ACCURACY_DISCLAIMER/.test(profile), 'save button persists affiliate + accuracy');
check('r6.profileAdminEffectSeedsNewDefaults', /POLICY_STORAGE_KEYS\.affiliate\) \|\| ''\)\.trim\(\)[\s\S]{0,200}DEFAULT_AFFILIATE_DISCLOSURE/.test(profile) && /POLICY_STORAGE_KEYS\.accuracy\) \|\| ''\)\.trim\(\)[\s\S]{0,200}DEFAULT_ACCURACY_DISCLAIMER/.test(profile), 'empty-storage seeding for affiliate + accuracy');
check('r6.profileAdminBlankGuards', /\(localStorage\.getItem\('SITE_POLICY_PRIVACY'\) \|\| ''\)\.trim\(\)/.test(profile) && /\(localStorage\.getItem\('SITE_POLICY_TERMS'\) \|\| ''\)\.trim\(\)/.test(profile) && /\(localStorage\.getItem\('SITE_POLICY_COOKIES'\) \|\| ''\)\.trim\(\)/.test(profile), 'privacy/terms/cookies seed when blank');

// R6 defaults + zero-storage simulation
const defaults = transpileLoad('src/data/policyDefaults.ts');
const defaultEntries = [
  ['privacy', defaults.DEFAULT_PRIVACY],
  ['terms', defaults.DEFAULT_TERMS],
  ['cookies', defaults.DEFAULT_COOKIES],
  ['disclaimer', defaults.DEFAULT_DISCLAIMER],
  ['about', defaults.DEFAULT_ABOUT],
  ['affiliate', defaults.DEFAULT_AFFILIATE_DISCLOSURE],
  ['accuracy', defaults.DEFAULT_ACCURACY_DISCLAIMER],
];
check('r6.defaultsNonEmpty', defaultEntries.every(([, v]) => typeof v === 'string' && v.trim().length > 80), defaultEntries.map(([k, v]) => `${k}:${String(v || '').trim().length}`).join(' '));
check('r6.accuracyDisclaimerWording', /Information may change/i.test(defaults.DEFAULT_ACCURACY_DISCLAIMER) && /Readers are responsible for verifying accuracy/i.test(defaults.DEFAULT_ACCURACY_DISCLAIMER), 'may change + readers responsible for verifying accuracy');
check('r6.affiliateDisclosureWording', /Affiliate Commissions Disclosure/.test(defaults.DEFAULT_AFFILIATE_DISCLOSURE) && /commission/i.test(defaults.DEFAULT_AFFILIATE_DISCLOSURE) && /Amazon/.test(defaults.DEFAULT_AFFILIATE_DISCLOSURE) && /no additional cost/i.test(defaults.DEFAULT_AFFILIATE_DISCLOSURE), 'commission + Amazon + no additional cost');

const originalWindow = global.window;
const readAllWithStorage = (getItem) => {
  global.window = { localStorage: { getItem } };
  return defaultEntries.map(([k, fallback]) => defaults.readPolicyText(`SITE_POLICY_${k.toUpperCase()}`, fallback));
};
const nullStorage = readAllWithStorage(() => null);
const blankStorage = readAllWithStorage(() => '   ');
global.window = { localStorage: { getItem: () => { throw new Error('blocked'); } } };
const throwingStorage = defaults.readPolicyText('SITE_POLICY_AFFILIATE', defaults.DEFAULT_AFFILIATE_DISCLOSURE);
global.window = { localStorage: { getItem: () => 'Stored custom policy' } };
const storedValue = defaults.readPolicyText('SITE_POLICY_AFFILIATE', defaults.DEFAULT_AFFILIATE_DISCLOSURE);
global.window = originalWindow;
check('r6.readPolicyTextZeroStorageFallback', nullStorage.every((v) => v && v.trim().length > 0) && blankStorage.every((v) => v && v.trim().length > 0) && throwingStorage && throwingStorage.trim().length > 0, 'null/blank/throwing localStorage -> non-empty defaults');
check('r6.readPolicyTextPreservesStored', storedValue === 'Stored custom policy', storedValue);
check('r6.policyStorageKeys', defaults.POLICY_STORAGE_KEYS.privacy === 'SITE_POLICY_PRIVACY' && defaults.POLICY_STORAGE_KEYS.terms === 'SITE_POLICY_TERMS' && defaults.POLICY_STORAGE_KEYS.cookies === 'SITE_POLICY_COOKIES' && defaults.POLICY_STORAGE_KEYS.disclaimer === 'SITE_POLICY_DISCLAIMER' && defaults.POLICY_STORAGE_KEYS.affiliate === 'SITE_POLICY_AFFILIATE' && defaults.POLICY_STORAGE_KEYS.accuracy === 'SITE_POLICY_ACCURACY', JSON.stringify(defaults.POLICY_STORAGE_KEYS));

// R6e: inline affiliate notices
check('r6e.readingGuideTopNotice', /role="note"[\s\S]*Affiliate disclosure:[\s\S]*commission[\s\S]*no extra cost/i.test(guide), 'inline note in Reading Guide');
check('r6e.readingGuidePerCardNotice', /\{!isUrl && \([\s\S]*Affiliate link — we may earn a commission/.test(guide) && /amazonLink\(asinOrUrl, ''\)/.test(guide), 'per-Amazon-link inline commission note');
check('r6e.readingGuideLinkSafetyIntact', /href=\{link\}[\s\S]*target="_blank"[\s\S]*rel=\{isUrl \? 'noopener noreferrer' : 'sponsored noopener noreferrer'\}/.test(guide) && !/onClick/.test(guide), 'R4 link safety + no onClick');
check('r6e.resourcesPanelNoticeHelper', /const AFFILIATE_DISCLOSURE_TEXT = 'Some links in this section are affiliate or partner links\. If you buy through them, we may earn a commission at no extra cost to you\.'/.test(panel) && /const renderAffiliateNotice = \(key: string\) => React\.createElement\('p'[\s\S]*role: 'note'[\s\S]*'Affiliate disclosure: '[\s\S]*AFFILIATE_DISCLOSURE_TEXT/.test(panel), 'inline notice helper visible text');
check('r6e.resourcesPanelNoticePlacements', /renderAffiliateNotice\('supplier-affiliate-notice'\)/.test(panel) && /hasExternalItemLinks \? renderAffiliateNotice\('results-affiliate-notice'\) : null/.test(panel) && /hasExternalFallbackLinks \? renderAffiliateNotice\('fallback-affiliate-notice'\) : null/.test(panel), 'supplier catalog + external results + fallback external results');
check('r6e.resourcesPanelLinkSafetyIntact', (panel.match(/window\.open\([^;]*\);/g) || []).length === 4 && (panel.match(/window\.open\([^;]*\);/g) || []).every((c) => /'noopener,noreferrer'/.test(c)) && !/setActiveView/.test(panel), '4 safe window.open + no home reset');
check('r6e.publicDocumentsNotAffiliateSurface', !/amazon|affiliate|commission/i.test(docs) && /target="_blank"[\s\S]*rel="noopener noreferrer"/.test(docs) && /event\.preventDefault\(\);[\s\S]*onOpenDocument\(document\);/.test(docs), 'local documents only; no commission links (not applicable)');

// R6e scan: only WaldorfReadingGuide UI generates Amazon links
const amazonUiFiles = [];
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
for (const f of walk(path.join(ROOT, 'src'))) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  if (rel === 'src/data/waldorfReadingGuide.json') continue;
  const s = fs.readFileSync(f, 'utf8');
  if (/amazon\.com\/dp|amzn\.to|tag=\$\{/.test(s)) amazonUiFiles.push(rel);
}
check('r6e.amazonCommissionSurfaceInventory', amazonUiFiles.length === 1 && amazonUiFiles[0] === 'src/components/WaldorfReadingGuide.tsx', amazonUiFiles.join(',') || 'none');

// R5 regression: banned phrase still absent in src + public
const banned = /wild[\s\-_]*(?:of|ov|off)[\s\-_]*(?:be|bee)(?:e|s)?|is\s+a\s+seasonal\s+craft/i;
check('r5.bannedPhraseAbsentNewCopy', !banned.test(defaultsSrc) && !banned.test(app) && !banned.test(profile) && !banned.test(guide) && !banned.test(panel), 'new/edited files clean');

console.log('SEG5_FAILURES=' + failures);
process.exit(failures === 0 ? 0 : 1);

# Verification Baseline — R1–R7 (Colors, Hierarchy, Cards, Links, Pollution, Footer, Build)

Recorded before any code changes for this request. No commit, push, or deploy was performed.

## Repository
- Project root: `F:\Mike d drive\Mike Webs\Client Projects\Nina - Waldorf and Steiner Education App\github-files`
- Branch: `main`
- Current commit: `ffc3ac5e841f72302469d40322da02eaf601aa4f` (`ffc3ac5`)
- Remote: `https://github.com/chatallday/waldorf.git`

## Working Tree at Baseline
### Modified tracked files
```text
 M AGENTS.md
 M src/App.tsx
 M src/components/ResourcesPanel.tsx
 M src/data/contentRegistry.ts
```

### Diff stat (tracked modifications)
```text
 AGENTS.md                         | 38 +++++++++++++++++++++++++++++++++++++-
 src/App.tsx                       |  2 +-
 src/components/ResourcesPanel.tsx | 18 +++++++++++++-----
 src/data/contentRegistry.ts       | 27 ++++++++++++++++-----------
 4 files changed, 67 insertions(+), 18 deletions(-)
```

### Untracked files
```text
?? .verification/
?? "public/documents/Waldorf Reading Guide Full 2.html"
?? "public/documents/Waldorf Subject Specialists Worldwide.html"
?? "public/documents/Waldorf Teacher Training Guide.html"
?? public/documents/Waldorf_Beeswax_Candles.html
?? "public/documents/storytelling and puppetry.html"
?? src/components/WaldorfReadingGuide.tsx
?? src/data/waldorfReadingGuide.json
```

## Baseline Observations Relevant to This Request
- `src/App.tsx:820` already contains the prior uncommitted back-navigation change (`onBack={() => { setSelectedDocument(null); setActiveView('resources'); }}`).
- `src/components/ResourcesPanel.tsx` already imports and renders `WaldorfReadingGuide` for `books-reading-lists` when there is no search query (`ResourcesPanel.tsx:6`, `:354-356`).
- `src/components/ResourcesPanel.tsx` currently defines 29 category objects in `DEFINITIVE_CATEGORIES` plus 2 in `SPECIAL_CATEGORIES` (note: `music-instruments` appears twice, once under head and once under hands).
- Background fills present in baseline include `bg-sage-strong` on the Resources search header (`ResourcesPanel.tsx:561`), pillar/category fills `#dce8f5` (blue), `#fdf0d0` (yellow/cream), `#e8ede4` (green), `bg-white/60`, `bg-white/40`, `bg-sage-pale`, `bg-green-50`, `bg-amber-50/50`, and `#f5f5f5`.
- Books reading guide uses `text-ink`, `text-ink-soft/60`, `text-sage`, and `font-serif` styling (`WaldorfReadingGuide.tsx:35-62`); no red title / beige subtitle hierarchy yet.
- `toys-furniture-suppliers` and `art-supplies` currently use the generic list renderer; no structured Books-style cards or individual square supplier tiles exist (`ResourcesPanel.tsx:430-473`).
- External links currently use `window.open(item.fileLink, '_blank')` without `noopener,noreferrer` (`ResourcesPanel.tsx:327`, `:330`) and `WaldorfReadingGuide.tsx:56-60` uses `target="_blank"` with `rel={isUrl ? 'noopener noreferrer' : 'sponsored noopener'}` (Amazon links lack `noreferrer`).
- Repo-wide search for `Wild of Be` / `Wilde of Be` / `wild of bee` / `Be is a` found no literal match in `src` or `public`; the source may be a typoed record in `src/data/contentRegistry.ts` or remote data loaded through `getResources()`/`getArticles()`.
- `src/App.tsx` has two `<footer>` blocks (lines 837-853 and 876-892), each with Privacy Policy, Terms & Conditions, Cookies, Disclaimer, About Us, and Install PWA buttons. No Affiliate Commissions Disclosure or accuracy-verification disclaimer link exists yet.
- `policyModal` state type (`App.tsx:433`) is `'privacy' | 'terms' | 'cookies' | 'sponsor' | 'pwa' | 'about' | 'disclaimer' | null`.

## Verification Commands Run for Baseline
| Command | Exit | Result |
|---|---|---|
| `git rev-parse HEAD` | 0 | `ffc3ac5e841f72302469d40322da02eaf601aa4f` |
| `git rev-parse --abbrev-ref HEAD` | 0 | `main` |
| `git status --short` | 0 | Listed above |
| `git diff --stat` | 0 | Listed above |
| `Get-ChildItem src -Recurse -File` | 0 | Source inventory reviewed |
| `Select-String` scans for colors, links, footer, `Wild of Be` | 0 | Baseline observations above |

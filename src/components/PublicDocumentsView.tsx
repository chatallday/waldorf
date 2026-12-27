import React, { useMemo, useState } from 'react';
import { BookOpen, FileText, ExternalLink, Copy, ShieldAlert, Layers } from 'lucide-react';
import {
  PUBLIC_DOCUMENTS,
  PUBLIC_DOCUMENT_STATS,
  type PublicDocumentEntry,
} from '../data/publicDocuments';

interface PublicDocumentsViewProps {
  onOpenDocument: (document: PublicDocumentEntry) => void;
}

function DocumentBadges({ document }: { document: PublicDocumentEntry }) {
  const badges: React.ReactNode[] = [];

  if (document.isQuarantined) {
    badges.push(
      <span
        key="script"
        className="inline-flex items-center gap-1 rounded-full bg-beige-deep px-2 py-0.5 text-[10px] font-bold text-ink border border-border"
        title="Contains script tags; quarantined from the in-app ArticleViewer"
      >
        <ShieldAlert size={10} /> Script-based · opens in new tab
      </span>
    );
  }

  if (document.duplicateCount > 1) {
    badges.push(
      <span
        key="duplicate"
        className="inline-flex items-center gap-1 rounded-full bg-beige-deep px-2 py-0.5 text-[10px] font-bold text-earth-strong border border-border"
        title={document.isByteIdenticalCopy && document.duplicateOf ? `Byte-identical copy of ${document.duplicateOf}` : 'Byte-identical duplicate group'}
      >
        <Copy size={10} /> {document.isByteIdenticalCopy ? `Byte-identical copy (${document.duplicateCount} in group)` : `Canonical file (${document.duplicateCount} in group)`}
      </span>
    );
  }

  if (document.nearDuplicateStemCount > 0) {
    badges.push(
      <span
        key="near"
        className="inline-flex items-center gap-1 rounded-full bg-beige/80 px-2 py-0.5 text-[10px] font-medium text-earth-strong border border-border"
        title="Shares a normalized filename stem with other content variants"
      >
        <Layers size={10} /> Near-duplicate title
      </span>
    );
  } else if (!document.isQuarantined && document.extension === 'html' && document.viewerRisk === 'fixed-or-styled') {
    badges.push(
      <span
        key="styled"
        className="inline-flex items-center gap-1 rounded-full bg-beige/80 px-2 py-0.5 text-[10px] font-medium text-earth-strong border border-border"
        title="Document includes its own styles or fixed-position elements; opened through ArticleViewer"
      >
        Styled HTML
      </span>
    );
  }

  return badges.length > 0 ? <div className="flex flex-wrap gap-1.5 mt-2">{badges}</div> : null;
}

function DocumentCardBody({ document }: { document: PublicDocumentEntry }) {
  const Icon = document.extension === 'pdf' ? FileText : BookOpen;
  return (
    <>
      <div className="flex items-start gap-3">
        <div
          className="flex-shrink-0 w-11 h-11 rounded-lg flex items-center justify-center bg-cream-soft border border-border"
          aria-hidden="true"
        >
          <Icon size={18} className="text-earth-strong" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center rounded-full bg-beige px-2 py-0.5 text-[10px] font-bold text-ink border border-border">
              {document.fileType}
            </span>
            {document.isQuarantined && (
              <span className="text-[10px] font-bold uppercase tracking-wide text-red-700">Quarantined</span>
            )}
          </div>
          <h4 className="font-serif text-base font-semibold text-red-700 mb-1 line-clamp-2">{document.title}</h4>
          <div className="text-xs italic text-earth-strong break-words line-clamp-2">{document.filename}</div>
        </div>
      </div>

      <div className="mt-3 flex-1">
        <p className="text-sm text-ink-soft/80 line-clamp-2">
          {document.isQuarantined
            ? 'Script-bearing HTML is quarantined from the in-app viewer and opens directly in a new tab.'
            : document.registryReferenced
              ? 'Document library file featured in the Waldorf Resources registry.'
              : 'Document library file available through the in-app viewer.'}
        </p>
        <DocumentBadges document={document} />
      </div>

      <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-2 text-xs font-bold text-sage">
        <span className="truncate">{document.isQuarantined ? 'Open in new tab' : 'Open document'}</span>
        <ExternalLink size={14} className="shrink-0" aria-hidden="true" />
      </div>
    </>
  );
}

export function PublicDocumentsView({ onOpenDocument }: PublicDocumentsViewProps) {
  const [showByteIdenticalCopies, setShowByteIdenticalCopies] = useState(true);

  const visibleDocuments = useMemo(
    () => (showByteIdenticalCopies ? PUBLIC_DOCUMENTS : PUBLIC_DOCUMENTS.filter((document) => !document.isByteIdenticalCopy)),
    [showByteIdenticalCopies]
  );

  const hiddenCopyCount = PUBLIC_DOCUMENT_STATS.byteIdenticalCopies;

  return (
    <div data-testid="all-documents-view" className="space-y-5">
      <section className="bg-cream/70 border border-border rounded-xl p-4 sm:p-5" aria-labelledby="all-documents-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="all-documents-heading" className="text-xl font-serif font-semibold text-ink">
              All Documents
            </h3>
            <p className="text-sm text-ink mt-1">
              Every PDF and HTML document in the document library ({PUBLIC_DOCUMENT_STATS.inScopeDocuments} files:{' '}
              {PUBLIC_DOCUMENT_STATS.pdfDocuments} PDFs, {PUBLIC_DOCUMENT_STATS.htmlDocuments} HTML). The full reading
              guides remain in the Reading Guide tab.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1 rounded-full bg-beige px-2.5 py-1 text-earth-strong border border-border">
              <FileText size={11} aria-hidden="true" /> {PUBLIC_DOCUMENT_STATS.pdfDocuments} PDFs
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-beige px-2.5 py-1 text-earth-strong border border-border">
              <BookOpen size={11} aria-hidden="true" /> {PUBLIC_DOCUMENT_STATS.htmlDocuments} HTML
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-beige-deep px-2.5 py-1 text-ink border border-border">
              <ShieldAlert size={11} aria-hidden="true" /> {PUBLIC_DOCUMENT_STATS.quarantinedScriptHtmlDocuments} script-based (new tab)
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border/60 pt-3">
          <button
            type="button"
            role="switch"
            aria-checked={showByteIdenticalCopies}
            aria-controls="all-documents-grid"
            onClick={() => setShowByteIdenticalCopies((visible) => !visible)}
            className="inline-flex items-center gap-2 rounded-xl bg-cream-soft border border-border px-3 py-1.5 text-xs font-bold text-ink hover:bg-beige transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-sage"
          >
            <span
              className={`inline-flex h-4 w-7 items-center rounded-full border border-border transition-colors ${
                showByteIdenticalCopies ? 'bg-sage-strong' : 'bg-beige-deep'
              }`}
              aria-hidden="true"
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-cream transition-transform ${
                  showByteIdenticalCopies ? 'translate-x-3' : 'translate-x-0.5'
                }`}
              />
            </span>
            Show byte-identical copies ({hiddenCopyCount})
          </button>
          <span className="text-xs text-ink-soft/80" aria-live="polite">
            Showing {visibleDocuments.length} of {PUBLIC_DOCUMENT_STATS.inScopeDocuments} documents
            {showByteIdenticalCopies
              ? ` · all ${PUBLIC_DOCUMENT_STATS.byteIdenticalGroups} byte-identical duplicate groups visible`
              : ` · ${hiddenCopyCount} byte-identical copies hidden from view only (files remain in the library)`}
          </span>
        </div>
      </section>

      <div id="all-documents-grid" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleDocuments.map((document) => {
          const baseClass =
            'group flex flex-col bg-cream/70 border border-border rounded-xl p-4 hover:bg-cream-soft hover:shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-sage';

          if (document.isQuarantined) {
            return (
              <a
                key={document.id}
                href={document.encodedPath}
                target="_blank"
                rel="noopener noreferrer"
                data-doc-filename={document.filename}
                data-doc-quarantined="true"
                className={`${baseClass} cursor-pointer`}
                title={`${document.title} — script-based HTML opens in a new tab`}
              >
                <DocumentCardBody document={document} />
              </a>
            );
          }

          return (
            <a
              key={document.id}
              href={document.encodedPath}
              data-doc-filename={document.filename}
              data-doc-quarantined="false"
              onClick={(event) => {
                event.preventDefault();
                onOpenDocument(document);
              }}
              className={`${baseClass} cursor-pointer`}
              title={`Open ${document.title}`}
            >
              <DocumentCardBody document={document} />
            </a>
          );
        })}
      </div>
    </div>
  );
}

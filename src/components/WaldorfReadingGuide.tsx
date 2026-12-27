import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import waldorfReadingGuide from '../data/waldorfReadingGuide.json';

interface Book {
  title: string;
  author: string;
  description: string;
  tag: string;
  asinOrUrl: string;
}

interface Section {
  id: string;
  n: string;
  t: string;
  l: string;
  b: [string, string, string, string, string][];
  first?: boolean;
}

const sections = waldorfReadingGuide as Section[];

function amazonLink(asin: string, tag: string): string {
  if (asin.startsWith('http')) return asin;
  const base = `https://www.amazon.com/dp/${asin}`;
  return tag ? `${base}?tag=${encodeURIComponent(tag)}` : base;
}

export function WaldorfReadingGuide() {
  return (
    <div className="space-y-8">
      <p role="note" className="rounded-xl border border-border bg-beige/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <strong className="font-bold text-ink">Affiliate disclosure:</strong> Book links marked “Buy on Amazon” are affiliate links. We may earn a commission from qualifying purchases at no extra cost to you. Publisher and retailer links are provided for convenience and may also be affiliate or partner links.
      </p>
      {sections.map((section) => (
        <div key={section.id} className="mb-8">
          <h3 className="text-xl font-serif text-ink font-semibold mb-2 border-b border-border/40 pb-2">
            <span className="italic font-normal text-ink mr-2">{section.n}</span>
            {section.t}
          </h3>
          {section.l && (
            <p className="text-sm italic text-ink mb-4">{section.l}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {section.b.map((book, idx) => {
              const [title, author, description, tag, asinOrUrl] = book;
              const link = amazonLink(asinOrUrl, '');
              const isUrl = asinOrUrl.startsWith('http');
              return (
                <div
                  key={`${section.id}-${idx}`}
                  className="bg-cream/70 border border-border rounded-xl p-4 hover:bg-cream-soft hover:shadow-sm transition-all"
                >
                  <div className="text-[10px] font-bold uppercase tracking-widest text-sage mb-1">{tag}</div>
                  <h4 className="font-serif text-base font-semibold text-red-700 mb-1 line-clamp-2">{title}</h4>
                  <div className="text-xs italic text-earth-strong mb-2">{author}</div>
                  <p className="text-sm text-ink-soft/80 line-clamp-3 mb-3">{description}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <a
                      href={link}
                      target="_blank"
                      rel={isUrl ? 'noopener noreferrer' : 'sponsored noopener noreferrer'}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-sage hover:underline"
                    >
                      {isUrl ? 'Visit website' : 'Buy on Amazon'} <ExternalLink size={12} />
                    </a>
                    {!isUrl && (
                      <span className="text-[10px] leading-snug text-ink-soft">
                        Affiliate link — we may earn a commission
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
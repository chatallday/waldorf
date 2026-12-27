// Canonical legal/policy copy shared by the footer modals (App.tsx) and the
// admin policy editor (ProfilePanel.tsx). Every value is non-empty so a modal
// always renders readable text even when localStorage is empty or unavailable.

export const DEFAULT_PRIVACY = `Privacy Policy for The Waldorf Path

Last updated: July 2026

At The Waldorf Path, we take the privacy of our directory guides and visitors seriously.

1. Information We Collect
We collect email addresses only when profile claims or sponsor inquiries are initiated.

2. Messaging and Inquiries
Seeker inquiry messages and contact logs are stored securely. We do not sell or share personal contact information.

3. System Logs & Security
Access to the admin back-office is strictly password-protected. All credentials and configuration keys are stored in secure formats.`;

export const DEFAULT_TERMS = `Terms & Conditions for The Waldorf Path

Last updated: July 2026

By claiming a profile or using this directory, you agree to:

1. Directory Listings & Claiming
Provide accurate credentials when claiming guide profiles.

2. Acceptable Conduct
Respect our members and avoid spamming. All messages must represent genuine inquiries.

3. Subscriptions & Billing
Upgrade packages are billed on recurring cycles.`;

export const DEFAULT_COOKIES = `Cookies & Local Storage Policy

Last updated: July 2026

The Waldorf Path uses essential local storage to save custom API key configurations and session states. No tracking or promotional profiling cookies are deployed.`;

export const DEFAULT_DISCLAIMER = `Disclaimer

The Waldorf Path is an independent educational resource created to support families, educators, and anyone interested in Waldorf-inspired education. It is not affiliated with, endorsed by, sponsored by, or officially connected to Waldorf®, Rudolf Steiner organizations, the Association of Waldorf Schools of North America (AWSNA), or any other Waldorf or Steiner organization. All trademarks and registered trademarks remain the property of their respective owners and are used for identification purposes only.`;

export const DEFAULT_ABOUT = `About Us

The Waldorf Path was woven together by three women — Romy, a certified early-childhood Waldorf educator; Elody, a soon-to-be Waldorf handwork teacher; and Nina, a mother whose three children grew up in the warmth of the Waldorf home and school. We come from different paths and different places, but we cherish the same deep conviction: that the wisdom living in Waldorf education deserves to be found, loved, and carried forward by as many families as possible.

Our Mission
The Directory is our gift to your Waldorf path.`;

export const DEFAULT_AFFILIATE_DISCLOSURE = `Affiliate Commissions Disclosure

Last updated: July 2026

The Waldorf Path is reader-supported. Some outbound links on this site — including book links to Amazon and links to selected publishers, shops, and suppliers — are affiliate or partner links. If you click one and make a purchase, we may earn a commission at no additional cost to you.

Affiliate relationships never determine which resources are included, how they are ranked, or what we write. Prices, availability, and product details are set by the retailer and may change. Any commissions help support the maintenance of this independent directory.`;

export const DEFAULT_ACCURACY_DISCLAIMER = `Accuracy-Verification Disclaimer

Last updated: July 2026

The Waldorf Path is a curated directory compiled with care, but listings, guides, articles, and external links can contain errors or become outdated. Information may change at any time — including hours, prices, availability, contact details, credentials, and program details.

We cannot guarantee that every entry is complete, current, or accurate. Readers are responsible for verifying accuracy directly with the school, practitioner, publisher, shop, or organization before relying on any information or making a purchase, enrollment, or travel decision. Listings and links do not constitute an endorsement or professional advice.`;

export const POLICY_STORAGE_KEYS = {
  privacy: 'SITE_POLICY_PRIVACY',
  terms: 'SITE_POLICY_TERMS',
  cookies: 'SITE_POLICY_COOKIES',
  disclaimer: 'SITE_POLICY_DISCLAIMER',
  affiliate: 'SITE_POLICY_AFFILIATE',
  accuracy: 'SITE_POLICY_ACCURACY',
} as const;

/**
 * Read a policy string from localStorage, falling back to the supplied
 * non-empty default when storage is empty, blank, or unavailable.
 */
export function readPolicyText(storageKey: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = window.localStorage.getItem(storageKey);
    return stored && stored.trim() ? stored : fallback;
  } catch {
    return fallback;
  }
}

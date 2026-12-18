// Names live here and are never hard-coded in components (brief §1.1).
export const APP_NAME = 'Spikeline';
export const SHARE_NAME = 'Spikeprint';
export const TAGLINE = 'Spikeline: map your spiky profile, and share your Spikeprint.';

export const STORAGE_KEY = 'spikeline:v1';
export const SCHEMA_VERSION = 1 as const;
// Bump when item IDs are added, removed or reworded in a way that changes meaning.
export const BANK_VERSION = '1.0.0';

// Provisional readability rule, not a statistical cut-off (brief §7 step 3).
export const RELATIVE_THRESHOLD = 15;
export const MANAGEABLE_BUT_COSTLY = { ease: 60, cost: 60 } as const;
export const VARIES_ON_HARD_DAYS = 25;
export const MIN_SPOKES_FOR_RESULTS = 3;
export const AUTOSAVE_DEBOUNCE_MS = 300;
export const SHARE_LINK_SOFT_LIMIT = 2000;

// ----- Beta mode ----------------------------------------------------------------------------------
// While BETA is true the app shows the beta password screen, a "Report a bug" button on every page, and a Beta tag.
// Turn it off for the real launch by building with VITE_BETA=false (Cloudflare Pages: Settings > Variables and Secrets).
export const BETA = import.meta.env.VITE_BETA !== 'false';
export const BETA_LENGTH_TEXT = 'about 10 days';
/** Link to the follow-up survey. Leave empty until you have one; when set it is shown to testers. */
export const SURVEY_URL = '';
/** Short build ID (Cloudflare sets the commit at build time) so every bug report says which version it came from. */
export const BUILD_ID: string = import.meta.env.VITE_BUILD_ID ?? 'dev';
/** Endpoint for bug reports: a Cloudflare Pages Function on the same site, so no third party is contacted from the browser. */
export const FEEDBACK_ENDPOINT = './api/feedback';

// ----- Anonymous counts ---------------------------------------------------------------------------
// Totals only, with no cookies and no identifiers. See docs/ANALYTICS.md and the Privacy page.
// Build with VITE_ANALYTICS=false to switch the browser side off completely.
export const ANALYTICS = import.meta.env.VITE_ANALYTICS !== 'false';
export const EVENT_ENDPOINT = './api/event';
export const STATS_ENDPOINT = './api/stats';
/** Who people can contact about their data. Shown on the Privacy page when set. Add yours before launch. */
export const PRIVACY_CONTACT = '';

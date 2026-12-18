// Anonymous, aggregate counts. Designed so that nothing identifies a person or a device:
//  - no cookies, no IDs, no fingerprinting; nothing is stored on anyone's device by this code;
//  - IP address and browser details are never written anywhere (they are only seen in passing, to ignore robots);
//  - only values from the fixed lists below can be recorded, never free text;
//  - Do Not Track and Global Privacy Control are honoured.
// Counts are written to Cloudflare Workers Analytics Engine (a dataset in your own Cloudflare account).

export interface AnalyticsBinding {
  writeDataPoint(point: { indexes?: string[]; blobs?: string[]; doubles?: number[] }): void;
}

export interface AnalyticsEnv {
  ANALYTICS?: AnalyticsBinding;
  /** A long random string only you know. Needed to open the stats page. */
  STATS_KEY?: string;
  CF_ACCOUNT_ID?: string;
  /** Cloudflare API token with "Account Analytics: Read". Used only to read the counts back for the stats page. */
  CF_API_TOKEN?: string;
}

export const DATASET = 'spikeline_events';

export const FORMATS = ['pdf', 'image', 'link', 'print'] as const;
export const PRESETS = ['work', 'health', 'friends', 'me'] as const;
/** Only the core sections are counted. The optional, more personal sections (masking, burnout, eating, hormones, autonomy) never are. */
export const COUNTED_SECTIONS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11', 'C12', 'C13', 'C14'] as const;
export const AGE_BUCKETS = ['0', '1-6', '7-29', '30+'] as const;
export const CONSENT_VALUES = ['yes', 'no'] as const;

const has = <T extends readonly string[]>(list: T, v: unknown): v is T[number] => typeof v === 'string' && (list as readonly string[]).includes(v);

// ----- Privacy signals and robots -----------------------------------------------------------------

/** True when the visitor has asked not to be tracked (Do Not Track or Global Privacy Control). */
export const privacySignalOn = (h: Headers) => h.get('DNT') === '1' || h.get('Sec-GPC') === '1';

const ROBOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|node-fetch|axios|go-http/i;

/** Only real people opening the page count: not robots, prefetches, or requests for files. */
export function shouldCountVisit(request: Request): boolean {
  if (request.method !== 'GET') return false;
  const { pathname } = new URL(request.url);
  if (pathname !== '/' && pathname !== '/index.html') return false;
  const h = request.headers;
  if (privacySignalOn(h)) return false;
  const ua = h.get('User-Agent') ?? '';
  if (!ua || ROBOT.test(ua)) return false;
  if (/prefetch|prerender/i.test(`${h.get('Sec-Purpose') ?? ''} ${h.get('Purpose') ?? ''}`)) return false;
  const dest = h.get('Sec-Fetch-Dest');
  if (dest) return dest === 'document';
  return (h.get('Accept') ?? '').includes('text/html');
}

// ----- Where people came from ---------------------------------------------------------------------

export type SourceKind = 'direct' | 'search' | 'social' | 'campaign' | 'other';

const SEARCH: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'], [/(^|\.)ecosia\.org$/, 'Ecosia'],
  [/(^|\.)yahoo\.[a-z.]+$/, 'Yahoo'], [/(^|\.)brave\.com$/, 'Brave'], [/(^|\.)startpage\.com$/, 'Startpage'], [/(^|\.)qwant\.com$/, 'Qwant'],
];
const SOCIAL: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)threads\.(net|com)$/, 'Threads'], [/(^|\.)(facebook|fb)\.com$|^fb\.me$/, 'Facebook'],
  [/^t\.co$|(^|\.)(twitter|x)\.com$/, 'X'], [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'LinkedIn'], [/(^|\.)reddit\.com$/, 'Reddit'],
  [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)youtube\.com$|^youtu\.be$/, 'YouTube'], [/(^|\.)bsky\.app$/, 'Bluesky'],
  [/(^|\.)substack\.com$/, 'Substack'], [/(^|\.)whatsapp\.com$|^wa\.me$/, 'WhatsApp'], [/(^|\.)mastodon\.[a-z.]+$/, 'Mastodon'],
];

const tidy = (s: string, max: number) => s.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, max);

/**
 * Reduces a referrer to a category and a short name. Only the site name is kept, never the path or query,
 * which could contain personal information. A campaign tag (?utm_source=… or ?ref=…) on the link wins.
 */
export function classifySource(referer: string | null, url: URL): { kind: SourceKind; detail: string } {
  const tag = tidy(url.searchParams.get('utm_source') ?? url.searchParams.get('ref') ?? '', 30);
  if (tag) return { kind: 'campaign', detail: tag };
  if (!referer) return { kind: 'direct', detail: '' };
  let host = '';
  try {
    host = new URL(referer).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return { kind: 'direct', detail: '' };
  }
  if (!host || host === url.hostname.toLowerCase().replace(/^www\./, '')) return { kind: 'direct', detail: '' };
  for (const [re, name] of SEARCH) if (re.test(host)) return { kind: 'search', detail: name };
  for (const [re, name] of SOCIAL) if (re.test(host)) return { kind: 'social', detail: name };
  return { kind: 'other', detail: tidy(host, 60) };
}

// ----- What the app may report ----------------------------------------------------------------------

export type Counted = { blobs: [event: string, a: string, b: string] };

/** Turns a report from the app into the values to record, or null if it isn’t on the allowed list. Never records free text. */
export function parseEvent(raw: unknown): Counted | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  switch (e.e) {
    case 'share': return has(FORMATS, e.f) && has(PRESETS, e.p) ? { blobs: ['share', e.f, e.p] } : null;
    case 'link_opened': return { blobs: ['link_opened', '', ''] };
    case 'section': return has(COUNTED_SECTIONS, e.s) ? { blobs: ['section', e.s, ''] } : null;
    case 'return': return (e.n === 0 || e.n === 1) && has(AGE_BUCKETS, e.a) ? { blobs: ['return', e.n === 1 ? 'new' : 'returning', e.a] } : null;
    case 'consent': return has(CONSENT_VALUES, e.v) ? { blobs: ['consent', e.v, ''] } : null;
    default: return null;
  }
}

export function recordVisit(request: Request, env: AnalyticsEnv): void {
  if (!env.ANALYTICS || !shouldCountVisit(request)) return;
  const { kind, detail } = classifySource(request.headers.get('Referer'), new URL(request.url));
  env.ANALYTICS.writeDataPoint({ indexes: ['visit'], blobs: ['visit', kind, detail], doubles: [1] });
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const empty = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

const MAX_EVENT_BYTES = 512;

export async function handleEvent(request: Request, env: AnalyticsEnv): Promise<Response> {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('Origin') !== new URL(request.url).origin) return empty(403);
  if (privacySignalOn(request.headers)) return empty(204);
  if (!env.ANALYTICS) return empty(204);
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_EVENT_BYTES) return empty(413);
  let counted: Counted | null = null;
  try {
    const text = await request.text();
    if (text.length > MAX_EVENT_BYTES) return empty(413);
    counted = parseEvent(JSON.parse(text));
  } catch {
    return empty(400);
  }
  if (!counted) return empty(400);
  env.ANALYTICS.writeDataPoint({ indexes: [counted.blobs[0]], blobs: counted.blobs, doubles: [1] });
  return empty(204);
}

// ----- Reading the counts back (stats page) -----------------------------------------------------------

export function constantTimeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export function statsQuery(days: number): string {
  const d = Math.min(90, Math.max(1, Math.floor(days)));
  return `SELECT toDate(timestamp) AS day, blob1 AS event, blob2 AS a, blob3 AS b, SUM(_sample_interval) AS n FROM ${DATASET} WHERE timestamp > NOW() - INTERVAL '${d}' DAY GROUP BY day, event, a, b ORDER BY day FORMAT JSON`;
}

export async function handleStats(request: Request, env: AnalyticsEnv, send: typeof fetch = fetch): Promise<Response> {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
  if (!env.STATS_KEY || !env.CF_ACCOUNT_ID || !env.CF_API_TOKEN) return json(503, { ok: false, error: 'not_configured' });
  const given = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!constantTimeEqual(given, env.STATS_KEY)) return json(401, { ok: false, error: 'key' });
  const days = Number(new URL(request.url).searchParams.get('days') ?? 30);
  try {
    const res = await send(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/analytics_engine/sql`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CF_API_TOKEN}` },
      body: statsQuery(Number.isFinite(days) ? days : 30),
    });
    if (!res.ok) {
      console.error('stats: analytics query refused', res.status);
      return json(502, { ok: false, error: 'query' });
    }
    const body = (await res.json()) as { data?: { day: string; event: string; a: string; b: string; n: number | string }[] };
    return json(200, { ok: true, rows: (body.data ?? []).map((r) => ({ day: r.day, event: r.event, a: r.a, b: r.b, n: Number(r.n) })) });
  } catch {
    console.error('stats: could not reach the analytics query service');
    return json(502, { ok: false, error: 'query' });
  }
}

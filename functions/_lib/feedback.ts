// Beta bug reports: validates a report from the app and forwards it by email. Runs as a Cloudflare Pages Function.
//
// Secrets and settings come from environment variables (set in the Cloudflare dashboard, never in the code):
//   RESEND_API_KEY   API key for the Resend email service
//   FEEDBACK_TO      the address that receives reports
//   FEEDBACK_FROM    optional sender, for example "Spikeline beta <beta@yourdomain.com>"
//   ALLOWED_ORIGINS  optional, comma-separated extra origins allowed to post (the site’s own origin is always allowed)

export interface Env {
  RESEND_API_KEY?: string;
  FEEDBACK_TO?: string;
  FEEDBACK_FROM?: string;
  ALLOWED_ORIGINS?: string;
}

export const LIMITS = {
  message: 2000,
  email: 200,
  field: 300,
  image: 3_000_000,
  body: 4_500_000,
  /** A person can’t read, write and send in under this long; faster is almost certainly a bot. */
  minElapsedMs: 1500,
};

export const REPORT_TYPES: Record<string, string> = { bug: 'Bug', confusing: 'Confusing', idea: 'Idea' };

/** The only details a report may carry. Anything else the browser sends is ignored, so answers can’t slip through. */
export const CONTEXT_KEYS = [
  'route', 'pageTitle', 'time', 'build', 'viewport', 'screen', 'pixelRatio', 'browser', 'language',
  'colours', 'background', 'font', 'textSize', 'lineSpacing', 'letterSpacing', 'motion', 'layout',
  'reducedMotion', 'forcedColors', 'colourScheme', 'online', 'canSave', 'exampleData', 'answeredItems',
] as const;

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Strips control characters (except tab and newline), which is the point of the pattern.
// eslint-disable-next-line no-control-regex
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
const oneLine = (v: unknown, max: number) => clean(v, max).replace(/\s+/g, ' ').trim();

function sniffImage(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { mime: 'image/png', ext: 'png' };
  if (String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

const validEmail = (e: string) => e.length <= LIMITS.email && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);

export async function handleFeedback(request: Request, env: Env, send: typeof fetch = fetch): Promise<Response> {
  // Only the site itself may post. (Not a strong defence on its own; see docs/BETA.md for the rate limit to add.)
  const origin = request.headers.get('Origin');
  const self = new URL(request.url).origin;
  const allowed = [self, ...(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)];
  if (!origin || !allowed.includes(origin)) return json(403, { ok: false, error: 'origin' });

  if (Number(request.headers.get('Content-Length') ?? 0) > LIMITS.body) return json(413, { ok: false, error: 'too_large' });
  if (!env.RESEND_API_KEY || !env.FEEDBACK_TO) return json(503, { ok: false, error: 'not_configured' });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, error: 'bad_request' });
  }

  // Bots: a hidden field people never see, and a send that is too quick. Pretend it worked so they don’t adapt.
  if (clean(form.get('website'), 50)) return json(200, { ok: true });
  const elapsed = Number(form.get('elapsed'));
  if (Number.isFinite(elapsed) && elapsed < LIMITS.minElapsedMs) return json(200, { ok: true });

  const message = clean(form.get('message'), LIMITS.message).trim();
  if (!message) return json(400, { ok: false, error: 'message' });

  const typeKey = clean(form.get('type'), 20);
  const type = REPORT_TYPES[typeKey] ?? REPORT_TYPES.bug;

  const emailRaw = oneLine(form.get('email'), LIMITS.email);
  const replyTo = emailRaw && validEmail(emailRaw) ? emailRaw : undefined;

  let attachment: { filename: string; content: string } | undefined;
  const shot = form.get('screenshot');
  if (shot instanceof File && shot.size > 0) {
    if (shot.size > LIMITS.image) return json(413, { ok: false, error: 'image_too_large' });
    const bytes = new Uint8Array(await shot.arrayBuffer());
    const kind = sniffImage(bytes);
    if (!kind) return json(400, { ok: false, error: 'image_type' });
    attachment = { filename: `screenshot.${kind.ext}`, content: toBase64(bytes) };
  }

  // Only known details are kept, each trimmed to one short line.
  let details: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(clean(form.get('context'), 8000) || '{}');
    if (parsed && typeof parsed === 'object') details = parsed as Record<string, unknown>;
  } catch {
    /* no details */
  }
  const lines = CONTEXT_KEYS.filter((k) => k in details).map((k) => `${k}: ${oneLine(details[k], LIMITS.field)}`);
  const errors = Array.isArray(details.recentErrors) ? (details.recentErrors as unknown[]).slice(0, 5).map((e) => `  - ${oneLine(e, LIMITS.field)}`) : [];

  const text = [
    `Type: ${type}`,
    replyTo ? `Reply to: ${replyTo}` : 'Reply to: (not given)',
    '',
    'What happened:',
    message,
    '',
    '--- Details from the page ---',
    ...lines,
    ...(errors.length ? ['recent errors:', ...errors] : []),
    '',
    attachment ? 'A screenshot is attached.' : 'No screenshot.',
  ].join('\n');

  const subject = `[Spikeline beta] ${type}: ${oneLine(message, 70)}`;
  const payload = {
    from: oneLine(env.FEEDBACK_FROM, 200) || 'Spikeline beta <onboarding@resend.dev>',
    to: [env.FEEDBACK_TO],
    subject,
    text,
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(attachment ? { attachments: [attachment] } : {}),
  };

  try {
    const res = await send('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error('feedback: email service refused the report', res.status); // status only, never the content
      return json(502, { ok: false, error: 'email' });
    }
  } catch {
    console.error('feedback: could not reach the email service');
    return json(502, { ok: false, error: 'email' });
  }
  return json(200, { ok: true });
}

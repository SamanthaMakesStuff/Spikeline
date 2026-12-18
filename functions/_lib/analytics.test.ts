// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  classifySource, constantTimeEqual, handleEvent, handleStats, parseEvent, privacySignalOn, recordVisit, shouldCountVisit, statsQuery,
  type AnalyticsBinding,
} from './analytics';

const SITE = 'https://beta.example.pages.dev';
const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWeb Chrome/130 Safari/537.36';
const page = (headers: Record<string, string> = {}, path = '/') =>
  new Request(`${SITE}${path}`, { headers: { 'User-Agent': BROWSER, Accept: 'text/html', 'Sec-Fetch-Dest': 'document', ...headers } });
const binding = () => ({ writeDataPoint: vi.fn() }) satisfies AnalyticsBinding;
const post = (body: unknown, headers: Record<string, string> = { Origin: SITE }) =>
  new Request(`${SITE}/api/event`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers });

describe('which visits are counted', () => {
  it('counts a person opening the site', () => expect(shouldCountVisit(page())).toBe(true));
  it('ignores robots, empty browsers and link previews', () => {
    expect(shouldCountVisit(page({ 'User-Agent': 'Googlebot/2.1' }))).toBe(false);
    expect(shouldCountVisit(page({ 'User-Agent': 'facebookexternalhit LinkPreview' }))).toBe(false);
    expect(shouldCountVisit(page({ 'User-Agent': '' }))).toBe(false);
  });
  it('ignores prefetches, files and non-page requests', () => {
    expect(shouldCountVisit(page({ 'Sec-Purpose': 'prefetch' }))).toBe(false);
    expect(shouldCountVisit(page({}, '/assets/app.js'))).toBe(false);
    expect(shouldCountVisit(page({ 'Sec-Fetch-Dest': 'script' }))).toBe(false);
  });
  it('honours Do Not Track and Global Privacy Control', () => {
    expect(shouldCountVisit(page({ DNT: '1' }))).toBe(false);
    expect(shouldCountVisit(page({ 'Sec-GPC': '1' }))).toBe(false);
    expect(privacySignalOn(new Headers({ DNT: '0' }))).toBe(false);
  });
});

describe('where people came from', () => {
  const url = new URL(`${SITE}/`);
  it('says direct when there is no referrer, or it is the site itself', () => {
    expect(classifySource(null, url)).toEqual({ kind: 'direct', detail: '' });
    expect(classifySource(`${SITE}/somewhere`, url)).toEqual({ kind: 'direct', detail: '' });
  });
  it('recognises search and social sites by name', () => {
    expect(classifySource('https://www.google.co.uk/', url)).toEqual({ kind: 'search', detail: 'Google' });
    expect(classifySource('https://l.instagram.com/?u=https%3A%2F%2Fsecret', url)).toEqual({ kind: 'social', detail: 'Instagram' });
    expect(classifySource('https://www.threads.com/@someone/post/1', url)).toEqual({ kind: 'social', detail: 'Threads' });
    expect(classifySource('https://t.co/abc', url)).toEqual({ kind: 'social', detail: 'X' });
    expect(classifySource('https://www.linkedin.com/feed', url)).toEqual({ kind: 'social', detail: 'LinkedIn' });
  });
  it('keeps only the site name for anything else, never a path or query', () => {
    const r = classifySource('https://www.someblog.example/posts/my-adhd-story?email=a@b.c', url);
    expect(r).toEqual({ kind: 'other', detail: 'someblog.example' });
    expect(JSON.stringify(r)).not.toMatch(/adhd|email|posts/);
  });
  it('lets a campaign tag on the link win, cleaned up', () => {
    expect(classifySource('https://www.google.com/', new URL(`${SITE}/?utm_source=Insta-Story`))).toEqual({ kind: 'campaign', detail: 'insta-story' });
    expect(classifySource(null, new URL(`${SITE}/?ref=a b<script>`)).detail).toBe('abscript');
  });
});

describe('what the app may report', () => {
  it('accepts only the fixed list', () => {
    expect(parseEvent({ e: 'share', f: 'pdf', p: 'work' })).toEqual({ blobs: ['share', 'pdf', 'work'] });
    expect(parseEvent({ e: 'link_opened' })).toEqual({ blobs: ['link_opened', '', ''] });
    expect(parseEvent({ e: 'section', s: 'C4' })).toEqual({ blobs: ['section', 'C4', ''] });
    expect(parseEvent({ e: 'return', n: 1, a: '0' })).toEqual({ blobs: ['return', 'new', '0'] });
    expect(parseEvent({ e: 'return', n: 0, a: '7-29' })).toEqual({ blobs: ['return', 'returning', '7-29'] });
    expect(parseEvent({ e: 'consent', v: 'no' })).toEqual({ blobs: ['consent', 'no', ''] });
  });
  it('never counts the more personal optional sections', () => {
    for (const s of ['M1', 'M3', 'M4', 'M5', 'M6', 'M7']) expect(parseEvent({ e: 'section', s }), s).toBeNull();
  });
  it('rejects free text, unknown events and wrong shapes', () => {
    expect(parseEvent({ e: 'share', f: 'pdf', p: 'my name is Alex' })).toBeNull();
    expect(parseEvent({ e: 'share', f: 'pdf' })).toBeNull();
    expect(parseEvent({ e: 'answers', ease: 3 })).toBeNull();
    expect(parseEvent({ e: 'return', n: 5, a: '0' })).toBeNull();
    expect(parseEvent('share')).toBeNull();
    expect(parseEvent(null)).toBeNull();
  });
  it('drops anything extra a browser sends along with a valid event', () => {
    const r = parseEvent({ e: 'share', f: 'pdf', p: 'work', name: 'Alex', answers: { 'C1.1': 3 } })!;
    expect(JSON.stringify(r)).not.toMatch(/Alex|C1\.1|answers/);
  });
});

describe('writing counts', () => {
  it('records a visit with a source and nothing that identifies anyone', () => {
    const env = { ANALYTICS: binding() };
    recordVisit(page({ Referer: 'https://www.instagram.com/p/abc?igsh=secret', 'CF-Connecting-IP': '203.0.113.9' }), env);
    const point = env.ANALYTICS.writeDataPoint.mock.calls[0][0];
    expect(point).toEqual({ indexes: ['visit'], blobs: ['visit', 'social', 'Instagram'], doubles: [1] });
    const text = JSON.stringify(point);
    expect(text).not.toMatch(/203\.0\.113|Mozilla|Chrome|secret|igsh/);
  });
  it('records nothing for robots or when asked not to be tracked', () => {
    const env = { ANALYTICS: binding() };
    recordVisit(page({ 'User-Agent': 'Googlebot' }), env);
    recordVisit(page({ 'Sec-GPC': '1' }), env);
    expect(env.ANALYTICS.writeDataPoint).not.toHaveBeenCalled();
  });
  it('accepts a valid report from the site itself, quietly', async () => {
    const env = { ANALYTICS: binding() };
    const res = await handleEvent(post({ e: 'share', f: 'image', p: 'friends' }), env);
    expect(res.status).toBe(204);
    expect(env.ANALYTICS.writeDataPoint).toHaveBeenCalledWith({ indexes: ['share'], blobs: ['share', 'image', 'friends'], doubles: [1] });
  });
  it('refuses other sites, unlisted events and oversized bodies', async () => {
    const env = { ANALYTICS: binding() };
    expect((await handleEvent(post({ e: 'link_opened' }, { Origin: 'https://evil.example' }), env)).status).toBe(403);
    expect((await handleEvent(post({ e: 'link_opened' }, {}), env)).status).toBe(403);
    expect((await handleEvent(post({ e: 'nope' }), env)).status).toBe(400);
    expect((await handleEvent(post('{not json'), env)).status).toBe(400);
    expect((await handleEvent(post({ e: 'link_opened', pad: 'x'.repeat(600) }), env)).status).toBe(413);
    expect(env.ANALYTICS.writeDataPoint).not.toHaveBeenCalled();
  });
  it('records nothing when Do Not Track or Global Privacy Control is on', async () => {
    const env = { ANALYTICS: binding() };
    const res = await handleEvent(post({ e: 'link_opened' }, { Origin: SITE, DNT: '1' }), env);
    expect(res.status).toBe(204);
    expect(env.ANALYTICS.writeDataPoint).not.toHaveBeenCalled();
  });
  it('is a safe no-op when counting is not set up', async () => {
    expect((await handleEvent(post({ e: 'link_opened' }), {})).status).toBe(204);
    expect(() => recordVisit(page(), {})).not.toThrow();
  });
});

describe('the stats endpoint', () => {
  const env = { STATS_KEY: 'k'.repeat(24), CF_ACCOUNT_ID: 'acct', CF_API_TOKEN: 'tok' };
  const get = (key?: string, q = '') => new Request(`${SITE}/api/stats${q}`, { headers: key ? { Authorization: `Bearer ${key}` } : {} });

  it('needs the key, and says if it is not set up', async () => {
    expect((await handleStats(get(), env)).status).toBe(401);
    expect((await handleStats(get('wrong'), env)).status).toBe(401);
    expect((await handleStats(get(env.STATS_KEY), {})).status).toBe(503);
  });
  it('returns the counts, asking for no more than 90 days and never trusting the input in the query', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ data: [{ day: '2026-12-18', event: 'visit', a: 'direct', b: '', n: '12' }] }), { status: 200 })) as unknown as typeof fetch;
    const res = await handleStats(get(env.STATS_KEY, "?days=9999'; DROP"), env, f);
    expect(res.status).toBe(200);
    expect((await res.json()).rows[0]).toEqual({ day: '2026-12-18', event: 'visit', a: 'direct', b: '', n: 12 });
    const sql = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string;
    expect(sql).toContain("INTERVAL '30' DAY"); // a non-number falls back to 30
    expect(statsQuery(9999)).toContain("INTERVAL '90' DAY");
    expect(statsQuery(-5)).toContain("INTERVAL '1' DAY");
  });
  it('reports a failure without details when the query service refuses', async () => {
    const f = vi.fn(async () => new Response('secret detail', { status: 500 })) as unknown as typeof fetch;
    const res = await handleStats(get(env.STATS_KEY), env, f);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('secret');
  });
  it('compares keys without leaking length or position', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });
});

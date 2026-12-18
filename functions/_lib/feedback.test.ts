// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { handleFeedback, LIMITS, type Env } from './feedback';

const env: Env = { RESEND_API_KEY: 'key_test', FEEDBACK_TO: 'owner@example.test' };
const ORIGIN = 'https://beta.example.pages.dev';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]);

function post(fields: Record<string, string | File>, headers: Record<string, string> = { Origin: ORIGIN }) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return new Request(`${ORIGIN}/api/feedback`, { method: 'POST', body: form, headers });
}
const ok = () => vi.fn(async () => new Response('{}', { status: 200 })) as unknown as typeof fetch;
const sent = (f: typeof fetch) => JSON.parse(((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1] as RequestInit).body as string);

const good = { message: 'The Next button did nothing.', type: 'bug', elapsed: '9000', context: JSON.stringify({ route: '/q/C2/1', build: 'abc1234', browser: 'TestBrowser' }) };

describe('feedback function', () => {
  it('emails a valid report with the details and sends the key only to the email service', async () => {
    const f = ok();
    const res = await handleFeedback(post(good), env, f);
    expect(res.status).toBe(200);
    const call = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toBe('https://api.resend.com/emails');
    expect((call[1] as RequestInit).headers).toMatchObject({ Authorization: 'Bearer key_test' });
    const body = sent(f);
    expect(body.to).toEqual(['owner@example.test']);
    expect(body.subject).toBe('[Spikeline beta] Bug: The Next button did nothing.');
    expect(body.text).toContain('route: /q/C2/1');
    expect(body.text).toContain('build: abc1234');
  });

  it('refuses posts from other sites, and posts with no origin', async () => {
    expect((await handleFeedback(post(good, { Origin: 'https://evil.example' }), env, ok())).status).toBe(403);
    expect((await handleFeedback(post(good, {}), env, ok())).status).toBe(403);
  });

  it('allows extra origins you list', async () => {
    const res = await handleFeedback(post(good, { Origin: 'https://beta.example.org' }), { ...env, ALLOWED_ORIGINS: 'https://beta.example.org' }, ok());
    expect(res.status).toBe(200);
  });

  it('says it is not set up rather than failing silently, and never leaks the settings', async () => {
    const res = await handleFeedback(post(good), {}, ok());
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain('key_test');
  });

  it('needs a message', async () => {
    expect((await handleFeedback(post({ ...good, message: '   ' }), env, ok())).status).toBe(400);
  });

  it('quietly drops bots: filled hidden field, or sent too fast, and sends no email', async () => {
    const f = ok();
    expect((await handleFeedback(post({ ...good, website: 'http://spam' }), env, f)).status).toBe(200);
    expect((await handleFeedback(post({ ...good, elapsed: '200' }), env, f)).status).toBe(200);
    expect(f).not.toHaveBeenCalled();
  });

  it('keeps only known details, so answers or anything else can’t ride along', async () => {
    const f = ok();
    const context = JSON.stringify({ route: '/hub', answers: { 'C1.1': { ease: 3 } }, aboutYou: { preferredName: 'Alex' }, localStorage: 'secret', recentErrors: ['TypeError: x is undefined'] });
    await handleFeedback(post({ ...good, context }), env, f);
    const text = sent(f).text as string;
    expect(text).toContain('route: /hub');
    expect(text).toContain('TypeError: x is undefined');
    expect(text).not.toMatch(/C1\.1|Alex|secret|answers|aboutYou/);
  });

  it('attaches a real image and refuses other files', async () => {
    const f = ok();
    const res = await handleFeedback(post({ ...good, screenshot: new File([JPEG], 'a.jpg', { type: 'image/jpeg' }) }), env, f);
    expect(res.status).toBe(200);
    expect(sent(f).attachments[0].filename).toBe('screenshot.jpg');
    const bad = await handleFeedback(post({ ...good, screenshot: new File(['<script>alert(1)</script>'], 'x.jpg', { type: 'image/jpeg' }) }), env, ok());
    expect(bad.status).toBe(400);
  });

  it('refuses oversized screenshots', async () => {
    const big = new Uint8Array(LIMITS.image + 1);
    big.set(JPEG);
    expect((await handleFeedback(post({ ...good, screenshot: new File([big], 'a.jpg') }), env, ok())).status).toBe(413);
  });

  it('uses a valid email only as reply-to, and ignores a bad one', async () => {
    const f1 = ok();
    await handleFeedback(post({ ...good, email: 'tester@example.test' }), env, f1);
    expect(sent(f1).reply_to).toBe('tester@example.test');
    const f2 = ok();
    await handleFeedback(post({ ...good, email: 'not an email' }), env, f2);
    expect(sent(f2).reply_to).toBeUndefined();
  });

  it('cannot be used to inject email headers through the message', async () => {
    const f = ok();
    await handleFeedback(post({ ...good, message: 'Hi\r\nBcc: someone@else.test\nSecond line' }), env, f);
    expect(sent(f).subject).not.toMatch(/[\r\n]/);
  });

  it('reports a failure, without details, when the email service refuses', async () => {
    const down = vi.fn(async () => new Response('nope', { status: 500 })) as unknown as typeof fetch;
    const res = await handleFeedback(post(good), env, down);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('nope');
  });
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Request } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { LOCKED_STATE } from './unlocked';

const seed = JSON.parse(readFileSync(new URL('./seed.json', import.meta.url), 'utf8'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const withSeed = (page: Page) => page.addInitScript((s) => { if (!localStorage.getItem('spikeline:v1')) localStorage.setItem('spikeline:v1', JSON.stringify(s)); }, seed);
const body = (r: Request) => r.postDataBuffer()!.toString('utf8');

const ROUTES = ['/', '/how-it-works', '/about-you', '/hub', '/q/C2/1', '/reflection', '/results', '/results/area/planning', '/share', '/print?preset=work', '/settings', '/support', '/next-steps', '/about-this-tool', '/privacy', '/view?d=bad'];

test.describe('the beta password screen', () => {
  test.use({ storageState: LOCKED_STATE });

  test('is the first thing anyone sees, on any address, and explains the beta', async ({ page }) => {
    await page.goto('/#/hub');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome to the Spikeline beta');
    await expect(page.getByText('We want to hear what’s confusing')).toBeVisible();
    await expect(page.getByText('honest', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('Report a bug', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('follow-up survey')).toBeVisible();
    await expect(page.getByText('about 10 days')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your sections' })).toHaveCount(0); // the app is not behind it
    await expect(page.getByRole('button', { name: 'Need support?' })).toBeVisible();
  });

  test('says when the password is wrong, and lets the right one in to the page that was asked for', async ({ page }) => {
    await page.goto('/#/hub');
    await page.getByLabel('Beta password').fill('wrong-password');
    await page.getByRole('button', { name: /^Enter/ }).click();
    await expect(page.getByRole('alert')).toContainText('That password isn’t right');
    await expect(page.getByLabel('Beta password')).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('spikeline:beta'))).toBeNull();

    await page.getByLabel('Beta password').fill('SpikeBeta26 '); // a trailing space from a phone keyboard is fine
    await page.getByRole('button', { name: /^Enter/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Your sections' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page).toHaveURL(/#\/hub$/);
  });

  test('is case-sensitive, stays unlocked after a reload, and shows the beta tag', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Beta password').fill('spikebeta26');
    await page.getByRole('button', { name: /^Enter/ }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByLabel('Beta password').fill('SpikeBeta26');
    await page.getByRole('button', { name: /^Enter/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Map your spiky profile' })).toBeVisible();
    await expect(page.locator('.beta-tag')).toHaveText('Beta');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Map your spiky profile' })).toBeVisible();
    await expect(page.getByText(/Beta version/)).toBeVisible();
  });

  test('can show the password, and the password is never stored in readable form', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Beta password').fill('SpikeBeta26');
    await expect(page.getByLabel('Beta password')).toHaveAttribute('type', 'password');
    await page.getByLabel('Show the password').check();
    await expect(page.getByLabel('Beta password')).toHaveAttribute('type', 'text');
    const scripts = await page.evaluate(async () => (await Promise.all([...document.scripts].filter((s) => s.src).map((s) => fetch(s.src).then((r) => r.text())))).join('\n'));
    expect(scripts).not.toContain('SpikeBeta26');
  });

  test('has the Report a bug button even before sign-in, so login problems can be reported', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Report a bug' })).toBeVisible();
  });

  for (const theme of ['bright-light', 'bright-dark', 'calm-light', 'calm-dark', 'lowstim-light', 'lowstim-dark']) {
    test(`password screen passes axe in ${theme}`, async ({ page }) => {
      const [colours, background] = theme.split('-');
      await page.addInitScript(([c, b]) => localStorage.setItem('spikeline:v1', JSON.stringify({ schemaVersion: 1, bankVersion: '1.0.0', createdAt: '', updatedAt: '', settings: { colours: c, background: b, font: 'default', textSize: 100, lineSpacing: 'normal', letterSpacing: 'normal', motion: 'off', layout: 'auto' }, aboutYou: {}, optedInModules: [], answers: {}, reflection: {}, shareDrafts: {}, flags: {} })), [colours, background]);
      await page.goto('/');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`)).toEqual([]);
    });
  }
});

test.describe('the Report a bug button', () => {
  test('is on every page', async ({ page }) => {
    await withSeed(page);
    for (const route of ROUTES) {
      await page.goto(`/#${route}`);
      await expect(page.getByRole('button', { name: 'Report a bug' }), route).toBeVisible();
    }
  });

  test('sends what was written, the page details and a screenshot, and shows what it will send first', async ({ page }) => {
    await withSeed(page);
    let captured: Request | undefined;
    await page.route('**/api/feedback', async (route) => { captured = route.request(); await route.fulfill({ json: { ok: true } }); });
    await page.goto('/#/q/C2/3');
    await page.getByRole('button', { name: 'Report a bug' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Nothing is sent until you press Send');
    await expect(page.getByLabel(/What happened/)).toBeFocused();
    await dialog.getByText('What else we send').click();
    await expect(dialog).toContainText('/q/C2/3');
    await expect(dialog).toContainText('never include your answers');

    await page.getByRole('radio', { name: /confusing/ }).check();
    await page.getByLabel(/What happened/).fill('I could not tell what “hard day” meant.');
    await page.getByLabel(/Your email/).fill('tester@example.test');
    await dialog.locator('input[type=file]').setInputFiles({ name: 'screen.png', mimeType: 'image/png', buffer: PNG });
    await expect(dialog.getByRole('img', { name: /Preview of the screenshot/ })).toBeVisible();
    await page.waitForTimeout(1700); // a real person takes a moment
    await dialog.getByRole('button', { name: 'Send report' }).click();
    await expect(dialog).toContainText('Thank you. We’ve got your report.');
    await expect(dialog.getByText('Thank you. We’ve got your report.')).toBeFocused();

    const text = body(captured!);
    expect(captured!.method()).toBe('POST');
    expect(captured!.url()).toMatch(/\/api\/feedback$/);
    expect(text).toContain('I could not tell what “hard day” meant.');
    expect(text).toContain('name="type"');
    expect(text).toContain('confusing');
    expect(text).toContain('tester@example.test');
    expect(text).toContain('filename="screenshot.jpg"');
    expect(text).toContain('image/jpeg');
    const ctx = JSON.parse(text.split('name="context"')[1].split('\r\n\r\n')[1].split('\r\n--')[0]);
    expect(ctx.route).toBe('/q/C2/3');
    expect(ctx.pageTitle).toContain('Getting started and switching');
    expect(ctx.viewport).toMatch(/^\d+×\d+$/);
    expect(ctx.build).toBeTruthy();
    expect(ctx.exampleData).toBe(false);
    expect(ctx.answeredItems).toBeGreaterThan(0);
  });

  test('never sends answers, notes or names, even with a full set of answers saved', async ({ page }) => {
    await withSeed(page);
    let captured: Request | undefined;
    await page.route('**/api/feedback', async (route) => { captured = route.request(); await route.fulfill({ json: { ok: true } }); });
    await page.goto('/#/results');
    await page.getByRole('button', { name: 'Report a bug' }).click();
    await page.getByLabel(/What happened/).fill('Chart looks odd.');
    await page.waitForTimeout(1700);
    await page.getByRole('button', { name: 'Send report' }).click();
    await expect(page.getByRole('dialog')).toContainText('Thank you');
    const text = body(captured!);
    expect(text).not.toMatch(/C1\.1|C13\.|"ease"|"cost"|answeredAt|fantasy series|Alex|preferredName|shareDrafts/);
  });

  test('cuts a shared Spikeprint link down to the page name', async ({ page }) => {
    let captured: Request | undefined;
    await page.route('**/api/feedback', async (route) => { captured = route.request(); await route.fulfill({ json: { ok: true } }); });
    await page.goto('/#/view?d=SECRETPAYLOAD123');
    await page.getByRole('button', { name: 'Report a bug' }).click();
    await page.getByLabel(/What happened/).fill('Link problem.');
    await page.waitForTimeout(1700);
    await page.getByRole('button', { name: 'Send report' }).click();
    await expect(page.getByRole('dialog')).toContainText('Thank you');
    expect(body(captured!)).not.toContain('SECRETPAYLOAD123');
    expect(body(captured!)).toContain('"route":"/view"');
  });

  test('asks for a description before sending, and sends nothing without one', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/feedback', async (route) => { calls++; await route.fulfill({ json: { ok: true } }); });
    await page.goto('/#/hub');
    await page.getByRole('button', { name: 'Report a bug' }).click();
    await page.getByRole('button', { name: 'Send report' }).click();
    await expect(page.getByRole('alert')).toContainText('Please tell us what happened.');
    await expect(page.getByLabel(/What happened/)).toBeFocused();
    expect(calls).toBe(0);
  });

  test('keeps what was typed and offers a copy if sending fails', async ({ page }) => {
    await page.route('**/api/feedback', (route) => route.fulfill({ status: 502, json: { ok: false } }));
    await page.goto('/#/hub');
    await page.getByRole('button', { name: 'Report a bug' }).click();
    await page.getByLabel(/What happened/).fill('Something broke.');
    await page.waitForTimeout(1700);
    await page.getByRole('button', { name: 'Send report' }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('We couldn’t send your report');
    await expect(page.getByLabel(/What happened/)).toHaveValue('Something broke.');
    await page.getByRole('button', { name: 'Copy report' }).click();
    await expect(page.getByRole('dialog').getByRole('status')).toContainText(/Copied|couldn’t copy/);
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('works by keyboard: opens, closes with Esc, and gives focus back', async ({ page }) => {
    await page.goto('/#/hub');
    const button = page.getByRole('button', { name: 'Report a bug' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('does not cover the last bit of a page, and is hidden when printing', async ({ page }) => {
    await withSeed(page);
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto('/#/q/C2/1');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const nav = await page.locator('.q-nav').boundingBox();
    const fab = await page.getByRole('button', { name: 'Report a bug' }).boundingBox();
    expect(nav!.y + nav!.height).toBeLessThanOrEqual(fab!.y + 1);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('button', { name: 'Report a bug' })).toBeHidden();
  });

  test('dialog buttons stay readable on a phone (the Close button is not squashed)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/hub');
    for (const open of ['Report a bug', 'Need support?']) {
      await page.getByRole('button', { name: open }).click();
      const close = page.getByRole('dialog').getByRole('button', { name: 'Close' }).first();
      const box = await close.boundingBox();
      expect(box!.width, `${open} dialog`).toBeGreaterThan(90);
      expect(box!.height, `${open} dialog`).toBeLessThan(70);
      await page.keyboard.press('Escape');
    }
  });

  test('refuses an image it cannot read, with a plain message', async ({ page }) => {
    await page.goto('/#/hub');
    await page.getByRole('button', { name: 'Report a bug' }).click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await expect(page.getByRole('alert').filter({ hasText: 'couldn’t use that image' })).toBeVisible();
  });

  for (const theme of ['bright-light', 'bright-dark', 'calm-light', 'calm-dark', 'lowstim-light', 'lowstim-dark']) {
    test(`the report form passes axe in ${theme}`, async ({ page }) => {
      const [colours, background] = theme.split('-');
      await page.addInitScript(([c, b, s]) => localStorage.setItem('spikeline:v1', JSON.stringify({ ...(s as object), settings: { ...(s as { settings: object }).settings, colours: c, background: b } })), [colours, background, seed]);
      await page.goto('/#/hub');
      await page.getByRole('button', { name: 'Report a bug' }).click();
      await page.getByRole('dialog').getByText('What else we send').click();
      let results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`), 'form').toEqual([]);
      await page.getByRole('dialog').getByRole('button', { name: 'Send report' }).click(); // shows the “please tell us” error
      results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`), 'form with error').toEqual([]);
    });
  }
});

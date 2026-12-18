import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Request } from '@playwright/test';
import { readFileSync } from 'node:fs';

const seed = JSON.parse(readFileSync(new URL('./seed.json', import.meta.url), 'utf8'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** Records every count the app sends, and answers like the real server would. */
async function capture(page: Page) {
  const events: Record<string, unknown>[] = [];
  await page.route('**/api/event', async (route) => {
    events.push(JSON.parse(route.request().postData() ?? '{}'));
    await route.fulfill({ status: 204 });
  });
  return events;
}
const withSeed = (page: Page, extra: Record<string, unknown> = {}) =>
  page.addInitScript(([s, e]) => { if (!localStorage.getItem('spikeline:v1')) localStorage.setItem('spikeline:v1', JSON.stringify({ ...(s as object), ...(e as object) })); }, [seed, extra]);
const store = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);

test.describe('the one-time choice about return visits', () => {
  test('is calm and fair: both answers look the same, nothing is pre-selected, and nothing is stored until you choose', async ({ page }) => {
    await capture(page);
    await withSeed(page);
    await page.goto('/#/hub');
    const card = page.getByRole('region', { name: 'Can we count your return visits?' });
    await expect(card).toBeVisible();
    const yes = card.getByRole('button', { name: /Yes/ });
    const no = card.getByRole('button', { name: 'No thanks' });
    const [a, b] = await Promise.all([yes.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color, getComputedStyle(e).fontWeight].join()), no.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color, getComputedStyle(e).fontWeight].join())]);
    expect(a).toBe(b);
    expect(await store(page, 'spikeline:visits')).toBeNull();
    expect(await store(page, 'spikeline:counts')).toBeNull();
    await expect(card).toContainText('Saying no changes nothing about how Spikeline works');
  });

  test('No thanks: nothing is kept on the device, and the question goes away for good', async ({ page }) => {
    await capture(page);
    await withSeed(page);
    await page.goto('/#/hub');
    await page.getByRole('button', { name: 'No thanks' }).click();
    await expect(page.getByRole('region', { name: 'Can we count your return visits?' })).toHaveCount(0);
    expect(await store(page, 'spikeline:visits')).toBeNull();
    expect(JSON.parse((await store(page, 'spikeline:counts'))!)).toMatchObject({ returns: 'no' });
    await page.reload();
    await expect(page.getByRole('region', { name: 'Can we count your return visits?' })).toHaveCount(0);
  });

  test('Yes: keeps one small dated note and counts a first visit; a later day counts as returning, once', async ({ page }) => {
    const events = await capture(page);
    await withSeed(page);
    await page.goto('/#/hub');
    await page.getByRole('button', { name: /Yes, count/ }).click();
    const note = JSON.parse((await store(page, 'spikeline:visits'))!);
    expect(Object.keys(note).sort()).toEqual(['first', 'last']); // nothing else, no ID
    expect(events).toContainEqual({ e: 'return', n: 1, a: '0' });
    expect(events).toContainEqual({ e: 'consent', v: 'yes' });
    // Pretend it is a few days later.
    await page.evaluate(() => localStorage.setItem('spikeline:visits', JSON.stringify({ first: '2020-01-01', last: '2020-01-02' })));
    events.length = 0;
    await page.reload();
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForTimeout(300);
    expect(events.filter((e) => e.e === 'return')).toEqual([{ e: 'return', n: 0, a: '30+' }]); // once, even after two loads that day
  });

  test('can be changed in Settings, and switching off deletes the note', async ({ page }) => {
    const events = await capture(page);
    await withSeed(page);
    await page.goto('/#/hub');
    await page.getByRole('button', { name: /Yes, count/ }).click();
    await page.goto('/#/settings');
    await page.getByRole('group', { name: /Count my return visits/ }).getByRole('radio', { name: 'No', exact: true }).check();
    expect(await store(page, 'spikeline:visits')).toBeNull();
    await page.getByRole('group', { name: /Count what’s used/ }).getByRole('radio', { name: 'Off', exact: true }).check();
    events.length = 0;
    await page.goto('/#/share');
    expect(events).toEqual([]);
    expect(JSON.parse((await store(page, 'spikeline:counts'))!)).toEqual({ counts: 'off', returns: 'no' });
  });
});

test.describe('what is counted', () => {
  test('a Spikeprint made, with only the format and audience', async ({ page }) => {
    const events = await capture(page);
    await withSeed(page);
    await page.goto('/#/share');
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: 'Make my link' }).click();
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.getByRole('button', { name: /Download Spikeprint \(image\)/ }).click()]);
    await dl.path();
    await page.waitForTimeout(300);
    expect(events).toContainEqual({ e: 'share', f: 'link', p: 'work' });
    expect(events).toContainEqual({ e: 'share', f: 'image', p: 'work' });
    expect(JSON.stringify(events)).not.toMatch(/Alex|C1\.1|ease|summary|name/);
  });

  test('a made-up example profile is never counted', async ({ page }) => {
    const events = await capture(page);
    await withSeed(page, { flags: { ...seed.flags, example: true } });
    await page.goto('/#/share');
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: 'Make my link' }).click();
    await page.waitForTimeout(300);
    expect(events.filter((e) => e.e === 'share')).toEqual([]);
  });

  test('finishing a main section is counted, an optional personal one is not', async ({ page }) => {
    const events = await capture(page);
    await page.goto('/#/q/C11/1');
    for (let i = 0; i < 6; i++) {
      const finish = page.getByRole('button', { name: /Finish section/ });
      if (await finish.isVisible().catch(() => false)) { await finish.click(); break; }
      await page.getByRole('button', { name: /^Next/ }).click();
    }
    await page.waitForTimeout(300);
    expect(events).toContainEqual({ e: 'section', s: 'C11' });
    events.length = 0;
    await page.goto('/#/q/M1/1');
    for (let i = 0; i < 14; i++) {
      const finish = page.getByRole('button', { name: /Finish section/ });
      if (await finish.isVisible().catch(() => false)) { await finish.click(); break; }
      await page.getByRole('button', { name: /^Next/ }).click();
    }
    await page.waitForTimeout(300);
    expect(events.filter((e) => e.e === 'section')).toEqual([]);
  });

  test('opening a shared link is counted, with nothing about what is in it', async ({ page, browser }) => {
    await withSeed(page);
    await page.goto('/#/share');
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: 'Make my link' }).click();
    const link = await page.getByLabel('Your private link').inputValue();
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'spikeline:beta', value: 'd31d5e61eb611446' }] }] } });
    const viewer = await ctx.newPage();
    const events = await capture(viewer);
    await viewer.goto(link);
    await expect(viewer.getByRole('heading', { level: 1 })).toBeVisible();
    await viewer.waitForTimeout(300);
    expect(events).toEqual([{ e: 'link_opened' }]);
    await ctx.close();
  });

  test('nothing is sent when the browser asks not to be tracked', async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'spikeline:beta', value: 'd31d5e61eb611446' }] }] } });
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true }));
    const page = await ctx.newPage();
    const events = await capture(page);
    await withSeed(page);
    await page.goto('/#/hub');
    await expect(page.getByRole('region', { name: 'Can we count your return visits?' })).toHaveCount(0); // not even asked
    await page.goto('/#/settings');
    await expect(page.getByText('Your browser is asking sites not to track you')).toBeVisible();
    expect(events).toEqual([]);
    await ctx.close();
  });

  test('every request the app makes for counting goes to its own address, and the stats page counts nothing', async ({ page }) => {
    const hosts = new Set<string>();
    page.on('request', (r: Request) => hosts.add(new URL(r.url()).hostname));
    const events = await capture(page);
    await withSeed(page);
    await page.route('**/api/stats*', (route) => route.fulfill({ json: { ok: true, rows: [] } }));
    await page.goto('/#/stats');
    await page.waitForTimeout(300);
    expect([...hosts]).toEqual(['localhost']);
    expect(events).toEqual([]);
  });
});

test.describe('the Privacy page and stats page', () => {
  test('the Privacy page explains the counts plainly', async ({ page }) => {
    await page.goto('/#/privacy');
    const main = page.locator('main');
    await expect(main.getByRole('heading', { name: 'Anonymous counts' })).toBeVisible();
    for (const text of ['They don’t identify you', 'never the full address', 'IP address, browser details', 'There are no cookies', 'Do Not Track or Global Privacy Control', 'only if you say yes']) {
      await expect(main).toContainText(new RegExp(text, 'i'));
    }
  });

  test('the stats page asks for a key, never saves it, and shows the numbers', async ({ page }) => {
    let auth = '';
    await page.route('**/api/stats*', (route) => {
      auth = route.request().headers()['authorization'] ?? '';
      if (auth !== 'Bearer right-key') return route.fulfill({ status: 401, json: { ok: false } });
      return route.fulfill({ json: { ok: true, rows: [
        { day: '2026-12-18', event: 'visit', a: 'social', b: 'Instagram', n: 30 }, { day: '2026-12-18', event: 'share', a: 'pdf', b: 'work', n: 4 },
        { day: '2026-12-18', event: 'return', a: 'new', b: '0', n: 8 }, { day: '2026-12-18', event: 'return', a: 'returning', b: '1-6', n: 8 },
        { day: '2026-12-18', event: 'link_opened', a: '', b: '', n: 6 }, { day: '2026-12-18', event: 'section', a: 'C1', b: '', n: 12 },
      ] } });
    });
    await page.goto('/#/stats');
    await page.getByLabel('Stats key').fill('wrong');
    await page.getByRole('button', { name: 'Show stats' }).click();
    await expect(page.getByRole('alert')).toContainText('That key isn’t right');
    await page.getByLabel('Stats key').fill('right-key');
    await page.getByRole('button', { name: 'Show stats' }).click();
    await expect(page.getByText('30 times the site was opened')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Social: Instagram' }).or(page.getByRole('rowheader', { name: 'Social: Instagram' }))).toBeVisible();
    await expect(page.getByText('50%').first()).toBeVisible();
    await expect(page.getByText('6 shared links opened')).toBeVisible();
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('right-key');
  });
});

test.describe('accessibility of the new screens', () => {
  for (const theme of ['bright-light', 'bright-dark', 'calm-light', 'calm-dark', 'lowstim-light', 'lowstim-dark']) {
    test(`choice card, Settings, Privacy and Stats pass axe in ${theme}`, async ({ page }) => {
      const [colours, background] = theme.split('-');
      await page.route('**/api/event', (r) => r.fulfill({ status: 204 }));
      await page.route('**/api/stats*', (r) => r.fulfill({ json: { ok: true, rows: [{ day: '2026-12-18', event: 'visit', a: 'direct', b: '', n: 3 }, { day: '2026-12-18', event: 'section', a: 'C1', b: '', n: 2 }] } }));
      await withSeed(page, { settings: { ...seed.settings, colours, background } });
      for (const route of ['/hub', '/settings', '/privacy', '/stats']) {
        await page.goto(`/#${route}`);
        if (route === '/stats') {
          await page.getByLabel('Stats key').fill('k');
          await page.getByRole('button', { name: 'Show stats' }).click();
          await expect(page.getByText('times the site was opened')).toBeVisible();
        }
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`), route).toEqual([]);
      }
    });
  }
});

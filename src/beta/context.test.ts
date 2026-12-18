import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../storage/defaults';
import { collectContext, describeContext } from './context';

const input = { route: '/view?d=SECRETPAYLOAD', settings: DEFAULT_SETTINGS, canSave: true, exampleData: false, answeredItems: 12 };

describe('bug report details', () => {
  it('never includes answers, names, notes or link contents', () => {
    const ctx = collectContext(input);
    const json = JSON.stringify(ctx);
    expect(json).not.toContain('SECRETPAYLOAD'); // shared Spikeprint links are cut down to the route
    expect(ctx.route).toBe('/view');
    for (const forbidden of ['answers', 'aboutYou', 'reflection', 'preferredName', 'shareDrafts', 'whatHelps']) expect(json).not.toContain(forbidden);
    expect(ctx.answeredItems).toBe(12); // a count, not the answers
  });

  it('can be shown to the person as plain rows before sending', () => {
    const rows = describeContext(collectContext(input));
    expect(rows.find(([k]) => k === 'Page')?.[1]).toBe('/view');
    expect(rows.find(([k]) => k.startsWith('Number of questions answered'))?.[1]).toBe('12');
    expect(rows.every(([k, v]) => k && v !== undefined)).toBe(true);
  });
});

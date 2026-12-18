import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAnalyticsStorage, countsAllowed, getPrefs, getVisitNote, setCounts, setReturns, shouldAskAboutReturns } from './prefs';
import { track, COUNTED_SECTION } from './track';
import { ageBucket, noteVisit } from './visits';

let fetchMock: ReturnType<typeof vi.fn>;
const sent = () => fetchMock.mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string));

beforeEach(() => {
  window.localStorage.clear();
  fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

describe('choices', () => {
  it('counts what is used by default, and has not asked about return visits yet', () => {
    expect(getPrefs()).toEqual({ counts: 'on', returns: undefined });
    expect(countsAllowed()).toBe(true);
    expect(shouldAskAboutReturns()).toBe(true);
  });
  it('stores nothing on the device until a choice is made', () => {
    track({ e: 'link_opened' });
    expect(window.localStorage.length).toBe(0);
  });
  it('stops everything when counts are switched off, and withdraws the return-visit choice', () => {
    setReturns('yes');
    noteVisit('2026-12-01');
    expect(getVisitNote()).toBeDefined();
    setCounts(false);
    expect(getVisitNote()).toBeUndefined();
    expect(getPrefs()).toEqual({ counts: 'off', returns: 'no' });
    fetchMock.mockClear();
    track({ e: 'share', f: 'pdf', p: 'work' });
    expect(fetchMock).not.toHaveBeenCalled();
    setCounts(true);
    expect(getPrefs().returns).toBe('no'); // switching back on does not quietly turn return visits on again
  });
  it('does nothing, and does not even ask, when the browser says not to track', () => {
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
    expect(countsAllowed()).toBe(false);
    expect(shouldAskAboutReturns()).toBe(false);
    track({ e: 'link_opened' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('honours Global Privacy Control too', () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    expect(countsAllowed()).toBe(false);
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: undefined, configurable: true });
  });
  it('Delete everything clears the choices and the note', () => {
    setReturns('yes');
    noteVisit('2026-12-01');
    clearAnalyticsStorage();
    expect(window.localStorage.length).toBe(0);
  });
});

describe('sending a count', () => {
  it('posts only the label to the site’s own address, with no cookies or referrer', () => {
    track({ e: 'share', f: 'image', p: 'friends' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('./api/event');
    expect(init).toMatchObject({ method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true });
    expect(sent()[0]).toEqual({ e: 'share', f: 'image', p: 'friends' });
  });
  it('never lets a failure get in the way', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(() => track({ e: 'link_opened' })).not.toThrow();
    await Promise.resolve();
  });
  it('counts only the main sections', () => {
    for (const s of ['C1', 'C9', 'C14']) expect(COUNTED_SECTION.test(s), s).toBe(true);
    for (const s of ['C15', 'C0', 'M1', 'M3', 'M4', 'M6', 'M7', 'C1x']) expect(COUNTED_SECTION.test(s), s).toBe(false);
  });
});

describe('return visits (only after yes)', () => {
  it('does nothing for people who have not said yes', () => {
    noteVisit('2026-12-01');
    expect(getVisitNote()).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    setReturns('no');
    noteVisit('2026-12-02');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('counts a first visit, then at most one return a day, with a broad age group and no ID', () => {
    setReturns('yes');
    noteVisit('2026-12-01'); // first
    noteVisit('2026-12-01'); // same day: nothing
    noteVisit('2026-12-03'); // returning, 2 days
    noteVisit('2026-12-03'); // same day: nothing
    noteVisit('2027-01-20'); // returning, 50 days
    expect(sent()).toEqual([{ e: 'return', n: 1, a: '0' }, { e: 'return', n: 0, a: '1-6' }, { e: 'return', n: 0, a: '30+' }]);
    expect(getVisitNote()).toEqual({ first: '2026-12-01', last: '2027-01-20' });
    expect(JSON.stringify(window.localStorage.getItem('spikeline:visits'))).not.toMatch(/id|uuid|random/i);
  });
  it('groups the time since the first visit broadly', () => {
    expect([0, 1, 6, 7, 29, 30, 400].map(ageBucket)).toEqual(['0', '1-6', '1-6', '7-29', '7-29', '30+', '30+']);
  });
  it('deletes the note when the person says no later', () => {
    setReturns('yes');
    noteVisit('2026-12-01');
    setReturns('no');
    expect(getVisitNote()).toBeUndefined();
  });
});

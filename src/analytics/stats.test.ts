import { describe, expect, it } from 'vitest';
import { summarise, type Row } from './stats';

const r = (event: string, a: string, b: string, n: number, day = '2026-12-18'): Row => ({ day, event, a, b, n });

describe('stats summary', () => {
  const rows: Row[] = [
    r('visit', 'social', 'Instagram', 30), r('visit', 'direct', '', 10, '2026-12-19'), r('visit', 'search', 'Google', 5),
    r('return', 'new', '0', 8), r('return', 'returning', '1-6', 6), r('return', 'returning', '30+', 2),
    r('share', 'pdf', 'work', 4), r('share', 'link', 'friends', 5), r('share', 'image', 'work', 1),
    r('link_opened', '', '', 10),
    r('section', 'C1', '', 20), r('section', 'C2', '', 15),
    r('consent', 'yes', '', 8), r('consent', 'no', '', 2),
  ];
  const s = summarise(rows);

  it('totals visits and shows where they came from, biggest first', () => {
    expect(s.visits.total).toBe(45);
    expect(s.visits.sources[0]).toEqual(['Social: Instagram', 30]);
    expect(s.visits.byDay).toEqual([['2026-12-18', 35], ['2026-12-19', 10]]);
  });
  it('works out the return rate only from people who said yes, in broad age groups', () => {
    expect(s.returns).toMatchObject({ new: 8, returning: 8, total: 16, rate: 0.5 });
    expect(s.returns.byAge).toEqual([['1-6', 6], ['7-29', 0], ['30+', 2]]);
  });
  it('counts Spikeprints by format and audience, and how many shared links were opened', () => {
    expect(s.shares.total).toBe(10);
    expect(s.shares.byFormat[0]).toEqual(['link', 5]);
    expect(s.shares.byPreset).toEqual([['work', 5], ['friends', 5]].sort((a, b) => (b[1] as number) - (a[1] as number) || (a[0] as string).localeCompare(b[0] as string)));
    expect(s.linksOpened).toEqual({ total: 10, perLinkShared: 2 });
  });
  it('lists every core section in order, including ones nobody finished', () => {
    expect(s.sections).toHaveLength(14);
    expect(s.sections[0]).toEqual(['C1', 20]);
    expect(s.sections[13]).toEqual(['C14', 0]);
  });
  it('gives the opt-in rate, and no rates when there is nothing to divide', () => {
    expect(s.consent).toEqual({ yes: 8, no: 2, rate: 0.8 });
    const empty = summarise([]);
    expect(empty.returns.rate).toBeUndefined();
    expect(empty.consent.rate).toBeUndefined();
    expect(empty.linksOpened.perLinkShared).toBeUndefined();
  });
});

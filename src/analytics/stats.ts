export interface Row { day: string; event: string; a: string; b: string; n: number }

export interface Summary {
  visits: { total: number; byDay: [string, number][]; sources: [string, number][] };
  returns: { new: number; returning: number; total: number; rate?: number; byAge: [string, number][] };
  shares: { total: number; byFormat: [string, number][]; byPreset: [string, number][] };
  linksOpened: { total: number; perLinkShared?: number };
  sections: [string, number][];
  consent: { yes: number; no: number; rate?: number };
}

const add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
const sorted = (m: Map<string, number>): [string, number][] => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const SECTION_ORDER = Array.from({ length: 14 }, (_, i) => `C${i + 1}`);
const AGE_ORDER = ['1-6', '7-29', '30+'];

const SOURCE_NAMES: Record<string, string> = { direct: 'Direct (typed, bookmarked, or no information)', search: 'Search', social: 'Social', campaign: 'Tagged link', other: 'Other site' };
export const sourceLabel = (kind: string, detail: string) => (detail ? `${SOURCE_NAMES[kind] ?? kind}: ${detail}` : SOURCE_NAMES[kind] ?? kind);

/** Turns the raw counts into the numbers shown on the stats page. */
export function summarise(rows: Row[]): Summary {
  const visitDays = new Map<string, number>();
  const sources = new Map<string, number>();
  const age = new Map<string, number>();
  const formats = new Map<string, number>();
  const presets = new Map<string, number>();
  const sections = new Map<string, number>();
  let visits = 0, isNew = 0, returning = 0, shares = 0, opened = 0, linkShares = 0, yes = 0, no = 0;

  for (const r of rows) {
    switch (r.event) {
      case 'visit': visits += r.n; add(visitDays, r.day, r.n); add(sources, sourceLabel(r.a, r.b), r.n); break;
      case 'return': if (r.a === 'new') isNew += r.n; else { returning += r.n; add(age, r.b, r.n); } break;
      case 'share': shares += r.n; add(formats, r.a, r.n); add(presets, r.b, r.n); if (r.a === 'link') linkShares += r.n; break;
      case 'link_opened': opened += r.n; break;
      case 'section': add(sections, r.a, r.n); break;
      case 'consent': if (r.a === 'yes') yes += r.n; else no += r.n; break;
    }
  }
  const dayList = [...visitDays.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const returnTotal = isNew + returning;
  return {
    visits: { total: visits, byDay: dayList, sources: sorted(sources) },
    returns: { new: isNew, returning, total: returnTotal, rate: returnTotal ? returning / returnTotal : undefined, byAge: AGE_ORDER.map((k) => [k, age.get(k) ?? 0] as [string, number]) },
    shares: { total: shares, byFormat: sorted(formats), byPreset: sorted(presets) },
    linksOpened: { total: opened, perLinkShared: linkShares ? opened / linkShares : undefined },
    sections: SECTION_ORDER.map((k) => [k, sections.get(k) ?? 0] as [string, number]),
    consent: { yes, no, rate: yes + no ? yes / (yes + no) : undefined },
  };
}

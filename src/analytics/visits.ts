import { countsAllowed, getPrefs, getVisitNote, setVisitNote } from './prefs';
import { track } from './track';

const ymd = (d = new Date()) => d.toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000));
export const ageBucket = (days: number) => (days < 1 ? '0' : days < 7 ? '1-6' : days < 30 ? '7-29' : '30+');

/**
 * Only for people who said yes to counting return visits. Keeps a note of the first and latest day, and reports at most
 * one coarse count per day: new or returning, and how long since the first visit (in broad groups). No ID is involved.
 */
export function noteVisit(today = ymd()): void {
  if (!countsAllowed() || getPrefs().returns !== 'yes') return;
  const note = getVisitNote();
  if (!note) {
    setVisitNote({ first: today, last: today });
    track({ e: 'return', n: 1, a: '0' });
    return;
  }
  if (note.last === today) return;
  setVisitNote({ first: note.first, last: today });
  track({ e: 'return', n: 0, a: ageBucket(daysBetween(note.first, today)) });
}

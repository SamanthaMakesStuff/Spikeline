// What the person has chosen about anonymous counts. Only the choices are stored on the device (that is allowed: it is how
// a choice is honoured). The "visits" note exists only if they said yes to counting return visits.
import { ANALYTICS } from '../config';

const PREFS_KEY = 'spikeline:counts';
const VISITS_KEY = 'spikeline:visits';

export interface Prefs {
  /** Counting of what is used (shares, sections finished, links opened). On unless switched off. */
  counts: 'on' | 'off';
  /** Return visits: counted only if the person said yes. undefined = not asked yet. */
  returns?: 'yes' | 'no';
}

const read = <T,>(key: string): T | undefined => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
};
const write = (key: string, value: unknown) => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* not saved */ }
};
const remove = (key: string) => {
  try { window.localStorage.removeItem(key); } catch { /* nothing to remove */ }
};

/** The browser is asking not to be tracked (Do Not Track or Global Privacy Control). Always respected. */
export function privacySignalOn(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return navigator.doNotTrack === '1' || nav.globalPrivacyControl === true;
}

export function getPrefs(): Prefs {
  const p = read<Partial<Prefs>>(PREFS_KEY) ?? {};
  return { counts: p.counts === 'off' ? 'off' : 'on', returns: p.returns === 'yes' || p.returns === 'no' ? p.returns : undefined };
}

export const countsAllowed = (): boolean => ANALYTICS && !privacySignalOn() && getPrefs().counts === 'on';

export function setCounts(on: boolean) {
  const p = getPrefs();
  // Switching counts off also withdraws the return-visit choice, so switching back on means being asked again.
  write(PREFS_KEY, { counts: on ? 'on' : 'off', returns: on ? p.returns : 'no' });
  if (!on) remove(VISITS_KEY);
}

export function setReturns(choice: 'yes' | 'no') {
  write(PREFS_KEY, { ...getPrefs(), returns: choice });
  if (choice === 'no') remove(VISITS_KEY); // withdrawing the choice deletes the note
}

/** Should the one-time “count my return visits?” choice be shown? */
export const shouldAskAboutReturns = (): boolean => ANALYTICS && !privacySignalOn() && getPrefs().counts === 'on' && getPrefs().returns === undefined;

export interface VisitNote { first: string; last: string }
export const getVisitNote = () => read<VisitNote>(VISITS_KEY);
export const setVisitNote = (n: VisitNote) => write(VISITS_KEY, n);

/** Used by Delete everything, so a shared computer is left with nothing behind. */
export function clearAnalyticsStorage() {
  remove(PREFS_KEY);
  remove(VISITS_KEY);
}

import { EVENT_ENDPOINT } from '../config';
import { countsAllowed } from './prefs';
import type { PresetId } from '../share/sections';

export type ShareFormat = 'pdf' | 'image' | 'link' | 'print';

/** The only things the app ever reports. Each is a short label from a fixed list; none carries anything a person wrote. */
export type AppEvent =
  | { e: 'share'; f: ShareFormat; p: PresetId }
  | { e: 'link_opened' }
  | { e: 'section'; s: string }
  | { e: 'return'; n: 0 | 1; a: string }
  | { e: 'consent'; v: 'yes' | 'no' };

/** Sends one anonymous count to the site’s own server. Does nothing if counting is off or the browser asks not to be tracked. */
export function track(event: AppEvent): void {
  if (!countsAllowed()) return;
  try {
    void fetch(EVENT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    }).catch(() => undefined);
  } catch {
    /* counting must never get in the way */
  }
}

/** Only the core sections are counted; the optional, more personal ones never are. */
export const COUNTED_SECTION = /^C(1[0-4]|[1-9])$/;

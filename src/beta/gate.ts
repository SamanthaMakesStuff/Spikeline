// Beta password gate. This is a courtesy gate for a private beta, NOT security: the check runs in the browser, so anyone
// who reads the site’s code can see the hash and try guesses. Only a hash is stored, never the password itself.
// To change the password, replace BETA_PASSWORD_HASH with: sha256("spikeline-beta:v1:" + newPassword) in hex.
// Changing it also signs everyone out, because the unlock marker below is taken from the hash.
export const BETA_PASSWORD_HASH = 'd31d5e61eb611446d22c4fff496eb490d6a167add8f0cca9d55e38ab390fbe8c';
const UNLOCK_KEY = 'spikeline:beta';
const marker = () => BETA_PASSWORD_HASH.slice(0, 16);

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Whitespace around the password is ignored, because phone keyboards often add a trailing space. */
export async function checkBetaPassword(input: string): Promise<boolean> {
  return (await sha256Hex(`spikeline-beta:v1:${input.trim()}`)) === BETA_PASSWORD_HASH;
}

export function isUnlocked(): boolean {
  try {
    return window.localStorage.getItem(UNLOCK_KEY) === marker();
  } catch {
    return false;
  }
}

/** Remembers the unlock on this device. Falls back to this visit only if storage isn’t available. */
export function rememberUnlock(): void {
  try {
    window.localStorage.setItem(UNLOCK_KEY, marker());
  } catch {
    /* unlocked for this visit only */
  }
}

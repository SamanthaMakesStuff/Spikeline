// Remembers the last few script errors on the page so a bug report can include them. Messages only, kept in memory.
const recent: string[] = [];
const trim = (s: string) => s.replace(/\s+/g, ' ').slice(0, 200);

export function installErrorBuffer() {
  const push = (m: string) => { recent.push(trim(m)); if (recent.length > 5) recent.shift(); };
  window.addEventListener('error', (e) => push(`${e.message} (${(e.filename ?? '').split('/').pop()}:${e.lineno})`));
  window.addEventListener('unhandledrejection', (e) => push(`Unhandled: ${e.reason instanceof Error ? e.reason.message : String(e.reason)}`));
}

export const getRecentErrors = () => [...recent];

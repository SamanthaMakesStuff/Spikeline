import { useState } from 'react';
import { Link } from 'react-router-dom';
import { OptionGroup } from '../app/ThemePicker';
import { ANALYTICS } from '../config';
import { getPrefs, privacySignalOn, setCounts, setReturns } from './prefs';
import { noteVisit } from './visits';

export function PrivacySettings() {
  const [prefs, setPrefs] = useState(getPrefs);
  const signal = privacySignalOn();
  if (!ANALYTICS) return null;
  const refresh = () => setPrefs(getPrefs());
  return (
    <section className="stack" aria-labelledby="priv-set-h">
      <h2 id="priv-set-h" style={{ fontSize: '1.5rem' }}>Privacy and anonymous counts</h2>
      <p className="prose">Spikeline counts how it’s used in anonymous totals. It never counts your answers, name or anything that identifies you. <Link to="/privacy">Read how it works</Link>.</p>
      {signal && <p role="note" className="callout">Your browser is asking sites not to track you (Do Not Track or Global Privacy Control), so Spikeline counts nothing about you.</p>}
      <OptionGroup
        name="s-counts" legend="Count what’s used (Spikeprints made, sections finished, links opened)"
        value={signal ? 'off' : prefs.counts}
        onChange={(v) => { if (signal) return; setCounts(v === 'on'); refresh(); }}
        options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
      />
      <OptionGroup
        name="s-returns" legend="Count my return visits (keeps a small dated note on this device)"
        value={signal || prefs.counts === 'off' ? 'no' : prefs.returns ?? 'unset'}
        onChange={(v) => { if (signal || v === 'unset') return; setReturns(v as 'yes' | 'no'); if (v === 'yes') noteVisit(); refresh(); }}
        options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]}
      />
      {prefs.returns === undefined && !signal && prefs.counts === 'on' && <p className="hint">You haven’t chosen yet. Nothing is kept on this device until you say yes.</p>}
      <p className="hint prose">Switching either one off deletes the note on this device. Opening the site is counted as a plain total, with no way to tell who opened it. It isn’t counted if your browser sends Do Not Track or Global Privacy Control.</p>
    </section>
  );
}

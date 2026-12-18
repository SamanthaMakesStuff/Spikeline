import { useState } from 'react';
import { Link } from 'react-router-dom';
import { announce } from '../a11y/announce';
import { setReturns, shouldAskAboutReturns } from './prefs';
import { track } from './track';
import { noteVisit } from './visits';

/**
 * The one-time choice about counting return visits. Both answers look and work the same, nothing is pre-selected,
 * and saying no changes nothing about how Spikeline works.
 */
export function ConsentCard() {
  const [show, setShow] = useState(shouldAskAboutReturns);
  if (!show) return null;
  const choose = (choice: 'yes' | 'no') => {
    track({ e: 'consent', v: choice });
    setReturns(choice);
    if (choice === 'yes') noteVisit();
    setShow(false);
    announce(choice === 'yes' ? 'Thank you. We’ll count your return visits.' : 'No problem. We won’t count your return visits.');
  };
  return (
    <section className="panel stack" aria-labelledby="consent-h">
      <h2 id="consent-h" style={{ fontSize: '1.25rem', fontFamily: 'var(--font-sans)', fontWeight: 600 }}>Can we count your return visits?</h2>
      <p className="prose">Spikeline counts how it’s used in anonymous totals, so we can improve it. We can’t tell who you are.</p>
      <p className="prose">If you say yes, we also keep a small note on this device with the date you first came and the date you last came. That lets us count how many people come back. It has no ID, and never your answers or name.</p>
      <p className="prose">Saying no changes nothing about how Spikeline works. You can change your mind any time in Settings. <Link to="/privacy">Read more on the Privacy page</Link>.</p>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => choose('yes')}>Yes, count my return visits</button>
        <button type="button" className="btn" onClick={() => choose('no')}>No thanks</button>
      </div>
    </section>
  );
}

import { useRef, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { announce } from '../a11y/announce';
import { MinimalFrame } from '../app/Layout';
import { usePageTitle } from '../app/usePageTitle';
import { APP_NAME, BETA, BETA_LENGTH_TEXT } from '../config';
import { checkBetaPassword, isUnlocked, rememberUnlock } from './gate';

/** While the beta is on, nothing else shows until the password is entered. The unlock is remembered on this device. */
export function BetaGate({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(() => !BETA || isUnlocked());
  if (unlocked) return <>{children}</>;
  return (
    <MinimalFrame>
      <GateScreen
        onUnlock={() => {
          rememberUnlock();
          setUnlocked(true);
          announce('Welcome to the Spikeline beta');
          // The password screen has gone, so put focus on the new page’s heading.
          setTimeout(() => {
            const h1 = document.querySelector<HTMLElement>('main h1');
            if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus(); }
          }, 50);
        }}
      />
    </MinimalFrame>
  );
}

function GateScreen({ onUnlock }: { onUnlock: () => void }) {
  usePageTitle('Beta');
  const [value, setValue] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) { setError('Please type the beta password.'); input.current?.focus(); return; }
    setBusy(true);
    const ok = await checkBetaPassword(value);
    setBusy(false);
    if (ok) { onUnlock(); return; }
    setError('That password isn’t right. Check it and try again. It starts with a capital letter, and there are no spaces.');
    input.current?.focus();
  };

  return (
    <div className="page page-narrow" style={{ marginInline: 0 }}>
      <div className="stack-lg">
        <div className="stack-sm">
          <p className="wordmark" aria-hidden="true">{APP_NAME}</p>
          <h1>Welcome to the Spikeline beta</h1>
          <p className="lead">Thank you for helping us test Spikeline. The beta runs for {BETA_LENGTH_TEXT}.</p>
        </div>

        <section className="stack" aria-labelledby="ask-h">
          <h2 id="ask-h" style={{ fontSize: '1.4rem' }}>What we’re asking you to do</h2>
          <ul className="prose stack-sm" style={{ paddingLeft: '1.2rem', margin: 0 }}>
            <li><strong>Use Spikeline the way you would normally.</strong> Answer a few sections, look at your results, and try making a Spikeprint.</li>
            <li><strong>Be honest with us.</strong> We want to hear what’s confusing, what’s hard, what’s missing and what you didn’t like, as well as what works. You won’t upset us.</li>
            <li><strong>Report problems as you find them.</strong> If something doesn’t work or looks wrong, press the <strong>Report a bug</strong> button at the bottom right of any page. It takes about a minute, and you can add a screenshot.</li>
            <li><strong>Look out for the survey.</strong> We’ll share a short follow-up survey at the end of the beta.</li>
          </ul>
        </section>

        <section className="stack-sm" aria-labelledby="priv-h">
          <h2 id="priv-h" style={{ fontSize: '1.4rem' }}>Your privacy</h2>
          <p className="prose">Your answers stay in your browser, on your device. Apart from anonymous usage counts (explained on the Privacy page), the only thing that leaves your device is a bug report, and only when you press Send. Reports never include your answers. The form shows you what it will send first.</p>
          <p className="prose">Spikeline is a self-reflection tool. It is not a diagnosis. If anything here upsets you, the Need support? button is at the top of every page.</p>
        </section>

        <form className="stack" onSubmit={submit} noValidate aria-labelledby="gate-h">
          <h2 id="gate-h" style={{ fontSize: '1.4rem' }}>Enter the beta</h2>
          <div className="field">
            <label htmlFor="beta-pw">Beta password</label>
            <input
              id="beta-pw" ref={input} className="text-input" type={show ? 'text' : 'password'} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              value={value} aria-invalid={!!error} aria-describedby={error ? 'beta-pw-err' : undefined}
              onChange={(e) => { setValue(e.target.value); if (error) setError(''); }}
            />
            <label className="check-label"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show the password</label>
            {error && <p id="beta-pw-err" role="alert" className="notice">{error}</p>}
          </div>
          <div><button type="submit" className="btn btn-primary" disabled={busy}>Enter <ArrowRight size={20} strokeWidth={2} aria-hidden="true" /></button></div>
        </form>
      </div>
    </div>
  );
}

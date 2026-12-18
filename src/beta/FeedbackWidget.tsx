import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bug, Copy, ImagePlus, Send, X } from 'lucide-react';
import { announce } from '../a11y/announce';
import { Dialog } from '../app/Dialog';
import { PillRadioGroup } from '../app/answers';
import { FEEDBACK_ENDPOINT, SURVEY_URL } from '../config';
import { useStore } from '../storage/store';
import { collectContext, describeContext } from './context';
import { shrinkImage } from './image';

const TYPES = [
  { value: 'bug', label: 'Something’s broken' },
  { value: 'confusing', label: 'Something’s confusing' },
  { value: 'idea', label: 'An idea' },
];

type Stage = 'form' | 'sending' | 'sent' | 'error';

/** The Report a bug button, shown on every page, and the form it opens. Nothing is sent until the person presses Send. */
export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>('form');
  const [type, setType] = useState('bug');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [shotError, setShotError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [copied, setCopied] = useState('');
  const openedAt = useRef(0);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLParagraphElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { pathname } = useLocation();
  const settings = useStore((s) => s.data.settings);
  const canSave = useStore((s) => s.persistent);
  const example = useStore((s) => !!s.data.flags.example);
  const answered = useStore((s) => Object.keys(s.data.answers).length);

  // Collected when the form opens, so it describes the page the person was on, not the form.
  const [details, setDetails] = useState(() => collectContext({ route: pathname, settings, canSave, exampleData: example, answeredItems: answered }));
  const rows = useMemo(() => describeContext(details), [details]);

  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  const openForm = () => {
    setDetails(collectContext({ route: pathname, settings, canSave, exampleData: example, answeredItems: answered }));
    openedAt.current = Date.now();
    setStage((s) => (s === 'sent' ? 'form' : s));
    setOpen(true);
  };
  useEffect(() => {
    if (open && stage === 'form') setTimeout(() => messageRef.current?.focus(), 60);
  }, [open, stage]);

  const reset = () => {
    setMessage(''); setEmail(''); setType('bug'); setShot(null); setShotError(''); setFieldError(''); setCopied('');
  };

  const onFile = async (file?: File) => {
    setShotError('');
    if (!file) return;
    try {
      const blob = await shrinkImage(file);
      setShot({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setShot(null);
      setShotError('We couldn’t use that image. Try a PNG or JPEG screenshot, or leave it out.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const reportText = () => [
    `Type: ${TYPES.find((t) => t.value === type)?.label}`, '', message.trim(), '', '--- Details from the page ---',
    ...rows.map(([k, v]) => `${k}: ${v}`),
  ].join('\n');

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setFieldError('Please tell us what happened.');
      messageRef.current?.focus();
      return;
    }
    setFieldError('');
    setStage('sending');
    announce('Sending your report');
    const form = new FormData(e.currentTarget as HTMLFormElement);
    form.set('type', type);
    form.set('message', message.trim());
    form.set('email', email.trim());
    form.set('context', JSON.stringify(details));
    form.set('elapsed', String(Date.now() - openedAt.current));
    if (shot) form.set('screenshot', shot.blob, 'screenshot.jpg');
    try {
      const res = await fetch(FEEDBACK_ENDPOINT, { method: 'POST', body: form });
      if (!res.ok) throw new Error(String(res.status));
      setStage('sent');
      reset();
      announce('Your report was sent. Thank you.');
      setTimeout(() => headingRef.current?.focus(), 60);
    } catch {
      setStage('error');
      announce('We couldn’t send your report');
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reportText());
      setCopied('Copied. You can paste it into a message to us.');
    } catch {
      setCopied('We couldn’t copy it automatically. Select the text and copy it yourself.');
    }
  };

  return (
    <>
      <button type="button" className="btn feedback-fab no-print" aria-haspopup="dialog" onClick={openForm}>
        <Bug size={20} strokeWidth={2} aria-hidden="true" />
        Report a bug
      </button>
      <Dialog id="feedback" open={open} onClose={() => setOpen(false)} title="Report a bug or give feedback">
        {stage === 'sent' ? (
          <div className="stack">
            <p ref={headingRef} tabIndex={-1} className="lead">Thank you. We’ve got your report.</p>
            <p className="prose">Every report helps. You can send as many as you like.</p>
            {SURVEY_URL && <p><a href={SURVEY_URL} rel="noopener noreferrer">Take the follow-up survey</a></p>}
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>Close</button>
              <button type="button" className="btn" onClick={() => setStage('form')}>Send another</button>
            </div>
          </div>
        ) : (
          <form className="stack" onSubmit={send} noValidate>
            <p className="prose">Tell us what happened. It takes about a minute. <strong>Nothing is sent until you press Send.</strong></p>

            <PillRadioGroup name="fb-type" legend="What kind of report is it?" options={TYPES} value={type} onChange={(v) => setType(String(v))} />

            <div className="field">
              <label htmlFor="fb-message">What happened? <span className="muted">(needed)</span></label>
              <textarea
                id="fb-message" ref={messageRef} className="textarea" maxLength={2000} required aria-required="true"
                aria-invalid={!!fieldError} aria-describedby={`fb-message-hint${fieldError ? ' fb-message-err' : ''}`}
                value={message} onChange={(e) => { setMessage(e.target.value); if (fieldError) setFieldError(''); }}
              />
              <p id="fb-message-hint" className="hint">What were you trying to do, and what happened instead?</p>
              {fieldError && <p id="fb-message-err" role="alert" className="notice">{fieldError}</p>}
            </div>

            <div className="field">
              <span className="label" id="fb-shot-label">Screenshot (optional)</span>
              <p className="hint" id="fb-shot-hint">Take a screenshot on your device, then add it here. A screenshot can show your answers or notes, so check it before you send. You can leave it out.</p>
              <input ref={fileRef} id="fb-shot" type="file" accept="image/*" className="sr-only" aria-labelledby="fb-shot-label" aria-describedby="fb-shot-hint" onChange={(e) => onFile(e.target.files?.[0])} />
              {shot ? (
                <div className="stack-sm">
                  <img src={shot.url} alt="Preview of the screenshot you added" className="shot-preview" />
                  <div><button type="button" className="btn" onClick={() => setShot(null)}><X size={20} strokeWidth={2} aria-hidden="true" /> Remove screenshot</button></div>
                </div>
              ) : (
                <div><button type="button" className="btn" onClick={() => fileRef.current?.click()}><ImagePlus size={20} strokeWidth={2} aria-hidden="true" /> Add a screenshot</button></div>
              )}
              {shotError && <p role="alert" className="notice">{shotError}</p>}
            </div>

            <div className="field">
              <label htmlFor="fb-email">Your email, if you’d like a reply (optional)</label>
              <input id="fb-email" className="text-input" type="email" autoComplete="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
              <p className="hint">We only use it to reply about this report.</p>
            </div>

            <div hidden aria-hidden="true"><label>Leave this empty <input name="website" type="text" tabIndex={-1} autoComplete="off" /></label></div>

            <details className="disclosure">
              <summary>What else we send</summary>
              <p className="hint">These details about the page help us find the problem. They never include your answers, notes, name or any profile data.</p>
              <dl className="stack-sm small" style={{ margin: 0 }}>
                {rows.map(([k, v]) => <div key={k}><dt style={{ fontWeight: 600 }}>{k}</dt><dd style={{ margin: 0, overflowWrap: 'anywhere' }}>{v}</dd></div>)}
              </dl>
            </details>

            {stage === 'error' && (
              <div role="alert" className="notice stack-sm">
                <p>We couldn’t send your report. Check your connection and try again.</p>
                <p className="small">You can also copy it and send it to us another way.</p>
                <div><button type="button" className="btn" onClick={copy}><Copy size={20} strokeWidth={2} aria-hidden="true" /> Copy report</button></div>
                {copied && <p role="status" className="small">{copied}</p>}
              </div>
            )}

            <div className="btn-row">
              <button type="submit" className="btn btn-primary" disabled={stage === 'sending'} aria-busy={stage === 'sending'}>
                <Send size={20} strokeWidth={2} aria-hidden="true" />
                {stage === 'sending' ? 'Sending…' : stage === 'error' ? 'Try again' : 'Send report'}
              </button>
              <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}

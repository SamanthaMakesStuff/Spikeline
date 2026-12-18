import { useState } from 'react';
import { usePageTitle } from '../app/usePageTitle';
import { STATS_ENDPOINT } from '../config';
import { summarise, type Row, type Summary } from '../analytics/stats';

const pct = (x?: number) => (x === undefined ? 'Not enough data yet' : `${Math.round(x * 100)}%`);

function Bars({ title, rows, max, note }: { title: string; rows: [string, number][]; max?: number; note?: string }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="stack-sm">
      <h2 style={{ fontSize: '1.3rem' }}>{title}</h2>
      {note && <p className="hint prose">{note}</p>}
      {rows.length === 0 ? <p className="muted">Nothing counted yet.</p> : (
        <table className="data-table">
          <caption className="sr-only">{title}</caption>
          <thead><tr><th scope="col">Item</th><th scope="col">Count</th><th scope="col"><span className="sr-only">Bar</span></th></tr></thead>
          <tbody>
            {rows.map(([k, n]) => (
              <tr key={k}>
                <th scope="row" style={{ fontWeight: 500 }}>{k}</th>
                <td>{n}</td>
                <td style={{ width: '40%' }} aria-hidden="true"><div className="gauge"><span style={{ width: `${(n / top) * 100}%` }} /></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Private page for the person running Spikeline. The key is typed in and never saved. */
export function Stats() {
  usePageTitle('Stats');
  const [key, setKey] = useState('');
  const [days, setDays] = useState('30');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);

  const load = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await fetch(`${STATS_ENDPOINT}?days=${days}`, { headers: { Authorization: `Bearer ${key.trim()}` }, credentials: 'omit' });
      if (res.status === 401) setError('That key isn’t right.');
      else if (res.status === 503) setError('Counting isn’t fully set up yet. Check the settings in docs/ANALYTICS.md.');
      else if (!res.ok) setError('We couldn’t get the counts. Try again in a moment.');
      else setSummary(summarise(((await res.json()) as { rows: Row[] }).rows));
    } catch {
      setError('We couldn’t get the counts. Check your connection and try again.');
    }
    setBusy(false);
  };

  return (
    <div className="page">
      <div className="stack-sm"><h1>Stats</h1><p className="prose muted">Anonymous totals only. This page is for the people running Spikeline.</p></div>
      <form className="stack" onSubmit={load}>
        <div className="field">
          <label htmlFor="stats-key">Stats key</label>
          <input id="stats-key" className="text-input" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
          <p className="hint">The key is not saved. You’ll need to type it each time.</p>
        </div>
        <div className="field">
          <label htmlFor="stats-days">Period</label>
          <select id="stats-days" className="select" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </select>
        </div>
        <div><button type="submit" className="btn btn-primary" disabled={busy || !key.trim()}>{busy ? 'Loading…' : 'Show stats'}</button></div>
        {error && <p role="alert" className="notice">{error}</p>}
      </form>

      {summary && (
        <div className="stack-lg">
          <section className="stack-sm" aria-labelledby="vis-h">
            <h2 id="vis-h" style={{ fontSize: '1.3rem' }}>Visits</h2>
            <p className="lead">{summary.visits.total} times the site was opened</p>
            <p className="hint prose">This counts page loads, not people. Reloads count, and the same person can be counted more than once. Robots and visitors who send Do Not Track are left out.</p>
          </section>
          <Bars title="Visits per day" rows={summary.visits.byDay} />
          <Bars title="Where visits came from" rows={summary.visits.sources} note="Only the type of place and the site’s name are kept, never the full address. Tag links with ?utm_source=name to see them here." />

          <section className="stack-sm" aria-labelledby="ret-h">
            <h2 id="ret-h" style={{ fontSize: '1.3rem' }}>New and returning (opt-in only)</h2>
            <p className="hint prose">Only people who said yes to counting return visits appear here, and each is counted at most once a day. Treat these as a sample, not as everyone. {pct(summary.consent.rate)} of people who chose said yes ({summary.consent.yes} yes, {summary.consent.no} no).</p>
            <dl className="stack-sm" style={{ margin: 0 }}>
              <div><dt style={{ fontWeight: 600 }}>First visits</dt><dd style={{ margin: 0 }}>{summary.returns.new}</dd></div>
              <div><dt style={{ fontWeight: 600 }}>Return visits</dt><dd style={{ margin: 0 }}>{summary.returns.returning}</dd></div>
              <div><dt style={{ fontWeight: 600 }}>Share of counted visits that were returns</dt><dd style={{ margin: 0 }}>{pct(summary.returns.rate)}</dd></div>
            </dl>
          </section>
          <Bars title="How long after the first visit people returned" rows={summary.returns.byAge} />

          <section className="stack-sm" aria-labelledby="sh-h">
            <h2 id="sh-h" style={{ fontSize: '1.3rem' }}>Spikeprints</h2>
            <p className="lead">{summary.shares.total} made</p>
            <p className="prose">{summary.linksOpened.total} shared links opened{summary.linksOpened.perLinkShared !== undefined ? `, about ${summary.linksOpened.perLinkShared.toFixed(1)} per link made` : ''}.</p>
            <p className="hint prose">Spikeprints made from example data aren’t counted. Opened links include the person making the link checking it.</p>
          </section>
          <Bars title="Spikeprints by format" rows={summary.shares.byFormat} />
          <Bars title="Spikeprints by audience" rows={summary.shares.byPreset} />
          <Bars title="Core sections finished" rows={summary.sections} note="The more personal optional sections are never counted." />
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Reports } from './Reports';
import { Tracker } from './Tracker';
import { localStore, type Change } from './store';
import { expiredEntries } from './time';
import type { Data } from './types';

export function App() {
  const store = useMemo(localStore, []);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'track' | 'reports'>('track');
  const [now, setNow] = useState(Date.now());

  useEffect(() => store.subscribe(setData, (e) => setError(e.message)), [store]);

  const apply = (change: Change) => {
    setError('');
    store.apply(change).catch((e: Error) => setError(`Could not save: ${e.message}`));
  };

  const running = data?.entries.find((e) => e.end === null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), running ? 1000 : 60_000);
    return () => clearInterval(id);
  }, [running?.id]);

  // Retention: drop entries older than 12 months.
  useEffect(() => {
    if (!data) return;
    const old = expiredEntries(data.entries, Date.now());
    if (old.length) apply({ deleteEntries: old.map((e) => e.id) });
  }, [data]);

  return (
    <>
      <header className="topbar">
        <div className="brand"><span className="logo" aria-hidden="true">⏱️</span><h1>Time Tracker</h1></div>
        <nav className="tabs">
          <button aria-pressed={tab === 'track'} onClick={() => setTab('track')}>Track</button>
          <button aria-pressed={tab === 'reports'} onClick={() => setTab('reports')}>Reports</button>
        </nav>
        <span className="account">Saved in this browser</span>
      </header>
      <main>
        {error && <p className="error card" role="alert">{error}</p>}
        {!data ? <p>Loading…</p>
          : tab === 'track' ? <Tracker data={data} now={now} apply={apply} />
          : <Reports data={data} now={now} />}
      </main>
    </>
  );
}

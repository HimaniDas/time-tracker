import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { cloudStore } from './cloud';
import { Reports } from './Reports';
import { SignIn } from './SignIn';
import { clearLocal, readLocal, type Change } from './store';
import { supabase } from './supabase';
import { Tracker } from './Tracker';
import { expiredEntries } from './time';
import type { Data } from './types';

export function App() {
  // undefined while checking for a saved sign-in, null when signed out.
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <main><p>Loading…</p></main>;
  if (!session) return <SignIn />;
  return <Main key={session.user.id} userId={session.user.id} email={session.user.email} />;
}

function Main({ userId, email }: { userId: string; email?: string }) {
  const store = useMemo(() => cloudStore(userId), [userId]);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'track' | 'reports'>('track');
  const [now, setNow] = useState(Date.now());
  // Time recorded in this browser before accounts existed.
  const [localData, setLocalData] = useState(() => {
    const saved = readLocal();
    return saved.projects.length ? saved : null;
  });
  const [uploading, setUploading] = useState(false);

  const upload = () => {
    setUploading(true);
    store.apply(localData!)
      .then(() => { clearLocal(); setLocalData(null); })
      .catch((e: Error) => setError(`Upload failed: ${e.message}`))
      .finally(() => setUploading(false));
  };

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
        <div className="account">
          <span>{email}</span>
          <button className="ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>
      <main>
        {error && <p className="error card" role="alert">{error}</p>}
        {data && localData && (
          <div className="card row">
            <span className="grow">This browser has time data that isn't in your account yet.</span>
            <button className="primary" disabled={uploading} onClick={upload}>Upload it to my account</button>
          </div>
        )}
        {!data ? !error && <p>Loading…</p>
          : tab === 'track' ? <Tracker data={data} now={now} apply={apply} />
          : <Reports data={data} now={now} />}
      </main>
    </>
  );
}

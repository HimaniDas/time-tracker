import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { cloudStore } from './cloud';
import { Logo } from './Logo';
import { Reports } from './Reports';
import { SignIn } from './SignIn';
import { LAST_SEEN_KEY, clearLocal, readLocal, type Change } from './store';
import { supabase } from './supabase';
import { Tracker } from './Tracker';
import { formatClock } from './time';
import type { Data } from './types';

export function App() {
  // undefined while checking for a saved sign-in, null when signed out.
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <main><Loading /></main>;
  if (!session) return <SignIn />;
  return <Main key={session.user.id} userId={session.user.id} email={session.user.email} />;
}

/** Says so when loading is slow, and offers a way out. */
function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(id);
  }, []);
  if (!slow) return <p>Loading…</p>;
  return (
    <div className="card row" role="status">
      <span className="grow">This is taking longer than usual. Still trying…</span>
      <button onClick={() => window.location.reload()}>Reload</button>
    </div>
  );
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
  const [toast, setToast] = useState<{ text: string; error: boolean; id: number } | null>(null);

  const notify = (text: string, error = false) => setToast({ text, error, id: Date.now() });
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.error ? 6000 : 2500);
    return () => clearTimeout(id);
  }, [toast]);

  const upload = () => {
    setUploading(true);
    store.apply(localData!)
      .then(() => { clearLocal(); setLocalData(null); notify('Your browser data was uploaded'); })
      .catch((e: Error) => notify(`Upload failed: ${e.message}`, true))
      .finally(() => setUploading(false));
  };

  useEffect(() => store.subscribe((d) => { setData(d); setError(''); }, (e) => setError(e.message)), [store]);

  /** Saves a change, then confirms it with a toast. */
  const apply = (change: Change, message?: string) => {
    store.apply(change)
      .then(() => message && notify(message))
      .catch((e: Error) => notify(`Could not save: ${e.message}`, true));
  };

  const running = data?.entries.find((e) => e.end === null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), running ? 1000 : 60_000);
    return () => clearInterval(id);
  }, [running?.id]);

  // Shows the running timer in the browser tab, so it is visible from other tabs.
  const runningName = running && data?.projects.find((p) => p.id === running.projectId)?.name;
  useEffect(() => {
    document.title = running ? `⏱ ${formatClock(now - running.start)} · ${runningName ?? 'Timer'}` : 'Time Tracker';
  }, [now, running?.start, runningName]);
  useEffect(() => () => { document.title = 'Time Tracker'; }, []);

  // Remembers when the app was last left, to suggest a stop time for a forgotten timer.
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState === 'hidden') localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
    };
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, []);

  const deleteAccount = async () => {
    const answer = window.prompt('This permanently deletes your account and all your projects and time entries. Type DELETE to confirm.');
    if (answer?.trim().toUpperCase() !== 'DELETE') return;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return notify(`Could not delete your account: ${error.message}`, true);
    await supabase.auth.signOut({ scope: 'local' });
  };

  return (
    <>
      <header className="topbar">
        <div className="brand"><Logo /><h1>Time Tracker</h1></div>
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
        {error && (
          <div className="card row" role="alert">
            <span className="error grow">{error}</span>
            <button onClick={() => window.location.reload()}>Try again</button>
          </div>
        )}
        {data && localData && (
          <div className="card row">
            <span className="grow">This browser has time data that isn't in your account yet.</span>
            <button className="primary" disabled={uploading} onClick={upload}>Upload it to my account</button>
          </div>
        )}
        {!data ? !error && <Loading />
          : tab === 'track' ? <Tracker data={data} now={now} apply={apply} />
          : <Reports data={data} now={now} />}
        <footer className="footer small muted">
          <a href="./privacy.html">Privacy policy</a>
          <button className="link" onClick={deleteAccount}>Delete my account</button>
        </footer>
      </main>
      {toast && (
        <div key={toast.id} className={`toast${toast.error ? ' error' : ''}`} role={toast.error ? 'alert' : 'status'}>
          {toast.error ? '⚠ ' : '✓ '}{toast.text}
          <button className="toast-close" aria-label="Dismiss" onClick={() => setToast(null)}>×</button>
        </div>
      )}
    </>
  );
}

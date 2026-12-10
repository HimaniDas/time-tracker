import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { firebaseConfig } from './firebase-config';
import { Reports } from './Reports';
import { Tracker } from './Tracker';
import { clearLocal, localStore, readLocal, type Change, type Store } from './store';
import { expiredEntries } from './time';
import type { Data } from './types';

type Cloud = ReturnType<typeof import('./cloud').connect>;
type User = { uid: string; email: string | null };

export function App() {
  return firebaseConfig ? <CloudApp /> : <LocalApp />;
}

function LocalApp() {
  const store = useMemo(localStore, []);
  return (
    <Main
      store={store}
      account={<span className="muted" title="See the README to turn on sync">Saved in this browser only</span>}
    />
  );
}

function CloudApp() {
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    // Loaded on demand so browser-only mode does not download Firebase.
    import('./cloud')
      .then((m) => setCloud(m.connect(firebaseConfig!)))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => cloud?.onUser(setUser), [cloud]);

  const store = useMemo(() => (cloud && user ? cloud.store(user.uid) : null), [cloud, user?.uid]);

  if (cloud && user === null) {
    return (
      <main className="signin card">
        <h1>⏱️ Time Tracker</h1>
        <p>Sign in to see your projects and hours on any device.</p>
        <button className="primary" onClick={() => cloud.signIn().catch((e: Error) => setError(e.message))}>
          Sign in with Google
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </main>
    );
  }
  if (!cloud || !store || !user) {
    return <main className="signin">{error ? <p className="error">{error}</p> : <p>Loading…</p>}</main>;
  }
  return (
    <Main
      key={user.uid}
      store={store}
      offerUpload
      account={
        <>
          <span className="muted">{user.email}</span>
          <button onClick={() => cloud.signOut()}>Sign out</button>
        </>
      }
    />
  );
}

function Main({ store, account, offerUpload }: { store: Store; account: ReactNode; offerUpload?: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'track' | 'reports'>('track');
  const [now, setNow] = useState(Date.now());
  const [localData, setLocalData] = useState(() => {
    if (!offerUpload) return null;
    const d = readLocal();
    return d.projects.length ? d : null;
  });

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
      <header>
        <h1>⏱️ Time Tracker</h1>
        <nav>
          <button aria-pressed={tab === 'track'} onClick={() => setTab('track')}>Track</button>
          <button aria-pressed={tab === 'reports'} onClick={() => setTab('reports')}>Reports</button>
        </nav>
        <div className="account">{account}</div>
      </header>
      <main>
        {error && <p className="error card" role="alert">{error}</p>}
        {localData && (
          <div className="card row">
            <span>This browser has time data saved from before sync was turned on.</span>
            <button
              className="primary"
              onClick={() => {
                store.apply(localData)
                  .then(() => { clearLocal(); setLocalData(null); })
                  .catch((e: Error) => setError(`Upload failed: ${e.message}`));
              }}
            >
              Upload it to my account
            </button>
          </div>
        )}
        {!data ? <p>Loading…</p>
          : tab === 'track' ? <Tracker data={data} now={now} apply={apply} />
          : <Reports data={data} now={now} />}
      </main>
    </>
  );
}

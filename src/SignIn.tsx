import { useEffect, useState, type FormEvent } from 'react';
import { googleEnabled, supabase } from './supabase';

export function SignIn() {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    googleEnabled().then(setGoogle);
  }, []);

  const signInWithGoogle = async () => {
    setMessage('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      // Come back to this page, including the /time-tracker/ path.
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
    if (error) setMessage(error.message);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const credentials = { email: email.trim(), password };
    const { data, error } = creating
      ? await supabase.auth.signUp(credentials)
      : await supabase.auth.signInWithPassword(credentials);
    setBusy(false);
    if (error) setMessage(error.message);
    else if (!data.session) setMessage('Check your email to confirm your account, then sign in.');
  };

  return (
    <main className="signin card">
      <h1>⏱️ Time Tracker</h1>
      <p className="muted">{creating ? 'Create an account to start tracking.' : 'Sign in to see your projects and hours.'}</p>
      {google && (
        <>
          <button className="google" onClick={signInWithGoogle}>
            <GoogleLogo />Continue with Google
          </button>
          <div className="divider">or use email</div>
        </>
      )}
      <form onSubmit={submit}>
        <input type="email" aria-label="Email" placeholder="Email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" aria-label="Password" placeholder="Password" autoComplete={creating ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="primary" disabled={busy}>{creating ? 'Create account' : 'Sign in'}</button>
      </form>
      {message && <p className="error" role="alert">{message}</p>}
      <button className="ghost" onClick={() => { setCreating(!creating); setMessage(''); }}>
        {creating ? 'I already have an account' : 'New here? Create an account'}
      </button>
      <p className="small"><a className="muted" href="./privacy.html">Privacy policy</a></p>
    </main>
  );
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 7.2-10.4 7.2-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-8-6.2C.9 16.500 0 20.100 0 24s.900 7.500 2.600 10.800l7.900-6.2z" />
      <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.200C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}

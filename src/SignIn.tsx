import { useState, type FormEvent } from 'react';
import { supabase } from './supabase';

export function SignIn() {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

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
      <form onSubmit={submit}>
        <input type="email" aria-label="Email" placeholder="Email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" aria-label="Password" placeholder="Password" autoComplete={creating ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="primary" disabled={busy}>{creating ? 'Create account' : 'Sign in'}</button>
      </form>
      {message && <p className="error" role="alert">{message}</p>}
      <button className="ghost" onClick={() => { setCreating(!creating); setMessage(''); }}>
        {creating ? 'I already have an account' : 'New here? Create an account'}
      </button>
    </main>
  );
}

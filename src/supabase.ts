import { createClient } from '@supabase/supabase-js';

// Both values are meant to be public. Data is protected by the rules in supabase/schema.sql.
const url = 'https://gzqrltarswlnbtruplhk.supabase.co';
const key = 'sb_publishable_B88LPl8mxRlElPZjVXMcxQ_l1LsxenY';

/**
 * Browsers let a stalled request wait forever, for example just after a laptop wakes up.
 * A time limit turns it into an error, which the Supabase library then retries when
 * reading data or renewing the sign-in. Saves get longer, as uploads can be large.
 */
const fetchWithTimeout: typeof fetch = (input, init) => {
  const quick = (init?.method ?? 'GET') === 'GET' || String(input).includes('/auth/v1/token');
  const limit = AbortSignal.timeout(quick ? 8_000 : 30_000);
  return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
};

export const supabase = createClient(url, key, { global: { fetch: fetchWithTimeout } });

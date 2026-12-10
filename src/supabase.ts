import { createClient } from '@supabase/supabase-js';

// Both values are meant to be public. Data is protected by the rules in supabase/schema.sql.
const url = 'https://gzqrltarswlnbtruplhk.supabase.co';
const key = 'sb_publishable_B88LPl8mxRlElPZjVXMcxQ_l1LsxenY';

export const supabase = createClient(url, key);

/** Whether Google sign-in is switched on in the Supabase dashboard. */
export async function googleEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    return (await res.json()).external?.google === true;
  } catch {
    return false;
  }
}

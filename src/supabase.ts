import { createClient } from '@supabase/supabase-js';

// Both values are meant to be public. Data is protected by the rules in supabase/schema.sql.
export const supabase = createClient(
  'https://gzqrltarswlnbtruplhk.supabase.co',
  'sb_publishable_B88LPl8mxRlElPZjVXMcxQ_l1LsxenY',
);

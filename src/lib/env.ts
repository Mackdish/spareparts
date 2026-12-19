export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
/** Demo mode: no Supabase configured → run on the bundled sample catalogue with an in-memory store. */
export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

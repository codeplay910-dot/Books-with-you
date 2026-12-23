import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** null when env vars are missing: public pages still render, sign-in reports it. */
export const supabase = url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;

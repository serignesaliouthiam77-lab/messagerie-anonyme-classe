// Clé publishable publique prévue pour le navigateur. Ne jamais placer ici une service_role key.
const SUPABASE_URL = "https://tqukiyxvpwlccggjvnto.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_zCladGbnSXUKsD1nL1l6bw_bccszgU6";
const supabaseClient = window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
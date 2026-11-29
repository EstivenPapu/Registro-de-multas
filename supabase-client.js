// Cliente Supabase compartido (ESM, sin build).
// Requiere haber cargado `config.js` antes (ver config.example.js).
// supabase-js v2 por CDN. NO usar service_role key aquí.

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const w = (typeof window !== 'undefined') ? window : {};
// Nombres aceptados para Project URL.
const url = w.__SUPABASE_URL__ || w.SUPABASE_URL || w.PROJECT_URL || '';
// Nombres aceptados para la clave pública. Supabase la llama `PUBLISHABLE_KEY`
// (valor `sb_publishable_...`); antes `anon`. NO `service_role`/`SECRET_KEY`.
const anonKey = w.__SUPABASE_ANON_KEY__ || w.__SUPABASE_PUBLISHABLE_KEY__ ||
    w.PUBLISHABLE_KEY || w.__PUBLISHABLE_KEY__ || w.SUPABASE_ANON_KEY || '';

export const isConfigured =
    typeof url === 'string' && url.startsWith('http') &&
    typeof anonKey === 'string' && anonKey.length > 0 &&
    !anonKey.includes('TU_ANON_KEY');

export const supabase = isConfigured ? createClient(url, anonKey) : null;

// ¿El usuario actual es admin activo? (usa RLS + accesos en Supabase)
export async function isAdmin() {
    if (!supabase) return false;
    const { data: sessionData } = await supabase.auth.getSession();
    const email = sessionData?.session?.user?.email;
    if (!email) return false;
    const { data, error } = await supabase
        .from('accesos')
        .select('rol, activo')
        .eq('email', email.toLowerCase())
        .eq('activo', true)
        .maybeSingle();
    if (error) return false;
    return data?.rol === 'admin';
}

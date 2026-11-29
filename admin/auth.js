// Guardia de administración + helpers de auth (Supabase). (PARTE 2)
import { supabase, isConfigured, isAdmin } from '../supabase-client.js';

export async function currentUser() {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.user ?? null;
}

export async function signOut() {
    if (supabase) await supabase.auth.signOut();
    location.href = 'index.html';
}

// Requiere sesión + acceso admin activo. Si no, redirige al login.
export async function requireAdmin(loginUrl = 'index.html') {
    if (!isConfigured || !supabase) {
        // Sin Supabase no hay auth real; no bloquea para poder ver la UI, pero no hay datos.
        return false;
    }
    const user = await currentUser();
    if (!user) { location.href = loginUrl; return false; }
    const admin = await isAdmin();
    if (!admin) {
        // Autenticado pero sin acceso admin.
        location.href = loginUrl + '?denied=1';
        return false;
    }
    return true;
}

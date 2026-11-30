// Panel admin: guardia + cerrar sesión + resumen. (PARTE 2)
import { supabase, isConfigured } from '../supabase-client.js';
import { requireAdmin, signOut } from './auth.js';

await requireAdmin();

const logoutBtn = document.querySelector('.usuario button');
if (logoutBtn) logoutBtn.addEventListener('click', () => signOut());

const $ = (id) => document.getElementById(id);
function moneda(n) { return '$' + Number(n || 0).toLocaleString('es-CO'); }

async function loadResumen() {
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };

    if (!isConfigured || !supabase) {
        set('kpi-pendientes', '—'); set('kpi-personas', '—'); set('kpi-accesos', '—'); set('kpi-total', '—');
        return;
    }

    try {
        // Personas registradas
        const personas = await supabase.from('personas').select('*', { count: 'exact', head: true });

        // Accesos activos (admins)
        const accesos = await supabase.from('accesos').select('*', { count: 'exact', head: true }).eq('activo', true);

        // Multas pendientes + total pendiente (valor viene de tipos_multa tras el split)
        const pendientes = await supabase
            .from('multas')
            .select('id, tipos_multa(valor, activa)', { count: 'exact' })
            .eq('estado', 'Pendiente');

        const lista = (pendientes.data || []).filter(m => !m.tipos_multa || m.tipos_multa.activa !== false);
        const total = lista.reduce((acc, m) => acc + Number(m.tipos_multa?.valor || 0), 0);

        set('kpi-pendientes', String(lista.length));
        set('kpi-personas', String(personas.count ?? 0));
        set('kpi-accesos', String(accesos.count ?? 0));
        set('kpi-total', moneda(total));
    } catch (e) {
        set('kpi-pendientes', '!'); set('kpi-personas', '!'); set('kpi-accesos', '!'); set('kpi-total', '!');
    }
}

await loadResumen();

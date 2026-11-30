// CRUD asignaciones `multas` (persona + tipo + fecha + estado). (PARTE 2 · split)
// Asignar = insert. Quitar = delete.
import { supabase, isConfigured } from '../supabase-client.js';
import { requireAdmin } from './auth.js';

const ICON_EDIT = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_DELETE = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
const ICON_OK = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
const ICON_REMOVE = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></svg>';
function iconBtn(action, label, svg, cls='') {
    return `<button class="icon-btn ${cls}" type="button" data-action="${action}" aria-label="${label}" title="${label}">${svg}</button>`;
}


await requireAdmin();

const tbody = document.getElementById('asig-tbody');
const form = document.getElementById('asig-form');
const personaSel = document.getElementById('persona');
const tipoSel = document.getElementById('tipo');
const count = document.getElementById('asig-count');

function esc(v) { return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function moneda(n) { return '$' + Number(n).toLocaleString('es-CO'); }
function fechaEs(f) { const m = String(f ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : (f ?? ''); }

async function loadPersonas() {
    if (!isConfigured || !supabase) return;
    const { data } = await supabase.from('personas').select('id,casa,nombre').order('casa');
    personaSel.innerHTML = ['<option value="">Selecciona…</option>']
        .concat((data || []).map(p => `<option value="${p.id}">Casa ${p.casa} · ${esc(p.nombre)}</option>`)).join('');
}

async function loadTipos() {
    if (!isConfigured || !supabase) return;
    const { data } = await supabase.from('tipos_multa').select('id,motivo,valor').eq('activa', true).order('motivo');
    tipoSel.innerHTML = ['<option value="">Selecciona…</option>']
        .concat((data || []).map(t => `<option value="${t.id}">${esc(t.motivo)} · ${moneda(t.valor)}</option>`)).join('');
}

async function load() {
    if (!isConfigured || !supabase) { tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Supabase no configurado.</div></td></tr>`; return; }
    const { data, error } = await supabase
        .from('multas')
        .select('id,fecha,estado,notas, personas(casa,nombre), tipos_multa(motivo,valor,activa)')
        .order('created_at', { ascending: false });
    if (error) { tbody.innerHTML = `<tr><td colspan="6"><div class="msg error error-msg">${esc(error.message)}</div></td></tr>`; return; }
    count.textContent = `${data.length} registros`;
    if (!data.length) { tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Sin asignaciones.</div></td></tr>`; return; }
    tbody.innerHTML = data.map(m => `
        <tr data-id="${m.id}">
            <td>${m.personas ? `Casa ${m.personas.casa} · ${esc(m.personas.nombre)}` : ''}</td>
            <td>${m.tipos_multa ? esc(m.tipos_multa.motivo) : ''}</td>
            <td>${esc(fechaEs(m.fecha))}</td>
            <td>${m.tipos_multa ? moneda(m.tipos_multa.valor) : ''}</td>
            <td><span class="badge ${m.estado === 'Pagado' ? 'badge-pagado' : 'badge-pendiente'}">${esc(m.estado)}</span></td>
            <td class="row-actions">
                ${iconBtn("toggle", m.estado === "Pagado" ? "Marcar pendiente" : "Marcar pagado", m.estado === "Pagado" ? ICON_REMOVE : ICON_OK, m.estado === "Pagado" ? "" : "success")}
                ${iconBtn("delete","Quitar",ICON_REMOVE,"danger")}
            </td>
        </tr>`).join('');
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isConfigured || !supabase) return;
    const payload = {
        persona_id: personaSel.value,
        tipo_multa_id: tipoSel.value,
        estado: form.querySelector('#estado').value,
        notas: form.querySelector('#notas').value.trim() || null
    };
    const fechaVal = form.querySelector('#fecha').value;
    if (fechaVal) payload.fecha = fechaVal;   // si vacío, usa default current_date de la BD
    if (!payload.persona_id || !payload.tipo_multa_id) return;

    const res = await supabase.from('multas').insert(payload);
    if (res.error) { alert(res.error.message); return; }
    form.reset(); await load();
});

tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const id = btn.closest('tr').dataset.id;
    if (btn.dataset.action === 'delete') {
        if (!confirm('¿Quitar esta multa asignada?')) return;
        await supabase.from('multas').delete().eq('id', id); await load();
    } else if (btn.dataset.action === 'toggle') {
        const { data } = await supabase.from('multas').select('estado').eq('id', id).single();
        const nuevo = data?.estado === 'Pagado' ? 'Pendiente' : 'Pagado';
        await supabase.from('multas').update({ estado: nuevo }).eq('id', id); await load();
    }
});

await loadPersonas();
await loadTipos();
await load();

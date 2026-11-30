// CRUD multas (Supabase). (PARTE 2)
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

const tbody = document.getElementById('multas-tbody');
const form = document.getElementById('multa-form');
const personaSel = document.getElementById('persona');
const submitBtn = form.querySelector('button[type="submit"]');
let editingId = null;

function esc(v) { return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function moneda(n) { return '$' + Number(n).toLocaleString('es-CO'); }
function fechaEs(f) { const m = String(f ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : (f ?? ''); }

async function loadPersonas() {
    if (!isConfigured || !supabase) return;
    const { data } = await supabase.from('personas').select('id,casa,nombre').order('casa');
    const opts = ['<option value="">Selecciona…</option>']
        .concat((data || []).map(p => `<option value="${p.id}">Casa ${p.casa} · ${esc(p.nombre)}</option>`));
    personaSel.innerHTML = opts.join('');
}

async function load() {
    if (!isConfigured || !supabase) { tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Supabase no configurado.</div></td></tr>`; return; }
    const { data, error } = await supabase
        .from('multas')
        .select('id,motivo,fecha,valor,estado, personas(casa,nombre)')
        .order('created_at', { ascending: false });
    if (error) { tbody.innerHTML = `<tr><td colspan="6"><div class="msg error error-msg">${esc(error.message)}</div></td></tr>`; return; }
    if (!data.length) { tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">Sin multas. Crea la primera.</div></td></tr>`; return; }
    tbody.innerHTML = data.map(m => `
        <tr data-id="${m.id}">
            <td>${m.personas ? `Casa ${m.personas.casa} · ${esc(m.personas.nombre)}` : ''}</td>
            <td>${esc(m.motivo)}</td>
            <td>${esc(fechaEs(m.fecha))}</td>
            <td>${moneda(m.valor)}</td>
            <td><span class="badge ${m.estado === 'Pagado' ? 'badge-pagado' : 'badge-pendiente'}">${esc(m.estado)}</span></td>
            <td class="row-actions">
                ${iconBtn("edit","Editar",ICON_EDIT)}
                ${iconBtn("toggle", m.estado === "Pagado" ? "Marcar pendiente" : "Marcar pagado", m.estado === "Pagado" ? ICON_REMOVE : ICON_OK, m.estado === "Pagado" ? "" : "success")}
                ${iconBtn("delete","Eliminar",ICON_DELETE,"danger")}
            </td>
        </tr>`).join('');
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isConfigured || !supabase) return;
    const payload = {
        persona_id: personaSel.value,
        motivo: form.querySelector('#motivo').value.trim(),
        fecha: form.querySelector('#fecha').value || null,
        valor: Number(form.querySelector('#valor').value),
        estado: form.querySelector('#estado').value
    };
    if (!payload.persona_id || !payload.motivo || !Number.isFinite(payload.valor) || payload.valor < 0) return;

    if (editingId) await supabase.from('multas').update(payload).eq('id', editingId);
    else await supabase.from('multas').insert(payload);

    editingId = null; form.reset(); submitBtn.textContent = 'Crear multa';
    await load();
});

tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const id = btn.closest('tr').dataset.id;
    const action = btn.dataset.action;
    if (action === 'delete') {
        if (!confirm('¿Eliminar esta multa?')) return;
        await supabase.from('multas').delete().eq('id', id); await load();
    } else if (action === 'toggle') {
        const { data } = await supabase.from('multas').select('estado').eq('id', id).single();
        const nuevo = data?.estado === 'Pagado' ? 'Pendiente' : 'Pagado';
        await supabase.from('multas').update({ estado: nuevo }).eq('id', id); await load();
    } else if (action === 'edit') {
        const { data } = await supabase.from('multas').select('*').eq('id', id).single();
        if (!data) return;
        personaSel.value = data.persona_id;
        form.querySelector('#motivo').value = data.motivo;
        form.querySelector('#fecha').value = data.fecha || '';
        form.querySelector('#valor').value = data.valor;
        form.querySelector('#estado').value = data.estado;
        editingId = id; submitBtn.textContent = 'Guardar cambios';
    }
});

await loadPersonas();
await load();

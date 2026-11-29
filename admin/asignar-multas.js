// CRUD asignaciones `multas` (persona + tipo + fecha + estado). (PARTE 2 · split)
// Asignar = insert. Quitar = delete.
import { supabase, isConfigured } from '../supabase-client.js';
import { requireAdmin } from './auth.js';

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
                <button class="btn btn-ghost" type="button" data-action="toggle">${m.estado === 'Pagado' ? 'Marcar pendiente' : 'Marcar pagado'}</button>
                <button class="btn btn-danger" type="button" data-action="delete">Quitar</button>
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

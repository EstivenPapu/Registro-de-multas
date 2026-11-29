// CRUD multas (Supabase). (PARTE 2)
import { supabase, isConfigured } from '../supabase-client.js';
import { requireAdmin } from './auth.js';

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
                <button class="btn btn-ghost" type="button" data-action="edit">Editar</button>
                <button class="btn btn-ghost" type="button" data-action="toggle">${m.estado === 'Pagado' ? 'Marcar pendiente' : 'Marcar pagado'}</button>
                <button class="btn btn-danger" type="button" data-action="delete">Eliminar</button>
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

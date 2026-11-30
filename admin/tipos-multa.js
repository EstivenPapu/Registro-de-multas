// CRUD tipos_multa (definiciones reutilizables). (PARTE 2 · split multas)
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

const tbody = document.getElementById('tipos-tbody');
const form = document.getElementById('tipo-form');
const submitBtn = form.querySelector('button[type="submit"]');
const count = document.getElementById('tipo-count');
let editingId = null;

function esc(v) { return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function moneda(n) { return '$' + Number(n).toLocaleString('es-CO'); }

async function load() {
    if (!isConfigured || !supabase) { tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">Supabase no configurado.</div></td></tr>`; return; }
    const { data, error } = await supabase.from('tipos_multa').select('id,motivo,valor,descripcion,activa').order('motivo');
    if (error) { tbody.innerHTML = `<tr><td colspan="5"><div class="msg error error-msg">${esc(error.message)}</div></td></tr>`; return; }
    count.textContent = `${data.length} registros`;
    if (!data.length) { tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">Sin tipos. Crea el primero.</div></td></tr>`; return; }
    tbody.innerHTML = data.map(t => `
        <tr data-id="${t.id}">
            <td>${esc(t.motivo)}</td>
            <td>${moneda(t.valor)}</td>
            <td>${t.activa ? 'Activa' : 'Inactiva'}</td>
            <td>${esc(t.descripcion || '')}</td>
            <td class="row-actions">
                ${iconBtn("edit","Editar",ICON_EDIT)}
                ${iconBtn("delete","Eliminar",ICON_DELETE,"danger")}
            </td>
        </tr>`).join('');
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isConfigured || !supabase) return;
    const payload = {
        motivo: form.querySelector('#motivo').value.trim(),
        valor: Number(form.querySelector('#valor').value),
        descripcion: form.querySelector('#descripcion').value.trim() || null,
        activa: form.querySelector('#activa').value === 'true'
    };
    if (!payload.motivo || !Number.isFinite(payload.valor) || payload.valor < 0) return;

    const res = editingId
        ? await supabase.from('tipos_multa').update(payload).eq('id', editingId)
        : await supabase.from('tipos_multa').insert(payload);
    if (res.error) { alert(res.error.message); return; }

    editingId = null; form.reset(); submitBtn.textContent = 'Crear tipo';
    await load();
});

tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const id = btn.closest('tr').dataset.id;
    if (btn.dataset.action === 'delete') {
        if (!confirm('¿Eliminar este tipo? No se puede si tiene multas asignadas.')) return;
        const res = await supabase.from('tipos_multa').delete().eq('id', id);
        if (res.error) { alert(res.error.message); return; }
        await load();
    } else if (btn.dataset.action === 'edit') {
        const { data } = await supabase.from('tipos_multa').select('*').eq('id', id).single();
        if (!data) return;
        form.querySelector('#motivo').value = data.motivo;
        form.querySelector('#valor').value = data.valor;
        form.querySelector('#descripcion').value = data.descripcion || '';
        form.querySelector('#activa').value = data.activa ? 'true' : 'false';
        editingId = id; submitBtn.textContent = 'Guardar cambios';
    }
});

await load();

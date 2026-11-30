// CRUD personas (Supabase). (PARTE 2)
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

const tbody = document.getElementById('personas-tbody');
const form = document.getElementById('persona-form');
const submitBtn = form.querySelector('button[type="submit"]');
let editingId = null;

function esc(v) { return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }

async function load() {
    if (!isConfigured || !supabase) { tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state">Supabase no configurado.</div></td></tr>`; return; }
    const { data, error } = await supabase.from('personas').select('id,casa,nombre,contacto').order('casa');
    if (error) { tbody.innerHTML = `<tr><td colspan="4"><div class="msg error error-msg">${esc(error.message)}</div></td></tr>`; return; }
    if (!data.length) { tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state">Sin personas. Crea la primera.</div></td></tr>`; return; }
    tbody.innerHTML = data.map(p => `
        <tr data-id="${p.id}">
            <td>${esc(p.nombre)}</td>
            <td>${p.casa}</td>
            <td>${esc(p.contacto || '')}</td>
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
        nombre: form.querySelector('#nombre').value.trim(),
        casa: Number(form.querySelector('#casa').value),
        contacto: form.querySelector('#contacto').value.trim() || null
    };
    if (!payload.nombre || !Number.isInteger(payload.casa) || payload.casa < 1) return;

    if (editingId) await supabase.from('personas').update(payload).eq('id', editingId);
    else await supabase.from('personas').insert(payload);

    editingId = null; form.reset(); submitBtn.textContent = 'Crear persona';
    await load();
});

tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const id = btn.closest('tr').dataset.id;
    if (btn.dataset.action === 'delete') {
        if (!confirm('¿Eliminar esta persona? Se borran sus multas.')) return;
        await supabase.from('personas').delete().eq('id', id); await load();
    } else if (btn.dataset.action === 'edit') {
        const { data } = await supabase.from('personas').select('*').eq('id', id).single();
        if (!data) return;
        form.querySelector('#nombre').value = data.nombre;
        form.querySelector('#casa').value = data.casa;
        form.querySelector('#contacto').value = data.contacto || '';
        editingId = id; submitBtn.textContent = 'Guardar cambios';
    }
});

await load();

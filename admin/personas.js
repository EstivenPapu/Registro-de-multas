// CRUD personas (Supabase). (PARTE 2)
import { supabase, isConfigured } from '../supabase-client.js';
import { requireAdmin } from './auth.js';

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
                <button class="btn btn-ghost" type="button" data-action="edit">Editar</button>
                <button class="btn btn-danger" type="button" data-action="delete">Eliminar</button>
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

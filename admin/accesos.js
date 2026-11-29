// CRUD accesos (Supabase). (PARTE 2)
// Nota: crear el usuario de auth se hace en Supabase Auth; esto gestiona la tabla `accesos`.
import { supabase, isConfigured } from '../supabase-client.js';
import { requireAdmin } from './auth.js';

await requireAdmin();

const tbody = document.getElementById('accesos-tbody');
const form = document.getElementById('acceso-form');
const submitBtn = form.querySelector('button[type="submit"]');
let editingId = null;

function esc(v) { return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }

async function load() {
    if (!isConfigured || !supabase) { tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state">Supabase no configurado.</div></td></tr>`; return; }
    const { data, error } = await supabase.from('accesos').select('id,email,rol,activo').order('email');
    if (error) { tbody.innerHTML = `<tr><td colspan="4"><div class="msg error error-msg">${esc(error.message)}</div></td></tr>`; return; }
    if (!data.length) { tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state">Sin accesos. Crea el primero.</div></td></tr>`; return; }
    tbody.innerHTML = data.map(a => `
        <tr data-id="${a.id}">
            <td>${esc(a.email)}</td>
            <td>${esc(a.rol)}</td>
            <td>${a.activo ? 'Activo' : 'Inactivo'}</td>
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
        email: form.querySelector('#email').value.trim().toLowerCase(),
        rol: form.querySelector('#rol').value,
        activo: form.querySelector('#activo').value === 'activo'
    };
    if (!payload.email.includes('@')) return;

    if (editingId) await supabase.from('accesos').update(payload).eq('id', editingId);
    else await supabase.from('accesos').insert(payload);

    editingId = null; form.reset(); submitBtn.textContent = 'Crear acceso';
    await load();
});

tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const id = btn.closest('tr').dataset.id;
    if (btn.dataset.action === 'delete') {
        if (!confirm('¿Eliminar este acceso?')) return;
        await supabase.from('accesos').delete().eq('id', id); await load();
    } else if (btn.dataset.action === 'edit') {
        const { data } = await supabase.from('accesos').select('*').eq('id', id).single();
        if (!data) return;
        form.querySelector('#email').value = data.email;
        form.querySelector('#rol').value = data.rol;
        form.querySelector('#activo').value = data.activo ? 'activo' : 'inactivo';
        editingId = id; submitBtn.textContent = 'Guardar cambios';
    }
});

await load();

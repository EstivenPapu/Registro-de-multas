// Login admin con Supabase Auth. Solo entra quien tiene acceso admin en `accesos`.
import { supabase, isConfigured, isAdmin } from '../supabase-client.js';

const form = document.querySelector('form');
const errBox = document.createElement('p');
errBox.className = 'field-error';
errBox.setAttribute('role', 'alert');
errBox.hidden = true;
form.appendChild(errBox);

const params = new URLSearchParams(location.search);
if (params.get('denied') === '1') {
    errBox.hidden = false;
    errBox.textContent = 'Tu cuenta no tiene acceso administrativo.';
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errBox.hidden = true; errBox.textContent = '';

    if (!isConfigured || !supabase) {
        errBox.hidden = false;
        errBox.textContent = 'Supabase no está configurado. Crea config.js (ver config.example.js) y corre supabase/schema.sql.';
        return;
    }

    const email = form.querySelector('#email').value.trim();
    const password = form.querySelector('#password').value;

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
        errBox.hidden = false;
        errBox.textContent = 'No se pudo iniciar sesión: ' + error.message;
        return;
    }

    const admin = await isAdmin();
    if (!admin) {
        await supabase.auth.signOut();
        errBox.hidden = false;
        errBox.textContent = 'Tu cuenta no tiene acceso administrativo (revisa `accesos`).';
        return;
    }

    location.href = 'panel.html';
});

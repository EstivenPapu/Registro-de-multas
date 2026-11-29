// Panel admin: guardia + cerrar sesión. (PARTE 2)
import { requireAdmin, signOut } from './auth.js';

await requireAdmin();

const logoutBtn = document.querySelector('.usuario button');
if (logoutBtn) logoutBtn.addEventListener('click', () => signOut());

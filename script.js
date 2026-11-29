// Público: consulta de multas. (PARTE 2 · Supabase)
// Si Supabase está configurado (config.js + schema.sql) usa RPC `consultar_multas`.
// Si no, usa `vecinos` local (fallback de la parte 1).

import { supabase, isConfigured } from './supabase-client.js';

const formulario = document.getElementById('formulario');
const numeroCasa = document.getElementById('casa');
const contenedor = document.getElementById('resultado');
const casaError = document.getElementById('casa-error');

// Fallback local (datos de ejemplo de la parte 1; se usa si Supabase no está configurado).
const vecinos = [
    { casa: 15, nombre: "Juan Pérez", multas: [{ motivo: "Jornada de aseo", fecha: "15/08/2026", valor: 12000, estado: "Pendiente" }] },
    { casa: 27, nombre: "María Gómez", multas: [
        { motivo: "Jornada de aseo", fecha: "15/08/2026", valor: 12000, estado: "Pendiente" },
        { motivo: "Asamblea general", fecha: "30/08/2026", valor: 12000, estado: "Pendiente" },
        { motivo: "Actividad comunitaria", fecha: "05/09/2026", valor: 12000, estado: "Pendiente" }
    ] },
    { casa: 32, nombre: "Carlos Rodríguez", multas: [] }
];

function escapeHtml(valor) {
    return String(valor)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatoMoneda(n) { return '$' + Number(n).toLocaleString('es-CO'); }

function fechaEs(f) {
    // ISO `YYYY-MM-DD` -> `DD/MM/YYYY`; pasa tal cual lo demás.
    const s = String(f ?? '');
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

function badgeEstado(estado) {
    const e = String(estado || '').trim();
    const clase = e.toLowerCase() === 'pagado' ? 'badge-pagado' : 'badge-pendiente';
    return `<span class="badge ${clase}">${escapeHtml(e || 'Pendiente')}</span>`;
}

// Normaliza a { encontrado, casa, nombre, multas[], } desde Supabase o local.
async function buscar(numero) {
    if (isConfigured && supabase) {
        const { data, error } = await supabase.rpc('consultar_multas', { p_casa: numero });
        if (error) throw error;
        if (!data || data.encontrado === false) return { encontrado: false, casa: numero };
        return {
            encontrado: true,
            casa: data.casa,
            nombre: data.nombre ?? '',
            multas: (data.multas || []).map(m => ({
                motivo: m.motivo, fecha: m.fecha, valor: m.valor, estado: m.estado
            }))
        };
    }
    const v = vecinos.find(vecino => vecino.casa === numero);
    if (!v) return { encontrado: false, casa: numero };
    return { encontrado: true, casa: v.casa, nombre: v.nombre, multas: v.multas || [] };
}

function renderResultado(res, numero) {
    if (!res.encontrado) {
        contenedor.innerHTML =
            `<p class="msg error error-msg" role="alert">No encontramos el número de casa <strong>${numero}</strong>. Digite un número de casa existente.</p>`;
        return;
    }

    const multas = res.multas || [];
    const pendientes = multas.filter(m => String(m.estado).toLowerCase() === 'pendiente');
    const totalPendiente = pendientes.reduce((acc, m) => acc + Number(m.valor || 0), 0);
    const pazYSalvo = pendientes.length === 0;

    const htmlMultas = multas.length
        ? multas.map(multa => `
            <div class="tarjeta-multa">
                <div class="info">
                    <h4>${escapeHtml(multa.motivo)}</h4>
                    <p>Fecha: ${escapeHtml(fechaEs(multa.fecha))}</p>
                </div>
                <div class="values">
                    ${badgeEstado(multa.estado)}
                    <span class="valor">${formatoMoneda(multa.valor)}</span>
                </div>
            </div>`).join('')
        : `<p class="empty-state">Este vecino no tiene multas registradas. <strong>Paz y salvo.</strong></p>`;

    // Mostrar el resultado de la consulta
    contenedor.innerHTML = `
        <h2>Resultado de la consulta</h2>
        <div class="tarjeta-vecino">
            <p><strong>Número casa:</strong> ${res.casa}</p>
            ${res.nombre ? `<p><strong>Propietario:</strong> ${escapeHtml(res.nombre)}</p>` : ''}
            <div class="titulo-multas">
                <h3>Multas registradas</h3>
                <p>${pazYSalvo ? 'Sin multas pendientes · paz y salvo' : `Multas pendientes: ${pendientes.length}`}</p>
            </div>
            <hr>
            <div class="multas">${htmlMultas}</div>
            <div class="total">
                <span>Total pendiente</span>
                <span class="amount">${formatoMoneda(totalPendiente)}</span>
            </div>
        </div>`;
}

formulario.addEventListener('submit', async function (event) {
    event.preventDefault();

    const raw = numeroCasa.value.trim();
    casaError.hidden = true; casaError.textContent = '';
    numeroCasa.setAttribute('aria-invalid', 'false');

    if (raw === '' || !/^\d+$/.test(raw) || Number(raw) < 1) {
        numeroCasa.setAttribute('aria-invalid', 'true');
        casaError.hidden = false;
        casaError.textContent = 'Por favor, ingrese un número de casa válido.';
        numeroCasa.focus();
        contenedor.classList.add('oculto');
        return;
    }

    const numero = Number(raw);
    contenedor.classList.remove('oculto');

    try {
        const res = await buscar(numero);
        renderResultado(res, numero);
    } catch (e) {
        contenedor.innerHTML =
            `<p class="msg error error-msg" role="alert">No se pudo consultar. Revisa la conexión / configuración de Supabase. (${escapeHtml(e?.message || e)})</p>`;
    } finally {
        contenedor.focus();
    }
});

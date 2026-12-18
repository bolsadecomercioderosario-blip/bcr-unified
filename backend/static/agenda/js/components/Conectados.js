import { state, updateActivity, addActivity, removeFromNewsletter, deleteBlock, saveNewsletterSettings } from '../state.js';
// Nota: la generación con IA (botón "Generar con IA" en cada bloque) se sacó
// porque los resultados no eran lo suficientemente buenos. Por ahora los copys
// se redactan a mano o en ChatGPT externo. La función generateNewsletterBlock
// sigue exportada en utils/ai-engine.js por si querés re-habilitarlo.
import { generateNewsletterHTML } from '../utils/NewsletterGenerator.js';

// ---------------------------------------------------------
// Filtro por rango de "edición actual" (lo guardado en state.newsletterSettings).
// Combina date (YYYY-MM-DD) + time (HH:MM o "A definir") en un Date local.
// Si time = "A definir", usa 00:00.
// ---------------------------------------------------------
function inCurrentEdition(act) {
    const { edition_start_at, edition_end_at } = state.newsletterSettings || {};
    if (!edition_start_at || !edition_end_at) return false;
    if (!act.date) return false;

    const time = (act.time && act.time !== 'A definir') ? act.time : '00:00';
    const actAt = new Date(`${act.date}T${time}`);
    const start = new Date(edition_start_at);
    const end = new Date(edition_end_at);
    return actAt >= start && actAt <= end;
}

// Formato corto, español: "16 may 00:00".
function fmtEditionLabel(isoLocal) {
    if (!isoLocal) return '—';
    const d = new Date(isoLocal);
    const months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${d.getDate()} ${months[d.getMonth()]} ${hh}:${mm}`;
}

/**
 * Decide el tipo de bloque a partir del activity:
 *   - is_custom: true  → bloque (creado a mano, persiste hasta que lo borrás)
 *   - is_custom: false → actividad real (filtrada por el rango de edición)
 *
 * Nota: existían los tipos 'fixed' y 'variable' que se unificaron acá. Los
 * registros viejos con block_type='fixed' o 'variable' siguen mostrándose
 * como "bloque" porque tienen is_custom: true. No requieren migración.
 */
function blockKind(act) {
    return act.is_custom ? 'block' : 'activity';
}

const BLOCK_BADGE = {
    block:    { icon: '📋', label: 'Bloque',    color: '#0891b2', bg: '#cffafe' },
    activity: { icon: '📅', label: 'Actividad', color: '#0742ab', bg: '#dbeafe' },
};

// Tomamos las primeras N palabras como vista previa del cuerpo. Sacamos el
// marcado (**negrita** / *cursiva*) para que la tarjeta no muestre los asteriscos.
function previewSnippet(text, maxWords = 22) {
    const clean = (text || '').trim()
        .replace(/\[([^\]]+?)\]\([^)]*\)/g, '$1')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(.+?)\*/g, '$1')
        .replace(/\s+/g, ' ');
    if (!clean) return '';
    const words = clean.split(' ');
    if (words.length <= maxWords) return clean;
    return words.slice(0, maxWords).join(' ') + '…';
}

// Título que se muestra en Conectados. Es INDEPENDIENTE del título de la
// actividad en la Agenda: si hay conectados_title cargado, manda ése; si no
// (bloque nuevo o actividad nunca editada en Conectados), cae al título de la
// actividad como valor inicial. Editar el título acá NO toca la Agenda.
function blockTitle(act) {
    return (act.conectados_title && act.conectados_title.trim()) || act.title || '';
}

// Cuerpo del bloque en Conectados, también independiente de la Agenda: si hay
// conectados_text cargado, manda ése; si no, cae al copy de LinkedIn / la
// descripción de la actividad como valor inicial.
function blockBodyText(act) {
    return (act.conectados_text && act.conectados_text.trim())
        || act.copy_linkedin
        || act.description
        || '';
}

// =================================================================
// MAIN RENDER
// =================================================================
export function renderConectados(container) {
    const conectadosActivities = state.activities
        .filter(a => {
            if (!a.channels.includes('Conectados')) return false;
            // Bloques (cualquier is_custom) se muestran siempre hasta que el
            // user los borra explícitamente. La distinción vieja
            // fijo/variable quedó deprecada — ahora hay un solo "Bloque".
            if (a.is_custom) return true;
            // Actividades reales: se filtran por el rango de la edición actual.
            return inCurrentEdition(a);
        })
        .sort((a, b) => (a.order_index || 0) - (b.order_index || 0));

    const wrapper = document.createElement('div');
    wrapper.className = 'content-wrapper';

    const { edition_start_at, edition_end_at } = state.newsletterSettings || {};
    const editionLabel = `${fmtEditionLabel(edition_start_at)} → ${fmtEditionLabel(edition_end_at)}`;

    const header = document.createElement('div');
    header.className = 'conectados-header-bar';
    header.innerHTML = `
        <h2 style="font-weight: 700; margin: 0;">Newsletter Conectados</h2>
        <div class="conectados-header-actions">
            <div id="edition-control" style="position: relative;">
                <button id="btn-edition" type="button" title="Definí qué actividades entran en esta edición"
                    style="background: white; border: 1px solid var(--border); color: var(--text-main); padding: 0.5rem 0.85rem; border-radius: 0.5rem; font-size: 0.85rem; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 0.45rem;">
                    <i data-lucide="calendar-range" style="width: 15px; height: 15px;"></i>
                    <span>Edición: ${editionLabel}</span>
                    <i data-lucide="chevron-down" style="width: 14px; height: 14px; color: var(--text-muted);"></i>
                </button>
                <div id="edition-popover" style="display: none; position: absolute; top: calc(100% + 0.4rem); right: 0; background: white; border: 1px solid var(--border); border-radius: 0.6rem; padding: 0.85rem; box-shadow: 0 8px 24px rgba(0,0,0,0.08); z-index: 50; min-width: 320px;">
                    <div style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.5rem;">Las actividades dentro de este rango se muestran en Conectados. Los bloques se muestran siempre hasta que los borres.</div>
                    <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Desde</label>
                    <input id="edition-start" type="datetime-local" value="${edition_start_at || ''}"
                        style="width: 100%; padding: 0.45rem 0.55rem; border: 1px solid var(--border); border-radius: 0.4rem; font-size: 0.85rem; margin-bottom: 0.65rem;">
                    <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Hasta</label>
                    <input id="edition-end" type="datetime-local" value="${edition_end_at || ''}"
                        style="width: 100%; padding: 0.45rem 0.55rem; border: 1px solid var(--border); border-radius: 0.4rem; font-size: 0.85rem; margin-bottom: 0.75rem;">
                    <div id="edition-err" style="display: none; color: #b91c1c; font-size: 0.75rem; margin-bottom: 0.5rem;"></div>
                    <div style="display: flex; gap: 0.5rem; justify-content: flex-end;">
                        <button id="btn-edition-cancel" type="button" style="background: white; border: 1px solid var(--border); padding: 0.4rem 0.9rem; border-radius: 0.4rem; font-size: 0.8rem; font-weight: 500; cursor: pointer;">Cancelar</button>
                        <button id="btn-edition-save" type="button" style="background: var(--primary); color: white; border: none; padding: 0.4rem 0.9rem; border-radius: 0.4rem; font-size: 0.8rem; font-weight: 600; cursor: pointer;">Guardar</button>
                    </div>
                </div>
            </div>
            <button id="btn-gen-newsletter" class="btn-primary" style="width: auto; padding: 0.5rem 1rem; background: #0742ab;">
                <i data-lucide="mail"></i> Generar Newsletter
            </button>
            <button id="btn-add-block" class="btn-primary" style="width: auto; padding: 0.5rem 1rem; background: #0891b2;">
                <i data-lucide="plus-circle"></i> Bloque
            </button>
            <button id="btn-copy-titles" class="btn-primary" style="width: auto; padding: 0.5rem 1rem; background: #475569;">
                <i data-lucide="copy"></i> Copiar títulos
            </button>
        </div>
    `;
    wrapper.appendChild(header);

    // --- Wire del popover de edición ---
    const editionBtn = header.querySelector('#btn-edition');
    const editionPop = header.querySelector('#edition-popover');
    const inputStart = header.querySelector('#edition-start');
    const inputEnd = header.querySelector('#edition-end');
    const errBox = header.querySelector('#edition-err');

    const closePop = () => { editionPop.style.display = 'none'; };
    const openPop = () => {
        editionPop.style.display = 'block';
        inputStart.value = state.newsletterSettings.edition_start_at || '';
        inputEnd.value = state.newsletterSettings.edition_end_at || '';
        errBox.style.display = 'none';
    };

    editionBtn.onclick = (e) => {
        e.stopPropagation();
        editionPop.style.display === 'none' ? openPop() : closePop();
    };
    // Click fuera del popover lo cierra
    document.addEventListener('click', (e) => {
        if (!header.querySelector('#edition-control').contains(e.target)) closePop();
    });
    header.querySelector('#btn-edition-cancel').onclick = closePop;
    header.querySelector('#btn-edition-save').onclick = async () => {
        const start = inputStart.value;
        const end = inputEnd.value;
        if (!start || !end) {
            errBox.textContent = 'Completá las dos fechas.';
            errBox.style.display = 'block';
            return;
        }
        if (end <= start) {
            errBox.textContent = 'La fecha "Hasta" tiene que ser posterior a "Desde".';
            errBox.style.display = 'block';
            return;
        }
        const result = await saveNewsletterSettings({ edition_start_at: start, edition_end_at: end });
        if (result.ok) {
            closePop();
            // El save dispara notify() en state — la lista se re-renderiza automático
        } else {
            errBox.textContent = result.error || 'No se pudo guardar.';
            errBox.style.display = 'block';
        }
    };

    if (conectadosActivities.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align: center; padding: 4rem; color: var(--text-muted);';
        empty.textContent = 'No hay bloques para esta semana. Agregá uno con los botones de arriba.';
        wrapper.appendChild(empty);
    }

    const listContainer = document.createElement('div');
    listContainer.id = 'conectados-sortable-list';
    listContainer.className = 'conectados-grid';

    conectadosActivities.forEach(act => {
        const kind = blockKind(act);
        const badge = BLOCK_BADGE[kind];
        const bodyText = blockBodyText(act);
        const snippet = previewSnippet(bodyText);

        const item = document.createElement('div');
        item.className = `conectados-item kind-${kind}`;
        item.dataset.id = act.id;
        item.dataset.kind = kind;

        item.innerHTML = `
            <div class="conectados-mobile-row">
                <div class="conectados-mobile-handle">
                    <i data-lucide="grip-vertical"></i>
                </div>
                <div class="conectados-mobile-title">${(blockTitle(act) || '').replace(/</g, '&lt;') || '<span style="color: var(--text-muted); font-weight: 400;">(sin título)</span>'}</div>
                <i class="conectados-mobile-chevron" data-lucide="chevron-down"></i>
            </div>
            <div class="drag-handle">
                <i data-lucide="grip-vertical" style="width: 16px;"></i>
            </div>
            <div class="conectados-action-buttons">
                <button class="btn-edit-conectados" title="Editar bloque" style="background: white; border: 1px solid var(--border); color: var(--primary); cursor: pointer; padding: 0.35rem 0.6rem; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.8rem; font-weight: 600;">
                    <i data-lucide="pencil" style="width: 14px; height: 14px;"></i> Editar
                </button>
                <button class="btn-delete-conectados" title="${kind === 'activity' ? 'Quitar del newsletter (no borra la actividad)' : 'Eliminar bloque'}" style="background: none; border: none; color: #ef4444; cursor: pointer; padding: 0.25rem; display: flex; align-items: center; justify-content: center; opacity: 0.6;">
                    <i data-lucide="${kind === 'activity' ? 'x' : 'trash-2'}" style="width: 16px;"></i>
                </button>
            </div>
            <div class="conectados-content">
                <div class="conectados-image-area">
                    ${act.image_url
                        ? `<img src="${act.image_url}" class="newsletter-img-preview">`
                        : `<div class="newsletter-img-placeholder">
                                <i data-lucide="image"></i>
                                <span>Sin imagen</span>
                           </div>`
                    }
                </div>
                <div class="conectados-text-area">
                    <div class="conectados-block-badge" style="display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.15rem 0.55rem; background: ${badge.bg}; color: ${badge.color}; border-radius: 999px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 0.5rem;">
                        ${badge.icon} ${badge.label}
                    </div>
                    <div class="conectados-preview-title">${(blockTitle(act) || '<span style="color: var(--text-muted); font-weight: 400;">(sin título)</span>').toString().replace(/</g, m => m === '<' ? '&lt;' : m)}</div>
                    <div class="conectados-preview-snippet">${snippet ? snippet.replace(/</g, '&lt;') : '<span style="color: var(--text-muted); font-style: italic;">(sin contenido)</span>'}</div>
                </div>
            </div>
        `;

        const btnEdit = item.querySelector('.btn-edit-conectados');
        const btnDelete = item.querySelector('.btn-delete-conectados');

        btnDelete.onmouseover = () => btnDelete.style.opacity = '1';
        btnDelete.onmouseout = () => btnDelete.style.opacity = '0.6';

        btnDelete.onclick = (e) => {
            e.stopPropagation();
            if (kind === 'activity') {
                if (confirm('¿Quitar esta actividad del newsletter Conectados?\n\nLa actividad NO se borra: seguí gestionándola desde la solapa Actividades.')) {
                    removeFromNewsletter(act.id);
                }
            } else {
                if (confirm('¿Eliminar este bloque del newsletter?')) {
                    deleteBlock(act.id);
                }
            }
        };

        btnEdit.onclick = (e) => {
            e.stopPropagation();
            openConectadosEditor(act);
        };

        // Mobile: tap en la fila colapsada abre el modal igualito (más simple
        // que mantener el acordeón viejo con un modal distinto).
        const mobileRow = item.querySelector('.conectados-mobile-row');
        mobileRow.addEventListener('click', (e) => {
            if (e.target.closest('.conectados-mobile-handle')) return;
            openConectadosEditor(act);
        });

        listContainer.appendChild(item);
    });

    wrapper.appendChild(listContainer);
    container.appendChild(wrapper);

    // SortableJS para reordenar bloques
    if (window.Sortable) {
        window.Sortable.create(listContainer, {
            handle: '.drag-handle, .conectados-mobile-handle',
            animation: 150,
            delay: 200,
            delayOnTouchOnly: true,
            touchStartThreshold: 5,
            onEnd: () => {
                const items = listContainer.querySelectorAll('.conectados-item');
                items.forEach((item, index) => {
                    updateActivity(item.dataset.id, { order_index: index }, false);
                });
            }
        });
    }

    // --- Botones del header ---
    wrapper.querySelector('#btn-add-block').onclick = () => {
        // Un único tipo de bloque. is_custom=true alcanza para que persista
        // edición a edición (el filtro lo deja siempre visible). date='2099-12-31'
        // y time='00:00' para que no aparezca por accidente en otras vistas si
        // un día cambia el filtro.
        addActivity({
            title: 'Nuevo bloque',
            copy_linkedin: '',
            description: '',
            channels: ['Conectados'],
            date: '2099-12-31',
            time: '00:00',
            is_custom: true,
            block_type: 'block'
        });
    };

    wrapper.querySelector('#btn-gen-newsletter').onclick = () => {
        openNewsletterPreview(listContainer);
    };

    // Copiar al portapapeles el listado de títulos de Conectados (uno por línea),
    // en el mismo orden en que se muestran. Botón visible sólo en mobile (CSS).
    const btnCopy = wrapper.querySelector('#btn-copy-titles');
    if (btnCopy) {
        btnCopy.onclick = async () => {
            const text = conectadosActivities
                .map((a, i) => `${i + 1}. ${(blockTitle(a) || '').trim() || '(sin título)'}`)
                .join('\n');
            try {
                await navigator.clipboard.writeText(text);
            } catch (e) {
                // Fallback para navegadores/contextos sin Clipboard API.
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.focus(); ta.select();
                try { document.execCommand('copy'); } catch (_) {}
                ta.remove();
            }
            const original = btnCopy.innerHTML;
            btnCopy.innerHTML = '<i data-lucide="check"></i> ¡Copiado!';
            if (window.lucide) window.lucide.createIcons();
            setTimeout(() => {
                btnCopy.innerHTML = original;
                if (window.lucide) window.lucide.createIcons();
            }, 1600);
        };
    }

    if (window.lucide) window.lucide.createIcons();
}

// =================================================================
// MODAL DE EDICIÓN DE BLOQUE (desktop principalmente, sirve también en mobile)
// =================================================================
function openConectadosEditor(act) {
    const kind = blockKind(act);

    const overlay = document.createElement('div');
    overlay.className = 'login-overlay conectados-editor-overlay';
    overlay.innerHTML = `
        <div class="login-card conectados-editor-card" style="position: relative; max-width: 760px; width: 92%; height: 88vh; display: flex; flex-direction: column; overflow: hidden; padding: 0;">

            <!-- X flotante (no ocupa una fila propia) -->
            <button id="btn-editor-close" style="position: absolute; top: 0.5rem; right: 0.6rem; background: none; border: none; cursor: pointer; color: var(--text-muted); padding: 0.25rem; line-height: 0; z-index: 5;" title="Cerrar"><i data-lucide="x" style="width: 18px; height: 18px;"></i></button>

            <!-- Cuerpo: strip imagen, título, textarea -->
            <div style="flex: 1; padding: 0.9rem 1.1rem 0.5rem; display: flex; flex-direction: column; gap: 0.65rem; min-height: 0;">

                <!-- Fila 1: strip de imagen -->
                <div id="editor-image-strip" style="display: flex; align-items: center; gap: 0.6rem; padding-right: 1.5rem; /* deja aire para la X */">
                    <input id="editor-image-input" type="file" accept="image/*" style="display: none;">
                    ${act.image_url ? `
                        <img id="editor-image-thumb" src="${act.image_url}" style="width: 80px; height: 54px; object-fit: cover; border-radius: 0.4rem; border: 1px solid var(--border); flex-shrink: 0; cursor: pointer;">
                        <button id="editor-image-change" type="button" style="background: white; border: 1px solid var(--border); color: var(--text-main); padding: 0.4rem 0.7rem; border-radius: 0.4rem; font-size: 0.8rem; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem;">
                            <i data-lucide="image" style="width: 14px; height: 14px;"></i> Cambiar
                        </button>
                        <button id="editor-image-remove" type="button" style="background: none; border: none; color: #ef4444; padding: 0.4rem; font-size: 0.8rem; cursor: pointer;" title="Quitar imagen">
                            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                        </button>
                    ` : `
                        <button id="editor-image-add" type="button" style="background: white; border: 1px dashed var(--border); color: var(--text-muted); padding: 0.5rem 0.85rem; border-radius: 0.4rem; font-size: 0.8rem; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem;">
                            <i data-lucide="image-up" style="width: 16px; height: 16px;"></i> Agregar imagen
                        </button>
                    `}
                </div>

                <!-- Título sin label -->
                <input id="editor-title" type="text"
                    value="${(blockTitle(act) || '').replace(/"/g, '&quot;')}"
                    placeholder="Título del bloque"
                    style="width: 100%; padding: 0.55rem 0.7rem; border: 1px solid var(--border); border-radius: 0.5rem; font-size: 1.05rem; font-weight: 600;">

                <!-- Barra de formato: negrita / cursiva (solo para el cuerpo) -->
                <div id="editor-fmt" style="display: flex; align-items: center; gap: 0.4rem;">
                    <button type="button" id="fmt-bold" title="Negrita" style="width: 30px; height: 28px; border: 1px solid var(--border); background: white; border-radius: 0.4rem; font-weight: 800; cursor: pointer;">B</button>
                    <button type="button" id="fmt-italic" title="Cursiva" style="width: 30px; height: 28px; border: 1px solid var(--border); background: white; border-radius: 0.4rem; font-style: italic; font-family: Georgia, serif; cursor: pointer;">I</button>
                    <button type="button" id="fmt-link" title="Insertar enlace" style="width: 30px; height: 28px; border: 1px solid var(--border); background: white; border-radius: 0.4rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;"><i data-lucide="link" style="width: 15px; height: 15px;"></i></button>
                    <span style="font-size: 0.72rem; color: var(--text-muted);">Seleccioná texto y tocá B, I o 🔗 — en el newsletter se ve en negrita/cursiva/enlace.</span>
                </div>

                <!-- Textarea: protagonista, llena todo el alto disponible -->
                <textarea id="editor-body"
                    placeholder="Texto del bloque…"
                    style="flex: 1; width: 100%; padding: 0.75rem 0.85rem; border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.95rem; line-height: 1.55; resize: none; font-family: inherit; min-height: 0;">${blockBodyText(act)}</textarea>
            </div>

            <!-- Footer fijo -->
            <div style="padding: 0.75rem 1.1rem; border-top: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; background: #fafafa;">
                <button id="btn-editor-delete" style="background: none; border: 1px solid #fecaca; color: #ef4444; padding: 0.55rem 1.1rem; border-radius: 0.5rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem;" title="${kind === 'activity' ? 'Quitar del newsletter (no borra la actividad)' : 'Eliminar bloque'}">
                    <i data-lucide="${kind === 'activity' ? 'x' : 'trash-2'}" style="width: 16px; height: 16px;"></i> ${kind === 'activity' ? 'Quitar del newsletter' : 'Eliminar'}
                </button>
                <div style="display: flex; gap: 0.6rem;">
                    <button id="btn-editor-cancel" style="background: white; border: 1px solid var(--border); padding: 0.55rem 1.1rem; border-radius: 0.5rem; font-weight: 600; cursor: pointer;">Cancelar</button>
                    <button id="btn-editor-save" class="btn-primary" style="width: auto; padding: 0.55rem 1.4rem; background: var(--primary);">Guardar</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    if (window.lucide) window.lucide.createIcons();

    // --- State local del editor ---
    let currentImageUrl = act.image_url || '';

    const inputTitle = overlay.querySelector('#editor-title');
    const inputBody = overlay.querySelector('#editor-body');
    const strip = overlay.querySelector('#editor-image-strip');
    const imageInput = overlay.querySelector('#editor-image-input');

    // --- Formato (negrita/cursiva): envuelve la selección con marcadores ---
    const wrapSelection = (marker) => {
        const s = inputBody.selectionStart, e = inputBody.selectionEnd, v = inputBody.value;
        const sel = v.slice(s, e) || 'texto';
        inputBody.value = v.slice(0, s) + marker + sel + marker + v.slice(e);
        inputBody.focus();
        inputBody.selectionStart = s + marker.length;
        inputBody.selectionEnd = s + marker.length + sel.length;
    };
    overlay.querySelector('#fmt-bold').onclick = () => wrapSelection('**');
    overlay.querySelector('#fmt-italic').onclick = () => wrapSelection('*');

    // --- Enlace: envuelve la selección como [texto](url) ---
    // Se guarda con esa sintaxis en conectados_text; el generador del newsletter
    // la convierte en <a href="url">texto</a> al exportar el HTML.
    overlay.querySelector('#fmt-link').onclick = () => {
        const s = inputBody.selectionStart, e = inputBody.selectionEnd, v = inputBody.value;
        const sel = v.slice(s, e);
        let url = prompt('Pegá el enlace (URL):', 'https://');
        if (url === null) return;               // canceló
        url = url.trim();
        if (!url || url === 'https://') return;  // vacío o sin completar
        if (!/^(https?:\/\/|mailto:)/i.test(url)) url = 'https://' + url;
        const text = sel || 'enlace';
        inputBody.value = v.slice(0, s) + `[${text}](${url})` + v.slice(e);
        inputBody.focus();
        // Dejar seleccionado el texto del enlace (entre los corchetes)
        inputBody.selectionStart = s + 1;
        inputBody.selectionEnd = s + 1 + text.length;
    };

    // Re-pinta la tira de imagen según haya o no imagen actual.
    function rerenderImageStrip() {
        const existingInput = strip.querySelector('#editor-image-input');
        if (currentImageUrl) {
            strip.innerHTML = `
                <img id="editor-image-thumb" src="${currentImageUrl}" style="width: 80px; height: 54px; object-fit: cover; border-radius: 0.4rem; border: 1px solid var(--border); flex-shrink: 0; cursor: pointer;">
                <button id="editor-image-change" type="button" style="background: white; border: 1px solid var(--border); color: var(--text-main); padding: 0.4rem 0.7rem; border-radius: 0.4rem; font-size: 0.8rem; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem;">
                    <i data-lucide="image" style="width: 14px; height: 14px;"></i> Cambiar
                </button>
                <button id="editor-image-remove" type="button" style="background: none; border: none; color: #ef4444; padding: 0.4rem; font-size: 0.8rem; cursor: pointer;" title="Quitar imagen">
                    <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                </button>
            `;
        } else {
            strip.innerHTML = `
                <button id="editor-image-add" type="button" style="background: white; border: 1px dashed var(--border); color: var(--text-muted); padding: 0.5rem 0.85rem; border-radius: 0.4rem; font-size: 0.8rem; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem;">
                    <i data-lucide="image-up" style="width: 16px; height: 16px;"></i> Agregar imagen
                </button>
            `;
        }
        // El input file siempre vive en el strip (lo recolocamos)
        strip.insertBefore(existingInput, strip.firstChild);
        bindImageButtons();
        if (window.lucide) window.lucide.createIcons();
    }

    // Asocia los handlers a los botones actuales del strip.
    function bindImageButtons() {
        const add = strip.querySelector('#editor-image-add');
        const change = strip.querySelector('#editor-image-change');
        const remove = strip.querySelector('#editor-image-remove');
        const thumb = strip.querySelector('#editor-image-thumb');
        if (add) add.onclick = () => imageInput.click();
        if (change) change.onclick = () => imageInput.click();
        if (thumb) thumb.onclick = () => imageInput.click();
        if (remove) remove.onclick = () => {
            currentImageUrl = '';
            rerenderImageStrip();
        };
    }

    imageInput.onchange = async (e) => {
        if (!e.target.files.length) return;
        const file = e.target.files[0];
        const formData = new FormData();
        formData.append('file', file);

        strip.style.opacity = '0.5';
        try {
            const res = await fetch('/api/agenda/upload', { method: 'POST', body: formData });
            const data = await res.json();
            if (data.url) {
                currentImageUrl = data.url;
                rerenderImageStrip();
            }
        } catch (err) {
            console.error(err);
            alert('Error al subir imagen');
        } finally {
            strip.style.opacity = '1';
            imageInput.value = '';  // permite re-elegir el mismo archivo
        }
    };

    bindImageButtons();

    // --- Cerrar / Cancelar ---
    const close = () => overlay.remove();
    overlay.querySelector('#btn-editor-close').onclick = close;
    overlay.querySelector('#btn-editor-cancel').onclick = close;

    // --- Eliminar --- (única forma de borrar en mobile, donde la tarjeta no
    // muestra el botón de basura; en desktop también funciona)
    overlay.querySelector('#btn-editor-delete').onclick = () => {
        if (kind === 'activity') {
            if (confirm('¿Quitar esta actividad del newsletter Conectados?\n\nLa actividad NO se borra: seguí gestionándola desde la solapa Actividades.')) {
                removeFromNewsletter(act.id);
                close();
            }
        } else {
            if (confirm('¿Eliminar este bloque del newsletter?')) {
                deleteBlock(act.id);
                close();
            }
        }
    };

    // --- Guardar ---
    overlay.querySelector('#btn-editor-save').onclick = () => {
        // Conectados es INDEPENDIENTE de la Agenda: guardamos sólo los campos
        // propios del newsletter. NO tocamos title/copy_linkedin de la actividad,
        // para que editar acá no altere el título ni el copy en la Agenda.
        updateActivity(act.id, {
            conectados_title: inputTitle.value,
            conectados_text: inputBody.value,
            image_url: currentImageUrl,
        }, true);
        close();
    };

    // Click en el backdrop también cierra (clic en el overlay pero no en la card)
    overlay.addEventListener('mousedown', (e) => { overlay._mdTarget = e.target; });
    overlay.addEventListener('mouseup', (e) => {
        if (e.target === overlay && overlay._mdTarget === overlay) close();
    });

    inputTitle.focus();
}

// =================================================================
// Vista previa del newsletter (igual que antes)
// =================================================================
function openNewsletterPreview(listContainer) {
    const items = Array.from(listContainer.querySelectorAll('.conectados-item'));
    const liveActivities = items.map(item => {
        const id = item.dataset.id;
        return state.activities.find(a => a.id === id);
    }).filter(Boolean).map(a => ({
        ...a,
        // El newsletter siempre toma copy_linkedin como cuerpo (la nueva
        // edición guarda allí). conectados_text lo dejamos por compat.
    }));

    const html = generateNewsletterHTML(liveActivities);

    const modal = document.createElement('div');
    modal.className = 'login-overlay';
    modal.innerHTML = `
        <div class="login-card" style="max-width: 800px; width: 90%; height: 90vh; display: flex; flex-direction: column;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <h3 style="margin: 0;">Vista Previa Newsletter</h3>
                <button id="close-newsletter" style="background: none; border: none; cursor: pointer;"><i data-lucide="x"></i></button>
            </div>
            <iframe id="newsletter-preview" style="flex: 1; border: 1px solid #eee; background: white;"></iframe>
            <div style="margin-top: 1rem; display: flex; gap: 1rem;">
                <button id="copy-newsletter-html" class="btn-primary" style="flex: 1; background: #0742ab;">
                    <i data-lucide="copy"></i> Copiar Código HTML
                </button>
                <button id="save-newsletter-bot" class="btn-primary" style="flex: 1; background: #0891b2;" title="Guarda este newsletter en el archivo que consulta el bot de la Mesa Ejecutiva">
                    <i data-lucide="bot"></i> Guardar para el bot
                </button>
                <button id="btn-close-preview" class="btn-primary" style="background: #64748b; padding: 0.5rem 1.5rem;">
                    Cerrar
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    const iframe = modal.querySelector('#newsletter-preview');
    iframe.srcdoc = html;

    modal.querySelector('#close-newsletter').onclick = () => modal.remove();
    modal.querySelector('#btn-close-preview').onclick = () => modal.remove();
    modal.querySelector('#copy-newsletter-html').onclick = () => {
        navigator.clipboard.writeText(html);
        const btn = modal.querySelector('#copy-newsletter-html');
        const originalHTML = btn.innerHTML;
        btn.innerHTML = '<i data-lucide="check"></i> ¡Copiado!';
        setTimeout(() => btn.innerHTML = originalHTML, 2000);
    };

    // Guardar el newsletter en el archivo del bot (RAG). Manda los bloques
    // estructurados (título + texto) al backend; el fetch lleva el token de
    // auth automáticamente (monkey patch de /static/auth.js).
    modal.querySelector('#save-newsletter-bot').onclick = async () => {
        const btn = modal.querySelector('#save-newsletter-bot');
        const bloques = liveActivities.map(a => ({
            titulo: (blockTitle(a) || '').trim(),
            texto: (blockBodyText(a) || '').trim(),
        })).filter(b => b.titulo || b.texto);
        if (bloques.length === 0) {
            alert('No hay bloques para guardar.');
            return;
        }
        // Fecha del newsletter: fin de la edición actual (o hoy si no está seteada).
        const endAt = (state.newsletterSettings && state.newsletterSettings.edition_end_at) || '';
        const fecha = endAt ? endAt.slice(0, 10) : new Date().toISOString().slice(0, 10);

        const original = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="loader"></i> Guardando…';
        if (window.lucide) window.lucide.createIcons();
        try {
            const res = await fetch('/api/bot/admin/archivar-conectado', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fecha, titulo: `Conectados ${fecha}`, bloques }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.status === 'ok') {
                btn.innerHTML = data.replaced
                    ? '<i data-lucide="check"></i> ¡Actualizado!'
                    : '<i data-lucide="check"></i> ¡Guardado!';
            } else {
                btn.innerHTML = '<i data-lucide="alert-triangle"></i> Error';
                console.error('archivar-conectado:', data);
            }
        } catch (e) {
            btn.innerHTML = '<i data-lucide="alert-triangle"></i> Error';
            console.error(e);
        }
        if (window.lucide) window.lucide.createIcons();
        setTimeout(() => {
            btn.disabled = false;
            btn.innerHTML = original;
            if (window.lucide) window.lucide.createIcons();
        }, 2800);
    };

    if (window.lucide) window.lucide.createIcons();
}

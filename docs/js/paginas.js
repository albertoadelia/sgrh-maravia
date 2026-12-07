/* SGRH-Marávia 2.15.2 – preenche as páginas públicas com os contactos da instituição (quando o programa responde) */
'use strict';
(function () {
  // no programa responde /api/portal/estado; no site publicado lê-se contactos-publicos.json (gerado com a Pasta do Site)
  const ler = u => fetch(u, { credentials: 'same-origin', cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
  ler('/api/portal/estado').then(o => o ? Object.assign({ instituicao: o.instituicao }, o.contactos || {}) : ler('contactos-publicos.json')).then(c => {
    if (!c) return;
    document.querySelectorAll('[data-c]').forEach(el => { const v = c[el.dataset.c]; if (v) el.textContent = el.dataset.c === 'responsavelContacto' ? '(' + v + ')' : v; });
  }).catch(() => { });
})();

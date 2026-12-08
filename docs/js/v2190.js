/* SGRH-Marávia 2.19.0 – segunda ronda do plano (8/12/2026).
   1. Ecrã de bloqueio: as mesmas formas de entrada servem para desbloquear – palavra-passe, PIN deste
      aparelho, Windows Hello e Google (conta associada). Bloqueio por inactividade (30 min por omissão),
      à mão (cadeado, Ctrl+L) e PROGRAMADO a horas certas (Configuração › Segurança da Sessão).
   2. Imagens reduzidas ao anexar (máx. 2000 px, JPEG): cabem os processos de 800 funcionários na nuvem.
   3. Processo individual: o tipo do anexo marca o documento obrigatório correspondente.
   4. «Ver o Portal como o funcionário» (Administrador) – pré-visualização sem código nem BI.
   5. Web: descarregar o programa para Windows publicado na nuvem (conferido pelo SHA-256).
   Skills: ui-ux-pro-max (métodos de desbloqueio por ordem de rapidez, alvos ≥ 44 px), security-audit
   (Google só desbloqueia a MESMA conta, bilhete de uso único). Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  if (!window.R) return;
  const WEB = () => !!window.SGRH_WEB;

  /* ---------------- 1. desbloquear com o Google e bloqueio programado ---------------- */
  // regresso do Google com a sessão bloqueada: «/?google=<bilhete>» – usa-se o bilhete para desbloquear
  const bilheteVolta = (() => { try { const q = new URLSearchParams(location.search); const b = q.get('google'); if (b && sessionStorage.getItem('sgrh-desb-google') === '1') return b; } catch (e) { } return ''; })();
  const mostrarAnt = R.mostrarBloqueio;
  R.mostrarBloqueio = function (motivo) {
    const ja = R._bloqueado;
    mostrarAnt.apply(this, arguments);
    if (ja) return;
    const d = document.getElementById('ecra-bloqueio'); if (!d) return;
    if (bilheteVolta && !R._usouBilheteDesb) {
      R._usouBilheteDesb = true; try { sessionStorage.removeItem('sgrh-desb-google'); history.replaceState(null, '', location.pathname + location.hash); } catch (e) { }
      fetch('/api/desbloquear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ google: bilheteVolta }) })
        .then(async r => { const j = await r.json().catch(() => ({})); if (r.ok) { R.removerBloqueio(); R.aviso('Sessão desbloqueada com a conta Google.', 'ok'); } else R.aviso(j.erro || 'A confirmação com Google não serviu.', 'erro'); }).catch(() => { });
    }
    if (WEB()) return; // na Web o desbloqueio Google segue o ecrã de entrada (outra ligação)
    fetch('/api/google/config').then(r => r.ok ? r.json() : null).then(c => {
      if (!c || !(c.activo || c.disponivel || c.configurado) || d.querySelector('#bq-google')) return;
      const eu = R.eu || {}; if (eu.googleAssociada === false) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.id = 'bq-google';
      b.style.cssText = 'width:100%;justify-content:center;margin-top:8px';
      b.innerHTML = `${R.ic('globe', 'p')} Desbloquear com Google`;
      b.title = 'Confirma a sua identidade na conta Google associada a esta conta do SGRH';
      b.onclick = () => { try { sessionStorage.setItem('sgrh-desb-google', '1'); } catch (e) { } location.href = '/oauth/google/start'; };
      const sair = d.querySelector('#bq-sair'); sair ? sair.parentNode.insertBefore(b, sair) : d.querySelector('form').appendChild(b);
      R.iconizar && R.iconizar(d);
    }).catch(() => { });
  };
  // bloqueio programado: «12:30, 15:30» – bloqueia uma vez em cada hora marcada
  const horasProg = () => String((R.cfg && R.cfg.horasBloqueio) || '').split(/[,;\s]+/).map(x => x.trim()).filter(x => /^\d{1,2}:\d{2}$/.test(x)).map(x => x.padStart(5, '0'));
  let ultimaProg = '';
  setInterval(() => {
    if (!R.eu || R._bloqueado || !R.bloquear) return;
    const a = document.getElementById('app'); if (a && a.classList.contains('oculto')) return;
    const d = new Date(); const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (horasProg().includes(hm) && ultimaProg !== hm + d.toDateString()) { ultimaProg = hm + d.toDateString(); R.bloquear('Bloqueio programado das ' + hm); }
  }, 20000);

  /* ---------------- 2. imagens mais leves ao anexar ---------------- */
  R.reduzirImagem = async function (fi, max = 2000, qual = 0.82) {
    try {
      if (!fi || !/^image\/(jpe?g|png|webp|bmp)$/i.test(fi.type || '') || fi.size < 300 * 1024) return fi;
      const bmp = await createImageBitmap(fi);
      const esc = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * esc); cv.height = Math.round(bmp.height * esc);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
      const bl = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', qual));
      if (!bl || bl.size >= fi.size * 0.9) return fi;
      return new File([bl], (fi.name || 'imagem').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: Date.now() });
    } catch (e) { return fi; }
  };

  /* ---------------- 3. tipo do anexo → documento obrigatório do processo ---------------- */
  const MAPA = [[/^bilhete de identidade/i, 'Bilhete de Identidade'], [/^nuit$/i, 'NUIT'], [/^certificado de habilita/i, 'Certificado de habilitações literárias'], [/despacho \/ t[ií]tulo de provimento/i, 'Título de provimento'], [/^visto do ta$/i, 'Visto do Tribunal Administrativo'], [/^atestado m[ée]dico/i, 'Atestado médico'], [/^certificado de forma/i, 'Certificados de formação']];
  R.itemProcessoDaCategoria = function (cat) {
    const todos = [].concat(...(R.DOCS_PROCESSO || []).map(g => g[1]));
    const m = MAPA.find(([re]) => re.test(String(cat || ''))); if (!m) return '';
    return todos.find(x => x.toLowerCase().startsWith(m[1].toLowerCase()) || x.toLowerCase().includes(m[1].toLowerCase())) || '';
  };

  /* ---------------- 4. «Ver o Portal como o funcionário» ---------------- */
  const botaoPortal = function (el, id) {
    if (WEB() || !R.pode('admin') || el.querySelector('#b-portal-previa')) return;
    const fid = id || (location.hash.split('/')[2] || '');
    const alvo = el.querySelector('#b-doc'); if (!alvo || !fid) return;
    const b = document.createElement('button'); b.className = 'btn'; b.id = 'b-portal-previa';
    b.innerHTML = `${R.ic('id-card', 'p')} Ver o Portal`; b.title = 'Ver o Portal do Funcionário como este funcionário o vê (fica na Auditoria)';
    b.onclick = () => window.open('/portal.html?previa=' + encodeURIComponent(fid), '_blank', 'noopener');
    alvo.parentNode.insertBefore(b, alvo);
  };
  if (R.envolverRota) { R.envolverRota('/funcionario/x/dados', botaoPortal); R.envolverRota('/funcionario/x', botaoPortal); }

  /* ---------------- 5. Web: descarregar o programa para Windows ---------------- */
  R.envolverRota && R.envolverRota('/sincronizacao', async function (el0) {
    const el = el0.querySelector('#sy-tab-actualizacoes') || el0;
    if (!WEB() || el0.querySelector('#web-prog')) return;
    let m = null; try { m = await R.api('/api/actualizacao/web-programa'); } catch (e) { return; }
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'web-prog';
    c.innerHTML = `<h3>${R.ic('download', 'p')} Programa para Windows</h3><p class="mudo" style="margin-top:0">Versão ${R.esc(m.versao)} publicada na nuvem${m.data ? ' em ' + R.esc(R.fdh ? R.fdh(m.data) : m.data) : ''} (${R.num((+m.tam || 0) / 1048576, 1)} MB). Descarrega-se daqui, cifrado, e é conferido pelo SHA-256 antes de ser gravado; ao instalar, o programa confere a assinatura.</p>
      <button class="btn prim" id="web-prog-b">${R.ic('download', 'p')} Descarregar o SGRH-Marávia ${R.esc(m.versao)}</button><span id="web-prog-e" class="mudo" style="margin-left:10px"></span>`;
    el.insertBefore(c, el.firstChild);
    c.querySelector('#web-prog-b').onclick = async () => {
      const e = c.querySelector('#web-prog-e'); e.textContent = 'A descarregar…';
      try { const r = await fetch('/api/actualizacao/web-programa', { method: 'POST' }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'Erro ' + r.status);
        const u = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = u; a.download = 'SGRH-Maravia-' + m.versao + '.exe'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); e.textContent = 'Descarregado e conferido.'; }
      catch (er) { e.textContent = er.message; }
    };
  });
})();

/* 2.19.0 – listas longas com rolagem própria (cabeçalho fixo): a página deixa de ficar enorme */
(function () {
  if (!window.R) return;
  const marcar = () => document.querySelectorAll('#conteudo .tabela-env:not(.rolavel)').forEach(t => { const n = t.querySelectorAll('tbody tr').length; if (n > 15) t.classList.add('rolavel'); });
  window.addEventListener('hashchange', () => setTimeout(marcar, 900));
  new MutationObserver(() => { clearTimeout(marcar._t); marcar._t = setTimeout(marcar, 250); }).observe(document.documentElement, { childList: true, subtree: true });
})();

/* SGRH-Marávia 2.15.2 – Fase 5 do plano: interface (padrões das bibliotecas pedidas, feitos à mão em JS
   simples, sem dependências novas) e guia do Google.
   5.3 Avisos empilhados ao estilo «Sonner» (fechar, repetidos agrupados, pausa ao passar o rato, leitura
       por leitores de ecrã); janelas como «gaveta» no telemóvel ao estilo «Vaul» (arrastar para baixo
       fecha); números dos indicadores animados ao estilo «NumberFlow» (respeita «reduzir movimento»).
       A paleta de comandos (Ctrl+K, ao estilo «cmdk») já existia.
   4.7 Guia: ligar o Google Drive (sincronização) e a entrada com Google, em Sincronização › Ajuda. */
'use strict';
(function () {
  if (!window.R) return;
  const reduzir = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- avisos empilhados ---------------- */
  const MAX = 4;
  R.aviso = function (msg, tipo = '') {
    const caixa = R.$('#avisos'); if (!caixa) return;
    caixa.setAttribute('aria-live', 'polite'); caixa.setAttribute('role', 'status');
    msg = String(msg == null ? '' : msg);
    const igual = Array.from(caixa.querySelectorAll('.aviso[data-v2155]')).find(x => x.dataset.msg === msg && x.dataset.tipo === tipo);
    if (igual) { const n = (+igual.dataset.n || 1) + 1; igual.dataset.n = n; igual.querySelector('.av-n').textContent = '×' + n; igual._reiniciar(); return; }
    const el = document.createElement('div');
    el.className = 'aviso ' + tipo; el.dataset.v2155 = '1'; el.dataset.msg = msg; el.dataset.tipo = tipo;
    if (tipo === 'erro') el.setAttribute('role', 'alert');
    el.innerHTML = R.ic(tipo === 'erro' ? 'triangle-alert' : tipo === 'ok' ? 'check' : 'info') + '<span class="av-t"></span><b class="av-n"></b><button type="button" class="av-x" aria-label="Fechar">×</button>';
    el.querySelector('.av-t').textContent = msg;
    const dur = tipo === 'erro' ? 8000 : 3500;
    let t = null, resta = dur, inicio = 0;
    const sair = () => { clearTimeout(t); el.classList.add('a-sair'); setTimeout(() => el.remove(), reduzir() ? 0 : 180); };
    const correr = () => { inicio = Date.now(); t = setTimeout(sair, resta); };
    el._reiniciar = () => { clearTimeout(t); resta = dur; correr(); };
    el.addEventListener('mouseenter', () => { clearTimeout(t); resta -= Date.now() - inicio; });
    el.addEventListener('mouseleave', () => { if (resta < 600) resta = 600; correr(); });
    el.querySelector('.av-x').onclick = sair;
    caixa.appendChild(el); correr();
    const vis = Array.from(caixa.querySelectorAll('.aviso[data-v2155]:not(.a-sair)'));
    if (vis.length > MAX) vis.slice(0, vis.length - MAX).forEach(x => x.remove());
  };

  /* ---------------- gaveta no telemóvel ---------------- */
  const telemovel = () => window.matchMedia && matchMedia('(max-width: 640px)').matches;
  const prepararGaveta = fundo => {
    if (fundo.dataset.gaveta) return; fundo.dataset.gaveta = '1';
    const m = fundo.querySelector('.modal'), cab = fundo.querySelector('.m-cab'); if (!m || !cab) return;
    const pega = document.createElement('div'); pega.className = 'gaveta-pega'; pega.setAttribute('aria-hidden', 'true'); m.insertBefore(pega, m.firstChild);
    let y0 = null, dy = 0;
    const ini = e => { if (!telemovel() || (e.target.closest && e.target.closest('button,input,select,textarea,a'))) return; y0 = e.clientY; dy = 0; m.style.transition = 'none'; try { e.target.setPointerCapture(e.pointerId); } catch (er) { } };
    const mov = e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); m.style.transform = `translateY(${dy}px)`; };
    const fim = () => { if (y0 == null) return; y0 = null; m.style.transition = ''; if (dy > 110) { const x = fundo.querySelector('[data-x]'); if (x) x.click(); } else m.style.transform = ''; };
    [pega, cab].forEach(z => { z.addEventListener('pointerdown', ini); z.addEventListener('pointermove', mov); z.addEventListener('pointerup', fim); z.addEventListener('pointercancel', fim); });
  };
  const obsModais = () => { const c = R.$('#modais'); if (!c || c.dataset.v2155) return; c.dataset.v2155 = '1'; new MutationObserver(() => c.querySelectorAll('.fundo-modal').forEach(prepararGaveta)).observe(c, { childList: true }); c.querySelectorAll('.fundo-modal').forEach(prepararGaveta); };

  /* ---------------- números animados ---------------- */
  const fmt = n => n.toLocaleString('pt-PT');
  const animar = el => {
    if (el.dataset.anim) return; el.dataset.anim = '1';
    const txt = el.textContent.trim();
    if (!/^\d{1,3}([\s. ]?\d{3})*$/.test(txt) || reduzir()) return;
    const alvo = +txt.replace(/[^\d]/g, ''); if (!alvo || alvo > 1e9) return;
    const t0 = performance.now(), dur = 600;
    const passo = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(alvo * e)); if (k < 1 && el.isConnected) requestAnimationFrame(passo); else el.textContent = txt; };
    requestAnimationFrame(passo);
  };
  const obsNumeros = () => { const c = R.$('#conteudo'); if (!c || c.dataset.v2155) return; c.dataset.v2155 = '1'; new MutationObserver(() => c.querySelectorAll('.kpi .val:not([data-anim])').forEach(animar)).observe(c, { childList: true, subtree: true }); };

  const ligar = () => { obsModais(); obsNumeros(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
  new MutationObserver(ligar).observe(document.documentElement, { childList: true });
  setTimeout(ligar, 1500);

  /* ---------------- 4.7 Guia do Google (Sincronização › Ajuda) ---------------- */
  R.GUIA_GOOGLE = [
    ['1. Conta da instituição', 'Use uma conta Google da Repartição (não pessoal). É nela que ficam a pasta da nuvem e o script; quem gere a conta gere a nuvem.'],
    ['2. Pasta no Google Drive', 'Crie uma pasta (ex.: «SGRH-Marávia – Nuvem») e não a partilhe com ninguém. Copie o ID da pasta (a parte final do endereço).'],
    ['3. Script da nuvem', 'Em script.google.com → Novo projecto, cole o conteúdo de SGRH-Sincronizacao.gs (entregue com esta versão), escreva o SEGREDO (gerado pelo programa em Sincronização › Ligação) e grave.'],
    ['4. Publicar o script', 'Implementar → Nova implementação → tipo «Aplicação Web»; Executar como «Eu»; Quem tem acesso «Qualquer pessoa». Autorize (Drive, correio e pedidos externos). Copie o endereço /exec.'],
    ['5. Ligar o programa', 'No programa: Sincronização › Ligação → cole o endereço e o ID da pasta → Testar → Gravar. Use «Actualizações» para conferir a coerência do pacote.'],
    ['6. Actualizar o script', 'Em cada versão nova: abra o projecto, substitua o código, mantenha o SEGREDO, e faça Implementar → Gerir implementações → Editar → «Nova versão». O endereço /exec não muda.'],
    ['7. Entrada com Google (opcional)', 'Em console.cloud.google.com → APIs e serviços → Credenciais → Criar ID de cliente OAuth → «Aplicação Web». Em «Origens JavaScript autorizadas» ponha o endereço do site (ex.: https://repartição.github.io). Não é preciso segredo de cliente para a Web.'],
    ['8. Activar no SGRH', 'O Administrador máximo cola o ID de cliente em Configuração › «Entrada com Google e Portal», grava, prepara de novo a Pasta do Site e publica. Cada pessoa liga a sua conta Google em O Meu Perfil, já dentro do sistema, em cada aparelho.'],
    ['9. Segurança', 'Nunca escreva o SEGREDO nem palavras-passe em mensagens. Se suspeitar de fuga, use «Trocar o Segredo» e retire as ligações Google em O Meu Perfil. O programa de computador também pode entrar com Google (Authorization Code com PKCE), configurado por variáveis de ambiente no próprio computador.']
  ];
  R.envolverRota && R.envolverRota('/sincronizacao', el => {
    if (el.querySelector('#guia-google')) return;
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'guia-google';
    c.innerHTML = `<h3>${R.ic('book-open', 'p')} Ajuda: Guia do Google Drive e da Entrada com Google</h3><ol class="guia-g">${R.GUIA_GOOGLE.map(([t, d]) => `<li><b>${R.esc(t.replace(/^\d+\.\s*/, ''))}</b><br><span class="mudo">${R.esc(d)}</span></li>`).join('')}</ol>`;
    el.appendChild(c); R.iconizar && R.iconizar(c);
    // a separação em separadores (2.4) coloca este cartão em «Ajuda»
    c.dataset.syg = 'ajuda'; const k = (R.estado.syncTab || 'estado'); c.style.display = k === 'ajuda' ? '' : 'none';
  });
})();

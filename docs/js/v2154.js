/* SGRH-Marávia 2.15.2 – Fase 4 do plano: permissões, privacidade e entrada.
   4.1 Acessos temporários (com prazo) e acesso «Importar e Exportar»; matriz das permissões.
   4.2 Livro de registo: cada um vê os documentos que emitiu (os Administradores vêem todos).
   4.4 Sugestões: o Administrador máximo vê todas; os outros só as suas.
   4.5 PIN de desbloqueio deste aparelho; entrar com Google na versão Web (opção do Administrador máximo).
   4.6 Portal do Funcionário (configuração e ligação no ecrã de entrada).
   O servidor (programa e motor da Web) aplica as mesmas regras: a interface só as torna visíveis. */
'use strict';
(function () {
  if (!window.R) return;
  const WEB = () => !!window.SGRH_WEB;

  /* ---------------- 4.1 acessos com prazo ---------------- */
  R.acessoValido = a => { const fim = ((R.eu || {}).acessosAte || {})[a]; return !fim || R.hoje() <= String(fim).slice(0, 10); };
  R.temAcesso = a => !!R.eu && (R.ehMaximo() || ((R.eu.acessos || []).includes(a) && R.acessoValido(a)));
  const podeAnt = R.pode;
  R.pode = function (accao) {
    if (accao === 'importar') { const p = R.eu && R.eu.perfil; return p === 'Administrador' || p === 'Técnico Sénior' || R.temAcesso('importar'); }
    if (accao === 'sugestoesTodas') return R.ehMaximo();
    return podeAnt.call(this, accao);
  };
  (R.MENU || []).forEach(([, l]) => l.forEach(i => { if (i[0] === '#/importar') i[3] = 'importar'; }));
  R.envolverRota && R.envolverRota('/importar', el => {
    if (R.pode('importar')) return;
    el.innerHTML = '<div class="caixa-info aviso">A importação e a exportação de dados exigem o acesso «Importar e Exportar», concedido pelo Administrador máximo em Utilizadores.</div>';
  });

  R.MATRIZ_PERMISSOES = [
    ['Ver funcionários, unidades, relatórios', 1, 1, 1, 1, 1],
    ['Registar e alterar dados de pessoal', 1, 1, 1, 1, 0],
    ['Emitir documentos e imprimir listas', 1, 1, 1, 1, 0],
    ['Importar e Exportar (Excel)', 1, 1, 1, 'acesso', 0],
    ['Previdência Social / Saúde confidencial', 1, 'acesso', 'acesso', 'acesso', 0],
    ['Remunerações (recibos, Gestão Financeira)', 1, 'acesso', 'acesso', 'acesso', 0],
    ['Auditoria', 'tudo', 'tudo', 'tudo', 'as suas', 0],
    ['Reciclagem (ver e repor)', 'tudo', 'tudo', 'o que eliminou', 'o que eliminou', 0],
    ['Livro de documentos emitidos', 'todos', 'todos', 'os que emitiu', 'os que emitiu', 'os que emitiu'],
    ['Sugestões', 'todas', 'as suas', 'as suas', 'as suas', 'as suas'],
    ['Sincronização, Configuração, Pedidos de Acesso', 1, 1, 0, 0, 0],
    ['Contas de utilizador e acessos reservados', 1, 0, 0, 0, 0],
    ['Entrada com Google e Portal do Funcionário', 1, 0, 0, 0, 0]
  ];
  R.envolverRota && R.envolverRota('/utilizadores', el => {
    if (el.querySelector('#mtz-perm')) return;
    const marca = v => v === 1 ? `<span class="etiqueta verde">${R.ic('check', 'p')}</span>` : v === 0 ? '<span class="mudo">—</span>' : v === 'acesso' ? '<span class="etiqueta azul">com acesso</span>' : `<span class="etiqueta">${R.esc(v)}</span>`;
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'mtz-perm';
    c.innerHTML = `<h3>${R.ic('shield-check', 'p')} Matriz das Permissões</h3><p class="mudo" style="margin-top:0">«Com acesso» = só quando o Administrador máximo concede o acesso reservado na conta, com ou sem prazo. Um acesso com prazo deixa de valer no dia seguinte ao último dia, mesmo com a sessão aberta.</p>
      <div class="tabela-env"><table class="simples"><thead><tr><th>Acção</th><th>Administrador máximo</th><th>Administrador</th><th>Técnico Sénior</th><th>Técnico de RH</th><th>Consulta</th></tr></thead><tbody>${R.MATRIZ_PERMISSOES.map(l => `<tr><td>${R.esc(l[0])}</td>${l.slice(1).map(v => `<td>${marca(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const ref = el.querySelector('.cartao'); ref && ref.nextSibling ? el.insertBefore(c, ref.nextSibling) : el.appendChild(c);
    R.iconizar && R.iconizar(c);
  });

  /* ---------------- 4.2 / 4.4 propriedade ---------------- */
  R.documentoMeu = d => (d.emitidoPor || d.criadoPor) === ((R.eu || {}).utilizador);
  R.documentosVisiveis = () => (R.eu && R.eu.perfil === 'Administrador') ? (R.dados.documentos || []) : (R.dados.documentos || []).filter(R.documentoMeu);
  // o livro de registo lê R.dados.documentos: enquanto o livro está aberto, mostra-se só o que a pessoa pode ver
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-reg]'); if (!a || !R.eu || R.eu.perfil === 'Administrador') return;
    const todos = R.dados.documentos; R.dados.documentos = R.documentosVisiveis();
    setTimeout(() => { const repor = () => { if (!document.querySelector('#t-livro')) { R.dados.documentos = todos; return; } setTimeout(repor, 400); }; repor(); }, 300);
  }, true);

  /* ---------------- 4.5 PIN de desbloqueio ---------------- */
  R.actualizarEstadoPin = async () => { try { const o = await R.api('/api/eu/pin'); R._temPin = !!(o && o.temPin); } catch (e) { R._temPin = false; } return R._temPin; };
  const depoisAnt = R.depoisDeEntrar;
  R.depoisDeEntrar = function () { R.actualizarEstadoPin(); return depoisAnt && depoisAnt.apply(this, arguments); };
  R.definirPin = async function () {
    const r = await R.modal({
      titulo: 'PIN de Desbloqueio', largura: 'estreito',
      corpo: `<p class="mudo" style="margin-top:0">O PIN (4 a 8 algarismos) só desbloqueia a sessão neste ${WEB() ? 'navegador' : 'computador'}, depois de uma pausa. Para entrar continua a ser precisa a palavra-passe. Cinco PIN errados desactivam-no.</p>` + R.form([{ k: 'pin', l: 'Novo PIN (vazio = retirar o PIN)', t: 'password', w: 6 }, { k: 'senha', l: 'A sua palavra-passe (confirmação)', t: 'password', req: true, w: 6 }], {}),
      aoAbrir: m => { const i = m.querySelector('[data-k=pin]'); if (i) { i.setAttribute('inputmode', 'numeric'); i.setAttribute('maxlength', '8'); i.setAttribute('autocomplete', 'off'); } },
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; const d = R.lerForm(m); if (d.pin && !/^[0-9]{4,8}$/.test(d.pin)) { R.aviso('O PIN tem de ter de 4 a 8 algarismos.', 'erro'); return false; } try { const o = await R.api('/api/eu/pin', { method: 'POST', corpo: { senha: d.senha, pin: d.pin || '' } }); R._temPin = !!o.temPin; R.aviso(o.temPin ? 'PIN definido.' : 'PIN retirado.', 'ok'); return true; } catch (e) { R.aviso(e.message, 'erro'); return false; } } }]
    });
    return r;
  };

  /* ---------------- 4.5 Google na versão Web ---------------- */
  let gsiP = null;
  R.carregarGoogle = () => gsiP || (gsiP = new Promise((ok, mal) => {
    if (window.google && google.accounts && google.accounts.id) return ok();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => ok(); s.onerror = () => { gsiP = null; mal(new Error('Não foi possível carregar o serviço do Google (sem Internet ou bloqueado).')); };
    document.head.appendChild(s);
  }));
  R.botaoGoogle = async function (alvo, aoToken) {
    const est = await R.api('/api/google/estado').catch(() => null);
    if (!est || !est.disponivel) return false;
    await R.carregarGoogle();
    google.accounts.id.initialize({ client_id: est.cliente, callback: r => aoToken(r.credential), ux_mode: 'popup', auto_select: false, use_fedcm_for_prompt: true });
    google.accounts.id.renderButton(alvo, { theme: 'outline', size: 'large', text: 'signin', shape: 'rectangular', logo_alignment: 'left', locale: 'pt-PT', width: Math.max(130, Math.min(320, alvo.clientWidth || 160)) }); // 2.18.0: «Iniciar sessão» (curto) – cabe lado a lado com o Portal no telemóvel
    return true;
  };
  /* 2.17.0 – por baixo de «Entrar», lado a lado: [Google] [Portal do Funcionário]. O botão Google aparece
     sempre que a Google estiver configurada (já não só no aparelho onde a conta foi ligada): na primeira vez
     neste aparelho pede-se a palavra-passe uma só vez, e o script só aceita a conta Google cujo e-mail
     verificado é o e-mail do perfil no SGRH. O e-mail ligado aparece encoberto (a•••@gmail.com). */
  R.encobrirEmail = e => { const m = String(e || '').match(/^(.)(.*)(@.+)$/); return m ? m[1] + '•••' + m[3] : ''; };
  const caixaAlt = f => {
    let c = f.querySelector('.ent-alt');
    if (!c) { c = document.createElement('div'); c.className = 'ent-alt um'; const btn = f.querySelector('button.prim'); (btn && btn.nextSibling) ? f.insertBefore(c, btn.nextSibling) : f.appendChild(c); }
    const n = c.querySelectorAll(':scope > .ent-alt-item').length; c.classList.toggle('um', n < 2);
    return c;
  };
  const entrarComGoogle = async (token, est) => {
    try { await R.api('/api/google/entrar', { method: 'POST', corpo: { token } }); location.reload(); return; }
    catch (e) { if (est && est.ligado) { R.aviso(e.message, 'erro'); return; } }
    // primeira vez neste aparelho: a palavra-passe uma só vez, depois a ligação fica feita
    const u0 = (document.getElementById('e-u') || {}).value || '';
    const r = await R.modal({ titulo: 'Entrar com a Google neste aparelho', largura: 'estreito',
      corpo: `<p class="mudo" style="margin-top:0">É a primeira vez que entra com a Google neste aparelho. Escreva uma vez o seu utilizador e a palavra-passe: a partir daí basta a Google. Só funciona se o e-mail desta conta Google for o e-mail do seu perfil no SGRH.</p>` + R.form([{ k: 'u', l: 'Utilizador', req: true, w: 6 }, { k: 's', l: 'Palavra-passe', t: 'password', req: true, w: 6 }], { u: u0 }),
      aoAbrir: m => { const i = m.querySelector('[data-k=u]'); if (i) i.setAttribute('autocomplete', 'username'); const p = m.querySelector('[data-k=s]'); if (p) { p.setAttribute('autocomplete', 'current-password'); (u0 ? p : i).focus(); } },
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Entrar e Ligar', cls: 'prim', acc: m => R.validarForm(m) ? R.lerForm(m) : false }] });
    if (!r) return;
    try { await R.api('/api/entrar', { method: 'POST', corpo: { utilizador: r.u, senha: r.s } }); }
    catch (e) { R.aviso(e.message, 'erro'); return; }
    try { const o = await R.api('/api/google/ligar', { method: 'POST', corpo: { token, senha: r.s } }); R.aviso('Conta Google ligada (' + R.encobrirEmail(o.email) + '). Da próxima vez basta «Google».', 'ok'); }
    catch (e) { R.aviso('Entrou, mas a Google não ficou ligada: ' + e.message, 'aviso'); }
    setTimeout(() => location.reload(), 900);
  };
  const ligarGoogleEntrada = async () => {
    if (!WEB()) return;
    const f = document.getElementById('f-entrar'); if (!f || f.querySelector('#ent-google')) return;
    const est = await R.api('/api/google/estado').catch(() => null);
    if (!est || !est.disponivel || f.querySelector('#ent-google')) return;
    const c = caixaAlt(f);
    const d = document.createElement('div'); d.id = 'ent-google'; d.className = 'ent-alt-item ent-g-host';
    c.insertBefore(d, c.firstChild); caixaAlt(f);
    if (est.ligado) { const l = document.createElement('div'); l.className = 'ent-ligada'; l.textContent = 'Google ligada neste aparelho: ' + R.encobrirEmail(est.ligado.email || ''); c.appendChild(l); }
    try { const ok = await R.botaoGoogle(d, token => entrarComGoogle(token, est)); if (!ok) d.remove(); }
    catch (e) { d.innerHTML = `<button type="button" class="ent-alt-btn" disabled title="${R.esc(e.message)}">${R.ic('cloud', 'p')} Google indisponível</button>`; R.iconizar && R.iconizar(d); }
    caixaAlt(f);
  };

  /* ---------------- 4.6 Portal do Funcionário no ecrã de entrada ---------------- */
  const ligarPortalEntrada = async () => {
    const f = document.getElementById('f-entrar'); if (!f || f.querySelector('#ent-portal')) return;
    let o = null;
    if (WEB()) { if (window.SGRH_WEB && window.SGRH_WEB.p) o = { activo: true }; } // 2.16.0 (9.3): Portal na Internet
    else { try { const r = await fetch('/api/portal/estado', { credentials: 'same-origin' }); o = r.ok ? await r.json() : null; } catch (e) { } }
    if (!o || !o.activo || f.querySelector('#ent-portal')) return;
    const c = caixaAlt(f);
    const a = document.createElement('a'); a.id = 'ent-portal'; a.className = 'ent-alt-item ent-alt-btn'; a.href = 'portal.html'; a.setAttribute('data-externo', '');
    a.innerHTML = `${R.ic('id-card', 'p')} Portal`; a.setAttribute('aria-label', 'Portal do Funcionário'); a.title = 'É funcionário? Consulte os seus dados (só leitura)';
    const lig = c.querySelector('.ent-ligada'); lig ? c.insertBefore(a, lig) : c.appendChild(a);
    caixaAlt(f); R.iconizar && R.iconizar(a);
  };
  let agEnt = null;
  new MutationObserver(() => { const e = document.getElementById('ecra-entrada'); if (!e || e.classList.contains('oculto')) return; clearTimeout(agEnt); agEnt = setTimeout(() => { ligarGoogleEntrada(); ligarPortalEntrada(); }, 200); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------------- O Meu Perfil: PIN e Google (Web) ---------------- */
  const perfilAnt = R.meuPerfil;
  R.meuPerfil = function () {
    const r = perfilAnt.apply(this, arguments);
    setTimeout(async () => {
      const m = document.querySelector('#modais .fundo-modal:last-child'); if (!m || m.querySelector('#pf-v2154')) return;
      const alvo = m.querySelector('#pf-form'); if (!alvo) return;
      const d = document.createElement('div'); d.id = 'pf-v2154'; d.className = 'campo w6';
      const temPin = await R.actualizarEstadoPin();
      d.innerHTML = `<label>Desbloqueio rápido e entrada</label><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="btn peq" id="pf-pin">${R.ic('key-round', 'p')} ${temPin ? 'Mudar ou Retirar o PIN' : 'Definir PIN de Desbloqueio'}</button><span class="mudo">${temPin ? 'PIN activo neste aparelho.' : 'Sem PIN neste aparelho.'}</span></div><div id="pf-gw" style="margin-top:8px"></div>`;
      alvo.appendChild(d); R.iconizar && R.iconizar(d);
      d.querySelector('#pf-pin').onclick = async () => { await R.definirPin(); const t = await R.actualizarEstadoPin(); d.querySelector('#pf-pin').lastChild.textContent = ' ' + (t ? 'Mudar ou Retirar o PIN' : 'Definir PIN de Desbloqueio'); d.querySelector('.mudo').textContent = t ? 'PIN activo neste aparelho.' : 'Sem PIN neste aparelho.'; };
      if (!WEB()) return;
      const gw = d.querySelector('#pf-gw');
      const est = await R.api('/api/google/estado').catch(() => null);
      if (!est || !est.disponivel) { gw.innerHTML = '<small class="mudo">A entrada com Google não está activa nesta instituição (decisão do Administrador máximo).</small>'; return; }
      if (est.ligado) {
        gw.innerHTML = `<span class="mudo">Entrada com Google ligada neste aparelho: <b>${R.esc(est.ligado.email || '')}</b></span> <button type="button" class="btn peq" id="pf-g-off">Retirar</button>`;
        gw.querySelector('#pf-g-off').onclick = async () => { try { await R.api('/api/google/desligar', { method: 'POST', corpo: {} }); R.aviso('Entrada com Google retirada.', 'ok'); gw.innerHTML = '<small class="mudo">Retirada.</small>'; } catch (e) { R.aviso(e.message, 'erro'); } };
        return;
      }
      gw.innerHTML = '<small class="mudo">Ligue a sua conta Google para entrar neste aparelho sem escrever a palavra-passe:</small><div id="pf-g-btn" style="margin-top:6px"></div>';
      try {
        await R.botaoGoogle(gw.querySelector('#pf-g-btn'), async token => {
          const senha = await R.pedirPalavraPasse('Ligar a conta Google', 'Confirme a sua palavra-passe. Ela fica guardada cifrada com uma chave que só existe neste aparelho; a nuvem só entrega o bloco cifrado a quem entrar com esta conta Google.');
          if (senha == null) return;
          try { const o = await R.api('/api/google/ligar', { method: 'POST', corpo: { token, senha } }); R.aviso('Conta Google ligada' + (o.email ? ' (' + o.email + ')' : '') + '. No próximo acesso, use «Continuar com o Google».', 'ok'); gw.innerHTML = '<small class="mudo">Ligada.</small>'; }
          catch (e) { R.aviso(e.message, 'erro'); }
        });
      } catch (e) { gw.innerHTML = `<small class="mudo">${R.esc(e.message)}</small>`; }
    }, 150);
    return r;
  };

  /* 2.16.0 (8.3): um cartão acrescentado depois dos separadores da Configuração fica num separador
     próprio (antes aparecia repetido em todos: Instituição, Documentos, Tarefas…) */
  R.enderecoPortalSugerido = () => { const h = location.hostname; return /^(127\.|localhost$)/.test(h) ? '(endereço da rede deste computador):' + (location.port || '') + '/portal.html' : location.origin + '/portal.html'; };
  R.cfSeparadorProprio = function (el, cartao, chave, icone, rotulo) {
    const bar = el.querySelector('#cf-tabs'); if (!bar) return;
    cartao.dataset.cfGrupo = chave;
    if (!bar.querySelector(`[data-cft="${chave}"]`)) { bar.insertAdjacentHTML('beforeend', `<a data-cft="${chave}">${R.ic(icone, 'p')} ${rotulo}</a>`); R.iconizar && R.iconizar(bar); }
    const aplicar = () => { const k = R.estado.cfTab || 'inst'; el.querySelectorAll('.cartao[data-cf-grupo]').forEach(c => { if (!c.parentElement.closest('.cartao')) c.style.display = c.dataset.cfGrupo === k ? '' : 'none'; }); bar.querySelectorAll('[data-cft]').forEach(a => a.classList.toggle('activo', a.dataset.cft === k)); };
    bar.querySelector(`[data-cft="${chave}"]`).onclick = () => { R.estado.cfTab = chave; aplicar(); };
    if (!bar.dataset.v216) { bar.dataset.v216 = '1'; bar.addEventListener('click', e => { if (e.target.closest('[data-cft]')) setTimeout(aplicar, 0); }); }
    aplicar();
  };
  /* ---------------- Configuração: Google (Web) e Portal – só o Administrador máximo ---------------- */
  /* 2.17.0: «Acesso e Portal» saiu da Configuração e passou a ser um separador da Sincronização */
  R.cartaoAcessoPortal = (el, alvo) => {
    if (!R.pode('maximo') || el.querySelector('#cf-gp')) return;
    const g = (R.cfg && R.cfg.google) || {}, p = (R.cfg && R.cfg.portal) || {};
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'cf-gp';
    c.innerHTML = `<h3>${R.ic('shield-check', 'p')} Entrada com Google e Portal do Funcionário</h3>
      <p class="mudo" style="margin-top:0">Só o Administrador máximo muda estas opções. Ficam desligadas até as ligar.</p>
      <div class="form">
        <div class="campo w6"><label style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" id="gp-g" ${g.activo ? 'checked' : ''} style="width:auto;min-width:0"> Permitir «Continuar com o Google» na versão Web</label></div>
        <div class="campo w6"><label>ID de cliente Google (OAuth, aplicação Web)</label><input id="gp-gid" value="${R.esc(g.clienteId || '')}" placeholder="000000000000-xxxxxxxx.apps.googleusercontent.com" maxlength="120"><small class="mudo">Na consola Google Cloud, acrescente o endereço do site em «Origens JavaScript autorizadas». Depois de gravar, prepare e publique de novo a Pasta do Site (Sincronização › Versão Web) e actualize o script da nuvem. Só entra quem já tem conta activa e ligou o Google no seu próprio perfil, num aparelho concreto.</small></div>
        <div class="campo w6"><label style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" id="gp-p" ${p.activo ? 'checked' : ''} style="width:auto;min-width:0"> Activar o Portal do Funcionário (consulta só de leitura, com o BI e a data de nascimento)</label></div>
        <div class="campo w3"><label>BI caducado</label><select id="gp-regra">${[['aviso', 'Entra e vê o aviso para renovar (recomendado)'], ['sempre', 'Entra sem aviso'], ['dias', 'Recusa depois dos dias indicados']].map(([v, l]) => `<option value="${v}" ${(p.regraBI || 'aviso') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="campo w3"><label>Dias de tolerância (se «Recusa», até 365)</label><input id="gp-tol" type="number" min="0" max="365" value="${+p.toleranciaDias || 0}"></div>
        <div class="campo w6"><label style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" id="gp-pweb" ${p.web ? 'checked' : ''} style="width:auto;min-width:0"> Portal também na Internet (site), com um código enviado para o e-mail do funcionário</label><small class="mudo">Exige o e-mail na ficha do funcionário e o script 2.16.0. Os dados do Portal vão cifrados para a nuvem, um pacote por funcionário.</small></div>
        <div class="campo w3"><label>Endereço do Portal (para os funcionários)</label><input id="gp-portal-end" value="${R.esc(p.endereco || R.enderecoPortalSugerido())}" placeholder="https://192.168.1.10:8443/portal.html"><small class="mudo">127.0.0.1 só funciona neste computador. Para os telemóveis use o endereço da rede (Sincronização › acesso pela rede) ou o do site.</small></div>
      </div>
      <div class="accoes" style="margin-top:10px"><button class="btn prim" id="gp-grv">${R.ic('save', 'p')} Gravar</button><a class="btn" href="portal.html" data-externo target="_blank" rel="noopener">${R.ic('external-link', 'p')} Abrir o Portal</a><button class="btn" id="gp-copiar" type="button">${R.ic('copy', 'p')} Copiar o Endereço</button></div><p class="mudo" id="gp-estado" style="margin:8px 0 0">${(R.cfg.portal || {}).gravadoEm ? 'Gravado em ' + R.fdh(R.cfg.portal.gravadoEm) : ''}</p>`;
    (alvo || el).appendChild(c); R.iconizar && R.iconizar(c);
    if (WEB()) { c.querySelectorAll('input,button').forEach(x => { if (x.id !== 'gp-portal-end') x.disabled = true; }); c.querySelector('p.mudo').insertAdjacentHTML('afterend', '<div class="caixa-info aviso">Na versão Web estas opções só se vêem. Mude-as no programa do computador (Administrador máximo) e publique de novo a Pasta do Site.</div>'); }
    c.querySelector('#gp-copiar').onclick = () => { const v = c.querySelector('#gp-portal-end').value; try { navigator.clipboard.writeText(v); R.aviso('Endereço copiado: ' + v, 'ok'); } catch (e) { R.aviso(v, 'info'); } };
    c.querySelector('#gp-grv').onclick = async () => {
      const id = c.querySelector('#gp-gid').value.trim(), gAct = c.querySelector('#gp-g').checked;
      if (gAct && !/^[0-9]{6,20}-[a-z0-9]{10,64}\.apps\.googleusercontent\.com$/.test(id)) return R.aviso('O ID de cliente Google não tem o formato esperado (….apps.googleusercontent.com).', 'erro');
      const tol = Math.max(0, Math.min(365, Math.round(+c.querySelector('#gp-tol').value || 0)));
      try { await R.gravarConfig(Object.assign({}, R.cfg, { _blocos: ['google', 'portal'], google: { activo: gAct, clienteId: id }, portal: { activo: c.querySelector('#gp-p').checked, toleranciaDias: tol, regraBI: c.querySelector('#gp-regra').value, endereco: c.querySelector('#gp-portal-end').value.trim(), web: c.querySelector('#gp-pweb').checked } })); R.aviso('Opções gravadas: Google ' + (R.cfg.google && R.cfg.google.activo ? 'ligado' : 'desligado') + ', Portal ' + (R.cfg.portal && R.cfg.portal.activo ? 'ligado' : 'desligado') + '.', 'ok'); const e = c.querySelector('#gp-estado'); if (e) e.textContent = 'Gravado agora por ' + (R.eu.nome || R.eu.utilizador); }
      catch (e) { R.erro ? R.erro(e) : R.aviso(e.message, 'erro'); }
    };
  };
})();

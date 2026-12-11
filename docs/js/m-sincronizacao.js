/* SGRH-Marávia 2.2 – Sincronização entre computadores (dados, fotografias, anexos, Biblioteca, mapas,
   documentos gerados). Funciona sem Internet; quando há ligação envia e recebe as alterações (a cada
   15 minutos e, no mínimo, uma vez por dia). Tudo vai cifrado com AES-256 – o serviço remoto só vê
   ficheiros com nomes aleatórios. Autor: Alberto Adélia Manhice */
'use strict';

R.estadoSync = null;
R.lerEstadoSync = async function () {
  try { R.estadoSync = await R.api('/api/sync/estado'); } catch (e) { if (!e.cancelado) R.estadoSync = null; }
  return R.estadoSync;
};

/* Indicador no topo: estado e alterações recebidas de outros computadores */
R.iniciarIndicadorSync = function () {
  if (R._indSync) return;
  const actualizar = async () => {
    if (!R.eu || R._bloqueado) return;
    const e = await R.lerEstadoSync(); const ind = R.$('#sync-ind'); if (!ind) return;
    if (!e || !e.configurada) { ind.classList.add('oculto'); return; }
    ind.classList.remove('oculto', 'erro', 'activa', 'pend');
    const and = e.andamento || {};
    let txt, cls = '';
    if (e.pedido && !and.activa) setTimeout(() => R.perguntarSincronizar(), 300);
    if (and.activa) { txt = 'A sincronizar…'; cls = 'activa'; }
    else if (e.ultimoErro && (!e.ultimaSync || e.ultimaTentativa > e.ultimaSync)) { txt = 'Sem ligação'; cls = 'erro'; }
    else if (e.semInternet) { txt = 'Sem Internet – a guardar neste aparelho'; cls = 'pend'; }
    else if (e.pendentes) { txt = (e.modo === 'sempre' ? 'A enviar ' : '') + e.pendentes + ' por enviar'; cls = 'pend'; }
    else txt = e.modo === 'sempre' ? (e.ultimaSync ? 'Sincronizado' : 'Por sincronizar') : (e.ultimaSync ? 'Sincronizado ' + R.haQuanto(e.ultimaSync) : 'Por sincronizar'); // 2.14 – B6
    if (cls) ind.classList.add(cls);
    ind.innerHTML = `${R.ic(cls === 'erro' ? 'triangle-alert' : 'refresh-ccw-dot')}<span>${R.esc(txt)}</span>`;
    ind.title = 'Sincronização – ' + (e.ultimaSync ? 'última: ' + R.fdh(e.ultimaSync) : 'ainda não sincronizado') + (e.ultimoErro ? '\nÚltimo erro: ' + e.ultimoErro : '') + (e.conflitos ? '\n' + e.conflitos + ' conflito(s) para rever' : '');
    const u = and.ultimo;
    if (u && u.fim && u.fim !== R._ultimoFimSync) {
      const primeira = R._ultimoFimSync === undefined; R._ultimoFimSync = u.fim;
      if (!primeira && u.recebidos > 0) {
        await R.carregarTudo(); R.actualizarAlertas && R.actualizarAlertas(); R.actualizarMensagens && R.actualizarMensagens();
        try { const st = await R.api('/api/estado'); if (st.eu) { R.eu = st.eu; R.desenharUtilizador(); R.aplicarTemaDoUtilizador && R.aplicarTemaDoUtilizador(); } } catch (e) { } // 2.14 – B7: o tema vindo de outro aparelho aplica-se logo
        const ae = document.activeElement; // 2.14 – não refazer a página com alguém a escrever
        if (!R.$('#modais').children.length && !R.$('.editor-ficha, form.editando, .doc-editavel:focus') && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && R.$('#conteudo') && R.$('#conteudo').contains(ae))) R.encaminhar();
        if (e.modo !== 'sempre') { R.aviso(`Recebidas ${u.recebidos} alteração(ões) de outro computador.`, 'ok'); R.notificar && R.notificar('sync', 'Alterações recebidas', u.recebidos + ' alteração(ões) de outro computador.', '#/sincronizacao'); } // 2.14: no modo «sempre» actualiza sem avisar a cada passo
      }
    }
    clearTimeout(R._indSync); R._indSync = setTimeout(actualizar, and.activa ? 2000 : (document.hidden ? 30000 : 5000)); // 2.14 – estado local a cada 5 s
  };
  R._indSync = setTimeout(actualizar, 1500);
  R.$('#sync-ind').onclick = () => {
    const e = R.estadoSync || {};
    if (!e.pendentes || (e.andamento || {}).activa) return R.irPara('#/sincronizacao');
    // 2.7 – explicar o que está por enviar
    const NOMES = { funcionarios: 'Funcionários', unidades: 'Escolas e Sectores', movimentos: 'Movimentos', mensagens: 'Mensagens', utilizadores: 'Utilizadores', documentos: 'Documentos emitidos', anexos: 'Anexos', avaliacoes: 'Avaliações', formacoes: 'Formações', relatorios: 'Relatórios', configuracao: 'Configuração' };
    const li = (e.pendentesLista || []).map(x => { const [t, n] = x.split(': '); return `<li>${t === 'dados' ? R.ic('database', 'p') + ' ' + R.esc(NOMES[n] || n) : R.ic('file', 'p') + ' ' + R.esc(n.replace(/^[^/]+\//, ''))}</li>`; }).join('');
    R.modal({ titulo: e.pendentes + ' alteração(ões) por enviar', largura: 'estreito', fecharFora: true, corpo: `<p style="margin-top:0">Estas alterações foram feitas neste computador e ainda não seguiram para a nuvem da instituição. Vão sozinhas dentro de 2 minutos (com Internet), ou já agora:</p><ul class="lista-pend">${li}</ul>`,
      botoes: [{ l: 'Fechar', v: null }, { l: 'Ver Sincronização', v: 'ver' }, { l: 'Enviar Agora', cls: 'prim', v: 'agora' }] }).then(r => { if (r === 'ver') R.irPara('#/sincronizacao'); if (r === 'agora') R.api('/api/sync/agora', { method: 'POST' }).then(() => R.aviso('A enviar…', 'ok')).catch(R.erro); });
  };
};
R.haQuanto = function (iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return 'agora'; if (s < 3600) return 'há ' + Math.round(s / 60) + ' min'; if (s < 86400) return 'há ' + Math.round(s / 3600) + ' h';
  return 'há ' + Math.round(s / 86400) + ' dia(s)';
};

R.rota('/sincronizacao', async function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">Sem permissão.</div>'; return; }
  const adm = R.pode('admin'), max = R.pode('maximo');
  const integ = Object.assign({}, R.cfg.integracao || {});
  el.innerHTML = R.cabPagina('Sincronização', 'Mantém iguais os dados de todos os computadores da Repartição: funcionários e restantes registos, fotografias, anexos, Biblioteca, mapas e documentos gerados. Trabalhe sem Internet; quando houver ligação, as alterações são enviadas e recebidas automaticamente.', '<button class="btn prim" id="sy-agora">' + R.ic('refresh-ccw-dot', 'p') + ' Sincronizar Agora</button>') +
    // 2.14.1 (pedido 47): separadores Estado, Ligação, Actualizações e Ajuda
    `<div class="pill-sel sy-seps" style="margin-bottom:12px"><button class="btn peq prim" data-sy="estado">Estado</button><button class="btn peq" data-sy="ligacao">Ligação</button><button class="btn peq" data-sy="actualizacoes">Actualizações</button><button class="btn peq" data-sy="ajuda">Ajuda</button></div>
     <div id="sy-tab-estado">
      <div class="cartao"><h3>${R.ic('cloud', 'p')} Estado</h3><div id="sy-est"><div class="vazio">A ler…</div></div></div>
      <div class="cartao"><h3>${R.ic('package-check', 'p')} Coerência do Pacote</h3><p class="mudo" style="margin-top:0">2.14.5 (S-07): o programa, o script da nuvem e a Web publicada têm de ser TODOS da mesma versão. Aqui se vê se estão; se não estiverem, o programa diz o passo a dar.</p><div id="sy-pacote"><div class="vazio">A ler…</div></div></div>
      <div class="cartao"><h3>${R.ic('monitor-smartphone', 'p')} Aparelhos Ligados</h3><div id="sy-disp"><div class="vazio">A ler…</div></div></div>
      <div class="cartao"><h3>${R.ic('triangle-alert', 'p')} Conflitos para Rever</h3><div id="sy-conf"><div class="vazio">A ler…</div></div></div>
      ${(adm && !window.SGRH_WEB) ? `<div class="cartao"><h3>${R.ic('refresh-ccw-dot', 'p')} Funcionamento</h3><div id="sy-func">${R.form([
        { k: 'modoSync', l: 'Como o programa sincroniza', t: 'select', op: [['sempre', 'Sempre ligado (recomendado): cada gravação sobe em cerca de 1 segundo e a consulta leve corre a cada 10 segundos com a página aberta'], ['perguntar', 'Só quando eu mandar: sincroniza com o botão «Sincronizar Agora»']], w: 6 }
      ], Object.assign({ modoSync: 'sempre' }, integ.modoSync === 'automatico' ? { modoSync: 'sempre' } : {}, integ))}</div><button class="btn" id="sy-func-grv" style="margin-top:8px">${R.ic('check', 'p')} Gravar</button>${integ.embutida ? '<p class="mudo">Este programa traz a ligação embutida (pacote de instalação).</p>' : ''}</div>` : ''}
     </div>
     <div id="sy-tab-ligacao" class="oculto">
      ${(max && !window.SGRH_WEB) ? `<div class="cartao"><h3>${R.ic('settings', 'p')} Ligação</h3><p class="mudo" style="margin-top:0">Peça os dados ao Administrador que instalou o serviço (as instruções estão no ficheiro LEIA-ME). Os campos ficam ocultos – use o ícone do olho para os ver.</p>
      <div id="sy-form">${R.form([
        { k: 'implId', l: 'ID de implementação', t: 'password', w: 6, ajuda: 'Código longo fornecido na implementação do script (pode também colar o endereço completo).' },
        { k: 'pastaId', l: 'ID da pasta', t: 'password', w: 3 },
        { k: 'token', l: integ.temToken ? 'Segredo partilhado (definido – deixe vazio para manter)' : 'Segredo partilhado (mín. 8 caracteres)', t: 'password', w: 3 },
        { k: 'emailNotificacao', l: 'Correio para avisos de sugestões (opcional)', t: 'email', w: 3 },
        { k: 'activo', l: 'Ligação activa', t: 'check', w: 3 },
        { k: 'sincronizar', l: 'Sincronizar automaticamente (15 em 15 minutos)', t: 'check', w: 3 },
        { k: 'copiaAutomatica', l: 'Enviar também a cópia de segurança diária cifrada', t: 'check', w: 3 }
      ], Object.assign({ implId: integ.implId || integ.url || '' }, integ, { token: '' }))}</div>
      <div class="accoes" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn prim" id="sy-grv">${R.ic('check', 'p')} Gravar e Testar</button><button class="btn" id="sy-env">Enviar Sugestões Pendentes</button><button class="btn" id="sy-copia">Cópia de Segurança Remota</button><button class="btn" id="sy-cod">Código do Script</button>${R.pode('maximo') ? `<button class="btn" id="sy-emerg">${R.ic('key-square', 'p')} Chave de Emergência</button><button class="btn" id="sy-emerg-usar">Usar uma Chave de Emergência</button>` : ''}</div>
      <div id="sy-res" style="margin-top:10px"></div></div>
      <div class="cartao"><h3>${R.ic('key-round', 'p')} Chave de Recuperação</h3><p class="mudo" style="margin-top:0">A chave cifra as cópias e a sincronização. Exporte-a deste computador e importe-a nos outros (ou use «Recuperar dados de outro computador» na primeira abertura de um computador novo). Guarde-a também numa pen, num local seguro.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><a class="btn" href="/api/chave-copias">${R.ic('download', 'p')} Exportar a Chave</a><button class="btn" id="sy-chave">${R.ic('upload', 'p')} Importar a Chave de Outro Computador</button></div></div>` : max && window.SGRH_WEB ? `<div class="cartao"><h3>${R.ic('cloud', 'p')} Ligação na Versão Web</h3><p class="mudo" style="margin-top:0">Na versão Web a ligação à nuvem fica dentro do envelope cifrado da sua conta — não há campos a preencher aqui. Se este navegador precisar do endereço de novo, use «Configurar a ligação ao Google» no ecrã de entrada. O código do script da nuvem continua aqui, para actualizar o Google sem abrir o programa do computador.</p><div class="accoes" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="sy-cod">Código do Script</button></div><div id="sy-res" style="margin-top:10px"></div></div>` : '<div class="caixa-info aviso">A ligação à nuvem configura-se no programa do Administrador máximo.</div>'}
     </div>
     <div id="sy-tab-actualizacoes" class="oculto">
      ${(window.SGRH_WEB) ? '' : `<div class="cartao"><h3>${R.ic('download', 'p')} Actualizações do Programa</h3><p class="mudo" style="margin-top:0">2.14.3 (104): tudo sobre versões está aqui – procurar, instalar e o pacote para computadores novos. A troca do segredo continua em Ligação; o pacote de instalação sai da Ligação para não repetir opções.</p><div id="sy-act"><div class="vazio">A ler…</div></div></div>`}
      ${(max && !window.SGRH_WEB) ? `<div class="cartao"><h3>${R.ic('package', 'p')} Pacote de Instalação</h3><p class="mudo" style="margin-top:0">Para que serve: instala o programa num computador novo já com a ligação da Repartição escondida lá dentro; quem instala só escreve o utilizador e a palavra-passe.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn prim" href="/api/pacote-instalacao">${R.ic('package', 'p')} Preparar o Pacote de Instalação (.exe)</a></div><p class="mudo">Só o Administrador máximo o prepara; use a versão nova depois de publicar uma actualização, para os computadores novos virem já actualizados.</p></div>` : ''}
     </div>
     <div id="sy-tab-ajuda" class="oculto">
      <div class="cartao"><h3>${R.ic('git-merge', 'p')} Como Funciona</h3><ul class="lista-simples">
        <li>Cada computador guarda todos os dados localmente – o programa funciona sem Internet.</li>
        <li>No modo «Sempre ligado» (recomendado), cada gravação sobe em cerca de 1 segundo e, com a página aberta, os outros aparelhos recebem as novidades a cada 10 segundos; no modo «Só quando eu mandar», a sincronização corre uma vez por dia e quando pedir.</li>
        <li>As alterações são fundidas registo a registo: se duas pessoas alterarem fichas diferentes, ficam as duas alterações. Se alterarem a mesma ficha, fica a versão mais recente e a outra é guardada em «Conflitos» para revisão.</li>
        <li>Tudo é cifrado (AES-256) com a chave de recuperação antes de sair do computador; o serviço remoto só guarda ficheiros com nomes aleatórios.</li>
        <li>Num computador novo, use o <b>pacote de instalação</b> (Administrador máximo, no separador Actualizações) e entre com o seu utilizador e a sua palavra-passe: o programa recupera a chave e transfere tudo. Cada pessoa tem de ter entrado pelo menos uma vez num computador já ligado.</li>
        <li>A transição dos computadores antigos com a 2.10 (assinatura v1) segue o procedimento do LEIA-ME, ponto 99d: EXIGIR_V2 = false no script, esperar por todos, voltar a true, trocar o segredo e a chave.</li></ul>
      <h3 style="margin-top:14px">${R.ic('list-tree', 'p')} O que está em cada separador (2.14.5, 121)</h3><ul class="lista-simples">
        <li><b>Estado</b>: como está a sincronização (última, por enviar, conflitos), a <b>Coerência do Pacote</b> (versões do programa, do script e da Web), os Aparelhos Ligados e o modo de funcionamento.</li>
        <li><b>Ligação</b>: os dados da nuvem (IDs e segredo), gravar e testar, cópia de segurança remota, Código do Script, Chave de Emergência e a Chave de Recuperação. Nada disto repete-se no Estado.</li>
        <li><b>Actualizações</b>: procurar e instalar versões novas e o pacote de instalação para computadores novos. Não fala de ligação nem de segredo.</li>
        <li><b>Acesso e Portal</b> (2.17.0, só o Administrador máximo): entrada com a Google na versão Web e Portal do Funcionário – saiu da Configuração para ficar junto da ligação à nuvem de que depende.</li>
        <li><b>Ajuda</b>: explicações de funcionamento (esta lista). Não tem botões de acção.</li></ul></div>
     </div>`;

  const desenharEstado = async () => {
    const e = await R.lerEstadoSync(); const c = R.$('#sy-est'); if (!c) return;
    if (!e) { c.innerHTML = '<div class="caixa-info aviso">Não foi possível ler o estado.</div>'; return; }
    const and = e.andamento || {};
    c.innerHTML = `${!e.configurada ? `<div class="caixa-info aviso">A sincronização ainda não está configurada${adm ? ' – preencha a «Ligação» abaixo.' : '. Peça ao Administrador.'}</div>` : ''}
      <div class="estado-sync"><div><small>Última sincronização</small><b>${e.ultimaSync ? R.fdh(e.ultimaSync) : '<span title="Este aparelho ainda não concluiu nenhuma sincronização">nunca concluída</span>'}</b></div><div><small>Por enviar</small><b>${e.pendentes || 0}</b></div><div><small>Conflitos</small><b>${e.conflitos || 0}</b></div><div><small>Automática</small><b>${e.automatica ? 'Sim' : 'Não'}</b></div><div><small>Revisão remota</small><b>${e.revisao || e.revisaoVista || '–'}</b></div><div><small>Este computador</small><b style="font-size:12px">${R.esc(e.dispositivo || '–')}</b></div></div>
      ${!e.ultimaSync && e.ultimoErro && !and.activa ? `<div class="caixa-info aviso">${R.ic('info', 'p')} Os valores a zero não querem dizer que não há dados: este aparelho <b>ainda não concluiu nenhuma sincronização</b> (a causa está abaixo). Com a 2.21.0, um ficheiro em falta ou danificado na nuvem já não impede a conclusão.</div>` : ''}
      ${(e.porReceber || []).length ? `<div class="caixa-info aviso"><b>Sincronização concluída, mas ${e.porReceber.length} elemento(s) ficaram por receber</b> porque estão em falta ou danificados na nuvem: ${e.porReceber.slice(0, 8).map(R.esc).join(', ')}${e.porReceber.length > 8 ? '…' : ''}. A avaria ficou registada na nuvem e os computadores que têm esses elementos reenviam-nos sozinhos (auto-reparação); este aparelho volta a tentar em cada sincronização.${adm && !window.SGRH_WEB ? ' Se persistir, use «Reparar a Nuvem» com «conferir também os ficheiros» no computador que tem os dados completos.' : ''}</div>` : ''}
      ${and.activa ? `<div class="caixa-info">${R.ic('refresh-ccw-dot', 'p')} A sincronizar: ${R.esc(and.fase || '')}…</div>` : ''}
      ${e.ultimoErro && (!e.ultimaSync || e.ultimaTentativa > e.ultimaSync) ? `<div class="caixa-info perigo">Última tentativa (${R.fdh(e.ultimaTentativa)}): ${R.esc(e.ultimoErro)}</div>` : ''}
      ${and.ultimo && !and.activa ? `<p class="mudo">Última execução: ${and.ultimo.enviados} enviado(s), ${and.ultimo.recebidos} recebido(s), ${and.ultimo.conflitos} conflito(s).</p>` : ''}
      ${adm ? `<div class="accoes" style="justify-content:flex-start;margin-top:10px"><button class="btn" id="sy-diag">${R.ic('activity', 'p')} Diagnóstico da Nuvem</button></div><p class="mudo">O «Diagnóstico da Nuvem» ensaia o script numa pasta de Drive de ensaio (não a de produção): ping, revisão, escrita de um objecto, leitura com conferência do SHA-256 e controlo de versão. A evidência fica guardada em «dados» e na Auditoria.</p>` : ''}`;
    // 2.14.5 (S-07): coerência do pacote – programa × script × Web publicada
    const pc = R.$('#sy-pacote');
    if (pc) {
      const vp = e.versaoPrograma || R.versao, vs = e.versaoScript || '';
      const coerente = e.pacoteCoerente !== false && (!vs || vs === vp || R.scriptCompativel(e.protocoloScript || vs)); // 2.14.9: versões compatíveis
      const semResposta = e.configurada && !vs;
      pc.innerHTML = `<div class="estado-sync"><div><small>${window.SGRH_WEB ? 'Esta versão Web' : 'Este programa'}</small><b>${R.esc(vp)}</b></div><div><small>Script da nuvem</small><b>${vs ? R.esc(vs) : 'sem resposta'}</b></div><div><small>Web publicada</small><b id="sy-web-pub">${window.SGRH_WEB ? R.esc(R.versao) : '<span class="mudo">a confirmar…</span>'}</b></div><div><small>Pacote</small><b>${coerente && !semResposta ? '<span class="etiqueta verde">coerente</span>' : '<span class="etiqueta verm">incoerente</span>'}</b></div></div>
        ${!coerente ? `<div class="caixa-info aviso">O script da nuvem é de outra versão${vs ? ' (' + R.esc(vs) + ')' : ''} – actualize-o com o código desta versão: <b>Ligação › Código do Script › Copiar Código</b> (traz o SEGREDO e o NOTIFICAR já preenchidos), cole no editor do Apps Script depois de o esvaziar (Ctrl+A, apagar, colar uma só vez) e faça Implementar › Nova versão. Depois sincronize.</div>` : ''}
        ${semResposta && coerente ? '<p class="mudo">O script ainda não respondeu com a versão (pedidos desta sessão); sincronize para a conferir.</p>' : ''}`;
      // 2.20.0 (7.2): no programa, a «Web publicada» é a versão REAL do site (antes mostrava a deste programa)
      if (!window.SGRH_WEB && R.pode('admin')) R.api('/api/versao-web/publicada').then(o => {
        const b = R.$('#sy-web-pub'); if (!b) return;
        if (!o || !o.versao) { b.innerHTML = `<span class="mudo" title="${R.esc((o && o.erro) || '')}">não confirmada</span>`; return; }
        b.textContent = o.versao;
        if (o.versao !== vp) pc.insertAdjacentHTML('beforeend', `<div class="caixa-info aviso">A Web publicada ainda é a <b>${R.esc(o.versao)}</b> e este programa é a <b>${R.esc(vp)}</b>. Publique a pasta do site desta versão (Sincronização › Versão Web › Preparar a Pasta do Site) e envie-a para o GitHub Pages; em 1 a 2 minutos o site muda e os navegadores recebem o aviso «Nova versão – Actualizar».</div>`);
      }).catch(() => { const b = R.$('#sy-web-pub'); if (b) b.innerHTML = '<span class="mudo">não confirmada</span>'; });
    }
    if (adm) { const dg = R.$('#sy-diag'); if (dg) dg.onclick = () => R.diagnosticoNuvem(); }
    if (and.activa) setTimeout(() => { if (R.$('#sy-est')) desenharEstado(); }, 2000);
    else if (R._syncEsperar) { R._syncEsperar = false; desenharConflitos(); if (and.ultimo && and.ultimo.recebidos) { await R.carregarTudo(); R.aviso('Dados actualizados com as alterações recebidas.', 'ok'); } }
  };
  const desenharConflitos = async () => {
    const c = R.$('#sy-conf'); if (!c) return;
    if (!adm) { c.innerHTML = '<p class="mudo">Os conflitos são revistos pelo Administrador (Chefe da Repartição de RH).</p>'; return; }
    let l = []; try { l = await R.api('/api/sync/conflitos') || []; } catch (e) { }
    if (!l.length) { c.innerHTML = '<p class="mudo">Nenhum conflito. Quando duas pessoas alterarem o mesmo registo em computadores diferentes, a versão substituída aparece aqui.</p>'; return; }
    const nomeCol = { funcionarios: 'Funcionários', unidades: 'Unidades', movimentos: 'Movimentos', ausencias: 'Ausências', avaliacoes: 'Avaliações', formacoes: 'Formações', utilizadores: 'Utilizadores' };
    c.innerHTML = `<div class="tabela-env" style="max-height:300px"><table class="tab"><thead><tr><th>Data</th><th>Colecção</th><th>Registo</th><th>Ficou</th><th>Substituída</th></tr></thead><tbody>${l.slice(-200).reverse().map(x => { const d = (x.escolhida === 'local' ? x.remota : x.local) || {}; const g = (x.escolhida === 'local' ? x.local : x.remota) || {}; return `<tr><td>${R.fdh(x.data)}</td><td>${R.esc(nomeCol[x.colecao] || x.colecao)}</td><td>${R.esc(d.nome || g.nome || d.titulo || d.tipo || x.registo)}<br><small class="mudo">${R.esc(x.motivo || '')}</small></td><td><small>${R.esc(g.actualizadoPor || '')} ${R.fdh(g.actualizadoEm)}</small></td><td><small>${R.esc(d.actualizadoPor || '')} ${R.fdh(d.actualizadoEm)}</small> ${d.id && x.colecao !== 'utilizadores' ? `<button class="btn peq" data-cf="${R.esc(x.id)}">Repor Esta</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
      ${max ? '<button class="btn peq" id="sy-cf-limpar" style="margin-top:8px">Marcar Todos como Revistos</button>' : ''}`;
    c.querySelectorAll('[data-cf]').forEach(b => b.onclick = async () => {
      const x = l.find(z => z.id === b.dataset.cf); if (!x) return;
      if (!await R.confirmar('Repor a versão substituída deste registo? A versão actual passa a ser a substituída.')) return;
      const d = Object.assign({}, x.escolhida === 'local' ? x.remota : x.local); delete d.actualizadoEm; await R.gravar(x.colecao, d); desenharConflitos();
    });
    const lp = R.$('#sy-cf-limpar'); if (lp) lp.onclick = async () => { if (!await R.confirmar('Limpar a lista de conflitos?')) return; await R.api('/api/sync/conflitos', { method: 'DELETE' }); desenharConflitos(); desenharEstado(); };
  };
  const desenharAparelhos = async () => {
    const c = R.$('#sy-disp'); if (!c) return;
    let d = null; try { d = await R.api('/api/sync/dispositivos'); } catch (e) { }
    const l = d && d.aparelhos ? d.aparelhos : (Array.isArray(d) ? d : []);
    if (!l.length) { c.innerHTML = '<p class="mudo">Ainda nenhum aparelho se registou. Cada computador e cada navegador da versão Web aparece aqui depois da primeira sincronização (com a versão 2.11 ou posterior).</p>'; return; }
    const ic = t => /Telem/.test(t) ? 'smartphone' : /Navegador/.test(t) ? 'globe' : 'monitor';
    const estado = x => { const h = (Date.now() - new Date(x.ultimaSync).getTime()) / 36e5; return h < 1 ? '<span class="etiqueta verde">activo agora</span>' : h < 24 ? '<span class="etiqueta azul">hoje</span>' : h < 24 * 7 ? '<span class="etiqueta">esta semana</span>' : '<span class="etiqueta cinza">sem ligação há mais de uma semana</span>'; };
    // 2.14.1 (pedido 20): que aparelhos já usam o segredo novo
    const sv = d.segVerActual || '';
    const web = x => x.acesso === 'conta' || /Web/.test(x.tipo || '');
    // 2.21.0 (Fase 1): os aparelhos Web não usam o segredo (assinam com a credencial da conta) – não contam para a troca
    const noSegredo = x => web(x) ? ' <span class="etiqueta azul" title="A versão Web assina com a credencial da própria conta; a troca do segredo não a afecta">conta Web</span>' : !sv ? '' : (x.segVer === sv ? ' <span class="etiqueta verde" title="Este aparelho já usa o segredo novo">✓ segredo novo</span>' : ' <span class="etiqueta cinza" title="Este aparelho ainda usa o segredo anterior">segredo anterior</span>');
    // 2.14.3 (99b): o tipo de assinatura de cada aparelho (v1 = 2.10 ou anterior; v2 = 2.11 ou posterior)
    const marcaAss = x => x.assinatura === 'v1' ? ' <span class="etiqueta verm" title="Este aparelho assina com a assinatura antiga (v1); só funciona com EXIGIR_V2 = false no script">assinatura v1</span>' : x.assinatura === 'v2' ? ' <span class="etiqueta verde" title="Este aparelho assina com a assinatura canónica v2">v2</span>' : '';
    const mud = d.segredoMudadoEm ? `<p class="mudo">O segredo foi mudado em <b>${R.fdh(d.segredoMudadoEm)}</b>. Depois de TODOS os aparelhos mostrarem «✓ segredo novo», retire o segredo antigo de «SEGREDOS_ANTERIORES» no código do script (Implementar › Nova versão) — só então fica revogado. Não retire antes: os aparelhos em falta deixariam de sincronizar.</p>` : '';
    const faltam = sv ? l.filter(x => !web(x) && x.segVer !== sv).length : 0;
    const semComputador = !l.some(x => !web(x));
    // 2.14.3 (99b): aviso permanente da transição dos aparelhos antigos (Administrador máximo)
    const antigos = (d.antigos != null ? d.antigos : l.filter(x => x.assinatura === 'v1').length);
    const exigir = d.exigirV2;
    let avisoTransicao = '';
    if (antigos > 0) {
      const quem = l.filter(x => x.assinatura === 'v1').map(x => R.esc(x.nome || x.id)).join(', ');
      const estadoScript = exigir === false ? 'o script está com EXIGIR_V2 = false' : exigir === true ? 'ATENÇÃO: o script está com EXIGIR_V2 = true e este(s) aparelho(s) não consegue(m) sincronizar' : 'confirme que o script está com EXIGIR_V2 = false durante a transição';
      avisoTransicao = `<div class="caixa-info aviso"><b>Há aparelhos antigos (${antigos})</b> com a versão 2.10: ${quem}. Depois de todos actualizarem, volte a exigir a assinatura v2. Estado: ${estadoScript}${exigir === false && d.pedidosLegados ? ' · pedidos v1 hoje: ' + d.pedidosLegados : ''}. ${exigir !== true ? `Quando esta lista já não mostrar ninguém com «assinatura v1», volte a pôr EXIGIR_V2 = true no script e depois troque o segredo (Sincronização › Ligação › Trocar o Segredo).` : ''}</div>`;
    } else if (exigir === false) {
      avisoTransicao = `<div class="caixa-info" style="border-left:4px solid var(--verde,#2e7d32)"><b>Todos os aparelhos já têm a 2.11 ou posterior</b> – já se pode mudar: volte a pôr <b>EXIGIR_V2 = true</b> no código do script e publique (Implementar › Gerir implementações › Editar › Nova versão). Depois troque o segredo e a chave dos dados (procedimento do LEIA-ME, ponto 99d).</div>`;
    }
    c.innerHTML = `<p class="mudo" style="margin-top:0">${l.length} aparelho(s) sincronizam com a nuvem da Repartição. A lista actualiza-se a cada sincronização.</p>
      ${semComputador ? '<div class="caixa-info aviso">Nenhum computador (programa) aparece na lista: os computadores só se registam quando concluem uma sincronização. Se algum mostrar erro na página Sincronização, actualize-o para a 2.21.0 – um ficheiro danificado na nuvem já não impede a conclusão.</div>' : ''}
      ${avisoTransicao}${mud}${sv && faltam ? `<div class="caixa-info aviso">${faltam} aparelho(s) ainda não passaram ao segredo novo; não revogue o antigo.</div>` : ''}
      <div class="aparelhos">${l.map(x => `<div class="aparelho${x.este ? ' este' : ''}">${R.ic(ic(x.tipo || ''), 'g')}<div><b>${R.esc(x.nome || x.id)}</b>${x.este ? ' <span class="etiqueta verde">este aparelho</span>' : ''}${marcaAss(x)}${noSegredo(x)}<br><small class="mudo">${R.esc(x.tipo || '')} · versão ${R.esc(x.versao || '?')}${x.assinatura && !web(x) ? ' · assinatura ' + R.esc(x.assinatura) : ''}</small><br><small>Última sincronização: ${R.fdh(x.ultimaSync)}${x.utilizador ? ' · ' + R.esc(x.utilizador) : ''}</small></div>${estado(x)}</div>`).join('')}</div>`;
  };
  desenharEstado(); desenharConflitos(); desenharAparelhos();
  // 2.14.1 (pedido 47): alternância dos separadores
  el.querySelectorAll('[data-sy]').forEach(b => b.onclick = () => {
    el.querySelectorAll('[data-sy]').forEach(x => x.classList.toggle('prim', x === b));
    ['estado', 'ligacao', 'actualizacoes', 'ajuda'].forEach(t => { const d = R.$('#sy-tab-' + t); if (d) d.classList.toggle('oculto', t !== b.dataset.sy); });
    R._sySep = b.dataset.sy; // 2.16.1: o separador escolhido mantém-se quando a página se redesenha (fim da sincronização)
  });
  if (R._sySep && R._sySep !== 'estado') { const b0 = el.querySelector('[data-sy="' + R._sySep + '"]'); if (b0) b0.click(); }
  R.$('#sy-agora').onclick = async () => { try { await R.api('/api/sync/agora', { method: 'POST' }); R._syncEsperar = true; R.aviso('Sincronização iniciada.'); setTimeout(desenharEstado, 600); } catch (e) { R.erro(e); } };
  R.desenharActualizacoes(R.$('#sy-act'), max);
  if (!adm) return;
  const bfg = R.$('#sy-func-grv'); if (bfg) bfg.onclick = async () => { const g = R.lerForm(R.$('#sy-func')); const cfg = JSON.parse(JSON.stringify(R.cfg)); cfg.integracao = Object.assign({}, cfg.integracao, g); delete cfg.integracao.temToken; delete cfg.integracao.embutida; try { await R.gravarConfig(cfg); R.aviso('Gravado.', 'ok'); desenharEstado(); } catch (e) { R.erro(e); } };
  if (!max) return;
  const res = R.$('#sy-res'), mostra = (h, ok) => res.innerHTML = `<div class="caixa-info ${ok ? '' : 'aviso'}">${h}</div>`;
  const chamar = async (b, url, f) => { b.disabled = true; try { mostra(f(await R.api(url, { method: 'POST' })), true); } catch (e) { mostra('Falhou: ' + R.esc(e.message || e)); } b.disabled = false; };
  const bge = R.$('#sy-emerg'); if (bge) bge.onclick = () => R.gerarChaveEmergencia();
  const bue = R.$('#sy-emerg-usar'); if (bue) bue.onclick = () => R.usarChaveEmergencia();
  /* 2.14.8 (revisão): na Web alguns botões do computador não existem — os handlers só se ligam
     quando o botão está no ecrã (antes, um null em «#sy-grv» partia os handlers seguintes). */
  const bGrv = R.$('#sy-grv'); if (bGrv) bGrv.onclick = async e => {
    const g = R.lerForm(R.$('#sy-form'));
    g.implId = (g.implId || '').trim(); g.pastaId = (g.pastaId || '').trim();
    if (g.token && g.token.length < 8) return R.aviso('O segredo deve ter pelo menos 8 caracteres.', 'erro');
    if (g.activo && (!g.implId || !g.pastaId)) return R.aviso('Indique o ID de implementação e o ID da pasta.', 'erro');
    const cfg = JSON.parse(JSON.stringify(R.cfg)); cfg.integracao = Object.assign({}, cfg.integracao, g); delete cfg.integracao.temToken; delete cfg.integracao.url; delete cfg.integracao.embutida;
    try { await R.gravarConfig(cfg); } catch (er) { return R.erro(er); }
    await chamar(e.target, '/api/integracao/testar', x => 'Configuração gravada. ' + R.esc(x.mensagem || 'Ligação estabelecida.'));
    desenharEstado(); R.iniciarIndicadorSync();
  };
  const bEnv = R.$('#sy-env'); if (bEnv) bEnv.onclick = e => chamar(e.target, '/api/integracao/enviar', x => x.enviadas + ' sugestão(ões) enviada(s).');
  const bCop = R.$('#sy-copia'); if (bCop) bCop.onclick = e => chamar(e.target, '/api/integracao/copia', x => 'Cópia cifrada enviada: ' + R.esc(x.ficheiro));
  // 2.14.5 (S-08): a janela diz como evitar o erro «SEGREDO already declared» e o «Copiar Código»
// leva o SEGREDO e o NOTIFICAR JÁ preenchidos, copiados directamente para a área de transferência
// sem nunca aparecerem no ecrã. O texto mostrado é sempre o de exemplo (mude-este-segredo).
const avisoWebCod = window.SGRH_WEB ? `<div class="caixa-info aviso" style="margin-top:8px"><b>Está na versão Web:</b> este navegador não guarda o segredo da instituição, por isso o código sai com o segredo de exemplo. Para o código com o SEGREDO preenchido, abra o <b>programa do computador</b> › Sincronização › Ligação › Código do Script.</div>` : '';
R.$('#sy-cod').onclick = () => R.modal({ titulo: 'Código do Script de Sincronização', largura: 'mlargo', corpo: `
      <div class="caixa-info aviso" style="margin-top:0"><b>Antes de colar, esvazie o editor.</b> Para evitar o erro «SyntaxError: SEGREDO already declared» (acontece quando o código é colado por cima do antigo): <b>Seleccione tudo (Ctrl+A), apague, confirme que ficou vazio, cole uma só vez</b>.</div>
      ${avisoWebCod}
      <p class="mudo" style="margin-top:0">Ordem: 1) «Copiar Código» abaixo – traz o SEGREDO e o NOTIFICAR já preenchidos com a configuração deste programa; 2) no Apps Script, esvazie o editor (Ctrl+A, apagar); 3) cole uma só vez; 4) Implementar › Gerir implementações › Editar › Nova versão. O segredo nunca aparece no ecrã – vai directo do programa para a área de transferência.</p>
      <pre class="codigo" style="max-height:45vh;overflow:auto">${R.esc(R.codigoAppsScript())}</pre>`,
  botoes: [{ l: window.SGRH_WEB ? 'Copiar Código (sem o segredo)' : 'Copiar Código', cls: 'prim', acc: async () => {
        const seg = (R.cfg.integracao || {}).token || '';
        const not = (R.cfg.emailNotificacao || (R.cfg.integracao || {}).emailNotificacao || R.cfg.notificar || '');
        try { await navigator.clipboard.writeText(R.codigoAppsScriptPreenchido(seg, not)); R.aviso(window.SGRH_WEB ? 'Código copiado (com o segredo de exemplo – veja o aviso em cima).' : 'Código copiado com o SEGREDO e o NOTIFICAR preenchidos. O segredo não foi mostrado no ecrã – cole no editor do Apps Script (Ctrl+A, apagar, colar uma só vez).', 'ok'); }
        catch (e) { R.aviso('O navegador não deixou copiar automaticamente (' + (e.message || e) + '). Abra «Transferir .gs» e siga as instruções do LEIA-ME para preencher o SEGREDO.', 'erro'); }
        return false;
      } },
      { l: 'Transferir .gs', acc: () => { R.baixar('SGRH-Sincronizacao.gs', R.codigoAppsScript(), 'text/plain;charset=utf-8'); return false; } },
      { l: 'Fechar', v: null }] });
  const bChv = R.$('#sy-chave'); if (bChv) bChv.onclick = async () => {
    const texto = await R.pedirChave('Importar a chave de outro computador', 'A chave actual fica guardada como «anterior». Depois da importação, a próxima sincronização envia e recebe tudo de novo.');
    if (!texto) return;
    try { const r = await R.api('/api/sync/chave', { method: 'POST', corpo: { texto } }); R.aviso(r.igual ? 'A chave importada é igual à actual – este computador já a usa.' : 'Chave importada.', 'ok'); desenharEstado(); } catch (er) { R.erro(er); }
  };
});

/* Pede a chave de recuperação: escolher o ficheiro .key (lido no próprio programa, sem envio de
   ficheiro) ou colar as duas linhas do ficheiro, abertas no Bloco de Notas. */
R.camposChave = () => `<div class="form"><div class="campo w6"><label>Ficheiro da chave (.key)</label><input type="file" data-chave-fic accept=".key,.txt"></div>
  <div class="campo w6"><label>… ou cole aqui o conteúdo do ficheiro (abra-o no Bloco de Notas)</label><textarea data-chave-txt rows="3" spellcheck="false" placeholder="SGRH-CHAVE-1&#10;…" style="font-family:Consolas,monospace"></textarea></div></div>`;
R.ligarCamposChave = m => {
  const fi = m.querySelector('[data-chave-fic]'), tx = m.querySelector('[data-chave-txt]');
  fi.onchange = async () => { const f = fi.files[0]; if (!f) return; try { tx.value = (await f.text()).trim(); R.aviso('Chave lida do ficheiro.', 'ok'); } catch (e) { R.aviso('O Windows não deixou ler o ficheiro. Abra-o no Bloco de Notas e cole o conteúdo na caixa.', 'erro'); } };
  // 2.4 – na janela própria, a chave é lida directamente do disco pela janela «Abrir» do Windows
  if (R.nativo && R.nativo.disponivel && R.eu) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn peq'; b.style.marginTop = '6px';
    b.innerHTML = R.ic('folder-open', 'p') + ' Escolher o ficheiro .key no computador…';
    b.onclick = async () => { try { const f = await R.escolherNativo('Escolher a chave (.key)', ['.key', '.txt'], 1); if (f) { tx.value = f.texto().trim(); R.aviso('Chave lida do ficheiro «' + f.nome + '».', 'ok'); } } catch (e) { R.erro(e); } };
    fi.insertAdjacentElement('afterend', b);
  }
};
R.textoChave = m => { const t = (m.querySelector('[data-chave-txt]').value || '').trim(); if (!/^SGRH-CHAVE-1\s*[\r\n]+\s*\S{40,}$/.test(t)) { R.aviso('A chave deve ter duas linhas: «SGRH-CHAVE-1» e um código longo. Confirme o ficheiro.', 'erro'); return null; } return t; };
R.pedirChave = async function (titulo, nota) {
  let texto = null;
  const r = await R.modal({ titulo, largura: 'largo', corpo: `<p class="mudo" style="margin-top:0">${R.esc(nota)}</p>` + R.camposChave(), aoAbrir: R.ligarCamposChave,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Importar', cls: 'prim', acc: m => { texto = R.textoChave(m); return texto ? 'ok' : false; } }] });
  return r === 'ok' ? texto : null;
};

/* Primeira abertura num computador novo: transferir tudo de outro computador */
R.recuperarDeOutroComputador = async function () {
  const r = await R.modal({
    titulo: 'Recuperar dados de outro computador', largura: 'largo',
    corpo: `<p class="mudo" style="margin-top:0">Use quando os dados já existem noutro computador da Repartição com a sincronização activa. Indique os três códigos de ligação e, depois, <b>a sua conta</b> (utilizador e palavra-passe) <b>ou</b> a chave de recuperação.</p>
      <div id="rc-conta">${R.form([{ k: 'utilizador', l: 'O seu utilizador', w: 3 }, { k: 'senha', l: 'A sua palavra-passe', t: 'password', w: 3 }], {})}</div><p class="mudo" style="margin:4px 0">… ou, em alternativa, a chave de recuperação:</p>
      <div id="rc-form">${R.form([{ k: 'implId', l: 'ID de implementação', t: 'password', w: 6, req: true }, { k: 'pastaId', l: 'ID da pasta', t: 'password', w: 3, req: true }, { k: 'segredo', l: 'Segredo partilhado', t: 'password', w: 3, req: true }], {})}
      ${R.camposChave()}</div><div id="rc-res"></div>`, aoAbrir: R.ligarCamposChave,
    botoes: [{ l: 'Cancelar', v: null }, {
      l: 'Recuperar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m)) return false;
        const d = R.lerForm(m.querySelector('#rc-form')); const ct = R.lerForm(m.querySelector('#rc-conta'));
        if (ct.utilizador && ct.senha) {
          m.querySelector('#rc-res').innerHTML = '<div class="caixa-info">A transferir os dados… pode demorar alguns minutos na primeira vez.</div>';
          return await R.api('/api/novo/entrar', { method: 'POST', corpo: { utilizador: ct.utilizador, senha: ct.senha, implId: d.implId, pastaId: d.pastaId, segredo: d.segredo } });
        }
        const k = R.textoChave(m);
        if (!k) return false;
        m.querySelector('#rc-res').innerHTML = '<div class="caixa-info">A transferir os dados… pode demorar alguns minutos na primeira vez.</div>';
        const x = await R.enviarFicheiro('/api/sync/inicial', { implId: d.implId, pastaId: d.pastaId, segredo: d.segredo, chaveTexto: k });
        return x;
      }
    }]
  });
  if (r && r.ok) { R.aviso(`Recuperados ${r.funcionarios} funcionários e ${r.utilizadores} conta(s). Entre com a sua conta habitual.`, 'ok'); R.estadoServidor = await R.api('/api/estado'); R.mostrarEntrada(); }
};

/* 2.14.2 (21): Diagnóstico da Nuvem – ensaio real do script numa pasta de Drive de ensaio,
   passo a passo, com evidência guardada em «dados» e na Auditoria. */
R.diagnosticoNuvem = async function () {
  const r = await R.modal({ titulo: 'Diagnóstico da Nuvem', largura: 'estreito', corpo: `<p class="mudo" style="margin-top:0">Crie (ou use) uma <b>pasta de ensaio</b> no Drive, diferente da pasta de produção, e indique aqui o ID dela (o código longo no fim do endereço da pasta). O ensaio escreve um objecto pequeno chamado «diagnostico-v1» e lê-o de volta; nada toca nos dados.</p>` + R.form([{ k: 'pasta', l: 'ID da pasta de Drive de ensaio', req: true, w: 6 }], {}), botoes: [{ l: 'Cancelar', v: null }, { l: 'Ensaiar', cls: 'prim', acc: m => R.lerForm(m) }] });
  if (!r || r === true) return;
  const res = await R.api('/api/sync/diagnostico', { method: 'POST', corpo: r }).catch(e => { R.erro(e); return null; });
  if (!res) return;
  R.modal({ titulo: 'Diagnóstico da Nuvem – Resultado', largura: 'mlargo', corpo: `<div class="caixa-info ${res.ok ? 'ok' : 'perigo'}">${res.ok ? R.ic('badge-check', 'p') + ' Todos os passos bem.' : R.ic('triangle-alert', 'p') + ' Há passos com falha.'} ${R.esc(res.resumo || '')}</div>
    <table class="tab"><thead><tr><th>Passo</th><th>Resultado</th></tr></thead><tbody>${(res.passos || []).map(p => `<tr><td>${R.esc(p.passo)}</td><td>${p.ok ? '<span class="etiqueta verde">bem</span> ' : '<span class="etiqueta verm">falhou</span> '}${R.esc(p.detalhe || '')}</td></tr>`).join('')}</tbody></table>
    <p class="mudo">Evidência guardada em dados\\${R.esc(res.evidencia || '')} (ficheiro local, nunca publicado) e na Auditoria.</p>`, botoes: [{ l: 'Fechar', v: null }] });
};

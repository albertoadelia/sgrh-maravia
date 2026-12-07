/* SGRH-Marávia 2.5 – Pedir acesso, chave de emergência, computador emprestado e pedidos para o Administrador.
   Autor: Alberto Adélia Manhice. Nada de códigos técnicos no ecrã: só o «código da instituição» (6 algarismos). */
'use strict';

/* ligações por baixo dos formulários de entrada */
R.ligacoesEntrada = async function (form) {
  if (!form || form.querySelector('.entrada-extra')) return;
  let info = {}; try { info = await R.api('/api/acesso/info'); } catch (e) { }
  const d = document.createElement('div'); d.className = 'entrada-extra';
  d.innerHTML = `${form.id === 'f-entrar' ? `<label class="chk-emprestado"><input type="checkbox" id="e-emp"> Este computador não é meu (emprestado ou partilhado)</label>` : ''}
    <div class="entrada-links">${info.ligacao ? `<a href="#" data-x="pedir">${R.ic('user-plus', 'p')} Pedir acesso</a>` : ''}${info.pedido ? `<a href="#" data-x="ver"><b>${R.ic('mail', 'p')} Já fiz um pedido – ver a resposta</b></a>` : ''}<a href="#" data-x="emerg">${R.ic('key-square', 'p')} Chave de Emergência</a></div>`;
  form.appendChild(d);
  d.querySelectorAll('[data-x]').forEach(a => a.onclick = ev => { ev.preventDefault(); ({ pedir: R.janelaPedirAcesso, ver: R.verPedidoAcesso, emerg: R.usarChaveEmergencia })[a.dataset.x](); });
  if (info.pedido && !info.temContas) R.verPedidoAcesso(true);
};
(function () {
  const me = R.mostrarEntrada;
  R.mostrarEntrada = function (msg) { me(msg); R.ligacoesEntrada(R.$('#f-entrar')); };
  const mc = R.mostrarConfiguracaoInicial;
  R.mostrarConfiguracaoInicial = async function (forcar) { await mc(forcar); R.ligacoesEntrada(R.$('#f-conf')); };
  const mn = R.mostrarEntradaNovoComputador;
  R.mostrarEntradaNovoComputador = function () { mn(); R.ligacoesEntrada(R.$('#f-novo')); };
})();

R.janelaPedirAcesso = async function () {
  const r = await R.modal({ titulo: 'Pedir Acesso ao SGRH-Marávia', largura: 'largo',
    corpo: `<p style="margin-top:0">Preencha o pedido. O Administrador recebe-o, escolhe o seu perfil e aprova. Recebe a resposta no seu correio electrónico. Depois, neste computador, basta entrar com o utilizador e a palavra-passe que escolher aqui.</p>
      <div id="pa-form">${R.form([
        { k: 'nome', l: 'Nome completo', req: true, w: 4 }, { k: 'utilizador', l: 'Utilizador que deseja (ex.: maria.banda)', req: true, w: 2 },
        { k: 'email', l: 'Correio electrónico', t: 'email', req: true, w: 3 }, { k: 'telefone', l: 'Telefone (obrigatório)', req: true, w: 3 },
        { k: 'cargo', l: 'Cargo ou função', t: 'datalist', op: R.CARGOS_UTILIZADOR || [], w: 3 }, { k: 'local', l: 'Local de trabalho (escola ou sector)', w: 3 },
        { k: 'perfil', l: 'Para que precisa do acesso?', t: 'select', op: [['Consulta', 'Consultar dados e relatórios'], ['Técnico de RH', 'Registar e actualizar dados (Técnico de RH)'], ['Administrador', 'Administrar o sistema']], w: 6 },
        { k: 'senha', l: 'Palavra-passe (mínimo 8 caracteres)', t: 'password', req: true, w: 3 }, { k: 'senha2', l: 'Repetir a palavra-passe', t: 'password', req: true, w: 3 },
        { k: 'motivo', l: 'Motivo do pedido (obrigatório – para que precisa do acesso)', t: 'textarea', req: true, w: 6 }], { perfil: 'Consulta' })}</div>
      <p class="mudo">É precisa Internet para enviar o pedido. A sua palavra-passe não é enviada a ninguém: viaja apenas a sua impressão cifrada.</p>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Enviar o Pedido', cls: 'prim', acc: async m => {
      const f = m.querySelector('#pa-form'); if (!R.validarForm(f)) return false;
      const d = R.lerForm(f);
      if (d.senha !== d.senha2) { R.aviso('As palavras-passe não coincidem.', 'erro'); return false; }
      d.utilizador = R.semAcento(d.utilizador || '').toLowerCase().replace(/\s+/g, '.');
      if (!/^[+\d][\d\s-]{7,}$/.test(String(d.telefone || '').trim())) { R.aviso('Indique um número de telefone válido.', 'erro'); return false; }
      if (String(d.motivo || '').trim().length < 10) { R.aviso('Explique em poucas palavras para que precisa do acesso.', 'erro'); return false; }
      const x = await R.api('/api/acesso/pedir', { method: 'POST', corpo: d });
      return x;
    } }] });
  if (r && r.ok) {
    const wa = (((R.estadoServidor || {}).instituicao || {}).contactoRH || '');
    await R.modal({ titulo: 'Pedido Enviado', largura: 'estreito', corpo: `<p style="margin-top:0;line-height:1.55">${R.ic('circle-check', 'p')} <b>Pedido registado.</b> O Administrador foi avisado.</p><p style="line-height:1.55">Aguarde a resposta no seu correio electrónico (normalmente até 30 minutos, em horário de expediente). Quando for aprovado, abra o programa <b>neste computador</b> e clique em <b>«Já fiz um pedido – ver a resposta»</b>.</p>${wa ? `<p class="mudo">Dúvidas: ${R.esc(wa)}</p>` : ''}` });
    R.mostrarEntrada(); R.vigiarPedidoAcesso();
  }
};
/* 2.7 – com o pedido feito e o ecrã de entrada aberto, o programa confirma sozinho (de minuto a minuto) se foi aprovado */
R.vigiarPedidoAcesso = function () {
  clearInterval(R._vigPedido); R._vigPedido = setInterval(async () => {
    if (R.eu) return clearInterval(R._vigPedido);
    let r; try { r = await R.api('/api/acesso/estado', { method: 'POST' }); } catch (e) { return; }
    if (r && (r.estado === 'aprovado' || r.estado === 'recusado')) { clearInterval(R._vigPedido); R._vemDePedido = true; R.verPedidoAcesso(true); }
    if (!r || !r.estado || r.estado === 'nenhum') clearInterval(R._vigPedido);
  }, 60000);
};

R.verPedidoAcesso = async function (silencioso) {
  let r;
  try { r = await R.api('/api/acesso/estado', { method: 'POST' }); }
  catch (e) { if (!silencioso) R.aviso(e.message, 'erro'); return; }
  if (r.estado === 'aprovado') {
    R.estadoServidor = await R.api('/api/estado').catch(() => R.estadoServidor);
    await R.modal({ titulo: 'Acesso Aprovado', largura: 'estreito', corpo: `<p style="margin-top:0;line-height:1.5">O seu pedido foi aprovado e este computador já recebeu os dados. Entre agora com o utilizador <b>${R.esc(r.utilizador)}</b> e a palavra-passe que escolheu.</p>` });
    R.mostrarEntrada(); setTimeout(() => { const u = R.$('#e-u'); if (u) { u.value = r.utilizador; R.$('#e-s').focus(); } }, 50);
  } else if (r.estado === 'pendente') { if (!silencioso) R.modal({ titulo: 'Pedido em Análise', largura: 'estreito', corpo: `<p style="margin-top:0">O seu pedido de ${R.fdh(r.criado)} ainda aguarda a decisão do Administrador.</p>` }); }
  else if (r.estado === 'recusado') R.modal({ titulo: 'Pedido Não Aprovado', largura: 'estreito', corpo: `<p style="margin-top:0">O Administrador não aprovou o pedido.${r.motivo ? ' Motivo: ' + R.esc(r.motivo) : ''}</p><p>Pode falar com a Repartição de Recursos Humanos ou fazer um novo pedido.</p>` });
  else if (!silencioso) R.aviso('Não há nenhum pedido feito neste computador.', 'erro');
};

/* Chave de emergência: usar (ecrã de entrada ou Sincronização) */
R.usarChaveEmergencia = async function () {
  let conteudo = '';
  const r = await R.modal({ titulo: 'Ligar com a Chave de Emergência', largura: 'estreito',
    corpo: `<p style="margin-top:0">Para o Administrador, em caso de crise: liga este computador à nuvem da instituição e transfere os dados, sem precisar de outro computador.</p>
      <div class="form"><div class="campo w6"><label>Ficheiro da chave (.sgrhligacao)</label><input type="file" id="ce-f" accept=".sgrhligacao"></div>
      <div class="campo w6"><label>ou o código de texto (começa por SGRH-EMERG-)</label><textarea id="ce-c" rows="3"></textarea></div>
      <div class="campo w6"><label>Palavra-passe da chave de emergência</label><input type="password" id="ce-s" autocomplete="off"></div></div>`,
    aoAbrir: m => { m.querySelector('#ce-f').onchange = async e => { const f = e.target.files[0]; if (!f) return; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; b.forEach(x => s += String.fromCharCode(x)); conteudo = btoa(s); }; },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Ligar e Transferir', cls: 'prim', acc: async m => {
      const codigo = m.querySelector('#ce-c').value.trim(), senha = m.querySelector('#ce-s').value;
      if (!conteudo && !codigo) { R.aviso('Escolha o ficheiro ou cole o código.', 'erro'); return false; }
      R.aviso('A ligar e a transferir os dados…');
      return await R.api('/api/ligacao/emergencia/usar', { method: 'POST', corpo: { conteudo, codigo, senha } });
    } }] });
  if (r && r.ok) {
    await R.modal({ titulo: 'Computador Ligado', largura: 'estreito', corpo: `<p style="margin-top:0">Recebidos ${r.funcionarios} funcionários e ${r.utilizadores} conta(s). Entre agora com a sua conta.</p>` });
    R.estadoServidor = await R.api('/api/estado').catch(() => R.estadoServidor);
    if (R.eu) R.encaminhar(); else R.mostrarEntrada();
  }
};
/* gerar (Administrador máximo, em Sincronização) */
R.gerarChaveEmergencia = async function () {
  const r = await R.modal({ titulo: 'Exportar a Chave de Emergência', largura: 'estreito',
    corpo: `<p style="margin-top:0;line-height:1.5">A chave de emergência liga qualquer computador à nuvem da instituição e abre os dados. Guarde-a numa pen ou num cofre, longe do computador, e <b>não a envie por correio</b>. Escolha uma palavra-passe só para ela (diferente da sua conta).</p>
      <div class="form"><div class="campo w6"><label>Palavra-passe da chave (mínimo 10 caracteres)</label><input type="password" id="ge-s" autocomplete="new-password"></div><div class="campo w6"><label>Repetir</label><input type="password" id="ge-s2" autocomplete="new-password"></div></div>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Exportar', cls: 'prim', acc: async m => { const a = m.querySelector('#ge-s').value, b = m.querySelector('#ge-s2').value; if (a !== b) { R.aviso('As palavras-passe não coincidem.', 'erro'); return false; } return await R.api('/api/ligacao/emergencia', { method: 'POST', corpo: { senha: a } }); } }] });
  if (!r || !r.conteudo) return;
  const bin = atob(r.conteudo); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  R.baixar(r.nome, new Blob([u8], { type: 'application/octet-stream' }));
  R.modal({ titulo: 'Chave de Emergência', largura: 'largo', corpo: `<p style="margin-top:0">O ficheiro foi gerado. Se preferir guardar em papel, este é o mesmo conteúdo em forma de código (sem a palavra-passe não serve para nada):</p><textarea readonly rows="6" style="width:100%;font-family:monospace;font-size:11px">${R.esc(r.codigo)}</textarea>` });
};

/* Computador emprestado: desligar (enviar o que falta e apagar tudo deste computador) */
R.desligarComputador = async function () {
  const emp = (() => { try { return sessionStorage.getItem('sgrh-emprestado') === '1'; } catch (e) { return false; } })();
  const r = await R.modal({ titulo: 'Desligar Este Computador', largura: 'estreito',
    corpo: `<p style="margin-top:0;line-height:1.5">${emp ? 'Indicou que este computador não é seu. ' : ''}O programa envia para a nuvem o que ainda falta e depois <b>apaga deste computador</b> os dados, as chaves e a ligação. O programa fecha-se. Para voltar a usar este computador, entre de novo com a sua conta (precisa de Internet).</p>
      <div class="campo"><label>Escreva DESLIGAR para confirmar</label><input id="dc-c" autocomplete="off"></div>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Desligar', cls: 'perigo', acc: m => m.querySelector('#dc-c').value }] });
  if (!r || r === true) return;
  const fim = x => { document.body.innerHTML = '<div class="arranque"><h2>Este computador foi desligado do SGRH-Marávia.</h2><p>Os dados foram retirados deste computador.' + (x && x.quarentena ? ` Como nem tudo chegou à nuvem, ficou uma cópia <b>cifrada</b> na pasta «SGRH-quarentena», ao lado da pasta do programa: <kbd>${R.esc(x.quarentena)}</kbd>. Durante 30 dias pode ser aberta em qualquer computador da Repartição (Cópias › Restaurar a partir de ficheiro); depois é apagada.` : '') + ' Pode fechar esta janela.</p></div>'; };
  try { fim(await R.api('/api/computador/desligar', { method: 'POST', corpo: { confirmar: r } })); }
  catch (e) {
    if (!/Desligar mesmo assim/.test(e.message)) return R.aviso(e.message, 'erro');
    // 2.14 – A4: mostrar o que fica por enviar e pedir confirmação reforçada
    const d = e.dados || {}, lista = (d.pendentesLista || []).slice(0, 12);
    const r2 = await R.modal({ titulo: 'Não Foi Possível Enviar Tudo', largura: 'estreito', corpo: `<p style="margin-top:0;line-height:1.5">${R.esc(e.message)}</p>${d.pendentes ? `<p><b>Por enviar: ${d.pendentes}</b></p><ul class="mudo">${lista.map(x => `<li>${R.esc(typeof x === 'string' ? x : (x.nome || x.colecao || JSON.stringify(x)))}</li>`).join('')}</ul>` : ''}<p>Antes de retirar os dados é criada e verificada uma cópia cifrada em quarentena (30 dias).</p><div class="campo"><label>Escreva QUARENTENA para confirmar</label><input id="dc-q" autocomplete="off"></div>`,
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Desligar mesmo assim', cls: 'perigo', acc: m => { if (m.querySelector('#dc-q').value.trim().toUpperCase() !== 'QUARENTENA') { R.aviso('Escreva QUARENTENA para confirmar.', 'erro'); return false; } return true; } }] });
    if (r2 !== true) return;
    try { fim(await R.api('/api/computador/desligar', { method: 'POST', corpo: { confirmar: r, forcar: true } })); } catch (e2) { R.erro(e2); }
  }
};
/* ao terminar a sessão num computador emprestado, lembrar de desligar */
(function () {
  const ia = R.iniciarApp;
  R.iniciarApp = async function () {
    await ia.apply(this, arguments);
    try { if (sessionStorage.getItem('sgrh-emprestado') === '1') R.aviso('Computador emprestado: no fim, use «Desligar este computador» (clique no seu nome, em cima) para apagar daqui os dados.'); } catch (e) { }
    if (R.pode('admin')) R.verificarPedidosAcesso();
  };
})();

/* ---- Administrador: pedidos de acesso ---- */
R.verificarPedidosAcesso = async function () {
  try { const r = await R.api('/api/acesso/pedidos'); R._pedidosAcesso = r; const n = (r.pedidos || []).filter(p => p.estado === 'pendente').length; if (n) R.aviso(`${n} pedido(s) de acesso à espera de decisão (Utilizadores › Pedidos de acesso).`); R.actualizarAlertas && R.actualizarAlertas(); } catch (e) { }
};
(function () {
  const ca = R.calcAlertas;
  R.calcAlertas = function () {
    const out = ca ? ca() : [];
    const n = ((R._pedidosAcesso || {}).pedidos || []).filter(p => p.estado === 'pendente').length;
    if (n && R.pode('admin')) out.unshift({ n: 3, ic: '🔑', cls: 'perigo', t: `${n} pedido(s) de acesso à espera de decisão`, rota: '#/pedidos-acesso', cat: 'Acessos' });
    return out;
  };
})();
R.rota('/pedidos-acesso', async function (el) {
  if (!R.pode('admin')) { el.innerHTML = '<div class="caixa-info aviso">Só os Administradores decidem os pedidos de acesso.</div>'; return; }
  el.innerHTML = '<div class="vazio">A ler os pedidos…</div>';
  let r; try { r = R._pedidosAcesso = await R.api('/api/acesso/pedidos'); } catch (e) { el.innerHTML = `<div class="caixa-info aviso">${R.esc(e.message)}</div>`; return; }
  const ps = r.pedidos || [];
  /* 2.14.8 (revisão): quando a lista da nuvem não abre com a chave actual (normalmente depois de
     uma «Troca de Segredo»), o Administrador máximo pode reiniciá-la com um toque — em vez de
     ficar só com o erro «a lista de pedidos na nuvem não pôde ser aberta». */
  const caixaErro = r.erro ? (r.ilegivel
    ? `<div class="caixa-info aviso">A lista de pedidos da nuvem ficou ilegível com a chave actual (acontece depois de trocar o segredo). ${R.pode('maximo') ? `Para resolver agora: <button class="btn peq perigo" id="pa-reiniciar">Reiniciar a Lista de Pedidos</button> — os pedidos antigos saem da lista (podem fazer um pedido novo); os dados e as contas não são afectados.` : 'Peça ao Administrador máximo para abrir esta página e escolher «Reiniciar a Lista de Pedidos».'}</div>`
    : `<div class="caixa-info aviso">${R.esc(r.erro)}</div>`) : '';
  el.innerHTML = R.cabPagina('Pedidos de Acesso', 'Pedidos feitos a partir do ecrã de entrada. Ao aprovar, a conta é criada com a palavra-passe que a pessoa escolheu e o computador dela recebe a ligação.', R.pode('maximo') ? '<a class="btn" href="#/utilizadores">Utilizadores</a>' : '') +
    (r.ligado ? '' : '<div class="caixa-info aviso">Este computador não está ligado à nuvem: os pedidos de acesso precisam da sincronização activa.</div>') +
    caixaErro +
    `<div class="cartao"><div id="t-pa"></div></div>`;
  const bRst = R.$('#pa-reiniciar');
  if (bRst) bRst.onclick = async () => {
    const conf = await R.modal({ titulo: 'Reiniciar a Lista de Pedidos', largura: 'estreito', corpo: `<p style="margin-top:0">A lista da nuvem vai ser substituída por uma lista vazia, criada com a chave actual. Os pedidos antigos (pendentes e decididos) deixam de aparecer; quem precisar faz um pedido novo. As contas e os dados não são afectados.</p><div class="campo"><label>A sua palavra-passe (confirmação)</label><input id="pa-rs" type="password" autocomplete="current-password"></div>`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Reiniciar', cls: 'perigo', acc: m => m.querySelector('#pa-rs').value }] });
    if (!conf || conf === true) return;
    try { await R.api('/api/acesso/reiniciar', { method: 'POST', corpo: { confirmo: conf } }); R.aviso('Lista de pedidos reiniciada. Pode aprovar pedidos novos normalmente.', 'ok'); R.encaminhar(); }
    catch (e) { R.erro(e); }
  };
  R.tabela(R.$('#t-pa'), { linhas: ps, exportar: false, cols: [{ l: 'Recebido', k: 'criado', f: p => R.fdh(p.criado) }, { l: 'Nome', k: 'nome', f: p => `<b>${R.esc(p.nome)}</b><br><small class="mudo">${R.esc(p.utilizador)}</small>` }, { l: 'Contacto', k: 'email', f: p => R.esc(p.email) + (p.telefone ? '<br><small>' + R.esc(p.telefone) + '</small>' : '') }, { l: 'Cargo / local', k: 'cargo', f: p => R.esc([p.cargo, p.local].filter(Boolean).join(' · ')) }, { l: 'Pedido', k: 'perfilPedido' }, { l: 'Estado', k: 'estado', f: p => p.estado === 'pendente' ? `<button class="btn peq prim" data-pa="${p.id}">Decidir</button>` : `<span class="etiqueta ${p.estado === 'aprovado' ? 'verde' : 'verm'}">${p.estado}</span><br><small class="mudo">${R.esc((p.resposta || {}).por || '')} ${R.fdh((p.resposta || {}).quando)}</small>` }] });
  R.$('#t-pa').addEventListener('click', async ev => {
    const b = ev.target.closest('[data-pa]'); if (!b) return;
    const p = ps.find(x => x.id === b.dataset.pa); if (!p) return;
    const q = await R.modal({ titulo: 'Pedido de Acesso – ' + p.nome, largura: 'largo',
      corpo: `<table class="tab"><tbody><tr><td style="width:30%">Nome</td><td><b>${R.esc(p.nome)}</b></td></tr><tr><td>Utilizador</td><td>${R.esc(p.utilizador)}</td></tr><tr><td>Correio / telefone</td><td>${R.esc(p.email)} ${R.esc(p.telefone || '')}</td></tr><tr><td>Cargo e local</td><td>${R.esc([p.cargo, p.local].filter(Boolean).join(' · '))}</td></tr><tr><td>Pedido</td><td>${R.esc(p.perfilPedido || '')}</td></tr><tr><td>Observações</td><td>${R.esc(p.motivo || '–')}</td></tr><tr><td>Computador</td><td>${R.esc(p.computador || '')} · ${R.fdh(p.criado)}</td></tr></tbody></table>
        <div id="pa-dec" style="margin-top:12px">${R.form([{ k: 'perfil', l: 'Perfil a dar', t: 'select', op: (R.pode('maximo') ? ['Consulta', 'Técnico de RH', 'Técnico Sénior', 'Administrador'] : ['Consulta', 'Técnico de RH', 'Técnico Sénior']).map(x => [x, x]), w: 3 }, { k: 'acPrev', l: 'Acesso à Previdência Social', t: 'check', w: 3 }, { k: 'acConf', l: 'Acesso aos casos confidenciais de saúde', t: 'check', w: 3 }, { k: 'acRem', l: 'Acesso às Remunerações (recibos de salário)', t: 'check', w: 3 }, { k: 'motivo', l: 'Nota para a pessoa (vai no correio)', t: 'textarea', w: 6 }], { perfil: ['Consulta', 'Técnico de RH'].includes(p.perfilPedido) ? p.perfilPedido : 'Consulta' })}</div>`,
      botoes: [{ l: 'Fechar', v: null }, { l: 'Recusar', cls: 'perigo', acc: m => Object.assign(R.lerForm(m.querySelector('#pa-dec')), { aprovar: false }) }, { l: 'Aprovar', cls: 'prim', acc: m => Object.assign(R.lerForm(m.querySelector('#pa-dec')), { aprovar: true }) }] });
    if (!q || q === true) return;
    const acessos = [q.acPrev ? 'previdencia' : '', q.acConf ? 'confidencial' : '', q.acRem ? 'remuneracoes' : ''].filter(Boolean);
    try { await R.api('/api/acesso/decidir', { method: 'POST', corpo: { id: p.id, aprovar: q.aprovar, perfil: q.perfil, acessos, motivo: q.motivo } }); R.aviso(q.aprovar ? 'Pedido aprovado. A conta foi criada e a pessoa é avisada por correio.' : 'Pedido recusado.', 'ok'); await R.carregarTudo(); R.encaminhar(); }
    catch (e) { R.erro(e); }
  });
});

(function () { const me = R.mostrarEntrada; if (me) R.mostrarEntrada = function () { const r = me.apply(this, arguments); setTimeout(() => R.vigiarPedidoAcesso && R.vigiarPedidoAcesso(), 3000); return r; }; })();

/* SGRH-Marávia – Administração: utilizadores, registo de actividades, cópias e configuração */
'use strict';

R.rota('/utilizadores', function (el) {
  // 2.14.3 (69): na versão Web o Administrador (médio ou máximo) gere as contas; só o máximo trata
  // de Administradores e de acessos reservados. No programa do computador mantém-se como estava.
  const web = !!window.SGRH_WEB;
  const podeGerir = web ? !!(R.eu && R.eu.perfil === 'Administrador') : R.pode('maximo');
  if (!podeGerir) { el.innerHTML = '<div class="caixa-info aviso">' + (web ? 'Apenas os Administradores gerem os utilizadores (as contas de Administrador e os acessos reservados são do Administrador máximo).' : 'Apenas o Administrador máximo (Chefe da Repartição de RH) gere os utilizadores.') + '</div>'; return; }
  // 2.14.3 (108): o que cada perfil pode fazer, em frase normal, numa lista arrumada e numa grelha clara
  const PER = [
    ['Administrador máximo', ['Gere as contas de utilizador e os perfis', 'Cria contas de Administrador e concede os acessos reservados (Previdência Social, Saúde confidencial, Remunerações)', 'Configura a ligação à nuvem, troca o segredo, gere as cópias de segurança e publica actualizações', 'Vê tudo, incluindo a informação reservada', 'Elimina registos e repõe da reciclagem']],
    ['Administrador (médio)', ['Vê e altera todos os dados, excepto a informação reservada', 'Na versão Web: cria contas comuns, muda perfis, desactiva, repõe a palavra-passe, desbloqueia e termina sessões (sem contas de Administrador nem acessos reservados)', 'Não muda a ligação à nuvem, o segredo nem publica actualizações']],
    ['Técnico Sénior', ['Regista e altera dados, emite documentos e gere a tramitação', 'Não gere contas de utilizador, nem a ligação, nem publica versões']],
    ['Técnico de RH', ['Regista e altera os dados do trabalho diário (fichas, movimentos, assiduidade, avaliações, formação)', 'Não gere contas, nem a ligação, nem as cópias']],
    ['Consulta', ['Só leitura e as suas próprias sugestões', 'Não vê os documentos anexados dos processos (excepto fotografias)']],
  ];
  el.innerHTML = R.cabPagina('Utilizadores', 'Contas de acesso e perfis. Abaixo diz-se, em frase normal, o que cada perfil pode fazer; os acessos à Previdência Social, aos casos confidenciais de saúde e às Remunerações são concedidos pessoa a pessoa.' + (web ? ' Na versão Web cada acção pede a sua palavra-passe e fica na Auditoria; a conta criada entra logo (Web e programa).' : ''), '<button class="btn prim" id="u-novo">＋ Novo Utilizador</button>') +
    `<div class="cartao"><h3>O que cada perfil pode fazer</h3><div class="grelha g2">${PER.map(([p, l]) => `<div class="cartao" style="margin:0"><h4 style="margin-top:0">${R.esc(p)}</h4><ul style="padding-left:18px;line-height:1.6;margin:6px 0 0">${l.map(x => `<li>${R.esc(x)}</li>`).join('')}</ul></div>`).join('')}</div><p class="mudo">Os acessos reservados concedidos a uma conta dão acesso à informação correspondente, além do que o perfil já permite.</p></div>
     <div class="cartao"><div id="t-ut"></div></div>`;
  const bAcc = u => u.perfil === 'Administrador' ? '<span class="etiqueta">Todos (Administrador)</span>' : (u.acessos || []).map(a => `<span class="etiqueta azul">${a === 'previdencia' ? 'Previdência' : a === 'remuneracoes' ? 'Remunerações' : 'Confidencial'}</span>`).join(' ') || '–';
  const cols = [{ l: 'Utilizador', k: 'utilizador' }, { l: 'Nome', k: 'nome' }, { l: 'Perfil', k: 'perfil', f: u => R.esc(u.perfil) + (u.perfil === 'Administrador' ? (u.maximo ? ' <span class="etiqueta verde">máximo</span>' : ' <span class="etiqueta">médio</span>') : '') + (u.loginAlterado ? ` <span class="etiqueta lar" title="Nome de utilizador alterado porque «${R.esc(u.loginAlterado)}» já existia noutro computador">renomeado</span>` : '') }, { l: 'Acessos reservados', f: bAcc }, { l: 'Estado', f: u => u.activo === false ? '<span class="etiqueta verm">Desactivada</span>' : '<span class="etiqueta verde">Activa</span>' }, { l: 'Último acesso', f: u => R.fdh(u.ultimoAcesso) }];
  if (web) cols.push({ l: 'Sessões', exportar: false, f: u => (u.id !== (R.eu && R.eu.id) && R.eu && R.eu.perfil === 'Administrador') ? `<button class="btn peq" data-sess="${R.esc(u.id)}" title="Termina as sessões activas desta conta">Terminar</button>` : '' }, { l: 'Desbloquear', exportar: false, f: u => (u.id !== (R.eu && R.eu.id) && R.eu && R.eu.perfil === 'Administrador') ? `<button class="btn peq" data-desb="${R.esc(u.id)}" title="Desbloqueia as tentativas de entrada desta conta">Desbloquear</button>` : '' });
  R.tabela(R.$('#t-ut'), { linhas: R.dados.utilizadores, exportar: false, cols, aoClicar: id => editar(R.porId('utilizadores', id)) });
  if (web) {
    // 2.14.3 (69): terminar sessões e desbloquear a partir da Web, com confirmação da palavra-passe
    R.$$('[data-sess]').forEach(b => b.onclick = async e => { e.stopPropagation(); const u = R.porId('utilizadores', b.dataset.sess); if (!u) return; const conf = await R.pedirPalavraPasse('Terminar Sessões – ' + u.nome, 'A conta volta a entrar só depois de escrever o utilizador e a palavra-passe outra vez. Confirme a SUA palavra-passe:'); if (conf == null) return; try { await R.api('/api/terminar-sessoes', { method: 'POST', corpo: { utilizador: u.utilizador, confirmo: conf } }); R.aviso('Sessões terminadas.', 'ok'); } catch (er) { R.erro(er); } });
    R.$$('[data-desb]').forEach(b => b.onclick = async e => { e.stopPropagation(); const u = R.porId('utilizadores', b.dataset.desb); if (!u) return; const conf = await R.pedirPalavraPasse('Desbloquear Conta – ' + u.nome, 'Desbloqueia as tentativas de entrada desta conta. Confirme a SUA palavra-passe:'); if (conf == null) return; try { await R.api('/api/desbloquear-conta', { method: 'POST', corpo: { utilizador: u.utilizador, confirmo: conf } }); R.aviso('Conta desbloqueada.', 'ok'); } catch (er) { R.erro(er); } });
  }
R.$('#u-novo').onclick = () => editar({ perfil: 'Técnico de RH', activo: true });
  async function editar(u) {
    // 2.14.3 (69): na Web, quem não é Administrador máximo não vê os campos de Administrador nem de acessos reservados; e toda a gravação pede a confirmação da palavra-passe
    const ehMax = !window.SGRH_WEB || (R.eu && R.ehMaximo());
    const campos = [{ k: 'utilizador', l: 'Nome de utilizador (login)', req: true, w: 3 }, { k: 'nome', l: 'Nome completo', req: true, w: 3 }, { k: 'perfil', l: 'Perfil', t: 'select', op: window.SGRH_WEB && !ehMax ? ['Técnico Sénior', 'Técnico de RH', 'Consulta'] : ['Administrador', 'Técnico Sénior', 'Técnico de RH', 'Consulta'], req: true, w: 3 }, { k: 'cargo', l: 'Cargo ou Função', t: 'datalist', op: R.CARGOS_UTILIZADOR, w: 3 }, { k: 'senha', l: u.id ? 'Nova palavra-passe (deixe vazio para manter)' : 'Palavra-passe inicial', t: 'password', req: !u.id, w: 3, ajuda: 'Mínimo 8 caracteres. O utilizador deve mudá-la no primeiro acesso.' }, { k: 'activo', l: 'Conta activa', t: 'check', w: 3 }].concat(ehMax ? [{ sep: 'Acesso a informação reservada' }, { k: 'maximo', l: 'Administrador máximo (gere contas, códigos de ligação, chave e actualizações)', t: 'check', w: 6 }, { k: 'acPrev', l: 'Previdência Social (técnico da Previdência Social)', t: 'check', w: 3 }, { k: 'acConf', l: 'Casos confidenciais de saúde (gestor financeiro, ponto focal)', t: 'check', w: 3 }, { k: 'acRem', l: 'Remunerações – recibos de salário (reservado)', t: 'check', w: 3 }] : []).concat(window.SGRH_WEB ? [{ sep: 'Confirmação da acção (obrigatório)' }, { k: 'confirmo', l: 'A sua palavra-passe (confirmação)', t: 'password', req: true, w: 3, ajuda: 'Acção sensível: tudo fica na Auditoria. A conta criada na Web entra logo na versão Web e no programa.' }] : []);
    const ac = u.acessos || []; u = Object.assign({}, u, { acPrev: ac.includes('previdencia'), acConf: ac.includes('confidencial'), acRem: ac.includes('remuneracoes') });
    const r = await R.modal({ titulo: u.id ? 'Editar utilizador' : 'Novo utilizador', largura: 'largo', corpo: R.form(campos, Object.assign({}, u, { senha: '' })), botoes: [u.id && u.id !== R.eu.id ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (await R.confirmar('Eliminar este utilizador?')) { await R.eliminar('utilizadores', u.id); return 'x'; } return false; } } : null, { l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; const d = R.lerForm(m, u); if (d.senha && d.senha.length < 8) { R.aviso('A palavra-passe deve ter pelo menos 8 caracteres.', 'erro'); return false; } if (!d.senha) delete d.senha; d.acessos = [d.acPrev && 'previdencia', d.acConf && 'confidencial', d.acRem && 'remuneracoes'].filter(Boolean); if (d.perfil !== 'Administrador') d.maximo = false; delete d.acPrev; delete d.acConf; delete d.acRem; if (window.SGRH_WEB) { if (!d.confirmo) { R.aviso('Escreva a sua palavra-passe para confirmar a acção.', 'erro'); return false; } } await R.gravar('utilizadores', d); } }].filter(Boolean) });
    if (r) R.encaminhar();
  }
});

R.rota('/auditoria', async function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">Sem permissão.</div>'; return; }
  el.innerHTML = '<div class="vazio">A carregar…</div>';
  const st0 = R.estado.aud = R.estado.aud || { de: R.somarDias(R.hoje(), -30), ate: R.hoje(), todos: R.pode('gestor') };
  const nav = R._nav;
  const lista = (await R.api('/api/auditoria?limite=20000' + (st0.todos ? '&todos=1' : ''), { daPagina: true })).filter(a => a && typeof a === 'object').sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
  const NOMES = { 'falha de acesso': 'Entrada falhada', 'computador ligado pela conta': 'Computador ligado pela conta', 'pedir acesso': 'Pedido de acesso', 'chave de emergência': 'Chave de emergência', 'desligar computador': 'Computador desligado', assistente: 'Pergunta ao assistente', entrar: 'Entrada no sistema', sair: 'Saída', criar: 'Criação', editar: 'Alteração', eliminar: 'Eliminação', anexar: 'Anexo', substituir: 'Substituição de ficheiro', emitir: 'Emissão de documento', exportar: 'Exportação', importar: 'Importação', ficha: 'Ficha individual', restaurar: 'Restauro de cópia', sincronizar: 'Sincronização' };
  const nomeAcc = a => NOMES[a] || a;
  const st = st0;
  if (nav !== R._nav) return;
  el.innerHTML = R.cabPagina('Auditoria', 'Quem fez o quê e quando: entradas, criação, alteração e eliminação de registos, documentos emitidos, exportações e importações (trilha de auditoria, só de leitura).', '<button class="btn" id="au-xls">⬇ Excel</button>') +
    `<div class="cartao" id="au-ligados"><h3>${R.ic('users', 'p')} Utilizadores Ligados Agora</h3><div class="mudo">A ler…</div></div>
     <div class="grelha g4" id="au-kpi"></div>
     <div class="cartao" style="margin-top:16px"><div class="barra-filtros"><label style="flex:1">Pesquisa<input id="au-q" type="search" placeholder="nome, registo, utilizador…"></label><label>De<input type="date" id="au-de" value="${st.de}"></label><label>Até<input type="date" id="au-ate" value="${st.ate}"></label>
      <label>Acção<select id="au-a"><option value="">Todas</option>${R.uniq(lista.map(a => a.accao)).sort().map(c => `<option value="${R.esc(c)}">${R.esc(nomeAcc(c))}</option>`).join('')}</select></label>
      <label>Colecção<select id="au-c"><option value="">Todas</option>${R.uniq(lista.map(a => a.colecao)).filter(Boolean).sort().map(c => `<option>${R.esc(c)}</option>`).join('')}</select></label>
      <label>Computador<select id="au-pc"><option value="">Todos</option>${R.uniq(lista.map(a => a.computador).filter(Boolean)).sort().map(c => `<option>${R.esc(c)}</option>`).join('')}</select></label>
      ${R.pode('gestor') ? `<label class="chk" style="align-self:flex-end"><input type="checkbox" id="au-todos" ${st.todos ? 'checked' : ''}> Incluir os outros computadores</label>` : ''}
      <label>Utilizador<select id="au-u"><option value="">Todos</option>${R.uniq(lista.map(a => a.utilizador)).sort().map(c => `<option>${R.esc(c)}</option>`).join('')}</select></label></div><div id="t-au"></div></div>
     <div class="grelha g2"><div class="cartao"><h3>Actividade por Dia</h3><div id="au-dias"></div></div><div class="cartao"><h3>Actividade por Utilizador no Período</h3><div id="au-uti"></div></div></div>`;
  const nomeReg = a => { const d = a.colecao && R.dados[a.colecao] && R.porId(a.colecao, a.id); return d ? (d.nome || d.titulo || d.funcionarioNome || d.tipo || '') : ''; };
  const filtrar = () => {
    const q = R.semAcento(R.$('#au-q').value), c = R.$('#au-c').value, u = R.$('#au-u').value, ac = R.$('#au-a').value, pc = R.$('#au-pc').value; st.de = R.$('#au-de').value; st.ate = R.$('#au-ate').value;
    return lista.filter(a => (!pc || a.computador === pc) && (!c || a.colecao === c) && (!u || a.utilizador === u) && (!ac || a.accao === ac) && (!st.de || (a.data || '').slice(0, 10) >= st.de) && (!st.ate || (a.data || '').slice(0, 10) <= st.ate) && (!q || R.semAcento(JSON.stringify(a) + nomeReg(a)).includes(q))).reverse().map((a, i) => Object.assign({ _id: 'a' + i, _acc: nomeAcc(a.accao), _reg: a.resumo || nomeReg(a) || a.id || '' }, a));
  };
  const resumo = l => {
    const porU = {}; l.forEach(a => { const x = porU[a.utilizador] = porU[a.utilizador] || { n: 0, alt: 0, elim: 0, doc: 0, ult: '' }; x.n++; if (/editar|criar/.test(a.accao)) x.alt++; if (a.accao === 'eliminar') x.elim++; if (/emitir|ficha|exportar/.test(a.accao)) x.doc++; if ((a.data || '') > x.ult) x.ult = a.data; });
    R.$('#au-kpi').innerHTML = `<div class="kpi"><span class="rot">Registos no período</span><span class="val">${l.length}</span></div><div class="kpi"><span class="rot">Alterações e criações</span><span class="val">${l.filter(a => /editar|criar/.test(a.accao)).length}</span></div><div class="kpi"><span class="rot">Eliminações</span><span class="val">${l.filter(a => a.accao === 'eliminar').length}</span></div><div class="kpi"><span class="rot">Documentos e exportações</span><span class="val">${l.filter(a => /emitir|ficha|exportar/.test(a.accao)).length}</span></div><div class="kpi ${l.filter(a => a.accao === 'falha de acesso').length >= 5 ? 'alerta' : ''}"><span class="rot">Entradas falhadas</span><span class="val">${l.filter(a => a.accao === 'falha de acesso').length}</span><span class="sub">${R.uniq(l.map(a => a.computador).filter(Boolean)).length} computador(es)</span></div>`;
    // actividade por dia (barras simples) e aviso de actividade invulgar
    const dias = {}; l.forEach(a => { const d = (a.data || '').slice(0, 10); if (d) dias[d] = (dias[d] || 0) + 1; });
    const ks = Object.keys(dias).sort().slice(-31); const mx = Math.max(1, ...ks.map(k => dias[k]));
    const elim = {}; l.filter(a => a.accao === 'eliminar').forEach(a => { const k = a.utilizador + '|' + (a.data || '').slice(0, 10); elim[k] = (elim[k] || 0) + 1; });
    const invulgar = Object.entries(elim).filter(([, n]) => n >= 10);
    R.$('#au-dias').innerHTML = (invulgar.length ? `<div class="caixa-info aviso">${R.ic('triangle-alert', 'p')} Actividade invulgar: ${invulgar.map(([k, n]) => `${R.esc(k.split('|')[0])} eliminou ${n} registos em ${R.fd(k.split('|')[1])}`).join('; ')}.</div>` : '') + (ks.length ? `<div class="au-barras">${ks.map(k => `<div title="${R.fd(k)}: ${dias[k]} registo(s)"><i style="height:${Math.round(dias[k] / mx * 100)}%"></i><small>${k.slice(8)}</small></div>`).join('')}</div>` : '<p class="mudo">Sem actividade no período.</p>');
    R.$('#au-uti').innerHTML = `<table class="tab"><thead><tr><th>Utilizador</th><th class="num">Registos</th><th class="num">Alterações</th><th class="num">Eliminações</th><th class="num">Documentos</th><th>Última actividade</th></tr></thead><tbody>${Object.entries(porU).sort((a, b) => b[1].n - a[1].n).map(([u, x]) => `<tr><td>${R.esc(u)}</td><td class="num">${x.n}</td><td class="num">${x.alt}</td><td class="num">${x.elim}</td><td class="num">${x.doc}</td><td>${R.fdh(x.ult)}</td></tr>`).join('') || '<tr><td colspan="6" class="mudo">Sem actividade.</td></tr>'}</tbody></table>`;
  };
  let l0 = filtrar(); resumo(l0);
  // 2.12 – quem está ligado agora (este computador, os outros computadores e os navegadores)
  (async () => {
    const c = R.$('#au-ligados'); if (!c) return;
    let pres = [], disp = []; try { pres = await R.api('/api/presenca') || []; } catch (e) { } try { disp = await R.api('/api/sync/dispositivos') || []; } catch (e) { }
    const recentes = disp.filter(d => d.utilizador && Date.now() - new Date(d.ultimaSync).getTime() < 15 * 60000 && /Web/.test(d.tipo || ''));
    const linhas = pres.map(p => [p.nome || p.utilizador, p.utilizador, p.computador || '', p.ip || '–', p.visto]).concat(recentes.map(d => [d.utilizador, d.utilizador, d.nome + ' · ' + d.tipo, 'não disponível na versão Web', d.ultimaSync]));
    c.innerHTML = `<h3>${R.ic('users', 'p')} Utilizadores Ligados Agora <span class="etiqueta">${linhas.length}</span></h3>` + (linhas.length ? `<table class="tab"><thead><tr><th>Nome</th><th>Utilizador</th><th>Aparelho</th><th>Endereço IP</th><th>Última actividade</th></tr></thead><tbody>${linhas.map(l => `<tr><td>${R.esc(l[0])}</td><td>${R.esc(l[1])}</td><td>${R.esc(l[2])}</td><td>${R.esc(l[3])}</td><td>${R.fdh(l[4])}</td></tr>`).join('')}</tbody></table><p class="mudo" style="margin:6px 0 0;font-size:12px">O endereço IP é o do computador na rede. Na versão Web o serviço gratuito da nuvem não indica o endereço de quem liga.</p>` : '<p class="mudo">Ninguém ligado nos últimos minutos.</p>');
    R.iconizar && R.iconizar(c);
  })();
  const tab = R.tabela(R.$('#t-au'), { linhas: l0, nomeExport: 'Auditoria', tam: 100, cols: [{ l: 'Data', k: 'data', f: a => R.fdh(a.data) }, { l: 'Utilizador', k: 'utilizador' }, { l: 'Computador', k: 'computador' }, { l: 'Endereço IP', k: 'ip' }, { l: 'Acção', k: '_acc', f: a => `<span class="etiqueta ${a.accao === 'eliminar' || a.accao === 'falha de acesso' ? 'verm' : /criar|entrar/.test(a.accao) ? 'verde' : ''}">${R.esc(a._acc)}</span>` }, { l: 'Colecção', k: 'colecao' }, { l: 'Registo', k: '_reg' }, { l: 'Alterações', v: a => (a.alteracoes || []).map(x => `${x.campo}: ${x.de == null ? '' : x.de} → ${x.para == null ? '' : x.para}`).join('; '), f: a => R.esc((a.alteracoes || []).slice(0, 4).map(x => `${x.campo}: ${x.de == null ? '' : x.de} → ${x.para == null ? '' : x.para}`).join('; ') + ((a.alteracoes || []).length > 4 ? '…' : '')) }] });
  const act = () => { l0 = filtrar(); tab.actualizar(l0); resumo(l0); };
  ['au-q'].forEach(i => R.$('#' + i).oninput = act); ['au-c', 'au-u', 'au-a', 'au-de', 'au-ate', 'au-pc'].forEach(i => R.$('#' + i).onchange = act);
  const bt = R.$('#au-todos'); if (bt) bt.onchange = () => { st.todos = bt.checked; R.encaminhar(); };
  R.$('#au-xls').onclick = () => { R.registarAuditoria('exportar', 'Auditoria ' + st.de + ' a ' + st.ate); R.exportarExcel('Auditoria ' + st.de + ' a ' + st.ate, [{ nome: 'Auditoria', titulo: 'Auditoria – ' + R.fd(st.de) + ' a ' + R.fd(st.ate), linhas: [['Data', 'Utilizador', 'Computador', 'Acção', 'Colecção', 'Registo', 'Alterações']].concat(l0.map(a => [R.fdh(a.data), a.utilizador, a.computador || '', a._acc, a.colecao || '', a._reg, (a.alteracoes || []).map(x => `${x.campo}: ${x.de == null ? '' : x.de} → ${x.para == null ? '' : x.para}`).join('; ')])) }], { categoria: 'Auditoria', palavras: 'auditoria; registo de actividades' }); };
});

R.rota('/copias', async function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">As cópias de segurança são geridas pelo Administrador e pelos Técnicos de RH.</div>'; return; }
  el.innerHTML = '<div class="vazio">A carregar…</div>';
  const r = await R.api('/api/copias');
  const integ = R.cfg.integracao || {};
  el.innerHTML = R.cabPagina('Cópias de Segurança', `Cópia automática diária, cifrada com AES-256 e verificada logo depois de criada (SHA-256 de cada ficheiro). Ficam todas as dos últimos 14 dias, uma por semana nas 8 semanas seguintes e uma por mês até um ano. Pasta: <kbd>${R.esc(r.pasta)}</kbd>. Guarde também a <b>chave de recuperação</b> num local seguro (pen ou cofre): sem ela, uma cópia cifrada não pode ser aberta noutro computador.`,
    `${R.pode('maximo') ? '<a class="btn" href="/api/chave-copias">' + R.ic('key-round', 'p') + ' Exportar Chave de Recuperação</a>' : ''}${R.pode('maximo') && integ.activo ? '<button class="btn" id="c-nuvem">' + R.ic('cloud-upload', 'p') + ' Cópia Remota Cifrada</button>' : ''}${R.pode('editar') ? '<button class="btn" id="c-anx">' + R.ic('file-archive', 'p') + ' Cópia com Anexos</button><button class="btn prim" id="c-nova">' + R.ic('file-check-2', 'p') + ' Fazer Cópia Agora</button>' : ''}`) +
    (r.alerta ? `<div class="caixa-info aviso" style="margin-bottom:12px">${R.ic('triangle-alert', 'p')} ${R.esc(r.alerta)} Faça uma cópia agora.</div>` : '') +
    `<div class="grelha g3"><div class="cartao" style="grid-column:span 2"><h3>Cópias Disponíveis</h3><div id="t-cp"></div></div>
     <div class="cartao"><h3>Restaurar a Partir de Ficheiro</h3><p>Repõe os dados de uma cópia (<kbd>.sgrhbak</kbd> cifrada ou <kbd>.zip</kbd> antiga). Antes de restaurar é feita uma cópia dos dados actuais.</p>${R.pode('maximo') ? `<div class="form"><div class="campo w6"><label>Ficheiro da cópia</label><input type="file" id="c-fic" accept=".sgrhbak,.zip"></div><div class="campo w6"><label>Chave de recuperação (só se a cópia veio de outro computador)</label><input type="file" id="c-chave" accept=".key,.txt"></div></div><button class="btn perigo" id="c-rest" style="margin-top:10px">Restaurar</button>` : '<p class="mudo">Apenas o Administrador restaura cópias.</p>'}
     ${R.pode('admin') ? `<h3 style="margin-top:16px">${R.ic('package', 'p')} Passar os dados por pen</h3><p class="mudo" style="margin-top:0">Sem Internet durante dias? Grave um <b>pacote de dados</b> (<kbd>.sgrhdados</kbd>) – cifrado e conferido por SHA-256 – leve-o por pen e abra-o no outro computador. Os dados são <b>fundidos</b> (nada se perde; fica a versão mais recente de cada ficha) e é feita uma cópia antes.</p>
       <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="/api/pacote-dados">${R.ic('download', 'p')} Gravar Pacote de Dados</a><button class="btn" id="c-pac">${R.ic('upload', 'p')} Abrir Pacote de Dados…</button></div><input type="file" id="c-pac-f" accept=".sgrhdados" class="oculto" style="display:none">` : ''}
     <h3 style="margin-top:16px">Onde ficam os dados?</h3><p class="mudo">Pasta <kbd>dados</kbd> junto ao programa: um ficheiro JSON por colecção (com cópia <kbd>.bak</kbd> para recuperação automática), a pasta <kbd>anexos</kbd>, <kbd>auditoria.jsonl</kbd> e a pasta <kbd>copias</kbd>. A chave das cópias está em <kbd>dados/.chave</kbd>.</p></div></div>`;
  R.tabela(R.$('#t-cp'), { linhas: (r.copias || []).map(c => Object.assign({ id: c.ficheiro }, c)), exportar: false, ord: 1, dir: -1, cols: [{ l: 'Ficheiro', k: 'ficheiro' }, { l: 'Data', f: c => R.fdh(c.data), v: c => c.data }, { l: 'Protecção', f: c => c.cifrada ? `<span class="etiqueta verde">${R.ic('lock', 'p')} cifrada</span>` : '<span class="etiqueta lar">sem cifra (v1)</span>' }, { l: 'Tamanho', num: true, v: c => c.tamanho, f: c => R.num(c.tamanho / 1024, 0) + ' KB' }, { l: '', f: c => `<a class="btn peq" href="/api/copias/${encodeURIComponent(c.ficheiro)}">⬇ Transferir</a> ${R.pode('admin') ? `<button class="btn peq" data-val="${R.esc(c.ficheiro)}" title="Testar se a cópia abre bem, sem mexer nos dados">${R.ic('shield-check', 'p')} Validar</button>` : ''} ${R.pode('maximo') ? `<button class="btn peq perigo" data-r="${R.esc(c.ficheiro)}">Restaurar</button>` : ''}` }] });
  R.$$('[data-val]').forEach(b => b.onclick = async () => { b.disabled = true; b.innerHTML = R.ic('loader', 'p roda') + ' A validar…'; try { const v = await R.api('/api/copias/' + encodeURIComponent(b.dataset.val) + '/validar', { method: 'POST' }); await R.modal({ titulo: v.ok ? 'Cópia Válida' : 'Cópia com Problemas', largura: 'estreito', corpo: v.ok ? `<p style="margin-top:0">${R.ic('circle-check', 'p')} A cópia <b>${R.esc(b.dataset.val)}</b> abre bem e pode ser restaurada.</p><table class="simples">${Object.entries(v.colecoes).sort().map(([k, n]) => `<tr><td>${R.esc(k)}</td><td class="num">${R.num(n)}</td></tr>`).join('')}</table><p class="mudo">${R.num(v.ficheiros)} ficheiros conferidos. Os dados actuais não foram alterados.</p>` : `<div class="caixa-info aviso">${R.esc(v.erro)}</div>` }); } catch (e) { R.erro(e); } b.disabled = false; b.innerHTML = R.ic('shield-check', 'p') + ' Validar'; });
  const nova = async anx => { const x = await R.api('/api/copias' + (anx ? '?anexos=1' : ''), { method: 'POST' }); R.aviso('Cópia criada: ' + x.ficheiro, 'ok'); R.encaminhar(); };
  const b1 = R.$('#c-nova'); if (b1) b1.onclick = () => nova(false);
  const b2 = R.$('#c-anx'); if (b2) b2.onclick = () => nova(true);
  const bn = R.$('#c-nuvem'); if (bn) bn.onclick = async () => { bn.disabled = true; try { const x = await R.api('/api/integracao/copia', { method: 'POST' }); R.aviso('Cópia cifrada enviada: ' + x.ficheiro, 'ok'); } catch (e) { R.erro(e); } bn.disabled = false; };
  // 2.4 – pacote de dados (.sgrhdados)
  const bp = R.$('#c-pac'); if (bp) {
    const abrirPacote = async (ficheiro) => {
      const env = async q => { const fd = new FormData(); fd.append('pacote', ficheiro); const rr = await fetch('/api/pacote-dados' + q, { method: 'POST', body: fd }); const d = await rr.json().catch(() => ({})); if (!rr.ok) throw new Error(d.erro || 'Erro ' + rr.status); return d; };
      try {
        const v = await env('?verificar=1'); const p = v.pacote;
        const ok = await R.confirmar(`Pacote de <b>${R.esc(p.computador || 'outro computador')}</b>, criado em ${R.fdh(p.criado)} por ${R.esc(p.criadoPor)} (versão ${R.esc(p.versao)}): ${R.num(p.funcionarios)} funcionários e ${R.num(p.ficheiros)} ficheiros, conferidos por SHA-256.${p.mesmoComputador ? '<br><b>Atenção:</b> este pacote foi criado neste mesmo computador.' : ''}<br><br>Fundir com os dados deste computador? É feita uma cópia de segurança antes.`, 'Abrir pacote de dados', 'prim', 'Fundir os dados');
        if (!ok) return;
        const x = await env(''); const rs = x.resultado;
        await R.carregarTudo();
        await R.modal({ titulo: 'Pacote de Dados Aberto', corpo: `<p style="margin-top:0">${R.num(rs.novos)} registos novos, ${R.num(rs.actualizados)} actualizados e ${R.num(rs.ficheiros)} ficheiros recebidos${rs.ficheirosMantidos ? ` (${R.num(rs.ficheirosMantidos)} ficheiros deste computador eram mais recentes e foram mantidos)` : ''}.</p>${rs.conflitos ? `<div class="caixa-info aviso">${R.num(rs.conflitos)} ficha(s) deste computador foram substituídas pela versão mais recente do pacote; a versão anterior pode ser revista em Sincronização › Conflitos.</div>` : ''}`, botoes: [{ l: 'Fechar', v: null }] });
        R.encaminhar();
      } catch (e) { R.erro(e); }
    };
    const fi = R.$('#c-pac-f');
    fi.onchange = () => { const f = fi.files[0]; fi.value = ''; if (f) abrirPacote(f); };
    // 2.14.3 (72): arrastar a cópia (.sgrhbak/.zip) para o cartão de restauro e o pacote
    // (.sgrhdados) para a sua caixa – como nas Folhas; o restauro continua a ser de UMA cópia
    // de cada vez (decisão de segurança: restaurar várias cópias de uma vez não é pedida).
    if (R.zonaLargar) {
      const carta = fi.closest('.cartao');
      const inpRest = R.$('#c-fic');
      if (carta && inpRest) R.zonaLargar(carta, fs => { if (fs.length) { try { const dt = new DataTransfer(); fs.slice(0, 1).forEach(x => dt.items.add(x)); inpRest.files = dt.files; inpRest.dispatchEvent(new Event('change', { bubbles: true })); R.aviso('Cópia recebida: confirme o restauro com o botão «Restaurar».', 'ok'); } catch (e) { R.erro(e); } } }, 'Largue aqui a cópia (.sgrhbak ou .zip) para restaurar');
      const zonaPac = bp.parentElement;
      if (zonaPac) R.zonaLargar(zonaPac, fs => { const f = fs.find(x => /\.sgrhdados$/i.test(x.name)) || fs[0]; if (f) abrirPacote(f); }, 'Largue aqui o pacote de dados (.sgrhdados)');
    }
    bp.onclick = async () => {
      if (R.nativo && R.nativo.disponivel) { try { const f = await R.escolherNativo('Abrir pacote de dados (.sgrhdados)', ['.sgrhdados'], 300); if (f) abrirPacote(f.ficheiro()); } catch (e) { R.erro(e); } }
      else fi.click();
    };
  }
  const restaurado = async () => { await R.carregarTudo(); R.aviso('Dados restaurados.', 'ok'); R.irPara('#/painel'); };
  R.$$('[data-r]').forEach(b => b.onclick = async () => { if (!await R.confirmar(`Restaurar a cópia <b>${R.esc(b.dataset.r)}</b>? Os dados actuais serão substituídos (fica uma cópia prévia).`, 'Restaurar', 'perigo', 'Restaurar')) return; await R.api('/api/restaurar?ficheiro=' + encodeURIComponent(b.dataset.r), { method: 'POST' }); await restaurado(); });
  const br = R.$('#c-rest'); if (br) br.onclick = async () => {
    const f = R.$('#c-fic').files[0], k = R.$('#c-chave').files[0]; if (!f) return R.aviso('Escolha o ficheiro da cópia.', 'erro');
    if (!await R.confirmar('Restaurar a partir deste ficheiro? Os dados actuais serão substituídos.', 'Restaurar', 'perigo', 'Restaurar')) return;
    const fd = new FormData(); fd.append('ficheiro', f); if (k) fd.append('chave', k);
    const resp = await fetch('/api/restaurar', { method: 'POST', body: fd }); const d = await resp.json().catch(() => ({})); if (!resp.ok) return R.aviso(d.erro || 'Falha no restauro', 'erro'); await restaurado();
  };
});

R.rota('/configuracao', function (el) {
  if (!R.pode('admin')) { el.innerHTML = '<div class="caixa-info aviso">Apenas o Administrador altera a configuração.</div>'; return; }
  const cfg = JSON.parse(JSON.stringify(R.cfg));
  const i = cfg.instituicao = Object.assign({}, R.CFG_PADRAO.instituicao, cfg.instituicao || {});
  const ts = cfg.tabelaSalarial = cfg.tabelaSalarial || {};
  el.innerHTML = R.cabPagina('Configuração', 'Dados da instituição para cabeçalhos e assinaturas, parâmetros legais e Tabela Salarial Única.', '<button class="btn prim" id="cf-grv">' + R.ic('file-check-2', 'p') + ' Gravar Configuração</button>') +
    `<div class="grelha g2"><div class="cartao"><h3>Instituição e Assinaturas</h3><div id="cf-inst">${R.form([{ k: 'republica', l: 'Linha 1', w: 6 }, { k: 'provincia', l: 'Linha 2 (província)', w: 3 }, { k: 'governo', l: 'Linha 3 (governo distrital)', w: 3 }, { k: 'servico', l: 'Linha 4 (serviço)', w: 6 }, { k: 'reparticao', l: 'Linha 5 (repartição)', w: 4 }, { k: 'sigla', l: 'Sigla para numeração', w: 2 }, { k: 'local', l: 'Local (para datas dos documentos)', w: 2 }, { k: 'director', l: 'Nome do Director dos SDEJT', w: 4 }, { k: 'carreiraDirector', l: 'Carreira do Director (linha por baixo do nome)', w: 2 }, { k: 'cargoDirector', l: 'Cargo do Director (assinatura)', w: 6 }, { k: 'chefeRH', l: 'Chefe da Repartição de RH', w: 3 }, { k: 'carreiraChefeRH', l: 'Carreira do Chefe de RH (linha por baixo do nome)', w: 3 }, { k: 'contactoRH', l: 'Contacto da Repartição para pedidos de acesso (telefone, WhatsApp ou correio)', w: 6 }, { k: 'cargoChefeRH', l: 'Cargo (assinatura)', w: 3 }], i)}
      <div style="margin-top:10px"><label style="font-size:12px;font-weight:600">Logótipo / emblema para os documentos</label><br>${i.logotipo ? `<img src="${i.logotipo}" style="height:60px;margin:6px 0"><br>` : ''}<input type="file" id="cf-logo" accept="image/*"> ${i.logotipo ? '<button class="btn peq" id="cf-logo-x">Remover</button>' : ''}</div></div>
     <div class="cartao"><h3>Parâmetros</h3><div id="cf-par">${R.form([{ k: 'idadeAposentacao', l: 'Limite de idade para aposentação', t: 'number', w: 3, ajuda: 'Lei n.º 10/2026: 65 anos, ambos os sexos.' }, { k: 'diasAvisoProrrogacao', l: 'Aviso antes do limite (dias)', t: 'number', w: 3 }, { k: 'diasFerias', l: 'Dias de férias por ano', t: 'number', w: 3 }, { k: 'anosMinEscalao', l: 'Anos mínimos no escalão (progressão)', t: 'number', w: 3 }, { k: 'anosMinUltimoEscalao', l: 'Anos no último escalão (promoção)', t: 'number', w: 3 }, { k: 'cargaHorariaDocente', l: 'Carga horária obrigatória docente (h/semana)', t: 'number', w: 3 }, { k: 'racioAlunoTurma', l: 'Rácio aluno/turma de referência', t: 'number', w: 3 }, { k: 'diasDevolucaoProcesso', l: 'Prazo de devolução de processos (dias)', t: 'number', w: 3 }, { k: 'diasProcessoParado', l: 'Alerta de expediente parado (dias)', t: 'number', w: 3 }, { k: 'temaPadrao', l: 'Tema inicial (antes de entrar)', t: 'select', op: () => R.TEMAS.map(t => [t[0], t[1]]), w: 3 }, { k: 'semEmblema', l: 'Não incluir o Emblema da República nos documentos', t: 'check', w: 6 }, { k: 'autorDocumentos', l: 'Autor nas propriedades dos ficheiros (Word/Excel)', w: 6 }], cfg)}</div>
      <h3 style="margin-top:14px">Feriados nacionais (MM-DD)</h3><input id="cf-fer" value="${R.esc((cfg.feriados || R.FERIADOS_FIXOS).join(', '))}"><p class="mudo">Usados no cálculo de dias úteis de férias e faltas.</p></div></div>
     <div class="cartao"><h3>Tabela Salarial Única – vencimento base por nível e escalão (MT)</h3><p class="mudo" style="margin-top:0">Valores em vigor já preenchidos: <b>${R.esc(R.TSU_FONTE)}</b>. O escalão C é o mais baixo e o A o mais alto do nível. Ficam guardados na configuração e passam a todos os computadores; só é preciso alterar quando sair uma nova tabela. São usados no impacto orçamental das progressões e promoções.</p><button class="btn peq" id="ts-rep" type="button">Repor a Tabela do Decreto n.º 1/2023</button>
      <div class="tabela-env"><table class="tab"><thead><tr><th>Nível</th>${R.ESCALOES.map(e => `<th>Escalão ${e}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: 21 }, (_, n) => n + 1).map(n => `<tr><td><b>${n}</b></td>${R.ESCALOES.map(e => `<td><input type="number" min="0" step="0.01" data-n="${n}" data-e="${e}" value="${ts[n] && ts[n][e] != null ? ts[n][e] : ''}" style="width:140px"></td>`).join('')}</tr>`).join('')}</tbody></table></div>      <div class="accoes" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" id="ts-exp">⬇ Exportar para Excel</button><label class="btn" style="cursor:pointer">⬆ Importar de Excel<input type="file" id="ts-imp" accept=".xlsx,.xlsm,.xls,.ods,.csv" hidden></label><button class="btn" id="ts-folha">Preencher com a Folha de Salários</button><button class="btn" id="ts-previa">Pré-visualizar o Efeito</button></div><div id="ts-previa-res" class="caixa-info" style="display:none;margin-top:10px"></div><p class="mudo">Use «Exportar para Excel», preencha os valores no mesmo ficheiro e importe-o: os valores só ficam gravados depois de confirmar em «Gravar Configuração» (também aceita folhas com as colunas <b>Nível</b>, <b>A</b>, <b>B</b>, <b>C</b>).</p></div>
     ${R.cartaoConfigDocs()}
     <div class="cartao"><h3>${R.ic('refresh-ccw-dot')} Sincronização, Sugestões e Actualizações</h3><p class="mudo" style="margin-top:0">A ligação entre computadores (dados, fotografias, anexos, Biblioteca e mapas), o envio das sugestões e a verificação de novas versões configuram-se na página <a href="#/sincronizacao">Sincronização</a>.</p></div>
     <div class="cartao"><h3>${R.ic('lock-keyhole')} Segurança da Sessão</h3><div id="cf-seg">${R.form([{ k: 'minutosBloqueio', l: 'Bloquear o ecrã após (minutos sem actividade)', t: 'number', w: 3, ajuda: 'Por omissão 30 minutos. O utilizador pode bloquear a qualquer momento com Ctrl+L ou o cadeado no topo.' }], { minutosBloqueio: cfg.minutosBloqueio || 30 })}</div></div>
     <div class="cartao"><h3>${R.ic('map')} Mapas e Limites Administrativos</h3><p class="mudo" style="margin-top:0">Limites do distrito e dos postos administrativos (geoBoundaries) vêm embutidos. Carregue os limites das localidades ou versões oficiais (CENACARTA/INE) em Shapefile (.zip) ou GeoJSON. As escolas são localizadas pelas coordenadas da ficha da unidade.</p><div id="cf-mapas"><div class="vazio">A carregar camadas…</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn prim" id="mp-carregar">⬆ Carregar Camada (SHP/GeoJSON)</button><button class="btn" id="mp-loc">📍 Localizar Escolas no Mapa</button><button class="btn" id="mp-nome">Atribuir Postos pelo Nome</button><a class="btn" href="#/mapa">Abrir o Mapa</a></div></div>
     <div class="cartao"><h3>Sobre</h3><p><b>SGRH-Marávia</b> versão ${R.versao} – Sistema de Gestão de Recursos Humanos do Serviço Distrital de Educação, Juventude e Tecnologia de Marávia.<br>Desenvolvido por <b>Alberto Adélia Manhice</b>. Funciona sem Internet; os dados ficam no computador (pasta <kbd>${R.esc(R.estadoServidor.pastaDados || 'dados')}</kbd>).</p></div>`;
  const lerDocs = R.ligarConfigDocs(cfg);
  const logo = R.$('#cf-logo');
  logo.onchange = () => { const f = logo.files[0]; if (!f) return; if (f.size > 400 * 1024) return R.aviso('Use uma imagem com menos de 400 KB.', 'erro'); const fr = new FileReader(); fr.onload = () => { i.logotipo = fr.result; R.aviso('Logótipo carregado – grave a configuração.'); }; fr.readAsDataURL(f); };
  const lx = R.$('#cf-logo-x'); if (lx) lx.onclick = () => { i.logotipo = ''; R.aviso('Logótipo removido – grave a configuração.'); };
  const desenharMapas = async () => {
    const c = R.$('#cf-mapas'); if (!c) return;
    let m; try { m = await R.api('/api/mapas'); } catch (e) { c.innerHTML = '<div class="caixa-info aviso">Não foi possível ler as camadas.</div>'; return; }
    const org = m._origem || {}, nomes = { distrito: 'Distrito', postos: 'Postos administrativos', localidades: 'Localidades', escolas: 'Escolas (pontos)', contexto: 'Província (contexto)' };
    c.innerHTML = `<table class="tab"><thead><tr><th>Camada</th><th>Elementos</th><th>Origem</th><th></th></tr></thead><tbody>${Object.keys(nomes).map(n => { const g = m[n]; const nf = g && g.features ? g.features.length : 0; return `<tr><td><b>${nomes[n]}</b></td><td class="num">${nf || '–'}</td><td>${R.esc(org[n] || (nf ? '' : 'não carregada'))}</td><td>${org[n] === 'carregado pelo utilizador' ? `<button class="btn peq perigo" data-mx="${n}">Repor / Remover</button>` : ''}</td></tr>`; }).join('')}</tbody></table>`;
    c.querySelectorAll('[data-mx]').forEach(b => b.onclick = async () => { if (!await R.confirmar('Remover a camada carregada e voltar à embutida (se existir)?')) return; await R.api('/api/mapas/' + b.dataset.mx, { method: 'DELETE' }); R._camadas = null; desenharMapas(); });
  };
  desenharMapas();
  R.$('#mp-carregar').onclick = async () => { await R.carregarCamadaMapa(); R._camadas = null; desenharMapas(); };
  R.$('#mp-loc').onclick = () => R.localizarEscolas();
  R.$('#mp-nome').onclick = () => R.atribuirPostosPorNome();
  const tsLer = () => Array.from({ length: 21 }, (_, n) => [n + 1].concat(R.ESCALOES.map(e => { const v = R.$(`[data-n="${n + 1}"][data-e="${e}"]`).value; return v === '' ? '' : +v; })));
  R.$('#ts-exp').onclick = () => R.exportarModelo('tsu', true).catch(R.erro);
  R.$('#ts-rep').onclick = () => { Object.entries(R.TSU_2023).forEach(([n, o]) => R.ESCALOES.forEach(e => { const x = R.$(`[data-n="${n}"][data-e="${e}"]`); if (x) x.value = o[e]; })); R.aviso('Tabela do Decreto n.º 1/2023 reposta. Carregue em Gravar para guardar.', 'ok'); };
  R.$('#ts-imp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await R.importarModelo('tsu', f).catch(R.erro); };
  R.$('#ts-folha').onclick = () => { const obs = {}; R.dados.funcionarios.forEach(f => { const v = f.folhaSalario && f.folhaSalario.vencimentoBase; if (v && f.nivelTSU && f.escalaoTSU) { const k = f.nivelTSU + '|' + f.escalaoTSU; (obs[k] = obs[k] || {})[v] = (obs[k][v] || 0) + 1; } }); let n = 0; Object.entries(obs).forEach(([k, m]) => { const [nv, es] = k.split('|'); const v = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; const inp = R.$(`[data-n="${nv}"][data-e="${es}"]`); if (inp && inp.value === '') { inp.value = v; n++; } }); R.aviso(n ? n + ' células preenchidas com o vencimento mais frequente na folha (só as vazias). Confira e grave.' : 'Sem dados novos da folha (carregue as folhas e o enquadramento primeiro).', n ? 'ok' : ''); };
  R.$('#ts-previa').onclick = () => {
    let preenchidos = 0, alterados = 0, total = 0;
    for (let n = 1; n <= 21; n++) R.ESCALOES.forEach(e => { const inp = R.$(`[data-n="${n}"][data-e="${e}"]`); if (inp) { const v = +inp.value || 0; if (v > 0) preenchidos++; total += v; const atual = ts[n] && ts[n][e]; if (atual != null && +atual !== v) alterados++; } });
    const saida = R.$('#ts-previa-res');
    saida.style.display = 'block';
    saida.innerHTML = `<b>Pré-visualização antes de gravar</b>: ${preenchidos} células válidas, ${alterados} alteração(ões) face à configuração actual, total nominal das células ${R.num(total, 2)} MT. <span class="mudo">Confirme os níveis e escalões e carregue em «Gravar Configuração».</span>`;
  };
  R.$('#cf-grv').onclick = async () => {
    Object.assign(i, R.lerForm(R.$('#cf-inst')));
    Object.assign(cfg, R.lerForm(R.$('#cf-par')));
    cfg.feriados = R.$('#cf-fer').value.split(',').map(s => s.trim()).filter(s => /^\d{2}-\d{2}$/.test(s));
    const t = {}; R.$$('[data-n]').forEach(inp => { if (inp.value !== '') { (t[inp.dataset.n] = t[inp.dataset.n] || {})[inp.dataset.e] = +inp.value; } });
    cfg.tabelaSalarial = t; cfg.instituicao = i;
    cfg.docs = lerDocs();
    Object.assign(cfg, R.lerForm(R.$('#cf-seg'))); if (cfg.integracao) delete cfg.integracao.temToken;
    await R.gravarConfig(cfg); R.desenharMenu(); R.encaminhar();
  };
});

R.mudarSenha = async function (obrigatorio) {
  await R.modal({
    titulo: obrigatorio ? 'Defina uma nova palavra-passe' : 'Alterar a minha palavra-passe', largura: 'estreito',
    corpo: (obrigatorio ? '<div class="caixa-info aviso">A sua palavra-passe foi definida pelo Administrador. Escolha uma palavra-passe pessoal.</div>' : '') + R.form([{ k: 'actual', l: 'Palavra-passe actual', t: 'password', req: true, w: 6 }, { k: 'nova', l: 'Nova palavra-passe (mín. 8 caracteres)', t: 'password', req: true, w: 6 }, { k: 'nova2', l: 'Repita a nova palavra-passe', t: 'password', req: true, w: 6 }], {}),
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Alterar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; const d = R.lerForm(m); if (d.nova !== d.nova2) { R.aviso('As palavras-passe não coincidem.', 'erro'); return false; } await R.api('/api/senha', { method: 'POST', corpo: { actual: d.actual, nova: d.nova } }); R.aviso('Palavra-passe alterada.', 'ok'); } }]
  });
};

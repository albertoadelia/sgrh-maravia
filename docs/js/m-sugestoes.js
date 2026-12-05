/* SGRH-Marávia 2.0 – Sugestões dos utilizadores (enviadas pela ligação remota, com aviso por correio electrónico) */
'use strict';
R.TIPOS_SUG = ['Sugestão de melhoria', 'Erro / problema', 'Novo relatório ou funcionalidade', 'Correcção de dados', 'Outro'];
R.MODULOS_SUG = () => R.MENU.flatMap(([, l]) => l.map(i => i[2])).concat(['Geral']);

R.rota('/sugestoes', function (el) {
  const integ = R.cfg.integracao || {};
  const minhas = R.pode('editar') ? R.dados.sugestoes : R.dados.sugestoes.filter(s => s.criadoPor === (R.eu || {}).utilizador);
  const pend = R.dados.sugestoes.filter(s => !s.enviada).length;
  el.innerHTML = R.cabPagina('Sugestões', 'Proponha melhorias, comunique erros ou peça novos relatórios. As sugestões ficam registadas no sistema e, quando a ligação remota está activa, são enviadas para a folha de registo da Repartição e o responsável é notificado por correio electrónico.',
    `${R.pode('editar') && integ.activo ? `<button class="btn" id="sg-env">${R.ic('cloud-upload', 'p')} Enviar Pendentes (${pend})</button>` : ''}<button class="btn prim" id="sg-nova">${R.ic('lightbulb', 'p')} Nova Sugestão</button>`) +
    `<div class="grelha g4"><div class="kpi"><span class="ic-kpi">${R.ic('message-square-plus')}</span><span class="rot">Sugestões</span><span class="val">${minhas.length}</span><span class="sub">${R.pode('editar') ? 'de todos os utilizadores' : 'submetidas por si'}</span></div>
      <div class="kpi"><span class="ic-kpi">${R.ic('send')}</span><span class="rot">Enviadas</span><span class="val">${minhas.filter(s => s.enviada).length}</span><span class="sub">${integ.activo ? 'ligação activa' : 'ligação desactivada'}</span></div>
      <div class="kpi ${pend ? 'alerta' : ''}"><span class="ic-kpi">${R.ic('clock')}</span><span class="rot">Por enviar</span><span class="val">${minhas.filter(s => !s.enviada).length}</span><span class="sub">reenvio automático a cada 15 min</span></div>
      <div class="kpi"><span class="ic-kpi">${R.ic('check')}</span><span class="rot">Concluídas</span><span class="val">${minhas.filter(s => s.estado === 'Concluída').length}</span><span class="sub">resolvidas pela equipa</span></div></div>
    ${!integ.activo ? `<div class="caixa-info" style="margin-top:14px">A ligação remota ainda não está activa. ${R.pode('admin') ? 'Active-a em <a href="#/sincronizacao">Administração › Sincronização</a>.' : 'O Administrador pode activá-la; entretanto as sugestões ficam guardadas no sistema.'}</div>` : ''}
    <div class="cartao" style="margin-top:16px"><div id="t-sg"></div></div>`;
  R.tabela(R.$('#t-sg'), {
    linhas: minhas, nomeExport: 'Sugestões', ord: 0, dir: -1, cols: [
      { l: 'Data', v: s => s.criadoEm, f: s => R.fdh(s.criadoEm) }, { l: 'Título', k: 'titulo', f: s => `<b>${R.esc(s.titulo)}</b><br><small>${R.esc((s.descricao || '').slice(0, 120))}</small>` },
      { l: 'Tipo', k: 'tipo' }, { l: 'Módulo', k: 'modulo' }, { l: 'Prioridade', k: 'prioridade' }, { l: 'Autor', v: s => s.nome || s.criadoPor },
      { l: 'Estado', v: s => s.estado || 'Recebida', f: s => `<span class="etiqueta ${s.estado === 'Concluída' ? 'verde' : s.estado === 'Rejeitada' ? 'verm' : 'azul'}">${R.esc(s.estado || 'Recebida')}</span>` },
      { l: 'Envio', v: s => s.enviada ? 'Enviada' : 'Pendente', f: s => s.enviada ? `<span class="etiqueta verde" title="${R.fdh(s.enviadaEm)}">${R.ic('check', 'p')} enviada</span>` : `<span class="etiqueta lar" title="${R.esc(s.erroEnvio || '')}">pendente</span>` }],
    aoClicar: id => R.editarSugestao(R.porId('sugestoes', id))
  });
  R.$('#sg-nova').onclick = () => R.editarSugestao({});
  const e = R.$('#sg-env'); if (e) e.onclick = async () => { try { const r = await R.api('/api/integracao/enviar', { method: 'POST' }); R.aviso(r.enviadas + ' sugestão(ões) enviada(s).', 'ok'); } catch (er) { R.erro(er); } await R.carregarTudo(); R.encaminhar(); };
});

R.editarSugestao = async function (s) {
  const eu = R.eu || {};
  s = Object.assign({ tipo: 'Sugestão de melhoria', prioridade: 'Normal', nome: eu.nome || '', email: eu.email || '', modulo: 'Geral' }, s);
  const meu = !s.id || s.criadoPor === eu.utilizador;
  const campos = [{ k: 'titulo', l: 'Título', req: true, w: 4 }, { k: 'tipo', l: 'Tipo', t: 'select', op: R.TIPOS_SUG, w: 2 }, { k: 'modulo', l: 'Módulo', t: 'select', op: R.MODULOS_SUG, w: 2 }, { k: 'prioridade', l: 'Prioridade', t: 'select', op: ['Baixa', 'Normal', 'Alta', 'Urgente'], w: 2 },
  { k: 'nome', l: 'O seu nome', w: 2 }, { k: 'descricao', l: 'Descrição (o que acontece, o que propõe, exemplo)', t: 'textarea', linhas: 6, req: true, w: 6 }, { k: 'email', l: 'Correio electrónico para resposta (opcional)', t: 'email', w: 4 }];
  if (R.pode('editar')) campos.push({ k: 'estado', l: 'Estado do tratamento', t: 'select', op: ['Recebida', 'Em análise', 'Planeada', 'Concluída', 'Rejeitada'], w: 2 }, { k: 'resposta', l: 'Resposta / notas da equipa', t: 'textarea', w: 6 });
  const r = await R.modal({
    titulo: s.id ? 'Sugestão' : 'Nova sugestão', largura: 'largo', corpo: R.form(campos, s) + (s.id ? `<p class="mudo">Submetida por ${R.esc(s.criadoPor || '')} em ${R.fdh(s.criadoEm)}${s.enviada ? ' · enviada em ' + R.fdh(s.enviadaEm) : ''}${s.erroEnvio ? ' · último erro de envio: ' + R.esc(s.erroEnvio) : ''}</p>` : ''),
    botoes: [s.id && (meu || R.pode('editar')) ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (await R.confirmar('Eliminar esta sugestão?')) { await R.eliminar('sugestoes', s.id); return 'x'; } return false; } } : null, { l: 'Cancelar', v: null },
    (meu || R.pode('editar')) ? { l: s.id ? 'Gravar' : 'Submeter', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; const d = R.lerForm(m, s); if (!s.id) { d.enviada = false; d.estado = 'Recebida'; } await R.gravar('sugestoes', d, true); R.aviso(s.id ? 'Sugestão actualizada.' : 'Obrigado! A sugestão foi registada' + ((R.cfg.integracao || {}).activo ? ' e será enviada à equipa.' : '.'), 'ok'); } } : null]
  });
  if (r) { setTimeout(async () => { try { await R.carregarTudo(); R.encaminhar(); } catch (e) { } }, 1500); R.encaminhar(); }
};


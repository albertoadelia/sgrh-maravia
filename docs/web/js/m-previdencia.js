/* SGRH-Marávia 2.2 – Previdência Social (informação reservada). Autor: Alberto Adélia Manhice
   Quem vê os processos: o Chefe da Repartição de RH (Administrador) e quem tiver o acesso «Previdência
   Social» (técnico da Previdência Social). Os casos confidenciais de saúde (ex.: HIV/SIDA) só são vistos
   por quem tiver o acesso «Casos confidenciais» (gestor financeiro, ponto focal) e pelo Administrador.
   Todos os utilizadores vêem apenas as contagens – nunca os nomes. A regra é aplicada no servidor. */
'use strict';

R.TIPOS_PREV = ['Processo de aposentação', 'Fixação / revisão de pensão', 'Pensão de sobrevivência', 'Pensão de invalidez', 'Subsídio por morte', 'Subsídio de funeral', 'Junta de saúde', 'Licença por doença prolongada', 'Acidente em serviço / doença profissional', 'Contagem de tempo de serviço', 'Assistência médica e medicamentosa', 'Abono de família', 'Outro'];
R.ESTADOS_PREV = ['Em preparação', 'Submetido', 'Em análise', 'Deferido', 'Indeferido', 'Concluído', 'Arquivado'];

R.rota('/previdencia', async function (el) {
  const pode = R.pode('previdencia'), conf = R.temAcesso('confidencial');
  let res = { total: 0, confidenciais: 0, abertos: 0, porTipo: {}, porEstado: {}, porAno: {} };
  try { res = await R.api('/api/previdencia/resumo'); } catch (e) { }
  const lista = pode ? R.dados.previdencia || [] : [];
  el.innerHTML = R.cabPagina('Previdência Social', 'Processos de aposentação, pensões, subsídios, juntas de saúde e acidentes em serviço. Informação reservada: os nomes e pormenores só são visíveis a quem tem o acesso concedido pelo Chefe da Repartição de RH.',
    pode ? '<button class="btn prim" id="pv-novo">＋ Novo Processo</button>' : '') +
    `<div class="grelha g4"><div class="kpi"><span class="ic-kpi">${R.ic('shield-plus')}</span><span class="rot">Processos registados</span><span class="val">${res.total}</span></div>
      <div class="kpi"><span class="rot">Em curso</span><span class="val">${res.abertos}</span><span class="sub">${R.pct(res.abertos, res.total)} do total</span></div>
      <div class="kpi"><span class="rot">Casos confidenciais</span><span class="val">${res.confidenciais}</span><span class="sub">só a contagem é pública</span></div>
      <div class="kpi"><span class="rot">Este ano</span><span class="val">${(res.porAno || {})[String(new Date().getFullYear())] || 0}</span></div></div>
     <div class="grelha g2" style="margin-top:16px"><div class="cartao"><h3>Por Tipo de Processo</h3><div class="graf"><canvas id="pv-g1"></canvas></div></div><div class="cartao"><h3>Por Estado</h3><div class="graf"><canvas id="pv-g2"></canvas></div></div></div>
     ${pode ? `<div class="cartao"><h3>${R.ic('lock-keyhole', 'p')} Processos (Informação Reservada)</h3>${!conf ? '<p class="mudo" style="margin-top:0">Os casos confidenciais de saúde não aparecem nesta lista (não tem esse acesso).</p>' : ''}<div id="pv-t"></div></div>`
      : '<div class="caixa-info">Não tem acesso aos processos individuais da Previdência Social. Para consultar um processo, contacte o técnico da Previdência Social ou o Chefe da Repartição de RH.</div>'}`;
  const ord = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]);
  const t = ord(res.porTipo), e = ord(res.porEstado);
  if (t.length) R.grafico(R.$('#pv-g1'), { type: 'bar', data: { labels: t.map(x => x[0]), datasets: [{ label: 'Processos', data: t.map(x => x[1]), backgroundColor: R.CORES[0] }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, maintainAspectRatio: false, scales: { x: { ticks: { precision: 0 } } } } });
  else R.$('#pv-g1').parentNode.innerHTML = '<div class="vazio">Sem processos registados.</div>';
  if (e.length) R.grafico(R.$('#pv-g2'), { type: 'doughnut', data: { labels: e.map(x => x[0]), datasets: [{ data: e.map(x => x[1]), backgroundColor: R.CORES }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'right' } } } });
  else R.$('#pv-g2').parentNode.innerHTML = '<div class="vazio">–</div>';
  if (!pode) return;
  R.tabela(R.$('#pv-t'), {
    linhas: lista, nomeExport: 'Processos da Previdência Social', ord: 0, dir: -1,
    cols: [{ l: 'Data', v: x => x.data || '', f: x => R.fd(x.data) }, { l: 'Funcionário', v: x => (R.porId('funcionarios', x.funcionarioId) || {}).nome || x.funcionarioNome || '' },
      { l: 'Tipo', f: x => `${x.confidencial ? `<span class="etiqueta verm">${R.ic('lock-keyhole', 'p')} confidencial</span> ` : ''}${R.esc(x.tipo || '')}`, v: x => x.tipo },
      { l: 'N.º do processo', k: 'numero' }, { l: 'Estado', f: x => `<span class="etiqueta ${/Conclu|Deferido/.test(x.estado) ? 'verde' : /Indefer/.test(x.estado) ? 'verm' : 'lar'}">${R.esc(x.estado || 'Em preparação')}</span>`, v: x => x.estado },
      { l: 'Próximo passo', v: x => x.proximoPasso || '' }, { l: 'Prazo', v: x => x.prazo || '', f: x => x.prazo ? `${R.fd(x.prazo)} ${R.diasAte(x.prazo) < 0 && !/Conclu|Arquiv/.test(x.estado) ? '<span class="etiqueta verm">atrasado</span>' : ''}` : '' }],
    aoClicar: id => R.editarPrevidencia(R.porId('previdencia', id))
  });
  R.$('#pv-novo').onclick = () => R.editarPrevidencia({ data: R.hoje(), estado: 'Em preparação' });
});

R.editarPrevidencia = async function (x, fixo) {
  if (!R.pode('previdencia')) return R.aviso('Sem acesso à Previdência Social.', 'erro');
  const conf = R.temAcesso('confidencial');
  const campos = [
    { k: 'funcionarioId', l: 'Funcionário', t: 'func', req: true, w: 4 }, { k: 'data', l: 'Data de abertura', t: 'date', req: true, w: 2 },
    { k: 'tipo', l: 'Tipo de processo', t: 'select', op: R.TIPOS_PREV, req: true, w: 3 }, { k: 'numero', l: 'N.º do processo / referência', w: 3 },
    { k: 'estado', l: 'Estado', t: 'select', op: R.ESTADOS_PREV, w: 2 }, { k: 'entidade', l: 'Entidade onde corre', t: 'datalist', op: ['SDEJT Marávia', 'Governo do Distrito', 'DPE Tete', 'DPPF Tete', 'Tribunal Administrativo', 'Ministério da Economia e Finanças', 'Junta Provincial de Saúde'], w: 2 }, { k: 'prazo', l: 'Prazo / próxima data', t: 'date', w: 2 },
    { k: 'proximoPasso', l: 'Próximo passo', w: 6 }, { k: 'descricao', l: 'Descrição e diligências', t: 'textarea', linhas: 4, w: 6 },
    { k: 'valor', l: 'Valor (MT), se aplicável', t: 'number', w: 2 }, { k: 'beneficiario', l: 'Beneficiário (pensões de sobrevivência)', w: 4 },
    conf ? { k: 'confidencial', l: 'Caso confidencial de saúde (só visível a quem tem o acesso «Casos confidenciais»)', t: 'check', w: 6 } : null
  ].filter(Boolean);
  const r = await R.modal({
    titulo: x && x.id ? 'Processo da Previdência Social' : 'Novo processo da Previdência Social', largura: 'largo',
    corpo: `<div class="caixa-info" style="margin-top:0">${R.ic('lock-keyhole', 'p')} Informação reservada. Não partilhe nem imprima sem necessidade.</div>${R.form(campos, Object.assign({}, x, fixo || {}))}
      <div class="form"><div class="campo w6"><label>Anexar documento digitalizado (PDF ou imagem)</label><input type="file" id="pv-fic" accept=".pdf,image/*"></div></div>
      ${x && x.id ? R.anexosPrevidencia(x) : ''}`,
    aoAbrir: m => R.ligarEscolhaFunc(m),
    botoes: [x && x.id ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (!await R.confirmar('Eliminar este processo?')) return false; await R.eliminar('previdencia', x.id); return 'x'; } } : null, { l: 'Cancelar', v: null }, {
      l: 'Gravar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m)) return false;
        const d = R.lerForm(m, x || {});
        const g = await R.gravar('previdencia', d);
        const fic = m.querySelector('#pv-fic').files[0];
        if (fic) {
          const a = await R.enviarFicheiro('/api/anexos/' + d.funcionarioId, { ficheiro: fic, categoria: d.confidencial ? 'Saúde (confidencial)' : 'Previdência social', descricao: d.tipo + (d.numero ? ' – ' + d.numero : '') + ' [' + g.id + ']' });
          R.dados.anexos.push(a); R.reindexar('anexos');
        }
      }
    }].filter(Boolean)
  });
  if (r) R.encaminhar();
};
R.anexosPrevidencia = x => {
  const l = (R.dados.anexos || []).filter(a => a.funcionarioId === x.funcionarioId && /Previdência social|Saúde \(confidencial\)/.test(a.categoria || '') && String(a.descricao || '').includes('[' + x.id + ']'));
  return l.length ? `<h4>Documentos anexados</h4><ul class="lista-simples">${l.map(a => `<li><a href="/anexos/${R.esc(a.ficheiro)}" target="_blank">${R.ic('paperclip', 'p')} ${R.esc(a.nome || a.descricao)}</a> <small class="mudo">${R.fd((a.criadoEm || '').slice(0, 10))}</small></li>`).join('')}</ul>` : '';
};

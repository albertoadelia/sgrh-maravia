/* SGRH-Marávia 2.0 – Expediente e tramitação de processos administrativos (relatório técnico, secção 4.2) */
'use strict';
R.ESTAGIOS = ['Recepção', 'Em análise', 'Parecer técnico', 'Despacho superior', 'Cabimento orçamental', 'Tribunal Administrativo', 'Devolvido para correcção', 'Concluído', 'Arquivado'];
R.ESPECIES = ['Nomeação / provimento', 'Progressão', 'Promoção', 'Mudança de carreira', 'Transferência', 'Aposentação', 'Pensão de sobrevivência', 'Licença', 'Junta de saúde', 'Comissão de serviço', 'Contratação', 'Rescisão de contrato', 'Processo disciplinar', 'Reclamação / recurso', 'Declaração / certidão', 'Correspondência', 'Outro'];

R.rota('/tramitacao', function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">Esta área está reservada à equipa de Recursos Humanos.</div>'; return; }
  const st = R.estado.tram = R.estado.tram || { vista: 'quadro', q: '', esp: '', mostrarConcl: false };
  const lim = +R.cfg.diasProcessoParado || 15;
  const diasNoEstagio = p => { const u = (p.historico || []).slice(-1)[0]; return -R.diasAte((u && u.data) || p.dataEntrada) || 0; };
  const ps = R.dados.processos.filter(p => (st.mostrarConcl || !['Concluído', 'Arquivado'].includes(p.estagio)) && (!st.esp || p.especie === st.esp) && (!st.q || R.semAcento([p.nOrdem, p.nProcesso, p.especie, p.assunto, p.responsavel, (R.porId('funcionarios', p.funcionarioId) || {}).nome].join(' ')).includes(R.semAcento(st.q))));
  const abertos = R.dados.processos.filter(p => !['Concluído', 'Arquivado'].includes(p.estagio));
  el.innerHTML = R.cabPagina('Expediente e Tramitação', `Entrada e circulação de processos (nomeações, progressões, aposentações, licenças…): número de ordem, estágio, responsável, datas de passagem e pendências. Alerta quando um processo fica parado mais de ${lim} dias.`, R.pode('editar') ? '<button class="btn prim" id="tr-novo">＋ Registar Entrada</button>' : '') +
    `<div class="grelha g4"><div class="kpi"><span class="ic-kpi">${R.ic('clipboard-list')}</span><span class="rot">Em curso</span><span class="val">${abertos.length}</span></div>
     <div class="kpi ${abertos.filter(p => diasNoEstagio(p) > lim).length ? 'alerta' : ''}"><span class="ic-kpi">${R.ic('triangle-alert')}</span><span class="rot">Parados &gt; ${lim} dias</span><span class="val">${abertos.filter(p => diasNoEstagio(p) > lim).length}</span></div>
     <div class="kpi"><span class="ic-kpi">${R.ic('building-2')}</span><span class="rot">No Tribunal Administrativo</span><span class="val">${abertos.filter(p => p.estagio === 'Tribunal Administrativo').length}</span></div>
     <div class="kpi"><span class="ic-kpi">${R.ic('check')}</span><span class="rot">Concluídos este ano</span><span class="val">${R.dados.processos.filter(p => p.estagio === 'Concluído' && (p.dataConclusao || '').startsWith(String(new Date().getFullYear()))).length}</span></div></div>
    <div class="cartao" style="margin-top:16px"><div class="barra-filtros"><label style="flex:1">Pesquisa<input id="tr-q" type="search" value="${R.esc(st.q)}"></label><label>Espécie<select id="tr-esp"><option value="">Todas</option>${R.ESPECIES.map(e => `<option ${e === st.esp ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
     <label style="flex-direction:row;align-items:center;gap:6px;padding-bottom:9px"><input type="checkbox" id="tr-c" ${st.mostrarConcl ? 'checked' : ''}> incluir concluídos</label>
     <div class="pill-sel" style="margin-left:auto"><button class="btn peq ${st.vista === 'quadro' ? 'prim' : ''}" data-v="quadro">Quadro</button><button class="btn peq ${st.vista === 'lista' ? 'prim' : ''}" data-v="lista">Lista</button></div></div><div id="tr-corpo"></div></div>`;
  R.$('#tr-q').oninput = e => { st.q = e.target.value; clearTimeout(R._trT); R._trT = setTimeout(() => R.encaminhar(), 350); };
  R.$('#tr-esp').onchange = e => { st.esp = e.target.value; R.encaminhar(); };
  R.$('#tr-c').onchange = e => { st.mostrarConcl = e.target.checked; R.encaminhar(); };
  R.$$('[data-v]').forEach(b => b.onclick = () => { st.vista = b.dataset.v; R.encaminhar(); });
  const c = R.$('#tr-corpo');
  // 2.14.1 (pedido 53): a página vazia explica como começar
  const explicacaoVazia = ps.length ? '' : `<div class="caixa-info">Esta página é o «mapa» de circulação dos processos físicos (expediente). Para começar: clique em «Registar Entrada», escolha a espécie (nomeação, progressão, aposentação, licença…) e quem deu entrada; o processo passa de estágio em estágio (Recepção → Análise → Despacho → Concluído) à medida que circula e os parados mais de ${lim} dias ficam assinalados. As espécies e os estágios configuram-se em Configuração › Processos.</div>`;
  if (st.vista === 'quadro') {
    const est = R.ESTAGIOS.filter(e => st.mostrarConcl || !['Concluído', 'Arquivado'].includes(e));
    c.innerHTML = `<div class="quadro-kanban">${est.map(e => { const l = ps.filter(p => (p.estagio || 'Recepção') === e); return `<div class="coluna-kanban"><h4>${e}<span class="etiqueta">${l.length}</span></h4>${l.map(p => { const d = diasNoEstagio(p); const f = R.porId('funcionarios', p.funcionarioId); return `<div class="cartao-kanban ${d > lim ? 'parado' : ''}" data-id="${p.id}"><b>N.º ${R.esc(p.nOrdem || '')} · ${R.esc(p.especie)}</b><br>${R.esc(f ? f.nome : p.assunto || '')}<br><small class="mudo">${R.esc(p.responsavel || 'sem responsável')} · ${d} dia(s) neste estágio</small></div>`; }).join('')}</div>`; }).join('')}</div>`;
    c.querySelectorAll('[data-id]').forEach(x => x.onclick = () => R.editarProcesso(R.porId('processos', x.dataset.id)));
  } else {
    R.tabela(c, { linhas: ps, nomeExport: 'Expediente', ord: 0, dir: -1, cols: [{ l: 'N.º ordem', k: 'nOrdem', v: p => +p.nOrdem || 0 }, { l: 'N.º processo', k: 'nProcesso' }, { l: 'Espécie', k: 'especie' }, { l: 'Funcionário / assunto', v: p => (R.porId('funcionarios', p.funcionarioId) || {}).nome || p.assunto || '' }, { l: 'Entrada', v: p => p.dataEntrada, f: p => R.fd(p.dataEntrada) }, { l: 'Estágio', k: 'estagio' }, { l: 'Responsável', k: 'responsavel' }, { l: 'Dias no estágio', num: true, v: diasNoEstagio, f: p => { const d = diasNoEstagio(p); return d > lim && !['Concluído', 'Arquivado'].includes(p.estagio) ? `<span class="etiqueta lar">${d}</span>` : d; } }, { l: 'Pendências', k: 'pendencias' }], aoClicar: id => R.editarProcesso(R.porId('processos', id)) });
  }
  if (explicacaoVazia) c.insertAdjacentHTML('afterbegin', explicacaoVazia);
  const n = R.$('#tr-novo'); if (n) n.onclick = () => R.editarProcesso({});
});

R.editarProcesso = async function (p) {
  const novo = !p.id;
  if (novo) { const ano = new Date().getFullYear(); const n = R.dados.processos.filter(x => (x.dataEntrada || '').startsWith(ano)).reduce((m, x) => Math.max(m, +x.nOrdem || 0), 0) + 1; p = { nOrdem: n, dataEntrada: R.hoje(), estagio: 'Recepção', historico: [], responsavel: (R.eu || {}).nome || '' }; }
  p = JSON.parse(JSON.stringify(p));
  const campos = [{ k: 'nOrdem', l: 'N.º de ordem', t: 'number', w: 1 }, { k: 'nProcesso', l: 'N.º do processo / ofício', w: 2 }, { k: 'especie', l: 'Espécie', t: 'select', op: R.ESPECIES, req: true, w: 3 }, { k: 'dataEntrada', l: 'Data de entrada', t: 'date', req: true, w: 2 }, { k: 'proveniencia', l: 'Proveniência', t: 'datalist', op: ['Escola', 'Funcionário (requerimento)', 'DPE Tete', 'Secretaria Distrital', 'Tribunal Administrativo', 'Outro'], w: 2 },
  { k: 'funcionarioId', l: 'Funcionário (se aplicável)', t: 'func', w: 4 }, { k: 'assunto', l: 'Assunto', w: 4 }, { k: 'responsavel', l: 'Responsável actual', t: 'datalist', op: () => R.uniq(R.dados.utilizadores.map(u => u.nome).concat(R.dados.processos.map(x => x.responsavel))), w: 2 },
  { k: 'pendencias', l: 'Pendências', w: 4 }, { k: 'dataConclusao', l: 'Data de conclusão', t: 'date', w: 1 }, { k: 'dataSaidaGabinete', l: 'Saída do gabinete', t: 'date', w: 1 }, { k: 'observacoes', l: 'Observações', t: 'textarea', w: 6 }];
  const r = await R.modal({
    titulo: novo ? 'Registar entrada de expediente' : 'Processo n.º ' + (p.nOrdem || ''), largura: 'mlargo',
    corpo: `${R.form(campos, p)}<fieldset style="margin-top:14px"><legend>Tramitação</legend><div class="form"><div class="campo w2"><label>Estágio actual</label><select id="pr-est">${R.ESTAGIOS.map(e => `<option ${e === p.estagio ? 'selected' : ''}>${e}</option>`).join('')}</select></div><div class="campo w2"><label>Data da passagem</label><input type="date" id="pr-dt" value="${R.hoje()}"></div><div class="campo w4"><label>Nota da passagem</label><input id="pr-nota" placeholder="Ex.: enviado para parecer da Repartição"></div></div>
      <div class="linha-tempo" style="margin-top:12px">${(p.historico || []).slice().reverse().map(h => `<div class="ev"><span class="ponto">${R.ic('arrow-right')}</span><b>${R.esc(h.estagio)}</b><small>${R.fd(h.data)} · ${R.esc(h.utilizador || '')}${h.responsavel ? ' · ' + R.esc(h.responsavel) : ''}</small><div>${R.esc(h.nota || '')}</div></div>`).join('') || '<p class="mudo">Ainda sem passagens registadas.</p>'}</div></fieldset>`,
    aoAbrir: m => R.ligarEscolhaFunc(m),
    botoes: [!novo && R.pode('editar') ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (await R.confirmar('Eliminar este registo de expediente?')) { await R.eliminar('processos', p.id); return 'x'; } return false; } } : null, { l: 'Fechar', v: null },
    R.pode('editar') ? {
      l: 'Gravar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m.querySelector('.form'))) return false;
        const d = R.lerForm(m.querySelector('.form'), p);
        const est = m.querySelector('#pr-est').value, dt = m.querySelector('#pr-dt').value || R.hoje(), nota = m.querySelector('#pr-nota').value;
        if (novo || est !== p.estagio || nota) d.historico = (p.historico || []).concat([{ estagio: est, data: dt, nota, responsavel: d.responsavel, utilizador: (R.eu || {}).utilizador }]);
        d.estagio = est;
        if (est === 'Concluído' && !d.dataConclusao) d.dataConclusao = dt;
        await R.gravar('processos', d);
      }
    } : null]
  });
  if (r) R.encaminhar();
};

/* SGRH-Marávia – Progressão, promoção, enquadramento na TSU e aposentações */
'use strict';

R.rota('/carreira', function (el) {
  const st = R.estado.carreira = R.estado.carreira || { sep: 'eleg', car: '', un: '' };
  el.innerHTML = R.cabPagina('Progressão, Promoção e Carreiras', 'Regulamento do Subsistema de Carreiras e Remuneração (Decreto n.º 36/2025): níveis salariais 1 a 21, escalões A, B e C, avaliação de potencial e listas classificativas.', '') +
    `<div class="separadores">${[['eleg', 'Elegibilidade'], ['lista', 'Lista classificativa (Anexo IV)'], ['tsu', 'Enquadramento na TSU em lote'], ['mudanca', 'Mudança de Carreira'], ['impacto', 'Impacto orçamental'], ['tabela', 'Carreiras do SCR']].map(([k, l]) => `<a data-s="${k}" class="${st.sep === k ? 'activo' : ''}">${l}</a>`).join('')}</div><div id="car-corpo"></div>`;
  R.$$('[data-s]').forEach(a => a.onclick = () => { st.sep = a.dataset.s; R.encaminhar(); });
  const c = R.$('#car-corpo');
  const fs = R.dados.funcionarios.filter(R.activo);
  if (st.sep === 'eleg') {
    const linhas = fs.map(f => ({ id: f.id, f, e: R.elegibilidade(f), p: R.potencial(f) }));
    const prog = linhas.filter(l => l.e.progressao && l.e.progressao.possivel), prom = linhas.filter(l => l.e.promocao && l.e.promocao.possivel), mud = linhas.filter(l => l.e.mudanca), sem = linhas.filter(l => !l.f.nivelTSU || !l.f.escalaoTSU);
    c.innerHTML = `<div class="grelha g4"><div class="kpi"><span class="rot">Progressão (tempo cumprido)</span><span class="val">${prog.length}</span><span class="sub">${prog.filter(l => l.e.progressao.avaliacaoOk).length} também com avaliação ≥ Bom</span></div>
      <div class="kpi"><span class="rot">Promoção (tempo cumprido)</span><span class="val">${prom.length}</span><span class="sub">${prom.filter(l => l.e.promocao.avaliacaoOk).length} com ≥ Muito Bom em 3 anos</span></div>
      <div class="kpi"><span class="rot">Candidatos a mudança de carreira</span><span class="val">${mud.length}</span><span class="sub">habilitação acima da carreira</span></div>
      <div class="kpi ${sem.length ? 'alerta' : ''}"><span class="rot">Sem enquadramento TSU</span><span class="val">${sem.length}</span><span class="sub">use o separador «Enquadramento»</span></div></div>
      <div class="caixa-info" style="margin-top:14px">Requisitos – <b>progressão</b> (art. 11): 2 anos no escalão, avaliação ≥ Bom nos últimos 2 anos, avaliação de potencial e cabimento; produz efeitos com a anotação do TA e deve ser processada oficiosamente. <b>Promoção</b> (art. 10): 2 anos no último escalão, ≥ Muito Bom nos últimos 3 anos, concurso e cabimento. <b>Mudança de carreira</b> (art. 20): nova habilitação, experiência, concurso, ≥ Bom em 2 anos, vaga e cabimento.</div>
      <div class="cartao"><div class="barra-filtros"><label>Mostrar<select id="e-tipo"><option value="prog">Elegíveis para progressão</option><option value="prom">Elegíveis para promoção</option><option value="mud">Candidatos a mudança de carreira</option><option value="sem">Sem enquadramento TSU</option></select></label></div><div id="t-eleg"></div></div>`;
    const tipo = R.$('#e-tipo'); tipo.value = st.etipo || 'prog';
    const mostrar = () => {
      st.etipo = tipo.value;
      const l = { prog, prom, mud, sem }[tipo.value];
      R.tabela(R.$('#t-eleg'), {
        linhas: l, nomeExport: 'Elegibilidade ' + tipo.options[tipo.selectedIndex].text, cols: [{ l: 'Nome', v: x => x.f.nome }, { l: 'Carreira', v: x => x.f.carreira }, { l: 'Nível/Esc.', v: x => R.nivelEsc(x.f) || R.classeAntiga(x.f) }, { l: 'Tempo no escalão', v: x => x.p.tEsc != null ? Math.round(x.p.tEsc * 10) / 10 : '', f: x => R.tempoTexto(x.p.tEsc) }, { l: 'Proposta', v: x => tipo.value === 'prog' ? x.e.progressao.de + ' → ' + x.e.progressao.para : tipo.value === 'prom' ? x.e.promocao.de + ' → ' + x.e.promocao.para : tipo.value === 'mud' ? '→ ' + x.e.mudanca.alvo : '' }, { l: 'Avaliação', v: x => { const o = tipo.value === 'prog' ? x.e.progressao : tipo.value === 'prom' ? x.e.promocao : x.e.mudanca; return o ? (o.avaliacaoOk ? 'Cumprida' : 'Por confirmar') : ''; }, f: x => { const o = tipo.value === 'prog' ? x.e.progressao : tipo.value === 'prom' ? x.e.promocao : x.e.mudanca; return o ? (o.avaliacaoOk ? '<span class="etiqueta verde">Cumprida</span>' : '<span class="etiqueta lar">Por confirmar</span>') : ''; } }, { l: 'Potencial (pontos)', num: true, v: x => x.p.total }, { l: 'Local', v: x => R.local(x.f) }],
        aoClicar: id => R.irPara('#/funcionario/' + id + '/carreira')
      });
    };
    tipo.onchange = mostrar; mostrar();
  } else if (st.sep === 'lista') {
    const grupos = R.uniq(fs.filter(f => f.nivelTSU && f.escalaoTSU && f.escalaoTSU !== 'C').map(f => f.carreira + '|' + f.nivelTSU + '|' + f.escalaoTSU));
    c.innerHTML = `<div class="cartao"><div class="barra-filtros"><label>Carreira, nível e escalão<select id="l-grupo" style="min-width:320px"><option value="">– escolha –</option>${grupos.map(g => { const [a, b, e] = g.split('|'); return `<option value="${R.esc(g)}">${R.esc(a)} – nível ${b}, escalão ${e}</option>`; }).join('')}</select></label>
      <label>Data de referência<input type="date" id="l-ref" value="${R.hoje()}"></label><label style="flex-direction:row;align-items:center;gap:6px;padding-bottom:9px;font-size:13px;color:var(--tinta-2)"><input type="checkbox" id="l-todos" style="min-width:0;width:auto"> incluir quem ainda não cumpre o tempo</label></div>
      <div id="l-corpo"><div class="vazio">${grupos.length ? 'Escolha um grupo para gerar a lista classificativa provisória.' : 'Ainda não há funcionários enquadrados na TSU (nível e escalão).'}</div></div></div>
      <div class="cartao"><h3>Listas Aprovadas</h3><div id="l-aprov"></div></div>`;
    const gerar = () => {
      const g = R.$('#l-grupo').value; if (!g) return; const [car, niv, esc] = g.split('|'); const ref = R.$('#l-ref').value || R.hoje();
      let l = fs.filter(f => f.carreira === car && String(f.nivelTSU) === niv && f.escalaoTSU === esc).map(f => ({ id: f.id, f, p: R.potencial(f, ref), e: R.elegibilidade(f) }));
      if (!R.$('#l-todos').checked) l = l.filter(x => x.p.tEsc != null && x.p.tEsc >= R.cfg.anosMinEscalao);
      l.sort((a, b) => b.p.total - a.p.total || (b.p.tEsc || 0) - (a.p.tEsc || 0));
      const html = `<table class="simples"><thead><tr><th>N.º</th><th>Cód. func.</th><th>Nome</th><th class="num">Adm. Púb.</th><th class="num">Carreira</th><th class="num">Escalão</th><th class="num">Hab. académica</th><th class="num">Form. não formal</th><th class="num">Aval. desempenho</th><th class="num">Total</th></tr></thead><tbody>${l.map((x, i) => `<tr><td>${i + 1}</td><td>${R.esc(x.f.cracha || x.f.nProcesso || '')}</td><td>${R.esc(x.f.nome)}${x.e.progressao && !x.e.progressao.avaliacaoOk ? ' <small style="color:#b86200">(avaliação por confirmar)</small>' : ''}</td><td class="num">${x.p.ap}</td><td class="num">${x.p.carreira}</td><td class="num">${x.p.escalao}</td><td class="num">${x.p.hab}</td><td class="num">${x.p.formacao}</td><td class="num">${x.p.desempenho}</td><td class="num"><b>${x.p.total}</b></td></tr>`).join('')}</tbody></table>`;
      const cab = R.cabecalhoDoc('LISTA CLASSIFICATIVA DE PROGRESSÃO (PROVISÓRIA)') + `<p><b>Modelo de Avaliação de Potencial</b> – Anexo IV do Decreto n.º 36/2025<br>Local de trabalho: ${R.esc((R.cfg.instituicao || {}).servico || '')} · Carreira profissional: <b>${R.esc(car)}</b> · Nível salarial: <b>${niv}</b> · Escalão: <b>${esc}</b> · Data de referência: ${R.fd(ref)}</p>`;
      const rod = `<p class="peq">Prazo de reclamação: 10 dias a contar da afixação (art. 17). Sem reclamação, a lista torna-se definitiva 30 dias após a afixação (art. 18). Validade da lista: 2 anos (art. 19).</p><div class="assin">${R.esc((R.cfg.instituicao || {}).cargoChefeRH || 'O Responsável pelos Recursos Humanos')}<br><br>_____________________________<br>${R.esc((R.cfg.instituicao || {}).chefeRH || '')}</div>`;
      R.$('#l-corpo').innerHTML = (l.length ? html : '<div class="vazio">Nenhum funcionário neste grupo cumpre o tempo mínimo no escalão.</div>') + `<div class="accoes" style="margin-top:10px"><button class="btn" id="l-imp">🖨 Imprimir para Afixação</button><button class="btn" id="l-xls">⬇ Excel</button>${R.pode('editar') ? '<button class="btn prim" id="l-grv">Registar Lista</button>' : ''}</div>`;
      R.$('#l-imp').onclick = () => R.imprimir(cab + html + rod, 'Lista classificativa ' + car + ' ' + niv + esc, true);
      R.$('#l-xls').onclick = () => R.exportarExcel('Lista classificativa ' + car + ' ' + niv + esc, [{ nome: 'Lista', linhas: [['N.º', 'Cód. func.', 'Nome', 'Adm. Púb.', 'Carreira', 'Escalão', 'Hab. académica', 'Form. não formal', 'Aval. desempenho', 'Total']].concat(l.map((x, i) => [i + 1, x.f.cracha || x.f.nProcesso || '', x.f.nome, x.p.ap, x.p.carreira, x.p.escalao, x.p.hab, x.p.formacao, x.p.desempenho, x.p.total])) }]);
      const gr = R.$('#l-grv'); if (gr) gr.onclick = async () => { await R.gravar('potencial', { titulo: `Lista classificativa – ${car}, nível ${niv}, escalão ${esc}`, carreira: car, nivel: niv, escalao: esc, dataReferencia: ref, dataAfixacao: R.hoje(), estado: 'Provisória', validade: R.somarAnos(R.hoje(), 2), linhas: l.map((x, i) => ({ ordem: i + 1, funcionarioId: x.id, nome: x.f.nome, pontos: x.p.total, detalhe: { ap: x.p.ap, carreira: x.p.carreira, escalao: x.p.escalao, hab: x.p.hab, formacao: x.p.formacao, desempenho: x.p.desempenho } })) }); R.encaminhar(); };
    };
    R.$('#l-grupo').onchange = gerar; R.$('#l-ref').onchange = gerar; R.$('#l-todos').onchange = gerar;
    R.tabela(R.$('#l-aprov'), {
      linhas: R.dados.potencial, exportar: false, cols: [{ l: 'Lista', k: 'titulo' }, { l: 'Afixação', f: p => R.fd(p.dataAfixacao) }, { l: 'Fim de reclamações', f: p => R.fd(R.somarDias(p.dataAfixacao, 10)) }, { l: 'Validade', f: p => R.fd(p.validade) }, { l: 'Funcionários', num: true, v: p => (p.linhas || []).length }, { l: 'Estado', f: p => `<span class="etiqueta ${p.estado === 'Definitiva' ? 'verde' : 'lar'}">${R.esc(p.estado)}</span>` }],
      aoClicar: async id => { const p = R.porId('potencial', id); const r = await R.modal({ titulo: p.titulo, largura: 'largo', corpo: `<table class="simples"><tr><th>N.º</th><th>Nome</th><th class="num">Pontos</th></tr>${(p.linhas || []).map(l => `<tr><td>${l.ordem}</td><td>${R.esc(l.nome)}</td><td class="num">${l.pontos}</td></tr>`).join('')}</table>`, botoes: [R.pode('editar') ? { l: 'Eliminar', cls: 'perigo', acc: async () => { await R.eliminar('potencial', id); return 'x'; } } : null, { l: 'Fechar', v: null }, R.pode('editar') && p.estado !== 'Definitiva' ? { l: 'Marcar como Definitiva', cls: 'prim', acc: async () => { await R.gravar('potencial', Object.assign({}, p, { estado: 'Definitiva', dataDefinitiva: R.hoje() })); } } : null].filter(Boolean) }); if (r) R.encaminhar(); }
    });
  } else if (st.sep === 'tsu') {
    const grupos = {};
    fs.filter(f => !f.nivelTSU || !f.escalaoTSU).forEach(f => { const k = [f.carreira || '', f.classe || '', f.escalao || ''].join('|'); grupos[k] = (grupos[k] || 0) + 1; });
    const ks = Object.keys(grupos).sort((a, b) => grupos[b] - grupos[a]);
    c.innerHTML = `<div class="caixa-info aviso">Os dados importados vêm do sistema antigo (classes A/B/C/E/U e escalões numéricos). O Regulamento do SCR (art. 35) manda aplicar os anexos de acordo com os qualificadores e os <b>critérios de transição aprovados pelo órgão competente</b>. Confirme a correspondência com os despachos de enquadramento antes de aplicar em lote. Cada alteração fica no registo de actividades.</div>
     <div class="cartao"><h3>Grupos por Enquadrar</h3><table class="simples"><tr><th>Carreira</th><th>Classe (antiga)</th><th>Escalão (antigo)</th><th class="num">Funcionários</th><th>Nível</th><th>Escalão</th><th>Desde</th><th></th></tr>
     ${ks.map((k, i) => { const [car, cl, es] = k.split('|'); const cc = R.carreira(car); return `<tr data-k="${R.esc(k)}"><td>${R.esc(car || '(sem carreira)')}</td><td>${R.esc(cl)}</td><td>${R.esc(es)}</td><td class="num">${grupos[k]}</td><td><input type="number" min="${cc ? cc.min : 1}" max="${cc ? cc.max : 21}" value="${cc ? cc.min : ''}" style="width:70px" data-n></td><td><select data-e style="width:70px">${R.ESCALOES.map(e => `<option>${e}</option>`).join('')}</select></td><td><input type="date" data-d style="width:150px"></td><td>${R.pode('editar') && cc ? `<button class="btn peq prim" data-ap="${i}">Aplicar</button>` : ''}</td></tr>`; }).join('')}</table>
     ${ks.length ? '' : '<div class="vazio">Todos os funcionários activos estão enquadrados. ✔</div>'}</div>`;
    c.querySelectorAll('[data-ap]').forEach(b => b.onclick = async () => {
      const tr = b.closest('tr'); const [car, cl, es] = tr.dataset.k.split('|'); const n = +tr.querySelector('[data-n]').value, e = tr.querySelector('[data-e]').value, d = tr.querySelector('[data-d]').value;
      const cc = R.carreira(car); if (!n || n < cc.min || n > cc.max) return R.aviso(`Nível inválido para ${car} (${cc.min}–${cc.max}).`, 'erro');
      const alvo = fs.filter(f => (!f.nivelTSU || !f.escalaoTSU) && (f.carreira || '') === car && (f.classe || '') === cl && (f.escalao || '') === es);
      if (!await R.confirmar(`Enquadrar <b>${alvo.length}</b> funcionário(s) de ${R.esc(car)} (classe ${R.esc(cl)}, escalão ${R.esc(es)}) no <b>nível ${n}, escalão ${e}</b>${d ? ' com efeitos a ' + R.fd(d) : ''}?`)) return;
      await R.gravar('funcionarios', alvo.map(f => Object.assign({}, f, { nivelTSU: n, escalaoTSU: e, dataNivel: d || f.dataNivel || '', dataEscalao: d || f.dataEscalao || '' })), true);
      await R.gravar('movimentos', alvo.map(f => ({ funcionarioId: f.id, funcionarioNome: f.nome, tipo: 'Enquadramento na TSU', data: R.hoje(), dataEfeito: d, estado: 'Concluído', descricao: `Enquadramento em lote: classe ${cl}/escalão ${es} → nível ${n}, escalão ${e}`, aplicado: new Date().toISOString().slice(0, 19), para: { nivelTSU: n, escalaoTSU: e } })), true);
      R.aviso(alvo.length + ' funcionário(s) enquadrado(s).', 'ok'); R.encaminhar();
    });
  } else if (st.sep === 'mudanca') {
    // 2.13 – mudança de carreira: habilitação já obtida (ou prevista) acima da exigida pela carreira actual
    const linhas = R.mudancasCarreira(fs);
    const ja = linhas.filter(x => x.situacao === 'elegível'), prev = linhas.filter(x => x.situacao !== 'elegível');
    const tot = a => a.reduce((s, x) => s + (x.dif > 0 ? x.dif : 0), 0);
    c.innerHTML = `<div class="grelha g4"><div class="kpi"><span class="rot">Elegíveis agora</span><span class="val">${ja.length}</span><span class="sub">têm a habilitação exigida pela carreira seguinte</span></div><div class="kpi"><span class="rot">Previstos (em formação)</span><span class="val">${prev.length}</span><span class="sub">pelo ano de conclusão do curso</span></div><div class="kpi"><span class="rot">Impacto mensal (elegíveis)</span><span class="val" style="font-size:22px">${R.mt(tot(ja))}</span><span class="sub">${R.mt(tot(ja) * 13)} por ano (com o 13º)</span></div><div class="kpi"><span class="rot">Impacto mensal (previstos)</span><span class="val" style="font-size:22px">${R.mt(tot(prev))}</span><span class="sub">${R.mt(tot(prev) * 13)} por ano</span></div></div>
      <div class="caixa-info" style="margin-top:12px">Mudança de carreira (Decreto n.º 36/2025): com nova habilitação, o funcionário pode passar para a carreira que a exige (por exemplo Docente N4 → N3 → N2 → N1, ou Docente → Instrutor e Técnico Pedagógico), depois de apresentar o certificado e havendo cabimento. Entra no nível mais baixo da carreira nova, escalão ${R.ESC_PRIMEIRO}, sem baixar o vencimento (fica no primeiro nível com vencimento igual ou superior). As previsões usam o ano de início e a duração do curso (licenciaturas de 4 anos; alguns cursos de 5). Confirme sempre com o plano de estudos da instituição e o regulamento em vigor.</div>
      <div class="cartao"><div id="t-mud"></div></div>`;
    R.tabela(R.$('#t-mud'), { linhas, nomeExport: 'Mudança de carreira', cols: [{ l: 'Nome', k: 'nome', f: x => `<a href="#/funcionario/${x.id}">${R.esc(x.nome)}</a>` }, { l: 'Carreira actual', k: 'de' }, { l: 'Nível/escalão', k: 'pos' }, { l: 'Habilitação', k: 'hab' }, { l: 'Carreira possível', k: 'para' }, { l: 'Novo nível', k: 'novaPos' }, { l: 'Situação', k: 'situacao', f: x => x.situacao === 'elegível' ? '<span class="etiqueta verde">elegível</span>' : `<span class="etiqueta azul">${R.esc(x.situacao)}</span>` }, { l: 'Vencimento actual', num: true, v: x => x.sd, f: x => R.mt(x.sd) }, { l: 'Novo vencimento', num: true, v: x => x.sp, f: x => R.mt(x.sp) }, { l: 'Diferença mensal', num: true, v: x => x.dif, f: x => R.mt(x.dif) }, { l: 'Impacto anual', num: true, v: x => x.dif * 13, f: x => R.mt(x.dif * 13) }] });
  } else if (st.sep === 'impacto') {
    const tem = Object.keys(R.cfg.tabelaSalarial || {}).length;
    const linhas = [];
    for (const f of fs) {
      const e = R.elegibilidade(f);
      if (e.progressao && e.progressao.possivel) { const de = R.salario(f.nivelTSU, f.escalaoTSU), para = R.salario(f.nivelTSU, R.ESCALOES[R.ESCALOES.indexOf(f.escalaoTSU) + 1]); linhas.push({ id: f.id, nome: f.nome, acto: 'Progressão', de: e.progressao.de, para: e.progressao.para, sd: de, sp: para, dif: para - de }); }
      if (e.promocao && e.promocao.possivel) { const de = R.salario(f.nivelTSU, f.escalaoTSU || R.ESC_ULTIMO), para = R.salario(+f.nivelTSU + 1, R.ESC_PRIMEIRO); linhas.push({ id: f.id, nome: f.nome, acto: 'Promoção', de: e.promocao.de, para: e.promocao.para, sd: de, sp: para, dif: para - de }); }
    }
    // 2.13 – mudanças de carreira já possíveis (habilitação concluída)
    if (R.mudancasCarreira) R.mudancasCarreira(fs).filter(x => x.situacao === 'elegível' && x.sd).forEach(x => linhas.push({ id: x.id + '-m', nome: x.nome, acto: 'Mudança de carreira', de: x.de + ' ' + x.pos, para: x.para + ' ' + x.novaPos, sd: x.sd, sp: x.sp, dif: x.dif }));
    c.innerHTML = (tem ? '' : `<div class="caixa-info aviso">A Tabela Salarial Única não está configurada. ${R.pode('admin') ? 'Introduza os vencimentos por nível e escalão em <a href="#/configuracao">Configuração</a>.' : 'Peça ao Administrador para a configurar.'}</div>`) +
      `<div class="caixa-info">Estimativa do impacto orçamental dos actos possíveis (POEMA, Sessões 4 e 8): diferença de vencimento × 12 meses, mais o 13º vencimento (art. 29). Para substituição, o impacto é a diferença entre o salário do substituto e o da função; na acumulação de funções paga-se o subsídio de disponibilidade (art. 25).</div><div class="cartao"><div id="t-imp"></div></div>`;
    R.tabela(R.$('#t-imp'), { linhas, nomeExport: 'Impacto orçamental', cols: [{ l: 'Nome', k: 'nome' }, { l: 'Acto', k: 'acto' }, { l: 'De', k: 'de' }, { l: 'Para', k: 'para' }, { l: 'Vencimento actual', num: true, v: x => x.sd, f: x => R.mt(x.sd) }, { l: 'Novo vencimento', num: true, v: x => x.sp, f: x => R.mt(x.sp) }, { l: 'Diferença mensal', num: true, v: x => x.dif, f: x => R.mt(x.dif) }, { l: 'Impacto anual (13 meses)', num: true, v: x => x.dif * 13, f: x => R.mt(x.dif * 13) }], rodape: l => ['Total', '', '', '', '', '', R.mt(l.reduce((s, x) => s + x.dif, 0)), R.mt(l.reduce((s, x) => s + x.dif * 13, 0))], aoClicar: id => R.irPara('#/funcionario/' + id + '/carreira') });
  } else {
    c.innerHTML = `<div class="cartao"><h3>Carreiras e intervalos de níveis salariais (Anexos I e II do Decreto n.º 36/2025)</h3><table class="simples"><tr><th>Carreira</th><th>Regime</th><th class="num">Nível mínimo</th><th class="num">Nível máximo</th><th>Ficha SAD</th><th class="num">Activos</th></tr>${R.CARREIRAS.map(cc => `<tr><td>${cc.n}</td><td>${cc.r === 'Especial' ? 'Especial (Educação)' : 'Geral'}</td><td class="num">${cc.min}</td><td class="num">${cc.max}</td><td>${R.SAD[cc.sad].nome}</td><td class="num">${fs.filter(f => f.carreira === cc.n).length || ''}</td></tr>`).join('')}</table>
     <p class="mudo">Escalão: letra A, B ou C que indica a posição no nível, de acordo com o tempo efectivo (art. 4). O ingresso faz-se no nível e escalão mais baixos da carreira, por concurso (art. 3).</p></div>`;
  }
});

/* ---------------- Aposentações ---------------- */
R.rota('/aposentacoes', function (el) {
  const anos = +(R.estado.aposAnos || 5);
  const lim = R.somarAnos(R.hoje(), anos);
  const fs = R.dados.funcionarios.filter(R.activo).filter(f => f.dataNasc && R.dataAposentacao(f) <= lim).sort((a, b) => R.dataAposentacao(a).localeCompare(R.dataAposentacao(b)));
  const semData = R.dados.funcionarios.filter(R.activo).filter(f => !f.dataNasc);
  el.innerHTML = R.cabPagina('Aposentações', `Aposentação obrigatória por limite de idade aos <b>${R.cfg.idadeAposentacao} anos</b>, para ambos os sexos (Lei n.º 10/2026, de 29 de Junho, que altera o art. 176 do EGFAE). O pedido de prorrogação deve dar entrada ${R.cfg.diasAvisoProrrogacao} dias antes.`,
    `<label>Horizonte <select id="ap-anos">${[1, 2, 3, 5, 10].map(n => `<option ${n === anos ? 'selected' : ''} value="${n}">${n} ano(s)</option>`).join('')}</select></label>`) +
    `<div class="grelha g4"><div class="kpi ${fs.filter(f => R.diasAte(R.dataAposentacao(f)) <= 0).length ? 'perigo' : ''}"><span class="rot">Já atingiram o limite</span><span class="val">${fs.filter(f => R.diasAte(R.dataAposentacao(f)) <= 0).length}</span></div>
     <div class="kpi alerta"><span class="rot">Nos próximos 12 meses</span><span class="val">${fs.filter(f => { const d = R.diasAte(R.dataAposentacao(f)); return d > 0 && d <= 365; }).length}</span></div>
     <div class="kpi"><span class="rot">No horizonte (${anos} anos)</span><span class="val">${fs.length}</span><span class="sub">${fs.filter(R.eDocente).length} docentes</span></div>
     <div class="kpi ${semData.length ? 'alerta' : ''}"><span class="rot">Sem data de nascimento</span><span class="val">${semData.length}</span><span class="sub">não é possível prever</span></div></div>
     <div class="caixa-info" style="margin-top:14px">A prorrogação (anual, até 5 anos) aplica-se apenas a carreiras de regime especial previstas na lei (diplomática, docência universitária, medicina, investigação científica e magistratura), não se aplicando a funções de direcção, chefia e confiança. Para os docentes do ensino geral prepare atempadamente o processo de aposentação e a substituição na escola.</div>
     <div class="cartao"><div id="t-ap"></div></div>`;
  R.$('#ap-anos').onchange = e => { R.estado.aposAnos = e.target.value; R.encaminhar(); };
  R.tabela(R.$('#t-ap'), {
    linhas: fs, nomeExport: 'Previsão de aposentações', tituloImpressao: 'MAPA DE PREVISÃO DE APOSENTAÇÕES', cols: [{ l: 'Nome', k: 'nome' }, { l: 'Sexo', k: 'sexo' }, { l: 'Nascimento', v: f => f.dataNasc, f: f => R.fd(f.dataNasc) }, { l: 'Idade', num: true, v: R.idade }, { l: 'Limite de idade em', v: R.dataAposentacao, f: f => { const d = R.diasAte(R.dataAposentacao(f)); return `<b>${R.fd(R.dataAposentacao(f))}</b> ${d <= 0 ? '<span class="etiqueta verm">atingido</span>' : d <= 365 ? '<span class="etiqueta lar">' + d + ' dias</span>' : ''}`; } }, { l: 'Tempo de serviço', num: true, v: f => R.tempoServico(f) != null ? Math.floor(R.tempoServico(f)) : '' }, { l: 'Carreira', k: 'carreira' }, { l: 'Função', k: 'funcao' }, { l: 'Local de trabalho', v: R.local }],
    aoClicar: id => R.irPara('#/funcionario/' + id)
  });
});

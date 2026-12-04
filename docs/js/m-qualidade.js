/* SGRH-Marávia 2.4 – Qualidade dos dados (gestão de excepções, catálogo de regras com códigos) e Regras e Fontes Legais
   (relatório técnico, secções 5 e 7: excepções detectadas, estado, responsável e resolução) */
'use strict';
R.ESTADOS_EXC = ['Por tratar', 'Em tratamento', 'Resolvido', 'Falso alarme'];

R.detectarExcepcoes = function () {
  const out = [], hoje = R.hoje();
  const F = R.dados.funcionarios;
  const add = (regra, gravidade, col, reg, descricao) => out.push({ chave: regra + '|' + reg.id, regra, gravidade, col, registoId: reg.id, nome: reg.nome || (R.porId('funcionarios', reg.funcionarioId) || {}).nome || reg.titulo || reg.id, descricao });
  const dup = (campo, rotulo, norm = v => String(v).trim().toUpperCase()) => {
    const m = new Map(); F.forEach(f => { if (f[campo]) { const k = norm(f[campo]); if (!m.has(k)) m.set(k, []); m.get(k).push(f); } });
    m.forEach(l => { if (l.length > 1) l.forEach(f => add('dup-' + campo, 'Alta', 'funcionarios', f, `${rotulo} «${f[campo]}» repetido em ${l.length} fichas: ${l.filter(x => x !== f).map(x => x.nome).join('; ')}`)); });
  };
  dup('cracha', 'Crachá'); dup('nuit', 'NUIT', v => String(v).replace(/\D/g, '')); dup('bi', 'BI'); dup('nProcesso', 'N.º de processo');
  const mn = new Map(); F.forEach(f => { if (f.nome && f.dataNasc) { const k = R.semAcento(f.nome).replace(/\s+/g, ' ').trim() + '|' + f.dataNasc; if (!mn.has(k)) mn.set(k, []); mn.get(k).push(f); } });
  mn.forEach(l => { if (l.length > 1) l.forEach(f => add('dup-nome', 'Alta', 'funcionarios', f, `Possível duplicado: mesmo nome e data de nascimento (${l.length} fichas)`)); });
  F.forEach(f => {
    const act = R.SITUACOES_ACTIVAS.includes(f.situacao || 'Activo');
    if (f.unidadeId && !R.porId('unidades', f.unidadeId)) add('ref-unidade', 'Alta', 'funcionarios', f, 'Local de trabalho inexistente (unidade eliminada ou fundida)');
    if (f.nome && f.nome.length > 3 && f.nome === f.nome.toUpperCase()) add('nome-maiusc', 'Baixa', 'funcionarios', f, 'Nome escrito todo em maiúsculas – use «Corrigir nomes» para o formato normal');
    if (act && !f.nuit) add('sem-nuit', 'Média', 'funcionarios', f, 'Funcionário activo sem NUIT – carregue a folha de salários do e-CAF ou complete a ficha');
    if (f.nuit && !/^\d{9}$/.test(String(f.nuit).replace(/\s/g, ''))) add('nuit', 'Média', 'funcionarios', f, `NUIT «${f.nuit}» não tem 9 dígitos`);
    if (f.dataNasc) { const id = R.idade(f); if (id < 16 || id > 90) add('idade', 'Alta', 'funcionarios', f, `Idade improvável (${id} anos) – verificar a data de nascimento`); }
    if (f.dataNasc && f.dataIngresso && f.dataIngresso < R.somarAnos(f.dataNasc, 16)) add('ingresso', 'Alta', 'funcionarios', f, 'Ingresso no Estado antes dos 16 anos de idade');
    if (f.dataIngresso && f.dataIngresso > hoje) add('futuro', 'Média', 'funcionarios', f, 'Data de ingresso no futuro');
    if (f.biValidade && f.biEmissao && f.biValidade < f.biEmissao) add('bi-datas', 'Média', 'funcionarios', f, 'Validade do BI anterior à emissão');
    if (act && f.biValidade && f.biValidade < hoje) add('bi-caducado', 'Baixa', 'funcionarios', f, 'BI caducado em ' + R.fd(f.biValidade));
    const c = R.carreira(f.carreira); if (c && f.nivelTSU && (+f.nivelTSU < c.min || +f.nivelTSU > c.max)) add('nivel', 'Alta', 'funcionarios', f, `Nível ${f.nivelTSU} fora do intervalo da carreira (${c.min}–${c.max})`);
    if (f.carreira && !c) add('carreira', 'Média', 'funcionarios', f, `Carreira «${f.carreira}» não consta da tabela do SCR`);
    if (act && f.dataNasc && R.dataAposentacao(f) && R.dataAposentacao(f) < hoje) add('apos', 'Alta', 'funcionarios', f, 'Activo depois da data-limite de aposentação (' + R.fd(R.dataAposentacao(f)) + ')');
    if (act) { const e = R.emFalta(f); if (e.length >= 4) add('falta', 'Baixa', 'funcionarios', f, 'Faltam ' + e.length + ' campos essenciais: ' + e.join(', ')); }
    if (f.tipoProvimento === 'Contratado' && act && f.fimContrato && f.fimContrato < hoje) add('contrato', 'Média', 'funcionarios', f, 'Contrato terminado em ' + R.fd(f.fimContrato) + ' e ficha ainda activa');
  });
  ['movimentos', 'ausencias', 'avaliacoes', 'formacoes', 'requisicoes'].forEach(col => R.dados[col].forEach(r => { if (r.funcionarioId && !R.porId('funcionarios', r.funcionarioId)) add('ref-func', 'Alta', col, r, 'Registo ligado a um funcionário que já não existe'); }));
  R.dados.movimentos.forEach(m => {
    if (['Concluído', 'Visado'].includes(m.estado) && !m.despacho) add('mov-desp', 'Baixa', 'movimentos', m, `${m.tipo} concluído sem n.º de despacho`);
  });
  R.dados.ausencias.forEach(a => { if (a.fim && a.inicio && a.fim < a.inicio) add('aus-datas', 'Alta', 'ausencias', a, 'Fim da ausência anterior ao início'); });
  R.dados.unidades.filter(u => u.activa !== false).forEach(u => { if (!F.some(f => f.unidadeId === u.id && R.SITUACOES_ACTIVAS.includes(f.situacao || 'Activo')) && u.tipo !== 'Sector') add('un-vazia', 'Baixa', 'unidades', u, 'Unidade sem funcionários activos'); });
  return out;
};
R.REGRAS_EXC = { 'dup-cracha': 'Crachá duplicado', 'dup-nuit': 'NUIT duplicado', 'dup-bi': 'BI duplicado', 'dup-nProcesso': 'Processo duplicado', 'dup-nome': 'Nome + nascimento duplicados', 'ref-unidade': 'Unidade inexistente', 'ref-func': 'Funcionário inexistente', nuit: 'NUIT inválido', idade: 'Idade improvável', ingresso: 'Ingresso precoce', futuro: 'Data no futuro', 'bi-datas': 'Datas do BI', 'bi-caducado': 'BI caducado', nivel: 'Nível fora da carreira', carreira: 'Carreira desconhecida', apos: 'Aposentação vencida', falta: 'Campos em falta', contrato: 'Contrato terminado', 'mov-desp': 'Acto sem despacho', 'mov-datas': 'Datas do acto', 'aus-datas': 'Datas da ausência', 'un-vazia': 'Unidade sem pessoal', 'nome-maiusc': 'Nome em maiúsculas', 'sem-nuit': 'Sem NUIT' };

/* 2.4 – Catálogo das regras de validação, com códigos (Q-01 a Q-24) */
R.CATALOGO_QUALIDADE = [
  ['Q-01', 'dup-cracha', 'Alta', 'Crachá repetido em duas ou mais fichas.', 'Confirmar no processo individual qual é o crachá correcto e corrigir a outra ficha; se for a mesma pessoa, juntar as fichas.'],
  ['Q-02', 'dup-nuit', 'Alta', 'NUIT (só os algarismos) repetido em duas ou mais fichas.', 'Confirmar o NUIT na folha de salários do e-CAF e corrigir; se for a mesma pessoa, juntar as fichas.'],
  ['Q-03', 'dup-bi', 'Alta', 'Número do BI repetido em duas ou mais fichas.', 'Confirmar pela cópia do BI no processo individual.'],
  ['Q-04', 'dup-nProcesso', 'Alta', 'N.º de processo individual repetido.', 'Atribuir o número correcto a cada processo.'],
  ['Q-05', 'dup-nome', 'Alta', 'Mesmo nome (sem acentos) e mesma data de nascimento em fichas diferentes.', 'Verificar se é a mesma pessoa registada duas vezes e juntar as fichas.'],
  ['Q-06', 'sem-nuit', 'Média', 'Funcionário activo sem NUIT.', 'Carregar a folha de salários do e-CAF (Folhas de Salários) ou completar a ficha.'],
  ['Q-07', 'nuit', 'Média', 'NUIT com menos ou mais de 9 dígitos.', 'Corrigir pelo cartão de NUIT ou pela folha de salários.'],
  ['Q-08', 'idade', 'Alta', 'Idade inferior a 16 ou superior a 90 anos.', 'Verificar a data de nascimento no BI.'],
  ['Q-09', 'ingresso', 'Alta', 'Data de ingresso no Estado antes dos 16 anos de idade.', 'Verificar a data de ingresso (despacho de nomeação) e a data de nascimento.'],
  ['Q-10', 'futuro', 'Média', 'Data de ingresso posterior a hoje.', 'Corrigir a data de ingresso.'],
  ['Q-11', 'bi-datas', 'Média', 'Validade do BI anterior à data de emissão.', 'Corrigir as datas pela cópia do BI.'],
  ['Q-12', 'bi-caducado', 'Baixa', 'Funcionário activo com o BI caducado.', 'Pedir a cópia do BI renovado e actualizar a ficha.'],
  ['Q-13', 'nivel', 'Alta', 'Nível da TSU fora do intervalo da carreira (SCR, Decreto n.º 36/2025).', 'Rever o enquadramento na TSU (Progressão e Promoção).'],
  ['Q-14', 'carreira', 'Média', 'Carreira que não consta da tabela do SCR.', 'Escolher a carreira correcta da lista (Carreiras: Antes e Agora ajuda nas equivalências).'],
  ['Q-15', 'apos', 'Alta', 'Funcionário activo depois da data-limite de aposentação (65 anos – EGFAE).', 'Instruir o processo de aposentação ou registar a situação correcta.'],
  ['Q-16', 'contrato', 'Média', 'Contratado com o contrato terminado e a ficha ainda activa.', 'Registar a renovação ou a cessação do contrato.'],
  ['Q-17', 'falta', 'Baixa', 'Funcionário activo com 4 ou mais campos essenciais em falta.', 'Completar a ficha individual.'],
  ['Q-18', 'nome-maiusc', 'Baixa', 'Nome escrito todo em maiúsculas.', 'Usar «Corrigir nomes em maiúsculas».'],
  ['Q-19', 'ref-unidade', 'Alta', 'Local de trabalho que já não existe (unidade eliminada ou fundida).', 'Escolher a escola ou o sector correcto na ficha.'],
  ['Q-20', 'ref-func', 'Alta', 'Registo (acto, ausência, avaliação, formação, requisição) ligado a um funcionário que já não existe.', 'Ligar ao funcionário correcto ou eliminar o registo.'],
  ['Q-21', 'mov-desp', 'Baixa', 'Acto concluído ou visado sem o n.º de despacho.', 'Indicar o n.º e a data do despacho.'],
  ['Q-22', 'mov-datas', 'Média', 'Datas do acto incoerentes.', 'Corrigir as datas do acto.'],
  ['Q-23', 'aus-datas', 'Alta', 'Fim da ausência anterior ao início.', 'Corrigir as datas da ausência.'],
  ['Q-24', 'un-vazia', 'Baixa', 'Escola activa sem funcionários activos.', 'Confirmar a colocação do pessoal ou marcar a escola como inactiva.']
].map(([cod, regra, gravidade, verificacao, correccao]) => ({ cod, regra, gravidade, verificacao, correccao }));
R.codigoRegra = r => { const c = R.CATALOGO_QUALIDADE.find(x => x.regra === r); return c ? c.cod : ''; };
R.mostrarCatalogoQualidade = function () {
  const nome = r => R.REGRAS_EXC[r] || r;
  return R.modal({
    titulo: 'Catálogo de regras de validação', largura: 'mlargo', fecharFora: true,
    corpo: `<p class="mudo" style="margin-top:0">Cada verificação automática da página «Qualidade dos Dados» tem um código, a gravidade e a forma de corrigir.</p><div class="tabela-env" style="max-height:60vh"><table class="tab"><thead><tr><th>Código</th><th>Regra</th><th>Gravidade</th><th>O que é verificado</th><th>Como corrigir</th></tr></thead><tbody>${R.CATALOGO_QUALIDADE.map(c => `<tr><td><b>${c.cod}</b></td><td>${R.esc(nome(c.regra))}</td><td><span class="etiqueta ${c.gravidade === 'Alta' ? 'verm' : c.gravidade === 'Média' ? 'lar' : 'azul'}">${c.gravidade}</span></td><td>${R.esc(c.verificacao)}</td><td>${R.esc(c.correccao)}</td></tr>`).join('')}</tbody></table></div>`,
    botoes: [{ l: 'Excel', acc: () => { R.exportarExcel('Catalogo de regras de validacao', [{ nome: 'Catálogo', titulo: 'Catálogo de Regras de Validação', linhas: [['Código', 'Regra', 'Gravidade', 'O que é verificado', 'Como corrigir']].concat(R.CATALOGO_QUALIDADE.map(c => [c.cod, nome(c.regra), c.gravidade, c.verificacao, c.correccao])) }], { titulo: 'Catálogo de regras de validação', assunto: 'Qualidade dos dados', categoria: 'Qualidade dos dados' }); return false; } }, { l: 'Fechar', v: null }]
  });
};

R.rota('/qualidade', function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">Esta área está reservada à equipa de Recursos Humanos.</div>'; return; }
  const st = R.estado.qual = R.estado.qual || { estado: 'abertas', regra: '', grav: '' };
  const exc = R.detectarExcepcoes();
  const reg = new Map(R.dados.excepcoes.map(e => [e.chave, e]));
  exc.forEach(e => { const r = reg.get(e.chave); e.reg = r; e.estado = r ? r.estado : 'Por tratar'; e.responsavel = r ? r.responsavel : ''; });
  const abertas = exc.filter(e => ['Por tratar', 'Em tratamento'].includes(e.estado));
  const total = R.dados.funcionarios.length || 1;
  const fichasComExc = new Set(abertas.filter(e => e.col === 'funcionarios' && e.gravidade !== 'Baixa').map(e => e.registoId)).size;
  const indice = Math.round(100 * (1 - fichasComExc / total));
  const lista = exc.filter(e => (st.estado === 'abertas' ? ['Por tratar', 'Em tratamento'].includes(e.estado) : !st.estado || e.estado === st.estado) && (!st.regra || e.regra === st.regra) && (!st.grav || e.gravidade === st.grav));
  el.innerHTML = R.cabPagina('Qualidade dos Dados', 'Verificação automática da base: duplicados, referências inválidas, datas impossíveis, níveis fora da carreira e campos em falta. Cada excepção pode ser atribuída a um responsável e marcada como resolvida ou falso alarme.', '<button class="btn" id="q-cat">📋 Catálogo de Regras</button><a class="btn" href="#/regras">📜 Regras e Fontes</a>' + (R.pode('editar') ? '<button class="btn" id="q-nomes">Aa Corrigir Nomes em Maiúsculas</button>' : '')) +
    `<div class="grelha g4"><div class="kpi ${indice < 80 ? 'alerta' : ''}"><span class="ic-kpi">${R.ic('badge-check')}</span><span class="rot">Índice de qualidade</span><span class="val">${indice}%</span><span class="sub">fichas sem excepções graves ou médias</span></div>
     <div class="kpi"><span class="ic-kpi">${R.ic('triangle-alert')}</span><span class="rot">Excepções abertas</span><span class="val">${abertas.length}</span><span class="sub">${abertas.filter(e => e.gravidade === 'Alta').length} de gravidade alta</span></div>
     <div class="kpi"><span class="ic-kpi">${R.ic('clock')}</span><span class="rot">Em tratamento</span><span class="val">${exc.filter(e => e.estado === 'Em tratamento').length}</span></div>
     <div class="kpi"><span class="ic-kpi">${R.ic('check')}</span><span class="rot">Resolvidas / falso alarme</span><span class="val">${exc.length - abertas.length}</span></div></div>
    <div class="grelha g2" style="margin-top:16px"><div class="cartao"><h3>Excepções Abertas por Tipo</h3><div style="height:260px"><canvas id="q-g1"></canvas></div></div><div class="cartao"><h3>Por Gravidade</h3><div style="height:260px"><canvas id="q-g2"></canvas></div></div></div>
    ${(() => { const cess = R.dados.funcionarios.map(f => ({ f, e: R.estadoEfectivo(f) })).filter(x => !R.emActivo(x.f) && R.SITUACOES_CESSACAO.includes(x.e.sit)); const contr = R.casosContraditorios(); if (!cess.length && !contr.length) return '';
      return `<div class="cartao" style="margin-top:16px"><h3>${R.ic('user-x')} Situações em Cessação (fora das listas de progressão, promoção e aposentação)</h3><p class="mudo" style="margin-top:0">2.14.3 (111): quem está falecido, aposentado, exonerado, demitido, desligado, expulso, em abandono ou com o vínculo rescindido não entra nas listas de elegibilidade. Os casos cuja ficha contradiz o último acto aparecem em <a href="#/carreira">Progressão › Elegibilidade</a> para revisão.</p>
      <div class="tabela-env"><table class="tab"><thead><tr><th>Nome</th><th>Situação efectiva</th><th>Fonte</th><th>Acto</th><th>Data do acto</th></tr></thead><tbody>${cess.map(x => `<tr><td><a href="#/funcionario/${x.f.id}">${R.esc(x.f.nome)}</a></td><td><span class="etiqueta verm">${R.esc(x.e.sit)}</span></td><td>${x.e.sitMov ? 'último acto com efeitos' : 'ficha'}</td><td>${x.e.sitMov ? R.esc(x.e.mov.tipo) : '–'}</td><td>${x.e.sitMov ? R.fd(x.e.mov.dataEfeito || x.e.mov.data) : '–'}</td></tr>`).join('')}</tbody></table></div></div>`; })()}
    <div class="cartao" style="margin-top:16px"><div class="barra-filtros"><label>Estado<select id="q-est"><option value="abertas">Abertas</option><option value="">Todas</option>${R.ESTADOS_EXC.map(s => `<option>${s}</option>`).join('')}</select></label>
      <label>Tipo<select id="q-reg"><option value="">Todos</option>${R.CATALOGO_QUALIDADE.map(c => `<option value="${c.regra}">${c.cod} · ${R.esc(R.REGRAS_EXC[c.regra] || c.regra)}</option>`).join('')}</select></label>
      <label>Gravidade<select id="q-grav"><option value="">Todas</option><option>Alta</option><option>Média</option><option>Baixa</option></select></label></div><div id="q-t"></div></div>`;
  R.$('#q-cat').onclick = () => R.mostrarCatalogoQualidade();
  const bn = R.$('#q-nomes'); if (bn) bn.onclick = async () => { const l = R.dados.funcionarios.filter(f => f.nome && f.nome === f.nome.toUpperCase()); if (!l.length) return R.aviso('Não há nomes em maiúsculas.'); if (!await R.confirmar(`Converter ${l.length} nomes para o formato normal (ex.: «${R.esc(l[0].nome)}» → «${R.esc(R.nomeProprio(l[0].nome))}»)?`)) return; for (let i = 0; i < l.length; i += 100) await R.gravar('funcionarios', l.slice(i, i + 100).map(f => Object.assign({}, f, { nome: R.nomeProprio(f.nome) })), true); R.aviso(l.length + ' nomes corrigidos.', 'ok'); R.encaminhar(); };
  R.$('#q-est').value = st.estado; R.$('#q-reg').value = st.regra; R.$('#q-grav').value = st.grav;
  R.$('#q-est').onchange = e => { st.estado = e.target.value; R.encaminhar(); };
  R.$('#q-reg').onchange = e => { st.regra = e.target.value; R.encaminhar(); };
  R.$('#q-grav').onchange = e => { st.grav = e.target.value; R.encaminhar(); };
  const porTipo = R.contar(abertas, e => R.codigoRegra(e.regra) + ' ' + (R.REGRAS_EXC[e.regra] || e.regra));
  const pt = Object.entries(porTipo).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const C = R.CORES;
  R.grafico(R.$('#q-g1'), { type: 'bar', data: { labels: pt.map(x => x[0]), datasets: [{ label: 'Excepções', data: pt.map(x => x[1]), backgroundColor: C[0], borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } }, i => { const c = R.CATALOGO_QUALIDADE.find(x => String(i).startsWith(x.cod + ' ')); st.regra = c ? c.regra : ''; R.encaminhar(); });
  const g = ['Alta', 'Média', 'Baixa'];
  R.grafico(R.$('#q-g2'), { type: 'doughnut', data: { labels: g, datasets: [{ data: g.map(x => abertas.filter(e => e.gravidade === x).length), backgroundColor: ['#c0392b', '#e08a1e', C[1]] }] }, options: { cutout: '62%' } }, i => { st.grav = g[i]; R.encaminhar(); });
  const ir = R.linkExcepcao;
  R.tabela(R.$('#q-t'), {
    linhas: lista.map(e => Object.assign(e, { id: e.chave })), nomeExport: 'Excepções de qualidade', ord: 0, cols: [
      { l: 'Gravidade', v: e => ({ Alta: 0, 'Média': 1, Baixa: 2 })[e.gravidade], f: e => `<span class="etiqueta ${e.gravidade === 'Alta' ? 'verm' : e.gravidade === 'Média' ? 'lar' : 'azul'}">${e.gravidade}</span>` },
      { l: 'Código', v: e => R.codigoRegra(e.regra), f: e => `<b>${R.codigoRegra(e.regra)}</b>` },
      { l: 'Tipo', v: e => R.REGRAS_EXC[e.regra] || e.regra, f: e => R.esc(R.REGRAS_EXC[e.regra] || e.regra) }, { l: 'Registo', v: e => e.nome, f: e => `<a href="${ir(e)}">${R.esc(e.nome)}</a>` }, { l: 'Descrição', k: 'descricao' },
      { l: 'Estado', k: 'estado', f: e => `<span class="etiqueta ${e.estado === 'Resolvido' ? 'verde' : e.estado === 'Falso alarme' ? '' : e.estado === 'Em tratamento' ? 'azul' : 'lar'}">${e.estado}</span>` }, { l: 'Responsável', k: 'responsavel' }],
    aoClicar: R.pode('editar') ? id => R.tratarExcepcao(lista.find(e => e.chave === id)) : null
  });
  R.$('#q-t').addEventListener('click', e => { if (e.target.closest('a')) e.stopPropagation(); }, true);
});

R.linkExcepcao = e => { const r = R.porId(e.col, e.registoId) || {}; return e.col === 'funcionarios' ? '#/funcionario/' + e.registoId : e.col === 'unidades' ? '#/unidade/' + e.registoId : r.funcionarioId && R.porId('funcionarios', r.funcionarioId) ? '#/funcionario/' + r.funcionarioId : ({ ausencias: '#/assiduidade', avaliacoes: '#/avaliacao', formacoes: '#/formacao', requisicoes: '#/processos', movimentos: '#/movimentos' })[e.col] || '#/painel'; };
R.tratarExcepcao = async function (e) {
  const r = Object.assign({ chave: e.chave, regra: e.regra, registoId: e.registoId, colecao: e.col, estado: 'Por tratar' }, e.reg || {});
  const res = await R.modal({
    titulo: 'Tratar excepção ' + R.codigoRegra(e.regra), corpo: `<p><b>${R.esc(R.codigoRegra(e.regra) + ' · ' + (R.REGRAS_EXC[e.regra] || e.regra))}</b> · ${R.esc(e.nome)}<br><span class="mudo">${R.esc(e.descricao)}</span></p>` +
      R.form([{ k: 'estado', l: 'Estado', t: 'select', op: R.ESTADOS_EXC, w: 2 }, { k: 'responsavel', l: 'Responsável', t: 'datalist', op: () => R.dados.utilizadores.map(u => u.nome), w: 2 }, { k: 'dataResolucao', l: 'Data da resolução', t: 'date', w: 2 }, { k: 'nota', l: 'Nota (o que foi feito ou porque é falso alarme)', t: 'textarea', w: 6 }], r),
    botoes: [{ l: 'Abrir Registo', acc: () => { location.hash = R.linkExcepcao(e); return 'x'; } }, { l: 'Cancelar', v: null },
    { l: 'Gravar', cls: 'prim', acc: async m => { const d = R.lerForm(m, r); if (['Resolvido', 'Falso alarme'].includes(d.estado) && !d.dataResolucao) d.dataResolucao = R.hoje(); d.descricao = e.descricao; await R.gravar('excepcoes', d); } }]
  });
  if (res) R.encaminhar();
};

R.rota('/regras', function (el) {
  const v = R.cfg.regrasValidacao || {};
  el.innerHTML = R.cabPagina('Regras e Fontes Legais', 'Cada cálculo automático do sistema, a fórmula aplicada, o parâmetro em vigor e a norma que o fundamenta. Os resultados são indicações técnicas sujeitas a confirmação por pessoa competente.',
    `<button class="btn" id="rg-exp">⬇ Excel</button>${R.pode('admin') ? '<button class="btn prim" id="rg-val">✔ Registar Validação</button>' : ''}`) +
    `<div class="caixa-info">${v.por ? `Regras validadas por <b>${R.esc(v.por)}</b>${v.cargo ? ', ' + R.esc(v.cargo) : ''}, em ${R.fd(v.data)}.${v.nota ? ' ' + R.esc(v.nota) : ''}` : 'As regras ainda não foram validadas formalmente pela chefia da Repartição de Recursos Humanos.'}</div>
    <div class="cartao" style="margin-top:16px"><div id="rg-t"></div></div>`;
  const linhas = R.REGRAS.map(r => Object.assign({}, r, { parametro: r.param() }));
  R.tabela(R.$('#rg-t'), {
    linhas, exportar: false, cols: [{ l: 'Área', k: 'area' }, { l: 'Regra', k: 'regra', f: r => `<b>${R.esc(r.regra)}</b>` }, { l: 'Cálculo', k: 'calculo' }, { l: 'Parâmetro', k: 'parametro' }, { l: 'Fonte', k: 'fonte' }, { l: 'Vigência', k: 'vigencia' }, { l: '', f: r => r.ver ? `<a class="btn peq" href="${r.ver}">Ver</a>` : '' }]
  });
  R.$('#rg-exp').onclick = () => R.exportarExcel('Regras e fontes legais', [{ nome: 'Regras', linhas: [['Área', 'Regra', 'Cálculo', 'Parâmetro', 'Fonte', 'Vigência']].concat(linhas.map(r => [r.area, r.regra, r.calculo, r.parametro, r.fonte, r.vigencia])), larguras: [16, 34, 50, 22, 44, 18] }], { titulo: 'Regras aplicadas pelo SGRH-Marávia e respectivas fontes legais' });
  const b = R.$('#rg-val'); if (b) b.onclick = async () => {
    const d = Object.assign({ data: R.hoje() }, v);
    const r = await R.modal({ titulo: 'Validação das Regras', corpo: R.form([{ k: 'por', l: 'Validado por', req: true, w: 3 }, { k: 'cargo', l: 'Cargo', w: 3 }, { k: 'data', l: 'Data', t: 'date', w: 2 }, { k: 'nota', l: 'Nota', w: 4 }], d), botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; await R.gravarConfig(Object.assign({}, R.cfg, { regrasValidacao: R.lerForm(m, {}) })); } }] });
    if (r) R.encaminhar();
  };
});

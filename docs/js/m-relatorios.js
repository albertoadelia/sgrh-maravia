/* SGRH-Marávia – Relatórios, estatísticas e tabela dinâmica */
'use strict';

R.DIMENSOES = [
  ['carreira', 'Carreira', f => f.carreira], ['sexo', 'Sexo', f => f.sexo === 'F' ? 'Mulheres' : f.sexo === 'M' ? 'Homens' : ''], ['situacao', 'Situação', f => f.situacao || 'Activo'],
  ['tipoProvimento', 'Tipo de provimento', f => f.tipoProvimento], ['relacaoQuadro', 'Relação com o quadro', f => f.relacaoQuadro], ['nivelAcademico', 'Nível académico', f => f.nivelAcademico],
  ['nivelHab', 'Nível (Superior/Médio/Básico/Elementar)', R.nivelHab], ['faixa', 'Faixa etária', f => R.faixaEtaria(R.idade(f))], ['local', 'Local de trabalho', R.local],
  ['tipoUnidade', 'Tipo de escola / sector', f => (R.porId('unidades', f.unidadeId) || {}).tipo], ['funcao', 'Função', f => f.funcao], ['nivelEsc', 'Nível e escalão (TSU)', f => R.nivelEsc(f) || 'Por enquadrar'],
  ['classe', 'Classe (antiga)', f => f.classe], ['regime', 'Regime de carreira', f => f.regime || (R.carreira(f.carreira) || {}).r], ['docente', 'Docente / não docente', f => R.eDocente(f) ? 'Docente' : 'Não docente'],
  ['anoIngresso', 'Ano de ingresso no Estado', f => (f.dataIngresso || f.vta || '').slice(0, 4)], ['tempoServico', 'Tempo de serviço', f => { const t = R.tempoServico(f); return t == null ? 'Sem data' : t < 5 ? '0–4 anos' : t < 10 ? '5–9 anos' : t < 15 ? '10–14 anos' : t < 20 ? '15–19 anos' : t < 25 ? '20–24 anos' : t < 30 ? '25–29 anos' : '30 ou mais'; }],
  ['especialidade', 'Especialidade', f => f.especialidade], ['posto', 'Posto administrativo', f => (R.porId('unidades', f.unidadeId) || {}).postoAdministrativo], ['zip', 'ZIP', f => (R.porId('unidades', f.unidadeId) || {}).zip],
];
R.RELATORIOS = [
  ['resumo', '📋', 'Tabela-resumo geral de RH', 'Efectivo por carreira: funcionários do quadro, contratados e efectivo geral (M / HM), e resumo por nível de habilitação – no formato usado pela Repartição.'],
  ['locais', '🏫', 'Efectivo por local de trabalho', 'Homens, mulheres, docentes e não docentes por escola e sector.'],
  ['dinamica', '🧮', 'Tabela dinâmica', 'Cruze quaisquer dois campos (ex.: carreira × nível académico) com filtros – como nas tabelas dinâmicas do Excel (POEMA, Sessão 8).'],
  ['idade', '👶', 'Estrutura etária e tempo de serviço', 'Pirâmide etária por sexo e distribuição por tempo de serviço.'],
  ['provimento', '📄', 'Provimento e relação com o quadro', 'Quadro definitivo, provisório e contratados por carreira; relação com o quadro (e-SIP).'],
  ['habilitacoes', '🎓', 'Habilitações e qualificação', 'Nível académico por carreira; docentes sem formação psicopedagógica; candidatos a mudança de carreira.'],
  ['movimentos', '🔁', 'Movimentos no período', 'Actos administrativos registados entre duas datas, por tipo e estado.'],
  ['assiduidade', '🕒', 'Assiduidade no período', 'Férias, faltas e licenças por tipo e por local.'],
  ['saidas', '🚪', 'Saídas e rotatividade', 'Aposentados, transferidos, falecidos, expulsos e outras saídas por ano; taxa de rotatividade.'],
  ['periodico', '🗓️', 'Relatório periódico', 'Mensal, trimestral, semestral ou anual: efectivo à data de referência, entradas, saídas, movimentos e ausências no período, com gráficos.'],
  ['qualidade', '🧹', 'Fichas incompletas', 'Fichas com dados essenciais em falta (NUIT, BI, data de nascimento, TSU…), para actualização no e-SIP. A verificação completa (duplicados, datas impossíveis, referências) está em Qualidade dos Dados.'],
];

R.rota('/relatorios', function (el) {
  el.innerHTML = R.cabPagina('Relatórios e Estatísticas', 'Escolha um relatório. Todos podem ser exportados para Excel ou impressos com o cabeçalho institucional.') +
    `<div class="grelha g3">${R.RELATORIOS.map(([k, ic, t, d]) => `<a class="cartao" href="#/relatorios/${k}" style="text-decoration:none;color:inherit;margin:0"><h3>${ic} ${t}</h3><p class="mudo" style="margin:0">${d}</p></a>`).join('')}</div>`;
});

R.rota('/relatorios/:id', function (el, id) {
  const def = R.RELATORIOS.find(r => r[0] === id); if (!def) return R.irPara('#/relatorios');
  const st = R.estado['rel_' + id] = R.estado['rel_' + id] || {};
  const fs = R.dados.funcionarios.filter(R.activo);
  el.innerHTML = `<div class="cab-pagina"><div class="tit"><a href="#/relatorios" class="mudo" style="text-decoration:none">‹ Relatórios</a><h1>${def[1]} ${def[2]}</h1><p>${def[3]}</p></div><div class="accoes"><button class="btn" id="r-xls">⬇ Excel</button><button class="btn" id="r-word">⬇ Word</button><button class="btn" id="r-imp">🖨 Imprimir</button></div></div><div id="r-corpo"></div>`;
  const c = R.$('#r-corpo');
  let exportar = () => { }, html = () => c.innerHTML, paisagem = false;
  const titulo = def[2].toUpperCase();

  if (id === 'resumo') {
    const cars = R.uniq(fs.map(f => f.carreira || '(sem carreira)'));
    const ord = R.CARREIRAS.map(x => x.n); cars.sort((a, b) => (ord.indexOf(a) + 1 || 99) - (ord.indexOf(b) + 1 || 99));
    const ln = cars.map(cn => { const g = fs.filter(f => (f.carreira || '(sem carreira)') === cn); const q = g.filter(R.eQuadro), ct = g.filter(f => !R.eQuadro(f)); return [cn, q.filter(f => f.sexo === 'F').length, q.length, ct.filter(f => f.sexo === 'F').length, ct.length, g.filter(f => f.sexo === 'F').length, g.length]; });
    const tot = [1, 2, 3, 4, 5, 6].map(i => ln.reduce((s, l) => s + l[i], 0));
    const niv = ['Superior', 'Médio', 'Básico', 'Elementar', 'Não indicado'].map(n => { const g = fs.filter(f => R.nivelHab(f) === n); return [n, g.filter(f => f.sexo !== 'F').length, g.filter(f => f.sexo === 'F').length, g.length]; });
    const sala = fs.filter(f => R.eDocente(f) && /professor|docente/i.test(f.funcao || 'Professor'));
    c.innerHTML = `<div class="grelha g3"><div class="cartao" style="grid-column:span 2"><h3>Tabela-resumo por Carreira</h3><table class="simples" id="tb1"><thead><tr><th rowspan="2">Carreira</th><th colspan="2" style="text-align:center">Funcionário do quadro</th><th colspan="2" style="text-align:center">Contratado / outro</th><th colspan="2" style="text-align:center">Efectivo geral</th></tr><tr><th class="num">M</th><th class="num">HM</th><th class="num">M</th><th class="num">HM</th><th class="num">M</th><th class="num">HM</th></tr></thead><tbody>${ln.map(l => `<tr><td>${R.esc(l[0])}</td>${l.slice(1).map(v => `<td class="num">${v}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Total</td>${tot.map(v => `<td class="num">${v}</td>`).join('')}</tr></tfoot></table>
     <p class="mudo">Professores na sala de aula (função de professor): <b>${sala.length}</b> (${sala.filter(f => f.sexo === 'F').length} mulheres).</p></div>
     <div class="cartao"><h3>Resumo por Nível</h3><table class="simples" id="tb2"><thead><tr><th>Nível</th><th class="num">H</th><th class="num">M</th><th class="num">HM</th></tr></thead><tbody>${niv.map(l => `<tr><td>${l[0]}</td><td class="num">${l[1]}</td><td class="num">${l[2]}</td><td class="num">${l[3]}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="num">${niv.reduce((s, l) => s + l[1], 0)}</td><td class="num">${niv.reduce((s, l) => s + l[2], 0)}</td><td class="num">${fs.length}</td></tr></tfoot></table></div></div>`;
    exportar = () => R.exportarExcel('Tabela resumo RH ' + R.hoje(), [{ nome: 'Por carreira', linhas: [['Carreira', 'Quadro M', 'Quadro HM', 'Contratado M', 'Contratado HM', 'Efectivo M', 'Efectivo HM']].concat(ln, [['Total'].concat(tot)]) }, { nome: 'Por nível', linhas: [['Nível', 'H', 'M', 'HM']].concat(niv) }]);
    html = () => `<h3>Tabela-resumo por Carreira</h3>${R.$('#tb1').outerHTML}<h3>Resumo por Nível</h3>${R.$('#tb2').outerHTML}`;
  } else if (id === 'locais') {
    const us = R.uniq(fs.map(R.local)).map(n => { const g = fs.filter(f => R.local(f) === n); return { id: n, nome: n || '(sem local)', h: g.filter(f => f.sexo !== 'F').length, m: g.filter(f => f.sexo === 'F').length, hm: g.length, d: g.filter(R.eDocente).length, nd: g.filter(f => !R.eDocente(f)).length, tipo: (R.porId('unidades', (g[0] || {}).unidadeId) || {}).tipo || '' }; });
    c.innerHTML = '<div class="cartao"><div id="t-loc"></div></div>';
    R.tabela(R.$('#t-loc'), { linhas: us, exportar: false, tam: 1000, ord: 0, cols: [{ l: 'Local de trabalho', k: 'nome' }, { l: 'Tipo', k: 'tipo' }, { l: 'H', k: 'h', num: true }, { l: 'M', k: 'm', num: true }, { l: 'HM', k: 'hm', num: true }, { l: 'Docentes', k: 'd', num: true }, { l: 'Não docentes', k: 'nd', num: true }], rodape: l => ['Total', '', ...['h', 'm', 'hm', 'd', 'nd'].map(k => l.reduce((s, x) => s + x[k], 0))] });
    exportar = () => R.exportarExcel('Efectivo por local ' + R.hoje(), [{ nome: 'Por local', linhas: [['Local', 'Tipo', 'H', 'M', 'HM', 'Docentes', 'Não docentes']].concat(us.map(u => [u.nome, u.tipo, u.h, u.m, u.hm, u.d, u.nd])) }]);
    html = () => `<table><tr><th>Local</th><th>Tipo</th><th>H</th><th>M</th><th>HM</th><th>Docentes</th><th>Não docentes</th></tr>${us.map(u => `<tr><td>${R.esc(u.nome)}</td><td>${R.esc(u.tipo)}</td><td class="num">${u.h}</td><td class="num">${u.m}</td><td class="num">${u.hm}</td><td class="num">${u.d}</td><td class="num">${u.nd}</td></tr>`).join('')}<tr><th colspan="2">Total</th>${['h', 'm', 'hm', 'd', 'nd'].map(k => `<th class="num">${us.reduce((s, x) => s + x[k], 0)}</th>`).join('')}</tr></table>`;
  } else if (id === 'dinamica') {
    Object.assign(st, Object.assign({ lin: 'carreira', col: 'sexo', sit: 'activos', fcar: '', fun: '', graf: 'bar' }, st));
    const sel = (idx, v) => `<select id="${idx}">${R.DIMENSOES.map(d => `<option value="${d[0]}" ${d[0] === v ? 'selected' : ''}>${d[1]}</option>`).join('')}</select>`;
    c.innerHTML = `<div class="cartao"><div class="barra-filtros"><label>Linhas${sel('d-lin', st.lin)}</label><label>Colunas<select id="d-col"><option value="">(nenhuma – só contagem)</option>${R.DIMENSOES.map(d => `<option value="${d[0]}" ${d[0] === st.col ? 'selected' : ''}>${d[1]}</option>`).join('')}</select></label>
      <label>Universo<select id="d-sit"><option value="activos">Em actividade</option><option value="todos">Todos os registos</option>${R.SITUACOES.map(s => `<option>${s}</option>`).join('')}</select></label>
      <label>Filtrar carreira<select id="d-fcar"><option value="">Todas</option>${R.uniq(R.dados.funcionarios.map(f => f.carreira)).map(x => `<option>${R.esc(x)}</option>`).join('')}</select></label>
      <label>Filtrar local<select id="d-fun" style="max-width:200px"><option value="">Todos</option>${R.ordenarPor(R.dados.unidades, u => u.nome).map(u => `<option value="${u.id}">${R.esc(u.nome)}</option>`).join('')}</select></label>
      <label>Gráfico<select id="d-graf"><option value="bar">Barras</option><option value="barh">Barras horizontais</option><option value="pie">Circular</option><option value="">Sem gráfico</option></select></label></div>
      <div class="grelha g2"><div id="d-tab" style="overflow:auto"></div><div class="graf alto"><canvas id="d-g"></canvas></div></div></div>`;
    ['lin', 'col', 'sit', 'fcar', 'fun', 'graf'].forEach(k => { const e = R.$('#d-' + k); e.value = st[k]; e.onchange = () => { st[k] = e.value; R.encaminhar(); }; });
    const univ = R.dados.funcionarios.filter(f => st.sit === 'activos' ? R.activo(f) : st.sit === 'todos' ? true : (f.situacao || 'Activo') === st.sit).filter(f => (!st.fcar || f.carreira === st.fcar) && (!st.fun || f.unidadeId === st.fun));
    const dl = R.DIMENSOES.find(d => d[0] === st.lin), dc = R.DIMENSOES.find(d => d[0] === st.col);
    const ordF = st.lin === 'faixa' ? R.FAIXAS : null;
    const cz = R.cruzada(univ, dl[2], dc ? dc[2] : () => 'Total', st.col === 'faixa' ? R.FAIXAS : null, ordF);
    if (!ordF) cz.lins.sort((a, b) => String(a).localeCompare(String(b), 'pt', { numeric: true }));
    if (st.col !== 'faixa') cz.cols.sort((a, b) => String(a).localeCompare(String(b), 'pt', { numeric: true }));
    R.$('#d-tab').innerHTML = R.htmlCruzada(cz, dl[1], !!dc) + `<p class="mudo">${univ.length} funcionário(s) no universo.</p>`;
    if (st.graf) R.grafico(R.$('#d-g'), st.graf === 'pie' ? { type: 'pie', data: { labels: cz.lins.filter(l => cz.m[l]), datasets: [{ data: cz.lins.filter(l => cz.m[l]).map(l => Object.values(cz.m[l]).reduce((a, b) => a + b, 0)), backgroundColor: R.CORES }] }, options: { maintainAspectRatio: false } } : { type: 'bar', data: { labels: cz.lins.filter(l => cz.m[l]), datasets: cz.cols.map((cc, i) => ({ label: cc, data: cz.lins.filter(l => cz.m[l]).map(l => cz.m[l][cc] || 0), backgroundColor: R.CORES[i % R.CORES.length] })) }, options: { maintainAspectRatio: false, indexAxis: st.graf === 'barh' ? 'y' : 'x', scales: { x: { stacked: true }, y: { stacked: true } } } });
    exportar = () => R.exportarExcel('Tabela dinamica ' + dl[1] + (dc ? ' x ' + dc[1] : ''), [{ nome: 'Tabela', linhas: R.cruzadaParaLinhas(cz, dl[1]) }, { nome: 'Dados', linhas: [['Nome', dl[1]].concat(dc ? [dc[1]] : [])].concat(univ.map(f => [f.nome, dl[2](f) || ''].concat(dc ? [dc[2](f) || ''] : []))) }]);
    html = () => `<p>${dl[1]}${dc ? ' × ' + dc[1] : ''} – universo: ${univ.length}</p>` + R.$('#d-tab').innerHTML;
  } else if (id === 'idade') {
    const cz = R.cruzada(fs, f => R.faixaEtaria(R.idade(f)), f => f.sexo === 'F' ? 'Mulheres' : 'Homens', ['Homens', 'Mulheres'], R.FAIXAS);
    const dts = R.DIMENSOES.find(d => d[0] === 'tempoServico');
    const cz2 = R.cruzada(fs, dts[2], f => f.sexo === 'F' ? 'Mulheres' : 'Homens', ['Homens', 'Mulheres'], ['0–4 anos', '5–9 anos', '10–14 anos', '15–19 anos', '20–24 anos', '25–29 anos', '30 ou mais', 'Sem data']);
    const idades = fs.map(R.idade).filter(x => x != null);
    c.innerHTML = `<div class="grelha g2"><div class="cartao"><h3>Faixa Etária × Sexo</h3><div id="x1">${R.htmlCruzada(cz, 'Faixa etária')}</div><p class="mudo">Idade média: <b>${idades.length ? R.num(idades.reduce((a, b) => a + b, 0) / idades.length, 1) : '–'}</b> anos.</p></div><div class="cartao"><h3>Tempo de Serviço × Sexo</h3><div id="x2">${R.htmlCruzada(cz2, 'Tempo de serviço')}</div></div></div>`;
    // 2.5 – mais situações da idade: por carreira, por tipo de escola, por posto, idade de ingresso, jovens e perto da aposentação
    const cz3 = R.cruzada(fs, f => f.carreira || 'Não indicada', f => R.faixaEtaria(R.idade(f)), R.FAIXAS);
    const cz4 = R.cruzada(fs, f => (R.porId('unidades', f.unidadeId) || {}).tipo || 'Sem local', f => R.faixaEtaria(R.idade(f)), R.FAIXAS);
    const cz5 = R.cruzada(fs, f => (R.porId('unidades', f.unidadeId) || {}).postoAdministrativo || 'Não indicado', f => R.faixaEtaria(R.idade(f)), R.FAIXAS);
    const idIng = f => (f.dataNasc && f.dataIngresso) ? Math.floor(R.anosDec(f.dataNasc, f.dataIngresso)) : null;
    const cz6 = R.cruzada(fs.filter(f => idIng(f) != null), f => { const a = idIng(f); return a < 20 ? 'Menos de 20' : a < 25 ? '20–24' : a < 30 ? '25–29' : a < 35 ? '30–34' : a < 40 ? '35–39' : '40 ou mais'; }, f => f.sexo === 'F' ? 'Mulheres' : 'Homens', ['Homens', 'Mulheres'], ['Menos de 20', '20–24', '25–29', '30–34', '35–39', '40 ou mais']);
    const media = g => { const x = g.map(R.idade).filter(v => v != null); return x.length ? R.num(x.reduce((a, b) => a + b, 0) / x.length, 1) : '–'; };
    const cars = R.uniq(fs.map(f => f.carreira || 'Não indicada')).sort();
    const tabMed = `<table class="tab"><thead><tr><th>Carreira</th><th class="num">Efectivo</th><th class="num">Idade média</th><th class="num">Homens</th><th class="num">Mulheres</th><th class="num">Mais novo</th><th class="num">Mais velho</th></tr></thead><tbody>${cars.map(c => { const g = fs.filter(f => (f.carreira || 'Não indicada') === c); const id = g.map(R.idade).filter(v => v != null); return `<tr><td>${R.esc(c)}</td><td class="num">${g.length}</td><td class="num">${media(g)}</td><td class="num">${media(g.filter(f => f.sexo !== 'F'))}</td><td class="num">${media(g.filter(f => f.sexo === 'F'))}</td><td class="num">${id.length ? Math.min(...id) : '–'}</td><td class="num">${id.length ? Math.max(...id) : '–'}</td></tr>`; }).join('')}<tr class="total"><td>Total</td><td class="num">${fs.length}</td><td class="num">${media(fs)}</td><td class="num">${media(fs.filter(f => f.sexo !== 'F'))}</td><td class="num">${media(fs.filter(f => f.sexo === 'F'))}</td><td></td><td></td></tr></tbody></table>`;
    const jovens = fs.filter(f => R.idade(f) != null && R.idade(f) < 35).length, perto = fs.filter(f => R.idade(f) != null && R.idade(f) >= (+R.cfg.idadeAposentacao || 65) - 5).length, semData = fs.filter(f => R.idade(f) == null).length;
    c.innerHTML += `<div class="grelha g4" style="margin-top:16px"><div class="kpi"><span class="rot">Jovens (menos de 35 anos)</span><span class="val">${jovens}</span><span class="sub">${fs.length ? R.num(100 * jovens / fs.length, 1) : 0}% do efectivo</span></div><div class="kpi"><span class="rot">A 5 anos ou menos do limite de idade</span><span class="val">${perto}</span><span class="sub">${fs.length ? R.num(100 * perto / fs.length, 1) : 0}% do efectivo</span></div><div class="kpi"><span class="rot">Idade média</span><span class="val">${media(fs)}</span><span class="sub">H ${media(fs.filter(f => f.sexo !== 'F'))} · M ${media(fs.filter(f => f.sexo === 'F'))}</span></div><div class="kpi"><span class="rot">Sem data de nascimento</span><span class="val">${semData}</span><span class="sub">a completar nas fichas</span></div></div>
      <div class="cartao"><h3>Idade Média por Carreira e Sexo</h3><div id="x3">${tabMed}</div></div>
      <div class="cartao"><h3>Carreira × Faixa Etária</h3><div id="x4">${R.htmlCruzada(cz3, 'Carreira')}</div></div>
      <div class="grelha g2"><div class="cartao"><h3>Tipo de Escola / Sector × Faixa Etária</h3><div id="x5">${R.htmlCruzada(cz4, 'Tipo de escola')}</div></div><div class="cartao"><h3>Posto Administrativo × Faixa Etária</h3><div id="x6">${R.htmlCruzada(cz5, 'Posto administrativo')}</div></div></div>
      <div class="cartao"><h3>Idade com que Entraram no Estado</h3><div id="x7">${R.htmlCruzada(cz6, 'Idade de ingresso')}</div></div>`;
    exportar = () => R.exportarExcel('Estrutura etaria ' + R.hoje(), [{ nome: 'Faixa etária', linhas: R.cruzadaParaLinhas(cz, 'Faixa etária') }, { nome: 'Tempo de serviço', linhas: R.cruzadaParaLinhas(cz2, 'Tempo de serviço') }, { nome: 'Carreira x idade', linhas: R.cruzadaParaLinhas(cz3, 'Carreira') }, { nome: 'Escola x idade', linhas: R.cruzadaParaLinhas(cz4, 'Tipo de escola') }, { nome: 'Posto x idade', linhas: R.cruzadaParaLinhas(cz5, 'Posto administrativo') }, { nome: 'Idade de ingresso', linhas: R.cruzadaParaLinhas(cz6, 'Idade de ingresso') }]);
    html = () => `<h3>Faixa Etária × Sexo</h3>${R.$('#x1').innerHTML}<h3>Tempo de Serviço × Sexo</h3>${R.$('#x2').innerHTML}<h3>Idade Média por Carreira e Sexo</h3>${R.$('#x3').innerHTML}<h3>Carreira × Faixa Etária</h3>${R.$('#x4').innerHTML}<h3>Tipo de Escola × Faixa Etária</h3>${R.$('#x5').innerHTML}<h3>Posto Administrativo × Faixa Etária</h3>${R.$('#x6').innerHTML}<h3>Idade de Ingresso</h3>${R.$('#x7').innerHTML}`; paisagem = true;
  } else if (id === 'provimento') {
    const cz = R.cruzada(fs, f => f.carreira, f => f.tipoProvimento, R.PROVIMENTOS.filter(p => fs.some(f => f.tipoProvimento === p)));
    const cz2 = R.cruzada(fs, f => f.relacaoQuadro, f => f.sexo === 'F' ? 'Mulheres' : 'Homens', ['Homens', 'Mulheres']);
    const cz3 = R.cruzada(R.dados.funcionarios, f => f.situacao || 'Activo', f => f.sexo === 'F' ? 'Mulheres' : 'Homens', ['Homens', 'Mulheres'], R.SITUACOES);
    c.innerHTML = `<div class="cartao"><h3>Carreira × Tipo de Provimento</h3><div id="x1">${R.htmlCruzada(cz, 'Carreira')}</div></div><div class="grelha g2"><div class="cartao"><h3>Relação com o Quadro</h3><div id="x2">${R.htmlCruzada(cz2, 'Relação com o quadro')}</div></div><div class="cartao"><h3>Situação (Todos os Registos)</h3><div id="x3">${R.htmlCruzada(cz3, 'Situação')}</div></div></div>`;
    exportar = () => R.exportarExcel('Provimento ' + R.hoje(), [{ nome: 'Provimento', linhas: R.cruzadaParaLinhas(cz, 'Carreira') }, { nome: 'Relação quadro', linhas: R.cruzadaParaLinhas(cz2, 'Relação com o quadro') }, { nome: 'Situação', linhas: R.cruzadaParaLinhas(cz3, 'Situação') }]);
    html = () => ['x1', 'x2', 'x3'].map(x => R.$('#' + x).innerHTML).join('<br>'); paisagem = true;
  } else if (id === 'habilitacoes') {
    const cz = R.cruzada(fs, f => f.carreira, f => f.nivelAcademico || 'Não indicado', R.NIVEIS_ACAD.concat(['Não indicado']));
    const semPP = fs.filter(f => R.eDocente(f) && /Sem formação|Estudos Gerais/i.test(f.habProfissionais || ''));
    const cand = fs.filter(f => R.elegibilidade(f).mudanca);
    c.innerHTML = `<div class="cartao"><h3>Carreira × Nível Académico</h3><div id="x1">${R.htmlCruzada(cz, 'Carreira')}</div></div><div class="grelha g2"><div class="cartao"><h3>Docentes sem formação profissional registada (${semPP.length})</h3><div id="t1"></div></div><div class="cartao"><h3>Habilitação superior à carreira (${cand.length})</h3><div id="t2"></div></div></div>`;
    R.tabela(R.$('#t1'), { linhas: semPP, nomeExport: 'Docentes sem formacao profissional', cols: [{ l: 'Nome', k: 'nome' }, { l: 'Carreira', k: 'carreira' }, { l: 'Hab. lit.', k: 'habLiterarias' }, { l: 'Local', v: R.local }], aoClicar: id => R.irPara('#/funcionario/' + id) });
    R.tabela(R.$('#t2'), { linhas: cand, nomeExport: 'Candidatos a mudanca de carreira', cols: [{ l: 'Nome', k: 'nome' }, { l: 'Carreira', k: 'carreira' }, { l: 'Nível académico', k: 'nivelAcademico' }, { l: 'Especialidade', k: 'especialidade' }], aoClicar: id => R.irPara('#/funcionario/' + id) });
    exportar = () => R.exportarExcel('Habilitacoes ' + R.hoje(), [{ nome: 'Carreira x nível', linhas: R.cruzadaParaLinhas(cz, 'Carreira') }]);
    html = () => R.$('#x1').innerHTML; paisagem = true;
  } else if (id === 'movimentos' || id === 'assiduidade') {
    const ano = new Date().getFullYear();
    Object.assign(st, Object.assign({ de: ano + '-01-01', ate: R.hoje() }, st));
    c.innerHTML = `<div class="cartao"><div class="barra-filtros"><label>De<input type="date" id="p-de" value="${st.de}"></label><label>Até<input type="date" id="p-ate" value="${st.ate}"></label></div><div id="x1"></div><div id="t1" style="margin-top:12px"></div></div>`;
    ['de', 'ate'].forEach(k => R.$('#p-' + k).onchange = e => { st[k] = e.target.value; R.encaminhar(); });
    if (id === 'movimentos') {
      const ms = R.dados.movimentos.filter(m => (m.data || '') >= st.de && (m.data || '') <= st.ate);
      const cz = R.cruzada(ms, m => m.tipo, m => m.estado || '–');
      R.$('#x1').innerHTML = R.htmlCruzada(cz, 'Tipo de acto');
      R.tabela(R.$('#t1'), { linhas: ms, nomeExport: 'Movimentos', cols: [{ l: 'Data', v: m => m.data, f: m => R.fd(m.data) }, { l: 'Funcionário', v: m => (R.porId('funcionarios', m.funcionarioId) || {}).nome || '' }, { l: 'Acto', k: 'tipo' }, { l: 'Despacho', k: 'despacho' }, { l: 'Estado', k: 'estado' }] });
      exportar = () => R.exportarExcel('Movimentos ' + st.de + ' a ' + st.ate, [{ nome: 'Resumo', linhas: R.cruzadaParaLinhas(cz, 'Tipo de acto') }, { nome: 'Lista', linhas: [['Data', 'Funcionário', 'Acto', 'Despacho', 'Estado', 'Descrição']].concat(ms.map(m => [R.fd(m.data), (R.porId('funcionarios', m.funcionarioId) || {}).nome || '', m.tipo, m.despacho || '', m.estado || '', m.descricao || ''])) }]);
    } else {
      const as = R.dados.ausencias.filter(a => (a.inicio || '') >= st.de && (a.inicio || '') <= st.ate);
      const cz = R.cruzada(as, a => R.local(R.porId('funcionarios', a.funcionarioId) || {}) || '(sem local)', a => a.tipo);
      R.$('#x1').innerHTML = R.htmlCruzada(cz, 'Local (n.º de registos)') + `<p class="mudo">Total de dias: ${as.reduce((s, a) => s + (+a.dias || 0), 0)}</p>`;
      exportar = () => R.exportarExcel('Assiduidade ' + st.de + ' a ' + st.ate, [{ nome: 'Resumo', linhas: R.cruzadaParaLinhas(cz, 'Local') }, { nome: 'Lista', linhas: [['Funcionário', 'Tipo', 'Início', 'Fim', 'Dias', 'Motivo']].concat(as.map(a => [(R.porId('funcionarios', a.funcionarioId) || {}).nome || '', a.tipo, R.fd(a.inicio), R.fd(a.fim), a.dias, a.motivo || ''])) }]);
    }
    html = () => `<p>Período: ${R.fd(st.de)} a ${R.fd(st.ate)}</p>` + R.$('#x1').innerHTML; paisagem = true;
  } else if (id === 'saidas') {
    const saidas = R.dados.funcionarios.filter(f => !R.activo(f));
    const ano = f => { const m = R.dados.movimentos.filter(x => x.funcionarioId === f.id && R.TIPOS_MOV.some(t => t.t === x.tipo && t.efeito && t.efeito.situacao === f.situacao)).sort((a, b) => (b.data || '').localeCompare(a.data || ''))[0]; return m ? (m.data || m.ano || '').slice(0, 4) || 's/ data' : 's/ data'; };
    const cz = R.cruzada(saidas, ano, f => f.situacao);
    const anoAct = String(new Date().getFullYear() - 1);
    const saidasAno = saidas.filter(f => ano(f) === anoAct).length;
    c.innerHTML = `<div class="cartao"><h3>Saídas por Ano e Motivo</h3><div id="x1">${R.htmlCruzada(cz, 'Ano')}</div><p class="mudo">Taxa de saída em ${anoAct}: ${R.pct(saidasAno, fs.length + saidasAno)} (${saidasAno} saídas sobre o efectivo médio aproximado).</p></div><div class="cartao"><div id="t1"></div></div>`;
    R.tabela(R.$('#t1'), { linhas: saidas, nomeExport: 'Saidas', cols: [{ l: 'Nome', k: 'nome' }, { l: 'Situação', k: 'situacao' }, { l: 'Ano', v: ano }, { l: 'Carreira', k: 'carreira' }, { l: 'Último local', v: R.local }], aoClicar: id => R.irPara('#/funcionario/' + id) });
    exportar = () => R.exportarExcel('Saidas', [{ nome: 'Resumo', linhas: R.cruzadaParaLinhas(cz, 'Ano') }]);
    html = () => R.$('#x1').innerHTML;
  } else if (id === 'periodico') {
    const hoje = new Date(), y = hoje.getFullYear();
    Object.assign(st, Object.assign({ tipo: 'Trimestral', ref: R.hoje() }, st));
    const r = R.data(st.ref) || hoje, ano = r.getFullYear(), mes = r.getMonth();
    const meses = { Mensal: 1, Trimestral: 3, Semestral: 6, Anual: 12 }[st.tipo] || 3;
    const ini = new Date(ano, Math.floor(mes / meses) * meses, 1), fim = new Date(ini.getFullYear(), ini.getMonth() + meses, 0);
    const de = R.iso(ini), ate = R.iso(fim), noP = d => d && d >= de && d <= ate;
    const nomeP = st.tipo === 'Mensal' ? R.MESES[ini.getMonth()] + ' de ' + ano : st.tipo === 'Anual' ? 'Ano de ' + ano : (st.tipo === 'Trimestral' ? (ini.getMonth() / 3 + 1) + '.º trimestre' : (ini.getMonth() / 6 + 1) + '.º semestre') + ' de ' + ano;
    const ms = R.dados.movimentos.filter(m => noP(m.dataEfeito || m.data));
    const tipoMov = t => R.TIPOS_MOV.find(x => x.t === t) || {};
    const ent = R.dados.funcionarios.filter(f => noP(f.dataIngresso) || noP(f.dataColocacao) && !noP(f.dataIngresso));
    const sai = ms.filter(m => { const e = tipoMov(m.tipo).efeito; return e && e.situacao && !R.SITUACOES_ACTIVAS.includes(e.situacao); });
    const as = R.dados.ausencias.filter(a => noP(a.inicio));
    const efectivo = fs.length;
    c.innerHTML = `<div class="cartao"><div class="barra-filtros"><label>Periodicidade<select id="pp-t">${['Mensal', 'Trimestral', 'Semestral', 'Anual'].map(t => `<option ${t === st.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Data de referência<input type="date" id="pp-r" value="${st.ref}"></label><div class="mudo" style="padding-bottom:9px">Período: <b>${nomeP}</b> (${R.fd(de)} a ${R.fd(ate)})</div></div></div>
     <div id="x1"><div class="grelha g4" style="margin-top:14px"><div class="kpi"><span class="ic-kpi">${R.ic('users')}</span><span class="rot">Efectivo activo</span><span class="val">${efectivo}</span><span class="sub">${fs.filter(f => f.sexo === 'F').length} mulheres</span></div><div class="kpi"><span class="ic-kpi">${R.ic('trending-up')}</span><span class="rot">Entradas</span><span class="val">${ent.length}</span><span class="sub">ingressos e colocações</span></div><div class="kpi"><span class="ic-kpi">${R.ic('log-out')}</span><span class="rot">Saídas</span><span class="val">${sai.length}</span><span class="sub">aposentação, transferência, óbito…</span></div><div class="kpi"><span class="ic-kpi">${R.ic('repeat')}</span><span class="rot">Actos registados</span><span class="val">${ms.length}</span><span class="sub">${as.length} ausências · ${as.reduce((s, a) => s + (+a.dias || 0), 0)} dias</span></div></div>
     <div class="grelha g2" style="margin-top:14px"><div class="cartao"><h3>Movimentos por Tipo</h3><div class="graf"><canvas id="pp-g1"></canvas></div><div id="pp-c1"></div></div><div class="cartao"><h3>Ausências por Tipo (Dias)</h3><div class="graf"><canvas id="pp-g2"></canvas></div><div id="pp-c2"></div></div></div>
     <div class="cartao" style="margin-top:14px"><h3>Entradas e Saídas</h3><table class="simples"><thead><tr><th>Nome</th><th>Movimento</th><th>Data</th><th>Local</th></tr></thead><tbody>${ent.map(f => `<tr><td>${R.esc(f.nome)}</td><td>Entrada</td><td>${R.fd(noP(f.dataIngresso) ? f.dataIngresso : f.dataColocacao)}</td><td>${R.esc(R.local(f))}</td></tr>`).concat(sai.map(m => { const f = R.porId('funcionarios', m.funcionarioId) || {}; return `<tr><td>${R.esc(f.nome || '')}</td><td>${R.esc(m.tipo)}</td><td>${R.fd(m.dataEfeito || m.data)}</td><td>${R.esc(R.local(f))}</td></tr>`; })).join('') || '<tr><td colspan="4" class="mudo">Sem entradas nem saídas no período.</td></tr>'}</tbody></table></div></div>`;
    R.$('#pp-t').onchange = e => { st.tipo = e.target.value; R.encaminhar(); };
    R.$('#pp-r').onchange = e => { st.ref = e.target.value || R.hoje(); R.encaminhar(); };
    const cm = R.contar(ms, m => m.tipo), ca = {}; as.forEach(a => ca[a.tipo || '–'] = (ca[a.tipo || '–'] || 0) + (+a.dias || 0));
    const C = R.CORES;
    R.grafico(R.$('#pp-g1'), { type: 'bar', data: { labels: Object.keys(cm), datasets: [{ label: 'Actos', data: Object.values(cm), backgroundColor: C[0], borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } });
    R.grafico(R.$('#pp-g2'), { type: 'doughnut', data: { labels: Object.keys(ca), datasets: [{ data: Object.values(ca), backgroundColor: C }] }, options: { cutout: '60%' } });
    exportar = () => R.exportarExcel('Relatorio ' + st.tipo.toLowerCase() + ' ' + de + ' a ' + ate, [
      { nome: 'Resumo', titulo: 'Relatório ' + st.tipo.toLowerCase() + ' – ' + nomeP, linhas: [['Indicador', 'Valor'], ['Período', R.fd(de) + ' a ' + R.fd(ate)], ['Efectivo activo', efectivo], ['Mulheres', fs.filter(f => f.sexo === 'F').length], ['Entradas', ent.length], ['Saídas', sai.length], ['Actos registados', ms.length], ['Ausências (registos)', as.length], ['Ausências (dias)', as.reduce((s, a) => s + (+a.dias || 0), 0)]] },
      { nome: 'Movimentos', linhas: [['Data', 'Funcionário', 'Acto', 'Despacho', 'Estado']].concat(ms.map(m => [R.fd(m.dataEfeito || m.data), (R.porId('funcionarios', m.funcionarioId) || {}).nome || '', m.tipo, m.despacho || '', m.estado || ''])) },
      { nome: 'Ausências', linhas: [['Funcionário', 'Tipo', 'Início', 'Fim', 'Dias']].concat(as.map(a => [(R.porId('funcionarios', a.funcionarioId) || {}).nome || '', a.tipo, R.fd(a.inicio), R.fd(a.fim), a.dias])) },
      { nome: 'Entradas e saídas', linhas: [['Nome', 'Movimento', 'Data', 'Local']].concat(ent.map(f => [f.nome, 'Entrada', R.fd(noP(f.dataIngresso) ? f.dataIngresso : f.dataColocacao), R.local(f)]), sai.map(m => { const f = R.porId('funcionarios', m.funcionarioId) || {}; return [f.nome || '', m.tipo, R.fd(m.dataEfeito || m.data), R.local(f)]; })) }], { titulo: 'Relatório ' + st.tipo.toLowerCase() + ' de Recursos Humanos – ' + nomeP });
    html = () => R.$('#x1').innerHTML.replace(/<canvas[^>]*><\/canvas>/g, '');
  } else if (id === 'qualidade') {
    const linhas = fs.map(f => ({ id: f.id, nome: f.nome, local: R.local(f), falta: R.emFalta(f) })).filter(l => l.falta.length);
    const cont = {}; R.CAMPOS_ESSENCIAIS.forEach(([, l]) => cont[l] = fs.filter(f => R.emFalta(f).includes(l)).length);
    c.innerHTML = `<div class="grelha g4">${Object.entries(cont).map(([l, n]) => `<div class="kpi ${n ? 'alerta' : ''}"><span class="rot">Sem ${l}</span><span class="val">${n}</span><span class="sub">${R.pct(fs.length - n, fs.length)} preenchido</span></div>`).join('')}</div><div class="cartao" style="margin-top:16px"><div id="t1"></div></div>`;
    R.tabela(R.$('#t1'), { linhas, nomeExport: 'Fichas incompletas', ord: 2, dir: -1, cols: [{ l: 'Nome', k: 'nome' }, { l: 'Local', k: 'local' }, { l: 'N.º em falta', num: true, v: l => l.falta.length }, { l: 'Dados em falta', v: l => l.falta.join(', ') }], aoClicar: id => R.irPara('#/funcionario/' + id + '/editar') });
    exportar = () => R.exportarExcel('Fichas incompletas', [{ nome: 'Incompletas', linhas: [['Nome', 'Local', 'Dados em falta']].concat(linhas.map(l => [l.nome, l.local, l.falta.join(', ')])) }]);
    html = () => `<table><tr><th>Nome</th><th>Local</th><th>Dados em falta</th></tr>${linhas.map(l => `<tr><td>${R.esc(l.nome)}</td><td>${R.esc(l.local)}</td><td>${R.esc(l.falta.join(', '))}</td></tr>`).join('')}</table>`;
  }
  if (id === 'qualidade') c.insertAdjacentHTML('afterbegin', '<div class="caixa-info" style="margin-bottom:12px">Para a verificação completa (duplicados, referências inválidas, datas impossíveis, níveis fora da carreira) com registo do tratamento, abra <a href="#/qualidade">Qualidade dos Dados</a>.</div>');
  R.$('#r-xls').onclick = () => { R._grafRel = [...c.querySelectorAll('canvas')].map(cv => ({ titulo: ((cv.closest('.cartao') || {}).querySelector ? (cv.closest('.cartao').querySelector('h3') || {}).textContent : '') || def[2], canvas: cv })); exportar(); setTimeout(() => { R._grafRel = null; }, 0); };
  // 2.4 – os gráficos da página vão para o Word como gráficos nativos (e para a impressão/PDF como imagem), com a ficha técnica
  R.$('#r-imp').onclick = () => R.imprimir(R.cabecalhoDoc(titulo) + html() + R.htmlGraficos(c, 'imagem') + `<p class="peq">Situação a ${R.extenso(R.hoje())} · SGRH-Marávia</p>`, def[2], paisagem);
  R.$('#r-word').onclick = () => R.baixarWord(def[2] + ' ' + R.hoje(), R.cabecalhoDoc(titulo) + html() + R.htmlGraficos(c, 'word') + `<p class="peq">Situação a ${R.extenso(R.hoje())} · SGRH-Marávia</p>`, def[2], { paisagem, assunto: 'Relatórios e Estatísticas – ' + def[2], palavras: 'Relatório; Estatística; RH; SDEJT; Marávia; ' + def[2], categoria: 'Relatório de Recursos Humanos', fonte: 'Calibri', tamanho: 10.5 });
});

/* SGRH-Marávia – Funcionários: lista, ficha individual, edição, processo individual */
'use strict';

R.camposFuncionario = () => [
  { sep: 'Identificação' },
  { k: 'nome', l: 'Nome completo (sem abreviaturas)', req: true, w: 4 },
  { k: 'sexo', l: 'Sexo', t: 'select', op: R.SEXOS, req: true, w: 1 },
  { k: 'dataNasc', l: 'Data de nascimento', t: 'date', w: 1 },
  { k: 'nProcesso', l: 'N.º do processo individual', w: 2 },
  { k: 'cracha', l: 'N.º de crachá / e-SIP', w: 2 },
  { k: 'nuit', l: 'NUIT', w: 2, ph: '9 dígitos' },
  { k: 'bi', l: 'N.º do BI', w: 2 },
  { k: 'biEmissao', l: 'BI – data de emissão', t: 'date', w: 2 },
  { k: 'biValidade', l: 'BI – validade', t: 'date', w: 2 },
  { k: 'biLocal', l: 'BI – local de emissão', w: 2 },
  { k: 'estadoCivil', l: 'Estado civil', t: 'select', op: R.ESTADOS_CIVIS, w: 2 },
  { k: 'naturalidade', l: 'Naturalidade', t: 'datalist', op: () => R.uniq(R.dados.funcionarios.map(f => f.naturalidade)), w: 2 },
  { k: 'provinciaNat', l: 'Província de naturalidade', t: 'select', op: R.PROVINCIAS, w: 2 },
  { k: 'nacionalidade', l: 'Nacionalidade', t: 'datalist', op: ['Moçambicana'], def: 'Moçambicana', w: 2 },
  { k: 'nomePai', l: 'Nome do pai', w: 3 },
  { k: 'nomeMae', l: 'Nome da mãe', w: 3 },
  { k: 'mesProvaVida', l: 'Mês da prova de vida (excepção)', t: 'select', op: () => R.MESES.map((m, i) => [String(i + 1), m]), vazio: 'Mês do aniversário', w: 2, ajuda: 'Preencha só se a prova de vida for feita noutro mês.' },
  { sep: 'Contactos e dados bancários' },
  { k: 'telefone', l: 'Telefone', w: 2 }, { k: 'telefone2', l: 'Telefone alternativo', w: 2 }, { k: 'email', l: 'Correio electrónico', t: 'email', w: 2 },
  { k: 'endereco', l: 'Residência / endereço', w: 3 }, { k: 'contactoEmergencia', l: 'Contacto de emergência (nome e telefone)', w: 3 },
  { k: 'banco', l: 'Banco', t: 'datalist', op: ['BIM', 'BCI', 'Standard Bank', 'Absa', 'Moza Banco', 'FNB', 'Banco Mais', 'Letshego', 'Access Bank', 'Nedbank', 'Ecobank'], w: 2 }, { k: 'nib', l: 'NIB', w: 4, ajuda: 'Necessário para o processamento no e-Folha.' },
  { sep: 'Carreira e provimento (SCR – Decreto n.º 36/2025)' },
  { k: 'carreira', l: 'Carreira profissional', t: 'select', op: () => R.CARREIRAS.map(c => [c.n, c.n + ' (níveis ' + c.min + '–' + c.max + ')']), req: true, w: 4 },
  { k: 'nivelTSU', l: 'Nível salarial (1–21)', t: 'number', min: 1, max: 21, w: 1 },
  { k: 'escalaoTSU', l: 'Escalão', t: 'select', op: R.ESCALOES, w: 1 },
  { k: 'dataNivel', l: 'No nível desde', t: 'date', w: 1 },
  { k: 'dataEscalao', l: 'No escalão desde', t: 'date', w: 1 },
  { k: 'classe', l: 'Classe (sistema antigo)', t: 'select', op: R.CLASSES_ANTIGAS, w: 1, ajuda: 'Histórico' },
  { k: 'escalao', l: 'Escalão (antigo)', w: 1 },
  { k: 'tipoProvimento', l: 'Tipo de provimento', t: 'select', op: R.PROVIMENTOS, w: 2 },
  { k: 'dataIngresso', l: 'Ingresso no Aparelho do Estado', t: 'date', w: 2, ajuda: 'Base do tempo de serviço' },
  { k: 'dataCarreira', l: 'Ingresso na carreira actual', t: 'date', w: 2 },
  { k: 'dataNomeacao', l: 'Data da nomeação', t: 'date', w: 2 },
  { k: 'vta', l: 'Visto do Tribunal Administrativo', t: 'date', w: 2 },
  { k: 'dataPosse', l: 'Início de funções / posse', t: 'date', w: 2 },
  { k: 'fimContrato', l: 'Fim do contrato (contratados)', t: 'date', w: 2 },
  { sep: 'Percurso de provimento e contagem de tempo' },
  { k: 'dataContrato', l: 'Início do contrato', t: 'date', w: 2, ajuda: 'Se começou como contratado.' },
  { k: 'contratoSemVisto', l: 'O contrato não teve visto do Tribunal Administrativo', t: 'check', w: 2 },
  { k: 'dataNomeacaoProvisoria', l: 'Nomeação provisória', t: 'date', w: 2 },
  { k: 'dataNomeacaoDefinitiva', l: 'Nomeação definitiva', t: 'date', w: 2 },
  { k: 'vtaProvisoria', l: 'Visto do TA da nomeação provisória', t: 'date', w: 2 },
  { k: 'diasDescontar', l: 'Dias a descontar (faltas injustificadas, licenças sem vencimento…)', t: 'number', w: 2, ajuda: 'Somam-se às faltas injustificadas e licenças sem vencimento registadas na Assiduidade.' },
  { k: 'situacao', l: 'Situação', t: 'select', op: R.SITUACOES, def: 'Activo', w: 2 },
  { k: 'relacaoQuadro', l: 'Relação com o quadro', t: 'select', op: R.RELACAO_QUADRO, w: 3 },
  { k: 'categoriaSAD', l: 'Ficha de avaliação (SAD)', t: 'select', op: [['direccao', 'Direcção, Chefia e Confiança'], ['tecnico', 'Técnico e Administrativo'], ['apoio', 'Apoio Geral e Técnico']], vazio: 'Automático', w: 3 },
  { sep: 'Colocação e função' },
  { k: 'unidadeId', l: 'Local de trabalho (escola / sector)', t: 'unidade', w: 4 },
  { k: 'sector', l: 'Sector / repartição (sede)', t: 'datalist', op: R.SECTORES, w: 2 },
  { k: 'funcao', l: 'Função exercida', t: 'datalist', op: () => R.uniq(R.FUNCOES.concat(R.dados.funcionarios.map(f => f.funcao))), w: 2 },
  { k: 'disciplina', l: 'Classe / disciplina leccionada', t: 'datalist', op: R.DISCIPLINAS, w: 2 },
  { k: 'turno', l: 'Turno', t: 'select', op: [['1.º turno', '1º turno'], ['2.º turno', '2º turno'], ['3.º turno / nocturno', '3º turno / nocturno'], ['Dois turnos', 'Dois turnos']], w: 1 },
  { k: 'dataColocacao', l: 'Colocado desde', t: 'date', w: 1 },
  { sep: 'Habilitações e formação' },
  { k: 'habLiterarias', l: 'Habilitações literárias', t: 'datalist', op: R.HAB_LITERARIAS, w: 2 },
  { k: 'habProfissionais', l: 'Habilitações profissionais', t: 'datalist', op: R.HAB_PROF, w: 2 },
  { k: 'nivelAcademico', l: 'Nível académico (avaliação de potencial)', t: 'select', op: R.NIVEIS_ACAD, w: 2 },
  { k: 'especialidade', l: 'Área / especialidade', t: 'datalist', op: () => R.uniq(R.dados.funcionarios.map(f => f.especialidade)), w: 2 },
  { k: 'instituicaoFormacao', l: 'Instituição de formação', w: 2 }, { k: 'anoConclusao', l: 'Ano de conclusão', t: 'number', min: 1950, max: 2100, w: 1 },
  { k: 'formacaoPedagogica', l: 'Possui formação psicopedagógica', t: 'check', w: 1 },
  { k: 'emFormacao', l: 'Em formação (trabalhador-estudante)', t: 'check', w: 2 }, { k: 'cursoEmFormacao', l: 'Curso e instituição (se em formação)', w: 4 },
  { k: 'grauEmFormacao', l: 'Grau em curso', t: 'select', op: ['', 'Médio', 'Licenciatura', 'Mestrado', 'Doutoramento'], w: 2 }, { k: 'inicioFormacao', l: 'Ano de início do curso', t: 'number', min: 1990, max: 2100, w: 1 }, { k: 'duracaoFormacao', l: 'Duração (anos)', t: 'select', op: ['', '2', '3', '4', '5', '6'], w: 1 },
  { sep: 'Observações' },
  { k: 'observacoes', l: 'Observações', t: 'textarea', w: 6 },
];

/* ---------------- Lista ---------------- */
R.rota('/funcionarios', function (el) {
  const st = R.estado.filtroFunc = R.estado.filtroFunc || { q: '', sit: 'activos', car: '', un: '', sexo: '', prov: '', hab: '', tipo: '' };
  const us = R.ordenarPor(R.dados.unidades, u => u.nome);
  el.innerHTML = R.cabPagina('Funcionários', 'Cadastro do pessoal docente e não docente – ficha individual, carreira, colocação e processo.',
    `${R.pode('editar') ? '<a class="btn prim" href="#/funcionario/novo">＋ Novo Funcionário</a>' : ''}<button class="btn" id="exp-completo">⬇ Exportar Fichas Completas</button>`) +
    `<div class="cartao"><div class="barra-filtros">
      <label style="flex:1;min-width:220px">Pesquisa<input id="f-q" type="search" value="${R.esc(st.q)}" placeholder="Nome, crachá, NUIT, BI, função…"></label>
      <label>Situação<select id="f-sit"><option value="activos">Em actividade</option><option value="">Todas</option>${R.SITUACOES.map(s => `<option>${s}</option>`).join('')}</select></label>
      <label>Carreira<select id="f-car"><option value="">Todas</option>${R.uniq(R.dados.funcionarios.map(f => f.carreira)).map(c => `<option>${R.esc(c)}</option>`).join('')}</select></label>
      <label>Local de trabalho<select id="f-un" style="max-width:220px"><option value="">Todos</option>${us.map(u => `<option value="${u.id}">${R.esc(u.nome)}</option>`).join('')}</select></label>
      <label>Sexo<select id="f-sexo"><option value="">Ambos</option><option value="M">Masculino</option><option value="F">Feminino</option></select></label>
      <label>Provimento<select id="f-prov"><option value="">Todos</option>${R.PROVIMENTOS.map(p => `<option>${p}</option>`).join('')}</select></label>
      <label>Nível académico<select id="f-hab"><option value="">Todos</option>${R.NIVEIS_ACAD.map(p => `<option>${p}</option>`).join('')}<option value="-">Não indicado</option></select></label>
      <label>Tipo<select id="f-tipo"><option value="">Todos</option><option value="d">Docentes</option><option value="nd">Não docentes</option><option value="ch">Direcção e chefia</option></select></label>
      <button class="btn" id="f-limpar">Limpar</button></div><div id="t-func"></div></div>`;
  for (const [id, k] of [['f-sit', 'sit'], ['f-car', 'car'], ['f-un', 'un'], ['f-sexo', 'sexo'], ['f-prov', 'prov'], ['f-hab', 'hab'], ['f-tipo', 'tipo']]) R.$('#' + id).value = st[k];
  const filtrar = () => {
    const t = R.semAcento(st.q);
    return R.dados.funcionarios.filter(f => {
      if (st.sit === 'activos' ? !R.activo(f) : (st.sit && (f.situacao || 'Activo') !== st.sit)) return false;
      if (st.car && f.carreira !== st.car) return false;
      if (st.un && f.unidadeId !== st.un) return false;
      if (st.sexo && f.sexo !== st.sexo) return false;
      if (st.prov && f.tipoProvimento !== st.prov) return false;
      if (st.hab && (st.hab === '-' ? f.nivelAcademico : f.nivelAcademico !== st.hab)) return false;
      if (st.tipo === 'd' && !R.eDocente(f)) return false;
      if (st.tipo === 'nd' && R.eDocente(f)) return false;
      if (st.tipo === 'ch' && R.categoriaSAD(f) !== 'direccao') return false;
      if (t && !R.semAcento([f.nome, f.cracha, f.nuit, f.bi, f.nProcesso, f.funcao, f.especialidade].join(' ')).includes(t)) return false;
      return true;
    });
  };
  const tab = R.tabela(R.$('#t-func'), {
    linhas: filtrar(), nomeExport: 'Lista de funcionários', tituloImpressao: 'LISTA NOMINAL DE FUNCIONÁRIOS', ord: 1,
    cols: [
      { l: '', exp: false, f: f => R.fotoHtml(f, 30), w: '40px' },
      { l: 'Nome', k: 'nome', f: f => `<b>${R.esc(f.nome)}</b><br><small>Proc. ${R.esc(f.nProcesso || '–')} · Crachá ${R.esc(f.cracha || '–')}</small>` , v: f => f.nome },
      { l: 'Sexo', k: 'sexo' },
      { l: 'Idade', num: true, v: f => R.idade(f), f: f => R.idade(f) ?? '' },
      { l: 'Carreira', k: 'carreira' },
      { l: 'Nível/Esc.', v: f => R.nivelEsc(f) || R.classeAntiga(f), f: f => R.nivelEsc(f) ? `<b>${R.nivelEsc(f)}</b>` : `<small class="mudo">${R.esc(R.classeAntiga(f))}</small>` },
      { l: 'Função', k: 'funcao' },
      { l: 'Local de trabalho', v: R.local, f: f => R.esc(R.local(f)) },
      { l: 'Provimento', k: 'tipoProvimento' },
      { l: 'Hab.', v: f => f.nivelAcademico || '', f: f => R.esc(f.nivelAcademico || '') },
      { l: 'Situação', v: f => f.situacao || 'Activo', f: R.etiquetaSituacao },
    ],
    aoClicar: id => R.irPara('#/funcionario/' + id)
  });
  const ligar = (id, k, ev = 'onchange') => R.$('#' + id)[ev] = e => { st[k] = e.target.value; tab.actualizar(filtrar()); };
  ligar('f-q', 'q', 'oninput'); ligar('f-sit', 'sit'); ligar('f-car', 'car'); ligar('f-un', 'un'); ligar('f-sexo', 'sexo'); ligar('f-prov', 'prov'); ligar('f-hab', 'hab'); ligar('f-tipo', 'tipo');
  R.$('#f-limpar').onclick = () => { R.estado.filtroFunc = null; R.encaminhar(); };
  R.$('#exp-completo').onclick = () => R.exportarFichas(filtrar());
});

R.exportarFichas = function (lista) {
  const campos = R.camposFuncionario().filter(c => c.k);
  const cab = ['ID'].concat(campos.map(c => c.l), ['Local de trabalho (nome)', 'Idade', 'Tempo de serviço (anos)', 'Data prevista de aposentação']);
  const linhas = [cab].concat(lista.map(f => [f.id].concat(campos.map(c => { let v = f[c.k]; if (c.k === 'unidadeId') v = R.local(f); if (c.t === 'date') v = R.fd(v); if (c.t === 'check') v = v ? 'Sim' : ''; return v == null ? '' : v; }), [R.local(f), R.idade(f) ?? '', R.tempoServico(f) != null ? Math.floor(R.tempoServico(f)) : '', R.fd(R.dataAposentacao(f))])));
  R.exportarExcel('Fichas de funcionários ' + R.hoje(), [{ nome: 'Funcionários', linhas }]);
};

/* ---------------- Ficha ---------------- */
R.rota('/funcionario/novo', el => R.editarFuncionario(el, null));
R.rota('/funcionario/:id/editar', (el, id) => R.editarFuncionario(el, id));
R.rota('/funcionario/:id', (el, id) => R.fichaFuncionario(el, id, 'resumo'));
R.rota('/funcionario/:id/:sep', (el, id, sep) => R.fichaFuncionario(el, id, sep));

R.editarFuncionario = function (el, id) {
  const f = id ? R.porId('funcionarios', id) : { situacao: 'Activo', nacionalidade: 'Moçambicana', relacaoQuadro: 'AQ: desempenho normal', nProcesso: R.proximoNProcesso() };
  if (!f) { el.innerHTML = '<div class="vazio">Funcionário não encontrado.</div>'; return; }
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">O seu perfil é apenas de consulta.</div>'; return; }
  el.innerHTML = R.cabPagina(id ? 'Editar Ficha – ' + R.esc(f.nome) : 'Novo Funcionário', 'Os campos marcados com * são obrigatórios. Os dados alimentam o e-SIP, a avaliação de potencial e os relatórios.',
    `<a class="btn" href="${id ? '#/funcionario/' + id : '#/funcionarios'}">Cancelar</a><button class="btn prim" id="gravar-f">💾 Gravar</button>`) +
    `<div class="cartao" id="form-f">${R.form(R.camposFuncionario(), f)}</div><div class="accoes" style="justify-content:flex-end"><button class="btn prim" id="gravar-f2">💾 Gravar</button></div>`;
  const fm = R.$('#form-f');
  // sugestões automáticas
  const car = fm.querySelector('[data-k=carreira]');
  car.addEventListener('change', () => { const c = R.carreira(car.value); const n = fm.querySelector('[data-k=nivelTSU]'); if (c && !n.value) { n.value = c.min; fm.querySelector('[data-k=escalaoTSU]').value = 'A'; } });
  const hl = fm.querySelector('[data-k=habLiterarias]'), hp = fm.querySelector('[data-k=habProfissionais]'), na = fm.querySelector('[data-k=nivelAcademico]');
  const sugNivel = () => { if (na.value) return; const t = (hl.value + ' ' + hp.value).toLowerCase(); na.value = /doutor/.test(t) ? 'Doutoramento' : /mestr/.test(t) ? 'Mestrado' : /licenc|bachar/.test(t) ? 'Licenciatura' : /1[12]ª/.test(t) ? 'Médio' : /(8|9|10)ª/.test(t) ? 'Básico' : /[4-7]ª/.test(t) ? 'Primário' : ''; };
  hl.addEventListener('change', sugNivel); hp.addEventListener('change', sugNivel);
  const gravar = async () => {
    if (!R.validarForm(fm)) return;
    const d = R.lerForm(fm, f);
    d.nome = R.nomeProprio(d.nome);
    const c = R.carreira(d.carreira); if (c) d.regime = c.r;
    if (d.nivelTSU && c && (d.nivelTSU < c.min || d.nivelTSU > c.max)) { if (!await R.confirmar(`O nível ${d.nivelTSU} está fora do intervalo da carreira ${c.n} (${c.min}–${c.max}). Gravar mesmo assim?`)) return; }
    if (d.nuit && !/^\d{9}$/.test(String(d.nuit))) { if (!await R.confirmar('O NUIT normalmente tem 9 dígitos. Gravar mesmo assim?')) return; }
    const dup = R.dados.funcionarios.find(x => x.id !== d.id && ((d.nuit && x.nuit === d.nuit) || (d.cracha && x.cracha === d.cracha) || R.chave(x.nome) === R.chave(d.nome)));
    if (dup && !await R.confirmar(`Já existe um registo semelhante: <b>${R.esc(dup.nome)}</b> (${R.esc(dup.carreira || '')}, ${R.esc(R.local(dup))}). Gravar mesmo assim?`)) return;
    const r = await R.gravar('funcionarios', d);
    R.irPara('#/funcionario/' + r.id);
  };
  R.$('#gravar-f').onclick = gravar; R.$('#gravar-f2').onclick = gravar;
};
R.proximoNProcesso = () => String(Math.max(0, ...R.dados.funcionarios.map(f => parseInt(f.nProcesso, 10) || 0)) + 1).padStart(4, '0');

R.fichaFuncionario = function (el, id, sep) {
  const f = R.porId('funcionarios', id);
  if (!f) { el.innerHTML = '<div class="vazio">Funcionário não encontrado.</div>'; return; }
  const idade = R.idade(f), ts = R.tempoServico(f), da = R.dataAposentacao(f);
  const faltaApos = da ? R.anosDec(R.hoje(), da) : null;
  const nAnexos = R.dados.anexos.filter(a => a.funcionarioId === id).length;
  const seps = [['resumo', 'user', 'Dados da Ficha'], ['percurso', 'history', 'Percurso'], ['carreira', 'trending-up', 'Carreira e TSU'], ['movimentos', 'repeat', 'Movimentos'], ['assiduidade', 'clock', 'Assiduidade'], ['avaliacoes', 'star', 'Avaliações'], ['formacao', 'graduation-cap', 'Formação']].concat(R.pode('remuneracoes') ? [['remuneracao', 'wallet', 'Remunerações']] : []).concat([['processo', 'folder-open', 'Processo Individual'], ['anexos', 'paperclip', 'Anexos (' + nAnexos + ')'], ['historico', 'scroll-text', 'Histórico']]);
  const podeFoto = R.pode('editar');
  el.innerHTML = R.cabPagina('', '', `${R.pode('editar') ? `<a class="btn" href="#/funcionario/${id}/editar">✏️ Editar Ficha</a><button class="btn" id="b-mov">🔁 Registar Movimento</button><button class="btn" id="b-aus">🕒 Registar Ausência</button>` : ''}
    <button class="btn" id="b-doc">📝 Emitir Documento</button><button class="btn prim" id="b-imp">🖨 Ficha Individual</button>${R.pode('admin') ? '<button class="btn perigo" id="b-del">Eliminar</button>' : ''}`, [['#/funcionarios', 'Funcionários']]).replace('<h1></h1>', '') +
   `<div class="ficha-hero"><div class="faixa"></div><div class="corpo">
     <div class="foto-perfil">${f.foto ? `<img src="/anexos/${R.esc(f.foto)}" alt="Fotografia">` : R.iniciais(f.nome)}${podeFoto ? `<label class="mudar" title="Carregar fotografia de perfil">${R.ic('camera', 'p')} ${f.foto ? 'Mudar' : 'Carregar'}<input type="file" id="foto-in" accept="image/*" style="display:none"></label>` : ''}</div>
     <div class="ident"><div class="nome">${R.esc(f.nome)}</div>
      <div class="chips"><span class="chip">${R.ic('briefcase', 'p')}${R.esc(f.carreira || 'Carreira não indicada')}${R.nivelEsc(f) ? ' · nível ' + R.nivelEsc(f) : ''}</span><span class="chip">${R.ic('map-pin', 'p')}${R.esc(R.local(f) || '–')}</span><span class="chip">${R.ic('user', 'p')}${R.esc(f.funcao || '–')}</span></div>
      <div class="chips">${R.etiquetaSituacao(f)} <span class="etiqueta ${R.eQuadro(f) ? 'verde' : 'lar'}">${R.esc(f.tipoProvimento || 'Provimento não indicado')}</span>${f.relacaoQuadro ? ` <span class="etiqueta cinza">${R.esc(f.relacaoQuadro)}</span>` : ''} <span class="mudo" style="font-size:12px">Proc. n.º ${R.esc(f.nProcesso || '–')} · Crachá ${R.esc(f.cracha || '–')}</span></div></div>
     <div class="numeros"><div><b>${idade ?? '–'}</b><small>anos de idade</small></div><div><b>${ts != null ? Math.floor(ts) : '–'}</b><small>anos de serviço</small></div><div><b>${faltaApos != null ? (faltaApos > 0 ? R.tempoTexto(faltaApos) : 'atingido') : '–'}</b><small>p/ limite de idade</small></div></div></div></div>
   <div class="separadores">${seps.map(([k, ic, l]) => `<a href="#/funcionario/${id}/${k}" data-sep="${k}" class="${k === sep ? 'activo' : ''}">${R.ic(ic, 'p')}${l}</a>`).join('')}</div><div id="sep-corpo"></div>`;
  // 2.14.5 (118): ao trocar de separador a página não salta para o topo – a posição de
  // deslocamento guarda-se POR SEPARADOR: ao clicar num separador grava-se a posição do separador
  // ACTUAL, e ao entrar num separador repõe-se a posição dele (se existir); sem posição guardada,
  // a página fica onde está, em vez de saltar para o topo (no telemóvel era onde mais se sentia)
  const chaveScrollSep = k => 'sgrh-scroll-ficha-' + id + '-' + k;
  el.querySelectorAll('.separadores a[data-sep]').forEach(a => { a.addEventListener('click', () => { try { sessionStorage.setItem(chaveScrollSep(sep), String(Math.round(window.scrollY || 0))); } catch (e) { } }); });
  const voltarAoPonto = () => { let y = null; try { const v = sessionStorage.getItem(chaveScrollSep(sep)); if (v !== null) y = +v; } catch (e) { } if (y != null && y >= 0) window.scrollTo(0, y); };
  const b = (s, fn) => { const x = R.$(s); if (x) x.onclick = fn; };
  b('#b-mov', () => R.editarMovimento({ funcionarioId: id }));
  b('#b-aus', () => R.editarAusencia({ funcionarioId: id }));
  b('#b-doc', () => R.irPara('#/documentos?f=' + id));
  b('#b-imp', () => R.imprimirFicha(f));
  b('#b-del', async () => {
    if (!await R.confirmar(`Eliminar definitivamente a ficha de <b>${R.esc(f.nome)}</b>?<br><br>Só é possível quando a ficha não tem movimentos, avaliações, ausências ou formação. Para saídas (transferência, aposentação, falecimento) registe um movimento – a ficha fica no histórico.`, 'Eliminar ficha', 'perigo', 'Eliminar')) return;
    await R.eliminar('funcionarios', id); R.aviso('Ficha eliminada (cópia guardada em eliminados.jsonl).'); R.irPara('#/funcionarios');
  });
  const fi = R.$('#foto-in');
  if (fi) fi.onchange = async () => { const fic = fi.files[0]; if (!fic) return; try { await R.carregarFotoFuncionario(f, fic); R.encaminhar(); } catch (e) { R.erro(e); } };
  const c = R.$('#sep-corpo');
  (R.sepFicha[sep] || R.sepFicha.resumo)(c, f);
  voltarAoPonto();
};
R.carregarFotoFuncionario = async function (f, fic) {
  const img = await R.redimensionarImagem(fic, 600);
  const d = await R.enviarFicheiro('/api/anexos/' + f.id, { ficheiro: img, categoria: 'Fotografia', descricao: 'Fotografia de perfil' });
  R.dados.anexos.push(d); R.reindexar('anexos');
  f.foto = d.ficheiro;
  R.aviso('Fotografia de perfil actualizada.', 'ok');
};

/* Percurso do funcionário: ciclo de vida completo em ordem cronológica (relatório, secção 4.1) */
R.sepFicha = R.sepFicha || {};
R.sepFicha.percurso = function (c, f) {
  const ev = [];
  const add = (data, ic, titulo, texto, futuro) => { if (data) ev.push({ data, ic, titulo, texto, futuro }); };
  add(f.dataNasc, 'user', 'Nascimento', [f.naturalidade, f.provinciaNat].filter(Boolean).join(', '));
  add(f.dataIngresso, 'log-out', 'Ingresso no Aparelho do Estado', f.tipoProvimento || '');
  add(f.vta && f.vta !== f.dataIngresso ? f.vta : '', 'badge-check', 'Visto do Tribunal Administrativo', '');
  add(f.dataNomeacao, 'file-text', 'Nomeação', f.tipoProvimento || '');
  add(f.dataPosse, 'check', 'Início de funções / posse', '');
  add(f.dataCarreira, 'trending-up', 'Ingresso na carreira actual', f.carreira || '');
  add(f.dataColocacao, 'map-pin', 'Colocação actual', R.local(f));
  R.dados.movimentos.filter(m => m.funcionarioId === f.id).forEach(m => add(m.dataEfeito || m.data, 'repeat', m.tipo, [m.despacho ? 'Despacho ' + m.despacho : '', m.descricao, m.estado].filter(Boolean).join(' · ')));
  R.dados.avaliacoes.filter(a => a.funcionarioId === f.id && a.final !== '' && a.final != null).forEach(a => add(a.ano + '-12-31', 'star', 'Avaliação do desempenho ' + a.ano, R.num(+a.final, 2) + ' pontos – ' + (R.classificar(+a.final) || {}).n));
  R.dados.formacoes.filter(x => x.funcionarioId === f.id).forEach(x => add(x.inicio, 'graduation-cap', 'Formação: ' + x.titulo, [x.entidade, x.horas ? x.horas + ' h' : ''].filter(Boolean).join(' · ')));
  R.dados.ausencias.filter(a => a.funcionarioId === f.id && (+a.dias >= 15 || /Licença|Junta/.test(a.tipo))).forEach(a => add(a.inicio, 'clock', a.tipo, R.fd(a.inicio) + ' a ' + R.fd(a.fim) + (a.dias ? ' (' + a.dias + ' dias)' : '')));
  const da = R.dataAposentacao(f); if (R.activo(f) && da) add(da, 'hourglass', 'Limite de idade para aposentação (previsto)', R.cfg.idadeAposentacao + ' anos', true);
  ev.sort((a, b) => a.data.localeCompare(b.data));
  c.innerHTML = `<div class="cartao"><h3>${R.ic('history')} Percurso Administrativo</h3><p class="mudo" style="margin-top:0">Ingresso, nomeação, afectações, movimentos, avaliações, formação, licenças e cessação – em ordem cronológica, sem apagar estados anteriores.</p>
   <div class="linha-tempo">${ev.map(e => `<div class="ev ${e.futuro ? 'futuro' : ''}"><span class="ponto">${R.ic(e.ic)}</span><b>${R.esc(e.titulo)}</b><small>${R.fd(e.data)}${e.futuro ? ' · previsão' : ''}</small><div>${R.esc(e.texto || '')}</div></div>`).join('') || '<div class="vazio">Sem datas registadas.</div>'}</div></div>`;
};

R.dlDados = (pares) => `<dl class="dados">${pares.map(([l, v]) => `<div><dt>${R.esc(l)}</dt><dd>${v == null || v === '' ? '<span class="mudo">–</span>' : v}</dd></div>`).join('')}</dl>`;
R.sepFicha = R.sepFicha || {};
R.sepFicha.resumo = function (c, f) {
  const e = R.esc;
  const falta = R.emFalta(f);
  c.innerHTML = (falta.length ? `<div class="caixa-info aviso">Dados por completar: ${falta.map(e).join(', ')}.</div>` : '') +
    `<div class="cartao"><h3>Identificação</h3>${R.dlDados([['Nome completo', e(f.nome)], ['Sexo', f.sexo === 'F' ? 'Feminino' : f.sexo === 'M' ? 'Masculino' : ''], ['Data de nascimento', R.fd(f.dataNasc) + (f.dataNasc ? ` (${R.idade(f)} anos)` : '')], ['Naturalidade', e([f.naturalidade, f.provinciaNat].filter(Boolean).join(', '))], ['Nacionalidade', e(f.nacionalidade)], ['Estado civil', e(f.estadoCivil)], ['N.º do BI', e(f.bi) + (f.biValidade ? ` <small>(válido até ${R.fd(f.biValidade)})</small>` : '')], ['NUIT', e(f.nuit)], ['N.º de crachá / e-SIP', e(f.cracha)], ['Filiação', e([f.nomePai, f.nomeMae].filter(Boolean).join(' e '))], ['Telefone', e([f.telefone, f.telefone2].filter(Boolean).join(' / '))], ['Correio electrónico', e(f.email)], ['Residência', e(f.endereco)], ['Contacto de emergência', e(f.contactoEmergencia)], ['Banco / NIB', e([f.banco, f.nib].filter(Boolean).join(' – '))]])}</div>
    <div class="cartao"><h3>${R.ic('hourglass')} Tempo de Serviço</h3>${(() => { const c = R.contagemTempo(f); if (!c) return '<p class="mudo">Sem data de ingresso, contrato ou nomeação.</p>'; return `<table class="tab"><tbody>${c.percurso.map(p => `<tr><td>${R.esc(p.t)}</td><td>${R.fd(p.d)} – ${R.fd(p.ate)}</td></tr>`).join('')}${(f.historicoLocais || []).length ? `<tr><td colspan="2" class="mudo" style="padding-top:8px"><b>Colocações anteriores</b></td></tr>` + f.historicoLocais.map(h => `<tr><td>${R.esc(h.nome || (R.porId('unidades', h.unidadeId) || {}).nome || '–')}</td><td>${h.de ? R.fd(h.de) : '…'} – ${R.fd(h.ate)}${h.despacho ? ' · ' + R.esc(h.despacho) : ''}</td></tr>`).join('') : ''}<tr class="total"><td>Tempo total</td><td><b>${R.amdTexto(c.total)}</b></td></tr>${c.desconto ? `<tr><td>A descontar</td><td>${R.amdTexto(c.descontoAMD)}</td></tr><tr class="total"><td>Tempo efectivo</td><td><b>${R.amdTexto(c.efectivo)}</b></td></tr>` : ''}${c.semVistoDias ? `<tr><td colspan="2" class="mudo">Inclui ${R.amdTexto(c.semVisto)} de contrato sem visto do Tribunal Administrativo.</td></tr>` : ''}</tbody></table><a class="btn peq" style="margin-top:8px" href="#/documentos?modelo=certidaotempo&f=${f.id}">${R.ic('file-badge', 'p')} Certidão de Contagem de Tempo</a>`; })()}</div>
    <div class="cartao"><h3>Carreira, Provimento e Colocação</h3>${R.dlDados([['Carreira', e(f.carreira)], ['Regime', e(f.regime || (R.carreira(f.carreira) || {}).r || '')], ['Nível / escalão (TSU)', R.nivelEsc(f) ? '<b>' + R.nivelEsc(f) + '</b>' : '<span class="etiqueta lar">por enquadrar</span>'], ['Classe / escalão (antigo)', e(R.classeAntiga(f))], ['Tipo de provimento', e(f.tipoProvimento)], ['Relação com o quadro', e(f.relacaoQuadro)], ['Ingresso no Estado', R.fd(f.dataIngresso)], ['Visto do TA', R.fd(f.vta) || e(f.vtaTexto || '')], ['Início de funções', R.fd(f.dataPosse)], ['Na carreira desde', R.fd(f.dataCarreira)], ['No escalão desde', R.fd(f.dataEscalao)], ['Fim do contrato', R.fd(f.fimContrato)], ['Local de trabalho', e(R.local(f))], ['Sector', e(f.sector)], ['Função', e(f.funcao)], ['Classe / disciplina', e(f.disciplina)], ['Turno', e(f.turno)], ['Data prevista do limite de idade', R.fd(R.dataAposentacao(f))]])}</div>
    <div class="cartao"><h3>Habilitações</h3>${R.dlDados([['Habilitações literárias', e(f.habLiterarias)], ['Habilitações profissionais', e(f.habProfissionais)], ['Nível académico', e(f.nivelAcademico)], ['Especialidade', e(f.especialidade)], ['Instituição / ano', e([f.instituicaoFormacao, f.anoConclusao].filter(Boolean).join(', '))], ['Formação psicopedagógica', f.formacaoPedagogica ? 'Sim' : ''], ['Em formação', f.emFormacao ? 'Sim – ' + e(f.cursoEmFormacao || '') : '']])}</div>
    ${f.observacoes ? `<div class="cartao"><h3>Observações</h3><p style="white-space:pre-wrap">${e(f.observacoes)}</p></div>` : ''}
    <p class="mudo">Registo criado em ${R.fdh(f.criadoEm)}${f.criadoPor ? ' por ' + e(f.criadoPor) : ''} · última actualização ${R.fdh(f.actualizadoEm)}${f.actualizadoPor ? ' por ' + e(f.actualizadoPor) : ''}${f.origemDados ? ' · origem: ' + e(f.origemDados) : ''}</p>`;
};
R.sepFicha.carreira = function (c, f) {
  setTimeout(() => { const e = f.enquadramento2023; if (!e || !c.isConnected) return; c.insertAdjacentHTML('afterbegin', `<div class="cartao" style="margin-bottom:14px"><h3>Enquadramento na TSU (2023, Definitivo)</h3>${R.dlDados([['Carreira antiga', R.esc(e.carreiraAntiga)], ['Carreira enquadrada', R.esc(e.carreiraEnquadrada)], ['Carreira na TSU', R.esc(e.carreiraTSU)], ['Nível e escalão', '<b>' + R.esc(e.codigo) + '</b>'], ['Nível académico considerado', R.esc(e.nivelAcademico)], ['Tempo na carreira / na AP', R.esc((e.tempoCarreira || '–') + ' / ' + (e.tempoAP || '–') + ' anos')], ['Fonte', R.esc(e.fonte || '') + ' – ' + R.esc(e.organico || '')]])}</div>`); }, 0);
  const car = R.carreira(f.carreira); const el = R.elegibilidade(f); const p = R.potencial(f);
  const sal = f.nivelTSU && f.escalaoTSU ? R.salario(f.nivelTSU, f.escalaoTSU) : 0;
  const av = R.ultimasAvaliacoes(f.id, 3);
  const estado = (x) => !x ? '<span class="mudo">Não aplicável</span>' : `${x.possivel ? '<span class="etiqueta verde">Tempo cumprido</span>' : '<span class="etiqueta cinza">Tempo por cumprir</span>'} ${x.avaliacaoOk ? '<span class="etiqueta verde">Avaliação cumprida</span>' : '<span class="etiqueta lar">Avaliação por confirmar</span>'}`;
  c.innerHTML = `<div class="grelha g2"><div class="cartao"><h3>Posição na Tabela Salarial Única</h3>
    ${R.dlDados([['Carreira', R.esc(f.carreira || '')], ['Intervalo da carreira', car ? `níveis ${car.min} a ${car.max}` : ''], ['Nível / escalão', R.nivelEsc(f) || '<span class="etiqueta lar">por enquadrar</span>'], ['Tempo no escalão', R.tempoTexto(p.tEsc)], ['Vencimento base (tabela configurada)', sal ? R.mt(sal) : '<span class="mudo">tabela salarial não configurada</span>'], ['Tempo de serviço', R.tempoTexto(p.tAP)]])}
    ${car && f.nivelTSU ? `<div style="margin-top:12px"><small class="mudo">Posição na carreira</small><div class="progresso"><i style="width:${Math.round(100 * ((+f.nivelTSU - car.min) * 3 + R.ESCALOES.indexOf(f.escalaoTSU || 'C') + 1) / ((car.max - car.min + 1) * 3))}%"></i></div></div>` : ''}</div>
    <div class="cartao"><h3>Desenvolvimento Profissional (Decreto n.º 36/2025)</h3>
    <table class="simples"><tr><th>Acto</th><th>Situação</th><th>Requisitos</th></tr>
    <tr><td><b>Progressão</b><br><small>${el.progressao ? el.progressao.de + ' → ' + el.progressao.para : ''}</small></td><td>${estado(el.progressao)}</td><td><small>2 anos no escalão; avaliação ≥ Bom nos últimos 2 anos; avaliação de potencial; cabimento orçamental (art. 11)</small></td></tr>
    <tr><td><b>Promoção</b><br><small>${el.promocao ? el.promocao.de + ' → ' + el.promocao.para : ''}</small></td><td>${estado(el.promocao)}</td><td><small>2 anos no último escalão; ≥ Muito Bom nos últimos 3 anos; concurso; cabimento (art. 10)</small></td></tr>
    <tr><td><b>Mudança de carreira</b><br><small>${el.mudanca ? '→ ' + R.esc(el.mudanca.alvo) : ''}</small></td><td>${el.mudanca ? '<span class="etiqueta azul">Habilitação superior à carreira</span>' : '<span class="mudo">–</span>'}</td><td><small>Nível académico, experiência, concurso, ≥ Bom nos últimos 2 anos, vaga e cabimento (art. 20)</small></td></tr></table>
    ${el.motivos.length ? `<div class="caixa-info aviso" style="margin-top:10px">${el.motivos.map(R.esc).join('<br>')}</div>` : ''}</div></div>
    <div class="grelha g2"><div class="cartao"><h3>Avaliação de potencial (Anexo V) – ${p.total} pontos</h3>
     <table class="simples"><tr><th>Indicador</th><th>Base</th><th class="num">Pontos</th></tr>
     <tr><td>Tempo na Administração Pública</td><td>${R.tempoTexto(p.tAP)}</td><td class="num">${p.ap}</td></tr>
     <tr><td>Tempo na carreira actual</td><td>${R.tempoTexto(p.tCar)}</td><td class="num">${p.carreira}</td></tr>
     <tr><td>Tempo no escalão actual</td><td>${R.tempoTexto(p.tEsc)}</td><td class="num">${p.escalao}</td></tr>
     <tr><td>Habilitações académicas</td><td>${R.esc(f.nivelAcademico || '–')}</td><td class="num">${p.hab}</td></tr>
     <tr><td>Formação não formal</td><td>${p.horas} horas</td><td class="num">${p.formacao}</td></tr>
     <tr><td>Avaliação do desempenho (média dos 2 últimos anos)</td><td>${R.esc(p.classDesemp || 'sem avaliações')}</td><td class="num">${p.desempenho}</td></tr>
     <tfoot><tr><td colspan="2"><b>Total</b></td><td class="num"><b>${p.total}</b></td></tr></tfoot></table></div>
    <div class="cartao"><h3>Últimas Avaliações do Desempenho</h3>${av.length ? `<table class="simples"><tr><th>Ano</th><th class="num">Pontos</th><th>Classificação</th></tr>${av.map(a => `<tr><td>${a.ano}</td><td class="num">${R.num(a.total, 2)}</td><td><span class="etiqueta ${a.cl.cls}">${a.cl.n}</span></td></tr>`).join('')}</table>` : '<div class="vazio">Sem avaliações registadas.</div>'}</div></div>`;
};
R.sepFicha.remuneracao = function (c, f) {
  /* 2.14.3 (35): separador «Remunerações» com o HISTÓRICO mês a mês. Até aqui aparecia só a última
     folha (f.folhaSalario) e o histórico ficava vazio mesmo havendo folhas carregadas – agora lê a
     colecção «remuneracoes» (onde as folhas carregadas ficam guardadas por mês). */
  if (!R.pode('remuneracoes')) {
    c.innerHTML = '<div class="caixa-info aviso">Área reservada: o histórico das Remunerações só é visível para o Administrador máximo e para quem tem o acesso «Remunerações».</div>';
    return;
  }
  const hist = R.ordenarPor((R.dados.remuneracoes || []).filter(r => r.funcionarioId === f.id), r => r.mes || '');
  const st = R.estado.remFicha = R.estado.remFicha || {};
  const mesSel = st.mes && hist.some(r => r.mes === st.mes) ? st.mes : (hist[hist.length - 1] || {}).mes || '';
  const sel = hist.find(r => r.mes === mesSel) || null;
  const meses = hist.map(r => r.mes).filter(Boolean).sort();
  const emFalta = [];
  if (meses.length) {
    const [a1, m1] = meses[0].split('-').map(Number), [a2, m2] = meses[meses.length - 1].split('-').map(Number);
    for (let a = a1; a <= a2; a++) for (let m = 1; m <= 12; m++) { if (a === a1 && m < m1) continue; if (a === a2 && m > m2) break; const mm = a + '-' + String(m).padStart(2, '0'); if (!meses.includes(mm)) emFalta.push(mm); }
  }
  const ant = sel ? hist.find(r => r.mes < sel.mes) : null;
  const varTxt = (a, b) => (a == null || b == null || b === 0) ? '<span class="mudo">—</span>' : `<span class="etiqueta ${a - b >= 0 ? 'verm' : 'verde'}">${a - b >= 0 ? '+' : ''}${R.num(a - b, 2)}</span>`;
  const lin = r => `<tr data-mes="${r.mes}" class="${r.mes === mesSel ? 'activo' : ''}" style="cursor:pointer"><td><b>${R.esc(R.mesExtenso(r.mes))}</b>${r.origem && /Migração/.test(r.origem) ? ' <span class="etiqueta azul" title="' + R.esc(r.origem) + '">migrada da ficha</span>' : ''}</td><td class="num">${R.num(r.totalAbonos, 2)}</td><td class="num">${R.num(r.totalDescontos, 2)}</td><td class="num">${R.num(r.descontosBancarios, 2)}</td><td class="num"><b>${R.num(r.liquido, 2)}</b></td></tr>`;
  c.innerHTML = `<div class="grelha g4">
    <div class="kpi"><span class="rot">Meses guardados</span><span class="val">${hist.length}</span><span class="sub">${meses.length ? 'de ' + R.mesExtenso(meses[0]) + ' a ' + R.mesExtenso(meses[meses.length - 1]) : 'ainda nenhum'}</span></div>
    <div class="kpi"><span class="rot">Bruto médio por mês</span><span class="val">${hist.length ? R.num(hist.reduce((s, r) => s + (+r.totalAbonos || 0), 0) / hist.length, 2) : '—'}</span><span class="sub">MT</span></div>
    <div class="kpi"><span class="rot">Líquido médio por mês</span><span class="val">${hist.length ? R.num(hist.reduce((s, r) => s + (+r.liquido || 0), 0) / hist.length, 2) : '—'}</span><span class="sub">MT</span></div>
    <div class="kpi ${emFalta.length ? 'alerta' : ''}"><span class="rot">Meses em falta</span><span class="val">${emFalta.length}</span><span class="sub">${emFalta.length ? emFalta.slice(0, 4).map(R.mesExtenso).join(', ') + (emFalta.length > 4 ? '…' : '') : 'sem falhas entre o 1.º e o último mês'}</span></div></div>
    ${!hist.length ? `<div class="caixa-info" style="margin-top:12px">Ainda não há meses guardados para este funcionário. ${f.folhaSalario ? 'A última folha da ficha (' + R.esc(f.folhaSalario.mes) + ') migra para este histórico na próxima abertura do programa (migração única do pedido 35).' : ''} Carregue as subfolhas do e-CAF em <a href="#/folhas">Folhas de Salários</a> – pode carregar vários meses de uma vez.</div>` : `
    <div class="grelha g2" style="margin-top:12px"><div class="cartao"><h3>Histórico Mês a Mês</h3>
    <div class="tabela-env"><table class="tab"><thead><tr><th>Mês</th><th class="num">Bruto (MT)</th><th class="num">Descontos (MT)</th><th class="num">Bancários (MT)</th><th class="num">Líquido (MT)</th></tr></thead><tbody>${hist.slice().reverse().map(lin).join('')}</tbody></table></div>
    <p class="mudo">Carregue numa linha para ver os pormenores do mês. Pode carregar mais meses de uma vez em <a href="#/folhas">Folhas de Salários</a>.</p></div>
    <div class="cartao" id="rm-det">${sel ? `<h3>${R.esc(R.mesExtenso(sel.mes))}</h3><p class="mudo" style="margin-top:0">Orgânico ${R.esc(sel.organico || '—')} – ${R.esc(sel.unidadeFolha || '—')}${sel.origem ? ' · fonte: ' + R.esc(sel.origem) : ''}</p>
      <div class="grelha g4"><div class="kpi"><span class="rot">Bruto</span><span class="val">${R.num(sel.totalAbonos, 2)}</span><span class="sub">${ant ? 'mês anterior: ' + R.num(ant.totalAbonos, 2) : 'sem mês anterior'}</span></div>
      <div class="kpi"><span class="rot">Descontos</span><span class="val">${R.num(sel.totalDescontos, 2)}</span><span class="sub">bancários: ${R.num(sel.descontosBancarios, 2)}</span></div>
      <div class="kpi"><span class="rot">Líquido</span><span class="val">${R.num(sel.liquido, 2)}</span><span class="sub">${varTxt(sel.liquido, ant ? ant.liquido : null)} vs. mês anterior</span></div>
      <div class="kpi"><span class="rot">Vencimento base</span><span class="val">${R.num(sel.vencimentoBase, 2)}</span></div></div>
      <div class="grelha g2" style="margin-top:10px"><div><h4>Abonos</h4><table class="simples"><tr><th>Código</th><th>Abono</th><th class="num">Valor (MT)</th></tr>${(sel.abonos || []).map(a => `<tr><td>${R.esc(a.codigo)}</td><td>${R.esc(a.descricao)}</td><td class="num">${R.num(a.valor, 2)}</td></tr>`).join('')}</table></div>
      <div><h4>Descontos</h4><table class="simples"><tr><th>Código</th><th>Desconto</th><th class="num">Valor (MT)</th></tr>${(sel.descontos || []).map(d => `<tr><td>${R.esc(d.codigo)}</td><td>${R.esc(d.descricao)}${R.BANCOS_FOLHA.includes(d.codigo) ? ' <span class="etiqueta azul">bancário</span>' : ''}</td><td class="num">${R.num(d.valor, 2)}</td></tr>`).join('')}</table></div></div>` : '<div class="vazio">Escolha um mês no histórico.</div>'}</div></div>`}`;
  c.querySelectorAll('[data-mes]').forEach(tr => tr.onclick = () => { st.mes = tr.dataset.mes; R.encaminhar(); });
};
R.sepFicha.movimentos = function (c, f) {
  const ms = R.ordenarPor(R.dados.movimentos.filter(m => m.funcionarioId === f.id), m => m.data || '').reverse();
  c.innerHTML = `<div class="cartao"><div class="accoes" style="margin-bottom:10px">${R.pode('editar') ? '<button class="btn prim" id="n-mov">＋ Registar Movimento / Acto</button>' : ''}</div>
   ${ms.length ? `<div class="linha-tempo">${ms.map(m => `<div class="ev"><b>${R.esc(m.tipo)} <span class="etiqueta ${m.estado === 'Concluído' || m.estado === 'Visado' ? 'verde' : m.estado === 'Anulado' || m.estado === 'Indeferido' ? 'verm' : 'lar'}">${R.esc(m.estado || '')}</span></b>
     <small>${R.fd(m.data)}${m.dataEfeito ? ' · efeitos a ' + R.fd(m.dataEfeito) : ''}${m.despacho ? ' · Despacho ' + R.esc(m.despacho) : ''}${m.vistoTA ? ' · Visto TA ' + R.fd(m.vistoTA) : ''}</small>
     <div>${R.esc(m.descricao || '')}${m.resumoAlteracao ? `<br><small class="mudo">${R.esc(m.resumoAlteracao)}</small>` : ''}</div>
     ${R.pode('editar') ? `<button class="btn peq" data-m="${m.id}" style="margin-top:4px">Abrir</button>` : ''}</div>`).join('')}</div>` : '<div class="vazio">Sem movimentos registados.</div>'}</div>`;
  const n = R.$('#n-mov', c); if (n) n.onclick = () => R.editarMovimento({ funcionarioId: f.id });
  c.querySelectorAll('[data-m]').forEach(b => b.onclick = () => R.editarMovimento(R.porId('movimentos', b.dataset.m)));
};
R.sepFicha.assiduidade = function (c, f) {
  const ano = new Date().getFullYear();
  const as = R.ordenarPor(R.dados.ausencias.filter(a => a.funcionarioId === f.id), a => a.inicio || '').reverse();
  const ferias = as.filter(a => a.tipo === 'Férias' && (a.inicio || '').startsWith(ano)).reduce((s, a) => s + (+a.dias || 0), 0);
  const faltas = as.filter(a => /Falta/.test(a.tipo) && (a.inicio || '').startsWith(ano)).reduce((s, a) => s + (+a.dias || 0), 0);
  const atrasos = as.filter(a => a.tipo === 'Atraso' && (a.inicio || '').startsWith(ano)).length;
  c.innerHTML = `<div class="grelha g4"><div class="kpi"><span class="rot">Férias gozadas ${ano}</span><span class="val">${ferias}</span><span class="sub">saldo: ${(+R.cfg.diasFerias || 30) - ferias} dias</span></div>
    <div class="kpi"><span class="rot">Faltas ${ano}</span><span class="val">${faltas}</span><span class="sub">SAD: assiduidade sugerida ${R.sugestaoAssiduidade(faltas)}</span></div>
    <div class="kpi"><span class="rot">Atrasos ${ano}</span><span class="val">${atrasos}</span><span class="sub">SAD: pontualidade sugerida ${R.sugestaoPontualidade(atrasos)}</span></div>
    <div class="kpi"><span class="rot">Registos</span><span class="val">${as.length}</span><span class="sub">todos os anos</span></div></div>
    <div class="cartao" style="margin-top:16px"><div class="accoes" style="margin-bottom:10px">${R.pode('editar') ? '<button class="btn prim" id="n-aus">＋ Registar Ausência / Férias</button>' : ''}</div><div id="t-aus"></div></div>`;
  R.tabela(R.$('#t-aus', c), {
    linhas: as, nomeExport: 'Ausências ' + f.nome, cols: [{ l: 'Tipo', k: 'tipo' }, { l: 'Início', v: a => a.inicio, f: a => R.fd(a.inicio) }, { l: 'Fim', v: a => a.fim, f: a => R.fd(a.fim) }, { l: 'Dias', k: 'dias', num: true }, { l: 'Justificação / documento', k: 'motivo' }, { l: 'Estado', k: 'estado' }],
    aoClicar: id => R.editarAusencia(R.porId('ausencias', id))
  });
  const n = R.$('#n-aus', c); if (n) n.onclick = () => R.editarAusencia({ funcionarioId: f.id });
};
R.sepFicha.avaliacoes = function (c, f) {
  const av = R.dados.avaliacoes.filter(a => a.funcionarioId === f.id).sort((a, b) => b.ano - a.ano);
  c.innerHTML = `<div class="cartao"><div class="accoes" style="margin-bottom:10px">${R.pode('editar') ? '<button class="btn prim" id="n-av">＋ Nova Ficha de Avaliação</button>' : ''}</div><div id="t-av"></div></div>`;
  R.tabela(R.$('#t-av', c), {
    // 2.18.0: colunas que se adaptam ao modelo – semestres só se houver fichas semestrais; avaliador e homologação
    linhas: av, exportar: false, cols: [{ l: 'Ano', k: 'ano' }, { l: 'Ficha', v: a => a.categoria ? (R.nomeCurtoModelo ? R.nomeCurtoModelo(a.categoria) : (R.SAD[a.categoria] || {}).nome || '') : '', f: a => a.categoria ? `<span title="${R.esc((R.SAD[a.categoria] || {}).nome || '')}${a.folhaUsada ? ' · folha usada: ' + R.esc(a.folhaUsada) : ''}">${R.esc(R.nomeCurtoModelo ? R.nomeCurtoModelo(a.categoria) : a.categoria)}</span>` : '<small class="mudo">Só nota final</small>' }]
      .concat(av.some(a => (a.s1 != null && a.s1 !== '') || (a.s2 != null && a.s2 !== '')) ? [{ l: 'I semestre', num: true, v: a => a.s1, f: a => a.s1 != null && a.s1 !== '' ? R.num(+a.s1, 2) : '' }, { l: 'II semestre', num: true, v: a => a.s2, f: a => a.s2 != null && a.s2 !== '' ? R.num(+a.s2, 2) : '' }] : [])
      .concat([{ l: 'Final', num: true, v: a => +a.final || 0, f: a => a.final !== '' && a.final != null ? '<b>' + R.num(+a.final, 2) + '</b>' + (a.categoria === 'docente200' && a.total200 ? ` <small class="mudo">(${R.num(+a.total200, 1)} pontos)</small>` : '') : '' }, { l: 'Classificação', f: a => { if (a.final === '' || a.final == null) return ''; const n = R.mencaoDe ? R.mencaoDe(a) : ((R.classificar(+a.final) || {}).n || ''); const cl = R.classificar(+a.final) || {}; return n ? `<span class="etiqueta ${cl.cls || ''}">${R.esc(n)}</span>` : ''; } },
        { l: 'Avaliador', v: a => a.avaliador || '', f: a => R.esc(a.avaliador || '') },
        { l: 'Homologação', v: a => a.dataHomologacao || '', f: a => (a.entidadeHomologacao || a.dataHomologacao) ? `${R.esc(a.entidadeHomologacao || '')}${a.dataHomologacao ? '<br><small class="mudo">' + R.fd(a.dataHomologacao) + '</small>' : ''}` : '' },
        { l: '', f: a => (a.comAvd1 || a.comAval1 || a.recomendacoes || a.observacoes) ? `<span title="Tem comentários">${R.ic('message-circle', 'p')}</span>` : '' }]),
    aoClicar: id => R.abrirAvaliacao(id)
  });
  const n = R.$('#n-av', c); if (n) n.onclick = () => R.novaAvaliacao(f.id);
};
R.sepFicha.formacao = function (c, f) {
  const fo = R.dados.formacoes.filter(x => x.funcionarioId === f.id).sort((a, b) => (b.inicio || '').localeCompare(a.inicio || ''));
  c.innerHTML = `<div class="caixa-info">Total de horas de formação não formal: <b>${R.horasFormacao(f.id)} h</b> (conta para a avaliação de potencial – Anexo V do SCR).</div><div class="cartao"><div class="accoes" style="margin-bottom:10px">${R.pode('editar') ? '<button class="btn prim" id="n-fo">＋ Registar Formação</button>' : ''}</div><div id="t-fo"></div></div>`;
  R.tabela(R.$('#t-fo', c), { linhas: fo, exportar: false, cols: [{ l: 'Acção de formação', k: 'titulo' }, { l: 'Entidade', k: 'entidade' }, { l: 'Início', f: x => R.fd(x.inicio), v: x => x.inicio }, { l: 'Fim', f: x => R.fd(x.fim), v: x => x.fim }, { l: 'Horas', k: 'horas', num: true }, { l: 'Tipo', k: 'tipo' }], aoClicar: id => R.editarFormacao(R.porId('formacoes', id)) });
  const n = R.$('#n-fo', c); if (n) n.onclick = () => R.editarFormacao({ funcionarioId: f.id });
};
R.sepFicha.processo = function (c, f) {
  const docs = f.docsProcesso || {};
  const total = R.DOCS_PROCESSO.reduce((s, g) => s + g[1].length, 0);
  const tem = Object.values(docs).filter(Boolean).length;
  const rqs = R.dados.requisicoes.filter(r => r.funcionarioId === f.id).sort((a, b) => (b.dataSaida || '').localeCompare(a.dataSaida || ''));
  const fora = rqs.find(r => !r.dataRetorno);
  c.innerHTML = `<div class="grelha g2"><div class="cartao"><h3>Índice do processo individual – ${tem}/${total} documentos</h3>
    <div class="progresso" style="margin-bottom:10px"><i style="width:${Math.round(100 * tem / total)}%"></i></div>
    <p class="mudo" style="margin-top:0">Organização segundo o módulo POEMA (Sessão 5): o subprocesso guarda os documentos pessoais; o processo inicia com a proposta de nomeação, o título de provimento e a certidão de posse, numerados por ordem cronológica.</p>
    <div id="chk-docs">${R.DOCS_PROCESSO.map(([g, ds]) => `<h4 style="margin-top:10px">${g}</h4>${ds.map(d => `<label style="display:flex;gap:8px;align-items:center;padding:3px 0"><input type="checkbox" data-doc="${R.esc(d)}" ${docs[d] ? 'checked' : ''} ${R.pode('editar') ? '' : 'disabled'}> ${R.esc(d)} ${docs[d] && docs[d] !== true ? `<small class="mudo">(${R.fd(docs[d])})</small>` : ''}</label>`).join('')}`).join('')}</div>
    ${R.pode('editar') ? '<button class="btn prim" id="g-docs" style="margin-top:10px">Gravar Índice</button>' : ''}</div>
    <div class="cartao"><h3>Requisições de Consulta do Processo</h3>
     ${fora ? `<div class="caixa-info aviso">O processo está <b>fora do arquivo</b> desde ${R.fd(fora.dataSaida)} – requisitado por ${R.esc(fora.requisitante)}.</div>` : '<div class="caixa-info ok">O processo está no arquivo.</div>'}
     <p class="mudo" style="margin-top:0">O acesso ao processo só é permitido a pessoas legalmente qualificadas, mediante requisição escrita (POEMA, Sessão 5).</p>
     ${R.pode('editar') ? `<button class="btn" id="n-rq">＋ Registar ${fora ? 'devolução' : 'saída do processo'}</button>` : ''}
     <div id="t-rq" style="margin-top:10px"></div></div></div>`;
  R.tabela(R.$('#t-rq', c), { linhas: rqs, exportar: false, cols: [{ l: 'Requisitante', k: 'requisitante' }, { l: 'Motivo', k: 'motivo' }, { l: 'Saída', f: r => R.fd(r.dataSaida), v: r => r.dataSaida }, { l: 'Devolução prevista', f: r => R.fd(r.dataPrevistaRetorno) }, { l: 'Devolvido', f: r => r.dataRetorno ? R.fd(r.dataRetorno) : '<span class="etiqueta lar">fora</span>' }], aoClicar: id => R.editarRequisicao(R.porId('requisicoes', id)) });
  const g = R.$('#g-docs', c);
  if (g) g.onclick = async () => { const d = {}; c.querySelectorAll('[data-doc]').forEach(i => { if (i.checked) d[i.dataset.doc] = docs[i.dataset.doc] || R.hoje(); }); await R.gravar('funcionarios', Object.assign({}, f, { docsProcesso: d })); R.encaminhar(); };
  const n = R.$('#n-rq', c);
  if (n) n.onclick = () => fora ? R.editarRequisicao(Object.assign({}, fora, { dataRetorno: R.hoje() })) : R.editarRequisicao({ funcionarioId: f.id, dataSaida: R.hoje(), dataPrevistaRetorno: R.somarDias(R.hoje(), +R.cfg.diasDevolucaoProcesso || 5) });
};
R.editarRequisicao = async function (rq) {
  const campos = [{ k: 'funcionarioId', l: 'Funcionário (processo)', t: 'func', req: true, w: 6 }, { k: 'requisitante', l: 'Requisitante (nome e função)', req: true, w: 4 }, { k: 'nRequisicao', l: 'N.º da requisição escrita', w: 2 }, { k: 'motivo', l: 'Motivo', w: 6 }, { k: 'dataSaida', l: 'Data de saída', t: 'date', req: true, w: 2 }, { k: 'dataPrevistaRetorno', l: 'Devolução prevista', t: 'date', w: 2 }, { k: 'dataRetorno', l: 'Data de devolução', t: 'date', w: 2 }];
  const r = await R.modal({ titulo: 'Requisição de Processo Individual', corpo: R.form(campos, rq), aoAbrir: m => R.ligarEscolhaFunc(m), botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; await R.gravar('requisicoes', R.lerForm(m, rq)); } }] });
  if (r) R.encaminhar();
};
R.sepFicha.anexos = function (c, f) {
  const ax = R.dados.anexos.filter(a => a.funcionarioId === f.id).sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
  c.innerHTML = `<div class="caixa-info">Processo digital: anexe documentos digitalizados (PDF, imagem, Word ou Excel, até 40 MB) – pode arrastá-los para este cartão. Clique no nome para ver o documento sem o transferir. Escolha a categoria «Fotografia» para definir a fotografia de perfil – a imagem é recortada e reduzida automaticamente.</div><div class="cartao">${R.pode('editar') ? `<div class="form" id="f-up">
     <div class="campo w2"><label>Tipo de documento</label><select id="up-cat" required><option value="">— escolha o tipo —</option>${['Fotografia', 'Bilhete de Identidade', 'NUIT', 'Certificado de habilitações', 'Despacho / título de provimento', 'Visto do TA', 'Ficha de avaliação', 'Certificado de formação', 'Atestado médico', 'Correspondência', 'Outro'].concat(R.pode('remuneracoes') ? ['Recibo de salário'] : [], R.pode('previdencia') ? ['Previdência social'] : []).map(x => `<option>${x}</option>`).join('')}</select></div>
     <div class="campo w2"><label>Nome do Ficheiro (Guardar como)</label><input id="up-nome" placeholder="igual ao nome do ficheiro"></div>
     <div class="campo w2"><label>Descrição</label><input id="up-desc"></div>
     <div class="campo w2"><label>Ficheiros (PDF, imagem, Word… – pode escolher vários)</label><input type="file" id="up-fic" multiple></div></div><button class="btn prim" id="up-b" style="margin-top:8px">⬆ Anexar ao Processo Digital</button>
     <div id="up-fila" style="margin-top:10px"></div>` : ''}
    <div id="t-ax" style="margin-top:14px"></div></div>`;
  R.tabela(R.$('#t-ax', c), { linhas: ax, exportar: false, aoClicar: id => { const a = ax.find(y => y.id === id); if (a && R.pode('editar')) R.editarAnexo(a, ax); }, cols: [{ l: 'Documento', f: a => `<a href="#" data-verax="${R.esc(a.id)}">${R.ic('eye', 'p')} ${R.esc(a.nome || a.nomeOriginal)}</a> <a class="mudo" href="/anexos/${R.esc(a.ficheiro)}?baixar=1" title="Transferir">${R.ic('download', 'p')}</a>${a.comprimido ? ` <a href="#" data-orig="${R.esc(a.id)}" class="etiqueta azul" title="Abrir o original em alta qualidade${a.tamanhoOriginal ? ' (' + R.num(a.tamanhoOriginal / 1048576, 1) + ' MB)' : ''}${a.originalNuvem ? ' – disponível em todos os aparelhos' : ' – por agora só no computador onde foi anexado (vai para a nuvem na próxima sincronização)'}">${R.ic('zoom-in', 'p')} Original</a>` : ''}${a.nome && a.nome !== a.nomeOriginal ? ` <small class="mudo" title="Nome de apresentação; o ficheiro original continua guardado">(ficheiro: ${R.esc(a.nomeOriginal)})</small>` : ''}`, v: a => a.nome || a.nomeOriginal }, { l: 'Categoria', f: a => R.esc(a.categoria || '') + (a.tipoDetectado && a.tipoDetectado !== a.categoria ? `<br><small class="mudo" title="Reconhecido pelo texto do documento">parece: ${R.esc(a.tipoDetectado)}</small>` : ''), v: a => a.categoria }, { l: 'Descrição', k: 'descricao' }, { l: 'Tamanho', num: true, f: a => R.num((a.tamanho || 0) / 1024, 0) + ' KB' }, { l: 'Anexado em', f: a => R.fdh(a.criadoEm) + ' · ' + R.esc(a.criadoPor || '') }, { l: '', f: a => R.pode('editar') ? `${(/\.(pdf|docx|txt)$/i.test(a.nomeOriginal || a.ficheiro || '') || (R.eFichaAvaliacaoAnexo && R.eFichaAvaliacaoAnexo(a) && /\.(pdf|jpe?g|png|webp)$/i.test(a.ficheiro || ''))) ? `<button class="btn peq" data-extr="${a.id}" title="${(R.eFichaAvaliacaoAnexo && R.eFichaAvaliacaoAnexo(a)) ? 'Ler a ficha por recortes (grelha das notas e comentários) e passar à avaliação' : 'Ler o documento neste computador e propor os dados para a ficha'}">${R.ic('file-search', 'p')} Extrair para a Ficha</button> ` : ''}${a.textoOCR ? `<button class="btn peq" data-txt="${a.id}" title="Texto reconhecido em ${R.esc(String(a.ocrEm || '').replace('T', ' ').slice(0, 16))}">${R.ic('scan-text', 'p')} Texto</button> ` : /\.(pdf|jpe?g|png|webp)$/i.test(a.ficheiro || '') && a.categoria !== 'Fotografia' && !(R.eFichaAvaliacaoAnexo && R.eFichaAvaliacaoAnexo(a)) ? `<button class="btn peq" data-ocr="${a.id}" title="Reconhecer o texto neste aparelho (sem Internet)">${R.ic('scan-text', 'p')} Reconhecer Texto</button> ` : ''}<button class="btn peq perigo" data-del="${a.id}">Remover</button>` : '' }] });
  // 2.14 – C2: texto reconhecido (OCR) das digitalizações
  c.querySelectorAll('[data-txt]').forEach(x => x.onclick = () => { const a = ax.find(y => y.id === x.dataset.txt); if (a) R.modal({ titulo: 'Texto Reconhecido – ' + (a.nomeOriginal || ''), largura: 'mlargo', corpo: `<p class="mudo" style="margin-top:0">Reconhecido em ${R.esc(String(a.ocrEm || '').replace('T', ' às ').slice(0, 19))}${a.tipoDetectado ? ' · tipo provável: ' + R.esc(a.tipoDetectado) : ''}. Pode conter erros de leitura.</p><textarea readonly rows="18" style="width:100%">${R.esc(a.textoOCR)}</textarea>`, botoes: [{ l: 'Copiar', acc: () => { navigator.clipboard && navigator.clipboard.writeText(a.textoOCR); R.aviso('Texto copiado.', 'ok'); return false; } }, { l: 'Fechar', v: null }] }); });
  c.querySelectorAll('[data-ocr]').forEach(x => x.onclick = async () => { const a = ax.find(y => y.id === x.dataset.ocr); if (!a) return; x.disabled = true; x.innerHTML = R.ic('loader', 'roda') + ' A reconhecer…'; try { const b = await R.obterBlob('/anexos/' + a.ficheiro); const f = new File([b], a.nomeOriginal || a.ficheiro, { type: b.type || a.mime || '' }); await R.ocrAnexoEmFundo(a, f); R.encaminhar(); } catch (e) { x.disabled = false; R.erro(e); } });
  const up = R.$('#up-b', c);
  // 2.14.1 (pedido 31): «Nome do documento» preenchido com o nome do ficheiro ao escolher
  const inFic = R.$('#up-fic', c), inNome = R.$('#up-nome', c);
  if (inFic) inFic.onchange = () => { const fi = inFic.files[0]; if (fi && !inNome.value) inNome.value = fi.name.replace(/\.[^.]+$/, ''); };
  // 2.14.3 (105): a fila mostra a lista do que entrou, com o progresso de cada ficheiro
  // (barra real de progresso do envio, por XHR, um ficheiro de cada vez)
  const fila = R.$('#up-fila', c);
  const linhaFila = (fi, i, n) => {
    const l = document.createElement('div');
    l.className = 'up-linha'; l.style.cssText = 'display:flex;align-items:center;gap:10px;margin:4px 0';
    l.innerHTML = `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${R.esc(fi.name)} <small class="mudo">(${R.num(fi.size / 1024, 0)} KB)</small></span><div class="progresso" style="flex:1;max-width:220px"><i style="width:0%"></i></div><span class="up-est etiqueta" style="min-width:74px;text-align:center">na fila</span>`;
    fila.appendChild(l);
    return { barra: l.querySelector('.progresso i'), est: l.querySelector('.up-est') };
  };
  const enviarUm = (fi, lin) => new Promise((ok, falha) => {
    const fd = new FormData();
    fd.append('ficheiro', fi, fi.name);
    fd.append('categoria', R.$('#up-cat', c).value);
    fd.append('descricao', R.$('#up-desc', c).value);
    fd.append('nome', inNome.value && inNome.value !== fi.name.replace(/\.[^.]+$/, '') ? inNome.value : '');
    // 2.14.9: R.enviarComProgresso – XHR com progresso no programa; fetch (atendido pelo motor) na Web
    lin.est.textContent = 'a enviar…';
    R.enviarComProgresso('/api/anexos/' + f.id, fd, p => { lin.barra.style.width = Math.round(100 * p) + '%'; }).then(({ status, dados: d }) => {
      if (status >= 200 && status < 300) { lin.barra.style.width = '100%'; lin.est.textContent = 'concluído'; lin.est.className = 'up-est etiqueta verde'; ok(d); }
      else { lin.est.textContent = 'falhou'; lin.est.className = 'up-est etiqueta verm'; falha(new Error((d && d.erro) || 'Erro ' + status)); }
    }, () => { lin.est.textContent = 'falhou'; lin.est.className = 'up-est etiqueta verm'; falha(new Error('O ficheiro não chegou ao programa.')); });
  });
  if (up) up.onclick = async () => {
    const lista = [...R.$('#up-fic', c).files]; if (!lista.length) return R.aviso('Escolha um ficheiro (ou arraste-os para este cartão).', 'erro');
    const cat = R.$('#up-cat', c).value;
    // 2.19.0: o tipo de documento escolhe-se primeiro – é ele que marca o documento obrigatório no processo
    if (!cat) { R.aviso('Escolha primeiro o tipo de documento (BI, NUIT, certificado…).', 'erro'); const sc = R.$('#up-cat', c); sc.focus(); sc.closest('.campo') && sc.closest('.campo').classList.add('abanar'); setTimeout(() => sc.closest('.campo') && sc.closest('.campo').classList.remove('abanar'), 500); return; }
    up.disabled = true; fila.innerHTML = '';
    let nOk = 0;
    try {
      for (let i = 0; i < lista.length; i++) {
        const fi = R.reduzirImagem ? await R.reduzirImagem(lista[i]) : lista[i]; // 2.19.0: imagens mais leves (cabem 800 processos na nuvem)
        const lin = linhaFila(fi, i, lista.length);
        if (cat === 'Fotografia' && /^image\//.test(fi.type || '')) { /* 2.15.0 (0.6): só imagens vão para a fotografia de perfil; um PDF com esta categoria entra como documento */ lin.barra.style.width = '100%'; lin.est.textContent = 'fotografia'; lin.est.className = 'up-est etiqueta verde'; await R.carregarFotoFuncionario(f, fi); continue; }
        // o nome «Guardar como» aplica-se ao ficheiro único; nos vários, mantém-se o nome de cada um
        if (lista.length > 1 && inNome.value) inNome.value = '';
        const d = await enviarUm(fi, lin);
        R.dados.anexos.push(d); R.reindexar('anexos'); nOk++;
      }
      if (nOk) R.aviso(nOk + ' documento(s) anexado(s).', 'ok');
      // 2.19.0: o documento obrigatório correspondente fica marcado no índice do processo
      const item = nOk && R.itemProcessoDaCategoria ? R.itemProcessoDaCategoria(cat) : '';
      if (item && !(f.docsProcesso || {})[item]) { try { await R.gravar('funcionarios', Object.assign({}, f, { docsProcesso: Object.assign({}, f.docsProcesso || {}, { [item]: R.hoje() }) })); R.aviso('Marcado no processo: ' + item + '.', 'ok'); } catch (e) { } }
      R.encaminhar();
    } catch (e) { R.erro(e); } finally { up.disabled = false; }
  };
  // 2.14.1 (pedido 30): clicar na linha abre «Editar Anexo»; o olho continua a abrir no visualizador
  R.editarAnexo = async (a, ax) => {
    const cats = ['Fotografia', 'Bilhete de Identidade', 'NUIT', 'Certificado de habilitações', 'Despacho / título de provimento', 'Visto do TA', 'Ficha de avaliação', 'Certificado de formação', 'Atestado médico', 'Correspondência', 'Outro'].concat(R.pode('remuneracoes') ? ['Recibo de salário'] : [], R.pode('previdencia') ? ['Previdência social'] : []);
    const r = await R.modal({
      titulo: 'Editar Anexo – ' + (a.nome || a.nomeOriginal || ''), largura: 'estreito',
      corpo: `<p class="mudo" style="margin-top:0">Ficheiro original: ${R.esc(a.nomeOriginal || '')} · anexado em ${R.fdh(a.criadoEm)} por ${R.esc(a.criadoPor || '')}.</p>` + R.form([
        { k: 'nome', l: 'Nome do documento', w: 6 },
        { k: 'categoria', l: 'Categoria', t: 'select', op: () => cats.map(x => [x, x]), w: 3 },
        { k: 'ano', l: 'Ano', w: 3 },
        { k: 'descricao', l: 'Descrição', t: 'textarea', w: 6 },
      ], { nome: a.nome || a.nomeOriginal || '', categoria: a.categoria || 'Outro', ano: a.ano || '', descricao: a.descricao || '' }),
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: m => R.lerForm(m) }],
    });
    if (!r) return;
    const novo = Object.assign({}, a, { nome: (r.nome || '').trim() || a.nomeOriginal, categoria: r.categoria, ano: (r.ano || '').trim(), descricao: r.descricao || '', actualizadoEm: R.agoraISO(), actualizadoPor: R.eu.utilizador });
    const grav = await R.api('/api/col/anexos', { method: 'POST', corpo: novo });
    const i = (ax || []).indexOf(a); if (i >= 0) ax[i] = grav;
    Object.keys(R.dados.anexos || {}).forEach((k2, idx) => { if (R.dados.anexos[idx] && R.dados.anexos[idx].id === a.id) R.dados.anexos[idx] = grav; });
    R.reindexar('anexos'); R.aviso('Anexo actualizado (a alteração ficou na Auditoria).', 'ok'); R.encaminhar();
  };
  // 2.14.2 (79): «Extrair para a Ficha» numa ficha de avaliação abre a leitura por recortes
  // (grelha das notas e comentários manuscritos); nos outros documentos continua a extracção de texto
  c.querySelectorAll('[data-extr]').forEach(x => x.onclick = async () => { const a = ax.find(y => y.id === x.dataset.extr); if (!a) return; if (R.eFichaAvaliacaoAnexo && R.eFichaAvaliacaoAnexo(a)) { try { if (await R.aplicarLeituraDeFichaAnexada(a)) R.encaminhar(); } catch (e) { R.erro(e); } } else R.extrairDeAnexo(a); });
  c.querySelectorAll('[data-orig]').forEach(x => x.onclick = ev => { ev.preventDefault(); const a = ax.find(y => y.id === x.dataset.orig); if (a) R.verFicheiro('/api/anexos/' + a.id + '/original', a.nomeEnviado || a.nomeOriginal); }); // 2.13
  c.querySelectorAll('[data-verax]').forEach(x => x.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const a = ax.find(y => y.id === x.dataset.verax); if (a) R.verFicheiro('/anexos/' + a.ficheiro, a.nome || a.nomeOriginal, a.tipo || ''); }); // 2.14.1 (pedido 30): o olho continua a abrir no visualizador, sem disparar a edição da linha
  // 2.7 – arrastar e largar documentos para o processo digital
  // 2.16.0 (7.6): largar ficheiros já NÃO anexa logo – entram na lista do campo «Ficheiros»;
  // a pessoa escolhe a categoria e a descrição e carrega em «Anexar ao Processo Digital»
  if (R.pode('editar')) R.zonaLargar(c.querySelector('.cartao'), async fs => {
    const inp = R.$('#up-fic', c); if (!inp) return;
    const dt = new DataTransfer(); [...(inp.files || []), ...fs].forEach(x => dt.items.add(x)); inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    R.aviso(dt.files.length + ' ficheiro(s) prontos. Escolha a categoria e a descrição e carregue em «Anexar ao Processo Digital».', 'info');
    const b = R.$('#up-b', c); if (b) { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); b.classList.add('a-chamar'); setTimeout(() => b.classList.remove('a-chamar'), 2500); }
  }, 'Largue aqui os documentos: escolhe depois a categoria e anexa');
  c.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (await R.confirmar('Remover este anexo da lista? (o ficheiro continua guardado na pasta de dados)')) { await R.eliminar('anexos', b.dataset.del); R.encaminhar(); } });
};
R.sepFicha.historico = async function (c, f) {
  c.innerHTML = '<div class="vazio">A carregar…</div>';
  const h = await R.api('/api/auditoria?id=' + encodeURIComponent(f.id) + '&limite=500');
  c.innerHTML = `<div class="cartao"><h3>Histórico de Alterações da Ficha</h3>${h.length ? `<table class="simples"><tr><th>Data</th><th>Utilizador</th><th>Acção</th><th>Alterações</th></tr>${h.map(a => `<tr><td>${R.fdh(a.data)}</td><td>${R.esc(a.utilizador)}</td><td>${R.esc(a.accao)}</td><td>${(a.alteracoes || []).map(x => `<b>${R.esc(x.campo)}</b>: ${R.esc(x.de == null ? '–' : x.de)} → ${R.esc(x.para == null ? '–' : x.para)}`).join('<br>')}</td></tr>`).join('')}</table>` : '<div class="vazio">Sem alterações registadas (registos importados não têm histórico anterior).</div>'}</div>`;
};

R.FINALIDADES_FICHA = ['Uso Interno', 'Arquivo do Processo Individual', 'Verificação de Dados pelo Funcionário', 'Prova de Vida', 'Previdência Social', 'Instrução de Processo Administrativo', 'Concurso', 'Promoção ou Progressão', 'Aposentação', 'Transferência'];
R.htmlFicha = function (f, op = {}) {
  const e = R.esc; const p = R.potencial(f);
  // 2.5 – cores neutras por definição (o tema verde fica como opção)
  const tema = op.cores === 'tema';
  const V = tema ? '#0d4a36' : '#111111', ROT = tema ? '#f1f5f3' : '#f2f2f2', BORDA = tema ? '#d5ded9' : '#bfbfbf', CAB = tema ? '#e3eee8' : '#e7e6e6';
  const val = v => v == null || v === '' ? '<span style="color:#9aa5a0">–</span>' : v;
  const sec = (n, t) => `<div style="margin:16px 0 6px;padding:0 0 3px;border-bottom:1.5px solid ${V};color:${V};font-weight:bold;font-size:11pt;letter-spacing:.03em">${n}. ${t.toUpperCase()}</div>`;
  const grelha = pares => `<table style="width:100%;margin:0">${pares.map(par => `<tr>${par.map(([l, v], i) => `<td style="width:${par.length === 1 ? 22 : 18}%;background:${ROT};color:#46545f;font-size:9pt;border-color:${BORDA}">${e(l)}</td><td ${par.length === 1 ? 'colspan="3"' : ''} style="width:${par.length === 1 ? 78 : 32}%;border-color:${BORDA};font-size:10pt">${val(v)}</td>`).join('')}</tr>`).join('')}</table>`;
  const lista = (cab, linhas, vazio) => linhas.length ? `<table style="width:100%"><tr>${cab.map(c => `<th style="background:${CAB};color:${V};font-size:9pt;border-color:${BORDA}">${c}</th>`).join('')}</tr>${linhas.map(l => `<tr>${l.map(c => `<td style="font-size:9.5pt;border-color:${BORDA}">${c}</td>`).join('')}</tr>`).join('')}</table>` : `<p style="color:#7a8792;font-size:9.5pt;margin:2px 0">${vazio || 'Sem registos.'}</p>`;
  const ms = R.ordenarPor(R.dados.movimentos.filter(m => m.funcionarioId === f.id), m => m.data || '');
  const fo = R.dados.formacoes.filter(x => x.funcionarioId === f.id);
  const av = R.avaliacoesDe(f.id).slice().reverse();
  const i = R.cfg.instituicao || {};
  // 2.7 – fotografia à esquerda, tipo «passe», com moldura fina e sombra leve
  const foto = f.foto ? `<img src="/anexos/${e(f.foto)}" style="width:113px;height:151px;object-fit:cover;border:1px solid ${BORDA};padding:3px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18)">` : `<div style="width:113px;height:151px;background:#f2f2f2;color:#555;font-size:28pt;font-weight:bold;text-align:center;line-height:151px;border:1px solid ${BORDA}">${R.iniciais(f.nome)}</div>`;
  return R.cabecalhoDoc('') + `
   <div style="text-align:center;font-size:14pt;font-weight:bold;color:${V};letter-spacing:.06em;margin:2px 0 10px">FICHA INDIVIDUAL DO FUNCIONÁRIO</div>
   <table style="width:100%;border:0;margin-bottom:4px"><tr>
    <td style="border:0;width:128px;vertical-align:top;padding:0 14px 0 0">${foto}</td>
    <td style="border:0;vertical-align:top;padding:0"><div style="font-size:14pt;font-weight:bold;color:#111;margin:0 0 4px">${e(f.nome)}</div>
     <table style="width:100%;margin:0">
      <tr><td style="width:24%;background:${ROT};color:#46545f;font-size:9pt;border-color:${BORDA}">Carreira</td><td style="border-color:${BORDA};font-size:10pt">${val(e(f.carreira || ''))}${R.nivelEsc(f) ? ' · nível ' + R.nivelEsc(f) : ''}</td></tr>
      <tr><td style="background:${ROT};color:#46545f;font-size:9pt;border-color:${BORDA}">Função</td><td style="border-color:${BORDA};font-size:10pt">${val(e(f.funcao || ''))}</td></tr>
      <tr><td style="background:${ROT};color:#46545f;font-size:9pt;border-color:${BORDA}">Local de trabalho</td><td style="border-color:${BORDA};font-size:10pt">${val(e(R.local(f)))}</td></tr>
      <tr><td style="background:${ROT};color:#46545f;font-size:9pt;border-color:${BORDA}">Situação</td><td style="border-color:${BORDA};font-size:10pt"><b>${e(f.situacao || 'Activo')}</b> · ${e(f.tipoProvimento || '')}</td></tr>
      <tr><td style="background:${ROT};color:#46545f;font-size:9pt;border-color:${BORDA}">Processo · Crachá · NUIT</td><td style="border-color:${BORDA};font-size:10pt">${e(f.nProcesso || '–')} · ${e(f.cracha || '–')} · ${e(f.nuit || '–')}</td></tr>
     </table></td></tr></table>
   ${sec(1, 'Identificação')}${grelha([[['Sexo', f.sexo === 'F' ? 'Feminino' : f.sexo === 'M' ? 'Masculino' : ''], ['Data de nascimento', R.fd(f.dataNasc) + (f.dataNasc ? ` (${R.idade(f)} anos)` : '')]], [['Naturalidade', e([f.naturalidade, f.provinciaNat].filter(Boolean).join(', '))], ['Nacionalidade', e(f.nacionalidade)]], [['N.º do BI', e(f.bi) + (f.biValidade ? ' (válido até ' + R.fd(f.biValidade) + ')' : '')], ['Estado civil', e(f.estadoCivil)]], [['Filiação', e([f.nomePai, f.nomeMae].filter(Boolean).join(' e '))]], [['Residência', e(f.endereco)], ['Telefone', e([f.telefone, f.telefone2].filter(Boolean).join(' / '))]], [['Banco / NIB', e([f.banco, f.nib].filter(Boolean).join(' – '))], ['Correio electrónico', e(f.email)]]])}
   ${sec(2, 'Carreira e Provimento')}${grelha([[['Carreira', e(f.carreira)], ['Nível / escalão TSU', R.nivelEsc(f)]], [['Classe/escalão (antigo)', e(R.classeAntiga(f))], ['Tipo de provimento', e(f.tipoProvimento)]], [['Ingresso no Estado', R.fd(f.dataIngresso)], ['Visto do TA', R.fd(f.vta)]], [['Início de funções', R.fd(f.dataPosse)], ['Relação com o quadro', e(f.relacaoQuadro)]], [['Tempo de serviço', R.tempoTexto(R.tempoServico(f))], ['Limite de idade em', R.fd(R.dataAposentacao(f))]]])}
   ${sec(3, 'Colocação e Habilitações')}${grelha([[['Local de trabalho', e(R.local(f))], ['Função', e(f.funcao)]], [['Sector', e(f.sector)], ['Classe / disciplina', e(f.disciplina)]], [['Habilitações literárias', e(f.habLiterarias)], ['Habilitações profissionais', e(f.habProfissionais)]], [['Nível académico', e(f.nivelAcademico)], ['Especialidade', e(f.especialidade)]]])}
   ${sec(4, 'Percurso e Colocações')}${lista(['Local de trabalho', 'Período', 'Despacho / acto'], (f.historicoLocais || []).map(h => [e(h.nome || (R.porId('unidades', h.unidadeId) || {}).nome || '–'), (h.de ? R.fd(h.de) : '…') + ' – ' + (h.ate ? R.fd(h.ate) : 'actual'), e([h.despacho, h.motivo].filter(Boolean).join('. '))]).concat([[e(R.local(f)), (f.dataColocacao ? R.fd(f.dataColocacao) : '…') + ' – actual', e(f.despachoColocacao || '')]]), 'Sem colocações anteriores registadas.')}
   ${sec(5, 'Movimentos e Actos Administrativos')}${lista(['Data', 'Acto', 'Despacho e entidade', 'Visto do TA / publicação', 'Descrição', 'Estado'], ms.map(m => [R.fd(m.data) + (m.dataEfeito ? '<br><small>efeitos: ' + R.fd(m.dataEfeito) + '</small>' : ''), e(m.tipo), e([m.despacho, m.entidade].filter(Boolean).join(', ')), e([m.vistoTA ? 'Visto ' + R.fd(m.vistoTA) : '', m.boletim].filter(Boolean).join('. ')), e(m.descricao || ''), e(m.estado || '')]))}
   ${sec(6, 'Avaliação do Desempenho')}${op.radar ? `<div style="text-align:center;margin:4px 0"><img src="${op.radar}" style="width:330px;height:auto"><div style="font-size:8.5pt;color:#555">Perfil de competências (0–20) – ${e(op.radarLegenda || '')}</div></div>` : ''}${lista(['Ano', 'Ficha', 'Pontos', 'Menção'], av.map(a => [a.ano, e(((R.SAD[a.categoria] || {}).nome || '').replace(/ \(.*\)/, '')), R.num(+a.final, 2), (R.classificar(+a.final) || {}).n || '']))}
   ${sec(7, 'Formação')}${lista(['Acção', 'Entidade', 'Período', 'Horas'], fo.map(x => [e(x.titulo), e(x.entidade || ''), R.fd(x.inicio) + ' – ' + R.fd(x.fim), e(x.horas || '')]))}
   <p style="font-size:9.5pt;margin-top:8px">Avaliação de potencial (Anexo V do Decreto n.º 36/2025): <b>${p.total} pontos</b> · Horas de formação: <b>${R.horasFormacao(f.id)} h</b>.</p>
   ${f.observacoes ? sec(8, 'Observações') + `<p style="font-size:10pt">${e(f.observacoes)}</p>` : ''}
   <p style="text-align:center;margin:28px 0 0">${e(i.local || 'Marávia')}, ${R.extenso(R.hoje())}</p>
   <p style="text-align:center;margin:30px 0 0">${e(i.cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}</p>
   <p style="text-align:center;margin:44px 0 0">_______________________________________</p>
   <p style="text-align:center;margin:0">${e(i.chefeRH || '')}</p>
   <p style="font-size:8pt;color:#555;margin-top:18px;text-align:center">Finalidade: <b>${e(op.finalidade || 'Uso Interno')}</b>. Contém dados pessoais protegidos e não pode ser usada para outro fim. Emitido pelo SGRH-Marávia.</p>`;
};
/* 2.7 – radar das competências (última classificação) como imagem para a ficha impressa */
R.imagemRadar = async function (f) {
  const fichas = R.fichasComPontos ? R.fichasComPontos(f.id) : [];
  if (!fichas.length || !window.Chart) return null;
  const a = R.pontosCriterios(fichas[0]);
  const cv = document.createElement('canvas'); cv.width = 760; cv.height = 620; cv.style.cssText = 'position:fixed;left:-9999px;top:0;width:760px;height:620px';
  document.body.appendChild(cv);
  try {
    const ch = new Chart(cv, { type: 'radar', data: { labels: a.map(x => x.curto), datasets: [{ label: String(fichas[0].ano), data: a.map(x => x.v), borderColor: '#333', backgroundColor: 'rgba(80,80,80,.18)', pointRadius: 3 }] },
      options: { animation: false, responsive: false, devicePixelRatio: 2, plugins: { legend: { display: false } }, scales: { r: { min: 0, max: 20, ticks: { stepSize: 5, backdropColor: 'transparent' }, pointLabels: { font: { size: 13 } } } } } });
    const url = cv.toDataURL('image/png'); ch.destroy();
    return { url, legenda: ((R.SAD[fichas[0].categoria] || {}).nome || 'Avaliação') + ', ' + fichas[0].ano };
  } finally { cv.remove(); }
};
R.imprimirFicha = async function (f) {
  const r = await R.modal({ titulo: 'Ficha Individual – ' + f.nome, largura: 'estreito', corpo: `<p style="margin-top:0">A ficha leva o Emblema da República e a fotografia. Antes de guardar vê-se a pré-visualização.</p>${R.form([{ k: 'finalidade', l: 'Finalidade', t: 'select', op: () => R.FINALIDADES_FICHA.map(x => [x, x]), w: 6 }, { k: 'cores', l: 'Cores', t: 'select', op: () => [['neutras', 'Neutras (preto e cinzento)'], ['tema', 'Verde do programa']], w: 6 }], { finalidade: 'Uso Interno', cores: 'neutras' })}`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Pré-visualizar', cls: 'prim', acc: m => R.lerForm(m) }] });
  if (!r || r === true) return;
  const rd = await R.imagemRadar(f).catch(() => null);
  if (rd) { r.radar = rd.url; r.radarLegenda = rd.legenda; }
  // 2.7 – aspas altas “ ” neste documento
  const html = R.htmlFicha(f, r).replace(/«/g, '“').replace(/»/g, '”');
  R.registarAuditoria && R.registarAuditoria('ficha', 'Ficha Individual de ' + f.nome + ' – ' + r.finalidade);
  R.baixarWord('Ficha Individual - ' + f.nome, html, 'Ficha Individual do Funcionário – ' + f.nome, { assunto: 'Ficha Individual do Funcionário – ' + r.finalidade, palavras: 'Ficha Individual, Funcionário, ' + f.nome + (f.carreira ? ', ' + f.carreira : ''), categoria: 'Ficha Individual', descricao: 'Finalidade: ' + r.finalidade });
};

/* ---------------- Processos individuais (vista global) ---------------- */
R.rota('/processos', function (el) {
  // 2.18.0: escolher de quem ver o processo – activos (por omissão), transferidos, falecidos, aposentados ou todos
  const sitP = (R.estado && R.estado.sitProc) || 'activos';
  const fs = R.dados.funcionarios.filter(f => R.passaSituacao ? R.passaSituacao(f, sitP) : R.activo(f));
  const total = R.DOCS_PROCESSO.reduce((s, g) => s + g[1].length, 0);
  const fora = R.dados.requisicoes.filter(r => !r.dataRetorno);
  el.innerHTML = R.cabPagina('Processos Individuais', 'Arquivo corrente: índice de documentos de cada processo e controlo das requisições de consulta (POEMA, Sessão 5).', R.pode('editar') ? '<button class="btn prim" id="n-rq">＋ Registar Saída de Processo</button>' : '') +
    (fs.length ? '' : '<div class="caixa-info">Aqui vê-se o índice do processo físico de cada funcionário e as requisições de consulta. Para começar: abra a ficha de um funcionário › Processo Digital, confirme o índice de documentos com o físico e use «Registar Saída de Processo» para requisitar o processo fora do arquivo (com devolução prevista); a completude de cada processo vai aparecendo à medida que os anexos são classificados.</div>') +
    `<div class="grelha g3"><div class="kpi"><span class="rot">Processos ${R.esc(({ activos: 'activos', transferidos: 'de transferidos', falecidos: 'de falecidos', aposentados: 'de aposentados', outros: 'de outras saídas', todos: '(todos)' })[sitP] || 'activos')}</span><span class="val">${fs.length}</span></div><div class="kpi ${fora.length ? 'alerta' : ''}"><span class="rot">Fora do arquivo</span><span class="val">${fora.length}</span></div><div class="kpi"><span class="rot">Processos completos</span><span class="val">${fs.filter(f => Object.keys(f.docsProcesso || {}).length >= total).length}</span></div></div>
    <div class="cartao" style="margin-top:16px"><h3>Processos Fora do Arquivo</h3><div id="t-fora"></div></div>
    <div class="cartao"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Completude dos Processos</h3>${R.seletorSituacao ? R.seletorSituacao('pr-sit', sitP) : ''}</div><div id="t-proc"></div></div>`;
  R.tabela(R.$('#t-fora'), { linhas: fora, nomeExport: 'Processos fora do arquivo', cols: [{ l: 'Funcionário', f: r => R.esc((R.porId('funcionarios', r.funcionarioId) || {}).nome || '') }, { l: 'Requisitante', k: 'requisitante' }, { l: 'Saída', f: r => R.fd(r.dataSaida), v: r => r.dataSaida }, { l: 'Devolução prevista', f: r => `${R.fd(r.dataPrevistaRetorno)} ${R.diasAte(r.dataPrevistaRetorno) < 0 ? '<span class="etiqueta verm">atrasado</span>' : ''}` }], aoClicar: id => R.editarRequisicao(R.porId('requisicoes', id)) });
  R.tabela(R.$('#t-proc'), { linhas: fs, nomeExport: 'Completude dos processos', ord: 2, cols: [{ l: 'N.º proc.', k: 'nProcesso' }, { l: 'Nome', k: 'nome' }, { l: 'Documentos', num: true, v: f => Object.keys(f.docsProcesso || {}).length, f: f => { const n = Object.keys(f.docsProcesso || {}).length; return `${n}/${total} <div class="progresso" style="width:90px;display:inline-block;vertical-align:middle"><i style="width:${Math.round(100 * n / total)}%"></i></div>`; } }, { l: 'Anexos digitais', num: true, v: f => R.dados.anexos.filter(a => a.funcionarioId === f.id).length }, { l: 'Local', v: R.local }], aoClicar: id => R.irPara('#/funcionario/' + id + '/processo') });
  const ps = R.$('#pr-sit'); if (ps) ps.onchange = () => { R.estado = R.estado || {}; R.estado.sitProc = ps.value; R.encaminhar(); };
  const n = R.$('#n-rq'); if (n) n.onclick = () => R.editarRequisicao({ dataSaida: R.hoje(), dataPrevistaRetorno: R.somarDias(R.hoje(), +R.cfg.diasDevolucaoProcesso || 5) });
});

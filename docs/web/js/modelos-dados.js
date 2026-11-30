/* SGRH-Marávia 2.2 – Modelos de dados Excel (.xlsx) para exportar e importar. Autor: Alberto Adélia Manhice
   Cada tipo de dados tem um modelo gerado pelo programa. O MESMO ficheiro serve para exportar e para
   importar: exporte, preencha ou corrija no Excel e importe de volta. O livro leva uma folha oculta
   «_sgrh» que identifica o modelo e a linha das colunas, de modo que títulos, cabeçalhos institucionais
   e linhas de instruções nunca são confundidos com dados. Ficheiros de outra origem também são aceites:
   a linha de cabeçalho é procurada automaticamente pelos nomes das colunas. */
'use strict';
(function () {
R.VERSAO_MODELO = 2;
const REF_FUNC = [{ k: '_fid', l: 'ID SGRH do funcionário', ref: true }, { k: '_fnome', l: 'Nome do funcionário', ref: true, req: true }, { k: '_fnuit', l: 'NUIT', ref: true }, { k: '_fproc', l: 'N.º do processo', ref: true }];
const refFunc = d => { const f = R.porId('funcionarios', d.funcionarioId) || {}; return { _fid: d.funcionarioId || '', _fnome: f.nome || d.funcionarioNome || '', _fnuit: f.nuit || '', _fproc: f.nProcesso || '' }; };

R.MODELOS_DADOS = {
  funcionarios: {
    t: 'Funcionários', col: 'funcionarios', perm: 'admin', ic: 'users',
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }].concat(R.camposFuncionario().filter(c => c.k && !['foto', 'docsProcesso'].includes(c.k)).map(c => c.k === 'unidadeId' ? Object.assign({}, c, { t: 'unidade' }) : c), [{ k: 'situacao', l: 'Situação', t: 'select', op: R.SITUACOES }].filter(c => !R.camposFuncionario().some(x => x.k === c.k))),
    linhas: () => R.ordenarPor(R.dados.funcionarios, f => f.nome),
    chave: (d, ex) => (d.id && R.porId('funcionarios', d.id)) || (d.nuit && ex.find(f => String(f.nuit) === String(d.nuit))) || (d.nProcesso && ex.find(f => String(f.nProcesso) === String(d.nProcesso))) || (d.cracha && ex.find(f => String(f.cracha) === String(d.cracha))) || (d.nome && ex.find(f => R.chave(f.nome) === R.chave(d.nome) && (!d.dataNasc || !f.dataNasc || f.dataNasc === d.dataNasc))),
    preparar: d => { if (d.nome) d.nome = R.nomeProprio(d.nome); return d; }
  },
  unidades: {
    t: 'Escolas e Sectores', col: 'unidades', perm: 'admin', ic: 'school',
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }, { k: 'nome', l: 'Nome', req: true }, { k: 'tipo', l: 'Tipo', t: 'select', op: R.TIPOS_UNIDADE }, { k: 'sigla', l: 'Sigla / nível' }, { k: 'codigo', l: 'Código da escola' }, { k: 'postoAdministrativo', l: 'Posto administrativo' }, { k: 'localidade', l: 'Localidade' }, { k: 'povoado', l: 'Povoado' }, { k: 'zip', l: 'ZIP' }, { k: 'lat', l: 'Latitude', t: 'number' }, { k: 'lon', l: 'Longitude', t: 'number' }, { k: 'contacto', l: 'Contacto' }, { k: 'alunos', l: 'N.º de alunos', t: 'number' }, { k: 'turmas', l: 'N.º de turmas', t: 'number' }, { k: 'turmasEP', l: 'Turmas com professor único (EP)', t: 'number' }, { k: 'salas', l: 'Salas de aula', t: 'number' }, { k: 'anoEstatistico', l: 'Ano dos dados', t: 'number' }, { k: 'activa', l: 'Unidade activa', t: 'check' }, { k: 'observacoes', l: 'Observações' }],
    linhas: () => R.ordenarPor(R.dados.unidades, u => u.nome),
    chave: (d, ex) => (d.id && R.porId('unidades', d.id)) || (d.codigo && ex.find(u => String(u.codigo) === String(d.codigo))) || (d.nome && ex.find(u => R.chave(u.nome) === R.chave(d.nome)))
  },
  utilizadores: {
    // 2.5 – contas (sem palavras-passe): as contas novas recebem uma palavra-passe provisória, mudada na primeira entrada
    t: 'Utilizadores', col: 'utilizadores', perm: 'maximo', ic: 'key-round',
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }, { k: 'utilizador', l: 'Utilizador', req: true }, { k: 'nome', l: 'Nome completo', req: true }, { k: 'perfil', l: 'Perfil', t: 'select', op: ['Administrador', 'Técnico de RH', 'Consulta'], req: true }, { k: 'cargo', l: 'Cargo ou função' }, { k: 'email', l: 'Correio electrónico' }, { k: 'telefone', l: 'Telefone' }, { k: 'activo', l: 'Conta activa', t: 'check' }],
    linhas: () => R.ordenarPor(R.dados.utilizadores || [], u => u.nome || u.utilizador),
    chave: (d, ex) => (d.id && R.porId('utilizadores', d.id)) || (d.utilizador && ex.find(u => String(u.utilizador).toLowerCase() === String(d.utilizador).trim().toLowerCase())),
    preparar: (d, ant) => {
      d.utilizador = R.semAcento(String(d.utilizador || '')).toLowerCase().trim().replace(/\s+/g, '.');
      if (d.perfil === 'Administrador' && (!ant || ant.perfil !== 'Administrador')) d.maximo = false;
      if (!ant) { const pr = R.senhaProvisoria(); d.senha = pr; d.activo = d.activo !== false; (R._senhasProvisorias = R._senhasProvisorias || []).push([d.utilizador, d.nome, pr]); }
      return d;
    }
  },
  tsu: {
    t: 'Tabela Salarial Única', perm: 'admin', ic: 'banknote', especial: true,
    campos: () => [{ k: 'nivel', l: 'Nível', t: 'number', req: true, sin: ['nivel salarial', 'niveis'] }].concat(R.ESCALOES.map(e => ({ k: 'e' + e, l: 'Escalão ' + e, t: 'number', sin: [e.toLowerCase(), 'esc ' + e.toLowerCase(), 'esc. ' + e.toLowerCase()] }))),
    linhas: () => Array.from({ length: 21 }, (_, n) => { const ts = (R.cfg.tabelaSalarial || {})[n + 1] || {}; const o = { nivel: n + 1 }; R.ESCALOES.forEach(e => o['e' + e] = ts[e] != null ? ts[e] : ''); return o; }),
    importar: async docs => {
      const t = JSON.parse(JSON.stringify(R.cfg.tabelaSalarial || {})); let n = 0;
      docs.forEach(d => { const nv = parseInt(d.nivel, 10); if (!(nv >= 1 && nv <= 21)) return; R.ESCALOES.forEach(e => { const v = d['e' + e]; if (v !== '' && v != null && !isNaN(+v)) { (t[nv] = t[nv] || {})[e] = +v; n++; } }); });
      const cfg = JSON.parse(JSON.stringify(R.cfg)); cfg.tabelaSalarial = t; if (cfg.integracao) delete cfg.integracao.temToken;
      await R.gravarConfig(cfg); return { novos: 0, actualizados: n, msg: n + ' valores da TSU gravados.' };
    }
  },
  avaliacoes: {
    t: 'Avaliações do Desempenho (histórico)', col: 'avaliacoes', perm: 'editar', ic: 'star', func: true,
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }].concat(REF_FUNC, [{ k: 'ano', l: 'Ano avaliado', t: 'number', req: true }, { k: 'categoria', l: 'Ficha', t: 'select', op: () => Object.entries(R.SAD).map(([k, v]) => [k, v.nome]) }, { k: 'final', l: 'Classificação final (0–20)', t: 'number' }, { k: '_mencao', l: 'Menção', so: true }, { k: 'avaliador', l: 'Avaliador' }, { k: 'dataHomologacao', l: 'Data da homologação', t: 'date' }, { k: 'entidadeHomologacao', l: 'Entidade que homologa' }]),
    linhas: () => R.ordenarPor(R.dados.avaliacoes, a => (R.porId('funcionarios', a.funcionarioId) || {}).nome + a.ano).map(a => Object.assign({}, a, refFunc(a), { _mencao: a.final !== '' && a.final != null ? (R.classificar(+a.final) || {}).n : '' })),
    chave: (d, ex) => (d.id && R.porId('avaliacoes', d.id)) || ex.find(a => a.funcionarioId === d.funcionarioId && +a.ano === +d.ano),
    preparar: (d, ant) => { if (!ant) { const f = R.porId('funcionarios', d.funcionarioId); Object.assign(d, Object.assign(R.fichaSADNova(f, d.ano), d)); } d.historico = true; if (d.final !== '' && d.final != null) d.final = Math.max(0, Math.min(20, +d.final)); return d; }
  },
  provasVida: {
    t: 'Prova de Vida', col: 'provasVida', perm: 'editar', ic: 'user-check', func: true,
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }].concat(REF_FUNC, [{ k: 'ano', l: 'Ano', t: 'number', req: true }, { k: 'mes', l: 'Mês', t: 'select', op: () => R.MESES.map((m, i) => [i + 1, m]), req: true }, { k: 'estado', l: 'Estado', t: 'select', op: ['Feita', 'Justificada', 'Não feita'] }, { k: 'data', l: 'Data', t: 'date' }, { k: 'local', l: 'Local / entidade' }, { k: 'observacoes', l: 'Observações' }]),
    linhas: () => (R.dados.provasVida || []).map(p => Object.assign({}, p, refFunc(p))),
    chave: (d, ex) => (d.id && R.porId('provasVida', d.id)) || ex.find(p => p.funcionarioId === d.funcionarioId && +p.ano === +d.ano && +p.mes === +d.mes),
    preparar: d => { d.mes = +d.mes; d.ano = +d.ano; if (!d.estado) d.estado = 'Feita'; return d; }
  },
  ausencias: {
    t: 'Férias, Faltas e Licenças', col: 'ausencias', perm: 'editar', ic: 'clock', func: true,
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }].concat(REF_FUNC, [{ k: 'tipo', l: 'Tipo', t: 'select', op: R.TIPOS_AUS, req: true }, { k: 'inicio', l: 'Início', t: 'date', req: true }, { k: 'fim', l: 'Fim', t: 'date' }, { k: 'dias', l: 'N.º de dias', t: 'number' }, { k: 'motivo', l: 'Motivo / documento' }, { k: 'estado', l: 'Estado' }, { k: 'observacoes', l: 'Observações' }]),
    linhas: () => (R.dados.ausencias || []).filter(a => !a.reservado).map(a => Object.assign({}, a, refFunc(a))),
    chave: (d, ex) => (d.id && R.porId('ausencias', d.id)) || ex.find(a => a.funcionarioId === d.funcionarioId && a.tipo === d.tipo && a.inicio === d.inicio)
  },
  formacoes: {
    t: 'Formação e Capacitação', col: 'formacoes', perm: 'editar', ic: 'graduation-cap', func: true,
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }].concat(REF_FUNC, [{ k: 'titulo', l: 'Designação da acção', req: true }, { k: 'tipo', l: 'Tipo', t: 'select', op: R.TIPOS_FORM }, { k: 'entidade', l: 'Entidade formadora' }, { k: 'local', l: 'Local' }, { k: 'inicio', l: 'Início', t: 'date' }, { k: 'fim', l: 'Fim', t: 'date' }, { k: 'horas', l: 'Horas', t: 'number' }, { k: 'aproveitamento', l: 'Aproveitamento' }, { k: 'certificado', l: 'Certificado entregue', t: 'check' }]),
    linhas: () => (R.dados.formacoes || []).map(a => Object.assign({}, a, refFunc(a))),
    chave: (d, ex) => (d.id && R.porId('formacoes', d.id)) || ex.find(a => a.funcionarioId === d.funcionarioId && R.chave(a.titulo) === R.chave(d.titulo) && (a.inicio || '') === (d.inicio || ''))
  },
  movimentos: {
    t: 'Movimentos e Actos', col: 'movimentos', perm: 'editar', ic: 'repeat', func: true,
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }].concat(REF_FUNC, [{ k: 'tipo', l: 'Tipo de acto', t: 'select', op: () => R.TIPOS_MOV.map(t => t.t), req: true }, { k: 'data', l: 'Data do acto', t: 'date', req: true }, { k: 'dataEfeito', l: 'Produz efeitos a partir de', t: 'date' }, { k: 'estado', l: 'Estado da tramitação' }, { k: 'despacho', l: 'N.º do despacho' }, { k: 'entidade', l: 'Entidade que autoriza' }, { k: 'vistoTA', l: 'Data do visto do TA', t: 'date' }, { k: 'boletim', l: 'Publicação (BR / ordem de serviço)' }, { k: 'descricao', l: 'Descrição' }]),
    linhas: () => (R.dados.movimentos || []).map(a => Object.assign({}, a, refFunc(a))),
    chave: (d, ex) => (d.id && R.porId('movimentos', d.id)) || ex.find(a => a.funcionarioId === d.funcionarioId && a.tipo === d.tipo && a.data === d.data)
  },
  previdencia: {
    t: 'Previdência Social (reservado)', col: 'previdencia', perm: 'previdencia', ic: 'shield-plus', func: true,
    campos: () => [{ k: 'id', l: 'ID SGRH', ref: true }].concat(REF_FUNC, [{ k: 'tipo', l: 'Tipo de processo', t: 'select', op: R.TIPOS_PREV, req: true }, { k: 'data', l: 'Data de abertura', t: 'date', req: true }, { k: 'numero', l: 'N.º do processo' }, { k: 'estado', l: 'Estado', t: 'select', op: R.ESTADOS_PREV }, { k: 'entidade', l: 'Entidade onde corre' }, { k: 'prazo', l: 'Prazo', t: 'date' }, { k: 'proximoPasso', l: 'Próximo passo' }, { k: 'descricao', l: 'Descrição' }, { k: 'valor', l: 'Valor (MT)', t: 'number' }].concat(R.temAcesso('confidencial') ? [{ k: 'confidencial', l: 'Caso confidencial', t: 'check' }] : [])),
    linhas: () => (R.dados.previdencia || []).map(a => Object.assign({}, a, refFunc(a))),
    chave: (d, ex) => (d.id && R.porId('previdencia', d.id)) || ex.find(a => a.funcionarioId === d.funcionarioId && a.tipo === d.tipo && a.data === d.data)
  }
};

/* ---------- utilitários de conversão ---------- */
const norm = s => R.semAcento(String(s == null ? '' : s)).replace(/\*/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
R.opcoesModelo = c => { const o = typeof c.op === 'function' ? c.op() : (c.op || []); return o.map(x => Array.isArray(x) ? [x[0], x[1]] : [x, x]); };
const paraISO = v => {
  if (v == null || v === '') return '';
  if (v instanceof Date && !isNaN(v)) return new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (typeof v === 'number' && v > 59 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
  const s = String(v).trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/))) { let a = +m[3]; if (a < 100) a += a > 40 ? 1900 : 2000; return `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  if ((m = s.match(/^(\d{4})$/))) return `${m[1]}-01-01`;
  return null;
};
const paraNum = v => { if (v == null || v === '') return ''; if (typeof v === 'number') return v; let s = String(v).trim().replace(/\s|MT|Mt|mt/g, ''); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,(?=\d{3}\b)/g, '').replace(',', '.'); const n = +s; return isNaN(n) ? null : n; };

/* ---------- exportar (modelo vazio ou com os dados) ---------- */
R.exportarModelo = async function (chave, comDados = true) {
  const M = R.MODELOS_DADOS[chave]; if (!M) return;
  const campos = M.campos(); const wb = R.novoLivro(M.t, { titulo: 'Modelo de dados – ' + M.t, assunto: 'Modelo do SGRH-Marávia para exportar e importar ' + M.t.toLowerCase(), categoria: 'Modelo de dados', palavras: 'Modelo; Importação; Exportação; ' + M.t });
  const cr = R.coresExport();
  const ws = wb.addWorksheet('Dados', { properties: { tabColor: { argb: cr.escuro } }, pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  const listas = wb.addWorksheet('Listas', { state: 'hidden' });
  const meta = wb.addWorksheet('_sgrh', { state: 'veryHidden' });
  const nc = campos.length;
  ws.mergeCells(1, 1, 1, Math.max(nc, 4));
  const t = ws.getCell(1, 1); t.value = 'SGRH-Marávia · ' + M.t + (comDados ? ' – dados a ' + R.fd(R.hoje()) : ' – modelo para preenchimento');
  t.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } }; t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cr.escuro } }; t.alignment = { vertical: 'middle', indent: 1 }; ws.getRow(1).height = 28;
  ws.mergeCells(2, 1, 2, Math.max(nc, 4));
  const i2 = ws.getCell(2, 1); i2.value = 'Preencha a partir da linha 5. Não altere a linha 4 (nomes das colunas). As colunas a cinzento identificam registos existentes – deixe-as vazias para registos novos. * = obrigatório. Datas no formato dd/mm/aaaa.';
  i2.font = { name: 'Segoe UI', size: 9.5, italic: true, color: { argb: 'FF46545F' } }; i2.alignment = { wrapText: true, vertical: 'middle', indent: 1 }; ws.getRow(2).height = 30;
  const rk = ws.getRow(3); campos.forEach((c, j) => rk.getCell(j + 1).value = c.k); rk.hidden = true;
  const rh = ws.getRow(4); rh.height = 34;
  const borda = { style: 'thin', color: { argb: 'FFD9E0DC' } };
  campos.forEach((c, j) => {
    const cell = rh.getCell(j + 1); cell.value = c.l + (c.req ? ' *' : '');
    cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: c.ref || c.so ? 'FF46545F' : 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.ref || c.so ? 'FFE3E8E6' : c.req ? cr.acento : cr.medio } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; cell.border = { top: borda, bottom: borda, left: borda, right: borda };
    ws.getColumn(j + 1).width = c.ref ? (c.k === '_fnome' ? 34 : 16) : Math.min(40, Math.max(12, c.l.length + 3, c.k === 'nome' ? 34 : 0));
    if (c.ajuda) cell.note = c.ajuda;
  });
  /* listas de validação */
  let lc = 0;
  campos.forEach((c, j) => {
    let ops = null;
    if (c.t === 'select' || c.t === 'datalist') ops = R.opcoesModelo(c).map(o => o[1]);
    else if (c.t === 'check') ops = ['Sim', 'Não'];
    else if (c.t === 'unidade') ops = R.ordenarPor(R.dados.unidades, u => u.nome).map(u => u.nome);
    if (!ops || !ops.length) return;
    lc++; ops.forEach((o, k) => listas.getCell(k + 1, lc).value = o);
    const letra = listas.getColumn(lc).letter;
    c._lista = `Listas!$${letra}$1:$${letra}$${ops.length}`;
  });
  const linhas = comDados ? M.linhas() : [];
  const nLin = Math.max(linhas.length, 1) + (comDados ? 200 : 500);
  linhas.forEach((d, k) => {
    const r = ws.getRow(5 + k);
    campos.forEach((c, j) => {
      let v = d[c.k];
      if (c.t === 'select' || c.t === 'datalist') { const o = R.opcoesModelo(c).find(o => String(o[0]) === String(v)); if (o) v = o[1]; }
      else if (c.t === 'check') v = v === true ? 'Sim' : v === false ? 'Não' : '';
      else if (c.t === 'unidade') v = R.nomeUnidade ? R.nomeUnidade(v) : ((R.porId('unidades', v) || {}).nome || '');
      else if (c.t === 'date' && v && /^\d{4}-\d{2}-\d{2}/.test(v)) v = new Date(Date.UTC(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)));
      else if (c.t === 'number' && v !== '' && v != null && !isNaN(+v)) v = +v;
      if (v != null && typeof v === 'object' && !(v instanceof Date)) v = JSON.stringify(v);
      const cell = r.getCell(j + 1); cell.value = v == null ? '' : v;
    });
  });
  for (let k = 0; k < nLin; k++) {
    const r = ws.getRow(5 + k);
    campos.forEach((c, j) => {
      const cell = r.getCell(j + 1);
      cell.font = { name: 'Segoe UI', size: 10, color: { argb: c.ref || c.so ? 'FF7A8792' : 'FF1F2933' } };
      cell.border = { top: borda, bottom: borda, left: borda, right: borda };
      if (c.ref || c.so) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F5F4' } };
      else if (k % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cr.muitoClaro } };
      if (c.t === 'date') cell.numFmt = 'dd/mm/yyyy';
      if (c.t === 'number' && /valor|^e[A-Z]$/.test(c.k)) cell.numFmt = '#,##0.00';
      if (['nuit', '_fnuit', 'nib', 'bi', 'telefone', 'cracha', 'nProcesso', '_fproc', 'codigo'].includes(c.k)) cell.numFmt = '@';
      if (c._lista) cell.dataValidation = { type: 'list', allowBlank: true, formulae: [c._lista], showErrorMessage: c.t !== 'datalist', errorStyle: 'warning', errorTitle: 'Valor fora da lista', error: 'Escolha um valor da lista (pode manter se tiver a certeza).' };
      else if (c.t === 'date') cell.dataValidation = { type: 'date', operator: 'greaterThan', allowBlank: true, formulae: [new Date(1900, 0, 1)], showErrorMessage: true, errorTitle: 'Data inválida', error: 'Use o formato dd/mm/aaaa.' };
      else if (c.t === 'number') cell.dataValidation = { type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [-1e12], showErrorMessage: true, errorTitle: 'Número inválido', error: 'Escreva só o número.' };
    });
  }
  ws.views = [{ state: 'frozen', ySplit: 4, xSplit: M.func ? 2 : (chave === 'funcionarios' ? 2 : 1), showGridLines: false }];
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + Math.max(linhas.length, 1), column: nc } };
  [['modelo', chave], ['versao', R.VERSAO_MODELO], ['linhaChaves', 3], ['linhaCabecalho', 4], ['primeiraLinha', 5], ['gerado', new Date().toISOString()], ['programa', 'SGRH-Marávia ' + R.versao]].forEach(([a, b], k) => { meta.getCell(k + 1, 1).value = a; meta.getCell(k + 1, 2).value = b; });
  const ins = wb.addWorksheet('Instruções');
  [['Como usar este modelo', true], [''], ['1. O mesmo ficheiro serve para exportar e para importar ' + M.t.toLowerCase() + '.'], ['2. Preencha ou corrija os dados na folha «Dados», a partir da linha 5. Não apague nem mude os nomes das colunas.'], ['3. Para actualizar um registo existente mantenha as colunas cinzentas (ID SGRH). Para registos novos deixe-as vazias.'], M.func ? ['4. Identifique o funcionário pelo nome completo e, de preferência, pelo NUIT ou n.º do processo.'] : ['4. As colunas com * são obrigatórias.'], ['5. Células deixadas vazias não apagam os valores já existentes no SGRH.'], ['6. Grave como Livro do Excel (.xlsx) e importe em «Importar e Exportar › Modelos de dados».'], [''], ['Gerado pelo SGRH-Marávia ' + R.versao + ' em ' + R.fdh(new Date().toISOString().slice(0, 19)) + '.']].forEach(([tx, neg], k) => { const c = ins.getCell(k + 1, 1); c.value = tx; c.font = { name: 'Segoe UI', size: neg ? 14 : 10.5, bold: !!neg, color: { argb: neg ? cr.escuro : 'FF1F2933' } }; });
  ins.getColumn(1).width = 120;
  const buf = await wb.xlsx.writeBuffer();
  R.baixar(('Modelo ' + M.t + (comDados ? ' ' + R.hoje() : '')).replace(/[\\/:*?"<>|()]/g, '').replace(/\s+/g, ' ').trim() + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
};

/* ---------- ler um ficheiro (modelo do SGRH ou de outra origem) ---------- */
R.lerModelo = async function (ficheiro, chaveEsperada) {
  if (!/\.(xlsx|xlsm|xls|ods|csv)$/i.test(ficheiro.name)) throw new Error('Use um ficheiro Excel (.xlsx).');
  const wb = XLSX.read(await ficheiro.arrayBuffer(), { cellDates: true });
  let chave = chaveEsperada, linhaChaves = null, linhaDados = null, folha = null;
  if (wb.Sheets._sgrh) {
    const m = {}; XLSX.utils.sheet_to_json(wb.Sheets._sgrh, { header: 1 }).forEach(r => { if (r[0]) m[r[0]] = r[1]; });
    if (m.modelo) { if (chaveEsperada && m.modelo !== chaveEsperada) throw new Error(`Este ficheiro é o modelo de «${(R.MODELOS_DADOS[m.modelo] || {}).t || m.modelo}», não de «${R.MODELOS_DADOS[chaveEsperada].t}».`); chave = m.modelo; linhaChaves = +m.linhaChaves || 3; linhaDados = +m.primeiraLinha || 5; folha = 'Dados'; }
  }
  if (!chave) throw new Error('Não foi possível identificar o tipo de dados. Escolha o modelo correspondente e importe a partir dele.');
  const M = R.MODELOS_DADOS[chave]; const campos = M.campos();
  const porK = {}; campos.forEach(c => porK[c.k] = c);
  let ws = wb.Sheets[folha || ''] || null, mapa = [];
  if (ws && linhaChaves) {
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    mapa = (rows[linhaChaves - 1] || []).map(k => porK[String(k).trim()] ? String(k).trim() : null);
    return { chave, M, campos, porK, mapa, dados: rows.slice(linhaDados - 1), origem: 'modelo do SGRH' };
  }
  /* ficheiro de outra origem: procurar a melhor linha de cabeçalho em todas as folhas */
  const sinon = c => [c.k, c.l, c.l.replace(/\s*\(.*?\)\s*/g, ' ')].concat(c.sin || [], R.SINONIMOS && R.SINONIMOS[c.k] || []).map(norm).filter(Boolean);
  let melhor = null;
  for (const nome of wb.SheetNames) {
    if (nome === '_sgrh' || nome === 'Listas' || nome === 'Instruções') continue;
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: '' });
    for (let i = 0; i < Math.min(rows.length, 30); i++) {
      const r = rows[i]; const usados = new Set();
      const m = r.map(v => { const n = norm(v); if (!n || n.length > 60) return null; const c = campos.find(c => !usados.has(c.k) && sinon(c).includes(n)); if (c) { usados.add(c.k); return c.k; } return null; });
      const n = m.filter(Boolean).length;
      if (n >= 2 && (!melhor || n > melhor.n)) melhor = { n, mapa: m, dados: rows.slice(i + 1), folha: nome };
    }
  }
  if (!melhor) throw new Error('Não encontrei a linha com os nomes das colunas. Use o modelo gerado pelo programa (botão «Modelo vazio» ou «Exportar»).');
  return { chave, M, campos, porK, mapa: melhor.mapa, dados: melhor.dados, origem: 'folha «' + melhor.folha + '»' };
};

/* Converte as linhas em registos e confronta com os existentes */
R.prepararImportacao = function (L) {
  const { M, porK, mapa } = L; const existentes = M.col ? (R.dados[M.col] || []) : [];
  const unPorNome = {}; (R.dados.unidades || []).forEach(u => unPorNome[R.chave(u.nome)] = u.id);
  const res = { novos: [], actualizar: [], erros: [], ignorados: 0 };
  L.dados.forEach((r, i) => {
    const nLinha = i + (L.origem === 'modelo do SGRH' ? 5 : 2);
    if (!r.some(v => v !== '' && v != null)) return;
    const d = {}; const avisos = [];
    mapa.forEach((k, j) => {
      if (!k) return; const c = porK[k]; let v = r[j];
      if (c.so) return;
      if (v === '' || v == null) return;
      if (typeof v === 'string') v = v.trim(); if (v === '') return;
      // 2.5 – na base antiga muitos campos vêm com 0 (zero) em vez de vazio: o zero não substitui nada
      if ((v === 0 || v === '0' || /^0+([.,]0+)?$/.test(String(v)) || /^0{1,2}[/.-]0{1,2}[/.-]0{2,4}$/.test(String(v))) && c.t !== 'number' && c.t !== 'check') return;
      if (c.t === 'date') { const x = paraISO(v); if (x === null) { avisos.push(`${c.l}: data inválida «${v}»`); return; } v = x; }
      else if (c.t === 'number') { const x = paraNum(v); if (x === null) { avisos.push(`${c.l}: número inválido «${v}»`); return; } v = x; }
      else if (c.t === 'check') v = /^(sim|s|x|yes|true|1|verdadeiro)$/i.test(String(v));
      else if (c.t === 'select' || c.t === 'datalist') { const ops = R.opcoesModelo(c); const o = ops.find(o => String(o[0]) === String(v) || String(o[1]) === String(v)) || (c.t === 'select' ? ops.find(o => norm(o[0]) === norm(v) || norm(o[1]) === norm(v)) : null); if (o) v = o[0]; else if (c.t === 'select') avisos.push(`${c.l}: «${v}» não está na lista (aceite tal como está)`); }
      else if (c.t === 'unidade') { const id = (R.porId('unidades', v) || {}).id || unPorNome[R.chave(v)]; if (id) v = id; else { avisos.push(`${c.l}: unidade «${v}» desconhecida`); return; } }
      else if (['nuit', 'nib', 'bi', 'cracha', 'nProcesso', 'telefone', 'codigo', '_fnuit', '_fproc'].includes(k)) v = String(v).replace(/\.0$/, '');
      d[k] = v;
    });
    if (!Object.keys(d).length) return;
    /* funcionário de referência */
    if (M.func) {
      const fs = R.dados.funcionarios;
      const f = (d._fid && R.porId('funcionarios', d._fid)) || (d._fnuit && fs.find(x => String(x.nuit) === String(d._fnuit))) || (d._fproc && fs.find(x => String(x.nProcesso) === String(d._fproc))) || (d._fnome && fs.find(x => R.chave(x.nome) === R.chave(d._fnome)));
      if (!f) { res.erros.push({ linha: nLinha, msg: 'Funcionário não encontrado: ' + (d._fnome || d._fnuit || d._fid || '?') }); return; }
      d.funcionarioId = f.id; d.funcionarioNome = f.nome;
    }
    ['_fid', '_fnome', '_fnuit', '_fproc'].forEach(k => delete d[k]);
    const falta = L.campos.filter(c => c.req && !c.ref && (d[c.k] === '' || d[c.k] == null)).map(c => c.l);
    if (M.especial) { res.novos.push({ d, linha: nLinha, avisos }); return; }
    const ant = M.chave ? M.chave(d, existentes) : null;
    if (!ant && falta.length) { res.erros.push({ linha: nLinha, msg: 'Em falta: ' + falta.join(', ') }); return; }
    if (d.id && !ant) delete d.id;
    let doc = ant ? Object.assign(JSON.parse(JSON.stringify(ant)), d, { id: ant.id }) : d;
    if (M.preparar) doc = M.preparar(doc, ant);
    if (ant) { const mud = Object.keys(d).filter(k => k !== 'id' && k !== 'funcionarioNome' && String(ant[k] == null ? '' : ant[k]) !== String(d[k])); if (!mud.length) { res.ignorados++; return; } res.actualizar.push({ d: doc, linha: nLinha, avisos, mud }); }
    else res.novos.push({ d: doc, linha: nLinha, avisos });
  });
  // 2.5 – crachás repetidos: no próprio ficheiro e com outros funcionários já registados (crachá em branco é permitido)
  if (M.col === 'funcionarios') {
    const todos = res.novos.concat(res.actualizar); const vistos = {};
    todos.forEach(x => { const c = String(x.d.cracha || '').trim(); if (!c) return; (vistos[c] = vistos[c] || []).push(x); });
    Object.entries(vistos).forEach(([c, xs]) => { if (xs.length > 1) xs.forEach(x => x.avisos.push(`crachá ${c} repetido no ficheiro (linhas ${xs.map(y => y.linha).join(', ')})`)); });
    todos.forEach(x => { const c = String(x.d.cracha || '').trim(); if (!c) return; const outro = (R.dados.funcionarios || []).find(f => f.id !== x.d.id && String(f.cracha || '').trim() === c && !todos.some(y => y.d.id === f.id)); if (outro) x.avisos.push(`crachá ${c} já pertence a ${outro.nome}`); });
    res.crachasRepetidos = Object.values(vistos).filter(xs => xs.length > 1).length;
  }
  return res;
};

R.importarModelo = async function (chave, ficheiro) {
  const M = R.MODELOS_DADOS[chave];
  if (!R.pode(M.perm)) return R.aviso('O seu perfil não permite importar ' + M.t.toLowerCase() + '.', 'erro');
  let L; try { L = await R.lerModelo(ficheiro, chave); } catch (e) { return R.aviso(e.message, 'erro'); }
  const p = R.prepararImportacao(L);
  const avisos = p.novos.concat(p.actualizar).filter(x => x.avisos.length);
  const nomeLinha = d => d.nome || d.funcionarioNome || d.titulo || (d.nivel != null ? 'Nível ' + d.nivel : '') || '';
  const r = await R.modal({
    titulo: 'Importar ' + M.t, largura: 'largo',
    corpo: `<p style="margin-top:0">Ficheiro <b>${R.esc(ficheiro.name)}</b> (${R.esc(L.origem)}): ${L.mapa.filter(Boolean).length} colunas reconhecidas.</p>
      <div class="estado-sync"><div><small>${M.especial ? 'Linhas com valores' : 'Registos novos'}</small><b>${p.novos.length}</b></div>${M.especial ? '' : `<div><small>A actualizar</small><b>${p.actualizar.length}</b></div><div><small>Sem alterações</small><b>${p.ignorados}</b></div>`}<div><small>Com erro (não importados)</small><b>${p.erros.length}</b></div></div>
      ${p.erros.length ? `<details open><summary><b>Erros</b></summary><ul class="lista-simples">${p.erros.slice(0, 40).map(e => `<li>Linha ${e.linha}: ${R.esc(e.msg)}</li>`).join('')}${p.erros.length > 40 ? '<li>…</li>' : ''}</ul></details>` : ''}
      ${avisos.length ? `<details><summary><b>Avisos (${avisos.length})</b></summary><ul class="lista-simples">${avisos.slice(0, 40).map(e => `<li>Linha ${e.linha}: ${R.esc(e.avisos.join('; '))}</li>`).join('')}</ul></details>` : ''}
      ${p.actualizar.length ? `<details><summary><b>Alterações a registos existentes</b></summary><ul class="lista-simples">${p.actualizar.slice(0, 60).map(e => `<li>${R.esc(nomeLinha(e.d))}: ${e.mud.map(k => R.esc((L.porK[k] || {}).l || k)).join(', ')}</li>`).join('')}</ul></details>` : ''}
      ${!p.novos.length && !p.actualizar.length ? '<div class="caixa-info aviso">Não há nada para importar.</div>' : '<p class="mudo">As células vazias não apagam valores existentes. É feita automaticamente uma cópia de segurança diária.</p>'}`,
    botoes: [{ l: 'Cancelar', v: null }, p.novos.length || p.actualizar.length ? { l: 'Importar', cls: 'prim', v: 'ok' } : null].filter(Boolean)
  });
  if (r !== 'ok') return;
  let resumo, copia = '';
  try { copia = (await R.api('/api/copias', { method: 'POST' })).ficheiro || ''; } catch (e) { }
  const desfazer = { chave, col: M.col, antes: [], novos: [], tsu: null };
  if (M.importar) { desfazer.tsu = JSON.parse(JSON.stringify(R.cfg.tabelaSalarial || {})); resumo = await M.importar(p.novos.map(x => x.d)); }
  else {
    desfazer.antes = p.actualizar.map(x => JSON.parse(JSON.stringify(R.porId(M.col, x.d.id))));
    const docs = p.novos.concat(p.actualizar).map(x => x.d);
    const antesIds = new Set((R.dados[M.col] || []).map(d => d.id));
    for (let i = 0; i < docs.length; i += 250) await R.gravar(M.col, docs.slice(i, i + 250), true);
    desfazer.novos = (R.dados[M.col] || []).filter(d => !antesIds.has(d.id)).map(d => d.id);
    resumo = { msg: `${p.novos.length} registo(s) novo(s) e ${p.actualizar.length} actualizado(s).` };
  }
  R.ultimaImportacao = desfazer;
  R.encaminhar();
  if (chave === 'utilizadores' && (R._senhasProvisorias || []).length) {
    const l = R._senhasProvisorias; R._senhasProvisorias = [];
    await R.modal({ titulo: 'Palavras-passe Provisórias', largura: 'largo', corpo: `<p style="margin-top:0">Entregue a cada pessoa a sua palavra-passe provisória (pessoalmente ou por telefone). Na primeira entrada o programa obriga a mudá-la. Esta lista não volta a ser mostrada.</p><table class="tab"><thead><tr><th>Utilizador</th><th>Nome</th><th>Palavra-passe provisória</th></tr></thead><tbody>${l.map(x => `<tr><td>${R.esc(x[0])}</td><td>${R.esc(x[1] || '')}</td><td><kbd>${R.esc(x[2])}</kbd></td></tr>`).join('')}</tbody></table>`, botoes: [{ l: 'Imprimir a Lista', acc: () => { R._imprimirIframe(`<h3>Palavras-passe provisórias – ${R.fd(R.hoje())}</h3><table><thead><tr><th>Utilizador</th><th>Nome</th><th>Palavra-passe provisória</th></tr></thead><tbody>${l.map(x => `<tr><td>${R.esc(x[0])}</td><td>${R.esc(x[1] || '')}</td><td>${R.esc(x[2])}</td></tr>`).join('')}</tbody></table><p class="peq">Confidencial – destruir depois de entregar.</p>`, 'Palavras-passe provisórias'); return false; } }, { l: 'Fechar', cls: 'prim', v: null }] });
  }
  const r2 = await R.modal({ titulo: 'Importação Concluída', largura: 'estreito', corpo: `<p style="margin-top:0">${R.esc(resumo.msg)}</p><p class="mudo">${copia ? 'Antes de importar foi criada a cópia de segurança <kbd>' + R.esc(copia) + '</kbd>. ' : ''}Se alguma coisa não ficou bem, pode desfazer agora.</p>`, botoes: [{ l: 'Desfazer a Importação', cls: 'perigo', v: 'desfazer' }, { l: 'Fechar', cls: 'prim', v: null }] });
  if (r2 === 'desfazer') await R.desfazerImportacao();
};

R.desfazerImportacao = async function () {
  const u = R.ultimaImportacao; if (!u) return R.aviso('Não há importação para desfazer.', 'erro');
  try {
    if (u.tsu) { const cfg = JSON.parse(JSON.stringify(R.cfg)); cfg.tabelaSalarial = u.tsu; if (cfg.integracao) { delete cfg.integracao.temToken; delete cfg.integracao.embutida; } await R.gravarConfig(cfg); }
    else {
      for (let i = 0; i < u.antes.length; i += 250) await R.gravar(u.col, u.antes.slice(i, i + 250).map(d => { const c = Object.assign({}, d); delete c.actualizadoEm; return c; }), true);
      for (const id of u.novos) await R.eliminar(u.col, id);
    }
    R.ultimaImportacao = null; R.aviso('Importação desfeita.', 'ok'); R.encaminhar();
  } catch (e) { R.erro(e); }
};

/* 2.5 – Base completa: todos os modelos num .zip (um Excel por tipo), para preencher fora e voltar a importar */
R.senhaProvisoria = () => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'; const b = new Uint8Array(10); crypto.getRandomValues(b); return Array.from(b, x => a[x % a.length]).join(''); };
R.exportarBaseCompleta = async function () {
  const ms = Object.entries(R.MODELOS_DADOS).filter(([, M]) => R.pode(M.perm === 'admin' ? 'editar' : M.perm));
  const z = new JSZip(); const baixar = R.baixar; let n = 0;
  R.aviso('A preparar a base completa…');
  try {
    R.baixar = (nome, blob) => { z.file(nome, blob); n++; };
    for (const [k] of ms) { try { await R.exportarModelo(k, true); } catch (e) { console.error(k, e); } }
  } finally { R.baixar = baixar; }
  z.file('LEIA-ME.txt', 'Base completa do SGRH-Marávia exportada em ' + R.fdh(new Date().toISOString().slice(0, 19)) + '.\r\nCada ficheiro Excel corresponde a um tipo de dados. Corrija ou complete os dados (os zeros e as células vazias) e importe o mesmo .zip em «Importar e Exportar».\r\nAs células vazias não apagam valores; o crachá pode ficar em branco nos funcionários novos.\r\n');
  const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  R.baixar('Base completa SGRH-Maravia ' + R.hoje() + '.zip', blob, 'application/zip');
  R.aviso(n + ' ficheiro(s) Excel na base completa.', 'ok');
};
R.importarBaseCompleta = async function (ficheiro) {
  const z = await JSZip.loadAsync(await ficheiro.arrayBuffer());
  const ordem = ['unidades', 'funcionarios']; // primeiro as escolas, depois os funcionários, depois o resto
  const ks = Object.keys(R.MODELOS_DADOS).sort((a, b) => (ordem.indexOf(a) < 0 ? 9 : ordem.indexOf(a)) - (ordem.indexOf(b) < 0 ? 9 : ordem.indexOf(b)));
  const nomes = Object.keys(z.files).filter(n => /\.xlsx$/i.test(n));
  let feitos = 0;
  for (const k of ks) {
    const M = R.MODELOS_DADOS[k]; if (!R.pode(M.perm)) continue;
    const alvo = R.semAcento(('Modelo ' + M.t).toLowerCase()).replace(/[^a-z0-9 ]/g, '');
    const nm = nomes.find(n => R.semAcento(n.toLowerCase()).replace(/[^a-z0-9 ]/g, '').startsWith(alvo));
    if (!nm) continue;
    const blob = await z.file(nm).async('blob');
    const f = new File([blob], nm.split('/').pop(), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await R.importarModelo(k, f); feitos++;
  }
  if (!feitos) R.aviso('O .zip não tem modelos do SGRH reconhecidos.', 'erro');
};
/* Cartão na página «Importar e Exportar» */
R.cartaoModelosDados = function () {
  const ms = Object.entries(R.MODELOS_DADOS).filter(([, M]) => R.pode(M.perm === 'admin' ? 'editar' : M.perm));
  return `<div class="cartao"><h3>${R.ic('file-spreadsheet', 'p')} Modelos de dados (Excel .xlsx) – exportar e importar com o mesmo ficheiro</h3>
    <p class="mudo" style="margin-top:0">Para cada tipo de dados o programa gera um modelo próprio. Exporte (com os dados actuais ou vazio), preencha ou corrija no Excel e importe o mesmo ficheiro. Listas de escolha, datas e números são validados no Excel e na importação.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px"><button class="btn prim" id="md-base">${R.ic('database', 'p')} Exportar a Base Completa (.zip)</button><label class="btn">${R.ic('upload', 'p')} Importar a base completa (.zip)<input type="file" id="md-base-imp" accept=".zip" hidden></label><span class="mudo" style="align-self:center">Um ficheiro Excel por tipo de dados; preencha os zeros e as células vazias e volte a importar o mesmo .zip.</span></div>
    <div class="tabela-env"><table class="tab"><thead><tr><th>Tipo de dados</th><th class="num">Registos</th><th></th></tr></thead><tbody>
    ${ms.map(([k, M]) => `<tr><td>${R.ic(M.ic, 'p')} <b>${R.esc(M.t)}</b></td><td class="num">${M.col ? (R.dados[M.col] || []).length : M.especial ? '21 níveis' : ''}</td><td style="white-space:nowrap;text-align:right"><button class="btn peq" data-mexp="${k}">${R.ic('download', 'p')} Exportar Dados</button> <button class="btn peq" data-mvaz="${k}">Modelo Vazio</button> ${R.pode(M.perm) ? `<label class="btn peq prim" style="cursor:pointer">${R.ic('upload', 'p')} Importar<input type="file" data-mimp="${k}" accept=".xlsx,.xlsm,.xls,.ods,.csv" hidden></label>` : ''}</td></tr>`).join('')}
    </tbody></table></div></div>`;
};
R.ligarModelosDados = function (el) {
  el.querySelectorAll('[data-mexp]').forEach(b => b.onclick = () => R.exportarModelo(b.dataset.mexp, true).catch(R.erro));
  const bb = el.querySelector('#md-base'); if (bb) bb.onclick = () => R.exportarBaseCompleta().catch(R.erro);
  const bi = el.querySelector('#md-base-imp'); if (bi) bi.onchange = async () => { const f = bi.files[0]; bi.value = ''; if (f) await R.importarBaseCompleta(f).catch(R.erro); };
  el.querySelectorAll('[data-mvaz]').forEach(b => b.onclick = () => R.exportarModelo(b.dataset.mvaz, false).catch(R.erro));
  el.querySelectorAll('[data-mimp]').forEach(i => i.onchange = async () => { const f = i.files[0]; i.value = ''; if (f) await R.importarModelo(i.dataset.mimp, f).catch(R.erro); });
};
})();

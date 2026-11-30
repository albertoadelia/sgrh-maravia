/* SGRH-Marávia 2.4 – exportação para Excel com estilo moderno (ExcelJS) e gráficos nativos do Excel:
   emblema, cabeçalho institucional, cores do tema, linhas alternadas, filtros,
   painéis fixos, rodapé paginado, gráficos e propriedades do documento. */
'use strict';

R.argb = function (cor, alfaBranco) {
  let c = (cor || '#0d4a36').trim();
  if (c.startsWith('rgb')) { const m = c.match(/\d+/g).map(Number); c = '#' + m.slice(0, 3).map(x => x.toString(16).padStart(2, '0')).join(''); }
  if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  let r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
  if (alfaBranco) { r = Math.round(r + (255 - r) * alfaBranco); g = Math.round(g + (255 - g) * alfaBranco); b = Math.round(b + (255 - b) * alfaBranco); }
  return 'FF' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
};
R.coresExport = () => ({ escuro: R.argb(R.cssVar('--hero1')), medio: R.argb(R.cssVar('--hero2')), acento: R.argb(R.cssVar('--hero3')), claro: R.argb(R.cssVar('--hero2'), 0.9), muitoClaro: R.argb(R.cssVar('--hero2'), 0.95) });

R.novoLivro = function (nome, op = {}) {
  const wb = new ExcelJS.Workbook();
  const autor = R.autorDocs();
  wb.creator = autor; wb.lastModifiedBy = autor; wb.created = new Date(); wb.modified = new Date();
  wb.title = op.titulo || nome; wb.subject = op.assunto || 'Recursos Humanos – SDEJT de Marávia';
  wb.keywords = 'RH; SDEJT; Marávia; ' + (op.palavras || nome); wb.category = op.categoria || 'Relatório de Recursos Humanos';
  wb.description = op.descricao || ('Gerado pelo SGRH-Marávia ' + R.versao + ' em ' + R.fdh(new Date().toISOString().slice(0, 19)));
  wb.company = 'SDEJT de Marávia'; wb.manager = (R.cfg.instituicao || {}).director || '';
  return wb;
};

/* 2.5 – cabeçalho institucional: emblema isolado no topo e centrado sobre a tabela, uma linha por
   entidade (República, Província, Governo do Distrito, Serviço Distrital, Repartição), e as linhas
   unidas apenas por cima das colunas da tabela. O emblema é posto no fim (R.fecharLivro), quando as
   larguras das colunas já são conhecidas. */
R.cabecalhoFolha = async function (wb, ws, titulo, ncols, imgId) {
  const i = R.cfg.instituicao || {}; const cr = R.coresExport();
  const ultima = Math.max(1, ncols);
  const temEmb = imgId != null;
  const linhas = [
    [i.republica || 'REPÚBLICA DE MOÇAMBIQUE', 11, true, 'FF111111'],
    [i.provincia || 'PROVÍNCIA DE TETE', 10, false, 'FF222222'],
    [i.governo || 'GOVERNO DO DISTRITO DE MARÁVIA', 10, false, 'FF222222'],
    [i.servico || 'SERVIÇO DISTRITAL DE EDUCAÇÃO, JUVENTUDE E TECNOLOGIA', 10, true, 'FF222222'],
    [i.reparticao || 'REPARTIÇÃO DE RECURSOS HUMANOS', 9.5, false, 'FF444444'],
    [titulo, 14, true, cr.escuro]];
  let r0 = 1;
  if (temEmb) { ws.getRow(1).height = 46; if (ultima > 1) ws.mergeCells(1, 1, 1, ultima); r0 = 2; }
  linhas.forEach(([t, tam, neg, cor], k) => {
    const n = r0 + k; const r = ws.getRow(n); r.height = k === 5 ? 24 : 15;
    if (ultima > 1) ws.mergeCells(n, 1, n, ultima);
    const c = ws.getCell(n, 1); c.value = t; c.font = { name: 'Segoe UI', size: tam, bold: neg, color: { argb: cor } };
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: k === 5 };
    if (k === 6) ws.getRow(n).height = 14;
  });
  const fx = r0 + linhas.length; const faixa = ws.getRow(fx); faixa.height = 4;
  for (let c = 1; c <= ultima; c++) faixa.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c % 2 ? cr.escuro : cr.acento } };
  if (temEmb) (wb._sgrhEmblemas = wb._sgrhEmblemas || []).push({ ws, imgId, ncols: ultima });
  return fx + 2; // linha do cabeçalho da tabela
};
/* coloca os emblemas centrados (largura das colunas em caracteres → píxeis ≈ 7·w + 5) */
R.fecharLivro = function (wb) {
  for (const e of (wb._sgrhEmblemas || [])) {
    const larg = []; for (let c = 1; c <= e.ncols; c++) larg.push(Math.round((e.ws.getColumn(c).width || 9) * 7 + 5));
    const total = larg.reduce((a, b) => a + b, 0), W = 50, H = 54;
    let x = Math.max(0, total / 2 - W / 2), col = 0;
    while (col < larg.length - 1 && x >= larg[col]) { x -= larg[col]; col++; }
    e.ws.addImage(e.imgId, { tl: { nativeCol: col, nativeColOff: Math.round(x * 9525), nativeRow: 0, nativeRowOff: 38100 }, ext: { width: W, height: H }, editAs: 'oneCell' });
  }
  wb._sgrhEmblemas = [];
};

R.escreverTabela = function (ws, linhas, linhaIni, op = {}) {
  const cr = R.coresExport();
  const ncols = Math.max(...linhas.map(l => l.length));
  const borda = { style: 'thin', color: { argb: 'FFD9E0DC' } };
  linhas.forEach((l, k) => {
    const r = ws.getRow(linhaIni + k);
    l.forEach((v, j) => {
      const c = r.getCell(j + 1);
      if (typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v) && k > 0) { const [d, m, a] = v.split('/'); c.value = new Date(Date.UTC(+a, +m - 1, +d)); c.numFmt = 'dd/mm/yyyy'; }
      else if (typeof v === 'string' && k > 0 && /^-?\d+([.,]\d+)?$/.test(v.trim()) && v.trim().length < 12 && !/^0\d/.test(v.trim())) c.value = Number(v.replace(',', '.'));
      else c.value = v == null ? '' : v;
      c.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1F2933' } };
      c.border = { top: borda, bottom: borda, left: borda, right: borda };
      c.alignment = { vertical: 'middle', wrapText: typeof c.value === 'string' && c.value.length > 45 };
      if (typeof c.value === 'number') { c.alignment.horizontal = 'right'; if (!Number.isInteger(c.value)) c.numFmt = '#,##0.00'; else if (Math.abs(c.value) >= 10000 && !op.semMilhares) c.numFmt = '#,##0'; }
      if (k === 0) {
        c.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cr.escuro } };
        c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      } else if (k % 2 === 0) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cr.muitoClaro } };
    });
    if (k === 0) r.height = 30;
    const primeira = String(l[0] || '');
    if (k > 0 && /^total/i.test(primeira)) r.eachCell(c => { c.font = Object.assign({}, c.font, { bold: true }); c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cr.claro } }; c.border = Object.assign({}, c.border, { top: { style: 'medium', color: { argb: cr.escuro } } }); });
  });
  for (let j = 1; j <= ncols; j++) {
    const largura = op.larguras ? op.larguras[j - 1] : Math.min(48, Math.max(9, ...linhas.slice(0, 300).map(l => { const v = l[j - 1]; return String(v == null ? '' : v).length + 2; })));
    ws.getColumn(j).width = Math.max(ws.getColumn(j).width || 0, largura || 10);
  }
  if (linhas.length > 1) ws.autoFilter = { from: { row: linhaIni, column: 1 }, to: { row: linhaIni + linhas.length - 1, column: ncols } };
  ws.views = [{ state: 'frozen', ySplit: linhaIni, xSplit: op.fixarColuna ? 1 : 0, showGridLines: false }];
  return ncols;
};

/* folhas: [{nome, linhas:[[cabeçalho...], [valores...]], larguras?, titulo?}]  op: {titulo, graficos:[{titulo, canvas}]} */
R.exportarExcel = async function (nome, folhas, op = {}) {
  const graficos = op.graficos || R._grafRel || []; R._grafRel = null;
  const tc = v => typeof v === 'string' && v.length < 70 ? R.tituloPag(v) : v;
  op = Object.assign({}, op, { titulo: op.titulo ? tc(op.titulo) : op.titulo });
  folhas = (folhas || []).map(f => Object.assign({}, f, { nome: f.nome ? tc(f.nome) : f.nome, titulo: f.titulo ? tc(f.titulo) : f.titulo, linhas: f.linhas && f.linhas.length ? [f.linhas[0].map(tc)].concat(f.linhas.slice(1)) : f.linhas }));
  try {
    if (!window.ExcelJS) throw new Error('Biblioteca Excel indisponível');
    const wb = R.novoLivro(nome, op);
    let imgId = null;
    try { imgId = wb.addImage({ base64: await R.imagemBase64('/emblema.png'), extension: 'png' }); } catch (e) { }
    const cr = R.coresExport();
    const usados = new Set();
    for (const f of folhas) {
      let nm = String(f.nome || 'Folha').slice(0, 31).replace(/[\\/?*[\]:]/g, '-'); let k = 2; while (usados.has(nm)) nm = nm.slice(0, 28) + ' ' + k++; usados.add(nm);
      const ncols = Math.max(1, ...(f.linhas || [[]]).map(l => l.length));
      const ws = wb.addWorksheet(nm, { properties: { tabColor: { argb: cr.escuro } }, pageSetup: { paperSize: 9, orientation: ncols > 7 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 } } });
      const li = await R.cabecalhoFolha(wb, ws, f.titulo || op.titulo || nome, ncols, imgId);
      const tabL = f.linhas && f.linhas.length ? f.linhas : [['Sem dados']];
      R.escreverTabela(ws, tabL, li, f);
      ws.pageSetup.printTitlesRow = li + ':' + li;
      // 2.7 – «Situação a … Fonte» no fim da tabela, à esquerda; impressão ajustada à largura da página
      const nf = ws.getCell(li + tabL.length + 1, 1); nf.value = 'Situação a ' + R.extenso(R.hoje()) + ' · Fonte: base de dados do SGRH-Marávia';
      nf.font = { name: 'Segoe UI', italic: true, size: 8.5, color: { argb: 'FF666666' } }; nf.alignment = { horizontal: 'left', wrapText: false };
      ws.pageSetup.orientation = ncols > 6 ? 'landscape' : 'portrait'; ws.pageSetup.horizontalCentered = true;
      ws.pageSetup.printArea = `A1:${R._letraCol ? R._letraCol(ncols - 1) : 'Z'}${li + tabL.length + 1}`;
      // 2.6 – depois do tamanho «&8» tem de vir um espaço: «&8» seguido da data (29/…) dava letra de tamanho 829
      ws.headerFooter.oddFooter = `&L&8 SGRH-Marávia · ${String(R.autorDocs()).replace(/&/g, '&&')}&C&8 Página &P de &N&R&8 ${R.fd(R.hoje())}`;
    }
    // 2.4 – gráficos nativos do Excel: os dados ficam na folha «Gráficos» e o gráfico aponta para essas células
    // (mudando os números, o gráfico muda). Gráficos que o Excel não tem (ex.: radar) ficam como imagem.
    const nativos = [];
    for (const g of graficos) {
      if (!g.canvas) continue;
      const nomeF = 'Gráficos';
      const ws = wb.getWorksheet(nomeF) || wb.addWorksheet(nomeF, { properties: { tabColor: { argb: cr.acento } }, pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 } } });
      if (!ws._sgrhLinha) { ws._sgrhLinha = await R.cabecalhoFolha(wb, ws, 'Gráficos – ' + (op.titulo || nome), 10, imgId); ws.views = [{ showGridLines: false }]; }
      const ficha = R.fichaGrafico ? R.fichaGrafico(g.canvas) : null;
      const titulo = g.titulo || (ficha && ficha.titulo) || '';
      ws.getCell(ws._sgrhLinha, 1).value = titulo; ws.getCell(ws._sgrhLinha, 1).font = { name: 'Segoe UI', bold: true, size: 12, color: { argb: cr.escuro } };
      const d = R.dadosGrafico ? R.dadosGrafico(g.canvas, titulo) : null;
      if (d && R.inserirGraficosXlsx) {
        const l0 = ws._sgrhLinha + 1; // linha do cabeçalho da tabela de dados
        const linhas = [['Categoria'].concat(d.series.map(x => x.nome))].concat(d.cats.map((c, i) => [c].concat(d.series.map(x => x.vals[i] == null ? '' : x.vals[i]))));
        R.escreverTabela(ws, linhas, l0, { larguras: [Math.min(40, Math.max(14, ...d.cats.map(c => String(c).length + 2)))].concat(d.series.map(() => 13)) });
        ws.autoFilter = undefined; ws.views = [{ showGridLines: false }];
        const L = R._letraCol, q = "'" + nomeF.replace(/'/g, "''") + "'!", n = d.cats.length;
        const refs = { cats: `${q}$A$${l0 + 1}:$A$${l0 + n}`, nomes: d.series.map((_, j) => `${q}$${L(j + 1)}$${l0}`), series: d.series.map((_, j) => `${q}$${L(j + 1)}$${l0 + 1}:$${L(j + 1)}$${l0 + n}`) };
        const col0 = d.series.length + 2, alto = Math.max(18, Math.min(30, n + 6));
        nativos.push(Object.assign({}, d, { folha: nomeF, refs, de: [col0, l0 - 1], ate: [col0 + 9, l0 - 1 + alto] }));
        const fim = Math.max(l0 + n, l0 - 1 + alto);
        if (ficha) { const c = ws.getCell(fim + 1, 1); c.value = R.textoFicha(ficha); c.font = { name: 'Segoe UI', italic: true, size: 8.5, color: { argb: 'FF5B6B72' } }; }
        ws._sgrhLinha = fim + 4;
      } else {
        const id = wb.addImage({ base64: R.canvasPng(g.canvas), extension: 'png' });
        ws.addImage(id, { tl: { col: 0, row: ws._sgrhLinha }, ext: { width: 760, height: 380 } });
        if (ficha) { const c = ws.getCell(ws._sgrhLinha + 21, 1); c.value = R.textoFicha(ficha); c.font = { name: 'Segoe UI', italic: true, size: 8.5, color: { argb: 'FF5B6B72' } }; }
        ws._sgrhLinha += 24;
      }
    }
    // 2.7 – folha «Índice» com ligações quando o livro tem 3 ou mais folhas
    if (wb.worksheets.length >= 3) {
      const ix = wb.addWorksheet('Índice', { properties: { tabColor: { argb: cr.acento } } });
      ix.getColumn(1).width = 6; ix.getColumn(2).width = 60;
      const t = ix.getCell(1, 2); t.value = 'Índice – ' + (op.titulo || nome); t.font = { name: 'Segoe UI', bold: true, size: 13, color: { argb: cr.escuro } };
      wb.worksheets.filter(w => w !== ix).forEach((w, k) => { ix.getCell(k + 3, 1).value = k + 1; const c = ix.getCell(k + 3, 2); c.value = { text: w.name, hyperlink: `#'${w.name.replace(/'/g, "''")}'!A1` }; c.font = { name: 'Segoe UI', color: { argb: 'FF0563C1' }, underline: true }; });
      ix.orderNo = -1; ix.views = [{ showGridLines: false }];
    }
    R.fecharLivro(wb);
    let buf = await wb.xlsx.writeBuffer();
    if (nativos.length) { try { buf = await R.inserirGraficosXlsx(buf, nativos); } catch (e) { console.error(e); R.aviso('Os gráficos não puderam ser acrescentados ao Excel: ' + e.message, 'erro'); } }
    R.baixar((nome.endsWith('.xlsx') ? nome : nome + '.xlsx').replace(/[\\/:*?"<>|]/g, '-'), new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  } catch (e) { R.erro(e); }
};
/* imagem do gráfico com fundo branco (os gráficos têm fundo transparente) */
R.canvasPng = function (canvas) {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0);
  return c.toDataURL('image/png');
};

/* Modelo de importação: listas pendentes, notas explicativas e folha de instruções. */
R.modeloImportacao = async function () {
  const wb = R.novoLivro('Modelo de importação de funcionários', { categoria: 'Modelo de recolha de dados', palavras: 'modelo; importação; funcionários' });
  let imgId = null; try { imgId = wb.addImage({ base64: await R.imagemBase64('/emblema.png'), extension: 'png' }); } catch (e) { }
  const cr = R.coresExport();
  const campos = R.camposFuncionario().filter(c => c.k && !['unidadeId', 'observacoes'].includes(c.k));
  const listas = { sexo: ['M', 'F'], carreira: R.CARREIRAS.map(c => c.n), tipoProvimento: R.PROVIMENTOS, situacao: R.SITUACOES, nivelAcademico: R.NIVEIS_ACAD, escalaoTSU: R.ESCALOES, relacaoQuadro: R.RELACAO_QUADRO, estadoCivil: R.ESTADOS_CIVIS, provinciaNat: R.PROVINCIAS, classe: R.CLASSES_ANTIGAS, turno: ['1º turno', '2º turno', '3º turno / nocturno', 'Dois turnos'], categoriaSAD: ['direccao', 'tecnico', 'apoio'] };
  const cab = campos.map(c => c.l).concat(['Local de trabalho']);
  const ws = wb.addWorksheet('Funcionários', { properties: { tabColor: { argb: cr.escuro } }, pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const li = await R.cabecalhoFolha(wb, ws, 'Modelo de recolha de dados de funcionários', cab.length, imgId);
  R.escreverTabela(ws, [cab], li, { larguras: cab.map(c => Math.min(34, Math.max(14, c.length + 2))) });
  const wl = wb.addWorksheet('Listas', { state: 'hidden' });
  const ks = Object.keys(listas);
  ks.forEach((k, j) => listas[k].forEach((v, i) => { wl.getCell(i + 1, j + 1).value = v; }));
  campos.forEach((c, j) => {
    const cel = ws.getCell(li, j + 1);
    cel.note = { texts: [{ text: (c.ajuda || c.l).replace(/<[^>]+>/g, '') + (c.t === 'date' ? ' – formato dd/mm/aaaa' : '') + (c.req ? ' (obrigatório)' : '') }] };
    const kj = ks.indexOf(c.k);
    for (let r = li + 1; r <= li + 1500; r++) {
      const x = ws.getCell(r, j + 1);
      if (kj >= 0) { const col = String.fromCharCode(65 + kj); x.dataValidation = { type: 'list', allowBlank: true, formulae: [`Listas!$${col}$1:$${col}$${listas[c.k].length}`], showErrorMessage: true, errorTitle: 'Valor inválido', error: 'Escolha um valor da lista.' }; }
      else if (c.t === 'date') { x.dataValidation = { type: 'date', operator: 'between', allowBlank: true, formulae: [new Date(1930, 0, 1), new Date(2100, 0, 1)], showErrorMessage: true, error: 'Introduza uma data válida (dd/mm/aaaa).' }; x.numFmt = 'dd/mm/yyyy'; }
      else if (c.k === 'nivelTSU') x.dataValidation = { type: 'whole', operator: 'between', allowBlank: true, formulae: [1, 21], showErrorMessage: true, error: 'Nível salarial entre 1 e 21.' };
      if (r % 2 === 0) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cr.muitoClaro } };
    }
  });
  const wi = wb.addWorksheet('Instruções', { properties: { tabColor: { argb: cr.acento } } });
  const li2 = await R.cabecalhoFolha(wb, wi, 'Instruções de preenchimento', 4, imgId);
  R.escreverTabela(wi, [['N.º', 'Instrução']].concat([
    'Preencha uma linha por funcionário, sem linhas em branco entre registos.', 'Use as listas pendentes (setas) sempre que existirem; não escreva valores diferentes.',
    'Datas no formato dd/mm/aaaa. O NUIT tem 9 algarismos.', 'O nome deve ser escrito por extenso, sem abreviaturas.',
    'Na coluna «Local de trabalho» escreva o nome da escola ou sector tal como é conhecido no SDEJT.', 'Passe o rato sobre o cabeçalho de cada coluna para ver a explicação.',
    'Entregue o ficheiro à Repartição de Recursos Humanos, que o importa em «Importar / Exportar».'].map((t, i) => [i + 1, t])), li2, { larguras: [6, 110] });
  R.fecharLivro(wb);
  const buf = await wb.xlsx.writeBuffer();
  R.baixar('Modelo de importação SGRH-Marávia.xlsx', new Blob([buf]));
};

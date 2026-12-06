/* SGRH-Marávia 2.4 – Gráficos nativos do Word e do Excel e ficha técnica dos gráficos. Autor: Alberto Adélia Manhice
   Adaptado de docxgraficos.js e xlsxgraficos.js do EduData Concept (mesmo autor).
   - Word: cada gráfico é um gráfico verdadeiro do Office com a sua folha de dados embutida («Editar dados»).
   - Excel: o gráfico aponta para as células da folha «Gráficos»: mudando os números, o gráfico muda.
   - Ficha técnica: fonte, data, fórmula e n.º de registos de cada gráfico (botão ⓘ, Word, PDF e Excel). */
'use strict';
(function () {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const letra = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const PALETA = ['0D4A36', 'C98E00', '2E6F8E', 'C0392B', '6B4FA0', '1B8A3A', 'D2691E', '5B6B72'];
  const hex = (c, i) => {
    let v = Array.isArray(c) ? c[0] : c;
    if (typeof v !== 'string') return PALETA[i % PALETA.length];
    v = v.trim();
    let m = v.match(/^#([0-9a-f]{6})/i); if (m) return m[1].toUpperCase();
    m = v.match(/^#([0-9a-f]{3})$/i); if (m) return m[1].split('').map(x => x + x).join('').toUpperCase();
    m = v.match(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/); if (m) return [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
    return PALETA[i % PALETA.length];
  };

  /* ---------------- dados de um gráfico Chart.js ---------------- */
  // devolve { tipo: 'barras'|'barrasH'|'linha'|'circular', titulo, cats, series:[{nome, vals, cor, cores}], empilhado, fmt, ficha } ou null
  R.dadosGrafico = function (cvOuGrafico, titulo) {
    const ch = cvOuGrafico && cvOuGrafico.config ? cvOuGrafico : (window.Chart && Chart.getChart ? Chart.getChart(cvOuGrafico) : null);
    if (!ch) return null;
    const cfg = ch.config, tipoCh = cfg.type || (cfg._config && cfg._config.type);
    const d = ch.data || {}; const op = ch.options || {};
    const cats = (d.labels || []).map(x => Array.isArray(x) ? x.join(' ') : String(x == null ? '' : x));
    if (!cats.length || !(d.datasets || []).length) return null;
    let tipo;
    if (tipoCh === 'bar') tipo = op.indexAxis === 'y' ? 'barrasH' : 'barras';
    else if (tipoCh === 'line') tipo = 'linha';
    else if (tipoCh === 'doughnut' || tipoCh === 'pie') tipo = 'circular';
    else return null; // radar e outros: ficam como imagem
    const series = d.datasets.filter(s => !s.hidden).map((s, j) => ({
      nome: s.label || (tipo === 'circular' ? (titulo || 'Valores') : 'Série ' + (j + 1)),
      vals: (s.data || []).map(v => v == null || typeof v === 'object' ? (v && v.y != null ? +v.y : null) : (Number.isFinite(+v) ? Math.abs(+v) === 0 && Object.is(+v, -0) ? 0 : +v : null)),
      cor: hex(s.borderColor && tipo === 'linha' ? s.borderColor : s.backgroundColor, j),
      cores: Array.isArray(s.backgroundColor) ? s.backgroundColor.map((c, i) => hex(c, i)) : null
    }));
    // a pirâmide etária usa valores negativos para os homens: no Office mostram-se em positivo
    if (tipo === 'barrasH' && series.length === 2 && series[0].vals.every(v => v == null || v <= 0)) series[0].vals = series[0].vals.map(v => v == null ? v : -v);
    const sc = op.scales || {};
    const empilhado = !!((sc.x && sc.x.stacked) || (sc.y && sc.y.stacked));
    return { tipo, titulo: titulo || '', cats, series, empilhado, fmt: '#,##0', ficha: ch.$ficha || (cvOuGrafico.$ficha) || null };
  };

  /* ---------------- ficha técnica ---------------- */
  R.fichaGrafico = function (cv) {
    const ch = window.Chart && Chart.getChart ? Chart.getChart(cv) : null;
    const f = Object.assign({}, (ch && ch.$ficha) || {});
    const cartao = cv.closest && cv.closest('.cartao');
    const tit = f.titulo || (cartao && cartao.querySelector('h3') ? cartao.querySelector('h3').textContent.trim() : '') || 'Gráfico';
    let n = 0; if (ch) (ch.data.datasets || []).forEach(s => (s.data || []).forEach(v => { if (Number.isFinite(+v)) n += Math.abs(+v); }));
    return {
      titulo: tit,
      fonte: f.fonte || 'Base de dados do SGRH-Marávia (' + ((R.cfg.instituicao || {}).servico || 'SDEJT de Marávia') + ')',
      data: f.data || R.hoje(),
      formula: f.formula || 'Contagem dos registos activos por categoria, com os filtros da página.',
      universo: f.universo || '',
      nota: f.nota || '',
      total: f.total != null ? f.total : (ch && ch.config.type !== 'line' ? Math.round(n) : null)
    };
  };
  R.textoFicha = f => `Fonte: ${f.fonte}. Situação a ${R.fd(f.data)}.${f.formula ? ' Cálculo: ' + f.formula : ''}${f.universo ? ' Universo: ' + f.universo + '.' : ''}${f.nota ? ' ' + f.nota : ''}`;
  R.mostrarFicha = function (cv) {
    const f = R.fichaGrafico(cv);
    return R.modal({
      titulo: 'Ficha técnica do gráfico', largura: 'largo', fecharFora: true,
      corpo: `<table class="tab"><tbody><tr><th style="width:150px">Gráfico</th><td>${R.esc(f.titulo)}</td></tr><tr><th>Fonte</th><td>${R.esc(f.fonte)}</td></tr><tr><th>Situação a</th><td>${R.fd(f.data)}</td></tr>
        <tr><th>Cálculo</th><td>${R.esc(f.formula)}</td></tr>${f.universo ? `<tr><th>Universo</th><td>${R.esc(f.universo)}</td></tr>` : ''}${f.total != null ? `<tr><th>Total representado</th><td>${R.num(f.total)}</td></tr>` : ''}${f.nota ? `<tr><th>Nota</th><td>${R.esc(f.nota)}</td></tr>` : ''}</tbody></table>
        <p class="mudo">A ficha técnica acompanha o gráfico no Word, no PDF e no Excel.</p>`,
      botoes: [{ l: 'Fechar', v: null }]
    });
  };
  // botão ⓘ em cada gráfico desenhado
  R.botaoFicha = function (cv) {
    const p = cv && cv.parentElement; if (!p || p.querySelector(':scope > .btn-ficha')) return;
    if (getComputedStyle(p).position === 'static') p.style.position = 'relative';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-ficha'; b.title = 'Ficha técnica do gráfico (fonte, data e cálculo)';
    b.innerHTML = R.ic('info'); b.onclick = e => { e.stopPropagation(); R.mostrarFicha(cv); };
    p.appendChild(b);
  };

  /* ---------------- XML do gráfico (DrawingML) ---------------- */
  function chartXml(g, refs) {
    const n = g.cats.length; const fmt = g.fmt || '#,##0';
    const strCache = vals => `<c:strCache><c:ptCount val="${vals.length}"/>${vals.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join('')}</c:strCache>`;
    const numCache = vals => `<c:numCache><c:formatCode>${esc(fmt)}</c:formatCode><c:ptCount val="${vals.length}"/>${vals.map((v, i) => (v == null || !Number.isFinite(+v) ? '' : `<c:pt idx="${i}"><c:v>${+v}</c:v></c:pt>`)).join('')}</c:numCache>`;
    const cat = `<c:cat><c:strRef><c:f>${esc(refs.cats)}</c:f>${strCache(g.cats)}</c:strRef></c:cat>`;
    const txt = (sz, cor = '4A5A52', b = 0) => `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="${b}"><a:solidFill><a:srgbClr val="${cor}"/></a:solidFill><a:latin typeface="Arial"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-PT"/></a:p></c:txPr>`;
    const mostrar = g.tipo === 'linha' ? g.series.length <= 3 && n <= 14 : g.series.length * n <= 48;
    const flags = (v, p) => `<c:showLegendKey val="0"/><c:showVal val="${v}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${p ? 1 : 0}"/><c:showBubbleSize val="0"/>`;
    const semFundo = '<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>';
    const ser = g.series.map((s, j) => {
      const tx = `<c:tx><c:strRef><c:f>${esc(refs.nomes[j])}</c:f>${strCache([s.nome])}</c:strRef></c:tx>`;
      const val = `<c:val><c:numRef><c:f>${esc(refs.series[j])}</c:f>${numCache(s.vals)}</c:numRef></c:val>`;
      const c = s.cor || PALETA[j % PALETA.length];
      if (g.tipo === 'linha') {
        const dl = mostrar ? `<c:dLbls><c:numFmt formatCode="${esc(fmt)}" sourceLinked="0"/>${semFundo}${txt(800, c, 1)}<c:dLblPos val="${j % 2 && g.series.length > 1 ? 'b' : 't'}"/>${flags(1)}</c:dLbls>`
          : (() => { const u = s.vals.map((v, i) => (v == null ? -1 : i)).filter(i => i >= 0).pop(); return u == null ? '' : `<c:dLbls><c:dLbl><c:idx val="${u}"/><c:numFmt formatCode="${esc(fmt)}" sourceLinked="0"/>${semFundo}${txt(750, c, 1)}<c:dLblPos val="r"/>${flags(1)}</c:dLbl>${flags(0)}</c:dLbls>`; })();
        return `<c:ser><c:idx val="${j}"/><c:order val="${j}"/>${tx}<c:spPr><a:ln w="28575" cap="rnd"><a:solidFill><a:srgbClr val="${c}"/></a:solidFill><a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr><a:solidFill><a:srgbClr val="${c}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr></c:marker>${dl}${cat}${val}<c:smooth val="0"/></c:ser>`;
      }
      if (g.tipo === 'circular') {
        const cores = s.cores || g.cats.map((_, i) => PALETA[i % PALETA.length]);
        return `<c:ser><c:idx val="${j}"/><c:order val="${j}"/>${tx}${g.cats.map((_, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${cores[i % cores.length]}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`).join('')}<c:dLbls><c:numFmt formatCode="0.0%" sourceLinked="0"/>${semFundo}${txt(800)}<c:dLblPos val="bestFit"/>${flags(0, 1)}<c:showLeaderLines val="1"/></c:dLbls>${cat}${val}</c:ser>`;
      }
      const pontos = s.cores && g.series.length === 1 ? s.cores.map((cc, i) => `<c:dPt><c:idx val="${i}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${cc}"/></a:solidFill></c:spPr></c:dPt>`).join('') : '';
      const dl = `<c:dLbls><c:numFmt formatCode="${esc(fmt)}" sourceLinked="0"/>${semFundo}${txt(g.series.length * n > 16 ? 700 : 800, '3F4F47', 1)}<c:dLblPos val="${g.empilhado ? 'ctr' : 'outEnd'}"/>${flags(mostrar ? 1 : 0)}</c:dLbls>`;
      return `<c:ser><c:idx val="${j}"/><c:order val="${j}"/>${tx}<c:spPr><a:solidFill><a:srgbClr val="${c}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${pontos}${dl}${cat}${val}</c:ser>`;
    }).join('');
    const horiz = g.tipo === 'barrasH';
    const grelha = '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E3E9E5"/></a:solidFill><a:prstDash val="dash"/></a:ln></c:spPr></c:majorGridlines>';
    const eixos = `<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="${horiz ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz ? 'l' : 'b'}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="BFC8C3"/></a:solidFill></a:ln></c:spPr>${txt(900)}<c:crossAx val="222"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`
      + `<c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz ? 'b' : 'l'}"/>${grelha}<c:numFmt formatCode="${esc(fmt)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txt(900)}<c:crossAx val="111"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
    const corpo = g.tipo === 'linha' ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}<c:marker val="1"/><c:axId val="111"/><c:axId val="222"/></c:lineChart>${eixos}`
      : g.tipo === 'circular' ? `<c:doughnutChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>`
        : `<c:barChart><c:barDir val="${horiz ? 'bar' : 'col'}"/><c:grouping val="${g.empilhado ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${ser}<c:gapWidth val="55"/><c:overlap val="${g.empilhado ? 100 : -8}"/><c:axId val="111"/><c:axId val="222"/></c:barChart>${eixos}`;
    const titulo = g.titulo ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1100" b="1"><a:solidFill><a:srgbClr val="0D4A36"/></a:solidFill><a:latin typeface="Arial"/></a:defRPr></a:pPr><a:r><a:rPr lang="pt-PT" sz="1100" b="1"><a:solidFill><a:srgbClr val="0D4A36"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>${esc(g.titulo)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>` : '<c:autoTitleDeleted val="1"/>';
    const legenda = g.series.length > 1 || g.tipo === 'circular' ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${txt(900, '13221B')}</c:legend>` : '';
    const ext = refs.externo ? '<c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData>' : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="pt-PT"/><c:roundedCorners val="0"/><c:chart>${titulo}<c:plotArea><c:layout/>${corpo}<c:spPr><a:noFill/></c:spPr></c:plotArea>${legenda}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="D5DED8"/></a:solidFill></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr><a:latin typeface="Arial"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-PT"/></a:p></c:txPr>${ext}</c:chartSpace>`;
  }
  R._chartXml = chartXml;

  /* ---------------- Word ---------------- */
  // livro Excel mínimo com os dados do gráfico (abre com «Editar dados» no Word)
  async function xlsxDados(g) {
    const z = new JSZip(); const autor = esc(R.autorDocs());
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>', { createFolders: false });
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>', { createFolders: false });
    z.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>${autor}</dc:creator><cp:lastModifiedBy>${autor}</cp:lastModifiedBy><dc:title>Dados do Gráfico – ${esc(g.titulo || '')}</dc:title><dc:subject>Recursos Humanos – SDEJT de Marávia</dc:subject><cp:keywords>SGRH-Marávia; gráfico</cp:keywords></cp:coreProperties>`, { createFolders: false });
    z.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Folha1" sheetId="1" r:id="rId1"/></sheets></workbook>', { createFolders: false });
    z.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>', { createFolders: false });
    const is = (r, c, t) => `<c r="${letra(c)}${r}" t="inlineStr"><is><t>${esc(t)}</t></is></c>`;
    const nu = (r, c, v) => (v == null || !Number.isFinite(+v) ? '' : `<c r="${letra(c)}${r}"><v>${+v}</v></c>`);
    let rows = `<row r="1">${is(1, 0, '')}${g.series.map((s, j) => is(1, j + 1, s.nome)).join('')}</row>`;
    g.cats.forEach((c, i) => { rows += `<row r="${i + 2}">${is(i + 2, 0, c)}${g.series.map((s, j) => nu(i + 2, j + 1, s.vals[i])).join('')}</row>`; });
    z.file('xl/worksheets/sheet1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`, { createFolders: false });
    return z.generateAsync({ type: 'uint8array' });
  }
  const refsWord = g => { const n = g.cats.length; return { externo: true, cats: `Folha1!$A$2:$A$${n + 1}`, nomes: g.series.map((_, j) => `Folha1!$${letra(j + 1)}$1`), series: g.series.map((_, j) => `Folha1!$${letra(j + 1)}$2:$${letra(j + 1)}$${n + 1}`) }; };

  // parágrafo do Word com o gráfico n (usado pelo conversor docx.js)
  R.paragrafoGraficoWord = function (n, g) {
    const cx = Math.round((g.w || 600) * 9525), cy = Math.round((g.h || 300) * 9525);
    return `<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/><w:spacing w:before="120" w:after="60"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${5000 + n}" name="Gráfico ${n}" descr="${esc(g.titulo || '')}"/><wp:cNvGraphicFramePr/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rIdGraf${n}"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  };
  // acrescenta as partes dos gráficos ao pacote do Word (JSZip já criado pelo docx.js)
  R.partesGraficosWord = async function (z, graficos) {
    const rels = [], ct = [];
    for (let i = 0; i < graficos.length; i++) {
      const g = graficos[i], n = i + 1;
      z.file(`word/charts/chart${n}.xml`, chartXml(g, refsWord(g)), { createFolders: false });
      z.file(`word/charts/_rels/chart${n}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" Target="../embeddings/Dados_do_Grafico_${n}.xlsx"/></Relationships>`, { createFolders: false });
      z.file(`word/embeddings/Dados_do_Grafico_${n}.xlsx`, await xlsxDados(g), { createFolders: false });
      ct.push(`<Override PartName="/word/charts/chart${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
      rels.push(`<Relationship Id="rIdGraf${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="charts/chart${n}.xml"/>`);
    }
    return { rels: rels.join(''), ct: (graficos.length ? '<Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>' : '') + ct.join('') };
  };

  /* Secção «Gráficos» para o Word / impressão / PDF a partir dos gráficos de uma página.
     modo 'word': gráficos nativos; modo 'imagem': imagem de cada gráfico (impressão e PDF). */
  R.htmlGraficos = function (contentor, modo = 'word') {
    if (!contentor) return '';
    const cvs = Array.from(contentor.querySelectorAll('canvas')).filter(cv => window.Chart && Chart.getChart(cv));
    if (!cvs.length) return '';
    return '<h3>Gráficos</h3>' + cvs.map(cv => {
      const f = R.fichaGrafico(cv);
      const d = R.dadosGrafico(cv, f.titulo);
      let corpo;
      if (modo === 'word' && d) corpo = `<div class="grafico-nativo" data-grafico="${esc(JSON.stringify(d))}"></div>`;
      else corpo = `<p style="text-align:center"><img src="${R.canvasPng(cv)}" style="width:${Math.min(640, cv.width)}px;max-width:100%" alt="${esc(f.titulo)}"></p>`;
      return `${modo === 'word' && d ? '' : `<p class="leg-tab"><b>${esc(f.titulo)}</b></p>`}${corpo}<p class="fonte">${esc(R.textoFicha(f))}</p>`;
    }).join('');
  };

  /* ---------------- Excel ---------------- */
  // g = {folha, tipo, titulo, cats, series, refs: {cats, nomes[], series[]}, de:[col,lin], ate:[col,lin]}
  const ancora = (g, id, rid) => `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${g.de[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.de[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${g.ate[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.ate[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="Gráfico ${id}" descr="${esc(g.titulo || '')}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${rid}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
  const NS_DRW = 'xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const relsVazio = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  const dir = p => p.slice(0, p.lastIndexOf('/') + 1);
  const resolver = (base, alvo) => { if (alvo.startsWith('/')) return alvo.slice(1); const partes = (dir(base) + alvo).split('/'); const out = []; partes.forEach(x => { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); }); return out.join('/'); };

  // acrescenta gráficos nativos a um .xlsx já gerado (ExcelJS). Se a folha já tiver um desenho (por exemplo,
  // o emblema), os gráficos entram nesse mesmo desenho.
  R.inserirGraficosXlsx = async function (buf, graficos) {
    if (!graficos || !graficos.length) return buf;
    const z = await JSZip.loadAsync(buf);
    const wbXml = await z.file('xl/workbook.xml').async('string');
    const wbRels = await z.file('xl/_rels/workbook.xml.rels').async('string');
    let ct = await z.file('[Content_Types].xml').async('string');
    const folhas = {};
    for (const m of wbXml.matchAll(/<sheet\b[^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"/g)) {
      const nome = m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
      const t = wbRels.match(new RegExp(`<Relationship[^>]*Id="${m[2]}"[^>]*Target="([^"]+)"`)) || wbRels.match(new RegExp(`<Relationship[^>]*Target="([^"]+)"[^>]*Id="${m[2]}"`));
      if (t) folhas[nome] = resolver('xl/workbook.xml', t[1]);
    }
    const porFolha = new Map();
    graficos.forEach(g => { if (folhas[g.folha]) { if (!porFolha.has(g.folha)) porFolha.set(g.folha, []); porFolha.get(g.folha).push(g); } });
    let nChart = Object.keys(z.files).filter(f => /^xl\/charts\/chart\d+\.xml$/.test(f)).length;
    let nDraw = Object.keys(z.files).filter(f => /^xl\/drawings\/drawing\d+\.xml$/.test(f)).length;
    for (const [folha, gs] of porFolha) {
      const sp = folhas[folha], base = sp.split('/').pop(), relsPath = dir(sp) + '_rels/' + base + '.rels';
      let srels = z.file(relsPath) ? await z.file(relsPath).async('string') : relsVazio;
      let sx = await z.file(sp).async('string');
      let drwPath, drel, dxml;
      const md = sx.match(/<drawing\s+r:id="([^"]+)"\s*\/>/);
      const relExist = md && (srels.match(new RegExp(`<Relationship[^>]*Id="${md[1]}"[^>]*Target="([^"]+)"`)) || srels.match(new RegExp(`<Relationship[^>]*Target="([^"]+)"[^>]*Id="${md[1]}"`)));
      if (relExist) {
        drwPath = resolver(sp, relExist[1]);
        dxml = await z.file(drwPath).async('string');
      } else {
        nDraw++; drwPath = `xl/drawings/drawing${nDraw}.xml`;
        dxml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr ${NS_DRW}></xdr:wsDr>`;
        srels = srels.replace('</Relationships>', `<Relationship Id="rIdDrwSgrh" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${nDraw}.xml"/></Relationships>`);
        z.file(relsPath, srels, { createFolders: false });
        if (!/xmlns:r=/.test(sx)) sx = sx.replace(/<worksheet\b/, '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
        const antes = sx.search(/<(legacyDrawing|legacyDrawingHF|drawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b/);
        sx = antes > 0 ? sx.slice(0, antes) + '<drawing r:id="rIdDrwSgrh"/>' + sx.slice(antes) : sx.replace('</worksheet>', '<drawing r:id="rIdDrwSgrh"/></worksheet>');
        z.file(sp, sx, { createFolders: false });
        ct = ct.replace('</Types>', `<Override PartName="/${drwPath}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
      }
      if (!/xmlns:r=/.test(dxml.slice(0, 600))) dxml = dxml.replace(/<xdr:wsDr\b/, '<xdr:wsDr xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
      if (!/xmlns:a=/.test(dxml.slice(0, 600))) dxml = dxml.replace(/<xdr:wsDr\b/, '<xdr:wsDr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"');
      const drelPath = dir(drwPath) + '_rels/' + drwPath.split('/').pop() + '.rels';
      drel = z.file(drelPath) ? await z.file(drelPath).async('string') : relsVazio;
      let idMax = 1; for (const m of dxml.matchAll(/<xdr:cNvPr\s+id="(\d+)"/g)) idMax = Math.max(idMax, +m[1]);
      let anc = '';
      gs.forEach((g, i) => {
        nChart++; const rid = 'rIdGrafSgrh' + nChart;
        z.file(`xl/charts/chart${nChart}.xml`, chartXml(g, g.refs), { createFolders: false });
        drel = drel.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${nChart}.xml"/></Relationships>`);
        anc += ancora(g, idMax + 1 + i, rid);
        ct = ct.replace('</Types>', `<Override PartName="/xl/charts/chart${nChart}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`);
      });
      dxml = dxml.replace('</xdr:wsDr>', anc + '</xdr:wsDr>');
      z.file(drwPath, dxml, { createFolders: false }); z.file(drelPath, drel, { createFolders: false });
    }
    z.file('[Content_Types].xml', ct, { createFolders: false });
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  };
  R._letraCol = letra;
})();

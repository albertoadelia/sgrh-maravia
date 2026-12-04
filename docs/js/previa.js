/* SGRH-Marávia 2.5 – Configurações dos Documentos e pré-visualização antes de guardar.
   Autor: Alberto Adélia Manhice.
   – R.docsCfg(): tipo e tamanho de letra, espaçamento entre linhas e parágrafos, alinhamento,
     margens, recuo da primeira linha (por definição nenhum) e cor dos cabeçalhos das tabelas.
     Vale para o Word, o PDF e a impressão.
   – R.preVisualizar(): mostra o documento numa folha A4 antes de o guardar (Word, PDF ou impressora),
     como no EduData Concept. O PDF sai sem as cores e molduras do programa. */
'use strict';

R.DOCS_PADRAO = { fonte: 'Times New Roman', tamanho: 12, entrelinha: 1.5, espacoAntes: 0, espacoDepois: 6, alinhamento: 'justify', mSup: 2.5, mInf: 2.5, mEsq: 2.5, mDir: 2.5, recuoPrimeira: 0, tamTabela: 11, cabTabela: 'cinzento', previa: true };
R._docsSessao = {}; // escolhas feitas na barra do editor para os documentos desta sessão
R.docsCfg = () => Object.assign({}, R.DOCS_PADRAO, (R.cfg && R.cfg.docs) || {}, R._docsSessao || {});
R.FONTES_DOCS = ['Times New Roman', 'Arial', 'Calibri', 'Cambria', 'Georgia', 'Garamond', 'Book Antiqua', 'Bookman Old Style', 'Palatino Linotype', 'Century Gothic', 'Century Schoolbook', 'Segoe UI', 'Tahoma', 'Trebuchet MS', 'Verdana', 'Arial Narrow', 'Courier New'];
R.MARGENS_DOCS = { normal: ['Normal (2,5 · 2,5 · 3 · 2 cm)', 2.5, 2.5, 3, 2], estreita: ['Estreita (1,27 cm)', 1.27, 1.27, 1.27, 1.27], moderada: ['Moderada (2,54 · 1,91 cm)', 2.54, 2.54, 1.91, 1.91], larga: ['Larga (2,54 · 5,08 cm)', 2.54, 2.54, 5.08, 5.08], oficial: ['Ofício (2 · 2 · 3 · 1,5 cm)', 2, 2, 3, 1.5] };
R.corCabTabela = d => ({ cinzento: ['#E7E6E6', '#111111'], tema: ['#D9E8E1', '#111111'], escuro: ['#0D4A36', '#FFFFFF'], nenhuma: ['transparent', '#111111'] })[d.cabTabela] || ['#E7E6E6', '#111111'];

/* CSS dos documentos (impressão e PDF) a partir das configurações – sem as cores do programa */
R.cssDocumentos = function (paisagem) {
  const d = R.docsCfg(); const [fundoCab, tintaCab] = R.corCabTabela(d);
  const fam = `"${d.fonte}", ${/Times|Garamond|Cambria|Antiqua/.test(d.fonte) ? 'serif' : 'sans-serif'}`;
  return `:host,body{font-family:${fam};font-size:${d.tamanho}pt;line-height:${d.entrelinha};color:#111;background:#fff;margin:0}
 p,li{margin:${d.espacoAntes}pt 0 ${d.espacoDepois}pt;text-align:${d.alinhamento};text-indent:${d.recuoPrimeira ? d.recuoPrimeira + 'cm' : '0'}!important}
 td p,th p{margin:0;text-indent:0;text-align:inherit}
 table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border:1px solid #8a8a8a;padding:3px 6px;text-align:left;vertical-align:top;font-size:${d.tamTabela}pt;line-height:1.2}
 th{background:${fundoCab};color:${tintaCab};font-weight:bold}tr:nth-child(even) td{background:none}
 h1,h2,h3,h4{color:#111;margin:12pt 0 6pt;line-height:1.2}h1{font-size:${d.tamanho + 4}pt}h2{font-size:${d.tamanho + 1}pt;text-transform:uppercase}h3{font-size:${d.tamanho}pt}
 .doc{font-family:${fam};font-size:${d.tamanho}pt;line-height:${d.entrelinha}}.doc *:not(code):not(pre){font-family:inherit!important}.doc table th{background:${fundoCab};color:${tintaCab}}
 table.tab-rel th{background:${fundoCab};color:${tintaCab}}.rel-doc h2{color:#111}.rel-doc h3{color:#111}
 .fonte{font-size:${Math.max(8, d.tamanho - 3)}pt;font-style:italic;text-align:left!important;margin-top:2px}.leg-tab{text-align:left!important;margin:10px 0 2px;font-weight:bold}
 tr.total td{background:#f0f0f0!important;font-weight:bold}.assin{margin-top:40px;text-align:center}.peq{font-size:${Math.max(8, d.tamanho - 3)}pt;color:#555}.num{text-align:right}.centro{text-align:center}
 .quebra{page-break-after:always;border:0;margin:0}img{max-width:100%}
 .nao-imprimir,button,.btn,.migalhas,.nav-pagina{display:none!important}`;
};
R.cssPagina = function (paisagem) {
  const d = R.docsCfg();
  return `@page{size:A4${paisagem ? ' landscape' : ''};margin:${d.mSup}cm ${d.mDir}cm ${d.mInf}cm ${d.mEsq}cm}`;
};
/* para o impressor do navegador (iframe) */
R.cssImpressaoDocs = paisagem => R.cssImpressao + R.cssDocumentos(paisagem) + R.cssPagina(paisagem);

/* ---- Impressão isolada (iframe) com as configurações ---- */
R._imprimirIframe = function (html, titulo = 'SGRH-Marávia', paisagem = false) {
  const f = R.$('#quadro-impressao');
  const doc = f.contentWindow.document;
  doc.open();
  doc.write(`<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><meta name="author" content="${R.esc(R.autorDocs())}"><title>${R.esc(titulo)}</title><style>${R.cssImpressaoDocs(paisagem)}</style></head><body>${html}</body></html>`);
  doc.close();
  const imgs = Array.from(doc.images);
  Promise.all(imgs.map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; }))).then(() => setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 150));
};

/* ---- PDF directo isolado: o conteúdo vai para uma «sombra» (Shadow DOM), sem os estilos do programa ---- */
R.guardarPDF = async function (html, titulo = 'SGRH-Marávia', paisagem = false, op = {}) {
  const area = document.createElement('div');
  area.id = 'area-pdf';
  area.style.cssText = 'all:initial;display:none';
  const sombra = area.attachShadow({ mode: 'open' });
  sombra.innerHTML = `<style>${R.cssImpressao.replace(/(^|\})\s*body\{/g, '$1:host{')}${R.cssDocumentos(paisagem)}:host{display:block}</style>${html}`;
  const pag = document.createElement('style'); pag.id = 'estilo-pdf';
  pag.textContent = `@media print{${R.cssPagina(paisagem)}}`;
  document.head.appendChild(pag);
  document.body.appendChild(area);
  document.body.classList.add('modo-pdf');
  const tituloAntigo = document.title; document.title = titulo;
  try {
    const imgs = Array.from(sombra.querySelectorAll('img'));
    await Promise.all(imgs.map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; })));
    await new Promise(r => setTimeout(r, 150));
    const d = R.docsCfg();
    const res = await R.apiNativo('/api/nativo/pdf', { nome: titulo, titulo, paisagem, margens: [d.mSup, d.mInf, d.mEsq, d.mDir], assunto: op.assunto || titulo, palavras: op.palavras || ('RH; SDEJT; Marávia; ' + titulo), categoria: op.categoria || '' });
    R.avisoGravado(res);
    return res;
  } finally {
    area.remove(); pag.remove(); document.body.classList.remove('modo-pdf'); document.title = tituloAntigo;
  }
};

/* ---- Pré-visualização ---- */
R.preVisualizar = async function (html, titulo = 'Documento', op = {}) {
  let paisagem = !!op.paisagem;
  const temPDF = R.nativo && R.nativo.pdf;
  const formatos = op.formatos || ['word', 'pdf', 'imprimir'];
  const bts = [{ l: 'Fechar', v: null }];
  if (formatos.includes('imprimir')) bts.push({ l: 'Imprimir', v: 'imp' });
  if (formatos.includes('pdf') && temPDF) bts.push({ l: 'Guardar em PDF', v: 'pdf', cls: formatos.includes('word') ? '' : 'prim' });
  if (formatos.includes('word') && op.word !== false) bts.push({ l: 'Guardar em Word', v: 'word', cls: 'prim' });
  const r = await R.modal({
    titulo: 'Pré-visualização – ' + titulo, largura: 'mlargo previa-modal',
    corpo: `<div class="previa-barra"><span class="seg-orient" role="group" aria-label="Orientação">Orientação: <button type="button" data-or="v" class="${paisagem ? '' : 'activo'}">${R.ic('rectangle-vertical', 'p')} Vertical</button><button type="button" data-or="h" class="${paisagem ? 'activo' : ''}">${R.ic('rectangle-horizontal', 'p')} Horizontal</button></span>
      <span class="mudo">Letra: ${R.esc(R.docsCfg().fonte)} ${R.docsCfg().tamanho} · entrelinha ${R.docsCfg().entrelinha}</span>
      ${R.pode && R.pode('admin') ? '<a href="#/configuracao" id="pv-cfg">Configurações dos Documentos</a>' : ''}
      <span style="flex:1"></span><button type="button" class="btn peq" id="pv-menos">−</button><span id="pv-zoom">90%</span><button type="button" class="btn peq" id="pv-mais">+</button></div>
      <div class="previa-fundo"><iframe id="pv-quadro" title="Pré-visualização"></iframe></div>`,
    botoes: bts,
    aoAbrir: (m, fechar) => {
      const q = m.querySelector('#pv-quadro'); let zoom = 0.9;
      const desenhar = () => {
        const d = R.docsCfg();
        const largura = paisagem ? 29.7 : 21, altura = paisagem ? 21 : 29.7;
        const doc = q.contentWindow.document; doc.open();
        doc.write(`<!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><style>${R.cssImpressao}${R.cssDocumentos(paisagem)}
          html{background:#8a9099}body{background:transparent;padding:18px 0}
          .folha{background:#fff;width:${largura}cm;min-height:${altura}cm;margin:0 auto 18px;padding:${d.mSup}cm ${d.mDir}cm ${d.mInf}cm ${d.mEsq}cm;box-sizing:border-box;box-shadow:0 2px 10px rgba(0,0,0,.35);transform:scale(${zoom});transform-origin:top center}
          .quebra{display:block;height:0;border-top:2px dashed #bbb;margin:18px -${d.mDir}cm 18px -${d.mEsq}cm}</style></head><body><div class="folha">${html}</div></body></html>`);
        doc.close();
        m.querySelector('#pv-zoom').textContent = Math.round(zoom * 100) + '%';
      };
      desenhar();
      m.querySelectorAll('[data-or]').forEach(b => b.onclick = () => { paisagem = b.dataset.or === 'h'; m.querySelectorAll('[data-or]').forEach(x => x.classList.toggle('activo', x === b)); desenhar(); });
      m.querySelector('#pv-mais').onclick = () => { zoom = Math.min(1.6, zoom + 0.1); desenhar(); };
      m.querySelector('#pv-menos').onclick = () => { zoom = Math.max(0.4, zoom - 0.1); desenhar(); };
      const c = m.querySelector('#pv-cfg'); if (c) c.addEventListener('click', () => fechar(null));
    }
  });
  if (r === 'imp') return R._imprimirIframe(html, titulo, paisagem);
  if (r === 'pdf') return R.guardarPDF(html, titulo, paisagem, op).catch(R.erro);
  if (r === 'word' && op.aoWord) return op.aoWord(paisagem);
  return null;
};

/* Imprimir passa a abrir a pré-visualização (com Imprimir e, na janela própria, Guardar em PDF) */
R.imprimir = function (html, titulo = 'SGRH-Marávia', paisagem = false) {
  if (!R.docsCfg().previa) {
    if (R.nativo && R.nativo.pdf) return R.preVisualizar(html, titulo, { paisagem, formatos: ['pdf', 'imprimir'] });
    return R._imprimirIframe(html, titulo, paisagem);
  }
  return R.preVisualizar(html, titulo, { paisagem, formatos: ['pdf', 'imprimir'] });
};

/* Word: pré-visualização primeiro (pode-se desligar nas Configurações dos Documentos) */
R._baixarWordDirecto = R.baixarWord;
R.baixarWord = async function (nome, html, titulo, op = {}) {
  const cfg = R.docsCfg();
  const gerar = pais => R._baixarWordDirecto(nome, html, titulo, Object.assign({}, op, { paisagem: pais != null ? pais : op.paisagem }));
  if (!cfg.previa || op.semPrevia) return gerar();
  return R.preVisualizar(html, titulo || nome, Object.assign({}, op, { aoWord: gerar }));
};

/* Cartão das Configurações dos Documentos (página Configuração) */
R.cartaoConfigDocs = function () {
  const d = R.docsCfg();
  const margens = () => [1, 1.5, 2, 2.5, 3, 3.5, 4].map(n => [n, String(n).replace('.', ',') + ' cm']);
  return `<div class="cartao"><h3>${R.ic('type')} Configurações dos Documentos</h3><p class="mudo" style="margin-top:0">Valem para todos os documentos em Word, PDF e impressão. Por definição o texto é justificado, sem recuo na primeira linha.</p>
    <div id="cf-docs">
      <div class="cf-grupo"><h4>${R.ic('file', 'p')} Página e margens</h4>${R.form([
      { k: 'mSup', l: 'Superior', t: 'select', op: margens, w: 3 }, { k: 'mInf', l: 'Inferior', t: 'select', op: margens, w: 3 },
      { k: 'mEsq', l: 'Esquerda', t: 'select', op: margens, w: 3 }, { k: 'mDir', l: 'Direita', t: 'select', op: margens, w: 3 }], d)}
      <p class="mudo" style="margin:4px 0 0;font-size:12.5px">Recomendado: 2,5 cm em todos os lados. Mude de 0,5 em 0,5 cm.</p></div>
      <div class="cf-grupo"><h4>${R.ic('type', 'p')} Texto</h4>${R.form([
      { k: 'fonte', l: 'Tipo de letra', t: 'select', op: () => R.FONTES_DOCS.map(f => [f, f]), w: 3 },
      { k: 'tamanho', l: 'Tamanho da letra (pt)', t: 'select', op: () => [10, 10.5, 11, 11.5, 12, 13, 14].map(n => [n, String(n).replace('.', ',')]), w: 3 },
      { k: 'entrelinha', l: 'Espaçamento entre linhas (corpo)', t: 'select', op: () => [[1, 'Simples (1,0)'], [1.15, '1,15'], [1.5, '1,5 linhas (recomendado)'], [2, 'Duplo (2,0)']], w: 3 },
      { k: 'alinhamento', l: 'Alinhamento do corpo', t: 'select', op: () => [['justify', 'Justificado (recomendado)'], ['left', 'À esquerda']], w: 3 },
      { k: 'espacoAntes', l: 'Espaço antes do parágrafo (pt)', t: 'select', op: () => [0, 3, 6, 9, 12].map(n => [n, String(n)]), w: 2 },
      { k: 'espacoDepois', l: 'Espaço depois do parágrafo (pt)', t: 'select', op: () => [0, 3, 6, 9, 12].map(n => [n, String(n)]), w: 2 },
      { k: 'recuoPrimeira', l: 'Recuo da primeira linha', t: 'select', op: () => [[0, 'Nenhum (recomendado)'], [0.5, '0,5 cm'], [1, '1 cm'], [1.25, '1,25 cm'], [1.5, '1,5 cm']], w: 2 }], d)}
      <p class="mudo" style="margin:4px 0 0;font-size:12.5px">O cabeçalho institucional (República de Moçambique…) fica sempre a 1,15 e centrado; as assinaturas mantêm o seu alinhamento.</p></div>
      <div class="cf-grupo"><h4>${R.ic('table', 'p')} Tabelas</h4>${R.form([
      { k: 'tamTabela', l: 'Letra das tabelas (pt)', t: 'select', op: () => [8, 9, 10, 10.5, 11, 12].map(n => [n, String(n).replace('.', ',')]), w: 3 },
      { k: 'cabTabela', l: 'Cabeçalho das tabelas', t: 'select', op: () => [['cinzento', 'Cinzento claro (sóbrio)'], ['tema', 'Verde claro'], ['escuro', 'Verde escuro com letra branca'], ['nenhuma', 'Sem cor']], w: 3 }], d)}</div>
      <div class="cf-grupo"><h4>${R.ic('eye', 'p')} Antes de guardar</h4>${R.form([{ k: 'previa', l: 'Mostrar a pré-visualização antes de guardar ou imprimir', t: 'check', w: 6 }], d)}</div>
    </div>
    <div style="margin-top:10px"><button type="button" class="btn" id="cf-docs-ver">${R.ic('eye', 'p')} Ver Exemplo</button> <button type="button" class="btn" id="cf-docs-repor">Repor Valores Recomendados</button></div></div>`;
};
R.ligarConfigDocs = function (cfg) {
  const ler = () => { const v = R.lerForm(R.$('#cf-docs')); ['tamanho', 'entrelinha', 'espacoAntes', 'espacoDepois', 'recuoPrimeira', 'tamTabela', 'mSup', 'mInf', 'mEsq', 'mDir'].forEach(k => { if (v[k] !== '' && v[k] != null) v[k] = +String(v[k]).replace(',', '.'); else v[k] = R.DOCS_PADRAO[k]; }); v.v211 = true; v.v212 = true; return v; };
  R.$('#cf-docs-ver').onclick = () => { const antes = R.cfg.docs; R.cfg.docs = ler(); R.preVisualizar(R.cabecalhoDoc('EXEMPLO DE DOCUMENTO') + `<p>Este é um parágrafo de exemplo com o tipo de letra, o tamanho e o espaçamento escolhidos. O texto fica justificado, sem recuo na primeira linha, e os parágrafos ficam separados pelo espaço definido.</p><p>Segundo parágrafo, para se ver a distância entre parágrafos e entre as linhas do mesmo parágrafo quando o texto ocupa mais do que uma linha na folha.</p><table><thead><tr><th>N.º</th><th>Nome</th><th>Carreira</th></tr></thead><tbody><tr><td>1</td><td>Funcionário de exemplo</td><td>Docente N3</td></tr><tr><td>2</td><td>Outro funcionário</td><td>Técnico N4</td></tr></tbody></table>`, 'Exemplo', { formatos: ['imprimir'] }).finally(() => { R.cfg.docs = antes; }); };
  R.$('#cf-docs-repor').onclick = () => { R.$('#cf-docs').innerHTML = R.$('#cf-docs').innerHTML; const tmp = document.createElement('div'); const antes = R.cfg.docs; R.cfg.docs = {}; tmp.innerHTML = R.cartaoConfigDocs(); R.cfg.docs = antes; R.$('#cf-docs').innerHTML = tmp.querySelector('#cf-docs').innerHTML; R.aviso('Valores recomendados repostos – grave a configuração.'); };
  return ler;
};

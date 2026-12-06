/* SGRH-Marávia 2.4 – conversor HTML → Word (.docx, Office Open XML nativo). Autor: Alberto Adélia Manhice
   2.4: gráficos nativos do Word (<div class="grafico-nativo" data-grafico=…>, ver graficos-office.js).
   Converte o HTML dos documentos do programa em WordprocessingML: parágrafos, títulos, listas, tabelas
   (com células unidas, sombreados e larguras), negrito/itálico/sublinhado, cores, tamanhos e imagens embutidas. */
'use strict';
(function () {
  const X = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const corHex = v => {
    if (!v) return null; v = v.trim().toLowerCase();
    if (v === 'transparent' || v === 'none' || v === 'inherit') return null;
    let m = v.match(/^#([0-9a-f]{3})$/); if (m) return m[1].split('').map(c => c + c).join('').toUpperCase();
    m = v.match(/^#([0-9a-f]{6})/); if (m) return m[1].toUpperCase();
    m = v.match(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/); if (m) return [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
    const nomes = { white: 'FFFFFF', black: '000000', red: 'C00000', green: '00B050', blue: '0070C0', gray: '808080', grey: '808080' };
    return nomes[v] || null;
  };
  const tamPt = v => { if (!v) return null; const m = String(v).match(/([\d.]+)\s*(px|pt|em|rem)?/); if (!m) return null; const n = +m[1]; return m[2] === 'pt' ? n : m[2] === 'em' || m[2] === 'rem' ? n * 12 : n * 0.75; };
  const px = v => { if (v == null || v === '') return null; const m = String(v).match(/([\d.]+)\s*(px|pt|cm|mm|%)?/); if (!m) return null; const n = +m[1]; return m[2] === '%' ? { pct: n } : m[2] === 'pt' ? n / 0.75 : m[2] === 'cm' ? n * 37.8 : m[2] === 'mm' ? n * 3.78 : n; };
  const estilo = el => { const o = {}; const s = el.getAttribute && el.getAttribute('style'); if (s) s.split(';').forEach(p => { const i = p.indexOf(':'); if (i > 0) o[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).trim().replace(/!important/, '').trim(); }); return o; };

  /* Estilos por classe e por elemento, equivalentes à folha de estilos dos documentos */
  const CLASSES = {
    fonte: { 'font-size': '9pt', 'font-style': 'italic', 'text-align': 'left' }, 'leg-tab': { 'text-align': 'left', 'font-weight': 'bold' },
    peq: { 'font-size': '8.5pt', color: '#555555' }, assin: { 'text-align': 'center', 'margin-top': '28px' }, num: { 'text-align': 'right' },
    centro: { 'text-align': 'center' }, direita: { 'text-align': 'right' }, total: { 'font-weight': 'bold', background: '#EEF3F0' }
  };

  function Conversor(op) {
    this.op = op || {}; this.imgs = []; this.graficos = []; this.numListas = 0;
    // 2.5 – Configurações dos Documentos (tipo e tamanho de letra, espaçamentos, margens, recuo)
    this.d = R.docsCfg ? R.docsCfg() : { fonte: 'Times New Roman', tamanho: 12, entrelinha: 1.5, espacoAntes: 0, espacoDepois: 6, alinhamento: 'justify', mSup: 2.5, mInf: 2.5, mEsq: 2.5, mDir: 2.5, recuoPrimeira: 0, tamTabela: 11, cabTabela: 'cinzento' };
    this.corpoFonte = op.forcarFonte ? op.fonte : this.d.fonte; this.corpoPt = op.forcarFonte && op.tamanho ? op.tamanho : this.d.tamanho;
  }
  const P = Conversor.prototype;

  P.ctxDe = function (el, ctx) {
    const c = Object.assign({}, ctx);
    const t = el.tagName.toLowerCase();
    const s = Object.assign({}, ...String(el.className || '').split(/\s+/).filter(Boolean).map(k => CLASSES[k] || {}), estilo(el));
    if (t === 'b' || t === 'strong' || t === 'th') c.b = true;
    if (t === 'i' || t === 'em') c.i = true;
    if (t === 'u') c.u = true;
    if (t === 'small') c.pt = (c.pt || this.corpoPt) * 0.85;
    if (t === 'sup') c.sup = true;
    if (t === 'h1') { c.b = true; c.pt = 16; } if (t === 'h2') { c.b = true; c.pt = 13; c.caps = true; } if (t === 'h3') { c.b = true; c.pt = 12; } if (t === 'h4') { c.b = true; c.i = true; }
    if (s['font-weight']) c.b = /bold|[6-9]00/.test(s['font-weight']);
    if (s['font-style']) c.i = s['font-style'] === 'italic';
    if (s['text-decoration'] && /underline/.test(s['text-decoration'])) c.u = true;
    if (s['text-transform'] === 'uppercase') c.caps = true;
    if (s.color) { const h = corHex(s.color); if (h) c.cor = h; }
    if (s['font-size']) { const p = tamPt(s['font-size']); if (p) c.pt = p; }
    // 2.13 – um só tipo de letra em todo o documento (o das Configurações); só o monoespaçado se mantém
    if (s['font-family'] && /mono|consolas|courier/i.test(s['font-family'])) c.fonte = s['font-family'].split(',')[0].replace(/["']/g, '').trim();
    if (s['text-align']) c.al = s['text-align'];
    return { c, s };
  };

  P.rPr = function (c) {
    let r = '';
    if (c.fonte) r += `<w:rFonts w:ascii="${X(c.fonte)}" w:hAnsi="${X(c.fonte)}" w:cs="${X(c.fonte)}"/>`;
    if (c.b) r += '<w:b/><w:bCs/>'; if (c.i) r += '<w:i/><w:iCs/>'; if (c.caps) r += '<w:caps/>';
    if (c.cor) r += `<w:color w:val="${c.cor}"/>`;
    if (c.pt) r += `<w:sz w:val="${Math.round(c.pt * 2)}"/><w:szCs w:val="${Math.round(c.pt * 2)}"/>`;
    if (c.u) r += '<w:u w:val="single"/>'; if (c.sup) r += '<w:vertAlign w:val="superscript"/>';
    return r ? `<w:rPr>${r}</w:rPr>` : '';
  };
  P.run = function (texto, c) { return `<w:r>${this.rPr(c)}<w:t xml:space="preserve">${X(texto)}</w:t></w:r>`; };

  P.pPr = function (b) {
    let r = '';
    if (b.estilo) r += `<w:pStyle w:val="${b.estilo}"/>`;
    if (b.manter) r += '<w:keepNext/>';
    if (b.num != null) r += `<w:numPr><w:ilvl w:val="${b.nivel || 0}"/><w:numId w:val="${b.num}"/></w:numPr>`;
    if (b.bordaInf || b.bordaEsq) r += `<w:pBdr>${b.bordaEsq ? `<w:left w:val="single" w:sz="${b.bordaEsq.sz}" w:space="6" w:color="${b.bordaEsq.cor}"/>` : ''}${b.bordaInf ? `<w:bottom w:val="single" w:sz="${b.bordaInf.sz}" w:space="2" w:color="${b.bordaInf.cor}"/>` : ''}</w:pBdr>`;
    if (b.shd) r += `<w:shd w:val="clear" w:color="auto" w:fill="${b.shd}"/>`;
    const d = this.d;
    const antes = b.antes != null ? b.antes : (b.celula ? 0 : d.espacoAntes * 20), depois = b.depois != null ? b.depois : (b.celula ? 0 : d.espacoDepois * 20);
    r += `<w:spacing w:before="${Math.round(antes)}" w:after="${Math.round(depois)}" w:line="${b.celula ? 240 : Math.round(240 * (b.linha || d.entrelinha))}" w:lineRule="auto"/>`;
    if (b.recuo) r += `<w:ind w:left="${Math.round(b.recuo)}"/>`;
    if (b.prim) r += `<w:ind w:firstLine="${Math.round(b.prim)}"/>`;
    const al = { center: 'center', right: 'right', justify: 'both', left: 'left' }[b.al];
    if (al) r += `<w:jc w:val="${al}"/>`;
    return `<w:pPr>${r}</w:pPr>`;
  };

  /* Converte um contentor em sequência de blocos (parágrafos e tabelas) */
  P.blocos = async function (no, ctx, bctx) {
    const saida = []; let corrente = null;
    const abrir = () => { if (!corrente) corrente = { runs: [], b: Object.assign({}, bctx, { al: ctx.al || bctx.al }) }; return corrente; };
    const fechar = () => { if (corrente) { if (corrente.runs.length || corrente.forcar) saida.push(`<w:p>${this.pPr(corrente.b)}${corrente.runs.join('')}</w:p>`); corrente = null; } };
    const inline = async (n, c) => {
      for (const f of Array.from(n.childNodes)) {
        if (f.nodeType === 3) {
          let t = f.nodeValue.replace(/\s+/g, ' ');
          if (!corrente && !t.trim()) continue;
          if (corrente && !corrente.runs.length) t = t.replace(/^\s+/, '');
          if (t) { abrir().runs.push(this.run(c.caps ? t : t, c)); }
          continue;
        }
        if (f.nodeType !== 1) continue;
        const tag = f.tagName.toLowerCase();
        if (['script', 'style', 'button', 'input', 'select', 'textarea', 'noscript'].includes(tag)) continue;
        if (f.getAttribute('data-sem-word') != null) continue;
        const { c: c2, s } = this.ctxDe(f, c);
        if (s.display === 'none') continue;
        if (tag === 'br') { abrir().runs.push('<w:r><w:br/></w:r>'); continue; }
        if (tag === 'img') { const r = await this.imagem(f, s); if (r) abrir().runs.push(r); continue; }
        if (f.classList && f.classList.contains('grafico-nativo') && f.getAttribute('data-grafico')) {
          // 2.4 – gráfico nativo do Word (com a folha de dados embutida)
          let g = null; try { g = JSON.parse(f.getAttribute('data-grafico')); } catch (e) { }
          if (g && R.paragrafoGraficoWord) { fechar(); this.graficos.push(g); saida.push(R.paragrafoGraficoWord(this.graficos.length, g)); }
          continue;
        }
        const bloco = ['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'table', 'ul', 'ol', 'li', 'section', 'article', 'header', 'footer', 'blockquote', 'hr', 'dl', 'dt', 'dd', 'center'].includes(tag) && s.display !== 'inline' && s.display !== 'inline-block';
        if (!bloco) { await inline(f, c2); continue; }
        fechar();
        if (tag === 'hr') { saida.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="7F8C86"/></w:pBdr><w:spacing w:after="120"/></w:pPr></w:p>`); continue; }
        if (tag === 'table') { saida.push(await this.tabela(f, c2, s)); continue; }
        if (tag === 'ul' || tag === 'ol') {
          const id = this.novaLista(tag === 'ol');
          for (const li of Array.from(f.children).filter(x => x.tagName.toLowerCase() === 'li')) {
            const { c: c3 } = this.ctxDe(li, c2);
            saida.push(...await this.blocos(li, c3, Object.assign({}, bctx, { num: id, al: c3.al || 'justify', depois: 60 })));
          }
          continue;
        }
        const nb = Object.assign({}, bctx, { num: bctx.num, al: c2.al || bctx.al });
        if (/^h[1-5]$/.test(tag)) { nb.estilo = 'Ttulo' + tag[1]; nb.manter = true; nb.antes = tag === 'h1' ? 240 : 200; nb.depois = 100; }
        const bdr = v => { if (!v) return null; const m = String(v).match(/([\d.]+)px/); const cor = corHex((String(v).match(/#[0-9a-f]{3,6}|rgba?\([^)]*\)/i) || [])[0]); return cor ? { sz: Math.max(4, Math.round((m ? +m[1] : 1) * 6)), cor } : null; };
        nb.bordaInf = bdr(s['border-bottom']); nb.bordaEsq = bdr(s['border-left']);
        const bg = corHex(s.background || s['background-color']);
        if (bg) nb.shd = bg;
        const mt = px(s['margin-top']); if (mt && !mt.pct) nb.antes = mt * 15;
        const mb = px(s['margin-bottom']); if (mb != null && !mb.pct) nb.depois = mb * 15; else if (tag === 'div' && !bctx.celula) nb.depois = bg ? 80 : 0;
        if (tag === 'p' && bctx.celula) nb.depois = 0;
        // 2.5 – por definição nenhuma linha avança para dentro: o recuo vem só das Configurações dos Documentos
        if (tag === 'p' && !bctx.celula && this.d.recuoPrimeira > 0 && (nb.al || 'justify') === 'justify') nb.prim = this.d.recuoPrimeira * 567;
        // 2.11 – entrelinha própria do bloco (o cabeçalho institucional usa 1,15; o corpo, a das Configurações – 1,5)
        const lh = parseFloat(s['line-height']); if (lh > 0.8 && lh < 3 && !/px|pt|%/.test(s['line-height'] || '')) nb.linha = lh;
        if (tag === 'center') nb.al = 'center';
        if (tag === 'blockquote') nb.recuo = 567;
        if (tag === 'li') nb.num = bctx.num;
        const filhos = await this.blocos(f, c2, nb);
        if (!filhos.length && (tag === 'p' || tag === 'div') && f.innerHTML.trim() === '' && (px(s.height) || 0) > 20) filhos.push(`<w:p>${this.pPr(nb)}</w:p>`);
        saida.push(...filhos);
      }
    };
    await inline(no, ctx);
    fechar();
    return saida;
  };

  P.novaLista = function (numerada) { this.numListas++; (this.listas = this.listas || []).push(numerada); return this.numListas; };

  P.tabela = async function (t, ctx, s) {
    const linhas = Array.from(t.querySelectorAll(':scope > tr, :scope > thead > tr, :scope > tbody > tr, :scope > tfoot > tr'));
    if (!linhas.length) return '';
    const semBorda = /^0|none/.test(s.border || '') || t.getAttribute('border') === '0';
    /* Grelha: contar colunas e preparar uniões verticais */
    const grelha = []; let ncol = 0;
    linhas.forEach((tr, ri) => {
      grelha[ri] = grelha[ri] || []; let ci = 0;
      for (const td of Array.from(tr.children).filter(x => /^t[dh]$/i.test(x.tagName))) {
        while (grelha[ri][ci]) ci++;
        const cs = +td.getAttribute('colspan') || 1, rs = +td.getAttribute('rowspan') || 1;
        for (let r = 0; r < rs; r++) for (let k = 0; k < cs; k++) { grelha[ri + r] = grelha[ri + r] || []; grelha[ri + r][ci + k] = r === 0 && k === 0 ? { td, cs, rs } : (r > 0 && k === 0 ? { cont: true, cs, de: td } : { skip: true }); }
        ci += cs;
      }
      ncol = Math.max(ncol, grelha[ri].length);
    });
    const largTotal = Math.round(((this.op.paisagem ? 29.7 : 21) - this.d.mEsq - this.d.mDir) * 567); // largura útil (twips)
    const wt = px(s.width);
    const larguraTab = wt && wt.pct ? Math.round(largTotal * wt.pct / 100) : wt ? Math.min(largTotal, wt * 15) : largTotal;
    /* larguras de colunas a partir da primeira linha com larguras definidas */
    const larg = new Array(ncol).fill(null);
    grelha.forEach(lin => lin.forEach((c, ci) => { if (c && c.td && c.cs === 1 && larg[ci] == null) { const w = px(estilo(c.td).width || c.td.getAttribute('width')); if (w) larg[ci] = w.pct ? larguraTab * w.pct / 100 : w * 15; } }));
    const fixos = larg.filter(v => v != null).reduce((a, b) => a + b, 0), livres = larg.filter(v => v == null).length;
    const resto = Math.max(0, larguraTab - fixos);
    for (let i = 0; i < ncol; i++) if (larg[i] == null) larg[i] = livres ? resto / livres : larguraTab / ncol;
    const soma = larg.reduce((a, b) => a + b, 0) || 1;
    for (let i = 0; i < ncol; i++) larg[i] = Math.round(larg[i] * larguraTab / soma);

    const borda = semBorda ? '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>'
      : '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="8A9A92"/><w:left w:val="single" w:sz="4" w:color="8A9A92"/><w:bottom w:val="single" w:sz="4" w:color="8A9A92"/><w:right w:val="single" w:sz="4" w:color="8A9A92"/><w:insideH w:val="single" w:sz="4" w:color="8A9A92"/><w:insideV w:val="single" w:sz="4" w:color="8A9A92"/></w:tblBorders>';
    let xml = `<w:tbl><w:tblPr><w:tblW w:w="${larguraTab}" w:type="dxa"/>${s['margin-left'] === 'auto' ? '<w:jc w:val="center"/>' : ''}${borda}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${larg.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;
    const tamCel = this.op.tamTabela || this.d.tamTabela || 11;
    for (let ri = 0; ri < grelha.length; ri++) {
      const tr = linhas[ri]; if (!tr) continue;
      const cab = tr.parentNode && tr.parentNode.tagName && tr.parentNode.tagName.toLowerCase() === 'thead' || Array.from(tr.children).every(x => x.tagName.toLowerCase() === 'th');
      const trEst = Object.assign({}, ...String(tr.className || '').split(/\s+/).filter(Boolean).map(k => CLASSES[k] || {}), estilo(tr));
      xml += `<w:tr><w:trPr><w:cantSplit/>${cab && ri === 0 ? '<w:tblHeader/>' : ''}</w:trPr>`;
      for (let ci = 0; ci < ncol; ci++) {
        const cel = grelha[ri][ci];
        if (!cel) { xml += `<w:tc><w:tcPr><w:tcW w:w="${larg[ci]}" w:type="dxa"/></w:tcPr><w:p/></w:tc>`; continue; }
        if (cel.skip) continue;
        const span = cel.cs; const w = larg.slice(ci, ci + span).reduce((a, b) => a + b, 0);
        if (cel.cont) { xml += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}<w:vMerge/></w:tcPr><w:p/></w:tc>`; continue; }
        const td = cel.td; const th = td.tagName.toLowerCase() === 'th';
        const { c: cc, s: ts } = this.ctxDe(td, Object.assign({}, ctx, { pt: tamCel }, trEst['font-weight'] ? { b: true } : {}));
        const cabCfg = { cinzento: 'E7E6E6', tema: 'D9E8E1', escuro: '0D4A36', nenhuma: null }[this.d.cabTabela];
        let fundo = (th ? null : (corHex(ts.background || ts['background-color']) || corHex(trEst.background))) || (th ? (this.op.corCabecalho || (cabCfg === undefined ? 'E7E6E6' : cabCfg)) : null);
        if (th && this.d.cabTabela === 'escuro' && !ts.color) cc.cor = 'FFFFFF';
        if (th && !ts.color && fundo && this.op.cabecalhoEscuro) cc.cor = 'FFFFFF';
        const va = ts['vertical-align'] === 'middle' ? 'center' : ts['vertical-align'] === 'bottom' ? 'bottom' : 'top';
        const bordaCel = /^0|none/.test(ts.border || '') ? '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>' : '';
        let corpo = (await this.blocos(td, cc, { celula: true, al: cc.al || (th ? 'left' : 'left') })).join('');
        if (!/<w:p[ >]/.test(corpo.slice(-400)) || !corpo) corpo += '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>';
        xml += `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${cel.rs > 1 ? '<w:vMerge w:val="restart"/>' : ''}${bordaCel}${fundo ? `<w:shd w:val="clear" w:color="auto" w:fill="${fundo}"/>` : ''}<w:vAlign w:val="${va}"/></w:tcPr>${corpo}</w:tc>`;
      }
      xml += '</w:tr>';
    }
    return xml + '</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr></w:p>';
  };

  P.imagem = async function (el, s) {
    const src = el.getAttribute('src'); if (!src) return '';
    try {
      const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
      let nw = img.naturalWidth || 100, nh = img.naturalHeight || 100;
      let w = px(s.width || el.getAttribute('width')), h = px(s.height || el.getAttribute('height'));
      if (w && w.pct) w = null; if (h && h.pct) h = null;
      const quadrado = /cover/.test(s['object-fit'] || '') && w && h;
      const redondo = /50%|999/.test(s['border-radius'] || '');
      const cv = document.createElement('canvas');
      let sx = 0, sy = 0, sw = nw, sh = nh;
      if (quadrado) { const ra = w / h; if (nw / nh > ra) { sw = nh * ra; sx = (nw - sw) / 2; } else { sh = nw / ra; sy = (nh - sh) / 2; } }
      if (!w && !h) { w = nw; h = nh; } else if (!w) w = h * sw / sh; else if (!h) h = w * sh / sw;
      const escala = Math.min(3, Math.max(1, 600 / Math.max(sw, sh)));
      cv.width = Math.round(Math.min(sw, 1200) * (sw > 1200 ? 1 : escala)); cv.height = Math.round(cv.width * sh / sw);
      const g = cv.getContext('2d');
      if (redondo) { g.beginPath(); g.arc(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) / 2, 0, Math.PI * 2); g.closePath(); g.clip(); }
      g.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      if (redondo) { const bw = Math.max(2, cv.width * 0.03); g.lineWidth = bw; g.strokeStyle = '#0d4a36'; g.beginPath(); g.arc(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) / 2 - bw / 2, 0, Math.PI * 2); g.stroke(); }
      const dados = cv.toDataURL('image/png').split(',')[1];
      const n = this.imgs.length + 1; const rid = 'rIdImg' + n;
      this.imgs.push({ nome: `media/imagem${n}.png`, rid, dados });
      const cx = Math.round(w * 9525), cy = Math.round(h * 9525);
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Imagem ${n}" descr="${X(el.getAttribute('alt') || '')}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="imagem${n}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    } catch (e) { return ''; }
  };

  const NS = 'xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

  /* API pública: gera o Blob do .docx */
  R.brParaParagrafos = function (doc) {
    const BLOCOS = /^(P|DIV|LI|H[1-6]|TD|TH|BLOCKQUOTE|TABLE|UL|OL)$/;
    Array.from(doc.querySelectorAll('p, div, h1, h2, h3, h4, h5, h6')).reverse().forEach(el => {
      if (!el.querySelector(':scope > br') || Array.from(el.children).some(c => BLOCOS.test(c.tagName))) return;
      const grupos = [[]]; Array.from(el.childNodes).forEach(n => { if (n.nodeName === 'BR') grupos.push([]); else grupos[grupos.length - 1].push(n); });
      while (grupos.length > 1 && !grupos[grupos.length - 1].some(n => (n.textContent || '').trim() || n.nodeName === 'IMG')) grupos.pop();
      if (grupos.length < 2) return;
      const tag = /^H\d$/.test(el.tagName) ? el.tagName : (el.tagName === 'DIV' ? 'P' : el.tagName);
      const novos = grupos.map((g, i) => {
        const p = doc.createElement(tag);
        Array.from(el.attributes).forEach(a => p.setAttribute(a.name, a.value));
        if (i < grupos.length - 1) p.style.marginBottom = '0';
        if (i > 0) p.style.marginTop = '0';
        g.forEach(n => p.appendChild(n));
        if (!g.length) p.innerHTML = '&nbsp;';
        return p;
      });
      if (el.tagName === 'DIV') { const w = doc.createElement('div'); Array.from(el.attributes).forEach(a => w.setAttribute(a.name, a.value)); novos.forEach(n => { n.removeAttribute('class'); n.removeAttribute('id'); w.appendChild(n); }); el.replaceWith(w); }
      else el.replaceWith(...novos);
    });
  };
  R.htmlParaDocx = async function (html, op = {}) {
    const conv = new Conversor(op);
    const doc = new DOMParser().parseFromString(`<!DOCTYPE html><html><body>${html}</body></html>`, 'text/html');
    /* imagens com caminho relativo precisam de URL absoluto para carregar */
    await R.embutirImagensDoc(doc);
    // 2.6 – sem quebras de linha (↵ no Word): cada linha separada por <br> passa a ser um parágrafo normal
    R.brParaParagrafos(doc);
    const corpo = (await conv.blocos(doc.body, { fonte: null, pt: null }, { al: conv.d.alinhamento === 'left' ? 'left' : 'justify' })).join('');
    const pais = !!op.paisagem;
    const W = pais ? 16838 : 11906, H = pais ? 11906 : 16838;
    const rodape = `<w:ftr ${NS}><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="B7C7BF"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="${W - Math.round((conv.d.mEsq + conv.d.mDir) * 567)}"/></w:tabs><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:left="0" w:right="0" w:firstLine="0"/><w:jc w:val="left"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:t xml:space="preserve">${X(op.rodape || ((R.cfg.instituicao || {}).servico || 'SDEJT de Marávia'))}</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:tab/><w:t xml:space="preserve">Página </w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:t xml:space="preserve"> de </w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="6B7A73"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
    const sect = `<w:sectPr><w:footerReference w:type="default" r:id="rIdRodape"/><w:pgSz w:w="${W}" w:h="${H}"${pais ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${Math.round(conv.d.mSup * 567)}" w:right="${Math.round(conv.d.mDir * 567)}" w:bottom="${Math.round(conv.d.mInf * 567)}" w:left="${Math.round(conv.d.mEsq * 567)}" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>`;
    const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${corpo}${sect}</w:body></w:document>`;
    const f = conv.corpoFonte, t2 = conv.corpoPt * 2;
    const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${X(f)}" w:hAnsi="${X(f)}" w:cs="${X(f)}" w:eastAsia="${X(f)}"/><w:sz w:val="${t2}"/><w:szCs w:val="${t2}"/><w:lang w:val="pt-PT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="${Math.round(conv.d.espacoAntes * 20)}" w:after="${Math.round(conv.d.espacoDepois * 20)}" w:line="${Math.round(240 * conv.d.entrelinha)}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
${[1, 2, 3, 4].map(n => `<w:style w:type="paragraph" w:styleId="Ttulo${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:bCs/>${n === 2 ? '<w:caps/>' : ''}<w:sz w:val="${[32, 26, 24, 24][n - 1]}"/></w:rPr></w:style>`).join('')}
<w:style w:type="table" w:default="1" w:styleId="TabelaNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
    const listas = conv.listas || [];
    const numeracao = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${listas.map((num, i) => `<w:abstractNum w:abstractNumId="${i + 1}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${num ? 'decimal' : 'bullet'}"/><w:lvlText w:val="${num ? '%1.' : '•'}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="567" w:hanging="283"/></w:pPr></w:lvl></w:abstractNum>`).join('')}${listas.map((_, i) => `<w:num w:numId="${i + 1}"><w:abstractNumId w:val="${i + 1}"/></w:num>`).join('')}</w:numbering>`;
    const agora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const autor = X(R.autorDocs());
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(op.titulo || '')}</dc:title><dc:subject>${X(op.assunto || 'Recursos Humanos – SDEJT de Marávia')}</dc:subject><dc:creator>${autor}</dc:creator><cp:keywords>${X(op.palavras || 'RH; SDEJT; Marávia')}</cp:keywords><dc:description>${X(op.descricao || 'Gerado pelo SGRH-Marávia ' + R.versao)}</dc:description><cp:lastModifiedBy>${autor}</cp:lastModifiedBy><cp:revision>1</cp:revision><cp:category>${X(op.categoria || 'Documento administrativo')}</cp:category><dc:language>pt-PT</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${agora}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${agora}</dcterms:modified></cp:coreProperties>`;
    const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>SGRH-Marávia ${X(R.versao)}</Application><Company>${X(op.empresa || 'SDEJT de Marávia')}</Company><Manager>${X((R.cfg.instituicao || {}).chefeRH || '')}</Manager></Properties>`;
    const z = new JSZip();
    const graf = conv.graficos.length && R.partesGraficosWord ? await R.partesGraficosWord(z, conv.graficos) : { rels: '', ct: '' };
    z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${graf.ct}</Types>`);
    z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`);
    z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdEst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rIdRodape" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${conv.imgs.map(i => `<Relationship Id="${i.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${i.nome}"/>`).join('')}${graf.rels}</Relationships>`);
    z.file('word/document.xml', documento);
    z.file('word/styles.xml', estilos);
    z.file('word/numbering.xml', numeracao);
    z.file('word/footer1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` + rodape);
    conv.imgs.forEach(i => z.file('word/' + i.nome, i.dados, { base64: true }));
    z.file('docProps/core.xml', core);
    z.file('docProps/app.xml', app);
    return await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
  };
})();

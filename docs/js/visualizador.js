/* SGRH-Marávia 2.7 – Ver ficheiros dentro do programa (imagem, PDF, Word, Excel, texto) sem os transferir,
   e «arrastar e largar» para anexar. Autor: Alberto Adélia Manhice. */
'use strict';

R.extensao = n => (String(n || '').match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';

/* Word (.docx) → HTML fiel: parágrafos, negrito, itálico, sublinhado, títulos, listas, tabelas
   (colspan, sombreado, larguras), imagens embutidas, tamanho e cor da letra, cabeçalho do documento
   e quebras de página. 2.14.2 (pedido 78): a pré-visualização nos anexos, na Biblioteca e nos
   documentos emitidos passa a reproduzir o que está no ficheiro; o que não puder ser reproduzido
   sai sempre com «Abrir no Word» ao lado. */
R.docxParaHTML = async function (buf) {
  const zip = await JSZip.loadAsync(buf);
  const f = zip.file('word/document.xml'); if (!f) throw new Error('Ficheiro Word sem conteúdo.');
  const xml = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const RP = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  // relações do documento: id → ficheiro dentro do .docx (imagens, cabeçalho, rodapé)
  const rels = {};
  try {
    const rf = zip.file('word/_rels/document.xml.rels');
    if (rf) Array.from(new DOMParser().parseFromString(await rf.async('string'), 'application/xml').getElementsByTagName('Relationship')).forEach(x => { rels[x.getAttribute('Id')] = x.getAttribute('Target') || ''; });
  } catch (e) { }
  const abrirRel = async id => {
    const alvo = rels[id]; if (!alvo) return null;
    const caminho = 'word/' + alvo.replace(/^\//, '').replace(/^word\//, '');
    return zip.file(caminho) || zip.file(alvo.replace(/^\//, '')) || null;
  };
  const filhos = (el, n) => Array.from(el.childNodes).filter(x => x.localName === n);
  const imgDe = async r => {
    const d = filhos(r, 'drawing')[0]; if (!d) return '';
    const blip = d.getElementsByTagNameNS(A, 'blip')[0]; if (!blip) return '';
    const id = blip.getAttributeNS(RP, 'embed') || blip.getAttribute('r:embed') || ''; if (!id) return '';
    const fz = await abrirRel(id); if (!fz) return '';
    const ext = (fz.name.match(/\.([a-z0-9]+)$/i) || [])[1] || 'png';
    const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', emf: 'image/emf', wmf: 'image/wmf' }[ext.toLowerCase()] || 'image/png';
    // dimensão: <wp:extent cx cy> em EMU (1 px ≈ 9525 EMU)
    const ext_ = d.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', 'extent')[0];
    let dim = '';
    if (ext_) { const cx = +ext_.getAttribute('cx') || 0, cy = +ext_.getAttribute('cy') || 0; if (cx) dim = ` style="width:${Math.round(cx / 9525)}px;${cy ? 'height:auto;max-height:' + Math.round(cy / 9525) + 'px;' : ''}max-width:100%"`; }
    const b64 = await fz.async('base64');
    return `<img src="data:${mime};base64,${b64}" alt=""${dim} loading="lazy">`;
  };
  const run = async r => {
    const pr = filhos(r, 'rPr')[0]; let t = '', pag = false;
    Array.from(r.childNodes).forEach(x => {
      if (x.localName === 't') t += R.esc(x.textContent);
      else if (x.localName === 'tab') t += '&emsp;';
      else if (x.localName === 'br') { if ((x.getAttributeNS(W, 'type') || x.getAttribute('w:type') || '') === 'page') pag = true; else t += '<br>'; }
    });
    const img = await imgDe(r);
    if (!t && !img) return pag ? '<div class="docx-pag"></div>' : '';
    if (pr) {
      if (filhos(pr, 'b').length) t = `<b>${t}</b>`;
      if (filhos(pr, 'i').length) t = `<i>${t}</i>`;
      if (filhos(pr, 'u').length) t = `<u>${t}</u>`;
      const st = [];
      const sz = filhos(pr, 'sz')[0]; if (sz && +sz.getAttributeNS(W, 'val') > 0) st.push('font-size:' + (+sz.getAttributeNS(W, 'val') / 2) + 'pt');
      const cor = filhos(pr, 'color')[0]; const cv = cor ? (cor.getAttributeNS(W, 'val') || '') : ''; if (/^[0-9A-Fa-f]{6}$/.test(cv)) st.push('color:#' + cv);
      const som = filhos(pr, 'highlight')[0]; const sv = som ? (som.getAttributeNS(W, 'val') || '') : ''; if (sv && sv !== 'none') st.push('background:' + ({ yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff', red: '#ff0000', 'dark-yellow': '#808000', 'light-gray': '#c0c0c0' }[sv] || '#ffff00'));
      if (st.length) t = `<span style="${st.join(';')}">${t}</span>`;
    }
    return (pag ? '<div class="docx-pag"></div>' : '') + t + img;
  };
  const para = async p => {
    const pr = filhos(p, 'pPr')[0]; const est = pr && filhos(pr, 'pStyle')[0]; const nome = est ? est.getAttributeNS(W, 'val') || '' : '';
    const al = pr && filhos(pr, 'jc')[0]; const jc = al ? al.getAttributeNS(W, 'val') : '';
    const quebraAntes = pr && filhos(pr, 'pageBreakBefore').length ? '<div class="docx-pag"></div>' : '';
    let h = '';
    for (const x of Array.from(p.childNodes)) {
      if (x.localName === 'r') h += await run(x);
      else if (x.localName === 'hyperlink') for (const r of filhos(x, 'r')) h += await run(r);
    }
    const estilo = jc === 'center' ? ' style="text-align:center"' : jc === 'right' ? ' style="text-align:right"' : jc === 'both' ? ' style="text-align:justify"' : '';
    const m = /Heading(\d)|T[ií]tulo(\d)/i.exec(nome); if (m) { const n = Math.min(4, +(m[1] || m[2]) + 1); return `${quebraAntes}<h${n}${estilo}>${h}</h${n}>`; }
    if (pr && filhos(pr, 'numPr').length) return `${quebraAntes}<li${estilo}>${h}</li>`;
    return `${quebraAntes}<p${estilo}>${h || '&nbsp;'}</p>`;
  };
  const tabela = async tb => {
    const grelha = filhos(tb, 'tblGrid')[0];
    const larguras = grelha ? filhos(grelha, 'gridCol').map(g => (+g.getAttributeNS(W, 'w') || +g.getAttribute('w:w') || 0) / 20 + 'pt') : [];
    const trs = [];
    for (const tr of filhos(tb, 'tr')) {
      const tds = [];
      for (const tc of filhos(tr, 'tc')) {
        const tcPr = filhos(tc, 'tcPr')[0];
        const est = [];
        if (tcPr) {
          const sp = filhos(tcPr, 'gridSpan')[0]; const n = sp ? (+sp.getAttributeNS(W, 'val') || +sp.getAttribute('w:val') || 1) : 1;
          const som = filhos(tcPr, 'shd')[0]; const fill = som ? (som.getAttributeNS(W, 'fill') || som.getAttribute('w:fill') || '') : '';
          if (/^[0-9A-Fa-f]{6}$/.test(fill) && fill !== 'auto') est.push('background:#' + fill);
          const tw = filhos(tcPr, 'tcW')[0]; const wv = tw ? (+tw.getAttributeNS(W, 'w') || +tw.getAttribute('w:w') || 0) : 0;
          if (wv > 0) est.push('width:' + Math.round(wv / 20) + 'pt');
          const span = n > 1 ? ` colspan="${n}"` : '';
          tds.push(`<td${span} style="${est.join(';')}">${await bloco(tc)}</td>`);
          for (let i = 1; i < n; i++) larguras.splice(0, 0); // as larguras ficam pela grelha; o colspan já cobre
        } else tds.push(`<td>${await bloco(tc)}</td>`);
      }
      trs.push(`<tr>${tds.join('')}</tr>`);
    }
    const lw = larguras.length ? `<colgroup>${larguras.map(w => `<col style="width:${w}">`).join('')}</colgroup>` : '';
    return `<table class="simples">${lw}<tbody>${trs.join('')}</tbody></table>`;
  };
  const bloco = async el => {
    let out = '';
    for (const x of Array.from(el.childNodes)) {
      if (x.localName === 'p') out += await para(x);
      else if (x.localName === 'tbl') out += await tabela(x);
      else if (x.localName === 'sdt') out += await bloco(filhos(x, 'sdtContent')[0] || x);
    }
    return out;
  };
  const corpo = xml.getElementsByTagNameNS(W, 'body')[0];
  let html = await bloco(corpo);
  // cabeçalho do documento (primeira parte de cabeçalho com conteúdo) – 2.14.2 (78)
  for (const id of Object.keys(rels)) {
    if (!/header\d*\.xml/.test(rels[id])) continue;
    const fz = await abrirRel(id); if (!fz) continue;
    try {
      const hx = new DOMParser().parseFromString(await fz.async('string'), 'application/xml');
      const h = await bloco(hx.getElementsByTagNameNS(W, 'txbxContent')[0] || hx.documentElement);
      if (h.replace(/<[^>]*>/g, '').trim()) { html = `<div class="docx-cab">${h}</div>` + html; break; }
    } catch (e) { }
  }
  return html.replace(/(<li[^>]*>.*?<\/li>)+/gs, m => `<ul>${m}</ul>`);
};

R.verFicheiro = async function (url, nome, tipo) {
  const ext = R.extensao(nome);
  const img = /^image\//.test(tipo || '') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext);
  const pdf = ext === 'pdf' || /pdf/.test(tipo || '');
  let baixar = url + (url.includes('?') ? '&' : '?') + 'baixar=1';
  let erroWeb = '';
  // 2.11 – na versão Web os ficheiros vêm da nuvem (cifrados) e abrem-se a partir de uma cópia local
  if (window.SGRH_FICHEIRO) { try { const f = await window.SGRH_FICHEIRO(url); if (f) { url = f.url; baixar = f.url; } } catch (e) { erroWeb = e.message; } }
  let corpo = '<div class="vazio">' + R.ic('loader', 'roda') + ' A abrir…</div>';
  const fecho = R.modal({ titulo: nome || 'Ficheiro', largura: 'enorme visualizador', fecharFora: true, corpo: `<div class="vis-corpo" id="vis-c">${corpo}</div>`,
    botoes: [{ l: 'Fechar', v: null }, { l: ext === 'docx' ? 'Abrir no Word' : 'Guardar uma Cópia', v: 'baixar' }] }); // 2.14.2 (78): «Abrir no Word» nos .docx
  const c = document.querySelector('#modais .fundo-modal:last-child #vis-c');
  try {
    if (erroWeb) throw new Error(erroWeb);
    if (img) c.innerHTML = `<img src="${R.esc(url)}" alt="" class="vis-img">`;
    else if (pdf) c.innerHTML = `<iframe src="${R.esc(url)}" class="vis-pdf" title="${R.esc(nome)}"></iframe>`;
    else {
      const r = await fetch(url); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'Não foi possível abrir o ficheiro.');
      const buf = await r.arrayBuffer();
      if (ext === 'docx') c.innerHTML = `<div class="vis-doc">${await R.docxParaHTML(buf)}</div>`;
      else if (['xlsx', 'xls', 'ods', 'csv'].includes(ext) && window.XLSX) {
        const wb = XLSX.read(buf, { type: 'array' });
        c.innerHTML = `<div class="vis-abas">${wb.SheetNames.map((n, i) => `<button type="button" class="btn peq ${i ? '' : 'prim'}" data-aba="${i}">${R.esc(n)}</button>`).join('')}</div><div class="vis-tab" id="vis-tab"></div>`;
        const mostrar = i => { c.querySelector('#vis-tab').innerHTML = XLSX.utils.sheet_to_html(wb.Sheets[wb.SheetNames[i]], { editable: false }).replace(/<table/, '<table class="simples"'); c.querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('prim', +b.dataset.aba === i)); };
        c.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => mostrar(+b.dataset.aba)); mostrar(0);
      } else if (['txt', 'md', 'json', 'csv', 'log', 'xml', 'html'].includes(ext) || /^text\//.test(tipo || '')) c.innerHTML = `<pre class="vis-txt">${R.esc(new TextDecoder().decode(buf).slice(0, 400000))}</pre>`;
      else if (ext === 'zip' && window.JSZip) { const z = await JSZip.loadAsync(buf); const l = Object.values(z.files).filter(f => !f.dir); c.innerHTML = `<p>Ficheiro comprimido com ${l.length} ficheiro(s):</p><ul class="vis-zip">${l.slice(0, 300).map(f => `<li>${R.ic('file', 'p')} ${R.esc(f.name)}</li>`).join('')}</ul>`; }
      else c.innerHTML = `<div class="vazio">${R.ic('file', 'p')} Este tipo de ficheiro (.${R.esc(ext)}) não tem pré-visualização. Use «Guardar uma Cópia» para o abrir no programa próprio.</div>`;
    }
  } catch (e) { c.innerHTML = `<div class="caixa-info aviso">${R.esc(e.message)}</div>`; }
  const r = await fecho;
  if (r === 'baixar') { const a = document.createElement('a'); a.href = baixar; a.download = nome || ''; document.body.appendChild(a); a.click(); a.remove(); }
};

/* Arrastar e largar ficheiros sobre um elemento */
R.zonaLargar = function (el, aoLargar, texto = 'Largue aqui os ficheiros') {
  if (!el || el._zona) return; el._zona = true; el.dataset.largar = texto;
  let n = 0;
  el.addEventListener('dragenter', e => { if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return; e.preventDefault(); n++; el.classList.add('a-largar'); });
  el.addEventListener('dragover', e => { if (el.classList.contains('a-largar')) e.preventDefault(); });
  el.addEventListener('dragleave', () => { if (--n <= 0) { n = 0; el.classList.remove('a-largar'); } });
  el.addEventListener('drop', e => { e.preventDefault(); n = 0; el.classList.remove('a-largar'); const fs = Array.from(e.dataTransfer.files || []); if (fs.length) aoLargar(fs); });
};

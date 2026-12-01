/* SGRH-Marávia 2.7 – Ver ficheiros dentro do programa (imagem, PDF, Word, Excel, texto) sem os transferir,
   e «arrastar e largar» para anexar. Autor: Alberto Adélia Manhice. */
'use strict';

R.extensao = n => (String(n || '').match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';

/* Word (.docx) → HTML simples: parágrafos, negrito, itálico, sublinhado, títulos, listas e tabelas */
R.docxParaHTML = async function (buf) {
  const zip = await JSZip.loadAsync(buf);
  const f = zip.file('word/document.xml'); if (!f) throw new Error('Ficheiro Word sem conteúdo.');
  const xml = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const filhos = (el, n) => Array.from(el.childNodes).filter(x => x.localName === n);
  const run = r => {
    const pr = filhos(r, 'rPr')[0]; let t = '';
    Array.from(r.childNodes).forEach(x => { if (x.localName === 't') t += R.esc(x.textContent); else if (x.localName === 'tab') t += '&emsp;'; else if (x.localName === 'br') t += '<br>'; });
    if (!t) return '';
    if (pr) { if (filhos(pr, 'b').length) t = `<b>${t}</b>`; if (filhos(pr, 'i').length) t = `<i>${t}</i>`; if (filhos(pr, 'u').length) t = `<u>${t}</u>`; }
    return t;
  };
  const para = p => {
    const pr = filhos(p, 'pPr')[0]; const est = pr && filhos(pr, 'pStyle')[0]; const nome = est ? est.getAttributeNS(W, 'val') || '' : '';
    const al = pr && filhos(pr, 'jc')[0]; const jc = al ? al.getAttributeNS(W, 'val') : '';
    let h = ''; Array.from(p.childNodes).forEach(x => { if (x.localName === 'r') h += run(x); else if (x.localName === 'hyperlink') filhos(x, 'r').forEach(r => h += run(r)); });
    const estilo = jc === 'center' ? ' style="text-align:center"' : jc === 'right' ? ' style="text-align:right"' : jc === 'both' ? ' style="text-align:justify"' : '';
    const m = /Heading(\d)|T[ií]tulo(\d)/i.exec(nome); if (m) { const n = Math.min(4, +(m[1] || m[2]) + 1); return `<h${n}${estilo}>${h}</h${n}>`; }
    if (pr && filhos(pr, 'numPr').length) return `<li${estilo}>${h}</li>`;
    return `<p${estilo}>${h || '&nbsp;'}</p>`;
  };
  const bloco = el => Array.from(el.childNodes).map(x => x.localName === 'p' ? para(x) : x.localName === 'tbl' ? `<table class="simples">${filhos(x, 'tr').map(tr => `<tr>${filhos(tr, 'tc').map(tc => `<td>${bloco(tc)}</td>`).join('')}</tr>`).join('')}</table>` : x.localName === 'sdt' ? bloco(filhos(x, 'sdtContent')[0] || x) : '').join('');
  const corpo = xml.getElementsByTagNameNS(W, 'body')[0];
  return bloco(corpo).replace(/(<li[^>]*>.*?<\/li>)+/gs, m => `<ul>${m}</ul>`);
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
    botoes: [{ l: 'Fechar', v: null }, { l: 'Guardar uma Cópia', v: 'baixar' }] });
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

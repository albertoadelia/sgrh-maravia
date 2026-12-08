/* SGRH-Marávia 2.14 – Bloco C e D: digitalização, reconhecimento de texto (OCR) e leitura de fichas.
   • O texto impresso é reconhecido NO APARELHO (Tesseract, português, sem Internet depois da primeira abertura).
   • A letra manual (notas e comentários das fichas) é lida pelo assistente a partir de RECORTES escolhidos
     pelo utilizador – só a grelha das notas e a zona dos comentários, sem nome, NUIT nem cabeçalho.
   • Nada é gravado sem confirmação.
   Autor: Alberto Adélia Manhice */
(function () {
  const BASE = 'vendor/tesseract/';
  const abs = p => new URL(p, location.href).href;

  /* ---------------- OCR local ---------------- */
  R.carregarTesseract = () => window.Tesseract ? Promise.resolve() : new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = BASE + 'tesseract.min.js';
    s.onload = ok; s.onerror = () => erro(new Error('Não foi possível carregar o leitor de texto (OCR).'));
    document.head.appendChild(s);
  });
  let trab = null, progAct = null;
  R.ocrTrabalhador = async function () {
    await R.carregarTesseract();
    if (!trab) trab = Tesseract.createWorker('por', 1, {
      workerPath: abs(BASE + 'worker.min.js'), corePath: abs(BASE), langPath: abs(BASE), gzip: true,
      logger: m => { if (progAct && m && typeof m.progress === 'number') progAct(m); }
    }).catch(e => { trab = null; throw new Error('O leitor de texto não arrancou: ' + (e && e.message || e)); });
    return trab;
  };
  // fila: um reconhecimento de cada vez (o trabalhador é único)
  let fila = Promise.resolve();
  R.ocrCanvas = function (cv, prog) {
    const p = fila.then(async () => { const w = await R.ocrTrabalhador(); progAct = prog || null; try { const r = await w.recognize(cv); return { texto: (r.data.text || '').trim(), confianca: r.data.confidence }; } finally { progAct = null; } });
    fila = p.catch(() => { }); return p;
  };

  R.obterBlob = async function (url) {
    if (window.SGRH_FICHEIRO) { const f = await window.SGRH_FICHEIRO(url); if (f && f.url) url = f.url; }
    const r = await fetch(url); if (!r.ok) throw new Error('Não foi possível abrir o ficheiro (' + r.status + ').');
    return r.blob();
  };

  // páginas de um PDF ou imagem como canvas (largura até «larg» px)
  // 2.14.3 (102): devolve TODAS as páginas que conseguir mostrar; uma página que falhe não derruba o
  // ficheiro – fica em «cvs.falhas» com a razão, para a interface mostrar e deixar seguir (antes,
  // uma página danificada escondia o ficheiro inteiro: «há ficheiros que nem se mostram»).
  R.paginasDeFicheiro = async function (blob, max = 8, larg = 2000) {
    const nome = blob.name || '', tipo = blob.type || '';
    const cvs = [];
    cvs.falhas = [];
    if (/pdf/.test(tipo) || /\.pdf$/i.test(nome)) {
      await R.carregarPdfJs();
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      cvs.paginasPdf = pdf.numPages;
      // 2.20.0: fichas com 7–8 páginas lêem-se TODAS; com muitas páginas reduz-se a resolução para não
      // esgotar a memória do aparelho (cada página a 2200 px ocupa ~27 MB)
      if (pdf.numPages > 8) larg = Math.min(larg, 1600);
      for (let i = 1; i <= Math.min(pdf.numPages, max); i++) {
        try {
          const pg = await pdf.getPage(i); const v0 = pg.getViewport({ scale: 1 }); const esc = Math.min(3, larg / v0.width);
          const vp = pg.getViewport({ scale: esc }); const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
          const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
          await pg.render({ canvasContext: cx, viewport: vp }).promise; cvs.push(cv);
        } catch (e) { cvs.falhas.push({ i, razao: 'A página ' + i + ' não pôde ser mostrada (' + (e && e.message || 'formato não suportado') + ').' }); }
      }
      if (!cvs.length) throw new Error(cvs.falhas.length ? cvs.falhas[0].razao : 'O PDF não tem páginas que este aparelho consiga mostrar.');
      return cvs;
    }
    try {
      const bmp = await createImageBitmap(blob);
      const esc = Math.min(1, larg / bmp.width); const cv = document.createElement('canvas');
      cv.width = Math.round(bmp.width * esc); cv.height = Math.round(bmp.height * esc);
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height);
      cvs.push(cv); return cvs;
    } catch (e) {
      throw new Error('O aparelho não conseguiu mostrar este ficheiro – formato de imagem não suportado ou ficheiro danificado (' + (e && e.message || e) + '). Grave como JPEG ou PNG e volte a anexar.');
    }
  };

  // texto de um PDF que já tem camada de texto (não precisa de OCR)
  const textoPdfDirecto = async blob => {
    try {
      await R.carregarPdfJs(); const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      let t = ''; for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) { const c = await (await pdf.getPage(i)).getTextContent(); t += c.items.map(x => x.str).join(' ') + '\n'; }
      return t.trim();
    } catch (e) { return ''; }
  };

  R.ocrFicheiro = async function (blob, prog) {
    const pdf = /pdf/.test(blob.type || '') || /\.pdf$/i.test(blob.name || '');
    if (pdf) { const t = await textoPdfDirecto(blob); if (t.replace(/\s/g, '').length > 150) return { texto: t, origem: 'texto do PDF' }; }
    const pags = await R.paginasDeFicheiro(blob, 10);
    const partes = [];
    for (let i = 0; i < pags.length; i++) {
      const r = await R.ocrCanvas(pags[i], m => prog && prog((i + (m.status === 'recognizing text' ? m.progress : 0)) / pags.length, 'Página ' + (i + 1) + ' de ' + pags.length));
      partes.push(pags.length > 1 ? '— Página ' + (i + 1) + ' —\n' + r.texto : r.texto);
    }
    return { texto: partes.join('\n\n'), origem: 'OCR' };
  };

  /* Reconhecimento do tipo de documento pelo texto */
  const TIPOS = [
    ['Ficha de avaliação', /avalia[çc][ãa]o\s+do\s+desempenho|ficha\s+de\s+classifica[çc][ãa]o|folha\s+de\s+classifica[çc][ãa]o|classifica[çc][ãa]o\s+anual/i],
    ['Bilhete de Identidade', /bilhete\s+de\s+identidade|rep[úu]blica\s+de\s+mo[çc]ambique.{0,80}identifica[çc][ãa]o\s+civil/i],
    ['NUIT', /n[úu]mero\s+[úu]nico\s+de\s+identifica[çc][ãa]o\s+tribut|\bNUIT\b.{0,40}autoridade\s+tribut/i],
    ['Certificado de habilitações', /certificado\s+de\s+habilita|diploma|certificado\s+de\s+conclus/i],
    ['Despacho de nomeação', /despacho.{0,80}nomea|[ée]\s+nomead[oa]|termo\s+de\s+posse/i],
    ['Visto do Tribunal Administrativo', /tribunal\s+administrativo.{0,120}visto|visado/i],
    ['Atestado médico', /atestado\s+m[ée]dico|junta\s+de\s+sa[úu]de/i],
    ['Declaração', /^\s*declara[çc][ãa]o\b|para\s+os\s+devidos\s+efeitos/im],
    ['Recibo de salário', /recibo\s+de\s+(pagamento|vencimento|sal[áa]rio)/i],
    ['Contrato', /contrato\s+(de\s+trabalho|administrativo|de\s+provimento)/i],
    ['Guia de marcha', /guia\s+de\s+marcha/i],
    ['Requerimento', /requerimento|excelent[íi]ssimo\s+senhor|requer\s+a\s+v\.?\s*exa/i],
  ];
  R.tipoDocumento = texto => { for (const [n, re] of TIPOS) if (re.test(texto || '')) return n; return ''; };

  // ano mais frequente (2010–2035) e modelo da ficha pelo texto impresso
  R.detectarFicha = function (texto) {
    const t = String(texto || ''); const anos = {};
    (t.match(/\b20[1-3]\d\b/g) || []).forEach(a => { if (+a >= 2010 && +a <= 2035) anos[a] = (anos[a] || 0) + 1; });
    const ano = (R.anoDoPeriodo && R.anoDoPeriodo(t)) || Object.keys(anos).sort((x, y) => anos[y] - anos[x])[0] || ''; // 2.18.0: o «Período de avaliação» manda
    let modelo = '', periodo = '';
    // 2.14.3 (102): a folha de classificação antiga (até cerca de 2018–2019, escala 0–20) tem de ser
    // encontrada – antes, «folha de classificação» caía no modelo de 200 pontos e a ficha de 2017
    // ficava sem campos. Agora: ano até 2018 (ou folha sem «200 pontos») → modelo antigo.
    if (/200\s*pontos|1\s*[ºo°]?\s*per[íi]odo.{0,40}2\s*[ºo°]?\s*per[íi]odo|trimestr|folha\s+de\s+classifica[çc][ãa]o\s+do\s+pessoal\s+docente|10\s*\/\s*2002/i.test(t)) { modelo = 'docente200'; periodo = 'três períodos lectivos'; } // 2.18.0: Resolução n.º 10/2002
    else if (/folha\s+de\s+classifica[çc][ãa]o|classifica[çc][ãa]o\s+anual\s+do\s+pessoal/i.test(t) && (!ano || +ano <= 2018)) { modelo = 'antiga'; periodo = 'anual'; }
    else if (/classifica[çc][ãa]o\s+anual|resolu[çc][ãa]o\s+n\.?\s*[ºo°]?\s*19\s*\/\s*2019|pessoal\s+docente/i.test(t)) { modelo = 'docente'; periodo = 'anual'; }
    else if (/sigedap|plano\s+individual\s+de\s+actividades|grupo\s+iv\s*\(\s*10\s*%/i.test(t) || (/ficha\s+de\s+avalia[çc][ãa]o\s+do\s+desempenho\s+individual/i.test(t) && ano && +ano < 2026)) { modelo = /direc[cç][ãa]o,?\s+chefia/i.test(t) ? 'sigedapChefia' : /apoio\s+geral/i.test(t) ? 'sigedapApoio' : 'sigedapTec'; periodo = 'anual'; }
    else if (/dire[cç][çc][ãa]o,?\s+chefia/i.test(t)) { modelo = 'direccao'; periodo = 'semestral'; }
    else if (/apoio\s+geral/i.test(t)) { modelo = 'apoio'; periodo = 'semestral'; }
    else if (/t[ée]cnico\s+e\s+administrativo|semestre/i.test(t)) { modelo = 'tecnico'; periodo = 'semestral'; }
    if (!periodo && /semestre/i.test(t)) periodo = 'semestral';
    const linha = re => { const m = t.match(re); return m ? m[1].replace(/[_.\s]{3,}.*$/, '').trim().slice(0, 80) : ''; };
    return { ano, modelo, periodo, avaliador: linha(/avaliador[^:\n]{0,40}:\s*([^\n]{3,})/i), funcao: linha(/fun[çc][ãa]o\s+(?:do\s+avaliador)?\s*:\s*([^\n]{3,})/i) };
  };

  /* OCR em fundo depois de anexar uma digitalização */
  R.ocrAnexoEmFundo = async function (d, fic) {
    try {
      const r = await R.ocrFicheiro(fic);
      const tipo = R.tipoDocumento(r.texto);
      const o = await R.api('/api/anexos/' + d.id + '/texto', { method: 'POST', corpo: { texto: r.texto, tipo } });
      const x = R.porId('anexos', d.id); if (x) Object.assign(x, { textoOCR: r.texto.slice(0, 30000), tipoDetectado: tipo, ocrEm: o.ocrEm });
      if (r.texto.trim()) R.aviso('Texto reconhecido em «' + (d.nomeOriginal || 'documento') + '»' + (tipo ? ' – parece ser: ' + tipo + (d.categoria && d.categoria !== tipo ? ' (anexado como ' + d.categoria + ')' : '') : '') + '.', 'ok');
    } catch (e) { console.warn('OCR', e); }
  };
  const env0 = R.enviarFicheiro;
  R.enviarFicheiro = async function (url, campos) {
    const d = await env0.apply(this, arguments);
    try {
      const f = campos && campos.ficheiro;
      if (/\/api\/anexos\/[^/]+$/.test(url) && d && d.id && f && f.size && (/pdf|image\//.test(f.type || '') || /\.(pdf|jpe?g|png|webp)$/i.test(f.name || '')) && campos.categoria !== 'Fotografia' && !campos.semOCR)
        setTimeout(() => R.ocrAnexoEmFundo(d, f), 100);
    } catch (e) { /* o anexo já está gravado */ }
    return d;
  };

  /* ---------------- PDF mínimo a partir de JPEG ---------------- */
  R.pdfDeJpegs = async function (paginas) { // [{jpeg: Uint8Array, w, h}] – página A4 ajustada à imagem
    const enc = new TextEncoder(); const partes = []; let pos = 0; const offs = [];
    const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); pos += b.length; };
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const n = paginas.length; // objectos: 1 catálogo, 2 páginas, depois 3 por página (página, imagem, conteúdo)
    const obj = (i, corpo) => { offs[i] = pos; add(i + ' 0 obj\n'); corpo(); add('\nendobj\n'); };
    obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => add('<< /Type /Pages /Count ' + n + ' /Kids [' + paginas.map((_, k) => (3 + k * 3) + ' 0 R').join(' ') + '] >>'));
    paginas.forEach((p, k) => {
      const ip = 3 + k * 3, ii = ip + 1, ic = ip + 2;
      const A4w = 595.28, A4h = 841.89; const ret = p.w > p.h; const pw = ret ? A4h : A4w, ph = ret ? A4w : A4h;
      const e = Math.min(pw / p.w, ph / p.h); const dw = p.w * e, dh = p.h * e, dx = (pw - dw) / 2, dy = (ph - dh) / 2;
      const cont = 'q ' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' + dx.toFixed(2) + ' ' + dy.toFixed(2) + ' cm /Im' + k + ' Do Q';
      obj(ip, () => add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw.toFixed(2) + ' ' + ph.toFixed(2) + '] /Resources << /XObject << /Im' + k + ' ' + ii + ' 0 R >> >> /Contents ' + ic + ' 0 R >>'));
      obj(ii, () => { add('<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n'); add(p.jpeg); add('\nendstream'); });
      obj(ic, () => add('<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream'));
    });
    const total = 3 + n * 3; const xref = pos;
    add('xref\n0 ' + total + '\n0000000000 65535 f \n'); for (let i = 1; i < total; i++) add(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
    add('trailer\n<< /Size ' + total + ' /Root 1 0 R /Info << /Author (Alberto Adelia Manhice) /Producer (SGRH-Maravia) /Title (Documento digitalizado) >> >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(partes, { type: 'application/pdf' });
  };

  /* ---------------- Tratamento de imagem ---------------- */
  const realcar = cv => { // tons de cinzento + esticar o contraste (2% / 98%)
    const cx = cv.getContext('2d'); const im = cx.getImageData(0, 0, cv.width, cv.height); const d = im.data; const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) { const y = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = y; hist[y]++; }
    const tot = d.length / 4; let a = 0, lo = 0, hi = 255; for (let v = 0; v < 256; v++) { a += hist[v]; if (a > tot * 0.02) { lo = v; break; } }
    a = 0; for (let v = 255; v >= 0; v--) { a += hist[v]; if (a > tot * 0.02) { hi = v; break; } }
    const esc = 255 / Math.max(1, hi - lo);
    for (let i = 0; i < d.length; i += 4) { const y = Math.max(0, Math.min(255, (d[i] - lo) * esc)); d[i] = d[i + 1] = d[i + 2] = y; }
    cx.putImageData(im, 0, 0); return cv;
  };
  const transformar = (orig, p) => { // p: {rot (graus, múltiplos de 90), incl (graus finos), corte {x,y,w,h} em fracção, realce}
    const r = ((p.rot % 360) + 360) % 360; const sw = r % 180 ? orig.height : orig.width, sh = r % 180 ? orig.width : orig.height;
    let cv = document.createElement('canvas'); cv.width = sw; cv.height = sh; let cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, sw, sh);
    cx.translate(sw / 2, sh / 2); cx.rotate((r + (p.incl || 0)) * Math.PI / 180); cx.drawImage(orig, -orig.width / 2, -orig.height / 2);
    if (p.corte) { const c = p.corte; const n = document.createElement('canvas'); n.width = Math.max(1, Math.round(c.w * sw)); n.height = Math.max(1, Math.round(c.h * sh)); n.getContext('2d').drawImage(cv, -Math.round(c.x * sw), -Math.round(c.y * sh)); cv = n; }
    if (p.realce) realcar(cv);
    return cv;
  };
  const reduzir = (cv, lim) => { if (cv.width <= lim && cv.height <= lim) return cv; const e = lim / Math.max(cv.width, cv.height); const n = document.createElement('canvas'); n.width = Math.round(cv.width * e); n.height = Math.round(cv.height * e); const cx = n.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(cv, 0, 0, n.width, n.height); return n; };
  const jpeg = (cv, q = 0.85) => new Promise(ok => cv.toBlob(ok, 'image/jpeg', q));

  // escolha de um rectângulo sobre uma imagem (rato ou dedo); devolve {x,y,w,h} em fracção ou null
  const escolherRect = (host, cv, cor = '#1565c0') => new Promise(fim => {
    host.innerHTML = ''; const caixa = document.createElement('div'); caixa.className = 'dig-sel';
    const img = document.createElement('canvas'); const e = Math.min(1, (host.clientWidth || 700) / cv.width, 560 / cv.height);
    img.width = Math.round(cv.width * e); img.height = Math.round(cv.height * e); img.getContext('2d').drawImage(cv, 0, 0, img.width, img.height);
    const r = document.createElement('div'); r.className = 'dig-rect'; r.style.borderColor = cor; caixa.append(img, r); host.append(caixa);
    let ini = null, rect = null;
    const ponto = ev => { const b = img.getBoundingClientRect(); const t = ev.touches ? ev.touches[0] : ev; return { x: Math.max(0, Math.min(b.width, t.clientX - b.left)) / b.width, y: Math.max(0, Math.min(b.height, t.clientY - b.top)) / b.height }; };
    const desenhar = () => { if (!rect) { r.style.display = 'none'; return; } Object.assign(r.style, { display: 'block', left: rect.x * 100 + '%', top: rect.y * 100 + '%', width: rect.w * 100 + '%', height: rect.h * 100 + '%' }); };
    const mover = ev => { if (!ini) return; ev.preventDefault(); const p = ponto(ev); rect = { x: Math.min(ini.x, p.x), y: Math.min(ini.y, p.y), w: Math.abs(p.x - ini.x), h: Math.abs(p.y - ini.y) }; desenhar(); };
    const soltar = () => { if (!ini) return; ini = null; if (rect && (rect.w < 0.02 || rect.h < 0.02)) rect = null; desenhar(); };
    img.addEventListener('mousedown', ev => { ini = ponto(ev); rect = null; });
    img.addEventListener('touchstart', ev => { ini = ponto(ev); rect = null; }, { passive: true });
    window.addEventListener('mousemove', mover); window.addEventListener('touchmove', mover, { passive: false });
    window.addEventListener('mouseup', soltar); window.addEventListener('touchend', soltar);
    host.obterRect = () => rect; host.definirRect = v => { rect = v; desenhar(); };
    host.limpar = () => { window.removeEventListener('mousemove', mover); window.removeEventListener('touchmove', mover); window.removeEventListener('mouseup', soltar); window.removeEventListener('touchend', soltar); };
    fim(host);
  });

  /* ---------------- C1: Digitalizar (câmara do telemóvel ou imagens) ---------------- */
  R.digitalizar = function (opc = {}) {
    const pags = []; // {orig, rot, incl, corte, realce}
    return R.modal({
      titulo: opc.titulo || 'Digitalizar Documento', largura: 'mlargo', corpo: `
      <p class="mudo" style="margin-top:0">Fotografe cada página com boa luz, de cima e sem sombras. Depois pode rodar, endireitar, cortar e realçar. No fim é criado um PDF com todas as páginas.</p>
      <div class="accoes" style="justify-content:flex-start;flex-wrap:wrap;gap:8px">
        <label class="btn prim" style="cursor:pointer">${R.ic('camera')} Fotografar Página<input type="file" accept="image/*" capture="environment" id="dg-cam" hidden></label>
        <label class="btn" style="cursor:pointer">${R.ic('image')} Escolher Imagens<input type="file" accept="image/*" multiple id="dg-img" hidden></label></div>
      <div id="dg-lista" class="dig-lista"></div><div id="dg-ed" class="dig-ed" hidden></div>`,
      aoAbrir: m => {
        const lista = m.querySelector('#dg-lista'), ed = m.querySelector('#dg-ed');
        const miniatura = p => { const cv = reduzir(transformar(p.orig, p), 260); return cv.toDataURL('image/jpeg', 0.7); };
        const mostrar = () => {
          lista.innerHTML = pags.length ? pags.map((p, i) => `<div class="dig-pag"><img src="${miniatura(p)}" alt=""><div class="dig-bts"><b>${i + 1}</b>
            <button class="btn peq" data-a="rot" data-i="${i}" title="Rodar 90°">${R.ic('rotate-cw')}</button>
            <button class="btn peq" data-a="cortar" data-i="${i}" title="Cortar e endireitar">${R.ic('crop')}</button>
            <button class="btn peq ${p.realce ? 'prim' : ''}" data-a="realce" data-i="${i}" title="Realçar (preto e branco, mais contraste)">${R.ic('wand-sparkles')}</button>
            ${i ? `<button class="btn peq" data-a="sobe" data-i="${i}" title="Passar para antes">↑</button>` : ''}
            <button class="btn peq perigo" data-a="tirar" data-i="${i}" title="Retirar">${R.ic('trash-2')}</button></div></div>`).join('') : '<div class="vazio">Ainda sem páginas.</div>';
          R.iconizar(lista);
          lista.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
            const i = +b.dataset.i, p = pags[i];
            if (b.dataset.a === 'rot') p.rot = (p.rot + 90) % 360;
            if (b.dataset.a === 'realce') p.realce = !p.realce;
            if (b.dataset.a === 'tirar') pags.splice(i, 1);
            if (b.dataset.a === 'sobe') { pags.splice(i, 1); pags.splice(i - 1, 0, p); }
            if (b.dataset.a === 'cortar') return cortar(p);
            mostrar();
          });
        };
        const cortar = async p => {
          ed.hidden = false; lista.hidden = true;
          const base = () => transformar(p.orig, { rot: p.rot, incl: p.incl || 0 });
          ed.innerHTML = `<p class="mudo">Arraste sobre a imagem para marcar a parte a guardar. Use a régua para endireitar.</p><div id="dg-area"></div>
            <div class="form"><div class="campo w4"><label>Endireitar (graus)</label><input type="range" min="-10" max="10" step="0.5" value="${p.incl || 0}" id="dg-incl"></div>
            <div class="campo w2" style="align-self:end;display:flex;gap:6px"><button class="btn" id="dg-cancel">Cancelar</button><button class="btn prim" id="dg-ok">Aplicar</button></div></div>`;
          const area = ed.querySelector('#dg-area'); let h = await escolherRect(area, base()); if (p.corte) h.definirRect(p.corte);
          ed.querySelector('#dg-incl').oninput = async e => { p.incl = +e.target.value; const r0 = h.obterRect(); h.limpar(); h = await escolherRect(area, base()); h.definirRect(r0); };
          const sair = () => { h.limpar(); ed.hidden = true; lista.hidden = false; mostrar(); };
          ed.querySelector('#dg-cancel').onclick = sair;
          ed.querySelector('#dg-ok').onclick = () => { p.corte = h.obterRect(); sair(); };
        };
        const juntar = async fs => { for (const f of fs) { try { const bmp = await createImageBitmap(f); const cv = document.createElement('canvas'); const e = Math.min(1, 3000 / Math.max(bmp.width, bmp.height)); cv.width = Math.round(bmp.width * e); cv.height = Math.round(bmp.height * e); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); pags.push({ orig: cv, rot: 0, incl: 0, corte: null, realce: false }); } catch (e) { R.aviso('Imagem ilegível: ' + f.name, 'erro'); } } mostrar(); };
        m.querySelector('#dg-cam').onchange = e => { juntar([...e.target.files]); e.target.value = ''; };
        m.querySelector('#dg-img').onchange = e => { juntar([...e.target.files]); e.target.value = ''; };
        mostrar();
      },
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Criar o PDF', cls: 'prim', acc: async () => {
        if (!pags.length) { R.aviso('Fotografe ou escolha pelo menos uma página.', 'erro'); return false; }
        const out = [];
        for (const p of pags) { const cv = reduzir(transformar(p.orig, p), 2339); const b = await jpeg(cv, 0.85); out.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: cv.width, h: cv.height }); }
        const pdf = await R.pdfDeJpegs(out);
        const nome = (opc.nome || 'Digitalizacao') + '-' + R.agoraISO().slice(0, 16).replace(/[-:T]/g, '') + '.pdf';
        return new File([pdf], nome, { type: 'application/pdf', lastModified: Date.now() });
      } }]
    }).then(r => (r instanceof File ? r : null));
  };

  /* ---------------- C1: zona para largar ficheiros e botão Digitalizar junto de cada campo de ficheiro ---------------- */
  const porFicheiros = (inp, files) => {
    const dt = new DataTransfer(); [...files].slice(0, inp.multiple ? 50 : 1).forEach(f => dt.items.add(f));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const aceita = (inp, f) => { const a = (inp.accept || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean); if (!a.length) return true; const n = (f.name || '').toLowerCase(), t = (f.type || '').toLowerCase(); return a.some(x => x.startsWith('.') ? n.endsWith(x) : x.endsWith('/*') ? t.startsWith(x.slice(0, -1)) : t === x); };
  const podeDigitalizar = inp => { const a = (inp.accept || '').toLowerCase(); return !a || /pdf|image/.test(a); };
  // 2.14.3 (105): campos de ficheiro que entraram escondidos (ficha em cache, separador inactivo,
  // conteúdo construído antes de mostrar) ficam numa lista de pendentes e são conferidos de novo,
  // de 2,5 em 2,5 s, até ficarem visíveis – antes ficavam SEM a zona de arrasto para sempre.
  // Os campos de facto escondidos à mão (dataset.semZona, dig-ed, dg-cam/dg-img) continuam de fora.
  const pendentesZona = new Set();
  let relogioZona = null;
  const conferirPendentes = () => {
    pendentesZona.forEach(inp => {
      if (!inp.isConnected || inp.dataset.zona || inp.dataset.semZona != null || inp.hidden || inp.closest('.dig-lista,.modal .dig-ed')) { pendentesZona.delete(inp); return; }
      if (inp.offsetParent) { pendentesZona.delete(inp); melhorar(inp); }
    });
    if (!pendentesZona.size && relogioZona) { clearInterval(relogioZona); relogioZona = null; }
  };
    const melhorar = inp => {
    // 2.14.1 (pedido 5): os campos escondidos (guardados no formulário para a escolha) não têm moldura de arrasto
    if (inp.dataset.zona || inp.dataset.semZona != null || !inp.offsetParent || inp.hidden || inp.closest('.dig-lista,.modal .dig-ed') || inp.id === 'dg-cam' || inp.id === 'dg-img') {
      if (!inp.dataset.zona && inp.dataset.semZona == null && !inp.hidden && !inp.closest('.dig-lista,.modal .dig-ed') && inp.id !== 'dg-cam' && inp.id !== 'dg-img') {
        pendentesZona.add(inp);
        if (!relogioZona) relogioZona = setInterval(conferirPendentes, 2500);
      }
      return;
    }
    inp.dataset.zona = '1';
    const alvo = inp.closest('label') || inp;
    // 2.14.1 (pedido 33): um só controlo em português, no lugar do nativo «Choose File / No file chosen»
    inp.classList.add('fich-oculto');
    const dica = document.createElement('span'); dica.className = 'zona-larg campo-ficheiro';
    // 2.14.2 (81): as opções dependem do tipo aceite, numa linha arrumada – Digitalizar só para
    // documentos em papel (imagem ou PDF); Colar só quando o campo aceita imagens; cópias
    // (.sgrhbak), chaves (.key), .zip, folhas de cálculo e outros tipos fechados ficam SÓ com
    // Escolher e arrastar (antes: «Restaurar a Partir de Ficheiro» mostrava Colar e
    // «Carregar Subfolhas» mostrava Câmara/Digitalizar e Colar).
    const fechado = /\.(sgrhbak|key|zip|txt|xlsx?|xlsm|csv|ods|db|json)\b/i.test(inp.accept || '');
    const podeCam = !fechado && podeDigitalizar(inp); // documentos em papel: imagem ou PDF
    const podeColar = !fechado && (/image/i.test(inp.accept || '') || !inp.accept);
    const btnCam = podeCam ? ` <button type="button" class="ligacao-btn" data-a="digitalizar">${R.ic('scan-line', 'p')} Câmara / Digitalizar</button>` : '';
    // 2.14.3 (113): «Colar» passou a «Colar Imagem», com uma explicação curta – o utilizador
    // já não se pergunta para que serve: traz uma imagem copiada para a área de transferência.
    const btnColar = podeColar ? ` <button type="button" class="ligacao-btn" data-a="colar" title="Colar Imagem: traz uma imagem copiada para a área de transferência (Ctrl+V) e anexa-a como ficheiro">${R.ic('clipboard', 'p')} Colar Imagem</button>` : '';
    const dicaTxt = podeCam && podeColar ? 'Arraste os ficheiros para aqui, escolha-os, fotografie-os ou cole uma imagem' : podeCam ? 'Arraste o ficheiro para aqui, escolha-o ou digitalize-o' : 'Arraste o ficheiro para aqui ou escolha-o';
    // 2.18.0: três botões grandes, cada um com uma linha que diz para que serve (antes: ligações pequenas numa linha)
    const tile = (a, ic, t, d, extra = '') => `<button type="button" class="ligacao-btn anx-tile" data-a="${a}" ${extra}><span class="anx-ic">${R.ic(ic, 'p')}</span><span class="anx-t">${t}</span><span class="anx-d">${d}</span></button>`;
    dica.classList.add('anx-v2');
    dica.innerHTML = `<span class="zona-txt">${R.ic('paperclip', 'p')} ${podeCam || podeColar ? 'Junte o ficheiro de uma destas formas – ou arraste-o para aqui' : 'Escolha o ficheiro – ou arraste-o para aqui'}</span>
      <span class="anx-tiles">${tile('escolher', 'folder-open', 'Escolher ficheiro', 'Do computador ou do telemóvel')}${podeCam ? tile('digitalizar', 'scan-line', 'Fotografar ou digitalizar', 'Para folhas em papel') : ''}${podeColar ? tile('colar', 'clipboard', 'Colar imagem', 'Imagem copiada (Ctrl+V)', 'title="Traz uma imagem copiada para a área de transferência e anexa-a como ficheiro"') : ''}</span>`;
    void btnCam; void btnColar; void dicaTxt;
    alvo.insertAdjacentElement('afterend', dica);
    const zonas = [alvo, dica];
    zonas.forEach(z => {
      z.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); e.stopPropagation(); dica.classList.add('activa'); } });
      z.addEventListener('dragleave', () => dica.classList.remove('activa'));
      z.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); dica.classList.remove('activa'); const fs = [...e.dataTransfer.files].filter(f => aceita(inp, f)); if (!fs.length) return R.aviso('Este campo não aceita esse tipo de ficheiro.', 'erro'); porFicheiros(inp, fs); });
    });
    dica.querySelectorAll('button').forEach(b => b.onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      const a = b.dataset.a;
      if (a === 'escolher') return inp.click();
      if (a === 'digitalizar') { /* 2.15.0 (0.6): para «Fotografia» ou campos só de imagem, a digitalização sai em JPEG */ const zona = inp.closest('.fundo-modal, .cartao, form') || document; const cat = zona.querySelector('#up-cat'); const soImg = /^image\//.test(inp.accept || '') || (cat && cat.value === 'Fotografia'); const f = await R.digitalizar({ nome: soImg ? 'Fotografia' : 'Digitalizacao', formato: soImg ? 'jpg' : 'pdf' }); if (f) porFicheiros(inp, [f]); return; }
      if (a === 'colar') {
        try {
          const itens = await navigator.clipboard.read();
          const fs = [];
          for (const it of itens) { const tp = it.types.find(x => /^image\/|^application\/pdf/.test(x)); if (tp) { const bl = await it.getType(tp); fs.push(new File([bl], tp.startsWith('image/') ? 'colado.png' : 'colado.pdf', { type: tp })); } }
          if (!fs.length) return R.aviso('Não há ficheiro na área de transferência; copie a imagem ou o PDF primeiro.', 'aviso');
          porFicheiros(inp, fs.filter(f => aceita(inp, f)));
        } catch (err) { R.aviso('O navegador não deu acesso à área de transferência; use Escolher ou arraste.', 'aviso'); }
      }
    });
    // 2.14.1 (pedido 33): depois de escolher, mostra o nome, o tamanho, uma miniatura e ✕ para trocar
    const pintarEscolhido = () => {
      const antigo = dica.querySelector('.fich-escolhido'); if (antigo) antigo.remove();
      const f = inp.files && inp.files[0]; if (!f) { dica.classList.remove('com-escolhido'); return; }
      dica.classList.add('com-escolhido');
      const chip = document.createElement('span'); chip.className = 'fich-escolhido';
      const mini = /^image\//.test(f.type) ? `<img src="${URL.createObjectURL(f)}" alt="">` : R.ic('file-text', 'p');
      chip.innerHTML = `${mini}<span><b>${R.esc(f.name)}</b> <small>${R.tamFicheiro ? R.tamFicheiro(f.size) : f.size + ' bytes'}</small></span><button type="button" class="ligacao-btn" title="Trocar o ficheiro">✕</button>`;
      chip.querySelector('button').onclick = ev => { ev.preventDefault(); inp.value = ''; inp.dispatchEvent(new Event('change', { bubbles: true })); };
      dica.appendChild(chip);
    };
    inp.addEventListener('change', pintarEscolhido); pintarEscolhido();
  };
  const varrer = raiz => (raiz.querySelectorAll ? raiz.querySelectorAll('input[type=file]') : []).forEach(melhorar);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches('input[type=file]')) melhorar(n); else varrer(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => varrer(document));
  // largar fora de um campo: usa o único campo de ficheiro visível, se houver só um
  document.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault();
    const vis = [...document.querySelectorAll('input[type=file][data-zona]')].filter(i => { const a = i.closest('label') || i; return a.offsetParent !== null || (i.nextElementSibling && i.nextElementSibling.offsetParent !== null); });
    const cand = vis.filter(i => [...e.dataTransfer.files].some(f => aceita(i, f)));
    if (cand.length === 1) porFicheiros(cand[0], [...e.dataTransfer.files].filter(f => aceita(cand[0], f)));
    else R.aviso(cand.length ? 'Largue o ficheiro sobre o campo certo (há vários nesta página).' : 'Não há nesta página um campo que aceite este ficheiro.', 'erro');
  });

  /* ---------------- D: leitura de fichas de avaliação ---------------- */
  const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const jsonDe = t => { const s = String(t || '').replace(/```(?:json)?/gi, ''); const i = s.indexOf('{'), j = s.lastIndexOf('}'); if (i < 0 || j < i) throw new Error('O assistente não devolveu dados legíveis.'); return JSON.parse(s.slice(i, j + 1)); };
  const recorte = async (cv, rect) => { const n = document.createElement('canvas'); n.width = Math.max(1, Math.round(rect.w * cv.width)); n.height = Math.max(1, Math.round(rect.h * cv.height)); n.getContext('2d').drawImage(cv, -Math.round(rect.x * cv.width), -Math.round(rect.y * cv.height)); const r = reduzir(n, 1800); return b64(await jpeg(r, 0.88)); };
  const perguntarRecorte = async (pergunta, imagem) => { const o = await R.api('/api/assistente', { method: 'POST', corpo: { semHistorico: true, pergunta, imagem, mime: 'image/jpeg', pagina: 'Leitura de ficha' } }); return { dados: jsonDe(o.resposta), quando: o.quando }; };

  // modelo: { chave:'tecnico'|'direccao'|'apoio'|'docente'|'docente200', periodos:['s1','s2'] | ['s1'] | ['p1','p2','p3'], criterios:[{k, t, max}] }
  R.modeloLeitura = function (cat) {
    if (cat === 'docente200') return { chave: cat, periodos: ['p1', 'p2', 'p3'], rotPer: ['1º período', '2º período', '3º período'], criterios: R.IND_200.map((x, i) => ({ k: String(i), t: x.t, max: R.MAX_200[i], op: x.op.map(o => o[0]) })) };
    const def = R.SAD[cat] || R.SAD.tecnico; const crit = []; def.grupos.forEach((g, gi) => g.c.forEach((c, ci) => crit.push({ k: gi + '-' + ci, t: c, max: 20 })));
    return def.anual ? { chave: cat, periodos: ['s1'], rotPer: ['Classificação anual'], criterios: crit } : { chave: cat, periodos: ['s1', 's2'], rotPer: ['I semestre', 'II semestre'], criterios: crit };
  };

  /* Abre a ficha anexada, deixa escolher o MODELO da ficha (102), marca a grelha e os comentários
     sobre as MINIATURAS de todas as páginas e devolve os valores confirmados.
     ctx: { anexo, categoria, ano } → resolve com { categoria, ano, notas: {periodo: {k: v}}, campos: {...}, anexoOrigem } ou null */
  R.lerFichaAnexada = async function (ctx) {
    const blob = await R.obterBlob('/anexos/' + ctx.anexo.ficheiro);
    if (!blob.name) try { Object.defineProperty(blob, 'name', { value: ctx.anexo.nomeOriginal || ctx.anexo.ficheiro }); } catch (e) { }
    R.aviso('A preparar a ficha…');
    const pags = await R.paginasDeFicheiro(blob, 20, 2200); // 2.20.0: todas as páginas (antes só 4)
    if (pags.paginasPdf > 20) R.aviso(`O PDF tem ${pags.paginasPdf} páginas; lêem-se as primeiras 20.`, 'aviso');
    // 2.14.3 (102): ANTES da leitura, o utilizador escolhe o modelo da ficha (a proposta por omissão
    // depende do ANO AVALIADO e da carreira, não da data de hoje) – resolve «não encontrou campos
    // para a classificação 2017»: com o modelo antigo escolhido, os campos dessa ficha existem.
    const esc = await R.escolherModeloFicha({ anexo: ctx.anexo, f: R.porId('funcionarios', ctx.anexo.funcionarioId), ano: ctx.ano || '' });
    if (!esc) return null;
    ctx = Object.assign({}, ctx, { ano: esc.ano, soAnual: esc.soAnual, modeloEscolhido: esc.modelo });
    let det = { ano: '', modelo: '', periodo: '', avaliador: '', funcao: '' };
    const textoPrev = ctx.anexo.textoOCR || '';
    const zonas = []; // {pag, tipo:'grelha'|'comentarios', rect}
    let pagAct = 0, tipoAct = 'grelha';
    const passo1 = await R.modal({
      titulo: 'Ler a Ficha Anexada – ' + (ctx.anexo.nomeOriginal || 'ficha'), largura: 'mlargo', corpo: `
        <div class="caixa-info" id="lf-det">${R.ic('scan-text', 'p')} Modelo escolhido: <b>${R.esc((R.SAD[esc.cat] || {}).nome || R.esc(esc.cat))}</b> · ano avaliado <b>${R.esc(esc.ano)}</b>. A reconhecer o texto impresso para confirmar…</div>
        ${pags.falhas && pags.falhas.length ? `<div class="caixa-info aviso">${pags.falhas.map(x => R.esc(x.razao)).join('<br>')} O resto do ficheiro pode ser lido normalmente.</div>` : ''}
        <p style="margin:8px 0">1. Escolha <b>o que vai marcar</b> e arraste um rectângulo sobre a imagem. Marque <b>só a grelha das notas</b> e, se quiser, <b>a zona dos comentários e recomendações</b>. O nome, o NUIT e o cabeçalho <b>não</b> saem do aparelho – só os recortes marcados são lidos pelo assistente.</p>
        <div class="accoes" style="justify-content:flex-start;gap:6px;flex-wrap:wrap">
          <button class="btn prim" data-t="grelha">${R.ic('badge-check')} Grelha das notas</button><button class="btn" data-t="comentarios">${R.ic('scan-text')} Comentários e recomendações</button>
          <button class="btn" id="lf-add">＋ Guardar esta marca</button>
          <button class="btn" id="lf-tudo" title="Envia as páginas inteiras ao assistente, incluindo o nome do funcionário">${R.ic('layers', 'p')} Ler a ficha inteira</button></div>
        <div id="lf-thumbs" style="display:flex;gap:6px;overflow-x:auto;margin:8px 0;padding:4px;background:rgba(0,0,0,.04);border-radius:8px"></div>
        <div id="lf-marcas" class="mudo" style="margin:6px 0"></div><div id="lf-area" class="dig-area"></div>`,
      aoAbrir: async m => {
        const area = m.querySelector('#lf-area'); let h = await escolherRect(area, pags[0]);
        // 2.14.3 (102): miniaturas de TODAS as páginas – o utilizador vê o ficheiro inteiro e escolhe
        // a página com um clique (antes, páginas além da primeira ficavam escondidas num select).
        const pintarThumbs = () => {
          const tr = m.querySelector('#lf-thumbs'); if (!tr) return;
          tr.innerHTML = '';
          pags.forEach((cv, i) => {
            const t = document.createElement('canvas'); t.width = 110; t.height = Math.max(28, Math.round(110 * cv.height / cv.width));
            const tx = t.getContext('2d'); tx.fillStyle = '#fff'; tx.fillRect(0, 0, t.width, t.height); tx.drawImage(cv, 0, 0, t.width, t.height);
            const b = document.createElement('button'); b.type = 'button'; b.className = 'lf-thumb' + (i === pagAct ? ' prim' : '');
            b.style.cssText = 'border:2px solid ' + (i === pagAct ? 'var(--prim,#1565c0)' : 'transparent') + ';border-radius:6px;padding:2px;cursor:pointer;background:rgba(0,0,0,.06)';
            b.appendChild(t);
            const l = document.createElement('div'); l.style.cssText = 'font-size:9pt;text-align:center'; l.textContent = 'p. ' + (i + 1);
            b.appendChild(l);
            b.onclick = async () => { pagAct = i; pintarThumbs(); h.limpar(); h = await escolherRect(area, pags[pagAct], tipoAct === 'grelha' ? '#1565c0' : '#2e7d32'); };
            tr.appendChild(b);
          });
        };
        pintarThumbs();
        const marcas = () => { m.querySelector('#lf-marcas').innerHTML = zonas.length ? 'Marcas: ' + zonas.map((z, i) => `<span class="etiqueta ${z.tipo === 'grelha' ? 'azul' : z.tipo === 'pagina' ? 'laranja' : 'verde'}">${z.tipo === 'grelha' ? 'Grelha' : z.tipo === 'pagina' ? 'Página inteira' : 'Comentários'} · p. ${z.pag + 1} <a href="#" data-rz="${i}">✕</a></span>`).join(' ') : 'Ainda sem marcas.'; m.querySelectorAll('[data-rz]').forEach(a => a.onclick = e => { e.preventDefault(); zonas.splice(+a.dataset.rz, 1); marcas(); }); };
        m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tipoAct = b.dataset.t; m.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('prim', x === b)); h.limpar(); escolherRect(area, pags[pagAct], tipoAct === 'grelha' ? '#1565c0' : '#2e7d32').then(x => h = x); });
        // 2.18.0: ler TUDO – notas, comentários, recomendações, assinaturas e homologação, página a página
        m.querySelector('#lf-tudo').onclick = async () => {
          const ok = await R.confirmar('As páginas inteiras vão ao assistente (Google), incluindo o nome e a identificação do avaliado. Só o texto lido volta ao programa e nada é gravado sem a sua confirmação. Continuar?', 'Ler a ficha inteira');
          if (!ok) return;
          zonas.splice(0, zonas.length); pags.forEach((cv, i) => zonas.push({ pag: i, tipo: 'pagina', rect: { x: 0, y: 0, w: 1, h: 1 } })); marcas();
          R.aviso('Marcadas as ' + pags.length + ' página(s). Carregue em «Ler as Marcas».', 'ok');
        };
        m.querySelector('#lf-add').onclick = () => { const r = h.obterRect(); if (!r) return R.aviso('Arraste primeiro um rectângulo sobre a imagem.', 'erro'); zonas.push({ pag: pagAct, tipo: tipoAct, rect: r }); h.definirRect(null); marcas(); };
        marcas();
        try {
          const t = textoPrev || (await R.ocrCanvas(pags[0])).texto;
          det = R.detectarFicha(t);
          const dif = det.modelo && det.modelo !== esc.modelo ? ` · o texto impresso parece de outro modelo (<b>${R.esc((R.MODELOS_FICHA[det.modelo] || {}).nome || (R.SAD[det.modelo] || {}).nome || det.modelo)}</b>) – se for esse, cancele e escolha-o antes de ler` : '';
          m.querySelector('#lf-det').innerHTML = `${R.ic('scan-text', 'p')} Modelo escolhido: <b>${R.esc((R.SAD[esc.cat] || {}).nome || esc.cat)}</b>${det.periodo ? ' · ' + R.esc(det.periodo) : ''}${det.ano ? ' · ano lido <b>' + det.ano + '</b>' : ''}${dif}. Marque a grelha e confirme no passo seguinte.`;
        } catch (e) { m.querySelector('#lf-det').textContent = 'O texto impresso não foi reconhecido (' + e.message + '). Pode continuar – o modelo escolhido vale para a leitura.'; }
        m._limpar = () => h.limpar();
      },
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Ler as Marcas', cls: 'prim', acc: m => { if (!zonas.some(z => z.tipo === 'grelha' || z.tipo === 'pagina')) { R.aviso('Marque a grelha das notas (e carregue em «Guardar esta marca») ou use «Ler a ficha inteira».', 'erro'); return false; } m._limpar && m._limpar(); return true; } }]
    });
    if (!passo1) return null;
    let cat = esc.cat; // 2.14.3 (102): o modelo é o ESCOLHIDO pelo utilizador; o OCR só avisa, não manda
    if (ctx.so200) cat = 'docente200'; else if (cat === 'docente200' && !ctx.aceita200 && esc.modelo !== 'docente2002') cat = ctx.categoria || cat; // 2.18.0: escolhida a folha de 2002, fica
    const mod = R.modeloLeitura(cat); if (ctx.soAnual && mod.periodos.length === 2) { mod.periodos = ['s1']; mod.rotPer = ['Classificação anual']; }
    // leitura pelo assistente
    const notas = {}; mod.periodos.forEach(p => notas[p] = {}); const campos = {}; let quando = '';
    // 2.18.0: campos de texto conforme o modelo – fichas anuais do SIGEDAP têm comentários gerais do avaliado e
    // do avaliador e recomendações; a folha de 2002 tem observações e despacho
    const anualSig = !!(R.SAD[cat] || {}).anual && cat !== 'docente200';
    const textos = cat === 'docente200' ? [['observacoes', 'Observações'], ['despacho', 'Despacho']]
      : anualSig ? [['comAvd1', 'Comentários gerais do avaliado'], ['comAval1', 'Comentários gerais do avaliador'], ['recomendacoes', 'Recomendações para a melhoria do desempenho']]
      : [['comAval1', 'Comentários do avaliador – I semestre'], ['comAvd1', 'Comentários do avaliado – I semestre'], ['comAval2', 'Comentários do avaliador – II semestre'], ['comAvd2', 'Comentários do avaliado – II semestre'], ['reconhecimento', 'Reconhecimento do desempenho'], ['necessidadesFormacao', 'Necessidades de formação'], ['recomendacoes', 'Recomendações']];
    // 2.20.0: as TRÊS pessoas da folha – avaliado, avaliador e quem homologa – com o nome e a data de cada assinatura
    const extras = [['avaliador', 'Nome do avaliador'], ['funcaoAvaliador', 'Função do avaliador'], ['nomeAvaliadoLido', 'Nome do avaliado (como está escrito na folha)'], ['dataAssAvaliado', 'Data da assinatura do avaliado'], ['dataAssAvaliador', 'Data da assinatura do avaliador'], ['nomeHomologador', 'Nome de quem homologou'], ['entidadeHomologacao', 'Cargo de quem homologou'], ['dataHomologacao', 'Data da homologação'], ['carimbo', 'Tem carimbo (sim/não)'], ['classificacaoEscrita', 'Classificação final escrita na folha']];
    R.aviso('A ler os recortes da ficha…');
    try {
      for (const z of zonas) {
        const img = await recorte(pags[z.pag], z.rect);
        if (z.tipo === 'pagina') {
          const per = mod.periodos.map((p, i) => `"${p}" = ${mod.rotPer[i]}`).join(', ');
          const q = `Página ${z.pag + 1} de uma ficha de avaliação do desempenho (${(R.SAD[cat] || {}).nome || cat}). Lê TUDO o que estiver nesta página. Notas: para cada critério, a nota que conta é o NÚMERO ESCRITO À MÃO na coluna dos pontos atribuídos; a opção circulada é só um intervalo (ex.: «19 a 20»)${cat === 'docente200' ? '; nesta folha de 200 pontos, em cada período há uma cruz na linha da opção – devolve os pontos dessa linha' : ''}. Critérios (chave – critério – máximo): ${mod.criterios.map(c => c.k + ' – ' + c.t + ' – ' + c.max).join('; ')}. Colunas: ${per}. Textos manuscritos: transcreve sem corrigir o sentido. Datas no formato aaaa-mm-dd. Responde só JSON: {"notas": {"<chave>": {${mod.periodos.map(p => `"${p}": número ou null`).join(', ')}}}, "duvidas": [], "textos": {${textos.map(([k]) => `"${k}": "texto ou null"`).join(', ')}}, ${extras.map(([k]) => `"${k}": "texto ou null"`).join(', ')}}`;
          const r = await perguntarRecorte(q, img); quando = r.quando; const d = r.dados || {};
          Object.entries(d.notas || {}).forEach(([k, v]) => { if (!mod.criterios.some(c => c.k === k) || !v) return; mod.periodos.forEach(p => { const n = v[p]; if (n !== null && n !== undefined && n !== '' && !isNaN(+String(n).replace(',', '.'))) notas[p][k] = +String(n).replace(',', '.'); }); });
          (d.duvidas || []).forEach(k => { campos._duvidas = (campos._duvidas || []).concat(String(k)); });
          Object.entries(d.textos || {}).forEach(([k, v]) => { if (v && typeof v === 'string' && v !== 'null') campos[k] = campos[k] ? campos[k] + '\n' + v : v; });
          extras.forEach(([k]) => { const v = d[k]; if (v != null && v !== '' && v !== 'null' && !campos[k]) campos[k] = String(v === true ? 'sim' : v === false ? 'não' : v); });
        } else if (z.tipo === 'grelha') {
          const per = mod.periodos.map((p, i) => `"${p}" = ${mod.rotPer[i]}`).join(', ');
          const q = `Recorte da grelha de pontuação de uma ficha de avaliação (${(R.SAD[cat] || {}).nome || cat}). Critérios, pela ordem da ficha (chave – critério – máximo): ${mod.criterios.map(c => c.k + ' – ' + c.t + ' – ' + c.max).join('; ')}. Colunas: ${per}. Para cada critério visível, lê o número escrito em cada coluna. Responde: {"notas": {"<chave>": {${mod.periodos.map(p => `"${p}": número ou null`).join(', ')}}}, "duvidas": ["chaves cuja leitura é incerta"]}`;
          const r = await perguntarRecorte(q, img); quando = r.quando;
          Object.entries(r.dados.notas || {}).forEach(([k, v]) => { if (!mod.criterios.some(c => c.k === k) || !v) return; mod.periodos.forEach(p => { const n = v[p]; if (n !== null && n !== undefined && n !== '' && !isNaN(+String(n).replace(',', '.'))) notas[p][k] = +String(n).replace(',', '.'); }); });
          (r.dados.duvidas || []).forEach(k => { campos._duvidas = (campos._duvidas || []).concat(String(k)); });
        } else {
          const r = await perguntarRecorte(`Recorte da zona de comentários, recomendações e assinaturas de uma ficha de avaliação, escrita à mão. Transcreve o texto de cada secção, sem corrigir o sentido; datas no formato aaaa-mm-dd. Secções: ${textos.map(([k, l]) => k + ' = ' + l).join('; ')}. Responde só JSON: {${textos.concat(extras).map(([k]) => `"${k}": "texto ou null"`).join(', ')}}`, img); quando = r.quando;
          Object.entries(r.dados || {}).forEach(([k, v]) => { if (v && typeof v === 'string' && v !== 'null') campos[k] = campos[k] ? campos[k] + '\n' + v : v; });
        }
      }
    } catch (e) { R.erro(e); return null; }
    // confirmação
    const cel = (p, c) => { const v = notas[p][c.k]; const fora = v != null && (v < 0 || v > c.max || (c.op && !c.op.includes(v))); const duv = (campos._duvidas || []).includes(c.k); return `<td><input type="number" step="0.5" min="0" max="${c.max}" data-p="${p}" data-k="${c.k}" value="${v ?? ''}" class="${fora || duv ? 'campo-duvida' : ''}" title="${fora ? 'Valor fora do permitido – confira' : duv ? 'Leitura incerta – confira' : ''}"></td>`; };
    // 2.18.0: classificação recalculada vs escrita na folha
    let recalc = null;
    try { if (cat === 'docente200') { let t = 0, n = 0; mod.criterios.forEach(c => { const vs = mod.periodos.map(p => notas[p][c.k]).filter(v => v != null); if (vs.length) { t += vs.reduce((a, b) => a + b, 0) / vs.length; n++; } }); if (n) recalc = R.num(t, 1) + ' pontos'; }
      else if (R.calcSAD && R.SAD[cat] && R.SAD[cat].grupos) { const x = R.calcSAD(cat, notas.s1 || {}); if (x && x.total) recalc = R.num(x.total, 2) + (x.completo ? '' : ' (incompleta)'); } } catch (e) { }
    // 2.20.0: conferência LADO A LADO – a folha à esquerda (rolagem e zoom), os critérios e as datas à
    // direita; no telemóvel, empilhado (folha em cima). As páginas mostram-se a partir das imagens já feitas.
    const urlsFolha = [];
    for (const cv of pags) { try { const bl = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.85)); if (bl) urlsFolha.push(URL.createObjectURL(bl)); } catch (e) { } }
    const r = await R.modal({
      titulo: 'Confirmar o que foi Lido', largura: 'enorme', corpo: `<div class="conf-lado">
        <section class="conf-folha" aria-label="Folha original">
          <div class="conf-folha-barra"><button type="button" class="btn peq" data-zoom="-1" title="Afastar">${R.ic('zoom-out', 'p')}</button><span class="conf-zoom" aria-live="polite">100%</span><button type="button" class="btn peq" data-zoom="1" title="Aproximar">${R.ic('zoom-in', 'p')}</button><button type="button" class="btn peq" data-zoom="0" title="Ajustar à largura">${R.ic('maximize', 'p')} Ajustar</button><small class="mudo">${pags.length} página(s)</small></div>
          <div class="conf-folha-rolo" tabindex="0">${urlsFolha.map((u, i) => `<figure><img src="${u}" alt="Página ${i + 1} da ficha"><figcaption>Página ${i + 1}</figcaption></figure>`).join('')}</div>
        </section>
        <section class="conf-dados">
        <p class="mudo" style="margin-top:0">Lido em ${R.esc(String(quando || '').replace('T', ' às ').slice(0, 19))}. Confira cada valor com a folha à esquerda – os campos a laranja são incertos ou estão fora do permitido. Nada é gravado até carregar em «Gravar» na ficha.</p>
        <div class="form"><div class="campo w2"><label>Modelo</label><input value="${R.esc((R.SAD[cat] || {}).nome || cat)}" readonly></div>
          <div class="campo w2"><label>Ano</label><input type="number" id="lc-ano" value="${R.esc(det.ano || ctx.ano || '')}"></div>
          <div class="campo w2"><label>Período</label><input value="${R.esc(mod.rotPer.join(' · '))}" readonly></div>
          <div class="campo w3"><label>Avaliador</label><input id="lc-avaliador" value="${R.esc(campos.avaliador || det.avaliador || '')}"></div>
          <div class="campo w3"><label>Função do avaliador</label><input id="lc-funcao" value="${R.esc(campos.funcaoAvaliador || det.funcao || '')}"></div>
          ${extras.slice(2).map(([k, l]) => `<div class="campo w2"><label>${l}</label><input data-ex="${k}" ${/^data/.test(k) ? 'type="date"' : ''} value="${R.esc(/^data/.test(k) ? String(campos[k] || '').slice(0, 10) : (campos[k] || ''))}"></div>`).join('')}</div>
        ${recalc || campos.classificacaoEscrita ? `<div class="caixa-info${recalc && campos.classificacaoEscrita && String(campos.classificacaoEscrita).replace(/[^0-9,.]/g, '').replace(',', '.').slice(0, 5) !== String(recalc).replace(/[^0-9,.]/g, '').replace(',', '.').slice(0, 5) ? ' aviso' : ''}">Classificação escrita na folha: <b>${R.esc(campos.classificacaoEscrita || '–')}</b> · recalculada com as notas lidas: <b>${R.esc(recalc || '–')}</b>.</div>` : ''}
        ${det.ano && ctx.ano && String(det.ano) !== String(ctx.ano) ? `<div class="caixa-info aviso">A ficha parece ser de <b>${det.ano}</b>, mas está a preencher a de <b>${ctx.ano}</b>. Confirme o ano.</div>` : ''}
        ${det.modelo && det.modelo !== cat ? `<div class="caixa-info aviso">O texto impresso sugere o modelo «${R.esc((R.SAD[det.modelo] || {}).nome || det.modelo)}». Se for esse, mude a ficha para esse modelo e leia de novo.</div>` : ''}
        <div class="tabela-env"><table class="tab"><thead><tr><th>Critério</th>${mod.rotPer.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>
          ${mod.criterios.map(c => `<tr><td>${R.esc(c.t)} <small class="mudo">(máx. ${c.max})</small></td>${mod.periodos.map(p => cel(p, c)).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="form">${textos.map(([k, l]) => `<div class="campo w6"><label>${l}</label><textarea data-tx="${k}" rows="2">${R.esc(campos[k] || '')}</textarea></div>`).join('')}</div>
        </section></div>`,
      aoAbrir: m => {
        const rolo = m.querySelector('.conf-folha-rolo'); const ind = m.querySelector('.conf-zoom'); let z = 1;
        const aplicar = () => { rolo.style.setProperty('--zoom', z); ind.textContent = Math.round(z * 100) + '%'; };
        m.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => { const d = +b.dataset.zoom; z = d === 0 ? 1 : Math.max(0.5, Math.min(3, Math.round((z + d * 0.25) * 100) / 100)); aplicar(); });
        rolo.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); z = Math.max(0.5, Math.min(3, z + (e.deltaY < 0 ? 0.1 : -0.1))); aplicar(); }, { passive: false });
        aplicar();
      },
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Aplicar à Ficha', cls: 'prim', acc: m => {
        const out = { categoria: cat, ano: m.querySelector('#lc-ano').value, notas: {}, campos: {}, anexoOrigem: ctx.anexo.id, lidoEm: quando };
        mod.periodos.forEach(p => out.notas[p] = {});
        let mal = 0; m.querySelectorAll('input[data-k]').forEach(i => { if (i.value === '') return; const v = +i.value; const c = mod.criterios.find(x => x.k === i.dataset.k); if (v < 0 || v > c.max) { mal++; i.classList.add('campo-duvida'); } out.notas[i.dataset.p][i.dataset.k] = v; });
        if (mal) { R.aviso(mal + ' valor(es) fora do intervalo permitido.', 'erro'); return false; }
        m.querySelectorAll('[data-tx]').forEach(t => { if (t.value.trim()) out.campos[t.dataset.tx] = t.value.trim(); });
        out.campos.avaliador = m.querySelector('#lc-avaliador').value.trim(); out.campos.funcaoAvaliador = m.querySelector('#lc-funcao').value.trim();
        m.querySelectorAll('[data-ex]').forEach(i => { if (i.value.trim()) out.campos[i.dataset.ex] = i.value.trim(); });
        if ((R._ultimaEscolhaFicha || {}).folhaUsada) out.campos.folhaUsada = R._ultimaEscolhaFicha.folhaUsada;
        return out;
      } }]
    });
    setTimeout(() => urlsFolha.forEach(u => URL.revokeObjectURL(u)), 1000);
    return r && r !== true ? r : null;
  };

  /* 2.14.2 (79) – «Extrair para a Ficha» numa ficha de avaliação anexada: abre a leitura por
     recortes (R.lerFichaAnexada – a grelha das notas e a zona dos comentários vão ao assistente
     sem nome, NUIT nem cabeçalho; o OCR local não lê letra manual, por isso o texto reconhecido
     não chega) e passa as notas de cada critério e os comentários confirmados campo a campo para
     a avaliação do ano lido, criando a ficha se ainda não existir. Semestral por semestre;
     semestral só com a avaliação final → só as notas finais; anual; trimestral (200 pontos,
     valores ajustados à opção mais próxima). */
  R.eFichaAvaliacaoAnexo = function (a) {
    const t = [a.categoria, a.tipoDetectado, a.nome || a.nomeOriginal].join(' ');
    return /ficha de avalia|folha de classifica|classifica[çc][ãa]o\s+anual|avalia[çc][ãa]o do desempenho/i.test(t);
  };
  R.aplicarLeituraDeFichaAnexada = async function (a) {
    const f = R.porId('funcionarios', a.funcionarioId); if (!f) return false;
    const r = await R.lerFichaAnexada({ anexo: a, categoria: '', ano: '' });
    if (!r) return false;
    const ano = +String(r.ano || '').replace(/\D/g, '') || 0;
    if (!ano) { R.aviso('Não ficou claro o ano da ficha; indique-o na confirmação e leia de novo.', 'aviso'); return false; }
    let av = (R.dados.avaliacoes || []).find(v => v.funcionarioId === f.id && +v.ano === ano);
    const novo = !av;
    if (novo) av = R.fichaSADNova(f, ano);
    if (r.categoria === 'docente200') {
      if (!av.periodos) av.periodos = { p1: {}, p2: {}, p3: {} };
      ['p1', 'p2', 'p3'].forEach(p => { av.periodos[p] = av.periodos[p] || {}; Object.entries(r.notas[p] || {}).forEach(([i, v]) => { const ops = (R.IND_200[+i] || {}).op || []; const vals = ops.map(o => o[0]); av.periodos[p][i] = vals.length ? vals.reduce((x, y) => Math.abs(y - v) < Math.abs(x - v) ? y : x, vals[0]) : v; }); });
      if (r.campos.avaliador) av.avaliador = r.campos.avaliador;
      if (r.campos.observacoes) av.observacoes = r.campos.observacoes;
      if (r.campos.despacho) av.despacho = r.campos.despacho;
      ['funcaoAvaliador', 'dataAssAvaliado', 'dataAssAvaliador', 'entidadeHomologacao', 'dataHomologacao', 'carimbo', 'classificacaoEscrita'].forEach(k => { if (r.campos[k]) av[k] = r.campos[k]; });
    } else {
      // 2.17.0: folha trocada (ex.: de Apoio usada para um Técnico) → as notas passam para o modelo certo da carreira
      const esc = R._ultimaEscolhaFicha || {};
      if (esc.converterPara && r.categoria && esc.converterPara !== r.categoria && R.converterPontos) {
        let p0 = 0, f0 = 0;
        ['s1', 's2'].forEach(p => { if (r.notas[p]) { const c = R.converterPontos(r.categoria, esc.converterPara, r.notas[p]); r.notas[p] = c.pontos; p0 += c.passaram; f0 += c.ficaram; } });
        R.aviso(`Folha trocada: ${p0} nota(s) passaram para o modelo certo da carreira; ${f0} critério(s) ficam por preencher.`, 'aviso');
        r.categoria = esc.converterPara;
      }
      if (r.categoria && r.categoria !== av.categoria && (R.SAD[r.categoria] || {}).grupos) { av.categoria = r.categoria; av.pontos = { s1: {}, s2: {} }; }
      if (!av.pontos) av.pontos = { s1: {}, s2: {} };
      ['s1', 's2'].forEach(p => { if (r.notas[p]) Object.assign(av.pontos[p], r.notas[p]); });
      Object.entries(r.campos || {}).forEach(([k, v]) => { if (v && k !== '_duvidas') av[k] = v; });
    }
    av.anexoOrigem = r.anexoOrigem || a.id; av.lidoDaFichaEm = r.lidoEm || R.agoraISO();
    await R.gravar('avaliacoes', av);
    R.aviso('Notas e comentários lidos da ficha por recortes e passados à avaliação de ' + ano + (novo ? ' (ficha criada)' : '') + '. Confira na página Avaliação e grave.', 'ok');
    return true;
  };
})();

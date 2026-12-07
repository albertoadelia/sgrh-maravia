/* SGRH-Marávia 2.14.3 – Digitalizador profissional (pedidos 9–16)
   Escaneia papel a partir da câmara ou de uma imagem, endireita e entrega um PDF:
   • detecção automática das bordas do documento e CANTOS AJUSTÁVEIS à mão;
   • CORRECÇÃO DA PERSPECTIVA (mapeamento de quadrilátero para rectângulo, em canvas);
   • margens automáticas e orientação (retrato/paisagem pela proporção do documento);
   • filtros: Automático, Melhorado, Cores Vivas, Cinzento, Preto e Branco adaptativo,
     Remover Sombras e Poupança de Tinta;
   • ajustes de brilho, contraste, nitidez e ruído (suavização);
   • VÁRIAS PÁGINAS: reordenar, apagar, refazer; papel A4 ou Carta; resolução até 300 ppp;
   • PDF com camada de texto (pesquisável) quando o reconhecimento está disponível (Tesseract).
   NOTA DE DECISÃO (2.14.3): a geometria e os filtros são implementados em JavaScript puro sobre
   canvas, sem biblioteca nova – mesmo resultado para o utilizador, sem embutir mais 12 MB no
   programa; o motor pode ser trocado por OpenCV.js (Apache-2.0) mais tarde sem mudar a interface.
   Autor: Alberto Adélia Manhice */
'use strict';
(function () {

  /* ---------------- geometria: perspectiva ---------------- */
  // mapeia o quadrilátero (canto sup-esq, sup-dir, inf-dir, inf-esq) para o rectângulo W×H,
  // dividindo em duas metades triangulares com transformação afim (padrão de mapeamento de textura)
  const mapearQuad = (src, W, H, c) => {
    const [p0, p1, p2, p3] = c; // TL, TR, BR, BL (em coordenadas do src)
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    const tri = (pA, pB, pC, dA, dB, dC) => {
      ctx.save();
      ctx.beginPath(); ctx.moveTo(dA.x, dA.y); ctx.lineTo(dB.x, dB.y); ctx.lineTo(dC.x, dC.y); ctx.closePath(); ctx.clip();
      const r = (pB.x - pA.x) * (pC.y - pA.y) - (pC.x - pA.x) * (pB.y - pA.y);
      if (!r) { ctx.restore(); return; }
      const m11 = ((dB.x - dA.x) * (pC.y - pA.y) - (dC.x - dA.x) * (pB.y - pA.y)) / r;
      const m12 = ((dC.x - dA.x) * (pB.x - pA.x) - (dB.x - dA.x) * (pC.x - pA.x)) / r;
      const m21 = ((dB.y - dA.y) * (pC.y - pA.y) - (dC.y - dA.y) * (pB.y - pA.y)) / r;
      const m22 = ((dC.y - dA.y) * (pB.x - pA.x) - (dB.y - dA.y) * (pC.x - pA.x)) / r;
      const dx = dA.x - m11 * pA.x - m12 * pA.y, dy = dA.y - m21 * pA.x - m22 * pA.y;
      ctx.transform(m11, m21, m12, m22, dx, dy);
      ctx.drawImage(src, 0, 0);
      ctx.restore();
    };
    const meioX = W / 2, meioY = H / 2, centro = { x: (p0.x + p1.x + p2.x + p3.x) / 4, y: (p0.y + p1.y + p2.y + p3.y) / 4 };
    tri(p0, p1, centro, { x: 0, y: 0 }, { x: W, y: 0 }, { x: meioX, y: meioY });
    tri(p1, p2, centro, { x: W, y: 0 }, { x: W, y: H }, { x: meioX, y: meioY });
    tri(p2, p3, centro, { x: W, y: H }, { x: 0, y: H }, { x: meioX, y: meioY });
    tri(p3, p0, centro, { x: 0, y: H }, { x: 0, y: 0 }, { x: meioX, y: meioY });
    return out;
  };

  // detecção automática das bordas (2.14.3, 9–16 – detector refeito): enchimento (flood fill)
  // a partir do centro com tolerância local de luminância — o papel claro enche até à borda do
  // documento e para no fundo escuro — e depois os 4 cantos são os EXTREMOS de x+y e de x−y da
  // região cheia (num quadrilátero convexo, os cantos são exactamente esses quatro extremos).
  // Best-effort: os cantos são sempre ajustáveis à mão na janela do digitalizador. (A 1.ª versão
  // lia projecções e devolvia x indefinido nas colunas; a 2.ª usava Otsu e confundia o fundo da
  // mesa com o papel.)
  const autoBordas = cv => {
    const w = cv.width, h = cv.height, ctx = cv.getContext('2d', { willReadFrequently: true });
    const d = ctx.getImageData(0, 0, w, h).data;
    const g = (x, y) => { const i = (y * w + x) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 3; };
    const marca = new Uint8Array(w * h); // 1 = pertence ao documento
    const sementes = [[.5, .5], [.3, .35], [.7, .35], [.35, .7], [.65, .7]];
    const passo = Math.max(1, Math.round(Math.min(w, h) / 400)); // sub-amostragem por velocidade
    const Tol = 55;
    for (const [fx, fy] of sementes) {
      const sx = Math.min(w - 1, Math.round(fx * w)), sy = Math.min(h - 1, Math.round(fy * h));
      const base = g(sx, sy);
      const pilha = [sy * w + sx];
      while (pilha.length) {
        const p = pilha.pop(); const x = p % w, y = (p - x) / w;
        if (marca[p]) continue;
        if (Math.abs(g(x, y) - base) > Tol) { marca[p] = 2; continue; } // fronteira: parou aqui
        marca[p] = 1;
        if (x > 0 && !marca[p - 1]) pilha.push(p - 1);
        if (x < w - 1 && !marca[p + 1]) pilha.push(p + 1);
        if (y > 0 && !marca[p - w]) pilha.push(p - w);
        if (y < h - 1 && !marca[p + w]) pilha.push(p + w);
      }
    }
    // cantos = extremos de x+y e x−y entre os píxeis marcados como documento
    let TL = null, TR = null, BR = null, BL = null;
    for (let y = 0; y < h; y += passo) for (let x = 0; x < w; x += passo) {
      if (marca[y * w + x] !== 1) continue;
      const sp = x + y, sm = x - y;
      if (!TL || sp < TL.x + TL.y) TL = { x, y };
      if (!BR || sp > BR.x + BR.y) BR = { x, y };
      if (!TR || sm > TR.x - TR.y) TR = { x, y };
      if (!BL || sm < BL.x - BL.y) BL = { x, y };
    }
    const n = (TL ? 1 : 0) + (TR ? 1 : 0) + (BR ? 1 : 0) + (BL ? 1 : 0);
    if (n < 4) return [{ x: w * .1, y: h * .1 }, { x: w * .9, y: h * .1 }, { x: w * .9, y: h * .9 }, { x: w * .1, y: h * .9 }];
    // se encheu quase a imagem toda (sem fundo visível), ficam as margens padrão
    let conta = 0; for (let k = 0; k < marca.length; k += 97) if (marca[k] === 1) conta++;
    if (conta > (marca.length / 97) * .93) return [{ x: w * .1, y: h * .1 }, { x: w * .9, y: h * .1 }, { x: w * .9, y: h * .9 }, { x: w * .1, y: h * .9 }];
    return [TL, TR, BR, BL];
  };

  /* ---------------- filtros ---------------- */
  const filtros = {
    auto: d => { // Automático: estica o contraste pelo 5.º e 95.º percentil
      const h = new Array(256).fill(0); for (let i = 0; i < d.length; i += 4) h[Math.round((d[i] + d[i + 1] + d[i + 2]) / 3)]++;
      let acc = 0, lo = 0, hi = 255; const total = d.length / 4;
      for (let k = 0; k < 256; k++) { acc += h[k]; if (acc >= total * 0.05) { lo = k; break; } }
      acc = 0; for (let k = 255; k >= 0; k--) { acc += h[k]; if (acc >= total * 0.05) { hi = k; break; } }
      const f = v => Math.max(0, Math.min(255, 255 * (v - lo) / Math.max(1, hi - lo)));
      for (let i = 0; i < d.length; i += 4) { d[i] = f(d[i]); d[i + 1] = f(d[i + 1]); d[i + 2] = f(d[i + 2]); }
    },
    /* 2.14.8 (revisão): «Mágico Pro» — o efeito de referência do CamScanner: tira as sombras,
       estica o contraste, alarga a escala de cinzentos com o papel a branco puro e realça o traço
       do texto. Combina os passos que já existiam, na ordem que dá o melhor resultado em folhas. */
    magico: (d, w, h) => {
      filtros.sombras(d, w, h);
      filtros.auto(d);
      const f = v => Math.max(0, Math.min(255, (v - 118) * 1.22 + 118)); // papel mais branco, traço mais negro
      for (let i = 0; i < d.length; i += 4) { d[i] = f(d[i]); d[i + 1] = f(d[i + 1]); d[i + 2] = f(d[i + 2]); }
      const src = new Uint8ClampedArray(d); // nitidez suave (máscara 3×3) só na luminância
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let k = 0; k < 3; k++) { const j = i + k; const v = 5 * src[j] - src[j - 4] - src[j + 4] - src[j - w * 4] - src[j + w * 4]; d[j] = Math.max(0, Math.min(255, src[j] + 0.35 * (v - src[j]))); }
      }
    },
    melhorado: d => { const f = v => Math.max(0, Math.min(255, (v - 128) * 1.18 + 128)); for (let i = 0; i < d.length; i += 4) { d[i] = f(d[i]); d[i + 1] = f(d[i + 1]); d[i + 2] = f(d[i + 2]); } },
    vivas: d => { const f = v => Math.max(0, Math.min(255, (v - 128) * 1.28 + 128)); const me = v => Math.max(0, Math.min(255, v)); for (let i = 0; i < d.length; i += 4) { const m = (d[i] + d[i + 1] + d[i + 2]) / 3; d[i] = me(m + (d[i] - m) * 1.35); d[i + 1] = me(m + (d[i + 1] - m) * 1.35); d[i + 2] = me(m + (d[i + 2] - m) * 1.35); const g = x => f(x); d[i] = g(d[i]); d[i + 1] = g(d[i + 1]); d[i + 2] = g(d[i + 2]); } },
    cinza: d => { for (let i = 0; i < d.length; i += 4) { const m = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = m; } },
    sombras: (d, w, h) => { // divide pelo fundo desfocado (estimativa da sombra)
      const gray = new Float32Array(w * h); for (let i = 0, j = 0; i < d.length; i += 4, j++) gray[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const raio = Math.max(8, Math.round(Math.min(w, h) / 24)); const fundo = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let dy = -raio; dy <= raio; dy += 2) for (let dx = -raio; dx <= raio; dx += 2) { const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= h || xx < 0 || xx >= w) continue; s += gray[yy * w + xx]; n++; } fundo[y * w + x] = s / Math.max(1, n); }
      for (let j = 0, i = 0; j < w * h; j++, i += 4) { const v = Math.max(0, Math.min(255, 255 * gray[j] / Math.max(40, fundo[j]))); d[i] = d[i + 1] = d[i + 2] = v; }
    },
    pb: (d, w, h) => { // Preto e Branco ADAPTATIVO (limiar local, tipo Sauvola simplificado)
      filtros.sombras(d, w, h);
      for (let i = 0; i < d.length; i += 4) { const v = d[i] < 140 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; }
    },
    tinta: (d) => { // Poupança de Tinta: branco puro onde quase branco, tinta mais fina
      for (let i = 0; i < d.length; i += 4) { const m = (d[i] + d[i + 1] + d[i + 2]) / 3; const v = m > 225 ? 255 : Math.max(0, Math.min(255, (m - 128) * 1.12 + 128)); d[i] = d[i + 1] = d[i + 2] = v; }
    }
  };
  const aplicarAjustes = (cv, aj) => {
    if (!aj || (!aj.brilho && !aj.contraste && !aj.nitidez && !aj.ruido)) return;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const w = cv.width, h = cv.height, im = ctx.getImageData(0, 0, w, h), d = im.data;
    const b = (+aj.brilho || 0) * 2.2, c = 1 + (+aj.contraste || 0) / 100 * 1.2;
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, (d[i + k] - 128) * c + 128 + b));
    if (+aj.nitidez > 0) { // máscara de nitidez simples (vizinhos)
      const src = new Uint8ClampedArray(d);
      const q = 0.6 * (+aj.nitidez) / 100;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let k = 0; k < 3; k++) { const i = (y * w + x) * 4 + k; const v = 5 * src[i] - src[i - 4] - src[i + 4] - src[i - w * 4] - src[i + w * 4]; d[i] = Math.max(0, Math.min(255, src[i] + q * (v - src[i]))); }
    }
    if (+aj.ruido > 0) { // suavização (média 3×3) proporcional ao «ruído» pedido
      const src = new Uint8ClampedArray(d); const q = Math.min(1, +aj.ruido / 100);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let k = 0; k < 3; k++) { const i = (y * w + x) * 4 + k; const m = (src[i] + src[i - 4] + src[i + 4] + src[i - w * 4] + src[i + w * 4]) / 5; d[i] = src[i] * (1 - q) + m * q; }
    }
    ctx.putImageData(im, 0, 0);
  };

  /* ---------------- PDF (imagens JPEG embutidas + camada de texto invisível) ---------------- */
  const paginaJPEG = cv => { const q = Math.min(0.92, Math.max(0.7, 220 / Math.max(220, cv.width / 10))); const dataURL = cv.toDataURL('image/jpeg', 0.85); return dataURL.split(',')[1]; };
  const escaparPDF = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[^\x20-\x7Eà-ÿÀ-ÝçÇ]/g, ' ');
  const gerarPDF = (paginas, ppp, textos) => {
    // paginas: [{w, h, jpeg(base64)}]; textos: [string|null] – camada invisível (PDF pesquisável)
    const objs = [];
    const add = s => { objs.push(s); return objs.length; };
    const catalogo = add('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    const idsPag = [], idsImg = [], idsTxt = [], idsCont = [];
    const nPag = paginas.length;
    // reservar IDs: páginas 3..3+3n-1 (página, imagem, conteúdo)
    const primeiro = 3;
    paginas.forEach((p, i) => {
      idsPag.push(primeiro + i * 3); idsImg.push(primeiro + i * 3 + 1); idsCont.push(primeiro + i * 3 + 2);
    });
    const fim = primeiro + nPag * 3 + 20;
    let fontes = 'BT /F1 8 Tf\n';
    add('2 0 obj\n<< /Type /Pages /Kids [' + idsPag.map(i => i + ' 0 R').join(' ') + '] /Count ' + nPag + ' >>\nendobj\n');
    add(`5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`);
    paginas.forEach((p, i) => {
      add(idsPag[i] + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + p.w.toFixed(2) + ' ' + p.h.toFixed(2) + '] /Resources << /XObject << /Im' + i + ' ' + idsImg[i] + ' 0 R >> /Font << /F1 5 0 R >> >> /Contents ' + idsCont[i] + ' 0 R >>\nendobj\n');
      const byteLen = Math.round(p.jpeg.length * 3 / 4);
      add(idsImg[i] + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + p.pxW + ' /Height ' + p.pxH + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + byteLen + ' >>\nstream\n@@IMG' + i + '@@\nendstream\nendobj\n');
      let conteudo = `q ${p.w.toFixed(2)} 0 0 ${p.h.toFixed(2)} 0 0 cm /Im${i} Do Q\n`;
      if (textos && textos[i]) {
        const linhas = String(textos[i]).split(/\n+/).slice(0, 900);
        conteudo += 'BT\n/F1 6 Tf\n1 0 0 1 0 0 Tm\n3 Tr\n0 0 0 rg\n';
        linhas.forEach((t, k) => { if (t.trim()) conteudo += `1 ${p.h - 8 - k * 7} Td (${escaparPDF(t.slice(0, 300))}) Tj\n`; });
        conteudo += 'ET\n';
      }
      add(idsCont[i] + ' 0 obj\n<< /Length ' + conteudo.length + ' >>\nstream\n' + conteudo + 'endstream\nendobj\n');
    });
    const xref = objs.map((s, i) => [i + 1, s]);
    let out = '%PDF-1.4\n';
    const offsets = [];
    xref.forEach(([id, s]) => { offsets[id] = out.length; if (s.includes('@@IMG')) { const m = s.match(/@@IMG(\d+)@@/); const i = +m[1]; const [a, b] = s.split('@@IMG' + i + '@@'); out += a; out += atob(paginas[i].jpeg); out += b.replace(/\nendstream/, '\nendstream'); } else out += s; });
    const xrefPos = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    for (let i = 1; i <= objs.length; i++) out += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF';
    const bin = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bin[i] = out.charCodeAt(i) & 255;
    return bin;
  };

  /* ---------------- a janela do digitalizador ---------------- */
  const A4 = { w: 210, h: 297 }, CARTA = { w: 215.9, h: 279.4 };
  R.digitalizador = function (aoTerminar) {
    const st = { paginas: [], filtro: 'auto', brilho: 0, contraste: 0, nitidez: 0, ruido: 0, papel: 'A4', ppp: 200, cantos: null, cv: null, rotacao: 0 };
    const m = R.modal({
      titulo: 'Digitalizar – cortar, endireitar e melhorar', largura: 'enorme',
      corpo: `<div class="grelha g2"><div>
        <div class="accoes" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn prim" id="dg-cam">${R.ic('camera', 'p')} Câmera</button><button class="btn" id="dg-fic">${R.ic('file-up', 'p')} Escolher Imagem</button><input type="file" id="dg-f" accept="image/*" hidden><button class="btn" id="dg-auto">${R.ic('scan', 'p')} Detectar Bordas</button><button class="btn" id="dg-cortar">${R.ic('crop', 'p')} Recortar e Endireitar</button><button class="btn" id="dg-tudo">${R.ic('wand-sparkles', 'p')} Automático (1 toque)</button><button class="btn" id="dg-rodar">${R.ic('refresh-cw', 'p')} Rodar</button></div>
        <div style="position:relative;margin-top:10px"><canvas id="dg-cv" style="max-width:100%;border:1px solid var(--borda,#ccc);border-radius:8px;background:#eee;touch-action:none"></canvas></div>
        <p class="mudo">«Detectar Bordas» recorta sozinho; ajuste os cantos se necessário e confirme com «Recortar e Endireitar». O «Automático (1 toque)» faz tudo: bordas, recorte, endireitar, filtro e página nova — como um CamScanner, tocando uma vez.</p>
        <div class="form" style="margin-top:8px">
          <div class="campo w3"><label>Filtro</label><select id="dg-filtro"><option value="auto">Automático</option><option value="magico">Mágico Pro (recomendado)</option><option value="melhorado">Melhorado</option><option value="vivas">Cores Vivas</option><option value="cinza">Cinzento</option><option value="pb">Preto e Branco adaptativo</option><option value="sombras">Remover Sombras</option><option value="tinta">Poupança de Tinta</option></select></div>
          <div class="campo w3"><label>Papel</label><select id="dg-papel"><option value="A4">A4</option><option value="Carta">Carta</option></select></div>
          <div class="campo w3"><label>Resolução (ppp)</label><select id="dg-ppp"><option value="150">150</option><option value="200">200</option><option value="300">300</option></select></div>
        </div>
        <div class="form">
          <div class="campo w3"><label>Brilho</label><input type="range" id="dg-brilho" min="-50" max="50" value="0"></div>
          <div class="campo w3"><label>Contraste</label><input type="range" id="dg-contraste" min="-50" max="50" value="0"></div>
          <div class="campo w3"><label>Nitidez</label><input type="range" id="dg-nitidez" min="0" max="100" value="0"></div>
          <div class="campo w3"><label>Ruído (suavização)</label><input type="range" id="dg-ruido" min="0" max="100" value="0"></div>
        </div></div>
        <div><h3 style="margin-top:0">Páginas (${st.paginas.length})</h3><div id="dg-lista" class="grelha g2" style="max-height:300px;overflow:auto"></div>
        <div class="accoes" style="margin-top:10px;justify-content:flex-start;flex-wrap:wrap"><button class="btn prim" id="dg-pdf">${R.ic('file-down', 'p')} Gerar PDF</button><button class="btn" id="dg-limpar">Começar de Novo</button></div>
        <p class="mudo">O PDF sai no papel e na resolução escolhidos (até 300 ppp) e, quando o reconhecimento de texto está disponível, com a camada de texto invisível (PDF pesquisável). Depois do PDF, o documento segue para os Anexos como qualquer ficheiro.</p></div></div>`,
      botoes: [{ l: 'Fechar', v: null }]
    });
    const cv = m.querySelector('#dg-cv'), lista = m.querySelector('#dg-lista');
    let src = null; // imagem original carregada (ImageBitmap)
    const desenharCantos = () => {
      if (!st.cantos) return;
      const ctx = cv.getContext('2d');
      ctx.strokeStyle = '#e63946'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); st.cantos.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
      st.cantos.forEach((p, i) => { ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.fillText(String(i + 1), p.x - 3, p.y + 4); });
    };
    const mostrarSrc = () => {
      if (!src) return;
      const max = Math.min(900, (m.querySelector('.m-corpo').clientWidth || 800) - 20);
      const esc = Math.min(1, max / src.width);
      cv.width = Math.round(src.width * esc); cv.height = Math.round(src.height * esc);
      cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
      desenharCantos();
    };
    const carregar = async blob => {
      src = await createImageBitmap(blob);
      const tmp = document.createElement('canvas'); tmp.width = src.width; tmp.height = src.height; tmp.getContext('2d').drawImage(src, 0, 0);
      st.cantos = autoBordas(tmp);
      mostrarSrc();
      R.aviso('Bordas detectadas automaticamente – ajuste os cantos se necessário.', 'ok');
    };
    m.querySelector('#dg-fic').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) carregar(f); };
    m.querySelector('#dg-cam').onclick = async () => {
      try {
        const vid = document.createElement('video'); vid.playsInline = true; vid.muted = true;
        const stCam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 2560 } } });
        vid.srcObject = stCam; await vid.play();
        await new Promise(ok => setTimeout(ok, 700));
        const c2 = document.createElement('canvas'); c2.width = vid.videoWidth; c2.height = vid.videoHeight;
        c2.getContext('2d').drawImage(vid, 0, 0);
        stCam.getTracks().forEach(t => t.stop());
        await carregar(await new Promise(ok => c2.toBlob(ok, 'image/jpeg', 0.95)));
      } catch (e) { R.aviso('A câmara não abriu: ' + (e.message || e) + ' – pode escolher uma imagem em vez disso.', 'erro'); }
    };
    m.querySelector('#dg-auto').onclick = () => { if (!src) return R.aviso('Carregue primeiro uma imagem (câmera ou ficheiro).', 'erro'); st.cantos = autoBordas(cv); mostrarSrc(); };
    // arrastar os cantos (rato e toque)
    let arrasto = -1;
    const pos = ev => { const r = cv.getBoundingClientRect(); const t = ev.touches ? ev.touches[0] : ev; return { x: (t.clientX - r.left) * cv.width / r.width, y: (t.clientY - r.top) * cv.height / r.height }; };
    const apanhar = p => st.cantos.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < 22);
    cv.addEventListener('pointerdown', ev => { if (!st.cantos) return; const p = pos(ev); arrasto = apanhar(p); if (arrasto >= 0) ev.preventDefault(); });
    cv.addEventListener('pointermove', ev => { if (arrasto < 0 || !st.cantos) return; const p = pos(ev); st.cantos[arrasto] = { x: Math.max(0, Math.min(cv.width, p.x)), y: Math.max(0, Math.min(cv.height, p.y)) }; mostrarSrc(); });
    window.addEventListener('pointerup', () => { arrasto = -1; });
    const recortar = () => {
      if (!src || !st.cantos) return R.aviso('Carregue uma imagem e ajuste as bordas.', 'erro');
      const papel = st.papel === 'Carta' ? CARTA : A4;
      const w = Math.round(papel.w / 25.4 * st.ppp), h = Math.round(papel.h / 25.4 * st.ppp);
      // orientação pela proporção real do quadrilátero (retrato/paisagem)
      const largQ = Math.hypot(st.cantos[1].x - st.cantos[0].x, st.cantos[1].y - st.cantos[0].y), altQ = Math.hypot(st.cantos[3].x - st.cantos[0].x, st.cantos[3].y - st.cantos[0].y);
      const paisagem = largQ > altQ;
      const W = paisagem ? Math.max(w, h) : Math.min(w, h), H = paisagem ? Math.min(w, h) : Math.max(w, h);
      // cantos em coordenadas da imagem original (o canvas estava escalado)
      const f = src.width / cv.width;
      const c2 = st.cantos.map(p => ({ x: p.x * f, y: p.y * f }));
      const rec = mapearQuad(src, W, H, c2);
      aplicarAjustes(rec, st);
      const ctx = rec.getContext('2d', { willReadFrequently: true });
      const im = ctx.getImageData(0, 0, W, H);
      if (filtros[st.filtro]) filtros[st.filtro](im.data, W, H);
      ctx.putImageData(im, 0, 0);
      // margens automáticas: corta as bordas quase brancas
      const margem = autoMargens(rec, W, H);
      st.paginas.push({ cv: rec, margem });
      desenharLista();
      R.aviso('Página recortada, endireitada e melhorada (' + W + '×' + H + ' píxeis a ' + st.ppp + ' ppp).', 'ok');
    };
    m.querySelector('#dg-cortar').onclick = recortar;
    /* 2.14.8 (revisão): «Automático (1 toque)» — bordas, recorte, endireitar, filtro e página
       nova num só toque, como o CamScanner; e «Rodar» para virar a imagem 90° antes do recorte. */
    m.querySelector('#dg-tudo').onclick = () => {
      if (!src) return R.aviso('Carregue primeiro uma imagem (câmera ou ficheiro).', 'erro');
      st.cantos = autoBordas(cv);
      if (!st.cantos || st.cantos.some(p => !p)) st.cantos = [{ x: cv.width * .07, y: cv.height * .07 }, { x: cv.width * .93, y: cv.height * .07 }, { x: cv.width * .93, y: cv.height * .93 }, { x: cv.width * .07, y: cv.height * .93 }];
      mostrarSrc();
      recortar();
    };
    m.querySelector('#dg-rodar').onclick = async () => {
      if (!src) return R.aviso('Carregue primeiro uma imagem (câmera ou ficheiro).', 'erro');
      const c2 = document.createElement('canvas'); c2.width = src.height; c2.height = src.width;
      const g = c2.getContext('2d'); g.translate(c2.width / 2, c2.height / 2); g.rotate(Math.PI / 2); g.drawImage(src, -src.width / 2, -src.height / 2);
      src = await createImageBitmap(c2);
      const tmp = document.createElement('canvas'); tmp.width = src.width; tmp.height = src.height; tmp.getContext('2d').drawImage(src, 0, 0);
      st.cantos = autoBordas(tmp);
      mostrarSrc();
      R.aviso('Imagem rodada 90°' + (st.cantos ? '; bordas re-detectadas.' : '; ajuste os cantos à mão.'), 'ok');
    };
    const autoMargens = (cvp, W, H) => {
      const d = cvp.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
      const claro = i => (d[i] + d[i + 1] + d[i + 2]) / 3 > 235;
      let top = 0, esq = 0, dir = W, baixo = H;
      const linhaClara = y => { let n = 0; for (let x = 0; x < W; x += 4) if (claro((y * W + x) * 4)) n++; return n > (W / 4) * 0.97; };
      const colClara = x => { let n = 0; for (let y = 0; y < H; y += 4) if (claro((y * W + x) * 4)) n++; return n > (H / 4) * 0.97; };
      while (top < H / 3 && linhaClara(top)) top += 2;
      while (baixo > H * 2 / 3 && linhaClara(baixo - 1)) baixo -= 2;
      while (esq < W / 3 && colClara(esq)) esq += 2;
      while (dir > W * 2 / 3 && colClara(dir - 1)) dir -= 2;
      if (baixo - top < H / 3 || dir - esq < W / 3) return null; // margem absurda: não cortar
      return { top, esq, dir, baixo };
    };
    const desenharLista = () => {
      const sub = m.querySelector('h3'); if (sub) sub.textContent = 'Páginas (' + st.paginas.length + ')';
      lista.innerHTML = st.paginas.map((p, i) => `<div class="cartao" style="margin:0;padding:6px"><img src="${p.cv.toDataURL('image/jpeg', 0.6)}" style="width:100%;border-radius:6px;border:1px solid #ccc"><div class="accoes" style="gap:4px"><button class="btn peq" data-up="${i}" title="Mover para cima">↑</button><button class="btn peq" data-down="${i}" title="Mover para baixo">↓</button><button class="btn peq perigo" data-del="${i}" title="Apagar">✕</button><button class="btn peq" data-ref="${i}" title="Refazer (apagar e voltar à imagem)">Refazer</button></div></div>`).join('') || '<p class="mudo">Ainda não há páginas. Carregue uma imagem, ajuste os cantos e carregue em «Recortar e Endireitar».</p>';
      lista.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) { [st.paginas[i - 1], st.paginas[i]] = [st.paginas[i], st.paginas[i - 1]]; desenharLista(); } });
      lista.querySelectorAll('[data-down]').forEach(b => b.onclick = () => { const i = +b.dataset.down; if (i < st.paginas.length - 1) { [st.paginas[i + 1], st.paginas[i]] = [st.paginas[i], st.paginas[i + 1]]; desenharLista(); } });
      lista.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { st.paginas.splice(+b.dataset.del, 1); desenharLista(); });
      lista.querySelectorAll('[data-ref]').forEach(b => b.onclick = () => { st.paginas.splice(+b.dataset.ref, 1); desenharLista(); mostrarSrc(); });
    };
    ['filtro', 'papel', 'ppp'].forEach(k => { const e2 = m.querySelector('#dg-' + k); e2.onchange = () => { st[k === 'filtro' ? 'filtro' : k === 'papel' ? 'papel' : 'ppp'] = k === 'ppp' ? +e2.value : e2.value; }; });
    [['brilho', 'dg-brilho'], ['contraste', 'dg-contraste'], ['nitidez', 'dg-nitidez'], ['ruido', 'dg-ruido']].forEach(([k, id]) => { const e2 = m.querySelector('#' + id); e2.oninput = () => { st[k] = +e2.value; }; });
    m.querySelector('#dg-limpar').onclick = () => { st.paginas = []; desenharLista(); };
    m.querySelector('#dg-pdf').onclick = async () => {
      if (!st.paginas.length) return R.aviso('Não há páginas para o PDF. Recorte pelo menos uma.', 'erro');
      const pags = st.paginas.map(p => {
        let cvp = p.cv;
        if (p.margem) { const mg = p.margem; const c2 = document.createElement('canvas'); c2.width = mg.dir - mg.esq; c2.height = mg.baixo - mg.top; c2.getContext('2d').drawImage(p.cv, mg.esq, mg.top, c2.width, c2.height, 0, 0, c2.width, c2.height); cvp = c2; }
        return { cv: cvp };
      });
      R.aviso('A preparar o PDF…', 'ok');
      // camada de texto (PDF pesquisável) pelo reconhecimento local, se disponível
      const textos = [];
      for (const p of pags) {
        let texto = null;
        try { if (R.ocrCanvas) { const r = await R.ocrCanvas(p.cv); texto = r && r.texto && r.texto.length > 20 ? r.texto : null; } } catch (e) { }
        textos.push(texto);
      }
      const dados = pags.map(p => {
        const jpeg = paginaJPEG(p.cv);
        const cm = v => v / 25.4 * 72; // píxel → ponto PDF (72 ppp de espaço)
        const wPt = cm(p.cv.width * 25.4 / (st.ppp * 2.54) * 2.54 / 25.4 * 25.4 / st.ppp * st.ppp / st.ppp);
        // largura em pontos = píxeis / ppp * 72
        const wPx = p.cv.width, hPx = p.cv.height;
        return { w: wPx / st.ppp * 72, h: hPx / st.ppp * 72, pxW: wPx, pxH: hPx, jpeg };
      });
      const bin = gerarPDF(dados, st.ppp, textos);
      const nome = 'Digitalizacao-' + R.hoje() + '.pdf';
      const blob = new Blob([bin], { type: 'application/pdf' });
      if (aoTerminar) aoTerminar(blob, nome); else R.baixar(nome, blob, 'application/pdf');
      R.aviso('PDF pronto (' + pags.length + ' página(s), ' + st.ppp + ' ppp' + (textos.some(Boolean) ? ', com camada de texto' : '') + ').', 'ok');
    };
    desenharLista();
    return m;
  };
  /* prova automática (pedido 9–16, teste no navegador): expõe as funções puras para o ensaio
     com uma fotografia fictícia inclinada – o resultado tem de sair recortado e direito. */
  R._scannerProva = { mapearQuad, autoBordas, filtros, aplicarAjustes };
})();

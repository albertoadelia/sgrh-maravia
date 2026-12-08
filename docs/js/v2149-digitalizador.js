/* SGRH-Marávia 2.14.9 – Digitalizador ao estilo do CamScanner (pedidos 9–16 e 132, revisão de Dezembro)
 *
 * PORQUÊ: o digitalizador «profissional» da 2.14.3/2.14.8 (Mágico Pro, cantos, filtros) nunca chegou a
 * estar ligado a nenhum botão – «Câmara / Digitalizar» abria a versão simples (rodar e cortar um
 * rectângulo); a homografia verdadeira (v214-homografia.js) nem era carregada; e o filtro de sombras
 * fazia ~10^9 contas numa fotografia de telemóvel, o que bloqueava a página. Este módulo substitui
 * R.digitalizar (usado em todos os campos de ficheiro, no assistente e nas mensagens) e R.digitalizador.
 *
 * O QUE FAZ (ecrã inteiro, também no telemóvel):
 *  • VISOR DA CÂMARA traseira com o contorno do documento detectado em tempo real, lanterna (quando o
 *    aparelho deixa), disparo manual ou AUTOMÁTICO quando o documento fica estável, e modo de várias
 *    páginas seguidas; sem câmara (ou sem permissão) usa a câmara do sistema ou imagens do aparelho;
 *  • RECORTE AUTOMÁTICO: máscara do papel (Otsu sobre luminância e saturação), maior região, involucro
 *    convexo e o quadrilátero de maior área – com CANTOS AJUSTÁVEIS e LUPA ao arrastar;
 *  • ENDIREITAR com HOMOGRAFIA projectiva verdadeira (mapeamento inverso, bilinear) e PROPORÇÃO REAL do
 *    documento (já não estica um cartão ou um recibo para A4);
 *  • FILTROS com MINIATURAS: Original, Mágico Pro, Iluminar, Melhorado, Cores Vivas, Cinzento,
 *    Preto e Branco, Remover Sombras e Poupar Tinta (fundo estimado por redução + desfoque de caixa
 *    com imagem integral: rápido mesmo com fotografias de 12 MP); brilho, contraste e nitidez;
 *    «Aplicar a todas as páginas»;
 *  • PÁGINAS: miniaturas, reordenar, rodar, editar de novo, apagar, acrescentar;
 *  • SAÍDA: PDF (tamanho do documento, A4 ou Carta; qualidade Normal/Alta/Máxima) ou JPEG de 1 página.
 * Tudo no próprio aparelho, sem Internet e sem bibliotecas novas. Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  const R = window.R;
  if (!R) return;

  /* =========================== imagem: utilitários =========================== */
  const novoCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ctx2d = c => c.getContext('2d', { willReadFrequently: true });
  const reduzirPara = (src, lado) => { // devolve canvas com o lado maior = lado (ou menor, se já for)
    const w = src.width, h = src.height, e = Math.min(1, lado / Math.max(w, h));
    const c = novoCanvas(w * e, h * e); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c;
  };
  // imagem integral (soma acumulada) para médias locais em O(1)
  const integral = (v, w, h) => {
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 1; y <= h; y++) { let s = 0; for (let x = 1; x <= w; x++) { s += v[(y - 1) * w + (x - 1)]; I[y * (w + 1) + x] = I[(y - 1) * (w + 1) + x] + s; } }
    return I;
  };
  const mediaCaixa = (I, w, h, x, y, r) => {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1), W1 = w + 1;
    return (I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0]) / ((x1 - x0) * (y1 - y0));
  };
  const desfocar = (v, w, h, r) => { const I = integral(v, w, h), o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = mediaCaixa(I, w, h, x, y, r); return o; };
  const otsu = hist => {
    let tot = 0, soma = 0; for (let i = 0; i < 256; i++) { tot += hist[i]; soma += i * hist[i]; }
    let sB = 0, wB = 0, melhor = 0, lim = 127;
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (soma - sB) / wF; const v = wB * wF * (mB - mF) * (mB - mF); if (v > melhor) { melhor = v; lim = t; } }
    return lim;
  };

  /* =========================== detecção do documento =========================== */
  // devolve 4 cantos [TL, TR, BR, BL] em coordenadas de «fonte» (canvas, vídeo ou imagem), ou null
  const areaPoli = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; } return Math.abs(a) / 2; };
  const involucro = pts => { // Andrew (monotone chain)
    const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y); if (p.length < 3) return p;
    const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lo = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    const up = []; for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    up.pop(); lo.pop(); return lo.concat(up);
  };
  const ordenarCantos = q => { // TL, TR, BR, BL
    const c = { x: q.reduce((s, p) => s + p.x, 0) / 4, y: q.reduce((s, p) => s + p.y, 0) / 4 };
    const o = q.slice().sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x)); // começa no canto de cima à esquerda (ângulo mais negativo)
    let k = 0, m = Infinity; o.forEach((p, i) => { if (p.x + p.y < m) { m = p.x + p.y; k = i; } });
    return [0, 1, 2, 3].map(i => o[(k + i) % 4]);
  };
  const quadMaior = hull => { // quadrilátero de maior área com vértices no involucro (refinamento local)
    const n = hull.length; if (n < 4) return null;
    let idx = [0, 1, 2, 3].map(i => Math.floor(i * n / 4));
    // arranque pelos extremos de x+y e x−y
    const ext = [(p) => -(p.x + p.y), p => p.x - p.y, p => p.x + p.y, p => -(p.x - p.y)];
    idx = ext.map(f => { let b = 0, bv = -Infinity; hull.forEach((p, i) => { const v = f(p); if (v > bv) { bv = v; b = i; } }); return b; });
    for (let volta = 0; volta < 4; volta++) {
      let mudou = false;
      for (let k = 0; k < 4; k++) {
        let melhor = idx[k], ma = areaPoli(idx.map(i => hull[i]));
        for (let j = 0; j < n; j++) { const t = idx.slice(); t[k] = j; if (new Set(t).size < 4) continue; const a = areaPoli(ordenarCantos(t.map(i => hull[i]))); if (a > ma + 1e-6) { ma = a; melhor = j; } }
        if (melhor !== idx[k]) { idx[k] = melhor; mudou = true; }
      }
      if (!mudou) break;
    }
    return ordenarCantos(idx.map(i => hull[i]));
  };
  R.detectarDocumento = function (fonte, fw, fh) {
    const W0 = fw || fonte.videoWidth || fonte.width, H0 = fh || fonte.videoHeight || fonte.height;
    if (!W0 || !H0) return null;
    const e = Math.min(1, 360 / Math.max(W0, H0)); const w = Math.max(8, Math.round(W0 * e)), h = Math.max(8, Math.round(H0 * e));
    const c = novoCanvas(w, h), g = ctx2d(c); g.drawImage(fonte, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    // pontuação de «papel»: claro e pouco saturado
    const s = new Float32Array(w * h);
    for (let i = 0, j = 0; j < w * h; i += 4, j++) { const r = d[i], gg = d[i + 1], b = d[i + 2]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); const L = 0.299 * r + 0.587 * gg + 0.114 * b; s[j] = L - 0.6 * (mx - mn); }
    const bl = desfocar(s, w, h, 2);
    const hist = new Uint32Array(256); for (let j = 0; j < w * h; j++) hist[Math.max(0, Math.min(255, bl[j] | 0))]++;
    const lim = otsu(hist);
    const m = new Uint8Array(w * h); for (let j = 0; j < w * h; j++) m[j] = bl[j] > lim ? 1 : 0;
    // maior região clara (4-vizinhança), descartando a que ocupa a imagem quase toda
    const rot = new Int32Array(w * h); let melhor = null, nr = 0;
    for (let j0 = 0; j0 < w * h; j0++) {
      if (!m[j0] || rot[j0]) continue; nr++;
      const pilha = [j0]; rot[j0] = nr; let area = 0, toca = 0, minx = w, maxx = 0, miny = h, maxy = 0; const bordo = [];
      while (pilha.length) {
        const p = pilha.pop(), x = p % w, y = (p - x) / w; area++;
        if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) toca++;
        let fronteira = false;
        for (const q of [p - 1, p + 1, p - w, p + w]) {
          const qx = q % w; if (q < 0 || q >= w * h || Math.abs(qx - x) > 1) { fronteira = true; continue; }
          if (!m[q]) { fronteira = true; continue; }
          if (!rot[q]) { rot[q] = nr; pilha.push(q); }
        }
        if (fronteira) bordo.push({ x, y });
      }
      const caixa = (maxx - minx + 1) * (maxy - miny + 1);
      if (caixa > 0.985 * w * h && toca > (w + h)) continue; // é o fundo / a imagem inteira
      if (!melhor || area > melhor.area) melhor = { area, bordo, caixa };
    }
    if (!melhor || melhor.area < 0.12 * w * h) return null;
    let pts = melhor.bordo; if (pts.length > 4000) { const p2 = []; const passo = Math.ceil(pts.length / 4000); for (let i = 0; i < pts.length; i += passo) p2.push(pts[i]); pts = p2; }
    const hull = involucro(pts); if (hull.length < 4) return null;
    const q = quadMaior(hull); if (!q) return null;
    const aq = areaPoli(q); if (aq < 0.12 * w * h || aq < 0.5 * melhor.area) return null;
    // ligeira expansão (o involucro da máscara fica meio píxel para dentro) e volta à escala da fonte
    const cx = q.reduce((s2, p) => s2 + p.x, 0) / 4, cy = q.reduce((s2, p) => s2 + p.y, 0) / 4;
    return q.map(p => ({ x: Math.max(0, Math.min(W0, (cx + (p.x - cx) * 1.01 + 0.5) / e)), y: Math.max(0, Math.min(H0, (cy + (p.y - cy) * 1.01 + 0.5) / e)) }));
  };
  const cantosPadrao = (w, h) => [{ x: w * .04, y: h * .04 }, { x: w * .96, y: h * .04 }, { x: w * .96, y: h * .96 }, { x: w * .04, y: h * .96 }];

  /* =========================== endireitar (homografia) =========================== */
  const resolver = (A, b) => { const n = b.length, M = A.map((l, i) => l.concat(b[i])); for (let c = 0; c < n; c++) { let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i; if (Math.abs(M[p][c]) < 1e-12) throw new Error('cantos colineares'); [M[p], M[c]] = [M[c], M[p]]; for (let i = c + 1; i < n; i++) { const f = M[i][c] / M[c][c]; for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j]; } } const x = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x; };
  const homografia = (dst, src) => { const A = [], b = []; for (let i = 0; i < 4; i++) { const x = dst[i].x, y = dst[i].y, X = src[i].x, Y = src[i].y; A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X); A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y); } const h = resolver(A, b); return [...h, 1]; };
  // proporção real do documento a partir dos 4 cantos (média dos lados opostos)
  const proporcao = q => { const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); const L = (d(q[0], q[1]) + d(q[3], q[2])) / 2, A = (d(q[0], q[3]) + d(q[1], q[2])) / 2; return { L, A }; };
  R.endireitarDocumento = function (img, cantos, ladoMax) {
    const { L, A } = proporcao(cantos);
    const e = Math.min(1, ladoMax / Math.max(L, A)) || 1;
    // não aumentar além da resolução real do recorte
    const W = Math.max(16, Math.round(L * e)), H = Math.max(16, Math.round(A * e));
    const sw = img.width, sh = img.height;
    const fonte = novoCanvas(sw, sh); ctx2d(fonte).drawImage(img, 0, 0);
    const sd = ctx2d(fonte).getImageData(0, 0, sw, sh).data;
    const m = homografia([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], cantos);
    const out = novoCanvas(W, H), og = ctx2d(out), im = og.createImageData(W, H), o = im.data;
    for (let y = 0; y < H; y++) {
      const yy = y + 0.5;
      for (let x = 0; x < W; x++) {
        const xx = x + 0.5, den = m[6] * xx + m[7] * yy + m[8];
        let u = (m[0] * xx + m[1] * yy + m[2]) / den - 0.5, v = (m[3] * xx + m[4] * yy + m[5]) / den - 0.5;
        u = u < 0 ? 0 : u > sw - 1 ? sw - 1 : u; v = v < 0 ? 0 : v > sh - 1 ? sh - 1 : v;
        const x0 = u | 0, y0 = v | 0, x1 = Math.min(x0 + 1, sw - 1), y1 = Math.min(y0 + 1, sh - 1), fx = u - x0, fy = v - y0;
        const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4, k = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) o[k + c] = (sd[i00 + c] * (1 - fx) + sd[i10 + c] * fx) * (1 - fy) + (sd[i01 + c] * (1 - fx) + sd[i11 + c] * fx) * fy;
        o[k + 3] = 255;
      }
    }
    og.putImageData(im, 0, 0);
    return out;
  };

  /* =========================== filtros =========================== */
  // fundo estimado (papel + sombra): reduz a ~1/10, desfoca com caixa e volta a ampliar com suavização
  const fundoEstimado = (cv) => {
    const w = cv.width, h = cv.height, peq = reduzirPara(cv, 160), pw = peq.width, ph = peq.height;
    const pd = ctx2d(peq).getImageData(0, 0, pw, ph);
    // «fecho» simples: máximo local (tira o texto escuro do fundo) e depois média
    for (let c = 0; c < 3; c++) {
      const v = new Float32Array(pw * ph); for (let j = 0; j < pw * ph; j++) v[j] = pd.data[j * 4 + c];
      const mx = new Float32Array(pw * ph), r = 3;
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { let M = 0; for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= ph) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx < 0 || xx >= pw) continue; const t = v[yy * pw + xx]; if (t > M) M = t; } } mx[y * pw + x] = M; }
      const b = desfocar(mx, pw, ph, 4);
      for (let j = 0; j < pw * ph; j++) pd.data[j * 4 + c] = b[j];
    }
    ctx2d(peq).putImageData(pd, 0, 0);
    const f = novoCanvas(w, h), g = f.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(peq, 0, 0, w, h);
    return ctx2d(f).getImageData(0, 0, w, h).data;
  };
  const percentis = (d, lo, hi) => { const hist = new Uint32Array(256); let n = 0; for (let i = 0; i < d.length; i += 16) { hist[(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0]++; n++; } let a = 0, pl = 0, ph = 255; for (let v = 0; v < 256; v++) { a += hist[v]; if (a >= n * lo) { pl = v; break; } } a = 0; for (let v = 255; v >= 0; v--) { a += hist[v]; if (a >= n * (1 - hi)) { ph = v; break; } } return [pl, Math.max(pl + 1, ph)]; };
  const esticar = (d, lo = 0.01, hi = 0.99) => { const [a, b] = percentis(d, lo, hi), k = 255 / (b - a); for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] - a) * k; };
  const normalizarFundo = (d, fundo, branco = 245) => { for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, d[i + c] * branco / Math.max(30, fundo[i + c])); };
  const saturar = (d, f) => { for (let i = 0; i < d.length; i += 4) { const m = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; for (let c = 0; c < 3; c++) d[i + c] = m + (d[i + c] - m) * f; } };
  const cinzento = d => { for (let i = 0; i < d.length; i += 4) { const m = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = m; } };
  const nitidez = (d, w, h, q) => { if (q <= 0) return; const s = new Uint8ClampedArray(d); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4; for (let c = 0; c < 3; c++) { const j = i + c; const lap = 4 * s[j] - s[j - 4] - s[j + 4] - s[j - w * 4] - s[j + w * 4]; d[j] = s[j] + q * lap; } } };
  const gama = (d, g) => { const t = new Uint8Array(256); for (let v = 0; v < 256; v++) t[v] = Math.round(255 * Math.pow(v / 255, g)); for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = t[Math.max(0, Math.min(255, d[i + c] | 0))]; };
  const FILTROS = [
    ['original', 'Original'], ['magico', 'Mágico Pro'], ['iluminar', 'Iluminar'], ['melhorado', 'Melhorado'], ['vivas', 'Cores Vivas'],
    ['cinza', 'Cinzento'], ['pb', 'Preto e Branco'], ['sombras', 'Sem Sombras'], ['tinta', 'Poupar Tinta']
  ];
  R.aplicarFiltroDoc = function (cv, filtro, aj = {}) {
    const w = cv.width, h = cv.height, g = ctx2d(cv), im = g.getImageData(0, 0, w, h), d = im.data;
    const precisaFundo = ['magico', 'iluminar', 'cinza', 'pb', 'sombras', 'tinta'].includes(filtro);
    const fundo = precisaFundo ? fundoEstimado(cv) : null;
    const f32 = new Float32Array(d.length); for (let i = 0; i < d.length; i++) f32[i] = d[i];
    switch (filtro) {
      case 'magico': normalizarFundo(f32, fundo, 250); esticar(f32, 0.02, 0.985); saturar(f32, 1.25); gama(f32, 1.12); nitidez(f32, w, h, 0.35); break;
      case 'iluminar': normalizarFundo(f32, fundo, 248); gama(f32, 0.82); break;
      case 'melhorado': esticar(f32, 0.01, 0.99); saturar(f32, 1.1); nitidez(f32, w, h, 0.2); break;
      case 'vivas': esticar(f32, 0.01, 0.99); saturar(f32, 1.55); break;
      case 'cinza': normalizarFundo(f32, fundo, 245); cinzento(f32); esticar(f32, 0.01, 0.99); break;
      case 'sombras': normalizarFundo(f32, fundo, 242); break;
      case 'tinta': normalizarFundo(f32, fundo, 250); cinzento(f32); for (let i = 0; i < f32.length; i += 4) { const v = f32[i] > 205 ? 255 : f32[i] * 1.05; f32[i] = f32[i + 1] = f32[i + 2] = v; } break;
      case 'pb': { // Preto e Branco adaptativo (Sauvola simplificado, sobre o fundo normalizado)
        normalizarFundo(f32, fundo, 245); cinzento(f32);
        const L = new Float32Array(w * h); for (let j = 0; j < w * h; j++) L[j] = f32[j * 4];
        const I = integral(L, w, h), r = Math.max(7, Math.round(Math.min(w, h) / 60));
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = y * w + x, mu = mediaCaixa(I, w, h, x, y, r); const v = L[j] < Math.min(mu * 0.88, 200) ? 0 : 255; f32[j * 4] = f32[j * 4 + 1] = f32[j * 4 + 2] = v; }
        break;
      }
      default: break;
    }
    // ajustes manuais
    const b = (+aj.brilho || 0) * 2, k = 1 + (+aj.contraste || 0) / 80;
    if (b || k !== 1) for (let i = 0; i < f32.length; i += 4) for (let c = 0; c < 3; c++) f32[i + c] = (f32[i + c] - 128) * k + 128 + b;
    if (+aj.nitidez > 0) nitidez(f32, w, h, (+aj.nitidez) / 100 * 0.6);
    for (let i = 0; i < d.length; i += 4) { d[i] = f32[i]; d[i + 1] = f32[i + 1]; d[i + 2] = f32[i + 2]; d[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    return cv;
  };
  const rodar90 = (cv, sentido = 1) => { const c = novoCanvas(cv.height, cv.width), g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(sentido * Math.PI / 2); g.drawImage(cv, -cv.width / 2, -cv.height / 2); return c; };

  /* =========================== PDF =========================== */
  const PAPEIS = { A4: [595.28, 841.89], Carta: [612, 792] };
  R.pdfDigitalizado = function (paginas, papel = 'auto') { // [{jpeg: Uint8Array, w, h}]
    const enc = new TextEncoder(); const partes = []; let pos = 0; const offs = [];
    const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); pos += b.length; };
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const n = paginas.length;
    const obj = (i, corpo) => { offs[i] = pos; add(i + ' 0 obj\n'); corpo(); add('\nendobj\n'); };
    obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => add('<< /Type /Pages /Count ' + n + ' /Kids [' + paginas.map((_, k) => (3 + k * 3) + ' 0 R').join(' ') + '] >>'));
    paginas.forEach((p, k) => {
      const ip = 3 + k * 3, ii = ip + 1, ic = ip + 2;
      let pw, ph, dw, dh, dx, dy;
      if (PAPEIS[papel]) {
        const [a, b] = PAPEIS[papel], deitado = p.w > p.h; pw = deitado ? b : a; ph = deitado ? a : b;
        const mg = 18, e = Math.min((pw - 2 * mg) / p.w, (ph - 2 * mg) / p.h); dw = p.w * e; dh = p.h * e; dx = (pw - dw) / 2; dy = (ph - dh) / 2;
      } else { // tamanho do próprio documento (a 200 ppp)
        pw = dw = p.w / 200 * 72; ph = dh = p.h / 200 * 72; dx = dy = 0;
      }
      const cont = 'q ' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' + dx.toFixed(2) + ' ' + dy.toFixed(2) + ' cm /Im' + k + ' Do Q';
      obj(ip, () => add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw.toFixed(2) + ' ' + ph.toFixed(2) + '] /Resources << /XObject << /Im' + k + ' ' + ii + ' 0 R >> >> /Contents ' + ic + ' 0 R >>'));
      obj(ii, () => { add('<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n'); add(p.jpeg); add('\nendstream'); });
      obj(ic, () => add('<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream'));
    });
    const total = 3 + n * 3; const xref = pos;
    add('xref\n0 ' + total + '\n0000000000 65535 f \n'); for (let i = 1; i < total; i++) add(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
    add('trailer\n<< /Size ' + total + ' /Root 1 0 R /Info << /Producer (SGRH-Maravia) /Title (Documento digitalizado) >> >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(partes, { type: 'application/pdf' });
  };

  /* =========================== interface =========================== */
  const QUALIDADE = { normal: [1754, 0.8], alta: [2480, 0.85], maxima: [3508, 0.9] };
  const ic = (n, cls = 'p') => R.ic ? R.ic(n, cls) : '';
  const carregarImagem = async ficheiro => {
    const bmp = await createImageBitmap(ficheiro, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(ficheiro));
    const e = Math.min(1, 4000 / Math.max(bmp.width, bmp.height)); const c = novoCanvas(bmp.width * e, bmp.height * e);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); try { bmp.close(); } catch (er) { } return c;
  };

  R.digitalizarPro = function (opc = {}) {
    return new Promise(resolver => {
      const st = { pags: [], filtroPadrao: (() => { try { return localStorage.getItem('sgrh-dig-filtro') || 'magico'; } catch (e) { return 'magico'; } })(), papel: 'auto', qualidade: 'alta', formato: opc.formato === 'jpg' ? 'jpg' : 'pdf', auto: false, lanterna: false };
      const raiz = document.createElement('div'); raiz.className = 'dgp'; raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Digitalizar documento');
      document.body.appendChild(raiz);
      let stream = null, relogio = null, terminou = false;
      const pararCamara = () => { clearInterval(relogio); relogio = null; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
      const fechar = v => { if (terminou) return; terminou = true; pararCamara(); document.removeEventListener('keydown', tecla, true); raiz.remove(); resolver(v || null); };
      const tecla = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); if (raiz.querySelector('.dgp-ed')) mostrarPaginas(); else fechar(null); } };
      document.addEventListener('keydown', tecla, true);
      const ent = (ficheiros) => juntar([...ficheiros]);
      const inputFic = (capturar) => { const i = document.createElement('input'); i.type = 'file'; i.accept = capturar ? 'image/*' : 'image/*,application/pdf'; i.multiple = !capturar; if (capturar) i.setAttribute('capture', 'environment'); i.onchange = () => ent(i.files); i.click(); };

      /* ---------- 1. ecrã inicial / visor ---------- */
      const ecraInicial = async () => {
        pararCamara();
        raiz.innerHTML = `<div class="dgp-topo"><button class="dgp-bt" data-a="fechar" aria-label="Fechar">${ic('x')}</button><b>${R.esc(opc.titulo || 'Digitalizar Documento')}</b><span class="dgp-n">${st.pags.length ? st.pags.length + ' página(s)' : ''}</span>${st.pags.length ? `<button class="dgp-bt prim" data-a="paginas">Concluir ${ic('chevron-right')}</button>` : '<span></span>'}</div>
          <div class="dgp-visor"><video playsinline muted autoplay></video><canvas class="dgp-ov"></canvas><div class="dgp-guia">Aponte para o documento, com boa luz</div></div>
          <div class="dgp-base"><button class="dgp-bt" data-a="galeria" title="Escolher imagens do aparelho">${ic('image')}<small>Galeria</small></button>
            <button class="dgp-disparo" data-a="disparar" aria-label="Fotografar"><i></i></button>
            <div class="dgp-op"><button class="dgp-bt ${st.auto ? 'activo' : ''}" data-a="auto" title="Fotografar sozinho quando o documento estiver estável">${ic('scan')}<small>Auto</small></button><button class="dgp-bt" data-a="lanterna" title="Lanterna" hidden>${ic('lightbulb')}<small>Luz</small></button></div></div>`;
        R.iconizar && R.iconizar(raiz);
        ligarBotoes();
        const video = raiz.querySelector('video'), ov = raiz.querySelector('.dgp-ov');
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('sem câmara neste navegador');
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
          if (terminou) return pararCamara();
          video.srcObject = stream; await video.play().catch(() => { });
          const trilha = stream.getVideoTracks()[0];
          try { const cap = trilha.getCapabilities ? trilha.getCapabilities() : {}; if (cap.torch) { const bl = raiz.querySelector('[data-a="lanterna"]'); bl.hidden = false; } if (cap.focusMode && cap.focusMode.includes('continuous')) trilha.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { }); } catch (e) { }
          let ultimo = null, estavelDesde = 0;
          relogio = setInterval(() => {
            if (!video.videoWidth) return;
            const q = R.detectarDocumento(video);
            const r = video.getBoundingClientRect(); ov.width = r.width; ov.height = r.height;
            const e = Math.max(r.width / video.videoWidth, r.height / video.videoHeight), ox = (r.width - video.videoWidth * e) / 2, oy = (r.height - video.videoHeight * e) / 2; // object-fit: cover
            const g = ov.getContext('2d'); g.clearRect(0, 0, ov.width, ov.height);
            raiz.querySelector('.dgp-visor').classList.toggle('achou', !!q);
            if (!q) { ultimo = null; estavelDesde = 0; return; }
            g.fillStyle = 'rgba(40,200,120,.18)'; g.strokeStyle = '#2bd07f'; g.lineWidth = 3; g.beginPath(); q.forEach((p, i) => { const x = ox + p.x * e, y = oy + p.y * e; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke();
            const mov = ultimo ? Math.max(...q.map((p, i) => Math.hypot(p.x - ultimo[i].x, p.y - ultimo[i].y))) / Math.max(video.videoWidth, video.videoHeight) : 1;
            ultimo = q; if (mov < 0.015) { if (!estavelDesde) estavelDesde = Date.now(); } else estavelDesde = 0;
            if (st.auto && estavelDesde && Date.now() - estavelDesde > 1300) { estavelDesde = 0; disparar(); }
          }, 220);
        } catch (e) {
          // sem câmara no navegador (ou sem permissão): câmara do sistema e galeria
          raiz.querySelector('.dgp-visor').innerHTML = `<div class="dgp-semcam">${ic('camera', '')}<p>${R.esc('A câmara não abriu dentro do programa (' + ((e && e.name === 'NotAllowedError') ? 'sem permissão' : (e && e.message) || 'indisponível') + ').')}</p><p class="mudo">Pode fotografar com a câmara do aparelho ou escolher imagens já tiradas.</p><div class="dgp-acc"><button class="btn prim" data-a="sistema">${ic('camera')} Fotografar</button><button class="btn" data-a="galeria">${ic('image')} Escolher Imagens</button></div></div>`;
          raiz.querySelector('.dgp-disparo').disabled = true;
          R.iconizar && R.iconizar(raiz); ligarBotoes();
        }
      };
      const disparar = async () => {
        const video = raiz.querySelector('video'); if (!video || !video.videoWidth) return;
        const c = novoCanvas(video.videoWidth, video.videoHeight); c.getContext('2d').drawImage(video, 0, 0);
        raiz.querySelector('.dgp-visor').classList.add('flash'); setTimeout(() => { const v = raiz.querySelector('.dgp-visor'); v && v.classList.remove('flash'); }, 180);
        await acrescentar(c, true);
        const n = raiz.querySelector('.dgp-n'); if (n) n.textContent = st.pags.length + ' página(s)';
        const topo = raiz.querySelector('.dgp-topo'); if (topo && !topo.querySelector('[data-a="paginas"]')) { const b = document.createElement('button'); b.className = 'dgp-bt prim'; b.dataset.a = 'paginas'; b.innerHTML = 'Concluir ' + ic('chevron-right'); topo.lastElementChild.replaceWith(b); ligarBotoes(); }
      };
      const acrescentar = async (cv, daCamara) => {
        const q = R.detectarDocumento(cv) || cantosPadrao(cv.width, cv.height);
        st.pags.push({ orig: cv, cantos: q, rot: 0, filtro: st.filtroPadrao, aj: { brilho: 0, contraste: 0, nitidez: 0 }, pronto: null, auto: !!R.detectarDocumento(cv) });
        return daCamara;
      };
      const juntar = async fs => {
        if (!fs.length) return;
        const aviso = R.aviso ? R.aviso('A preparar ' + fs.length + ' imagem(ns)…', 'ok') : null;
        for (const f of fs) { try {
          // 2.16.1: um PDF também entra (cada página em 200 ppp), para cortar, endireitar e melhorar como as fotografias
          if (/pdf$/i.test(f.type || '') || /\.pdf$/i.test(f.name || '')) {
            if (!window.pdfjsLib && R.carregarPdfJs) await R.carregarPdfJs();
            const doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
            for (let k = 1; k <= Math.min(doc.numPages, 40); k++) { const pg = await doc.getPage(k); const v1 = pg.getViewport({ scale: 1 }); const vp = pg.getViewport({ scale: Math.min(200 / 72, 3508 / Math.max(v1.width, v1.height)) }); const c = novoCanvas(vp.width, vp.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: g, viewport: vp }).promise; st.pags.push({ orig: c, cantos: [{ x: 0, y: 0 }, { x: c.width, y: 0 }, { x: c.width, y: c.height }, { x: 0, y: c.height }], rot: 0, filtro: 'melhorado', aj: { brilho: 0, contraste: 0, nitidez: 0 }, pronto: null, auto: false }); }
            continue;
          }
          await acrescentar(await carregarImagem(f)); } catch (e) { R.aviso && R.aviso('Não foi possível abrir «' + (f.name || 'imagem') + '».', 'erro'); } }
        pararCamara();
        if (fs.length === 1 && st.pags.length === 1) editar(0); else mostrarPaginas();
      };

      /* ---------- 2. páginas ---------- */
      const processar = p => { // recorte + rotação + filtro (com cache)
        const chave = JSON.stringify([p.cantos, p.rot, p.filtro, p.aj, st.qualidade]);
        if (p.pronto && p.chave === chave) return p.pronto;
        let cv = R.endireitarDocumento(p.orig, p.cantos, QUALIDADE[st.qualidade][0]);
        for (let i = 0; i < ((p.rot % 4) + 4) % 4; i++) cv = rodar90(cv, 1);
        R.aplicarFiltroDoc(cv, p.filtro, p.aj);
        p.pronto = cv; p.chave = chave; p.mini = null; return cv;
      };
      const miniatura = p => { if (!p.mini) p.mini = reduzirPara(processar(p), 360).toDataURL('image/jpeg', 0.75); return p.mini; };
      const mostrarPaginas = () => {
        pararCamara();
        raiz.innerHTML = `<div class="dgp-topo"><button class="dgp-bt" data-a="fechar" aria-label="Cancelar">${ic('x')}</button><b>${st.pags.length} página(s)</b><span></span><button class="dgp-bt prim" data-a="concluir">${ic('check')} Guardar</button></div>
          <div class="dgp-pags">${st.pags.map((p, i) => `<figure class="dgp-pag"><button class="dgp-mini" data-ed="${i}" title="Editar: recorte, filtro, rodar"><img alt="Página ${i + 1}" src="${miniatura(p)}"></button><figcaption><b>${i + 1}</b><span>${R.esc((FILTROS.find(f => f[0] === p.filtro) || [])[1] || '')}</span>
              <button class="dgp-bt peq" data-esq="${i}" title="Passar para antes" ${i ? '' : 'disabled'}>${ic('chevron-left')}</button><button class="dgp-bt peq" data-dir="${i}" title="Passar para depois" ${i < st.pags.length - 1 ? '' : 'disabled'}>${ic('chevron-right')}</button><button class="dgp-bt peq" data-del="${i}" title="Apagar">${ic('trash-2')}</button></figcaption></figure>`).join('')}
            <button class="dgp-mais" data-a="mais">${ic('plus')}<span>Acrescentar página</span></button></div>
          <div class="dgp-base dgp-opcoes">
            <label>Formato<select id="dgp-formato"><option value="pdf">PDF</option><option value="jpg" ${st.pags.length > 1 ? 'disabled' : ''}>JPEG (1 página)</option></select></label>
            <label>Página<select id="dgp-papel"><option value="auto">Tamanho do documento</option><option value="A4">A4</option><option value="Carta">Carta</option></select></label>
            <label>Qualidade<select id="dgp-qual"><option value="normal">Normal (leve)</option><option value="alta">Alta</option><option value="maxima">Máxima</option></select></label></div>`;
        raiz.querySelector('#dgp-formato').value = st.formato; raiz.querySelector('#dgp-papel').value = st.papel; raiz.querySelector('#dgp-qual').value = st.qualidade;
        raiz.querySelector('#dgp-formato').onchange = e => { st.formato = e.target.value; };
        raiz.querySelector('#dgp-papel').onchange = e => { st.papel = e.target.value; };
        raiz.querySelector('#dgp-qual').onchange = e => { st.qualidade = e.target.value; };
        R.iconizar && R.iconizar(raiz); ligarBotoes();
        raiz.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editar(+b.dataset.ed));
        raiz.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { st.pags.splice(+b.dataset.del, 1); st.pags.length ? mostrarPaginas() : ecraInicial(); });
        raiz.querySelectorAll('[data-esq]').forEach(b => b.onclick = () => { const i = +b.dataset.esq; [st.pags[i - 1], st.pags[i]] = [st.pags[i], st.pags[i - 1]]; mostrarPaginas(); });
        raiz.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => { const i = +b.dataset.dir; [st.pags[i + 1], st.pags[i]] = [st.pags[i], st.pags[i + 1]]; mostrarPaginas(); });
      };

      /* ---------- 3. editar uma página: cantos com lupa, filtros com miniaturas, rodar, ajustes ---------- */
      const editar = i => {
        pararCamara();
        const p = st.pags[i]; let modo = 'recorte';
        raiz.innerHTML = `<div class="dgp-topo dgp-ed"><button class="dgp-bt" data-a="paginas" aria-label="Voltar">${ic('arrow-left')}</button><b>Página ${i + 1} de ${st.pags.length}</b><span></span><button class="dgp-bt prim" data-a="ok">${ic('check')} Pronto</button></div>
          <div class="dgp-area"><canvas class="dgp-cv"></canvas><canvas class="dgp-lupa" width="120" height="120" hidden></canvas></div>
          <div class="dgp-tabs" role="tablist"><button role="tab" data-modo="recorte" class="activo">${ic('crop')} Recortar</button><button role="tab" data-modo="filtro">${ic('wand-sparkles')} Filtros</button><button role="tab" data-modo="ajustes">${ic('sun')} Ajustes</button></div>
          <div class="dgp-painel"></div>`;
        R.iconizar && R.iconizar(raiz); ligarBotoes();
        const cv = raiz.querySelector('.dgp-cv'), lupa = raiz.querySelector('.dgp-lupa'), painel = raiz.querySelector('.dgp-painel'), area = raiz.querySelector('.dgp-area');
        let esc = 1;
        const desenharRecorte = () => {
          const aw = area.clientWidth - 16, ah = area.clientHeight - 16; esc = Math.min(aw / p.orig.width, ah / p.orig.height, 1);
          cv.width = Math.round(p.orig.width * esc); cv.height = Math.round(p.orig.height * esc);
          const g = cv.getContext('2d'); g.drawImage(p.orig, 0, 0, cv.width, cv.height);
          g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.rect(0, 0, cv.width, cv.height); p.cantos.forEach((q, k) => k ? g.lineTo(q.x * esc, q.y * esc) : g.moveTo(q.x * esc, q.y * esc)); g.closePath(); g.fill('evenodd');
          g.strokeStyle = '#2bd07f'; g.lineWidth = 2.5; g.beginPath(); p.cantos.forEach((q, k) => k ? g.lineTo(q.x * esc, q.y * esc) : g.moveTo(q.x * esc, q.y * esc)); g.closePath(); g.stroke();
          p.cantos.forEach(q => { g.fillStyle = '#fff'; g.strokeStyle = '#2bd07f'; g.lineWidth = 3; g.beginPath(); g.arc(q.x * esc, q.y * esc, 11, 0, 7); g.fill(); g.stroke(); });
        };
        const desenharResultado = () => { const r = processar(p); const aw = area.clientWidth - 16, ah = area.clientHeight - 16; const e = Math.min(aw / r.width, ah / r.height, 1); cv.width = Math.round(r.width * e); cv.height = Math.round(r.height * e); const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(r, 0, 0, cv.width, cv.height); };
        const pintar = () => { if (modo === 'recorte') desenharRecorte(); else desenharResultado(); };
        // arrastar cantos (rato e dedo) com lupa
        let arr = -1;
        const pt = ev => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * cv.width / esc, y: (ev.clientY - r.top) / r.height * cv.height / esc }; };
        cv.addEventListener('pointerdown', ev => { if (modo !== 'recorte') return; const q = pt(ev); let k = -1, dm = 34 / esc; p.cantos.forEach((c, j) => { const d = Math.hypot(c.x - q.x, c.y - q.y); if (d < dm) { dm = d; k = j; } }); if (k >= 0) { arr = k; cv.setPointerCapture(ev.pointerId); ev.preventDefault(); } });
        cv.addEventListener('pointermove', ev => {
          if (arr < 0) return; const q = pt(ev); p.cantos[arr] = { x: Math.max(0, Math.min(p.orig.width, q.x)), y: Math.max(0, Math.min(p.orig.height, q.y)) }; p.pronto = null; desenharRecorte();
          lupa.hidden = false; const lg = lupa.getContext('2d'), z = 3, r2 = 60 / z / esc; lg.clearRect(0, 0, 120, 120); lg.save(); lg.beginPath(); lg.arc(60, 60, 58, 0, 7); lg.clip(); lg.drawImage(p.orig, p.cantos[arr].x - r2, p.cantos[arr].y - r2, 2 * r2, 2 * r2, 0, 0, 120, 120); lg.restore(); lg.strokeStyle = '#2bd07f'; lg.lineWidth = 2; lg.beginPath(); lg.moveTo(60, 48); lg.lineTo(60, 72); lg.moveTo(48, 60); lg.lineTo(72, 60); lg.stroke();
          const r = cv.getBoundingClientRect(), ar = area.getBoundingClientRect(); lupa.style.left = Math.max(0, Math.min(ar.width - 120, ev.clientX - ar.left - 60)) + 'px'; lupa.style.top = Math.max(0, ev.clientY - ar.top - 150) + 'px'; void r;
        });
        const soltar = () => { if (arr >= 0) { arr = -1; lupa.hidden = true; } };
        cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
        const painelRecorte = () => {
          painel.innerHTML = `<div class="dgp-linha"><button class="btn" data-x="detectar">${ic('scan')} Detectar Bordas</button><button class="btn" data-x="tudo">${ic('maximize')} Imagem Inteira</button><button class="btn" data-x="esq" title="Rodar 90° para a esquerda">${ic('rotate-ccw')} Esquerda</button><button class="btn" data-x="dir" title="Rodar 90° para a direita">${ic('rotate-cw')} Direita</button></div><p class="mudo">${p.auto ? 'Bordas detectadas automaticamente.' : 'Não foi possível detectar as bordas com segurança: ajuste os 4 cantos.'} Arraste os círculos para os cantos do papel; a lupa ajuda a acertar.</p>`;
          R.iconizar && R.iconizar(painel);
          painel.querySelector('[data-x="detectar"]').onclick = () => { const q = R.detectarDocumento(p.orig); if (q) { p.cantos = q; p.auto = true; R.aviso('Bordas detectadas.', 'ok'); } else R.aviso('Não encontrei um documento claro sobre fundo diferente. Ajuste os cantos à mão.', 'aviso'); p.pronto = null; pintar(); };
          painel.querySelector('[data-x="tudo"]').onclick = () => { p.cantos = [{ x: 0, y: 0 }, { x: p.orig.width, y: 0 }, { x: p.orig.width, y: p.orig.height }, { x: 0, y: p.orig.height }]; p.pronto = null; pintar(); };
          painel.querySelector('[data-x="esq"]').onclick = () => { p.rot = (p.rot + 3) % 4; p.pronto = null; modo = 'filtro'; escolherModo('filtro'); };
          painel.querySelector('[data-x="dir"]').onclick = () => { p.rot = (p.rot + 1) % 4; p.pronto = null; modo = 'filtro'; escolherModo('filtro'); };
        };
        const painelFiltros = () => {
          painel.innerHTML = `<div class="dgp-filtros">${FILTROS.map(([k, l]) => `<button class="dgp-fil ${p.filtro === k ? 'activo' : ''}" data-f="${k}"><canvas width="84" height="110"></canvas><span>${l}</span></button>`).join('')}</div><div class="dgp-linha"><button class="btn peq" data-x="todas">Aplicar a todas as páginas</button></div>`;
          // miniaturas reais de cada filtro, a partir de uma redução da página
          setTimeout(() => {
            const base = reduzirPara(R.endireitarDocumento(p.orig, p.cantos, 260), 220);
            let bR = base; for (let k = 0; k < ((p.rot % 4) + 4) % 4; k++) bR = rodar90(bR, 1);
            painel.querySelectorAll('.dgp-fil').forEach(b => { const c = novoCanvas(bR.width, bR.height); c.getContext('2d').drawImage(bR, 0, 0); R.aplicarFiltroDoc(c, b.dataset.f, {}); const t = b.querySelector('canvas'), g = t.getContext('2d'); const e = Math.min(t.width / c.width, t.height / c.height); g.fillStyle = '#eee'; g.fillRect(0, 0, t.width, t.height); g.drawImage(c, (t.width - c.width * e) / 2, (t.height - c.height * e) / 2, c.width * e, c.height * e); });
          }, 30);
          painel.querySelectorAll('.dgp-fil').forEach(b => b.onclick = () => { p.filtro = b.dataset.f; st.filtroPadrao = p.filtro; try { localStorage.setItem('sgrh-dig-filtro', p.filtro); } catch (e) { } painel.querySelectorAll('.dgp-fil').forEach(x => x.classList.toggle('activo', x === b)); setTimeout(pintar, 10); });
          painel.querySelector('[data-x="todas"]').onclick = () => { st.pags.forEach(q => { q.filtro = p.filtro; q.aj = Object.assign({}, p.aj); q.pronto = null; q.mini = null; }); R.aviso('Filtro aplicado a todas as páginas.', 'ok'); };
        };
        const painelAjustes = () => {
          painel.innerHTML = `<div class="dgp-aj">${[['brilho', 'Brilho', -50, 50], ['contraste', 'Contraste', -50, 50], ['nitidez', 'Nitidez', 0, 100]].map(([k, l, a, b]) => `<label>${l}<input type="range" min="${a}" max="${b}" value="${p.aj[k] || 0}" data-aj="${k}"></label>`).join('')}</div><div class="dgp-linha"><button class="btn peq" data-x="repor">Repor</button></div>`;
          let t = null; painel.querySelectorAll('[data-aj]').forEach(r => r.oninput = () => { p.aj[r.dataset.aj] = +r.value; clearTimeout(t); t = setTimeout(pintar, 120); });
          painel.querySelector('[data-x="repor"]').onclick = () => { p.aj = { brilho: 0, contraste: 0, nitidez: 0 }; painelAjustes(); pintar(); };
        };
        const escolherModo = md => { modo = md; raiz.querySelectorAll('[data-modo]').forEach(b => b.classList.toggle('activo', b.dataset.modo === md)); if (md === 'recorte') painelRecorte(); else if (md === 'filtro') painelFiltros(); else painelAjustes(); setTimeout(pintar, 10); };
        raiz.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => escolherModo(b.dataset.modo));
        raiz.querySelector('[data-a="ok"]').onclick = () => { p.mini = null; mostrarPaginas(); };
        escolherModo('recorte');
        // depois de acertar o recorte, o resultado com o filtro aparece sozinho ao mudar de separador
      };

      /* ---------- 4. guardar ---------- */
      const concluir = async () => {
        const bt = raiz.querySelector('[data-a="concluir"]'); if (bt) { bt.disabled = true; bt.textContent = 'A preparar…'; }
        await new Promise(r => setTimeout(r, 30));
        try {
          const [, qj] = QUALIDADE[st.qualidade];
          const nomeBase = (opc.nome || 'Digitalizacao') + '-' + (R.agoraISO ? R.agoraISO() : new Date().toISOString()).slice(0, 16).replace(/[-:T]/g, '');
          if (st.formato === 'jpg' && st.pags.length === 1) {
            const b = await new Promise(ok => processar(st.pags[0]).toBlob(ok, 'image/jpeg', qj));
            return fechar(new File([b], nomeBase + '.jpg', { type: 'image/jpeg', lastModified: Date.now() }));
          }
          const out = [];
          for (const p of st.pags) { const c = processar(p); const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', qj)); out.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height }); }
          const pdf = R.pdfDigitalizado(out, st.papel);
          fechar(new File([pdf], nomeBase + '.pdf', { type: 'application/pdf', lastModified: Date.now() }));
        } catch (e) { R.aviso && R.aviso('Não foi possível criar o ficheiro: ' + e.message, 'erro'); if (bt) { bt.disabled = false; bt.textContent = 'Guardar'; } }
      };

      const ligarBotoes = () => raiz.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'fechar') { if (!st.pags.length || confirm('Sair sem guardar as ' + st.pags.length + ' página(s) digitalizada(s)?')) fechar(null); }
        if (a === 'galeria') inputFic(false);
        if (a === 'sistema') inputFic(true);
        if (a === 'disparar') disparar();
        if (a === 'paginas') mostrarPaginas();
        if (a === 'mais') ecraInicial();
        if (a === 'concluir') concluir();
        if (a === 'auto') { st.auto = !st.auto; b.classList.toggle('activo', st.auto); R.aviso(st.auto ? 'Disparo automático ligado: segure o telemóvel parado sobre o documento.' : 'Disparo automático desligado.', 'ok'); }
        if (a === 'lanterna' && stream) { st.lanterna = !st.lanterna; b.classList.toggle('activo', st.lanterna); stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: st.lanterna }] }).catch(() => { }); }
      });
      // colar uma imagem (Ctrl+V) também entra como página
      raiz.addEventListener('paste', ev => { const fs = [...((ev.clipboardData || {}).files || [])].filter(f => /^image\//.test(f.type)); if (fs.length) juntar(fs); });
      if (opc.ficheiros && opc.ficheiros.length) juntar([...opc.ficheiros]); else ecraInicial();
    });
  };

  // todos os botões «Câmara / Digitalizar», o assistente e as mensagens passam a usar o digitalizador novo
  R.digitalizar = opc => R.digitalizarPro(opc || {});
  R.digitalizador = function (aoTerminar) { return R.digitalizarPro({}).then(f => { if (f && aoTerminar) aoTerminar(f, f.name); else if (f) R.baixar(f.name, f, f.type); return f; }); };
  R._digitalizadorProva = { detectar: R.detectarDocumento, endireitar: R.endireitarDocumento, filtro: R.aplicarFiltroDoc, pdf: R.pdfDigitalizado, FILTROS };
})();

/* SGRH-Marávia 2.14.5 – Homografia projectiva verdadeira para o digitalizador (9–16)
 *
 * A versão anterior mapeava o quadrilátero com transformações afins por triângulos, o que
 * entorta folhas fotografadas de lado. Esta versão resolve a HOMOGRAFIA (transformação
 * projectiva) que leva o rectângulo de destino aos quatro cantos do documento (DLT com 4 pares
 * de pontos, 8 incógnitas por eliminação de Gauss), e faz o mapeamento INVERSO pixel a pixel
 * com INTERPOLAÇÃO BILINEAR: cada pixel do rectângulo final sai do sítio certo da fotografia,
 * com linhas direitas onde eram direitas.
 *
 * Funções puras (sem DOM), para poderem ser testadas em Node (testes/homografia.js).
 * Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  const R = window.R = window.R || {};

  // resolverGauss: eliminação de Gauss com pivotamento parcial (sistema n×n)
  R.gaussResolver = (A, b) => {
    const n = b.length;
    const M = A.map((linha, i) => linha.concat(b[i]));
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let i = col + 1; i < n; i++) if (Math.abs(M[i][col]) > Math.abs(M[piv][col])) piv = i;
      if (Math.abs(M[piv][col]) < 1e-12) throw new Error('sistema singular (cantos colineares?)');
      if (piv !== col) { const t = M[piv]; M[piv] = M[col]; M[col] = t; }
      const p = M[col][col];
      for (let i = col + 1; i < n; i++) {
        const f = M[i][col] / p;
        if (!f) continue;
        for (let j = col; j <= n; j++) M[i][j] -= f * M[col][j];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    return x;
  };

  // homografia: matriz 3×3 (linha principal) que leva o quad dst → src (h33 = 1)
  R.homografia = (dst, src) => {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const x = dst[i].x, y = dst[i].y, X = src[i].x, Y = src[i].y;
      A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y);
    }
    const h = R.gaussResolver(A, b);
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  };

  // aplicarH: (x, y) → (u, v) pela matriz
  R.aplicarH = (m, x, y) => {
    const den = m[6] * x + m[7] * y + m[8];
    return [(m[0] * x + m[1] * y + m[2]) / den, (m[3] * x + m[4] * y + m[5]) / den];
  };

  // amostroBilinear: amostra (u, v) no ImageData de origem (com clamp nas bordas)
  R.amostroBilinear = (d, w, h, u, v, saida) => {
    const x = Math.min(Math.max(u - 0.5, 0), w - 1), y = Math.min(Math.max(v - 0.5, 0), h - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
    const fx = x - x0, fy = y - y0;
    const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4, i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
    for (let k = 0; k < 3; k++) {
      saida[k] = (d[i00 + k] * (1 - fx) + d[i10 + k] * fx) * (1 - fy) + (d[i01 + k] * (1 - fx) + d[i11 + k] * fx) * fy;
    }
    saida[3] = (d[i00 + 3] * (1 - fx) + d[i10 + 3] * fx) * (1 - fy) + (d[i01 + 3] * (1 - fx) + d[i11 + 3] * fx) * fy;
    return saida;
  };

  // recortarComHomografia: do ImageData de origem (com os 4 cantos do documento, em ordem
  // TL, TR, BR, BL) tira o rectângulo W×H endireitado (mapeamento inverso, bilinear).
  // Devolve { dados: Uint8ClampedArray, w: W, h: H }.
  R.recortarComHomografia = (origem, w0, h0, cantos, W, H) => {
    const dst = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }];
    const m = R.homografia(dst, cantos);
    const out = new Uint8ClampedArray(W * H * 4);
    const px = [0, 0, 0, 0];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const [u, v] = R.aplicarH(m, x, y);
        R.amostroBilinear(origem, w0, h0, u, v, px);
        const o = (y * W + x) * 4;
        out[o] = px[0]; out[o + 1] = px[1]; out[o + 2] = px[2]; out[o + 3] = px[3];
      }
    }
    return { dados: out, w: W, h: H, matriz: m };
  };
})();

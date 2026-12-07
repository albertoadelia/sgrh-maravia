/* SGRH-Marávia 2.15.2 – Fase 3 do plano: carreiras e desempenho.
   3.1 Elegibilidade com TODOS os activos e o estado de cada critério; lista classificativa também
       para quem ainda não está enquadrado (só consulta); sugestão de enquadramento pela classe antiga.
   3.2 Mudança e conversão de carreira: exige a habilitação e nunca propõe um acto que faça a pessoa
       ganhar menos (Lei n.º 4/2022 – EGFAE; Decreto n.º 28/2022 – REGFAE, revisto pelo Decreto n.º 32/2023;
       Decreto n.º 36/2025 – Regulamento do Subsistema de Carreiras e Remuneração).
   3.3 Extracção em lote das fichas de avaliação anexadas.
   3.4 Todos os anexos (incluindo as fichas do radar de desempenho) abrem no visualizador interno.
   3.5 Revisão das carreiras: nomes que não existem no SCR, com a carreira mais parecida. */
'use strict';
(function () {
  if (!window.R) return;

  /* ---------------- 3.1 Estado de cada critério ---------------- */
  R.criteriosDe = function (f) {
    const e = R.elegibilidade(f), p = R.potencial(f), c = R.carreira(f.carreira);
    const av = R.ultimasAvaliacoes(f.id, 3);
    const crit = [];
    const ok = (n, v, txt) => crit.push({ n, v, txt });
    ok('Carreira reconhecida', !!c, c ? c.n : (f.carreira ? '«' + f.carreira + '» não existe no SCR' : 'por indicar'));
    ok('Enquadramento TSU', !!(f.nivelTSU && f.escalaoTSU), f.nivelTSU && f.escalaoTSU ? 'Nível ' + f.nivelTSU + ', escalão ' + f.escalaoTSU : 'por preencher' + (f.classe ? ' (classe antiga ' + R.classeAntiga(f) + ')' : ''));
    const minimo = e.promocao ? R.cfg.anosMinUltimoEscalao : R.cfg.anosMinEscalao;
    ok('Tempo no escalão', p.tEsc != null && p.tEsc >= (minimo || 2), p.tEsc == null ? 'sem datas (ingresso, carreira ou escalão)' : R.tempoTexto(p.tEsc) + ' (mínimo ' + (minimo || 2) + ' anos)');
    ok('Avaliação de desempenho', !!((e.progressao && e.progressao.avaliacaoOk) || (e.promocao && e.promocao.avaliacaoOk)), av.length ? av.map(a => a.ano + ': ' + a.cl.n).join('; ') : 'sem avaliações classificadas');
    ok('Habilitação', !!f.nivelAcademico, f.nivelAcademico || 'por indicar');
    let res = 'Falta: ' + crit.filter(x => !x.v).map(x => x.n.toLowerCase()).join(', '), cls = 'lar';
    if (e.progressao && e.progressao.possivel) { res = 'Progressão ' + e.progressao.de + ' → ' + e.progressao.para + (e.progressao.avaliacaoOk ? '' : ' (confirmar avaliação)'); cls = e.progressao.avaliacaoOk ? 'verde' : 'azul'; }
    else if (e.promocao && e.promocao.possivel) { res = 'Promoção ' + e.promocao.de + ' → ' + e.promocao.para + (e.promocao.avaliacaoOk ? '' : ' (confirmar avaliação)'); cls = e.promocao.avaliacaoOk ? 'verde' : 'azul'; }
    else if (!crit.some(x => !x.v)) { res = 'Último nível da carreira ou sem acto devido'; cls = 'cinza'; }
    return { f, e, p, crit, res, cls };
  };
  R.criteriosTabela = function (el, linhas) {
    const l = linhas.map(x => Object.assign({ id: x.f.id }, R.criteriosDe(x.f)));
    const marca = (c) => c.v ? `<span class="etiqueta verde" title="${R.esc(c.txt)}">${R.ic('check', 'p')}</span> <small>${R.esc(c.txt)}</small>` : `<span class="etiqueta lar" title="${R.esc(c.txt)}">${R.ic('x', 'p')}</span> <small>${R.esc(c.txt)}</small>`;
    R.tabela(el, {
      linhas: l, nomeExport: 'Situação de cada critério (todos os activos)',
      cols: [{ l: 'Nome', v: x => x.f.nome },
        ...['Enquadramento TSU', 'Tempo no escalão', 'Avaliação de desempenho', 'Habilitação'].map(n => ({ l: n, v: x => { const c = x.crit.find(y => y.n === n); return (c.v ? 'Sim – ' : 'Não – ') + c.txt; }, f: x => marca(x.crit.find(y => y.n === n)) })),
        { l: 'Resultado', v: x => x.res, f: x => `<span class="etiqueta ${x.cls}">${R.esc(x.res)}</span>` }],
      aoClicar: id => R.irPara('#/funcionario/' + id + '/carreira')
    });
  };

  /* Sugestão de enquadramento: pelo vencimento actual (folha) escolhe o primeiro nível/escalão da carreira que o garante */
  R.sugerirEnquadramento = function (f) {
    const c = R.carreira(f.carreira); if (!c) return null;
    const venc = +((f.folhaSalario || {}).vencimentoBase || f.vencimentoBase || 0);
    if (!venc) return { nivel: c.min, escalao: R.ESC_PRIMEIRO, motivo: 'sem vencimento na folha: início da carreira' };
    for (let n = c.min; n <= c.max; n++) for (const e of R.ESCALOES) { const s = R.salario(n, e); if (s && s >= venc) return { nivel: n, escalao: e, motivo: 'primeiro nível e escalão que garante ' + R.mt(venc) }; }
    return { nivel: c.max, escalao: R.ESC_ULTIMO, motivo: 'vencimento acima da carreira: topo' };
  };

  /* ---------------- 3.2 Regras da mudança e da conversão ---------------- */
  R.BASE_LEGAL_CARREIRAS = 'Lei n.º 4/2022 (Estatuto Geral dos Funcionários e Agentes do Estado – EGFAE); Decreto n.º 28/2022 (Regulamento do EGFAE – REGFAE), revisto pelo Decreto n.º 32/2023; Decreto n.º 36/2025 (Regulamento do Subsistema de Carreiras e Remuneração).';
  const mudAnt = R.mudancasCarreira;
  if (mudAnt && !mudAnt._v2153) {
    R.mudancasCarreira = function (fs) {
      return mudAnt.call(this, fs).map(x => {
        const f = R.porId('funcionarios', x.id) || {};
        if (!f.nivelAcademico) return Object.assign(x, { situacao: 'habilitação por comprovar', regra: 'Sem a habilitação registada e comprovada não há mudança nem conversão.' });
        if (!x.sd) return Object.assign(x, { situacao: 'enquadrar na TSU primeiro', regra: 'Sem nível e escalão actuais não se sabe o vencimento a garantir.' });
        if (x.dif < 0) return Object.assign(x, { situacao: 'sem vantagem – não proposta', regra: 'Perderia ' + R.mt(-x.dif) + ' por mês: o acto não pode prejudicar o funcionário.' });
        return Object.assign(x, { regra: 'Entra no escalão inicial do primeiro nível que garante, pelo menos, o vencimento actual.' });
      });
    };
    R.mudancasCarreira._v2153 = true;
  }
  R.envolverRota && R.envolverRota('/carreira', el => {
    const st = R.estado.carreira || {};
    if (st.sep === 'mudanca' && !el.querySelector('#bl-car')) {
      const c = el.querySelector('#car-corpo'); if (!c) return;
      c.insertAdjacentHTML('afterbegin', `<div class="caixa-info" id="bl-car" style="margin-bottom:12px"><b>Regras aplicadas.</b> (1) A <b>mudança</b> exige a habilitação exigida pela carreira de destino, registada e comprovada; (2) a <b>conversão</b> exige que a pessoa exerça de facto as funções da carreira de destino e tenha a habilitação que ela pede; (3) em ambos os casos entra no escalão inicial do primeiro nível que garante, pelo menos, o vencimento actual — um acto que reduza o vencimento <b>não é proposto</b>. <br><small class="mudo">Base: ${R.esc(R.BASE_LEGAL_CARREIRAS)}</small></div>`);
    }
    if (st.sep === 'tabela' && !el.querySelector('#rev-car')) {
      const c = el.querySelector('#car-corpo'); if (!c) return;
      const nomes = R.CARREIRAS.map(x => x.n);
      const prox = n => { const a = String(n || '').toLowerCase(); let m = null, d = 1e9; nomes.forEach(x => { const k = R.distanciaTexto ? R.distanciaTexto(a, x.toLowerCase()) : lev(a, x.toLowerCase()); if (k < d) { d = k; m = x; } }); return m; };
      const fora = R.dados.funcionarios.filter(R.activo).filter(f => f.carreira && !R.carreira(f.carreira));
      const grupos = {}; fora.forEach(f => (grupos[f.carreira] = grupos[f.carreira] || []).push(f));
      c.insertAdjacentHTML('afterbegin', `<div class="cartao" id="rev-car"><h3>${R.ic('alert-triangle', 'p')} Revisão das Carreiras</h3>${Object.keys(grupos).length ? `<p class="mudo" style="margin-top:0">Estas carreiras não existem no SCR: as pessoas não entram na elegibilidade, nas listas nem no impacto orçamental. Corrija na ficha (ou em lote, na importação).</p><table class="simples"><thead><tr><th>Carreira registada</th><th class="num">Pessoas</th><th>Carreira do SCR mais parecida</th></tr></thead><tbody>${Object.entries(grupos).map(([k, v]) => `<tr><td>${R.esc(k)}</td><td class="num">${v.length}</td><td>${R.esc(prox(k) || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="mudo" style="margin:0">Todas as carreiras do pessoal activo existem no SCR.</p>'}</div>`);
      R.iconizar && R.iconizar(c);
    }
  });
  function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const q = [i]; for (let j = 1; j <= n; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[n]; }
  R.distanciaTexto = R.distanciaTexto || lev;

  /* ---------------- 3.3 Extracção em lote das fichas de avaliação ---------------- */
  R.fichasPorExtrair = function () {
    const lidas = new Set((R.dados.avaliacoes || []).map(a => a.anexoOrigem).filter(Boolean));
    return (R.dados.anexos || []).filter(a => !a.apagado && R.eFichaAvaliacaoAnexo && R.eFichaAvaliacaoAnexo(a) && !lidas.has(a.id) && R.porId('funcionarios', a.funcionarioId));
  };
  R.extrairFichasEmLote = async function () {
    const l = R.fichasPorExtrair();
    if (!l.length) { R.aviso('Não há fichas de avaliação anexadas por extrair.', 'ok'); return { feitas: 0, total: 0 }; }
    if (!await R.confirmar(`Há ${l.length} ficha(s) de avaliação anexada(s) ainda não passadas às avaliações. Cada uma abre a leitura para confirmar as notas antes de gravar. Começar?`)) return { feitas: 0, total: l.length };
    let feitas = 0;
    for (let i = 0; i < l.length; i++) {
      const a = l[i], f = R.porId('funcionarios', a.funcionarioId);
      R.aviso(`Ficha ${i + 1} de ${l.length}: ${f.nome}`, 'info');
      try { if (await R.aplicarLeituraDeFichaAnexada(a)) feitas++; else if (i < l.length - 1 && !await R.confirmar('Ficha não aplicada. Continuar com a seguinte?')) break; }
      catch (e) { R.erro(e); if (!await R.confirmar('Erro nesta ficha. Continuar com a seguinte?')) break; }
    }
    R.aviso(`${feitas} de ${l.length} ficha(s) passadas às avaliações.`, feitas ? 'ok' : 'aviso');
    R.encaminhar && R.encaminhar();
    return { feitas, total: l.length };
  };
  R.envolverRota && R.envolverRota('/avaliacao', el => {
    if (el.querySelector('#av-lote') || !R.pode('editar')) return;
    const n = R.fichasPorExtrair().length;
    const cab = el.querySelector('.cab-pagina .accoes') || el.querySelector('.cab-pagina'); if (!cab) return;
    const b = document.createElement('button'); b.className = 'btn'; b.id = 'av-lote'; b.type = 'button';
    b.innerHTML = `${R.ic('scan-text', 'p')} Extrair Fichas Anexadas${n ? ` <span class="etiqueta lar">${n}</span>` : ''}`; b.title = 'Ler em lote as fichas de avaliação anexadas que ainda não passaram às avaliações';
    b.onclick = () => R.extrairFichasEmLote();
    cab.appendChild(b); R.iconizar && R.iconizar(b);
  });

  /* ---------------- 3.4 Anexos abrem no visualizador interno ---------------- */
  const RE_INT = /^\/(anexos|biblioteca|fotos-utilizadores)\//;
  window.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.hasAttribute('download') || a.dataset.externo != null) return;
    let u; try { u = new URL(a.getAttribute('href'), location.href); } catch (_) { return; }
    if (u.origin !== location.origin || !RE_INT.test(u.pathname) || /[?&]baixar=1/.test(u.search) || !R.verFicheiro) return;
    e.preventDefault(); e.stopPropagation();
    const nome = a.dataset.nome || decodeURIComponent(u.pathname.split('/').pop());
    R.verFicheiro(u.pathname + u.search, nome);
  }, true);
})();

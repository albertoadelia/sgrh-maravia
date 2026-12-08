/* SGRH-Marávia 2.20.0 – terceira ronda do plano (PLANO-2.20.0, 8/12/2026).
   1. Fichas de avaliação: o editor mostra o MODELO (anual SIGEDAP, três períodos Docente 2002, semestral só
      no SAD 2026) e mudar o modelo CONVERTE as notas; fichas que ficaram no SAD 2026 antes de 2027 são
      assinaladas e corrigidas (uma a uma ou em lote); «Limpar e refazer a leitura»; a ficha de cada
      funcionário e porquê; «Extrair Fichas Anexadas» mostra cada ficha antes de a ler e faz o balanço no
      fim; o assistente aceita PDF (texto ou imagem).
   Skills: ui-ux-pro-max (estado do sistema sempre visível, prevenção de erros com conversão reversível,
   alvos ≥ 44 px), ux-copy (mensagens que dizem o que acontece e o que fazer).
   Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  if (!window.R) return;
  const WEB = () => !!window.SGRH_WEB;
  const vazio = v => v === '' || v == null;

  /* ======================= 1. FICHAS DE AVALIAÇÃO ======================= */

  /* Modelo de cada «categoria» (R.SAD): nome curto, periodicidade e fonte */
  const SEMESTRAIS = ['direccao', 'tecnico', 'apoio'];
  R.infoModeloFicha = function (cat) {
    const def = R.SAD[cat] || {};
    const m = Object.values(R.MODELOS_FICHA || {}).find(x => x.cat === cat) || (SEMESTRAIS.includes(cat) ? R.MODELOS_FICHA.sad2026 : null) || {};
    const periodo = cat === 'docente200' ? 'Três períodos lectivos (200 pontos)' : SEMESTRAIS.includes(cat) ? 'Semestral – I e II semestre (SAD 2026)' : def.anual ? 'Anual – uma pontuação por critério' : 'Semestral';
    return { curto: R.nomeCurtoModelo ? R.nomeCurtoModelo(cat) : (def.nome || cat), nome: def.nome || '', periodo, fonte: m.fonte || '', semestral: SEMESTRAIS.includes(cat) };
  };
  R.opcoesModeloFicha = function (sel) {
    const op = k => R.SAD[k] ? `<option value="${k}" ${k === sel ? 'selected' : ''}>${R.esc(R.nomeCurtoModelo(k))}</option>` : '';
    const grupos = [
      ['Anual – SIGEDAP (2009 a 2026)', ['sigedapTec', 'sigedapApoio', 'sigedapChefia']],
      ['Docentes em sala de aula', ['docente', 'docente200']],
      ['Semestral – SAD 2026 (a partir de 2027)', ['tecnico', 'apoio', 'direccao']],
      ['Modelos antigos', ['antiga'].concat(sel === 'sigedap' ? ['sigedap'] : [])],
    ];
    const conhecidos = [].concat(...grupos.map(g => g[1]));
    const outros = Object.keys(R.SAD).filter(k => !conhecidos.includes(k) && k === sel);
    return grupos.map(([t, ks]) => `<optgroup label="${R.esc(t)}">${ks.map(op).join('')}</optgroup>`).join('') + outros.map(op).join('');
  };

  /* Conversão de notas entre modelos: o mesmo critério com outras palavras («Cumprimento de metas» =
     «Cumprimento das metas») também passa. Os critérios sem correspondência ficam por preencher (nunca 0). */
  const PALAVRAS_VAZIAS = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'em', 'o', 'a', 'os', 'as', 'no', 'na', 'nos', 'nas', 'ao', 'aos', 'para', 'com', 'sua']);
  const SINONIMOS = {
    'cumprimento objectivos politicas estrategias planos': 'cumprimento objectivos planos',
    'cumprimento objectivos unidade organica': 'cumprimento objectivos planos',
    'apresentacao compostura': 'apresentacao postura',
    'cumprimento actividades acordadas': 'cumprimento objectivos planos',
    'cumprimento prazos plano': 'cumprimento prazos',
    'responsabilidade uso meios': 'uso conservacao meios',
  };
  const chaveCriterio = t => { const n = String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w && !PALAVRAS_VAZIAS.has(w)).join(' '); return SINONIMOS[n] || n; };
  R.chaveCriterio = chaveCriterio;
  R.converterPontos = function (deCat, paraCat, pontos) {
    const de = R.SAD[deCat], para = R.SAD[paraCat]; if (!de || !para || !pontos) return { pontos: pontos || {}, passaram: 0, ficaram: 0 };
    const porNome = {}; de.grupos.forEach((g, gi) => g.c.forEach((c, ci) => { const v = pontos[gi + '-' + ci]; if (!vazio(v)) porNome[chaveCriterio(c)] = v; }));
    const out = {}; let passaram = 0, ficaram = 0;
    para.grupos.forEach((g, gi) => g.c.forEach((c, ci) => { const v = porNome[chaveCriterio(c)]; if (v != null) { out[gi + '-' + ci] = v; passaram++; } else ficaram++; }));
    return { pontos: out, passaram, ficaram };
  };
  // a ficha passa a outro modelo; semestral → anual usa a média dos dois semestres (por critério)
  R.converterFicha = function (a, para) {
    const de = a.categoria; const defDe = R.SAD[de] || {}, defPara = R.SAD[para] || {};
    const p = a.pontos || { s1: {}, s2: {} }; let media = false;
    const anualDe = !!defDe.anual || !!a.soAnual, anualPara = !!defPara.anual;
    a.modeloAnterior = { categoria: de, pontos: JSON.parse(JSON.stringify(p)), em: R.agoraISO ? R.agoraISO() : new Date().toISOString() };
    let res;
    if (!anualDe && anualPara) {
      const junta = {}; const ks = new Set(Object.keys(p.s1 || {}).concat(Object.keys(p.s2 || {})));
      ks.forEach(k => { const v1 = (p.s1 || {})[k], v2 = (p.s2 || {})[k]; if (!vazio(v1) && !vazio(v2)) { junta[k] = Math.round((+v1 + +v2) / 2 * 100) / 100; media = true; } else if (!vazio(v1)) junta[k] = +v1; else if (!vazio(v2)) junta[k] = +v2; });
      res = R.converterPontos(de, para, junta); a.pontos = { s1: res.pontos, s2: {} };
    } else if (anualDe) {
      res = R.converterPontos(de, para, p.s1 || {}); a.pontos = { s1: res.pontos, s2: {} };
    } else {
      const r1 = R.converterPontos(de, para, p.s1 || {}), r2 = R.converterPontos(de, para, p.s2 || {});
      a.pontos = { s1: r1.pontos, s2: r2.pontos }; res = { passaram: Math.max(r1.passaram, r2.passaram), ficaram: Math.min(r1.ficaram, r2.ficaram) };
    }
    a.categoria = para; if (anualPara) a.soAnual = false;
    R.recalcularFicha(a);
    return { passaram: res.passaram, ficaram: res.ficaram, media };
  };
  // s1, s2 e final a partir das notas (mesma regra do editor); sem notas, a nota final histórica fica
  R.recalcularFicha = function (a) {
    if (a.categoria === 'docente200') return a;
    const p = a.pontos || {}; const tem = k => Object.values(p[k] || {}).some(v => !vazio(v));
    const c1 = R.calcSAD(a.categoria, p.s1 || {}), c2 = R.calcSAD(a.categoria, p.s2 || {});
    if ((R.SAD[a.categoria] || {}).anual || a.soAnual) { if (tem('s1')) { a.s1 = c1.total; a.final = c1.total; } a.s2 = ''; }
    else { a.s1 = tem('s1') ? c1.total : ''; a.s2 = tem('s2') ? c2.total : ''; if (tem('s1') && tem('s2')) a.final = Math.round((c1.total + c2.total) / 2 * 100) / 100; }
    return a;
  };

  /* A ficha de cada funcionário, por ano, e PORQUÊ */
  R.fichaDoFuncionario = function (f, ano) {
    ano = +ano || new Date().getFullYear() - 1;
    const chave = R.modeloFichaPorOmissao(ano, f); const cat = R.catDeModeloFicha(chave, f);
    const func = f.funcao ? `«${f.funcao}»` : '';
    let razao;
    if (f.categoriaSAD) razao = `a ficha foi escolhida à mão na ficha do funcionário (campo «Ficha de avaliação»)`;
    else if (R.emSala(f)) razao = `é docente em sala de aula${func ? ' (função ' + func + ')' : ''}`;
    else if (R.eDocente(f) && R.FUNCOES_CHEFIA && R.FUNCOES_CHEFIA.test(f.funcao || '')) razao = `é docente com função de direcção ou chefia (${func}): avalia-se na ficha de chefia`;
    else if (R.eDocente(f)) razao = `é docente em funções administrativas${func ? ' (' + func + ')' : ''}: avalia-se como técnico`;
    else if (R.FUNCOES_CHEFIA && R.FUNCOES_CHEFIA.test(f.funcao || '')) razao = `exerce funções de direcção ou chefia (${func})`;
    else { const c = R.carreira(f.carreira); razao = c ? `a carreira «${c.n}» é de pessoal ${c.sad === 'apoio' ? 'de apoio geral' : c.sad === 'direccao' ? 'de direcção' : 'técnico e administrativo'}` : `sem carreira reconhecida no SCR – propõe-se a ficha do técnico`; }
    const tipo = R.emSala(f) ? 'Docente em sala de aula' : cat === 'sigedapChefia' || cat === 'direccao' ? 'Chefia' : cat === 'sigedapApoio' || cat === 'apoio' ? 'Apoio' : 'Técnico';
    return { ano, chave, cat, curto: R.nomeCurtoModelo(cat), periodo: R.infoModeloFicha(cat).periodo, tipo, razao };
  };
  R.cartaoFichaDoFuncionario = function (f) {
    const a1 = new Date().getFullYear() - 1;
    const agora = R.fichaDoFuncionario(f, a1), sad = R.fichaDoFuncionario(f, 2027);
    return `<div class="caixa-info ficha-de-quem" id="ficha-de-quem">${R.ic('file-check-2', 'p')} <b>A ficha de ${R.esc((f.nome || '').split(' ')[0])}: ${R.esc(agora.tipo)}.</b> Até 2026 usa a <b>${R.esc(agora.curto)}</b> (${R.esc(agora.periodo.toLowerCase())})${sad.cat !== agora.cat ? `; a partir de 2027, a <b>${R.esc(sad.curto)}</b>` : ''}. <span class="mudo">Porquê: ${R.esc(agora.razao)}. O modelo de cada folha em papel manda sempre – pode mudá-lo na própria ficha.</span></div>`;
  };
  (function () {
    const av = R.sepFicha && R.sepFicha.avaliacoes; if (!av) return;
    R.sepFicha.avaliacoes = function (c, f) { av(c, f); if (!c.querySelector('#ficha-de-quem')) c.insertAdjacentHTML('afterbegin', R.cartaoFichaDoFuncionario(f)); R.iconizar && R.iconizar(c); };
  })();

  /* Fichas que ficaram no modelo semestral do SAD 2026 antes de 2027 (lidas antes da 2.18.0) */
  R.fichaNoModeloErrado = function (a, f) {
    if (!a || !SEMESTRAIS.includes(a.categoria) || +a.ano >= 2027) return null;
    const anx = a.anexoOrigem && R.porId('anexos', a.anexoOrigem);
    const folha = anx && anx.textoOCR && R.modeloPelaFolha ? R.modeloPelaFolha(anx.textoOCR, a.ano) : {};
    let chave = folha.modelo && folha.modelo !== 'sad2026' ? folha.modelo : (f && f.id ? R.modeloFichaPorOmissao(a.ano, f) : 'sigedapTec');
    if (chave === 'sad2026') chave = { direccao: 'sigedapChefia', apoio: 'sigedapApoio' }[a.categoria] || 'sigedapTec';
    const cat = R.catDeModeloFicha(chave, f);
    if (!cat || SEMESTRAIS.includes(cat)) return null;
    const pela = folha.modelo ? 'Pela folha anexada' : 'Pela carreira e pelo ano';
    return { cat, curto: R.nomeCurtoModelo(cat), razao: `Esta ficha de ${a.ano} está no modelo semestral do SAD 2026, que só se usa a partir de 2027 (as fichas lidas antes da versão 2.18.0 ficaram assim). ${pela}, a ficha certa é a ${R.nomeCurtoModelo(cat)} (${R.infoModeloFicha(cat).periodo.toLowerCase()}). As notas passam para o modelo certo${Object.keys((a.pontos || {}).s2 || {}).length ? ' (média dos dois semestres)' : ''}.` };
  };
  R.fichasNoModeloErrado = () => (R.dados.avaliacoes || []).map(a => ({ a, f: R.porId('funcionarios', a.funcionarioId) || {} })).map(x => Object.assign(x, { s: R.fichaNoModeloErrado(x.a, x.f) })).filter(x => x.s);
  R.reverModelosFichas = async function () {
    const l = R.fichasNoModeloErrado();
    if (!l.length) return R.aviso('Nenhuma ficha anterior a 2027 está no modelo semestral do SAD 2026.', 'ok');
    const r = await R.modal({
      titulo: 'Rever o Modelo das Fichas', largura: 'largo',
      corpo: `<p style="margin-top:0">Estas ${l.length} ficha(s) são de anos anteriores a 2027 mas estão no modelo <b>semestral</b> do SAD 2026 (aparecem com I e II semestre). Marque as que passam para o modelo anual proposto: as notas são convertidas (média dos semestres quando há dois) e o modelo anterior fica guardado na ficha.</p>
        <div class="tabela-env rolavel"><table class="tab"><thead><tr><th><input type="checkbox" id="rm-todos" checked aria-label="Marcar todas" style="width:auto;min-width:0"></th><th>Funcionário</th><th>Ano</th><th>Modelo actual</th><th>Passa para</th></tr></thead><tbody>
        ${l.map((x, i) => `<tr><td><input type="checkbox" data-rm="${i}" checked style="width:auto;min-width:0"></td><td>${R.esc(x.f.nome || x.a.funcionarioNome || '')}</td><td>${x.a.ano}</td><td>${R.esc(R.nomeCurtoModelo(x.a.categoria))}</td><td><b>${R.esc(x.s.curto)}</b></td></tr>`).join('')}</tbody></table></div>`,
      aoAbrir: m => { const t = m.querySelector('#rm-todos'); t.onchange = () => m.querySelectorAll('[data-rm]').forEach(c => c.checked = t.checked); },
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Converter as Marcadas', cls: 'prim', acc: m => [...m.querySelectorAll('[data-rm]:checked')].map(c => +c.dataset.rm) }]
    });
    if (!r || r === true || !r.length) return;
    let p = 0, fic = 0; const grava = [];
    r.forEach(i => { const x = l[i]; const a = JSON.parse(JSON.stringify(x.a)); if (x.s.cat === 'docente200') return; const c = R.converterFicha(a, x.s.cat); p += c.passaram; fic += c.ficaram; grava.push(a); });
    if (grava.length) await R.gravar('avaliacoes', grava);
    R.aviso(`${grava.length} ficha(s) passaram ao modelo anual: ${p} nota(s) convertidas, ${fic} critério(s) por preencher.`, 'ok');
    R.encaminhar && R.encaminhar();
  };

  // «Limpar e refazer»: o que foi lido da folha sai; a ficha anexada e o plano de actividades ficam
  const LIDOS = ['comAval1', 'comAvd1', 'comAval2', 'comAvd2', 'reconhecimento', 'necessidadesFormacao', 'recomendacoes', 'observacoes', 'despacho', 'avaliador', 'funcaoAvaliador', 'nomeAvaliadoLido', 'dataAssAvaliado', 'dataAssAvaliador', 'nomeHomologador', 'entidadeHomologacao', 'dataHomologacao', 'carimbo', 'classificacaoEscrita', 'folhaUsada', 'lidoDaFichaEm'];
  R.limparLeituraFicha = function (a) {
    a.leituraAnterior = { pontos: a.pontos, s1: a.s1, s2: a.s2, final: a.final, em: R.agoraISO ? R.agoraISO() : '' };
    a.pontos = { s1: {}, s2: {} }; a.s1 = ''; a.s2 = ''; a.final = '';
    LIDOS.forEach(k => { if (k in a) a[k] = ''; });
    if (a.periodos) a.periodos = { p1: {}, p2: {}, p3: {} };
    return a;
  };
  R.nomesParecidos = function (x, y) {
    const t = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && !PALAVRAS_VAZIAS.has(w));
    const a = t(x), b = new Set(t(y)); if (!a.length || !b.size) return true;
    const comuns = a.filter(w => b.has(w)).length;
    return comuns >= Math.min(2, a.length, b.size);
  };

  // página Avaliação: botão «Rever Modelos» quando há fichas no modelo errado
  R.envolverRota && R.envolverRota('/avaliacao', el => {
    if (!R.pode('editar') || el.querySelector('#av-rever')) return;
    const n = R.fichasNoModeloErrado().length; if (!n) return;
    const cab = el.querySelector('.cab-pagina .accoes'); if (!cab) return;
    const b = document.createElement('button'); b.className = 'btn'; b.id = 'av-rever'; b.type = 'button';
    b.innerHTML = `${R.ic('alert-triangle', 'p')} Rever Modelos <span class="etiqueta lar">${n}</span>`; b.title = 'Fichas anteriores a 2027 que ficaram no modelo semestral do SAD 2026';
    b.onclick = () => R.reverModelosFichas(); cab.appendChild(b);
  });

  /* «Extrair Fichas Anexadas»: antes de cada ficha mostra qual é; no fim, o balanço */
  const miniatura = async (anx, alvo) => {
    try {
      const blob = await R.obterBlob('/anexos/' + anx.ficheiro);
      if (!blob.name) try { Object.defineProperty(blob, 'name', { value: anx.nomeOriginal || anx.ficheiro }); } catch (e) { }
      const pg = await R.paginasDeFicheiro(blob, 1, 360);
      const cv = pg[0]; cv.style.cssText = 'width:100%;height:auto;display:block;background:#fff;border-radius:4px';
      alvo.innerHTML = ''; alvo.appendChild(cv);
      if (pg.paginasPdf > 1) alvo.insertAdjacentHTML('beforeend', `<small class="mudo">${pg.paginasPdf} páginas – lêem-se todas</small>`);
    } catch (e) { alvo.innerHTML = `<div class="vazio" style="padding:20px">Sem miniatura (${R.esc(e.message || 'ficheiro ilegível')})</div>`; }
  };
  R.extrairFichasEmLote = async function () {
    const l = R.fichasPorExtrair();
    if (!l.length) { R.aviso('Não há fichas de avaliação anexadas por extrair.', 'ok'); return { feitas: 0, total: 0 }; }
    const res = [];
    for (let i = 0; i < l.length; i++) {
      const a = l[i], f = R.porId('funcionarios', a.funcionarioId) || {};
      const anoLido = (R.anoDoPeriodo && R.anoDoPeriodo(a.textoOCR || '')) || '';
      const folha = R.modeloPelaFolha ? R.modeloPelaFolha(a.textoOCR || '', anoLido || a.ano) : {};
      const ja = anoLido && (R.dados.avaliacoes || []).find(v => v.funcionarioId === f.id && String(v.ano) === String(anoLido));
      const escolha = await R.modal({
        titulo: `Ficha ${i + 1} de ${l.length}`, largura: 'largo',
        corpo: `<div class="lote-ficha"><div class="lote-mini" aria-label="Miniatura da primeira página"><div class="vazio" style="padding:20px">A preparar a miniatura…</div></div>
          <div><h3 style="margin-top:0">${R.esc(f.nome || 'Funcionário')}</h3>
          <dl class="lote-dados"><dt>Ficheiro</dt><dd>${R.esc(a.nomeOriginal || a.nome || a.descricao || a.ficheiro)}</dd>
          <dt>Anexado em</dt><dd>${a.criadoEm ? R.esc(R.fdh ? R.fdh(a.criadoEm) : String(a.criadoEm).slice(0, 16).replace('T', ' ')) : '–'}</dd>
          <dt>Ano lido do período</dt><dd>${anoLido ? `<b>${anoLido}</b>` : `<span class="mudo">não lido${a.ano ? ' · ano indicado ao anexar: ' + R.esc(a.ano) : ''}</span>`}</dd>
          <dt>Modelo pela folha</dt><dd>${folha.modelo ? R.esc((R.MODELOS_FICHA[folha.modelo] || {}).curto || folha.modelo) : '<span class="mudo">escolhe-se no passo seguinte</span>'}</dd>
          <dt>Já registado</dt><dd>${ja ? `Há uma avaliação de ${anoLido} (${R.esc(R.nomeCurtoModelo(ja.categoria))}${ja.final !== '' && ja.final != null ? ', ' + R.num(+ja.final, 2) : ''}): as notas lidas juntam-se a ela` : 'Não – a avaliação é criada'}</dd></dl>
          <p class="mudo">Cada ficha abre a leitura para confirmar as notas antes de gravar.</p></div></div>`,
        aoAbrir: m => miniatura(a, m.querySelector('.lote-mini')),
        botoes: [{ l: 'Parar', v: 'parar' }, { l: 'Saltar Esta', v: 'saltar' }, { l: 'Ler Esta Ficha', cls: 'prim', v: 'ler' }]
      });
      const linha = { a, f, estado: '' };
      if (!escolha || escolha === 'parar') { linha.estado = 'parada'; res.push(linha); break; }
      if (escolha === 'saltar') { linha.estado = 'saltada'; res.push(linha); continue; }
      try { linha.estado = await R.aplicarLeituraDeFichaAnexada(a) ? 'extraida' : 'cancelada'; }
      catch (e) { linha.estado = 'erro'; linha.erro = e.message || String(e); }
      res.push(linha);
    }
    const conta = k => res.filter(x => x.estado === k).length;
    const feitas = conta('extraida'), porVer = l.length - res.filter(x => x.estado !== 'parada').length;
    const ROT = { extraida: ['verde', 'Extraída'], saltada: ['cinza', 'Saltada'], cancelada: ['lar', 'Não aplicada'], erro: ['verm', 'Erro'], parada: ['cinza', 'Parou aqui'] };
    await R.modal({
      titulo: 'Extracção das Fichas – Resultado', largura: 'largo',
      corpo: `<div class="grelha g4" style="margin-bottom:12px"><div class="kpi"><span class="rot">Extraídas</span><span class="val">${feitas}</span><span class="sub">de ${l.length}</span></div><div class="kpi"><span class="rot">Saltadas</span><span class="val">${conta('saltada')}</span></div><div class="kpi"><span class="rot">Não aplicadas ou com erro</span><span class="val">${conta('cancelada') + conta('erro')}</span></div><div class="kpi"><span class="rot">Por ver</span><span class="val">${porVer}</span></div></div>
        <p style="margin-top:0">${feitas ? `<b>${feitas} ficha(s)</b> passaram às avaliações. Confira-as na página Avaliação e grave.` : 'Nenhuma ficha foi extraída.'}${porVer ? ` Ficaram ${porVer} por ver: volte a carregar em «Extrair Fichas Anexadas» para continuar.` : ''}</p>
        <div class="tabela-env rolavel"><table class="tab"><thead><tr><th>Funcionário</th><th>Ficheiro</th><th>Resultado</th></tr></thead><tbody>${res.map(x => `<tr><td>${R.esc(x.f.nome || '')}</td><td>${R.esc(x.a.nomeOriginal || x.a.ficheiro || '')}</td><td><span class="etiqueta ${ROT[x.estado][0]}">${ROT[x.estado][1]}</span>${x.erro ? ' <small class="mudo">' + R.esc(x.erro) + '</small>' : ''}</td></tr>`).join('')}</tbody></table></div>`,
      botoes: [{ l: 'Fechar', cls: 'prim', v: null }]
    });
    R.encaminhar && R.encaminhar();
    return { feitas, total: l.length };
  };

  /* O assistente aceita PDF: com texto, lê-se o texto; digitalizado, vai a primeira página como imagem */
  (function () {
    const ant = R.anexarAssistente; if (!ant) return;
    R.anexarAssistente = async function (fi) {
      if (!fi) return;
      const pdf = /pdf/.test(fi.type || '') || /\.pdf$/i.test(fi.name || '');
      if (!pdf) return ant.call(this, fi);
      try {
        await R.carregarPdfJs();
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await fi.arrayBuffer()) }).promise;
        let t = ''; for (let i = 1; i <= Math.min(doc.numPages, 20); i++) { const c = await (await doc.getPage(i)).getTextContent(); t += c.items.map(x => x.str).join(' ') + '\n'; }
        if (t.replace(/\s/g, '').length > 150) {
          R.assist.doc = { nome: fi.name, texto: t.slice(0, 6000) };
          const a = R.$('#ass-anexo'); if (a) { a.classList.remove('oculto'); a.innerHTML = `<span class="nm-chip">${R.ic('file-text', 'p')} ${R.esc(fi.name)} <small>${doc.numPages} pág. · ${R.num(t.length)} caracteres</small><button type="button" title="Retirar">×</button></span>`; a.querySelector('button').onclick = () => { R.assist.doc = null; a.classList.add('oculto'); a.innerHTML = ''; }; }
          return R.aviso('PDF anexado ao pedido (texto lido neste aparelho).');
        }
        const pg = await R.paginasDeFicheiro(fi, 1, 1600);
        const bl = await new Promise(ok => pg[0].toBlob(ok, 'image/jpeg', 0.85));
        await R.anexarImagemAssistente(new File([bl], fi.name.replace(/\.pdf$/i, '') + '.jpg', { type: 'image/jpeg' }));
        if (doc.numPages > 1) R.aviso(`PDF digitalizado: vai a primeira página como imagem (tem ${doc.numPages}). Para outra página, digitalize-a ou anexe-a como imagem.`, 'aviso');
      } catch (e) { R.aviso('Não foi possível ler o PDF: ' + (e.message || e), 'erro'); }
    };
  })();
  /* ======================= 2. PORTAL DO FUNCIONÁRIO ======================= */
  // quem entra no Portal (igual a situacaoPortal em portal.go): Activo, Destacado, Transferido e Aposentado
  R.situacaoPortal = function (f) {
    const sit = String(f.situacao || '').trim();
    if (!sit || ['Activo', 'Destacado', 'Transferido', 'Aposentado'].includes(sit)) return { entra: true };
    if (sit === 'Falecido') return { entra: false, razao: 'Falecido: o Portal não mostra a ficha; os familiares são encaminhados para a Repartição.' };
    return { entra: false, razao: `Situação «${sit}»: o Portal diz que a ficha não está activa e encaminha para a Repartição.` };
  };
  R.cartaoPortalFicha = function (f) {
    const s = R.situacaoPortal(f); const falta = [];
    if (!f.bi || String(f.bi).replace(/[^A-Za-z0-9]/g, '').length < 6) falta.push('número do BI');
    if (!f.dataNasc) falta.push('data de nascimento');
    const semEmail = !/@/.test(f.email || '');
    const estado = !s.entra ? `<span class="etiqueta cinza">Não entra</span> ${R.esc(s.razao)}`
      : falta.length ? `<span class="etiqueta lar">Não consegue entrar</span> Falta na ficha: ${R.esc(falta.join(' e '))}.`
      : `<span class="etiqueta verde">Pode entrar</span> com o BI e a data de nascimento${semEmail ? '. <b>Sem e-mail na ficha:</b> na Internet não recebe o código de entrada.' : '; na Internet recebe o código no e-mail da ficha.'}`;
    const pode = !WEB() && R.pode('admin');
    return `<div class="cartao cartao-portal-ficha" id="cartao-portal-ficha"><h3>${R.ic('id-card', 'p')} Portal do Funcionário</h3><p style="margin:0 0 10px">${estado}</p>
      ${pode ? `<button type="button" class="btn" id="b-portal-ficha">${R.ic('eye', 'p')} Ver o Portal como ${R.esc((f.nome || '').split(' ')[0])} o vê</button>` : `<p class="mudo" style="margin:0">${WEB() ? 'A pré-visualização do Portal faz-se no programa do computador (Administrador).' : 'Só o Administrador pré-visualiza o Portal.'}</p>`}</div>`;
  };
  (function () {
    const rs = R.sepFicha && R.sepFicha.resumo; if (!rs) return;
    R.sepFicha.resumo = function (c, f) {
      rs(c, f);
      if (c.querySelector('#cartao-portal-ficha')) return;
      c.insertAdjacentHTML('beforeend', R.cartaoPortalFicha(f)); R.iconizar && R.iconizar(c);
      const b = c.querySelector('#b-portal-ficha'); if (b) b.onclick = () => window.open('/portal.html?previa=' + encodeURIComponent(f.id), '_blank', 'noopener');
    };
  })();
  // o botão do cabeçalho da ficha passa a ser bem visível (cor principal e texto claro)
  R.envolverRota && R.envolverRota('/funcionario/x', el => { const b = el.querySelector('#b-portal-previa'); if (b && !b.classList.contains('destaque-portal')) { b.classList.add('destaque-portal'); b.innerHTML = `${R.ic('id-card', 'p')} Ver o Portal`; } });
})();

/* =====================================================================================
   3. Avisos clicáveis e Centro de Notificações redesenhado (plano 3.2 e 3.3)
   – R.aviso(msg, tipo, {ir:'#/rota', alvo:'#id', titulo:'…', guardar:true}): o aviso leva ao sítio certo
     e fica no Centro de Notificações (com destino);
   – R.irPara(link, alvo): abre a página e desloca-se até ao cartão, que pisca;
   – o Centro passa a agrupar por dia, com cartões coloridos por tipo e botão «Abrir».
   ===================================================================================== */
(function () {
  const R = window.R; if (!R || !R.aviso) return;
  R.IC_NOTIF = Object.assign({}, R.IC_NOTIF || {}, { senha: 'key-round', seguranca: 'shield-check', avaliacao: 'check-check', erro: 'triangle-alert', ok: 'circle-check' });
  const COR = { mensagem: 'azul', sync: 'verde', pedido: 'ouro', senha: 'ouro', versao: 'roxo', alerta: 'verm', erro: 'verm', seguranca: 'verm', avaliacao: 'verde', ok: 'verde', info: 'cinza' };

  const irAnt = R.irPara; // componentes.js: com o mesmo endereço volta a desenhar a página – mantém-se
  R.irPara = function (link, alvo) {
    if (link && link !== '#') irAnt ? irAnt(link) : (location.hash = link);
    if (!alvo) return;
    let n = 0;
    const procurar = () => {
      const e = document.querySelector(alvo);
      if (e) { e.scrollIntoView({ behavior: 'smooth', block: 'center' }); e.classList.remove('piscar-alvo'); void e.offsetWidth; e.classList.add('piscar-alvo'); setTimeout(() => e.classList.remove('piscar-alvo'), 2600); return; }
      if (++n < 40) setTimeout(procurar, 150);
    };
    setTimeout(procurar, 120);
  };

  const avisoAnt = R.aviso;
  R.aviso = function (msg, tipo = '', op) {
    const r = avisoAnt.call(this, msg, tipo);
    if (!op || typeof op !== 'object') return r;
    const caixa = R.$('#avisos'); const el = caixa && Array.from(caixa.querySelectorAll('.aviso')).reverse().find(x => x.dataset.msg === String(msg));
    if (el && (op.ir || op.alvo) && !el.dataset.ir) {
      el.dataset.ir = '1'; el.classList.add('aviso-clicavel'); el.tabIndex = 0; el.setAttribute('role', 'button');
      const t = el.querySelector('.av-t'); if (t) { const s = document.createElement('b'); s.className = 'av-ir'; s.textContent = (op.botao || 'Abrir') + ' →'; t.insertAdjacentElement('afterend', s); }
      const ir = e => { if (e.target.closest('.av-x')) return; R.irPara(op.ir, op.alvo); const x = el.querySelector('.av-x'); x && x.click(); };
      el.addEventListener('click', ir); el.addEventListener('keydown', e => { if (e.key === 'Enter') ir(e); });
    }
    if (op.guardar !== false && R.notificar) R.notificar(op.tipoNotif || (tipo === 'erro' ? 'erro' : tipo === 'ok' ? 'ok' : 'alerta'), op.titulo || String(msg).slice(0, 80), op.titulo ? String(msg) : '', op.ir || '', op.alvo || '');
    return r;
  };

  // a notificação guarda também o «alvo» (cartão da página)
  const notAnt = R.notificar;
  R.notificar = function (tipo, titulo, texto, link, alvo) {
    const r = notAnt.apply(this, arguments);
    if (alvo) try { const l = R.notificacoes(); if (l[0] && l[0].titulo === titulo && !l[0].alvo) { l[0].alvo = alvo; localStorage.setItem(R._chaveNotif(), JSON.stringify(l)); } } catch (e) { }
    return r;
  };

  const gravar = l => { try { localStorage.setItem(R._chaveNotif(), JSON.stringify(l)); } catch (e) { } R.pintarSinoNotif && R.pintarSinoNotif(); };
  const dia = iso => { const d = new Date(iso); if (isNaN(d)) return 'Mais antigas'; const h = new Date(); h.setHours(0, 0, 0, 0); const k = (h - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5; return k <= 0 ? 'Hoje' : k === 1 ? 'Ontem' : k < 7 ? 'Esta semana' : 'Mais antigas'; };
  const rel = iso => { const s = (Date.now() - new Date(iso).getTime()) / 1000; if (!(s >= 0)) return ''; if (s < 60) return 'agora mesmo'; if (s < 3600) return 'há ' + Math.round(s / 60) + ' min'; if (s < 86400) return 'há ' + Math.round(s / 3600) + ' h'; const d = Math.round(s / 86400); return d === 1 ? 'ontem' : 'há ' + d + ' dias'; };
  const FILTROS = [['todas', 'Todas'], ['nova', 'Por ler'], ['mensagem', 'Mensagens'], ['pedido', 'Pedidos'], ['sync', 'Sincronização'], ['alerta', 'Avisos']];
  const doFiltro = (x, f) => f === 'todas' || (f === 'nova' ? !x.lida : f === 'pedido' ? (x.tipo === 'pedido' || x.tipo === 'senha') : f === 'alerta' ? ['alerta', 'erro', 'seguranca', 'info', 'ok'].includes(x.tipo) : x.tipo === f);

  R.janelaAlertas = function () {
    let sep = R.notificacoes().some(x => !x.lida) || !(R.alertas || []).length ? 'notif' : 'alertas', filtro = 'todas';
    return R.modal({ titulo: 'Centro de Notificações', largura: 'largo centro-notif cn2', fecharFora: true, corpo: '<div class="separadores" id="cn-sep"></div><div id="cn-corpo"></div>',
      aoAbrir: (m, fechar) => {
        const pintar = () => {
          const l = R.notificacoes(), nl = l.filter(x => !x.lida).length, a = R.alertas || [], urg = a.filter(x => x.n >= 3).length;
          m.querySelector('#cn-sep').innerHTML = `<a data-s="notif" class="${sep === 'notif' ? 'activo' : ''}">${R.ic('bell', 'p')} Notificações${nl ? ` <i class="contador-l">${nl}</i>` : ''}</a><a data-s="alertas" class="${sep === 'alertas' ? 'activo' : ''}">${R.ic('calendar', 'p')} Alertas e Prazos${urg ? ` <i class="contador-l perigo">${urg}</i>` : ` <span class="mudo">(${a.filter(x => x.n >= 2).length})</span>`}</a>`;
          m.querySelectorAll('#cn-sep [data-s]').forEach(x => x.onclick = () => { sep = x.dataset.s; pintar(); });
          const c = m.querySelector('#cn-corpo');
          if (sep === 'notif') {
            const vis = l.filter(x => doFiltro(x, filtro));
            const grupos = {}; vis.forEach(x => (grupos[dia(x.quando)] = grupos[dia(x.quando)] || []).push(x));
            c.innerHTML = `<div class="cn2-topo"><div class="cn2-filtros" role="toolbar" aria-label="Filtrar">${FILTROS.map(([k, t]) => { const n = l.filter(x => doFiltro(x, k)).length; return `<button type="button" class="cn2-f ${filtro === k ? 'activa' : ''}" data-f="${k}" aria-pressed="${filtro === k}">${t}${k !== 'todas' && n ? ` <span>${n}</span>` : ''}</button>`; }).join('')}</div>
              ${l.length ? `<div class="cn2-accoes"><button type="button" class="btn peq" id="cn-lidas" ${nl ? '' : 'disabled'}>${R.ic('check-check', 'p')} Marcar Tudo como Lido</button><button type="button" class="btn peq" id="cn-limpar">${R.ic('trash-2', 'p')} Limpar</button></div>` : ''}</div>` +
              (vis.length ? ['Hoje', 'Ontem', 'Esta semana', 'Mais antigas'].filter(g => grupos[g]).map(g => `<h4 class="cn2-dia">${g}</h4><div class="cn2-lista">${grupos[g].map(x => `<div class="cn2-item ${x.lida ? '' : 'nova'} c-${COR[x.tipo] || 'cinza'}" data-id="${x.id}">
                <span class="cn2-ic">${R.ic(R.IC_NOTIF[x.tipo] || 'info')}</span>
                <div class="cn2-txt"><b>${R.esc(x.titulo)}</b>${x.texto ? `<p>${R.esc(x.texto)}</p>` : ''}<small title="${R.esc(R.fdh ? R.fdh(x.quando) : x.quando)}">${rel(x.quando)}</small></div>
                <div class="cn2-bts">${x.link ? `<button type="button" class="btn peq prim" data-abrir="${x.id}">Abrir ${R.ic('arrow-right', 'p')}</button>` : ''}${x.lida ? '' : `<button type="button" class="btn-ic" data-lida="${x.id}" title="Marcar como lida" aria-label="Marcar como lida">${R.ic('check', 'p')}</button>`}<button type="button" class="btn-ic" data-tirar="${x.id}" title="Retirar" aria-label="Retirar">${R.ic('x', 'p')}</button></div>
              </div>`).join('')}</div>`).join('')
              : `<div class="cn2-vazio">${R.ic('bell-ring')}<b>${l.length ? 'Nada neste filtro' : 'Sem notificações'}</b><p>Aqui aparecem as mensagens novas, os pedidos (de acesso e de reposição da palavra-passe), as alterações recebidas de outros computadores, os avisos importantes e as versões novas. Cada uma leva ao sítio certo.</p></div>`);
            c.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtro = b.dataset.f; pintar(); });
            const muda = f => { gravar(R.notificacoes().map(f).filter(Boolean)); pintar(); };
            const bl = c.querySelector('#cn-lidas'); if (bl) bl.onclick = () => muda(x => Object.assign(x, { lida: true }));
            const bc = c.querySelector('#cn-limpar'); if (bc) bc.onclick = async () => { if (await R.confirmar('Retirar todas as notificações deste computador?')) muda(() => null); };
            c.querySelectorAll('[data-lida]').forEach(b => b.onclick = e => { e.stopPropagation(); muda(x => x.id === b.dataset.lida ? Object.assign(x, { lida: true }) : x); });
            c.querySelectorAll('[data-tirar]').forEach(b => b.onclick = e => { e.stopPropagation(); muda(x => x.id === b.dataset.tirar ? null : x); });
            c.querySelectorAll('.cn2-item').forEach(it => it.onclick = e => {
              if (e.target.closest('[data-lida],[data-tirar]')) return;
              const x = R.notificacoes().find(y => y.id === it.dataset.id); if (!x) return;
              gravar(R.notificacoes().map(y => y.id === x.id ? Object.assign(y, { lida: true }) : y));
              if (x.link) { fechar(null); R.irPara(x.link, x.alvo); } else pintar();
            });
          } else {
            const niveis = [[3, 'Urgente', 'perigo'], [2, 'A Acompanhar', 'aviso'], [1, 'Informação', 'info']];
            c.innerHTML = a.length ? `<div class="resumo-alertas">${niveis.map(([n, t, cl]) => `<span class="pilula ${cl}">${a.filter(x => (x.n >= 3 ? 3 : x.n) === n).length} ${t.toLowerCase()}</span>`).join('')}</div>` + niveis.map(([n, t, cl]) => {
              const xs = a.filter(x => (x.n >= 3 ? 3 : x.n) === n); if (!xs.length) return '';
              const cats = {}; xs.forEach(x => (cats[x.cat] = cats[x.cat] || []).push(x));
              return `<h4 class="grupo-alertas ${cl}">${t} <span class="mudo">(${xs.length})</span></h4><div class="grelha-cats">` + Object.keys(cats).map(k => `<details class="cat-alertas" ${n >= 2 ? 'open' : ''}><summary>${R.esc(k)} <span class="mudo">(${cats[k].length})</span></summary>${R.htmlAlertas(cats[k], 60)}</details>`).join('') + '</div>';
            }).join('') : R.htmlAlertas([]);
            c.querySelectorAll('a').forEach(x => x.addEventListener('click', () => fechar(null)));
          }
          R.iconizar && R.iconizar(m);
        };
        pintar();
        const vivo = () => { if (document.body.contains(m)) pintar(); else document.removeEventListener('sgrh-notif', vivo); };
        document.addEventListener('sgrh-notif', vivo);
      } });
  };
})();

/* =====================================================================================
   4. «Publicar uma Versão Nova» (plano 3.4): escolhem-se os ficheiros na janela, mas o envio continua
      num cartão no canto (como a actualização), sem prender o programa. Pode esconder-se e voltar.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R || !R.publicarActualizacao) return;
  const mb = v => (v / 1048576).toFixed(1).replace('.', ',');
  const tempo = sg => { sg = Math.max(0, Math.round(sg)); const mi = Math.floor(sg / 60), se = sg % 60; return mi ? `${mi} min ${String(se).padStart(2, '0')} s` : `${se} s`; };

  R.enviarVersaoNoCanto = function (fd, versao) {
    return new Promise(resolve => {
      const velho = document.querySelector('.act-canto.publica'); if (velho) velho.remove();
      const c = document.createElement('div'); c.className = 'act-canto publica'; c.setAttribute('role', 'status'); c.setAttribute('aria-live', 'polite');
      c.innerHTML = `<span class="act-ic">${R.ic('upload', 'p')}</span><b>A publicar a versão ${R.esc(versao)}</b><button type="button" class="act-x" title="Esconder (o envio continua)" aria-label="Esconder">${R.ic('x', 'p')}</button><small id="pub-c-t">A passar o programa…</small><div class="act-barra"><i id="pub-c-b" style="width:0"></i></div><div class="act-accoes oculto" id="pub-c-a"></div>`;
      document.body.appendChild(c); R.iconizar && R.iconizar(c);
      const t = c.querySelector('#pub-c-t'), b = c.querySelector('#pub-c-b'), ac = c.querySelector('#pub-c-a');
      let fim = false, tm = null;
      const guarda = e => { if (!fim) { e.preventDefault(); e.returnValue = ''; } };
      window.addEventListener('beforeunload', guarda);
      c.querySelector('.act-x').onclick = () => { if (fim) return c.remove(); c.style.display = 'none'; R.aviso('O envio continua em segundo plano. Avisamos quando a versão estiver publicada.', 'info'); };
      const acabar = (ok, msg) => {
        fim = true; clearInterval(tm); window.removeEventListener('beforeunload', guarda);
        c.style.display = ''; c.classList.toggle('falhou', !ok); c.classList.toggle('pronta', ok);
        b.style.width = ok ? '100%' : b.style.width; if (!ok) b.style.background = 'var(--verm)';
        t.textContent = msg; ac.classList.remove('oculto');
        ac.innerHTML = ok ? `<button type="button" class="btn peq" data-a="fechar">Fechar</button>` : `<button type="button" class="btn peq prim" data-a="repetir">${R.ic('refresh-cw', 'p')} Tentar de Novo</button><button type="button" class="btn peq" data-a="fechar">Fechar</button>`;
        R.iconizar && R.iconizar(ac);
        ac.querySelector('[data-a="fechar"]').onclick = () => c.remove();
        const rp = ac.querySelector('[data-a="repetir"]'); if (rp) rp.onclick = () => { c.remove(); R.enviarVersaoNoCanto(fd, versao).then(resolve); };
        if (R.notificar) R.notificar(ok ? 'versao' : 'erro', ok ? 'Versão ' + versao + ' publicada' : 'A publicação da versão ' + versao + ' falhou', ok ? 'Os computadores ligados à nuvem vão receber o aviso da versão nova.' : msg, '#/actualizacoes');
        R.aviso(ok ? 'Versão ' + versao + ' publicada.' : 'A publicação falhou: ' + msg, ok ? 'ok' : 'erro');
        if (ok) resolve(true); else if (!rp) resolve(false);
      };
      const x = new XMLHttpRequest(); x.open('POST', '/api/actualizacao/publicar');
      x.upload.onprogress = e => { if (e.lengthComputable) { const p = Math.round(100 * e.loaded / e.total); b.style.width = Math.min(60, p * 0.6) + '%'; t.textContent = `A passar o programa: ${p}%`; } };
      x.upload.onload = () => {
        b.style.width = '62%'; t.textContent = 'A assinar e a preparar o envio para a nuvem…';
        tm = setInterval(async () => {
          let q; try { q = await R.api('/api/actualizacao/publicar/progresso'); } catch (e) { return; }
          if (q.erro || !q.partes) return;
          const f = q.total ? q.enviados / q.total : 0, vel = q.segundos > 0 ? q.enviados / q.segundos : 0, falta = vel > 0 ? (q.total - q.enviados) / vel : 0;
          b.style.width = (62 + 37 * f).toFixed(1) + '%';
          t.textContent = `Parte ${q.feitas} de ${q.partes} · ${mb(q.enviados)} de ${mb(q.total)} MB (${Math.round(100 * f)}%)` + (vel > 0 && q.enviados < q.total ? ` · faltam cerca de ${tempo(falta)}` : '');
        }, 900);
      };
      x.onload = () => { if (x.status >= 200 && x.status < 300) acabar(true, 'Publicada. Os outros computadores recebem o aviso na próxima sincronização.'); else { let er = 'Erro ' + x.status; try { er = JSON.parse(x.responseText).erro || er; } catch (e) { } acabar(false, er); } };
      x.onerror = () => acabar(false, 'A ligação ao programa caiu a meio do envio. Confirme que o SGRH-Marávia continua aberto e tente de novo.');
      x.send(fd);
    });
  };

  // a janela só recolhe os ficheiros e os dados; o botão «Publicar» fecha-a e o envio passa para o canto
  const XHRAnt = window.XMLHttpRequest;
  const pubAnt = R.publicarActualizacao;
  R.publicarActualizacao = async function () {
    if (window.SGRH_WEB) return pubAnt.apply(this, arguments);
    let capturado = null;
    // intercepta o envio feito pela janela antiga: em vez de enviar ali, guarda o pedido e fecha a janela
    window.XMLHttpRequest = function () {
      const real = new XHRAnt(); let url = '';
      const p = new Proxy(real, {
        get(o, k) {
          if (k === 'open') return (m, u) => { url = u; return o.open(m, u); };
          if (k === 'send') return fd => {
            if (url === '/api/actualizacao/publicar' && fd instanceof FormData) {
              capturado = fd;
              setTimeout(() => { const f = R.$('#modais').lastElementChild; const x = f && f.querySelector('[data-x]'); x ? x.click() : (f && f.remove()); }, 0);
              return;
            }
            return o.send(fd);
          };
          const v = o[k]; return typeof v === 'function' ? v.bind(o) : v;
        },
        set(o, k, v) { o[k] = v; return true; }
      });
      return p;
    };
    let r;
    try { r = await pubAnt.apply(this, arguments); } catch (e) { r = false; } finally { window.XMLHttpRequest = XHRAnt; }
    if (!capturado) return r;
    return R.enviarVersaoNoCanto(capturado, capturado.get('versao') || '');
  };
})();

/* =====================================================================================
   5. Entrada e bloqueio (plano 4.2): um só botão Google, curto – «Entrar com o Google» –, com o «G»
      oficial e o desenho do SGRH, no programa, na Web e no ecrã de bloqueio. Na Web o botão do Google
      (moldura) fica por cima, transparente: o clique é do Google, o desenho é nosso.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R) return;
  const G = '<svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  R.G_LOGO = G;
  const enfeitar = (b, texto) => { if (!b || b.dataset.g2200) return; b.dataset.g2200 = '1'; b.classList.add('btn-google'); b.innerHTML = `${G}<span>${texto}</span>`; };

  // Web: o desenho é nosso; o botão do Google fica por cima, quase transparente
  if (R.botaoGoogle) R.botaoGoogle = async function (alvo, aoToken) {
    const est = await R.api('/api/google/estado').catch(() => null);
    if (!est || !est.disponivel) return false;
    await R.carregarGoogle();
    google.accounts.id.initialize({ client_id: est.cliente, callback: r => aoToken(r.credential), ux_mode: 'popup', auto_select: false, use_fedcm_for_prompt: true });
    alvo.classList.add('g-sobre');
    alvo.innerHTML = `<span class="btn-google" aria-hidden="true">${G}<span>Entrar com o Google</span></span><div class="g-real"></div>`;
    google.accounts.id.renderButton(alvo.querySelector('.g-real'), { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', logo_alignment: 'left', locale: 'pt-PT', width: Math.max(200, Math.min(400, alvo.clientWidth || 260)) });
    return true;
  };

  // programa: «Entrar com o Google» no ecrã de entrada e «Desbloquear com o Google» no bloqueio
  const ver = () => {
    enfeitar(document.getElementById('e-google'), 'Entrar com o Google');
    enfeitar(document.getElementById('bq-google'), 'Desbloquear com o Google');
  };
  new MutationObserver(ver).observe(document.documentElement, { childList: true, subtree: true });
  ver();
})();

/* =====================================================================================
   6. Fotografias da instituição no fundo da entrada e do bloqueio (plano 4.3). Só no programa:
      o Administrador carrega de 2 a 5 em Configuração; cada bloqueio mostra uma, desfocada.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R) return;
  const WEB = () => !!(window.SGRH_WEB || (window.SGRH_WEB_INTERNO && window.SGRH_WEB_INTERNO.modo && window.SGRH_WEB_INTERNO.modo() === 'web'));
  let cache = null, quando = 0;
  R.fotosFundo = async function (forcar) {
    if (WEB()) return { fotos: [] };
    if (!forcar && cache && Date.now() - quando < 60000) return cache;
    try { const r = await fetch('/api/fundos', { credentials: 'same-origin' }); cache = r.ok ? await r.json() : { fotos: [] }; } catch (e) { cache = { fotos: [] }; }
    quando = Date.now(); return cache;
  };
  // escolhe uma fotografia diferente da última vez (roda pelas que há)
  const escolher = l => { let u = 0; try { u = +sessionStorage.getItem('sgrh-fundo-ult') || 0; } catch (e) { } const outras = l.length > 1 ? l.filter(n => n !== u) : l; const n = outras[Math.floor(Math.random() * outras.length)]; try { sessionStorage.setItem('sgrh-fundo-ult', n); } catch (e) { } return n; };
  const aplicar = async el => {
    if (!el || el.dataset.fundo) return; el.dataset.fundo = '1';
    const o = await R.fotosFundo(); if (!o.fotos || !o.fotos.length) return;
    const n = escolher(o.fotos), url = `/api/fundos/${n}?v=${encodeURIComponent(o.versao || '')}`;
    const img = new Image(); img.onload = () => { el.style.setProperty('--foto-fundo', `url("${url}")`); el.classList.add('com-foto'); }; img.src = url;
  };
  const ver = () => { aplicar(document.getElementById('ecra-bloqueio')); aplicar(document.querySelector('.ecra-entrada:not(.oculto) .entrada-arte')); };
  new MutationObserver(ver).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  // reduzir no navegador (lado maior 1920, JPEG 82%) antes de enviar
  const reduzir = async fi => {
    const bmp = await createImageBitmap(fi); const esc = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * esc); cv.height = Math.round(bmp.height * esc);
    const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.82));
  };
  R.envolverRota && R.envolverRota('/configuracao', el => {
    if (WEB() || !R.eu || R.eu.perfil !== 'Administrador' || el.querySelector('#cf-fundos')) return;
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'cf-fundos';
    const pintar = async () => {
      const o = await R.fotosFundo(true), l = o.fotos || [];
      c.innerHTML = `<h3>${R.ic('image', 'p')} Fotografias da Entrada e do Bloqueio</h3>
        <p class="mudo" style="margin-top:0">De 2 a ${o.max || 5} fotografias da instituição (edifício, escolas, distrito). Ficam <b>só neste computador</b> e não vão para a nuvem. Cada vez que o ecrã bloqueia aparece uma, desfocada; a entrada mostra-as ao lado do formulário. Não use fotografias de pessoas.</p>
        <div class="fundos-grelha">${l.map(n => `<figure class="fundo-mini"><img src="/api/fundos/${n}?v=${encodeURIComponent(o.versao || '')}" alt="Fotografia ${n}"><button type="button" class="btn-ic" data-tirar="${n}" title="Retirar" aria-label="Retirar a fotografia ${n}">${R.ic('trash-2', 'p')}</button></figure>`).join('')}
        ${l.length < (o.max || 5) ? `<label class="fundo-mini fundo-novo">${R.ic('upload')}<span>Juntar fotografia</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label>` : ''}</div>
        ${l.length === 1 ? `<p class="mudo" style="margin:8px 0 0">${R.ic('info', 'p')} Junte pelo menos mais uma para irem variando.</p>` : ''}
        ${l.length ? `<div style="margin-top:10px"><button type="button" class="btn peq" id="cf-fundos-ver">${R.ic('lock-keyhole', 'p')} Ver como Fica (bloquear agora)</button></div>` : ''}`;
      R.iconizar && R.iconizar(c);
      const inp = c.querySelector('input[type=file]');
      if (inp) inp.onchange = async () => {
        for (const fi of Array.from(inp.files).slice(0, (o.max || 5) - l.length)) {
          try {
            const b = await reduzir(fi); const fd = new FormData(); fd.append('foto', b, 'fundo.jpg');
            const r = await fetch('/api/fundos', { method: 'POST', body: fd, credentials: 'same-origin' });
            const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro ' + r.status);
          } catch (e) { R.aviso(fi.name + ': ' + (e.message || e), 'erro'); }
        }
        pintar();
      };
      c.querySelectorAll('[data-tirar]').forEach(b => b.onclick = async () => {
        if (!(await R.confirmar('Retirar esta fotografia deste computador?'))) return;
        try { await R.api('/api/fundos/' + b.dataset.tirar, { method: 'DELETE' }); } catch (e) { return R.erro(e); }
        pintar();
      });
      const bv = c.querySelector('#cf-fundos-ver'); if (bv) bv.onclick = () => R.bloquear && R.bloquear('Bloqueada para ver o fundo');
    };
    el.appendChild(c); pintar();
  });
})();

/* =====================================================================================
   7. Pré-visualizar antes de guardar em todo o lado (plano 5.2): o PDF directo também passa pela folha
      A4 (antes só o Word e a impressão passavam). Dentro da pré-visualização guarda-se logo.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R || !R.preVisualizar || !R.guardarPDF) return;
  let dentro = 0;
  const pvAnt = R.preVisualizar;
  R.preVisualizar = async function () { dentro++; try { return await pvAnt.apply(this, arguments); } finally { dentro--; } };
  const pdfAnt = R.guardarPDF;
  R._guardarPDFDirecto = pdfAnt;
  R.guardarPDF = function (html, titulo = 'SGRH-Marávia', paisagem = false, op = {}) {
    if (dentro > 0 || (op && op.semPrevia) || !R.docsCfg().previa) return pdfAnt.call(this, html, titulo, paisagem, op);
    return R.preVisualizar(html, titulo, Object.assign({}, op, { paisagem, formatos: ['pdf', 'imprimir'] }));
  };
})();

/* =====================================================================================
   8. «Documentos Emitidos» como página própria do menu (plano 5.6), por baixo de «Documentos e Modelos».
      Reaproveita o Livro de Registo: a janela é desenhada dentro da página.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R || !R.MENU || !R.rota) return;
  const g = R.MENU.find(x => x[1].some(i => i[0] === '#/documentos'));
  if (g && !g[1].some(i => i[0] === '#/documentos-emitidos')) g[1].splice(g[1].findIndex(i => i[0] === '#/documentos') + 1, 0, ['#/documentos-emitidos', 'file-check-2', 'Documentos Emitidos']);
  R.rota('/documentos-emitidos', function (el) {
    const n = (R.dados.documentos || []).length;
    el.innerHTML = R.cabPagina('Documentos Emitidos', `Livro de registo de todos os documentos emitidos pelo programa (${n}): número, data e hora, quem emitiu e quem alterou. Ver, corrigir e reemitir, ver as versões e eliminar.`, `<a class="btn" href="#/documentos">${R.ic('file-text', 'p')} Emitir um Documento</a>`) + '<div class="cartao" id="de-livro"></div>';
    const alvo = el.querySelector('#de-livro');
    if (!R.livroDocumentos) { alvo.innerHTML = '<div class="vazio">Livro indisponível.</div>'; return; }
    const modalAnt = R.modal;
    R.modal = function (o) { R.modal = modalAnt; alvo.innerHTML = o.corpo || ''; if (o.aoAbrir) o.aoAbrir(alvo, () => { }); R.iconizar && R.iconizar(alvo); return Promise.resolve(null); };
    try { R.livroDocumentos(); } finally { R.modal = modalAnt; }
    if (!n) alvo.insertAdjacentHTML('afterbegin', `<div class="caixa-info">${R.ic('info', 'p')} Ainda não há documentos emitidos. Emita o primeiro em <a href="#/documentos">Documentos e Modelos</a>.</div>`);
  });
})();

/* =====================================================================================
   9. Remunerações (plano 6.1): emitir para UMA pessoa sem passos a mais. Na ficha › Remunerações há
      botões directos (Recibo, Declaração de Rendimento, Extracto…) que abrem «Emitir» já com a pessoa,
      o mês mais recente e o modelo escolhidos; daí é só «Pré-visualizar» (Word ou PDF) e guardar.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R || !R.sepFicha) return;
  const ATALHOS = [['recibo', 'banknote', 'Recibo do Mês'], ['rendimento', 'file-badge', 'Declaração de Rendimento'], ['extracto', 'file-spreadsheet', 'Extracto da Folha'], ['cred', 'landmark', 'Declaração para Crédito']];
  const remAnt = R.sepFicha.remuneracao;
  if (remAnt) R.sepFicha.remuneracao = function (c, f) {
    const r = remAnt.apply(this, arguments);
    const pinta = () => {
      if (!R.pode('remuneracoes') || c.querySelector('#rem-emitir')) return;
      const tem = (R.dados.remuneracoes || []).some(x => x.funcionarioId === f.id || (x.linhas || []).some(l => l.funcionarioId === f.id));
      const d = document.createElement('div'); d.className = 'cartao rem-emitir'; d.id = 'rem-emitir';
      d.innerHTML = `<h3>${R.ic('file-down', 'p')} Emitir para ${R.esc(String(f.nome || '').split(' ')[0] || 'esta pessoa')}</h3>
        <p class="mudo" style="margin-top:0">Abre «Emitir Documentos» já com esta pessoa, o mês mais recente e o modelo. Depois é só pré-visualizar e guardar em Word ou PDF.</p>
        <div class="rem-emitir-bts">${ATALHOS.map(([k, ic, l]) => `<a class="btn" href="#/emitir?f=${encodeURIComponent(f.id)}&t=${k}">${R.ic(ic, 'p')} ${l}</a>`).join('')}<a class="btn peq" href="#/emitir?f=${encodeURIComponent(f.id)}">Outros modelos…</a></div>
        ${tem ? '' : `<p class="mudo" style="margin:8px 0 0">${R.ic('info', 'p')} Ainda não há folha de salários guardada com esta pessoa: os modelos de um mês precisam dela.</p>`}`;
      c.insertBefore(d, c.firstChild); R.iconizar && R.iconizar(d);
    };
    Promise.resolve(r).then(pinta);
    return r;
  };
  // «Emitir» com ?f=ID&t=modelo: escolhe a pessoa, o modelo e o mês mais recente
  R.envolverRota && R.envolverRota('/emitir', el => {
    const q = new URLSearchParams((location.hash.split('?')[1]) || '');
    const fid = q.get('f'), t = q.get('t'); if (!fid) return;
    const f = R.porId('funcionarios', fid); if (!f) return;
    const sit = el.querySelector('#ed-sit'); if (sit) { const o = Array.from(sit.options).find(x => /todos/i.test(x.value) || /todos/i.test(x.textContent)); if (o && !R.activo(f)) { sit.value = o.value; sit.dispatchEvent(new Event('change')); } }
    const inp = el.querySelector('#ed-q'); if (!inp) return;
    inp.value = f.nome; inp.dispatchEvent(new Event('input'));
    const b = el.querySelector(`#ed-res [data-add="${CSS.escape(fid)}"]`); if (b) b.click();
    const tipo = el.querySelector('#ed-tipo'); if (t && tipo && Array.from(tipo.options).some(o => o.value === t)) { tipo.value = t; tipo.dispatchEvent(new Event('change')); }
    const mes = el.querySelector('#ed-mes'); if (mes && mes.options.length) mes.value = mes.options[mes.options.length - 1].value;
    const ver = el.querySelector('#ed-ver'); if (ver) { ver.classList.add('destaque-portal'); setTimeout(() => ver.focus(), 200); }
  });
})();

/* =====================================================================================
   10. Remunerações na Web (plano 6.2): quando a pessoa tem o acesso mas a página fica vazia, diz porquê.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R || !R.envolverRota) return;
  const WEB = () => !!(window.SGRH_WEB_INTERNO && window.SGRH_WEB_INTERNO.modo && window.SGRH_WEB_INTERNO.modo() === 'web');
  const explicar = el => {
    if (!WEB() || !R.pode('remuneracoes') || (R.dados.remuneracoes || []).length || el.querySelector('#rem-web-nota')) return;
    const ch = (window.SGRH_WEB_INTERNO.chavesReservadas && window.SGRH_WEB_INTERNO.chavesReservadas()) || [];
    const d = document.createElement('div'); d.className = 'caixa-info aviso'; d.id = 'rem-web-nota';
    d.innerHTML = ch.includes('remuneracoes')
      ? `${R.ic('info', 'p')} <span><b>Ainda não chegou nenhuma folha de salários a esta sessão.</b> As folhas são carregadas no programa do computador da Repartição. Depois de o programa sincronizar, carregue em «Sincronizar Agora» (no topo) e volte a abrir esta página.</span>`
      : `${R.ic('lock-keyhole', 'p')} <span><b>Esta sessão Web ainda não tem a chave das Remunerações.</b> Acontece quando o acesso foi dado (ou a conta foi alterada) há pouco. Abra o programa no computador da Repartição e deixe-o sincronizar uma vez; depois saia da Web e volte a entrar.</span>`;
    const cab = el.querySelector('.cab-pagina'); cab ? cab.after(d) : el.prepend(d); R.iconizar && R.iconizar(d);
  };
  ['/remuneracoes', '/emitir', '/financeiro', '/salarios'].forEach(r => R.envolverRota(r, explicar));
})();

/* =====================================================================================
   11. Impacto orçamental diferenciado no tempo (plano 6.3). Antes: diferença × 12 + 13.º, como se todos
       os actos começassem em Janeiro. Agora escolhe-se a data de efeito e o horizonte; cada ano conta só os
       meses em que a diferença é paga (e o 13.º proporcional no primeiro ano), com o acumulado.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R) return;
  R.actosComImpacto = function (fs) {
    const linhas = [];
    for (const f of fs) {
      const e = R.elegibilidade(f);
      if (e.progressao && e.progressao.possivel) { const de = R.salario(f.nivelTSU, f.escalaoTSU), para = R.salario(f.nivelTSU, R.ESCALOES[R.ESCALOES.indexOf(f.escalaoTSU) + 1]); if (de && para) linhas.push({ nome: f.nome, acto: 'Progressão', dif: para - de }); }
      if (e.promocao && e.promocao.possivel) { const de = R.salario(f.nivelTSU, f.escalaoTSU || R.ESC_ULTIMO), para = R.salario(+f.nivelTSU + 1, R.ESC_PRIMEIRO); if (de && para) linhas.push({ nome: f.nome, acto: 'Promoção', dif: para - de }); }
    }
    if (R.mudancasCarreira) R.mudancasCarreira(fs).filter(x => x.situacao === 'elegível' && x.sd).forEach(x => linhas.push({ nome: x.nome, acto: x.acto, dif: x.dif }));
    return linhas.filter(x => x.dif > 0);
  };
  // custo de uma diferença mensal «dif» no ano «ano», com efeito em «ef» (AAAA-MM)
  R.custoNoAno = function (dif, ano, ef) {
    const [a0, m0] = String(ef).split('-').map(Number);
    if (ano < a0) return { meses: 0, valor: 0 };
    if (ano === a0) { const meses = 13 - m0; return { meses, valor: dif * meses + dif * meses / 12 }; }
    return { meses: 12, valor: dif * 13 };
  };
  const cartao = (alvo, linhas) => {
    const st = R.estado.impTempo = R.estado.impTempo || {};
    const hoje = R.hoje(), anoSeg = +hoje.slice(0, 4) + 1;
    st.ef = st.ef || anoSeg + '-01'; st.hor = st.hor || 3;
    const c = document.createElement('div'); c.className = 'cartao'; c.id = 'imp-tempo';
    const pintar = () => {
      const a0 = +st.ef.slice(0, 4), anos = Array.from({ length: +st.hor }, (_, k) => a0 + k);
      const mensal = linhas.reduce((s, x) => s + x.dif, 0);
      let acum = 0;
      const lin = anos.map(a => { const r = linhas.reduce((s, x) => s + R.custoNoAno(x.dif, a, st.ef).valor, 0); acum += r; return { a, meses: R.custoNoAno(1, a, st.ef).meses, r, acum }; });
      c.innerHTML = `<h3>${R.ic('calendar', 'p')} Impacto no Tempo</h3>
        <p class="mudo" style="margin-top:0">Os ${linhas.length} actos possíveis com diferença de vencimento, a partir da data de efeito. No primeiro ano contam só os meses que faltam (e o 13.º proporcional); nos seguintes, 12 meses e o 13.º. Valores a preços actuais da Tabela Salarial Única.</p>
        <div class="form" style="max-width:560px"><div class="campo w3"><label for="it-ef">Data de efeito (mês)</label><input type="month" id="it-ef" value="${R.esc(st.ef)}"></div>
        <div class="campo w3"><label for="it-hor">Horizonte</label><select id="it-hor">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${+st.hor === n ? 'selected' : ''}>${n} ano${n > 1 ? 's' : ''}</option>`).join('')}</select></div></div>
        <div class="grelha g3" style="margin:10px 0"><div class="kpi"><span class="rot">Encargo mensal acrescido</span><span class="val">${R.mt(mensal)}</span><span class="sub">${linhas.length} actos</span></div>
        <div class="kpi"><span class="rot">No ano de ${a0}</span><span class="val">${R.mt(lin[0] ? lin[0].r : 0)}</span><span class="sub">${lin[0] ? lin[0].meses : 0} meses</span></div>
        <div class="kpi"><span class="rot">Acumulado em ${anos.length} ano${anos.length > 1 ? 's' : ''}</span><span class="val">${R.mt(acum)}</span></div></div>
        <table class="tab"><thead><tr><th>Ano</th><th class="num">Meses pagos</th><th class="num">Encargo no ano</th><th class="num">Acumulado</th></tr></thead><tbody>${lin.map(x => `<tr><td>${x.a}</td><td class="num">${x.meses}${x.a === a0 ? ' + 13.º proporcional' : ' + 13.º'}</td><td class="num">${R.mt(x.r)}</td><td class="num">${R.mt(x.acum)}</td></tr>`).join('')}</tbody></table>`;
      c.querySelector('#it-ef').onchange = e => { if (/^\d{4}-\d{2}$/.test(e.target.value)) { st.ef = e.target.value; pintar(); } };
      c.querySelector('#it-hor').onchange = e => { st.hor = +e.target.value; pintar(); };
      R.iconizar && R.iconizar(c);
    };
    pintar(); return c;
  };
  const ver = () => {
    const t = document.getElementById('t-imp'); if (!t || document.getElementById('imp-tempo') || location.hash.indexOf('#/carreira') !== 0) return;
    const fs = (R.dados.funcionarios || []).filter(R.activo);
    const card = t.closest('.cartao'); if (!card) return;
    card.after(cartao(card, R.actosComImpacto(fs)));
  };
  new MutationObserver(ver).observe(document.documentElement, { childList: true, subtree: true });
})();

/* =====================================================================================
   12. Cópias de Segurança na Web (plano 7.3): as cópias são do computador da Repartição. Na Web a
       página explica isso em vez de mostrar uma lista vazia e botões que não funcionam aqui.
   ===================================================================================== */
(function () {
  const R = window.R; if (!R || !R.envolverRota) return;
  const WEB = () => !!(window.SGRH_WEB || (window.SGRH_WEB_INTERNO && window.SGRH_WEB_INTERNO.modo && window.SGRH_WEB_INTERNO.modo() === 'web'));
  R.envolverRota('/copias', el => {
    if (!WEB()) return;
    el.innerHTML = R.cabPagina('Cópias de Segurança', 'As cópias de segurança são feitas e guardadas no computador da Repartição de Recursos Humanos.') +
      `<div class="grelha g2">
        <div class="cartao"><h3>${R.ic('monitor', 'p')} Onde estão as cópias?</h3>
          <p style="margin-top:0">O programa do computador da Repartição faz <b>todos os dias</b> uma cópia cifrada (AES-256) e confere-a logo a seguir. Ficam no próprio computador: as dos últimos 14 dias, uma por semana nas 8 semanas seguintes e uma por mês até um ano.</p>
          <p>Fazer, validar e restaurar cópias faz-se <b>só no programa</b>: abra o SGRH-Marávia nesse computador e vá a <b>Administração › Cópias de Segurança</b>.</p></div>
        <div class="cartao"><h3>${R.ic('globe', 'p')} E esta versão Web?</h3>
          <p style="margin-top:0">A Web não guarda cópias próprias. O que faz aqui fica cifrado neste aparelho e segue para a nuvem da Repartição na sincronização; daí chega ao computador, que o inclui na cópia do dia seguinte.</p>
          <p class="mudo" style="margin-bottom:0">${R.ic('info', 'p')} Para confirmar que o que fez aqui já chegou à nuvem, veja o indicador da sincronização no topo («tudo enviado»).</p></div></div>`;
    R.iconizar && R.iconizar(el);
  });
})();

/* ======================= 13. VISITA GUIADA SOBRE O ECRÃ (plano 8.2) =======================
   Cada passo ilumina o elemento verdadeiro (menu, pesquisa, sino, sincronização, cadeado, assistente, nome)
   e escurece o resto; o balão fica ao lado e nunca sai do ecrã. O que não estiver visível (telemóvel, menu
   fechado) aparece ao centro. Teclado: → seguinte, ← anterior, Esc sair. Uma vez por pessoa (visita.js). */
(function () {
  if (!window.R) return;
  R.PASSOS_VISITA2 = [
    [null, 'sparkles', 'Bem-vindo ao SGRH-Marávia', 'O sistema de gestão de recursos humanos do SDEJT de Marávia. Em menos de um minuto mostramos onde está cada coisa. Pode sair a qualquer momento com Esc.'],
    ['#menu', 'layout-dashboard', 'O menu', 'As páginas estão agrupadas por assunto. Clique no título de um grupo para o abrir ou fechar. Os sítios que mudaram desde a sua última entrada têm a marca «Novo».'],
    ['#pesquisa-global', 'search', 'Pesquisa', 'Escreva o nome, o crachá ou o NUIT de um funcionário, ou o nome de uma página. Ctrl+K abre «Ir para».'],
    ['#btn-alertas', 'bell-ring', 'Centro de Notificações', 'Os avisos ficam aqui, agrupados por dia. Clique num aviso para ir directamente ao sítio de que fala.'],
    ['#sync-ind', 'refresh-ccw-dot', 'Sincronização', 'Mostra se tudo já seguiu para a nuvem da Repartição. Com Internet, o programa sincroniza sozinho.'],
    ['#btn-bloquear', 'lock', 'Bloquear o ecrã', 'Se se afastar do computador, bloqueie aqui (Ctrl+L). Para voltar, use a palavra-passe, o PIN, o Windows Hello ou a conta Google.'],
    ['#assist-fab', 'bot', 'O assistente', 'Pergunte como fazer algo no programa ou sobre as regras de RH. Não escreva dados pessoais.'],
    ['#utilizador', 'user', 'O seu menu', 'Preferências, palavra-passe, o Guião do Utilizador, esta visita e «O Que Há de Novo» estão aqui.'],
    [null, 'circle-check', 'Pronto!', 'Carregue em F1 em qualquer página para ver a ajuda dessa página. Bom trabalho!']
  ];
  const visivel = sel => {
    const el = sel && document.querySelector(sel); if (!el) return null;
    const r = el.getBoundingClientRect(); const st = getComputedStyle(el);
    if (r.width < 4 || r.height < 4 || st.visibility === 'hidden' || st.display === 'none' || r.right < 0 || r.left > innerWidth) return null;
    return { el, r };
  };
  R.visitaGuiada = function () {
    return new Promise(resolve => {
      const P = R.PASSOS_VISITA2; let i = 0;
      const veu = document.createElement('div'); veu.className = 'vg2 vg-camada'; veu.setAttribute('role', 'dialog'); veu.setAttribute('aria-modal', 'true'); veu.setAttribute('aria-label', 'Visita guiada');
      veu.innerHTML = '<div class="vg2-foco"></div><div class="vg2-balao" tabindex="-1"></div>';
      document.body.appendChild(veu);
      const foco = veu.querySelector('.vg2-foco'), bal = veu.querySelector('.vg2-balao');
      const fim = ok => { document.removeEventListener('keydown', tecla, true); removeEventListener('resize', pintar); veu.classList.add('sai'); setTimeout(() => veu.remove(), 180); resolve(ok); };
      function pintar() {
        const [sel, ic, t, x] = P[i]; const alvo = visivel(sel); const ult = i === P.length - 1;
        bal.innerHTML = `<div class="vg2-cab"><span class="vg2-ic">${R.ic(ic)}</span><b>${R.esc(t)}</b><span class="vg2-n">${i + 1} de ${P.length}</span></div><p>${R.esc(x)}</p>
          <div class="vg2-bot vg-botoes"><button type="button" class="btn" data-a="saltar">${ult ? 'Fechar' : 'Saltar a visita'}</button><span style="flex:1"></span>${i ? '<button type="button" class="btn" data-a="ant">Anterior</button>' : ''}<button type="button" class="btn prim" data-a="seg">${ult ? 'Começar a usar' : 'Seguinte'}</button></div>`;
        bal.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'saltar') return fim(ult); if (a === 'ant') i = Math.max(0, i - 1); else { if (ult) return fim(true); i++; } pintar(); });
        veu.classList.toggle('sem-alvo', !alvo);
        if (alvo) {
          const m = 6, r = alvo.r;
          Object.assign(foco.style, { left: (r.left - m) + 'px', top: (r.top - m) + 'px', width: (r.width + 2 * m) + 'px', height: (Math.min(r.height, innerHeight - r.top) + 2 * m) + 'px' });
          const bw = Math.min(360, innerWidth - 24); bal.style.width = bw + 'px';
          const bh = bal.offsetHeight || 180;
          let left, top;
          if (r.width < innerWidth * 0.4 && r.right + 16 + bw < innerWidth && r.height > innerHeight * 0.5) { left = r.right + 16; top = Math.max(12, Math.min(r.top + 40, innerHeight - bh - 12)); }
          else { left = Math.max(12, Math.min(r.left + r.width / 2 - bw / 2, innerWidth - bw - 12)); top = r.bottom + 14 + bh < innerHeight ? r.bottom + 14 : Math.max(12, r.top - bh - 14); }
          Object.assign(bal.style, { left: left + 'px', top: top + 'px' });
        } else { bal.style.width = Math.min(400, innerWidth - 24) + 'px'; Object.assign(bal.style, { left: '', top: '' }); }
        R.iconizar && R.iconizar(bal);
        setTimeout(() => { const b = bal.querySelector('[data-a="seg"]'); b && b.focus({ preventScroll: true }); }, 30);
      }
      function tecla(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fim(false); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); if (i < P.length - 1) { i++; pintar(); } }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); if (i) { i--; pintar(); } }
      }
      document.addEventListener('keydown', tecla, true); addEventListener('resize', pintar);
      pintar();
    });
  };
})();

/* ======================= 14. MARCA «NOVO» NO MENU (plano 8.3) =======================
   As páginas que mudaram em versões POSTERIORES à última que a pessoa usou levam a marca «Novo» no menu,
   até a pessoa as abrir. A versão anterior fica guardada na conta (vale em qualquer computador). */
(function () {
  if (!window.R) return;
  R.NOVO_POR_VERSAO = {
    '2.20.0': ['#/documentos-emitidos', '#/avaliacao', '#/remuneracoes', '#/utilizadores', '#/copias', '#/configuracao', '#/reciclagem', '#/sincronizacao', '#/guia'],
    '2.19.0': ['#/avaliacao', '#/mensagens'],
    '2.18.0': ['#/avaliacao', '#/reciclagem']
  };
  const cmp = (a, b) => { const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number); for (let k = 0; k < 3; k++) { if ((x[k] || 0) !== (y[k] || 0)) return (x[k] || 0) - (y[k] || 0); } return 0; };
  const chave = () => 'sgrh-novo-' + ((R.eu && R.eu.utilizador) || '');
  let estado = null; // { desde, vistos: [] }
  const ler = () => { try { const x = JSON.parse(sessionStorage.getItem(chave()) || 'null'); if (x) estado = x; } catch (e) { } return estado; };
  const gravar = () => { try { sessionStorage.setItem(chave(), JSON.stringify(estado)); } catch (e) { } };
  R.paginasNovas = function () {
    const e = ler(); if (!e || !e.desde) return [];
    const s = new Set();
    Object.entries(R.NOVO_POR_VERSAO).forEach(([v, l]) => { if (cmp(v, e.desde) > 0 && cmp(v, R.versao) <= 0) l.forEach(h => s.add(h)); });
    (e.vistos || []).forEach(h => s.delete(h));
    return [...s];
  };
  R.marcarNovos = function () {
    const novas = R.paginasNovas();
    R.$$('#menu a').forEach(a => {
      const h = a.getAttribute('href'); const tem = novas.includes(h); let m = a.querySelector('.marca-novo');
      if (tem && !m) { m = document.createElement('span'); m.className = 'marca-novo'; m.textContent = 'Novo'; m.title = 'Mudou desde a sua última entrada'; a.appendChild(m); }
      else if (!tem && m) m.remove();
    });
    // o título do grupo fechado também mostra que há novidades lá dentro
    R.$$('#menu .grupo').forEach(g => { const it = g.nextElementSibling; g.classList.toggle('tem-novo', !!(it && it.querySelector('.marca-novo'))); });
  };
  // na entrada: lembrar a versão anterior da pessoa (antes de a gravar como vista)
  const pos = R.posEntrada;
  R.posEntrada = async function () {
    try {
      if (R.eu && !ler()) {
        const p = R.eu.prefs || {};
        const desde = p.versaoVista || '';
        estado = { desde: desde && cmp(desde, R.versao) < 0 ? desde : '', vistos: [] }; gravar();
        if (desde !== R.versao && R.guardarPrefs) R.guardarPrefs({ versaoVista: R.versao });
      }
    } catch (e) { }
    R.marcarNovos();
    return pos ? pos.apply(this, arguments) : undefined;
  };
  const dm = R.desenharMenu;
  R.desenharMenu = function () { const r = dm.apply(this, arguments); try { R.marcarNovos(); } catch (e) { } return r; };
  addEventListener('hashchange', () => {
    if (!ler()) return;
    const base = (location.hash || '').split('?')[0];
    const h = R.paginasNovas().find(x => base === x || base.startsWith(x + '/'));
    if (h) { const e = ler(); e.vistos = (e.vistos || []).concat(h); gravar(); R.marcarNovos(); }
  });
})();

/* ======================= 15. GUIÃO DO UTILIZADOR ACTUALIZADO (plano 8.1) =======================
   Capítulos novos para o sistema da 2.20.0, com imagens tiradas do próprio programa (dados fictícios).
   Entram antes de «Sincronização e segurança» e seguem para o Word e o PDF do Guião. */
(function () {
  if (!window.R || !Array.isArray(R.GUIAO)) return;
  const IMG = (n, leg) => `<figure class="guia-fig"><img src="guia/${n}.jpg" alt="${R.esc(leg)}" loading="lazy"><figcaption>${R.esc(leg)}</figcaption></figure>`;
  const novos = [
    ['Avaliação do desempenho', 'star', `${IMG('avaliacao', 'Avaliação do Desempenho')}<p>Em <b>Avaliação do Desempenho</b> vê, por ano, quem tem ficha, o modelo de cada ficha e o estado (plano, avaliação intermédia, classificada, homologada). O ano é o do <b>período de avaliação</b>, nunca a data das assinaturas.</p><p>Os modelos seguem a lei de cada ano: as três fichas do <b>SIGEDAP</b> (anuais, de 2009 a 2026), a folha dos docentes de 2002 (três períodos) e o <b>SAD 2026</b> (semestral, só a partir de 2027). Ao mudar o modelo de uma ficha, as notas são <b>convertidas</b> e pode desfazer a mudança.</p><p>«Extrair Fichas Anexadas» mostra cada ficha antes de a ler e faz o balanço no fim; «Limpar e refazer a leitura» volta a ler uma ficha mal lida.</p>`],
    ['Documentos emitidos e remunerações', 'file-check-2', `${IMG('documentos-emitidos', 'Documentos Emitidos')}<p><b>Documentos Emitidos</b> (no menu, logo a seguir a Documentos e Modelos) é o livro de todos os documentos que o programa já produziu: número, data, funcionário e quem emitiu. Daqui abre-se de novo qualquer documento.</p><p>Na ficha do funcionário, o separador <b>Remunerações</b> tem atalhos para emitir o recibo, a declaração de rendimentos, o extracto e a declaração para crédito, já com a pessoa, o modelo e o último mês escolhidos.</p><p>Antes de guardar em <b>Word</b> ou <b>PDF</b>, o programa mostra a pré-visualização da folha. Pode desligá-la nas Configurações dos Documentos.</p>`],
    ['Centro de Notificações', 'bell-ring', `${IMG('notificacoes', 'Centro de Notificações')}<p>O sino do topo abre o <b>Centro de Notificações</b>: os avisos ficam agrupados por Hoje, Ontem, Esta semana e Mais antigas, com filtros (por ler, mensagens, pedidos, sincronização, avisos).</p><p>Cada aviso tem o botão <b>Abrir</b>, que leva directamente ao sítio de que fala (por exemplo, aos pedidos para repor a palavra-passe), e os botões para marcar como lido ou tirar da lista. Os avisos que aparecem no canto do ecrã também se clicam.</p>`],
    ['Visita guiada e novidades', 'sparkles', `${IMG('visita', 'Visita guiada sobre o ecrã')}<p>Na primeira entrada, a <b>visita guiada</b> ilumina, um a um, o menu, a pesquisa, o sino, a sincronização, o cadeado, o assistente e o seu nome, e explica cada um. Use as setas do teclado ou os botões; Esc sai. Pode repeti-la no menu do seu nome.</p><p>Depois de uma actualização, as páginas que mudaram desde a sua última entrada levam a marca <b>Novo</b> no menu, até as abrir. «O Que Há de Novo» (no menu do seu nome) explica cada mudança.</p>`],
    ['Bloqueio, Windows Hello e fotografias', 'lock', `<p>O cadeado do topo (ou <b>Ctrl+L</b>) bloqueia o ecrã. Para voltar pode usar a palavra-passe, o PIN, o <b>Windows Hello</b> (rosto, impressão digital ou PIN do Windows, se o activou em «O Meu Perfil») ou a <b>conta Google</b> ligada ao seu perfil.</p><p>O Administrador pode pôr até cinco <b>fotografias da instituição</b> no ecrã de entrada e no ecrã de bloqueio (Configuração › Fotografias da Entrada e do Bloqueio). O programa reduz cada fotografia antes de a guardar.</p>`]
  ];
  const i = R.GUIAO.findIndex(c => c[0] === 'Sincronização e segurança');
  const ja = new Set(R.GUIAO.map(c => c[0]));
  const add = novos.filter(c => !ja.has(c[0]));
  if (i >= 0) R.GUIAO.splice(i, 0, ...add); else R.GUIAO.push(...add);
})();

/* ======================= 16. PESQUISA GLOBAL REDESENHADA (plano 9.4) =======================
   Resultados agrupados (Funcionários, Escolas e Sectores, Páginas), a parte encontrada realçada, teclado
   (↑ ↓ Enter Esc, Tab entre grupos) e pesquisas recentes ao entrar na caixa vazia (neste aparelho, por pessoa). */
(function () {
  if (!window.R) return;
  const chaveRec = () => 'sgrh-pesq-rec-' + ((R.eu && R.eu.utilizador) || '');
  const recentes = () => { try { return JSON.parse(localStorage.getItem(chaveRec()) || '[]').slice(0, 6); } catch (e) { return []; } };
  const lembrar = it => { try { const l = recentes().filter(x => x.h !== it.h); l.unshift({ t: it.t, s: it.s || '', h: it.h, ic: it.ic }); localStorage.setItem(chaveRec(), JSON.stringify(l.slice(0, 6))); } catch (e) { } };
  const realcar = (txt, t) => {
    const s = String(txt || ''); if (!t) return R.esc(s);
    const sa = R.semAcento(s); const k = sa.indexOf(t); if (k < 0) return R.esc(s);
    return R.esc(s.slice(0, k)) + '<mark>' + R.esc(s.slice(k, k + t.length)) + '</mark>' + R.esc(s.slice(k + t.length));
  };
  R.resultadosPesquisa = function (texto) {
    const t = R.semAcento(String(texto || '').trim()); if (t.length < 2) return [];
    const grupos = [];
    const fs = (R.dados.funcionarios || []).map(f => ({ f, c: R.semAcento([f.nome, f.cracha, f.nuit, f.nProcesso, f.bi].join(' ')) })).filter(x => x.c.includes(t))
      .sort((a, b) => (R.semAcento(a.f.nome).startsWith(t) ? 0 : 1) - (R.semAcento(b.f.nome).startsWith(t) ? 0 : 1) || (R.activo && (R.activo(a.f) ? 0 : 1) - (R.activo(b.f) ? 0 : 1)) || String(a.f.nome).localeCompare(b.f.nome));
    if (fs.length) grupos.push({ g: 'Funcionários', n: fs.length, itens: fs.slice(0, 8).map(({ f }) => ({ t: f.nome, s: [f.carreira, R.local ? R.local(f) : '', f.situacao && f.situacao !== 'Activo' ? f.situacao : ''].filter(Boolean).join(' · '), h: '#/funcionario/' + f.id, ini: R.iniciais(f.nome), ic: 'user' })), mais: fs.length > 8 ? '#/funcionarios' : '' });
    const us = (R.dados.unidades || []).filter(u => R.semAcento([u.nome, u.codigo, u.sigla, u.localidade, u.posto].join(' ')).includes(t));
    if (us.length) grupos.push({ g: 'Escolas e Sectores', n: us.length, itens: us.slice(0, 5).map(u => ({ t: u.nome, s: [u.tipo, u.posto || u.localidade].filter(Boolean).join(' · '), h: '#/unidade/' + u.id, ic: 'school' })) });
    const pg = [];
    (R.MENU || []).forEach(([g, l]) => l.filter(i => !i[3] || R.pode(i[3])).forEach(([h, ic, nome]) => { if (R.semAcento(nome + ' ' + g).includes(t)) pg.push({ t: nome, s: g, h, ic }); }));
    if (pg.length) grupos.push({ g: 'Páginas', n: pg.length, itens: pg.slice(0, 5) });
    return grupos;
  };
  R.ligarPesquisa = function () {
    const q = R.$('#pesquisa-global'), res = R.$('#pesquisa-resultados'); if (!q || !res) return;
    q.setAttribute('role', 'combobox'); q.setAttribute('aria-expanded', 'false'); q.setAttribute('aria-controls', 'pesquisa-resultados'); q.setAttribute('autocomplete', 'off');
    res.setAttribute('role', 'listbox'); res.classList.add('pq2');
    let sel = 0, plano = [];
    const fechar = () => { res.classList.add('oculto'); q.setAttribute('aria-expanded', 'false'); };
    const item = (it, i, t) => `<a href="${R.esc(it.h)}" role="option" id="pq-op-${i}" data-i="${i}" class="pq2-it ${i === sel ? 'sel' : ''}">${it.ini ? `<span class="pq2-ini">${R.esc(it.ini)}</span>` : `<span class="pq2-ic">${R.ic(it.ic || 'arrow-right', 'p')}</span>`}<span class="pq2-tx"><b>${realcar(it.t, t)}</b>${it.s ? `<small>${R.esc(it.s)}</small>` : ''}</span>${i === sel ? '<kbd class="pq2-enter">Enter</kbd>' : ''}</a>`;
    const pintar = () => {
      const txt = q.value.trim(), t = R.semAcento(txt); plano = [];
      let html = '';
      if (t.length < 2) {
        const r = recentes();
        if (!r.length || document.activeElement !== q) return fechar();
        html = `<div class="pq2-g"><span>Pesquisas recentes</span><button type="button" class="pq2-limpar" data-limpar>Limpar</button></div>` + r.map(it => { plano.push(it); return item(Object.assign({}, it, { ic: it.ic || 'history' }), plano.length - 1, ''); }).join('');
      } else {
        const gs = R.resultadosPesquisa(txt);
        if (!gs.length) html = `<div class="pq2-vazio">${R.ic('search', 'p')} Nada encontrado para «${R.esc(txt)}». Procure pelo nome, crachá, NUIT, BI, escola ou página.</div>`;
        gs.forEach(g => {
          html += `<div class="pq2-g"><span>${R.esc(g.g)}</span><small>${g.n}</small></div>` + g.itens.map(it => { plano.push(it); return item(it, plano.length - 1, t); }).join('');
          if (g.mais) html += `<a class="pq2-mais" href="${R.esc(g.mais)}">Ver os ${g.n} funcionários ${R.ic('arrow-right', 'p')}</a>`;
        });
      }
      sel = Math.min(sel, Math.max(0, plano.length - 1));
      res.innerHTML = html + `<div class="pq2-rodape"><span><kbd>↑</kbd><kbd>↓</kbd> escolher</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span><span class="pq2-dica">Ctrl+K: ir para qualquer página</span></div>`;
      res.classList.remove('oculto'); q.setAttribute('aria-expanded', 'true');
      q.setAttribute('aria-activedescendant', plano.length ? 'pq-op-' + sel : '');
      R.iconizar && R.iconizar(res);
    };
    const abrir = i => { const it = plano[i]; if (!it) return; lembrar(it); q.value = ''; fechar(); q.blur(); R.irPara(it.h); };
    const mover = d => { if (!plano.length) return; sel = (sel + d + plano.length) % plano.length; pintar(); const a = res.querySelector('.pq2-it.sel'); a && a.scrollIntoView({ block: 'nearest' }); };
    q.oninput = () => { sel = 0; pintar(); };
    q.onfocus = () => pintar();
    q.onkeydown = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); mover(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mover(-1); }
      else if (e.key === 'Enter') { if (plano[sel]) { e.preventDefault(); abrir(sel); } }
      else if (e.key === 'Escape') { if (q.value) { q.value = ''; pintar(); } else { fechar(); q.blur(); } }
    };
    res.onmousedown = e => e.preventDefault(); // não tirar o foco à caixa antes do clique
    res.onclick = e => {
      if (e.target.closest('[data-limpar]')) { try { localStorage.removeItem(chaveRec()); } catch (x) { } fechar(); return; }
      const a = e.target.closest('.pq2-it'); if (a) { e.preventDefault(); abrir(+a.dataset.i); return; }
      if (e.target.closest('.pq2-mais')) { R.estado.filtroFunc = Object.assign(R.estado.filtroFunc || { q: '', sit: 'activos', car: '', un: '', sexo: '', prov: '', hab: '', tipo: '' }, { q: q.value.trim() }); q.value = ''; fechar(); }
    };
    res.onmousemove = e => { const a = e.target.closest('.pq2-it'); if (a && +a.dataset.i !== sel) { sel = +a.dataset.i; res.querySelectorAll('.pq2-it').forEach(x => x.classList.toggle('sel', +x.dataset.i === sel)); } };
    document.addEventListener('click', e => { if (!e.target.closest('.pesquisa-global')) fechar(); });
  };
})();

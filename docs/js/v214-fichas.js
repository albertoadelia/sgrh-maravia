/* SGRH-Marávia 2.14.3 – Modelos de fichas de avaliação e escolha antes da leitura (pedido 102)
   Antes de extrair os dados de uma ficha de avaliação anexada, o utilizador ESCOLHE o modelo da ficha.
   O modelo proposto por omissão depende do ANO AVALIADO e da carreira (docente ou técnico), não da
   data de hoje – por isso uma ficha de 2017 abre com o modelo antigo mesmo em 2026, e uma ficha de
   2026 (ainda não em uso) abre com o modelo do SAD. Para cada modelo, o cartão documenta os critérios,
   a escala, a periodicidade e a fórmula da classificação final, com a fonte legal.
   Fontes: Lei n.º 4/2022, de 11 de Fevereiro (EGFAE); Decreto n.º 28/2022, de 17 de Junho (REGFAE);
   Decreto n.º 55/2009, de 12 de Outubro (SIGEDAP); Resolução n.º 19/2019, de 21 de Novembro;
   Decreto n.º 69/2026, de 6 de Novembro (SAD); e a folha de classificação em uso no SDEJT-Marávia
   até cerca de 2018–2019 (Biblioteca › Modelos). Autor: Alberto Adélia Manhice */
'use strict';

/* Catálogo dos modelos. «cat» é a chave da definição dos critérios (R.SAD); nos modelos do SAD 2026
   resolve-se pela carreira do funcionário (Direcção, Técnico ou Apoio). «sub» são variantes de leitura
   (a ficha docente pode ser semestral ou ter só a avaliação final). */
R.MODELOS_FICHA = {
  // 2.18.0: a folha antiga VERDADEIRA dos docentes (Resolução n.º 10/2002, de 22 de Maio, art. 76 do EGFE)
  docente2002: {
    nome: 'Folha de Classificação do Pessoal Docente (Resolução n.º 10/2002)', curto: 'Docente 2002',
    resumo: 'Docentes dos níveis primário, secundário e médio – 12 indicadores avaliados em cada período lectivo.',
    periodo: 'Três períodos lectivos (média M de cada indicador)', escala: '0–200 pontos (nota = pontos ÷ 10)',
    fonte: 'Resolução n.º 10/2002, de 22 de Maio, do Conselho Nacional da Função Pública (BR, I Série), Anexo',
    formula: 'M de cada indicador = soma dos períodos ÷ n.º de períodos; classificação final = soma das 12 médias. Muito Bom 170–200 · Bom 140–169 · Regular 100–139 · Mau < 100.',
    nota: 'Reclamação: 5 dias (art. 3) – a nota 5 da folha diz 15 dias. A folha imprime «Pontualidade» também no indicador das faltas (é a Assiduidade).',
    cat: 'docente200',
  },
  antiga: {
    nome: 'Ficha de Classificação Anual (folha local, sem diploma)', curto: 'Folha local antiga',
    resumo: 'A folha de classificação usada no SDEJT-Marávia até cerca de 2018–2019.',
    periodo: 'Anual', escala: '0–20',
    fonte: 'Folha de Classificação em uso no SDEJT-Marávia (Biblioteca › Modelos), anterior à Resolução n.º 19/2019',
    formula: 'Média ponderada dos grupos: I (60%) + II (25%) + III (15%). Menções da folha: Excelente ≥ 19 · Muito Bom ≥ 17 · Bom ≥ 14 · Regular ≥ 10 · Mau < 10.',
    nota: 'Não há diploma na Biblioteca que descreva esta folha; os critérios e os pesos seguem a folha em papel em uso no SDEJT. Confira a nota final com a ficha antes de fechar o ano.',
    cat: 'antiga',
  },
  docente: {
    nome: 'Ficha do Pessoal Docente em sala de aula (Resolução n.º 19/2019)', curto: 'Docente 2019',
    resumo: 'Avaliação do pessoal docente em sala de aula, de 2019 em diante.',
    periodo: 'Semestral, ou só com a avaliação final', escala: '0–20',
    fonte: 'Resolução n.º 19/2019, de 21 de Novembro (BR n.º 225, I Série de 2019)',
    formula: 'Grupo I = soma dos 7 critérios ÷ 7 × 0,70; Grupo II = soma ÷ 5 × 0,20; Grupo III = soma ÷ 2 × 0,10.',
    cat: 'docente',
    sub: [['', 'Semestral (I e II semestre)'], ['final', 'Só com a avaliação final (uma só coluna)']],
  },
  sigedap: {
    nome: 'Ficha de Avaliação do Pessoal Técnico e de Outro Pessoal (SIGEDAP)', curto: 'SIGEDAP',
    resumo: 'Avaliação anual do pessoal técnico e administrativo e de outro pessoal, de 2009 até ao SAD.',
    periodo: 'Anual', escala: '0–20',
    fonte: 'Decreto n.º 55/2009, de 12 de Outubro (SIGEDAP); fichas de avaliação na Biblioteca › Avaliação do desempenho',
    formula: 'Média ponderada dos grupos conforme a ficha em uso: Actividades e resultados (50%) + Competências e capacidades (30%) + Comportamentos e atitudes (20%).',
    nota: 'Os pesos seguem a Ficha de Avaliação do SIGEDAP em uso no SDEJT (Biblioteca). Confira com a ficha de papel antes de lançar a classificação final.',
    cat: 'sigedap',
  },
  // 2.17.0: as três fichas reais do SIGEDAP (antes um só modelo «sigedap», mantido só para as fichas já lançadas)
  sigedapTec: {
    nome: 'Ficha de Avaliação do Pessoal Técnico e Administrativo (SIGEDAP)', curto: 'SIGEDAP Técnico',
    resumo: 'Técnicos e administrativos (e docentes em funções administrativas), de 2009 até ao SAD 2026.',
    periodo: 'Anual', escala: '0–20',
    fonte: 'Decreto n.º 55/2009, de 12 de Outubro (SIGEDAP); ficha de 23/07/2009 (Biblioteca › 06 SIGEDAP)',
    formula: 'Grupo I (a–e) ÷ 5 × 0,50 + Grupo II (f–j) ÷ 5 × 0,25 + Grupo III (k–l) ÷ 2 × 0,15 + Grupo IV (m–p) ÷ 4 × 0,10.',
    cat: 'sigedapTec', titulo: /PESSOAL\s+T[ÉE]CNICO\s+E\s+ADMINISTRATIVO/i,
  },
  sigedapApoio: {
    nome: 'Ficha de Avaliação do Pessoal de Apoio Geral e Técnico (SIGEDAP)', curto: 'SIGEDAP Apoio',
    resumo: 'Pessoal de apoio geral (serventes, guardas, motoristas, auxiliares), de 2009 até ao SAD 2026.',
    periodo: 'Anual', escala: '0–20',
    fonte: 'Decreto n.º 55/2009, de 12 de Outubro (SIGEDAP); ficha de 23/07/2009 (Biblioteca › 06 SIGEDAP)',
    formula: 'Grupo I (a–e) ÷ 5 × 0,60 + Grupo II (f–g) ÷ 2 × 0,25 + Grupo III (h–k) ÷ 4 × 0,15.',
    cat: 'sigedapApoio', titulo: /APOIO\s+GERAL/i,
  },
  sigedapChefia: {
    nome: 'Ficha de Avaliação do Pessoal com Função de Direcção, Chefia e Confiança (SIGEDAP)', curto: 'SIGEDAP Chefia',
    resumo: 'Directores, chefes de repartição/secção e funções de confiança, de 2009 até ao SAD 2026.',
    periodo: 'Anual', escala: '0–20',
    fonte: 'Decreto n.º 55/2009, de 12 de Outubro (SIGEDAP); ficha de 23/07/2009 (Biblioteca › 06 SIGEDAP)',
    formula: 'Grupo I (a–e) ÷ 5 × 0,50 + Grupo II (f–l) ÷ 7 × 0,25 + Grupo III (m–n) ÷ 2 × 0,15 + Grupo IV (o–r) ÷ 4 × 0,10.',
    cat: 'sigedapChefia', titulo: /DIREC[CÇ][ÃA]O,?\s+CHEFIA/i,
  },
  sad2026: {
    nome: 'Ficha do SAD 2026 (Decreto n.º 69/2026)', curto: 'SAD 2026',
    resumo: 'Subsistema de Avaliação do Desempenho aprovado em Novembro de 2026; deve começar a ser usado depois da capacitação (provavelmente em 2027).',
    periodo: 'Semestral (intermédias até 15/7 e 15/1; classificação até 28/2; homologação até 31/3)', escala: '0–20',
    fonte: 'Decreto n.º 69/2026, de 6 de Novembro (SAD), arts. 9, 13, 15, 17 e Anexos; EGFAE (Lei n.º 4/2022) e REGFAE (Decreto n.º 28/2022) por detrás',
    formula: 'Direcção e Técnico: Grupo I × 0,50 + Grupo II × 0,35 + Grupo III × 0,15. Apoio: Grupo I × 0,70 + Grupo II × 0,30.',
    cat: '', // resolve-se pela carreira: direccao, tecnico ou apoio
  },
};

/* Modelo proposto por omissão, pelo ANO AVALIADO e pela carreira do funcionário (não pela data de hoje):
   até 2018 → folha antiga; 2019–2025 → docente em sala de aula usa a Resolução n.º 19/2019 e o resto
   usa o SIGEDAP; de 2026 em diante → fichas do SAD (Decreto n.º 69/2026), conforme a carreira.
   Sem ano conhecido, propõe-se o modelo pelo ano avaliado mais recente da ficha (o chamador passa o ano). */
R.modeloFichaPorOmissao = function (ano, f) {
  // 2.18.0: as datas são só a PROPOSTA inicial – qualquer modelo pode ser escolhido em qualquer ano, e o
  // modelo reconhecido na própria folha manda (R.modeloPelaFolha). Sem ano: o ano anterior ao de hoje.
  const a = +ano || (new Date().getFullYear() - 1);
  const chefia = !!f && (f.categoriaSAD === 'direccao' || (R.FUNCOES_CHEFIA && R.FUNCOES_CHEFIA.test(f.funcao || '') && !R.emSala(f)));
  if (a >= 2027) return 'sad2026';
  if (f && R.emSala(f)) return a <= 2019 ? 'docente2002' : 'docente';
  const c = f ? R.categoriaSAD(f) : 'tecnico';
  return chefia || c === 'direccao' ? 'sigedapChefia' : c === 'apoio' ? 'sigedapApoio' : 'sigedapTec';
};
R.nomeCurtoModelo = function (cat) {
  const e = Object.values(R.MODELOS_FICHA).find(m => m.cat === cat);
  if (e && e.curto) return e.curto;
  return { direccao: 'SAD 2026 Chefia', tecnico: 'SAD 2026 Técnico', apoio: 'SAD 2026 Apoio', docente200: 'Docente 2002' }[cat] || ((R.SAD[cat] || {}).nome || '');
};
/* 2.18.0: ano avaliado lido do «Período de avaliação» impresso (nunca das datas das assinaturas):
   «01/01/2024 a 31/12/2024» → 2024; folha de 200 pontos: «Período de 10/02/2015 a 20/11/2015». */
R.anoDoPeriodo = function (texto) {
  const t = String(texto || '').replace(/\s+/g, ' ');
  const m = t.match(/per[íi]odo\s+(?:de\s+avalia[çc][ãa]o)?[^0-9]{0,30}\d{1,2}\s*[\/.-]\s*\d{1,2}\s*[\/.-]\s*((?:19|20)\d\d)/i);
  return m ? m[1] : '';
};

/* 2.17.0: o modelo é reconhecido pela PRÓPRIA folha (título impresso), não só pelo ano. Devolve a chave do
   modelo (ou '') e a classe da folha (tecnico | apoio | direccao) para comparar com a carreira. */
R.modeloPelaFolha = function (texto, ano) {
  // 2.18.0: o modelo reconhece-se pela ESTRUTURA impressa (grupos, letras dos critérios, fórmulas), não só
  // pelo título – no SDEJT houve folhas com o título «Apoio Geral e Técnico» e o conteúdo da ficha de
  // Direcção e Chefia (Grupo II com 7 critérios, «(f+…+l) : 7 × 0,25»). O título fica como «folha usada».
  const t = String(texto || ''); const a = +ano || 0; const tt = t.replace(/\s+/g, '');
  const det = R.detectarFicha ? R.detectarFicha(t) : {};
  const classeTitulo = /DIREC[CÇ][ÃA]O,?\s+CHEFIA/i.test(t) ? 'direccao' : /APOIO\s+GERAL/i.test(t) ? 'apoio' : /T[ÉE]CNICO\s+E\s+ADMINISTRATIVO/i.test(t) ? 'tecnico' : '';
  if (det.modelo === 'docente200' || /folha\s+de\s+classifica[çc][ãa]o\s+do\s+pessoal\s+docente/i.test(t) || /10\s*\/\s*2002/.test(t)) return { modelo: 'docente2002', classe: 'docente', titulo: classeTitulo, porEstrutura: true };
  if (det.modelo === 'docente') return { modelo: 'docente', classe: 'docente', titulo: classeTitulo };
  let estrutura = '';
  if (/\(?f\+g\+h\+i\+j\+k\+l\)?:?7|:7[x×]0[,.]25/i.test(tt)) estrutura = 'direccao';
  else if (/\(?f\+g\+h\+i\+j\)?:?5[x×]0[,.]25|\(k\+l\):?2[x×]0[,.]15|\(m\+n\+o\+p\):?4/i.test(tt)) estrutura = 'tecnico';
  else if (/[x×]0[,.]60|\(f\+g\):?2[x×]0[,.]25/i.test(tt)) estrutura = 'apoio';
  else if (/compet[êe]ncia\s+de\s+lideran[çc]a|compet[êe]ncia\s+de\s+gest[ãa]o/i.test(t)) estrutura = 'direccao';
  const classe = estrutura || classeTitulo;
  if (!classe) return { modelo: '', classe: '', titulo: '' };
  const sad = a >= 2027 || /69\s*\/\s*2026|subsistema\s+de\s+avalia/i.test(t);
  return { modelo: sad ? 'sad2026' : { direccao: 'sigedapChefia', apoio: 'sigedapApoio', tecnico: 'sigedapTec' }[classe], classe, titulo: classeTitulo, porEstrutura: !!estrutura };
};
const classeDaCarreira = f => { if (!f) return ''; if (R.emSala(f)) return 'docente'; const c = R.categoriaSAD(f); return c === 'direccao' ? 'direccao' : c === 'apoio' ? 'apoio' : 'tecnico'; };
const NOME_CLASSE = { tecnico: 'Técnico e Administrativo', apoio: 'Apoio Geral', direccao: 'Direcção, Chefia e Confiança', docente: 'Docente' };

/* Resolução do «cat» real de um modelo (o SAD 2026 depende da carreira). */
R.catDeModeloFicha = function (chave, f) {
  const m = R.MODELOS_FICHA[chave] || {};
  if (m.cat) return m.cat;
  return f ? R.categoriaSAD(f) : 'tecnico';
};

/* Janela «Escolher o Modelo da Ficha» – abre ANTES da leitura (pedido 102). ctx: { anexo, f, ano }.
   Devolve { modelo, cat, ano, soAnual } ou null se o utilizador cancelou. */
R.escolherModeloFicha = async function (ctx) {
  const txt = (ctx.anexo || {}).textoOCR || '';
  // 2.18.0: ano já conhecido (linha da tabela, histórico) → não se pergunta; senão propõe-se o do «Período de avaliação»
  const anoLido = R.anoDoPeriodo ? R.anoDoPeriodo(txt) : '';
  const anoConhecido = /^(19|20)\d\d$/.test(String(ctx.ano || '')) ? String(ctx.ano) : '';
  const anoProp = anoConhecido || anoLido;
  const pelaFolha = R.modeloPelaFolha(txt, anoProp);
  const omissao = pelaFolha.modelo || R.modeloFichaPorOmissao(anoProp, ctx.f);
  const ordem = ['docente2002', 'docente', 'sigedapTec', 'sigedapApoio', 'sigedapChefia', 'sad2026', 'antiga'];
  const anoAct = new Date().getFullYear(); const anosLista = []; for (let y = anoAct; y >= 1990; y--) anosLista.push(y);
  const classeF = classeDaCarreira(ctx.f);
  const troca = pelaFolha.classe && classeF && pelaFolha.classe !== classeF && classeF !== 'docente';
  const destinoCerto = troca ? (pelaFolha.modelo === 'sad2026' ? { direccao: 'direccao', apoio: 'apoio', tecnico: 'tecnico' }[classeF] : { direccao: 'sigedapChefia', apoio: 'sigedapApoio', tecnico: 'sigedapTec' }[classeF]) : '';
  const cartao = (k) => {
    const m = R.MODELOS_FICHA[k];
    return `<label class="fm-cartao${k === omissao ? ' omissao' : ''}" style="display:block;border:1px solid var(--borda,#cfcfcf);border-radius:8px;padding:8px 10px;margin:6px 0;cursor:pointer">
      <div style="display:flex;gap:8px;align-items:flex-start"><input type="radio" name="fm-m" value="${k}" ${k === omissao ? 'checked' : ''} style="margin-top:4px">
      <div><b>${R.esc(m.nome)}</b> <span class="etiqueta">${R.esc(m.curto || '')}</span>${k === omissao ? ' <span class="etiqueta azul">proposto</span>' : ''}<br>
      <small class="mudo">${R.esc(m.resumo)}<br>Periodicidade: ${R.esc(m.periodo)} · Escala: ${R.esc(m.escala)}<br>
      Fonte: ${R.esc(m.fonte)}<br>Fórmula da classificação final: ${R.esc(m.formula)}${m.nota ? '<br>' + R.esc(m.nota) : ''}</small></div></div></label>`;
  };
  const r = await R.modal({
    titulo: 'Escolher o Modelo da Ficha', largura: 'largo',
    corpo: `<p style="margin-top:0">Antes de ler a ficha, diga <b>que modelo de ficha</b> é e <b>a que ano avaliado</b> corresponde. O sistema propõe o modelo pelo ano avaliado e pela carreira (${R.esc((R.MODELOS_FICHA[omissao] || {}).nome || omissao)}); mude se a ficha for de outro modelo.</p>
      <div class="form"><div class="campo w3"><label>Ano avaliado pela ficha</label>${anoConhecido
        ? `<div class="fm-ano-fixo"><b>${anoConhecido}</b> <button type="button" class="btn-link" id="fm-ano-mudar">mudar</button></div><input type="hidden" id="fm-ano" value="${anoConhecido}">`
        : `<input type="text" inputmode="numeric" maxlength="4" id="fm-ano" list="fm-anos" value="${R.esc(anoProp)}" placeholder="Escolha ou escreva o ano" autocomplete="off"><datalist id="fm-anos">${anosLista.map(y => `<option value="${y}">`).join('')}</datalist>${anoLido ? '<small class="mudo">Lido do «Período de avaliação» da folha.</small>' : ''}`}</div></div>
      ${pelaFolha.modelo ? `<div class="caixa-info" style="margin:6px 0">${R.ic('scan-line', 'p')} ${pelaFolha.porEstrutura ? 'Pela estrutura impressa (grupos, critérios e fórmulas), esta é a ficha' : 'A própria folha diz que é a ficha'} do pessoal <b>${R.esc(NOME_CLASSE[pelaFolha.classe] || '')}</b>${pelaFolha.titulo && pelaFolha.titulo !== pelaFolha.classe ? ` – embora o título impresso diga «${R.esc(NOME_CLASSE[pelaFolha.titulo] || '')}» (fica registado como folha usada)` : ''}.</div>` : ''}
      ${troca ? `<div class="caixa-info aviso" style="margin:6px 0"><b>Folha trocada.</b> Esta é a ficha do pessoal <b>${R.esc(NOME_CLASSE[pelaFolha.classe])}</b>, mas ${R.esc((ctx.f || {}).nome || 'o funcionário')} é da carreira <b>${R.esc(NOME_CLASSE[classeF])}</b>. Lê-se a folha como ela está e, se quiser, a avaliação fica gravada no modelo certo da carreira (os critérios com o mesmo nome passam; os outros ficam por preencher, nunca a 0).
        <label style="display:flex;gap:8px;align-items:center;margin-top:6px;font-weight:600"><input type="checkbox" id="fm-conv" checked style="width:auto;min-width:0"> Gravar no modelo certo da carreira (${R.esc((R.SAD[destinoCerto] || {}).nome || destinoCerto)})</label></div>` : ''}
      ${ordem.map(cartao).join('')}
      <div id="fm-sub"></div>
      <p class="mudo">Os critérios de cada modelo estão documentados em Conhecimento › Regras e Fontes Legais e no cartão de cada modelo. A leitura segue só os recortes que você marcar; o nome, o NUIT e o cabeçalho nunca saem do aparelho.</p>`,
    aoAbrir: (m) => {
      const sub = m.querySelector('#fm-sub');
      const pintaSub = () => {
        const k = (m.querySelector('input[name=fm-m]:checked') || {}).value;
        const mm = R.MODELOS_FICHA[k];
        sub.innerHTML = mm && mm.sub ? R.form([{ k: 'sub', l: 'Modo de leitura da ficha docente', t: 'select', op: mm.sub, w: 6 }], {}) : '';
      };
      m.querySelectorAll('input[name=fm-m]').forEach(x => x.onchange = pintaSub);
      pintaSub();
      const ano = m.querySelector('#fm-ano'); if (ano && ano.type !== 'hidden' && !ano.value) ano.focus();
      const mud = m.querySelector('#fm-ano-mudar');
      if (mud) mud.onclick = () => { const cx = mud.closest('.campo'); cx.innerHTML = `<label>Ano avaliado pela ficha</label><input type="text" inputmode="numeric" maxlength="4" id="fm-ano" list="fm-anos" value="${anoConhecido}" autocomplete="off"><datalist id="fm-anos">${anosLista.map(y => `<option value="${y}">`).join('')}</datalist>`; cx.querySelector('#fm-ano').focus(); };
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Continuar para a Leitura', cls: 'prim', acc: (m) => {
      const k = (m.querySelector('input[name=fm-m]:checked') || {}).value;
      const ano = (m.querySelector('#fm-ano').value || '').trim();
      if (!/^(19|20)\d\d$/.test(ano) || +ano > new Date().getFullYear()) { R.aviso('Escolha na lista o ano avaliado pela ficha (por exemplo, ' + (new Date().getFullYear() - 1) + ').', 'erro'); return false; }
      const subSel = m.querySelector('#fm-sub select');
      const conv = m.querySelector('#fm-conv');
      const res = { modelo: k, cat: R.catDeModeloFicha(k, ctx.f), ano, folhaUsada: pelaFolha.titulo || '', soAnual: !!(R.MODELOS_FICHA[k] || {}).sub && subSel && subSel.value === 'final', converterPara: conv && conv.checked ? destinoCerto : '' };
      R._ultimaEscolhaFicha = res;
      return res;
    } }],
  });
  return r || null;
};

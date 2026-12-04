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
  antiga: {
    nome: 'Ficha de Classificação Anual (modelo antigo)',
    resumo: 'A folha de classificação usada no SDEJT-Marávia até cerca de 2018–2019.',
    periodo: 'Anual', escala: '0–20',
    fonte: 'Folha de Classificação em uso no SDEJT-Marávia (Biblioteca › Modelos), anterior à Resolução n.º 19/2019',
    formula: 'Média ponderada dos grupos: I (60%) + II (25%) + III (15%). Menções da folha: Excelente ≥ 19 · Muito Bom ≥ 17 · Bom ≥ 14 · Regular ≥ 10 · Mau < 10.',
    nota: 'Não há diploma na Biblioteca que descreva esta folha; os critérios e os pesos seguem a folha em papel em uso no SDEJT. Confira a nota final com a ficha antes de fechar o ano.',
    cat: 'antiga',
  },
  docente: {
    nome: 'Ficha do Pessoal Docente em sala de aula (Resolução n.º 19/2019)',
    resumo: 'Avaliação do pessoal docente em sala de aula, de 2019 em diante.',
    periodo: 'Semestral, ou só com a avaliação final', escala: '0–20',
    fonte: 'Resolução n.º 19/2019, de 21 de Novembro (BR n.º 225, I Série de 2019)',
    formula: 'Grupo I = soma dos 7 critérios ÷ 7 × 0,70; Grupo II = soma ÷ 5 × 0,20; Grupo III = soma ÷ 2 × 0,10.',
    cat: 'docente',
    sub: [['', 'Semestral (I e II semestre)'], ['final', 'Só com a avaliação final (uma só coluna)']],
  },
  sigedap: {
    nome: 'Ficha de Avaliação do Pessoal Técnico e de Outro Pessoal (SIGEDAP)',
    resumo: 'Avaliação anual do pessoal técnico e administrativo e de outro pessoal, de 2009 até ao SAD.',
    periodo: 'Anual', escala: '0–20',
    fonte: 'Decreto n.º 55/2009, de 12 de Outubro (SIGEDAP); fichas de avaliação na Biblioteca › Avaliação do desempenho',
    formula: 'Média ponderada dos grupos conforme a ficha em uso: Actividades e resultados (50%) + Competências e capacidades (30%) + Comportamentos e atitudes (20%).',
    nota: 'Os pesos seguem a Ficha de Avaliação do SIGEDAP em uso no SDEJT (Biblioteca). Confira com a ficha de papel antes de lançar a classificação final.',
    cat: 'sigedap',
  },
  sad2026: {
    nome: 'Ficha do SAD 2026 (Decreto n.º 69/2026)',
    resumo: 'A ficha do Subsistema de Avaliação do Desempenho em vigor desde Novembro de 2026; a ficha de 2026 ainda não está em uso – hoje lançam-se os dados do ano anterior.',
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
  const a = +ano || 0;
  const chefia = !!f && (f.categoriaSAD === 'direccao' || (R.FUNCOES_CHEFIA && R.FUNCOES_CHEFIA.test(f.funcao || '') && !R.emSala(f)));
  if (!a || a >= 2026) return 'sad2026';
  if (a <= 2018) return 'antiga';
  return f && R.emSala(f) ? 'docente' : 'sigedap';
};

/* Resolução do «cat» real de um modelo (o SAD 2026 depende da carreira). */
R.catDeModeloFicha = function (chave, f) {
  const m = R.MODELOS_FICHA[chave] || {};
  if (m.cat) return m.cat;
  return f ? R.categoriaSAD(f) : 'tecnico';
};

/* Janela «Escolher o Modelo da Ficha» – abre ANTES da leitura (pedido 102). ctx: { anexo, f, ano }.
   Devolve { modelo, cat, ano, soAnual } ou null se o utilizador cancelou. */
R.escolherModeloFicha = async function (ctx) {
  const omissao = R.modeloFichaPorOmissao(ctx.ano, ctx.f);
  const ordem = ['antiga', 'docente', 'sigedap', 'sad2026'];
  const cartao = (k) => {
    const m = R.MODELOS_FICHA[k];
    return `<label class="fm-cartao${k === omissao ? ' omissao' : ''}" style="display:block;border:1px solid var(--borda,#cfcfcf);border-radius:8px;padding:8px 10px;margin:6px 0;cursor:pointer">
      <div style="display:flex;gap:8px;align-items:flex-start"><input type="radio" name="fm-m" value="${k}" ${k === omissao ? 'checked' : ''} style="margin-top:4px">
      <div><b>${R.esc(m.nome)}</b>${k === omissao ? ' <span class="etiqueta azul">proposto</span>' : ''}<br>
      <small class="mudo">${R.esc(m.resumo)}<br>Periodicidade: ${R.esc(m.periodo)} · Escala: ${R.esc(m.escala)}<br>
      Fonte: ${R.esc(m.fonte)}<br>Fórmula da classificação final: ${R.esc(m.formula)}${m.nota ? '<br>' + R.esc(m.nota) : ''}</small></div></div></label>`;
  };
  const r = await R.modal({
    titulo: 'Escolher o Modelo da Ficha', largura: 'largo',
    corpo: `<p style="margin-top:0">Antes de ler a ficha, diga <b>que modelo de ficha</b> é e <b>a que ano avaliado</b> corresponde. O sistema propõe o modelo pelo ano avaliado e pela carreira (${R.esc(omissao === 'docente' ? 'docente' : omissao === 'antiga' ? 'modelo antigo' : omissao === 'sigedap' ? 'SIGEDAP' : 'SAD 2026')}); mude se a ficha for de outro modelo.</p>
      <div class="form"><div class="campo w3"><label>Ano avaliado pela ficha</label><input type="number" id="fm-ano" value="${R.esc(ctx.ano || '')}" placeholder="ex.: 2017"></div></div>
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
      const ano = m.querySelector('#fm-ano'); if (ano && !ano.value) ano.focus();
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Continuar para a Leitura', cls: 'prim', acc: (m) => {
      const k = (m.querySelector('input[name=fm-m]:checked') || {}).value;
      const ano = (m.querySelector('#fm-ano').value || '').trim();
      if (!/^(19|20)\d\d$/.test(ano)) { R.aviso('Diga o ano avaliado pela ficha (quatro dígitos).', 'erro'); return false; }
      const subSel = m.querySelector('#fm-sub select');
      return { modelo: k, cat: R.catDeModeloFicha(k, ctx.f), ano, soAnual: !!(R.MODELOS_FICHA[k] || {}).sub && subSel && subSel.value === 'final' };
    } }],
  });
  return r || null;
};

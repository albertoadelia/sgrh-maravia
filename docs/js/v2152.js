/* SGRH-Marávia 2.15.2 – Fase 2 do plano
 *  2.1 «Remunerações e Finanças»: as cinco páginas de dinheiro num só grupo do menu (sem repetições)
 *  2.2 Emissão de documentos de remuneração também em PDF, com a orientação certa de cada modelo
 *      (horizontal: recibo de salário e evolução salarial; vertical: os restantes)
 *  2.3 Gestão Financeira: indicadores no topo e quadros com rolagem própria (sem deslocar a página toda)
 *  2.6 Quadro do Pessoal (só consulta): lugares do SDEJT por função e carreira, ocupados (contados a
 *      partir do efectivo activo), vagos e em excesso; comparação com o distrito; importação do Excel
 *      da instituição; mapa em Excel. Vem com o Quadro de Pessoal de Marávia (2021, horizonte de 10 anos).
 * Autor: Alberto Adélia Manhice */
'use strict';
(function () {
  const R = window.R; if (!R) return;

  /* ---------------- 2.1 menu ---------------- */
  (function () {
    const adm = R.MENU.find(x => x[0] === 'Administração'); if (!adm || R.MENU.some(x => x[0] === 'Remunerações e Finanças')) return;
    const ordem = ['#/folhas', '#/remuneracoes', '#/salarios', '#/financeiro', '#/emitir'];
    const itens = ordem.map(h => adm[1].find(i => i[0] === h)).filter(Boolean);
    adm[1] = adm[1].filter(i => !ordem.includes(i[0]));
    const k = R.MENU.indexOf(adm);
    R.MENU.splice(k, 0, ['Remunerações e Finanças', itens]);
    // nomes que dizem o que cada uma faz (cada função existe uma só vez)
    const nomes = { '#/folhas': 'Folhas de Salários (Importar)', '#/remuneracoes': 'Remunerações por Funcionário', '#/salarios': 'Gestão de Salários (Comparar Anos)', '#/financeiro': 'Gestão Financeira (Indicadores)', '#/emitir': 'Emitir Documentos de Remuneração' };
    itens.forEach(i => { if (nomes[i[0]]) i[2] = nomes[i[0]]; });
    const plan = R.MENU.find(x => x[0] === 'Planificação e Relatórios');
    if (plan && !plan[1].some(i => i[0] === '#/quadro-pessoal')) plan[1].splice(plan[1].findIndex(i => i[0] === '#/planificacao') + 1 || plan[1].length, 0, ['#/quadro-pessoal', 'layout-grid', 'Quadro do Pessoal']);
  })();

  /* ---------------- 2.2 emitir em PDF ---------------- */
  const HORIZONTAL = ['recibo', 'evo'];
  R.envolverRota && R.envolverRota('/emitir', el => {
    const ir = el.querySelector('#ed-ir'); if (!ir || el.querySelector('#ed-pdf')) return;
    const b = document.createElement('button'); b.className = 'btn prim'; b.id = 'ed-pdf'; b.innerHTML = R.ic('file-text') + ' Emitir em PDF';
    ir.insertAdjacentElement('afterend', b); R.iconizar && R.iconizar(b);
    b.onclick = async () => {
      const tipo = (el.querySelector('#ed-tipo') || {}).value || '';
      const partes = []; let titulo = '';
      const orig = R.baixarWord;
      R.baixarWord = async function (nome, html, tit) { partes.push(html); titulo = titulo || tit || nome; return true; };
      try { await ir.onclick(); } catch (e) { R.erro ? R.erro(e) : R.aviso(e.message, 'erro'); } finally { R.baixarWord = orig; }
      if (!partes.length) return; // sem documento (aviso já mostrado)
      const html = partes.join('<div class="quebra"></div>');
      const paisagem = HORIZONTAL.includes(tipo);
      try {
        if (R.nativo && R.nativo.pdf && R.guardarPDF) await R.guardarPDF(html, titulo || 'Documento', paisagem);
        else if (R._imprimirNavegador) { R.aviso('Na janela de impressão escolha «Guardar como PDF».', 'ok'); await R._imprimirNavegador(html, titulo || 'Documento', paisagem); }
        else await R.imprimir(html, titulo || 'Documento', paisagem);
      } catch (e) { R.erro ? R.erro(e) : R.aviso(e.message, 'erro'); }
    };
    const nota = el.querySelector('#ed-nota');
    const orient = () => { const t = (el.querySelector('#ed-tipo') || {}).value; let o = el.querySelector('#ed-orient'); if (!o) { o = document.createElement('p'); o.id = 'ed-orient'; o.className = 'mudo'; o.style.margin = '4px 0 0'; nota && nota.after(o); } o.textContent = 'PDF em orientação ' + (HORIZONTAL.includes(t) ? 'horizontal' : 'vertical') + '.'; };
    const sel = el.querySelector('#ed-tipo'); if (sel) sel.addEventListener('change', orient); orient();
  });

  /* ---------------- 2.3 Gestão Financeira: indicadores e rolagem ---------------- */
  R.indicadoresFinanceiros = function (rems) {
    const porAno = {};
    (rems || []).forEach(r => { if (!r || !/^\d{4}-\d{2}$/.test(r.mes || '')) return; const a = r.mes.slice(0, 4); const o = porAno[a] = porAno[a] || { bruto: 0, desc: 0, liq: 0, meses: new Set(), pessoasMes: {} }; o.bruto += +r.totalAbonos || 0; o.desc += +r.totalDescontos || 0; o.liq += +r.liquido || 0; o.meses.add(r.mes); (o.pessoasMes[r.mes] = o.pessoasMes[r.mes] || new Set()).add(r.funcionarioId); });
    const anos = Object.keys(porAno).sort(); if (!anos.length) return null;
    const ua = anos[anos.length - 1], pa = anos[anos.length - 2], u = porAno[ua], p = pa ? porAno[pa] : null;
    const ultMes = [...u.meses].sort().pop(), pessoas = u.pessoasMes[ultMes] ? u.pessoasMes[ultMes].size : 0;
    const nMes = u.meses.size || 1, pagas = Object.values(u.pessoasMes).reduce((s, x) => s + x.size, 0) || 1;
    return { ano: ua, anoAnt: pa, massa: u.bruto, liquido: u.liq, variacao: p && p.bruto ? (u.bruto / p.bruto - 1) * 100 : null, comparavel: p ? (u.meses.size === p.meses.size) : false,
      mediaMes: u.bruto / nMes, custoMedio: u.bruto / pagas, pesoDesc: u.bruto ? u.desc / u.bruto * 100 : 0, pessoas, ultMes, meses: u.meses.size };
  };
  R.envolverRota && R.envolverRota('/financeiro', el => {
    if (!R.pode('remuneracoes')) return;
    const res = el.querySelector('#gf-res'); if (!res) return;
    const pintar = () => {
      if (el.querySelector('#gf-kpis') || res.querySelector('.vazio .roda')) return;
      const k = R.indicadoresFinanceiros(R.dados.remuneracoes); if (!k) return;
      const pc = v => (v >= 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + '%';
      const d = document.createElement('div'); d.id = 'gf-kpis'; d.className = 'grelha g4 gf-kpis';
      d.innerHTML = [
        ['Massa salarial ' + k.ano, R.mt(k.massa), k.meses + ' mês(es) com folha'],
        ['Variação face a ' + (k.anoAnt || '—'), k.variacao == null ? '—' : pc(k.variacao), k.variacao == null ? 'sem ano anterior' : (k.comparavel ? 'mesmo n.º de meses' : 'atenção: n.º de meses diferente')],
        ['Média mensal', R.mt(k.mediaMes), 'abonos por mês com folha'],
        ['Custo médio por pessoa', R.mt(k.custoMedio), 'por pessoa e por mês'],
        ['Peso dos descontos', k.pesoDesc.toFixed(1).replace('.', ',') + '%', 'dos abonos de ' + k.ano],
        ['Pessoas pagas', R.num ? R.num(k.pessoas) : k.pessoas, 'em ' + (R.mesExtenso ? R.mesExtenso(k.ultMes) : k.ultMes)],
        ['Líquido pago ' + k.ano, R.mt(k.liquido), 'depois dos descontos'],
      ].map(([r, v, s]) => `<div class="kpi"><span class="rot">${R.esc(r)}</span><span class="val">${R.esc(String(v))}</span><span class="sub">${R.esc(s)}</span></div>`).join('');
      res.insertAdjacentElement('beforebegin', d);
    };
    new MutationObserver(pintar).observe(res, { childList: true, subtree: false }); setTimeout(pintar, 400);
  });

  /* ---------------- 2.6 Quadro do Pessoal ---------------- */
  // [grupo, nome, GA, SD, SDEJT, SDSMAS, SDPI, SDAE, total, distrito: criados, providos] – Marávia 2021
  R.QUADRO_MARAVIA_2021 = [["Funções de Direcção, Chefia e Confiança","Administrador Distrital",1,0,0,0,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Secretário Permanente Distrital",0,1,0,0,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Director do Serviço Distrital",0,0,1,1,1,1,4,4,4],["Funções de Direcção, Chefia e Confiança","Chefe do Posto Administrativo",0,4,0,0,0,0,4,4,3],["Funções de Direcção, Chefia e Confiança","Chefe da Localidade",0,14,0,0,0,0,14,14,14],["Funções de Direcção, Chefia e Confiança","Chefe do Gabinete do Administrador Distrital",1,0,0,0,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Assistente do Administrador Distrital",1,0,0,0,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Secretario das Relações Públicas",1,0,0,0,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Secretário Executivo",1,0,0,0,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Chefe da Repartição Distrital",0,3,5,5,4,4,21,21,21],["Funções de Direcção, Chefia e Confiança","Chefe da Secretaria Distrital",0,1,1,1,1,1,5,5,5],["Funções de Direcção, Chefia e Confiança","Médico Chefe Distrital",0,0,0,1,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Director Clinico Distrital",0,0,0,1,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Director do Hospital Rural",0,0,0,1,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Administrador do Hospital Rural",0,0,0,1,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Enfermeiro Chefe do Hospital Rural",0,0,0,1,0,0,1,1,1],["Funções de Direcção, Chefia e Confiança","Director do Centro de Saúde",0,0,0,8,0,0,8,8,6],["Funções de Direcção, Chefia e Confiança","Enfermeiro Chefe do Centro de Saúde",0,0,0,8,0,0,8,8,6],["Funções de Direcção, Chefia e Confiança","Director de Escola Secundária Geral do 2° Ciclo",0,0,1,0,0,0,1,1,0],["Funções de Direcção, Chefia e Confiança","Director Adjunto de Escola Secundária Geral do 2° Ciclo",0,0,2,0,0,0,2,2,0],["Funções de Direcção, Chefia e Confiança","Director Adjunto Administrativo de Escola Secundária Geral do 2° Ciclo",0,0,1,0,0,0,1,1,0],["Funções de Direcção, Chefia e Confiança","Director da Escola Secundária Geral do 1° Ciclo",0,0,2,0,0,0,2,2,0],["Funções de Direcção, Chefia e Confiança","Director Adjunto da Escola Secundária Geral do 1° Ciclo",0,0,6,0,0,0,6,6,0],["Funções de Direcção, Chefia e Confiança","Director de Escola Primária do 1° e 2° Graus",0,0,53,0,0,0,53,53,32],["Funções de Direcção, Chefia e Confiança","Director Adjunto de Escola Primária do 1° e 2° Graus",0,0,53,0,0,0,53,53,24],["Funções de Direcção, Chefia e Confiança","Director de Escola Primária do 1° Grau",0,0,57,0,0,0,57,57,44],["Funções de Direcção, Chefia e Confiança","Director Adjunto de Escola Primária do 1° Grau",0,0,57,0,0,0,57,57,28],["Funções de Direcção, Chefia e Confiança","Chefe de Secretaria da Escola Secundária Geral do 2º Ciclo",0,0,1,0,0,0,1,1,0],["Funções de Direcção, Chefia e Confiança","Chefe de Secretaria da Escola Secundária Geral do 1º Ciclo",0,0,2,0,0,0,2,2,0],["Funções de Direcção, Chefia e Confiança","Chefe da Secretaria Comum do Posto Administrativo",0,4,0,0,0,0,4,4,2],["Funções de Direcção, Chefia e Confiança","Chefe da Secretaria Comum da Localidade",0,14,0,0,0,0,14,14,2],["Funções de Direcção, Chefia e Confiança","Chefe de Secretaria da Escola Primária do 1° e 2° Graus",0,0,53,0,0,0,53,53,6],["Funções de Direcção, Chefia e Confiança","Chefe de Secretaria da Escola Primária do 1° Grau",0,0,6,0,0,0,6,6,0],["Carreiras de Regime Geral","Técnico Superior de Administração Pública N1",1,5,4,2,1,2,15,15,2],["Carreiras de Regime Geral","Técnico Superior N1",2,9,4,5,2,3,25,25,5],["Carreiras de Regime Geral","Técnico Profissional em Administração Pública",1,8,7,3,2,2,23,23,6],["Carreiras de Regime Geral","Técnico Profissional de Informação e Documentação",0,1,1,1,1,1,5,5,0],["Carreiras de Regime Geral","Técnico Profissional",2,6,5,6,3,4,26,26,1],["Carreiras de Regime Geral","Técnico",2,12,30,6,3,3,56,56,26],["Carreiras de Regime Geral","Assistente Técnico",1,14,20,10,3,6,54,54,12],["Carreiras de Regime Geral","Agente Técnico",0,2,1,4,0,0,7,7,0],["Carreiras de Regime Geral","Auxiliar Administrativo",1,14,10,9,3,3,40,40,1],["Carreiras de Regime Geral","Operário",0,4,6,4,3,2,19,19,0],["Carreiras de Regime Geral","Agente de Serviço",2,22,18,52,2,3,99,99,13],["Carreiras de Regime Geral","Auxiliar",0,5,64,3,0,1,73,73,0],["Carreiras Específicas","Técnico Superior de Obras Públicas N1",0,0,0,0,1,0,1,1,0],["Carreiras Específicas","Técnico Profissional de Obras Públicas",0,0,0,0,2,0,2,2,0],["Carreiras Específicas","Assistente Técnico de Obras Públicas",0,0,0,0,2,0,2,2,0],["Carreiras Específicas","Auxiliar de Obras Públicas",0,0,0,0,2,0,2,2,0],["Carreiras Específicas","Técnico Superior de Ambiente N1",0,0,0,0,1,0,1,1,0],["Carreiras Específicas","Planificador Fisico N1",0,0,0,0,1,0,1,1,0],["Carreiras Específicas","Técnico Profissional do Ambiente",0,0,0,0,2,0,2,2,0],["Carreiras Específicas","Técnico Profissional Planificador Fisico",0,0,0,0,2,0,2,2,0],["Carreiras Específicas","Técnico do Ambiente",0,0,0,0,1,0,1,1,0],["Carreiras Específicas","Técnico Superior de Agro-Pecuária N1",0,0,0,0,0,10,10,10,0],["Carreiras Específicas","Tecnico Profissional de Agro-Pecuária",0,0,0,0,0,14,14,14,2],["Carreiras Específicas","Técnico Profissional de Planificação Agrária",0,0,0,0,0,20,20,20,12],["Carreiras Específicas","Assistente Técnico de Agro-Pecuária",0,0,0,0,0,5,5,5,0],["Carreiras Específicas","Técnico Superior de Indústria e Comércio",0,0,0,0,0,1,1,1,0],["Carreiras Específicas","Técnico Profissional de Indústria e Comércio",0,0,0,0,0,2,2,2,0],["Carreiras Específicas","Técnico Superior das Pescas N1",0,0,0,0,0,2,2,2,0],["Carreiras Específicas","Técnico Profissional das Pescas",0,0,0,0,0,4,4,4,0],["Carreiras Específicas","Assistente Técnico das Pescas",0,0,0,0,0,3,3,3,0],["Carreiras Específicas","Técnico Superior de Turismo N1",0,0,0,0,0,1,1,1,0],["Carreiras Específicas","Técnico Profissional de Turismo",0,0,0,0,0,2,2,2,0],["Carreiras Específicas","Técnico Superior de Educação Fisica e Desportos",0,0,1,0,0,0,1,1,0],["Carreiras Específicas","Técnico Profissional de Educação Fisica e Desportos",0,0,2,0,0,0,2,2,0],["Carreiras Específicas","Técnico Superior de Acção Social N1",0,0,0,1,0,0,1,1,0],["Carreiras Específicas","Técnico Profissional de Acção Social",0,0,0,2,0,0,2,2,1],["Carreiras Específicas","Agente de Acção Social",0,0,0,2,0,0,2,2,0],["Carreiras Específicas","Agente de Educação de infância",0,0,0,1,0,0,1,1,0],["Carreiras Específicas","Técnico Superior de Transportes, Comunicações e Meteorologias N1",0,0,0,0,1,0,1,1,0],["Carreiras Específicas","Técnico Profissional de Transportes, Comunicações e Meteorologias",0,0,0,0,1,0,1,1,0],["Carreiras Específicas","Técnico Profissional de Recursos Minerais",0,0,0,0,0,3,3,3,0],["Carreiras Específicas","Técnico Profissional de Cultura",0,0,1,0,0,0,1,1,0],["Carreiras Específicas","Técnico Profissional de Administração do Trabalho",0,1,0,0,0,0,1,1,0],["Carreira de Medicina Familiar Comunitária","Especialista Assistente",0,0,0,1,0,0,1,1,0],["Carreira de Médico Hospitalar","Especialista Principal",0,0,0,1,0,0,1,1,0],["Carreira de Médico Hospitalar","Especialista Assistente",0,0,0,1,0,0,1,1,0],["Carreira Médica de Clínica Geral","Médico de Clínica Geral de 1ª",0,0,0,4,0,0,4,4,0],["Carreira Médica de Clínica Geral","Médico de Clínica Geral de 2ª",0,0,0,6,0,0,6,6,0],["Carreira Médico Dentista Geral","Médico Dentista Geral de 2ª",0,0,0,3,0,0,3,3,0],["Carreiras de Inspecção Administrativa","Inspector Superior Administrativo A",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Superior Administrativo B",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Superior Administrativo C",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Superior Administrativo D",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Superior Administrativo E",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Técnico Administrativo A",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Técnico Administrativo B",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Técnico Administrativo C",0,1,0,0,0,0,1,1,0],["Carreiras de Inspecção Administrativa","Inspector Técnico Administrativo E",0,1,0,0,0,0,1,1,0],["Carreira de Regime Especial Não Diferenciada","Técnico Superior de Tecnologias de Informação e Comunicação N1",0,1,2,1,0,0,4,4,0],["Carreira de Regime Especial Não Diferenciada","Técnico Profissional deTecnologias de Informação e Comunicação",0,1,4,0,0,0,5,5,0],["Carreira de Regime Especial Não Diferenciada","Técnico Superior de Extensão Agrária",0,0,0,0,0,3,3,3,0],["Carreira de Regime Especial Não Diferenciada","Técnico Profissional de Extensão Agrária",0,0,0,0,0,5,5,5,0],["Carreira de Regime Especial Não Diferenciada","Especialista da Educação",0,0,6,0,0,0,6,6,0],["Carreira de Regime Especial Não Diferenciada","Instrutor e Técnico Pedagógico N1",0,0,25,0,0,0,25,25,9],["Carreira de Regime Especial Não Diferenciada","Instrutor e Técnico Pedagógico N3",0,0,17,0,0,0,17,17,1],["Carreira de Regime Especial Não Diferenciada","Docente N1",0,0,250,0,0,0,250,250,102],["Carreira de Regime Especial Não Diferenciada","Docente N2",0,0,8,0,0,0,8,8,3],["Carreira de Regime Especial Não Diferenciada","Docente N3",0,0,515,0,0,0,515,515,291],["Carreira de Regime Especial Não Diferenciada","Docente N4",0,0,548,0,0,0,548,548,211],["Carreira de Regime Especial Não Diferenciada","Docente N5",0,0,1,0,0,0,1,1,2],["Carreira de Regime Especial Não Diferenciada","Técnico Superior de Saúde N1",0,0,0,12,0,0,12,12,0],["Carreira de Regime Especial Não Diferenciada","Técnico Especializado de Saúde",0,0,0,4,0,0,4,4,0],["Carreira de Regime Especial Não Diferenciada","Técnico de Saúde",0,0,0,285,0,0,285,285,0],["Carreira de Regime Especial Não Diferenciada","Assistente Técnico de Saúde",0,0,0,16,0,0,16,16,0],["Carreira de Regime Especial Não Diferenciada","Auxiliar Técnico de Saúde",0,0,0,2,0,0,2,2,0]];
  R.quadroPessoal = () => { const q = R.cfg && R.cfg.quadroPessoal; return q && Array.isArray(q.linhas) && q.linhas.length ? q : { ano: 2021, fonte: 'Quadro de Pessoal de Marávia 2021 (horizonte de 10 anos) – embutido', linhas: R.QUADRO_MARAVIA_2021 }; };
  const norma = s => (R.semAcento ? R.semAcento(String(s || '')) : String(s || '')).toLowerCase().replace(/[°º]/g, '').replace(/\s+/g, ' ').trim();
  // a que linha do quadro pertence cada funcionário activo: função de direcção primeiro, depois a carreira
  R.ocupacaoQuadro = function (linhas, funcs) {
    const idx = new Map(linhas.map((l, i) => [norma(l[1]), i])), ocup = linhas.map(() => []), fora = [];
    (funcs || []).forEach(f => {
      let i = idx.get(norma(f.funcao)); if (i == null || !/Direc|Chefia/i.test(linhas[i][0])) i = undefined;
      if (i == null) i = idx.get(norma(f.carreira));
      if (i == null && f.carreira) { const c = norma(f.carreira); const k = linhas.findIndex(l => norma(l[1]).startsWith(c) || c.startsWith(norma(l[1]))); if (k >= 0) i = k; }
      if (i == null) fora.push(f); else ocup[i].push(f);
    });
    return { ocup, fora };
  };
  R.lerQuadroExcel = async function (ficheiro) {
    if (!window.XLSX) throw new Error('Leitor de Excel indisponível.');
    const wb = XLSX.read(new Uint8Array(await ficheiro.arrayBuffer()), { type: 'array' });
    // procura a folha com as colunas por unidade orgânica (GA, SD, SDEJT…); se não houver, usa «Criados/Providos»
    for (const n of wb.SheetNames) {
      const m = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' });
      const h = m.findIndex(r => r.some(c => String(c).trim().toUpperCase() === 'SDEJT'));
      if (h < 0) continue;
      const cab = m[h].map(c => String(c).trim().toUpperCase()), col = k => cab.indexOf(k);
      let grupo = String(m[h][0] || '').trim(); const out = [];
      for (let r = h + 1; r < m.length; r++) {
        const a = String(m[r][0] || '').replace(/\s+/g, ' ').trim(); if (!a) continue;
        const num = k => { const v = m[r][col(k)]; return v === '' || v == null ? NaN : +v; };
        if (isNaN(num('SDEJT'))) { if (!/total/i.test(a) && a.length > 3) grupo = a; continue; }
        if (/total/i.test(a)) continue;
        out.push([grupo, a, num('GA') || 0, num('SD') || 0, num('SDEJT') || 0, num('SDSMAS') || 0, num('SDPI') || 0, num('SDAE') || 0, num('TOTAL') || 0, null, null]);
      }
      if (out.length) return out;
    }
    throw new Error('Não encontrei no Excel uma folha com a coluna «SDEJT» (lugares por unidade orgânica).');
  };
  R.rota('/quadro-pessoal', function (el) {
    const q = R.quadroPessoal(), st = R.estado.quadro = R.estado.quadro || { tudo: false, texto: '' };
    const activos = (R.dados.funcionarios || []).filter(f => R.activo(f));
    const verNomes = R.pode('editar');
    el.innerHTML = R.cabPagina('Quadro do Pessoal', 'Só para consulta: os lugares aprovados para a Educação (coluna SDEJT do quadro do distrito), quantos estão ocupados – contados a partir do efectivo activo –, quantos estão vagos e onde há excesso.',
      `<button class="btn" id="qp-xls">${R.ic('download')} Excel</button>${R.ehMaximo && R.ehMaximo() ? `<button class="btn" id="qp-imp">${R.ic('upload')} Carregar Quadro (Excel)</button>${R.cfg.quadroPessoal ? `<button class="btn" id="qp-repor">${R.ic('rotate-ccw')} Voltar ao Quadro de 2021</button>` : ''}` : ''}`) +
      `<p class="mudo" style="margin:-4px 0 10px">${R.ic('info', 'p')} Fonte: ${R.esc(q.fonte || 'quadro carregado')}${q.ano ? ' · ano ' + R.esc(String(q.ano)) : ''}.</p>
       <div class="cartao"><div class="form"><div class="campo w3"><label>Procurar</label><input id="qp-q" type="search" placeholder="Função ou carreira…" value="${R.esc(st.texto)}"></div>
       <div class="campo w3"><label>Mostrar</label><select id="qp-tudo"><option value="0">Só a Educação (SDEJT)</option><option value="1" ${st.tudo ? 'selected' : ''}>Todo o distrito (consulta)</option></select></div></div></div>
       <div id="qp-kpis" class="grelha g4"></div><div id="qp-res"></div>`;
    const desenhar = () => {
      const linhas = q.linhas.filter(l => st.tudo ? (l[8] || 0) > 0 : (l[4] || 0) > 0);
      const { ocup, fora } = R.ocupacaoQuadro(linhas, activos);
      const t = norma(st.texto);
      const rows = linhas.map((l, i) => { const lug = st.tudo ? l[8] : l[4], oc = st.tudo ? null : ocup[i].length; return { i, grupo: l[0], nome: l[1], lugares: lug, ocupados: oc, vagos: oc == null ? null : Math.max(0, lug - oc), excesso: oc == null ? null : Math.max(0, oc - lug), dc: l[9], dp: l[10] }; })
        .filter(r => !t || norma(r.nome).includes(t) || norma(r.grupo).includes(t));
      const soma = k => rows.reduce((s, r) => s + (r[k] || 0), 0);
      R.$('#qp-kpis').innerHTML = [['Lugares aprovados', soma('lugares'), st.tudo ? 'todo o distrito' : 'Educação (SDEJT)'], ['Ocupados', st.tudo ? '—' : soma('ocupados'), 'pessoal activo'], ['Vagos', st.tudo ? '—' : soma('vagos'), 'lugares por preencher'], ['Em excesso', st.tudo ? '—' : soma('excesso'), 'acima do quadro']]
        .map(([r, v, s]) => `<div class="kpi"><span class="rot">${r}</span><span class="val">${R.num ? R.num(v) : v}</span><span class="sub">${s}</span></div>`).join('');
      const grupos = R.uniq ? R.uniq(rows.map(r => r.grupo)) : [...new Set(rows.map(r => r.grupo))];
      R.$('#qp-res').innerHTML = grupos.map(g => `<div class="cartao"><h3>${R.esc(g || 'Sem grupo')}</h3><div class="tabela-env qp-rolar"><table class="tab"><thead><tr><th>Função / Carreira</th><th class="num">Lugares</th>${st.tudo ? '<th class="num">Providos (distrito)</th>' : '<th class="num">Ocupados</th><th class="num">Vagos</th><th class="num">Excesso</th><th class="num">Distrito: criados / providos</th>'}</tr></thead><tbody>${rows.filter(r => r.grupo === g).map(r => `<tr${verNomes && !st.tudo && r.ocupados ? ` class="clic" data-q="${r.i}"` : ''}><td data-rotulo="Função / Carreira">${R.esc(r.nome)}</td><td class="num" data-rotulo="Lugares">${r.lugares}</td>${st.tudo ? `<td class="num" data-rotulo="Providos (distrito)">${r.dp == null ? '—' : r.dp}</td>` : `<td class="num" data-rotulo="Ocupados">${r.ocupados}</td><td class="num" data-rotulo="Vagos">${r.vagos ? `<span class="etiqueta verde">${r.vagos}</span>` : 0}</td><td class="num" data-rotulo="Excesso">${r.excesso ? `<span class="etiqueta verm">${r.excesso}</span>` : 0}</td><td class="num" data-rotulo="Distrito">${r.dc == null ? '—' : r.dc + ' / ' + r.dp}</td>`}</tr>`).join('')}</tbody></table></div></div>`).join('') +
        (!st.tudo && fora.length ? `<div class="cartao"><h3>${R.ic('alert-triangle', 'p')} Pessoal sem linha correspondente no quadro (${fora.length})</h3><p class="mudo" style="margin-top:0">A carreira ou a função destas pessoas não aparece com o mesmo nome no quadro. Corrija a ficha ou o quadro para a contagem ficar certa.</p>${verNomes ? `<div class="qp-rolar"><ul>${fora.slice(0, 300).map(f => `<li><a href="#/funcionarios/${R.esc(f.id)}">${R.esc(f.nome)}</a> <span class="mudo">${R.esc(f.carreira || '—')}${f.funcao ? ' · ' + R.esc(f.funcao) : ''}</span></li>`).join('')}</ul></div>` : '<p class="mudo">Os nomes só são visíveis a quem tem acesso.</p>'}</div>` : '');
      R.iconizar && R.iconizar(R.$('#qp-res'));
      R.$$('#qp-res [data-q]').forEach(tr => tr.onclick = () => { const i = +tr.dataset.q; const l = ocup[i] || []; R.modal({ titulo: linhas[i][1] + ' – ocupados', largura: 'estreito', corpo: `<ul>${l.map(f => `<li><a href="#/funcionarios/${R.esc(f.id)}">${R.esc(f.nome)}</a></li>`).join('')}</ul>`, botoes: [{ l: 'Fechar', v: null }] }); });
      R._qpRows = rows;
    };
    R.$('#qp-q').oninput = e => { st.texto = e.target.value; desenhar(); };
    R.$('#qp-tudo').onchange = e => { st.tudo = e.target.value === '1'; desenhar(); };
    R.$('#qp-xls').onclick = () => R.exportarExcel('Quadro do Pessoal', [{ nome: 'Quadro do Pessoal', linhas: [['Grupo', 'Função / Carreira', 'Lugares', 'Ocupados', 'Vagos', 'Excesso', 'Distrito: criados', 'Distrito: providos']].concat((R._qpRows || []).map(r => [r.grupo, r.nome, r.lugares, r.ocupados, r.vagos, r.excesso, r.dc, r.dp])) }], { titulo: 'Quadro do Pessoal – ' + (st.tudo ? 'Distrito' : 'Educação (SDEJT)') });
    const imp = R.$('#qp-imp'); if (imp) imp.onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.xlsx,.xls'; i.onchange = async () => { try { const linhas = await R.lerQuadroExcel(i.files[0]); const ano = (String(i.files[0].name).match(/(20\d\d)/) || [])[1] || new Date().getFullYear(); await R.gravarConfig(Object.assign({}, R.cfg, { quadroPessoal: { ano: +ano, fonte: i.files[0].name, carregadoEm: (R.agoraISO ? R.agoraISO() : new Date().toISOString()), linhas } })); R.aviso('Quadro carregado: ' + linhas.length + ' linhas.', 'ok'); R.encaminhar(); } catch (e) { R.aviso(e.message, 'erro'); } }; i.click(); };
    const rep = R.$('#qp-repor'); if (rep) rep.onclick = async () => { const c = Object.assign({}, R.cfg); delete c.quadroPessoal; await R.gravarConfig(c); R.encaminhar(); };
    desenhar();
  });

  /* ---------------- 2.4 Sincronização em quatro separadores fixos ---------------- */
  const SEP_SYNC = [
    ['estado', 'activity', 'Estado', /^(Estado|Coerência|Aparelhos|Conflitos|Utilização do Serviço)/i],
    ['ligacao', 'link', 'Ligação', /^(Ligação|Funcionamento|Chave de Recuperação|Mudar para Outra Conta|Trocar o Segredo|Usar o SGRH|Código)/i],
    ['actualizacoes', 'download', 'Actualizações', /^(Actualizações|Pacote de Instalação|Publicar|Versão Web)/i],
    ['ajuda', 'circle-help', 'Ajuda', /^(Como Funciona|O Que Está|Ajuda|Perguntas)/i]
  ];
  R.envolverRota && R.envolverRota('/sincronizacao', el => {
    if (el.querySelector('#sy-tabs')) return;
    const bar = document.createElement('div'); bar.id = 'sy-tabs'; bar.className = 'separadores cf-tabs'; bar.setAttribute('role', 'tablist');
    bar.innerHTML = SEP_SYNC.map(([k, ic, l]) => `<a data-syt="${k}" role="tab">${R.ic(ic, 'p')} ${l}</a>`).join('');
    const cab = el.querySelector('.cab-pagina'); (cab || el.firstElementChild || el).insertAdjacentElement(cab ? 'afterend' : 'beforebegin', bar);
    R.iconizar && R.iconizar(bar);
    const grupo = c => { const t = ((c.querySelector('h3') || {}).textContent || '').trim(); const g = SEP_SYNC.find(x => x[3].test(t)); return g ? g[0] : 'ligacao'; };
    const aplicar = () => {
      const k = R.estado.syncTab || 'estado';
      bar.querySelectorAll('[data-syt]').forEach(a => { a.classList.toggle('activo', a.dataset.syt === k); a.setAttribute('aria-selected', a.dataset.syt === k); });
      el.querySelectorAll('.cartao').forEach(c => { if (c.parentElement.closest('.cartao')) return; if (!c.dataset.syg) c.dataset.syg = grupo(c); c.style.display = c.dataset.syg === k ? '' : 'none'; });
    };
    bar.querySelectorAll('[data-syt]').forEach(a => a.onclick = () => { R.estado.syncTab = a.dataset.syt; aplicar(); });
    aplicar();
    const ob = new MutationObserver(() => { ob.disconnect(); aplicar(); ob.observe(el, { childList: true, subtree: true }); });
    ob.observe(el, { childList: true, subtree: true });
    const parar = () => { ob.disconnect(); window.removeEventListener('hashchange', parar); }; window.addEventListener('hashchange', parar);
  });
})();

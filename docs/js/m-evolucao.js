/* SGRH-Marávia 2.2 – Evolução do efectivo por ano (histórico desde 2018 e projecção pelas aposentações).
   Autor: Alberto Adélia Manhice
   Histórico: calculado a partir das datas de ingresso e de saída (movimentos que mudam a situação para
   não activa). Os anos em que a base não reflecte a realidade podem ser corrigidos com os números
   oficiais (Configuração › efectivo histórico), que passam a prevalecer. */
'use strict';

R.dataEntrada = f => f.dataIngresso || f.dataPosse || f.dataCarreira || f.dataNomeacao || '';
R.dataSaidaEfectivo = function (f) {
  if (R.activo(f)) return '';
  const saidas = R.TIPOS_MOV.filter(t => t.efeito && t.efeito.situacao && !R.SITUACOES_ACTIVAS.includes(t.efeito.situacao)).map(t => t.t);
  const ms = (R.dados.movimentos || []).filter(m => m.funcionarioId === f.id && saidas.includes(m.tipo) && m.data).map(m => m.data).sort();
  if (ms.length) return ms[ms.length - 1];
  if (f.dataSituacao) return f.dataSituacao;
  if (f.situacao === 'Aposentado' && f.dataNasc) return R.dataAposentacao(f);
  return (f.actualizadoEm || f.criadoEm || R.hoje()).slice(0, 10);
};
R.efectivoEm = function (ano, filtro) {
  const fim = ano + '-12-31';
  return (R.dados.funcionarios || []).filter(f => { if (filtro && !filtro(f)) return false; const e = R.dataEntrada(f); if (e && e > fim) return false; const s = R.dataSaidaEfectivo(f); return !s || s > fim; });
};

R.rota('/evolucao', function (el) {
  const anoAct = new Date().getFullYear();
  const st = R.estado.evo = R.estado.evo || { desde: 2018, ate: anoAct + 10, grupo: 'todos' };
  const filtros = { todos: null, docentes: R.eDocente, naoDocentes: f => !R.eDocente(f), mulheres: f => f.sexo === 'F' };
  const filtro = filtros[st.grupo];
  const hist = R.cfg.efectivoHistorico || {};
  const anosH = []; for (let a = st.desde; a <= anoAct; a++) anosH.push(a);
  const serieH = anosH.map(a => { const calc = R.efectivoEm(a, filtro).length; const of = st.grupo === 'todos' && hist[a] != null && hist[a] !== '' ? +hist[a] : null; return { a, calc, of, n: of != null ? of : calc }; });
  const activos = (R.dados.funcionarios || []).filter(R.activo).filter(f => !filtro || filtro(f));
  const anosP = []; for (let a = anoAct + 1; a <= st.ate; a++) anosP.push(a);
  const aposPorAno = {}; activos.forEach(f => { const d = R.dataAposentacao(f); if (d) { const a = +d.slice(0, 4); aposPorAno[a] = (aposPorAno[a] || 0) + 1; } });
  let restante = activos.length - Object.entries(aposPorAno).filter(([a]) => +a <= anoAct).reduce((s, [, n]) => s + n, 0);
  const serieP = anosP.map(a => { restante -= (aposPorAno[a] || 0); return { a, n: restante, sai: aposPorAno[a] || 0 }; });
  const jaPassaram = Object.entries(aposPorAno).filter(([a]) => +a <= anoAct).reduce((s, [, n]) => s + n, 0);
  const var1 = serieH.length > 1 ? serieH[serieH.length - 1].n - serieH[0].n : 0;
  el.innerHTML = R.cabPagina('Evolução do Efectivo', 'Histórico do número de funcionários por ano e projecção da redução por aposentação (limite de idade), sem contar novas admissões.',
    `<button class="btn" id="ev-xls">${R.ic('file-spreadsheet', 'p')} Excel</button><button class="btn" id="ev-word">${R.ic('file-text', 'p')} Word</button><button class="btn" id="ev-imp">${R.ic('printer', 'p')} Imprimir</button>${R.pode('admin') ? `<button class="btn" id="ev-of">${R.ic('pencil', 'p')} Números Oficiais</button>` : ''}`) +
    `<div class="barra-filtros cartao" style="padding:10px 14px"><label>Desde<input type="number" id="ev-d" value="${st.desde}" min="1975" max="${anoAct}" style="width:90px"></label><label>Projectar até<input type="number" id="ev-a" value="${st.ate}" min="${anoAct + 1}" max="${anoAct + 40}" style="width:90px"></label>
      <label>Grupo<select id="ev-g">${[['todos', 'Todos os funcionários'], ['docentes', 'Docentes'], ['naoDocentes', 'Não docentes'], ['mulheres', 'Mulheres']].map(([k, l]) => `<option value="${k}" ${st.grupo === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
     <div class="grelha g4"><div class="kpi"><span class="ic-kpi">${R.ic('users')}</span><span class="rot">Efectivo actual</span><span class="val">${activos.length}</span></div>
      <div class="kpi"><span class="rot">Variação desde ${st.desde}</span><span class="val">${var1 >= 0 ? '+' : ''}${var1}</span><span class="sub">${serieH[0] ? R.pct(Math.abs(var1), serieH[0].n) : ''}</span></div>
      <div class="kpi ${jaPassaram ? 'alerta' : ''}"><span class="rot">Já no limite de idade</span><span class="val">${jaPassaram}</span><span class="sub">a aguardar aposentação</span></div>
      <div class="kpi"><span class="rot">Em ${st.ate} (sem admissões)</span><span class="val">${serieP.length ? serieP[serieP.length - 1].n : activos.length}</span><span class="sub">${R.pct(activos.length - (serieP.length ? serieP[serieP.length - 1].n : activos.length), activos.length)} de redução</span></div></div>
     <div class="cartao" style="margin-top:16px"><h3>Efectivo por Ano: Histórico e Projecção</h3><div class="graf alto"><canvas id="ev-g1"></canvas></div>${R.fonte('Histórico calculado pelas datas de ingresso e saída' + (Object.keys(hist).length ? ' (anos com número oficial assinalados)' : '') + '; projecção = efectivo actual menos as aposentações por limite de idade (' + (R.cfg.idadeAposentacao || 65) + ' anos).')}</div>
     <div class="grelha g2"><div class="cartao"><h3>Aposentações Previstas por Ano</h3><div class="graf"><canvas id="ev-g2"></canvas></div></div>
      <div class="cartao"><h3>Tabela</h3><div class="tabela-env" style="max-height:340px"><table class="tab"><thead><tr><th>Ano</th><th class="num">Efectivo</th><th class="num">Variação</th><th class="num">Aposentações</th><th>Fonte</th></tr></thead><tbody>
       ${serieH.map((x, i) => `<tr><td>${x.a}</td><td class="num"><b>${x.n}</b></td><td class="num">${i ? (x.n - serieH[i - 1].n >= 0 ? '+' : '') + (x.n - serieH[i - 1].n) : ''}</td><td class="num"></td><td>${x.of != null ? `<span class="etiqueta azul">oficial</span> <small class="mudo">calculado: ${x.calc}</small>` : 'base de dados'}</td></tr>`).join('')}
       ${serieP.map((x, i) => `<tr style="color:var(--tinta-2)"><td>${x.a}</td><td class="num">${x.n}</td><td class="num">-${x.sai}</td><td class="num">${x.sai}</td><td><i>projecção</i></td></tr>`).join('')}</tbody></table></div></div></div>`;
  const C = R.CORES;
  R.grafico(R.$('#ev-g1'), {
    type: 'line', data: {
      labels: anosH.concat(anosP).map(String), datasets: [
        { label: 'Histórico', data: serieH.map(x => x.n).concat(anosP.map(() => null)), borderColor: C[0], backgroundColor: C[0] + '33', fill: true, pointRadius: 4 },
        { label: 'Projecção (aposentações)', data: anosH.map((a, i) => i === anosH.length - 1 ? serieH[i].n : null).concat(serieP.map(x => x.n)), borderColor: C[3], borderDash: [6, 4], pointRadius: 3, fill: false }]
    }, options: { maintainAspectRatio: false, spanGaps: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: false } } },
    ficha: { titulo: 'Efectivo por ano: histórico e projecção', formula: 'Histórico: funcionários com ingresso até 31 de Dezembro de cada ano e sem saída antes dessa data (ou o número oficial, quando registado). Projecção: efectivo do ano anterior menos as aposentações obrigatórias previstas (65 anos – EGFAE, Lei n.º 4/2022 alterada pela Lei n.º 10/2026), sem admissões.', universo: st.grupo ? 'Grupo: ' + st.grupo : 'Todo o pessoal' }
  });
  R.grafico(R.$('#ev-g2'), { type: 'bar', data: { labels: anosP.map(String), datasets: [{ label: 'Aposentações', data: serieP.map(x => x.sai), backgroundColor: C[3] }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } },
    ficha: { titulo: 'Aposentações previstas por ano', formula: 'Funcionários activos que atingem a idade de aposentação obrigatória (65 anos) em cada ano, pela data de nascimento.' } });
  const docEv = modo => R.cabecalhoDoc('EVOLUÇÃO DO EFECTIVO ' + st.desde + '–' + st.ate) + `<table><tr><th>Ano</th><th class="num">Efectivo</th><th class="num">Aposentações</th><th>Fonte</th></tr>${serieH.map(x => `<tr><td>${x.a}</td><td class="num">${x.n}</td><td class="num"></td><td>${x.of != null ? 'Oficial' : 'Base de dados'}</td></tr>`).join('')}${serieP.map(x => `<tr><td>${x.a}</td><td class="num">${x.n}</td><td class="num">${x.sai}</td><td>Projecção</td></tr>`).join('')}</table>` + R.htmlGraficos(el, modo) + `<p class="peq">Situação a ${R.extenso(R.hoje())} · SGRH-Marávia</p>`;
  R.$('#ev-word').onclick = () => R.baixarWord('Evolução do Efectivo ' + R.hoje(), docEv('word'), 'Evolução do Efectivo', { assunto: 'Evolução do efectivo e projecção das aposentações', palavras: 'Evolução do efectivo; Aposentações; RH; SDEJT; Marávia', categoria: 'Planificação de efectivos', fonte: 'Calibri', tamanho: 10.5 });
  R.$('#ev-imp').onclick = () => R.imprimir(docEv('imagem'), 'Evolução do Efectivo');
  R.$('#ev-d').onchange = e => { st.desde = Math.max(1975, Math.min(anoAct, +e.target.value || 2018)); R.encaminhar(); };
  R.$('#ev-a').onchange = e => { st.ate = Math.max(anoAct + 1, Math.min(anoAct + 40, +e.target.value || anoAct + 10)); R.encaminhar(); };
  R.$('#ev-g').onchange = e => { st.grupo = e.target.value; R.encaminhar(); };
  R.$('#ev-xls').onclick = () => R.exportarExcel('Evolucao do Efectivo', [{ nome: 'Evolução', linhas: [['Ano', 'Efectivo', 'Aposentações previstas', 'Fonte']].concat(serieH.map(x => [x.a, x.n, '', x.of != null ? 'Oficial' : 'Base de dados'])).concat(serieP.map(x => [x.a, x.n, x.sai, 'Projecção'])) }], { titulo: 'Evolução do efectivo – histórico e projecção por aposentação', graficos: [['#ev-g1', 'Efectivo por ano: histórico e projecção'], ['#ev-g2', 'Aposentações previstas por ano']].map(([q, t]) => ({ titulo: t, canvas: R.$(q) })).filter(g => g.canvas) });
  const bo = R.$('#ev-of'); if (bo) bo.onclick = async () => {
    const r = await R.modal({ titulo: 'Números Oficiais do Efectivo (31 de Dezembro)', largura: 'estreito', corpo: `<p class="mudo" style="margin-top:0">Preencha só os anos em que tem o número oficial (relatórios anuais, levantamento estatístico). Deixe vazio para usar o cálculo da base.</p><div class="form">${anosH.map(a => `<div class="campo w2"><label>${a}</label><input type="number" min="0" data-ano="${a}" value="${hist[a] != null ? hist[a] : ''}" placeholder="${R.efectivoEm(a).length}"></div>`).join('')}</div>`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { const h = Object.assign({}, hist); m.querySelectorAll('[data-ano]').forEach(i => { if (i.value === '') delete h[i.dataset.ano]; else h[i.dataset.ano] = +i.value; }); const cfg = JSON.parse(JSON.stringify(R.cfg)); cfg.efectivoHistorico = h; if (cfg.integracao) delete cfg.integracao.temToken; await R.gravarConfig(cfg); } }] });
    if (r) R.encaminhar();
  };
});

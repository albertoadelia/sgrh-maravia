/* SGRH-Marávia 2.14.3 – Gestão Financeira (pedidos 39, 40 e 71)
   Gasto com pessoal a partir das folhas guardadas em Remunerações (reservado a quem tem o acesso):
   • por escola/sector e por grupo (docentes, técnicos, apoio, direcção);
   • por ano e mês, com acumulado do ano e comparação com o ano anterior;
   • descontos por tipo; pessoas pagas e média por mês;
   • sai em Excel e em Word. Autor: Alberto Adélia Manhice */
'use strict';
R.rota('/financeiro', function (el) {
  if (!R.pode('remuneracoes')) { el.innerHTML = R.cabPagina('Gestão Financeira', '') + `<div class="caixa-info aviso">${R.ic('lock-keyhole')} Área reservada: os gastos com pessoal só são visíveis para o Administrador máximo e para quem tem o acesso «Remunerações». As contagens gerais aparecem em Relatórios e em Gestão de Salários.</div>`; return; }
  el.innerHTML = R.cabPagina('Gestão Financeira', 'Gasto com pessoal por escola e sector e por grupo de carreiras, por ano e mês com acumulado, comparação com o ano anterior, descontos por tipo, pessoas pagas e média. Os dados vêm das folhas guardadas em Remunerações; os resumos não falham com meses vazios ou folhas incompletas.',
    `<button class="btn prim" id="gf-xls">${R.ic('download')} Excel</button><button class="btn" id="gf-word">${R.ic('file-text')} Word</button>`) +
    `<div id="gf-res"><div class="vazio">${R.ic('loader', 'p roda')} A calcular…</div></div>`;
  const c = R.$('#gf-res');
  const st = R.estado.financeiro = R.estado.financeiro || {};
  const grupoDe = f => { const fam = R.familiaCarreira ? R.familiaCarreira(f.carreira) : (f.carreira || ''); if (/Docente|Instrutor|Professor|Educador/i.test(f.carreira || fam)) return 'Docentes'; if (/Técnico|Inspec/i.test(f.carreira || fam)) return 'Técnicos'; if (/Direc|Chefe|Assessor/i.test(f.funcao || '')) return 'Direcção e chefia'; return 'Apoio e administrativo'; };
  const calc = () => {
    const porF = new Map((R.dados.funcionarios || []).map(f => [f.id, f]));
    const m = {};
    (R.dados.remuneracoes || []).forEach(r => {
      if (!r || !/^\d{4}-\d{2}$/.test(r.mes || '')) return;
      const f = porF.get(r.funcionarioId) || {};
      const ano = r.mes.slice(0, 4), mes = r.mes.slice(5, 7);
      const local = (R.porId('unidades', f.unidadeId) || {}).nome || r.unidadeFolha || '(sem local)';
      const grp = grupoDe(f);
      const o = m[r.mes] = m[r.mes] || { mes: r.mes, ano, n: 0, bruto: 0, desc: 0, banc: 0, liq: 0, local: {}, grupo: {} };
      o.n++; o.bruto += +r.totalAbonos || 0; o.desc += +r.totalDescontos || 0; o.banc += +r.descontosBancarios || 0; o.liq += +r.liquido || 0;
      const lb = o.local[local] = o.local[local] || { n: 0, bruto: 0, liq: 0 }; lb.n++; lb.bruto += +r.totalAbonos || 0; lb.liq += +r.liquido || 0;
      const gb = o.grupo[grp] = o.grupo[grp] || { n: 0, bruto: 0, liq: 0 }; gb.n++; gb.bruto += +r.totalAbonos || 0; gb.liq += +r.liquido || 0;
      (r.descontos || []).forEach(d => { const db = o.descTipo = o.descTipo || {}; const x = db[d.codigo + '|' + d.descricao] = db[d.codigo + '|' + d.descricao] || { k: d.codigo + ' – ' + d.descricao, n: 0, v: 0, b: R.BANCOS_FOLHA.includes(d.codigo) }; x.n++; x.v += +d.valor || 0; });
    });
    return Object.values(m).sort((a, b) => a.mes.localeCompare(b.mes));
  };
  setTimeout(() => {
    const D = calc();
    if (!D.length) { c.innerHTML = '<div class="caixa-info">Ainda não há folhas guardadas. Carregue as subfolhas do e-CAF em <a href="#/folhas">Folhas de Salários</a>.</div>'; return; }
    const anosExistentes = R.uniq(D.map(x => x.ano)).sort();
    const anos = R.uniq(Array.from({ length: new Date().getFullYear() - 2000 + 1 }, (_, i) => String(2000 + i)).concat(anosExistentes)).sort().reverse();
    const ano = st.ano = st.ano || anos[0];
    const anoAnt = String(+ano - 1);
    let doAno = D.filter(x => x.ano === ano), doAnt = D.filter(x => x.ano === anoAnt);
    if (st.periodo === '1') doAno = doAno.filter(x => +x.mes.slice(5, 7) <= 6);
    if (st.periodo === '2') doAno = doAno.filter(x => +x.mes.slice(5, 7) > 6);
    const antMes = m => doAnt.filter(x => x.mes.slice(5, 7) === m).reduce((s, x) => s + x.bruto, 0);
    let acum = 0, acumAnt = 0;
    const lin = doAno.map(x => { acum += x.bruto; const a = antMes(x.mes.slice(5, 7)); acumAnt += a; return { x, a, acum, varAbs: a ? x.bruto - a : null, varPct: a ? 100 * (x.bruto - a) / a : null, acumAnt }; });
    const totB = doAno.reduce((s, x) => s + x.bruto, 0), totA = doAnt.reduce((s, x) => s + x.bruto, 0);
    const nMeses = doAno.length;
    const porLocal = {}, porGrupo = {}, porDesc = {};
    doAno.forEach(x => { Object.entries(x.local).forEach(([k, v]) => { const d = porLocal[k] = porLocal[k] || { n: 0, bruto: 0, liq: 0 }; d.n += v.n; d.bruto += v.bruto; d.liq += v.liq; }); Object.entries(x.grupo).forEach(([k, v]) => { const d = porGrupo[k] = porGrupo[k] || { n: 0, bruto: 0, liq: 0 }; d.n += v.n; d.bruto += v.bruto; d.liq += v.liq; }); Object.entries(x.descTipo || {}).forEach(([k, v]) => { const d = porDesc[k] = porDesc[k] || Object.assign({}, v); d.n += v.n; d.v += v.v; }); });
    const tab = (cols, rows) => `<div class="tabela-env"><table class="tab"><thead><tr>${cols.map(([t, num]) => `<th${num ? ' class="num"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
    c.innerHTML = `<div class="barra-filtros" id="gf-filtros"><label>Ano<select id="gf-ano">${anos.map(a => `<option value="${a}"${a === ano ? ' selected' : ''}>${a}</option>`).join('')}</select></label><label>Período<select id="gf-periodo"><option value="ano"${st.periodo === 'ano' || !st.periodo ? ' selected' : ''}>Ano inteiro</option><option value="1"${st.periodo === '1' ? ' selected' : ''}>Janeiro–Junho</option><option value="2"${st.periodo === '2' ? ' selected' : ''}>Julho–Dezembro</option></select></label></div>
      <div class="grelha g4">
      <div class="kpi"><span class="rot">Gasto bruto de ${ano}</span><span class="val">${R.num(totB)}</span><span class="sub">MT em ${nMeses} mês(es) · média ${nMeses ? R.num(totB / nMeses) : '—'} MT/mês</span></div>
      <div class="kpi"><span class="rot">Pessoas pagas (pagamentos no ano)</span><span class="val">${doAno.reduce((s, x) => s + x.n, 0)}</span><span class="sub">média ${nMeses ? Math.round(doAno.reduce((s, x) => s + x.n, 0) / nMeses) : '—'} por mês</span></div>
      <div class="kpi"><span class="rot">Descontos totais</span><span class="val">${R.num(doAno.reduce((s, x) => s + x.desc, 0))}</span><span class="sub">MT · bancários ${R.num(doAno.reduce((s, x) => s + x.banc, 0))}</span></div>
      <div class="kpi"><span class="rot">Variação vs. ${anoAnt}</span><span class="val">${totA ? R.num(totB - totA) : '—'}</span><span class="sub">${totA ? R.num(100 * (totB - totA) / totA, 1) + '% do bruto de ' + anoAnt : 'sem folhas em ' + anoAnt}</span></div></div>
      <div class="cartao" style="margin-top:14px"><h3>Mês a Mês, com Acumulado e Comparação com ${anoAnt}</h3>
      ${tab([['Mês', 0], ['Pessoas pagas', 1], ['Bruto (MT)', 1], ['Acumulado do ano (MT)', 1], ['Bruto em ' + anoAnt + ' (MT)', 1], ['Variação', 1], ['Líquido (MT)', 1]], lin.map(({ x, a, acum, varAbs, varPct }) => `<tr><td>${R.esc(R.mesExtenso(x.mes))}</td><td class="num">${x.n}</td><td class="num">${R.num(x.bruto, 2)}</td><td class="num">${R.num(acum, 2)}</td><td class="num">${a ? R.num(a, 2) : '—'}</td><td class="num">${varAbs == null ? '—' : `<span class="etiqueta ${varAbs > 0 ? 'verm' : 'verde'}">${varAbs > 0 ? '+' : ''}${R.num(varAbs)} MT (${R.num(varPct, 1)}%)</span>`}</td><td class="num">${R.num(x.liq, 2)}</td></tr>`).join('') + `<tr class="total"><td>Total</td><td class="num">${doAno.reduce((s, x) => s + x.n, 0)}</td><td class="num">${R.num(totB, 2)}</td><td class="num">${R.num(acum, 2)}</td><td class="num">${totA ? R.num(totA, 2) : '—'}</td><td class="num">${totA ? R.num(totB - totA, 2) : '—'}</td><td class="num">${R.num(doAno.reduce((s, x) => s + x.liq, 0), 2)}</td></tr>`)}
      <p class="mudo">Ano anterior sem folhas guardadas em algum mês: esses meses mostram «—» e a comparação soma só os meses existentes nos dois anos.</p></div>
      <div class="grelha g2" style="margin-top:14px">
      <div class="cartao"><h3>Gasto por Escola e Sector (${ano})</h3>${tab([['Escola / Sector', 0], ['Pagamentos', 1], ['Bruto (MT)', 1], ['Líquido (MT)', 1], ['% do bruto', 1]], Object.entries(porLocal).sort((a, b) => b[1].bruto - a[1].bruto).map(([k, v]) => `<tr><td>${R.esc(k)}</td><td class="num">${v.n}</td><td class="num">${R.num(v.bruto, 2)}</td><td class="num">${R.num(v.liq, 2)}</td><td class="num">${R.pct(v.bruto, totB)}</td></tr>`).join(''))}</div>
      <div class="cartao"><h3>Gasto por Grupo (${ano})</h3>${tab([['Grupo', 0], ['Pagamentos', 1], ['Bruto (MT)', 1], ['Líquido (MT)', 1], ['% do bruto', 1]], Object.entries(porGrupo).sort((a, b) => b[1].bruto - a[1].bruto).map(([k, v]) => `<tr><td>${R.esc(k)}</td><td class="num">${v.n}</td><td class="num">${R.num(v.bruto, 2)}</td><td class="num">${R.num(v.liq, 2)}</td><td class="num">${R.pct(v.bruto, totB)}</td></tr>`).join(''))}</div></div>
      <div class="cartao" style="margin-top:14px"><h3>Descontos por Tipo (${ano})</h3>${tab([['Código – Desconto', 0], ['Natureza', 0], ['Pagamentos', 1], ['Total (MT)', 1], ['% do bruto', 1]], Object.entries(porDesc).sort((a, b) => b[1].v - a[1].v).map(([k, v]) => `<tr><td>${R.esc(v.k)}</td><td>${v.b ? '<span class="etiqueta azul">bancário / crédito</span>' : '<span class="etiqueta">legal / social</span>'}</td><td class="num">${v.n}</td><td class="num">${R.num(v.v, 2)}</td><td class="num">${R.pct(v.v, totB)}</td></tr>`).join(''))}</div>`;
    R.iconizar(c);
    R.$('#gf-ano').onchange = e => { st.ano = e.target.value; R.encaminhar(); };
    R.$('#gf-periodo').onchange = e => { st.periodo = e.target.value; R.encaminhar(); };
    R.$('#gf-xls').onclick = () => {
      const linhas = [['Mês', 'Pessoas pagas', 'Bruto (MT)', 'Acumulado (MT)', 'Bruto ' + anoAnt + ' (MT)', 'Variação (MT)', 'Variação (%)', 'Líquido (MT)']].concat(lin.map(({ x, a, acum, varAbs, varPct }) => [R.mesExtenso(x.mes), x.n, Math.round(x.bruto * 100) / 100, Math.round(acum * 100) / 100, a ? Math.round(a * 100) / 100 : '', varAbs == null ? '' : Math.round(varAbs * 100) / 100, varPct == null ? '' : Math.round(varPct * 10) / 10, Math.round(x.liq * 100) / 100]));
      const loc = [['Escola / Sector', 'Pagamentos', 'Bruto (MT)', 'Líquido (MT)', '% do bruto']].concat(Object.entries(porLocal).sort((a, b) => b[1].bruto - a[1].bruto).map(([k, v]) => [k, v.n, Math.round(v.bruto * 100) / 100, Math.round(v.liq * 100) / 100, Math.round(100 * v.bruto / totB * 10) / 10]));
      const grp = [['Grupo', 'Pagamentos', 'Bruto (MT)', 'Líquido (MT)', '% do bruto']].concat(Object.entries(porGrupo).sort((a, b) => b[1].bruto - a[1].bruto).map(([k, v]) => [k, v.n, Math.round(v.bruto * 100) / 100, Math.round(v.liq * 100) / 100, Math.round(100 * v.bruto / totB * 10) / 10]));
      const dsc = [['Código – Desconto', 'Natureza', 'Pagamentos', 'Total (MT)', '% do bruto']].concat(Object.entries(porDesc).sort((a, b) => b[1].v - a[1].v).map(([k, v]) => [v.k, v.b ? 'Bancário / crédito' : 'Legal / social', v.n, Math.round(v.v * 100) / 100, Math.round(100 * v.v / totB * 10) / 10]));
      R.exportarExcel('Gestao financeira ' + ano, [
        { nome: 'Mês a Mês', linhas: linhas.concat([['Total', doAno.reduce((s, x) => s + x.n, 0), Math.round(totB * 100) / 100, Math.round(acum * 100) / 100, totA ? Math.round(totA * 100) / 100 : '', totA ? Math.round((totB - totA) * 100) / 100 : '', totA ? Math.round(1000 * (totB - totA) / totA) / 10 : '', Math.round(doAno.reduce((s, x) => s + x.liq, 0) * 100) / 100]]) },
        { nome: 'Por Escola e Sector', linhas: loc },
        { nome: 'Por Grupo', linhas: grp },
        { nome: 'Descontos por Tipo', linhas: dsc },
        { nome: 'Notas', linhas: [['Gestão Financeira (pedidos 39, 40 e 71)'], ['Ano', ano], ['Meses com folha guardada', String(nMeses)], ['Meses em ' + anoAnt, doAnt.length ? doAnt.map(x => x.mes).join(', ') : 'nenhum'], ['Gerado em', R.agoraISO()]] }
      ], { titulo: 'Gestão Financeira – gasto com pessoal ' + ano });
    };
    R.$('#gf-word').onclick = async () => {
      const html = `<h1>Gestão Financeira – Gasto com Pessoal (${ano})</h1><p>Relatório do gasto com pessoal do SDEJT de Marávia a partir das folhas de salários guardadas em Remunerações. Elaborado em ${R.extenso(R.hoje())}.</p>
        <h2>Resumo do Ano</h2><table><tr><th>Indicador</th><th class="num">Valor</th></tr><tr><td>Meses com folha guardada</td><td class="num">${nMeses}</td></tr><tr><td>Gasto bruto (MT)</td><td class="num">${R.num(totB, 2)}</td></tr><tr><td>Total líquido pago (MT)</td><td class="num">${R.num(doAno.reduce((s, x) => s + x.liq, 0), 2)}</td></tr><tr><td>Descontos totais (MT)</td><td class="num">${R.num(doAno.reduce((s, x) => s + x.desc, 0), 2)}</td></tr><tr><td>Bruto médio por mês (MT)</td><td class="num">${nMeses ? R.num(totB / nMeses, 2) : '—'}</td></tr><tr><td>Comparação com ${anoAnt} (MT)</td><td class="num">${totA ? R.num(totB - totA, 2) + ' (' + R.num(100 * (totB - totA) / totA, 1) + '%)' : 'sem folhas em ' + anoAnt}</td></tr></table>
        <h2>Mês a Mês</h2><table><tr><th>Mês</th><th class="num">Pessoas pagas</th><th class="num">Bruto (MT)</th><th class="num">Acumulado (MT)</th><th class="num">Bruto em ${anoAnt}</th></tr>${lin.map(({ x, a, acum }) => `<tr><td>${R.esc(R.mesExtenso(x.mes))}</td><td class="num">${x.n}</td><td class="num">${R.num(x.bruto, 2)}</td><td class="num">${R.num(acum, 2)}</td><td class="num">${a ? R.num(a, 2) : '—'}</td></tr>`).join('')}</table>
        <h2>Por Grupo</h2><table><tr><th>Grupo</th><th class="num">Bruto (MT)</th><th class="num">% do bruto</th></tr>${Object.entries(porGrupo).sort((a, b) => b[1].bruto - a[1].bruto).map(([k, v]) => `<tr><td>${R.esc(k)}</td><td class="num">${R.num(v.bruto, 2)}</td><td class="num">${R.pct(v.bruto, totB)}</td></tr>`).join('')}</table>
        <h2>Por Escola e Sector</h2><table><tr><th>Escola / Sector</th><th class="num">Bruto (MT)</th><th class="num">% do bruto</th></tr>${Object.entries(porLocal).sort((a, b) => b[1].bruto - a[1].bruto).map(([k, v]) => `<tr><td>${R.esc(k)}</td><td class="num">${R.num(v.bruto, 2)}</td><td class="num">${R.pct(v.bruto, totB)}</td></tr>`).join('')}</table>
        <h2>Descontos por Tipo</h2><table><tr><th>Código – Desconto</th><th>Natureza</th><th class="num">Total (MT)</th></tr>${Object.entries(porDesc).sort((a, b) => b[1].v - a[1].v).slice(0, 20).map(([k, v]) => `<tr><td>${R.esc(v.k)}</td><td>${v.b ? 'Bancário / crédito' : 'Legal / social'}</td><td class="num">${R.num(v.v, 2)}</td></tr>`).join('')}</table>
        <p class="mudo">Documento reservado (Remunerações). Os valores vêm das folhas do e-CAF guardadas no programa; confirmação pela Contabilidade.</p>`;
      const blob = await R.htmlParaDocx(html, { titulo: 'Gestão Financeira ' + ano, assunto: 'Gasto com pessoal – ' + ano, palavras: 'gestão financeira; remunerações; gasto com pessoal; SDEJT Marávia', categoria: 'Remunerações (reservado)' });
      R.baixar('Gestao-Financeira-' + ano + '.docx', blob, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      R.aviso('Documento em Word preparado.', 'ok');
    };
  }, 30);
});

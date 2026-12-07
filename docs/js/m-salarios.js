/* SGRH-Marávia 2.14.3 – Gestão de Salários (pedido 88)
   Página própria do menu Administração, ligada às Folhas de Salários (e-CAF): compara dois ANOS
   mês a mês com a variação em valor e em percentagem, conta as pessoas pagas por mês, por ano e a
   média, assinala os meses em falta e as folhas que não conferem, desenha a evolução e sai em Excel
   do ano com a comparação. Resumos robustos: não falham com meses vazios, folhas incompletas ou
   orgânicos sem nome (o servidor agrega por mês e orgânico, sem nomes). Autor: Alberto Adélia Manhice */
'use strict';
R.rota('/salarios', function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">Área reservada à equipa de Recursos Humanos.</div>'; return; }
  el.innerHTML = R.cabPagina('Gestão de Salários', 'Comparação por anos, mês a mês, com a variação em valor e em percentagem; pessoas pagas por mês e no ano com a média; meses em falta assinalados; folhas que não conferem; evolução em gráfico e Excel do ano. Os dados vêm das folhas carregadas em Folhas de Salários (e-CAF) – totais agregados, sem nomes.',
    `<a class="btn" href="#/folhas">${R.ic('banknote')} Carregar Folhas</a><button class="btn prim" id="sa-xls">${R.ic('download')} Excel do Ano</button>`) +
    `<div id="sa-res"><div class="vazio">${R.ic('loader', 'p roda')} A calcular os resumos…</div></div>`;
  const c = R.$('#sa-res');
  const st = R.estado.salarios = R.estado.salarios || {};
  R.api('/api/folhas/resumo', { daPagina: true }).then(l => {
    if (!l || !l.length) {
      c.innerHTML = `<div class="caixa-info">Ainda não há meses guardados. Carregue as subfolhas do e-CAF em <a href="#/folhas">Folhas de Salários</a> e aplique-as às fichas (com o acesso «Remunerações»); cada mês fica guardado e passa a aparecer aqui.</div>`;
      return;
    }
    // agregação robusta por mês (vários orgânicos somam-se; meses vazios simplesmente não existem)
    const porMes = {};
    l.forEach(x => {
      if (!x || !x.mes || !/^\d{4}-\d{2}$/.test(x.mes)) return;
      const m = porMes[x.mes] = porMes[x.mes] || { mes: x.mes, n: 0, bruto: 0, descontos: 0, bancarios: 0, liquido: 0, naoConferem: 0, organicos: 0 };
      m.n += +x.n || 0; m.bruto += +x.bruto || 0; m.descontos += +x.descontos || 0; m.bancarios += +x.bancarios || 0; m.liquido += +x.liquido || 0; m.naoConferem += +x.naoConferem || 0; m.organicos++;
    });
    const anos = R.uniq(Object.keys(porMes).map(m => m.slice(0, 4))).sort().reverse();
    const anoB = st.anoB = st.anoB || anos[0];
    const anoA = st.anoA = st.anoA || (anos.includes(String(+anoB - 1)) ? String(+anoB - 1) : anos[1] || '');
    const varAbs = (a, b) => (a == null || b == null) ? null : a - b;
    const varPct = (a, b) => (a == null || b == null || b === 0) ? null : 100 * (a - b) / b;
    const varTxt = (v, pct, invertido) => {
      if (v == null) return '<span class="mudo">—</span>';
      const sobe = v > 0, cor = v === 0 ? 'azul' : (sobe !== !!invertido ? 'verm' : 'verde');
      return `<span class="etiqueta ${cor}">${sobe ? '+' : ''}${R.num(v, 0)}${pct ? ' (' + (pct >= 0 ? '+' : '') + R.num(pct, 1) + '%)' : ''}</span>`;
    };
    const linhaMes = mes => {
      const b = porMes[anoB + '-' + mes], a = anoA ? porMes[anoA + '-' + mes] : null;
      return { mes, b, a };
    };
    /* 2.14.8 (revisão): o mês «13» do e-CAF (Subsídio de Natal) entra como linha própria,
       com nome claro — aparecia «undefined» nas tabelas e nos gráficos. */
    const nomeMes = m => m === '13' ? '13.º Salário' : (R.MESES[+m - 1] || m);
    const meses = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].concat(porMes[anoB + '-13'] || (anoA && porMes[anoA + '-13']) ? ['13'] : []);
    const linhas = meses.map(linhaMes);
    const totB = Object.keys(porMes).filter(m => m.startsWith(anoB)).reduce((s, m) => s + porMes[m].bruto, 0);
    const totA = anoA ? Object.keys(porMes).filter(m => m.startsWith(anoA)).reduce((s, m) => s + porMes[m].bruto, 0) : null;
    const nAnoB = R.uniq(Object.keys(porMes).filter(m => m.startsWith(anoB)).map(m => m.slice(5, 7))).length;
    const nAnoA = anoA ? R.uniq(Object.keys(porMes).filter(m => m.startsWith(anoA)).map(m => m.slice(5, 7))).length : 0;
    const pagasAnoB = linhas.reduce((s, x) => s + (x.b ? x.b.n : 0), 0);
    const pagasAnoA = anoA ? linhas.reduce((s, x) => s + (x.a ? x.a.n : 0), 0) : 0;
    const mediaB = nAnoB ? Math.round(pagasAnoB / nAnoB) : null, mediaA = nAnoA ? Math.round(pagasAnoA / nAnoA) : null;
    const emFaltaB = meses.filter(m => !porMes[anoB + '-' + m]);
    const emFaltaA = anoA ? meses.filter(m => !porMes[anoA + '-' + m]) : [];
    const naoConf = l.filter(x => x.naoConferem > 0);
    const tdNum = v => `<td class="num">${v == null ? '<span class="mudo">—</span>' : R.num(v, 2)}</td>`;
    c.innerHTML = `<div class="grelha g4">
      <div class="kpi"><span class="rot">Bruto de ${anoB} (${nAnoB} mês(es))</span><span class="val">${R.num(totB, 0)}</span><span class="sub">MT · média mensal ${nAnoB ? R.num(totB / nAnoB, 0) : '—'}</span></div>
      <div class="kpi"><span class="rot">Bruto de ${anoA || '—'} (${nAnoA} mês(es))</span><span class="val">${totA == null ? '—' : R.num(totA, 0)}</span><span class="sub">MT · comparação mês a mês ao lado</span></div>
      <div class="kpi"><span class="rot">Variação do bruto ${anoA ? anoA + ' → ' + anoB : ''}</span><span class="val" style="font-size:24px">${varTxt(varAbs(totB, totA), varPct(totB, totA))}</span><span class="sub">valor e percentagem (meses em ambos os anos)</span></div>
      <div class="kpi ${naoConf.length ? 'perigo' : ''}"><span class="rot">Folhas que não conferem</span><span class="val">${naoConf.reduce((s, x) => s + x.naoConferem, 0)}</span><span class="sub">${naoConf.length ? 'nos meses ' + naoConf.map(x => x.mes).join(', ') : 'tudo conferido até agora'}</span></div></div>
      <div class="cartao" style="margin-top:14px"><h3>Comparação por Anos, Mês a Mês</h3>
      <div class="barra-filtros"><label>Ano A<select id="sa-a">${anos.map(a => `<option ${a === anoA ? 'selected' : ''}>${a}</option>`).join('')}<option value="" ${!anoA ? 'selected' : ''}>(sem comparação)</option></select></label><label>Ano B<select id="sa-b">${anos.map(a => `<option ${a === anoB ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div>
      <div class="tabela-env"><table class="tab"><thead><tr><th rowspan="2">Mês</th><th colspan="4" style="text-align:center">${anoB}</th><th colspan="4" style="text-align:center">${anoA || '—'}</th><th colspan="2" rowspan="2" style="text-align:center">Variação do bruto</th></tr>
      <tr><th class="num">Pessoas pagas</th><th class="num">Bruto (MT)</th><th class="num">Líquido (MT)</th><th class="num">Não conferem</th><th class="num">Pessoas pagas</th><th class="num">Bruto (MT)</th><th class="num">Líquido (MT)</th><th class="num">Não conferem</th></tr></thead><tbody>
      ${linhas.map(x => `<tr ${!x.b ? 'style="opacity:.72"' : ''}><td>${nomeMes(x.mes)}${x.b ? '' : ' <span class="etiqueta lar">em falta</span>'}${x.b && x.b.organicos > 1 ? ` <span class="etiqueta azul">${x.b.organicos} orgânicos</span>` : ''}</td>
        ${tdNum(x.b ? x.b.n : null)}${tdNum(x.b ? x.b.bruto : null)}${tdNum(x.b ? x.b.liquido : null)}${tdNum(x.b ? x.b.naoConferem : null)}
        ${tdNum(x.a ? x.a.n : null)}${tdNum(x.a ? x.a.bruto : null)}${tdNum(x.a ? x.a.liquido : null)}${tdNum(x.a ? x.a.naoConferem : null)}
        <td>${varTxt(x.b && x.a ? Math.round(x.b.bruto - x.a.bruto) : null, x.b && x.a && x.a.bruto ? Math.round(1000 * (x.b.bruto - x.a.bruto) / x.a.bruto) / 10 : null)}</td>
        <td>${varTxt(x.b && x.a ? Math.round(x.b.liquido - x.a.liquido) : null, x.b && x.a && x.a.liquido ? Math.round(1000 * (x.b.liquido - x.a.liquido) / x.a.liquido) / 10 : null)}</td></tr>`).join('')}
      <tr class="total"><td>Total e média de pessoas pagas</td><td class="num">${pagasAnoB}<br><small>media ${mediaB == null ? '—' : mediaB}</small></td>${tdNum(totB)}${tdNum(Object.keys(porMes).filter(m => m.startsWith(anoB)).reduce((s, m) => s + porMes[m].liquido, 0))}${tdNum(l.reduce((s, x) => s + (x.b ? x.b.naoConferem : 0), 0))}</td>
      <td class="num">${anoA ? pagasAnoA : ''}<br><small>${anoA ? 'media ' + (mediaA == null ? '—' : mediaA) : ''}</small></td>${tdNum(totA)}${tdNum(anoA ? Object.keys(porMes).filter(m => m.startsWith(anoA)).reduce((s, m) => s + porMes[m].liquido, 0) : null)}${tdNum(anoA ? l.reduce((s, x) => s + (x.a ? x.a.naoConferem : 0), 0) : null)}</td>
      <td>${anoA ? varTxt(Math.round(totB - totA), totA ? Math.round(1000 * (totB - totA) / totA) / 10 : null) : '<span class="mudo">—</span>'}</td><td>${anoA ? varTxt(Math.round(Object.keys(porMes).filter(m => m.startsWith(anoB)).reduce((s, m) => s + porMes[m].liquido, 0) - Object.keys(porMes).filter(m => m.startsWith(anoA)).reduce((s, m) => s + porMes[m].liquido, 0)), null) : '<span class="mudo">—</span>'}</td></tr></tbody></table></div>
      ${emFaltaB.length ? `<p class="mudo">Meses sem folha guardada em ${anoB}: <b>${emFaltaB.map(m => R.MESES[+m - 1]).join(', ')}</b>. ${anoA && emFaltaA.length ? `Em ${anoA}: ${emFaltaA.map(m => R.MESES[+m - 1]).join(', ')}.` : ''}</p>` : `<p class="mudo">Os 12 meses de ${anoB} estão guardados. ✔</p>`}</div>
      <div class="grelha g2" style="margin-top:14px">
      <div class="cartao"><h3>Evolução do Bruto por Mês (${[anoA, anoB].filter(Boolean).join(' × ')})</h3><div class="graf alto"><canvas id="sa-g"></canvas></div></div>
      <div class="cartao"><h3>Pessoas Pagas por Mês (${anoB})</h3><div class="graf alto"><canvas id="sa-g2"></canvas></div></div></div>`;
    R.iconizar(c);
    R.grafico(R.$('#sa-g'), { type: 'bar', data: { labels: meses.map(m => m === '13' ? '13.º' : R.MESES[+m - 1].slice(0, 3)), datasets: [anoA ? { label: anoA, data: meses.map(m => porMes[anoA + '-' + m] ? Math.round(porMes[anoA + '-' + m].bruto) : null), backgroundColor: R.CORES[1], borderRadius: 4 } : null, { label: anoB, data: meses.map(m => porMes[anoB + '-' + m] ? Math.round(porMes[anoB + '-' + m].bruto) : null), backgroundColor: R.CORES[0], borderRadius: 4 }].filter(Boolean) }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } } });
    R.grafico(R.$('#sa-g2'), { type: 'line', data: { labels: meses.map(m => m === '13' ? '13.º' : R.MESES[+m - 1].slice(0, 3)), datasets: [{ label: 'Pessoas pagas em ' + anoB, data: meses.map(m => porMes[anoB + '-' + m] ? porMes[anoB + '-' + m].n : null), borderColor: R.CORES[0], backgroundColor: R.CORES[0] + '22', tension: .3, spanGaps: true }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } });
    const trocar = () => { st.anoA = R.$('#sa-a').value || null; st.anoB = R.$('#sa-b').value; R.encaminhar(); };
    R.$('#sa-a').onchange = trocar; R.$('#sa-b').onchange = trocar;
    R.$('#sa-xls').onclick = () => {
      const cab = ['Mês', 'Pessoas pagas ' + anoB, 'Bruto ' + anoB + ' (MT)', 'Descontos ' + anoB + ' (MT)', 'Líquido ' + anoB + ' (MT)', 'Não conferem ' + anoB];
      if (anoA) cab.push('Pessoas pagas ' + anoA, 'Bruto ' + anoA + ' (MT)', 'Líquido ' + anoA + ' (MT)', 'Variação do bruto (MT)', 'Variação do bruto (%)');
      const lin = [cab].concat(meses.map(m => { const b = porMes[anoB + '-' + m], a = anoA ? porMes[anoA + '-' + m] : null;
        const r = [R.MESES[+m - 1] + (b ? '' : ' (em falta)'), b ? b.n : '', b ? Math.round(b.bruto * 100) / 100 : '', b ? Math.round(b.descontos * 100) / 100 : '', b ? Math.round(b.liquido * 100) / 100 : '', b ? b.naoConferem : ''];
        if (anoA) r.push(a ? a.n : '', a ? Math.round(a.bruto * 100) / 100 : '', a ? Math.round(a.liquido * 100) / 100 : '', a && b ? Math.round((b.bruto - a.bruto) * 100) / 100 : '', a && b && a.bruto ? Math.round(1000 * (b.bruto - a.bruto) / a.bruto) / 10 : '');
        return r; }));
      const totL = [anoB + ' – Total', pagasAnoB, Math.round(totB * 100) / 100, Math.round(Object.keys(porMes).filter(m => m.startsWith(anoB)).reduce((s, m) => s + porMes[m].descontos, 0) * 100) / 100, Math.round(Object.keys(porMes).filter(m => m.startsWith(anoB)).reduce((s, m) => s + porMes[m].liquido, 0) * 100) / 100, l.reduce((s, x) => s + (x.mes.startsWith(anoB) ? x.naoConferem : 0), 0)];
      if (anoA) totL.push(pagasAnoA, Math.round(totA * 100) / 100, Math.round(Object.keys(porMes).filter(m => m.startsWith(anoA)).reduce((s, m) => s + porMes[m].liquido, 0) * 100) / 100, Math.round((totB - totA) * 100) / 100, totA ? Math.round(1000 * (totB - totA) / totA) / 10 : '');
      const org = [ ['Orgânico (mês ' + anoB + ')', 'Unidade', 'Pessoas', 'Bruto (MT)', 'Líquido (MT)', 'Não conferem'] ].concat(l.filter(x => x.mes.startsWith(anoB)).map(x => [x.mes, x.organico || '(sem código)', x.unidade || '', x.n, Math.round((x.bruto || 0) * 100) / 100, Math.round((x.liquido || 0) * 100) / 100, x.naoConferem]));
      R.exportarExcel('Gestao de salarios ' + anoB, [
        { nome: 'Comparação por Anos', linhas: lin.concat([totL]) },
        { nome: 'Por Orgânico', linhas: org },
        { nome: 'Notas', linhas: [['Relatório de Gestão de Salários (pedido 88)'], ['Ano comparado', anoB + (anoA ? ' com ' + anoA : '')], ['Meses em falta em ' + anoB, emFaltaB.join(', ') || 'nenhum'], ['Folhas que não conferem', String(l.filter(x => x.mes.startsWith(anoB)).reduce((s, x) => s + x.naoConferem, 0))], ['Gerado em', R.agoraISO()]] }
      ], { titulo: 'Gestão de Salários – comparação por anos, mês a mês' });
    };
  }).catch(e => { c.innerHTML = `<div class="caixa-info perigo">${R.esc(e.message || e)}</div>`; });
});

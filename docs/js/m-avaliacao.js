/* SGRH-Marávia – Avaliação do Desempenho (SAD – Decreto n.º 69/2026, de 6 de Novembro) */
'use strict';

R.rota('/avaliacao', function (el) {
  const anoAct = new Date().getFullYear();
  const st = R.estado.filtroAv = R.estado.filtroAv || { ano: String(anoAct - (new Date().getMonth() < 3 ? 1 : 0)), un: '', estado: '', cat: '' };
  const fs = R.dados.funcionarios.filter(R.activo).filter(f => !st.un || f.unidadeId === st.un).filter(f => !st.cat || R.categoriaSAD(f) === st.cat);
  const avAno = R.dados.avaliacoes.filter(a => String(a.ano) === st.ano);
  const porF = {}; avAno.forEach(a => porF[a.funcionarioId] = a);
  const estadoDe = f => { const a = porF[f.id]; if (!a) return 'Sem ficha'; if (a.dataHomologacao) return 'Homologada'; if (a.final !== '' && a.final != null) return 'Classificada'; if (a.s1 !== '' && a.s1 != null) return 'Avaliação intermédia'; return 'Plano individual'; };
  const linhas = fs.map(f => ({ id: f.id, f, a: porF[f.id], estado: estadoDe(f) })).filter(l => !st.estado || l.estado === st.estado);
  const dist = {}; R.CLASSIF.forEach(c => dist[c.n] = 0);
  avAno.forEach(a => { if (a.final !== '' && a.final != null) { const c = R.classificar(+a.final); if (c) dist[c.n]++; } });
  const nClass = Object.values(dist).reduce((a, b) => a + b, 0);
  el.innerHTML = R.cabPagina('Avaliação do Desempenho (SAD)', 'Regulamento do Subsistema de Avaliação do Desempenho – Decreto n.º 69/2026: planificação, acompanhamento, avaliação intermédia semestral, classificação final (0–20) e homologação.',
    `${R.pode('editar') ? '<button class="btn" id="criar-lote">＋ Criar Fichas em Falta</button>' : ''}<button class="btn" id="rel-sad">📑 Relatório Consolidado (Anonimizado)</button><button class="btn" id="info-sad">ℹ Regras do SAD</button>${R.pode('admin') ? '<button class="btn" id="mod-ano">Modelos por Ano</button>' : ''}`) +
    `<div class="grelha g4">${['Plano individual', 'Avaliação intermédia', 'Classificada', 'Homologada'].map(e => `<div class="kpi"><span class="rot">${e}</span><span class="val">${fs.filter(f => estadoDe(f) === e).length}</span><span class="sub">de ${fs.length} funcionários</span></div>`).join('')}</div>
    <div class="grelha g3" style="margin-top:16px"><div class="cartao" style="grid-column:span 2"><div class="barra-filtros">
      <label>Ano avaliado<select id="v-ano">${Array.from({ length: 8 }, (_, i) => anoAct + 1 - i).map(a => `<option>${a}</option>`).join('')}</select></label>
      <label>Local<select id="v-un" style="max-width:220px"><option value="">Todos</option>${R.ordenarPor(R.dados.unidades, u => u.nome).map(u => `<option value="${u.id}">${R.esc(u.nome)}</option>`).join('')}</select></label>
      <label>Ficha<select id="v-cat"><option value="">Todas</option>${Object.entries(R.SAD).map(([k, v]) => `<option value="${k}">${v.nome}</option>`).join('')}</select></label>
      <label>Estado<select id="v-estado"><option value="">Todos</option>${['Sem ficha', 'Plano individual', 'Avaliação intermédia', 'Classificada', 'Homologada'].map(e => `<option>${e}</option>`).join('')}</select></label></div><div id="t-av"></div></div>
      <div class="cartao"><h3>Distribuição das classificações ${st.ano}</h3><div class="graf"><canvas id="g-sad"></canvas></div><p class="mudo">${nClass} classificações finais registadas. Os dados são apresentados de forma anonimizada (art. 19, al. h).</p>
      <h3 style="margin-top:14px">Prazos (arts. 9, 13, 15 e 17)</h3><table class="simples">${R.prazosAnuais(+st.ano + 1).concat(R.prazosAnuais(+st.ano)).filter(p => p.d.startsWith(String(+st.ano + 1)) && p.d < (+st.ano + 1) + '-04-01' || (p.d.startsWith(st.ano) && p.d > st.ano + '-06')).sort((a, b) => a.d.localeCompare(b.d)).map(p => `<tr><td>${R.fd(p.d)}</td><td>${R.esc(p.t)}</td></tr>`).join('')}</table></div></div>`;
  R.$('#v-ano').value = st.ano; R.$('#v-un').value = st.un; R.$('#v-cat').value = st.cat; R.$('#v-estado').value = st.estado;
  ['ano', 'un', 'cat', 'estado'].forEach(k => R.$('#v-' + k).onchange = e => { st[k] = e.target.value; R.encaminhar(); });
  R.tabela(R.$('#t-av'), {
    linhas, nomeExport: 'SAD ' + st.ano, ord: 0, cols: [{ l: 'Funcionário', v: l => l.f.nome, f: l => `<b>${R.esc(l.f.nome)}</b><br><small>${R.esc(l.f.carreira || '')} · ${R.esc(R.local(l.f))}</small>` }, { l: 'Ficha', v: l => l.a ? (R.nomeCurtoModelo ? R.nomeCurtoModelo(l.a.categoria) : l.a.categoria) : ({ direccao: 'Direcção/Chefia', tecnico: 'Técnico/Adm.', apoio: 'Apoio', docente: 'Docente' })[R.categoriaSAD(l.f)] || '' }, { l: 'I sem.', num: true, v: l => l.a && l.a.s1 !== '' ? +l.a.s1 : '', f: l => l.a && l.a.s1 !== '' && l.a.s1 != null ? R.num(+l.a.s1, 2) : '' }, { l: 'II sem.', num: true, v: l => l.a && l.a.s2 !== '' ? +l.a.s2 : '', f: l => l.a && l.a.s2 !== '' && l.a.s2 != null ? R.num(+l.a.s2, 2) : '' }, { l: 'Final', num: true, v: l => l.a && l.a.final !== '' ? +l.a.final : '', f: l => { if (!l.a || l.a.final === '' || l.a.final == null) return ''; const c = R.classificar(+l.a.final); return `<b>${R.num(+l.a.final, 2)}</b> <span class="etiqueta ${c.cls}">${c.n}</span>`; } }, { l: 'Estado', k: 'estado', f: l => `<span class="etiqueta ${l.estado === 'Homologada' ? 'verde' : l.estado === 'Sem ficha' ? 'cinza' : 'lar'}">${l.estado}</span>` }],
    aoClicar: async id => { const l = linhas.find(x => x.id === id); if (l.a) R.irPara('#/avaliacao/' + l.a.id); else if (R.pode('editar')) R.novaAvaliacao(id, st.ano); }
  });
  R.grafico(R.$('#g-sad'), { type: 'bar', data: { labels: Object.keys(dist), datasets: [{ data: Object.values(dist), backgroundColor: ['#136148', '#2a9d8f', '#1f5fa8', '#b86200', '#b3261e'] }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { precision: 0 } } } } });
  const cl = R.$('#criar-lote');
  if (cl) cl.onclick = async () => {
    const falta = fs.filter(f => !porF[f.id]);
    if (!falta.length) return R.aviso('Todos os funcionários filtrados já têm ficha para ' + st.ano + '.');
    if (!await R.confirmar(`Criar ${falta.length} fichas de avaliação para ${st.ano} (Plano Individual de Actividades)?`)) return;
    await R.gravar('avaliacoes', falta.map(f => R.fichaSADNova(f, st.ano)));
    R.encaminhar();
  };
  R.$('#rel-sad').onclick = () => R.relatorioSAD(st.ano);
  R.$('#info-sad').onclick = () => R.modal({ titulo: 'Regras do SAD – Decreto N.º 69/2026', largura: 'largo', corpo: R.htmlRegrasSAD() });
  const bma = R.$('#mod-ano'); if (bma) bma.onclick = () => R.configurarModelosAno();
});

R.htmlRegrasSAD = () => `<p><b>Periodicidade:</b> avaliação anual do ano civil anterior; é avaliado quem exerceu funções pelo menos 6 meses (art. 5–6).</p>
 <p><b>Fases:</b> Planificação (Plano Individual de Actividades, 1 de Novembro a 15 de Dezembro do ano anterior) → Gestão do desempenho (acompanhamento, avaliação intermédia de 30 de Junho a 15 de Julho e de 31 de Dezembro a 15 de Janeiro) → Classificação final até 28 de Fevereiro → Homologação até 31 de Março (arts. 8–17).</p>
 <p><b>Classificação final</b> = média aritmética das avaliações intermédias, numa escala de 0 a 20: <span class="etiqueta verde">Excelente 19–20</span> <span class="etiqueta verde">Muito Bom 17–18</span> <span class="etiqueta azul">Bom 14–16</span> <span class="etiqueta lar">Regular 10–13</span> <span class="etiqueta verm">Mau 0–9</span> (art. 15). Período inferior a um ano: soma ponderada dos grupos (art. 16, n.º 3).</p>
 <table class="simples"><tr><th>Ficha</th><th>Grupo I</th><th>Grupo II</th><th>Grupo III</th></tr>${Object.values(R.SAD).map(s => `<tr><td>${s.nome}</td>${[0, 1, 2].map(i => s.grupos[i] ? `<td><b>${Math.round(s.grupos[i].peso * 100)}%</b> – ${s.grupos[i].c.length} critérios</td>` : '<td>–</td>').join('')}</tr>`).join('')}</table>
 <p>Pontuação de cada grupo = média dos critérios × peso; classificação = soma dos grupos.</p>
 <p><b>Homologação</b> a nível distrital: Administrador Distrital, Secretário Permanente Distrital, Chefe do Posto Administrativo, Chefe de Localidade (art. 17). Dispensada quando a entidade competente é também avaliador.</p>
 <p><b>Efeitos na carreira</b> (Decreto n.º 36/2025): progressão exige ≥ Bom nos últimos 2 anos; promoção ≥ Muito Bom nos últimos 3 anos; mudança de carreira ≥ Bom nos últimos 2 anos.</p>`;

R.fichaSADNova = (f, ano) => ({ funcionarioId: f.id, funcionarioNome: f.nome, ano: +ano, categoria: R.categoriaSAD(f), unidadeId: f.unidadeId, carreira: f.carreira, pontos: { s1: {}, s2: {} }, plano: [], s1: '', s2: '', final: '' });
R.novaAvaliacao = async function (fid, ano) {
  const f = R.porId('funcionarios', fid);
  ano = ano || (new Date().getFullYear() - (new Date().getMonth() < 3 ? 1 : 0));
  const ex = R.dados.avaliacoes.find(a => a.funcionarioId === fid && String(a.ano) === String(ano));
  if (ex) return R.irPara('#/avaliacao/' + ex.id);
  const r = await R.gravar('avaliacoes', R.fichaSADNova(f, ano), true);
  R.irPara('#/avaliacao/' + r.id);
};
R.abrirAvaliacao = id => R.irPara('#/avaliacao/' + id);

R.rota('/avaliacao/:id', function (el, id) {
  const a = JSON.parse(JSON.stringify(R.porId('avaliacoes', id) || null));
  if (!a) { el.innerHTML = '<div class="vazio">Ficha não encontrada.</div>'; return; }
  const f = R.porId('funcionarios', a.funcionarioId) || { nome: a.funcionarioNome };
  a.pontos = a.pontos || { s1: {}, s2: {} }; a.plano = a.plano || [];
  const pode = R.pode('editar');
  const faltas = R.dados.ausencias.filter(x => x.funcionarioId === f.id && (x.inicio || '').startsWith(a.ano));
  const nFaltas = faltas.filter(x => /Falta/.test(x.tipo)).reduce((s, x) => s + (+x.dias || 0), 0), nAtrasos = faltas.filter(x => x.tipo === 'Atraso').length;
  const calcular = () => {
    const c1 = R.calcSAD(a.categoria, a.pontos.s1), c2 = R.calcSAD(a.categoria, a.pontos.s2);
    const tem1 = Object.values(a.pontos.s1).some(v => v !== '' && v != null), tem2 = Object.values(a.pontos.s2).some(v => v !== '' && v != null);
    a.s1 = tem1 ? c1.total : ''; a.s2 = tem2 ? c2.total : '';
    a.final = tem1 && tem2 ? Math.round((c1.total + c2.total) / 2 * 100) / 100 : (a.periodoInferior && (tem1 || tem2) ? (tem2 ? c2.total : c1.total) : '');
    if ((R.SAD[a.categoria] || {}).anual || a.soAnual) { a.s2 = ''; a.final = tem1 ? c1.total : (a.historico && a.final !== '' ? a.final : ''); }
    const cl = a.final !== '' ? R.classificar(a.final) : null;
    const set = (sel, v) => { const e = el.querySelector(sel); if (e) e.innerHTML = v; };
    set('#k-s1', tem1 ? R.num(c1.total, 2) : '–'); set('#k-s2', tem2 ? R.num(c2.total, 2) : '–');
    set('#k-fin', a.final !== '' ? R.num(a.final, 2) : '–'); set('#k-cl', cl ? `<span class="etiqueta ${cl.cls}">${cl.n}</span>` : 'média das avaliações intermédias');
    c1.grupos.forEach((g, gi) => { set(`[data-g1="${gi}"]`, tem1 ? R.num(g.pond, 2) : ''); set(`[data-g2="${gi}"]`, tem2 ? R.num(c2.grupos[gi].pond, 2) : ''); });
    el.querySelectorAll('[data-med]').forEach(e => { const k = e.dataset.med, v1 = a.pontos.s1[k], v2 = a.pontos.s2[k]; e.textContent = (v1 !== '' && v1 != null && v2 !== '' && v2 != null) ? R.num((+v1 + +v2) / 2, 1) : ''; });
  };
  const desenhar = () => {
    const def0 = R.SAD[a.categoria] || R.SAD.tecnico; const def = a.soAnual && !def0.anual ? Object.assign({}, def0, { anual: true, soAnual: true }) : def0;
    const anterior = R.dados.avaliacoes.find(x => x.funcionarioId === a.funcionarioId && +x.ano === +a.ano - 1);
    const scans = (R.dados.anexos || []).filter(x => x.funcionarioId === a.funcionarioId && ((x.categoria === 'Ficha de avaliação' && String(x.ano || '') === String(a.ano)) || x.id === a.anexoOrigem));
    // 2.20.0: o título e o cartão dizem o MODELO da ficha (anual, três períodos ou semestral)
    const info = R.infoModeloFicha ? R.infoModeloFicha(a.categoria) : { curto: def0.nome, periodo: def.anual ? 'Anual' : 'Semestral' };
    const suspeita = R.fichaNoModeloErrado ? R.fichaNoModeloErrado(a, f) : null;
    el.innerHTML = `<div class="cab-pagina ${def.anual ? 'sad-anual' : ''}"><div class="tit"><a href="#/avaliacao" class="mudo" style="text-decoration:none">‹ Avaliação do desempenho</a><h1>Ficha de Avaliação ${R.esc(info.curto)} – ${a.ano}</h1><p>${R.esc(f.nome)} · ${R.esc(f.carreira || '')} · ${R.esc(R.local(f))}</p></div>
     <div class="accoes"><button class="btn" id="imp-av">🖨 Imprimir Ficha</button>${pode && anterior && anterior.pontos ? '<button class="btn" id="ant-av">↺ Copiar do Ano Anterior</button>' : ''}${pode && scans.length ? `<button class="btn" id="refazer-av" title="Apaga as notas, comentários e datas lidas e lê a ficha anexada de novo">${R.ic('rotate-ccw', 'p')} Limpar e Refazer a Leitura</button>` : ''}${pode ? '<label class="btn" style="cursor:pointer">📎 Anexar ficha digitalizada<input type="file" id="scan-av" accept=".pdf,image/*" hidden></label><button class="btn perigo" id="del-av">Eliminar</button><button class="btn prim" id="grv-av">💾 Gravar</button>' : ''}</div></div>
     ${suspeita ? `<div class="caixa-info aviso" id="av-suspeita">${R.ic('alert-triangle', 'p')} <b>Modelo da ficha a rever.</b> ${R.esc(suspeita.razao)}${pode ? ` <button type="button" class="btn peq prim" id="av-corrigir" style="margin-left:6px">Passar para ${R.esc(suspeita.curto)}</button>` : ''}</div>` : ''}
     ${anterior && anterior.final !== '' && anterior.final != null ? `<div class="caixa-info">Classificação obtida no ano anterior (${anterior.ano}): <b>${R.num(+anterior.final, 2)}</b> – ${(R.classificar(+anterior.final) || {}).n || ''}.</div>` : ''}
     ${scans.length ? `<div class="caixa-info">${R.ic('paperclip', 'p')} Fichas digitalizadas: ${scans.map(x => `<a href="#" data-ver-scan="${R.esc(x.id)}">${R.esc(x.nomeOriginal || x.nome || x.descricao || 'ficha')}</a>${x.id === a.anexoOrigem ? ' <span class="etiqueta verde">origem dos valores</span>' : ''} <small class="mudo">(${R.esc(String(x.criadoEm || '').replace('T', ' ').slice(0, 16))})</small>${pode ? ` <button class="btn peq" data-ler-scan="${R.esc(x.id)}">${R.ic('scan-text', 'p')} Ler a ficha</button>` : ''}`).join(' · ')}</div>` : ''}
     ${a.anexoOrigem && !scans.some(x => x.id === a.anexoOrigem) && R.porId('anexos', a.anexoOrigem) ? `<div class="caixa-info">Valores lidos da ficha <a href="#" data-ver-scan="${R.esc(a.anexoOrigem)}">${R.esc(R.porId('anexos', a.anexoOrigem).nomeOriginal || 'anexada')}</a>.</div>` : ''}
     <div class="grelha g4 ${def.anual ? 'sad-anual' : ''}"><div class="kpi"><span class="rot">${def.anual ? 'Pontuação anual' : 'I semestre'}</span><span class="val" id="k-s1"></span></div><div class="kpi so-semestral"><span class="rot">II semestre</span><span class="val" id="k-s2"></span></div>
      <div class="kpi"><span class="rot">Classificação final</span><span class="val" id="k-fin"></span><span class="sub" id="k-cl"></span></div>
      <div class="kpi"><span class="rot">Assiduidade registada ${a.ano}</span><span class="val" style="font-size:20px">${nFaltas} faltas · ${nAtrasos} atrasos</span><span class="sub">sugestão: assiduidade ${R.sugestaoAssiduidade(nFaltas)} · pontualidade ${R.sugestaoPontualidade(nAtrasos)}</span></div></div>
     <div class="cartao" style="margin-top:16px"><div class="form">
      <div class="campo w4"><label>Modelo da ficha</label><select id="av-cat" ${pode ? '' : 'disabled'}>${R.opcoesModeloFicha ? R.opcoesModeloFicha(a.categoria) : Object.entries(R.SAD).map(([k, v]) => `<option value="${k}" ${k === a.categoria ? 'selected' : ''}>${v.nome}</option>`).join('')}</select><small class="mudo" id="av-cat-info">${R.esc(info.periodo || '')}${info.fonte ? ' · ' + R.esc(info.fonte) : ''}</small></div>
      <div class="campo w2"><label>Avaliador (superior hierárquico directo)</label><input id="av-avaliador" value="${R.esc(a.avaliador || '')}"></div>
      <div class="campo w2"><label>Função do avaliador</label><input id="av-funcAval" value="${R.esc(a.funcaoAvaliador || '')}"></div>
      <div class="campo w2"><label>Data da notificação ao avaliado</label><input type="date" id="av-notif" value="${R.esc(a.dataNotificacao || '')}"></div>
      <div class="campo chk w2"><input type="checkbox" id="av-inf" ${a.periodoInferior ? 'checked' : ''}><label for="av-inf">Período de avaliação inferior a um ano (art. 16, n.º 3)</label></div>
      ${def0.anual ? '' : `<div class="campo chk w2"><input type="checkbox" id="av-anual" ${a.soAnual ? 'checked' : ''} ${pode ? '' : 'disabled'}><label for="av-anual">Só avaliação anual (ficha preenchida uma vez no ano, sem semestres)</label></div>`}</div></div>
     <div class="cartao"><h3>Plano Individual de Actividades e acompanhamento (arts. 9 e 11)</h3>
      <table class="simples" id="plano"><tr><th>Actividade</th><th>Meta / indicador</th><th>Prazo</th><th>Estado</th><th>Prazo cumprido</th><th>Qualidade</th><th></th></tr>
      ${a.plano.map((p, i) => `<tr data-i="${i}"><td><input data-p="actividade" value="${R.esc(p.actividade || '')}"></td><td><input data-p="meta" value="${R.esc(p.meta || '')}"></td><td><input type="date" data-p="prazo" value="${R.esc(p.prazo || '')}"></td><td><select data-p="estado">${['', 'Concluída', 'Em curso', 'Por realizar'].map(o => `<option ${o === p.estado ? 'selected' : ''}>${o}</option>`).join('')}</select></td><td><select data-p="noPrazo">${['', 'Dentro do prazo', 'Fora do prazo'].map(o => `<option ${o === p.noPrazo ? 'selected' : ''}>${o}</option>`).join('')}</select></td><td><select data-p="qualidade">${['', 'Excelente', 'Muito boa', 'Boa', 'Regular', 'Má'].map(o => `<option ${o === p.qualidade ? 'selected' : ''}>${o}</option>`).join('')}</select></td><td>${pode ? `<button class="btn peq perigo" data-rm="${i}">✕</button>` : ''}</td></tr>`).join('')}</table>
      ${pode ? '<button class="btn peq" id="add-plano" style="margin-top:8px">＋ Actividade</button>' : ''}</div>
     <div class="cartao ${def.anual ? 'sad-anual' : ''}"><h3>Pontuação por critério (0 a 20)${def.anual ? ' – classificação anual' : ''}</h3><p class="mudo" style="margin-top:0">Atribua um valor dentro do intervalo correspondente à descrição do desempenho: Excelente 19–20 · Muito Bom 17–18 · Bom 14–16 · Regular 10–13 · Mau 0–9.</p>
      ${def.grupos.map((g, gi) => `<div class="sad-grupo"><h4>Grupo ${g.g}: ${g.t} – ${Math.round(g.peso * 100)}%</h4>
       <div class="sad-crit" style="font-weight:600;color:var(--tinta-3);font-size:12px"><span>Critério</span><span style="text-align:center">${def.anual ? 'Pontuação' : 'I semestre'}</span><span style="text-align:center">II semestre</span><span style="text-align:center">Média</span></div>
       ${g.c.map((c, ci) => { const k = gi + '-' + ci; const v1 = a.pontos.s1[k], v2 = a.pontos.s2[k]; return `<div class="sad-crit"><span>${String.fromCharCode(97 + def.grupos.slice(0, gi).reduce((s, x) => s + x.c.length, 0) + ci)}) ${R.esc(c)}</span><input type="number" min="0" max="20" step="0.5" data-s="s1" data-c="${k}" value="${v1 ?? ''}" ${pode ? '' : 'readonly'}><input type="number" min="0" max="20" step="0.5" data-s="s2" data-c="${k}" value="${v2 ?? ''}" ${pode ? '' : 'readonly'}><span style="text-align:center" data-med="${k}"></span></div>`; }).join('')}
       <div class="sad-crit" style="font-weight:600"><span>Classificação do Grupo ${g.g} (${def.anual ? 'soma/' + g.c.length : 'média'} × ${String(g.peso).replace('.', ',')})</span><span style="text-align:center" data-g1="${gi}"></span><span style="text-align:center" data-g2="${gi}"></span><span></span></div></div>`).join('')}</div>
     <div class="grelha g2"><div class="cartao"><h3>Comentários e Desenvolvimento</h3><div class="form">
       ${[['comAval1', 'Comentários gerais do avaliador – I semestre'], ['comAvd1', 'Comentários do avaliado – I semestre'], ['comAval2', 'Comentários gerais do avaliador – II semestre'], ['comAvd2', 'Comentários do avaliado – II semestre'], ['reconhecimento', 'Reconhecimento do desempenho (verbal ou escrito, art. 12)'], ['necessidadesFormacao', 'Necessidades de formação e desenvolvimento (art. 14)'], ['recomendacoes', 'Recomendações para melhoria (art. 13)']].map(([k, l]) => `<div class="campo w6"><label>${l}</label><textarea data-t="${k}" rows="2" ${pode ? '' : 'readonly'}>${R.esc(a[k] || '')}</textarea></div>`).join('')}</div></div>
      <div class="cartao"><h3>Assinaturas, Homologação e Reclamação</h3>
       ${a.nomeAvaliadoLido && R.nomesParecidos && !R.nomesParecidos(a.nomeAvaliadoLido, f.nome) ? `<div class="caixa-info aviso">${R.ic('alert-triangle', 'p')} O nome escrito na folha («${R.esc(a.nomeAvaliadoLido)}») não parece o de ${R.esc(f.nome)}. Confirme que a ficha é desta pessoa.</div>` : ''}
       <div class="tabela-env"><table class="simples assin-tab"><thead><tr><th>Quem</th><th>Nome (como está na folha)</th><th>Data da assinatura</th></tr></thead><tbody>
        <tr><td><b>Avaliado</b></td><td><input data-t="nomeAvaliadoLido" value="${R.esc(a.nomeAvaliadoLido || '')}" placeholder="${R.esc(f.nome || '')}"></td><td><input type="date" data-t="dataAssAvaliado" value="${R.esc(String(a.dataAssAvaliado || '').slice(0, 10))}"></td></tr>
        <tr><td><b>Avaliador</b></td><td><input data-t="avaliadorAss" value="${R.esc(a.avaliador || '')}" placeholder="o mesmo do cartão acima" disabled title="Altere no campo «Avaliador» acima"></td><td><input type="date" data-t="dataAssAvaliador" value="${R.esc(String(a.dataAssAvaliador || '').slice(0, 10))}"></td></tr>
        <tr><td><b>Quem homologa</b></td><td><input data-t="nomeHomologador" value="${R.esc(a.nomeHomologador || '')}" placeholder="nome de quem homologou"></td><td><input type="date" data-t="dataHomologacao" value="${R.esc(String(a.dataHomologacao || '').slice(0, 10))}"></td></tr></tbody></table></div>
       <div class="form">
       <div class="campo w3"><label>Cargo de quem homologa</label><input data-t="entidadeHomologacao" list="ent-hom" value="${R.esc(a.entidadeHomologacao || '')}"><datalist id="ent-hom"><option>Administrador Distrital</option><option>Secretário Permanente Distrital</option><option>Director do Serviço Distrital</option></datalist></div>
       <div class="campo w3"><label>Homologação</label><div class="mudo" style="padding-top:8px">${a.dataHomologacao ? 'Homologada em ' + R.esc(R.fd(String(a.dataHomologacao).slice(0, 10))) : 'Até 31 de Março do ano seguinte'}</div></div>
       <div class="campo w6"><label>Reclamação ou recurso (art. 18)</label><textarea data-t="reclamacao" rows="2">${R.esc(a.reclamacao || '')}</textarea></div>
       <div class="campo w3"><label>Decisão da reclamação</label><input data-t="decisaoReclamacao" value="${R.esc(a.decisaoReclamacao || '')}"></div></div>
       <p class="mudo">O processo de avaliação tem carácter confidencial (art. 4, al. j). As avaliações são arquivadas no processo individual (art. 19, al. e).</p></div></div>`;
    // eventos
    el.querySelectorAll('input[data-s]').forEach(i => i.onchange = () => { let v = i.value === '' ? '' : Math.max(0, Math.min(20, +i.value)); if (v !== '' && String(v) !== i.value) i.value = v; a.pontos[i.dataset.s][i.dataset.c] = v; calcular(); });
    calcular();
    // 2.20.0: mudar o modelo de uma ficha CONVERTE as notas (R.converterFicha): os critérios com o mesmo
    // sentido passam; de semestral para anual usa-se a média dos dois semestres. Nada se perde: o modelo
    // e as notas anteriores ficam em «modeloAnterior» até gravar outra vez.
    const mudarModelo = async (para) => {
      if (para === a.categoria) return;
      lerResto();
      if (para === 'docente200') {
        if (!await R.confirmar('A folha de 200 pontos (Docente 2002) tem outra escala (opções por indicador, três períodos): as notas actuais não passam. A ficha abre no editor próprio dessa folha. Continuar?', 'Mudar para Docente 2002')) { cat.value = a.categoria; return; }
        return R.editarFicha200(f, a.ano, Object.assign({}, a, { categoria: 'docente200', modeloAnterior: { categoria: a.categoria, pontos: a.pontos } }));
      }
      const temNotas = ['s1', 's2'].some(p => Object.values(a.pontos[p] || {}).some(v => v !== '' && v != null));
      if (temNotas && R.converterFicha) {
        const prev = R.converterFicha(JSON.parse(JSON.stringify(a)), para);
        if (!await R.confirmar(`Mudar de <b>${R.esc(R.nomeCurtoModelo(a.categoria))}</b> para <b>${R.esc(R.nomeCurtoModelo(para))}</b>: ${prev.passaram} nota(s) passam para o novo modelo${prev.media ? ' (média dos dois semestres)' : ''}; ${prev.ficaram} critério(s) ficam por preencher (nunca a 0). Continuar?`, 'Mudar o modelo da ficha')) { cat.value = a.categoria; return; }
        R.converterFicha(a, para);
      } else { a.categoria = para; a.pontos = { s1: {}, s2: {} }; }
      desenhar(); R.aviso('Modelo mudado. Reveja as notas e carregue em «Gravar».', 'ok');
    };
    const cat = R.$('#av-cat'); cat.onchange = () => mudarModelo(cat.value);
    const corr = R.$('#av-corrigir'); if (corr && suspeita) corr.onclick = () => { cat.value = suspeita.cat; mudarModelo(suspeita.cat); };
    // 2.20.0: «Limpar e refazer» – apaga o que foi lido da folha e lê de novo (a ficha anexada fica)
    const rf = R.$('#refazer-av'); if (rf) rf.onclick = async () => {
      let alvo = scans.find(x => x.id === a.anexoOrigem) || (scans.length === 1 ? scans[0] : null);
      if (!alvo) {
        const esc = await R.modal({ titulo: 'Que Ficha Ler de Novo?', largura: 'estreito', corpo: `<p style="margin-top:0">Há ${scans.length} fichas anexadas a ${a.ano}. Escolha a que vai ser lida.</p>${scans.map((x, i) => `<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="radio" name="rf-x" value="${R.esc(x.id)}" ${i ? '' : 'checked'} style="width:auto;min-width:0"> ${R.esc(x.nomeOriginal || x.descricao || 'ficha')} <small class="mudo">${R.esc(String(x.criadoEm || '').slice(0, 10))}</small></label>`).join('')}`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Continuar', cls: 'prim', acc: m => (m.querySelector('input[name=rf-x]:checked') || {}).value }] });
        if (!esc || esc === true) return; alvo = scans.find(x => x.id === esc);
      }
      if (!alvo || !await R.confirmar(`Apagar as notas, os comentários, as datas e os nomes lidos da ficha de ${a.ano} e ler <b>${R.esc(alvo.nomeOriginal || 'a ficha anexada')}</b> de novo? A ficha anexada não é apagada; nada fica gravado até carregar em «Gravar».`, 'Limpar e refazer a leitura', 'perigo', 'Limpar e Ler de Novo')) return;
      lerResto(); if (R.limparLeituraFicha) R.limparLeituraFicha(a); else { a.pontos = { s1: {}, s2: {} }; a.s1 = a.s2 = a.final = ''; }
      desenhar();
      const b = el.querySelector(`[data-ler-scan="${CSS.escape(alvo.id)}"]`); if (b) b.click();
    };
    R.$('#av-inf').onchange = e => { lerResto(); a.periodoInferior = e.target.checked; desenhar(); };
    const an1 = R.$('#av-anual'); if (an1) an1.onchange = e => { lerResto(); a.soAnual = e.target.checked; if (a.soAnual) a.pontos.s2 = {}; desenhar(); };
    el.querySelectorAll('#plano [data-p]').forEach(i => i.onchange = () => { a.plano[+i.closest('tr').dataset.i][i.dataset.p] = i.value; });
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { lerResto(); a.plano.splice(+b.dataset.rm, 1); desenhar(); });
    const ap = R.$('#add-plano'); if (ap) ap.onclick = () => { lerResto(); a.plano.push({}); desenhar(); };
    const g = R.$('#grv-av'); if (g) g.onclick = async () => { lerResto(); await R.gravar('avaliacoes', a); R.encaminhar(); };
    const an = R.$('#ant-av'); if (an) an.onclick = async () => { if (!await R.confirmar('Copiar as pontuações e o plano do ano ' + anterior.ano + ' como ponto de partida? Os valores actuais serão substituídos.')) return; lerResto(); if (anterior.categoria === a.categoria) a.pontos = JSON.parse(JSON.stringify(anterior.pontos || { s1: {}, s2: {} })); a.plano = JSON.parse(JSON.stringify(anterior.plano || [])).map(p => Object.assign(p, { estado: '', noPrazo: '', qualidade: '' })); desenhar(); R.aviso('Copiado. Reveja e grave.'); };
    const sc = R.$('#scan-av'); if (sc) sc.onchange = async () => { const fic = sc.files[0]; if (!fic) return; try { const d = await R.enviarFicheiro('/api/anexos/' + a.funcionarioId, { ficheiro: fic, categoria: 'Ficha de avaliação', descricao: 'Ficha de avaliação ' + a.ano, ano: a.ano }); R.dados.anexos.push(d); R.reindexar('anexos'); R.aviso('Ficha digitalizada anexada.', 'ok'); lerResto(); desenhar(); } catch (e) { R.erro(e); } };
    // 2.14 – D-3/D-4: a ficha digitalizada abre no visualizador interno e pode ser lida (notas e comentários)
    el.querySelectorAll('[data-ver-scan]').forEach(l => l.onclick = e => { e.preventDefault(); const x = R.porId('anexos', l.dataset.verScan); if (x) R.verFicheiro('/anexos/' + x.ficheiro, x.nomeOriginal || 'Ficha digitalizada', x.mime); });
    el.querySelectorAll('[data-ler-scan]').forEach(b => b.onclick = async () => {
      const x = R.porId('anexos', b.dataset.lerScan); if (!x) return;
      lerResto();
      try {
        const r = await R.lerFichaAnexada({ anexo: x, categoria: a.categoria, ano: a.ano, soAnual: !!a.soAnual });
        if (!r) return;
        // 2.20.0: folha trocada → as notas passam para o modelo certo da carreira (como na extracção em lote)
        const escF = R._ultimaEscolhaFicha || {};
        if (escF.converterPara && r.categoria && escF.converterPara !== r.categoria && R.converterPontos) {
          ['s1', 's2'].forEach(p => { if (r.notas[p]) r.notas[p] = R.converterPontos(r.categoria, escF.converterPara, r.notas[p]).pontos; });
          r.categoria = escF.converterPara;
        }
        if (r.categoria === 'docente200') { R.aviso('Esta folha é a de 200 pontos (Docente 2002): abra-a no editor próprio («Folha antiga (200 pontos)» no separador Avaliações do funcionário).', 'aviso'); return; }
        if (r.categoria !== a.categoria) { a.categoria = r.categoria; a.pontos = { s1: {}, s2: {} }; }
        ['s1', 's2'].forEach(p => { if (r.notas[p]) Object.assign(a.pontos[p], r.notas[p]); });
        Object.entries(r.campos).forEach(([k, v]) => { if (v && k !== '_duvidas') a[k] = v; });
        a.anexoOrigem = x.id; a.lidoDaFichaEm = r.lidoEm || R.agoraISO();
        desenhar(); R.aviso('Valores lidos da ficha. Reveja-os e carregue em «Gravar».', 'ok');
      } catch (e) { R.erro(e); }
    });
    const d = R.$('#del-av'); if (d) d.onclick = async () => { if (await R.confirmar('Eliminar esta ficha de avaliação?')) { await R.eliminar('avaliacoes', a.id); R.irPara('#/avaliacao'); } };
    R.$('#imp-av').onclick = () => { lerResto(); R.imprimirSAD(a, f); };
  };
  const lerResto = () => {
    a.avaliador = (R.$('#av-avaliador') || {}).value || a.avaliador || ''; a.funcaoAvaliador = (R.$('#av-funcAval') || {}).value || a.funcaoAvaliador || ''; a.dataNotificacao = (R.$('#av-notif') || {}).value || '';
    el.querySelectorAll('[data-t]').forEach(t => { if (!t.disabled) a[t.dataset.t] = t.value; });
    el.querySelectorAll('#plano tr[data-i]').forEach(tr => tr.querySelectorAll('[data-p]').forEach(i => a.plano[+tr.dataset.i][i.dataset.p] = i.value));
  };
  desenhar();
});

R.imprimirSAD = function (a, f) {
  const def = R.SAD[a.categoria] || R.SAD.tecnico; const c1 = R.calcSAD(a.categoria, a.pontos.s1), c2 = R.calcSAD(a.categoria, a.pontos.s2);
  const cl = a.final !== '' && a.final != null ? R.classificar(+a.final) : null; let letra = 0;
  R.imprimir(R.cabecalhoDoc('FICHA INDIVIDUAL DE AVALIAÇÃO DO DESEMPENHO – ' + a.ano) + `
   <p style="text-align:center" class="peq">${R.esc(def.nome)} – Decreto n.º 69/2026, de 6 de Novembro (SAD)</p>
   <table><tr><th>Avaliado</th><td>${R.esc(f.nome)}</td><th>Carreira / nível</th><td>${R.esc(f.carreira || '')} ${R.nivelEsc(f)}</td></tr><tr><th>Função</th><td>${R.esc(f.funcao || '')}</td><th>Local de trabalho</th><td>${R.esc(R.local(f))}</td></tr><tr><th>Avaliador</th><td>${R.esc(a.avaliador || '')}</td><th>Função do avaliador</th><td>${R.esc(a.funcaoAvaliador || '')}</td></tr></table>
   ${a.plano && a.plano.length ? `<h3>Plano Individual de Actividades</h3><table><tr><th>Actividade</th><th>Meta</th><th>Prazo</th><th>Estado</th><th>Prazo</th><th>Qualidade</th></tr>${a.plano.map(p => `<tr><td>${R.esc(p.actividade || '')}</td><td>${R.esc(p.meta || '')}</td><td>${R.fd(p.prazo)}</td><td>${R.esc(p.estado || '')}</td><td>${R.esc(p.noPrazo || '')}</td><td>${R.esc(p.qualidade || '')}</td></tr>`).join('')}</table>` : ''}
   <h3>Pontuação</h3><table><tr><th>Critério</th><th class="num">I sem.</th><th class="num">II sem.</th><th class="num">Média anual</th></tr>
   ${def.grupos.map((g, gi) => `<tr><th colspan="4">Grupo ${g.g}: ${R.esc(g.t)} (${Math.round(g.peso * 100)}%)</th></tr>${g.c.map((c, ci) => { const k = gi + '-' + ci; const v1 = a.pontos.s1[k], v2 = a.pontos.s2[k]; return `<tr><td>${String.fromCharCode(97 + letra++)}) ${R.esc(c)}</td><td class="num">${v1 ?? ''}</td><td class="num">${v2 ?? ''}</td><td class="num">${v1 !== '' && v1 != null && v2 !== '' && v2 != null ? R.num((+v1 + +v2) / 2, 1) : ''}</td></tr>`; }).join('')}<tr><td><b>Classificação do Grupo ${g.g}</b></td><td class="num">${R.num(c1.grupos[gi].pond, 2)}</td><td class="num">${R.num(c2.grupos[gi].pond, 2)}</td><td></td></tr>`).join('')}
   <tr><th>CLASSIFICAÇÃO (Grupo I + Grupo II${def.grupos.length > 2 ? ' + Grupo III' : ''})</th><th class="num">${a.s1 !== '' ? R.num(+a.s1, 2) : ''}</th><th class="num">${a.s2 !== '' ? R.num(+a.s2, 2) : ''}</th><th class="num">${a.final !== '' && a.final != null ? R.num(+a.final, 2) : ''}</th></tr></table>
   <p><b>Classificação final:</b> ${a.final !== '' && a.final != null ? R.num(+a.final, 2) + ' pontos – ' + (cl ? cl.n.toUpperCase() : '') : '–'}</p>
   ${['comAval1', 'comAvd1', 'comAval2', 'comAvd2', 'reconhecimento', 'necessidadesFormacao', 'recomendacoes'].filter(k => a[k]).map(k => `<p><b>${({ comAval1: 'Comentários do avaliador (I semestre)', comAvd1: 'Comentários do avaliado (I semestre)', comAval2: 'Comentários do avaliador (II semestre)', comAvd2: 'Comentários do avaliado (II semestre)', reconhecimento: 'Reconhecimento', necessidadesFormacao: 'Necessidades de formação', recomendacoes: 'Recomendações' })[k]}:</b> ${R.esc(a[k])}</p>`).join('')}
   <table style="margin-top:30px;border:0"><tr><td style="border:0;text-align:center;width:33%">O Avaliado<br><br>_____________________<br>${R.esc(f.nome)}<br><small>Data: ${R.fd(a.dataNotificacao)}</small></td><td style="border:0;text-align:center;width:33%">O Avaliador<br><br>_____________________<br>${R.esc(a.avaliador || '')}</td><td style="border:0;text-align:center">Homologo<br><small>${R.esc(a.entidadeHomologacao || '')}</small><br>_____________________<br><small>Data: ${R.fd(a.dataHomologacao)}</small></td></tr></table>
   <p class="peq">Documento confidencial (art. 4, al. j, do Regulamento do SAD).</p>`, 'Ficha SAD ' + a.ano + ' – ' + f.nome);
};

R.relatorioSAD = function (ano) {
  const av = R.dados.avaliacoes.filter(a => String(a.ano) === String(ano) && a.final !== '' && a.final != null);
  const cz = R.cruzada(av, a => R.nomeUnidade(a.unidadeId) || '(sem local)', a => R.classificar(+a.final).n, R.CLASSIF.map(c => c.n));
  const cz2 = R.cruzada(av, a => a.carreira || '(sem carreira)', a => R.classificar(+a.final).n, R.CLASSIF.map(c => c.n));
  const cz3 = R.cruzada(av.map(a => Object.assign({}, a, { _s: (R.porId('funcionarios', a.funcionarioId) || {}).sexo })), a => a._s === 'F' ? 'Mulheres' : 'Homens', a => R.classificar(+a.final).n, R.CLASSIF.map(c => c.n));
  const media = av.length ? av.reduce((s, a) => s + +a.final, 0) / av.length : 0;
  const html = R.cabecalhoDoc('RELATÓRIO CONSOLIDADO DA AVALIAÇÃO DO DESEMPENHO – ' + ano) +
    `<p>Dados estatísticos globais e anonimizados (Decreto n.º 69/2026, arts. 19 e 28). Total de funcionários classificados: <b>${av.length}</b>. Média geral: <b>${R.num(media, 2)}</b> pontos.</p>
    <h3>Por Sexo</h3>${R.htmlCruzada(cz3, 'Sexo')}<h3>Por Carreira</h3>${R.htmlCruzada(cz2, 'Carreira')}<h3>Por Local de Trabalho</h3>${R.htmlCruzada(cz, 'Local de trabalho')}
    <p class="peq">Emitido pelo SGRH-Marávia em ${R.extenso(R.hoje())}.</p>`;
  R.modal({ titulo: 'Relatório Consolidado do SAD – ' + ano, largura: 'largo', corpo: html, botoes: [{ l: 'Exportar Excel', acc: () => { R.exportarExcel('Relatorio SAD ' + ano, [{ nome: 'Por sexo', linhas: R.cruzadaParaLinhas(cz3, 'Sexo') }, { nome: 'Por carreira', linhas: R.cruzadaParaLinhas(cz2, 'Carreira') }, { nome: 'Por local', linhas: R.cruzadaParaLinhas(cz, 'Local de trabalho') }]); return false; } }, { l: 'Imprimir', acc: () => { R.imprimir(html, 'Relatório SAD ' + ano); return false; } }, { l: 'Fechar', cls: 'prim', v: null }] });
};

/* SGRH-Marávia – Painel e Agenda */
'use strict';

R.rota('/painel', function (el) {
  const todos = R.dados.funcionarios;
  const fs = todos.filter(R.activo);
  const mulheres = fs.filter(f => f.sexo === 'F').length;
  const doc = fs.filter(R.eDocente).length;
  const def = fs.filter(f => f.tipoProvimento === 'Quadro Definitivo').length;
  const prov = fs.filter(f => f.tipoProvimento === 'Quadro Provisório').length;
  const apos12 = fs.filter(f => { const d = R.diasAte(R.dataAposentacao(f)); return d != null && d <= 365; }).length;
  let elegProg = 0, elegProm = 0, semTSU = 0;
  for (const f of fs) { const e = R.elegibilidade(f); if (e.progressao && e.progressao.possivel) elegProg++; if (e.promocao && e.promocao.possivel) elegProm++; if (!f.nivelTSU) semTSU++; }
  const incompletos = fs.filter(f => R.emFalta(f).filter(x => !/TSU/.test(x)).length > 3).length;
  const hoje = R.hoje();
  const ausHoje = R.dados.ausencias.filter(a => a.inicio <= hoje && (a.fim || a.inicio) >= hoje).length;
  const alertas = R.calcAlertas();
  const inst = R.cfg.instituicao || {};
  const kpi = (ic, rot, val, sub, ir, cls = '') => `<div class="kpi ${ir ? 'clicavel' : ''} ${cls}" ${ir ? `data-ir="${ir}"` : ''}><span class="ic-kpi">${R.ic(ic)}</span><span class="rot">${rot}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  el.innerHTML = R.cabPagina('Painel de Recursos Humanos', [inst.servico ? R.titulo(inst.servico) : '', inst.governo ? R.titulo(inst.governo) : '', 'Situação a ' + R.extenso(hoje)].filter(Boolean).map(R.esc).join(' · '),
    `<a class="btn" href="#/relatorios">📑 Relatórios</a>${R.pode('editar') ? '<a class="btn prim" href="#/funcionario/novo">＋ Novo Funcionário</a>' : ''}`) +
    (todos.length ? '' : `<div id="pn-vazio" class="caixa-info">${R.ic('loader', 'p roda')} A verificar os dados…</div>`) +
    `<div class="grelha g4">
      ${kpi('users', 'Efectivo activo', R.num(fs.length), R.num(todos.length - fs.length) + ' fora de actividade no registo', '#/funcionarios')}
      ${kpi('user', 'Mulheres', R.pct(mulheres, fs.length), R.num(mulheres) + ' mulheres · ' + R.num(fs.length - mulheres) + ' homens', '#/funcionarios?sexo=F')}
      ${kpi('school', 'Pessoal docente', R.num(doc), R.num(fs.length - doc) + ' não docentes', '#/funcionarios?tipo=d')}
      ${kpi('id-card', 'Quadro definitivo / provisório', R.num(def) + ' <small style="font-size:16px;color:var(--tinta-3)">/ ' + R.num(prov) + '</small>', R.num(fs.length - def - prov) + ' contratados ou outros', '#/funcionarios?prov=Quadro Definitivo')}
      ${kpi('hourglass', 'Aposentações em 12 meses', apos12, 'Limite de idade: ' + R.cfg.idadeAposentacao + ' anos (Lei n.º 10/2026)', '#/aposentacoes', apos12 ? 'alerta' : '')}
      ${kpi('trending-up', 'Elegíveis por tempo', elegProg + ' <small style="font-size:16px;color:var(--tinta-3)">/ ' + elegProm + '</small>', 'progressão / promoção (SCR 2025)', '#/carreira')}
      ${(() => { const mc = R.mudancasCarreira ? R.mudancasCarreira(fs) : []; const el2 = mc.filter(x => x.situacao === 'elegível').length; return kpi('graduation-cap', 'Mudança de carreira', el2 + ' <small style="font-size:16px;color:var(--tinta-3)">/ ' + (mc.length - el2) + '</small>', 'elegíveis agora / previstos pela formação', '#/carreira?sep=mudanca'); })()}
      ${kpi('clipboard-list', 'Expediente pendente', R.dados.processos.filter(p => !['Concluído', 'Arquivado'].includes(p.estagio)).length, R.dados.movimentos.filter(m => !['Concluído', 'Visado', 'Anulado', 'Indeferido'].includes(m.estado)).length + ' actos em tramitação', '#/tramitacao')}
      ${kpi('badge-check', 'Qualidade dos dados', R.num(incompletos), 'fichas com dados essenciais em falta · ' + ausHoje + ' ausente(s) hoje', '#/qualidade', incompletos ? 'alerta' : '')}
    </div>
    <div class="grelha g3" style="margin-top:16px">
      <div class="cartao" style="grid-column:span 2"><h3>${R.ic('map')} Efectivo no território <span class="mudo" style="font-weight:400;font-size:12px">– distrito, postos administrativos e escolas</span><a class="btn peq" href="#/mapa" style="margin-left:auto">Abrir Mapa</a></h3><div id="mapa-painel" class="mapa"></div>${R.fonte('Limites: geoBoundaries (gbOpen) ou camadas carregadas; efectivo: SGRH')}</div>
      <div class="cartao"><h3>${R.ic('bell')} Alertas e prazos <span class="etiqueta">${alertas.length}</span></h3><div style="max-height:470px;overflow:auto">${R.htmlAlertas(alertas, 16)}</div></div>
    </div>
    <div class="grelha g3">
      <div class="cartao" style="grid-column:span 2"><h3>Efectivo por Carreira e Sexo</h3><div class="graf alto"><canvas id="g-carreira"></canvas></div>${R.fonte('Clique numa barra para ver a lista')}</div>
      <div class="cartao"><h3>Nível Académico</h3><div class="graf alto"><canvas id="g-hab"></canvas></div>${R.fonte()}</div>
    </div>
    <div class="grelha g3">
      <div class="cartao"><h3>Pirâmide Etária</h3><div class="graf"><canvas id="g-idade"></canvas></div>${R.fonte()}</div>
      <div class="cartao"><h3>Tipo de Provimento</h3><div class="graf"><canvas id="g-prov"></canvas></div>${R.fonte()}</div>
      <div class="cartao"><h3>Aposentações Previstas (10 Anos)</h3><div class="graf"><canvas id="g-apos"></canvas></div>${R.fonte()}</div>
    </div>
    <div class="cartao"><h3>Locais de Trabalho com Mais Efectivo</h3><div class="graf alto"><canvas id="g-escolas"></canvas></div>${R.fonte('Clique numa barra para ver o pessoal da escola')}</div>`;
  el.querySelectorAll('[data-ir]').forEach(k => k.onclick = () => R.irPara(k.dataset.ir));
  const C = R.CORES;
  const listar = (filtro) => { R.estado.filtroFunc = Object.assign({ q: '', sit: 'activos', car: '', un: '', sexo: '', prov: '', hab: '', tipo: '' }, filtro); R.irPara('#/funcionarios'); };
  const carr = R.uniq(fs.map(f => f.carreira || '(não indicada)'));
  const porCar = c => fs.filter(f => (f.carreira || '(não indicada)') === c);
  carr.sort((a, b) => porCar(b).length - porCar(a).length);
  R.grafico(R.$('#g-carreira'), { type: 'bar', data: { labels: carr, datasets: [{ label: 'Homens', data: carr.map(c => porCar(c).filter(f => f.sexo !== 'F').length), backgroundColor: C[0] }, { label: 'Mulheres', data: carr.map(c => porCar(c).filter(f => f.sexo === 'F').length), backgroundColor: C[1] }] }, options: { maintainAspectRatio: false, indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true, grid: { display: false } } } } }, l => listar({ car: l === '(não indicada)' ? '' : l }));
  const faixas = R.FAIXAS.filter(x => x !== 'Sem data');
  R.grafico(R.$('#g-idade'), { type: 'bar', data: { labels: faixas, datasets: [{ label: 'Homens', data: faixas.map(fx => -fs.filter(f => f.sexo !== 'F' && R.faixaEtaria(R.idade(f)) === fx).length), backgroundColor: C[0] }, { label: 'Mulheres', data: faixas.map(fx => fs.filter(f => f.sexo === 'F' && R.faixaEtaria(R.idade(f)) === fx).length), backgroundColor: C[1] }] }, options: { maintainAspectRatio: false, indexAxis: 'y', scales: { x: { stacked: true, ticks: { callback: v => Math.abs(v) } }, y: { stacked: true, reverse: true, grid: { display: false } } }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + Math.abs(c.raw) } } } } });
  const hab = ['Primário', 'Básico', 'Médio', 'Licenciatura', 'Mestrado', 'Doutoramento'];
  R.grafico(R.$('#g-hab'), { type: 'doughnut', data: { labels: hab.concat(['Não indicado']), datasets: [{ data: hab.map(h => fs.filter(f => f.nivelAcademico === h).length).concat([fs.filter(f => !f.nivelAcademico).length]), backgroundColor: C }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } } }, l => listar({ hab: l === 'Não indicado' ? '-' : l }));
  const pv = R.contar(fs, f => f.tipoProvimento);
  R.grafico(R.$('#g-prov'), { type: 'doughnut', data: { labels: Object.keys(pv), datasets: [{ data: Object.values(pv), backgroundColor: C }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } } }, l => listar({ prov: R.PROVIMENTOS.includes(l) ? l : '' }));
  const esc = Object.entries(R.contar(fs, R.local)).sort((a, b) => b[1] - a[1]).slice(0, 15);
  const cvs = R.$('#g-escolas');
  R.grafico(cvs, { type: 'bar', data: { labels: esc.map(e => e[0]), datasets: [{ label: 'Funcionários', data: esc.map(e => e[1]), backgroundColor: C[2] }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 50, minRotation: 30 } } } } }, l => { const u = R.dados.unidades.find(x => x.nome === l); if (u) R.irPara('#/unidade/' + u.id); });
  const ano = new Date().getFullYear(); const anos = Array.from({ length: 10 }, (_, i) => ano + i);
  R.grafico(R.$('#g-apos'), { type: 'bar', data: { labels: anos, datasets: [{ label: 'Docentes', data: anos.map(a => fs.filter(f => R.eDocente(f) && (R.dataAposentacao(f) || '').startsWith(a)).length), backgroundColor: C[0] }, { label: 'Não docentes', data: anos.map(a => fs.filter(f => !R.eDocente(f) && (R.dataAposentacao(f) || '').startsWith(a)).length), backgroundColor: C[7] }] }, options: { maintainAspectRatio: false, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { precision: 0 } } } } }, () => R.irPara('#/aposentacoes'));
  if (R.mapaCartao) R.mapaCartao(R.$('#mapa-painel'), { compacto: true });
});

/* ---------------- Agenda ---------------- */
R.rota('/agenda', function (el) {
  const ano = new Date().getFullYear();
  const eventos = R.dados.agenda.slice();
  const prazos = R.prazosAnuais(ano).concat(R.prazosAnuais(ano + 1)).map(p => ({ id: '', data: p.d, titulo: p.t, tipo: 'Prazo legal (SAD)', fixo: true }));
  const aniversarios = R.dados.funcionarios.filter(R.activo).filter(f => f.dataNasc).map(f => { const m = f.dataNasc.slice(5); const d = ano + '-' + m; return { data: d < R.hoje() ? (ano + 1) + '-' + m : d, titulo: 'Aniversário de ' + f.nome, tipo: 'Aniversário', f: f.id, fixo: true }; }).filter(x => R.diasAte(x.data) <= 30);
  const feriados = R.feriadosLista ? [ano, ano + 1].flatMap(a => R.feriadosLista().map(x => ({ data: x.data.length === 5 ? a + '-' + x.data : x.data, titulo: x.nome || 'Feriado', tipo: x.tipo || 'Feriado nacional', fixo: true }))).filter(x => x.data.length === 10) : []; // 2.13
  const lista = eventos.concat(prazos, aniversarios, feriados).filter(e => e.data >= R.somarDias(R.hoje(), -30)).sort((a, b) => a.data.localeCompare(b.data));
  el.innerHTML = R.cabPagina('Agenda e Alertas', 'Prazos legais do SAD, tarefas da repartição, aniversários e alertas automáticos.', R.pode('editar') ? '<button class="btn prim" id="novo-ev">＋ Nova Tarefa / Evento</button>' : '') +
    `<div class="grelha g2"><div class="cartao"><h3>Alertas Automáticos</h3>${R.htmlAlertas(R.calcAlertas(), 200)}</div>
     <div class="cartao"><h3>Calendário</h3><div id="t-agenda"></div></div></div>`;
  R.tabela(R.$('#t-agenda'), {
    linhas: lista.map((e, i) => Object.assign({ _i: i }, e, { id: e.id || ('x' + i) })), tam: 100, nomeExport: 'Agenda RH',
    cols: [{ l: 'Data', k: 'data', f: e => `<b>${R.fd(e.data)}</b><br><small>${e.data >= R.hoje() ? (R.diasAte(e.data) === 0 ? 'hoje' : 'em ' + R.diasAte(e.data) + ' dias') : 'há ' + (-R.diasAte(e.data)) + ' dias'}</small>`, v: e => e.data },
    { l: 'Assunto', k: 'titulo', f: e => `${e.concluido ? '<s>' : ''}${R.esc(e.titulo)}${e.concluido ? '</s>' : ''}${e.responsavel ? `<br><small>Responsável: ${R.esc(e.responsavel)}</small>` : ''}` },
    { l: 'Tipo', k: 'tipo', f: e => `<span class="etiqueta ${e.fixo ? 'cinza' : 'verde'}">${R.esc(e.tipo || 'Tarefa')}</span>` }],
    aoClicar: id => { const e = R.porId('agenda', id); if (e) editarEvento(e); else { const x = lista[+id.slice(1)]; if (x && x.f) R.irPara('#/funcionario/' + x.f); } }
  });
  const b = R.$('#novo-ev'); if (b) b.onclick = () => editarEvento({});
  async function editarEvento(ev) {
    const campos = [{ k: 'titulo', l: 'Assunto', req: true, w: 6 }, { k: 'data', l: 'Data', t: 'date', req: true, w: 2 }, { k: 'tipo', l: 'Tipo', t: 'select', op: ['Tarefa', 'Reunião', 'Prazo', 'Concurso', 'Formação', 'Visita/supervisão', 'Outro'], w: 2 }, { k: 'responsavel', l: 'Responsável', w: 2 }, { k: 'descricao', l: 'Descrição', t: 'textarea', w: 6 }, { k: 'concluido', l: 'Concluído', t: 'check', w: 2 }];
    const r = await R.modal({
      titulo: ev.id ? 'Editar evento' : 'Novo evento', corpo: R.form(campos, ev), botoes: [ev.id ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (await R.confirmar('Eliminar este evento?')) { await R.eliminar('agenda', ev.id); return 'x'; } return false; } } : null, { l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; await R.gravar('agenda', R.lerForm(m, ev)); return 'ok'; } }].filter(Boolean)
    });
    if (r) R.encaminhar();
  }
});

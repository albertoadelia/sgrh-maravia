/* SGRH-Marávia 2.2 – Prova de vida. Autor: Alberto Adélia Manhice
   A prova de vida é mensal: cada funcionário fá-la no mês do seu aniversário, salvo excepção registada
   na ficha («Mês da prova de vida»). Os transferidos que continuam na folha de salários do distrito
   também constam da lista. */
'use strict';

R.mesProvaVida = f => { const m = parseInt(f.mesProvaVida, 10); if (m >= 1 && m <= 12) return m; return f.dataNasc && /^\d{4}-\d{2}/.test(f.dataNasc) ? +f.dataNasc.slice(5, 7) : null; };
R.sujeitoProvaVida = f => R.activo(f) || ((f.situacao === 'Transferido' || f.situacao === 'Destacado') && !!(f.folhaSalario || f.naFolha));
R.provaDe = (fid, ano, mes) => (R.dados.provasVida || []).find(p => p.funcionarioId === fid && +p.ano === +ano && +p.mes === +mes);
R.listaProvaVida = (ano, mes) => (R.dados.funcionarios || []).filter(R.sujeitoProvaVida).filter(f => R.mesProvaVida(f) === mes);

R.rota('/prova-vida', function (el) {
  const hoje = new Date();
  const st = R.estado.pv = R.estado.pv || { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1, filtro: '' };
  const lista = R.listaProvaVida(st.ano, st.mes);
  const feitas = lista.filter(f => { const p = R.provaDe(f.id, st.ano, st.mes); return p && p.estado !== 'Não feita'; });
  const semMes = (R.dados.funcionarios || []).filter(R.sujeitoProvaVida).filter(f => !R.mesProvaVida(f));
  const excepcoes = (R.dados.funcionarios || []).filter(R.sujeitoProvaVida).filter(f => f.mesProvaVida);
  /* previsão para os próximos 12 meses */
  const prev = Array.from({ length: 12 }, (_, i) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1); const m = d.getMonth() + 1; return { m, a: d.getFullYear(), n: R.listaProvaVida(d.getFullYear(), m).length }; });
  const pend = lista.length - feitas.length;
  el.innerHTML = R.cabPagina('Prova de Vida', 'Controlo mensal da prova de vida dos funcionários: cada um fá-la no mês do aniversário (ou no mês de excepção indicado na ficha).',
    `<button class="btn" id="pv-imp">${R.ic('printer', 'p')} Lista do Mês</button><button class="btn" id="pv-xls">${R.ic('file-spreadsheet', 'p')} Excel</button>`) +
    `<div class="barra-filtros cartao" style="padding:10px 14px"><label>Mês<select id="pv-mes">${R.MESES.map((m, i) => `<option value="${i + 1}" ${i + 1 === st.mes ? 'selected' : ''}>${m}</option>`).join('')}</select></label><label>Ano<input id="pv-ano" type="number" value="${st.ano}" style="width:90px"></label><label style="flex:1">Procurar<input id="pv-q" type="search" value="${R.esc(st.filtro)}" placeholder="Nome, local…"></label></div>
     <div class="grelha g4"><div class="kpi"><span class="ic-kpi">${R.ic('user-check')}</span><span class="rot">Devem fazer em ${R.MESES[st.mes - 1]}</span><span class="val">${lista.length}</span><span class="sub">${R.pct(lista.filter(f => f.sexo === 'F').length, lista.length)} mulheres</span></div>
      <div class="kpi"><span class="rot">Já fizeram</span><span class="val">${feitas.length}</span><span class="sub">${R.pct(feitas.length, lista.length)}</span></div>
      <div class="kpi ${pend && st.ano * 100 + st.mes <= hoje.getFullYear() * 100 + hoje.getMonth() + 1 ? 'alerta' : ''}"><span class="rot">Por fazer</span><span class="val">${pend}</span><span class="sub">${R.pct(pend, lista.length)}</span></div>
      <div class="kpi"><span class="rot">No próximo mês</span><span class="val">${prev[1].n}</span><span class="sub">${R.MESES[prev[1].m - 1]} de ${prev[1].a}</span></div></div>
     <div class="grelha g3" style="margin-top:16px"><div class="cartao" style="grid-column:span 2"><h3>Previsão para os Próximos 12 Meses</h3><div class="graf"><canvas id="pv-g"></canvas></div>${R.fonte('Número de funcionários que devem fazer a prova de vida em cada mês.')}</div>
      <div class="cartao"><h3>Excepções e Pendências</h3><p><b>${excepcoes.length}</b> funcionário(s) com mês de excepção.</p>${excepcoes.slice(0, 8).map(f => `<div><a href="#/funcionario/${f.id}">${R.esc(f.nome)}</a> – ${R.MESES[+f.mesProvaVida - 1]}</div>`).join('')}${excepcoes.length > 8 ? '<div class="mudo">…</div>' : ''}
       <p style="margin-top:12px"><b>${semMes.length}</b> sem data de nascimento nem mês definido${semMes.length ? ' – <a href="#/qualidade">corrigir</a>' : ''}.</p></div></div>
     <div class="cartao"><h3>Lista de ${R.MESES[st.mes - 1]} de ${st.ano}</h3>${R.pode('editar') ? `<div class="accoes" style="display:flex;gap:8px;margin-bottom:8px"><button class="btn peq prim" id="pv-marcar">${R.ic('check', 'p')} Marcar Seleccionados como Feitos</button><button class="btn peq" id="pv-todos">${R.ic('check-check', 'p')} Seleccionar Todos os Pendentes</button><button class="btn peq" id="pv-inv">Inverter a Selecção</button><button class="btn peq" id="pv-limpa">Limpar</button><span class="mudo" id="pv-n" style="align-self:center">0 seleccionados</span></div>` : ''}<div id="pv-t"></div></div>`;
  R.grafico(R.$('#pv-g'), { type: 'bar', data: { labels: prev.map(p => R.MESES[p.m - 1].slice(0, 3) + (p.m === 1 || p === prev[0] ? ' ' + p.a : '')), datasets: [{ label: 'Funcionários', data: prev.map(p => p.n), backgroundColor: prev.map((p, i) => i === 0 ? R.CORES[1] : R.CORES[0]) }] }, options: { plugins: { legend: { display: false } }, maintainAspectRatio: false }, ficha: { titulo: 'Prova de vida prevista nos próximos 12 meses', formula: 'Funcionários e pensionistas com prova de vida no mês do aniversário (ou no mês de excepção indicado na ficha), contados por mês.' } }, lab => { const i = prev.findIndex(p => lab.startsWith(R.MESES[p.m - 1].slice(0, 3))); if (i >= 0) { st.mes = prev[i].m; st.ano = prev[i].a; R.encaminhar(); } });
  const q = R.semAcento(st.filtro);
  const linhas = lista.filter(f => !q || R.semAcento(f.nome + ' ' + R.local(f)).includes(q));
  const sel = new Set();
  R.tabela(R.$('#pv-t'), {
    linhas, nomeExport: 'Prova de vida ' + R.MESES[st.mes - 1] + ' ' + st.ano, ord: 1,
    cols: [R.pode('editar') ? { l: '', f: f => R.provaDe(f.id, st.ano, st.mes) ? '' : `<input type="checkbox" data-sel="${f.id}" ${sel.has(f.id) ? 'checked' : ''}>`, exportar: false } : null,
      { l: 'Nome', k: 'nome' }, { l: 'Local', v: R.local }, { l: 'Nascimento', v: f => f.dataNasc || '', f: f => R.fd(f.dataNasc) + (f.mesProvaVida ? ' <span class="etiqueta azul">excepção</span>' : '') },
      { l: 'Situação', v: f => f.situacao || 'Activo' },
      { l: 'Estado', v: f => (R.provaDe(f.id, st.ano, st.mes) || {}).estado || 'Por fazer', f: f => { const p = R.provaDe(f.id, st.ano, st.mes); return p ? `<span class="etiqueta ${p.estado === 'Não feita' ? 'verm' : p.estado === 'Justificada' ? 'azul' : 'verde'}">${R.esc(p.estado || 'Feita')}</span> <small>${R.fd(p.data)}</small>` : '<span class="etiqueta lar">por fazer</span>'; } }].filter(Boolean),
    aoClicar: id => R.registarProvaVida(R.porId('funcionarios', id), st.ano, st.mes)
  });
  // 2.8 – selecção em grupo: todos (de todas as páginas), inverter, limpar e contador
  const pendentes = linhas.filter(f => !R.provaDe(f.id, st.ano, st.mes)).map(f => f.id);
  const contar = () => { const n = R.$('#pv-n'); if (n) n.textContent = sel.size + ' de ' + pendentes.length + ' seleccionados'; R.$$('#pv-t [data-sel]').forEach(c => c.checked = sel.has(c.dataset.sel)); };
  R.$('#pv-t').addEventListener('change', e => { const c = e.target.closest('[data-sel]'); if (c) { c.checked ? sel.add(c.dataset.sel) : sel.delete(c.dataset.sel); contar(); } });
  const bi = R.$('#pv-inv'); if (bi) bi.onclick = () => { pendentes.forEach(id => sel.has(id) ? sel.delete(id) : sel.add(id)); contar(); };
  const bl = R.$('#pv-limpa'); if (bl) bl.onclick = () => { sel.clear(); contar(); };
  R.$('#pv-t').addEventListener('click', e => { if (e.target.closest('[data-sel]')) e.stopPropagation(); }, true);
  R.$('#pv-mes').onchange = e => { st.mes = +e.target.value; R.encaminhar(); };
  R.$('#pv-ano').onchange = e => { st.ano = +e.target.value || hoje.getFullYear(); R.encaminhar(); };
  let tq; R.$('#pv-q').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { st.filtro = e.target.value; R.encaminhar(); setTimeout(() => { const i = R.$('#pv-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 400); };
  const bt = R.$('#pv-todos'); if (bt) bt.onclick = () => { pendentes.forEach(id => sel.add(id)); contar(); };
  const bm = R.$('#pv-marcar'); if (bm) bm.onclick = async () => {
    if (!sel.size) return R.aviso('Seleccione os funcionários.', 'erro');
    const docs = Array.from(sel).map(fid => ({ funcionarioId: fid, ano: st.ano, mes: st.mes, data: R.hoje(), estado: 'Feita' }));
    await R.gravar('provasVida', docs); R.encaminhar();
  };
  R.$('#pv-imp').onclick = () => R.imprimir(R.cabecalhoDoc('LISTA DA PROVA DE VIDA – ' + R.MESES[st.mes - 1].toUpperCase() + ' DE ' + st.ano) + `<table><tr><th>N.º</th><th>Nome</th><th>Local de trabalho</th><th>Data de nascimento</th><th>Estado</th><th>Data</th></tr>${R.ordenarPor(lista, f => f.nome).map((f, i) => { const p = R.provaDe(f.id, st.ano, st.mes); return `<tr><td>${i + 1}</td><td>${R.esc(f.nome)}</td><td>${R.esc(R.local(f))}</td><td>${R.fd(f.dataNasc)}</td><td>${p ? R.esc(p.estado || 'Feita') : 'Por fazer'}</td><td>${p ? R.fd(p.data) : ''}</td></tr>`; }).join('')}</table><p class="fonte">Total: ${lista.length} · feitas: ${feitas.length} (${R.pct(feitas.length, lista.length)}) · por fazer: ${pend}.</p>`, 'Prova de vida');
  R.$('#pv-xls').onclick = () => R.exportarExcel('Prova de Vida ' + R.MESES[st.mes - 1] + ' ' + st.ano, [{ nome: 'Prova de Vida', linhas: [['N.º', 'Nome', 'Local de trabalho', 'Data de nascimento', 'Mês de excepção', 'Estado', 'Data']].concat(R.ordenarPor(lista, f => f.nome).map((f, i) => { const p = R.provaDe(f.id, st.ano, st.mes); return [i + 1, f.nome, R.local(f), R.fd(f.dataNasc), f.mesProvaVida ? R.MESES[+f.mesProvaVida - 1] : '', p ? p.estado || 'Feita' : 'Por fazer', p ? R.fd(p.data) : '']; })) }], { titulo: 'Prova de vida – ' + R.MESES[st.mes - 1] + ' de ' + st.ano, graficos: R.$('#pv-g') ? [{ titulo: 'Prova de vida prevista nos próximos 12 meses', canvas: R.$('#pv-g') }] : [] });
});

R.registarProvaVida = async function (f, ano, mes) {
  if (!f) return;
  const p = R.provaDe(f.id, ano, mes) || { funcionarioId: f.id, ano, mes, data: R.hoje(), estado: 'Feita' };
  const r = await R.modal({
    titulo: 'Prova de vida – ' + f.nome, largura: 'estreito',
    corpo: `<p class="mudo" style="margin-top:0">${R.MESES[mes - 1]} de ${ano}${f.mesProvaVida ? ' (mês de excepção)' : ''}</p>` + R.form([{ k: 'estado', l: 'Estado', t: 'select', op: ['Feita', 'Justificada', 'Não feita'], req: true, w: 3 }, { k: 'data', l: 'Data', t: 'date', w: 3 }, { k: 'local', l: 'Local / entidade', t: 'datalist', op: ['SDEJT Marávia', 'DPPF', 'Balcão do banco', 'Plataforma electrónica'], w: 6 }, { k: 'observacoes', l: 'Observações', t: 'textarea', w: 6 }], p),
    botoes: [p.id && R.pode('editar') ? { l: 'Anular', cls: 'perigo', acc: async () => { await R.eliminar('provasVida', p.id); return 'x'; } } : null, { l: 'Fechar', v: null }, R.pode('editar') ? { l: 'Gravar', cls: 'prim', acc: async m => { await R.gravar('provasVida', R.lerForm(m, p)); } } : null].filter(Boolean)
  });
  if (r) R.encaminhar();
};

/* Alertas: quantos fazem este mês e previsão do seguinte */
(function () {
  const orig = R.calcAlertas;
  R.calcAlertas = function () {
    const out = orig ? orig() : [];
    try {
      const h = new Date(); const a = h.getFullYear(), m = h.getMonth() + 1;
      const l = R.listaProvaVida(a, m); const falta = l.filter(f => !R.provaDe(f.id, a, m)).length;
      if (l.length) out.push({ n: falta && h.getDate() >= 20 ? 2 : 1, ic: '🪪', cls: falta && h.getDate() >= 20 ? 'aviso' : '', falta, t: `Prova de vida de ${R.MESES[m - 1]}: ${l.length} funcionário(s), ${falta} por fazer`, rota: '#/prova-vida', cat: 'Prova de vida' });
      const d2 = new Date(a, m, 1); const l2 = R.listaProvaVida(d2.getFullYear(), d2.getMonth() + 1);
      if (l2.length) out.push({ n: 1, ic: '📅', cls: '', t: `Prova de vida de ${R.MESES[d2.getMonth()]}: ${l2.length} funcionário(s) previstos`, rota: '#/prova-vida', cat: 'Prova de vida' });
    } catch (e) { }
    return out;
  };
})();

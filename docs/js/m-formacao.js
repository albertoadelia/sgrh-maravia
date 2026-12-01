/* SGRH-Marávia – Formação e capacitação */
'use strict';
R.TIPOS_FORM = ['Capacitação / seminário', 'Formação contínua', 'Curso de indução', 'Workshop', 'Formação à distância', 'Curso de curta duração', 'Pós-graduação', 'Formação em exercício (ZIP)', 'Outro'];

/* 2.7 – participações registadas uma a uma (na ficha) juntam-se na mesma acção quando têm a mesma designação, início e entidade */
R.chaveAccao = x => 'K' + R.semAcento(String(x.titulo || '').trim()) + '|' + (x.inicio || '') + '|' + R.semAcento(String(x.entidade || '').trim());
R.rota('/formacao', function (el) {
  const st = R.estado.form = R.estado.form || { ano: '', sep: 'accoes' };
  const fo = R.dados.formacoes.filter(x => !st.ano || (x.inicio || '').startsWith(st.ano));
  const accoes = {};
  fo.forEach(x => { const k = x.accaoId || R.chaveAccao(x); const a = accoes[k] = accoes[k] || { id: k, titulo: x.titulo, entidade: x.entidade, inicio: x.inicio, fim: x.fim, horas: x.horas, tipo: x.tipo, local: x.local, n: 0, f: 0 }; a.n++; if ((R.porId('funcionarios', x.funcionarioId) || {}).sexo === 'F') a.f++; });
  el.innerHTML = R.cabPagina('Formação e Capacitação', 'Acções de formação não formal: contam para a avaliação de potencial (Anexo V do SCR) e para os critérios de formação do SAD.',
    R.pode('editar') ? '<button class="btn prim" id="n-accao">＋ Registar Acção de Formação</button>' : '') +
    `<div class="grelha g4"><div class="kpi"><span class="rot">Acções</span><span class="val">${Object.keys(accoes).length}</span></div><div class="kpi"><span class="rot">Participações</span><span class="val">${fo.length}</span><span class="sub">${R.pct(fo.filter(x => (R.porId('funcionarios', x.funcionarioId) || {}).sexo === 'F').length, fo.length)} mulheres</span></div>
     <div class="kpi"><span class="rot">Horas de formação</span><span class="val">${R.num(fo.reduce((s, x) => s + (+x.horas || 0), 0))}</span></div><div class="kpi"><span class="rot">Funcionários abrangidos</span><span class="val">${new Set(fo.map(x => x.funcionarioId)).size}</span></div></div>
    <div class="grelha g3" style="margin-top:12px"><div class="kpi clicavel" data-ks="nunca"><span class="rot">Nunca tiveram formação desde o ingresso</span><span class="val">${R.nuncaFormados().length}</span><span class="sub">${R.pct(R.nuncaFormados().length, R.dados.funcionarios.filter(R.activo).length)} dos activos</span></div><div class="kpi clicavel" data-ks="curtas"><span class="rot">Licenciados só com formações curtas</span><span class="val">${R.soCurtas().length}</span><span class="sub">acções de menos de 40 horas</span></div><div class="kpi clicavel" data-ks="sector"><span class="rot">Sectores sem nenhum formado</span><span class="val">${R.coberturaFormacao().filter(x => !x.formados).length}</span></div></div>
    <div class="cartao" style="margin-top:16px"><div class="separadores">${[['accoes', 'Acções'], ['part', 'Participações'], ['nec', 'Necessidades de formação (SAD)'], ['nunca', 'Nunca Formados'], ['curtas', 'Só Formações Curtas'], ['sector', 'Cobertura por Sector']].map(([k, l]) => `<a data-s="${k}" class="${st.sep === k ? 'activo' : ''}">${l}</a>`).join('')}</div>
    <div class="barra-filtros"><label>Ano<select id="fo-ano"><option value="">Todos</option>${R.uniq(R.dados.formacoes.map(x => (x.inicio || '').slice(0, 4))).reverse().map(a => `<option>${a}</option>`).join('')}</select></label></div><div id="fo-corpo"></div></div>`;
  R.$('#fo-ano').value = st.ano; R.$('#fo-ano').onchange = e => { st.ano = e.target.value; R.encaminhar(); };
  R.$$('[data-s]').forEach(a => a.onclick = () => { st.sep = a.dataset.s; R.encaminhar(); });
  R.$$('[data-ks]').forEach(a => a.onclick = () => { st.sep = a.dataset.ks; R.encaminhar(); });
  const c = R.$('#fo-corpo');
  if (st.sep === 'accoes') R.tabela(c, { linhas: Object.values(accoes), nomeExport: 'Acções de formação', ord: 2, dir: -1, cols: [{ l: 'Acção', k: 'titulo' }, { l: 'Entidade', k: 'entidade' }, { l: 'Início', v: a => a.inicio, f: a => R.fd(a.inicio) }, { l: 'Fim', f: a => R.fd(a.fim) }, { l: 'Horas', k: 'horas', num: true }, { l: 'Tipo', k: 'tipo' }, { l: 'Participantes', k: 'n', num: true }, { l: 'Mulheres', k: 'f', num: true }], aoClicar: id => R.editarAccao(id) });
  else if (st.sep === 'part') R.tabela(c, { linhas: fo, nomeExport: 'Participações em formação', cols: [{ l: 'Funcionário', v: x => (R.porId('funcionarios', x.funcionarioId) || {}).nome || '' }, { l: 'Acção', k: 'titulo' }, { l: 'Início', v: x => x.inicio, f: x => R.fd(x.inicio) }, { l: 'Horas', k: 'horas', num: true }, { l: 'Aproveitamento', k: 'aproveitamento' }, { l: 'Certificado', f: x => x.certificado ? '✔' : '' }], aoClicar: id => R.editarFormacao(R.porId('formacoes', id)) });
  else if (st.sep === 'nunca') R.tabela(c, { linhas: R.nuncaFormados(), nomeExport: 'Funcionários sem formação desde o ingresso', cols: [{ l: 'Nome', k: 'nome' }, { l: 'Carreira', k: 'carreira' }, { l: 'Habilitação', k: 'nivelAcademico' }, { l: 'Sector', v: f => (R.porId('unidades', f.unidadeId) || {}).nome || '' }, { l: 'Ingresso', v: f => f.dataIngresso || '', f: f => R.fd(f.dataIngresso) }, { l: 'Tempo sem formação', v: f => f.dataIngresso || '', f: f => f.dataIngresso ? R.esc(R.amdTexto(R.difAMD(f.dataIngresso, R.hoje()))) : '' }], aoClicar: id => R.irPara('#/funcionario/' + id) });
  else if (st.sep === 'curtas') R.tabela(c, { linhas: R.soCurtas(), nomeExport: 'Licenciados só com formações curtas', cols: [{ l: 'Nome', k: 'nome' }, { l: 'Carreira', k: 'carreira' }, { l: 'Habilitação', k: 'nivelAcademico' }, { l: 'Acções', k: '_n', num: true }, { l: 'Horas totais', k: '_h', num: true }, { l: 'Maior acção (h)', k: '_max', num: true }], aoClicar: id => R.irPara('#/funcionario/' + id) });
  else if (st.sep === 'sector') R.tabela(c, { linhas: R.coberturaFormacao(), nomeExport: 'Cobertura da formação por sector', cols: [{ l: 'Sector / Escola', k: 'nome' }, { l: 'Activos', k: 'activos', num: true }, { l: 'Com formação', k: 'formados', num: true }, { l: 'Sem formação', k: 'sem', num: true }, { l: 'Cobertura', v: x => x.activos ? x.formados / x.activos : 0, f: x => R.pct(x.formados, x.activos) }], aoClicar: id => R.irPara('#/unidade/' + id) });
  else { const nec = R.dados.avaliacoes.filter(a => a.necessidadesFormacao); R.tabela(c, { linhas: nec, nomeExport: 'Necessidades de formação', cols: [{ l: 'Ano', k: 'ano' }, { l: 'Funcionário', v: a => (R.porId('funcionarios', a.funcionarioId) || {}).nome || a.funcionarioNome }, { l: 'Carreira', k: 'carreira' }, { l: 'Necessidades identificadas', k: 'necessidadesFormacao' }], aoClicar: id => R.irPara('#/avaliacao/' + id) }); }
  const n = R.$('#n-accao'); if (n) n.onclick = () => R.editarAccao(null);
});

R.camposFormacao = [{ k: 'titulo', l: 'Designação da acção', req: true, w: 4 }, { k: 'tipo', l: 'Tipo', t: 'select', op: R.TIPOS_FORM, w: 2 }, { k: 'entidade', l: 'Entidade formadora', t: 'datalist', op: ['SDEJT Marávia', 'DPE Tete', 'MINEDH', 'IFP', 'ZIP', 'UP / Universidade', 'Parceiro de cooperação'], w: 2 }, { k: 'local', l: 'Local', w: 2 }, { k: 'inicio', l: 'Início', t: 'date', req: true, w: 1 }, { k: 'fim', l: 'Fim', t: 'date', w: 1 }, { k: 'horas', l: 'Carga horária (horas)', t: 'number', min: 0, req: true, w: 2 }, { k: 'financiamento', l: 'Financiamento', w: 2 }, { k: 'observacoes', l: 'Conteúdos / observações', t: 'textarea', w: 6 }];

R.editarFormacao = async function (x) {
  const campos = [{ k: 'funcionarioId', l: 'Funcionário', t: 'func', req: true, w: 4 }].concat(R.camposFormacao, [{ k: 'aproveitamento', l: 'Aproveitamento', t: 'select', op: ['Excelente', 'Muito bom', 'Bom', 'Satisfatório', 'Insuficiente', 'Participação'], w: 2 }, { k: 'certificado', l: 'Certificado entregue', t: 'check', w: 2 }]);
  const r = await R.modal({ titulo: x && x.id ? 'Editar participação em formação' : 'Registar formação', largura: 'largo', corpo: R.form(campos, x || {}), aoAbrir: m => R.ligarEscolhaFunc(m), botoes: [x && x.id && R.pode('editar') ? { l: 'Eliminar', cls: 'perigo', acc: async () => { await R.eliminar('formacoes', x.id); return 'x'; } } : null, { l: 'Fechar', v: null }, R.pode('editar') ? { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; await R.gravar('formacoes', R.lerForm(m, x || {})); } } : null].filter(Boolean) });
  if (r) R.encaminhar();
};

R.editarAccao = async function (accaoId) {
  const regs = accaoId ? R.dados.formacoes.filter(x => (x.accaoId || R.chaveAccao(x)) === accaoId || x.id === accaoId) : [];
  const base = regs[0] || {};
  let part = new Set(regs.map(x => x.funcionarioId));
  const r = await R.modal({
    titulo: accaoId ? 'Acção de formação' : 'Registar acção de formação', largura: 'mlargo',
    corpo: `${R.form(R.camposFormacao, base)}<fieldset style="margin-top:14px"><legend>Participantes (<span id="np">${part.size}</span>)</legend>
      <div class="barra-filtros"><label style="flex:1">Procurar<input id="pp-q" type="search" placeholder="Nome…"></label><label>Local<select id="pp-un" style="max-width:220px"><option value="">Todos</option>${R.ordenarPor(R.dados.unidades, u => u.nome).map(u => `<option value="${u.id}">${R.esc(u.nome)}</option>`).join('')}</select></label><button class="btn peq" id="pp-todos">Marcar Visíveis</button></div>
      <div id="pp-lista" style="max-height:300px;overflow:auto;border:1px solid var(--linha);border-radius:8px;padding:6px"></div></fieldset>`,
    aoAbrir: m => {
      const lista = m.querySelector('#pp-lista'), q = m.querySelector('#pp-q'), un = m.querySelector('#pp-un');
      const vis = () => R.dados.funcionarios.filter(f => R.activo(f) || part.has(f.id)).filter(f => (!un.value || f.unidadeId === un.value) && (!q.value || R.semAcento(f.nome).includes(R.semAcento(q.value))));
      const desenhar = () => { lista.innerHTML = vis().slice(0, 400).map(f => `<label style="display:flex;gap:8px;padding:3px 4px"><input type="checkbox" data-f="${f.id}" ${part.has(f.id) ? 'checked' : ''}> ${R.esc(f.nome)} <small class="mudo">${R.esc(R.local(f))}</small></label>`).join(''); lista.querySelectorAll('[data-f]').forEach(i => i.onchange = () => { i.checked ? part.add(i.dataset.f) : part.delete(i.dataset.f); m.querySelector('#np').textContent = part.size; }); };
      q.oninput = desenhar; un.onchange = desenhar; m.querySelector('#pp-todos').onclick = () => { vis().forEach(f => part.add(f.id)); m.querySelector('#np').textContent = part.size; desenhar(); };
      desenhar();
    },
    botoes: [accaoId && R.pode('editar') ? { l: 'Eliminar Acção', cls: 'perigo', acc: async () => { if (!await R.confirmar(`Eliminar a acção e as ${regs.length} participações?`)) return false; for (const x of regs) await R.eliminar('formacoes', x.id); return 'x'; } } : null, { l: 'Fechar', v: null },
    R.pode('editar') ? {
      l: 'Gravar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m.querySelector('.form'))) return false; if (!part.size) { R.aviso('Escolha pelo menos um participante.', 'erro'); return false; }
        const d = R.lerForm(m.querySelector('.form')); const aid = accaoId && !String(accaoId).startsWith('K') ? accaoId : ('AC' + Date.now().toString(36));
        const porF = {}; regs.forEach(x => porF[x.funcionarioId] = x);
        const gravar = Array.from(part).map(fid => Object.assign({}, porF[fid] || {}, d, { funcionarioId: fid, accaoId: aid }));
        await R.gravar('formacoes', gravar);
        for (const x of regs) if (!part.has(x.funcionarioId)) await R.eliminar('formacoes', x.id);
      }
    } : null].filter(Boolean)
  });
  if (r) R.encaminhar();
};

/* 2.13 – quem nunca teve formação, licenciados só com formações curtas e cobertura por sector */
R.nuncaFormados = () => { const com = new Set(R.dados.formacoes.map(x => x.funcionarioId)); return R.dados.funcionarios.filter(R.activo).filter(f => !com.has(f.id)); };
R.soCurtas = () => R.dados.funcionarios.filter(R.activo).filter(f => R.ORDEM_HAB.indexOf(f.nivelAcademico) >= 3).map(f => { const fs = R.dados.formacoes.filter(x => x.funcionarioId === f.id); const hs = fs.map(x => +x.horas || 0); return Object.assign({}, f, { _n: fs.length, _h: hs.reduce((a, b) => a + b, 0), _max: hs.length ? Math.max.apply(null, hs) : 0 }); }).filter(f => f._n > 0 && f._max < 40);
R.coberturaFormacao = () => { const com = new Set(R.dados.formacoes.map(x => x.funcionarioId)); return R.dados.unidades.map(u => { const fs = R.dados.funcionarios.filter(R.activo).filter(f => f.unidadeId === u.id); const n = fs.filter(f => com.has(f.id)).length; return { id: u.id, nome: u.nome, activos: fs.length, formados: n, sem: fs.length - n }; }).filter(x => x.activos); };

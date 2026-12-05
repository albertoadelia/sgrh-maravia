/* SGRH-Marávia – Escolas, sectores e unidades orgânicas */
'use strict';
R.TIPOS_UNIDADE = ['Serviço Distrital', 'Escola Primária (EP) – 1ª à 6ª classe', 'Escola Básica (EB) – 1ª à 9ª classe', 'Escola Secundária (ES) – 7ª à 12ª classe', 'Escola Primária (EP1) – 1ª à 5ª (antiga)', 'Escola Primária (EP2) – 6ª e 7ª (antiga)', 'Escola Primária Completa (EP1/2)', 'Escola Primária Completa (EPC) – 1ª à 7ª (antiga)', 'Escola Primária', 'Escola Secundária', 'Escola Secundária do 1º Ciclo (ESG1) – 8ª à 10ª (antiga)', 'Escola Secundária do 2º Ciclo (ESG2) – 11ª e 12ª (antiga)', 'Escola Secundária Geral (ESG) – 8ª à 12ª (antiga)', 'Escola Técnico-Profissional', 'Centro de Alfabetização e Educação de Adultos', 'Instituto de Formação de Professores', 'Núcleo / ZIP', 'Outra'];

/* 2.5 – Directores (gestores) das escolas: pelo campo da unidade, pelo nome escrito ou pela função do funcionário */
R.directorDe = function (u) {
  const f = R.porId('funcionarios', u.directorId);
  if (f) return { nome: f.nome, id: f.id, tel: u.telDirector || f.telefone || '', origem: 'ficha da escola' };
  if (u.director) return { nome: u.director, tel: u.telDirector || '', origem: 'ficha da escola' };
  const g = R.dados.funcionarios.filter(R.activo).filter(x => x.unidadeId === u.id && /director|directora|gestor/i.test(x.funcao || '') && !/adjunt/i.test(x.funcao || ''));
  if (g.length) return { nome: g[0].nome, id: g[0].id, tel: g[0].telefone || '', origem: 'função' };
  return null;
};
R.adjuntoDe = function (u) {
  const f = R.porId('funcionarios', u.adjuntoId); if (f) return { nome: f.nome, id: f.id };
  if (u.adjunto) return { nome: u.adjunto };
  const g = R.dados.funcionarios.filter(R.activo).filter(x => x.unidadeId === u.id && /adjunt/i.test(x.funcao || ''));
  return g.length ? { nome: g[0].nome, id: g[0].id } : null;
};
/* nomes anteriores (escolas que mudaram de nome ou de tipo com a nova nomenclatura) */
R.nomesAnteriores = u => (u.historicoNomes || []).map(h => h.nome + (h.tipo ? ' (' + h.tipo.replace(/ –.*/, '') + ')' : '') + (h.ate ? ' até ' + R.fd(h.ate) : '')).join('; ');
R.CLASSES_ENSINO = ['Iniciação', '1ª', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª', '8ª', '9ª', '10ª', '11ª', '12ª', 'Alfabetização'];

R.rota('/unidades', function (el) {
  const fs = R.dados.funcionarios.filter(R.activo);
  const linhas = R.dados.unidades.map(u => { const g = fs.filter(f => f.unidadeId === u.id); return Object.assign({}, u, { n: g.length, nm: g.filter(f => f.sexo === 'F').length, nd: g.filter(R.eDocente).length, dir: (R.directorDe(u) || {}).nome || '', adj: (R.adjuntoDe(u) || {}).nome || '', telDir: (R.directorDe(u) || {}).tel || '', antigos: R.nomesAnteriores(u) }); });
  el.innerHTML = R.cabPagina('Escolas e Sectores', 'Locais de trabalho (escolas, sede do SDEJT e outras unidades). Registe alunos e turmas para calcular rácios e planificar efectivos.',
    `${R.pode('editar') ? '<button class="btn" id="u-alunos">⬆ Alunos e Turmas (Excel)</button><button class="btn" id="u-fundir">⇄ Fundir Duplicados</button><button class="btn prim" id="u-novo">＋ Nova Unidade</button>' : ''}`) +
    `<div class="grelha g4"><div class="kpi clicavel" data-fu=""><span class="rot">Unidades</span><span class="val">${R.dados.unidades.length}</span></div><div class="kpi clicavel" data-fu="prim"><span class="rot">Escolas primárias</span><span class="val">${R.dados.unidades.filter(u => /Primária/.test(u.tipo || '')).length}</span></div><div class="kpi clicavel" data-fu="sec"><span class="rot">Escolas secundárias</span><span class="val">${R.dados.unidades.filter(u => /Secund/.test(u.tipo || '')).length}</span></div><div class="kpi clicavel" data-fu="semdir"><span class="rot">Sem director registado</span><span class="val">${linhas.filter(l => !l.dir && /Escola|Centro|Instituto/.test(l.tipo || '')).length}</span><span class="sub">${linhas.filter(l => !l.n).length} sem funcionários activos</span></div></div>
    <div class="cartao" style="margin-top:16px"><div class="barra-filtros"><label style="flex:1">Pesquisa<input id="u-q" type="search"></label><label>Tipo<select id="u-tipo"><option value="">Todos</option>${R.TIPOS_UNIDADE.map(t => `<option>${t}</option>`).join('')}</select></label></div><div id="t-un"></div></div>`;
  // 2.13 – cada cartão filtra a lista (primárias, secundárias, sem director)
  let grupo = (R.estado.filtroUnid || {}).grupo || ''; R.estado.filtroUnid = {};
  const noGrupo = u => !grupo || (grupo === 'prim' ? /Primária/.test(u.tipo || '') : grupo === 'sec' ? /Secund/.test(u.tipo || '') : grupo === 'semdir' ? (!u.dir && /Escola|Centro|Instituto/.test(u.tipo || '')) : true);
  const filtrar = () => { const q = R.semAcento(R.$('#u-q').value), t = R.$('#u-tipo').value; return linhas.filter(u => noGrupo(u) && (!q || R.semAcento([u.nome, u.postoAdministrativo, u.zip, u.localidade, u.dir, u.antigos].join(' ')).includes(q)) && (!t || u.tipo === t)); };
  const tab = R.tabela(R.$('#t-un'), { linhas: filtrar(), nomeExport: 'Escolas e sectores', ord: 0, cols: [{ l: 'Nome', k: 'nome', f: u => `<b>${R.esc(u.nome)}</b>${u.activa === false ? ' <span class="etiqueta cinza">inactiva</span>' : ''}` }, { l: 'Tipo', k: 'tipo' }, { l: 'Posto administrativo', k: 'postoAdministrativo' }, { l: 'ZIP', k: 'zip' }, { l: 'Director / gestor', k: 'dir', f: u => u.dir ? R.esc(u.dir) : '<span class="mudo">por registar</span>' }, { l: 'Director adjunto pedagógico', k: 'adj' }, { l: 'Contacto do director', k: 'telDir' }, { l: 'Funcionários', k: 'n', num: true }, { l: 'Mulheres', k: 'nm', num: true }, { l: 'Docentes', k: 'nd', num: true }, { l: 'Alunos', k: 'alunos', num: true }, { l: 'Turmas', k: 'turmas', num: true }, { l: 'Nomes anteriores', k: 'antigos' }], aoClicar: id => R.irPara('#/unidade/' + id) });
  R.$('#u-q').oninput = () => tab.actualizar(filtrar()); R.$('#u-tipo').onchange = () => tab.actualizar(filtrar());
  const marcar = () => el.querySelectorAll('[data-fu]').forEach(k => k.classList.toggle('activo', k.dataset.fu === grupo && !!grupo));
  el.querySelectorAll('[data-fu]').forEach(k => k.onclick = () => { grupo = grupo === k.dataset.fu ? '' : k.dataset.fu; marcar(); tab.actualizar(filtrar()); R.$('#t-un').scrollIntoView({ behavior: 'smooth', block: 'start' }); }); marcar();
  const n = R.$('#u-novo'); if (n) n.onclick = () => R.editarUnidade({ activa: true });
  const fu = R.$('#u-fundir'); if (fu) fu.onclick = R.fundirUnidades;
  const ua = R.$('#u-alunos'); if (ua) ua.onclick = R.importarAlunosTurmas;
});

R.rota('/unidade/:id', function (el, id) {
  const u = R.porId('unidades', id); if (!u) return R.irPara('#/unidades');
  const fs = R.dados.funcionarios.filter(f => f.unidadeId === id);
  const act = fs.filter(R.activo);
  el.innerHTML = `<div class="cab-pagina"><div class="tit"><a href="#/unidades" class="mudo" style="text-decoration:none">‹ Escolas e sectores</a><h1>${R.esc(u.nome)}</h1><p>${R.esc(u.tipo || '')} ${u.postoAdministrativo ? '· Posto Administrativo de ' + R.esc(u.postoAdministrativo) : ''} ${u.localidade ? '· Localidade de ' + R.esc(u.localidade) : ''} ${u.zip ? '· ZIP ' + R.esc(u.zip) : ''}</p></div><div class="accoes">${u.lat !== '' && u.lat != null ? `<a class="btn" href="#/mapa" id="u-mapa">${R.ic('map', 'p')} Ver no Mapa</a>` : ''}${R.pode('editar') ? `<button class="btn prim" id="u-ed">${R.ic('pencil', 'p')} Editar</button>` : ''}</div></div>
   <div class="grelha g4"><div class="kpi"><span class="rot">Funcionários activos</span><span class="val">${act.length}</span><span class="sub">${act.filter(f => f.sexo === 'F').length} mulheres</span></div><div class="kpi"><span class="rot">Docentes</span><span class="val">${act.filter(R.eDocente).length}</span></div><div class="kpi"><span class="rot">Alunos / turmas</span><span class="val">${u.alunos || '–'} / ${u.turmas || '–'}</span><span class="sub">${u.anoEstatistico ? 'dados de ' + R.esc(u.anoEstatistico) : ''}</span></div><div class="kpi"><span class="rot">Rácio aluno/professor</span><span class="val">${u.alunos && act.filter(R.eDocente).length ? Math.round(u.alunos / act.filter(R.eDocente).length) : '–'}</span></div></div>
   <div class="grelha g2" style="margin-top:16px"><div class="cartao"><h3>${R.ic('user-check')} Direcção da Escola</h3>${(() => { const d = R.directorDe(u), a = R.adjuntoDe(u); return `<table class="tab"><tbody><tr><td style="width:40%">Director / gestor</td><td>${d ? (d.id ? `<a href="#/funcionario/${d.id}"><b>${R.esc(d.nome)}</b></a>` : `<b>${R.esc(d.nome)}</b>`) + (d.origem === 'função' ? ' <span class="mudo">(pela função)</span>' : '') : '<span class="mudo">por registar – use «Editar»</span>'}</td></tr><tr><td>Director adjunto pedagógico</td><td>${a ? R.esc(a.nome) : '–'}</td></tr><tr><td>Contacto do director</td><td>${R.esc((d && d.tel) || '–')}</td></tr><tr><td>Nomeação do director</td><td>${u.dataNomeacaoDirector ? R.fd(u.dataNomeacaoDirector) : '–'}${u.despachoDirector ? ' · ' + R.esc(u.despachoDirector) : ''}</td></tr>${u.historicoNomes && u.historicoNomes.length ? `<tr><td>Nomes anteriores</td><td>${R.esc(R.nomesAnteriores(u))}</td></tr>` : ''}</tbody></table>`; })()}</div>
   <div class="cartao"><h3>${R.ic('graduation-cap')} Alunos e turmas por classe ${u.estatistica && u.estatistica.ano ? '(' + R.esc(u.estatistica.ano) + ')' : ''}</h3>${R.htmlClassesUnidade(u)}${R.pode('editar') ? `<button class="btn peq" id="u-classes" style="margin-top:8px">${R.ic('pencil', 'p')} Registar por Classe</button>` : ''}</div></div>
   <div class="cartao" style="margin-top:16px"><h3>Pessoal da Unidade</h3><div id="t-uf"></div></div>`;
  R.tabela(R.$('#t-uf'), { linhas: fs, nomeExport: 'Pessoal – ' + u.nome, tituloImpressao: 'LISTA DO PESSOAL – ' + u.nome.toUpperCase(), cols: [{ l: 'Nome', k: 'nome' }, { l: 'Sexo', k: 'sexo' }, { l: 'Carreira', k: 'carreira' }, { l: 'Função', k: 'funcao' }, { l: 'Classe/disciplina', k: 'disciplina' }, { l: 'Provimento', k: 'tipoProvimento' }, { l: 'Situação', v: f => f.situacao || 'Activo', f: R.etiquetaSituacao }], aoClicar: fid => R.irPara('#/funcionario/' + fid) });
  const b = R.$('#u-ed'); if (b) b.onclick = () => R.editarUnidade(u);
  const bc = R.$('#u-classes'); if (bc) bc.onclick = () => R.editarClassesUnidade(u);
  const bm = R.$('#u-mapa'); if (bm) bm.onclick = () => { R.estado.mapaFoco = u.id; R.estado.mapa = Object.assign(R.estado.mapa || {}, { escolas: true }); };
});

R.editarUnidade = async function (u) {
  const campos = [{ k: 'nome', l: 'Nome', req: true, w: 4 }, { k: 'tipo', l: 'Tipo', t: 'select', op: R.TIPOS_UNIDADE, w: 2 }, { k: 'sigla', l: 'Sigla / nível', w: 1 }, { k: 'codigo', l: 'Código da escola', w: 1 }, { k: 'postoAdministrativo', l: 'Posto administrativo', t: 'datalist', op: ['Fíngoe', 'Chipera', 'Malowera', 'Chiputo'].concat(R.uniq(R.dados.unidades.map(x => x.postoAdministrativo))), w: 2 }, { k: 'localidade', l: 'Localidade', t: 'datalist', op: () => R.uniq(R.dados.unidades.map(x => x.localidade)), w: 2 }, { k: 'lat', l: 'Latitude (graus decimais, ex.: -15.24)', w: 2, ph: '-15.xxxx' }, { k: 'lon', l: 'Longitude (graus decimais, ex.: 31.85)', w: 2, ph: '31.xxxx' }, { k: 'zip', l: 'ZIP', t: 'datalist', op: () => R.uniq(R.dados.unidades.map(x => x.zip)), w: 2 },
  { sep: 'Direcção da escola' }, { k: 'directorId', l: 'Director / gestor (funcionário da base)', t: 'func', w: 3 }, { k: 'director', l: 'Ou nome do director (se não estiver na base)', w: 3 }, { k: 'adjuntoId', l: 'Director adjunto pedagógico', t: 'func', w: 3 }, { k: 'telDirector', l: 'Contacto do director', w: 1 }, { k: 'dataNomeacaoDirector', l: 'Data de nomeação', t: 'date', w: 1 }, { k: 'despachoDirector', l: 'Despacho de nomeação', w: 1 },
  { sep: 'Contactos e estatística' }, { k: 'contacto', l: 'Contacto da escola', w: 2 }, { k: 'alunos', l: 'N.º de alunos', t: 'number', min: 0, w: 1 }, { k: 'turmas', l: 'N.º de turmas', t: 'number', min: 0, w: 1 }, { k: 'turmasEP', l: 'Turmas com professor único (EP)', t: 'number', w: 2 }, { k: 'povoado', l: 'Povoado', w: 2 }, { k: 'salas', l: 'Salas de aula', t: 'number', min: 0, w: 1 }, { k: 'anoEstatistico', l: 'Ano dos dados', t: 'number', w: 1 }, { k: 'activa', l: 'Unidade activa', t: 'check', w: 2 }, { k: 'observacoes', l: 'Observações', t: 'textarea', w: 6 }];
  const r = await R.modal({ titulo: u.id ? 'Editar unidade' : 'Nova unidade', largura: 'largo', corpo: R.form(campos, u), aoAbrir: m => R.ligarEscolhaFunc(m), botoes: [u.id && R.pode('admin') ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (R.dados.funcionarios.some(f => f.unidadeId === u.id)) { R.aviso('Há funcionários nesta unidade. Use «Fundir duplicados» ou desactive-a.', 'erro'); return false; } await R.eliminar('unidades', u.id); return 'x'; } } : null, { l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; const d = R.lerForm(m, u); if (u.id && ((u.nome && d.nome !== u.nome) || (u.tipo && d.tipo !== u.tipo))) { const h = (u.historicoNomes || []).slice(); h.push({ nome: u.nome, tipo: u.tipo || '', ate: R.hoje() }); d.historicoNomes = h; R.aviso('O nome ou o tipo anterior fica guardado em «Nomes anteriores».'); } for (const [k, a, b] of [['lat', -27, -10], ['lon', 30, 41]]) { const v = String(d[k] == null ? '' : d[k]).trim().replace(',', '.'); if (v === '') { d[k] = ''; continue; } if (isNaN(+v) || +v < a || +v > b) { R.aviso(`Coordenada inválida (${k === 'lat' ? 'latitude' : 'longitude'} deve estar entre ${a} e ${b}).`, 'erro'); return false; } d[k] = +v; } await R.gravar('unidades', d); } }].filter(Boolean) });
  if (r) R.encaminhar();
};

R.fundirUnidades = async function () {
  const us = R.ordenarPor(R.dados.unidades, u => u.nome);
  const opt = us.map(u => `<option value="${u.id}">${R.esc(u.nome)} (${R.dados.funcionarios.filter(f => f.unidadeId === u.id).length})</option>`).join('');
  // sugestões automáticas por semelhança de nome
  const sug = []; const k = u => R.chave(u.nome.replace(/^(EP1\/2|EP1|EP2|EPC|ES)\s*/i, '')) + '|' + (u.sigla || '');
  for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) { const a = k(us[i]), b = k(us[j]); if (a === b || (a.split('|')[1] === b.split('|')[1] && R.distancia(a, b) <= 2 && a.length > 6)) sug.push([us[i], us[j]]); }
  await R.modal({
    titulo: 'Fundir unidades duplicadas', largura: 'largo',
    corpo: `<p>Os funcionários da unidade de origem passam para a unidade de destino; a origem fica inactiva. Útil para nomes escritos de formas diferentes na base de dados antiga.</p>
     <div class="form"><div class="campo w3"><label>Origem (será desactivada)</label><select id="fu-o">${opt}</select></div><div class="campo w3"><label>Destino (fica)</label><select id="fu-d">${opt}</select></div></div>
     ${sug.length ? `<h4 style="margin-top:14px">Possíveis duplicados detectados (${sug.length})</h4><div style="max-height:220px;overflow:auto">${sug.slice(0, 60).map(([a, b]) => `<a class="alerta-item" data-o="${a.id}" data-d="${b.id}" style="margin-bottom:4px">⇄ ${R.esc(a.nome)} ↔ ${R.esc(b.nome)}</a>`).join('')}</div>` : ''}`,
    aoAbrir: m => m.querySelectorAll('[data-o]').forEach(a => a.onclick = () => { m.querySelector('#fu-o').value = a.dataset.o; m.querySelector('#fu-d').value = a.dataset.d; }),
    botoes: [{ l: 'Fechar', v: null }, {
      l: 'Fundir', cls: 'prim', acc: async m => {
        const o = m.querySelector('#fu-o').value, d = m.querySelector('#fu-d').value; if (o === d) { R.aviso('Escolha unidades diferentes.', 'erro'); return false; }
        const fs = R.dados.funcionarios.filter(f => f.unidadeId === o); const uo = R.porId('unidades', o), ud = R.porId('unidades', d);
        if (!await R.confirmar(`Passar ${fs.length} funcionário(s) de <b>${R.esc(uo.nome)}</b> para <b>${R.esc(ud.nome)}</b>?`)) return false;
        if (fs.length) await R.gravar('funcionarios', fs.map(f => Object.assign({}, f, { unidadeId: d })), true);
        await R.gravar('unidades', Object.assign({}, uo, { activa: false, fundidaEm: d }), true);
        R.aviso('Unidades fundidas.', 'ok'); R.encaminhar(); return false;
      }
    }]
  });
  R.encaminhar();
};
R.distancia = (a, b) => { const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9; const d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };

/* 2.5 – Alunos e turmas por classe (opcional; os totais da escola são a soma) */
R.htmlClassesUnidade = function (u) {
  const e = u.estatistica || {}; const cl = {}; Object.entries(e.classes || {}).forEach(([k, v]) => { cl[k.replace(/(\d)\.([ªº])/, '$1$2')] = v; });
  const ks = R.CLASSES_ENSINO.filter(k => cl[k] && (cl[k].t || cl[k].h || cl[k].m));
  if (!ks.length) return `<p class="mudo" style="margin:0">Só totais: ${u.alunos || '–'} alunos em ${u.turmas || '–'} turmas${u.anoEstatistico ? ' (' + R.esc(u.anoEstatistico) + ')' : ''}. O detalhe por classe é opcional.</p>`;
  const tot = ks.reduce((a, k) => ({ t: a.t + (+cl[k].t || 0), h: a.h + (+cl[k].h || 0), m: a.m + (+cl[k].m || 0) }), { t: 0, h: 0, m: 0 });
  return `<table class="tab"><thead><tr><th>Classe</th><th class="num">Turmas</th><th class="num">Rapazes</th><th class="num">Raparigas</th><th class="num">Total</th><th class="num">Alunos/turma</th></tr></thead><tbody>${ks.map(k => { const c = cl[k]; const t = (+c.h || 0) + (+c.m || 0); return `<tr><td>${k}</td><td class="num">${c.t || ''}</td><td class="num">${c.h || ''}</td><td class="num">${c.m || ''}</td><td class="num"><b>${t}</b></td><td class="num">${c.t ? Math.round(t / c.t) : ''}</td></tr>`; }).join('')}<tr class="total"><td>Total</td><td class="num">${tot.t}</td><td class="num">${tot.h}</td><td class="num">${tot.m}</td><td class="num">${tot.h + tot.m}</td><td class="num">${tot.t ? Math.round((tot.h + tot.m) / tot.t) : ''}</td></tr></tbody></table>`;
};
R.totaisClasses = function (cl) { let t = 0, a = 0; Object.values(cl || {}).forEach(c => { t += +c.t || 0; a += (+c.h || 0) + (+c.m || 0); }); return { turmas: t, alunos: a }; };
R.editarClassesUnidade = async function (u) {
  const e = u.estatistica || {}; const cl = {}; Object.entries(e.classes || {}).forEach(([k, v]) => { cl[k.replace(/(\d)\.([ªº])/, '$1$2')] = v; });
  const r = await R.modal({ titulo: 'Alunos e Turmas por Classe – ' + u.nome, largura: 'largo',
    corpo: `<div class="form"><div class="campo w2"><label>Ano lectivo</label><input type="number" id="ec-ano" value="${R.esc(e.ano || u.anoEstatistico || new Date().getFullYear())}"></div></div>
      <table class="tab" style="margin-top:8px"><thead><tr><th>Classe</th><th>Turmas</th><th>Rapazes</th><th>Raparigas</th></tr></thead><tbody>${R.CLASSES_ENSINO.map(k => `<tr><td>${k}</td>${['t', 'h', 'm'].map(c => `<td><input type="number" min="0" data-cl="${k}" data-c="${c}" value="${cl[k] && cl[k][c] != null ? cl[k][c] : ''}" style="width:100px"></td>`).join('')}</tr>`).join('')}</tbody></table><p class="mudo">Deixe em branco as classes que a escola não tem. Os totais de alunos e turmas da escola passam a ser a soma.</p>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: m => { const n = {}; m.querySelectorAll('[data-cl]').forEach(i => { if (i.value !== '') (n[i.dataset.cl] = n[i.dataset.cl] || {})[i.dataset.c] = +i.value; }); return { ano: +m.querySelector('#ec-ano').value || '', classes: n }; } }] });
  if (!r || r === true) return;
  const tot = R.totaisClasses(r.classes);
  await R.gravar('unidades', Object.assign({}, u, { estatistica: r, anoEstatistico: r.ano, alunos: tot.alunos || u.alunos, turmas: tot.turmas || u.turmas }));
  R.encaminhar();
};
/* Importação de alunos e turmas a partir do Excel: uma linha por escola (totais) ou por escola e classe (detalhe) */
R.importarAlunosTurmas = async function () {
  const r = await R.modal({ titulo: 'Alunos e Turmas a Partir do Excel', largura: 'largo',
    corpo: `<p style="margin-top:0">Use o modelo: uma linha por escola com os totais, <b>ou</b> uma linha por escola e classe (detalhe opcional). As escolas são reconhecidas pelo nome (também pelos nomes anteriores) ou pelo código.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="ia-mod">⬇ Modelo Excel</button><input type="file" id="ia-f" accept=".xlsx,.xls,.csv"></div><div id="ia-info" style="margin-top:10px"></div>`,
    aoAbrir: m => {
      m.querySelector('#ia-mod').onclick = () => R.exportarExcel('Modelo de Alunos e Turmas', [{ nome: 'Alunos e turmas', titulo: 'Modelo de Alunos e Turmas por Escola', linhas: [['Escola', 'Código', 'Ano Lectivo', 'Classe', 'Turmas', 'Rapazes', 'Raparigas', 'Total de Alunos']].concat(R.dados.unidades.filter(u => u.activa !== false && /Escola|Centro|Instituto/.test(u.tipo || '')).map(u => [u.nome, u.codigo || '', u.anoEstatistico || new Date().getFullYear(), '', u.turmas || '', '', '', u.alunos || ''])) }], { categoria: 'Modelo de recolha de dados', palavras: 'alunos; turmas; escolas' });
      m.querySelector('#ia-f').onchange = async ev => {
        const f = ev.target.files[0]; if (!f) return; const info = m.querySelector('#ia-info');
        try {
          const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0]];
          const linhas = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
          const iCab = linhas.findIndex(l => l.some(c => /^escola$/i.test(String(c).trim()))); if (iCab < 0) throw new Error('Não encontrei a coluna «Escola».');
          const cab = linhas[iCab].map(c => R.semAcento(String(c).trim().toLowerCase()));
          const col = re => cab.findIndex(c => re.test(c));
          const cE = col(/^escola/), cC = col(/^codigo/), cA = col(/^ano/), cK = col(/^classe/), cT = col(/^turmas/), cH = col(/^rapazes|^homens|^h$/), cM = col(/^raparigas|^mulheres|^m$/), cTot = col(/^total/);
          const chave = x => R.chave(String(x || '').replace(/^(EP1\/2|EP1|EP2|EPC|EP|EB|ESG1|ESG2|ESG|ES)\s+(de\s+)?/i, ''));
          const porU = {}; const naoReconhecidas = [];
          for (const l of linhas.slice(iCab + 1)) {
            const nome = String(l[cE] || '').trim(); if (!nome) continue;
            const u = R.dados.unidades.find(u => (cC >= 0 && l[cC] && String(u.codigo || '') === String(l[cC]).trim()) || chave(u.nome) === chave(nome) || (u.historicoNomes || []).some(h => chave(h.nome) === chave(nome)));
            if (!u) { naoReconhecidas.push(nome); continue; }
            const x = porU[u.id] = porU[u.id] || { u, ano: '', classes: {}, turmas: 0, alunos: 0, temClasse: false };
            if (cA >= 0 && l[cA]) x.ano = +l[cA] || x.ano;
            const k = cK >= 0 ? String(l[cK] || '').trim() : '';
            const t = +l[cT] || 0, h = cH >= 0 ? +l[cH] || 0 : 0, mm = cM >= 0 ? +l[cM] || 0 : 0, tot = cTot >= 0 ? +l[cTot] || 0 : 0;
            if (k) { const kk = R.CLASSES_ENSINO.find(c => R.chave(c) === R.chave(k.replace(/classe/i, '').trim()) || R.chave(c) === R.chave(k + 'ª')) || k; x.classes[kk] = { t, h, m: mm }; x.temClasse = true; }
            x.turmas += t; x.alunos += (h + mm) || tot;
          }
          const lista = Object.values(porU);
          info.innerHTML = `<div class="caixa-info ${lista.length ? 'ok' : 'aviso'}">${lista.length} escola(s) reconhecida(s)${naoReconhecidas.length ? `; não reconhecidas: ${R.esc(R.uniq(naoReconhecidas).slice(0, 12).join(', '))}${naoReconhecidas.length > 12 ? '…' : ''}` : ''}.</div>`;
          m._ia = lista;
        } catch (e) { info.innerHTML = `<div class="caixa-info perigo">${R.esc(e.message)}</div>`; m._ia = null; }
      };
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Importar', cls: 'prim', acc: async m => { if (!m._ia || !m._ia.length) { R.aviso('Escolha um ficheiro com escolas reconhecidas.', 'erro'); return false; } await R.gravar('unidades', m._ia.map(x => Object.assign({}, x.u, { alunos: x.alunos || x.u.alunos, turmas: x.turmas || x.u.turmas, anoEstatistico: x.ano || x.u.anoEstatistico }, x.temClasse ? { estatistica: { ano: x.ano || x.u.anoEstatistico, classes: x.classes } } : {})), true); R.aviso(m._ia.length + ' escola(s) actualizada(s).', 'ok'); } }] });
  if (r) R.encaminhar();
};

/* SGRH-Marávia – Importação e exportação de dados (Excel) */
'use strict';

R.SINONIMOS = {
  nome: ['nome', 'nome completo', 'nomes dos funcionarios', 'nome dos funcionarios', 'nome do funcionario', 'funcionario'], sexo: ['sexo', 'genero'], dataNasc: ['data de nascimento', 'data nasc', 'nascimento', 'dn'],
  naturalidade: ['naturalidade', 'natural', 'natural.'], nacionalidade: ['nacionalidade', 'nacion.'], carreira: ['carreira', 'carreira profissional'], classe: ['classe'], escalao: ['escalao', 'esc.', 'esc'],
  nivelTSU: ['nivel salarial', 'nivel tsu', 'nivel'], escalaoTSU: ['escalao tsu', 'escalao (tsu)'], funcao: ['funcao', 'cargo'], habLiterarias: ['habilitacoes literarias', 'h. literarias', 'hab. literarias', 'nivel academico'],
  habProfissionais: ['habilitacoes profissionais', 'h. profissionais', 'formacao prof/educ', 'formacao profissional'], especialidade: ['especialidade', 'area de formacao', 'tipo formacao'], tipoProvimento: ['tipo de provimento', 'est.vinc', 'estado do vinculo', 'provimento', 'vinculo'],
  vta: ['vta', 'visto ta', 'data do visto'], localOriginal: ['local de trabalho', 'instituicao l. servico', 'escola', 'local'], cracha: ['cracha', 'no cracha', 'n cracha', 'n.o cracha'], nuit: ['nuit'], bi: ['bi', 'n bi', 'bilhete de identidade'], telefone: ['cell', 'celular', 'telefone', 'contacto'],
  nProcesso: ['n processo', 'processo', 'no processo'], dataIngresso: ['inicfunc', 'inicio de funcoes', 'data de ingresso', 'vta ap.est.', 'ingresso'], disciplina: ['disciplina'], relacaoQuadro: ['relacao ao quadro', 'relacao com o quadro'], observacoes: ['observacoes', 'obs'], email: ['email', 'correio electronico'], nib: ['nib'],
};

R.rota('/importar', function (el) {
  el.innerHTML = R.cabPagina('Importar e Exportar', 'Traga dados de folhas Excel (bases de dados antigas, listas das escolas, e-SIP) e exporte toda a base para Excel.') +
    `<div class="grelha g2"><div class="cartao"><h3>📥 Importar funcionários de Excel</h3><p class="mudo">Passos: escolher ficheiro → folha → linha de cabeçalho → correspondência das colunas → pré-visualizar → importar. Os registos existentes podem ser actualizados (por crachá, NUIT ou nome).</p>
      ${R.pode('editar') ? '<input type="file" id="imp-fic" accept=".xlsx,.xls,.csv,.ods">' : '<div class="caixa-info aviso">O seu perfil não permite importar.</div>'}<div id="imp-passos" style="margin-top:12px"></div></div>
     <div class="cartao"><h3>📤 Exportar</h3><p>Exporta todas as colecções (funcionários, unidades, movimentos, ausências, avaliações, formação…) para um livro Excel com uma folha por colecção.</p><button class="btn prim" id="exp-tudo">⬇ Exportar Base Completa (Excel)</button>
      <h3 style="margin-top:20px">📦 Base de Dados (ficheiro JSON)</h3><p class="mudo">Por protecção dos dados pessoais, as bases não vêm dentro do programa: são fornecidas à parte (<kbd>base-inicial-RRH-2026.json</kbd> – Base de Dados de Outubro de 2026, com NUIT das folhas de salários e enquadramento TSU de 2023). Se o sistema já tem dados, a base é <b>fundida</b>: cada funcionário é reconhecido pelo NUIT, crachá ou nome e a ficha é actualizada; os novos são acrescentados. É feita uma cópia de segurança antes.</p>
      ${R.pode('admin') ? '<input type="file" id="seed-f" accept=".json"><button class="btn" id="seed" style="margin-top:8px">Carregar / Actualizar a Base</button>' : ''}
      <h3 style="margin-top:20px">📝 Modelo de importação</h3><p class="mudo">Folha Excel vazia com as colunas reconhecidas pelo sistema, para as escolas preencherem.</p><button class="btn" id="modelo">⬇ Transferir Modelo</button></div></div>` + R.cartaoModelosDados();
  R.ligarModelosDados(el);
  R.$('#exp-tudo').onclick = () => {
    const folhas = [];
    for (const c of ['funcionarios', 'unidades', 'movimentos', 'ausencias', 'avaliacoes', 'formacoes', 'requisicoes', 'documentos', 'quadro', 'agenda', 'processos', 'sugestoes', 'excepcoes']) {
      const arr = R.dados[c] || []; const ks = R.uniq([].concat(...arr.map(o => Object.keys(o)))).filter(k => !['pontos', 'plano', 'para', 'docsProcesso', 'campos', 'linhas'].includes(k));
      folhas.push({ nome: c, linhas: [ks].concat(arr.map(o => ks.map(k => { const v = o[k]; return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v; }))) });
    }
    R.exportarExcel('SGRH-Maravia base completa ' + R.hoje(), folhas, { titulo: 'Base de dados completa do SGRH-Marávia' });
  };
  const s = R.$('#seed'); if (s) s.onclick = async () => { const f = R.$('#seed-f').files[0]; if (!f) return R.aviso('Escolha o ficheiro da base (por exemplo base-inicial-RRH-2026.json).', 'erro'); let corpo; try { corpo = JSON.parse(await f.text()); } catch (e) { return R.aviso('O ficheiro não é JSON válido.', 'erro'); } await R.fundirBase(corpo); };
  R.$('#modelo').onclick = () => R.modeloImportacao();
  const fic = R.$('#imp-fic'); if (fic) fic.onchange = () => R.importarPasso1(fic.files[0]);
});

R.importarPasso1 = async function (file) {
  const p = R.$('#imp-passos');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  p.innerHTML = `<div class="form"><div class="campo w3"><label>Folha</label><select id="i-folha">${wb.SheetNames.map(n => `<option>${R.esc(n)}</option>`).join('')}</select></div><div class="campo w2"><label>Linha do cabeçalho</label><input type="number" id="i-cab" min="1" value="1"></div><div class="campo w1"><label>&nbsp;</label><button class="btn" id="i-ok">Seguinte ›</button></div></div><div id="i-map"></div>`;
  const detectar = () => { const ws = wb.Sheets[R.$('#i-folha').value]; const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }); let best = 0, bi = 0; aoa.slice(0, 30).forEach((r, i) => { const n = r.filter(v => Object.values(R.SINONIMOS).some(s => s.includes(R.semAcento(String(v)).trim()))).length; if (n > best) { best = n; bi = i; } }); R.$('#i-cab').value = bi + 1; };
  R.$('#i-folha').onchange = detectar; detectar();
  R.$('#i-ok').onclick = () => { const ws = wb.Sheets[R.$('#i-folha').value]; const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }); R.importarPasso2(aoa, +R.$('#i-cab').value - 1); };
};

R.importarPasso2 = function (aoa, ic) {
  const cab = aoa[ic] || []; const dados = aoa.slice(ic + 1).filter(r => r.some(v => v !== ''));
  const campos = R.camposFuncionario().filter(c => c.k && c.k !== 'unidadeId').map(c => [c.k, c.l]).concat([['localOriginal', 'Local de trabalho (texto)']]);
  const auto = h => { const t = R.semAcento(String(h)).trim(); for (const [k, ss] of Object.entries(R.SINONIMOS)) if (ss.includes(t)) return k; const c = campos.find(([, l]) => R.semAcento(l) === t); return c ? c[0] : ''; };
  R.$('#i-map').innerHTML = `<h4 style="margin-top:14px">Correspondência das colunas (${dados.length} linhas de dados)</h4><table class="simples"><tr><th>Coluna no Excel</th><th>Exemplo</th><th>Campo do sistema</th></tr>${cab.map((h, i) => `<tr><td>${R.esc(h || '(coluna ' + (i + 1) + ')')}</td><td><small>${R.esc(String((dados[0] || [])[i] instanceof Date ? R.iso(dados[0][i]) : (dados[0] || [])[i] || ''))}</small></td><td><select data-col="${i}"><option value="">– ignorar –</option>${campos.map(([k, l]) => `<option value="${k}" ${auto(h) === k ? 'selected' : ''}>${R.esc(l)}</option>`).join('')}</select></td></tr>`).join('')}</table>
   <div class="form" style="margin-top:10px"><div class="campo w3"><label>Registos existentes</label><select id="i-modo"><option value="actualizar">Actualizar se existir (crachá, NUIT ou nome) e acrescentar novos</option><option value="novos">Acrescentar só os novos</option><option value="todos">Acrescentar todos (sem verificar)</option></select></div><div class="campo w3"><label>Situação por omissão</label><select id="i-sit">${R.SITUACOES.map(s => `<option>${s}</option>`).join('')}</select></div></div>
   <button class="btn prim" id="i-imp" style="margin-top:10px">Pré-visualizar e Importar</button>`;
  R.$('#i-imp').onclick = async () => {
    const mapa = {}; R.$$('[data-col]').forEach(s => { if (s.value) mapa[s.dataset.col] = s.value; });
    if (!Object.values(mapa).includes('nome')) return R.aviso('Indique a coluna do nome.', 'erro');
    const modo = R.$('#i-modo').value, sit = R.$('#i-sit').value;
    const norm = (k, v) => {
      if (v instanceof Date) return R.iso(v);
      v = String(v).trim();
      if (['dataNasc', 'vta', 'dataIngresso', 'biValidade', 'biEmissao', 'dataPosse', 'dataNomeacao', 'dataCarreira', 'dataEscalao', 'dataNivel', 'fimContrato'].includes(k)) { const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/.exec(v); if (m) { let y = +m[3]; if (y < 100) y += y > 30 ? 1900 : 2000; return y + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0'); } if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10); if (/^\d{5}$/.test(v)) { const d = new Date(Math.round((+v - 25569) * 864e5)); return R.iso(d); } return ''; }
      if (k === 'sexo') return /^f/i.test(v) ? 'F' : /^m/i.test(v) ? 'M' : '';
      if (k === 'nome') return R.nomeProprio(v);
      if (k === 'carreira') { const m = /(?:docente\s*(?:de\s*)?|^dn)\s*n?\s*(\d)/i.exec(v); if (m) return 'Docente N' + m[1]; const c = R.CARREIRAS.find(c => R.chave(c.n) === R.chave(v)); return c ? c.n : v; }
      if (k === 'tipoProvimento') return /defin/i.test(v) ? 'Quadro Definitivo' : /provis/i.test(v) ? 'Quadro Provisório' : /contrat/i.test(v) ? 'Contratado' : v;
      if (k === 'nivelTSU') return v ? +v || '' : '';
      return v;
    };
    const recs = dados.map(r => { const o = {}; for (const [i, k] of Object.entries(mapa)) { const v = norm(k, r[i] ?? ''); if (v !== '') o[k] = v; } return o; }).filter(o => o.nome && o.nome.length > 3);
    // unidades a partir do texto do local
    const unPorChave = {}; R.dados.unidades.forEach(u => unPorChave[R.chave(u.nome)] = u.id);
    R.dados.funcionarios.forEach(f => { if (f.localOriginal && f.unidadeId) unPorChave[R.chave(f.localOriginal)] = unPorChave[R.chave(f.localOriginal)] || f.unidadeId; });
    const novasU = [];
    const existe = o => R.dados.funcionarios.find(f => (o.cracha && f.cracha && String(f.cracha) === String(o.cracha)) || (o.nuit && f.nuit && String(f.nuit) === String(o.nuit)) || R.chave(f.nome) === R.chave(o.nome));
    for (const o of recs) { if (modo === 'novos' && existe(o)) continue; if (o.localOriginal) { const k = R.chave(o.localOriginal); if (!unPorChave[k]) { const u = { id: 'U' + Date.now().toString(36) + novasU.length, nome: o.localOriginal, tipo: /^es\b/i.test(o.localOriginal) ? 'Escola Secundária' : /^ep|^epc/i.test(o.localOriginal) ? 'Escola Primária' : 'Outra', activa: true }; novasU.push(u); unPorChave[k] = u.id; } o.unidadeId = unPorChave[k]; } }
    let novos = 0, act = 0; const gravar = [];
    for (const o of recs) {
      let ex = null;
      if (modo !== 'todos') ex = existe(o);
      if (ex) { if (modo === 'actualizar') { gravar.push(Object.assign({}, ex, o)); act++; } }
      else { gravar.push(Object.assign({ situacao: sit, nacionalidade: 'Moçambicana', origemDados: 'Importação Excel ' + R.hoje() }, o)); novos++; }
    }
    if (!await R.confirmar(`Importar <b>${recs.length}</b> linhas: <b>${novos}</b> novos funcionários, <b>${act}</b> actualizações${novasU.length ? ', ' + novasU.length + ' novos locais de trabalho' : ''}?<br><small>É feita automaticamente uma cópia de segurança antes.</small>`)) return;
    await R.api('/api/copias', { method: 'POST' }).catch(() => { });
    if (novasU.length) await R.gravar('unidades', novasU, true);
    for (let i = 0; i < gravar.length; i += 300) await R.gravar('funcionarios', gravar.slice(i, i + 300), true);
    R.aviso(`Importação concluída: ${novos} novos, ${act} actualizados.`, 'ok');
    R.irPara('#/funcionarios');
  };
};

/* Funde uma base (JSON) com os dados existentes: reconhece funcionários por NUIT, crachá ou nome; unidades por código ou nome. */
R.fundirBase = async function (b) {
  const F = b.funcionarios || [], U = b.unidades || [], M = b.movimentos || [];
  if (!R.dados.funcionarios.length) { if (!await R.confirmar(`Carregar ${F.length} funcionários e ${U.length} unidades?`)) return; const r = await R.api('/api/base-inicial', { method: 'POST', corpo: b }); await R.carregarTudo(); R.aviso(r.novos + ' funcionários carregados.', 'ok'); return R.encaminhar(); }
  if (!await R.confirmar(`Fundir a base do ficheiro (${F.length} funcionários, ${U.length} unidades) com os dados actuais (${R.dados.funcionarios.length} funcionários)? As fichas reconhecidas são actualizadas com os dados do ficheiro (os campos vazios no ficheiro não apagam os existentes) e os nomes passam ao formato normal. Antes é feita uma cópia de segurança.`)) return;
  try { await R.api('/api/copias', { method: 'POST' }); } catch (e) { }
  R.aviso('A fundir a base… aguarde.');
  // 1. Unidades
  const mapaU = {}; const porCod = new Map(R.dados.unidades.filter(u => u.codigo).map(u => [u.codigo, u])); const porNomeU = new Map(R.dados.unidades.map(u => [R.chave(u.nome), u]));
  const unNovas = [], unAct = [];
  for (const u of U) {
    const ex = (u.codigo && porCod.get(u.codigo)) || porNomeU.get(R.chave(u.nome)) || (u.tipo === 'Serviço Distrital' && /sede/i.test(u.nome) && R.dados.unidades.find(x => x.tipo === 'Serviço Distrital' && /sede/i.test(x.nome)));
    if (ex) { mapaU[u.id] = ex.id; const d = Object.assign({}, ex); Object.entries(u).forEach(([k, v]) => { if (k !== 'id' && v !== '' && v != null && (d[k] === '' || d[k] == null || ['codigo', 'postoAdministrativo', 'localidade', 'lat', 'lon', 'povoado', 'zip', 'anoAbertura'].includes(k))) d[k] = v; }); unAct.push(d); }
    else { const d = Object.assign({}, u); delete d.id; d._orig = u.id; unNovas.push(d); }
  }
  for (let i = 0; i < unAct.length; i += 100) await R.gravar('unidades', unAct.slice(i, i + 100), true);
  for (const d of unNovas) { const o = d._orig; delete d._orig; const r = await R.gravar('unidades', d, true); mapaU[o] = (Array.isArray(r) ? r[0] : r).id; }
  // 2. Funcionários
  const ex = R.dados.funcionarios; const nuit = new Map(), cracha = new Map(), nome = new Map();
  ex.forEach(f => { if (f.nuit) nuit.set(String(f.nuit).replace(/\D/g, ''), f); if (f.cracha) cracha.set(String(f.cracha), f); const k = R.tokensNome(f.nome).join(' '); nome.set(k, nome.has(k) ? null : f); });
  const mapaF = {}, act = [], nov = []; const usados = new Set();
  for (const f of F) {
    let e = (f.nuit && nuit.get(String(f.nuit).replace(/\D/g, ''))) || (f.cracha && cracha.get(String(f.cracha))) || nome.get(R.tokensNome(f.nome).join(' '));
    if (e && usados.has(e.id)) e = null;
    const d = Object.assign({}, f); if (d.unidadeId) d.unidadeId = mapaU[d.unidadeId] || d.unidadeId; if (d.unidadeId && !R.porId('unidades', d.unidadeId) && !Object.values(mapaU).includes(d.unidadeId)) delete d.unidadeId;
    if (e) { usados.add(e.id); mapaF[f.id] = e.id; const m = Object.assign({}, e); Object.entries(d).forEach(([k, v]) => { if (['id', 'nProcesso', 'criadoEm', 'criadoPor'].includes(k)) return; if (v !== '' && v != null) m[k] = v; }); m.nome = R.nomeProprio(m.nome); act.push(m); }
    else { delete d.nProcesso; d._orig = d.id; delete d.id; d.nome = R.nomeProprio(d.nome); nov.push(d); }
  }
  ex.filter(f => !usados.has(f.id) && f.nome && f.nome === f.nome.toUpperCase()).forEach(f => act.push(Object.assign({}, f, { nome: R.nomeProprio(f.nome) })));
  let erros = 0; let np = parseInt(R.proximoNProcesso(), 10); nov.forEach(d => { d.nProcesso = String(np++).padStart(4, '0'); });
  for (let i = 0; i < act.length; i += 100) { try { await R.gravar('funcionarios', act.slice(i, i + 100), true); } catch (e) { for (const d of act.slice(i, i + 100)) { try { await R.gravar('funcionarios', d, true); } catch (e2) { const orig = R.porId('funcionarios', d.id) || {}; const msg = String(e2.message || e2); const d2 = Object.assign({}, d); if (/crach/i.test(msg)) d2.cracha = orig.cracha || ''; if (/NUIT/i.test(msg)) d2.nuit = orig.nuit || ''; if (/n\.º de processo/.test(msg)) d2.nProcesso = orig.nProcesso || ''; d2.observacoes = ((d2.observacoes || '') + ' Na fusão da base 2026: ' + msg.replace(/^Registo \d+ \([^)]*\):\s*/, '') + ' – verificar.').trim(); try { await R.gravar('funcionarios', d2, true); } catch (e3) { erros++; } } } } }
  for (let i = 0; i < nov.length; i += 50) { const lote = nov.slice(i, i + 50); const origs = lote.map(d => { const o = d._orig; delete d._orig; return o; }); try { const r = await R.gravar('funcionarios', lote, true); (Array.isArray(r) ? r : [r]).forEach((x, k) => mapaF[origs[k]] = x.id); } catch (e) { for (let k = 0; k < lote.length; k++) { try { const r = await R.gravar('funcionarios', lote[k], true); mapaF[origs[k]] = r.id; } catch (e2) { const msg = String(e2.message || e2); const d2 = Object.assign({}, lote[k]); if (/crach/i.test(msg)) d2.cracha = ''; if (/NUIT/i.test(msg)) d2.nuit = ''; if (/n\.º de processo/.test(msg)) d2.nProcesso = ''; d2.observacoes = ((d2.observacoes || '') + ' Na fusão da base 2026: ' + msg.replace(/^Registo \d+ \([^)]*\):\s*/, '') + ' – verificar (possível duplicado).').trim(); try { const r = await R.gravar('funcionarios', d2, true); mapaF[origs[k]] = r.id; } catch (e3) { erros++; } } } } }
  // 3. Movimentos (sem duplicar o mesmo acto)
  const movs = M.map(m => Object.assign({}, m, { funcionarioId: mapaF[m.funcionarioId], data: m.data || (m.ano ? m.ano + '-12-31' : R.hoje()) })).filter(m => m.funcionarioId && !R.dados.movimentos.some(x => x.funcionarioId === m.funcionarioId && x.tipo === m.tipo)).map(m => { delete m.id; return m; });
  for (let i = 0; i < movs.length; i += 100) { try { await R.gravar('movimentos', movs.slice(i, i + 100), true); } catch (e) { erros++; } }
  await R.carregarTudo();
  // unidades antigas que ficaram sem pessoal (substituídas pelos nomes oficiais da rede escolar) passam a inactivas
  const usadasU = new Set(R.dados.funcionarios.map(f => f.unidadeId)); const novasIds = new Set(Object.values(mapaU));
  const orfas = R.dados.unidades.filter(u => u.activa !== false && !usadasU.has(u.id) && !novasIds.has(u.id) && !u.codigo).map(u => Object.assign({}, u, { activa: false, observacoes: ((u.observacoes || '') + ' Inactiva desde a fusão da base 2026 (substituída pela rede escolar oficial).').trim() }));
  for (let i = 0; i < orfas.length; i += 100) { try { await R.gravar('unidades', orfas.slice(i, i + 100), true); } catch (e) { } }
  R.aviso(`Base fundida: ${act.length} fichas actualizadas, ${nov.length} novas, ${unNovas.length} unidades novas, ${movs.length} movimentos; ${orfas.length} unidades antigas sem pessoal ficaram inactivas${erros ? `; ${erros} registo(s) com erro (veja Qualidade dos Dados)` : ''}.`, 'ok');
  R.encaminhar();
};

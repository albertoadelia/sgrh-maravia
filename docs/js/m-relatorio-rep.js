/* SGRH-Marávia 2.1 – Relatório da Repartição de Recursos Humanos (mensal, trimestral, semestral, anual)
   Estrutura segundo o Relatório Anual RRH 2024 e o modelo trimestral 2026 da DPE: o sistema calcula as
   tabelas e um texto-base; o técnico completa e formata (negrito, justificação, listas) antes de imprimir. */
'use strict';
R.PERIODOS = { Mensal: 1, Trimestral: 3, Semestral: 6, Anual: 12 };
R.ROMANOS = n => { const v = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [a, r] of v) while (n >= a) { s += r; n -= a; } return s; };
R.periodo = function (tipo, ref) {
  const r = R.data(ref) || new Date(), m = R.PERIODOS[tipo] || 3;
  const ini = new Date(r.getFullYear(), Math.floor(r.getMonth() / m) * m, 1), fim = new Date(ini.getFullYear(), ini.getMonth() + m, 0);
  const ano = ini.getFullYear(), ord = ini.getMonth() / m + 1;
  const nome = tipo === 'Mensal' ? R.MESES[ini.getMonth()] + ' de ' + ano : tipo === 'Anual' ? 'Ano de ' + ano : ord + '.º ' + (tipo === 'Trimestral' ? 'Trimestre' : 'Semestre') + ' de ' + ano;
  const curto = tipo === 'Mensal' ? R.MESES[ini.getMonth()].toUpperCase() + '/' + ano : tipo === 'Anual' ? String(ano) : (R.ROMANOS(ord) + ' ' + (tipo === 'Trimestral' ? 'TRIMESTRE' : 'SEMESTRE') + ' ' + ano);
  return { de: R.iso(ini), ate: R.iso(fim), ano, nome, curto, tipo };
};

/* ------------------------------------------------------------------ Geração do relatório */
R.gerarRelatorioRep = function (P) {
  const noP = d => d && d >= P.de && d <= P.ate;
  const F = R.dados.funcionarios, act = F.filter(R.activo);
  const fn = id => R.porId('funcionarios', id) || {};
  const H = l => l.filter(f => f.sexo !== 'F').length, M = l => l.filter(f => f.sexo === 'F').length;
  const i = R.cfg.instituicao || {};
  let nT = 0; const tab = (titulo, cab, linhas, total = true) => {
    nT++;
    const tot = total && linhas.length ? ['Total'].concat(cab.slice(1).map((_, k) => linhas.reduce((s, l) => s + (typeof l[k + 1] === 'number' ? l[k + 1] : 0), 0))) : null;
    return `<p class="leg-tab"><b>Tabela ${nT}: ${R.esc(titulo)}</b></p><table class="tab-rel"><thead><tr>${cab.map(c => `<th>${R.esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((v, k) => `<td${k ? ' class="num"' : ''}>${typeof v === 'number' ? R.nn(v) : R.esc(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cab.length}">Sem registos no período.</td></tr>`}${tot ? `<tr class="total">${tot.map((v, k) => `<td${k ? ' class="num"' : ''}><b>${typeof v === 'number' ? R.nn(v) : v}</b></td>`).join('')}</tr>` : ''}</tbody></table><p class="fonte">Fonte: RRH, ${P.ano}</p>`;
  };
  const par = t => `<p style="text-align:justify;text-indent:0">${t}</p>`;
  const lista = itens => itens.length ? `<ol type="I" style="text-align:justify">${itens.map(t => `<li>${t}</li>`).join('')}</ol>` : '<p style="text-align:justify"><i>[Descreva aqui as actividades realizadas.]</i></p>';
  const ms = R.dados.movimentos.filter(m => noP(m.dataEfeito || m.data));
  const porTipo = t => ms.filter(m => (Array.isArray(t) ? t : [t]).includes(m.tipo));
  const pessoasDe = l => l.map(m => fn(m.funcionarioId));
  // efectivo no início do período (aproximação: activos + saídas no período − entradas no período)
  const entradas = porTipo(['Nomeação provisória', 'Contratação', 'Transferência (entrada)', 'Readmissão / reintegração']);
  const saidas = porTipo(['Aposentação', 'Falecimento', 'Expulsão', 'Demissão', 'Exoneração', 'Rescisão de contrato', 'Abandono de lugar', 'Transferência (saída)']);
  const antes = act.length - entradas.length + saidas.length;
  const varia = antes ? (100 * (act.length - antes) / antes) : 0;
  const cars = R.uniq(act.map(f => f.carreira || '(sem carreira)')).sort((a, b) => a.localeCompare(b, 'pt'));
  const quadro = f => !/Contrat|Agente do Estado/i.test(f.tipoProvimento || '');
  const sala = f => R.eDocente(f) && /^Professor/i.test(f.funcao || 'Professor');
  const linhasEf = cars.map(c => { const l = act.filter(f => (f.carreira || '(sem carreira)') === c); const q = l.filter(quadro), k = l.filter(f => !quadro(f)), s = l.filter(sala); return [c, M(q), q.length, M(k), k.length, M(l), l.length, M(s), s.length]; });
  const DIR = ['Director', 'Director Adjunto Pedagógico', 'Director Adjunto Administrativo', 'Chefe de Secretaria', 'Chefe de Repartição', 'Coordenador'];
  const tipoDir = f => { const x = R.semAcento(f.funcao || ''); if (/chefe.*secret/.test(x)) return 'Chefe de Secretaria'; if (/chefe.*repart/.test(x)) return 'Chefe de Repartição'; if (/adj.*(adm|ad\b)/.test(x)) return 'Director Adjunto Administrativo'; if (/adj|dap|daa|\bda\b/.test(x)) return 'Director Adjunto Pedagógico'; if (/^dir|director/.test(x)) return 'Director'; if (/coorden/.test(x)) return 'Coordenador'; return ''; };
  const dir = act.filter(f => tipoDir(f));
  const linhasDir = DIR.map(d => { const l = dir.filter(f => tipoDir(f) === d); return [d, H(l), M(l), l.length]; }).filter(l => l[3]);
  const adm = porTipo(['Nomeação provisória', 'Contratação']);
  const admCar = R.uniq(pessoasDe(adm).map(f => f.carreira || '–')).map(c => { const l = pessoasDe(adm).filter(f => (f.carreira || '–') === c); return [c, H(l), M(l), l.length]; });
  const tiposActos = R.uniq(ms.map(m => m.tipo));
  const est = m => /Conclu|Visado|Anotado/.test(m.estado || '') ? 'Concluído' : /Tribunal|TA/.test(m.estado || '') ? 'No TA' : 'Em curso';
  const linhasActos = tiposActos.map(t => { const l = ms.filter(m => m.tipo === t); return [t, l.filter(m => est(m) === 'Em curso').length, l.filter(m => est(m) === 'No TA').length, l.filter(m => est(m) === 'Concluído').length, l.length]; });
  const proc = R.dados.processos.filter(p => noP(p.dataConclusao) || noP(p.dataEntrada) || (p.historico || []).some(h => noP(h.data)));
  const procEsp = R.uniq(proc.map(p => p.especie));
  const docs = R.dados.documentos.filter(d => noP(d.data));
  const itensAdm = procEsp.map(e => { const l = proc.filter(p => p.especie === e); const c = l.filter(p => ['Concluído', 'Arquivado'].includes(p.estagio)).length; return `Feita a instrução e tramitação de ${R.nn(l.length)} processo(s) de ${R.esc(e.toLowerCase())}${c ? `, dos quais ${R.nn(c)} concluído(s)` : ''}${l.filter(p => p.estagio === 'Tribunal Administrativo').length ? `, encontrando-se ${R.nn(l.filter(p => p.estagio === 'Tribunal Administrativo').length)} no Tribunal Administrativo para efeitos de visto ou anotação` : ''}.`; })
    .concat(R.uniq(docs.map(d => d.titulo)).map(t => `Emitido(s) ${R.nn(docs.filter(d => d.titulo === t).length)} documento(s): ${R.esc(t.toLowerCase())}.`));
  const itensGest = [];
  const nProg = porTipo(['Progressão', 'Promoção', 'Mudança de carreira', 'Enquadramento na TSU']);
  if (nProg.length) itensGest.push(`Tramitados ${R.nn(nProg.length)} actos de desenvolvimento profissional (${R.uniq(nProg.map(m => m.tipo)).map(t => R.nn(nProg.filter(m => m.tipo === t).length) + ' de ' + t.toLowerCase()).join(', ')}).`);
  const nDef = porTipo('Nomeação definitiva'); if (nDef.length) itensGest.push(`Feita a instrução de ${R.nn(nDef.length)} processos de nomeação definitiva e a actualização das datas de anotação na base de dados.`);
  const transf = porTipo(['Transferência (entrada)', 'Transferência (saída)', 'Colocação / afectação']); if (transf.length) itensGest.push(`Realizadas ${R.nn(transf.length)} movimentações de pessoal (transferências e afectações): ${R.uniq(transf.map(m => m.tipo)).map(t => R.nn(transf.filter(m => m.tipo === t).length) + ' – ' + t.toLowerCase()).join('; ')}.`);
  const com = porTipo(['Nomeação em comissão de serviço', 'Cessação de comissão de serviço', 'Substituição', 'Acumulação de funções']); if (com.length) itensGest.push(`Tramitados ${R.nn(com.length)} actos relativos a cargos de direcção, chefia e confiança.`);
  const avs = R.dados.avaliacoes.filter(a => String(a.ano) === String(P.ano - 1) || noP(a.dataHomologacao)); if (avs.length) itensGest.push(`Lançadas ${R.nn(avs.length)} fichas de avaliação do desempenho dos Funcionários e Agentes do Estado.`);
  const forms = R.dados.formacoes.filter(x => noP(x.inicio));
  const acc = R.uniq(forms.map(x => x.titulo)).map(t => { const l = forms.filter(x => x.titulo === t).map(x => fn(x.funcionarioId)); const h = forms.find(x => x.titulo === t).horas; return [t, H(l), M(l), l.length, h ? h + ' h' : '']; });
  const aus = R.dados.ausencias.filter(a => noP(a.inicio));
  const ausT = R.uniq(aus.map(a => a.tipo)).map(t => { const l = aus.filter(a => a.tipo === t); return [t, l.length, l.reduce((s, a) => s + (+a.dias || 0), 0)]; });
  const desp = [['Falecidos', 'Falecimento'], ['Expulsão', 'Expulsão'], ['Demissão', 'Demissão'], ['Abandono', 'Abandono de lugar'], ['Transferência para outros sectores/distritos', 'Transferência (saída)'], ['Aposentação', 'Aposentação'], ['Exoneração / rescisão', ['Exoneração', 'Rescisão de contrato']]]
    .map(([r, t]) => { const l = pessoasDe(porTipo(t)); return [r, H(l), M(l), l.length]; });
  const prox = P.ano + 1;
  const apos = act.filter(f => (R.dataAposentacao(f) || '').startsWith(String(prox)));
  const aposL = [['Professores', apos.filter(R.eDocente)], ['Não docentes', apos.filter(f => !R.eDocente(f))]].map(([g, l]) => [g, H(l), M(l), l.length]);
  const prev = R.dados.ausencias.filter(a => noP(a.inicio) && /doen|junta|saude/i.test(R.semAcento(a.tipo || '')));
  const prevItens = [];
  if (porTipo('Aposentação').length) prevItens.push(`Tramitados ${R.nn(porTipo('Aposentação').length)} processo(s) de aposentação.`);
  if (porTipo('Falecimento').length) prevItens.push(`Registado(s) ${R.nn(porTipo('Falecimento').length)} falecimento(s), com instrução dos respectivos processos de subsídio de funeral e pensão de sobrevivência.`);
  if (prev.length) prevItens.push(`Acompanhados ${R.nn(prev.length)} caso(s) de doença ou junta de saúde (licenças registadas no período).`);
  const semNuit = act.filter(f => !f.nuit).length, comCracha = act.filter(f => f.cracha).length;
  const endiv = act.filter(f => f.folhaSalario && f.folhaSalario.totalAbonos && f.folhaSalario.liquido < f.folhaSalario.totalAbonos / 3);
  const corpo = `
  ${R.cabecalhoDoc('')}
  <div style="text-align:center;margin:40px 0 30px"><p style="font-size:20px;font-weight:bold;margin:0">RELATÓRIO ${P.tipo.toUpperCase()}</p><p style="font-size:16px;font-weight:bold;margin:6px 0">${R.esc(P.curto)}</p><p>${R.esc(i.local || 'Marávia')}, ${R.MESES[R.data(P.ate).getMonth()]} de ${P.ano}</p></div>
  <h2>1. Introdução</h2>
  ${par(`O presente relatório reporta as actividades executadas pela Repartição de Recursos Humanos no período de ${R.extenso(P.de)} a ${R.extenso(P.ate)} (${R.esc(P.nome.toLowerCase())}), no seguimento da operacionalização do plano anual de actividades de ${P.ano}. Entre as principais actividades desenvolvidas destacam-se os actos administrativos, a movimentação de pessoal, a actualização da base de dados e do e-SNGRH, a tramitação de processos de previdência social e o acompanhamento do cadastro e enquadramento dos funcionários na folha de salários.`)}
  <h2>1.1. Recursos Humanos</h2>
  ${par(`O Distrito contou, no fim do período, com um total de <b>${R.nn(act.length)}</b> Funcionários e Agentes do Estado, sendo <b>${R.nn(M(act))}</b> mulheres (${R.pct(M(act), act.length)}), observando-se ${varia === 0 ? 'estabilidade' : (varia > 0 ? 'um aumento' : 'uma redução') + ' na ordem de ' + R.num(Math.abs(varia), 2) + '%'} em comparação com o início do período, em que o universo era de ${R.nn(antes)}. Deste universo, ${R.nn(act.filter(f => !quadro(f)).length)} são contratados e ${R.nn(act.filter(sala).length)} são professores em sala de aulas.`)}
  ${tab('Efectivo de Recursos Humanos ' + P.nome, ['Carreira', 'Quadro M', 'Quadro HM', 'Contratado M', 'Contratado HM', 'Efectivo M', 'Efectivo HM', 'Em sala M', 'Em sala HM'], linhasEf)}
  ${tab('Corpo Directivo ' + P.ano, ['Função', 'H', 'M', 'HM'], linhasDir)}
  <h2>1.2. Actos Administrativos</h2>
  <h3>1.2.1. Admissões e Contratações</h3>
  ${par(adm.length ? `Durante o período em análise foram admitidos <b>${R.nn(adm.length)}</b> funcionários, sendo ${R.nn(M(pessoasDe(adm)))} mulheres, conforme a tabela abaixo.` : 'Durante o período em análise não se registaram admissões de pessoal. <i>[Indique as metas recebidas da DPE e o ponto de situação do concurso.]</i>')}
  ${tab('Admissões por carreira ' + P.nome, ['Carreira', 'H', 'M', 'HM'], admCar)}
  <h3>1.2.2. Ponto de Situação dos Actos Administrativos</h3>
  ${par('Durante o período em alusão, registou-se a realização dos seguintes actos administrativos.')}
  ${tab('Ponto de situação dos actos administrativos ' + P.nome, ['Acto', 'Em curso', 'No TA', 'Concluídos', 'Total'], linhasActos)}
  <h3>1.2.3. Outros Actos Administrativos</h3>
  ${par(`Dos ${R.nn(act.length)} Funcionários e Agentes do Estado existentes, ${R.nn(comCracha)} têm crachá e ${R.nn(act.length - semNuit)} têm NUIT registado${semNuit ? ` (faltando ${R.nn(semNuit)})` : ''}.${endiv.length ? ` Segundo a última folha de salários carregada, ${R.nn(endiv.length)} funcionários auferem menos de um terço do vencimento após os descontos.` : ''}`)}
  <h3>1.2.4. Administração de Pessoal</h3>
  ${lista(itensAdm)}
  <h3>1.2.5. Gestão de Pessoal e Normação</h3>
  ${lista(itensGest)}
  <h2>1.3. Formação e Capacitação</h2>
  ${par(acc.length ? `No período foram realizadas ${R.nn(acc.length)} acções de formação/capacitação, abrangendo ${R.nn(forms.length)} participações.` : 'Não foram registadas acções de capacitação no período. <i>[Complete se necessário.]</i>')}
  ${acc.length ? tab('Capacitações ' + P.nome, ['Tema', 'H', 'M', 'HM', 'Duração'], acc) : ''}
  <h2>1.4. Assiduidade</h2>
  ${tab('Ausências registadas ' + P.nome, ['Tipo', 'Registos', 'Dias'], ausT)}
  <h2>1.5. Previdência Social</h2>
  ${lista(prevItens)}
  <h3>1.5.1. Desperdício de Pessoal</h3>
  ${tab('Saídas de pessoal por motivo ' + P.nome, ['Motivo', 'H', 'M', 'HM'], desp)}
  <h3>1.5.2. Previsão de Aposentações ${prox}</h3>
  ${par(`Com base no limite de idade de ${R.cfg.idadeAposentacao || 65} anos (Lei n.º 10/2026), prevê-se que ${R.nn(apos.length)} funcionários atinjam a idade de aposentação em ${prox}.`)}
  ${tab('Previsão de aposentações ' + prox, ['Grupo', 'H', 'M', 'HM'], aposL)}
  <h2>1.6. Dificuldades</h2>
  <ul style="text-align:justify"><li><i>[Indique as dificuldades do período, por exemplo: abandono de professores, insuficiência de material informático, falta de transporte…]</i></li></ul>
  <h2>1.7. Perspectivas para o Período Seguinte</h2>
  <ul style="text-align:justify"><li><i>[Indique as actividades previstas.]</i></li></ul>
  <p style="text-align:center;margin-top:36px">${R.esc(i.local || 'Marávia')}, ${R.extenso(R.hoje() < P.ate ? R.hoje() : P.ate)}</p>
  <div style="text-align:center;margin-top:30px">${R.esc(i.cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}<br><br>_______________________________<br>${R.nomeAss(i, 'chefeRH')}</div>`;
  return `<div class="doc rel-doc">${corpo}</div>`;
};

/* ------------------------------------------------------------------ Páginas */
R.rota('/relatorio-rep', function (el) {
  if (!R.pode('editar')) { el.innerHTML = '<div class="caixa-info aviso">Esta área está reservada à equipa de Recursos Humanos.</div>'; return; }
  const l = R.ordenarPor(R.dados.relatorios || [], r => r.de).reverse();
  el.innerHTML = R.cabPagina('Relatório Periódico da Repartição', 'Relatórios mensais, trimestrais, semestrais e anuais da Repartição de Recursos Humanos, no formato do Relatório Anual RRH e do modelo trimestral da DPE. O sistema calcula as tabelas e um texto-base; o técnico completa, formata e justifica o texto antes de imprimir ou guardar em Word.', '<button class="btn prim" id="rr-novo">＋ Novo Relatório</button>') +
    `<div class="cartao"><div id="rr-t"></div></div>`;
  const podeEl = r => R.pode('gestor') || r.criadoPor === (R.eu || {}).utilizador;
  R.$('#rr-t').addEventListener('click', async ev => { const b = ev.target.closest('[data-rr-el]'); if (!b) return; ev.preventDefault(); ev.stopPropagation(); const r = R.porId('relatorios', b.dataset.rrEl); if (!r) return; const final = r.estado === 'Final'; if (!await R.confirmar(`Eliminar «${r.titulo}»${final ? ' (relatório FINAL)' : ' (rascunho)'}? Fica na reciclagem durante 30 dias e na auditoria.`, 'Eliminar relatório', 'perigo', 'Eliminar')) return; if (final && !await R.confirmar('É um relatório final. Confirma mesmo a eliminação?', 'Confirmação', 'perigo', 'Sim, eliminar')) return; try { await R.eliminar('relatorios', r.id); R.aviso('Relatório eliminado.', 'ok'); R.encaminhar(); } catch (e) { R.aviso(e.message, 'erro'); } }, true);
  R.tabela(R.$('#rr-t'), { linhas: l, exportar: false, cols: [{ l: 'Relatório', k: 'titulo', f: r => `<b>${R.esc(r.titulo)}</b>` }, { l: 'Periodicidade', k: 'tipo' }, { l: 'Período', v: r => r.de, f: r => R.fd(r.de) + ' a ' + R.fd(r.ate) }, { l: 'Estado', k: 'estado', f: r => `<span class="etiqueta ${r.estado === 'Final' ? 'verde' : 'lar'}">${R.esc(r.estado || 'Rascunho')}</span>` }, { l: 'Actualizado', v: r => r.actualizadoEm, f: r => R.fdh(r.actualizadoEm) + ' · ' + R.esc(r.actualizadoPor || r.criadoPor || '') }, { l: '', exportar: false, f: r => podeEl(r) ? `<button class="btn peq perigo" data-rr-el="${r.id}" title="Eliminar">${R.ic('trash-2', 'p')} Eliminar</button>` : '' }], aoClicar: id => R.irPara('#/relatorio-rep/' + id) });
  R.$('#rr-novo').onclick = async () => {
    const d = { tipo: 'Trimestral', ref: R.hoje() };
    const r = await R.modal({ titulo: 'Novo Relatório da Repartição', corpo: R.form([{ k: 'tipo', l: 'Periodicidade', t: 'select', op: Object.keys(R.PERIODOS), w: 3 }, { k: 'ref', l: 'Qualquer data dentro do período', t: 'date', w: 3 }], d) + '<p class="mudo">Ex.: trimestral com a data 15/05/2026 gera o II Trimestre de 2026 (01/04 a 30/06).</p>',
      botoes: [{ l: 'Cancelar', v: null }, { l: 'Gerar', cls: 'prim', acc: async m => { const x = R.lerForm(m, {}); const P = R.periodo(x.tipo, x.ref); const ex = (R.dados.relatorios || []).find(z => z.tipo === x.tipo && z.de === P.de); if (ex && !await R.confirmar('Já existe o relatório deste período. Abrir o existente?')) return false; if (ex) { R.irPara('#/relatorio-rep/' + ex.id); return 'x'; } const novo = await R.gravar('relatorios', { titulo: 'Relatório ' + x.tipo + ' – ' + P.nome, tipo: x.tipo, de: P.de, ate: P.ate, ano: P.ano, estado: 'Rascunho', html: R.gerarRelatorioRep(P) }, true); R.irPara('#/relatorio-rep/' + (novo && novo.id ? novo.id : '')); return 'x'; } }] });
    if (r === 'x') return;
  };
});

R.rota('/relatorio-rep/:id', function (el, id) {
  const r = R.porId('relatorios', id);
  if (!r) { el.innerHTML = '<div class="vazio">Relatório não encontrado.</div>'; return; }
  const P = R.periodo(r.tipo, r.de);
  el.innerHTML = R.cabPagina(r.titulo, `Período de ${R.fd(r.de)} a ${R.fd(r.ate)} · ${r.estado || 'Rascunho'}. Edite directamente no documento; use a barra para negrito, listas, alinhamento e justificação.`,
    `<button class="btn" id="rr-voltar">← Lista</button><button class="btn" id="rr-regen">↻ Recalcular com os Dados Actuais</button><button class="btn" id="rr-xls">⬇ Excel (Tabelas)</button><button class="btn" id="rr-word">⬇ Word</button><button class="btn" id="rr-imp">🖨 Imprimir</button><button class="btn prim" id="rr-grv">💾 Gravar</button>`, [['#/relatorio-rep', 'Relatórios da Repartição']]) +
    `<div class="cartao" style="padding:10px">${R.barraEditor('#rr-doc')}<div class="doc-editavel rel-editor" id="rr-doc" contenteditable="true" spellcheck="true" lang="pt">${r.html || ''}</div>
     <div style="display:flex;gap:10px;align-items:center;margin-top:10px"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="rr-final" ${r.estado === 'Final' ? 'checked' : ''}> Versão final (aprovada)</label><span class="mudo" id="rr-est"></span></div></div>`;
  const doc = R.$('#rr-doc'); let sujo = false;
  doc.addEventListener('input', () => { sujo = true; R.$('#rr-est').textContent = 'Alterações por gravar…'; });
  const gravar = async () => { await R.gravar('relatorios', Object.assign({}, r, { html: doc.innerHTML, estado: R.$('#rr-final').checked ? 'Final' : 'Rascunho' })); sujo = false; R.$('#rr-est').textContent = 'Gravado às ' + new Date().toLocaleTimeString('pt-PT'); };
  R.$('#rr-grv').onclick = gravar;
  clearInterval(R._rrAuto); R._rrAuto = setInterval(() => { if (!document.body.contains(doc)) return clearInterval(R._rrAuto); if (sujo) gravar(); }, 60000);
  R.$('#rr-voltar').onclick = () => R.irPara('#/relatorio-rep');
  R.$('#rr-regen').onclick = async () => { if (!await R.confirmar('Recalcular todo o relatório com os dados actuais? O texto que escreveu será substituído (grave uma cópia em Word antes, se precisar).')) return; doc.innerHTML = R.sanitizarHTML(R.gerarRelatorioRep(P)); sujo = true; }; // 2.14.5 (auditoria B)
  const html = () => R.comIndices ? R.comIndices(doc.innerHTML) : doc.innerHTML; // 2.13 – índices e siglas
  R.$('#rr-imp').onclick = () => R.imprimir(html(), r.titulo);
  R.$('#rr-word').onclick = () => R.baixarWord(r.titulo, html(), r.titulo, { assunto: 'Relatório de actividades da Repartição de Recursos Humanos', palavras: 'relatório; recursos humanos; ' + r.tipo.toLowerCase() + '; ' + P.ano });
  R.$('#rr-xls').onclick = () => {
    const folhas = Array.from(doc.querySelectorAll('table')).map((t, k) => { const leg = t.previousElementSibling && /Tabela/.test(t.previousElementSibling.textContent) ? t.previousElementSibling.textContent.trim() : 'Tabela ' + (k + 1); return { nome: ('T' + (k + 1) + ' ' + leg.replace(/^Tabela \d+:\s*/, '')).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), titulo: leg, linhas: Array.from(t.rows).map(tr => Array.from(tr.cells).map(c => { const v = c.textContent.trim(); return /^\d+$/.test(v) ? +v : v; })) }; });
    if (!folhas.length) return R.aviso('O relatório não tem tabelas.', 'erro');
    R.exportarExcel(r.titulo, folhas, { titulo: r.titulo });
  };
});

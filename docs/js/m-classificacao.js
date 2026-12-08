/* SGRH-Marávia 2.5 – Modelos de fichas de classificação por ano. Autor: Alberto Adélia Manhice.
   – Folha de Classificação do Pessoal Docente (modelo antigo, 12 indicadores, 3 períodos, 200 pontos);
   – Ficha de Classificação Anual do Pessoal Docente (Resolução n.º 19/2019);
   – Fichas do SAD 2026 (Decreto n.º 69/2026).
   O modelo de cada ano escolhe-se em «Avaliação › Modelos por ano»; os anos passados podem ser lançados
   com o modelo que estava em vigor. No modelo antigo guarda-se o total (0–200) e, para os gráficos e
   comparações, a equivalência em 0–20 (total ÷ 10). */
'use strict';

R.IND_200 = [ // 2.18.0: textos e pontos da folha oficial (Resolução n.º 10/2002, de 22 de Maio, Anexo)
  { t: 'Pontualidade', d: 'N.º de atrasos no período', op: [[10, '0 atrasos'], [8, '1 a 6 atrasos'], [5, '7 a 14 atrasos'], [2, '15 a 21 atrasos'], [0, 'Mais de 21 atrasos']] },
  { t: 'Assiduidade', d: 'N.º de faltas no período (a folha imprime «Pontualidade» por engano)', op: [[20, '0 a 3 faltas justificadas'], [15, '4 a 9 faltas justificadas'], [10, '10 a 14 faltas justificadas'], [5, 'Mais de 14 faltas justificadas'], [0, 'Faltas injustificadas']] },
  { t: 'Apresentação e compostura', d: 'Apresentação e compostura', op: [[12, 'Decente/boas maneiras'], [10, 'Decente'], [5, 'Descuidada']] },
  { t: 'Métodos de mediação da aula', d: 'Planificação e adequação dos métodos à turma', op: [[15, 'Planifica e adequa os métodos à turma'], [12, 'Planifica e não adequa os métodos à turma'], [5, 'Não planifica']] },
  { t: 'Domínio científico dos conteúdos', d: 'Domínio científico dos conteúdos', op: [[20, 'Domina os conteúdos e ajuda os colegas'], [15, 'Domina os conteúdos'], [12, 'Não domina/esforça-se em aprender'], [3, 'Não domina nem se esforça em aprender']] },
  { t: 'Atitude educativa', d: 'Atitude educativa', op: [[14, 'Educa e mantém a disciplina'], [12, 'Impõe a disciplina'], [5, 'Não mantém a disciplina']] },
  { t: 'Cumprimento das normas', d: 'Cumprimento das normas', op: [[15, 'Cumpre as normas e difunde os símbolos nacionais'], [12, 'Cumpre as normas e não difunde os símbolos nacionais'], [5, 'Cumpre irregularmente'], [2, 'Não cumpre']] },
  { t: 'Participação na planificação em grupo', d: 'Grupo de disciplina, de classe ou ZIP', op: [[12, 'Contribui e participa regularmente'], [10, 'Participa'], [4, 'Não participa']] },
  { t: 'Produção e utilização dos manuais didácticos', d: 'Produção e utilização dos manuais didácticos', op: [[12, 'Produz, utiliza e conserva'], [10, 'Utiliza e conserva'], [8, 'Utiliza'], [5, 'Não utiliza nem conserva']] },
  { t: 'Formas de cumprimento dos programas de ensino', d: 'Formas de cumprimento dos programas de ensino', op: [[25, 'Cumpre e procura alternativas para atingir os objectivos'], [20, 'Não cumpre mas atinge os objectivos'], [0, 'Não cumpre nem atinge os objectivos']] },
  { t: 'Cumprimento de prazos', d: 'Cumprimento de prazos', op: [[25, 'Cumpre e apresenta trabalhos de qualidade'], [15, 'Cumpre mas não apresenta trabalhos de qualidade'], [0, 'Não cumpre nem apresenta trabalhos de qualidade']] },
  { t: 'Rendimento pedagógico', d: 'Percentagem de aproveitamento dos alunos', op: [[20, '80% ou mais'], [15, '60% a 79%'], [12, '50% a 59%'], [10, '40% a 49%'], [8, 'Menos de 40%']] },
];
R.MAX_200 = R.IND_200.map(x => Math.max(...x.op.map(o => o[0])));
R.mencao200 = t => t == null || isNaN(t) ? '' : t >= 170 ? 'Muito Bom' : t >= 140 ? 'Bom' : t >= 100 ? 'Regular' : 'Mau';

/* entra na lista de fichas, com os indicadores como «critérios» (para o radar, normalizados a 0–20) */
R.SAD.docente200 = { nome: 'Folha de Classificação do Pessoal Docente (Resolução n.º 10/2002 – 200 pontos)', anual: true, modelo200: true, grupos: [{ g: 'I', t: 'Indicadores', peso: 1, c: R.IND_200.map(x => x.t) }] };
(function () {
  const pc = R.pontosCriterios;
  R.pontosCriterios = function (a) {
    if (a.categoria !== 'docente200') return pc(a);
    const p = (a.pontos || {}).s1 || {};
    return R.IND_200.map((x, i) => { const v = p['0-' + i]; return { g: 'I', c: x.t, curto: x.t, v: v === '' || v == null ? null : +v / R.MAX_200[i] * 20 }; });
  };
  const cs = R.calcSAD;
  R.calcSAD = function (cat, pontos) {
    if (cat !== 'docente200') return cs(cat, pontos);
    let t = 0, completo = true; R.IND_200.forEach((_, i) => { const v = pontos && pontos['0-' + i]; if (v === '' || v == null) completo = false; else t += +v; });
    return { total: Math.round(t) / 10, total200: Math.round(t * 100) / 100, grupos: [{ g: 'I', media: t, pond: t / 10 }], completo };
  };
})();

/* modelo em vigor em cada ano (pode ser mudado na configuração) */
R.MODELOS_ANO_PADRAO = ano => ano <= 2019 ? 'docente200' : ano <= 2026 ? 'docente' : 'sad2026'; // 2.18.0: o SAD só deve começar em 2027 (capacitação); é só a proposta – qualquer modelo pode ser escolhido
R.modeloDoAno = function (ano, f) {
  const m = ((R.cfg.modelosPorAno || {})[ano]) || R.MODELOS_ANO_PADRAO(+ano);
  const docenteSala = f ? R.emSala(f) : true;
  if (m === 'sad2026') return f ? R.categoriaSAD(f) : 'tecnico';
  if (!docenteSala) return f ? (R.categoriaSAD(f) === 'docente' ? 'tecnico' : R.categoriaSAD(f)) : 'tecnico';
  return m;
};
R.NOMES_MODELO_ANO = { docente200: 'Docente 2002 (200 pontos)', docente: 'Ficha Anual – Resolução n.º 19/2019', sad2026: 'Fichas do SAD 2026 (Decreto n.º 69/2026)' };
R.configurarModelosAno = async function () {
  const anoAct = new Date().getFullYear(); const anos = []; for (let a = 2010; a <= anoAct + 1; a++) anos.push(a);
  const atual = R.cfg.modelosPorAno || {};
  const r = await R.modal({ titulo: 'Modelo de Ficha de Classificação por Ano', largura: 'largo',
    corpo: `<p style="margin-top:0">Escolha o modelo que estava em vigor em cada ano para o pessoal docente em sala de aula. O restante pessoal é avaliado nas fichas do SAD. Proposta inicial: até 2019 a folha de 200 pontos (Resolução n.º 10/2002); de 2020 a 2026 a Resolução n.º 19/2019; desde 2027 o SAD. Mude sempre que a folha em papel for de outro modelo.</p>
      <div style="max-height:52vh;overflow:auto"><table class="tab"><thead><tr><th>Ano</th><th>Modelo</th></tr></thead><tbody>${anos.map(a => `<tr><td><b>${a}</b></td><td><select data-ano="${a}">${Object.entries(R.NOMES_MODELO_ANO).map(([k, n]) => `<option value="${k}" ${(atual[a] || R.MODELOS_ANO_PADRAO(a)) === k ? 'selected' : ''}>${n}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`,
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: m => { const o = {}; m.querySelectorAll('[data-ano]').forEach(s => { if (s.value !== R.MODELOS_ANO_PADRAO(+s.dataset.ano)) o[s.dataset.ano] = s.value; }); return o; } }] });
  if (!r || r === true) return;
  await R.gravarConfig(Object.assign({}, R.cfg, { modelosPorAno: r }));
};

/* Editor da folha antiga: 12 indicadores × 3 períodos; média de cada indicador; total = soma das médias */
R.editarFicha200 = async function (f, ano, a) {
  a = a ? JSON.parse(JSON.stringify(a)) : Object.assign(R.fichaSADNova(f, ano), { categoria: 'docente200' });
  a.periodos = a.periodos || { p1: {}, p2: {}, p3: {} };
  const sel = (i, p) => `<select data-i="${i}" data-p="${p}"><option value="">–</option>${R.IND_200[i].op.map(([v, l]) => `<option value="${v}" ${String(a.periodos[p][i]) === String(v) ? 'selected' : ''}>${v} – ${R.esc(l)}</option>`).join('')}</select>`;
  const r = await R.modal({ titulo: `Folha de classificação (modelo antigo) – ${f.nome} – ${ano}`, largura: 'mlargo',
    corpo: `<div class="form">${R.form([{ k: 'classeDisciplina', l: 'Classe / disciplina', w: 3 }, { k: 'avaliador', l: 'Avaliador (Director da Escola)', w: 3 }, { k: 'dataClassificacao', l: 'Data da classificação final', t: 'date', w: 3 }], { classeDisciplina: a.classeDisciplina || f.disciplina || '', avaliador: a.avaliador || '', dataClassificacao: a.dataClassificacao || '' })}</div>
      ${(() => { const sc = (R.dados.anexos || []).filter(x => x.funcionarioId === f.id && x.categoria === 'Ficha de avaliação' && String(x.ano || '') === String(ano)); return sc.length && R.pode('editar') ? `<div class="caixa-info">${R.ic('paperclip', 'p')} Folhas digitalizadas: ${sc.map(x => `<a href="#" data-ver-scan="${R.esc(x.id)}">${R.esc(x.nomeOriginal || 'folha')}</a> <button type="button" class="btn peq" data-ler-scan="${R.esc(x.id)}">${R.ic('scan-text', 'p')} Ler a folha</button>`).join(' · ')}</div>` : ''; })()}
      <div class="tabela-env"><table class="tab"><thead><tr><th>Indicador</th><th>1º período</th><th>2º período</th><th>3º período</th><th class="num">Média</th></tr></thead><tbody>${R.IND_200.map((x, i) => `<tr><td><b>${i + 1}. ${R.esc(x.t)}</b><br><small class="mudo">${R.esc(x.d)} (máx. ${R.MAX_200[i]})</small></td><td>${sel(i, 'p1')}</td><td>${sel(i, 'p2')}</td><td>${sel(i, 'p3')}</td><td class="num" data-med="${i}"></td></tr>`).join('')}
      <tr class="total"><td>Total (máximo 200)</td><td class="num" data-tp="p1"></td><td class="num" data-tp="p2"></td><td class="num" data-tp="p3"></td><td class="num" id="f2-tot"></td></tr></tbody></table></div>
      <p id="f2-men" style="font-weight:600"></p><p class="mudo">Menções: Muito Bom 170–200 · Bom 140–169 · Regular 100–139 · Mau menos de 100. Para os gráficos usa-se a equivalência em 0–20 (total ÷ 10).</p>
      <div class="form">${R.form([{ k: 'despacho', l: 'Despacho', t: 'textarea', w: 3 }, { k: 'observacoes', l: 'Observações', t: 'textarea', w: 3 }], { despacho: a.despacho || '', observacoes: a.observacoes || '' })}</div>`,
    aoAbrir: m => {
      const calc = () => {
        let tot = 0, temTudo = true;
        R.IND_200.forEach((_, i) => { const vs = ['p1', 'p2', 'p3'].map(p => m.querySelector(`[data-i="${i}"][data-p="${p}"]`).value).filter(v => v !== '').map(Number); const md = vs.length ? vs.reduce((x, y) => x + y, 0) / vs.length : null; m.querySelector(`[data-med="${i}"]`).textContent = md == null ? '' : R.num(md, 1); if (md == null) temTudo = false; else tot += md; });
        ['p1', 'p2', 'p3'].forEach(p => { let t = 0, n = 0; R.IND_200.forEach((_, i) => { const v = m.querySelector(`[data-i="${i}"][data-p="${p}"]`).value; if (v !== '') { t += +v; n++; } }); m.querySelector(`[data-tp="${p}"]`).textContent = n ? t : ''; });
        m.querySelector('#f2-tot').textContent = R.num(tot, 1);
        m.querySelector('#f2-men').textContent = `Classificação final: ${R.num(tot, 1)} pontos – ${R.mencao200(tot)}${temTudo ? '' : ' (incompleta)'}`;
      };
      m.querySelectorAll('select[data-i]').forEach(s => s.onchange = calc); calc();
      // 2.14 – D-2: leitura da folha trimestral anexada (3 períodos); valores ajustados à opção mais próxima
      m.querySelectorAll('[data-ver-scan]').forEach(l => l.onclick = e => { e.preventDefault(); const x = R.porId('anexos', l.dataset.verScan); if (x) R.verFicheiro('/anexos/' + x.ficheiro, x.nomeOriginal || 'Folha', x.mime); });
      m.querySelectorAll('[data-ler-scan]').forEach(b => b.onclick = async () => {
        const x = R.porId('anexos', b.dataset.lerScan); if (!x) return;
        try {
          const r = await R.lerFichaAnexada({ anexo: x, categoria: 'docente200', ano, so200: true }); if (!r) return;
          ['p1', 'p2', 'p3'].forEach(p => Object.entries(r.notas[p] || {}).forEach(([i, v]) => { const sel = m.querySelector(`[data-i="${i}"][data-p="${p}"]`); if (!sel) return; const ops = R.IND_200[+i].op.map(o => o[0]); const prox = ops.reduce((x, y) => Math.abs(y - v) < Math.abs(x - v) ? y : x, ops[0]); sel.value = String(prox); }));
          const fx = (k, v) => { const e = m.querySelector(`[name="${k}"],#f-${k},[data-k="${k}"]`); if (e && v) e.value = v; };
          fx('avaliador', r.campos.avaliador); fx('observacoes', r.campos.observacoes); fx('despacho', r.campos.despacho);
          a.anexoOrigem = x.id; a.lidoDaFichaEm = r.lidoEm || ''; calc(); R.aviso('Valores lidos da folha. Confira e carregue em «Gravar».', 'ok');
        } catch (e) { R.erro(e); }
      });
    },
    botoes: [{ l: 'Cancelar', v: null }, { l: 'Gravar', cls: 'prim', acc: m => {
      const per = { p1: {}, p2: {}, p3: {} }; m.querySelectorAll('select[data-i]').forEach(s => { if (s.value !== '') per[s.dataset.p][s.dataset.i] = +s.value; });
      const s1 = {}; R.IND_200.forEach((_, i) => { const vs = ['p1', 'p2', 'p3'].map(p => per[p][i]).filter(v => v != null); if (vs.length) s1['0-' + i] = Math.round(vs.reduce((x, y) => x + y, 0) / vs.length * 100) / 100; });
      const ex = R.lerForm(m);
      return Object.assign(ex, { periodos: per, s1 });
    } }] });
  if (!r || r === true) return;
  const tot = Object.values(r.s1).reduce((x, y) => x + y, 0);
  Object.assign(a, { categoria: 'docente200', periodos: r.periodos, pontos: { s1: r.s1, s2: {} }, total200: Math.round(tot * 10) / 10, mencao200: R.mencao200(tot), final: Object.keys(r.s1).length ? Math.round(tot) / 10 : '', classeDisciplina: r.classeDisciplina, avaliador: r.avaliador, dataClassificacao: r.dataClassificacao, despacho: r.despacho, observacoes: r.observacoes, modelo: 'Folha antiga (200 pontos)' });
  await R.gravar('avaliacoes', a);
  R.aviso('Folha de classificação gravada.', 'ok');
  R.encaminhar();
};

/* Impressão da folha antiga (com cabeçalho da folha original) */
R.htmlFicha200 = function (a, f) {
  const e = R.esc; const i = R.cfg.instituicao || {}; const per = a.periodos || { p1: {}, p2: {}, p3: {} };
  const tp = p => { let t = 0, n = 0; R.IND_200.forEach((_, k) => { if (per[p][k] != null) { t += +per[p][k]; n++; } }); return n ? t : ''; };
  return R.cabecalhoDoc('FOLHA DE CLASSIFICAÇÃO DO PESSOAL DOCENTE') + `
   <table><tbody><tr><td style="width:18%"><b>Província</b></td><td>${e((i.provincia || 'Província de Tete').replace(/^PROVÍNCIA DE /i, ''))}</td><td style="width:18%"><b>Distrito</b></td><td>${e((i.local || 'Marávia'))}</td></tr>
    <tr><td><b>Nome</b></td><td colspan="3">${e(f.nome)}</td></tr>
    <tr><td><b>Carreira</b></td><td>${e(f.carreira || '')}</td><td><b>Classe / escalão</b></td><td>${e(R.classeAntiga(f) || R.nivelEsc(f))}</td></tr>
    <tr><td><b>Escola</b></td><td>${e(R.local(f))}</td><td><b>Classe / disciplina</b></td><td>${e(a.classeDisciplina || f.disciplina || '')}</td></tr>
    <tr><td><b>Ano</b></td><td>${e(a.ano)}</td><td><b>Avaliador</b></td><td>${e(a.avaliador || '')}</td></tr></tbody></table>
   <table><thead><tr><th>Indicadores</th><th style="width:11%;text-align:center">1º período</th><th style="width:11%;text-align:center">2º período</th><th style="width:11%;text-align:center">3º período</th><th style="width:11%;text-align:center">Média</th></tr></thead><tbody>
    ${R.IND_200.map((x, k) => { const vs = ['p1', 'p2', 'p3'].map(p => per[p][k]); const v = vs.filter(z => z != null); return `<tr><td>${k + 1}. ${e(x.t)} <small>(máx. ${R.MAX_200[k]})</small></td>${vs.map(z => `<td style="text-align:center">${z != null ? z : ''}</td>`).join('')}<td style="text-align:center">${v.length ? R.num(v.reduce((s, y) => s + y, 0) / v.length, 1) : ''}</td></tr>`; }).join('')}
    <tr class="total"><td>Total</td><td style="text-align:center">${tp('p1')}</td><td style="text-align:center">${tp('p2')}</td><td style="text-align:center">${tp('p3')}</td><td style="text-align:center">${a.total200 != null ? R.num(+a.total200, 1) : ''}</td></tr></tbody></table>
   <p><b>Classificação final:</b> ${a.total200 != null ? R.num(+a.total200, 1) + ' pontos' : '______'} – <b>${e(a.mencao200 || R.mencao200(+a.total200))}</b> &nbsp; (Muito Bom 170–200 · Bom 140–169 · Regular 100–139 · Mau &lt; 100)${a.dataClassificacao ? ' · Data: ' + R.fd(a.dataClassificacao) : ''}</p>
   <table><thead><tr><th>Período</th><th style="text-align:center">O Avaliador</th><th style="text-align:center">O Avaliado</th><th style="text-align:center">O Director</th></tr></thead><tbody>${['1º', '2º', '3º'].map(p => `<tr><td>${p} período</td><td style="height:34px"></td><td></td><td></td></tr>`).join('')}</tbody></table>
   <p><b>Despacho:</b> ${e(a.despacho || '')}</p><p><b>Observações:</b> ${e(a.observacoes || '')}</p>
   <p class="peq">Documento confidencial. Reproduzido pelo SGRH-Marávia a partir da folha de classificação de ${e(a.ano)}.</p>`;
};
(function () {
  const orig = R.imprimirSAD;
  R.imprimirSAD = function (a, f) {
    if (a.categoria !== 'docente200') return orig(a, f);
    R.baixarWord('Folha de Classificacao ' + a.ano + ' - ' + f.nome, R.htmlFicha200(a, f), 'Folha de Classificação do Pessoal Docente ' + a.ano, { assunto: 'Avaliação do desempenho do pessoal docente (modelo antigo)', palavras: 'Avaliação; Docente; Folha de classificação; ' + f.nome, categoria: 'Avaliação do desempenho' });
  };
  const ab = R.abrirAvaliacao;
  R.abrirAvaliacao = id => { const a = R.porId('avaliacoes', id); if (a && a.categoria === 'docente200') { const f = R.porId('funcionarios', a.funcionarioId); if (f) return R.editarFicha200(f, a.ano, a); } return ab(id); };
  // a página da avaliação abre a folha antiga no seu próprio editor
  const rt = R.rotas.find(r => r.re.test('/avaliacao/x') && !r.re.test('/avaliacao'));
  if (rt) { const fn = rt.fn; rt.fn = function (el, id, ...m) { const a = R.porId('avaliacoes', id); if (a && a.categoria === 'docente200') { const f = R.porId('funcionarios', a.funcionarioId); el.innerHTML = R.cabPagina('Folha de Classificação (Modelo Antigo)', (f ? f.nome + ' – ' : '') + a.ano, `<button class="btn prim" id="f2-ed">Editar</button><button class="btn" id="f2-imp">Word / PDF</button>`) + `<div class="cartao">${R.htmlFicha200(a, f || {})}</div>`; R.$('#f2-ed').onclick = () => f && R.editarFicha200(f, a.ano, a); R.$('#f2-imp').onclick = () => f && R.imprimirSAD(a, f); return; } return fn(el, id, ...m); }; }
  // no histórico, cada ano propõe o modelo em vigor; separador Avaliações com a folha antiga
  const av = R.sepFicha.avaliacoes;
  R.sepFicha.avaliacoes = function (c, f) {
    av(c, f);
    const acc = c.querySelector('.accoes');
    if (acc && R.pode('editar') && R.eDocente(f)) {
      const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = R.ic('file-text', 'p') + ' Folha antiga (200 pontos)';
      b.onclick = async () => { const anos = []; for (let x = 2005; x <= 2019; x++) anos.push(x); const r = await R.modal({ titulo: 'Folha de Classificação – Modelo Antigo', largura: 'estreito', corpo: `<div class="form">${R.form([{ k: 'ano', l: 'Ano', t: 'select', op: () => anos.reverse().map(x => [x, x + (R.dados.avaliacoes.some(z => z.funcionarioId === f.id && +z.ano === x) ? ' (já registado)' : '')]), w: 6 }], {})}</div>`, botoes: [{ l: 'Cancelar', v: null }, { l: 'Continuar', cls: 'prim', acc: m => R.lerForm(m) }] }); if (!r || r === true) return; const ex = R.dados.avaliacoes.find(z => z.funcionarioId === f.id && +z.ano === +r.ano); if (ex && ex.categoria !== 'docente200' && ex.pontos && R.pontosCriterios(ex).some(p => p.v != null)) return R.aviso('Esse ano já tem uma ficha completa noutro modelo.', 'erro'); R.editarFicha200(f, +r.ano, ex && ex.categoria === 'docente200' ? ex : (ex ? Object.assign({}, ex, { categoria: 'docente200' }) : null)); };
      acc.appendChild(b);
    }
  };
})();
/* menção conforme o modelo (folha antiga tem as suas menções) */
R.mencaoDe = a => a && a.categoria === 'docente200' ? (a.mencao200 || R.mencao200(+a.total200)) : ((R.classificar(+a.final) || {}).n || '');

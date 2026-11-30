/* SGRH-Marávia – Férias, faltas e licenças */
'use strict';

R.rota('/assiduidade', function (el) {
  const st = R.estado.filtroAus = R.estado.filtroAus || { ano: String(new Date().getFullYear()), tipo: '', un: '', vista: 'lista' };
  const hoje = R.hoje();
  const doAno = R.dados.ausencias.filter(a => (a.inicio || '').startsWith(st.ano));
  const ausentesHoje = R.dados.ausencias.filter(a => a.inicio <= hoje && (a.fim || a.inicio) >= hoje);
  el.innerHTML = R.cabPagina('Férias, Faltas e Licenças', 'Registo de assiduidade, plano anual de férias e licenças – base para a pontualidade e assiduidade no SAD.',
    `${R.pode('editar') ? '<button class="btn prim" id="n-aus">＋ Registar</button><button class="btn" id="plano">🗓 Plano de Férias em Lote</button>' : ''}`) +
    `<div class="grelha g4">
     <div class="kpi"><span class="rot">Ausentes hoje</span><span class="val">${ausentesHoje.length}</span><span class="sub">${R.uniq(ausentesHoje.map(a => a.tipo)).join(', ')}</span></div>
     <div class="kpi"><span class="rot">Dias de férias ${st.ano}</span><span class="val">${R.num(doAno.filter(a => a.tipo === 'Férias').reduce((s, a) => s + (+a.dias || 0), 0))}</span></div>
     <div class="kpi"><span class="rot">Faltas ${st.ano}</span><span class="val">${R.num(doAno.filter(a => /Falta/.test(a.tipo)).reduce((s, a) => s + (+a.dias || 0), 0))}</span><span class="sub">${R.num(doAno.filter(a => a.tipo === 'Falta injustificada').reduce((s, a) => s + (+a.dias || 0), 0))} injustificadas</span></div>
     <div class="kpi"><span class="rot">Licenças ${st.ano}</span><span class="val">${doAno.filter(a => /Licença|Junta/.test(a.tipo)).length}</span></div></div>
    <div class="cartao" style="margin-top:16px"><div class="separadores" style="margin-bottom:10px"><a data-v="lista">Registos</a><a data-v="mapa">Mapa de férias</a><a data-v="resumo">Resumo por funcionário</a></div>
    <div class="barra-filtros"><label>Ano<select id="a-ano">${R.uniq(R.dados.ausencias.map(a => (a.inicio || '').slice(0, 4)).concat([String(new Date().getFullYear()), String(new Date().getFullYear() + 1)])).reverse().map(a => `<option>${a}</option>`).join('')}</select></label>
     <label>Tipo<select id="a-tipo"><option value="">Todos</option>${R.TIPOS_AUS.map(t => `<option>${t}</option>`).join('')}</select></label>
     <label>Local de trabalho<select id="a-un" style="max-width:240px"><option value="">Todos</option>${R.ordenarPor(R.dados.unidades, u => u.nome).map(u => `<option value="${u.id}">${R.esc(u.nome)}</option>`).join('')}</select></label></div><div id="a-corpo"></div></div>`;
  R.$('#a-ano').value = st.ano; R.$('#a-tipo').value = st.tipo; R.$('#a-un').value = st.un;
  R.$$('[data-v]').forEach(a => { a.classList.toggle('activo', a.dataset.v === st.vista); a.onclick = () => { st.vista = a.dataset.v; R.encaminhar(); }; });
  ['ano', 'tipo', 'un'].forEach(k => R.$('#a-' + k).onchange = e => { st[k] = e.target.value; R.encaminhar(); });
  const fOk = a => { const f = R.porId('funcionarios', a.funcionarioId); return (!st.un || (f && f.unidadeId === st.un)); };
  const lista = R.dados.ausencias.filter(a => (a.inicio || '').startsWith(st.ano) && (!st.tipo || a.tipo === st.tipo) && fOk(a));
  const c = R.$('#a-corpo');
  if (st.vista === 'lista') {
    R.tabela(c, { linhas: lista, nomeExport: 'Ausências ' + st.ano, ord: 1, dir: -1, cols: [{ l: 'Funcionário', v: a => (R.porId('funcionarios', a.funcionarioId) || {}).nome || '' }, { l: 'Início', v: a => a.inicio, f: a => R.fd(a.inicio) }, { l: 'Fim', v: a => a.fim, f: a => R.fd(a.fim) }, { l: 'Tipo', k: 'tipo' }, { l: 'Dias', k: 'dias', num: true }, { l: 'Motivo / documento', k: 'motivo' }, { l: 'Estado', k: 'estado' }, { l: 'Local', v: a => R.local(R.porId('funcionarios', a.funcionarioId) || {}) }], aoClicar: id => R.editarAusencia(R.porId('ausencias', id)) });
  } else if (st.vista === 'mapa') {
    const fer = lista.filter(a => a.tipo === 'Férias');
    const porF = {}; fer.forEach(a => { (porF[a.funcionarioId] = porF[a.funcionarioId] || []).push(a); });
    const ids = Object.keys(porF).sort((x, y) => ((R.porId('funcionarios', x) || {}).nome || '').localeCompare((R.porId('funcionarios', y) || {}).nome || ''));
    const mesDe = (a, mes) => { const ini = R.data(a.inicio), fim = R.data(a.fim || a.inicio); const m0 = new Date(+st.ano, mes, 1), m1 = new Date(+st.ano, mes + 1, 0); return ini <= m1 && fim >= m0; };
    const html = `<div class="tabela-env"><table class="tab"><thead><tr><th>Funcionário</th>${R.MESES.map(m => `<th style="text-align:center">${m.slice(0, 3)}</th>`).join('')}<th class="num">Dias</th><th class="num">Saldo</th></tr></thead><tbody>${ids.map(id => { const f = R.porId('funcionarios', id) || {}; const as = porF[id]; const dias = as.reduce((s, a) => s + (+a.dias || 0), 0); return `<tr><td>${R.esc(f.nome || '?')}<br><small>${R.esc(R.local(f))}</small></td>${R.MESES.map((_, i) => `<td style="text-align:center;${as.some(a => mesDe(a, i)) ? 'background:#cfe9dd' : ''}">${as.some(a => mesDe(a, i)) ? '■' : ''}</td>`).join('')}<td class="num">${dias}</td><td class="num">${(+R.cfg.diasFerias || 30) - dias}</td></tr>`; }).join('')}</tbody></table>${ids.length ? '' : '<div class="vazio">Sem férias planeadas ou gozadas neste ano.</div>'}</div><div class="accoes" style="margin-top:8px"><button class="btn peq" id="imp-mapa">🖨 Imprimir Mapa de Férias</button></div>`;
    c.innerHTML = html;
    R.$('#imp-mapa').onclick = () => R.imprimir(R.cabecalhoDoc('MAPA DE FÉRIAS – ' + st.ano) + c.querySelector('table').outerHTML, 'Mapa de férias ' + st.ano, true);
  } else {
    const fs = R.dados.funcionarios.filter(R.activo).filter(f => !st.un || f.unidadeId === st.un);
    const linhas = fs.map(f => { const as = R.dados.ausencias.filter(a => a.funcionarioId === f.id && (a.inicio || '').startsWith(st.ano)); const s = t => as.filter(a => t(a.tipo)).reduce((x, a) => x + (+a.dias || 0), 0); return { id: f.id, nome: f.nome, local: R.local(f), ferias: s(t => t === 'Férias'), fj: s(t => t === 'Falta justificada'), fi: s(t => t === 'Falta injustificada'), atrasos: as.filter(a => a.tipo === 'Atraso').length, lic: s(t => /Licença|Junta/.test(t)) }; });
    R.tabela(c, { linhas, nomeExport: 'Resumo de assiduidade ' + st.ano, ord: 0, cols: [{ l: 'Nome', k: 'nome' }, { l: 'Local', k: 'local' }, { l: 'Férias', k: 'ferias', num: true }, { l: 'Saldo férias', num: true, v: r => (+R.cfg.diasFerias || 30) - r.ferias }, { l: 'Faltas just.', k: 'fj', num: true }, { l: 'Faltas injust.', k: 'fi', num: true }, { l: 'Atrasos', k: 'atrasos', num: true }, { l: 'Dias de licença', k: 'lic', num: true }, { l: 'SAD: assiduidade', v: r => R.sugestaoAssiduidade(r.fj + r.fi) }, { l: 'SAD: pontualidade', v: r => R.sugestaoPontualidade(r.atrasos) }], aoClicar: id => R.irPara('#/funcionario/' + id + '/assiduidade') });
  }
  const n = R.$('#n-aus'); if (n) n.onclick = () => R.editarAusencia({});
  const p = R.$('#plano'); if (p) p.onclick = R.planoFeriasLote;
});

R.editarAusencia = async function (a) {
  a = Object.assign({ tipo: 'Férias', inicio: R.hoje(), estado: 'Aprovado' }, a);
  const campos = [{ k: 'funcionarioId', l: 'Funcionário', t: 'func', req: true, w: 4 }, { k: 'tipo', l: 'Tipo', t: 'select', op: R.TIPOS_AUS, req: true, w: 2 },
  { k: 'inicio', l: 'Início', t: 'date', req: true, w: 2 }, { k: 'fim', l: 'Fim', t: 'date', w: 2 }, { k: 'dias', l: 'N.º de dias', t: 'number', min: 0, w: 1 }, { k: 'contagem', l: 'Contagem', t: 'select', op: ['Dias úteis', 'Dias de calendário'], def: 'Dias úteis', w: 1 },
  { k: 'motivo', l: 'Motivo / documento justificativo', w: 4 }, { k: 'estado', l: 'Estado', t: 'select', op: ['Solicitado', 'Aprovado', 'Indeferido', 'Gozado', 'Interrompido'], w: 2 }, { k: 'observacoes', l: 'Observações', t: 'textarea', w: 6 }];
  const r = await R.modal({
    titulo: a.id ? 'Editar registo de assiduidade' : 'Registar férias, falta ou licença', largura: 'largo', corpo: R.form(campos, a) + '<p class="mudo" id="aus-info"></p>',
    aoAbrir: m => {
      R.ligarEscolhaFunc(m);
      const calc = () => {
        const i = m.querySelector('[data-k=inicio]').value, f = m.querySelector('[data-k=fim]').value || i, cont = m.querySelector('[data-k=contagem]').value;
        const n = cont === 'Dias de calendário' ? R.diasCorridos(i, f) : R.diasUteis(i, f);
        m.querySelector('[data-k=dias]').value = m.querySelector('[data-k=tipo]').value === 'Atraso' ? 0 : n;
        const fid = m.querySelector('input[type=hidden][data-k=funcionarioId]').value;
        if (fid && m.querySelector('[data-k=tipo]').value === 'Férias') { const ano = (i || '').slice(0, 4); const g = R.dados.ausencias.filter(x => x.funcionarioId === fid && x.tipo === 'Férias' && x.id !== a.id && (x.inicio || '').startsWith(ano)).reduce((s, x) => s + (+x.dias || 0), 0); m.querySelector('#aus-info').textContent = `Férias já registadas em ${ano}: ${g} dias · saldo após este registo: ${(+R.cfg.diasFerias || 30) - g - n} dias.`; }
        else m.querySelector('#aus-info').textContent = '';
      };
      ['inicio', 'fim', 'contagem', 'tipo'].forEach(k => m.querySelector(`[data-k=${k}]`).addEventListener('change', calc));
      m.addEventListener('func-escolhido', calc);
      if (!a.id) calc();
    },
    botoes: [a.id && R.pode('editar') ? { l: 'Eliminar', cls: 'perigo', acc: async () => { if (await R.confirmar('Eliminar este registo?')) { await R.eliminar('ausencias', a.id); return 'x'; } return false; } } : null, { l: 'Fechar', v: null },
    R.pode('editar') ? { l: 'Gravar', cls: 'prim', acc: async m => { if (!R.validarForm(m)) return false; const d = R.lerForm(m, a); if (!d.fim) d.fim = d.inicio; if (d.fim < d.inicio) { R.aviso('A data de fim é anterior ao início.', 'erro'); return false; } await R.gravar('ausencias', d); } } : null].filter(Boolean)
  });
  if (r) R.encaminhar();
};

R.planoFeriasLote = async function () {
  const ano = new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0);
  const r = await R.modal({
    titulo: 'Plano de férias em lote', largura: 'largo',
    corpo: `<p>Registe o mesmo período de férias para um grupo (ex.: professores de uma escola nas férias escolares).</p>${R.form([{ k: 'unidadeId', l: 'Local de trabalho', t: 'unidade', w: 4 }, { k: 'grupo', l: 'Grupo', t: 'select', op: [['todos', 'Todos'], ['d', 'Só docentes'], ['nd', 'Só não docentes']], def: 'todos', w: 2 }, { k: 'inicio', l: 'Início', t: 'date', req: true, def: ano + '-12-15', w: 2 }, { k: 'fim', l: 'Fim', t: 'date', req: true, def: (ano + 1) + '-01-13', w: 2 }, { k: 'estado', l: 'Estado', t: 'select', op: ['Solicitado', 'Aprovado'], def: 'Aprovado', w: 2 }], {})}`,
    botoes: [{ l: 'Cancelar', v: null }, {
      l: 'Registar', cls: 'prim', acc: async m => {
        if (!R.validarForm(m)) return false; const d = R.lerForm(m);
        const fs = R.dados.funcionarios.filter(R.activo).filter(f => (!d.unidadeId || f.unidadeId === d.unidadeId) && (d.grupo === 'todos' || (d.grupo === 'd') === R.eDocente(f)));
        if (!fs.length) { R.aviso('Nenhum funcionário corresponde.', 'erro'); return false; }
        if (!await R.confirmar(`Registar férias de ${R.fd(d.inicio)} a ${R.fd(d.fim)} para ${fs.length} funcionário(s)?`)) return false;
        const dias = R.diasUteis(d.inicio, d.fim);
        await R.gravar('ausencias', fs.map(f => ({ funcionarioId: f.id, tipo: 'Férias', inicio: d.inicio, fim: d.fim, dias, contagem: 'Dias úteis', estado: d.estado, motivo: 'Plano de férias' })));
      }
    }]
  });
  if (r) R.encaminhar();
};

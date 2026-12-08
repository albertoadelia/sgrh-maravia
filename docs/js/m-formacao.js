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
    <div class="cartao" style="margin-top:16px"><div class="separadores">${[['accoes', 'Acções'], ['part', 'Participações'], ['planos', 'Planos de Formação'], ['nec', 'Necessidades de formação (SAD)'], ['necsec', 'Necessidades por Sector'], ['cert', 'Certificados'], ['relat', 'Relatórios e Indicadores'], ['nunca', 'Nunca Formados'], ['curtas', 'Só Formações Curtas'], ['sector', 'Cobertura por Sector']].map(([k, l]) => `<a data-s="${k}" class="${st.sep === k ? 'activo' : ''}">${l}</a>`).join('')}</div>
    <p class="mudo" style="margin:8px 0 2px">Como se usa: registe cada acção em «Acções» (com os participantes); o «Plano de Formação» organiza o que se pretende por sector no ano; «Certificados» segue quem já recebeu e emite a carta em Word; «Relatórios e Indicadores» resume cobertura, horas e participação feminina; as necessidades vêm das fichas SAD, por pessoa e por sector.</p>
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
  else if (st.sep === 'nec') { const nec = R.dados.avaliacoes.filter(a => a.necessidadesFormacao); R.tabela(c, { linhas: nec, nomeExport: 'Necessidades de formação', cols: [{ l: 'Ano', k: 'ano' }, { l: 'Funcionário', v: a => (R.porId('funcionarios', a.funcionarioId) || {}).nome || a.funcionarioNome }, { l: 'Carreira', k: 'carreira' }, { l: 'Necessidades identificadas', k: 'necessidadesFormacao' }], aoClicar: id => R.irPara('#/avaliacao/' + id) }); }
  // 2.14.2 (87): planos de formação por sector, certificados, necessidades por sector e relatórios
  else if (st.sep === 'planos') {
    const pf = (R.cfg.planoFormacao = R.cfg.planoFormacao || {});
    const anoP = st.ano || String(new Date().getFullYear());
    const linhas = pf[anoP] || [];
    const btns = `<div class="accoes" style="justify-content:flex-start;margin:8px 0">${R.pode('editar') ? `<button class="btn prim" id="pl-add">＋ Adicionar ao Plano de ${R.esc(anoP)}</button>` : ''}<button class="btn" id="pl-xls">${R.ic('download')} Excel do Plano</button>${R.pode('editar') ? `<label class="btn" style="cursor:pointer">${R.ic('upload')} Carregar do Excel<input type="file" id="pl-imp" accept=".xlsx,.xls,.ods,.csv" style="display:none"></label>` : ''}</div>`;
    c.innerHTML = `<p class="mudo">Plano de formação do ano <b>${R.esc(anoP)}</b> por sector (escola ou repartição). As linhas aqui planeadas não criam participações: são a intenção do ano, comparável com o que ficou registado em «Acções». Escolha o ano no filtro acima.</p>${btns}<div id="pl-t"></div>`;
    R.tabela(R.$('#pl-t'), { linhas, nomeExport: 'Plano de formação ' + anoP, cols: [{ l: 'Sector / Escola', k: 'sector' }, { l: 'Acção prevista', k: 'accao' }, { l: 'Horas previstas', k: 'horas', num: true }, { l: 'Participantes previstos', k: 'participantes', num: true }, { l: 'Estado', k: 'estado' }, { l: 'Observações', k: 'obs' }], exportar: false });
    const add = R.$('#pl-add');
    if (add) add.onclick = async () => {
      const sectores = R.uniq(R.dados.unidades.map(u => u.nome));
      const r = await R.modal({ titulo: 'Adicionar ao Plano de Formação de ' + anoP, largura: 'estreito', corpo: R.form([{ k: 'sector', l: 'Sector / Escola', t: 'select', op: sectores, req: true, w: 3 }, { k: 'accao', l: 'Acção prevista', req: true, w: 3 }, { k: 'horas', l: 'Horas previstas', t: 'number', w: 2 }, { k: 'participantes', l: 'Participantes previstos', t: 'number', w: 2 }, { k: 'estado', l: 'Estado', t: 'select', op: ['Planeada', 'Em curso', 'Realizada', 'Adiada'], w: 2 }, { k: 'obs', l: 'Observações', w: 6 }], {}), botoes: [{ l: 'Cancelar', v: null }, { l: 'Adicionar', cls: 'prim', acc: m => R.lerForm(m) }] });
      if (!r || r === true) return;
      pf[anoP] = (pf[anoP] || []).concat(r);
      await R.gravarConfig(Object.assign({}, R.cfg, { planoFormacao: pf }));
      R.encaminhar();
    };
    // 2.19.0: carregar o plano de um Excel – colunas reconhecidas pelo nome (escola/sector, acção, horas, participantes, estado, observações)
    const pi = R.$('#pl-imp');
    if (pi) pi.onchange = async () => {
      const fic = pi.files[0]; if (!fic || !window.XLSX) return;
      try {
        const wb = XLSX.read(new Uint8Array(await fic.arrayBuffer()), { type: 'array' });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
        const norm = t => R.semAcento(String(t || '')).toLowerCase();
        const hi = rows.findIndex(r => r.some(c => /escola|sector/.test(norm(c))) && r.some(c => /ac[cç]?[aã]o|formac|tema|curso/.test(norm(c))));
        if (hi < 0) return R.aviso('Não encontrei o cabeçalho (é preciso uma coluna «Escola» ou «Sector» e outra «Acção»).', 'erro');
        const cab = rows[hi].map(norm); const col = re => cab.findIndex(c => re.test(c));
        const ix = { sector: col(/escola|sector/), accao: col(/ac[cç]?[aã]o|formac|tema|curso/), horas: col(/hora/), participantes: col(/particip|previst/), estado: col(/estado|situa/), obs: col(/obs/) };
        const novas = rows.slice(hi + 1).filter(r => String(r[ix.sector] || '').trim() && String(r[ix.accao] || '').trim()).map(r => ({ sector: String(r[ix.sector]).trim(), accao: String(r[ix.accao]).trim(), horas: ix.horas >= 0 ? +r[ix.horas] || '' : '', participantes: ix.participantes >= 0 ? +r[ix.participantes] || '' : '', estado: ix.estado >= 0 ? String(r[ix.estado] || '').trim() : 'Previsto', obs: ix.obs >= 0 ? String(r[ix.obs] || '').trim() : '' }));
        if (!novas.length) return R.aviso('O Excel não tem linhas com escola e acção.', 'aviso');
        if (!await R.confirmar(`Acrescentar <b>${novas.length}</b> linha(s) ao Plano de Formação de ${R.esc(anoP)}?`, 'Carregar do Excel')) return;
        pf[anoP] = (pf[anoP] || []).concat(novas); await R.gravarConfig(Object.assign({}, R.cfg, { planoFormacao: pf }));
        R.aviso(novas.length + ' linha(s) acrescentada(s) ao plano.', 'ok'); R.encaminhar();
      } catch (e) { R.aviso('Não foi possível ler o Excel: ' + e.message, 'erro'); }
    };
    const px = R.$('#pl-xls');
    if (px) px.onclick = () => R.exportarExcel('Plano de formacao ' + anoP, [{ nome: 'Plano ' + anoP, linhas: [['Sector / Escola', 'Acção prevista', 'Horas previstas', 'Participantes previstos', 'Estado', 'Observações']].concat(linhas.map(x => [x.sector, x.accao, x.horas, x.participantes, x.estado, x.obs])) }], { titulo: 'Plano de formação ' + anoP + ' – SDEJT de Marávia' });
  }
  else if (st.sep === 'cert') {
    const comCert = fo.filter(x => x.certificado), semCert = fo.filter(x => !x.certificado);
    c.innerHTML = `<p class="mudo">Seguimento dos certificados das participações do ano escolhido: <b>${comCert.length} entregues</b> e <b>${semCert.length} por receber</b>. «Emitir a Carta» gera o documento em Word com o cabeçalho institucional (para assinar e entregar com o certificado original).</p><div id="ct-t"></div>`;
    R.tabela(R.$('#ct-t'), { linhas: fo, nomeExport: 'Certificados de formação', cols: [{ l: 'Funcionário', v: x => (R.porId('funcionarios', x.funcionarioId) || {}).nome || '' }, { l: 'Acção', k: 'titulo' }, { l: 'Entidade', k: 'entidade' }, { l: 'Início', v: x => x.inicio, f: x => R.fd(x.inicio) }, { l: 'Horas', k: 'horas', num: true }, { l: 'Certificado', f: x => x.certificado ? '<span class="etiqueta verde">entregue</span>' : '<span class="etiqueta lar">por receber</span>' }, { l: '', f: x => R.pode('editar') ? `<button class="btn peq" data-cert="${R.esc(x.id)}" title="Marcar/retirar o certificado">${x.certificado ? 'Retirar' : 'Marcar entregue'}</button> <button class="btn peq" data-carta="${R.esc(x.id)}">Emitir a Carta</button>` : '' }], exportar: false });
    c.querySelectorAll('[data-cert]').forEach(b => b.onclick = async () => { const x = R.porId('formacoes', b.dataset.cert); if (!x) return; await R.gravar('formacoes', Object.assign({}, x, { certificado: !x.certificado })); R.encaminhar(); });
    c.querySelectorAll('[data-carta]').forEach(b => b.onclick = () => { const x = R.porId('formacoes', b.dataset.carta); const f = x && R.porId('funcionarios', x.funcionarioId); if (x && f) R.cartaCertificado(f, x); });
  }
  else if (st.sep === 'necsec') {
    const nec = R.dados.avaliacoes.filter(a => a.necessidadesFormacao);
    const porSec = {}; nec.forEach(a => { const f = R.porId('funcionarios', a.funcionarioId) || {}; const s = (R.porId('unidades', f.unidadeId) || {}).nome || '(sem sector)'; (porSec[s] = porSec[s] || []).push(a); });
    const linhas = Object.entries(porSec).map(([s, ls]) => ({ sector: s, n: ls.length, textos: R.uniq(ls.map(a => a.necessidadesFormacao)).slice(0, 8).join(' · ').slice(0, 600) })).sort((a, b) => b.n - a.n);
    c.innerHTML = `<p class="mudo">Necessidades de formação identificadas nas fichas SAD, agrupadas por sector/escola: ${nec.length} ficha(s) com necessidades em ${linhas.length} sector(es). Use este quadro para fundamentar o Plano de Formação do ano.</p><div id="ns-t"></div>`;
    R.tabela(R.$('#ns-t'), { linhas, nomeExport: 'Necessidades de formação por sector', cols: [{ l: 'Sector / Escola', k: 'sector' }, { l: 'Fichas com necessidades', k: 'n', num: true }, { l: 'Necessidades apontadas (amostra)', k: 'textos' }] });
  }
  else if (st.sep === 'relat') {
    const horas = fo.reduce((s, x) => s + (+x.horas || 0), 0);
    const mulheres = fo.filter(x => (R.porId('funcionarios', x.funcionarioId) || {}).sexo === 'F').length;
    const porTipo = R.contar(fo, x => x.tipo);
    const porEnt = R.contar(fo, x => x.entidade);
    const cob = R.coberturaFormacao();
    const minCob = cob.length ? Math.min.apply(null, cob.map(x => x.activos ? x.formados / x.activos : 0)) : 0;
    const maxCob = cob.length ? Math.max.apply(null, cob.map(x => x.activos ? x.formados / x.activos : 0)) : 0;
    const relHtml = `<div class="cartao"><h3>Relatório de Formação${st.ano ? ' de ' + R.esc(st.ano) : ''}</h3>
      <p style="text-align:justify">No período escolhido registaram-se <b>${Object.keys(accoes).length}</b> acções de formação com <b>${fo.length}</b> participações de <b>${new Set(fo.map(x => x.funcionarioId)).size}</b> funcionários, num total de <b>${R.num(horas)}</b> horas. A participação feminina foi de <b>${R.pct(mulheres, fo.length)}</b>. A cobertura de formação por sector situa-se entre <b>${R.pct(minCob, 1)} e ${R.pct(maxCob, 1)}</b> dos activos por sector; <b>${R.nuncaFormados().length}</b> funcionários activos nunca tiveram formação desde o ingresso.</p>
      <table class="tab"><thead><tr><th>Indicador</th><th class="num">Valor</th></tr></thead><tbody>
      <tr><td>Acções de formação</td><td class="num">${Object.keys(accoes).length}</td></tr>
      <tr><td>Participações</td><td class="num">${fo.length}</td></tr>
      <tr><td>Funcionários abrangidos</td><td class="num">${new Set(fo.map(x => x.funcionarioId)).size}</td></tr>
      <tr><td>Horas de formação</td><td class="num">${R.num(horas)}</td></tr>
      <tr><td>Horas médias por participação</td><td class="num">${fo.length ? R.num(horas / fo.length, 1) : '—'}</td></tr>
      <tr><td>Participação feminina</td><td class="num">${R.pct(mulheres, fo.length)}</td></tr>
      <tr><td>Activos nunca formados</td><td class="num">${R.nuncaFormados().length}</td></tr>
      <tr><td>Certificados entregues</td><td class="num">${fo.filter(x => x.certificado).length}</td></tr></tbody></table>
      <h4>Por tipo de acção</h4><table class="tab"><tbody>${Object.entries(porTipo).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${R.esc(k)}</td><td class="num">${v}</td></tr>`).join('') || '<tr><td>—</td><td class="num">0</td></tr>'}</tbody></table>
      <h4>Por entidade formadora</h4><table class="tab"><tbody>${Object.entries(porEnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${R.esc(k || '(não indicada)')}</td><td class="num">${v}</td></tr>`).join('') || '<tr><td>—</td><td class="num">0</td></tr>'}</tbody></table></div>`;
    c.innerHTML = `<div class="accoes" style="justify-content:flex-start;margin-bottom:8px"><button class="btn" id="rt-word">${R.ic('file-text')} Relatório em Word</button><button class="btn" id="rt-xls">${R.ic('download')} Excel dos Indicadores</button></div>` + relHtml;
    R.$('#rt-word').onclick = () => R.baixarWord('Relatorio de Formacao' + (st.ano ? ' ' + st.ano : ''), relHtml.replace(/class="cartao"/, ''), 'Relatório de Formação', { assunto: 'Relatório de Formação', palavras: 'formação; capacitação; SDEJT; Marávia', categoria: 'Recursos Humanos' });
    R.$('#rt-xls').onclick = () => R.exportarExcel('Indicadores de formacao' + (st.ano ? ' ' + st.ano : ''), [{ nome: 'Indicadores', linhas: [['Indicador', 'Valor'], ['Acções de formação', Object.keys(accoes).length], ['Participações', fo.length], ['Funcionários abrangidos', new Set(fo.map(x => x.funcionarioId)).size], ['Horas de formação', Math.round(horas)], ['Participação feminina', Math.round(100 * mulheres / Math.max(1, fo.length)) + '%'], ['Activos nunca formados', R.nuncaFormados().length], ['Certificados entregues', fo.filter(x => x.certificado).length]] }, { nome: 'Cobertura por sector', linhas: [['Sector / Escola', 'Activos', 'Com formação', 'Sem formação']].concat(cob.map(x => [x.nome, x.activos, x.formados, x.sem])) }], { titulo: 'Indicadores de formação' + (st.ano ? ' ' + st.ano : '') });
  }
  const n = R.$('#n-accao'); if (n) n.onclick = () => R.editarAccao(null);
});

/* 2.14.2 (87): carta em Word que acompanha o certificado */
R.cartaCertificado = function (f, x) {
  const html = `<div class="doc">${R.cabecalhoDoc('CARTA DE ENTREGA DE CERTIFICADO')}<p style="text-align:justify;margin-top:18px">Para os devidos efeitos, informa-se que <b>${R.esc(f.nome)}</b>, funcionári${f.sexo === 'F' ? 'a' : 'o'} deste Serviço Distrital, participou na acção de formação «<b>${R.esc(x.titulo)}</b>»${x.entidade ? ', promovida por ' + R.esc(x.entidade) : ''}, com a carga horária de <b>${R.num(+x.horas || 0)}</b> hora(s)${x.inicio ? ', com início em ' + R.extenso(x.inicio) : ''}${x.aproveitamento ? ', com aproveitamento «' + R.esc(x.aproveitamento) + '»' : ''}.</p>
  <p style="text-align:justify">O certificado correspondente foi recebido nesta Repartição e está disponível para entrega${x.certificado ? ', já registada nesta página' : '; depois de entregue, marque «certificado entregue» em Formação e Capacitação › Certificados'}. A participação fica registada no processo individual e conta para a avaliação de potencial (Anexo V do SCR) e para os critérios de formação do SAD.</p>
  <p style="text-align:justify">Por ser verdade, passa-se a presente carta.</p><p style="text-align:center;margin-top:24px">${R.esc((R.cfg.instituicao || {}).cargoChefeRH || 'O Chefe da Repartição de Recursos Humanos')}</p><p style="text-align:center;margin-top:30px">_________________________________</p></div>`;
  R.baixarWord('Carta de Certificado - ' + f.nome, html, 'Carta de Entrega de Certificado – ' + f.nome, { assunto: 'Carta de entrega de certificado', palavras: 'formação; certificado; SDEJT; Marávia', categoria: 'Recursos Humanos' });
};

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
